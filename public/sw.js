// DEADLOCK PROTOCOL — Production-safe Service Worker (v3)
// - Precaches only the lightweight app shell (never large 3D FBX/GLB/HDR/texture assets).
// - Network-first for HTML navigations with index.html -> offline.html fallback.
// - Cache-first ONLY for fingerprinted/hashed Vite JS & CSS bundles (never returns HTML for failed modules).
// - Large 3D binaries pass straight through to the browser HTTP cache.
// - Controlled updates via SKIP_WAITING message so active gameplay is never interrupted.

const SHELL_CACHE = 'deadlock-protocol-shell-v3';
const ASSET_CACHE = 'deadlock-protocol-assets-v3';
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSET_CACHE]);

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

// Matches Vite's content-hashed build bundles (e.g. /assets/index-OWy3R1FS.js, /assets/three-BCM1IJhr.js, /assets/index-DyiFT9wZ.css)
const HASHED_BUNDLE_RE = /^\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.(js|mjs|css)$/;

// Large binary/media 3D assets managed strictly by the browser HTTP cache
const LARGE_ASSET_EXT_RE = /\.(fbx|glb|gltf|bin|hdr|exr|png|jpe?g|webp|avif|ktx2|mp3|wav|ogg|pdf)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)),
  );
  // Do NOT call self.skipWaiting() automatically so a running game session is never interrupted.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('deadlock-protocol-') && !ACTIVE_CACHES.has(key))
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isCacheableBasicResponse(response) {
  return Boolean(response && response.ok && response.status === 200 && response.type === 'basic');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;

  // Never intercept or duplicate large 3D binaries / textures / HDRIs in Cache Storage.
  if (LARGE_ASSET_EXT_RE.test(url.pathname) && url.pathname.startsWith('/assets/')) {
    return;
  }

  // 1) HTML Navigation: network-first -> cached index.html -> offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheableBasicResponse(response)) {
            const copy = response.clone();
            caches
              .open(SHELL_CACHE)
              .then((cache) => cache.put('/index.html', copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cachedIndex = await caches.match('/index.html', { cacheName: SHELL_CACHE });
          if (cachedIndex) return cachedIndex;
          const offlinePage = await caches.match('/offline.html', { cacheName: SHELL_CACHE });
          if (offlinePage) return offlinePage;
          return new Response('Offline — network connection required.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }),
    );
    return;
  }

  // 2) Fingerprinted/hashed Vite JS & CSS bundles: cache-first, NEVER fall back to HTML!
  if (HASHED_BUNDLE_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        try {
          const cached = await cache.match(request);
          if (cached) return cached;
        } catch {
          // Fall through to network if Cache Storage read fails
        }
        try {
          const response = await fetch(request);
          if (isCacheableBasicResponse(response)) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          return Response.error();
        }
      }),
    );
    return;
  }

  // 3) Lightweight app-shell files (manifest, icons, offline.html): cache-first -> network -> error (no HTML fallback)
  if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        try {
          const cached = await cache.match(request);
          if (cached) return cached;
        } catch {
          // Fall through to network
        }
        try {
          const response = await fetch(request);
          if (isCacheableBasicResponse(response)) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          return Response.error();
        }
      }),
    );
  }
});
