// Tests packing lists for the real camps: Good Dirt's decisions and places.json, joined to Backpack's rules by Trips in backpack.js.
// All gear and trips here are made up. Run with: node --test .github/scripts/backpack-trips.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Gear from "../../backpack.js";
import Backpack from "../../backpack-rules.js";
import { fullKit, item } from "./backpack-samples.mjs";

const { Trips } = Gear;
const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const page = read("index.html");
const app = new Function(page.match(/<script id="logic">([\s\S]*?)<\/script>/)[1] + ";return{weather,rule,ruleOK,snowNear,addDays}")();
const TODAY = "2026-12-28", FRIDAY = "2027-01-01";
const places = (change = () => {}) => { const d = JSON.parse(read("places.json")); d.checkedOn = TODAY; change(d); return d; };
const IDS = places().places.map(p => p.id);

// 7 past days and 16 from today, like the real forecast. `day` sets values for every place and day.
function forecast(day = {}, change = () => {}) {
  const out = {}, base = { high: 68, low: 48, gust: 10, rain: 0, wet: 0, snow: 0, uv: 2, wind: 5, ...day };
  for (const id of IDS) {
    out[id] = { time: Array.from({ length: 23 }, (_, i) => app.addDays(TODAY, i - 7)) };
    for (const [k, v] of Object.entries(base)) out[id][k] = Array(23).fill(v);
    change(out[id], id);
  }
  return { savedAt: 0, places: out };
}
const start = (camp, extra) => ({ ...Trips.start({ camp, start: FRIDAY, nights: 2, dog: false, fire: false }), ...extra });
const listFor = (camp, { fc = forecast(), data = places(), gear = [], settings, ...extra } = {}) => Backpack.plan(Trips.build(app, { data, fc, today: TODAY }, start(camp, extra)), gear, settings);
const bring = (l, id) => l.bring.find(b => b.id === id), missing = (l, kind) => l.missing.find(m => m.kind === kind), note = (l, id) => l.notes.find(n => n.id === id);

/* Every camp */
for (const id of IDS) test(`${id}: every line has a reason, and water is carried unless it's confirmed`, () => {
  const camp = places().places.find(p => p.id === id);
  for (const fc of [forecast(), null]) for (const gear of [[], fullKit()]) {
    const l = listFor(id, { fc, gear, dog: true, fire: true });
    for (const x of [...l.bring, ...l.missing, ...l.leave]) assert.ok(x.reason && !/undefined|null|NaN/.test(JSON.stringify(x)), JSON.stringify(x));
    for (const n of l.notes) assert.ok(n.text && !/undefined|null|NaN/.test(n.text), n.text);
    const w = bring(l, "supply:water");
    if (camp.site.water.state === "yes") assert.match(w.reason, /listed at camp/); else assert.match(w.math, /spare day/);
    assert.ok(note(l, "fire").checked && note(l, "fire").link.startsWith("https://"));
  }
});
test("a camp that's no longer in the app gives no list", () => assert.equal(Trips.build(app, { data: places(), fc: null, today: TODAY }, start("gone")), null));

/* The trips the plan promises, through real camp data */
test("warm dry desert: carry all the water, and shade", () => {
  const l = listFor("blair-valley", { fc: forecast({ high: 92, uv: 9 }) });
  assert.equal(bring(l, "supply:water").qty, 8);
  assert.match(bring(l, "supply:water").reason, /Unknown, check before you go/);
  assert.ok(missing(l, "canopy").essential);
});
test("freezing mountain night flags a summer bag", () => {
  const l = listFor("paso-picacho", { fc: forecast({ high: 45, low: 28 }), gear: [item("bag", "Summer bag", { ratingF: 40, ratingType: "comfort" })] });
  assert.match(missing(l, "bag").reason, /not warm enough/);
  assert.ok(missing(l, "hatGloves").essential);
});
test("rain and wind at the coast", () => {
  const l = listFor("san-elijo", { fc: forecast({ rain: 80, wet: .6, gust: 38, wind: 26 }) });
  assert.ok(missing(l, "rainJacket").essential && missing(l, "stakes").essential);
  assert.match(note(l, "wind").text, /Consider another date/);
});
test("steady wind alone is enough for a warning", () => assert.match(note(listFor("san-elijo", { fc: forecast({ gust: 30, wind: 26 }) }), "wind").text, /Steady wind of 26 mph/));
test("Cottonwood: a confirmed campfire gets firewood, and there's no water", () => {
  const l = listFor("cottonwood", { fire: true });
  assert.equal(bring(l, "supply:firewood").qty, 2);
  assert.match(bring(l, "supply:water").reason, /no water at camp/);
  assert.equal(missing(l, "firePan"), undefined);
  assert.match(note(l, "fire").detail, /Red Flag/);
});
test("an established campground with water and toilets needs a day's water and no wag bags", () => {
  const l = listFor("paso-picacho");
  assert.equal(bring(l, "supply:water").qty, 1);
  assert.equal(bring(l, "supply:wagBags"), undefined);
});
test("a fire ban takes firewood off the list and leaves stoves unknown", () => {
  const l = listFor("mine-wash", { fire: true, data: places(d => Object.assign(d.sharedRules.abdspFire, { state: "banned", confirms: true })) });
  assert.equal(bring(l, "supply:firewood"), undefined);
  assert.match(note(l, "fire").text, /banned/);
  assert.match(bring(l, "supply:food").name, /no cooking/);
});
test("a fire rule that isn't confirmed is never treated as allowed", () => {
  const l = listFor("cottonwood", { fire: true, data: places(d => { d.checkedOn = "2026-12-01"; }) });
  assert.equal(bring(l, "supply:firewood"), undefined);
  assert.match(note(l, "fire").text, /Unknown, check before you go/);
});
test("with a dog at Anza-Borrego, bedding is needed on any night, because dogs sleep inside", () => {
  const l = listFor("blair-valley", { fc: forecast({ low: 60 }), dog: true });
  assert.match(missing(l, "dogBed").reason, /tent or car/);
  assert.ok(missing(l, "leash").essential);
  assert.equal(missing(listFor("blair-valley"), "leash"), undefined);
});
test("a dog where the rule isn't confirmed gets a warning", () => assert.match(note(listFor("cottonwood", { dog: true }), "dog").text, /Unknown/));

/* Toilets only campers report */
test("a toilet only campers report means a few wag bags as backup", () => {
  const b = bring(listFor("blair-valley", { people: 2 }), "supply:wagBags");
  assert.equal(b.qty, 2);
  assert.match(b.reason, /Campers report.*isn't confirmed/);
});
test("no toilet reported means a full set of wag bags", () => assert.equal(bring(listFor("mine-wash", { people: 2 }), "supply:wagBags").qty, 6));

/* Weather */
test("the trip uses the worst day and night of the forecast", () => {
  const fc = forecast({}, f => { const i = f.time.indexOf(FRIDAY); f.uv[i + 1] = 7; f.wind[i + 1] = 22; f.low[i + 2] = 31; f.wet[i] = .4; });
  const w = Trips.build(app, { data: places(), fc, today: TODAY }, start("blair-valley")).weather;
  assert.deepEqual([w.mode, w.uv, w.wind, w.low, w.wet, w.snow], ["normal", 7, 22, 31, .4, 0]);
});
test("a forecast saved before UV and wind were added counts them as unknown, not zero", () => {
  const fc = forecast({}, f => { delete f.uv; delete f.wind; });
  const w = Trips.build(app, { data: places(), fc, today: TODAY }, start("blair-valley")).weather;
  assert.deepEqual([w.uv, w.wind], [null, null]);
  assert.match(missing(listFor("blair-valley", { fc }), "sunHat").reason, /UV isn't known/);
});
test("one day without a number makes it unknown", () => {
  const fc = forecast({}, f => { const i = f.time.indexOf(FRIDAY); f.uv[i + 1] = null; f.snow[i + 2] = null; });
  const w = Trips.build(app, { data: places(), fc, today: TODAY }, start("blair-valley")).weather;
  assert.deepEqual([w.uv, w.snow], [null, null]);
});
test("a high UV day still counts when another day is unknown", () => {
  const fc = forecast({ uv: 9 }, f => { f.uv[f.time.indexOf(FRIDAY) + 1] = null; });
  assert.ok(missing(listFor("blair-valley", { fc }), "canopy"));
});
test("no weather: says so, and labels the usual temperatures", () => {
  const l = listFor("blair-valley", { fc: null });
  assert.match(l.weather.label, /couldn't load.*usual/);
  assert.equal(l.weather.sure, false);
});
test("dates past the forecast aren't blamed on loading", () => {
  assert.match(listFor("blair-valley", { start: "2027-02-12" }).weather.label, /beyond the forecast.*usual/);
  const fc = forecast({}, f => { f.gust.fill(null, 20); });
  assert.match(listFor("blair-valley", { fc, start: "2027-01-11" }).weather.label, /beyond the forecast/);
});
test("a forecast for only some nights plans for the unknown ones", () => {
  const l = listFor("blair-valley", { start: "2027-01-11", nights: 3 });
  assert.match(l.weather.label, /only some nights/);
  assert.match(missing(l, "sunHat").reason, /UV isn't known/);
});
test("snow the week before the trip is mentioned, with chains", () => {
  const l = listFor("paso-picacho", { fc: forecast({}, f => { f.snow[f.time.indexOf(FRIDAY) - 2] = 2; }) });
  assert.match(missing(l, "snowChains").reason, /week before/);
  assert.equal(missing(l, "rainJacket"), undefined);
});

/* Your edits */
const gear = fullKit(), chair = gear.find(g => g.name === "Camp chair"), winter = gear.find(g => g.name === "Winter bag");
const seen = (t, fc = forecast(), g = gear) => Trips.view(Backpack.plan(Trips.build(app, { data: places(), fc, today: TODAY }, t), g), t, g);
const row = (v, id) => v.bring.find(b => b.id === id);
test("checkmarks, amounts, added and removed items survive a new forecast", () => {
  let t = start("blair-valley"), v = seen(t);
  t = Trips.mark(t, row(v, "supply:water"), { qty: 9 });
  t = Trips.mark(t, row(v, "gear:" + winter.id) || { id: "gear:" + winter.id, name: "Winter bag", qty: 1 }, { on: true, done: 1 });
  t = Trips.mark(t, row(v, "gear:" + chair.id), { off: true });
  t = Trips.add(t, "Playing cards");
  const own = Object.keys(t.marks).find(k => k.startsWith("own:"));
  t = Trips.mark(t, { id: own, name: "Playing cards", qty: 1 }, { done: 1 });
  for (const fc of [forecast(), forecast({ high: 95, low: 70 }), forecast({ high: 40, low: 20, snow: 2, rain: 90 }), null]) {
    v = seen(t, fc);
    assert.equal(row(v, "supply:water").qty, 9);
    assert.ok(row(v, "supply:water").suggested !== 9);
    assert.ok(row(v, "gear:" + winter.id).done);
    assert.equal(row(v, "gear:" + chair.id), undefined);
    assert.ok(v.removed.some(r => r.id === "gear:" + chair.id));
    assert.ok(row(v, own).done);
  }
});
test("a removed item can be put back", () => {
  let t = start("blair-valley"); const r = row(seen(t), "gear:" + chair.id);
  t = Trips.mark(Trips.mark(t, r, { off: true }), r, { off: false });
  assert.ok(row(seen(t), r.id)); assert.deepEqual(t.marks, {});
});
test("gear left home can be brought anyway, and says why it was left", () => {
  const t0 = start("blair-valley"), v = seen(t0, forecast({ low: 60 })), x = v.leave.find(l => l.name === "Winter bag" || l.name === "Summer bag");
  const after = seen(Trips.mark(t0, x, { on: true }), forecast({ low: 60 }));
  assert.match(row(after, x.id).reason, /You added this/);
  assert.ok(!after.leave.some(l => l.id === x.id));
});
test("something packed stays on the list if a new forecast no longer calls for it", () => {
  let t = start("cottonwood", { fire: true });
  t = Trips.mark(t, row(seen(t), "supply:firewood"), { done: 2 });
  const b = row(seen({ ...t, fire: false }), "supply:firewood");
  assert.ok(b.done); assert.match(b.reason, /No longer suggested/);
});
test("packed water says so when more is needed later", () => {
  let t = start("blair-valley"); const b = row(seen(t), "supply:water");
  t = Trips.mark(t, b, { done: b.qty });
  assert.match(row(seen(t, forecast({ high: 95 })), "supply:water").warn, new RegExp(`You packed ${b.qty}\\. Now it's 8`));
});
test("gear deleted from My Gear stays if it was packed, and says so", () => {
  let t = start("blair-valley"); const b = row(seen(t), "gear:" + chair.id);
  t = Trips.mark(t, b, { done: 1 });
  assert.match(row(seen(t, forecast(), gear.filter(g => g !== chair)), b.id).reason, /No longer in My Gear/);
});
test("a missing item can be checked off once you have it", () => {
  let t = start("blair-valley"); const m = seen(t, forecast(), []).missing.find(x => x.kind === "tent");
  t = Trips.mark(t, m, { done: 1 });
  const v = seen(t, forecast(), []);
  assert.ok(v.missing.find(x => x.kind === "tent").done);
  assert.equal(v.essentialsLeft, seen(start("blair-valley"), forecast(), []).essentialsLeft - 1);
});
test("the weight counts only what's on the list", () => {
  const g = [item("chair", "Chair", { weightLb: 8 }), item("tent", "Tent", { weightLb: 5 }), item("headlamp", "Headlamp")];
  let t = start("blair-valley"), v = seen(t, forecast(), g);
  assert.deepEqual([v.weight.gearLb, v.weight.noWeight], [13, 1]);
  v = seen(Trips.mark(t, row(v, "gear:" + g[0].id), { off: true }), forecast(), g);
  assert.equal(v.weight.gearLb, 5);
});

/* Saving */
const phone = (begin = {}) => { const m = new Map(Object.entries(begin)); return { m, full: false, getItem: k => m.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error("full"); m.set(k, String(v)); } }; };
test("a saved list comes back exactly, one per camp and start date", () => {
  const p = phone(), t = Trips.mark(start("blair-valley", { people: 3 }), { id: "supply:water", name: "Water", qty: 4 }, { qty: 9 });
  let d = Trips.put(Trips.load(p).data, t); d = Trips.put(d, start("cottonwood")); d = Trips.put(d, t);
  assert.ok(Trips.write(p, d));
  assert.equal(Trips.load(p).data.trips.length, 2);
  assert.deepEqual(Trips.find(Trips.load(p).data, "blair-valley", FRIDAY), t);
});
test("saving lists touches nothing else on the phone", () => {
  const before = { usual: "1", permitDate: "2", todo: "3", backpack: "4", forecast: "5" }, p = phone(before);
  Trips.write(p, Trips.put(Trips.load(p).data, start("cottonwood")));
  for (const [k, v] of Object.entries(before)) assert.equal(p.m.get(k), v);
  assert.deepEqual([...p.m.keys()].filter(k => !(k in before)), ["backpackTrips"]);
});
test("a full phone says it didn't save", () => { const p = phone(); p.full = true; assert.equal(Trips.write(p, Trips.load(phone()).data), false); });
test("lists that can't be read are kept aside, and newer ones are left alone", () => {
  let p = phone({ backpackTrips: "{oops" }), r = Trips.load(p);
  assert.deepEqual(r.data.trips, []); assert.ok(r.problem); assert.equal(p.m.get("backpackTripsUnreadable"), "{oops");
  p = phone({ backpackTrips: JSON.stringify({ version: 99, trips: [] }) }); r = Trips.load(p);
  assert.ok(r.locked && r.problem); assert.equal(p.m.size, 1);
});
test("one bad list doesn't lose the others", () => {
  const p = phone({ backpackTrips: JSON.stringify({ version: 1, trips: [start("cottonwood"), { camp: 5 }] }) }), r = Trips.load(p);
  assert.equal(r.data.trips.length, 1); assert.ok(p.m.has("backpackTripsUnreadable"));
});

/* Good Dirt's side */
test("Good Dirt asks for UV and steady wind, and saves them", () => {
  assert.match(page, /uv_index_max/); assert.match(page, /wind_speed_10m_max/);
  assert.match(page, /uv:d\.uv_index_max/); assert.match(page, /wind:d\.wind_speed_10m_max/);
});
test("the trip plan shows both lists", () => { assert.match(page, /Pack\.bring\(\)/); assert.match(page, /Pack\.buy\(\)/); });

/* What to bring and what to buy */
const two = (t, g = gear, fc) => Trips.split(seen(t, fc, g), !g.length), ids = L => L.map(r => r.id);
test("missing gear is bought first, then joins the bring list", () => {
  const g = gear.filter(i => Backpack.kindOf(i) !== "tent"), t = start("blair-valley");
  let s = two(t, g); assert.ok(ids(s.buy).includes("need:tent")); assert.ok(!ids(s.bring).includes("need:tent"));
  s = two(Trips.mark(t, s.buy.find(r => r.id === "need:tent"), { got: true }), g);
  assert.ok(s.buy.find(r => r.id === "need:tent").got); assert.equal(s.bring.find(r => r.id === "need:tent").done, false);
});
test("water, food and other supplies are on both lists, ticked apart", () => {
  const t = start("blair-valley"), s = two(Trips.mark(t, { id: "supply:water", name: "Water" }, { got: true }));
  assert.equal(s.buy.find(r => r.id === "supply:water").got, true); assert.equal(s.bring.find(r => r.id === "supply:water").done, false);
});
test("with no gear saved, everything needed is on the bring list, not a shopping list", () => {
  const s = two(start("blair-valley"), []);
  assert.ok(ids(s.bring).includes("need:tent")); assert.ok(s.buy.every(r => r.id.startsWith("supply:"))); assert.equal(s.look.length + s.nice.length, 0);
});
test("gear with no rating is something to look at, not to buy", () => {
  const g = [...gear.filter(i => Backpack.kindOf(i) !== "bag"), item("bag", "Old bag")], s = two(start("blair-valley"), g), bag = s.look.find(r => r.kind === "bag");
  assert.equal(bag.cause, "unrated"); assert.equal(bag.ownId, g.at(-1).id); assert.ok(!ids(s.buy).includes("need:bag"));
});
test("something added to the shopping list is packed only once it's bought", () => {
  let t = Trips.add(start("blair-valley"), "Tortillas", true), s = two(t), r = s.buy.find(x => x.name === "Tortillas");
  assert.ok(r && !ids(s.bring).includes(r.id)); assert.ok(ids(two(Trips.mark(t, r, { got: true })).bring).includes(r.id));
});
test("something bought stays on the bring list if the forecast changes its mind", () => {
  const t = Trips.mark(start("blair-valley"), { id: "need:canopy", name: "Shade canopy or tarp" }, { got: true });
  assert.ok(ids(two(t).bring).includes("need:canopy"));
});
test("new dates bring the lists along, without replacing a list already there", () => {
  const a = Trips.mark(start("blair-valley"), { id: "supply:water", name: "Water" }, { done: 5 }), b = start("cottonwood"), there = { ...start("cottonwood"), start: "2027-01-08", people: 4 };
  const d = Trips.move({ version: 1, trips: [a, b, there] }, FRIDAY, "2027-01-08");
  assert.equal(Trips.find(d, "blair-valley", "2027-01-08").marks["supply:water"].done, 5); assert.equal(Trips.find(d, "cottonwood", "2027-01-08").people, 4); assert.ok(Trips.find(d, "cottonwood", FRIDAY));
});
test("rain or wind on the drive home still counts", () => {
  const fc = forecast({}, f => { const i = f.time.indexOf(FRIDAY) + 2; f.rain[i] = 90; f.gust[i] = 40; });
  const w = Trips.build(app, { data: places(), fc, today: TODAY }, start("blair-valley")).weather;
  assert.deepEqual([w.rain, w.gust], [90, 40]);
});
test("Cottonwood in rain: a few wag bags, because the way to the toilets can wash out", () => {
  assert.match(bring(listFor("cottonwood", { fc: forecast({ rain: 80, wet: .6 }) }), "supply:wagBags").reason, /washes out/);
  assert.equal(bring(listFor("cottonwood"), "supply:wagBags"), undefined);
});
test("moving one camp's list leaves another camp's list for the same day alone", () => {
  const a = Trips.start({ camp: "blair-valley", start: FRIDAY, nights: 2 }), b = Trips.start({ camp: "cottonwood", start: FRIDAY, nights: 2 });
  assert.deepEqual(Trips.move({ version: 1, trips: [a, b] }, FRIDAY, "2027-01-08", "blair-valley").trips.map(t => t.camp + t.start), ["blair-valley2027-01-08", "cottonwood" + FRIDAY]);
});
