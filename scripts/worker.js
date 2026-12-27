// The endpoint supplies assetPath as a JSON string. Restrict both the normal
// worker and the retirement worker to their exact, canonical registration.
const scope = new URL(self.registration.scope);
const canonical = new URL('./', self.location.href);
const scriptURL = new URL('?chirpy_pwa=worker', canonical).href;
if (scope.href !== canonical.href || self.location.href !== scriptURL) throw Error('Invalid PWA scope');
const prefix = 'chirpy-emlog:' + encodeURIComponent(scope.pathname) + ':';
const current = __REVISION__;
const cacheName = prefix + current;
const ours = key => key.startsWith(prefix) && /^[a-f0-9]{24}$/.test(key.slice(prefix.length));
const owned = () => [self.registration.active,self.registration.waiting,self.registration.installing]
  .filter(Boolean).every(worker => worker.scriptURL === scriptURL);

let storage;
async function activate() {
  if (!owned()) return;
  // Take pending clients off the previous worker before pruning its cache.
  await self.clients.claim();
  try {
    if (current) storage = await caches.open(cacheName);
    const names = await caches.keys();
    await Promise.all(names.filter(name => ours(name) && name !== cacheName).map(name => caches.delete(name)));
  } catch { /* Offline navigation is also available without Cache Storage. */ }
  if (!current && owned()) await self.registration.unregister();
}

self.addEventListener('activate', event => event.waitUntil(activate()));
if (!current) {
  self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
} else {
  const files = __ASSETS__;
  const assets = new Map(Object.entries(files).map(([path, digest]) =>
    [new URL(assetPath + path + '?v=' + digest.slice(0,12), scope).href, digest]));

  self.addEventListener('message', event => {
    if (event.data === 'SKIP_WAITING' && event.origin === scope.origin &&
        event.source?.type === 'window' && event.source.url.startsWith(scope.href) && owned()) {
      event.waitUntil(self.skipWaiting());
    }
  });

  // Use the browser's normal cache on a miss. Only keep byte-identical, public
  // files. Verify hits as well: Cache Storage is shared by all same-origin apps.
  async function valid(response, digest, path) {
    if (!response || response.status !== 200 || response.type !== 'basic' || response.redirected ||
        response.url !== path || /no-store|private|no-cache/i.test(response.headers.get('Cache-Control') || '') ||
        /cookie|authorization|\*/i.test(response.headers.get('Vary') || '')) return false;
    const type = response.headers.get('Content-Type')?.split(';')[0].trim();
    if (path.includes('.css?') ? type !== 'text/css' : !/^(?:text|application)\/javascript$/.test(type)) return false;
    const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,'0')).join('') === digest;
  }

  async function asset(req, digest) {
    let cache;
    try {
      // An in-flight request from a replaced worker must never recreate a
      // deleted cache. A restarted worker can only reopen an existing cache.
      if (!storage && !await caches.has(cacheName)) return fetch(req);
      cache = storage || (storage = await caches.open(cacheName));
      const hit = await cache.match(req.url);
      if (await valid(hit,digest,req.url)) return hit;
      if (hit) await cache.delete(req.url);
    } catch { /* Storage may be disabled. */ }
    // Only anonymous static responses may enter Cache Storage. A host that
    // requires authentication still gets the original request, uncached here.
    if (!cache) return fetch(req);
    const response = await fetch(req, {credentials:'omit', referrerPolicy:'no-referrer', redirect:'manual'});
    if (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403) return fetch(req);
    try {
      if (await valid(response,digest,req.url)) await cache.put(req.url, response.clone());
    } catch { /* A full cache must not prevent delivery. */ }
    return response;
  }

  function offline() {
    return new Response(__OFFLINE__, {status:503, headers:{
      'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    }});
  }

  self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET' || req.headers.has('Range') || req.headers.has('Authorization')) return;
    const url = new URL(req.url);
    if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
    if (req.mode === 'navigate' && req.destination === 'document') {
      const path = url.pathname.slice(scope.pathname.length);
      const front = !path && /^(?:\?(?:post=\d+|page=\d+|chirpy=(?:tags|categories|archives|about)))?$/.test(url.search);
      const article = !url.search && /^(?:(?:post-)?\d+\.html|(?:post\/)?\d+\/?)$/.test(path);
      // Never keep HTML. Preserve the server's redirects, errors and permissions.
      if (front || article) event.respondWith(fetch(req).catch(offline));
      return;
    }
    if (!['style','script'].includes(req.destination) || !assets.has(url.href) ||
        ['reload','no-store','no-cache','only-if-cached'].includes(req.cache)) return;
    event.respondWith(asset(req,assets.get(url.href)));
  });
}
