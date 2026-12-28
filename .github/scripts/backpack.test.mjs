// Tests Backpack's packing rules in backpack-rules.js, on made-up trips and gear.
// Run with: node --test .github/scripts/backpack.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import Backpack from "../../backpack-rules.js";
import { trip, item, fullKit, fact, dispersed, unknownPlace, SAMPLES } from "./backpack-samples.mjs";

const { plan, kindOf, darkHours, waterMath, RULES } = Backpack;
const need = (r, id) => r.missing.find(x => x.id === "need:" + id);
const supply = (r, id) => r.bring.find(x => x.id === "supply:" + id);
const brings = (r, name) => r.bring.find(x => x.name === name);
const leaves = (r, name) => r.leave.find(x => x.name === name);
const note = (r, id) => r.notes.find(x => x.id === id);
const bag = (ratingF, ratingType, rest) => item("bag", "My bag", { ratingF, ratingType }, rest);
const cold = low => trip({ weather: { low } });
const sample = id => { const s = SAMPLES.find(x => x.id === id); return plan(s.trip, s.gear ?? fullKit(), s.settings); };

/* Sleep */
test("a 22° limit bag on a 28° night is flagged, with both numbers in the reason", () => {
  const r = plan(cold(28), [bag(22, "limit")]);
  assert.equal(need(r, "bag").essential, true);
  assert.match(need(r, "bag").reason, /28°F/);
  assert.match(need(r, "bag").reason, /22°F/);
});
test("a bag that isn't warm enough still comes along, with a warning", () => {
  assert.match(brings(plan(cold(28), [bag(22, "limit")]), "My bag").warn, /not warm enough/i);
});
test("a bag's comfort rating must beat the low by the cold sleeper's margin", () => {
  assert.equal(need(plan(cold(28), [bag(23, "comfort")]), "bag"), undefined);
  assert.ok(need(plan(cold(28), [bag(24, "comfort")]), "bag"));
});
test("the sleep setting changes the margin", () => {
  const gear = [bag(28, "comfort")];
  assert.ok(need(plan(cold(28), gear), "bag"));
  assert.ok(need(plan(cold(28), gear, { sleeper: "cold" }), "bag"));
  assert.equal(need(plan(cold(28), gear, { sleeper: "average" }), "bag"), undefined);
  assert.equal(need(plan(cold(28), [bag(33, "comfort")], { sleeper: "warm" }), "bag"), undefined);
});
test("a rating of unknown type is treated like a limit rating", () => {
  assert.equal(need(plan(cold(40), [bag(25, "unsure")]), "bag"), undefined);
  assert.ok(need(plan(cold(40), [bag(26, "unsure")]), "bag"));
});
test("a survival rating never counts, however low it is", () => {
  assert.match(need(plan(cold(50), [bag(-20, "extreme")]), "bag").reason, /survival/i);
});
test("a bag with no rating can't be called warm enough", () => {
  assert.match(need(plan(cold(50), [bag(null, "unsure")]), "bag").reason, /no rating/i);
});
test("one blanket each covers a 3° gap, but not 4°", () => {
  const blanket = item("blanket", "Wool blanket");
  const r = plan(cold(28), [bag(26, "comfort"), blanket]);
  assert.equal(need(r, "bag"), undefined);
  assert.ok(brings(r, "Wool blanket"));
  assert.ok(need(plan(cold(28), [bag(27, "comfort"), blanket]), "bag"));
});
test("one blanket can't cover two people", () => {
  const r = plan(trip({ people: 2, weather: { low: 28 } }), [bag(26, "comfort", { qty: 2 }), item("blanket", "Wool blanket")]);
  assert.equal(need(r, "bag").qty, 2);
});
test("two people with one good bag are one bag short", () => {
  const r = plan(trip({ people: 2 }), [bag(20, "comfort")]);
  assert.equal(need(r, "bag").qty, 1);
  assert.equal(brings(r, "My bag").qty, 1);
});
test("pad warmth follows the overnight low", () => {
  const pad = r => [item("pad", "My pad", { rValue: r })];
  for (const [low, ok, short] of [[50, 1, null], [49, 2, 1.9], [32, 2, 1.9], [31, 4, 3.9], [20, 4, 3.9], [19, 5.5, 5.4]]) {
    assert.equal(need(plan(cold(low), pad(ok)), "pad"), undefined, `R ${ok} at ${low}`);
    if (short) assert.ok(need(plan(cold(low), pad(short)), "pad"), `R ${short} at ${low}`);
  }
});
test("a pad with no R-value can't be called warm enough on a cold night", () => {
  assert.match(need(plan(cold(30), [item("pad", "My pad")]), "pad").reason, /R-value/);
});

/* Water */
test("water shows its math: people, dog, days and a spare day", () => {
  const w = waterMath({ people: 1, dog: true, nights: 2, high: 70, dogWeightLb: 60, siteWater: "no" });
  assert.equal(w.gallons, 6);
  assert.match(w.math, /1 person × 1 gallon × 4 days = 4/);
  assert.match(w.math, /60 pounds.*4 days = 1\.9/);
  assert.match(w.math, /spare/);
});
test("people need twice the water at 90° and dogs at 80°", () => {
  const g = (high, dog) => waterMath({ people: 1, dog, nights: 2, high, dogWeightLb: 64, siteWater: "no" }).gallons;
  assert.deepEqual([g(89, false), g(90, false)], [4, 8]);
  assert.deepEqual([g(79, true), g(80, true)], [6, 8]);
});
test("an unknown high plans for the hot amount", () => {
  assert.equal(waterMath({ people: 1, dog: false, nights: 2, high: null, siteWater: "no" }).gallons, 8);
});
test("a dog with no weight entered counts as 60 pounds, and says so", () => {
  assert.match(waterMath({ people: 1, dog: true, nights: 1, high: 70, siteWater: "no" }).math, /assum.*60 pounds/i);
});
test("a site with no water always calls for carrying water", () => {
  for (const people of [1, 4]) for (const nights of [1, 7]) for (const type of ["car", "motorcycle"]) for (const gear of [[], fullKit()]) {
    const w = supply(plan(trip({ people, nights, type, place: dispersed }), gear), "water");
    assert.ok(w.qty >= people * (nights + 1));
    assert.match(w.reason, /no water/i);
  }
});
test("unknown water is planned as no water and says to check", () => {
  const w = supply(plan(trip({ place: unknownPlace }), []), "water");
  assert.equal(w.qty, 4);
  assert.match(w.reason, /Unknown, check before you go/);
  assert.equal(w.link, "https://example.com/camp");
});
test("confirmed drinking water means carrying one day's worth", () => {
  assert.equal(supply(plan(trip(), []), "water").qty, 1);
});
test("containers that hold too little are flagged with how much is short", () => {
  const r = plan(trip({ place: dispersed }), [item("waterContainer", "Small jug", { capacityGal: 1 })]);
  assert.match(need(r, "waterContainer").reason, /3 more gallons/);
  assert.ok(brings(r, "Small jug"));
});
test("a container with no size entered can't be counted as enough", () => {
  assert.match(need(plan(trip({ place: dispersed }), [item("waterContainer", "Old jug")]), "waterContainer").reason, /size/i);
});

/* Weather */
test("rain gear is nice to have at 30%, essential at 50% or a quarter inch", () => {
  const at = weather => need(plan(trip({ weather }), []), "rainJacket")?.essential;
  assert.deepEqual([at({ rain: 29 }), at({ rain: 30 }), at({ rain: 50 }), at({ rain: 10, wet: .25 })], [undefined, false, true, true]);
});
test("a jacket that isn't waterproof doesn't count in the rain", () => {
  assert.match(need(plan(trip({ weather: { rain: 60 } }), [item("rainJacket", "Windbreaker", { waterproof: false })]), "rainJacket").reason, /isn't waterproof/);
});
test("any snow calls for waterproof layers and chains", () => {
  const r = plan(trip({ weather: { snow: .1 } }), []);
  assert.equal(need(r, "rainJacket").essential, true);
  assert.equal(need(r, "warmLayer").essential, true);
  assert.ok(need(r, "snowChains"));
});
test("gusts of 25 call for stakes, and 35 leaves the canopy home", () => {
  assert.equal(need(plan(trip({ weather: { gust: 24 } }), []), "stakes"), undefined);
  assert.ok(need(plan(trip({ weather: { gust: 25 } }), []), "stakes"));
  const hot = gust => plan(trip({ place: { shade: fact("no") }, weather: { high: 85, gust } }), [item("canopy", "Canopy")]);
  assert.ok(brings(hot(34), "Canopy"));
  assert.match(leaves(hot(35), "Canopy").reason, /35 mph.*too windy/);
});
test("the wind level that suggests another date depends on the kind of place", () => {
  for (const [kind, gust] of [["coast", 35], ["desert", 45], ["mountain", 50]]) {
    assert.equal(note(plan(trip({ place: { kind }, weather: { gust: gust - 1 } }), []), "wind"), undefined, kind);
    assert.ok(note(plan(trip({ place: { kind }, weather: { gust } }), []), "wind"), kind);
  }
});
test("steady wind can suggest another date too", () => {
  assert.ok(note(plan(trip({ weather: { gust: 30, wind: 30 } }), []), "wind"));
});
test("sun protection starts at UV 3, and unknown UV counts as sunny", () => {
  const at = uv => !!need(plan(trip({ weather: { uv } }), []), "sunscreen");
  assert.deepEqual([at(2), at(3), at(null)], [false, true, true]);
});
test("extra shade: UV 8, or 80° without confirmed shade", () => {
  const at = (high, uv, shade) => !!need(plan(trip({ place: { shade: fact(shade) }, weather: { high, uv } }), []), "canopy");
  assert.deepEqual([at(70, 7, "no"), at(70, 8, "yes"), at(79, 2, "no"), at(80, 2, "no"), at(80, 2, "unknown"), at(80, 2, "yes")], [false, true, false, true, true, false]);
});
test("warm layers at 45° and freezing gear at 32°", () => {
  const at = (low, id) => !!need(plan(cold(low), []), id);
  assert.deepEqual([at(46, "warmLayer"), at(45, "warmLayer"), at(33, "hatGloves"), at(32, "hatGloves")], [false, true, false, true]);
  assert.ok(note(plan(cold(32), []), "freeze"));
});
test("a gas canister stove gets a warning at 32° and a backup plan at 20°", () => {
  const at = low => plan(cold(low), [item("stove", "Canister stove", { fuel: "canister" })]);
  assert.equal(note(at(33), "canister"), undefined);
  assert.ok(note(at(32), "canister"));
  assert.doesNotMatch(supply(at(21), "food").name, /no cooking/);
  assert.match(supply(at(20), "food").name, /no cooking/);
});
test("a lantern is suggested when darkness lasts 12 hours", () => {
  const at = darkHours => need(plan(trip({ darkHours }), []), "lantern");
  assert.equal(at(11.9), undefined);
  assert.equal(at(12).essential, false);
});

/* A forecast that isn't reliable */
test("an early look plans 5° colder and says so", () => {
  const r = plan(trip({ weather: { mode: "early", low: 50 } }), []);
  assert.equal(r.weather.low, 45);
  assert.match(r.weather.label, /Early look/);
});
test("beyond the forecast, the usual month is used with a clear label", () => {
  const w = plan(trip({ weather: { mode: "far", high: null, low: null, gust: null, wind: null, rain: null, wet: null, snow: null, uv: null, typical: { high: 60, low: 44 } } }), []).weather;
  assert.deepEqual([w.low, w.high, w.source], [29, 70, "typical"]);
  assert.match(w.label, /usual/i);
  assert.match(w.label, /not a forecast/i);
});
test("a forecast for only some nights never hides a colder known night", () => {
  const w = plan(trip({ weather: { mode: "partial", low: 20, high: 90, typical: { high: 60, low: 44 } } }), []).weather;
  assert.deepEqual([w.low, w.high], [20, 90]);
  assert.match(w.label, /some nights/);
});
test("with no weather at all, no number is made up", () => {
  const r = plan(trip({ weather: null }), fullKit());
  assert.deepEqual([r.weather.low, r.weather.high, r.weather.gust, r.weather.rain], [null, null, null, null]);
  assert.match(r.weather.label, /couldn't load/i);
  assert.doesNotMatch(JSON.stringify([r.weather, r.bring, r.missing, r.leave, r.notes]), /undefined|NaN|null°/);
});
test("unknown rain and wind are planned for, not skipped", () => {
  const r = plan(trip({ weather: { mode: "far", rain: null, wet: null, snow: null, gust: null, wind: null } }), []);
  assert.match(need(r, "rainJacket").reason, /isn't known/);
  assert.match(need(r, "stakes").reason, /isn't known/);
});

test("a forecast for only some nights doesn't pass the rest as dry and calm", () => {
  const r = plan(trip({ weather: { mode: "partial", rain: 0, gust: 5 } }), []);
  assert.match(need(r, "rainJacket").reason, /isn't known/);
  assert.match(need(r, "stakes").reason, /isn't known/);
});
test("unknown snow in the mountains says to check chain rules", () => {
  assert.ok(note(plan(trip({ place: { kind: "mountain" }, weather: { mode: "far", snow: null } }), []), "snow"));
  assert.equal(note(plan(trip({ place: { kind: "mountain" } }), []), "snow"), undefined);
});
test("with no overnight low, the warmest bag comes with a warning to check", () => {
  const r = plan(trip({ weather: null }), fullKit());
  assert.match(brings(r, "Winter bag").warn, /low isn't known/);
  assert.ok(leaves(r, "Summer bag"));
});

test("a cautious planning number is never worded like a forecast", () => {
  for (const mode of ["early", "partial", "far", "none"]) {
    const r = plan(trip({ dog: true, place: unknownPlace, weather: { mode, high: 85, low: mode === "early" || mode === "partial" ? 30 : null, typical: { high: 80, low: 40 } } }), [item("bag", "Thin bag", { ratingF: 50, ratingType: "comfort" })]);
    const text = [...r.bring, ...r.missing, ...r.leave, ...r.notes].map(x => [x.reason, x.warn, x.text].join(" ")).join("\n");
    assert.match(text, /[Pp]lanning for a low of/, mode);
    assert.doesNotMatch(text, /(^|[^a] )Low of|the low is \d/m, mode);
    if (mode !== "early") assert.doesNotMatch(text, /(^|\n)High of/, mode);
  }
});
test("a real forecast number is stated plainly", () => {
  assert.match(need(plan(cold(28), []), "bag").reason, /^Low of 28°F\./);
});
test("a missing bag says what rating to look for", () => {
  assert.match(need(plan(cold(28), []), "bag").reason, /comfort rating of 23°F or lower/);
});
test("missing fuel doesn't ask how much is left", () => {
  assert.doesNotMatch(need(plan(trip(), []), "fuel").reason, /left/);
  assert.match(brings(plan(trip(), fullKit()), "Propane bottle").warn, /how much is left/);
});

/* Fire and stoves */
test("a confirmed fire you want brings firewood with its math", () => {
  const w = supply(plan(trip({ wantFire: true }), []), "firewood");
  assert.equal(w.qty, 2);
  assert.match(w.math, /2 nights/);
});
test("no firewood unless you want a fire and it's confirmed", () => {
  assert.equal(supply(plan(trip(), []), "firewood"), undefined);
  for (const state of ["banned", "unknown"]) assert.equal(supply(plan(trip({ wantFire: true, rules: { fire: fact(state) } }), []), "firewood"), undefined);
});
test("an unknown fire rule says to check, with the link, phone and last check", () => {
  const f = note(plan(trip({ rules: { fire: fact("unknown") } }), []), "fire");
  assert.match(f.text, /Unknown, check before you go/);
  assert.match(f.text, /confirm with/i);
  assert.deepEqual([f.link, f.phone, f.checked], ["https://example.com/camp", "555-555-0100", "2026-12-27"]);
});
test("every trip says to confirm fire rules, even when fires are allowed", () => {
  assert.match(note(plan(trip(), []), "fire").text, /confirm with the ranger office/i);
});
test("a fire without a confirmed ring needs a metal fire pan", () => {
  assert.equal(need(plan(trip({ wantFire: true }), []), "firePan"), undefined);
  assert.ok(need(plan(trip({ wantFire: true, place: unknownPlace }), []), "firePan"));
});
test("a fire ban leaves the fire pan home", () => {
  assert.match(leaves(sample("ban"), "Metal fire pan").reason, /banned/);
});
test("an unconfirmed stove comes with food that needs no cooking", () => {
  const r = plan(trip({ rules: { stove: fact("unknown") } }), fullKit());
  assert.ok(brings(r, "Two-burner stove"));
  assert.match(supply(r, "food").name, /no cooking/);
});
test("a stove ban leaves the stove and its fuel home", () => {
  const r = plan(trip({ rules: { stove: fact("banned") } }), fullKit());
  assert.ok(leaves(r, "Two-burner stove") && leaves(r, "Propane bottle"));
  assert.match(supply(r, "food").name, /no cooking/);
});

/* Dog */
test("dog gear comes only when the dog does", () => {
  const withDog = plan(trip({ dog: true }), fullKit()), without = plan(trip(), fullKit());
  for (const name of ["Six-foot leash", "Dog bowl", "Dog waste bags"]) { assert.ok(brings(withDog, name), name); assert.match(leaves(without, name).reason, /dog isn't coming/); }
  assert.equal(supply(withDog, "dogFood").qty, 3);
  assert.equal(supply(without, "dogFood"), undefined);
});
test("dogs that must sleep inside get bedding even on a warm night", () => {
  assert.match(brings(sample("dog"), "Dog bed").reason, /tent or car/);
  assert.ok(leaves(plan(trip({ dog: true }), fullKit()), "Dog bed"));
});
test("a dog ban and an unknown dog rule are both called out", () => {
  for (const [state, words] of [["banned", /aren't allowed/], ["unknown", /Unknown, check before you go/]]) assert.match(note(plan(trip({ dog: true, rules: { dog: fact(state) } }), []), "dog").text, words);
  assert.equal(note(plan(trip({ rules: { dog: fact("banned") } }), []), "dog"), undefined);
});

/* Place */
test("no toilet, or unknown, means one wag bag per person per day", () => {
  for (const state of ["no", "unknown"]) assert.equal(supply(plan(trip({ people: 2, place: { toilet: fact(state) } }), []), "wagBags").qty, 6);
  assert.equal(supply(plan(trip(), []), "wagBags"), undefined);
});
test("unknown food storage says to check and plans a closed container", () => {
  assert.match(need(plan(trip(), []), "foodBox").reason, /Unknown, check before you go/);
});
test("an offline map is essential unless cell service is confirmed", () => {
  assert.equal(need(plan(trip({ place: unknownPlace }), []), "map").essential, true);
  assert.equal(need(plan(trip(), []), "map").essential, false);
});

/* Gear */
test("gear that needs repair doesn't count as owned", () => {
  const r = plan(trip(), [item("tent", "Torn tent", {}, { condition: "repair" })]);
  assert.match(need(r, "tent").reason, /needs repair/);
  assert.match(leaves(r, "Torn tent").reason, /[Nn]eeds repair/);
});
test("'always bring' wins even when the trip doesn't call for it", () => {
  assert.match(brings(plan(trip(), [item("lantern", "Old lantern", {}, { always: true })]), "Old lantern").reason, /always bring/);
});
test("spare gear stays home once the trip has enough", () => {
  const r = plan(trip(), [item("tent", "Tent A"), item("tent", "Tent B")]);
  assert.ok(brings(r, "Tent A"));
  assert.match(leaves(r, "Tent B").reason, /enough/);
});
test("only the warm enough bag comes when you own two", () => {
  const r = sample("freezing");
  assert.ok(brings(r, "Winter bag") && leaves(r, "Summer bag"));
  assert.match(leaves(r, "Summer bag").reason, /warm/);
});
test("an item with only a name and category is recognized by its name", () => {
  for (const [name, category, kind] of [["REI Trail 20 sleeping bag", "sleep", "bag"], ["Nemo sleeping pad", "sleep", "pad"], ["Coleman 2-burner stove", "cooking", "stove"], ["7 gal jug", "water", "waterContainer"], ["Dog bed", "dog", "dogBed"], ["Bear canister", "food storage", "foodBox"], ["Ukulele", "other", null]]) assert.equal(kindOf({ name, category }), kind, name);
});
test("a filled-in detail identifies an item its name doesn't", () => {
  assert.equal(kindOf({ name: "Cosmic", category: "sleep", details: { ratingF: 20 } }), "bag");
  assert.equal(kindOf({ name: "ProLite", category: "sleep", details: { rValue: 4 } }), "pad");
});
test("an item the rules don't recognize is pointed out, never silently dropped", () => {
  const r = plan(trip(), [{ id: "u", name: "Ukulele", category: "other", qty: 1 }]);
  assert.match(leaves(r, "Ukulele").reason, /doesn't know/);
  assert.ok(note(r, "unknownGear"));
});

/* Motorcycle and weight */
test("on a motorcycle the smaller of two good items comes", () => {
  const gear = [item("tent", "Cabin tent", { size: "large", weightLb: 20 }), item("tent", "Bike tent", { size: "small", weightLb: 4 })];
  assert.ok(brings(plan(trip({ type: "motorcycle" }), gear), "Bike tent"));
  assert.ok(brings(plan(trip(), gear), "Cabin tent"));
});
test("on a motorcycle a small bag that's too cold never beats a large warm one", () => {
  const r = plan(trip({ type: "motorcycle", weather: { low: 28 } }), [item("bag", "Tiny bag", { ratingF: 50, ratingType: "comfort", size: "small" }), item("bag", "Big bag", { ratingF: 10, ratingType: "comfort", size: "large" })]);
  assert.ok(brings(r, "Big bag"));
  assert.match(brings(r, "Big bag").warn, /large/);
});
test("a motorcycle trip shows the water's weight and the road caution", () => {
  const r = plan(trip({ type: "motorcycle", place: dispersed, nights: 4 }), []);
  assert.match(note(r, "waterWeight").text, /6 gallons.*50 pounds/);
  assert.match(note(r, "road").text, /car/);
  assert.equal(need(r, "snowChains"), undefined);
});
test("comforts come by car if you own them, and are never listed as missing", () => {
  assert.ok(brings(plan(trip(), fullKit()), "Camp chair"));
  assert.ok(leaves(plan(trip({ type: "motorcycle" }), fullKit()), "Camp chair"));
  assert.equal(need(plan(trip(), []), "chair"), undefined);
});
test("the weight total counts amounts and says what has no weight", () => {
  const w = plan(trip({ people: 2 }), [item("tent", "Tent", { weightLb: 5 }), item("headlamp", "Lamp", { weightLb: .5 }, { qty: 2 }), item("firstAid", "Kit")]).weight;
  assert.deepEqual([w.gearLb, w.noWeight], [6, 1]);
});

/* Every list */
const every = SAMPLES.flatMap(s => [[s.title, s.trip, s.gear ?? fullKit(), s.settings], [s.title + ", no gear", s.trip, []], [s.title + ", motorcycle, dog, two people", { ...s.trip, type: "motorcycle", dog: true, people: 2 }, fullKit()]]);
test("every suggestion has a one-line reason and every amount shows its math", () => {
  for (const [title, t, gear, settings] of every) {
    const r = plan(t, gear, settings);
    for (const x of [...r.bring, ...r.missing, ...r.leave]) assert.ok(x.reason && !/\n|undefined|NaN|null/.test(x.reason), `${title}: ${x.name}: ${x.reason}`);
    for (const x of r.bring.filter(x => x.supply)) assert.ok(x.qty > 0 && x.math.includes("="), `${title}: ${x.name}`);
    for (const x of r.missing) assert.equal(typeof x.essential, "boolean");
  }
});
test("every owned item lands in exactly one of bring and leave home", () => {
  for (const [title, t, gear, settings] of every) {
    const r = plan(t, gear, settings), ids = [...r.bring, ...r.leave].filter(x => x.itemId).map(x => x.itemId);
    assert.deepEqual([...ids].sort(), gear.map(g => g.id).sort(), title);
  }
});
test("ids are unique and stay the same when the weather changes", () => {
  const gear = fullKit(), a = plan(trip(), gear), b = plan(trip({ weather: { low: 25, rain: 90 } }), gear);
  for (const r of [a, b]) { const ids = [...r.bring, ...r.missing, ...r.leave].map(x => x.id); assert.equal(new Set(ids).size, ids.length); }
  assert.equal(brings(a, "Two-person tent").id, brings(b, "Two-person tent").id);
});
test("an empty gear list still gives essentials and supplies", () => {
  const r = sample("empty");
  for (const id of ["tent", "bag", "pad", "waterContainer", "headlamp", "firstAid"]) assert.equal(need(r, id).essential, true, id);
  assert.ok(supply(r, "water") && supply(r, "food"));
  assert.deepEqual(r.leave, []);
});
test("a full kit covers a mild night at an established campground", () => {
  assert.deepEqual(sample("established").missing.filter(x => x.essential).map(x => x.id), []);
});
test("making a list doesn't change the trip or the gear", () => {
  const t = trip({ dog: true }), g = fullKit(), before = JSON.stringify([t, g]);
  plan(t, g);
  assert.equal(JSON.stringify([t, g]), before);
});
test("hours of darkness are long in winter and short in summer", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < .2, `${a} is not near ${b}`);
  near(darkHours(32.96, "2026-12-28"), 24 - 35975.65 / 3600); // Open-Meteo's daylight for the same day and latitude
  near(darkHours(32.96, "2026-06-21"), 9.7);
});
test("the thresholds can't be changed by accident while the app runs", () => {
  assert.ok(Object.isFrozen(RULES) && Object.isFrozen(RULES.sleep));
});
