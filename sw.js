/**
 * WikiWikiWord – service worker. Cache app shell; network-first for index and API.
 */
const CACHE_NAME = 'wikiwikiword-v1';
const SHELL_URLS = [
  './',
  './index.php',
  './css/app.css',
  './js/app.js',
  './js/onboarding.js',
  './js/feed.js',
  './js/lightbox.js',
  './manifest.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL_URLS).catch(function () {});
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  if (url.pathname.indexOf('/w/api.php') !== -1 || url.hostname === 'en.wikipedia.org') {
    return;
  }
  e.respondWith(
    fetch(e.request).then(function (res) {
      var clone = res.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        cache.put(e.request, clone);
      });
      return res;
    }).catch(function () {
      return caches.match(e.request);
    })
  );
});
