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

const NAMES = { closure: "Closures", road: "Road", dog: "Dogs", fire: "Fire", camp: "Camping", booking: "Reservations", fee: "Camping fee", water: "Water", drive: "Drive", phone: "Phone", spot: "Location" };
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
  return out;
}
// One line for each answer that's different. A plan from before this was saved has nothing to compare.
function changed(was, now) {
  return Object.keys(NAMES).filter(k => was && was[k] != null && now[k] != null && was[k] !== now[k]).map(k => `${NAMES[k]}: now “${now[k]}”. It was “${was[k]}”.`);
}
return { blocked, answers, changed };
})();
if (typeof module !== "undefined") module.exports = Lock;
