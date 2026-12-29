// The app always runs from the tablet's own complete copy, so it opens instantly and offline.
// An update is downloaded as a whole set and checked against the hashes below. If any file is
// missing or from another version, the old copy stays and it tries again another time.
// An open game is never reloaded: a new version appears the next time the app is opened.
// Run ./release.py before committing; it fills in the list below.
const FILES = {"./": "sha256-QFVMAJBC9Sy+6O2fWpsY8HO2QBz9mmU0UNTwoYmOGng=", "levels.js": "sha256-0ZwYZ1GLW4vO/bRx8LcQODue9hcpizDmfgYXzfZQJ2U=", "game.js": "sha256-V84hnGh+knWaacDohIG7sVFCNrYyGCeP+cWW+wSnkbs=", "manifest.webmanifest": "sha256-Ajm0S/rieGhHhmtQSiNusdw7Ccn3+ozK1i9tJz02jOc=", "icon-192.png": "sha256-jKmcRaMmydDa6WRF2hLLIOrKS6J5aFHm5mXw4Jmq9Mw=", "icon-512.png": "sha256-0h9zaPfG3StG3ETW3b/4bYhZSKA/jhLz2j2JRwOe4Fw="}; // release
const PREFIX = 'gentle-games-';
const CACHE = PREFIX + 'b2a84ccb30'; // release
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
