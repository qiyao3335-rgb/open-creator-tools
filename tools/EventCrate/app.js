const $=id=>document.getElementById(id)
const t=k=>L[k]?.[lang]||k
const txt=(en,ja)=>lang?ja:en
function make(tag,content,cl=''){const n=document.createElement(tag);n.className=cl;if(content instanceof Node)n.append(content);else n.textContent=content;return n}
const put=(id,s)=>$(id).textContent=s
function button(s,act,cl=''){const b=make('button',s,cl);b.onclick=act;return b}
let src,dst,p,mode='main',lang=navigator.language.startsWith('ja')?1:0
let filter='all',active='ids',page=0,first=0,pin=null,error=null,importing=false
const select=new Set()
function language(){
 document.documentElement.lang=lang?'ja':'en'
 document.querySelectorAll('[data-i]').forEach(el=>el.textContent=t(el.dataset.i))
 put('lang',lang?'English':'日本語')
 $('lesson').replaceChildren(...['main','parallel','stop','boundary',...(mode==='own'?['own']:[])].map(k=>new Option(t(k),k)))
 $('lesson').value=mode
 $('query').placeholder=t('query');$('query').setAttribute('aria-label',t('query'))
 put('fileHint',t($('srcFiles')?'hint':'demo'))
 $('guide').replaceChildren(...['g1','g2','g3','g4','g6','g5'].map(k=>make('p',t(k))))
}
function loadCase(which){
 mode=which;({src,dst}=exercise(which))
 select.clear();select.add(1);first=0;importing=false;$('query').value='';language();recalculate()
}
function recalculate(){
 error=null;p=null;page=0;active='ids';filter='all';pin=null
 try{
  if(src&&dst&&src.engine!==dst.engine)fail('family')
  if(src&&dst&&select.size){
   p=plan(src,dst,[...select])
   if(p.blocked)active=p.outside.blocked?'outside':'issues'
  }
 }catch(e){error=e}
 draw()
}
function port(id,a){
 put(id+'Title',a?(a.title||t('unnamed')):'—')
 put(id+'Data',a?a.engine+'   •   '+['E','S','V'].map(k=>k+' '+(a.tables[k].length-1)).join('   /   ')+'   ·   '+t('mapCount')+' '+a.maps.length:t('waiting'))
}

function indexEvents(){
 const q=$('query').value.trim().toLowerCase()
 const matches=src.tables.E.filter(e=>usable(e)&&(!q||(fmt('E',e.id)+' '+e.name).toLowerCase().includes(q)))
 pageControl('counter','left','right',first,matches.length,9)
 const list=matches.slice(first*9,first*9+9).map(e=>{
  const label=make('label','','sourceRow'),box=make('input','')
  box.type='checkbox';box.checked=select.has(e.id);box.dataset.id=e.id
  box.onchange=()=>{if(box.checked)select.add(e.id);else select.delete(e.id);recalculate()}
  label.append(box,make('code',fmt('E',e.id)),make('span',e.name||t('unnamed')))
  label.title=e.name;label.classList.toggle('checked',box.checked)
  if(!box.checked&&p?.map.E.has(e.id))label.append(make('em',t('linked')))
  return label
 })
 $('eventList').replaceChildren(...(list.length?list:[make('p',t('noitems'),'blank')]))
 const edges=p?.edges||[]
 const rows=edges.slice(0,8).map(e=>{
  const row=make('div','','edge')
  row.append(make('code',fmt('E',e.id)),make('b','→'),make('code',fmt('E',e.child)),make('span',src.tables.E[e.child]?.name||'—'))
  row.title='#'+e.line
  return row
 })
 if(edges.length>8)rows.push(button('+'+(edges.length-8)+'  → '+t('uses'),()=>switchTab('uses')))
 $('chain').replaceChildren(...(rows.length?rows:[make('p',t('none'))]))
}
function pageControl(id,prev,next,n,total,size){
 put(id,total?(n*size+1)+' – '+Math.min(total,(n+1)*size)+' / '+total:'0')
 $(prev).disabled=!n;$(next).disabled=(n+1)*size>=total
}
function switchTab(k,which=null){
 active=k;page=0;filter='all';pin=which;detail()
}
function range(type,a,b){return fmt(type,a)+(a===b?'':'–'+fmt(type,b))}
function placeLabel(r){
 return (r.map?fmt('M',r.map)+' · '+fmt('EV',r.id)+' · P'+r.page:fmt('E',r.id))+' / '+r.line
}
function locate(id){
 const index=src.tables.E.filter(usable).findIndex(e=>e.id===id)
 if(index<0)return
 $('query').value='';first=Math.floor(index/9);indexEvents()
 const input=$('eventList').querySelector('input[data-id="'+id+'"]')
 input?.focus({preventScroll:true});input?.scrollIntoView({block:'center'})
}
function detail(){
 const ids=p.changes,types=['E','S','V']
 const tabs=[['ids',ids.length],['uses',p.refs.length],['outside',p.outside.hits.length],['media',p.assets.length],['issues',p.notes.length]]
 $('tabs').replaceChildren(...tabs.map(([k,n])=>{
  const b=button(t(k)+'  '+n,()=>switchTab(k),active===k?'tab now':'tab')
  b.dataset.tab=k;b.setAttribute('aria-pressed',String(active===k));return b
 }))
 let rows,heads,display
 const tip=$('explain')
 tip.replaceChildren()
 if(active==='ids'){
  tip.append(...['all',...types].map(k=>button(t(k),()=>{filter=k;page=0;detail()},filter===k?'chip active':'chip')))
  tip.append(make('p',t('mapHint')))
  rows=ids.filter(row=>filter==='all'||filter===row.type);heads=['type','old','target','next']
  display=x=>{
   const id=button(fmt(x.type,x.from),()=>switchTab('uses',x),'look')
   const srcCell=make('div',id,'name')
   srcCell.append(make('span',x.name||'—'))
   const target=make('span',x.prior||t(x.reserved?'reserved':'beyond'),x.prior?'prior':'muted')
   return [make('code',t(x.type),'label '+x.type),srcCell,target,make('code',p.blocked?'—':fmt(x.type,x.to),'fresh')]
  }
 }else if(active==='uses'){
  if(pin)tip.append(button(fmt(pin.type,pin.from)+'   ×   '+t('clear'),()=>switchTab('uses'),'chip active'))
  tip.append(make('p',t('refHint')))
  heads=['where','why','was','now']
  rows=p.refs.filter(r=>!pin||r.type===pin.type&&r.lo<=pin.from&&r.hi>=pin.from)
  display=r=>[fmt('E',r.id)+' / '+r.line,t(r.why),range(r.type,r.lo,r.hi),
    p.blocked?'—':make('code',range(r.type,p.map[r.type].get(r.lo),p.map[r.type].get(r.hi)),'fresh')]
 }else if(active==='outside'){
  const {hits,blocked,skipped,incomplete}=p.outside
  const missing=incomplete.source+incomplete.destination
  const counts={linkTarget:blocked,linkSource:hits.length-blocked,linkGaps:missing}
  if(!Object.hasOwn(counts,filter))filter=blocked?'linkTarget':counts.linkSource||!missing?'linkSource':'linkGaps'
  for(const [key,count] of Object.entries(counts)){
   const b=button(t(key)+'  '+count,()=>{filter=key;page=0;detail()},key===filter?'chip active':'chip')
   b.dataset.link=key;b.setAttribute('aria-pressed',String(key===filter));b.disabled=!count
   tip.append(b)
  }
  const gap=filter==='linkGaps',dest=filter==='linkTarget'
  tip.append(make('p',t(gap?'gapHint':dest?'targetHint':'originHint'),'tipLine'))
  tip.append(make('p',t('places'),'tipLine legend'))
  rows=gap?skipped:hits.filter(x=>(x.side==='destination')===dest)
  heads=gap?['origin','outsideWhere','code']:['outsideWhere','why','overlap','result']
  display=r=>{
   const target=r.side==='destination',project=target?dst:src
   const e=r.map?null:project.tables.E[r.id]
   const name=r.map?project.pageNames.get(r.map+'/'+r.id+'/'+r.page):e.name
   const place=make('div',make('code',placeLabel(r)),'location')
   place.append(make('span',name||t('unnamed')))
   if(!target&&usable(e)){
    const find=button(t('locate'),()=>locate(r.id),'findEntry')
    find.dataset.event=r.id;place.append(find)
   }
   if(gap)return [t(target?'destinationSide':'sourceSide'),place,r.code??'—']
   const role=make('span',t(r.role),'role')
   if(r.code!==null)role.append(make('small','#'+r.code))
   const newId=!target&&!p.blocked?range(r.type,p.map[r.type].get(r.lo),p.map[r.type].get(r.hi)):'—'
   return [place,role,make('code',range(r.type,r.lo,r.hi)),target?make('b',t(r.area),'danger'):make('code',newId,'fresh')]
  }
 }else if(active==='media'){
  tip.append(make('p',t('mediaHint')))
  rows=p.assets;heads=['fileHeading','first','count'];display=r=>[r.file,fmt('E',r.id)+' / '+r.line,r.count]
 }else{
  tip.append(make('p',t('riskHint')))
  rows=p.notes;heads=['type','where','code','reason']
  display=r=>[make('b',t(r.level==='stop'?'blocked':'review'),r.level==='stop'?'danger':'prior'),r.id?(r.side?t('destinationSide')+' ':'')+placeLabel(r):'—',r.code??'—',r.side?range(r.type,r.lo,r.hi)+' · '+t(r.area)+' · '+t(r.reason):t(r.reason)]
 }
 const table=make('table',''),head=make('thead',''),tr=make('tr',''),body=make('tbody','')
 tr.append(...heads.map(k=>make('th',t(k))));head.append(tr)
 for(const row of rows.slice(page*9,page*9+9)){
  const el=make('tr','')
  el.append(...display(row).map(x=>make('td',x)))
  if(active==='ids')el.onclick=e=>{if(e.target.tagName!=='BUTTON')switchTab('uses',row)}
  body.append(el)
 }
 table.className=active;table.append(head,body)
 $('panel').replaceChildren(rows.length?table:make('p',t('clean'),'blank'))
 pageControl('pages','previous','next',page,rows.length,9)
}
function draw(){
 put('download','')
 port('from',src);port('to',dst)
 for(const id of ['lesson','srcButton','dstButton'])if($(id))$(id).disabled=importing
 $('workspace').hidden=!src||!dst
 $('ready').hidden=!!(src&&dst)||!!error
 put('ready',t(importing?'busy':'pending'))
 $('error').hidden=!error;put('error',error?t(error.code||'io')+(error.where?'  /  '+error.where:''):'')
 $('save').disabled=!p||!!p.blocked;$('report').disabled=!p
 if(!src||!dst)return
 indexEvents()
 put('save',t(mode==='own'?'save':'exercise'))
 put('stamp',t(mode==='own'?'own':'practice')+'   /   '+src.engine+'   /   '+select.size+txt(' SELECTED',' 件選択'))
 put('headline',p?['E','S','V'].map(k=>t(k)+'  '+p.map[k].size).join('   ·   '):t('choose'))
 for(const key of ['tabs','explain','panel','pad','status'])$(key).hidden=!p
 $('pages').parentElement.hidden=!p
 if(!p)return
 $('status').className=p.blocked?'blocked':p.notes.length||p.assets.length||p.outside.hits.length||p.outside.skipped.length?'caution':'pass'
 if(p.blocked)put('status',p.blocked+'  ×  '+t('hold'))
 else{
  const used=p.changes.filter(r=>r.prior).length
  put('status',txt(used+' old IDs already have names here. Existing slots stay intact. '+p.assets.length+' media paths to check. '+p.notes.length+' review notes.',
    '同番号の名前付き枠は '+used+' 件。既存の枠は変更しません。素材 '+p.assets.length+' 件、確認事項 '+p.notes.length+' 件。'))
 }
 const ext=p.outside,miss=ext.incomplete.source+ext.incomplete.destination
 const count=ext.hits.length
 if(count||miss){
  const n=button(t('outside')+'  '+count+(miss?'   ·   '+t('linkGaps')+'  '+miss:'')+'  →',()=>switchTab('outside'),'visit')
  $('status').append(n)
 }
 put('pad',p.blocked?t('riskHint'):txt('Blank slots added to finish 20-ID pages','20 枠単位にそろえる追加空欄')+'   S +'+p.padding.S+'   /   V +'+p.padding.V+'   ·   '+t('riskHint'))
 detail()
}
function exportFile(only){
 if(!p||!only&&p.blocked)return
 try{
   const sample=mode!=='own',blob=bundle(src,dst,p,sample,only)
   const a=make('a','')
   a.href=URL.createObjectURL(blob);a.download='EventCrate-'+(sample?'practice-':'')+(only?'report':'test')+'.zip'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   put('download',t(only?'reportOnly':sample?'sampleOnly':'test'))
 }catch(e){error=e;draw()}
}
function init(){
 $('how').onclick=()=>$('dialog').showModal()
 $('lang').onclick=()=>{lang=1-lang;language();draw()}
 $('lesson').onchange=()=>loadCase($('lesson').value)
 $('query').oninput=()=>{first=0;indexEvents()}
 $('left').onclick=()=>{if(first)first--;indexEvents()}
 $('right').onclick=()=>{first++;indexEvents()}
 $('previous').onclick=()=>{if(page)page--;detail()}
 $('next').onclick=()=>{page++;detail()}
 $('save').onclick=()=>exportFile(false)
 $('report').onclick=()=>exportFile(true)
 if(typeof bindFiles==='function')bindFiles()
 loadCase('main')
}
