'use strict'
// Map physical sheets to source pages. No PDF parsing and no file names here.
const Orders=(()=>{
 function range(expr,count,required=false){
  must(typeof expr==='string'&&expr.length<=700,'sequence')
  const s=expr.trim()
  if(!s){
   must(!required,'sequence')
   return Array.from({length:count},(_,i)=>i+1)
  }
  const selected=[],seen=new Set()
  for(const chunk of s.split(',')){
   const match=/^\s*([1-9]\d{0,2})(?:\s*-\s*([1-9]\d{0,2}))?\s*$/.exec(chunk)
   must(match,'sequence')
   const a=+match[1],b=+(match[2]||match[1]),step=b<a?-1:1
   must(a<=count&&b<=count,'sequence')
   for(let page=a;;page+=step){
    must(!seen.has(page),'reuse')
    selected.push(page);seen.add(page)
    if(page===b)break
   }
  }
  return selected
 }
 function plan(mode,n,other=0,options={}){
  const {layout='paired',front='',back='',reverse=false}=options
  must(['paired','halves','last','manual','two'].includes(layout)&&typeof reverse==='boolean','sequence')
  must(Number.isInteger(n)&&n>0&&Number.isInteger(other)&&other>=0&&n+other<=120,'pages')
  must((layout==='two')===!!other,'needSecond')
  const same=layout!=='two',rows=[]
  const add=(sheet,source,sourcePage,back)=>rows.push({page:rows.length+1,sheet,source,sourcePage,back})
  if(layout==='paired'){
   Fit.choose(mode,n).forEach((b,j)=>add(mode==='backs'?j+1:Math.floor(j/2)+1,'A',j+1,b))
  }else{
   must(mode==='pairs'||mode==='odd','needPair')
   let faces,backs
   if(layout==='halves'||layout==='last'){
    must(layout==='last'?n>=2:n%2===0,'pairError')
    const all=range('',n),k=layout==='last'?n-1:n/2
    faces=all.slice(0,k);backs=all.slice(k)
   }else{
    faces=range(front,n,same);backs=range(back,other||n,same)
   }
   must(backs.length===1||faces.length===backs.length,'backCount')
   must(faces.length<=60,'maxOutput')
   if(same)must(backs.every(p=>!faces.includes(p)),'reuse')
   if(reverse)backs.reverse()
   faces.forEach((f,j)=>{
    const drawFace=()=>add(j+1,'A',f,false)
    if(mode==='pairs')drawFace()
    add(j+1,same?'A':'B',backs.length===1?backs[0]:backs[j],true)
    if(mode==='odd')drawFace()
   })
  }
  const omitted=[]
  for(const [id,count] of [['A',n],['B',other]]){
   const used=new Set(rows.filter(r=>r.source===id).map(r=>r.sourcePage))
   for(let p=1;p<=count;p++)if(!used.has(p))omitted.push(id+p)
  }
  return {rows,layout,omitted,sheets:rows[rows.length-1].sheet}
 }
 return {range,plan}
})()
