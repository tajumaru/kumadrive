"""python tools/build_direction_signs.py (Shapely 2)。通行判定と独立した表示用の記録。"""
import json
import math
from pathlib import Path

from shapely import LineString, Point, STRtree
from city_data import read_city

tools = Path(__file__).parent
city = read_city(tools.parent / "city.json")
edges = {tuple(edge) for way in json.loads((tools / "oneway.json").read_text()).values()
         for edge in way}
lines, radii, directions = [], [], {}
for i, (width, *row) in enumerate(city["roads"]):
    for j in range(0, len(row)-2, 2):
        x, n, X, N = row[j:j+4]
        line = LineString([(x, n), (X, N)])
        if not line.length:
            continue
        if tuple(round(v*10) for v in row[j:j+4]) in edges:
            directions[len(lines)] = i
        lines.append(line)
        radii.append(width/2)

tree = STRtree(lines)
records = []
# 分離した上下線そのものには細街路用の標識を置かない。
for k, road in directions.items():
    line, r = lines[k], radii[k]
    if line.length < 9 or r > 4.5 or road in city["route3"]:
        continue
    (x, n), (X, N) = line.coords
    u, v = (X-x)/line.length, (N-n)/line.length
    for exit, (e, b) in enumerate(line.coords):
        junction = Point(e, b)
        nearby = tree.query(junction.buffer(40))
        cross = []
        divided = False
        for i in nearby:
            (a, c), (d, f) = lines[i].coords
            du, dv = (d-a)/lines[i].length, (f-c)/lines[i].length
            dist = lines[i].distance(junction)
            if dist < .2 and abs(u*dv-v*du) > .45:
                cross.append(radii[i])
            if i in directions and u*du+v*dv < -.94 and dist < r+radii[i]+8:
                divided = True
        if not cross or divided:
            continue
        # 交差道路と枝道の両方の舗装端を越え、斜め交差ではさらに奥へ移す。
        sign = 1 if exit else -1
        for extra in (1.5, 3, 5, 7):
            inset = max(cross)+extra
            if inset >= line.length/2:
                break
            px = round(e+sign*((r+1)*v-inset*u), 1)
            pn = round(b-sign*((r+1)*u+inset*v), 1)
            p = Point(px, pn)
            if any(lines[i].distance(p) < radii[i]+.8 for i in nearby):
                continue
            records.append(dict(x=px, n=pn, angle=round(math.atan2(-u, v)+(math.pi if exit else math.pi/2), 6),
                                exit=bool(exit), junction=[e,b]))
            break

# 同一交差点では進入禁止を優先。近接する交差点も含めて間隔を確保。
kept = []
for s in sorted(records, key=lambda s: not s["exit"]):
    if any(math.dist(s["junction"], t["junction"]) < 18 or
           math.hypot(s["x"]-t["x"], s["n"]-t["n"]) < 35 for t in kept):
        continue
    kept.append(s)
(tools / "direction_signs.json").write_text("[\n"+",\n".join(map(json.dumps, kept))+"\n]\n")
print(len(records), "→", len(kept))
