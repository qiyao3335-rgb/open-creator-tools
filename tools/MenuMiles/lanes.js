'use strict'
// Every shortest A prefix increases its BFS distance by exactly one.
// The same key is consumed in B, even for a B self-loop. Outside stays outside.
// Merge only identical pairs, count key sequences (parallel directions count),
// and retain the L/U/R/D-first witness for each final focus owner.
function shortestLandings(a,b,from,dist){
 const states=a.nodes.map(()=>new Map())
 const start=a.by.get(from),peer=b.by.get(from)
 states[start].set(peer,{count:1n,word:''})
 const order=Array.from(a.by.values()).filter(i=>dist[i]>=0).sort((x,y)=>dist[x]-dist[y])
 for(const i of order){
  for(let d=0;d<4;d++){
   const j=a.edges[i][d]
   if(j<0||dist[j]!==dist[i]+1)continue
   for(const [pos,z] of states[i]){
    const end=pos<0?-1:b.edges[pos][d],word=z.word+d,old=states[j].get(end)
    if(!old)states[j].set(end,{count:z.count,word})
    else {old.count+=z.count;if(word<old.word)old.word=word}
   }
  }
 }
 const result=new Map()
 for(const [id,i] of a.by){
  let count=0n,hits=0n,exits=0n
  const branches=[]
  for(const [pos,z] of states[i]){
   const end=pos<0?null:b.nodes[pos].id
   count+=z.count
   if(end===id)hits+=z.count
   if(end===null)exits+=z.count
   branches.push({end,word:z.word,count:z.count.toString()})
  }
  branches.sort((u,v)=>u.word<v.word?-1:u.word>v.word?1:0)
  result.set(id,{count:count.toString(),hits:hits.toString(),exits:exits.toString(),wrong:(count-hits-exits).toString(),failed:(count-hits).toString(),branches})
 }
 return result
}
function role(g,id){
 if(id===null)return 'outside'
 if(!g.by.has(id))return 'absent'
 const n=g.nodes[g.by.get(id)]
 return n.focus?(n.disabled?'disabled-':'')+n.focus:'legacy'
}
function witness(row,i){
 const item=row.lanes.branches[i]
 if(!item)return null
 return Array.from(item.word,Number)
}
function alternate(p,keys){
 const left=Miles.trace(p.a,p.from,keys),right=Miles.trace(p.preview,p.from,keys)
 const split=left.findIndex((x,i)=>x!==right[i])
 if(split<1)return null
 const from=left[split-1],dir=keys[split-1],to=left[split]
 return {from,dir,to,had:right[split],split,possible:p.preview.by.has(from)&&p.preview.by.has(to)}
}
function oneEdit(p,from,dir,to){
 const old=p.b.nodes[p.b.by.get(from)].links[dir]
 const edits=p.edits.filter(e=>e.from!==from||e.dir!==dir)
 if(to!==old)edits.push({from,dir,to,old})
 return edits
}
function impact(p,edits){
 const next=Miles.analyze(p.a,Miles.patch(p.b,edits),p.from)
 const gained=[],lost=[],moreTraps=[],unreachable=[]
 next.rows.forEach((r,i)=>{
  const x=p.graph.rows[i]
  if(BigInt(r.lanes.hits)>BigInt(x.lanes.hits))gained.push(r.id)
  if(BigInt(r.lanes.hits)<BigInt(x.lanes.hits))lost.push(r.id)
  if(!x.stuck&&r.stuck)moreTraps.push(r.id)
  if(x.two&&!r.two)unreachable.push(r.id)
 })
 return {gained,lost,moreTraps,unreachable,risk:next.risk}
}
function checkProbe(v){
 if(v===undefined||v===null)return []
 if(!Array.isArray(v)||v.length>64||!v.every(x=>Number.isInteger(x)&&x>=0&&x<4))throw Error('key')
 return v.slice()
}
