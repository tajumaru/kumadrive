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
 if(loading.isConnected||garage.open)return
 if(e.code==="KeyC"&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!walking&&!borrowed&&!streetMap.open&&!pauseScreen.open&&!patrol.parent)toggleView()
 if((e.code==='KeyH'||e.key?.toLowerCase()==='h')&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!walking&&!streetMap.open&&!pauseScreen.open&&!patrol.parent)$('hazard').click()
 if(!parkingMove&&!streetMap.open&&!pauseScreen.open&&keys[e.key]){if(walking&&!held.size)basis=heading;held.add(keys[e.key]);updateDrive()}}
 onkeyup=e=>{held.delete(keys[e.key]);updateDrive()}
 onblur=resetControls
 oncontextmenu=()=>false

 let boundaryMessage=""
 // 水道町の西行き。停止線の手前に車の先端を合わせる。
 const departure=stops[data.departure]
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
 picker.setAttribute('aria-label','出発地点を選ぶ')
 picker.append(randomButton,fixedButton)
 let randomStart,previousStart
 // 水道町とつながる道の左車線を、最寄りの点から前後に探す。
 function nearbyLane(e,b,foot=false){
 if(!network)connect()
 let best,limit=Infinity
 for(const s of network){
 if(s.r<2||s.len<5)continue
 const offset=s.r*.45
 const X=s.x-s.un*offset,N=s.n+s.ux*offset
 const along=(e-X)*s.ux+(b-N)*s.un
 const at=T.MathUtils.clamp(along,2,s.len-2)
 if(Math.hypot(X+s.ux*at-e,N+s.un*at-b)>=limit)continue
 for(const sign of [1,-1]){
 for(let d=at+(sign<0?-1:0);d>=2&&d<=s.len-2;d+=sign){
 const px=X+s.ux*d,pn=N+s.un*d,dist=Math.hypot(px-e,pn-b)
 if(dist>=limit)break
 if(px<west||px>east||pn<south||pn>north||nearBuilding(px,pn)||
 contains(rails,px,pn)||contains(streams,px,pn)||contains(malls,px,pn)||
 (foot&&!canWalk(px,pn)))continue
 best={x:px,n:pn,yaw:s.angle}
 limit=dist
 break
 }
 }
 }
 return best
 }
 function returnToRoad(){
 const lane=nearbyLane(x,n)
 if(!lane)return
 x=lane.x;n=lane.n;yaw=lane.yaw
 v=steer=brake=reverseHold=0
 boundaryMessage=''
 resetControls()
 setHazard(false)
 updateStreet()
 nose=front()
 if(goal)route()
 }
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
 if(contains(rails,X,N)||contains(streams,X,N)||contains(malls,X,N)||contains(paint,X,N))continue
 x=X;n=N;yaw=s.angle
 previousStart=s
 randomStart=true
 break
 }
 }
 if(nearBuilding(x,n))returnToRoad()
 randomButton.setAttribute('aria-pressed',String(randomStart))
 fixedButton.setAttribute('aria-pressed',String(!randomStart))
 updateStreet()
 nose=front()
 }
 randomButton.onclick=()=>positionCar(true)
 fixedButton.onclick=()=>positionCar(false)
 $('restartDrive').onclick=()=>{
 clearRoute()
 restart(true)
 $('resume').click()
 }
 function restart(fromPause=false){
 // 一時停止中は次の描画が予約済み。結果画面では描画が止まっている。
 const needsFrame=!fromPause||!$('result').hidden
 if(fromPause)visited=false
 else resetCar()
 patrol.removeFromParent()
 if(walking||borrowed){
 walking=false
 lift=0
 borrowed=null
 driver.visible=true
 cycleMode(false)
 }
 $('parking').hidden=false
 arrival=0
 positionCar(fromPause?randomStart:true)
 v=steer=brake=reverseHold=elapsed=notice=0
 setHazard(false)
 picker.hidden=false
 start=false
 resetControls()
 boundaryMessage=""
 wrongMeters=clearMeters=0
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
 }else if(needsFrame)beginFrames()
 }
 function beginFrames(){
 last=performance.now()
 requestAnimationFrame(frame)
 }
 $('restart').onclick=()=>restart()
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
