const $=x=>document.getElementById(x),put=(k,v)=>$(k).textContent=v
function node(tag,text='',cls=''){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
let m,index=1,point=0,preview=null,token=0,playing=null,ctx=null,busy=false,dirty=false
const current=()=>m.rows[index],stateText=k=>t(k==='use'?'used':k==='keep'?'kept':k)
const ms=n=>(n>0?'+':'')+n.toFixed(2)+' ms'
const err=e=>t(Object.hasOwn(msg,e.message)?e.message:'unknown')
const draft=()=>({remove:$('remove').value,add:$('add').value,prefix:$('prefix').value})
function notify(i,n,mode='running'){put('working',t(mode)+'   '+i+' / '+n);$('working').hidden=false}
function stop(){
 if(playing){try{playing.stop()}catch{}playing=null}
 for(const k of ['aListen','bListen'])$(k).classList.remove('set')
}
async function task(fn){
 if(busy)return
 stop();busy=true;$('app').inert=true
 try{await fn()}catch(e){await dialog(t('warning'),err(e))}
 finally{$('working').hidden=true;$('app').inert=false;busy=false}
}
const on=(k,fn)=>$(k).onclick=()=>task(fn)
function dialog(title,body,question=false){
 stop();$('working').hidden=true;put('head',title);put('body',body)
 const d=$('message'),a=$('answers');a.replaceChildren()
 return new Promise(resolve=>{
  for(const [key,v] of (question?[['cancel',false],['yes',true]]:[['ok',false]])){
   const b=node('button',t(key),key==='cancel'?'':'primary')
   b.onclick=()=>d.close(v?'yes':'no');a.append(b)
  }
  d.returnValue='no';d.onclose=()=>resolve(d.returnValue==='yes');d.showModal()
 })
}
const ask=(heading,body)=>dialog(t(heading),body,true)
const proceed=()=>!dirty||ask('resetTitle',t('resetText'))
function download(blob,name){
 const a=node('a'),url=URL.createObjectURL(blob)
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function options(sel,items,val){
 sel.replaceChildren(...items.map(([k,label])=>{const o=node('option',label);o.value=k;return o}))
 sel.value=val;sel.title=sel.selectedOptions[0]?.textContent||''
}
function locale(){
 document.documentElement.lang=jp?'ja':'en';put('lang',jp?'English':'日本語')
 document.querySelectorAll('[data-t]').forEach(x=>x.textContent=t(x.dataset.t))
 $('find').placeholder=t('find')
 options($('filter'),['all','openRows','risk','use','keep'].map(k=>[k,stateText(k)]),$('filter').value||'all')
}
function context(r){
 const k=usable(m,r)
 return ['missing','taken','pending'].includes(k)?k:r.test?.reason||'missing'
}
function refreshList(scroll=false){
 const query=fold($('find').value),f=$('filter').value,div=$('sources'),offset=div.scrollTop;div.replaceChildren()
 for(const [i,r] of m.rows.entries()){
  const k=usable(m,r)
  if(f!=='all'&&(f==='openRows'?!!r.choice:f==='risk'?['use','keep','ready'].includes(k):k!==f))continue
  if(query&&![r.r.path,r.expected,m.rev[r.b]?.rel||'',...r.r.uses.map(u=>u.track.name)].some(v=>fold(v).includes(query)))continue
  const b=node('button','','source'+(index===i?' sel':'')),top=node('div','','line')
  b.dataset.row=i;b.title=r.r.path;b.setAttribute('aria-pressed',String(index===i))
  top.append(node('strong',r.r.base),node('span',stateText(k),'badge '+k))
  const detail=r.r.uses.length+'×   ·   '+(k==='hold'?t(context(r)):(m.rev[r.b]?.rel||r.expected||t('missing')))
  b.append(top,node('small',detail))
  b.onclick=()=>{stop();index=i;point=0;refresh()}
  div.append(b)
 }
 if(!div.children.length)div.append(node('p',t('none')))
 div.scrollTop=offset
 if(scroll){
  const el=div.querySelector('.sel')
  if(el){const y=el.getBoundingClientRect().top-div.getBoundingClientRect().top
   if(y<0||y+el.offsetHeight>div.clientHeight)div.scrollTop+=y+(el.offsetHeight-div.clientHeight)/2}
 }
}
function specs(w){return w?(w.rate/1000)+'k · '+w.channels+'ch · '+w.bits+'b · '+w.seconds.toFixed(3)+'s':'—'}
function showDetail(){
 const r=current(),k=usable(m,r),z=r.test,reason=context(r),u=r.r.uses
 put('loc','02  /  '+ordinal(index)+'    '+r.r.path)
 put('lines',t('show')+'  ×'+u.length)
 for(const [id,files,at] of [['raw',m.raw,r.a],['rev',m.rev,r.b]]){
  options($(id),[[-1,t('choose')],...files.map((v,i)=>[i,v.rel])],at)
  $(id).disabled=m.demo&&id==='raw'
 }
 put('specA',specs(z?.a));put('specB',specs(z?.b))
 const probes=$('probes');probes.replaceChildren()
 const points=z?.points||[]
 if(!points[point])point=0
 points.forEach((p,j)=>{
  const bad=p.links.find(x=>tier(x)!=='aligned'||x.opposite)
  const label=bad?.opposite?'L ↔ R':bad&&!bad.valid?'?':bad?.lag?(bad.lag>0?'+':'')+bad.lag:bad?.pol<0?'− POL':'0 smp'
  const btn=node('button','','probe'+(bad?' bad':'')+(point===j?' on':''))
  btn.append(node('span',(p.line?'◆ ':'')+((p.at+p.n/2)/z.a.rate).toFixed(2)+'s'),document.createTextNode(label))
  btn.onclick=()=>{stop();point=j;showDetail()}
  btn.title=(p.line?'FILE L'+p.line+' · ':'')+p.links.map((x,j)=>(j?'R':'L')+' '+x.lag+' smp / '+x.score.toFixed(4)).join(' · ')
  probes.append(btn)
 })
 probes.hidden=!points.length
 put('aListen','▶  A');put('bListen','▶  B')
 put('result',t(reason)+(reason==='shift'?'   '+ms(1000*z.lag/z.a.rate):''))
 put('metric',reason==='duration'?String(z.b.count-z.a.count)+' '+t('frames'):reason==='timecode'?z.a.stamp+' → '+z.b.stamp:points.length?points[point].links.map((x,i)=>(i?'R ':'L ')+x.lag+' smp  ·  '+x.score.toFixed(3)).join('    '):'')
 document.querySelector('.verdict').classList.toggle('warn',reason!=='aligned'||k==='review')
 let note=k==='taken'?'d_taken':reason==='missing'?'d_missing':z?.hard?(reason==='shift'?'d_shift':'d_block'):reason==='aligned'?'d_aligned':'d_weak'
 put('explain',t(note)+(k==='review'&&(shared(m.rows,r)||r.manual)?' '+t(shared(m.rows,r)?'d_collision':'d_manual'):''))
 $('reset').disabled=!r.choice;$('keep').disabled=k==='keep';$('use').disabled=!['ready','review'].includes(k)
 for(const id of ['keep','use'])$(id).classList.toggle('set',r.choice===id)
 previewAudio(z,points[point])
}
function refresh(scroll=false){
 const c=counts(m)
 put('title',m.demo?t('practiceName'):m.name)
 put('counts',m.rows.length+' '+t('sources')+'    /    '+m.doc.calls.length+' '+t('refs')+'    /    '+m.doc.extras.length+' '+t('other'))
 put('total',c.use+' '+t('used')+'   ·   '+c.keep+' '+t('kept')+'   ·   '+c.open+' '+t('openRows')+'   /   '+(c.size/1048576).toFixed(1)+' MiB')
 put('takeBest',t('apply')+'  '+c.ready)
 $('used').style.width=100*c.use/m.rows.length+'%';$('kept').style.width=100*c.keep/m.rows.length+'%'
 $('takeBest').disabled=!c.ready;$('leave').disabled=!c.open
 put('helptext',t(m.demo?'demoTip':'realTip'))
 refreshList(scroll);showDetail();editedRule()
}
function editedRule(){
 const pending=Object.keys(m.rule).some(key=>m.rule[key]!==$(key).value)
 $('unsaved').hidden=!pending
 for(const x of ['detail','sources','takeBest','leave','report','export','next'])$(x).inert=pending
 $('export').disabled=pending;$('report').disabled=pending
}
function adopt(next){
 m=next;index=m.demo?1:0;point=0;dirty=false;stop()
 for(const key of Object.keys(m.rule))$(key).value=m.rule[key]
 $('find').value='';$('filter').value='all';$('sources').scrollTop=0
 refresh(true)
}
function graph(){
 const canvas=$('wave'),w=canvas.width=2*Math.max(40,canvas.clientWidth),h=canvas.height=2*canvas.clientHeight,d=canvas.getContext('2d')
 d.scale(2,2);const W=w/2,H=h/2
 d.fillStyle='#223039'
 for(let i=0;i<W;i+=28)d.fillRect(i,0,.65,H)
 if(!preview)return
 const p=preview,q=p.channels,n=p.old.length/q,l=31,width=W-l-9
 let max=.001;for(const a of [p.old,p.rev])for(const x of a)max=Math.max(max,Math.abs(x))
 const clip=bound((p.focus.at-p.start)/n,0,1)
 d.fillStyle='#81a9cf21';d.fillRect(l+clip*width,0,p.focus.n*width/n,H)
 let j=0
 for(const a of [p.old,p.rev]){
  const y=H*(.25+j*.5)
  d.fillStyle='#405157';d.fillRect(l,y,width,1)
  d.fillStyle=j?'#a7f398':'#afb8ff';d.font='bold 13px Consolas';d.fillText(j?'B':'A',10,y+4)
  for(let x=0;x<width;x++){
   let lo=0,hi=0
   for(let i=Math.floor(n*x/width)*q;i<Math.floor(n*(x+1)/width)*q;i++){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i])}
   d.fillRect(l+x,y-hi*.21*H/max,1,1+(hi-lo)*.21*H/max)
  }
  j++
 }
 d.fillStyle='#b9d0d9';d.fillRect(l+clip*width,0,1,H)
}
async function previewAudio(z,p){
 const id=++token;preview=null
 for(const k of ['aListen','bListen','stop'])$(k).disabled=true
 $('nograph').hidden=!!p;put('nograph',p?'':t(context(current())));put('playAt','');graph()
 if(!p)return
 try{
  const data=await listenBlock(z,p)
  if(id!==token)return
  preview={...data,focus:p};graph()
  put('playAt',(p.line?'◆ FILE L'+p.line+'    ':'')+(data.start/data.rate).toFixed(2)+' – '+((data.start+data.old.length/data.channels)/data.rate).toFixed(2)+' s')
  for(const k of ['aListen','bListen','stop'])$(k).disabled=false
 }catch{if(id===token)put('playAt',t('samples'))}
}
async function play(side){
 stop();const data=preview;if(!data)return
 ctx??=new AudioContext();await ctx.resume()
 if(preview!==data)return
 const x=data[side],q=data.channels,b=ctx.createBuffer(q,x.length/q,data.rate)
 for(let j=0;j<q;j++){const y=b.getChannelData(j);for(let i=0;i<y.length;i++)y[i]=bound(x[i*q+j]*.42,-.8,.8)}
 const src=ctx.createBufferSource();src.buffer=b;src.connect(ctx.destination);playing=src
 $(side==='old'?'aListen':'bListen').classList.add('set')
 src.onended=()=>{if(src===playing)stop()};src.start()
}
$('stop').onclick=stop;on('aListen',()=>play('old'));on('bListen',()=>play('rev'))
new ResizeObserver(graph).observe($('wave'))
for(const key of ['remove','prefix','add'])$(key).oninput=()=>{stop();editedRule()}
$('find').oninput=()=>refreshList();$('filter').onchange=()=>refreshList()
$('lang').onclick=()=>{stop();jp=!jp;locale();refresh()}
on('demo',async()=>{if(await proceed()){const n=exercise();await scan(n,notify);adopt(n)}})
on('rerun',async()=>{
 const n=model(m.doc,m.raw,m.rev,draft(),m.demo);n.name=m.name
 if(await proceed()){await scan(n,notify);adopt(n)}
})
on('help',()=>dialog(t('guide'),t('help')+(!PRO?'\n\n'+t('demoOnly'):'')))
on('lines',()=>{
 const r=current()
 return dialog(r.r.base,r.r.path+'\nA   '+(m.raw[r.a]?.rel||'—')+'\nB   '+(m.rev[r.b]?.rel||'—')+'\n\n'+
 r.r.uses.map(v=>'L'+v.line+'   T'+v.track.id+'   '+v.track.name+'   /   Item '+v.item+'   Take '+v.take+(v.section?'   SECTION':'')+(v.pos===null?'':'   @ '+v.pos+' s')).join('\n'))
})
on('next',async()=>{
 for(let j=1;j<=m.rows.length;j++){
  const i=(index+j)%m.rows.length
  if(!m.rows[i].choice){index=i;point=0;$('filter').value='all';$('find').value='';refresh(true);return}
 }
 await dialog(t('map'),t('complete'))
})
for(const [id,key] of [['raw','a'],['rev','b']])$(id).onchange=()=>task(async()=>{
 const r=current();changeFile(r,key,Number($(id).value));dirty=true;point=0
 await evaluateRow(m,r);refresh()
})
for(const mode of ['keep','reset','use'])on(mode,async()=>{
 const r=current()
 if(mode==='use'&&usable(m,r)==='review'&&!await ask('confirm',t('confirmReview')+'\n\n'+r.r.path+'\nA   '+m.raw[r.a].rel+'\nB   '+m.rev[r.b].rel))return
 chooseRow(m.rows,r,mode==='reset'?'':mode);dirty=true;refresh()
})
for(const id of ['takeBest','leave'])on(id,async()=>{
 const take=id==='takeBest',batch=m.rows.filter(r=>take?usable(m,r)==='ready':!r.choice)
 if(!batch.length||!await ask('confirm',t(take?'confirmAll':'confirmKeep')+'\n\n'+batch.map(r=>r.r.path+' → '+(take?m.rev[r.b].rel:t('keep'))).join('\n')))return
 for(const r of batch)chooseRow(m.rows,r,take?'use':'keep')
 dirty=true;refresh()
})
for(const id of ['export','report'])on(id,async()=>{
 const full=id==='export',c=counts(m)
 if(full&&(c.open||!c.use||c.size>bytesSize))return dialog(t('warning'),t(c.size>bytesSize?'tooBig':'blocked'))
 const label=full?t(m.demo?'demoSave':'saveText')+'\n\n'+c.changed+' / '+m.doc.calls.length+' '+t('refs')+'\n'+m.rows.filter(r=>r.choice==='use').map(r=>r.r.path+' → '+m.rev[r.b].rel).join('\n'):t('reportText')
 if(!await ask('confirm',label))return
 const out=await deliver(m,full,(i,n)=>notify(i,n,'packing'))
 download(out.blob,'StemSail-'+(full?'Copy-':'Report-')+out.root.slice(3)+'.zip')
})
window.addEventListener('beforeunload',e=>{if(PRO&&dirty&&!m?.demo){e.preventDefault();e.returnValue=true}})
locale()
task(async()=>{const n=exercise();await scan(n,notify);adopt(n)})
