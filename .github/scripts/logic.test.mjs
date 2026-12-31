// Tests the app's decisions: the <script id="logic"> part of index.html, run on the real places.json.
// Run with: node --test .github/scripts/logic.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const code = read("index.html").match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const app = new Function(code + ";return{DEFAULTS,CARS,personal,sortBy,browse,bookingFits,bookText,yearlyOn,addDays,rule,ruleOK,judge,evaluate,whyNone,nextFriday,rainLikely:typeof rainLikely==='function'?rainLikely:undefined}")();
const TODAY = "2026-12-28", FRIDAY = "2027-01-01";

// The real rules, as if they were checked today, so these tests don't expire.
const places = () => { const d = JSON.parse(read("places.json")); d.checkedOn = TODAY; return d; };
// A calm, dry forecast: 7 past days and 16 from today, like the real one. `change` edits one place's days.
function forecast(data, change = () => {}) {
  const out = {};
  for (const p of data.places) {
    const n = 23, all = v => Array(n).fill(v);
    out[p.id] = { time: all(0).map((_, i) => app.addDays(TODAY, i - 7)), high: all(68), low: all(45), gust: all(10), rain: all(0), wet: all(0), snow: all(0) };
    change(p.id, out[p.id]);
  }
  return { savedAt: 0, places: out };
}
const settings = extra => ({ ...app.DEFAULTS, start: FRIDAY, permitDate: null, ...extra });
const judged = (id, fc, extra, data = places()) => app.judge(data.places.find(p => p.id === id), data, fc, settings(extra), TODAY);
const causes = x => x.check.map(c => c.cause ?? c.kind);

test("a mountain camp on a paved road fits in dry weather", () => {
  assert.deepEqual(causes(judged("paso-picacho", forecast(places()))), []);
});
test("snow in the forecast means calling about a paved mountain road", () => {
  const fc = forecast(places(), (id, f) => { if (id === "paso-picacho") f.snow[f.time.indexOf(FRIDAY)] = 1; });
  assert.deepEqual(causes(judged("paso-picacho", fc)), ["snow"]);
});
test("a missing forecast doesn't pass a paved mountain road as clear of snow", () => {
  assert.deepEqual(causes(judged("paso-picacho", null)), ["nosnow"]);
});
test("a trip past the end of the forecast doesn't pass a paved mountain road as clear of snow", () => {
  assert.deepEqual(causes(judged("paso-picacho", forecast(places()), { start: "2027-02-12" })), ["nosnow"]);
});
test("one day without a snow number doesn't pass a paved mountain road as clear of snow", () => {
  const fc = forecast(places(), (id, f) => { f.snow[f.time.indexOf(FRIDAY)] = null; });
  assert.deepEqual(causes(judged("paso-picacho", fc)), ["nosnow"]);
});
test("a beach camp never needs a call about snow", () => {
  assert.deepEqual(causes(judged("san-elijo", null)), []);
});
test("when nothing fits, unknown snow is one of the reasons given", () => {
  const data = places(); data.places = data.places.filter(p => p.id === "paso-picacho"); data.places[0].closure.confirms = false;
  const s = settings(), why = app.whyNone(app.evaluate(data, null, s, TODAY), s);
  assert.match([why.main, ...why.also].join(" "), /snow/);
});
test("places that are only waiting for a forecast aren't explained as failures", () => {
  const data = places(), s = settings(); data.places = data.places.filter(p => p.id === "paso-picacho");
  assert.equal(app.whyNone(app.evaluate(data, null, s, TODAY), s), null);
});
test("no place that charges is described as free", () => {
  const data = places();
  const wrong = data.places.filter(p => app.rule(data, p.fee).min > 0 && [...p.pros, p.why].some(t => /\bfree\b/i.test(t)));
  assert.deepEqual(wrong.map(p => p.id), []);
});

const sorted = (fc, extra, data = places()) => { const r = app.evaluate(data, fc, settings(extra), TODAY); return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map(x => x.place.id)])); };
test("with no forecast, nothing counts as a fit", () => {
  const r = sorted(null, { start: "2027-02-12" });
  assert.deepEqual(r.fits, []);
  assert.ok(r.wait.includes("blair-valley"));
});
test("a forecast that covers only some nights doesn't count as a fit", () => {
  const r = sorted(forecast(places()), { start: "2027-01-11", nights: 3 });
  assert.deepEqual(r.fits, []);
  assert.ok(r.wait.includes("blair-valley"));
});
test("a full, mild forecast counts as a fit", () => {
  assert.ok(sorted(forecast(places())).fits.includes("blair-valley"));
});
test("a mountain camp whose only question is future snow waits for the forecast instead of asking for a call", () => {
  assert.ok(sorted(forecast(places()), { start: "2027-02-12" }).wait.includes("paso-picacho"));
});
test("a camp with an unconfirmed rule needs a call even before there is a forecast", () => {
  assert.ok(sorted(null, { start: "2027-02-12" }).check.includes("cottonwood"));
});
test("a camp over a limit is ruled out even before there is a forecast", () => {
  assert.ok(sorted(null, { start: "2027-02-12", drive: 60 }).out.includes("blair-valley"));
});
test("every place lands in exactly one group", () => {
  for (const fc of [null, forecast(places())]) assert.equal(Object.values(sorted(fc)).flat().length, places().places.length);
});
test("rain at one camp doesn't mark the whole day as rainy", () => {
  const data = places(), fc = forecast(data, (id, f) => { if (id === "san-elijo") f.rain.fill(90); });
  assert.equal(app.rainLikely(data, fc, FRIDAY), false);
});
test("rain at most camps marks the day as rainy", () => {
  const data = places(), fc = forecast(data, (id, f) => { if (id !== "san-elijo") f.rain.fill(90); });
  assert.equal(app.rainLikely(data, fc, FRIDAY), true);
});
test("a day with no forecast isn't marked as rainy", () => {
  assert.equal(app.rainLikely(places(), null, FRIDAY), false);
});
test("nothing is confirmed when the rules haven't been checked for more than 10 days", () => {
  const data = places(); data.checkedOn = "2026-12-17";
  assert.deepEqual(sorted(forecast(data), {}, data).fits, []);
});

// Rules that come back every year
const lever = x => x.out.map(o => o.lever), JULY = { start: "2027-07-09" };
test("a July trip to Joshua Tree shows the summer campfire ban", () => {
  const x = judged("jumbo-rocks", null, JULY);
  assert.deepEqual(lever(x), []);
  assert.match(x.catches.join(" "), /Campfires are banned every year from June 15 to October 1/);
  assert.deepEqual(lever(judged("jumbo-rocks", null, { ...JULY, fire: true })), ["fire"]);
});
test("a January trip to Joshua Tree has no campfire ban", () => {
  assert.deepEqual(lever(judged("jumbo-rocks", forecast(places()), { fire: true })), []);
});
test("the yearly ban counts even when the fire rule isn't confirmed", () => {
  const data = places(); data.sharedRules.jotrFire.confirms = false;
  assert.deepEqual(lever(judged("jumbo-rocks", null, { ...JULY, fire: true }, data)), ["fire"]);
});
test("a yearly rule covers its first and last day, and nothing outside them", () => {
  const r = { yearly: [{ from: "06-15", to: "10-01" }] }, on = (a, b) => app.yearlyOn(r, a, b).length;
  assert.deepEqual([on("2027-06-13", "2027-06-14"), on("2027-06-13", "2027-06-15"), on("2030-10-01", "2030-10-03"), on("2027-10-02", "2027-10-03")], [0, 1, 1, 0]);
});
test("a yearly rule can run over New Year", () => {
  const r = { yearly: [{ from: "12-01", to: "03-31" }] }, on = (a, b) => app.yearlyOn(r, a, b).length;
  assert.deepEqual([on("2026-12-30", "2027-01-02"), on("2027-02-01", "2027-02-02"), on("2027-05-01", "2027-05-02")], [1, 1, 0]);
});
test("a camp that closes every summer is ruled out then, and a partly closed one only says so", () => {
  const data = places(); data.places.find(p => p.id === "jumbo-rocks").closure.yearly = [{ state: "closed", from: "06-01", to: "08-28", text: "T" }];
  assert.deepEqual(lever(judged("jumbo-rocks", null, JULY, data)), ["closed"]);
  const part = judged("indian-cove", null, JULY);
  assert.deepEqual(lever(part), []); assert.match(part.catches.join(" "), /Sites 40 to 101 close/);
});

// Closed with no reopening date
const shut = extra => { const data = places(); Object.assign(data.places.find(p => p.id === "paso-picacho"), { closure: { ...data.places.find(p => p.id === "paso-picacho").booking, state: "closed", confirms: true, ...extra } }); return data; };
test("a camp closed with no reopening date is out for a trip soon, and a call for a later one", () => {
  const data = shut(), later = judged("paso-picacho", null, { start: "2027-02-12" }, data);
  assert.deepEqual(lever(judged("paso-picacho", forecast(data), {}, data)), ["closed"]);
  assert.deepEqual(lever(later), []); assert.ok(causes(later).includes("later"));
  assert.ok(sorted(null, { start: "2027-02-12" }, data).check.includes("paso-picacho"));
});
test("a camp closed until a set date stays ruled out until then", () => {
  const data = shut({ to: "2027-03-01" });
  assert.deepEqual(lever(judged("paso-picacho", null, { start: "2027-02-12" }, data)), ["closed"]);
  assert.deepEqual(lever(judged("paso-picacho", null, { start: "2027-04-02" }, data)), []);
});

test("a short closure whose reopening isn't confirmed needs a call afterwards", () => {
  const data = shut({ to: "2027-03-01", confirms: false }), after = judged("paso-picacho", null, { start: "2027-04-02" }, data);
  assert.deepEqual(lever(judged("paso-picacho", null, { start: "2027-02-12" }, data)), ["closed"]);
  assert.ok(causes(after).includes("Closure"));
});

test("a shortest drive rules out closer camps and says so", () => {
  const x = judged("paso-picacho", null, { away: 90 });
  assert.ok(lever(x).includes("away"));
  assert.ok(!lever(judged("paso-picacho", null, { away: 60 })).includes("away"));
  assert.ok(!lever(judged("paso-picacho", null, {})).includes("away"));
});

// Reservations
const booking = (id, extra) => { const x = judged(id, forecast(places()), extra); return lever(x).includes("book") ? "no" : causes(x).includes("Reservations") ? "ask" : "yes"; };
test("asking for no booking keeps first come camps, drops required ones and asks about the rest", () => {
  const is = Object.fromEntries(["blair-valley", "william-heise", "jumbo-rocks", "san-elijo", "idyllwild", "mine-wash"].map(id => [id, booking(id, { book: "walkup" })]));
  assert.deepEqual(is, { "blair-valley": "yes", "william-heise": "yes", "jumbo-rocks": "no", "san-elijo": "ask", idyllwild: "ask", "mine-wash": "ask" });
});
test("asking for a bookable camp drops the first come ones", () => {
  assert.deepEqual(["blair-valley", "mine-wash", "jumbo-rocks", "san-elijo", "william-heise"].map(id => booking(id, { book: "book" })), ["no", "no", "yes", "yes", "yes"]);
});
test("a camp that takes bookings for part of the year is judged by the trip's dates", () => {
  assert.equal(booking("paso-picacho", { book: "walkup" }), "yes");
  assert.equal(booking("paso-picacho", { book: "walkup", start: "2027-05-07" }), "ask");
  assert.equal(booking("paso-picacho", { book: "book" }), "no");
});
test("bookable is never described as required", () => {
  const data = places();
  for (const id of ["san-elijo", "idyllwild"]) assert.match(app.bookText(app.rule(data, data.places.find(p => p.id === id).booking), null, data, TODAY).text, /Ask/);
});

// Every place, with no dates
test("the full list starts with every place", () => {
  const data = places(), all = app.browse(data, { fee: "both", book: "any", dog: false, fire: false }, TODAY);
  assert.equal(all.length, data.places.length); assert.ok(all.every(x => !x.no.length && !x.ask.length));
});
test("in the full list, nothing unconfirmed ever counts as a yes", () => {
  const data = places();
  for (const r of [...Object.values(data.sharedRules), ...data.places.flatMap(p => [p.dog, p.fire, p.fee, p.booking])]) if (typeof r === "object") r.confirms = false;
  for (const x of app.browse(data, { fee: "free", book: "walkup", dog: true, fire: true }, TODAY)) if (!x.no.length) assert.equal(x.ask.length, 4, x.place.id);
});

// Sorting
test("sorting puts unknown costs and forecasts last, and ties go to the shorter drive", () => {
  const x = (id, driveMin, cost, rain, low) => ({ place: { id, driveMin }, cost: cost == null ? { unknown: true } : { min: cost }, w: { mode: rain == null ? "none" : "normal", days: rain == null ? [] : [{}], rain, low, typical: { low: 50 } } });
  const list = [x("a", 90, 40, 10, 30), x("b", 60, null, null), x("c", 30, 40, 0, 45)], ids = k => app.sortBy(list, k).map(v => v.place.id).join("");
  assert.deepEqual(["best", "drive", "cost", "rain", "warm"].map(ids), ["abc", "cba", "cab", "cab", "bca"]);
});

// The one-time setup
const drives = new Function(read("drives.js") + ";return DRIVES")();
const mine = (from, car) => app.personal(places(), drives, { from, car });
test("every camp has a drive from every city", () => {
  const n = Object.keys(drives.cities).length - 1;
  assert.equal(Object.keys(drives.cities)[0], "San Diego");
  for (const p of places().places) { const t = drives.to[p.id]; assert.equal(t?.length, n, p.id); for (const [min, mi] of t) assert.ok(min >= 10 && min < 420 && mi > 2 && mi / (min / 60) < 66, `${p.id} ${min} ${mi}`); }
});
test("San Diego with a Crosstrek is exactly what the app showed before the setup", () => {
  const { car, from, start, ...rest } = mine("San Diego", "awd"); assert.deepEqual(rest, places());
  assert.deepEqual(app.personal(places(), drives, {}), mine("San Diego", "awd"));
});
test("another city changes the drives and the gas, and no rules", () => {
  const a = places(), b = mine("Los Angeles", "awd"), i = Object.keys(drives.cities).indexOf("Los Angeles") - 1;
  b.places.forEach((p, k) => { assert.deepEqual([p.driveMin, p.miles], drives.to[p.id][i]); const { driveMin, miles, ...x } = p, { driveMin: _, miles: __, ...y } = a.places[k]; assert.deepEqual(x, y); });
  assert.deepEqual(b.sharedRules, a.sharedRules);
});
test("a camp with no worked-out drive still gets a slow guess", () => {
  const d = places(); d.places[0].id = "brand-new"; const p = app.personal(d, drives, { from: "Pasadena", car: "car" }).places[0];
  assert.ok(p.driveMin > 60 && p.driveMin % 5 === 0 && p.miles > 40);
});
test("no vehicle ever makes a road look better than it does for the Crosstrek", () => {
  const rank = { fits: 0, wait: 0, check: 1, out: 2 }, run = car => { const d = mine("San Diego", car), r = app.evaluate(d, forecast(d), settings({ road: "moderate" }), TODAY), m = {}; for (const k in r) for (const x of r[k]) m[x.place.id] = [k, x]; return m; };
  const awd = run("awd"), car = run("car"), four = run("4x4");
  for (const id in awd) {
    assert.ok(rank[car[id][0]] >= rank[awd[id][0]], "car " + id); assert.ok(rank[four[id][0]] >= rank[awd[id][0]], "4x4 " + id);
    const l = car[id][1].place.roadLabel;
    if (l !== "paved" && car[id][0] !== "out") assert.ok(car[id][1].check.some(c => c.kind === "Road"), "a regular car calls first: " + id);
  }
});
test("the questions to ask name the person's own vehicle", () => {
  for (const car of ["car", "4x4"]) { const d = mine("Irvine", car); assert.ok(!/Crosstrek/.test(JSON.stringify(d).match(/"ask":"[^"]*"/g).join()), car); assert.ok(JSON.stringify(d).includes(app.CARS[car].it), car); assert.equal(d.gas.mpg, app.CARS[car].mpg); }
});

test("a closure that ends before the trip still means a call, even when the closure was confirmed", () => {
  const data = places(), p = data.places.find(x => x.id === "paso-picacho");
  p.closure = { source: "permit", confirms: true, result: "ok", written: null, lastCheck: TODAY, quote: "Q", meaning: "M", state: "closed", from: "2026-12-26", to: "2026-12-31" };
  const x = judged("paso-picacho", forecast(data), { start: "2027-01-02" }, data);
  assert.deepEqual(causes(x), ["Closure"]); assert.match(x.check[0].ask, /reopen/);
});
