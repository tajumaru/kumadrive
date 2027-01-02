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
 let mobile
 function resize(){
 mobile=Math.min(innerWidth,innerHeight)<=600
 renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.45:1.6))
 renderer.setSize(innerWidth,innerHeight)
 cam.aspect=innerWidth/innerHeight
 cam.updateProjectionMatrix()
 }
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
 const approaches=data.bridges.map(b=>b.approach).filter(Boolean)
 const banks=new Set()
 // 中心線上の高さを補間し、道の両脇で元の地面に戻す。白川とは高い方を採用。
 for(const {rise:line} of approaches)for(let k=1;k<line.length;k++){
 const [x,n,h]=line[k-1],[X,N,H]=line[k],dx=X-x,dn=N-n
 for(let i=Math.floor((Math.min(x,X)-24)/10);i<=(Math.max(x,X)+24)/10;i++)
 for(let j=Math.floor((Math.min(n,N)-24)/10);j<=(Math.max(n,N)+24)/10;j++){
 const u=i*10-x,v=j*10-n,t=T.MathUtils.clamp((u*dx+v*dn)/(dx*dx+dn*dn),0,1)
 const d=Math.hypot(u-t*dx,v-t*dn)
 if(d>=24)continue
 const height=(h+t*(H-h))*(1-T.MathUtils.smoothstep(d,7,24)),key=gridKey(i,j)
 if(height<=(rises.get(key)||0))continue
 rises.set(key,height)
 for(const a of [i-1,i])for(const b of [j-1,j]){
 bridgeCells.add(gridKey(Math.floor(a/6),Math.floor(b/6)))
 banks.add(gridKey(a,b))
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
