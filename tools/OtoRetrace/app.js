const $=id=>document.getElementById(id)
let lang=navigator.language.startsWith('ja')?1:0,model=null,session='trim',active=0,page=0,zoom=false,preview=0,ctx,voice,playing,rev=0
const t=k=>dictionary[k]?.[lang]||k
const put=(id,s)=>$(id).textContent=s
function elem(n,s,cls=''){const el=document.createElement(n);el.className=cls;el.textContent=s;return el}
function options(id,names,v){
  $(id).replaceChildren(...names.map(k=>new Option(t(k),k)))
  $(id).value=v
}
function notice(s=''){$('notice').hidden=!s;put('notice',s)}
function error(e){notice(t(e.code==='encoding'?'codec':e.code||'io')+(e.at?'  ·  #'+e.at:''))}
function translate(){
  document.documentElement.lang=lang?'ja':'en'
  document.querySelectorAll('[data-t]').forEach(x=>x.textContent=t(x.dataset.t))
  put('lang',lang?'English':'日本語')
  for(const id of ['query','filter'])$(id).setAttribute('aria-label',t(id))
  $('query').placeholder=t('query')
  $('manual').replaceChildren(...['g1','g2','g3','g4','orderGuide','g5'].map(k=>elem('p',t(k))))
  options('lesson',['trim','repeat','broken',...(session==='custom'?['custom']:[])],session)
  options('filter',['all','moved','hold','same','picked'],$('filter').value||'all')
}
function stop(){
  if(voice){voice.onended=null;voice.stop();voice=null}
  if(playing)playing.classList.remove('playing')
  playing=null
}
function clear(){
  rev++;stop();model=null;notice()
  $('workspace').hidden=true;$('save').disabled=true;$('report').disabled=true
}
function commit(m,id){
  stop();model=m;session=id
  $('query').value='';$('filter').value='all'
  page=0;active=id==='trim'?2:0;preview=guidePosition(m.rows[active]);zoom=false
  $('workspace').hidden=false;$('report').disabled=false
  notice();translate();render()
}
async function practice(id){
  clear()
  const key=rev
  const {ini,old,edited}=lesson(id)
  const m=await analyze(ini,old,edited)
  if(key===rev)commit(m,id)
}
function guidePosition(r){
  if(r.choice>=0)return r.choice
  const j=r.options?.findIndex((o,k)=>allowed(r,k))??-1
  return j<0?0:j
}
function witness(r,p){
  if(!p||r.order==='independent'||r.order!=='conflict'&&r.allowed?.[r.options.indexOf(p)])return
  let best=null
  for(const q of model.rows){
    if(q===r||q.file!==r.file||!chosen(q))continue
    const o=chosen(q),shared=r.cluster===q.cluster
    if(shared?p.move===o.move:r.lo<q.lo?p.stop<=o.start:p.start>=o.stop)continue
    const distance=Math.abs(r.lo-q.lo)
    if(!best||distance<best.distance)best={q,o,shared,distance}
  }
  return best
}
function reasonWithLine(r,ref){
  const n='#'+ref.q.line,a='#'+r.line
  if(ref.shared)return lang?n+' と区間がつながっています。重なる部分は同じ量だけ移動してください。':
    'This interval is linked to '+n+' by shared samples. Both must move by the same amount.'
  const first=r.lo<ref.q.lo?a:n,second=r.lo<ref.q.lo?n:a
  return lang?first+' は '+second+' の前で終わる必要があります。黄色の枠は '+n+' です。':
    first+' must end before '+second+' starts. The yellow outline marks '+n+'.'
}
function updateOrder(r,p){
  const loose=r.order==='independent',ok=allowed(r,preview)
  $('orderBox').hidden=!r.options
  if(!r.options)return
  const blocked=r.order==='conflict'||!ok
  $('orderBox').className=loose?'loose':blocked?'blocked':''
  const c=chosen(r),fit=r.allowed.filter(Boolean).length
  put('orderMode',t(loose?'independent':'keepOrder'))
  put('orderInfo',(loose?'':(lang?'採用可能 ':'Fits ')+fit+' / '+r.options.length+'  ·  ')+
    (lang?'重なりグループ '+r.linked+' 行':r.linked+' in overlap group')+
    (r.prevLine?'    ← #'+r.prevLine:'')+(r.nextLine?'    → #'+r.nextLine:''))
  let message=t(loose?'looseText':r.order==='conflict'?'conflict':!ok?'blockedCopy':'links')
  const ref=witness(r,p)
  $('related').hidden=!ref
  if(ref){
    message=reasonWithLine(r,ref)
    put('related',(lang?'▶ 試聴  #':'▶ Hear #')+ref.q.line)
  }
  if(r.order==='partial')message+=lang?' 一致した行のみで判定。':' Matched rows only.'
  if(r.excluded)message+=lang?' 範囲外の '+r.excluded+' 件を除外。':' Excluded '+r.excluded+' invalid positions.'
  put('orderMessage',message)
  put('relax',t(loose?'restoreOrder':'bypass'))
  $('relax').hidden=!loose&&!r.manual&&r.order!=='conflict'
  $('showFit').hidden=ok||!fit
  $('releasePick').hidden=!r.manual||!c
  $('confirm').disabled=!!c||!ok
  if(r.manual){
    $('which').replaceChildren(...r.options.map((y,j)=>{
      const sign=loose?'':r.allowed[j]?'✓  ':'×  '
      return new Option(sign+'#'+(j+1)+'  ·  '+(y.start*1000/r.rate).toFixed(3)+' ms',j)
    }))
    $('which').value=String(preview)
  }
  $('edgeNote').hidden=!p?.edge&&!p?.precision
  put('edgeNote',[p?.edge?t('edgeText'):'',p?.precision?t('precisionText'):''].filter(Boolean).join(' '))
}
function jumpWhere(test){
  if(!model)return
  const n=model.rows.length
  for(let k=1;k<=n;k++){
    const i=(active+k)%n
    if(!test(model.rows[i]))continue
    stop();$('query').value='';$('filter').value='all'
    active=i;preview=guidePosition(model.rows[i]);page=Math.floor(i/40)
    render()
    $('list').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
    return
  }
}
function recheck(){stop();reconcile(model);render()}
function wireOrder(){
  $('nextHold').onclick=()=>jumpWhere(r=>!resolved(r))
  $('nextLoose').onclick=()=>{
    const current=model.rows[active]?.file
    const more=model.rows.some(r=>r.file!==current&&r.order==='independent')
    jumpWhere(r=>r.order==='independent'&&(!more||r.file!==current))
  }
  $('relax').onclick=()=>{
    const r=model.rows[active];stop()
    if(model.relaxed.delete(r.file)){recheck();return}
    put('relaxFile',r.file)
    $('permission').showModal()
  }
  $('allow').onclick=()=>{
    const r=model.rows[active]
    model.relaxed.add(r.file)
    $('permission').close()
    recheck()
  }
  $('cancelRelax').onclick=()=>$('permission').close()
  $('releasePick').onclick=()=>{model.rows[active].choice=-1;recheck()}
  $('showFit').onclick=()=>{
    const r=model.rows[active]
    stop();r.choice=-1;reconcile(model);preview=guidePosition(r);render()
  }
  $('which').onchange=()=>{preview=Number($('which').value);model.rows[active].choice=-1;recheck()}
  $('confirm').onclick=()=>{
    const r=model.rows[active]
    if(allowed(r,preview)){r.choice=preview;recheck()}
  }
}
function summary(){
  const n=model.rows.length,h=model.rows.filter(r=>!resolved(r)).length,m=model.rows.filter(r=>resolved(r)&&
      (r.off!==chosen(r).off||r.cut!==chosen(r).cut)).length
  put('origin',(session==='custom'?t('custom'):lang?'練習':'PRACTICE')+' / '+model.ini.encoding)
  put('summary',lang?n+' 行　修正 '+m+'　保留 '+h:n+' aliases   ·   '+m+' adjusted   ·   '+h+' on hold')
  $('nextHold').hidden=h===0
  $('nextLoose').hidden=!model.relaxed.size
  put('nextLoose',t('nextLoose')+' · '+model.relaxed.size)
  $('save').disabled=h>0;put('notes',t(h?'check':'ok'))
}
function diff(r){
  if(r.order==='conflict')return t('hold')
  const c=chosen(r)
  if(!c)return t(r.options?'pick':'hold')
  if(!c.move)return c.cut!==r.cut?t('cutoff').split(' ·')[0]:'±0 ms'
  const d=Math.abs(c.move)*1000/r.rate
  return (c.move>0?'+':'−')+(d<.1?'<0.1':Number(d.toFixed(1)))+' ms'
}
function pool(){
  const q=$('query').value.trim().toLowerCase(),f=$('filter').value
  return model.rows.map((r,i)=>[r,i]).filter(([r])=>(!q||(r.file+' '+r.alias).toLowerCase().includes(q))&&
   (f==='all'||(f==='hold'?!resolved(r):f==='moved'?resolved(r)&&(r.off!==chosen(r).off||r.cut!==chosen(r).cut):label(r)===f)))
}
function render(){
  if(!model)return
  summary()
  const a=pool()
  page=Math.min(page,Math.max(0,Math.ceil(a.length/40)-1))
  const sub=a.slice(page*40,page*40+40)
  if(!sub.some(([,i])=>i===active)){active=sub[0]?.[1]??-1;preview=active<0?0:guidePosition(model.rows[active]);stop()}
  const list=$('list'),scroll=list.scrollTop
  list.replaceChildren(...sub.map(([r,i])=>{
    const el=elem('button','','line'),title=elem('span','')
    el.dataset.row=i;el.title=r.file+' / '+r.alias
    title.append(elem('b',r.alias),elem('small',r.file))
    el.setAttribute('aria-current',String(i===active))
    const badge=elem('em',diff(r),!resolved(r)?'warn':label(r)==='same'?'plain':'')
    el.append(elem('small',String(r.line).padStart(2,'0'),'num'),title,badge)
    el.onclick=()=>{stop();active=i;preview=guidePosition(r);render();list.querySelector('[aria-current=true]')?.focus({preventScroll:true})}
    return el
  }))
  list.scrollTop=scroll
  $('prev').disabled=!page;$('next').disabled=(page+1)*40>=a.length
  put('pages',a.length?(page*40+1)+' – '+(page*40+sub.length)+' / '+a.length:'0')
  $('empty').hidden=active>=0;$('focus').hidden=active<0
  if(active<0)return
  const r=model.rows[active],c=chosen(r),p=c||r.options?.[preview],{a:old,b}=model.pairs.get(r.file)
  put('alias',r.alias);put('filepath','#'+r.line+'   /   '+r.file+'   ·   '+(old?old.rate/1000+' kHz':'—'))
  put('delta',diff(r));$('delta').className=resolved(r)?'':'warn'
  const show=(x,y)=>ms(x)+(y!=null&&x!==y?' → '+ms(y):'')
  function metric(key,val){const d=elem('div','','metric');d.append(elem('small',t(key)),elem('b',val));return d}
  $('metrics').replaceChildren(metric('offset',show(r.off,p?.off)),metric('cutoff',show(r.cut,p?.cut)),
    metric('verified',p?(p.stop-p.start).toLocaleString('en-US'):'—'))
  $('choice').hidden=!r.manual
  updateOrder(r,p)
  const adjusted=p?.edge||p?.precision
  put('explain',t(r.issue||(adjusted?'clip':r.manual?c?'pickedHelp':r.excluded&&r.options.length===1?'partialHelp':r.repeatedSource?'sourceHelp':'pickHelp':'good'))+(adjusted?'':' '+t('clip')))
  $('playOld').disabled=!old||r.lo==null||r.hi<=r.lo
  $('playGhost').disabled=!ghost(r,b)
  $('playNew').disabled=!p
  put('zoom',t(zoom?'whole':'zoom'))
  draw()
}
function ghost(r,b){
  if(!b)return null
  const lo=Math.round(r.off*b.rate/S),hi=Math.round(r.cut<0?(r.off-r.cut)*b.rate/S:b.n-r.cut*b.rate/S)
  return lo<0||lo>=b.n||hi<=lo?null:[lo,Math.min(b.n,hi)]
}
function draw(){
  if(!model||active<0)return
  const r=model.rows[active],{a,b}=model.pairs.get(r.file),c=chosen(r)||r.options?.[preview],g=ghost(r,b)
  const canvas=$('graph'),d=Math.min(window.devicePixelRatio||1,2),w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  canvas.width=w*d;canvas.height=h*d
  const ctx=canvas.getContext('2d')
  ctx.scale(d,d)
  const ref=witness(r,c)
  const full=Math.max(a?a.n/a.rate:0,b?b.n/b.rate:0,.02),times=[]
  if(a&&r.lo!=null)times.push(r.lo/a.rate,r.hi/a.rate)
  if(c)times.push(c.start/b.rate,c.stop/b.rate)
  if(ref)times.push(ref.q.lo/a.rate,ref.q.hi/a.rate,ref.o.start/b.rate,ref.o.stop/b.rate)
  if(g)times.push(g[0]/b.rate,g[1]/b.rate)
  const start=zoom&&times.length?Math.max(0,Math.min(...times)-.045):0
  const end=zoom&&times.length?Math.min(full,Math.max(...times)+.045):full
  const x=time=>(time-start)*w/(end-start)
  const levels=w<490?4:8
  ctx.font='11px Consolas, monospace';ctx.textAlign='center';ctx.fillStyle='#afaac2'
  for(let j=0;j<=levels;j++){
    const xx=j*w/levels
    ctx.fillStyle='#36364d';ctx.fillRect(xx,0,1,h)
    ctx.fillStyle='#bbb7d2'
    if(j>0&&j<levels)ctx.fillText((start+(end-start)*j/levels).toFixed(zoom?3:2)+'s',xx,h*.5+4)
  }
  function band(track,mid,color,lo,hi,out,ghostSpan){
    put(out,track&&lo!=null?(lo/track.rate).toFixed(3)+' – '+(hi/track.rate).toFixed(3)+' s':t('waveOff'))
    if(!track)return
    const {data,rate,n}=track,amp=h*.187
    const l=x(lo/rate),u=x(hi/rate)
    ctx.fillStyle='#49485f';ctx.fillRect(0,mid,Math.min(w,x(n/rate)),1)
    if(lo!=null){
      ctx.fillStyle=color+'22';ctx.fillRect(l,mid-amp,u-l,amp*2)
      ctx.fillStyle=color;ctx.fillRect(l,mid-amp,1.4,amp*2);ctx.fillRect(u-1.4,mid-amp,1.4,amp*2)
    }
    const units=(end-start)*rate/w
    for(let i=0;i<w;i++){
      const p=Math.floor(start*rate+i*units),q=Math.min(n,Math.ceil(start*rate+(i+1)*units))
      if(p>=n)break
      let min=0,max=0
      for(let j=p;j<q;j++){min=Math.min(min,data[j]);max=Math.max(max,data[j])}
      ctx.fillStyle=i>=l&&i<u?color:'#89869f'
      ctx.fillRect(i,mid-amp*Math.min(1,max/9200),1,Math.max(1,amp*(Math.min(1,max/9200)-Math.max(-1,min/9200))))
    }
    if(ghostSpan){
      ctx.setLineDash([4,4]);ctx.strokeStyle='#ffb699';ctx.lineWidth=1.25
      const [m,z]=ghostSpan.map(s=>x(s/rate))
      ctx.strokeRect(m,mid-amp-3,z-m,amp*2+6);ctx.setLineDash([])
    }
  }
  band(a,h*.235,'#ffb399',r.lo,r.hi,'oldRange')
  band(b,h*.765,'#88efd8',c?.start,c?.stop,'newRange',g)
  if(ref){
    function mark(mid,l,u){
      const v=x(l/r.rate),z=x(u/r.rate),span=Math.max(2,z-v)
      ctx.strokeStyle='#ffde78';ctx.lineWidth=1.7
      ctx.strokeRect(v,mid-h*.19,span,h*.38)
      const label='#'+ref.q.line
      ctx.font='bold 12px Consolas, monospace'
      const box=ctx.measureText(label).width+12,left=Math.max(0,Math.min(w-box,(v+z-box)/2)),top=mid-h*.19
      ctx.fillStyle='#ffde78';ctx.fillRect(left,top,box,17)
      ctx.fillStyle='#231e3a';ctx.fillText(label,left+box/2,top+12)
    }
    mark(h*.235,ref.q.lo,ref.q.hi);mark(h*.765,ref.o.start,ref.o.stop)
  }
}
async function play(id){
  stop()
  const r=model.rows[active],c=chosen(r)||r.options?.[preview],{a,b}=model.pairs.get(r.file)
  const w=id==='playOld'?a:b
  let [lo,hi]=id==='playOld'?[r.lo,r.hi]:id==='playGhost'?ghost(r,b):[c.start,c.stop]
  if(id==='related'){
    const ref=witness(r,c)
    if(!ref)return
    lo=ref.o.start;hi=ref.o.stop
  }
  if(id==='preview'){lo=Math.max(0,lo-w.rate/4);hi=Math.min(w.n,hi+w.rate/4)}
  hi=Math.min(hi,lo+w.rate*8)
  const btn=$(id);playing=btn;const key=rev
  try{
    ctx=ctx||new AudioContext()
    if(ctx.state!=='running')await ctx.resume()
    if(key!==rev||playing!==btn||voice)return
    const buf=ctx.createBuffer(1,hi-lo,w.rate),z=buf.getChannelData(0)
    for(let i=lo;i<hi;i++)z[i-lo]=w.data[i]/32768*.45
    const source=ctx.createBufferSource()
    source.buffer=buf;source.connect(ctx.destination);voice=source
    btn.classList.add('playing')
    source.onended=()=>{if(voice===source){btn.classList.remove('playing');voice=null;playing=null}}
    source.start()
  }catch{notice(t('audio'))}
}
function download(reportOnly){
  if(!model)return
  try{
    const blob=deliver(model,reportOnly),link=elem('a','')
    link.href=URL.createObjectURL(blob)
    link.download='OtoRetrace-'+(session==='custom'?'':'practice-')+(reportOnly?'report':'timing')+'.zip'
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    put('notes',t(reportOnly?'reportDone':'saveDone'))
  }catch(e){error(e)}
}
function init(){
  translate()
  $('help').onclick=()=>{$('guide').showModal()}
  $('lang').onclick=()=>{lang=1-lang;translate();render()}
  $('lesson').onchange=e=>{if(e.target.value!=='custom'){if($('import'))$('import').open=false;practice(e.target.value)}}
  $('query').oninput=$('filter').onchange=()=>{page=0;$('list').scrollTop=0;render()}
  for(const id of ['prev','next'])$(id).onclick=()=>{page+=id==='prev'?-1:1;$('list').scrollTop=0;render()}
  wireOrder()
  for(const id of ['playOld','playNew','playGhost','preview','related'])$(id).onclick=()=>play(id)
  $('stop').onclick=stop
  $('zoom').onclick=()=>{zoom=!zoom;render()}
  $('save').onclick=()=>download(false)
  $('report').onclick=()=>download(true)
  window.addEventListener('resize',draw);window.addEventListener('pagehide',stop)
  if(typeof connect==='function')connect()
  practice('trim')
}
