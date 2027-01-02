 // 道路の両端を基準に、橋の長手方向を t、横方向を u とする。
 for(const {from:[x,n],to:[X,N],width,height,panels,inset,steel,stone,fork,approach} of data.bridges){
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
 if(approach){
 const {rail,fence,trees,poles,hedges,parking}=approach
 const at=([x,n],h)=>new T.Vector3(x,ground(x,n)+h,-n)
 for(const line of [rail,fence]){
 const guard=line===rail,c=guard?0xe4e2da:0x60544d
 for(let i=0;i<line.length;i++){
 const a=line[i],b=line[i+1]
 beam(at(a,0),at(a,1.05),.13,c)
 if(!b)break
 for(const h of guard?[.78]:[.45,.75,1])beam(at(a,h),at(b,h),guard?.26:.07,c)
 }
 }
 for(const [x,n,X,N] of hedges){
 const count=Math.ceil(Math.hypot(X-x,N-n)/3)
 for(let j=0;j<count;j++){
 const t=(j+.5)/count,e=x+t*(X-x),b=n+t*(N-n)
 if(!contains(roads,e,b))local([e,b,Math.atan2(x-X,N-n)])(0,.38,0,.85,.65,Math.hypot(X-x,N-n)/count,j%2?0x648442:0x769449)
 }
 }
 for(const [x,n] of trees){
 if(contains(roads,x,n)||nearBuilding(x,n,.3))continue
 const put=local([x,n,0])
 put(0,1.8,0,.28,3.6,.28,0x70523d)
 put(0,4.6,0,3.6,5.4,3.6,x%2?0x477e41:0x61954a,leaf)
 }
 for(const [x,n] of poles){
 if(contains(roads,x,n))continue
 const put=local([x,n,0])
 put(0,4,0,.23,8,.23,0x777473)
 put(0,7.5,0,2,.13,.14,0x555454)
 }
 if(parking){
 const [x,n,count,...occupiedBays]=parking,put=local([x,n,0])
 put(0,-.08,0,12,0,count*2.5+1,0x77777a,paving)
 for(let i=0;i<=count;i++)put(2.8,-.055,(i-count/2)*2.5,5,.01,.12,0xffdd85,paving)
 for(const i of occupiedBays){
 const z=(i+.5-count/2)*2.5,c=i%2?0xe5e2da:0x405067
 put(2.8,.45,z,4.3,.72,1.8,c)
 put(3,1.04,z,2.65,.48,1.68,0x344353)
 put(3,1.32,z,2.6,.1,1.68,c)
 }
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
