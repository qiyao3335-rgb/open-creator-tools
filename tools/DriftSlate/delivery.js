function report(m){
 const meta=w=>({frames:w.count,rate:w.rate,channels:w.channels,bits:w.bits,measuredChannel:w.channel+1})
 const {a,b,issue,points,verify,hint,offset,ppm,invert,map}=m
 const evidence=[...points,...verify].sort((x,y)=>x.nominal-y.nominal)
 const summary={tool:'DriftSlate',version:'1.1',status:issue||'passed',A:meta(a),B:meta(b),roughBminusA_s:hint,
  companions:m.extras.map((x,i)=>({slot:i+1,channels:x.channels,bits:x.bits,bwfCompared:b.stamp!==null&&x.stamp!==null})),
  mapping:'B seconds = A seconds * (1 + ppm / 1000000) + offset_s',offset_s:offset,ppm,
  oppositePolarity:invert,outputNonPaddedFrames:map?[map.lo,map.hi]:undefined,
  test:'17 discovery windows and up to 16 separate checks on corrected excerpts. 2 ms tolerance. Where overlap is present in the report, a separate local scan also ran. Brief or unclear changes can be missed.',
  evidence}
 const rows=['set,A_center_s,usable,correlation,runner_up,B_minus_A_ms,residual_ms']
 for(const p of evidence){
  const original=p.kind==='fit',actual=p.ok&&original?p.delta*1000:''
  const err=p.ok?(original?(map?(p.delta-offset-p.t*ppm/1e6)*1000:''):p.delta*1000):''
  rows.push([p.kind,p.t.toFixed(6),+p.ok,(p.score*p.coarseSign).toFixed(5),p.second.toFixed(5),actual===''?'':actual.toFixed(5),err===''?'':err.toFixed(5)].join(','))
 }
 return {summary,csv:utf.encode('\ufeff'+rows.join('\r\n')+'\r\n')}
}
async function delivery(m,practice,withAudio,gain,tick=()=>{}){
 const {a,b,map}=m,{summary,csv}=report(m),files=new Map()
 summary.practice=practice
 if(withAudio){
  check(!m.issue&&map&&m.sweep&&!m.sweep.blocked&&(gain===0||gain===-3),'blocked')
  const takes=[b,...m.extras]
  summary.output=[]
  for(const [slot,track] of takes.entries()){
  const head=header(a.count,a.rate,track.channels),chunks=[head],scale=10**(gain/20)
  let crc=crc32(head),peak=0,size=a.count*3*track.channels
  for(let i=0;i<a.count;){
   tick(i+slot*a.count,a.count*takes.length)
   const n=Math.min(a.count-i,131072)
   const out=await render(track,map,i,n)
   for(let j=0;j<out.length;j++)peak=Math.max(peak,Math.abs(out[j]*scale))
   const data=pcm(out,scale)
   crc=crc32(data,crc);chunks.push(new Blob([data]));i+=n
  }
  if(size%2){const pad=new Uint8Array(1);crc=crc32(pad,crc);chunks.push(pad)}
  tick(a.count*(slot+1),a.count*takes.length)
  const blob=new Blob(chunks)
  check(blob.size===44+size+size%2,'truncated')
  const name=(practice?'practice-':'')+(slot?'ISO-0'+slot:'B')+'-aligned.wav'
  files.set(name,{blob,crc,length:blob.size})
  summary.output.push({name,rate:a.rate,frames:a.count,channels:track.channels,bits:24,gain_dB:gain,peak,frameRange:'zero based, end exclusive'})
  }
 }
 if(m.sweep){
  const local=exportSweep(m)
  summary.overlap=local.audit
  files.set('overlap.csv',local.csv)
  if(local.labels)files.set('review-labels.txt',local.labels)
 }
 files.set('windows.csv',csv)
 files.set('clock.json',utf.encode(JSON.stringify(summary,null,2)+'\n'))
 files.set('READ-ME.txt',utf.encode('DriftSlate 1.1 · '+(practice?'PRACTICE / 練習':'WAV')+'\n'+
   (withAudio?'Place this copy of B at the very start of A. Place every ISO at the same point. Do not mix the guide and isolated channels twice. Its gain in dB is '+gain+'. Keep the original files.\nB と個別トラックのコピーを A の先頭に置き、ガイド音声と個別トラックの二重再生を避けてください。原本を保管してください。':'Report only. No audio.\nレポートのみ。音声を含みません。')+
   (m.sweep?'\nCheck overlap.csv on the A timeline. If present, review-labels.txt contains tab-delimited review ranges for Audacity. Positions are approximate.\noverlap.csv は A 基準です。review-labels.txt がある場合は Audacity のラベルとして読み込めます。境界は目安です。':'')+
   '\nThe end frame in outputNonPaddedFrames is exclusive. Files contain no source names. Check the whole recording and keep Guide.txt.\n一部区間での確認です。全編を試聴してください。詳細は Guide.txt に記載しています。'))
 return zip(files)
}
