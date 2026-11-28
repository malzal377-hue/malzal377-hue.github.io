/* Service worker: simpan aplikasi untuk kegunaan luar talian. Senarai fail dijana oleh tools/build-index.js. */
importScripts('data/files.js');
var VERSION = 'gt-' + self.GT_VERSION;
var SHELL = ['./', 'index.html', 'app.css', 'app.js', 'viz.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'data/index.js'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(SHELL).then(function () { return Promise.all(self.GT_FILES.map(function (u) { return c.add(u).catch(function () {}); })); });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* Rangkaian dahulu (kandungan terkini), cache jika luar talian. */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(function (res) {
    if (res.ok && new URL(e.request.url).origin === location.origin) {
      var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(e.request).then(function (r) { return r || caches.match(e.request, { ignoreSearch: true }); })
      .then(function (r) { return r || caches.match('index.html'); });
  }));
});
