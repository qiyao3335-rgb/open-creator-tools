'use strict'
const Folder=(()=>{
 const {need,str}=R
 const size=1024*1024
 const encoding=x=>{
   const id=String(x??'shift_jis').toLowerCase().replace(/[-_ ]/g,'')
   if(['shiftjis','sjis','cp932','windows31j','932'].includes(id))return 'shift_jis'
   if(['utf8','65001'].includes(id))return 'utf-8'
   need(false,'encoding',x)
 }
 function decode(b,enc,n,yaml=false){
   try{return new TextDecoder(enc,{fatal:true,ignoreBOM:yaml}).decode(b)}
   catch{need(false,'decode',n+' · '+enc)}
 }
 function text(b,def,n,isOto){
   let enc=def
   if(isOto){
     const first=Array.from(b.subarray(0,8192),c=>c<128?String.fromCharCode(c):' ').join('').split(/\r\n?|\n/).slice(0,10)
     for(const line of first)if(line.trim().startsWith('#Charset:')){enc=encoding(line.trim().slice(9));break}
   }
   if(b[0]===239&&b[1]===187&&b[2]===191)enc='utf-8'
   return decode(b,enc,n)
 }
 function fromMap(s,c){
   const rows=[]
   for(const line of s.split(/\r\n?|\n/)){
     if(!line.trim()||line.startsWith('#'))continue
     const parts=line.split('\t')
     need(parts.length===3,'mapfile',c+' '+parts[0])
     const [tone,p,suf]=parts
     R.index(tone)
     rows.push({color:c,prefix:p,suffix:c+suf,tone_ranges:[tone]})
   }
   return rows
 }
 function oto(s,name,wavs,useName,put,warn){
   const valid=new Map(),aliases=new Set(),local=new Map([...wavs].map(x=>[x.toLowerCase(),x]))
   const folder=name.slice(0,-7)
   let i=0
   for(const raw of s.split(/\r\n?|\n/)){
     i++
     const q=raw.trim()
     if(!q||q.startsWith('#Charset:')||(!q.includes('=')&&/^(#|;|\/\/)/.test(q)))continue
     const at=q.indexOf('=')
     const wav=q.slice(0,at).trim(),fields=q.slice(at+1).split(',')
     const alias=fields[0]||wav.slice(0,-4)
     const badnum=fields.slice(1,6).some(v=>v!==''&&(!/^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?\s*$/.test(v)||!Number.isFinite(+v)))
     const line=name+' · '+i
     need(!/[\\/]/.test(wav),'wavpath',line)
     if(at<1||q.indexOf('=',at+1)>=0||!/^.+\.wav$/i.test(wav)||!str(alias,160)||!alias.trim()||badnum){warn('malformed',line);continue}
     if(!wavs.has(wav)){
       if(local.has(wav.toLowerCase()))need(false,'case',line)
       warn('absent',line+' · '+wav);continue
     }
     put(alias,folder+wav,i)
     valid.set(wav,true);aliases.add(alias)
   }
   for(const wav of wavs){
     const k=wav.slice(0,-4)
     if(!valid.has(wav)||useName&&!aliases.has(k)){
       need(str(k,160)&&k,'wavpath',wav)
       put(k,folder+wav,0);aliases.add(k)
     }
   }
 }
 async function load(list){
   need(list.length&&list.length<=40000,'folderSize')
   let bytes=0,seen=0
   const sources=new Map(),waves=new Map(),paths=new Set()
   let root=''
   for(const file of list){
     const rel=file.webkitRelativePath
     need(typeof rel==='string'&&rel.includes('/')&&!rel.includes('\\')&&!rel.split('/').some(k=>!k||k==='.'||k==='..'),'folder')
     const cut=rel.indexOf('/'),head=rel.slice(0,cut),n=rel.slice(cut+1)
     if(!root)root=head
     need(head===root&&n.length<=384&&str(n,384),'folder')
     const key=n.toLowerCase(),dir=n.slice(0,n.lastIndexOf('/')+1),leaf=n.slice(dir.length)
     if(!/^(?:character\.yaml|character\.txt|oto\.ini|prefix\.map|dsconfig\.yaml|enuconfig\.yaml)$/i.test(leaf)&&!key.endsWith('.wav')&&!/^prefix\/[^/]+\.map$/.test(key))continue
     need(!paths.has(key),'case',n);paths.add(key)
     if(key.endsWith('.wav')){
       if(!waves.has(dir))waves.set(dir,new Set())
       waves.get(dir).add(leaf);continue
     }
     if(/^(?:character\.ya?ml|character\.txt)$/i.test(leaf)&&dir)need(false,'nested',n)
     if(!dir&&['dsconfig.yaml','enuconfig.yaml'].includes(key))need(false,'classic')
     if(key==='character.txt'||key==='character.yaml'||key==='prefix.map'||leaf.toLowerCase()==='oto.ini'||/^prefix\/[^/]+\.map$/.test(key)){
       need(leaf.toLowerCase()===leaf||key.startsWith('prefix/'),'case',n)
       if(key.startsWith('prefix/')&&key.endsWith('.map'))need(n.startsWith('prefix/'),'case',n)
       if(key!=='character.txt'){
         need(file.size<=(key==='character.yaml'?262144:6*size),'large',n)
         bytes+=file.size
       }
       sources.set(n,file)
     }
   }
   need(sources.has('character.txt')&&[...sources.keys()].some(n=>/(^|\/)oto\.ini$/.test(n)),'folder')
   need(sources.size<=512&&bytes<=24*size,'large')
   const read=async n=>{
     let b
     try{b=new Uint8Array(await sources.get(n).arrayBuffer())}catch{need(false,'read',n)}
     need(b.length===sources.get(n).size,'read',n)
     return b
   }
   const yaml=sources.has('character.yaml')?decode(await read('character.yaml'),'utf-8','character.yaml',true):''
   const doc=R.parse(yaml)
   const enc=encoding(doc.other.text_file_encoding)
   let rows=doc.entries,origin=rows.length?'character.yaml':'none'
   const store=new Map(),warnings=[],counts={bad:0,duplicates:0,lines:0,auto:0,files:0}
   function warn(k,where){
     counts.bad++
     if(warnings.length<500)warnings.push({k,where})
   }
   function put(word,path,line){
     need(++counts.lines<=100000,'large')
     if(!line)counts.auto++
     if(store.has(word)){
       const prev=store.get(word)
       if(prev.n===1)counts.duplicates++
       prev.n++
       if(!prev.another)prev.another=path
     }else store.set(word,{path,line,n:1})
   }
   const files=[...sources.keys()].sort(),maps=files.filter(n=>n==='prefix.map'||/^prefix\/[^/]+\.map$/i.test(n))
   if(!rows.length){
     rows=[]
     for(const n of maps){
       const c=n==='prefix.map'?'':n.slice(7,-4)
       rows.push(...fromMap(text(await read(n),enc,n,false),c))
     }
     if(rows.length)origin='prefix.map'
   }
   const model=R.build(rows)
   for(const n of files)if(/(^|\/)oto\.ini$/.test(n)){
     const data=text(await read(n),enc,n,true)
     need(!data.includes('\x00'),'decode',n)
     oto(data,n,waves.get(n.slice(0,-7))??new Set(),doc.other.use_filename_as_alias===true,put,warn)
     counts.files++;seen+=data.length
   }
   need(store.size,'empty')
   return {root,store,doc,origin,model,warnings,counts,maps:maps.length,demo:false}
 }
 return {load,encoding,fromMap,oto}
})()
