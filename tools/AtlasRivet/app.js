'use strict'
const $=id=>document.getElementById(id)
const main=document.querySelector('main'),fullEdition=@PRO
let ja=navigator.language.startsWith('ja'),m,idx=0,li=0,at=0,run=0,only=false,overlay=false,flat=false,source,target,busy=false
const T=(en,jp)=>ja?jp:en
const say=(id,t)=>$(id).textContent=t
const txt=(tag,s,cls='')=>{const n=document.createElement(tag);n.textContent=s;n.className=cls;return n}
const button=(tip,fun,sel=false)=>{const e=txt('button','');e.title=tip;e.onclick=fun;e.setAttribute('aria-current',sel);return e}
const short=n=>Number(n.toFixed(3)),term=n=>n>0?'+'+short(n):String(short(n))
const delta=p=>'Δ X '+term(p.dx)+'    Y '+term(p.dy)+' px'
const simple=p=>p.blank?T('Empty','空画像'):p.rep?T('Scale','倍率'):!p.exact?T('Repaint','差異'):!p.unique?T('Copies','重複'):p.offset?T('Offset','ずれ'):T('Exact','一致')
const active=()=>m.lanes[li],key=()=>active().lane.series[at],row=()=>m.rows[idx]
const tell=s=>say('status',s)
const message=e=>{let s=e.message||String(e);if(/^png/.test(s))s=T('Check PNG format, integrity and size. ','PNG の形式・破損・サイズをご確認ください。')+s;return s}
function manual(){
 const en=[
 '1   Open both PNG sheets and their matching .png.meta files, then select one or more text .anim clips. The left sheet must be the version the clips used. A Demo runs the sample only.',
 '2   Pick a key or a source. Both sprites share a pivot cross and scale. Overlay adds the original to the right. Offsets use the visible bounds center in old pixels, right and up positive. Alignment is never corrected. Play previews the selected path only, without effects or transforms.',
 '3   Exact checks trimmed RGBA, ignoring invisible RGB. Accept exact only approves unique, nonempty matches with unchanged offset and PPU. Compare repaints, duplicates, pivots and scale one at a time. The % is a rough similarity, not a probability. Picking pins a target and rematches unlocked rows. Release a locked target on its row first.',
 '4   Report ZIP includes a reusable Pairs.json. Plans require identical sheets and metadata. Approvals always reset. To export copies, accept all pairs including uncertain ones only after inspection. Unchanged references alone produce reports only.',
 '5   In a disposable test branch, ensure the new sheet with correct IDs is present, keep existing .anim.meta files, and replace only the intended .anim contents. Check the clips in Unity. No edits to prefabs, controllers, events, other assets or .meta. Missing GUIDs cannot be recovered without backups.',
 'Synthetic practice uses the same names in the wrong order. Check the three-pixel shift, recolored hull and duplicate pose. Sample files are for this exercise only. See Guide.txt for formats and limits.'
 ]
 const jp=[
 '1   旧・新それぞれの PNG と対応する .png.meta、テキスト形式の .anim を読み込みます。旧画像にはクリップ作成時の版を指定します。Demo は内蔵サンプル専用です。',
 '2   キーか元画像を選択します。十字がピボットです。重ねると右に元画像が重なります。ずれは可視範囲の中心を元画像のピクセルで表示します。右と上が正で、自動補正はしません。再生は選択したパスだけの簡易表示です。',
 '3   一致判定は透明な外周と完全透明部分の RGB を除く RGBA を比較します。一括承認は重複・空画像・位置ずれ・PPU 変更を除く一致のみです。% は類似度の目安です。候補を選ぶと固定し、それ以外を再計算します。他の固定先を使うには元の行で解除してください。',
 '4   レポートの Pairs.json は同じシートとメタデータで再利用できます。承認は保存しません。すべての候補を確認・承認してからコピーを出力します。参照変更がない場合はレポートのみです。',
 '5   バックアップを取り、検証用の複製で新シートの ID を確認します。元の .anim.meta を残し、対応する .anim の中身だけを差し替え、Unity 上で再生を確認してください。他のファイル、イベント、プレハブ、コントローラーは変更しません。',
 '練習では同名の絵が入れ替わっています。3 px のずれ、機体の色違い、同じ絵の重複を探してください。練習素材は形式確認用です。制限は Guide.txt をご覧ください。'
 ]
 $('manualText').replaceChildren(...(ja?jp:en).map(v=>txt('p',v)))
}
function language(){
 document.documentElement.lang=T('en','ja')
 for(const el of document.querySelectorAll('[data-ja]')){
  el.dataset.en??=el.textContent
  el.textContent=T(el.dataset.en,el.dataset.ja)
 }
 for(const el of document.querySelectorAll('[data-ph]')){
  el.dataset.def??=el.placeholder;el.placeholder=T(el.dataset.def,el.dataset.ph)
 }
 say('lang',T('日本語','English'));manual()
}
function atlas(image){
 const c=document.createElement('canvas');c.width=image.w;c.height=image.h
 c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(image.rgba.buffer,image.rgba.byteOffset,image.rgba.byteLength),image.w,image.h),0,0)
 return c
}
function thumb(s,old=false,slot='default'){
 if(s){s.thumbs??=new Map();if(s.thumbs.has(slot))return s.thumbs.get(slot)}

 const c=document.createElement('canvas');c.width=c.height=88
 if(!s)return c
 const q=c.getContext('2d'),z=84/Math.max(s.w,s.h)
 q.imageSmoothingEnabled=false
 q.drawImage(old?source:target,s.x,s.top,s.w,s.h,(88-s.w*z)/2,(88-s.h*z)/2,s.w*z,s.h*z)
 s.thumbs.set(slot,c)
 return c
}
function paint(){
 if(!m||main.hidden)return
 const r=key()?.r
 const w=$('left').clientWidth,h=$('left').clientHeight
 if(!w||!h)return
 const a=r?.s,b=r?.pick.b
 const measure=(s,x)=>Math.max(Math.abs(x?s.px:s.py),Math.abs(1-(x?s.px:s.py)))*(x?s.w:s.h)/s.ppu
 const z=r?Math.min((w-22)/2/Math.max(measure(a,true),measure(b,true)),(h-6)/2/Math.max(measure(a,false),measure(b,false))):1
 for(const [id,s] of [['left',a],['right',b]]){
  const el=$(id),q=el.getContext('2d')
  el.width=w*2;el.height=h*2;q.scale(2,2)
  const dx=Math.floor(w/2),dy=Math.floor(h/2)
  function draw(sprite,img,alpha){
   const width=sprite.w*z/sprite.ppu,height=sprite.h*z/sprite.ppu
   q.globalAlpha=alpha;q.imageSmoothingEnabled=false
   q.drawImage(img,sprite.x,sprite.top,sprite.w,sprite.h,dx-width*sprite.px,dy-height*(1-sprite.py),width,height)
   q.globalAlpha=1
  }
  if(r){
   q.fillStyle='#aea1df50';q.fillRect(dx,0,.5,h);q.fillRect(0,dy,w,.5)
   draw(s,id==='left'?source:target,1)
   if(id==='right'&&overlay)draw(a,source,.49)
   for(const k of [3,1]){
    q.fillStyle=k===3?'#10101b':id==='left'?'#e9dfff':'#9affeb'
    q.fillRect(dx-7,dy-k/2,14,k);q.fillRect(dx-k/2,dy-7,k,14)
   }
  }
  say(id+'N',s?s.name:key().null?T('Null key','空のキー'):T('Other sheet','別のシート'))
  say(id+'D',s?s.w+'×'+s.h+'   ·   '+s.ppu+' PPU':'—')
  $(id+'N').title=s?s.name+' / '+s.id+' / pivot ('+s.px+', '+s.py+')':''
 }
}
function pairList(){
 const find=$('find').value.trim().toLowerCase(),list=[]
 for(const r of m.rows){
  const {s,pick:p}=r
  if(only&&r.ok||find&&![s.name,s.id,p.b.name,p.b.id].some(v=>v.toLowerCase().includes(find)))continue
  const a=button(s.name+' → '+p.b.name+' / '+r.uses.length+' keys',()=>jump(r),idx===r.i)
  const info=txt('span','')
  info.append(txt('b',s.name),txt('em','→ '+p.b.name))
  a.dataset.i=r.i
  a.append(thumb(s,true),info,txt('i',r.ok?'✓':r.chosen?'◆':simple(p),r.ok||p.safe?'mint':'amber'))
  list.push(a)
 }
 $('pairs').replaceChildren(...(list.length?list:[txt('p',T('No matches','該当なし'),'small')]))
}
function choiceList(playing=false){
 const r=row(),find=playing?'':$('seek').value.trim().toLowerCase(),list=[]
 const taken=new Map(m.rows.filter(x=>x!==r&&(x.ok||x.chosen)).map(x=>[x.pick.b.i,x.s.name]))
 const sorted=r?r.opts.slice().sort((a,b)=>Number(b===r.pick)-Number(a===r.pick)||b.weight-a.weight||a.b.i-b.b.i):[]
 for(const p of (playing?sorted.slice(0,6):sorted)){
  const s=p.b,hold=taken.get(s.i),same=r.s.name===s.name
  if(find&&!s.name.toLowerCase().includes(find)&&!s.id.includes(find))continue
  const a=button(s.name+' / '+s.id+' / '+delta(p)+(hold?' · '+hold:''),()=>op('pick',s.i),p===r.pick)
  const info=txt('span','')
  const reason=hold?T('Locked','固定')+' · '+hold:same&&!p.exact?T('Same name, different art','同名・別の絵'):simple(p)+(p.offset?'  '+delta(p):'')
  info.append(txt('b',s.name),txt('em',reason,hold?'':p.safe?'mint':'amber'))
  a.dataset.i=s.i
  a.append(thumb(s),info,txt('i',hold?'—':p.blank?'!':p.exact?'≡':'~'+Math.min(99,Math.round(p.score*100))+'%',p===r.pick?'violet':''))
  a.disabled=!!hold||playing
  list.push(a)
 }
 $('choices').replaceChildren(...(list.length?list:[txt('p',T('No targets','候補なし'),'small')]))
}
function detail(){
 const r=row(),p=r?.pick
 $('approve').disabled=!r||r.ok
 $('release').disabled=!r||!r.chosen&&!r.ok
 $('info').replaceChildren()
 if(!r){$('info').append(txt('b',T('Unchanged key','対象外のキー')),txt('p',T('No reference to the old sheet at this time.','元のシートを参照していません。')));return}
 const parts=[]
 if(p.blank)parts.push(T('Blank slice','空画像'))
 else if(p.exact)parts.push(T('Pixel match','ピクセル一致'))
 else parts.push(T('Different pixels','ピクセル差異'))
 if(p.a.copies>1||p.b.copies>1)parts.push(T('Duplicate','重複')+' ×'+p.a.copies+' → ×'+p.b.copies)
 if(p.rep)parts.push(T('PPU change','PPU 変更'))
 if(p.offset)parts.push(T('Offset','ずれ'))
 const suffix=r.ok?T('Accepted','承認済み'):r.chosen?T('Pinned','固定済み'):p.safe?T('Unique','一意'):T('Review','要確認')
 const count=r.uses.length
 $('info').append(txt('b',parts.join('  ·  ')+'   /   '+suffix,p.safe||r.ok?'mint':'amber'),txt('p',delta(p)+'    ·    '+count+T(' keys across ',' キー / ')+new Set(r.uses.map(v=>v.c)).size+T(' clips',' クリップ')+(p.offset?T('  ·  No position fix','  ·  位置補正なし'):'')))
}
function transport(){
 const {lane,c}=active(),k=key()
 const page=Math.floor(at/12)*12
 const list=[]
 for(let i=page;i<Math.min(page+12,lane.series.length);i++){
  const v=lane.series[i],r=v.r
  const a=button((r?.pick.b.name||'—')+' @ '+v.t+'s',()=>seek(li,i),i===at)
  a.append(txt('small',String(i+1)),r?thumb(r.pick.b,false,i%12):txt('b',v.null?'∅':'?'))
  if(r)a.append(txt('i','',r.ok?'mint':r.pick.safe?'violet':'amber'))
  a.setAttribute('aria-label','Key '+(i+1)+' '+(r?.pick.b.name??'—'))
  list.push(a)
 }
 $('timeline').replaceChildren(...list)
 say('play',run?T('Ⅱ Pause','Ⅱ 停止'):T('▶ Play','▶ 再生'))
 say('clock',Number(k.t).toFixed(3)+' s')
 say('place',(at+1)+' / '+lane.series.length+'   ·   '+c.fps+' fps   ·   '+T('target preview','差し替えプレビュー')+'    ·    L'+(k.line+1)+(k.r?'    ·    '+k.id+' → '+k.r.pick.b.id:''))
 $('prev').disabled=at===0;$('next').disabled=at+1===lane.series.length
 $('lane').selectedIndex=li
}
function show(follow=false){
 const v=state(m),n=m.rows.length
 say('kind',m.pack.demo?T('PRACTICE  /  Jet courier','練習用  /  ジェット便'):T('LOCAL  /  SPRITE RENDERER','ローカル  /  SPRITE RENDERER'))
 say('heading',m.pack.demo?T('Resliced flight cycle','再分割した飛行アニメ'):m.pack.a.name+' → '+m.pack.b.name)
 say('meta',m.clips.length+T(' clips',' クリップ')+'   ·   '+m.count+T(' source keys',' 個の対象キー')+'   ·   '+v.changed+T(' to relink',' 個の参照変更')+'   ·   '+(m.empty+m.other)+T(' kept aside',' 個の対象外キー'))
 say('ratio',v.approved+' / '+n+T(' accepted',' 承認済み'));say('used',v.uses+' / '+m.count+T(' keys',' キー'))
 $('bar').max=n;$('bar').value=v.approved
 $('save').disabled=!v.ready||!v.changed
 if(fullEdition){$('audit').hidden=m.pack.demo;$('audit').disabled=!v.ready}
 $('save').title=!v.changed?T('No references changed','参照変更なし'):v.ready?'':T('Accept all pairs first','全ペアの承認が必要です')
 say('remaining',(n-v.approved)+T(' left',' 残り'));say('nTargets',m.b.items.length)
 say('many',T('Accept exact','一致を承認')+'  ('+v.safe+')')
 $('many').disabled=!v.safe;$('undo').disabled=!m.history.length
 say('byname',v.trap?T('Same name ≠ same art  ·  ','同名でも絵が異なるキー  ·  ')+v.trap+T(' keys',' 個'):T('No same-name pixel conflicts','同名画像の不一致なし'))
 $('only').setAttribute('aria-pressed',only)
 pairList();choiceList();detail();transport();paint()
 if(follow){
  for(const id of ['pairs','timeline']){
   const p=$(id),e=p.querySelector('[aria-current=true]')
   if(!e)continue
   const a=p.getBoundingClientRect(),b=e.getBoundingClientRect()
   if(b.top<a.top||b.bottom>a.bottom)p.scrollTop+=b.top-a.top-10
   if(b.left<a.left||b.right>a.right)p.scrollLeft+=b.left-a.left-12
  }
  $('choices').scrollTop=0
 }
}
function pause(){
 const was=run;cancelAnimationFrame(run);run=0
 if(was&&m){$('choices').parentElement.querySelector('.foot').textContent=T('Pick to pin. Unlocked pairs will rebalance.','選択すると固定します。未固定の候補は再計算されます。');sync()}
 say('play',T('▶ Play','▶ 再生'))
}
function sync(){
 const k=key()
 idx=k.r?k.r.i:-1;$('seek').value='';show(true)
}
function seek(l,i){pause();li=l;at=i;sync()}
function jump(r){
 const use=r.uses.find(v=>v.lane===active().lane)||r.uses[0]
 seek(m.lanes.findIndex(x=>x.lane===use.lane),use.lane.series.indexOf(use.k))
}
function play(){
 if(run){pause();return}
 const {c,lane}=active(),start=performance.now()-key().t*1000
 const tick=now=>{
  const t=(now-start)/1000%c.stop
  let lo=0,hi=lane.series.length
  while(lo+1<hi){const mid=(lo+hi)>>1;if(lane.series[mid].t<=t)lo=mid;else hi=mid}
  if(lo!==at){at=lo;const k=key();idx=k.r?k.r.i:-1;transport();paint();detail();
   for(const [id,i] of [['pairs',idx]]){
    const el=$(id);el.querySelector('[aria-current=true]')?.setAttribute('aria-current',false)
    el.querySelector('[data-i="'+i+'"]')?.setAttribute('aria-current',true)
   }
   choiceList(true)
   $('choices').scrollTop=0;$('choices').parentElement.querySelector('.foot').textContent=T('Pause to compare candidates.','一時停止すると候補を比較できます。')
  }
  run=requestAnimationFrame(tick)
 }
 run=requestAnimationFrame(tick);transport()
}
function op(mode,j){
 pause()
 try{
  act(m,mode,idx,j)
  if(mode==='approve'||mode==='many'){
   const order=m.rows.slice(idx<0?0:idx+1).concat(m.rows.slice(0,idx+1)),next=order.find(x=>!x.ok)
   if(next)jump(next);else show(true)
  }else show(true)
  const v=state(m)
  tell(!v.changed?T('No ID changes. Report only.','参照変更なし。レポートのみです。'):v.ready?T('Ready. Test copies on a backup before replacing anything.','出力できます。複製環境で動作を確認してください。'):T('Review all proposed pairs. Use Undo to restore the previous assignment.','候補を確認してください。「戻す」で直前の状態に戻ります。'))
 }catch(e){tell(message(e))}
}
function save(full){
 pause()
 try{
  const data=deliver(m,full),a=document.createElement('a')
  a.download='AtlasRivet-'+(m.pack.demo?'Practice-':'')+(full?'Clips':'Report')+'.zip'
  a.href=URL.createObjectURL(data);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  tell(a.download+T(' prepared. Originals untouched.',' を作成しました。元データは変更していません。'))
 }catch(e){tell(message(e))}
}
async function load(work){
 if(busy)return
 pause();busy=true;m=null;source=target=null
 $('error').hidden=true;main.hidden=true;$('loading').hidden=false
 $('sample').disabled=true
 if(fullEdition)$('open').disabled=true
 try{
  const pack=await work()
  m=await create(pack)
  source=atlas(m.a.image);target=atlas(m.b.image)
  $('lane').replaceChildren(...m.lanes.map((x,i)=>new Option(x.c.name+' / '+(x.lane.path||T('Root','ルート')),String(i))))
  $('find').value='';$('seek').value='';only=false;overlay=false;$('mode').setAttribute('aria-pressed','false')
  li=0;at=0;main.hidden=false
  jump(m.rows[pack.demo?2:0])
  tell(m.restored?m.restored+T(' pins restored. Accept each pair again.',' 件を復元しました。再確認してください。'):pack.demo?T('Synthetic example. Start with Accept exact, then check the three exceptions.','練習用です。一致を承認してから例外の 3 件を確認してください。'):T('Files loaded locally. Verify both sheet versions before reviewing.','読み込みました。元と差し替え先の版をご確認ください。'))
 }catch(e){m=null;main.hidden=true;$('error').hidden=false;say('error',message(e))}
 finally{busy=false;$('loading').hidden=true;$('sample').disabled=false;if(fullEdition)$('open').disabled=false}
}
$('lang').onclick=()=>{pause();ja=!ja;language();if(m){show();tell(T('Check every pair before exporting.','全ペアを確認してから出力してください。'))}}
$('help').onclick=()=>{pause();$('manual').showModal()}
for(const e of document.querySelectorAll('.close'))e.onclick=()=>e.closest('dialog').close()
$('play').onclick=play
$('prev').onclick=()=>seek(li,at-1);$('next').onclick=()=>seek(li,at+1)
$('lane').onchange=e=>seek(e.target.selectedIndex,0)
$('find').oninput=()=>{pause();pairList()}
$('seek').oninput=()=>{pause();choiceList()}
$('only').onclick=()=>{pause();only=!only;show()}
$('mode').onclick=()=>{overlay=!overlay;$('mode').setAttribute('aria-pressed',overlay);paint()}
$('bg').onclick=()=>{flat=!flat;$('bg').setAttribute('aria-pressed',flat);$('stage').classList.toggle('flat',flat)}
for(const id of ['many','undo','approve','release'])$(id).onclick=()=>op(id)
$('report').onclick=()=>save(false);$('save').onclick=()=>save(true)
$('sample').onclick=()=>load(practice)
new ResizeObserver(paint).observe($('stage'))
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
language()
@INPUT
load(practice)
