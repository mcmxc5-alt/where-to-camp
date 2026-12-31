// Tests the backup camps and the message home: extras.js with the logic from index.html, run on the real places.json.
// Run with: node --test .github/scripts/extras.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const logic = read("index.html").match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const app = new Function("module", logic + "\n" + read("extras.js") + "\n;return{DEFAULTS,addDays,rule,ruleOK,bookingState,judge,status,Extras}")();
const { best, backups, message } = app.Extras;
const TODAY = "2026-12-28", FRIDAY = "2027-01-01";
// The real rules, as if they were checked today, so these tests don't expire.
const places = () => { const d = JSON.parse(read("places.json")); d.checkedOn = TODAY; return d; };
// A calm, dry forecast for every place. `change` edits one place's days.
function forecast(data, change = () => {}, today = TODAY) {
  const out = {};
  for (const p of data.places) {
    const all = v => Array(23).fill(v);
    out[p.id] = { time: all(0).map((_, i) => app.addDays(today, i - 7)), high: all(68), low: all(45), gust: all(10), rain: all(0), wet: all(0), snow: all(0) };
    change(p.id, out[p.id]);
  }
  return { savedAt: 0, places: out };
}
const settings = extra => ({ ...app.DEFAULTS, start: FRIDAY, permitDate: null, ...extra });
const find = (d, id) => d.places.find(p => p.id === id);
const ids = l => l.map(b => b.place.id);
// A small made-up list: copies of Blair Valley (confirmed, first come) at chosen distances north
function small(...others) {
  const data = places(), base = find(data, "blair-valley");
  data.places = [base, ...others.map(([id, miles, change]) => ({ ...structuredClone(base), id, lat: base.lat + miles / 69.1, ...change }))];
  return data;
}
const elsewhere = { office: "Another office", closure: { source: "x", state: "open", confirms: true, result: "ok" } };
const maybe = { booking: { state: "bookable", confirms: false } };

test("for every camp, date and choice, a backup is never the camp itself, out, or one that needs a reservation", () => {
  const data = places(); let some = 0;
  for (const start of [FRIDAY, "2027-04-09", "2027-07-02", "2027-11-30"]) for (const fc of [forecast(data), null])
    for (const extra of [{}, { fire: true }, { dog: false, nights: 1 }, { book: "walkup", fee: "free" }, { book: "book", nights: 4, drive: 120 }]) {
      const s = settings({ start, ...extra });
      for (const p of data.places) {
        const got = backups(data, fc, s, TODAY, p.id), at = [p.id, start, !!fc, JSON.stringify(extra)].join(" ");
        assert.ok(got.length <= 2 && new Set(ids(got)).size === got.length, at);
        for (const b of got) {
          some++;
          const r = app.rule(data, b.place.booking), real = app.status(app.judge(b.place, data, fc, s, TODAY));
          assert.notEqual(b.place.id, p.id, at);
          assert.equal(b.status, real, at); assert.notEqual(real, "out", at);
          assert.notEqual(app.bookingState(r, s), "required", at);
          assert.ok(b.miles >= 5 && b.miles % 5 === 0, at);
          assert.ok(b.why && !/\u2014/.test(b.why), at);
          if (!app.ruleOK("booking", r, data, TODAY).ok) assert.match(b.why, /not confirmed|ask/i, at);
        }
        assert.ok(new Set(got.map(b => b.status === "check")).size <= 1, at + " mixes better places with ones to check");
      }
    }
  assert.ok(some > 1000);
});
test("Blair Valley's backups are close, confirmed, and not both shut by one closure", () => {
  const data = places(), got = backups(data, forecast(data), settings(), TODAY, "blair-valley");
  assert.equal(got.length, 2);
  for (const b of got) { assert.equal(b.status, "fits"); assert.ok(b.miles <= 60); }
  assert.ok(got.some(b => b.place.office !== "Anza-Borrego Desert State Park"));
});
test("with no forecast, places waiting for one are used and say so", () => {
  const data = small(["a", 10]);
  assert.deepEqual(backups(data, null, settings(), TODAY, "blair-valley").map(b => b.status), ["check"]); // an unpaved road this soon needs recent rain
  assert.deepEqual(backups(data, null, settings({ start: "2027-02-12" }), TODAY, "blair-valley").map(b => b.status), ["wait"]);
});
test("a place to check is used only when nothing better exists", () => {
  const noDogRule = { dog: { confirms: false } };
  const get = (...o) => { const d = small(...o); return backups(d, forecast(d), settings(), TODAY, "blair-valley"); };
  assert.deepEqual(ids(get(["ask", 5, noDogRule], ["good", 30])), ["good"]);
  assert.deepEqual(get(["ask", 5, noDogRule]).map(b => b.status), ["check"]);
});
test("confirmed walk-in beats closer but unconfirmed", () => {
  const data = small(["near", 5, maybe], ["sure", 30], ["sure2", 40]);
  assert.deepEqual(ids(backups(data, forecast(data), settings(), TODAY, "blair-valley")), ["sure", "sure2"]);
});
test("goes past 60 miles only when nothing is closer", () => {
  const far = small(["far", 90]), both = small(["far", 90], ["near", 50, maybe]);
  assert.deepEqual(backups(far, forecast(far), settings(), TODAY, "blair-valley").map(b => b.miles), [90]);
  assert.deepEqual(ids(backups(both, forecast(both), settings(), TODAY, "blair-valley")), ["near"]);
});
test("one backup is under a different closure when it's comparably near", () => {
  const get = miles => { const d = small(["a", 5], ["b", 10], ["other", miles, elsewhere]); return ids(backups(d, forecast(d), settings(), TODAY, "blair-valley")); };
  assert.deepEqual(get(25), ["a", "other"]);
  assert.deepEqual(get(50), ["a", "b"]);
});
test("a camp closed now, or one that can't be booked the same day, isn't a backup", () => {
  const data = small(["shut", 5, { closure: { state: "closed", confirms: true, result: "ok" } }], ["dayahead", 6, { booking: { state: "bookable", confirms: false, meaning: "Book at least 24 hours ahead." } }]);
  assert.deepEqual(backups(data, forecast(data, undefined, "2027-01-20"), settings({ start: "2027-01-29" }), TODAY, "blair-valley"), []);
});
test("a chosen camp with missing details still works, and one with no location or an unknown id gives nothing", () => {
  const data = places(), fc = forecast(data), p = find(data, "blair-valley");
  for (const k of ["closure", "office", "agency", "booking", "camper", "phone"]) delete p[k];
  assert.equal(backups(data, fc, settings(), TODAY, "blair-valley").length, 2);
  p.lat = null;
  assert.deepEqual(backups(data, fc, settings(), TODAY, "blair-valley"), []);
  assert.deepEqual(backups(data, fc, settings(), TODAY, "nowhere"), []);
  assert.deepEqual(backups(data, fc, settings({ start: null }), TODAY, "san-elijo"), []);
});

const plan = (data, id, extra) => ({ place: find(data, id), start: FRIDAY, nights: 2, leaveBy: "1:40 PM", dark: "5:20 PM", from: "San Diego", ...extra });
test("the message says where, when, who to call and when we're home", () => {
  const data = places(), m = message(data, plan(data, "blair-valley"));
  for (const t of ["Blair Valley", "Fri, Jan 1 to Sun, Jan 3 (2 nights)", "Leave San Diego by 1:40 PM", "dark at 5:20 PM", "https://www.google.com/maps/search/?api=1&query=33.03763,-116.40956", "Anza-Borrego Desert State Park, 760-767-4205", "not officially known. Campers report: Verizon", "Expected home: Sun, Jan 3"]) assert.ok(m.includes(t), t);
});
test("phone signal is only stated when it's known", () => {
  const data = places();
  assert.match(message(data, plan(data, "cottonwood")), /Phone signal: none at camp/);
  for (const id of ["san-elijo", "coyote-canyon"]) assert.match(message(data, plan(data, id)), /Phone signal: not known/);
});
test("missing details are left out, and no message has a dash, emoji or stray word", () => {
  const data = places();
  for (const p of data.places) for (const extra of [{}, { leaveBy: null, dark: null, from: null, nights: 1 }])
    assert.doesNotMatch(message(data, plan(data, p.id, extra)), /null|undefined|NaN|\u2014|\.\.|\p{Extended_Pictographic}/u, p.id);
  const bare = message(data, { place: { name: "Somewhere" }, start: null, nights: null, leaveBy: null, dark: null, from: null });
  assert.equal(bare, "Camping at Somewhere.\nPhone signal: not known, so we may be out of reach.");
});

test("compare: a place wins a row only when everything still in the running is known", () => {
  const T = true, F = false;
  assert.deepEqual(best([[30, 30], [60, 60], [90, 90]]), [T, F, F]);
  assert.deepEqual(best([[30, 30], [30, 30], [90, 90]]), [T, T, F], "a tie for first is shared");
  assert.deepEqual(best([[30, 30], [30, 30]]), [F, F], "all the same is no win");
  assert.deepEqual(best([[20, 50], [40, 40]]), [F, F], "overlapping prices are a draw");
  assert.deepEqual(best([[20, 40], [40, 90]]), [F, F], "a price that could be the same is a draw");
  assert.deepEqual(best([[30, 30], null, [90, 90]]), [F, F, F], "one unknown price stops anyone winning");
  assert.deepEqual(best([[20, 40], [45, 90]]), [T, F]);
  assert.deepEqual(best([undefined, [60, 60], [90, 90]]), [F, T, F], "a ruled out place is left out");
  assert.deepEqual(best([undefined, [60, 60]]), [F, F]);
  assert.deepEqual(best([[NaN, NaN], [60, 60]]), [F, F]);
});

// The night sky: times and positions stay close to an almanac, and the city glow estimate ranks known places the right way
import { createRequire } from "node:module";
const { Sky } = createRequire(import.meta.url)("../../sky.js");
const pacific = t => new Date(t).toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" });
test("sky: sunset, darkness and the moon at Blair Valley match published times within 5 minutes", () => {
  const n = Sky.night("2027-01-08", 33.04, -116.41), near = (t, want) => assert.ok(Math.abs(t - Date.parse(want)) <= 5 * 6e4, pacific(t) + " vs " + want);
  near(n.sunset, "2027-01-09T00:55:00Z"); near(n.dark, "2027-01-09T02:23:00Z"); near(n.dawn, "2027-01-09T13:21:00Z");
  assert.equal(n.moon.name, "New moon"); assert.ok(n.moonless > 10);
  const m = Sky.night("2027-03-14", 33.04, -116.41); near(m.moon.set, "2027-03-15T08:49:00Z"); assert.equal(m.moon.name, "First quarter");
  assert.equal(Sky.night("2027-08-12", 33.04, -116.41).shower, "Perseid");
});
test("sky: every place gets a sane night on every tenth day of the year", () => {
  const data = JSON.parse(readFileSync(new URL("../../places.json", import.meta.url), "utf8"));
  for (const p of data.places) for (let i = 0; i < 365; i += 10) {
    const day = new Date(Date.UTC(2027, 0, 1) + i * 864e5).toISOString().slice(0, 10), n = Sky.night(day, p.lat, p.lon);
    assert.ok(n && n.sunset < n.dark && n.dark < n.dawn && n.dawn < n.sunrise, p.id + " " + day);
    assert.ok(n.moonless >= 0 && n.moonless <= (n.dawn - n.dark) / 36e5 + .01 && n.moon.lit >= 0 && n.moon.lit <= 1, p.id + " " + day);
  }
});
test("sky: the desert is darker than the mountains, and the mountains darker than the coast", () => {
  const data = JSON.parse(readFileSync(new URL("../../places.json", import.meta.url), "utf8")), g = id => { const p = data.places.find(p => p.id === id); return Sky.glow(p.lat, p.lon) };
  assert.ok(g("blair-valley") < g("paso-picacho") && g("paso-picacho") < g("san-elijo"));
  assert.equal(Sky.glowWords(g("blair-valley")), "Dark sky"); assert.equal(Sky.glowWords(g("san-elijo")), "Bright city glow");
});
