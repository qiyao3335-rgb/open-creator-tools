// Cross-correlation over the entire ±80 ms search range, normalized independently at every lag.
const fftPlans=new Map()
function probe(x,y,radius,hz){
 const n=x.length
 check(y.length===n+2*radius)
 let size=1;while(size<n+y.length-1)size*=2
 if(!fftPlans.has(size))fftPlans.set(size,new FFT(size))
 const f=fftPlans.get(size),X=new Float64Array(size),Y=new Float64Array(size)
 let mean=0,power=0
 for(const v of x)mean+=v/n
 for(let i=0;i<n;i++){const v=x[i]-mean;X[n-i-1]=v;power+=v*v}
 if(power<n*1e-10)return {score:0,lag:0,pol:0,valid:false,zero:0,second:0}
 Y.set(y)
 const A=f.createComplexArray(),B=f.createComplexArray()
 f.realTransform(A,X);f.realTransform(B,Y)
 for(let i=0;i<=size;i+=2){
  const re=A[i]*B[i]-A[i+1]*B[i+1]
  A[i+1]=A[i]*B[i+1]+A[i+1]*B[i];A[i]=re
 }
 f.completeSpectrum(A);f.inverseTransform(B,A)
 let sum=0,pow=0,peak=0,pos=radius
 const corr=new Float64Array(2*radius+1)
 for(let i=0;i<n;i++){sum+=y[i];pow+=y[i]*y[i]}
 for(let i=0;i<corr.length;i++){
  if(i){const a=y[i-1],b=y[i+n-1];sum+=b-a;pow+=b*b-a*a}
  const e=pow-sum*sum/n
  if(e<n*1e-10)continue
  corr[i]=bound(B[2*(n-1+i)]/Math.sqrt(e*power),-1,1)
  if(Math.abs(corr[i])>peak){peak=Math.abs(corr[i]);pos=i}
 }
 let second=0
 for(let i=0;i<corr.length;i++)if(Math.abs(i-pos)>Math.round(hz*.001))second=Math.max(second,Math.abs(corr[i]))
 return {lag:pos-radius,score:peak,second,pol:Math.sign(corr[pos]),zero:corr[radius],valid:peak>=.76&&peak-second>=.075}
}
function windows(w,uses=[]){
 const n=Math.min(Math.round(.12*w.rate),Math.floor(w.count/5),8192)
 const radius=Math.min(Math.round(.08*w.rate),Math.floor((w.count-n)/5))
 const width=w.count-n-radius*2,parts=Math.min(5,Math.floor(width/n)+1)
 const list=Array.from({length:parts},(_,i)=>({at:radius+Math.floor(width*i/(parts-1)),n,radius}))
 // Reserve up to three extra positions near take midpoints outside the first grid.
 for(const u of uses){
  if(list.length===parts+3)break
  if(!Number.isFinite(u.mid)||u.mid<=0||u.mid>=w.seconds)continue
  const at=bound(Math.round(u.mid*w.rate-n/2),radius,w.count-radius-n)
  if(list.some(p=>Math.abs(p.at-at)<n))continue
  list.push({at,n,radius,line:u.line})
 }
 return list.sort((a,b)=>a.at-b.at)
}
async function analyze(raw,revision,uses=[]){
 const [a,b]=await Promise.all([wave(raw.file),wave(revision.file)])
 const info={a,b,points:[],hard:true}
 for(const [key,reason] of [['rate','rate'],['channels','channels'],['count','duration']])if(a[key]!==b[key])return {...info,reason}
 const points=info.points
 for(const [i,{at,n,radius,line}] of windows(a,uses).entries()){
  const old=[],next=[]
  for(let ch=0;ch<a.channels;ch++){
   old.push(await block(a,at,n,ch))
   next.push(await block(b,at-radius,n+2*radius,ch))
  }
  const p={at,n,i,radius,line,links:[]}
  for(let ch=0;ch<a.channels;ch++){
   const m=probe(old[ch],next[ch],radius,a.rate)
   if(a.channels===2&&(!m.valid||m.score<.94||m.lag!==0||m.pol<0)){
    const alt=probe(old[ch],next[1-ch],radius,a.rate)
    if(alt.valid&&alt.score>.87&&alt.score>m.score+.12)m.opposite=true
   }
   p.links.push(m)
  }
  points.push(p)
 }
 const links=points.flatMap(p=>p.links)
 const votes=Array.from({length:a.channels},(_,ch)=>points.filter(p=>p.links[ch].valid).length)
 const drop=links.find(m=>m.valid&&m.lag!==0)
 if(links.some(m=>m.opposite))return {...info,reason:'crossed'}
 if(drop)return {...info,reason:'shift',lag:drop.lag}
 if(links.some(m=>m.valid&&m.pol<0))return {...info,reason:'inverted'}
 if(a.stamp!==null&&b.stamp!==null&&a.stamp!==b.stamp)return {...info,reason:'timecode'}
 let reason='aligned'
 if(links.every(m=>m.score<.18))return {...info,reason:'unrelated'}
 if(votes.some(v=>v<Math.max(2,Math.ceil(.6*points.length)))||links.some(m=>!m.valid&&m.zero<.6))reason='weak'
 else if(a.stamp!==b.stamp)reason='meta'
 return {...info,reason,hard:false}
}
function tier(m){
 return !m.valid?'weak':m.lag?'shift':m.pol<0?'inverted':'aligned'
}
async function listenBlock(t,p){
 if(!p)return null
 const secs=Math.min(t.a.seconds,1.35),size=Math.floor(t.a.rate*secs)
 const start=bound(Math.round(p.at+(p.n-size)/2),0,t.a.count-size)
 const [old,rev]=await Promise.all([block(t.a,start,size,-1),block(t.b,start,size,-1)])
 return {old,rev,start,rate:t.a.rate,channels:t.a.channels}
}
