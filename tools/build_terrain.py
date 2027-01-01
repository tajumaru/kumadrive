"""python3 tools/build_terrain.py map.osm > terrain.js (same XML as build_city.py)."""
import functools
import json
import math
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

# 格子の範囲は tools/area_state.json が正。直書きしない。
state = json.loads((Path(__file__).parent / "area_state.json").read_text(encoding="utf8"))
gx0, gx1 = state["grid"]["x0"], state["grid"]["x1"]
gn0, gn1 = state["grid"]["n0"], state["grid"]["n1"]


@functools.lru_cache(None)
def tile(x, y):
    url = f"https://cyberjapandata.gsi.go.jp/xyz/dem/14/{x}/{y}.txt"
    with urllib.request.urlopen(url) as response:
        return [line.decode().strip().split(",") for line in response]


def elevation(e, n):
    lat = math.radians(32.802176 + n / 111195)
    x = int((130.7130651 + e / 93465 + 180) / 360 * 4194304)
    y = int((1 - math.asinh(math.tan(lat)) / math.pi) * 2097152)
    return float(tile(x // 256, y // 256)[y % 256][x % 256])


# Average out embankments and small DEM steps. Store decimetres relative to 12 m.
def height(x, n):
    samples = sorted(elevation(x+i, n+j) for i in range(-60,61,15)
                     for j in range(-60,61,15))
    return round(10 * (sum(samples[10:-10]) / 61 - 12))


root = ET.parse(sys.argv[1])
nodes = {p.get("id"): [round((float(p.get("lon")) - 130.7130651)*93465, 1),
                       round((float(p.get("lat")) - 32.802176)*111195, 1)]
         for p in root.findall("node")}
rivers = []
for way in root.findall("way"):
    tags = {t.get("k"): t.get("v") for t in way.findall("tag")}
    width = {"白川": 72, "坪井川": 14}.get(tags.get("name"))
    if width and tags.get("waterway") == "river":
        points = [nodes[p.get("ref")] for p in way.findall("nd")]
        rivers.append([width, [p for p in points if gx0 - 10 < p[0] < gx1 and gn0 < p[1] < gn1 + 20]])

grid = [[height(x,n) for x in range(gx0,gx1+1,60)] for n in range(gn0,gn1+1,60)]
print("// 国土地理院 標高タイル（基盤地図情報数値標高モデル）加工 / © OpenStreetMap contributors ODbL")
print("const terrain =", json.dumps(dict(grid=grid,rivers=rivers,x0=gx0,n0=gn0), separators=(",",":")))
