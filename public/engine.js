// Motor de RADIO: busca y reproduce música real vía InnerTube (youtubei.js).
// Esto corre en el WebView del celular, con la red real del dispositivo.
import Innertube from './vendor/youtubei.browser.js';

let yt = null;
let initPromise = null;

export function initEngine(onStatus) {
  if (!initPromise) {
    initPromise = Innertube.create({ generate_session_locally: true })
      .then(client => { yt = client; onStatus?.('ready'); return client; })
      .catch(err => { onStatus?.('error', err); throw err; });
  }
  return initPromise;
}

// Busca canciones para una estación (género o artista) y devuelve una lista
// liviana [{id, title, artist, thumb}] lista para reproducir al azar.
export async function searchStation(query) {
  if (!yt) await initEngine();
  const results = await yt.music.search(query, { type: 'song' });
  const items = [];
  const sections = results?.contents ?? [];
  for (const section of sections) {
    const contents = section?.contents ?? section?.item?.contents ?? [];
    for (const item of contents) {
      const id = item?.id || item?.video_id;
      if (!id) continue;
      items.push({
        id,
        title: item?.title?.text ?? item?.title ?? 'Sin título',
        artist: item?.artists?.map(a => a.name).join(', ') || item?.author?.name || '',
        thumb: item?.thumbnail?.contents?.[0]?.url || item?.thumbnails?.[0]?.url || null,
      });
    }
  }
  return items;
}

// Busca álbumes para Discovery (uno al azar por género) y devuelve sus temas.
export async function searchAlbum(query) {
  if (!yt) await initEngine();
  const results = await yt.music.search(query, { type: 'album' });
  const albums = [];
  for (const section of results?.contents ?? []) {
    const contents = section?.contents ?? [];
    for (const item of contents) {
      const id = item?.id;
      if (!id) continue;
      albums.push({
        id,
        title: item?.title?.text ?? item?.title ?? 'Sin título',
        artist: item?.artists?.map(a => a.name).join(', ') || '',
        thumb: item?.thumbnail?.contents?.[0]?.url || null,
      });
    }
  }
  if (!albums.length) return null;
  const pick = albums[Math.floor(Math.random() * albums.length)];
  const album = await yt.music.getAlbum(pick.id);
  const tracks = (album?.contents ?? [])
    .map(t => ({ id: t?.id, title: t?.title?.text ?? t?.title, artist: pick.artist }))
    .filter(t => t.id);
  return { ...pick, tracks };
}

// Resuelve la URL de audio reproducible para un video_id.
export async function resolveStreamUrl(videoId) {
  if (!yt) await initEngine();
  const info = await yt.music.getInfo(videoId);
  const format = info.chooseFormat({ type: 'audio', quality: 'best' });
  const url = await format.decipher(yt.session.player);
  return { url, title: info?.basic_info?.title, artist: info?.basic_info?.author };
}
