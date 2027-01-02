 function silence(){
 try{window.speechSynthesis?.cancel()}catch{}
 }
 // タップ中に音声を準備する。音声一覧がまだ空でも端末の日本語設定を使う。
 function prepareVoice(){
 try{
 speechSynthesis.getVoices()
 if(muted)return
 speechSynthesis.resume()
 const warmup=new SpeechSynthesisUtterance(' ')
 warmup.lang='ja-JP'
 warmup.volume=0
 speechSynthesis.speak(warmup)
 }catch{}
 }
 function say(line,key){
 if($('direction').textContent!==line)$('direction').textContent=line
 if(key===spoken)return
 spoken=key
 if(muted)return
 try{
 const voice=new SpeechSynthesisUtterance(line.replace(/m/g,'メートル'))
 voice.lang='ja-JP'
 const voices=speechSynthesis.getVoices()
 const local=voices.find(v=>v.localService&&/^ja/i.test(v.lang))
 if(local)voice.voice=local
 silence()
 speechSynthesis.speak(voice)
 }catch{}
 }
 $('voice').onclick=()=>{
 muted=!muted
 $('voice').textContent=muted?'声を出す':'声を止める'
 silence()
 if(!muted)prepareVoice()
 spoken=''
 }
 function clearRoute(){
 guidedTurn=null
 goal=null
 path=[]
 arrived=0
 $('guide').hidden=$('cancelRoute').hidden=true
 $('destination').textContent='地図をタップして目的地を選択'
 $('places').selectedIndex=0
 silence()
 spoken=''
 if(streetMap.open)drawMap()
 }
 $('endRoute').onclick=$('cancelRoute').onclick=clearRoute
 function guide(){
 if(arrived&&elapsed>=arrived)clearRoute()
 if(!goal||elapsed<nextCheck)return
 guidedTurn=null
 nextCheck=elapsed+.2
 const p=route()
 $('guide').hidden=false
 $('actions').hidden=false
 if(!Number.isFinite(p.dist))return say('経路が見つかりません','外')
 const d=Math.max(p.dist,gap({x,n},goal))
 if(d<=15){
 clearRoute()
 arrived=elapsed+4
 $('guide').hidden=false
 $('actions').hidden=true
 return say('到着しました','着')
 }
 const first=path[1]
 if(gap(p,{x,n})>15)return say('道路に戻ってください','外')
 if(first&&(first.n-p.n)*Math.cos(yaw)-(first.x-p.x)*Math.sin(yaw)<-.65*gap(first,p))
 return say('進行方向を確認してください','逆')
 for(let i=1;i<path.length-1;i++){
 const a=path[i-1],b=path[i],c=path[i+1]
 const meters=p.dist-b.dist
 if(meters>300)break
 const dx=b.x-a.x,dn=b.n-a.n,X=c.x-b.x,N=c.n-b.n
 if(dx*X+dn*N>.82*gap(a,b)*gap(b,c))continue
 const side=dx*N-dn*X>0?'左':'右'
 guidedTurn={b,c,side:side==='左'?-1:1}
 const lane=meters<=80?'。'+side+'側の車線へ寄ってください':''
 return say('あと'+Math.max(1,Math.round(meters))+'m、'+side+'折です'+lane,
 side+b.x+','+b.n+':'+(meters<=30?0:meters<=80?1:meters<=150?2:3))
 }
 if(d<=60&&goal.label!==kengun)return say('まもなく到着です','近')
 say('目的地まであと'+Math.round(d)+'m、道なりです','直')
 }
