const Package=(()=>{
 const fmt=v=>Number(v.toFixed(5))
 const csv=rows=>utf.encode(rows.map(row=>row.join(',')).join('\r\n')+'\r\n')
 function report(result,example=false){
  const {s,best,reason,noise,proofState,proofMax}=result
  const rows=[['sheet','point','right_mm','down_mm','estimated_x_mm','estimated_y_mm','validation_x_mm','validation_y_mm','validation_distance_mm']]
  best.results.forEach((r,k)=>r.forEach((v,i)=>rows.push([k+1,'ABCDE'[i],...[...v.offset,...v.after,...v.validation,Math.hypot(...v.validation)].map(fmt)])))
  const lines=['RectoGauge 1.1  /  '+s.paper.toUpperCase()+'  /  '+s.flip+' edge',
   'State '+reason+'    Model '+best.kind+'    Sheets '+s.sheets.length,
   'Verification code '+Fit.proofId(result.proofKey)+(s.proof?'    Recorded code '+Fit.proofId(s.proofKey):''),
   'Paper check '+proofState+(proofMax!==null?'    Worst recorded '+fmt(proofMax)+' mm.':'    No check on paper was supplied.'),
   proofState==='miss'?'HOLD. Paper result outside tolerance. Recheck your printing conditions and test again.':
    proofState==='stale'?'HOLD. The record belongs to a different correction or print order. Measure a new verification sheet.':
    proofState==='pass'?'The recorded verification sheet was within tolerance. This is a single observation.':'Print a verification sheet with the same settings before printing a full batch.',
   'Observed maximum '+fmt(best.before)+' mm. Estimated maximum after correction '+fmt(best.after)+' mm.',
   'Validation maximum '+fmt(best.risk)+' mm. Goal '+s.goal+' mm. Largest difference across sheets '+fmt(noise)+' mm.',
   s.sheets.length>1?'Validation leaves one sheet out at a time. The center is never fitted.':'One sheet only. This estimate cannot test repeatability. The center is never fitted.',
   'Measurements are relative to front-side printed scales. Estimates assume the same printer, settings, paper and feed.',
   'Required original art inset at assumed nonprinting margin '+s.limit+' mm is about '+best.required+' mm. Actual content was not inspected.',
   'This profile stores raw baseline measurements. Never apply a second correction to an already corrected PDF.',
   'Keep the same printer settings and paper position. Use actual size, no scaling or automatic rotation. Check a proof on paper before a full run.',
   'The matrices in pages.csv are PDF [a b c d e f] in points, from the bottom left. Front content is unchanged but the PDF is rewritten.',
   'Print order '+s.pages+'. For odd backs, print BOTH test files in reverse order. For backs-only, use the same manual feed path.',
   'Front/back mapping in pages.csv uses source A and optional B, with one-based physical PDF page numbers. No filenames are stored in the table.',
   proofState==='miss'?'試し刷りが許容差を超えています。設定を確認して再測定してください。':proofState==='stale'?'補正または印刷順が異なるため有効な試し刷り結果ではありません。再確認してください。':
    proofState==='pass'?'記録した確認用紙は許容差内です。':'試し刷りは未記録です。',
   '予測値は測定条件が同じ場合の推定です。用紙や給紙で変動します。実際の印刷結果を保証しません。',
   '実際のサイズ、同じ綴じ方向で試し刷りを行ってください。補正済み PDF には再適用しないでください。']
  return new Map([['RectoGauge.json',utf.encode(JSON.stringify({...s,schema:'RectoGauge/1.1',hasProof:!!s.proof,example},null,2))],['readings.csv',csv(rows)],['Readme.txt',utf.encode(lines.join('\r\n'))]])
 }
 async function build(kind,s,bytes,example=false,options={},second=null,trial=0){
  const result=Fit.analyze(s),files=report(result,example)
  if(s.proof){
   const clean=result.s.proof
   const v=clean.map(([x,y],i)=>['ABCDE'[i],x,y,fmt(Math.hypot(x,y)),s.goal,result.proofState==='stale'?'stale':Math.hypot(x,y)<=s.goal+1e-8?'within':'outside'])
   files.set('Proof-readings.csv',csv([['point','right_mm','down_mm','distance_mm','tolerance_mm','result'],...v]))
   if(kind==='job')must(v.every(r=>r[5]==='within'),'hold')
  }
  if(kind==='report')return zip(files)
  must(kind==='sample'||kind==='job'||kind==='trial','invalid')
  must(kind==='trial'?Number.isInteger(trial)&&trial>0:trial===0,'trialRange')
  if(kind!=='sample')must(!example,'badProfile')
  must(result.canApply,'hold')
  if(kind==='sample'){
   s={...result.s,pages:'pairs'}
   delete s.proof;delete s.proofKey
   options={};second=null
   bytes=await Press.sample(s)
   if(result.s.pages!=='pairs')files.set('Sample-note.txt',utf.encode('Built-in sample always uses even pages for backs. The settings file retains your own page choice. / 付属の作例では偶数ページを裏面として処理します。設定ファイルには指定した選択が残ります。'))
   files.set('Sample-before.pdf',bytes)
  }
  const {content,rows,plan}=await Press.correct(bytes,kind==='sample'?Fit.analyze(s):result,options,second,trial)
  if(kind==='trial')return new Blob([content],{type:'application/pdf'})
  files.set('Sheet-map.txt',utf.encode([
   'RectoGauge 1.1  /  '+plan.layout+'  /  '+plan.sheets+' sheets',
   'A = primary PDF, B = separate backs. One-based physical pages. F = front, Bk = back.',
   'A は最初の PDF、B は別の裏面用 PDF。元のページは 1 始まりです。F は表、Bk は裏。',
   'Unused / 未使用   '+(plan.omitted.join(', ')||'-'),
   ...Array.from({length:plan.sheets},(_,j)=>'Sheet '+(j+1)+'   '+rows.filter(row=>row.sheet===j+1).map(row=>'PDF '+row.page+' = '+(row.back?'Bk ':'F ')+row.source+row.sourcePage).join('   /   '))
  ].join('\r\n')))
  files.set(kind==='job'?'Corrected.pdf':'Sample-after.pdf',content)
  files.set('Verify.pdf',await Press.targets(result.s,result.best.corr))
  files.set('pages.csv',csv([['page','corrected','width_pt','height_pt','a','b','c','d','e','f','sheet','source','source_page'],
   ...rows.map(r=>[r.page,r.back?1:0,fmt(r.w),fmt(r.h),...r.transform.map(v=>v.toFixed(10)),r.sheet,r.source,r.sourcePage])]))
  return zip(files)
 }
 return {report,build}
})()
