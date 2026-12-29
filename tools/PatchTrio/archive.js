'use strict';
const Intake=(()=>{
 const M=1048576,MAX_FILE=160*M,MAX_META=2*M;
 const fail=(code,detail='')=>{throw Object.assign(new Error(code),{code,detail:String(detail).slice(0,200)})};
 const check=(ok,code,detail)=>{if(!ok)fail(code,detail)};
 const utf8=new TextDecoder('utf-8',{fatal:true});
 const decode=a=>{try{return utf8.decode(a)}catch{return null}};
 const canon=path=>path.normalize('NFC').toLowerCase();
 const ext=path=>path.slice(path.lastIndexOf('.')+1).toLowerCase();
 function pathOK(s){
  return typeof s==='string'&&s.length<=470&&s.startsWith('Assets/')&&!/[\\:*?"<>|\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)
   &&s.split('/').every(n=>n&&n.length<=213&&n.trim()===n&&!n.endsWith('.')&&!/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\s*\.|$)/i.test(n))
 }
 async function digest(data){
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
 }
 function metaID(bytes){
  const s=decode(bytes);if(!s)return null;
  const found=[...s.matchAll(/^guid:[ \t]*([0-9a-f]{32})[ \t]*\r?$/gmi)];
  if(found.length!==1||/^0{32}$/.test(found[0][1]))return null;
  return {id:found[0][1].toLowerCase(),folder:/^folderAsset:[ \t]*yes[ \t]*\r?$/mi.test(s)}
 }
 const field=(buf,i,n)=>String.fromCharCode(...buf.subarray(i,i+n)).replace(/\0.*$/s,'');
 function octal(buf,i,n){
  const raw=field(buf,i,n).trim();check(/^[0-7]{1,11}$/.test(raw),'tar');return parseInt(raw,8)
 }
 function block(head){
  const target=octal(head,148,8);
  let sum=0;for(let i=0;i<512;i++)sum+=i>=148&&i<156?32:head[i];check(target===sum,'tarSum');
  const size=octal(head,124,12),type=head[156],prefix=field(head,345,155);
  let name=(prefix?prefix+'/':'')+field(head,0,100);name=name.replace(/^\.\//,'');
  check(size<=MAX_FILE,'entrySize');
  if(type===53){check(size===0&&/^([\da-f]{32}\/?|\.)?$/i.test(name),'tarType');return {size,skip:true}}
  check(type===0||type===48,'tarType');
  const match=/^([0-9a-f]{32})\/(asset|asset\.meta|pathname|preview\.png)$/i.exec(name);
  check(match,'tarMember',name);
  const id=match[1].toLowerCase(),key=match[2].toLowerCase();
  if(key==='asset.meta')check(size<=MAX_META,'metaSize',id);
  if(key==='pathname')check(size>0&&size<=4096,'path',id);
  return {size,id,key,skip:key==='preview.png'}
 }
 function reader(stream){
  const handle=stream.getReader();let data=new Uint8Array(),at=0,total=0;
  async function read(n,drop=false,optional=false){
   let out=null,k=0;
   while(k<n){
    if(at===data.length){
     const next=await handle.read();
     if(next.done){if(!k&&optional)return null;fail('short')}
     data=next.value;at=0;total+=data.byteLength;check(total<=1536*M,'expanded')
    }
    const count=Math.min(n-k,data.length-at);
    if(!drop){
     if(!k&&count===n){const part=data.subarray(at,at+count);at+=count;return part}
     if(!out)out=new Uint8Array(n);
     out.set(data.subarray(at,at+count),k)
    }
    k+=count;at+=count
   }
   return out||new Uint8Array()
  }
  return {read,cancel:()=>handle.cancel().catch(()=>{}),get total(){return total}}
 }
 const asText=(b,budget)=>{
  if(b.length>96*1024||b.length>budget.left||b.includes(0))return null;
  const s=decode(b);if(s===null)return null;budget.left-=b.length;return s
 };
 async function stamp(b,budget){
  return {bytes:b.length,hash:await digest(b),text:asText(b,budget)}
 }
 async function packageFile(file,progress=()=>{},cancel=()=>false){
  check(file?.name?.toLowerCase().endsWith('.unitypackage')&&file.size>18&&file.size<=512*M,'format');
  const magic=new Uint8Array(await file.slice(0,2).arrayBuffer());check(magic[0]===31&&magic[1]===139,'format');
  const r=reader(file.stream().pipeThrough(new DecompressionStream('gzip')));
  const groups=new Map(),budget={left:18*M},records=[],paths=new Map();
  let ends=0,blocks=0,folders=0;
  try{
   for(;;){
    check(!cancel(),'cancelled');const head=await r.read(512,false,true);if(!head)break;
    if(!head.some(x=>x)){ends++;continue}
    check(!ends,'tail');check(++blocks<=80000,'tooMany');
    const m=block(head);
    const bytes=await r.read(m.size,m.skip);
    if(m.size%512)await r.read(512-m.size%512,true);
    if(m.skip)continue;
    let g=groups.get(m.id);
    if(!g){check(groups.size<12000,'tooMany');g={id:m.id};groups.set(m.id,g)}
    check(!(m.key in g),'duplicateEntry',m.id);
    if(m.key==='pathname'){
     const path=decode(bytes)?.replace(/[\r\n\0]+$/g,'');
     check(pathOK(path)&&!path.toLowerCase().endsWith('.meta'),'path',m.id);
     const k=canon(path);check(!paths.has(k),'duplicatePath',path);paths.set(k,m.id);g.pathname=path
    }else if(m.key==='asset.meta'){
     const meta=metaID(bytes);check(meta&&meta.id===m.id,'metaMismatch',m.id);
     g.folder=meta.folder;g[m.key]=await stamp(bytes,budget)
    }else{g.asset=await stamp(bytes,budget)}
    if(blocks%32===0)progress(groups.size,r.total)
   }
   check(ends>=2,'short');
   for(const g of groups.values()){
    check(g.pathname&&g['asset.meta'],'incomplete',g.id);
    if(!g.asset){check(g.folder,'incomplete',g.pathname);folders++;continue}
    check(!g.folder,'incomplete',g.pathname);
    records.push({id:g.id,path:g.pathname,body:g.asset,meta:g['asset.meta']})
   }
   check(records.length,'empty');progress(groups.size,r.total);
   return {name:file.name,records,folders,bytes:r.total}
  }catch(e){
   if(typeof e.code==='string'&&typeof e.detail==='string')throw e;
   fail('gzip')
  }finally{await r.cancel()}
 }
 const yamlKinds=new Set('prefab unity asset mat anim controller overridecontroller mask playable terrainlayer spriteatlas guiskin rendertexture preset'.split(' '));
 const backupKinds=new Set('mat prefab unity anim controller overridecontroller mask asset playable terrainlayer spriteatlas guiskin rendertexture preset fbx obj blend png jpg jpeg tga psd tif tiff exr hdr bmp wav ogg aiff mp3 cubemap phys icns'.split(' '));
 const add=(map,id,v)=>{if(!map.has(id))map.set(id,[]);map.get(id).push(v)};
 const bytesOf=async f=>{try{return new Uint8Array(await f.arrayBuffer())}catch{fail('changed',f.name)}};
 function projectEntries(files){
  const list=Array.from(files);check(list.length&&list.length<=120000,'projectSize');
  const paths=new Map();
  for(const file of list){
   const path=file.webkitRelativePath||file.rel||'';
   check(pathOK(path),'folder',path);const key=canon(path);
   check(!paths.has(key),'duplicatePath',path);
   paths.set(key,{path,file})
  }
  return new Map([...paths].sort(([a],[b])=>a<b?-1:a>b?1:0))
 }
 function linkIDs(bytes){
  const s=decode(bytes);if(!s||s.includes('\0')||!/(?:^%YAML|^--- !u!)/m.test(s))return null;
  const ids=new Set();
  for(const m of s.matchAll(/\bguid:[ \t]*([0-9a-f]{32})\b/gi)){
   if(!/^0{32}$/.test(m[1]))ids.add(m[1].toLowerCase());
   if(ids.size>8000)return null
  }
  return ids
 }
 async function local(files,inventories,scan=true,progress=()=>{},cancel=()=>false){
  const paths=projectEntries(files),byPath=new Map(),byId=new Map(),links=new Map(),relevant=new Set(),wanted=new Set(),warnings=[];
  const stats={files:paths.size,meta:0,badMeta:0,scanned:0,omitted:0,checked:0,links:0,scan};
  const budget={left:18*M};
  for(const pack of inventories)if(pack)for(const v of pack.records){relevant.add(canon(v.path));wanted.add(v.id)}
  let sum=0;
  for(const [key,{path,file}] of paths){
   if(!key.endsWith('.meta'))continue;
   check(!cancel(),'cancelled');stats.meta++;sum+=file.size;
   check(file.size<=MAX_META&&sum<=256*M,'metaSize',path);
   const b=await bytesOf(file),head=metaID(b),name=path.slice(0,-5);
   const asset=paths.get(key.slice(0,-5));
   const v={id:head?.id||null,path:asset?.path||name,bodyFile:asset?.file||null,metaFile:file,metaPath:path,folder:!!head?.folder,body:null,meta:null};
   if(!head){stats.badMeta++;if(warnings.length<200)warnings.push(path)}
   byPath.set(key.slice(0,-5),v);if(v.id)add(byId,v.id,v);
   if(relevant.has(key.slice(0,-5))||wanted.has(v.id))v.meta=await stamp(b,budget);
   if(stats.meta%100===0)progress('meta',stats.meta)
  }
  check(stats.meta>0,'noMeta');
  for(const [key,{path,file}] of paths)if(!key.endsWith('.meta')&&!byPath.has(key)){
   byPath.set(key,{path,id:null,bodyFile:file,metaFile:null,body:null,meta:null,folder:false})
  }
  let read=0,linkBytes=0,iter=0;
  for(const [key,v] of byPath){
   if(!v.bodyFile)continue;
   check(!cancel(),'cancelled');iter++;
   const important=relevant.has(key)||wanted.has(v.id);
   let collect=scan&&yamlKinds.has(ext(v.path));
   if(collect&&(v.bodyFile.size>8*M||linkBytes+v.bodyFile.size>192*M)){stats.omitted++;collect=false}
   if(!important&&!collect)continue;
   if(important){
    read+=v.bodyFile.size;
    check(v.bodyFile.size<=MAX_FILE&&read<=1536*M,'projectLimit',v.path)
   }
   const bytes=await bytesOf(v.bodyFile);
   if(important){v.body=await stamp(bytes,budget);stats.checked++}
   if(collect){
    linkBytes+=bytes.length;const refs=linkIDs(bytes);
    if(!refs||stats.links+refs.size>240000)stats.omitted++;
    else{stats.scanned++;stats.links+=refs.size;for(const guid of refs)if(guid!==v.id)add(links,guid,{id:v.id,path:v.path})}
   }
   if(iter%10===0)progress('project',stats.checked+stats.scanned)
  }
  return {byId,byPath,stats,warnings,links}
 }
 return {M,check,fail,decode,digest,metaID,canon,ext,pathOK,packageFile,local,stamp,bytesOf,backupKinds,linkIDs}
})();

