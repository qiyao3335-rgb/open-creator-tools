async function fingerprint(b){
 ok(globalThis.crypto?.subtle,'crypto')
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',b))
 return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
}
function saved(hash,list,pinned){
 return JSON.stringify({schema:'StrideLatch-review-1',hash,pinned,items:list.map(([ci,c])=>({ci,feet:c.feet,scale:c.scale,target:c.target,pct:c.pct,custom:c.custom,marks:c.masks.map(m=>m.map(Number).join(''))}))},null,2)
}
function loadReview(doc,hash,src){
 ok(doc?.schema==='StrideLatch-review-1'&&doc.hash===hash,'wrongReview')
 ok(typeof doc.pinned==='boolean','review')
 const rows=new Map(),configs=new Map()
 let budget=0
 for(const x of array(doc.items,32)){
  ok(nat(x.ci)&&x.ci<src.clips.length&&!rows.has(x.ci)&&typeof x.custom==='boolean'&&nat(x.pct)&&x.pct>=1&&x.pct<=45,'review')
  ok(Array.isArray(x.feet)&&x.feet.length===2&&x.feet.every(i=>nat(i)&&i<src.nodes.length)&&x.feet[0]!==x.feet[1],'review')
  const {duration}=decode(src,x.ci)
  budget+=Math.round(duration*120)*src.nodes.length
  ok(budget<=6000000,'many')
  const m=sample(src,x.ci)
  ok(Array.isArray(x.marks)&&x.marks.length===2&&x.marks.every(a=>typeof a==='string'&&a.length===m.n&&/^[01]+$/.test(a)),'review')
  const c={feet:x.feet,pct:x.pct,scale:x.scale,target:x.target,custom:x.custom,masks:x.marks.map(s=>Array.from(s,v=>v==='1'))}
  if(!c.custom)ok(JSON.stringify(c.masks)===JSON.stringify(suggest(m,c.feet,c.pct)),'review')
  const r=solve(m,c)
  rows.set(m.ci,compact(m,c,r));configs.set(m.ci,c)
 }
 const first=doc.items[0].ci
 if(!doc.pinned)rows.delete(first)
 return {first,configs,rows}
}
function attach(){
 const unlock=v=>{document.querySelector('main').inert=v;document.querySelector('header').inert=v}
 $('open').onclick=()=>$('glb').click()
 $('glb').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  unlock(true)
  try{
   ok(f.size<=134217728,'limit')
   const b=new Uint8Array(await f.arrayBuffer()),src=unpack(b)
   const hash=await fingerprint(b)
   let first=-1,err
   for(let i=0;i<Math.min(src.clips.length,12);i++){
    try{sample(src,i);first=i;break}catch(ex){err=ex}
   }
   if(first===-1)throw err
   if(canReplace())install(src,hash,first,false)
  }catch(ex){problem(ex)}
  finally{unlock(false)}
 }
 $('restore').onclick=()=>$('json').click()
 $('json').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  unlock(true)
  try{
   ok(f.size<=1048576,'review')
   const data=loadReview(JSON.parse(await f.text()),signature,source)
   if(confirm(T('overwrite'))){configs=data.configs;pins=data.rows;activate(data.first);tell(T('restored'))}
  }catch(ex){problem(ex)}
  finally{unlock(false)}
 }
 makeReview=()=>isExample?null:saved(signature,rowsForZip().map(x=>[x.clip,configs.get(x.clip)]),pins.has(m.ci))
}
