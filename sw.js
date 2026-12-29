// The app always runs from the tablet's own complete copy, so it opens instantly and offline.
// An update is downloaded as a whole set and checked against the hashes below. If any file is
// missing or from another version, the old copy stays and it tries again another time.
// An open game is never reloaded: a new version appears the next time the app is opened.
// Run ./release.py before committing; it fills in the list below.
const FILES = {"./": "sha256-/1/1qu+hwk0+by+AQF7kRyBkjfcBwFqLYYqtKOXBUFc=", "levels.js": "sha256-wll5ITSfWUCaN4+a6cobTq+sGMqPzSyqFuGCwzBLr5k=", "arrows.js": "sha256-WDIpF3rGnfaopEQAk21mJAQiL+whVUJDIJMjMPtWyns=", "garden.js": "sha256-X/fBV44caGOtcQMDsqA9L2CKCL5fmfYdnFfiThyvoIg=", "tiles.js": "sha256-X6Hh+mNxTQLXEraXs31JTlpTH3hvAEdMpnOQeDR/rVw=", "solitaire.js": "sha256-JQTPmkw8rFronEHZCoBesRR+2eSD1iTtCfFj3GrYjZ4=", "words.js": "sha256-7ucVJDi5fI3/Hi51ugSf9foVsgXv4P5NkkeIvfdI5Us=", "shell.js": "sha256-9ckgJ199AcI/lRN/f8ghijB1MlaN3X9YPg/YUlpGvMA=", "manifest.webmanifest": "sha256-Ajm0S/rieGhHhmtQSiNusdw7Ccn3+ozK1i9tJz02jOc=", "icon-192.png": "sha256-jKmcRaMmydDa6WRF2hLLIOrKS6J5aFHm5mXw4Jmq9Mw=", "icon-512.png": "sha256-0h9zaPfG3StG3ETW3b/4bYhZSKA/jhLz2j2JRwOe4Fw="}; // release
const PREFIX = 'gentle-games-';
const CACHE = PREFIX + 'fc7cdc7d77'; // release
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(
    Object.entries(FILES).map(([f, integrity]) => new Request(f, { cache: 'reload', integrity })))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(hit => hit || fetch(e.request)));
});
