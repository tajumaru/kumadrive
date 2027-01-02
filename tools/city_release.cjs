const config = require('./signals.json')
const edits = require('./buildings.json')

// 同じ進入方向で、車道を横切る手前と奥の地図点を一つにする。
function sameApproach([x,n,a],[X,N,b]) {
  return (X-x)**2+(N-n)**2 < 24**2 && Math.cos(a-b) > .94 &&
    Math.abs((X-x)*Math.cos(a)+(N-n)*Math.sin(a)) < 7
}
function collect(entries, exceptions={}) {
  const kept=[], exempt=[]
  for(const [id,row] of entries) {
    if(exceptions[id]?.trim()) exempt.push([id,row])
    else if(!kept.some(([,other])=>sameApproach(row,other))) kept.push([id,row])
  }
  return kept.concat(exempt)
}
function buildingKey([,x,n,dx,dn]) {
  return [x,n,x+dx,n+dn].join(',')
}
function buildings(rows, {replace,remove,add}) {
  // 地上輪郭の最初の二頂点（10cm単位）。並べ替えや高さ変更でも同じ棟を指す。
  const pending=new Set([...Object.keys(replace),...remove])
  if(!pending.size)return rows.concat(add)
  const result=[]
  for(const row of rows) {
    const key=buildingKey(row)
    if(!pending.has(key)&&!(key in replace)&&!remove.includes(key)){result.push(row);continue}
    if(!pending.delete(key))throw Error('建物の指定が重複 '+key)
    if(!remove.includes(key))result.push(replace[key])
  }
  if(pending.size)throw Error('建物が見つかりません '+[...pending])
  return result.concat(add)
}
function signalEntries(raw, {positions,departure,exceptions,omit}, crossings) {
  const priority=new Set([departure,...crossings])
  const all=new Map(raw.signals.map(row=>[row.join(','),row]))
  for(const key of omit)all.delete(key)
  for(const [id,row] of Object.entries(positions))all.set(id,row)
  const entries=[...all].sort(([a],[b])=>Number(priority.has(b))-Number(priority.has(a)))
  return collect(entries,exceptions)
}
function release(raw) {
  const {departure,exceptions}=config
  const people=require('./people.json')
  const crossings=people.crossings.map(c=>c.signal)
  const kept=signalEntries(raw,config,crossings)
  const index=id=>kept.findIndex(([key])=>key===id)
  const city={...raw,people,signs:require('./signs.json'),ports:require('./ports.json'),tram:require('./tram.json'),
    details:require('./details.json'),signals:kept.map(([,row])=>row),crossings:crossings.map(index),
    departure:index(departure),buildings:buildings(raw.buildings,edits)}
  if(city.departure<0||city.crossings.includes(-1))throw Error('出発・横断用の信号がありません')
  const remaining=kept.length-collect(kept,exceptions).length
  console.log('信号',raw.signals.length,'補足・整理後','→',kept.length,'二重の残り',remaining,'例外',kept.filter(([id])=>exceptions[id]).length)
  if(remaining)throw Error('信号の二重')
  return city
}
module.exports={release,collect,buildings,buildingKey,signalEntries}
