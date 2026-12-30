// Run with: node --test .github/scripts/check-places.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkFile, checkIds, checkWeekly } from "./check-places.mjs";

const SCRIPT = fileURLToPath(new URL("./check-places.mjs", import.meta.url));
const TODAY = "2026-12-28";

const rule = extra => ({ source: "park", confirms: true, written: null, lastCheck: "2026-12-27", result: "ok", quote: "Words", ...extra });
const fact = (state = "unknown", extra) => ({ state, source: "park", checked: "2026-12-27", ...(state === "unknown" ? {} : { quote: "Words" }), ...extra });
const place = (id, extra) => ({
  id, scene: "desert", name: id, area: "Area", type: "Desert", agency: "Agency", how: "How",
  lat: 33, lon: -116, elevationFt: 100, driveMin: 60, miles: 50,
  typicalHigh: Array(12).fill(70), typicalLow: Array(12).fill(40),
  why: "Why", catch: "Catch", roadLabel: "dirt", road: rule({ written: "2026-10-30" }),
  closure: "openRule", fire: rule({ state: "unknown", confirms: false }), fee: rule({ min: 0, max: 0, entry: 0 }), dog: rule({ state: "allowed" }), booking: rule({ state: "first" }),
  permit: { needed: "unknown" }, seasons: "S", cell: "C", wind: "W", nearby: "N", pros: [], cons: [],
  office: "Office", phone: "760-555-0100", alertsUrl: "https://example.org/",
  site: { style: "primitive", water: fact("no"), toilet: fact("unknown", { campers: "yes" }), fireRing: fact("yes"), shade: fact(), foodStorage: fact() }, ...extra,
});
const sample = () => ({
  checkedOn: "2026-12-27",
  gas: { pricePerGallon: 5, mpg: 29 },
  permitLink: "https://example.org/permit",
  sources: { park: { name: "Park", url: "https://example.org/" } },
  sharedRules: { openRule: rule({ state: "open" }) },
  places: [place("one"), place("two")],
});
const edited = change => { const d = sample(); change(d); return d; };
const has = (problems, pattern) => assert.ok(problems.some(p => pattern.test(p)), `expected ${pattern} in ${JSON.stringify(problems)}`);

// The file on its own
test("a good file has no problems", () => assert.deepEqual(checkFile(sample(), TODAY), []));

for (const [name, change, pattern] of [
  ["missing top-level part", d => delete d.gas, /gas/],
  ["missing place field", d => delete d.places[0].phone, /one.*phone/],
  ["missing rule on a place", d => delete d.places[0].closure, /one.*closure/],
  ["missing rule field", d => delete d.places[0].fire.result, /one.*fire.*result/],
  ["missing state", d => delete d.places[0].fire.state, /one.*fire.*state/],
  ["state that the app doesn't know", d => d.sharedRules.openRule.state = "shut", /closure.*state/],
  ["confirms that isn't true or false", d => d.places[0].dog.confirms = "false", /dog.*confirms/],
  ["unknown result", d => d.places[0].dog.result = "fine", /dog.*result/],
  ["unknown road label", d => d.places[0].roadLabel = "easy", /one.*roadLabel/],
  ["11 months of temperatures", d => d.places[0].typicalLow.pop(), /one.*typicalLow/],
  ["shared rule that doesn't exist", d => d.places[0].closure = "nope", /one.*closure.*nope/],
  ["shared rule named like a built-in", d => d.places[0].closure = "toString", /one.*closure.*toString/],
  ["source that doesn't exist", d => d.places[0].road.source = "nope", /one.*road.*nope/],
  ["shared rule with a bad source", d => d.sharedRules.openRule.source = "nope", /openRule.*nope/],
  ["permit with a bad source", d => d.places[0].permit.source = "nope", /one.*permit.*nope/],
  ["source without a web address", d => d.sources.park.url = "park", /park.*url/],
  ["same id twice", d => d.places[1].id = "one", /one.*twice/],
  ["no places", d => d.places = [], /places/],
  ["fee minimum above maximum", d => d.places[0].fee.min = 9, /one.*fee/],
  ["place with nothing about what's at camp", d => delete d.places[0].site, /one site/],
  ["missing camp fact", d => delete d.places[0].site.water, /one site water/],
  ["camp fact that isn't yes, no or unknown", d => d.places[0].site.water.state = "maybe", /one site water.*state/],
  ["camp fact without the words behind it", d => delete d.places[0].site.water.quote, /one site water.*quote/],
  ["camp fact with a bad source", d => d.places[0].site.toilet.source = "nope", /one site toilet.*nope/],
  ["camp fact checked in the future", d => d.places[0].site.shade.checked = "2026-12-29", /one site shade.*future/],
  ["campers' word on a fact that's already official", d => d.places[0].site.water.campers = "yes", /one site water.*campers/],
  ["misspelled camp fact", d => d.places[0].site.watr = fact(), /one site.*watr/],
  ["camp style the app doesn't know", d => d.places[0].site.style = "fancy", /one site.*style/],
  ["impossible date", d => d.checkedOn = "2026-02-30", /checkedOn/],
  ["future check date", d => d.checkedOn = "2026-12-29", /checkedOn.*future/],
  ["future written date", d => d.places[0].road.written = "2027-10-30", /road.*written.*future/],
  ["very old date", d => d.places[0].road.written = "0206-10-30", /road.*written/],
  ["bad checkedAt", d => d.checkedAt = "yesterday", /checkedAt/],
  ["future checkedAt", d => d.checkedAt = "2026-12-29T00:00:00Z", /checkedAt.*future/],
  ["place with nothing about reservations", d => delete d.places[0].booking, /one booking/],
  ["bookable place with no booking page", d => d.places[0].booking.state = "required", /one booking.*booking page/],
  ["booking page that isn't an https address", d => d.places[0].booking.book = "book here", /one booking.*https/],
  ["confirmed reservation answer without the words behind it", d => d.places[0].booking.quote = null, /one booking.*quote/],
  ["unconfirmed reservation answer without a question", d => d.places[0].booking.confirms = false, /one booking.*question/],
  ["booking season without dates", d => Object.assign(d.places[0].booking, { state: "season", book: "https://example.org/" }), /one booking.*bookFrom/],
  ["yearly rule on an impossible day", d => d.places[0].fire.yearly = [{ state: "banned", from: "02-30", to: "10-01", text: "T" }], /one fire.*yearly from/],
  ["yearly rule the app can't read", d => d.places[0].fire.yearly = [{ state: "closed", from: "06-15", to: "10-01", text: "T" }], /one fire.*yearly state/],
  ["yearly rule on something that can't have one", d => d.places[0].dog.yearly = [{ state: "banned", from: "06-15", to: "10-01", text: "T" }], /one dog.*yearly state/],
  ["yearly rule without words", d => d.places[0].fire.yearly = [{ state: "banned", from: "06-15", to: "10-01" }], /one fire.*yearly text/],
  ["closure that ends before it starts", d => Object.assign(d.sharedRules.openRule, { from: "2027-02-01", to: "2027-01-01" }), /openRule.*from/],
]) test("file check catches: " + name, () => has(checkFile(edited(change), TODAY), pattern));

test("a closure may end in the future", () =>
  assert.deepEqual(checkFile(edited(d => Object.assign(d.sharedRules.openRule, { state: "closed", from: "2026-12-01", to: "2027-03-01" })), TODAY), []));
test("wrongly shaped data is reported, not a crash", () => {
  for (const d of [null, [], {}, { ...sample(), places: [null] }, { ...sample(), sharedRules: { openRule: null } }]) assert.ok(checkFile(d, TODAY).length);
});

// Place ids
test("same ids in the same order pass", () => assert.deepEqual(checkIds(sample(), sample()), []));
for (const [name, change] of [
  ["added", d => d.places.push(place("three"))], ["removed", d => d.places.pop()],
  ["reordered", d => d.places.reverse()], ["renamed", d => d.places[0].id = "uno"],
]) test("id check catches a place " + name, () => assert.equal(checkIds(sample(), edited(change)).length, 1));

// The weekly check's limits
const closed = extra => rule({ state: "closed", ...extra });
const weekly = (before, after, files = ["places.json"]) => checkWeekly(edited(before), edited(after), files);
const nothing = () => {};

test("weekly: an unchanged file passes", () => assert.deepEqual(weekly(nothing, nothing), []));
test("weekly: another changed file fails", () => has(weekly(nothing, nothing, ["places.json", "index.html"]), /index\.html/));
test("weekly: checkedAt right after checkedOn passes", () => {
  const { checkedOn, ...rest } = sample();
  assert.deepEqual(checkWeekly(sample(), { checkedOn, checkedAt: "2026-12-28T00:00:00Z", ...rest }, ["places.json"]), []);
});
test("weekly: checkedAt anywhere else fails", () => has(weekly(nothing, d => d.checkedAt = "2026-12-28T00:00:00Z"), /checkedAt/));
test("weekly: another new top-level key fails", () => has(weekly(nothing, d => d.extra = 1), /top-level/));

const summer = [{ state: "banned", from: "06-15", to: "10-01", text: "T" }];
for (const [name, before, after, pattern] of [
  ["a yearly ban taken away", d => d.places[0].fire.yearly = summer, nothing, /one fire.*every year/],
  ["a yearly ban made shorter", d => d.places[0].fire.yearly = summer, d => d.places[0].fire.yearly = [{ ...summer[0], to: "09-01" }], /one fire.*every year/],
  ["a reservation that's no longer required", d => Object.assign(d.places[0].booking, { state: "required", book: "https://example.org/" }), nothing, /one booking.*reservations/],
  ["what's at camp", nothing, d => d.places[0].site.water = fact("yes"), /one site/],
  ["closed to open", d => d.places[0].closure = closed(), d => d.places[0].closure = rule({ state: "open" }), /one.*closure/],
  ["closed to unknown", d => d.places[0].closure = closed(), d => d.places[0].closure = rule({ state: "unknown" }), /one.*closure/],
  ["closed, by pointing at an open shared rule", d => d.places[0].closure = closed(), nothing, /one.*closure/],
  ["shared rule closed to open", d => d.sharedRules.openRule.state = "closed", nothing, /one.*closure/],
  ["fire ban lifted", d => d.places[0].fire = rule({ state: "banned" }), d => d.places[0].fire = rule({ state: "allowed" }), /one.*fire/],
  ["dog ban lifted", d => d.places[0].dog.state = "banned", nothing, /one.*dog/],
  ["ban no longer confirmed", d => d.places[0].dog.state = "banned", d => Object.assign(d.places[0].dog, { state: "banned", confirms: false }), /one.*dog/],
  ["closure given an end date", d => d.places[0].closure = closed(), d => d.places[0].closure = closed({ to: "2027-01-01" }), /one.*closure/],
  ["closure ends sooner", d => d.places[0].closure = closed({ to: "2027-03-01" }), d => d.places[0].closure = closed({ to: "2027-01-01" }), /one.*closure/],
  ["closure starts later", d => d.places[0].closure = closed({ from: "2026-12-01" }), d => d.places[0].closure = closed({ from: "2027-01-01" }), /one.*closure/],
  ["easier road", nothing, d => d.places[0].roadLabel = "paved", /one.*road.*dirt.*paved/],
  ["rough road to 4wd", d => d.places[0].roadLabel = "rough", d => d.places[0].roadLabel = "4wd", /one.*road/],
  ["known road to unknown", nothing, d => d.places[0].roadLabel = "unknown", /one.*road/],
  ["unknown road to paved", d => d.places[0].roadLabel = "unknown", d => d.places[0].roadLabel = "paved", /one.*road/],
  ["newly confirmed, same state", nothing, d => d.places[0].fire.confirms = true, /one.*fire.*confirm/],
  ["newly confirmed as allowed", nothing, d => Object.assign(d.places[0].fire, { confirms: true, state: "allowed" }), /one.*fire.*confirm/],
  ["newly confirmed road, same label", d => d.places[0].road.confirms = false, nothing, /one.*road.*confirm/],
  ["newly confirmed road, unknown to dirt", d => { d.places[0].road.confirms = false; d.places[0].roadLabel = "unknown"; }, nothing, /one.*road.*confirm/],
  ["newly confirmed fee", d => d.places[0].fee.confirms = false, nothing, /one.*fee.*confirm/],
  ["unused shared rule loosened", d => d.sharedRules.spare = closed(), d => d.sharedRules.spare = rule({ state: "open" }), /spare/],
  ["ids changed", nothing, d => d.places.reverse(), /place/],
]) test("weekly catches: " + name, () => has(weekly(before, after), pattern));

for (const [name, before, after] of [
  ["a new closure", nothing, d => d.places[0].closure = closed({ from: "2026-12-27", to: "2027-01-01" })],
  ["a longer closure", d => d.places[0].closure = closed({ to: "2027-01-01" }), d => d.places[0].closure = closed({ to: "2027-03-01" })],
  ["a closure that loses its end date", d => d.places[0].closure = closed({ to: "2027-01-01" }), d => d.places[0].closure = closed()],
  ["a newly confirmed fire ban", nothing, d => Object.assign(d.places[0].fire, { confirms: true, state: "banned" })],
  ["a newly confirmed rougher road", d => d.places[0].road.confirms = false, d => d.places[0].roadLabel = "4wd"],
  ["a page that didn't load", nothing, d => Object.assign(d.places[0].road, { result: "failed", lastConfirmed: "2026-12-20" })],
]) test("weekly allows: " + name, () => assert.deepEqual(weekly(before, after), []));

// The whole script, in a real git repository
function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), "places-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.org", ...a], { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  const commit = (message, files) => {
    for (const [f, c] of Object.entries(files)) writeFileSync(join(dir, f), typeof c === "string" ? c : JSON.stringify(c, null, 1));
    git("add", "-A"); git("commit", "-q", "--allow-empty", "-m", message);
    return git("rev-parse", "HEAD");
  };
  const run = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { cwd: dir, encoding: "utf8" });
  return { git, commit, run };
}
const roadPaved = () => edited(d => d.places[0].roadLabel = "paved");

test("script passes a good commit, also the very first one", t => {
  const r = repo(t);
  r.commit("Start", { "places.json": sample() });
  assert.equal(r.run().status, 0);
  r.commit("Weekly rule check 2026-12-27", { "places.json": sample() });
  assert.equal(r.run().status, 0);
});
test("script fails on a file that isn't JSON", t => {
  const r = repo(t);
  r.commit("Start", { "places.json": sample() });
  r.commit("Edit", { "places.json": "{ oops" });
  const out = r.run();
  assert.equal(out.status, 1);
  assert.match(out.stdout, /places\.json.*JSON/);
});
test("weekly limits apply to weekly commits only", t => {
  const r = repo(t);
  r.commit("Start", { "places.json": sample() });
  r.commit("Approve easier road", { "places.json": roadPaved(), "index.html": "x" });
  assert.equal(r.run().status, 0);
  r.commit("Weekly rule check 2026-12-27", { "index.html": "y" });
  const out = r.run();
  assert.equal(out.status, 1);
  assert.match(out.stdout, /index\.html/);
});
test("a weekly commit is found when newer commits were pushed with it", t => {
  const r = repo(t);
  const start = r.commit("Start", { "places.json": sample() });
  r.commit("Weekly rule check 2026-12-27", { "places.json": roadPaved() });
  r.commit("Later", { "index.html": "x" });
  assert.equal(r.run().status, 0);
  assert.equal(r.run(start).status, 1);
});
test("an unknown or all-zero starting commit falls back to the previous commit", t => {
  const r = repo(t);
  r.commit("Start", { "places.json": sample() });
  r.commit("Weekly rule check 2026-12-27", { "places.json": roadPaved() });
  for (const from of ["0".repeat(40), "a".repeat(40), ""]) assert.equal(r.run(from).status, 1);
});
test("a pull request's merge commit is compared with main", t => {
  const r = repo(t);
  r.commit("Start", { "places.json": sample() });
  r.git("checkout", "-q", "-b", "work");
  r.commit("Drop a place", { "places.json": edited(d => d.places.pop()) });
  r.git("checkout", "-q", "main");
  r.commit("Other", { "index.html": "x" });
  r.git("merge", "-q", "--no-ff", "-m", "Merge", "work");
  const out = r.run();
  assert.equal(out.status, 1);
  assert.match(out.stdout, /two/);
});
