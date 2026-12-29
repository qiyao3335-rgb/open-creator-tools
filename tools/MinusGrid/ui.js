'use strict'
const $=id=>document.getElementById(id),put=(id,s)=>{$(id).textContent=s}
const el=(tag,s,cls)=>{const n=document.createElement(tag);if(s!=null)n.textContent=s;if(cls)n.className=cls;return n}
const msg=e=>t(e.id)+(e.file?'   ·   '+e.file:'')
const error=(s='')=>{$('notice').hidden=!s;put('notice',s)}
const dbfs=x=>x===0?'−∞':Grid.db(x).toFixed(2)
const time=f=>{const ms=Math.round(1000*f/session.rate);return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')}
let session,plan,report,active=0,block=0,example=true,job=null,audioCtx,player=null,playId=0
const row=()=>report.rows[active]
function stop(){
 playId++;if(player){player.onended=null;player.stop();player=null}
 for(const k of ['actual','expected','residual'])$(k).classList.remove('live')
 put('playing','')
}
function install(s,r,demo){
 stop();session=s;plan=r;report=null;example=demo;active=0;block=0;error()
 $('audio').value='no';$('boost').checked=false;$('gate').value='-72 dBFS'
 view()
}
function language(){
 document.documentElement.lang=ja?'ja':'en'
 for(const v of document.querySelectorAll('[data-t]'))v.textContent=t(v.dataset.t)
 put('lang',ja?'English':'日本語');$('notes').replaceChildren(...['g1','g2','g3','g4','g5'].map(x=>el('p',t(x))))
 error();if(session)view()
}
let shownReport,expanded=false
function coverage(){
 if(!report){shownReport=null;$('names').replaceChildren();$('pairs').replaceChildren();$('findings').replaceChildren()}
 $('batch').hidden=!report||report.rows.length===1
 $('copies').hidden=true
 if($('batch').hidden)return
 const m=report.matching,rows=report.rows
 if(shownReport!==m){shownReport=m;expanded=m.state==='swap'||m.state==='ambiguous'||m.same.length>0||m.shortages.length>0}
 $('batch').dataset.state=m.state
 $('toggleSet').setAttribute('aria-expanded',String(expanded))
 $('setBody').hidden=!expanded
 $('cycle').hidden=$('duplicate').hidden=!example
 $('copies').hidden=!Matching.eligible(report)
 put('verdict',t(m.state))
 put('coverage',m.matched+' / '+rows.length+' '+t('paired')+'    ·    '+m.count+' '+t(m.count===1?'oneSet':'sets'))
 if(!expanded)return
 const name=i=>rows[i].actual.name,names=ids=>ids.map(name).join('  /  ')
 const head=el('tr')
 head.append(el('th',t('setNames')))
 for(const r of rows)head.append(el('th',r.actual.name))
 $('pairs').replaceChildren(head)
 for(const [i,line] of m.matrix.entries()){
  const tr=el('tr')
  tr.append(el('td',name(i)))
  for(const [j,c] of line.entries()){
   const td=el('td',null,m.unique?.[i]===j?'chosen':c.inComplete?'possible':c.within?'localOnly':'')
   td.append(el('span',!c.peak?'✓':c.within?'≈':'×'),document.createTextNode(c.peak?dbfs(c.peak):'−∞'))
   td.title=name(i)+' → '+name(j)+'  /  '+dbfs(c.peak)+' dBFS  /  frame '+c.frame+'  /  ch '+c.channel
   tr.append(td)
  }
  $('pairs').append(tr)
 }
 const findings=$('findings')
 findings.replaceChildren()
 const note=(key,detail='',warn=false)=>findings.append(el('p',t(key)+(detail?'   ·   '+detail:''),warn?'warning':''))
 if(m.missing.length)note('missing',names(m.missing),true)
 if(m.unmatched.length)note('unmatched',names(m.unmatched),true)
 for(const {sources,targets} of m.shortages)note('conflict',names(targets)+' ← '+names(sources),true)
 for(const pair of m.same)note('double',pair.map(name).join('  =  '),true)
 if(!m.count)note('again')
 if(m.count>1)note('unclear')
 if(m.state==='swap'){
  note(!m.exact?'cautionPair':Matching.eligible(report)?'exactPair':'unsafe')
 }
}
function review(){
 if(job||!report||!Matching.eligible(report))return
 stop()
 $('names').replaceChildren(...report.matching.unique.map((j,i)=>{
  const n=el('div')
  n.append(el('span',report.rows[i].actual.name),el('span','→'),el('b',report.rows[j].actual.name))
  return n
 }))
 $('copyDialog').showModal()
}
function download(z,name){
 const a=el('a');a.href=URL.createObjectURL(z);a.download=name
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function saveCopies(){
 if(job||!report||!Matching.eligible(report)||!$('copyDialog').open)return
 $('copyDialog').close()
 const step=lock('checking')
 try{
  const copies=await Matching.copies(session,report,step)
  download(zip(reports(report,null,copies)),example?'MinusGrid-practice-review.zip':'MinusGrid-review.zip')
 }catch(e){if(e.id!=='cancel')error(msg(e))}
 finally{unlock()}
}
function view(){
 const s=session
 put('scope',t(example?'demo':'own'));put('fmt',s.rate+' Hz  /  '+s.ch+' ch  /  '+time(s.frames))
 put('anchor',s.base.name)
 const matrix=$('matrix'),h=el('tr')
 h.append(el('th',t('actuals')))
 for(const x of s.stems){const th=el('th');th.append(el('span',x.name));h.append(th)}
 h.append(el('th',t('status')));matrix.replaceChildren(h)
 for(const [i,x] of s.prints.entries()){
  const tr=el('tr',null,i===active?'active':''),col=el('td'),btn=el('button',x.name)
  btn.dataset.version=i;btn.setAttribute('aria-pressed',String(i===active))
  btn.onclick=()=>{if(job)return;stop();active=i;seekPeak();view()}
  col.append(btn);tr.append(col)
  for(const [j,val] of plan[i].entries()){
   const td=el('td',null,'op'),b=el('button',['−1','0','+1'][val+1],['minus','','plus'][val+1])
   b.dataset.cell=i+'-'+j;b.setAttribute('aria-label',x.name+' / '+s.stems[j].name+' / '+b.textContent)
   b.onclick=()=>{
    if(job)return
    active=i;plan[i][j]=val===0?-1:val===-1?1:0
    change();matrix.querySelector('[data-cell="'+i+'-'+j+'"]').focus({preventScroll:true})
   }
   td.append(b);tr.append(td)
  }
  const stat=el('td'),n=report?.rows[i].bad
  stat.append(el('span',!report?t('edit'):n?n+' '+t('flags'):t('within'),'pill'+(n?' warn':'')))
  tr.append(stat);matrix.append(tr)
 }
 coverage()
 $('analysis').hidden=$('output').hidden=!report;$('stale').hidden=!!report||!!job;put('foot','')
 if(report){
  const alerts=report.inputPeaks.map((x,i)=>x===0||x>1?t(x?'hot':'silent')+' · '+s.all[i].name:'').filter(Boolean)
  put('foot',alerts.join('   /   '))
  const v=row()
  if($('replace'))$('replace').hidden=example
  put('active',v.actual.name)
  put('peak',dbfs(v.peak));put('rms',dbfs(v.rms));put('over',v.bad+' / '+v.blocks.length)
  $('over').className=$('peak').className=v.bad?'hot':''
  const parts=v.route.map((n,i)=>n?(n===1?' + ':' − ')+s.stems[i].name:'').join('')
  put('equation',t('expected')+' = '+s.base.name+parts)
  $('other').hidden=!v.otherMatches.length
  put('other',t(v.bad?'localSwap':'more')+'   ·   '+v.otherMatches.map(j=>s.prints[j].name).join(', '))
  $('cursor').max=v.blocks.length-1;put('duration',time(s.frames))
  $('prev').disabled=$('next').disabled=!v.ranges.length
  put('about',t('about'));extra();readout()
 }
}
function extra(){
 if(!report)return
 const mode=$('audio').value,v=row()
 const peak=mode==='residual'?v.peak:v.expectedPeak
 put('extra',mode==='no'?'':v.actual.name+'   /   '+dbfs(peak)+' dBFS'+(peak>1?'   ·   '+t('high'):''))
}
function change(){stop();report=null;error();view()}
function seekPeak(){block=report?Math.floor(row().frame/report.blockFrames):0}
function readout(){
 if(!report)return
 const r=row(),b=r.blocks[block],h=b.hints
 $('cursor').value=block
 put('clock',time(b.start)+' — '+time(b.end)+'  /  '+dbfs(b.peak)+' dBFS')
 const scale=x=>(x>0?'+':'')+Number(x.toPrecision(4))+'× '
 put('candidate',!b.over?t('low'):!h.length?t('none'):h.length>1?t('ambig')+' · '+h.map(x=>report.stems[x.stem].name).join(', '):scale(h[0].gain)+report.stems[h[0].stem].name)
 put('detail',(h.length===1?(h[0].share*100).toFixed(1)+'% '+t('single')+'   /   ':'')+'frame '+b.frame+'   /   ch '+b.channel)
 draw()
}
function draw(){
 if(!report)return
 const c=$('wave'),w=c.clientWidth,h=c.clientHeight,k=Math.min(window.devicePixelRatio||1,2)
 if(!w||!h)return
 c.width=w*k;c.height=h*k
 const ctx=c.getContext('2d');ctx.scale(k,k)
 const r=row(),n=r.blocks.length,sz=report.blockFrames
 const y=d=>h-12-Math.min(1,Math.max(0,(d+108)/114))*(h-21)
 ctx.font='10px Consolas'
 for(const d of [-96,-72,-48,-24,0]){
  ctx.fillStyle='#243c39';ctx.fillRect(0,y(d),w,1)
 }
 const x=i=>w*(i*sz/session.frames),width=w*sz/session.frames
 for(const v of r.ranges){ctx.fillStyle='#ff986414';ctx.fillRect(w*v.start/session.frames,0,w*(v.end-v.start)/session.frames,h)}
 const gap=width>=7?Math.min(3,width*.15):0
 const thin=width<1,bins=thin?new Array(w):r.blocks
 if(thin)for(let i=0;i<n;i++){
  const px=Math.floor(x(i))
  if(!bins[px]||bins[px].peak<r.blocks[i].peak)bins[px]=r.blocks[i]
 }
 for(let i=0;i<bins.length;i++){
  const b=bins[i];if(!b)continue
  const height=Math.max(2,h-10-y(Grid.db(b.peak)??-108))
  ctx.fillStyle=b.over?'#ffa47d':'#5ca78f'
  ctx.fillRect(thin?i:x(i)+gap/2,h-9-height,Math.max(1,w*(b.end-b.start)/session.frames-gap),height)
 }
 const threshold=y(report.thresholdDbfs)
 ctx.fillStyle='#aac0b9';for(let x=0;x<w;x+=8)ctx.fillRect(x,threshold,5,1)
 ctx.fillStyle='#0b2320e8';ctx.fillRect(2,threshold-15,62,14)
 ctx.fillStyle='#d4e8e0';ctx.fillText(report.thresholdDbfs+' dBFS',7,threshold-4)
 const cx=Math.min(w-1,x(block)+w*(r.blocks[block].end-r.blocks[block].start)/session.frames/2)
 ctx.fillStyle='#cefe6a';ctx.fillRect(cx-1,2,2,h-4)
 ctx.beginPath();ctx.moveTo(cx-6,0);ctx.lineTo(cx,9);ctx.lineTo(cx+6,0);ctx.fill()
}
function jump(dir){
 if(!report)return
 const spans=row().ranges
 if(!spans.length)return
 stop()
 const b=row().blocks[block]
 const v=dir===1?spans.find(x=>x.start>=b.end)||spans[0]:spans.findLast(x=>x.end<=b.start)||spans.at(-1)
 block=v.loudest;readout()
}
function lock(id){
 stop();error();const token={cancelled:false};job=token
 $('running').hidden=false;put('activity',t(id));$('progress').value=0;$('stale').hidden=true
 for(const x of document.querySelectorAll('header button,main button,main select,main input'))if(x.id!=='cancel')x.disabled=true
 return (n,total)=>{AudioIO.check(!token.cancelled,'cancel');$('progress').value=n/total}
}
function unlock(){
 job=null;$('running').hidden=true
 for(const x of document.querySelectorAll('header button,main button,main select,main input'))x.disabled=false
 view()
}
async function scan(){
 if(job||!session)return
 report=null;view()
 const progress=lock('progress')
 try{
  report=await Grid.compare(session,plan,parseInt($('gate').value,10),progress)
  const i=report.rows.findIndex(x=>x.bad)
  if(i>=0)active=i
  seekPeak()
 }catch(e){if(e.id!=='cancel')error(msg(e))}
 finally{unlock()}
}
async function loadSample(kind){
 if(job)return
 const {files:[ref,...others],recipe}=practice(kind)
 install(await AudioIO.open(ref,others.slice(0,3),others.slice(3)),recipe,true)
 await scan()
}
async function save(){
 if(!report||job)return
 const mode=$('audio').value,v=row(),step=lock('writing')
 try{
  const out=mode==='no'?null:{mode,row:v,bytes:await Grid.render(session,v,mode,step)}
  download(zip(reports(report,out)),example?'MinusGrid-example.zip':'MinusGrid-audit.zip')
 }catch(e){if(e.id!=='cancel')error(msg(e))}
 finally{unlock()}
}
async function listen(mode){
 if(job||!report)return
 stop();error()
 const id=playId,s=session,r=row(),mid=r.blocks[block].frame,n=Math.min(s.frames,s.rate*3)
 const a=Math.max(0,Math.min(s.frames-n,mid-Math.floor(n/2)))
 try{
  audioCtx??=new AudioContext()
  await audioCtx.resume()
  const bytes=await Grid.samples(s,r,a,a+n,mode)
  if(id!==playId)return
  const buf=audioCtx.createBuffer(s.ch,n,s.rate)
  let peak=0;for(const v of bytes)peak=Math.max(peak,Math.abs(v))
  if(mode!=='residual')peak=Math.max(r.expectedPeak,r.actualPeak)
  const gain=Math.min(mode==='residual'&&$('boost').checked?10**(24/20):1,peak ? .2/peak : 1)
  const fade=Math.max(1,Math.min(n/4,s.rate*.008))
  for(let c=0;c<s.ch;c++){
   const x=buf.getChannelData(c)
   for(let i=0;i<n;i++)x[i]=bytes[i*s.ch+c]*gain*Math.min(1,a===0?1:i/fade,a+n===s.frames?1:(n-i-1)/fade)
  }
  player=audioCtx.createBufferSource();player.buffer=buf;player.connect(audioCtx.destination)
  player.onended=()=>{if(id===playId){player=null;stop()}}
  $(mode).classList.add('live');put('playing','  '+Grid.db(gain).toFixed(1)+' dB')
  player.start()
 }catch(e){if(id===playId){stop();error(t('play'))}}
}
function setup(){
 $('lang').onclick=()=>{stop();ja=!ja;language()}
 $('help').onclick=()=>{stop();$('guide').showModal()}
 $('close').onclick=()=>$('guide').close()
 $('toggleSet').onclick=()=>{if(!job){expanded=!expanded;coverage()}}
 $('copies').onclick=review;$('confirmCopies').onclick=saveCopies;$('back').onclick=()=>$('copyDialog').close()
 $('cycle').onclick=()=>loadSample('cycle');$('duplicate').onclick=()=>loadSample('duplicate')
 $('example').onclick=()=>loadSample();$('scan').onclick=scan;$('export').onclick=save
 $('gate').onchange=change;$('audio').onchange=extra
 $('cancel').onclick=()=>{if(job)job.cancelled=true}
 $('cursor').oninput=()=>{stop();block=Number($('cursor').value);readout()}
 $('prev').onclick=()=>jump(-1);$('next').onclick=()=>jump(1)
 $('loudest').onclick=()=>{stop();seekPeak();readout()}
 for(const mode of ['actual','expected','residual'])$(mode).onclick=()=>listen(mode)
 $('stop').onclick=stop;$('boost').onchange=stop
 window.addEventListener('resize',draw)
 for(const k of ['dragover','drop'])window.addEventListener(k,e=>e.preventDefault())
 language();loadSample()
}
