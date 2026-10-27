const CACHE = 'trafficguard-shell-v1';
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(['/mobile/', '/assets/tmo-seal.png', '/assets/app-192.png', '/assets/app-512.png']);
    const manifest = await fetch('/asset-manifest.json').then(response => response.json());
    await cache.addAll(Object.values(manifest.files).filter(path => /\.(js|css)$/.test(path)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => { for (const key of await caches.keys()) { if (key.startsWith('trafficguard-shell-') && key !== CACHE) await caches.delete(key); } await self.clients.claim(); })());
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/sanctum/')) return;
  if (event.request.mode === 'navigate' && url.pathname.startsWith('/mobile')) {
    event.respondWith(fetch(event.request).catch(() => caches.match('/mobile/')));
  } else if (url.pathname.startsWith('/static/') || url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
  }
});
