const cachePrefix = 'the-room-offline-';
const cacheName = `${cachePrefix}v7`;
const scope = new URL(self.registration.scope);
const offlinePage = new URL('offline.html', scope).href;
const offlineAssets = [
  offlinePage,
  new URL('icons/room-428-192.png', scope).href,
  new URL('favicon.ico', scope).href,
  new URL('favicon.svg', scope).href,
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(offlineAssets.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  // Only the offline screen and its own assets are stored, independently of gallery data.
  if (offlineAssets.includes(url.href)) {
    event.respondWith(cacheMatch(url.href).then((response) => response ?? fetch(request)));
    return;
  }
  if (request.mode !== 'navigate') return;
  if (url.pathname !== scope.pathname && url.pathname !== new URL('index.html', scope).pathname) return;

  event.respondWith(fetch(request).catch(async () =>
    (await cacheMatch(offlinePage)) ?? Response.error(),
  ));
});

async function cacheMatch(url) {
  const cache = await caches.open(cacheName);
  return cache.match(url);
}
