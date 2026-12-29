// Intersect static references with runs, never with the bounding box of sparse IDs.
// The destination can start accepting previously inert writes even in the blank
// slots that end each 20-ID page. Nothing outside the import is ever rewritten.
function outsideReferences(src,dst,map,padding){
 const types=['E','S','V'],orig={},next={}
 for(const k of types){
  const list=orig[k]=[]
  for(const id of map[k].keys()){
   const prev=list.at(-1)
   if(prev&&id===prev.hi+1)prev.hi=id
   else list.push({lo:id,hi:id,area:'outside'})
  }
  const lo=dst.tables[k].length,hi=lo+map[k].size-1
  next[k]=[]
  if(hi>=lo)next[k].push({lo,hi,area:'allocated'})
  if(padding[k])next[k].push({lo:hi+1,hi:hi+padding[k],area:'padding'})
 }
 const hits=[],skipped=[],incomplete={source:0,destination:0}
 let side,runs,id,line,code,location,partial=false,blocked=0
 function add(type,role,lo,hi=lo){
  if(!int(lo,1)||!int(hi,lo)){partial=true;return}
  const list=runs[type]
  let i=0,n=list.length
  while(i<n){
   const m=(i+n)>>>1
   if(list[m].hi<lo)i=m+1
   else n=m
  }
  for(;i<list.length&&list[i].lo<=hi;i++){
   const r=list[i]
   need(hits.length<30000,'outsideLimit')
   hits.push({side,...location,id,line,code,role,type,lo:Math.max(lo,r.lo),hi:Math.min(hi,r.hi),area:r.area})
   if(side==='destination')blocked++
  }
 }
 const text=v=>{
  if(!words(v,16384)||v.includes('\x1b')){partial=true;return}
  // Doubled backslashes are literal. Never treat an arbitrary string as code.
  for(const m of v.matchAll(/\\\\|\\[vV]\[(\d+)\]|\\[a-zA-Z]+|\\./g)){
   if(m[1]!=null)add('V','message',Number(m[1]))
   else if(/^\\[a-z]/i.test(m[0])&&!/^\\(?:N|G|I|C|P|PX|PY|FS)$/i.test(m[0]))partial=true
  }
 }
 function fields(p,engine){
  if(!Array.isArray(p)){partial=true;return}
  switch(code){
   case 117:add('E','call',p[0]);break
   case 121:add('S','write',p[0],p[1]);break
   case 122:
    add('V',p[2]===0?'write':'adjust',p[0],p[1])
    if(p[3]===1)add('V','operand',p[4])
    else if(![0,2].includes(p[3]))partial=true
    break
   case 111:
    if(p[0]===0)add('S','if',p[1])
    else if(p[0]===1){
     add('V','if',p[1])
     if(p[2]===1)add('V','operand',p[3])
    }else partial=true
    break
   case 103:case 104:add('V','write',p[0]);break
   case 101:if(engine==='MZ'&&p.length>4)text(p[4]);break
   case 102:
    if(!Array.isArray(p[0]))partial=true
    else for(const s of p[0])text(s)
    break
   case 401:case 405:text(p[0]);break
   case 125:if(p[1]===1)add('V','operand',p[2]);break
   case 126:case 127:case 128:if(p[2]===1)add('V','operand',p[3]);break
   case 201:if(p[0]===1)for(const i of [1,2,3])add('V','position',p[i]);break
   case 202:case 203:if(p[1]===1)for(const i of code===202?[2,3,4]:[2,3])add('V','position',p[i]);break
   case 231:case 232:if(p[3]===1){add('V','x',p[4]);add('V','y',p[5])}break
   case 285:
    add('V','write',p[0])
    if(p[2]===1){add('V','position',p[3]);add('V','position',p[4])}
    break
   case 301:if(p[0]===1)add('V','operand',p[1]);break
   // Text in 402 is the editor's branch label. The displayed choice is in 102.
   case 0:case 105:case 108:case 112:case 113:case 115:case 118:case 119:
   case 221:case 222:case 230:case 233:case 235:case 241:case 242:case 243:
   case 244:case 245:case 246:case 249:case 250:case 251:case 261:
   case 402:case 403:case 404:case 408:case 411:case 412:case 413:break
   default:partial=true
  }
 }
 function recordGap(){
  if(!partial)return
  incomplete[side]++
  if(incomplete[side]<=100)skipped.push({side,...location,id,line,code})
 }
 function scan(project,which,index){
  side=which;runs=index
  function event(e){
   id=e.id;line=0;code=null;partial=false
   location=e.map?{map:e.map,page:e.page}:{}
   if(e.map){
    for(const g of e.guards)add(g.type,g.role,g.id)
   }else if(e.trigger===1||e.trigger===2)add('S','trigger',e.switchId)
   else if(e.trigger!==0)partial=true
   recordGap()
   for(const c of e.list){
    line++;partial=false;code=int(c?.code,0,9999)?c.code:null
    fields(c?.parameters,project.engine)
    recordGap()
   }
  }
  for(const e of project.tables.E)if(e&&!(side==='source'&&map.E.has(e.id)))event(e)
  for(const e of project.pages)event(e)
 }
 scan(dst,'destination',next)
 scan(src,'source',orig)
 return {hits,blocked,incomplete,skipped}
}
// Child interpreters consume one frame per call. An ordinary external caller
// already occupies depth zero. Reuse suffix lengths for shared DAG tails.
function longestChain(ordered,graph){
 const chains=new Map()
 let best=[]
 for(const id of ordered){
  let tail=[]
  for(const edge of graph.get(id)){
   const child=chains.get(edge.child)
   if(child.length>tail.length)tail=child
  }
  const chain=[id,...tail]
  chains.set(id,chain)
  if(chain.length>best.length)best=chain
 }
 return best
}
