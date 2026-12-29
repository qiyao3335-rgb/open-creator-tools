const $=id=>document.getElementById(id),fmt=(v,n=3)=>Number.isFinite(v)?(Math.abs(v)<.5*10**(-n)?0:v).toFixed(n):'—'
let source,m,c,r,scenery,isExample,signature,tick=0,lap=0,angle=.37,zoom=1,match=true,playing=false,frame,lastTime
let picks=new Map(),picking=-1,nearest=-1
function setPick(i){
 stop();picking=i;nearest=-1
 for(let j=0;j<2;j++)$('pick'+j).setAttribute('aria-pressed',String(j===i))
 $('stage').classList.toggle('selecting',i>=0)
 if(i>=0)$('stage').scrollIntoView({block:'nearest'})
 if(m&&scenery)stage()
}
let pins=new Map(),configs=new Map(),history=[],toastTimer,makeReview=()=>null,drag=null,busy=false
function put(id,v){$(id).textContent=v}
function problem(ex){$('problem').hidden=false;put('reason',T(ex?.code)+' '+T('stay'));$('problem').scrollIntoView({block:'nearest'})}
function clearError(){$('problem').hidden=true}
function tell(msg){clearTimeout(toastTimer);put('toast',msg);$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2650)}
function options(el,texts,first=false){
 el.replaceChildren()
 if(first)el.add(new Option(T('none'),'-1'))
 texts.forEach((t,i)=>el.add(new Option('#'+String(i).padStart(2,'0')+'   '+t,i)))
}
function canReplace(){return !m||(!pins.size&&isExample&&!c.custom)||confirm(T('rep'))}
function install(src,hash,first,demo){
 source=src;isExample=demo;signature=hash;configs.clear();pins.clear()
 options($('clip'),src.clips);options($('left'),src.nodes.map(v=>v.name),true);options($('right'),src.nodes.map(v=>v.name),true)
 $('restore')&&($('restore').hidden=isExample);$('reset').hidden=false
 activate(first,true)
}
function activate(ci,reset=false){
 stop()
 try{
  const clip=sample(source,ci)
  const same=reset?null:c
  const cfg=configs.get(ci)||defaults(clip,same?.feet.slice(),same?.scale,same?.target)
  m=clip;c=cfg;configs.set(ci,c)
  history=[];drag=null;scenery=null;setPick(-1)
  $('clip').value=ci;$('seek').max=m.n
  tick=isExample?Math.floor(m.n*.397):0;lap=0
  match=true;angle=.38;zoom=1
  $('from').max=m.n-1;$('to').max=m.n;$('side').value='0'
  refresh(true,true)
  const first=r?.spans.find(b=>b.side===0)
  $('from').value=first?.from??0;$('to').value=first?(first.from+first.len>m.n?first.from+first.len-m.n:first.from+first.len):Math.round(m.n/4)
 }catch(ex){if(m)$('clip').value=m.ci;problem(ex)}
}
function language(){
 document.documentElement.lang=lang?'ja':'en'
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=T(el.dataset.t))
 put('lang',lang?'English':'日本語');put('reset',T(isExample?'restart':'demo'))
 put('kind',T(isExample?'sample':'localfile'))
 $('play').title=T('play');$('play').setAttribute('aria-label',T('play'));$('undo').title=T('redo')
 $('help').replaceChildren(...T('help').map(s=>{const p=document.createElement('p');p.textContent=s;return p}))
 for(const id of ['left','right'])if($(id).options.length)$(id).options[0].text=T('none')
}
function chooseMode(){
 $('base').setAttribute('aria-pressed',!match||!r?.ok?'true':'false')
 $('fit').setAttribute('aria-pressed',match&&r?.ok?'true':'false')
 $('fit').disabled=!r?.ok
}
function sliders(){
 $('left').value=c.feet[0];$('right').value=c.feet[1];$('pct').value=c.pct
 $('target').value=c.target;$('scale').value=c.scale
}
function sync(){
 $('seek').value=Math.floor(tick);put('time',fmt(tick*m.dt,2)+' / '+fmt(m.duration,2)+' s')
 put('tickLabel',Math.floor(tick)+' / '+m.n+' '+T('tick'))
 contactChart();stage()
}
function runsView(){
 $('runs').replaceChildren()
 for(const b of r?.spans||[]){
  const btn=document.createElement('button'),end=b.from+b.len
  const last=end>m.n?end-m.n:end
  btn.textContent=(b.side?'R ':'L ')+b.from+(end>m.n?' ↻ ':' → ')+last+'   '+Math.round(b.seconds*1000)+' ms'
  btn.dataset.s=b.side
  if(r.ok)btn.textContent+='   ·   '+fmt(b.raw*1000,1)+' → '+fmt(b.peak*1000,1)+' mm'
  btn.onclick=()=>{stop();tick=b.from;lap=0;$('side').value=b.side;$('from').value=tick;$('to').value=last;sync()}
  $('runs').append(btn)
 }
}
function rowsForZip(){
 return [compact(m,c,r),...Array.from(pins.values()).filter(x=>x.clip!==m.ci)]
}
function pinList(){
 $('pinned').replaceChildren()
 for(const [ci,p] of pins){
  const link=document.createElement('button'),drop=document.createElement('button')
  link.textContent='#'+ci+'   '+fmt(p.speed_mps,2)+' m/s';link.onclick=()=>activate(ci)
  drop.textContent='×';drop.title=T('drop');drop.setAttribute('aria-label',T('drop')+' '+ci)
  drop.onclick=()=>{pins.delete(ci);pinList()}
  if(p.flags.length)link.textContent+='   △'
  const el=document.createElement('div');el.append(link,drop);$('pinned').append(el)
 }
 put('pin',T(pins.has(m.ci)?'unpin':'pin'))
 $('pin').disabled=!r?.ok
 $('export').disabled=!r?.ok
 put('export',T('save')+(r?.ok?'  ·  '+rowsForZip().length:''))
}
function refresh(replace=false,labels=false){
 clearError();if(labels)language()
 if(replace)sliders()
 r=c.feet.includes(-1)||c.feet[0]===c.feet[1]?null:solve(m,c)
 if(pins.has(m.ci)){
  if(r?.ok)pins.set(m.ci,compact(m,c,r))
  else{pins.delete(m.ci);tell(T('stopped'))}
 }
 scenery=sceneInfo();chooseMode()
 const valid=r?.ok
 const list=Array.from(new Set([...(r?.issues??['feet']),...(r?.warnings??[]),...(scenery.truncated?['reduced']:[])]))
 put('warnings',list.map(T).join('\n'));$('warnings').hidden=!list.length
 put('quality',T(!valid?'blocked':list.length?'inspect':'est'));$('quality').classList.toggle('warn',!!list.length)
 put('speed',valid?fmt(r.speed):'—');put('rate',valid?fmt(r.rate)+'×':'—')
 const max=valid?Math.max(.001,r.before,r.worst):1
 $('raw').style.width=valid?100*r.before/max+'%':'0'
 $('wet').style.width=valid?100*r.worst/max+'%':'0'
 put('before',valid?fmt(r.before*1000,1):'—');put('after',valid?fmt(r.worst*1000,1):'—')
 put('summary',valid?fmt(r.distance)+' '+T('lengths')+'     ·     XZ  ('+r.v.map(v=>fmt(v,2)).join(', ')+') m/s':'')
 put('count',T(c.custom?'manual':'proposal'));put('pctVal',c.pct+'%')
 put('diagnose',(valid?T('sideSpeed')+'   '+r.per.map(v=>fmt(hyp(...v))).join('  /  ')+' m/s    ·   ':'')+T('min')+' '+(r?.min??Math.ceil(.04/m.dt))+' '+T('tick'))
 $('undo').disabled=history.length===0
 $('trim').disabled=!r||!r.spans.length;$('auto').disabled=!r;$('pct').disabled=!r
 for(const id of ['add','erase'])$(id).disabled=!r
 runsView();pinList();sync()
}
function remember(){
 if(history.length>=60)history.shift()
 history.push(structuredClone(c))
}
function revert(){
 if(!history.length)return
 c=history.pop();configs.set(m.ci,c);refresh(true)
}
function resuggest(){
 const feet=[+$('left').value,+$('right').value],pct=+$('pct').value
 if(c.custom&&!confirm(T('cleared'))){sliders();put('pctVal',c.pct+'%');return}
 remember();c.feet=feet;c.pct=pct;c.custom=false
 c.masks=feet.includes(-1)||feet[0]===feet[1]?[Array(m.n).fill(false),Array(m.n).fill(false)]:suggest(m,feet,pct)
 refresh(true)
}
function range(on){
 try{
  const s=+$('side').value,from=$('from').valueAsNumber,to=$('to').valueAsNumber
  const copy=c.masks[s].slice();setRange(copy,from,to,on)
  remember();c.masks[s]=copy;c.custom=true;stop();tick=from;lap=0;refresh()
 }catch(ex){problem(ex)}
}
function stop(){
 cancelAnimationFrame(frame);playing=false;put('play','▶');lastTime=0
}
function animate(now){
 if(!playing)return
 const step=Math.min(.08,(now-(lastTime||now))/1000)
 lastTime=now
 tick+=step*(match&&r?.ok?r.rate:1)/m.dt
 lap+=Math.floor(tick/m.n);tick%=m.n
 sync();frame=requestAnimationFrame(animate)
}
function checkRows(rows){
 ok(rows.length<=32,'maxPins')
 ok(rows.reduce((s,x)=>s+x.ticks,0)*source.nodes.length<=6000000,'many')
}
async function download(){
 if(busy||!r?.ok)return
 if(!$('problem').hidden){$('problem').scrollIntoView({block:'nearest'});return}
 busy=true;stop();clearError()
 try{
  const rows=rowsForZip();checkRows(rows)
  const revision=makeReview(),asset=reportImage()
  const files=makeFiles(rows,revision,await asset)
  const url=URL.createObjectURL(zip(files)),a=document.createElement('a')
  a.href=url;a.download='StrideLatch-'+(revision?'clips':'example')+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);tell(T('done'))
 }catch(ex){problem(ex)}
 finally{busy=false}
}
function events(){
 $('ack').onclick=clearError
 $('lang').onclick=()=>{lang=1-lang;refresh(true,true)}
 $('clip').onchange=e=>activate(+e.target.value)
 $('reset').onclick=()=>{if(isExample?confirm(T('rep')):canReplace())install(unpack(exercise()),'',0,true)}
 $('undo').onclick=revert;$('add').onclick=()=>range(true);$('erase').onclick=()=>range(false)
 $('left').onchange=$('right').onchange=$('pct').onchange=resuggest
 $('pct').oninput=()=>put('pctVal',$('pct').value+'%')
 $('auto').onclick=resuggest
 $('trim').onclick=()=>{
  const next=tighten(m,c)
  if(JSON.stringify(next)===JSON.stringify(c.masks)){tell(T('kept'));return}
  remember();c.masks=next;c.custom=true;refresh()
 }
 for(const id of ['target','scale'])$(id).onchange=()=>{
  const v=$(id).valueAsNumber
  if(!Number.isFinite(v)||v<(id==='scale'?.001:.01)||v>100){$(id).value=c[id];problem({code:'bounds'});return}
  remember();c[id]=v;refresh()
 }
 $('seek').oninput=e=>{stop();tick=+e.target.value;lap=0;sync()}
 $('play').onclick=()=>{if(picking>=0)setPick(-1);if(playing)stop();else{playing=true;put('play','Ⅱ');frame=requestAnimationFrame(animate)}}
 $('base').onclick=$('fit').onclick=e=>{match=e.currentTarget.id==='fit';chooseMode();stage()}
 for(let s=0;s<2;s++)$('pick'+s).onclick=()=>setPick(picking===s?-1:s)
 document.addEventListener('keydown',e=>{if(e.key==='Escape')setPick(-1)})
 $('camera').onclick=()=>{angle=.38;zoom=1;stage()}
 $('out').onclick=$('in').onclick=e=>{zoom=clamp(zoom*(e.currentTarget.id==='in'?1.2:1/1.2),.3,6);stage()}
 const area=$('stage'),bands=$('bands')
 let start=null
 function hover(e){
  let v=-1,best=15
  for(const [i,p]of picks){
   const dis=hyp(e.offsetX-p.xy[0],e.offsetY-p.xy[1])
   if(dis<best){best=dis;v=i}
  }
  if(nearest!==v){nearest=v;stage()}
 }
 area.onpointerdown=e=>{
  if(picking>=0){
   hover(e)
   if(nearest>=0){const key=picking===0?'left':'right';$(key).value=nearest;setPick(-1);resuggest()}
   return
  }
  area.setPointerCapture(e.pointerId);start=[angle,e.clientX]
 }
 area.onpointermove=e=>{if(picking>=0)hover(e);else if(start){angle=start[0]+(e.clientX-start[1])*.01;stage()}}
 area.onlostpointercapture=()=>start=null
 const cursor=e=>clamp(Math.floor((e.offsetX-27)*m.n/(bands.clientWidth-35)),0,m.n-1)
 function paint(e){
  if(!drag)return
  const k=cursor(e),side=drag.side,a=Math.min(drag.a,k),b=Math.max(drag.a,k)+1
  c.masks[side]=history.at(-1).masks[side].slice()
  c.masks[side].fill(drag.on,a,b);c.custom=true
  tick=k;lap=0;$('side').value=side;$('from').value=a;$('to').value=b
  contactChart();stage()
 }
 bands.onpointerdown=e=>{
  if(!r||e.offsetX<27||e.offsetY>=94||drag)return
  const side=e.offsetY>=48?1:0,k=cursor(e)
  stop();remember();drag={side,a:k,on:!c.masks[side][k]}
  bands.setPointerCapture(e.pointerId);paint(e)
 }
 bands.onpointermove=paint
 bands.onlostpointercapture=()=>{if(drag){drag=null;refresh()}}
 $('pin').onclick=()=>{
  if(pins.has(m.ci))pins.delete(m.ci)
  else try{const rows=rowsForZip();checkRows(rows);pins.set(m.ci,rows[0])}catch(ex){problem(ex)}
  pinList()
 }
 $('export').onclick=download
 new ResizeObserver(()=>{if(m)sync()}).observe(area)
 new ResizeObserver(()=>{if(m)contactChart()}).observe(bands)
}
function boot(){events();install(unpack(exercise()),'',0,true)}
