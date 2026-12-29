'use strict'
const utf=new TextEncoder(),MiB=1048576
const assert=(yes,msg)=>{if(!yes)throw Error(msg)}
function read(u,n){
 assert(u.length>0&&u.length<=n*MiB,'File size outside range.')
 let s
 try{s=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(u)}catch{throw Error('Use UTF-8 text.')}
 assert(!/[\x00-\x09\x0b\x0c\x0e-\x1f]|\r(?!\n)/.test(s),'Use UTF-8 and spaces for indentation.')
 return s
}
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')
const split=s=>{
 const a=s.replace(/^\ufeff/,'').split(/\r?\n/)
 assert(a.length<=90000&&a.every(v=>v.length<=16384),'Too many lines or an overlong line.')
 return a.map(v=>v.trimEnd())
}
function one(lines,key,optional=false){
 const r=lines.filter(x=>x.startsWith(key+':'))
 if(!r.length&&optional)return null
 assert(r.length===1,'Missing or duplicate '+key.trim())
 return r[0].slice(key.length+1).trim()
}
function block(v,key,blank=false){
 const name=one(v,key)
 if(blank&&name==='[]')return []
 assert(!name,'Expected a block under '+key)
 const n=key.length-key.trimStart().length,j=v.indexOf(key+':')+1
 assert(j>0,'Unsupported field layout at '+key.trim())
 let k=j
 while(k<v.length&&(!v[k]||v[k].startsWith(' '.repeat(n+1))||v[k].startsWith(' '.repeat(n)+'- ')))k++
 return v.slice(j,k).filter(Boolean)
}
function chunks(v,re){
 const a=[]
 for(const line of v){
  if(re.test(line))a.push([])
  assert(a.length>0,'Unexpected list item '+line.slice(0,44))
  a.at(-1).push(line)
 }
 return a
}
function str(v){
 v=v.trim()
 if(v.startsWith('"')){try{v=JSON.parse(v)}catch{throw Error('Unsupported quoted string.')}}
 else if(v.startsWith("'")){
  assert(/^'(?:[^']|'')*'$/.test(v),'Invalid quoted name.')
  v=v.slice(1,-1).replaceAll("''","'")
 }else assert(!/^(?:[!&*>|[{#])| #/.test(v),'Unsupported text syntax.')
 assert(typeof v==='string'&&v.length<=640&&!/[\x00-\x1f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(v),'Invalid name or path.')
 return v
}
function number(s){
 assert(typeof s==='string'&&/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(+s),'Invalid numeric field.')
 return +s
}
function id64(s){
 assert(/^-?[1-9]\d{0,18}$/.test(s)&&BigInt(s)>=-(1n<<63n)&&BigInt(s)<1n<<63n,'Expected a nonzero signed 64-bit sprite fileID.')
 return s
}
function guid(s){
 assert(/^[0-9a-f]{32}$/i.test(s)&&!/^0+$/.test(s),'Invalid GUID.')
 return s.toLowerCase()
}
function pivot(v,align){
 const hit=v.match(/^\{x: ([^,]+), y: ([^}]+)\}$/)
 assert(hit,'Unsupported pivot.')
 const x=number(hit[1]),y=number(hit[2])
 assert(Number.isInteger(align)&&align>=0&&align<=9&&Math.max(Math.abs(x),Math.abs(y))<=100,'Invalid alignment.')
 return [[.5,.5],[0,1],[.5,1],[1,1],[0,.5],[1,.5],[0,0],[.5,0],[1,0],[x,y]][align]
}
function importer(bytes){
 const v=split(read(bytes,4))
 assert(v[0]==='fileFormatVersion: 2'&&v.filter(x=>/^\S/.test(x)).every(x=>/^(fileFormatVersion:|guid:|TextureImporter:|timeCreated:|licenseType:)/.test(x)),'Use a Unity TextureImporter .png.meta.')
 const g=guid(one(v,'guid')),tex=block(v,'TextureImporter')
 assert(one(tex,'  spriteMode')==='2','Set Sprite Mode to Multiple on both PNGs.')
 const ppu=number(one(tex,'  spritePixelsToUnits'))
 assert(ppu>=.001&&ppu<=1e6,'Invalid Pixels Per Unit.')
 const sheet=block(tex,'  spriteSheet'),entries=chunks(block(sheet,'    sprites'),/^    - serializedVersion: 2$/)
 assert(entries.length&&entries.length<=256,'Use 1–256 slices on each sheet.')
 const ids=new Map(),names=new Map()
 let area=0
 const items=entries.map((e,i)=>{
  const f=k=>one(e,'      '+k),name=str(f('name')),id=id64(f('internalID')),box=block(e,'      rect')
  const [x,y,w,h]=['x','y','width','height'].map(k=>number(one(box,'        '+k)))
  assert(!!name&&!ids.has(id)&&!names.has(name),'Duplicate or empty sprite name or ID.')
  assert([x,y,w,h].every(Number.isSafeInteger)&&x>=0&&y>=0&&w>=1&&h>=1&&x+w<=4096&&y+h<=4096,'Use whole-pixel rectangles.')
  area+=w*h
  assert(area<=16777216,'Too many pixels in slices.')
  const [px,py]=pivot(f('pivot'),number(f('alignment')))
  const a={i,name,id,g,x,y,w,h,ppu,px,py}
  ids.set(id,a);names.set(name,a)
  return a
 })
 const table=one(sheet,'    nameFileIdTable',true)
 if(table!==null&&table!=='{}'){
  const seen=new Set()
  for(const line of block(sheet,'    nameFileIdTable')){
   const a=line.match(/^      (.+): (-?\d+)$/)
   assert(a,'Unsupported nameFileIdTable.')
   const name=str(a[1])
   assert(!seen.has(name)&&names.get(name)?.id===a[2],'Name table and internalID disagree.')
   seen.add(name)
  }
  assert(seen.size===items.length,'Incomplete name table.')
 }
 const oldTable=one(tex,'  internalIDToNameTable',true)
 if(oldTable!==null&&oldTable!=='[]'){
  const seen=new Set()
  for(const e of chunks(block(tex,'  internalIDToNameTable'),/^  - first:$/)){
   const record=e[1]?.match(/^      (\d+): (-?\d+)$/)
   assert(record&&record[1]==='213'&&e.length===3,'Unsupported internalIDToNameTable.')
   const name=str(one(e,'    second'))
   assert(!seen.has(name)&&names.get(name)?.id===record[2],'Sprite ID table conflict. Resave the source in Unity first.')
   seen.add(name)
  }
  assert(seen.size===items.length,'Incomplete sprite ID table.')
 }
 return {g,ppu,items,ids,names}
}
function safeClip(s){
 assert(typeof s==='string'&&s.length<=148&&/^.+\.anim$/i.test(s)&&!/^[ .]|[\x00-\x1f\u202a-\u202e\u2066-\u2069<>:"\/\\|?*]|^(?:aux|con|nul|prn|(?:com|lpt)[1-9])\./i.test(s),'Choose a simple .anim filename without folders.')
 return s
}
function ptr(s){
 if(s==='{fileID: 0}')return {null:true,key:'0'}
 const hit=s.match(/^\{fileID: (-?\d+), guid: ([a-f0-9]{32}), type: 3\}$/i)
 assert(hit,'Unsupported sprite pointer. Expected fileID, guid and type 3 on one line.')
 const id=id64(hit[1]),g=guid(hit[2])
 return {id,g,key:g+'/'+id}
}
function clip(bytes,name){
 safeClip(name)
 const text=read(bytes,3),v=split(text)
 assert(v[0]==='%YAML 1.1'&&v[1]==='%TAG !u! tag:unity3d.com,2011:'&&/^--- !u!74 &-?\d+$/.test(v[2])&&v[3]==='AnimationClip:'&&v.slice(4).every(x=>!x||x.startsWith('  ')),'Use one text AnimationClip per .anim file.')
 const version=one(v,'  serializedVersion')
 assert(['6','7'].includes(version)&&one(v,'  m_Compressed')==='0','Use an uncompressed v6/v7 AnimationClip.')
 const fps=number(one(v,'  m_SampleRate'))
 assert(fps>0&&fps<=1000,'Invalid clip sample rate.')
 const settings=block(v,'  m_AnimationClipSettings')
 const stop=number(one(settings,'    m_StopTime'))
 assert(stop>0&&stop<=86400&&number(one(settings,'    m_StartTime'))===0,'Use a zero-based clip up to 24 h.')
 let cursor=v.indexOf('  m_PPtrCurves:')+1
 const lineNo=s=>{
  while(cursor<v.length&&v[cursor]!==s)cursor++
  assert(cursor<v.length,'Out of order sprite entries.')
  return cursor++
 }
 const rows=block(v,'  m_PPtrCurves',true),paths=new Set(),keys=[]
 const curves=chunks(rows,/^  - (?:serializedVersion: [12]|curve:)$/).map((part,k)=>{
  const fields=part.map(r=>r==='  - curve:'?'    curve:':r)
  assert(one(fields,'    classID')==='212'&&one(fields,'    attribute')==='m_Sprite'&&one(fields,'    script')==='{fileID: 0}','Only SpriteRenderer m_Sprite object curves are supported.')
  const path=str(one(fields,'    path'))
  assert(!paths.has(path),'Duplicate renderer path.')
  paths.add(path)
  const chain=block(fields,'    curve'),series=[]
  assert(chain.length>0&&chain.length%2===0,'Empty or incomplete object curve.')
  let previous=-1
  for(let j=0;j<chain.length;j+=2){
   assert(chain[j].startsWith('    - time: ')&&chain[j+1].startsWith('      value: '),'Unsupported sprite key layout.')
   const t=number(chain[j].slice(12))
   assert(t>=0&&t>previous&&t<=stop+1e-5,'Check clip time order and length.')
   previous=t
   const obj={...ptr(chain[j+1].slice(13)),t,k,path,line:lineNo(chain[j+1])}
   series.push(obj);keys.push(obj)
  }
  return {path,series}
 })
 assert(keys.length&&keys.length<=20000,'Choose clips containing 1–20,000 sprite keys.')
 const binding=block(v,'  m_ClipBindingConstant')
 cursor=v.indexOf('    pptrCurveMapping:')+1
 const cache=block(binding,'    pptrCurveMapping',true).map(s=>{
  assert(s.startsWith('    - {'),'Unsupported binding table.')
  return {...ptr(s.slice(6)),line:lineNo(s)}
 })
 if(cache.length){
  const all=a=>a.map(x=>x.key).sort().join('|')
  assert(all(cache)===all(keys),'The binding table differs from the sprite keys. Resave a copy in Unity first.')
 }
 return {name,text,curves,keys,cache,fps,stop}
}
function rewrite(c,from,by){
 const lines=c.text.split('\n')
 let main=0,extra=0
 function expected(v){return v.g===from?by.get(v.id):null}
 for(const [isCache,list] of [[false,c.keys],[true,c.cache]])for(const v of list)if(v.g===from){
  const b=expected(v)
  assert(b,'A referenced source is unpaired.')
  const old=lines[v.line]
  const next=old.replace(/(fileID: )-?\d+/,(_,p)=>p+b.id).replace(/(guid: )[a-f0-9]{32}/i,(_,p)=>p+b.g)
  if(old!==next){lines[v.line]=next;if(isCache)extra++;else main++}
 }
 const data=utf.encode(lines.join('\n')),test=clip(data,c.name)
 for(const k of ['keys','cache']){
  assert(c[k].length===test[k].length,'Unexpected output count.')
  c[k].forEach((v,j)=>{
   const b=expected(v),y=test[k][j]
   assert(y.t===v.t&&y.path===v.path&&y.line===v.line&&y.key===(b?b.g+'/'+b.id:v.key),'Reference verification failed.')
  })
 }
 return {data,main,extra}
}
