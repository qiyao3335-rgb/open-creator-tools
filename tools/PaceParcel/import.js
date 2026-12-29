'use strict';
let appendMode=false;
function pick(append){
 appendMode=append&&!sample;
 $('chooser').value='';$('chooser').click()
}
function accept(files,append){
 if(!files.length||busy)return;
 if(files.length+(append?rows.length:0)>24){warn(t('Maximum 24 stickers.','最大 24 点です。'));return}
 if(!append&&editing&&!confirm(t('Replace this working set? Originals will stay on disk.','現在のセットを置き換えますか？元のファイルは変更しません。')))return;
 const inputs=Array.from(files).sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true})).map(f=>({name:f.name,size:f.size,bytes:async()=>new Uint8Array(await f.arrayBuffer())}));
 run(()=>batch(inputs,false,append))
}
$('open').onclick=()=>{if(!busy)pick(false)};
$('chooser').onchange=()=>accept($('chooser').files,appendMode);
window.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'});
window.addEventListener('drop',e=>{e.preventDefault();accept(e.dataTransfer.files,false)});
