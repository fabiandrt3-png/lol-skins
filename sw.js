// Cache only this gallery's own files. Cross-origin artwork is managed by
// the browser's HTTP cache, never duplicated in Cache Storage.
const root = new URL(self.registration.scope);
const namespace = "lol-skins:" + root.pathname + ":";
const version = "20261222-5";
const name = namespace + version;
const shell = ["./", "manifest.webmanifest", "icons/gallery-192.png", "icons/gallery-512.png",
  ...["app.js", "styles.css", "lore.css", "images.js", "lightbox-hd.js", "english-ui.js",
    "collections.js", "discover.js", "viewer-tools.js"].map(path => path + "?v=" + version)];
const dataFiles = new Set(["version.json", "data/manual-skins.txt", "data/skin-order.json",
  "data/image-overrides.json", "data/lor-skins.json", "data/skin-lore.json", "data/wild-rift-lore.json",
  "data-loader.js", "catalog-order.js", "lore.js", "editions.js"]);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(shell.map(file =>
    new Request(new URL(file, root), { cache: "reload" })))));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(namespace) && key !== name) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
  const path = url.pathname.slice(root.pathname.length);
  const page = path === "" || path === "index.html";
  const data = dataFiles.has(path);
  const member = shell.includes(path + url.search);
  if (!page && !data && !member) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    // Each data file gets one slot even when a scheduled sync bumps version.json.
    const key = page ? root.href : data ? new URL(path, root).href : request.url;
    const existing = await cache.match(key);
    if (member && !page && existing) return existing;
    const tag = url.searchParams.get("v");
    if (data && tag && existing?.url && new URL(existing.url).searchParams.get("v") === tag) return existing;
    let response;
    try {
      response = await fetch(request, page ? { cache: "no-cache" } : {});
    } catch (error) {
      if (existing) return existing;
      throw error;
    }
    if (!response.ok) return existing || response;
    try {
      await cache.put(key, response.clone());
    } catch { /* Private browsing or quota pressure should not block navigation. */ }
    return response;
  })());
});
