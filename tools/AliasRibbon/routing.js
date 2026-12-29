'use strict'
const R=(()=>{
 const N=132,notes=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
 const flat={Db:1,Eb:3,Gb:6,Ab:8,Bb:10},axis=Array.from({length:N},(_,n)=>notes[n%12]+(Math.floor(n/12)-1))
 const need=(c,code,hint='')=>{if(!c)throw Object.assign(Error(code),{code,hint:String(hint).slice(0,170)})}
 const str=(s,limit=80)=>typeof s==='string'&&s.length<=limit&&!/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069\ufffd\ud800-\udfff]/u.test(s)
 const tonePattern='([A-G](?:#|b)?)(-1|[0-9])'
 function index(note){
   const m=new RegExp('^'+tonePattern+'$').exec(note)
   const j=m?(flat[m[1]]??notes.indexOf(m[1])):-1
   need(j>=0,'tone',note)
   return j+12*(Number(m[2])+1)
 }
 function range(x){
   need(typeof x==='string'&&new RegExp('^'+tonePattern+'(?:-'+tonePattern+')?$').test(x),'tone',x)
   const m=new RegExp('^'+tonePattern+'(?:-'+tonePattern+')?$').exec(x)
   const a=index(m[1]+m[2]),b=m[3]?index(m[3]+m[4]):a
   need(b>=a,'tone',x)
   return [a,b]
 }
 const label=(a,b)=>axis[a]+(a===b?'':'–'+axis[b])
 const equal=(a,b)=>a===b||!!a&&!!b&&a.p===b.p&&a.s===b.s&&(a.clash||'')===(b.clash||'')
 const pairKey=r=>JSON.stringify([r.p,r.s])
 const validPair=r=>r&&str(r.p,48)&&str(r.s,48)
 const validColor=c=>str(c,48)&&c===c.trim()&&c!=='(main)'
 const empty=c=>({c,keys:Array(N).fill(null)})
 function ranges(m){
   const list=[]
   for(const row of m){
     let a=0
     for(let j=1;j<=N;j++){
       if(j<N&&equal(row.keys[a],row.keys[j]))continue
       list.push({color:row.c,a,b:j-1,r:row.keys[a]})
       a=j
     }
   }
   need(list.length<=320,'many')
   return list
 }
 function build(rows){
   need(Array.isArray(rows)&&rows.length<=384,'many')
   const out=[empty('')],all=new Map([['',out[0]]])
   let total=0
   for(const x of rows){
      need(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>['prefix','suffix','tone_ranges','color'].includes(k)),'bank')
      const c=x.color??'',p=x.prefix??'',s=x.suffix??''
      need(validColor(c)&&validPair({p,s}),'pair',c)
      if(!all.has(c)){const row=empty(c);all.set(c,row);out.push(row)}
      need(out.length<=16,'many')
      const keys=all.get(c).keys
      need(Array.isArray(x.tone_ranges)&&x.tone_ranges.length,'tone',c+' · tone_ranges')
      for(const v of x.tone_ranges){
        need(++total<=2048,'many')
        const [a,b]=range(v)
        for(let i=a;i<=b;i++){
          const prev=keys[i]
          if(prev&&!equal(prev,{p,s})){
            keys[i]={p:prev.p,s:prev.s,clash:(prev.clash||pairKey(prev))+' / '+pairKey({p,s})}
          }else keys[i]={p,s}
        }
      }
   }
   ranges(out);return out
 }
 function edit(model,c,a,b,p,s,add=false){
   need(validColor(c)&&validPair({p,s}),'pair')
   need([a,b].every(v=>Number.isSafeInteger(v)&&v>=0&&v<N)&&b>=a,'tone')
   const out=model.map(row=>({c:row.c,keys:row.keys.slice()}))
   let row=out.find(x=>x.c===c)
   if(add){
     need(c&&out.length<16&&!row,'color',c)
     row=empty(c);out.push(row)
   }
   need(row,'color',c)
   for(let k=a;k<=b;k++)row.keys[k]={p,s}
   ranges(out)
   return out
 }
 function groups(model){
   const all=new Map()
   for(const row of ranges(model)){
     if(!row.r)continue
     need(!row.r.clash,'overlap',row.color+' '+axis[row.a])
     const k=JSON.stringify([row.color,row.r.p,row.r.s])
     if(!all.has(k))all.set(k,{color:row.color,prefix:row.r.p,suffix:row.r.s,tone_ranges:[]})
     all.get(k).tone_ranges.push(axis[row.a]+(row.a===row.b?'':'-'+axis[row.b]))
   }
   need(all.size,'noRoutes')
   return [...all.values()]
 }
 function parse(text){
   need(typeof text==='string'&&text.length<=262144,'yaml')
   const raw=text.replace(/^\ufeff/,'')
   const eol=raw.includes('\r\n')?'\r\n':'\n'
   need(!/\r(?!\n)/.test(raw),'yaml')
   let doc
   try{doc=Y.parseDocument(raw,{prettyErrors:false,uniqueKeys:true,merge:false,schema:'core',logLevel:'error'})}catch{need(false,'yaml')}
   need(!doc.errors.length&&!doc.warnings.length&&!/^(?:%|\.\.\.(?:\s|$))/m.test(raw),'yaml',doc.errors[0]?.code||doc.warnings[0]?.code)
   const root=doc.contents
   let span=null
   if(root){
     need(Y.isMap(root)&&!root.flow,'yaml')
     function check(node,depth){
       if(!node)return
       need(depth<=12&&!node.anchor&&!node.tag&&!Y.isAlias(node),'yaml')
       if(Y.isMap(node)){
         for(const {key,value}of node.items){
           need(Y.isScalar(key)&&typeof key.value==='string'&&!key.anchor&&!key.tag&&key.value!=='<<'&&key.value!=='__proto__','yaml')
           check(value,depth+1)
         }
       }else if(Y.isSeq(node))for(const x of node.items)check(x,depth+1)
       else need(Y.isScalar(node),'yaml')
     }
     check(root,0)
     for(const {key,value}of root.items){
       const k=key.value
       need(raw.lastIndexOf('\n',key.range[0]-1)+1===key.range[0],'yaml',k)
       if(k.toLowerCase().replace(/_/g,'')==='subbanks')need(k==='subbanks','yaml',k)
       if(k==='subbanks'){
         need(!value||Y.isSeq(value)||value.value===null,'bank')
         let end=value?.range[1]??key.range[1]+1
         if(raw[end-1]!=='\n'){
           const nl=raw.indexOf('\n',end)
           end=nl<0?raw.length:nl+1
         }
         span=[key.range[0],end]
       }
     }
   }
   let data
   try{data=doc.toJS({maxAliasCount:0})??{}}catch{need(false,'yaml')}
   need(!data.singer_type||String(data.singer_type).toLowerCase()==='utau','classic')
   need(data.use_filename_as_alias==null||typeof data.use_filename_as_alias==='boolean','yaml','use_filename_as_alias')
   const entries=data.subbanks??[]
   need(Array.isArray(entries),'bank')
   delete data.subbanks
   return {raw,eol,bom:text.startsWith('\ufeff'),other:data,span,entries}
 }
 const signature=m=>JSON.stringify(m.map(row=>[row.c,row.keys.map(v=>v?[v.p,v.s,v.clash??null]:null)]))
 function renderYaml(doc,model){
   const a=['subbanks:'],quote=JSON.stringify
   for(const r of groups(model)){
     a.push('  - color: '+quote(r.color),'    prefix: '+quote(r.prefix),'    suffix: '+quote(r.suffix),'    tone_ranges:')
     for(const t of r.tone_ranges)a.push('      - '+quote(t))
   }
   const body=a.join(doc.eol)+doc.eol
   const next=(doc.bom?'\ufeff':'')+(doc.span?
      doc.raw.slice(0,doc.span[0])+body+doc.raw.slice(doc.span[1]):
      doc.raw+(doc.raw&&!doc.raw.endsWith('\n')?doc.eol:'')+body)
   const check=parse(next)
   need(utf.encode(next).length<=262144&&JSON.stringify(doc.other)===JSON.stringify(check.other)&&signature(model)===signature(build(check.entries)),'verify')
   return next
 }
 function probes(lines){
   need(typeof lines==='string'&&lines.length<=55000,'probes')
   const words=[...new Set(lines.split(/\r?\n/).filter(Boolean))]
   need(words.length&&words.length<=512&&words.every(w=>str(w,96)&&w.trim()),'probes')
   return words
 }
 const join=(pair,w)=>pair?pair.p+w+pair.s:''
 const statuses=['direct','main','bare','missing','duplicate','clash']
 function query(store,rule,main,w,color){
   const expect=join(rule,w),attempts=[]
   const base=main
   for(const [stage,route] of [['direct',rule],['main',color?base:null],['bare',{p:'',s:''}]]){
     if(!route)continue
     if(route.clash)return {kind:'clash',expect,got:'',entry:null,attempts,why:route.clash}
     const key=join(route,w)
     if(attempts.includes(key))continue
     attempts.push(key)
     const entry=store.get(key)
     if(entry)return {kind:entry.n>1?'duplicate':stage,stage,expect,got:key,entry,attempts}
   }
   return {kind:'missing',expect,got:'',entry:null,attempts}
 }
 function at(store,map,c,n,w){
   const rule=map.find(x=>x.c===c)?.keys[n]
   return query(store,rule,map[0].keys[n],w,c)
 }
 function analyze(store,map,words){
   const runs=[],rows=[],totals=Object.fromEntries(statuses.map(x=>[x,0]))
   const main=map[0].keys
   for(const {c,keys}of map){
     const cells=[],blocks=[]
     let a=0
     for(let k=1;k<=N;k++){
       if(k<N&&equal(keys[k],keys[a])&&equal(main[k],main[a]))continue
       need(runs.length<640,'many')
       const n=Object.fromEntries(statuses.map(x=>[x,0]))
       for(const w of words)n[query(store,keys[a],main[a],w,c).kind]++
       const size=k-a
       if(keys[a])for(const s of statuses)totals[s]+=n[s]*size
       const run={a,b:k-1,c,n,r:keys[a],main:main[a]}
       blocks.push(run);runs.push(run)
       for(let j=a;j<k;j++)cells[j]=run
       a=k
     }
     rows.push({c,cells,blocks})
   }
   return {runs,rows,totals}
 }
 // Candidate pairs are hypotheses supported by actual alias strings. No pitch or vocal identity inference.
 function suggest(store,map,words){
   const seen=new Map()
   function add(p,s,declared=false){
     if(!validPair({p,s}))return
     const k=pairKey({p,s})
     let q=seen.get(k)
     if(!q){if(seen.size>=16000)return;q={p,s,hits:0,declared};seen.set(k,q)}
     q.hits++
   }
   for(const r of ranges(map))if(r.r&&!r.r.clash)add(r.r.p,r.r.s,true)
   const sample=words.length<17?words:Array.from({length:16},(_,j)=>words[Math.floor(j*words.length/16)])
   for(const alias of store.keys())for(const w of sample){
     const start=alias.indexOf(w)
     if(start>=0)add(alias.slice(0,start),alias.slice(start+w.length))
   }
   const choices=[...seen.values()].sort((x,y)=>Number(y.declared)-Number(x.declared)||y.hits-x.hits).slice(0,480)
   for(const x of choices){
     x.direct=0;x.dup=0
     for(const w of words){
       const e=store.get(join(x,w))
       if(e?.n===1)x.direct++
       if(e?.n>1)x.dup++
     }
   }
   return choices.sort((x,y)=>y.direct-x.direct||x.dup-y.dup||x.p.length+x.s.length-y.p.length-y.s.length)
 }
 function reference(store,p,s){
   const words=[]
   for(const a of store.keys())if(a.startsWith(p)&&a.endsWith(s)&&a.length>p.length+s.length){
     const w=a.slice(p.length,a.length-s.length)
     if(w.trim()&&str(w,96))words.push(w)
   }
   return words.sort()
 }
 function initial(store,map){
   // A longer configured affix may also match a shorter one. Prefer the more
   // specific assignment, then a reference shared across several assignments.
   const used=new Map()
   for(const r of ranges(map))if(r.r&&!r.r.clash)used.set(pairKey(r.r),r.r)
   const pairs=[...used.values()].slice(0,24).sort((x,y)=>y.p.length+y.s.length-x.p.length-x.s.length)
   const sets=pairs.map(()=>[]),support=new Map()
   for(const name of store.keys()){
     const i=pairs.findIndex(q=>name.length>q.p.length+q.s.length&&name.startsWith(q.p)&&name.endsWith(q.s))
     if(i<0)continue
     const q=pairs[i],w=name.slice(q.p.length,name.length-q.s.length)
     if(!w.trim()||!str(w,96))continue
     sets[i].push(w);support.set(w,(support.get(w)||0)+1)
   }
   let best=[],check=null,score=-Infinity
   for(const [i,a]of sets.entries()){
     if(!a.length)continue
     const common=a.reduce((sum,x)=>sum+(support.get(x)>1?1:0),0)
     const points=common===0?a.length/(1+a.length):common+common/a.length
     if(points>score){best=a;check=pairs[i];score=points}
   }
   if(!best.length)best=reference(store,'','')
   need(best.length,'empty')
   best.sort()
   return {words:best.slice(0,512),rule:check,count:best.length}
 }
 return {N,axis,index,range,label,need,str,validPair,validColor,equal,pairKey,build,edit,ranges,groups,parse,renderYaml,signature,probes,join,query,at,analyze,suggest,reference,initial,statuses}
})()
