// Checks places.json, the file that holds every camp rule in the app.
//
//   node .github/scripts/check-places.mjs [older commit]
//
// Compares the current commit with the older one (the previous commit if none is given).
// Every commit gets the general checks. Commits named "Weekly rule check" must also stay
// within that check's limits: it may make a rule stricter, never easier.
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FILE = "places.json";
const WEEKLY = /^Weekly rule check\b/i;
const ROADS = ["paved", "dirt", "moderate", "4wd", "rough"];
const STATES = { closure: ["open", "closed", "unknown"], fire: ["allowed", "banned", "unknown"], dog: ["allowed", "banned", "unknown"],
  booking: ["required", "optional", "first", "season", "bookable", "unknown"] };
const YEARLY = { closure: ["closed", "part"], fire: ["banned"] }; // what can come back every year
const RULES = ["closure", "road", "fire", "dog", "fee", "booking"]; // every place has these; "camp" is optional
const STYLES = ["established", "primitive", "roadside"];
const SITE = ["water", "toilet", "fireRing", "shade", "foodStorage"]; // what's at camp, for the packing list; "dogInside" is optional
const RESULTS = ["ok", "changed", "failed"];
const PLACE_TEXT = ["id", "scene", "name", "area", "type", "agency", "how", "why", "catch", "seasons", "cell", "wind", "nearby", "office", "phone", "alertsUrl"];

const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x);
const isText = x => typeof x === "string" && x.trim() !== "";
const isUrl = x => typeof x === "string" && /^https:\/\/\S+$/.test(x);
const blocked = r => r?.state === "closed" || r?.state === "banned";
const lookUp = (data, x) => typeof x === "string" ? (Object.hasOwn(data.sharedRules, x) ? data.sharedRules[x] : undefined) : x;

function dateProblem(value, today) {
  const d = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + "T00:00:00Z") : NaN;
  if (isNaN(d) || d.toISOString().slice(0, 10) !== value) return "isn't a real YYYY-MM-DD date";
  if (value < "2000-01-01") return "is before the year 2000";
  if (today && value > today) return "is in the future";
}

// The file on its own. `today` is today's date in UTC, which is never behind California's.
export function checkFile(data, today) {
  if (!isObject(data)) return [`${FILE} isn't a JSON object`];
  const problems = [], add = p => problems.push(p);
  const date = (where, value, limit) => { const p = dateProblem(value, limit); if (p) add(`${where} ${p}: ${JSON.stringify(value)}`); };

  for (const k of ["gas", "sources", "sharedRules"]) if (!isObject(data[k])) add(`top-level ${k} is missing or the wrong kind`);
  if (!Array.isArray(data.places) || !data.places.length) add("top-level places is missing or empty");
  if (problems.length) return problems;

  date("checkedOn", data.checkedOn, today);
  if (data.checkedAt !== undefined) {
    if (typeof data.checkedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(data.checkedAt) || isNaN(new Date(data.checkedAt))) add(`checkedAt isn't a UTC time: ${JSON.stringify(data.checkedAt)}`);
    else date("checkedAt", data.checkedAt.slice(0, 10), today);
  }
  for (const k of ["pricePerGallon", "mpg"]) if (!(Number.isFinite(data.gas[k]) && data.gas[k] > 0)) add(`gas ${k} isn't a positive number`);
  if (!isUrl(data.permitLink)) add("permitLink isn't an https address");
  for (const [k, s] of Object.entries(data.sources)) {
    if (!isText(s?.name)) add(`source ${k}: name is missing`);
    if (!isUrl(s?.url)) add(`source ${k}: url isn't an https address`);
  }
  const source = (where, key) => { if (!isText(key) || !Object.hasOwn(data.sources, key)) add(`${where}: source ${JSON.stringify(key)} doesn't exist`); };

  // A day that comes every year, such as 06-15
  const monthDay = (where, v) => { if (typeof v !== "string" || !/^\d{2}-\d{2}$/.test(v) || dateProblem("2023-" + v)) add(`${where} isn't a real MM-DD day: ${JSON.stringify(v)}`); };
  const checkRule = (where, r) => {
    if (!isObject(r)) return add(`${where}: rule is missing or the wrong kind`);
    source(where, r.source);
    if (typeof r.confirms !== "boolean") add(`${where}: confirms must be true or false`);
    if (!RESULTS.includes(r.result)) add(`${where}: result must be one of ${RESULTS.join(", ")}`);
    if (r.quote !== null && !isText(r.quote)) add(`${where}: quote must be text or null`);
    date(`${where}: lastCheck`, r.lastCheck, today);
    if (r.written !== null) date(`${where}: written`, r.written, today);
    if (r.lastConfirmed != null) date(`${where}: lastConfirmed`, r.lastConfirmed, today);
    for (const k of ["from", "to"]) if (r[k] != null) date(`${where}: ${k}`, r[k]);
    if (r.book !== undefined && !isUrl(r.book)) add(`${where}: book isn't an https address`);
    if (r.yearly !== undefined && (!Array.isArray(r.yearly) || !r.yearly.length)) add(`${where}: yearly must be a list with something in it`);
    else for (const y of r.yearly ?? []) {
      for (const k of ["from", "to"]) monthDay(`${where}: yearly ${k}`, y?.[k]);
      if (!isText(y?.text)) add(`${where}: yearly text is missing`);
      if (y?.source !== undefined) source(`${where} yearly`, y.source);
    }
    if (r.from != null && r.to != null && r.from > r.to) add(`${where}: from is after to`);
  };
  const checkKind = (where, kind, r) => {
    if (STATES[kind] && !STATES[kind].includes(r.state)) add(`${where}: state must be one of ${STATES[kind].join(", ")}`);
    for (const y of Array.isArray(r.yearly) ? r.yearly : []) if (!YEARLY[kind]?.includes(y?.state)) add(`${where}: yearly state must be one of ${(YEARLY[kind] ?? ["nothing, this rule can't be yearly"]).join(", ")}`);
    if (kind === "booking") {
      if (["required", "optional", "season", "bookable"].includes(r.state) && !isUrl(r.book)) add(`${where}: needs a booking page`);
      if (r.state === "season") for (const k of ["bookFrom", "bookTo"]) monthDay(`${where}: ${k}`, r[k]);
      if (r.confirms && !isText(r.quote)) add(`${where}: a confirmed answer needs a quote from its source`);
      if (!r.confirms && !isText(r.ask)) add(`${where}: an unconfirmed answer needs a question to ask`);
    }
    if (kind === "fee") {
      const ok = v => v === null || (Number.isFinite(v) && v >= 0);
      if (!ok(r.min) || !ok(r.max) || (r.min === null) !== (r.max === null) || r.min > r.max) add(`${where}: min and max must be sensible amounts`);
    }
  };
  // Facts for the packing list. "unknown" is always safe; a yes or no needs the official words behind it.
  const checkSite = (name, site) => {
    if (!isObject(site)) return add(`${name} site is missing`);
    if (!STYLES.includes(site.style)) add(`${name} site: style must be one of ${STYLES.join(", ")}`);
    for (const k of Object.keys(site)) if (![...SITE, "style", "dogInside"].includes(k)) add(`${name} site: ${k} isn't a known fact`);
    for (const k of site.dogInside === undefined ? SITE : [...SITE, "dogInside"]) {
      const where = `${name} site ${k}`, f = site[k];
      if (!isObject(f)) { add(`${where} is missing`); continue; }
      if (!["yes", "no", "unknown"].includes(f.state)) add(`${where}: state must be one of yes, no, unknown`);
      source(where, f.source);
      date(`${where}: checked`, f.checked, today);
      if (f.state !== "unknown" && !isText(f.quote)) add(`${where}: a yes or no needs a quote from its source`);
      if (f.campers !== undefined && (f.state !== "unknown" || f.campers !== "yes")) add(`${where}: campers can only say yes, and only when the state is unknown`);
    }
  };
  for (const [k, r] of Object.entries(data.sharedRules)) checkRule(`shared rule ${k}`, r);

  const ids = new Set();
  data.places.forEach((p, i) => {
    if (!isObject(p)) return add(`place ${i + 1} is the wrong kind`);
    const name = isText(p.id) ? p.id : `place ${i + 1}`;
    if (ids.has(p.id)) add(`${name}: id is used twice`);
    ids.add(p.id);
    for (const k of PLACE_TEXT) if (!isText(p[k])) add(`${name}: ${k} is missing`);
    for (const k of ["lat", "lon", "driveMin", "miles"]) if (!Number.isFinite(p[k])) add(`${name}: ${k} isn't a number`);
    for (const k of ["typicalHigh", "typicalLow"]) if (!Array.isArray(p[k]) || p[k].length !== 12 || !p[k].every(Number.isFinite)) add(`${name}: ${k} needs 12 numbers`);
    for (const k of ["pros", "cons"]) if (!Array.isArray(p[k])) add(`${name}: ${k} isn't a list`);
    if (p.roadLabel !== "unknown" && !ROADS.includes(p.roadLabel)) add(`${name}: roadLabel must be unknown or one of ${ROADS.join(", ")}`);
    if (!isObject(p.permit)) add(`${name}: permit is missing`);
    else if (p.permit.source != null) source(`${name} permit`, p.permit.source);
    checkSite(name, p.site);
    for (const kind of p.camp === undefined ? RULES : [...RULES, "camp"]) {
      const where = `${name} ${kind}`, r = lookUp(data, p[kind]);
      if (typeof p[kind] === "string") { if (r === undefined) { add(`${where}: shared rule "${p[kind]}" doesn't exist`); continue; } }
      else checkRule(where, r);
      if (isObject(r)) checkKind(where, kind, r);
    }
  });
  return problems;
}

export function checkIds(before, after) {
  const list = d => d.places.map(p => p.id).join(", ");
  return list(before) === list(after) ? [] : [`the list of places changed. Before: ${list(before)}. After: ${list(after)}`];
}

// "unknown" isn't in the road order. The app treats an unknown road as unpaved, so going from
// unknown to paved is easier, and so is replacing a known road with unknown.
function roadEasier(a, b) {
  if (a === b) return false;
  if (a === "unknown") return b === "paved";
  return b === "unknown" || ROADS.indexOf(b) < ROADS.indexOf(a);
}
// Only 4wd and rough make the app more careful than unknown does.
const roadStricter = (a, b) => a === "unknown" ? b === "4wd" || b === "rough" : ROADS.indexOf(b) > ROADS.indexOf(a);

// Yearly rules and reservations aren't part of the weekly check, so it may not touch them.
const fixed = (r, kind) => JSON.stringify([r?.yearly, ...(kind === "booking" ? ["state", "confirms", "quote", "short", "meaning", "ask", "book", "bookFrom", "bookTo", "source"].map(k => r?.[k]) : [])]);
function compareRule(where, a, b, stricterRoad) {
  const kind = where.split(" ").pop(), problems = [];
  if (fixed(a, kind) !== fixed(b, kind)) problems.push(`${where}: the weekly check may not change ${kind === "booking" ? "reservations" : "a rule that comes back every year"}`);
  if (blocked(a)) {
    if (b?.state !== a.state) problems.push(`${where}: went from ${a.state} to ${b?.state ?? "nothing"}`);
    else {
      if (a.confirms && !b.confirms) problems.push(`${where}: is no longer confirmed as ${a.state}`);
      if ((b.from ?? "") > (a.from ?? "")) problems.push(`${where}: ${a.state} now starts later`);
      if ((b.to ?? "9999") < (a.to ?? "9999")) problems.push(`${where}: ${a.state} now ends sooner`);
    }
  }
  if (b?.confirms && !a?.confirms && !blocked(b) && !stricterRoad) problems.push(`${where}: was newly confirmed without becoming stricter`);
  return problems;
}

// What a "Weekly rule check" commit may change. Both files must already have passed checkFile.
export function checkWeekly(before, after, files) {
  const problems = files.filter(f => f !== FILE).map(f => `changed ${f}, but may only change ${FILE}`);
  const keys = d => Object.keys(d).filter(k => k !== "checkedAt").sort().join(", ");
  if (keys(before) !== keys(after)) problems.push(`the top-level keys changed. Before: ${keys(before)}. After: ${keys(after)}`);
  const order = Object.keys(after), at = order.indexOf("checkedAt");
  if (at >= 0 && order[at - 1] !== "checkedOn") problems.push("checkedAt must come right after checkedOn");
  problems.push(...checkIds(before, after));

  for (const [k, b] of Object.entries(after.sharedRules)) if (Object.hasOwn(before.sharedRules, k)) problems.push(...compareRule(`shared rule ${k}`, before.sharedRules[k], b));
  // Compare what each place ends up with, so that swapping a shared rule for another can't hide a change.
  for (const p of after.places) {
    const old = before.places.find(x => x.id === p.id);
    if (!old) continue;
    if (JSON.stringify(old.site) !== JSON.stringify(p.site)) problems.push(`${p.id} site: the weekly check may not change what's at camp`);
    if (roadEasier(old.roadLabel, p.roadLabel)) problems.push(`${p.id} road: went from ${old.roadLabel} to ${p.roadLabel}, which is easier`);
    for (const kind of [...RULES, "camp"]) problems.push(...compareRule(`${p.id} ${kind}`, lookUp(before, old[kind]), lookUp(after, p[kind]), kind === "road" && roadStricter(old.roadLabel, p.roadLabel)));
  }
  return problems;
}

function main(from) {
  const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  const commit = name => { try { return git("rev-parse", "--verify", "--quiet", "--end-of-options", name + "^{commit}").trim(); } catch { return null; } };
  const today = new Date().toISOString().slice(0, 10), problems = [];
  const load = (at, label) => {
    let text, data;
    try { text = git("show", `${at}:${FILE}`); } catch { problems.push(`${label}: ${FILE} is missing`); return null; }
    try { data = JSON.parse(text); } catch (e) { problems.push(`${label}: ${FILE} isn't valid JSON (${e.message})`); return null; }
    const found = checkFile(data, today);
    problems.push(...found.map(p => `${label}: ${p}`));
    return found.length ? null : data;
  };
  // An older version that is itself broken can't be compared with, and has had its own alert.
  const older = (at, label) => {
    let data;
    try { data = JSON.parse(git("show", `${at}:${FILE}`)); } catch { /* reported below */ }
    if (data !== undefined && !checkFile(data, today).length) return data;
    console.log(`Note: ${label} had no good ${FILE}, so nothing could be compared with it.`);
    return null;
  };

  const head = commit("HEAD"), before = (from && commit(from)) || commit("HEAD^1");
  const now = load(head, "Current file");
  if (before) {
    const was = older(before, "the previous version");
    if (now && was) problems.push(...checkIds(was, now).map(p => `Current file: ${p}`));
    for (const id of git("rev-list", "--reverse", `${before}..${head}`).split("\n").filter(Boolean)) {
      const subject = git("log", "-1", "--format=%s", id).trim(), parent = commit(id + "^1");
      if (!WEEKLY.test(subject) || !parent) continue;
      const label = `"${subject}" (${id.slice(0, 7)})`;
      const files = git("diff-tree", "-r", "-z", "--no-renames", "--name-only", parent, id).split("\0").filter(Boolean);
      const a = older(parent, `the version before ${label}`), b = id === head ? now : load(id, label);
      const found = a && b ? checkWeekly(a, b, files) : files.filter(f => f !== FILE).map(f => `changed ${f}, but may only change ${FILE}`);
      problems.push(...found.map(p => `${label}: ${p}`));
      console.log(`Checked the weekly limits for ${label}.`);
    }
  }
  if (!problems.length) return console.log(`${FILE} passed every check.`);
  console.log(`${FILE} has ${problems.length} problem${problems.length === 1 ? "" : "s"}:`);
  for (const p of problems) console.log(`- ${p}`);
  process.exitCode = 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv[2]);
