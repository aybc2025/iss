// Offline support.
// Small files (page, code, text, fonts): network first, so a push to the repository shows up on the
// next visit, with the saved copy used when there is no connection.
// Large files (3D model, Earth pictures, rooms visited on the inside tour): saved copy first. After replacing one, raise LARGE_VERSION.
const PREFIX = 'iss-', LARGE_VERSION = 2;
const SMALL = PREFIX + 'small-v1', LARGE = PREFIX + 'large-v' + LARGE_VERSION;
const CORE = [
  './', 'style.css', 'app.js', 'data.js', 'scene.js', 'earth.js', 'vehicles.js', 'live.js', 'places.js', 'search.js', 'inside.js', 'inside-ui.js', 'inside-data.js', 'inside-built.js', 'inside-photos.js', 'pwa.js', 'manifest.webmanifest',
  'fonts/fonts.css', ...[300, 400, 500, 600].flatMap(w => [`fonts/plex-latin-${w}.woff2`, `fonts/plex-hebrew-${w}.woff2`]),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
  'lib/three.module.min.js', 'lib/three.core.min.js', 'lib/controls/OrbitControls.js', 'lib/loaders/GLTFLoader.js',
  'lib/satellite.es.js', 'lib/libs/meshopt_decoder.module.js', 'lib/utils/BufferGeometryUtils.js',
  ...['EffectComposer', 'MaskPass', 'OutputPass', 'Pass', 'RenderPass', 'ShaderPass', 'UnrealBloomPass'].map(n => `lib/postprocessing/${n}.js`),
  ...['CopyShader', 'LuminosityHighPassShader', 'OutputShader'].map(n => `lib/shaders/${n}.js`),
];
const isLarge = path => /\/(station-[^/]+\.json|earth-[^/]+\.jpg|inside\/.+)$/.test(path);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SMALL).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Other apps share this address, so only remove caches that belong to this one
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== SMALL && k !== LARGE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (isLarge(url.pathname)) e.respondWith(savedFirst(e));
  else e.respondWith(networkFirst(e));
});

async function savedFirst(e) {
  const cache = await caches.open(LARGE), hit = await cache.match(e.request.url);
  if (hit) return hit;
  const res = await fetch(e.request);
  if (res.status === 200) e.waitUntil(cache.put(e.request.url, res.clone()).catch(() => { /* storage full: still works online */ }));
  return res;
}

async function networkFirst(e) {
  const cache = await caches.open(SMALL), page = e.request.mode === 'navigate';
  const key = page ? new URL('./', self.registration.scope).href : e.request.url;
  const saved = await cache.match(key);
  const live = fetch(page ? e.request : new Request(e.request.url, { cache: 'no-cache' })).then(res => {
    if (res.status === 200) e.waitUntil(cache.put(key, res.clone()).catch(() => {}));
    return res;
  });
  if (!saved) return live;
  live.catch(() => {});
  // On a very slow connection, do not keep a returning visitor waiting
  return Promise.race([live.catch(() => saved), new Promise(r => setTimeout(r, 4000, saved))]);
}

// The first visit downloads the large files before this worker is in charge, so the page asks for them to be saved.
self.addEventListener('message', e => {
  if (e.data?.type !== 'save') return;
  e.waitUntil(caches.open(LARGE).then(async cache => {
    for (const u of e.data.urls) {
      const url = new URL(u, self.registration.scope);
      if (url.origin !== location.origin || !isLarge(url.pathname) || await cache.match(url.href)) continue;
      try { const res = await fetch(url.href, { cache: 'force-cache' }); if (res.status === 200) await cache.put(url.href, res); } catch { /* try again next visit */ }
    }
  }));
});
