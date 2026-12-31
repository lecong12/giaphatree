// v4: bỏ cache /api/* và chỉ cache phản hồi res.ok để không lưu chết lỗi 404/500.
const CACHE_NAME = 'gia-pha-mau-v5';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Bypass Supabase API & realtime websocket calls
  if (url.hostname.includes('supabase') || url.hostname.includes('supabase.in')) {
    return;
  }

  // Network-first for HTML navigation, stale-while-revalidate for static assets
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          // Lệnh 060b: lưu luôn bản mới làm vỏ dự phòng /index.html, để offline
          // không lấy vỏ cũ từ lúc cài Service Worker (trỏ tới JS đã xóa).
          if (res.ok) {
            const clone = res.clone();
            const vo = res.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, clone);
              cache.put('/index.html', vo);
            });
          }
          return res;
        })
        .catch(() => caches.match(request).then((r) => r || caches.match('/index.html')))
    );
    return;
  }

  if (url.origin === self.location.origin) {
    // Không bao giờ cache các endpoint API động.
    if (url.pathname.startsWith('/api/')) return;
    event.respondWith(
      caches.match(request).then((cached) => {
        const fetched = fetch(request)
          .then((res) => {
            if (res.ok) {
              caches.open(CACHE_NAME).then((cache) => cache.put(request, res.clone()));
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetched;
      })
    );
    return;
  }

  return;
});
