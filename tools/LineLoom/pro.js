'use strict'
$('open').onclick=()=>modal('open',[tr('openHelp'),...['folder','rpy'].map(k=>btn(tr(k),()=>{$('modal').close();$(k).value='';$(k).click()},''))])
for(const id of ['folder','rpy'])$(id).onchange=()=>{
 const list=[...$(id).files].filter(f=>/\.rpy$/i.test(f.name))
 if(!list.length)return warn(tr('empty'),true)
 loadAsync(async()=>{
  L.ok(list.length<=256&&list.reduce((s,f)=>s+f.size,0)<=12582912,'limits')
  const items=[]
  for(const f of list){
   const path=id==='folder'?f.webkitRelativePath.split('/').slice(1).join('/'):f.name
   items.push({path,bytes:new Uint8Array(await f.arrayBuffer())})
  }
  const next=L.parse(items)
  if(dirty&&!confirm(tr('revert')))return
  install(next,[],false)
 })
}

