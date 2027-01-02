
 const mapLandmarks=(data.landmarks||[]).filter(p=>p[2]!=='市立体育館前（県庁通）')
 const mapView=$('mapCanvas'),fingers=new Map()
 let zoom=1,mapX,mapN,mapScale,tap,warping=false
 function mapMode(warp,recenter=false){
 warping=walking&&warp
 $('warp').hidden=!walking
 $('warp').textContent=warping?'目的地選択に戻る':'徒歩ワープ'
 $('warpHint').hidden=!warping
 $('navigation').hidden=warping
 if(recenter){
 mapX=walking?wx:x
 mapN=walking?wn:n
 const w=mapView.clientWidth,h=mapView.clientHeight
 zoom=T.MathUtils.clamp(Math.min(w,h)/320/fitScale(w,h),1,64)
 }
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
 function fitScale(w,h){
 return Math.min((w-28)/(east-west),(h-28)/(north-south))
 }
 function drawMap(){
 const canvas=$('mapCanvas'),w=canvas.clientWidth,h=canvas.clientHeight
 const ratio=Math.min(devicePixelRatio,2)
 canvas.width=w*ratio
 canvas.height=h*ratio
 const ctx=canvas.getContext('2d')
 ctx.scale(ratio,ratio)
 const scale=mapScale=zoom*fitScale(w,h)
 function centerAxis(value,min,max){
 const margin=zoom===1?(max-min)/2:0
 return T.MathUtils.clamp(value??(min+max)/2,min+margin,max-margin)
 }
 mapX=centerAxis(mapX,west,east)
 mapN=centerAxis(mapN,south,north)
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
 for(const [e,b] of parkingPlaces){
 ctx.strokeText('P',X(e),Y(b))
 ctx.fillText('P',X(e),Y(b))
 }
 ctx.fillStyle='#df182d'
 if(Math.min(w,h)/scale<=500)for(const [e,b] of ports)ctx.fillRect(X(e)-2,Y(b)-2,4,4)
 if(walking||borrowed){
 const {x,n}=borrowed||{x:car.position.x,n:-car.position.z}
 ctx.fillStyle='#0754ad'
 ctx.strokeText('車',X(x),Y(n)-13)
 ctx.fillText('車',X(x),Y(n)-13)
 ctx.fillRect(X(x)-3,Y(n)-3,6,6)
 }
 ctx.translate(X(walking?wx:x),Y(walking?wn:n))
 ctx.rotate(walking?-heading:-yaw)
 ctx.scale(1.4,1.4)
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
