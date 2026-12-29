{
 const dlg=$('openBox')
 const error=s=>{set('problem',s);$('problem').hidden=!s}
 $('open').onclick=()=>{
  if(busy||drag)return
  stop();drawStage();error('')
  $('carry').disabled=practice||!model;$('carry').checked=!practice&&dirty
  dlg.showModal()
 }
 $('cancel').onclick=()=>{if(!busy)dlg.close()}
 dlg.oncancel=e=>{if(busy)e.preventDefault()}
 for(const k of ['rows','cols'])$(k).oninput=()=>{
  const n=+$('rows').value*+$('cols').value
  if(n>0)$('count').value=Math.min(96,n)
 }
 async function readFiles(file,prop=false){
  Pixels.need(file&&file.size>32&&file.size<=16777216,'png')
  const bytes=new Uint8Array(await file.arrayBuffer())
  const d=new DataView(bytes.buffer)
  if(prop)Pixels.need(d.getUint32(16)<=128&&d.getUint32(20)<=128,'propSize')
  return Pixels.decode(bytes)
 }
 $('start').onclick=async()=>{
  if(busy)return
  busy=true;error('');dlg.inert=true
  try{
   const fileList=Array.from($('gear').files),body=$('body').files[0]
   Pixels.need(body,'png')
   Pixels.need(fileList.length>=1&&fileList.length<=8,'items')
   const imgs=[]
   for(const file of fileList)imgs.push(await readFiles(file,true))
   const m=await Bake.create(await readFiles(body),+$('cols').value,+$('rows').value,+$('count').value,imgs)
   m.items.forEach((it,i)=>it.name=fileList[i].name)
   const carry=$('carry').checked&&!practice
   const oldOrder=model?.items.map(x=>x.key).join(',')
   const inputOrder=m.items.map(x=>x.key).join(',')
   if(carry)Bake.restore(m,Bake.recipe(model),true)
   if(!carry&&dirty&&!window.confirm(w('askHint')))return
   dlg.close();reset(m,false);dirty=carry
   if(carry){
    const order=m.items.map(x=>x.key).join(',')
    toast(w(order!==oldOrder?'replacedItems':order!==inputOrder?'reordered':'restored'),7000)
   }
  }catch(e){error(errorText(e))}
  finally{busy=false;dlg.inert=false}
 }
}
