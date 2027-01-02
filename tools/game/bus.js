 // 水道町から通町筋へ西進し、南側の街区を左回りで一周する。
 const busBody={}
 function cityBus(){
 const bus=new T.Group(),panels=[]
 busShape((...args)=>panels.push(args),0x167eb0,(side,z)=>{
 const tire=new T.Mesh(busWheel,new T.MeshLambertMaterial({color:0x191c21}))
 tire.scale.set(.24,.99,.99)
 tire.position.set(side,.5,z)
 bus.add(tire)
 })
 const shell=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),panels.length)
 panels.forEach(([x,y,z,w,h,d,color],i)=>{
 shell.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
 shell.setColorAt(i,new T.Color(color))
 })
 bus.add(shell)
 scene.add(bus)
 const indicators=[-1,1].map(side=>{
 const lamps=new T.Group(),amber=new T.MeshBasicMaterial({color:0xffa000})
 for(const end of [-1,1]){
 const light=new T.Mesh(cube,amber)
 light.scale.set(.32,.24,.38)
 light.position.set(side*1.15,1.22,end*5.26)
 lamps.add(light)
 }
 bus.add(lamps)
 return lamps
 })

 // 車線上の点を結び、角の前後だけ二次曲線に置き換える。距離はメートル。
 const segments=[],turns=[]
 let length=0,last=[55,-22.2]
 function line(x,n){
 const [X,N]=last,dx=x-X,dn=n-N,len=Math.hypot(dx,dn)
 segments.push({x:X,n:N,ux:dx/len,un:dn/len,start:length})
 length+=len
 last=[x,n]
 }
 function corner(x,n,X,N){
 const [a,b]=last,start=length
 for(let i=1;i<=20;i++){
 const t=i/20,u=1-t
 line(u*u*a+2*u*t*x+t*t*X,u*u*b+2*u*t*n+t*t*N)
 }
 turns.push({start,end:length,side:Math.sign((x-a)*(N-n)-(n-b)*(X-x))})
 }
 line(12,-7.5)
 corner(.6,-3.6,-3,-15)
 line(-21.4,-72)
 line(-39,-128)
 corner(-42.5,-136,-34,-138.5)
 line(10,-152)
 corner(19,-155,24,-146)
 line(53.7,-98)
 line(93,-48)
 corner(99,-40,90,-35.2)
 line(76,-29.4)
 const station=length
 line(55,-22.2)
 function sample(d){
 d=(d+length)%length
 const s=segments.findLast(s=>s.start<=d)
 return [s.x+s.ux*(d-s.start),s.n+s.un*(d-s.start)]
 }
 const signal=stops.find(s=>s.x===0&&s.n===0&&s.ux<-.9)
 let distance=0,wait=0,time=0
 return (dt,reset=false)=>{
 if(reset)distance=wait=time=0
 time+=dt
 const b=busBody
 const turn=turns.find(t=>distance>=t.start-22&&distance<t.end+3)
 const speed=turn&&distance>turn.start-7?4:7
 let step=speed*dt
 if(wait>0){wait=Math.max(0,wait-dt);step=0}
 if(step){
 // 停止線を越えた後は交差点内で止めない。
 const gap=-forward(signal,b)-5.5
 if(distance<turns[0].end&&gap>=-.01&&signalTime(signal)>=greenSeconds)
 step=Math.min(step,Math.max(0,gap))
 function ahead(X,N,width){
 const dx=X-b.x,dn=N-b.n,d=dx*b.ux+dn*b.un
 return d>0&&d<7+width&&Math.abs(dx*b.un-dn*b.ux)<1.3+width
 }
 if(ahead(x,n,1.8)||(walking&&ahead(wx,wn,.4))||people.some(p=>ahead(p.x,-p.z,.4)))step=0
 }
 if(distance<station&&distance+step>=station){distance=station;wait=5}
 else distance=(distance+step)%length
 ;[b.x,b.n]=sample(distance)
 const [ax,an]=sample(distance-3),[cx,cn]=sample(distance+3)
 const angle=Math.atan2(ax-cx,cn-an)
 b.ux=-Math.sin(angle)
 b.un=Math.cos(angle)
 place(bus,b.x,b.n,angle,4,.04)
 indicators.forEach((lamp,i)=>lamp.visible=!!turn&&turn.side===(i?-1:1)&&time%.8<.4)
 }
 }
 trams.push(cityBus())
