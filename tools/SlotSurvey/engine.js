'use strict'
const Engine=(()=>{
 const tables=['Actors','Classes','Skills','States','Items','Weapons','Armors','MapInfos']
 const kinds=[...tables,'Switches','Variables','Self','Position','Game']
 const required=['System',...tables]
 function need(ok,why='schema'){if(!ok)throw Error(why)}
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
 const num=(n,min=1)=>Number.isSafeInteger(n)&&n>=min&&n<=99999
 const arr=a=>Array.isArray(a)&&a.length<=100000
 const label=n=>typeof n==='string'&&n.length<=4096
 const digits=k=>/^[1-9]\d{0,4}$/.test(k)
 // Canonicalize only one row at a time. Ignore object key order, never array order.
 function canonical(x,d=0){
  need(d<=64,'depth')
  if(Array.isArray(x))return '['+x.map(v=>canonical(v,d+1)).join(',')+']'
  if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k],d+1)).join(',')+'}'
  need(typeof x!=='number'||Number.isFinite(x))
  return JSON.stringify(x)
 }
 function validate(db){
  need(obj(db)&&required.every(k=>Object.hasOwn(db,k)),'files')
  const s=db.System
  need(obj(s)&&obj(s.advanced)&&Number.isSafeInteger(s.advanced.gameId)&&s.advanced.gameId>=0,'system')
  for(const k of ['switches','variables'])need(arr(s[k])&&s[k].length&&s[k].every(v=>label(v)||v===null),'system')
  for(const k of tables){
   const a=db[k]
   need(arr(a)&&a.length&&a[0]===null,'table')
   a.forEach((x,i)=>need(x===null||obj(x)&&x.id===i&&label(x.name),'table'))
  }
  return db
 }
 function checkMap(m){
  need(obj(m)&&num(m.width)&&num(m.height)&&arr(m.events)&&m.events[0]===null,'map')
  m.events.forEach((e,i)=>need(e===null||obj(e)&&e.id===i&&label(e.name)&&num(e.x,0)&&num(e.y,0)&&arr(e.pages),'map'))
  return m
 }
 function refs(s){
  need(obj(s)&&obj(s.party)&&obj(s.actors)&&arr(s.actors._data)&&obj(s.selfSwitches)&&obj(s.selfSwitches._data)&&obj(s.variables)&&arr(s.variables._data)&&obj(s.switches)&&arr(s.switches._data)&&obj(s.map)&&num(s.map._mapId)&&obj(s.player)&&num(s.player._x,0)&&num(s.player._y,0),'slot')
  const out=new Map()
  function add(k,id,via,extra=''){
   need(num(id),'id')
   const key=[k,id,via,extra].join(':')
   if(!out.has(key))out.set(key,{k,id,via,extra,key})
   need(out.size<=15000,'limit')
  }
  const p=s.party
  for(const k of ['Items','Weapons','Armors']){
   const bag=p['_'+k.toLowerCase()]
   need(obj(bag),'bag')
   for(const [n,v] of Object.entries(bag)){
    need(digits(n)&&Number.isSafeInteger(v)&&v>=0,'bag')
    if(v)add(k,+n,'bag')
   }
  }
  need(arr(p._actors),'actor')
  for(const n of p._actors){need(num(n)&&s.actors._data[n]?._actorId===n,'actor');add('Actors',n,'actor')}
  s.actors._data.forEach((a,i)=>{
   if(a===null)return
   need(obj(a)&&a._actorId===i&&arr(a._skills)&&arr(a._states)&&arr(a._equips),'actor')
   add('Actors',i,'actor');add('Classes',a._classId,'class',i)
   for(const n of a._skills)add('Skills',n,'skill',i)
   for(const n of a._states)add('States',n,'state',i)
   for(const e of a._equips){
    need(obj(e)&&num(e._itemId,0)&&['','weapon','armor'].includes(e._dataClass),'equip')
    if(e._itemId){need(e._dataClass!=='','equip');add(e._dataClass==='weapon'?'Weapons':'Armors',e._itemId,'equip',i)}
   }
  })
  s.switches._data.forEach((v,i)=>{
   need(v===null||typeof v==='boolean'||(i===0&&v===0),'switch')
   if(v===true)add('Switches',i,'on')
  })
  s.variables._data.forEach((v,i)=>{if(v!==0&&v!==null&&v!==false&&v!=='')add('Variables',i,'value')})
  for(const [key,v] of Object.entries(s.selfSwitches._data)){
   const a=key.match(/^([1-9]\d{0,4}),([1-9]\d{0,4}),([A-D])$/)
   need(a&&typeof v==='boolean','self')
   if(v){add('MapInfos',+a[1],'history');add('Self',+a[1],'self',a[2]+a[3])}
  }
  add('MapInfos',s.map._mapId,'map')
  add('Position',s.map._mapId,'position',s.player._x+','+s.player._y)
  add('Game',1,'web')
  return Array.from(out.values())
 }
 // A mask represents the slots witnessing one distinct change in one usage context.
 // Subset sums count which requirements a proposed set misses via its complement.
 function cover(n,rows,pins=0){
  need(num(n)&&n<=16&&num(pins,0)&&pins<1<<n,'limit')
  const end=1<<n,c=new Int32Array(end),bits=new Uint8Array(end)
  for(const {mask} of rows){need(num(mask)&&mask<end);c[mask]++}
  for(let b=1;b<end;b*=2)for(let i=0;i<end;i++)if(i&b)c[i]+=c[i^b]
  let best=end-1
  for(let i=0;i<end;i++)bits[i]=i?1+bits[i&(i-1)]:0
  for(let i=0;i<end;i++)if((i&pins)===pins&&!c[(end-1)^i]&&bits[i]<bits[best])best=i
  return best
 }
 function survey(old,next,lists){
  validate(old);validate(next)
  need(arr(lists)&&lists.length>0&&lists.length<=16,'limit')
  const used=new Map(),index=new Map(),cache=new Map()
  lists.forEach((list,i)=>list.forEach(r=>{
   if(!used.has(r.key))used.set(r.key,{...r,mask:0})
   used.get(r.key).mask|=1<<i
   need(used.size<=30000,'limit')
  }))
  const get=(db,k,id)=>k==='Switches'||k==='Variables'?db.System[k.toLowerCase()].map((name,i)=>name==null?null:{name,id:i}):db[k]
  function table(db,k){
   const key=(db===old?'o':'n')+k
   if(!index.has(key)){
    const a=get(db,k),names=new Map()
    for(const e of a)if(e?.name?.trim())names.set(e.name,names.has(e.name)?0:e.id)
    index.set(key,{a,names})
   }
   return index.get(key)
  }
  const map=(db,id)=>db.MapInfos[id]?db.maps?.[id]:null
  function diff({k,id,extra}){
   if(k==='Game')return old.System.advanced.gameId!==next.System.advanced.gameId?{reason:'web',level:1}:null
   let a,b,jump=0
   if(k==='Position'||k==='Self'){
    const m=map(old,id),n=map(next,id)
    if(!m||!n)return {level:2,reason:!m?'origin':'gone'}
    if(k==='Position'){
     const [x,y]=extra.split(',').map(Number)
     if(x>=m.width||y>=m.height)return {level:2,reason:'origin'}
     if(x>=n.width||y>=n.height)return {level:2,reason:'bounds'}
     return m.width!==n.width||m.height!==n.height?{level:1,reason:'resize'}:null
    }
    const event=parseInt(extra,10)
    a=m.events[event];b=n.events[event]
   }else{
    const first=table(old,k),second=table(next,k)
    a=first.a[id];b=second.a[id]
    if(a&&a.name&&first.names.get(a.name)===id)jump=second.names.get(a.name)||0
   }
   const before=a?.name||'',after=b?.name||''
   if(!a)return {before,after,level:2,reason:'origin'}
   if(!b)return {before,after,level:2,reason:'gone',jump}
   if(before!==after)return {before,after,level:before.trim()&&!after.trim()?2:1,reason:before.trim()&&!after.trim()?'blank':'rename',jump:jump===id?0:jump}
   if(k!=='MapInfos'&&canonical(a)!==canonical(b))return {before,after,level:1,reason:'data'}
   return null
  }
  const rows=[]
  for(const r of used.values()){
   const code=r.k+':'+r.id+(r.k==='Self'?':'+parseInt(r.extra,10):r.k==='Position'?':'+r.extra:'')
   if(!cache.has(code))cache.set(code,diff(r))
   const issue=cache.get(code)
   if(issue)rows.push({...r,...issue})
  }
  rows.sort((a,b)=>b.level-a.level||kinds.indexOf(a.k)-kinds.indexOf(b.k)||a.id-b.id||(a.key<b.key?-1:1))
  return {rows,total:used.size}
 }
 return {need,refs,required,validate,checkMap,survey,cover}
})()
