// FCAI Hub v3 service worker — root scope after swap 2026-12-13.
// Network-first for navigation/JSON (never traps stale versions),
// cache-first for same-origin static assets. Cross-origin requests
// (Firestore, Drive, YouTube, CDNs) are never intercepted.
const CACHE = 'fcai-root-2026-12-14c';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg',
  './css/tokens.css', './css/base.css', './css/components.css', './css/features.css',
  './css/tools.css', './css/lab.css', './css/extras.css', './js/main.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => (k.startsWith('fcai-v3-') || k.startsWith('fcai-study-') || k.startsWith('fcai-root-')) && k !== CACHE).map((k) => caches.delete(k)),
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // never intercept external
  if (e.request.method !== 'GET') return;
  const isNav = e.request.mode === 'navigate';
  const isJson = url.pathname.endsWith('.json');
  if (isNav || isJson) {
    e.respondWith(fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit
      || (isNav ? caches.match('./index.html') : Response.error()))));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return res;
  })));
});
