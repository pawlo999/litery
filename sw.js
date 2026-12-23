/* Offline for the published copy. Network-first so a new build lands as soon
   as there is a connection, cache fallback so the home-screen icon still
   opens in the car, at her grandmother's, or with the laptop switched off. */
const CACHE  = 'litery-v30';
const ASSETS = ['./', './index.html', './manifest.json',
                './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

/* only Litery's own old caches: the cache store belongs to the whole origin,
   and Pisz lives on the same one — deleting "everything not ours" deleted
   Pisz's offline copy every time Litery updated                          */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('litery-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  /* only this app's own files: a sound from the sync service that failed was
     answered with index.html, and that page was then kept as the sound      */
  if (new URL(e.request.url).origin !== self.location.origin) return;
  /* The network first, but never a blank screen: a host error (a 503 page) or
     4 s without an answer gives her this device's copy, and only a good
     answer is ever kept as that copy                                      */
  const kept = () => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined));
  const net = fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
    return res;
  });
  const slow = new Promise(r => setTimeout(r, 4000));
  e.waitUntil(net.catch(() => {}));
  e.respondWith(
    Promise.race([net, slow]).then(res => res && res.ok ? res : caches.match(e.request, { ignoreSearch: true }).then(k => k || net), () => kept().then(k => k || Response.error()))
  );
});
