let onion=false,model=null,f=0,item=0,tool='pin',marks=true,flip=false,zoom=false,practice=true
let undo=[],redo=[],dirty=false,busy=false,playing=false,timer=0,hide=0,drag=null,frameView,gripView
let dialStart=null,opened=0
const blank=()=>document.createElement('canvas')
const pos=()=>model.poses[f],gear=()=>model.items[item],clamp=(v,a,b)=>Math.min(Math.max(v,a),b)
const fmt=n=>String(n).padStart(2,'0')
const press=(el,b)=>el.setAttribute('aria-pressed',String(b))
const json=()=>JSON.stringify(Bake.recipe(model))
function toast(s,ms=4600){
 clearTimeout(hide);set('message',s);$('message').hidden=!s
 if(ms)hide=setTimeout(()=>$('message').hidden=true,ms)
}
function make(tag,text,parent){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function reset(m,example){
 onion=false;model=m;practice=example;f=0;item=0;tool='pin';zoom=false;flip=false;marks=true
 undo=[];redo=[];dirty=false;drag=null;dialStart=null;opened++
 stop();toast('');refresh();$('strip').scrollLeft=0;$('items').scrollTop=0
}
async function example(){
 if(busy)return
 busy=true;stop();$('studio').inert=true
 try{
  const load=k=>Pixels.decode(Uint8Array.from(atob(demoImages[k]),c=>c.charCodeAt(0)))
  const m=await Bake.create(await load('ember'),4,2,8,await Promise.all(['star','mallet','crystal'].map(load)))
  const r=Bake.recipe(m);r.poses=timing.poses;timing.gear.forEach((x,i)=>Object.assign(r.gear[i],x));Bake.restore(m,r)
  reset(m,true)
 }catch(e){toast(errorText(e),0)}
 finally{busy=false;$('studio').inert=false}
}
function push(snapshot){
 if(snapshot===json())return
 undo.push(snapshot);redo=[];dirty=true
 while(undo.length>48||undo.length>1&&undo.reduce((n,t)=>n+t.length,0)>7000000)undo.shift()
}
function change(fn){
 if(!model||busy||drag)return
 stop();const before=json();fn();push(before);refresh()
}
function historyStep(past,future){
 if(!past.length||busy||drag)return
 stop();future.push(json());Bake.restore(model,JSON.parse(past.pop()));dirty=true;refresh()
}
function raw(c,im){
 c.width=im.w;c.height=im.h
 c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.rgba.buffer,im.rgba.byteOffset,im.rgba.byteLength),im.w,im.h),0,0)
}
function fit(c,im,area,margin){
 c.width=c.clientWidth;c.height=c.clientHeight
 const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false
 const scale=Math.min((c.width-2*margin)/area.w,(c.height-2*margin)/area.h)
 const s=scale>=1?Math.floor(scale):Math.max(.01,scale)
 const ox=Math.floor((c.width-area.w*s)/2),oy=Math.floor((c.height-area.h*s)/2)
 const b=blank();raw(b,im)
 ctx.drawImage(b,ox-area.x*s,oy-area.y*s,im.w*s,im.h*s)
 return {s,ox,oy,ctx}
}
function cross(ctx,x,y,s){
 ctx.save();ctx.translate(x,y)
 ctx.lineWidth=3;ctx.strokeStyle='#221d36';ctx.beginPath();ctx.arc(0,0,Math.max(6,s*.8),0,Math.PI*2);ctx.stroke()
 ctx.lineWidth=1.5;ctx.strokeStyle='#f5ffda';ctx.stroke()
 ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(12,0);ctx.moveTo(0,-12);ctx.lineTo(0,12);ctx.stroke()
 ctx.fillStyle='#142138';ctx.fillRect(-2,-2,4,4);ctx.fillStyle='#93ffee';ctx.fillRect(-1,-1,2,2);ctx.restore()
}
function drawPivot(){
 const it=gear(),a=it.im
 gripView=fit($('pivot'),a,{w:a.w,h:a.h,x:0,y:0},8)
 const {ctx,s,ox,oy}=gripView;cross(ctx,ox+(it.px+.5)*s,oy+(it.py+.5)*s,s)
 set('localGrip',it.px+' , '+it.py)
}
function drawStage(){
 if(!model||!$('view').clientWidth)return
 const m=model,p=pos(),g=Bake.bounds(m,true)
 const im=Bake.frame(m,f,item,g),shown=flip?Bake.reflect(im):im
 const area=zoom?{x:g.pad,y:g.top,w:m.w,h:m.h}:{x:0,y:0,w:g.w,h:g.h}
 const a=fit($('view'),shown,area,zoom?4:8)
 if(drag?.target===$('view')&&tool==='pin'){
  const {s,ox,oy}=drag.map,b=blank()
  raw(b,shown);a.ctx.clearRect(0,0,a.ctx.canvas.width,a.ctx.canvas.height)
  a.ctx.drawImage(b,ox-g.pad*s,oy-g.top*s,shown.w*s,shown.h*s)
  Object.assign(a,{s,ox:ox-(g.pad-area.x)*s,oy:oy-(g.top-area.y)*s})
 }
 const {ctx,s}=a,ox=a.ox+(g.pad-area.x)*s,oy=a.oy+(g.top-area.y)*s
 frameView={s,ox,oy}
 if(onion&&!playing&&m.poses.length>1&&(f||m.loop)){
  const last=(f+m.poses.length-1)%m.poses.length,prior=m.poses[last]
  const ghost=Bake.frame(m,last,prior.ready?item:-1,g),b=blank()
  raw(b,flip?Bake.reflect(ghost):ghost)
  ctx.save();ctx.globalAlpha=.29;ctx.globalCompositeOperation='destination-over'
  ctx.drawImage(b,ox-g.pad*s,oy-g.top*s,g.w*s,g.h*s);ctx.restore()
 }
 const cx=x=>ox+(flip?m.w-1-x:x)*s,cy=y=>oy+y*s
 if(!playing&&marks){
  ctx.save();ctx.lineWidth=1;ctx.strokeStyle='#dbceff98';ctx.setLineDash([4,5]);ctx.strokeRect(ox+.5,oy+.5,m.w*s,m.h*s);ctx.restore()
 }
 if(!playing&&tool!=='pin'&&p.z==='front'){
  ctx.fillStyle='#63f7d591'
  for(const n of p.mask)ctx.fillRect(cx(n%m.w),cy(Math.floor(n/m.w)),s,s)
 }
 if(!playing&&marks&&p.z!=='off')cross(ctx,cx(p.x)+s/2,cy(p.y)+s/2,s)
 set('stageHint',playing?w('playing'):p.z==='off'?w('off'):(!p.ready?w('unplaced'):im.stats.shown===0?L('No item visible','装備が見えません'):L('Visible pixels ','表示画素 ')+im.stats.shown+L('  ·  Missed ','  /  回転で未使用 ')+im.stats.unread))
 set('which',(flip?'↔  ':'')+L('FRAME ','コマ ')+fmt(f+1)+' / '+fmt(m.poses.length))
 set('coverage',p.mask.length+L(' covered cells',' ピクセル指定'))
}
function propList(){
 const host=$('items'),scroll=host.scrollTop;host.replaceChildren()
 model.items.forEach((it,i)=>{
  const b=make('button','',host);b.title=it.name||'Item '+(i+1);press(b,i===item)
  raw(make('canvas','',b),it.im)
  make('span',practice?[L('Star','星'),L('Mallet','ハンマー'),L('Crystal','結晶')][i]:fmt(i+1)+' '+(it.name||'PNG'),b)
  b.onclick=()=>{if(!drag){item=i;refresh()}}
 });host.scrollTop=scroll
}
function strip(){
 const m=model,host=$('strip'),scroll=host.scrollLeft,g=Bake.bounds(m,true)
 host.replaceChildren()
 m.poses.forEach((p,i)=>{
  const btn=make('button','',host);press(btn,i===f)
  const image=Bake.frame(m,i,item,g);raw(make('canvas','',btn),flip?Bake.reflect(image):image)
  const info=make('span','',btn);make('b',fmt(i+1),info);make('strong',p.z==='off'?'—':p.ready?p.ms+'ms':'?',info)
  if(!p.ready&&p.z!=='off')btn.classList.add('warn')
  btn.onclick=()=>select(i)
 })
 host.scrollLeft=scroll
}
function settings(){
 const p=pos(),it=gear(),ready=p.ready||p.z==='off'
 set('ready',w(p.z==='off'?'off':ready?'marked':'unmarked'));$('ready').classList.toggle('warn',!ready)
 set('tip',w(tool!=='pin'&&p.z!=='front'?'backTip':tool+'Tip'))
 set('play',w(playing?'pause':'play'));$('play').classList.toggle('playing',playing)
 for(const a of ['px','py']){$(a).min=0;$(a).max=(a==='px'?model.w:model.h)-1}
 for(const [id,val] of Object.entries({px:p.x,py:p.y,duration:p.ms,depth:p.z,angle:p.angle,dial:p.angle,trim:it.trim}))$(id).value=val
 $('loop').checked=model.loop;$('both').checked=model.mirror
 for(const b of $('tools').children)press(b,b.dataset.mode===tool)
 for(const [key,on] of [['onion',onion],['marks',marks],['mirror',flip],['zoom',zoom]])press($(key),on)
 $('copy').disabled=f===0||!model.poses[f-1]?.ready&&model.poses[f-1]?.z!=='off'
 $('fill').disabled=!p.ready||p.z==='off'||model.poses.every(a=>a.ready||a.z==='off')
 $('refine').disabled=!p.ready||p.z==='off'
 $('clear').disabled=!p.mask.length
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
function summary(){
 const m=model,n=m.poses.length,moved=m.poses.filter(p=>p.ready||p.z==='off').length
 set('subtitle',w(practice?'practice':'local')+'   /   '+m.w+' × '+m.h+' px   /   '+n+L(' frames   /   ',' コマ   /   ')+m.items.length+L(' items',' 装備'))
 set('motionButton',w('motions')+'  ·  '+m.motions.actions.length)
 set('scope',w('scope'));set('tagline',pro?'PRO':'DEMO');set('amount',m.items.length+' / 8')
 let text=''
 try{
  const g=Bake.plan(m)
  text=moved<n?moved+' / '+n+' · '+w('unplaced'):L('Cell ','セル ')+g.w+' × '+g.h+' px   /   '+g.ww+' × '+g.hh+' px   /   '+(m.items.length+1)*(m.mirror?2:1)+L(' PNGs   /   ',' 枚   /   ')+m.poses.reduce((a,p)=>a+p.ms,0)+' ms'
 }catch(e){text=errorText(e)}
 set('summary',text)
}
function refresh(){
 localize();if(!model)return
 propList();strip();settings();summary();drawPivot();drawStage()
}
function select(i,manual=true){
 if(!model||drag||busy)return
 if(manual)stop()
 f=(i+model.poses.length)%model.poses.length
 Array.from($('strip').children).forEach((b,i)=>press(b,i===f))
 const b=$('strip').children[f]
 if(b){
  const host=$('strip'),a=host.getBoundingClientRect(),r=b.getBoundingClientRect()
  if(r.right>a.right)host.scrollLeft+=r.right-a.right
  if(r.left<a.left)host.scrollLeft+=r.left-a.left
 }
 settings();drawStage()
}
function stop(){
 playing=false;clearTimeout(timer)
 if(model){set('play',w('play'));$('play').classList.remove('playing')}
}
function toggle(){
 if(!model||drag||busy)return
 if(playing){stop();drawStage();return}
 if(f===model.poses.length-1&&!model.loop)select(0)
 playing=true;settings();drawStage()
 const tick=()=>{
  if(!playing)return
  if(!model.loop&&f===model.poses.length-1){stop();drawStage();return}
  select(f+1,false);timer=setTimeout(tick,pos().ms)
 }
 timer=setTimeout(tick,pos().ms)
}
function paintAt(e){
 const t=drag.target,rect=t.getBoundingClientRect(),main=t===$('view'),p=pos(),it=gear()
 const {s,ox,oy}=drag.map
 let x=Math.floor(((e.clientX-rect.left)*t.width/rect.width-ox)/s),y=Math.floor(((e.clientY-rect.top)*t.height/rect.height-oy)/s)
 if(main&&flip)x=model.w-1-x
 if(x<0||x>=(main?model.w:it.im.w)||y<0||y>=(main?model.h:it.im.h)){drag.last=null;return}
 if(!main){it.px=x;it.py=y;drawPivot()}
 else if(tool==='pin'){p.x=x;p.y=y;p.ready=true;$('px').value=x;$('py').value=y}
 else{
  const [a,b]=drag.last||[x,y],steps=Math.max(1,Math.abs(x-a),Math.abs(y-b))
  for(let i=0;i<=steps;i++){
   const k=Math.round(a+(x-a)*i/steps)+model.w*Math.round(b+(y-b)*i/steps)
   if(tool==='cover'&&model.tiles[f].rgba[k*4+3])drag.mask.add(k)
   if(tool==='erase')drag.mask.delete(k)
  }
  drag.last=[x,y];p.mask=[...drag.mask].sort((a,b)=>a-b)
 }
 drawStage()
}
function done(){
 if(!drag)return
 const b=drag.before;drag=null;push(b);refresh()
}
for(const target of [$('view'),$('pivot')]){
 target.onpointerdown=e=>{
  if(!model||busy||drag||e.button!==0)return
  if(playing){stop();drawStage();return}
  if(target===$('view')&&tool!=='pin'&&pos().z!=='front'){toast(w('backTip'));return}
  const map=target===$('view')?frameView:gripView
  e.preventDefault();target.focus({preventScroll:true});target.setPointerCapture(e.pointerId)
  drag={target,pointer:e.pointerId,before:json(),map,mask:new Set(pos().mask)}
  paintAt(e)
 }
 target.onpointermove=e=>{if(drag?.pointer===e.pointerId)paintAt(e)}
 target.onpointerup=target.onlostpointercapture=target.onpointercancel=e=>{if(drag?.pointer===e.pointerId)done()}
 target.onkeydown=e=>{
  const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(!d||!model||drag)return
  e.preventDefault();change(()=>{
   const p=pos(),it=gear()
   if(target===$('view')){p.x=clamp(p.x+(flip?-1:1)*d[0],0,model.w-1);p.y=clamp(p.y+d[1],0,model.h-1);p.ready=true}
   else{it.px=clamp(it.px+d[0],0,it.im.w-1);it.py=clamp(it.py+d[1],0,it.im.h-1)}
  })
 }
}
for(const b of $('tools').children)b.onclick=()=>{stop();tool=b.dataset.mode;settings();drawStage()}
for(const id of ['duration','px','py','trim','angle'])$(id).onchange=()=>{
 const el=$(id),n=el.valueAsNumber
 if(!Number.isInteger(n)||n<+el.min||n>+el.max){toast(L('Enter a whole number: ','整数を入力 ')+el.min+' – '+el.max);settings();return}
 change(()=>{
  const p=pos()
  if(id==='px'||id==='py'){p[id==='px'?'x':'y']=n;p.ready=true}
  else if(id==='duration')p.ms=n
  else if(id==='trim')gear().trim=Bake.norm(n)
  else p.angle=Bake.norm(n)
 })
}
for(const id of ['duration','px','py','trim','angle','dial','depth'])$(id).onfocus=()=>{if(playing){stop();drawStage()}}
$('dial').oninput=()=>{
 if(!model||busy)return
 stop();dialStart??=json();pos().angle=Number($('dial').value);$('angle').value=pos().angle;drawStage()
}
$('dial').onchange=()=>{if(dialStart){push(dialStart);dialStart=null;refresh()}}
$('depth').onchange=()=>change(()=>pos().z=$('depth').value)
$('loop').onchange=()=>change(()=>model.loop=$('loop').checked)
$('both').onchange=()=>change(()=>model.mirror=$('both').checked)
$('clear').onclick=()=>change(()=>pos().mask=[])
$('copy').onclick=()=>change(()=>{const p=model.poses[f-1];model.poses[f]={...p,ms:pos().ms,mask:[...p.mask]}})
$('fill').onclick=()=>change(()=>{const p=pos();for(const q of model.poses)if(!q.ready&&q.z!=='off')Object.assign(q,{x:p.x,y:p.y,angle:p.angle,ready:true,z:p.z})})
$('prev').onclick=()=>select(f-1);$('next').onclick=()=>select(f+1);$('play').onclick=toggle
$('lang').onclick=()=>{stop();jp=!jp;refresh()}
$('onion').onclick=()=>{stop();onion=!onion;settings();drawStage()}
$('marks').onclick=()=>{marks=!marks;settings();drawStage()}
$('mirror').onclick=()=>{flip=!flip;settings();drawStage();strip()}
$('zoom').onclick=()=>{zoom=!zoom;settings();drawStage()}
$('undo').onclick=()=>historyStep(undo,redo);$('redo').onclick=()=>historyStep(redo,undo)
$('help').onclick=()=>{stop();drawStage();set('infoTitle',w('guide'));$('text').replaceChildren();helpText.forEach(v=>make('p',v[Number(jp)],$('text')));$('info').showModal()}
$('refine').onclick=()=>{
 stop();drawStage()
 const pair=Bake.tune(model,f)
 if(!pair){toast(L('No better angle within ±3° for all items together.','全装備の条件を満たす改善候補は ±3° にありません。'));return}
 const {before,after}=pair,dlg=$('testAngle'),host=$('alternatives')
 host.replaceChildren()
 set('altTitle',L('Angle ','角度 ')+before.angle+'°  →  '+after.angle+'°')
 set('altText',L('Missed source pixels across all items','全装備の回転で未使用となった画素数')+'   '+before.total+'  →  '+after.total)
 const a={...model,poses:[{...pos()},{...pos(),angle:after.angle}],tiles:[model.tiles[f],model.tiles[f]]},g=Bake.bounds(a)
 for(let i=0;i<model.items.length;i++){
  make('span',L('Item ','装備 ')+fmt(i+1)+'   /   '+before.rows[i].unread+' → '+after.rows[i].unread,host)
  for(let j=0;j<2;j++){
   const im=Bake.frame(a,j,i,g)
   raw(make('canvas','',host),flip?Bake.reflect(im):im)
  }
 }
 set('compareNote',L('Left is current. Right changes this frame for all items. More source pixels can still change the outline or timing of a swing.','左は現在、右は変更候補。このコマの全装備が変わります。未使用画素が減っても輪郭や振りの見え方が変化します。'))
 dlg.returnValue=''
 dlg.onclose=()=>{if(dlg.returnValue==='yes')change(()=>pos().angle=after.angle)}
 dlg.showModal();dlg.scrollTop=0
}
$('audit').onclick=()=>{
 stop();drawStage();set('infoTitle',L('Rotation check','回転の確認'));$('text').replaceChildren()
 const g=Bake.bounds(model,true)
 make('p',L('Missed counts opaque or partly visible source pixels never sampled by this rotation. Covered counts output pixels hidden behind solid body art. Both are checks for your eye. Select a row to review it.','回転で読み取られなかった元の画素数と、体の不透明部分に隠れた出力画素数を表示します。行を選ぶとそのコマを確認できます。'),$('text'))
 let rows=0
 for(let k=0;k<model.items.length;k++)model.poses.forEach((p,i)=>{
  if(p.z==='off'||!p.ready)return
  const {stats}=Bake.frame(model,i,k,g)
  if(!stats.unread&&!stats.covered&&stats.shown)return
  const b=make('button',L('Item ','装備 ')+fmt(k+1)+' / '+L('Frame ','コマ ')+fmt(i+1)+'    ·    '+stats.unread+L(' missed    ·    ',' 未使用    ·    ')+stats.covered+L(' covered',' 隠れ')+(stats.shown?'':L(' · Invisible',' · 見えません')),$('text'))
  b.onclick=()=>{$('info').close();item=k;refresh();select(i)};rows++
 })
 if(!rows)make('p',L('No rotation omissions or fully covered pixels in placed poses.','設定済みのコマで回転による欠落・完全に隠れた画素はありません。'),$('text'))
 $('info').showModal()
}
function confirmReset(warning){
 if(!warning&&!dirty)return Promise.resolve(true)
 return new Promise(resolve=>{
  const ask=$('ask');set('confirm',warning||w('askHint'));$('ask').querySelector('h2').textContent=warning?L('No item visible','装備が見えないコマがあります'):w('replace');ask.querySelector('[value="yes"]').textContent=warning?w('save'):w('continue')
  ask.returnValue=''
  ask.onclose=()=>resolve(ask.returnValue==='yes');ask.showModal()
 })
}
$('demo').onclick=async()=>{stop();if(await confirmReset())await example()}
$('keep').onclick=()=>{if(model){download(new Blob([json()],{type:'application/json'}),'poses.json');dirty=false;toast(w('keepNote'))}}
$('load').onclick=()=>{stop();drawStage();$('json').click()}
$('json').onchange=async()=>{
 const file=$('json').files[0],version=opened;$('json').value=''
 if(!file||!model||busy)return
 try{
  Pixels.need(file.size>0&&file.size<=12582912,'tooLarge')
  const data=JSON.parse(await file.text())
  if(opened!==version||busy)return
  const order=model.items.map(a=>a.key).join(',')
  change(()=>Bake.restore(model,data))
  toast(w(order===model.items.map(a=>a.key).join(',')?'restored':'reordered'))
 }catch(e){toast(e.code?errorText(e):w('recipe'))}
}
$('save').onclick=async()=>{
 if(busy||!model||drag)return
 stop();drawStage()
 const gap=model.poses.findIndex(p=>!p.ready&&p.z!=='off')
 if(gap>=0){select(gap);toast(w('unplaced'));return}
 busy=true;$('studio').inert=true;toast(w('working'),0)
 try{
  const files=await Output.build(model,practice)
  const variants=JSON.parse(new TextDecoder().decode(files.get('atlas.json'))).animations.filter(a=>!a.mirrored&&a.name!=='plain')
  const gaps=variants.flatMap(a=>a.frames.filter(p=>p.layer!=='off'&&!p.shown).map(p=>a.name+' / '+fmt(p.frame+1)))
  if(gaps.length||model.poses.every(p=>p.z==='off')){
   toast('')
   const detail=gaps.length?gaps.slice(0,5).join(', ')+(gaps.length>5?' …':''):L('All frames are hidden.','全コマが非表示です。')
   if(!await confirmReset(detail+L(' — Export anyway? Cancel to review.','　このまま出力しますか？ 確認するにはキャンセルしてください。')))return
  }
  download(zip(files),'GripKiln-'+(practice?'practice':'sheets')+'.zip');toast(w('committed'));dirty=false
 }catch(e){toast(errorText(e),6500)}
 finally{busy=false;$('studio').inert=false}
}
window.addEventListener('keydown',e=>{
 if(busy||!model||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
 if(e.ctrlKey||e.metaKey){
  if(e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
  if(e.key.toLowerCase()==='y'){e.preventDefault();$('redo').click()}
 }else if(!e.altKey&&['[',']'].includes(e.key))select(f+(e.key==='['?-1:1))
})
new ResizeObserver(()=>{if(model){drawPivot();drawStage()}}).observe($('panels'))
localize()
