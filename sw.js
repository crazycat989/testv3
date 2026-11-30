
const BASE = new URL("./", self.registration.scope);

const resource = (path) => new URL(path, BASE).href;

const CACHE_NAME = "v2-github-pages";

self.addEventListener("fetch", (event) => {
  event.respondWith(
    (async () => {
      try {
        const url = new URL(event.request.url);

        if (
          url.origin === self.location.origin &&
          url.pathname === BASE.pathname
        ) {
          await maybeFlushCache();
        }

        let req = await caches.match(event.request);

        if (req) {
          let headers = new Headers(req.headers);

          headers.set("Cross-Origin-Embedder-Policy", "require-corp");
          headers.set("Cross-Origin-Opener-Policy", "same-origin");

          return new Response(req.body, {
            status: req.status,
            statusText: req.statusText,
            headers: headers,
          });
        }

        return await fetch(event.request);

      } catch (e) {
        console.log("error", e);

        return new Response("Worker error", {
          status: 500,
          statusText: "Network error",
        });
      }
    })()
  );
});

async function installCache() {
  const cache = await caches.open(CACHE_NAME);

  const boot = await fetch(resource("_framework/blazor.boot.json"));

  if (!boot.ok) {
    throw new Error("Failed to load blazor.boot.json");
  }

  const bootjson = await boot.json();

  let resources = [
    "",
    "MILESTONE",
    "_framework/blazor.boot.json",
    "app.ico",
    "backdrop.png",
    "AndyBold.ttf",
    "assets/index.js",
    "assets/index.css",
    // Do not precache bootjson.resources.fingerprinting here.
    // This webport stores its managed runtime payload outside the static
    // _framework directory; those 103 manifest entries are not individual
    // GitHub Pages files and cache.addAll() would fail on the first 404.
  ];

  await cache.addAll(resources.map(resource));
}

self.addEventListener("install", (event) => {
  event.waitUntil(installCache());

  console.log("cache installed");
});

async function maybeFlushCache() {
  const cachedmilestone = await caches.match(
    resource("MILESTONE")
  );

  const response = await fetch(resource("MILESTONE"));

  if (!response.ok) {
    console.log("Could not retrieve MILESTONE");
    return;
  }

  const milestone = await response.text();

  if (cachedmilestone) {
    const cachedmilestoneText = await cachedmilestone.text();

    if (cachedmilestoneText === milestone) {
      console.log("cache up to date");
      return;
    }
  }

  console.log("flushing cache");

  const cacheNames = await caches.keys();

  await Promise.all(
    cacheNames.map((name) => caches.delete(name))
  );
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    maybeFlushCache().then(() => self.clients.claim())
  );
});
