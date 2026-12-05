/* M&A Suites – Panel Pemilik service worker (v3)
   Semua fail sendiri guna "rangkaian dahulu" supaya kemas kini di GitHub sentiasa sampai;
   salinan simpanan hanya digunakan jika tiada internet atau alamat tidak ditemui (404).
   Data tempahan TIDAK disimpan di sini. */
const SHELL = 'ma-shell-v3';
const RUNTIME = 'ma-runtime-v3';

const SHELL_FILES = [
  './',
  './index.html',
  './ma-panel.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-48.png'
];
const CDN_FILES = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/firebase/10.12.2/firebase-app-compat.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/firebase/10.12.2/firebase-firestore-compat.min.js'
];
const RUNTIME_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map(u => shell.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    const rt = await caches.open(RUNTIME);
    await Promise.all(CDN_FILES.map(u => rt.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== RUNTIME) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fail sendiri (halaman, manifest, ikon): rangkaian dahulu, simpanan jika gagal
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const shell = async () => (await cache.match('./index.html')) || (await cache.match('./')) || null;
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) {
          if (req.mode === 'navigate') { if (/\/(index\.html)?$/.test(url.pathname)) cache.put('./index.html', res.clone()); }
          else cache.put(req, res.clone());
          return res;
        }
        if (req.mode === 'navigate') return (await shell()) || res;   // 404 pada halaman -> papar aplikasi
        return (await cache.match(req)) || res;
      } catch (_) {
        if (req.mode === 'navigate') return (await shell()) || Response.error();
        return (await cache.match(req)) || Response.error();
      }
    })());
    return;
  }

  // Pustaka CDN & fon: guna simpanan, kemas kini di latar belakang
  if (RUNTIME_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(RUNTIME);
      const hit = await cache.match(req);
      const net = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
  }
  // Selain itu (Firestore, dll.) tidak disentuh.
});
