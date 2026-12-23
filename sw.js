// Vista+ : fonctionne hors connexion. Changer VERSION à chaque mise à jour du kit.
const VERSION = "vista-r44-1";
const FILES = ["./", "index.html", "manifest.webmanifest", "icons/icon-192-pile.png", "icons/icon-512-pile.png", "icons/maskable-512-pile.png", "icons/apple-touch-icon-pile.png"];
self.addEventListener("install", e => {
  // r42-2 : copies prises sur le réseau (cache: "reload"), jamais dans le cache HTTP du navigateur, qui pouvait garder l'ancienne page dix minutes
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// r42-2 : la page elle-même vient d'abord du réseau (une nouvelle version s'affiche dès la première ouverture),
// avec repli sur la copie hors connexion si le réseau ne répond pas en 4 secondes ; le reste : cache d'abord.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(caches.open(VERSION).then(async c => {
      const net = fetch(e.request, {cache: "no-cache"}).then(r => { if (r && r.ok) c.put("index.html", r.clone()); return r; }).catch(() => null);
      const late = new Promise(ok => setTimeout(() => ok(null), 4000));
      const r = await Promise.race([net, late]);
      if (r && r.ok) return r;
      return (await c.match(e.request, {ignoreSearch: true})) || (await c.match("index.html")) || (await net) || Response.error();
    }));
    return;
  }
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, {ignoreSearch: true});
    const net = fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (await c.match("index.html")) || Response.error();
  }));
});
