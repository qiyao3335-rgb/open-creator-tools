function detail(){
 const m=current;
 for(const id of ['path','meta','state','before','after','reason','arrows','compare'])$(id).replaceChildren();
 if(!m){$('path').textContent=t('Change the filter to see messages.','絞り込み条件を変更してください。');return}
 const a=m.a;
 $('path').textContent=m.name+'   /   '+m.event.slice(0,50)+'  #'+m.ev;
 $('meta').textContent=t('Page ','ページ ')+m.pn+'   ·   101 [ '+m.idx+' ]   ·   '+m.rows.length+' × 401'+(m.link?'   →   '+m.link+' '+({102:t('Choices','選択肢'),103:t('Number','数値入力'),104:t('Item','アイテム')})[m.link]:'');
 $('state').append(badge(m));
 scene($('before'),m.rows,a.widths,false);scene($('after'),a.lines,a.after,true);
 let note=a.reason?message(a.reason):a.status==='fits'?t('Fits the current estimate. Check actual height and pacing in MZ.','設定した幅に収まります。文字の高さと間は MZ で確認してください。'):a.status==='extra'?t('Extra lines needed. Use the text manually in the editor. Never written to patched JSON.','行追加が必要です。案をエディタに手動で転記してください。JSON には反映しません。'):t('Breaks move within this message. Commands and their indices stay in place. Check spacing and pauses.','この文章内の改行だけを調整。コマンド位置は保持します。空白と間を確認してください。');
 if(a.dynamic)note+=' '+t('Gold text uses example values.','金色は試算用の値です。');
 $('reason').textContent=note;
 if(a.lines){
   for(let i=0;i<a.lines.length-1;i++){
     $('arrows').append(el('span',t('Break ','改行 ')+(i+1)));
     for(const d of [-1,1]){
       const b=el('button',d===-1?'←':'→'),next=engine.shift(m,a,i,d);
       b.disabled=!next||selected.has(m)||pending;
       b.title=d<0?t('Break earlier','改行を前へ'):t('Break later','改行を後ろへ');
       b.onclick=()=>{m.a=next;m.moved=true;paint()};$('arrows').append(b)
     }
   }
 }
 const details=el('details',undefined,'raw');details.open=true;
 const cols=el('div');cols.append(el('pre',m.rows.join('\n').slice(0,3500)));
 if(a.lines)cols.append(el('pre',a.lines.join('\n')));
 details.append(el('summary',t('401 source & proposed breaks','401 原文と改行案')),cols);
 $('compare').append(details)
}
function buttons(){
 const m=current,ready=m?.a.status==='ready',on=selected.has(m);
 $('stage').textContent=on?t('Unstage','選択を解除'):t('Stage this change','この案を選択');
 $('stage').disabled=pending||!ready;
 $('copy').textContent=t('Save TXT','TXT 保存');$('copy').disabled=pending||!m?.a.lines;
 $('undo').disabled=pending||!historyStack.length;
 $('bulk').disabled=pending||!list().some(x=>x.a.status==='ready'&&!selected.has(x)&&!x.a.dynamic);
 $('reset').disabled=pending||!m?.moved||on;
 $('export').disabled=pending;
 $('export').textContent=selected.size?t('Export ZIP','ZIP 書き出し'):t('Report ZIP','レポート ZIP');
 const count=new Set(Array.from(selected.keys(),x=>x.name)).size;
 $('shipping').textContent=selected.size+t(' staged',' 件選択')+'   ·   '+count+t(count===1?' file to patch':' files to patch',' ファイルを修正');
 $('policy').textContent=pending?t('Recalculate to use your changes.','設定を反映するには再計算してください。'):selected.size?t('All staged messages, including filtered ones. Original copies included.','非表示の選択分もすべて反映。元ファイルも同梱。'):t('Report only. Stage a same-row change to include JSON copies.','現状はレポートのみ。行数が同じ案を選ぶと JSON も出力。');
 $('run').textContent=pending?t('Apply width model','設定を反映'):t('Recalculate','再計算');
 $('run').disabled=!pending;
 if(pending)for(const b of $('arrows').querySelectorAll('button'))b.disabled=true
}
function paint(){
 translate();queue();detail();buttons();
 $('math').textContent=t('No face','顔なし')+'   '+(cfg.ui-36-cfg.reserve)+' px\n'+t('With face','顔あり')+' '+Math.max(0,cfg.ui-36-cfg.reserve-cfg.face)+' px'
}
function stage(changes){
 if(pending||!changes.length)return;
 const action=[];
 for(const m of changes){
   const old=selected.get(m);action.push([m,old]);
   if(old)selected.delete(m);
   else if(m.a.status==='ready')selected.set(m,m.a.lines.slice())
 }
 historyStack.push(action);if(historyStack.length>100)historyStack.shift();paint()
}
function undo(){
 const batch=historyStack.pop();if(!batch)return;
 for(const [m,val]of batch){
   if(val){selected.set(m,val);m.a={...m.a,lines:val.slice(),after:val.map(s=>engine.width(engine.tokenize(s)))};m.moved=true}
   else selected.delete(m)
 }
 paint()
}
function save(blob,name){
 const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)
}
function help(){
 const sections=ja?[
 ['RowKeeper MZ ・ 使い方','「文章の表示」の右端を試算し、行の切れ目を調整します。作例の顔と色は説明用です。使用前に同梱ガイドをお読みください。'],
 ['1   開く','Pro は MZ の data 内の Map001～999.json、CommonEvents.json、Troops.json を同じ作品からまとめて開けます。System.json で UI 幅・文字サイズ・通貨単位、Actors.json で名前を補えます。データを開いた後、「＋ 設定」で profile.json から幅と試算値を復元できます。Demo の出力は練習用です。'],
 ['2   試算','UI 幅から 36 px と予備幅、顔があれば顔の追加幅も引きます。アイコン幅には 4 px を加えます。実際のフォントとウィンドウ幅に合わせて調整。N[1]=ミナ|ミナミ や G=円 で候補を指定。未指定の変数や特殊コードは要確認です。'],
 ['3   選択','矢印で改行位置を動かせます。「同じ行数を一括選択」は検索・絞り込み中の全候補が対象で、名前・変数・通貨の置換を含む案は除きます。元の改行は原則スペース 1 つに戻し、日本語の文字と接する場合は詰めます。意図した間、句読点、空白を読み直してください。'],
 ['4   保存','ZIP には全件のレポート、幅の設定と入力した試算値が入ります。選択した場合は変更済みコピーと原本も入ります。行追加案は手動用テキストのみ。別コピーで MZ の選択肢・ウェイト・表示を確認してください。']
 ]:[
 ['RowKeeper MZ · Quick guide','Estimate the right edge of Show Text and adjust the breaks. Practice art and colors are illustrative. Read the included guide before replacing files.'],
 ['1   Load one project','Pro opens MZ Map001–999.json, CommonEvents.json and Troops.json together. System.json can supply UI width, font size and currency. Actors.json supplies initial names. Use + Profile to restore width and example values from profile.json after loading files. Demo output is for practice.'],
 ['2   Check the width','We subtract 36 px, the safety margin and any face inset from UI width. Icons add 4 px to their set size. Match your real font and window. Specify names like N[1]=Ada|Evelyn or G=Gold. Unknown values and unsupported commands need review.'],
 ['3   Pick the breaks','Use the arrows to move breaks. Stage fixed rows includes every match in the filter except names, variables and currency. Existing breaks join with one space unless next to Japanese characters. Check pauses, punctuation and spaces.'],
 ['4   Save copies','ZIP includes all report rows, width settings and example values. Staged changes include patched and original files. Extra-line suggestions stay in text only. Playtest a separate MZ copy, including choices and waits.']
 ];
 $('notes').replaceChildren();
 for(const [h,p]of sections)$('notes').append(el('h3',h),el('p',p));
 $('manual').showModal()
}
$('lang').onclick=()=>{ja=!ja;warn();paint()};
$('practice').onclick=safe(()=>openSet(lighthouse(ja),true));
$('query').oninput=filter;$('filter').onchange=filter;$('previous').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('stage').onclick=()=>stage([current]);$('undo').onclick=undo;
$('bulk').onclick=()=>{
 const batch=list().filter(m=>m.a.status==='ready'&&!m.a.dynamic&&!selected.has(m));
 if(batch.length&&confirm(t('Stage '+batch.length+' matching fixed-row suggestions without name, variable or currency codes? Review all selected breaks before export.','絞り込みに合う '+batch.length+' 件を選択しますか？ 名前・変数・通貨を含む文章は対象外です。書き出し前に改行位置を確認してください。')))stage(batch)
};
$('reset').onclick=()=>{current.a=engine.scan(current);current.moved=false;paint()};
$('copy').onclick=safe(()=>save(new Blob([current.a.lines.join('\r\n')],{type:'text/plain;charset=utf-8'}),'RowKeeper-'+current.name.slice(0,-5)+'-'+current.ev+'-'+current.pn+'-'+current.idx+'.txt'));
$('export').onclick=safe(()=>save(zip(kit(pages,docs,selected,{...cfg,format:'RowKeeper-MZ-1.0',fontFile:cfg.family==='Local'?localFace?.name:undefined,example:sample,edition,rule:'ui - 36 - reserve - face when used'})),sample?'RowKeeper-Practice.zip':'RowKeeper-Review.zip'));
for(const el of document.querySelectorAll('#calibrate input[type=number],#calibrate select,textarea'))el.oninput=mark;
$('run').onclick=safe(recheck);$('help').onclick=help;$('dismiss').onclick=()=>$('manual').close();
openSet(lighthouse(ja),true);
