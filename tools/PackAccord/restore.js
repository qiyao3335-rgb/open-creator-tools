function restore(m,p){
 const need=(x,msg='plan')=>Accord.check(x,msg)
 need(p?.schema==='packaccord/1'&&p.practice===false&&Array.isArray(p.current)&&Array.isArray(p.packs)&&Array.isArray(p.pins))
 const n=m.packs.length
 need(p.current.length===n&&p.packs.length===n&&new Set(p.current).size===n&&p.pins.length<=10)
 const ids=new Map(),keep=new Set()
 for(const [j,pack] of p.packs.entries()){
   need(pack&&pack.id==='P'+(j+1))
   const id=m.packs.findIndex(x=>x.name===pack.name)+1
   need(id,'roster');need(![...ids.values()].includes(id))
   ids.set(pack.id,id)
   if(pack.id===p.current[0]){
     need(pack.mode==='base')
     if(pack.whenAddon!==undefined)need(['keep','replace'].includes(pack.whenAddon))
     if(pack.whenAddon==='keep')keep.add(id)
   }
   else need(['keep','replace'].includes(pack.mode))
   if(pack.mode==='keep')keep.add(id)
 }
 const order=p.current.map(x=>ids.get(x)),pins=new Map()
 need(order.every(Boolean))
 for(const pin of p.pins){
   need(typeof pin?.path==='string'&&pin.path.startsWith('res://')&&pin.path.length<1100)
   const k=pin.path.slice(6),id=pin.want==='absent'?0:ids.get(pin.want)
   need(id!==undefined&&!pins.has(k))
   const row=m.paths.get(k)
   if(!row||!(id===0?row.removes:row.ops[id]===1)){
     const issue=Error('changed');issue.path=k;throw issue
   }
   pins.set(k,id)
 }
 const priority=p.priority===undefined?'moves':p.priority
 need(['moves','paths','missing'].includes(priority))
 let tie=null
 if(p.chosenTie!=null){
   need(Array.isArray(p.chosenTie)&&p.chosenTie.length===n)
   tie=p.chosenTie.map(k=>ids.get(k))
   need(tie.every(Boolean)&&new Set(tie).size===n&&tie[0]===order[0])
 }
 return {...m,order,keep,pins,priority,tie,legacyBase:p.packs.find(x=>x.id===p.current[0]).whenAddon===undefined}
}
