const $=k=>document.getElementById(k),put=(k,v)=>$(k).textContent=v
let audio,source,buffer,playing=0,token=0,zoom=1,origin=0,live=-1
function halt(){
 token++
 if(playing)cancelAnimationFrame(playing)
 playing=0
 if(source){source.onended=null;try{source.stop()}catch{}source.disconnect();source=null}
 put('play',tr('▶  Play','▶  再生'))
}
function soundBuffer(){
 const {rate,len,samples}=job.sound
 const b=audio.createBuffer(samples.length,len,rate)
 for(let i=0;i<samples.length;i++)b.copyToChannel(samples[i],i)
 return b
}
async function play(short=false){
 if(!job||busy)return
 if(source&&!short){halt();poseAt(head);return}
 halt()
 const ticket=token
 try{
  audio??=new AudioContext({latencyHint:'interactive'})
  await audio.resume()
  if(ticket!==token)return
  buffer??=soundBuffer()
  const loop=!short&&$('loop').checked
  const points=job.plan.starts
  const from=short?Math.max(0,head-85):points[0],to=short?Math.min(job.sound.ms,head+165):points.at(-1)
  const start=audio.currentTime+.025
  const node=audio.createBufferSource()
  node.buffer=buffer;node.connect(audio.destination);node.loop=loop
  node.loopStart=from/1000;node.loopEnd=to/1000
  source=node
  const saved=head
  node.onended=()=>{
   if(token!==ticket)return
   halt()
   if(short){head=saved;showPose(selected)}
   else{head=points[0];poseAt(head)}
   timeUI()
  }
  if(loop)node.start(start,from/1000)
  else node.start(start,from/1000,(to-from)/1000)
  put('play',tr('Ⅱ  Stop','Ⅱ  停止'))
  function step(){
   if(ticket!==token)return
   const elapsed=Math.max(0,(audio.currentTime-start)*1000)
   const current=from+(loop?elapsed%(to-from):Math.min(to-from-1,elapsed))
   head=Math.floor(current)
   if(head<origin||head>origin+duration())center()
   poseAt(head);timeUI()
   playing=requestAnimationFrame(step)
  }
  step()
 }catch{if(token===ticket){halt();warn('sound')}}
}
function duration(){return job.sound.ms/zoom}
function center(){
 const span=duration()
 origin=Math.max(0,Math.min(job.sound.ms-span,head-span/2))
}
function zoomTo(factor){
 if(!job)return
 zoom=Math.min(Math.max(1,job.sound.ms/100),Math.max(1,factor))
 center();graph()
}
function graph(){
 if(!job)return
 const {ms,peaks,max,hits}=job.sound,starts=original?job.plan.before:job.plan.starts
 const canvas=$('wave'),w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const ratio=Math.min(2,window.devicePixelRatio||1)
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
 const ctx=canvas.getContext('2d')
 ctx.setTransform(ratio,0,0,ratio,0,0)
 const range=duration(),x=v=>Math.round((v-origin)*w/range),dx=range/w,mid=h/2+5
 const rect=(a,b,c,d,color)=>{ctx.fillStyle=color;ctx.fillRect(a,b,c,d)}
 const label=(s,a,b,color)=>{ctx.fillStyle=color;ctx.font='11px Consolas,monospace';ctx.fillText(s,a,b)}
 ctx.clearRect(0,0,w,h)
 rect(x(starts[0]),0,x(starts.at(-1))-x(starts[0]),h,'#191c31')
 rect(x(starts[selected]),0,Math.max(1,x(starts[selected+1])-x(starts[selected])),h,'#302e53')
 const grid=[5,10,20,25,50,100,200,250,500,1000,2000,5000,10000,15000,30000,60000,120000].find(t=>t/dx>=70)||180000
 for(let v=Math.ceil(origin/grid)*grid;v<=origin+range;v+=grid){
  rect(x(v),22,1,h-22,'#393951');label(v+'',x(v)+4,15,'#969fbb')
 }
 rect(0,mid, w,1,'#474a6a')
 for(let a=0;a<w;a++){
  let amp=0
  for(let i=Math.floor(origin+a*dx),j=Math.min(ms,Math.ceil(origin+(a+1)*dx));i<j;i++)amp=Math.max(amp,peaks[i])
  const bar=Math.round((h-66)*.5*Math.sqrt(amp/(max||1)))
  if(bar)rect(a,mid-bar,1,2*bar+1,'#ab9aff')
 }
 for(const v of starts)if(x(v)>=0&&x(v)<=w)rect(x(v),h-14,1,14,'#8388ab')
 for(const v of hits)if(x(v)>=0&&x(v)<=w)rect(x(v)-2,h-20,4,8,'#fc987b')
 for(const [frame,ms] of job.settings.pins){
  const pos=x(ms)
  if(pos<0||pos>w)continue
  rect(Math.min(w-1,pos),23,1,h-23,'#c6fb79')
  ctx.save();ctx.translate(Math.max(5,Math.min(w-5,pos)),24);ctx.rotate(Math.PI/4);rect(-4,-4,8,8,'#c6fb79');ctx.restore()
 }
 const cursor=Math.min(w-2,x(head))
 if(head>=origin&&head<=origin+range){
  rect(cursor,0,2,h,'#fff7e9')
  rect(Math.min(w-10,Math.max(0,cursor-4)),0,10,4,'#fff7e9')
 }
}
function stepTo(v,focus=true){
 if(!job||busy)return
 halt()
 head=Math.round(Math.min(job.sound.ms,Math.max(0,v)))
 if(focus||head<origin||head>origin+duration())center()
 poseAt(head);timeUI()
}
$('wave').onpointerdown=e=>{
 if(!job)return
 const bounds=e.target.getBoundingClientRect()
 stepTo(origin+(e.clientX-bounds.left)*duration()/bounds.width,false)
}
$('play').onclick=()=>play()
$('listen').onclick=()=>play(true)
$('loop').onchange=()=>{if(source){halt();play()}}
$('fit').onclick=()=>zoomTo(1)
$('plus').onclick=()=>zoomTo(zoom*2)
$('minus').onclick=()=>zoomTo(zoom/2)
$('back').onclick=()=>stepTo(head-1,false)
$('step').onclick=()=>stepTo(head+1,false)
$('time').onfocus=()=>{if(source)halt()}
$('time').onchange=()=>{
 const v=$('time').valueAsNumber
 if(number(v,0,job.sound.ms))stepTo(v)
 else{$('time').value=head;warn('settings')}
}
$('snap').onclick=()=>{
 const hits=job.sound.hits
 if(hits.length)stepTo(hits.reduce((a,v)=>Math.abs(v-head)<Math.abs(a-head)?v:a))
}
function poseAt(v){
 const list=original?job.plan.before:job.plan.starts
 showPose(where(list,v))
}
function scalePose(){
 if(!job)return
 const w=job.sprite.w,h=job.sprite.h,space=$('board')
 const zoom=Math.max(.001,Math.min((space.clientWidth-12)/w,(space.clientHeight-12)/h))
 $('pose').style.width=(w*zoom)+'px';$('pose').style.height=(h*zoom)+'px'
}
function showPose(i){
 if(live>=0)$('film').children[live]?.classList.remove('live')
 live=i
 const c=$('pose'),{w,h}=job.sprite
 if(c.width!==w)c.width=w
 if(c.height!==h)c.height=h
 const ctx=c.getContext('2d');ctx.clearRect(0,0,w,h)
 if(i>=0){ctx.drawImage(job.frames[i],0,0);$('film').children[i]?.classList.add('live')}
 put('frame',i<0?tr('Outside clip','範囲外'):id(i)+'  ·  '+(i+1)+' / '+job.frames.length)
 scalePose()
}
new ResizeObserver(()=>{graph();scalePose()}).observe($('scope'))
new ResizeObserver(scalePose).observe($('board'))
