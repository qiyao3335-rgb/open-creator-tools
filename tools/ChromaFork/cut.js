'use strict'
function bindSelection(){
 const dlg=$('sep'),canvas=$('patch'),view=$('padView'),edge=$('rubber')
 const tools=['island','twins','include','exclude']
 let pixels,parts,op='island',drag=null,focus=0
 const caption=()=>write('stats','#'+pad(selected)+'   /   '+parts.total+' px → #'+pad(m.slots.length+1)+'    ·    '+(parts.slot.count-parts.total)+' px → #'+pad(selected))
 function switchTool(key){
  op=key
  for(const k of tools)$(k).setAttribute('aria-pressed',k===op)
  write('method',t(op+'Tip'))
 }
 function update(detail=''){
  const {marked,slot,total}=parts
  const ok=total>0&&total<slot.count
  $('apply').disabled=!ok;$('reset').disabled=!total
  caption()
  write('partStatus',(detail?detail+'    ':'')+t(ok?'moveNote':'partial'))
  const data=pixels.data
  for(let p=0;p<m.ids.length;p++)if(m.ids[p]===selected){
   put(data,p,marked[p]?0xffd36aff:0x65ead3ff)
  }
  canvas.getContext('2d').putImageData(pixels,0,0)
 }
 function zoom(){
  if(!dlg.open)return
  const mag=+$('mag').value,wide=view.clientWidth,high=view.clientHeight
  const z=mag||Math.min((wide-8)/m.w,(high-8)/m.h)
  $('mount').style.width=Math.max(1,Math.floor(m.w*z))+'px'
  $('mount').style.height=Math.max(1,Math.floor(m.h*z))+'px'
  const w=$('mount').offsetWidth,h=$('mount').offsetHeight
  view.scrollLeft=(focus%m.w+.5)*w/m.w-wide/2
  view.scrollTop=(Math.floor(focus/m.w)+.5)*h/m.h-high/2
 }
 function openCut(exercise=false){
  if(!selected||m.slots.length>=255||m.slots[selected-1].count<2)return
  parts=patchSelection(m,selected);focus=parts.slot.p
  canvas.width=m.w;canvas.height=m.h
  const data=new Uint8Array(4*m.ids.length)
  const dim=m.rows[row].values.map(v=>{
   const a=v>>>24,b=(v>>>16)&255,c=(v>>>8)&255
   return ((Math.round(13+a*.36)*256+Math.round(11+b*.32))*256+Math.round(21+c*.36))*256+255
  })
  for(let i=0;i<m.ids.length;i++)if(m.ids[i])put(data,i,dim[m.ids[i]])
  pixels=new ImageData(new Uint8ClampedArray(data.buffer),m.w,m.h)
  write('readXY','');$('mag').value='0';edge.hidden=true
  switchTool(exercise?'twins':'island')
  if(exercise){
   const matches=parts.island(focus,true)
   update(matches+' '+t('identical'))
  }else update()
  dlg.showModal();dlg.scrollTop=0;zoom()
 }
 function clearDrag(){
  edge.hidden=true
  const id=drag?.id
  drag=null
  if(id!=null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
 }
 function point(e){
  const b=canvas.getBoundingClientRect()
  const x=Math.min(m.w-1,Math.max(0,Math.floor((e.clientX-b.left)/b.width*m.w)))
  const y=Math.min(m.h-1,Math.max(0,Math.floor((e.clientY-b.top)/b.height*m.h)))
  write('readXY','x '+x+'   y '+y)
  return y*m.w+x
 }
 function rubber(p){
  const x1=drag.a%m.w,y1=Math.floor(drag.a/m.w),x2=p%m.w,y2=Math.floor(p/m.w)
  edge.style.left=100*Math.min(x1,x2)/m.w+'%';edge.style.top=100*Math.min(y1,y2)/m.h+'%'
  edge.style.width=(Math.abs(x1-x2)+1)*100/m.w+'%'
  edge.style.height=(Math.abs(y1-y2)+1)*100/m.h+'%'
  edge.hidden=false
 }
 for(const k of tools)$(k).onclick=()=>{if(!drag)switchTool(k)}
 $('mag').onchange=zoom
 window.addEventListener('resize',zoom)
 $('divide').onclick=()=>openCut()
 $('beak').onclick=()=>{
  if(!normalExample())return
  select(8,true);openCut(true)
 }
 $('close').onclick=()=>dlg.close()
 dlg.onclose=()=>{clearDrag();parts=null;pixels=null;canvas.width=1;canvas.height=1}
 canvas.onpointerdown=e=>{
  if(e.button!==0||drag)return
  const a=point(e);focus=a
  if(op==='island'||op==='twins'){
   if(m.ids[a]!==selected){write('partStatus',t('outside'));return}
   const n=parts.island(a,op==='twins')
   update(op==='twins'?n+' '+t('identical'):'')
   return
  }
  drag={a,id:e.pointerId,erase:op==='exclude'}
  canvas.setPointerCapture(e.pointerId);rubber(a)
 }
 canvas.onpointermove=e=>{
  const p=point(e)
  if(drag&&e.pointerId===drag.id)rubber(p)
 }
 canvas.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return
  parts.rectangle(drag.a,point(e),drag.erase)
  clearDrag();update()
 }
 canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)clearDrag()}
 $('inverse').onclick=()=>{if(!drag){parts.invert();update()}}
 $('reset').onclick=()=>{if(!drag){parts.reset();update()}}
 $('apply').onclick=()=>{
  if(drag||!parts)return
  try{
   const next=parts.apply()
   remember();m=next;selected=m.slots.length
   mode='solo';$('filter').value='all';dlg.close();render(true)
   $('color').focus({preventScroll:true})
   if(!isInView($('divide')))$('color').scrollIntoView({block:'center'})
  }catch{write('partStatus',t('partial'))}
 }
 function isInView(el){
  const r=el.getBoundingClientRect()
  return r.top>=0&&r.bottom<=window.innerHeight
 }
}
