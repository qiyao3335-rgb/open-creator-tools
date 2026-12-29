'use strict'
const Accord=(()=>{
  const check=(ok,why)=>{if(!ok)throw Error(why)}
  const dec=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
  const bad=/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/
  function clean(s) {
    if(s.startsWith('res://'))s=s.slice(6)
    check(!bad.test(s)&&!/[\\:]/.test(s)&&s.split('/').every(u=>u&&u!=='.'&&u!=='..'),'path')
    return s
  }
  function data(buf){
    let pos=0;const d=new DataView(buf)
    function take(n){const p=pos;pos+=n;check(pos<=buf.byteLength,'short');return p}
    return {u:()=>d.getUint32(take(4),true),wide:()=>{const x=Number(d.getBigUint64(take(8),true));check(Number.isSafeInteger(x),'offset');return x},skip:take,
      path(){const n=this.u();check(n>0&&n<=1024,'length')
        const bytes=new Uint8Array(buf,take(n),n)
        let end=n;while(end&&bytes[end-1]===0)--end
        check(n-end<=3,'path')
        let s;try{s=dec.decode(bytes.subarray(0,end))}catch{throw Error('utf8')}
        return clean(s)
      }}
  }
  async function read(file,budget={bytes:0,entries:0}){
    check(Number.isSafeInteger(file.size)&&file.size>=104&&file.size<=64*1024**3,'size')
    const h=data(await file.slice(0,40).arrayBuffer())
    check(h.u()===0x43504447,'magic')
    const ver=h.u(),major=h.u(),minor=h.u(),patch=h.u(),flags=h.u()
    check(major===4&&((ver===2&&minor<=4)||(ver===3&&minor===5)),'version')
    check(!(flags&1),'locked');check(!(flags&~2),'bundle')
    const base=h.wide(),start=ver===3?h.wide():96,end=ver===3?file.size:base
    check(base>=(ver===3?104:100)&&base<=file.size&&start+4<=end&&(ver!==3||base<=start),'offset')
    budget.bytes+=end-start
    check(budget.bytes<=16*1024**2,'limit')
    const d=data(await file.slice(start,end).arrayBuffer()),count=d.u(),entries=new Map()
    budget.entries+=count;check(count<=32000&&budget.entries<=60000,'limit')
    for(let i=0;i<count;i++){
      const path=d.path(),offset=d.wide(),size=d.wide();d.skip(16)
      const f=d.u()
      check(!(f&1),'locked');check(f===0||f===2,'flags')
      check(!entries.has(path),'duplicate')
      if(f===2)check(!size,'offset')
      else check(offset+size<=(ver===3?start:file.size)-base,'offset')
      entries.set(path,f===2?-1:1)
    }
    return {name:file.name,version:[major,minor,patch].join('.'),format:ver,entries}
  }
  async function open(files){
    check(files.length>=2&&files.length<=8,'count')
    const packs=[],names=new Set(),budget={bytes:0,entries:0}
    for(const f of files){
      const k=f.name.normalize('NFC').toLowerCase()
      check(/\.pck$/i.test(f.name)&&f.name.length<=150&&!bad.test(f.name)&&!/[\\/:]/.test(f.name),'name')
      check(!names.has(k),'same');names.add(k)
      packs.push(await read(f,budget))
    }
    return model(packs)
  }
  function model(packs){
    const paths=new Map(),groups=new Map()
    packs.forEach((pack,i)=>{for(const [path,op] of pack.entries){
      if(!paths.has(path)){
        const item={path,ops:new Int8Array(packs.length+1),count:0,removes:0,near:null}
        paths.set(path,item)
        const key=path.normalize('NFC').toLowerCase()
        if(!groups.has(key))groups.set(key,[])
        groups.get(key).push(path)
      }
      const v=paths.get(path)
      v.ops[i+1]=op;v.count++;if(op<0)v.removes++
    }})
    for(const group of groups.values())if(group.length>1)for(const k of group)paths.get(k).near=group
    const order=packs.map((p,i)=>i+1)
    return {packs,paths,rows:[...paths.values()].sort((a,b)=>a.path<b.path?-1:1),order,keep:new Set(),pins:new Map(),priority:'moves',tie:null}
  }
  function owner(row,order,keep,trace){
    let v=0
    for(const id of order){
      const op=row.ops[id];if(!op)continue
      const was=v
      if(op===-1)v=0
      else if(!v||id===order[0]||!keep.has(id))v=id
      if(trace)trace.push([id,op===-1?'remove':v!==id?'kept':was?'replace':'add',v])
    }
    return v
  }
  const rankings={moves:['swaps','side','lost'],paths:['side','lost','swaps'],missing:['lost','side','swaps']}
  // A path that occurs in fewer than two add-ons is independent of their order.
  // Encode each other path by its add/remove/skip vector and count it once per group.
  function scorer(m){
    const {order,keep,pins}=m,base=order[0]
    const buckets=new Map()
    for(const r of m.rows){
      if(r.count-(r.ops[base]!==0)<2||pins.has(r.path))continue
      let key=0
      for(let id=1;id<=order.length;id++)key=key*3+1+r.ops[id]
      const prior=buckets.get(key)
      if(prior){prior.n++;continue}
      const ops=Int8Array.from(r.ops,(op,i)=>op===1?(i!==base&&keep.has(i)?-i-1:i):op)
      buckets.set(key,{ops,now:owner(r,order,keep),n:1})
    }
    const groups=[...buckets.values()]
    // Walk backwards to the last replacement/removal. After a removal, only
    // the first Keep addition wins. Without a reset, the first Keep wins too.
    return function score(candidate){
      const ord=candidate.order
      let side=0,lost=0
      for(let j=0;j<groups.length;j++){
        const g=groups[j],ops=g.ops
        let v=0
        for(let t=ord.length-1;t>=0;t--){
          const op=ops[ord[t]]
          if(op>0){v=op;break}
          if(op===-1)break
          if(op<0)v=-op-1
        }
        if(v!==g.now){side+=g.n;if(!v)lost+=g.n}
      }
      candidate.side=side;candidate.lost=lost
    }
  }
  function rank(m,fit){
    const priority=m.priority||'moves',choices={}
    check(Object.hasOwn(rankings,priority),'plan')
    if(!fit.length)return {priority,choices,best:null,swaps:null,ties:[],selected:0,range:null}
    // When the current order fits, 0 moves / 0 changes / 0 losses dominates all others.
    const candidates=fit[0].swaps===0?[fit[0]]:fit
    if(fit[0].swaps===0)Object.assign(fit[0],{side:0,lost:0})
    else candidates.forEach(scorer(m))
    let ties=[],selected=0
    for(const [goal,fields] of Object.entries(rankings)){
      const [x,y,z]=fields
      const compare=(a,b)=>a[x]-b[x]||a[y]-b[y]||a[z]-b[z]
      let winner=candidates[0]
      for(const c of candidates)if(compare(c,winner)<0)winner=c
      const equal=candidates.filter(c=>!compare(c,winner))
      if(priority===goal){
        ties=equal.map(c=>c.order)
        if(m.tie)selected=Math.max(0,ties.findIndex(o=>o.every((id,j)=>id===m.tie[j])))
        winner=equal[selected]
      }
      choices[goal]={...winner,tied:equal.length}
    }
    const {order:best,swaps}=choices[priority]
    const atMin=candidates.filter(c=>c.swaps===choices.moves.swaps).map(c=>c.side)
    const range=[Math.min(...atMin),Math.max(...atMin)]
    return {priority,choices,best,swaps,ties,selected,range}
  }
  function solve(m){
    const {order,keep,pins,paths}=m,entries=[...pins].map(([k,v])=>[paths.get(k),v])
    check(entries.length<=10,'pinlimit')
    for(const [r,id] of entries)check(r&&Number.isInteger(id)&&(id===0?r.removes:r.ops[id]===1),'pin')
    const want=(1<<entries.length)-1,hits=new Set()
    let total=0;const fit=[]
    const a=[order[0]]
    function perm(rest,cost){
      if(!rest.length){
        total++;let mask=0
        for(let i=0;i<entries.length;i++)if(owner(entries[i][0],a,keep)===entries[i][1])mask|=1<<i
        hits.add(mask)
        if(mask===want)fit.push({order:a.slice(),swaps:cost})
        return
      }
      for(let i=0;i<rest.length;i++){
        a.push(rest[i]);perm(rest.slice(0,i).concat(rest.slice(i+1)),cost+i);a.pop()
      }
    }
    perm(order.slice(1),0)
    const blockers=[]
    if(!fit.length){
      // For each reachable combination, mark all its subsets as possible.
      const ok=new Uint8Array(want+1)
      for(const h of hits)ok[h]=1
      for(let bit=1;bit<=want;bit*=2)for(let mask=want;mask>=1;mask--)
        if(ok[mask]&&(mask&bit))ok[mask^bit]=1
      let least=Infinity
      for(let mask=1;mask<=want;mask++)if(!ok[mask]){
        const keys=entries.filter((e,i)=>mask&(1<<i)).map(e=>e[0].path)
        if(keys.length<least){least=keys.length;blockers.length=0;blockers.push(...keys)}
      }
    }
    return {total,count:fit.length,blockers,...rank(m,fit)}
  }
  function analyze(m){
    const out=solve(m)
    let shared=0,near=0,removed=0,changed=0,side=0,met=0,lost=0
    const byPriority=['moves','paths','missing']
    const samePlan=out.best&&byPriority.every(key=>out.choices[key].order.every((id,i)=>id===out.best[i]))
    let varied=0
    const rows=m.rows.map(r=>{
      const current=owner(r,m.order,m.keep),next=out.best?owner(r,out.best,m.keep):null
      const pinned=m.pins.has(r.path),diff=!!out.best&&next!==current
      if(r.count>1)shared++
      if(!current)removed++
      if(r.near)near++
      const missing=diff&&!pinned&&!next
      if(missing)lost++
      if(diff){changed++;if(!pinned)side++}
      if(pinned&&m.pins.get(r.path)===current)met++
      const options=!out.best?null:samePlan?[next,next,next]:byPriority.map(key=>key===out.priority?next:owner(r,out.choices[key].order,m.keep))
      const varies=!!options&&options.some(x=>x!==next)
      if(varies)varied++
      return {r,current,next,pinned,diff,missing,options,varies}
    })
    if(out.best){
      const q=out.choices[out.priority]
      check(q.side===side&&q.lost===lost,'score')
    }
    return {...out,shared,near,removed,changed,side,met,lost,varied,rows}
  }
  return {check,read,open,model,owner,solve,analyze}
})()
