async function readFiles(file,source){
 if(!file)return;
 const token=++epoch;busy=true;lastError='';
 if(example)$('desired').value='';
 if(example){
  ref=null;refName='';mode='map';input=null;srcName='';locks=[];resetTable();example=false
 }
 if(source){
  input=null;srcName=file.name;locks=[];resetTable();example=false
 }else{ref=null;refName=file.name;mode='map'}
 render();
 try{
  guard(file.size<=maxBytes,'Choose a .mid file up to 5 MiB.');
  const bytes=new Uint8Array(await file.arrayBuffer());if(token!==epoch)return;
  const data=parse(bytes);
  if(source){input=data;locks=input.tracks.map(()=>true)}
  else{guard(data.explicit,jp?'参照ファイルにテンポ指定がありません。':'No tempo in this reference. Choose another reference or fixed BPM.');ref=data}
 }catch(e){if(token===epoch)lastError=e.message}
 finally{if(token===epoch){busy=false;render()}}
}
for(const [name,source] of [['source',true],['target',false]]){
 const picker=$(name+'Picker');$(name+'Button').onclick=()=>picker.click();
 picker.onchange=()=>{const file=picker.files[0];picker.value='';readFiles(file,source)}
}
$('returnButton').onclick=()=>$('returnPicker').click()
$('returnPicker').onchange=()=>{
 const file=$('returnPicker').files[0]
 $('returnPicker').value=''
 if(file)openReturn(file)
}
async function openReturn(file){
 if(!out||busy)return
 clearReturn()
 const token=returnEpoch
 loadingReturn=true
 $('export').disabled=true
 renderCheck()
 filter()
 try{
  guard(file.size<=maxBytes,'Choose a .mid file up to 5 MiB.')
  const buffer=await file.arrayBuffer()
  if(token!==returnEpoch)return
  const data=parse(new Uint8Array(buffer))
  returnSource={name:file.name,kind:'file',data}
 }catch(e){if(token===returnEpoch)returnError=e.message}
 finally{
  if(token===returnEpoch){loadingReturn=false;showCheck()}
 }
}
