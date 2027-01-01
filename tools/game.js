const $=id=>document.getElementById(id)
game(city)
async function game(data){
 const loading=$('loading')
 function progress(percent){
 $('percent').textContent='街を読み込み中　'+percent+'%'
 return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
 }
 await progress(15)
 const T=THREE
 document.title=data.name+' | ギャン行ってギャン'
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.15,1100),renderer=new T.WebGLRenderer({antialias:true})
 document.body.append(renderer.domElement)
 function resize(){renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
 window.onresize=()=>{resize();if(!$("result").hidden)renderer.render(scene,cam)};resize()
 scene.background=new T.Color(0x75caff);scene.fog=new T.FogExp2(0xd7edfa,.008)
 scene.add(new T.HemisphereLight(0xfffaff,0xb3bfd8,1.7))
 const sun=new T.DirectionalLight(0xffefd2,2);sun.position.set(5,10,3);scene.add(sun)
 const cube=new T.BoxGeometry(),leaf=new T.DodecahedronGeometry(.5),batches=new Map()
 // 60m 格子を南東から北西へ分割。車や支柱にも同じ三角形の高さを使う。
 // 白川の中心から岸へ滑らかに下げる。水面は元の標高に残す。
 const rises=new Map(),bridgeCells=new Set()
 const gridKey=(i,j)=>i*10000+j
 for(const [width,line] of terrain.rivers){
 if(width!==72)continue
 for(let k=1;k<line.length;k++){
 const [x,n]=line[k-1],[X,N]=line[k],len=Math.hypot(X-x,N-n)
 const s={x,n,len,ux:(X-x)/len,un:(N-n)/len}
 for(let i=Math.floor((Math.min(x,X)-60)/10);i<=(Math.max(x,X)+60)/10;i++)
 for(let j=Math.floor((Math.min(n,N)-60)/10);j<=(Math.max(n,N)+60)/10;j++){
 const d=Math.sqrt(distanceSquared(s,i*10,j*10))
 if(d>=60)continue
 const key=gridKey(i,j)
 rises.set(key,Math.max(rises.get(key)||0,.65*(1+Math.cos(Math.PI*d/60))))
 for(const a of [i-1,i])for(const b of [j-1,j])bridgeCells.add(gridKey(Math.floor(a/6),Math.floor(b/6)))
 }
 }
 }
 function rise(x,n){
 const i=Math.floor(x/10),j=Math.floor(n/10),a=x/10-i,b=n/10-j
 const h=(u,v)=>rises.get(gridKey(u,v))||0
 return a+b<=1?h(i,j)*(1-a-b)+h(i+1,j)*a+h(i,j+1)*b:
 h(i+1,j+1)*(a+b-1)+h(i,j+1)*(1-a)+h(i+1,j)*(1-b)
 }
 let baseTerrain=true
 function ground(x,n){
 const u=T.MathUtils.clamp((x-terrain.x0)/60,0,terrain.grid[0].length-1.00001),v=T.MathUtils.clamp((n-terrain.n0)/60,0,terrain.grid.length-1.00001)
 const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
 const lo=terrain.grid[j],hi=terrain.grid[j+1]
 return (baseTerrain?0:rise(x,n))+.1*(a+b<=1?lo[i]*(1-a-b)+lo[i+1]*a+hi[i]*b:
 hi[i+1]*(a+b-1)+hi[i]*(1-a)+lo[i+1]*(1-b))
 }
 const land=new Map(),roadTop=new Map()
 const axes=[p=>p.x,p=>p.z,p=>p.x-p.z]
 // 凸多角形を格子の境界で切る。路面・公園・水面が坂に埋まらないようにする。
 function drape(poly,color,target=land,axis=0){
 for(;axis<6;axis++){
 if(axis===3){
 const x=(poly[0].x+poly[1].x+poly[2].x)/3,n=-(poly[0].z+poly[1].z+poly[2].z)/3
 if(baseTerrain||!bridgeCells.has(gridKey(Math.floor(x/60),Math.floor(n/60))))break
 }
 const size=axis<3?60:10
 const value=axes[axis%3],values=poly.map(value)
 const cut=(Math.floor((Math.min(...values)+1e-6)/size)+1)*size
 if(cut>=Math.max(...values)-1e-6)continue
 const left=[],right=[]
 let prev=poly.at(-1),s=value(prev)-cut
 for(const p of poly){
 const t=value(p)-cut
 if(s*t<0){
 const edge=prev.clone().lerp(p,s/(s-t))
 left.push(edge);right.push(edge)
 }
 if(t<=0)left.push(p)
 if(t>=0)right.push(p)
 prev=p;s=t
 }
 drape(left,color,target,axis+1)
 drape(right,color,target,axis)
 return
 }
 // 遠くの路面をまとめて描画対象から外せるように区切る。
 const key=Math.floor(poly[0].x/256)+','+Math.floor(poly[0].z/256)
 if(!target.has(key))target.set(key,{points:[],colors:[]})
 const batch=target.get(key)
 const c=new T.Color(color)
 for(let i=2;i<poly.length;i++)for(const p of [poly[0],poly[i-1],poly[i]]){
 batch.points.push(p.x,p.y+ground(p.x,-p.z),p.z)
 batch.colors.push(c.r,c.g,c.b)
 }
 }
 const vertical=new T.Vector3(0,1,0)
 // 道路や歩道は中心と寸法だけ先に記録し、近づいた区画から坂に合わせる。
 const streets=new Map()
 function surface(p,a,w,h,d,c,geo){
 if(baseTerrain||Math.max(w,d)>200)return buildSurface(p,a,w,h,d,c,geo)
 const x=Math.floor(p.x/256)*256+128,n=Math.floor(-p.z/256)*256+128
 const key=gridKey(x,n)
 if(!streets.has(key))streets.set(key,{x,n,parts:[]})
 streets.get(key).parts.push([p,a,w,h,d,c,geo])
 }
 function buildSurface(p,a,w,h,d,c,geo){
 const point=(x,z)=>new T.Vector3(x,h/2,z).applyAxisAngle(vertical,a).add(p)
 const ring=geo===joint?Array.from({length:12},(_,i)=>point(Math.sin(i*Math.PI/6)*w/2,Math.cos(i*Math.PI/6)*d/2)):
 [point(-w/2,-d/2),point(-w/2,d/2),point(w/2,d/2),point(w/2,-d/2)]
 drape(ring,c,geo===asphalt||geo===joint?roadTop:land)
 if(h>.14)ring.forEach((q,i)=>{
 const r=ring[(i+1)%ring.length]
 drape([q,q.clone().setY(q.y-h),r.clone().setY(r.y-h),r],c)
 })
 }
 function block(p,y,w,h,d,c,geo=cube,base){
 if(geo===paving||geo===asphalt||geo===joint||(geo===cube&&p.y<.11&&h<.11))
 return surface(p,y,w,h,d,c,geo)
 p.y+=base??ground(p.x,-p.z)
 if(!batches.has(geo))batches.set(geo,[])
 const m=new T.Matrix4().makeRotationY(y).scale(new T.Vector3(w,h,d)).setPosition(p)
 batches.get(geo).push([m,new T.Color(c)])
 }
 let seed=data.seed
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // 地図の座標は東と北が正。Three.js では北が -Z。
 function local([east,north,angle],base){
 const origin=new T.Vector3(east,0,-north),axis=new T.Vector3(0,1,0)
 return (x,y,z,w,h,d,c,g)=>block(new T.Vector3(x,y,z).applyAxisAngle(axis,angle).add(origin),angle,w,h,d,c,g,base)
 }

 // 道路と歩道は同じ中心線から作る。判定用には各区間の単位ベクトルを保存。
 const roads=[],malls=[],surfaces=[]
 const paving=new T.BoxGeometry()
 const asphalt=new T.BoxGeometry()
 const joint=new T.CylinderGeometry(.5,.5,1,12)
 const [west,south,east,north]=data.bounds
 drape([[west,south],[east,south],[east,north],[west,north]].map(([x,n])=>new T.Vector3(x,-.15,-n)),0xbcbdbb)
 const streams=[]
 for(const [width,line] of terrain.rivers){
 for(let i=1;i<line.length;i++){
 const [x,n]=line[i-1],dx=line[i][0]-x,dn=line[i][1]-n,len=Math.hypot(dx,dn)
 const a=Math.atan2(-dx,dn)
 streams.push({x,n,len,ux:dx/len,un:dn/len,r:width/2})
 for(const [w,y,c] of [[width+3,-.099,0x768e85],[width,-.075,0x279ac5]]){
 surface(new T.Vector3(x+dx/2,y,-n-dn/2),a,w,0,len,c)
 surface(new T.Vector3(x,y,-n),a,w,0,w,c,joint)
 }
 }
 }

 baseTerrain=false
 function street([width,...points],pedestrian=false,route3=false,name=''){
 for(let i=0;i<points.length-2;i+=2){
 const [x,n,X,N]=points.slice(i,i+4),dx=X-x,dn=N-n,len=Math.hypot(dx,dn)
 if(!len)continue
 const angle=Math.atan2(-dx,dn),put=local([x,n,angle])
 const segment={name,route3,x,n,ux:dx/len,un:dn/len,len,r:width/2,angle}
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
 data.roads.forEach((row,i)=>street(row,false,data.route3.includes(i),data.roadNames[i]))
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
 function updateStreet(){
 const ux=-Math.sin(yaw),un=Math.cos(yaw)
 let best=Infinity,name=''
 for(const s of streetCells.get(cell(x)+','+cell(n))||[]){
 const d=distanceSquared(s,x,n)
 if(d>s.r*s.r)continue
 // 交差点では車の向きに近い道を優先。無名の道も同じ条件で選ぶ。
 const cost=d/(s.r*s.r)+2*(ux*s.un-un*s.ux)**2
 if(cost<best){best=cost;name=s.name}
 }
 // 上下線の間の市電軌道も走行可能。
 if(best===Infinity&&contains(rails,x,n))name=x>64||x<-440?'電車通り':'通町筋'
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
 // 歩道の中心付近を指定。植え込みのない側で、交差点まで続く一区間を使う。
 const walkTargets=[
 [-1200,-893],[-1195,-789], // 熊本駅方向（駅前は地図の外）
 [-613,551],[-781,541],[-1043,402],[-1025,392], // 熊本城・二の丸
 [-746,-298],[-667,-285], // 辛島公園
 [-504,-142],[-249,40], // 下通
 [-226,271],[-122,405], // 上通
 [-361,103],[-300,162],[-193,372],[-543,528],[-664,599],[-775,-26],
 [-164,-253,'delivery'],[-384,-181,'delivery'],[-149,246,'delivery'],
 [-140,350,'delivery'],[-108,201,'delivery'],[-590,-114,'delivery'],
 [87,-22,'bike'],[-267,-220,'bike'],[-24,207,'bike'],[101,75,'bike'],
 [250,761,'bike'],[-88,449,'bike'],
 [-647,-95,'suit'],[-18,-151,'suit'],[79,16,'suit'],[-95,336,'suit'],[6,-85,'suit'],
 [157,238,'cart'],[287,403,'cart'],[210,709,'cart'],[324,544,'cart'],
 [131,274,'student'],[201,252,'student'],[311,754,'student'],[195,569,'student']
 ]
 const walks=[]
 const downtown=[[-760,-185,14],[0,0,14]]

 function sidewalks(rails){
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
 // 横から入る道の歩道も上下線の間には作らない。
 const paths=indexStreets(surfaces.concat(malls,rails))
 for(const s of surfaces){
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
 let begin=0
 for(let i=0;i<=count;i++){
 const d=(i+.5)*step
 if(i<count&&!nearby.some(b=>crosses(s,d,side*(s.r+width/2),step/2,b,width/2)))continue
 const length=i*step-begin,z=-begin-length/2
 if(length>12){
 const d=begin+length/2
 const x=s.x+s.ux*d+side*s.un*(s.r+.8),n=s.n+s.un*d-side*s.ux*(s.r+.8)
 const target=walkTargets.find(([X,N])=>Math.abs(X-x)<1&&Math.abs(N-n)<1)
 const area=downtown.find(([X,N,left])=>left&&Math.hypot(x-X,n-N)<190)
 if(side===1&&target)
 walks.push({kind:target[2],x,n,angle:s.angle,ux:s.ux,un:s.un,range:Math.min(16,length/2-2)})
 else if(area&&s.r>=3&&!nearBuilding(x,n,.4)){
 area[2]--
 walks.push({x,n,angle:s.angle,ux:s.ux,un:s.un,range:Math.min(12,length/2-2)})
 }
 }
 if(length>.2){
 put(side*(s.r+.095+width/2),.025,z,width-.19,.19,length,0xbbada0,paving)
 if(s.route3)put(side*(s.r-.24),.009,z,.15,.015,length,0xffffff,paving)
 put(side*(s.r+.1),.05,z,.2,.22,length,0xede8dc,paving)
 if(s.r>=3)put(side*(s.r+1.24),.13,z,.32,.02,length,0xffbf16,paving)
 // 植え込みの両端まで歩道に載る場所だけに置く。
 if(side<0&&s.road.trees)for(const [offset,plant] of s.road.trees){
 const at=offset+s.before
 if(at-1.3>=begin&&at+1.3<=i*step)plant()
 }
 }
 begin=(i+1)*step
 }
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
 // 追加範囲の並木で従来の建物の色が変わらないようにする。
 const added=x>367.8||n< -909.1
 const color=(added||s.x<-1595||s.x+s.ux*s.len<-1595.01?Math.abs(x%1):rand())<.5?0x459957:0x60ad4f
 if(contains(streams,x,n))continue
 if(!s.trees)s.trees=[]
 s.trees.push([d,()=>{
 const tree=local([x-.36*s.un,n+.36*s.ux,s.angle])
 tree(0,.23,0,.78,.34,2.6,0x84796b)
 tree(0,.49,0,.75,.32,2.5,0x427643)
 tree(0,1.6,0,.3,3.2,.3,0x80593a)
 tree(0,4.2,0,3.1,4,3.1,color,leaf)
 }])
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
 // 道路側から見て左端→右端。建物は地上輪郭の先頭座標で識別。
 const jikei={name:'慈恵病院',x:-2259,n:1036}
 const hospitals=[
 [jikei,-2299.3,1059,[-2264.4,1036.9,-2246.8,1037.9]],
 [fukuda,-1323.1,-229.7,[-1350,-249.5,-1325.2,-251.1],[-1348.4,-218,-1350,-249.5]],
 [fukuda,-1341.6,-171.6,[-1353.2,-208.8,-1322.3,-223.5]],
 [center,-1182,262.6,[-1177,191.7,-1141.3,186.9],[-1191,175.1,-1195.9,138.8]]
 ]
 function stopPanel(label,x,n,a,base,top){
 namePanel(label,x,n,a,base,top+.32,1.62,.58,false,true).material.fog=false
 }
 function namePanel(label,x,n,a,base,y,w,h,guide=false,station=false){
 const canvas=document.createElement('canvas')
 canvas.width=station?536:1024;canvas.height=192
 const ctx=canvas.getContext('2d')
 if(station)ctx.scale(536/1024,1)
 const ink=station?'#002223':guide?'white':(label===post.name||label==='鶴屋')?'#c52324':'#006364'
 ctx.fillStyle=guide?'#0648a5':'white'
 ctx.fillRect(0,0,1024,192)
 ctx.strokeStyle=ctx.fillStyle=ink
 ctx.lineWidth=7;ctx.strokeRect(9,9,1006,174)
 ctx.textBaseline='middle';ctx.textAlign='center'
 ctx.font=station?'bold 158px sans-serif':'bold 142px sans-serif'
 ctx.translate(512,100)
 ctx.scale((label==='P'?570:958)/ctx.measureText(label).width,1)
 ctx.fillText(label,0,0)
 const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)}))
 if(station)panel.material.map.anisotropy=4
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
 // 建物の輪郭を道路と同じ32m区画に登録。車体の半対角と検査間隔分を確保。
 const lots=new Map()
 function nearBuilding(X,N,r=2.15){
 for(const outline of lots.get(cell(X)+','+cell(N))||[]){
 const ring=outline()
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const a=ring[j],b=ring[i],dx=b.x-a.x,dn=b.y-a.y
 const t=T.MathUtils.clamp(((X-a.x)*dx+(N-a.y)*dn)/(dx*dx+dn*dn||1),0,1)
 if((X-a.x-t*dx)**2+(N-a.y-t*dn)**2<r*r)return true
 if((a.y>N)!==(b.y>N)&&X<a.x+(N-a.y)*dx/dn)inside=!inside
 }
 if(inside)return true
 }
 return false
 }
 // 一般の建物は近くの街区だけ立体にする。駐車判定は未準備の輪郭もその場で作れる。
 await progress(35)
 const districts=new Map()
 function updateDistricts(X,N){
 for(const d of streets.values()){
 const distance=Math.abs(X-d.x)+Math.abs(N-d.n)
 if(distance<1150&&!d.meshes){
 for(const part of d.parts)buildSurface(...part)
 d.meshes=[...drawSurface(land,landMaterial),...drawSurface(roadTop,roadMaterial)]
 }else if(distance>1400&&d.meshes){
 for(const mesh of d.meshes){
 scene.remove(mesh)
 mesh.geometry.dispose()
 }
 d.meshes=null
 }
 }
 for(const d of districts.values()){
 const distance=Math.hypot(X-d.x,N-d.n)
 if(distance<680&&!d.mesh){
 for(const build of d.buildings)build()
 d.mesh=drawFaces(true)
 }else if(distance>810&&d.mesh){
 scene.remove(d.mesh)
 d.mesh.geometry.dispose()
 d.mesh.material.dispose()
 d.mesh=null
 }
 }
 }
 // 県庁。OSMの輪郭に県の配置図の階数を合わせる。高さは概算（設計書参照）。
 const prefecture=[
 [2606.7,-1397.4,13,0xe6dfcd], // 本館
 [2736.1,-1341.1,4,0xd6c4ad], // 議会棟
 [2612.8,-1288.7,10,0xd4dfe2], // 新館
 [2548.7,-1298.6,10,0xc9d0d3], // 警察棟
 [2560.8,-1211.8,7,0xe2e3df] // 防災センター
 ]
 for(const row of data.buildings||[]){
 let [h,...coords]=row
 // 駅舎の輪郭内に階段がある。入口を壁で塞がず、連絡橋と一緒に屋根を描く。
 if(coords[0]===1238.9&&coords[1]===-936.9){rand();rand();continue}
 // 新館と警察棟をまとめた重複輪郭だけ除く。乱数の順は保つ。
 if(coords[0]===2548.7&&coords[1]===-1298.6&&coords[2]===2551.8){rand();rand();continue}
 let ring
 function outline(){
 if(ring)return ring
 ring=[]
 for(let i=0;i<coords.length;i+=2)ring.push(new T.Vector2(coords[i],coords[i+1]))
 if(T.ShapeUtils.isClockWise(ring))ring.reverse()
 return ring
 }
 // 下通などのアーケードは道路を覆う屋根。
 if(coords[0]!==-726.9||coords[1]!==-323.8){
 let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity
 for(let k=0;k<coords.length;k+=2){
 left=Math.min(left,coords[k]);right=Math.max(right,coords[k])
 low=Math.min(low,coords[k+1]);high=Math.max(high,coords[k+1])
 }
 for(let i=cell(left-3);i<=cell(right+3);i++)
 for(let j=cell(low-3);j<=cell(high+3);j++){
 const key=i+','+j
 if(!lots.has(key))lots.set(key,[])
 lots.get(key).push(outline)
 }
 }
 const wall=[0xe2d7c5,0xaec5d0,0xf1eee6,0xb9b8ad,0xcd9d86][Math.floor(rand()*5)]
 const trim=[0xc85344,0x159399,0xe9a434,0x3461aa][Math.floor(rand()*4)]
 let bottom
 function prepare(){
 const levels=outline().map(p=>ground(p.x,p.y))
 foundation=Math.max(...levels)
 bottom=Math.min(...levels)-foundation-.6
 }
 function ordinary(){
 band(2.95,0x27435a);band(3.5,trim)
 for(let y=4.5;y<h-1.5;y+=3.5){band(y,wall);band(y+1.45,0x54738a)}
 band(h-.35,wall);band(h,0xe7ebed)
 }
 function roof(){
 for(const tri of T.ShapeUtils.triangulateShape(ring,[]))
 face(0xe7ebed,...tri.map(i=>[ring[i],h]))
 }
 // PLATEAU 熊本市2022の東棟。地上輪郭を屋根まで保つ。
 if(coords[0]===-910.6&&coords[1]===-148.1){
 prepare()
 const startVertex=vertices.length
 const glass=0x285772,ivory=0xfff4dc
 band(3.9,glass);band(4.6,ivory);band(5,0x548935)
 band(h-1,glass);band(h-.35,ivory);band(h,0x548935)
 for(const tri of T.ShapeUtils.triangulateShape(ring,[]))
 face(0x83ab56,...tri.map(i=>[ring[i],h]))
 // 東面の曲線に沿う庇と植栽。短い辺は壁の帯だけ残す。
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length],w=a.distanceTo(b)
 if(a.x<-843||b.y<=a.y||w<4)return
 const edge=local([a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)],foundation)
 for(const y of [4.25,h-.65])edge(w/2,y,.6,w+.4,.45,2,ivory)
 for(let x=2;x<w;x+=4)edge(x,h+.4,-1.4,3.6,1.8,3,0x478635,crown)
 })
 // 広場から見て左が住宅、右がホテル。上層の幅と奥行きは概略。
 const front=local([-839.7,-270,1.41],foundation)
 // 両棟をつなぐ低層部と屋上庭園。
 front(44,14,-48,118,10,47,ivory,distant)
 for(const y of [11,16])front(44,y,-48,118.4,3.2,47.5,glass,distant)
 front(44,19,-48,119,.6,48,0x79a752,distant)
 for(let i=-10;i<=100;i+=6)front(i,20,-27,5,2.8,4,0x478635,crown)
 for(const [x,z,w,d,top,housing] of [[4,-42,46,28,59.9,true],[83,-47,39,26,51,false]]){
 front(x,(19+top)/2,z,w,top-19,d,housing?0x657481:glass,distant)
 for(let y=21;y<top;y+=3.8)
 front(x,y,z,w+1,housing?1.25:.46,d+(housing?3:1),ivory,distant)
 for(let i=-3;i<=3;i++)
 front(x+i*w/7,(19+top)/2,z+d/2,housing?1.1:.4,top-19,1,ivory,distant)
 front(x,top-.45,z,w+1,.9,d+1,ivory,distant)
 }
 // 花畑広場側。舗装は地形に沿わせ、道路より低くする。
 front(10,-.08,39,52,.06,80,0xd4c6ae,paving)
 for(let i=-14;i<=34;i+=6)front(i,-.04,39,.15,.02,80,0xb4a58f,paving)
 front(10,-.025,38,8,.02,78,0xf1e5cc,paving)
 const tree=local([-839.7,-270,1.41])
 for(const i of [-10,26])for(const z of [15,29]){
 tree(i,.32,z,4,.64,7,ivory)
 tree(i,1.9,z,.36,3.8,.36,0x77543b)
 tree(i,4,z,4,4.6,4,0x519747,crown)
 }
 front(8,1.95,2,19,3.9,4.4,0x122939)
 for(let i=2;i<=14;i+=3){
 front(i,1.6,4.26,2.8,3.2,.1,0x5896ab)
 front(i,1.6,4.35,.12,3.2,.12,ivory)
 }
 front(8,3.95,5,22,.45,7,ivory)
 front(8,3.65,8.3,21,.16,.18,0xffc457)
 for(const i of [-1,17])front(i,1.8,7,.36,4,.36,ivory)
 clearVertices.push(...vertices.splice(startVertex))
 clearColors.push(...colors.splice(startVertex))
 continue
 }
 // 電車通りに長い正面を向ける市役所。低層部の上に窓の連なる本庁舎を置く。
 if(coords[0]===-522.4&&coords[1]===87.9){
 prepare()
 const hall=local([-470,123,.916],ground(-470,123)),stone=0xdedbd0,glass=0x35546a
 hall(0,5,0,106,14,43,stone,distant)
 for(const y of [3,8])hall(0,y,0,106.3,3.4,43.3,glass,distant)
 hall(0,35,2,83,46,32,stone,distant)
 for(let i=0;i<12;i++)hall(0,14+i*3.7,2,83.3,2.3,32.3,glass,distant)
 for(let i=-6;i<=6;i++)hall(i*6.8,35,2,1.4,46,33,stone,distant)
 hall(0,58,2,85,2,34,0xc3c6c4,distant)
 hall(-9,62,2,34,6,18,stone,distant)
 hall(0,5,-23,30,1,10,stone,distant)
 for(const x of [-13,-6,6,13])hall(x,2.5,-26,1,5,1,stone,distant)

 // 車道より低い舗装を既存の歩道の下まで延ばす。
 hall(0,-.08,-29,136,.12,22,0xc4c3bb,paving)
 for(let x=-66;x<=66;x+=6)hall(x,-.02,-28,.06,.02,15,0x918f89,paving)
 for(const z of [-25,-30,-35])hall(0,-.02,z,136,.02,.08,0x918f89,paving)
 hall(0,.005,-29,9,.04,15,0xdad7ce,paving)
 for(const x of [-54,-42,-30,-18,18,30,42,54]){
 hall(x,.17,-33,3,.36,2.4,0x918d83)
 hall(x,.36,-33,2.7,.08,2.1,0x516d42)
 hall(x,2,-33,.38,4,.38,0x77543b)
 hall(x,5,-33,5,5.6,4.6,Math.abs(x)%24===6?0x508c48:0x367947,leaf)
 const seat=x-Math.sign(x)*4
 for(const side of [-1,1])hall(seat+side,.23,-33,.16,.5,.55,0x424d50)
 hall(seat,.52,-33,2.6,.14,.62,0xa26739)
 hall(seat,.85,-32.74,2.6,.55,.12,0xa26739)
 }
 // 熊本市役所前。庁舎側の線路に沿うホームと黄色い縁、上屋。
 const platform=local([-503,157.59,Math.atan2(51.52,39.46)])
 platform(18,.18,2.45,22,.36,1.9,0xa8a59d)
 platform(18,.375,1.83,22,.03,.28,0xffc32d)
 for(const x of [11,18,25])platform(x,1.7,3.15,.14,2.8,.14,0x394d55)
 platform(18,3.13,2.43,16,.18,2,0xe6e6dc)
 platform(18,3.1,3.44,16,.22,.08,0x138575)
 const a=Math.atan2(51.52,39.46)
 for(const side of [-1,1]){
 const p=arcadePoint([-503,157.59,a],18+side*7.8,0,2.43)
 stopPanel('市役所前',p.x,-p.z,a+side*Math.PI/2,ground(p.x,-p.z),3.22)
 }
 continue
 }
 if(coords[0]===-499.4&&coords[1]===125.4)continue // 庁舎に重なる旧図形
 // 石垣の内側の建物は天守と城郭に置き換える。
 if(data.castle&&coords[0]>-790&&coords[0]<-530&&coords[1]>240&&coords[1]<520)continue
 // 地図に建物としても載っているアーケードは専用の形に置き換える。
 if(coords[0]===-726.9&&coords[1]===-323.8)continue
 // 上通の屋根の建物輪郭。判定と乱数の順は残す。
 if(coords[0]===-142.8&&coords[1]===461.1)continue
 // 鶴屋本館の通町筋側の西端と東端。
 const tsuruya=coords[0]===-235.3&&coords[1]===67.4
 function band(top,color){
 top=Math.min(top,h)
 if(top<=bottom)return
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length]
 face(color,[a,bottom],[b,bottom],[b,top],[a,bottom],[b,top],[a,top])
 })
 bottom=top
 }
 const wing=coords[0]>=2548&&coords[0]<2737&&prefecture.find(([x,n])=>coords[0]===x&&coords[1]===n)
 if(wing){
 const startVertex=vertices.length
 prepare()
 const [x,n,floors,stone]=wing
 h=floors*4
 for(let i=0;i<floors;i++){
 band(i*4+1,stone)
 band(i*4+3.25,i?0x456178:0x263f50)
 }
 band(h,stone)
 if(wing===prefecture[0]){
 // 本館南面。県庁通からのプロムナードは空け、玄関にだけ庇を出す。
 const a=Math.atan2(coords[7]-n,coords[6]-x),front=local([x,n,a],foundation)
 for(let i=0;i<=24;i++)front(i*5,h/2,0,.65,h,.8,stone,distant)
 front(33,4.5,3,24,.7,6,stone,distant)
 for(const i of [23,43])front(i,2.2,5,.7,4.4,.7,stone,distant)
 namePanel('熊本県庁',x+60*Math.cos(a)+.6*Math.sin(a),n+60*Math.sin(a)-.6*Math.cos(a),a,foundation,14,39,8).material.fog=false
 }
 roof()
 clearVertices.push(...vertices.splice(startVertex))
 clearColors.push(...colors.splice(startVertex))
 continue
 }else if(coords[0]===-1282.4&&coords[1]===-243.5){
 prepare()
 namePanel(post.name,-1293.1,-266.55,Math.atan2(-46.1,-21.4),foundation,7,23,4)
 namePanel(post.name,-1280.55,-300.5,Math.atan2(-21.8,46.5),foundation,7,23,4)
 }
 const hospital=hospitals.find(([,e,b])=>coords[0]===e&&coords[1]===b)
 if(hospital){
 prepare()
 // 福田病院の南棟は道と平行なので、西から見える袖看板も付ける。
 if(coords[0]===-1323.1){
 local([-1337,-249.9,0],foundation)(0,9.2,.45,.28,1,.95,0x697987)
 namePanel(fukuda.name,-1337,-252.9,-Math.PI/2,foundation,9.2,4.4,1.65)
 }
 const white=0xf6faf9,glass=0x41738a,teal=0x007c81
 band(4,white);band(4.45,teal);band(h,white)
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length],w=a.distanceTo(b)
 const put=local([a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)],foundation)
 for(let j=2;j<w-1.4;j+=4)
 for(let y=6;y<h-1;y+=3.6)put(j,y,.04,2.65,1.7,.12,glass,distant)
 })
 for(const [e,b,E,B] of hospital.slice(3)){
 const a=Math.atan2(B-b,E-e),x=(e+E)/2,n=(b+B)/2
 const put=local([x,n,a],foundation)
 put(0,1.8,.15,10,3.6,.4,glass)
 for(const j of [-5,-2,0,2,5])put(j,1.8,.4,.22,3.6,.3,white)
 put(0,3.65,1.6,12,.55,3.6,teal)
 for(const j of [-5,5])put(j,1.8,3,.4,3.6,.4,white)
 namePanel(hospital[0].name,x,n,a,foundation,6.4,hospital[0]===center?29:19,3.6)
 }
 }else if(coords[0]===-18.1&&coords[1]===-89.8){
 prepare()
 // 熊本支店。西の道路沿いの辺を基準に窓と看板を配置。
 const [e,b,E,B]=coords,a=Math.atan2(B-b,E-e),x=(e+E)/2,n=(b+B)/2
 const front=local([x,n,a],foundation),stone=0xb4a38c,glass=0x294861,bronze=0x655546
 band(3.8,glass);band(4.2,bronze);band(11.6,stone)
 for(let y=11.6;y+3<h;y+=3.6){band(y+2.3,glass);band(y+2.55,bronze);band(y+3.6,stone)}
 band(h,stone)
 for(let i=-10;i<=10;i+=2){
 front(i,1.9,0,.18,3.8,.24,bronze)
 front(i,(11.6+h)/2,0,.32,h-11.6,.28,stone)
 }
 front(0,3.8,.8,7,.24,1.8,bronze)
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=160
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#103561';ctx.fillRect(0,0,1024,160)
 ctx.fillStyle='#e5b85b';ctx.fillRect(0,151,1024,9)
 ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='bold 120px sans-serif'
 ctx.fillText(jfc.name,512,80)
 const ink=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)})
 function panel(angle,offset,y,w,height){
 const sign=new T.Mesh(new T.PlaneGeometry(w,height),ink)
 sign.rotation.y=angle
 sign.position.set(x+offset*Math.sin(a)+.17*Math.sin(angle),foundation+y,-n+offset*Math.cos(a)+.17*Math.cos(angle))
 scene.add(sign)
 }
 front(0,9.8,.1,21,3.3,.3,bronze)
 panel(a,.1,9.8,21,3.3)
 front(0,6,3,.3,1.25,6,bronze)
 for(const side of [-1,1])panel(a+side*Math.PI/2,3,6,6,1.25)
 }else if((coords[0]===-189.4&&coords[1]===180.8)||
 (coords[0]===-110&&coords[1]===21.1)||(coords[0]===32.9&&coords[1]===-22.2)){
 // びぷれす熊日会館、鶴屋東館、水道町南東角。輪郭は反時計回りなので外側は +Z。
 prepare()
 const hotel=coords[0]===-189.4,eastHall=coords[0]===-110
 const stone=hotel?0xe7e3df:eastHall?0xc6ae93:0x979fa5
 const glass=hotel?0x374754:eastHall?0x69909b:0x31566c
 const sill=0xf6f2e8
 band(4.4,0x233747);band(5,stone);band(9,glass);band(10,sill)
 if(hotel){band(16,stone);band(17,sill)}
 if(eastHall){band(34,stone);band(36,sill);band(h-1,glass)}
 band(h-1,stone);band(h,sill)
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length],w=a.distanceTo(b)
 if(w<5)return
 const edge=local([a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)],foundation)
 const front=hotel?a.x===-233.5:eastHall?a.x===-45:a.x===24.7
 const bays=Math.max(1,Math.round(w/(hotel?4.1:eastHall?6:3.3))),step=w/bays
 for(let j=0;j<bays;j++){
 const u=(j+.5)*step
 edge(j*step,5,.15,.45,10,.45,sill)
 if(hotel){
 edge(u,7,.25,step-.5,1,.32,0x985c41)
 edge(u,9.6,.4,step,.25,.95,0x53545a)
 for(let y=20;y<h-2;y+=3.65)edge(u,y,.1,1.85,2.15,.24,glass)
 }else if(eastHall){
 edge(u,22,.12,step*.26,24,.3,0x42616e)
 edge(j*step,22,.3,.6,25,.7,sill)
 edge(j*step,h-12,.1,.16,22,.3,stone)
 }else for(let y=12;y<h-1;y+=3.6)edge(u,y,.08,step-.38,1.95,.22,glass)
 }
 if(eastHall){
 for(let y=37;y<h;y+=1.6)edge(w/2,y,.2,w,.14,.45,0xacc3c5)
 for(const y of [17,25,33])edge(w/2,y,.2,w,.28,.52,sill)
 }
 if(front){
 const u=w/2,span=Math.min(w,hotel?18:13)
 edge(u,4.6,1.3,span,.55,3,hotel?0x454446:sill)
 edge(u,2.1,.24,span*.68,4.2,.54,glass)
 for(const t of [-2,-1,0,1,2])edge(u+t*span*.17,2.1,.55,.12,4.2,.15,sill)
 edge(u,h+1.65,-7,span*.7,3.3,8,stone)
 edge(u,h+3.4,-7,span*.73,.28,8.3,sill)
 }
 })
 }else if(tsuruya){
 prepare()
 const [x,n]=coords,dx=coords.at(-2)-x,dn=coords.at(-1)-n
 const front=local([x,n,Math.atan2(dn,dx)],foundation),w=Math.hypot(dx,dn)
 const ivory=0xf4e7ce,stone=0xd0b69b,glass=0x284054
 band(4.6,glass);band(6,stone);band(9,glass);band(h-2,ivory);band(h,stone)
 front(w/2,4.5,-1,w,.65,3,ivory)
 front(w/2,9,-.4,w,.8,1.3,stone)
 front(w/2,h,-.45,w,1,1.5,ivory)
 for(let a=2;a<w;a+=5){
 front(a,4.6,-.25,.7,9,.85,ivory)
 front(a,24,-.18,.42,29,.5,stone)
 }
 for(const a of [12,w-12]){
 front(a,24,-.6,15,35,1.5,stone)
 front(a,24,-1.4,11,31,.3,0x79584d)
 for(let j=-4;j<=4;j+=2)front(a+j,24,-1.7,.75,31,.6,ivory)
 front(a,4.7,-2,18,1,4,0x97394a)
 }
 // 通町筋側。二つの既存の庇の下にガラス扉、間に飾り窓。
 for(const u of [12,w-12]){
 front(u,2.15,-.4,13,4.3,.9,0x446074)
 for(let j=-6;j<=6;j+=2)front(u+j,2.1,-.92,.13,4.2,.18,0xe6ce9d)
 }
 for(let u=24;u<w-21;u+=5){
 front(u,2.1,-.23,4.3,3.65,.5,0x587686)
 front(u,3.83,-.54,4.2,.14,.24,0xffe3a2)
 front(u,.6,-.54,4.2,.4,.24,stone)
 for(let y=13;y<36;y+=4.4)
 for(const offset of [-1,1])front(u+offset,y,-.15,1.25,2.7,.34,glass)
 }
 const angle=Math.atan2(dn,dx)
 function storeName(u,y,z,width){
 namePanel('鶴屋',x+u*Math.cos(angle)-z*Math.sin(angle),n+u*Math.sin(angle)+z*Math.cos(angle),angle+Math.PI,foundation,y,width,width*.45).material.fog=false
 }
 storeName(12,7,1.95,8)
 storeName(w-12,7,1.95,8)
 storeName(18,h+3,-2,13)
 for(let u=36;u<w-4;u+=8)front(u,h+1.1,1,.12,2.2,.12,stone)
 front(w/2,h+2,1,w,.12,.12,stone)
 front(18,h+3,13,30,7,22,ivory)
 front(18,h+7,13,31,1,23,stone)
 }else{
 const x=Math.floor(coords[0]/200)*200+100,n=Math.floor(coords[1]/200)*200+100
 const key=gridKey(x,n)
 if(!districts.has(key))districts.set(key,{x,n,buildings:[],outlines:[]})
 districts.get(key).outlines.push(outline)
 districts.get(key).buildings.push(()=>{prepare();ordinary();roof()})
 continue
 }
 roof()
 }
 // 出発地点は restart で決まる。遠方の輪郭だけを短い空き時間に回す。
 function finishDistricts(X,N){
 const distance=d=>Math.hypot(d.x-X,d.n-N)
 const queue=[...districts.values()].sort((a,b)=>distance(b)-distance(a))
 function next(){
 const end=performance.now()+3
 do{
 const d=queue.pop()
 for(const outline of d.outlines)outline()
 d.outlines.length=0
 }while(queue.length&&performance.now()<end)
 if(queue.length)schedule()
 }
 function schedule(){
 if(window.requestIdleCallback)requestIdleCallback(next,{timeout:250})
 else setTimeout(next,32)
 }
 if(queue.length)schedule()
 }
 function drawFaces(fog){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,fog}))
 scene.add(mesh)
 vertices.length=colors.length=0
 return mesh
 }
 foundation=0
 drawFaces(true)
 vertices.push(...clearVertices)
 colors.push(...clearColors)
 // 線路の各区間に始点からの距離を付け、同じ線上で車体を動かす。
 const rails=[]
 // B系統の上下線。OSM 24926099,342293984,342293983 / 996245121,996245122,996245120
 const shinmachi=[[[-1505.4,-154.3],[-1508.3,-195.9],[-1509.7,-219.1],[-1509.3,-225.6],[-1508.0,-233.0],[-1506.8,-238.2],[-1506.6,-239.4],[-1503.6,-247.1],[-1502.3,-249.2],[-1500.9,-251.3],[-1497.3,-255.8],[-1490.2,-262.1],[-1462.1,-284.9],[-1443.5,-300.2],[-1433.2,-307.8],[-1427.1,-311.3],[-1420.7,-313.6],[-1411.7,-315.5],[-1388.4,-319.0],[-1377.0,-320.8],[-1297.1,-334.1],[-1279.4,-336.9],[-1273.0,-338.1],[-1265.9,-339.0],[-1223.8,-346.0],[-1217.4,-346.3],[-1201.6,-346.3],[-1194.2,-346.3],[-1187.5,-346.9],[-1173.1,-348.6],[-1065.8,-365.9]],
 [[-1066.4,-368.7],[-1084.1,-366.2],[-1161.5,-354.0],[-1182.3,-350.7],[-1189.1,-349.9],[-1194.7,-349.7],[-1201.7,-349.9],[-1209.8,-350.0],[-1215.1,-349.9],[-1224.3,-348.9],[-1266.6,-342.1],[-1280.2,-339.9],[-1297.5,-337.1],[-1377.2,-324.2],[-1415.2,-318.1],[-1420.5,-317.1],[-1424.8,-315.8],[-1428.9,-314.1],[-1433.4,-311.7],[-1439.0,-307.9],[-1443.8,-304.0],[-1492.3,-264.7],[-1501.7,-256.4],[-1504.8,-251.9],[-1506.3,-249.1],[-1507.6,-246.7],[-1508.9,-242.5],[-1510.6,-237.4],[-1512.1,-231.6],[-1512.6,-226.0],[-1508.8,-154.2]]]
 // OSM 水前寺線・健軍線。水道町は既存の上下線の端につなぐ。
 const kengunTracks=[[[63.94,-11.24],[83.44,-18.02],[93.05,-21.85],[101.59,-26.01],[108.49,-29.61],[115.63,-33.87],[211.46,-91.31],[217.61,-95.28],[219.57,-96.62],[271.36,-127.43],[280.41,-132.99],[288.05,-137.65],[292.37,-140.29],[296.76,-143.63],[298.15,-144.78],[304.28,-149.25],[312.58,-155.72],[320.88,-162.7],[329.35,-169.98],[402.99,-248.3],[427.18,-274.17],[442.34,-290.5],[448.45,-297.07],[496.06,-345.99],[544.74,-398.66],[548.79,-402.94],[569.43,-424.41],[649.56,-510.17],[662.45,-523.97],[668.42,-530.38],[682.15,-545.03],[701.89,-565.48],[711.13,-574.21],[719.11,-581.81],[728.44,-589.64],[737.25,-596.75],[748.09,-604.71],[766.66,-617.44],[779.85,-625.55],[796.87,-634.97],[829.96,-650.47],[851.77,-659.79],[854.85,-661.11],[883.65,-673.1],[897.36,-678.8],[909.3,-683.87],[946.13,-699.48],[991.64,-718.85],[1003.39,-723.82],[1013.37,-728.32],[1020.04,-731.96],[1026.04,-735.44],[1032.64,-739.62],[1039.63,-744.56],[1069.09,-768.81],[1085.58,-782.26],[1086.82,-783.28],[1125.45,-815.25],[1138.01,-825.65],[1147.58,-833.55],[1185.09,-865.17],[1193.64,-871.87],[1208.62,-884.48],[1227.84,-900.49],[1250.86,-919.2],[1264.37,-930.46],[1283.82,-946.47],[1291.99,-953.2],[1300.96,-960.52],[1352.14,-1001.69],[1376.7,-1021.7],[1397.58,-1038.72],[1416.53,-1054.16],[1463.48,-1092.07],[1494.85,-1117.18],[1520.15,-1137.48],[1548.85,-1160.99],[1593.88,-1197.36],[1619.08,-1217.64],[1624.15,-1221.72],[1635.18,-1230.58],[1636.53,-1231.67],[1657.95,-1247.63],[1704.76,-1282.82],[1773.72,-1335.44],[1811.05,-1363.44],[1846.37,-1390.82],[1898.83,-1430.59],[1981.64,-1496.71],[1999.68,-1510.88],[2019.1,-1526.5],[2028.06,-1533.7],[2048.37,-1549.98],[2056.38,-1556.21],[2077.14,-1572.88],[2122.0,-1608.51],[2165.85,-1643.52],[2173.29,-1649.3],[2245.81,-1706.87],[2250.96,-1711.0],[2264.64,-1722.21],[2274.44,-1730.35],[2333.69,-1780.92],[2426.85,-1860.13],[2434.31,-1866.76],[2483.24,-1908.36],[2549.86,-1965.4],[2610.89,-2017.98],[2616.68,-2022.86],[2629.98,-2033.55],[2636.42,-2037.47],[2642.47,-2040.74],[2648.18,-2043.31],[2659.0,-2047.09],[2667.51,-2049.16],[2674.86,-2050.18],[2684.82,-2050.56],[2714.24,-2050.98],[2748.42,-2051.15],[2805.35,-2052.92],[2814.92,-2053.07],[2891.94,-2054.33],[2927.01,-2055.06],[2973.41,-2056.47],[2986.94,-2056.81],[3001.61,-2058.09],[3016.3,-2059.55],[3032.25,-2061.78],[3052.67,-2065.39],[3053.99,-2065.63],[3073.75,-2070.15],[3092.28,-2075.48],[3094.87,-2076.37],[3116.81,-2083.57],[3130.19,-2087.86],[3143.51,-2092.33],[3236.15,-2122.98],[3278.8,-2138.0],[3312.65,-2150.83],[3347.93,-2166.21],[3385.96,-2182.69],[3462.36,-2216.32],[3516.86,-2239.73],[3531.92,-2246.38],[3545.01,-2252.2],[3557.23,-2257.63],[3579.94,-2267.72],[3620.11,-2285.2],[3745.58,-2340.4],[3753.77,-2344.09],[3859.92,-2391.24],[3874.32,-2397.56],[3894.11,-2406.48],[3907.87,-2412.25],[4090.57,-2492.31],[4127.2,-2508.61],[4144.91,-2516.51],[4166.21,-2526.02],[4173.15,-2529.02],[4174.44,-2529.6],[4203.46,-2542.44],[4223.24,-2550.86],[4256.27,-2565.78],[4257.2,-2566.19],[4279.83,-2576.23],[4319.75,-2592.83],[4326.44,-2595.45],[4363.99,-2609.27],[4366.1,-2609.82],[4415.34,-2625.64],[4431.69,-2630.2],[4459.35,-2637.01]],[[4478.84,-2641.13],[4472.57,-2639.97],[4455.24,-2638.68],[4433.91,-2633.82],[4431.47,-2633.26],[4402.2,-2624.74],[4363.87,-2612.08],[4361.49,-2611.29],[4327.49,-2599.06],[4318.88,-2595.56],[4300.82,-2588.23],[4257.0,-2569.05],[4178.68,-2534.77],[4173.37,-2532.43],[4166.04,-2529.22],[4143.76,-2519.43],[4125.88,-2511.58],[3906.7,-2415.34],[3873.42,-2400.73],[3858.34,-2394.11],[3743.88,-2342.81],[3618.5,-2288.79],[3574.38,-2269.42],[3555.67,-2261.21],[3515.3,-2243.48],[3384.57,-2186.08],[3331.44,-2162.75],[3305.57,-2151.51],[3289.62,-2145.5],[3272.38,-2138.98],[3234.89,-2126.45],[3122.06,-2088.73],[3115.95,-2086.65],[3104.31,-2082.72],[3093.55,-2079.66],[3082.75,-2076.6],[3071.64,-2073.75],[3069.42,-2073.19],[3058.29,-2070.47],[3051.21,-2069.29],[3034.29,-2065.81],[3006.83,-2062.18],[2996.82,-2061.03],[2988.49,-2060.29],[2979.42,-2060.02],[2814.38,-2055.74],[2690.27,-2054.01],[2675.83,-2053.83],[2666.1,-2052.33],[2657.08,-2049.91],[2647.45,-2046.1],[2637.42,-2041.6],[2628.2,-2035.77],[2621.67,-2030.95],[2614.83,-2025.11],[2424.65,-1862.45],[2277.83,-1736.89],[2261.08,-1722.86],[2250.68,-1714.57],[2163.62,-1645.29],[2026.43,-1536.1],[2017.2,-1528.75],[1844.63,-1393.16],[1811.21,-1367.19],[1772.12,-1337.68],[1632.21,-1232.05],[1630.04,-1230.42],[1624.58,-1225.96],[1517.92,-1139.43],[1493.13,-1119.32],[1395.8,-1040.51],[1299.25,-962.57],[1290.11,-955.19],[1282.14,-948.59],[1262.78,-932.58],[1183.25,-866.94],[1136.13,-827.37],[1126.37,-819.44],[1085.46,-785.06],[1048.4,-754.76],[1037.01,-745.82],[1027.31,-739.25],[1019.72,-734.69],[1011.96,-730.81],[1002.38,-726.74],[944.72,-702.23],[908.23,-686.73],[861.53,-666.89],[850.16,-662.04],[835.99,-656.01],[818.19,-648.42],[802.26,-640.83],[779.32,-628.61],[765.91,-620.33],[750.82,-609.88],[733.11,-596.98],[719.11,-585.34],[706.21,-573.53],[694.72,-562.28],[591.49,-452.59],[542.96,-401.0],[491.67,-345.67],[425.58,-276.28],[401.35,-250.51],[335.67,-180.71],[326.56,-171.35],[315.94,-161.99],[303.97,-152.55],[295.79,-146.5],[293.84,-145.04],[289.97,-142.33],[285.95,-140.17],[283.72,-138.8],[216.89,-98.37],[209.97,-93.96],[113.83,-36.64],[109.18,-33.83],[106.72,-32.29],[104.04,-30.61],[96.7,-26.74],[89.36,-23.36],[80.59,-20.08],[63.42,-14.12]]]
 // railway=tram_stop の途中駅を線上の点番号で記録。健軍校前の重複は一方だけ採用。
 const tramStops=[[21,26,46,65,75,86,91,103,117,134,146,153,156],[15,17,22,40,46,55,60,62,68,74,85,99,103]]
 // 市立体育館前（県庁通）。既存の上下の停車点から進行方向左にホームを置く。
 for(const [line,i] of [[kengunTracks[0],91],[kengunTracks[1],60]]){
 const [x,n]=line[i],[e,b]=line[i+1],a=Math.atan2(b-n,e-x)
 const base=ground(x,n),stop=local([x,n,a],base)
 stop(0,.18,-2.4,20,.36,1.55,0xa8a59d)
 stop(0,.38,-1.8,20,.04,.24,0xffc32d)
 for(const u of [-6,0,6])stop(u,1.8,-3,.14,3,.14,0x394d55)
 stop(0,3.3,-2.4,14,.2,1.7,0xe6e6dc)
 for(const side of [-1,1]){
 const p=arcadePoint([x,n,a],side*6.8,0,-2.4)
 stopPanel('市立体育館前',p.x,-p.z,a+side*Math.PI/2,base,3.4)
 }
 }
 // OSM の停車点。西行き通町筋は従来の線路の直線区間内にある。
 const downtownStops=[
 [[-69.95,30.16,'水道町'],[-309.18,127.18,'通町筋']],
 [[-307.57,129.31,'通町筋'],[-68.58,33.08,'水道町']]
 ]
 function tramPlatform(x,n,a,label){
 const base=ground(x,n),put=local([x,n,a],base)
 const metal=0x405961
 put(0,.18,-2.42,22,.36,1.65,0xaaa79e)
 put(0,.38,-1.8,22,.04,.26,0xffca2c)
 for(const u of [-7,0,7])put(u,1.75,-3,.15,2.85,.15,metal)
 put(0,3.2,-2.42,16,.18,1.9,0xeae9df)
 put(0,3.18,-3.37,16,.23,.1,0x138575)
 for(const side of [-1,1]){
 const u=side*7.8
 stopPanel(label,x+u*Math.cos(a)-2.45*Math.sin(a),n+u*Math.sin(a)+2.45*Math.cos(a),a+side*Math.PI/2,base,3.29)
 }
 for(const u of [-10,-8,-6,-4,-2,0,2,4,6,8,10])put(u,.9,-3.18,.085,1.12,.085,metal)
 for(const y of [.72,1.39])put(0,y,-3.18,20,.085,.085,metal)
 if(label==='通町筋')for(const u of [-17,16]){
 put(u,3.6,-2,.2,7.2,.2,metal)
 put(u,6.75,-.9,.14,.16,2.6,metal)
 }
 }
 const tracks=data.tracks.concat(shinmachi,kengunTracks).map(line=>{
 const extension=kengunTracks.indexOf(line)
 const stations=[]
 const downtown=downtownStops[data.tracks.indexOf(line)]
 let length=0
 const segments=[]
 for(let i=1;i<line.length;i++){
 const [x,n]=line[i-1],dx=line[i][0]-x,dn=line[i][1]-n
 const len=Math.hypot(dx,dn),angle=Math.atan2(-dx,dn)
 rails.push({x,n,ux:dx/len,un:dn/len,len,r:3})
 const rail=local([x,n,angle])
 rail(0,.035,-len/2,3.25,.045,len+.18,0x838689)
 for(const side of [-1,1])rail(.72*side,.07,-len/2,.105,.04,len+.1,0x333e48)
 if(extension>=0&&tramStops[extension].includes(i-1))stations.push(length)
 if(downtown)for(const [e,b,label] of downtown){
 const t=((e-x)*dx+(b-n)*dn)/(len*len)
 if(t<0||t>=1||Math.hypot(e-x-t*dx,b-n-t*dn)>1)continue
 stations.push(length+t*len)
 tramPlatform(x+t*dx,n+t*dn,Math.atan2(dn,dx),label)
 }
 segments.push({x,n,dx,dn,len,angle,start:length})
 length+=len
 }
 return {segments,length,stations,localLine:shinmachi.includes(line)||extension>=0}
 })

 // 水面にかかる歩道の外側にだけ欄干を置き、交差点は開ける。
 for(const s of roads){
 const near=streams.filter(b=>distanceSquared(b,s.x,s.n)<(s.len+b.r+3)**2)
 if(!near.length)continue
 const put=local([s.x,s.n,s.angle])
 for(const side of [-1,1]){
 const offset=side*(s.r+1.28)
 const count=Math.ceil(s.len/2.6),step=s.len/count
 for(let i=0;i<count;i++){
 const d=(i+.5)*step,x=s.x+d*s.ux,n=s.n+d*s.un
 if(!near.some(b=>distanceSquared(b,x,n)<(b.r+1)**2))continue
 const X=x+offset*s.un,N=n-offset*s.ux
 if(contains(roads,X,N)||contains(rails,X,N))continue
 put(offset,.21,-d,.38,.36,step+.01,0xb1b8b7,paving)
 put(offset,.72,-d,.15,.83,.15,0x354c59)
 for(const y of [.66,1.1])put(offset,y,-d,.16,.15,step+.02,0x435968,paving)
 }
 }
 }
 const railBeds=indexStreets(rails.map(b=>({...b,r:1.65})))
 // 白線の長方形と別の道・線路が重なるか、街を作る時だけ調べる。
 function overlaps(s,d,halfWidth,halfLength,b){
 const dx=b.x-s.x-s.ux*d,dn=b.n-s.n-s.un*d
 const along=dx*s.ux+dn*s.un,side=dx*s.un-dn*s.ux
 const cos=b.ux*s.ux+b.un*s.un,sin=b.ux*s.un-b.un*s.ux
 const r=b.r
 if(Math.abs(along+cos*b.len/2)>halfLength+Math.abs(cos)*b.len/2+r||
    Math.abs(side+sin*b.len/2)>halfWidth+Math.abs(sin)*b.len/2+r)return false
 return Math.abs(dx*b.un-dn*b.ux)<=r+halfWidth*Math.abs(cos)+halfLength*Math.abs(sin)
 }
 function blockedMark(s,d,w,h,crossing=false){
 const point={x:s.x+d*s.ux,n:s.n+d*s.un,len:0,ux:0,un:0}
 return nearbySegments(streetCells,point,w+h).some(b=>Math.abs(s.ux*b.un-s.un*b.ux)>.15&&overlaps(s,d,w,h,b))||
 !crossing&&nearbySegments(railBeds,point,w+h).some(b=>overlaps(s,d,w,h,b))
 }
 // 信号の横位置はゲームの道幅に合わせ、灯火だけ色を更新する。
 // 洗馬橋南側（OSM 1522316143）。東と南からの進入。
 await progress(65)
 const signals=data.signals.concat([[-1201.8,-353.9,1.5188,8],[-1201.8,-353.9,-.0584,5]])
 const bulbs=new T.InstancedMesh(new T.CircleGeometry(.30,16),new T.MeshBasicMaterial(),signals.length*3)
 const lit=[0x00ffac,0xffda00,0xff2424].map(c=>new T.Color(c)),dark=new T.Color(0x586471)

 const housings=new T.InstancedMesh(cube,new T.MeshLambertMaterial({color:0x202c38}),signals.length)
 housings.frustumCulled=bulbs.frustumCulled=false
 scene.add(housings)
 const signalHeads=[]
 const paint=[]
 const stops=signals.map(([x,n,a,w],i)=>{
 const put=local([x,n,a],ground(x,n)),r=w/2
 const ux=-Math.sin(a),un=Math.cos(a)
 const stop={x,n,ux,un,r,a,i,phase:-1}
 function reserve(z,h){
 paint.push({...stop,x:x-ux*(z+h),n:n-un*(z+h),len:2*h})
 }
 // 描画と減点に同じ距離を使う。停止線が一部だけ重なる場合は残りを描く。
 function stopLine(left,right){
 const mid=(left+right)/2,width=right-left
 const part={...stop,x:x+un*mid,n:n-ux*mid}
 if(stop.crossing||!blockedMark(part,-stop.line,width/2,.25)){
 put(mid,.048,stop.line,width,.04,.5,0xffffff)
 }else if(width>.5){
 stopLine(left,mid)
 stopLine(mid,right)
 }
 }

 // 進入路の直線部分に収まる場所を探す。停止線とは重ねない。
 const road=roads.find(b=>{
 if(b.r!==r)return false
 const dot=ux*b.ux+un*b.un
 return dot<-.995?Math.hypot(x-b.x,n-b.n)<.15:
 dot>.995&&Math.hypot(x-b.x-b.ux*b.len,n-b.n-b.un*b.len)<.15
 })
 if(road)for(let z=4.6;z<=Math.min(15,road.len-1.5);z+=.5){
 if(blockedMark(stop,-z,r,1.5,true))continue
 // 地図の座標と信号の角度の丸め誤差を両端から引く。
 const drift=Math.abs((x-ux*z-road.x)*road.un-(n-un*z-road.n)*road.ux)
 const margin=drift+1.5*Math.abs(ux*road.un-un*road.ux)
 const count=Math.floor(w-2*margin+.45)
 if(count<2)continue
 stop.crossing=-z
 reserve(z,1.5)
 // 分離した上下線の間も、並行する市電の軌道敷まで白線を続ける。
 function stripe(side){
 const X=x-ux*z+un*side,N=n-un*z-ux*side
 const onTrack=rails.some(b=>Math.abs(ux*b.ux+un*b.un)>.94&&distanceSquared(b,X,N)<2.05**2)
 if(Math.abs(side)>r&&!onTrack)return false
 put(side,.105,z,.52,.035,3,0xfafafa)
 return true
 }
 for(let j=0;j<count;j++)stripe(j-(count-1)/2)
 for(const sign of [-1,1])for(let j=1;j<=7;j++)if(!stripe(sign*((count-1)/2+j)))break
 break
 }
 stop.line=Math.max(7,2.4-(stop.crossing||0))
 stopLine(-r,r)
 reserve(stop.line,.25)
 // 停止線の基準点は動かさず、灯器だけを交差点の奥へ送る。
 let distance=11,X,N
 do{
 X=x+ux*distance
 N=n+un*distance
 distance++
 }while(signalHeads.some(h=>Math.hypot(h.X-X,h.N-N)<3.5))
 signalHeads.push({X,N})
 const pose=new T.Matrix4().makeRotationY(a).setPosition(X,5.7+ground(X,N),-N)
 stop.size=-1
 stop.pose=pose
 // 水道町の東西方向は赤の残り4秒から始める。
 const offset=(Math.round(x/50)*5+Math.round(n/50)*3+(Math.abs(ux)<.7?10:0)+210-4)%21
 return {...stop,offset}
 })
 // 画面の隅まで入る距離に、カメラの後退分・灯器と停止線のずれを足す。
 const signalCells=new Map()
 let reach=0
 for(const s of stops){
 const key=gridKey(Math.floor(s.x/200),Math.floor(s.n/200))
 if(!signalCells.has(key))signalCells.set(key,[])
 signalCells.get(key).push(s)
 const e=s.pose.elements
 reach=Math.max(reach,Math.hypot(e[12]-s.x,e[14]+s.n),s.line+s.r)
 }
 const hidden=new T.Matrix4().makeScale(0,0,0)
 function hideSignal(s){
 housings.setMatrixAt(s.i,hidden)
 for(let j=0;j<3;j++)bulbs.setMatrixAt(s.i*3+j,hidden)
 housings.instanceMatrix.needsUpdate=bulbs.instanceMatrix.needsUpdate=true
 s.size=-1
 }
 for(const s of stops)hideSignal(s)
 let active=[],lastCell,lastRadius
 function nearbySignals(X,N){
 const i=Math.floor(X/200),j=Math.floor(N/200),key=gridKey(i,j)
 // 最大画角69度の半角の正接を切り上げ、後退・移動・灯器の幅に16mを確保。
 const radius=Math.ceil((cam.far*Math.hypot(1,.7,.7*cam.aspect)+reach+16)/200)
 if(key===lastCell&&radius===lastRadius)return
 lastCell=key;lastRadius=radius
 const next=[]
 for(let a=i-radius;a<=i+radius;a++)for(let b=j-radius;b<=j+radius;b++){
 const group=signalCells.get(gridKey(a,b))
 if(group)next.push(...group)
 }
 const keep=new Set(next)
 for(const s of active)if(!keep.has(s))hideSignal(s)
 active=next
 }
 const paintCells=indexStreets(paint)
 for(const s of roads){
 if(s.r<3)continue
 const markings=nearbySegments(paintCells,s,2)
 const put=local([s.x,s.n,s.angle])
 for(let z=2;z<s.len-1.35;z+=7)
 if(!blockedMark(s,z,.07,1.35)&&!markings.some(b=>overlaps(s,z,.07,1.35,b)))
 put(0,.009,-z,.14,.015,2.7,0xfff7de)
 }
 scene.add(bulbs)
 sidewalks(rails)
 const clothes=[0xe54745,0x225bb5,0xffb31a,0x078679,0xa14b98,0xffeee1]
 // 横断歩道は信号の位置と向きで選び、渡る道路の信号を参照する。
 const crossings=[
 [-1105.7,-827.8,1.36], // 熊本駅方向
 [-445.5,241.1,2.45], // 熊本城側
 [-755.5,-330.4,-1.73], // 辛島公園
 [-445.5,-165.5,1.25],[-445.5,-165.5,-1.88], // 下通
 [-286.8,102,1.02],[-240.2,80,1.25],[0,0,1.24] // 通町筋・両商店街入口
 ].map(([x,n,a])=>stops.find(s=>s.crossing&&s.x===x&&s.n===n&&Math.abs(s.a-a)<.01))
 // 下通の通路を左右に分け、交差点の手前で折り返す。
 for(const s of malls){
 if(s.n>110||s.len<18)continue
 for(const side of [-2,-.7,.7,2]){
 const d=s.len/2
 walks.push({x:s.x+s.ux*d+s.un*side,n:s.n+s.un*d-s.ux*side,
 angle:s.angle,ux:s.ux,un:s.un,range:d-3})
 }
 }
 const cartCrossing=crossings[1] // 熊本城側の短い横断歩道
 const count=walks.reduce((n,w)=>n+(w.kind==='student'?2:1),crossings.length)
 const fabric=new T.MeshLambertMaterial()
 const parts=new T.InstancedMesh(cube,fabric,count*12)
 const heads=new T.InstancedMesh(leaf,fabric,count)
 const wheels=new T.InstancedMesh(new T.TorusGeometry(1,.13,4,12),fabric,count*2)
 const model=new T.Object3D()
 const people=Array.from({length:count},()=>new T.Vector3())
 for(const mesh of [parts,heads,wheels]){mesh.frustumCulled=false;scene.add(mesh)}
 let blocks,rings,painted=false
 function person(i,X,N,y,angle,moving,kind){
 const p=people[i]
 // 歩行者の中心が車体の内側に入ったときだけ止める。
 const old=poses[i]
 const unchanged=painted&&!moving&&!old.moving&&p.x===X&&p.z===-N&&old.angle===angle
 p.set(X,y,-N)
 if(v!==0&&!parkingMove){
 const dx=p.x-x,dz=p.z+n
 if(Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))<(borrowed ? .4:.65) &&
    Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw))<(borrowed ? .9:1.6))arrest()
 }
 p.y+=ground(p.x,-p.z)
 if(unchanged){
 blocks+=old.blocks;rings+=old.rings
 return
 }
 const firstBlock=blocks,firstWheel=rings
 const bike=kind==='bike'||kind==='delivery',cart=kind==='cart'
 const sin=Math.sin(angle),cos=Math.cos(angle)
 // 正面はローカルの -Z。色と部品の順番は最初に決めて共有する。
 function shape(mesh,index,color,X,Y,Z,w,h,d,turn=0,tilt=0){
 model.position.set(p.x+X*cos+Z*sin,p.y+Y,p.z-X*sin+Z*cos)
 model.rotation.set(tilt,angle+turn,0,'YXZ')
 model.scale.set(w,h,d);model.updateMatrix()
 mesh.setMatrixAt(index,model.matrix)
 if(!painted)mesh.setColorAt(index,new T.Color(color))
 }
 function box(color,X,Y,Z,w,h,d,tilt){
 shape(parts,blocks++,color,X,Y,Z,w,h,d,0,tilt)
 }
 function wheel(z,r){
 shape(wheels,rings++,0x171b24,0,r,z,r,r,r,Math.PI/2)
 }
 const navy=0x192844,red=0xf31926
 const shirt=kind==='suit'?0x343743:kind==='student'?0xfffffa:cart?0xa55383:
 kind==='delivery'?0x17494c:clothes[i%clothes.length]
 shape(heads,i,i%3?0xffcb98:0xca895f,0,1.52,0,.44,.49,.44)
 box(cart?0xdad6cf:0x33262b,0,1.68,0,.39,.16,.39)
 box(shirt,0,1,0,.51,.74,.33)
 const stride=moving ? .14*Math.sin(elapsed*(cart?5:9)+i):0
 for(const k of [-1,1])box(navy,k*.13,bike ? .53:.34,bike?-.12:k*stride,.17,bike ? .46:.68,.2)
 if(bike){
 const frame=kind==='bike'?red:0x263943
 wheel(-.55,.32);wheel(.55,.32)
 box(frame,0,.51,0,.14,.15,1.13)
 box(frame,0,.68,-.49,.11,.79,.11,.18)
 box(frame,0,.49,.35,.1,.13,.59,.72)
 box(0x232632,0,1.05,-.42,.62,.07,.08)
 for(const k of [-1,1])box(shirt,k*.23,1.12,-.22,.11,.13,.52,.42)
 if(kind==='delivery'){
 box(0x008660,0,1.15,.44,.78,.83,.54)
 box(0xbfff50,0,1.36,.44,.8,.12,.56)
 }
 }else if(cart){
 wheel(-.86,.12);wheel(-.42,.12)
 box(0x694237,0,.46,-.65,.56,.49,.58)
 box(0xd4bf90,0,.73,-.65,.59,.09,.61)
 for(const k of [-1,1])box(shirt,k*.21,.96,-.26,.13,.13,.59,.62)
 }else if(kind==='student'||kind==='suit'){
 box(kind==='student'?navy:red,0,1.17,-.18,.09,.38,.04)
 if(kind==='student'){
 box(navy,0,.72,0,.53,.31,.36)
 box(navy,0,1.05,.26,.45,.58,.22)
 }else{
 box(0x242128,.35,.55,0,.17,.4,.61)
 box(shirt,.31,1,0,.12,.63,.15)
 }
 }
 old.angle=angle;old.moving=moving
 old.blocks=blocks-firstBlock;old.rings=rings-firstWheel
 mark(heads,i,1)
 mark(parts,firstBlock,blocks-firstBlock)
 mark(wheels,firstWheel,rings-firstWheel)
 }
 const poses=Array.from({length:count},()=>({}))
 // 同じ部品の隣り合う変更は一度に転送する。初回は全員を描く。
 function mark(mesh,index,count){
 if(!painted||!count)return
 const attr=mesh.instanceMatrix,last=attr.updateRanges.at(-1)
 if(last&&last.start+last.count===index*16)last.count+=count*16
 else attr.addUpdateRange(index*16,count*16)
 }
 function updatePeople(){
 let i=0
 blocks=rings=0
 for(const s of walks){
 const kind=s.kind
 // 普通の歩行者は遠くでは前回の4部品をそのまま使う。
 if(painted&&!kind&&(s.x-(walking?wx:x))**2+(s.n-(walking?wn:n))**2>180**2){
 i++;blocks+=4;continue
 }
 const speed=kind==='bike'||kind==='delivery'?3.4:kind==='suit'?1.75:kind==='cart'?1.22:1.32
 const pause=kind==='delivery'?4:kind==='cart'?2:0
 const duration=2*s.range/speed,leg=duration+pause
 const t=elapsed+i*3.7,reverse=Math.floor(t/leg)%2
 const d=(reverse?-1:1)*(Math.min(t%leg,duration)*speed-s.range)
 const offsets=kind==='student'?[-.31,.31]:[0]
 for(const side of offsets)person(i++,s.x+s.ux*d+s.un*side,s.n+s.un*d-s.ux*side,
 .12,s.angle+reverse*Math.PI,t%leg<duration,kind)
 }
 for(const s of crossings){
 const side=(s.reverse?-1:1)*(s.r+.6)*(s.progress*2-1)
 person(i++,s.x+s.ux*s.crossing+s.un*side,s.n+s.un*s.crossing-s.ux*side,
 0,s.a-Math.PI/2+s.reverse*Math.PI,s.progress>0&&s.progress<1,s===cartCrossing?'cart':undefined)
 }
 parts.count=blocks;wheels.count=rings
 for(const mesh of [heads,parts,wheels])
 if(!painted||mesh.instanceMatrix.updateRanges.length)mesh.instanceMatrix.needsUpdate=true
 painted=true
 }
 let elapsed,notice,score
 function forward(stop,p){
 return (p.x-stop.x)*stop.ux+(p.n-stop.n)*stop.un+stop.line
 }
 function updateSignals(dt,previous){
 elapsed+=dt
 const angle=walking?heading:yaw,fx=-Math.sin(angle),fn=Math.cos(angle)
 nearbySignals(walking?wx:x,walking?wn:n)
 for(const stop of active){
 const i=stop.i
 const t=(elapsed+stop.offset)%21
 const phase=t<10?0:t<13?1:2
 if(stop.phase!==phase){
 stop.phase=phase
 for(let j=0;j<3;j++)bulbs.setColorAt(i*3+j,j===phase?lit[j]:dark)
 bulbs.instanceColor.needsUpdate=true
 }

 const side=(nose.x-stop.x)*stop.un-(nose.n-stop.n)*stop.ux
 // 従来の減点境界から正面に向けて滑らかに拡大。筐体と灯火は一緒に消す。
 const dot=fx*stop.ux+fn*stop.un
 const aligned=dot>.65
 const size=T.MathUtils.smoothstep(dot,.65,.81)
 if(stop.size!==size){
 stop.size=size
 const pose=stop.pose.clone().scale(new T.Vector3(size,size,size))
 housings.setMatrixAt(i,pose.clone().scale(new T.Vector3(2.12,.74,.16)))
 for(let j=0;j<3;j++)bulbs.setMatrixAt(i*3+j,pose.clone().multiply(new T.Matrix4().makeTranslation((j-1)*.68,0,.09)))
 housings.instanceMatrix.needsUpdate=bulbs.instanceMatrix.needsUpdate=true
 }
 if(v>0&&aligned&&phase===2&&forward(stop,previous)<=0&&forward(stop,nose)>0&&Math.abs(side)<=stop.r){
 score-=10;notice=elapsed+1.6
 $('score').textContent=score+'点'
 }
 }
 // 遠くの横断者も従来と同じ時刻・位置に保つ。
 for(const stop of crossings){
 const t=(elapsed+stop.offset)%21
 // 赤の間に渡り切り、次の周期は反対岸から渡る。
 stop.reverse=Math.floor((elapsed+stop.offset)/21)%2
 const margin=stop===cartCrossing ? .1:.5
 stop.progress=t>=13?T.MathUtils.clamp((t-13-margin)/(8-2*margin),0,1):0
 }
 }
 // 上通と下通。判定と歩行者には従来の中心線と幅を使う。
 const roundPost=new T.CylinderGeometry(.5,.5,1,16)
 const limestone=0xe3dfd1,bronze=0x465655
 function arcadePoint(frame,x,y,z){
 const [e,n,a]=frame
 return new T.Vector3(x,y,z).applyAxisAngle(vertical,a).add(new T.Vector3(e,0,-n))
 }
 // 円弧の断面を奥に延ばす。天窓と横桟で同じ曲線を共有する。
 function vault(frame,z,length,thick,rib){
 const shape=new T.PlaneGeometry(11,length,16,1)
 const pos=shape.attributes.position
 for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),p=arcadePoint(frame,x,0,z-pos.getY(i))
 pos.setXYZ(i,p.x,ground(p.x,-p.z)+6.5+Math.sqrt(36-x*x)-thick,p.z)
 }
 shape.computeVertexNormals()
 const mat=new T.MeshBasicMaterial({color:rib?0xada797:0xeaf7ff,side:T.DoubleSide,transparent:!rib,opacity:rib?1:.72})
 scene.add(new T.Mesh(shape,mat))
 }
 // 床を地形に沿わせる。上通は板の継ぎ目、下通は同心円の目地。
 function mallFloor(frame,dir){
 const upper=dir<0,w=upper?11:11.8
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=3072
 const c=canvas.getContext('2d')
 c.fillStyle='#bcb6ac';c.fillRect(0,0,768,3072)
 for(let y=0;y<3072;y+=32)for(let x=0;x<768;x+=32){
 c.fillStyle=(x+y)%96?'#dbd6ce':'#d4cfc6'
 c.fillRect(x,y,31,31)
 }
 if(upper){
 c.fillStyle='#47352d';c.fillRect(224,0,320,3072)
 for(let y=0;y<3072;y+=16)for(let x=224;x<544;x+=80){
 c.fillStyle=['#715043','#67473b','#775749','#624638'][(y/16+x/16+Math.floor(y/48))%4]
 c.fillRect(x,y,79,15)
 }
 for(let y=0;y<3072;y+=384){
 c.fillStyle='#bebbb2';c.fillRect(224,y,320,6)
 }
 }else{
 c.lineWidth=2.5;c.strokeStyle='#897568'
 for(let y=0;y<=3264;y+=96)for(let x=(y%192?0:-96);x<=864;x+=192){
 for(let k=1;k<=6;k++){
 const r=k*16
 for(let j=0;j<k*4;j++){
 const a=Math.PI*(1+j/(4*k)),b=a+Math.PI/(4*k)
 c.beginPath();c.arc(x,y,r,a,b);c.arc(x,y,r-16,b,a,true);c.closePath()
 c.fillStyle=['#cab6a5','#e2d7c9','#c1afa0','#ede1cf'][(j+k)%4]
 c.fill();c.stroke()
 }
 }
 }
 }
 const geo=new T.PlaneGeometry(w,44,4,44),p=geo.attributes.position
 for(let i=0;i<p.count;i++){
 const q=arcadePoint(frame,p.getX(i),0,dir*(22+p.getY(i)))
 p.setXYZ(i,q.x,ground(q.x,-q.z)+.075,q.z)
 }
 scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),side:T.DoubleSide})))
 }
 function shopfronts(frame,dir){
 const upper=dir<0,put=local(frame),edge=upper?5.5:5.8
 const colors=upper?[0x465553,0xb8a28a,0x645955,0x334957]:[0x8d3036,0xd79835,0x23656a,0x393e49]
 mallFloor(frame,dir)
 for(let i=0;i<8;i++)for(const side of [-1,1]){
 const z=dir*(i+.5)*5.5,x=side*edge
 const trim=colors[(i+(side+1))%4]
 put(x,4.5,z,.2,9,5.5,limestone)
 put(x-side*.13,1.72,z,.12,3.35,5.2,0x344854)
 put(x-side*.15,5.9,z,.14,2.65,4.94,0x596972)
 for(const d of [-2,-1,0,1,2]){
 put(x-side*.24,1.6,z+d,.07,3.1,.075,bronze)
 put(x-side*.23,2.93,z+d,.08,.12,.81,0xffedbf)
 if(d!==0)put(x-side*.23,1.19,z+d,.08,1.39,.84,d%2?0xbda68a:0x977966)
 }
 put(x-side*.35,3.79,z,.67,.72,5.26,trim)
 put(x-side*.5,3.38,z,.36,.08,5.16,0xffecc4)
 put(x-side*.28,4.55,z-dir*2,.55,8.95,.55,limestone,roundPost)
 put(x-side*.28,.38,z-dir*2,.59,.76,.59,bronze,roundPost)
 put(x-side*.8,5.25,z+dir*1.9,.89,1.72,.18,trim)
 for(let j=-1;j<=1;j++)put(x-side*.8,5.25+j*.38,z+dir*1.9,.48,.14,.21,0xfff2d9)
 for(let j=-1;j<=1;j++)put(side*4.28,8.14,z+j*1.75,.43,.13,.43,0xfff6d6,roundPost)
 if(!upper){
 put(side*3.7,7.86,z,.19,.2,5.55,0xffebae)
 put(side*3.7,8.62,z,.09,1.5,.1,bronze)
 }
 }
 }
 function localFromGate(frame,length){
 const p=arcadePoint(frame,0,0,length)
 return local([p.x,-p.z,frame[2]])
 }
 for(const s of malls){
 const frame=[s.x,s.n,s.angle]
 // 下通の最初の屋根は道路中心からずれた既存の門に合わせる。
 const put=!s.upper&&s.setback&&data.arcade
 ?localFromGate(data.arcade,s.len-s.setback):local(frame)
 const end=s.len-s.setback,upper=s.upper
 const bays=Math.ceil(end/6),step=end/bays
 if(upper){
 vault(frame,-end/2,end+.3,0,false)
 for(let i=-4;i<=4;i++){
 const x=i*1.22
 put(x,6.5+Math.sqrt(36-x*x),-end/2,.09,.14,end,0xb9b6ad)
 }
 for(let k=0;k<=bays;k++)vault(frame,-step*k,.22,.09,true)
 for(const side of [-1,1]){
 put(side*5,8.95,-end/2,1.05,.46,end,limestone)
 put(side*5.68,4.4,-end/2,.32,8.8,end,0x566168)
 }
 }else{
 for(let i=-4;i<=4;i++)
 put(i*1.32,10.6-.15*i*i,-end/2,1.36,.38,end+1,0x96cdd9)
 for(const side of [-1,1]){
 put(side*5.6,7.9,-end/2,.8,.65,end,0xf6ead2)
 if(!s.setback)put(side*5.5,3,-end/2,.42,6,end,0x30465a)
 }
 }
 for(let k=0;k<bays;k++){
 const z=-step*k
 if(!s.setback||end+z>44)for(const side of [-1,1]){
 const x=side*(upper?5.32:5)
 put(x,4,z,.34,8,.34,0xfaf1de)
 put(x,3.7,z-step/2,1.3,.55,step-.15,(upper?[0x706259,0xa49073,0x456365]:[0xb84b42,0xe9b45e,0x258980])[k%3])
 }
 if(!upper)for(let i=-4;i<=4;i++)put(i*1.32,10.4-.15*i*i,z,1.36,.4,.25,0xfaf6e5)
 }
 if(!upper||!s.setback)continue
 // 電車通り側。左右の石張りの塔の間にガラスと横ルーバー。
 const entrance=[s.x+s.ux*end,s.n+s.un*end,s.angle+Math.PI]
 const [e,n,a]=entrance,base=ground(e,n),gate=local(entrance,base)
 shopfronts(entrance,-1)
 for(let j=0;j<13;j++)gate(0,.04,.5+j,11,.04,.98,j%2?0xbeb8b1:0xc6c1bf)
 gate(0,10.45,-.65,11.8,8,1,0x445962)
 for(let j=-4;j<=4;j++)gate(j*.68,10.38,-.09,.052,7.65,.1,0x96b1b6)
 for(let j=0;j<17;j++)gate(0,7.2+j*.385,.1,5.3,.14,.46,0xc3b8a2)
 for(const side of [-1,1]){
 gate(side*4.45,10.6,0,3.5,8.4,.96,limestone)
 gate(side*5.75,7.4,0,1.1,14.8,1.5,limestone)
 gate(side*4.98,3.26,.42,.66,6.52,.66,bronze,roundPost)
 gate(side*4.98,6,.42,.78,.65,.78,limestone,roundPost)
 for(let j=0;j<12;j++)gate(side*4.45,6.9+j*.65,.77,3.5,.025,.03,0xafa997)
 gate(side*4.45,14.99,0,3.82,.32,1.96,bronze)
 }
 for(let j=-6;j<=6;j++){
 const x=j*1.04,y=6.93-.016*x*x
 gate(x,y,1.51,1.06,.13,3.18,0x91b5b6)
 gate(x,y-.14,1.51,.09,.23,3.21,bronze)
 gate(x,y,3.14,1.06,.21,.15,bronze)
 }
 const letters=document.createElement('canvas')
 letters.width=1024;letters.height=128
 const pen=letters.getContext('2d')
 pen.font='bold 100px serif';pen.textAlign='center'
 Array.from('KAMITORI').forEach((ch,i)=>{
 pen.fillStyle='#69401b';pen.fillText(ch,66+i*128,110)
 pen.fillStyle='#ffc04b';pen.fillText(ch,63+i*128,106)
 })
 const title=new T.Mesh(new T.PlaneGeometry(8.2,1.04),new T.MeshBasicMaterial({map:new T.CanvasTexture(letters),transparent:true}))
 title.rotation.y=a;title.position.copy(arcadePoint(entrance,0,base+7.37,3.25))
 scene.add(title)
 }
 if(data.arcade){
 const [east,north,angle]=data.arcade
 const gate=local(data.arcade)
 shopfronts(data.arcade,1)
 const ivory=0xd5d6d2,steel=0x41474b
 // 左は暗い曲面の外壁、右は角の縦長の窓と明るい外装。
 gate(11,9,2,8.6,18,8.6,0x383a43,roundPost)
 for(let j=0;j<9;j++)gate(11,3.9+j*1.7,2,8.68,.065,8.68,0x20252d,roundPost)
 gate(11,3.55,2,8.98,.7,8.98,ivory,roundPost)
 gate(-10.5,9,1,7,18,5,0xb4b5b8)
 gate(-8.3,10,-1.56,2.4,14,.16,0x53626e)
 for(let j=0;j<5;j++)gate(-8.3,3.6+j*3.1,-1.71,2.6,.15,.22,ivory)
 for(const side of [-1,1]){
 gate(side*10,1.66,-1.92,5.8,3.32,.4,0x28343e)
 gate(side*10,3.24,-2.23,5.95,.6,.58,side>0?0x9b3031:steel)
 for(let i=0;i<5;i++){
 gate(side*(7.6+i*1.2),1.45,-2.17,.09,2.9,.12,ivory)
 gate(side*(7.6+i*1.2),2.74,-2.18,1.08,.11,.14,0xffe0ac)
 }
 }
 for(let i=0;i<8;i++)gate(0,.044,-.4-i*.8,14,.04,.78,i%2?0xd3cac0:0xc8bfb5)
 for(const side of [-1,1]){
 gate(side*6.5,6,0,1,12,2,steel)
 gate(side*6.5,3,-1,.48,6,.12,steel)
 }
 // 庇の下面、縁取り、通りに向かって伸びる梁。
 for(let j=-8;j<=8;j++){
 const x=j*.96,z=-4.45+.024*x*x
 gate(x,5.62,z/2,.98,.52,-z+.2,ivory)
 for(let k=-1;k<=1;k++)gate(x,5.62+k*.17,z-.12,.98,.045,.07,steel)
 gate(x,5.31,z/2,.09,.12,-z,steel)
 if(j%3===0)gate(x,5.26,z+.54,.32,.07,.32,0xfff3c6,roundPost)
 }

 // ガラスと文字を一枚に描き、中央が通り側へ膨らむように曲げる。
 const glass=document.createElement('canvas')
 glass.width=1024;glass.height=512
 const ctx=glass.getContext('2d')
 const sky=ctx.createLinearGradient(0,0,0,512)
 sky.addColorStop(0,'#425360')
 sky.addColorStop(.58,'#9fbabd')
 sky.addColorStop(1,'#315269')
 ctx.fillStyle=sky;ctx.fillRect(0,0,1024,512)
 for(let i=0;i<12;i++){
 const x=i*1024/12
 ctx.fillStyle='rgba(255,255,255,'+(.22*Math.cos(i*.7)**2)+')'
 ctx.fillRect(x,0,86,512)
 ctx.fillStyle='#294554';ctx.fillRect(x,0,6,512)
 ctx.fillStyle='#dcedf2';ctx.fillRect(x+6,0,3,512)
 }
 for(let y=0;y<=512;y+=128){
 ctx.fillStyle='#304b59';ctx.fillRect(0,y-4,1024,8)
 ctx.fillStyle='#e4ebea';ctx.fillRect(0,y,1024,3)
 }
 ctx.textAlign='center'
 ctx.strokeStyle='#143749';ctx.lineWidth=10
 ctx.fillStyle='white'
 function lettering(label,y,font){
 ctx.font=font
 ctx.strokeText(label,512,y)
 ctx.fillText(label,512,y)
 }
 lettering('Shintengai',300,'bold 104px serif')
 lettering('SHIMOTORI',453,'bold 87px sans-serif')
 const facade=new T.PlaneGeometry(14,6,12)
 const points=facade.attributes.position
 for(let i=0;i<points.count;i++){
 const t=points.getX(i)/7
 points.setZ(i,2.8-2*t*t)
 }
 const front=new T.Mesh(facade,new T.MeshBasicMaterial({map:new T.CanvasTexture(glass)}))
 front.rotation.y=angle+Math.PI
 front.position.set(east,9+ground(east,north),-north)
 scene.add(front)
 // 各ガラス面の上端に合わせて笠木を置く。
 for(let i=-6;i<6;i++){
 const t=(2*i+1)/12
 const center=new T.Vector3(7*t,3,2*t*t+2/144-2.8)
 center.applyAxisAngle(new T.Vector3(0,1,0),angle).add(front.position)
 block(center,angle-Math.atan2(4*t,7),Math.hypot(7/6,2*t/3)+.04,.25,.42,ivory,cube,0)
 }
 }

 const taper=new T.CylinderGeometry(.32,.707,1,4).rotateY(Math.PI/4)
 if(data.castle){
 const stoneBase=new T.CylinderGeometry(.52,.707,1,4).rotateY(Math.PI/4)
 const keep=local([...data.castle,.6],0)
 // 石垣は下ほど広く、上ほど急な二段。石の色を面ごとに変え、まとめて描く。
 function terrace(outline,base,height){
 const center=new T.Vector2(...data.castle)
 const ring=outline.map(p=>new T.Vector2(...p))
 const stones=[0x737a7b,0x858987,0x656f76,0x90918b,0x797e82]
 const inset=t=>.15*t*(2-t)
 for(let i=0;i<ring.length;i++){
 const a=ring[i],b=ring[(i+1)%ring.length],count=Math.ceil(a.distanceTo(b)/7)
 const point=(j,t)=>[a.clone().lerp(b,Math.min(1,j/count)).lerp(center,inset(t)),base+t*height]
 const rows=Math.ceil(height/3)
 for(let k=0;k<rows;k++){
 const lo=k/rows,hi=(k+1)/rows
 for(let j=0;j<count;){
 const end=j+(j===0&&k%2?.5:1)
 const color=stones[(i+3*k+Math.floor(j)*2+Math.floor(j*j*3))%stones.length]
 const l=point(j,lo),r=point(end,lo),u=point(end,hi),v=point(j,hi)
 face(color,l,r,u,l,u,v)
 j=end
 }
 }
 face(0x688451,point(0,1),point(count,1),[center,base+height])
 }
 }
 terrace([[-790,347],[-680,252],[-606,206],[-526,268],[-509,380],[-562,505],[-757,527]],-1,31)
 terrace([[-758,399],[-658,312],[-559,388],[-624,487],[-722,502]],30,5)
 // 二の丸の中央は広場のまま、石垣のふもとに木立を置く。
 for(const [e,n] of [[-826,338],[-810,435],[-734,277],[-644,198],[-565,219],[-517,302]]){
 const grove=local([e,n,0])
 for(let i=0;i<5;i++){
 const h=8+(i*3)%5,z=(i%2)*8
 grove(i*8,2,z,1,5,1,0x725c46,distant)
 grove(i*8,h*.65,z,10,h,10,i%2?0x42784b:0x568451,crown)
 }
 }
 const summit=35
 drawFaces(false)
 for(const [x,z,scale] of [[0,0,1],[29,12,.66]]){
 const tower=(y,w,h,d,c,g=distant)=>keep(x,summit+y*scale,z,w*scale,h*scale,d*scale,c,g)
 tower(7,50,16,44,0x717b86,stoneBase)
 for(let i=0;i<4;i++){
 const y=14+i*8,w=35-i*5,d=w*.82
 tower(y+3,w,6,d,0xf7f5eb)
 tower(y+2,w+.3,3,d+.3,0x324054)
 for(let j=-2;j<=2;j++)
 keep(x+j*w*.155*scale,summit+(y+4.6)*scale,z,1.3*scale,1.6*scale,(d+.4)*scale,0x273244,distant)
 tower(y+5.6,w+9,.85,d+9,0x1d293c)
 tower(y+7.7,w+9,4.2,d+9,0x344356,taper)
 }
 for(let i=0;i<5;i++)tower(48+i,17-i*2,1.1,12-i*2,0x273449)
 tower(53,13,1,2,0x172639)
 }
 }
 // OSM の交差点座標と道路名。熊本高森線のこの区間はコースの通称で表示。
 // 行き先は build_city.py と同じく水道町から東・北への距離（m）。
 const station=['熊本駅',-2295,-1312],castle=['熊本城',...data.castle]
 const shrine=['藤崎宮',214,742],karashima=['辛島町',-747,-360]
 function sign(east,north,along,streetName,destinations,height=5){
 const stop=stops.find(s=>s.x===east&&s.n===north)
 if(!stop)return
 const {a,ux,un,r}=stop
 const side=-r-1
 const x=east+ux*along+un*side,n=north+un*along-ux*side
 const put=local([x,n,a],ground(x,n))
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=512
 const ctx=canvas.getContext('2d')
 ctx.textBaseline='middle'
 ctx.textAlign='center'
 ctx.fillStyle='#0648a5'
 ctx.fillRect(0,0,512,512)
 ctx.strokeStyle='white';ctx.lineWidth=6
 ctx.strokeRect(10,10,492,250)
 ctx.fillStyle='white'
 ctx.font='bold 100px sans-serif'
 destinations.forEach(([label,tx,tn],i)=>{
 const y=78+i*116
 ctx.fillText(label,310,y,350)
 // 進行方向が上、運転席から見た右が右。行き先への直線をこの二軸に投影。
 const dx=tx-x,dn=tn-n
 ctx.save()
 ctx.translate(76,y)
 ctx.rotate(Math.atan2(dx*un-dn*ux,dx*ux+dn*un))
 ctx.beginPath()
 ctx.moveTo(0,47);ctx.lineTo(0,-43)
 ctx.moveTo(-34,-9);ctx.lineTo(0,-43);ctx.lineTo(34,-9)
 ctx.lineWidth=16;ctx.stroke()
 ctx.restore()
 })
 ctx.fillRect(5,275,502,232)
 ctx.fillStyle='#073777'
 ctx.fillText(streetName==='国道3号'?'水道町':data.name,256,334,475)
 ctx.fillRect(18,389,476,4)
 ctx.fillText(streetName,256,450,475)
 // 同じ画像を上下に分け、通り名は元の位置と寸法を保つ。
 const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)})
 function panel(right,y,forward,width,h,top,bottom){
 const plane=new T.PlaneGeometry(width,h)
 const uv=plane.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setY(i,1-(uv.getY(i)?top:bottom)/512)
 const face=new T.Mesh(plane,material)
 face.rotation.y=a
 face.position.set(right,y,.1-forward).applyAxisAngle(new T.Vector3(0,1,0),a)
 face.position.add(new T.Vector3(x,ground(x,n),-n))
 scene.add(face)
 put(right,y,-forward,width,h,.16,0x8c9aa5)
 }
 const streetHeight=4*(512-275)/512
 panel(1.45,height-2+streetHeight/2,0,4,streetHeight,275,512)
 if(!destinations.length){
 put(0,height/2,0,.18,height,.18,0x697987)
 return
 }
 // 信号の少し奥に、歩道の支柱から車道中央へ腕を伸ばす。
 const right=r+1,forward=2.5-along,guideY=7.8
 const reach=forward+.16
 put(0,guideY/2,0,.21,guideY,.21,0x697987)
 put(0,guideY,-reach/2,.19,.19,reach,0x697987)
 put(right/2,guideY,-reach,right,.19,.19,0x697987)
 panel(right,guideY,forward,2.8,1.47,0,270)
 }
 sign(0,0,-5,'国道3号',[],4.3)
 sign(-240.2,80,-6,'駕町通り',[castle,station])
 sign(-286.8,102,-7,'下通',[castle,karashima])
 sign(-235.7,93.9,-6,'上通',[shrine,station])
 sign(-5.1,17,-6,'国道3号',[])
 // 鶴屋東館前の東行き予告標識。写真の交差点図を簡略化。
 {
 const {x,n,ux,un,a,r}=stops.find(s=>s.x===-5.1&&s.n===17&&s.r===5)
 const e=x-56*ux,b=n-56*un,base=ground(e,b)
 const put=local([e,b,a],base)
 put(-r-1,3.7,0,.2,7.4,.2,0x667785)
 put(-(r+1)/2,7.3,0,r+1,.2,.2,0x667785)
 const canvas=document.createElement('canvas')
 canvas.width=640;canvas.height=440
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#0648a5';ctx.fillRect(0,0,640,440)
 ctx.fillStyle=ctx.strokeStyle='white';ctx.lineWidth=6;ctx.strokeRect(5,5,630,430)
 ctx.textAlign='center';ctx.font='bold 56px sans-serif'
 ctx.fillText('県庁　水前寺公園',320,69)
 for(const [u,top,low] of [[140,'久留米','植木'],[500,'八代','宇土']]){
 ctx.fillText(top,u,171);ctx.fillText(low,u,241)
 ctx.beginPath()
 ctx.moveTo(u-40,279);ctx.lineTo(u+40,279);ctx.lineTo(u,346);ctx.closePath();ctx.stroke()
 ctx.fillText('3',u,318)
 }
 ctx.lineWidth=13;ctx.beginPath()
 ctx.moveTo(320,434);ctx.lineTo(320,98)
 ctx.moveTo(285,133);ctx.lineTo(320,98);ctx.lineTo(355,133)
 ctx.moveTo(51,380);ctx.lineTo(589,380)
 for(const u of [51,589]){
 const v=u===51?88:552
 ctx.moveTo(v,345);ctx.lineTo(u,380);ctx.lineTo(v,415)
 }
 ctx.stroke()
 // 直進は県道28号。番号の裏だけ矢印を抜く。
 ctx.fillStyle='#0648a5';ctx.fillRect(275,184,90,78)
 ctx.lineWidth=5;ctx.beginPath()
 for(let i=0;i<6;i++)ctx.lineTo(320+45*Math.cos(i*Math.PI/3),223+45*Math.sin(i*Math.PI/3))
 ctx.closePath();ctx.stroke()
 ctx.fillStyle='white';ctx.font='bold 43px sans-serif';ctx.fillText('28',320,239)
 put(0,6.7,0,5,3.44,.16,0x8c9aa5)
 const board=new T.Mesh(new T.PlaneGeometry(5,3.44),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)}))
 board.rotation.y=a
 board.position.set(e-.1*ux,base+6.7,-b+.1*un)
 scene.add(board)
 }

 // 走行範囲と同じ四辺で車道と歩道をまとめて切る。
 renderer.localClippingEnabled=true
 const edges=[new T.Plane(new T.Vector3(1,0,0),-west),new T.Plane(new T.Vector3(-1,0,0),east),
 new T.Plane(new T.Vector3(0,0,-1),-south),new T.Plane(new T.Vector3(0,0,1),north)]
 // 街の乱数とは別に、細かな粒と色むらを一度だけ作る。
 const pixels=new Uint8Array(128*128*4)
 let noise=27
 for(let i=0;i<pixels.length;i+=4){
 noise=(Math.imul(noise,1664525)+1013904223)>>>0
 pixels.fill(108+(noise>>>25),i,i+3)
 pixels[i+3]=255
 }
 const grain=new T.DataTexture(pixels,128,128)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.generateMipmaps=true
 grain.minFilter=T.LinearMipmapLinearFilter
 grain.magFilter=T.LinearFilter
 grain.needsUpdate=true
 function drawSurface(tiles,material){
 const meshes=[]
 for(const batch of tiles.values()){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(batch.points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3))
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,material)
 scene.add(mesh)
 meshes.push(mesh)
 batch.points.length=batch.colors.length=0
 }
 tiles.clear()
 return meshes
 }
 // JR豊肥本線（OSM way 342134263, 1351520735）。桁下は道路上で約6m。
 const viaduct=[[1314.91,-845.87],[1283.15,-874.35],[1262.18,-896.21],[1214.52,-946.47],[1141.87,-1025.52]]
 const deck=ground(1244,-916)+6
 for(let i=1;i<viaduct.length;i++){
 const [x,n]=viaduct[i-1],dx=viaduct[i][0]-x,dn=viaduct[i][1]-n
 const len=Math.hypot(dx,dn),angle=Math.atan2(-dx,dn)
 const put=local([x,n,angle],deck)
 put(0,1.16,-len/2,6,.44,len+.32,0xb9b7ae)
 for(const side of [-1,1]){
 put(side*1.9,.5,-len/2,.82,1,len+.2,0x727b7c)
 put(side*2.9,1.78,-len/2,.2,.86,len+.32,0xa5a8a4)
 put(side*.54,1.46,-len/2,.1,.16,len+.1,0x444443)
 }
 // 電車通りを横切る区間は両側の歩道より外に柱を置く。
 for(const d of [[2,22],[1,22],[4,48],[1,22,43,64,85,105]][i-1]){
 const X=x+dx*d/len,N=n+dn*d/len,h=deck-ground(X,N)
 const pier=local([X,N,angle],deck)
 pier(0,-h/2-.1,0,2.15,h+.2,1.7,0xb6b6ad)
 pier(0,-.38,0,5.6,.76,2,0xa5a69f)
 }
 }
 // 新水前寺駅の連絡橋と階段。OSM 682900731, 682900729/730, 1467225622/625。
 const stairs=[],topY=deck+.65
 function walkway([x,n,h],[X,N,H],width,rail=false){
 const len=Math.hypot(X-x,N-n),ux=(X-x)/len,un=(N-n)/len
 stairs.push({x,n,h,H,len,ux,un,r:width/2})
 const put=local([x,n,Math.atan2(-ux,un)],0)
 const steps=Math.max(1,Math.ceil(Math.abs(H-h)/.18)),run=len/steps
 for(let j=0;j<steps;j++){
 const y=h+(H-h)*(j+.5)/steps,z=-run*(j+.5)
 put(0,y-.21,z,width,.42,run+.06,0xbac2c5)
 if(rail&&j<steps-3)for(const side of [-1,1]){
 const offset=side*(width/2-.06)
 put(offset,y+1,z,.12,.12,run+.05,0x487485)
 if(steps===1||j%3===0)put(offset,y+.49,z,.09,1,.09,0x487485)
 }
 }
 }
 const ne=[1267.3,-902.5,topY],sw=[1232.5,-939.1,topY]
 walkway(sw,ne,3.6)
 const span=local([sw[0],sw[1],Math.atan2(sw[0]-ne[0],ne[1]-sw[1])],topY)
 span(0,2.9,4,11,.35,13,0x83969c)
 for(const side of [-1,1]){
 for(let d=2;d<49;d++){
 if(side===1&&(Math.abs(d-21)<2||Math.abs(d-30)<2))continue
 span(side*1.73,1,-d,.12,.13,1.02,0x487485)
 span(side*1.73,.48,-d,.09,1,.09,0x487485)
 }
 }
 for(const [x,n] of [sw,ne]){
 const put=local([x,n,0],topY)
 put(0,-3.65,0,1.1,7,1.1,0xaab0b2)
 }
 function flight(x,n,end,corner,landing){
 const foot=[x,n,ground(x,n)+.12]
 if(!corner)return walkway(foot,end,2,true)
 const y=foot[2]+(topY-foot[2])*.4
 walkway(foot,[...corner,y],2,true)
 walkway([...corner,y],[...landing,y],2)
 walkway([...landing,y],end,2,true)
 }
 flight(1231.9,-943.2,sw,[1236,-947.5],[1238.4,-945.3])
 flight(1272.7,-901.5,ne,[1275.5,-904.7],[1272.3,-908.1])
 flight(1264.3,-926.4,[1253.4,-917.1,topY])
 flight(1258.2,-932.9,[1247.1,-923.7,topY])
 // 銀座橋際から国道3号本線の東縁。写真から壁高を約4.5mと見積もった。
 const wall=[[-202,-390],[-262.5,-453.5],[-278.8,-467.8],[-297,-481],[-345,-508.4]]
 for(let i=1;i<wall.length;i++){
 const [x,n]=wall[i-1],dx=wall[i][0]-x,dn=wall[i][1]-n
 const len=Math.hypot(dx,dn),put=local([x,n,Math.atan2(-dx,dn)])
 put(0,2.15,-len/2,.65,4.7,len+.12,0x999994)
 put(0,4.46,-len/2,.8,.16,len+.12,0xc4c3bb)
 const spans=Math.ceil(len/2.5)
 for(let j=0;j<spans;j++){
 const z=-len*j/spans
 if(j%2===0)put(.33,2.24,z,.025,4.4,.045,0x696965)
 put(0,5,z,.07,1.1,.07,0x596367)
 put(1.2,.55,z,.095,1.1,.095,0x704731)
 }
 for(const y of [4.72,5.12,5.52])put(0,y,-len/2,.065,.065,len,0x596367)
 for(const y of [.48,1])put(1.2,y,-len/2,.08,.09,len,0x814e32)
 }
 // 水道町、サクラマチ南、熊本城方面（電車通り沿い）。各枠の奥が前方。
 const bays=[[-24.55,-6.76,1.255],[-838.21,-304.25,-.21],[-548.82,135.75,.863]]
 const halfW=2.5,halfD=3
 for(const bay of bays){
 const [e,b,a]=bay,put=local(bay)
 put(0,.03,0,7,.04,7.5,0x535f6c)
 for(const k of [-1,1]){
 put(k*halfW,.07,0,.16,.02,6.16,0xffffff)
 put(0,.07,k*halfD,5,.02,.16,0xffffff)
 }
 const X=e-3.4*Math.sin(a)-2.65*Math.cos(a),N=b+3.4*Math.cos(a)-2.65*Math.sin(a)
 const base=ground(X,N)
 put(-2.65,1.35,-3.4,.13,2.7,.13,0x566171)
 for(const angle of [a,a+Math.PI])namePanel('P',X,N,angle,base,2.85,1.45,1.65,true)
 }
 const landMaterial=new T.MeshLambertMaterial({vertexColors:true,clippingPlanes:edges})
 drawSurface(land,landMaterial)
 const roadMaterial=new T.MeshLambertMaterial({vertexColors:true,map:grain,clippingPlanes:edges})
 // 道の向きや長さによらず、交差点でも同じ位置に同じ粒を描く。
 roadMaterial.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
 'vMapUv = position.xz / 4.0;')
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
 'diffuseColor.rgb *= 1.0 + 1.65*(texture2D(map,vMapUv).r-.67) + .48*(texture2D(map,vMapUv*.061).r-.67);')
 }
 drawSurface(roadTop,roadMaterial)
 for(const [g,items] of batches){
 const material=new T.MeshLambertMaterial({fog:g===cube||g===leaf})
 // 街路の部品も区画に分け、視界に入る区画だけ描く。
 const cells=new Map()
 for(const item of items){
 const e=item[0].elements,key=gridKey(Math.floor(e[12]/240),Math.floor(e[14]/240))
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(item)
 }
 for(const group of cells.values()){
 const mesh=new T.InstancedMesh(g,material,group.length)
 group.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});scene.add(mesh)
 }
 }
 batches.clear()
 const tramBodies=[]
 // 車と市電それぞれの前後・左右の軸に投影し、四隅の接触も調べる。
 function touchesTram(b){
 const dx=x-b.x,dn=n-b.n,ux=-Math.sin(yaw),un=Math.cos(yaw)
 const c=Math.abs(ux*b.ux+un*b.un),s=Math.abs(ux*b.un-un*b.ux)
 return Math.abs(dx*b.ux+dn*b.un)<6.1+1.72*c+.75*s&&
 Math.abs(dx*b.un-dn*b.ux)<1.27+.75*c+1.72*s&&
 Math.abs(dx*ux+dn*un)<1.72+6.1*c+1.27*s&&
 Math.abs(dx*un-dn*ux)<.75+1.27*c+6.1*s
 }
 const trams=tracks.flatMap(({segments,length,localLine,stations},i)=>{
 // 健軍方面は約850m間隔。各車両が同じ電停で同じ時間だけ待つ。
 const count=localLine&&stations.length?6:1
 return Array.from({length:count},(_,carIndex)=>{
 const pieces=[]
 function panel(x,y,z,w,h,d,color){
 pieces.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),new T.Color(color)])
 }
 panel(0,1.7,0,2.45,2.9,12,0xfff3cd)
 panel(0,.76,0,2.48,.92,12.04,0x138575)
 panel(0,2.12,0,2.5,1.15,12.08,0x19374c)
 for(let z=-5.8;z<=5.9;z+=1.45)panel(0,2.12,z,2.54,1.2,.14,0xfff3cd)
 panel(0,3.24,0,2.55,.23,12.2,0x45606b)
 panel(0,3.55,0,1.7,.42,5,0x899598)
 panel(0,2.92,0,1.2,.32,12.1,0x252937)
 for(const side of [-1,1])panel(side*.8,1,0,.35,.24,12.12,0xffee96)
 const tram=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),pieces.length)
 pieces.forEach(([m,c],j)=>{tram.setMatrixAt(j,m);tram.setColorAt(j,c)})
 scene.add(tram)
 const body={}
 tramBodies.push(body)
 const initial=count>1?7+(length-14)*(carIndex+(i%2?.5:.25))/count:localLine?length*(i%2?.22:.48):i?460:145
 let distance=initial,index=0,wait=0
 return (dt,reset=false)=>{
 if(reset){distance=initial;index=0;wait=0}
 if(wait>0){wait=Math.max(0,wait-dt);return}
 const before=distance
 distance=localLine?7+(distance-7+dt*6)%(length-14):(distance+dt*10)%length
 const stop=stations.find(d=>before<d&&distance>=d)
 if(stop!==undefined){distance=stop;wait=5}
 if(distance<segments[index].start)index=0
 while(index+1<segments.length&&segments[index+1].start<=distance)index++
 const {x,n,dx,dn,len,angle,start}=segments[index],f=(distance-start)/len
 body.x=x+dx*f;body.n=n+dn*f;body.ux=dx/len;body.un=dn/len
 place(tram,body.x,body.n,angle,4,.08)
 }
 })
 })
 const car=new T.Group();scene.add(car)
 function box(x,y,z,w,h,d,color,parent=car){
 const m=new T.Mesh(cube,new T.MeshLambertMaterial({color}));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
 }
 const gold=0xf5b921,black=0x121b29
function sph(x,y,z,r,color,sx=1,sy=1,sz=1){const m=new T.Mesh(new T.SphereGeometry(r,18,12),new T.MeshLambertMaterial({color}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);car.add(m);return m}
function cylm(x,y,z,r,hh,color,rx=0,rz=0){const m=new T.Mesh(new T.CylinderGeometry(r,r,hh,16),new T.MeshLambertMaterial({color}));m.position.set(x,y,z);m.rotation.set(rx,0,rz);car.add(m);return m}
// 軽自動車（前は -z）。箱の角だけを半径 r の丸みに沿わせる。
function rounded(x,y,z,w,h,d,r,color){
 const g=new T.BoxGeometry(w,h,d,8,6,12)
 const p=g.attributes.position
 const inner=new T.Vector3(w/2-r,h/2-r,d/2-r)
 const low=inner.clone().negate(),point=new T.Vector3(),center=new T.Vector3()
 for(let i=0;i<p.count;i++){
 point.fromBufferAttribute(p,i)
 center.copy(point).clamp(low,inner)
 point.sub(center).setLength(r).add(center)
 p.setXYZ(i,point.x,point.y,point.z)
 }
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshLambertMaterial({color}))
 mesh.position.set(x,y,z)
 car.add(mesh)
 return mesh
}
const lamps=[],indicators=[],bearParts=[],silver=0xc8d5e0,ivory=0xffedbd
rounded(0,.51,0,1.46,.68,3.36,.21,gold)
rounded(0,1.405,.17,1.44,.14,2.49,.07,gold)
const glass=new T.MeshLambertMaterial({color:0x96dfff,transparent:true,opacity:.36,depthWrite:false})
function windowPane(x,z,w,d,tilt=0){
 const pane=box(x,1.09,z,w,.55/Math.cos(tilt),d,0xffffff)
 if(x){
 // 側面ガラスの前端を傾斜に合わせる。
 pane.geometry=new T.BoxGeometry()
 const p=pane.geometry.attributes.position
 for(let i=0;i<p.count;i++)if(p.getY(i)>0&&p.getZ(i)<0)p.setZ(i,-.5+.34/d)
 }
 pane.material=glass
 pane.rotation.x=tilt
}
windowPane(0,-1.18,1.32,.025,.55)
windowPane(0,1.38,1.32,.025)
const grille=rounded(0,.56,-1.68,.78,.18,.06,.03,black)
for(const k of [-1,1]){
 rounded(0,.285,k*1.645,1.4,.17,.14,.07,black)
 box(0,.28,k*1.72,.4,.105,.012,0xfff5cf)
 bearParts.push(sph(0,.575,k*1.67,.33,ivory,1,.62,.16),
 sph(0,.61,k*1.726,.073,0xd92c2c,1,.77,.5))
 sph(k*.495,.56,-1.65,.16,silver,1,1,.42)
 sph(k*.495,.56,-1.68,.133,0xfff7d1,1,1,.42)
 for(const z of [-1.64,1.64])indicators.push(sph(k*.5,.753,z,.104,0x854009,1,.52,.58))
 lamps.push(sph(k*.514,.56,1.66,.12,0xff192b,1,1.12,.43))
 sph(k*.78,.97,-1.04,.115,gold,1,.7,.75)
 windowPane(k*.66,.015,.02,2.71)
 box(k*.65,1.09,1.37,.105,.57,.1,gold)
 box(k*.65,1.09,-1.18,.1,.65,.1,gold).rotation.x=.55
 box(k*.66,1.09,.22,.055,.55,.055,black)
 rounded(k*.73,.738,.095,.03,.045,.2,.014,silver)
 bearParts.push(sph(k*.505,1.59,.1,.196,gold,1,1,.58))
 for(const face of [-1,1])bearParts.push(sph(k*.505,1.60,.1+face*.087,.126,ivory,1,1,.29))
 for(const z of [-1.08,1.08]){
 cylm(k*.672,.31,z,.31,.18,black,0,Math.PI/2)
 cylm(k*.765,.31,z,.208,.026,silver,0,Math.PI/2)
 for(const [dy,dz,r] of [[-.046,0,.077],[.028,-.105,.033],[.028,.105,.033],[.098,-.04,.035],[.098,.04,.035]])
 bearParts.push(sph(k*.779,.31+dy,z+dz,r,0x359eda,.28,1,1))
 }
}
const picker=$('carPicker')
function chooseCar(bear){
 grille.visible=!bear
 for(const part of bearParts)part.visible=bear
 $('smartCar').setAttribute('aria-pressed',String(!bear))
 $('bearCar').setAttribute('aria-pressed',String(bear))
}
let savedCar
try{savedCar=localStorage.getItem('gyanCar')}catch{}
chooseCar(savedCar==='bear')
for(const type of ['smart','bear'])$(type+'Car').onclick=()=>{
 chooseCar(type==='bear')
 try{localStorage.setItem('gyanCar',type)}catch{}
}
// のるくま（正本：顔はクリーム色）
const driverStart=car.children.length
const BLUE=0x57a8e8,CREAM=0xfff3dd
sph(0,.72,.42,.3,BLUE,1,1.05,1);sph(0,.7,.2,.21,0xffffff,1,1.1,.5)
sph(0,1.08,.38,.3,BLUE);sph(-.19,1.33,.38,.1,BLUE);sph(.19,1.33,.38,.1,BLUE)
sph(0,1.06,.16,.225,CREAM,1,1.12,.62)
sph(-.1,1.11,0,.027,0x111111,1,1.55,.45);sph(.1,1.11,0,.027,0x111111,1,1.55,.45)
sph(0,1.045,-.005,.04,0xe23b2e,1,.82,.5)
sph(-.15,1,.0,.04,0xf6b8c8,1,1,.4);sph(.15,1,.0,.04,0xf6b8c8,1,1,.4)
{const band=new T.Mesh(new T.TorusGeometry(.31,.03,10,24,Math.PI),new T.MeshLambertMaterial({color:0xc9d4e2}));band.position.set(0,1.13,.38);car.add(band)}
for(const k of [-1,1]){cylm(k*.32,1.02,.38,.095,.07,0x2f6fb2,0,Math.PI/2);sph(k*.365,1.02,.38,.038,0x9fd4ff,1,1,.45);cylm(k*.25,.8,.1,.07,.36,BLUE,.95,k*.3)}
const driver=new T.Group()
driver.add(...car.children.slice(driverStart))
car.add(driver)
const walker=new T.Group(),body=driver.clone()
body.position.z=-.38
walker.add(body)
for(const k of [-1,1]){
 const foot=sph(k*.14,.29,0,.14,BLUE,1,1.85,1.25)
 walker.add(foot)
}
walker.visible=false
scene.add(walker)
let mixer,stride,breath
async function loadNorukuma(){
 const loader=new T.GLTFLoader()
 const source='models/norukuma.glb'
 const {scene:model,animations}=await (typeof source==='string'?loader.loadAsync(source):loader.parseAsync(source,''))
 model.updateMatrixWorld(true)
 const seated=new T.Group()
 model.traverse(part=>{
 if(!part.isMesh)return
 const material=new T.MeshLambertMaterial({color:part.material.color,side:T.DoubleSide})
 part.material=material
 // 車内は同じ形のまま、骨を動かさずに使う。
 const fixed=new T.Mesh(part.geometry,material)
 fixed.applyMatrix4(part.matrixWorld)
 seated.add(fixed)
 })
 model.rotation.y=seated.rotation.y=Math.PI
 seated.position.set(0,.32,.65)
 mixer=new T.AnimationMixer(model)
 stride=mixer.clipAction(T.AnimationClip.findByName(animations,'Walk')).play()
 breath=mixer.clipAction(T.AnimationClip.findByName(animations,'Idle')).play()
 stride.weight=0
 driver.clear().add(seated)
 walker.clear().add(model)
}
await progress(85)
await loadNorukuma().catch(error=>console.warn('従来ののるくまを使います',error))
{const wheel=new T.Mesh(new T.TorusGeometry(.16,.03,10,24),new T.MeshLambertMaterial({color:0x22262b}));wheel.position.set(0,.88,-.08);wheel.rotation.x=1.05;car.add(wheel)}
 const held=new Set(),pressed=k=>held.has(k)
 const drive=$('drive'),lever=$('lever')
 const stick=$('stick'),knob=$('knob')
 // 円の外でも指を追い、ツマミの表示だけを円内に収める。
 function showStick(handle,x,y){
 const scale=58/Math.max(1,Math.hypot(x,y))
 handle.style.transform='translate('+x*scale+'%,'+y*scale+'%)'
 }
 function bindStick(pad,move,release){
 let id=null,cx,cy,radius
 function track(e){
 if(e.pointerId!==id)return
 move((e.clientX-cx)/radius,(e.clientY-cy)/radius)
 }
 pad.onpointerdown=e=>{
 if(parkingMove||id!==null)return
 const rect=pad.getBoundingClientRect()
 radius=rect.width/2
 cx=rect.left+radius
 cy=rect.top+rect.height/2
 id=e.pointerId
 pad.setPointerCapture(id)
 track(e)
 }
 pad.onpointermove=track
 function clear(){
 id=null
 if(release)release()
 }
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
 if(e.pointerId===id)clear()
 }
 return clear
 }
 let walking=false,wx,wn,heading,basis,walkX=0,walkY=0
 let turn=null,tilt=0,power=0,leverX=0,leverY=0
 const clearStick=bindStick(stick,(x,y)=>{
 if(walking){
 if(turn===null)basis=heading
 walkX=x
 walkY=-y
 }
 const input=T.MathUtils.clamp(x,-1,1)
 turn=input*(.8+.2*Math.abs(input))
 showStick(knob,x,y)
 },()=>{
 turn=null
 walkX=walkY=0
 knob.style.transform=''
 })
 let pulling=false,reverseHold=0
 const clearDrive=bindStick(drive,(x,y)=>{
 pulling=y>.1
 leverX=x
 leverY=y
 tilt=-Math.sign(y)*T.MathUtils.clamp((Math.abs(y)-.1)/.9,0,1)
 updateDrive()
 },()=>{pulling=false;reverseHold=0})
 function updateDrive(){
 if(!pulling&&!pressed('b'))reverseHold=0
 power=pressed('b')?-1:tilt<0?tilt:pressed('a')?1:tilt
 drive.classList.toggle('up',power>0)
 drive.classList.toggle('down',power<0)
 if(power===tilt)showStick(lever,leverX,leverY)
 else showStick(lever,0,-power)
 }
 function resetControls(){
 clearStick()
 clearDrive()
 held.clear()
 leverX=leverY=tilt=0
 updateDrive()
 }
 const streetMap=$('streetMap'),openMap=$('openMap')
 let parkingMove=null,parked=null,hazard=false,flashStart=0
 // 左は -1、右は +1。スティックと同じ符号。
 const blinkers=[$('blinkL'),$('blinkR')]
 let signal=0,signalYaw=0,exitLane=null,guidedTurn=null
 function indicate(side){
 signal=side
 signalYaw=yaw
 exitLane=null
 flashStart=elapsed
 blinkers.forEach((button,i)=>button.setAttribute('aria-pressed',String(side===2*i-1)))
 }
 blinkers.forEach((button,i)=>button.onclick=()=>{
 if(hazard||parkingMove||patrol.parent)return
 const side=2*i-1
 indicate(signal===side?0:side)
 updateParking()
 })
 function setHazard(active){
 indicate(0)
 if(!active)parkingMove=parked=null
 hazard=active
 $('hazard').setAttribute('aria-pressed',String(active))
 updateParking()
 }
 function updateParking(){
 $('uturn').disabled=!!borrowed||hazard||!!parkingMove
 $('hazard').disabled=!!borrowed||!!parkingMove?.uturn
 const disabled=!walking&&(!borrowed&&!hazard||!!parkingMove||v!==0||!!patrol.parent)
 if(openMap.disabled!==disabled)openMap.disabled=disabled
 const lit=(elapsed-flashStart)%.8<.4
 for(const lamp of indicators){
 const on=lit&&(hazard||signal===Math.sign(lamp.position.x))
 lamp.material.emissive.set(on?0xff9500:0)
 }
 blinkers.forEach((button,i)=>{
 const disabled=!!borrowed||hazard||!!parkingMove
 if(button.disabled!==disabled)button.disabled=disabled
 button.classList.toggle('on',lit&&(hazard||signal===2*i-1))
 })
 }
 // 曲がり角では、今の向きに最も近い前方の道路をたどる。
 function travelRoad(fx,fn){
 let best=null,cost=Infinity
 for(const s of streetCells.get(cell(x)+','+cell(n))||[]){
 const dot=s.ux*fx+s.un*fn
 if(Math.abs(dot)<.6||distanceSquared(s,x,n)>s.r*s.r)continue
 const d=distanceSquared(s,x+3*fx,n+3*fn)+25*(1-dot*dot)
 if(d<cost){best=s;cost=d}
 }
 return best
 }
 // 道路の中心から左を正とする。車幅と切り返しの余裕を残す。
 const laneOffset=s=>Math.min(s.r/2,1.6)
 // 進入路の先端で、指定方向に分かれる道を一度だけ選ぶ。
 function findExit(fx,fn){
 const s=travelRoad(fx,fn)
 if(!s)return
 const dot=s.ux*fx+s.un*fn
 if(Math.abs(dot)<.9)return
 if(!network)connect()
 const b=s.ends[dot>0?1:0]
 if(b.links.length<3||gap(b,{x,n})>12)return
 let best=Infinity
 for(const road of b.roads){
 const sign=road.ends[0]===b?1:-1
 const ux=road.ux*sign,un=road.un*sign
 const cost=Math.abs(fx*ux+fn*un)
 if(signal*(fn*ux-fx*un)<.55||cost>=best)continue
 if(goal&&(guidedTurn?.b!==b||guidedTurn.c!==road.ends[sign>0?1:0]))continue
 best=cost
 const width=2*Math.min(s.r,road.r)
 // すれ違いに余裕のない出口は中央寄りを狙い、内側の角から20cm離す。
 const left=road.r<2?signal*.2:laneOffset(road)
 exitLane={b,ux,un,width,left,entryDot:fx*ux+fn*un}
 }
 }
 function assist(target,radius,step=0){
 if(!signal||target*signal<=0||steer*signal<=0||!v||hazard)return steer
 const fx=-Math.sin(yaw),fn=Math.cos(yaw)
 if(!exitLane)findExit(fx,fn)
 if(!exitLane)return steer
 const {b,ux,un,left,width}=exitLane
 if(gap(b,{x,n})>14){exitLane=null;return steer}
 if(goal&&(guidedTurn?.b!==b||guidedTurn.side!==signal))return steer
 // 左車線に接する円では、車線までの距離 = 半径 × (1 - cos 残り角)。
 const remaining=signal*(fn*ux-fx*un)
 if(remaining<=0)return steer
 const distance=-signal*((n-b.n)*ux-(x-b.x)*un-left)
 const narrow=width<5
 const dot=fx*ux+fn*un
 const ideal=radius*(1-dot)/Math.max(narrow ? .025 : .5,distance)
 let aim=Math.min(1,ideal)
 let weight=.4*Math.min(1,Math.abs(target)*2,remaining*4)
 if(narrow){
 // 軽の最小半径はUターンと同じ。高速時は通常の半径から最大2.2mだけ縮める。
 const lock=radius/Math.max(3.65,width+.1,radius-2.2)
 // 進入方向のままなら、弧が出口に接する位置まで直進する。
 aim=ideal<lock&&dot<=exitLane.entryDot?0:Math.min(lock,ideal)
 weight=Math.min(1,Math.abs(target)*2,remaining*12)
 }
 const corrected=steer+weight*(signal*aim-steer)
 // 走行処理と同じ半角で次の位置を求め、ゲームの路肩判定と同じ車体中心を確認する。
 const delta=-corrected*step/radius
 const X=x-step*Math.sin(yaw+delta/2),N=n+step*Math.cos(yaw+delta/2)
 if(!contains(b.roads,X,N))return steer
 if(!narrow)return corrected
 // 小道は車体の四隅と両側面の中央も道路に収める。
 const sin=Math.sin(yaw+delta),cos=Math.cos(yaw+delta)
 for(const a of [-1.7,0,1.7])for(const w of [-.75,.75]){
 if(!contains(b.roads,X-a*sin+w*cos,N+a*cos+w*sin))return steer
 }
 return corrected
 }
 let refusedUntil=0
 function planTurn(){
 const fx=-Math.sin(yaw),fn=Math.cos(yaw)
 const s=travelRoad(fx,fn)
 if(!s||s.r<5)return null
 const dot=s.ux*fx+s.un*fn
 if(Math.abs(dot)<.98)return null
 const ux=s.ux*Math.sign(dot),un=s.un*Math.sign(dot)
 const left=(n-s.n)*ux-(x-s.x)*un
 if(left<0||left>s.r-1)return null
 // 左端に寄せて右へ半円を描き、反対側の車線中央へ戻す。
 const radius=3.65,arc=Math.PI*radius,exit=8
 const approach=Math.max(10,(v*v-9)/5+2)
 const ahead=approach+arc+exit
 const angle=Math.atan2(-ux,un)
 const initial=Math.atan2(fx*(-un)+fn*ux,Math.abs(dot))
 const X0=x,N0=n
 function path(d){
 let forward,side,a
 if(d<approach){
 const t=d/approach,shift=radius-left,slope=Math.tan(initial)
 forward=d
 side=shift*t*t*(3-2*t)+slope*d*(1-t)**2
 a=angle+Math.atan(6*shift*t*(1-t)/approach+slope*(1-t)*(1-3*t))
 }else if(d<approach+arc){
 const t=(d-approach)/radius
 forward=approach+radius*Math.sin(t)
 side=radius*Math.cos(t)-left
 a=angle-t
 }else{
 const t=(d-approach-arc)/exit,shift=radius-s.r/2
 forward=approach-exit*t
 side=-radius-left+shift*t*t*(3-2*t)
 a=angle-Math.PI-Math.atan(6*shift*t*(1-t)/exit)
 }
 return {X:X0+ux*forward-un*side,N:N0+un*forward+ux*side,angle:a}
 }
 // 車体の余裕を含め、橋・交差する道・停止線と横断歩道を全行程で除く。
 const samples=Math.ceil(ahead*2)
 for(let i=0;i<=samples;i++){
 const {X,N}=path(ahead*i/samples)
 const along=(X-s.x)*s.ux+(N-s.n)*s.un
 if(nearBuilding(X,N)||along<2||along>s.len-2||Math.abs((N-s.n)*ux-(X-s.x)*un)>s.r-1||
 X<west+2||X>east-2||N<south+2||N>north-2||
 obstacles.some(b=>distanceSquared(b,X,N)<(b.r+2)**2)||
 roads.some(b=>b!==s&&distanceSquared(b,X,N)<(b.r+2)**2)||
 stops.some(b=>Math.hypot(b.x-X,b.n-N)<10))return null
 }
 return {uturn:true,path,ahead,done:0}
 }
 $('uturn').onclick=()=>{
 if(parkingMove||hazard||patrol.parent)return
 if(v<0){refusedUntil=elapsed+1.6;return}
 const move=planTurn()
 if(!move){refusedUntil=elapsed+1.6;return}
 indicate(0)
 resetControls()
 steer=brake=refusedUntil=0
 boundaryMessage=''
 start=start||performance.now()
 parkingMove=move
 }
 function autoDrive(dt){
 if(!dt)return
 if(parkingMove.search)parkingMove=pullOver()||parkingMove
 const m=parkingMove
 let X,N,angle,speed,done
 if(m.uturn){
 speed=v+T.MathUtils.clamp(3-v,-2.5*dt,2*dt)
 done=Math.min(m.ahead,m.done+(v+speed)*dt/2)
 const next=m.path(done)
 X=next.X
 N=next.N
 angle=next.angle
 }else if(m.search){
 let fx=-Math.sin(yaw),fn=Math.cos(yaw)
 let s=m.road||travelRoad(fx,fn)
 if(s){
 const sign=m.direction||Math.sign(fx*s.ux+fn*s.un)
 fx=sign*s.ux
 fn=sign*s.un
 const end=sign>0?s.len:0
 const ex=s.x+end*s.ux,en=s.n+end*s.un
 // 行幸橋のような突き当たりも、接続する道のうち直進に近い方へ進む。
 if((ex-x)*fx+(en-n)*fn<.6){
 let best=-.8,next=null
 for(const b of streetCells.get(cell(ex)+','+cell(en))||[]){
 if(b===s)continue
 for(const dir of [1,-1]){
 const d=dir>0?0:b.len
 if(Math.hypot(b.x+d*b.ux-ex,b.n+d*b.un-en)>.2)continue
 const dot=dir*(fx*b.ux+fn*b.un)
 if(dot>best){best=dot;next={b,dir}}
 }
 }
 if(next){
 s=next.b
 fx=s.ux*next.dir
 fn=s.un*next.dir
 }else s=null
 }
 }
 m.direction=s?Math.sign(fx*s.ux+fn*s.un):0
 m.road=s
 const offset=s?(n-s.n)*fx-(x-s.x)*fn:0
 const target=Math.atan2(-fx,fn)+(s?Math.atan2(Math.min(m.lane,s.r-1.3)-offset,6):0)
 const delta=target-yaw
 angle=yaw+T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.65*dt,.65*dt)
 speed=v+T.MathUtils.clamp(7-v,-3*dt,3*dt)
 const step=(speed+v)*dt/2
 X=x-Math.sin(angle)*step
 N=n+Math.cos(angle)*step
 // 操舵が追いつかない間も、中央線側への移動を制限する。
 if(s){
 const next=(N-s.n)*fx-(X-s.x)*fn
 const correction=Math.max(0,Math.min(offset,1.2,s.r-1.3)-next)
 X-=fn*correction
 N+=fx*correction
 }
 }else{
 // 信号待ちの後も、止まった位置と速度から再加速する。
 const remaining=m.ahead-m.done
 speed=Math.min(m.returning?5:7,v+2.5*dt)
 // 今回進む距離と、次の速度から毎秒 2.5 m/s ずつ減速する距離を合わせる。
 if(!m.returning&&v>0&&remaining<=(v+speed)*dt/2+speed*speed/5){
 const decel=v*v/(2*remaining)
 speed=Math.max(0,v-decel*dt)
 }
 done=Math.min(m.ahead,m.done+(v+speed)*dt/2)
 const t=done/m.ahead
 const target=m.path(t)
 X=target.X
 N=target.N
 // 車体の前後の角も中央線を越えないよう、左側の余裕に合わせて向きを制限。
 const offset=(N-m.s.n)*(-Math.sin(m.angle))-(X-m.s.x)*Math.cos(m.angle)
 const limit=Math.atan2(Math.max(0,offset-.85),1.7)
 const turnAngle=Math.atan2(6*m.left*t*(1-t),m.ahead)+m.initial*(1-t)**3
 angle=m.angle+T.MathUtils.clamp(turnAngle,-limit,limit)
 }
 if(X<west+2||X>east-2||N<south+2||N>north-2){
 v=0
 parkingMove=null
 return
 }
 const ux=-Math.sin(angle),un=Math.cos(angle)
 // 路肩を探している間も建物に進入しない。
 if(m.search&&[-1.4,-.7,0,.7,1.4].some(d=>nearBuilding(X+d*ux,N+d*un,1.03))){
 v=0
 setHazard(false)
 boundaryMessage='ここでは停車できません'
 return
 }
 // 交差する線路の手前で、両方向の電車が通り過ぎるのを待つ。
 if(m.search&&!contains(rails,x,n)&&rails.some(b=>distanceSquared(b,X,N)<4.5**2)){
 const approaching=tramBodies.some(b=>Math.hypot(b.x-X,b.n-N)<55&&
 (X-b.x)*b.ux+(N-b.n)*b.un>-11)
 // 横断先の赤信号や人で線路上に取り残されないようにする。
 const blocked=active.some(s=>{
 const d=(s.x-X)*s.ux+(s.n-N)*s.un-s.line
 return d>1.7&&d<14&&ux*s.ux+un*s.un>.65&&
 Math.abs((X-s.x)*s.un-(N-s.n)*s.ux)<=s.r&&(elapsed+s.offset)%21>9
 })||people.some(p=>{
 const dx=p.x-X,dn=-p.z-N,d=dx*ux+dn*un
 return d>0&&d<14&&Math.abs(dx*un-dn*ux)<1.5
 })
 if(approaching||blocked){
 v=0
 return
 }
 }
 // 次の位置を確定する前に、同じ時刻の灯色と歩行者を確認。
 for(const s of active){
 if(s.phase!==2||ux*s.ux+un*s.un<=.65)continue
 const dx=X+1.7*ux-s.x,dn=N+1.7*un-s.n
 const before=(nose.x-s.x)*s.ux+(nose.n-s.n)*s.un+s.line
 if(before<=0&&dx*s.ux+dn*s.un+s.line>=0&&Math.abs(dx*s.un-dn*s.ux)<=s.r){
 v=0
 return
 }
 }
 for(const p of people){
 const dx=p.x-X,dn=-p.z-N,along=dx*ux+dn*un
 if(along>(m.uturn?-2:0)&&along<2.8&&Math.abs(dx*un-dn*ux)<1.15){
 v=0
 return
 }
 }
 x=X
 n=N
 yaw=angle
 v=speed
 if(!m.search){
 m.done=done
 if(done>=m.ahead){
 if(!m.returning&&!m.uturn){
 v=0
 parked=m
 }
 parkingMove=null
 }
 }
 }
 const obstacles=streams.concat(rails,malls,paint,walks.map(w=>({
 ...w,x:w.x-w.ux*w.range,n:w.n-w.un*w.range,len:w.range*2,r:.5
 })))
 // 左端までの経路全体に余裕がある直線だけを使う。
 function pullOver(){
 const fx=-Math.sin(yaw),fn=Math.cos(yaw)
 const s=parkingMove.road||travelRoad(fx,fn)
 if(!s||Math.abs(s.ux*fx+s.un*fn)<.96)return null
 if(parkingMove.direction&&(s.ux*fx+s.un*fn)*parkingMove.direction<0)return null
 const sign=Math.sign(s.ux*fx+s.un*fn),ux=s.ux*sign,un=s.un*sign
 const left=s.r+.85+(x-s.x)*un-(n-s.n)*ux
 if(left<=0)return null
 if(v>7)return null
 const ahead=Math.max(6,left*1.6,v*v/5+.5)
 const at=(x-s.x)*s.ux+(n-s.n)*s.un
 const end=at+sign*ahead
 if(Math.min(at,end)<2||Math.max(at,end)>s.len-2)return null
 if(s.name==='国道3号'&&sign<0)return null
 const move=plan(s,sign,at,left,ahead,false)
 if(move)move.lane=s.r<2.2?laneOffset(s):Math.min(parkingMove.lane,s.r-1)
 return move
 }
 function plan(s,sign,at,left,ahead,returning){
 const X0=x,N0=n,ux=s.ux*sign,un=s.un*sign
 const angle=Math.atan2(-ux,un)
 const path=t=>{
 const shift=left*t*t*(3-2*t)
 return {X:X0+ux*ahead*t-un*shift,N:N0+un*ahead*t+ux*shift}
 }
 // 復帰時は道路の継ぎ目を通れる。余裕がなければ最短で自車線へ寄せる。
 const checks=Math.ceil((ahead+Math.abs(left))*4)
 for(let i=0;i<=checks;i++){
 const {X,N}=path(i/checks)
 if(nearBuilding(X,N)||contains(rails,X,N))return null
 }
 const samples=returning&&ahead<=2?0:Math.ceil(ahead)
 for(let i=0;samples&&i<=samples;i++){
 const t=i/samples,{X,N}=path(t)
 if(X<west+2||X>east-2||N<south+2||N>north-2||
 obstacles.some(b=>distanceSquared(b,X,N)<(b.r+2)**2)||
 !returning&&roads.some(b=>b!==s&&distanceSquared(b,X,N)<(b.r+2)**2)||
 stops.some(b=>Math.hypot(b.x-X,b.n-N)<10)||
 sign>0&&s.trees?.some(([d])=>Math.abs(d-at-t*ahead)<2.5))return null
 }
 const initial=returning?0:Math.atan2(Math.sin(yaw-angle),Math.cos(yaw-angle))
 return {path,angle,left,ahead,done:0,initial,returning,s,sign}
 }
 function leaveShoulder(){
 const stop=parked
 resetControls()
 setHazard(false)
 if(!stop)return
 // 解除した位置から、前方の空きに合わせて復帰距離を縮める。
 const {s,sign,lane}=stop
 const at=(x-s.x)*s.ux+(n-s.n)*s.un
 const left=lane-s.r-.85
 const room=sign>0?s.len-at:at
 let ahead=Math.min(room,Math.max(8,-left*2))
 while(true){
 parkingMove=plan(s,sign,at,left,ahead,true)
 if(parkingMove||ahead<=2)return
 ahead=Math.max(2,ahead-1)
 }
 }
 $('hazard').onclick=()=>{
 if(parkingMove)return
 if(hazard){leaveShoulder();return}
 resetControls()
 steer=0
 if(v<0||canExit()){v=0;setHazard(true);return}
 const fx=-Math.sin(yaw),fn=Math.cos(yaw)
 const road=travelRoad(fx,fn)
 const direction=road?Math.sign(road.ux*fx+road.un*fn):0
 const offset=road?direction*((n-road.n)*road.ux-(x-road.x)*road.un):0
 const lane=road&&offset>=1.2&&offset<=road.r-1?offset:road?laneOffset(road):1.6
 parkingMove={search:true,road,direction,lane}
 boundaryMessage=""
 setHazard(true)
 }
 $('closeMap').onclick=()=>streetMap.close()
 openMap.onclick=()=>{
 if(!walking&&(!borrowed&&!hazard||parkingMove||v!==0||patrol.parent))return
 resetControls()
 steer=0
 if(goal)route()
 zoom=1
 streetMap.showModal()
 mapMode(false)
 }
 const kengun='健軍（ピアクレス）'
 const places=[[fukuda.x,fukuda.n,fukuda.name],[center.x,center.n,center.name],[jikei.x,jikei.n,jikei.name],
 [post.x,post.n,post.name],[jfc.x,jfc.n,jfc.name],[...data.castle,'熊本城'],[-840,-270,'サクラマチ'],[0,0,'水道町'],[(130.7612-130.7130651)*93465,(32.7770-32.802176)*111195,kengun]]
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
 if(!nodes.has(key))nodes.set(key,{x,n,links:[],roads:[]})
 return nodes.get(key)
 }
 for(const s of roads){
 const a=node(s.x,s.n),b=node(s.x+s.len*s.ux,s.n+s.len*s.un)
 a.roads.push(s)
 b.roads.push(s)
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
 for(const a of goal.road.ends)relax(a,goal)
 while(queue.size){
 let a
 for(const b of queue)if(!a||b.dist<a.dist)a=b
 queue.delete(a)
 for(const b of a.links)relax(b,a)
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
 let next=p.road===goal.road?goal:a.dist+gap(a,p)<=b.dist+gap(b,p)?a:b
 p.dist=gap(p,next)+next.dist
 path=[p]
 for(;next;next=next.next)if(gap(path[path.length-1],next)>.01)path.push(next)
 return p
 }
 function silence(){
 try{window.speechSynthesis?.cancel()}catch{}
 }
 // タップ中に音声を準備する。音声一覧がまだ空でも端末の日本語設定を使う。
 function prepareVoice(){
 try{
 speechSynthesis.getVoices()
 if(muted)return
 speechSynthesis.resume()
 const warmup=new SpeechSynthesisUtterance(' ')
 warmup.lang='ja-JP'
 warmup.volume=0
 speechSynthesis.speak(warmup)
 }catch{}
 }
 function say(line,key){
 if($('direction').textContent!==line)$('direction').textContent=line
 if(key===spoken)return
 spoken=key
 if(muted)return
 try{
 const voice=new SpeechSynthesisUtterance(line.replace(/m/g,'メートル'))
 voice.lang='ja-JP'
 const voices=speechSynthesis.getVoices()
 const local=voices.find(v=>v.localService&&/^ja/i.test(v.lang))
 if(local)voice.voice=local
 silence()
 speechSynthesis.speak(voice)
 }catch{}
 }
 $('voice').onclick=()=>{
 muted=!muted
 $('voice').textContent=muted?'声を出す':'声を止める'
 silence()
 if(!muted)prepareVoice()
 spoken=''
 }
 function clearRoute(){
 guidedTurn=null
 goal=null
 path=[]
 arrived=0
 $('guide').hidden=$('cancelRoute').hidden=true
 $('destination').textContent='地図をタップして目的地を選択'
 $('places').selectedIndex=0
 silence()
 spoken=''
 if(streetMap.open)drawMap()
 }
 $('endRoute').onclick=$('cancelRoute').onclick=clearRoute
 function guide(){
 if(arrived&&elapsed>=arrived)clearRoute()
 if(!goal||elapsed<nextCheck)return
 guidedTurn=null
 nextCheck=elapsed+.2
 const p=route()
 $('guide').hidden=false
 $('actions').hidden=false
 const d=Math.max(p.dist,gap({x,n},goal))
 if(d<=15){
 clearRoute()
 arrived=elapsed+4
 $('guide').hidden=false
 $('actions').hidden=true
 return say('到着しました','着')
 }
 const first=path[1]
 if(gap(p,{x,n})>15)return say('道路に戻ってください','外')
 if(first&&(first.n-p.n)*Math.cos(yaw)-(first.x-p.x)*Math.sin(yaw)<-.65*gap(first,p))
 return say('進行方向を確認してください','逆')
 for(let i=1;i<path.length-1;i++){
 const a=path[i-1],b=path[i],c=path[i+1]
 const meters=p.dist-b.dist
 if(meters>300)break
 const dx=b.x-a.x,dn=b.n-a.n,X=c.x-b.x,N=c.n-b.n
 if(dx*X+dn*N>.82*gap(a,b)*gap(b,c))continue
 const side=dx*N-dn*X>0?'左':'右'
 guidedTurn={b,c,side:side==='左'?-1:1}
 const lane=meters<=80?'。'+side+'側の車線へ寄ってください':''
 return say('あと'+Math.max(1,Math.round(meters))+'m、'+side+'折です'+lane,
 side+b.x+','+b.n+':'+(meters<=30?0:meters<=80?1:meters<=150?2:3))
 }
 if(d<=60&&goal.label!==kengun)return say('まもなく到着です','近')
 say('目的地まであと'+Math.round(d)+'m、道なりです','直')
 }

 const mapLandmarks=(data.landmarks||[]).filter(p=>p[2]!=='市立体育館前（県庁通）')
 const mapView=$('mapCanvas'),fingers=new Map()
 let zoom=1,mapX,mapN,mapScale,tap,warping=false
 function mapMode(warp){
 warping=walking&&warp
 $('warp').hidden=!walking
 $('warp').textContent=warping?'目的地選択に戻る':'徒歩ワープ'
 $('warpHint').hidden=!warping
 $('navigation').hidden=warping
 drawMap()
 }
 $('warp').onclick=()=>mapMode(!warping)
 streetMap.onclose=()=>{fingers.clear();tap=null}
 function moveMap(a,b,factor=1){
 const next=T.MathUtils.clamp(zoom*factor,1,64)
 mapX+=((a.x-mapView.clientWidth/2)-(b.x-mapView.clientWidth/2)*zoom/next)/mapScale
 mapN-=((a.y-mapView.clientHeight/2)-(b.y-mapView.clientHeight/2)*zoom/next)/mapScale
 zoom=next
 drawMap()
 }
 mapView.onwheel=e=>{
 e.preventDefault()
 const p={x:e.offsetX,y:e.offsetY}
 moveMap(p,p,e.deltaY<0?1.25:.8)
 }
 function focusPoint(){
 const [a,b=a]=fingers.values()
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
 }
 mapView.onpointerdown=e=>{
 if(e.button!==0)return
 mapView.setPointerCapture(e.pointerId)
 fingers.set(e.pointerId,{x:e.offsetX,y:e.offsetY})
 tap=fingers.size===1?focusPoint():null
 }
 mapView.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return
 const a=focusPoint()
 fingers.set(e.pointerId,{x:e.offsetX,y:e.offsetY})
 const b=focusPoint()
 if(tap&&gapPixels(tap,b)<7)return
 moveMap(tap||a,b,a.d&&b.d?b.d/a.d:1)
 tap=null
 }
 function gapPixels(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
 mapView.onlostpointercapture=mapView.onpointercancel=e=>{
 if(fingers.delete(e.pointerId))tap=null
 }
 mapView.onpointerup=e=>{
 if(!fingers.delete(e.pointerId)||!tap)return
 const p=tap
 tap=null
 if(gapPixels(p,{x:e.offsetX,y:e.offsetY})>=7)return
 const X=mapX+(p.x-mapView.clientWidth/2)/mapScale
 const N=mapN-(p.y-mapView.clientHeight/2)/mapScale
 if(!warping)return selectGoal(X,N)
 if(walking&&X>=west&&X<=east&&N>=south&&N<=north)warpTo(X,N)
 }
 function drawMap(){
 const canvas=$('mapCanvas'),w=canvas.clientWidth,h=canvas.clientHeight
 const ratio=Math.min(devicePixelRatio,2)
 canvas.width=w*ratio
 canvas.height=h*ratio
 const ctx=canvas.getContext('2d')
 ctx.scale(ratio,ratio)
 const scale=mapScale=zoom*Math.min((w-28)/(east-west),(h-28)/(north-south))
 function centerAxis(value,min,max,size){
 const margin=Math.min((max-min)/2,(size-28)/(2*scale))
 return T.MathUtils.clamp(value??(min+max)/2,min+margin,max-margin)
 }
 mapX=centerAxis(mapX,west,east,w)
 mapN=centerAxis(mapN,south,north,h)
 const X=e=>w/2+(e-mapX)*scale
 const Y=n=>h/2-(n-mapN)*scale
 ctx.lineCap='round'
 for(const segments of [streams,malls,roads]){
 for(const s of segments){
 ctx.strokeStyle=segments===streams?'#65badf':segments===malls?'#dba966':s.r>=5?'#526980':'#fff'
 ctx.lineWidth=Math.max(1,2*s.r*scale)
 ctx.beginPath()
 ctx.moveTo(X(s.x),Y(s.n))
 ctx.lineTo(X(s.x+s.ux*s.len),Y(s.n+s.un*s.len))
 ctx.stroke()
 }
 }
 if(goal){
 ctx.beginPath()
 ctx.moveTo(X(x),Y(n))
 for(const p of path)ctx.lineTo(X(p.x),Y(p.n))
 ctx.strokeStyle='#0061ff'
 ctx.lineWidth=4
 ctx.stroke()
 ctx.beginPath()
 ctx.arc(X(goal.x),Y(goal.n),7,0,7)
 ctx.fillStyle='#ffcf30'
 ctx.fill()
 ctx.stroke()
 }
 ctx.font='bold 13px system-ui'
 ctx.textAlign='center'
 ctx.lineWidth=3
 ctx.strokeStyle='white'
 ctx.fillStyle='#102039'
 const labels=[]
 for(const [e,b,label] of [...places,[-280,100,'通町筋']]){
 const px=X(e),py=Y(b)
 if(px<0||px>w||py<0||py>h)continue
 ctx.fillRect(px-2,py-2,4,4)
 const half=ctx.measureText(label).width/2+3
 const tx=T.MathUtils.clamp(px+(label==='水道町'?32:0),half,w-half)
 const preferred=label===post.name?py+20:label===jfc.name?Math.max(py+16,Y(0)+42):py+(label==='水道町'?24:-13)
 // 広域表示で市中心部の地名が重なるときは、空いている行へ移す。
 let ty=T.MathUtils.clamp(preferred,15,h-4)
 for(let i=0;i<=labels.length*2;i++){
 const y=ty+17*Math.ceil(i/2)*(i%2?-1:1)
 if(y<15||y>h-4||labels.some(l=>Math.abs(l.x-tx)<half+l.half&&Math.abs(l.y-y)<17))continue
 ty=y
 break
 }
 labels.push({x:tx,y:ty,half})
 ctx.strokeText(label,tx,ty)
 ctx.fillText(label,tx,ty)
 }
 // 行き先・駐車場・現在地を優先。余白に収まる目印だけ添える。
 ctx.font='bold 12px system-ui'
 ctx.fillStyle='#215b52'
 const reserved=bays.concat([[x,n],[walking?wx:x,walking?wn:n]])
 if(goal)reserved.push([goal.x,goal.n])
 let shown=0
 // 県庁と最寄りの電停は現在地に近い順。文字が重なる場合は引き出し線を付ける。
 const nearby=[[2665,-1376,'熊本県庁'],[2026,-1536,'市立体育館前']]
 const distance=([e,b])=>Math.hypot(e-x,b-n)
 nearby.sort((a,b)=>distance(a)-distance(b))
 for(const [e,b,label] of [...nearby,...mapLandmarks]){
 const px=X(e),py=Y(b),half=ctx.measureText(label).width/2+4
 if(px<half||px>w-half||py<3||py>h-3||places.some(p=>p[2]===label))continue
 const offsets=label==='市立体育館前'||label==='熊本県庁'?[6,27,42,-32]:[6]
 const ty=offsets.map(d=>py-d).find(ty=>ty>=14&&ty<h-4&&!(
 labels.some(l=>Math.abs(l.x-px)<half+l.half&&Math.abs(l.y-ty)<22)||
 reserved.some(([a,c])=>Math.abs(X(a)-px)<half+12&&Math.abs(Y(c)-ty)<25)))
 if(ty===undefined)continue
 if(Math.abs(py-ty)>6)ctx.fillRect(px,Math.min(py,ty),1,Math.abs(py-ty))
 labels.push({x:px,y:ty,half})
 ctx.fillRect(px-2,py-2,4,4)
 ctx.strokeText(label,px,ty)
 ctx.fillText(label,px,ty)
 if(++shown>=Math.min(36,w*h/12000))break
 }
 ctx.font='bold 13px system-ui'
 ctx.fillStyle='#0754ad'
 for(const [e,b] of bays){
 ctx.strokeText('P',X(e),Y(b))
 ctx.fillText('P',X(e),Y(b))
 }
 ctx.fillStyle='#df182d'
 for(const [e,b] of ports)ctx.fillRect(X(e)-2,Y(b)-2,4,4)
 if(walking||borrowed){
 const {x,n}=borrowed||{x:car.position.x,n:-car.position.z}
 ctx.fillStyle='#0754ad'
 ctx.strokeText('車',X(x),Y(n)-13)
 ctx.fillText('車',X(x),Y(n)-13)
 ctx.fillRect(X(x)-3,Y(n)-3,6,6)
 }
 ctx.translate(X(walking?wx:x),Y(walking?wn:n))
 ctx.rotate(walking?-heading:-yaw)
 ctx.beginPath()
 ctx.moveTo(0,-11)
 ctx.lineTo(8,9)
 ctx.lineTo(0,5)
 ctx.lineTo(-8,9)
 ctx.closePath()
 ctx.stroke()
 ctx.fillStyle='#ed3927'
 ctx.fill()
 }
 addEventListener('resize',()=>{if(streetMap.open)drawMap()})
 const pauseScreen=$('pauseScreen')
 $('pause').onclick=()=>{
 resetControls()
 pauseScreen.showModal()
 try{window.speechSynthesis?.pause()}catch{}
 }
 pauseScreen.oncancel=e=>e.preventDefault()
 $('resume').onclick=()=>{
 last=performance.now()
 pauseScreen.close()
 try{window.speechSynthesis?.resume()}catch{}
 }
 const keys={ArrowUp:'a',ArrowDown:'b',ArrowLeft:'l',ArrowRight:'r'}
 onkeydown=e=>{
 if(loading.isConnected)return
 if((e.code==='KeyH'||e.key?.toLowerCase()==='h')&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!walking&&!streetMap.open&&!pauseScreen.open&&!patrol.parent)$('hazard').click()
 if(!parkingMove&&!streetMap.open&&!pauseScreen.open&&keys[e.key]){if(walking&&!held.size)basis=heading;held.add(keys[e.key]);updateDrive()}}
 onkeyup=e=>{held.delete(keys[e.key]);updateDrive()}
 onblur=resetControls
 oncontextmenu=()=>false

 let boundaryMessage=""
 // 水道町の西行き。停止線の手前に車の先端を合わせる。
 const departure=stops.find(s=>s.x===0&&s.n===0&&s.ux<-.9)
 const setback=10.7 // v36 と同じ出発位置
 let x,n,yaw,v,steer,start,last,brake,nose,arrival
 function front(){
 const length=borrowed ? .9:1.7
 return {x:x-length*Math.sin(yaw),n:n+length*Math.cos(yaw)}
 }
 const topSpeed=60/3.6
 const referenceSpeed=50/3.6 // 旋回時の減速とカメラは従来の速度を基準にする
 // 衝突地点から道路を逆にたどり、交差点では直進に近い枝を選ぶ。
 let approach
 function patrolRoute(){
 if(!network)connect()
 const start=snap(x,n,true),route=[{...start,d:0}]
 let from=route[0],choices=start.road.ends.filter(b=>gap(start,b)>4.6||b.links.length>1),ux=-Math.sin(yaw),un=Math.cos(yaw)
 const seen=new Set()
 while(choices.length&&from.d<28){
 const score=b=>((b.x-from.x)*ux+(b.n-from.n)*un)/(gap(b,from)||1)
 const next=choices.slice().sort((a,b)=>score(b)-score(a))[0]
 seen.add(next)
 const length=gap(next,from)
 if(length>.01){
 ux=(next.x-from.x)/length
 un=(next.n-from.n)/length
 from={x:next.x,n:next.n,d:from.d+length}
 route.push(from)
 }
 choices=next.links.filter(b=>!seen.has(b)&&gap(b,start)>.01&&
 !(start.road.ends.includes(next)&&start.road.ends.includes(b)))
 }
 return route
 }
 function movePatrol(){
 const end=approach[approach.length-1]
 const d=Math.min(end.d,4.6+Math.min(23,Math.max(0,end.d-4.6))*Math.max(0,1-arrival/2)**2)
 const i=approach.findIndex(p=>p.d>=d)
 const b=approach[i],a=approach[i-1]||b,t=(d-a.d)/(b.d-a.d||1)
 place(patrol,a.x+(b.x-a.x)*t,a.n+(b.n-a.n)*t,Math.atan2(b.x-a.x,a.n-b.n),1.4)

 }
 const patrol=new T.Group()
 const randomButton=document.createElement('button'),fixedButton=document.createElement('button')
 randomButton.textContent='おまかせ'
 fixedButton.textContent='水道町'
 picker.setAttribute('aria-label','車と出発地点を選ぶ')
 picker.append(document.createElement('br'),randomButton,fixedButton)
 let randomStart,previousStart
 function positionCar(random){
 x=departure.x-departure.ux*setback
 n=departure.n-departure.un*setback
 yaw=departure.a
 randomStart=false
 if(random){
 if(!network)connect()
 for(let i=0;i<500;i++){
 const s=network[Math.floor(Math.random()*network.length)]
 if(s===previousStart||s.len<30||s.r<3)continue
 const offset=s.r*.45
 const X=s.x+s.ux*s.len/2-s.un*offset,N=s.n+s.un*s.len/2+s.ux*offset
 if(nearBuilding(X,N)||contains(rails,X,N)||contains(streams,X,N)||contains(malls,X,N)||contains(paint,X,N))continue
 x=X;n=N;yaw=s.angle
 previousStart=s
 randomStart=true
 break
 }
 }
 randomButton.setAttribute('aria-pressed',String(randomStart))
 fixedButton.setAttribute('aria-pressed',String(!randomStart))
 updateStreet()
 nose=front()
 }
 randomButton.onclick=()=>positionCar(true)
 fixedButton.onclick=()=>positionCar(false)
 function restart(){
 patrol.removeFromParent()
 if(borrowed){
 borrowed=null
 driver.visible=true
 cycleMode(false)
 }
 $('parking').hidden=false
 arrival=0
 positionCar(true)
 v=steer=brake=elapsed=notice=refusedUntil=0
 setHazard(false)
 picker.hidden=false
 start=false
 resetControls()
 boundaryMessage=""
 score=100
 $('score').textContent=score+'点'
 $('result').hidden=true
 document.querySelector('footer').style.display=''
 for(const move of trams)move(0,true)
 updateDistricts(x,n)
 if(loading.isConnected){
 $('percent').textContent='街を読み込み中　100%'
 $('startGame').disabled=false
 finishDistricts(x,n)
 $('startGame').onclick=()=>{
 prepareVoice()
 loading.close()
 loading.remove()
 beginFrames()
 }
 }else beginFrames()
 }
 function beginFrames(){
 last=performance.now()
 requestAnimationFrame(frame)
 }
 $('restart').onclick=restart
 let crash=''
 function arrest(subject='歩行者'){
 crash=subject+'にぶつかりました'
 clearRoute()
 resetControls()
 v=0
 document.querySelector('footer').style.display='none'
 scene.add(patrol)
 $('parking').hidden=true
 setHazard(false)
 approach=patrolRoute()
 movePatrol()
 if(patrol.children.length)return
 const white=0xffffff
 const part=(...args)=>box(...args,patrol)
 part(0,.47,0,1.78,.45,4,black)
 part(0,.82,0,1.78,.28,4,white)
 part(0,1.19,.08,1.55,.49,2.36,0x254058)
 part(0,1.48,.08,1.6,.12,2.4,white)
 part(0,1.65,0,1.16,.21,.32,0xf00016).material.emissive.set(0xee0011)
 part(0,.81,-2,.78,.21,.04,black)
 part(0,.81,-2.03,.13,.13,.03,gold)
 for(const k of [-1,1]){
 part(k*.63,.81,-2,.4,.18,.05,0xfff5bf)
 for(const z of [-1.3,1.3])part(k*.83,.32,z,.2,.64,.64,black)
 }
 }
 function place(obj,x,n,a,r,base=0){
 const ux=-Math.sin(a),un=Math.cos(a)
 const slope=(dx,dn)=>(ground(x+r*dx,n+r*dn)-ground(x-r*dx,n-r*dn))/(2*r)
 obj.position.set(x,ground(x,n)+base,-n)
 obj.rotation.set(Math.atan(slope(ux,un)),a,Math.atan(slope(un,-ux)),'YXZ')
 }
 function hospitalMessage(ux,un){
 if(v<=0)return ''
 for(const site of goal?[jikei]:[fukuda,center,jikei]){
 const dx=site.x-x,dn=site.n-n,d=Math.hypot(dx,dn)
 if(d>150||d<4)continue
 // 入口前の道路へ向かう場合だけ。曲がり道では少し余裕を持たせる。
 if(dx*ux+dn*un>.65*d)return 'まもなく '+site.name
 }
 return ''
 }
 const board=$('board')
 // チャリチャリ公式マップ KMJ。座標は地面の東・北（m）。末尾はポート番号。
 const ports=[
 [-2131.8,-1260.9,1] /* ONE STATION HOTEL KUMAMOTO */,
 [-1518.9,63.1,2] /* ローソン熊本新町三丁目店 */,
 [-2349,-1113,3] /* 上妻八百屋 */,
 [-1815.8,121,5] /* 島崎一丁目公園 */,
 [-155.4,-58.1,6] /* 蓮政寺公園 */,
 [-341.6,439.2,7] /* 千葉城公園 */,
 [-445.4,368.4,8] /* 高橋公園 */,
 [-1282.4,-190.4,9] /* 古城堀端公園 */,
 [-1049.3,354.8,10] /* 二の丸駐車場 */,
 [-1123.4,738.1,11] /* 三の丸第1駐車場① */,
 [-814.1,-40.9,13] /* 熊本市民会館 */,
 [-762.9,-305.3,14] /* 花畑広場 */,
 [-843.1,113.9,15] /* 桜の馬場  城彩苑 */,
 [-1305.6,739.2,16] /* 熊本博物館 */,
 [-749.5,-3.7,17] /* 熊本市国際交流会館 */,
 [-426.3,91.8,18] /* 熊本市役所駐車場 */,
 [47,-429.5,19] /* 熊本市銀座橋際自転車駐車場 */,
 [-512.3,-1001.1,20] /* 本荘駐輪場 */,
 [258.4,287.7,24] /* 熊本市中央公民館 */,
 [-2255.4,-1488.1,25] /* アミュプラザ熊本 */,
 [-898.9,-1164.6,26] /* 九電工熊本支店 */,
 [-2170.9,-1216.3,30] /* JR九州熊本支社 */,
 [104.5,296.8,31] /* 白川公園 */,
 [-1365.2,340.3,32] /* 宮内駐車場 */,
 [-2365.6,-1883.4,33] /* 田崎橋自転車駐車場 */,
 [-647.4,622.6,34] /* KKRホテル熊本 */,
 [-1980.7,96.4,35] /* フラワーマンション城西 */,
 [121.6,161,36] /* パークシティ24h 水道町 */,
 [-1564.8,-981.1,37] /* ANAクラウンプラザホテル熊本ニュースカイ */,
 [-313.4,-746,38] /* QREST熊大病院前 */,
 [-2275.5,-1551.3,40] /* パスート24 熊本駅前コイン */,
 [-847.7,-305.3,41] /* SAKURA MACHI Kumamoto */,
 [-253.4,784.5,42] /* セブン-イレブン 熊本坪井1丁目店 */,
 [-1542.7,243.7,43] /* セブン-イレブン 熊本新町3丁目店 */,
 [-996.1,-402.9,44] /* セブン-イレブン 熊本辛島東店 */,
 [334.2,566.8,45] /* セブン-イレブン 熊本南千反畑町店 */,
 [-12.6,-180.3,47] /* ピュアセラピー水道町 */,
 [399.3,446.8,48] /* ラ・レジェンダ白川公園 */,
 [-1589.9,-595.8,49] /* セブン-イレブン 熊本細工町店 */,
 [-467.8,372.7,50] /* お城前駐車場 */,
 [-1746.4,-22.3,53] /* JRレンタル倉庫新町 */,
 [-1648.1,726,54] /* JRレンタル倉庫段山本町 */,
 [139.1,864.7,55] /* セブン-イレブン 熊本坪井2丁目店 */,
 [-1669.9,456.1,56] /* セブン-イレブン 熊本段山本町店 */,
 [-2379.3,-999.3,57] /* セブン-イレブン 熊本春日4丁目店 */,
 [-306.2,-459.8,60] /* パスート24 熊本中央 */,
 [-2267.4,-1696.6,61] /* 熊本地方合同庁舎A棟 */,
 [-96,720.7,62] /* SDK熊本ビル */,
 [-1387.4,1192.7,63] /* 九電 熊本西 */,
 [-1534.8,833.4,64] /* ALCAZABA */,
 [301.5,-408.9,65] /* ファミリーマート熊本九品寺一丁目店 */,
 [-409,-379.7,66] /* ファミリーマートワシントン通り店 */,
 [-1284.3,126.9,67] /* ファミリーマート熊本古城町店 */,
 [-1597.4,717.3,68] /* ファミリーマート熊本段山本町店 */,
 [-281.2,438.3,69] /* アンドコンフィホテル熊本城ビュー */,
 [2431.9,-1599.7,70] /* 熊本市上下水道局 */,
 [2218,-1714.6,71] /* 熊本市総合体育館 */,
 [2010.2,-1500.8,72] /* ジェーンズ邸前 */,
 [-660.5,-2770.8,73] /* 平成中央公園① */,
 [-804.4,-2783.7,74] /* 平成中央公園② */,
 [-988,-2600.7,75] /* 平成二丁目公園 */,
 [197.7,-1131.2,76] /* 西原公園 */,
 [77.6,-1822.4,77] /* 南熊本公園 */,
 [306.1,-1072.7,78] /* ゆめマート九品寺 */,
 [1225.8,46.3,79] /* ゆめマート大江 */,
 [1551.9,-662,80] /* ゆめマート水前寺駅 */,
 [-1971.3,740.8,81] /* ゆめマート島崎 */,
 [-284.8,-1161.8,82] /* 熊本県信用保証協会 */,
 [-2243,-2325.8,83] /* エニタイムフィットネス熊本二本木店 */,
 [-133.9,-1882,85] /* JR南熊本駅 */,
 [231.2,-1156.7,92] /* ローソン熊本九品寺五丁目店 */,
 [-1380.9,-458.9,93] /* サキサカ病院 */,
 [1636.6,-556.9,94] /* JR水前寺駅南口 */,
 [1140.6,-1019.9,95] /* JR新水前寺駅南 */,
 [1294.7,-857,96] /* JR新水前寺駅 代継公園前 */,
 [457.3,-1422.4,97] /* ラ・レジェンダ九品寺 */,
 [3111.9,-1521.7,98] /* パムズ県庁東駐輪場 */,
 [-2274.3,-2099.9,99] /* ラーメン食堂ろくの家　熊本二本木店 */,
 [1208.5,-975.7,101] /* JR新水前寺駅 駐輪場前 */,
 [1808.7,-909.5,102] /* カーサ水前寺 */,
 [-1595.3,-2808.4,103] /* ローソン熊本十禅寺二丁目店 */,
 [2024.5,-1556.9,106] /* 市立体育館前駐輪場 */,
 [804.9,-917,108] /* お宿 hana kumamoto */,
 [-412.9,29.8,110] /* COCOSA */,
 [-949.3,-1936.6,111] /* Seria熊本琴平店/YESMART熊本店 */,
 [-2206.5,-974,112] /* ルアナカスガ */,
 [215.2,-511.7,113] /* ローソン熊本九品寺一丁目店 */,
 [2167.2,-51.8,114] /* 鶴屋フーディワン 新大江店 */,
 [-402,-285.1,115] /* 熊本立体駐車場 */,
 [354.4,-2326.2,116] /* 八王寺中央公園 */,
 [2592.8,-1449.6,117] /* 熊本県庁 */,
 [-1233.1,-750,118] /* 肥後銀行 紺屋町支店 */,
 [796.1,-1683.7,119] /* ローソン熊本国府三丁目店 */,
 [1068,-1102.9,120] /* 白山2丁目JR沿線 */,
 [-729.5,-404,123] /* ヴィレラ辛島 */,
 [685.6,-579.3,124] /* 熊本中央信用金庫 本店 */,
 [-820.8,-875.4,125] /* ヴァン・ドゥノーブル */,
 [2916.1,-835.8,127] /* 九電 熊本支店 */,
 [-1477.9,-2108.5,128] /* セブン-イレブン 熊本世安町店 */,
 [-888.5,-2308.5,129] /* JR平成駅 */,
 [-2150.5,-5.2,130] /* セブン-イレブン 熊本横手1丁目店 */,
 [1173.2,634.7,133] /* LIXIS大江 */,
 [-1005.4,-1899.7,134] /* 湯らっくす */,
 [-2374.3,-1323.9,136] /* コスギ不動産熊本駅支店 */,
 [-1538.8,-1594.2,138] /* CrossFit KUMAMOTO */,
 [-976,-547.5,141] /* 熊本銀行 中央支店跡地 */,
 [1556.8,-143.5,143] /* セブン-イレブン 熊本学園大前店 */,
 [453.1,870.4,145] /* サクシード藤崎 */,
 [903.1,492.8,146] /* 水道端公園 */,
 [-1461.3,-2380.4,148] /* ユナイテッドトヨタ熊本 本店 */,
 [45.5,-1688.4,149] /* ユナイテッドトヨタ熊本 南熊本店 */,
 [517.9,1039.3,150] /* マルショク子飼店 */,
 [91.3,-524.4,151] /* ファミリーマート熊本労働会館店 */,
 [-211.4,-229,152] /* ファミリーマート熊本中央街店 */,
 [-1696.5,-1377.3,153] /* 九州中央リハビリテーション学院 駐車場 */,
 [-1599,-1373.5,154] /* 九州中央リハビリテーション学院 2号館 */,
 [-155.2,1038,155] /* 坪井一丁目公園 */,
 [-284.7,-1047.5,156] /* ファミリーマート熊本本荘4丁目店 */,
 [1286.7,-1910,157] /* ADC新水前寺イリス */,
 [-2207.6,-3069.8,158] /* ADC熊本駅南 */,
 [1765,-358.5,159] /* 新大江1丁目JR沿線 */,
 [1566.2,-515.6,161] /* 下油田公園 */,
 [1365,142.3,163] /* 熊本学園大学 */,
 [-194.4,-1547.5,166] /* Sanldk Studio */,
 [684.2,-1129.9,167] /* お菓子の香梅 白山店 */,
 [-1549.4,-2320.9,169] /* よやすクリニック */,
 [958.1,-2265.5,170] /* 出水西原公園 */,
 [0,-1906,172] /* ライズ南熊本 */,
 [272.5,-153.1,173] /* RISE KUMAMOTO EXE① */,
 [235.6,-156.1,174] /* RISE KUMAMOTO EXE② */,
 [549.9,962.8,175] /* 東子飼公園 */,
 [2679.3,-1004.2,176] /* 記念公園(水前寺一丁目) */,
 [601.4,371.2,178] /* 清水谷法律会計事務所 */,
 [201,-1426.6,179] /* モナコパレス白山店 */,
 [831.2,524.8,181] /* Court新屋敷 */,
 [1271.7,-145.7,182] /* ラピタ大江 */,
 [-305.3,-1664.7,183] /* 南熊本五丁目 */,
 [175.1,-2087.5,184] /* ローソン熊本八王寺町店 */,
 [2303,369.9,185] /* セブン-イレブン 熊本渡鹿3丁目店 */,
 [-2390.6,-790.5,186] /* シークレットミラーズ */,
 [-965,-118.2,187] /* 熊本桜町バスターミナル */,
 [-1012.4,-152.5,188] /* サクラマチ熊本駐車場 */,
 [1631,-1207.2,190] /* ローソン熊本水前寺公園前店 */,
 [994.9,-589.2,191] /* mon reve九学通り */,
 [1990.2,-663.7,192] /* オーファス水前寺 */,
 [-2175.1,655.4,193] /* リガヤ・グリエラ */,
 [948.8,-686.7,194] /* 肥後銀行 味噌天神支店 */,
 [2197.5,362.8,195] /* 肥後銀行 渡鹿支店 */,
 [631.6,1166.6,196] /* 肥後銀行 子飼橋支店 */,
 [455.2,-168,198] /* 熊本整形外科病院 */,
 [1076.8,-424.4,199] /* 熊本市立図書館/中央区まちづくりセンター大江交流室 */,
 [243.7,-1079.3,200] /* NICEマンション IT九品寺 */,
 [232.5,-909.4,201] /* Niceパーキング九品寺 */,
 [406.8,-988.6,202] /* NICEマンション ST九品寺 */,
 [-854.5,-460.6,203] /* 肥後銀行 本店駐輪場 */,
 [1187.3,277,204] /* 肥後銀行 学園大通支店 */,
 [1493.9,-1183.7,205] /* 肥後銀行 水前寺支店 */,
 [-359.1,885.7,206] /* 夏目漱石内坪井旧居 */,
 [-1708,284.7,207] /* 一新公民館 */,
 [-567.3,571.4,208] /* 熊本県伝統工芸館 */,
 [1102.4,385.7,209] /* ラ・シック大江 */,
 [-2038.1,-1161,211] /* KFGビル */,
 [716.6,79,212] /* 徳富記念館 */,
 [-921.5,-1987.6,214] /* アパマンショップ平成店 */,
 [-93.9,-915.4,215] /* 熊本授産場 */,
 [784.1,465.7,216] /* エリーナ新屋敷 */,
 [-1355.6,-516.3,217] /* クロノス42新町Ⅴ */,
 [-1647.3,-479.5,218] /* クロノス32小沢町 */,
 [-251.9,-1354,221] /* 肥後銀行 南熊本支店 */,
 [-43.1,79.2,222] /* 肥後銀行 水道町支店 */,
 [-259.8,1034.9,223] /* Rio内坪井 */,
 [264.7,750.1,224] /* 表参道吉田病院 */,
 [1172.2,-579.8,226] /* 玉木旅館 */,
 [-199.9,415.5,227] /* ライズオークス通り */,
 [-294.9,-1826.9,228] /* ファミリー三愛 */,
 [2676.9,-1578.5,231] /* 味千拉麺本店 */,
 [2783.6,186.6,234] /* 熊本YMCA東部センター */,
 [439.9,-607.8,243] /* ハピネス九品寺 */,
 [2882.7,-1155.2,244] /* ラ・スゥールエネ */,
 [1036.1,1147.4,251] /* クロノス49熊大西 */,
 [3076,-220.8,262] /* 帯山東公園 */,
 [2820.5,159,263] /* 保田窪本町公園 */,
 [2117.6,1086.9,264] /* 渡鹿六丁目公園 */,
 [567.3,-356.6,266] /* ウェルパルくまもと */,
 [3099.2,-741.7,267] /* 龍蛇平公園 */,
 [2018,-84,268] /* たんぽぽ整体院 */,
 [1771,501.1,272] /* 渡鹿公園 */,
 [1414,747.6,273] /* 大江渡鹿公園 */,
 [1791,1152.5,275] /* 北原(渡鹿五丁目)公園 */,
 [3098.1,1090.5,276] /* 保田窪公園 */,
 [476.1,526.2,280] /* エンクレスト新屋敷 */,
 [712.4,328.3,282] /* ルネサンス新屋敷 */,
 [-602.2,967.8,283] /* レーブ・ドゥ・アッシュ京町 */,
 [-623.4,-2415.7,286] /* 株式会社 SYSKEN */,
 [-502.7,53.8,291] /* SPring熊本花畑町 */,
 [-1498.4,1147.4,292] /* 花園1丁目JR高架下 */,
 [274.4,896.5,293] /* MHR藤崎宮 */,
 [1199.5,-1672.4,295] /* ルアナ国府 */,
 [776.1,88.1,296] /* ガラリト大江店 */,
 [1977,-212.2,297] /* オネスト */,
 [1583.8,818.4,300] /* 江南病院 */,
 [-1345.3,-623.9,302] /* シルバーパレス85 */,
 [2743.4,-1513.5,304] /* グランドゥール水前寺 */,
 [-847.9,965.9,308] /* 京町一丁目公園 */,
 [2806.5,540.3,310] /* 寿パーキング */,
 [3177.9,595.7,311] /* 医療法人社団鶴友会 鶴田病院 メディエイト鶴翔苑 */,
 [1891.8,-1220.5,313] /* 出水神社 */,
 [-300.1,292.2,314] /* ポスパーク熊本オークス通り */,
 [-380.4,219.3,315] /* 日本郵政グループ熊本ビル */,
 [-179.5,181.1,316] /* びぷれす熊日会館 */,
 [-57.4,146.7,317] /* ステラ上通 */,
 [2994.2,-1764.5,319] /* 神水公園 */,
 [2074.3,-566.8,321] /* 肥後銀行 東支店 */,
 [-199.8,-986.8,323] /* メゾンエム */,
 [820.9,-871,330] /* 熊本大学 大江体育館前 */,
 [-201.8,-578.8,331] /* 熊本大学病院 東病棟北側駐輪場 */,
 [7.8,-711.6,332] /* 時計台周り広場東側駐輪場 */,
 [-10.6,-477.3,333] /* 熊本大学病院 臨床医学教育研究センター北側駐輪場 */,
 [67,-1031.5,335] /* 熊本大学 本荘体育館駐輪場 */,
 [481.3,-1447,336] /* 三碩公園 */,
 [-1075.9,-2820.8,338] /* mon reve 平成 */,
 [-1016.9,939.2,341] /* レイメイ藤井 */,
 [2629.9,-1085.8,342] /* 熊本県庁 北側駐輪場 */,
 [2927.2,-384.3,344] /* 帯山パークマンション */,
 [1575.1,-1893,345] /* シャーメゾンカルパ */,
 [-46.7,-1169.5,349] /* レイズマンション */,
 [119.9,-1687.3,350] /* namcoワンダーシティ南熊本店 */,
 [161.7,1189.1,351] /* RASA JYOUGYOUJI */,
 [-74,1135.3,354] /* リブレ in Kumamoto */,
 [-105.6,-937.5,355] /* エフティ大学病院前 */,
 [-1719.4,-576.3,357] /* アレグリア小沢 */,
 [799.7,-1327.9,358] /* 菅原公園 */,
 [3438.8,568.9,360] /* コスギ不動産 東部支店 */,
 [-159.6,-2727.3,361] /* 株式会社セイフティプランナー九州 */,
 [3157.7,-499.3,363] /* セブン-イレブン 熊本上水前寺2丁目店 */,
 [4426.7,-2647.4,364] /* 若葉1丁目 */,
 [3169.4,-1897.2,368] /* サーティワンアイスクリーム 熊本東バイパス店 */,
 [3765.4,-702.1,369] /* ルプレ歯科クリニック */,
 [3792.8,-1090.5,370] /* 錦ヶ丘公園 */,
 [3633.8,-2196.7,371] /* 下村北公園 */,
 [3917.3,-2457.5,372] /* 庄口公園(電車通り) */,
 [3656.6,-2698.7,373] /* 庄口公園(動植物園前) */,
 [4611,481.8,374] /* 日赤熊本 */,
 [3471.7,-2868.7,375] /* 熊本市動植物園(正門) */,
 [2941.6,-2945.2,376] /* 熊本市動植物園(西門) */,
 [2767.6,-2278.1,377] /* 上江津湖 じゃぶじゃぶ池側駐輪場 */,
 [2722,-2469.2,378] /* 上江津湖 東バイパス側駐車場 */,
 [2359.3,-2421.7,379] /* 上江津湖 宮本ボートハウス横駐輪場 */,
 [4343.9,-2616.5,381] /* 肥後銀行 健軍支店 */,
 [3110.7,-1954.6,382] /* 肥後銀行 神水支店 */,
 [4243.6,-33.1,386] /* 肥後銀行 三郎支店 */,
 [-1587.7,-163.4,388] /* クロノス51新町Ⅳ */,
 [4074.3,-1186.7,391] /* 的場ビル */,
 [3945.4,-2390.4,393] /* クロノス庄口公園 */,
 [-1594.7,-2900.9,394] /* パワーモールサザンスター 十禅寺町バス停前 */,
 [2942.5,-2301.4,395] /* クロノス35神水本町 */,
 [127.1,-2109.6,397] /* 熊本ダイハツ浜線店 */,
 [-375.3,569.9,398] /* 熊本市教育センター */,
 [2655.3,206.2,399] /* 帯西むらさき公園 */,
 [3817.8,550.9,400] /* 帯山さくら公園 */,
 [1019.1,604.3,402] /* 熊本新屋敷郵便局 */,
 [2724.5,1135.4,403] /* 熊本東海学園前郵便局 */,
 [166.2,528.7,404] /* 熊本南千反畑郵便局 */,
 [-1303.6,-280.5,405] /* 熊本中央郵便局 */,
 [-2239.5,-2827.2,406] /* 焼鳥だるま */,
 [2222.9,-1027.6,407] /* 松屋別館 */,
 [-1226.2,-1286.7,408] /* LaLaLa本山 */,
 [-1112.8,-1574.9,410] /* 九州工科自動車専門学校 */,
 [-1640,418,412] /* 日栄平井株式会社 */,
 [3484.4,-442.1,414] /* 帯山三丁目公園 */,
 [4445,-2063.9,415] /* 田上ビル① */,
 [4421.3,-2058.3,416] /* 田上ビル② */,
 [-2247.4,-50.9,417] /* ADC新町Lucus */,
 [-1626.6,208.3,419] /* 熊本整骨院 */,
 [-90.8,-2099.9,420] /* ロザリアン八王寺West */,
 [-1338.3,-2918.8,421] /* パレステージ平成 */,
 [3723.6,-2353.6,422] /* 森本商店 */,
 [4670.4,407.2,423] /* モンパレ県立大前 */,
 [-2239.5,819,424] /* クレストビルシマサキ */,
 [2606.6,-611.1,425] /* 競輪場前バス停 */,
 [2457.1,-640.6,426] /* 競輪場ファンバス専用駐車場 */,
 [2635,-475.8,427] /* 競輪選手宿舎 */,
 [-1262.5,-1276.7,428] /* 村田外科・胃腸科・ひふ科医院 */,
 [1193.7,-921.8,429] /* できた矯正歯科 */,
 [4305.4,-2935.9,431] /* 泉ヶ丘公園 */,
 [3573.9,-1789.7,432] /* 壱町畑公園 */,
 [3782,-1546,433] /* 熊本市東区役所東部まちづくりセンター */,
 [4787.2,-425.4,434] /* 健軍山際公園 */,
 [3417.5,-773.2,436] /* 京塚本町公園 */,
 [-355.4,1096.6,438] /* 内坪井公園 */,
 [2209.6,-615.9,439] /* マスターズカフェ水前寺店 */,
 [3710.2,-204.9,440] /* 大英産業（株）熊本店 */,
 [3762,-1428,442] /* 熊本東郵便局 */,
 [-1927.3,1085,443] /* ジャルダンフルーリ */,
 [3020.4,-859.5,445] /* ミットハウスティア */,
 [-1214.1,-480.3,447] /* アルファコンフォート熊本 */,
 [4930.9,-1728.8,448] /* サンロードシティ熊本① */,
 [1341.8,-275.5,450] /* ハローワーク熊本① */,
 [1350.8,-337.5,451] /* ハローワーク熊本② */,
 [4541.1,-1633.4,452] /* 東町北住宅 */,
 [1373.3,367.5,453] /* 学苑住宅 */,
 [903.9,-1.9,454] /* 白川住宅 */,
 [253.6,664.2,455] /* 丁子屋パーキング */,
 [1967.4,417.3,456] /* 渡鹿住宅 */,
 [2308.8,-2397.8,459] /* TATOMIYA江津湖店 */,
 [-2340,-2942.3,460] /* 三軌建設株式会社 熊本支店 */,
 [4830.8,537.7,461] /* 熊本県立大学 北駐輪場 */,
 [4888.8,295.3,462] /* 熊本県立大学 南駐輪場 */,
 [621.8,-529,463] /* HONEST 九品寺 */,
 [4646,939,464] /* シュロアモール長嶺 セリア前 */,
 [2725.3,919.7,465] /* ゴールデン東海 */,
 [4420.6,-3292,468] /* 南町公園 */,
 [4646.9,-2217,469] /* 健軍東町公園 */,
 [1658,-822,472] /* ラ・シック水前寺 */,
 [1204.6,-2095.2,473] /* 出水五丁目公園 */,
 [1760.9,-1064.2,474] /* 水前寺共済会館グレーシア */,
 [-1717.1,-432.6,475] /* 熊本泌尿器科病院 駐輪場 */,
 [4390.7,-1532.5,476] /* 陸上自衛隊 健軍駐屯地 */,
 [-410.4,-1695.2,479] /* Dress Salon ANGELINA */,
 [4719.8,243.9,480] /* S-FORT熊本県立大学前 */,
 [-2108.7,-1733.5,481] /* 熊本朝日放送(KAB) */,
 [1718.6,780.7,482] /* ピュア5 */,
 [2306.9,-898.5,484] /* シルバーピア水前寺 */,
 [-1641.3,-3023.1,489] /* 株式会社スズキ自販熊本 */,
 [-1647.2,-3081.9,490] /* 熊本三菱自動車販売株式会社 */,
 [-868.2,-2932.5,497] /* 平成歯科クリニック */,
 [-512.6,-3303,498] /* 株式会社シアーズホーム */,
 [-62.7,-3164.6,499] /* 株式会社ラディカ */,
 [1163.7,-3350.1,502] /* ゆめタウンはません 西入口B */,
 [1189,-3321.6,503] /* ゆめタウンはません 西入口A */,
 [432.1,903.2,509] /* LUZ熊本大学西 */,
 [-1972.8,1162.3,510] /* ライズ島崎Ⅱ */,
 [2928.1,-2042.4,512] /* ローソン熊本神水一丁目店 */,
 [3172.2,-303.1,522] /* すまいる歯科クリニック */,
 [478.3,129.6,523] /* ハイリッヒ新屋敷 */,
 [3589.2,-845.9,524] /* 株式会社南建設 */,
 [2674.3,955.5,525] /* 東海学園駅前駐車場 */,
 [-1781.8,-2470.6,533] /* リバーサイド十禅寺 */,
 [1705.6,-2692.5,534] /* 北長溝公園 */,
 [1035.8,-254.7,536] /* 北川ビル */,
 [3901.6,-1023.4,537] /* ガーデンコーポ尾ノ上 */,
 [432.5,-2740.5,538] /* まるみつ浜線店 */,
 [-109.7,-1094.6,540] /* Regina本荘 */,
 [-401,-510.8,541] /* Regina下通 */,
 [3939.6,-649.5,543] /* ローソン熊本尾ノ上三丁目店 */,
 [-1297.2,-740.7,545] /* 天然温泉スーパーホテル熊本商工会議所前 */,
 [259.6,1194.9,546] /* 浄行寺パーキング 月極駐車場 */,
 [-1115,-3329.7,547] /* ファミリーマート熊本平成けやき通り店 */,
 [484.8,-1267,549] /* 白山地域コミュニティセンター */,
 [984.9,-736.7,550] /* LIBTH味噌天神 */,
 [3007.3,-1580.7,551] /* 熊本銀行 本店営業部 */,
 [-1128.6,-2523.1,552] /* サンビレッジ平成 */,
 [3316.3,528.2,555] /* 熊本銀行 保田窪出張所 */,
 [1236.4,-1701.6,574] /* ファミリーマート 熊本国府4丁目店 */,
 [-978.3,-3074,591] /* 江越二丁目公園 */,
 [1419,-801.9,600] /* スマイルホテル熊本水前寺 */,
 [2417.7,341.3,601] /* ファインプレイス */,
 [-1768.4,-412.2,602] /* ライズ熊本駅north */,
 [330.7,-1832.5,603] /* フェニックスハイツ八王寺 */,
 [-1442.5,-1266.4,604] /* グランパレス本山 */,
 [4651.9,-3039.3,608] /* 若葉3丁目駐車場 */,
 [4765.7,-12.2,609] /* ｂ_COFFEE/Blaze */,
 [238.6,-3042.1,610] /* エルソシオ */,
 [1867,-2570.3,611] /* 肥後銀行 江津団地支店 */,
 [-1993.9,295.3,616] /* 中川電設株式会社 */,
 [-1040.1,-779.1,621] /* 河原町ビルディング */,
 [1887,1030.2,623] /* シャルム熊本No.1 */,
 [3074.1,-2150.3,627] /* レイクサイドテラス */,
 [1292.1,-47.4,628] /* 熊本パール総合歯科・矯正歯科・こども歯科クリニック中央院 */,
 [1962.6,-236.8,630] /* カラオケステージエッフェル水前寺店 */,
 [-1011,-2111.5,631] /* URBANIST本山 */,
 [2016.1,-3107.2,632] /* えず調剤薬局 */,
 [653.5,-2607.2,633] /* 長溝公園 */,
 [757.7,-2897.6,634] /* 西田北公園 */,
 [-1105.3,-391.8,638] /* 熊本中央ともこ歯科 */,
 [-1029.2,-739.3,640] /* 古川町ビルディング */,
 [785,-97,642] /* 株式会社みらいねっと */,
 [1166.6,-828.4,643] /* KeePer LABO 熊本白山店 */,
 [-2237.1,-2961.3,644] /* アートスペース蓮台寺 */,
 [26.5,157.1,645] /* 水道町213ビル */,
 [1635.2,415.8,648] /* HAIR BEAUTY 貴公子 */,
 [-2323.3,903.8,649] /* 肥後銀行 島崎支店 */,
 [-835.5,-993.6,651] /* Paradiso本荘 */,
 [-1950.2,-1687.3,654] /* 吉田屋海苔 */,
 [1292.7,289.9,655] /* スポーツクラブ＆サウナスパ ルネサンス 熊本学園大通24 */,
 [3047,643.3,660] /* 保田窪本町月極駐車場 */,
 [2373.2,1.6,661] /* ベルザ・ユニバーシティ */,
 [4041.1,-2865.8,662] /* オーファス健軍 */,
 [2408.6,-284.4,663] /* グランテラス水前寺 */,
 [3893.3,-782.8,664] /* グータリアン前 */,
 [-1682.1,-3168.8,665] /* 熊本ダイハツ 本店 */,
 [753.9,-1109.2,671] /* 成尾整形外科病院 */,
 [2289.2,581.7,673] /* ハッピーマンション渡鹿 */,
 [195.8,-538,674] /* ル・グラン九品寺 */,
 [-1650.8,-907.7,675] /* ソルーナ熊本駅東 */,
 [3411.7,-3198.3,679] /* 熊本市動植物園 南門 */,
 [645.9,154.2,682] /* 新屋敷津田歯科こども歯科 */,
 [1348.6,-2397.4,684] /* 若宮神社 */,
 [1842.4,-2474.1,686] /* ローソン熊本出水ふれあい通り店 */,
 [-1657.7,-983.7,689] /* リバーサイド川端 */,
 [971.6,-1111.5,690] /* 熊本高等理容学校① */,
 [942.5,-1092.4,691] /* 熊本高等理容学校② */,
 [-995.7,-1256.7,695] /* OAK迎町 */,
 [3410,-1607,696] /* うめちゃんち */,
 [540.7,-2320.1,699] /* 亀継公園 */,
 [3985,-871.1,702] /* サンフラワーコーポ尾ノ上 */,
 [347.6,-1895.3,704] /* ホワイトステージ八王寺 */,
 [-380.4,75.3,708] /* ローソン熊本手取本町店 */,
 [-197,-1715.1,711] /* ドノーレ南熊本 */,
 [-1530.4,-1994.5,716] /* 世安２丁目新世安橋 */,
 [3158.4,-1602.4,717] /* 北野ビル */,
 [3505.9,-1443.7,718] /* コスモピア熊本 */,
 [3214.4,842,719] /* Win Good Days */,
 [134.4,-463.8,726] /* ソフィア九品寺 */,
 [480.1,-1689.3,727] /* マックスバリュ国府店 */,
 [3175.9,-1509.4,730] /* マックスバリュ神水店 */,
 [4742.1,-1847.5,732] /* 東町宿舎 */,
 [429.4,-2947.9,734] /* FILL */,
 [278.1,1088.5,738] /* primo partire */,
 [3525.6,-1831.5,739] /* 株式会社A.D.C. */,
 [2921.4,-1001.5,740] /* 株式会社MR不動産 */,
 [4660.1,-1685.4,743] /* 熊本市民病院 */,
 [-1273.7,-1767.5,746] /* ESTASIA世安SECOND */,
 [-2117,-1742.2,747] /* ESTASIA熊本駅前 */,
 [-792.3,-1111.6,748] /* olive本荘 */,
 [1603.5,-2968.8,751] /* 諏訪神社 */,
 [-1740.1,-2734.1,756] /* マナーハウス十禅寺 */,
 [-2230.9,20.2,758] /* ローソン熊本横手四丁目店 */,
 [4523.6,37.1,759] /* ローソン熊本健軍町店 */,
 [2534.5,330.3,763] /* ローソン熊本保田窪店 */,
 [2049.1,-3261.5,774] /* 江津四丁目公園 */,
 [-1468.3,-158.7,775] /* 熊本市健康センター新町分室 */,
 [2924.3,-548.4,777] /* ビルド・ケア1 */,
 [4571.5,-2990.5,778] /* 熊本市健軍文化ホール */
 ]
 const red=0xe51b32,bike=new T.Group()
 for(const z of [-.56,.56]){
 const tire=new T.Mesh(new T.TorusGeometry(.305,.035,8,24),new T.MeshLambertMaterial({color:black}))
 tire.rotation.y=Math.PI/2
 tire.position.set(0,.34,z)
 bike.add(tire)
 for(let i=0;i<6;i++)box(0,.34,z,.012,.6,.012,0xbcc3c7,bike).rotation.x=i*Math.PI/6
 box(0,.6,z,.06,.64,.06,red,bike).rotation.x=-z*.55
 box(0,.69,z,.09,.055,.42,red,bike)
 }
 box(0,.39,0,.08,.08,1.14,red,bike)
 box(0,.64,.23,.075,.072,.76,red,bike).rotation.x=-.42
 box(0,.62,.1,.06,.55,.06,red,bike)
 box(0,.9,.1,.23,.08,.28,black,bike)
 box(0,1,-.43,.05,.29,.05,black,bike)
 box(0,1.11,-.43,.59,.045,.05,black,bike)
 box(0,.93,-.66,.39,.22,.32,red,bike)
 box(0,.72,.56,.32,.045,.4,red,bike)
 box(0,.69,.78,.13,.06,.04,0xffeeee,bike)
 bike.visible=false
 scene.add(bike)
 const dock=new T.Group(),displayBike=bike.clone()
 displayBike.visible=true
 displayBike.position.y=.08
 dock.add(displayBike)
 box(0,.04,0,.94,.08,2,red,dock)
 box(.41,.81,-.88,.08,1.6,.08,red,dock)
 box(.41,1.6,-.88,.65,.44,.12,red,dock)
 for(const k of [-1,1])box(.41+k*.13,1.6,-.88,.18,.16,.13,0xffffff,dock)
 const racks=[]
 let borrowed=null
 const nearPort=(X,N)=>ports.find(([e,b])=>(X-e)**2+(N-b)**2<=3.5**2)
 // 近所の台だけ描き、同じ模型を使い回す。
 function showPorts(X,N){
 let count=0
 for(const p of ports){
 const [e,b]=p
 if((X-e)**2+(N-b)**2>10000)continue
 if(!racks[count]){
 racks.push(dock.clone())
 scene.add(racks[count])
 }
 const rack=racks[count++]
 rack.visible=true
 rack.children[0].visible=p!==borrowed?.port
 place(rack,e,b,.8,.8)
 }
 for(;count<racks.length;count++)racks[count].visible=false
 }
 const carLabel=drive.getAttribute('aria-label')
 function cycleMode(active){
 document.body.classList.toggle('cycling',active)
 bike.visible=active
 walker.visible=walking||active
 $('gas').textContent=active?'▲ こぐ':'▲ アクセル'
 drive.setAttribute('aria-label',active?'上でこぐ、下で止まる':carLabel)
 board.textContent=active?'返す':walking?'乗る':'降りる'
 document.body.classList.toggle('walking',walking)
 $('closeMap').textContent=walking?'歩行に戻る':'運転に戻る'
 stick.setAttribute('aria-label',walking?'歩く向きと速さ':'左右に動かしてハンドル操作')
 }
 function changeBike(port){
 resetControls()
 boundaryMessage=""
 steer=brake=v=lift=0
 if(walking){
 borrowed={x,n,yaw,hazard,port}
 walking=false
 x=wx;n=wn;yaw=heading
 setHazard(false)
 }else{
 wx=x;wn=n;heading=basis=yaw
 x=borrowed.x;n=borrowed.n;yaw=borrowed.yaw
 // 台の直前で降りても、カメラと体の間に自転車が入らない位置を選ぶ。
 for(const angle of [heading,heading+1.57,heading-1.57,heading+Math.PI]){
 const X=port[0]+2.2*Math.sin(angle),N=port[1]-2.2*Math.cos(angle)
 if(Math.hypot(X-wx,N-wn)<=3&&canWalk(X,N)&&!nearBuilding(X+2*Math.sin(angle),N-2*Math.cos(angle),.3)){
 wx=X;wn=N;heading=basis=angle
 break
 }
 }
 const lights=borrowed.hazard
 borrowed=null
 walking=true
 setHazard(lights)
 silence()
 }
 nose=front()
 cycleMode(!!borrowed)
 }

 function canExit(){
 if(v!==0||patrol.parent)return false
 return bays.some(([e,b,a])=>{
 const right=(x-e)*Math.cos(a)+(n-b)*Math.sin(a)
 const ahead=(b-n)*Math.cos(a)+(x-e)*Math.sin(a)
 return Math.abs(right)<=halfW&&Math.abs(ahead)<=halfD
 })
 }
 let lift=0
 function walkSurface(X,N){
 let best=Infinity,height=0
 const base=ground(X,N)
 for(const s of stairs){
 const t=T.MathUtils.clamp((X-s.x)*s.ux+(N-s.n)*s.un,0,s.len)
 const d=Math.hypot(X-s.x-t*s.ux,N-s.n-t*s.un)
 const h=s.h+(s.H-s.h)*t/s.len-base
 if(d<s.r-.15&&d<best&&Math.abs(h-lift)<.38){height=h;best=d}
 }
 return height
 }
 function canWalk(X,N){
 const h=walkSurface(X,N)
 if(Math.abs(h-lift)>.38)return false
 if(h>.38)return true
 const dx=X-x,dn=N-n
 return X>=west&&X<=east&&N>=south&&N<=north&&
 (Math.abs(dx*Math.cos(yaw)+dn*Math.sin(yaw))>1.15||
 Math.abs(dn*Math.cos(yaw)-dx*Math.sin(yaw))>2)&&
 !nearBuilding(X,N,.36)&&!streams.some(s=>distanceSquared(s,X,N)<(s.r+.36)**2)
 }
 // 地上の歩行判定を使い、押した点から半径・円周とも約1m刻みで探す。
 function warpTo(X,N){
 const oldLift=lift
 lift=0
 for(let r=0;r<=Math.hypot(east-west,north-south);r++){
 const count=Math.max(1,Math.ceil(2*Math.PI*r))
 for(let i=0;i<count;i++){
 const a=i*2*Math.PI/count,e=X+r*Math.cos(a),b=N+r*Math.sin(a)
 if(!canWalk(e,b))continue
 wx=e
 wn=b
 lift=walkSurface(e,b)
 radarTime=-Infinity
 streetMap.close()
 return
 }
 }
 lift=oldLift
 }
 const nearby=()=>lift<.38&&Math.hypot(wx-x,wn-n)<=3.4
 board.onclick=()=>{
 if(borrowed){
 const port=nearPort(x,n)
 if(!v&&!patrol.parent&&port)changeBike(port)
 return
 }
 if(walking&&!nearby()&&lift<.38){
 const port=nearPort(wx,wn)
 if(port)changeBike(port)
 return
 }
 if(walking?!nearby():!canExit())return
 resetControls()
 steer=0
 parkingMove=parked=null
 walking=!walking
 if(walking){
 wx=x+1.6*Math.cos(yaw)
 wn=n+1.6*Math.sin(yaw)
 lift=0
 heading=basis=yaw
 silence()
 }
 driver.visible=!walking
 cycleMode(false)
 updateParking()
 }
 function walk(dt){
 // 倒し始めの視点を基準にする。カメラが回っても進路がぶれない。
 const dx=walkX||Number(pressed('r'))-Number(pressed('l'))
 const dn=walkY||Number(pressed('a'))-Number(pressed('b'))
 const strength=Math.hypot(dx,dn),oldX=wx,oldN=wn
 if(strength>.1){
 const target=basis-Math.atan2(dx,dn)
 const delta=target-heading
 heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-12*dt))
 const step=dt*2.4*Math.min(1,strength)
 const X=wx-step*Math.sin(target),N=wn+step*Math.cos(target)
 if(canWalk(X,wn)){wx=X;lift=walkSurface(wx,wn)}
 if(canWalk(wx,N)){wn=N;lift=walkSurface(wx,wn)}
 }
 if(stride&&dt>0){
 const speed=Math.hypot(wx-oldX,wn-oldN)/dt
 stride.timeScale=speed/1.6
 stride.weight=T.MathUtils.damp(stride.weight,speed>.01?1:0,16,dt)
 breath.weight=1-stride.weight
 mixer.update(dt)
 }
 const bob=!stride&&(wx!==oldX||wn!==oldN) ? .035*Math.sin(elapsed*10):0
 place(walker,wx,wn,heading,.35,lift+.07+bob)
 const ux=-Math.sin(heading),un=Math.cos(heading)
 let back=cam.aspect>1?3.3:3.7
 for(let d=.25;d<back;d+=.2){
 if(nearBuilding(wx-ux*d,wn-un*d,.2)){back=d-.1;break}
 }
 walker.visible=back>.8
 const eye=ground(wx,wn)+lift+1.65
 cam.position.set(wx-ux*back,eye,-wn+un*back)
 cam.lookAt(wx+ux*3,eye-.85,-wn-un*3)
 cam.fov=58
 cam.updateProjectionMatrix()
 const rent=!nearby()&&lift<.38&&nearPort(wx,wn)
 board.hidden=!nearby()&&!rent
 board.textContent=rent?'自転車':'乗る'
 $('msg').textContent=''
 $('title').textContent='歩行中'
 }
 const radar=document.createElement('canvas')
 radar.width=radar.height=320
 radar.style.cssText='inset:14px auto auto 14px;width:160px;height:160px;border-radius:50%;border:3px solid white;z-index:1;cursor:pointer;box-shadow:0 3px 12px #0005'
 radar.setAttribute('aria-label','現在地（進む方向が上）')
 const desktop=matchMedia('(min-width:760px) and (pointer:fine), (min-width:760px) and (pointer:none)')
 function showRadar(){radar.hidden=!desktop.matches||navigator.userAgentData?.mobile===true}
 desktop.addEventListener('change',showRadar)
 showRadar()
 radar.onclick=()=>openMap.click()
 document.body.append(radar)
 let radarTime=-Infinity
 function drawRadar(now){
 if(radar.hidden||now-radarTime<100)return
 radarTime=now
 const ctx=radar.getContext('2d'),X=walking?wx:x,N=walking?wn:n
 ctx.setTransform(1,0,0,1,160,160)
 ctx.fillStyle='#102039'
 ctx.fillRect(-160,-160,320,320)
 ctx.save()
 ctx.rotate(walking?heading:yaw)
 for(const list of [streams,nearbySegments(streetCells,{x:X,n:N,ux:0,un:0,len:0},170)]){
 for(const s of list){
 if(distanceSquared(s,X,N)>(160+s.r)**2)continue
 ctx.strokeStyle=list===streams?'#2676ae':s.r>=4?'#ecf9fa':'#819daa'
 ctx.lineWidth=2*s.r
 ctx.beginPath()
 ctx.moveTo(s.x-X,N-s.n)
 ctx.lineTo(s.x+s.ux*s.len-X,N-s.n-s.un*s.len)
 ctx.stroke()
 }
 }
 ctx.fillStyle='#ff3646'
 for(const [e,b] of ports)if(Math.abs(e-X)<160&&Math.abs(b-N)<160)ctx.fillRect(e-X-5,N-b-5,10,10)
 ctx.restore()
 ctx.strokeStyle='#97f7cb88'
 for(const r of [60,120]){
 ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.lineWidth=2;ctx.stroke()
 }
 ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(12,12);ctx.lineTo(0,7);ctx.lineTo(-12,12);ctx.closePath()
 ctx.fillStyle='#ff573c';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke()
 }
 function frame(now){
 updateDistricts(walking?wx:x,walking?wn:n)
 showPorts(walking?wx:x,walking?wn:n)
 drawRadar(now)
 const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now
 if(streetMap.open||pauseScreen.open){requestAnimationFrame(frame);return}
 if(patrol.parent){
 arrival+=dt
 movePatrol()
 if(arrival>=2.4){
 $('points').textContent=score+'点'
 $('msg').textContent=''
 $('result').hidden=false
 }else requestAnimationFrame(frame)
 renderer.render(scene,cam)
 return
 }
 requestAnimationFrame(frame)
 if(walking){
 for(const move of trams)move(dt)
 walk(dt)
 updateSignals(dt,nose)
 updatePeople()
 updateParking()
 renderer.render(scene,cam)
 return
 }
 if(hazard&&power<0&&(pulling||pressed('b')))setHazard(false)
 if(hazard&&power>0)leaveShoulder()
 if(!start&&power>0)start=now
 picker.hidden=!!start||hazard||!!parkingMove||!!goal||!!patrol.parent
 for(const move of trams)move(start||parkingMove?dt:0)

 const off=!contains(roads,x,n)&&!contains(rails,x,n)
 const previous=nose
 const automatic=!!parkingMove
 if(automatic){
 updateSignals(dt,previous)
 updatePeople()
 autoDrive(dt)
 if(hazard&&canExit())parkingMove=null
 }else{
 // 速度は m/s。ブレーキは約0.4秒かけて効きを強める。
 brake=power<0?Math.min(-power,brake+dt/.4):0
 const target=turn??(pressed('r')-pressed('l'))
 steer+=(target-steer)*(1-Math.exp(-10*dt))
 const amount=Math.abs(steer)
 // 指を離して残ったブレーキだけではバックに入れない。
 reverseHold=v===0&&power<0&&(pulling||pressed('b'))?reverseHold+dt:0
 if(borrowed){
 const accel=brake?-4*brake:power>0?1.8*power:-.65
 v=T.MathUtils.clamp(v+dt*accel,0,20/3.6)
 }else if(v<0||reverseHold>=.4){
 if(!start)start=now
 const accel=power<0?1.6*power:.45+3.5*power
 v=T.MathUtils.clamp(v+dt*accel,-10/3.6,0)
 }else{
 const coast=.45+.025*v
 const acceleration=brake?-(coast+3.5*brake):power>0?power*(2.75-.12*v):-coast
 // 深く切るほどアクセルを緩め、全切りでは約15 km/hへ近づける。
 const limit=referenceSpeed-(referenceSpeed-4.2)*amount
 const accel=amount<.001?acceleration:Math.min(acceleration,Math.max(-2.5*amount,(limit-v)*1.5))
 v=off&&v>5&&!brake?Math.max(5,v-15*dt)
   :T.MathUtils.clamp(v+dt*accel,0,off&&!brake?5:topSpeed)
 }
 // 走行距離に応じて向きを変え、高速では旋回半径を広げる。
 if(signal&&(signalYaw-yaw)*signal>.7&&Math.abs(target)<.05)indicate(0)
 const radius=borrowed?1.3+.06*v*v:3.65+.065*v*v
 const delta=-(borrowed||v<0?steer:assist(target,radius,v*dt))*v*dt/radius
 const ux=-Math.sin(yaw+delta/2),un=Math.cos(yaw+delta/2)
 const nextX=x+ux*v*dt,nextN=n+un*v*dt
 const X=T.MathUtils.clamp(nextX,west,east)
 const N=T.MathUtils.clamp(nextN,south,north)
 const blocked=contains(malls,X,N)&&!contains(roads,X,N)
 const edge=X!==nextX||N!==nextN
 if(!blocked){x=X;n=N;if(!edge)yaw+=delta}
 if(v!==0)boundaryMessage=blocked?"歩行者専用":edge?"街の端です":""
 if(blocked||edge){
 v=0
 }
 }
 const ux=-Math.sin(yaw),un=Math.cos(yaw)
 updateStreet()
 nose=front()
 if(!automatic){
 updateSignals(dt,previous)
 updatePeople()
 }
 if(!patrol.parent&&tramBodies.some(touchesTram))arrest('市電')
 board.hidden=borrowed?!!v||!nearPort(x,n):!canExit()
 if(borrowed){
 place(bike,x,n,yaw,.7)
 place(walker,x+.1*Math.sin(yaw),n-.1*Math.cos(yaw),yaw,.5,.31)
 if(stride){
 stride.weight=Math.min(1,v)
 stride.timeScale=v*.32
 breath.weight=1-stride.weight
 mixer.update(dt)
 }
 }else place(car,x,n,yaw,1.4)
 updateParking()
 lamps.forEach(l=>l.material.emissive.set(power<0?0xff3030:0x990000))
 // 速度に合わせて視野を広げ、路面と沿道の物が手前を流れるよう車に少し寄る。
 const pace=Math.min(1,Math.abs(v)/referenceSpeed),wide=cam.aspect>1
 const back=borrowed?4.3:(wide?8:9.5)-pace*.85

 // 視線は勾配の一部だけを追い、上りと下りの違いを残す。
 const eye=(d)=>T.MathUtils.lerp((borrowed?bike:car).position.y,ground(x+ux*d,n+un*d),.32)
 cam.position.set(x-ux*back,eye(-back)+(borrowed?2.45:wide?3.55:4.15)-pace*.35,-n+un*back)
 if(borrowed){
 cam.position.x+=1.2*un
 cam.position.z+=1.2*ux
 cam.lookAt(x+ux*1.5,eye(1.5)+.7,-n-un*1.5)
 }
 else cam.lookAt(x+ux*8,eye(8)+(wide?.27:.6),-n-un*8)
 cam.fov=(wide?51:61)+pace*8;cam.updateProjectionMatrix()

 if(!patrol.parent)guide()
 $('speed').textContent=Math.round(Math.abs(v)*3.6)
 $('msg').textContent=patrol.parent?crash:v<0?'バック中':elapsed<notice?'赤信号 −10':borrowed?(nearPort(x,n)&&v?'止まって返却':boundaryMessage):elapsed<refusedUntil?'ここでは回れない':parkingMove?.uturn?'自動でUターン中':parkingMove?.returning?'自動走行中　車線に戻っています':parkingMove?'自動走行中　左の路肩を探しています':hazard&&v===0?'停車中　地図を開けます':hazard?'完全に止まると地図を開けます':!start?(!randomStart&&departure.phase===2?'赤信号　青になったら出発':'右スティックを上に倒して出発'):boundaryMessage||(off&&v>0?'路肩で減速中':arrived||goal&&goal.label!==jikei.name?'':hospitalMessage(ux,un))
 renderer.render(scene,cam)
 }
 await progress(95)
 restart()
}
