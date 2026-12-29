// Discover first. Revisit the same validated sites to rewrite a detached copy.
function translateEvent(e,engine,ref,asset,caution,stop){
 const call=(kind,id,why,line)=>ref(kind,id,id,why,line)[0]
 const bounds=(ok,line)=>need(ok,'shape',line)
 if(!keys(e,['id','name','list','trigger','switchId'])||!int(e.trigger,0,2)||!int(e.switchId,0,9999)){
  stop('event',0);return
 }
 if(e.trigger){
  e.switchId=call('S',e.switchId,'trigger',0)
  caution('auto',0)
 }
 if(!e.list.length||e.list.at(-1)?.code!==0||e.list.at(-1)?.indent!==0)stop('end',e.list.length)
 let line=0
 function phrase(s){
  bounds(words(s,16384),line)
  need(!s.includes('\x1b'),'dynamic',line)
  // Consume doubled slashes first, matching the editor's escape convention.
  return s.replace(/\\\\|\\[vV]\[(\d+)\]|\\[a-zA-Z]+|\\./g,(token,num)=>{
   if(num!=null)return token.slice(0,3)+call('V',Number(num),'message',line)+']'
   if(/^\\v/i.test(token))fail('dynamic',line)
   if(/^\\n$/i.test(token))fail('database',line)
   if(/^\\[a-z]/i.test(token)&&!/^\\(G|I|C|P|PX|PY|FS)$/i.test(token))fail('escape',line)
   if(/^\\[IP]$/i.test(token))caution('icons',line)
   return token
  })
 }
 const record=(kind,v)=>{
  bounds(words(v,512),line)
  if(!v)return
  need(!/[\x00-\x1f\\:*?"<>|]/.test(v)&&!v.split('/').some(x=>!x||x==='.'||x==='..'),'file',line)
  asset(kind+'/'+v,line)
 }
 const labels=new Set(),jumps=[]
 for(const [i,cmd] of e.list.entries()){
  line=i+1
  try{
   bounds(keys(cmd,['code','indent','parameters'])&&int(cmd.code,0,9999)&&int(cmd.indent,0,200)&&Array.isArray(cmd.parameters),line)
   const p=cmd.parameters,c=cmd.code
   const argc=(lo,hi=lo)=>bounds(p.length>=lo&&p.length<=hi,line)
   const variable=(j,why)=>{p[j]=call('V',p[j],why,line)}
   const integers=(a,b)=>bounds(p.slice(a,b).every(v=>int(v,-99999999)),line)
   const interval=kind=>{[p[0],p[1]]=ref(kind,p[0],p[1],'range',line)}
   switch(c){
    case 0:case 112:case 113:case 115:case 221:case 222:
    case 403:case 404:case 411:case 412:case 413:case 243:case 244:case 251:
     argc(0);break
    case 101:
     argc(4,engine==='MZ'?5:4)
     record('img/faces',p[0]);integers(1,4)
     if(p.length===5)p[4]=phrase(p[4])
     break
    case 401:case 405:argc(1);p[0]=phrase(p[0]);break
    case 102:
     argc(5);bounds(Array.isArray(p[0])&&int(p[0].length,1,6),line)
     p[0]=p[0].map(phrase);integers(1);break
    case 402:
     argc(2);bounds(int(p[0],0,5),line);p[1]=phrase(p[1]);break
    case 103:
     argc(2);variable(0,'input');bounds(int(p[1],1,8),line);break
    case 105:argc(2);bounds(int(p[0])&&typeof p[1]==='boolean',line);break
    case 108:case 408:
     argc(1);bounds(words(p[0],16384),line);caution('comment',line);break
    case 111:
     if(p[0]===0){
      argc(3);p[1]=call('S',p[1],'if',line);bounds(int(p[2],0,1),line)
     }else if(p[0]===1){
      argc(5);variable(1,'if');bounds(int(p[2],0,1)&&int(p[4],0,5),line)
      if(p[2]===1)variable(3,'operand');else integers(3,4)
     }else fail(p[0]===12?'script':'condition',line)
     break
    case 117:argc(1);p[0]=call('E',p[0],'call',line);break
    case 118:case 119:
     argc(1);bounds(words(p[0],1024)&&p[0].length>0,line)
     if(c===118){need(!labels.has(p[0]),'label',line);labels.add(p[0])}
     else jumps.push([p[0],line])
     break
    case 121:
     argc(3);bounds(int(p[2],0,1),line);interval('S');break
    case 122:
     if(p[3]===4)fail('script',line)
     if(p[3]===3)fail('gamedata',line)
     argc(p[3]===2?6:5);bounds(int(p[2],0,5)&&int(p[3],0,2),line)
     interval('V')
     if(p[3]===1)variable(4,'operand')
     else{integers(4);if(p[3]===2)bounds(p[4]<=p[5],line)}
     break
    case 125:
     argc(3);bounds(int(p[0],0,1)&&int(p[1],0,1),line)
     if(p[1]===1)variable(2,'gold');else integers(2)
     caution('world',line);break
    case 230:case 242:case 246:argc(1);integers(0);break
    case 231:case 232:
     if(c===231){argc(10);record('img/pictures',p[1])}
     else{argc(12,13);bounds((p[1]===null||p[1]===0||p[1]==='')&&typeof p[11]==='boolean',line)}
     bounds(int(p[3],0,1)&&int(p[0],1,100),line)
     integers(2,10)
     if(p[3]===1){variable(4,'x');variable(5,'y')}
     if(c===232){integers(10,11);integers(12)}
     caution('picture',line);break
    case 233:case 235:argc(c===233?2:1);integers(0);caution('picture',line);break
    case 241:case 245:case 249:case 250:{
     argc(1);const a=p[0]
     bounds(keys(a,['name','volume','pitch','pan'])&&int(a.volume,0,100)&&int(a.pitch,0,200)&&int(a.pan,-100,100),line)
     record('audio/'+({241:'bgm',245:'bgs',249:'me',250:'se'})[c],a.name);break
    }
    case 261:argc(1);record('movies',p[0]);break
    case 355:case 655:case 356:case 357:case 657:fail('script',line)
    default:fail('unsupported',line)
   }
  }catch(err){if(!err.code)throw err;stop(err.code,line,cmd?.code)}
 }
 for(const [name,i] of jumps)if(!labels.has(name))stop('label',i,119)
}
function plan(src,dst,selected){
 need(src.engine===dst.engine,'family')
 const roots=[...new Set(selected)].sort((a,b)=>a-b)
 need(roots.length&&roots.every(n=>int(n,1,9999)),'roots')
 const seen={E:new Set(roots),S:new Set(),V:new Set()},queue=roots.slice()
 const notes=[],edges=[],refs=[],assets=new Map(),commands=[]
 let touches=0,total=0,blocked=0
 const note=(id,level,reason,line,code)=>{
  if(level==='stop')blocked++
  need(notes.length<30000,'complex')
  notes.push({id,level,reason,line,code:int(code,0,9999)?code:null})
 }
 for(let k=0;k<queue.length;k++){
  const id=queue[k],e=src.tables.E[id]
  need(k<500,'complex')
  if(!usable(e)){note(id,'stop','missing',0);continue}
  total+=e.list.length
  need(total<=30000,'complex')
  const ref=(type,lo,hi,why,line)=>{
   if(!int(lo,1,9999)||!int(hi,lo,9999)||hi>=src.tables[type].length){
    note(id,'stop','bounds',line,e.list[line-1]?.code);return [lo,hi]
   }
   touches+=hi-lo+1
   need(touches<=300000&&refs.length<60000,'complex')
   for(let a=lo;a<=hi;a++){
    if(type==='E'&&!seen.E.has(a))queue.push(a)
    seen[type].add(a)
   }
   if(type==='E')edges.push({id,child:lo,line})
   refs.push({id,type,lo,hi,why,line})
   return [lo,hi]
  }
  translateEvent(structuredClone(e),src.engine,ref,
   (file,line)=>{if(!assets.has(file))assets.set(file,{file,id,line,count:0});assets.get(file).count++},
   (why,line)=>note(id,'review',why,line,e.list[line-1]?.code),
   (why,line,code)=>{if(why==='complex')fail(why);note(id,'stop',why,line,code)})
 }
 // A call cycle might be deliberate, but no finite hand-off is inferred.
 const graph=new Map(queue.map(x=>[x,[]])),marks=new Map(),ordered=[]
 for(const edge of edges)graph.get(edge.id).push(edge)
 function visit(id,depth){
  need(depth<=500,'complex')
  marks.set(id,1)
  for(const edge of graph.get(id)){
   if(marks.get(edge.child)===1)note(id,'stop','cycle',edge.line,117)
   if(!marks.has(edge.child))visit(edge.child,depth+1)
  }
  marks.set(id,2);ordered.push(id)
 }
 for(const id of queue)if(!marks.has(id))visit(id,0)
 const chain=notes.some(n=>n.reason==='cycle')?[]:longestChain(ordered,graph)
 if(chain.length>=100){
  const id=chain[98],edge=graph.get(id).find(e=>e.child===chain[99])
  note(id,'stop','stack',edge.line,117)
 }
 const map={E:new Map(),S:new Map(),V:new Map()},changes=[],padding={S:0,V:0},limit={E:src.engine==='MV'?2000:9999,S:5000,V:5000}
 for(const type of ['E','S','V']){
  const dest=dst.tables[type],ids=[...seen[type]].sort((a,b)=>a-b)
  if(!ids.length)continue
  const end=dest.length+ids.length-1
  if(type!=='E')padding[type]=(20-end%20)%20
  if(end+(padding[type]||0)>limit[type])note(0,'stop','capacity',0)
  for(const [index,from] of ids.entries()){
   const to=dest.length+index
   map[type].set(from,to)
   const name=(type==='E'?src.tables.E[from]?.name:src.tables[type][from])||''
   const old=dest[from],reserved=from<dest.length
   const prior=(type==='E'?old?.name:old)||''
   changes.push({type,from,to,name,prior,reserved})
  }
 }
 const outside=outsideReferences(src,dst,map,padding)
 for(const hit of outside.hits){
  if(hit.side!=='destination')break
  note(hit.id,'stop','newTarget',hit.line,hit.code)
  Object.assign(notes.at(-1),hit)
 }
 if(!blocked){
  for(const id of map.E.keys()){
   const out=structuredClone(src.tables.E[id])
   translateEvent(out,src.engine,(type,lo,hi)=>{
    const a=map[type].get(lo),b=map[type].get(hi)
    need(a!=null&&b-a===hi-lo,'recheck')
    return [a,b]
   },()=>{},()=>{},()=>fail('recheck'))
   out.id=map.E.get(id);commands.push(out)
  }
  const [labels,entries]=additionsFor(src,map,padding,commands)
  if(!fits(dst.sys,labels))note(0,'stop','outSystem',0)
  if(dst.total+total>100000||!fits(dst.events,entries))note(0,'stop','outEvents',0)
 }
 notes.sort((a,b)=>Number(a.level!=='stop')-Number(b.level!=='stop'))
 return {roots,queue,outside,chain,notes,edges,refs,assets:[...assets.values()],changes,padding,map,commands,blocked,total}
}
