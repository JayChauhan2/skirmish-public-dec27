// Shell service worker. Hashed /assets/* can be cache-first; HTML must never
// freeze on an old deploy (that left playtesters stuck on the campaign map /
// blank blue overlays after BATTLE! was restored to portrait cards).
//
// Bump CACHE_VERSION when the strategy changes so activate() drops old caches.
const CACHE_VERSION = "skirmish-shell-v2";

const SHELL_ASSETS = ["./manifest.json", "./icons/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(SHELL_ASSETS)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("skirmish-shell-") && key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (url.pathname.includes("/api/")) return;
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  const isDocument =
    request.mode === "navigate" ||
    request.destination === "document" ||
    url.pathname === "/" ||
    url.pathname.endsWith(".html");

  // Always take network for the app shell so deploys actually reach players.
  if (isDocument || url.pathname.endsWith("/sw.js")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic" && isDocument) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || Response.error())),
    );
    return;
  }

  // Hashed bundles / art: cache-first is fine (filename changes each build).
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
