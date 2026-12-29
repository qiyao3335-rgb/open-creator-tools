'use strict'
const Splice=(()=>{
 const {check}=AudioIO,block=262144,clamp=(a,l,h)=>Math.min(h,Math.max(l,a))
 const db=x=>20*Math.log10(Math.max(1e-10,Math.abs(x)))
 async function open(files,hot,floor,run){
  check(files.length===1||files.length===2,'pair')
  check((hot===0||hot===1)&&[0,-1,-3,-6,-12].includes(floor)&&[3,5,8].includes(run),'setting')
  const all=await Promise.all(files.map(AudioIO.parse))
  check(files.reduce((a,b)=>a+b.size,0)<=AudioIO.per,'limit')
  const {frames,rate}=all[0]
  check(frames>=rate/2,'short')
  check(all.every(a=>a.ch===(files.length===1?2:1)),'pair')
  check(all.every(a=>a.frames===frames&&a.rate===rate),'match')
  return {files:all,hot,floor,run,frames,rate,threshold:10**(floor/20)*.999,fade:Math.round(rate*.006),reach:Math.round(rate*.002),events:[],peak:0,overview:new Float32Array(1400)}
 }
 function hasher(m){
  const sums=new Array(m.files.length).fill(0)
  const add=(file,bytes)=>{const i=m.files.indexOf(file);sums[i]=crc32(bytes,sums[i])}
  const key=()=>sums.map((s,i)=>[m.files[i].float?'F':'I',m.files[i].width,s.toString(16).padStart(8,'0')].join('')).join('/')
  return {add,key}
 }
 async function read(m,from,to,hash){
  const a=await Promise.all(m.files.map(f=>AudioIO.slice(f,from,to,hash?.add)))
  if(a.length===2)return {x:a[m.hot],y:a[1-m.hot]}
  const x=new Float64Array(to-from),y=new Float64Array(x.length)
  for(let i=0;i<x.length;i++){x[i]=a[0][i*2+m.hot];y[i]=a[0][i*2+1-m.hot]}
  return {x,y}
 }
 function fit(x,y,idx,d){
  const n=idx.length
  let sx=0,sy=0,xx=0,yy=0,xy=0
  for(let i=0;i<n;i++){
   const a=x[idx[i]],b=y[idx[i]+d];sx+=a;sy+=b;xx+=a*a;yy+=b*b;xy+=a*b
  }
  xx-=sx*sx/n;yy-=sy*sy/n;xy-=sx*sy/n
  if(xx<1e-6*n||yy<1e-10*n)return null
  const gain=xy/yy,dc=(sx-gain*sy)/n,corr=clamp(Math.abs(xy)/Math.sqrt(xx*yy),0,1)
  return {gain,dc,corr,d}
 }
 function weight(e,i){
  if(i<e.left||i>=e.right)return 0
  if(i>=e.start&&i<e.end)return 1
  const t=i<e.start?(i-e.left)/(e.start-e.left):(e.right-1-i)/(e.right-e.end)
  return .5-.5*Math.cos(Math.PI*t)
 }
 // A group is a review unit. Its interior is not necessarily damaged.
 function rail(e,i,x){
  return i>=e.left&&i<e.right&&Math.abs(x)>=e.threshold&&Math.abs(Math.abs(x)-e.railLevel)<=.000055
 }
 function mix(e,i,x,y,mode=e.mode){
  if(mode==='peaks'){
   if(!rail(e,i,x))return x
   const candidate=e.gain*y+e.dc
   return candidate*Math.sign(x)>Math.abs(x)?candidate:x
  }
  const w=weight(e,i)
  return x+(e.gain*y+e.dc-x)*w
 }
 function choose(e,mode){
  check(e.reason==='ok'&&(mode==='peaks'||mode==='fade'&&e.fadeOK),'unsafe')
  e.mode=mode
  e.peak=mode==='peaks'?e.railPeak:e.fadePeak
  e.changed=mode==='peaks'?e.railChanges:e.fadeChanges
  e.protected=e.right-e.left-e.changed
 }
 // Detect short out-and-back discontinuities inside a clipped run. A strong
 // isolated jump must also stand above both local shoulders of the donor.
 function glitch(m,e,x,y,i){
  const at=j=>e.gain*y[j+e.d]+e.dc
  const value=at(i),before=at(i-1),jump=value-before
  if(Math.abs(jump)<Math.max(.085,e.railLevel*.12))return false
  const span=Math.max(8,Math.round(m.rate*.0005))
  for(let k=1;k<=Math.ceil(m.rate*.00025);k++){
   const end=i+k,fall=at(end-1)-at(end)
   if(jump*fall<=0||Math.abs(fall)<Math.abs(jump)*.45)continue
   const score=Math.min(Math.abs(fall),Math.abs(jump))
   let energy=0,near=0
   for(let s=1;s<=span;s++){
    const l=at(i-s)-at(i-s-1),r=at(end+s)-at(end+s-1)
    energy+=l*l+r*r;near=Math.max(near,Math.abs(l),Math.abs(r))
   }
   // Do not label a real step present in both recordings as a donor glitch.
   const dryJump=x[i]-x[i-1],dryFall=x[end-1]-x[end]
   if(Math.abs(jump-dryJump)<.6*score||Math.abs(fall-dryFall)<.6*score)continue
   if(score>Math.max(.085,9*Math.sqrt(energy/(2*span)),2.3*near))return true
  }
  return false
 }
 async function assess(m,e){
  const {frames,rate,reach,fade}=m
  const fail=reason=>{e.reason=reason;e.on=false}
  if(e.end-e.start>4*rate)return fail('long')
  const side=Math.round(rate*.22),from=Math.max(0,e.start-side-reach),to=Math.min(frames,e.end+side+reach)
  if(e.left<reach||e.right+reach>frames)return fail('edge')
  const {x,y}=await read(m,from,to)
  const a=e.start-from,b=e.end-from,l=e.left-from,r=e.right-from
  const step=Math.max(1,Math.floor(side/560))
  function clean(p,q){
   const idx=[]
   for(let i=Math.max(reach,p);i<Math.min(q,x.length-reach);i+=step){
    if(Math.abs(x[i])<m.threshold*.93)idx.push(i)
   }
   return idx
  }
  const first=clean(a-side,l),last=clean(r,b+side)
  if(Math.min(first.length,last.length)<48)return fail('edge')
  const all=first.concat(last),scores=[]
  let best=null
  for(let d=-reach;d<=reach;d++){
   const p=fit(x,y,all,d);if(!p)continue
   scores.push(p)
   if(!best||p.corr>best.corr)best=p
  }
  if(!best)return fail('quiet')
  const {d,gain,dc,corr}=best
  Object.assign(e,{d,gain,dc,corr})
  const u=fit(x,y,first,d),v=fit(x,y,last,d)
  if(!u||!v)return fail('quiet')
  if(corr<.975||Math.min(u.corr,v.corr)<.95)return fail('different')
  // A large peak can dominate the joint fit. Check each shoulder independently.
  for(let k=-reach;k<=reach;k++){
   if(Math.abs(k-d)<2)continue
   const before=fit(x,y,first,k),after=fit(x,y,last,k)
   if(before&&before.corr>u.corr+.001||after&&after.corr>v.corr+.001)return fail('drift')
  }
  if(scores.some(t=>Math.abs(t.d-d)>2&&t.corr>corr-.0015))return fail('ambiguous')
  if(Math.abs(gain)<1.25||Math.abs(gain)>32||Math.abs(dc)>.03)return fail('level')
  if(u.gain*v.gain<=0||Math.abs(db(u.gain/v.gain))>.65)return fail('vary')
  e.slopeSpread=Math.abs(db(u.gain/v.gain))
  // The positive and negative PCM16 ceilings differ by one code. Center the observed band.
  if(e.railHigh-e.railLow>.00011)return fail('uneven')
  e.threshold=m.threshold
  let power=0,err=0,railPeak=0,fadePeak=0,flat=0,prior=0,peakGain=0
  let seen=0,verified=0,clipped=false,missing=0,railChanges=0,fadeChanges=0
  let worst=0,edgeError=0,suspicious=false,uneven=false
  for(let i=l;i<r;i++){
   const z=y[i+d],recovered=gain*z+dc,orig=x[i],pos=i+from
   if(Math.abs(z)>=.999)return fail('backup')
   const precise=mix(e,pos,orig,z,'peaks'),blend=mix(e,pos,orig,z,'fade')
   railPeak=Math.max(railPeak,Math.abs(precise))
   fadePeak=Math.max(fadePeak,Math.abs(blend))
   if(precise!==orig)railChanges++
   if(blend!==orig)fadeChanges++
   if(rail(e,pos,orig)){
    seen++
    if(recovered*Math.sign(orig)<Math.abs(orig)-.08)missing++
    if(recovered*Math.sign(orig)>Math.abs(orig)+.0004)verified++
    peakGain=Math.max(peakGain,Math.abs(recovered)-Math.abs(orig))
    if(Math.abs(recovered)>m.threshold&&Math.abs(z-prior)<1e-10)flat++
    else flat=1
    if(flat>=4)clipped=true
    if(!suspicious&&glitch(m,e,x,y,i))suspicious=true
   }else{
    flat=0
    const diff=recovered-orig
    power+=orig*orig;err+=diff*diff
    worst=Math.max(worst,Math.abs(diff))
    if(rail(e,pos-1,x[i-1])||rail(e,pos+1,x[i+1]))edgeError=Math.max(edgeError,Math.abs(diff))
    if(pos>=e.start&&pos<e.end&&Math.abs(orig)>e.railLevel+.000055)uneven=true
   }
   prior=z
  }
  e.recovery=seen?verified/seen:0;e.error=Math.sqrt(err/Math.max(power,1e-10))
  Object.assign(e,{railPeak,fadePeak,railChanges,fadeChanges,worst,edgeError,seen})
  if(clipped)return fail('flat')
  if(uneven||seen<e.rails)return fail('uneven')
  if(missing||e.recovery<.83||peakGain<.015)return fail('shared')
  if(e.error>.19||!Number.isFinite(railPeak)||railPeak>16)return fail('inside')
  if(suspicious)return fail('spike')
  if(edgeError>Math.max(.025,.05*e.railLevel))return fail('transition')
  // A tolerable average error can hide a single foreign click in a healthy gap.
  // In those cases only the constrained substitution is offered.
  e.fadeOK=worst<=Math.max(.015,.035*e.railLevel)&&fadePeak<=16
  e.reason='ok';e.on=true;choose(e,'peaks')
 }
 async function scan(files,options={},notify=()=>{}){
  const m=await open(files,options.hot??0,options.floor??0,options.run??3)
  const {rate,frames,events,fade,threshold}=m,gap=Math.round(rate*.08),hash=hasher(m)
  let run=0,value=0,runMin=0,runMax=0
  function finish(end){
   if(run<m.run)return
   const start=end-run,prior=events.at(-1)
   if(prior&&start-prior.end<=gap){
    prior.railLow=Math.min(prior.railLow,runMin);prior.railHigh=Math.max(prior.railHigh,runMax)
    prior.railLevel=(prior.railLow+prior.railHigh)/2;prior.end=end;prior.right=Math.min(frames,end+fade);prior.rails+=run;prior.runs++
   }else{
    check(events.length<1200,'many')
    events.push({start,end,railLow:runMin,railHigh:runMax,railLevel:(runMin+runMax)/2,left:Math.max(0,start-fade),right:Math.min(frames,end+fade),rails:run,runs:1})
   }
  }
  for(let pos=0;pos<frames;pos+=block){
   const {x}=await read(m,pos,Math.min(frames,pos+block),hash)
   let peak=m.peak
   for(let i=0;i<x.length;i++){
    const s=x[i],v=Math.abs(s),k=pos+i,j=Math.floor(k*m.overview.length/frames)
    if(v>m.overview[j])m.overview[j]=v
    if(v>peak)peak=v
    if(v>=threshold&&run&&Math.abs(s-value)<=.00004){run++;runMin=Math.min(runMin,v);runMax=Math.max(runMax,v);continue}
    if(run)finish(k)
    run=v>=threshold?1:0;value=s;runMin=runMax=v
   }
   m.peak=peak;notify(.58*(pos+x.length)/frames)
  }
  finish(frames);m.key=hash.key()
  for(let i=0;i<events.length;i++){
   const e=events[i]
   await assess(m,e);notify(.58+.42*(i+1)/events.length)
  }
  const good=events.filter(e=>e.on)
  if(good.length>1){
   const offsets=good.map(e=>e.d)
   if(Math.max(...offsets)-Math.min(...offsets)>1){
    for(const e of good){e.reason='drift';e.on=false}
   }
  }
  notify(1);return m
 }
 function scale(m){
  const peak=m.events.reduce((v,e)=>e.on&&e.reason==='ok'?Math.max(v,e.peak):v,m.peak)
  return Math.min(1,10**(-1/20)/Math.max(1e-10,peak))
 }
 function render(m,x,y,origin,start,end,only=null){
  const z=x.slice(start-origin,end-origin)
  for(const e of only?[only]:m.events){
   if(!e.on||e.reason!=='ok'||e.right<=start||e.left>=end)continue
   for(let i=Math.max(e.left,start);i<Math.min(e.right,end);i++){
    const j=i-origin
    z[i-start]=mix(e,i,x[j],y[j+e.d])
   }
  }
  return z
 }
 async function excerpt(m,e){
  const len=Math.round(m.rate*.8)
  const center=e?Math.floor((e.start+e.end)/2):Math.floor(Math.min(m.frames*.5,m.rate))
  const start=Math.max(0,Math.min(center-len, (e?.start??center)-Math.round(.4*m.rate)))
  const end=Math.min(m.frames,Math.max(center+len,(e?.end??center)+Math.round(.4*m.rate)),start+m.rate*6)
  const origin=Math.max(0,start-m.reach)
  const {x,y}=await read(m,origin,Math.min(m.frames,end+m.reach))
  const orig=x.slice(start-origin,end-origin),aux=y.slice(start-origin,end-origin)
  const edited=render(m,x,y,origin,start,end),delta=new Float64Array(edited.length)
  const proposal=e?.reason==='ok'?render(m,x,y,origin,start,end,{...e,on:true}):orig
  let peak=1
  for(let i=0;i<aux.length;i++){
   if(e?.gain&&e.reason==='ok')aux[i]=(y[start-origin+i+e.d]??0)*e.gain+e.dc
   delta[i]=edited[i]-orig[i]
   peak=Math.max(peak,Math.abs(aux[i]),Math.abs(proposal[i]),Math.abs(edited[i]),Math.abs(delta[i]))
  }
  return {start,end,orig,aux,edited,delta,proposal,peak,rate:m.rate}
 }
 return {scan,choose,rail,weight,scale,db,render,read,hasher,excerpt,block}
})()
