/* Service Worker: speichert die App im Cache, damit sie offline startet.
   Nach jeder Änderung an einer Datei die VERSION erhöhen – dann holen sich
   die Geräte beim nächsten Öffnen die neue Version. */
const VERSION = 'v1';
const CACHE = 'woerterheft-' + VERSION;
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './fonts/atkinson-400.woff2',
  './fonts/atkinson-700.woff2',
  './fonts/fredoka.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('woerterheft-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Seite selbst: zuerst Netz (damit Updates schnell ankommen), offline aus dem Cache.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }
  // Alles andere (Schriften, Icons): zuerst Cache.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
