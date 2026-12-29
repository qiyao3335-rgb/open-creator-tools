async function pick(id,pattern,limit,err,optional=false){
 const f=$(id).files[0]
 if(!f&&optional)return null
 need(f&&pattern.test(f.name)&&f.size>0&&f.size<=limit,err)
 return new Uint8Array(await f.arrayBuffer())
}
$('open').onclick=()=>{halt();put('fileError','');$('picker').showModal()}
$('cancel').onclick=()=>$('picker').close()
$('clear').onclick=()=>{for(const id of ['ase','wav','sheet','session'])$(id).value='';put('fileError','')}
$('load').onclick=()=>run(async()=>{
 put('fileError','')
 const data=await Promise.all([pick('ase',/\.(ase|aseprite)$/i,48*M,'sprite'),pick('wav',/\.wav$/i,64*M,'wavsize'),pick('sheet',/\.png$/i,32*M,'grid',true),pick('session',/\.json$/i,65536,'settings',true)])
 await load(data,false)
 $('picker').close()
},true)
