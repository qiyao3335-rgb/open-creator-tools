// Inspect the mapped overlap only. Map coordinates are always unrounded A frames.
// Correlation on this low-rate grid is a diagnostic, not the export resampler.
const GRID=2000,HOP=400,HUNT=240,PACK=25
async function grid(w,first,d,n){
 const lo=Math.floor(first),hi=Math.ceil(first+n*d)
 const v=await block(w,lo,hi-lo)
 const x=new Float32Array(n),silent=new Uint8Array(n)
 let prev=0
 for(let i=0;i<n;i++){
  const a=first-lo+i*d,b=first-lo+(i+1)*d
  let y=0,live=0
  for(let j=Math.floor(a);j<b;j++){
   const value=v[j]||0
   if(value!==0)live=1
   y+=value*(Math.min(b,j+1)-Math.max(a,j))
  }
  y/=d
  x[i]=y-.78*prev;prev=y;silent[i]=1-live
 }
 return {x,silent}
}
function level(x){
 let s=0,q=0
 for(const v of x){s+=v;q+=v*v}
 return Math.sqrt(Math.max(0,(q-s*s/x.length)/x.length))
}
function classify(a,b,k,n,from,to,invert){
 const p={from,to,t:(from+to)/2,state:'uncertain',score:null,second:null,sign:0,delta:null,group:'review'}
 if(n<GRID/10){p.state='short';return p}
 const x=a.x.subarray(k,k+n),y=b.x.subarray(k+HUNT,k+HUNT+n)
 const left=level(x),right=level(y)
 // A flat line on one recorder is a stronger signal than two quiet channels.
 if(left>.001&&b.silent.subarray(k+HUNT,k+HUNT+n).every(v=>v)){p.state='muteB';return p}
 if(right>.001&&a.silent.subarray(k,k+n).every(v=>v)){p.state='muteA';return p}
 if(left<.00011&&right<.00011){p.state='quiet';p.group='quiet';return p}
 if(Math.min(left,right)<.00003)return p
 const hit=match(x,b.x.subarray(k,k+n+2*HUNT),7)
 const dt=(hit.pos-HUNT)/GRID,margin=hit.best-hit.second
 p.score=hit.best;p.second=hit.second;p.sign=hit.sign
 const unique=hit.best>=.58&&margin>=.115&&Math.abs(dt)<.1195
 const near=Math.abs(dt)<=limit
 if(!near&&unique){p.state='slip';p.delta=dt;return p}
 if(!near&&Math.abs(dt)<.1195&&hit.best>=.45&&margin>=.17){p.state='possible';p.delta=dt;return p}
 if(near&&invert!==(hit.sign<0)&&unique){p.state='reversed';p.delta=dt;return p}
 if(near&&invert===(hit.sign<0)&&hit.best>=.39&&margin>=.065){
  p.state='aligned';p.delta=dt;p.group='clear';return p
 }
 if(hit.best<.28&&Math.min(left,right)>=.001)p.state='unrelated'
 return p
}
function spans(rows){
 const groups=[]
 for(let l=0;l<rows.length;){
  const kind=rows[l].state
  let r=l+1
  while(r<rows.length&&rows[r].state===kind){
   // A run of unrelated peak locations is inconclusive.
   if(kind==='slip'&&Math.abs(rows[r].delta-rows[r-1].delta)>.0015)break
   r++
  }
  let hold=false
  const count=r-l,seconds=rows[r-1].to-rows[l].from
  if(kind==='unrelated'){
   // Evidence on both sides distinguishes a local break from a weak recording.
   const bracket=part=>part.some(p=>p.state==='aligned')
   hold=seconds>=1.2-1e-8&&bracket(rows.slice(Math.max(0,l-10),l))&&bracket(rows.slice(r,r+10))
  }else if(['slip','reversed','muteA','muteB'].includes(kind))hold=seconds>=.4-1e-8&&count>=2
  if(hold)for(let i=l;i<r;i++)rows[i].group='blocked'
  else for(let i=l;i<r;i++)if(rows[i].detail?.confirmed)rows[i].group='blocked'
  l=r
 }
 for(let l=0;l<rows.length;){
  const group=rows[l].group
  let r=l+1
  while(r<rows.length&&rows[r].group===group&&(group!=='blocked'||rows[r].state===rows[l].state)){
   if(rows[l].state==='slip'&&rows[r].state==='slip'&&rows[r-1].state==='slip'&&Math.abs(rows[r].delta-rows[r-1].delta)>.0015)break
   r++
  }
  if(group==='blocked'||group==='review'&&(rows[r-1].to-rows[l].from>=.8-1e-8||rows.slice(l,r).some(p=>['slip','possible','reversed','muteA','muteB'].includes(p.state)))){
   const part=rows.slice(l,r),same=part.every(p=>p.state===rows[l].state)
   const state=same?rows[l].state:'uncertain',delta=['slip','possible'].includes(state)?median(part.map(p=>p.delta)):null
   groups.push({group,state,from:part[0].from,to:part.at(-1).to,delta,firstIndex:l,endIndex:r,focus:l+Math.floor((r-l)/2)})
  }
  l=r
 }
 return groups
}
// For isolated candidate slips, measure two disjoint 56 ms pieces again.
// This path uses the actual 64-tap output resampler and a finer search grid.
async function checkDetail(m,row){
 const {a,b,map,invert}=m
 const margin=Math.round(.12*a.rate),start=Math.round((row.t-row.delta-.056)*a.rate)
 const hop=Math.ceil(.056*a.rate),n=2*hop
 if(start<map.lo||start+n>map.hi)return null
 const [ref,guide]=await Promise.all([block(a,start,n),render(b,map,start-margin,n+2*margin,b.channel)])
 const samples=[]
 for(const k of [0,hop]){
  const x=reduce(ref.subarray(k),a.rate,8000,448)
  const y=reduce(guide.subarray(k),a.rate,8000,448+1920)
  const hit=match(x,y,24),delta=(hit.pos-960)/8000
  samples.push({delta,peak:hit.best*hit.sign,next:hit.second})
 }
 const confirmed=samples.every(h=>Math.abs(h.peak)>=.72&&Math.abs(h.peak)-h.next>=.12&&
  (h.peak<0)===invert&&Math.abs(h.delta)>limit&&Math.abs(h.delta-row.delta)<.0009)&&
  Math.abs(samples[0].delta-samples[1].delta)<.0003
 return {confirmed,from:start/a.rate,samples}
}
async function inspectOverlap(m,tick=()=>{}){
 const {a,b,map,invert}=m
 const rows=[],unit=a.rate/GRID,step=a.rate/5,total=map.hi-map.lo
 check(total>=a.rate&&Number.isSafeInteger(step),'range')
 for(let i=0;i<total;i+=PACK*step){
  tick(i,total*1.05)
  const base=map.lo+i,len=Math.min(total-i,PACK*step),n=Math.ceil(len/unit)
  const [u,v]=await Promise.all([grid(a,base-unit,unit,n+1),grid(b,map.at+(base-(HUNT+1)*unit)*map.step,unit*map.step,n+2*HUNT+1)])
  for(let k=0;k<len;k+=step){
   const span=Math.min(step,len-k),p=classify(u,v,1+k/step*HOP,Math.floor(span/unit),(base+k)/a.rate,(base+k+span)/a.rate,invert)
   rows.push(p)
  }
 }
 spans(rows)
 const suspects=rows.filter(r=>r.group==='review'&&(r.state==='slip'||r.state==='possible'))
 const refinements=Math.min(96,suspects.length)
 for(let i=0;i<refinements;i++){
  tick(1+.05*i/refinements,1.05)
  const p=suspects[i]
  p.detail=await checkDetail(m,p)
  if(p.detail?.confirmed){
   p.state='slip'
   p.delta=median(p.detail.samples.map(s=>s.delta))
  }
 }
 tick(total,total)
 const events=spans(rows)
 const counts={blocked:0,clear:0,review:0,quiet:0}
 for(const p of rows)counts[p.group]++
 return {rows,events,counts,blocked:events.some(g=>g.group==='blocked'),requiresReview:events.length>0||counts.clear<.5*rows.length,lo:map.lo/a.rate,hi:map.hi/a.rate}
}
function exportSweep(m){
 const {rows,events,counts,blocked,lo,hi}=m.sweep
 const audit={grid_Hz:GRID,hop_ms:200,search_ms:120,from_A_s:lo,to_A_s:hi,segments:rows.length,counts,blocked,events,requiresReview:m.sweep.requiresReview,
  refinements:rows.flatMap((p,i)=>p.detail?[{index:i,...p.detail}]:[]),
  notes:'A seconds, end exclusive. B columns are predicted positions, not measured cut boundaries. Positive residual means B is late after the global fit. Quiet, ambiguous and short cells carry no timing guarantee. ISO channels were not inspected.'}
 const text=['A_start_s,A_end_s,B_predicted_start_s,B_predicted_end_s,group,state,peak_signed,next_peak_abs,residual_ms,detail_confirmed']
 const sec=v=>v.toFixed(6),bTime=v=>sec(bound(m.offset+v*(1+m.ppm/1e6),0,m.b.seconds))
 for(const r of rows)text.push([sec(r.from),sec(r.to),bTime(r.from),bTime(r.to),r.group,r.state,r.score===null?'':(r.score*r.sign).toFixed(6),r.second===null?'':r.second.toFixed(6),r.delta===null?'':(1000*r.delta).toFixed(5),r.detail?Number(r.detail.confirmed):''].join(','))
 const labels=events.map((e,i)=>[sec(e.from),sec(e.to),'DriftSlate '+(i+1)+' '+e.group+' '+e.state+(e.delta===null?'':' '+(e.delta*1000).toFixed(2)+' ms')].join('\t'))
 return {audit,csv:utf.encode('\ufeff'+text.join('\r\n')+'\r\n'),labels:labels.length?utf.encode(labels.join('\n')+'\n'):null}
}
