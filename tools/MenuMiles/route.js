'use strict'
const utf=new TextEncoder(), DIR=['Left','Up','Right','Down'], ICON=['←','↑','→','↓']
const Miles=(()=>{
function must(x,k='shape'){if(!x)throw Error(k)}
const is=(v,n=180)=>typeof v==='string'&&v.trim().length>0&&v.length<=n*2&&Array.from(v).length<=n&&!/[\x00-\x1f\x7f\u202A-\u202E\u2066-\u2069\uD800-\uDFFF]/u.test(v)
function path(s){return is(s)&&!s.startsWith('/')&&!s.includes(':')&&(s==='.'||s.split('/').every(v=>v&&v!=='.'&&v!=='..'))}
function parse(a){
 must(a&&a.format==='MenuMiles/1','format')
 must(is(a.label,64)&&is(a.engine,64)&&/^4\.(?:[5-9]|[1-9]\d+)\./.test(a.engine),'engine')
 must(Array.isArray(a.nodes)&&a.nodes.length>=1&&a.nodes.length<=160,'limit')
 const modern=a.capture==='1.1'
 must(modern||a.capture===undefined,'format')
 const by=new Map(), nodes=a.nodes.map((x,i)=>{
  must(x&&path(x.id),'path');must(!by.has(x.id),'duplicate');by.set(x.id,i)
  must(Array.isArray(x.links)&&x.links.length===4,'link')
  must(Array.isArray(x.rect)&&x.rect.length===4&&x.rect.every((v,k)=>Number.isFinite(v)&&Math.abs(v)<=1000000&&(k<2||v>=0)),'rect')
  if(modern)must(typeof x.disabled==='boolean'&&['all','click','accessibility'].includes(x.focus),'format')
  return {id:x.id,links:x.links.slice(),rect:x.rect.slice(),...(modern?{focus:x.focus,disabled:x.disabled}:{})}
 })
 must(a.start===''||by.has(a.start),'owner')
 const data={format:a.format,label:a.label,engine:a.engine,start:a.start,nodes,...(modern?{capture:'1.1'}:{})}
 const edges=nodes.map((x,i)=>x.links.map(v=>{
  if(v===null)return -1
  if(v==='')return i
  must(by.has(v),'link');return by.get(v)
 }))
 return {...data,by,edges,data}
}
function read(bytes){
 must(bytes.byteLength<=4194304,'size')
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
 catch(e){throw Error('json')}
}
function patch(b,edits){
 must(Array.isArray(edits)&&edits.length<=640,'edits')
 let seen=new Set()
 const nodes=b.nodes.map(x=>({...x,links:x.links.slice()}))
 for(const e of edits){
  must(e&&b.by.has(e.from)&&b.by.has(e.to)&&Number.isInteger(e.dir)&&e.dir>=0&&e.dir<4,'edits')
  const x=nodes[b.by.get(e.from)],k=4*b.by.get(e.from)+e.dir
  must(!seen.has(k)&&e.old===x.links[e.dir]&&e.to!==e.old,'edits')
  seen.add(k);x.links[e.dir]=e.to
 }
 return parse({...b.data,nodes})
}
function bfs(size,at,next){
 const prev=new Int32Array(size).fill(-1),dir=new Int8Array(size),dist=new Int32Array(size).fill(-1)
 const q=[at];prev[at]=at;dist[at]=0
 for(let j=0;j<q.length;j++){
  const x=q[j]
  for(let d=0;d<4;d++){
   const v=next(x,d)
   if(v<0||prev[v]>=0)continue
   q.push(v);prev[v]=x;dir[v]=d;dist[v]=dist[x]+1
  }
 }
 return {dist,route(i){
  if(i==null||dist[i]<0)return null
  const a=[];while(i!==at){a.push(dir[i]);i=prev[i]}return a.reverse()
 }}
}
function single(g,id){
 const start=g.by.get(id),n=g.nodes.length
 const incoming=g.nodes.map(()=>[])
 g.edges.forEach((r,i)=>r.forEach(j=>{if(j>=0)incoming[j].push(i)}))
 const back=new Set([start]);for(const k of back)for(const j of incoming[k])back.add(j)
 return {...bfs(n,start,(x,d)=>g.edges[x][d]),back}
}
function trace(g,id,keys){
 let i=g.by.get(id),a=[id]
 for(const d of keys){must(Number.isInteger(d)&&d>=0&&d<4,'key');i=i<0?-1:g.edges[i][d];a.push(i<0?null:g.nodes[i].id)}
 return a
}
function analyze(a,b,from){
 must(a.by.has(from)&&b.by.has(from),'entry')
 const left=single(a,from),right=single(b,from),w=b.nodes.length
 const joint=bfs(a.nodes.length*w,a.by.get(from)*w+b.by.get(from),(k,d)=>{
  const ia=a.edges[Math.floor(k/w)][d],ib=b.edges[k%w][d]
  return ia<0||ib<0?-1:ia*w+ib
 })
 const all=shortestLandings(a,b,from,left.dist)
 const ids=Array.from(new Set([...a.by.keys(),...b.by.keys()])).sort()
 const rows=ids.map(id=>{
  const i=a.by.get(id),j=b.by.get(id),one=left.route(i),two=right.route(j)
  const tryB=one&&trace(b,from,one),tryA=one&&trace(a,from,one)
  const split=tryB?tryB.findIndex((v,k)=>tryA[k]!==v):-1
  const shared=i==null||j==null?null:joint.route(i*w+j)
  const lost=one!==null&&two===null,stuck=!!two&&!right.back.has(j)
  const escaped=tryB?.includes(null)||false, lands=tryB?.at(-1)
  const changed=i!==undefined&&j!==undefined?a.nodes[i].links.filter((v,d)=>b.nodes[j].links[d]!==v).length:null
  const status=i==null?'added':j==null?'gone':two===null?(one?'lost':'isolated'):stuck?'trap':!one?'gained':lands!==id?'miss':split>=0?'split':two.length!==one.length?'cost':'same'
  const lanes=all.get(id)??{count:'0',hits:'0',wrong:'0',exits:'0',failed:'0',branches:[]}
  const fragile=lanes.failed!=='0',hidden=fragile&&lands===id
  const blocked=j!==undefined&&!!b.nodes[j].disabled
  return {id,lanes,fragile,hidden,blocked,one,two,shared,split,lands,stuck,lost,status,escaped,changed,backA:one!==null&&left.back.has(i),backB:two!==null&&right.back.has(j)}
 })
 const count=f=>rows.filter(f).length
 return {rows,risk:count(r=>r.fragile),hidden:count(r=>r.hidden),blocked:count(r=>r.blocked),visits:joint.dist.reduce((s,d)=>s+(d>=0),0),lost:count(r=>r.lost),miss:count(r=>r.one&&r.lands!==r.id),traps:count(r=>r.stuck),both:count(r=>r.shared),from,
  totalA:count(r=>r.one),totalB:count(r=>r.two),outside:gOut(b)}
}
function gOut(g){return g.edges.flat().filter(i=>i===-1).length}
function pair(x,y,settings={}){
 const a=parse(x),b=parse(y),shared=Array.from(a.by.keys()).filter(k=>b.by.has(k)).sort()
 must(shared.length,'common')
 const start=settings.from??[a.start,b.start,...shared].find(k=>shared.includes(k))
 must(shared.includes(start),'entry')
 const edits=settings.edits??[],preview=patch(b,edits),graph=analyze(a,preview,start)
 const target=settings.target??(graph.rows.find(x=>x.status==='miss')||graph.rows.find(x=>x.lost)||graph.rows.find(x=>x.id!==start)||graph.rows[0]).id
 must(graph.rows.some(x=>x.id===target),'target')
 return {a,b,probe:checkProbe(settings.probe),from:start,shared,target,edits,preview,graph,original:edits.length?analyze(a,b,start):graph}
}
function project(p){return {format:'MenuMiles-plan/1',left:p.a.data,right:p.b.data,from:p.from,target:p.target,...(p.probe?.length?{probe:checkProbe(p.probe)}:{}),edits:p.edits.map(({from,dir,to,old})=>({from,dir,to,old}))}}
function restore(v){must(v&&v.format==='MenuMiles-plan/1'&&Array.isArray(v.edits)&&path(v.from)&&path(v.target),'format');return pair(v.left,v.right,v)}
const cell=v=>{let s=String(v??'');return '"'+(/^[\s\uFEFF]*[+@=\-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'}
const csv=rows=>'\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
const code=p=>p===null?'NO ROUTE':p.map(d=>'LURD'[d]).join('')||'START'
function pack(p,isDemo){
 const b=p.preview,scope=(isDemo?'DEMO':'USER')+(p.edits.length?' PREVIEW':' CAPTURE'),rows=p.graph.rows
 const routes=[['Scope','From','Target','First route status','A moves','B moves','A keys','B keys','A keys end on B','First divergence','Common keys','B returns','Links changed']]
 for(const x of rows)routes.push([scope,p.from,x.id,x.status,x.one?.length,x.two?.length,code(x.one),code(x.two),x.one?(x.lands??'OUTSIDE'):'',x.split<0?'':x.split,code(x.shared),x.two?(x.backB?'yes':'no'):'',x.changed])
 const links=[['Scope','Control','Direction','A resolved','B captured','B preview','Manual preview','A link kind','B link kind','Preview link kind']]
 for(const x of rows)for(let d=0;d<4;d++){
  const f=g=>g.by.has(x.id)?(g.nodes[g.by.get(x.id)].links[d]??'OUTSIDE')||'STAY':'ABSENT'
  const kind=g=>{
   if(!g.by.has(x.id))return 'absent'
   const end=g.nodes[g.by.get(x.id)].links[d]
   return end===''?'stay':end===null?'outside':'node'
  }
  links.push([scope,x.id,DIR[d],f(p.a),f(p.b),f(b),p.edits.some(e=>e.from===x.id&&e.dir===d)?'yes':'',kind(p.a),kind(p.b),kind(b)])
 }
 const inspector=[['Scope','Select control in B','Inspector field','Resolved before','Assign target node by picker']]
 for(const e of p.edits)inspector.push([scope,e.from,'focus_neighbor_'+['left','top','right','bottom'][e.dir],(e.old??'OUTSIDE')||'STAY',e.to])
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const table=rr=>'<table>'+rr.map((row,k)=>'<tr>'+row.map(v=>k?'<td>'+esc(v??'')+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')+'</table>'
 const selected=rows.find(x=>x.id===p.target)
 const detail=(title,seq)=>{
  const head='<h2>'+title+' · '+esc(p.target)+'</h2>'
  if(!seq)return head+'<p>No route.</p>'
  const l=trace(p.a,p.from,seq),r=trace(b,p.from,seq)
  const rows=[['Step','Input','A · '+p.a.label,'B · '+b.label]]
  for(let i=0;i<l.length;i++)rows.push([i,i?DIR[seq[i-1]]:'Start',l[i]??'OUTSIDE',r[i]??'OUTSIDE'])
  return head+table(rows)
 }
 const summary=[['Target','First route status','A keys','B keys','End in B using A','Common keys','Return from B']]
 for(const row of routes.slice(1))summary.push([row[2],row[17]==='yes'?row[3]+' | other shortest input fails':row[3],row[6],row[7],row[8],row[10],row[11]])
 const audit=[['Target','Shortest A','Hit B','Wrong B','Exit B','A type','B type']]
 const landings=[['Scope','Start','A target','B stop','B stop type','Outcome','Shortest A strings','First witness','First different step','Last good node','Key','A next','B next','B next type']]
 routes[0].push('All shortest A','Land on target B','Different target B','Exit B','Risk hidden by default path','Target A type','Target B type','B landing type')
 for(const [k,r] of rows.entries()){
  const q=r.lanes,aType=role(p.a,r.id),bType=role(b,r.id)
  audit.push([r.id,q.count,q.hits,q.wrong,q.exits,aType,bType])
  routes[k+1].push(q.count,q.hits,q.wrong,q.exits,r.hidden?'yes':'no',aType,bType,r.one?role(b,r.lands):'')
  for(const [i,v] of q.branches.entries()){
   const seq=witness(r,i),x=alternate(p,seq)
   landings.push([scope,p.from,r.id,v.end??'',role(b,v.end),v.end===null?'exit':v.end===r.id?'hit':'wrong',v.count,code(seq),
    x?.split??'',x?.from??'',x?DIR[x.dir]:'',x?.to??'',x?.had??'',x?role(b,x.had):''])
  }
 }
 const probe=[['Scope','Step','Key','A','A type','B captured','B type','B preview','Preview type']]
 if(p.probe?.length){
  const graphs=[p.a,p.b,b],walks=graphs.map(g=>trace(g,p.from,p.probe))
  for(let i=0;i<=p.probe.length;i++)probe.push([scope,i,i?DIR[p.probe[i-1]]:'Start',...walks.flatMap((v,j)=>[v[i]??'',role(graphs[j],v[i])])])
 }
 const probeData={format:'MenuMiles-probe/1',actions:p.probe.map(d=>'ui_'+DIR[d].toLowerCase()),
  reference:trace(p.a,p.from,p.probe),captured:trace(p.b,p.from,p.probe),preview:trace(b,p.from,p.probe)}
 const witnessRows=[['A goal','B end','Outcome','Count','Example keys','First split']]
 for(const row of landings.slice(1))if(row[2]===p.target)witnessRows.push([row[2],row[3]||'OUTSIDE',row[5],row[6],row[7],row[8]])
 const failure=selected.lanes.branches.findIndex(v=>v.end!==selected.id)
 const extra='<h2>All shortest A inputs</h2><p>'+p.graph.risk+' target(s) have at least one failed input sequence. For '+p.graph.hidden+' of these the default Replay A reaches the goal. We count input sequences, not users. Each B endpoint gets one example in Landings.csv. Exit stops the replay. A disabled button can take focus without accepting activation. Legacy captures may omit such stops.</p>'+table(audit)+
  '<h2>Endpoints for '+esc(p.target)+'</h2>'+table(witnessRows)+(failure>=0?detail('First failed shortest A sequence',witness(selected,failure)):'')+
  (p.probe?.length?'<h2>Pinned input sequence</h2><p>Relative to the selected entry. Focus only. See Probe.csv for node types.</p>'+table(probe):'')
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;"><meta name="viewport" content="width=device-width"><title>MenuMiles · '+esc(scope)+'</title><style>body{font:15px/1.5 system-ui;margin:4%;color:#1c2a3d}th,td{text-align:left;vertical-align:top;padding:6px;border:1px solid #a9b5ca;overflow-wrap:anywhere}table{border-collapse:collapse;table-layout:fixed;width:100%;font-size:13px}th{background:#dae6f7}tr{break-inside:avoid}h2{break-after:avoid}p{overflow-wrap:anywhere}</style><h1>MenuMiles · '+esc(scope)+'</h1><p>A · '+esc(p.a.label)+' / B · '+esc(b.label)+' · Entry '+esc(p.from)+'</p><p>Owner at capture · A '+esc(p.a.start||'none in scope')+' / B '+esc(b.start||'none in scope')+'. B exits outside scope · '+gOut(b)+'.</p><p>Snapshot simulation only. Recheck in Godot. No file or focus was changed. L U R D are left, up, right and down. A common sequence ends on the same target in both layouts. Return means a route back to the entry exists. OUTSIDE ends a replay.</p>'+detail('Replay A',selected.one)+detail('Replay B',selected.two)+detail('Shared route',selected.shared)+'<h2>Inspector suggestions for B</h2><p>Use the node picker in a test copy. IDs are relative to the capture scope. Capture again after applying a suggestion. Changes are hypothetical.</p>'+table(inspector)+'<h2>Every target</h2>'+table(summary)+extra+'</html>'
 return new Map([...(p.probe.length?[['MenuMilesProbe.json',utf.encode(JSON.stringify(probeData))]]:[]),['Landings.csv',utf.encode(csv(landings))],['Probe.csv',utf.encode(csv(probe))],['Walkthrough.html',utf.encode(html)],['Routes.csv',utf.encode(csv(routes))],['Links.csv',utf.encode(csv(links))],['Inspector.csv',utf.encode(csv(inspector))],['Session.mmplan',utf.encode(JSON.stringify(project(p)))]])
}
return {parse,read,patch,pair,analyze,trace,project,restore,pack,code,witness,alternate,impact,oneEdit,role}
})()

