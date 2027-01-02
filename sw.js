/* Aescendex app: pages load fresh when online and fall back to the saved copy offline. */
const CACHE = 'aescendex-v20';
const CORE = ['/', '/assets/portal.js', '/assets/mark.webp', '/assets/mark-sm.webp', '/assets/icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !fonts) return;
  // Music streams in pieces (range requests); let the browser fetch it directly so it plays everywhere, iPhone included.
  if (same && url.pathname.startsWith('/assets/music/')) return;
  // Member pages are locked on the server: always go to the network, never keep a copy.
  if (same && /^\/(dashboard|jobs|outreach|wins|owner|scripts|admin|setup|objections|communications|leaderboard|profile|slides|support|roadmap|interview|mastermind|call-reviews)(\/|$)/.test(url.pathname)) return;
  if (req.mode === 'navigate' || (same && /\.(html|js|webmanifest)$|\/$/.test(url.pathname))) {
    // Network first so new offers show up right away; saved copy when offline.
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('/'))));
  } else {
    // Images and fonts: saved copy first.
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    })));
  }
});
