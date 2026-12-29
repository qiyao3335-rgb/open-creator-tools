'use strict'
const Grid=(()=>{
 const {check,slice,wav}=AudioIO
 const db=n=>n?20*Math.log10(n):null
 const info=({name,width,float})=>({name,encoding:(float?'float':'PCM')+width})
 function valid(s,r){
  check(Array.isArray(r)&&r.length===s.prints.length&&r.every(x=>Array.isArray(x)&&x.length===s.stems.length&&x.every(y=>[-1,0,1].includes(y))),'recipe')
 }
 function sum(base,stems,ops){
  const a=base.slice()
  for(let k=0;k<ops.length;k++){
   const n=ops[k];if(!n)continue
   const x=stems[k];for(let i=0;i<a.length;i++)a[i]+=n*x[i]
  }
  return a
 }
 // A projection is a listening hint, never subtracted from the measured error.
 function candidates(err,a,b,energy,stems,ch){
  const list=[]
  for(let k=0;k<stems.length;k++){
   let dot=0,power=0,first=-1,supported=false
   const x=stems[k]
   for(let i=a;i<b;i++){
    const product=x[i]*err[i];dot+=product;power+=x[i]*x[i]
    if(product&&!supported){
     const f=Math.floor(i/ch)
     if(first===-1)first=f
     else if(f!==first)supported=true
    }
   }
   if(!power||!supported)continue
   const gain=dot/power,share=Math.min(1,dot*dot/(power*energy))
   if(share>=.95)list.push({stem:k,gain,share})
  }
  return list.sort((a,b)=>b.share-a.share)
 }
 const bounds=(s,i)=>Math.min(s.frames,i*(s.rate/4))
 async function compare(s,r,limit,step=()=>{}){
  valid(s,r);check([-100,-90,-72,-60,-48].includes(limit),'threshold')
  const {rate,ch,frames}=s,gate=10**(limit/20),size=rate/4
  const rows=s.prints.map((x,i)=>({index:i,actual:info(x),route:r[i].slice(),blocks:[],bad:0,peak:0,frame:0,channel:1,energy:0,expectedPeak:0,actualPeak:0,otherMatches:[]}))
  const pairs=Matching.start(rows.length)
  const peaks=s.all.map(()=>0),span=size*Math.max(1,Math.floor(96000/(size*ch)))
  for(let start=0;start<frames;start+=span){
   const end=Math.min(frames,start+span)
   step(start,frames)
   const xs=await Promise.all(s.all.map(x=>slice(x,start,end)))
   step(start,frames)
   const stems=xs.slice(1,1+s.stems.length),actual=xs.slice(1+s.stems.length)
   const n=xs[0].length,plans=r.map(ops=>sum(xs[0],stems,ops))
   for(let k=0;k<xs.length;k++){
    const x=xs[k];let peak=peaks[k]
    for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(x[i]))
    peaks[k]=peak
   }
   Matching.block(pairs,actual,plans,start,ch)
   const err=new Float64Array(n)
   for(const row of rows){
    const x=actual[row.index],y=plans[row.index]
    for(let a=0;a<n;a+=size*ch){
     const b=Math.min(n,a+size*ch)
     let peak=0,p=a,energy=0,exp=0
     for(let i=a;i<b;i++){
      const e=err[i]=x[i]-y[i],v=Math.abs(e)
      energy+=e*e
      exp=Math.max(exp,Math.abs(y[i]))
      if(v>peak){p=i;peak=v}
     }
     const block={start:start+a/ch,end:start+b/ch,frame:start+Math.floor(p/ch),channel:1+p%ch,peak,rms:Math.sqrt(energy/(b-a)),over:peak>gate,hints:[]}
     if(block.over){row.bad++;block.hints=candidates(err,a,b,energy,stems,ch)}
     if(peak>row.peak){row.peak=peak;row.frame=block.frame;row.channel=block.channel}
     row.energy+=energy;row.expectedPeak=Math.max(row.expectedPeak,exp);row.blocks.push(block)
    }
   }
  }
  step(frames,frames)
  for(const row of rows){
   const {index:i,peak,frame,channel}=row
   pairs.matrix[i][i]={peak,frame,channel}
   row.otherMatches=pairs.matrix[i].flatMap((c,j)=>i!==j&&c.peak<=gate?[j]:[])
   row.actualPeak=peaks[1+s.stems.length+row.index]
   row.rms=Math.sqrt(row.energy/(ch*frames));delete row.energy
   row.peakDbfs=db(row.peak)
   row.ranges=[]
   for(const [i,b] of row.blocks.entries()){
    if(!b.over)continue
    const key=b.hints.map(h=>Math.sign(h.gain)*(1+h.stem)).sort().join(',')
    const prev=row.ranges.at(-1)
    if(prev&&prev.end===b.start&&prev.key===key){
     prev.end=b.end
     if(row.blocks[prev.loudest].peak<b.peak)prev.loudest=i
    }else row.ranges.push({start:b.start,end:b.end,key,loudest:i})
   }
  }
  const matching=Matching.solve(pairs,gate)
  return {tool:'MinusGrid 1.1',matching,rate,ch,frames,thresholdDbfs:limit,gate,blockFrames:size,base:info(s.base),stems:s.stems.map(info),inputPeaks:peaks,rows}
 }
 async function samples(s,row,start,end,mode){
  const take=x=>slice(x,start,end)
  if(mode==='actual')return take(s.prints[row.index])
  const [base,...stems]=await Promise.all([s.base,...s.stems].map(take))
  const x=sum(base,stems,row.route)
  if(mode==='expected')return x
  check(mode==='residual','range')
  const actual=await take(s.prints[row.index])
  for(let i=0;i<x.length;i++)x[i]=actual[i]-x[i]
  return x
 }
 async function render(s,row,mode,step=()=>{}){
  check(['expected','residual'].includes(mode),'range')
  const {b,d,off}=wav(s),span=Math.floor(131072/s.ch)
  for(let i=0;i<s.frames;i+=span){
   step(i,s.frames)
   const x=await samples(s,row,i,Math.min(i+span,s.frames),mode)
   for(let j=0;j<x.length;j++)d.setFloat32(off+(i*s.ch+j)*4,x[j],true)
  }
  step(s.frames,s.frames);return b
 }
 return {db,compare,render,samples}
})()
