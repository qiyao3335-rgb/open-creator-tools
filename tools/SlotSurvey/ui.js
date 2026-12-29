const $=k=>document.getElementById(k)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const join=arr=>arr.join('')
let data=null,demo=true,pins=0,chosen=0,selected=0,focusSlot=-1,nextPractice=false,done=new Set(),fix=new Set()
function options(id,values){
 const was=$(id).value
 $(id).innerHTML=join(values.map(([v,n])=>`<option value="${v}">${esc(n)}</option>`))
 if(values.some(v=>String(v[0])===was))$(id).value=was
}
function load(input,practice){
 data=input;demo=practice;$('list').scrollTop=0;$('list').scrollLeft=0;selected=0;pins=0;done.clear();fix.clear()
 if($('session')){$('session').hidden=practice;$('response').textContent=''}
 if(practice&&$('inputs')){for(const id of ['before','after','saves'])$(id).value='';$('staging').textContent=''}
 data.rows.forEach((r,i)=>r.index=i)
 $('filter').value='all';$('slot').value='all';$('message').textContent=''
 recompute()
}
function recompute(){
 focusSlot=-1
 chosen=Engine.cover(data.names.length,data.rows,pins)
 draw()
}
function describe(r,full=false){
 let s=t('K'+r.k)
 if(r.k==='Self')return s+' M'+r.id+' · E'+r.extra
 if(r.k!=='Game')s+=' #'+r.id
 if(r.k==='Position'||r.k==='Walk')s+=' ('+r.extra+')'
 if(full&&actor(r))s+=' · '+t('KActors')+' #'+actor(r)
 return s
}
function badge(r){return `<span class="flag f${r.level}">${t('R'+r.reason)}</span>`}
function draw(){
 document.documentElement.lang=language?'ja':'en'
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t))
 $('guideText').innerHTML=['A','B','C'].map((s,i)=>'<h3>'+t('help'+s)+'</h3><p>'+t('h'+(i+1))+'</p>').join('')+'<p>'+t('scope')+'</p>'
 $('lang').textContent=language?'English':'日本語'
 $('source').textContent=t(demo?(data.bridge?'bridgeTitle':'practice'):'mine')
 const n=data.names.length,idx=data.names.map((_,i)=>i)
 $('answer').innerHTML=`<b>${pos(chosen).length}</b><span> / ${n} ${t('slots')}</span>`
 $('picked').textContent=pos(chosen).map(alias).join(' + ')||'—'
 $('cards').innerHTML=join(idx.map(i=>{
  const mask=1<<i,sub=data.rows.filter(r=>r.mask&mask),priority=sub.filter(r=>r.level===2).length,rest=sub.length-priority
  return `<button class="card ${chosen&mask?'chosen':''}" data-pin="${i}" aria-pressed="${!!(pins&mask)}" title="${esc(data.names[i])}"><div><b>${alias(i)}</b><span>${pins&mask?'◆':chosen&mask?'✓':'＋'}</span></div><small>${esc(data.names[i])}</small><div class="gauge"><i style="flex:${priority}"></i><i style="flex:${rest}"></i><i style="flex:${Math.max(0,data.rows.length-sub.length)}"></i></div><div class="cap">${sub.length} / ${data.rows.length}<em>${t(pins&mask?'unpin':'pin')}</em></div></button>`
 }))
 options('filter',['all','urgent','review','fix','unsolved'].map(k=>[k,t(k)]))
 options('slot',[['all',t('any')],...idx.map(i=>[i,alias(i)])])
 renderSummary()
 $('plan').disabled=!chosen
 $('matrix').disabled=!data.rows.length
 drawRows()
}
function drawRows(){
 const f=$('filter').value,s=$('slot').value
 const problems=marks(fix),assigned=r=>done.has(doneKey(r,chosen))
 const trouble=r=>problems.get(r.index)||0
 renderRetests()
 const open=r=>!!trouble(r)||!assigned(r)
 const matches=r=>f==='all'||(f==='fix'?(s==='all'?trouble(r):trouble(r)&(1<<Number(s))):f==='unsolved'?open(r):r.level===(f==='urgent'?2:1))
 const rows=data.rows.filter(r=>matches(r)&&(s==='all'||r.mask&(1<<Number(s))))
 if(!rows.some(r=>r.index===selected)){selected=rows[0]?.index??-1;focusSlot=-1}
 const n=data.names.length,idx=data.names.map((_,i)=>i),list=$('list')
 $('numbers').textContent=rows.length+' / '+data.rows.length
 $('counts').textContent=data.total+' '+t('refs')+'  ·  '+data.rows.filter(r=>!open(r)).length+' '+t('check')+' · '+fix.size+' '+t('fix')
 $('counts').classList.toggle('pending',fix.size>0)
 if(!rows.length){list.innerHTML='<p class="empty">'+t(data.rows.length?'missing':'clear')+'</p>';$('detail').innerHTML='<p>'+t('scope')+'</p>';return}
 const y=list.scrollTop,x=list.scrollLeft
 const start=Math.floor(rows.findIndex(r=>r.index===selected)/120)*120
 const grid=`grid-template-columns:minmax(160px,1fr) 126px repeat(${n},37px);min-width:${310+37*n}px`
 const header=`<div class="row th" style="${grid}"><b>ID</b><b>${t('find')}</b>${join(idx.map(i=>'<span class="'+(chosen>>i&1?'yes':'')+'">'+alias(i)+'</span>'))}</div>`
 list.innerHTML=header+join(rows.slice(start,start+120).map(r=>{
  const j=assignment(r,chosen)
  return `<button class="row item ${r.index===selected?'active':''}" style="${grid}" aria-pressed="${r.index===selected}" data-row="${r.index}"><div><b>${trouble(r)?'⚑ ':assigned(r)?'✓ ':''}${describe(r)}</b><small>${esc(r.before||t('V'+r.via))}${actor(r)?' · '+t('KActors')+' #'+actor(r):''}</small></div><div>${badge(r)}</div>${join(idx.map(i=>'<span class="dot '+(trouble(r)&(1<<i)?'needs ':done.has(markID(r,i))?'passed ':'')+(j===i?'target':r.mask>>i&1?'hit':'')+'" aria-label="'+alias(i)+'">'+(trouble(r)&(1<<i)?'⚑':j===i?'◆':done.has(markID(r,i))?'✓':r.mask>>i&1?'●':'·')+'</span>'))}</button>`
 }))
 if(rows.length>120)list.innerHTML+=`<div class="paging"><button data-page="${rows[start-120]?.index??''}" ${start?'':'disabled'}>←</button> ${start+1}–${Math.min(rows.length,start+120)} / ${rows.length} <button data-page="${rows[start+120]?.index??''}" ${start+120<rows.length?'':'disabled'}>→</button></div>`
 list.scrollTop=y;list.scrollLeft=x
 const r=data.rows[selected],j=assignment(r,chosen)
 const inspecting=s!=='all'?Number(s):focusSlot>=0&&r.mask>>focusSlot&1?focusSlot:f==='fix'&&trouble(r)?pos(trouble(r))[0]:j
 const key=markID(r,inspecting),checked=done.has(key),failed=fix.has(key)
 const cells=pos(r.mask).map(i=>{
  const flag=fix.has(markID(r,i)),ok=done.has(markID(r,i)),assigned=i===j
  return '<button data-test="'+i+'" class="'+(flag?'flagged':ok?'marked':'')+'" aria-pressed="'+(i===inspecting)+'">'+(assigned?'◆ ':'')+alias(i)+(flag?' ⚑':ok?' ✓':'')+'</button>'
 }).join('')
 const problem=trouble(r)?'<div class="warning">'+t('fix')+' · '+pos(trouble(r)).map(alias).join(' / ')+'</div>':''
 const oldName=r.reason==='origin'?t('unknown'):r.before||t('blankName')
 const newName=r.reason==='gone'?t('notFound'):r.after||t('blankName')
 const names=!['Game','Position','Walk'].includes(r.k)?`<div class="names"><div><small>${t('before')}</small><b>${esc(oldName)}</b></div><span>→</span><div><small>${t('after')}</small><b>${esc(newName)}</b></div></div>`:''
 $('detail').innerHTML=`<h2>${describe(r,true)}</h2><p>${badge(r)}  <span class="muted">${t('V'+r.via)} · ${issue(r)}</span></p>${names}${r.jump?'<p class="tip">'+t('hint')+' #'+r.jump+'</p>':''}<h3>${t('linked')}</h3><div class="chips">${cells}</div><p class="muted detailnote">◆ ${t('assigned')} ${alias(j)} · ${t('pickTest')}</p>${problem}${r.walk?walkDetail(r.walk):''}<h3>${t('task')}</h3><p>${t(taskKey(r))}</p><button id="mark" class="${checked?'marked':'ink'}" aria-pressed="${checked}">${checked?'✓ '+t('yes'):t('mark')} ${alias(inspecting)}</button><button id="fix" class="${failed?'flagged':''}" aria-pressed="${failed}">${failed?t('undo'):t('fix')} · ${alias(inspecting)}</button>`
 $('detail').querySelectorAll('[data-test]').forEach(el=>el.onclick=()=>{
  const i=Number(el.dataset.test)
  if(s!=='all'&&i!==Number(s))$('slot').value='all'
  focusSlot=i
  drawRows()
 })
 if(r.walk)$('showMap').onclick=()=>openWalk(inspecting)
 $('mark').onclick=()=>{fix.delete(key);if(done.has(key))done.delete(key);else done.add(key);if(f==='fix')focusSlot=-1;drawRows()}
 $('fix').onclick=()=>{done.delete(key);if(fix.has(key))fix.delete(key);else fix.add(key);if(f==='fix')focusSlot=-1;drawRows()}
}
function save(plan){
 saveCSV(csv(data,chosen,pins,done,plan,fix),plan?'Plan':'Matrix')
}
function renderRetests(){
 const panel=$('retests')
 panel.hidden=fix.size===0
 if(!fix.size){panel.textContent='';return}
 panel.innerHTML='<div><b>⚑　'+fix.size+' '+t('fix')+'</b><span>'+t('eachFix')+'</span></div><button id="nextFlag">'+t('nextFlag')+' →</button><button id="fixList">'+t('fixList')+'</button>'
 $('fixList').onclick=()=>saveCSV(retestCSV(data,chosen,fix),'Retests')
 $('nextFlag').onclick=()=>{
  const current=selected<0?null:markID(data.rows[selected],focusSlot<0?assignment(data.rows[selected],chosen):focusSlot)
  const entries=[...fix]
  const target=entries[$('filter').value==='fix'?(entries.indexOf(current)+1)%entries.length:0]
  const [i,j]=target.split('-').map(Number)
  $('filter').value='fix';$('slot').value='all';selected=i;focusSlot=j
  drawRows()
  const el=$('list').querySelector('[data-row="'+i+'"]')
  el.scrollIntoView({block:'nearest'});el.focus({preventScroll:true})
 }
}
function practiceChoice(bridge=false){
 nextPractice=bridge
 if(!demo||pins||done.size||fix.size){
  $('resetTitle').textContent=t(bridge?'tryBridge':'reset')
  $('yes').textContent=t(bridge?'tryBridge':'reset')
  $('confirm').showModal()
 }else load(bridge?bridgeData():demoData(),true)
}
function boot(){
 $('cards').onclick=e=>{const b=e.target.closest('[data-pin]');if(b){pins^=1<<Number(b.dataset.pin);recompute()}}
 $('list').onclick=e=>{const b=e.target.closest('[data-row],[data-page]');if(b){focusSlot=-1;selected=Number(b.dataset.row??b.dataset.page);drawRows();if(b.hasAttribute('data-page'))$('list').scrollTop=0}}
 $('lang').onclick=()=>{language=1-language;$('message').textContent='';if($('response'))$('response').textContent='';draw()}
 $('filter').onchange=$('slot').onchange=()=>{focusSlot=-1;$('list').scrollTop=0;drawRows()}
 $('plan').onclick=()=>save(true);$('matrix').onclick=()=>save(false)
 $('reset').onclick=()=>practiceChoice(false)
 $('yes').onclick=()=>{$('confirm').close();load(nextPractice?bridgeData():demoData(),true)}
 $('help').onclick=()=>$('guide').showModal()
 load(demoData(),true)
}
