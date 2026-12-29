'use strict'
const L=Loom,$=id=>document.getElementById(id),write=(id,s)=>$(id).textContent=s
const make=(k,v='',c='')=>{const b=document.createElement(k);b.textContent=v;if(c)b.className=c;return b}
const btn=(s,fn,cls='mini')=>{const b=make('button',s,cls);b.onclick=fn;return b}
let byKey
let lang=READER?DATA.lang:0,doc,report,packs=[],practice=true,changes=new Map(),current,shown=[],page=0,dirty=false,alias='',busy=false
const tr=k=>COPY[k]?.[lang]||k,fmt=v=>v.toLocaleString('en-US'),N=40
const desc=e=>tr(e.code&&COPY[e.code]?e.code:'fail')+(e.x?' · '+e.x:'')
const warn=(s='',err=false)=>{write('notice',s);$('notice').classList.toggle('warn',err)}
const idName=r=>r.key.startsWith('s:')?tr('menu'):r.who||tr('say')
const get=r=>changes.get(r.key)||{value:r.base,note:''}
function download(what,data,type='application/octet-stream'){
 const a=make('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=what
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);warn(tr('download'))
}
function modal(title,body,yes,fn){
 write('title',tr(title));write('warning','')
 $('inside').replaceChildren(...body.map(p=>typeof p==='string'?make('p',p):p))
 $('go').hidden=!yes;write('go',yes?tr(yes):'')
 $('go').onclick=()=>{try{if(fn()!==false)$('modal').close()}catch(e){write('warning',desc(e))}}
 $('modal').showModal()
}
const states=()=>READER?['all','edited','blank','attention']:['all','attention','clean','blank','edited']
function state(r){
 if(changes.has(r.key)&&get(r).value!==r.base&&!L.valid(r.source,get(r).value))return 'invalid'
 const status=READER?'none':report.choices.get(r.key).status
 if((status==='none'||status==='reviewed')&&get(r).value&&L.formatIssue(r.source,get(r).value))return 'invalid'
 return status
}
function matches(r,k){
 return k==='all'||(k==='edited'&&changes.has(r.key))||(k==='blank'&&!get(r).value.trim())||(k==='attention'?['invalid','conflict','changed'].includes(state(r)):k==='clean'&&state(r)==='clean'&&!changes.has(r.key))
}
function dot(r){return matches(r,'edited')?'edited':matches(r,'attention')?'attention':state(r)}
function metrics(){
 const names=states()
 $('metrics').style.gridTemplateColumns='repeat('+names.length+',1fr)'
 $('metrics').replaceChildren(...names.map(k=>{
  const b=btn(tr(k),()=>{$('filter').value=k;filter()},'metric'+($('filter').value===k?' active':''))
  b.dataset.k=k;b.append(make('b',fmt(doc.rows.filter(r=>matches(r,k)).length)));return b
 }))
}
function filter(){
 const q=$('find').value.trim().toLowerCase(),k=$('filter').value
 shown=doc.rows.filter(r=>matches(r,k)&&(!q||[r.source,r.file,r.key,r.who,get(r).value].some(s=>s.toLowerCase().includes(q))))
 page=0
 if(!shown.includes(current)&&shown.length)current=shown[0]
 page=Math.max(0,Math.floor(shown.indexOf(current)/N));redraw()
}
function list(){
 const a=$('list'),old=a.scrollTop
 a.replaceChildren()
 for(const r of shown.slice(page*N,page*N+N)){
  const b=btn('',()=>{current=r;list();detail()},'entry'+(r===current?' active':''))
  b.title=r.file+' · '+r.line+' · '+r.source
  const h=make('span',r.file+'  /  '+r.line+'  ·  '+idName(r),'meta')
  h.prepend(make('i','','dot '+dot(r)))
  b.append(h,make('span',r.source));a.append(b)
 }
 if(!shown.length)a.append(make('p',tr('emptyList'),'quiet'))
 a.scrollTop=old
 $('target').disabled=$('memo').disabled=$('copy').disabled=!shown.length
 write('visible',fmt(shown.length)+' '+tr('rows'));write('num',shown.length?(page+1)+' / '+Math.ceil(shown.length/N):'0')
 $('prev').disabled=!page;$('next').disabled=page*N+N>=shown.length
 $('send').disabled=!shown.length
}
function validate(){
 const e=get(current),v=e.value
 const good=L.valid(current.source,v),same=v===current.base
 const k=state(current),bad=!good&&!same
 $('target').classList.toggle('bad',bad)
 const fmtIssue=good?'':L.formatIssue(current.source,v)
 write('token',!v&&same?tr('wait'):!v.trim()?tr('nonempty'):fmtIssue?tr('percent')+'  '+fmtIssue:!good?tr('tokens'):L.templates(current.source)?.length?'✓ '+tr('match'):'✓ '+tr('simple'))
 $('token').className=good?'ok':!v&&same?'quiet':'warn'
 write('length',Array.from(v).length)
 write('state',tr(bad?'invalid':changes.has(current.key)?'edited':k==='none'&&READER?'private':k))
 $('state').className='pill'+(bad||!changes.has(current.key)&&matches(current,'attention')?' warn':'')
 write('original',!same?tr('before')+'  /  '+(current.base||'—'):'')
 $('undo').disabled=!changes.has(current.key)
 for(const a of document.querySelectorAll('.choice')){
  const is=v===a.querySelector('.quote').textContent
  a.classList.toggle('taken',is)
  const b=a.querySelector('button');if(b)b.textContent=tr(is?'taken':'pick')
 }
}
function highlight(r){
 const a=$('source');a.replaceChildren()
 let left=r.source
 for(const t of L.templates(r.source)||[]){
  const i=left.indexOf(t);a.append(left.slice(0,i),make('mark',t));left=left.slice(i+t.length)
 }
 a.append(left)
}
function detail(){
 const empty=!shown.length
 for(const e of document.querySelectorAll('article > :not(.foot)')){if(e.id==='reader'||e.id==='owner')continue;e.hidden=empty}
 $('owner').hidden=READER||empty;$('reader').hidden=!READER||empty
 if(empty)return
 const r=current
 write('where',r.file+'  /  '+r.line+'   ·   '+(r.key.startsWith('s:')?'old → new':r.key.slice(2)))
 write('who',tr('source')+'    /    '+idName(r))
 highlight(r)
 $('target').value=get(r).value;$('memo').value=get(r).note
 if(!READER){
  const x=report.choices.get(r.key),a=$('choices');a.replaceChildren()
  if(!x.list.length)a.append(make('span',tr('noReply'),'quiet'))
  for(const e of x.list){
   const b=make('div','','choice'),head=make('div','','row')
   head.append(make('span',e.reviewer+'  /  '+tr(e.state==='clean'&&x.status!=='clean'?'proposal':e.state)))
   if(['clean','changed'].includes(e.state))head.append(btn(tr('pick'),()=>{$('target').value=e.value;edit()}))
   b.append(head,make('div',e.value||'','quote'))
   if(e.note)b.append(make('div',e.note,'quiet'))
   if(e.base!==r.base)b.append(make('div',tr('distributed')+' · '+(e.base||'—'),'quiet'))
   a.append(b)
  }
  $('batch').disabled=!clearable().length
 }
 validate()
}
function redraw(){metrics();list();detail()}
function about(){
 write('origin',tr(READER?'sheet':practice?'sample':'own')+'  ·  '+doc.language)
 write('about',fmt(doc.rows.length)+' '+tr('rows')+(READER?'  /  '+tr('private'):'   ·   '+doc.files.length+' '+tr('files')+'   ·   '+doc.missing.length+' '+tr('omitted')+'   ·   '+report.unmatched.length+' '+tr('pending')))
}
function language(){
 document.documentElement.lang=lang?'ja':'en'
 document.querySelectorAll('[data-i]').forEach(b=>b.textContent=tr(b.dataset.i))
 write('lang',lang?'English':'日本語')
 $('find').placeholder=tr('search');$('find').setAttribute('aria-label',tr('search'))
 const old=$('filter').value||'all'
 $('filter').replaceChildren(...states().map(k=>new Option(tr(k),k)));$('filter').value=old
 $('filter').setAttribute('aria-label',tr('rows'));$('prev').title=tr('previous');$('next').title=tr('next')
 $('owner').hidden=READER;$('reader').hidden=!READER;$('reset').hidden=READER;$('issues').hidden=READER;$('send').hidden=READER
 if(READER){write('receive',tr('resume'));write('export',tr('reply'))}
 about();filter();warn(tr(READER?'private':'safe'))
}
function edit(){
 const v=$('target').value,n=$('memo').value
 if(v===current.base&&!n.trim())changes.delete(current.key)
 else changes.set(current.key,{value:v,note:n})
 dirty=!!changes.size;validate();list()
 if(!READER)$('batch').disabled=!clearable().length
 clearTimeout(edit.timer);edit.timer=setTimeout(metrics,150);warn('')
}
function reset(next){
 doc=next;byKey=new Map(next.rows.map(r=>[r.key,r]));current=doc.rows[0];changes=new Map();dirty=false;alias=''
 $('find').value='';$('filter').value='all';language()
}
function install(d,p,pr){
 const view=L.compare(d,p)
 practice=pr;packs=p;report=view;reset(d)
}
function sample(){
 if(dirty&&!confirm(tr('revert')))return
 install(L.parse(DATA.sample.map(f=>({path:f.path,bytes:utf.encode(f.raw)}))),DATA.replies,true)
}
function startReader(){reset(DATA)}
function clearable(){
 return shown.map(r=>report.choices.get(r.key)).filter(x=>x.status==='clean'&&!changes.has(x.r.key))
}
function verify(){
 for(const [k,e] of changes){
  const r=byKey.get(k)
  if(e.value!==r.base&&!L.valid(r.source,e.value)){
   $('find').value='';$('filter').value='all';current=r;filter();warn(tr('invalidLine'),true);$('target').focus();return false
  }
 }
 return true
}
function exportNow(){
 if(!verify())return
 if(!changes.size)return warn(tr('noEdits'),true)
 if(READER){
  const label=make('label',tr('author')),name=make('input');name.id='alias';name.value=alias;name.maxLength=60;label.append(name)
  modal('reply',[tr('readerHelp'),label],'reply',()=>{
   const rep=L.reply(doc,name.value,changes);alias=rep.reviewer
   download('LineLoom-'+alias.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,30)+'-reply.json',JSON.stringify(rep),'application/json')
   dirty=false
  })
 }else{
  modal('export',[tr('exportInfo'),fmt(changes.size)+' '+tr('edited')+'   ·   '+report.unmatched.length+' '+tr('pending')],'write',()=>{
   const out=L.apply(doc,report,new Map(Array.from(changes,([k,e])=>[k,e.value])))
   download('LineLoom-'+(practice?'practice-':'')+doc.language+'.zip',zip(out));dirty=false
  })
 }
}
function share(){
 if(!verify())return
 filter()
 try{
  const data=L.sheet(doc,shown.map(r=>({...r,base:get(r).value})))
  data.lang=lang
  modal('send',[tr('share'),data.language+'   ·   '+fmt(shown.length)+' '+tr('rows')],'make',()=>{
   const safe=JSON.stringify(data).replaceAll('<','\\u003c')
   download('LineLoom-'+doc.language+'-review.html',SHELL.replace('__LL_DATA__',()=>safe),'text/html;charset=utf-8')
  })
 }catch(e){warn(desc(e),true)}
}
async function loadAsync(fn){
 if(busy)return
 busy=true;document.body.inert=true
 try{await fn()}catch(e){warn(desc(e),true)}finally{document.body.inert=false;busy=false}
}
async function receive(files){
 L.ok(files.length&&files.length<=(READER?1:12)&&files.reduce((s,f)=>s+f.size,0)<=16777216,'limits')
 const res=[]
 for(const f of files)res.push(L.readReply(new Uint8Array(await f.arrayBuffer()),doc.language))
 if(READER){
  const pack=res[0],m=new Map(),by=new Map(doc.rows.map(r=>[r.key,r]))
  for(const e of pack.rows){
   const r=by.get(e.key)
   L.ok(r&&r.source===e.source&&r.base===e.base&&r.who===e.who&&(r.base===e.value||L.valid(r.source,e.value)),'response')
   m.set(e.key,{note:e.note,value:e.value})
  }
  if(dirty&&!confirm(tr('revert')))return
  alias=pack.reviewer;changes=m;dirty=false;current=by.get(pack.rows[0].key)
 }else{
  const next=L.compare(doc,res)
  if(packs.length&&!practice&&!confirm(tr('replaceReply')))return
  packs=res;report=next
 }
 $('find').value='';$('filter').value='all';about();filter();warn(tr('incoming')+' · '+res.length)
}
$('lang').onclick=()=>{lang=1-lang;language()}
$('help').onclick=()=>{
 const example='Platform %02d  ·  %s'
 const demo=make('div','','formatDemo'),label=make('label',tr('trial')),input=make('input'),result=make('div')
 input.id='trialFormat';input.value=tr('trialAnswer');input.maxLength=180
 label.append(input);result.setAttribute('role','status')
 input.oninput=()=>{
  const ok=L.valid(example,input.value)
  result.textContent=ok?'✓ '+tr('trialFixed'):tr('percent')+'  '+L.formatIssue(example,input.value)
  result.className=ok?'ok':'warn'
 }
 input.oninput()
 demo.append(make('strong',example),label,result)
 modal('guide',[tr(READER?'readerHelp':'help1'),tr('howPercent'),demo,...(READER?[]:['help2','help3','help4',...(!PRO?['demoInfo']:[])]).map(tr)])
}
$('issues').onclick=()=>{
 const all=[...doc.missing.map(e=>tr('omitted')+'   '+e.file+' / '+e.line),...report.unmatched.map(e=>tr('moved')+'   '+e.reviewer+' · '+e.key+' · '+e.source)]
 modal('report',[$('about').textContent,...(all.length?all.slice(0,120):[tr('complete')]),...(all.length>120?['…']:[])])
}
$('replyIn').multiple=!READER
$('receive').onclick=()=>{$('replyIn').value='';$('replyIn').click()}
$('replyIn').onchange=()=>{if($('replyIn').files.length)loadAsync(()=>receive([...$('replyIn').files]))}
$('copy').onclick=()=>{$('target').value=current.source;edit()}
$('undo').onclick=()=>{$('target').value=current.base;$('memo').value='';edit()}
$('batch').onclick=()=>{
 const entries=clearable()
 if(!entries.length)return
 modal('batch',[tr('batchInfo'),entries.length+' '+tr('rows')],'confirm',()=>{
  for(const x of entries)changes.set(x.r.key,{value:x.list.find(e=>e.state==='clean').value,note:''})
  dirty=true;filter();warn(tr('replaced')+' · '+entries.length)
 })
}
$('find').oninput=filter;$('filter').onchange=filter
$('prev').onclick=()=>{page--;current=shown[N*page];redraw();$('list').scrollTop=0}
$('next').onclick=()=>{page++;current=shown[N*page];redraw();$('list').scrollTop=0}
$('reset').onclick=sample;$('cancel').onclick=()=>$('modal').close()
$('target').oninput=$('memo').oninput=edit
$('target').onkeydown=e=>{
 if(!(e.ctrlKey||e.metaKey)||e.key!=='Enter'||e.isComposing)return
 e.preventDefault()
 const next=shown.indexOf(current)+1
 if(next<shown.length){
  current=shown[next];page=Math.floor(next/N);list();detail()
  $('list').querySelector('.active')?.scrollIntoView({block:'nearest'});$('target').focus()
 }
}
$('send').onclick=share;$('export').onclick=exportNow
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})

