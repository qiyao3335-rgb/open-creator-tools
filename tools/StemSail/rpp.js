// Keep code-unit spans so unrelated RPP text, state blocks and line endings round-trip exactly.
const readText=b=>{try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)}catch{throw Error('encoding')}}
const slash=p=>p.replaceAll('\\','/'),leaf=p=>slash(p).split('/').pop(),fold=p=>slash(p).normalize('NFC').toLowerCase()
const ordinal=i=>String(i+1).padStart(3,'0')
function argument(line,start=0){
 const j=line.slice(start).search(/\S/);check(j>=0,'path')
 const from=start+j,q=line[from],quoted=['"',"'","\x60"].includes(q)
 let end=quoted?line.indexOf(q,from+1):from+line.slice(from).search(/\s/)
 if(!quoted&&end<from)end=line.length
 check(end>from,'path')
 const value=line.slice(from+Number(quoted),end),to=end+Number(quoted)
 check(value&&value.length<=4096&&(!line[to]||/\s/.test(line[to])),'path')
 return {from,to,value}
}
function project(text){
 check(typeof text==='string'&&text.length>0&&text.length<=12*1024*1024&&!text.includes('\0'),'project')
 const stack=[],sources=new Map(),calls=[],extras=[]
 let first=true,at=0,num=0,trackNo=0,itemNo=0
 for(const raw of text.split('\n')){
  const base=at,line=raw.endsWith('\r')?raw.slice(0,-1):raw;at+=raw.length+1
  check(++num<=300000&&!line.includes('\r'),'project')
  const part=line.trim(),parent=stack.at(-1)
  if(!part)continue
  if(first){check(/^<REAPER_PROJECT\s+[\d.]+(?:\s|$)/.test(part),'project');first=false}
  else check(parent,'project')
  if(part==='>'){check(stack.pop(),'project');continue}
  if(part[0]==='>')throw Error('project')
  if(part[0]==='<'){
   const m=part.match(/^<([^\s<>]+)(?:\s+([^\s]+))?/)
   check(m&&stack.length<96,'project')
   const tag=m[1],kind=m[2],v={tag,kind}
   if(tag==='TRACK'&&parent?.tag==='REAPER_PROJECT')v.track={id:++trackNo,name:''}
   if(tag==='ITEM'&&parent?.track)v.item={id:++itemNo,track:parent.track,pos:null,take:1,offset:0,length:0,rate:1,warped:false}
   if(tag==='SOURCE'&&(parent?.item||parent?.scope&&parent.kind==='SECTION')){
    v.scope=parent.item||parent.scope
    v.depth=(parent.depth||0)+1
   }
   stack.push(v);continue
  }
  if(parent?.track&&/^NAME\s/.test(part)){
   try{parent.track.name=argument(part,4).value}catch{}
  }
  if(parent?.item){
   if(/^POSITION\s/.test(part)){const n=Number(part.split(/\s+/)[1]);if(Number.isFinite(n))parent.item.pos=n}
   const a=parent.item
   if(/^TAKE(?:\s|$)/.test(part)){a.take++;a.offset=0;a.rate=1;a.warped=false}
   if(/^LENGTH\s/.test(part))a.length=Number(part.split(/\s+/)[1])
   if(/^SOFFS\s/.test(part))a.offset=Number(part.split(/\s+/)[1])
   if(/^PLAYRATE\s/.test(part))a.rate=Number(part.split(/\s+/)[1])
   if(/^SM\s/.test(part))a.warped=true
  }
  if(!/^FILE(?:\s|$)/.test(part))continue
  if(!parent?.scope||parent.kind!=='WAVE'){extras.push(num);continue}
  check(!parent.hit,'path');parent.hit=true
  const tok=argument(line,line.indexOf('FILE')+4),path=tok.value
  if(!/\.wav$/i.test(path)||!leaf(path).slice(0,-4)){extras.push(num);continue}
  check(!/[\u0000-\u001f]/.test(path)&&/^(?:\s+[-+]?\d+(?:\.\d+)?)*\s*$/.test(line.slice(tok.to)),'path')
  // Only byte-identical spelling modulo path separators and initial ./ is grouped.
  const key=slash(path).replace(/^(\.\/)+/,'')
  if(!sources.has(key))sources.set(key,{id:sources.size,path,key,base:leaf(path),uses:[]})
  const row=sources.get(key),u=parent.scope
  const hit={id:row.id,from:base+tok.from,to:base+tok.to,line:num,track:u.track,item:u.id,take:u.take,pos:u.pos,section:parent.depth>1,mid:parent.depth===1&&!u.warped&&u.offset>=0&&u.length>0&&u.rate>0?u.offset+u.length*u.rate/2:null}
  row.uses.push(hit);calls.push(hit)
  check(calls.length<=10000&&sources.size<=128,'tooMany')
 }
 check(!stack.length&&!first,'project')
 check(calls.length,'noSources')
 return {text,rows:[...sources.values()],calls,extras}
}
function rewrite(doc,chosen){
 let text='',last=0,edited=0
 for(const u of doc.calls)if(chosen.has(u.id)){
  const target=chosen.get(u.id)
  check(/^SS_[a-f0-9]{16}\/S\d{3}\.wav$/.test(target),'validation')
  text+=doc.text.slice(last,u.from)+'"'+target+'"';last=u.to;edited++
 }
 text+=doc.text.slice(last)
 const next=project(text)
 check(edited>0&&next.calls.length===doc.calls.length&&next.extras.join()===doc.extras.join()&&next.rows.length===doc.rows.length,'validation')
 for(let i=0;i<doc.calls.length;i++){
  const a=doc.calls[i],b=next.calls[i]
  check(a.line===b.line&&b.id===a.id&&next.rows[b.id].path===(chosen.get(a.id)||doc.rows[a.id].path),'validation')
 }
 return {text,edited}
}
function indexBank(files){
 const a=[...files].filter(f=>/\.wav$/i.test(f.name)),seen=new Set()
 check(a.length>0&&a.length<=256,'bank')
 return a.map(f=>{
  const name=f.name,rel=f.webkitRelativePath||name
  check(rel.length<=1024&&!seen.has(rel)&&name===leaf(rel),'duplicate');seen.add(rel)
  return {name,rel,file:f}
 }).sort((a,b)=>a.rel<b.rel?-1:a.rel>b.rel?1:0)
}
function autoPick(src,bank,basename){
 if(!basename)return -1
 const list=[]
 bank.forEach((f,j)=>{if(fold(f.name)===fold(basename))list.push(j)})
 if(list.length===1)return list[0]
 const pieces=fold(src).split('/').slice(0,-1)
 let high=0,pick=-1
 for(const j of list){
  const other=fold(bank[j].rel).split('/').slice(0,-1)
  let depth=0
  while(depth<Math.min(pieces.length,other.length)&&other.at(-1-depth)===pieces.at(-1-depth))depth++
  if(depth>high){high=depth;pick=j}
  else if(depth===high)pick=-1
 }
 return pick
}
function propose(doc,raw,rev,rule){
 check([rule.remove,rule.add,rule.prefix].every(t=>typeof t==='string'&&t.length<=64&&!/[\\/:*?"<>|\x00-\x1f]/.test(t)),'rule')
 return doc.rows.map(r=>{
  const n=r.base.slice(0,-4),end=rule.remove
  const expected=n.toLowerCase().endsWith(end.toLowerCase())?rule.prefix+n.slice(0,n.length-end.length)+rule.add+'.wav':''
  const a=autoPick(r.path,raw,r.base),b=autoPick(r.path,rev,expected)
  return {r,a,b,expected,choice:'',test:null}
 })
}
function shared(rows,row){
 return rows.some(o=>o!==row&&((row.a>=0&&o.a===row.a)||(row.b>=0&&o.b===row.b)))
}
function state(rows,row){
 if(row.choice==='keep')return 'keep'
 if(row.a<0||row.b<0)return 'missing'
 if(row.test?.hard)return 'hold'
 if(!row.test)return 'pending'
 if(rows.some(o=>o!==row&&o.choice==='use'&&(o.a===row.a||o.b===row.b)))return 'taken'
 if(row.choice==='use')return 'use'
 return shared(rows,row)||row.manual||row.test.reason!=='aligned'?'review':'ready'
}
function chooseRow(rows,row,mode){
 if(mode==='use')check(['use','ready','review'].includes(state(rows,row)),'choice')
 else check(mode==='keep'||mode==='','choice')
 row.choice=mode
}
function changeFile(row,key,index){
 if(index!==row[key]){row[key]=index;row.manual=true;row.choice='';row.test=null}
}
