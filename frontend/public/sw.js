// Keeps what the learner has opened so it still works offline.
const CACHE = "sugam-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.add("/")).catch(() => {})); });
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  const api = u.pathname.startsWith("/api/");
  const font = u.host.includes("fonts.g");
  if (!api && !font && u.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (r.mode === "navigate") return fetch(r).catch(() => cache.match("/"));
    const hit = await cache.match(r);
    const net = fetch(r).then((res) => { if (res.ok) cache.put(r, res.clone()); return res; }).catch(() => null);
    if (api) {  // fresh when online, saved copy when not
      return (await net) || hit || new Response(JSON.stringify({ detail: "You are offline, and this has not been saved yet." }), { status: 503, headers: { "Content-Type": "application/json" } });
    }
    return hit || (await net) || Response.error();
  })());
});
