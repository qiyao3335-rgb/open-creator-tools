async function openProject(file){
 check(file&&/\.rpp$/i.test(file.name)&&file.size<=12*1024*1024,'project')
 return project(readText(new Uint8Array(await file.arrayBuffer())))
}
async function restorePlan(m,file){
 check(file.size<=2*1024*1024,'plan')
 let o
 try{o=JSON.parse(await file.text())}catch{throw Error('plan')}
 check(o&&o.version==='StemSail/1'&&o.sha256===await sha(utf.encode(m.doc.text))&&o.rule&&Array.isArray(o.pairs)&&o.pairs.length===m.rows.length,'plan')
 const {remove,add,prefix}=o.rule
 const base=model(m.doc,m.raw,m.rev,{remove,add,prefix},m.demo)
 const pick=(arr,v)=>{
  if(v===null)return -1
  check(Array.isArray(v)&&v.length===2,'plan')
  const j=arr.findIndex(w=>w.rel===v[0]&&w.file.size===v[1]);check(j>=0,'plan');return j
 }
 base.rows.forEach((r,i)=>{
   const p=o.pairs[i];check(p&&['','keep','use'].includes(p.action),'plan')
   changeFile(r,'a',pick(m.raw,p.old));changeFile(r,'b',pick(m.rev,p.new))
 })
 return base
}
