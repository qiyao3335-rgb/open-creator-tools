let tool='select',sel=null,gesture=null
const move=()=>state.moves[side],pose=()=>move().frames[frame]
const picked=()=>sel?pose()[sel.k]?.[sel.i]:null
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
function snapshot(){return C.copy({moves:state.moves,ref:state.ref,side,frame,sel})}
function record(s){
 history.push(s)
 if(history.length>64)history.shift()
 future=[];dirty=true
}
function commit(fn,seek=false){
 const prev=snapshot()
 try{
  fn();C.validate(move())
  record(prev);refresh(seek)
 }catch(e){restoreState(prev);error(e)}
}
function restoreState(s){
 state.moves=s.moves;state.ref=s.ref;side=s.side;frame=s.frame;sel=s.sel;tool='select'
 refresh(false)
}
function undo(dir){
 if(gesture)return
 const from=dir?future:history,to=dir?history:future
 if(from.length){to.push(snapshot());restoreState(from.pop());dirty=true}
}
function refresh(seek=true){
 pause()
 viewRef=false
 grid=C.sweep(state.moves,state.edge)
 baseline=state.ref?C.sweep(state.ref,state.edge):null
 diff=C.delta(grid,baseline)
 if(!baseline)changes=false
 if(seek)clock=C.proof(grid,state.g,state.d)
 else clock=grid.sides[side].poses[frame].t+(side?state.d:0)
 drawMap();inspect();desk()
 if(dirty)$('pitch').textContent=t($('load')?'introPro':'introDemo')
}
function choose(i,j,keep=false){
 pause();viewRef=false;side=i;frame=j;tool='select'
 if(!keep||!picked())sel=pose().hit.length?{k:'hit',i:0}:pose().hurt.length?{k:'hurt',i:0}:null
 clock=grid.sides[side].poses[frame].t+(side?state.d:0)
 inspect();desk()
}
function boxGrid(){
 const {w,h}=move(),u=C.pad(w),v=C.pad(h)
 const z=Math.min(872/(w+2*u),550/(h+2*v))
 return {z,X:(900-w*z)/2,Y:(580-h*z)/2,w,h,u,v}
}
function paintEdit(){
 const b=$('edit'),c=b.getContext('2d'),m=move(),f=pose(),{z,X,Y,w,h,u,v}=boxGrid()
 const col=color[side+1]
 solid(c,0,0,900,580,'#111928')
 solid(c,X-u*z,Y-v*z,(w+2*u)*z,(h+2*v)*z,'#213049')
 solid(c,X,Y,w*z,h*z,'#304058')
 let j=1
 while(j*z<16)j*=2
 for(let x=0;x<=w;x+=j)rule(c,X+x*z,Y,X+x*z,Y+h*z,'#b4bfc91f',1)
 for(let y=0;y<=h;y+=j)rule(c,X,Y+y*z,X+w*z,Y+y*z,'#b4bfc91f',1)
 stamp(c,art[side],m,frame,X,Y,z)
 const a=X+f.ox*z,d=Y+f.oy*z
 rule(c,a,0,a,580,'#f0faf766',1);rule(c,0,d,900,d,'#f0faf766',1)
 for(const k of ['hurt','hit'])f[k].forEach(([x,y,b,e],i)=>{
  const l=X+x*z,r=Y+y*z,active=sel?.k===k&&sel.i===i
  solid(c,l,r,b*z,e*z,k==='hit'?col+'55':col+'15')
  c.setLineDash(k==='hurt'?[10,7]:[]);c.strokeStyle=active?'#ffe494':col;c.lineWidth=active?4:2;c.strokeRect(l,r,b*z,e*z);c.setLineDash([])
  if(active){solid(c,l+b*z-8,r+e*z-8,16,16,'#ffe494')}
 })
 rule(c,a-13,d,a+13,d,'#fff',3);rule(c,a,d-13,a,d+13,'#fff',3)
 label(c,'+  '+f.ox+', '+f.oy,16,24,19,'#d3deed')
}
function freshRail(){
 const m=move(),z=$('rail').scrollLeft
 $('rail').innerHTML=m.frames.map((f,i)=>'<button data-frame="'+i+'" aria-pressed="'+(i===frame)+'"><span>'+String(i+1).padStart(2,'0')+'</span><canvas width="160" height="94"></canvas><em>'+f.ticks+' t</em><i class="'+(f.hit.length?'armed':'')+'"></i></button>').join('')
 $('rail').querySelectorAll('[data-frame]').forEach((b,i)=>{
  const k=b.querySelector('canvas').getContext('2d'),q=Math.min(150/m.w,90/m.h)
  stamp(k,art[side],m,i,(160-m.w*q)/2,(94-m.h*q)/2,q)
  b.onclick=()=>choose(side,i)
 })
 $('rail').scrollLeft=z
 const active=$('rail').children[frame],rail=$('rail'),a=active.getBoundingClientRect(),r=rail.getBoundingClientRect()
 if(a.left<r.left)rail.scrollLeft+=a.left-r.left
 if(a.right>r.right)rail.scrollLeft+=a.right-r.right+2
}
function fields(id,items,apply){
 $(id).innerHTML=items.map(([k,name,v,lo,hi])=>'<label>'+name+'<input id="'+k+'" type="number" step="1" min="'+lo+'" max="'+hi+'" value="'+v+'"></label>').join('')
 for(const [k,,v,lo,hi] of items)$(k).onchange=()=>{
  const n=$(k).valueAsNumber
  if(!C.int(n,lo,hi)){$(k).value=v;note(t('range'));return}
  if(n!==v)apply(k,n)
 }
}
function desk(){
 const m=move(),f=pose(),u=C.pad(m.w),v=C.pad(m.h)
 $('frameNo').textContent='AB'[side]+'   /   '+t('frameName')+' '+(frame+1)+' / '+m.frames.length
 $('source').textContent=m.w+' × '+m.h+' px'
 $('duration').textContent=C.count(m)+' t'
 for(const i of [0,1])$('side'+i).setAttribute('aria-pressed',side===i)
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 $('copy').disabled=!frame
 $('coverage').innerHTML=['hit','hurt'].map(k=>{
  const n=m.frames.filter(p=>p[k].length).length
  return '<div><b>'+t(k==='hit'?'attack':'body')+'　'+n+' / '+m.frames.length+'</b><div>'+m.frames.map(p=>'<i style="flex:'+p.ticks+';background:'+(p[k].length?color[side+1]:'#303e52')+'"></i>').join('')+'</div>'+(n?'':'<small>'+t(k==='hit'?'noAttack':'noHurt')+'</small>')+'</div>'
 }).join('')
 freshRail()
 fields('framefields',[['ticks',t('ticks'),f.ticks,1,30],['ox','Origin X',f.ox,-u,m.w+u],['oy','Origin Y',f.oy,-v,m.h+v]],(k,n)=>commit(()=>{f[k]=n}))
 paintFields()
}
function paintFields(){
 const m=move(),f=pose(),u=C.pad(m.w),v=C.pad(m.h)
 for(const k of ['hit','hurt','select'])$(k).setAttribute('aria-pressed',tool===k)
 $('edit').style.cursor=tool==='select'?'move':'crosshair'
 const html=['hit','hurt'].map(k=>f[k].map((r,i)=>'<button data-kind="'+k+'" data-i="'+i+'" aria-pressed="'+(sel?.k===k&&sel.i===i)+'">'+t(k==='hit'?'attack':'body')+' '+(i+1)+'</button>').join('')).join('')
 $('shapes').innerHTML=html||'<span>'+t('noBox')+'</span>'
 $('shapes').querySelectorAll('button').forEach(b=>b.onclick=()=>{sel={k:b.dataset.kind,i:+b.dataset.i};tool='select';paintFields()})
 const r=picked()
 $('remove').disabled=!r;$('carry').disabled=!r||frame+1===m.frames.length
 fields('rectfields',r?[['rx','X',r[0],-u,m.w+u-r[2]],['ry','Y',r[1],-v,m.h+v-r[3]],['rw','W',r[2],1,m.w+u-r[0]],['rh','H',r[3],1,m.h+v-r[1]]]:[],(k,n)=>commit(()=>{r['xywh'.indexOf(k[1])]=n}))
 paintEdit()
}
function addBox(k,r,f=pose()){
 C.need(f[k].length<4,'boxes')
 f[k].push(r);sel={k,i:f[k].length-1}
}
function tight(){
 const m=move(),q=m.start+frame,{w,h}=m
 const data=Pixels.crop(state.images[side],q%m.cols*w,Math.floor(q/m.cols)*h,w,h)
 let l=w,a=h,r=-1,b=-1
 for(let i=0;i<w*h;i++)if(data[i*4+3]){
  const x=i%w,y=Math.floor(i/w)
  l=Math.min(l,x);a=Math.min(a,y);r=Math.max(r,x);b=Math.max(b,y)
 }
 C.need(r>=0,'ink')
 addBox('hurt',[l,a,r+1-l,b+1-a]);tool='select'
}
function pointer(e){
 const r=$('edit').getBoundingClientRect(),{z,X,Y,w,h,u,v}=boxGrid()
 const x=((e.clientX-r.left)*900/r.width-X)/z,y=((e.clientY-r.top)*580/r.height-Y)/z
 return {x:clamp(Math.floor(x),-u,w+u-1),y:clamp(Math.floor(y),-v,h+v-1),u,v,w,h,rx:x,ry:y,z}
}
function drag(e){
 if(!gesture||e.pointerId!==gesture.id)return
 const {x,y,u,v,w,h}=pointer(e),{from,op,a,b}=gesture,r=picked()
 if(op==='move'){
  r[0]=clamp(from[0]+x-a,-u,w+u-from[2]);r[1]=clamp(from[1]+y-b,-v,h+v-from[3])
 }else if(op==='resize'){
  r[2]=clamp(from[2]+x-a,1,w+u-from[0]);r[3]=clamp(from[3]+y-b,1,h+v-from[1])
 }else{
  r[0]=Math.min(a,x);r[1]=Math.min(b,y);r[2]=Math.abs(x-a)+1;r[3]=Math.abs(y-b)+1
 }
 paintEdit()
}
function finish(e,cancel=false){
 if(!gesture||e.pointerId!==gesture.id)return
 const g=gesture
 if(!cancel)drag(e)
 gesture=null
 if(cancel){restoreState(g.snap);return}
 tool='select'
 if(g.op==='draw'||String(picked())!==String(g.from)){record(g.snap);refresh(false)}else paintFields()
}
function bindDesk(){
 for(const k of ['hit','hurt','select'])$(k).onclick=()=>{tool=k;paintFields()}
 for(const i of [0,1])$('side'+i).onclick=()=>choose(i,Math.min(frame,state.moves[i].frames.length-1))
 $('copy').onclick=()=>commit(()=>{const f=pose(),s=move().frames[frame-1];f.hit=C.copy(s.hit);f.hurt=C.copy(s.hurt);sel=null;tool='select'})
 $('tight').onclick=()=>commit(tight)
 $('remove').onclick=()=>commit(()=>{pose()[sel.k].splice(sel.i,1);sel=null})
 $('carry').onclick=()=>commit(()=>{const k=sel.k,r=picked().slice();addBox(k,r,move().frames[frame+1]);frame++;tool='select'})
 for(const k of ['ticks','anchor'])$(k==='ticks'?'alltime':'allanchor').onclick=()=>commit(()=>{
  const f=pose();move().frames.forEach(p=>{if(k==='ticks')p.ticks=f.ticks;else{p.ox=f.ox;p.oy=f.oy}})
 })
 $('undo').onclick=()=>undo(false);$('redo').onclick=()=>undo(true)
 const el=$('edit')
 el.onpointerdown=e=>{
  if(e.button!==0||gesture||busy)return
  pause();el.focus({preventScroll:true})
  const {x,y,z,rx,ry}=pointer(e),f=pose(),snap=snapshot()
  let op='draw'
  if(tool!=='select'){
   try{addBox(tool,[x,y,1,1])}catch(er){error(er);return}
  }else{
   let r=picked()
   if(r&&Math.abs(rx-r[0]-r[2])*z<16&&Math.abs(ry-r[1]-r[3])*z<16)op='resize'
   else{
    const contains=q=>q&&x>=q[0]&&x<q[0]+q[2]&&y>=q[1]&&y<q[1]+q[3]
    if(!contains(r)){
     sel=null
     for(const k of ['hurt','hit'])f[k].forEach((q,i)=>{if(contains(q))sel={k,i}})
    }
    if(!picked()){paintFields();return}
    op='move'
   }
  }
  gesture={id:e.pointerId,op,snap,a:x,b:y,from:picked().slice()}
  el.setPointerCapture(e.pointerId);paintEdit()
 }
 el.onpointermove=drag;el.onpointerup=e=>finish(e);el.onpointercancel=e=>finish(e,true);el.onlostpointercapture=e=>finish(e,true)
 el.onkeydown=e=>{
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(gesture||!picked())return
  if(dir){
   e.preventDefault();commit(()=>{const q=picked();q[0]+=dir[0];q[1]+=dir[1]})
  }else if(e.key==='Delete')$('remove').click()
 }
}
