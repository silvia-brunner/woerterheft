/* Service Worker: hält die App offline verfügbar und sorgt dafür, dass Updates rasch ankommen.

   VERSION wird beim Veröffentlichen automatisch durch den Commit-Hash ersetzt
   (tools/build.sh, GitHub-Actions-Workflow). Nichts von Hand erhöhen.

   Strategien:
   - Seite (index.html) und Daten (*.json, z. B. Wortlisten): zuerst Netz, mit Zeitlimit;
     offline oder bei schlechtem Netz aus dem Cache.
   - Die Scripts stecken in der veröffentlichten index.html (tools/build.sh), damit Seite und Scripts
     nach einem Update immer zusammenpassen.
   - Schriften und Icons: aus dem Cache. Sie werden bei jeder neuen Version neu geladen.
   - Eine neue Version wartet, bis die App sie übernimmt (nie mitten in einem Wort). */
const VERSION = '__VERSION__';
const CACHE = 'woerterheft-' + VERSION;
const NET_TIMEOUT = 4000;
const FILES = [
  './',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './fonts/atkinson-400.woff2',
  './fonts/atkinson-700.woff2',
  './fonts/fredoka.woff2',
  './words/de-ch.json'
];

self.addEventListener('install', e => {
  // cache:'reload' umgeht den HTTP-Cache (GitHub Pages: max-age=600), damit wirklich die neue Version gespeichert wird.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('woerterheft-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

function networkFirst(req, cacheKey) {
  return caches.open(CACHE).then(cache => {
    const net = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) cache.put(cacheKey || req, res.clone());
      return res;
    });
    const timeout = new Promise(resolve => setTimeout(resolve, NET_TIMEOUT));
    const fromCache = () => cache.match(cacheKey || req, { ignoreSearch: true });
    // Schnelles Netz gewinnt; ist das Netz zu langsam oder weg, kommt der Cache.
    return Promise.race([net, timeout.then(fromCache)])
      .then(res => res || net)
      .catch(() => fromCache().then(hit => hit || net));
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, './'));
    return;
  }
  if (url.pathname.endsWith('.json')) {
    e.respondWith(networkFirst(req));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
