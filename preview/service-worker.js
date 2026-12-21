const CACHE_PREFIX = "liftlog-preview-shell-";
const CACHE_NAME = CACHE_PREFIX + "v2";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "../src/ui/styles.css",
  "../src/ui/app.js",
  "../src/domain/schema.js",
  "../src/domain/migrate-legacy.js",
  "../src/domain/migrate-v4-to-v5.js",
  "../src/domain/validate-store.js",
  "../src/domain/training-metrics.js",
  "../src/features/workouts/program.js",
  "../src/features/workouts/session.js",
  "../src/features/workouts/rest-timer.js",
  "../src/features/workouts/exercise-guidance.js",
  "../src/features/workouts/exercise-substitutions.js",
  "../src/storage/browser-store.js",
  "../src/storage/workout-draft-store.js",
  "../icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put("./index.html", response.clone());
        return response;
      } catch {
        return (await cache.match("./index.html")) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
