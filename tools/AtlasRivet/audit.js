'use strict'
// Compare sprite routes semantically by path and ordinal. File/curve order is immaterial.
function audit(m,files){
 assert(state(m).ready,'Accept all pairs first.')
 assert(files.length===m.clips.length&&files.reduce((n,f)=>n+f.body.length,0)<=12*MiB,'Select every output .anim. Total limit 12 MiB.')
 const by=new Map(files.map(f=>[f.name,f.body]))
 const cols=['clip','path','key','observed line','field','expected','observed'],rows=[cols]
 let checked=0,good=0
 for(const c of m.clips){
  const fail=(field,want,found,path='',i='',line='')=>rows.push([c.name,path,i,line,field,want,found])
  const size=rows.length
  if(!by.has(c.name)){fail('missing file',c.name,'');continue}
  let other
  try{other=clip(by.get(c.name),c.name)}catch(e){fail('parse','valid supported .anim',e.message);continue}
  if(c.stop!==other.stop)fail('m_StopTime',c.stop,other.stop)
  if(c.fps!==other.fps)fail('m_SampleRate',c.fps,other.fps)
  const lanes=new Map(other.curves.map(l=>[l.path,l]))
  for(const lane of c.curves){
   const {series,path}=lane,target=lanes.get(path)
   if(!target){fail('missing path',path,'',path);continue}
   lanes.delete(path)
   if(series.length!==target.series.length)fail('key count',series.length,target.series.length,path)
   for(let i=0;i<Math.min(series.length,target.series.length);i++){
    const a=series[i],b=target.series[i],exp=a.r?a.r.pick.b.g+'/'+a.r.pick.b.id:a.key
    if(a.t!==b.t)fail('time',a.t,b.t,path,i+1,b.line+1)
    if(exp!==b.key)fail('reference',exp,b.key,path,i+1,b.line+1)
    checked++
   }
  }
  for(const path of lanes.keys())fail('extra path','',path,path)
  if(rows.length===size)good++
 }
 const errors=rows.slice(1)
 if(!errors.length)rows.push(['All files','','','','sprite keys checked',checked,checked])
 return {good,checked,errors,csv:csvSheet(rows)}
}
