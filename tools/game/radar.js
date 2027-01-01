 const radar=document.createElement('canvas')
 radar.width=radar.height=320
 radar.style.cssText='inset:14px auto auto 14px;width:160px;height:160px;border-radius:50%;border:3px solid white;z-index:1;cursor:pointer;box-shadow:0 3px 12px #0005'
 radar.setAttribute('aria-label','現在地（進む方向が上）')
 const desktop=matchMedia('(min-width:760px) and (pointer:fine), (min-width:760px) and (pointer:none)')
 function showRadar(){radar.hidden=!desktop.matches||navigator.userAgentData?.mobile===true}
 desktop.addEventListener('change',showRadar)
 showRadar()
 radar.onclick=()=>openMap.click()
 document.body.append(radar)
 let radarTime=-Infinity
 function drawRadar(now){
 if(radar.hidden||now-radarTime<100)return
 radarTime=now
 const ctx=radar.getContext('2d'),X=walking?wx:x,N=walking?wn:n
 ctx.setTransform(1,0,0,1,160,160)
 ctx.fillStyle='#102039'
 ctx.fillRect(-160,-160,320,320)
 ctx.save()
 ctx.rotate(walking?heading:yaw)
 for(const list of [streams,nearbySegments(streetCells,{x:X,n:N,ux:0,un:0,len:0},170)]){
 for(const s of list){
 if(distanceSquared(s,X,N)>(160+s.r)**2)continue
 ctx.strokeStyle=list===streams?'#2676ae':s.r>=4?'#ecf9fa':'#819daa'
 ctx.lineWidth=2*s.r
 ctx.beginPath()
 ctx.moveTo(s.x-X,N-s.n)
 ctx.lineTo(s.x+s.ux*s.len-X,N-s.n-s.un*s.len)
 ctx.stroke()
 }
 }
 ctx.fillStyle='#ff3646'
 for(const [e,b] of ports)if(Math.abs(e-X)<160&&Math.abs(b-N)<160)ctx.fillRect(e-X-5,N-b-5,10,10)
 ctx.restore()
 ctx.strokeStyle='#97f7cb88'
 for(const r of [60,120]){
 ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.lineWidth=2;ctx.stroke()
 }
 ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(12,12);ctx.lineTo(0,7);ctx.lineTo(-12,12);ctx.closePath()
 ctx.fillStyle='#ff573c';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke()
 }
