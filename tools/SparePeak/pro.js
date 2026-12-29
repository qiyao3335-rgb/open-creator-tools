$('open').onclick=async()=>{
 stop()
 if(!await requestReset())return
 $('problem').hidden=true
 $('mainFile').value='';$('secondFile').value=''
 $('again').hidden=practice
 set('prior',$('names').textContent)
 $('hot').value=practice?'0':String(m.hot)
 $('floor').value=practice?'0':String(m.floor)
 $('held').value=practice?'3':String(m.run)
 $('importer').showModal()
}
$('cancel').onclick=()=>$('importer').close()
async function readFiles(again){
 const files=again?m.files.map(f=>f.file):[...$('mainFile').files,...$('secondFile').files]
 if(!again&&!$('mainFile').files.length){set('problem',w('pair'));$('problem').hidden=false;return}
 const ok=await load(files,{hot:+$('hot').value,floor:+$('floor').value,run:+$('held').value},false)
 if(ok)$('importer').close()
 else{set('problem',$('message').textContent);$('problem').hidden=false;toast('')}
}
$('submit').onclick=()=>readFiles(false)
$('rescan').onclick=()=>readFiles(true)
for(const k of ['mainFile','secondFile'])$(k).onchange=()=>{$('again').hidden=practice||!!($('mainFile').files.length+$('secondFile').files.length)}
$('recall').onclick=()=>{stop();$('plan').value='';$('plan').click()}
$('plan').onchange=async()=>{
 const f=$('plan').files[0]
 if(!f||practice||!await requestReset())return
 startTask('reading')
 try{
  AudioIO.check(f.size<=2097152,'session')
  const r=JSON.parse(await f.text())
  progress(1);Delivery.restore(m,r,false)
  dirty=false;$('format').value=enabled()?'pcm24':'log'
  await focusWindow(pick)
  toast(L('Decisions restored. Scan measurements were kept.','採用設定を復元しました。検出値はそのままです。'))
 }catch(err){toast(w(err.id||'session'))}finally{done()}
}
