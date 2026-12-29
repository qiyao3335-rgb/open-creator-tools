const mod=(i,n)=>((i%n)+n)%n
const point=(a,j,s=1)=>[a[j*3]*s,a[j*3+1]*s,a[j*3+2]*s]
const round6=x=>Math.round(x*1e6)/1e6
function suggest(clip,feet,pct){
 const {pts,n,duration}=clip
 return feet.map(id=>{
  const p=get(pts,id),a=Array.from({length:n+1},(_,i)=>p[3*i+1])
  const lo=Math.min(...a),span=Math.max(...a)-lo,top=lo+span*pct/100
  const mask=a.slice(1).map((v,i)=>span>1e-7&&Math.max(v,a[i])<=top+1e-8&&Math.abs(v-a[i])*n<=span*(.45+.095*pct))
  const clean=mask.slice()
  for(let j=0;j<n;j++)if(!mask[j]&&mask[mod(j-1,n)]&&mask[(j+1)%n])clean[j]=true
  return clean
 })
}
function windows(mask,min=1){
 const n=mask.length
 if(mask.every(Boolean))return []
 const list=[]
 for(let j=0;j<n;j++)if(mask[j]&&!mask[mod(j-1,n)]){
  let len=1
  while(len<n&&mask[(j+len)%n])len++
  if(len>=min)list.push({from:j,len})
 }
 return list
}
function setRange(mask,from,to,mode){
 const n=mask.length
 ok(nat(from)&&from<n&&nat(to)&&to<=n&&from!==to,'range')
 const end=to<from?n+to:to
 ok(end-from<n,'range')
 for(let j=from;j<end;j++)mask[j%n]=!!mode
}
function solve(clip,c){
 const {n,dt,duration:D,pts}=clip,{feet,masks,scale,target}=c
 ok(feet.length===2&&feet[0]!==feet[1]&&masks.length===2&&masks.every(m=>m.length===n&&m.every(v=>typeof v==='boolean')),'feet')
 ok(Number.isFinite(scale)&&scale>=.001&&scale<=100&&Number.isFinite(target)&&target>=.01&&target<=100,'bounds')
 const spans=[],issues=new Set(),warnings=new Set()
 const seam=[],min=Math.max(3,Math.ceil(.04/dt-1e-8)),per=[]
 let denom=0,dotX=0,dotZ=0
 for(const [side,id] of feet.entries()){
  const path=get(pts,id),mask=masks[side],list=windows(mask,min)
  const a=point(path,0,scale),b=point(path,n,scale)
  const gap=hyp(...a.map((x,j)=>b[j]-x));seam.push(gap)
  const range=axis=>{const v=Array.from({length:n+1},(_,i)=>path[i*3+axis]*scale);return Math.max(...v)-Math.min(...v)}
  const extent=hyp(range(0),range(2))
  if(gap>Math.max(.018,extent*.09))issues.add('openLoop')
  if(gap>.004)warnings.add('gap')
  if(!list.length)issues.add(side?'noR':'noL')
  if(mask.every(Boolean))issues.add('whole')
  if(list.length<windows(mask).length)warnings.add('tiny')
  if(list.length>4||mask.filter(Boolean).length/n>.75)warnings.add('odd')
  let W=0,X=0,Z=0
  for(const span of list){
   const {from,len}=span,arr=[]
   let dx=0,dz=0,w=0
   for(let k=0;k<=len;k++){
    const raw=from+k,j=raw<=n?raw:raw-n,[x,y,z]=point(path,j,scale),t=(k-len/2)*dt
    arr.push({x,y,z,t:k*dt});dx-=x*t;dz-=z*t;w+=t*t
   }
   const v=[dx/w,dz/w],speed=hyp(...v)
   spans.push({...span,side,arr,start:from*dt,seconds:len*dt,v,speed})
   W+=w;X+=dx;Z+=dz
  }
  per.push(W?[X/W,Z/W]:[0,0]);denom+=W;dotX+=X;dotZ+=Z
 }
 const v=denom?[dotX/denom,dotZ/denom]:[0,0],speed=hyp(...v)
 if(speed<.015)issues.add('slow')
 if(speed>100)issues.add('fast')
 const dir=speed?v.map(x=>x/speed):[0,0],rate=speed>0?target/speed:0
 const delta=hyp(per[0][0]-per[1][0],per[0][1]-per[1][1])/Math.max(.001,speed)
 if(delta>.25)warnings.add('uneven')
 if(delta>1)issues.add('conflict')
 if(rate>2.5||rate<.4)warnings.add('ratio')
 if(clip.stepped)warnings.add('step')
 let sum=0,count=0,worst=0,before=0,sy=0,travel=0
 for(const span of spans){
  const {arr}=span,o=arr[0]
  const drift=(p,s)=>hyp(p.x-o.x+dir[0]*s*p.t,p.z-o.z+dir[1]*s*p.t)
  let peak=0,raw=0
  for(const p of arr){
   const e=drift(p,speed)
   peak=Math.max(peak,e);raw=Math.max(raw,drift(p,target))
   sy=Math.max(sy,Math.abs(p.y-o.y))
   sum+=e*e;count++
  }
  travel=Math.max(travel,span.seconds*speed)
  span.peak=peak;span.raw=raw
  before=Math.max(before,raw);worst=Math.max(worst,peak)
 }
 if(worst>Math.max(.025,travel*.055))warnings.add('wobble')
 if(sy>Math.max(.025,travel*.12))warnings.add('lift')
 spans.sort((a,b)=>a.from-b.from||a.side-b.side)
 return {ok:!issues.size,issues:[...issues],warnings:[...warnings],spans,per,v,speed,rate,dir,before,worst,delta,seam,min,sy,distance:speed*D,rms:Math.sqrt(sum/(count||1))}
}
function defaults(clip,ids,scale=1,target=2.4){
 const feet=ids??[0,1].map(i=>findFoot(clip.nodes,i)),pct=12
 return {feet,masks:feet.every(x=>x>=0)?suggest(clip,feet,pct):[Array(clip.n).fill(false),Array(clip.n).fill(false)],scale,target,pct,custom:false}
}
function tighten(clip,cfg){
 const {dt,pts,n}=clip,minimum=Math.max(3,Math.ceil(.04/dt-1e-8))
 const med=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]
 return cfg.masks.map((mask,side)=>{
  const p=pts[cfg.feet[side]],out=mask.slice()
  for(const b of windows(mask,minimum)){
   const vel=Array.from({length:b.len},(_,k)=>{
    const i=(b.from+k)%n
    return [0,2].map(axis=>(p[3*i+3+axis]-p[3*i+axis])/dt)
   })
   const v=[0,1].map(a=>med(vel.map(x=>x[a])))
   const err=vel.map(x=>hyp(x[0]-v[0],x[1]-v[1]))
   const cap=Math.max(2.5*med(err),.075*hyp(...v),.015/cfg.scale)
   let start=0,end=b.len
   while(start<end&&err[start]>cap)start++
   while(end>start&&err[end-1]>cap)end--
   if(end-start<minimum||end-start<.55*b.len)continue
   for(let k=0;k<b.len;k++)if(k<start||k>=end)out[(b.from+k)%n]=false
  }
  return out
 })
}
function compact(clip,c,r){
 ok(r.ok,'invalid')
 const {duration:D,n,ci}=clip
 return {clip:ci,foot_nodes:c.feet.slice(),duration_s:D,ticks:n,scale:c.scale,game_mps:c.target,speed_mps:r.speed,playback:r.rate,cycle_m:r.distance,
  xz_mps:r.v,per_foot_xz_mps:r.per,peak_before_m:r.before,peak_fitted_m:r.worst,rms_m:r.rms,seam_m:r.seam,
  source:c.custom?'edited':'suggested',height_pct:c.pct,flags:r.warnings,steps:r.spans.map(s=>({foot:s.side,start_tick:s.from,ticks:s.len,phase:s.from/n,start_s:s.start,length_s:s.seconds,peak_before_m:s.raw,peak_fitted_m:s.peak}))}
}
