const Files=(()=>{
 const M=1024*1024
 function base64(bytes){
  let s=''
  for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(s)
 }
 async function save(s){
  const doc=Kit.header(s)
  doc.sheets=[]
  for(const image of s.images)doc.sheets.push(base64(await Pixels.encode(image)))
  return new Blob([JSON.stringify(doc)],{type:'application/json'})
 }
 async function open(file){
  C.need(file&&file.size<=52*M,'size')
  try{
   const obj=JSON.parse(await file.text()),meta=Kit.validate(obj)
   C.need(obj.fps===60&&Array.isArray(obj.sheets)&&obj.sheets.length===2)
   const images=[]
   for(let i=0;i<2;i++){
    const m=meta.moves[i],s=obj.sheets[i]
    C.need(typeof s==='string'&&s.length<=23*M)
    const b=Uint8Array.from(atob(s),x=>x.charCodeAt(0))
    images.push(await Pixels.decode(b,m.w*m.cols,m.h*m.rows))
   }
   return {images,moves:meta.moves,ref:meta.reference,g:meta.gap,d:meta.delay,edge:meta.max_gap}
  }catch{throw Error('session')}
 }
 return {save,open}
})()
function bindFiles(){
 let image=null,canvas=null,proposed=null,seq=0
 const read=id=>$(id).valueAsNumber
 $('store').onclick=()=>work(async()=>{download('Session.json',await Files.save(state));if(dirty)state.preset=false;dirty=false;note(t('sent'))})
 $('restore').onclick=()=>{pause();$('sessionFile').value='';$('sessionFile').click()}
 $('sessionFile').onchange=()=>{
  const f=$('sessionFile').files[0]
  if(!f)return
  work(async()=>{
   const input=await Files.open(f)
   if(!dirty&&state.preset||confirm(t('replaceAll')))loadSet(input)
   else $('message').hidden=true
  })
 }
 const dlg=$('loader')
 window.addEventListener('beforeunload',e=>{if(dirty||gesture){e.preventDefault();e.returnValue=true}})
 function stage(){
  proposed=null;$('apply').disabled=true
  const c=$('preview').getContext('2d')
  c.clearRect(0,0,880,268);$('selected').textContent='';$('reason').textContent=''
  if(!image)return
  try{
   const cols=read('cols'),rows=read('rows'),start=read('start')-1,n=read('length')
   const m=C.empty(image.w/cols,image.h/rows,cols,rows,start,n,read('hold'))
   if($('keep').checked){
    C.need(move().w===m.w&&move().h===m.h&&move().frames.length===m.frames.length,'noFit')
    m.frames=C.copy(move().frames)
   }
   const count=Math.min(6,n),step=880/count,z=Math.min((step-6)/m.w,252/m.h)
   for(let i=0;i<count;i++)stamp(c,canvas,m,i,i*step+(step-m.w*z)/2,(268-m.h*z)/2,z)
   $('selected').textContent=image.w+' × '+image.h+'   /   '+n+' × '+m.w+' × '+m.h+' px'+(n>count?'  …':'')
   proposed=m;$('apply').disabled=false
  }catch(e){$('reason').textContent=reason(e)}
 }
 $('load').onclick=()=>{
  pause();seq++;image=null;canvas=null;$('sheet').value='';$('keep').checked=false
  $('loadTitle').textContent=t('sheet')+'   /   '+'AB'[side]
  for(const k of ['cols','rows','start','length'])$(k).value=1
  $('hold').value=5;stage();dlg.showModal()
 }
 $('close').onclick=()=>dlg.close()
 dlg.onclose=()=>{++seq;canvas=null;image=null;proposed=null}
 for(const id of ['cols','rows','start','length','hold','keep'])$(id).oninput=stage
 $('sheet').onchange=async()=>{
  const v=++seq,f=$('sheet').files[0]
  image=null;canvas=null;stage()
  if(!f)return
  try{
   C.need(f.size<=12*1024*1024,'size')
   const data=await Pixels.decode(new Uint8Array(await f.arrayBuffer()))
   if(seq!==v)return
   image=data;canvas=canvasOf(image);stage()
  }catch(e){if(seq===v)$('reason').textContent=reason(e)}
 }
 $('apply').onclick=()=>{
  if(!image||!proposed)return
  const images=state.images.slice(),moves=C.pair(state.moves),s=side
  images[s]=image;moves[s]=proposed
  loadSet({images,moves,ref:null,edge:state.edge,g:state.g,d:state.d})
  dirty=true;choose(s,0);dlg.close()
 }
}
