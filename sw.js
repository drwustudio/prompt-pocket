const CACHE = 'prompt-pocket-3c11e1aae6';
const FILES = ["./","./assets/index-gloEyMrq.js","./assets/android-1-BOR7DRDs.webp","./assets/android-2-B3vpexKM.webp","./assets/android-3-CjPNRo32.webp","./assets/index-Cq0qcQBp.css","./assets/ios-1-DNif6Nzb.webp","./assets/ios-2-CTLSTvtq.webp","./assets/ios-3-BdKKyZo2.webp","./manifest.webmanifest","./icon-v2-192.png"];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('prompt-pocket-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // 頁面先走網路（才拿得到新版），離線時用快取；其他檔案名稱帶雜湊，先用快取。
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache: 'no-cache' }).catch(() => caches.match('./')));
    return;
  }
  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});
