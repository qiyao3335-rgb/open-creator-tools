'use strict';
function setupPro(){
 let busy=false;
 async function choose(list,asRef){
  if(!list.length||busy||$('pop').open||$('rateBox').open)return;
  if(asRef&&!canLeave())return;
  busy=true;
  try{
   const total=list.reduce((n,f)=>n+f.size,0);
   Media.expect(list.length<=Pack.MAX&&total<=(asRef?Pack.refLimit:Pack.srcLimit),asRef?'refSize':'packSize');
   for(const f of list){
    const name=f.name;
    if(asRef&&Media.safe(name,'.wav'))Media.expect(f.size<=128*Media.MB,'wavName',name);
    else if(asRef&&Media.safe(name,'.txt'))Media.expect(f.size>0&&f.size<=Labels.limit,'labelFile',name);
    else if(asRef&&Media.safe(name,'.json'))Media.expect(f.size<=131072,'bank',name);
    else{Media.expect(Media.safe(name,'.ogg'),asRef?'refType':'oggName',name);Media.expect(f.size<=Media.LIMIT,'size',name)}
   }
   say(t('working'));const before=pack;
   const data=await Promise.all(list.map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})));
   if(before!==pack)return;
   say();
   if(asRef){
    const refs=Pack.references(data);if(!canLeave())return;
    pack.setRefs(refs);if($('filter').value==='labels')$('filter').value='all';$('overwrite').checked=false;render();compare()
   }else{
    const set=Pack.load(data);replaceSet(()=>begin(set,new Map(),false))
   }
  }catch(e){say();warn(e)}finally{busy=false}
 }
 for(const [button,input,asRef] of [['open','targetIn',false],['load','refIn',true]]){
  $(button).onclick=()=>{if(!busy)$(input).click()};
  $(input).onchange=()=>{const a=Array.from($(input).files);$(input).value='';choose(a,asRef)}
 }
 window.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))document.body.classList.add('drop')});
 window.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drop')});
 window.addEventListener('drop',e=>{document.body.classList.remove('drop');choose(Array.from(e.dataTransfer.files),false)})
}

