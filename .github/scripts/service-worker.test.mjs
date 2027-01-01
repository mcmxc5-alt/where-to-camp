// Tests that the phone's saved copy is always one matched set of files. Run with: node --test .github/scripts/service-worker.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = readFileSync(new URL("../../service-worker.js", import.meta.url), "utf8"), BASE = "https://example.test/app/";
// A pretend phone and web server. `site.version` is what the server has now.
function phone() {
  const stores = new Map(), on = {}, site = { version: "1", down: false, broken: "", slow: 0 };
  const caches = {
    async open(n) { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n); return { async put(k, r) { m.set(k, await r.text()); }, async match(k) { return m.has(k) ? new Response(m.get(k)) : undefined; }, async delete(k) { return m.delete(k); } }; },
    async has(n) { return stores.has(n); }, async keys() { return [...stores.keys()]; }, async delete(n) { return stores.delete(n); },
  };
  const self = { registration: { scope: BASE }, location: new URL(BASE), clients: { claim() {} }, skipWaiting() {}, addEventListener: (k, f) => { on[k] = f; } };
  const fetch = async r => { const v = site.version, url = r.url || r; if (site.slow) await new Promise(y => setTimeout(y, site.slow)); if (site.down) throw new Error("no signal"); return site.broken && url.endsWith(site.broken) ? new Response("", { status: 404 }) : new Response(v); };
  let clock = 1e12; class Now extends Date { static now() { return ++clock; } }
  new Function("self", "caches", "fetch", "Date", "setTimeout", code)(self, caches, fetch, Now, (f, ms) => setTimeout(f, ms / 50));
  const life = async k => { let p; on[k]({ waitUntil: x => { p = x; } }); await p; };
  const get = async (path, mode = "no-cors") => { let r, w = Promise.resolve(); on.fetch({ request: { url: BASE + path, method: "GET", mode }, respondWith: x => { r = x; }, waitUntil: x => { w = x; } }); return { text: await (await r).text(), done: w }; };
  const ask = (path, respondWith) => on.fetch({ request: { url: BASE + path, method: "GET", mode: "navigate" }, respondWith, waitUntil() {} });
  return { site, stores, life, ask, start: async () => { await life("install"); await life("activate"); }, open: () => get("", "navigate"), get: async f => (await get(f)).text };
}
const FILES = ["places.json", "backpack.js", "backpack-rules.js", "backpack.css"];
const all = async p => [(await p.open()).text, ...await Promise.all(FILES.map(p.get))].join("");

test("opening with a signal gets the newest set", async () => { const p = phone(); await p.start(); p.site.version = "2"; assert.equal(await all(p), "22222"); });
test("opening with no signal uses the saved set", async () => { const p = phone(); await p.start(); p.site.down = true; assert.equal(await all(p), "11111"); });
test("a set with a file missing is never used", async () => { const p = phone(); await p.start(); p.site.version = "2"; p.site.broken = "backpack.js"; assert.equal(await all(p), "11111"); });
test("a slow update waits for the next opening, and never mixes with the open page", async () => {
  const p = phone(); await p.start(); p.site.version = "2"; p.site.slow = 120;
  const page = await p.open(); assert.equal(page.text, "1"); await page.done;
  assert.equal(await p.get("backpack.js"), "1"); // the update has arrived, but this page started with the old files
  p.site.down = true; p.site.slow = 0; assert.equal(await all(p), "22222");
});
test("the previous version's saved copy is cleared, and old sets don't pile up", async () => {
  const p = phone(); p.stores.set("where-to-camp-v1", new Map()); await p.start(); for (let i = 0; i < 4; i++) await p.open();
  assert.ok(!p.stores.has("where-to-camp-v1")); assert.ok([...p.stores.keys()].filter(k => k.includes("-set-")).length <= 2);
});
test("the print test page is left to the website, and the app still opens at its own address", async () => {
  const p = phone(); await p.start();
  let took = false; p.ask("print-test/", () => { took = true; }); assert.equal(took, false);
  p.ask("", () => { took = true; }); assert.equal(took, true);
});
