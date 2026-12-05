
// ==========================================
// SAVEKONTAK - MODERN SERVICE WORKER
// VERSION 12.0
// AUTO UPDATE + SMART CACHE + OFFLINE
// ==========================================

const CACHE_NAME = 'save-kontak-v12';
const OFFLINE_URL = '/offline.html';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png',
  OFFLINE_URL
];

// ==========================================
// INSTALL
// ==========================================

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.all(
        STATIC_ASSETS.map(async url => {
          try {
            const response = await fetch(url, {
              cache: 'reload'
            });

            if (response.ok) {
              await cache.put(url, response);
            }
          } catch (error) {
            console.warn('Asset gagal disimpan:', url);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

// ==========================================
// ACTIVATE
// ==========================================

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames.map(async name => {
          if (
            name.startsWith('save-kontak-') &&
            name !== CACHE_NAME
          ) {
            await caches.delete(name);
          }
        })
      );

      await self.clients.claim();

      // Beritahu halaman bahwa update tersedia
      const clients = await self.clients.matchAll({
        type: 'window'
      });

      clients.forEach(client => {
        client.postMessage({
          type: 'APP_UPDATED',
          version: CACHE_NAME
        });
      });
    })()
  );
});

// ==========================================
// FETCH
// ==========================================

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // Hanya GET
  if (request.method !== 'GET') return;

  // Jangan cache request lintas domain
  if (url.origin !== self.location.origin) return;

  // Jangan cache API dan data dinamis
  if (
    url.pathname.includes('/api/') ||
    url.pathname.includes('/firebase') ||
    url.searchParams.has('auth')
  ) return;

  // ========================================
  // HTML - NETWORK FIRST
  // ========================================

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put('/index.html', response.clone());
          }

          return response;

        } catch (error) {
          const cached = await caches.match('/index.html');

          if (cached) return cached;

          const offline = await caches.match(OFFLINE_URL);

          if (offline) return offline;

          return new Response(
            'Koneksi internet tidak tersedia.',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );
        }
      })()
    );

    return;
  }

  // ========================================
  // STATIC ASSETS - CACHE FIRST
  // ========================================

  if (
    url.pathname.match(
      /\.(js|css|png|jpg|jpeg|webp|svg|ico|woff2?)$/i
    )
  ) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);

        if (cached) return cached;

        try {
          const response = await fetch(request);

          if (response.ok && response.type === 'basic') {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;

        } catch (error) {
          return new Response('', { status: 503 });
        }
      })()
    );
  }
});

// ==========================================
// MESSAGE
// ==========================================

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
