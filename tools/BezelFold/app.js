const $=id=>document.getElementById(id),put=(id,v)=>$(id).textContent=v
const custom=typeof attachFiles==='function'
let lang=Number(navigator.language.startsWith('ja')),inputs={},proofs={},practice=true,current='hover',view='art',plan=null,checks=[],busy=false,error='',challenge=false
let cached=null
const t=k=>labels[k]?.[lang]||k,pair=(a,b)=>a+' × '+b
const guards=['left','right','top','bottom']
const get=()=>({inputs,proofs,guards:guards.map(k=>$(k).valueAsNumber),freeze:[$('freezeX').checked,$('freezeY').checked],w:$('width').valueAsNumber,h:$('height').valueAsNumber,folder:$('folder').value,practice,label:fitSpec()})
const problem=e=>t(({guard:'guardError',folder:'folderError',normal:'needNormal',family:'familyError',pngSize:'size'})[e.code]||(labels[e.code]?e.code:'unknown'))
function node(type,text='',c=''){
 const n=document.createElement(type);n.textContent=text;n.className=c;return n
}
function button(text,fn,c=''){
 const b=node('button',text,c);b.onclick=fn;return b
}
function language(){
 document.documentElement.lang=lang?'ja':'en'
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
 put('lang',lang?'English':'日本語')
 put('body',guide.split('--- JP ---')[lang].trim())
 for(const k of guards)put(k+'Tag',t(k))
}
function stateList(){
 const cards=BF.roles.map(key=>{
  const im=inputs[key],q=checks.find(c=>c.key===key)
  const row=node('div','','state'+(key===current?' active':''))
  const b=button('',()=>{current=key;view='art';refresh(false)},'pick')
  b.dataset.state=key;b.disabled=!im||busy;b.setAttribute('aria-pressed',String(current===key))
  const icon=node('div',im?'':'＋','icon')
  if(im){
   const c=node('canvas');c.width=im.w;c.height=im.h
   c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.rgba),im.w,im.h),0,0);icon.append(c)
  }
  const desc=node('div',t(key),'desc')
  desc.append(node('span',!im?t(key==='normal'?'missing':'emptyRole'):!plan?'—':q?q.count===0?'✓ '+pair(q.w,q.h):'! '+(q.count??'—')+' px':t('ready'),q&&q.count!==0?'bad':''))
  b.append(icon,desc);row.append(b)
  if(custom&&!practice){
   const edit=button(im?'↻':'+ PNG',()=>chooseFile(key,false),'edit')
   edit.dataset.load=key;edit.disabled=busy||!inputs.normal&&key!=='normal'
   edit.title=t(key)+' · '+t(im?'change':'add');edit.setAttribute('aria-label',edit.title);row.append(edit)
   if(im&&key!=='normal'){
    const clear=button('×',()=>{delete inputs[key];delete proofs[key];current='normal';error='';view='art';refresh()},'edit')
    clear.dataset.remove=key;clear.disabled=busy;clear.title=t('remove')+' '+t(key);clear.setAttribute('aria-label',clear.title);row.append(clear)
   }
  }
  return row
 })
 $('states').replaceChildren(...cards)
 put('instruction',t(practice?custom?'proExample':'example':'user'))
 put('native',inputs.normal?pair(inputs.normal.w,inputs.normal.h):'—')
}
function views(){
 const buttons=['art','before','seed','heat'].map(k=>{
  const b=button(t(k),()=>{view=k;views();preview()},k===view?'on':'')
  b.dataset.view=k;b.disabled=busy||!plan||k==='heat'&&!checks.some(q=>q.key===current&&q.count!==null)
  b.setAttribute('aria-pressed',String(k===view));return b
 })
 $('views').replaceChildren(...buttons)
}
function draw(){
 const c=$('render'),stage=$('screen')
 c.hidden=!cached
 put('placeholder',cached?'':!inputs.normal?t('needNormal'):t('target'))
 if(!cached){put('zoom','');put('stamp','');return}
 const {w,h,rgba}=cached
 const scale=Math.min((stage.clientWidth-22)/w,(stage.clientHeight-42)/h)
 const z=scale>=1?Math.floor(scale):scale
 const factor=Math.max(1,Math.min(10,Math.floor(z)))
 const source=node('canvas');source.width=w;source.height=h
 source.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba),w,h),0,0)
 c.width=w*factor;c.height=h*factor;c.style.width=w*z+'px';c.style.height=h*z+'px'
 const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(source,0,0,c.width,c.height)
 if($('guides').checked&&view!=='heat'){
  g.strokeStyle='#6dffde';g.lineWidth=1;g.setLineDash([4,3]);g.beginPath()
  if(plan.x.period)for(const x of [plan.x.lo,w-plan.x.hi]){g.moveTo(x*factor+.5,0);g.lineTo(x*factor+.5,c.height)}
  if(plan.y.period)for(const y of [plan.y.lo,h-plan.y.hi]){g.moveTo(0,y*factor+.5);g.lineTo(c.width,y*factor+.5)}
  g.stroke()
 }
 drawFit(g,factor)
 put('zoom',scale<1?Math.max(1,Math.round(z*100))+'%':'×'+z)
 put('stamp',pair(w,h)+' px')
}
function preview(){
 const {w,h}=get()
 cached=null
 const q=checks.find(r=>r.key===current)
 if(plan){
  if(view==='before')cached=inputs[current]
  else if(view==='seed')cached=plan.reduced[current]
  else if(view==='heat'&&q&&q.count!==null){
   cached=BF.diff(BF.expand(plan.reduced[current],plan,q.w,q.h),proofs[current],true).heat
  }else if(BF.dimensions(plan,w,h))cached=BF.expand(plan.reduced[current],plan,w,h)
 }
 put('role',t(current)+'  /  '+t(view));draw()
}
function snapTo(){
 const {w,h}=get()
 if(!plan)return
 const base=fit?.enabled?fit.phaseMin:[null,null]
 $('width').value=Math.max(base[0]||0,BF.snap(plan.x,Number.isFinite(w)?w:plan.x.n,1024))
 $('height').value=Math.max(base[1]||0,BF.snap(plan.y,Number.isFinite(h)?h:plan.y.n,512))
 view='art';refresh(false)
}
function aim(w,h){
 $('width').value=w;$('height').value=h;view='art';refresh(false)
}
function refresh(replace=true,adjust=false){
 const s=get()
 let issue=''
 if(replace){
  plan=null;checks=[];fit=null
  try{plan=BF.analyze(s.inputs,s.guards,s.freeze);checks=BF.compare(plan,s.proofs)}
  catch(e){issue=problem(e);plan=null}
  if(view==='heat'&&!checks.some(c=>c.key===current&&c.count!==null))view='art'
  if(adjust&&plan&&!BF.dimensions(plan,s.w,s.h))return snapTo()
 }
 if(!plan&&!issue)issue=t(inputs.normal?'guardError':'needNormal')
 if(plan&&!plan.active)issue=t('fixed')
 const usable=plan&&BF.dimensions(plan,s.w,s.h)
 if(plan&&!usable&&!issue)issue=t('target')
 const labelIssue=fitCheck(s,usable)
 if(!issue&&labelIssue)issue=labelIssue
 const off=checks.find(c=>c.count!==0)
 if(off&&!issue)issue=t(off.key)+' · '+t('proofFail')
 try{Kit.checkDir(s.folder)}catch(e){if(!issue)issue=problem(e)}
 $('error').hidden=!error
 if(error){
  const back=button(t('clear'),()=>{error='';refresh()},'bare')
  $('error').replaceChildren(document.createTextNode(error+' '),back)
 }
 stateList()
 for(const [prop,id,slider,max] of [['x','width','sx',1024],['y','height','sy',512]]){
  const a=plan?.[prop]
  for(const el of [$(id),$(slider)]){
   el.disabled=busy||!a?.period
   el.min=a?.period?a.min:a?.n||8
   el.max=a?.period?max:a?.n||max
  }
  $(slider).value=$(id).value
 }
 const aligned=usable&&BF.aligned(plan.x,s.w)&&BF.aligned(plan.y,s.h)
 $('phase').classList.toggle('warn',!aligned)
 put('phaseText',!plan?'—':!usable?t('target'):t(aligned?'ok':'partial'))
 $('snap').disabled=busy||!plan||!!aligned||!!fit?.phaseMin.includes(null);$('original').disabled=busy||!plan
 const q=checks.find(c=>c.key===current)
 put('tested',checks.filter(c=>c.count===0).length+' / '+checks.length)
 put('proofInfo',t(practice?'exampleProof':'customProof'))
 $('showProof').disabled=busy||!q||q.count===null
 $('bad').hidden=!practice;put('bad',t(challenge?'fix':'bad'))
 if(custom){
  $('addProof').hidden=$('removeProof').hidden=practice
  $('addProof').disabled=busy||!inputs[current]
  $('removeProof').disabled=busy||!proofs[current]
 }
 put('evidence',q?t(current)+'  '+pair(q.w,q.h)+'  ·  '+(q.count===null?t('target'):q.count===0?t('equal'):q.count+' '+t('mismatch')+'   ['+q.box.join(', ')+']'):t('noProof'))
 $('evidence').classList.toggle('bad',!!q&&q.count!==0)
 put('result',plan?pair(plan.x.seed,plan.y.seed):'—')
 put('saving',plan?(plan.savings*100).toFixed(1)+'% '+t('px'):'')
 const period=a=>a.period||t('fixedAxis')
 const parts=plan?[['hCut',plan.x.lo+' / '+plan.x.hi],['vCut',plan.y.lo+' / '+plan.y.hi],['repeat',period(plan.x)+' / '+period(plan.y)],['minimum',pair(plan.x.min,plan.y.min)],['nativeOK',plan.keys.length+' / '+plan.keys.length]]:[]
 if(fit?.enabled)parts.push(['labelMin',pair(...fit.min)])
 $('spec').replaceChildren(...parts.map(([k,v])=>{const e=node('div',t(k));e.append(node('code',v));return e}))
 put('advice',t(plan&&(!plan.x.period||!plan.y.period)?'lock':'advice'))
 put('status',busy?t('wait'):error||issue||t('pass'))
 $('status').classList.toggle('bad',!!issue||!!error)
 $('save').disabled=busy||!!issue||!!error
 put('save',t(practice?'sampleSave':'save'))
 for(const id of [...guards,'freezeX','freezeY','folder','undo','bad','reset','newSet','lang'])if($(id))$(id).disabled=busy
 views();preview()
}
function defaults(){
 for(const k of guards)$(k).value=2
 $('freezeX').checked=$('freezeY').checked=false
}
function start(sample){
 if(!practice&&inputs.normal&&!confirm(t('confirm')))return
 defaults();resetFit();practice=sample;current=sample?'hover':'normal';challenge=false
 inputs=sample?Example.sample():{};proofs=sample?{hover:Example.proof()}:{}
 $('folder').value=sample?'arcade':'buttons'
 error='';$('width').value=sample?178:96;$('height').value=sample?56:40;view='art';refresh()
}
async function download(){
 if(busy||error||$('save').disabled)return
 const requested=get()
 busy=true;refresh()
 try{
  const blob=await Kit.pack(requested,guide)
  deliver(blob,'BezelFold-'+(practice?'practice-':'')+requested.folder+'.zip')
 }catch(e){error=problem(e)}
 finally{busy=false;refresh();if(!error)put('status',t('done'))}
}
function boot(){
 for(const k of guards){
  const label=node('label'),tag=node('span'),n=node('input')
  tag.id=k+'Tag';n.id=k;n.type='number';n.min=1;n.max=510
  n.oninput=()=>{view='art';refresh(true,true)}
  label.append(tag,n);$('guards').append(label)
 }
 for(const k of ['freezeX','freezeY'])$(k).onchange=()=>{view='art';refresh(true,true)}
 for(const [k,r] of [['width','sx'],['height','sy']]){
  $(r).oninput=()=>{$(k).value=$(r).value;view='art';refresh(false)}
  $(k).oninput=()=>{view='art';refresh(false)}
 }
 $('guides').onchange=draw;$('folder').oninput=()=>refresh(false)
 $('lang').onclick=()=>{lang=1-lang;language();refresh()}
 $('help').onclick=()=>$('dialog').showModal()
 $('reset').onclick=()=>start(true)
 $('undo').onclick=()=>{defaults();view='art';refresh(true,true)}
 $('bad').onclick=()=>{
  challenge=!challenge;proofs.hover=Example.proof(challenge);current='hover';view=challenge?'heat':'art'
  $('width').value=178;$('height').value=56;refresh()
 }
 $('showProof').onclick=()=>aim(proofs[current].w,proofs[current].h)
 $('original').onclick=()=>aim(plan.x.n,plan.y.n)
 $('snap').onclick=snapTo;$('save').onclick=download
 initFit();if(custom)attachFiles()
 language();start(true)
 new ResizeObserver(draw).observe($('screen'))
}
