const $=k=>document.getElementById(k),put=(k,v)=>$(k).textContent=v,pressed=(k,v)=>$(k).setAttribute('aria-pressed',String(v))
const mint='#6cf3c5',orange='#ffc078',line='#2a3946',dim='#9badbf'
let job,example,spot=-1,selected=0,series='lag',mode='fixed',context,node,data,ticket=0,busy=false,stopped=false
function stop(){
 if(node){node.onended=null;try{node.stop()}catch{}node.disconnect();node=null}
 put('play',tr('▶  Listen  1.6 s','▶  試聴  1.6 秒'))
}
function alertText(k){
 put('notice',k?t(k):'')
 if(k)$('notice').scrollIntoView({block:'nearest'})
}
function localize(){
 document.documentElement.lang=ja?'ja':'en'
 document.querySelectorAll('[data-k]').forEach(el=>el.textContent=t(el.dataset.k))
 put('lang',tr('日本語','English'))
 if(job)refresh()
}
$('lang').onclick=()=>{stop();alertText();ja=!ja;localize()}
$('guide').onclick=()=>{
 stop()
 $('lesson').replaceChildren(...['t1','t2','t3','t5','t4'].map(k=>{const p=document.createElement('p');p.textContent=t(k);return p}))
 $('help').showModal()
}
$('close').onclick=()=>$('help').close()
$('busy').oncancel=e=>{e.preventDefault();stopped=true}
$('stop').onclick=()=>stopped=true
async function run(fn,writing=false,importing=false){
 if(busy)return
 stop();alertText();busy=true;stopped=false
 const tick=(n=0,total=100,phase)=>{
  if(stopped)throw Error('cancel')
  const v=Math.round(n*100/total)
  put('progress',(writing?tr('Rendering','書き出し中'):phase==='sweep'?tr('Scanning overlap','重複区間を確認中'):tr('Measuring','測定中'))+'   '+v+'%')
  $('bar').value=v
 }
 tick();$('busy').showModal()
 try{
  await new Promise(r=>setTimeout(r,20));tick();await fn(tick)
 }catch(e){
  if(e.message!=='cancel'){
   if(importing)put('problem',t(e.message))
   else alertText(e.message)
  }
 }finally{$('busy').close();busy=false}
}
async function install(files,channels,hint,kind,tick){
 const [a,b,...extras]=await Promise.all(files.map((f,i)=>wave(f,channels[i]||0)))
 const result=await assess(a,b,hint,tick,extras)
 tick(1,1)
 job=result;example=kind;series='lag';spot=-1
 if(job.sweep?.blocked)spot=job.sweep.events.find(g=>g.group==='blocked').focus
 mode=job.issue&&spot<0?'raw':'fixed'
 selected=job.points.findLastIndex(p=>p.ok)
 if(selected<0)selected=job.points.length-1
 $('gain').value='-3';$('loop').checked=false;$('workspace').hidden=false
 refresh()
}
function demo(kind='steady'){return run(tick=>install(practice(kind),[],0,kind,tick))}
$('example').onclick=$('steady').onclick=()=>demo()
$('fault').onclick=()=>demo('break')
$('slip').onclick=()=>demo('slip')
const list=()=>series==='lag'?job.points:job.verify
const current=()=>spot>=0?job.sweep.rows[spot]:list()[selected]
const err=p=>!p.ok?null:p.kind==='verify'?p.delta:job.map?p.delta-job.offset-p.t*job.ppm/1e6:null
const ms=(s,n=2)=>s==null?'—':(s*1000).toFixed(n)
const sign=s=>Math.abs(s)<.05?'0.0':(s>0?'+':'')+s.toFixed(1)
const stamp=s=>{const t=Math.round(100*s);return Math.floor(t/6000)+':'+(t%6000/100).toFixed(2).padStart(5,'0')}
function tag(w,key){
 return key+'   '+(w.file.name||tr('Practice','練習'))+'  ·  '+(w.rate/1000)+'k  /  '+(w.channels===1?'Mono':w.channel?'R':'L')+'  /  '+stamp(w.seconds)
}
function refresh(){
 const {a,b,points,verify,issue,map,invert,extras,ppm,offset}=job
 const count=verify.filter(p=>p.ok)
 put('label',example?tr('Practice   /   two clocks + one ISO','練習   /   2 台の時計と個別音声'):tr('Your takes   /   local','ローカル   /   手元の収録'))
 $('examples').hidden=!example
 for(const k of ['steady','fault','slip'])pressed(k,k===(example==='break'?'fault':example))
 put('sourceA',tag(a,'A'));put('sourceB',tag(b,'B'));put('iso','ISO   × '+extras.length)
 const unconfirmed=job.sweep?.requiresReview&&!issue
 put('status',issue?t('hold'):unconfirmed?tr('Review gaps','空白を確認'):t('passed'));$('status').classList.toggle('issue',!!issue)
 put('offset',map?sign(offset*1000)+' ms':'—')
 put('drift',map?sign(a.seconds*ppm/1000)+' ms':'—')
 $('error').classList.toggle('excess',count.some(p=>Math.abs(p.delta)>limit))
 put('error',count.length?ms(Math.max(...count.map(p=>Math.abs(p.delta))))+' ms':'—')
 const result=map?sign(ppm)+' ppm   ·   ':''
 put('message',issue?t(issue):result+tr('Orange shows measured lag. Green checks use different moments in the corrected audio. Gray windows could not be matched.','橙は測定した遅れ、緑は補正後の音声を別の位置で検証した結果です。灰色の区間は判定できません。'))
 $('message').classList.toggle('issue',!!issue)
 $('residual').disabled=!verify.length
 $('start').disabled=!!issue
 $('fixed').disabled=!!issue&&!job.sweep
 put('fixed',t(issue&&job.sweep?'testFit':'fixed'))
 $('output').disabled=$('gain').disabled=!!issue
 if(map){
  const pad=(a.count-(map.hi-map.lo))/a.rate,trim=Math.max(0,b.seconds-(map.hi-map.lo)*map.step/b.rate)
  put('extent','PCM 24   ·   '+(a.rate/1000)+' kHz   ·   '+tr('B trimmed ','B を ')+trim.toFixed(3)+tr(' s   /   silence ',' 秒カット   /   無音 ')+pad.toFixed(3)+' s')
 }else put('extent',tr('Only the measurement report is available.','測定レポートのみ保存できます。'))
 put('warning',issue?tr('Do not apply a global correction. Save the report and check the original recordings.','全体の一括補正を避け、レポートを保存して元の録音をご確認ください。'):
 (unconfirmed?tr('Limited local evidence. Review uncertain ranges before handoff. ','一部で一致が不足。保存前に空白部分をご確認ください。 '):'')+(invert?tr('Opposite polarity detected. Preserved. ','逆極性を検出。元の極性を維持します。 '):'')+tr('Place every output at A’s start. Speed and pitch change together. No metadata carried over.','全ファイルを A の先頭に置きます。速度に伴い音程も変化します。メタデータは引き継ぎません。'))
 put('stems',extras.map((w,i)=>'ISO-0'+(i+1)+'   '+(w.file.name||tr('Practice isolation','練習用の個別音声'))+'   /   '+(w.stamp!==null&&b.stamp!==null?tr('BWF count agrees','BWF 開始位置一致'):tr('Start assumed','同時開始を仮定'))+'   /   '+tr('follows B','B と同じ補正')).join('\n'))
 tableRows()
 refreshSweep()
 update()
}
function tableRows(){
 const all=[...job.points,...job.verify].sort((a,b)=>a.nominal-b.nominal)
 $('log').replaceChildren(...all.map(p=>{
  const row=document.createElement('tr'),btn=document.createElement('button')
  btn.textContent=p.kind==='fit'?tr('Fit','測定'):tr('Check','検証')
  btn.onclick=()=>{setSeries(p.kind==='fit'?'lag':'residual',p);$('workspace').scrollIntoView({block:'start'})}
  row.insertCell().append(btn)
  row.dataset.time=p.nominal
  for(const x of [p.t.toFixed(3),(p.score*p.coarseSign).toFixed(3),p.second.toFixed(3),p.kind==='fit'?ms(p.delta):'—',ms(err(p))])row.insertCell().textContent=x
  return row
 }))
}
function canvas(id){
 const c=$(id),w=c.clientWidth,h=c.clientHeight,q=Math.min(2,window.devicePixelRatio||1)
 c.width=Math.max(1,Math.round(w*q));c.height=Math.max(1,Math.round(h*q))
 const ctx=c.getContext('2d');ctx.scale(q,q)
 const path=(x,y,X,Y,color,wd=1)=>{ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=wd;ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
 const label=(s,x,y,col=dim,align='left')=>{ctx.font='12px Consolas,monospace';ctx.fillStyle=col;ctx.textAlign=align;ctx.fillText(s,x,y)}
 return {ctx,w,h,path,label}
}
function plot(){
 const {ctx,w,h,path,label}=canvas('plot')
 if(w<110)return
 const lag=series==='lag',vals=list().filter(p=>p.ok).map(p=>1000*p.delta),col=lag?orange:mint
 const {offset,ppm,a,map}=job,trend=t=>(offset+t*ppm/1e6)*1000
 if(lag&&map)vals.push(trend(0),trend(a.seconds))
 if(!lag)vals.push(-.25,.25)
 if(!vals.length)vals.push(-1,1)
 const hi=Math.max(...vals),lo=Math.min(...vals),gap=Math.max(.15,(hi-lo)*.16)
 const X=t=>62+(w-78)*t/a.seconds,Y=v=>14+(hi+gap-v)/(hi-lo+2*gap)*(h-47)
 for(let i=0;i<=4;i++){
  const t=i/4*a.seconds
  path(X(t),12,X(t),h-29,line)
  if(w>365||i%2===0)label(Math.round(t)+'s',X(t),h-9,dim,i===4?'right':'center')
 }
 for(let k=0;k<4;k++){
  const v=lo+(hi-lo)*k/3
  if(hi-lo<1e-5&&k)break
  path(X(0),Y(v),w-16,Y(v),line);label(v.toFixed(Math.abs(v)>999?0:lag?1:2),54,Y(v)+4,dim,'right')
 }
 if(!lag||map)path(X(0),Y(lag?trend(0):0),w-16,Y(lag?trend(a.seconds):0),lag?'#9b7655':'#337768',2)
 path(X(current().t),6,X(current().t),h-26,'#7e99ad')
 for(const p of list()){
  const x=X(p.t),y=p.ok?Y(1000*p.delta):h-28
  ctx.beginPath();ctx.arc(x,y,p===current()?5.5:3.8,0,2*Math.PI)
  ctx.fillStyle=p.ok?col:'#587082';ctx.fill()
  if(p===current()){ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()}
 }
}
function waveform(){
 const {ctx,w,h,path,label}=canvas('waves')
 if(!data||!w)return
 for(const [i,samples] of [data.left,data.right].entries()){
  const mid=h*(i+.5)/2,color=i?orange:mint
  path(0,mid,w,mid,line)
  let peak=.01
  for(const s of samples)peak=Math.max(peak,Math.abs(s))
  for(let k=0;k<w;k++){
   let v=0
   for(let a=Math.floor(k*samples.length/w);a<(k+1)*samples.length/w&&a<samples.length;a++)v=Math.max(v,Math.abs(samples[a]))
   const y=v/peak*h*.195
   ctx.fillStyle=color;ctx.fillRect(k,mid-y,1,2*y)
  }
  label(i?'B':'A',7,i*h/2+15,'white')
 }
 const at=(current().t*job.a.rate-data.start)/data.left.length*w
 path(at,0,at,h,'#efefe9',1)
}
async function audition(){
 const n=++ticket
 stop();data=null;$('play').disabled=true
 for(const k of ['raw','start','fixed'])pressed(k,k===mode)
 waveform()
 try{
  const v=await listen(job,current().t,mode)
  if(n!==ticket)return
  data=v;waveform();$('play').disabled=false
 }catch(e){if(n===ticket)alertText(e.message)}
}
function update(){
 const p=current(),ps=list()
 for(const k of ['lag','residual'])pressed(k,k===series)
 put('points',ps.filter(v=>v.ok).length+' / '+ps.length+tr(' matched',' 一致'))
 put('stamp',stamp(p.t))
 put('when',spot>=0?t(p.state)+(p.delta==null?'':'   '+sign(p.delta*1000)+' ms'):p.ok?(series==='lag'?'B−A   ':tr('Error   ','誤差   '))+ms(p.delta)+' ms   ·   r '+(p.score*p.coarseSign).toFixed(2):tr('No clear match','判定不可'))
 $('prev').disabled=spot>=0?!spot:!selected;$('next').disabled=spot>=0?spot===job.sweep.rows.length-1:selected===ps.length-1
 $('marks').replaceChildren(...ps.map((v,i)=>{
  const b=document.createElement('button')
  b.className=v.ok?(series==='lag'?'matched':'checked'):''
  b.setAttribute('aria-pressed',String(spot<0&&i===selected))
  b.title=stamp(v.t)+'  '+ms(v.delta)+' ms';b.setAttribute('aria-label',b.title);b.onclick=()=>choose(i)
  return b
 }))
 for(const r of $('log').rows)r.classList.toggle('active',Number(r.dataset.time)===p.nominal)
 plot();updateSweep();audition()
}
function choose(i){spot=-1;selected=bound(i,0,list().length-1);update()}
function nearest(t){const ps=list();return ps.reduce((k,p,i)=>Math.abs(p.t-t)<Math.abs(ps[k].t-t)?i:k,0)}
function setSeries(key,p=current()){series=key;choose(nearest(p.t))}
for(const k of ['lag','residual'])$(k).onclick=()=>setSeries(k)
for(const k of ['raw','start','fixed'])$(k).onclick=()=>{mode=k;audition()}
$('prev').onclick=()=>spot>=0?spotAt(spot-1):choose(selected-1)
$('next').onclick=()=>spot>=0?spotAt(spot+1):choose(selected+1)
$('plot').onclick=e=>choose(nearest((e.offsetX-62)/Math.max(1,$('plot').clientWidth-78)*job.a.seconds))
$('loop').onchange=()=>{if(node)node.loop=$('loop').checked}
$('play').onclick=async()=>{
 if(node){stop();return}
 if(!data)return
 const n=ticket
 try{
  context??=new AudioContext()
  await context.resume()
  if(n!==ticket||!data||busy||node)return
  const b=context.createBuffer(2,data.left.length,job.a.rate)
  b.copyToChannel(data.left,0);b.copyToChannel(data.right,1)
  node=context.createBufferSource();node.buffer=b;node.loop=$('loop').checked
  const g=context.createGain();g.gain.value=.55;node.connect(g);g.connect(context.destination)
  node.onended=stop;node.start();put('play',tr('Ⅱ  Stop','Ⅱ  停止'))
 }catch{stop();alertText('failed')}
}
for(const k of ['report','output'])$(k).onclick=()=>run(async tick=>{
 const audio=k==='output',blob=await delivery(job,!!example,audio,Number($('gain').value),tick)
 tick(1,1)
 const link=document.createElement('a')
 link.download='DriftSlate-'+(example?'Practice-':'')+(audio?'Aligned':'Report')+'.zip'
 link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
},true)
new ResizeObserver(()=>{if(job){plot();waveform()}}).observe($('plot'))
new ResizeObserver(()=>{if(job)waveform()}).observe($('waves'))
const swatch={clear:'#51cdb1',review:'#ffc264',blocked:'#ff726e',quiet:'#465765'}
const localRow=(time)=>bound(Math.floor((time-job.sweep.lo)*5),0,job.sweep.rows.length-1)
function spotAt(k){
 if(!job?.sweep)return
 spot=bound(k,0,job.sweep.rows.length-1)
 update()
}
function flagAt(i){
 const flag=job?.sweep?.events[i]
 if(flag)spotAt(flag.focus)
}
function refreshSweep(){
 const v=job.sweep
 $('inspection').hidden=!v
 if(!v)return
 const {counts,events,rows}=v
 const hold=events.filter(g=>g.group==='blocked')
 put('scanBadge',hold.length?tr('Blocked ranges  ','停止範囲  ')+hold.length:tr('Windows  ','区間数  ')+rows.length)
 $('scanBadge').classList.toggle('issue',!!hold.length)
 $('eventTools').hidden=!events.length
 $('events').replaceChildren(new Option(tr('Jump to a flag','目印に移動'),'-1'),...events.map((e,i)=>new Option((i+1)+' / '+events.length+'  ·  '+stamp(e.from)+'  ·  '+t(e.state),String(i))))
 $('events').options[0].disabled=true
 for(const [id,s] of Object.entries({clear:tr('Clear','一致'),quiet:tr('Quiet','静音'),review:tr('Unclear','不明'),block:tr('Blocked','停止')})){
  const kind=id==='block'?'blocked':id
  put(id+'Count',s+' '+counts[kind])
  $(id+'Count').style.setProperty('--color',swatch[kind])
 }
 $('strip').setAttribute('aria-label',tr('Inspect time in A','A の試聴位置'))
 $('strip').setAttribute('aria-valuemax',String(rows.length-1))
}
function drawStrip(){
 if(!job?.sweep)return
 const {w,h,ctx,path,label}=canvas('strip')
 if(w<20)return
 const {rows}=job.sweep
 const x=t=>bound(6+(w-12)*t/job.a.seconds,6,w-6)
 const p=current(),t=p.t
 for(const tone of ['quiet','clear','review','blocked']){
  ctx.fillStyle=swatch[tone]
  for(let i=0;i<rows.length;){
   if(rows[i].group!==tone){i++;continue}
   let j=i+1
   while(j<rows.length&&rows[j].group===tone)j++
   const start=x(rows[i].from),end=x(rows[j-1].to)
   ctx.fillRect(start,9,Math.max(tone==='blocked'?3:1,end-start),tone==='blocked'?20:15)
   i=j
  }
 }
 ctx.fillStyle='#fff'
 path(x(t),3,x(t),31,'#fff',2)
 ctx.beginPath();ctx.moveTo(x(t)-4,2);ctx.lineTo(x(t)+4,2);ctx.lineTo(x(t),8);ctx.fill()
 const ticks=w>580?6:3
 for(let i=0;i<=ticks;i++){
  const at=job.a.seconds*i/ticks
  label(stamp(at).slice(0,-3),x(at),h-6,dim,!i?'left':i===ticks?'right':'center')
 }
}
function updateSweep(){
 const v=job.sweep
 if(!v)return
 const p=current(),idx=spot>=0?spot:localRow(p.t),r=v.rows[idx]
 const outside=p.t<v.lo||p.t>=v.hi
 const choice=outside?-1:v.events.findIndex(g=>idx>=g.firstIndex&&idx<g.endIndex)
 $('events').value=String(choice)
 const past=v.events.findLastIndex(g=>g.endIndex<=idx),future=v.events.findIndex(g=>g.firstIndex>idx)
 for(const [id,k] of [['past',past],['future',future]]){
  $(id).disabled=k<0
  $(id).onclick=()=>flagAt(k)
 }
 const el=$('region'),flag=v.events[choice]
 const target=flag||r
 const label=t(target.state)
 const desc=stamp(target.from)+' — '+stamp(target.to)+'  ·  '+label+(target.delta==null?'':'  '+sign(target.delta*1000)+' ms')
 el.textContent=outside?tr('Outside the shared range','重複範囲外'):desc;el.style.color=outside||swatch[target.group]==='#465765'?dim:swatch[target.group]
 $('strip').setAttribute('aria-valuenow',String(idx))
 $('strip').setAttribute('aria-valuetext',stamp(p.t)+' '+el.textContent)
 drawStrip()
}
$('events').onchange=()=>flagAt(Number($('events').value))
$('strip').onclick=e=>{
 const w=$('strip').clientWidth,t=(e.offsetX-6)/Math.max(1,w-12)*job.a.seconds
 spotAt(localRow(t))
}
$('strip').onkeydown=e=>{
 if(!job?.sweep)return
 const i=spot>=0?spot:localRow(current().t),end=job.sweep.rows.length-1
 const v={ArrowRight:i+1,ArrowLeft:i-1,ArrowUp:i+1,ArrowDown:i-1,Home:0,End:end,PageUp:i+25,PageDown:i-25}
 if(Object.hasOwn(v,e.key)){e.preventDefault();spotAt(v[e.key])}
}
new ResizeObserver(drawStrip).observe($('strip'))
