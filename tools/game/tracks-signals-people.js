 // 線路の各区間に始点からの距離を付け、同じ線上で車体を動かす。
 const rails=[]
 // B系統の上下線。OSM 24926099,342293984,342293983 / 996245121,996245122,996245120
 const shinmachi=[[[-1505.4,-154.3],[-1508.3,-195.9],[-1509.7,-219.1],[-1509.3,-225.6],[-1508.0,-233.0],[-1506.8,-238.2],[-1506.6,-239.4],[-1503.6,-247.1],[-1502.3,-249.2],[-1500.9,-251.3],[-1497.3,-255.8],[-1490.2,-262.1],[-1462.1,-284.9],[-1443.5,-300.2],[-1433.2,-307.8],[-1427.1,-311.3],[-1420.7,-313.6],[-1411.7,-315.5],[-1388.4,-319.0],[-1377.0,-320.8],[-1297.1,-334.1],[-1279.4,-336.9],[-1273.0,-338.1],[-1265.9,-339.0],[-1223.8,-346.0],[-1217.4,-346.3],[-1201.6,-346.3],[-1194.2,-346.3],[-1187.5,-346.9],[-1173.1,-348.6],[-1065.8,-365.9]],
 [[-1066.4,-368.7],[-1084.1,-366.2],[-1161.5,-354.0],[-1182.3,-350.7],[-1189.1,-349.9],[-1194.7,-349.7],[-1201.7,-349.9],[-1209.8,-350.0],[-1215.1,-349.9],[-1224.3,-348.9],[-1266.6,-342.1],[-1280.2,-339.9],[-1297.5,-337.1],[-1377.2,-324.2],[-1415.2,-318.1],[-1420.5,-317.1],[-1424.8,-315.8],[-1428.9,-314.1],[-1433.4,-311.7],[-1439.0,-307.9],[-1443.8,-304.0],[-1492.3,-264.7],[-1501.7,-256.4],[-1504.8,-251.9],[-1506.3,-249.1],[-1507.6,-246.7],[-1508.9,-242.5],[-1510.6,-237.4],[-1512.1,-231.6],[-1512.6,-226.0],[-1508.8,-154.2]]]
 // OSM 水前寺線・健軍線。水道町は既存の上下線の端につなぐ。
 const kengunTracks=[[[63.94,-11.24],[83.44,-18.02],[93.05,-21.85],[101.59,-26.01],[108.49,-29.61],[115.63,-33.87],[211.46,-91.31],[217.61,-95.28],[219.57,-96.62],[271.36,-127.43],[280.41,-132.99],[288.05,-137.65],[292.37,-140.29],[296.76,-143.63],[298.15,-144.78],[304.28,-149.25],[312.58,-155.72],[320.88,-162.7],[329.35,-169.98],[402.99,-248.3],[427.18,-274.17],[442.34,-290.5],[448.45,-297.07],[496.06,-345.99],[544.74,-398.66],[548.79,-402.94],[569.43,-424.41],[649.56,-510.17],[662.45,-523.97],[668.42,-530.38],[682.15,-545.03],[701.89,-565.48],[711.13,-574.21],[719.11,-581.81],[728.44,-589.64],[737.25,-596.75],[748.09,-604.71],[766.66,-617.44],[779.85,-625.55],[796.87,-634.97],[829.96,-650.47],[851.77,-659.79],[854.85,-661.11],[883.65,-673.1],[897.36,-678.8],[909.3,-683.87],[946.13,-699.48],[991.64,-718.85],[1003.39,-723.82],[1013.37,-728.32],[1020.04,-731.96],[1026.04,-735.44],[1032.64,-739.62],[1039.63,-744.56],[1069.09,-768.81],[1085.58,-782.26],[1086.82,-783.28],[1125.45,-815.25],[1138.01,-825.65],[1147.58,-833.55],[1185.09,-865.17],[1193.64,-871.87],[1208.62,-884.48],[1227.84,-900.49],[1250.86,-919.2],[1264.37,-930.46],[1283.82,-946.47],[1291.99,-953.2],[1300.96,-960.52],[1352.14,-1001.69],[1376.7,-1021.7],[1397.58,-1038.72],[1416.53,-1054.16],[1463.48,-1092.07],[1494.85,-1117.18],[1520.15,-1137.48],[1548.85,-1160.99],[1593.88,-1197.36],[1619.08,-1217.64],[1624.15,-1221.72],[1635.18,-1230.58],[1636.53,-1231.67],[1657.95,-1247.63],[1704.76,-1282.82],[1773.72,-1335.44],[1811.05,-1363.44],[1846.37,-1390.82],[1898.83,-1430.59],[1981.64,-1496.71],[1999.68,-1510.88],[2019.1,-1526.5],[2028.06,-1533.7],[2048.37,-1549.98],[2056.38,-1556.21],[2077.14,-1572.88],[2122.0,-1608.51],[2165.85,-1643.52],[2173.29,-1649.3],[2245.81,-1706.87],[2250.96,-1711.0],[2264.64,-1722.21],[2274.44,-1730.35],[2333.69,-1780.92],[2426.85,-1860.13],[2434.31,-1866.76],[2483.24,-1908.36],[2549.86,-1965.4],[2610.89,-2017.98],[2616.68,-2022.86],[2629.98,-2033.55],[2636.42,-2037.47],[2642.47,-2040.74],[2648.18,-2043.31],[2659.0,-2047.09],[2667.51,-2049.16],[2674.86,-2050.18],[2684.82,-2050.56],[2714.24,-2050.98],[2748.42,-2051.15],[2805.35,-2052.92],[2814.92,-2053.07],[2891.94,-2054.33],[2927.01,-2055.06],[2973.41,-2056.47],[2986.94,-2056.81],[3001.61,-2058.09],[3016.3,-2059.55],[3032.25,-2061.78],[3052.67,-2065.39],[3053.99,-2065.63],[3073.75,-2070.15],[3092.28,-2075.48],[3094.87,-2076.37],[3116.81,-2083.57],[3130.19,-2087.86],[3143.51,-2092.33],[3236.15,-2122.98],[3278.8,-2138.0],[3312.65,-2150.83],[3347.93,-2166.21],[3385.96,-2182.69],[3462.36,-2216.32],[3516.86,-2239.73],[3531.92,-2246.38],[3545.01,-2252.2],[3557.23,-2257.63],[3579.94,-2267.72],[3620.11,-2285.2],[3745.58,-2340.4],[3753.77,-2344.09],[3859.92,-2391.24],[3874.32,-2397.56],[3894.11,-2406.48],[3907.87,-2412.25],[4090.57,-2492.31],[4127.2,-2508.61],[4144.91,-2516.51],[4166.21,-2526.02],[4173.15,-2529.02],[4174.44,-2529.6],[4203.46,-2542.44],[4223.24,-2550.86],[4256.27,-2565.78],[4257.2,-2566.19],[4279.83,-2576.23],[4319.75,-2592.83],[4326.44,-2595.45],[4363.99,-2609.27],[4366.1,-2609.82],[4415.34,-2625.64],[4431.69,-2630.2],[4459.35,-2637.01]],[[4478.84,-2641.13],[4472.57,-2639.97],[4455.24,-2638.68],[4433.91,-2633.82],[4431.47,-2633.26],[4402.2,-2624.74],[4363.87,-2612.08],[4361.49,-2611.29],[4327.49,-2599.06],[4318.88,-2595.56],[4300.82,-2588.23],[4257.0,-2569.05],[4178.68,-2534.77],[4173.37,-2532.43],[4166.04,-2529.22],[4143.76,-2519.43],[4125.88,-2511.58],[3906.7,-2415.34],[3873.42,-2400.73],[3858.34,-2394.11],[3743.88,-2342.81],[3618.5,-2288.79],[3574.38,-2269.42],[3555.67,-2261.21],[3515.3,-2243.48],[3384.57,-2186.08],[3331.44,-2162.75],[3305.57,-2151.51],[3289.62,-2145.5],[3272.38,-2138.98],[3234.89,-2126.45],[3122.06,-2088.73],[3115.95,-2086.65],[3104.31,-2082.72],[3093.55,-2079.66],[3082.75,-2076.6],[3071.64,-2073.75],[3069.42,-2073.19],[3058.29,-2070.47],[3051.21,-2069.29],[3034.29,-2065.81],[3006.83,-2062.18],[2996.82,-2061.03],[2988.49,-2060.29],[2979.42,-2060.02],[2814.38,-2055.74],[2690.27,-2054.01],[2675.83,-2053.83],[2666.1,-2052.33],[2657.08,-2049.91],[2647.45,-2046.1],[2637.42,-2041.6],[2628.2,-2035.77],[2621.67,-2030.95],[2614.83,-2025.11],[2424.65,-1862.45],[2277.83,-1736.89],[2261.08,-1722.86],[2250.68,-1714.57],[2163.62,-1645.29],[2026.43,-1536.1],[2017.2,-1528.75],[1844.63,-1393.16],[1811.21,-1367.19],[1772.12,-1337.68],[1632.21,-1232.05],[1630.04,-1230.42],[1624.58,-1225.96],[1517.92,-1139.43],[1493.13,-1119.32],[1395.8,-1040.51],[1299.25,-962.57],[1290.11,-955.19],[1282.14,-948.59],[1262.78,-932.58],[1183.25,-866.94],[1136.13,-827.37],[1126.37,-819.44],[1085.46,-785.06],[1048.4,-754.76],[1037.01,-745.82],[1027.31,-739.25],[1019.72,-734.69],[1011.96,-730.81],[1002.38,-726.74],[944.72,-702.23],[908.23,-686.73],[861.53,-666.89],[850.16,-662.04],[835.99,-656.01],[818.19,-648.42],[802.26,-640.83],[779.32,-628.61],[765.91,-620.33],[750.82,-609.88],[733.11,-596.98],[719.11,-585.34],[706.21,-573.53],[694.72,-562.28],[591.49,-452.59],[542.96,-401.0],[491.67,-345.67],[425.58,-276.28],[401.35,-250.51],[335.67,-180.71],[326.56,-171.35],[315.94,-161.99],[303.97,-152.55],[295.79,-146.5],[293.84,-145.04],[289.97,-142.33],[285.95,-140.17],[283.72,-138.8],[216.89,-98.37],[209.97,-93.96],[113.83,-36.64],[109.18,-33.83],[106.72,-32.29],[104.04,-30.61],[96.7,-26.74],[89.36,-23.36],[80.59,-20.08],[63.42,-14.12]]]
 // railway=tram_stop の途中駅を線上の点番号で記録。健軍校前の重複は一方だけ採用。
 const tramStops=[[21,26,46,65,75,86,91,103,117,134,146,153,156],[15,17,22,40,46,55,60,62,68,74,85,99,103]]
 // 市立体育館前（県庁通）。既存の上下の停車点から進行方向左にホームを置く。
 for(const [line,i] of [[kengunTracks[0],91],[kengunTracks[1],60]]){
 const [x,n]=line[i],[e,b]=line[i+1],a=Math.atan2(b-n,e-x)
 const base=ground(x,n),stop=local([x,n,a],base)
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
 const downtownStops=[
 [[-69.95,30.16,'水道町'],[-309.18,127.18,'通町筋']],
 [[-307.57,129.31,'通町筋'],[-68.58,33.08,'水道町']]
 ]
 function tramPlatform(x,n,a,label){
 const base=ground(x,n),put=local([x,n,a],base)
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
 if(t<0||t>=1||Math.hypot(e-x-t*dx,b-n-t*dn)>1)continue
 stations.push(length+t*len)
 tramPlatform(x+t*dx,n+t*dn,Math.atan2(dn,dx),label)
 }
 segments.push({x,n,dx,dn,len,angle,start:length})
 length+=len
 }
 return {segments,length,stations,localLine:shinmachi.includes(line)||extension>=0}
 })

 // 水面にかかる歩道の外側にだけ欄干を置き、交差点は開ける。
 for(const s of roads){
 const near=streams.filter(b=>distanceSquared(b,s.x,s.n)<(s.len+b.r+3)**2)
 if(!near.length)continue
 const put=local([s.x,s.n,s.angle])
 for(const side of [-1,1]){
 const offset=side*(s.r+1.28)
 const count=Math.ceil(s.len/2.6),step=s.len/count
 for(let i=0;i<count;i++){
 const d=(i+.5)*step,x=s.x+d*s.ux,n=s.n+d*s.un
 if(!near.some(b=>distanceSquared(b,x,n)<(b.r+1)**2))continue
 const X=x+offset*s.un,N=n-offset*s.ux
 if(contains(roads,X,N)||contains(rails,X,N))continue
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
 const signals=data.signals.concat([[-1201.8,-353.9,1.5188,8],[-1201.8,-353.9,-.0584,5]])
 const bulbs=new T.InstancedMesh(new T.CircleGeometry(.30,16),new T.MeshBasicMaterial(),signals.length*3)
 const lit=[0x00ffac,0xffda00,0xff2424].map(c=>new T.Color(c)),dark=new T.Color(0x586471)

 const housings=new T.InstancedMesh(cube,new T.MeshLambertMaterial({color:0x202c38}),signals.length)
 housings.frustumCulled=bulbs.frustumCulled=false
 scene.add(housings)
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
 const offset=(Math.round(x/50)*5+Math.round(n/50)*3+(Math.abs(ux)<.7?10:0)+210-4)%21
 return {...stop,offset}
 })
 // 画面の隅まで入る距離に、カメラの後退分・灯器と停止線のずれを足す。
 const signalCells=new Map()
 let reach=0
 for(const s of stops){
 const key=gridKey(Math.floor(s.x/200),Math.floor(s.n/200))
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
 const i=Math.floor(X/200),j=Math.floor(N/200),key=gridKey(i,j)
 // 最大画角69度の半角の正接を切り上げ、後退・移動・灯器の幅に16mを確保。
 const radius=Math.ceil((cam.far*Math.hypot(1,.7,.7*cam.aspect)+reach+16)/200)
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
 sidewalks(rails)
 const clothes=[0xe54745,0x225bb5,0xffb31a,0x078679,0xa14b98,0xffeee1]
 // 横断歩道は信号の位置と向きで選び、渡る道路の信号を参照する。
 const crossings=[
 [-1105.7,-827.8,1.36], // 熊本駅方向
 [-445.5,241.1,2.45], // 熊本城側
 [-755.5,-330.4,-1.73], // 辛島公園
 [-445.5,-165.5,1.25],[-445.5,-165.5,-1.88], // 下通
 [-286.8,102,1.02],[-240.2,80,1.25],[0,0,1.24] // 通町筋・両商店街入口
 ].map(([x,n,a])=>stops.find(s=>s.crossing&&s.x===x&&s.n===n&&Math.abs(s.a-a)<.01))
 // 下通の通路を左右に分け、交差点の手前で折り返す。
 for(const s of malls){
 if(s.n>110||s.len<18)continue
 for(const side of [-2,-.7,.7,2]){
 const d=s.len/2
 walks.push({x:s.x+s.ux*d+s.un*side,n:s.n+s.un*d-s.ux*side,
 angle:s.angle,ux:s.ux,un:s.un,range:d-3})
 }
 }
 const cartCrossing=crossings[1] // 熊本城側の短い横断歩道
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
 0,s.a-Math.PI/2+s.reverse*Math.PI,s.progress>0&&s.progress<1,s===cartCrossing?'cart':undefined)
 }
 parts.count=blocks;wheels.count=rings
 for(const mesh of [heads,parts,wheels])
 if(!painted||mesh.instanceMatrix.updateRanges.length)mesh.instanceMatrix.needsUpdate=true
 painted=true
 }
 let elapsed,notice,score
 function forward(stop,p){
 return (p.x-stop.x)*stop.ux+(p.n-stop.n)*stop.un+stop.line
 }
 function updateSignals(dt,previous){
 elapsed+=dt
 const angle=walking?heading:yaw,fx=-Math.sin(angle),fn=Math.cos(angle)
 nearbySignals(walking?wx:x,walking?wn:n)
 for(const stop of active){
 const i=stop.i
 const t=(elapsed+stop.offset)%21
 const phase=t<10?0:t<13?1:2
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
 score-=10;notice=elapsed+1.6
 $('score').textContent=score+'点'
 }
 }
 // 遠くの横断者も従来と同じ時刻・位置に保つ。
 for(const stop of crossings){
 const t=(elapsed+stop.offset)%21
 // 赤の間に渡り切り、次の周期は反対岸から渡る。
 stop.reverse=Math.floor((elapsed+stop.offset)/21)%2
 const margin=stop===cartCrossing ? .1:.5
 stop.progress=t>=13?T.MathUtils.clamp((t-13-margin)/(8-2*margin),0,1):0
 }
 }
