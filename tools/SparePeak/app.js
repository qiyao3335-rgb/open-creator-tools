const $=id=>document.getElementById(id),pro=!!$('open')
let jp=navigator.language.startsWith('ja'),m=null,pick=0,session=0,selection=0,clip=null,practice=true,dirty=false,deltaView=false,zoom=false,cancel=false,busy=false
let active=null,ctx=null,playSeq=0,cursor=null,notice=0,lo=0,hi=0
const L=(en,ja)=>jp?ja:en,w=k=>(vocabulary[k]||vocabulary.generic).split('|')[Number(jp)]
const set=(id,x)=>$(id).textContent=x,press=(id,b)=>$(id).setAttribute('aria-pressed',String(b))
const fmt=n=>String(n).padStart(2,'0')
const evt=()=>m.events[pick]
const label=e=>e.reason!=='ok'?'no':e.on?'yes':'off'
const enabled=()=>m.events.filter(e=>e.on).length
const fp=(n,d=1)=>(n>0?'+':'')+n.toFixed(d)
const clock=i=>{const t=Math.round(i*1000/m.rate);return fmt(Math.floor(t/60000))+':'+fmt(Math.floor(t/1000)%60)+'.'+String(t%1000).padStart(3,'0')}
function toast(s,delay=5400){
 clearTimeout(notice);set('message',s);$('message').hidden=!s
 if(delay)notice=setTimeout(()=>$('message').hidden=true,delay)
}
function node(parent,kind,t,cls=''){
 const n=document.createElement(kind);n.textContent=t;n.className=cls;parent.append(n);return n
}
function localize(){
 document.documentElement.lang=jp?'ja':'en'
 set('lang',L('日本語','English'))
 for(const el of document.querySelectorAll('[data-k]'))el.textContent=w(el.dataset.k)
}
function startTask(key){
 stop();busy=true;cancel=false;toast('');set('task',w(key));$('working').showModal();progress(0)
}
function progress(v){
 AudioIO.check(!cancel,'cancelled')
 $('progress').value=v;set('pc',Math.floor(v*100)+'%')
}
function done(){busy=false;$('working').close()}
$('abort').onclick=()=>{cancel=true}
$('working').oncancel=e=>{e.preventDefault();cancel=true}
async function requestReset(){
 if(!dirty)return true
 return new Promise(resolve=>{
  const dlg=$('reset');dlg.returnValue=''
  dlg.onclose=()=>resolve(dlg.returnValue==='yes');dlg.showModal()
 })
}
async function load(files,opts,example){
 startTask('reading')
 try{
  const next=await Splice.scan(files,opts,progress)
  progress(1)
  m=next;pick=0;zoom=false;deltaView=false;practice=example;dirty=false;session++;clip=null
  $('filter').value='all';$('events').scrollTop=0
  $('format').value=enabled()?'pcm24':'log'
  await focusWindow(0)
  return true
 }catch(err){
  toast(w(err.id)+(!m?'':L('  Previous take retained.','　前の素材を維持しています。')))
  return false
 }finally{done()}
}
function updateSummary(){
 const hits=m.events.length,blocked=m.events.filter(e=>e.reason!=='ok').length,n=enabled()
 set('hits',hits);set('blocked',blocked);set('accepted',n)
 set('source',(practice?L('SYNTHETIC EXAMPLE','合成音の作例'):L('LOCAL WAV','ローカル WAV'))+'  /  '+(m.files.length===1?'L + R':'1 + 2')+'  /  '+m.rate/1000+' kHz  /  '+clock(m.frames))
 const ch=m.files.length===1?(m.hot?'R':'L'):String(m.hot+1)
 set('about',L('Main ','メイン ')+ch+'    ·    '+L('Flat tops from ','平らなピーク ')+m.floor+' dBFS   ·   '+m.run+L(' samples or more',' サンプル以上'))
 $('names').hidden=practice
 set('names',practice?'':m.files.map((f,k)=>(m.files.length===1?'':(k+1)+' · ')+f.name).join('     /     ')+'    [ '+m.key.split('/').map(s=>s.slice(-8)).join('-')+' ]')
 set('timelineHelp',w('jump'))
 set('bound',L('One mic, two levels. Local processing. Only hard flat tops are checked. Output omits metadata.','同じマイクの異なる録音レベルが対象。端末内で平らなピークのみ検出。出力にメタデータは含まれません。'))
 if(pro)$('recall').hidden=practice
 $('enable').disabled=hits===blocked+n;$('bypass').disabled=n===0
 $('prev').disabled=stepTo(-1)===null;$('next').disabled=stepTo(1)===null
 const kind=$('format').value
 $('save').disabled=kind!=='log'&&!n
 const changed=m.events.reduce((s,e)=>s+(e.on?e.changed:0),0)
 set('summary',L('Before output gain · ','ゲイン適用前 ・ ')+changed.toLocaleString('en')+L(' samples changed / ',' サンプル変更 / ')+m.frames.toLocaleString('en')+L(' total',' 全体'))
 const msg=kind==='delta'&&n?L('Add once to the original mono main at 0 dB and sample zero. Lower the master first.','元のメイン 1ch に先頭から 0 dB で 1 度だけ加算。先にマスターを下げてください。'):kind==='log'?L('Decisions and window report. No audio.','採用設定と区間記録のみ。音声を含みません。'):!n?w('none'):kind==='float32'?L('May exceed 0 dBFS. Lower the DAW fader before playing.','0 dBFS を超える場合があります。再生前に DAW の音量を下げてください。'):L('Whole-file gain ','全体ゲイン ')+fp(Splice.db(Splice.scale(m)),2)+' dB  ·  '+L('sample peaks, no limiter','サンプルピーク基準 ・ リミッターなし')
 set('headroom',msg);$('headroom').classList.toggle('warm',kind==='float32'||kind==='delta')
}
function drawList(){
 const host=$('events'),keep=host.scrollTop,filter=$('filter').value
 const frag=document.createDocumentFragment();let selected
 m.events.forEach((e,i)=>{
  const state=label(e)
  if(filter!=='all'&&(filter==='ok')!==(state!=='no'))return
  const b=node(frag,'button','','item '+state)
  b.dataset.i=i;b.setAttribute('aria-pressed',String(i===pick))
  if(i===pick)selected=b
  node(b,'b',fmt(i+1))
  const content=node(b,'span','');node(content,'strong',clock(e.start));node(content,'small',Math.round(1000*(e.end-e.start)/m.rate)+' ms')
  node(b,'em',state==='yes'?L('ON','採用'):state==='off'?L('OFF','保留'):L('SKIP','不可'))
  b.onclick=()=>focusWindow(i)
 })
 if(!frag.childNodes.length)node(frag,'p',m.events.length?L('No matches.','該当なし。'):L('No matching flat tops. Check which channel is louder.','平らなピークなし。メイン側の指定をご確認ください。'))
 host.replaceChildren(frag);host.scrollTop=keep
 if(selected){
  const b=selected.getBoundingClientRect(),r=host.getBoundingClientRect()
  if(b.bottom>r.bottom)host.scrollTop+=b.bottom-r.bottom
  if(b.top<r.top)host.scrollTop-=r.top-b.top
 }
}
function prepare(canvas){
 const d=Math.min(devicePixelRatio||1,2),W=canvas.clientWidth,H=canvas.clientHeight
 canvas.width=Math.max(1,Math.round(W*d));canvas.height=Math.max(1,Math.round(H*d))
 const c=canvas.getContext('2d');c.scale(d,d);return {c,W,H}
}
function overview(){
 const {c,W,H}=prepare($('overview'))
 c.fillStyle='#49637f'
 for(let i=0;i<W;i++){
  const a=Math.floor(i*m.overview.length/W),b=Math.ceil((i+1)*m.overview.length/W)
  let v=0;for(let j=a;j<b;j++)v=Math.max(v,m.overview[j]||0)
  const h=Math.max(1,Math.sqrt(v)*H*.81)
  c.fillRect(i,(H-h)/2,1,h)
 }
 const blips=$('blips');blips.replaceChildren()
 let last=-100
 m.events.forEach((e,i)=>{
  const x=W*(e.start+e.end)/2/m.frames,left=e.start*W/m.frames,width=Math.max(2,(e.end-e.start)*W/m.frames)
  const state=label(e),color=state==='yes'?'#7de7c9':state==='no'?'#ffab86':'#a4b6cf'
  c.fillStyle=color+'56';c.fillRect(left,0,width,H);c.fillStyle=color;c.fillRect(x,0,1.5,H)
  if(i===pick){c.strokeStyle='#fff';c.lineWidth=1.5;c.strokeRect(left-2,1,width+4,H-2)}
  if(x-last>43||i===pick){
   if(x-last<42&&blips.lastChild)blips.lastChild.remove()
   const tag=node(blips,'b',fmt(i+1),state);tag.style.left=Math.min(W-19,Math.max(x,19))+'px';last=x
  }
 })
 const axis=$('ruler');axis.replaceChildren()
 const n=W>600?6:3
 for(let i=0;i<=n;i++)node(axis,'span',clock(i*m.frames/n).slice(0,W>440?8:5))
}
function decision(){
 const e=evt(),good=e?.reason==='ok'
 set('which',e?L('Window ','区間 ')+fmt(pick+1)+' / '+fmt(m.events.length):L('Overview','概要'))
 $('zoom').disabled=!e;press('zoom',zoom)
 $('toggle').disabled=!good;press('toggle',!!e?.on)
 set('toggle',!good?w('failed'):e.on?L('✓  Use patch','✓  補正を採用'):L('Bypassed · click to use','見送り ・ 押して採用'))
 set('verdict',!e?'—':!good?w('failed'):e.on?w('included'):w('excluded'))
 $('verdict').className=e?label(e):'off'
 set('advice',!e?L('No matching runs. This does not rule out other distortion.','該当なし。ほかの種類の歪みは検出できません。'):w(good?(e.fadeOK?'eligible':'isolated'):e.reason))
 press('diffView',deltaView)
 $('patchMode').disabled=!good;$('patchMode').value=good?e.mode:'peaks'
 $('patchMode').options[1].disabled=!good||!e.fadeOK
 $('coverage').hidden=!good
 if(good){
  set('changedCount',e.changed.toLocaleString('en')+L(e.on?' changed':' proposed',e.on?' 変更':' 変更候補'))
  set('keptCount',e.protected.toLocaleString('en')+L(' kept',' 維持'))
  $('share').style.width=(100*e.changed/(e.right-e.left))+'%'
  $('coverage').title=L('Proposal within the group and both 6 ms margins, before gain and rounding.','前後 6 ms を含む区間の提案値。ゲイン適用・丸め前。')
 }
 const host=$('stats');host.replaceChildren()
 const add=(k,v)=>{const row=node(host,'div','');node(row,'dt',k);node(row,'dd',v)}
 add(L('Rail hits / runs','上限付近の点数 / 連続部'),e?(e.seen??e.rails).toLocaleString('en')+' / '+e.runs.toLocaleString('en'):'—')
 add(L('Match |r|','一致度 |r|'),e?.corr!=null?e.corr.toFixed(4):'—')
 add(L('Backup lag','予備側の遅れ'),good?fp(e.d,0)+L(' samples',' サンプル'):'—')
 add(L('Backup gain','予備のゲイン'),good?fp(Splice.db(e.gain),2)+' dB':'—')
 add(L('Polarity','極性'),good?(e.gain>0?L('Normal','通常'):L('Inverted','反転')):'—')
 add(L('Recovered peak','補正後ピーク'),good?fp(Splice.db(e.peak),2)+' dBFS':'—')
 set('lower',e?.on?w('patched'):w('untouched'))
 set('monitor',L('Switch tracks in sync · ','同じ位置で試聴切替 ・ ')+(good?L('Backup aligned and gain matched.','予備側は位置と音量を補正済み。'):L('Backup plays as recorded.','予備側は元音量です。')))
}
function refresh(){
 localize();if(!m)return
 updateSummary();drawList();overview();decision();draw()
}
async function focusWindow(i){
 if(!m)return
 stop();cursor=null;pick=i;clip=null
 const seq=++selection,e=evt()
 if(e&&$('filter').value!=='all'&&($('filter').value==='ok')!==(e.reason==='ok'))$('filter').value='all'
 refresh()
 try{
  const result=await Splice.excerpt(m,e)
  if(seq!==selection)return
  clip=result;draw()
 }catch(err){if(seq===selection)toast(w(err.id))}
}
function draw(){
 for(const id of ['dry','aux','wet','delta'])$(id).disabled=!clip
 const {c,W,H}=prepare($('plot'))
 if(!clip){$('needle').hidden=true;return}
 const e=evt(),n=clip.orig.length
 lo=0;hi=n
 if(zoom&&e){
  const a=Math.max(0,e.start-clip.start),b=Math.min(n,e.end-clip.start)
  let center=a
  if(e.reason==='ok')for(let i=a;i<b;i++)if(Math.abs(clip.proposal[i])>Math.abs(clip.proposal[center]))center=i
  const len=Math.round(m.rate*.035)
  lo=Math.max(0,Math.min(n-len,center-Math.floor(len/2)));hi=Math.min(n,lo+len)
 }
 const hasDelta=clip.delta.subarray(lo,hi).some(x=>x!==0)
 set('lower',deltaView?w('deltaLabel'):hasDelta?w('patched'):w('untouched'))
 $('lower').parentElement.classList.toggle('delta',deltaView)
 $('delta').disabled=!hasDelta
 $('delta').title=hasDelta?L('Hear result minus main, before output gain.','出力ゲインをかける前の差分を聞きます。'):L('No edits in view.','表示範囲に変更はありません。')
 const x=i=>W*(i-clip.start-lo)/(hi-lo)
 for(const t of m.events){
  if(t.end<clip.start+lo||t.start>=clip.start+hi)continue
  c.fillStyle=t.on?'#204a483d':'#ffab8611';c.fillRect(x(t.left),0,x(t.right)-x(t.left),H)
 }
 c.fillStyle='#1e2c40'
 for(let k=1;k<10;k++)c.fillRect(k*W/10,0,1,H)
 for(let k=1;k<4;k++)c.fillRect(0,k*H/4,W,1)
 function line(arr,cy,color){
  const scale=H*.208/clip.peak
  for(let j=0;j<W;j++){
   const l=lo+Math.floor(j*(hi-lo)/W),r=lo+Math.ceil((j+1)*(hi-lo)/W)
   let top=arr[l],bot=top
   for(let i=l+1;i<r;i++){if(arr[i]>top)top=arr[i];if(arr[i]<bot)bot=arr[i]}
   c.fillStyle=color;c.fillRect(j,cy-top*scale,1.1,Math.max(1,(top-bot)*scale))
  }
 }
 line(clip.orig,H*.25,'#ffac87');line(deltaView?clip.delta:clip.edited,H*.75,deltaView?'#ffd378':'#77e7c6')
 if(e){
  c.setLineDash([4,4]);c.strokeStyle='#d5ebff89'
  for(let p of [e.start,e.end]){c.beginPath();c.moveTo(x(p),0);c.lineTo(x(p),H);c.stroke()}
 }
 set('left',clock(clip.start+lo));set('right',clock(clip.start+hi))
 set('playtime',L('Same scale','共通目盛')+' · '+Math.round((hi-lo)/m.rate*1000)+' ms')
 $('needle').hidden=cursor===null
 if(cursor!==null)$('needle').style.left=(cursor-lo)/(hi-lo)*100+'%'
}
const lanes=['dry','aux','wet','delta']
function stop(){
 playSeq++
 if(active){
  const old=active;active=null
  for(const {src,gain} of old.nodes){
   src.onended=null
   try{src.stop()}catch{}
   src.disconnect();gain.disconnect()
  }
 }
 for(const k of lanes)$(k).classList.remove('playing')
 $('needle').hidden=cursor===null
 if(cursor!==null)$('needle').style.left=(cursor-lo)/(hi-lo)*100+'%'
}
function listen(id,initial){
 const now=ctx.currentTime
 for(const item of active.nodes){
  const chosen=item.key===id,node=item.gain.gain
  if(initial)node.value=Number(chosen)
  else{
   node.cancelAndHoldAtTime(now)
   node.linearRampToValueAtTime(Number(chosen),now+.005)
  }
  $(item.key).classList.toggle('playing',chosen)
 }
 active.id=id
}
async function play(id){
 if(!clip||busy)return
 if(active&&active.id!==id){listen(id,false);return}
 stop()
 const seq=playSeq
 try{
  ctx??=new AudioContext()
  await ctx.resume()
  if(playSeq!==seq)return
  const states={dry:clip.orig,aux:clip.aux,wet:clip.edited,delta:clip.delta}
  const nodes=[]
  active={nodes,id}
  for(const key of lanes){
   const a=states[key],buffer=ctx.createBuffer(1,hi-lo,clip.rate),vec=buffer.getChannelData(0)
   for(let k=lo;k<hi;k++)vec[k-lo]=a[k]*.64/clip.peak
   const src=ctx.createBufferSource(),gain=ctx.createGain()
   src.buffer=buffer;src.loop=$('loop').checked;src.connect(gain);gain.connect(ctx.destination)
   nodes.push({src,gain,key})
  }
  listen(id,true)
  const master=nodes[0].src
  master.onended=()=>{if(seq===playSeq)stop()}
  const now=ctx.currentTime+.008,start=cursor===null?0:(cursor-lo)/clip.rate
  for(const {src} of nodes)src.start(now,start)
  function tick(){
   if(seq!==playSeq)return
   const t=Math.max(0,ctx.currentTime-now+start)/master.buffer.duration
   $('needle').hidden=false;$('needle').style.left=100*(master.loop?t%1:Math.min(1,t))+'%'
   requestAnimationFrame(tick)
  }
  tick()
 }catch{if(seq===playSeq){stop();toast(L('Playback unavailable. Check browser sound settings.','再生できません。ブラウザの音声設定をご確認ください。'))}}
}
for(const k of lanes)$(k).onclick=()=>play(k)
$('loop').onchange=()=>{if(active)for(const {src} of active.nodes)src.loop=$('loop').checked}
$('stop').onclick=()=>{cursor=null;stop()}
$('plot').onclick=e=>{
 if(!clip)return
 cursor=Math.max(lo,Math.min(hi-1,lo+Math.floor(e.offsetX/$('plot').clientWidth*(hi-lo))))
 stop()
}
$('overview').onclick=e=>{
 if(!m?.events.length)return
 const t=m.frames*e.offsetX/$('overview').clientWidth
 let best=Infinity,i=0
 m.events.forEach((a,k)=>{const d=Math.max(0,t-a.end,a.start-t);if(d<best){best=d;i=k}})
 focusWindow(i)
}
$('diffView').onclick=()=>{deltaView=!deltaView;press('diffView',deltaView);draw()}
$('patchMode').onchange=()=>{
 const e=evt();if(e?.reason!=='ok'||busy)return
 try{Splice.choose(e,$('patchMode').value);dirty=true;focusWindow(pick)}
 catch(err){toast(w(err.id));decision()}
}
$('zoom').onclick=()=>{zoom=!zoom;cursor=null;stop();press('zoom',zoom);draw()}
function stepTo(step){
 const f=$('filter').value
 for(let i=pick+step;i>=0&&i<m.events.length;i+=step)if(f==='all'||(m.events[i].reason==='ok')===(f==='ok'))return i
 return null
}
for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{
 const i=stepTo(step);if(i!==null)focusWindow(i)
}
$('filter').onchange=()=>{
 const f=$('filter').value
 const match=e=>f==='all'||(e.reason==='ok')===(f==='ok')
 const i=m.events.findIndex(match)
 if(i>=0&&!match(evt()))focusWindow(i);else{drawList();updateSummary()}
}
function change(list,value){
 for(const e of list)if(e.reason==='ok')e.on=value
 dirty=true;focusWindow(pick)
}
$('toggle').onclick=()=>change([evt()],!evt().on)
$('enable').onclick=()=>change(m.events,true)
$('bypass').onclick=()=>change(m.events,false)
$('lang').onclick=()=>{jp=!jp;refresh();toast('')}
$('guide').onclick=()=>{
 stop();$('notes').replaceChildren()
 for(const x of notes)node($('notes'),'p',L(...x))
 $('help').showModal()
}
$('example').onclick=async()=>{stop();if(await requestReset())await load([practiceFile()],{},true)}
$('format').onchange=()=>updateSummary()
$('save').onclick=async()=>{
 const kind=$('format').value
 startTask('writing')
 try{
  const archive=await Delivery.build(m,kind,practice,progress)
  progress(1)
  const link=node(document.body,'a','')
  link.href=URL.createObjectURL(archive);link.download='SparePeak-'+(practice?'example-':m.key.split('/').map(s=>s.slice(-8)).join('-')+'-')+kind+'.zip'
  link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),120000)
  dirty=false
  toast(L('ZIP prepared. Check your browser downloads.','ZIP を作成しました。ダウンロード先をご確認ください。'))
 }catch(err){toast(w(err.id))}
 finally{done()}
}
addEventListener('pagehide',stop)
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
new ResizeObserver(()=>{if(m){draw();overview()}}).observe($('display'))
