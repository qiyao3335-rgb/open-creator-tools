'use strict';
const Player=(()=>{
 const canvas=$('scope'),ctx=canvas.getContext('2d');
 let data=null,doc=null,context=null,src=null,notice='',drag=-1,ticket=0,pending=0,peaks=null;
 const mint='#83edd2',orange='#ffad7b',muted='#bcb6d1';
 function stop(){
  ticket++;
  if(src){src.onended=null;src.stop();src=null}
  $('stop').disabled=true;
  for(const key of ['playA','playB'])$(key).classList.remove('live')
 }
 function ready(r){return !!data&&Media.validate(doc,r)&&r[1]<=data.length}
 function update(){
  const r=range();
  $('seek').disabled=!ready(r)||notice!=='listenNote'||r[1]-r[0]<4||r[1]-r[0]===doc.total;
  $('playA').disabled=!ready(doc?.interval);$('playB').disabled=!ready(r);$('stop').disabled=!src;
  $('decode').textContent=t(notice);
  if(data&&notice==='listenNote'&&ready(r)){
   let diff=0;
   for(let i=0;i<data.numberOfChannels;i++){const a=data.getChannelData(i);diff=Math.max(diff,Math.abs(a[r[0]]-a[r[1]-1]))}
   $('decode').textContent=t('jump')+'  '+diff.toFixed(4)+'  ·  '+(ja?'両端をドラッグ':'Drag ends to edit')
  }
  draw()
 }
 function overview(buf){
  const n=Math.min(2400,buf.length),p=new Float32Array(n);
  for(let c=0;c<buf.numberOfChannels;c++){
   const a=buf.getChannelData(c);
   for(let i=0;i<n;i++){
    const end=Math.floor((i+1)*a.length/n);let high=p[i];
    for(let j=Math.floor(i*a.length/n);j<end;j++)high=Math.max(high,Math.abs(a[j]));p[i]=high
   }
  }
  return p
 }
 async function load(d){
  stop();doc=d;data=null;peaks=null;drag=-1;
  if(d.total>16000000||d.total>d.rate*300){notice='longClip';update();return}
  notice='render';update();
  try{
   const offline=new OfflineAudioContext(d.channels,1,d.rate);
   const buf=await offline.decodeAudioData(Uint8Array.from(d.b).buffer);
   if(doc!==d)return;
   if(buf.sampleRate!==d.rate||buf.numberOfChannels!==d.channels)throw Error('decode');
   data=buf;peaks=overview(buf);
   notice=buf.length===d.total?'listenNote':'decoderDiff'
  }catch{if(doc!==d)return;notice='playError';data=null}
  update()
 }
 async function listen(k){
  stop();const serial=ticket,r=k==='playA'?doc.interval:range();
  if(!ready(r))return;
  try{
   context??=new AudioContext();await context.resume();if(serial!==ticket)return;
   const n=Math.min(Math.round(doc.rate*.8),r[1]-r[0]),loop=Math.min(24,Math.max(1,Math.ceil(.32*doc.rate/n))),m=n*loop;
   const out=context.createBuffer(doc.channels,2*m,doc.rate);
   for(let c=0;c<doc.channels;c++){
    const samples=data.getChannelData(c),to=out.getChannelData(c);
    for(let i=0;i<loop;i++){
     to.set(samples.subarray(r[1]-n,r[1]),n*i);
     to.set(samples.subarray(r[0],r[0]+n),m+n*i)
    }
   }
   const source=context.createBufferSource(),gain=context.createGain(),start=context.currentTime,fade=Math.min(.008,out.duration/4);
   source.buffer=out;source.connect(gain).connect(context.destination);
   gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.55,start+fade);
   gain.gain.setValueAtTime(.55,start+out.duration-fade);gain.gain.linearRampToValueAtTime(0,start+out.duration);
   source.onended=()=>{if(src===source){src=null;stop()}};source.start();src=source;
   $(k).classList.add('live');$('stop').disabled=false
  }catch{stop();warn({code:'playError'})}
 }
 function draw(){if(!pending)pending=requestAnimationFrame(()=>{pending=0;paint()})}
 function paint(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!doc||w<50)return;
  const dpr=Math.min(2.5,devicePixelRatio||1),W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  ctx.setTransform(W/w,0,0,H/h,0,0);ctx.clearRect(0,0,w,h);
  function rect(x,y,a,b,c){ctx.fillStyle=c;ctx.fillRect(x,y,a,b)}
  function label(x,y,v,c=muted,align='left',n=11){
   ctx.fillStyle=c;ctx.font='bold '+n+'px Consolas, "Yu Gothic UI", monospace';
   ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(v,x,y)
  }
  const a=range(),valid=Media.validate(doc,a),pad=9,ew=w-pad*2;
  const X=f=>Math.round(pad+ew*f/doc.total),u=valid?X(a[0]):pad,v=valid?X(a[1]):w-pad;
  rect(pad,28,ew,74,'#1b192a');
  if(valid)rect(u,28,v-u,74,'#303a48');
  for(let i=0;i<=8;i++){
   const x=pad+Math.round(ew*i/8);rect(x,28,1,74,'#b4bdd118');
   if(i%(w<460?4:2)===0)label(x,115,(doc.total/doc.rate*i/8).toFixed(2)+'s',muted,i===0?'left':i===8?'right':'center',10)
  }
  rect(pad,65,ew,1,'#ffffff33');
  if(peaks){
   let max=.00001;for(const y of peaks)max=Math.max(max,y);
   for(let j=0;j<ew;j+=3){
    let gain=0;for(let p=Math.floor(j*peaks.length/ew);p<Math.ceil(Math.min(ew,j+3)*peaks.length/ew);p++)gain=Math.max(gain,peaks[p]);
    const y=1+gain/max*33,x=pad+j;rect(x,65-y,2,y*2,valid&&x>=u&&x<=v?'#b9b3ff':'#726a8a')
   }
  }else label(w/2,65,t(notice),'#d5d2e5','center');
  if(valid){
   for(const [x,c,k] of [[u,mint,'starts'],[v,orange,'ends']]){
    rect(x-1,20,2,85,c);rect(x-5,20,10,8,c);
    const tx=Math.min(w-15,Math.max(15,x));label(tx,12,t(k),c,'center')
   }
  }
  const mid=Math.round(w/2),y=170,margin=10;
  rect(margin,131,mid-margin,78,'#372f3e');rect(mid,131,w-mid-margin,78,'#21333c');
  rect(margin,y,w-2*margin,1,'#908ca555');
  if(ready(a)){
   const span=Math.min(Math.round(+$('zoom').value*doc.rate/1000),a[1]-a[0]);
   const peak=new Float32Array(w|0);let norm=.00001;
   for(let c=0;c<doc.channels;c++){
    const s=data.getChannelData(c);
    for(let side=0;side<2;side++){
     const first=side?a[0]:a[1]-span;
     for(let i=0;i<span;i++){
      const x=side?mid+Math.floor(i*(w-mid-margin)/span):margin+Math.floor(i*(mid-margin)/span);
      const v=Math.abs(s[first+i]);peak[x]=Math.max(peak[x],v);norm=Math.max(norm,v)
     }
    }
   }
   for(let x=margin;x<w-margin;x++){const h=peak[x]*27/norm;rect(x,y-h,1,2*h,x<mid?orange:mint)}
   rect(mid-1,130,2,80,'#fdf7e9');label(17,141,t('tail')+'  '+(a[1]-1),orange);label(w-17,141,t('head')+'  '+a[0],mint,'right');
   label(mid,140,'↪','#fff','center',13)
  }else label(mid,170,valid?'—':t('noPoints'),'#ece9f8','center')
 }
 function sample(e){
  const w=canvas.clientWidth-18;
  return Math.round(doc.total*Math.max(0,Math.min(1,(e.offsetX-9)/w)))
 }
 function move(e){
  if(drag===-1)return;const a=range();if(!Media.validate(doc,a))return;
  const f=sample(e);a[drag]=drag===0?Math.min(a[1]-1,f):Math.max(a[0]+1,f);preview(a)
 }
 canvas.onpointerdown=e=>{
  if(e.offsetY>112||e.button!==0)return;
  const a=range();if(!Media.validate(doc,a))return;
  const f=sample(e);drag=Math.abs(a[0]-f)<=Math.abs(a[1]-f)?0:1;
  canvas.setPointerCapture(e.pointerId);move(e)
 };
 canvas.onpointermove=move;canvas.onpointerup=canvas.onlostpointercapture=()=>{drag=-1};
 $('seek').onclick=()=>{
  if(!ready(range())||data.length!==doc.total)return;
  stop();
  const r=Seam.find(Array.from({length:data.numberOfChannels},(_,c)=>data.getChannelData(c)),doc.rate,range());
  if(!r){message(t('seek'),[t('noBetter')]);return}
  message(t('seek'),[t('near'),t('jump')+'    '+r.old.toFixed(6)+'  →  '+r.now.toFixed(6),
    t('shifted')+'   '+(r.delta>0?'+':'')+r.delta+'   '+t('samples')+'    /    '+(1000*r.delta/doc.rate).toFixed(3)+' ms',
    span(range())+'   ⇢   '+span(r.range)],()=>preview(r.range,{origin:'seam',rate:doc.rate}),'fill')
 };
 $('zoom').onchange=draw;
 $('playA').onclick=()=>listen('playA');$('playB').onclick=()=>listen('playB');$('stop').onclick=stop;
 new ResizeObserver(draw).observe(canvas.parentElement);
 return {load,update,stop}
})();

