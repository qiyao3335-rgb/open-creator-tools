let ja=navigator.language.toLowerCase().startsWith('ja'), parts=[],index=0,cfg={},job=null,solution=null
let working=false,aborted=false,mode='wipe',wipe=.53,drag=null,stamp=0,ref=null,trial=null,delta=null,shown=null,zoomAt=[.5,.5],zoom=2,uniform=null,paired=null
const tr=(en,jp)=>ja?jp:en,put=(id,s)=>get(id).textContent=s
const fmt=v=>v.toLocaleString('en-US'),kb=v=>(v/1000).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1}),byte=v=>fmt(v)+tr(' bytes',' バイト')
const qname=q=>q===100?'PNG':'JPEG '+q,cur=()=>parts[index],choice=()=>solution?.chosen[index],out=get('display'),ctx=out.getContext('2d',{alpha:false})
const localize=[...document.querySelectorAll('[data-ja]')].map(el=>[el,el.textContent])
const options=(id,pairs)=>get(id).replaceChildren(...pairs.map(([v,s])=>new Option(s,String(v))))
options('floor',Q.map(q=>[q,'Q '+q]))
get('floor').value='64'
function language(){
 document.documentElement.lang=ja?'ja':'en'
 put('lang',tr('日本語','English'))
 for(const [el,en] of localize)el.textContent=tr(en,el.dataset.ja)
 options('pin',[[0,tr('Auto','自動')],[100,tr('PNG only','PNG 固定')],...Q.map(q=>[q,tr('Min Q ','最低 Q ')+q])])
 put('about',tr('PNG prevents new compression loss after scaling. JPEG settings are browser hints. No OCR, account, connection or uploader. See Guide.txt for limits.','PNG 固定は拡縮後の追加劣化を防ぎます。JPEG 品質値はブラウザへの指示値です。OCR・アカウント・ネット接続・投稿機能はありません。制限は Guide.txt へ。'))
 put('fine',tr('Images · reader · JSON · CSV','画像・縦読みプレビュー・JSON・CSV'))
 if(parts.length){renderList();renderPlan()}
}
function renderList(){
 put('count',parts.length)
 put('project',cfg.practice?tr('Night Post · Practice','Night Post · 練習'):tr('Local episode','自分の画像'))
 put('dimensions',tr('Max ','上限 ')+cfg.width+' × '+cfg.height+' px')
 const nav=get('pages')
 nav.replaceChildren(...parts.map((p,i)=>{
  const el=document.createElement('button')
  el.className='row';el.title=p.name
  el.innerHTML='<img alt=""><div><em></em><b></b><small></small></div><span class="tag"></span>'
  el.querySelector('img').src=p.thumb
  el.querySelector('em').textContent=number(i)
  el.onclick=()=>{index=i;drag=null;zoomAt=[.5,.5];renderPlan()}
  return el
 }))
}
function updateOrder(){
 for(const [i,el] of [...get('pages').children].entries()){
  const p=parts[i],c=solution?.chosen[i]
  const bad=solution?.invalid.includes(i)
  el.className='row'+(index===i?' current':'')+(bad?' bad':'')
  el.setAttribute('aria-pressed',i===index?'true':'false')
  el.querySelector('b').textContent=c?(bad?'! ':'')+qname(c.q):'—'
  el.querySelector('small').textContent=c?kb(c.bytes)+' kB':'—'
  el.querySelector('.tag').textContent=(p.boost?'★':'')+(p.rect?'▣':'')+(p.pin?'◆':'')
 }
}
function move(dir){
 const j=index+dir
 if(working||j<0||j>=parts.length)return
 ;[parts[index],parts[j]]=[parts[j],parts[index]];index=j
 renderList();renderPlan()
 get('pages').children[index].scrollIntoView({block:'nearest',inline:'nearest'})
}
function budget(){
 const total=get('total').valueAsNumber,each=get('limit').valueAsNumber,floor=Number(get('floor').value)
 check(whole(total,1,200000)&&whole(each,1,10000),tr('Enter whole kB. Total 1–200000, each 1–10000.','整数 kB で合計 1〜200000、各画像 1〜10000 を入力。'))
 return {cap:total*1000,limit:each*1000,floor}
}
function blocked(s){
 put('issue',s);get('issue').hidden=!s
 get('save').disabled=!!s||!solution?.ok
 get('status').className=s?'bad':''
 put('status',s?tr('Blocked','超過・要確認'):tr('Fits','上限内'))
}
function compareText(head,body){
 const b=document.createElement('b');b.textContent=head
 get('compare').replaceChildren(b,document.createTextNode(body))
}
function renderPlan(){
 for(const k of ["floor","pin","boost","audit","worst","against","clear","prev","next"])get(k).disabled=!parts.length
 if(!parts.length)return
 const p=cur(),no=number(index)
 put('sel',no);put('position',no);put('source',p.name);get('source').title=p.name
 const edges=tr({end:'end',hard:'height cut',flat:'flat cut'},{end:'末尾',hard:'高さで分割',flat:'単色部で分割'})
 put('details',p.w+' × '+p.h+' · y '+p.y+' · '+edges[p.edge])
 get('pin').value=p.pin;get('boost').checked=p.boost
 get('prev').disabled=!index;get('next').disabled=index===parts.length-1
 get('clear').disabled=!p.rect
 put('guardnote',p.rect?tr('12× box · ','12倍範囲 · ')+(p.rect[2]-p.rect[0])+' × '+(p.rect[3]-p.rect[1])+' px':tr('Protect a speech bubble with a 12× box.','セリフ部分を指定すると誤差の重みが12倍。'))
 solution=null;job=null;get('bar').replaceChildren()
 try{job=budget();solution=plan(parts,job.cap,job.limit,job.floor)}
 catch(e){
  get("audit").disabled=true;blocked(e.jp&&ja?e.jp:e.message)
  for(const id of ['spent','of','percent','formats','remain','compression','compare'])put(id,'—')
  updateOrder();loadPreview();return
 }
 const s=solution,c=choice(),png=s.chosen.filter(k=>k.q===100).length
 put('compression',qname(c.q)+' · '+kb(c.bytes)+' kB');get('compression').title=byte(c.bytes)
 put('spent',kb(s.bytes));get('spent').title=byte(s.bytes);put('of','/ '+fmt(job.cap/1000)+' kB')
 put('percent',(100*s.bytes/job.cap).toFixed(1)+'%')
 put('formats',png+' PNG · '+(parts.length-png)+' JPEG')
 put('remain',s.ok?tr(kb(job.cap-s.bytes)+' kB left','残り '+kb(job.cap-s.bytes)+' kB'):tr('Minimum plan','最小構成'))
 const bar=get('bar');bar.className=s.ok?'':'over'
 bar.style.gap=parts.length>24?'0':'1px'
 for(const [i,v] of s.chosen.entries()){
  const item=document.createElement('i')
  item.style.width=(100*v.bytes/Math.max(s.bytes,job.cap))+'%'
  item.className=i===index?'selected':v.q===100?'png':''
  item.title=number(i)+' · '+qname(v.q)+' · '+byte(v.bytes);bar.append(item)
 }
 if(!s.ok){
  const total=Math.ceil(s.base/1000),each=Math.ceil(s.limitMin/1000)
  compareText(tr('Minimum at these settings','現在の設定に必要な下限'),tr(total+' kB total · '+each+' kB per file','合計 '+total+' kB ・1枚 '+each+' kB'))
  blocked((s.invalid.length?tr('Over per-file cap: ','個別上限超過 ')+s.invalid.slice(0,6).map(number).join(', ')+(s.invalid.length>6?'…':'')+'. ':'')+(s.base>job.cap?tr('Over total by ','合計超過 ')+byte(s.base-job.cap)+'. ':'')+tr('Relax a lock or lower quality.','個別指定や下限を緩めてください。'))
 }else{
  blocked('')
  const uni=s.common
  if(uni&&uni.loss>0){
   const pct=(100*(1-s.loss/uni.loss)).toFixed(1)
   compareText(tr(pct+'% less weighted error','加重誤差 '+pct+'% 減'),tr('vs. best uniform JPEG Q'+uni.q+' that fits ('+kb(uni.bytes)+' kB).','上限内の最良の一律 JPEG Q'+uni.q+'（'+kb(uni.bytes)+' kB）比。'))
  }else compareText(s.loss===0?tr('No added pixel error','追加の画素誤差なし'):tr('No uniform JPEG fits','一律 JPEG では条件外'),tr('Minimum here: ','現在の最小合計 ')+kb(s.base)+' kB · '+tr('Inspect text in Loupe.','拡大して確認。'))
 }
 updateOrder();loadPreview()
}
function fit(){
 const board=get('board'),frame=get('frame')
 if(cur()&&mode==='zoom'&&solution){
  const w=Math.max(4,Math.floor((board.clientWidth-42)/2)*2),h=Math.max(4,board.clientHeight-40)
  if(out.width!==w||out.height!==h){out.width=w;out.height=h}
  frame.style.width=w+'px';frame.style.height=h+'px'
  return
 }
 if(cur()&&(out.width!==cur().w||out.height!==cur().h)){out.width=cur().w;out.height=cur().h}
 const k=Math.min((board.clientWidth-44)/out.width,(board.clientHeight-40)/out.height)
 frame.style.width=Math.max(1,Math.round(k*out.width))+'px'
 frame.style.height=Math.max(1,Math.round(k*out.height))+'px'
}
new ResizeObserver(()=>{fit();if(mode==='zoom')paint()}).observe(get('board'))
async function loadPreview(){
 const p=cur(),opt=choice()?.value||p.options[0]
 const other=solution?.common?.chosen[index].value
 if(shown===opt&&paired===other){paint();return}
 const ticket=++stamp
 shown=opt;paired=other;uniform=ref=trial=delta=null;out.width=p.w;out.height=p.h;fit();paint()
 try{
  const a=canvas(p.w,p.h),b=canvas(p.w,p.h)
  const aa=await decoded(p.options[0].blob,a)
  if(ticket!==stamp)return
  const bb=await decoded(opt.blob,b)
  if(ticket!==stamp)return
  if(other&&other!==opt){
   const u=canvas(p.w,p.h)
   await decoded(other.blob,u);if(ticket!==stamp)return
   uniform=u.canvas
  }else if(other)uniform=b.canvas
  ref=a.canvas;trial=b.canvas
  const d=canvas(p.w,p.h),img=d.createImageData(p.w,p.h)
  for(let i=0;i<aa.length;i++)img.data[i]=i%4===3?255:Math.abs(aa[i]-bb[i])*6
  d.putImageData(img,0,0);delta=d.canvas
  paint()
 }catch(e){if(ticket===stamp){shown=null;blocked(tr('Preview failed. Reload.','プレビューに失敗。再読込してください。'))}}
}
function paint(){
 if(!cur())return
 const {w,h,rect}=cur(),line=get('cursor'),box=get('protect')
 for(const e of get('modes').children){
  const on=e.dataset.mode===mode
  e.classList.toggle('on',on);e.setAttribute('aria-pressed',String(on))
 }
 const compare=mode==='zoom'||mode==='wipe'
 const switchable=!!solution?.common&&compare
 get('against').disabled=!switchable
 const baseline=switchable&&get('against').checked
 get('testPair').style.visibility=switchable?'visible':'hidden'
 put('refname',tr('Compare to Q','一律 Q')+(solution?.common?.q||'')+tr(' instead',' と比較'))
 get('scale').hidden=mode!=='zoom';put('scale',zoom+'×')
 get('worst').disabled=!choice()?.value.total
 fit()
 const lhs=baseline?'Q'+solution.common.q:tr('Reference','基準画像')
 const hints={
  wipe:lhs+tr('   ←   drag to compare   →   Output','   ←   ドラッグで比較   →   出力'),
  guard:tr('Drag over lettering · one 12× box per slice','文字をドラッグして指定・各画像に1か所・重み12倍'),
  zoom:lhs+tr(' / Output · drag to pan · ',' / 出力・ドラッグで移動・')+'x '+Math.round(zoomAt[0]*(w-1))+'  y '+Math.round(zoomAt[1]*(h-1)),
  delta:tr('Absolute RGB difference ×6 · black = unchanged','RGB 差の絶対値 ×6・黒は変化なし')
 }
 put('hint',!solution?tr('Reference only · check limits','基準画像のみ・上限を確認'):hints[mode])
 line.style.display=mode==='wipe'&&solution?'block':'none'
 line.style.left=(wipe*100)+'%'
 out.style.cursor=({wipe:'ew-resize',guard:'crosshair',zoom:'move',delta:'default'})[mode]
 const r=drag?.kind==='guard'?drag.rect:rect
 if(r&&mode!=='zoom'&&mode!=='delta'){
  Object.assign(box.style,{display:'block',left:r[0]*100/w+'%',top:r[1]*100/h+'%',width:(r[2]-r[0])*100/w+'%',height:(r[3]-r[1])*100/h+'%'})
 }else box.style.display='none'
 if(!ref)return
 ctx.imageSmoothingEnabled=false
 if(!solution){ctx.drawImage(ref,0,0,ref.width,ref.height,0,0,out.width,out.height);return}
 const left=baseline&&uniform?uniform:ref
 if(mode==='zoom'){
  const cw=out.width/2,hh=out.height
  const x=Math.round(cw/2-zoomAt[0]*w*zoom),y=Math.round(hh/2-zoomAt[1]*h*zoom)
  ctx.fillStyle='#35394b';ctx.fillRect(0,0,out.width,hh)
  for(const [i,img] of [left,trial].entries()){
   ctx.save();ctx.beginPath();ctx.rect(i*cw,0,cw,hh);ctx.clip()
   ctx.drawImage(img,i*cw+x,y,w*zoom,h*zoom)
   ctx.restore()
  }
  ctx.fillStyle='#ffce45';ctx.fillRect(cw-1,0,2,hh)
 }else if(mode==='wipe'){
  const x=Math.round(w*wipe);ctx.drawImage(trial,0,0)
  if(x)ctx.drawImage(left,0,0,x,h,0,0,x,h)
 }else ctx.drawImage(mode==='guard'?ref:delta,0,0)
}
function point(e){
 const r=out.getBoundingClientRect()
 return [clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1)]
}
function pointer(e){
 if(!cur())return
 const [x,y]=point(e)
 if(mode==='zoom'&&drag?.id===e.pointerId){
  zoomAt=[clamp(drag.start[0]-(x-drag.x)*out.width/zoom/cur().w,0,1),clamp(drag.start[1]-(y-drag.y)*out.height/zoom/cur().h,0,1)]
  paint();return
 }
 if(!drag||drag.id!==e.pointerId||drag.part!==cur())return
 if(mode==='wipe')wipe=x
 if(mode==='guard'){
  const {w,h}=cur(),a=drag.x,b=drag.y
  drag.rect=markBox([Math.min(a,x)*w,Math.min(b,y)*h,Math.max(a,x)*w,Math.max(b,y)*h],w,h)
 }
 paint()
}
out.onpointerdown=e=>{
 if(!cur()||working||!e.isPrimary||e.button!==0)return
 const [x,y]=point(e)
 out.setPointerCapture(e.pointerId);drag={id:e.pointerId,x,y,kind:mode,part:cur(),start:zoomAt.slice()};pointer(e)
}
out.onpointermove=pointer
out.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 pointer(e);const r=drag;drag=null
 if(mode==='guard'&&r.part===cur()&&r.rect){cur().rect=r.rect;mode='wipe';renderPlan()}else paint()
}
out.onpointercancel=()=>{drag=null;paint()}
get('modes').onclick=e=>{if(e.target.dataset.mode){drag=null;mode=e.target.dataset.mode;paint()}}
get('clear').onclick=()=>{cur().rect=null;renderPlan()}
get('pin').onchange=()=>{cur().pin=Number(get('pin').value);renderPlan()}
get('boost').onchange=()=>{cur().boost=get('boost').checked;renderPlan()}
get('prev').onclick=()=>move(-1);get('next').onclick=()=>move(1)
get('floor').onchange=renderPlan
for(const k of ['total','limit'])get(k).oninput=renderPlan
get('guide').onclick=()=>get('help').showModal()
get('lang').onclick=()=>{ja=!ja;language()}
for(const b of document.querySelectorAll('.dismiss'))b.onclick=()=>b.closest('dialog').close()
function progress(i,n,f){
 if(aborted)throw Object.assign(Error('Cancelled'),{aborted:true})
 get('progress').value=(i+f)/n
 put('done',Math.min(n,i+1)+' / '+n+'   ·   '+Math.floor(100*(i+f)/n)+'%')
}
get('busy').oncancel=e=>{e.preventDefault();aborted=true}
get('stop').onclick=()=>{aborted=true}
async function run(title,fn){
 if(working)return
 working=true;aborted=false;drag=null
 put('task',title);progress(0,1,0);get('busy').showModal()
 try{await fn()}catch(e){
  if(!e.aborted){
   put('message',(ja&&e.jp?e.jp:e.message)+' '+tr('No file was written.','保存は行われていません。'))
   get('busy').close();get('error').showModal()
  }
 }finally{working=false;get('busy').close()}
}
function openArt(files,settings){
 return run(tr('Measuring real encodes…','実際の圧縮サイズを測定中…'),async()=>{
  const next=await analyze(files,settings,progress)
  parts=next;cfg=settings;index=cfg.practice?1:0;mode='wipe';wipe=.53;zoomAt=[.5,.5]
  get('against').checked=false;get('total').value=cfg.practice?450:20000;get('limit').value=2000;get('floor').value='64'
  renderList();get('pages').scrollTop=0;get('pages').scrollLeft=0;renderPlan()
 })
}
function sample(){
 const files=examples.map((s,i)=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],'Night Post '+number(i)+'.png',{type:'image/png'}))
 return openArt(files,{width:800,height:1280,seek:true,practice:true})
}
get('sample').onclick=()=>parts.length?get('reset').showModal():sample()
get('confirm').onclick=()=>{get('reset').close();sample()}
/*PRO*/
get('import').onclick=()=>get('setup').showModal()
get('pick').onclick=()=>{
 if(get('width').reportValidity()&&get('height').reportValidity()){get('files').value='';get('files').click()}
}
get('files').onchange=()=>{
 const files=[...get('files').files];if(!files.length)return
 get('setup').close();get('files').value=''
 openArt(files,{width:get('width').valueAsNumber,height:get('height').valueAsNumber,seek:get('seek').checked,practice:false})
}
/*END*/
get('save').onclick=()=>{
 if(working||!solution?.ok)return
 renderPlan()
 if(!solution?.ok)return
 run(tr('Verifying the ZIP…','書き出す画像を再検証中…'),async()=>{
  const blob=await kit(parts,job,solution,cfg,progress)
  const url=URL.createObjectURL(blob),a=document.createElement('a')
  a.href=url;a.download='InkQuota-'+(cfg.practice?'Practice':'Episode')+'.zip';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
 })
}
language();renderPlan();sample()
get('against').onchange=paint
get('scale').onclick=()=>{zoom=zoom===1?2:zoom===2?4:1;paint()}
get('worst').onclick=()=>{
 const v=choice()?.value
 if(!v?.total)return
 const nx=Math.ceil(cur().w/CELL)
 zoomAt=[clamp(((v.worst%nx)+.5)*CELL/cur().w,0,1),clamp((Math.floor(v.worst/nx)+.5)*CELL/cur().h,0,1)]
 mode='zoom';get('against').checked=false;paint()
}
out.onkeydown=e=>{
 if(!cur()||!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault()
 const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
 if(mode==='zoom'){zoomAt=[clamp(zoomAt[0]+x*.025,0,1),clamp(zoomAt[1]+y*.025,0,1)]}
 if(mode==='wipe')wipe=clamp(wipe+x*.025,0,1)
 paint()
}
function matrix(){
 if(!solution)return
 const all=[100,...Q]
 put('legend',tr('Gold = current choice. Dim = below floor or excluded by a lock. Red = over the individual cap. Choose a row number to inspect the slice.','黄は採用、薄い文字は品質や固定の条件外、赤は個別上限超過。番号を選ぶと画像を確認できます。'))
 const table=get('rows');table.replaceChildren()
 const head=table.createTHead().insertRow()
 for(const label of ['#',tr('Plan','配分'),...all.map(q=>q===100?'PNG':'Q'+q)]){
  const el=document.createElement('th');el.textContent=label;head.append(el)
 }
 const body=table.createTBody(),totals=all.map(()=>0)
 for(const [i,p] of parts.entries()){
  const row=body.insertRow(),b=document.createElement('button')
  b.textContent=number(i)
  b.onclick=()=>{index=i;zoomAt=[.5,.5];get('matrix').close();renderPlan();get('pages').children[i].scrollIntoView({block:'nearest',inline:'nearest'})}
  row.insertCell().append(b)
  const v=solution.chosen[i]
  row.insertCell().textContent=fmt(v.bytes)
  for(const [j,c] of p.options.entries()){
   const el=row.insertCell();el.textContent=fmt(c.bytes);totals[j]+=c.bytes
   if(c.q===v.q)el.classList.add('chosen')
   if(c.q!==100&&c.q<Math.max(job.floor,p.pin))el.classList.add('dim')
   if(c.bytes>job.limit)el.classList.add('over')
  }
 }
 const foot=table.createTFoot().insertRow()
 foot.insertCell().textContent='Σ'
 for(const n of [solution.bytes,...totals]){
  const el=foot.insertCell();el.textContent=fmt(n)
  if(n>job.cap)el.classList.add('over')
 }
 put('foot',tr('Column totals ignore locks. Only Plan applies both limits and locks. Image cap ','各候補列の合計は固定条件を無視します。配分列で制限と指定を反映。各画像 ')+byte(job.limit)+tr(' · total ',' ・ 合計 ')+byte(job.cap)+(solution.ok?'':tr(' · blocked, minimum shown',' ・ 超過のため最小案を表示')))
 get('matrix').showModal()
}
get('audit').onclick=matrix
