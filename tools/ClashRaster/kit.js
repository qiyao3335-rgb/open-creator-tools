const Kit=(()=>{
 const colors=[[42,57,78],[70,225,194],[255,129,102],[255,216,114]]
 function validate(p){
  Clash.need(p?.format==='ClashRaster/1'&&Clash.spans.includes(p.max_gap)&&Clash.int(p.gap,0,p.max_gap)&&Clash.int(p.delay,-24,24),'session')
  const moves=Clash.pair(p.moves),reference=p.reference===null?null:Clash.pair(p.reference)
  if(reference)for(const i of [0,1]){
   const a=moves[i],b=reference[i]
   Clash.need(['w','h','cols','rows','start'].every(k=>a[k]===b[k])&&a.frames.length===b.frames.length,'session')
  }
  return {format:'ClashRaster/1',fps:60,gap:p.gap,delay:p.delay,max_gap:p.max_gap,moves,reference}
 }
 const header=state=>validate({format:'ClashRaster/1',gap:state.g,delay:state.d,max_gap:state.edge,moves:state.moves,reference:state.ref})
 function raster(grid){
  const w=grid.cols,h=grid.rows,rgba=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=4*(y*w+x)
   rgba.set(colors[grid.wins[(h-1-y)*w+x]],i);rgba[i+3]=255
  }
  return {w,h,rgba}
 }
 async function exportSet(state,proof){
  const meta=header(state),assets=state.images
  const a=Clash.sweep(meta.moves,meta.max_gap),b=meta.reference?Clash.sweep(meta.reference,meta.max_gap):null
  const out=new Map()
  const add=(n,v)=>out.set(n,typeof v==='string'?utf.encode(v):v)
  for(const [name,body] of Object.entries(Templates))add('Replay/'+name,body)
  for(const i of [0,1]){
   const m=meta.moves[i]
   Clash.need(m.w*m.cols===assets[i].w&&m.h*m.rows===assets[i].h,'layout')
   add('Replay/'+(i?'B':'A')+'.png',await Pixels.encode(assets[i]))
  }
  add('Replay/match.json',JSON.stringify(meta))
  add('Spacing.csv',Clash.csv(a,b))
  add('Contacts.csv',Clash.trace(a,b,state.g,state.d))
  add('Outcomes.png',await Pixels.encode(raster(a)))
  if(proof)add('Contact.png',proof)
  add('Readme.txt',HowTo)
  return zip(out)
 }
 return {validate,header,colors,raster,exportSet}
})()
