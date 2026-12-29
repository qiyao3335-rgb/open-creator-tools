'use strict';
const projectBox=$('projectBox');
function workspaceStatus(s='',bad=false){show('projectStatus',s);$('projectStatus').classList.toggle('err',bad)}
function projectControls(loading){
 for(const c of all('#projectBox button,#projectBox input'))c.disabled=loading;
 $('artIn').disabled=$('applyArt').disabled=loading||practicing||points.length>0;
 $('saveDraft').disabled=loading||invalidFields()
}
function invalidFields(){
 const k=$('key').value.trim();
 return !Q.valid($('prefix').value.trim())||!!selected&&(!Q.valid(k)||p.regions.some((r,i)=>i!==selected-1&&r.key===k))
}
function fileLabel(key){
 const f=$(key+'In').files[0],label=$(key+'Label');
 label.textContent=f?f.name:tr(key+'Choose');label.title=label.textContent
}
for(const k of ['art','draft'])$(k+'In').onchange=()=>{fileLabel(k);workspaceStatus()};
function openProject(){
 if(!p||busy||drag)return;
 $('draftIn').value='';$('artIn').value='';fileLabel('draft');fileLabel('art');
 show('summary',(invalidFields()?p.prefix:$('prefix').value.trim())+'   ·   '+p.scene.w+' × '+p.scene.h+'   ·   '+p.regions.length+' '+tr('zones')+'   ·   '+points.length+' '+tr('vtx'));
 show('swapHint',tr(practicing?'swapSample':points.length?'finish':'swapHint'));
 workspaceStatus(invalidFields()?tr('key'):'',invalidFields());projectControls(false);
 projectBox.showModal()
}
async function action(fn){
 if(busy)return;
 busy=true;projectControls(true);workspaceStatus(tr('loading'));
 try{await fn();workspaceStatus()}
 catch(e){workspaceStatus(err(e),true)}
 finally{busy=false;projectControls(false);$('export').disabled=false}
}
$('project').onclick=openProject;
$('closeProject').onclick=()=>projectBox.close();
projectBox.oncancel=e=>{if(busy)e.preventDefault()};
$('saveDraft').onclick=()=>action(async()=>{
 if(!names())return;
 const bytes=await Draft.encode(p,{selected,mode,points,radius:Number($('radius').value),lock:$('lock').checked,practice:practicing,target:$('target').value});
 const a=el('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));a.download='mq_'+p.prefix+'.mqwork';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 dirty=false;outlineSaved=true;projectBox.close();note('draftSaved')
});
$('restoreDraft').onclick=()=>action(async()=>{
 const f=$('draftIn').files[0];Pixels.need(f&&f.size>0&&f.size<=Draft.maxSize,'draftBad');
 const {p:data,tools}=await Draft.decode(new Uint8Array(await f.arrayBuffer()));
 if(unsaved()&&!confirm(tr('overwrite')))return;
 install(data,tools.practice);selected=tools.selected;
 $('radius').value=tools.radius;$('lock').checked=tools.lock;$('target').value=tools.target;
 changeMode(tools.mode);points=tools.points;outlineSaved=true;polyUI();renderList();
 $('list').querySelector('.active')?.scrollIntoView({block:'nearest'});
 projectBox.close();note('draftOpened')
});
$('applyArt').onclick=()=>action(async()=>{
 Pixels.need(!points.length&&!practicing,'finish');
 const f=$('artIn').files[0];Pixels.need(f&&f.size>0&&f.size<=36*1024*1024,'file');
 const scene=await Pixels.decode(new Uint8Array(await f.arrayBuffer()));
 Pixels.need(scene.w===p.scene.w&&scene.h===p.scene.h,'size');
 Pixels.need(!invalidFields(),'key');
 const next=layer(scene);
 if(!names())return;
 const old=checkpoint();p.scene=scene;sceneLayer=next;remember(old);changeMode('select');
 projectBox.close();note('swapped')
});

