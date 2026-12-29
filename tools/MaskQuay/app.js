'use strict';
const Q=Quay,$=k=>document.getElementById(k),all=s=>Array.from(document.querySelectorAll(s)),el=t=>document.createElement(t);
const cv=$('canvas'),ctx=cv.getContext('2d'),vp=$('viewport'),board=$('board');
let lang=0,mode='test',p,stats,selected=0,over=0,fit=true,scale=1,practicing=true,dirty=false,busy=false,drag=null;
let past=[],future=[],sceneLayer,maskLayer,hoverLayer,frame=0,lastHit=null,state=['ready','',false];
let points=[],aim=null,marks=[],islandIndex=0,outlineSaved=false;
const pendingFields=()=>!!p&&($('prefix').value.trim()!==p.prefix||!!selected&&$('key').value.trim()!==p.regions[selected-1].key);
const unsaved=()=>dirty||!!points.length&&!outlineSaved||pendingFields();
function canSwitch(){if(!points.length)return true;note('finish','',true);return false}
const tr=s=>COPY[s]?.[lang]||s,fmt=n=>n.toLocaleString('en-US'),show=(k,v)=>$(k).textContent=v;
function err(e){
 const code=e.code==='alpha'?'alphaErr':/^png/.test(e.code)?'png':COPY[e.code]?e.code:'fail';
 return tr(code)+(e.info!==undefined&&e.info!==''?' · '+String(e.info).slice(0,50):'')
}
function note(k,more='',bad=false){
 state=[k,more,bad];show('state',tr(k)+more);$('state').classList.toggle('err',bad)
}
function countText(n){return n+' '+tr(n===1?'single':'islands')}
function layer(img){
 const c=el('canvas');c.width=img.w;c.height=img.h;
 c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.rgba.buffer,img.rgba.byteOffset,img.rgba.length),img.w,img.h),0,0);
 return c
}
function draw(){
 frame=0;
 ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(sceneLayer,0,0);
 if(mode==='test'){
  const r=stats.zones[over-1];
  if(r){if(hoverLayer?.id!==over)hoverLayer={id:over,c:layer(Q.cut(p,over,r).hover)};ctx.drawImage(hoverLayer.c,r.x,r.y)}
 }else{
  if(!maskLayer)maskLayer=layer(Q.map(p));
  ctx.save();ctx.globalAlpha=.46;ctx.drawImage(maskLayer,0,0);ctx.restore();
  const r=stats.zones[selected-1];
  if(r?.area&&!drag){
   ctx.save();ctx.lineWidth=Math.max(1,1.8/scale);ctx.strokeStyle='#19202a';ctx.strokeRect(r.x,r.y,r.width,r.height);
   ctx.setLineDash([7/scale,5/scale]);ctx.strokeStyle='#fffde7';ctx.strokeRect(r.x,r.y,r.width,r.height);ctx.restore()
  }
  if(mode==='poly'&&points.length){
   ctx.save();ctx.beginPath();ctx.moveTo(...points[0]);for(const a of points.slice(1))ctx.lineTo(...a);
   if(aim)ctx.lineTo(...aim);ctx.closePath();ctx.lineWidth=2/scale;ctx.fillStyle='#ffe47742';ctx.strokeStyle='#fff5b0';ctx.fill('evenodd');ctx.stroke();
   ctx.fillStyle='#142333';for(const [x,y] of points){ctx.beginPath();ctx.arc(x,y,3.5/scale,0,2*Math.PI);ctx.fill();ctx.stroke()}ctx.restore()
  }
 }
}
function polyUI(){
 $('discardPoly').hidden=!points.length;
 $('back').hidden=$('seal').hidden=mode!=='poly';
 $('back').disabled=!points.length;$('seal').disabled=points.length<3;schedule()
}
function stray(){
 if(!canSwitch()||!names())return;
 const a=marks[selected-1];if(!a)return;
 const parts=a.small.concat(a.other);const item=parts[islandIndex++%parts.length];
 changeMode('select');zoom(Math.min(24,Math.max(3,scale)));
 vp.scrollLeft=(item.x+.5)*board.offsetWidth/cv.width-vp.clientWidth/2;
 vp.scrollTop=(item.y+.5)*board.offsetHeight/cv.height-vp.clientHeight/2;
 const mark=$('brush');mark.hidden=false;mark.style.width=mark.style.height='18px';mark.style.left=(item.x+.5)*board.offsetWidth/cv.width+'px';mark.style.top=(item.y+.5)*board.offsetHeight/cv.height+'px';
 show('coord','x '+item.x+'   y '+item.y);show('readout',fmt(item.area)+' px')
}
function seal(){
 if(mode!=='poly'||!names())return;if(points.length<3)return note('fewer','',true);
 const old=checkpoint();
 const n=Q.polygon(p,points,selected,$('lock').checked);if(n){points=[];aim=null;outlineSaved=false;polyUI();remember(old)}else note('nomove','',true)
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
function zoom(k,reset=false){
 if(!p)return;
 const center=[(vp.scrollLeft+vp.clientWidth/2-board.offsetLeft)/board.offsetWidth,(vp.scrollTop+vp.clientHeight/2-board.offsetTop)/board.offsetHeight];
 const base=Math.min(vp.clientWidth/cv.width,vp.clientHeight/cv.height);
 fit=k==='fit';scale=fit?base:Math.max(Math.min(base,1),Math.min(24,k));
 if(!isFinite(scale)||scale<=0)scale=1;
 board.style.width=Math.max(1,Math.floor(cv.width*scale))+'px';board.style.height=Math.max(1,Math.floor(cv.height*scale))+'px';
 vp.scrollLeft=(reset ? .5 : center[0])*board.offsetWidth-vp.clientWidth/2;vp.scrollTop=(reset ? .5 : center[1])*board.offsetHeight-vp.clientHeight/2;
 $('fit').classList.toggle('on',fit);show('ratio',Math.round(100*scale)+'%');$('brush').hidden=true;schedule()
}
function changeMode(m,keep=false){
 mode=m;over=0;if(!keep){points=[];outlineSaved=false}aim=null;polyUI();
 all('[data-tool]').forEach(t=>{const on=t.dataset.tool===mode;t.classList.toggle('on',on);t.setAttribute('aria-pressed',String(on))});
 $('radiusRow').hidden=!['paint','erase'].includes(m);$('lockRow').hidden=m!=='paint'&&m!=='poly';$('brush').hidden=true;
 show('hint',tr('hint'+m));show('diam',2*Number($('radius').value)+1+' px');show('readout','');show('coord','x —   y —');
 cv.style.cursor=mode==='test'?'default':'crosshair';all('#list button').forEach(t=>t.classList.remove('hit'));schedule()
}
function renderList(){
 const list=$('list'),top=list.scrollTop;list.replaceChildren();$('merge').replaceChildren(new Option(tr('merge'),'0'));
 for(const [j,r] of stats.zones.entries()){
  const b=el('button'),dot=el('i'),name=el('span'),num=el('small');
  dot.style.backgroundColor=r.color;name.textContent=r.id;num.textContent=r.area?fmt(r.area)+(r.islands>1?' • '+r.islands:''):'—';
  if(r.tiny||!r.area)num.className='warn';
  b.title=r.id+' · '+fmt(r.area)+' px · '+countText(r.islands);
  b.dataset.n=j+1;b.append(dot,name,num);b.classList.toggle('active',selected===j+1);
  b.onclick=()=>{if(!canSwitch()||!names())return;selected=j+1;islandIndex=0;changeMode('select');renderList()};list.append(b);
  if(selected!==j+1)$('merge').add(new Option(r.id,String(j+1)))
 }
 list.scrollTop=top;
 if(!p.regions.length){const msg=el('p');msg.textContent=tr('none');list.append(msg)}
 show('count',p.regions.length+' / 64');$('add').disabled=p.regions.length>=64;
 const r=stats.zones[selected-1];
 $('inspect').hidden=!r;$('island').hidden=!(r&&r.islands>1);
 $('key').value=r?.id??'';$('prefix').value=p.prefix;
 $('join').disabled=$('merge').disabled=p.regions.length<2;
 if(r){
  show('bbox',r.area?r.x+', '+r.y+' · '+r.width+'×'+r.height:'—');
  show('area',r.area?fmt(r.area)+' px · '+countText(r.islands)+(r.tiny?' · '+r.tiny+' '+tr('tiny'):''):tr('noPaint'));
  $('area').classList.toggle('warn',!!r.tiny||!r.area)
 }
 $('undo').disabled=!past.length;$('redo').disabled=!future.length;
 $('export').disabled=busy;show('size',p.scene.w+' × '+p.scene.h);
 show('tip',tr(practicing?'tip':'tipUser'));show('result',lastHit===null?'—':lastHit||tr('idle'));
}
function translate(){
 document.documentElement.lang=lang?'ja':'en';show('lang',lang?'English':'日本語');
 for(const node of all('[data-t]'))node.textContent=tr(node.dataset.t);
 $('steps').replaceChildren(...['intro',PRO?'pro':'demo','edit','shapeInfo','review','keys',...(PRO?['projectInfo']:[]),'guideOut'].map(k=>{const b=el('p');b.textContent=tr(k);return b}));
 if(p){changeMode(mode,true);renderList();note(...state)}
}
function install(data,practice=false){
 p=data;islandIndex=0;marks=[];stats=Q.analyze(p,false,marks);practicing=practice;past=[];future=[];dirty=false;over=0;selected=p.regions.length?1:0;lastHit=null;
 cv.width=p.scene.w;cv.height=p.scene.h;sceneLayer=layer(p.scene);maskLayer=hoverLayer=null;drag=null;
 zoom('fit',true);changeMode(practice?'test':'select');renderList();
 if(practice)note('ready');else if(p.overlaps)note('loaded',' · '+p.overlaps+' '+tr('shared'));else note('loaded',' · '+p.soft+' '+tr('soft')+' · '+p.discarded+' '+tr('skipped'))
}
const checkpoint=()=>({project:Q.clone(p),selected});
function refresh(){
 dirty=true;lastHit=null;maskLayer=hoverLayer=null;over=0;islandIndex=0;marks=[];stats=Q.analyze(p,false,marks);renderList();schedule();note('dirty')
}
function remember(old){
 past.push(old);future=[];trimHistory();refresh()
}
function trimHistory(){
 const refs=new Set([p.scene]);let bytes=0;
 for(let i=past.length-1;i>=0;i--){
  const old=past[i].project;bytes+=old.ids.byteLength;
  if(!refs.has(old.scene)){bytes+=old.scene.rgba.byteLength;refs.add(old.scene)}
  if(bytes>50331648||past.length-i>40){past.splice(0,i+1);break}
 }
}
function edit(fn){
 const old=checkpoint();
 try{fn();remember(old)}catch(e){p=old.project;selected=old.selected;note(err(e),'',true)}
}
function travel(from,to){
 if(!from.length||drag||busy||!canSwitch())return;
 if(pendingFields()){if(!names()||!from.length)return}
 const prev=p.scene;
 to.push(checkpoint());const b=from.pop();p=b.project;selected=b.selected;
 if(p.scene!==prev)sceneLayer=layer(p.scene);
 refresh();changeMode('select')
}
function add(){
 edit(()=>{
  let n=p.regions.length+1,key;
  do{key='spot_'+String(n++).padStart(2,'0')}while(p.regions.some(r=>r.key===key));
  const bank=[0x42d7bb,0xffb54d,0xef679b,0x5c8aff,0xf65c47,0x9b7cff,0xaadb68,0xfcf3a9];
  let rgb=bank.find(c=>!p.regions.some(r=>r.rgb===c));
  if(rgb===undefined){rgb=0x3796cf;while(p.regions.some(r=>r.rgb===rgb))rgb=(rgb+0x9e3779)&0xffffff}
  selected=Q.insert(p,key,rgb)
 });
 changeMode('paint');$('list').scrollTop=$('list').scrollHeight;$('key').focus();$('key').select()
}
function names(){
 const k=$('key').value.trim(),v=$('prefix').value.trim();
 if(!Q.valid(v)||selected&&(!Q.valid(k)||p.regions.some((r,i)=>i!==selected-1&&r.key===k))){note('key','',true);return false}
 if(v!==p.prefix||selected&&k!==p.regions[selected-1].key)edit(()=>{if(selected)p.regions[selected-1].key=k;p.prefix=v});
 return true
}
function coords(e){
 const r=cv.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*cv.width/r.width),y=Math.floor((e.clientY-r.top)*cv.height/r.height);
 if(x<0||y<0||x>=cv.width||y>=cv.height)return null;return [x,y]
}
function see(e,point){
 const [x,y]=point,id=Q.zone(p,x,y);
 show('coord','x '+x+'   y '+y);show('readout',id?p.regions[id-1].key:tr('ground'));
 if(id!==over){over=id;all('#list button').forEach(t=>t.classList.toggle('hit',Number(t.dataset.n)===id));if(mode==='test')schedule()}
 cv.style.cursor=mode==='test'?(id?'pointer':'default'):'crosshair';
 if(mode==='paint'||mode==='erase'){
  const b=$('brush'),rect=cv.getBoundingClientRect();b.hidden=false;
  b.style.left=(x+.5)*rect.width/cv.width+'px';b.style.top=(y+.5)*rect.height/cv.height+'px';
  b.style.width=b.style.height=(2*Number($('radius').value)+1)*rect.width/cv.width+'px'
 }
}
function paint(xy){
 if(!drag)return;
 if(!xy){drag.last=null;return}
 const n=Q.stroke(p,...(drag.last||xy),...xy,Number($('radius').value),mode==='erase'?0:selected,$('lock').checked);
 drag.last=xy;if(n){drag.changed=true;maskLayer=null;schedule()}
}
function finish(){
 if(!drag)return;const d=drag;drag=null;if(d.changed)remember(d.old);else schedule()
}
cv.onpointerdown=e=>{
 if(e.button!==0||drag||busy)return;
 const xy=coords(e);if(!xy||!names())return;
 const id=Q.zone(p,...xy);see(e,xy);
 if(mode==='test'){lastHit=id?p.regions[id-1].key:'';show('result',lastHit||tr('idle'));return}
 if(mode==='select'){if(id){selected=id;islandIndex=0;renderList();$('list').querySelector('.active')?.scrollIntoView({block:'nearest'});schedule()}return}
 if(!selected){note('none','',true);return}
 if(mode==='poly'){if(points.length<512){points.push(xy);outlineSaved=false;aim=xy;polyUI()}return}
 if(mode==='fill'){if(id&&id!==selected)edit(()=>Q.flood(p,...xy,selected));return}
 cv.setPointerCapture(e.pointerId);drag={old:checkpoint(),ptr:e.pointerId};paint(xy)
};
cv.onpointermove=e=>{if(!p||busy||drag&&e.pointerId!==drag.ptr)return;const xy=coords(e);if(xy)see(e,xy);if(mode==='poly'&&points.length){aim=xy;schedule()}if(drag)paint(xy)};
cv.onpointerup=e=>{if(drag&&e.pointerId===drag.ptr){paint(coords(e));finish()}};
cv.onlostpointercapture=finish;cv.onpointercancel=finish;
cv.onpointerleave=()=>{over=0;$('brush').hidden=true;show('coord','x —   y —');show('readout','');all('#list button').forEach(t=>t.classList.remove('hit'));schedule()};
async function work(fn){
 if(busy)return;busy=true;document.querySelector('main').inert=true;document.querySelector('header').inert=true;note('loading');
 try{await fn()}catch(e){note(err(e),'',true)}
 finally{busy=false;document.querySelector('main').inert=false;document.querySelector('header').inert=false;$('export').disabled=false}
}
function sample(){
 if(unsaved()&&!confirm(tr('overwrite')))return;
 work(async()=>{
  const read=async b=>Pixels.decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
  install(Q.parse(await read(SAMPLE.scene),await read(SAMPLE.ids),{meta:SAMPLE.meta}),true)
 })
}
function download(){
 if(busy||drag||!names())return;if(points.length)return note('finish','',true);
 work(async()=>{
  const target=$('target').value,blob=zip(await Pack.files(p,target)),a=el('a');
  a.href=URL.createObjectURL(blob);a.download='mq_'+p.prefix+'-'+target+'.zip';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);dirty=false;note('saved')
 })
}
for(const b of all('[data-tool]'))b.onclick=()=>{if(canSwitch()&&names())changeMode(b.dataset.tool)};
$('island').onclick=stray;$('seal').onclick=seal;$('back').onclick=()=>{points.pop();outlineSaved=false;aim=null;polyUI()};
$('discardPoly').onclick=()=>{points=[];outlineSaved=false;aim=null;polyUI();note(dirty?'dirty':'discardedPoly')};
$('lang').onclick=()=>{if(!names())return;lang=1-lang;translate()};
$('reset').onclick=sample;$('done').onclick=()=>$('guide').close();
$('help').onclick=()=>$('guide').showModal();
$('radius').oninput=()=>show('diam',2*Number($('radius').value)+1+' px');
$('fit').onclick=()=>zoom('fit',true);$('ratio').onclick=()=>zoom(1);
$('less').onclick=()=>zoom(scale/1.5);$('more').onclick=()=>zoom(scale*1.5);
$('undo').onclick=()=>travel(past,future);$('redo').onclick=()=>travel(future,past);$('add').onclick=()=>{if(canSwitch()&&names())add()};
$('rename').onclick=names;
for(const k of ['key','prefix'])$(k).onkeydown=e=>{if(e.key==='Enter'&&names())$(k).blur()};
$('delete').onclick=()=>{if(selected&&canSwitch()&&names()&&confirm(tr('removeAsk'))){changeMode('select');edit(()=>{Q.join(p,selected);selected=Math.min(selected,p.regions.length)})}};
$('join').onclick=()=>{if(!canSwitch())return;const to=Number($('merge').value);if(!to)return note('first','',true);if(names()){changeMode('select');edit(()=>{selected=Q.join(p,selected,to)})}};
$('export').onclick=download;
document.addEventListener('keydown',e=>{
 if(e.repeat||busy||!p||drag||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
 const k=e.key.toLowerCase();
 if(mode==='poly'&&points.length&&['escape','enter','backspace'].includes(k)){e.preventDefault();if(k==='escape')$('discardPoly').click();if(k==='enter')seal();if(k==='backspace')$('back').click();return}
 if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();return}
 const m={b:'paint',e:'erase',v:'select',t:'test'}[k];
 if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&m&&canSwitch()&&names())changeMode(m)
});
new ResizeObserver(()=>{if(p&&fit)zoom('fit',true)}).observe(vp);
window.addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue=''}});
translate();sample();

