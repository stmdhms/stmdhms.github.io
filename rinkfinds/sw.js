// Lets Rink Finds open without a signal, e.g. in a basement shop.
// The page itself: newest version when online, last seen version when not. Leaflet and the fonts have fixed
// addresses, so they are kept once fetched. Map tiles are never stored here.
const CACHE = 'rinkfinds-1';
const SHELL = ['./', 'manifest.json', 'icon.svg', 'icon-180.png', 'icon-192.png'];
const LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css', 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'];
const LIB_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  await Promise.allSettled(LIBS.map((u) => cache.add(u))); // the app works without the map, so these may fail
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('rinkfinds-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function newestFirst(request) {
  const cache = await caches.open(CACHE);
  const fresh = fetch(request).then((r) => { if (r.ok) cache.put(request, r.clone()); return r; });
  fresh.catch(() => {});
  const old = await cache.match(request, { ignoreSearch: true });
  if (!old) return fresh;
  // one bar of signal is worse than none: after 3 seconds show the stored page
  const late = new Promise((ok) => setTimeout(() => ok(old), 3000));
  return Promise.race([fresh.catch(() => old), late]);
}

async function storedFirst(request) {
  const cache = await caches.open(CACHE);
  const old = await cache.match(request);
  if (old) return old;
  const r = await fetch(request);
  if (r.ok) cache.put(request, r.clone());
  return r;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.href.startsWith(self.registration.scope)) e.respondWith(newestFirst(e.request));
  else if (LIB_HOSTS.includes(url.hostname)) e.respondWith(storedFirst(e.request));
});
