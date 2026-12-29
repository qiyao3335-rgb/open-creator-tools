function note(text){
 const box=$('message');box.textContent=text;box.hidden=false
 clearTimeout(note.id);note.id=setTimeout(()=>box.hidden=true,3800)
}
function reason(e){
 const code=e?.code||e?.message
 if(String(code).startsWith('png'))return t('png')
 return t(code==='boxes'?'boxesError':Object.hasOwn(words,code)?code:'read')
}
function error(e){note(reason(e))}
function download(name,blob){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download='ClashRaster-'+name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
async function work(fn){
 if(busy||gesture)return
 busy=true;document.body.setAttribute('aria-busy','true');pause();note(t('preparing'))
 try{await fn()}catch(e){error(e)}
 finally{busy=false;document.body.removeAttribute('aria-busy')}
}
function lang(){
 document.documentElement.lang=ja?'ja':'en'
 document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
 $('lang').textContent=ja?'English':'日本語'
 $('origin').textContent=(state.practice?t('sample'):t('local'))+'   /   60 Hz'
 $('pitch').textContent=state.preset&&!dirty?t('intro'):t($('load')?'introPro':'introDemo')
 $('notes').innerHTML=[1,2,3,4].map(i=>'<h3>'+t('info'+i)+'</h3><p>'+t('body'+i)+'</p>').join('')
}
function loadSet(input,practice=false){
 C.pair(input.moves)
 if(input.ref)C.pair(input.ref)
 const sheets=input.images.map(canvasOf)
 state=input;art=sheets;state.practice=practice;state.preset=practice
 history=[];future=[];dirty=false;gesture=null;tool='select';changes=false;side=0
 frame=practice?3:0;sel=pose().hit.length?{k:'hit',i:0}:pose().hurt.length?{k:'hurt',i:0}:null
 showBoxes=true;$('message').hidden=true
 lang();refresh()
}
function setCell(g,d){
 state.g=clamp(g,0,state.edge);state.d=clamp(d,-24,24)
 pause();clock=C.proof(nowGrid(),state.g,state.d);inspect()
}
let start=0,refTime=0,anim
function loop(time){
 if(!running)return
 const [a,b]=C.timeRange(nowGrid().sides,state.d)
 const next=a+(start-a+Math.floor((time-refTime)*.06*Number($('speed').value)))%(b-a+1)
 if(next!==clock){clock=next;repaint()}
 anim=requestAnimationFrame(loop)
}
function pause(){running=false;cancelAnimationFrame(anim);$('play').textContent='▶'}
function selectTime(n){
 const [a,b]=C.timeRange(nowGrid().sides,state.d)
 pause();clock=clamp(n,a,b);repaint()
}
function contactDialog(){
 const el=$('touch')
 function render(){
  const curr=nowGrid(),{g,d}=state
  const {a,b,out}=C.pairs(curr.sides,g,d,clock)
  const [lo,hi]=C.timeRange(curr.sides,d)
  $('touchTime').textContent=t(viewRef?'base':'current')+'  /  '+signed(clock)+' t'
  $('touchPrev').disabled=clock<=lo;$('touchNext').disabled=clock>=hi
  $('touchStart').textContent=t(C.read(curr,g,d).tick===null?'closeUp':'jump')
  arena($('zoom').getContext('2d'),curr,clock,viewRef,true)
  $('touchHelp').textContent=t(viewRef?'lockRef':'toBox')
  const list=$('contacts')
  list.replaceChildren();list.scrollTop=0
  if(!out.length)list.textContent=t('noPairs')
  for(const {side:i,attack,hurt,area:[x,y,w,h]} of out){
   const row=document.createElement('div')
   row.className='boxrow'
   function labelBox(index,k,id){
    const btn=document.createElement('button'),j=index?b:a
    btn.textContent='AB'[index]+' ['+(j+1)+']   '+t(k==='hit'?'attack':'body')+' '+(id+1)
    btn.dataset.side=index;btn.disabled=viewRef
    btn.onclick=()=>{
     el.close();choose(index,j);sel={k,i:id};paintFields()
     $('edit').focus({preventScroll:true});$('edit').scrollIntoView({block:'center'})
    }
    row.append(btn)
   }
   labelBox(i,'hit',attack);row.append('→');labelBox(1-i,'hurt',hurt)
   const size=document.createElement('small')
   size.textContent='('+x+', '+y+')   '+w+' × '+h+' px'
   row.append(size);list.append(row)
  }
 }
 $('details').onclick=()=>{pause();render();el.showModal();el.scrollTop=0}
 $('closeTouch').onclick=()=>el.close()
 $('touchPrev').onclick=()=>{selectTime(clock-1);render()}
 $('touchNext').onclick=()=>{selectTime(clock+1);render()}
 $('touchStart').onclick=()=>{setCell(state.g,state.d);render()}
}
function boot(){
 for(const name of ['click','keydown','pointerdown'])document.addEventListener(name,e=>{
  if(busy||gesture&&e.target!==$('edit')){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&gesture){finish({pointerId:gesture.id},true);return}
  if(document.querySelector('dialog[open]')||gesture||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();undo(e.shiftKey||e.key.toLowerCase()==='y')}
 })
 $('lang').onclick=()=>{ja=!ja;lang();drawMap();inspect();desk();$('message').hidden=true}
 $('guide').onclick=()=>{pause();$('help').showModal()}
 $('dismiss').onclick=()=>$('help').close()
 $('reset').onclick=()=>{if(!dirty&&state.preset||confirm(t($('load')?'replaceAll':'replaceDemo')))loadSet(Bots.pair(),true)}
 $('play').onclick=()=>{
  if(running)return pause()
  running=true;start=clock;refTime=performance.now();$('play').textContent='Ⅱ';anim=requestAnimationFrame(loop)
 }
 $('speed').onchange=()=>{start=clock;refTime=performance.now()}
 $('prev').onclick=()=>selectTime(clock-1);$('next').onclick=()=>selectTime(clock+1)
 $('tick').oninput=e=>selectTime(+e.target.value)
 $('jump').onclick=()=>setCell(state.g,state.d)
 $('boxes').onclick=()=>{showBoxes=!showBoxes;inspect()}
 $('edge').onchange=()=>{state.edge=+$('edge').value;state.g=Math.min(state.g,state.edge);refresh()}
 for(const id of ['gap','delay'])$(id).onchange=()=>{
  const el=$(id)
  if(!C.int(el.valueAsNumber,+el.min,+el.max)){note(t('range'));inspect();return}
  setCell(+$('gap').value,+$('delay').value)
 }
 const plot=$('plot')
 const pick=e=>{
  const r=plot.getBoundingClientRect()
  setCell(Math.floor((e.clientX-r.left)/r.width*grid.cols),C.MAX-Math.floor((e.clientY-r.top)/r.height*grid.rows))
 }
 plot.onpointerdown=e=>{if(e.button===0){plot.focus({preventScroll:true});plot.setPointerCapture(e.pointerId);pick(e)}}
 plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))pick(e)}
 plot.onkeydown=e=>{
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
  if(dir){e.preventDefault();setCell(state.g+dir[0],state.d+dir[1])}
 }
 $('compare').onclick=()=>{viewRef=!viewRef;setCell(state.g,state.d)}
 $('changes').onclick=()=>{changes=!changes;drawMap();inspect()}
 $('seek').onclick=()=>{
  const n=C.idx(grid,state.g,state.d)
  for(let i=1;i<=grid.wins.length;i++){
   const j=(n+i)%grid.wins.length
   if(diff.values[j]){setCell(j%grid.cols,Math.floor(j/grid.cols)-C.MAX);break}
  }
 }
 $('reference').onclick=()=>{
  pause()
  if(!baseline||confirm(t('replaceRef'))){
   changes=false;commit(()=>state.ref=C.copy(state.moves),true);note(t('pinned'))
  }
 }
 $('kit').onclick=()=>work(async()=>{
  try{const capture=await proofImage();const data=await Kit.exportSet(state,capture);download('Kit.zip',data);note(t('sent'))}
  catch{throw Error('exportError')}
 })
 contactDialog();bindDesk();loadSet(Bots.pair(),true)
}
