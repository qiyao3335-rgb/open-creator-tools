'use strict'
show('open',true)
click('open',()=>{
 const a=modal(t('Open a Classic voicebank','Classic 音源を開く'))
 a.append(el('p',t('Select one bank root with character.txt. Read character.yaml or pitch maps and all oto.ini in this tree. WAV file names are checked locally. Audio contents are never read.','character.txt がある音源の親フォルダーを一つ選択します。character.yaml または音域マップ、各階層の oto.ini を読みます。WAV はファイル名だけをローカルで照合します。')))
 function file(name,title,tree){
   const v=id(el('input'),name);v.type='file'
   if(tree){v.setAttribute('webkitdirectory','');v.multiple=true}
   else v.accept='.json'
   const label=el('label',title,'pickFile');label.append(v);a.append(label);return v
 }
 const folder=file('folder',t('Bank folder','音源フォルダー'),true),session=file('session',t('Optional   /   session.json saved with the same bank','任意   /   同じ音源で保存した session.json'),false)
 a.append(el('p',t('The original folder stays untouched. Loading replaces the current session. Apply and export any changes first.','元のフォルダーは変更しません。読み込むと作業を切り替えます。先に変更を反映・出力してください。'),'help'))
 const submit=id(btn(t('Read locally','ローカルで開く'),async()=>{
   const selected=Array.from(folder.files),f=session.files[0]
   const live=()=>$('modal').open&&a.contains(submit)
   set('error','');submit.disabled=folder.disabled=session.disabled=true
   try{
      R.need(!f||f.size<=420000,'session')
      const b=await Folder.load(selected)
      const result=f?await f.text():null
      if(live())install(b,result)
   }catch(e){if(live())fail(e)}
   finally{submit.disabled=folder.disabled=session.disabled=false}
 },'primary'),'loadFolder')
 a.append(submit)
})
