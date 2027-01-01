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
