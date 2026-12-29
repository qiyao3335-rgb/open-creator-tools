'use strict';
const Compare=(()=>{
 const {canon,check,backupKinds,ext}=Intake;
 const weight={collision:0,both:1,local:2,unknown:3,removed:4,missing:5,move:6,vendor:7,added:8,equal:9};
 const same=(a,b)=>!!(a&&b&&a.hash===b.hash);
 const bytesEqual=(a,b)=>!!(a&&b&&same(a.body,b.body)&&same(a.meta,b.meta));
 const categorise=(base,local,update)=>{
  if(!update)return 'removed';
  if(!local)return 'missing';
  if(same(local,update))return 'equal';
  if(!base)return 'unknown';
  if(same(base,local))return 'vendor';
  if(same(base,update))return 'local';
  return 'both'
 };
 function eligibility(v){
  if(!v?.id||v.folder||!v.bodyFile||!v.metaFile||!v.body||!v.meta||v.metaPath!==v.path+'.meta')return 'incompletePair';
  if(!backupKinds.has(ext(v.path)))return 'unsupportedPair';
  return ''
 }
 // Count distinct targets, not the number of occurrences of a GUID in a file.
 function audit(p,left,right){
  if(!p?.stats?.scan)return null;
  const counts={unique:p.links.size,matched:0,folder:0,unmatched:0,orphan:0,ambiguous:0,check:0,sources:0};
  const issues=[],affected=new Set();
  for(const [id,refs] of p.links){
   const owners=p.byId.get(id)||[],v=owners[0];
   const reason=!v?'unmatched':owners.length>1?'ambiguous':v.folder&&!v.bodyFile?'folder':!v.bodyFile||v.folder?'orphan':'matched';
   counts[reason]++;
   if(reason==='folder'||reason==='matched')continue;
   const where=left.has(id)?right.has(id)?'inBoth':'inPrevious':right.has(id)?'inIncoming':'inNeither';
   for(const r of refs)affected.add(r.path);
   issues.push({id,reason,where,owners:owners.length,direct:refs.length,example:refs[0].path})
  }
  counts.check=issues.length;counts.sources=affected.size;
  const priority={inPrevious:0,inBoth:1,inIncoming:2,inNeither:3};
  issues.sort((a,b)=>priority[a.where]-priority[b.where]||b.direct-a.direct||(a.id<b.id?-1:1));
  return {counts,issues}
 }
 function compare(old,update,project){
  check(update?.records?.length&&(old||project),'required');
  const indexed=pack=>new Map((pack?.records||[]).map(x=>[x.id,x]));
  const left=indexed(old),right=indexed(update);
  const paths=new Map();
  for(const v of [...left.values(),...right.values()]){
   const key=canon(v.path);
   if(!paths.has(key))paths.set(key,new Set());
   paths.get(key).add(v.id)
  }
  const rows=[],eligible=new Map();
  for(const id of new Set([...left.keys(),...right.keys()])){
   const a=left.get(id)||null,b=right.get(id)||null;
   const matches=project?.byId.get(id)||[];
   const conflicts=new Set(),occupants=new Set(matches);
   if(matches.length>1)conflicts.add('duplicateGuid');
   for(const entry of [a,b])if(entry){
    const k=canon(entry.path),occupant=project?.byPath.get(k);
    if(paths.get(k).size>1)conflicts.add('newId');
    if(occupant){
     occupants.add(occupant);
     if(!occupant.id)conflicts.add('noId');
     else if(occupant.id!==id)conflicts.add('occupied')
    }
   }
   for(const v of occupants){
    if(!v.body||!v.meta||v.folder)conflicts.add('brokenPair');
    else if(v.metaPath!==v.path+'.meta')conflicts.add('casePair')
   }
   const l=matches.length===1?matches[0]:null;
   const moved=new Set([a,l,b].filter(Boolean).map(x=>x.path)).size>1;
   const dataChange=(x,y)=>!!(x&&y&&x.body&&y.body&&!same(x.body,y.body));
   const metaChange=(x,y)=>!!(x&&y&&x.meta&&y.meta&&!same(x.meta,y.meta));
   const localChanged=dataChange(a,l)||metaChange(a,l);
   const vendorChanged=dataChange(a,b)||metaChange(a,b);
   const metaDiff=metaChange(a,l)||metaChange(l,b)||metaChange(a,b);
   const bodyDiff=dataChange(a,l)||dataChange(l,b)||dataChange(a,b);
   let kind;
   if(conflicts.size)kind='collision';
   else if(!b)kind='removed';
   else if(!project)kind=!a?'added':vendorChanged?'vendor':moved?'move':'equal';
   else if(!l)kind=!a?'added':'missing';
   else if(bytesEqual(l,b))kind=moved?'move':'equal';
   else if(!a)kind='unknown';
   else if(localChanged&&vendorChanged)kind='both';
   else if(localChanged)kind='local';
   else kind='vendor';
   const change=type=>!project?
     (!a?'added':!b?'removed':same(a[type],b[type])?'equal':'vendor'):
     (!b?'removed':!a&&!l?'added':categorise(a?.[type],l?.[type],b[type]));
   const localFiles=Array.from(occupants).sort((x,y)=>x.path.localeCompare(y.path));
   for(const v of localFiles)if(!eligibility(v))eligible.set(v.path,v);
   const refs=project?.links.get(id)||[];
   const row={id,a,b,l,kind,conflicts:[...conflicts],moved,bodyDiff,metaDiff,localChanged,vendorChanged,localFiles,
    bodyMode:change('body'),metaMode:change('meta'),direct:refs.length,path:(b||a).path};
   row.hold=kind==='both'||kind==='collision'||kind==='local'||kind==='unknown'||!!(refs.length&&!l)||(kind==='removed'||moved)&&(!project||!!l);
   rows.push(row)
  }
  rows.sort((x,y)=>weight[x.kind]-weight[y.kind]||x.path.localeCompare(y.path,'en')||x.id.localeCompare(y.id));
  return {old,update,project,rows,eligible,audit:audit(project,left,right),mode:!project?'releases':!old?'pair':'trio'}
 }
 function chains(result,id,cap=12){
  const graph=result.project?.links;if(!graph)return {paths:[],more:false};
  const q=[{id,trail:[]}],seen=new Set([id]),paths=[],files=new Set();
  for(let head=0;head<q.length;head++){
   const curr=q[head];
   if(curr.trail.length>=3)continue;
   for(const v of graph.get(curr.id)||[]){
    if(files.has(v.path)||v.id===id)continue;
    if(paths.length>=cap)return {paths,more:true};
    const trail=[...curr.trail,v.path];paths.push(trail);files.add(v.path);
    // Keep each referring path, but do not infer a second hop through a duplicated identifier.
    if(v.id&&!seen.has(v.id)&&result.project.byId.get(v.id)?.length===1){seen.add(v.id);q.push({id:v.id,trail})}
   }
  }
  return {paths,more:false}
 }
 // Inspection aid for simple unique scalar keys, not a YAML interpreter.
 function uniqueFields(doc){
  const values=new Map();
  if(!doc||!doc.text)return values;
  for(const line of doc.text.split(/\r?\n/)){
   if(line.length>320)continue;
   const m=/^\s*(?:- )?([\p{L}\p{N}_.-]{1,65}):\s+(.{1,180})$/u.exec(line);
   if(!m||['guid','fileFormatVersion'].includes(m[1]))continue;
   values.set(m[1],values.has(m[1])?null:m[2].trim())
  }
  return values
 }
 function peek(r,component='body'){
  const entries=[r.a,r.l,r.b].map(v=>v?.[component]||null);
  if(r.conflicts.length||entries.some(v=>v&&v.text==null)||entries.filter(Boolean).length<2)return [];
  if(component==='body'&&!['mat','prefab','asset','anim','controller','overridecontroller','mask','unity','playable','preset'].includes(ext(r.path)))return [];
  const maps=entries.map(uniqueFields),values=[];
  for(const k of maps[entries.findIndex(Boolean)].keys()){
   const row=maps.map(m=>m.get(k)??null);
   if(row.some((x,i)=>entries[i]&&!x)||new Set(row.filter(Boolean)).size<2)continue;
   values.push({key:k,values:row});if(values.length===8)break
  }
  return values
 }
 const info=s=>{
  const counts={all:s.rows.length,review:0,custom:0,moved:0,settings:0,links:0};
  for(const r of s.rows){
   counts[r.kind]=(counts[r.kind]||0)+1;
   if(r.hold)counts.review++;if(r.localChanged)counts.custom++;
   if(r.moved)counts.moved++;if(r.metaDiff)counts.settings++;if(r.direct)counts.links++
  }
  return counts
 };
 const filters={all:()=>true,review:r=>r.hold,custom:r=>r.localChanged,moved:r=>r.moved,settings:r=>r.metaDiff,links:r=>r.direct>0};
 const filter=(r,k,term)=>((filters[k]?.(r))??(r.kind===k))&&(!term||[r.id,r.a?.path,r.b?.path,...r.localFiles.map(v=>v.path)].some(p=>p&&canon(p).includes(canon(term))));
 return {same,bytesEqual,eligibility,compare,chains,peek,info,filter,weight}
})();

