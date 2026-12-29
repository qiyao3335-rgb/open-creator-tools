'use strict'
let m,ix=0,stem=0,pending=false,context,player=null,serial=0,runAfter=null
const $=id=>document.getElementById(id),write=(k,s)=>$(k).textContent=s
const el=(tag,cls='',s='')=>{const o=document.createElement(tag);o.className=cls;o.textContent=s;return o}
function button(title,fn,cls=''){
 const b=el('button',cls,title);b.onclick=fn;return b
}
function errorLine(e){
 return (e.code==='start'?t('startErr'):labels[e.code]?t(e.code):t('fail'))+(e.where?' · '+e.where:'')
}
function tell(v='',bad=false){write('msg',v);$('msg').hidden=!v;$('msg').className=bad?'bad':''}
function ask(q,v,fn){
 write('question',t(q));write('why',v);runAfter=fn;$('decide').showModal()
}
function useModel(next){
 stop();m=next;ix=Math.max(m.blocks.findIndex(b=>b.options.length>1),0)
 pending=false;stem=0;$('named').checked=false;$('stamp').checked=$('seams').checked=false;$('timing').open=next.hasRef||next.clock==='bwf';$('fade').value='0';tell('');draw()
}
function pick(i){stop();ix=i;tell();draw()}
function change(choice){
 if(pending&&m.blocks[ix].choice!==null)return
 const b=m.blocks[ix],prior=b.choice
 if(choice===null)b.choice=b.options.length===1?0:null
 else decide(b,choice)
 if(b.choice!==prior){
  delete b.ramp
  if(m.blocks[ix+1])delete m.blocks[ix+1].ramp
 }
 if(pending&&b.choice!==null){
  const j=unresolved()
  if(j===-1)pending=false
  else ix=j
 }
 pick(ix)
}
function unresolved(){
 const ids=m.blocks.map((b,j)=>b.choice===null?j:-1).filter(j=>j>=0)
 return ids.find(j=>j>ix)??ids[0]??-1
}
function stop(){
 serial++
 if(player){player.onended=null;try{player.stop()}catch{}player.disconnect();player=null}
 write('playing','');$('stop').disabled=true
}
async function listen(candidate,dry=false){
 stop();const key=serial
 try{
  context??=new AudioContext()
  await context.resume()
  if(key!==serial)return
  const w=m.waves[stem],b=m.blocks[ix],k=w.bits/8
  let data
  if(candidate){
   const start=atA(m,candidate.at),end=Math.min(start+w.sr*4,atA(m,candidate.at+b.q-b.r))
   data=w.data.subarray(start*w.block,end*w.block)
  }else{
   const pos=atB(m,b.r)
   data=splice(m,w,dry?0:+$('fade').value,Math.max(0,pos-w.sr),Math.min(m.size,pos+w.sr*3),true,dry)
  }
  const count=data.length/w.block,buffer=context.createBuffer(w.ch,count,w.sr)
  for(let c=0;c<w.ch;c++){
   const a=buffer.getChannelData(c)
   for(let j=0;j<count;j++)a[j]=signed(data,j*w.block+k*c,k)/(2**(w.bits-1))*.6
  }
  player=context.createBufferSource();player.buffer=buffer;player.connect(context.destination)
  player.onended=()=>{if(key===serial)stop()}
  player.start();write('playing',t('playing')+' · '+(candidate?'A':dry?t('hard'):'B'));$('stop').disabled=false
 }catch(e){if(key===serial){stop();tell(t('fail'),true)}}
}
function lanes(){
 if(!m)return
 const w=m.waves[stem],b=m.blocks[ix],k=w.bits/8
 const old=m.old.map(v=>({r:v.r,q:v.q,value:v.key||'BL',source:v.r,kind:'old'}))
 const fresh=m.blocks.map((v,j)=>({r:v.r,q:v.q,value:v.item?.key||'—',source:v.options[v.choice]?.at,
  kind:v.choice===null?v.options.length?'repeat':'insert':v.choice===-1?'mute':'match',index:j}))
 const colors={old:['#304473','#90afff'],match:['#165563','#53dfbf'],repeat:['#835123','#ffd186'],insert:['#883c4a','#ff978a'],mute:['#35415b','#c4ccdb']}
 function lane(id,set,base,end,top){
  const area=$(id),canvas=el('canvas'),width=Math.round(area.clientWidth)
  if(!width)return
  const ctx=canvas.getContext('2d'),h=area.clientHeight
  canvas.width=width*2;canvas.height=h*2;ctx.scale(2,2);area.replaceChildren(canvas)
  const x=f=>Math.round((f-base)*width/(end-base))
  for(const v of set){
   const l=x(v.r),r=x(v.q),px=r-l
   if(!px)continue
   const [bg,fg]=colors[v.kind]
   ctx.fillStyle=bg;ctx.fillRect(l,0,Math.max(1,px-2),h)
   ctx.fillStyle=fg
   if(v.source!=null){
    const from=atA(m,v.source),n=atA(m,v.source+v.q-v.r)-from
    for(let j=0;j<px-1;j+=2){
     const start=from+Math.floor(j*n/px),stop=Math.min(w.n,from+Math.floor((j+2)*n/px))
     let max=0
     for(let f=start;f<stop;f+=Math.ceil((stop-start)/64)){
       for(let c=0;c<w.ch;c++)max=Math.max(max,Math.abs(signed(w.data,f*w.block+c*k,k)))
     }
     const amp=Math.max(.7,Math.min(16,max/2**(w.bits-1)*46))
     ctx.fillRect(l+j,h*.66-amp,1.3,amp*2)
    }
   }else{
    ctx.fillRect(l+2,h*.66,Math.max(0,px-5),1)
    if(v.kind!=='mute')for(let j=9;j<px-9;j+=10){
     ctx.strokeStyle=fg+'80';ctx.beginPath();ctx.moveTo(l+j,h-6);ctx.lineTo(l+j+7,h-34);ctx.stroke()
    }
   }
   if(px>=31){
    const tag=el('span','',v.value);tag.style.left=l+'px';tag.style.width=px+'px';area.append(tag)
   }
  }
  const marks=pending&&b.choice!==null?[]:top?b.options.map((opt,n)=>[opt.at,opt.at+b.q-b.r,n===b.choice]):[[b.r,b.q,true]]
  for(const [a,q,take] of marks){
   const l=x(a),r=x(q)
   ctx.strokeStyle=take?'#ffffff':'#ffcd76';ctx.lineWidth=2;ctx.strokeRect(l+1,1,Math.max(1,r-l-3),h-2)
  }
 }
 lane('aLane',old,m.origin,m.old.at(-1).q,true)
 lane('bLane',fresh,m.start,m.end,false)
}
function draw(){
 if($('recall'))$('recall').hidden=m.sample
 document.documentElement.lang=lang?'ja':'en'
 document.querySelectorAll('[data-t]').forEach(o=>o.textContent=t(o.dataset.t))
 const b=m.blocks[ix],s=totals(m),clock=f=>tc(f,m.fps)
 write('context',t(m.sample?'free':'real')+'   /   '+displayRate(m.fps))
 write('stats',`A  ${clock(m.origin)}    →    B  ${clock(m.start)}    /    ${m.sr/1000} kHz`)
 $('stem').replaceChildren(...m.waves.map((w,i)=>new Option(`${pad(i+1)}  ${w.name}  ·  ${w.bits} bit  ${w.ch}ch`,i)))
 $('stem').value=stem
 write('source',`${t('placed')}  ${s.copy}/${s.total} f   ·   ${t('mute')}  ${s.silent} f`)
 write('counts',s.wait?`${s.wait} ${t('wait')}   /   ${m.blocks.length}`:t('ready')+'  ·  '+m.size.toLocaleString()+' samples')
 $('save').disabled=!!s.wait;$('unplaced').disabled=!s.unknown;$('next').disabled=!s.wait
 $('pending').setAttribute('aria-pressed',String(pending))
 const list=$('list'),offset=list.scrollTop
 const count=m.blocks.filter(b=>b.ramp!=null).length
 $('localCount').hidden=!count;write('localCount',count+' '+t('custom'))
 const els=[]
 for(const [i,v] of m.blocks.entries()){
  if(pending&&v.choice!==null)continue
  const row=button('',()=>pick(i),'block'),kind=status(v)
  row.classList.toggle('localEdge',v.ramp!=null);row.dataset.i=String(i);row.setAttribute('aria-pressed',String(i===ix))
  row.title=clock(v.r)+' – '+clock(v.q)+'  '+(v.item?.key||'—')
  row.append(el('span','',clock(v.r)),el('span','',v.item?.key||'—'),el('span','',(v.q-v.r)+' f'),el('span','status '+kind,t(kind)))
  els.push(row)
 }
 list.replaceChildren(...(els.length?els:[el('p','nothing',t('none'))]))
 list.scrollTop=offset
 const focus=list.querySelector('[aria-pressed=true]')
 if(focus){
  const box=focus.getBoundingClientRect(),rect=list.getBoundingClientRect()
  if(box.bottom>rect.bottom||box.top<rect.top)list.scrollTop+=box.top-rect.top-(list.clientHeight-box.height)/2
 }
 write('focus','#'+pad(ix+1)+'  /  '+t(status(b)));write('span',clock(b.r)+' – '+clock(b.q))
 write('clip',(b.item?.key||t(b.reason))+(b.src!==null?'  ·  '+clock(b.src):''))
 write('hint',t(b.options.length>1?'repeatTip':b.options.length?'matchTip':'noTip'))
 const choices=$('choices');choices.replaceChildren()
 b.options.forEach((opt,i)=>{
  const node=el('div','option'+(b.choice===i?' live':'')),l=el('div','','A  '+clock(opt.at))
  l.append(el('small','','#'+opt.old.event+'  ·  '+(b.q-b.r)+' f'))
  const btn=button(t(i===b.choice?'active':'use'),()=>change(i),i===b.choice?'':'primary')
  btn.disabled=i===b.choice
  node.append(l,button(t('hear'),()=>listen(opt)),btn);choices.append(node)
 })
 $('silence').disabled=b.choice===-1
 $('undo').disabled=b.choice===(b.options.length===1?0:null)
 timingView();lanes();drawSeam()
}
function download(name,data){
 const a=el('a');a.href=URL.createObjectURL(data);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);tell(t('success'))
}
function boot(){
 $('back').onclick=()=>$('decide').close()
 $('yes').onclick=()=>{$('decide').close();runAfter()}
 $('lang').onclick=()=>{lang=1-lang;pick(ix)}
 $('reset').onclick=()=>ask('confirm',t('replace'),()=>useModel(example()))
 $('bLane').onclick=e=>{
  const rect=e.currentTarget.getBoundingClientRect()
  const f=Math.floor((e.clientX-rect.left)/rect.width*(m.end-m.start)+m.start)
  const j=m.blocks.findIndex(v=>f>=v.r&&f<v.q)
  if(j>=0){pending=false;pick(j)}
 }
 $('stem').onchange=()=>{stem=+$('stem').value;stop();lanes();drawSeam()}
 $('stamp').onchange=timingView
 $('dry').onclick=()=>listen(null,true)
 $('fade').onchange=()=>{stop();tell();drawSeam()}
 $('localRamp').onchange=()=>{
  stop();tell()
  const b=m.blocks[ix]
  if(!isSeam(edgeKind(m,ix,indexRuns(m,0))))return
  if($('localRamp').value==='auto')delete b.ramp
  else b.ramp=+$('localRamp').value
  draw()
 }
 $('pending').onclick=()=>{pending=!pending;pick(pending&&unresolved()!==-1?m.blocks.findIndex(v=>v.choice===null):ix)}
 $('next').onclick=()=>{const j=unresolved();if(j>=0)pick(j)}
 $('unplaced').onclick=()=>{
  const blocks=m.blocks.filter(v=>v.choice===null&&!v.options.length)
  const why=blocks.length+'  ·  '+blocks.reduce((sum,r)=>sum+r.q-r.r,0)+' f\n'+t('explain')
  ask('sure',why,()=>{for(const v of blocks)decide(v,-1);pending=false;pick(unresolved()===-1?ix:unresolved())})
 }
 $('silence').onclick=()=>change(-1);$('undo').onclick=()=>change(null)
 $('stop').onclick=stop;$('listen').onclick=()=>listen(null)
 $('report').onclick=()=>download('CutFerry-map.csv',new Blob([mapCSV(m,+$('fade').value)],{type:'text/csv'}))
 $('save').onclick=()=>{
  stop()
  try{download('CutFerry-guide.zip',output(m,+$('fade').value,$('named').checked,$('stamp').checked,$('seams').checked))}
  catch(e){tell(errorLine(e),true)}
 }
 window.addEventListener('resize',()=>{lanes();drawSeam()})
 useModel(example())
}
