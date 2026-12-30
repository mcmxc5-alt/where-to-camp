"""Makes the data line of map.js: coast, lakes, border, highways and unpaved roads near the camps.

  pip install pyarrow shapely
  python3 .github/scripts/make-map.py <folder for downloads> [Overture release]

Roads: OpenStreetMap contributors, by way of Overture Maps (ODbL, so the app must credit OpenStreetMap).
Coast, lakes and border: Natural Earth, public domain. Run it again after adding camps.
"""
import collections, json, math, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, shapely
from shapely.geometry import box, shape
from shapely.ops import linemerge, unary_union
from shapely.strtree import STRtree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
DIR = sys.argv[1]
U, KX, LON, LAT = 2000, math.cos(math.radians(33.6)), -120.2, 35.7  # map.js uses the same numbers
CAMPS = [(p["lat"], p["lon"]) for p in json.load(open(f"{ROOT}/places.json"))["places"]]
ROADS = (min(o for _, o in CAMPS) - .9, min(a for a, _ in CAMPS) - .5, max(o for _, o in CAMPS) + .9, max(a for a, _ in CAMPS) + .6)
UNPAVED = {"dirt", "gravel", "unpaved"}
NEAR_KM, CLOSE_KM = 15, 3  # named roads this near a camp, and every track this close to one

def download():
    path = f"{DIR}/roads.parquet"
    if os.path.exists(path): return pq.read_table(path)
    release = sys.argv[2] if len(sys.argv) > 2 else re.findall(r"release/([\d.-]+)/", urllib.request.urlopen("https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/").read().decode())[-1]
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY"))
    files = [f.path for f in s3.get_file_info(fs.FileSelector(f"overturemaps-us-west-2/release/{release}/theme=transportation/type=segment")) if f.size]
    x0, y0, x1, y1 = ROADS
    def groups(p):
        m = pq.ParquetFile(s3.open_input_file(p)).metadata; at = {m.schema.column(i).path: i for i in range(m.num_columns)}
        s = lambda r, k: m.row_group(r).column(at["bbox." + k]).statistics
        return [(p, r) for r in range(m.num_row_groups) if s(r, "xmin").min <= x1 and s(r, "xmax").max >= x0 and s(r, "ymin").min <= y1 and s(r, "ymax").max >= y0]
    def read(a):
        t = pq.ParquetFile(s3.open_input_file(a[0])).read_row_group(a[1], columns=["geometry", "bbox", "subtype", "class", "names", "road_surface", "access_restrictions", "routes"])
        b = t["bbox"].combine_chunks(); f = b.field
        return t.filter(pc.and_(pc.and_(pc.and_(pc.less(f("xmin"), x1), pc.greater(f("xmax"), x0)), pc.and_(pc.less(f("ymin"), y1), pc.greater(f("ymax"), y0))), pc.equal(t["subtype"].combine_chunks(), "road")))
    with ThreadPoolExecutor(16) as e: want = [g for l in e.map(groups, files) for g in l]
    with ThreadPoolExecutor(6) as e: t = pa.concat_tables(e.map(read, want))
    pq.write_table(t, path); return t

def earth(name):
    path = f"{DIR}/{name}.json"
    if not os.path.exists(path): urllib.request.urlretrieve(f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{name}.geojson", path)
    return json.load(open(path))["features"]

point = lambda c: (round((c[0] - LON) * KX * U), round((LAT - c[1]) * U))
def path(coords, close=False):
    q = []
    for c in coords:
        p = point(c)
        if not q or q[-1] != p: q.append(p)
    if len(q) < 2: return ""
    d = "M%d %dl" % q[0] + " ".join("%d %d" % (b[0] - a[0], b[1] - a[1]) for a, b in zip(q, q[1:]))
    return (d + ("z" if close else "")).replace(" -", "-")
parts = lambda g: [x for x in (g.geoms if hasattr(g, "geoms") else [g]) if x.length]
def shapes(g): return "".join(path(r.coords, True) for p in parts(g.simplify(.002)) if p.geom_type == "Polygon" for r in [p.exterior, *p.interiors])
def merged(gs):
    g = unary_union(gs); g = linemerge(g) if g.geom_type == "MultiLineString" else g
    return [l for l in parts(g) if l.geom_type == "LineString"]
def lines(gs, eps, least=0): return "".join(path(l.simplify(eps).coords) for l in merged(gs) if l.length >= least)
# The two sides of a divided highway are one line on a map this small
def single(gs, eps):
    keep = []
    for g in sorted(merged(gs), key=lambda l: -l.length):
        if keep:
            t = STRtree(keep); near = [keep[i].buffer(eps) for i in t.query(g.buffer(eps))]
            if near: g = g.difference(unary_union(near))
        keep += [x for x in parts(g) if x.length > eps * 3]
    # Taking away the second side leaves gaps, so each loose end is joined to the nearest line
    t, joins = STRtree(keep), []
    for i, l in enumerate(keep):
        for end in (shapely.Point(l.coords[0]), shapely.Point(l.coords[-1])):
            near = [keep[j] for j in t.query(end.buffer(eps * 7)) if j != i]
            if near:
                n = min(near, key=end.distance)
                if 0 < n.distance(end) <= eps * 7: joins.append(shapely.LineString([end, n.interpolate(n.project(end))]))
    return keep + joins
def km(g):
    x, y = (g.bounds[0] + g.bounds[2]) / 2, (g.bounds[1] + g.bounds[3]) / 2
    return min(math.hypot((x - o) * 92.6, (y - a) * 111) for a, o in CAMPS)

big, mid, small, named, tracks = [], [], [], collections.defaultdict(list), []
for r in download().to_pylist():
    c = r["class"]
    if c not in ("motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "track", "unknown"): continue
    if any(a["access_type"] == "denied" and not a.get("when") for a in r["access_restrictions"] or []): continue
    g = shapely.from_wkb(r["geometry"]); name = (r["names"] or {}).get("primary"); surface = ((r["road_surface"] or [{}])[0] or {}).get("value")
    if surface in UNPAVED or c == "track" and surface is None:
        d = km(g)
        if d < NEAR_KM and name: named[name].append((c, g))
        elif d < CLOSE_KM and c == "track": tracks.append(g)
    elif c in ("motorway", "trunk"): big.append(g)
    elif c in ("primary", "secondary", "tertiary") and any((q.get("network") or "").startswith("US:") and "US:CA:" not in (q.get("network") or "") for q in r["routes"] or []) or c == "primary" and km(g) < 30 and g.centroid.x > -117.1: mid.append(g)
    elif c in ("secondary", "tertiary") and name and km(g) < NEAR_KM and g.centroid.x > -117.05: small.append(g)
dirt, minor, labels = [], [], []
for name, l in named.items():
    gs = [g for _, g in l]; length = sum(g.length for g in gs) * 100
    if length < (5 if all(c == "residential" for c, _ in l) else 1.5): continue
    (dirt if length >= 7 else minor).extend(gs)
    if length >= 3:
        m = max(merged(gs), key=lambda x: x.length); p = m.interpolate(.5, normalized=True); labels.append([round(length), name, *point((p.x, p.y))])
labels = [l[1:] for l in sorted(labels, reverse=True)]

view = box(-120.2, 31.9, -113.9, 35.7)
clip = lambda n, ok=lambda q: True: [s for f in earth(n) if ok(f["properties"]) and (s := shape(f["geometry"]).buffer(0) if "Polygon" in f["geometry"]["type"] else shape(f["geometry"])).intersects(view) and (s := s.intersection(view))]
js = open(f"{ROOT}/map.js").read(); old = json.loads(re.search(r"^const D = (.*);$", js, re.M).group(1))
data = dict(land=shapes(unary_union(clip("ne_10m_land"))), lake=shapes(unary_union(clip("ne_10m_lakes", lambda q: q.get("name") == "Salton Sea"))), border=lines(clip("ne_10m_admin_0_boundary_lines_land"), .003),
  big=lines(single(big, .002), .0012), mid=lines(single(mid, .0012), .001), small=lines(single(small, .0008), .0008, .006), dirt=lines(dirt, .0006, .004), minor=lines(minor + tracks, .0006, .004), names=labels, shields=old["shields"], towns=old["towns"])
if old.get("u") != U: # towns and shields were placed on a coarser grid once
    f = U / old.get("u", 1000)
    for k in ("shields", "towns"): data[k] = [[t[0], round(t[1] * f), round(t[2] * f), *t[3:]] for t in old[k]]
data["u"] = U
print({k: len(json.dumps(v)) for k, v in data.items()})
line = "const D = " + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + ";"
open(f"{ROOT}/map.js", "w").write(re.sub(r"^const D = .*;$", lambda m: line, js, flags=re.M))
