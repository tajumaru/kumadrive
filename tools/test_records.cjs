const assert=require('node:assert/strict')
const {records,shape,targets}=require('./check_records.cjs')
const raw=require('../city.json')
const {buildingKey}=require('./city_release.cjs')

function invalid(change,pattern){
  const copy=structuredClone(records)
  change(copy)
  shape(copy)
  assert.throws(()=>targets(copy,raw),pattern)
}
const typo=structuredClone(records)
typo.people.areas[0].mix.nromal=1
assert.throws(()=>shape(typo),/未知の項目 nromal/)
invalid(({buildings:b})=>{
  const row=raw.buildings[0],id=buildingKey(row)
  b.replace[id]=row
  b.remove.push(id)
},/buildings.json 重複/)
invalid(r=>r.buildings.remove.push('missing'),/建物が見つかりません/)
invalid(r=>r.signals.omit.push('missing'),/signals.json 対象なし/)
invalid(r=>r.signs.streets[0].signal=[0,0,99],/streets 対象なし/)
invalid(r=>r.people.crossings.push(r.people.crossings[0]),/crossings 重複/)
invalid(r=>r.details.push({...r.details[0]}),/details.json 重複/)
invalid(r=>r.tram.tramStops[0].push(r.tram.kengunTracks[0].length-1),/tramStops 対象なし/)
invalid(r=>r.tram.downtownStops[0][0][0]=99999,/downtownStops 対象なし/)
const repeated=structuredClone(records)
const rise=repeated.bridges[0].approach.rise
rise[1]=rise[0]
assert.throws(()=>shape(repeated),/同じ地点/)
invalid(r=>{r.details.find(d=>d.style==="shops").fronts[0][0]=999},/店先の辺/)
