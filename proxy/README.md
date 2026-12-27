# RADIO proxy

Pequeño servidor Node/Express que corre youtubei.js del lado del servidor
(donde funciona sin problemas de CORS ni de deciphering) y expone 3 rutas
simples para que la app de RADIO las llame:

- `GET /search?q=jazz` — busca canciones
- `GET /album?q=jazz` — busca un album al azar y sus temas
- `GET /stream/:id` — resuelve y retransmite el audio de un video

## Deploy en Render (gratis)

1. Entrá a render.com y creá una cuenta (podés usar tu GitHub).
2. "New +" -> "Web Service" -> elegí este repositorio (`radio`).
3. En "Root Directory" poné `proxy`.
4. Build Command: `npm install` — Start Command: `npm start`.
5. Plan: Free. Create Web Service.
6. Cuando termine el deploy, copiá la URL pública (algo como
   `https://radio-proxy-xxxx.onrender.com`) y pasásela a Claude.
