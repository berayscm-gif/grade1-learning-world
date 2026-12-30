const CACHE = 'g1lw-v1';   // tăng số phiên bản khi phát hành bản mới
const ASSETS = [
  './', 'index.html', 'css/app.css',
  'js/app.js', 'js/db.js', 'js/dom.js', 'js/mastery.js', 'js/modules.js', 'js/speech.js',
  'data/curriculum/toan1.json', 'data/activities/toan1-bai01.json', 'assets/audio/manifest.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache-first. File âm thanh được lưu khi lần đầu được phát.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  })));
});