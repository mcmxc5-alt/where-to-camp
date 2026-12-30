// Tests My Gear in backpack.js: saving, search, the quick-start checklist and backups. All gear here is made up.
// Run with: node --test .github/scripts/backpack-gear.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import Gear from "../../backpack.js";
import Backpack from "../../backpack-rules.js";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
// A stand-in for the phone's storage. `full` makes every save fail, like a phone that is out of room.
const phone = (start = {}) => { const m = new Map(Object.entries(start)); return { m, full: false, getItem: k => m.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error("full"); m.set(k, String(v)); } }; };
const tent = { name: "Tent", category: "shelter" };
const withGear = (...items) => items.reduce((d, i) => Gear.save(d, i).data, Gear.empty());

/* Items */
test("a name and category are enough", () => {
  const [i] = withGear(tent).gear;
  assert.deepEqual([i.name, i.category, i.qty, i.condition, i.always], ["Tent", "shelter", 1, "ready", false]);
  assert.ok(i.id);
});
test("an item without a name or a real category isn't saved, and says why", () => {
  for (const [bad, words] of [[{ name: "  ", category: "shelter" }, /name/], [{ name: "Tent", category: "boats" }, /category/]]) {
    const r = Gear.save(Gear.empty(), bad);
    assert.match(r.problem, words);
    assert.deepEqual(r.data.gear, []);
  }
});
test("saving an item again edits it in place", () => {
  const d = withGear(tent, { name: "Stove", category: "cooking" }), r = Gear.save(d, { ...d.gear[0], name: "Big tent" }).data;
  assert.deepEqual(r.gear.map(i => i.name), ["Big tent", "Stove"]);
  assert.equal(r.gear[0].id, d.gear[0].id);
});
test("details keep only real values, so a blank isn't saved as zero", () => {
  const [i] = withGear({ name: "Bag", category: "sleep", qty: "2", details: { ratingF: "20", ratingType: "limit", weightLb: "", rValue: "abc", capacityGal: "-3", size: "huge", waterproof: "" } }).gear;
  assert.deepEqual(i.details, { ratingF: 20, ratingType: "limit" });
  assert.equal(i.qty, 2);
});
test("a rating of zero or below is kept", () => {
  assert.equal(withGear({ name: "Bag", category: "sleep", details: { ratingF: "0" } }).gear[0].details.ratingF, 0);
  assert.equal(withGear({ name: "Bag", category: "sleep", details: { ratingF: "-20" } }).gear[0].details.ratingF, -20);
});
test("waterproof can be yes, no or not said", () => {
  const w = v => withGear({ name: "Jacket", category: "clothing", details: { waterproof: v } }).gear[0].details.waterproof;
  assert.deepEqual([w("yes"), w("no"), w(true), w(false), w("")], [true, false, true, false, undefined]);
});
test("a silly amount becomes a sensible one", () => {
  const q = qty => withGear({ ...tent, qty }).gear[0].qty;
  assert.deepEqual([q(0), q(-4), q("x"), q(2.7), q(5000)], [1, 1, 1, 2, 99]);
});
test("deleting returns what's needed to undo it in the same spot", () => {
  const d = withGear(tent, { name: "Stove", category: "cooking" }, { name: "Mug", category: "cooking" }), r = Gear.remove(d, d.gear[1].id);
  assert.deepEqual(r.data.gear.map(i => i.name), ["Tent", "Mug"]);
  assert.deepEqual(Gear.putBack(r.data, r.undo).gear, d.gear);
});

/* Finding gear */
test("search matches names, notes, categories and what an item is", () => {
  const d = withGear({ name: "Kelty Cosmic", category: "sleep", kind: "bag", notes: "blue sack" }, { name: "Two-burner stove", category: "cooking" });
  for (const q of ["cosmic", "BLUE", "sleeping bag", "kelty blue", "sleep"]) assert.deepEqual(Gear.search(d.gear, q).map(i => i.name), ["Kelty Cosmic"], q);
  assert.equal(Gear.search(d.gear, "  ").length, 2);
  assert.equal(Gear.search(d.gear, "canoe").length, 0);
});
test("the list is grouped in category order, with names in order", () => {
  const d = withGear({ name: "Stove", category: "cooking" }, { name: "Tent", category: "shelter" }, { name: "Awning", category: "shelter" });
  assert.deepEqual(Gear.grouped(d.gear).map(g => [g.category, g.items.map(i => i.name)]), [["shelter", ["Awning", "Tent"]], ["cooking", ["Stove"]]]);
});

/* Fields and the checklist */
test("each kind of item asks only for details that fit it", () => {
  const f = (kind, category) => Gear.fieldsFor({ kind, category, name: "x" });
  assert.deepEqual(f("bag", "sleep"), ["ratingF", "ratingType"]);
  assert.deepEqual(f("pad", "sleep"), ["rValue"]);
  assert.deepEqual(f("waterContainer", "water"), ["capacityGal"]);
  assert.deepEqual(f("rainJacket", "clothing"), ["waterproof"]);
  assert.deepEqual(f("stove", "cooking"), ["fuel"]);
  assert.deepEqual(f("tent", "shelter"), []);
});
test("a detail that no longer fits an item is dropped when it's saved as another kind", () => {
  const d = withGear({ name: "Thing", category: "sleep", kind: "bag", details: { ratingF: 20, weightLb: 3 } });
  const i = Gear.save(d, { ...d.gear[0], kind: "pad" }).data.gear[0];
  assert.deepEqual(i.details, { weightLb: 3 });
});
test("every kind of gear belongs to a category the app offers", () => {
  for (const k of Backpack.KINDS) assert.ok(Gear.CATEGORIES.includes(k.category), k.id);
});
test("ticking the checklist adds an item the packing rules recognize", () => {
  for (const k of Backpack.KINDS) {
    const d = Gear.toggleQuick(Gear.empty(), k.id).data;
    assert.equal(d.gear.length, 1);
    assert.equal(Backpack.kindOf(d.gear[0]), k.id);
    assert.equal(d.gear[0].category, k.category);
  }
});
test("unticking takes a plain item off again", () => {
  const d = Gear.toggleQuick(Gear.empty(), "tent").data;
  assert.deepEqual(Gear.toggleQuick(d, "tent").data.gear, []);
});
test("unticking never deletes an item with details you entered", () => {
  let d = Gear.toggleQuick(Gear.empty(), "bag").data;
  d = Gear.save(d, { ...d.gear[0], details: { ratingF: 20 } }).data;
  const r = Gear.toggleQuick(d, "bag");
  assert.deepEqual(r.data.gear, d.gear);
  assert.match(r.problem, /My Gear/);
});
test("the checklist shows gear you typed in yourself as owned", () => {
  assert.ok(Gear.owned(withGear({ name: "Big Agnes tent", category: "shelter" })).has("tent"));
});

/* Saving on the phone */
test("gear survives closing and reopening the app", () => {
  const p = phone(), d = withGear(tent);
  assert.equal(Gear.write(p, d), true);
  assert.deepEqual(Gear.load(p).data, d);
});
test("only Backpack's own saved data is written", () => {
  const p = phone({ usual: "1", permitDate: "2", forecast: "3", todo: "4", flatScene: "5" });
  Gear.write(p, withGear(tent));
  assert.deepEqual([...p.m.keys()], ["usual", "permitDate", "forecast", "todo", "flatScene", "backpack"]);
  assert.deepEqual(["usual", "permitDate", "forecast", "todo", "flatScene"].map(k => p.m.get(k)), ["1", "2", "3", "4", "5"]);
});
test("a phone that can't save says so", () => {
  const p = phone(); p.full = true;
  assert.equal(Gear.write(p, withGear(tent)), false);
});
test("saved data that can't be read is kept aside, never overwritten", () => {
  const p = phone({ backpack: "{oops" }), r = Gear.load(p);
  assert.match(r.problem, /couldn't be read/);
  assert.equal(p.m.get("backpackUnreadable"), "{oops");
  assert.deepEqual(r.data.gear, []);
});
test("data from a newer version of the app is left alone", () => {
  const saved = JSON.stringify({ version: 99, gear: [{ name: "x" }] }), p = phone({ backpack: saved }), r = Gear.load(p);
  assert.match(r.problem, /newer version/);
  assert.equal(r.locked, true);
  assert.equal(p.m.get("backpack"), saved);
});
test("one bad item doesn't lose the rest, and is kept aside", () => {
  const good = withGear(tent), p = phone({ backpack: JSON.stringify({ ...good, gear: [...good.gear, { id: "z" }, null] }) }), r = Gear.load(p);
  assert.deepEqual(r.data.gear, good.gear);
  assert.match(r.problem, /2 items/);
  assert.ok(p.m.get("backpackUnreadable"));
});

/* Backup */
const full = () => withGear({ name: "Bag <b>\"é\" 🏕", category: "sleep", kind: "bag", qty: 2, notes: "line one\nline two", condition: "repair", always: true, details: { ratingF: -5, ratingType: "comfort", weightLb: 2.5, size: "small" } }, tent);
test("a backup brought back in gives exactly the same gear", () => {
  const d = { ...full(), settings: { sleeper: "cold", dogWeightLb: 40 } }, r = Gear.readBackup(Gear.backupText(d, 0));
  assert.deepEqual(r.data.gear, d.gear);
  assert.deepEqual(r.data.settings, d.settings);
});
test("a damaged or unrelated file is refused with a plain reason", () => {
  for (const text of ["", "{", "[]", "null", "{\"gear\":[]}", JSON.stringify({ app: "good-dirt-backpack", version: 1, gear: "x" })]) assert.match(Gear.readBackup(text).problem, /isn't a Good Dirt gear backup|damaged/, text);
  assert.match(Gear.readBackup(JSON.stringify({ app: "good-dirt-backpack", version: 99, gear: [] })).problem, /newer version/);
});
test("a backup with a broken item is refused whole, so nothing goes missing unnoticed", () => {
  const b = JSON.parse(Gear.backupText(full(), 0)); b.gear.push({ id: "z" });
  assert.match(Gear.readBackup(JSON.stringify(b)).problem, /damaged/);
});
test("adding a backup keeps your gear and skips what you already have", () => {
  const mine = withGear(tent), other = { ...full(), gear: [...full().gear, { ...mine.gear[0], name: "Old tent name" }] }, r = Gear.merge(mine, other);
  assert.deepEqual([r.added, r.skipped], [2, 1]);
  assert.equal(r.data.gear.find(i => i.id === mine.gear[0].id).name, "Tent");
  assert.equal(r.data.gear.length, 3);
});
test("importing keeps the previous gear so it can be put back", () => {
  const p = phone(), before = withGear(tent); Gear.write(p, before);
  assert.equal(Gear.replaceAll(p, full()), true);
  assert.equal(Gear.load(p).data.gear.length, 2);
  assert.equal(Gear.previous(p).gear.length, 1);
  Gear.restorePrevious(p);
  assert.deepEqual(Gear.load(p).data.gear, before.gear);
});
test("if the previous gear can't be kept, the import doesn't happen", () => {
  const p = phone(), before = withGear(tent); Gear.write(p, before); p.full = true;
  assert.equal(Gear.replaceAll(p, full()), false);
  assert.deepEqual(Gear.load(p).data, before);
});
test("a backup reminder shows until the latest gear is backed up", () => {
  let d = withGear(tent);
  assert.equal(Gear.needsBackup(Gear.empty()), false);
  assert.equal(Gear.needsBackup(d), true);
  d = Gear.markBackedUp(d, 1000);
  assert.equal(Gear.needsBackup(d), false);
  assert.equal(Gear.needsBackup(Gear.save(d, { name: "Mug", category: "cooking" }).data), true);
});

/* The app's files */
test("every file the page loads is kept on the phone for use with no signal", () => {
  const page = read("index.html"), kept = JSON.parse(read("service-worker.js").match(/const FILES = (\[[^\]]*\])/)[1]);
  const loads = [...page.matchAll(/<(?:script[^>]* src|link rel="stylesheet" href)="([^":]+)"/g)].map(m => m[1]);
  assert.ok(loads.includes("backpack-rules.js") && loads.includes("backpack.js") && loads.includes("backpack.css"));
  for (const f of loads) assert.ok(kept.includes(f), f);
});
test("Backpack's screens don't clash with names Good Dirt already uses", () => {
  const page = { document: { addEventListener() {} } }; vm.createContext(page);
  for (const f of ["backpack-rules.js", "backpack.js"]) vm.runInContext(read(f), page);
  assert.deepEqual(Object.keys(page), ["document", "Pack"]); // Pack is how the trip plan asks for its two lists
});
test("Backpack uses Good Dirt's shared colors, so a new color scheme reaches it too", () => {
  assert.deepEqual(read("backpack.css").match(/#[0-9a-f]{3,8}(?=[;\s,})"])|%23[0-9a-f]{3,6}/gi) || [], []);
});
