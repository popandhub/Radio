// Motor de RADIO: busca y reproduce musica real via InnerTube (youtubei.js).
// Los nombres de campo de abajo estan confirmados contra el codigo fuente de la libreria
// (MusicResponsiveListItem, MusicTwoRowItem, Thumbnail, Text), no adivinados.
import Innertube, { Platform } from './vendor/youtubei.browser.js';

// youtubei.js no trae un interprete de JS incorporado para desencriptar las
// URLs de streaming (ejecuta codigo ofuscado real de YouTube para eso), asi
// que hay que darle uno nosotros. Documentado en:
// https://ytjs.dev/guide/getting-started#providing-a-custom-javascript-interpreter
Platform.shim.eval = async (data) => {
  return new Function(data.output)();
};

let yt = null;
let initPromise = null;

export function initEngine(onStatus) {
  if (!initPromise) {
    initPromise = Innertube.create({ generate_session_locally: true })
      .then(client => { yt = client; onStatus?.('ready'); return client; })
      .catch(err => { initPromise = null; onStatus?.('error', err); throw err; });
  }
  return initPromise;
}

function toText(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  try { return String(v); } catch { return ''; }
}

function namesFrom(list) {
  return (list || []).map(a => a?.name).filter(Boolean).join(', ');
}

// Busca canciones para una estacion (genero o artista).
// Devuelve [{id, title, artist, thumb}]
export async function searchStation(query) {
  if (!yt) await initEngine();
  const results = await yt.music.search(query, { type: 'song' });
  const shelf = results?.songs || results?.videos;
  const rows = shelf?.contents ?? [];
  const items = [];
  for (const item of rows) {
    if (!item?.id) continue;
    items.push({
      id: item.id,
      title: toText(item.title) || 'Sin título',
      artist: namesFrom(item.artists) || item.author?.name || '',
      thumb: item.thumbnails?.[item.thumbnails.length - 1]?.url || null,
    });
  }
  return items;
}

// Busca un album al azar para una consulta de genero y devuelve sus temas.
export async function searchAlbum(query) {
  if (!yt) await initEngine();
  const results = await yt.music.search(query, { type: 'album' });
  const rows = results?.albums?.contents ?? [];
  const albums = [];
  for (const item of rows) {
    if (!item?.id) continue;
    albums.push({
      id: item.id,
      title: toText(item.title) || 'Sin título',
      artist: namesFrom(item.artists) || item.author?.name || '',
      thumb: item.thumbnail?.[item.thumbnail.length - 1]?.url || null,
    });
  }
  if (!albums.length) return null;
  const pick = albums[Math.floor(Math.random() * albums.length)];
  const album = await yt.music.getAlbum(pick.id);
  const tracks = (album?.contents ?? [])
    .filter(t => t?.id)
    .map(t => ({ id: t.id, title: toText(t.title) || 'Sin título', artist: namesFrom(t.artists) || pick.artist }));
  return { ...pick, tracks };
}

// Resuelve la URL de audio reproducible para un video_id.
// Preferimos explicitamente un formato mp4/AAC (audio puro, sin video) porque
// es el que mejor soporta el reproductor nativo de Android; si no hay, caemos
// al elegido automaticamente por la libreria (puede venir en webm/opus).
export async function resolveStreamUrl(videoId) {
  if (!yt) await initEngine();
  const info = await yt.music.getInfo(videoId);

  const candidates = (info?.streaming_data?.adaptive_formats ?? [])
    .filter(f => f.has_audio && !f.has_video);

  let format = candidates
    .filter(f => (f.mime_type || '').includes('mp4'))
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];

  if (!format) format = candidates.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
  if (!format) format = info.chooseFormat({ type: 'audio', quality: 'best' });

  const rawUrl = await format.decipher(yt.session.player);

  // Bajamos el audio nosotros mismos (en vez de dejar que el <audio> lo pida
  // directo a googlevideo) y se lo damos como blob con su tipo explicito.
  // Esto evita quisquillosidades del reproductor nativo con streaming directo
  // cross-origin, a costa de esperar la descarga completa antes de sonar.
  const res = await fetch(rawUrl);
  if (!res.ok) throw new Error('La descarga del audio devolvió HTTP ' + res.status);
  const bytes = await res.blob();
  const mimeType = format.mime_type || 'audio/mp4';
  const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType.split(';')[0] }));

  return {
    url: objectUrl,
    mimeType,
    title: info?.basic_info?.title,
    artist: info?.basic_info?.author,
  };
}
