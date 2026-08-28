const CACHE_NAME = 'chromis-v3-v27';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  // MediaPipe (AR y probador de tono) — precargados para que, tras la
  // primera visita online, el AR también arranque sin conexión.
  'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/face_mesh.js',
  'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils@0.3/camera_utils.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // addAll() aborta todo si UNA sola petición falla (p. ej. sin
      // conexión en el primer arranque); con add() individual, lo que
      // sí carga se guarda igual y la app sigue instalable.
      Promise.all(ASSETS.map((url) => cache.add(url).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((response) => {
        // Los archivos internos que MediaPipe carga por su cuenta
        // (modelos/WASM) suelen llegar como respuesta "opaca" (type
        // 'opaque', status 0) al ser peticiones sin CORS explícito —
        // antes solo cacheábamos status===200 y estas se quedaban
        // fuera, así que el AR nunca terminaba de quedar disponible
        // offline aunque lo hubieras abierto antes con conexión.
        const cacheable = event.request.method === 'GET' &&
          (response.status === 200 || response.type === 'opaque');
        if (cacheable) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
