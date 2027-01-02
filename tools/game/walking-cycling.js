 const board=$('board')
 // チャリチャリ公式マップ KMJ。座標は地面の東・北（m）。3列目はポート番号。
 const ports=data.ports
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
 drive.setAttribute('aria-label',active?'上でこぐ、下で止まる、下に倒し続けて後退':carLabel)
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
 if(nearBuilding(X,N,.36)){
 const lane=nearbyLane(X,N,true)
 if(lane){X=lane.x;N=lane.n}
 }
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
