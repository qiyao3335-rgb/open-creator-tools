const entry=node('button',t('open'));entry.id='open';entry.dataset.t='open';$('entry').append(entry)
let pending={}
const senders=['rpp','oldSet','oldFolder','newSet','newFolder','plan']
function importFields(){
 put('projectName',pending.file?.name||'—')
 for(const id of ['old','new'])put(id+'Info',pending[id]?pending[id].length+' WAV':'—')
 put('planName',pending.plan?.name||'—')
 $('start').disabled=!(pending.file&&pending.old&&pending.new)
}
for(const id of senders){
 const label=document.querySelector('label[for="'+id+'"]')
 label.tabIndex=0;label.setAttribute('role','button')
 label.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(id).click()}}
 $(id).onchange=()=>{
  const items=[...$(id).files];if(!items.length)return
  const field=id==='rpp'?'file':id==='plan'?'plan':id.startsWith('old')?'old':'new'
  put('formError','')
  try{pending[field]=field==='file'||field==='plan'?items[0]:indexBank(items)}
  catch(e){delete pending[field];put('formError',err(e))}
  $(id).value='';importFields()
 }
}
on('open',async()=>{
 if(!await proceed())return
 pending={};put('formError','');importFields();$('upload').showModal()
})
$('back').onclick=()=>{$('upload').close();pending={}}
$('upload').oncancel=()=>pending={}
$('start').onclick=()=>task(async()=>{
 const {file,old,new:next,plan:saved}=pending
 if(!file||!old||!next)return
 const box=$('upload')
 box.close()
 try{
  const doc=await openProject(file)
  let fresh=model(doc,old,next,saved?rule0():draft())
  if(saved)fresh=await restorePlan(fresh,saved)
  fresh.name=file.name
  await scan(fresh,notify);adopt(fresh);pending={}
 }catch(e){put('formError',err(e));box.showModal()}
})
