'use strict'
const utf=new TextEncoder(), MAX_TEXT=8*1024*1024
const fail=(code,where='')=>{throw Object.assign(new Error(code),{code,where})}
const need=(ok,code,where)=>{if(!ok)fail(code,where)}
const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
const int=(n,min=0,max=99999999)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const words=(v,len=500)=>typeof v==='string'&&v.length<=len
const keys=(o,fields)=>obj(o)&&Object.keys(o).every(k=>fields.includes(k))
const fmt=(kind,id)=>kind+String(id).padStart(3,'0')
// Validate with the native parser. Index original array closings, without
// re-encoding unrelated numbers, strings or whitespace in the destination.
const MAX_TOKENS=650000,tokensPattern=/"(?:[^"\\]|\\.)*"|[\[\]{}]/g
function readDoc(raw){
 need(typeof raw==='string'&&raw.length<=MAX_TEXT,'size')
 const bytes=utf.encode(raw).byteLength
 need(bytes<=MAX_TEXT,'size')
 const skip=raw.startsWith('\uFEFF')?1:0
 let value
 try{value=JSON.parse(raw.slice(skip))}catch{fail('json')}
 const stack=[],ends=new Map()
 let lastKey='',tokens=0
 for(const m of raw.matchAll(tokensPattern)){
  const token=m[0],head=token[0],top=stack.at(-1)
  need(++tokens<=MAX_TOKENS,'size')
  if(head==='"'){
   let i=m.index+token.length
   while(/\s/.test(raw[i]||''))i++
   if(raw[i]!==':')continue
   lastKey=JSON.parse(token)
   need(top?.keys&&!top.keys.has(lastKey),'duplicate')
   top.keys.add(lastKey)
  }else if(head==='['||head==='{'){
   need(stack.length<72,'depth')
   stack.push({keys:head==='{'?new Set():null,key:stack.length===0?'':lastKey})
  }else{
   const cur=stack.pop()
   if(head===']'&&(!stack.length||stack.length===1&&stack[0].keys))ends.set(cur.key,m.index)
  }
 }
 return {raw,value,ends,bytes,tokens}
}
function project(sysText,eventText){
 const sys=readDoc(sysText),events=readDoc(eventText)
 const s=sys.value,e=events.value
 need(obj(s)&&words(s.gameTitle,2048)&&int(s.versionId,0,4294967295)&&Array.isArray(e)&&e[0]===null&&int(e.length,1,10000),'pair')
 need(!Object.hasOwn(s,'advanced')||obj(s.advanced),'pair')
 for(const key of ['switches','variables']){
  const a=s[key]
  need(Array.isArray(a)&&a.length>0&&a.length<=10000&&sys.ends.has(key)&&a.every(x=>x===null||words(x,2048)),'pair')
 }
 let total=0
 for(let i=1;i<e.length;i++){
  const item=e[i]
  if(item===null)continue
  need(obj(item)&&item.id===i&&words(item.name,2048)&&Array.isArray(item.list),'event',fmt('E',i))
  total+=item.list.length
  need(total<=100000,'size')
 }
 need(events.ends.has(''),'pair')
 return {sys,events,total,maps:[],pages:[],mapBytes:0,mapCommands:0,engine:obj(s.advanced)?'MZ':'MV',title:s.gameTitle,
         tables:{E:e,S:s.switches,V:s.variables}}
}
function additionsFor(src,map,padding,commands){
 const labels=kind=>[...map[kind].keys()].map(id=>src.tables[kind][id]??'').concat(Array(padding[kind]).fill(''))
 return [{switches:labels('S'),variables:labels('V')},{'':commands}]
}
const appendText=rows=>rows.length?','+rows.map(x=>JSON.stringify(x)).join(','):''
function fits(doc,lists){
 let size=doc.bytes,tokens=doc.tokens
 for(const rows of Object.values(lists)){
  const fragment=appendText(rows)
  size+=utf.encode(fragment).byteLength
  if(size>MAX_TEXT)return false
  for(const _ of fragment.matchAll(tokensPattern))if(++tokens>MAX_TOKENS)return false
 }
 return true
}
function appendOnly(doc,lists){
 let text=doc.raw
 const changes=[]
 for(const [key,additions] of Object.entries(lists)){
  if(!additions.length)continue
  const end=doc.ends.get(key)
  need(text[end]===']','recheck')
  changes.push([end,appendText(additions)])
 }
 for(const [end,extra] of changes.sort((a,b)=>b[0]-a[0]))text=text.slice(0,end)+extra+text.slice(end)
 return text
}
// Read optional map files one at a time. Retain event pages for inspection only.
// Tile data, names of maps and other metadata are never copied to any ZIP.
function addMap(project,id,raw){
 const label=fmt('M',id)
 need(int(id,1,999)&&project.maps.length<50&&!project.maps.includes(id),'mapFile',label)
 const {bytes,value:map}=readDoc(raw)
 const valid=x=>need(x,'mapFile',label)
 const rows=map?.events
 valid(Array.isArray(rows)&&rows.length>=1&&rows.length<=10000&&rows[0]===null)
 const bytesNew=project.mapBytes+bytes
 let count=project.mapCommands
 const pages=[]
 need(bytesNew<=16*1024*1024,'mapLimit')
 for(let i=1;i<rows.length;i++){
  const e=rows[i]
  if(e===null)continue
  valid(obj(e)&&e.id===i&&words(e.name,2048)&&Array.isArray(e.pages)&&e.pages.length>0)
  for(const [j,p] of e.pages.entries()){
   valid(obj(p)&&obj(p.conditions)&&Array.isArray(p.list))
   const gate=p.conditions,guards=[]
   for(const k of ['switch1','switch2','variable']){
    valid(typeof gate[k+'Valid']==='boolean')
    if(gate[k+'Valid']){
     valid(int(gate[k+'Id'],1,9999))
     guards.push({type:k==='variable'?'V':'S',id:gate[k+'Id'],role:k})
    }
   }
   count+=p.list.length
   need(pages.length+project.pages.length<20000&&count<=80000,'mapLimit')
   pages.push({map:id,id:i,page:j+1,name:e.name,guards,list:p.list})
  }
 }
 project.maps.push(id);project.mapCommands=count;project.mapBytes=bytesNew
 for(const p of pages)project.pages.push(p)
}
function indexMapPages(project){
 const idx=new Map()
 for(const p of project.pages)idx.set(p.map+'/'+p.id+'/'+p.page,p.name)
 return idx
}
function usable(event){
 return event&&event.list.some(x=>x?.code!==0)
}
