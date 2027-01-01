/* axvolun PWA service worker — caches shell for installable offline launch */
const CACHE = 'axvolun-shell-v10';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'library.js', 'ui.js', 'screensaver.js', 'glide.js', 'manifest.webmanifest', 'assets/axvolun-mark.png', 'assets/axvolun-icon-192.png', 'assets/axvolun-favicon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.includes('spotify-oembed') || url.pathname.endsWith('version.json')) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
