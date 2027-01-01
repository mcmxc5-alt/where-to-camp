// Tests the paper copy of a locked-in trip: print.js with made-up trips. Run with: node --test .github/scripts/print.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { layout, pdf, width, bytes } = new Function(readFileSync(new URL("../../print.js", import.meta.url), "utf8") + "\n;return Print")();
const job = (title, more = {}) => ({ title, lines: ["Some words about it."], asks: [], done: false, call: false, phone: "", ...more });
const call = (phone, done = false, n = 2) => job("Call and ask,", { call: true, phone, done, lines: [], asks: Array.from({ length: n }, (_, i) => `Question ${i + 1} for ${phone}?`) });
const trip = (more = {}) => ({ name: "Test Camp", dates: "Fri, Jan 8 to Sun, Jan 10, 2027, 2 nights", leave: "2:00 PM", phones: ["760-555-0100, Test Park"], spot: "33.00000, -116.00000", water: "Not known, bring all you need", weather: ["Fri Jan 8: 66° day"], alert: "", fresh: "Forecast from today.", who: "For 1 person.",
  todo: [call("760-555-0100"), call("760-555-0199", true), job("Book a site", { done: true }), job("Check alerts")], bring: [{ name: "Tent", amount: "", done: false }, { name: "Water", amount: "6 gallons", done: true }], get: [{ name: "Fuel", amount: "", done: false }], look: [], nice: [], ...more });
const words = page => [...page.matchAll(/Td \(((?:\\.|[^\\)])*)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, "$1")).join(" ").replace(/\s+/g, " ");
const AT = "Dec 31, 2026, 6:38 PM";

test("line 11: US Letter, black and white", () => {
  const { pages } = layout(trip(), AT), file = Buffer.from(pdf(pages, "Test")).toString("latin1");
  assert.match(file, /^%PDF-1\.4/); assert.match(file, /MediaBox\[0 0 612 792\]/); assert.doesNotMatch(file, /\b(rg|RG|k|K|sc|SC|cs|CS)\n/); assert.equal(file.match(/\/Type\/Page\//g).length, 2);
  for (const o of file.matchAll(/(\d+) 0 obj\n/g)) assert.equal(+file.slice(file.indexOf("xref\n")).split("\n")[2 + +o[1]].slice(0, 10), o.index); // each object is where the file says it is
});
test("line 12: every checklist item is on page 1, ticked or not, and unanswered calls are in the black band", () => {
  const one = words(layout(trip(), AT).pages[0]);
  for (const w of ["Test Camp", "Fri, Jan 8 to Sun, Jan 10, 2027", "2:00 PM", "760-555-0100, Test Park", "33.00000, -116.00000", "66", "Book a site", "Check alerts", "Call and ask, 760-555-0199"]) assert.ok(one.includes(w), w);
  assert.match(one, /CALL FIRST, NOT DONE YET 760-555-0100 Question 1 for 760-555-0100\? Question 2/); assert.equal(one.match(/NOT DONE YET/g).length, 1);
});
test("line 13: page 2 is the packing list, with what's still to get", () => assert.match(words(layout(trip(), AT).pages[1]), /^Packing list .*What to bring Tent Water 6 gallons Still to get Fuel/));
test("line 14: unknown water and the blank lines", () => { const one = words(layout(trip(), AT).pages[0]); for (const w of ["Not known, bring all you need", "Nearest gas:", "Directions to the highway:"]) assert.ok(one.includes(w)); });
test("line 15: every page shows when it was printed", () => { for (const p of layout(trip({ bring: Array.from({ length: 150 }, (_, i) => ({ name: "Thing " + i, amount: "" })) }), AT).pages) assert.ok(words(p).includes("Printed " + AT)); });
test("line 15: what doesn't fit is named and goes on an extra page. Nothing is dropped, shrunk or off the paper", () => {
  const todo = [...Array.from({ length: 6 }, (_, i) => call("760-555-010" + i, false, 4)), ...Array.from({ length: 20 }, (_, i) => job("Job number " + i, { lines: ["A long explanation that goes on for a while. ".repeat(4)] }))], bring = Array.from({ length: 90 }, (_, i) => ({ name: `Thing ${i} ` + "with a long name ".repeat(i % 5), amount: "" }));
  const { pages, over } = layout(trip({ todo, bring }), AT), all = words(pages.join(""));
  assert.ok(pages.length > 2); assert.ok(over.front.includes("Job number 19")); assert.ok(over.back.some(n => n.startsWith("Thing 89")));
  for (let i = 0; i < 20; i++) assert.ok(all.includes("Job number " + i)); for (let i = 0; i < 90; i++) assert.ok(all.includes("Thing " + i));
  for (const p of pages) for (const m of p.matchAll(/\/(R|B) ([\d.]+) Tf ([\d.]+) ([\d.]+) Td \(((?:\\.|[^\\)])*)\)/g)) {
    const [, f, size, x, y, t] = m, end = +x + width(t.replace(/\\(.)/g, "$1").trimEnd(), +size, f === "B"); assert.ok(+size >= 10, "text size " + size); assert.ok(+x >= 36 && end <= 576.5 && +y >= 25 && +y <= 756, m[0]); }
});
test("line 15: a normal trip has nothing that doesn't fit", () => assert.deepEqual(layout(trip(), AT).over, { front: [], back: [] }));
test("accents and odd marks print, and anything that can't is named", () => {
  const d = layout(trip({ bring: [{ name: "Café “crème” ½ (big) \\ ő", amount: "" }, { name: "Stove 🔥", amount: "" }] }), AT);
  assert.deepEqual(d.lost, ["Stove 🔥"]); assert.equal(bytes("ő"), "o"); assert.equal(bytes("−5 “a”"), "-5 \x93a\x94"); assert.ok(words(d.pages[1]).includes("Stove ?"));
  assert.equal(Math.round(width(bytes("Hello World"), 1000)), 5167); // the font's real measurement
});
