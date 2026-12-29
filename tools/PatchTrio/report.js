'use strict';
const Report=(()=>{
 const {check,M,bytesOf,digest}=Intake;
 const label={
  both:['Both changed','双方で変更'],collision:['Check identity','対応を確認'],local:['Local edits','手元のみ変更'],unknown:['No baseline match','旧版と照合不可'],removed:['Out of release','新版に含まれず'],missing:['Not found locally','手元に見当たらず'],move:['Path change','パス変更'],vendor:['Release edit','配布側で変更'],added:['New entry','新規'],equal:['Same result','一致'],
  newId:['ID changed at path','同じ場所の ID 変更'],occupied:['Different local ID','手元の ID が異なる'],noId:['No usable local ID','手元の ID 不明'],duplicateGuid:['Multiple local matches','手元に同じ ID が複数'],casePair:['Sidecar spelling differs','メタファイルの表記差'],brokenPair:['Missing file or folder conflict','片方のみ存在・フォルダ競合']
 };
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const cell=v=>v==null?'':typeof v==='number'?String(v):'"'+(/^[\s\ufeff]*[+@=−\-＝＋＠－]/u.test(v)?"'":'')+String(v).replaceAll('"','""')+'"';
 const csv=lines=>utf.encode('\ufeff'+lines.map(values=>values.map(cell).join(',')).join('\r\n')+'\r\n');
 const object=v=>v?{guid:v.id,path:v.path,assetBytes:v.body?.bytes??null,assetSHA256:v.body?.hash??null,metaBytes:v.meta?.bytes??null,metaSHA256:v.meta?.hash??null}:null;
 const limit=256*M,pairs=2048;
 function selection(s,paths){
  const selected=[...new Set(paths)].sort();let bytes=0;
  const files=selected.map(p=>{
   const v=s.eligible.get(p);check(v&&!Compare.eligibility(v),'incompletePair',p);bytes+=v.body.bytes+v.meta.bytes;return v
  });
  return {files,bytes,over:files.length>pairs||bytes>limit}
 }
 // Counts-only export is assembled from a fixed numeric schema, never by
 // editing or stripping the private report. Keep all input strings out.
 function summaryRows(s,jp=false){
  const tr=(en,ja)=>jp?ja:en,c=Compare.info(s),a=s.audit?.counts,p=s.project?.stats;
  const vals=[],add=(k,en,ja,n)=>{check(n===null||Number.isSafeInteger(n)&&n>=0,'unknownError');vals.push([k,tr(en,ja),n])};
  add('all','Package files by GUID','比較対象のファイル GUID',c.all);
  add('review','Flagged for review','要確認のファイル',c.review);
  for(const k of ['both','collision','local','unknown','removed','missing','move','vendor','added','equal'])add(k,...label[k],c[k]||0);
  add('unreadable_meta','Unreadable local IDs','手元で ID を読めないメタデータ',p?.badMeta??null);
  add('scanned','Local text files scanned','検索したテキストファイル',a?p.scanned:null);
  add('skipped','Eligible files skipped','検索を省略した対象ファイル',a?p.omitted:null);
  add('unique','Distinct referenced IDs','参照先 ID の種類',a?.unique??null);
  add('unmatched','No local ID match','手元に対応 ID なし',a?.unmatched??null);
  add('ambiguous','Multiple local matches','手元に同じ ID が複数',a?.ambiguous??null);
  add('orphan','Incomplete local pairs','手元のペアが不完全',a?.orphan??null);
  add('check','Reference IDs to check','確認する参照先 ID',a?.check??null);
  add('sources','Files citing those IDs','上の ID を参照するファイル',a?.sources??null);
  return vals
 }
 function summary(s,jp=false,practice=false){
  const tr=(en,ja)=>jp?ja:en;
  const mode=s.project?s.old?'trio':'pair':'releases',scan=s.audit?'scanned':'not_run',kind=practice?'practice':'user';
  const title=tr('Counts only','件数のみ'),status=tr('Reference scan','参照検索')+' · '+(s.audit?tr('Run','実行済み'):tr('Not run','未実施'));
  const note=tr('Whole comparison. Counts may overlap. A dash means unavailable. Unmatched IDs may refer to packages or built-in resources outside the selected folder. Verify in Unity.','全体の集計です。項目には重複があります。横線はデータなしを示します。照合できない ID には外部パッケージや組み込みリソースも含まれ得ます。Unity で確認してください。');
  const rows=summaryRows(s,jp);
  const head='<h1>PatchTrio · '+title+'</h1><p>'+kind+' / '+mode+' / '+status+'</p>';
  const html='<!doctype html><html lang="'+(jp?'ja':'en')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;"><title>PatchTrio · '+title+'</title><style>body{font:15px/1.45 system-ui;color:#1c253f;margin:3% auto;padding:0 4%;max-width:660px}h1{font-size:24px}table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid #ccdaef;padding:6px 10px}td{text-align:right;font-weight:700;color:#194caf}tr:nth-child(odd){background:#f0f6ff}p{color:#455674}</style>'+head+'<table>'+rows.map(([,name,v])=>'<tr><th>'+esc(name)+'</th><td>'+(v??'—')+'</td></tr>').join('')+'</table><p>'+note+'</p></html>';
  return new Map([['counts.html',utf.encode(html)],['counts.csv',csv([['source','mode','scan','metric','count'],...rows.map(([k,,n])=>[kind,mode,scan,k,n])])]])
 }
 function report(s,paths=[],jp=false){
  const picked=selection(s,paths),marked=new Set(picked.files.map(v=>v.path)),p=s.project;
  const counts=Compare.info(s);
  const out=new Map(),rows=[],print=[];
  const review=[['reviewed','status','guid','previous_path','local_by_id','next_path','file_verdict','meta_verdict','changed_local','changed_release','path_change','identity_flags','direct_text_refs','local_candidates','marked_local_paths']];
  const refs=[['guid','depth','local_referring_paths_nearest_first','sample_truncated']];
  const tr=(a,b)=>jp?b:a;
  const pathsText=v=>v?.path||'—';
  for(const r of s.rows){
   const impacts=Compare.chains(s,r.id,12),candidates=r.localFiles.map(v=>v.path),chosen=candidates.filter(p=>marked.has(p));
   rows.push({id:r.id,status:r.kind,review:r.hold,identity:r.conflicts,moved:r.moved,body:r.bodyMode,sidecar:r.metaMode,
    previous:object(r.a),localByID:object(r.l),incoming:object(r.b),localCandidates:r.localFiles.map(object),pathsMarked:chosen,directTextReferences:s.audit?r.direct:null,referenceSample:impacts.paths,moreReferences:impacts.more});
   review.push(['',r.kind,r.id,r.a?.path,r.l?.path,r.b?.path,r.bodyMode,r.metaMode,+r.localChanged,+r.vendorChanged,+r.moved,r.conflicts.join(' '),p?.stats.scan?r.direct:'',candidates.join(' | '),chosen.join(' | ')]);
   for(const path of impacts.paths)refs.push([r.id,path.length,path.join(' ← '),+impacts.more]);
   const note=[...r.conflicts.map(x=>label[x][+jp]),r.moved?label.move[+jp]:'',r.metaDiff?tr('Metadata differs','メタデータに差あり'):''].filter(Boolean).join(' · ');
   print.push('<tr><td><strong>'+esc(label[r.kind][+jp])+'</strong><br>'+esc(note)+'<small>'+r.id+'</small></td><td>'+esc(pathsText(r.a))+'</td><td>'+esc(candidates.join(' / ')||'—')+(chosen.length?'<strong> ◆</strong>':'')+'</td><td>'+esc(pathsText(r.b))+'</td><td>'+(p?.stats.scan?r.direct:'—')+'</td></tr>')
  }
  const data={format:'PatchTrio-1',mode:s.mode,previous:s.old?.name||null,incoming:s.update.name,stats:p?.stats||null,unreadableMetaSample:p?.warnings||[],
    counts,referenceAudit:s.audit?{...s.audit.counts,exported:Math.min(5000,s.audit.issues.length)}:null,marked:[...marked],rows};
  const h=tr('Update review','更新前の確認表');
  const caution=tr('One row per package file GUID. Local candidates include other IDs at the same path. ◆ marks a selection, not a completed backup. No import was performed. A difference can be an editor rewrite. Review in a copy of your project.','1 行はパッケージ内のファイル GUID 1 件です。同一パスの別 ID も手元の候補に含みます。◆ は選択印です。バックアップの完了を意味しません。インポートは行いません。自動再保存による差も含みます。プロジェクトのコピーで確認してください。');
  const scopeInfo=p?tr('Local files compared','照合した手元ファイル')+' '+p.stats.checked+' · '+tr('Unreadable IDs','ID 不明')+' '+p.stats.badMeta+' · '+tr('Text files scanned / skipped','テキスト検索済み／対象外')+' '+p.stats.scanned+' / '+p.stats.omitted:'';
  const info=scopeInfo+' · '+(s.audit?tr('Reference IDs to check','確認する参照先 ID')+' '+s.audit.counts.check+' / '+s.audit.counts.unique+' · reference-check.csv':tr('Reference scan not run','参照検索は未実施'));
  const title=tr('Previous','旧版')+'  '+(data.previous||'—')+'   →   '+tr('Incoming','新版')+'  '+data.incoming;
  const headings=[tr('Finding','判定'),tr('Previous','旧版'),tr('Local candidates','手元の候補'),tr('Incoming','新版'),tr('Direct refs','直接参照')];
  const html='<!doctype html><html lang="'+(jp?'ja':'en')+'"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;;style-src &#39;unsafe-inline&#39;"><title>PatchTrio · '+h+'</title><style>body{margin:32px;color:#1c253f;font:14px/1.55 system-ui,sans-serif}td,th{padding:10px;text-align:left;border:1px solid #ccd4de;vertical-align:top;overflow-wrap:anywhere}th{background:#e6eefb}table{border-collapse:collapse;table-layout:fixed;width:100%}td:last-child,th:last-child{width:7%}small{display:block;font:11px monospace;color:#5f6980;margin-top:5px}tr{break-inside:avoid}strong{color:#1854b2}</style><h1>PatchTrio · '+h+'</h1><h3>'+esc(title)+'</h3><p>'+esc(caution)+'</p><p>'+esc(info)+'</p><table><thead><tr>'+headings.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+print.join('')+'</tbody></table></html>';
  out.set('review.html',utf.encode(html));out.set('review.csv',csv(review));out.set('reference-sample.csv',csv(refs));
  if(s.audit)out.set('reference-check.csv',csv([['target_guid','local_issue','package_files','local_meta_count','referring_file_count','example_source','truncated'],...s.audit.issues.slice(0,5000).map(v=>[v.id,v.reason,v.where,v.owners,v.direct,v.example,+(s.audit.issues.length>5000)])]));
  out.set('evidence.json',utf.encode(JSON.stringify(data,null,2)+'\n'));
  out.set('READ-ME.txt',utf.encode([
   'PatchTrio 1.1  /  Private comparison',
   'When enabled, reference-check.csv lists up to 5,000 distinct IDs with no local owner (unmatched), multiple owners (ambiguous) or an incomplete pair (orphan). One example source per ID. External or built-in targets may be absent. Verify in Unity before changing anything. Use Counts only to omit paths, IDs and hashes.',
   '参照検索時の reference-check.csv には対応なし、複数一致、ペア不備の ID を最大 5,000 件と参照元の例を収録します。組み込みや範囲外の ID は欠損とは限りません。Unity で再確認してください。パスや ID を含まない出力は「件数のみ」を選んでください。',
   'Open review.html or mark your decisions in a copy of review.csv. Actual content and metadata digests appear in evidence.json. No local assets are in this report. Paths and GUIDs may be private. Keep your full project backup.',
   'A row represents a file GUID found in either package. Ignore a blank side only after checking its meaning. Without a baseline we cannot attribute edits. Without Assets there is no local comparison. Out of release does not mean Unity deletes a file.',
   'Direct refs count local text matches only. The sample follows up to 3 hops, at most 12 paths per row. Binary data, code and oversized or unrecognized YAML are not searched. A zero is not proof of no dependency. See stats in evidence.json. A leading apostrophe can protect formula-like CSV text.',
   '',
   'review.html で確認し、review.csv のコピーに判断を記録できます。evidence.json は内容とメタデータの照合値です。このレポートには素材本体を含みません。パスや GUID の共有に注意し、別途プロジェクト全体を保管してください。',
   '旧版または新版のファイル GUID ごとに 1 行です。空欄の意味を確認してください。旧版がなければ変更元を特定できず、Assets がなければ手元との差は分かりません。新版に含まれない項目が削除されるとは限りません。',
   '直接参照はローカルの文字列一致です。例は最大 3 段、各行 12 経路まで。バイナリ、コード、大きいファイルや未認識の形式は調べません。0 件でも依存なしとは限りません。統計は evidence.json にあります。CSV では式のような文字列に引用符を付ける場合があります。',''
  ].join('\r\n')));
  return out
 }
 async function snapshot(s,paths,progress=()=>{}){
  const {files,bytes,over}=selection(s,paths);
  check(files.length,'choose');check(!over,'over');
  const out=new Map(),items=[];
  for(const [i,v] of files.entries()){
   for(const [tail,file,rec]of [['',v.bodyFile,v.body],['.meta',v.metaFile,v.meta]]){
    const b=await bytesOf(file),hash=await digest(b);
    check(hash===rec.hash&&b.length===rec.bytes,'changed',v.path);
    const path='LOCAL/'+v.path+tail;
    check(!out.has(path),'duplicatePath',path);out.set(path,b);
    items.push({path,sha256:hash,bytes:b.length,localGuid:v.id})
   }
   progress(i+1,files.length)
  }
  out.set('inventory.json',utf.encode(JSON.stringify({format:'PatchTrio-Local-1',pairs:files.length,bytes,items},null,2)+'\n'));
  out.set('PRIVATE.txt',utf.encode([
   'PRIVATE LOCAL COPY  /  PatchTrio 1.1',
   'This ZIP contains only the selected local files and their .meta sidecars. No package files were extracted. No parent folder metadata, project settings, dependencies, or unsaved edits are included.',
   'Keep a separate full project backup. Store securely. Do not distribute. Extract into a new folder outside the project. Compare manually in a disposable copy with Unity closed. Never restore over the live Assets tree or mix a sidecar with another asset.',
   '',
   '個人用の退避ファイルです。選択した手元のファイルと対になる .meta のみを収録し、配布パッケージからは取り出しません。親フォルダのメタデータ、プロジェクト設定、依存先一式、未保存の変更は含みません。',
   '別途プロジェクト全体をバックアップしてください。安全に保管し再配布しないでください。プロジェクト外に展開し、Unity を閉じた状態で使い捨てのコピーと手動で比較します。作業中の Assets に直接上書きせず、別の素材と .meta を混ぜないでください。',''
  ].join('\r\n')));
  return out
 }
 return {label,selection,report,summaryRows,summary,snapshot,limit,pairs,cell}
})();

