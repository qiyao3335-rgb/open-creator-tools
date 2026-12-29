'use strict';
const $=id=>document.getElementById(id),set=(k,value)=>{$(k).textContent=value},el=(tag,value,cls)=>{
 const a=document.createElement(tag);if(cls)a.className=cls;if(value!=null)a.textContent=value;return a
};
let result,stats,current,marks=new Set(),tab='all',view='modes',page=0,sample=true,selected=new Set(),commit=null,cancelled=false;
const unit=n=>n==null?'—':n<1024?n+' B':n<Intake.M?(n/1024).toFixed(1)+' KiB':(n/Intake.M).toFixed(1)+' MiB';
const short=p=>p.split('/').pop(),dir=p=>p.slice(0,-short(p).length-1);
const chip=k=>el('span',t(k),'chip '+k);
const say=(v='')=>{set('msg',v);$('msg').hidden=!v};
function popup(key,paras,act=null,yes='ok'){
 commit=act;set('head',t(key));set('yes',t(act?yes:'close'));$('no').hidden=!act;
 $('copy').replaceChildren(...paras.filter(Boolean).map(x=>typeof x==='string'?el('p',x):x));
 if(!$('popup').open)$('popup').showModal();
 $('popup').scrollTop=0
}
function problem(e){popup('warn',[t(typeof e.code==='string'?e.code:'unknownError'),e.detail])}
function discard(fn){if(!marks.size)fn();else popup('reset',[t('lose')],fn)}
function loading(status,abortable=false){
 cancelled=false;set('status',t(status));set('progress','');$('abort').hidden=!abortable;$('busy').showModal()
}
function tick(label,a,b){set('progress',t(label)+'    ·    '+a+(b?'   /   '+b:''))}
async function execute(inputs,training=false){
 loading('processing',true);say();
 try{
  const read=async(f,k)=>f?Intake.packageFile(f,(n,b)=>tick(k,n,unit(b)),()=>cancelled):null;
  const a=await read(inputs.old,'previous'),b=await read(inputs.incoming,'incoming');
  const loc=inputs.files.length?await Intake.local(inputs.files,[a,b],inputs.scan,(k,n)=>tick(k,n),()=>cancelled):null;
  Intake.check(!cancelled,'cancelled');
  const s=Compare.compare(a,b,loc);$('busy').close();
  result=s;stats=Compare.info(s);sample=training;marks.clear();selected.clear();
  current=(training&&s.rows.find(r=>r.kind==='both'))||s.rows[0];tab='all';view='modes';page=0;
  $('query').value='';$('type').value='all';$('list').scrollTop=0;paint(true);
 }catch(e){$('busy').close();if(e.code==='cancelled')say(t('cancelled'));else problem(e)}
}
function practice(){
 const file=it=>{const b=Uint8Array.from(atob(it.data),c=>c.charCodeAt(0)),f=new File([b],short(it.name));f.rel=it.name;return f};
 return execute({old:file(EXAMPLE.old),incoming:file(EXAMPLE.incoming),files:EXAMPLE.local.map(file),scan:true},true)
}
function symbol(k){
 const e=el('div',null,'icon');
 const p={previous:'M4 5h13l3 4v11H4z M4 9h16 M9 13h6 M11 5v4',current:'M2 7V5h8l2 3h10v12H2Z M2 11h20 M7 15h5',incoming:'M4 3h16v18H4Z M8 8h8 M8 12h8 M12 15v4 M10 17l2 2 2-2'};
 const svg=document.createElementNS('http'+'://www.w3.org/2000/svg','svg'),line=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');line.setAttribute('d',p[k]);svg.append(line);e.append(svg);return e
}
function headings(){
 const s=result,p=s.project,d=p?.stats;
 set('mode',t(s.mode));$('mode').classList.toggle('own',!sample);set('subtitle',t('subtitle'));
 set('coverage',t('coverage')+'  ↗');
 set('audit',t('audit')+' · '+(s.audit?s.audit.counts.check:'—'));
 $('audit').classList.toggle('attention',!!s.audit?.counts.check);
 $('sources').replaceChildren(...[['previous',s.old,'previous'],['current',p,'local'],['incoming',s.update,'incoming']].map(([role,v,k])=>{
  const box=el('section',null,'source '+k),copy=el('div'),local=role==='current';
  const title=v?(local?t('localFolder'):v.name):'—';
  const text=!v?t('missingInput'):local?d.files.toLocaleString('en-US')+' '+t('files')+'   ·   '+d.checked+' '+t('hashed'):v.records.length+' '+t('files')+'   ·   '+unit(v.bytes);
  copy.append(el('label',t(role)),el('strong',title),el('small',text));box.title=title;box.append(symbol(role),copy);return box
 }));
 $('steps').hidden=!sample;$('hint').classList.toggle('warn',!!(d?.badMeta||d?.omitted));
 set('practice',t(sample?'practice':'coverage'));
 const notes=[t(sample?'lead':s.mode==='releases'?'analysisOnly':s.mode==='pair'?'pairOnly':'own')];
 if(d?.badMeta)notes.push(t('badMeta')+' '+d.badMeta);
 if(d?.omitted)notes.push(t('omitted')+' '+d.omitted);
 set('lead',notes.join('  ·  '));
 const value=$('type').value;
 $('type').replaceChildren(...['all',...Object.keys(Compare.weight),'moved','settings','links'].map(k=>new Option((t(k==='all'?'filter':k))+' ('+(stats[k]||0)+')',k)));
 $('type').value=stats[value]||value==='all'?value:'all'
}
function renderList(scroll=false){
 const keys=['all','review','custom','both'];
 $('tabs').replaceChildren(...keys.map(k=>{
  const b=el('button',t(k),k===tab?'active':'');b.dataset.filter=k;b.append(el('span',stats[k]||0));
  b.disabled=k!=='all'&&!stats[k];b.setAttribute('aria-pressed',String(k===tab));
  b.onclick=()=>{tab=k;$('type').value='all';page=0;renderList(true)};return b
 }));
 const term=$('query').value.trim(),kind=$('type').value;
 const rows=result.rows.filter(r=>Compare.filter(r,tab,term)&&Compare.filter(r,kind,''));
 const count=rows.length,first=page*60,last=Math.min(count,first+60);
 const list=$('list'),top=list.scrollTop;list.replaceChildren();
 for(const row of rows.slice(first,last)){
  const picked=row.localFiles.some(v=>marks.has(v.path));
  const b=el('button',null,'entry line'+(row===current?' current':'')),main=el('div',null,'bar'),ext=Intake.ext(row.path);
  b.dataset.guid=row.id;b.setAttribute('aria-pressed',String(row===current));b.title=row.path+'   '+row.id;
  main.append(el('span',picked?'✓':({asset:'AST',controller:'CTR',unity:'SCN',prefab:'PFB',overridecontroller:'OVR'})[ext]||ext.toUpperCase().slice(0,3),'ficon '+(picked?'picked':['prefab','mat','png','anim'].includes(ext)?ext:'')));
  const name=el('div');name.append(el('strong',short(row.path)),el('small',dir(row.path)));main.append(name);
  const flags=el('div',null,'flags');
  if(row.moved){const z=el('i','↗');z.title=t('moved');flags.append(z)}
  if(row.metaDiff){const z=el('i','.meta','purple');z.title=t('settings');flags.append(z)}
  if(row.direct){const z=el('i','×'+row.direct);z.title=t('refs');flags.append(z)}
  b.append(main,chip(row.kind),flags);b.onclick=()=>{current=row;view=row.conflicts.length?'details':'modes';renderList();inspector()};
  list.append(b)
 }
 document.querySelector('.inspector').hidden=!count;
 if(!count)list.append(el('p',t('nothing')));
 list.scrollTop=scroll?0:top;
 set('showing',count?(first+1)+' – '+last+' / '+count:'0');
 $('back').disabled=first===0;$('more').disabled=last===count;
 if(count&&!rows.slice(first,last).includes(current)){
  current=rows[first];view=current.conflicts.length?'details':'modes';renderList(scroll);inspector()
 }
}
function stage(role,v,cls){
 const box=el('div',null,'stage '+cls),info=el('div',null,'path');
 info.append(el('span',v?.path||'—'));
 if(v?.body)info.append(el('small',unit(v.body.bytes)+'   ·   .meta '+unit(v.meta?.bytes)));
 const hash=el('div',v?.body?v.body.hash.slice(0,10):'—','hash');hash.title=v?.body?.hash||'';
 box.append(el('span',t(role),'eyebrow'),info,hash);return box
}
function inspector(){
 const r=current,root=$('overview'),intro=el('div',null,'bar intro');
 intro.append(el('h2',short(r.path)),chip(r.kind));
 const summary=r.conflicts.length?r.conflicts.map(t).join(' / ')+' · '+t('conflictHelp'):t(r.kind+'Help')+(r.moved&&r.kind!=='move'?' '+t('pathChanged'):'');
 const stages=el('div',null,'stages');
 stages.append(stage('previous',r.a,'previous'));
 const item=r.l||r.localFiles[0]||null;
 stages.append(stage('current',item,'local'),stage('incoming',r.b,'incoming'));
 root.replaceChildren(intro,el('div','GUID  '+r.id,'sub'),el('p',summary,'callout'+(r.hold?' attn':'')),stages);
 detail();pick()
}
function swatch(s){
 const c=el('span',s??'—');if(!s)return c;
 const m=/^\{r:\s*([\d.]+),\s*g:\s*([\d.]+),\s*b:\s*([\d.]+),\s*a:\s*([\d.]+)\}$/.exec(s);
 if(m&&m.slice(1).every(v=>Number.isFinite(+v)&&+v>=0&&+v<=1)){
  const hex='#'+m.slice(1,4).map(v=>Math.round(+v*255).toString(16).padStart(2,'0')).join('');
  const dot=el('i');dot.style.backgroundColor=hex;c.title=s;c.textContent=m[4]==='1'?hex:hex+' α'+m[4];c.prepend(dot)
 }
 return c
}
function detail(){
 const r=current,root=$('detail');root.replaceChildren();root.scrollTop=0;
 $('detailTabs').replaceChildren(...['modes','refs','details'].map(k=>{
  const b=el('button',t(k)+(k==='refs'&&result.project?.stats.scan?' · '+r.direct:''),k===view?'active':'');
  b.dataset.tab=k;b.setAttribute('aria-pressed',String(view===k));b.onclick=()=>{view=k;detail()};return b
 }));
 if(view==='details'){
  for(const [role,v] of [['previous',r.a],...r.localFiles.map(v=>[v.id===r.id?'byId':'atPath',v]),['incoming',r.b]]){
   if(!v)continue;const d=el('div',null,'row');
   d.append(el('b',t(role)+'   ·   '+v.path),el('code','GUID   '+(v.id||'—')));
   for(const k of ['body','meta'])if(v[k])d.append(el('code',t(k)+'   '+v[k].bytes+' B   ·   SHA-256  '+v[k].hash));
   root.append(d)
  }
 }else if(view==='refs'){
  const v=Compare.chains(result,r.id);
  if(!result.project?.stats.scan){root.append(el('p',t('noScan')));return}
  root.append(el('p',t(v.paths.length?'partial':'noLinks')));
  for(const path of v.paths)root.append(el('div',path.join('   ←   '),'row refs'));
  if(v.more)root.append(el('p',t('more')))
 }else{
  if(r.conflicts.length){root.append(el('p',t('conflictHelp')),el('p',r.conflicts.map(t).join(' · ')));return}
  const summary=el('div',null,'split');
  for(const k of ['body','meta']){
   const x=el('div',null,'summary');x.append(el('b',t(k)),chip(r[k+'Mode']));summary.append(x)
  }
  root.append(summary);
  const body=Compare.peek(r),meta=Compare.peek(r,'meta');
  if(body.length||meta.length){
   const head=el('div',null,'prop');head.append(...['component','previous','current','incoming'].map(k=>el('small',t(k))));root.append(head);
   for(const [flag,items] of [['',body],['.meta ',meta]])for(const x of items){
    const p=el('div',null,'prop');p.append(el('b',flag+x.key),...x.values.map(swatch));root.append(p)
   }
  }
  root.append(el('p',t(body.length||meta.length?'diffNote':'noField')))
 }
}
function chooser(v,cb){
 const line=el('div',null,'pair'),label=el('label',v.path),input=el('input');
 input.type='checkbox';input.checked=marks.has(v.path);input.setAttribute('aria-label',v.path);
 input.onchange=()=>{input.checked?marks.add(v.path):marks.delete(v.path);cb()};
 label.onclick=()=>input.click();label.append(el('small',t('take')+'   ·   '+unit(v.body.bytes+v.meta.bytes)));
 line.append(input,label);return line
}
function pick(){
 const root=$('pick');root.replaceChildren();
 for(const v of current.localFiles){
  const why=Compare.eligibility(v);
  root.append(why?el('p',t(why)):chooser(v,()=>{renderList();totals()}))
 }
 if(!root.childNodes.length)root.append(el('p',t('nobody')))
}
function selectable(){
 const all=new Set();
 for(const r of result.rows)if(r.localChanged&&r.l&&!r.conflicts.length&&!Compare.eligibility(r.l)&&!marks.has(r.l.path))all.add(r.l.path);
 return all
}
function totals(){
 const size=Report.selection(result,marks);
 set('totals',stats.all+' '+t('files')+'    ·    '+stats.review+' '+t('review')+'    ·    '+t('marked')+' '+marks.size+' ('+unit(size.bytes)+')');
 $('basket').disabled=!marks.size;$('basket').hidden=!result.project;$('edited').hidden=!result.project||!result.old;
 $('edited').disabled=!selectable().size;set('basket',t('basket')+'  ·  '+marks.size);
 set('caveat',size.over?t('over'):result.project?t('caveat'):t('reportText'))
}
function paint(scroll=false){headings();renderList(scroll);inspector();totals()}
function language(){
 document.documentElement.lang=japanese?'ja':'en';set('lang',japanese?'English':'日本語');
 for(const x of document.querySelectorAll('[data-t]'))x.textContent=t(x.dataset.t);
 $('query').placeholder=t('query');$('query').setAttribute('aria-label',t('query'));
 if(result)paint()
}
function info(){
 const s=result,p=s.project;
 const notes=[t('scope'),t('folders')+'   '+((s.old?.folders||0)+s.update.folders)];
 if(p)notes.push(...['checked','badMeta','scanned','omitted'].map(k=>t(k)+'   '+p.stats[k]),p.stats.scan?'':t('noScan'),...p.warnings.slice(0,15));
 notes.push(t('reportText'));popup('coverage',notes)
}
function download(name,blob){
 const a=el('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);say(t('done'))
}
async function output(local){
 loading(local?'saveTitle':'report');say();
 try{
  const out=local?await Report.snapshot(result,marks,(a,b)=>tick('pairCount',a,b)):Report.report(result,marks,japanese);
  download('PatchTrio-'+(sample?'Practice-':'')+(local?'LOCAL-PRIVATE':'Report')+'.zip',zip(out));$('busy').close()
 }catch(e){$('busy').close();problem(e)}
}
function basket(){
 const entries=Report.selection(result,marks),sum=el('p'),section=el('div'),clear=el('button',t('trim'));
 function update(){
  const s=Report.selection(result,marks);sum.textContent=s.files.length+' '+t('pairCount')+' · '+unit(s.bytes)+(s.over?'   '+t('over'):'');
  $('yes').disabled=!s.files.length||s.over;pick();totals();renderList()
 }
 clear.onclick=()=>{marks.clear();for(const c of section.querySelectorAll('input'))c.checked=false;update()};
 section.append(...entries.files.map(v=>chooser(v,update)));popup('saveTitle',[t('private'),sum,clear,section],()=>output(true),'saveLocal');update()
}
function miniTotals(keys){
 const box=el('div',null,'miniTotals');
 for(const [k,label,n] of Report.summaryRows(result,japanese)){
  if(keys&&!keys.includes(k))continue;
  const row=el('div');row.append(el('span',label),el('b',n??'—'));box.append(row)
 }
 return box
}
function countsPreview(){
 const files=Report.summary(result,japanese,sample);
 const intro=el('p',(sample?t('practice')+' · ':'')+t(result.mode)+' · '+t('briefHelp'));
 popup('brief',[intro,result.audit?'':t('noScan'),miniTotals()],()=>download('PatchTrio-'+(sample?'Practice-':'')+'Counts.zip',zip(files)),'saveBrief')
}
function auditPreview(){
 if(!result.audit){popup('audit',[t('noScan')]);return}
 const {issues}=result.audit,more=el('div'),pager=el('div',null,'bar navAudit');
 const prev=el('button',t('pageBack')),next=el('button',t('pageNext')),pageLabel=el('small');
 pager.append(prev,pageLabel,next);pager.hidden=issues.length<=6;
 let start=0;
 const render=()=>{
  more.replaceChildren();const end=Math.min(issues.length,start+6);
  pageLabel.textContent=(start+1)+'–'+end+' / '+issues.length;
  prev.disabled=!start;next.disabled=end>=issues.length;
  if(!issues.length)more.append(el('p',t('noAuditHits')));
  for(const line of issues.slice(start,end)){
   const card=el('div',null,'auditLine');
   card.append(el('b',t(line.reason)),el('small',t(line.where)+' · '+t('refFiles')+' '+line.direct),el('code',line.id),el('span',t('firstSource')+' · '+line.example));
   if(line.where!=='inNeither'){
    const show=el('button',t('auditReveal'));
    show.onclick=()=>{$('popup').close();tab='all';view='refs';page=0;$('type').value='all';$('query').value=line.id;current=result.rows.find(x=>x.id===line.id);renderList(true);inspector()};
    card.append(show)
   }
   more.append(card)
  }
 };
 prev.onclick=()=>{start-=6;render()};next.onclick=()=>{start+=6;render()};render();
 popup('audit',[t('auditHelp'),miniTotals(['scanned','skipped','unique','check','sources']),pager,more])
}
function attach(){
 $('popup').onclose=()=>{$('yes').disabled=false};
 $('no').onclick=()=>$('popup').close();$('yes').onclick=()=>{const next=commit;commit=null;$('popup').close();if(next)next()};
 $('busy').oncancel=e=>{e.preventDefault();if(!$('abort').hidden)cancelled=true};
 $('abort').onclick=()=>{cancelled=true};
 $('help').onclick=()=>popup('help',['guide1','guide2','guide3','guide4',PRO?'intro':'sampleShort'].map(t));
 $('sample').onclick=()=>discard(practice);$('lang').onclick=()=>{japanese=!japanese;say();language()};$('coverage').onclick=info;
 $('type').onchange=()=>{tab='all';page=0;renderList(true)};
 $('query').oninput=()=>{page=0;renderList(true)};
 $('clear').onclick=()=>{page=0;tab='all';$('type').value='all';$('query').value='';renderList(true)};
 $('back').onclick=()=>{page--;renderList(true)};$('more').onclick=()=>{page++;renderList(true)};
 for(const k of ['lesson1','lesson2'])$(k).onclick=()=>{
  $('clear').click();current=result.rows.find(r=>short(r.path)===$(k).textContent)||current;view=k==='lesson1'?'modes':'details';renderList(true);inspector()
 };
 $('edited').onclick=()=>{
  const paths=selectable();popup('selectEdits',[t('markNote'),paths.size+' '+t('pairCount'),...[...paths].slice(0,100),paths.size>100?t('more'):''],()=>{
   for(const path of paths)marks.add(path);paint()
  })
 };
 $('brief').onclick=countsPreview;$('audit').onclick=auditPreview;
 $('basket').onclick=basket;$('save').onclick=()=>output(false)
}

