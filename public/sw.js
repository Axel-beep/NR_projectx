// Service worker: when a page can't load because there is no internet, show
// /offline.html instead of the browser's error. Nothing else is cached, so
// students never see old photos.
// After editing offline.html, raise this number so phones fetch it again: 1
const LOGO = "/logo.png";
const OFFLINE = "/offline.html";

async function save() {
  const cache = await caches.open("offline");
  await cache.add(LOGO);
  const res = await fetch(OFFLINE, { cache: "reload" });
  if (!res.ok) throw new Error("offline.html failed to load");
  // Saved as a new Response: Cloudflare redirects /offline.html to /offline,
  // and browsers refuse to show a redirected response as a page.
  await cache.put(OFFLINE, new Response(await res.text(), { headers: { "Content-Type": "text/html; charset=utf-8" } }));
}

self.addEventListener("install", (event) => event.waitUntil(save()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
  } else if (new URL(request.url).pathname === LOGO) {
    event.respondWith(fetch(request).catch(() => caches.match(LOGO)));
  }
});
