const sum=a=>a.reduce((n,v)=>n+v,0)
function cumulative(holds,start=0){
 const t=[start]
 for(const h of holds)t.push(t.at(-1)+h)
 return t
}
function where(boundaries,ms){
 if(ms<boundaries[0]||ms>=boundaries.at(-1))return -1
 let a=0,b=boundaries.length-1
 while(b-a>1){
  const k=(a+b)>>1
  if(ms>=boundaries[k])a=k
  else b=k
 }
 return a
}
const basic=(n,ms)=>({pins:[[0,0],[n,Math.min(ms,n*65535)]],locks:[],min:1})
function allot(weights,budget,min){
 const n=weights.length
 need(budget>=min*n&&budget<=65535*n,'room')
 if(!n)return []
 if(sum(weights)===budget&&weights.every(x=>x>=min))return weights.slice()
 // The total of clamp(weight * scale, min, 65535) is piecewise linear.
 // Sweep exact breakpoints. Products are bounded by 2*(600*65535)^2.
 if(budget===min*n||budget===65535*n)return Array(n).fill(budget/n)
 const edges=weights.flatMap(w=>[[min,w,1],[65535,w,-1]])
 edges.sort(([a,b],[c,d])=>a*d-b*c)
 let fixed=min*n,slope=0
 for(const [limit,w,delta] of edges){
  const num=budget-fixed
  if(slope>0&&num*w<=limit*slope){
   let acc=0,used=0
   return weights.map(v=>{
    acc+=Math.max(min*slope,Math.min(65535*slope,v*num))
    const end=Math.floor((2*acc+slope)/(2*slope)),h=end-used
    used=end
    return h
   })
  }
  slope+=w*delta
  fixed-=limit*delta
 }
 need(false,'unsafe')
}
function solve(original,ms,settings){
 const n=original.length
 need(number(n,1,600)&&original.every(x=>number(x,1,65535))&&number(ms,1,180000),'bad')
 need(settings&&Array.isArray(settings.locks)&&Array.isArray(settings.pins),'settings')
 const {pins,locks,min}=settings
 need(number(min,1,1000)&&pins.length>=2&&pins.length<=n+1&&locks.length<=n,'settings')
 need(locks.every(i=>number(i,0,n-1))&&new Set(locks).size===locks.length,'settings')
 need(pins.every(p=>Array.isArray(p)&&p.length===2&&number(p[0],0,n)&&number(p[1],0,ms))&&pins[0][0]===0&&pins.at(-1)[0]===n,'settings')
 const fixed=new Set(locks),holds=original.slice()
 for(let k=1;k<pins.length;k++){
  const [a,left]=pins[k-1],[b,right]=pins[k]
  need(a<b&&left<right,'order')
  const open=[]
  let budget=right-left
  for(let i=a;i<b;i++){
   if(fixed.has(i))budget-=original[i]
   else open.push(i)
  }
  const next=allot(open.map(i=>original[i]),budget,min)
  open.forEach((i,j)=>holds[i]=next[j])
 }
 const starts=cumulative(holds,pins[0][1]),before=cumulative(original,pins[0][1])
 need(pins.every(([i,t])=>starts[i]===t)&&locks.every(i=>holds[i]===original[i])&&holds.every((h,i)=>number(h,fixed.has(i)?1:min,65535)),'unsafe')
 return {holds,starts,before,changed:holds.filter((x,i)=>x!==original[i]).length}
}
function alter(config,op,i,value){
 const c=structuredClone(config),n=c.pins.at(-1)[0]
 need(number(i,0,n),'settings')
 if(op==='pin'){
  c.pins=c.pins.filter(p=>p[0]!==i)
  c.pins.push([i,value]);c.pins.sort((a,b)=>a[0]-b[0])
 }else if(op==='remove'){
  need(i!==0&&i!==n,'settings')
  c.pins=c.pins.filter(p=>p[0]!==i)
 }else if(op==='lock'){
  need(i<n,'settings')
  if(c.locks.includes(i))c.locks=c.locks.filter(x=>x!==i)
  else c.locks.push(i)
  c.locks.sort((a,b)=>a-b)
 }else if(op==='min')c.min=value
 else need(false,'settings')
 return c
}
async function hash(data){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')
}
function tagRange(tag){
 need(tag&&number(tag.dir,0,3),'range')
 return tag.dir%2?[tag.high,tag.low]:[tag.low,tag.high]
}
function prepare(sprite,ms,settings){
 const n=sprite.original.length,range=settings.range===undefined?[0,n-1]:settings.range
 need(Array.isArray(range)&&range.length===2&&range.every(i=>number(i,0,n-1)),'range')
 const [a,b]=range
 if(settings.tag!==undefined&&settings.tag!==null){
  need(number(settings.tag,0,sprite.tags.length-1)&&tagRange(sprite.tags[settings.tag]).join()===range.join(),'range')
 }
 const order=Array.from({length:Math.abs(b-a)+1},(_,i)=>a+(a>b?-i:i))
 const local=order.map(k=>sprite.original[k]),full=sprite.original.slice()
 need(settings.keep===undefined||typeof settings.keep==='boolean','settings')
 const plan=solve(local,ms,settings)
 if(settings.keep)need(plan.starts.at(-1)-plan.starts[0]===sum(local),'length')
 order.forEach((k,i)=>full[k]=plan.holds[i])
 return {plan,order,local,full}
}
function scoped(a,b,ms,tag=null){
 return {...basic(Math.abs(b-a)+1,ms),range:[a,b],tag}
}
async function setup(ase,wav,png,session,ask){
 const sprite=readAse(ase),sound=readWav(wav)
 const marks=await Promise.all([hash(ase),hash(wav),png?hash(png):null])
 let settings=basic(sprite.frames.length,sound.ms)
 if(session){
  need(session.length<=65536,'settings')
  let save
  try{save=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(session))}catch{throw Error('settings')}
  need(save?.tool==='CelTether'&&[1,2].includes(save.version)&&JSON.stringify(save.marks)===JSON.stringify(marks),'different')
  settings={pins:save.pins,locks:save.locks,min:save.min}
  if(save.version===2){
   need(Array.isArray(save.range),'range')
   settings.range=save.range;settings.tag=save.tag??null;settings.keep=save.keep
  }
 }else if(ask&&sprite.frames.length>sound.ms){
  settings=await ask(sprite,sound.ms)
  need(settings,'cancelled')
 }
 return {sprite,sound,marks,settings,...prepare(sprite,sound.ms,settings)}
}
function deliver(job,practice,guide){
 const {sprite,sound,marks,settings}=job
 const {plan:{starts,before,holds},order,local,full}=prepare(sprite,sound.ms,settings)
 const keys=new Map(settings.pins),locked=new Set(settings.locks)
 const csv=['frame,original_ms,new_ms,original_wav_start_ms,new_wav_start_ms,new_wav_end_ms,pinned_start,locked']
 for(let i=0;i<holds.length;i++)csv.push([order[i]+1,local[i],holds[i],before[i],starts[i],starts[i+1],+keys.has(i),+locked.has(i)].join(','))
 const timeline=['frame,pass_index,original_ms,new_ms,original_file_start_ms,new_file_start_ms,changed']
 const oldTimes=cumulative(sprite.original),newTimes=cumulative(full),indices=new Map(order.map((k,i)=>[k,i+1]))
 full.forEach((v,i)=>timeline.push([i+1,indices.get(i)||'',sprite.original[i],v,oldTimes[i],newTimes[i],+(v!==sprite.original[i])].join(',')))
 const patched=writeAse(sprite,full)
 const range=[order[0],order.at(-1)]
 const manifest={tool:'CelTether',version:2,practice,marks,range,tag:settings.tag??null,keep:!!settings.keep,pins:settings.pins,locks:settings.locks,min:settings.min}
 const note='CelTether 1.1 / '+(practice?'PRACTICE ONLY / 練習用 / ':'')+'WAV '+starts[0]+'–'+starts.at(-1)+' ms\n'+
  'Single pass / 片道  F'+(range[0]+1)+' → F'+(range[1]+1)+'  ·  '+order.length+' / '+full.length+'\n'+
  'File duration / 全長  '+oldTimes.at(-1)+' → '+newTimes.at(-1)+' ms'+(settings.keep?'  ·  Locked / 固定':'')+'\n\n'
 const table=rows=>utf.encode('\ufeff'+rows.join('\r\n')+'\r\n')
 return zip(new Map([
  [practice?'practice.aseprite':'retimed.aseprite',patched],
  ['frames.csv',table(csv)],['timeline.csv',table(timeline)],
  ['session.json',utf.encode(JSON.stringify(manifest,null,2)+'\n')],
  ['READ-ME.txt',utf.encode(note+guide)]
 ]))
}
