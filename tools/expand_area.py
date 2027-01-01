"""範囲拡張を1コマンドでやる。

使い方:
  python3 tools/expand_area.py 西 南 東 北 [--label 名前 --lat 緯度 --lon 経度] [--gml-dir 建物データの場所]

やること:
  1. OSM の地図データを公式 API から取る
  2. tools/area_state.json の範囲を新しい範囲に広げる（狭めることはしない）
  3. build_city.py で city.json を作り直す（今ある部分はそのまま、外側だけ追加）
  4. build_terrain.py で terrain.js を作り直す（格子は必要なら広げる）
  5. README の範囲 URL を更新する
  6. build_game.cjs で単一ファイルを作る
  7. 結果の大きさを表示する

今の範囲と同じ数値で実行しても、city.json と terrain.js は変わらない（再実行に安全）。
原点と換算は build_city.py と同じ固定値を使う。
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
    return str(int(v)) if float(v) == int(v) else str(round(float(v), 7))


def load_state():
    return json.loads(STATE_PATH.read_text(encoding="utf8"))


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
            s = round(s + step, 10)
        w = round(w + step, 10)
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

    if args.label and (args.lon is None or args.lat is None):
        ap.error("--label には --lon と --lat が必要です")
    if args.osm:
        args.osm = str(Path(args.osm).resolve())
    if args.gml_dir:
        args.gml_dir = str(Path(args.gml_dir).resolve())
    state = load_state()
    sys.path.insert(0, str(TOOLS))
    from city_data import read_city

    # 今の city.json が実際に持っている範囲と件数を正とする（再実行で壊れないため）。
    city = read_city(str(ROOT / "city.json"))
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

    # 途中で失敗した範囲を次回「追加済み」と扱わない。
    files = [STATE_PATH, TOOLS / "game" / "route.js"] + [
        ROOT / name for name in ("city.json", "terrain.js", "index.html", "README.md",
                                "three.min.js", "gyan-itte-gyan.html")
    ]
    before = {p: p.read_bytes() if p.exists() else None for p in files}
    try:
        build(args, state, bbox, extent, cur_extent, cur_counts, grid, osm_path)
    except BaseException:
        for p, data in before.items():
            if data is None:
                p.unlink(missing_ok=True)
            elif not p.exists() or p.read_bytes() != data:
                p.write_bytes(data)
        raise
    finally:
        if not args.osm:
            os.unlink(osm_path)


def build(args, state, bbox, extent, cur_extent, cur_counts, grid, osm_path):
    from city_data import read_city

    # build_city.py が読む状態を先に書く。old は今の city.json の範囲、件数は今の件数。
    state.update(
        {"bbox": bbox, "extent": extent, "old_extent": cur_extent, "counts": cur_counts, "grid": grid}
    )
    save_state(state)

    import hashlib

    city_hash_before = hashlib.md5((ROOT / "city.json").read_bytes()).hexdigest()
    cmd = [city_python(), TOOLS / "build_city.py", osm_path]
    if args.gml_dir:
        cmd.append(args.gml_dir)
    run(cmd, cwd=ROOT)
    if extent == cur_extent:
        city_hash_after = hashlib.md5((ROOT / "city.json").read_bytes()).hexdigest()
        if city_hash_after != city_hash_before:
            print("警告: 範囲が広がっていないのに city.json が変わりました", file=sys.stderr)
    with open(ROOT / "terrain.js", "w", encoding="utf8") as out:
        run([sys.executable, TOOLS / "build_terrain.py", osm_path], cwd=ROOT, stdout=out)

    # 目的地の名前を地図の行き先一覧に足す（すでにある時はそのまま）。
    if args.label:
        src = (TOOLS / "game" / "route.js").read_text(encoding="utf8")
        label = json.dumps(args.label, ensure_ascii=False).replace("<", r"\u003c")
        at = src.index("const places=")
        end = src.index("\n for(const [e,b,label] of places)", at)
        places = src[at:end].rstrip()
        if not places.endswith("]]"):
            raise ValueError("行き先一覧の末尾を確認できません")
        end = at + len(places) - 1
        names = set(re.findall(r",\s*'([^']*)'\]", places))
        for ref in re.findall(r",\s*(\w+)(?:\.name)?\]", places):
            match = re.search(r"const " + ref + r"=(?:\{name:)?'([^']*)'", src)
            if match:
                names.add(match.group(1))
        if args.label not in names and label not in places:
            entry = ",[(%s-130.7130651)*93465,(%s-32.802176)*111195,%s]" % (
                fmt_num(args.lon),
                fmt_num(args.lat),
                label,
            )
            (TOOLS / "game" / "route.js").write_text(src[:end] + entry + src[end:], encoding="utf8")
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
                "npm install --no-save --package-lock=false terser@5.51.4 three@0.160.0 esbuild@0.28.2 fflate@0.8.2".split(),
                cwd=ROOT,
            )
    run(["node", TOOLS / "build_game.cjs"], cwd=ROOT, env=env)

    # 実物の主な要素が入っているかを照合する（入っていないものは次の便の候補）。
    print("実物との照合:")
    run([sys.executable, TOOLS / "check_realism.py", osm_path, "--report-only"], cwd=ROOT)

    # 次の実行に備えて、状態を「今の範囲＝古い範囲、件数＝今の件数」にそろえる。
    city = read_city(str(ROOT / "city.json"))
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
    for name in ("city.json", "terrain.js", "index.html", "gyan-itte-gyan.html"):
        p = ROOT / name
        if p.exists():
            print(name, p.stat().st_size, "バイト")


if __name__ == "__main__":
    main()
