 // 白川口。駅前の直線部と平行に庇と縦格子を並べる。
 const stationAngle=Math.atan2(46,26)
 {
 const a=stationAngle,base=ground(-2250,-1308)
 const front=local([-2250,-1308,a],base)
 const glass=0x416174,white=0xf6f4eb
 front(0,5,-6,140,10,12,glass)
 front(0,4.6,3,140,.42,7,white)
 for(let i=-68;i<=68;i+=4){
 const rise=2.8*Math.sin(Math.PI*i/136)**2
 front(i,7.7+rise/2,.5,4,6+rise,1,white)
 front(i,7.4+rise/2,1.1,3.2,4+rise,.25,glass)
 front(i,7.4+rise/2,1.45,.34,5+rise,.9,white)
 front(i,2,.14,.22,4,.3,0xb5c3c2)
 if(i%12===0)front(i,2.2,5,.38,4.4,.38,white)
 }
 namePanel('JR 熊本駅',-2241.4,-1297,a,base,7.4,17,3.8)
 // 駅ビル北面の二頂点を基準に、大窓と石張りの枠を重ねる。
 const angle=Math.atan2(25.8,-48.7),frame=[-2257.85,-1424.2,angle]
 const mall=local(frame,ground(frame[0],frame[1]))
 mall(0,18,1,55,36,2,0xc8bda8)
 mall(0,16,2.1,29,32,.6,glass)
 for(let i=-14;i<=14;i+=2)mall(i,16,2.5,.17,32,.4,white)
 for(let i=1;i<=8;i++)mall(0,i*4,2.6,29,.22,.4,white)
 for(const side of [-1,1])for(let i=0;i<5;i++)mall(side*(16+i*2.4),18,2.2,1,36,1,0xefe5d4)
 mall(0,5,4,54,.45,6,white)
 namePanel('アミュプラザ熊本',-2256.2,-1421.1,angle,ground(frame[0],frame[1]),10,34,4.8)
 // 産交バスの白川口のりば図。1〜3は駅側、4・5は北端、6は折り返し側。
 const bays=[[-2226,-1313,a],[-2218,-1299,a],[-2210,-1285,a],
 [-2195,-1263,-.34],[-2179,-1263,-.34],[-2158,-1291,a+Math.PI],[-2130,-1294,a+Math.PI]]
 bays.forEach(([x,n,angle],i)=>{
 const h=ground(x,n),put=local([x,n,angle],h)
 put(0,3.55,0,13,.28,3.8,white)
 put(0,3.48,1.9,13,.32,.13,0x126c79)
 for(const u of [-5,5])put(u,1.7,-.8,.22,3.4,.22,0x425763)
 put(0,.57,-.8,4,.2,.56,0xb38b5f)
 for(const u of [-1.6,1.6])put(u,.25,-.8,.15,.5,.45,0x425763)
 namePanel((i+1)+' のりば',x+2*Math.sin(angle),n-2*Math.cos(angle),angle,h,3,3.3,1,true)
 })
 }
 // 九州新幹線と鹿児島本線の駅付近を一つの高架に簡略化。地上の道路には柱を置かない。
 const stationViaduct=[-2271,-1324,stationAngle],deckHeight=ground(-2271,-1324)+16
 const stationDeck=local(stationViaduct,deckHeight)
 stationDeck(0,-1,0,650,2,28,0xadb5b9)
 for(const side of [-1,1]){
 stationDeck(0,.35,side*13.85,650,.7,.3,0xd8d9d6)
 for(const offset of [-.72,.72])stationDeck(0,.1,side*8+offset,650,.2,.15,0x424950)
 }
 for(let u=-312;u<=312;u+=24){
 const p=arcadePoint(stationViaduct,u,0,0)
 if(roads.some(s=>distanceSquared(s,p.x,-p.z)<(s.r+3)**2))continue
 stationDeck(u,-10,0,3,16,4,0xb6b9b8)
 stationDeck(u,-2.6,0,4,1.3,21,0xb6b9b8)
 }
 function jrTrain(express){
 const train=new T.Group(),stripe=express?0x244f91:0xdb4329
 const parts=[]
 function part(x,y,w,h,d,color){
 parts.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,0),new T.Color(color)])
 }
 const count=express?6:3
 for(let i=0;i<count;i++){
 const x=(i-(count-1)/2)*20
 part(x,2,19.7,3.3,3.24,express?0xfffefa:0xc9ced1)
 part(x,1.36,19.72,.38,3.28,stripe)
 for(let j=-4;j<=4;j++)part(x+j*2,2.4,1.4,1.04,3.3,0x203744)
 if(!express)for(const side of [-1,1])part(x+side*9,1.9,1.15,3,3.34,stripe)
 }
 if(express)for(const side of [-1,1])for(let j=0;j<16;j++){
 const h=3.2-j*.15
 part(side*(60+j*.5),.45+h/2,.55,h,3.2-j*.1,j>=2&&j<=4?0x29425a:0xfffefa)
 }
 const body=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),parts.length)
 parts.forEach(([m,c],i)=>{body.setMatrixAt(i,m);body.setColorAt(i,c)})
 train.add(body)
 train.rotation.y=stationAngle
 scene.add(train)
 const interval=express?180:105,speed=express?24:14
 let time=0
 function move(dt,reset=false){
 time=reset?0:(time+dt)%interval
 const u=(time*speed-250)*(express?1:-1)
 train.visible=Math.abs(u)<=250
 if(train.visible)train.position.copy(arcadePoint(stationViaduct,u,deckHeight,express?8:-8))
 }
 return {body:train,move}
 }
 const shinkansen=jrTrain(true),localTrain=jrTrain(false)
