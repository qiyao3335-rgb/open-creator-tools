'use strict'
function attach(){
 const input=$('files'),archive=$('kitfile')
 $('open').onclick=()=>input.click()
 $('restore').onclick=()=>archive.click()
 archive.onchange=()=>task(async()=>{
  const f=archive.files[0];archive.value=''
  if(!f){notice('');return}
  try{
   const next=await readKit(f)
   if(!ask()){notice('');return}
   openModel(next,true)
   notice(t('restored'))
  }catch{notice(t('badKit')+' · '+t('kept'),true)}
 })
 input.onchange=()=>task(async()=>{
  const files=[...input.files];input.value='';let index=0
  if(!files.length){notice('');return}
  try{
   need(files.length<=16,'count')
   const result=[]
   for(const f of files){
    index++;need(f.size<=16777216,'size')
    const b=new Uint8Array(await f.arrayBuffer())
    need(b.length>=33,'pngSig')
    const v=new DataView(b.buffer);checkSize(v.getUint32(16),v.getUint32(20),files.length)
    const pic=await Pixels.decode(b)
    result.push({...pic,name:f.name})
   }
   const next=analyze(result)
   if(!ask()){notice('');return}
   openModel(next)
  }catch(e){
   const err=String(e.code).startsWith('png')?t('png')+' '+index:(Object.hasOwn(copy,e.code)?t(e.code):t('fail'))+(e.info?' '+e.info:'')
   notice(err+' · '+t('kept'),true)
  }
 })
}
