'use strict'
let focusGroup=null,deskData=null,showFaces=false,deskPage=0
const chunkSize=6
function jump(label,ids){
 focusGroup=ids?{label,ids}:null
 mode='all';page=0;selected=null;$('find').value='';$('rows').scrollTop=0
 if($('cabinet').open)$('cabinet').close()
 paint()
 const first=$('rows').querySelector('button')
 if(first)first.focus({preventScroll:true})
 $('grid').scrollIntoView({block:'nearest'})
}
function showDesk(reset=false){
 if(!proof||busy)return
 if(reset){deskPage=0;$('query').value='';$('deskSide').value='both'}
 for(const k of ['fixes','inventory'])$(k).setAttribute('aria-pressed',String((k==='inventory')===showFaces))
 $('deskSide').hidden=!showFaces;$('repair').hidden=showFaces
 $('query').placeholder=showFaces?L('Find a family, alias or file','書体名・別名・ファイル名を検索'):L('Find a family or U+ code','書体名・U+ 番号を検索')
 $('deskHelp').textContent=showFaces?L('All supplied faces. #0 is the first face in a collection. Counts use exact matches only, before checking missing glyphs.','指定された書体をすべて表示します。コレクションの先頭は #0。件数は文字の収録を調べる前の一致区間数です。'):L('One entry per requested style and finding. Select a count to inspect every affected run.','指定書体と指摘の種類ごとに集計します。右側の件数から該当区間を開けます。')
 $('privacy').textContent=showFaces?L('Duplicate matches are unresolved. Zero uses here does not guarantee that a font is safe to remove.','一致候補の重複は特定できません。使用数が 0 でも、削除してよいとは限りません。'):L('CSV includes all groups, even when filtered. No dialogue, times or filenames. Review font names and character codes before sharing.','CSV は絞り込みに関係なく全項目を出力。台詞・時刻・ファイル名を含みません。共有前に書体名と文字コードを確認してください。')
 const q=Intake.canon($('query').value),side=$('deskSide').value,table=$('deskRows')
 function launch(d,caption,desc,sub,ids,tag,kind){
  const card=el('div',null,'deskItem'),col=el('div',null,'deskBody'),b=el('button',ids?.size?ids.size+L(' runs →',' 区間 →'):L('No match','一致なし'),'jump')
  const main=el('strong',caption);main.dir='auto'
  b.disabled=!ids?.size
  b.onclick=()=>jump(caption+'   ·   '+tag,ids)
  col.append(main,el('div',desc,'deskDetail'),el('small',sub))
  card.append(el('span',tag,'chip '+kind),col,b);d.append(card)
 }
 const show=[]
 if(showFaces){
  for(const [mark,pack] of [['A',proof.base],['B',proof.delivery]]){
   if(side!=='both'&&side!==mark)continue
   for(const face of pack.files){
    const all=[...face.primary.values(),...face.aliases.values()]
    if(q&&!Intake.canon([face.file,...all,face.weight].join(' ')).includes(q))continue
    show.push(d=>{
     const f=Intake.faceLabel(face),id=mark+' · '+face.sourceIndex
     const meta=f+(face.mime?' · '+face.mime+(face.mimeRisk?' ⚠':''):'')+'   /   '+face.weight+(face.italic?' Italic':'')+'   /   '+face.count+L(' glyphs',' 字形')
     launch(d,face.name,meta,[...new Set(all)].slice(1,5).join('   ·   '),deskData.uses.get(face),id,mark==='A'?'width':'loss')
     d.lastChild.querySelector('button').onclick=()=>jump(id+'  /  '+f+'  /  '+face.name,deskData.uses.get(face))
    })
   }
  }
 }else{
  for(const g of deskData.fixes){
   if(q&&!Intake.canon([style(g),label(g.issue),Report.codes(g.codes)].join(' ')).includes(q))continue
   show.push(d=>{
    const details=[g.lines.size+L(' cues',' 行'),g.first+' · L'+g.line]
    if(g.newLines.size)details.push(g.newLines.size+L(' new gaps',' 行に新たな不足'))
    if(g.unresolved.size)details.push(g.unresolved.size+L(' previously mapped characters unresolved',' 文字が判定不能'))
    const points=[...g.codes].sort((a,b)=>a-b)
    const sub=g.issue==='mime'?L('Check attachment MIME in the FFmpeg subtitles filter.','FFmpeg の字幕フィルターで添付 MIME を確認してください。'):points.length?Report.codes(points.slice(0,10))+(points.length>10?' +'+(points.length-10):''):(g.issue==='style'?L('Check weight and italic settings.','太さ・斜体を確認してください。'):g.issue==='ambiguous'?L('Check duplicate candidates in All faces.','書体一覧で重複する候補を確認してください。'):L('Check the internal family name.','内部の書体名を確認してください。'))
    launch(d,style(g),details.join('   /   '),sub,g.ids,label(g.issue),g.issue==='width'?'width':g.newLines.size?'loss':'check')
   })
  }
 }
 deskPage=Math.min(Math.max(0,deskPage),Math.max(0,Math.ceil(show.length/chunkSize)-1))
 const start=deskPage*chunkSize
 table.replaceChildren()
 for(const render of show.slice(start,start+chunkSize))render(table)
 if(!show.length)table.append(el('p',q?L('No matching entries.','一致する項目がありません。'):showFaces?L('No faces in this selection.','この選択に書体はありません。'):L('No delivery issues or width changes. Check manual flags separately.','納品側に不足や字幅の変化はありません。目視確認の項目は別途ご確認ください。'),'empty'))
 $('deskStatus').textContent=show.length?(start+1)+'–'+Math.min(start+chunkSize,show.length)+' / '+show.length:'0'
 $('deskPrev').disabled=deskPage===0;$('deskNext').disabled=start+chunkSize>=show.length
 $('repair').disabled=!deskData.fixes.length
}
$('desk').onclick=()=>{if(!proof||busy)return;showFaces=false;showDesk(true);$('cabinet').showModal()}
$('deskClose').onclick=()=>$('cabinet').close()
$('fixes').onclick=()=>{showFaces=false;showDesk(true)}
$('inventory').onclick=()=>{showFaces=true;showDesk(true)}
$('query').oninput=$('deskSide').onchange=()=>{deskPage=0;showDesk()}
$('deskPrev').onclick=()=>{deskPage--;showDesk()}
$('deskNext').onclick=()=>{deskPage++;showDesk()}
$('clearFocus').onclick=()=>jump('',null)
function previewCase(kind){
 if(!demo&&!$('confirmSample').checked){$('consent').hidden=false;$('confirmSample').focus();return}
 $('cabinet').close();practice(kind)
}
$('exampleTtc').onclick=()=>previewCase(true)
$('exampleMime').onclick=()=>previewCase('mime')
$('cabinet').onclose=()=>{$('consent').hidden=true;$('confirmSample').checked=false}
$('repair').onclick=()=>{
 if(!proof||busy||!deskData.fixes.length)return
 const link=el('a'),url=URL.createObjectURL(new Blob([Report.handoff(deskData,demo)],{type:'text/csv;charset=utf-8'}))
 link.href=url;link.download='MuxLetters-'+(demo?'Practice-':'')+'FixList.csv';$('cabinet').append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
