 const held=new Set(),pressed=k=>held.has(k)
 const drive=$('drive'),lever=$('lever')
 const stick=$('stick'),knob=$('knob')
 // 円の外でも指を追い、ツマミの表示だけを円内に収める。
 function showStick(handle,x,y){
 const scale=58/Math.max(1,Math.hypot(x,y))
 handle.style.transform='translate('+x*scale+'%,'+y*scale+'%)'
 }
 function bindStick(pad,move,release){
 // スティックとレバーは指の動きで操作するため、Safari の長押し処理を止める。
 pad.addEventListener("touchstart",e=>{if(e.cancelable)e.preventDefault()},{passive:false})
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
 const rescue=needsRescue()
 const label=rescue?'道に戻る':'Uターン'
 if($('uturn').textContent!==label)$('uturn').textContent=label
 $('uturn').disabled=!rescue&&(!!borrowed||hazard||!!parkingMove)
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
 if(Math.abs(dot)<.6)continue
 // 中央線から寄せ始めるときは進行方向に合う側の車道を選ぶ。
 if(distanceSquared(s,x,n)>s.r*s.r&&!(s.name==='国道3号'&&dot>.9&&onMedian(x,n)))continue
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
 if(road.oneway&&sign<0)continue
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
 function needsRescue(){
 return !walking&&!borrowed&&!patrol.parent&&!parkingMove&&!v&&
 (boundaryMessage==='建物の前で停止'||hitsWall(x,n,x,n,yaw,false))
 }
 $('uturn').onclick=()=>{
 if(needsRescue())return returnToRoad()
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
 if(hitsWall(x,n,X,N,angle,false)||m.search&&[-1.4,-.7,0,.7,1.4].some(d=>nearBuilding(X+d*ux,N+d*un,1.03))){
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
 Math.abs((X-s.x)*s.un-(N-s.n)*s.ux)<=s.r&&signalTime(s)>greenSeconds-1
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
