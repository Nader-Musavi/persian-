const APP_CACHE = 'persian-app-shell-v4';
const CONTENT_CACHE = 'persian-course-content-v4';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './content-manifest.json',
  './data/lesson-01.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './audio/lesson-01/1-1.A.m4a',
  './audio/lesson-01/1-2.Alef.m4a',
  './audio/lesson-01/1-3.B.m4a',
  './audio/lesson-01/1-4.M.m4a',
  './audio/lesson-01/1-5.N.m4a',
  './audio/lesson-01/2-1.Ab.m4a',
  './audio/lesson-01/2-2.Nan.m4a',
  './audio/lesson-01/2-3.Baba.m4a',
  './audio/lesson-01/2-4.Maman.m4a',
  './audio/lesson-01/2-5.Man.m4a',
  './audio/lesson-01/2-6.Ma.m4a',
  './audio/lesson-01/2-7.Nam.m4a',
  './audio/lesson-01/3-1.m4a',
  './audio/lesson-01/3-2.m4a',
  './audio/lesson-01/3-3.m4a',
  './audio/lesson-01/3-4.m4a',
  './audio/lesson-01/3-5.m4a',
  './audio/lesson-01/3-6.m4a',
  './audio/lesson-01/3-7.m4a',
  './audio/lesson-01/4-1.m4a',
  './audio/lesson-01/4-2.m4a',
  './audio/lesson-01/4-3.m4a',
  './audio/lesson-01/4-4.m4a',
  './audio/lesson-01/4-5.m4a'
];

self.addEventListener('install', event => event.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(SHELL))));

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'CACHE_URLS') {
    event.waitUntil(caches.open(CONTENT_CACHE).then(c => c.addAll(event.data.urls || [])));
  }
});

self.addEventListener('activate', event => event.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => ![APP_CACHE, CONTENT_CACHE].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CONTENT_CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});