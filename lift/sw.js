// Keeps the app's own files on the phone so it opens instantly, even with no signal.
// Only the page, its scripts, icons and fonts are cached; nothing from Supabase ever is (your data
// lives in the database, and the app keeps its own snapshot of what you last saw).
// Stale-while-revalidate: answer from the phone straight away, then fetch a fresh copy in the
// background, so a new version of the app shows up on the next open. The background fetch asks the
// server whether the file changed (not the browser's own 10-minute copy), and when one of the app's
// files did change, the open page is told so it can offer a reload right away.
const CACHE = 'lift-shell-v74';
const SCOPE = new URL('./', self.location).href;
const SHELL = ['./', 'index.html', 'app.js', 'data.js', 'logic.js', 'charts.js', 'starters.js', 'generate.js', 'share.js', 'library.js', 'tracking.js', 'plans.js', 'themes.js', 'seasons.js', 'widgets/index.js', 'widgets/pet.js', 'widgets/hats.js', 'widgets/treats.js', 'config.js', 'boot.js',
  'core/logic.js', 'core/tracking.js', 'core/plans.js', 'core/suggest.js', 'core/library.js', 'core/generate.js', 'core/seasons.js', 'core/year.js', 'core/pips.js', 'core/features.js', 'core/avatars.js', 'core/affinity.js', 'core/errlog.js', 'core/plates.js', 'core/unfinished.js', 'core/fourhundred.js', 'challenges/fourhundred.js', 'data/index.js', 'data/store.js', 'data/demo.js', 'data/outbox.js', 'data/snapshot.js', 'data/timeout.js', 'state/index.js', 'styles/liftsmas.css', 'styles/unfinished.css', 'styles/fourhundred.css', 'styles/phone.css', 'styles/system.css',
  'vendor/index.js', 'vendor/preact.module.js', 'vendor/hooks.module.js', 'vendor/signals-core.module.js', 'vendor/signals.module.js', 'vendor/htm.module.js',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'].map(p => new URL(p, SCOPE).href);
const LIBS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('lift-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Same file or a new one? The server's fingerprint for it (ETag, or failing that its date).
const stamp = r => r.headers.get('etag') || r.headers.get('last-modified') || '';
const changed = (a, b) => stamp(a) !== '' && stamp(b) !== '' && stamp(a) !== stamp(b);
const tellPages = () => self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.postMessage({ type: 'lift-updated' })));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const ours = url.href.startsWith(SCOPE);
  if (!ours && !LIBS.includes(url.hostname)) return;   // Supabase and anything else: straight to the network
  // Every visit to the page (any ?query or #hash) is the same page.
  const key = req.mode === 'navigate' ? new URL('index.html', SCOPE).href : req;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: req.mode === 'navigate' });
    const fresh = (ours ? fetch(req.mode === 'navigate' ? key : req.url, { cache: 'no-cache' }) : fetch(req)).then(res => {
      if (res.ok || res.type === 'opaque') {
        c.put(key, res.clone());
        if (ours && hit && res.ok && changed(hit, res)) tellPages();
      }
      return res;
    }).catch(() => hit || Response.error());
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
    return fresh;
  }));
});
