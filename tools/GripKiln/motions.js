'use strict'
// A range is always inclusive. Godot receives references to existing AtlasTexture cells.
const Motions=(()=>{
 const {need}=Pixels
 const modes=['forward','reverse','pingpong','pingpong_reverse']
 const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
 const clean=()=>({folder:'',start:'',actions:[]})
 function validate(n,v){
  need(v&&typeof v.folder==='string'&&(!v.folder||/^[a-z0-9][a-z0-9_]{0,23}$/.test(v.folder)),'folderError')
  need(Array.isArray(v.actions)&&v.actions.length<=24,'tooMany')
  const seen=new Set()
  const actions=v.actions.map(x=>{
   need(x&&typeof x.name==='string','actionName')
   const name=x.name.normalize('NFC'),key=name.toLowerCase()
   need(/^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_ -]{0,31}$/u.test(name)&&name===name.trim(),'actionName')
   need(!seen.has(key),'duplicate')
   seen.add(key)
   need(integer(x.from,0,n-1)&&integer(x.to,x.from,n-1),'range')
   need(modes.includes(x.direction)&&typeof x.loop==='boolean','direction')
   return {name,from:x.from,to:x.to,direction:x.direction,loop:x.loop}
  })
  need(typeof v.start==='string'&&(!v.start||actions.some(a=>a.name===v.start)),'startClip')
  return {folder:v.folder,start:v.start,actions}
 }
 function order(x){
  const a=Array.from({length:x.to-x.from+1},(_,i)=>x.from+i)
  if(x.direction==='reverse'||x.direction==='pingpong_reverse')a.reverse()
  if(x.direction.startsWith('pingpong')&&a.length>1){
   const back=a.slice(x.loop?1:0,-1).reverse()
   a.push(...back)
  }
  return a
 }
 const path=v=>v.folder?'gripkiln_'+v.folder:'gripkiln'
 const label=(k,s)=>s?k+'__'+s:k
 function schedule(v,ms){
  return v.actions.map(x=>{
   const indices=order(x)
   return {...x,indices,duration:indices.reduce((sum,i)=>sum+ms[i],0)}
  })
 }
 function timing(m,data){
  const {cols,rows,w,h,tiles}=m,n=tiles.length,meta=data?.meta
  need(meta&&meta.size?.w===cols*w&&meta.size?.h===rows*h&&data.frames&&typeof data.frames==='object','timingGrid')
  const frames=Object.values(data.frames)
  need(frames.length===n,'timingGrid')
  const holds=frames.map((entry,i)=>{
   const box=entry?.frame,src=entry?.sourceSize,trim=entry?.spriteSourceSize
   need(box&&entry.trimmed===false&&entry.rotated===false&&box.w===w&&box.h===h&&box.x===i%cols*w&&box.y===Math.floor(i/cols)*h,'timingGrid')
   need((!src||src.w===w&&src.h===h)&&(!trim||trim.x===0&&trim.y===0&&trim.w===w&&trim.h===h),'timingGrid')
   need(integer(entry.duration,10,5000),'holdError')
   return entry.duration
  })
  need(Array.isArray(meta.frameTags)&&meta.frameTags.length,'noTags')
  need(meta.frameTags.length<=24,'tooMany')
  const actions=meta.frameTags.map(t=>{
   need(t&&typeof t.name==='string','actionName')
   need([undefined,0,'0',1,'1',''].includes(t.repeat),'repeat')
   return {name:t.name.normalize('NFC'),from:t.from,to:t.to,direction:t.direction===undefined?'forward':t.direction,loop:t.repeat!==1&&t.repeat!=='1'}
  })
  return {actions:validate(n,{...clean(),actions}).actions,holds}
 }
 return {clean,validate,modes,order,schedule,path,label,timing}
})()
