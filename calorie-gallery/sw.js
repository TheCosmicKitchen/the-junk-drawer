// Keeps the app and the food list on the phone so it opens with no signal.
// Stale-while-revalidate: answer from the cache, then refresh it in the background.
// VERSION is a fingerprint of the files below, stamped by `node calorie-gallery/tools/version.mjs`.
// A unit test fails if any of them changed without restamping, so every change reaches installed apps.
const VERSION = '759d81dc8f';
const CACHE = 'calorie-gallery-' + VERSION;
const SCOPE = new URL('./', self.location).href;
const SHELL = ['./', 'index.html', 'app.js', 'logic.js', 'store.js', 'foods.js', 'scan.js', 'diag.js', 'data/foods.json', 'icon.svg', 'logo.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'manifest.webmanifest']
  .map(p => new URL(p, SCOPE).href);

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
  .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('calorie-gallery-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  const key = req.mode === 'navigate' ? new URL('index.html', SCOPE).href : req.url.split('?')[0];
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key);
    const fresh = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
    if (hit) { e.waitUntil(fresh); return hit; }
    return fresh;
  }));
});
