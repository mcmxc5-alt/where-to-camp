// Keeps a copy of the app on the phone so it opens with no signal.
// With a signal it tries the newest version first, and uses the saved copy if that is slow or fails.
const CACHE = "where-to-camp-v1";
const FILES = ["./", "places.json", "manifest.json", "icon-180.png", "icon-512.png", "backpack-rules.js", "backpack.js", "backpack.css"];
const WAIT_MS = 2500;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(n => n.startsWith("where-to-camp-") && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  // The forecast comes from another site. The page saves that itself.
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const key = e.request.mode === "navigate" ? new URL("./", self.registration.scope).href : url.origin + url.pathname;
  if (!FILES.some(f => new URL(f, self.registration.scope).href === key)) return;

  const fresh = fetch(key, { cache: "no-cache" }).then(async r => {
    if (!r.ok) throw new Error("status " + r.status);
    await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  const saved = () => caches.open(CACHE).then(c => c.match(key));
  e.respondWith((async () => {
    const slow = new Promise(done => setTimeout(done, WAIT_MS));
    try {
      const first = await Promise.race([fresh, slow]);
      if (first) return first;
    } catch { /* no signal: use the saved copy */ }
    return (await saved()) || fresh;
  })());
  e.waitUntil(fresh.catch(() => {}));
});
