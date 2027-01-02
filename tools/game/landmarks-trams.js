 // 上通と下通。判定と歩行者には従来の中心線と幅を使う。
 const roundPost=new T.CylinderGeometry(.5,.5,1,16)
 const limestone=0xe3dfd1,bronze=0x465655
 const busWheel=new T.CylinderGeometry(.5,.5,1,16).rotateZ(Math.PI/2)
 // 鶴屋前の西行き。車輪と窓枠も静物と同じ一括描画に入れる。
 for(let i=0;i<3;i++){
 const e=-209+13*i,n=70-(e+209)*.332-2.1
 const put=local([e,n,1.25],ground(e,n))
 const stripe=[0x2279ae,0xc74138,0x296f93][i]
 busShape(put,stripe,(side,z)=>{
 const hub=arcadePoint([e,n,1.25],side,.5,z)
 block(hub,1.25,.24,.99,.99,0x191c21,busWheel,ground(e,n))
 })
 }
 function busShape(put,stripe,tire){
 const glass=0x203642
 put(0,1.72,0,2.44,2.62,10.65,0xf7f4e7)
 put(0,2.77,0,2.49,.24,10.72,stripe)
 put(0,3.13,1.1,1.85,.24,4.4,0xe7ebea)
 put(0,.89,0,2.49,.45,10.72,stripe)
 for(const k of [-1,1]){
 put(0,2,k*5.34,2.26,1.18,.05,glass)
 put(0,2.65,k*5.37,1.55,.29,.06,0x171e22)
 put(0,2.65,k*5.41,.84,.08,.02,0xffb750)
 put(0,.6,k*5.37,.45,.22,.04,0x165840)
 put(k*.91,.92,5.38,.29,.22,.06,0xff321b)
 put(k*.91,.92,-5.38,.42,.18,.06,0xfffac8)
 for(let j=-4;j<=4;j++)put(k*1.23,2.05,j*1.15,.05,1.19,1.09,glass)
 for(const z of [-3.22,3.22]){
 tire(k*1.21,z)
 put(k*1.35,.5,z,.04,.36,.36,0x9ea4a8)
 }
 }
 for(const z of [-4.58,.57])put(-1.26,1.49,z,.05,2.3,1.08,glass)
 }
 // 通町筋の向かい側と水道町の東西両側。
 for(const [e,n,a] of [[-206,90,1.25],[-196,86.7,1.25],[-210,63.4,1.25],
 [55,5,1.12],[84.9,-8.1,1.12],[78.2,-33.4,-2.02]]){
 const put=local([e,n,a],ground(e,n))
 for(const z of [-2,2]){
 put(0,1.55,z,.11,2.92,.11,0x464d54)
 put(0,.35,z*.63,.36,.48,.12,0x464d54)
 }
 put(0,3,0,1.75,.16,5.2,0x617079)
 put(0,.62,0,.5,.12,3.2,0x965b36)
 put(0,1.75,2,.75,1.32,.12,0xf9f7ee)
 put(0,2.35,2,.79,.35,.16,0x2479a9)
 for(let j=0;j<5;j++)put(0,2-j*.15,2,.53,.032,.13,0x405568)
 }
 function arcadePoint(frame,x,y,z){
 const [e,n,a]=frame
 return new T.Vector3(x,y,z).applyAxisAngle(vertical,a).add(new T.Vector3(e,0,-n))
 }
 // 円弧の断面を奥に延ばす。天窓と横桟で同じ曲線を共有する。
 function vault(frame,z,length,thick,rib){
 const shape=new T.PlaneGeometry(11,length,16,1)
 const pos=shape.attributes.position
 for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),p=arcadePoint(frame,x,0,z-pos.getY(i))
 pos.setXYZ(i,p.x,ground(p.x,-p.z)+6.5+Math.sqrt(36-x*x)-thick,p.z)
 }
 shape.computeVertexNormals()
 const mat=new T.MeshBasicMaterial({color:rib?0xada797:0xeaf7ff,side:T.DoubleSide,transparent:!rib,opacity:rib?1:.72})
 scene.add(new T.Mesh(shape,mat))
 }
 // 床を地形に沿わせる。上通は板の継ぎ目、下通は同心円の目地。
 function mallFloor(frame,dir){
 const upper=dir<0,w=upper?11:11.8
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=3072
 const c=canvas.getContext('2d')
 c.fillStyle='#bcb6ac';c.fillRect(0,0,768,3072)
 for(let y=0;y<3072;y+=32)for(let x=0;x<768;x+=32){
 c.fillStyle=(x+y)%96?'#dbd6ce':'#d4cfc6'
 c.fillRect(x,y,31,31)
 }
 if(upper){
 c.fillStyle='#47352d';c.fillRect(224,0,320,3072)
 for(let y=0;y<3072;y+=16)for(let x=224;x<544;x+=80){
 c.fillStyle=['#715043','#67473b','#775749','#624638'][(y/16+x/16+Math.floor(y/48))%4]
 c.fillRect(x,y,79,15)
 }
 for(let y=0;y<3072;y+=384){
 c.fillStyle='#bebbb2';c.fillRect(224,y,320,6)
 }
 }else{
 c.lineWidth=2.5;c.strokeStyle='#897568'
 for(let y=0;y<=3264;y+=96)for(let x=(y%192?0:-96);x<=864;x+=192){
 for(let k=1;k<=6;k++){
 const r=k*16
 for(let j=0;j<k*4;j++){
 const a=Math.PI*(1+j/(4*k)),b=a+Math.PI/(4*k)
 c.beginPath();c.arc(x,y,r,a,b);c.arc(x,y,r-16,b,a,true);c.closePath()
 c.fillStyle=['#cab6a5','#e2d7c9','#c1afa0','#ede1cf'][(j+k)%4]
 c.fill();c.stroke()
 }
 }
 }
 }
 const geo=new T.PlaneGeometry(w,44,4,44),p=geo.attributes.position
 for(let i=0;i<p.count;i++){
 const q=arcadePoint(frame,p.getX(i),0,dir*(22+p.getY(i)))
 p.setXYZ(i,q.x,ground(q.x,-q.z)+.075,q.z)
 }
 scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),side:T.DoubleSide})))
 }
 // 店舗・柱は横断する道路の幅だけ空ける。天井と梁は連続させる。
 function opening(frame,x,z,pad){
 const p=arcadePoint(frame,x,0,z)
 return (streetCells.get(cell(p.x)+','+cell(-p.z))||[]).some(road=>
 Math.abs(Math.cos(road.angle-frame[2]))<.82&&distanceSquared(road,p.x,-p.z)<(road.r+pad)**2)
 }
 function shopfronts(frame,dir){
 const upper=dir<0,put=local(frame),edge=upper?5.5:5.8
 const colors=upper?[0x465553,0xb8a28a,0x645955,0x334957]:[0x8d3036,0xd79835,0x23656a,0x393e49]
 mallFloor(frame,dir)
 for(let i=0;i<8;i++)for(const side of [-1,1]){
 const z=dir*(i+.5)*5.5,x=side*edge
 if(opening(frame,x,z,2.8))continue
 const trim=colors[(i+(side+1))%4]
 put(x,4.5,z,.2,9,5.5,limestone)
 put(x-side*.13,1.72,z,.12,3.35,5.2,0x344854)
 put(x-side*.15,5.9,z,.14,2.65,4.94,0x596972)
 for(const d of [-2,-1,0,1,2]){
 put(x-side*.24,1.6,z+d,.07,3.1,.075,bronze)
 put(x-side*.23,2.93,z+d,.08,.12,.81,0xffedbf)
 if(d!==0)put(x-side*.23,1.19,z+d,.08,1.39,.84,d%2?0xbda68a:0x977966)
 }
 put(x-side*.35,3.79,z,.67,.72,5.26,trim)
 put(x-side*.5,3.38,z,.36,.08,5.16,0xffecc4)
 put(x-side*.28,4.55,z-dir*2,.55,8.95,.55,limestone,roundPost)
 put(x-side*.28,.38,z-dir*2,.59,.76,.59,bronze,roundPost)
 put(x-side*.8,5.25,z+dir*1.9,.89,1.72,.18,trim)
 for(let j=-1;j<=1;j++)put(x-side*.8,5.25+j*.38,z+dir*1.9,.48,.14,.21,0xfff2d9)
 for(let j=-1;j<=1;j++)put(side*4.28,8.14,z+j*1.75,.43,.13,.43,0xfff6d6,roundPost)
 if(!upper){
 put(side*3.7,7.86,z,.19,.2,5.55,0xffebae)
 put(side*3.7,8.62,z,.09,1.5,.1,bronze)
 }
 }
 }
 function localFromGate(frame,length){
 const p=arcadePoint(frame,0,0,length)
 return local([p.x,-p.z,frame[2]])
 }
 for(const s of malls){
 const frame=[s.x,s.n,s.angle]
 // 下通の最初の屋根は道路中心からずれた既存の門に合わせる。
 const put=!s.upper&&s.setback&&data.arcade
 ?localFromGate(data.arcade,s.len-s.setback):local(frame)
 const end=s.len-s.setback,upper=s.upper
 const bays=Math.ceil(end/6),step=end/bays
 if(upper){
 vault(frame,-end/2,end+.3,0,false)
 for(let i=-4;i<=4;i++){
 const x=i*1.22
 put(x,6.5+Math.sqrt(36-x*x),-end/2,.09,.14,end,0xb9b6ad)
 }
 for(let k=0;k<=bays;k++)vault(frame,-step*k,.22,.09,true)
 for(const side of [-1,1]){
 put(side*5,8.95,-end/2,1.05,.46,end,limestone)
 }
 }else{
 for(let i=-4;i<=4;i++)
 put(i*1.32,10.6-.15*i*i,-end/2,1.36,.38,end+1,0x96cdd9)
 for(const side of [-1,1]){
 put(side*5.6,7.9,-end/2,.8,.65,end,0xf6ead2)
 }
 }
 for(let k=0;k<bays;k++){
 const z=-step*k
 if(!s.setback||end+z>44)for(const side of [-1,1]){
 const x=side*(upper?5.32:5)
 if(!opening(frame,x,z,.35))put(x,4,z,.34,8,.34,0xfaf1de)
 if(opening(frame,x,z-step/2,step/2))continue
 if(upper||!s.setback)put(side*(upper?5.68:5.5),upper?4.4:3,z-step/2,.36,upper?8.8:6,step,upper?0x566168:0x30465a)
 put(x,3.7,z-step/2,1.3,.55,step-.15,(upper?[0x706259,0xa49073,0x456365]:[0xb84b42,0xe9b45e,0x258980])[k%3])
 }
 if(!upper)for(let i=-4;i<=4;i++)put(i*1.32,10.4-.15*i*i,z,1.36,.4,.25,0xfaf6e5)
 }
 if(!upper||!s.setback)continue
 // 電車通り側。左右の石張りの塔の間にガラスと横ルーバー。
 const entrance=[s.x+s.ux*end,s.n+s.un*end,s.angle+Math.PI]
 const [e,n,a]=entrance,base=ground(e,n),gate=local(entrance,base)
 shopfronts(entrance,-1)
 for(let j=0;j<13;j++)gate(0,.04,.5+j,11,.04,.98,j%2?0xbeb8b1:0xc6c1bf)
 gate(0,10.45,-.65,11.8,8,1,0x445962)
 for(let j=-4;j<=4;j++)gate(j*.68,10.38,-.09,.052,7.65,.1,0x96b1b6)
 for(let j=0;j<17;j++)gate(0,7.2+j*.385,.1,5.3,.14,.46,0xc3b8a2)
 for(const side of [-1,1]){
 gate(side*4.45,10.6,0,3.5,8.4,.96,limestone)
 gate(side*5.75,7.4,0,1.1,14.8,1.5,limestone)
 gate(side*4.98,3.26,.42,.66,6.52,.66,bronze,roundPost)
 gate(side*4.98,6,.42,.78,.65,.78,limestone,roundPost)
 for(let j=0;j<12;j++)gate(side*4.45,6.9+j*.65,.77,3.5,.025,.03,0xafa997)
 gate(side*4.45,14.99,0,3.82,.32,1.96,bronze)
 }
 for(let j=-6;j<=6;j++){
 const x=j*1.04,y=6.93-.016*x*x
 gate(x,y,1.51,1.06,.13,3.18,0x91b5b6)
 gate(x,y-.14,1.51,.09,.23,3.21,bronze)
 gate(x,y,3.14,1.06,.21,.15,bronze)
 }
 const letters=document.createElement('canvas')
 letters.width=1024;letters.height=128
 const pen=letters.getContext('2d')
 pen.font='bold 100px serif';pen.textAlign='center'
 Array.from('KAMITORI').forEach((ch,i)=>{
 pen.fillStyle='#69401b';pen.fillText(ch,66+i*128,110)
 pen.fillStyle='#ffc04b';pen.fillText(ch,63+i*128,106)
 })
 const title=new T.Mesh(new T.PlaneGeometry(8.2,1.04),new T.MeshBasicMaterial({map:new T.CanvasTexture(letters),transparent:true}))
 title.rotation.y=a;title.position.copy(arcadePoint(entrance,0,base+7.37,3.25))
 scene.add(title)
 }
 if(data.arcade){
 const [east,north,angle]=data.arcade
 const gate=local(data.arcade)
 shopfronts(data.arcade,1)
 const ivory=0xd5d6d2,steel=0x41474b
 // 左は暗い曲面の外壁、右は角の縦長の窓と明るい外装。
 gate(11,9,2,8.6,18,8.6,0x383a43,roundPost)
 for(let j=0;j<9;j++)gate(11,3.9+j*1.7,2,8.68,.065,8.68,0x20252d,roundPost)
 gate(11,3.55,2,8.98,.7,8.98,ivory,roundPost)
 gate(-10.5,9,1,7,18,5,0xb4b5b8)
 gate(-8.3,10,-1.56,2.4,14,.16,0x53626e)
 for(let j=0;j<5;j++)gate(-8.3,3.6+j*3.1,-1.71,2.6,.15,.22,ivory)
 for(const side of [-1,1]){
 gate(side*10,1.66,-1.92,5.8,3.32,.4,0x28343e)
 gate(side*10,3.24,-2.23,5.95,.6,.58,side>0?0x9b3031:steel)
 for(let i=0;i<5;i++){
 gate(side*(7.6+i*1.2),1.45,-2.17,.09,2.9,.12,ivory)
 gate(side*(7.6+i*1.2),2.74,-2.18,1.08,.11,.14,0xffe0ac)
 }
 }
 for(let i=0;i<8;i++)gate(0,.044,-.4-i*.8,14,.04,.78,i%2?0xd3cac0:0xc8bfb5)
 for(const side of [-1,1]){
 gate(side*6.5,6,0,1,12,2,steel)
 gate(side*6.5,3,-1,.48,6,.12,steel)
 }
 // 庇の下面、縁取り、通りに向かって伸びる梁。
 for(let j=-8;j<=8;j++){
 const x=j*.96,z=-4.45+.024*x*x
 gate(x,5.62,z/2,.98,.52,-z+.2,ivory)
 for(let k=-1;k<=1;k++)gate(x,5.62+k*.17,z-.12,.98,.045,.07,steel)
 gate(x,5.31,z/2,.09,.12,-z,steel)
 if(j%3===0)gate(x,5.26,z+.54,.32,.07,.32,0xfff3c6,roundPost)
 }

 // ガラスと文字を一枚に描き、中央が通り側へ膨らむように曲げる。
 const glass=document.createElement('canvas')
 glass.width=1024;glass.height=512
 const ctx=glass.getContext('2d')
 const sky=ctx.createLinearGradient(0,0,0,512)
 sky.addColorStop(0,'#425360')
 sky.addColorStop(.58,'#9fbabd')
 sky.addColorStop(1,'#315269')
 ctx.fillStyle=sky;ctx.fillRect(0,0,1024,512)
 for(let i=0;i<12;i++){
 const x=i*1024/12
 ctx.fillStyle='rgba(255,255,255,'+(.22*Math.cos(i*.7)**2)+')'
 ctx.fillRect(x,0,86,512)
 ctx.fillStyle='#294554';ctx.fillRect(x,0,6,512)
 ctx.fillStyle='#dcedf2';ctx.fillRect(x+6,0,3,512)
 }
 for(let y=0;y<=512;y+=128){
 ctx.fillStyle='#304b59';ctx.fillRect(0,y-4,1024,8)
 ctx.fillStyle='#e4ebea';ctx.fillRect(0,y,1024,3)
 }
 ctx.textAlign='center'
 ctx.strokeStyle='#143749';ctx.lineWidth=10
 ctx.fillStyle='white'
 function lettering(label,y,font){
 ctx.font=font
 ctx.strokeText(label,512,y)
 ctx.fillText(label,512,y)
 }
 lettering('Shintengai',300,'bold 104px serif')
 lettering('SHIMOTORI',453,'bold 87px sans-serif')
 const facade=new T.PlaneGeometry(14,6,12)
 const points=facade.attributes.position
 for(let i=0;i<points.count;i++){
 const t=points.getX(i)/7
 points.setZ(i,2.8-2*t*t)
 }
 const front=new T.Mesh(facade,new T.MeshBasicMaterial({map:new T.CanvasTexture(glass)}))
 front.rotation.y=angle+Math.PI
 front.position.set(east,9+ground(east,north),-north)
 scene.add(front)
 // 各ガラス面の上端に合わせて笠木を置く。
 for(let i=-6;i<6;i++){
 const t=(2*i+1)/12
 const center=new T.Vector3(7*t,3,2*t*t+2/144-2.8)
 center.applyAxisAngle(new T.Vector3(0,1,0),angle).add(front.position)
 block(center,angle-Math.atan2(4*t,7),Math.hypot(7/6,2*t/3)+.04,.25,.42,ivory,cube,0)
 }
 }

 const taper=new T.CylinderGeometry(.32,.707,1,4).rotateY(Math.PI/4)
 if(data.castle){
 const stoneBase=new T.CylinderGeometry(.52,.707,1,4).rotateY(Math.PI/4)
 const keep=local([...data.castle,.6],0)
 // 石垣は下ほど広く、上ほど急な二段。石の色を面ごとに変え、まとめて描く。
 function terrace(outline,base,height){
 const center=new T.Vector2(...data.castle)
 const ring=outline.map(p=>new T.Vector2(...p))
 const stones=[0x737a7b,0x858987,0x656f76,0x90918b,0x797e82]
 const inset=t=>.15*t*(2-t)
 for(let i=0;i<ring.length;i++){
 const a=ring[i],b=ring[(i+1)%ring.length],count=Math.ceil(a.distanceTo(b)/7)
 const point=(j,t)=>[a.clone().lerp(b,Math.min(1,j/count)).lerp(center,inset(t)),base+t*height]
 const rows=Math.ceil(height/3)
 for(let k=0;k<rows;k++){
 const lo=k/rows,hi=(k+1)/rows
 for(let j=0;j<count;){
 const end=j+(j===0&&k%2?.5:1)
 const color=stones[(i+3*k+Math.floor(j)*2+Math.floor(j*j*3))%stones.length]
 const l=point(j,lo),r=point(end,lo),u=point(end,hi),v=point(j,hi)
 face(color,l,r,u,l,u,v)
 j=end
 }
 }
 face(0x688451,point(0,1),point(count,1),[center,base+height])
 }
 }
 terrace([[-790,347],[-680,252],[-606,206],[-526,268],[-509,380],[-562,505],[-757,527]],-1,31)
 terrace([[-758,399],[-658,312],[-559,388],[-624,487],[-722,502]],30,5)
 // 二の丸の中央は広場のまま、石垣のふもとに木立を置く。
 for(const [e,n] of [[-826,338],[-810,435],[-734,277],[-644,198],[-565,219],[-517,302]]){
 const grove=local([e,n,0])
 for(let i=0;i<5;i++){
 const h=8+(i*3)%5,z=(i%2)*8
 grove(i*8,2,z,1,5,1,0x725c46,distant)
 grove(i*8,h*.65,z,10,h,10,i%2?0x42784b:0x568451,crown)
 }
 }
 const summit=35
 drawFaces(false)
 for(const [x,z,scale] of [[0,0,1],[29,12,.66]]){
 const tower=(y,w,h,d,c,g=distant)=>keep(x,summit+y*scale,z,w*scale,h*scale,d*scale,c,g)
 tower(7,50,16,44,0x717b86,stoneBase)
 for(let i=0;i<4;i++){
 const y=14+i*8,w=35-i*5,d=w*.82
 tower(y+3,w,6,d,0xf7f5eb)
 tower(y+2,w+.3,3,d+.3,0x324054)
 for(let j=-2;j<=2;j++)
 keep(x+j*w*.155*scale,summit+(y+4.6)*scale,z,1.3*scale,1.6*scale,(d+.4)*scale,0x273244,distant)
 tower(y+5.6,w+9,.85,d+9,0x1d293c)
 tower(y+7.7,w+9,4.2,d+9,0x344356,taper)
 }
 for(let i=0;i<5;i++)tower(48+i,17-i*2,1.1,12-i*2,0x273449)
 tower(53,13,1,2,0x172639)
 }
 }
 // 一方通行の入口は横から矢印が見え、出口は逆向きの車に赤い面が見える。
 function directionSigns(){
 for(const s of roads){
 if(!s.oneway||s.r>4.5||s.len<9)continue
 for(const exit of [false,true]){
 const x=s.x+(exit?s.len*s.ux:0),n=s.n+(exit?s.len*s.un:0)
 const crossing=(streetCells.get(cell(x)+','+cell(n))||[]).filter(b=>
 Math.abs(s.ux*b.un-s.un*b.ux)>.45&&distanceSquared(b,x,n)<.04)
 if(!crossing.length)continue
 const inset=Math.max(...crossing.map(b=>b.r))+1
 if(inset>=s.len/2)continue
 const d=exit?s.len-inset:inset,side=(exit?1:-1)*(s.r+.42)
 const X=s.x+d*s.ux+side*s.un,N=s.n+d*s.un-side*s.ux
 if(nearBuilding(X,N,.35)||contains(roads,X,N))continue
 const angle=s.angle+(exit?Math.PI:Math.PI/2)
 const put=local([X,N,angle])
 put(0,1.38,0,.075,2.76,.075,0x949da5)
 if(exit){
 for(let i=-6;i<=6;i++){
 const w=2*Math.sqrt(.39**2-(i*.058)**2)
 put(0,2.68+i*.058,.06,w,.06,.065,0x949da5)
 put(0,2.68+i*.058,.095,w,.06,.01,0xe12c2c)
 }
 put(0,2.68,.108,.54,.135,.015,0xffffff)
 }else{
 put(0,2.68,0,1.22,.48,.085,0xffffff)
 for(const face of [-1,1]){
 put(0,2.68,face*.048,1.17,.43,.02,0x0754bf)
 put(-.14,2.68,face*.065,.72,.12,.02,0xffffff)
 for(let i=0;i<9;i++)put(.2+i*.036,2.68,face*.065,.038,.34-i*.037,.02,0xffffff)
 }
 }
 }
 }
 }
 directionSigns()
 for(const {signal:[east,north,a],before,street,area,height=5} of data.signs.streets){
 const {ux,un,r}=stops.find(s=>s.x===east&&s.n===north&&s.a===a)
 const x=east-ux*before-un*(r+1),n=north-un*before+ux*(r+1)
 const put=local([x,n,a],ground(x,n))
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=237
 const ctx=canvas.getContext('2d')
 ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='bold 100px sans-serif'
 ctx.fillStyle='#0648a5';ctx.fillRect(0,0,512,237)
 ctx.fillStyle='white';ctx.fillRect(5,0,502,232)
 ctx.fillStyle='#073777'
 ctx.fillText(area,256,59,475)
 ctx.fillRect(18,114,476,4)
 ctx.fillText(street,256,175,475)
 const h=4*237/512,y=height-2+h/2
 const face=new T.Mesh(new T.PlaneGeometry(4,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)}))
 face.rotation.y=a
 face.position.set(1.45,y,.1).applyAxisAngle(new T.Vector3(0,1,0),a)
 face.position.add(new T.Vector3(x,ground(x,n),-n))
 scene.add(face)
 put(1.45,y,0,4,h,.16,0x8c9aa5)
 put(0,height/2,0,.18,height,.18,0x697987)
 }
 for(const {x:e,n:b,heading,pole,left,ahead,right,sideRoute,prefRoute} of data.signs.guides){
 const a=-heading*Math.PI/180,ux=-Math.sin(a),un=Math.cos(a)
 const base=ground(e,b),put=local([e,b,a],base)
 put(-pole,3.7,0,.2,7.4,.2,0x667785)
 put(-pole/2,7.3,0,pole,.2,.2,0x667785)
 const canvas=document.createElement('canvas')
 canvas.width=640;canvas.height=440
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#0648a5';ctx.fillRect(0,0,640,440)
 ctx.fillStyle=ctx.strokeStyle='white';ctx.lineWidth=6;ctx.strokeRect(5,5,630,430)
 ctx.textAlign='center';ctx.font='bold 56px sans-serif'
 ctx.fillText(ahead.join('　'),320,69,600)
 for(const [u,labels] of [[140,left],[500,right]]){
 if(!labels)continue
 labels.forEach((label,i)=>ctx.fillText(label,u,171+i*70,245))
 if(!sideRoute)continue
 ctx.beginPath()
 ctx.moveTo(u-40,279);ctx.lineTo(u+40,279);ctx.lineTo(u,346);ctx.closePath();ctx.stroke()
 ctx.fillText(sideRoute,u,318)
 }
 ctx.lineWidth=13;ctx.beginPath()
 ctx.moveTo(320,434);ctx.lineTo(320,98)
 ctx.moveTo(285,133);ctx.lineTo(320,98);ctx.lineTo(355,133)
 ctx.moveTo(51,380);ctx.lineTo(right?589:320,380)
 for(const u of right?[51,589]:[51]){
 const v=u===51?88:552
 ctx.moveTo(v,345);ctx.lineTo(u,380);ctx.lineTo(v,415)
 }
 ctx.stroke()
 if(prefRoute){
 ctx.fillStyle='#0648a5';ctx.fillRect(275,184,90,78)
 ctx.lineWidth=5;ctx.beginPath()
 for(let i=0;i<6;i++)ctx.lineTo(320+45*Math.cos(i*Math.PI/3),223+45*Math.sin(i*Math.PI/3))
 ctx.closePath();ctx.stroke()
 ctx.fillStyle='white';ctx.font='bold 43px sans-serif';ctx.fillText(prefRoute,320,239)
 }
 put(0,6.7,0,5,3.44,.16,0x8c9aa5)
 const board=new T.Mesh(new T.PlaneGeometry(5,3.44),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)}))
 board.rotation.y=a
 board.position.set(e-.1*ux,base+6.7,-b+.1*un)
 scene.add(board)
 }

 // 走行範囲と同じ四辺で車道と歩道をまとめて切る。
 renderer.localClippingEnabled=true
 const edges=[new T.Plane(new T.Vector3(1,0,0),-west),new T.Plane(new T.Vector3(-1,0,0),east),
 new T.Plane(new T.Vector3(0,0,-1),-south),new T.Plane(new T.Vector3(0,0,1),north)]
 // 街の乱数とは別に、細かな粒と色むらを一度だけ作る。
 const pixels=new Uint8Array(128*128*4)
 let noise=27
 for(let i=0;i<pixels.length;i+=4){
 noise=(Math.imul(noise,1664525)+1013904223)>>>0
 pixels.fill(108+(noise>>>25),i,i+3)
 pixels[i+3]=255
 }
 const grain=new T.DataTexture(pixels,128,128)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.generateMipmaps=true
 grain.minFilter=T.LinearMipmapLinearFilter
 grain.magFilter=T.LinearFilter
 grain.needsUpdate=true
 function drawSurface(tiles,material){
 const meshes=[]
 for(const batch of tiles.values()){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(batch.points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3))
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,material)
 scene.add(mesh)
 meshes.push(mesh)
 batch.points.length=batch.colors.length=0
 }
 tiles.clear()
 return meshes
 }
 // JR豊肥本線（OSM way 342134263, 1351520735）。桁下は道路上で約6m。
 const viaduct=[[1314.91,-845.87],[1283.15,-874.35],[1262.18,-896.21],[1214.52,-946.47],[1141.87,-1025.52]]
 const deck=ground(1244,-916)+6
 for(let i=1;i<viaduct.length;i++){
 const [x,n]=viaduct[i-1],dx=viaduct[i][0]-x,dn=viaduct[i][1]-n
 const len=Math.hypot(dx,dn),angle=Math.atan2(-dx,dn)
 const put=local([x,n,angle],deck)
 put(0,1.16,-len/2,6,.44,len+.32,0xb9b7ae)
 for(const side of [-1,1]){
 put(side*1.9,.5,-len/2,.82,1,len+.2,0x727b7c)
 put(side*2.9,1.78,-len/2,.2,.86,len+.32,0xa5a8a4)
 put(side*.54,1.46,-len/2,.1,.16,len+.1,0x444443)
 }
 // 電車通りを横切る区間は両側の歩道より外に柱を置く。
 for(const d of [[2,22],[1,22],[4,48],[1,22,43,64,85,105]][i-1]){
 const X=x+dx*d/len,N=n+dn*d/len,h=deck-ground(X,N)
 const pier=local([X,N,angle],deck)
 pier(0,-h/2-.1,0,2.15,h+.2,1.7,0xb6b6ad)
 pier(0,-.38,0,5.6,.76,2,0xa5a69f)
 }
 }
 // 新水前寺駅の連絡橋と階段。OSM 682900731, 682900729/730, 1467225622/625。
 const stairs=[],topY=deck+.65
 function walkway([x,n,h],[X,N,H],width,rail=false){
 const len=Math.hypot(X-x,N-n),ux=(X-x)/len,un=(N-n)/len
 stairs.push({x,n,h,H,len,ux,un,r:width/2})
 const put=local([x,n,Math.atan2(-ux,un)],0)
 const steps=Math.max(1,Math.ceil(Math.abs(H-h)/.18)),run=len/steps
 for(let j=0;j<steps;j++){
 const y=h+(H-h)*(j+.5)/steps,z=-run*(j+.5)
 put(0,y-.21,z,width,.42,run+.06,0xbac2c5)
 if(rail&&j<steps-3)for(const side of [-1,1]){
 const offset=side*(width/2-.06)
 put(offset,y+1,z,.12,.12,run+.05,0x487485)
 if(steps===1||j%3===0)put(offset,y+.49,z,.09,1,.09,0x487485)
 }
 }
 }
 const ne=[1267.3,-902.5,topY],sw=[1232.5,-939.1,topY]
 walkway(sw,ne,3.6)
 const span=local([sw[0],sw[1],Math.atan2(sw[0]-ne[0],ne[1]-sw[1])],topY)
 span(0,2.9,4,11,.35,13,0x83969c)
 for(const side of [-1,1]){
 for(let d=2;d<49;d++){
 if(side===1&&(Math.abs(d-21)<2||Math.abs(d-30)<2))continue
 span(side*1.73,1,-d,.12,.13,1.02,0x487485)
 span(side*1.73,.48,-d,.09,1,.09,0x487485)
 }
 }
 for(const [x,n] of [sw,ne]){
 const put=local([x,n,0],topY)
 put(0,-3.65,0,1.1,7,1.1,0xaab0b2)
 }
 function flight(x,n,end,corner,landing){
 const foot=[x,n,ground(x,n)+.12]
 if(!corner)return walkway(foot,end,2,true)
 const y=foot[2]+(topY-foot[2])*.4
 walkway(foot,[...corner,y],2,true)
 walkway([...corner,y],[...landing,y],2)
 walkway([...landing,y],end,2,true)
 }
 flight(1231.9,-943.2,sw,[1236,-947.5],[1238.4,-945.3])
 flight(1272.7,-901.5,ne,[1275.5,-904.7],[1272.3,-908.1])
 flight(1264.3,-926.4,[1253.4,-917.1,topY])
 flight(1258.2,-932.9,[1247.1,-923.7,topY])
 // 銀座橋際から国道3号本線の東縁。写真から壁高を約4.5mと見積もった。
 const wall=[[-202,-390],[-262.5,-453.5],[-278.8,-467.8],[-297,-481],[-345,-508.4]]
 for(let i=1;i<wall.length;i++){
 const [x,n]=wall[i-1],dx=wall[i][0]-x,dn=wall[i][1]-n
 const len=Math.hypot(dx,dn),put=local([x,n,Math.atan2(-dx,dn)])
 put(0,2.15,-len/2,.65,4.7,len+.12,0x999994)
 put(0,4.46,-len/2,.8,.16,len+.12,0xc4c3bb)
 const spans=Math.ceil(len/2.5)
 for(let j=0;j<spans;j++){
 const z=-len*j/spans
 if(j%2===0)put(.33,2.24,z,.025,4.4,.045,0x696965)
 put(0,5,z,.07,1.1,.07,0x596367)
 put(1.2,.55,z,.095,1.1,.095,0x704731)
 }
 for(const y of [4.72,5.12,5.52])put(0,y,-len/2,.065,.065,len,0x596367)
 for(const y of [.48,1])put(1.2,y,-len/2,.08,.09,len,0x814e32)
 }
 // 水道町、サクラマチ南、熊本城方面（電車通り沿い）。各枠の奥が前方。
 const bays=[[-24.55,-6.76,1.255],[-838.21,-304.25,-.21],[-548.82,135.75,.863]]
 for(const {bay} of data.details)if(bay)bays.push(bay)
 const halfW=2.5,halfD=3
 for(const bay of bays){
 const [e,b,a]=bay,put=local(bay)
 put(0,.03,0,7,.04,7.5,0x535f6c)
 for(const k of [-1,1]){
 put(k*halfW,.07,0,.16,.02,6.16,0xffffff)
 put(0,.07,k*halfD,5,.02,.16,0xffffff)
 }
 const X=e-3.4*Math.sin(a)-2.65*Math.cos(a),N=b+3.4*Math.cos(a)-2.65*Math.sin(a)
 const base=ground(X,N)
 put(-2.65,1.35,-3.4,.13,2.7,.13,0x566171)
 for(const angle of [a,a+Math.PI])namePanel('P',X,N,angle,base,2.85,1.45,1.65,true)
 }
 // 地図では同じ駐車場の枠を一つの P で示す。
 const parkingPlaces=bays.concat([garageBays[0]])
 bays.push(...garageBays)
 const landMaterial=new T.MeshLambertMaterial({vertexColors:true,clippingPlanes:edges})
 drawSurface(land,landMaterial)
 const roadMaterial=new T.MeshLambertMaterial({vertexColors:true,map:grain,clippingPlanes:edges})
 // 道の向きや長さによらず、交差点でも同じ位置に同じ粒を描く。
 roadMaterial.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
 'vMapUv = position.xz / 4.0;')
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
 'diffuseColor.rgb *= 1.0 + 1.65*(texture2D(map,vMapUv).r-.67) + .48*(texture2D(map,vMapUv*.061).r-.67);')
 }
 drawSurface(roadTop,roadMaterial)
 const streetProps=[]
 for(const [g,items] of batches){
 const material=new T.MeshLambertMaterial({fog:g===cube||g===leaf})
 // 街路の部品も区画に分け、視界に入る区画だけ描く。
 const cells=new Map()
 for(const item of items){
 const e=item[0].elements,key=gridKey(Math.floor(e[12]/240),Math.floor(e[14]/240))
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(item)
 }
 for(const group of cells.values()){
 const mesh=new T.InstancedMesh(g,material,group.length)
 group.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});scene.add(mesh)
 if(material.fog){mesh.computeBoundingSphere();streetProps.push(mesh)}
 }
 }
 batches.clear()
 const tramBodies=[]
 // 車と市電それぞれの前後・左右の軸に投影し、四隅の接触も調べる。
 function touchesTram(b){return touchesVehicle(b,6.1)}
 function touchesVehicle(b,half){
 const dx=x-b.x,dn=n-b.n,ux=-Math.sin(yaw),un=Math.cos(yaw)
 const c=Math.abs(ux*b.ux+un*b.un),s=Math.abs(ux*b.un-un*b.ux)
 return Math.abs(dx*b.ux+dn*b.un)<half+1.72*c+.75*s&&
 Math.abs(dx*b.un-dn*b.ux)<1.27+.75*c+1.72*s&&
 Math.abs(dx*ux+dn*un)<1.72+half*c+1.27*s&&
 Math.abs(dx*un-dn*ux)<.75+1.27*c+half*s
 }
 const trams=tracks.flatMap(({segments,length,localLine,stations},i)=>{
 // 健軍方面は約850m間隔。各車両が同じ電停で同じ時間だけ待つ。
 const count=localLine&&stations.length?6:1
 return Array.from({length:count},(_,carIndex)=>{
 const pieces=[]
 function panel(x,y,z,w,h,d,color){
 pieces.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),new T.Color(color)])
 }
 panel(0,1.7,0,2.45,2.9,12,0xfff3cd)
 panel(0,.76,0,2.48,.92,12.04,0x138575)
 panel(0,2.12,0,2.5,1.15,12.08,0x19374c)
 for(let z=-5.8;z<=5.9;z+=1.45)panel(0,2.12,z,2.54,1.2,.14,0xfff3cd)
 panel(0,3.24,0,2.55,.23,12.2,0x45606b)
 panel(0,3.55,0,1.7,.42,5,0x899598)
 panel(0,2.92,0,1.2,.32,12.1,0x252937)
 for(const side of [-1,1])panel(side*.8,1,0,.35,.24,12.12,0xffee96)
 const tram=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),pieces.length)
 pieces.forEach(([m,c],j)=>{tram.setMatrixAt(j,m);tram.setColorAt(j,c)})
 scene.add(tram)
 const body={}
 tramBodies.push(body)
 const initial=count>1?7+(length-14)*(carIndex+(i%2?.5:.25))/count:localLine?length*(i%2?.22:.48):i?460:145
 let distance=initial,index=0,wait=0
 return (dt,reset=false)=>{
 if(reset){distance=initial;index=0;wait=0}
 if(wait>0){wait=Math.max(0,wait-dt);return}
 const before=distance
 distance=localLine?7+(distance-7+dt*6)%(length-14):(distance+dt*10)%length
 const stop=stations.find(d=>before<d&&distance>=d)
 if(stop!==undefined){distance=stop;wait=5}
 if(distance<segments[index].start)index=0
 while(index+1<segments.length&&segments[index+1].start<=distance)index++
 const {x,n,dx,dn,len,angle,start}=segments[index],f=(distance-start)/len
 body.x=x+dx*f;body.n=n+dn*f;body.ux=dx/len;body.un=dn/len
 place(tram,body.x,body.n,angle,4,.08)
 }
 })
 })
