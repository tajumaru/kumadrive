 // 建物の輪郭を道路と同じ32m区画に登録。車体の半対角と検査間隔分を確保。
 const garageBays=[]
 const lots=new Map()
 function nearBuilding(X,N,r=2.15){
 for(const outline of lots.get(cell(X)+','+cell(N))||[]){
 const ring=outline()
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const a=ring[j],b=ring[i],dx=b.x-a.x,dn=b.y-a.y
 const t=T.MathUtils.clamp(((X-a.x)*dx+(N-a.y)*dn)/(dx*dx+dn*dn||1),0,1)
 if((X-a.x-t*dx)**2+(N-a.y-t*dn)**2<r*r)return true
 if((a.y>N)!==(b.y>N)&&X<a.x+(N-a.y)*dx/dn)inside=!inside
 }
 if(inside)return true
 }
 return false
 }
 // 移動中も半径より短い間隔で調べ、細い壁を飛び越さない。
 function hitsWall(x,n,X,N,angle,cycle){
 // 幅1.46m、長さ3.36mの四隅と側面を覆うよう約70cmごとに重ねる。
 const r=cycle?.34:.88,reach=cycle?.55:1.4
 const steps=Math.max(1,Math.ceil(Math.hypot(X-x,N-n)/r))
 for(let i=1;i<=steps;i++){
 const e=x+(X-x)*i/steps,b=n+(N-n)*i/steps
 for(const t of cycle?[-reach,0,reach]:[-reach,-.7,0,.7,reach])
 if(nearBuilding(e-t*Math.sin(angle),b+t*Math.cos(angle),r))return true
 }
 return false
 }
 // 一般の建物は近くの街区だけ立体にする。駐車判定は未準備の輪郭もその場で作れる。
 await progress(35)
 const districts=new Map()
 // 近景を先に揃え、霧の奥は近い区画から1コマに一つずつ補う。
 function updateDistricts(X,N){
 let next,nearest=Infinity
 function defer(d,distance){
 if(distance<=0)return false
 if(distance<nearest){nearest=distance;next=d}
 return true
 }
 function buildDistrict(d){
 if(d.parts){
 for(const part of d.parts)buildSurface(...part)
 d.meshes=[...drawSurface(land,landMaterial),...drawSurface(roadTop,roadMaterial)]
 }else{
 for(const build of d.buildings)build()
 d.mesh=drawFaces(true)
 }
 }
 for(const d of streets.values()){
 const distance=Math.abs(X-d.x)+Math.abs(N-d.n)
 if(distance<(mobile?870:1150)&&!d.meshes){
 if(!defer(d,distance-760))buildDistrict(d)
 }else if(distance>(mobile?970:1400)&&d.meshes){
 for(const mesh of d.meshes){
 scene.remove(mesh)
 mesh.geometry.dispose()
 }
 d.meshes=null
 }
 }
 for(const d of districts.values()){
 const distance=Math.hypot(X-d.x,N-d.n)
 if(distance<(mobile?560:680)&&!d.mesh){
 if(!defer(d,distance-490))buildDistrict(d)
 }else if(distance>(mobile?630:810)&&d.mesh){
 scene.remove(d.mesh)
 d.mesh.geometry.dispose()
 d.mesh.material.dispose()
 d.mesh=null
 }
 }
 if(next)buildDistrict(next)
 for(const mesh of streetProps){
 const {center,radius}=mesh.boundingSphere
 mesh.visible=!mobile||Math.hypot(X-center.x,N+center.z)<360+radius
 }
 }
 function registerLot(shape,coords){
 let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity
 for(let k=0;k<coords.length;k+=2){
 left=Math.min(left,coords[k]);right=Math.max(right,coords[k])
 low=Math.min(low,coords[k+1]);high=Math.max(high,coords[k+1])
 }
 for(let i=cell(left-3);i<=cell(right+3);i++)
 for(let j=cell(low-3);j<=cell(high+3);j++){
 const key=i+','+j
 if(!lots.has(key))lots.set(key,[])
 lots.get(key).push(shape)
 }
 }
 const details=new Map()
 for(const item of data.details){
 const key=item.x+','+item.n
 if(!details.has(key))details.set(key,[])
 details.get(key).push(item)
 }
 for(const [index,row] of data.buildings.entries()){
 let [h,...coords]=row
 const detail=details.get(coords[0]+','+coords[1])?.find(d=>d.nextX===undefined||d.nextX===coords[2])
 const style=detail?.style
 if(style==='skip')continue
 const palette=data.colors[index]
 let ring,bottom
 function outline(){
 if(ring)return ring
 ring=[]
 for(let i=0;i<coords.length;i+=2)ring.push(new T.Vector2(coords[i],coords[i+1]))
 if(T.ShapeUtils.isClockWise(ring))ring.reverse()
 return ring
 }
 // 市役所駐車場。電車通りと脇道の角を原点に、脇道から入る。
 if(style==='garage'){
 prepare()
 const [x,n,X,N]=coords,a=Math.atan2(n-N,x-X)
 const put=local([x,n,a],foundation)
 function point(u,d){
 return new T.Vector2(x+u*Math.cos(a)+d*Math.sin(a),n+u*Math.sin(a)-d*Math.cos(a))
 }
 // 建物の角を全階で後退させる。奥の壁は元の側面につなぐ。
 ring=[point(-10,0)]
 for(let i=2;i<coords.length;i+=2)ring.push(new T.Vector2(coords[i],coords[i+1]))
 ring.push(point(.4,10),point(-10,10))
 if(T.ShapeUtils.isClockWise(ring))ring.reverse()
 for(let y=0;y<h;y+=4.5){
 band(y+2,0x604d50)
 band(y+4,0x394f60)
 band(y+4.5,0x493c40)
 }
 roof()
 put(-5,.02,5,10,.04,10,0x65676b)
 const bay=point(-5,6)
 garageBays.push([bay.x,bay.y,a+Math.PI/2])
 for(const k of [-1,1]){
 put(-5,.08,6+k*2.5,6,.02,.14,0xffffff)
 put(-5+k*3,.08,6,.14,.02,5,0xffffff)
 }
 // 石積みの上に低い生け垣。角で脇道側に折り返す。
 function hedge(u,d,length,side){
 for(let i=0;i<length;i++){
 const e=u+(side?0:i),b=d+(side?i:0)
 for(let j=0;j<3;j++)
 put(e,.13+j*.26,b,side?1.15:.98,.25,side?.98:1.15,[0x77736b,0x625f59,0x88847b][(i+j*2)%3])
 put(e,1.03,b,1.16,.56,1.16,i%3?0x426332:0x53773a)
 put(e,1.29,b,1.35,.55+.1*(i%3),1.15,i%2?0x466f36:0x53773a,leaf)
 }
 }
 hedge(-9.5,.8,10,false)
 hedge(-.5,1.8,2,true)
 const sign=point(-.5,2)
 put(-.5,1.55,2,.11,3.1,.11,0x92979a)
 for(const angle of [a+Math.PI/2+.55,a-Math.PI/2+.55])
 namePanel('P',sign.x,sign.y,angle,foundation,3.1,1.2,1.35,true)
 // 石垣も車と歩行者の判定に含める。
 const wall=[point(-10,0),point(0,0),point(0,3.3),point(-1.1,3.3),point(-1.1,1.4),point(-10,1.4)]
 registerLot(()=>wall,coords)
 }
 // 下通などのアーケードは道路を覆う屋根。
 if(style!=='roof')registerLot(outline,coords)
 if(style==='garage')continue
 const wall=[0xe2d7c5,0xaec5d0,0xf1eee6,0xb9b8ad,0xcd9d86][Math.floor(palette/4)]
 const trim=[0xc85344,0x159399,0xe9a434,0x3461aa][palette%4]
 function prepare(){
 const levels=outline().map(p=>ground(p.x,p.y))
 foundation=Math.max(...levels)
 bottom=Math.min(...levels)-foundation-.6
 }
 function ordinary(){
 band(2.95,0x27435a);band(3.5,trim)
 for(let y=4.5;y<h-1.5;y+=3.5){band(y,wall);band(y+1.45,0x54738a)}
 band(h-.35,wall);band(h,0xe7ebed)
 }
 function roof(){
 for(const tri of T.ShapeUtils.triangulateShape(ring,[]))
 face(0xe7ebed,...tri.map(i=>[ring[i],h]))
 }
 // PLATEAU 熊本市2022の東棟。地上輪郭を屋根まで保つ。
 if(style==='sakura'){
 prepare()
 const startVertex=vertices.length
 const glass=0x285772,ivory=0xfff4dc
 band(3.9,glass);band(4.6,ivory);band(5,0x548935)
 band(h-1,glass);band(h-.35,ivory);band(h,0x548935)
 for(const tri of T.ShapeUtils.triangulateShape(ring,[]))
 face(0x83ab56,...tri.map(i=>[ring[i],h]))
 // 東面の曲線に沿う庇と植栽。短い辺は壁の帯だけ残す。
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length],w=a.distanceTo(b)
 if(a.x<-843||b.y<=a.y||w<4)return
 const edge=local([a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)],foundation)
 for(const y of [4.25,h-.65])edge(w/2,y,.6,w+.4,.45,2,ivory)
 for(let x=2;x<w;x+=4)edge(x,h+.4,-1.4,3.6,1.8,3,0x478635,crown)
 })
 // 広場から見て左が住宅、右がホテル。上層の幅と奥行きは概略。
 const front=local([-839.7,-270,1.41],foundation)
 // 両棟をつなぐ低層部と屋上庭園。
 front(44,14,-48,118,10,47,ivory,distant)
 for(const y of [11,16])front(44,y,-48,118.4,3.2,47.5,glass,distant)
 front(44,19,-48,119,.6,48,0x79a752,distant)
 for(let i=-10;i<=100;i+=6)front(i,20,-27,5,2.8,4,0x478635,crown)
 for(const [x,z,w,d,top,housing] of [[4,-42,46,28,59.9,true],[83,-47,39,26,51,false]]){
 front(x,(19+top)/2,z,w,top-19,d,housing?0x657481:glass,distant)
 for(let y=21;y<top;y+=3.8)
 front(x,y,z,w+1,housing?1.25:.46,d+(housing?3:1),ivory,distant)
 for(let i=-3;i<=3;i++)
 front(x+i*w/7,(19+top)/2,z+d/2,housing?1.1:.4,top-19,1,ivory,distant)
 front(x,top-.45,z,w+1,.9,d+1,ivory,distant)
 }
 // 花畑広場側。舗装は地形に沿わせ、道路より低くする。
 front(10,-.08,39,52,.06,80,0xd4c6ae,paving)
 for(let i=-14;i<=34;i+=6)front(i,-.04,39,.15,.02,80,0xb4a58f,paving)
 front(10,-.025,38,8,.02,78,0xf1e5cc,paving)
 const tree=local([-839.7,-270,1.41])
 for(const i of [-10,26])for(const z of [15,29]){
 tree(i,.32,z,4,.64,7,ivory)
 tree(i,1.9,z,.36,3.8,.36,0x77543b)
 tree(i,4,z,4,4.6,4,0x519747,crown)
 }
 front(8,1.95,2,19,3.9,4.4,0x122939)
 for(let i=2;i<=14;i+=3){
 front(i,1.6,4.26,2.8,3.2,.1,0x5896ab)
 front(i,1.6,4.35,.12,3.2,.12,ivory)
 }
 front(8,3.95,5,22,.45,7,ivory)
 front(8,3.65,8.3,21,.16,.18,0xffc457)
 for(const i of [-1,17])front(i,1.8,7,.36,4,.36,ivory)
 clearVertices.push(...vertices.splice(startVertex))
 clearColors.push(...colors.splice(startVertex))
 continue
 }
 // 電車通りに長い正面を向ける市役所。低層部の上に窓の連なる本庁舎を置く。
 if(style==='hall'){
 prepare()
 const hall=local([-470,123,.916],ground(-470,123)),stone=0xdedbd0,glass=0x35546a
 hall(0,5,0,106,14,43,stone,distant)
 for(const y of [3,8])hall(0,y,0,106.3,3.4,43.3,glass,distant)
 hall(0,35,2,83,46,32,stone,distant)
 for(let i=0;i<12;i++)hall(0,14+i*3.7,2,83.3,2.3,32.3,glass,distant)
 for(let i=-6;i<=6;i++)hall(i*6.8,35,2,1.4,46,33,stone,distant)
 hall(0,58,2,85,2,34,0xc3c6c4,distant)
 hall(-9,62,2,34,6,18,stone,distant)
 hall(0,5,-23,30,1,10,stone,distant)
 for(const x of [-13,-6,6,13])hall(x,2.5,-26,1,5,1,stone,distant)

 // 車道より低い舗装を既存の歩道の下まで延ばす。
 hall(0,-.08,-29,136,.12,22,0xc4c3bb,paving)
 for(let x=-66;x<=66;x+=6)hall(x,-.02,-28,.06,.02,15,0x918f89,paving)
 for(const z of [-25,-30,-35])hall(0,-.02,z,136,.02,.08,0x918f89,paving)
 hall(0,.005,-29,9,.04,15,0xdad7ce,paving)
 for(const x of [-54,-42,-30,-18,18,30,42,54]){
 hall(x,.17,-33,3,.36,2.4,0x918d83)
 hall(x,.36,-33,2.7,.08,2.1,0x516d42)
 hall(x,2,-33,.38,4,.38,0x77543b)
 hall(x,5,-33,5,5.6,4.6,Math.abs(x)%24===6?0x508c48:0x367947,leaf)
 const seat=x-Math.sign(x)*4
 for(const side of [-1,1])hall(seat+side,.23,-33,.16,.5,.55,0x424d50)
 hall(seat,.52,-33,2.6,.14,.62,0xa26739)
 hall(seat,.85,-32.74,2.6,.55,.12,0xa26739)
 }
 // 熊本市役所前。庁舎側の線路に沿うホームと黄色い縁、上屋。
 const platform=local([-503,157.59,Math.atan2(51.52,39.46)])
 platform(18,.18,2.45,22,.36,1.9,0xa8a59d)
 platform(18,.375,1.83,22,.03,.28,0xffc32d)
 for(const x of [11,18,25])platform(x,1.7,3.15,.14,2.8,.14,0x394d55)
 platform(18,3.13,2.43,16,.18,2,0xe6e6dc)
 platform(18,3.1,3.44,16,.22,.08,0x138575)
 const a=Math.atan2(51.52,39.46)
 for(const side of [-1,1]){
 const p=arcadePoint([-503,157.59,a],18+side*7.8,0,2.43)
 stopPanel('市役所前',p.x,-p.z,a+side*Math.PI/2,ground(p.x,-p.z),3.22)
 }
 continue
 }
 if(style==='hidden')continue // 庁舎に重なる旧図形
 // 石垣の内側の建物は天守と城郭に置き換える。
 if(data.castle&&coords[0]>-790&&coords[0]<-530&&coords[1]>240&&coords[1]<520)continue
 if(style==='roof')continue
 if(style==='ginbashi'){
 prepare()
 const [x,n,X,N]=coords,a=Math.atan2(N-n,X-x),w=Math.hypot(X-x,N-n)
 const put=local([x,n,a],foundation),street=local([x,n,a])
 const depth=13.51
 put(w/2,(8+bottom)/2,-depth/2,w,8-bottom,depth,0xe1ddd4)
 put(w/2,(h+8)/2,-7.5,16,h-8,11,0xd4b8a8)
 // 模様と文字は看板と同じ一枚面に描き、石や格子ごとの立体を作らない。
 function facade(u,y,z,width,height,angle,pixels,rows,draw){
 const canvas=document.createElement('canvas')
 canvas.width=pixels;canvas.height=rows
 const c=canvas.getContext('2d')
 draw(c)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 const panel=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}))
 panel.rotation.y=a+angle
 panel.position.set(x+u*Math.cos(a)+z*Math.sin(a),foundation+y,-n-u*Math.sin(a)+z*Math.cos(a))
 scene.add(panel)
 }
 function lower(c,front){
 c.fillStyle='#56565a';c.fillRect(0,0,1024,512)
 c.strokeStyle='#fffef3';c.lineWidth=11
 for(let i=-180;i<1200;i+=119)for(const d of [-1,1]){
 c.beginPath();c.moveTo(i,0);c.lineTo(i+d*143,282);c.stroke()
 }
 for(let j=0;j<23;j++)for(let i=-1;i<17;i++){
 c.fillStyle=['#343940','#8b9094','#d1d1cb','#686d71','#484b50'][(i*7+j*j+13+j*i)%5]
 c.fillRect(i*64+j*23%64,282+j*10,63,9)
 }
 if(!front)return
 c.fillStyle='#211f23';c.fillRect(318,341,386,171)
 c.fillStyle='#59443b'
 for(let i=0;i<9;i++)c.fillRect(329+41*i,354,34,74)
 c.fillStyle='#48494a';c.fillRect(309,273,404,73)
 c.fillStyle='white';c.textAlign='center'
 c.font='bold 23px sans-serif';c.fillText('HOTEL',511,296)
 c.font='bold 46px sans-serif';c.fillText('GINBASHI',511,339,390)
 }
 facade(w/2,4,.03,w,8,0,1024,512,c=>lower(c,true))
 facade(-.03,4,-depth/2,depth,8,-Math.PI/2,1024,512,c=>lower(c,false))
 facade(w/2,(8+h)/2,-1.97,16,h-8,0,512,768,c=>{
 c.fillStyle='#d4b8a8';c.fillRect(0,0,512,768)
 c.fillStyle='#e0ded8';c.fillRect(112,0,288,768)
 c.fillStyle='#83848b';c.fillRect(204,0,62,768)
 c.fillStyle='#cb948c';c.fillRect(144,0,60,768)
 c.strokeStyle='#f6dfd3'
 for(let y=0;y<800;y+=55){
 c.beginPath()
 for(let t=0;t<22;t+=.15)c.lineTo(174+t*1.25*Math.cos(t),y+t*1.25*Math.sin(t))
 c.stroke()
 }
 for(let y=30;y<751;y+=126)for(const u of [32,432]){
 c.fillStyle='#352e31';c.fillRect(u,y,48,62)
 c.fillStyle='#525671';c.fillRect(u+4,y+4,40,54)
 }
 })
 street(w/2,.07,3.65,w+3,.14,7.3,0xb77965,paving)
 for(const u of [2,17]){
 street(u,.23,6.45,2.6,.21,.84,0x988a7b)
 street(u,.51,6.45,2.5,.44,.77,0x51783b,leaf)
 }
 street(-.5,.45,.1,.13,.9,.13,0xf0eee6)
 for(const y of [.45,.8])street(-.925,y,.1,.95,.12,.12,0xf0eee6)
 for(const z of [.1,-2.4,-4.9,-7.4])street(-1.35,.45,z,.13,.9,.13,0xf0eee6)
 for(const y of [.45,.8])street(-1.35,y,-3.65,.12,.12,7.65,0xf0eee6)
 continue
 }
 // 鶴屋本館の通町筋側の西端と東端。
 const tsuruya=style==='tsuruya'
 // 店先は元の輪郭の辺に沿わせる。通り側が正の奥行き。
 const fronts=style==="shops"?[]:null
 if(style==='shops')for(const [edge,kind] of detail.fronts){
 const i=edge*2,j=(i+2)%coords.length
 const x=coords[i],n=coords[i+1],dx=coords[j]-x,dn=coords[j+1]-n
 const length=Math.hypot(dx,dn),angle=Math.atan2(dn,dx)
 const put=local([x,n,angle])
 const count=Math.max(1,Math.round(length/5)),w=length/count
 const glass=kind==='glass'
 // 張り出す部分だけ既存の街路の部品にまとめる。
 for(let k=0;k<count;k++){
 const u=(k+.5)*w
 if(!glass&&k%3!==1){
 put(u,2.88,.33,w-.14,.14,.74,0x742f38)
 put(u,2.76,.68,w-.14,.21,.09,0xb84550)
 }
 }
 if(kind==='pots'||kind==='bench'){
 // 長い列では中央の店の脇にも鉢をまとめ、入口を空ける。
 for(const start of length>25?[0,Math.floor(count/2)*w-1.9]:[0]){
 for(let k=0;k<3;k++){
 const u=start+.48+k*.52
 put(u,.22,.38,.42,.42,.44,k===1?0x92624a:0xbeb19a)
 put(u,.55,.38,.7,k===1?1.04:.62,.64,k===1?0x385e37:0x629044,leaf)
 }
 }
 if(kind==='bench'){
 for(const u of [2.3,3.6])put(u,.25,.43,.09,.5,.46,0x414044)
 put(2.95,.51,.43,1.65,.09,.48,0xae7b55)
 put(2.95,.75,.22,1.65,.4,.08,0x976747)
 }
 const end=length>25?w*Math.ceil(count/2)-.28:length-.54
 put(end,4.4,.47,.22,8.8,.22,0x636066)
 put(end,.92,.47,.25,1.16,.25,0x272633)
 for(const y of [.5,.91,1.32])put(end,y,.47,.26,.2,.26,0xe9aa36)
 put(end,7.7,.47,1.45,.1,.14,0x454452)
 }
 // 窓枠・入口・文字のない看板は近くの街区でだけ一枚面を張る。
 fronts.push(()=>{
 function panel(u,y,width,height,z,color){
 const point=t=>new T.Vector2(x+(dx*t+dn*z)/length,n+(dn*t-dx*z)/length)
 const a=point(u),b=point(u+width),top=y+height
 face(color,[a,y],[b,y],[b,top],[a,y],[b,top],[a,top])
 }
 for(let k=0;k<count;k++){
 const u=k*w
 panel(u,-.45,w,4.05,.032,k%2?0x866855:0xc1b9ac)
 panel(u+.19,.19,w-.38,2.48,.05,glass?0x7995a0:0x425667)
 panel(u+.32,.02,1.16,2.59,.072,0x242c32)
 panel(u+.41,.41,.97,2.05,.09,0x394c56)
 for(const t of [1.51,w*.68])panel(u+t,.18,.08,2.51,.08,0xccc8bd)
 panel(u+1.59,1.87,w-1.8,.055,.09,0xbcbab2)
 if(glass)continue
 const signWidth=k%3===1?w*.65:w-.24
 panel(u+.12,2.94,signWidth,.6,.1,[0xf2e2ba,0x405283,0xe1d3c6][k%3])
 if(k%3===2)continue
 for(let t=0;t<3;t++)panel(u+.19+t*.38,3,.36,.47,.12,[0xe3af42,0x984044,0x577a50][(k+t)%3])
 }
 })
 }
 function band(top,color){
 top=Math.min(top,h)
 if(top<=bottom)return
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length]
 face(color,[a,bottom],[b,bottom],[b,top],[a,bottom],[b,top],[a,top])
 })
 bottom=top
 }
 if(style==='dealer'){
 prepare()
 band(4,0x203749);band(h,0xffba32)
 const a=Math.atan2(coords[7]-coords[5],coords[6]-coords[4])
 const X=(coords[6]+coords[4])/2,N=(coords[7]+coords[5])/2
 const shop=local([X,N,a],foundation)
 for(const u of [-4.8,0,4.8])shop(u,2,.15,.32,4,.32,0xf3f5ed)
 for(let i=1;i<9;i++)shop(-2.4,i*.4,.12,4.4,.34,.18,0x7992a1)
 shop(0,4,.6,10,.25,1.4,0xffba32)
 namePanel('ディーラー',X,N,a,foundation,5,9,1.7,true)
 // 両方向から読める袖看板
 shop(-4,3,1.6,.25,6,.25,0x193249)
 for(const side of [-1,1])namePanel('車庫',X-4*Math.cos(a)+1.6*Math.sin(a),N-4*Math.sin(a)-1.6*Math.cos(a),a+side*Math.PI/2,foundation,7,3,2,true)
 }else if(style==='prefecture'){
 const startVertex=vertices.length
 prepare()
 const {x,n,floors,stone}=detail
 h=floors*4
 for(let i=0;i<floors;i++){
 band(i*4+1,stone)
 band(i*4+3.25,i?0x456178:0x263f50)
 }
 band(h,stone)
 if(detail.main){
 // 本館南面。県庁通からのプロムナードは空け、玄関にだけ庇を出す。
 const a=Math.atan2(coords[7]-n,coords[6]-x),front=local([x,n,a],foundation)
 for(let i=0;i<=24;i++)front(i*5,h/2,0,.65,h,.8,stone,distant)
 front(33,4.5,3,24,.7,6,stone,distant)
 for(const i of [23,43])front(i,2.2,5,.7,4.4,.7,stone,distant)
 namePanel('熊本県庁',x+60*Math.cos(a)+.6*Math.sin(a),n+60*Math.sin(a)-.6*Math.cos(a),a,foundation,14,39,8).material.fog=false
 }
 roof()
 clearVertices.push(...vertices.splice(startVertex))
 clearColors.push(...colors.splice(startVertex))
 continue
 }else if(style==='post'){
 prepare()
 namePanel(post.name,-1293.1,-266.55,Math.atan2(-46.1,-21.4),foundation,7,23,4)
 namePanel(post.name,-1280.55,-300.5,Math.atan2(-21.8,46.5),foundation,7,23,4)
 }
 if(style==='hospital'){
 prepare()
 // 福田病院の南棟は道と平行なので、西から見える袖看板も付ける。
 if(detail.sideSign){
 local([-1337,-249.9,0],foundation)(0,9.2,.45,.28,1,.95,0x697987)
 namePanel(fukuda.name,-1337,-252.9,-Math.PI/2,foundation,9.2,4.4,1.65)
 }
 const white=0xf6faf9,glass=0x41738a,teal=0x007c81
 band(4,white);band(4.45,teal);band(h,white)
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length],w=a.distanceTo(b)
 const put=local([a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)],foundation)
 for(let j=2;j<w-1.4;j+=4)
 for(let y=6;y<h-1;y+=3.6)put(j,y,.04,2.65,1.7,.12,glass,distant)
 })
 for(const [e,b,E,B] of detail.doors){
 const a=Math.atan2(B-b,E-e),x=(e+E)/2,n=(b+B)/2
 const put=local([x,n,a],foundation)
 put(0,1.8,.15,10,3.6,.4,glass)
 for(const j of [-5,-2,0,2,5])put(j,1.8,.4,.22,3.6,.3,white)
 put(0,3.65,1.6,12,.55,3.6,teal)
 for(const j of [-5,5])put(j,1.8,3,.4,3.6,.4,white)
 namePanel(detail.name,x,n,a,foundation,6.4,detail.width,3.6)
 }
 }else if(style==='bank'){
 prepare()
 // 熊本支店。西の道路沿いの辺を基準に窓と看板を配置。
 const [e,b,E,B]=coords,a=Math.atan2(B-b,E-e),x=(e+E)/2,n=(b+B)/2
 const front=local([x,n,a],foundation),stone=0xb4a38c,glass=0x294861,bronze=0x655546
 band(3.8,glass);band(4.2,bronze);band(11.6,stone)
 for(let y=11.6;y+3<h;y+=3.6){band(y+2.3,glass);band(y+2.55,bronze);band(y+3.6,stone)}
 band(h,stone)
 for(let i=-10;i<=10;i+=2){
 front(i,1.9,0,.18,3.8,.24,bronze)
 front(i,(11.6+h)/2,0,.32,h-11.6,.28,stone)
 }
 // 庇の下のガラス入口
 front(0,1.65,.18,5.8,3.3,.12,0x466378)
 for(const u of [-2.9,0,2.9])front(u,1.65,.28,.13,3.3,.15,bronze)
 front(0,3.3,.28,6,.15,.15,bronze)
 front(0,3.8,.8,7,.24,1.8,bronze)
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=160
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#103561';ctx.fillRect(0,0,1024,160)
 ctx.fillStyle='#e5b85b';ctx.fillRect(0,151,1024,9)
 ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='bold 120px sans-serif'
 ctx.fillText(jfc.name,512,80)
 const ink=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)})
 function panel(angle,offset,y,w,height){
 const sign=new T.Mesh(new T.PlaneGeometry(w,height),ink)
 sign.rotation.y=angle
 sign.position.set(x+offset*Math.sin(a)+.17*Math.sin(angle),foundation+y,-n+offset*Math.cos(a)+.17*Math.cos(angle))
 scene.add(sign)
 }
 front(0,9.8,.1,21,3.3,.3,bronze)
 panel(a,.1,9.8,21,3.3)
 front(0,6,3,.3,1.25,6,bronze)
 for(const side of [-1,1])panel(a+side*Math.PI/2,3,6,6,1.25)
 }else if(style==='hotel'||style==='eastHall'||style==='corner'){
 // びぷれす熊日会館、鶴屋東館、水道町南東角。輪郭は反時計回りなので外側は +Z。
 prepare()
 const hotel=style==='hotel',eastHall=style==='eastHall'
 const stone=hotel?0xe7e3df:eastHall?0xc6ae93:0x979fa5
 const glass=hotel?0x374754:eastHall?0x69909b:0x31566c
 const sill=0xf6f2e8
 band(4.4,0x233747);band(5,stone);band(9,glass);band(10,sill)
 if(hotel){band(16,stone);band(17,sill)}
 if(eastHall){band(34,stone);band(36,sill);band(h-1,glass)}
 band(h-1,stone);band(h,sill)
 ring.forEach((a,i)=>{
 const b=ring[(i+1)%ring.length],w=a.distanceTo(b)
 if(w<5)return
 const edge=local([a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)],foundation)
 const front=hotel?a.x===-233.5:eastHall?a.x===-45:a.x===24.7
 const bays=Math.max(1,Math.round(w/(hotel?4.1:eastHall?6:3.3))),step=w/bays
 for(let j=0;j<bays;j++){
 const u=(j+.5)*step
 edge(j*step,5,.15,.45,10,.45,sill)
 if(hotel){
 edge(u,7,.25,step-.5,1,.32,0x985c41)
 edge(u,9.6,.4,step,.25,.95,0x53545a)
 for(let y=20;y<h-2;y+=3.65)edge(u,y,.1,1.85,2.15,.24,glass)
 }else if(eastHall){
 edge(u,22,.12,step*.26,24,.3,0x42616e)
 edge(j*step,22,.3,.6,25,.7,sill)
 edge(j*step,h-12,.1,.16,22,.3,stone)
 }else for(let y=12;y<h-1;y+=3.6)edge(u,y,.08,step-.38,1.95,.22,glass)
 }
 if(eastHall){
 for(let y=37;y<h;y+=1.6)edge(w/2,y,.2,w,.14,.45,0xacc3c5)
 for(const y of [17,25,33])edge(w/2,y,.2,w,.28,.52,sill)
 }
 if(front){
 const u=w/2,span=Math.min(w,hotel?18:13)
 edge(u,4.6,1.3,span,.55,3,hotel?0x454446:sill)
 edge(u,2.1,.24,span*.68,4.2,.54,glass)
 for(const t of [-2,-1,0,1,2])edge(u+t*span*.17,2.1,.55,.12,4.2,.15,sill)
 edge(u,h+1.65,-7,span*.7,3.3,8,stone)
 edge(u,h+3.4,-7,span*.73,.28,8.3,sill)
 }
 })
 }else if(tsuruya){
 prepare()
 const [x,n]=coords,dx=coords.at(-2)-x,dn=coords.at(-1)-n
 const front=local([x,n,Math.atan2(dn,dx)],foundation),w=Math.hypot(dx,dn)
 const ivory=0xf4e7ce,stone=0xd0b69b,glass=0x284054
 band(6,glass);band(h,ivory)
 for(let y=9;y<h-2;y+=5.1){
 front(w/2,y,-.22,w,2.95,.5,glass)
 front(w/2,y-1.7,-.55,w,.42,1.15,stone)
 }
 for(let a=1;a<w;a+=3.5)front(a,22,-.54,.48,32,.54,ivory)
 for(const u of [4,39,55,w-4])front(u,23,-.83,6,34,1.8,ivory)
 front(w/2,h,-.45,w,1,1.5,ivory)
 // 西端の縦幕。写真の色順を参考に文字は入れない。
 ;[0xf7f4e8,0xf39237,0x3464bd,0xe9c744,0x9e2842,0x2c4488].forEach((color,i)=>{
 const u=9+i*3.2
 front(u,23,-1.24,2.9,28,.16,color)
 for(const y of [11,34])front(u,y,-1.34,2.5,.4,.05,ivory)
 })
 const dial=new T.CylinderGeometry(.5,.5,1,32).rotateX(Math.PI/2)
 front(4,32,-1.9,5,5,.3,0x544839,dial)
 front(4,32,-2.1,4.6,4.6,.2,0xfff6dd,dial)
 for(let i=0;i<12;i++)front(4+1.91*Math.sin(i*Math.PI/6),32+1.91*Math.cos(i*Math.PI/6),-2.24,.2,.2,.08,glass)
 front(4,32.8,-2.28,.16,1.75,.08,glass)
 front(4.6,32,-2.28,1.3,.18,.08,glass)
 // 通町筋側。二つの既存の庇の下にガラス扉、間に飾り窓。
 for(const u of [12,w-12]){
 front(u,2.15,-.4,13,4.3,.9,0x446074)
 for(let j=-6;j<=6;j+=2)front(u+j,2.1,-.92,.13,4.2,.18,0xe6ce9d)
 }
 for(let u=24;u<w-21;u+=5){
 front(u,2.1,-.23,4.3,3.65,.5,0x587686)
 front(u,3.83,-.54,4.2,.14,.24,0xffe3a2)
 front(u,.6,-.54,4.2,.4,.24,stone)
 }
 const angle=Math.atan2(dn,dx)
 // 鶴屋前の乗り場。弧に沿う短い梁を一つの形にまとめて繰り返す。
 const opening=new T.BufferGeometry(),points=[],indices=[]
 for(let i=0;i<=10;i++){
 const u=i-5,y=5.6-.084*u*u,k=i*4
 points.push(u,y,0,u,6,0,u,y,.5,u,6,.5)
 if(i)indices.push(k-4,k-3,k,k,k-3,k+1,k-2,k+2,k-1,k-1,k+2,k+3,k-4,k,k-2,k-2,k,k+2)
 }
 opening.setAttribute('position',new T.Float32BufferAttribute(points,3))
 opening.setIndex(indices)
 opening.computeVertexNormals()
 const span=w/11
 front(w/2,6.2,-2.1,w,.55,4.2,ivory)
 front(w/2,.08,-2.5,w,.14,5,0x996f60,paving)
 for(let i=0;i<=11;i++){
 const u=i*span
 front(u,1.9,-3.9,.92,3.8,.9,stone)
 front(u,3.4,-3.9,1.4,.48,1.1,ivory)
 if(i<11)front(u+span/2,0,-4.4,span/10,1,1.4,ivory,opening)
 }
 for(const u of [36,66]){
 front(u,1.55,-4,.12,3,.12,0x465655)
 stopPanel('通町筋',x+u*Math.cos(angle)-4*Math.sin(angle),n+u*Math.sin(angle)+4*Math.cos(angle),angle+Math.PI,foundation,2.9)
 }
 front(47,.91,-3.9,.88,1.6,.64,0xc52420)
 front(47,1.45,-4.23,.57,.12,.04,0x452e29)
 for(const u of [44,53,74,84]){
 front(u,.4,-3.8,1.6,.55,.7,stone)
 front(u,1,-3.8,1.7,1.1,.85,0x427344,leaf)
 }
 function storeName(u,y,z,width){
 namePanel('鶴屋',x+u*Math.cos(angle)-z*Math.sin(angle),n+u*Math.sin(angle)+z*Math.cos(angle),angle+Math.PI,foundation,y,width,width*.45).material.fog=false
 }
 const tower=w*.62
 front(tower,h+5,10,16,10,15,ivory)
 front(tower,h+10,10,16.4,8,15.4,0xc52324)
 front(tower,h+14,10,16.7,.4,15.7,stone)
 storeName(tower,h+10,-2.1,15)
 for(const side of [-1,1]){
 const u=tower+side*8.32
 namePanel('鶴屋',x+u*Math.cos(angle)+10*Math.sin(angle),n+u*Math.sin(angle)-10*Math.cos(angle),angle+side*Math.PI/2,foundation,h+10,14,6.5).material.fog=false
 }
 }else{
 const x=Math.floor(coords[0]/200)*200+100,n=Math.floor(coords[1]/200)*200+100
 const key=gridKey(x,n)
 if(!districts.has(key))districts.set(key,{x,n,buildings:[],outlines:[]})
 districts.get(key).outlines.push(outline)
 districts.get(key).buildings.push(()=>{prepare();ordinary();roof();if(fronts)for(const draw of fronts)draw()})
 continue
 }
 roof()
 }
 // 出発地点は restart で決まる。遠方の輪郭だけを短い空き時間に回す。
 function finishDistricts(X,N){
 const distance=d=>Math.hypot(d.x-X,d.n-N)
 const queue=[...districts.values()].sort((a,b)=>distance(b)-distance(a))
 function next(){
 const end=performance.now()+3
 do{
 const d=queue.pop()
 for(const outline of d.outlines)outline()
 d.outlines.length=0
 }while(queue.length&&performance.now()<end)
 if(queue.length)schedule()
 }
 function schedule(){
 if(window.requestIdleCallback)requestIdleCallback(next,{timeout:250})
 else setTimeout(next,32)
 }
 if(queue.length)schedule()
 }
 function drawFaces(fog){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,fog}))
 scene.add(mesh)
 vertices.length=colors.length=0
 return mesh
 }
 foundation=0
 drawFaces(true)
 vertices.push(...clearVertices)
 colors.push(...clearColors)
