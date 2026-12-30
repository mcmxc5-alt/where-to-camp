// The map in "Where to go". It's drawn here on the phone, so it works with no signal and nothing is sent to a map company.
// Coast, lakes, border and highways: Natural Earth (naturalearthdata.com), public domain. Small back roads aren't in it.
// Units: a thousandth of a degree of latitude, counted from the top left corner at 35.7 north, 120.2 west.
window.CampMap = (() => {
const D = {"land":"M2466 3303l-3 8-9-32 7 6 5 18zM1498 2880l-2 8-21 9-8-14-50-34-8-25-32-43-4-26-20-24-15-45-12 0 1-17 25-1 10 8 4 18 8 4 4 16 34 45 128 122-28-5-14 4zM638 2469l-4 11-28 5-60-16-19-16-9-32 13 7 25-14 29 20 30 9 23 26zM1427 2284l-72-22-1-9-25-30 57 0 30 25 1 9 18-4 27 18 20 1 43 20 1 19 30 30 5 14 14 9 4 17-5 5 5 5-18 10-41-21-40 3-34-7-21-34 2-14 10-10-10-21 0-13zM977 2224l-4 10-5 1-8-19 14-6 3 14zM1636 1972l-12 4 4 9-10-2-1-12 12-5-4-15-4 3 2 10-14 7-2-11 13-18 24-7 2 9-17 5 7 23zM4357 3779l-19-4-17-12-7-29-7-5-5 16 16 36 11 10 32 9-1459 0-32-10-3-55-10-13-60-9-20-26-8-21-9-98-30-87-22-28-15-10-36-8-12-12-78-178-16-161-10-30-14-24-19-13-29-2-2-12 17-16 12-1 3 8 16 7 37 92 7 7 10-7 1-13-15-33 1-18-12-19-36-25 2-12-29 2-24 18 1 37-15-21-2-93-22-54 8-13 7 4 5-7 5-31-18-108-9-31-10-12-20-73-33-57-122-169-73-55-49-52-67-43-34-44-40-33-47-31-41-15-41-28-93-95-22-13-30-15-17-4-10 5-18-6 17 23 1 9-6 0-8-15-6 5-10-29-28 6-12 11-6-3 4 42-9-1 5 8-12 5-53-23-6-10-19-4-14 4-9-6-13-32 27-32 3-30-44-113-32-50-51-40-102 0-7 1-4 8-57-2-33 12-5 13-11 8-38-35-70-9-127-57-25-6 16 7-5 5-19-7-63-43-3-8-7 6-36-71 1-16-19-36-7-6-12 3-29-18-26-30-18 2-32-35-11-2-14-19-14 1-15-11-18-3-39-28-10 3-35-9-50 7-25 19-21-2-46-20-37 1-7 3-3 9-8-5-20 2-10-12-26-14-30-3-44-25-68 2-35-14-55 3 0-1230 5247 0 0 3800-849 0-41-21zM138 1710l22 11 23-4 1 24 7 6 2 12-26 0-42 26-43 8-7 14-12-2-43-27-20-33 0-50 24-2 21-17 41 6 20-7 12-13 12 1 1 9-6 12 13 26zM647 1695l-18-9 21-1 23 9 23-12 6 2-27 14-28-3zM533 1706l-81 8-52 27-81 0-7-8-21 0-20-13-10-29 8-23-18-18-29-10 14-19 50 8 41 19 40-4 40 14 22 22 43 6 15-6 6-9-2-11 38-15 36 21-17 14-5 16-10 10z","lake":"M3827 2419l6 42-7 21-27 29-12 30-14 16-26 14-6 19-17-3-31-16-17-31-31-24-8-12-18-43-7-39-10-14-130-120-24-55-4-20 3-15 33-21 45-3 18 5 14 10 69 80 19 13 28 42 27 17 75 14 32 26 20 38z","border":"M5247 3485l-768-285 11-11 11-41 2-22-7-20 17-34 25-24 10-17 13-44-2000 181","big":"M2658 813l57 24 147 18 70 15 65 9 197 47 50 35 41 8 149 2 39 16 123-25 76 21 45 2 125-14 43-12 90-45 32-9 299-33 90-31 37 0 70-21 29 3 47-13 25 5 52 45 13 26 17 52 22 28 29 21 226-26 46-33 22-25 11-20 3-27-9-52 0-24 32-191 33-61 6-24M4490 3203l-104 14-63 100-14 0-18-8-14 1-1 14 4 14-10 49-7 14-19 10-5 19 0 30-4 0M5104 506l3-2M5107 504l23-16 37-3 80 16M5107 504l0-2M2468 2946l66-11 41-12M2573 2923l19-2 55 9 17-7 16-21 49-5 35-40 15-10 37-2 9 2 10 12 46 10 64-7 23 4 20 12 75 9 13 5 12 17 12 45 0 18 7 10 17 2 15-7 18 2 18 7 11 10 47 7 43 26 49 12 58 24 23-3 13-23-6-16M3411 3023l2 0M3413 3023l25-24 4-22 9-4 30 2 99-28 103-20 410-2 26 15 89 30 49 23 146-18 42-26 23-9 91 18 29-5 12 7 47 6 8 9 5 26 9 18 26 8 107 4 30 5 74-5 77 15 42-1 179-47 43-2M3413 3023l23 3 24-46 13-5M2196 1822l-2 23 33 19 15 19 7 21 13 17 0 17 22-1 14 14 57 24 33 28 77 107 47 42 39 66 3 24-33 77 13 29 1 35 8 17 1 21-9 16 24 57 30 57-3 11 22 43-12 113-29 71 2 52-5 14 9 68M2332 1480l-61 61-54 83-20 73 0 115M2332 1480l-41-38 1-14-5-19-9-18-12-7-2-22 4-9 30-10 25-23 30-47 45-80 7-27 34-40 40-61 12-28 10-49 21-34 67-71 12-51 8-12 49-7 19-26M2564 3008l9-36 3-36-4-15M2677 780l19 16 46 5 64-12 52-4 28-12 78-48 121-58 33-8 74-47 61-7 32-9 24-21 60-64 29-12 27-51 110-90 39-26 269-104 97 12 16-9 24-62 46-169M407 0l75 122 66 75 74 67 131 108 283 306 11 26 12 74 8 28 18 12 30 42-19 24 0 5 8 9 30 9 32 24 5 61 32 45 5 14 29 24 8 40 22 18 43 57 12 24 3 35 4 7 10 2 9 15 29 77 32 17 21 23 42 59 21 19 27 78 30 31 6 12 39 30 51 28 3 19 27 8 23 18 35 47 20 19 15 24 27 24 96 65 29 36 13 5 19 32 62 46 39 66 55 53-3 52 14 52 19 35 31 34 75 63 37 38 97 141 65 147 18 78 20 32 64 133 10 14M3952 3038l-5 41 47 94 27 103 29 74 13 49-6 12 4 97 28 54 26 30 54 208M1442 1404l81 15 75 40 81 33 35 49M1719 1549l22-3 54 5 22 9 44 3 12 7 49 12 51 0 7 28 13 24 3 0M2332 1480l56 54 27 40 5 62-53 74M2514 2147l10-132-15-77-37-36-41-116-14-30M1468 1673l246-25 81 0 88 40 62 0 76-15 224 7 53 17 68 12 51 47 257 5M2664 1754l10 7M2674 1761l12 9 79 2 51-7 15 12 91-5 127 22 14 7 21 21 91 68 55 34 79 35 29 25 75 20 24-5 91 24 120 16 101 0 103-16 123-27 76 1 96 26 165 61 52 11 309-2 60 5 125-43 41-2 189-35 27 4 33 15 33 9 66 6","small":"M0 1165l4-1M824 1410l23 84 22 33 45 41 65 42 72 28 74 12 90 4 120-13 64 7 20 14 26 35 84 71M1503 1769l0 56 9 33 0 21 44 29 158 3M1714 1911l0-2M2106 2237l-31-3-61-75-30-17-43-39-10-14-55-15-44-30-27-26-45-55-15-9-11-25-20-18M2648 3186l1 18 9 15-11 21 1 18-5 16-13 9-10 20-6 26 1 23 23 64 9 15 39 9 34 15 15 22 5 36 22 60 2 26 10-2 7 11 11-2 21 9 14 28 15 23 5 1 4 17 20 6 15 39 1 31 9 15-7 7 3 14M2919 3795l1 5M2379 2524l78-19 60 60 27 0 42 16 9-2M2594 2568l15-1 13 24 22 10 10 0 21 14 23-9 37 12 11-5 1 14 25 9 4 22 14-9 16 5 10-3 22-36 29 19 29 0 23-36 21-9 5 12 7-9 8 11 4 16 42 5-1-21 38 30 12-11 61-22 21-20 0-9 50-9 61 6 6-7 21-5 24-14 14-2 62 11 76 23 168 0M1692 624l48-59 43-70 18-66 13-17 32-28 8-21-8-71 10-43 86-230 0-19M2332 1299l1-142-76-268-20-86-1-23-9-22-69-292-5-55 7-27-9-15 0-34-26-17-19-40 3-15 12-16 0-24-16-45-13-21-21-8-83-115-45-28M4537 820l-36-52-23-9-6-21-4-27 3-28 7-19-3-84-4-26-12-31-49-236-6-54 5-118-3-23-10-20-25-28-1-44M4984 2037l0 353-42 101-20 92-3 27 6 79-3 40-19 43-27 33-12 23-10 33-10 60-6 7-20 7-7 16-6 36-12 11-133 3-17 9-10 64 0 31-20 13-52-9-29 7-22 15-12 70M4669 886l-26 146-14 120-11 161 0 122 48 66 48 48 53 66-5 96-38 33-1 52 11 174-45 26-1 100M1697 653l7 30-12 123-1 209 14 15 0 66 16 12 0 26 20 46-2 8-24 24-27-6-25 1-23-12-14 0-45 33-29 9-19 17-17 9-48 9-22 31-30 28-7 36M0 1176l72 0 26 10 61-1 95 33 113-9 18 3 39 21 26-3 53 3 49 11 38 22 19 6 11 29 45 23 29 29 12 2 40 29 22 11 22 2 16 13 20 4 40 21 34 28 27 15 74 4 66 31 50 10 50 32 65 7 23-14 28 0 37-18 51-5 17 0 55 16M0 985l26 12 11 23-14 22-7 78-6 18-10 12M1996 1634l119-20 21 1 36 14 66 4 112-4 70 7 79-3 44 33 65 26 19 31 37 31M1756 1916l3-12 7-9-1-23-19-76 8-38M1854 1843l99 12 13-5 11 7 44-12 18-14 28 5 17-5 23 1 42-12 47 2 82-29 72-51 17-32M1448 1412l-6 122M1443 1541l-10 48 9 30 33 59 52 61 0 64 28 31 49 14 23 26 41 4 10 7 63 19 15 12 4 10 41 0M1801 1927l142 3M5247 2010l-99 27M3471 2319l34 64 65 101 8 27 24 20 28 59 42 10 38 21 29 40 84 5 29 56 27 0-6 20-17 11 2 174M3872 2926l1 43 41 0M3324 1984l-20 1-7 8-29 0-39-15-61 0-16-24-21-16-9-14-53-25-23 0-2-45-10-14-55-39-39-16-7-7M3914 2926l0-66-7-9 1-130M3914 2927l4 92 26 8 8 12M1986 1680l-35 33-33 57-7 75M3346 1984l75 121 1 132 39 57 10 25M3439 436l-8-28-2-21 3-15-5-19-28-27-8-32-21-34-9-21-5-37-15-54-51-57-32-18-12-73M2996 1785l24-94-14-24 19-24 26-22 48-30 47-12 32-14 393-1 16 13 102 0 73 14 84 19 15 15 15 0 15-39 5-3 39 6 54 18 45 9 116 37 21-16 65-24 148-21 87 29 34 0 49-11 36-18 78-76 46-11 31-3 85 14 14 13 27 14 42-8 2 5M2508 1945l17 12 54 0 9 4 71-9 107 0 54 12 12 15 25 12 11 12 23-9 49 38 56 79 8 16 20 12 24 0 14-9 17 2 18-9 48-11 22-55 0-21-9-9 15-49M2346 2495l5-6 53-13 18-20 24-7M1731 1924l21 2M1799 1926l27 0 30 9 40 0 26-14 52 2M2698 2897l1-40 11-13 20-5M2543 2987l54-4 32-27 21-3M2657 2947l22 9 19-2M2632 3150l3-55-7-27-28-32-12-25-9-37-7-8-19-43","shields":[["8",3039,2884],["8",3583,2947],["15",2534,2350],["15",2589,883],["5",2262,2362],["10",3332,1979],["10",4093,2009],["78",2860,2629],["78",3335,2544],["74",2993,2106],["62",3415,1564],["101",1083,1516],["22",1974,1923],["86",3576,2503],["94",2698,2954],["395",2293,1016]],"towns":[["San Diego",2532,2980,1],["Oceanside",2349,2504,2],["Los Angeles",1633,1650,1],["Riverside",2332,1750,2],["Palm Springs",3044,1870,1],["El Centro",3862,2908,1],["Tijuana",2649,3170,3],["Julian",2997,2621,2],["Borrego Springs",3186,2444,2],["Idyllwild",2900,1960,3],["Joshua Tree",3237,1565,2],["Barstow",2651,804,2],["Escondido",2593,2581,3],["Alpine",2860,2865,3],["Temecula",2542,2206,3],["Big Bear Lake",2739,1456,3],["Twentynine Palms",3453,1564,3],["Brawley",3889,2721,3],["Jacumba",3340,3082,3],["Victorville",2421,1164,3]]};
const NS = "http://www.w3.org/2000/svg", U = 1000, KX = Math.cos(33.6 * Math.PI / 180), MAX = 8;
const at = (lat, lon) => [(lon + 120.2) * KX * U, (35.7 - lat) * U];
const HOME = at(32.72, -117.16); // the frame always takes in the start of the drive
const css = getComputedStyle(document.documentElement), color = k => css.getPropertyValue(k).trim();
const zoom = { k: 1, x: 0, y: 0 }; // how far in, and where. Kept while the app is open.
let base, box, list, pick;

const tag = (n, a, parent) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.append(e); return e; };
// Fits every place in the box, then applies the zoom
function frame() {
  const p = [HOME, ...list.map(c => at(c.lat, c.lon))], xs = p.map(q => q[0]), ys = p.map(q => q[1]), [w, h] = [box.clientWidth, box.clientHeight];
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.min((w - 70) / (x1 - x0 || 1), (h - 76) / (y1 - y0 || 1));
  const lim = z => (z - 1) / 2; // never drag past the edge of the first view
  zoom.x = Math.max(-lim(zoom.k) * w, Math.min(lim(zoom.k) * w, zoom.x)); zoom.y = Math.max(-lim(zoom.k) * h, Math.min(lim(zoom.k) * h, zoom.y));
  const k = s * zoom.k;
  return { k, dx: w / 2 + zoom.x - (x0 + x1) / 2 * k, dy: h / 2 + zoom.y - (y0 + y1) / 2 * k, w, h };
}
function paint() {
  const { k, dx, dy, w, h } = frame(), svg = box.firstChild, over = svg.lastChild, spot = (x, y) => [x * k + dx, y * k + dy], used = [];
  svg.firstChild.setAttribute("transform", `translate(${dx} ${dy}) scale(${k})`);
  over.textContent = "";
  const inside = ([x, y], m) => x > m && y > m && x < w - m && y < h - m, clear = b => b[0] > 3 && b[1] > 3 && b[2] < w - 3 && b[3] < h - 3 && !used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]);
  const pins = list.map(c => ({ c, p: spot(...at(c.lat, c.lon)) }));
  pins.forEach(({ p: [x, y] }) => used.push([x - 9, y - 9, x + 9, y + 9]));
  const zoomBox = [w - 62, h - 118, w, h]; used.push(zoomBox);
  // Names: the big places first, and only where there is room
  const label = (t, x, y, size, weight) => {
    const tw = t.length * size * .55;
    for (const [tx, ty, a] of [[x + 7, y, "start"], [x - 7, y, "end"], [x, y - 14, "middle"], [x, y + 14, "middle"]]) {
      const l = a === "start" ? tx - 3 : a === "end" ? tx - tw : tx - tw / 2, b = [l, ty - size * .7, l + tw + 3, ty + size * .6];
      if (!clear(b)) continue;
      used.push(b); tag("text", { x: tx, y: ty + size * .34, "text-anchor": a, "font-size": size, "font-weight": weight, class: "nm" }, over).textContent = t; return true;
    }
  };
  for (const [t, x, y, r] of [...D.towns].sort((a, b) => a[3] - b[3])) {
    if (r === 3 && zoom.k < 2) continue;
    const p = spot(x, y); if (!inside(p, 6)) continue;
    if (label(t, ...p, r === 1 ? 15 : 13.5, r === 1 ? 700 : 400)) tag("circle", { cx: p[0], cy: p[1], r: 2.6, fill: color("--i") }, over);
  }
  for (const [t, x, y] of D.shields) {
    const p = spot(x, y), sw = 10 + t.length * 7, b = [p[0] - sw / 2, p[1] - 9, p[0] + sw / 2, p[1] + 9];
    if (!inside(p, 14) || !clear(b)) continue;
    used.push(b);
    tag("rect", { x: b[0], y: b[1], width: sw, height: 18, rx: 5, fill: color("--card"), stroke: color("--soft"), "stroke-width": 1.2 }, over);
    tag("text", { x: p[0], y: p[1] + 4.3, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: color("--soft") }, over).textContent = t;
  }
  const rank = c => c.on ? 3 : c.st === "out" ? 0 : c.st === "call" ? 1 : 2;
  for (const { c, p } of pins.sort((a, b) => rank(a.c) - rank(b.c))) {
    const out = c.st === "out", g = tag("g", { "data-pin": c.id, opacity: out && !c.on ? .75 : 1 }, over);
    if (c.on) tag("circle", { cx: p[0], cy: p[1], r: 15, fill: "none", stroke: color("--i"), "stroke-width": 3 }, g);
    tag("circle", { cx: p[0], cy: p[1], r: out ? 6 : 9, fill: out ? color("--page") : c.st === "call" ? color("--ac") : color("--i"), stroke: out ? "#7d8f78" : c.st === "call" ? color("--i") : color("--card"), "stroke-width": 2 }, g);
  }
  box.classList.toggle("near", zoom.k > 1);
  const [plus, minus] = box.querySelectorAll(".z button"); plus.disabled = zoom.k >= MAX; minus.disabled = zoom.k <= 1;
}
// Zoom in or out around a point of the box, or around its middle
function zoomTo(k, px, py) {
  k = Math.max(1, Math.min(MAX, k)); const w = box.clientWidth, h = box.clientHeight, f = k / zoom.k, cx = (px ?? w / 2) - w / 2, cy = (py ?? h / 2) - h / 2;
  zoom.x = cx - (cx - zoom.x) * f; zoom.y = cy - (cy - zoom.y) * f; zoom.k = k; paint();
}
// The + button closes in on the chosen pin, or on the one nearest the middle, so it never ends up looking at empty desert
function closer() {
  const { k, dx, dy, w, h } = frame(), far = c => { const [a, b] = at(c.lat, c.lon); return Math.hypot(a * k + dx - w / 2, b * k + dy - h / 2); };
  const c = list.find(c => c.on) || [...list].sort((a, b) => far(a) - far(b))[0], [a, b] = at(c.lat, c.lon);
  zoom.x -= a * k + dx - w / 2; zoom.y -= b * k + dy - h / 2; zoomTo(zoom.k * 2);
}
// The pin nearest the finger, along with any pins it overlaps
function tap(x, y) {
  const { k, dx, dy } = frame(), far = c => { const [a, b] = at(c.lat, c.lon); return Math.hypot(a * k + dx - x, b * k + dy - y); };
  const hit = list.map(c => ({ c, d: far(c) })).filter(q => q.d <= 24).sort((a, b) => a.d - b.d);
  if (!hit.length) return;
  const xy = c => at(c.lat, c.lon).map(v => v * k), [x0, y0] = xy(hit[0].c); // the nearest, and any pin it covers
  pick(hit.filter(q => { const [a, b] = xy(q.c); return Math.hypot(a - x0, b - y0) < 16; }).map(q => q.c.id));
}
function build() {
  const svg = tag("svg", { "aria-hidden": "true" }), g = tag("g", {}, svg), line = (d, stroke, width) => tag("path", { d, fill: "none", stroke, "stroke-width": width, "stroke-linejoin": "round", "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" }, g);
  tag("path", { d: D.land, fill: "#e3e6d0", stroke: "#7fa79c", "stroke-width": 1.2, "vector-effect": "non-scaling-stroke" }, g);
  tag("path", { d: D.lake, fill: "#a9c6bd" }, g);
  line(D.border, "#8f9c84", 1.4).setAttribute("stroke-dasharray", "5 4");
  line(D.small, "#b3b58f", 2); line(D.big, "#a08f5e", 3.4);
  tag("g", {}, svg); return svg;
}
function touches() {
  const on = new Map(); let start = null, moved = false;
  const spot = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const begin = () => { const p = [...on.values()]; start = { p, x: zoom.x, y: zoom.y, k: zoom.k }; };
  box.onpointerdown = e => { if (e.target.closest("button")) return; if (!on.size) moved = false; on.set(e.pointerId, spot(e)); if (on.size > 1) moved = true; begin(); };
  box.onpointermove = e => {
    if (!on.has(e.pointerId)) return; on.set(e.pointerId, spot(e));
    const p = [...on.values()], a = start.p;
    if (p.length > 1) { const d = q => Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]), m = q => [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], [mx, my] = m(p), [ax, ay] = m(a); zoom.k = start.k; zoom.x = start.x + mx - ax; zoom.y = start.y + my - ay; return zoomTo(start.k * d(p) / (d(a) || 1), mx, my); }
    if (Math.hypot(p[0][0] - a[0][0], p[0][1] - a[0][1]) > 8) moved = true;
    if (zoom.k > 1 && moved) { zoom.x = start.x + p[0][0] - a[0][0]; zoom.y = start.y + p[0][1] - a[0][1]; paint(); }
  };
  const end = e => { if (!on.delete(e.pointerId)) return; if (!on.size && !moved && e.type === "pointerup") tap(...spot(e)); if (on.size) begin(); };
  box.onpointerup = end; box.onpointercancel = end; window.addEventListener("pointerup", end);
  // Two fingers on the map zoom the map, not the page
  box.ontouchmove = e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); };
}
// Draws the map into `el`. camps: {id, lat, lon, st, on}. onPick gets the ids of the pins that were tapped.
function draw(el, camps, onPick) {
  if (el !== box) { box = el; touches(); }
  list = camps; pick = onPick; base ??= build(); el.append(base);
  if (!el.querySelector(".z")) { const z = document.createElement("div"); z.className = "z"; z.innerHTML = '<button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button>'; const [a, b] = z.children; a.onclick = e => { e.stopPropagation(); closer(); }; b.onclick = e => { e.stopPropagation(); zoomTo(zoom.k / 2); }; el.append(z); }
  paint();
}
window.addEventListener("resize", () => { if (box && box.isConnected) paint(); });
return { draw };
})();
