const assert=require('node:assert/strict')
const fs=require('node:fs')
const {collect,release,buildings}=require('./city_release.cjs')
const raw=require('../city.json')
const city=release(raw)
const rows=[['north',[-9.5,3.2,-.314,6.4]],['far',[-5.1,17,-.2994,6.4]],
 ['south',[0,0,2.7785,6.4]],['cross',[0,0,1.2439,10]],['next',[12,70,-.3,6.4]]]
assert.deepEqual(collect(rows),[rows[0],...rows.slice(2)])
assert.equal(collect(rows,{far:'現地で二灯を確認'}).length,5)
assert.equal(collect(rows,{far:'  '}).length,4)
const {positions,exceptions}=require('./signals.json')
const exempt=new Set(Object.keys(exceptions).filter(k=>exceptions[k].trim()).map(k=>JSON.stringify(positions[k])))
for(const key of Object.keys(exceptions))assert(positions[key]&&exceptions[key].trim(),key)
const html=fs.readFileSync('index.html','utf8')
const script=html.match(/<script id="city">([\s\S]*?)<\/script>/)[1]
const signals=Function('THREE',script+';return city.signals')(require('fflate'))
assert.deepEqual(signals,city.signals)
const actual=signals.filter(r=>!exempt.has(JSON.stringify(r))).map((r,i)=>[i,r])
const duplicates=actual.length-collect(actual).length
console.log('配布データに残る二重信号',duplicates)
assert.equal(duplicates,0)
const [a,b]=raw.buildings
const key=([,x,n,dx,dn])=>[x,n,x+dx,n+dn].join(',')
const moved=a.slice()
moved[1]+=10
assert.deepEqual(buildings([a,b],{replace:{[key(a)]:moved},remove:[key(b)],add:[a]}),[moved,a])
console.log('信号の向き・例外と建物の修正を確認')

// 棟を先頭に追加し、残りを逆順にしても各棟の配色は変わらない。
const {colors}=require('./colors.cjs')
const palette=colors(city.buildings)
const extra=[100,123456,234567,10,0,0,10]
assert.deepEqual(colors([extra,...city.buildings.slice().reverse()]).slice(1).reverse(),palette)
assert(palette.every(i=>Number.isInteger(i)&&i>=0&&i<20))
