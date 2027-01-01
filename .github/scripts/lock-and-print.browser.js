// Runs the real app in a phone-sized browser and goes through the lock in and print spec line by line (docs/lock-and-print-spec.md).
// Not part of the automatic checks, because it needs a browser. Run with:
//   NODE_PATH=/opt/node-tools/node_modules node .github/scripts/lock-and-print.browser.js [folder for pictures]
// The trips and the forecast are made up.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const DIR = path.join(__dirname, "../.."), OUT = process.argv[2], TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };
const NOW = "2026-12-31T10:00:00-08:00", START = "2027-01-08";
const site = { edit: d => d }; // a check can change places.json as the phone sees it
const server = http.createServer((q, r) => {
  const f = path.join(DIR, q.url.split("?")[0].replace(/\/$/, "/index.html")); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "text/plain" });
  if (!f.endsWith("places.json")) return r.end(fs.readFileSync(f));
  const d = JSON.parse(fs.readFileSync(f)); d.checkedOn = "2026-12-31"; r.end(JSON.stringify(site.edit(d)));
});
let ok = 0, bad = 0;
const check = (line, what, pass, got) => { pass ? ok++ : bad++; console.log(`${pass ? "ok  " : "FAIL"} line ${line}: ${what}${pass ? "" : "  got " + JSON.stringify(got)}`); };
const filters = { nights: 2, drive: 240, low: 20, high: 100, gust: 45, rain: 80, away: 0, fee: "both", book: "any", road: "moderate", dog: true, fire: false };
const planFor = (id, extra = {}) => ({ id, s: { ...filters, start: START }, ...extra });
const wet = { now: 10, snow: 0 };
async function prepare(c) {
  await c.route("**/api.open-meteo.com/**", r => { const n = new URL(r.request().url()).searchParams.get("latitude").split(",").length, t0 = Date.parse("2026-12-24T12:00:00Z"), time = Array.from({ length: 23 }, (_, i) => new Date(t0 + i * 864e5).toISOString().slice(0, 10)), all = v => time.map(() => v);
    r.fulfill({ json: Array.from({ length: n }, () => ({ daily: { time, temperature_2m_max: all(66), temperature_2m_min: all(41), wind_gusts_10m_max: all(18), precipitation_probability_max: all(wet.now), precipitation_sum: all(0), snowfall_sum: all(wet.snow), uv_index_max: all(4), cloud_cover_mean: all(20), wind_speed_10m_max: all(9) } })) }); });
}
let browser, url;
async function phone(store = {}, { w = 390, reduced = false, now = NOW } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block", timezoneId: "America/Los_Angeles", reducedMotion: reduced ? "reduce" : "no-preference" });
  await prepare(c); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => check("-", "no errors on the page", false, String(e)));
  await p.clock.setFixedTime(new Date(now)); await p.goto(url);
  await p.evaluate(x => { for (const k in x) localStorage.setItem(k, JSON.stringify(x[k])); }, { setup: { from: "San Diego", car: "awd", dog: true }, usual: filters, ...store });
  await p.reload(); await p.waitForFunction(() => typeof FC !== "undefined" && FC && !loading);
  const X = { p, c, tap: q => p.locator(q).first().tap(), calm: () => p.waitForTimeout(500), saved: () => p.evaluate(() => JSON.parse(localStorage.getItem("plan"))), text: q => p.locator(q).first().innerText().catch(() => ""), has: q => p.locator(q).count().then(n => n > 0),
    label: () => p.locator('#bar [data-nav="plan"]').getAttribute("aria-label"), pad: () => p.locator("#bar .pad").getAttribute("class"), nav: k => X.tap(`#bar [data-nav="${k}"]`),
    shot: n => OUT && p.waitForTimeout(450).then(() => p.screenshot({ path: path.join(OUT, n + ".png") })), part: async k => { if (!await p.locator(`[data-part="${k}"]`).evaluate(e => e.open)) await X.tap(`[data-part="${k}"]>summary`); await p.waitForTimeout(60); },
    lock: async () => { await X.tap('[data-a="lock"]'); await X.calm(); }, close: () => c.close() };
  return X;
}
const luminance = s => { const [r, g, b] = s.match(/\d+/g).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };

const sheet = x => x.p.evaluate(() => { window.shared = []; navigator.canShare = () => true; navigator.share = async d => { const f = d.files[0]; window.shared.push({ name: f.name, type: f.type, live: navigator.userActivation.isActive, data: [...new Uint8Array(await f.arrayBuffer())] }); }; });
const take = async (x, n) => { await x.tap('[data-a="print"]'); await x.p.waitForTimeout(80); const f = await x.p.evaluate(() => window.shared.at(-1)); const at = path.join(OUT || os.tmpdir(), n + ".pdf"); fs.writeFileSync(at, Buffer.from(f.data)); const run = (c, ...a) => require("child_process").execFileSync(c, a).toString(); return { ...f, at, info: run("pdfinfo", at), text: [1, 2].map(i => run("pdftotext", "-layout", "-f", i, "-l", i, at, "-")) }; };
const again = x => x.p.reload().then(() => x.p.waitForFunction(() => FC && !loading)).then(() => x.p.waitForTimeout(100));

// The parts don't depend on each other. PART=survive runs one, so they can run side by side: see the names below.
const parts = { async looks() {
  for (const w of [390, 320]) {
    const x = await phone({ plan: planFor("blair-valley") }, { w });
    check(1, `the Plan tab has “Lock in this trip” (${w} wide)`, await x.text('[data-a="lock"]') === "Lock in this trip"); await x.p.locator('[data-a="lock"]').scrollIntoViewIfNeeded(); await x.shot(`1-button-${w}`);
    const before = await x.p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color]);
    check(7, "not locked: an open padlock", await x.pad() === "pad open"); check(10, "VoiceOver reads “Plan, not locked”", await x.label() === "Plan, not locked", await x.label());
    await x.lock();
    const after = await x.p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color, getComputedStyle(document.querySelector("#top")).backgroundColor]);
    check(3, "background and text colors both change", before[0] !== after[0] && before[1] !== after[1], [before, after]); check(3, `contrast is ${contrast(after[0], after[1]).toFixed(1)} to 1, was ${contrast(before[0], before[1]).toFixed(1)}`, contrast(after[0], after[1]) > 15 && contrast(after[0], after[1]) > contrast(before[0], before[1]));
    check(3, "it says “Locked in” with the date", /Locked in\s+on Thu, Dec 31/.test(await x.text(".lockedin")), await x.text(".lockedin")); check(7, "locked: a closed, solid padlock", await x.pad() === "pad shut" && await x.p.locator("#bar .case").evaluate(e => getComputedStyle(e).fill !== "none"));
    check(10, "VoiceOver reads “Plan, locked in”", await x.label() === "Plan, locked in", await x.label()); check(3, "nothing is wider than the screen", await x.p.evaluate(() => document.querySelector("#scroll").scrollWidth <= innerWidth)); await x.shot(`3-locked-${w}`);
    const inside = await x.p.evaluate(() => { const b = document.querySelector("#bar .pad").closest("svg").getBoundingClientRect(); return [...document.querySelectorAll("#bar .bow,#bar .case")].every(e => { const r = e.getBoundingClientRect(); return r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom; }); });
    check(7, "the padlock stays inside its symbol's box, so an iPhone can't cut it off", inside); await x.close();
  }
}, async rules() {
  let x = await phone({ plan: planFor("jumbo-rocks") });
  check(2, "a required reservation that isn't ticked: the button is off", await x.p.locator('[data-a="lock"]').isDisabled()); check(2, "and the app says why", /You need a reservation here.*Book a site/.test(await x.text("#lockwhy")), await x.text("#lockwhy"));
  await x.p.locator('[data-a="lock"]').scrollIntoViewIfNeeded(); await x.shot("2-blocked"); await x.tap('[data-tick="spot"]'); check(2, "ticking “Book a site” turns it on", await x.p.locator('[data-a="lock"]').isEnabled());
  await x.lock(); check(2, "and then it locks", !!(await x.saved()).lock); await x.tap('[data-tick="spot"]');
  check(17, "unticking “Book a site” doesn't unlock it, and the plan says so", !!(await x.saved()).lock && /You need a reservation/.test(await x.text(".note")), await x.text(".note")); await x.close();
  x = await phone({ plan: planFor("arroyo-salado") }); check(2, "“Call before you go” doesn't block", /Call before you go/.test(await x.text(".state")) && await x.p.locator('[data-a="lock"]').isEnabled()); await x.close();
  x = await phone({ plan: { id: "blair-valley", s: { ...filters, start: START, drive: 30 } } }); check(2, "being ruled out by a filter doesn't block", /Ruled out/.test(await x.text(".state")) && await x.p.locator('[data-a="lock"]').isEnabled()); await x.close();

}, async changes() {
  let x = await phone({ plan: planFor("blair-valley") }); await x.lock(); const at = (await x.saved()).lock.at; wet.now = 60; site.edit = d => { d.places.find(p => p.id === "blair-valley").phone = "760-555-0100"; return d; };
  await x.p.reload(); await x.p.waitForFunction(() => FC && !loading); await x.p.waitForTimeout(100);
  const note = await x.text(".since"); check(4, "new weather and new place facts leave it locked", (await x.saved()).lock.at === at && await x.has(".lockedin")); check(4, "and it shows what changed in both", /rain is up from 10% to 60%/.test(note) && /Phone: now “760-555-0100”/.test(note), note); await x.shot("4-changed");
  await x.tap('[data-a="seen"]'); check(4, "“OK, got it” clears the note and keeps the lock", !await x.has(".since") && (await x.saved()).lock.at === at); wet.now = 10; site.edit = d => d; await x.close();

  x = await phone({ plan: planFor("blair-valley"), trip: { start: START, view: "plan", at: 0 } }); await x.tap('[data-tick="map"]'); await x.lock();
  const change = async day => { await x.tap('[data-a="redate"]'); check(5, "opening “Change dates” doesn't unlock it yet", await x.pad() === "pad shut"); await x.p.locator(`[data-day="${day}"]`).last().tap(); await x.tap('[data-a="find"]'); await x.tap('[data-a="add"]'); await x.calm(); };
  await change("2027-01-09"); check(5, "new dates unlock it", !(await x.saved()).lock && (await x.saved()).s.start === "2027-01-09" && await x.pad() === "pad open"); check(5, "and the ticks stay", await x.p.locator('[data-tick="map"]').getAttribute("aria-checked") === "true");
  await x.tap('[data-a="unplan"]'); check(19, "Undo after new dates brings back the old ones, locked", (await x.saved()).s.start === START && !!(await x.saved()).lock); check(5, "with the ticks", await x.p.locator('[data-tick="map"]').getAttribute("aria-checked") === "true");
  await x.tap('[data-a="redate"]'); await x.tap('[data-nights="1"]'); await x.tap('[data-a="find"]'); await x.tap('[data-a="add"]'); check(5, "another night unlocks it", !(await x.saved()).lock && (await x.saved()).s.nights === 3);
  await x.lock(); await x.tap('[data-a="unlock"]'); await x.calm(); check(6, "“Unlock this trip” unlocks it", !(await x.saved()).lock && await x.pad() === "pad open" && !await x.p.evaluate(() => document.body.classList.contains("locked"))); check(6, "and the ticks stay", await x.p.locator('[data-tick="map"]').getAttribute("aria-checked") === "true"); await x.close();

}, async reopen() {
  const call = '[data-tick^="call"]', on = (x, q = call) => x.p.locator(q).first().getAttribute("aria-checked"), job = x => x.p.locator(".job", { has: x.p.locator(call) }).first().innerText();
  let x = await phone({ plan: planFor("jumbo-rocks"), todo: { [`jumbo-rocks ${START}`]: ["spot"] } }); await sheet(x); await x.lock(); const at = (await x.saved()).lock.at; await x.tap(call); check(12, "a ticked call is done", await on(x) === "true");
  await again(x); check(12, "and stays done when nothing has changed", await on(x) === "true" && !await x.has(".since"), await x.text(".since"));
  wet.snow = 3; await again(x); const t = await job(x), top = await x.text(".since");
  check(4, "snow in the forecast: still locked, on the same date", (await x.saved()).lock.at === at && await x.has(".lockedin")); check(12, "the call unticks, and shows only the new question, marked new", await on(x) === "false" && /New: is the road clear, and are chains needed\?/.test(t), t); check(12, "earlier answers still show as done", /Already answered:.*open on my dates/s.test(t), t);
  check(4, "the top of the plan says what came up", /snow/i.test(top) && /are chains needed/.test(top), top); await x.p.locator(call).first().evaluate(e => e.scrollIntoView({ block: "center" })); await x.shot("12-new-question"); await x.p.evaluate(() => { document.querySelector("#scroll").scrollTop = 0; }); await x.shot("4-new-question-top");
  await sheet(x); let f = (await take(x, "new-question")).text[0], band = f.split("Leave by")[0]; check(12, "the paper has the new question in the black band, and the answered ones ticked below", /CALL FIRST, NOT DONE YET/.test(band) && /New: is the road clear/.test(band) && !/open on my dates/.test(band) && /open on my dates/.test(f.split("Don't forget")[1]), f);
  await x.tap(call); check(12, "ticking it again answers the new question too", await on(x) === "true" && !/New:/.test(await job(x))); wet.snow = 0; await again(x); wet.snow = 3; await again(x); check(12, "a forecast that goes back and forth doesn't ask twice", await on(x) === "true"); wet.snow = 0; await again(x);
  const edit = async (what, f, want, now = "false") => { await x.p.evaluate(c => document.querySelector(c).getAttribute("aria-checked") === "false" && document.querySelector(c).click(), call); site.edit = d => { f(d.places.find(p => p.id === "jumbo-rocks"), d); return d; }; await again(x); const got = await on(x), j = await job(x); check(12, what, got === now && want.test(j) && !!(await x.saved()).lock, [got, j]); site.edit = d => d; };
  await edit("a changed road type reopens it", p => { p.roadLabel = "moderate"; }, /New: the road: the app now says “Moderate high-clearance/); await edit("so does a changed dog rule", p => { p.dog = { source: "jotrPets", state: "banned", confirms: true, result: "ok", lastCheck: "2026-12-31" }; }, /New: dogs: the app now says “Not allowed at camp”/); await edit("a changed office name doesn't", p => { p.office = "Another office"; }, /./, "true"); await x.close();

  x = await phone({ plan: planFor("dogwood"), todo: { [`dogwood ${START}`]: ["spot"] } }); await x.lock(); wet.snow = 3; await again(x); check(4, "a new reason to call shows at a place that already needed a call", /snow/i.test(await x.text(".since")), await x.text(".since")); await x.close(); wet.snow = 0;
  x = await phone({ plan: planFor("blair-valley"), todo: { [`blair-valley ${START}`]: ["spot", "map"] } }); await x.tap(call); await x.lock(); site.edit = d => { const p = d.places.find(p => p.id === "blair-valley"); p.booking = { source: "abdsp", state: "required", confirms: true, result: "ok", short: "Required", book: "https://example.com", lastCheck: "2026-12-31" }; return d; }; await again(x);
  check(12, "a tick on “Plan where you'll park” doesn't count as a booking once a reservation is required", await on(x, '[data-tick="spot"]') === "false" && /You need a reservation/.test((await x.p.locator(".note").allInnerTexts()).join(" ")) && !!(await x.saved()).lock); site.edit = d => d; await x.close();

}, async notes() {
  // The note beside a tick: old ticks, a second move, and a move back
  const call = '[data-tick^="call"]', on = (x, q) => x.p.locator(q).first().getAttribute("aria-checked"), key = `jumbo-rocks ${START}`;
  let x = await phone({ plan: planFor("jumbo-rocks"), todo: { [key]: ["spot", "call760-367-5500", "map"] }, trip: { start: START, view: "plan", at: 0 } }); check(12, "ticks from the version that's live now still count", await on(x, call) === "true" && await on(x, '[data-tick="spot"]') === "true"); wet.snow = 3; await again(x); check(12, "and a new question still reopens them", await on(x, call) === "false"); wet.snow = 0; await again(x);
  const go = async day => { await x.tap('[data-a="redate"]'); await x.p.locator(`[data-day="${day}"]`).last().tap(); await x.tap('[data-a="find"]'); await x.tap('[data-a="add"]'); await x.calm(); };
  await go("2027-01-11"); await go("2027-01-12"); check(5, "moving twice without answering asks about the newest dates", /Jan 12 to 14\?/.test(await x.text(".booked")), await x.text(".booked")); await x.tap('[data-a="unplan"]'); check(19, "Undo after the second move goes back one step, and still asks", (await x.saved()).s.start === "2027-01-11" && /Jan 11 to 13\?/.test(await x.text(".booked"))); await x.tap('[data-a="booked"]');
  await x.tap(call); check(5, "the call can be ticked for the new dates", await on(x, call) === "true"); await x.tap(call); check(5, "and unticked", await on(x, call) === "false"); await x.tap(call); await x.tap('[data-a="lock"]'); await x.calm(); check(1, "and then it locks", !!(await x.saved()).lock); await again(x); check(20, "with every tick there after reopening", await on(x, call) === "true" && await on(x, '[data-tick="spot"]') === "true" && await on(x, '[data-tick="map"]') === "true"); await x.close();

}, async move() {
  const call = '[data-tick^="call"]', on = (x, q) => x.p.locator(q).first().getAttribute("aria-checked"), ticks = async x => [await on(x, '[data-tick="spot"]'), await on(x, call), await on(x, '[data-tick="map"]')].join();
  const go = async (x, day) => { await x.tap('[data-a="redate"]'); await x.p.locator(`[data-day="${day}"]`).last().tap(); await x.tap('[data-a="find"]'); await x.tap('[data-a="add"]'); await x.calm(); };
  const x = await phone({ plan: planFor("jumbo-rocks"), trip: { start: START, view: "plan", at: 0 } }); for (const q of ['[data-tick="spot"]', call, '[data-tick="map"]']) await x.tap(q); await x.lock(); const at = (await x.saved()).lock.at;
  await go(x, "2027-01-11"); check(5, "new dates: it asks “Is your reservation for Jan 11 to 13?”", /Is your reservation for Jan 11 to 13\?/.test(await x.text(".booked")), await x.text(".booked")); check(5, "until it's answered, “Book a site” and the call aren't ticked, and the rest are", await ticks(x) === "false,false,true", await ticks(x)); check(2, "and it can't be locked in", await x.p.locator('[data-a="lock"]').isDisabled()); await x.shot("5-is-it-booked");
  await again(x); check(5, "the question is still there after closing and reopening", await x.has(".booked")); await x.tap('[data-a="booked"]'); check(5, "“Yes” keeps the tick", await ticks(x) === "true,false,true" && !await x.has(".booked") && await x.p.locator('[data-a="lock"]').isEnabled(), await ticks(x));
  await go(x, "2027-01-12"); await x.tap('[data-a="notbooked"]'); check(5, "“Not yet” clears it, so a required reservation stops the lock", await ticks(x) === "false,false,true" && await x.p.locator('[data-a="lock"]').isDisabled() && /You need a reservation here/.test(await x.text("#lockwhy"))); await x.close();

  const y = await phone({ plan: planFor("jumbo-rocks"), trip: { start: START, view: "plan", at: 0 } }); for (const q of ['[data-tick="spot"]', call, '[data-tick="map"]']) await y.tap(q); await y.lock(); const when = (await y.saved()).lock.at;
  for (const [say, a] of [["before answering", ""], ["after “Yes”", "booked"], ["after “Not yet”", "notbooked"]]) { await go(y, "2027-01-11"); if (a) await y.tap(`[data-a="${a}"]`); await y.tap('[data-a="unplan"]'); check(19, `Undo ${say} brings back the old dates, the lock and every tick`, (await y.saved()).s.start === START && (await y.saved()).lock.at === when && await ticks(y) === "true,true,true" && !await y.has(".booked"), await ticks(y)); }
  await y.tap('[data-a="redate"]'); await y.tap('[data-nights="1"]'); await y.tap('[data-a="find"]'); await y.tap('[data-a="add"]'); check(5, "another night asks too", /Is your reservation for Jan 8 to 11\?/.test(await y.text(".booked")) && await ticks(y) === "false,false,true", await ticks(y)); await y.tap('[data-tick="spot"]'); check(5, "ticking “Book a site” answers it", !await y.has(".booked") && await ticks(y) === "true,false,true"); await y.close();

  const z = await phone({ plan: planFor("blair-valley"), trip: { start: START, view: "plan", at: 0 } }); await z.tap('[data-tick="spot"]'); await go(z, "2027-01-11"); check(5, "a place with nothing to book asks nothing", !await z.has(".booked") && await on(z, '[data-tick="spot"]') === "true"); await z.close();

}, async padlock() {
  let x = await phone(); check(7, "no trip: no padlock", await x.pad() === "pad none" && !await x.p.locator("#bar .pad").isVisible()); check(10, "VoiceOver reads “Plan”", await x.label() === "Plan"); await x.close();
  const moves = async reduced => { const x = await phone({ plan: planFor("blair-valley") }, { reduced }); const see = () => x.p.evaluate(() => new Promise(done => { const s = [], b = document.querySelector("#bar .bow"), t0 = performance.now(); (function f() { s.push(getComputedStyle(b).transform); performance.now() - t0 < 420 ? requestAnimationFrame(f) : done(new Set(s).size); })(); }));
    const go = async a => { await x.p.evaluate(a => document.querySelector(`[data-a="${a}"]`).click(), a); return see(); }; const closing = await go("lock"); await x.calm(); const opening = await go("unlock"); await x.close(); return [closing, opening]; };
  const m = await moves(false), r = await moves(true); check(8, `it animates closing and opening (${m.join(" and ")} steps seen)`, m.every(n => n > 4), m); check(8, "and with reduced motion it only jumps from one state to the other", r.every(n => n <= 2), r);
  x = await phone({ plan: planFor("blair-valley") }); for (let i = 0; i < 3; i++) { await x.nav("gear"); await x.nav("plan"); await x.nav("plan"); } check(9, "tapping the symbol never locks", !(await x.saved()).lock && await x.has('[data-a="lock"]')); await x.lock(); for (let i = 0; i < 3; i++) { await x.nav("gear"); await x.nav("plan"); await x.nav("plan"); } check(9, "and never unlocks", !!(await x.saved()).lock && await x.has(".lockedin")); await x.nav("gear"); check(3, "other screens keep their own colors", !await x.p.evaluate(() => document.body.classList.contains("locked"))); await x.shot("7-locked-from-gear"); await x.close();

}, async edits() {
  let x = await phone({ plan: planFor("blair-valley") }); await x.lock(); const was = JSON.stringify((await x.saved()).lock);
  await x.part("bring"); await x.part("buy"); const count = () => x.p.locator('[data-part="bring"] .tick[aria-checked="true"]').count();
  await x.tap('[data-part="bring"] .tick'); check(17, "packing ticks work while locked", await count() === 1); await x.tap('[data-part="buy"] .tick'); await x.tap(".bp-who summary"); await x.tap('[data-bp="people"][data-value="1"]'); await x.p.fill("#own-bring", "Test item"); await x.tap('[data-bp="addown"][data-where="bring"]'); check(17, "adding an item works while locked", /Test item/.test(await x.text('[data-part="bring"]')));
  for (const k of ["dog", "fire"]) if (await x.has(`[data-psw="${k}"]`)) await x.tap(`[data-psw="${k}"]`); await x.tap('[data-tick="alerts"]'); check(17, "“Don't forget” ticks work while locked", await x.p.locator('[data-tick="alerts"]').getAttribute("aria-checked") === "true");
  await x.nav("gear"); await x.tap('[data-bp="quick"]').catch(() => {}); await x.p.waitForTimeout(300); const g = x.p.locator('#sheet [data-bp="tick"], #sheet .tick').first(); if (await g.count()) await g.tap(); await x.p.reload(); await x.p.waitForFunction(() => FC && !loading);
  check(17, "gear, packing, shopping, people, dog, campfire and checklist changes never touch the lock or its date", JSON.stringify((await x.saved()).lock) === was, (await x.saved()).lock); await x.close();

  const old = addDays => { site.edit = d => { d.checkedOn = addDays; return d; }; };
  old("2026-12-20"); x = await phone({ plan: planFor("jumbo-rocks") }); check(18, "rules 11 days old still block", await x.p.locator('[data-a="lock"]').isDisabled()); check(18, "and it says the rules are out of date", /The rules are out of date\. .*last known answer was “reservation required”/.test(await x.text("#lockwhy")), await x.text("#lockwhy")); await x.p.locator('[data-a="lock"]').scrollIntoViewIfNeeded(); await x.shot("18-old-rules");
  await x.tap('[data-tick="spot"]'); await x.lock(); check(18, "ticking “Book a site” lets it lock", !!(await x.saved()).lock); await x.close(); site.edit = d => d;

}, async backup() {
  let x = await phone({ plan: planFor("blair-valley") }); await x.tap('[data-tick="map"]'); await x.lock(); const mine = (await x.saved()).lock.at; await x.part("backup"); await x.tap("[data-backup]"); check(19, "opening a backup place doesn't unlock the trip", (await x.saved()).lock.at === mine && await x.pad() === "pad shut"); await x.shot("19-backup");
  await x.nav("plan"); check(19, "and the trip is still locked on the way back", await x.has(".lockedin")); await x.part("backup"); await x.tap("[data-backup]"); await x.tap('[data-a="add"]'); await x.calm(); check(19, "adding it to the plan does", (await x.saved()).id !== "blair-valley" && !(await x.saved()).lock && await x.pad() === "pad open"); await x.shot("19-swapped");
  await x.tap('[data-a="unplan"]'); const back = await x.saved(); check(19, "Undo brings back the original trip, locked on the same date, with its ticks", back.id === "blair-valley" && back.lock.at === mine && await x.pad() === "pad shut" && await x.p.locator('[data-tick="map"]').getAttribute("aria-checked") === "true", back); await x.close();

}, async survive() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "phone-")), start = () => chromium.launchPersistentContext(dir, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block", timezoneId: "America/Los_Angeles" });
  let c = await start(); await prepare(c); let p = await c.newPage(); await p.goto(url); await p.evaluate(x => { for (const k in x) localStorage.setItem(k, JSON.stringify(x[k])); }, { setup: { from: "San Diego", car: "awd", dog: true }, usual: filters, plan: { id: "blair-valley", s: { ...filters, start: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) } } });
  await p.reload(); await p.waitForFunction(() => FC && !loading); await p.waitForTimeout(6500); // let the unlocked plan reach the disk
  await p.locator('[data-a="lock"]').tap(); await p.waitForSelector(".lockedin"); const shown = Date.now();
  for (const l of require("child_process").execFileSync("ps", ["-eo", "pid,args", "-ww"]).toString().split("\n")) if (l.includes("--user-data-dir=" + dir)) try { process.kill(+l.trim().split(" ")[0], "SIGKILL"); } catch {} console.log(`     (every browser process killed ${Date.now() - shown} ms after “Locked in” appeared)`); await c.close().catch(() => {});
  c = await start(); await prepare(c); p = await c.newPage(); await p.goto(url); await p.waitForFunction(() => FC && !loading); check(20, "the lock survives the whole app being killed right after it locks", await p.locator(".lockedin").count() === 1, await p.evaluate(() => localStorage.plan));
  await p.waitForTimeout(6500); await p.evaluate(() => { IDBObjectStore.prototype.put = () => { throw Error("no room"); }; }); await p.locator('[data-a="unlock"]').tap(); await p.waitForTimeout(6500); await c.close();
  c = await start(); await prepare(c); p = await c.newPage(); await p.goto(url); await p.waitForFunction(() => FC && !loading); check(20, "an older second copy never brings a lock back", await p.locator(".lockedin").count() === 0 && await p.locator('[data-a="lock"]').count() === 1); await c.close(); fs.rmSync(dir, { recursive: true, force: true });

}, async double() {
  let x = await phone({ plan: planFor("blair-valley") }); const saves = () => x.p.evaluate(() => window.saves); await x.p.evaluate(() => { window.saves = 0; const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "plan") window.saves++; return f.call(this, k, v); }; });
  const box = await x.p.locator('[data-a="lock"]').evaluate(e => { e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await x.p.touchscreen.tap(...box); await x.p.touchscreen.tap(...box); await x.p.touchscreen.tap(...box); await x.calm();
  check(21, "tapping three times fast saves one lock and presses nothing else", await saves() === 1 && await x.has(".lockedin") && await x.p.evaluate(() => view === "plan" && !document.querySelector("dialog[open]")), await saves());
  await x.tap('[data-a="unlock"]'); await x.calm(); await x.p.clock.setFixedTime(new Date("2027-01-02T09:00:00-08:00")); await x.lock(); check(21, "locking again later shows the new date", /on Sat, Jan 2/.test(await x.text(".lockedin")), await x.text(".lockedin")); await x.close();

  x = await phone({ plan: planFor("blair-valley") }); await x.p.evaluate(() => { Storage.prototype.setItem = () => { throw Error("full"); }; }); await x.lock(); check(3, "if the phone won't save, it says so and never shows “Locked in”", !await x.has(".lockedin") && /wouldn't save/.test(await x.text(".said")), await x.text(".said")); await x.close();
}, async print() {
  for (const [id, water, book] of [["jumbo-rocks", "None, bring all you need", true], ["blair-valley", "Not known, bring all you need", false], ["dogwood", "Drinking water", true]]) {
    const x = await phone({ plan: planFor(id), todo: book ? { [`${id} ${START}`]: ["spot"] } : {} }); await sheet(x); check(11, `${id}: no Print button until it's locked`, !await x.has('[data-a="print"]')); await x.lock();
    const f = await take(x, id), [one, two] = f.text, flat = one.replace(/\s+/g, " "), t = await x.p.evaluate(() => inPlan(() => { const v = find(plan.id); return { name: v.p.name, todo: todos(v).map(j => j.title), asks: todos(v).filter(j => j.id.startsWith("call")).flatMap(j => plain(j.html)), phones: [v.p.phone], gps: gps(v.p), leave: clock(leaveBy(v.p, nightAt(v.id, S.start))), bring: Pack.paper().bring.map(r => r.name) }; }));
    check(16, `${id}: a PDF goes to the share sheet straight from the tap`, f.type === "application/pdf" && f.live, [f.type, f.live]); check(11, `${id}: US Letter, 2 pages`, /Pages:\s+2\n/.test(f.info) && /612 x 792/.test(f.info), f.info); check(12, `${id}: place, dates, leave-by time, phone, coordinates, weather`, [t.name, "Fri, Jan 8 to Sun, Jan 10, 2027, 2 nights", t.leave, ...t.phones, t.gps, "Fri Jan 8: 66° day, 41° night, 10% rain, gusts to 18 mph"].every(w => flat.includes(w)), flat);
    check(14, `${id}: water prints “${water}”`, flat.includes("Water at camp " + water), flat); check(14, `${id}: lines for gas and directions`, flat.includes("Nearest gas:") && flat.includes("Directions to the highway:")); check(12, `${id}: every checklist item is there`, t.todo.every(w => w === "Call and ask" || flat.includes(w)) && t.asks.every(w => flat.includes(w)), t.todo); check(12, `${id}: unanswered calls are in a black band`, !t.asks.length || flat.includes("CALL FIRST, NOT DONE YET"));
    check(13, `${id}: page 2 has every packing item (${t.bring.length})`, /^\s*Packing list/.test(two) && t.bring.every(n => two.replace(/\s+/g, " ").includes(n.split(" ")[0])), two); check(15, `${id}: both pages show when they were printed`, [one, two].every(s => s.includes("Printed Dec 31, 2026"))); if (id !== "dogwood") await x.p.evaluate(() => { document.querySelector("#scroll").scrollTop = 0; }), await x.shot("11-print-" + id);
    if (id === "blair-valley") { const before = f.data.length; await x.tap('[data-tick="map"]'); await x.tap(`[data-tick^="call"]`); const g = await take(x, "reprint"); check(17, "a reprint has the new ticks, and an answered call leaves the black band", g.data.length !== before && !g.text[0].includes("NOT DONE YET") && g.text[0].includes("Call and ask"), g.text[0]); await x.tap('[data-a="unlock"]'); await x.calm(); check(11, "unlocking takes Print away", !await x.has('[data-a="print"]')); }
    await x.close(); }
}, async fit() {
  // Every place, with a week away, dog and campfire on: the longest lists there are
  const x = await phone({ plan: planFor("blair-valley") }); await x.lock();
  const all = await x.p.evaluate(nights => nights.map(([n, dog, fire]) => DATA.places.map(p => { plan = { id: p.id, s: { ...plan.s, nights: n, dog, fire }, was: null, lock: plan.lock }; return inPlan(() => { const v = find(p.id); Pack.counts(p.id); const d = Print.layout(paper(v), printedAt()); return { id: p.id, n, pages: d.pages.length, front: d.over.front, back: d.over.back, lost: d.lost }; }); })).flat(), [[2, true, true], [2, true, false], [7, true, true]]);
  for (const n of [2, 7]) { const L = all.filter(r => r.n === n), over = L.filter(r => r.pages > 2); console.log(`     ${n} nights: ${L.length - over.length} of ${L.length} printouts are exactly 2 pages`); for (const r of over.slice(0, 5)) console.log("     ", JSON.stringify(r)); }
  check(12, "a 2-night trip fits page 1 at every place", all.filter(r => r.n === 2).every(r => !r.front.length)); check(15, "nothing in the camp data has a character that won't print", all.every(r => !r.lost.length), all.filter(r => r.lost.length).slice(0, 2));
  const names = Array.from({ length: 70 }, (_, i) => "Extra thing number " + (i + 1)); await x.p.evaluate(names => { let trip = null; const d = JSON.parse(localStorage.getItem("backpackTrips") || '{"version":1,"trips":[]}'); const marks = Object.fromEntries(names.map((n, i) => ["own:" + (i + 1), { name: n, on: true }])); marks["own:71"] = { name: "Stove 🔥", on: true }; d.trips = [{ camp: "blair-valley", start: "2027-01-08", nights: 2, people: 1, dog: true, fire: false, type: "car", marks }]; localStorage.setItem("backpackTrips", JSON.stringify(d)); }, names);
  await x.p.reload(); await x.p.waitForFunction(() => FC && !loading); await x.tap('#bar [data-nav="plan"]'); const say = (await x.p.locator(".note").allInnerTexts()).join(" "); check(15, "a packing list that won't fit is named before printing", /needs more than one page\. .*“Extra thing number \d+”.* and \d+ more will go on an extra page/.test(say) && /Print with \d+ extra page/.test(await x.text('[data-a="print"]')), say); check(15, "a character that won't print is named too", /Stove 🔥/.test(say) && /print as “\?”/.test(say), say.slice(-200)); await x.shot("15-wont-fit");
  await x.p.evaluate(() => { navigator.canShare = () => true; navigator.share = async () => { throw new DOMException("no", "NotAllowedError"); }; }); await x.tap('[data-a="print"]'); check(16, "if the share sheet won't open, the app says so", /didn't open/.test(await x.text("#printed"))); await x.close();
} };
(async () => {
  await new Promise(y => server.listen(0, y)); url = `http://localhost:${server.address().port}/`; browser = await chromium.launch(); if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const only = process.env.PART; try { for (const k in parts) if (!only || only === k) await parts[k](); } catch (e) { bad++; console.log("FAIL stopped early:", e.message.slice(0, 600), e.stack.match(/browser\.js:\d+/)); }
  await browser.close(); server.close(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
