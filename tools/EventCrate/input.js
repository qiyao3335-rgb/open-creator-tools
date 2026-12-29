function bindFiles(){
 let serial=0
 for(const k of ['src','dst']){
  const file=$(k+'Files')
  $(k+'Button').onclick=()=>file.click()
  file.onchange=async()=>{
   const files=[...file.files];file.value=''
   if(!files.length)return
   const n=++serial
   if(mode!=='own'){src=null;dst=null;mode='own';language()}
   if(k==='src')src=null;else dst=null
   select.clear();p=null;page=0;first=0;$('query').value=''
   error=null;importing=true;draw()
   try{
    need(files.length>=2&&files.every(x=>x.size<=MAX_TEXT),'both')
    const maps=files.filter(x=>/^Map(?!000)\d{3}\.json$/.test(x.name)).sort((a,b)=>a.name.localeCompare(b.name))
    need(files.length===maps.length+2&&new Set(files.map(f=>f.name)).size===files.length,'both')
    need(maps.length<=50&&maps.reduce((n,f)=>n+f.size,0)<=16*1024*1024,'mapLimit')
    const read=async f=>{
     need(f,'both')
     const buf=await f.arrayBuffer()
     need(buf.byteLength===f.size,'io')
     return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf)
    }
    const pair=project(...await Promise.all(['System.json','CommonEvents.json'].map(name=>read(files.find(f=>f.name===name)))))
    for(const f of maps){
     const id=Number(f.name.slice(3,6))
     try{addMap(pair,id,await read(f))}
     catch(err){if(err.code&&typeof err.code==='string')fail(err.code,fmt('M',id));fail('mapFile',fmt('M',id))}
    }
    pair.pageNames=indexMapPages(pair)
    if(n!==serial||mode!=='own')return
    if(k==='src')src=pair;else dst=pair
   }catch(e){if(n===serial)error=e}
   finally{
    if(n===serial&&mode==='own'){
     importing=false
     if(!error&&src&&dst)recalculate()
     else draw()
    }
   }
  }
 }
}
