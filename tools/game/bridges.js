 // 道路の両端を基準に、橋の長手方向を t、横方向を u とする。
 for(const {from:[x,n],to:[X,N],width,height,panels,inset,steel,stone,fork} of data.bridges){
 const length=Math.hypot(X-x,N-n),dx=(X-x)/length,dn=(N-n)/length
 const edge=width/2+.35,step=(length-2*inset)/panels
 function point(u,t,h){
 const e=x+t*dx+u*dn,b=n+t*dn-u*dx
 return new T.Vector3(e,ground(e,b)+h,-b)
 }
 // 斜材も既存の箱とまとめて描く。両端の路面の高低差を含めて傾ける。
 function beam(a,b,size,color=steel){
 const v=b.clone().sub(a),len=v.length()
 const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),v.normalize())
 const m=new T.Matrix4().compose(a.clone().lerp(b,.5),q,new T.Vector3(size,size,len))
 batches.get(cube).push([m,new T.Color(color)])
 }
 function post(u,t,h,size,color){
 const p=point(u,t,0)
 block(new T.Vector3(p.x,h/2,p.z),Math.atan2(-dx,dn),size,h,size,color)
 const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
 const v=point(u+a*size/2,t+b*size/2,0)
 return new T.Vector2(v.x,-v.z)
 })
 registerLot(()=>ring,ring.flatMap(v=>[v.x,v.y]))
 }
 for(const side of [-1,1]){
 const u=edge*side
 for(const t of [0,length])post(u,t,1.25,.68,stone)
 const count=Math.ceil(length/3)
 for(let i=0;i<count;i++){
 const t=i*length/count,next=(i+1)*length/count
 beam(point(u,t,0),point(u,t,1.1),.09)
 for(const h of [.28,.68,1.1])beam(point(u,t,h),point(u,next,h),.09)
 }
 for(let i=0;i<=panels;i++){
 const t=inset+i*step
 post(u,t,height,.42,steel)
 if(side===1)beam(point(-u,t,height),point(u,t,height),.46)
 if(i===panels)continue
 const top=point(u,t,height),end=point(u,t+step,height)
 beam(top,end,.36)
 beam(top,point(-u,t+step,height),.14)
 beam(i%2?top:end,point(u,i%2?t+step:t,.25),.26)
 }
 }
 if(fork){
 const [a,b,c]=fork.island.map(([e,n])=>new T.Vector3(e,.035,-n))
 drape([a,b,c].map(p=>p.clone().setY(0)),0x505967,roadTop)
 function stripe(p,q,w){
 const v=q.clone().sub(p)
 surface(p.clone().lerp(q,.5),Math.atan2(v.x,v.z),w,.01,v.length(),0xffffff)
 }
 stripe(a,b,.18)
 stripe(a,c,.18)
 stripe(b,c,.18)
 for(let i=1;i<9;i++)stripe(a.clone().lerp(b,i/9),a.clone().lerp(c,i/10),.38)
 }
 }
