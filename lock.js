// Locking in the chosen trip: what stops it, and what has changed since. Loaded after the logic script in index.html, and uses its functions.
// Nothing here touches the screen, so the tests can run it. The lock itself is `lock: {at}` inside the saved plan.
const Lock = (() => {
// Why this trip can't be locked in yet, or "" when it can. Only a required reservation ever stops it, and the last known answer counts
// even when the rules are out of date. `s` is {start, nights} and `booked` is whether "Book a site" is ticked.
function blocked(place, s, booked, data, today) {
  const r = rule(data, place.booking);
  if (booked || bookingState(r, s) !== "required") return "";
  const todo = "Once you've booked, tick “Book a site” under Don't forget.";
  if (ruleOK("booking", r, data, today).ok) return "You need a reservation here. " + todo;
  const old = staleDays(data, today) > 10;
  return `${old ? `The rules are out of date. They were last checked ${nice(data.checkedOn, true)}.` : "The reservation rule isn't confirmed right now."} The last known answer was “reservation required”. ${todo}`;
}

const NAMES = { closure: "Closures", yearShut: "Yearly closures", road: "Road", roadType: "Road type", dog: "Dogs", dogInside: "Dog in the tent at night", fire: "Fire", yearFire: "Yearly fire rules", permit: "Campfire permit", camp: "Camping", booking: "Reservations", fee: "Camping fee", entry: "Entry fee",
  water: "Water", toilet: "Toilets", ring: "Fire rings", food: "Food storage", catch: "The catch", drive: "Drive", phone: "Phone", office: "Office", closurePhone: "Phone for closures", roadPhone: "Phone for the road", dogPhone: "Phone for dog rules", firePhone: "Phone for fire rules", spot: "Location" };
// What's known about the place, in short answers that can be compared later. Each is the answer on the day the rules were last checked,
// so rules going out of date never looks like the place changing.
function answers(place, s, data) {
  const on = data.checkedOn, out = {}, say = k => headline(k, rule(data, place[k]), data, on).text, fee = rule(data, place.fee), w = place.site && place.site.water;
  for (const k of ["closure", "road", "dog", "fire"]) out[k] = say(k);
  if (place.camp) out.camp = say("camp");
  out.booking = bookText(rule(data, place.booking), s, data, on).text;
  out.fee = !fee || fee.min == null ? "Unknown" : (fee.max === 0 ? "Free" : `$${fee.min}${fee.max !== fee.min ? " to $" + fee.max : ""} a night`) + (ruleOK("fee", fee, data, on).ok ? "" : ", not confirmed");
  out.water = !w || w.state === "unknown" ? "Not known" : w.state === "yes" ? "Drinking water" : "None";
  out.drive = hours(place.driveMin); out.phone = place.phone; out.spot = place.lat.toFixed(5) + ", " + place.lon.toFixed(5);
  const years = k => ((rule(data, place[k]) || {}).yearly || []).map(y => y.text).join(" ") || "None known", have = (k, yes, no) => { const x = place.site && place.site[k]; return x && x.state === "yes" ? yes : x && x.state === "no" ? no : "Not known"; }, pm = place.permit || {};
  out.yearShut = years("closure"); out.yearFire = years("fire"); out.roadType = ROAD_NAMES[place.roadLabel] || "Not described"; out.catch = place.catch || "None"; out.office = place.office || "Not known";
  out.permit = pm.needed === "no" ? "Not needed" : pm.needed === "yes" ? "Needed" : pm.covered === false ? "Not confirmed, and the California permit doesn't cover it" : "Not confirmed, may be needed";
  out.entry = fee && fee.entry ? "$" + fee.entry : "None known"; out.toilet = have("toilet", "Yes", "None"); out.ring = have("fireRing", "Yes", "None"); out.food = have("foodStorage", "Required", "No rule"); out.dogInside = have("dogInside", "Required", "Not required");
  for (const k of ["closure", "road", "dog", "fire"]) { const r = rule(data, place[k]); out[k + "Phone"] = r && r.phone && r.phone !== place.phone ? r.phone : "The office"; }
  return out;
}
// One line for each answer that's different. A plan from before this was saved has nothing to compare.
function changed(was, now) {
  return Object.keys(NAMES).filter(k => was && was[k] != null && now[k] != null && was[k] !== now[k]).map(k => `${NAMES[k]}: now “${now[k]}”. It was “${was[k]}”.`);
}

/* A ticked call. The tick belongs to the questions that were there when it was ticked, and to the answers the app had then. Anything that comes up
   later is new, and stands out as not asked. A question is {q, topics, causes}: the topics it's about, and the weather behind it, if any.
   The note kept with the tick is {asked: [], was: {topic: []}}. Ticking again adds to it, so a forecast that goes back and forth asks only once. */
const WEATHER = ["past", "coming", "snow"]; // real rain or snow. A forecast that isn't there yet is the same question, not news
const keysOf = x => [x.q, ...x.causes.filter(c => WEATHER.includes(c)).map(c => x.q + "|" + c)];
// The answers that reopen a call when they change: {topic: {kind, text, ok, name}}
function topics(place, s, data) {
  const a = answers(place, s, data), on = data.checkedOn, ok = k => headline(k, rule(data, place[k]), data, on).ok, cl = rule(data, place.closure);
  const yearly = t => t === "None known" ? "" : t;
  return {
    closure: { name: "Closures", kind: yearly(a.yearShut), text: a.closure, ok: ok("closure") && !yearlyShut(cl, s, "closed") && !yearlyShut(cl, s, "part") },
    road: { name: "The road", kind: a.roadType, text: a.road, ok: ok("road") && !carRoad(place, data) }, dog: { name: "Dogs", kind: "", text: a.dog, ok: ok("dog") },
    fire: { name: "Fire rules", kind: yearly(a.yearFire), text: a.fire, ok: ok("fire") && !yearlyBan(rule(data, place.fire), s) },
    booking: { name: "Reservations", kind: "", text: a.booking, ok: bookText(rule(data, place.booking), s, data, on).ok },
  };
}
const stamp = t => t.kind + "|" + t.text;
function note(questions, now, old) {
  const was = {}; for (const k in now) was[k] = [...new Set([...(old && old.was[k] || []), stamp(now[k])])].sort((a, b) => (a === stamp(now[k])) - (b === stamp(now[k]))); // the latest goes last
  return { asked: [...new Set([...(old ? old.asked : []), ...questions.flatMap(keysOf)])], was };
}
function since(questions, note, now) {
  const moved = Object.keys(now).filter(k => { const t = now[k], was = note.was[k]; if (!was || was.includes(stamp(t))) return false;
    return !(t.ok && was[was.length - 1].startsWith(t.kind + "|Not confirmed")); }); // confirmed as fine since then, so there's nothing left to ask
  const isNew = x => keysOf(x).some(k => !note.asked.includes(k)) || x.topics.some(k => moved.includes(k)), q = x => x.q;
  const fresh = questions.filter(isNew), bare = moved.filter(k => !fresh.some(x => x.topics.includes(k)));
  return { fresh: [...fresh.map(q), ...bare.map(k => { const t = now[k]; return `${t.name}: the app now says “${[t.kind, t.text].filter(Boolean).join(". ")}”. Is that right for my dates?`; })], answered: questions.filter(x => !isNew(x)).map(q) };
}
return { blocked, answers, changed, topics, note, since, keysOf };
})();
if (typeof module !== "undefined") module.exports = Lock;
