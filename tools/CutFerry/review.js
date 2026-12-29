'use strict'
async function signature(parts){
 const sum=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),i=>i.toString(16).padStart(2,'0')).join('')
 const ids=[]
 for(const a of parts)ids.push(await sum(a))
 return sum(utf.encode(JSON.stringify(ids)))
}
function progress(m,fade,ix){
 check(m.signature&&!m.sample,'fail')
 const ramps=m.blocks.flatMap((b,i)=>b.ramp!=null?[[i,b.ramp]]:[])
 return {format:ramps.length?'CutFerry/2':'CutFerry/1',id:m.signature,fade,at:ix,choices:m.blocks.map(b=>b.choice),...(ramps.length?{ramps}:{})}
}
function validateProgress(m,p){
 check(!m.sample&&m.signature&&['CutFerry/1','CutFerry/2'].includes(p?.format)&&p.id===m.signature,'wrongProject')
 check(Number.isInteger(p.at)&&m.blocks[p.at]&&[0,2,5,10].includes(p.fade)&&Array.isArray(p.choices)&&p.choices.length===m.blocks.length,'wrongReview')
 for(const [i,v] of p.choices.entries()){
  const b=m.blocks[i]
  check(v===-1||v===null&&b.options.length!==1||Number.isInteger(v)&&v>=0&&v<b.options.length,'wrongReview')
 }
 if(p.format==='CutFerry/2'){
  check(Array.isArray(p.ramps)&&p.ramps.length>0&&p.ramps.length<m.blocks.length,'wrongReview')
  const project={...m,blocks:m.blocks.map((b,i)=>({...b,ramp:undefined,choice:p.choices[i]}))}
  const groups=indexRuns(project,0)
  let prev=0
  for(const row of p.ramps){
   check(Array.isArray(row)&&row.length===2,'wrongReview')
   const [i,ms]=row
   check(Number.isInteger(i)&&i>prev&&i<m.blocks.length&&[0,2,5,10].includes(ms)&&isSeam(edgeKind(project,i,groups)),'wrongReview')
   prev=i
  }
 }else check(!Object.hasOwn(p,'ramps'),'wrongReview')
 return p
}
function reviewActions(){
 $('snapshot').onclick=()=>{
  const json=JSON.stringify(progress(m,+$('fade').value,ix))
  download('CutFerry-review.json',new Blob([json],{type:'application/json'}))
 }
 $('restore').onclick=()=>$('checkpoint').click()
 $('checkpoint').onchange=async()=>{
  const file=$('checkpoint').files[0],active=m
  $('checkpoint').value=''
  if(!file||active.sample)return
  try{
   check(file.size<=131072,'wrongReview')
   const p=validateProgress(active,JSON.parse(await file.text()))
   if(active!==m)return
   stop()
   ask('resume',t('care'),()=>{
    if(m!==active)return
    for(const [i,b] of m.blocks.entries()){b.choice=p.choices[i];delete b.ramp}
    for(const [i,v]of p.ramps||[])m.blocks[i].ramp=v
    $('fade').value=String(p.fade);pending=false;pick(p.at);tell(t('resumed'))
   })
  }catch(e){
   if(m===active)tell(e.code?errorLine(e):t('wrongReview'),true)
  }
 }
}
