/* FCAI study site — service worker (ASSET_V 17)
   تنقل HTML: network-first ثم كاش ثم offline.html.
   أصول بنفس الأصل: cache-first. بيانات JSON: network-first ثم كاش.
   أي طلب خارج الأصل (Firestore/Drive/يوتيوب/CDN/خطوط) لا يُعترض. */
var CACHE = 'fcai-study-v17';
var CORE = [
  './', 'index.html', 'offline.html', 'books.html', 'tools.html', 'saved.html', 'plan.html', 'analytics.html', 'teacher.html', 'cpp.html', 'manifest.webmanifest',
  'assets/style.css?v=17', 'assets/v2.css?v=17',
  'assets/app.js?v=17', 'assets/cpp.js?v=17', 'assets/teacher-ask.js?v=17', 'assets/icon.svg'
];
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(u).catch(function () { /* أصل واحد فشل لا يوقف التثبيت */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k !== CACHE ? caches.delete(k) : Promise.resolve(false);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* خارجي: Firestore/Drive/يوتيوب — سيبه يعدي */
  var isNav = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') !== -1;
  var isData = /\/data\/[^/]+\.json$/.test(url.pathname);
  if (isNav || isData) {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: isNav }).then(function (hit) {
          return hit || (isNav ? caches.match('offline.html') : Response.error());
        });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
