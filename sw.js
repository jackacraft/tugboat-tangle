// Lets the installed game open with no connection. Online, it always asks for the newest version first.
'use strict';
const PREFIX = 'tugboat-tangle-'; // other games on this site share the same cache storage, so only touch our own
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
const WAIT = 4000; // on a slow connection, open the saved copy after this many milliseconds

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== location.origin) return;
  const root = new URL('./', self.registration.scope).href;
  const page = r.mode === 'navigate';
  if (page && url.href.split(/[?#]/)[0] !== root && !url.pathname.endsWith('/index.html')) return;
  const key = page ? root : r;
  const fresh = fetch(page ? root : r, { cache: 'no-cache' }).then(async res => {
    if (res.ok) { const copy = res.clone(); await (await caches.open(CACHE)).put(key, copy); }
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return fresh;
    const late = new Promise(ok => setTimeout(ok, WAIT, saved));
    return Promise.race([fresh.then(res => res.ok ? res : saved, () => saved), late]);
  })());
});
