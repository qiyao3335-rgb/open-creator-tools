// Common analysis grid with fractional box averaging, then mild pre-emphasis.
// Time is expressed in seconds of A. B = A + offset + A * ppm / 1e6.
function reduce(x,rate,hz,n){
 const out=new Float32Array(n),d=rate/hz
 let prev=0
 for(let i=0;i<n;i++){
  const a=i*d,b=(i+1)*d
  let y=0
  for(let j=Math.floor(a);j<b;j++)y+=(x[j]||0)*(Math.min(j+1,b)-Math.max(j,a))
  y/=d
  out[i]=y-.90*prev;prev=y
 }
 return out
}
function loudest(x,width){
 let max=-1,best=0,q=0
 for(let i=0;i<x.length;i++){
  q+=x[i]*x[i]
  if(i>=width)q-=x[i-width]*x[i-width]
  if(i>=width-1&&q>max){max=q;best=i+1-width}
 }
 return best
}
// Normalized zero-mean cross correlation. A second strong peak vetoes repeats.
function match(x,y,skip){
 const n=x.length,m=y.length-n+1,values=new Float64Array(m)
 let s=0,v=0,t=0,w=0
 for(let i=0;i<n;i++){s+=x[i];v+=x[i]*x[i];t+=y[i];w+=y[i]*y[i]}
 v-=s*s/n
 if(v<n*1e-9)return {pos:0,best:0,second:0,sign:0}
 let best=0,j=0
 for(let k=0;k<m;k++){
  if(k){
   const old=y[k-1],next=y[k+n-1]
   t+=next-old;w+=next*next-old*old
  }
  const z=w-t*t/n
  if(z<n*1e-9)continue
  let dot=0
  for(let i=0;i<n;i++)dot+=x[i]*y[i+k]
  const r=bound((dot-s*t/n)/Math.sqrt(v*z),-1,1)
  values[k]=r
  if(Math.abs(r)>best){j=k;best=Math.abs(r)}
 }
 let second=0
 for(let k=0;k<m;k++)if(Math.abs(k-j)>skip)second=Math.max(second,Math.abs(values[k]))
 let pos=j
 if(j>0&&j+1<m){
  const l=Math.abs(values[j-1]),r=Math.abs(values[j+1]),d=2*best-l-r
  if(d>1e-10)pos+=.5*(r-l)/d
 }
 return {pos,best,second,sign:Math.sign(values[j])}
}
function grade(a,rateA,b,rateB,originA,originB,t,kind){
 const x=reduce(a,rateA,2000,1200),k=loudest(x,480)
 const y=reduce(b,rateB,2000,Math.floor(b.length*2000/rateB))
 const hit=match(x.subarray(k,k+480),y,24)
 let delta=originB-originA+(hit.pos-k)/2000
 const coarseSign=hit.sign
 const ok=hit.best>=.39&&hit.best-hit.second>=.09
 let mid=originA+(k+240)/2000
 if(ok){
  const hiA=reduce(a,rateA,24000,14400)
  const e=k*12+loudest(hiA.subarray(k*12,(k+480)*12),2400)
  const start=Math.round((originA+delta-originB)*24000+e)-288
  if(start>=0&&start+2977<=b.length*24000/rateB){
   const jj=Math.floor(start*rateB/24000)
   const hiB=reduce(b.subarray(jj),rateB,24000,2977)
   const test=match(hiA.subarray(e,e+2400),hiB,36)
   if(test.best>.47&&(hit.sign===test.sign||test.best>.65)&&(Math.abs(test.pos-288)<30||test.best>.62&&test.best-test.second>.05)){
    // A high-pitch burst may flip the fine peak within half of a coarse bin.
    // Keep a strong low-band polarity when the lag itself agrees.
    if(hit.best<.90||Math.abs(test.pos-288)>6)hit.sign=test.sign
    delta=originB+jj/rateB-originA+(test.pos-e)/24000
    mid=originA+(e+1200)/24000
   }
  }
 }
 return {t:mid,nominal:t,kind,ok,delta:ok?delta:null,score:hit.best,coarseSign,second:hit.second,sign:hit.sign}
}
async function sample(a,b,t,hint,map){
 const left=Math.round((t-.3)*a.rate),A=await block(a,left,Math.ceil(.6*a.rate))
 if(map){
  const p=left-Math.round(.13*a.rate),n=Math.round(.86*a.rate)
  const B=await render(b,map,p,n,b.channel)
  return grade(A,a.rate,B,a.rate,left/a.rate,p/a.rate,t,'verify')
 }
 const radius=2.3+.0022*t
 const p=Math.floor((t+hint-.3-radius)*b.rate),n=Math.ceil((.6+2*radius)*b.rate)
 return grade(A,a.rate,await block(b,p,n),b.rate,left/a.rate,p/b.rate,t,'fit')
}
function median(a){
 a=a.slice().sort((x,y)=>x-y)
 return (a[(a.length-1)>>1]+a[a.length>>1])/2
}
function coverage(points){
 let missing=0,run=0,n=0
 for(const p of points){
  if(p.ok){n++;run=0}
  else missing=Math.max(missing,++run)
 }
 return n>=Math.ceil(.7*points.length)&&missing<=3&&points.slice(0,3).some(p=>p.ok)&&points.slice(-3).some(p=>p.ok)
}
const limit=.002
function fit(points){
 if(!coverage(points))return {issue:'weak'}
 const rows=points.filter(p=>p.ok)
 const slopes=rows.flatMap((p,i)=>rows.slice(i+1).map(q=>(q.delta-p.delta)/(q.t-p.t)))
 const slope=median(slopes),start=median(rows.map(p=>p.delta-p.t*slope))
 if(rows.some(p=>Math.abs(p.delta-start-slope*p.t)>limit))return {issue:'jump'}
 const avg=arr=>arr.reduce((a,v)=>a+v,0)/arr.length
 const t=avg(rows.map(p=>p.t)),d=avg(rows.map(p=>p.delta))
 const g=avg(rows.map(p=>(p.t-t)*(p.delta-d)))/avg(rows.map(p=>(p.t-t)**2))
 const offset=d-g*t,ppm=g*1e6
 if(!Number.isFinite(ppm)||Math.abs(ppm)>2000)return {issue:'speed'}
 if(rows.some(p=>Math.abs(p.delta-offset-p.t*g)>limit))return {issue:'jump'}
 return {ppm,offset}
}
function validate(a,b,extras){
 check(extras.length<=3,'many')
 const stamps=new Set()
 for(const w of [b,...extras]){
  check(w.rate===b.rate&&w.count===b.count,'pair')
  if(w.stamp!==null)stamps.add(w.stamp)
 }
 check(stamps.size<=1,'stamp')
 check([b,...extras].reduce((s,w)=>s+3*a.count*w.channels,0)<=1073741824,'bundle')
}
async function assess(a,b,hint=0,tick=()=>{},extras=[]){
 validate(a,b,extras)
 check(Number.isFinite(hint)&&Math.abs(hint)<=3600,'hint')
 const left=Math.max(0,-hint),right=Math.min(a.seconds,b.seconds-hint)
 check(right-left>=20,'overlap')
 const points=[],verify=[],x=left+.58,step=(right-left-1.16)/32
 const model={a,b,extras,hint,points,verify}
 for(let i=0;i<17;i++){
  tick(i,55)
  points.push(await sample(a,b,x+step*i*2,hint,null))
 }
 Object.assign(model,fit(points))
 if(model.issue)return model
 const m=model.map=mapper(a,b,model.offset,model.ppm)
 if(m.hi-m.lo<.8*a.count||m.hi-m.lo<.8*b.seconds*a.rate){model.issue='crop';return model}
 for(let i=0;i<16;i++){
  tick(17+i,55)
  verify.push(await sample(a,b,x+step*(i*2+1),hint,m))
 }
 if(!coverage(verify))model.issue='unproven'
 else if(verify.some(p=>p.ok&&Math.abs(p.delta)>limit))model.issue='jump'
 const valid=[...points,...verify].filter(x=>x.ok)
 model.invert=valid.filter(x=>x.sign<0).length>valid.length/2
 if(valid.some(x=>(x.sign<0)!==model.invert))model.issue='polarity'
 model.sweep=await inspectOverlap(model,(done,total)=>tick(33+22*done/total,55,'sweep'))
 if(!model.issue&&model.sweep.blocked)model.issue='local'
 return model
}
async function listen(model,at,mode){
 const {a,b,map,offset}=model
 const n=Math.round(1.6*a.rate),start=bound(Math.round((at-.8)*a.rate),0,a.count-n)
 const left=await block(a,start,n)
 const m=mode==='fixed'?map:mapper(a,b,mode==='start'?offset:0,0)
 const right=await render(b,m,start,n,b.channel)
 return {left,right,start}
}
