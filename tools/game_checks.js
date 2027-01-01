// verify_area が点検用ページだけに挿入する。ゲームと同じ道路・輪郭・信号を使用。
window.gameChecks = () => {
 const checks=[]
 const check=(name,pass)=>checks.push([name,!!pass])
 check('歩行者は横断中の人を含めて1000人',people.length===1000)
 check("8地区すべてに指定した組数を配置",areas.length===8&&areas.every(a=>a.left===0))
 check("横断歩道の8人を維持",crossings.length===8)
 for(const [kind,total] of Object.entries({delivery:10,bike:14,suit:16,cart:9,student:4})){
   check(kind+" の組数",walks.filter(w=>w.kind===kind).length===total)
 }
 const a=-Math.atan2(21.8,65.8)
 check('公庫前の中央線',onPavement(-35.3,-93)&&!leftShoulder(-35.3,-93,a))
 const savedX=x,savedN=n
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
 return checks
}
