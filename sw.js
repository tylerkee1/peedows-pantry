// Opens the app without a connection. Change VERSION whenever any file below changes.
const VERSION = 'stocked-5', LIBS = 'stocked-libs';
const FILES = ['./', 'style.css', 'app.js', 'scene.js', 'order.js', 'foods.js', 'store.js', 'barcode.js', 'config.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('stocked-') && ![VERSION, LIBS].includes(x)).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
  else if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|fastly\.jsdelivr\.net)$/.test(u.hostname) || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')))
    e.respondWith(caches.open(LIBS).then(async c => await c.match(e.request.url) || fetch(e.request).then(r => { if (r.ok) c.put(e.request.url, r.clone()); return r; })));
});
