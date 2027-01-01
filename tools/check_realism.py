"""実物の主な要素がゲームに入っているかを照合する。

使い方:
  python3 tools/check_realism.py 地図データ.osm

OSM のデータから、市電の線路・鉄道（高架を含む）・川・橋・国道県道を一覧にし、
ゲーム側のデータ（city.json / terrain.js）と突き合わせて、
入っていないものを最後にまとめて出す。
データ自体に無い要素（擁壁など）は、この照合では見つからない。
"""

import argparse
import json
import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

TOOLS = Path(__file__).parent
ROOT = TOOLS.parent
ORIGIN_LON, ORIGIN_LAT = 130.7130651, 32.802176
M_PER_LON, M_PER_LAT = 93465, 111195
CELL = 50.0


def xy(lon, lat):
    return ((lon - ORIGIN_LON) * M_PER_LON, (lat - ORIGIN_LAT) * M_PER_LAT)


class Segments:
    """線分の集まり。近くの線分までの距離を格子で速く引く。"""

    def __init__(self):
        self.grid = {}

    def add(self, ax, ay, bx, by):
        key = (math.floor(min(ax, bx) / CELL), math.floor(min(ay, by) / CELL))
        # 長い線分は bounding box の全セルに入れる（上限つき）。
        x0, x1 = math.floor(min(ax, bx) / CELL), math.floor(max(ax, bx) / CELL)
        y0, y1 = math.floor(min(ay, by) / CELL), math.floor(max(ay, by) / CELL)
        if (x1 - x0 + 1) * (y1 - y0 + 1) > 400:
            self.grid.setdefault(key, []).append((ax, ay, bx, by))
            return
        for gx in range(x0, x1 + 1):
            for gy in range(y0, y1 + 1):
                self.grid.setdefault((gx, gy), []).append((ax, ay, bx, by))

    def add_line(self, points):
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            self.add(ax, ay, bx, by)

    def near(self, x, y, limit):
        gx, gy = math.floor(x / CELL), math.floor(y / CELL)
        r = math.ceil(limit / CELL)
        best = limit
        for cx in range(gx - r, gx + r + 1):
            for cy in range(gy - r, gy + r + 1):
                for ax, ay, bx, by in self.grid.get((cx, cy), ()):
                    dx, dy = bx - ax, by - ay
                    t = 0 if dx * dx + dy * dy == 0 else max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
                    d = math.hypot(x - (ax + t * dx), y - (ay + t * dy))
                    if d < best:
                        best = d
        return best < limit


def coverage(points, segments, limit):
    if not points:
        return 0.0
    step = max(1, len(points) // 400)
    sample = points[::step]
    hit = sum(1 for x, y in sample if segments.near(x, y, limit))
    return hit / len(sample)


def verdict(rate):
    return "入っている" if rate >= 0.8 else ("一部だけ" if rate >= 0.2 else "入っていない")


def main():
    sys.path.insert(0, str(TOOLS))
    from city_data import read_city

    parser = argparse.ArgumentParser()
    parser.add_argument("osm")
    parser.add_argument("--report-only", action="store_true")
    args = parser.parse_args()
    city = read_city(str(ROOT / "city.json"))
    west, south, east, north = city["bounds"]
    root = ET.parse(args.osm)
    nodes = {n.get("id"): xy(float(n.get("lon")), float(n.get("lat"))) for n in root.findall("node")}
    tram, rail, rivers, bridges, roads = {}, {}, {}, {}, {}

    def put(group, name, points, **extra):
        slot = group.setdefault(name, {"points": [], **extra})
        slot["points"].extend(points)

    for way in root.findall("way"):
        t = {e.get("k"): e.get("v") for e in way.findall("tag")}
        pts = [nodes[e.get("ref")] for e in way.findall("nd") if e.get("ref") in nodes]
        # OSM は範囲外まで続く線も丸ごと返す。
        pts = [(x, y) for x, y in pts if west <= x <= east and south <= y <= north]
        if not pts:
            continue
        name = t.get("name", "")
        if t.get("railway") == "tram":
            put(tram, name or "市電（名前なし）", pts)
        elif t.get("railway") == "rail":
            elevated = t.get("bridge") in ("yes", "viaduct") or (t.get("layer", "0").lstrip("-").isdigit() and int(t.get("layer", "0")) > 0)
            put(rail, (name or "鉄道（名前なし）", elevated), pts)
        elif t.get("waterway") == "river" and name:
            put(rivers, name, pts)
        # 鉄道橋は上の「鉄道（高架・橋）」で区間ごとに照合する。
        if t.get("railway") != "rail" and t.get("bridge") in ("yes", "viaduct") and name:
            put(bridges, name, pts)
        if t.get("highway") in ("trunk", "primary") or (t.get("highway") == "secondary" and t.get("ref")):
            label = name
            ref = t.get("ref", "")
            if ref and ref.isdigit():
                label = ("国道" + ref + "号") if t.get("network", "").startswith("JP:national") or not name else name
            put(roads, label or ("道（ref " + ref + "）"), pts)

    game_roads = Segments()
    for row in city["roads"]:
        game_roads.add_line(list(zip(row[1::2], row[2::2])))
    game_tracks = Segments()
    # game.js が city.tracks に追加する新町・健軍方面の上下線も含める。
    source = "\n".join(p.read_text(encoding="utf8") for p in (TOOLS / "game").glob("*.js"))
    shinmachi, _ = json.JSONDecoder().raw_decode(source.split("const shinmachi=", 1)[1].lstrip())
    extension, _ = json.JSONDecoder().raw_decode(source.split("const kengunTracks=", 1)[1].lstrip())
    viaduct, _ = json.JSONDecoder().raw_decode(source.split("const viaduct=", 1)[1].lstrip())
    game_rail = Segments()
    game_rail.add_line([tuple(p) for p in viaduct])
    for line in city["tracks"] + shinmachi + extension:
        game_tracks.add_line([tuple(p) for p in line])
    terrain = json.loads((ROOT / "terrain.js").read_text(encoding="utf8").splitlines()[-1].removeprefix("const terrain = "))
    game_rivers = Segments()
    for width, pts in terrain["rivers"]:
        game_rivers.add_line([tuple(p) for p in pts])
    road_names = set(city["roadNames"].values())

    rows = []
    for name, s in sorted(tram.items()):
        rows.append(("市電", name, verdict(coverage(s["points"], game_tracks, 25))))
    for (name, elevated), s in sorted(rail.items()):
        mark = "（高架・橋）" if elevated else "（その他）"
        rows.append(("鉄道", name + mark, verdict(coverage(s["points"], game_rail, 25))))
    for name, s in sorted(rivers.items()):
        rows.append(("川", name, verdict(coverage(s["points"], game_rivers, 40))))
    for name, s in sorted(bridges.items()):
        cx = sum(p[0] for p in s["points"]) / len(s["points"])
        cy = sum(p[1] for p in s["points"]) / len(s["points"])
        ok = name in road_names or game_roads.near(cx, cy, 30) or game_tracks.near(cx, cy, 30)
        rows.append(("橋", name, "入っている" if ok else "入っていない"))
    for name, s in sorted(roads.items()):
        rate = coverage(s["points"], game_roads, 25)
        if name in road_names:
            rate = max(rate, 0.8)
        rows.append(("大きな道", name, verdict(rate)))

    missing = []
    for kind, name, v in rows:
        print(f"{kind}　{name}：{v}")
        if v != "入っている":
            missing.append(f"{kind}「{name}」：{v}")
    print()
    if missing:
        print("未収録・一部収録の要素（次の便の候補）:")
        for m in missing:
            print(" -", m)
    else:
        print("入っていない要素はありません")
    return 1 if missing and not args.report_only else 0


if __name__ == "__main__":
    sys.exit(main())
