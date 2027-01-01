// The paper copy of a locked-in trip: two US Letter pages as a PDF, made on the phone with no library. Loaded after the main script, like the other files.
// A PDF, because printing straight from a home screen app does nothing on some iPhones (tried on iOS 27.2). The share sheet has Print in it.
// Nothing here touches the screen, so the tests can run it. All text is measured first: nothing is shrunk or cut, and what doesn't fit is named.
const Print = (() => {
const W = 612, H = 792, EDGE = 42, WIDE = W - 2 * EDGE, FLOOR = H - 62; // points, 72 to an inch. FLOOR is where the text has to stop, above the foot of the page
const TEXT = 11, SMALL = 10, LEAD = 14;
// Widths of every character in the two fonts a PDF can always use, in thousandths of the text size
const WIDTHS = [
  "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 350 556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222 222 333 333 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500",
  "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 350 556 350 278 556 500 1000 556 556 333 1000 667 333 1000 350 611 350 350 278 278 500 500 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556",
].map(t => t.split(" ").map(Number));
// The characters those fonts have beyond plain Latin-1, in order from 0x80
const EXTRA = "€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ", SWAP = { "\u2212": "-", "\u202f": " ", "\u2009": " ", "\u00a0": " ", "\u2010": "-", "\u2011": "-", "\u2032": "'", "\u2033": '"' };
// One byte per character. A letter with an accent the font lacks loses the accent. Anything else becomes "?" and is reported.
function bytes(text, lost) {
  let out = "";
  for (let ch of String(text).normalize("NFC")) {
    ch = SWAP[ch] ?? ch; const n = ch.codePointAt(0), at = EXTRA.indexOf(ch);
    if (n < 32 || n === 0x200d || n >= 0xfe00 && n <= 0xfe0f) { if (n < 32) out += " "; continue; }
    if (n < 127 || n > 160 && n < 256) out += ch;
    else if (at >= 0) out += String.fromCharCode(0x80 + at);
    else { const plain = ch.normalize("NFD")[0]; if (/[A-Za-z]/.test(plain)) out += plain; else { out += "?"; if (lost) lost.add(text); } }
  }
  return out;
}
const width = (b, size, bold) => { let n = 0; for (let i = 0; i < b.length; i++) n += WIDTHS[bold ? 1 : 0][b.charCodeAt(i) - 32] || 0; return n * size / 1000; };

const num = n => String(Math.round(n * 100) / 100);
const word = (x, y, size, b, bold, white) => b ? `${white ? "1 g " : ""}BT /${bold ? "B" : "R"} ${size} Tf ${num(x)} ${num(H - y)} Td (${b.replace(/[\\()]/g, "\\$&")}) Tj ET${white ? " 0 g" : ""}\n` : "";
const line = (x1, y, x2, w = .75) => `${w} w ${num(x1)} ${num(H - y)} m ${num(x2)} ${num(H - y)} l S\n`;
const frame = (x, y, w, h, t) => `${t} w ${num(x)} ${num(H - y - h)} ${num(w)} ${num(h)} re S\n`, block = (x, y, w, h) => `${num(x)} ${num(H - y - h)} ${num(w)} ${num(h)} re f\n`;
const tickBox = (x, y, on) => frame(x, y - 9, 10, 10, 1) + (on ? `1.8 w ${num(x + 2)} ${num(H - y + 4)} m ${num(x + 4.3)} ${num(H - y + 1.6)} l ${num(x + 8.3)} ${num(H - y + 7)} l S\n` : "");

// Splits runs of text, [{t, b}], into lines no wider than `wide`. A word too long for a line carries on in the next one.
function wrap(runs, size, wide, lost) {
  const lines = [[]]; let used = 0;
  const put = (t, b) => { const w = width(t, size, b), now = lines[lines.length - 1], last = now[now.length - 1]; if (last && last.b === b) last.t += t; else now.push({ t, b }); used += w; };
  for (const r of runs) for (let w of bytes(r.t, lost).split(/(?<= )/)) {
    if (used && used + width(w.trimEnd(), size, r.b) > wide) { lines.push([]); used = 0; }
    while (width(w.trimEnd(), size, r.b) > wide) { let n = 1; while (width(w.slice(0, n + 1), size, r.b) <= wide) n++; put(w.slice(0, n), r.b); w = w.slice(n); lines.push([]); used = 0; }
    put(w, !!r.b);
  }
  return lines;
}
const drawLines = (lines, x, y, size, gap = LEAD) => lines.map((l, i) => { let at = x; return l.map(r => { const o = word(at, y + i * gap, size, r.t, r.b); at += width(r.t, size, r.b); return o; }).join(""); }).join("");

/* A page is a list of pieces, each {name, h, draw(x, top)}. They go down the page in order, in one or more columns. Once one doesn't fit, it and
   everything after it go on extra pages, and their names are handed back so the app can say so before anything is printed. */
function flow(pieces, first, again, columns) {
  const pages = [], spill = [], wide = (WIDE - 24 * (columns - 1)) / columns; let head = first, col = 0, y = head.h, out = head.draw(), fresh = true;
  const turn = () => { if (++col < columns) { y = head.h; fresh = true; return; } pages.push(out); head = again; col = 0; y = head.h; out = head.draw(); fresh = true; };
  pieces.forEach((p, i) => {
    const next = pieces[i + 1], need = p.h + (p.heading && next ? next.h : 0);
    while (y + need > FLOOR && !fresh) turn();
    out += p.draw(EDGE + col * (wide + 24), y); y += p.h; fresh = false;
    if (pages.length && p.name) spill.push(p.name);
  });
  pages.push(out); return { pages, spill };
}
const title = (main, sub, lost) => { const a = wrap([{ t: main, b: true }], 20, WIDE, lost), b = wrap([{ t: sub }], TEXT, WIDE, lost); return { h: EDGE + 18 + a.length * 23 + b.length * LEAD + 4, draw: () => drawLines(a, EDGE, EDGE + 16, 20, 23) + drawLines(b, EDGE, EDGE + 16 + a.length * 23 - 3, TEXT) + line(EDGE, EDGE + 16 + a.length * 23 + b.length * LEAD - 8, W - EDGE, 1.5) }; };
// A label on the left and its answer on the right
const fact = (label, text, lost) => { const L = [].concat(text).flatMap(t => wrap([{ t }], TEXT, WIDE - 92, lost)); return { name: label, h: L.length * LEAD + 5, draw: (x, y) => word(x, y + 11, TEXT, bytes(label), true) + drawLines(L, x + 92, y + 11, TEXT) }; };
const blanks = (label, lines) => { const at = width(bytes(label), TEXT, true) + 8; return { name: label, h: lines * 24 + 2, draw: (x, y) => word(x, y + 20, TEXT, bytes(label), true) + Array.from({ length: lines }, (_, i) => line(i ? x : x + at, y + 22 + i * 24, x + WIDE)).join("") }; };
// A call that hasn't been made: a heavy box with a black band, and a line to write each answer on
function callBox(job, lost) {
  const wide = WIDE - 20, band = bytes(`CALL FIRST, NOT DONE YET`), tel = bytes(job.phone), asks = job.asks.map(t => { const L = wrap([{ t }], TEXT, wide, lost), end = width(L[L.length - 1].map(r => r.t).join(""), TEXT) + 8, room = wide - end >= 150; return { L, end, room, h: L.length * LEAD + (room ? 7 : 25) }; });
  return { name: `${job.title} ${job.phone}`, h: 26 + asks.reduce((a, q) => a + q.h, 0) + 12, draw: (x, y) => {
    let o = frame(x, y, WIDE, 26 + asks.reduce((a, q) => a + q.h, 0) + 2, 2.5) + block(x, y, WIDE, 21) + word(x + 10, y + 15, 12, band, true, true) + word(x + WIDE - 10 - width(tel, 12, true), y + 15, 12, tel, true, true), at = y + 26;
    for (const q of asks) { const end = at + q.L.length * LEAD; o += drawLines(q.L, x + 10, at + 12, TEXT) + (q.room ? line(x + 10 + q.end, end, x + WIDE - 10) : line(x + 10, end + 18, x + WIDE - 10)); at += q.h; }
    return o; } };
}
const jobRow = (job, lost) => { const L = wrap([{ t: job.title + (job.phone ? " " + job.phone : "") + ". ", b: true }, { t: [...(job.asks || []), ...(job.lines || [])].join(" ") }], TEXT, WIDE - 18, lost); return { name: job.title, h: L.length * LEAD + 5, draw: (x, y) => tickBox(x, y + 11, job.done) + drawLines(L, x + 18, y + 11, TEXT) }; };
const heading = t => ({ heading: true, h: 24, draw: (x, y) => word(x, y + 17, 13, bytes(t), true) });
const packRow = (r, wide, lost) => { const L = wrap([{ t: r.name }, ...(r.amount ? [{ t: "  " + r.amount, b: true }] : [])], TEXT, wide - 18, lost); return { name: r.name, h: L.length * LEAD + 6, draw: (x, y) => tickBox(x, y + 11, r.done) + drawLines(L, x + 18, y + 11, TEXT) }; };

/* Lays out the whole trip. `trip` is plain words, put together in index.html:
   {name, dates, leave, phones: [], spot, water, weather: [], alert, fresh, todo: [{title, lines, done, call, phone, asks}], who, bring, get, look, nice: [{name, amount, done}]}
   Gives back {pages, over: {front, back}, lost}. `over` names what didn't fit on page 1 or on the packing page and went on an extra page. */
function layout(trip, printed) {
  const lost = new Set(), waiting = trip.todo.filter(j => j.call && !j.done), rest = trip.todo.filter(j => !(j.call && !j.done)), col = (WIDE - 24) / 2;
  const front = [
    ...(trip.alert ? [(L => ({ name: "Warning", h: L.length * LEAD + 20, draw: (x, y) => frame(x, y, WIDE, L.length * LEAD + 10, 2.5) + drawLines(L, x + 10, y + 15, TEXT) }))(wrap([{ t: trip.alert, b: true }], TEXT, WIDE - 20, lost))] : []),
    ...waiting.map(j => callBox(j, lost)),
    fact("Leave by", trip.leave, lost), fact("Phone", trip.phones, lost), fact("Coordinates", trip.spot, lost), fact("Water at camp", trip.water, lost), fact("Weather", trip.weather, lost),
    blanks("Nearest gas:", 1), blanks("Directions to the highway:", 2),
    heading("Don't forget"), ...rest.map(j => jobRow(j, lost)),
  ];
  const group = (t, rows) => rows.length ? [heading(t), ...rows.map(r => packRow(r, col, lost))] : [];
  const back = [...group("What to bring", trip.bring), ...group("Still to get", trip.get), ...group("Yours, but check it first", trip.look), ...group("Nice to have", trip.nice)];
  const a = flow(front, title(trip.name, trip.dates, lost), title(trip.name + ", more", trip.dates, lost), 1);
  const b = flow(back, title("Packing list", `${trip.name}, ${trip.dates}. ${trip.who}`, lost), title("Packing list, more", trip.name, lost), 2);
  const pages = [...a.pages, ...b.pages], foot = bytes("Printed " + printed), small = wrap([{ t: trip.fresh }], SMALL, WIDE, lost);
  return { over: { front: a.spill, back: b.spill }, lost: [...lost], pages: pages.map((p, i) => { const n = bytes(`Page ${i + 1} of ${pages.length}`); return p + line(EDGE, H - 54, W - EDGE) + (i ? "" : drawLines(small.slice(0, 1), EDGE, H - 42, SMALL)) + word(EDGE, H - (i ? 42 : 29), SMALL, foot, true) + word(W - EDGE - width(n, SMALL), H - (i ? 42 : 29), SMALL, n); }) };
}

// The file itself. Black on white only.
function pdf(pages, name) {
  const n = pages.length, objects = ["<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Kids[${pages.map((_, i) => `${6 + i} 0 R`).join(" ")}]/Count ${n}>>`, ...["Helvetica", "Helvetica-Bold"].map(f => `<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`), `<</Title(${bytes(name).replace(/[\\()]/g, "\\$&")})>>`,
    ...pages.map((_, i) => `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</R 3 0 R/B 4 0 R>>>>/Contents ${6 + n + i} 0 R>>`), ...pages.map(c => `<</Length ${c.length}>>stream\n${c}endstream`)];
  let s = "%PDF-1.4\n"; const at = objects.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), x = s.length;
  s += `xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${at.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
return { layout, pdf, width, bytes };
})();
if (typeof module !== "undefined") module.exports = Print;
