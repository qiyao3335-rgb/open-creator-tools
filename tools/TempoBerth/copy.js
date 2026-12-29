const wording={
compare:['Compare tempo changes','テンポの変化を比較'],quarter:['Quarter','四分音符'],effective:['New','変更後'],previous:['Old','変更前'],trim:['After end','終端より後'],linked:['Linked tracks','連動するトラック'],local:['Offline · no playback','オフライン · 再生なし'],practice:['Reset example','作例に戻す'],headline:['Change tempo. Keep the cut.','テンポを変えても、映像の合図はそのまま。'],lead:['Pin cues to seconds while other tracks follow the new beat.','合図は秒単位の位置に、リズムは新しい拍に合わせます。'],
export:['↓  Export MIDI + audit','↓  MIDI と検証表を保存'],inputs:['01   /   MIDI files','01   /   MIDI ファイル'],source:['Source','変換元'],target:['New tempo','新しいテンポ'],open:['Open .mid','MIDI を開く'],ref:['Reference .mid','参照 MIDI'],map:['Tempo map','テンポマップ'],fixed:['Fixed BPM','固定 BPM'],tolerance:['Timing tolerance','秒固定の許容誤差'],locks:['02   /   Track clocks','02   /   トラックごとに設定'],allTime:['All to time','全て秒固定'],time:['Keep time','秒固定'],beat:['Keep beats','拍固定'],shortTime:['Time','秒'],shortBeat:['Beat','拍'],preview:['03   /   Timing lens','03   /   タイミング比較'],ledger:['Event list','イベント一覧'],content:['Performance + cues','演奏と合図'],cues:['Text / cues','テキストと合図'],notes:['Notes','ノート'],moved:['Retimed ticks','補正した位置'],every:['All events¹','全イベント¹'],event:['Track / event','トラック・内容'],lock:['Lock','固定'],ticks:['Ticks in → out','変換前 → 後'],original:['Source (s)','元 (秒)'],naive:['Beats (s)','拍維持 (秒)'],result:['Output (s)','出力 (秒)'],worst:['Show largest slip','最大ずれを表示'],any:['All tracks','全トラック'],tip:['¹ Tempo and track ends are listed separately in the ZIP. Only tempo is copied. Source meter and key stay on the beat. Read the guide before import.','¹ テンポとトラック終端は ZIP 内に別途記載します。参照元から取り込むのはテンポのみ。元の拍子と調号は拍固定です。読み込み前に説明書をご確認ください。'],demo:['Demo · included files only.','Demo · 作例のみ。'],pro:['Pro · no files sent.','Pro · ファイルの送信なし。'],shared:['Shared channels move together. Track labels use a UTF-8 preview.','同じチャンネルのトラックは連動します。名前は UTF-8 でプレビューします。'],noRef:['Choose As source for a timing check, or set a tempo map or fixed BPM.','照合は「元のまま」、変更は参照 MIDI または固定 BPM を選んでください。'],failed:['Export blocked. ','出力を停止しました。 '],example:['Example only','作例のみ'],load:['Reading local files…','読み込み中…'],empty:['No events match this filter.','該当するイベントはありません。'],count:[' tracks',' トラック'],start:['starts at ','先頭 '],steps:[' tempo points',' 点のテンポ'],fallback:['Default 120 BPM until first tempo','最初のテンポまでは 120 BPM'],pinned:['Time locked','秒固定'],onGrid:['Beat locked','拍固定'],guide:['If kept on beats','拍維持の場合'],out:['Written to MIDI','変換結果'],input:['Source time','変換前'],slip:['Max slip if left on beats','秒固定しない場合の最大ずれ'],err:['Max time-lock error','秒固定の最大誤差'],retimed:['Events shifted','補正イベント数'],precision:['Output PPQ','出力 PPQ'],here:['Selected event · ','選択したイベント · '],rowB:['Kept at its original beat. Time change is intentional.','拍の位置を保つため、時刻の変化は意図した結果です。'],rowT:['If left on beats ','拍維持なら '],comp:['   /   after correction ','   /   補正後 '],warn:['Tempo map trimmed after project end.','曲末より後のテンポは省略しました。'],over:['Output validated · original unchanged','出力検証済み · 元ファイルは変更しません'],reset:['Choose another file or reset the example.','別のファイルを選ぶか、作例に戻してください。'],defaultBpm:['Effective BPM ','実際の BPM ']
};
const $=id=>document.getElementById(id),set=(id,x)=>$(id).textContent=x;
let jp=navigator.language.startsWith('ja');
const w=k=>wording[k][Number(jp)];
function localize(){
 document.documentElement.lang=jp?'ja':'en';
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=w(el.dataset.t));
 set('lang',jp?'English':'日本語');set('edition',w(pro?'pro':'demo'))
}
Object.assign(wording,{
 self:['As source','元のまま'],same:['Using the source tempo. Open a re-export in section 04 to check timing.','元のテンポを使います。04 で再出力した MIDI の時刻を照合できます。'],sameTrial:['Source tempo. Try an import below.','元のテンポで読み込みを試算できます。'],writePP:['Write PPQ','出力 PPQ を指定'],ppNote:['Auto, or type 1–32767. Exact beat and tempo positions required.','空欄は自動。1～32767 で拍とテンポ位置を正確に保てる値を指定。'],
 recheck:['04   /   Check after import','04   /   読み込み後の確認'],recheckNote:['Export again from your DAW. Match the same tracks and messages, in order.','DAW からもう一度書き出し、同じ順のトラックとイベントを照合します。'],
 retOpen:['Open returned MIDI','再出力 MIDI を開く'],retTrial:['Open a re-export in Pro','再出力ファイルの照合は Pro 版で'],
 model:['Simulate import','読み込みを試算'],noCheck:['Choose a test','条件を選択'],ignore:['Skip tempo map · 120 BPM','テンポを無視 · 120 BPM'],
 clearCheck:['Clear check','照合を閉じる'],jumpFlag:['Show largest risk','要確認の最大差へ'],onlyFlags:['Review flags','要確認を一覧表示'],zipNote:['Export keeps the written MIDI unchanged.','照合で変換結果は変更されません。'],checkOnly:['↓  Report only','↓ 照合表のみ保存'],
 flagRows:['Import flags','照合で要確認'],received:['Check (s)','照合 (秒)'],taking:['Opening returned MIDI…','再出力 MIDI を開いています…'],simulated:['Simulation','試算'],actual:['Returned file','再出力ファイル'],
 compared:['Events checked','照合イベント'],flagged:['Review','要確認'],peakCheck:['Peak vs aim','目標との差・最大'],merge:['At merged positions','位置が合流'],returnLane:['Import check','照合した時刻'],
 noMap:['No explicit tempo in the return. Used 120 BPM.','テンポ指定なし。120 BPM として照合。'],mapDifferent:['Tempo map differs.','テンポマップに差があります。'],
 skipped:['Unmatched tracks','照合対象外のトラック'],trackChange:['Track count changed. Restore the original layout.','トラック数が異なります。元のトラック構成で書き出してください。'],
 mismatch:['Messages or counts differ.','イベント内容・順序・件数に違いがあります。'],skipLabel:['Skipped','対象外'],
 clean:['No flags on the checked events.','照合したイベントに警告はありません。'],noRows:['No comparable events.','比較できるイベントがありません。'],
 overBudget:['Over tolerance','許容誤差超過'],offGrid:['Beat changed','拍位置に差'],coalesce:['Merged tick','同一 tick へ合流'],vsAim:['Check vs aim ','目標との差 '],
 auditTip:['Aim is the original time for Time and the written time for Beat. Only channel messages and text, lyric, marker or cue events are checked.','秒固定は元時刻、拍固定は出力時刻と比較。チャンネルメッセージとテキスト、歌詞、マーカー、キューが対象。'],
 wrongResolution:['Use Auto or enter an integer from 1 to 32767.','自動または 1～32767 の整数を入力してください。'],
 badCheck:['Unable to check this file. ','照合できません。 '],
 useRounded:['Simulated ticks round to nearest. Last tempo at each tick wins.','各位置を最も近い tick に丸め、同じ tick のテンポは最後を採用。'],
 checkExport:['↓  Export MIDI + checks','↓  MIDI と照合結果を保存']
})
