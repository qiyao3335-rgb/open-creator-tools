const Reader=(()=>{
 const need=Engine.need,M=1024*1024
 const utf=b=>{try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)}catch{throw Error('text')}}
 function json(s){
  try{return JSON.parse(s.replace(/^\uFEFF/,''))}catch{throw Error('json')}
 }
 // NW.js may write pako's binary string through UTF-8, or write the zlib bytes directly.
 async function unpack(buf,cap=12*M){
  need(buf.length>2&&buf.length<=4*M,'size')
  const z=b=>b.length>2&&(b[0]&15)===8&&b[0]>>4<=7&&(b[0]*256+b[1])%31===0
  if(z(buf)){
   try{return await inflate(buf,cap)}catch(e){if(e.message!=='zip')throw e}
  }
  const str=utf(buf)
  need(!/[^\u0000-\u00ff]/.test(str),'zip')
  const bytes=Uint8Array.from(str,c=>c.charCodeAt(0))
  need(z(bytes)&&bytes.length<buf.length,'zip')
  return inflate(bytes,cap)
 }
 async function inflate(bytes,cap){
  const parts=[]
  let len=0
  try{
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
   while(true){
    const {done,value}=await stream.read()
    if(done)break
    len+=value.length
    if(len>cap){await stream.cancel();throw Error('size')}
    parts.push(value)
   }
  }catch(e){throw Error(e.message==='size'?'size':'zip')}
  const a=new Uint8Array(len)
  let i=0
  for(const p of parts){a.set(p,i);i+=p.length}
  return json(utf(a))
 }
 function folder(files){
  const list=Array.from(files),by=new Map()
  need(list.length>0&&list.length<=6000,'files')
  for(const f of list){
   const path=f.webkitRelativePath||f.name
   if(path.split('/').length>2)continue
   const key=f.name.replace(/\.json$/,'')
   if(f.name===key||key!=='Tilesets'&&!Engine.required.includes(key)&&!/^Map\d{3,5}$/.test(key))continue
   need(!by.has(key),'duplicate')
   by.set(key,f)
  }
  need(Engine.required.every(k=>by.has(k)),'files')
  return by
 }
 async function fingerprint(buffer){
  const hash=await crypto.subtle.digest('SHA-256',buffer)
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 }
 const digestJSON=x=>fingerprint(new TextEncoder().encode(JSON.stringify(x)))
 async function readDB(files,ids,parts,optional){
  const by=folder(files)
  const db={maps:{}}
  let size=0
  async function load(k){
   const f=by.get(k)
   need(f,'map')
   size+=f.size
   need(f.size>0&&f.size<=20*M&&size<=64*M,'size')
   const b=await f.arrayBuffer()
   parts.push([k,await fingerprint(b)])
   return json(utf(b))
  }
  for(const key of Engine.required)db[key]=await load(key)
  Engine.validate(db)
  for(const id of ids)if(db.MapInfos[id])db.maps[id]=Engine.checkMap(await load('Map'+String(id).padStart(3,'0')))
  // Tilesets were not required by 1.0. Isolate them from the legacy fingerprint.
  const tileFile=by.get('Tilesets')
  if(!tileFile){db.tileError='noTiles';optional.push('absent')}
  else if(tileFile.size>20*M||size+tileFile.size>64*M){db.tileError='tileLimit';optional.push('over')}
  else{
   const bytes=await tileFile.arrayBuffer()
   optional.push(await fingerprint(bytes))
   try{
    const sets=json(utf(bytes))
    if(!Array.isArray(sets))throw Error('badFlags')
    db.Tilesets=sets
   }catch{db.tileError='badFlags'}
  }
  return db
 }
 async function run(a,b,files,status){
  const all=Array.from(files)
  need(all.length>0&&all.length<=16&&all.every(f=>/\.rmmzsave$/i.test(f.name)),'count')
  need(new Set(all.map(f=>f.name.toLowerCase())).size===all.length,'duplicate')
  all.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true})||(a.name<b.name?-1:1))
  const lists=[],ids=new Set(),parts=[],poses=[],optional=[]
  for(const [i,f] of all.entries()){
   status('S'+String(i+1).padStart(2,'0'))
   need(f.size<=4*M,'size')
   const b=await f.arrayBuffer()
   parts.push([f.name,await fingerprint(b)])
   const slot=await unpack(new Uint8Array(b)),list=Engine.refs(slot)
   poses.push(Transit.pose(slot))
   lists.push(list)
   for(const r of list)if(r.k==='MapInfos')ids.add(r.id)
  }
  status('A')
  const old=await readDB(a,ids,parts,optional)
  status('B')
  const next=await readDB(b,ids,parts,optional)
  status('A / B')
  const legacy=await digestJSON(parts),v2=optional.some(o=>o!=='absent')
  const signature=v2?await digestJSON(['walk1',legacy,...optional]):legacy
  const result=Transit.attach(Engine.survey(old,next,lists),old,next,poses)
  return {...result,signature,legacy,schema:v2?'SlotSurvey/2':'SlotSurvey/1',names:all.map(f=>f.name),counts:lists.map(l=>l.length)}
 }
 return {run,unpack,folder}
})()
