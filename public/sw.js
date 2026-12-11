// Install the complete runnable shell, including generated JavaScript and CSS.
const CACHE_NAME = "gridline-shell-v7";
const applicationScope = new URL(self.registration.scope).pathname;
const STATIC_FILES = ["./manifest.webmanifest", "./gridline-icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const response = await fetch("./index.html", { cache: "reload" });
      if (
        !response.ok ||
        !response.headers.get("content-type")?.includes("text/html")
      )
        throw new Error(`Gridline shell download is not a valid HTML document (HTTP ${response.status}).`);
      const html = await response.clone().text();
      const assets = [
        ...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:[?#][^"]*)?)"/g),
      ]
        .map((match) => new URL(match[1], self.registration.scope))
        .filter((url) => url.origin === self.location.origin)
        .map((url) => url.href);
      await cache.put("./", response.clone());
      await cache.addAll(STATIC_FILES);
      if (assets.length > 0) await cache.addAll([...new Set(assets)]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) =>
                name.startsWith("gridline-shell-") && name !== CACHE_NAME,
            )
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== self.location.origin
  )
    return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const target = new URL(request.url);
          const applicationEntrypoint =
            target.pathname === applicationScope ||
            target.pathname === `${applicationScope}index.html`;
          const isHtml = response.headers
            .get("content-type")
            ?.toLowerCase()
            .includes("text/html");
          if (response.ok && applicationEntrypoint && isHtml) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./", copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match("./")
            .then(
              (cached) =>
                cached ||
                new Response("Reconnect once to prepare Gridline for offline use.", {
                  status: 503,
                  headers: { "Content-Type": "text/plain;charset=utf-8" },
                }),
            ),
        ),
    );
    return;
  }
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
