const tagName=(sprite,i)=>'#'+(i+1)+' '+(sprite.tags[i].name||'—')
const frameID=i=>'F'+String(i+1).padStart(3,'0')
const spanLabel=(a,b)=>frameID(a)+(a===b?'':' → '+frameID(b))
function overlaps(sprite,tag,frames){
 const others=sprite.tags.map((t,i)=>i).filter(i=>i!==tag&&frames.some(f=>sprite.tags[i].low<=f&&sprite.tags[i].high>=f))
 if(!others.length)return ''
 return others.length+tr(' overlapping tag(s)',' 件のタグとコマを共有')+' · '+others.slice(0,4).map(i=>tagName(sprite,i)).join(' / ')+(others.length>4?' …':'')
}
function orderNotice(tag){
 if(!tag)return ''
 const actions=[]
 if(tag.dir>=2)actions.push(tr('Ping-pong · first leg only','往復の片道のみ'))
 if(tag.repeat)actions.push(tr('Repeat field ','反復値 ')+tag.repeat)
 return actions.join(' · ')
}
function drawScope(){
 const {order,settings:{tag},sprite,full}=job
 const a=order[0],b=order.at(-1)
 const title=tag!=null?tagName(sprite,tag):a===0&&b===full.length-1?tr('All frames','全コマ'):tr('Custom','任意の区間')
 put('pass',title+'   /   '+spanLabel(a,b))
 const spare=full.length-order.length,delta=sum(full)-sum(sprite.original)
 put('impact',(job.settings.keep?tr('Length locked','全長固定')+'   ·   ':'')+(spare?spare+tr(' outside holds preserved',' コマは範囲外で長さを維持')+'   ·   ':'')+tr('File length ','全体 ')+(delta>0?'+':'')+delta+' ms')
 const changed=order.filter(k=>full[k]!==sprite.original[k])
 const shared=spare||tag!=null?overlaps(sprite,tag,changed):''
 put('shared',[orderNotice(sprite.tags[tag]),shared?tr('Changed holds · ','長さが変わるコマあり · ')+shared:''].filter(Boolean).join('   /   '))
}
function pickRange(sprite,ms,current){
 const dl=$('actions'),list=$('tagList'),n=sprite.frames.length
 const [a,b]=current?.range??[0,n-1]
 const opt=(label,v)=>new Option(label,v)
 list.replaceChildren(opt(tr('All frames','全コマ')+'   /   '+spanLabel(0,n-1),'all'),...sprite.tags.map((x,i)=>{
  const o=opt(tagName(sprite,i)+'   /   '+spanLabel(...(x.dir%2?[x.high,x.low]:[x.low,x.high]))+(x.dir>=2?'   ↔':''),String(i))
  o.disabled=x.dir>3
  return o
 }),opt(tr('Custom range','任意の区間'),'custom'))
 list.value=current?.tag!=null?String(current.tag):a===0&&b===n-1?'all':'custom'
 const first=$('first'),last=$('last'),keep=$('keep')
 keep.checked=!!current?.keep
 first.max=last.max=n
 first.value=a+1;last.value=b+1
 let choice=null,proposed=null
 put('rangeNote',current?t('newScope'):tr('The WAV is shorter than the full timeline minimum. Choose up to ','全コマを収めるには音声が短いため、範囲を選んでください。最大 ')+ms+tr(' frames.',' コマ。'))
 function update(){
  const from=first.valueAsNumber-1,to=last.valueAsNumber-1
  const tag=/^\d+$/.test(list.value)?Number(list.value):null
  proposed=null
  try{
   need([from,to].every(v=>number(v,0,n-1)),'range')
   const hold=sum(sprite.original.slice(Math.min(from,to),Math.max(from,to)+1))
   keep.disabled=hold>ms
   if(keep.disabled)keep.checked=false
   put('keepHint',keep.disabled?tr('Needs a WAV of at least ','必要な WAV の長さ ')+hold+' ms':tr('Out follows In. Later frames keep their file start times.','開始に合わせて終了が動き、後続コマの開始時刻を維持します。'))
   const c=scoped(from,to,keep.checked?hold:ms,tag)
   c.keep=keep.checked
   const {order,local,plan}=prepare(sprite,ms,c)
   const limit=plan.starts.at(-1)
   put('sample',spanLabel(from,to)+'   /   '+order.length+' '+tr('frames','コマ')+'   ·   '+sum(local)+' → '+limit+' ms')
   put('overlap',[orderNotice(sprite.tags[tag]),overlaps(sprite,tag,order),!c.keep&&limit<ms?tr('Out capped at ','終了上限 ')+limit+' ms':''].filter(Boolean).join('   /   '))
   put('rangeError','')
   proposed=c
  }catch(e){
   put('sample','—');put('overlap','');put('keepHint','');put('rangeError',e.message==='room'?tr('Choose fewer frames. Max for this WAV is ','この WAV で指定できる最大コマ数 ')+ms:t(e.message))
  }
  $('apply').disabled=!proposed
 }
 keep.onchange=update
 first.oninput=last.oninput=()=>{list.value='custom';update()}
 list.onchange=()=>{
  if(list.value!=='custom'){
   const [x,y]=list.value==='all'?[0,n-1]:tagRange(sprite.tags[Number(list.value)])
   first.value=x+1;last.value=y+1
  }
  update()
 }
 $('flip').onclick=()=>{const x=first.value;first.value=last.value;last.value=x;first.oninput()}
 $('noRange').onclick=()=>dl.close()
 $('apply').onclick=()=>{if(proposed){choice=proposed;dl.close()}}
 update()
 return new Promise(resolve=>{
  dl.onclose=()=>resolve(choice)
  dl.showModal()
 })
}
$('range').onclick=async()=>{
 halt()
 const next=await pickRange(job.sprite,job.sound.ms,job.settings)
 if(next)change(next)
}
const id=i=>frameID(job.order[i])
let job,selected=0,head=0,busy=false,original=false,undo=[],redo=[]
function warn(code){
 $('problem').hidden=!code
 if(code){put('problem',t(code));$('problem').scrollIntoView({block:'nearest'})}
}
function language(){
 document.documentElement.lang=ja?'ja':'en'
 put('lang',tr('日本語','English'))
 for(const x of document.querySelectorAll('[data-t]'))x.textContent=t(x.dataset.t)
 if(job){halt();render()}
}
$('lang').onclick=()=>{warn();ja=!ja;language()}
$('guide').onclick=()=>{
 halt()
 const p=['how1','how2','scopeTip','how3','how4'].map(k=>{const x=document.createElement('p');x.textContent=t(k);return x})
 $('body').replaceChildren(...p);$('help').showModal()
}
$('done').onclick=()=>$('help').close()
async function run(action,importing=false){
 if(busy)return
 halt();busy=true;warn()
 $('wait').showModal()
 try{await action()}catch(e){
  if(importing)put('fileError',t(e.message));else warn(e.message)
 }finally{$('wait').close();busy=false}
}
$('wait').oncancel=e=>e.preventDefault()
async function load(data,practice){
 const result=await setup(data[0],data[1],data[2],data[3],pickRange)
 result.all=await compose(result.sprite,data[2])
 result.example=practice;result.grid=!!data[2]
 if(practice){
  result.settings={pins:[[0,0],[4,300],[12,1260],[16,1600]],locks:[4],min:1}
  Object.assign(result,prepare(result.sprite,result.sound.ms,result.settings))
 }
 job=result;original=false;buffer=null;selected=practice?4:0
 head=job.plan.starts[selected];live=-1;zoom=1;origin=0;undo=[];redo=[]
 $('loop').checked=false
 rebuildFilm();render()
}
function rebuildFilm(){
 job.frames=job.order.map(i=>job.all[i]);live=-1
 const film=$('film')
 const nodes=job.frames.map((f,i)=>{
  const b=document.createElement('button'),c=surface(56,40),ctx=c.getContext('2d'),k=Math.min(56/f.width,40/f.height)
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(f,(56-f.width*k)/2,(40-f.height*k)/2,f.width*k,f.height*k)
  b.append(document.createElement('b'),c,document.createElement('span'))
  b.onclick=()=>choose(i);b.dataset.index=i;return b
 })
 film.replaceChildren(...nodes);film.scrollLeft=0
}
function practice(){return run(()=>load(demoBytes.map(s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))),true))}
$('demo').onclick=practice
function choose(i,seek=false){
 if(!job||i<0||i>=job.frames.length||busy)return
 halt();selected=i;warn()
 if(seek){const v=(original?job.plan.before:job.plan.starts)[i];head=Math.min(job.sound.ms,v);center();if(v>head)warn('late')}
 render()
}
function timeUI(){
 $('time').value=head
 put('pin',selected===0?tr('Set In','開始を設定'):tr('Pin ','固定 ')+id(selected)+' → '+head)
 graph()
}
function render(){
 const {sprite,sound,settings,plan,frames}=job
 const {starts,holds,before,changed}=plan
 const {pins,locks,min}=settings
 const edges=original?before:starts
 drawScope()
 const n=frames.length,end=starts[n]
 const fixed=new Set(locks),pinned=new Set(pins.map(([i])=>i))
 for(const x of ['in','out','time'])$(x).max=sound.ms
 $('out').disabled=!!settings.keep
 $('in').max=settings.keep?sound.ms-sum(job.local):sound.ms
 $('in').value=starts[0];$('out').value=end;$('min').value=min
 put('case',job.example?tr('PRACTICE','練習'):tr('YOUR FILES','手元のデータ'))
 put('lesson',job.example&&job.order.length===16&&job.order[0]===0?tr('Two impacts at 300 and 1260 ms. Compare Original and Retimed. Compare the hold on F005.','打撃音は 300 と 1260 ms。変更前と調整後を再生して比較。F005 の長さに注目。'):sprite.w+' × '+sprite.h+'  /  '+sound.rate+' Hz  /  '+sound.ms+' ms   ·   '+(job.grid?tr('External PNG preview. Confirm frame order.','PNG 表示。順序を確認してください。'):tr('Approximate cel preview. Check your copy in Aseprite.','セルの簡易表示。エディタで確認してください。')))
 put('view',t(original?'before':'after'))
 for(const k of ['before','after'])$(k).setAttribute('aria-pressed',String((k==='before')===original))
 put('hits',sound.hits.length+tr(' hit candidates',' 件の音候補'))
 $('snap').disabled=!sound.hits.length
 put('info',tr('Pick a frame, click its sound, then pin. Time is in ms. ','コマを選び、波形をクリックして開始位置を固定します。単位は ms。')+
 (original&&before[n]!==end?tr('Preview stops at Out. The original ends at ','終了欄で停止。変更前の終端は ')+before[n]+' ms.':tr('One pass. Diamonds mark target times.','片道再生。◆ は調整後の目標時刻。')))
 put('summary',changed+' / '+n+tr(' holds changed',' コマの長さを変更'))
 const film=$('film')
 for(const [i,b] of [...film.children].entries()){
  b.className=[i===selected?'active':'',pinned.has(i)?'marked':'',fixed.has(i)?'fixed':'',holds[i]!==job.local[i]?'changed':''].join(' ')
  b.setAttribute('aria-pressed',String(i===selected))
  b.firstChild.textContent=id(i)+(pinned.has(i)?' ◆':'')
  b.lastChild.textContent=(fixed.has(i)?'= ':'')+(original?job.local[i]:holds[i])+' ms'
  b.title=id(i)+'  '+edges[i]+'–'+edges[i+1]+' ms'
 }
 const target=film.children[selected],box=target.getBoundingClientRect(),strip=film.getBoundingClientRect()
 if(box.left<strip.left||box.right>strip.right)film.scrollLeft+=box.left-strip.left-strip.width/2+box.width/2
 const names=sprite.tags.filter(x=>x.low<=job.order[selected]&&x.high>=job.order[selected]).map(x=>x.name).join(' · ')
 put('selection',id(selected)+(names?'  ·  '+names.slice(0,36):''))
 put('delta',job.local[selected]+' → '+holds[selected]+' ms   /   '+tr('start ','開始 ')+edges[selected])
 $('left').disabled=selected===0;$('right').disabled=selected===n-1
 $('drop').disabled=!selected||!pinned.has(selected)
 $('lock').setAttribute('aria-pressed',String(fixed.has(selected)))
 put('lock',t(fixed.has(selected)?'unlock':'lock'))
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 put('span',starts[0]+' – '+end+' ms   ·   '+(end-starts[0])+' ms')
 $('pins').replaceChildren(...pins.map(([i,ms])=>{
  const b=document.createElement('button')
  b.textContent=(i===n?t('out'):id(i))+'   /   '+ms+' ms'
  if(i===selected)b.className='active'
  b.onclick=()=>{if(i!==n)choose(i);stepTo(ms)}
  return b
 }))
 showPose(selected);timeUI()
}
function change(c,dir=0){
 halt()
 try{
  const next=prepare(job.sprite,job.sound.ms,c)
  if(JSON.stringify(job.settings)!==JSON.stringify(c)){
   if(dir<0){redo.push(job.settings);undo.pop()}
   else{
    if(undo.length>=96)undo.shift()
    undo.push(job.settings)
    if(dir>0)redo.pop();else redo=[]
   }
   const switched=job.order.join()!==next.order.join()
   job.settings=c;Object.assign(job,next)
   if(switched){selected=0;head=job.plan.starts[0];zoom=1;origin=0;rebuildFilm()}
  }
  original=false;warn()
 }catch(e){warn(e.message)}
 render()
}
$('undo').onclick=()=>{if(undo.length)change(undo.at(-1),-1)}
$('redo').onclick=()=>{if(redo.length)change(redo.at(-1),1)}
$('reset').onclick=()=>change({...job.settings,...basic(job.frames.length,job.settings.keep?sum(job.local):job.sound.ms)})
function target(i,value){
 const c=alter(job.settings,'pin',i,value)
 if(c.keep&&i===0){
  if(!number(value,0,job.sound.ms-sum(job.local))){warn('length');render();return}
  c.pins.at(-1)[1]=value+sum(job.local)
 }
 change(c)
}
$('pin').onclick=()=>target(selected,head)
$('drop').onclick=()=>change(alter(job.settings,'remove',selected))
$('lock').onclick=()=>change(alter(job.settings,'lock',selected))
$('in').onchange=()=>target(0,$('in').valueAsNumber)
$('out').onchange=()=>change(alter(job.settings,'pin',job.frames.length,$('out').valueAsNumber))
$('min').onchange=()=>change(alter(job.settings,'min',0,$('min').valueAsNumber))
$('left').onclick=()=>choose(selected-1)
$('right').onclick=()=>choose(selected+1)
$('jump').onclick=()=>choose(selected,true)
for(const k of ['before','after'])$(k).onclick=()=>{halt();original=k==='before';render();poseAt(head)}
$('export').onclick=()=>{
 if(!job||busy)return
 halt()
 try{
  const blob=deliver(job,job.example,guide)
  const link=document.createElement('a');link.download='CelTether-'+(job.example?'Practice':'Retimed')+'.zip'
  link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }catch{warn('unsafe')}
}
