 // 前進時の調整値。速度は m/s、加減速は m/s²、角度はラジアン。
 const handling={
   acceleration:3.24, speedLoss:.12, braking:7.6,
   coast:.45, drag:.025, cornerSpeed:4.2, cornerDecel:2.5, cornerResponse:1.5,
   radius:3.65, speedRadius:.085, slipAngle:.045, slipSpeed:12
 }
 let cockpit=false
 function toggleView(){
 cockpit=!cockpit
 $('viewMode').textContent=cockpit?'後方視点に切り替え':'運転席に切り替え'
 }
 $('viewMode').onclick=()=>{toggleView();$('resume').click()}
 // 車とカメラの間に壁があれば、手前から車を見下ろす。
 function cameraDistance(e,b,ux,un,distance){
 for(let d=.4;d<=distance+.4;d+=.4){
 if(nearBuilding(e-ux*d,b-un*d,.42))return Math.max(0,d-.4)
 }
 return distance
 }
 function moveVehicle(dt,now,off){
 // 速度は m/s。ブレーキは約0.4秒かけて効きを強める。
 brake=power<0?Math.min(-power,brake+dt/.4):0
 const target=turn??(pressed('r')-pressed('l'))
 steer+=(target-steer)*(1-Math.exp(-10*dt))
 const amount=Math.abs(steer)
 // 指を離して残ったブレーキだけではバックに入れない。
 reverseHold=v===0&&power<0&&(pulling||pressed('b'))?reverseHold+dt:0
 if(v<0||reverseHold>=.4){
 if(!start)start=now
 const accel=power<0?1.6*power:.45+3.5*power
 v=T.MathUtils.clamp(v+dt*accel,borrowed?-1.2:-10/3.6,0)
 }else if(borrowed){
 const accel=brake?-4*brake:power>0?1.8*power:-.65
 v=T.MathUtils.clamp(v+dt*accel,0,20/3.6)
 }else{
 const coast=handling.coast+handling.drag*v
 const acceleration=brake?-(coast+handling.braking*brake):power>0?power*(handling.acceleration-handling.speedLoss*v):-coast
 // 深く切るほどアクセルを緩め、全切りでは約15 km/hへ近づける。
 const limit=referenceSpeed-(referenceSpeed-handling.cornerSpeed)*amount
 const accel=amount<.001?acceleration:Math.min(acceleration,Math.max(-handling.cornerDecel*amount,(limit-v)*handling.cornerResponse))
 v=off&&v>5&&!brake?Math.max(5,v-15*dt)
   :T.MathUtils.clamp(v+dt*accel,0,off&&!brake?5:topSpeed)
 }
 // 走行距離に応じて向きを変え、高速では旋回半径を広げる。
 if(signal&&(signalYaw-yaw)*signal>.7&&Math.abs(target)<.05)indicate(0)
 const radius=borrowed?1.3+.06*v*v:v<0?3.65+.065*v*v:handling.radius+handling.speedRadius*v*v
 const delta=-(borrowed||v<0?steer:assist(target,radius,v*dt))*v*dt/radius
 // 急に切った瞬間だけ進行方向が車体より遅れる。舵が追いつくと自然に戻る。
 const slip=borrowed||v<=0?0:handling.slipAngle*Math.min(1,v/handling.slipSpeed)
   *T.MathUtils.clamp(target-steer,-1,1)
 const heading=yaw+delta/2+slip
 const ux=-Math.sin(heading),un=Math.cos(heading)
 const nextX=x+ux*v*dt,nextN=n+un*v*dt
 const X=T.MathUtils.clamp(nextX,west,east)
 const N=T.MathUtils.clamp(nextN,south,north)
 const wall=hitsWall(x,n,X,N,yaw+delta,borrowed)
 const blocked=wall||contains(malls,X,N)&&!contains(roads,X,N)
 const edge=X!==nextX||N!==nextN
 if(!blocked){x=X;n=N;if(!edge)yaw+=delta}
 if(v!==0)boundaryMessage=wall?'建物の前で停止':blocked?"歩行者専用":edge?"街の端です":""
 // 自転車は進んできた側に少し戻す。狭い場所では最後の安全な位置に留まる。
 if(borrowed&&wall&&v){
 const d=.2*Math.sign(v),e=x+d*Math.sin(yaw),b=n-d*Math.cos(yaw)
 if(e>=west&&e<=east&&b>=south&&b<=north&&!hitsWall(x,n,e,b,yaw,true)&&
 (!contains(malls,e,b)||contains(roads,e,b))){x=e;n=b}
 }
 if(blocked||edge){
 v=0
 }
 }
 function frame(now){
 updateDistricts(walking?wx:x,walking?wn:n)
 showPorts(walking?wx:x,walking?wn:n)
 drawRadar(now)
 const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now
 if(garage.open||streetMap.open||pauseScreen.open){requestAnimationFrame(frame);return}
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
 const inside=cockpit&&!walking&&!borrowed
 car.visible=!inside
 $('cabin').hidden=!inside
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

 const off=!onPavement(x,n)
 const previous=nose
 const automatic=!!parkingMove
 if(automatic){
 updateSignals(dt,previous)
 updatePeople()
 autoDrive(dt)
 if(hazard&&canExit())parkingMove=null
 }else{
 moveVehicle(dt,now,off)
 }
 const ux=-Math.sin(yaw),un=Math.cos(yaw)
 updateStreet(!automatic&&!borrowed&&v>0?v*dt:0)
 nose=front()
 if(!automatic){
 updateSignals(dt,previous)
 updatePeople()
 }
 if(!patrol.parent&&tramBodies.some(touchesTram))arrest('市電')
 if(!patrol.parent&&touchesVehicle(busBody,5.41))arrest('バス')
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
 if(inside){
 // 座ったのるくまの目の高さ。車体の傾きに合わせて坂を見る。
 cam.position.set(0,1.11,0).applyQuaternion(car.quaternion).add(car.position)
 cam.quaternion.copy(car.quaternion)
 cam.rotateX(-.09)
 cam.fov=(wide?60:72)+pace*5
 cam.updateProjectionMatrix()
 $('rim').style.transform='rotate('+(steer*52)+'deg)'
 }else{
 const normalBack=borrowed?4.3:(wide?8:9.5)-pace*.85
 const back=borrowed?normalBack:cameraDistance(x,n,ux,un,normalBack)

 // 視線は勾配の一部だけを追い、上りと下りの違いを残す。
 const eye=(d)=>T.MathUtils.lerp((borrowed?bike:car).position.y,ground(x+ux*d,n+un*d),.32)
 cam.position.set(x-ux*back,eye(-back)+Math.max(0,3-back)+(borrowed?2.45:wide?3.55:4.15)-pace*.35,-n+un*back)
 if(borrowed){
 cam.position.x+=1.2*un
 cam.position.z+=1.2*ux
 cam.lookAt(x+ux*1.5,eye(1.5)+.7,-n-un*1.5)
 }
 else if(back<normalBack)cam.lookAt(x+ux*back*.7,eye(0)+.5,-n-un*back*.7)
 else cam.lookAt(x+ux*8,eye(8)+(wide?.27:.6),-n-un*8)
 cam.fov=(wide?51:61)+pace*8;cam.updateProjectionMatrix()

 }
 if(!patrol.parent)guide()
 if(!borrowed&&!patrol.parent&&!parkingMove)visitDealer()
 if(garage.open)return
 $('speed').textContent=Math.round(Math.abs(v)*3.6)
 $('msg').textContent=patrol.parent?crash:v<0?'バック中':elapsed<notice?noticeText:borrowed?(nearPort(x,n)&&v?'止まって返却':boundaryMessage):elapsed<refusedUntil?'ここでは回れない':parkingMove?.uturn?'自動でUターン中':parkingMove?.returning?'自動走行中　車線に戻っています':parkingMove?'自動走行中　左の路肩を探しています':hazard&&v===0?'停車中　地図を開けます':hazard?'完全に止まると地図を開けます':!start?(!randomStart&&departure.phase===2?'赤信号　青になったら出発':'右スティックを上に倒して出発'):boundaryMessage||(off&&v>0?(leftShoulder(x,n,yaw)?'路肩で減速中':'車道外で減速中'):arrived||goal&&goal.label!==jikei.name?'':hospitalMessage(ux,un))
 renderer.render(scene,cam)
 }
 await progress(95)
 restart()
}
