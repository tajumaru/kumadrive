// リポジトリの直下で npm install --no-save --package-lock=false terser@5.51.4 three@0.160.0 esbuild@0.28.2 fflate@0.8.2
// tools/game.js を編集後、node tools/build_game.cjs で再生成。
const fs = require('node:fs')
const { minify } = require('terser')
const { buildSync } = require('esbuild')

async function build() {
  const source = fs.readFileSync('tools/game.js', 'utf8')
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
  const splash = fs.readFileSync('tools/splash.html', 'utf8')
  const page = html.replace(/<(?:div|dialog) id="loading"[\s\S]*?(?=<script src="three.min.js">)/, () => splash)
    .replace(/<script>[\s\S]*?<\/script>/,
    () => '<script>' + code + '</script>')
  fs.writeFileSync('index.html', page)

  const model = 'models/norukuma.glb'
  function unpack(bytes) {
    const packed = require('node:zlib').gzipSync(bytes, { level: 9 }).toString('base64')
    return `THREE.gunzipSync(Uint8Array.from(atob('${packed}'), c=>c.charCodeAt(0)))`
  }
  const embedded = unpack(fs.readFileSync(model)) + '.buffer'
  // 既存の差分座標と復元処理はそのままに、単一版では JSON 部分だけ圧縮。
  const city = fs.readFileSync('city.js', 'utf8').replace(/^const city = (.*);/m, (_, json) => {
    JSON.parse(json)
    return `const city = JSON.parse(new TextDecoder().decode(${unpack(json)}));`
  })
  // 単一版だけ変数名を短縮し、標高も街と同じ方法で格納して絵の分を抑える。
  const compact = await minify(source, { compress: false, format: { quote_style: 3 } })
  const terrain = fs.readFileSync('terrain.js', 'utf8').replace(/const terrain = (.*)/, (_, json) => {
    JSON.parse(json)
    return `const terrain = JSON.parse(new TextDecoder().decode(${unpack(json)}))`
  })
  const standalone = page.replace(code, () => compact.code)
    .replace('src="title.webp"', `src="data:image/webp;base64,${fs.readFileSync('title.webp').toString('base64')}"`)
    .replace(`'${model}'`, embedded).replace(
    /<script src="(three\.min|terrain|city)\.js"><\/script>/g,
    (_, name) => '<script>' + (name === 'city' ? city : name === 'terrain' ? terrain : fs.readFileSync(name + '.js', 'utf8')) + '</script>')
  fs.writeFileSync('gyan-itte-gyan.html', standalone)
}
build()
