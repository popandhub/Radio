// Motor de RADIO (v2): ya no corre youtubei.js adentro del WebView (no esta
// soportado por la propia libreria sin un proxy). Le habla en cambio a
// nuestro servidor proxy, que hace el trabajo pesado del lado del servidor.
const BASE_URL = 'https://radio-1-5bof.onrender.com';

export async function initEngine() {
  // Se mantiene por compatibilidad con quien la llama; ya no hace falta
  // inicializar nada del lado del cliente.
  return true;
}

export async function searchStation(query) {
  const res = await fetch(`${BASE_URL}/search?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error('El proxy devolvió HTTP ' + res.status);
  const data = await res.json();
  return data.items || [];
}

export async function searchAlbum(query) {
  const res = await fetch(`${BASE_URL}/album?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error('El proxy devolvió HTTP ' + res.status);
  return res.json();
}

export async function resolveStreamUrl(videoId) {
  // El audio se sirve directo desde el proxy, ya resuelto y retransmitido.
  return { url: `${BASE_URL}/stream/${videoId}` };
}
