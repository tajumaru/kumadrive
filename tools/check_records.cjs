const assert=require('node:assert/strict')
const {buildings,buildingKey,signalEntries}=require('./city_release.cjs')
const files=['buildings','details','signals','signs','people','ports','tram','bridges','verify_points']
const records=Object.fromEntries(files.map(name=>[name,require('./'+name+'.json')]))

function keys(path,row,required,optional=''){
  assert(row && typeof row==='object' && !Array.isArray(row),path+' の形が違います')
  const allowed=new Set((required+' '+optional).split(' ').filter(Boolean))
  for(const k of Object.keys(row))assert(allowed.has(k),path+' 未知の項目 '+k)
  for(const k of required.split(' ').filter(Boolean))assert(Object.hasOwn(row,k),path+' に必要な項目 '+k)
}
function numbers(path,row,length){
  assert(Array.isArray(row)&&row.length===length&&row.every(Number.isFinite),path+' の数値列が不正です')
}
function shape({buildings:b,details,signals:s,signs,people:p,ports,tram,bridges,verify_points}){
  keys('buildings.json',b,'replace remove add')
  for(const [path,map] of [['buildings.json replace',b.replace],['signals.json positions',s.positions],['signals.json exceptions',s.exceptions]]){
    assert(map&&typeof map==='object'&&!Array.isArray(map),path+' の形が違います')
  }
  assert(Array.isArray(b.remove)&&Array.isArray(b.add),'buildings.json remove / add')
  for(const row of [...Object.values(b.replace),...b.add]){
    assert(row.length>=7&&row.length%2===1,'buildings.json 輪郭が不正です')
    numbers('buildings.json',row,row.length)
  }
  details.forEach((d,i)=>{
    keys('details.json['+i+']',d,'name x n style','nextX floors stone main doors sideSign width bay source note fronts')
    if(Object.hasOwn(d,'bay'))numbers('details.json bay',d.bay,3)
    if(d.style==='shops')for(const [edge,kind] of d.fronts){
      assert(Number.isInteger(edge)&&edge>=0&&['glass','pots','bench','plain'].includes(kind),'details.json 店先')
    }
    d.doors?.forEach(r=>numbers('details.json doors',r,4))
  })
  keys('signals.json',s,'departure exceptions positions omit')
  assert(Array.isArray(s.omit),'signals.json omit')
  for(const row of Object.values(s.positions))numbers('signals.json positions',row,5)
  keys('signs.json',signs,'streets guides')
  signs.streets.forEach((r,i)=>{
    keys('signs.json streets['+i+']',r,'signal before area street','height')
    numbers('signs.json signal',r.signal,3)
  })
  signs.guides.forEach((r,i)=>keys('signs.json guides['+i+']',r,'name x n heading pole','left ahead right sideRoute prefRoute'))
  for(const guide of signs.guides){
    for(const key of ['left','ahead','right']){
      if(key in guide)assert(Array.isArray(guide[key])&&guide[key].every(x=>typeof x==='string'),'signs.json guides '+key)
    }
  }
  keys('people.json',p,'seed areas mall fixed crossings')
  keys('people.json mall',p.mall,'north minLength lanes mix')
  p.areas.forEach((r,i)=>keys('people.json areas['+i+']',r,'name x n radius density mix'))
  for(const r of [...p.areas,p.mall])keys('people.json mix',r.mix,'','normal suit student bike delivery cart')
  p.crossings.forEach((r,i)=>keys('people.json crossings['+i+']',r,'signal kind'))
  for(const r of p.fixed)assert(Array.isArray(r)&&[2,3].includes(r.length),'people.json fixed')
  for(const r of ports)assert(Array.isArray(r)&&r.length===4,'ports.json')
  keys('tram.json',tram,'shinmachi kengunTracks tramStops downtownStops')
  for(const lines of Object.values(tram))assert(Array.isArray(lines)&&lines.length===2,'tram.json 上下線')
  for(const line of [...tram.shinmachi,...tram.kengunTracks])line.forEach(r=>numbers('tram.json',r,2))
  for(const line of tram.downtownStops)for(const r of line)assert(Array.isArray(r)&&r.length===3,'tram.json downtownStops')
  for(const row of bridges){
    const path='bridges.json'
    keys(path,row,'name from to width height panels inset steel stone','fork approach')
    numbers(path,row.from,2)
    numbers(path,row.to,2)
    assert([row.width,row.height,row.panels,row.inset].every(v=>Number.isFinite(v)&&v>0)&&Number.isInteger(row.panels),path)
    assert(2*row.inset<Math.hypot(row.from[0]-row.to[0],row.from[1]-row.to[1]),path)
    for(const color of [row.steel,row.stone])assert(/^#[0-9a-f]{6}$/i.test(color),path)
    if(row.approach){
      const a=row.approach
      keys(path,a,'rise brick rail fence hedges trees poles','parking')
      numbers(path,a.brick,4)
      for(const [key,size] of Object.entries({rise:3,rail:2,fence:2,hedges:4,trees:2,poles:2})){
        assert(Array.isArray(a[key])&&a[key].length>=2,path)
        a[key].forEach((p,i)=>{
          numbers(path,p,size)
          if(key==='rise'||key==='rail'||key==='fence'){
            const q=a[key][i-1]
            assert(!q||p[0]!==q[0]||p[1]!==q[1],path+' 同じ地点が連続しています')
          }
        })
      }
      if(a.parking){
        numbers(path,a.parking,a.parking.length)
        for(const i of a.parking.slice(3))assert(Number.isInteger(i)&&i>=0&&i<a.parking[2],path)
        assert(Number.isInteger(a.parking[2])&&a.parking[2]>0,path)
      }
    }
    if(row.fork){
      keys(path,row.fork,'road island')
      const {road,island}=row.fork
      assert(road.length>=5&&road.length%2===1&&road[0]>0&&island.length===3,path)
      numbers(path,road,road.length)
      island.forEach(p=>numbers(path,p,2))
    }
  }
  verify_points.forEach(r=>keys('verify_points.json',r,'name x n','heading map'))
}

function unique(path,ids,existing){
  const seen=new Set()
  for(const id of ids){
    assert(!seen.has(id),path+' 重複 '+id)
    if(existing)assert(existing.has(id),path+' 対象なし '+id)
    seen.add(id)
  }
}
function targets({buildings:b,details,signals:s,signs,people:p,ports,tram,bridges,verify_points},raw){
  unique('buildings.json',[...Object.keys(b.replace),...b.remove])
  const rows=buildings(raw.buildings,b)
  const added=new Set(b.add.map(buildingKey))
  unique('buildings.json add',rows.map(buildingKey).filter(k=>added.has(k)))

  // 描画と同じ順で最初に一致する指定を使う。後ろに隠れた指定も検出する。
  const used=new Set()
  for(const [,x,n,dx,...rest] of rows){
    const d=details.find(r=>r.x===x/10&&r.n===n/10&&(r.nextX===undefined||r.nextX===(x+dx)/10))
    if(d)used.add(d)
    if(d?.fronts)for(const [edge] of d.fronts)assert(edge<(rest.length+3)/2,"店先の辺がありません "+d.name)
  }
  unique('details.json',details.map(r=>[r.x,r.n,r.nextX].join()))
  for(const d of details)assert(used.has(d),'details.json 対象なし '+d.name)

  unique('signals.json',[...s.omit,...Object.keys(s.positions)],new Set(raw.signals.map(String)))
  unique('signals.json positions',Object.values(s.positions).map(r=>r.slice(0,3).join()))
  const crossings=p.crossings.map(r=>r.signal)
  const kept=signalEntries(raw,s,crossings)
  const ids=new Set(kept.map(([id])=>id))
  unique('signals.json departure',[s.departure],ids)
  unique('signals.json exceptions',Object.keys(s.exceptions),ids)
  unique('people.json crossings',crossings,ids)
  const approaches=new Set(kept.map(([,r])=>r.slice(0,3).join()))
  unique('signs.json streets',signs.streets.map(r=>r.signal.join()),approaches)
  unique('signs.json guides',signs.guides.map(r=>[r.x,r.n,r.heading].join()))
  unique('people.json areas',p.areas.map(r=>[r.x,r.n].join()))
  unique('people.json fixed',p.fixed.map(r=>r.slice(0,2).join()))
  unique('ports.json',ports.map(r=>r[2]))
  unique('bridges.json',bridges.map(r=>r.name),new Set(Object.values(raw.roadNames)))
  for(const {name,from,to,width} of bridges){
    const found=new Set()
    raw.roads.forEach(([w,...line],i)=>{
      if(raw.roadNames[i]!==name||w!==width*10)return
      let x=0,n=0
      for(let j=0;j<line.length;j+=2){
        x+=line[j];n+=line[j+1]
        found.add([x/10,n/10].join())
      }
    })
    assert(found.has(from.join())&&found.has(to.join()),name+' の両端と幅を確認してください')
  }
  unique('verify_points.json',verify_points.map(r=>r.name))
  tram.tramStops.forEach((indices,i)=>unique('tram.json tramStops',indices,new Set(tram.kengunTracks[i].slice(0,-1).keys())))
  tram.downtownStops.forEach((line,i)=>{
    unique('tram.json downtownStops',line.map(r=>r.slice(0,2).join()))
    // ゲームが電停を置くのは線路の区間から1m以内。終点は次の区間で扱う。
    for(const [e,b,name] of line){
      const track=raw.tracks[i]
      const found=track?.some(([x,n],j)=>{
        if(!track[j+1])return false
        const dx=track[j+1][0]-x,dn=track[j+1][1]-n
        const t=((e-x)*dx+(b-n)*dn)/(dx*dx+dn*dn)
        return t>=0&&t<1&&Math.hypot(e-x-t*dx,b-n-t*dn)<=1
      })
      assert(found,'tram.json downtownStops 対象なし '+name)
    }
  })
}
module.exports={records,shape,targets,files}
