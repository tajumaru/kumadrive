// リポジトリの直下で npm install --no-save --package-lock=false terser@5.51.4 three@0.160.0 esbuild@0.28.2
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
  buildSync({
    stdin: {
      contents: 'export {' + [...names].join(',') + '} from "three"',
      resolveDir: require("node:path").dirname(require.resolve("three"))
    },
    bundle: true, globalName: 'THREE', minify: true, outfile: 'three.min.js'
  })
  const page = html.replace(/<script>[\s\S]*?<\/script>/,
    () => '<script>' + code + '</script>')
  fs.writeFileSync('index.html', page)

  const model = 'models/norukuma.glb'
  const embedded = 'data:model/gltf-binary;base64,' + fs.readFileSync(model, 'base64')
  const standalone = page.replace(model, embedded).replace(
    /<script src="(three\.min|terrain|city)\.js"><\/script>/g,
    (_, name) => '<script>' + fs.readFileSync(name + '.js', 'utf8') + '</script>')
  fs.writeFileSync('gyan-itte-gyan.html', standalone)
}
build()
