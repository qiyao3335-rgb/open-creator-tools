'use strict';
function setupInput(){
 const layers=$('type').value==='layers';
 $('mapIn').value='';$('metaIn').value='';$('mapIn').multiple=layers;
 $('bgRow').hidden=$('resume').hidden=layers;$('layerControls').hidden=!layers;
 show('layerOrder','');show('warning','');show('mapLabel',tr(layers?'layers':'mask'))
}
$('type').onchange=setupInput;
$('mapIn').onchange=()=>{show('layerOrder',Array.from($('mapIn').files,(f,i)=>String(i+1)+'. '+f.name).slice(0,32).join('  /  '))};
async function readLayers(scene,files,threshold,read){
 const list=Array.from(files),n=scene.w*scene.h;
 Pixels.need(list.length>0&&list.length<=32&&list.length*n<=67108864&&list.reduce((s,f)=>s+f.size,0)<=300*1024*1024,'many');
 Pixels.need(Number.isInteger(threshold)&&threshold>0&&threshold<=255,'alpha');
 const data=Q.blank(scene);data.overlaps=0;
 for(const [j,file] of list.entries()){
  const a=await read(file);
  Pixels.need(a.w===scene.w&&a.h===scene.h,'size');
  const key=file.name.replace(/\.png$/i,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,25);
  const rgb=[0x48d3b6,0xffb54d,0xe35d90,0x5c8aff,0xf65c47,0x9b7cff][j]??(0xc86b27+0x9e3779*j)&0xffffff;
  const id=Q.insert(data,'z'+String(j+1).padStart(2,'0')+(key?'_'+key:''),rgb);let kept=0;
  for(let k=0;k<n;k++){
   const alpha=a.rgba[k*4+3];if(!alpha)continue;
   if(alpha<255)data.soft++;
   if(alpha<threshold){data.discarded++;continue}
   if(data.ids[k]){Pixels.need($('policy').value==='first','overlap',j+1);data.overlaps++;continue}
   data.ids[k]=id;kept++
  }
  Pixels.need(kept,'occluded',j+1)
 }
 return data
}
$('open').onclick=()=>{
 for(const id of ['baseIn','mapIn','metaIn'])$(id).value='';
 $('type').value='map';$('policy').value='stop';setupInput();$('threshold').value=128;$('ignore').value='none';show('warning','');$('loader').showModal()
};
$('cancel').onclick=()=>$('loader').close();
$('load').onclick=async()=>{
 if(busy)return;
 const base=$('baseIn').files[0],map=$('mapIn').files[0],json=$('metaIn').files[0],threshold=Number($('threshold').value),bg=$('ignore').value;
 const need=Pixels.need,read=async f=>{
  need(f&&f.size<=36*1024*1024&&f.size>0,'file');
  const img=await Pixels.decode(new Uint8Array(await f.arrayBuffer()));
  need(img.w*img.h<=8388608,'size');return img
 };
 busy=true;const controls=all('#loader input,#loader select');controls.forEach(c=>c.disabled=true);$('load').disabled=true;$('cancel').disabled=true;$('loader').oncancel=e=>e.preventDefault();show('warning',tr('loading'));
 try{
  need(!json||map,'manifest');const scene=await read(base);let data;
  if($('type').value==='layers')data=await readLayers(scene,$('mapIn').files,threshold,read);
  else if(map){
   let meta=null;
   if(json){
    need(json.size<131072,'manifest');try{meta=JSON.parse(await json.text())}catch{Pixels.fail('manifest')}
    need(meta&&Array.isArray(meta.zones)&&meta.zones.length<=64,'manifest')
   }
   const mask=await read(map);
   data=Q.parse(scene,mask,{threshold,ignore:bg==='none'?null:Number(bg),meta});
   if(meta)data.legacy=!(await Pack.verify(data,mask,meta))
  }else data=Q.blank(scene);
  if(unsaved()&&!confirm(tr('overwrite'))){show('warning','');return}
  install(data);if(data.legacy)note('legacy');$('loader').close()
 }catch(e){show('warning',err(e))}
 finally{controls.forEach(c=>c.disabled=false);busy=false;$('load').disabled=false;$('cancel').disabled=false;$('loader').oncancel=null;$('export').disabled=false}
};

