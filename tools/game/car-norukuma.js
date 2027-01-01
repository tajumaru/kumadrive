 const car=new T.Group();scene.add(car)
 function box(x,y,z,w,h,d,color,parent=car){
 const m=new T.Mesh(cube,new T.MeshLambertMaterial({color}));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
 }
 const gold=0xf5b921,black=0x121b29
function sph(x,y,z,r,color,sx=1,sy=1,sz=1){const m=new T.Mesh(new T.SphereGeometry(r,18,12),new T.MeshLambertMaterial({color}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);car.add(m);return m}
function cylm(x,y,z,r,hh,color,rx=0,rz=0){const m=new T.Mesh(new T.CylinderGeometry(r,r,hh,16),new T.MeshLambertMaterial({color}));m.position.set(x,y,z);m.rotation.set(rx,0,rz);car.add(m);return m}
// 軽自動車（前は -z）。箱の角だけを半径 r の丸みに沿わせる。
function rounded(x,y,z,w,h,d,r,color){
 const g=new T.BoxGeometry(w,h,d,8,6,12)
 const p=g.attributes.position
 const inner=new T.Vector3(w/2-r,h/2-r,d/2-r)
 const low=inner.clone().negate(),point=new T.Vector3(),center=new T.Vector3()
 for(let i=0;i<p.count;i++){
 point.fromBufferAttribute(p,i)
 center.copy(point).clamp(low,inner)
 point.sub(center).setLength(r).add(center)
 p.setXYZ(i,point.x,point.y,point.z)
 }
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshLambertMaterial({color}))
 mesh.position.set(x,y,z)
 car.add(mesh)
 return mesh
}
const lamps=[],indicators=[],bearParts=[],silver=0xc8d5e0,ivory=0xffedbd
rounded(0,.51,0,1.46,.68,3.36,.21,gold)
rounded(0,1.405,.17,1.44,.14,2.49,.07,gold)
const glass=new T.MeshLambertMaterial({color:0x96dfff,transparent:true,opacity:.36,depthWrite:false})
function windowPane(x,z,w,d,tilt=0){
 const pane=box(x,1.09,z,w,.55/Math.cos(tilt),d,0xffffff)
 if(x){
 // 側面ガラスの前端を傾斜に合わせる。
 pane.geometry=new T.BoxGeometry()
 const p=pane.geometry.attributes.position
 for(let i=0;i<p.count;i++)if(p.getY(i)>0&&p.getZ(i)<0)p.setZ(i,-.5+.34/d)
 }
 pane.material=glass
 pane.rotation.x=tilt
}
windowPane(0,-1.18,1.32,.025,.55)
windowPane(0,1.38,1.32,.025)
const grille=rounded(0,.56,-1.68,.78,.18,.06,.03,black)
for(const k of [-1,1]){
 rounded(0,.285,k*1.645,1.4,.17,.14,.07,black)
 box(0,.28,k*1.72,.4,.105,.012,0xfff5cf)
 bearParts.push(sph(0,.575,k*1.67,.33,ivory,1,.62,.16),
 sph(0,.61,k*1.726,.073,0xd92c2c,1,.77,.5))
 sph(k*.495,.56,-1.65,.16,silver,1,1,.42)
 sph(k*.495,.56,-1.68,.133,0xfff7d1,1,1,.42)
 for(const z of [-1.64,1.64])indicators.push(sph(k*.5,.753,z,.104,0x854009,1,.52,.58))
 lamps.push(sph(k*.514,.56,1.66,.12,0xff192b,1,1.12,.43))
 sph(k*.78,.97,-1.04,.115,gold,1,.7,.75)
 windowPane(k*.66,.015,.02,2.71)
 box(k*.65,1.09,1.37,.105,.57,.1,gold)
 box(k*.65,1.09,-1.18,.1,.65,.1,gold).rotation.x=.55
 box(k*.66,1.09,.22,.055,.55,.055,black)
 rounded(k*.73,.738,.095,.03,.045,.2,.014,silver)
 bearParts.push(sph(k*.505,1.59,.1,.196,gold,1,1,.58))
 for(const face of [-1,1])bearParts.push(sph(k*.505,1.60,.1+face*.087,.126,ivory,1,1,.29))
 for(const z of [-1.08,1.08]){
 cylm(k*.672,.31,z,.31,.18,black,0,Math.PI/2)
 cylm(k*.765,.31,z,.208,.026,silver,0,Math.PI/2)
 for(const [dy,dz,r] of [[-.046,0,.077],[.028,-.105,.033],[.028,.105,.033],[.098,-.04,.035],[.098,.04,.035]])
 bearParts.push(sph(k*.779,.31+dy,z+dz,r,0x359eda,.28,1,1))
 }
}
const picker=$('carPicker')
function chooseCar(bear){
 grille.visible=!bear
 for(const part of bearParts)part.visible=bear
 $('smartCar').setAttribute('aria-pressed',String(!bear))
 $('bearCar').setAttribute('aria-pressed',String(bear))
}
let savedCar
try{savedCar=localStorage.getItem('gyanCar')}catch{}
chooseCar(savedCar==='bear')
for(const type of ['smart','bear'])$(type+'Car').onclick=()=>{
 chooseCar(type==='bear')
 try{localStorage.setItem('gyanCar',type)}catch{}
}
// のるくま（正本：顔はクリーム色）
const driverStart=car.children.length
const BLUE=0x57a8e8,CREAM=0xfff3dd
sph(0,.72,.42,.3,BLUE,1,1.05,1);sph(0,.7,.2,.21,0xffffff,1,1.1,.5)
sph(0,1.08,.38,.3,BLUE);sph(-.19,1.33,.38,.1,BLUE);sph(.19,1.33,.38,.1,BLUE)
sph(0,1.06,.16,.225,CREAM,1,1.12,.62)
sph(-.1,1.11,0,.027,0x111111,1,1.55,.45);sph(.1,1.11,0,.027,0x111111,1,1.55,.45)
sph(0,1.045,-.005,.04,0xe23b2e,1,.82,.5)
sph(-.15,1,.0,.04,0xf6b8c8,1,1,.4);sph(.15,1,.0,.04,0xf6b8c8,1,1,.4)
{const band=new T.Mesh(new T.TorusGeometry(.31,.03,10,24,Math.PI),new T.MeshLambertMaterial({color:0xc9d4e2}));band.position.set(0,1.13,.38);car.add(band)}
for(const k of [-1,1]){cylm(k*.32,1.02,.38,.095,.07,0x2f6fb2,0,Math.PI/2);sph(k*.365,1.02,.38,.038,0x9fd4ff,1,1,.45);cylm(k*.25,.8,.1,.07,.36,BLUE,.95,k*.3)}
const driver=new T.Group()
driver.add(...car.children.slice(driverStart))
car.add(driver)
const walker=new T.Group(),body=driver.clone()
body.position.z=-.38
walker.add(body)
for(const k of [-1,1]){
 const foot=sph(k*.14,.29,0,.14,BLUE,1,1.85,1.25)
 walker.add(foot)
}
walker.visible=false
scene.add(walker)
let mixer,stride,breath
async function loadNorukuma(){
 const loader=new T.GLTFLoader()
 const source='models/norukuma.glb'
 const {scene:model,animations}=await (typeof source==='string'?loader.loadAsync(source):loader.parseAsync(source,''))
 model.updateMatrixWorld(true)
 const seated=new T.Group()
 model.traverse(part=>{
 if(!part.isMesh)return
 const material=new T.MeshLambertMaterial({color:part.material.color,side:T.DoubleSide})
 part.material=material
 // 車内は同じ形のまま、骨を動かさずに使う。
 const fixed=new T.Mesh(part.geometry,material)
 fixed.applyMatrix4(part.matrixWorld)
 seated.add(fixed)
 })
 model.rotation.y=seated.rotation.y=Math.PI
 seated.position.set(0,.32,.65)
 mixer=new T.AnimationMixer(model)
 stride=mixer.clipAction(T.AnimationClip.findByName(animations,'Walk')).play()
 breath=mixer.clipAction(T.AnimationClip.findByName(animations,'Idle')).play()
 stride.weight=0
 driver.clear().add(seated)
 walker.clear().add(model)
}
await progress(85)
await loadNorukuma().catch(error=>console.warn('従来ののるくまを使います',error))
{const wheel=new T.Mesh(new T.TorusGeometry(.16,.03,10,24),new T.MeshLambertMaterial({color:0x22262b}));wheel.position.set(0,.88,-.08);wheel.rotation.x=1.05;car.add(wheel)}
