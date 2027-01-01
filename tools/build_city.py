"""指定範囲の OSM XML と熊本市の CityGML から city.js を作る。"""

import sys
import xml.etree.ElementTree as ET

root = ET.parse(sys.argv[1])
tags = lambda w: {e.get("k"): e.get("v") for e in w.findall("tag")}
N = {
    n.get("id"): (
        (float(n.get("lon")) - 130.7130651) * 93465,
        (float(n.get("lat")) - 32.802176) * 111195,
    )
    for n in root.findall("node")
}
ways = [
    (tags(w), [N[e.get("ref")] for e in w.findall("nd")]) for w in root.findall("way")
]
import glob, math, re
from city_data import read_city, write_city
from shapely.geometry import box, Polygon, LineString, Point

import json
from pathlib import Path

# 範囲と今ある件数は tools/area_state.json が正。直書きしない。
state = json.loads((Path(__file__).parent / "area_state.json").read_text(encoding="utf8"))
old = box(*state["old_extent"])
extent = state["extent"]
bounds = box(*extent).difference(old)
roads = []
road_names = {}
signals = []
S = {
    N[n.get("id")]
    for n in root.findall("node")
    if tags(n).get("highway") == "traffic_signals"
}


def flat(line):
    return [round(v, 1) for p in line.coords for v in p]


# 水道町から北の上下線。車線数と折れ点は OSM、幅の指定がなければ通常の車線幅。
route3 = []
for way, (t, g) in zip(root.findall("way"), ways):
    k = t.get("highway", "").replace("_link", "")
    if k not in [
        "trunk",
        "primary",
        "secondary",
        "tertiary",
        "unclassified",
        "residential",
        "service",
    ]:
        continue
    if any(
        t.get(a) in ("no", "private")
        for a in ("access", "motor_vehicle", "motorcar", "vehicle")
    ):
        continue
    one = t.get("oneway") in ("yes", "-1")
    if t.get("oneway") == "-1":
        g.reverse()
    w = dict(primary=10, trunk=10, secondary=8, tertiary=8, service=3.6).get(k, 5)
    if t.get("lanes", "").isdigit():
        w = min(w, max(3.5, 3.2 * int(t["lanes"])))
    if re.fullmatch(r"\d+(\.\d+)?", t.get("width", "")):
        w = float(t["width"])
    line = LineString(g).intersection(bounds)
    for l in getattr(line, "geoms", [line]):
        if l.length and isinstance(l, LineString):
            if way.get("id") in ("673582663", "673582664"):
                route3.append(len(roads))
            name = t.get("name", "").split("（")[0]
            # 水道町から市役所前までの上下線と、そこから辛島町へ曲がる区間。
            if way.get("id") in ("24768317", "66444559"):
                name = "通町筋"
            elif way.get("id") in ("1338538544", "1338765350"):
                name = "電車通り"
            if name:
                road_names[len(roads)] = name
            roads.append([round(w, 1), *flat(l)])
    for i, p in enumerate(g):
        if p not in S or not bounds.contains(Point(p)):
            continue
        for j in (-1, 1):
            if j == 1 and one or not 0 <= i + j < len(g):
                continue
            q = g[i + j]
            if q in S and math.dist(p, q) < 25:
                continue
            a = math.atan2(q[0] - p[0], p[1] - q[1])
            signals.append(
                [*map(lambda v: round(v, 1), p), round(a, 4), round(w, 1), int(one)]
            )

B = []
files = glob.glob(sys.argv[2] + "/*_bldg_6697_op.gml") if len(sys.argv) > 2 else []
for f in sorted(files):
    for _, b in ET.iterparse(f):
        if not b.tag.endswith("}Building"):
            continue
        l = b.find(".//{*}lod0FootPrint//{*}exterior//{*}posList")
        h = b.findtext("{*}measuredHeight")
        if l is None or not h:
            continue
        a = list(map(float, l.text.split()))
        p = Polygon(
            [
                ((x - 130.7130651) * 93465, (y - 32.802176) * 111195)
                for y, x in zip(a[::3], a[1::3])
            ]
        )
        b.clear()
        if bounds.contains(p.centroid) and p.is_valid and p.area > 20:
            B.append((p, float(h)))
# 配布停止時は OSM の輪郭を使う。連絡通路の屋根は建物にしない。
if not B:
    for t, g in ways:
        if t.get("building", "no") in ("no", "roof") or g[0] != g[-1]:
            continue
        p = Polygon(g)
        if not p.is_valid or p.area <= 20 or not bounds.contains(p.centroid):
            continue
        h = t.get("height", "")
        if not re.fullmatch(r"\d+(\.\d+)?", h):
            levels = t.get("building:levels", "")
            h = int(levels)*3.3 if levels.isdigit() else (12 if p.area > 1000 else 7)
        B.append((p, float(h)))
# v57 の道路番号・建物の順番・色を固定して外側だけ追加。
base = read_city()
for key, count in state["counts"].items():
    base[key] = base[key][:count]
base["bounds"] = extent
offset = len(base["roads"])
base["roadNames"] = {k: v for k, v in base["roadNames"].items() if int(k) < offset}
base["roadNames"].update({i + offset: name for i, name in road_names.items()})
base["route3"].extend(i + offset for i in route3)
base["roads"].extend(roads)
base["signals"].extend(signals)
B.sort(key=lambda pair: pair[0].area, reverse=True)
for p, h in B[:3000]:
    outline = p.simplify(0.65)
    base["buildings"].append([round(h, 1), *flat(outline.exterior)[:-2]])
print(len(B), len(roads), len(signals))
write_city(base)
