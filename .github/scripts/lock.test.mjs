// Tests what stops a trip from being locked in, and what counts as a change afterwards: lock.js on the real places.json.
// Run with: node --test .github/scripts/lock.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const logic = read("index.html").match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const { addDays, rule, Lock } = new Function("module", logic + "\n" + read("lock.js") + "\n;return{addDays,rule,Lock}")();
const TODAY = "2026-12-31", S = { start: "2027-01-08", nights: 2 };
const places = (checked = TODAY) => { const d = JSON.parse(read("places.json")); d.checkedOn = checked; return d; };
const find = (d, id) => d.places.find(p => p.id === id), stop = (d, id, booked, today = TODAY) => Lock.blocked(find(d, id), S, booked, d, today);

test("line 2: a required reservation blocks until it's ticked, and says why", () => {
  const d = places();
  assert.match(stop(d, "jumbo-rocks", false), /You need a reservation here\. .*tick “Book a site”/);
  assert.equal(stop(d, "jumbo-rocks", true), "");
});
test("line 2: nothing else blocks, at any of the places", () => {
  const d = places();
  for (const p of d.places) assert.equal(!!stop(d, p.id, false), rule(d, p.booking).state === "required", p.id);
});
test("line 2: every place that requires a reservation has a “Book a site” item to tick", () => {
  const d = places();
  for (const p of d.places) if (rule(d, p.booking).state === "required") assert.ok(rule(d, p.booking).book, p.id);
});
test("line 18: out-of-date rules still block on the last known answer, and say so", () => {
  const d = places(addDays(TODAY, -11)), why = stop(d, "jumbo-rocks", false);
  assert.match(why, /The rules are out of date\. They were last checked .*Dec 20, 2026/); assert.match(why, /last known answer was “reservation required”/); assert.match(why, /tick “Book a site”/);
  assert.equal(stop(d, "jumbo-rocks", true), ""); assert.equal(stop(d, "blair-valley", false), "");
});
test("line 18: a reservation rule whose wording changed or didn't load still blocks", () => {
  for (const result of ["changed", "failed"]) { const d = places(), p = find(d, "jumbo-rocks"); p.booking = { ...rule(d, p.booking), result }; assert.match(stop(d, "jumbo-rocks", false), /isn't confirmed right now.*reservation required/); }
});
test("line 4: each answer that changes is reported once", () => {
  const d = places(), p = find(d, "jumbo-rocks"), was = Lock.answers(p, S, d), q = structuredClone(p);
  assert.deepEqual(Lock.changed(was, Lock.answers(p, S, d)), []);
  q.phone = "760-555-0100"; q.site.water.state = "yes"; q.closure = { ...rule(d, p.closure), state: "closed", confirms: true, result: "ok", to: null }; q.driveMin += 30; q.fee = { ...rule(d, p.fee), min: 99, max: 99 };
  const got = Lock.changed(was, Lock.answers(q, S, d));
  assert.equal(got.length, 5); for (const w of ["Closures: now “Closed”", "Water: now “Drinking water”", "Phone: now “760-555-0100”", "Drive: now", "Camping fee: now “$99 a night"]) assert.ok(got.some(t => t.startsWith(w)), w + got);
});
test("line 4: rules going out of date, or a plan from before this, isn't a change to the place", () => {
  const d = places(), old = places(); // the same file, read weeks later
  for (const p of d.places) assert.deepEqual(Lock.changed(Lock.answers(p, S, d), Lock.answers(find(old, p.id), S, old)), []);
  assert.deepEqual(Lock.changed(undefined, Lock.answers(d.places[0], S, d)), []);
});
test("line 4: every other fact that matters is reported too, and by name", () => {
  const d = places(), p = find(d, "jumbo-rocks"), was = Lock.answers(p, S, d), edit = (what, f, want) => {
    const e = places(), q = find(e, "jumbo-rocks"); f(q, e); const got = Lock.changed(was, Lock.answers(q, S, e)); assert.equal(got.length, 1, what + ": " + got); assert.match(got[0], want, what); };
  edit("fire phone", (q, e) => { q.fire = { ...rule(e, q.fire), phone: "760-555-0111" }; }, /^Phone for fire rules: now “760-555-0111”/);
  edit("yearly partial closure", (q, e) => { q.closure = { ...q.closure, yearly: [{ from: "01-01", to: "02-01", state: "part", text: "Loop B closes every January." }] }; }, /^Yearly closures: now “Loop B closes every January\.”\. It was “None known”/);
  edit("yearly fire ban", (q, e) => { q.fire = { ...rule(e, q.fire), yearly: [{ from: "06-01", to: "09-30", state: "banned", text: "No fires in summer." }] }; }, /^Yearly fire rules: now “No fires in summer/);
  edit("the catch", q => { q.catch = "Bees."; }, /^The catch: now “Bees\.”/);
  edit("permit", q => { q.permit = { ...q.permit, needed: "yes" }; }, /^Campfire permit: now “Needed”/);
  edit("toilets", q => { q.site.toilet.state = "no"; }, /^Toilets: now “None”. It was “Yes”/);
  edit("fire rings", q => { q.site.fireRing.state = "no"; }, /^Fire rings: now “None”/);
  edit("dog in the tent", q => { q.site.dogInside = { state: "yes", source: "jotrCamps" }; }, /^Dog in the tent at night: now “Required”/);
  edit("office", q => { q.office = "Another office"; }, /^Office: now “Another office”/);
  edit("road type", q => { q.roadLabel = "dirt"; }, /^Road type: now “Dirt”. It was “Paved”/);
  edit("entry fee", q => { q.fee.entry = 35; }, /^Entry fee: now “\$35”/);
});
test("line 4: a plan saved before these facts were kept reports none of them", () => {
  const d = places(), p = find(d, "jumbo-rocks"), now = Lock.answers(p, S, d), old = {};
  for (const k of ["closure", "road", "dog", "fire", "booking", "fee", "water", "drive", "phone", "spot"]) old[k] = now[k];
  assert.deepEqual(Lock.changed(old, { ...now, catch: "Bees." }), []);
});

// A ticked call, and what has come up since. Questions are {q, topics, causes}.
const Q = (q, topic, cause) => ({ q, topics: topic ? [topic] : [], causes: cause ? [cause] : [] });
const closure = Q("Is the campground open on my dates?", "closure"), chains = Q("Is the road clear, and are chains needed?", "road", "snow");
const topics = (d, id = "jumbo-rocks") => Lock.topics(find(d, id), S, d);
test("line 12: a question that came up after the call was ticked is new, and the earlier ones stay answered", () => {
  const t = topics(places()), note = Lock.note([closure], t);
  assert.deepEqual(Lock.since([closure], note, t), { fresh: [], answered: [closure.q] });
  assert.deepEqual(Lock.since([closure, chains], note, t), { fresh: [chains.q], answered: [closure.q] });
});
test("line 12: a question asked before snow was forecast is asked again once it is", () => {
  const t = topics(places()), early = { ...chains, causes: ["nosnow"] }, note = Lock.note([early], t);
  assert.deepEqual(Lock.since([chains], note, t).fresh, [chains.q]);
  assert.deepEqual(Lock.since([early], Lock.note([chains], t), t).fresh, []); // the forecast going away isn't news
});
test("line 12: ticking again answers the new question, and a forecast that goes back and forth doesn't reopen it", () => {
  const t = topics(places()), first = Lock.note([closure], t), both = Lock.note([closure, chains], t, first), calm = Lock.note([closure], t, both);
  assert.deepEqual(Lock.since([closure, chains], both, t).fresh, []); assert.deepEqual(Lock.since([closure, chains], calm, t).fresh, []);
});
test("line 12: a changed answer on closures, road, fire, dogs or reservations reopens the call", () => {
  const d = places(), p = find(d, "jumbo-rocks"), t = topics(d), note = Lock.note([closure], t);
  const edit = (f, want) => { const e = places(), q = find(e, "jumbo-rocks"); f(q, e); const got = Lock.since([closure], note, topics(e)); assert.equal(got.fresh.length, 1, String(got.fresh)); assert.match(got.fresh[0], want); };
  edit(q => { q.closure = { ...q.closure, state: "closed", confirms: true, to: null }; }, /Is the campground open on my dates/);
  edit(q => { q.roadLabel = "moderate"; }, /road.*“Moderate high-clearance/i);
  edit((q, e) => { const r = rule(e, q.fire); q.fire = { ...r, confirms: true, result: "ok", state: r.state === "banned" ? "allowed" : "banned", short: "Allowed in fire rings" }; }, /fire.*“/i);
  edit((q, e) => { q.dog = { ...rule(e, q.dog), confirms: true, result: "ok", state: "banned" }; }, /dog.*“Not allowed at camp”/i);
  edit(q => { q.booking = { ...q.booking, state: "first", short: "First come, first served" }; }, /reservation.*“First come, first served”/i);
});
test("line 12: an unconfirmed answer that gets confirmed as fine leaves nothing to ask", () => {
  const d = places(), p = find(d, "jumbo-rocks"); p.road = { ...p.road, result: "failed" };
  assert.deepEqual(Lock.since([], Lock.note([], topics(d)), topics(places())).fresh, []);
});
test("line 12: other changes, and rules only getting older, don't reopen a call", () => {
  const e = places(), q = find(e, "jumbo-rocks"), note = Lock.note([closure], topics(places())); q.catch = "Bees."; q.fee.min = q.fee.max = 99; q.site.water.state = "yes";
  assert.deepEqual(Lock.since([closure], note, topics(e)).fresh, []);
});
