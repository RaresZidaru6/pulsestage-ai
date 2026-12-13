/*
 * Service worker PulseStage (scris manual, fără vite-plugin-pwa: vezi openspec/changes/pwa-offline-resilience/design.md).
 *
 * Reguli:
 *  - shell-ul (`/`) se reține la instalare și la fiecare navigare reușită; offline se servește din cache;
 *  - `/assets/*`, `/vendor/*`, `/icons/*`, fonturi/imagini statice: cache-first (fișiere cu hash, imutabile);
 *  - `GET /api/state` și `GET /api/forecast` (publice): stale-while-revalidate;
 *  - NICIODATĂ în cache: /api/admin/*, /api/staff/*, /api/help, /api/plans, /api/chat, /api/stream
 *    și orice cerere cu antet Authorization. Acestea nu sunt interceptate deloc.
 */
const VERSION = 'v1';
const SHELL_CACHE = `ps-shell-${VERSION}`;
const ASSET_CACHE = `ps-assets-${VERSION}`;
const DATA_CACHE = `ps-data-${VERSION}`;
const KEEP_CACHES = [SHELL_CACHE, ASSET_CACHE, DATA_CACHE];

const SWR_PATHS = new Set(['/api/state', '/api/forecast']);
const STATIC_PREFIXES = ['/assets/', '/vendor/', '/icons/'];
const STATIC_FILE = /\.(?:png|svg|webp|jpe?g|woff2?|ttf|json|webmanifest)$/i;

const isStaticRequest = (url) => {
  if (url.pathname.startsWith('/api/')) return false;
  return STATIC_PREFIXES.some((p) => url.pathname.startsWith(p)) || url.pathname === '/manifest.webmanifest' || STATIC_FILE.test(url.pathname);
};

const noStore = (res) => /no-store|private/i.test(res.headers.get('Cache-Control') || '');

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        // Shell-ul și fișierele lui cu hash, citite din index.html (lista nu e hardcodată).
        const res = await fetch('/', { cache: 'no-store' });
        if (res.ok) {
          const html = await res.text();
          const shell = await caches.open(SHELL_CACHE);
          await shell.put('/', new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
          const assets = await caches.open(ASSET_CACHE);
          const urls = [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))];
          await Promise.all(
            urls.map(async (u) => {
              try {
                const r = await fetch(u, { cache: 'no-store' });
                if (r.ok) await assets.put(u, r);
              } catch {
                // Fișier lipsă: se va cere din rețea la prima folosire.
              }
            }),
          );
        }
      } catch {
        // Instalarea fără rețea nu trebuie să blocheze SW-ul.
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('ps-') && !KEEP_CACHES.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function navigate(request) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const shell = await caches.open(SHELL_CACHE);
      await shell.put('/', res.clone());
    }
    return res;
  } catch {
    const cached = await caches.match('/', { cacheName: SHELL_CACHE });
    return cached || new Response('Nu ai semnal și aplicația nu a fost salvată pe acest telefon.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSET_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && !noStore(res)) await cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(DATA_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (res) => {
      if (res.ok && !noStore(res)) await cache.put(request, res.clone());
      return res;
    })
    .catch(() => null);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  const res = await network;
  return res || Response.error();
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Doar aplicația participantului; admin/staff trec direct prin rețea.
    if (url.pathname === '/' || url.pathname === '/index.html') event.respondWith(navigate(request));
    return;
  }

  if (request.headers.has('Authorization')) return;

  if (SWR_PATHS.has(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, request));
    return;
  }
  if (isStaticRequest(url)) event.respondWith(cacheFirst(request));
  // Orice altceva (inclusiv /api/*, SSE, admin, staff) nu e interceptat.
});

// Web Push: anunțuri publice aprobate (vezi backend/services/push.py). Nu se cachează nimic aici.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'PulseStage';
  const body = typeof data.body === 'string' ? data.body : '';
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'pulsestage-anunt',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) return client.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'PING') {
    event.source?.postMessage({ type: 'PONG', version: VERSION });
  }
});
