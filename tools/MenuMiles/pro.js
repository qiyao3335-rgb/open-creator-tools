async function load(list){
 if(locked||!list.length)return
 const isOld=dirty
 let now=p
 try{
  locked=true
  if(list.length>2)throw Error('count')
  if(list.some(f=>f.size>4194304))throw Error('size')
  const values=await Promise.all(list.map(async f=>Miles.read(await f.arrayBuffer())))
  let q
  if(values[0]?.format==='MenuMiles-plan/1'){
   if(values.length!==1)throw Error('count')
   q=Miles.restore(values[0])
  }else q=Miles.pair(values[0],values.at(-1))
  if(now!==p||isOld!==dirty)throw Error('busy')
  if(!confirmLoad())return
  show(q,false);last=0;$('sample').value='0'
  notify(tr('Loaded. A and B use relative node paths. Check both labels before editing.','相対パスで照合しました。変更前に A と B の順序を確認してください。'))
 }catch(e){
  const errors={count:'Pick one or two snapshots, or one session.|記録 1～2 件または保存したセッション 1 件を選んでください。',limit:'Use 1–160 controls per capture.|1～160 個の対象が必要です。',size:'File exceeds 4 MiB.|4 MiB を超えています。',duplicate:'Duplicate path in capture.|パスが重複しています。',common:'No shared path. Select matching scopes.|共通パスがありません。取得範囲を確認してください。',link:'Unresolved link. Capture again.|移動先が不正です。再取得してください。',busy:'State changed during import. Try again.|読み込み中に変更がありました。再試行してください。'}
  notify(pairText(errors[e.message]||'Invalid capture or session. Check Guide.txt and capture again.|読み込み失敗。ガイドを確認し、再取得してください。')+' '+tr('Previous view kept.','元の表示を維持します。'))
 }finally{locked=false;$('openFiles').value=''}
}
$('open').onclick=()=>$('openFiles').click()
$('openFiles').onchange=()=>load(Array.from($('openFiles').files))
$('swap').onclick=()=>{
 if(p.edits.length||p.probe.length){notify(tr('Reset preview links and clear pinned keys before swapping A and B.','入れ替える前に仮変更と固定手順を解除してください。'));return}
 const q=Miles.pair(p.b.data,p.a.data,{from:p.from,target:p.target})
 show(q,example)
}
const opt=el('option','Local');opt.value='0';opt.disabled=true;opt.dataset.l='Local session|ローカル';$('sample').prepend(opt)

