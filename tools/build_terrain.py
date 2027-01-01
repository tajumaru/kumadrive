"""python3 tools/build_terrain.py map.osm > terrain.js (same XML as build_city.py)."""
import functools
import json
import math
import sys
import urllib.request
import xml.etree.ElementTree as ET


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
        rivers.append([width, [p for p in points if -2590 < p[0] < 5100 and -3480 < p[1] < 1340]])

grid = [[height(x,n) for x in range(-2580,5101,60)] for n in range(-3480,1321,60)]
print("// 国土地理院 標高タイル（基盤地図情報数値標高モデル）加工 / © OpenStreetMap contributors ODbL")
print("const terrain =", json.dumps(dict(grid=grid,rivers=rivers), separators=(",",":")))
