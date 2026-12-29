'use strict'
function reports(report,out,copies=null){
 const {rows,rate,ch,frames,stems}=report,files=new Map()
 const add=(k,v)=>files.set(k,utf.encode(v))
 const cell=x=>x==='-inf'?'"-inf"':typeof x==='number'?String(x):'"'+(/^[\s\ufeff]*[=+\-@＝＋－＠]/u.test(x)?"'":'')+String(x).replaceAll('"','""')+'"'
 function csv(name,head,lines){add(name,'\ufeff'+[head,...lines].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n')}
 const db=x=>Grid.db(x)??'-inf'
 const matrix=[],blocks=[],hints=[]
 for(const row of rows){
  const id=row.index+1
  matrix.push([id,row.actual.name,report.base.name,...row.route,report.thresholdDbfs,row.bad,row.blocks.length,row.peak,db(row.peak),db(row.rms),row.frame,row.channel,row.expectedPeak,row.actualPeak,row.otherMatches.map(v=>v+1).join(' ')])
  for(const [i,b] of row.blocks.entries()){
   blocks.push([id,i,b.start,b.end,b.start/rate,b.end/rate,b.peak,db(b.peak),db(b.rms),b.frame,b.channel,Number(b.over),b.hints.length])
   for(const h of b.hints)hints.push([id,i,b.start,b.end,h.stem+1,stems[h.stem].name,h.gain,h.share,b.hints.length>1?1:0])
  }
 }
 csv('versions.csv',['version','actual','anchor',...stems.map(s=>s.name),'threshold_dBFS','over_blocks','total_blocks','peak','peak_dBFS','rms_dBFS','peak_frame','peak_channel','expected_peak','actual_peak','other_matching_version_numbers'],matrix)
 csv('timeline.csv',['version','block','first_frame','end_exclusive','start_seconds','end_seconds','peak','peak_dBFS','rms_dBFS','peak_frame','peak_channel','over','candidate_count'],blocks)
 csv('candidates.csv',['version','block','first_frame','end_exclusive','stem','file','signed_multiplier','energy_fraction','multiple'],hints)
 const m=report.matching,assignments=[]
 for(const [i,line] of m.matrix.entries())for(const [j,c] of line.entries()){
  assignments.push([i+1,rows[i].actual.name,j+1,rows[j].actual.name,c.peak,db(c.peak),c.frame,c.channel,Number(c.peak===0),Number(c.within),Number(c.inComplete),Number(m.unique?.[i]===j),m.matched,m.count])
 }
 csv('assignments.csv',['source','source_name','plan','plan_label','peak','peak_dBFS','peak_frame','peak_channel','zero','within_limit','in_complete_mapping','unique_pair','max_paired','complete_mappings'],assignments)
 const audio=out?{version:out.row.index+1,mode:out.mode,file:'v'+(out.row.index+1)+'-'+out.mode+'.wav'}:null
 add('audit.json',JSON.stringify({...report,audio,reviewCopies:copies?.entries??null},null,2)+'\n')
 add('READ-ME.txt',[
  'MinusGrid 1.1  /  luojin     '+rate+' Hz   '+ch+' ch    '+frames+' frames',
  'Expected = anchor + sum of signed stem columns. Residual = actual minus expected. No gain matching, alignment, pan law or resampling.',
  'Peak gate on 250 ms blocks. A flagged block contains at least one sample above threshold. Frames are zero-based, end exclusive. CSV versions, stems and channels start at 1. JSON index, stem and otherMatches are zero-based. dBFS null or -inf means exact zero.',
  'A candidate is a single supplied stem explaining at least 95% of block residual energy by scalar projection with nonzero overlap on at least two different frames. Multiple hits are ambiguous. No hit does not rule a stem out. Similar sounds, compression, tiny offsets and reverb may all mislead. Listen and check the session.',
  'assignments.csv compares every delivery to every plan over the whole file. Within-limit pairs can still compete for the same plan. in_complete_mapping requires a one-to-one match of the entire set. unique_pair requires exactly one such mapping. Equal audio can be intentional.',
  'JSON matching indices are zero-based. Rows are files, columns are plans. same lists pairs with identical decoded samples. missing means no eligible file. shortages lists groups with too few files. reviewCopies source and target numbers start at 1.',
  'Only review/ contains renamed copies. Their file bytes, including embedded metadata and bit depth, stay unchanged. Confirm the intended names, routing and tags before delivery. Metrics refer to the original names.',
  'Optional 32-bit float WAV covers one complete version. Levels can exceed full scale. Use low monitor volume. No source metadata. Reports contain file names. Keep the originals.',
  '',
  '想定音 = 基準音源 + 符号付きステムの合計。差分 = 納品候補 − 想定音。音量・タイミングの補正やリサンプリングは行いません。',
  '250 ms ごとにピークを判定。フレームは 0 始まりで、終了位置は含みません。CSV の版・ステム番号とチャンネルは 1 始まり。JSON の index、stem、otherMatches は 0 始まりです。dBFS の null と -inf は完全なゼロです。',
  '区間の差分エネルギーを異なる 2 フレーム以上で差分と重なる単一ステムの定数倍で 95% 以上説明できるときに候補を表示します。複数候補や候補なしの場合もあります。類似音、圧縮、位置ずれ、残響の影響があるため必ず耳と元のセッションで確認してください。',
  'assignments.csv は全ファイルと全想定音の全長比較です。in_complete_mapping は全版を一対一で割り当てられる組に限り、unique_pair は割り当てが一通りの場合に限り 1 になります。同じ音が意図的な場合もあります。',
  'JSON の matching 内の番号は 0 始まりで、行がファイル、列が想定音です。same は復号した音が同じ組、missing は候補のない版、shortages は候補が足りない版の組です。reviewCopies の source と target は 1 始まりです。',
  'review/ のみ名前を変更したコピーです。内容・メタデータ・ビット深度は元のままです。納品前に設定・名前・タグを確認してください。測定結果は変更前の名前に対応します。',
  '任意の 32 bit float WAV は選んだ 1 版の全長です。フルスケールを超える場合があります。小さい音量で確認してください。メタ情報は引き継ぎません。レポートにはファイル名を含みます。原本を保管してください。'
 ].join('\r\n')+'\r\n')
 if(audio)files.set(audio.file,out.bytes)
 if(copies)for(const [path,data] of copies.parts)files.set(path,data)
 return files
}
