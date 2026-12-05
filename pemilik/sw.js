/* M&A Suites – Panel Pemilik service worker
   Menyimpan "app shell" supaya aplikasi boleh dibuka walaupun tiada internet.
   Data tempahan TIDAK disimpan di sini (Firestore & localStorage uruskan sendiri).
   Naikkan nombor VERSION setiap kali anda kemas kini fail di GitHub. */
const VERSION = 'v2';
const SHELL = `ma-shell-${VERSION}`;
const RUNTIME = `ma-runtime-${VERSION}`;

const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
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
    await shell.addAll(SHELL_FILES);
    const rt = await caches.open(RUNTIME);
    await Promise.all(CDN_FILES.map(u => rt.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keep = [SHELL, RUNTIME];
    for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Halaman: cuba rangkaian dahulu (supaya kemas kini sampai). Jika tiada internet ATAU alamat tidak ditemui (404),
  // papar aplikasi yang tersimpan supaya aplikasi yang dipasang tidak pernah terbuka pada skrin 404.
  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith((async () => {
      const shell = async () => (await caches.match('./index.html')) || (await caches.match('./')) || null;
      try {
        const fresh = await fetch(req);
        if (fresh.ok) {
          if (/\/(index\.html)?$/.test(url.pathname)) (await caches.open(SHELL)).put('./index.html', fresh.clone());
          return fresh;
        }
        return (await shell()) || fresh;
      } catch (_) {
        return (await shell()) || Response.error();
      }
    })());
    return;
  }

  // Fail statik sendiri (ikon, manifest): simpanan dahulu
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) (await caches.open(SHELL)).put(req, res.clone());
      return res;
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
