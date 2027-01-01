// Keeps a copy of the app on the phone so it opens with no signal.
// The files are always saved and served as one matched set, so a new page can never run with an old file, or the other way round.
// With a signal, opening the app gets the newest set first. If that's slow or fails, the last complete set opens instead,
// and a set that finishes late waits for the next opening.
const FILES = ["./", "places.json", "manifest.json", "icon-180.png", "icon-512.png", "backpack-rules.js", "backpack.js", "backpack.css", "map.js", "drives.js", "sky.js", "extras.js", "lock.js"];
const WAIT_MS = 2500, SET = "where-to-camp-set-", META = "where-to-camp-meta";
const full = f => new URL(f, self.registration.scope).href;

// META holds two names: the set in use ("now") and a newer complete one waiting to be used ("next")
const getName = async k => { const r = await (await caches.open(META)).match(full(k)); return r ? r.text() : null; };
const setName = async (k, v) => { const c = await caches.open(META); return v ? c.put(full(k), new Response(v)) : c.delete(full(k)); };

let loading = null;
// Downloads every file, and saves the set only if all of them arrived
const download = () => loading ??= (async () => {
  try {
    const got = await Promise.all(FILES.map(async f => {
      const r = await fetch(new Request(full(f), { cache: "no-cache" }));
      if (!r.ok) throw new Error("status " + r.status);
      return [full(f), new Response(await r.blob(), { headers: { "Content-Type": r.headers.get("Content-Type") || "" } })];
    }));
    const name = SET + Date.now(), c = await caches.open(name);
    for (const [key, r] of got) await c.put(key, r);
    await setName("next", name);
  } finally { loading = null; }
})();
// Switches to the waiting set. Only called when the app is being opened, so an open page keeps the files it started with.
async function useNext() {
  const next = await getName("next");
  if (next && await caches.has(next)) { await setName("now", next); await setName("next", null); }
  const now = await getName("now");
  for (const n of await caches.keys()) if (n.startsWith(SET) && n !== now && n < (now || "")) await caches.delete(n);
}
async function saved(key) {
  const now = await getName("now");
  return now && await caches.has(now) ? (await caches.open(now)).match(key) : undefined;
}

self.addEventListener("install", e => e.waitUntil(download().then(() => self.skipWaiting())));

self.addEventListener("activate", e => e.waitUntil((async () => {
  await useNext();
  for (const n of await caches.keys()) if (n.startsWith("where-to-camp-") && n !== META && !n.startsWith(SET)) await caches.delete(n);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  // The forecast comes from another site. The page saves that itself.
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  // A small page for trying out printing. It isn't part of the app, so the website answers for it.
  if (url.pathname.startsWith(new URL("print-test/", self.registration.scope).pathname)) return;
  const opening = e.request.mode === "navigate", key = opening ? full("./") : url.origin + url.pathname;
  if (!FILES.some(f => full(f) === key) || (opening && !url.href.startsWith(self.registration.scope))) return;
  if (!opening) return e.respondWith((async () => (await saved(key)) || fetch(e.request))());
  const fresh = download().catch(() => {});
  e.respondWith((async () => {
    await Promise.race([fresh, new Promise(done => setTimeout(done, WAIT_MS))]);
    await useNext();
    return (await saved(key)) || fetch(e.request);
  })());
  e.waitUntil(fresh);
});
