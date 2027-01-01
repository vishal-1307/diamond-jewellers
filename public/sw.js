// Stage 1: public static files only. Never cache catalogue JSON or private routes.
const CACHE = 'dj-knot-v7';
// With cleanUrls, /offline.html redirects. A cached redirect cannot serve a navigation.
const OFFLINE = '/offline';
const SHELL = ['/', OFFLINE, '/favicon.svg?v=knot', '/brand/dj-knot.svg', '/brand/dj-knot-white.svg', '/icons/dj-knot-192.png', '/icons/dj-knot-512.png'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('dj-') && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(api|admin|auth|collections)(\/|$)/.test(url.pathname) || /\.json$/.test(url.pathname) || request.headers.has('Authorization') || url.pathname.startsWith('/product/') || url.pathname.startsWith('/sitemap')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request)) || (await caches.match(OFFLINE)) || Response.error()));
    return;
  }
  if (!/\.(webp|jpg|jpeg|png|svg|css|js|woff2?)$/.test(url.pathname)) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(request);
    const network = fetch(request).then((response) => { if (response.ok && response.type === 'basic' && !/private|no-store/i.test(response.headers.get('Cache-Control') || '')) cache.put(request, response.clone()); return response; }).catch(() => cached || Response.error());
    return cached || network;
  }));
});
