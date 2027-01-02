// リポジトリの直下で npm install --no-save --package-lock=false terser@5.51.4 three@0.188.0 esbuild@0.28.2 fflate@0.8.2
// tools/game/*.js を編集後、node tools/build_game.cjs で再生成。
const fs = require('node:fs')
const { minify } = require('terser')
const { buildSync } = require('esbuild')

async function build() {
  const threeDir = require("node:path").dirname(require.resolve("three"))
  if (require(threeDir + "/../package.json").version !== "0.188.0") {
    throw new Error("Three.js 0.188.0 が必要です。tools/build_game.cjs 冒頭の手順で入れ直してください")
  }
  // 一つの game 関数を元の順に組み立てる。
  const source = [
    'startup.js',
    'roads.js',
    'buildings.js',
    'bridges.js',
    'tracks-signals-people.js',
    'station.js',
    'landmarks-trams.js',
    'bus.js',
    'car-norukuma.js',
    'driving.js',
    'route.js',
    'voice.js',
    'map.js',
    'pause-start-patrol.js',
    'walking-cycling.js',
    'radar.js',
    'frame.js',
  ].map(file => fs.readFileSync('tools/game/' + file, 'utf8')).join('')
  const html = fs.readFileSync('index.html', 'utf8')
  const { code } = await minify(source, {
    compress: false, mangle: false, format: { quote_style: 3 }
  })
  const names = new Set(Array.from(source.matchAll(/\bT\.(\w+)/g), match => match[1]))
  names.delete('GLTFLoader')
  buildSync({
    stdin: {
      contents: 'export {' + [...names].join(',') + '} from "three";' +
        'export {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";' +
        'export {gunzipSync} from "fflate"',
      resolveDir: process.cwd()
    },
    bundle: true, globalName: 'THREE', minify: true, outfile: 'three.min.js'
  })
  const {version} = require('./version.json')
  fs.writeFileSync('version.json', JSON.stringify({version}) + '\n')
  const splash = fs.readFileSync('tools/splash.html', 'utf8')
  const page = html.replace(/<(?:div|dialog) id="loading"[\s\S]*?(?=<script src="three.min.js">)/, () => splash.replaceAll('{{version}}', version))
    .replace(/<script>[\s\S]*?<\/script>/,
    () => '<script>' + code + '</script>')

  const model = 'models/norukuma.glb'
  function unpack(bytes) {
    const packed = require('node:zlib').gzipSync(bytes, { level: 9 }).toString('base64')
    return `THREE.gunzipSync(Uint8Array.from(atob('${packed}'), c=>c.charCodeAt(0)))`
  }
  const embedded = unpack(fs.readFileSync(model)) + '.buffer'
  // 行長、幅・高さ、始点、残りの差分を種類別に格納。先頭座標は前の行との差、0 は null（負のゼロ）専用。
  function pack(rows) {
    const bytes = [], previous = [0, 0]
    function write(n) {
      while (n >= 128) { bytes.push((n & 127) | 128); n >>>= 7 }
      bytes.push(n)
    }
    write(rows.length)
    for (const row of rows) write(row.length)
    for (const start of [0, 1, 3]) for (const row of rows) {
      const end = start === 0 ? 1 : start === 1 ? 3 : row.length
      for (let i = start; i < end; i++) {
        const value = row[i]
        if (value === null) { write(0); continue }
        const delta = value - (previous[i-1] ?? 0)
        if (start === 1) previous[i-1] = value
        write(delta < 0 ? -2 * delta : 2 * delta + 1)
      }
    }
    return Buffer.from(bytes)
  }
  function rowsFrom(bytes) {
    const rows = [], previous = [0, 0]
    let pos = 0
    function read() {
      let n = 0, shift = 0, byte
      do {
        byte = bytes[pos++]
        n |= (byte & 127) << shift
        shift += 7
      } while (byte & 128)
      return n
    }
    const count = read()
    for (let i = 0; i < count; i++) rows.push(new Array(read()))
    for (const start of [0, 1, 3]) for (const row of rows) {
      const end = start === 0 ? 1 : start === 1 ? 3 : row.length
      for (let i = start; i < end; i++) {
        const n = read()
        if (!n) { row[i] = null; continue }
        row[i] = (n & 1 ? (n-1)/2 : -n/2) + (previous[i-1] ?? 0)
        if (start === 1) previous[i-1] = row[i]
      }
    }
    return rows
  }
  const original = require('./city_release.cjs').release(JSON.parse(fs.readFileSync('city.json', 'utf8')))
  original.bridges = require("./bridges.json")
  original.directionSigns = require('./direction_signs.json')
  original.colors = require('./colors.cjs').colors(original.buildings)
  // OSMの通行順に記録した両端を照合。道路の並べ替えで別の道に移さない。
  const directions = new Set(Object.values(require('./oneway.json')).flat().map(edge => edge.join()))
  original.oneway = {}
  original.roads.forEach((row, i) => {
    let x = 0, n = 0
    for (let j = 1; j < row.length; j += 2) {
      const X = row[j] === null ? 0 : x + row[j]
      const N = row[j+1] === null ? 0 : n + row[j+1]
      if (j > 1 && directions.delete([x,n,X,N].join())) (original.oneway[i] ??= []).push(j-3)
      x = X
      n = N
    }
  })
  if (directions.size) throw Error('一方通行の位置を再確認してください ' + directions.size)
  const { roads, buildings, ...rest } = original
  const decoder = `
for(const key of ["roads","buildings","parks","malls"]){
 const start=key==="roads"||key==="buildings"?1:0
 for(const row of city[key]){
  for(let i=start;i<row.length;i++)
   row[i]=row[i]===null?-0:row[i]+(i<start+2?0:row[i-2])
  for(let i=0;i<row.length;i++)row[i]=row[i]===null?-0:row[i]/10
 }
}
`
  const city = `const city = JSON.parse(new TextDecoder().decode(${unpack(JSON.stringify(rest))}));
      ${rowsFrom}
      city.roads=rowsFrom(${unpack(pack(roads))});
      city.buildings=rowsFrom(${unpack(pack(buildings))});${decoder}`
  // ゲームと同じ展開コードを実行し、負のゼロも含めて照合する。
  function expand(script) {
    return Function('THREE', script + '\nreturn city')(require('fflate'))
  }
  require('node:assert/strict').deepStrictEqual(expand(city), Function('city', decoder + 'return city')(original))
  console.log('街データの展開結果が全項目一致しました')
  // 単一版だけ変数名を短縮し、標高も街と同じ方法で格納して絵の分を抑える。
  const compact = await minify(source, { compress: false, format: { quote_style: 3 } })
  const terrain = fs.readFileSync('terrain.js', 'utf8').replace(/const terrain = (.*)/, (_, json) => {
    JSON.parse(json)
    return `const terrain = JSON.parse(new TextDecoder().decode(${unpack(json)}))`
  })
  const cityTag = /<script id="city">[\s\S]*?<\/script>/
  if (!cityTag.test(page)) throw new Error('街データの埋め込み先がありません')
  fs.writeFileSync('index.html', page.replace(cityTag, () => `<script id="city">${city}</script>`))
  const standalone = page.replace(code, () => compact.code)
    .replace(cityTag, () => `<script>${city}</script>`)
    .replace('src="title.webp"', `src="data:image/webp;base64,${fs.readFileSync('title.webp').toString('base64')}"`)
    .replace(`'${model}'`, embedded).replace(
    /<script src="(three\.min|terrain)\.js"><\/script>/g,
    (_, name) => '<script>' + (name === 'terrain' ? terrain : fs.readFileSync(name + '.js', 'utf8')) + '</script>')
  fs.writeFileSync('gyan-itte-gyan.html', standalone)
}
build()
