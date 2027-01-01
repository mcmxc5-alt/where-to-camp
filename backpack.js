// Backpack's screens and saved gear. The packing rules are in backpack-rules.js.
// Gear is the part with no screen in it, so the tests can run it.
const Gear = (() => {
const Rules = typeof Backpack !== "undefined" ? Backpack : require("./backpack-rules.js");
const VERSION = 1, APP = "good-dirt-backpack";
// Names used in the phone's storage. Good Dirt's own are usual, permitDate, forecast, todo and flatScene.
const KEY = "backpack", PREVIOUS = "backpackPrevious", UNREADABLE = "backpackUnreadable";
const CATEGORIES = ["shelter", "sleep", "clothing", "cooking", "water", "food storage", "light", "fire", "navigation", "first aid", "tools/vehicle", "dog", "other"];
const CHOICES = { ratingType: ["comfort", "limit", "extreme", "unsure"], fuel: ["propane", "canister", "liquid", "wood", "other"], size: ["small", "medium", "large"] };
const LIMITS = { ratingF: [-100, 100], rValue: [0, 20], capacityGal: [.05, 200], weightLb: [0, 500] };
const FIELDS = { bag: ["ratingF", "ratingType"], pad: ["rValue"], waterContainer: ["capacityGal"], rainJacket: ["waterproof"], stove: ["fuel"] };
const FALLBACK = { sleep: ["ratingF", "ratingType", "rValue"], water: ["capacityGal"], clothing: ["waterproof"], cooking: ["fuel"] };

const empty = () => ({ version: VERSION, gear: [], settings: {} });
const newId = () => globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x);
const known = id => Rules.KINDS.some(k => k.id === id);
const labelOf = id => (Rules.KINDS.find(k => k.id === id) || {}).label || "";

// Details worth asking for. Weight and packed size fit everything, so they aren't listed here.
const fieldsFor = item => { const kind = Rules.kindOf(item); return kind ? FIELDS[kind] || [] : FALLBACK[item.category] || []; };

// The item as it should be saved, or why it can't be.
function clean(raw) {
  if (!isObject(raw)) return { problem: "That isn't an item." };
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 100) : "";
  if (!name) return { problem: "Give it a name." };
  if (!CATEGORIES.includes(raw.category)) return { problem: "Choose a category." };
  const d = isObject(raw.details) ? raw.details : {}, all = {};
  for (const [k, [min, max]] of Object.entries(LIMITS)) { const v = typeof d[k] === "string" ? d[k].trim() : d[k], n = Number(v); if (v !== "" && v != null && Number.isFinite(n) && n >= min && n <= max) all[k] = n; }
  for (const [k, list] of Object.entries(CHOICES)) if (list.includes(d[k])) all[k] = d[k];
  if ([true, "yes"].includes(d.waterproof)) all.waterproof = true;
  if ([false, "no"].includes(d.waterproof)) all.waterproof = false;
  const item = { id: typeof raw.id === "string" && raw.id ? raw.id : newId(), name, category: raw.category, qty: Math.min(99, Math.max(1, Math.floor(Number(raw.qty)) || 1)), condition: raw.condition === "repair" ? "repair" : "ready", always: raw.always === true };
  if (known(raw.kind)) item.kind = raw.kind;
  if (typeof raw.notes === "string" && raw.notes.trim()) item.notes = raw.notes.trim().slice(0, 1000);
  const fit = fieldsFor({ ...item, details: all });
  item.details = Object.fromEntries(Object.entries(all).filter(([k]) => fit.includes(k) || k === "weightLb" || k === "size"));
  return { item };
}

function save(data, raw) {
  const { item, problem } = clean(raw);
  if (problem) return { data, problem };
  const at = data.gear.findIndex(i => i.id === item.id), gear = [...data.gear];
  if (at < 0) gear.push(item); else gear[at] = item;
  return { data: { ...data, gear }, item };
}
function remove(data, id) {
  const at = data.gear.findIndex(i => i.id === id);
  return at < 0 ? { data } : { data: { ...data, gear: data.gear.filter(i => i.id !== id) }, undo: { at, item: data.gear[at] } };
}
const putBack = (data, { at, item }) => ({ ...data, gear: [...data.gear.slice(0, at), item, ...data.gear.slice(at)] });

function search(gear, text) {
  const words = String(text).toLowerCase().split(/\s+/).filter(Boolean);
  return gear.filter(i => { const t = [i.name, i.category, i.notes, labelOf(Rules.kindOf(i))].join(" ").toLowerCase(); return words.every(w => t.includes(w)); });
}
const grouped = gear => CATEGORIES.map(category => ({ category, items: gear.filter(i => i.category === category).sort((a, b) => a.name.localeCompare(b.name)) })).filter(g => g.items.length);

const owned = data => new Set(data.gear.map(i => Rules.kindOf(i)).filter(Boolean));
// Ticks or unticks a checklist item. Only an item still exactly as the checklist made it can be unticked away.
function toggleQuick(data, id) {
  const k = Rules.KINDS.find(x => x.id === id), mine = data.gear.filter(i => Rules.kindOf(i) === id);
  if (!mine.length) return save(data, { name: k.label, category: k.category, kind: id });
  const plain = i => i.name === k.label && i.qty === 1 && !i.always && !i.notes && i.condition === "ready" && !Object.keys(i.details).length;
  return mine.length === 1 && plain(mine[0]) ? remove(data, mine[0].id) : { data, problem: "You've added details to this one, so delete it from My Gear instead." };
}

/* Saving on the phone */
const write = (storage, data) => { try { storage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; } };
function open(raw) {
  if (!isObject(raw) || !Array.isArray(raw.gear)) return null;
  const items = raw.gear.map(i => clean(i).item), good = items.filter(Boolean);
  const data = { version: VERSION, gear: good, settings: isObject(raw.settings) ? raw.settings : {} };
  if (isObject(raw.backup)) data.backup = raw.backup;
  return { data, bad: items.length - good.length };
}
function load(storage) {
  let text = null, raw;
  try { text = storage.getItem(KEY); } catch { return { data: empty(), locked: true, problem: "This copy can't save gear. Use the home screen version." }; }
  if (text == null) return { data: empty() };
  try { raw = JSON.parse(text); } catch { /* handled below */ }
  if (isObject(raw) && raw.version > VERSION) return { data: empty(), locked: true, problem: "Your gear was saved by a newer version of the app. Close and reopen the app with a signal. Nothing has been changed." };
  const got = open(raw);
  if (got && !got.bad) return { data: got.data };
  // Keep the original before anything can be saved over it
  try { storage.setItem(UNREADABLE, text); } catch { return { data: got ? got.data : empty(), locked: true, problem: "Your saved gear couldn't be read, and there's no room to keep a copy. Nothing has been changed." }; }
  return got ? { data: got.data, problem: `${got.bad} ${got.bad === 1 ? "item" : "items"} couldn't be read. A copy was kept on this phone.` } : { data: empty(), problem: "Your saved gear couldn't be read. A copy was kept on this phone. If you have a backup, bring it in below." };
}
function previous(storage) { try { const got = open(JSON.parse(storage.getItem(PREVIOUS))); return got && got.data; } catch { return null; } }
// Swaps in other gear, but only after the current gear is safely kept
function replaceAll(storage, data) {
  try { const now = storage.getItem(KEY); storage.setItem(PREVIOUS, now == null ? JSON.stringify(empty()) : now); } catch { return false; }
  return write(storage, data);
}
const restorePrevious = storage => { const was = previous(storage); return !!was && replaceAll(storage, was); };

/* Backups */
const backupText = (data, now) => JSON.stringify({ app: APP, version: VERSION, savedAt: now, gear: data.gear, settings: data.settings }, null, 1);
function readBackup(text) {
  let raw; try { raw = JSON.parse(text); } catch { return { problem: "That file isn't a Good Dirt gear backup, or it's damaged. Nothing was changed." }; }
  if (!isObject(raw) || raw.app !== APP) return { problem: "That file isn't a Good Dirt gear backup. Nothing was changed." };
  if (raw.version > VERSION) return { problem: "That backup is from a newer version of the app. Reopen the app with a signal, then try again." };
  const got = open(raw);
  return !got || got.bad ? { problem: "That backup is damaged, so nothing was changed." } : { data: got.data, savedAt: raw.savedAt };
}
function merge(mine, other) {
  const have = new Set(mine.gear.map(i => i.id)), fresh = other.gear.filter(i => !have.has(i.id));
  return { data: { ...mine, gear: [...mine.gear, ...fresh], settings: { ...other.settings, ...mine.settings } }, added: fresh.length, skipped: other.gear.length - fresh.length };
}
const mark = data => { const t = JSON.stringify([data.gear, data.settings]); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return t.length + ":" + h; };
const markBackedUp = (data, at) => ({ ...data, backup: { at, mark: mark(data) } });
const needsBackup = data => data.gear.length > 0 && (!data.backup || data.backup.mark !== mark(data));

return { CATEGORIES, CHOICES, empty, fieldsFor, labelOf, save, remove, putBack, search, grouped, owned, toggleQuick, write, load, previous, replaceAll, restorePrevious, backupText, readBackup, merge, markBackedUp, needsBackup };
})();

// Packing lists for Good Dirt's camps. No screen in this part either.
const Trips = (() => {
const Rules = typeof Backpack !== "undefined" ? Backpack : require("./backpack-rules.js");
const VERSION = 1, KEY = "backpackTrips", UNREADABLE = "backpackTripsUnreadable";
const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x);
const isDay = x => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x));
const whole = (x, min, max, or) => Number.isFinite(x) ? Math.min(max, Math.max(min, Math.floor(x))) : or;

/* One list: the camp and dates, who's going, and `marks`, which holds every edit apart from the suggestions.
   A mark is kept under the suggestion's id: done (how many you'd packed), got (bought, or already at home), qty (your amount), off (removed), on (added), buy (added to the shopping list). */
const start = ({ camp, start, nights, dog, fire }) => ({ camp, start, nights: whole(nights, 1, 30, 1), people: 1, dog: !!dog, fire: !!fire, type: "car", marks: {} });
function clean(raw) {
  if (!isObject(raw) || typeof raw.camp !== "string" || !raw.camp || !isDay(raw.start)) return null;
  const marks = {};
  for (const [id, m] of Object.entries(isObject(raw.marks) ? raw.marks : {})) { const c = isObject(m) && cleanMark(m); if (c) marks[id] = c; }
  return { ...start(raw), people: whole(raw.people, 1, 20, 1), type: raw.type === "motorcycle" ? "motorcycle" : "car", marks };
}
// Null when nothing is left to remember. Something you added yourself is always remembered.
function cleanMark(m) {
  const out = { name: String(m.name || "").slice(0, 100) };
  if (typeof m.unit === "string") out.unit = m.unit;
  if (m.done > 0) out.done = m.done;
  if (m.qty > 0) out.qty = whole(m.qty, 1, 999, 1);
  for (const k of ["off", "on", "got", "buy"]) if (m[k] === true) out[k] = true;
  return out.done || out.qty || out.off || out.on || out.got ? out : null;
}
function mark(trip, row, change) {
  const marks = { ...trip.marks }, next = cleanMark({ name: row.name, unit: row.unit, ...marks[row.id], ...change });
  if (next) marks[row.id] = next; else delete marks[row.id];
  return { ...trip, marks };
}
const add = (trip, name, buy) => { name = String(name).trim(); let n = 1; while (trip.marks["own:" + n]) n++; return name ? mark(trip, { id: "own:" + n, name }, buy ? { on: true, buy: true } : { on: true }) : trip; };

/* Saving on the phone */
const same = (t, camp, day) => t.camp === camp && t.start === day;
const find = (data, camp, day) => data.trips.find(t => same(t, camp, day));
const drop = (data, camp, day) => ({ ...data, trips: data.trips.filter(t => !same(t, camp, day)) });
const put = (data, trip) => { const at = data.trips.findIndex(t => same(t, trip.camp, trip.start)), trips = [...data.trips]; if (at < 0) trips.push(trip); else trips[at] = trip; return { ...data, trips }; };
// New dates keep the lists: each one moves to the new arrival day, unless that day already has its own
const move = (data, from, to, camp) => ({ ...data, trips: data.trips.map(t => t.start === from && (!camp || t.camp === camp) && !find(data, t.camp, to) ? { ...t, start: to } : t) });
const write = (storage, data) => { try { storage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; } };
function load(storage) {
  const none = { version: VERSION, trips: [] };
  let text, raw;
  try { text = storage.getItem(KEY); } catch { return { data: none, locked: true, problem: "This copy can't save packing lists. Use the home screen version." }; }
  if (text == null) return { data: none };
  try { raw = JSON.parse(text); } catch { /* handled below */ }
  if (isObject(raw) && raw.version > VERSION) return { data: none, locked: true, problem: "Your packing lists were saved by a newer version of the app. Close and reopen the app with a signal. Nothing has been changed." };
  const all = isObject(raw) && Array.isArray(raw.trips) ? raw.trips.map(clean) : null, trips = (all || []).filter(Boolean);
  if (all && trips.length === all.length) return { data: { version: VERSION, trips } };
  // Keep the original before anything can be saved over it
  try { storage.setItem(UNREADABLE, text); } catch { return { data: { version: VERSION, trips }, locked: true, problem: "Some saved packing lists couldn't be read, and there's no room to keep a copy. Nothing has been changed." }; }
  return { data: { version: VERSION, trips }, problem: "Some saved packing lists couldn't be read. A copy was kept on this phone." };
}

/* What the packing rules need to know about a camp and dates. `app` is Good Dirt's own functions, so a rule reads the same everywhere. */
function build(app, { data, fc, today }, trip) {
  const p = data.places.find(x => x.id === trip.camp);
  if (!p) return null;
  const s = { start: trip.start, nights: trip.nights }, f = fc && fc.places && fc.places[p.id], w = app.weather(p, fc, s, today), site = p.site || {};
  const on = (key, day) => { const v = f && f[key] && f[key][f.time.indexOf(day)]; return v == null ? null : v; };
  // The highest value over some days. A day with no number makes it unknown, unless another day already reaches `enough`.
  const highest = (key, days, enough) => { const v = days.map(d => on(key, d)), known = v.filter(x => x != null), top = known.length ? Math.max(...known) : null; return known.length === v.length || top >= enough ? top : null; };
  const nights = Array.from({ length: trip.nights }, (_, i) => app.addDays(trip.start, i)), R = Rules.RULES, kind = p.type.toLowerCase();
  // The day you drive home can only add wind or rain gear, never take it away
  const home = (key, v) => { const x = on(key, app.addDays(trip.start, trip.nights)); return v == null ? null : x == null ? v : Math.max(v, Math.round(x * 100) / 100); };
  const round = v => v == null ? null : Math.round(v), snow = highest("snow", [...nights, app.addDays(trip.start, trip.nights)], .01);
  const weather = {
    // Good Dirt says "none" for any missing forecast. If one did load, these dates are just past its end.
    mode: w.mode === "none" && f ? "far" : w.mode, typical: w.typical,
    high: w.high ?? null, low: w.low ?? null, gust: home("gust", w.gust), rain: home("rain", w.rain),
    wet: home("wet", highest("wet", nights, R.rain.inches)), snow, uv: round(highest("uv", nights, R.sun.shade)), wind: round(home("wind", highest("wind", nights, R.wind.steady[kind]))),
  };
  const fact = x => x && { state: x.state, checked: x.checked, link: (data.sources[x.source] || {}).url, phone: p.phone, ...(x.campers ? { campers: x.campers } : {}), ...(x.inRain ? { inRain: x.inRain } : {}) };
  const rule = k => { const r = app.rule(data, p[k]), ban = k === "fire" && app.yearlyBan && app.yearlyBan(r, s); return r && { state: ban ? "banned" : app.ruleOK(k, r, data, today).ok ? r.state : "unknown", checked: r.lastCheck, link: (data.sources[r.source] || {}).url, phone: r.phone || p.phone, detail: ban ? ban.text : r.meaning }; };
  const fire = rule("fire"), dog = rule("dog");
  return {
    type: trip.type, people: trip.people, dog: trip.dog, nights: trip.nights, wantFire: trip.fire, darkHours: Rules.darkHours(p.lat, trip.start),
    snowBefore: app.snowNear(p, fc, s) === "yes" && !(snow > 0), weather,
    place: { name: p.name, kind, style: site.style, office: p.office, water: fact(site.water), toilet: fact(site.toilet), fireRing: fact(site.fireRing), shade: fact(site.shade), foodStorage: fact(site.foodStorage), cell: { state: p.cell === "None" ? "no" : "unknown", phone: p.phone } },
    // No source here covers stoves by themselves. They're fine where campfires are, and need asking about anywhere else.
    rules: { fire, stove: fire && { ...fire, state: fire.state === "allowed" ? "allowed" : "unknown" }, dog: dog && { ...dog, insideAtNight: !!site.dogInside && site.dogInside.state === "yes" } },
  };
}

/* The suggestions with your edits on top. An edit always wins, and a changed suggestion shows beside it. */
function view(list, trip, gear) {
  const bring = [], missing = [], leave = [], removed = [], used = new Set(), marks = trip.marks;
  const show = (to, row, reason) => {
    const m = marks[row.id] || {}, qty = m.qty || row.qty, warn = [row.warn, m.done && qty > m.done ? `You packed ${m.done}. Now it's ${qty}.` : ""].filter(Boolean).join(" ");
    const { warn: _, ...rest } = row;
    to.push({ ...rest, qty, done: !!m.done, got: !!m.got, buy: !!m.buy, ...(warn ? { warn } : {}), ...(m.qty && m.qty !== row.qty ? { suggested: row.qty } : {}), ...(reason ? { reason } : {}) });
  };
  for (const row of list.bring) { used.add(row.id); (marks[row.id] || {}).off ? removed.push(row) : show(bring, row); }
  for (const row of list.missing) { used.add(row.id); (marks[row.id] || {}).off ? removed.push(row) : show(missing, row); }
  for (const row of list.leave) { const m = marks[row.id]; used.add(row.id); m && !m.off ? show(bring, row, `${m.on ? "You added this." : "You'd marked this, so it stays."} ${row.reason}`) : leave.push(row); }
  for (const [id, m] of Object.entries(marks)) {
    if (used.has(id) || (id.startsWith("need:") && !m.done && !m.got)) continue;
    const own = id.startsWith("own:"), row = { id, name: m.name, qty: m.qty || 1, ...(m.unit ? { unit: m.unit } : {}), reason: own ? "You added this." : id.startsWith("gear:") ? "No longer in My Gear." : "No longer suggested for this trip, but you'd marked it." };
    if (!m.off) show(bring, row); else if (own) removed.push(row);
  }
  const pounds = row => { const i = gear.find(g => "gear:" + g.id === row.id); return i ? (i.details || {}).weightLb : undefined; };
  const mine = bring.filter(b => gear.some(g => "gear:" + g.id === b.id)), water = bring.find(b => b.id === "supply:water");
  return { bring, missing, leave, removed, essentialsLeft: missing.filter(m => m.essential && !m.done && !m.got).length,
    weight: { gearLb: Math.round(mine.reduce((a, b) => a + (pounds(b) || 0) * b.qty, 0) * 10) / 10, noWeight: mine.filter(b => pounds(b) == null).length, waterLb: water ? Math.round(water.qty * Rules.RULES.water.lbPerGallon) : 0 } };
}

/* The trip plan's two lists. "Bring" is what goes in the car. "Buy" is what you still have to get, and ticking it there adds it to "bring".
   With no gear saved, there's no telling what you own, so everything needed goes on "bring" and only supplies go on "buy". */
function split(v, noGear) {
  const supply = r => r.id.startsWith("supply:"), toGet = v.missing.filter(m => !noGear || m.got);
  return {
    bring: [...v.bring.filter(b => !b.buy || b.got || b.done), ...v.missing.filter(m => noGear || m.got || m.done)],
    buy: [...toGet.filter(m => m.essential && !["unrated", "repair"].includes(m.cause)), ...v.bring.filter(b => supply(b) || b.buy)],
    look: toGet.filter(m => m.essential && ["unrated", "repair"].includes(m.cause)),
    nice: toGet.filter(m => !m.essential),
  };
}

return { start, mark, add, find, drop, put, move, write, load, build, view, split };
})();
if (typeof module !== "undefined") module.exports = { ...Gear, Trips };

/* ---------- Screens ---------- */
// They open in Good Dirt's own full-screen page (#sheet) through its sheet() function, and use its esc(), $() and ICON styles.
if (typeof document !== "undefined") (() => {
  const NAMES = { ratingF: "Temperature rating, °F", ratingType: "Kind of rating", rValue: "R-value", capacityGal: "Holds, in gallons", waterproof: "Waterproof?", fuel: "Fuel", weightLb: "Weight, in pounds", size: "Packed size" };
  const WORDS = { comfort: "Comfort", limit: "Limit, or lower limit", extreme: "Survival, or extreme", unsure: "Not sure", propane: "Propane bottle", canister: "Small gas canister", liquid: "Liquid fuel", wood: "Wood", other: "Other", small: "Small", medium: "Medium", large: "Large" };
  const caps = t => t[0].toUpperCase() + t.slice(1), CATEGORY = c => c === "tools/vehicle" ? "Tools and vehicle" : caps(c);
  const items = n => n === 1 ? "1 item" : n + " items";
  let data = Gear.empty(), locked = false, problem = "", query = "", message = "", undo = null, draft = null, picked = false, incoming = null;

  // Some browsers refuse storage outright, so each use has to be able to fail on its own
  const disk = { getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) };
  const body = html => `<div class="s-body">${html}</div>`;
  const head = (title, sub, close) => `<header class="s-head">${close}<h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</header>`;
  const status = () => `<div class="bp-say" role="status">${message ? `<p>${esc(message)}</p>${undo ? '<button data-bp="undo">Undo</button>' : ""}` : ""}</div>`;
  const show = (html, focus) => { sheet(html, "bp"); if (focus) { const e = $(focus, $("#sheet")); if (e) e.focus({ preventScroll: true }); } };
  // Every change goes through here, so a phone that can't save never looks as if it did
  function commit(next) {
    if (locked) { message = problem; undo = null; return false; }
    if (!Gear.write(disk, next)) { message = "This phone wouldn't save that. It may be out of room."; undo = null; return false; }
    data = next; return true;
  }
  /* What to bring and what to buy. index.html puts these inside the trip plan and redraws the page through its own render(). */
  let lists = { trips: [] }, listsLocked = false, trip = null, now = null, openRow = "", say = "", loaded = false;
  function loadAll() { refresh(); const r = Trips.load(disk); lists = r.data; listsLocked = !!r.locked; say = r.problem || (locked ? problem : ""); loaded = true; }
  // The dates, dog and campfire come from Good Dirt. People and the vehicle carry over from your last list.
  function current(camp) {
    const had = Trips.find(lists, camp, S.start), last = lists.trips[lists.trips.length - 1], fresh = Trips.start({ camp, start: S.start, nights: S.nights });
    return { ...(had || { ...fresh, people: last ? last.people : 1, type: last ? last.type : "car" }), nights: S.nights, dog: S.dog, fire: S.fire };
  }
  function lookUp(camp) {
    if (!loaded) loadAll();
    trip = current(camp);
    const list = Backpack.plan(Trips.build({ weather, rule, ruleOK, snowNear, addDays, yearlyBan }, { data: DATA, fc: FC, today: TODAY }, trip), data.gear, data.settings), v = Trips.view(list, trip, data.gear);
    return now = { list, v, ...Trips.split(v, !data.gear.length) };
  }
  function saveList(next) {
    const all = Trips.put(lists, next);
    if (listsLocked || !Trips.write(disk, all)) { say = "This phone wouldn't save that, so nothing was changed."; return; }
    lists = all; trip = next; say = "";
  }
  const amount = r => r.id === "supply:food" ? "" : r.unit ? `${r.qty} ${r.qty === 1 ? r.unit.replace(/s$/, "") : r.unit}` : r.qty > 1 ? `${r.qty}` : "";
  // The rules count food in person-days, which nobody shops in
  const nameOf = r => r.id === "supply:food" ? `${r.name}, ${plural(trip.nights + 1, "day", "days")}${trip.people > 1 ? ` for ${trip.people} people` : ""}` : r.name;
  const official = n => `${n.link ? `<a href="${esc(n.link)}" target="_blank" rel="noopener">Official page</a>` : ""}${n.checked ? ` Checked ${nice(n.checked, true)}.` : ""}`;
  const rowHTML = (r, where) => {
    const key = where + r.id, open = openRow === key, name = esc(nameOf(r)), qty = amount(r), buying = where !== "bring", on = buying ? r.got || r.done : r.done, need = r.id.startsWith("need:"), D = `data-id="${esc(r.id)}"`;
    const own = !need || r.cause !== "none" ? "" : `<button data-bp="own" data-kind="${esc(r.kind)}">I own one</button>`, fix = r.ownId ? `<button data-bp="edit" data-id="${esc(r.ownId)}">Change my gear</button>` : "";
    return `<li class="bp-row ${on ? "done" : ""}"><button class="tick" role="checkbox" aria-checked="${on}" aria-label="${name}" data-bp="${buying ? "got" : "packed"}" ${D}>${TICK}</button>
      <div><button class="bp-open" data-bp="row" data-key="${esc(key)}" aria-expanded="${open}"><b>${name}${qty ? ` <i>${qty}</i>` : ""}</b><span>${esc(r.reason)}</span></button>${r.warn ? `<p class="bp-warn">${esc(r.warn)}</p>` : ""}
      ${open ? `<div class="bp-edit">${r.math && r.id !== "supply:food" ? `<p>${esc(r.math)}</p>` : ""}${r.suggested ? `<p>Your amount. Suggested: ${r.suggested}.</p>` : ""}${r.link ? `<p>${official(r)}</p>` : ""}<div>${r.id === "supply:food" ? "" : `<div class="step" role="group" aria-label="How many"><button data-bp="fewer" ${D} aria-label="Fewer" ${r.qty < 2 ? "disabled" : ""}>−</button><output>${r.qty}</output><button data-bp="moreof" ${D} aria-label="More">+</button></div>`}${own}${fix}<button data-bp="off" ${D}>${need ? "Not needed" : "Take off"}</button></div></div>` : ""}</div></li>`;
  };
  const rows = (L, where) => L.length ? `<ul class="bp-rows">${L.map(r => rowHTML(r, where)).join("")}</ul>` : "";
  const adder = (where, words) => `<div class="bp-add"><label for="own-${where}">${words}</label><div><input id="own-${where}" type="text" maxlength="100" autocomplete="off" enterkeyhint="done"><button data-bp="addown" data-where="${where}">Add</button></div></div>`;
  const seg = (k, cur, all) => `<div class="seg" role="group">${all.map(([x, label]) => `<button data-bp="set" data-key="${k}" data-value="${x}" aria-pressed="${cur === x}">${label}</button>`).join("")}</div>`;
  const told = () => say ? `<p class="note" role="status">${esc(say)}</p>` : "";
  const empty = () => data.gear.length ? "" : `<div class="panel"><p>${esc("Check off what you own once. After that, this list picks from your gear and shows what's missing.")}</p><button class="line" data-bp="quick">Check off my gear</button></div>`;
  globalThis.Pack = {
    home: homeHTML, open() { query = ""; message = ""; undo = null; problem = ""; loadAll(); },
    // How much is left, for the plan's headings
    counts(camp) { const n = lookUp(camp); return { bring: n.bring.length, packed: n.bring.filter(r => r.done).length, buy: [...n.buy, ...n.look].filter(r => !r.got && !r.done).length }; },
    notes: () => now.list.notes,
    // The lists in plain words, for the paper copy. Supplies are on both lists here, so they're left off "get". Call counts() first.
    paper() {
      const row = r => ({ name: nameOf(r), amount: amount(r), done: !!r.done }), on = new Set(now.bring.map(r => r.id)), open = L => L.filter(r => !on.has(r.id) && !r.got && !r.done).map(row);
      return { who: `For ${plural(trip.people, "person", "people")}, ${trip.dog ? "with a dog" : "no dog"}, by ${trip.type}.`, bring: now.bring.map(row), get: open(now.buy), look: open(now.look), nice: open(now.nice) };
    },
    bring() {
      const { list, v } = now, w = v.weight, who = `${plural(trip.people, "person", "people")}, ${trip.dog ? "with a dog" : "no dog"}, by ${trip.type}`;
      return `${told()}${empty()}<details class="bp-who"><summary><span>For ${who}</span><u>Change</u></summary>
        <div class="row"><b>People</b><div class="step"><button data-bp="people" data-value="-1" aria-label="One person fewer" ${trip.people < 2 ? "disabled" : ""}>−</button><output>${trip.people}</output><button data-bp="people" data-value="1" aria-label="One more person">+</button></div></div>
        <b>Going by</b>${seg("type", trip.type, [["car", "Car"], ["motorcycle", "Motorcycle"]])}
        <label class="bp-f">How you sleep<select data-pack="sleeper">${[["unsure", "Not sure"], ["cold", "Cold"], ["average", "Average"], ["warm", "Warm"]].map(([x, l]) => `<option value="${x}"${(data.settings.sleeper || "unsure") === x ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        ${trip.dog ? `<label class="bp-f">Dog's weight, in pounds<input data-pack="dogWeightLb" type="number" inputmode="decimal" min="1" max="250" value="${esc(data.settings.dogWeightLb ?? "")}" placeholder="60 if left blank" autocomplete="off"></label>` : ""}
        ${["dog", "fire"].map(k => `<button class="sw" data-psw="${k}" role="switch" aria-checked="${!!trip[k]}"><span>${k === "dog" ? "Bringing the dog" : "I want a campfire"}</span><i></i></button>`).join("")}<p class="small">All of this stays on your phone.</p></details>
        ${list.weather.sure && !list.weather.padded ? "" : `<p class="small">${esc(list.weather.label)}</p>`}
        ${rows(now.bring, "bring")}${adder("bring", "Bring something else")}
        ${v.leave.length ? `<details class="bp-left"><summary><span>${plural(v.leave.length, "thing", "things")} staying home</span></summary><ul class="bp-rows">${v.leave.map(l => `<li class="bp-row left"><div><b>${esc(l.name)}</b><p>${esc(l.reason)}</p></div><button data-bp="on" data-id="${esc(l.id)}" aria-label="Bring ${esc(l.name)} anyway">Bring</button></li>`).join("")}</ul></details>` : ""}
        ${v.removed.length ? `<details class="bp-left"><summary><span>${plural(v.removed.length, "thing", "things")} you took off</span></summary><ul class="bp-rows">${v.removed.map(l => `<li class="bp-row left"><div><b>${esc(nameOf(l))}</b></div><button data-bp="unoff" data-id="${esc(l.id)}" aria-label="Put ${esc(l.name)} back">Put back</button></li>`).join("")}</ul></details>` : ""}
        ${w.gearLb || w.waterLb ? `<p class="small">${w.gearLb ? `Gear with a weight entered adds up to ${w.gearLb} pounds. ` : ""}${w.waterLb ? `Water weighs about ${w.waterLb} pounds.` : ""}</p>` : ""}`;
    },
    buy() {
      const n = now;
      return `${told()}<p class="small">Tick what you've bought or already have at home.${data.gear.length ? " Missing gear you tick joins the bring list." : ""}</p>${rows(n.buy, "buy")}
        ${n.look.length ? `<h3>Look at yours first</h3>${rows(n.look, "buy")}` : ""}${n.nice.length ? `<h3>Nice to have</h3>${rows(n.nice, "buy")}` : ""}${adder("buy", "Buy something else")}`;
    },
    // Camps with a packing list someone has worked on for that arrival day
    started(day) { if (!loaded) loadAll(); return lists.trips.filter(t => t.start === day && Object.keys(t.marks).length).map(t => t.camp); },
    // New arrival day: that camp's list comes along
    move(camp, from, to) { if (!loaded) loadAll(); if (listsLocked) return; const next = Trips.move(lists, from, to, camp); if (Trips.write(disk, next)) lists = next; },
  };
  const findRow = b => [...now.v.bring, ...now.v.missing, ...now.v.leave, ...now.v.removed].find(x => x.id === b.dataset.id);
  const change = (b, edit) => { const r = findRow(b); if (r) saveList(Trips.mark(trip, r, edit(r))); render(); };
  function addOwn(where) { const e = $("#own-" + where), next = Trips.add(trip, e.value, where === "buy"); if (next !== trip) { saveList(next); if (!say) e.value = ""; } render(); }
  // Sleep and the dog's weight belong to you, not to one list, so they're saved with your gear
  function setting(k, v) {
    const settings = { ...data.settings }, lb = parseFloat(v);
    if (k === "sleeper") settings.sleeper = v; else if (lb >= 1 && lb <= 250) settings.dogWeightLb = lb; else delete settings.dogWeightLb;
    say = commit({ ...data, settings }) ? "" : message; message = ""; render();
  }

  function refresh() { const r = Gear.load(disk); data = r.data; locked = !!r.locked; if (r.problem) problem = r.problem; }

  const about = i => { const d = i.details, out = [];
    if (i.qty > 1) out.push(i.qty + " of these");
    if (d.ratingF != null) out.push(d.ratingF + "°F" + (d.ratingType && d.ratingType !== "unsure" ? " " + { comfort: "comfort", limit: "limit", extreme: "survival" }[d.ratingType] : ""));
    if (d.rValue != null) out.push("R " + d.rValue);
    if (d.capacityGal != null) out.push(d.capacityGal + (d.capacityGal === 1 ? " gallon" : " gallons"));
    if (d.waterproof != null) out.push(d.waterproof ? "waterproof" : "not waterproof");
    if (d.fuel) out.push(WORDS[d.fuel].toLowerCase());
    if (i.always) out.push("always bring");
    return caps(out.join(", ") || " ").trim(); };
  function listHTML() {
    const found = Gear.search(data.gear, query);
    if (!data.gear.length) return `<p class="bp-none">Nothing here yet. The quick checklist is the fastest way to start.</p>`;
    if (!found.length) return `<p class="bp-none">No gear matches “${esc(query)}”.</p>`;
    return Gear.grouped(found).map(g => `<h3>${CATEGORY(g.category)}</h3><ul class="bp-list">${g.items.map(i => `<li><button data-bp="edit" data-id="${esc(i.id)}"><b>${esc(i.name)}</b>${about(i) ? `<span>${esc(about(i))}</span>` : ""}${i.condition === "repair" ? '<span class="bp-fix">Needs repair</span>' : ""}</button></li>`).join("")}</ul>`).join("");
  }
  const day = t => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  // The Gear tab. index.html puts this on the page and redraws it through render().
  function homeHTML(extra) {
    if (!loaded) loadAll();
    const n = data.gear.length, last = data.backup && data.backup.at;
    return `<p>${n ? items(n) + (!last ? ", not backed up" : Gear.needsBackup(data) ? ", changed since backup" : "") : ""}</p>${extra}${problem ? `<p class="bp-problem" role="alert">${esc(problem)}</p>` : ""}${status()}
      <div class="bp-two"><button class="m" data-bp="add">Add an item</button><button data-bp="quick">Quick checklist</button></div>
      ${n ? `<label class="bp-f">Search<input type="search" id="bp-q" value="${esc(query)}" autocomplete="off" enterkeyhint="search"></label>` : ""}
      <div id="bp-list">${listHTML()}</div>
      <section class="bp-back"><h3>Backup</h3><p>Your gear is saved only on this phone. Deleting the app deletes it.</p>
      <p><b>${!n ? "" : !last ? "Not backed up yet." : Gear.needsBackup(data) ? `Changed since your backup on ${day(last)}.` : `Backed up on ${day(last)}.`}</b></p>
      <div class="bp-two">${n ? `<button class="${Gear.needsBackup(data) ? "m" : ""}" data-bp="export">Save a backup</button>` : ""}<label class="bp-file">Bring in a backup<input type="file" id="bp-file" accept=".json,.txt,application/json,text/plain"></label></div>
      <details><summary>Use copy and paste instead</summary>${n ? '<button data-bp="copy">Copy my backup</button>' : ""}<label class="bp-f">Paste a backup here<textarea id="bp-paste" rows="3"></textarea></label><button data-bp="paste">Read it</button></details>
      ${Gear.previous(disk) ? '<button class="bp-link" data-bp="previous">Put back the gear I had before the last import</button>' : ""}</section>`;
  }
  // The other gear screens are full-screen pages on top. Closing one shows what was underneath: the Gear tab or the trip plan.
  const leave = () => { if (view !== "gear") message = ""; if ($("#sheet").open) shut($("#sheet")); else render(); };

  /* Adding and editing */
  const select = (id, value, options, blank) => `<select id="${id}">${blank == null ? "" : `<option value="">${blank}</option>`}${options.map(([v, t]) => `<option value="${esc(v)}" ${String(value) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  const field = (id, name, control) => `<label class="bp-f" for="${id}">${name}${control}</label>`;
  function detailHTML() {
    const d = draft.details, num = (k, step, mode) => field("bp-" + k, NAMES[k], `<input id="bp-${k}" type="${mode === "text" ? "text" : "number"}" inputmode="${mode === "text" ? "text" : "decimal"}" step="${step}" value="${esc(d[k] ?? "")}" autocomplete="off">`);
    const pick = k => field("bp-" + k, NAMES[k], select("bp-" + k, d[k], Gear.CHOICES[k].map(v => [v, WORDS[v]]), "Not entered"));
    const one = { ratingF: () => num("ratingF", 1, "text"), ratingType: () => pick("ratingType") + '<p class="bp-hint">Check the tag or the maker\'s website. If it shows two numbers, enter the comfort one.</p>', rValue: () => num("rValue", .1), capacityGal: () => num("capacityGal", .1), fuel: () => pick("fuel"),
      waterproof: () => field("bp-waterproof", NAMES.waterproof, select("bp-waterproof", d.waterproof === true ? "yes" : d.waterproof === false ? "no" : d.waterproof, [["yes", "Yes"], ["no", "No"]], "Not entered")) };
    return Gear.fieldsFor(draft).map(k => one[k]()).join("") + num("weightLb", .1) + pick("size");
  }
  const kinds = () => [...Backpack.KINDS].sort((a, b) => (b.category === draft.category) - (a.category === draft.category) || a.label.localeCompare(b.label)).map(k => [k.id, k.label]);
  const kindHint = () => { const k = Backpack.kindOf(draft); return k ? "" : "Backpack can't tell what this is, so it won't count for a trip unless you choose it here or turn on Always bring."; };
  function form(focus) {
    const old = data.gear.some(i => i.id === draft.id), more = old || draft.openMore;
    show(head(old ? "Edit item" : "Add an item", "", '<button class="close" data-bp="cancel">Cancel</button>') + body(`${status()}
      ${field("bp-name", "Name", `<input id="bp-name" type="text" value="${esc(draft.name)}" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" maxlength="100">`)}
      ${field("bp-category", "Category", select("bp-category", draft.category, Gear.CATEGORIES.map(c => [c, CATEGORY(c)]), "Choose one"))}
      <details id="bp-more" ${more ? "open" : ""}><summary>More details (optional)</summary>
      ${field("bp-kind", "What it is", select("bp-kind", draft.kind || "", kinds(), Backpack.kindOf({ ...draft, kind: null }) ? "From the name: " + Gear.labelOf(Backpack.kindOf({ ...draft, kind: null })) : "Not chosen"))}<p class="bp-hint" id="bp-kindhint">${kindHint()}</p>
      <div id="bp-details">${detailHTML()}</div>
      <div class="bp-f">How many<div class="step"><button data-bp="less" aria-label="One fewer">−</button><output id="bp-qty">${draft.qty}</output><button data-bp="morex" aria-label="One more">+</button></div></div>
      <div class="bp-f">Condition<div class="seg"><button data-bp="ready" aria-pressed="${draft.condition !== "repair"}">Ready</button><button data-bp="repair" aria-pressed="${draft.condition === "repair"}">Needs repair</button></div></div>
      <div class="bp-f">Always bring<div class="seg"><button data-bp="always-no" aria-pressed="${!draft.always}">No</button><button data-bp="always-yes" aria-pressed="${!!draft.always}">Yes</button></div></div>
      ${field("bp-notes", "Notes", `<textarea id="bp-notes" rows="3" maxlength="1000">${esc(draft.notes || "")}</textarea>`)}</details>
      <div class="bp-do"><button class="m" data-bp="save">Save</button>${old ? '<button data-bp="delete">Delete</button>' : '<button data-bp="save-more">Save and add another</button>'}</div>`), focus);
    message = "";
  }
  // Copies what's on the form into the draft, so redrawing part of it never loses typing
  function read() {
    const v = id => { const e = $("#bp-" + id); return e ? e.value : undefined; };
    draft.name = v("name"); draft.category = v("category"); draft.kind = v("kind") || undefined; draft.notes = v("notes");
    for (const k of Object.keys(NAMES)) if (v(k) !== undefined) draft.details[k] = k === "ratingF" ? v(k).replace(/[−–]/g, "-").replace(/[°f\s]/gi, "") : v(k);
    draft.openMore = $("#bp-more").open;
  }
  // The details that fit can change with the name, category or kind
  function reshape() {
    const was = $("#bp-details").dataset.for ?? "", now = Gear.fieldsFor(draft).join();
    if (was !== now) { $("#bp-details").innerHTML = detailHTML(); $("#bp-details").dataset.for = now; }
    $("#bp-kindhint").textContent = kindHint();
  }
  const numberProblem = () => { const d = draft.details; for (const k of [...Gear.fieldsFor(draft), "weightLb"]) { const e = $("#bp-" + k); if (e && e.matches("input") && (e.validity.badInput || (d[k] !== "" && d[k] != null && !(k in (Gear.save(Gear.empty(), { ...draft, name: draft.name || "x", category: draft.category || "other" }).item || { details: {} }).details)))) return [k, `Check “${NAMES[k]}”. That number doesn't look right.`]; } return null; };
  function submit(another) {
    read();
    const wrong = numberProblem();
    if (wrong) { draft.openMore = true; message = wrong[1]; undo = null; return form("#bp-" + wrong[0]); }
    const r = Gear.save(data, draft);
    if (r.problem) { message = r.problem; undo = null; return form(/name/.test(r.problem) ? "#bp-name" : "#bp-category"); }
    if (!commit(r.data)) return form();
    message = `${r.item.name} saved.`; undo = null;
    if (another) start(); else { draft = null; leave(); }
  }
  function start(item) { draft = item ? { ...item, details: { ...item.details } } : { name: "", category: "", qty: 1, condition: "ready", always: false, details: {} }; picked = !!item; form(item ? null : "#bp-name"); $("#bp-details").dataset.for = Gear.fieldsFor(draft).join(); }

  /* Quick checklist */
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.700 4.700L19 7" fill="none" stroke="currentColor" stroke-width="3.400"/></svg>';
  function quick() {
    const have = Gear.owned(data);
    show(head("Quick checklist", "Tap what you own.", '<button class="close" data-bp="home">Done</button>') + body(`${status()}${Gear.CATEGORIES.map(c => { const list = Backpack.KINDS.filter(k => k.category === c); return list.length ? `<h3>${CATEGORY(c)}</h3>${list.map(k => `<button class="bp-tick ${have.has(k.id) ? "done" : ""}" role="checkbox" aria-checked="${have.has(k.id)}" data-bp="tick" data-kind="${k.id}"><span class="tick">${TICK}</span>${k.label}</button>`).join("")}` : ""; }).join("")}<p class="bp-hint">Add ratings, sizes and notes later from My Gear. A sleeping bag's rating matters most.</p><div class="bp-do"><button class="m" data-bp="home">Done</button></div>`));
    message = "";
  }
  function tick(b) {
    const r = Gear.toggleQuick(data, b.dataset.kind);
    message = ""; undo = null;
    if (r.problem) message = r.problem; else commit(r.data);
    const on = Gear.owned(data).has(b.dataset.kind);
    b.classList.toggle("done", on); b.setAttribute("aria-checked", on);
    const old = b.nextElementSibling; if (old && old.classList.contains("bp-note")) old.remove();
    if (message) b.insertAdjacentHTML("afterend", `<p class="bp-note" role="status">${esc(message)}</p>`);
    message = "";
  }

  /* Backup */
  const backup = () => Gear.backupText(data, Date.now());
  const backedUp = () => { if (commit(Gear.markBackedUp(data, Date.now()))) message = "Backup saved. Keep it somewhere other than this phone, such as iCloud Drive."; undo = null; leave(); };
  async function exportFile() {
    const d = new Date(), name = `good-dirt-gear-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, text = backup();
    for (const [ext, type] of [["json", "application/json"], ["txt", "text/plain"]]) {
      const f = new File([text], `${name}.${ext}`, { type });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f] }); return backedUp(); }
        catch (e) { if (e.name === "AbortError") return; break; } // closed without saving
      }
    }
    if ($("#embedded")) { message = "This preview can't save files. Use copy and paste below instead."; undo = null; return leave(); }
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.href = url; a.download = name + ".json"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); backedUp();
  }
  async function copy(b) { try { await navigator.clipboard.writeText(backup()); b.textContent = "Copied. Paste it into Notes to keep it."; } catch { $("#bp-paste").value = backup(); $("#bp-paste").select(); b.textContent = "Copy the text below"; } }
  function review(text) {
    const r = Gear.readBackup(text); undo = null;
    if (r.problem) { message = r.problem; return leave(); }
    incoming = r.data; const m = Gear.merge(data, r.data), n = r.data.gear.length;
    if (!data.gear.length) { undo = null; return bring(r.data, `${items(n)} brought in.`); }
    show(head("Bring in a backup", `${items(n)}${r.savedAt ? ", saved " + day(r.savedAt) : ""}`, '<button class="close" data-bp="home">Cancel</button>') + body(`<ul class="bp-names">${r.data.gear.slice(0, 12).map(i => `<li>${esc(i.name)}</li>`).join("")}${n > 12 ? `<li>and ${n - 12} more</li>` : ""}</ul>
      <div class="bp-pick"><button class="m" data-bp="merge">Add to my gear<small>${m.added ? `Adds ${items(m.added)}.` : "You already have all of it."} Keeps everything you have now.</small></button><button data-bp="replace">Replace my gear<small>Swaps your ${items(data.gear.length)} for these ${n}. You can put your old gear back afterward.</small></button></div>`));
  }
  function bring(next, done) { message = !locked && Gear.replaceAll(disk, next) ? done : locked ? problem : "This phone wouldn't save that, so nothing was changed."; incoming = null; undo = null; const keep = problem; refresh(); problem = locked ? keep : ""; leave(); }

  const act = {
    packed(b) { change(b, r => ({ done: r.done ? 0 : r.qty })); }, got(b) { change(b, r => r.got || r.done ? { got: false, done: 0 } : { got: true }); },
    row(b) { openRow = openRow === b.dataset.key ? "" : b.dataset.key; render(); },
    fewer(b) { change(b, r => ({ qty: Math.max(1, r.qty - 1) })); }, moreof(b) { change(b, r => ({ qty: r.qty + 1 })); },
    off(b) { openRow = ""; change(b, () => ({ off: true, done: 0, got: false })); }, unoff(b) { change(b, () => ({ off: false })); }, on(b) { change(b, () => ({ on: true, off: false })); },
    own(b) { const r = Gear.toggleQuick(data, b.dataset.kind); openRow = ""; say = r.data !== data && commit(r.data) ? "" : r.problem || message; message = ""; render(); },
    people(b) { saveList({ ...trip, people: Math.min(20, Math.max(1, trip.people + +b.dataset.value)) }); render(); },
    set(b) { saveList({ ...trip, [b.dataset.key]: b.dataset.value }); render(); },
    addown(b) { addOwn(b.dataset.where); },
    home() { leave(); }, cancel() { draft = null; leave(); }, quick() { message = ""; undo = null; quick(); },
    add() { message = ""; undo = null; start(); },
    edit(b) { const i = data.gear.find(x => x.id === b.dataset.id); if (i) { message = ""; undo = null; start(i); } },
    save() { submit(false); }, "save-more"() { submit(true); },
    delete() { const r = Gear.remove(data, draft.id); if (commit(r.data)) { undo = r.undo; message = `${r.undo.item.name} deleted.`; } draft = null; leave(); },
    undo() { const u = undo; undo = null; if (u && commit(Gear.putBack(data, u))) message = `${u.item.name} is back.`; leave(); },
    less() { draft.qty = Math.max(1, draft.qty - 1); $("#bp-qty").textContent = draft.qty; }, morex() { draft.qty = Math.min(99, draft.qty + 1); $("#bp-qty").textContent = draft.qty; },
    ready(b) { draft.condition = "ready"; press(b); }, repair(b) { draft.condition = "repair"; press(b); },
    "always-no"(b) { draft.always = false; press(b); }, "always-yes"(b) { draft.always = true; press(b); },
    tick, export: exportFile, copy, paste() { review($("#bp-paste").value); },
    merge() { const m = Gear.merge(data, incoming); bring(m.data, `${items(m.added)} added.${m.skipped ? ` ${items(m.skipped)} you already had.` : ""}`); },
    replace() { bring(incoming, `Replaced with ${items(incoming.gear.length)}.`); },
    previous() { const ok = !locked && Gear.restorePrevious(disk); refresh(); message = ok ? "Your earlier gear is back." : "This phone wouldn't save that, so nothing was changed."; undo = null; leave(); },
  };
  const press = b => b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
  document.addEventListener("click", e => { const b = e.target.closest("[data-bp]"); if (b && act[b.dataset.bp]) act[b.dataset.bp](b); });
  document.addEventListener("input", e => {
    if (e.target.id === "bp-q") { query = e.target.value; $("#bp-list").innerHTML = listHTML(); }
    else if (e.target.id === "bp-name") {
      read();
      // Fill in the category from the name, until one is chosen by hand
      if (!picked) { const k = Backpack.KINDS.find(x => x.id === Backpack.kindOf({ name: draft.name })); draft.category = k ? k.category : ""; $("#bp-category").value = draft.category; }
      reshape();
    }
  });
  document.addEventListener("change", async e => {
    if (e.target.dataset.pack) setting(e.target.dataset.pack, e.target.value);
    else if (e.target.id === "bp-category" || e.target.id === "bp-kind") {
      read();
      if (e.target.id === "bp-category") picked = !!e.target.value;
      else if (draft.kind && !picked) { draft.category = Backpack.KINDS.find(k => k.id === draft.kind).category; $("#bp-category").value = draft.category; }
      reshape();
    } else if (e.target.id === "bp-file") { const f = e.target.files[0]; if (!f) return; let t = ""; if (f.size < 5e6) try { t = await f.text(); } catch { /* read as empty, which is refused below */ } review(t); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "bp-name") { e.preventDefault(); submit(false); } else if (e.key === "Enter" && /^own-/.test(e.target.id)) { e.preventDefault(); addOwn(e.target.id.slice(4)); } });
})();
