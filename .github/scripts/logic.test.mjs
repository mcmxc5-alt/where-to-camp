// Tests the app's decisions: the <script id="logic"> part of index.html, run on the real places.json.
// Run with: node --test .github/scripts/logic.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const code = read("index.html").match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const app = new Function(code + ";return{DEFAULTS,addDays,rule,ruleOK,judge,evaluate,whyNone,nextFriday}")();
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
test("the reason nothing fits can name unknown snow", () => {
  const data = places(); data.places = data.places.filter(p => p.id === "paso-picacho");
  const s = settings();
  assert.match(app.whyNone(app.evaluate(data, null, s, TODAY), s).main, /snow/);
});
test("no place that charges is described as free", () => {
  const data = places();
  const wrong = data.places.filter(p => app.rule(data, p.fee).min > 0 && [...p.pros, p.why].some(t => /\bfree\b/i.test(t)));
  assert.deepEqual(wrong.map(p => p.id), []);
});
