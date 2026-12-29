'use strict'
function detail(w){
 const q=R.at(bank.store,model,color,note,w)
 const box=modal(main(color)+'   /   '+R.axis[note]+'   /   '+w)
 box.append(badge(q.kind),el('p',t('Checked in this order','検索した順番')))
 const text=q.attempts.map((v,j)=>(j+1)+'    '+v+'     '+(v===q.got?'✓':'×')).join('\n')
 if(text)box.append(el('pre',text))
 if(q.why)box.append(el('div',t('Conflicting settings   ','範囲の重複   ')+q.why,'warn'))
 if(q.entry){
   const e=q.entry
   box.append(el('p',(bank.demo?t('Simulated file','練習用の仮ファイル'):t('Relative file','音源内のファイル'))+'  ·  '+(e.line?'oto.ini #'+e.line:t('File name alias','ファイル名から生成'))),el('div',e.path,'mono'))
   if(e.n>1)box.append(el('div',e.n+t(' entries share this name. No winner assumed.',' 件が同名です。どの録音になるかは判定しません。')+(e.another?'\n'+e.another:''),'warn'))
 }
 box.append(el('p',t('For a requested phoneme, try the selected color at this key, then Main, then the unmodified name. An omitted step has no assignment or repeats a lookup.','入力した音素名で指定色、通常、元の名前の順に調べます。未設定や同じ検索は省略します。'),'help'))
}
function uncommitted(){
 const a=modal(t('This proposal has not been applied','候補が未反映です'))
 a.append(el('p',t('The keyboard and reports use applied settings. Close this message to finish editing, or restore the applied range.','鍵盤と出力には反映済みの設定を使います。閉じて編集を続けるか、反映済みの範囲に戻してください。')),
 id(btn(t('Discard proposal','候補を破棄'),()=>{closeBox();select(color,note)}),'discard'))
}
function review(exporting){
 if(exporting&&pending())return uncommitted()
 const a=modal(exporting?t('Review the candidate','出力候補を確認'):t('Compare applied changes','反映した設定を比較'))
 const diffs=Reports.comparison(bank.model,model)
 const old=R.analyze(bank.store,bank.model,words).totals
 const compare=el('div','','mono')
 for(const k of R.statuses)compare.append(el('div',sname(k)+'    '+fmt(old[k])+'   →   '+fmt(stats.totals[k])))
 a.append(el('p',t('Assigned keys × current test names. Both columns use this test list. Adding a range changes the total.','設定済みの音高 × 現在のテスト名。同じテスト一覧で比較します。音域を追加すると母数が変わります。'),'help'),compare)
 const list=el('div','','stack')
 for(const r of diffs){
   const v=el('div','','cell')
   v.append(el('strong',main(r.c)+'   ·   '+dates(r)),el('span',pairText(r.earlier)+'  →  '+pairText(r.r),'tag'))
   list.append(v)
 }
 if(diffs.length)a.append(list)
 else a.append(el('p',t('No applied changes.','反映済みの変更はありません。')))
 const gaps=stats.runs.filter(r=>!r.r).reduce((n,r)=>n+r.b-r.a+1,0)
 const blocked=stats.totals.clash>0
 if(gaps)a.append(el('p',gaps+t(' unassigned keys across all colors (C-1 to B9). Gaps are excluded from the totals. Select a blank key to inspect it.',' 音が未設定です（全色合計、C-1〜B9）。未設定は集計対象外です。空欄の鍵盤で検索できます。'),'help'))
 if(blocked)a.append(el('p',t('Overlapping ranges. Select each pink overlap and apply one setting. Report export is still available.','範囲が競合しています。ピンクの競合箇所に一つの設定を反映してください。確認表だけなら保存できます。'),'warn'))
 const count=stats.runs.filter(q=>q.r||q.a<=83&&q.b>=36).reduce((s,q)=>s+words.length-q.n.direct,0)
 if(count>35000)a.append(el('p',t('exceptions.csv will include the first 35,000 rows of ','exceptions.csv は先頭 35,000 行のみ。全件 ')+count,'warn'))
 if(!exporting||blocked)return
 const y=R.renderYaml(bank.doc,model),data=R.parse(y)
 const fold=el('details')
 fold.append(el('summary',t('Preview subbanks','subbanks のプレビュー')),el('pre',data.raw.slice(...data.span)))
 a.append(fold)
 if(bank.counts.bad||bank.counts.duplicates)a.append(el('div',bank.counts.bad+t(' excluded rows, ',' 行除外、')+bank.counts.duplicates+t(' duplicate names. Inspect Files.',' 件の名前重複。ファイル欄を確認してください。'),'warn'))
 const note=t('The candidate carries existing metadata. It replaces the subbanks section, including its comments. Configured subbanks override pitch map files. Keep the ZIP private.','元のメタデータを含みます。subbanks 欄をコメントごと置換し、音域マップより優先されます。ZIP の共有にご注意ください。')
 a.append(el('p',note,'help'))
 const check=id(el('input'),'agree');check.type='checkbox'
 const label=el('label','','tick')
 label.append(check,el('span',bank.demo?t('This is a practice configuration for fictional files only.','練習用の仮データ専用であることを確認しました。'):t('I reviewed the results. I will test the candidate on a copy and keep the original.','結果を確認しました。原本を保管し、音源のコピーで試します。')))
 const go=id(btn(t('Download candidate + reports','設定候補と確認表を保存'),()=>{
   const data=Reports.files(bank,model,words,true,check.checked)
   save(zip(data),'AliasRibbon-'+(bank.demo?'Example':'Candidate')+'.zip');closeBox()
 },'primary'),'download')
 go.disabled=true;check.onchange=()=>go.disabled=!check.checked
 a.append(label,go)
}
function evidence(){
 const a=modal(t('Files & assumptions','ファイルと前提'))
 const q=bank.counts
 a.append(el('div',[bank.demo?t('Fictional names for practice','練習用の仮データ'):bank.root,bank.origin+'   /   '+bank.maps+' map',q.files+' oto.ini   ·   '+fmt(q.lines)+t(' entries',' 件'),q.auto+t(' file-name aliases',' 件のファイル名由来'),q.duplicates+t(' duplicate names',' 件の重複名'),q.bad+t(' rows skipped',' 行除外')].join('\n'),'mono'))
 a.append(el('p',t('WAV presence is based on exact file names. Contents, timings and sound are not tested. Duplicate names and competing ranges are flagged instead of choosing an arbitrary winner.','WAV はファイル名で存在を確認します。内容・タイミング・音質は未検査です。名前や音域が重複する場合は競合として表示します。'),'help'))
 if(bank.maps&&bank.origin==='character.yaml')a.append(el('p',t('YAML subbanks take priority. Map files were not used.','YAML の subbanks が優先されるため map ファイルは使用していません。'),'warn'))
 const lines=bank.warnings.map(w=>(w.k==='absent'?t('WAV missing','WAV なし'):t('Check the row','書式エラー'))+'    '+w.where)
 for(const [name,v]of bank.store)if(v.n>1&&lines.length<500)lines.push(v.n+'× '+name+'    '+v.path)
 if(lines.length)a.append(el('p',t('Examples, up to 500','例を最大 500 件表示')),el('pre',lines.join('\n')))
}
function testList(){
 const a=modal(t('Names to test','テストする名前'))
 a.append(el('p',t('Enter phoneme names without the color or pitch markers. One exact name per line, including internal spaces. Use aliases expected after phonemization.','声色・音高の接辞を除いた音素名を 1 行に一つ指定します。空白を含め、音素化後の名前を正確に入力してください。')))
 const sel=id(el('select'),'reference')
 sel.append(new Option(t('Current list','現在の一覧'),'-1'))
 const pairs=suggestions.filter(x=>x.declared||x.direct>0).slice(0,100)
 pairs.forEach((x,i)=>sel.append(new Option(pairText(x),String(i))))
 const info=id(el('div','','help'),'subset')
 const edit=id(el('textarea'),'words')
 edit.spellcheck=false;edit.value=words.join('\n')
 const describe=()=>{info.textContent=referenceName+'   /   '+words.length+t(' tested. Up to 512.',' 件。上限 512 件。')}
 describe()
 sel.onchange=action(()=>{
   if(+sel.value<0){edit.value=words.join('\n');describe();return}
   const r=pairs[+sel.value],all=R.reference(bank.store,r.p,r.s)
   edit.value=all.slice(0,512).join('\n')
   info.textContent=all.length+t(' names found. Showing up to 512. Check for other markers before using.',' 件中、最大 512 件。別の接辞が混ざっていないか確認してください。')
 })
 const done=id(btn(t('Use this list','一覧を反映'),()=>{
   const input=R.probes(edit.value)
   replace({...snapshot(),words:input,referenceName:t('Custom','手動')})
   closeBox()
 },'primary'),'setWords')
 a.append(el('label',t('Derive from an existing pair   ·   ◌ = name','既存の接辞から作成   ·   ◌ は名前')),sel,info,edit,done)
}
function allPairs(){
 const a=modal(t('Compare prefix and suffix pairs','接頭辞と接尾辞を比較'))
 a.append(el('p',t('Top 480 candidates from configured pairs and up to 16 sample stems. Scores test the whole current list. Select one to preview. Check the actual voice, pitch and spelling.','既存設定と最大 16 件のテスト名から最大 480 候補を選び、現在の一覧全体で採点。選択後に声色・音高・表記を確認してください。'),'help'))
 const field=id(el('input'),'pairSearch');field.type='search';field.placeholder=t('Search pairs','候補を検索')
 const list=id(el('div','','stack gridPairs'),'pairs')
 field.oninput=()=>{
   list.replaceChildren()
   for(const item of suggestions)if(pairText(item).toLowerCase().includes(field.value.toLowerCase()))list.append(selectButton(item,x=>{choose(x);closeBox()}))
 }
 field.oninput()
 a.append(field,list)
}
function addColor(){
 const a=modal(t('Add a color','声色を追加'))
 a.append(el('p',t('Apply this prefix and suffix to the selected span in a new color. Other keys in the new color remain unassigned.','選択中の範囲に接頭辞と接尾辞を適用し、新しい声色を作成します。他の音域は未設定のままです。')))
 const fields=[]
 for(const [i,value]of ['',proposal().p,proposal().s].entries()){
   const x=id(el('input'),['newName','newPre','newSuf'][i]);x.maxLength=48;x.value=value
   x.setAttribute('aria-label',[$('colorLabel').textContent,$('prefLabel').textContent,$('suffLabel').textContent][i])
   fields.push(x);const label=el('label',x.getAttribute('aria-label'),'tools');label.append(x);a.append(label)
 }
 a.append(id(btn(t('Create color','声色を作成')+'   ·   '+R.label(first,last),()=>{
   const [c,p,s]=fields.map(x=>x.value)
   const next=R.edit(model,c,first,last,p,s,true)
   replace({...snapshot(),color:c,model:next})
   closeBox()
 },'primary'),'createColor'))
}
function practice(){
 const a=modal(t('Choose a practice bank','練習例を選択'))
 a.append(el('p',t('Switching replaces unsaved changes. Both examples contain only fictional entries.','切り替えると未保存の変更を失います。どちらも練習用の仮データです。'),'help'))
 a.append(id(btn(t('01   /   Glasshouse    ·    Wrong high voice','01   /   Glasshouse    ·    高音だけ別の声'),()=>install(exercise())),'example1'),
 el('p',t('Soft at C4–B5 requests _S_G4. Test _S_F4 instead. The twelve names should now resolve directly.','Soft の C4〜B5 で _S_G4 を指定しています。_S_F4 に替えて、12 件とも一致することを確認してください。')),
 id(btn(t('02   /   Crossed ranges    ·    Missing takes','02   /   Crossed ranges    ·    競合と録音漏れ'),()=>install(exercise(true))),'example2'),
 el('p',t('Fix the overlapping assignments at C4–D4. Inspect the remaining fallbacks, a duplicate and a missing name.','C4〜D4 の重複を解消し、通常や原名への切り替わり、重複と欠けを確認します。')))
}
function guide(){
 const a=modal(t('Test the voice you intended','声色の切り替えを確認'))
 for(const [title,s]of [
  [t('1   /   Try a correction','1   /   修正を試す'),t('In Glasshouse select the amber Soft band, choose ◌_S_F4 and apply. Select a result to see where it came from. Compare edits and export a practice ZIP.','Glasshouse の Soft の黄色い帯を押し、◌_S_F4 を選択して反映。結果の行を押して参照元を確認します。変更を比較し練習 ZIP を出力できます。')],
  [t('2   /   Listen later in OpenUtau','2   /   最後は OpenUtau で試聴'),t('This models exact Classic alias lookup only. A colored note can silently use Main or a bare name. Direct means the requested name exists once. It cannot establish pitch or vocal identity. No lyric conversion, playback or WAV decoding.','Classic のエイリアス検索を模擬します。通常や元の名前が使われる場合があります。一致は指定名が一つあることを示し、録音の内容は保証しません。歌詞変換、音声再生、WAV 解析は行いません。')],
  [t('3   /   Control the test','3   /   テストの範囲'),t('Use Test list to verify the names. At first we derive up to 512 names from a large assigned set. Blank keys are excluded from the overall percentage. Click one to inspect it. Preview a pair, apply, then review. Only applied choices are exported. Undo holds 60 edits.','テスト一覧で名前を確認します。初期値は音域設定を基に最大 512 件。空欄の音は合計から除外し、クリックで調べられます。候補を選択し反映してください。出力は反映済みの変更のみ。60 操作まで戻せます。')],
  [t('4   /   Keep the originals','4   /   原本の保管'),t('Pro reads one local bank with Shift JIS or UTF-8 oto.ini and ordinary UTF-8 character.yaml, or prefix maps. Limit 40,000 files, 512 control files, 24 MiB of text, 100,000 entries, 16 colors and 320 contiguous spans. Work on a copy. See Guide.txt for details.','Pro は 1 音源の Shift JIS / UTF-8 の oto.ini、通常の UTF-8 character.yaml または音域マップを読み込みます。4 万ファイル、設定 512 個、テキスト 24 MiB、10 万項目、16 色、320 区間まで。音源の複製で確認してください。詳細は Guide.txt をご覧ください。')]
 ])a.append(el('h3',title),el('p',s))
}
for(const k of ['lo','hi'])R.axis.forEach((x,i)=>$(k).append(new Option(x,i)))
click('cancel',closeBox);click('sources',evidence);click('probe',testList);click('allPairs',allPairs)
click('practice',practice);click('guide',guide);click('newcolor',addColor)
click('language',()=>{const v=proposal();jp=!jp;notice();render();choose(v)})
click('inspect',()=>review(false));click('review',()=>review(true))
click('report',()=>{if(pending())return uncommitted();save(zip(Reports.files(bank,model,words)),'AliasRibbon-Report.zip');notice(t('Report saved. Exceptions are limited to the first 35,000 rows. See Readme.txt.','確認表を保存。例外は先頭 35,000 行まで。Readme.txt で件数を確認できます。'))})
for(const [k,by]of [['prev',-12],['next',12],['center',0]])click(k,()=>{origin=by?Math.max(0,Math.min(84,origin+by)):36;chart()})
for(const [k,d]of [['back',-1],['forth',1]])click(k,()=>select(color,note+d,false,true))
for(const k of ['undo','redo'])click(k,()=>{
 const from=k==='undo'?undo:redo,to=k==='undo'?redo:undo
 if(!from.length)return
 const current=snapshot()
 replace(from.at(-1),false);from.pop();to.push(current);$('undo').disabled=!undo.length;$('redo').disabled=!redo.length
})
click('apply',()=>{
 const v=proposal()
 const next=R.edit(model,color,first,last,v.p,v.s)
 replace({...snapshot(),model:next})
})
$('color').onchange=e=>select(e.target.value,note)
for(const k of ['lo','hi'])$(k).onchange=()=>{
 first=+$('lo').value;last=+$('hi').value
 if(first<=last){
   note=Math.max(first,Math.min(last,note));anchor=first
   if(note<origin||note>origin+47)origin=Math.max(0,Math.min(84,Math.floor(note/12)*12-12))
   $('conflict').hidden=!cursor()?.clash
   if(cursor()?.clash)set('conflict',cursor().clash.slice(0,180))
   chart();trace()
 }
 valid()
}
for(const k of ['prefix','suffix'])$(k).oninput=valid
$('query').oninput=trace
install(exercise())
