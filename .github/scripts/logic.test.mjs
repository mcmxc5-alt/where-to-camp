// Tests the app's decisions: the <script id="logic"> part of index.html, run on the real places.json.
// Run with: node --test .github/scripts/logic.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const code = read("index.html").match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const app = new Function(code + ";return{DEFAULTS,addDays,rule,ruleOK,judge,evaluate,whyNone,nextFriday,rainLikely:typeof rainLikely==='function'?rainLikely:undefined}")();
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
