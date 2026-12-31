# くまドラ（kumadrive）

ネットにつないで index.html を開くと遊べます。Three.js は jsDelivr から読みます。ファイルを直接開いた場合は HTML 内に保存した通町筋を使います。

アクセル長押しで計測を始めます。カーブは自動で曲がり、左右のボタンで走る位置を変えられます。アクセルと左右は同時に押せます。最高は約130 km/h。路肩に出ると減速します。ブレーキで停止し、白黒の線でゴールすると時間が出ます。パソコンは矢印キーの上下で加速とブレーキ、左右で移動します。

## コース

水道町交差点から通町筋を経て、熊本城・市役所前を過ぎ、辛島町方面へ南下する区間までの955.368 mです。約700 mでは南北の道路に入る手前になるため、約891 m地点からさらに約64 m進んだ点を終点にしました。辛島町交差点までは行きません。

2026年12月31日19時55分（日本時間）時点の [OpenStreetMap](https://www.openstreetmap.org/copyright) の車道を使用。Overpass の複数の窓口を試し、overpass.kumi.systems から次の条件で取得しました。

```
[out:json][timeout:90];way[highway~"tertiary|secondary|primary"](32.796,130.704,32.805,130.715);out geom;
```

[66444559](https://www.openstreetmap.org/way/66444559) → [1338538544](https://www.openstreetmap.org/way/1338538544) → [188409334](https://www.openstreetmap.org/way/188409334) を一方通行の向きに接続。走行中は地図に問い合わせません。道路データは © OpenStreetMap contributors、[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) です。道幅や街並みはゲーム用に作っています。

## コースを増やす

courses/torichosuji.json を見本に、半角英数字、ハイフン、下線で名前を付けた JSON ファイルを courses に追加します。name は表示名、seed は建物や木の並びを決める整数です。points は進行順の点列で、x は出発点から東、y は北、s は出発点から道に沿った距離です。すべてメートルで、s は0から順に増やします。lat と lon は元の緯度と経度です。

このフォルダーで次の命令を実行します。

```sh
python3 -m http.server 8000
```

同じWi-Fiのスマホから http://パソコンのIPアドレス:8000/ を開きます。ファイル一覧を表示できるサーバーでは2コース以上で選択欄が現れます。一覧が出ない場合も、例えば new.json は index.html?course=new で開けます。直接開く場合の内蔵版は通町筋の固定コピーです。

## 次の候補

信号、ほかの車、衝突の判定。スマホ実機での動きと操作感も要確認です。
