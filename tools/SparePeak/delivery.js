const Delivery=(()=>{
 const {check,put}=AudioIO
 function header(frames,rate,floating){
  const off=floating?58:44,width=floating?4:3,n=frames*width,b=new Uint8Array(off),d=new DataView(b.buffer)
  const u=(i,v)=>d.setUint16(i,v,true),w=(i,v)=>d.setUint32(i,v,true)
  put(d,0,'RIFF');w(4,off+n+(n&1)-8);put(d,8,'WAVEfmt ');w(16,floating?18:16)
  u(20,floating?3:1);u(22,1);w(24,rate);w(28,rate*width);u(32,width);u(34,width*8)
  if(floating){u(36,0);put(d,38,'fact');w(42,4);w(46,frames)}
  put(d,off-8,'data');w(off-4,n)
  return b
 }
 async function wave(m,format,notify){
  const floating=format!=='pcm24',delta=format==='delta'
  const factor=floating?1:Splice.scale(m),hash=Splice.hasher(m)
  const parts=[]
  let crc=0
  const add=p=>{parts.push(new Blob([p]));crc=crc32(p,crc)}
  add(header(m.frames,m.rate,floating))
  for(let start=0;start<m.frames;start+=Splice.block){
   const end=Math.min(start+Splice.block,m.frames),origin=Math.max(0,start-m.reach)
   const track={add(a,bytes){hash.add(a,bytes.subarray((start-origin)*a.step,(end-origin)*a.step))}}
   const {x,y}=await Splice.read(m,origin,Math.min(m.frames,end+m.reach),track)
   const z=Splice.render(m,x,y,origin,start,end)
   const buf=new Uint8Array(z.length*(floating?4:3)),v=new DataView(buf.buffer)
   for(let i=0;i<z.length;i++){
    const s=(delta?z[i]-x[start-origin+i]:z[i])*factor
    check(Number.isFinite(s)&&Math.abs(s)<=(floating?16:.891252),'changed')
    if(floating)v.setFloat32(i*4,s,true)
    else{
     const p=Math.round(s*8388608);buf[i*3]=p;buf[i*3+1]=p>>8;buf[i*3+2]=p>>16
    }
   }
   add(buf);notify(end/m.frames)
  }
  check(hash.key()===m.key,'changed')
  if(!floating&&m.frames%2)add(Uint8Array.of(0))
  const blob=new Blob(parts,{type:'audio/wav'})
  return {blob,length:blob.size,crc}
 }
 function settings(m){
  return {frames:m.frames,rate:m.rate,hot:m.hot,floor:m.floor,run:m.run,pcmCRC:m.key}
 }
 function report(m,format,practice){
  check(['pcm24','float32','delta','log'].includes(format),'setting')
  const enabled=m.events.filter(e=>e.on&&e.reason==='ok').length
  check(format==='log'||enabled>0,'none')
  const gain=format==='pcm24'?Splice.scale(m):format!=='log'?1:null
  const info={schema:'sparepeak/2',version:'1.1',practice,...settings(m),format,gain,enabled,fadeSamples:m.fade,events:m.events.map(e=>({...e}))}
  const fields=['start','end','left','right','rails','runs','reason','on','d','gain','dc','corr','recovery','error','peak','mode','changed','protected','fadeOK','worst','edgeError','seen','railLevel']
  const rows=['event,start_s,end_s,clip_start,clip_end,fade_start,fade_end,rail_samples,runs,reason,enabled,backup_lag_samples,slope,intercept,abs_corr,above_rail_share,relative_error,patch_peak,mode,proposed_changes,protected_in_window,fade_allowed,max_nonrail_difference,max_boundary_difference,rail_hits,rail_level']
  const sec=i=>(i/m.rate).toFixed(8)
  m.events.forEach((e,i)=>rows.push([i+1,sec(e.start),sec(e.end),...fields.map(k=>e[k]??'')].join(',')))
  const labels=m.events.map((e,i)=>[sec(e.left),sec(e.right),'SP '+String(i+1).padStart(3,'0')+' '+(e.reason!=='ok'?'LOCKED '+e.reason:e.on?'ON '+e.mode:'OFF')].join('\t'))
  const note=[
   'SparePeak 1.1 / '+(practice?'Synthetic practice for evaluation':'Local WAV pair'),
   enabled+' of '+m.events.length+' windows enabled. '+(format==='log'?'Review only. No audio included.':'Mono '+format+' at '+m.rate+' Hz, '+m.frames+' frames. Whole-file multiplier '+gain+'.'),
   'Main = '+(m.hot?'right / second':'left / first')+'. Zero-based positions in samples. End points are exclusive.',
   'At sample i, the estimate is slope * backup[i + backup_lag_samples] + intercept. A negative slope reverses polarity.',
   'Peaks mode changes only matching rail samples with a stronger same-sign estimate. Fade mode blends the whole interval with 6 ms outer fades. OFF and LOCKED keep the main before whole-file gain.',
   'Counts are proposals before quantization or whole-file gain. Audacity-labels.txt marks review windows, including OFF and LOCKED, from time zero.',
   format==='delta'?'DELTA ONLY. Add this float mono signal once to the unscaled main channel at zero offset and unity gain. It is not the finished take. Do not add to a repaired file.':'For DAW handoff, start at sample zero of the original take.',
   'A float file can exceed 0 dBFS. Lower the level before playback or integer conversion. PCM24 uses a sample ceiling, not true peak limiting.',
   'Open both original channels again with the same scan settings to reload session.json in Pro. No input names or audio are inside this JSON.',
   'Events are flat-top candidates only. Listen and check the final mix. Input metadata and timecode are not copied.',
   '有効な区間 '+enabled+' / '+m.events.length+'。出力 '+format+'。時刻は元の WAV の先頭から。サンプル番号は 0 から始まり、終了位置を含みません。',
   'ピークのみでは同じ方向に伸びる上限付近のサンプルだけを補正。区間全体では前後 6 ms でつなぎます。採用しない箇所には全体ゲインだけが適用されます。',
   '変更数は量子化と全体ゲイン適用前の提案値。Audacity-labels.txt は採用しない区間も含む確認用の範囲です。',
   format==='delta'?'差分のみの float モノラルです。元のメイン 1ch に同じ先頭位置・等倍で 1 回だけ足してください。補正後の音には足さないでください。':'元ファイルの先頭に合わせて配置してください。',
   'float32 は 0 dBFS を超える場合があります。再生前にレベルを下げてください。PCM24 はサンプルピーク基準です。タイムコードなどのメタデータは引き継ぎません。',
   'Pro で同じ元音声と検出条件を開き、session.json を読み込むと採用区間を復元できます。'
  ]
  return new Map([['session.json',utf.encode(JSON.stringify(info,null,2))],['windows.csv',utf.encode(rows.join('\r\n')+'\r\n')],['Readme.txt',utf.encode(note.join('\r\n'))],['Audacity-labels.txt',utf.encode(labels.length?labels.join('\r\n')+'\r\n':'')]])
 }
 async function build(m,format,practice,notify=()=>{}){
  const entries=report(m,format,practice)
  if(format!=='log')entries.set('SparePeak-'+format+'.wav',await wave(m,format,notify))
  return zip(entries)
 }
 function restore(m,r,practice){
  check(r&&['sparepeak/1','sparepeak/2'].includes(r.schema)&&r.practice===practice,'session')
  const legacy=r.schema==='sparepeak/1'
  for(const [k,v] of Object.entries(settings(m)))check(r[k]===v,'mismatch')
  check(Array.isArray(r.events)&&r.events.length===m.events.length,'mismatch')
  const use=r.events.map((row,i)=>{
   const e=m.events[i]
   check(row&&row.start===e.start&&row.end===e.end&&row.reason===e.reason,'mismatch')
   check(typeof row.on==='boolean'&&(!row.on||e.reason==='ok'),'session')
   const mode=e.reason!=='ok'?null:legacy?(row.on?'fade':'peaks'):row.mode
   if(e.reason==='ok'){
    check(mode==='peaks'||mode==='fade','session')
    check(mode!=='fade'||e.fadeOK,'unsafe')
   }
   return {on:row.on,mode}
  })
  m.events.forEach((e,i)=>{
   if(use[i].mode)Splice.choose(e,use[i].mode)
   e.on=use[i].on
  })
 }
 return {header,build,restore,report}
})()
