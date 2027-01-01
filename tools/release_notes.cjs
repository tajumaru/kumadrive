const fs=require('node:fs')
const html=fs.readFileSync('gyan-itte-gyan.html','utf8')
const script=html.match(/<script>(const city = [\s\S]*?)<\/script>/)[1]
// 展開には依存ライブラリを不要にする。
const city=Function('THREE',script+';return city')({gunzipSync:require('node:zlib').gunzipSync})
const date=new Date().toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'})
console.log('v'+require('./version.json').version,date+'（日本時間）',process.argv[2])
console.log('\n道路',city.roads.length,'件、信号',city.signals.length,'件、建物',city.buildings.length,'棟')
console.log('\n単一ファイル',Buffer.byteLength(html),'バイト')
