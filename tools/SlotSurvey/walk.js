// Cardinal on-foot approximation. Evaluate the four map planes only.
// Motion requires both a free edge here and the opposite edge there.
const Transit=(()=>{
 const arrows='↓←→↑',letters='DLRU',dx=[0,-1,1,0],dy=[1,0,0,-1]
 const inMap=(g,x,y)=>x>=0&&y>=0&&x<g.w&&y<g.h
 const at=(g,x,y)=>inMap(g,x,y)?y*g.w+x:-1
 const point=(g,i)=>[i%g.w,Math.floor(i/g.w)]
 const directions=(m,s=letters)=>Array.from(s).filter((_,d)=>m&(1<<d)).join('')
 function step(g,i,d){
  let x=i%g.w+dx[d],y=Math.floor(i/g.w)+dy[d]
  if(g.loop&2)x=(x+g.w)%g.w
  if(g.loop&1)y=(y+g.h)%g.h
  return at(g,x,y)
 }
 function graph(m,sets){
  const {width:w,height:h,tilesetId:id,data,scrollType:loop}=m,size=w*h
  if(!Number.isSafeInteger(size)||w<=0||h<=0||!Number.isInteger(w)||!Number.isInteger(h)||size>262144)throw Error('mapSize')
  const f=sets?.[id]?.flags
  if(!(Number.isInteger(id)&&id>=1&&id===sets[id]?.id&&Array.isArray(f)&&f.length&&f.length<=65536))throw Error('badFlags')
  if(!Array.isArray(data)||data.length!==size*6||!Number.isInteger(loop)||loop<0||loop>3)throw Error('planes')
  const block=new Uint8Array(size).fill(15),tile=new Uint16Array(size),layer=new Uint8Array(size),links=new Uint8Array(size)
  const g={w,h,loop,block,tile,layer,links,id}
  const gap={id,length:f.length,ids:[],count:0}
  for(let i=0;i<size;i++){
   for(let z=3;z>=0;--z){
    const t=data[z*size+i]
    if(!Number.isInteger(t)||t<0||t>65535)throw Error('badFlags')
    if(t>=f.length){
     if(gap.count===0){gap.x=i%w;gap.y=Math.floor(i/w);gap.layer=z+1}
     gap.count++
     if(gap.ids.length<6&&!gap.ids.includes(t))gap.ids.push(t)
     continue
    }
    const flag=f[t]
    if(!Number.isInteger(flag)||flag< -32768||flag>65535)throw Error('badFlags')
    if(!layer[i]&&!(flag&16)){
     block[i]=flag&15
     tile[i]=t
     layer[i]=z+1
    }
   }
  }
  // A shortened flag table is ambiguous. Never silently turn a missing entry into floor.
  if(gap.count)throw Object.assign(Error('badFlags'),{gap})
  for(let i=0;i<size;i++)for(let d=0;d<4;d++){
   if(block[i]&(1<<d))continue
   const j=step(g,i,d)
   if(j>=0&&j!==i&&!(block[j]&(8>>d)))links[i]|=1<<d
  }
  return g
 }
 function reach(g,x,y){
  const start=at(g,x,y)
  if(start<0)throw Error('outside')
  const size=g.links.length,line=new Int32Array(size),via=new Uint8Array(size)
  let count=1
  via[start]=5;line[0]=start
  for(let k=0;k<count;k++){
   const i=line[k]
   for(let d=0;d<4;d++)if(g.links[i]&(1<<d)){
    const j=step(g,i,d)
    if(!via[j]){via[j]=d+1;line[count++]=j}
   }
  }
  return {start,g,count,via,line,moves:g.links[start]}
 }
 // Only count lost coordinates that still have a walking edge of their own.
 // Sealed, erased or cropped floor tiles do not inflate the severed-area count.
 function compare(ga,gb,x,y){
  const a=reach(ga,x,y),b=reach(gb,x,y)
  let lost=0,goal=-1
  for(let k=1;k<a.count;k++){
   const i=a.line[k],j=at(gb,...point(ga,i))
   if(j>=0&&gb.links[j]&&!b.via[j]){
    lost++
    if(goal===-1)goal=i
   }
  }
  delete a.line;delete b.line
  const route=new Map()
  let first=null
  function check(i,d){
   const [u,v]=point(ga,i),dest=point(ga,step(ga,i,d)),j=at(gb,u,v)
   if(j>=0&&(!(gb.links[j]&(1<<d))||step(gb,j,d)!==at(gb,...dest)))first={x:u,y:v,d,dest}
  }
  let missing=0
  for(let d=3;d>=0;d--)if(a.moves&(1<<d)){
   check(a.start,d)
   if(first?.d===d)missing|=1<<d
  }
  if(goal>=0){
   let i=goal
   while(i!==a.start){
    const d=a.via[i]-1
    i=step(ga,i,3-d)
    route.set(i,d);check(i,d)
   }
  }
  const reason=a.moves&&!b.moves?'sealed':lost?'cut':missing?'fewer':a.moves?'steady':b.moves?'opened':'still'
  return {a,b,x,y,lost,goal,first,route,reason,missing}
 }
 function pose(s){
  const p=s.player
  return {id:s.map._mapId,x:p._x,y:p._y,vehicle:p._vehicleType,through:p._through,changing:p._vehicleGettingOn||p._vehicleGettingOff,tileset:s.map._tilesetId}
 }
 function attach(result,old,next,positions){
  const charts=[new Map(),new Map()],runs=new Map(),issues=new Map()
  function get(db,id,side){
   if(!db.maps[id])throw Error('noMap')
   if(db.tileError)throw Error(db.tileError)
   if(!db.Tilesets)throw Error('noTiles')
   const cache=charts[side]
   if(!cache.has(id)){
    try{cache.set(id,graph(db.maps[id],db.Tilesets))}catch(e){cache.set(id,e)}
   }
   const entry=cache.get(id)
   if(entry instanceof Error)throw entry
   return entry
  }
  result.baseCount=result.rows.length
  result.walks=positions.map((p,i)=>{
   const {x,y,id}=p,key=[id,x,y].join('/')
   if(p.vehicle!=='walk'||p.through||p.changing)return {id,skip:'notFoot'}
   if(p.tileset!=null&&p.tileset!==old.maps[id]?.tilesetId)return {id,skip:'swapped'}
   if(!runs.has(key)){
    let side=0
    try{
     const a=get(old,id,side)
     if(at(a,x,y)<0)throw Error('outside')
     side=1
     const b=get(next,id,side)
     const r={id,...compare(a,b,x,y)}
     runs.set(key,r)
    }catch(e){
     if(!['badFlags','noMap','noTiles','outside','planes','mapSize','tileLimit'].includes(e.message))throw e
     runs.set(key,{id,skip:e.message,side:side?'B':'A',gap:e.gap})
    }
   }
   const w=runs.get(key)
   if(['sealed','cut','fewer'].includes(w.reason)){
    if(!issues.has(key))issues.set(key,{k:'Walk',id,via:'walk',level:w.reason==='sealed'?2:1,reason:w.reason,extra:x+','+y,key:'Walk:'+key,mask:0,walk:w})
    issues.get(key).mask|=1<<i
   }
   return w
  })
  const extra=[...issues.values()].sort((a,b)=>b.level-a.level||a.id-b.id)
  result.rows.push(...extra)
  result.total+=Array.from(runs.values()).filter(r=>!r.skip).length
  return result
 }
 return {arrows,letters,at,point,step,directions,graph,reach,compare,pose,attach}
})()
