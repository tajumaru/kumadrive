"""地図の座標を 10 cm 単位にし、同じ軸の前の点からの差で保存する。"""

import json
import math
from pathlib import Path

# 道路の幅、建物の高さは先頭に一つ。公園と商店街は座標だけ。
START = {"roads": 1, "buildings": 1, "parks": 0, "malls": 0}
DECODER = """
for(const key of ["roads","buildings","parks","malls"]){
 const start=key==="roads"||key==="buildings"?1:0
 for(const row of city[key]){
  for(let i=start;i<row.length;i++)
   row[i]=row[i]===null?-0:row[i]+(i<start+2?0:row[i-2])
  for(let i=0;i<row.length;i++)row[i]=row[i]===null?-0:row[i]/10
 }
}
"""


def read_city(path="city.js"):
    line = Path(path).read_text(encoding="utf8").splitlines()[0]
    data = json.loads(line.removeprefix("const city = ").removesuffix(";"))
    for key, start in START.items():
        for row in data[key]:
            for i, value in enumerate(row):
                previous = row[i - 2] if i >= start + 2 else 0
                row[i] = -0.0 if value is None else value + previous
            row[:] = [v / 10 for v in row]
    return data


def pack(row, start):
    units = [round(v * 10) for v in row]
    for i, v in enumerate(row):
        if units[i] / 10 != v:
            raise ValueError(f"10 cm 未満の精度が必要です: {v}")
        # 差がゼロの場合と、元の座標が負のゼロの場合を区別。
        if v == 0 and math.copysign(1, v) < 0:
            yield None
        else:
            yield units[i] - (units[i - 2] if i >= start + 2 else 0)


def write_city(data, path="city.js"):
    packed = data.copy()
    for key, start in START.items():
        packed[key] = [list(pack(row, start)) for row in data[key]]
    payload = json.dumps(packed, ensure_ascii=False, separators=(",", ":"))
    Path(path).write_text("const city = " + payload + ";" + DECODER, encoding="utf8")
