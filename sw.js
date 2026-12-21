/* ask.netcn.org service worker：HTML 网络优先，静态资源只读当前版本缓存。
   旧版本缓存不参与匹配，避免发布后新 HTML 被旧 shell.js / CSS 污染。
   只缓存同源 GET；不缓存搜索 API 以外的 JSON。 */
const VERSION = 'ask-20261221a2';
const CORE = [
  '/',
  '/offline.html',
  '/assets/css/main.css',
  '/assets/css/hub.css',
  '/assets/js/hub.js',
  '/shell/netcn-shell.css',
  '/shell/netcn-ui.css',
  '/shell/shell.js',
  '/assets/icons/icon-192.png',
  '/assets/icons/apple-touch-icon.png',
  '/manifest.webmanifest'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION).then(cache =>
      Promise.allSettled(CORE.map(u => fetch(u, { cache: 'reload' }).then(res => {
        if (res && res.ok) return cache.put(u, res);
      }).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.indexOf('ask-') === 0 && k !== VERSION).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function put(req, res) {
  if (!res || res.status !== 200) return;
  const copy = res.clone();
  caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {});
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        put(req, res);
        return res;
      }).catch(() =>
        caches.open(VERSION).then(cache =>
          cache.match(req, { ignoreSearch: true }).then(hit =>
            hit || cache.match('/offline.html').then(off => off || cache.match('/'))
          )
        )
      )
    );
    return;
  }

  if (/^\/assets\/|\/shell\/|\/data\/hub-search-/.test(url.pathname)) {
    event.respondWith(
      caches.open(VERSION).then(cache =>
        cache.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
          if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
          return res;
        }).catch(() => new Response('', { status: 504, statusText: 'Gateway Timeout' })))
      )
    );
  }
});