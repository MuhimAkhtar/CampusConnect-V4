// Keeps files that never change (their names hold a hash). Pages and data always come from the network.
const CACHE = "cc-assets-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/static/app/assets/")) {
    e.respondWith(caches.open(CACHE).then(async (cache) => {
      const kept = await cache.match(e.request);
      if (kept) return kept;
      const fresh = await fetch(e.request);
      if (fresh.ok) {
        cache.put(e.request, fresh.clone());
        cache.keys().then((keys) => keys.slice(0, Math.max(0, keys.length - 80)).forEach((k) => cache.delete(k)));
      }
      return fresh;
    }));
  } else if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => new Response(
      '<!doctype html><meta name="viewport" content="width=device-width"><title>Offline</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#0b1620;color:#eaf3f7;text-align:center"><div><h1>You are offline</h1><p>Check your internet, then try again.</p><p><a href="" style="color:#ff7a55">Try again</a></p></div>',
      { headers: { "Content-Type": "text/html" } })));
  }
});
