 // 線路の各区間に始点からの距離を付け、同じ線上で車体を動かす。
 const rails=[],platforms=[]
 // 辛島町は線路の収録外。地図の電停位置を中心に、上下線に沿う短いホームを置く。
 {
 const [x,n]=data.landmarks.find(p=>p[2]==='辛島町')
 const a=Math.atan2(57.5,9),base=ground(x,n),put=local([x,n,a],base)
 put(0,.18,0,12,.36,1.6,0xaaa79e)
 for(const side of [-1,1])put(0,.38,side*.65,12,.04,.18,0xffca2c)
 put(0,1.4,0,.12,2.8,.12,0x405961)
 stopPanel('辛島町',x,n,a,base,2.8)
 platforms.push({x,n,a,base})
 }
 const {shinmachi,kengunTracks,tramStops,downtownStops}=data.tram
 // B系統の上下線。OSM 24926099,342293984,342293983 / 996245121,996245122,996245120
 // OSM 水前寺線・健軍線。水道町は既存の上下線の端につなぐ。
 // railway=tram_stop の途中駅を線上の点番号で記録。健軍校前の重複は一方だけ採用。
 // 市立体育館前（県庁通）。既存の上下の停車点から進行方向左にホームを置く。
 for(const [line,i] of [[kengunTracks[0],91],[kengunTracks[1],60]]){
 const [x,n]=line[i],[e,b]=line[i+1],a=Math.atan2(b-n,e-x)
 const base=ground(x,n),stop=local([x,n,a],base)
 platforms.push({x:x-2.4*Math.sin(a),n:n+2.4*Math.cos(a),a,base})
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
 function tramPlatform(x,n,a,label){
 const base=ground(x,n),put=local([x,n,a],base)
 platforms.push({x:x-2.42*Math.sin(a),n:n+2.42*Math.cos(a),a,base})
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
 // 通町筋の継ぎ目では丸め誤差で終点も拾うため、次の区間の始点だけを使う。
 if(t<0||t>=1-1e-9||Math.hypot(e-x-t*dx,b-n-t*dn)>1)continue
 stations.push(length+t*len)
 tramPlatform(x+t*dx,n+t*dn,Math.atan2(dn,dx),label)
 }
 segments.push({x,n,dx,dn,len,angle,start:length})
 length+=len
 }
 return {segments,length,stations,localLine:shinmachi.includes(line)||extension>=0}
 })

 // 水道町の門型標識。南向きの写真で見える裏面と枠。
 {
 const x=-20.6,n=-48,gate=local([x,n,.313],ground(x,n)),steel=0x696863
 for(const side of [-1,1])gate(side*9.65,3.9,0,.34,7.8,.34,steel)
 for(const y of [6.2,7.5])gate(0,y,0,19.6,.14,.36,steel)
 for(let u=-9;u<=9;u+=1.5)gate(u,6.85,0,.09,1.3,.15,steel)
 for(const u of [-5,0,4]){
 gate(u,6.85,0,2.65,1.65,.19,0x848484)
 for(const y of [6.45,7.25])gate(u,y,0,2.65,.07,.28,steel)
 }
 }
 // 九品寺交差点。電車通りの両側を結ぶ二つの渡り廊下と南西側の連絡部。
 {
 const span=local([425.8,-275.8,.775],ground(425.8,-275.8)),red=0x904e45
 for(const z of [-11,11]){
 span(0,5.85,z,28,.56,2.1,0xd6c4a5)
 for(const x of [-13.4,13.4])span(x,2.8,z,.76,5.6,.85,0xb49a80)
 for(const edge of [z-1,z+1]){
 for(const y of [6.3,7.16])span(0,y,edge,28,.12,.12,red)
 for(let x=-14;x<=14;x+=.7)span(x,6.7,edge,.07,.92,.07,red)
 }
 }
 span(-13.4,5.85,0,2,.56,20,0xd6c4a5)
 for(const x of [-14.35,-12.45]){
 span(x,7.16,0,.12,.12,20,red)
 for(let z=-10;z<=10;z+=.7)span(x,6.67,z,.07,1,.07,red)
 }
 }
 // 大甲橋の上流側。護岸沿いの樹木は道と水面を避ける。
 for(const [x,n] of [[138,-4],[143,4],[148,12],[153,20],[202,-50],[207,-42],[212,-34],[217,-26]]){
 if(contains(roads,x,n)||contains(rails,x,n)||contains(streams,x,n)||nearBuilding(x,n,1))continue
 const tree=local([x,n,0])
 tree(0,2.6,0,.48,5.2,.48,0x735846)
 tree(0,6,0,7,7.8,7,0x436f46,leaf)
 }
 // 水面にかかる歩道の外側にだけ欄干を置き、交差点は開ける。
 for(const s of roads){
 if(data.bridges.some(b=>b.name===s.name))continue
 const near=streams.filter(b=>distanceSquared(b,s.x,s.n)<(s.len+b.r+3)**2)
 if(!near.length)continue
 const put=local([s.x,s.n,s.angle])
 for(const side of [-1,1]){
 const taiko=s.r===5&&((s.x===110.8&&s.n===-26.1)||(s.x===207.6&&s.n===-100))
 if(taiko&&side>0)continue
 const offset=side*(s.r+(taiko?3.35:1.28))
 const count=Math.ceil(s.len/2.6),step=s.len/count
 for(let i=0;i<count;i++){
 const d=(i+.5)*step,x=s.x+d*s.ux,n=s.n+d*s.un
 if(!near.some(b=>distanceSquared(b,x,n)<(b.r+1)**2))continue
 const X=x+offset*s.un,N=n-offset*s.ux
 if(contains(roads,X,N)||contains(rails,X,N))continue
 if(taiko){
 put(-s.r-1.8,.025,-d,3.6,.19,step+.02,0xc4b6a2,paving)
 for(let j=-3;j<=3;j++)put(offset,.73,-d+j*step/8,.065,.78,.065,0x50616a)
 }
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
 const signals=data.signals
 const bulbs=new T.InstancedMesh(new T.CircleGeometry(.30,16),new T.MeshBasicMaterial(),signals.length*3)
 const lit=[0x00ffac,0xffda00,0xff2424].map(c=>new T.Color(c)),dark=new T.Color(0x586471)

 const housings=new T.InstancedMesh(cube,new T.MeshLambertMaterial({color:0x202c38}),signals.length)
 housings.frustumCulled=bulbs.frustumCulled=false
 scene.add(housings)
 const greenSeconds=10,redStart=greenSeconds+3,redSeconds=8
 const signalCycle=redStart+redSeconds
 const signalTime=stop=>(elapsed+stop.offset)%signalCycle
 const signalCellSize=200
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
 const offset=(Math.round(x/50)*5+Math.round(n/50)*3+(Math.abs(ux)<.7?greenSeconds:0)+10*signalCycle-4)%signalCycle
 return {...stop,offset}
 })
 // 画面の隅まで入る距離に、カメラの後退分・灯器と停止線のずれを足す。
 const signalCells=new Map()
 let reach=0
 for(const s of stops){
 const key=gridKey(Math.floor(s.x/signalCellSize),Math.floor(s.n/signalCellSize))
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
 const i=Math.floor(X/signalCellSize),j=Math.floor(N/signalCellSize),key=gridKey(i,j)
 // 最大画角69度の半角の正接を切り上げ、後退・移動・灯器の幅に16mを確保。
 const radius=Math.ceil((cam.far*Math.hypot(1,.7,.7*cam.aspect)+reach+16)/signalCellSize)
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
 await sidewalks(rails,platforms)
 const clothes=[0xe54745,0x225bb5,0xffb31a,0x078679,0xa14b98,0xffeee1]
 // 横断歩道は信号の位置と向きで選び、渡る道路の信号を参照する。
 const crossings=data.crossings.map(i=>stops[i]).filter(s=>s.crossing)
 // 下通の通路を左右に分け、交差点の手前で折り返す。
 const mall=population.mall
 for(const s of malls){
 if(s.n>mall.north||s.len<mall.minLength)continue
 for(const side of mall.lanes){
 const d=s.len/2
 walks.push({kind:drawKind(mall.mix),x:s.x+s.ux*d+s.un*side,n:s.n+s.un*d-s.ux*side,
 angle:s.angle,ux:s.ux,un:s.un,range:d-3})
 }
 }
 for(const [i,index] of data.crossings.entries())stops[index].personKind=population.crossings[i].kind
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
 if(s.waitY!==undefined){
 person(i++,s.x,s.n,s.waitY,s.angle,false,kind)
 continue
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
 0,s.a-Math.PI/2+s.reverse*Math.PI,s.progress>0&&s.progress<1,s.personKind==='normal'?undefined:s.personKind)
 }
 parts.count=blocks;wheels.count=rings
 for(const mesh of [heads,parts,wheels])
 if(!painted||mesh.instanceMatrix.updateRanges.length)mesh.instanceMatrix.needsUpdate=true
 painted=true
 }
 let elapsed,notice,score,noticeText
 function deduct(reason,points){
 score-=points
 notice=elapsed+1.6
 noticeText=reason+' −'+points
 $('score').textContent=score+'点'
 }
 function forward(stop,p){
 return (p.x-stop.x)*stop.ux+(p.n-stop.n)*stop.un+stop.line
 }
 function updateSignals(dt,previous){
 elapsed+=dt
 const angle=walking?heading:yaw,fx=-Math.sin(angle),fn=Math.cos(angle)
 nearbySignals(walking?wx:x,walking?wn:n)
 for(const stop of active){
 const i=stop.i
 const t=signalTime(stop)
 const phase=t<greenSeconds?0:t<redStart?1:2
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
 deduct('赤信号',10)
 }
 }
 // 遠くの横断者も従来と同じ時刻・位置に保つ。
 for(const stop of crossings){
 const t=signalTime(stop)
 // 赤の間に渡り切り、次の周期は反対岸から渡る。
 stop.reverse=Math.floor((elapsed+stop.offset)/signalCycle)%2
 const margin=stop.personKind==='cart' ? .1:.5
 stop.progress=t>=redStart?T.MathUtils.clamp((t-redStart-margin)/(redSeconds-2*margin),0,1):0
 }
 }
