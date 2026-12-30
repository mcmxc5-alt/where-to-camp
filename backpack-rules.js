// Backpack's packing rules: what to bring, what's missing and why.
// No screens, storage or network here, so the app and the tests run exactly the same rules.
// Every threshold is in RULES. docs/backpack-plan.md says where each number comes from.
const Backpack = (() => {
const freeze = o => { Object.values(o).forEach(v => v && typeof v === "object" && freeze(v)); return Object.freeze(o); };

/* ---------- Thresholds: change numbers here and nowhere else ---------- */
const RULES = freeze({
  sleep: {
    limitToComfort: 10,                                  // °F added to a limit or unsure rating
    margin: { cold: 5, unsure: 5, average: 0, warm: -5 }, // °F colder than the low the bag should handle
    blanket: 3,                                          // °F one blanket or liner each is worth
    padR: [[50, 0], [32, 2], [20, 4], [-Infinity, 5.5]], // [low at or above, R-value needed]
  },
  water: {
    person: 1, personHot: 2, hotDay: 90,                 // gallons a day, and the high in °F that doubles it
    dogOzPerLb: 1, dogHotTimes: 2, dogHotDay: 80, dogWeightLb: 60,
    spareDays: 1, daysWhenCampHasWater: 1, lbPerGallon: 8.34,
  },
  rain: { nice: 30, essential: 50, inches: .25 },        // % chance, % chance, inches in a day
  wind: { stakes: 25, canopy: 35, gust: { coast: 35, desert: 45, mountain: 50 }, steady: { coast: 25, desert: 30, mountain: 35 } }, // mph
  sun: { protect: 3, shade: 8, shadeHigh: 80 },          // UV, UV, °F
  cold: { layers: 45, freezing: 32, canisterWarn: 32, canisterBackup: 20 }, // °F
  light: { lanternHours: 12 },
  forecast: { earlyColder: 5, usualColder: 15, usualHotter: 10 }, // °F
  supplies: { wagBags: 1, wagBagsBackup: 1, firewood: 1 }, // per person per day, per person per trip, bundles per night
});

/* ---------- Kinds of gear ---------- */
// The first match wins, so narrower names come before broader ones ("tent stakes" before "tent").
const KINDS = freeze([
  ["firstAid", "First aid kit", "first aid", /first.?aid|med(ical)? kit/],
  ["dogBed", "Dog bed or blanket", "dog", /\b(dog|pet)\b.*\b(bed|blanket|mat|pad)\b/],
  ["dogBowl", "Dog bowls", "dog", /\b(dog|pet)\b.*\b(bowls?|dish)\b/],
  ["dogCoat", "Dog coat", "dog", /\b(dog|pet)\b.*\b(coat|jacket|sweater)\b/],
  ["dogWaste", "Dog waste bags", "dog", /\b(dog|pet)\b.*\bbags?\b|poop bags?/],
  ["leash", "Leash, 6 feet or shorter", "dog", /\bleash\b/],
  ["wagBag", "Wag bags or portable toilet", "other", /wag ?bags?|toilet/],
  ["trashBags", "Trash bags", "other", /(trash|garbage) bags?/],
  ["foodBox", "Closed food container", "food storage", /bear (canister|can|box|bag)|food (bin|box|container|bag|storage)|\btote\b/],
  ["cooler", "Cooler", "food storage", /cooler|ice chest|fridge/],
  ["stakes", "Tent stakes and guy lines", "shelter", /stakes?\b|guy ?lines?/],
  ["canopy", "Shade canopy or tarp", "shelter", /canopy|awning|\btarp\b|sun ?shade|shade (tent|shelter)/],
  ["tent", "Tent", "shelter", /\btent\b/],
  ["blanket", "Blanket or bag liner", "sleep", /blanket|\bliner\b/],
  ["pillow", "Pillow", "sleep", /pillow/],
  ["pad", "Sleeping pad", "sleep", /sleeping pad|air ?bed|mattress|foam pad|\bpad\b|\bcot\b/],
  ["bag", "Sleeping bag", "sleep", /sleeping bag|\bquilt\b/],
  ["rainJacket", "Waterproof jacket", "clothing", /rain ?(jacket|coat|gear|shell)|poncho|\bshell\b|windbreaker/],
  ["hatGloves", "Warm hat and gloves", "clothing", /beanie|gloves|mittens|warm hat/],
  ["sunHat", "Sun hat", "clothing", /\bhat\b/],
  ["warmLayer", "Warm jacket or fleece", "clothing", /puffy|fleece|down jacket|warm (jacket|layer)|parka|sweater/],
  ["sunscreen", "Sunscreen", "first aid", /sun ?(screen|block)/],
  ["fuel", "Stove fuel", "cooking", /\bfuel\b|propane|butane|gas canister/],
  ["stove", "Camp stove", "cooking", /stove|burner/],
  ["cookset", "Pots and utensils", "cooking", /\bpots?\b|\bpans\b|cook ?(set|ware)|skillet|utensils/],
  ["lighter", "Lighter or matches", "fire", /lighter|matches|fire ?starter/],
  ["firePan", "Metal fire pan with sides", "fire", /fire ?(pan|pit|bowl)/],
  ["bucket", "Bucket and shovel", "fire", /bucket|shovel/],
  ["firewood", "Firewood", "fire", /fire ?wood/],
  ["waterFilter", "Water filter", "water", /filter|purif/],
  ["waterContainer", "Water containers", "water", /water|\bjugs?\b|jerry ?can|canteen|hydration/],
  ["headlamp", "Headlamp", "light", /head ?(lamp|light|torch)|flash ?light/],
  ["lantern", "Lantern", "light", /lantern/],
  ["map", "Offline or paper map", "navigation", /\bmaps?\b|\bgps\b|satellite|inreach/],
  ["powerBank", "Power bank", "navigation", /power (bank|station)|battery pack/],
  ["snowChains", "Snow chains", "tools/vehicle", /chains?\b/],
  ["tireKit", "Tire repair kit and inflator", "tools/vehicle", /tire|inflator|air compressor/],
  ["jumper", "Jumper cables or jump starter", "tools/vehicle", /jump/],
  ["toolKit", "Basic tools", "tools/vehicle", /tool|multi-?tool|wrench/],
  ["chair", "Camp chair", "other", /chair/],
  ["table", "Camp table", "other", /table/],
].map(([id, label, category, words]) => ({ id, label, category, words })));
const LABEL = Object.fromEntries(KINDS.map(k => [k.id, k.label]));

// What an item is: chosen by the owner, or worked out from its details or its name. Null when it isn't clear.
function kindOf(item) {
  if (item.kind) return item.kind;
  const d = item.details || {}, name = String(item.name || "").toLowerCase();
  if (d.ratingF != null) return "bag";
  if (d.rValue != null) return "pad";
  if (d.capacityGal != null) return "waterContainer";
  const hit = KINDS.find(k => k.words.test(item.category === "dog" && !/\b(dog|pet)\b/.test(name) ? "dog " + name : name));
  return hit ? hit.id : null;
}

/* ---------- Small helpers ---------- */
const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const people = n => count(n, "person", "people");
const tidy = n => Math.round(n * 10) / 10;
const CHECK = "Unknown, check before you go.";
const stateOf = f => (f && f.state) || "unknown";
const source = f => f ? Object.fromEntries(["link", "phone", "checked", "detail"].filter(k => f[k]).map(k => [k, f[k]])) : {};

// Hours between sunset and sunrise, from the latitude and date alone, so it needs no signal.
function darkHours(lat, date) {
  const rad = Math.PI / 180, day = Math.round((Date.parse(date + "T12:00:00Z") - Date.parse(date.slice(0, 4) + "-01-01T12:00:00Z")) / 864e5) + 1;
  const tilt = 23.44 * rad * Math.sin(2 * Math.PI * (284 + day) / 365);
  const x = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * Math.sin(tilt)) / (Math.cos(lat * rad) * Math.cos(tilt));
  return 24 - 2 * Math.acos(Math.max(-1, Math.min(1, x))) / rad / 15;
}

// The weather to plan for. Anything not known stays null, and `sure` is false when some nights aren't covered.
function conditions(w) {
  const none = { high: null, low: null, gust: null, wind: null, rain: null, wet: null, snow: null, uv: null };
  if (!w) return { ...none, source: "none", sure: false, label: "The weather couldn't load. Check the forecast before you go." };
  const F = RULES.forecast, t = w.typical, out = { ...none };
  for (const k of Object.keys(none)) if (w[k] != null) out[k] = w[k];
  if (w.mode === "normal") return { ...out, source: "forecast", sure: true, label: "Forecast" };
  if (w.mode === "early") return { ...out, low: out.low == null ? null : out.low - F.earlyColder, padded: true, source: "forecast", sure: true, label: `Early look, likely to change. Planned ${F.earlyColder}°F colder to be safe.` };
  const why = w.mode === "partial" ? "The forecast covers only some nights." : w.mode === "none" ? "The weather couldn't load." : "These dates are beyond the forecast.";
  if (!t) return { ...out, source: w.mode === "partial" ? "forecast" : "none", sure: false, label: why + " Check the forecast before you go." };
  const known = (f, ...v) => f(...v.filter(x => x != null));
  return { ...out, low: known(Math.min, out.low, t.low - F.usualColder), high: known(Math.max, out.high, t.high + F.usualHotter), source: w.mode === "partial" ? "partial" : "typical", sure: false,
    label: `${why} Based on the usual ${t.high}°F high and ${t.low}°F low for the month, not a forecast. Planned ${F.usualColder}°F colder and ${F.usualHotter}°F hotter to be safe.` };
}

function waterMath({ people: n, dog, nights, high, dogWeightLb, siteWater }) {
  const W = RULES.water, has = siteWater === "yes", days = has ? W.daysWhenCampHasWater : nights + 1 + W.spareDays;
  const each = high == null || high >= W.hotDay ? W.personHot : W.person, forPeople = n * each * days;
  let total = forPeople, math = `${people(n)} × ${count(each, "gallon")} × ${count(days, "day")} = ${tidy(forPeople)}.`;
  if (dog) {
    const lb = dogWeightLb || W.dogWeightLb, oz = W.dogOzPerLb * (high == null || high >= W.dogHotDay ? W.dogHotTimes : 1), forDog = lb * oz * days / 128;
    total += forDog;
    math += ` Dog, ${dogWeightLb ? "" : "assumed "}${lb} pounds × ${count(oz, "ounce")} × ${count(days, "day")} = ${tidy(forDog)}.`;
  }
  const gallons = Math.ceil(total - 1e-9);
  return { gallons, math: `${math} Rounded up to ${count(gallons, "gallon")}.${has ? "" : ` Includes ${count(W.spareDays, "spare day")}.`}` };
}

/* ---------- The list ---------- */
function plan(trip, gear, settings = {}) {
  const w = conditions(trip.weather), P = trip.place || {}, R = trip.rules || {}, S = RULES.sleep, C = RULES.cold;
  const n = Math.max(1, trip.people || 1), nights = Math.max(1, trip.nights || 1), days = nights + 1, moto = trip.type === "motorcycle", dog = !!trip.dog;
  const sleeper = settings.sleeper in S.margin ? settings.sleeper : "unsure", office = P.office || "the managing agency";
  const bring = [], missing = [], leave = [], notes = [], left = new Map(), skip = {};
  const fire = stateOf(R.fire), stove = stateOf(R.stove), campfire = !!trip.wantFire && fire === "allowed";
  const note = (id, text, f) => notes.push({ id, text, ...source(f) });
  const supply = (id, name, qty, unit, reason, math, f) => bring.push({ id: "supply:" + id, name, qty, unit, reason, math, supply: true, ...source(f) });

  // Sort the gear: what can be used, by kind
  const ready = {};
  for (const item of gear) {
    const kind = kindOf(item);
    left.set(item, kind);
    if (item.condition !== "repair" && kind) (ready[kind] = ready[kind] || []).push(item);
  }
  const qtyOf = i => Math.max(1, i.qty || 1), detail = i => i.details || {};
  const SIZE = { small: 0, medium: 1, large: 2 }, bulk = i => SIZE[detail(i).size] ?? 1;
  const smaller = (a, b) => moto ? bulk(a) - bulk(b) || (detail(a).weightLb ?? Infinity) - (detail(b).weightLb ?? Infinity) || 0 : 0;
  const pack = (item, qty, reason, warn) => {
    const warns = [warn, moto && detail(item).size === "large" ? "This is large for a motorcycle." : ""].filter(Boolean).join(" ");
    bring.push({ id: "gear:" + item.id, itemId: item.id, name: item.name, qty, reason, ...(warns ? { warn: warns } : {}) });
    left.delete(item);
  };
  const broken = kind => gear.some(i => i.condition === "repair" && kindOf(i) === kind);

  // One need: take the best gear for it, and say what's still missing.
  // grade(item) returns "" when it's good enough, or what's wrong with it.
  function need(kind, { qty = 1, essential = false, why, grade = () => "", best = () => 0, warn = () => "", look = "", link }) {
    const all = (ready[kind] || []).map(item => ({ item, bad: grade(item) })).sort((a, b) => !!a.bad - !!b.bad || best(a.item, b.item) || smaller(a.item, b.item));
    let good = 0, taken = 0, bad = "", badId = "";
    for (const x of all) {
      if (taken >= qty) break;
      const use = Math.min(qtyOf(x.item), qty - taken);
      taken += use;
      if (x.bad) { if (!bad) { bad = x.bad; badId = x.item.id; } } else good += use;
      pack(x.item, use, why, x.bad || warn(x.item));
    }
    skip[kind] = Object.fromEntries(all.filter(x => left.has(x.item)).map(x => [x.item.id, x.bad || "You already have enough for this trip."]));
    if (good >= qty) return;
    const short = qty - good, reason = [why, bad || (broken(kind) ? "Yours needs repair." : ""), good ? `You have ${good} of the ${qty} needed.` : "", bad ? "" : look].filter(Boolean).join(" ");
    // Why it's missing, so a shopping list can tell "buy one" from "look at the one you have"
    const cause = /no rating|no R-value/.test(bad) ? "unrated" : bad ? "unfit" : broken(kind) ? "repair" : good ? "short" : "none", own = badId || (cause === "repair" ? gear.find(i => i.condition === "repair" && kindOf(i) === kind).id : "");
    missing.push({ id: "need:" + kind, kind, name: LABEL[kind], qty: short, essential, reason, cause, ...(own ? { ownId: own } : {}), ...source(link) });
  }
  const stay = (kind, why) => { skip[kind] = why; };
  const needIf = (test, kind, why, options, not) => test ? need(kind, { why, ...options }) : stay(kind, not);
  // Comforts come along if owned. They are never listed as missing.
  const comfort = (kind, why, qty = 1, test = !moto, not = "Space is tight on a motorcycle.") => test && ready[kind] ? need(kind, { why, qty: Math.min(qty, ready[kind].reduce((a, i) => a + qtyOf(i), 0)) }) : stay(kind, not);

  /* Shelter and sleep */
  need("tent", { essential: true, why: `Shelter for ${count(nights, "night")}.` });
  // Only a real forecast is stated as fact. Anything made colder or hotter to be safe is worded as a plan.
  const low = w.low, exact = w.source === "forecast" && w.sure && !w.padded;
  const lowText = low == null ? "The overnight low isn't known." : exact ? `Low of ${low}°F.` : `Planning for a low of ${low}°F to be safe.`;
  const highText = w.high == null ? "The high isn't known" : exact || w.padded ? `High of ${w.high}°F` : `Planning for a high of ${w.high}°F to be safe`;
  const wanted = low == null ? null : low - S.margin[sleeper];
  const blankets = (ready.blanket || []).reduce((a, i) => a + qtyOf(i), 0), credit = blankets >= n ? S.blanket : 0;
  const comfortOf = d => d.ratingF + (d.ratingType === "comfort" ? 0 : S.limitToComfort);
  const warmth = i => detail(i).ratingF == null || detail(i).ratingType === "extreme" ? Infinity : comfortOf(detail(i));
  let usesBlanket = false;
  need("bag", {
    qty: n, essential: true, why: lowText, look: low == null ? "" : `Look for a comfort rating of ${wanted}°F or lower.`,
    grade: i => {
      const d = detail(i);
      if (d.ratingF == null) return `${i.name} has no rating, so there's no telling if it's warm enough.`;
      if (d.ratingType === "extreme") return `${i.name}'s ${d.ratingF}°F is a survival rating, so it's not warm enough to count on.`;
      if (low == null || comfortOf(d) - credit <= wanted) return "";
      return `${i.name} is not warm enough. It's rated ${d.ratingF}°F${d.ratingType === "comfort" ? " for comfort" : `, which is comfortable to about ${comfortOf(d)}°F`}, and you'd want ${wanted}°F or lower.`;
    },
    // Prefer a bag that doesn't need a blanket. With no low to go on, take the warmest.
    best: (a, b) => low == null ? (warmth(a) === warmth(b) ? 0 : warmth(a) - warmth(b)) : (warmth(a) > wanted) - (warmth(b) > wanted),
    warn: i => { if (low == null) return "The low isn't known, so check it before you go."; if (warmth(i) > wanted) { usesBlanket = true; return "Only warm enough with a blanket or liner."; } return ""; },
  });
  const bagShort = missing.some(m => m.kind === "bag");
  needIf(blankets && (usesBlanket || bagShort || low == null), "blanket", usesBlanket ? "Your sleeping bag needs it to be warm enough." : "Extra warmth, since your sleeping bag may not be enough.", { qty: Math.min(n, blankets) }, "Your sleeping bag is warm enough without it.");
  const rNeeded = low == null ? null : S.padR.find(([from]) => low >= from)[1];
  need("pad", {
    qty: n, essential: true, why: low == null ? "The ground takes your heat, and the overnight low isn't known." : rNeeded ? `${lowText} That calls for a pad of R ${rNeeded} or more.` : `${lowText} Any pad will do.`,
    grade: i => !rNeeded ? "" : detail(i).rValue == null ? `${i.name} has no R-value, so there's no telling if it's warm enough.` : detail(i).rValue < rNeeded ? `${i.name} is R ${detail(i).rValue}, which isn't warm enough.` : "",
    best: (a, b) => low == null ? (detail(b).rValue ?? -1) - (detail(a).rValue ?? -1) : 0,
    warn: () => low == null ? "The low isn't known, so check it before you go." : "",
  });
  comfort("pillow", "For comfort.", n);

  /* Wind and sun */
  const gustUnknown = w.gust == null || (!w.sure && w.gust < RULES.wind.stakes);
  needIf(gustUnknown || w.gust >= RULES.wind.stakes, "stakes", gustUnknown ? "Wind isn't known for the whole trip, so plan for it." : `Gusts to ${w.gust} mph.`, { essential: true }, "No strong wind is forecast.");
  const windKind = P.kind in RULES.wind.gust ? P.kind : "coast", gustMax = RULES.wind.gust[windKind], steadyMax = RULES.wind.steady[windKind];
  if (w.gust >= gustMax || w.wind >= steadyMax) note("wind", `${w.gust >= gustMax ? `Gusts to ${w.gust} mph` : `Steady wind of ${w.wind} mph`} reach the level of a National Weather Service wind advisory here. Consider another date.`);
  const U = RULES.sun, shade = stateOf(P.shade), sunny = w.uv == null || w.uv >= U.protect, sunWhy = w.uv == null ? "UV isn't known, so plan for sun." : `UV index of ${w.uv}.`;
  needIf(sunny, "sunscreen", sunWhy, { essential: true }, `UV index is only ${w.uv}.`);
  needIf(sunny, "sunHat", sunWhy, { qty: n, essential: true }, `UV index is only ${w.uv}.`);
  const hotNoShade = shade !== "yes" && (w.high == null || w.high >= U.shadeHigh), wantShade = w.uv >= U.shade || hotNoShade;
  if (w.gust >= RULES.wind.canopy) {
    stay("canopy", `Gusts to ${w.gust} mph. That's too windy for a canopy.`);
    if (wantShade) note("shade", "You'll want shade, but it's too windy for a canopy. Plan to use the car or a natural windbreak.");
  } else needIf(wantShade, "canopy", w.uv >= U.shade ? `UV index of ${w.uv}.` : `${highText}, and ${shade === "no" ? "there's no shade at camp." : "shade at camp is unknown. Check before you go."}`, { essential: true, link: hotNoShade ? P.shade : null }, "This trip doesn't call for extra shade.");

  /* Rain, snow and cold */
  const Q = RULES.rain, snow = w.snow > 0, wet = snow || w.rain >= Q.essential || w.wet >= Q.inches, wetUnknown = !wet && (w.rain == null || !w.sure);
  needIf(wet || wetUnknown || w.rain >= Q.nice, "rainJacket", snow ? "Snow is forecast." : wetUnknown ? "Rain isn't known for the whole trip, so plan for it." : `${w.rain}% chance of rain${w.wet >= Q.inches ? `, up to ${tidy(w.wet)} inches in a day` : ""}.`,
    { qty: n, essential: wet || wetUnknown, grade: i => detail(i).waterproof === false ? `${i.name} isn't waterproof.` : "" }, "No rain is likely.");
  needIf(snow || low == null || low <= C.layers, "warmLayer", snow ? "Snow is forecast." : lowText, { qty: n, essential: true }, "The nights aren't cold enough to need it.");
  needIf(snow || low == null || low <= C.freezing, "hatGloves", snow ? "Snow is forecast." : lowText, { qty: n, essential: true }, "No freezing night is expected.");
  if (low != null && low <= C.freezing) note("freeze", `${lowText} Water can freeze, so keep some inside the ${moto ? "tent" : "tent or car"} overnight.`);
  const snowBefore = !snow && !!trip.snowBefore;
  needIf((snow || snowBefore) && !moto, "snowChains", `${snow ? "Snow is forecast." : "Snow fell or is forecast in the week before your trip."} Check the chain rules for your road.`, { essential: true }, moto ? "They don't fit a motorcycle." : "No snow is forecast.");
  if (snowBefore && moto) note("snow", "Snow fell or is forecast in the week before your trip. Roads may not be safe on a motorcycle, so check them first.");
  else if (snow && moto) note("snow", "Snow is forecast. Roads may not be safe on a motorcycle, so consider another date.");
  else if (!snow && P.kind === "mountain" && (w.snow == null || !w.sure)) note("snow", "Snow isn't known for the whole trip. Check the road and chain rules before you go.");

  /* Water */
  const water = stateOf(P.water), W = waterMath({ people: n, dog, nights, high: w.high, dogWeightLb: settings.dogWeightLb, siteWater: water });
  supply("water", "Water", W.gallons, "gallons", water === "yes" ? "Drinking water is listed at camp. Carry a day's worth in case it's off." : water === "no" ? "There's no water at camp, so carry all of it." : `Water at camp: ${CHECK} Planned as if there's none.`, W.math, P.water);
  let held = 0, noSize = "";
  for (const i of [...(ready.waterContainer || [])].sort(smaller)) {
    if (held >= W.gallons) break;
    const size = detail(i).capacityGal, use = size ? Math.min(qtyOf(i), Math.ceil((W.gallons - held) / size)) : qtyOf(i);
    if (size) held += size * use; else noSize = noSize || `${i.name} has no size entered, so it isn't counted.`;
    pack(i, use, `To carry ${count(W.gallons, "gallon")} of water.`);
  }
  stay("waterContainer", "Your other containers hold enough.");
  if (held < W.gallons) missing.push({ id: "need:waterContainer", kind: "waterContainer", name: LABEL.waterContainer, qty: 1, essential: true, cause: noSize ? "unrated" : held ? "short" : broken("waterContainer") ? "repair" : "none", ...(noSize ? { ownId: ready.waterContainer.find(i => !detail(i).capacityGal).id } : {}), reason: [`You need room for ${count(tidy(W.gallons - held), held ? "more gallon" : "gallon")}.`, held ? `Yours hold ${tidy(held)} of ${W.gallons}.` : "", noSize || (!held && broken("waterContainer") ? "Yours needs repair." : "")].filter(Boolean).join(" ") });
  comfort("waterFilter", "Water at camp isn't confirmed. A filter helps only if you find some.", 1, water === "unknown", water === "yes" ? "Drinking water is listed at camp." : "There's no water at camp to filter.");
  if (moto) note("waterWeight", `${count(W.gallons, "gallon")} of water weighs about ${Math.round(W.gallons * RULES.water.lbPerGallon)} pounds. Check your motorcycle's load limit.`);

  /* Food and cooking */
  const stoveOK = stove !== "banned", canisterIn = bring.length; // where stove gear starts in the list
  needIf(stoveOK, "stove", stove === "allowed" ? "For cooking." : `Stove rules: ${CHECK}`, { essential: stove === "allowed", link: R.stove }, "Stoves are banned.");
  needIf(stoveOK, "fuel", "For your stove.", { essential: stove === "allowed", warn: () => "Check how much is left." }, "Stoves are banned.");
  needIf(stoveOK, "cookset", "For cooking.", { essential: stove === "allowed" }, "Stoves are banned.");
  const canister = bring.slice(canisterIn).some(b => b.itemId && gear.some(i => i.id === b.itemId && kindOf(i) === "stove" && detail(i).fuel === "canister"));
  const weak = canister && low != null && low <= C.canisterBackup;
  if (canister && low != null && low <= C.canisterWarn) note("canister", `Gas canisters weaken in the cold. ${lowText} Keep the canister warm overnight.${weak ? " Bring food that needs no cooking as a backup." : ""}`);
  const cold = stove !== "allowed" || weak;
  supply("food", cold ? "Food that needs no cooking" : "Food", n * days, "person-days", stove === "banned" ? "Stoves are banned." : stove === "unknown" ? `Stove rules: ${CHECK}` : weak ? `${lowText} Your stove may not work in that cold.` : `Meals for ${count(days, "day")}.`, `${people(n)} × ${count(days, "day")} = ${n * days}`, cold ? R.stove : null);
  const storage = stateOf(P.foodStorage);
  need("foodBox", { essential: true, link: P.foodStorage, why: storage === "unknown" ? `Food storage rules: ${CHECK} Keep food closed up${moto ? "." : " in the car."}` : "Keeps food away from animals." });
  comfort("cooler", "Keeps food cold.");

  /* Fire */
  const say = { allowed: "Campfires were allowed at the last check.", banned: "Campfires are banned.", unknown: `Campfires: ${CHECK}` }[fire];
  note("fire", `${say} Fire rules change often, so confirm with ${office} before you go.`, R.fire);
  if (campfire) supply("firewood", "Firewood", nights * RULES.supplies.firewood, "bundles", "You want a campfire, and fires are allowed.", `${count(nights, "night")} × ${count(RULES.supplies.firewood, "bundle")} = ${nights * RULES.supplies.firewood}`, R.fire);
  const noFire = fire === "banned" ? "Campfires are banned." : fire === "unknown" ? `Campfires: ${CHECK}` : "You're not planning a campfire.", ring = stateOf(P.fireRing);
  needIf(campfire || stoveOK, "lighter", campfire ? "For your campfire." : "For your stove.", { essential: true }, "No stove or campfire on this trip.");
  needIf(campfire, "bucket", "To put your campfire out.", { essential: true }, noFire);
  comfort("firewood", "You want a campfire, and fires are allowed.", 1, campfire, noFire);
  needIf(campfire && ring !== "yes", "firePan", ring === "no" ? "There's no fire ring at camp." : `Fire rings: ${CHECK}`, { essential: true, link: P.fireRing }, campfire ? "Camp has a fire ring." : noFire);

  /* Light, finding your way, first aid */
  const dark = trip.darkHours;
  need("headlamp", { qty: n, essential: true, why: dark ? `About ${Math.round(dark)} hours of darkness a night.` : "For after dark." });
  needIf(dark >= RULES.light.lanternHours, "lantern", `About ${Math.round(dark)} hours of darkness a night.`, {}, "The nights aren't long enough to need it.");
  const cell = stateOf(P.cell);
  need("map", { essential: cell !== "yes", link: P.cell, why: cell === "yes" ? "In case your phone loses its signal." : cell === "no" ? "There's no cell service at camp." : `Cell service: ${CHECK}` });
  needIf(nights >= 2, "powerBank", `Keeps your phone charged for ${count(nights, "night")}.`, {}, "Your phone should last one night.");
  need("firstAid", { essential: true, why: "For every trip." });

  /* Vehicle */
  const remote = P.style !== "established";
  need("tireKit", { essential: remote || moto, why: moto ? "A motorcycle has no spare tire." : remote ? "Help may be far away." : "In case of a flat." });
  need("toolKit", { why: "For small repairs." });
  needIf(!moto, "jumper", "In case of a dead battery.", {}, "Not planned for motorcycle trips.");
  if (moto) note("road", "The app's road ratings are for a car, so check the road yourself for a motorcycle.");

  /* Camp */
  // A toilet that only campers report isn't counted on, so a few bags come along as a backup.
  const toilet = stateOf(P.toilet), bags = n * days * RULES.supplies.wagBags, backup = n * RULES.supplies.wagBagsBackup;
  if (toilet === "unknown" && P.toilet && P.toilet.campers === "yes") supply("wagBags", "Wag bags", backup, "bags", "Campers report a toilet here, but it isn't confirmed. These are a backup.", `${people(n)} × ${count(RULES.supplies.wagBagsBackup, "bag")} for the trip = ${backup}`, P.toilet);
  else if (toilet !== "yes") supply("wagBags", "Wag bags", bags, "bags", toilet === "no" ? "There's no toilet at camp." : `Toilets: ${CHECK} Planned as if there's none.`, `${people(n)} × ${count(days, "day")} × ${RULES.supplies.wagBags} = ${bags}`, P.toilet);
  else if (P.toilet.inRain && (wet || wetUnknown)) supply("wagBags", "Wag bags", backup, "bags", `${P.toilet.inRain} These are a backup.`, `${people(n)} × ${count(RULES.supplies.wagBagsBackup, "bag")} for the trip = ${backup}`, P.toilet);
  comfort("wagBag", "There may be no toilet at camp.", Infinity, toilet !== "yes", "Camp has a toilet.");
  need("trashBags", { why: "To pack out your trash." });
  comfort("chair", "For comfort.", n);
  comfort("table", "For comfort.");

  /* Dog */
  const dogRule = stateOf(R.dog), inside = !!(R.dog && R.dog.insideAtNight), noDog = "Your dog isn't coming.";
  needIf(dog, "leash", "Your dog must be leashed. Use one 6 feet or shorter.", { essential: true, link: R.dog }, noDog);
  needIf(dog, "dogBowl", "For your dog's food and water.", { essential: true }, noDog);
  needIf(dog, "dogWaste", "To clean up after your dog.", { essential: true }, noDog);
  needIf(dog && (inside || low == null || low <= C.layers), "dogBed", inside ? "Your dog must sleep in the tent or car here." : lowText, { essential: true }, dog ? "The night is warm enough without it." : noDog);
  needIf(dog && low != null && low <= C.freezing, "dogCoat", lowText, {}, dog ? "No freezing night is expected." : noDog);
  if (dog) {
    supply("dogFood", "Dog food", days, "days", "Your dog is coming.", `1 dog × ${count(days, "day")} = ${days}`);
    if (dogRule === "banned") note("dog", "Dogs aren't allowed at this camp.", R.dog);
    else if (dogRule === "unknown") note("dog", `Dogs at this camp: ${CHECK}`, R.dog);
    if (moto) note("dogRide", "Your dog is coming on a motorcycle trip. Plan a safe way to carry them.");
  }

  /* Everything not used yet */
  let unknown = 0;
  for (const [item, kind] of [...left]) {
    const torn = item.condition === "repair", why = skip[kind];
    if (!kind) unknown++;
    if (item.always) { pack(item, qtyOf(item), "You always bring this.", torn ? "It needs repair." : ""); continue; }
    leave.push({ id: "gear:" + item.id, itemId: item.id, name: item.name, qty: qtyOf(item), reason: torn ? "Needs repair, so it isn't counted." : !kind ? "Backpack doesn't know what this is for. Choose what it is, or mark it \"always bring\"." : (typeof why === "string" ? why : why && why[item.id]) || "This trip doesn't call for it." });
  }
  if (unknown) note("unknownGear", `Backpack doesn't know what ${count(unknown, "item")} ${unknown === 1 ? "is" : "are"} for, so ${unknown === 1 ? "it isn't" : "they aren't"} counted.`);

  const packed = bring.filter(b => b.itemId).map(b => [b, detail(gear.find(i => i.id === b.itemId)).weightLb]);
  const weight = { gearLb: tidy(packed.reduce((a, [b, lb]) => a + (lb || 0) * b.qty, 0)), noWeight: packed.filter(([, lb]) => lb == null).length, waterLb: Math.round(W.gallons * RULES.water.lbPerGallon) };
  missing.sort((a, b) => b.essential - a.essential);
  return { weather: w, notes, bring, missing, leave, weight };
}

return { RULES, KINDS, plan, kindOf, darkHours, waterMath, conditions };
})();
if (typeof module !== "undefined") module.exports = Backpack;
