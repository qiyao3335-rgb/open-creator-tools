let receiver=null
function chooseFile(key,proof){
 if(busy||practice)return
 receiver={key,proof};$('upload').value='';$('upload').click()
}
function attachFiles(){
 $('newSet').onclick=()=>start(false)
 $('addProof').onclick=()=>chooseFile(current,true)
 $('removeProof').onclick=()=>{delete proofs[current];view='art';refresh()}
 $('upload').onchange=async()=>{
  const file=$('upload').files[0]
  if(!file||!receiver||busy||practice)return
  const {key,proof}=receiver;receiver=null
  busy=true;error='';refresh()
  try{
   Pixels.need(file.size<=4194304,'file')
   const im=BF.valid(await Pixels.decode(new Uint8Array(await file.arrayBuffer())),proof)
   if(proof){
    Pixels.need(!!inputs[key],'normal')
    proofs[key]=im
   }else if(key==='normal'){
    if(inputs.normal&&!confirm(t('confirm')))return
    inputs={normal:im};proofs={};defaults();resetFit()
   }else{
    Pixels.need(inputs.normal&&im.w===inputs.normal.w&&im.h===inputs.normal.h,'family')
    inputs[key]=im
   }
   current=key;view='art'
   if(key==='normal'||proof){$('width').value=im.w;$('height').value=im.h}
  }catch(e){error=problem(e)}
  finally{busy=false;refresh(true,true)}
 }
}
