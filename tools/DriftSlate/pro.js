function clearFiles(){
 for(const id of ['a','b','extra'])$(id).value=''
 $('confirm').checked=false;$('ca').value=$('cb').value='0';$('hint').value='0';put('problem','')
}
$('open').onclick=()=>{stop();put('problem','');$('importer').showModal()}
$('clear').onclick=clearFiles
$('cancel').onclick=()=>$('importer').close()
for(const k of ['extra','b'])$(k).onchange=()=>$('confirm').checked=false
async function readFiles(tick){
 put('problem','')
 const a=$('a').files[0],b=$('b').files[0],extras=[...$('extra').files]
 check(a&&b,'missing');check(!extras.length||$('confirm').checked,'agree')
 check(extras.length<=3,'many')
 const hint=$('hint').valueAsNumber
 check(Number.isFinite(hint)&&Math.abs(hint)<=3600,'hint')
 await install([a,b,...extras],[+$('ca').value,+$('cb').value],hint,null,tick)
 $('importer').close()
}
$('scan').onclick=()=>run(readFiles,false,true)
