'use strict'
const utf=new TextEncoder(),CAP=256*1024*1024
const rates={23.976:[24,24000,1001],24:[24,24,1],25:[25,25,1],29.97:[30,30000,1001],30:[30,30,1],50:[50,50,1],59.94:[60,60000,1001],60:[60,60,1],'29.97df':[30,30000,1001],'59.94df':[60,60000,1001]}
function check(ok,code,where=''){if(!ok)throw Object.assign(new Error(code+' '+where),{code,where})}
const pad=n=>String(n).padStart(2,'0')
function isDF(fps){return fps==='29.97df'||fps==='59.94df'}
function displayRate(fps){return isDF(fps)?fps.slice(0,-2)+' DF':fps+' NDF'}
function frames(text,fps,where=''){
 const df=isDF(fps)
 check(Object.hasOwn(rates,fps)&&typeof text==='string'&&(df?/^\d\d:\d\d:\d\d[:;]\d\d$/:/^\d\d:\d\d:\d\d:\d\d$/).test(text),'time',where)
 const [h,m,s,f]=text.split(/[:;]/).map(Number),rate=rates[fps][0],minutes=h*60+m
 check(h<24&&m<60&&s<60&&f<rate,'time',where)
 const skip=df?rate/15:0
 check(!(m%10&&s===0&&f<skip),'skip',where)
 return (minutes*60+s)*rate+f-skip*(minutes-Math.floor(minutes/10))
}
function tc(n,fps){
 const rate=rates[fps][0],df=isDF(fps)
 if(df){
  const skip=rate/15,minute=60*rate-skip,ten=minute*10+skip
  const group=Math.floor(n/ten),remainder=n%ten
  n+=skip*(group*9+Math.max(0,Math.floor((remainder-skip)/minute)))
 }
 const s=Math.floor(n/rate)
 return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')+(df?';':':')+pad(n%rate)
}
function point(f,sr,fps){
 const [,num,den]=rates[fps]
 return Math.round(f*sr*den/num)
}
// Ordinary sessions keep the original relative rounding. Timestamp alignment
// needs a common midnight origin so an independently spotted sample stays put.
function atA(m,f){return m.clock==='bwf'?point(f,m.sr,m.fps)-m.baseA:point(f-m.origin,m.sr,m.fps)}
function atB(m,f){return m.clock==='bwf'?point(f,m.sr,m.fps)-m.baseB:point(f-m.start,m.sr,m.fps)}
function alignClock(waves,clock,origin,last,fps){
 const sr=waves[0].sr,absolute=point(origin,sr,fps),day=sr*86400
 const anchored=clock==='bwf',any=waves.some(w=>w.ref!=null)
 check(['check','bwf','manual'].includes(clock),'sync')
 check(waves.every(w=>w.sr===sr),'aligned')
 const need=anchored?point(last,sr,fps)-absolute:point(last-origin,sr,fps)
 if(anchored)check(absolute<day&&absolute+need<=day,'midnight')
 const aligned=waves.map((w,i)=>{
   const label='WAV '+pad(i+1),known=Number.isSafeInteger(w.ref)&&w.ref>=0&&w.ref<day
   if(anchored||clock==='check'&&any){
    check(known,'missingRef',label)
    const diff=absolute-w.ref
    const loc=label+'  '+(diff>0?'+':'')+diff+' samples'
    if(anchored)check(diff>=0,'late',loc)
    else check(diff===0,'shift',loc)
   }
   const trim=anchored?absolute-w.ref:0
   if(anchored)check(w.n>=need+trim,'tail',label+'  '+(need+trim-w.n)+' samples')
   return {...w,originalN:w.n,trim,n:w.n-trim,data:trim?w.data.subarray(trim*w.block):w.data}
 })
 if(!anchored)check(aligned.every(w=>w.n===waves[0].n),'aligned')
 const n=Math.min(...aligned.map(w=>w.n))
 check(n>=need,'short',String(need-n))
 return {aligned,n,need,any}
}
function edl(text,fps,mode,side=''){
 check(typeof text==='string'&&text.length<=2097152&&!/[\0\ufffd]/.test(text),'text',side)
 check(['name','reel'].includes(mode)&&Object.hasOwn(rates,fps),'format',side)
 const a=[]
 let last=null,fcm=false
 for(const [i,raw] of text.replace(/^\ufeff/,'').split(/\r\n?|\n/).entries()){
   const line=raw.trim(),w=side+' L'+(i+1)
   if(!line)continue
   if(/^TITLE\s*:/i.test(line)){check(!a.length,'syntax',w);continue}
   if(/^FCM\s*:/i.test(line)){
    const correct=isDF(fps)?/^FCM\s*:\s*DROP FRAME$/i:/^FCM\s*:\s*NON-DROP FRAME$/i
    check(!a.length&&!fcm&&correct.test(line),'drop',w)
    fcm=true;continue
   }
   if(line.startsWith('*')){
    const c=line.match(/^\*\s*FROM CLIP NAME:\s*(.*)$/i)
    if(c){check(last&&!last.name&&c[1].trim().length>0&&c[1].length<=512,'name',w);last.name=c[1].trim()}
    else check(!/^\*\s*(?:TO CLIP NAME|SPEED|MOTION EFFECT|FREEZE FRAME|TIMEWARP|M2\b)/i.test(line),'transition',w)
    continue
   }
   check(!isDF(fps)||fcm,'drop',w)
   const p=line.split(/\s+/)
   check(/^\d{1,8}$/.test(p[0])&&p[1]&&p[1].length<=128,'syntax',w)
   check(p[2]==='V'&&p[3]==='C'&&p.length===8,'transition',w)
   const [s,e,r,q]=p.slice(4).map(v=>frames(v,fps,w))
   check(q>r&&e>s&&e-s===q-r,'speed',w)
   check(!last||last.q<=r,'order',w)
   last={event:p[0],reel:p[1],s,e,r,q,w,name:'',idx:a.length}
   a.push(last);check(a.length<=1500,'limit',w)
 }
 check(a.length,'empty',side)
 check(!isDF(fps)||fcm,'drop',side)
 for(const v of a){
  v.blank=/^(BL|BLACK|BLK)$/i.test(v.reel)
  if(v.blank){v.key=null;continue}
  v.key=mode==='name'?v.name:v.reel
  check(v.key&&!/^(AX|BL|BLACK|BLK|UNKNOWN|NONE|NULL|N\/A|0+|<.*>)$/i.test(v.key),mode==='name'?'name':'reel',v.w)
 }
 return a
}
// Intersect half-open source ranges. Each breakpoint can change the set of eligible occurrences.
function match(old,fresh,start){
 let cursor=start,count=0
 const blocks=[],byKey=new Map()
 for(const v of old)if(v.key){
  if(!byKey.has(v.key))byKey.set(v.key,[])
  byKey.get(v.key).push(v)
 }
 function add(r,q,item,src,options,reason){
  check(blocks.length<5000&&options.length<=32,'complex',tcSafe(item))
  count+=options.length;check(count<40000,'complex')
  blocks.push({r,q,item,src,options,reason,choice:options.length===1?0:null})
 }
 function tcSafe(item){return item?.w||''}
 for(const v of fresh){
  if(v.r>cursor)add(cursor,v.r,null,null,[],'gap')
  cursor=v.q
  if(v.blank){add(v.r,v.q,v,null,[],'blank');continue}
  const eligible=(byKey.get(v.key)||[]).filter(b=>v.e>b.s&&b.e>v.s)
  const points=[...new Set([v.s,v.e,...eligible.flatMap(b=>[Math.max(b.s,v.s),Math.min(b.e,v.e)])])].sort((a,b)=>a-b)
  for(let i=0;i<points.length-1;i++){
   const u=points[i],end=points[i+1]
   const options=eligible.filter(b=>b.s<=u&&end<=b.e).map(b=>({old:b,at:b.r+u-b.s}))
   add(v.r+u-v.s,v.r+end-v.s,v,u,options,!options.length?'insert':options.length===1?'match':'repeat')
  }
 }
 return blocks
}
function session({before,after,waves,fps,mode,oldTC='',newTC='',sample=false,clock='check'}){
 const old=edl(before,fps,mode,'A'),fresh=edl(after,fps,mode,'B')
 check(clock!=='bwf'||!oldTC,'autoOrigin')
 const origin=oldTC?frames(oldTC,fps,'WAV'):old[0].r
 const start=newTC?frames(newTC,fps,'OUT'):fresh[0].r
 check(origin<=old[0].r&&start<=fresh[0].r,'start')
 check(waves?.length&&waves.length<=4,'files')
 const {sr}=waves[0],end=fresh.at(-1).q
 const baseA=point(origin,sr,fps),baseB=point(start,sr,fps)
 const {aligned,n,need,any}=alignClock(waves,clock,origin,old.at(-1).q,fps)
 const size=clock==='bwf'?point(end,sr,fps)-baseB:point(end-start,sr,fps)
 const stride=waves.reduce((t,c)=>c.block+t,0)
 check(size*stride<=CAP&&waves.reduce((s,w)=>s+w.n*w.block,0)<=CAP,'size')
 const ids=new Map()
 for(const v of [...old,...fresh]){
  if(!v.key)continue
  const other=mode==='name'?v.reel:v.name
  if(!other||/^(AX|UNKNOWN|NONE|NULL|N\/A|0+)$/i.test(other))continue
  check(!ids.has(v.key)||ids.get(v.key)===other,'identity',v.w)
  ids.set(v.key,other)
 }
 const blocks=match(old,fresh,start)
 check(blocks.some(b=>b.options.length),'noMatch')
 return {old,fresh,origin,start,end,size,n,sr,fps,mode,waves:aligned,blocks,sample,extra:n-need,clock,baseA,baseB,need,hasRef:any,canStamp:baseB+size<=sr*86400}
}
function status(b){
 return b.choice===-1?'mute':b.choice===null?b.reason:b.options.length===1?'match':'picked'
}
function decide(b,i){check(i===-1||Number.isInteger(i)&&b.options[i],'choice');b.choice=i}
function totals(m){
 let copy=0,silent=0,wait=0,unknown=0,repeat=0
 for(const b of m.blocks){
  const n=b.q-b.r
  if(b.choice===null){wait++;if(b.options.length)repeat++;else unknown++}
  else if(b.choice===-1)silent+=n
  else copy+=n
 }
 return {copy,silent,wait,unknown,repeat,total:m.end-m.start}
}
function rampAt(m,i,defaultMs){
 const ms=m.blocks[i]?.ramp??defaultMs
 check([0,2,5,10].includes(ms),'fade')
 return ms
}
function runs(m,fade=0,dry=false){
 check([0,2,5,10].includes(fade),'fade')
 const plan=[]
 // Preserve sound across neighboring picture cuts if the old mix was contiguous.
 for(const [i,b] of m.blocks.entries()){
  const old=b.options[b.choice]?.at??null,prev=plan.at(-1)
  if(prev&&old!==null&&prev.old!==null&&old===prev.old+prev.q-prev.r){
   prev.q=b.q;prev.last=i
  }else plan.push({r:b.r,q:b.q,old,first:i,last:i})
 }
 for(const g of plan){
  g.to=atB(m,g.r);g.stop=atB(m,g.q)
  if(g.old===null)continue
  g.from=atA(m,g.old)
  const n=atA(m,g.old+g.q-g.r)-g.from
  g.adjust=g.stop-g.to-n;check(Math.abs(g.adjust)<=1,'round')
  g.count=Math.min(n,g.stop-g.to)
  check(g.from>=0&&g.from+g.count<=m.n,'short')
  const edge=i=>dry?0:Math.min(Math.round(m.sr*rampAt(m,i,fade)/1000),Math.floor(g.count/2))
  g.left=g.to?edge(g.first):0;g.right=g.stop<m.size?edge(g.last+1):0
 }
 return plan
}
function mapCSV(m,fade){
 const lines=[['block','state','basis','new_event','new_in','new_out_exclusive','source_in','old_event','old_in','old_out_exclusive','options','output_start_sample','output_end_sample','run','sample_adjust_at_run_end','fade_in_samples','fade_out_samples']]
 const C=n=>tc(n,m.fps)
 for(const [id,g] of runs(m,fade).entries())for(let i=g.first;i<=g.last;i++){
  const b=m.blocks[i],c=b.options[b.choice]
  lines.push([i+1,status(b),b.reason,b.item?.event,C(b.r),C(b.q),b.src===null?'':C(b.src),c?.old.event,c?C(c.at):'',c?C(c.at+b.q-b.r):'',b.options.length,atB(m,b.r),atB(m,b.q),id+1,i===g.last?g.adjust:'',i===g.first?g.left:'',i===g.last?g.right:''])
 }
 return lines.map(r=>r.join(',')).join('\r\n')+'\r\n'
}
function handoff(m,fade,names=false){
 const data=new Map([['cut-map.csv',utf.encode(mapCSV(m,fade))]])
 const label=f=>(atB(m,f)/m.sr).toFixed(8)
 const list=m.blocks.map((b,i)=>[label(b.r),label(b.q),'#'+(i+1)+' '+status(b)+' '+b.reason+' '+tc(b.r,m.fps)].join('\t'))
 data.set('regions.txt',utf.encode(list.join('\r\n')+'\r\n'))
 if(names){
  const clean=v=>v.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ')
  const detail=[...m.waves.map((w,i)=>'guide-'+pad(i+1)+'.wav  ←  '+clean(w.name)),'',...m.blocks.map((b,i)=>'#'+(i+1)+'  '+tc(b.r,m.fps)+'  '+clean(b.item?.key||'—'))]
  data.set('sources.txt',utf.encode(detail.join('\r\n')+'\r\n'))
 }
 return data
}
