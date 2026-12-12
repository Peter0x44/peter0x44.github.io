/* Service worker. vite.config.ts fills in the precache list and version below at build time. */
const VERSION = '2a8fca6a207b';
const SHELL = ["./assets/alfa-slab-one-latin-400-normal-CbTZiZTW.woff2","./assets/alfa-slab-one-latin-ext-400-normal-DZhSYPC8.woff2","./assets/alfa-slab-one-vietnamese-400-normal-C0oZnEo7.woff2","./assets/atkinson-hyperlegible-latin-400-normal-BrHNak5F.woff2","./assets/atkinson-hyperlegible-latin-700-normal-GZI4o3u0.woff2","./assets/atkinson-hyperlegible-latin-ext-400-normal-DRk46D-x.woff2","./assets/atkinson-hyperlegible-latin-ext-700-normal-BoVPHkS0.woff2","./assets/index-5yV9JYc-.js","./assets/index-WUO9x7DL.css","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest"];
const SHELL_CACHE = 'shell-' + VERSION;
const CONTENT_CACHE = 'content-v1';
const AUDIO_CACHE = 'audio-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await Promise.race([
      fetch(request, { cache: 'no-cache' }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
    ]);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.status === 200) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Android Share menu: the shared text arrives as a form post. Hand it to the app in the
  // URL fragment, which never leaves the device.
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    event.respondWith(
      (async () => {
        const form = await req.formData();
        const text = [form.get('text'), form.get('title')].filter(Boolean).join(' ').trim();
        return Response.redirect('./#/capture?text=' + encodeURIComponent(text.slice(0, 300)), 303);
      })(),
    );
    return;
  }
  if (req.method !== 'GET') return;

  if (url.pathname.includes('/content/')) {
    event.respondWith(networkFirst(req, CONTENT_CACHE));
  } else if (url.pathname.includes('/audio/')) {
    event.respondWith(url.pathname.endsWith('.json') ? networkFirst(req, CONTENT_CACHE) : cacheFirst(req, AUDIO_CACHE));
  } else if (req.mode === 'navigate') {
    event.respondWith(
      caches.match(new URL('./index.html', self.location).href).then((hit) => hit || fetch(req)),
    );
  } else {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
