self.addEventListener('install', event => {
  event.waitUntil(
    caches.open('crypto-cache').then(cache => {
      return cache.addAll([
        '/',
        '/index.html',
        '/popup.js',
        '/popup.css',
        '/manifest.webmanifest'
      ]);
    })
  );
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(response => {
      return response || fetch(event.request);
    })
  );
});