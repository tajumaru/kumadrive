 $('closeMap').onclick=()=>streetMap.close()
 openMap.onclick=()=>{
 if(!walking&&(!borrowed&&!hazard||parkingMove||v!==0||patrol.parent))return
 resetControls()
 steer=0
 if(goal)route()
 streetMap.showModal()
 mapMode(false,true)
 }
 const kengun='健軍（ピアクレス）'
 const dealer=[76,280,'ディーラー（車の変更）']
 const places=[dealer,[fukuda.x,fukuda.n,fukuda.name],[center.x,center.n,center.name],[jikei.x,jikei.n,jikei.name],
 [post.x,post.n,post.name],[jfc.x,jfc.n,jfc.name],[...data.castle,'熊本城'],[-840,-270,'サクラマチ'],[0,0,'水道町'],[(130.7612-130.7130651)*93465,(32.7770-32.802176)*111195,kengun],[(130.68927-130.7130651)*93465,(32.790278-32.802176)*111195,"熊本駅"],[62.7,-460.1,'ホテル銀橋別荘']]
 for(const [e,b,label] of places)$('places').add(new Option(label))
 $('places').onchange=()=>{
 const p=places[$('places').selectedIndex-1]
 if(p)selectGoal(...p)
 }
 let network,goal,path=[],spoken='',muted=true,arrived=0,nextCheck=0
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n)
 // 道の端点を共有し、水道町から通れる道だけを残す。
 function connect(){
 const nodes=new Map()
 function node(x,n){
 const key=Math.round(x*10)+','+Math.round(n*10)
 if(!nodes.has(key))nodes.set(key,{x,n,links:[],roads:[],incoming:[]})
 return nodes.get(key)
 }
 for(const s of roads){
 const a=node(s.x,s.n),b=node(s.x+s.len*s.ux,s.n+s.len*s.un)
 a.roads.push(s)
 b.roads.push(s)
 b.incoming.push(a)
 if(!s.oneway)a.incoming.push(b)
 a.links.push(b)
 b.links.push(a)
 s.ends=[a,b]
 }
 const set=new Set([node(0,0)])
 for(const a of set)for(const b of a.links)set.add(b)
 network=roads.filter(s=>set.has(s.ends[0]))
 }
 function snap(e,b,driving=false){
 let best=Infinity,road
 for(const s of network){
 const cost=distanceSquared(s,e,b)+(driving?12*(1-Math.abs(s.un*Math.cos(yaw)-s.ux*Math.sin(yaw))):0)
 if(cost<best){best=cost;road=s}
 }
 const t=T.MathUtils.clamp((e-road.x)*road.ux+(b-road.n)*road.un,0,road.len)
 return {x:road.x+t*road.ux,n:road.n+t*road.un,road}
 }
 function selectGoal(e,b,label='指定地点'){
 try{window.speechSynthesis?.getVoices()}catch{}
 if(!network)connect()
 goal=snap(e,b)
 goal.label=label
 goal.dist=0
 // 目的地から逆向きに最短距離を求める。走行時は現在地から次の点をたどるだけ。
 for(const s of network)for(const a of s.ends)a.dist=Infinity
 const queue=new Set()
 function relax(a,b){
 const d=b.dist+gap(a,b)
 if(d<a.dist){a.dist=d;a.next=b;queue.add(a)}
 }
 for(const a of goal.road.ends)if(!goal.road.oneway||a===goal.road.ends[0]||gap(a,goal)<.01)relax(a,goal)
 while(queue.size){
 let a
 for(const b of queue)if(!a||b.dist<a.dist)a=b
 queue.delete(a)
 for(const b of a.incoming)relax(b,a)
 }
 silence()
 spoken=''
 arrived=nextCheck=0
 $('places').selectedIndex=places.findIndex(p=>p[2]===label)+1
 $('destination').textContent='目的地　'+label
 $('cancelRoute').hidden=false
 route()
 drawMap()
 }
 function route(){
 const p=snap(x,n,true)
 const [a,b]=p.road.ends
 const direct=p.road===goal.road&&(!p.road.oneway||gap(a,p)<=gap(a,goal))
 let next=direct?goal:!p.road.oneway&&a.dist+gap(a,p)<=b.dist+gap(b,p)?a:b
 if(!Number.isFinite(next.dist)){path=[];p.dist=Infinity;return p}
 p.dist=gap(p,next)+next.dist
 path=[p]
 for(;next;next=next.next)if(gap(path[path.length-1],next)>.01)path.push(next)
 return p
 }
