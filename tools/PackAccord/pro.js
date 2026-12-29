$('open').onclick=()=>$('pick').click()
$('pick').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value=''
 if(files.length&&!busy)await load(files,'user')
}
$('recall').onclick=()=>$('plan').click()
$('plan').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file||busy||mode!=='user')return
 busy=true;$('root').inert=true;document.querySelector('header').inert=true
 try{
   Accord.check(file.size<=131072,'plan')
   const next=restore(m,JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())))
   previous=null;m=next;page=0;term='';tab=m.pins.size?'pins':'all'
   current=m.pins.size?[...m.pins.keys()][0]:m.rows[0]?.path||''
   draw()
   const noBaseMode=m.legacyBase?text(' Version 1.0 did not save the base’s add-on mode. If moved, it starts in Replace.',' 1.0 の基本パックを後ろに移すと初期設定は「上書き」です。'):'' 
   const tieGone=m.tie&&(!a.best||m.tie.some((id,i)=>id!==a.best[i]))?text(' The saved tie is no longer optimal. Review the new result.',' 以前の同点候補は最適ではなくなりました。結果をご確認ください。'):''
   if(tieGone)m.tie=null
   note(text('Restored order, modes and pins by filename. Recalculated from open packs. Contents were not compared.','ファイル名で順番、設定、指定を復元し、開いたパックで再計算しました。内容の比較はしていません。')+noBaseMode+tieGone)
 }catch(e){
   const s=e.message==='changed'?text('Pinned source or removal no longer available for ','指定した提供元または削除指定が見つかりません ')+e.path:e.message==='roster'?text('Use the same pack filenames as the saved set.','保存時と同じパック名が必要です。'):text('Choose a valid local plan.json from a Pro export.','Pro でお持ちのファイルから出力した plan.json を選んでください。')
   note(s+' '+text('Previous session retained.','前のセッションを保持しています。'))
 }finally{busy=false;$('root').inert=false;document.querySelector('header').inert=false}
}
