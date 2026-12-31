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
import json, glob, math, re
from shapely.geometry import box, Polygon, LineString, Point

D = json.load(open("courses/torichosuji.json"))
bounds = box(-1221.1, -909.1, 367.8, 870.0)
city = {k: D[k] for k in ["name", "source", "seed", "tracks", "arcade", "castle"]}
city["bounds"] = bounds.bounds
roads = []
road_names = {}
malls = []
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
    if k == "pedestrian" and t.get("name") in ("上通", "下通"):
        malls.append(flat(LineString(g)))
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
        w = max(3.5, 3.2 * int(t["lanes"]))
    if re.fullmatch(r"\d+(\.\d+)?", t.get("width", "")):
        w = float(t["width"])
    line = LineString(g).intersection(bounds)
    for l in getattr(line, "geoms", [line]):
        if l.length:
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
city.update(roads=roads, roadNames=road_names, malls=malls, signals=signals)
B = []
for f in sorted(glob.glob(sys.argv[2] + "/*_bldg_6697_op.gml")):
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
road = LineString([(p["x"], p["y"]) for p in D["points"]])
B.sort(
    key=lambda pair: pair[0].area * (5 if pair[0].distance(road) < 31 else 1),
    reverse=True,
)
# 元の1100棟の順番と配色を保ち、国道沿いで省かれていた建物だけ追加する。
city["route3"] = route3
lines = [LineString(list(zip(roads[i][1::2], roads[i][2::2]))) for i in route3]
frontage = [
    (p, h) for p, h in B[1100:]
    if p.centroid.y > 17 and any(4.7 <= line.distance(p) < 14 for line in lines)
]
city["buildings"] = [
    [round(h, 1), *flat(p.simplify(0.65).exterior)[:-2]] for p, h in B[:1100] + frontage
]
# 熊本城・二の丸のほか、辛島公園周辺など複数の区画からなる公園も含める。
park_edges = {
    m.get("ref")
    for r in root.findall("relation") if tags(r).get("leisure") == "park"
    for m in r.findall("member") if m.get("role") == "outer" and m.get("type") == "way"
}
city["parks"] = [
    [round(v, 1) for point in points[:-1] for v in point]
    for w, (t, points) in zip(root.findall("way"), ways)
    if (t.get("leisure") == "park" or w.get("id") in park_edges)
    and len(points) >= 4 and points[0] == points[-1]
]
print(len(B), len(roads), len(signals), len(malls))
open("city.js", "w").write(
    "const city = "
    + json.dumps(city, ensure_ascii=False, separators=(",", ":"))
    + ";\n"
)
