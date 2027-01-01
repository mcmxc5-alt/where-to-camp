// Backup camps and the message to send home. Loaded after the logic script in index.html, and uses its functions.
// Nothing here touches the screen, so the tests can run it.
const Extras = (() => {
const NEAR_MILES = 60;    // how far away a backup should be, unless nothing is this close
const COMPARABLE_MILES = 20; // how much farther we'd go so that one closure can't shut both camps

const located = p => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
// Straight-line miles. The app has no camp-to-camp drive times, so the real drive is always longer than this.
function straightMiles(a, b) {
  const rad = Math.PI / 180, x = Math.sin((b.lat - a.lat) * rad / 2), y = Math.sin((b.lon - a.lon) * rad / 2);
  return 2 * 3959 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * y * y));
}
// Could one closure shut both? Yes if they share a closure rule, the page it comes from, or a park office.
function sharedRisk(a, b, data) {
  const x = rule(data, a.closure), y = rule(data, b.closure);
  return !!(x && y && (x === y || x.source && x.source === y.source)) || !!a.office && a.office === b.office;
}
// Can you turn up late in the day with no booking? "sure", "maybe" or "no"
function turnUp(r, s, data, today) {
  const b = bookingState(r, s);
  if (b === "required") return "no";
  // Some rules only say in words that a same-day arrival won't work
  if (b === "bookable" && /at least 24 hours|booking is necessary/i.test(r.meaning || "")) return "no";
  return (b === "first" || b === "optional") && ruleOK("booking", r, data, today).ok ? "sure" : "maybe";
}
// bookText's answer, reworded only where it wouldn't make sense without the "Reservations" label beside it
function why(r, s, data, today) {
  const { text, ok } = bookText(r, s, data, today);
  if (ok) return /^optional/i.test(text) ? "Reservation optional, if there's space" : text;
  if (text === "Not confirmed") return "Reservation rules not confirmed. Ask when you call";
  return text === "Not confirmed. No sites to book" ? "Reservation rules not confirmed. No marked sites to book" : text;
}

// Up to two other places for the same trip, in case the chosen camp is full or closed.
// miles is a straight line, rounded to 5 and never shown as 0.
function backups(data, fc, s, today, id) {
  const chosen = data.places.find(p => p.id === id);
  if (!located(chosen) || !s || !s.start) return [];
  const res = evaluate(data, fc, s, today);
  const usable = list => list.filter(x => x.place.id !== id && located(x.place) && !x.check.some(c => c.cause === "later")).map(x => {
    const r = rule(data, x.place.booking), turn = turnUp(r, s, data, today);
    return { place: x.place, status: status(x), far: straightMiles(chosen, x.place), turn, why: why(r, s, data, today),
      // Confirmed as open comes first, then confirmed walk-in, then distance
      rank: (x.check.some(c => c.kind === "Closure") ? 2 : 0) + (turn === "sure" ? 0 : 1) };
  }).filter(x => x.turn !== "no");
  // A place that only needs a call is used when nothing better exists at any distance
  let pool = usable([...res.fits, ...res.wait]);
  if (!pool.length) pool = usable(res.check);
  const near = pool.filter(x => x.far <= NEAR_MILES);
  const list = (near.length ? near : pool).sort((a, b) => a.rank - b.rank || a.far - b.far), picks = list.slice(0, 2);
  // One closure can shut a whole park, so try to have one backup it wouldn't touch
  if (picks.length === 2 && picks.every(x => sharedRisk(chosen, x.place, data))) {
    const other = list.find(x => !sharedRisk(chosen, x.place, data) && x.rank <= picks[1].rank && x.far <= picks[1].far + COMPARABLE_MILES);
    if (other) picks[1] = other;
  }
  return picks.map(x => ({ place: x.place, status: x.status, miles: Math.max(5, Math.round(x.far / 5) * 5), why: x.why }));
}

// Which places win a row when they're compared. Each entry is [lowest, highest] and smaller is better, null when it isn't known,
// or undefined for a place that's ruled out. Nobody wins unless everything still in the running is known, and overlapping ranges are a draw.
function best(list) {
  const run = list.filter(x => x !== undefined);
  if (run.length < 2 || run.some(x => !x || !x.every(Number.isFinite))) return list.map(() => false);
  return list.map(x => !!x && run.every(y => y === x || x[1] <= y[0]) && run.some(y => y[0] > x[1]));
}

// What's known about phone signal. Campers' reports are unofficial, so they're never stated as fact.
function signal(place) {
  if (/^none$/i.test(place.cell || "")) return "Phone signal: none at camp.";
  if (place.cell && !/^unknown$/i.test(place.cell)) return "Phone signal: " + place.cell + ".";
  const line = ((place.camper && place.camper.items) || []).find(t => /^cell:/i.test(t) && !/no reports/i.test(t));
  return line ? "Phone signal: not officially known. Campers report: " + line.replace(/^cell:\s*/i, "").replace(/\.$/, "") + "." : "Phone signal: not known, so we may be out of reach.";
}
// The text to send to friends or whoever's at home. Anything missing is left out.
function message(data, plan) {
  const { place, start, nights, leaveBy, dark, from } = plan, lines = [];
  const end = start && nights ? addDays(start, nights) : null;
  lines.push("Camping at " + place.name + (place.area ? ", " + place.area : "") + ".");
  if (start) lines.push(end ? nice(start) + " to " + nice(end) + " (" + nights + (nights === 1 ? " night" : " nights") + ")." : "Starting " + nice(start) + ".");
  const go = [leaveBy && "Leave " + (from ? from + " " : "") + "by " + leaveBy + ".", dark && "It gets dark at " + dark + "."].filter(Boolean);
  if (go.length) lines.push(go.join(" "));
  if (located(place)) lines.push("Map: https://www.google.com/maps/search/?api=1&query=" + place.lat + "," + place.lon);
  const office = [place.office, place.phone].filter(Boolean).join(", ");
  if (office) lines.push("Office: " + office + ".");
  lines.push(signal(place));
  if (end) lines.push("Expected home: " + nice(end) + ".");
  return lines.join("\n").replace(/\s*\u2014\s*/g, ", ");
}

return { best, backups, message };
})();
if (typeof module !== "undefined") module.exports = Extras;
