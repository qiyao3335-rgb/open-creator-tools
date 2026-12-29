'use strict';
const Loom=(()=>{
 const fail=(code,x='')=>{throw Object.assign(new Error(code),{code,x:String(x).slice(0,90)})}
 const ok=(a,...args)=>{if(!a)fail(...args)}
 const str=(s,n=8192)=>typeof s==='string'&&s.length<=n&&s.isWellFormed()&&!/[\0-\x09\x0b-\x1f\x7f\u2028\u2029\ufeff]/.test(s)
 // Validate common Python string formats as text only. Never interpolate a script.
 // A standalone percentage in "75% complete" must not consume an argument.
 function formats(s){
  const parts=[],ordered=[],named=[]
  const spec=/%(?:\(([^()\n%]+)\))?[#0 +\-]*(?:\d+|\*)?(?:\.(?:\d*|\*))?[hlL]?[diouxXeEfFgGcrsa]/y
  let bare=0,escapes=0
  for(let at=s.indexOf('%');at>=0;at=s.indexOf('%',at+1)){
   if(s[at+1]==='%'){
    parts.push({at,raw:s.slice(at,at+2)});escapes++;at++;continue
   }
   spec.lastIndex=at
   const m=spec.exec(s)
   if(!m||(/^% +/.test(m[0])&&(/[0-9０-９]/.test(s[at-1]||'')||/[a-zA-Z]/.test(s[spec.lastIndex]||'')))){
    bare++;continue
   }
   parts.push({at,raw:m[0]})
   if(m[1])named.push(m[0]);else ordered.push(m[0])
   at=spec.lastIndex-1
  }
  // Named arguments may move, but their keys, conversions and multiplicity must stay.
  // A stray percent in a formatted line can consume an argument or raise at runtime.
  const key=parts.length?JSON.stringify([ordered,named.sort(),escapes,bare]):''
  return {parts,key}
 }
 function formatIssue(source,value){
  if(!source.includes('%')&&!value.includes('%'))return ''
  const a=formats(source),b=formats(value)
  if(a.key===b.key)return ''
  const list=v=>v.parts.slice(0,5).map(t=>t.raw.slice(0,28)).join(' ')+(v.parts.length>5?' …':'')||'—'
  return list(a)+' → '+list(b)
 }
 const templates=(s,highlight=true)=>{
  const a=[]
  const parts=highlight&&s.includes('%')?formats(s).parts:[]
  let next=0
  for(let i=0;i<s.length;i++){
   const c=s[i]
   while(next<parts.length&&parts[next].at<i)next++
   if(next<parts.length&&parts[next].at===i){
    const raw=parts[next++].raw
    // A tag or slot may itself contain a format. Highlight that span only once.
    if(!/[\[{]/.test(raw)){a.push(raw);i+=raw.length-1;continue}
   }
   if(c!=='['&&c!=='{')continue
   if(s[i+1]===c){a.push(c+c);i++;continue}
   const end=s.indexOf(c==='['?']':'}',i+1)
   if(end<=i+1||end-i>256||/[\[{\n]/.test(s.slice(i+1,end)))return null
   a.push(s.slice(i,end+1));i=end
  }
  return a
 }
 function valid(source,s){
  if(!str(s)||!s.trim())return false
  const a=templates(source,false),b=templates(s,false)
  return !!a&&!!b&&JSON.stringify(a)===JSON.stringify(b)&&!formatIssue(source,s)
 }
 function name(path){
  ok(typeof path==='string'&&path.length<=180&&/\.rpy$/i.test(path)&&path.split('/').every(s=>s.length>0&&s.length<=120&&!/[\\:?*<>"|\x00-\x1f]/.test(s)&&!/^\.|^ |[ .]$|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(s))&&str(path,180),'path')
  return path
 }
 function text(bytes){
  try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}catch{fail('encoding')}
 }
 const encode=s=>s.replace(/["\\\n]/g,x=>x==='\n'?'\\n':'\\'+x)
 function literal(line){
  const m=/^    (?:# )?((?:[a-zA-Z_]\w* +)*)"((?:[^"\\]|\\["\\n])*)"[ \t]*$/.exec(line)
  if(!m||m[1].length>100)return null
  const s=m[2].replace(/\\(["\\n])/g,(_,v)=>v==='n'?'\n':v)
  if(!str(s))return null
  return {who:m[1].trim(),s,at:line.indexOf('"')+1,n:m[2].length}
 }
 function parse(items){
  ok(Array.isArray(items)&&items.length&&items.length<=256,'limits')
  const files=[],rows=[],by=new Map(),seen=new Set(),missing=[]
  let language='',volume=0
  for(const item of items){
   const path=name(item.path),key=path.normalize('NFC').toLowerCase()
   ok(!seen.has(key),'dup',path);seen.add(key)
   const b=item.bytes
   ok(b instanceof Uint8Array&&b.length<=4194304&&(volume+=b.length)<=12582912,'limits')
   const s=text(b),bom=s.startsWith('\ufeff')?'\ufeff':''
   const body=s.slice(bom.length)
   ok(!/\r(?!\n)|\0/.test(body)&&!body.includes('"""')&&!body.includes("'''"),'format',path)
   const lines=body.split(/(\r?\n)/),file={path,bom,lines,index:files.length}
   ok(lines.length<=400001,'limits')
   files.push(file)
   const skip=i=>{missing.push({file:path,line:1+i/2});ok(missing.length<30000,'limits')}
   function add(src,dst,id,i,kind){
    if(!src||!dst||!src.s.trim()||!templates(src.s)||src.who!==dst.who&&kind==='say'){skip(i);return}
    const code=kind==='say'?'d:'+id:'s:'+src.s
    ok(!by.has(code),'dup',code)
    const row={key:code,who:kind==='say'?src.who:'',source:src.s,base:dst.s,file:path,line:i/2+1,at:dst.at,size:dst.n,fi:file.index}
    rows.push(row);by.set(code,row);ok(rows.length<=20000,'limits')
   }
   for(let i=0;i<lines.length;i+=2){
    const head=lines[i]
    if(!head.trim()||head.startsWith('#'))continue
    const m=/^translate +([A-Za-z_]\w*) +([A-Za-z_]\w*) *: *$/.exec(head)
    if(!m||m[1]==='None'||m[2].length>256||m[1].length>64){skip(i);continue}
    language=language||m[1];ok(language===m[1],'mixed')
    const entries=[]
    let j=i+2
    for(;j<lines.length;j+=2){
     const l=lines[j]
     if(!l.trim()||l.startsWith('#'))continue
     if(!/^[ \t]/.test(l))break
     if(m[2]==='strings'&&l.trimStart().startsWith('#'))continue
     entries.push(j)
    }
    if(m[2]==='strings'){
     for(let k=0;k<entries.length;k++){
      const x=entries[k],y=entries[k+1]
      if(!/^    old +"/.test(lines[x])||y===undefined||!/^    new +"/.test(lines[y])){skip(x);continue}
      add(literal(lines[x]),literal(lines[y]),'',y,'str');k++
     }
    }else if(entries.length===2&&lines[entries[0]].startsWith('    # ')&&!lines[entries[1]].startsWith('    # ')){
     const a=literal(lines[entries[0]]),b=literal(lines[entries[1]])
     if(a&&/^(pass|python|voice|play|show|scene|hide|call|jump|return|old|new|extend|translate|window|with|image|sound|define|default)( |$)/.test(a.who))skip(i)
     else add(a,b,m[2],entries[1],'say')
    }else skip(i)
    i=j-2
   }
  }
  ok(rows.length,'empty')
  return {language,files,rows,by,missing}
 }
 function card(r){return {key:r.key,source:r.source,who:r.who,base:r.base}}
 function sheet(doc,rows){
  ok(rows.length&&rows.length<=3000,'sheetSize')
  const data={language:doc.language,rows:rows.map(r=>({...card(r),file:r.file.split('/').pop(),line:r.line}))}
  ok(utf.encode(JSON.stringify(data)).length<=4194304,'sheetSize')
  return data
 }
 function reply(sheet,author,edits){
  const rows=[]
  for(const r of sheet.rows){
   const e=edits.get(r.key)
   if(!e||e.value===r.base&&!e.note.trim())continue
   ok(str(e.note,480)&&str(e.value)&&(e.value===r.base||valid(r.source,e.value)),'tokens',r.key)
   rows.push({...card(r),value:e.value,note:e.note.trim()})
  }
  ok(rows.length,'noEdits')
  ok(str(author,60)&&author.trim()&&!author.includes('\n'),'author')
  const result={format:'LineLoom-1',language:sheet.language,reviewer:author.trim(),rows}
  ok(utf.encode(JSON.stringify(result)).length<=8388608,'limits')
  return result
 }
 function readReply(b,language){
  ok(b instanceof Uint8Array&&b.length<=8388608,'limits')
  let result
  try{result=JSON.parse(text(b).replace(/^\ufeff/,''))}catch{fail('response')}
  ok(result&&result.format==='LineLoom-1'&&Array.isArray(result.rows)&&result.rows.length&&result.rows.length<=3000&&str(result.reviewer,60)&&result.reviewer.trim()&&!result.reviewer.includes('\n'),'response')
  ok(result.language===language,'mixed')
  const seen=new Set()
  for(const r of result.rows){
   ok(r&&str(r.key,8194)&&str(r.who,100)&&str(r.source)&&str(r.base)&&str(r.note,480)&&str(r.value)&&!seen.has(r.key),'response')
   seen.add(r.key)
  }
  return result
 }
 function compare(doc,replies){
  const choices=new Map(),unmatched=[]
  for(const r of doc.rows)choices.set(r.key,{r,list:[],status:'none'})
  for(const pack of replies)for(const e of pack.rows){
   const x=choices.get(e.key),v={reviewer:pack.reviewer,note:e.note,value:e.value,base:e.base}
   if(!x||e.source!==x.r.source||e.who!==x.r.who){unmatched.push({...v,key:e.key,source:e.source});continue}
   v.state=e.value===e.base?'note':!valid(x.r.source,e.value)?'invalid':x.r.base===e.value?'same':x.r.base!==e.base?'changed':'clean'
   x.list.push(v)
  }
  for(const x of choices.values()){
   const edits=x.list.filter(v=>v.state==='clean'||v.state==='changed')
   x.status=x.list.some(v=>v.state==='invalid')?'invalid':new Set(x.list.filter(v=>v.state!=='note').map(v=>v.value)).size>1?'conflict':edits.some(v=>v.state==='changed')?'changed':edits.length?'clean':x.list.length?'reviewed':'none'
  }
  return {choices,unmatched}
 }
 function apply(doc,review,edits){
  const marked=new Map(),changed=[]
  for(const [key,s] of edits){
   const r=doc.by.get(key)
   ok(r&&valid(r.source,s),'tokens',key)
   if(s===r.base)continue
   if(!marked.has(r.fi))marked.set(r.fi,doc.files[r.fi].lines.slice())
   const lines=marked.get(r.fi),i=(r.line-1)*2
   lines[i]=lines[i].slice(0,r.at)+encode(s)+lines[i].slice(r.at+r.size)
   changed.push({file:r.file,line:r.line,key,from:r.base,to:s})
  }
  ok(changed.length,'noEdits')
  const out=new Map()
  for(const [fi,lines] of marked){
   const f=doc.files[fi]
   out.set('changed/'+f.path,utf.encode(f.bom+lines.join('')))
  }
  const verified=parse([...out].map(([k,bytes])=>({path:k.slice(8),bytes})))
  ok(verified.rows.length===doc.rows.filter(r=>marked.has(r.fi)).length&&verified.rows.every(r=>{
   const origin=doc.by.get(r.key)
   return origin&&r.source===origin.source&&r.who===origin.who&&r.file===origin.file&&r.base===(edits.get(r.key)??origin.base)
  }),'verify')
  const report={format:'LineLoom-report-1',language:doc.language,changed,skipped:doc.missing,unmatched:review.unmatched,proposals:[...review.choices.values()].filter(x=>x.list.length).map(x=>({key:x.r.key,status:x.status,proposals:x.list}))}
  const bytes=utf.encode(JSON.stringify(report,null,2));ok(bytes.length<=50331648,'limits')
  out.set('review.json',bytes)
  out.set('README.txt',utf.encode('Only modified copies are under changed/. Review every diff against a backup. Match each file to its original in game/tl/'+doc.language+'/. Do not add duplicate translation blocks. Keep review.json private. Run Ren’Py lint and playtest before shipping.\n変更したコピーのみ changed/ に入っています。バックアップと差分を確認し、同じ翻訳を重複して配置しないでください。review.json は非公開で保管し、lint と実機テストを行ってください。'))
  return out
 }
 return {parse,valid,templates,formatIssue,encode,sheet,reply,readReply,compare,apply,ok,fail,card,str}
})()

