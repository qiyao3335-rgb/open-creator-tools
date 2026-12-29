'use strict';
function setupPro(){
 $('open').onclick=()=>{
  set('inputError','');$('setup').showModal()
 };
 $('cancelInput').onclick=()=>$('setup').close();
 $('compare').onclick=()=>{
  const old=$('oldIn').files[0],incoming=$('newIn').files[0],files=Array.from($('localIn').files);
  if(!incoming||!old&&!files.length){set('inputError',t('required'));return}
  if(files.some(f=>!f.webkitRelativePath?.startsWith('Assets/'))){set('inputError',t('folder'));return}
  $('setup').close();discard(()=>execute({old,incoming,files,scan:$('scan').checked}))
 };
 $('clearInput').onclick=()=>{for(const id of ['oldIn','newIn','localIn'])$(id).value='';set('inputError','')}
}

