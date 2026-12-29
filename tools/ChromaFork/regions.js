'use strict'
// Rebuild derived quantities without regenerating slot numbers. A deliberate split
// may have equal colors in every row until the user edits the new slot.
function partition(w,h,n,ids,rows){
 checkSize(w,h,n)
 need(Number.isInteger(n)&&n>0&&n<=16&&[n,n+1].includes(rows.length)&&ids.length===w*h,'verify')
 const num=rows[0].values.length-1
 need(num>0&&num<=255,'verify')
 for(const r of rows){
  need(r.values.length===num+1&&r.values[0]===0,'verify')
  for(let i=1;i<=num;i++){
   const v=r.values[i]
   need(Number.isInteger(v)&&v>=1&&v<=4294967295&&(v&255)!==0&&(v&255)===(rows[0].values[i]&255),'verify')
  }
 }
 const slots=Array.from({length:num},(_,k)=>({id:k+1,p:-1,count:0,key:rows[0].values[k+1]}))
 for(let p=0;p<ids.length;p++){
  const j=ids[p];if(!j)continue
  need(j<=num,'verify')
  const s=slots[j-1];if(!s.count)s.p=p;s.count++
 }
 const groups=new Map()
 // First raster occurrence breaks area ties even if the split appended a larger ID.
 for(const s of slots.slice().sort((a,b)=>a.p-b.p)){
  need(s.count>0,'verify')
  if(!groups.has(s.key))groups.set(s.key,[])
  groups.get(s.key).push(s)
 }
 const split=[...groups.values()].filter(g=>g.length>1)
 for(const g of split)for(const s of g)s.split=true
 return {w,h,n,ids,slots,rows,groups,split}
}
function asBase(m,k){
 need(Number.isInteger(k)&&k>0&&k<m.n&&m.rows.length===m.n,'verify')
 const rows=m.rows.slice()
 rows.unshift(...rows.splice(k,1))
 return partition(m.w,m.h,m.n,m.ids,rows)
}
function separate(m,id,chosen){
 const next=m.slots.length+1
 need(next<=255,'full')
 need(m.slots[id-1]&&chosen.length===m.ids.length,'verify')
 const ids=m.ids.slice()
 let count=0
 for(let i=0;i<ids.length;i++)if(chosen[i]){
  need(ids[i]===id,'verify')
  ids[i]=next;count++
 }
 need(count>0&&count<m.slots[id-1].count,'partial')
 const rows=m.rows.map(r=>({name:r.name,values:r.values.concat(r.values[id])}))
 return partition(m.w,m.h,m.n,ids,rows)
}
function patchSelection(m,id){
 const {ids,w,h}=m,slot=m.slots[id-1]
 need(slot&&slot.id===id,'verify')
 const marked=new Uint8Array(ids.length)
 let total=0
 const valid=p=>Number.isInteger(p)&&p>=0&&p<ids.length
 function set(p,v){if(marked[p]!==v){marked[p]=v;total+=v?1:-1}}
 function rectangle(a,b,erase=false){
  need(valid(a)&&valid(b),'verify')
  const x0=Math.min(a%w,b%w),x1=Math.max(a%w,b%w)
  const y0=Math.floor(Math.min(a,b)/w),y1=Math.floor(Math.max(a,b)/w)
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const p=y*w+x
   if(ids[p]===id)set(p,erase?0:1)
  }
 }
 // Four-neighbour connected components, restricted to the chosen slot.
 // Matching compares each translated pixel with the seed region, including holes.
 // A single shared queue bounds memory and avoids recursion even for large sheets.
 function island(seed,repeat=false){
  need(valid(seed)&&ids[seed]===id,'outside')
  const seen=new Uint8Array(ids.length),q=new Uint32Array(slot.count)
  let end=0,first=0
  function visit(p,tag){
   if(!seen[p]&&ids[p]===id){
    seen[p]=tag;q[end++]=p;if(p<first)first=p
   }
  }
  function flood(p,tag){
   end=0;first=p;visit(p,tag)
   for(let i=0;i<end;i++){
    const a=q[i],x=a%w
    if(x)visit(a-1,tag)
    if(x+1<w)visit(a+1,tag)
    if(a>=w)visit(a-w,tag)
    if(a<ids.length-w)visit(a+w,tag)
   }
  }
  flood(seed,1)
  const ref=first,length=end
  if(!repeat){
   let action=0
   for(let i=0;i<end;i++)if(!marked[q[i]]){action=1;break}
   for(let i=0;i<end;i++)set(q[i],action)
   return 1
  }
  for(let i=0;i<length;i++)set(q[i],1)
  let found=1
  outer:for(let j=0;j<ids.length;j++)if(ids[j]===id&&!seen[j]){
   flood(j,2)
   if(end!==length)continue
   const dx=ref%w-first%w,delta=ref-first
   for(let k=0;k<end;k++){
    const p=q[k],x=p%w+dx
    if(x<0||x>=w||seen[p+delta]!==1)continue outer
   }
   for(let k=0;k<end;k++)set(q[k],1)
   found++
  }
  return found
 }
 return {id,marked,slot,island,rectangle,get total(){return total},
  reset(){marked.fill(0);total=0},
  invert(){for(let i=0;i<ids.length;i++)if(ids[i]===id)set(i,1-marked[i])},
  apply(){return separate(m,id,marked)}}
}
