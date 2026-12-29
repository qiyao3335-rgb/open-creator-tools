'use strict';
const $=k=>document.getElementById(k);
const el=(tag,s,c)=>{const x=document.createElement(tag);if(s!=null)x.textContent=s;if(c)x.className=c;return x};
const tr=(k,v)=>{$(k).textContent=v};
let pack,index=0,training=true,dirty=false,unsaved=false,proposal=null,activeCommit=null;
const doc=()=>pack.docs[index],range=()=>[$('start').valueAsNumber,$('end').valueAsNumber];
const original=()=>pack.current(index)||[0,doc().total];
const span=r=>r?r[0]+' → '+r[1]:'—',hz=d=>d.rate/1000+' kHz';
const stageName=i=>pack.staged[i]?'changed':pack.docs[i].state;
const needs=i=>!pack.staged[i]&&pack.docs[i].state!=='clean';
const badge=(s,target)=>{target.className='badge '+s;target.textContent=t(s)};
const isText=m=>m.ref?.kind==='TXT';
const textRefs=()=>Array.from(pack.refs.values()).some(r=>r.kind==='TXT');
const cleanText=x=>String(x).replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'�').slice(0,200);
const locale=(en,jp)=>ja?jp:en;
function say(s=''){tr('flash',s);$('flash').hidden=!s}
function message(title,paragraphs,action=null,confirmText='apply'){
 $('pop').classList.remove('compareDialog');
 activeCommit=action;tr('heading',title);$('body').replaceChildren(...paragraphs.filter(Boolean).map(s=>el('p',s)));
 $('no').hidden=!action;tr('yes',t(action?confirmText:'ok'));
 if(!$('pop').open)$('pop').showModal();
 $('body').parentNode.scrollTop=0
}
function warn(e){message(t('warn'),[t(e.code),e.detail])}
function canLeave(){if(!dirty)return true;warn({code:'pending'});return false}
function replaceSet(fn){if(unsaved||dirty)message(t('question'),[t('lost')],fn,'replace');else fn()}
function activated(k){
 if(!canLeave())return;
 index=k;say();proposal=null;render();Player.load(doc())
}
function updateFilter(){
 const a=$('tracks'),q=$('search').value.trim().toLowerCase(),filter=$('filter').value;
 const keep=a.scrollTop;a.replaceChildren();
 pack.docs.forEach((d,i)=>{
  if(filter==='labels'&&!isText(pack.match(i))||!d.name.toLowerCase().includes(q)||filter==='check'&&!needs(i)||filter==='changed'&&!pack.staged[i]||filter==='match'&&!['match','agrees'].includes(pack.match(i).state))return;
  const b=el('button',null,'item'+(i===index?' active':''));b.title=d.name;b.setAttribute('aria-pressed',String(i===index));
  const title=el('div'),s=el('b');
  title.append(el('strong',d.name),el('small',hz(d)+'  ·  '+(d.total/d.rate).toFixed(2)+' s  ·  '+d.channels+'ch'));
  badge(stageName(i),s);b.append(el('i'),title,s);b.onclick=()=>activated(i);a.append(b)
 });
 if(!a.children.length)a.append(el('p',t('noTracks')));
 a.scrollTop=keep
}
function controls(){
 const c=pack.changed,n=pack.docs.reduce((v,d,i)=>v+Number(needs(i)),0);
 const matching=pack.docs.filter((d,i)=>['agrees','match'].includes(pack.match(i).state)).length;
 const a=pack.batch('reference',$('overwrite').checked).chosen.length,b=pack.batch('normalize').chosen.length;
 tr('batch',t('batch')+'  ·  '+a);$('batch').disabled=!a;
 tr('normalize',t('normalize')+'  ·  '+b);$('normalize').disabled=!b;
 tr('mode',t(training?'demo':'desk'));$('hint').classList.toggle('done',training&&n===0);
 tr('lead',t(!training?'own':n===0?'complete':pack.staged[0]&&pack.staged[1]?'lesson2':'lesson'));
 tr('next',t('showFirst'));$('next').disabled=!n;
 tr('total',pack.docs.length);tr('badFiles',t('badFiles')+' '+pack.skips.length);$('badFiles').hidden=!pack.skips.length;
 const count=pack.docs.filter((d,i)=>isText(pack.match(i))).length;
 $('labelFilter').hidden=!count;
 tr('labelCount',pack.docs.length-n);
 tr('refCount',pack.refs.size);$('refList').disabled=!pack.refs.size;
 $('overwrite').disabled=!pack.refs.size;
 tr('matchSummary',pack.refs.size?(ja?matching+' 本が名前・長さ一致。音の内容は未照合です。':matching+' match by name and duration. Audio content is not compared.'):t('noRef'));
 if(textRefs())tr('matchSummary',locale('TXT to inspect · '+count+'   /   Time matches · '+matching+'. ','TXT 確認対象 '+count+' 本、時間一致 '+matching+' 本。')+t('labelNotice'));
 tr('sum',ja?'変更 '+c+' 本  ·  要確認 '+n+' 本  ·  対象外 '+pack.skips.length+' 本':c+' staged  ·  '+n+' to review  ·  '+pack.skips.length+' skipped');
 $('undo').disabled=!pack.before;$('redo').disabled=!pack.after;
 tr('save',t(c?'save':'saveReport')+'  ↓')
}
function sourceView(){
 const d=doc(),m=pack.match(index);
 tr('name',d.name);badge(stageName(index),$('state'));
 tr('spec',hz(d)+'  ·  '+d.channels+'ch  ·  '+(d.total/d.rate).toFixed(3)+' s  ·  '+d.total.toLocaleString('en-US')+' '+t('samples'));
 const str=d.tags.fields.slice(0,3).map(f=>cleanText(f.key).slice(0,19)+'='+cleanText(f.value).slice(0,16)).join('   ');
 tr('fields',str?str+(d.tags.fields.length>3?' …':''):'—');tr('reason',t(d.why));
 $('use').hidden=!['match','agrees','labelCheck'].includes(m.state);
 $('suggest').closest('.proposal').classList.toggle('txt',isText(m));
 tr('use',t(isText(m)?'txtPreview':'use'));
 if(isText(m)){
  tr('suggest','TXT   ·   '+m.ref.name+'    /    '+Labels.display(m.ref.range));
  tr('match',span(m.scaled)+'  ·  '+(m.state==='noFit'?t('noFit'):locale('No duration check. Listen before applying.','長さは未照合です。試聴後に適用してください。')))
 }else if(m.ref){
  tr('suggest',m.ref.kind+'   ·   '+m.ref.name+'   /   '+hz(m.ref)+' → '+hz(d));
  tr('match',m.state==='durationDiff'?t(m.state)+'   '+(m.delta*1000).toFixed(2)+' ms':t(m.state)+'   ·   '+span(m.ref.range)+'  /  '+span(m.scaled))
 }else{
  tr('suggest',t('none'));tr('match',t(d.state==='alternate'?'aliased':'manual'))
 }
 $('reset').disabled=!pack.staged[index];
 $('rescale').disabled=!Media.inspect(d.tags.fields,0xffffffff).interval
}
function setInputs(r){
 $('start').value=r[0];$('end').value=r[1];$('length').value=r[1]-r[0]
}
function preview(r,source=null){
 setInputs(r);proposal=source;Player.stop();paintInputs()
}
function paintInputs(){
 const d=doc(),r=range(),valid=Media.validate(d,r);
 dirty=!Pack.same(r,original())||!!(proposal&&!pack.current(index));
 const sec=f=>Number.isFinite(f)&&f>=0?(f/d.rate).toFixed(6)+' s':'—';
 tr('startSec',sec(r[0]));tr('endSec',sec(r[1]));tr('lengthSec',sec(r[1]-r[0]));
 $('stage').disabled=!valid||!dirty&&!!(d.state==='clean'||pack.staged[index]);
 $('revert').disabled=!dirty;
 let note=!valid?t('range'):dirty?t('editing'):pack.staged[index]?t('staged')+'   ·   '+span(r):d.interval?t('original')+'   ·   '+span(d.interval):t('invalidPreview');
 tr('rangeWarn',note);$('rangeWarn').classList.toggle('warning',!valid||dirty);
 Player.update()
}
function render(keep=false){
 updateFilter();controls();sourceView();
 if(!keep){proposal=null;setInputs(original())}
 paintInputs()
}
function localeUI(){
 document.documentElement.lang=ja?'ja':'en';tr('lang',ja?'English':'日本語');
 for(const x of document.querySelectorAll('[data-t]'))x.textContent=t(x.dataset.t);
 $('search').placeholder=t('search');$('search').setAttribute('aria-label',t('search'));$('filter').setAttribute('aria-label',t('pack'));
 $('stop').title=t('stop');if(pack)render(true)
}
function begin(set,refs,isLesson){
 Player.stop();pack=Pack.session(set);pack.setRefs(refs);index=0;training=isLesson;unsaved=false;dirty=false;
 $('search').value='';$('filter').value='all';$('overwrite').checked=false;$('tracks').scrollTop=0;
 say();render();Player.load(doc());
 if(set.skips.length)skipped()
}
function samplePack(){
 const bytes=a=>a.map(({name,b64})=>({name,bytes:Uint8Array.from(atob(b64),q=>q.charCodeAt(0))}));
 begin(Pack.load(bytes(SAMPLE[0])),Pack.references(bytes(SAMPLE[1])),true)
}
function skipped(){message(t('badFiles'),pack.skips.map(x=>x.name+'  ·  '+t(x.why)))}
function compare(){
 const used=new Set();
 const rows=el('div',null,'matrix'),top=el('div',null,'pair heading');
 for(const title of [t('pack'),t('reference'),locale('Converted range','換算した範囲'),locale('Status','状態')])top.append(el('b',title));
 rows.append(top);
 pack.docs.forEach((d,i)=>{
  const m=pack.match(i),line=el('div',null,'pair'),info=el('div'),ref=el('div'),result=el('div');
  info.append(el('strong',d.name),el('small',hz(d)+'  ·  '+(d.total/d.rate).toFixed(3)+' s'));
  if(m.ref){
   used.add(Media.stem(d.name));
   if(isText(m))ref.append(el('code',Labels.display(m.ref.range)),el('small',m.ref.name));
   else ref.append(el('code',span(m.ref.range)),el('small',m.ref.kind+'  ·  '+hz(m.ref)));
   result.append(el('code',span(m.scaled)),el('small',m.state==='durationDiff'?(m.delta*1000).toFixed(3)+' ms':hz(d)));
  }else{ref.textContent='—';result.textContent='—'}
  const status=el(m.state==='labelCheck'?'button':'span',t(m.state),'mark '+m.state);
  if(m.state==='labelCheck'){
   status.onclick=()=>{
    $('pop').close();if(!canLeave())return;
    $('search').value='';$('filter').value='labels';activated(i);$('use').click()
   }
  }
  line.append(info,ref,result,status);rows.append(line)
 });
 const missing=Array.from(pack.refs).filter(([name])=>!used.has(name)).map(([,r])=>r.name);
 message(t('review'),[textRefs()?t('labelNotice'):'',Array.from(pack.refs.values()).some(r=>r.kind!=='TXT')?'Ogg / WAV / JSON   ·   '+t('loose'):'',...(missing.length?[t('unpaired')+'   '+missing.join(', ')]:[])]);
 $('pop').classList.add('compareDialog');$('body').firstChild.after(rows)
}
function change(fn){
 if(!canLeave())return;
 Player.stop();if(fn()!==false)unsaved=true;say();render()
}
function batch(type){
 if(!canLeave())return;
 const op=pack.batch(type,$('overwrite').checked);
 if(!op.chosen.length)return;
 const matches=type==='reference';
 const desc=op.chosen.map(i=>{
  const d=pack.docs[i];return d.name+'   ·   '+(d.interval?span(d.interval):t(d.state))+'  ⇢  '+span(matches?pack.match(i).scaled:d.interval)+'  /  '+hz(d)
 });
 message(t('confirmBatch'),[t(matches?'loose':'aliased'),...desc,t('untouched')],()=>change(op.run))
}
function rateHint(){
 try{
  const old=$('old').valueAsNumber,r=Pack.fromRate(doc(),old);
  tr('rateHint',old+' Hz  →  '+doc().rate+' Hz   /   '+span(r));
  $('takeRate').disabled=false;return r
 }catch(e){$('takeRate').disabled=true;tr('rateHint',t(e.code));return null}
}
function download(name,blob){
 const a=el('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function setup(){
 $('yes').onclick=()=>{const act=activeCommit;activeCommit=null;$('pop').close();if(act)act()};
 $('no').onclick=()=>$('pop').close();
 $('help').onclick=()=>message(t('help'),['g1','g2','g3','g4',PRO?'g5':'g6','labelGuide'].map(t));
 $('lang').onclick=()=>{ja=!ja;say();localeUI()};
 $('practice').onclick=()=>replaceSet(samplePack);
 $('filter').onchange=$('search').oninput=updateFilter;
 $('badFiles').onclick=skipped;$('refList').onclick=compare;
 $('overwrite').onchange=controls;
 $('next').onclick=()=>{
  if(!canLeave())return;
  const n=pack.docs.length;
  for(let j=1;j<=n;j++){
   const k=(index+j)%n;if(!needs(k))continue;
   $('search').value='';$('filter').value='all';activated(k);
   const row=$('tracks').querySelector('.active');if(row)row.scrollIntoView({block:'nearest'});return
  }
 };
 $('original').onclick=()=>{
  const d=doc();message(d.name,[hz(d)+'  ·  '+d.total+' '+t('samples'),t(d.why),...d.tags.fields.map(v=>cleanText(v.key)+' = '+cleanText(v.value)),t('only')])
 };
 $('use').onclick=()=>{
  if(!canLeave())return;
  const m=pack.match(index);
  if(!['match','agrees','labelCheck'].includes(m.state))return;
  preview(m.scaled,{origin:'ref-'+m.ref.kind,rate:m.ref.rate})
 };
 $('stage').onclick=()=>{
  try{
   const p=proposal,r=range(),changed=pack.store(index,r,p?.origin||'manual',p?.rate||0);
   if(changed)unsaved=true;
   Player.stop();say();render()
  }catch(e){warn(e)}
 };
 $('reset').onclick=()=>change(()=>pack.store(index,null));
 $('revert').onclick=()=>{proposal=null;setInputs(original());Player.stop();paintInputs()};
 for(const k of ['start','end','length']){
  $(k).oninput=()=>{
   proposal=null;Player.stop();
   const [a,b]=range();
   if(k==='length'){$('end').value=Number.isFinite(a+$('length').valueAsNumber)?a+$('length').valueAsNumber:''}
   else $('length').value=Number.isFinite(b-a)?b-a:'';
   paintInputs()
  };
  $(k).onkeydown=e=>{if(e.key==='Enter')$('stage').click();if(e.key==='Escape')$('revert').click()}
 }
 $('batch').onclick=()=>batch('reference');$('normalize').onclick=()=>batch('normalize');
 $('rescale').onclick=()=>{if(!canLeave())return;rateHint();$('rateBox').showModal()};
 $('old').oninput=rateHint;$('cancelRate').onclick=()=>$('rateBox').close();
 $('takeRate').onclick=()=>{const r=rateHint();if(r){$('rateBox').close();preview(r,{origin:'rate',rate:$('old').valueAsNumber})}};
 for(const k of ['undo','redo'])$(k).onclick=()=>change(()=>pack[k]());
 $('save').onclick=()=>{
  if(!canLeave())return;
  try{
   download(training?'LoopWharf-practice.zip':'LoopWharf-export.zip',zip(Pack.bundle(pack,$('withLabels').checked)));
   unsaved=false;say(t('saved'))
  }catch(e){warn(e)}
 };
 $('audit').onclick=()=>{
  if(!canLeave())return;
  download('LoopWharf-audit.csv',new Blob([Pack.report(pack)],{type:'text/csv;charset=utf-8'}));say(t('savedAudit'))
 };
 window.onbeforeunload=e=>{if(unsaved||dirty){e.preventDefault();e.returnValue=''}};
 for(const name of ['dragover','drop'])window.addEventListener(name,e=>e.preventDefault())
}

