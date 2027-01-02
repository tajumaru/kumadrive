
 baseTerrain=false
 // 盛り土だけを追加。川の上には地面を張らない。
 for(const key of banks){
 const i=Math.round(key/10000),x=i*10+5,n=(key-i*10000)*10+5
 if(streams.some(s=>distanceSquared(s,x,n)<(s.r+6)**2))continue
 surface(new T.Vector3(x,-.13,-n),0,10,0,10,0xabb09a)
 }
 function street([width,...points],pedestrian=false,route3=false,name='',directions=[]){
 for(let i=0;i<points.length-2;i+=2){
 const [x,n,X,N]=points.slice(i,i+4),dx=X-x,dn=N-n,len=Math.hypot(dx,dn)
 if(!len)continue
 const angle=Math.atan2(-dx,dn),put=local([x,n,angle])
 const segment={oneway:directions.includes(i),name,route3,x,n,ux:dx/len,un:dn/len,len,r:width/2,angle}
 if(pedestrian){
 segment.upper=points[1]>points.at(-1)
 segment.setback=i===points.length-4?(points[1]<N?9:13):0
 malls.push(segment)
 put(0,-.08,-len/2,segment.upper?11:width,.04,len+1,0xe2b888,paving)
 continue
 }
 roads.push(segment)
 put(0,-.025,0,width,.05,width,0x505967,joint)
 if(i===points.length-4)put(0,-.025,-len,width,.05,width,0x505967,joint)
 // 斜めに端へ向かう道も、両側が境界まで届く分だけ描画用に延ばす。
 function extra(px,pn){
 if((px===west||px===east)&&dx)return (segment.r+1.51)*Math.abs(dn/dx)
 if((pn===south||pn===north)&&dn)return (segment.r+1.51)*Math.abs(dx/dn)
 return 0
 }
 const before=extra(x,n),span=len+before+extra(X,N),z=before-span/2
 surfaces.push({...segment,x:x-before*segment.ux,n:n-before*segment.un,len:span,before,road:segment})
 put(0,-.1,z,width+3.02,.12,span+2,0xc7c4ba,paving)
 put(0,-.025,z,width,.05,span+.6,0x505967,asphalt)

 }
 }
 data.roads.forEach((row,i)=>street(row,false,data.route3.includes(i),data.roadNames[i],data.oneway[i]))
 for(const {fork} of data.bridges)if(fork)street(fork.road)
 // 白川口。OSM 442676147 → 1467127428 → 1132970781 → 918091680。
 // 両端は駅前通りの既存の節点に合わせる。
 const stationLoop=[-2159.6,-1368.1,-2167,-1363,-2171,-1361,-2174,-1359,-2190,-1347,
 -2201,-1343,-2210,-1343,-2219,-1340,-2225,-1332,-2224,-1323,-2198,-1277,
 -2195,-1272,-2189,-1269,-2183,-1268,-2173,-1273,-2168,-1275,-2164,-1282,
 -2166,-1290,-2172,-1299,-2182,-1313,-2187,-1322,-2190,-1329,-2189,-1336,
 -2185,-1341,-2179,-1345,-2168,-1353,-2165,-1355,-2160,-1357,-2154.6,-1359.6]
 street([9,...stationLoop],false,false,'熊本駅 白川口')
 // 32m 四方に区切り、斜めの道の角と端の余白まで含めて登録する。
 const cell=v=>Math.floor(v/32)
 function indexStreets(segments){
 const cells=new Map()
 for(const s of segments){
 const X=s.x+s.ux*s.len,N=s.n+s.un*s.len,r=s.r*Math.SQRT2+1
 for(let i=cell(Math.min(s.x,X)-r);i<=cell(Math.max(s.x,X)+r);i++){
 for(let j=cell(Math.min(s.n,N)-r);j<=cell(Math.max(s.n,N)+r);j++){
 const key=i+','+j
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(s)
 }
 }
 }
 return cells
 }
 const streetCells=indexStreets(roads)
 function nearbySegments(cells,s,margin){
 const found=new Set()
 const X=s.x+s.ux*s.len,N=s.n+s.un*s.len
 for(let i=cell(Math.min(s.x,X)-margin);i<=cell(Math.max(s.x,X)+margin);i++)
 for(let j=cell(Math.min(s.n,N)-margin);j<=cell(Math.max(s.n,N)+margin);j++)
 for(const b of cells.get(i+','+j)||[])found.add(b)
 return [...found]
 }
 data.malls.forEach(row=>street([9,...row],true))
 function distanceSquared(s,x,n){
 const dx=x-s.x,dn=n-s.n
 const t=T.MathUtils.clamp(dx*s.ux+dn*s.un,0,s.len)
 return (dx-t*s.ux)**2+(dn-t*s.un)**2
 }
 function contains(segments,x,n){
 if(segments===roads)segments=streetCells.get(cell(x)+','+cell(n))||[]
 return segments.some(s=>distanceSquared(s,x,n)<=s.r*s.r)
 }
 let wrongMeters=0,clearMeters=0
 function checkDirection(s,ux,un,meters){
 if(meters<=0)return
 const dot=s&&ux*s.ux+un*s.un
 if(s?.oneway&&dot<-.8){
 clearMeters=0
 const before=wrongMeters
 wrongMeters+=meters
 if(before<3&&wrongMeters>=3)deduct('一方通行を逆走',5)
 }else if(!s?.oneway||dot>.8){
 clearMeters+=meters
 if(clearMeters>=5||wrongMeters<3)wrongMeters=0
 }
 }
 function updateStreet(meters=0){
 const ux=-Math.sin(yaw),un=Math.cos(yaw)
 let best=Infinity,current,name=''
 for(const s of streetCells.get(cell(x)+','+cell(n))||[]){
 const d=distanceSquared(s,x,n)
 if(d>s.r*s.r)continue
 // 交差点では車の向きに近い道を優先。無名の道も同じ条件で選ぶ。
 const cost=d/(s.r*s.r)+2*(ux*s.un-un*s.ux)**2
 if(cost<best){best=cost;current=s;name=s.name}
 }
 if(meters>0)checkDirection(current,ux,un,meters)
 // 上下線の間の市電軌道も走行可能。
 if(best===Infinity&&contains(rails,x,n))name=x>64||x<-440?'電車通り':'通町筋'
 if(best===Infinity&&onMedian(x,n))name='国道3号'
 if(borrowed)name='チャリチャリ '+name
 if($('title').textContent!==name)$('title').textContent=name
 }
 // 歩道の長方形と、道の両端の丸み・端から少し延びた舗装を調べる。
 function crosses(s,d,a,h,b,w){
 const dx=b.x-s.x-s.ux*d-s.un*a,dn=b.n-s.n-s.un*d+s.ux*a
 const u=dx*s.ux+dn*s.un,v=dx*s.un-dn*s.ux
 const c=b.ux*s.ux+b.un*s.un,k=b.ux*s.un-b.un*s.ux
 const r=b.r
 if(Math.abs(v+k*b.len/2)>=w+Math.abs(k)*b.len/2+r-.00001)return false
 if(Math.abs(dx*b.un-dn*b.ux)>=r+w*Math.abs(c)+h*Math.abs(k)-.00001)return false
 const cap=t=>Math.max(0,Math.abs(u+c*t)-h)**2+Math.max(0,Math.abs(v+k*t)-w)**2<r*r
 if(cap(0)||cap(b.len))return true
 const length=b.len/2+.5
 return Math.abs(u+c*b.len/2)<h+Math.abs(c)*length+Math.abs(k)*r&&
 Math.abs(v+k*b.len/2)<w+Math.abs(k)*length+Math.abs(c)*r&&
 Math.abs(dx*b.ux+dn*b.un+b.len/2)<length+h*Math.abs(c)+w*Math.abs(k)
 }
 const walks=[]
 const population=data.people
 const areas=population.areas.map(a=>({...a,left:a.density}))
 let personSeed=population.seed
 function drawKind(mix){
 personSeed=(Math.imul(personSeed,1664525)+1013904223)>>>0
 let ticket=personSeed/4294967296*Object.values(mix).reduce((a,b)=>a+b,0)
 for(const [kind,weight] of Object.entries(mix)){
 ticket-=weight
 if(ticket<0)return kind==='normal'?undefined:kind
 }
 }
 let medianCells
 function onMedian(X,N){
 return contains(medianCells.get(cell(X)+','+cell(N))||[],X,N)
 }
 function onPavement(X,N){
 return contains(roads,X,N)||contains(rails,X,N)||onMedian(X,N)
 }
 function leftShoulder(X,N,angle){
 if(onPavement(X,N))return false
 const ux=-Math.sin(angle),un=Math.cos(angle)
 return (streetCells.get(cell(X)+','+cell(N))||[]).some(s=>{
 const side=(N-s.n)*ux-(X-s.x)*un
 return Math.abs(ux*s.ux+un*s.un)>.85&&side>s.r&&distanceSquared(s,X,N)<(s.r+3)**2
 })
 }
 async function sidewalks(rails,platforms){
 const displaced=[],sidewalkRuns=[]
 const railCells=indexStreets(rails)
 // 日本の左側通行。分かれた上下線の右側と、並行する線路側は歩く候補から外す。
 function medianSide(s,side){
 if(side===1&&s.oneway&&nearbySegments(streetCells,s,s.r+16).some(b=>
 b.oneway&&s.ux*b.ux+s.un*b.un<-.94&&alongside(b,12)))return true
 return nearbySegments(railCells,s,s.r+6).some(b=>
 Math.abs(s.ux*b.ux+s.un*b.un)>.94&&alongside(b,5))
 function alongside(b,gap){
 const dx=b.x-s.x,dn=b.n-s.n
 const start=dx*s.ux+dn*s.un,end=start+b.len*(s.ux*b.ux+s.un*b.un)
 const lo=Math.max(0,Math.min(start,end)),hi=Math.min(s.len,Math.max(start,end))
 if(hi<=lo)return false
 const t=((lo+hi)/2-start)/(end-start)
 const offset=side*((dx+t*b.len*b.ux)*s.un-(dn+t*b.len*b.un)*s.ux)
 return offset>s.r&&offset<s.r+b.r+gap
 }
 }
 const planted=[],pending=[],spaces=[]
 // 3m 未満の木は同じ区画か隣の8区画に限られる。
 const treeCells=new Map()
 function nearTree(x,n){
 const i=Math.floor(x/3),j=Math.floor(n/3)
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
 const trees=treeCells.get(gridKey(a,b))
 if(trees&&trees.some(([e,h])=>(x-e)**2+(n-h)**2<9))return true
 }
 return false
 }
 // 同じ歩道の中で縁石側、前後の順に空きを探す。半径に壁との余白を加える。
 function streetTree(s,put,at,start,end,color,planter){
 let best
 search:for(let shift=0;shift<=end-start;shift+=.5){
 for(const d of shift?[at-shift,at+shift]:[at]){
 if(d<start||d>end)continue
 for(const inset of [.8,.6,.45]){
 const t=-s.r-inset
 const X=s.x+d*s.ux+t*s.un,N=s.n+d*s.un-t*s.ux
 for(const radius of [.95,.75,.55,.35,.2]){
 if(best&&radius<=best.radius)break
 if(nearBuilding(X,N,radius+.16))continue
 best={t,d,radius}
 break
 }
 if(best?.radius===.95)break search
 }
 }
 }
 if(!best){
 pending.push({x:s.x+at*s.ux,n:s.n+at*s.un,color})
 return
 }
 const {t,d,radius}=best
 const tree=[s.x+d*s.ux+t*s.un,s.n+d*s.un-t*s.ux,radius]
 planted.push(tree)
 const key=gridKey(Math.floor(tree[0]/3),Math.floor(tree[1]/3))
 if(!treeCells.has(key))treeCells.set(key,[])
 treeCells.get(key).push(tree)
 if(!s.road.trees)s.road.trees=[]
 s.road.trees.push([d-s.before,color])
 const w=radius*2
 if(planter){
 put(t,.23,-d,.64,.34,2.4,0x84796b)
 put(t,.49,-d,.6,.32,2.3,0x427643)
 }
 put(t,1.35,-d,.22,2.7,.22,0x80593a)
 put(t,3.25,-d,w,2.65,w,color,leaf)
 }
 // 国道3号は北行きから対向車線の中心まで、交差点でも同じ高さで舗装する。
 // 区間の長さや曲がる位置が上下線で違うので、端点も含めて最寄りの点を探す。
 const route=surfaces.filter(s=>s.name==='国道3号')
 const median=new Map()
 for(const s of route){
 if(s.un<=0)continue
 const opposite=route.filter(t=>t.un<0&&s.ux*t.ux+s.un*t.un<0)
 if(!opposite.length)continue
 const pieces=[],count=Math.ceil(s.len/2)
 median.set(s,pieces)
 let prev
 for(let i=0;i<=count;i++){
 const d=s.len*i/count,x=s.x+s.ux*d,n=s.n+s.un*d
 let best=Infinity,other
 for(const t of opposite){
 const along=T.MathUtils.clamp((x-t.x)*t.ux+(n-t.n)*t.un,0,t.len)
 const X=t.x+t.ux*along,N=t.n+t.un*along
 const dist=(X-x)**2+(N-n)**2
 if(dist<best){best=dist;other=new T.Vector3(X,0,-N)}
 }
 const here=new T.Vector3(x,0,-n),mid=here.clone().lerp(other,.5)
 if(prev){
 drape([prev.here,prev.other,other,here],0x505967,roadTop)
 const dx=mid.x-prev.mid.x,dn=prev.mid.z-mid.z,len=Math.hypot(dx,dn)
 if(len)pieces.push({x:prev.mid.x,n:-prev.mid.z,ux:dx/len,un:dn/len,len,r:Math.max(0,Math.sqrt(best)/2-s.r)})
 }
 prev={here,other,mid}
 }
 }
 medianCells=indexStreets([...median.values()].flat().filter(s=>s.r<7))
 // 電車通りの通町筋〜水道町。上下線とも進行方向の左端に描く。
 const busCanvas=document.createElement('canvas')
 busCanvas.width=256
 busCanvas.height=1024
 const busInk=busCanvas.getContext('2d')
 busInk.fillStyle='white'
 busInk.textAlign='center'
 busInk.textBaseline='middle'
 busInk.font='bold 222px sans-serif'
 Array.from('バス専用').forEach((letter,i)=>busInk.fillText(letter,128,128+i*256))
 const busMap=new T.CanvasTexture(busCanvas)
 busMap.anisotropy=4
 const busPaint=new T.MeshBasicMaterial({map:busMap,transparent:true,depthWrite:false})
 function busLane(s,put,begin,length){
 const offset=1.65-s.r
 put(offset,.005,-begin-length/2,3.2,.01,length,0xa7574b,paving)
 put(offset+1.55,.014,-begin-length/2,.12,.008,length,0xfaf6ed,paving)
 if(length<18)return
 const label=new T.Mesh(new T.PlaneGeometry(1.6,8,2,8),busPaint)
 label.rotation.order='YXZ'
 label.rotation.set(-Math.PI/2,s.angle,0)
 const d=begin+length/2
 label.position.set(s.x+d*s.ux+offset*s.un,.025,-s.n-d*s.un+offset*s.ux)
 label.updateMatrix()
 const vertices=label.geometry.attributes.position
 for(let i=0;i<vertices.count;i++){
 const p=new T.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(label.matrix)
 vertices.setZ(i,ground(p.x,-p.z))
 }
 scene.add(label)
 }
 // 横から入る道の歩道も上下線の間には作らない。
 const paths=indexStreets(surfaces.concat(malls,rails))
 let deadline=performance.now()+12
 let processed=0
 for(const s of surfaces){
 processed++
 if(processed%32===0&&performance.now()>deadline){
 await progress(67+Math.floor(10*processed/surfaces.length))
 deadline=performance.now()+12
 }
 const close=t=>t!==s&&Math.abs(t.x-s.x)<s.len+t.len+t.r+s.r+2&&Math.abs(t.n-s.n)<s.len+t.len+t.r+s.r+2
 const nearby=nearbySegments(paths,s,s.r+3).filter(close)
 for(const m of median.get(s)||[]){
 if(m.r<.22||nearby.some(t=>crosses(m,m.len/2,0,m.len/2,t,.21)))continue
 local([m.x,m.n,Math.atan2(-m.ux,m.un)])(0,.009,-m.len/2,.15,.015,m.len+.03,0xffffff,paving)
 }
 if(s.name!=='国道3号')for(const road of nearby){
 if(median.has(road))nearby.push(...median.get(road).filter(close))
 }
 const put=local([s.x,s.n,s.angle])
 const count=Math.ceil(s.len*2),step=s.len/count
 for(const side of [-1,1]){
 if(s.name==='国道3号'&&side===1)continue
 const width=s.route3?2.65:1.51
 // 歩道に沿った方向と横方向に投影し、16区間ずつ候補を絞る。
 // 道の端の延長0.5mと丸い端を含め、実際の交差は従来通り crosses で判定。
 const offset=side*(s.r+width/2)
 const spans=[]
 for(const b of nearby){
 const dx=b.x-s.x,dn=b.n-s.n
 const u=dx*s.ux+dn*s.un,v=dx*s.un-dn*s.ux-offset
 const du=(b.ux*s.ux+b.un*s.un)*b.len,dv=(b.ux*s.un-b.un*s.ux)*b.len
 if(Math.abs(v+dv/2)>width/2+Math.abs(dv)/2+b.r)continue
 const pad=b.r+.51
 spans.push({b,lo:Math.min(u,u+du)-pad,hi:Math.max(u,u+du)+pad})
 }
 const inside=medianSide(s,side)
 let begin=0
 const candidates=[]
 for(let i=0;i<=count;i++){
 if(i%16===0){
 candidates.length=0
 for(const span of spans)if(span.lo<=(i+16)*step&&span.hi>=i*step)candidates.push(span.b)
 }
 const d=(i+.5)*step
 if(i<count&&!candidates.some(b=>crosses(s,d,offset,step/2,b,width/2)))continue
 const length=i*step-begin,z=-begin-length/2
 if(length>12){
 const d=begin+length/2
 const x=s.x+s.ux*d+side*s.un*(s.r+.8),n=s.n+s.un*d-side*s.ux*(s.r+.8)
 if(!inside&&s.r>=3)sidewalkRuns.push({x,n,s,length})
 // 地区・固定配置の照合は従来の0.8m地点。歩く列は縁石と建物側の端の間に分散する。
 function addWalk(kind,X,N,range){
 const margin=kind==='student'?.58:kind==='suit'?.44:kind==='delivery'?.4:.32
 const inner=.2+margin,outer=width-margin
 const fraction=(walks.length%3)/2
 let shift=inner+(outer-inner)*fraction-.8
 // 建物に近い列では元の位置に向けて戻す。
 while(Math.abs(shift)>.01&&nearBuilding(X+side*s.un*shift,N-side*s.ux*shift,.4))shift/=2
 if(inside)displaced.push(walks.length)
 walks.push({kind,x:X+side*s.un*shift,n:N-side*s.ux*shift,angle:s.angle,ux:s.ux,un:s.un,range})
 }
 const target=population.fixed.find(([X,N])=>Math.abs(X-x)<1&&Math.abs(N-n)<1)
 if(side===1&&target)
 addWalk(target[2]==='normal'?undefined:target[2],x,n,Math.min(16,length/2-2))
 else if(s.r>=3){
 // 中心の前後にも配置し、折り返し位置を端から2m以上離す。
 const stepAlong=Math.min(12,length/4)
 for(const offset of [0,-stepAlong,stepAlong]){
 const X=x+s.ux*offset,N=n+s.un*offset
 const area=areas.find(a=>a.left&&Math.hypot(X-a.x,N-a.n)<a.radius)
 if(!area||nearBuilding(X,N,.4))continue
 area.left--
 addWalk(drawKind(area.mix),X,N,Math.min(12,length/2-2-Math.abs(offset)))
 }
 }
 }
 if(length>.2){
 const X=s.x-z*s.ux,N=s.n-z*s.un
 if(side<0&&s.name==='通町筋'&&s.r===5&&Math.abs(s.ux)>.8){
 // 通町筋の停留所付近から水道町交差点の手前まで。道路の分割位置に依存させない。
 const from=(-37-s.x)/s.ux,to=(85-s.x)/s.ux
 const start=Math.max(begin,Math.min(from,to)),end=Math.min(i*step,Math.max(from,to))
 if(end>start)busLane(s,put,start,end-start)
 }
 const brick=approaches.some(({brick:[w,n,e,s]})=>X>w&&X<e&&N<n&&N>s)
 const kuhonji=s.r===5&&X>320&&X<550&&Math.abs(X+N-150)<30
 const tiled=(s.name==="栄通り"&&N>106||s.name==="いちのいち二番街"||s.name==="いちのいち三番街")&&X>-445&&X<-330&&N>65&&N<185
 put(side*(s.r+.095+width/2),.025,z,width-.19,.19,length,tiled?0xbfbcb5:brick?0xb9705d:kuhonji?0xb56f60:0xbbada0,paving)
 if(tiled){
 // タイルの目地だけを細い帯で描く。交差点では歩道と一緒に途切れる。
 for(const r of [.63,1.07])put(side*(s.r+r),.126,z,.018,.008,length,0x928e89,paving)
 for(let t=.6;t<length;t+=.6)put(side*(s.r+.85),.126,-begin-t,1.3,.008,.022,0x928e89,paving)
 }
 // 水道町から公庫まで。上下線とも左が歩道。交差点で分割した区間だけを使う。
 if(s.name==='国道3号'&&side<0&&N>-139&&N<0){
 if(s.un<0)put(-s.r+.62,.006,z,1.08,.012,length,0x597e99,paving)
 for(let d=begin+7;d<begin+length-4;d+=14){
 const t=-s.r-.68
 if(nearBuilding(s.x+d*s.ux+t*s.un,s.n+d*s.un-t*s.ux,.5))continue
 streetTree(s,put,d,begin+1,i*step-1,0x386443,false)
 }
 for(let d=begin+1;d<begin+length-1;d+=3)
 put(2.85,.008,-d,.32,.016,1.55,0xf4f2e7,paving)
 }
 if(s.route3)put(side*(s.r-.24),.009,z,.15,.015,length,0xffffff,paving)
 put(side*(s.r+.1),.05,z,.2,.22,length,0xede8dc,paving)
 if(s.r>=3)put(side*(s.r+1.24),.13,z,.32,.02,length,0xffbf16,paving)
 // 植え込みの両端まで歩道に載る場所だけに置く。
 const onTruss=s.road.treeSites&&data.bridges.some(b=>b.name===s.road.name)
 if(side<0&&s.road.treeSites&&!onTruss&&length>=2.6)spaces.push({s,put,start:begin+1.3,end:i*step-1.3})
 if(side<0&&s.road.treeSites)for(const [offset,color] of s.road.treeSites){
 const at=offset+s.before
 if(at-1.3<begin||at+1.3>i*step)continue
 if(onTruss)pending.push({x:s.x+at*s.ux,n:s.n+at*s.un,color})
 else streetTree(s,put,at,begin+1.3,i*step-1.3,color,true)
 }
 }
 begin=(i+1)*step
 }
 }
 }
 // 人数と服装は保ったまま、同じ人を最寄りの歩道へ移す。
 const occupied=walks.filter((_,i)=>!displaced.includes(i))
 for(const i of displaced){
 const w=walks[i]
 let best=Infinity,spot
 for(const {x,n,s,length} of sidewalkRuns){
 if(Math.hypot(x-w.x,n-w.n)>best+length/2)continue
 for(let d=0;d<=length/2-4;d+=4)for(const offset of d?[-d,d]:[0]){
 const X=x+s.ux*offset,N=n+s.un*offset,dist=Math.hypot(X-w.x,N-w.n)
 if(dist>=best||nearBuilding(X,N,.4)||occupied.some(p=>(p.x-X)**2+(p.n-N)**2<9))continue
 best=dist
 spot={x:X,n:N,angle:s.angle,ux:s.ux,un:s.un,range:Math.min(w.range,length/2-2-d)}
 }
 }
 Object.assign(w,spot)
 occupied.push(w)
 }
 // ホーム中央の柱を避け、普通の人だけを待ち客にする。
 for(const {x,n,a,base} of platforms)for(const u of [-3,3]){
 const X=x+u*Math.cos(a),N=n+u*Math.sin(a)
 let best=Infinity,person
 for(const w of walks){
 if(w.kind||w.waitY!==undefined)continue
 const dist=(w.x-X)**2+(w.n-N)**2
 if(dist<best){best=dist;person=w}
 }
 Object.assign(person,{x:X,n:N,angle:Math.PI+a,range:0,waitY:base+.36-ground(X,N)})
 }
 // 橋の上や区間全体が壁に重なる場合は、近くの別の歩道の空きへ移す。
 for(const tree of pending){
 let nearest=Infinity,spot
 for(const {s,put,start,end} of spaces){
 const t=-s.r-.8
 for(let d=start;d<=end;d+=2){
 const X=s.x+d*s.ux+t*s.un,N=s.n+d*s.un-t*s.ux
 const distance=(X-tree.x)**2+(N-tree.n)**2
 if(distance>=nearest||nearBuilding(X,N,1.11)||nearTree(X,N))continue
 nearest=distance
 spot={s,put,d}
 }
 }
 if(spot){
 const {s,put,d}=spot
 streetTree(s,put,d,d,d,tree.color,true)
 }
 }
 }
 // 交差点を避けて幅広い通りの歩道に並木を置く。
 for(const s of roads){
 if(s.r<3.5)continue
 for(let d=10;d<s.len-6;d+=22){
 const side=s.r+.95
 const x=s.x+s.ux*d-s.un*side,n=s.n+s.un*d+s.ux*side
 if(contains(roads,x,n)||contains(malls,x,n))continue
 // 追加範囲の並木だけ座標で色を決める。
 const added=x>367.8||n< -909.1
 const color=(added||s.x<-1595||s.x+s.ux*s.len<-1595.01?Math.abs(x%1):rand())<.5?0x459957:0x60ad4f
 if(contains(streams,x,n))continue
 if(!s.treeSites)s.treeSites=[]
 s.treeSites.push([d,color])
 }
 }
 // 全棟の壁・窓・屋上をひとつの頂点列にまとめる。
 const distant=new T.BoxGeometry()
 const vertices=[],colors=[]
 const crown=new T.DodecahedronGeometry(.5),clearVertices=[],clearColors=[]
 let foundation=0
 function face(color,...points){
 const c=new T.Color(color)
 for(const [p,y] of points){
 vertices.push(p.x,y+foundation,-p.y)
 colors.push(c.r,c.g,c.b)
 }
 }
 // 舗装面と歩道の間に公園を敷く。
 for(const coords of data.parks||[]){
 const ring=[]
 for(let i=0;i<coords.length;i+=2)ring.push(new T.Vector2(coords[i],coords[i+1]))
 for(const tri of T.ShapeUtils.triangulateShape(ring,[]))
 drape(tri.map(i=>new T.Vector3(ring[i].x,-.11,-ring[i].y)),0x92bc83)
 }
 // OSM way 254977867。地図の目的地は西面の入口前。
 const post={name:'熊本中央郵便局',x:-1315,n:-284}
 const jfc={name:'日本政策金融公庫',x:-17.7,n:-106.3}
 const fukuda={name:'福田病院',x:-1337,n:-258}
 const center={name:'熊本医療センター',x:-1131,n:196}
 const jikei={name:'慈恵病院',x:-2259,n:1036}
 function stopPanel(label,x,n,a,base,top){
 namePanel(label,x,n,a,base,top+.32,1.62,.58,false,true).material.fog=false
 }
 function namePanel(label,x,n,a,base,y,w,h,guide=false,station=false){
 const canvas=document.createElement('canvas')
 canvas.width=station?536:1024;canvas.height=192
 const ctx=canvas.getContext('2d')
 if(station)ctx.scale(536/1024,1)
 const ink=label==='鶴屋'?'white':station?'#002223':guide?'white':label===post.name?'#c52324':'#006364'
 ctx.fillStyle=label==='鶴屋'?'#c52324':guide?'#0648a5':'white'
 ctx.fillRect(0,0,1024,192)
 ctx.strokeStyle=ctx.fillStyle=ink
 ctx.lineWidth=7;ctx.strokeRect(9,9,1006,174)
 ctx.textBaseline='middle';ctx.textAlign='center'
 ctx.font=station?'bold 158px sans-serif':'bold 142px sans-serif'
 ctx.translate(512,100)
 ctx.scale((label==='P'?570:958)/ctx.measureText(label).width,1)
 ctx.fillText(label,0,0)
 const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)}))
 if(station||label==='鶴屋'||label==='車庫')panel.material.map.anisotropy=4
 panel.rotation.y=a
 panel.position.set(x+.22*Math.sin(a),base+y,-n+.22*Math.cos(a))
 scene.add(panel)
 local([x,n,a],base)(0,y,0,w,h,.36,guide?0x8c9aa5:0x007c81)
 return panel
 }
 // 左の路肩から車道上へ張り出す青い案内板。
 function hospitalGuide(site,x,n,dx,dn,side,arrow){
 const a=Math.atan2(-dx,dn),base=ground(x,n)
 const put=local([x,n,a],base)
 put(-side,3,0,.18,6,.18,0x697987)
 put(-side/2,6,0,side,.17,.17,0x697987)
 namePanel(arrow+' '+site.name,x,n,a,base,6,side*2,1.48,true)
 }
 hospitalGuide(jikei,-2219.8,985,.267,.964,3.4,'←')
 hospitalGuide(jikei,-2148,1026.4,-1,-.026,3.4,'↑')
 hospitalGuide(fukuda,-1459,-251.3,1,-.055,4.7,'↑')
 hospitalGuide(center,-1184,129.6,1,-.238,3.4,'↖')
