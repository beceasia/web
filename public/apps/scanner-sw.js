/* BECE Scanner: only public app shell and immutable same-origin assets.
   No document blobs, form fields, user data, APIs, or other site pages. */
const CACHE = "bece-apps-scanner-shell-v1";
const SHELL = "/apps/scanner";
const ICONS = ["/scanner-assets/manifest-v2.webmanifest", "/scanner-assets/icon-192.png", "/scanner-assets/icon-512.png", "/scanner-assets/icon-maskable-512.png", "/scanner-assets/apple-touch-icon.png", "/scanner-assets/engine-v1.mjs", "/scanner-assets/engine-worker-v1.js"];
const staticAsset = (u) => u.origin === self.location.origin && !u.search && /^\/_next\/static\/[\w/\.\-]+\.(?:js|css|woff2?|ttf|otf)$/.test(u.pathname);
const iconAsset = (u) => u.origin === self.location.origin && !u.search && ICONS.includes(u.pathname);
const scannerPage = (u) => u.origin === self.location.origin && !u.search && (u.pathname === SHELL || u.pathname === SHELL + "/");
const publicFetch = (path) => fetch(path, { credentials: "omit", cache: "reload", redirect: "error" });
const cacheable = (r) => r.ok && !r.redirected && r.type !== "opaque" && !r.headers.get("vary")?.toLowerCase().includes("cookie") && !/(?:private|no-store)/i.test(r.headers.get("cache-control") || "") && !r.headers.has("set-cookie");
async function updateShell(cache) {
  const response = await publicFetch(SHELL);
  if (!cacheable(response) || !response.headers.get("content-type")?.includes("text/html")) throw new Error("Scanner shell unavailable");
  const html = await response.clone().text();
  if (!html.includes("BECE Scanner")) throw new Error("Scanner shell unexpected");
  const matches = [...html.matchAll(/\/_next\/static\/[\w/.\-]+\.(?:js|css|woff2?|ttf|otf)(?=["'\\\s<),])/g)].map(m => m[0]);
  const assets = [...new Set([...matches, ...ICONS])];
  if (!matches.length || assets.length > 100) throw new Error("Unexpected scanner shell assets");
  // Finish all app assets before promoting the cached HTML.
  for (const path of assets) {
    const u = new URL(path, self.location.origin);
    if (!staticAsset(u) && !iconAsset(u)) continue;
    if (await cache.match(path)) continue;
    const asset = await publicFetch(path);
    if (!cacheable(asset)) throw new Error("Scanner static asset unavailable");
    await cache.put(path, asset);
  }
  await cache.put(SHELL, response);
  const keep = new Set([SHELL, ...assets]);
  for (const entry of await cache.keys()) {
    if (!keep.has(new URL(entry.url).pathname)) await cache.delete(entry);
  }
}
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await updateShell(cache);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("bece-apps-scanner-shell-") && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const req = event.request;
  const u = new URL(req.url);
  if (req.method !== "GET") return;
  if (req.mode === "navigate" && scannerPage(u)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        // Go online when possible, but only replace cached shell after its asset set is ready.
        await updateShell(cache);
      } catch { /* Use the last complete public shell. */ }
      return (await cache.match(SHELL)) || fetch(req);
    })());
  } else if ((staticAsset(u) && ["script","style","font"].includes(req.destination)) || iconAsset(u)) {
    event.respondWith((async () => {
      const client = event.clientId ? await self.clients.get(event.clientId) : null;
      const workerImport = client && new URL(client.url).origin === self.location.origin && new URL(client.url).pathname === "/scanner-assets/engine-worker-v1.js" && !new URL(client.url).search && u.pathname === "/scanner-assets/engine-v1.mjs" && !u.search;
      if (!client || (!scannerPage(new URL(client.url)) && !workerImport)) return fetch(req);
      const cache = await caches.open(CACHE);
      const hit = await cache.match(u.pathname);
      if (hit) return hit;
      // Only scanner-controlled requests can reach this handler. No query, API or blob.
      const response = await publicFetch(u.pathname);
      if (cacheable(response)) {
        // Bound dynamic cache growth in case browser requests more assets than initial HTML.
        if ((await cache.keys()).length < 140) await cache.put(u.pathname, response.clone());
      }
      return response;
    })());
  }
});
