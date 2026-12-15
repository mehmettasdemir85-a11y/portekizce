/* Portekizce Yol Haritası: internetsiz açılış.
   Önce internet: yeni sürüm varsa hemen gelir. İnternet yoksa ya da 4 saniyede cevap gelmezse son kaydedilen sürüm açılır. */
const CACHE = 'pyh-v1';
const FILES = ['./', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png'];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map((f, i) => c.add(new Request(f, { cache: 'reload' })).catch(err => { if (i === 0) throw err; }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('pyh-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req, key) {
  const cache = await caches.open(CACHE);
  const net = fetch(req.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await cache.put(key, r.clone());
    return r;
  });
  net.catch(() => {});
  const slow = new Promise(ok => setTimeout(ok, 4000));
  try {
    const r = await Promise.race([net, slow]);
    if (r && r.ok) return r;
  } catch (err) { /* internet yok */ }
  return (await cache.match(key)) || net;
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE), hit = await cache.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') await cache.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), scope = new URL(self.registration.scope);
  if (FONTS.includes(url.origin)) { e.respondWith(cacheFirst(req)); return; }
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (path === '' || path === 'index.html') e.respondWith(networkFirst(req, './'));
  else if (FILES.includes('./' + path)) e.respondWith(networkFirst(req, './' + path));
});