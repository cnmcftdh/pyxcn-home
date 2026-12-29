const CACHE_NAME = 'pyxcn-v20261229g';
const PRECACHE_URLS = [
  '/',
  '/styles.css?v=20261226r',
  '/data.js?v=20261227r',
  '/app.js?v=20261227r',
  '/cmdk.js?v=20261227r',
  '/watch.css?v=20261227b',
  // 暂时关闭入口 '/tools/',
  // 暂时关闭入口 '/calc/',
  '/periodic/',
  '/casio/',
  '/casio/engine.js',
  // 考试已结束，暂不预缓存思政页面入口 '/public/politics/',
  '/sixiu.css?v=20261227d',
  '/sixiu-data.js?v=20261226y',
  '/sixiu-mcq-data.js?v=20261226y',
  '/sixiu.js?v=20261227d',
  '/assets/book-sixiu-2023.jpg',
  '/assets/pwa-icon.svg',
  '/scripts/',
  '/2fa/',
  '/drop/',
  '/mc/',
  '/mc/world/jimei/',
  '/mc/world/xm2z/',
  '/wows/',
  '/wows/stats/',
  '/wows/replay/',
  '/wows/ships/',
  '/play/',
  // 暂时隐藏谷歌测速搜入口 '/search/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/note/') || url.pathname.endsWith('.user.js')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => undefined);
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match('/') : undefined))),
  );
});
