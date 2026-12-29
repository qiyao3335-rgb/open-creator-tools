'use strict'
const Clash=(()=>{
 const MAX=24,NONE=32767,spans=[96,160,320,640,1280]
 const need=(ok,key='format')=>{if(!ok)throw Error(key)}
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 const pad=n=>Math.max(4,Math.ceil(n/4))
 const copy=v=>structuredClone(v)
 const count=m=>m.frames.reduce((n,p)=>n+p.ticks,0)
 function validate(m){
  need(m&&int(m.w,4,512)&&int(m.h,4,512)&&int(m.cols,1,128)&&int(m.rows,1,128),'layout')
  need(int(m.start,0,m.cols*m.rows-1)&&Array.isArray(m.frames)&&int(m.frames.length,1,32)&&m.start+m.frames.length<=m.cols*m.rows,'layout')
  const px=pad(m.w),py=pad(m.h)
  for(const f of m.frames){
   need(f&&int(f.ticks,1,30)&&int(f.ox,-px,m.w+px)&&int(f.oy,-py,m.h+py),'frame')
   for(const list of [f.hit,f.hurt]){
    need(Array.isArray(list)&&list.length<=4,'boxes')
    for(const r of list){
     need(Array.isArray(r)&&r.length===4,'boxes')
     const [x,y,w,h]=r
     need(int(x,-px,m.w+px-1)&&int(y,-py,m.h+py-1)&&int(w,1,m.w+px-x)&&int(h,1,m.h+py-y),'boxes')
    }
   }
  }
  return m
 }
 function clean(m){
  validate(m)
  const {w,h,cols,rows,start}=m
  return {w,h,cols,rows,start,frames:m.frames.map(({ticks,ox,oy,hit,hurt})=>({ticks,ox,oy,hit:copy(hit),hurt:copy(hurt)}))}
 }
 function pair(moves){
  need(Array.isArray(moves)&&moves.length===2)
  return moves.map(clean)
 }
 function empty(w,h,cols,rows,start,n,ticks){
  need(int(n,1,32),'layout')
  return validate({w,h,cols,rows,start,frames:Array.from({length:n},()=>({ticks,ox:Math.floor(w/2),oy:h,hit:[],hurt:[]}))})
 }
 const flip=([x,y,w,h],ox,oy,right,gap)=>[right?gap+ox-x-w:x-ox,y-oy,w,h]
 function bake(moves){
  const sides=pair(moves).map((m,i)=>{
   let t=0
   const poses=m.frames.map((f,j)=>{
    const p={i:j,t,hit:[],hurt:[],ox:f.ox,oy:f.oy}
    for(const k of ['hit','hurt'])p[k]=f[k].map(r=>flip(r,f.ox,f.oy,i,0))
    t+=f.ticks
    p.end=t
    return p
   })
   return {poses,total:t,before:{...poses[0],hit:[]},after:{...poses.at(-1),hit:[]}}
  })
  return sides
 }
 function pose(s,t){
  if(t<0)return s.before
  if(t>=s.total)return s.after
  return s.poses.find(p=>t<p.end)
 }
 const timeRange=(s,d)=>[Math.min(0,d),Math.max(s[0].total,d+s[1].total)-1]
 function contact(a,b,g){
  const ans=[]
  for(const [x,y,w,h] of a)for(const [u,v,c,e] of b){
   const l=Math.max(x,u+g),r=Math.min(x+w,u+g+c),top=Math.max(y,v),bottom=Math.min(y+h,v+e)
   if(r>l&&bottom>top)ans.push([l,top,r-l,bottom-top])
  }
  return ans
 }
 function pairs(s,g,d,t){
  const a=pose(s[0],t),b=pose(s[1],t-d),out=[]
  const add=(i,p,q)=>{
   for(let u=0;u<p.length;u++)for(let v=0;v<q.length;v++){
    const [r]=contact([p[u]],[q[v]],g)
    if(r)out.push({side:i,attack:i?v:u,hurt:i?u:v,area:r})
   }
  }
  add(0,a.hit,b.hurt);add(1,a.hurt,b.hit)
  return {a:a.i,b:b.i,out}
 }
 function trace(grid,ref,g,d){
  const rows=['Version,Gap_px,B_start_ticks,Tick_from_A,A_frame,B_frame,Phase,Striker,Attack_number,Hurt_number,Left_px,Top_px,Width_px,Height_px']
  for(const [name,m] of [['current',grid],['reference',ref]])if(m){
   const [lo,hi]=timeRange(m.sides,d),first=read(m,g,d).tick
   for(let t=lo;t<=hi;t++){
    const {a,b,out}=pairs(m.sides,g,d,t)
    for(const {side,attack,hurt,area} of out)rows.push([name,g,d,t,a+1,b+1,first===t?'first':'later','AB'[side],attack+1,hurt+1,...area].join(','))
   }
  }
  return '\ufeff'+rows.join('\r\n')+'\r\n'
 }
 function instant(s,g,d,t){
  const a=pose(s[0],t),b=pose(s[1],t-d)
  const A=contact(a.hit,b.hurt,g),B=contact(a.hurt,b.hit,g)
  return {a,b,A,B,result:(A.length?1:0)|(B.length?2:0)}
 }
 // For a fixed pair of poses, project every valid vertical overlap onto integer spacing.
 // Union each side independently before deciding trades. Only the earliest contact survives.
 function ranges(a,b,edge,events){
  let any=false
  for(const [x,y,w,h] of a)for(const [u,v,c,e] of b){
   if(y>=v+e||v>=y+h)continue
   const l=Math.max(0,x-u-c+1),r=Math.min(edge,x+w-u-1)
   if(l<=r){events[l]++;events[r+1]--;any=true}
  }
  return any
 }
 function sweep(moves,edge){
  need(spans.includes(edge),'range')
  const sides=bake(moves),cols=edge+1,rows=MAX*2+1,n=cols*rows
  const times=new Int16Array(n).fill(NONE),wins=new Uint8Array(n),freq=[n,0,0,0]
  const alpha=new Int16Array(cols+1),beta=new Int16Array(cols+1)
  for(let d=-MAX;d<=MAX;d++){
   let remain=cols
   const offset=(d+MAX)*cols,steps=[...sides[0].poses.map(p=>p.t),sides[0].total,...sides[1].poses.map(p=>d+p.t),d+sides[1].total]
   for(const t of [...new Set(steps)].sort((x,y)=>x-y)){
    const a=pose(sides[0],t),b=pose(sides[1],t-d)
    if((!a.hit.length||!b.hurt.length)&&(!a.hurt.length||!b.hit.length))continue
    alpha.fill(0);beta.fill(0)
    const x=ranges(a.hit,b.hurt,edge,alpha),y=ranges(a.hurt,b.hit,edge,beta)
    if(!x&&!y)continue
    let A=0,B=0
    for(let g=0;g<cols;g++){
     A+=alpha[g];B+=beta[g]
     const val=(A?1:0)|(B?2:0),i=g+offset
     if(val&&!wins[i]){wins[i]=val;times[i]=t;freq[0]--;freq[val]++;remain--}
    }
    if(!remain)break
   }
  }
  return {sides,cols,rows,times,wins,freq,edge}
 }
 const idx=(grid,g,d)=>(d+MAX)*grid.cols+g
 function read(grid,g,d){
  const i=idx(grid,g,d)
  return {out:grid.wins[i],tick:grid.times[i]===NONE?null:grid.times[i]}
 }
 function delta(grid,ref){
  const values=new Uint8Array(grid.wins.length)
  let flips=0,retimed=0
  if(ref){
   need(grid.cols===ref.cols)
   for(let i=0;i<values.length;i++){
    if(grid.wins[i]!==ref.wins[i]){values[i]=1;flips++}
    else if(grid.times[i]!==ref.times[i]){values[i]=2;retimed++}
   }
  }
  return {values,flips,retimed}
 }
 function proof(grid,g,d){
  const result=read(grid,g,d),[lo,hi]=timeRange(grid.sides,d)
  if(result.tick!==null)return result.tick
  let min=Infinity,best=lo
  for(const t of [...new Set([lo,...grid.sides[0].poses.map(p=>p.t),...grid.sides[1].poses.map(p=>d+p.t)])].sort((a,b)=>a-b)){
   if(t>hi)continue
   const a=pose(grid.sides[0],t),b=pose(grid.sides[1],t-d)
   for(const [p,q] of [[a.hit,b.hurt],[a.hurt,b.hit]])for(const [x,y,w,h] of p)for(const [u,v,c,e] of q){
    const dist=Math.max(0,x-(g+u+c),g+u-(x+w))**2+Math.max(0,y-(v+e),v-(y+h))**2
    if(dist<min){min=dist;best=t}
   }
   if(!Number.isFinite(min)&&(a.hit.length||b.hit.length)&&best===lo)best=t
  }
  return best
 }
 const results=['miss','A','B','trade']
 function csv(grid,ref){
  const lines=['B_start_ticks,From_px,Through_px,First,Tick_from_A,Reference_first,Reference_tick,Change']
  for(let d=-MAX;d<=MAX;d++){
   const line=g=>{
    const r=read(grid,g,d),p=ref?read(ref,g,d):null
    return [results[r.out],r.tick??'',p?results[p.out]:'',p?.tick??'',!p?'':p.out!==r.out?'result':p.tick!==r.tick?'timing':'same'].join(',')
   }
   let l=0,prev=line(0)
   for(let g=1;g<=grid.cols;g++){
    const cell=g<grid.cols?line(g):null
    if(cell!==prev){lines.push([d,l,g-1,prev].join(','));prev=cell;l=g}
   }
  }
  return '\ufeff'+lines.join('\r\n')+'\r\n'
 }
 return {MAX,NONE,spans,need,int,pad,copy,count,validate,clean,pair,empty,flip,bake,pose,timeRange,contact,pairs,trace,instant,sweep,idx,read,delta,proof,csv,results}
})()
