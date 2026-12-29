$('open').onclick=()=>{pause();say('invalid','');$('files').showModal()}
$('clear').onclick=()=>{for(const input of $('files').querySelectorAll('input'))input.value='';say('invalid','')}
$('compare').onclick=()=>{
 const get=id=>$(id).files[0]
 const bytes=async f=>new Uint8Array(await f.arrayBuffer())
 try{
  const clips=Array.from($('clips').files)
  const source=id=>{
   const png=get(id+'p'),meta=get(id+'m')
   assert(png&&meta&&/\.png$/i.test(png.name)&&meta.name.toLowerCase()===png.name.toLowerCase()+'.meta',T('Match each PNG with its own filename.png.meta.','各 PNG と同名の .png.meta が必要です。'))
   assert(png.size<=64*MiB&&meta.size<=4*MiB,T('Per sheet: PNG up to 64 MiB, .meta up to 4 MiB.','PNG 64 MiB、.meta 4 MiB まで。'))
   return async()=>({name:png.name,png:await bytes(png),meta:await bytes(meta)})
  }
  const a=source('a'),b=source('b'),p=get('plan')
  assert(clips.length>=1&&clips.length<=48&&clips.every(c=>c.size<=3*MiB)&&clips.reduce((n,c)=>n+c.size,0)<=12*MiB,T('Use 1–48 clips up to 3 MiB each and 12 MiB total.','クリップは 1〜48 個、各 3 MiB、計 12 MiB まで。'))
  if(p)assert(p.size<=MiB&&/\.json$/i.test(p.name),'Use a Pairs.json up to 1 MiB.')
  $('files').close()
  load(async()=>({a:await a(),b:await b(),clips:await Promise.all(clips.map(async f=>({name:f.name,body:await bytes(f)}))),plan:p?await bytes(p):null,demo:false}))
 }catch(e){say('invalid',message(e))}
}
let proof
$('audit').onclick=()=>{
 pause();proof=null
 $('checkFiles').value='';$('getAudit').disabled=true;say('results','')
 $('check').showModal()
}
$('checkFiles').onchange=async e=>{
 const files=Array.from(e.target.files)
 proof=null;$('getAudit').disabled=true
 if(!files.length)return
 const prev=m
 const token=Symbol();$('check').token=token
 try{
  assert(files.length===m.clips.length,T('Select every output file once.','出力の .anim をすべて選択してください。'))
  assert(files.every(f=>f.size<=3*MiB)&&files.reduce((n,f)=>n+f.size,0)<=12*MiB,'Maximum 3 MiB each / 12 MiB total.')
  const input=await Promise.all(files.map(async f=>({name:f.name,body:new Uint8Array(await f.arrayBuffer())})))
  if(m!==prev||$('check').token!==token||!$('check').open)return
  proof=audit(m,input);$('getAudit').disabled=false
  const {good,checked,errors}=proof
  $('results').className=errors.length?'amber':'mint'
  const msg=good+' / '+files.length+T(' clips match  ·  ',' 一致  ·  ')+checked+T(' keys compared',' キー照合')+'   ·   '+errors.length+T(' issues',' 件の問題')
  say('results',msg+(errors.length?'\n'+errors.slice(0,3).map(x=>x[0]+' / '+x[4]+(x[3]?' · L'+x[3]:'')).join('\n'):''))
 }catch(e){$('results').className='amber';say('results',message(e))}
}
$('getAudit').onclick=()=>{
 if(!proof)return
 const a=document.createElement('a')
 a.download='AtlasRivet-Verification.csv';a.href=URL.createObjectURL(new Blob([proof.csv],{type:'text/csv'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('check').onclose=()=>{$('check').token=null;proof=null}
