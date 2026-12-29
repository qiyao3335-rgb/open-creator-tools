onmessage=async ev=>{
 const {task,state,example,file}=ev.data
 try{
  const {paper,flip}=state
  must(['a4','letter'].includes(paper)&&['long','short'].includes(flip),'settings')
  const shape={paper,flip,pages:state.pages}
  if(task==='raw'){
   postMessage({blob:new Blob([await Press.targets(shape)],{type:'application/pdf'})});return
  }
  if(task==='proof'){
   const a=Fit.analyze(state)
   must(a.canProof,'hold')
   postMessage({blob:new Blob([await Press.targets(shape,a.best.corr)],{type:'application/pdf'})});return
  }
  let bytes
  if(task==='inspect'||task==='job'||task==='trial'){
   must(!example&&file&&file.size<=40*1048576,'heavy')
   bytes=new Uint8Array(await file.arrayBuffer())
   if(task==='inspect'){
    const pdf=await Press.read(bytes)
    postMessage({rows:Press.inspect(pdf,state,'source')});return
   }
  }
  const {second,options,trial}=ev.data
  let extra
  if(second){
   must(!example&&['trial','job'].includes(task)&&file.size+second.size<=40*1048576,'heavy')
   extra=new Uint8Array(await second.arrayBuffer())
  }
  postMessage({blob:await Package.build(task,state,bytes,example,options,extra,trial)})
 }catch(e){postMessage({error:e.reason||'error'})}
}
