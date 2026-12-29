'use strict'
{
 const dialog=$('motionBox')
 let draft=null,holds=[],focus=-1,entry=-1,seq=[],cursor=0,task=0,tick=0,loaded=false,frames=new Map(),grid=null,token=0
 const current=()=>draft.actions[focus]
 const elapsed=a=>Motions.order(a).reduce((t,i)=>t+holds[i],0)
 const gearIndex=()=>Number($('previewGear').value)
 function validated(){
  return Motions.validate(model.tiles.length,{...draft,start:entry<0?'':draft.actions[entry]?.name?.normalize('NFC')})
 }
 function error(s){
  $('motionAlert').hidden=!s
  set('motionAlert',s)
 }
 function cancelRun(){
  clearTimeout(task);task=0
  set('actionPlay',w('playClip'))
 }
 function getImage(i){
  const slot=gearIndex()
  const id=i+','+slot
  if(!frames.has(id)){
   const p=model.poses[i]
   const image=Bake.frame(model,i,p.ready?slot:-1,grid)
   const b=blank();raw(b,flip?Bake.reflect(image):image)
   frames.set(id,b)
  }
  return frames.get(id)
 }
 function showStep(scroll=false){
  const stage=$('actionStage'),i=seq[cursor]??f,img=getImage(i)
  stage.width=img.width;stage.height=img.height;stage.getContext('2d').drawImage(img,0,0)
  const p=model.poses[i],status=p.ready||p.z==='off'||gearIndex()<0?'':w('notPlaced')+'  ·  '
  set('stepLabel',status+fmt(i+1)+'   /   '+holds[i]+' ms')
  const strip=$('route')
  if(!seq.length)return
  const prev=strip.querySelector('[aria-pressed=true]')
  if(prev)press(prev,false)
  const cell=strip.children[cursor]
  if(!cell)return
  press(cell,true)
  if(scroll){
   const a=strip.getBoundingClientRect(),b=cell.getBoundingClientRect()
   if(b.left<a.left||b.right>a.right)strip.scrollLeft+=b.left-a.left-6
  }
 }
 function preview(){
  cancelRun();cursor=0
  const selected=current()
  const line=$('route')
  line.replaceChildren()
  const valid=selected&&Number.isInteger(selected.from)&&Number.isInteger(selected.to)&&selected.from>=0&&selected.to<holds.length&&selected.from<=selected.to
  seq=valid?Motions.order(selected):[]
  $('actionPlay').disabled=!seq.length
  set('rangeDetails',valid?seq.length+w('steps')+'   ·   '+elapsed(selected)+' ms':w('noRange'))
  if(!selected)make('span',w('motionHint'),line)
  for(let j=0;j<seq.length;j++){
   const i=seq[j],b=make('button','',line),img=getImage(i),c=make('canvas','',b)
   c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0)
   make('span',fmt(i+1),b);b.title=String(holds[i])+' ms'
   b.onclick=()=>{cancelRun();cursor=j;showStep()}
  }
  line.scrollLeft=0
  showStep()
 }
 function renderSummary(){
  const count=(model.items.length+1)*(model.mirror?2:1)
  const n=draft.actions.length
  set('motionCounter',n+' / 24   ·   '+L('ACTION RANGES','アクション範囲'))
  set('motionTotal',count+w('pngCount')+'   →   '+(count*(n+1))+w('motionCount'))
  set('motionPath','res://'+Motions.path(draft)+'/')
  $('addMotion').disabled=n>=24
  try{validated();error('');$('applyMotion').disabled=false}
  catch(e){error(errorText(e));$('applyMotion').disabled=true}
  const note=loaded?w('imported'):w('shareNote')
  set('motionNotice',note)
 }
 function list(){
  const root=$('motionItems'),scroll=root.scrollTop
  root.replaceChildren()
  const opts=[new Option(w('fullStrip'),'-1')]
  draft.actions.forEach((a,i)=>{
   const b=make('button','',root)
   const name=a.name||w('motionName')
   make('b',name,b);press(b,i===focus)
   const label=x=>Number.isInteger(x)?fmt(x+1):'?'
   make('small',label(a.from)+' – '+label(a.to)+'   ·   '+w(a.direction)+'   ·   '+w(a.loop?'repeatClip':'onceClip'),b)
   b.onclick=()=>{focus=i;update()}
   opts.push(new Option(name,String(i)))
  })
  $('motionStart').replaceChildren(...opts);$('motionStart').value=String(entry)
  root.scrollTop=scroll
  if(!draft.actions.length)make('p',w('noRanges'),root)
 }
 function update(){
  const a=current()
  $('motionForm').hidden=!a;$('motionEmpty').hidden=!!a
  if(a){
   $('motionName').value=a.name
   $('motionFrom').value=Number.isInteger(a.from)?a.from+1:''
   $('motionTo').value=Number.isInteger(a.to)?a.to+1:''
   $('motionFrom').max=$('motionTo').max=holds.length
   $('motionDir').value=a.direction;$('motionLoop').checked=a.loop
  }
  $('motionFolder').value=draft.folder
  list();renderSummary();preview()
  const root=$('motionItems'),b=root.children[focus]
  if(b){
   const p=root.getBoundingClientRect(),q=b.getBoundingClientRect()
   if(q.bottom>p.bottom||q.top<p.top)root.scrollTop+=q.top-p.top-3
  }
 }
 function sampleRanges(){
  if(draft.actions.length&&!window.confirm(w('resetRanges')))return
  draft.actions=[
   {name:'windup',from:0,to:2,direction:'pingpong',loop:true},
   {name:'swing',from:2,to:5,direction:'forward',loop:false},
   {name:'return',from:5,to:7,direction:'forward',loop:false}
  ]
  draft.folder='ember';focus=1;entry=1;update()
 }
 $('motionButton').onclick=()=>{
  if(busy||drag||!model)return
  stop();toast('');drawStage()
  grid=Bake.bounds(model,true);token++;loaded=false;frames.clear()
  draft=Motions.validate(model.tiles.length,model.motions)
  holds=model.poses.map(p=>p.ms)
  entry=draft.actions.findIndex(a=>a.name===draft.start)
  focus=draft.actions.length?Math.max(0,entry):-1
  $('tryRanges').hidden=!practice
  if(pro)$('importTags').hidden=practice
  const opts=[new Option(w('bodyOnly'),'-1')]
  model.items.forEach((it,i)=>{
   const label=practice?[L('Star','星'),L('Mallet','ハンマー'),L('Crystal','結晶')][i]:it.name
   opts.push(new Option(fmt(i+1)+'   ·   '+label,String(i)))
  })
  $('previewGear').replaceChildren(...opts);$('previewGear').value=String(item)
  dialog.showModal();dialog.scrollTop=0;update()
 }
 $('tryRanges').onclick=sampleRanges
 $('cancelMotion').onclick=()=>dialog.close()
 dialog.onclose=()=>{token++;cancelRun();frames.clear();draft=null;holds=[]}
 $('previewGear').onchange=()=>{frames.clear();preview()}
 $('actionPlay').onclick=()=>{
  if(task){cancelRun();return}
  if(!seq.length)return
  if(cursor===seq.length-1)cursor=0
  showStep(true)
  set('actionPlay',w('pause'))
  tick=performance.now()
  const run=()=>{
   const n=seq[cursor]
   tick+=holds[n]
   task=setTimeout(()=>{
    if(!dialog.open||!task)return
    if(cursor+1===seq.length&&!current()?.loop){cancelRun();return}
    cursor=(cursor+1)%seq.length
    showStep(true);run()
   },Math.max(1,tick-performance.now()))
  }
  run()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)cancelRun()})
 $('addMotion').onclick=$('firstRange').onclick=()=>{
  if(draft.actions.length>=24)return
  let i=1
  while(draft.actions.some(a=>a.name.toLowerCase()==='act_'+fmt(i)))i++
  const next=(current()?.to??-1)+1
  const from=Number.isInteger(next)&&next>=0&&next<holds.length?next:0
  draft.actions.push({name:'act_'+fmt(i),from,to:holds.length-1,direction:'forward',loop:model.loop})
  focus=draft.actions.length-1
  update();$('motionName').focus();$('motionName').select()
 }
 $('removeMotion').onclick=()=>{
  if(focus<0)return
  if(entry===focus)entry=-1
  else if(entry>focus)entry--
  draft.actions.splice(focus,1);focus=Math.min(focus,draft.actions.length-1)
  update()
 }
 $('motionName').oninput=e=>{current().name=e.target.value;list();renderSummary()}
 $('motionFolder').oninput=e=>{draft.folder=e.target.value;renderSummary()}
 for(const [id,key] of [['motionFrom','from'],['motionTo','to']])$(id).oninput=e=>{
  current()[key]=e.target.valueAsNumber-1;list();renderSummary();preview()
 }
 $('motionDir').onchange=e=>{current().direction=e.target.value;list();renderSummary();preview()}
 $('motionLoop').onchange=e=>{current().loop=e.target.checked;list();renderSummary();preview()}
 $('motionStart').onchange=e=>{entry=Number(e.target.value);renderSummary()}
 $('applyMotion').onclick=()=>{
  try{
   const motions=validated(),ms=holds.slice()
   dialog.close()
   change(()=>{model.motions=motions;model.poses.forEach((p,i)=>p.ms=ms[i])})
   toast(w('committedRanges'))
  }catch(e){error(errorText(e))}
 }
 if(pro){
  $('importTags').onclick=()=>{$('timingFile').value='';$('timingFile').click()}
  $('timingFile').onchange=async e=>{
   const file=e.target.files[0],now=++token
   if(!file||practice||!dialog.open)return
   cancelRun()
   try{
    Pixels.need(file.size&&file.size<=1048576,'tooLarge')
    const bytes=await file.arrayBuffer()
    if(now!==token||!dialog.open||!draft)return
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
    const result=Motions.timing(model,data)
    if(draft.actions.length&&!window.confirm(w('resetRanges')))return
    draft.actions=result.actions;holds=result.holds
    focus=0;entry=-1;loaded=true;update()
   }catch(e){
    if(now===token&&dialog.open){
     error(w('timingRefused')+' '+(e.code?errorText(e):w('timingGrid')))
    }
   }
  }
 }
}
