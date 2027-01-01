"""範囲拡張を1コマンドでやる。

使い方:
  python3 tools/expand_area.py 西 南 東 北 [--label 名前 --lat 緯度 --lon 経度] [--gml-dir 建物データの場所]

やること:
  1. OSM の地図データを公式 API から取る
  2. tools/area_state.json の範囲を新しい範囲に広げる（狭めることはしない）
  3. build_city.py で city.js を作り直す（今ある部分はそのまま、外側だけ追加）
  4. build_terrain.py で terrain.js を作り直す（格子は必要なら広げる）
  5. README の範囲 URL を更新する
  6. build_game.cjs で単一ファイルを作る
  7. 結果の大きさを表示する

今の範囲と同じ数値で実行しても、city.js と terrain.js は変わらない（再実行に安全）。
原点と換算は area_state.json にも build_city.py 等にもともとある値を使い、ここでは決めない。
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

TOOLS = Path(__file__).parent
ROOT = TOOLS.parent
STATE_PATH = TOOLS / "area_state.json"
ORIGIN_LON, ORIGIN_LAT = 130.7130651, 32.802176
M_PER_LON, M_PER_LAT = 93465, 111195
VENV_PYTHON = Path.home() / "workspace/tools/kumadrive-venv/bin/python"
NODETOOLS = Path.home() / "workspace/tools/kumadrive-nodetools/node_modules"


def fmt_num(v):
    return str(int(v)) if float(v) == int(v) else str(round(float(v), 4))


def load_state():
    if STATE_PATH.exists():
        return json.loads(STATE_PATH.read_text(encoding="utf8"))
    # 状態ファイルが無い時は、今のファイルから読み取って作る。
    sys.path.insert(0, str(TOOLS))
    from city_data import read_city

    city = read_city(str(ROOT / "city.js"))
    terrain_src = (TOOLS / "build_terrain.py").read_text(encoding="utf8")
    m = re.search(r"range\((-?\d+),(-?\d+),60\)\] for n in range\((-?\d+),(-?\d+),60\)", terrain_src)
    gx0, gx1, gn0, gn1 = (int(m.group(1)), int(m.group(2)) - 1, int(m.group(3)), int(m.group(4)) - 1)
    readme = (ROOT / "README.md").read_text(encoding="utf8")
    b = re.search(r"map\?bbox=([\d.]+),([\d.]+),([\d.]+),([\d.]+)", readme)
    extent = city["bounds"]
    return {
        "bbox": [float(x) for x in b.groups()],
        "extent": extent,
        "old_extent": extent,
        "counts": {k: len(city[k]) for k in ("roads", "signals", "buildings", "route3")},
        "grid": {"x0": gx0, "x1": gx1, "n0": gn0, "n1": gn1},
    }


def save_state(state):
    STATE_PATH.write_text(json.dumps(state, ensure_ascii=False) + "\n", encoding="utf8")


def fetch_osm(bbox):
    # 公式 API は1回で取れる点の数に上限があるので、小さく割って取って1つにまとめる。
    seen = {}
    order = []

    def take(w, s, e, n):
        url = "https://api.openstreetmap.org/api/0.6/map?bbox=%s,%s,%s,%s" % (
            fmt_num(w),
            fmt_num(s),
            fmt_num(e),
            fmt_num(n),
        )
        req = urllib.request.Request(url, headers={"User-Agent": "kumadrive-expand/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                body = r.read()
        except urllib.error.HTTPError as err:
            body = err.read()
            if b"too many nodes" not in body:
                raise
            mw, mn = (w + e) / 2, (s + n) / 2
            take(w, s, mw, mn)
            take(mw, s, e, mn)
            take(w, mn, mw, n)
            take(mw, mn, e, n)
            return
        root = ET.fromstring(body)
        for el in root:
            if el.tag in ("node", "way", "relation"):
                key = (el.tag, el.get("id"))
                if key not in seen:
                    seen[key] = el
                    order.append(key)

    step = 0.01
    w = bbox[0]
    while w < bbox[2]:
        s = bbox[1]
        while s < bbox[3]:
            take(w, s, min(w + step, bbox[2]), min(s + step, bbox[3]))
            s += step
        w += step
    # 公式 API の返し方に合わせて、種類ごと・番号順に並べる（作り直しが毎回同じ結果になるように）。
    rank = {"node": 0, "way": 1, "relation": 2}
    root = ET.Element("osm", {"version": "0.6"})
    for key in sorted(order, key=lambda k: (rank[k[0]], int(k[1]))):
        root.append(seen[key])
    with tempfile.NamedTemporaryFile(suffix=".osm", delete=False) as f:
        ET.ElementTree(root).write(f, encoding="utf-8", xml_declaration=True)
        return f.name


def city_python():
    # build_city.py は shapely が要る。入っている python を探す。
    probe = "import shapely"
    for cand in [sys.executable, str(VENV_PYTHON)]:
        if cand and Path(cand).exists():
            r = subprocess.run([cand, "-c", probe], capture_output=True)
            if r.returncode == 0:
                return cand
    raise SystemExit("shapely が入った python が見つかりません: " + str(VENV_PYTHON))


def run(cmd, **kw):
    print("+", " ".join(str(c) for c in cmd))
    subprocess.run([str(c) for c in cmd], check=True, **kw)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("west", type=float)
    ap.add_argument("south", type=float)
    ap.add_argument("east", type=float)
    ap.add_argument("north", type=float)
    ap.add_argument("--label")
    ap.add_argument("--lat", type=float)
    ap.add_argument("--lon", type=float)
    ap.add_argument("--gml-dir")
    ap.add_argument("--osm", help="取得済みの OSM XML を使う（取得を省く）")
    args = ap.parse_args()

    state = load_state()
    sys.path.insert(0, str(TOOLS))
    from city_data import read_city

    # 今の city.js が実際に持っている範囲と件数を正とする（再実行で壊れないため）。
    city = read_city(str(ROOT / "city.js"))
    cur_extent = city["bounds"]
    cur_counts = {k: len(city[k]) for k in ("roads", "signals", "buildings", "route3")}

    # 範囲は広げるだけ。狭くなる指定は今の値にそろえる。
    bbox = [
        min(state["bbox"][0], args.west),
        min(state["bbox"][1], args.south),
        max(state["bbox"][2], args.east),
        max(state["bbox"][3], args.north),
    ]
    # 広がるかどうかは経緯度で比べる。メートル換算の丸めの差で、
    # 広がっていないのに細い帯が追加される事故を防ぐため。
    conv = [
        round((bbox[0] - ORIGIN_LON) * M_PER_LON, 1),
        round((bbox[1] - ORIGIN_LAT) * M_PER_LAT, 1),
        round((bbox[2] - ORIGIN_LON) * M_PER_LON, 1),
        round((bbox[3] - ORIGIN_LAT) * M_PER_LAT, 1),
    ]
    extent = [
        min(cur_extent[0], conv[0]) if args.west < state["bbox"][0] else cur_extent[0],
        min(cur_extent[1], conv[1]) if args.south < state["bbox"][1] else cur_extent[1],
        max(cur_extent[2], conv[2]) if args.east > state["bbox"][2] else cur_extent[2],
        max(cur_extent[3], conv[3]) if args.north > state["bbox"][3] else cur_extent[3],
    ]
    # 格子は今の端を保ち、範囲がはみ出す時だけ 100m 以上の余裕を持って広げる。
    g = state["grid"]
    grid = {
        "x0": min(g["x0"], math.floor((extent[0] - 100) / 60) * 60),
        "x1": max(g["x1"], math.ceil((extent[2] + 100) / 60) * 60),
        "n0": min(g["n0"], math.floor((extent[1] - 100) / 60) * 60),
        "n1": max(g["n1"], math.ceil((extent[3] + 100) / 60) * 60),
    }

    osm_path = args.osm or fetch_osm(bbox)
    print("地図データ:", Path(osm_path).stat().st_size, "バイト")

    # build_city.py が読む状態を先に書く。old は今の city.js の範囲、件数は今の件数。
    state.update(
        {"bbox": bbox, "extent": extent, "old_extent": cur_extent, "counts": cur_counts, "grid": grid}
    )
    save_state(state)

    import hashlib

    city_hash_before = hashlib.md5((ROOT / "city.js").read_bytes()).hexdigest()
    cmd = [city_python(), TOOLS / "build_city.py", osm_path]
    if args.gml_dir:
        cmd.append(args.gml_dir)
    run(cmd, cwd=ROOT)
    if extent == cur_extent:
        city_hash_after = hashlib.md5((ROOT / "city.js").read_bytes()).hexdigest()
        if city_hash_after != city_hash_before:
            print("警告: 範囲が広がっていないのに city.js が変わりました", file=sys.stderr)
    with open(ROOT / "terrain.js", "w", encoding="utf8") as out:
        run([sys.executable, TOOLS / "build_terrain.py", osm_path], cwd=ROOT, stdout=out)

    # 目的地の名前を地図の行き先一覧に足す（すでにある時はそのまま）。
    if args.label:
        src = (TOOLS / "game.js").read_text(encoding="utf8")
        if args.label not in src:
            at = src.index("const places=")
            end = src.index("]]", at)
            entry = ",[(%s-130.7130651)*93465,(%s-32.802176)*111195,'%s']" % (
                fmt_num(args.lon),
                fmt_num(args.lat),
                args.label,
            )
            (TOOLS / "game.js").write_text(src[:end] + entry + src[end:], encoding="utf8")
            print("行き先に足しました:", args.label)

    readme_path = ROOT / "README.md"
    readme = readme_path.read_text(encoding="utf8")
    readme = re.sub(
        r"map\?bbox=[\d.,-]+",
        "map?bbox=" + ",".join(fmt_num(v) for v in bbox),
        readme,
    )
    readme_path.write_text(readme, encoding="utf8")

    env = dict(os.environ)
    if not (ROOT / "node_modules/terser").exists():
        if NODETOOLS.exists():
            env["NODE_PATH"] = str(NODETOOLS)
        else:
            run(
                "npm install --no-save --package-lock=false terser@5.51.4 three@0.160.0 esbuild@0.28.2".split(),
                cwd=ROOT,
            )
    run(["node", TOOLS / "build_game.cjs"], cwd=ROOT, env=env)

    # 実物の主な要素が入っているかを照合する（入っていないものは次の便の候補）。
    print("実物との照合:")
    subprocess.run([sys.executable, str(TOOLS / "check_realism.py"), osm_path], cwd=ROOT)
    if not args.osm:
        os.unlink(osm_path)

    # 次の実行に備えて、状態を「今の範囲＝古い範囲、件数＝今の件数」にそろえる。
    city = read_city(str(ROOT / "city.js"))
    state.update(
        {
            "old_extent": state["extent"],
            "counts": {k: len(city[k]) for k in ("roads", "signals", "buildings", "route3")},
        }
    )
    save_state(state)

    cols = (grid["x1"] - grid["x0"]) // 60 + 1
    rows = (grid["n1"] - grid["n0"]) // 60 + 1
    print("範囲（経緯度）:", ",".join(fmt_num(v) for v in bbox))
    print("格子:", cols, "列 ×", rows, "行")
    for name in ("city.js", "terrain.js", "index.html", "gyan-itte-gyan.html"):
        p = ROOT / name
        if p.exists():
            print(name, p.stat().st_size, "バイト")


if __name__ == "__main__":
    main()
