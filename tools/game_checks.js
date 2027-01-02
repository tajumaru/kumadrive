// verify_area が点検用ページだけに挿入する。ゲームと同じ道路・輪郭・信号を使用。
window.gameChecks = () => {
 const checks=[]
 const check=(name,pass)=>checks.push([name,!!pass])
 for(const {name,from:[e,b],to:[E,B],width,inset} of data.bridges){
   const angle=Math.atan2(e-E,B-b),dx=-Math.sin(angle),dn=Math.cos(angle)
   check(name+' の車道を両方向に通れる',[-1,1].every(side=>{
     const u=side*width/4
     return !hitsWall(e+u*dn,b-u*dx,E+u*dn,B-u*dx,angle,false)
   }))
   check(name+' の左右の柱に当たる',[-1,1].every(side=>{
     const u=side*(width/2+.35)
     return nearBuilding(e+inset*dx+u*dn,b+inset*dn-u*dx,.1)
   }))
 }
 check('歩行者は横断中の人を含めて1000人',people.length===1000)
 check("8地区すべてに指定した組数を配置",areas.length===8&&areas.every(a=>a.left===0))
 check("横断歩道の8人を維持",crossings.length===8)
 for(const [kind,total] of Object.entries({delivery:10,bike:14,suit:16,cart:9,student:4})){
   check(kind+" の組数",walks.filter(w=>w.kind===kind).length===total)
 }
 const waiting=walks.filter(w=>w.waitY!==undefined)
 check('全ホームの中心から前後3mに待ち客を2人ずつ配置',platforms.length===7&&waiting.length===14&&
   platforms.every(p=>[-3,3].every(d=>waiting.some(w=>w.range===0&&
     Math.hypot(w.x-p.x-d*Math.cos(p.a),w.n-p.n-d*Math.sin(p.a))<.01))))
 check('辛島町北側の分離帯に歩行経路がない',walks.every(w=>[-1,0,1].every(t=>{
   const X=w.x+t*w.range*w.ux,N=w.n+t*w.range*w.un
   return N<=-330||N>=-220||Math.abs(X+749.5-(N+331)*.15)>2.5
 })))
 const a=-Math.atan2(21.8,65.8)
 check('公庫前の中央線',onPavement(-35.3,-93)&&!leftShoulder(-35.3,-93,a))
 const savedX=x,savedN=n
 const savedYaw=yaw,savedStart=start
 check('黄色い軽で始まり、出発地点だけを選べる',grille.visible&&paintParts.length>0&&
   paintParts.every(m=>m.material.color.getHex()===gold)&&picker.querySelectorAll('button').length===2&&!garage.open)
 const savedSpeed=v
 const routeThree=roads.filter(s=>s.name==='国道3号')
 const roadside=visibleSigns.filter(p=>routeThree.some(s=>distanceSquared(s,p.x,p.n)<12**2))
 check('国道3号沿いの標識は車道と上下線の間を避ける',roadside.length>0&&
   roadside.every(p=>!onMedian(p.x,p.n)&&routeThree.every(s=>distanceSquared(s,p.x,p.n)>(s.r+.7)**2)))
 check('一方通行標識の間隔は35m以上',visibleSigns.every((p,i)=>visibleSigns.slice(i+1).every(q=>
   Math.hypot(p.x-q.x,p.n-q.n)>=35)))
 // 約11km/hで先の点に向けて操舵し、実際の車体で駅前通りまで戻れるか確認。
 x=stationLoop[0];n=stationLoop[1];yaw=Math.atan2(7.4,5.1)
 let waypoint=2
 for(let i=0;i<2500&&waypoint<stationLoop.length;i++){
   const dx=stationLoop[waypoint]-x,dn=stationLoop[waypoint+1]-n
   if(Math.hypot(dx,dn)<4){waypoint+=2;continue}
   v=3
   turn=T.MathUtils.clamp(2.5*(dx*Math.cos(yaw)+dn*Math.sin(yaw))/Math.hypot(dx,dn),-1,1)
   moveVehicle(.05,start,false)
   if(!v||!contains(roads,x,n))break
 }
 check('熊本駅白川口を自車で一周して駅前通りへ戻る',waypoint===stationLoop.length)
 x=savedX;n=savedN;yaw=savedYaw;v=savedSpeed;turn=null;steer=0
 for(const [train,interval] of [[shinkansen,180],[localTrain,105]]){
   train.move(0,true)
   const before=train.body.position.clone()
   train.move(10)
   const passing=train.body.visible&&before.distanceTo(train.body.position)>100
   train.move(40)
   const gone=!train.body.visible
   train.move(interval-50)
   check((train===shinkansen?'新幹線':'在来線')+'が高架を通過して再び来る',passing&&gone&&train.body.visible&&before.equals(train.body.position))
 }
 start=performance.now()
 x=dealer[0];n=dealer[1]
 check('店の前は車で通れる',onPavement(x,n)&&!hitsWall(x,n,x,n,-.27,false))
 v=3
 visitDealer()
 check('走っている間は車庫が開かない',!garage.open)
 v=0
 visitDealer()
 check('店の前で停車すると2台が並ぶ',garage.open&&models.length===2)
 $('bearCar').click()
 $('paints').children[2].click()
 garage.close()
 visitDealer()
 check('空色のくま版で戻り、停車したまま再表示しない',!garage.open&&!grille.visible&&
   bearParts.every(m=>m.visible)&&paintParts.every(m=>m.material.color.getHex()===paints[2][1]))
 resetCar()
 x=savedX;n=savedN;start=savedStart;v=savedSpeed
 for(const hospital of [fukuda,center,jikei]){
   const bay=data.details.find(d=>d.name===hospital.name&&d.bay)?.bay
   check(hospital.name+'の地図に P',parkingPlaces.includes(bay))
   if(!bay)continue
   ;[x,n,yaw]=bay
   const e=x+8*Math.sin(yaw),b=n-8*Math.cos(yaw)
   check(hospital.name+'の道路から駐車枠まで進入',contains(roads,e,b)&&
     Math.hypot(x-hospital.x,n-hospital.n)<25&&!hitsWall(e,b,x,n,yaw,false))
   v=0
   board.onclick()
   check(hospital.name+'で降りて歩ける',walking&&canWalk(wx,wn)&&canWalk(wx+Math.cos(yaw),wn+Math.sin(yaw)))
   board.onclick()
   check(hospital.name+'で再乗車',!walking)
 }
 x=-51;n=-94;yaw=Math.PI/2;v=2;borrowed={}
 held.add('a');updateDrive()
 let beforeWall
 for(let i=0;i<30&&v>0;i++){
   beforeWall=x
   moveVehicle(.05,last,false)
 }
 check('自転車が壁の前で止まり少し戻る',v===0&&x>beforeWall&&!hitsWall(x,n,x,n,yaw,true))
 const stopped=x
 held.clear();held.add('b');updateDrive()
 for(let i=0;i<6;i++)moveVehicle(.05,last,false)
 check('短いブレーキでは後退しない',v===0&&x===stopped)
 for(let i=0;i<30;i++)moveVehicle(.05,last,false)
 check('自転車で壁から後退できる',v<0&&x>stopped+1)
 resetControls()
 borrowed=null;v=brake=0;start=savedStart;yaw=savedYaw;x=savedX;n=savedN;boundaryMessage=''
 x=-35.3;n=-93
 check('中央線から北行き・南行きの左端に寄せる道路選択',travelRoad(-Math.sin(a),Math.cos(a))?.un>0&&travelRoad(Math.sin(a),-Math.cos(a))?.un<0)
 x=savedX;n=savedN
 check('国道3号北行きの左端だけが路肩',leftShoulder(-47,-93,a)&&!leftShoulder(-25,-93,a))
 check('通町筋の両車道中央',onPavement(-204.6,83.4)&&onPavement(-212.7,70.9))
 check('広い道路の中心線',roads.filter(s=>s.r>=4).every(s=>onPavement(s.x+s.ux*s.len/2,s.n+s.un*s.len/2)))
 check('徒歩で壁の手前まで進み内側には入れない',canWalk(-51,-94)&&!canWalk(-54,-94))
 for(const cycle of [true,false]){
   check((cycle?'自転車':'車')+'で建物に衝突',hitsWall(-51,-94,-55,-94,Math.PI/2,cycle)&&
     !hitsWall(-51,-94,-50,-94,Math.PI/2,cycle))
 }
 check('商店街と横道が開いている',[[-445.5,-165.5],[-197.8,265.2],[-300,85],[-242,116]].every(([X,N])=>!nearBuilding(X,N,.36)))
 check('横断歩道の信号',crossings.length===data.crossings.length)
 const saved=elapsed
 for(const time of [0,10,13,17,20.99,21]){
   elapsed=42+time-crossings[0].offset
   updateSignals(0,nose)
   const p=crossings[0].progress
   check('横断の待機と完了 '+time,time<=13||time===21?p===0:time===17?p>0&&p<1:p===1)
 }
 elapsed=saved
 updateSignals(0,nose)
 const back=cameraDistance(-50,-94,1,0,9.5)
 check('車が壁の外でも背後の壁にカメラが入らない',
   !hitsWall(-50,-94,-50,-94,-Math.PI/2,false)&&nearBuilding(-59.5,-94,.42)&&back<9.5&&!nearBuilding(-50-back,-94,.42))
 const trees=window.checkedTrees
 check('街路樹の本数と葉から壁までの余白',trees.length===5443&&trees.every(([e,b,r])=>!nearBuilding(e,b,r+.15)))
 positionCar(false)
 check('水道町で壁と重ならず出発',!hitsWall(x,n,x,n,yaw,false))
 updateParking()
 check('通常時は道に戻るボタンを隠す',$('rescue').hidden)
 const parkedX=x,parkedN=n
 warpTo(-55,-94)
 check('建物への徒歩ワープは近くの道に出て車は動かない',
   contains(roads,wx,wn)&&canWalk(wx,wn)&&Math.hypot(wx+55,wn+94)<30&&x===parkedX&&n===parkedN)
 x=-55;n=-94;v=0
 updateParking()
 check('埋もれたら道に戻るボタンを表示',$('rescue').textContent==='道に戻る'&&!$('rescue').hidden&&!$('rescue').disabled)
 $('rescue').click()
 check('一押しで近くの道に復帰',contains(roads,x,n)&&Math.hypot(x+55,n+94)<30&&!hitsWall(x,n,x,n,yaw,false))
 const kaga=roads.find(s=>s.name==='駕町通り'&&s.n===-205)
 check('駕町通りは北向きの一方通行',kaga?.oneway&&kaga.un>.9)
 check('一方通行の登録区間',roads.filter(s=>s.oneway).length===778)
 const initial=score
 checkDirection(kaga,kaga.ux,kaga.un,10)
 checkDirection({},-kaga.ux,-kaga.un,10)
 checkDirection(kaga,-kaga.un,kaga.ux,10)
 checkDirection(kaga,-kaga.ux,-kaga.un,2)
 check('順走・未登録・横断・短い進入は減点なし',score===initial)
 checkDirection(kaga,-kaga.ux,-kaga.un,1)
 checkDirection(kaga,-kaga.ux,-kaga.un,20)
 check('逆走を続けても一度だけ5点減点',score===initial-5)
 checkDirection(kaga,kaga.ux,kaga.un,5)
 checkDirection(kaga,-kaga.ux,-kaga.un,3)
 check('順走から再び逆走すると減点',score===initial-10)
 // 実際に徒歩で開き、赤点の描画と縮小後の再表示を確認する。
 walking=true
 wx=-740;wn=-308
 const ctx=mapView.getContext('2d'),fill=ctx.fillRect
 let dots=0
 ctx.fillRect=function(...args){
   if(this.fillStyle==='#df182d')dots++
   return fill.apply(this,args)
 }
 openMap.onclick()
 check('徒歩の現在地を中心に拡大してポートを表示',streetMap.open&&mapX===wx&&mapN===wn&&zoom>1&&dots===434)
 dots=0
 zoom=1
 drawMap()
 check('広域ではポートを非表示',dots===0)
 streetMap.close()
 openMap.onclick()
 check('開き直すと現在地に戻る',mapX===wx&&mapN===wn&&zoom>1)
 delete ctx.fillRect
 function tapMap(X,N){
   tap={x:mapView.clientWidth/2+(X-mapX)*mapScale,y:mapView.clientHeight/2-(N-mapN)*mapScale}
   fingers.set(1,tap)
   mapView.onpointerup({pointerId:1,offsetX:tap.x,offsetY:tap.y})
 }
 tapMap(-743.6,-332.3)
 check('拡大地図のタップで目的地を選択',goal&&Math.hypot(goal.x+743.6,goal.n+332.3)<1)
 $('warp').onclick()
 tapMap(-746,-345)
 check('拡大地図で徒歩ワープ',!streetMap.open&&Math.hypot(wx+746,wn+345)<1)
 warping=false
 streetMap.close()
 walking=false
 zoom=1
 fixedButton.click()
 const originX=x,originN=n
 x+=30
 score=75
 elapsed=45
 start=1
 chooseCar(true)
 paintCar(0x40bfff)
 if(!cockpit)toggleView()
 $('pause').click()
 const retry=$('restartDrive')
 check('一時停止に「最初から始める」を表示',pauseScreen.open&&retry.offsetWidth>0&&retry.textContent==='最初から始める')
 retry.click()
 check('水道町から100点で出発し直す',!pauseScreen.open&&x===originX&&n===originN&&score===100&&$('score').textContent==='100点'&&!elapsed&&!start&&!v&&!goal)
 check('車の形と色と視点を維持',!grille.visible&&paintParts[0].material.color.getHex()===0x40bfff&&cockpit)
 randomButton.click()
 const firstRoad=previousStart
 $('pause').click()
 retry.click()
 check('おまかせは再抽選',randomStart&&previousStart!==firstRoad)
 return checks
}
