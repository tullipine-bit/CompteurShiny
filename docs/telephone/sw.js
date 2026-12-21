// Compteur Shiny (téléphone) – marche aussi sans internet : la page est gardée, et chaque image vue l'est aussi.
const V = 'cs-tel-1';
const APP = ['./', 'index.html', 'app.js', 'data.js', 'rom.js', 'save.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(APP)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k.startsWith('cs-tel')).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'raw.githubusercontent.com' && u.pathname.includes('/PokeAPI/sprites/')) {
    // images des Pokémon : d'abord la copie gardée
    e.respondWith(caches.open('cs-tel-sprites').then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (u.origin === location.origin) {
    // la page : d'abord internet (pour avoir les mises à jour), sinon la copie gardée
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const cl = r.clone(); caches.open(V).then((c) => c.put(e.request, cl)); } return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
  }
});
