// Proxy de RADIO. Corre en Node.js normal (no en el WebView del celular),
// que es donde youtubei.js funciona de fabrica sin los problemas de CORS /
// deciphering que tiene el navegador. La app del celular le habla a este
// servidor en vez de hablarle directo a YouTube.
import express from 'express';
import cors from 'cors';
import { Innertube } from 'youtubei.js';

const app = express();
app.use(cors());

let ytPromise = null;
function getYt() {
  if (!ytPromise) ytPromise = Innertube.create({ generate_session_locally: true });
  return ytPromise;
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
app.get('/search', async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.status(400).json({ error: 'falta el parametro q' });
    const yt = await getYt();
    const results = await yt.music.search(q, { type: 'song' });
    const shelf = results?.songs || results?.videos;
    const items = (shelf?.contents ?? [])
      .filter(item => item?.id)
      .map(item => ({
        id: item.id,
        title: toText(item.title) || 'Sin título',
        artist: namesFrom(item.artists) || item.author?.name || '',
        thumb: item.thumbnails?.[item.thumbnails.length - 1]?.url || null,
      }));
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err?.message || String(err) });
  }
});

// Busca un album al azar para una consulta de genero y devuelve sus temas.
app.get('/album', async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.status(400).json({ error: 'falta el parametro q' });
    const yt = await getYt();
    const results = await yt.music.search(q, { type: 'album' });
    const rows = results?.albums?.contents ?? [];
    const albums = rows.filter(item => item?.id).map(item => ({
      id: item.id,
      title: toText(item.title) || 'Sin título',
      artist: namesFrom(item.artists) || item.author?.name || '',
      thumb: item.thumbnail?.[item.thumbnail.length - 1]?.url || null,
    }));
    if (!albums.length) return res.json(null);
    const pick = albums[Math.floor(Math.random() * albums.length)];
    const album = await yt.music.getAlbum(pick.id);
    const tracks = (album?.contents ?? [])
      .filter(t => t?.id)
      .map(t => ({ id: t.id, title: toText(t.title) || 'Sin título', artist: namesFrom(t.artists) || pick.artist }));
    res.json({ ...pick, tracks });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err?.message || String(err) });
  }
});

// Reproduce un tema: el servidor resuelve el audio y lo re-transmite el
// mismo (en vez de mandarle al celular la URL cruda de googlevideo), asi
// evitamos cualquier problema de reproduccion directa en el WebView.
app.get('/stream/:id', async (req, res) => {
  try {
    const yt = await getYt();
    const info = await yt.getInfo(req.params.id, { client: 'YTMUSIC_ANDROID' });
    const format = info.chooseFormat({ type: 'audio', quality: 'best' });
    const url = await format.decipher(yt.session.player);

    const upstreamHeaders = {};
    if (req.headers.range) upstreamHeaders.range = req.headers.range;

    const upstream = await fetch(url, { headers: upstreamHeaders });
    res.status(upstream.status);
    res.set('Content-Type', format.mime_type || 'audio/mp4');
    res.set('Accept-Ranges', 'bytes');
    const len = upstream.headers.get('content-length');
    const range = upstream.headers.get('content-range');
    if (len) res.set('Content-Length', len);
    if (range) res.set('Content-Range', range);
    upstream.body.pipeTo(new WritableStream({
      write(chunk) { res.write(chunk); },
      close() { res.end(); },
    })).catch(() => res.end());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err?.message || String(err) });
  }
});

app.get('/', (_req, res) => res.send('RADIO proxy OK'));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log('RADIO proxy escuchando en puerto ' + port));
