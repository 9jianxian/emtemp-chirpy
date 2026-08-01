const CACHE_KEY = "pwa-main-v1";
const CORE_ASSETS = [
  "/",
  "/content/templates/chirpy/css/main.css",
  "/content/templates/chirpy/js/main.js"
];

// 安装时缓存核心资源
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_KEY).then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// 激活时清理旧缓存
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => 
      Promise.all(keys
        .filter((key) => key !== CACHE_KEY)
        .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// 缓存优先，回退网络
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});