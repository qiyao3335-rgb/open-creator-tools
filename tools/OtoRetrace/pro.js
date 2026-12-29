function connect(){
  const fields=['ini','before','after','enc']
  function change(){
    clear()
    session='custom'
    translate()
    notice(t('stale'))
  }
  for(const id of fields)$(id).onchange=change
  $('run').onclick=async()=>{
    change()
    notice(t('working'))
    const key=rev
    const current=()=>{if(key!==rev)throw Error('superseded')}
    const progress=(i,n)=>notice(t('working')+'  '+i+' / '+n)
    try{
      const original=$('ini').files[0],before=[...$('before').files],after=[...$('after').files],codec=$('enc').value
      need(original&&/\.ini$/i.test(original.name)&&before.length&&after.length,'select')
      need(original.size<=2*M,'oto')
      need(before.length<=400&&after.length<=400&&before.concat(after).reduce((s,f)=>s+f.size,0)<=384*M,'limit')
      const ini=parseOto(new Uint8Array(await original.arrayBuffer()),codec)
      current()
      need(before.some(f=>ini.keys.has(f.name)),'emptyInput')
      let read=0
      async function load(files){
        const map=new Map(),names=new Set()
        for(const file of files){
          current()
          need(/\.wav$/i.test(file.name)&&!names.has(file.name),'dupe')
          names.add(file.name)
          if(ini.keys.has(file.name)){
            need(file.size<=12*M,'wav')
            map.set(file.name,new Uint8Array(await file.arrayBuffer()))
            current()
          }
          progress(++read,before.length+after.length)
        }
        return map
      }
      const old=await load(before),edited=await load(after)
      current()
      const m=await analyze(ini,old,edited,async(i,n)=>{
        current();progress(i,n)
        await new Promise(resolve=>setTimeout(resolve,0))
        current()
      })
      current()
      commit(m,'custom')
      $('import').open=false
    }catch(e){if(rev===key)error(e)}
  }
}
