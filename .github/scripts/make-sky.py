# Builds the star list inside sky.js from the d3-celestial data files (BSD 3-Clause, Olaf Frohn).
# Run: python3 .github/scripts/make-sky.py <folder with stars.6.json, starnames.json, constellations.json, constellations.lines.json>
import json, sys, re, pathlib
d = pathlib.Path(sys.argv[1]); L = lambda f: json.load(open(d / f))
names = L("starnames.json")
stars = []
for f in L("stars.6.json")["features"]:
    m = f["properties"]["mag"]
    if m > 4.6: continue
    ra, dec = f["geometry"]["coordinates"]
    try: bv = round(float(f["properties"]["bv"]) * 10)
    except ValueError: bv = 6
    n = names.get(str(f["id"]), {}).get("name", "") if m <= 1.3 else ""
    stars.append([round(ra % 360, 1), round(dec, 1), round(m * 10), bv] + ([n] if n else []))
stars.sort(key=lambda s: s[2])
lines = [[[round(x % 360, 1), round(y, 1)] for x, y in seg] for f in L("constellations.lines.json")["features"] for seg in f["geometry"]["coordinates"]]
KEEP = "Ori UMa Cas Sco Cyg Leo Tau Gem CMa Lyr Aql Sgr Peg And Boo Vir Per Aur UMi Crv Cen CMi Ari Psc Aqr Cap Lib Cnc Her Dra Cep Oph Eri Hya".split()
EN = {"UMa": "Big Dipper", "UMi": "Little Dipper"}
cons = [[EN.get(f["id"], f["properties"]["name"]), round(f["geometry"]["coordinates"][0] % 360, 1), round(f["geometry"]["coordinates"][1], 1)] for f in L("constellations.json")["features"] if f["id"] in KEEP]
out = "const SKY=" + json.dumps({"stars": stars, "lines": lines, "cons": cons}, separators=(",", ":"), ensure_ascii=False) + ";"
p = pathlib.Path(__file__).resolve().parents[2] / "sky.js"; t = p.read_text()
p.write_text(re.sub(r"const SKY=.*?;\n", lambda m: out + "\n", t, count=1, flags=re.S))
print(len(stars), "stars,", len(lines), "lines,", len(out), "bytes")
