'use strict'
const Matching=(()=>{
 function start(n){
  const matrix=Array.from({length:n},()=>Array.from({length:n},()=>({peak:0,frame:0,channel:1})))
  const same=[]
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)same.push([i,j])
  return {matrix,same}
 }
 function equal(x,y){
  for(let k=0;k<x.length;k++)if(x[k]!==y[k])return false
  return true
 }
 function block(state,actual,plans,offset,ch){
  state.same=state.same.filter(([i,j])=>equal(actual[i],actual[j]))
  for(let i=0;i<actual.length;i++)for(let j=0;j<plans.length;j++){
   if(i===j)continue // diagonal comes from the existing block analysis
   const x=actual[i],y=plans[j],cell=state.matrix[i][j]
   let peak=cell.peak,at=-1
   for(let k=0;k<x.length;k++){
    const abs=Math.abs(x[k]-y[k])
    if(abs>peak){peak=abs;at=k}
   }
   if(at>=0){cell.peak=peak;cell.frame=offset+Math.floor(at/ch);cell.channel=1+at%ch}
  }
 }
 // 6! = 720. Any partial pairing extends to a permutation, so the best score
 // also measures how many different targets can be covered simultaneously.
 function solve({matrix,same},gate){
  const ids=matrix.map((_,i)=>i),n=ids.length,path=[]
  let matched=0,count=0,unique=null
  for(const row of matrix)for(const cell of row){
   cell.within=cell.peak<=gate;cell.inComplete=false
  }
  function walk(i,used,hits){
   if(i===n){
    matched=Math.max(matched,hits)
    if(hits===n){
     count++;unique=count===1?path.slice():null
     for(const k of ids)matrix[k][path[k]].inComplete=true
    }
    return
   }
   for(const j of ids)if(!(used&(1<<j))){
    path[i]=j;walk(i+1,used|(1<<j),hits+Number(matrix[i][j].within))
   }
  }
  walk(0,0,0)
  const missing=ids.filter(j=>!matrix.some(row=>row[j].within))
  const unmatched=ids.filter(i=>!matrix[i].some(c=>c.within))
  // Minimal sets of plans competing for too few eligible deliveries.
  const shortages=[],masks=[]
  if(matched<n)for(let mask=1;mask<1<<n;mask++){
   if(masks.some(k=>(k&mask)===k))continue
   const targets=ids.filter(j=>mask&(1<<j)),sources=ids.filter(i=>targets.some(j=>matrix[i][j].within))
   if(targets.length>sources.length){
    masks.push(mask)
    if(targets.length>1)shortages.push({targets,sources})
   }
  }
  const state=!count?'incomplete':count>1?'ambiguous':unique.every((j,i)=>i===j)?'ordered':'swap'
  const exact=!!unique&&unique.every((j,i)=>matrix[i][j].peak===0)
  return {matrix,same,matched,count,unique,missing,unmatched,shortages,state,exact}
 }
 function safe(names){
  const seen=new Set()
  return names.every(name=>{
   const k=name.normalize('NFKC').toUpperCase()
   if(seen.has(k)||utf.encode(name).length>180||!/\.WAV$/u.test(k)||
      /[\/\\<>:"|?*\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]|^[.\s]|[. ]\.WAV$/u.test(k)||
      /^(CON|PRN|AUX|NUL|CLOCK\$|CONIN\$|CONOUT\$|COM[0-9]|LPT[0-9]) *(?:\.|$)/u.test(k))return false
   seen.add(k);return true
  })
 }
 function eligible(report){
  const m=report.matching
  return m.state==='swap'&&m.exact&&safe(report.rows.map(r=>r.actual.name))
 }
 // Freeze the input bytes into browser-owned blocks, compute CRC incrementally,
 // and run the entire audit again on the frozen deliveries before packaging.
 async function copies(session,report,step=()=>{}){
  const check=AudioIO.check
  check(eligible(report),'verify')
  const inputs=[],entries=[],parts=new Map(),total=session.prints.reduce((a,x)=>a+x.file.size,0)
  let done=0
  for(const [i,{file}] of session.prints.entries()){
   const j=report.matching.unique[i],path='review/'+report.rows[j].actual.name
   const chunks=[]
   let crc=0
   for(let p=0;p<file.size;p+=2097152){
    step(done,2*total)
    const n=Math.min(2097152,file.size-p),data=new Uint8Array(await file.slice(p,p+n).arrayBuffer())
    check(data.length===n,'read',file.name)
    crc=crc32(data,crc);chunks.push(new Blob([data]));done+=n
   }
   const blob=new File(chunks,file.name,{type:'audio/wav'})
   inputs.push(blob);parts.set(path,{blob,crc,length:blob.size})
   entries.push({source:i+1,target:j+1,from:file.name,path,bytes:blob.size,crc32:crc.toString(16).padStart(8,'0')})
  }
  step(done,2*total)
  const s=await AudioIO.open(session.base.file,session.stems.map(x=>x.file),inputs)
  const again=await Grid.compare(s,report.rows.map(x=>x.route),report.thresholdDbfs,(i,n)=>step(1+i/n,2))
  check(eligible(again)&&JSON.stringify(again)===JSON.stringify(report),'verify')
  step(2,2)
  return {entries,parts}
 }
 return {start,block,solve,safe,eligible,copies}
})()
