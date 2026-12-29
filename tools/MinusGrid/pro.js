'use strict'
function proUI(){
 const ids=['ref','terms','versions'],d=$('files')
 let opening=false
 const issue=s=>{$('formError').hidden=!s;put('formError',s)}
 $('open').onclick=()=>{
  if(job||opening)return
  stop();issue('');for(const id of ids)$(id).value=''
  d.showModal()
 }
 $('replace').onclick=()=>{
  if(!report||example||job)return
  stop();$('reprint').value='';$('reprint').click()
 }
 $('reprint').onchange=async()=>{
  const f=$('reprint').files[0]
  if(!f||!report||example||job)return
  const step=lock('progress')
  try{
   const next=await AudioIO.open(session.base.file,session.stems.map(x=>x.file),session.prints.map((x,i)=>i===active?f:x.file))
   const audit=await Grid.compare(next,plan,report.thresholdDbfs,step)
   session=next;report=audit;seekPeak()
  }catch(e){if(e.id!=='cancel')error(msg(e))}
  finally{unlock()}
 }
 $('dismiss').onclick=()=>d.close()
 d.oncancel=e=>{if(opening)e.preventDefault()}
 $('load').onclick=async()=>{
  if(opening||job)return
  opening=true;issue('')
  for(const id of [...ids,'dismiss','load'])$(id).disabled=true
  try{
   const s=await AudioIO.open($('ref').files[0],[...$('terms').files],[...$('versions').files])
   install(s,s.prints.map(()=>s.stems.map(()=>0)),false);d.close()
  }catch(e){issue(msg(e))}
  finally{
   opening=false
   for(const id of [...ids,'dismiss','load'])$(id).disabled=false
  }
 }
}
