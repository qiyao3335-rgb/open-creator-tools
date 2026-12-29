function attach(){
 $('checkpoint').onclick=()=>{
  if(demo)return
  const json=JSON.stringify({schema:data.schema,input:data.signature,pins,done:[...done],fix:[...fix]})
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}))
  a.href=url;a.download='SlotSurvey-Progress.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
 }
 $('resume').onclick=()=>{$('reviewFile').value='';$('reviewFile').click()}
 $('reviewFile').onchange=async()=>{
  const target=data,f=$('reviewFile').files[0]
  $('reviewFile').value=''
  if(demo||!f)return
  $('response').textContent=''
  const need=Engine.need
  try{
   need(f.size<5*1024**2)
   const v=JSON.parse(await f.text())
   const legacy=v.schema==='SlotSurvey/1'
   need(target===data&&(legacy?v.input===data.legacy:v.schema===data.schema&&v.input===data.signature))
   need(Number.isInteger(v.pins)&&v.pins>=0&&v.pins<(1<<data.names.length))
   need(Array.isArray(v.done)&&Array.isArray(v.fix))
   const all=[...v.done,...v.fix]
   need(all.length<=240016&&new Set(all).size===all.length)
   for(const k of all){
    need(typeof k==='string'&&/^(0|[1-9]\d{0,4})-(0|[1-9]\d?)$/.test(k))
    const [i,j]=k.split('-').map(Number)
    need((!legacy||i<data.baseCount)&&j<data.names.length&&data.rows[i]?.mask&(1<<j))
   }
   if((pins||done.size||fix.size)&&!confirm(t('recheck')))return
   pins=v.pins;done=new Set(v.done);fix=new Set(v.fix)
   $('slot').value='all';$('filter').value='all';selected=0
   $('response').textContent=t(legacy&&data.schema!==v.schema?'legacyOK':'restored');$('list').scrollTop=0;recompute()
  }catch{if(target===data)$('response').textContent=t('mismatch')}
 }
 const dlg=$('inputs'),fields=['before','after','saves']
 let busy=false,stage=''
 function lock(v){
  busy=v
  for(const id of [...fields,'run','cancel'])$(id).disabled=v
 }
 function updateLabels(){
  for(const key of fields){
   const list=$(key).files
   const node=$(key).parentElement.querySelector('output')
   node.textContent=list.length?(key==='saves'?list[0].name+(list.length>1?' + '+(list.length-1):''):list[0].webkitRelativePath.split('/')[0]+'  ·  '+list.length):t('still')
  }
 }
 $('open').onclick=()=>{$('fail').textContent='';updateLabels();dlg.showModal()}
 dlg.oncancel=e=>{if(busy)e.preventDefault()}
 $('cancel').onclick=()=>dlg.close()
 for(const id of fields)$(id).onchange=()=>{
  $('fail').textContent=''
  updateLabels()
  $('staging').textContent=fields.map((k,i)=>'ABC'[i]+' · '+$(k).files.length).join('  /  ')
 }
 $('run').onclick=async()=>{
  if(busy)return
  lock(true)
  try{
   const result=await Reader.run(...fields.map(id=>$(id).files),s=>{stage=s;$('fail').textContent=s+' …'})
   if((pins||done.size||fix.size)&&!confirm(t('replaceLog'))){$('fail').textContent=t('retained');return}
   load(result,false);dlg.close()
  }catch(e){
   $('fail').textContent=stage+' · '+t(Object.hasOwn(words,'E'+e.message)?'E'+e.message:'Eread')
  }finally{lock(false);stage=''}
 }
}
