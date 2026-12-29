'use strict'
function readWave(b,name){
 check(b.length>=44&&b.length<=CAP,'wave')
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength)
 const id=k=>String.fromCharCode(...b.subarray(k,k+4)),u=i=>v.getUint32(i,true),s=i=>v.getUint16(i,true)
 check(id(0)==='RIFF'&&id(8)==='WAVE'&&u(4)+8===b.length,'wave')
 let fmt=null,data=null,i=12,nc=0,ref=null,bv=null
 while(i<b.length){
  check(i+8<=b.length&&++nc<10000,'wave')
  const key=id(i),n=u(i+4),pos=i+8
  i=pos+n+n%2;check(i<=b.length,'wave')
  if(key==='fmt '){
   const tag=n>=16?s(pos):0
   check(!fmt&&!data&&((n===16||n===18&&s(pos+16)===0)&&tag===1||n===40&&tag===65534&&s(pos+16)===22),'pcm')
   const ch=s(pos+2),sr=u(pos+4),bits=s(pos+14),block=s(pos+12)
   check([1,2].includes(ch)&&[16,24].includes(bits)&&[44100,48000,96000].includes(sr)&&block===ch*bits/8&&u(pos+8)===block*sr,'pcm')
   if(tag===65534){
    const pcmID=[1,0,0,0,0,0,16,0,128,0,0,170,0,56,155,113]
    check(pcmID.every((a,j)=>a===b[pos+24+j])&&s(pos+18)===bits&&[0,ch===1?4:3].includes(u(pos+20)),'pcm')
   }
   fmt={ch,sr,bits,block}
  }else if(key==='bext'){
   if(ref!==null||n<602){ref='invalid';bv='invalid'}
   else{
    bv=s(pos+346)
    const value=u(pos+338)+u(pos+342)*4294967296
    ref=bv<=2&&Number.isSafeInteger(value)?value:'invalid'
   }
  }else if(key==='data'){
   check(fmt&&!data&&n&&n%fmt.block===0,'wave');data=b.subarray(pos,pos+n)
  }else check(key!=='wavl'&&key!=='slnt'&&!(key==='LIST'&&n>=4&&id(pos)==='wavl'),'wave')
 }
 check(fmt&&data,'wave')
 return {...fmt,name,data,n:data.length/fmt.block,ref,bv}
}
function container(w,size,stamp=null){
 const pos=stamp===null?36:646,raw=new Uint8Array(pos+8+size+(size&1)),v=new DataView(raw.buffer)
 const key=(i,s)=>raw.set(utf.encode(s),i),set=(i,n)=>v.setUint32(i,n,true),s=(i,n)=>v.setUint16(i,n,true)
 key(0,'RIFF');set(4,raw.length-8);key(8,'WAVEfmt ');set(16,16);s(20,1);s(22,w.ch)
 set(24,w.sr);set(28,w.sr*w.block);s(32,w.block);s(34,w.bits)
 if(stamp!==null){
  check(Number.isSafeInteger(stamp)&&stamp>=0&&stamp+size/w.block<=w.sr*86400,'midnight')
  // Minimal v0 bext timing chunk. All source metadata and identifiers stay out.
  key(36,'bext');set(40,602);key(44,'CutFerry guide');key(44+256,'CutFerry')
  set(44+338,stamp%4294967296);set(44+342,Math.floor(stamp/4294967296))
 }
 key(pos,'data');set(pos+4,size)
 return {raw,payload:raw.subarray(pos+8,pos+8+size)}
}
function wave(w,data,stamp=null){
 const packet=container(w,data.length,stamp)
 packet.payload.set(data)
 return packet.raw
}
function signed(bytes,i,k){
 return k===2?(bytes[i]|bytes[i+1]<<8)<<16>>16:(bytes[i]|bytes[i+1]<<8|bytes[i+2]<<16)<<8>>8
}
function pcm(a,i,k,v){
 a[i]=v;a[i+1]=v>>8;if(k===3)a[i+2]=v>>16
}
function splice(m,w,fade,lo=0,hi=m.size,preview=false,dry=false,target=null){
 check(preview||totals(m).wait===0,'resolve')
 check(lo>=0&&hi<=m.size&&lo<hi,'range')
 const B=w.block,k=w.bits/8,res=target||new Uint8Array((hi-lo)*B)
 check(res.length===(hi-lo)*B&&res.buffer!==w.data.buffer,'range')
 for(const g of runs(m,fade,dry)){
  if(g.old===null)continue
  const from=Math.max(lo,g.to),to=Math.min(hi,g.to+g.count)
  if(from>=to)continue
  const a=g.from+from-g.to
  res.set(w.data.subarray(a*B,(a+to-from)*B),(from-lo)*B)
  function edge(first,n,reverse){
   for(let j=Math.max(first,from);j<Math.min(first+n,to);j++){
    const q=reverse?first+n-1-j:j-first,gain=q/Math.max(1,n-1)
    for(let i=(j-lo)*B;i<(j-lo+1)*B;i+=k)pcm(res,i,k,Math.round(signed(res,i,k)*gain))
   }
  }
  if(g.left)edge(g.to,g.left,false)
  if(g.right)edge(g.to+g.count-g.right,g.right,true)
 }
 return res
}
function alignmentCSV(m,stamp){
 const rows=[['guide','input_mode','fps','tc_mode','hz','bext_version','input_reference','file_samples','trim_lead','unused_tail','a_start','a_start_sample','b_start','b_start_sample','guide_samples','writes_bext']]
 for(const [i,w]of m.waves.entries())rows.push([i+1,m.clock,parseFloat(m.fps),isDF(m.fps)?'DF':'NDF',w.sr,w.bv,w.ref,w.originalN,w.trim,w.n-m.need,tc(m.origin,m.fps),m.baseA,tc(m.start,m.fps),m.baseB,m.size,stamp?1:0])
 return rows.map(r=>r.join(',')).join('\r\n')+'\r\n'
}
function output(m,fade,names=false,stamp=false,seams=false){
 check(totals(m).wait===0,'resolve')
 const data=handoff(m,fade,names)
 if(stamp)check(m.canStamp,'midnight')
 if(m.hasRef||m.clock!=='check'||stamp||isDF(m.fps))data.set('alignment.csv',utf.encode(alignmentCSV(m,stamp)))
 if(seams)data.set('joins.csv',utf.encode(joinReport(m,fade)))
 let note=`CutFerry 1.1  |  Review guides / 確認用
Input WAV start / 旧音声の先頭   ${tc(m.origin,m.fps)}
Place guides at / 新版配置位置   ${tc(m.start,m.fps)}  —  ${tc(m.end,m.fps)} exclusive
${displayRate(m.fps)}  ·  ${m.sr} Hz  ·  ${m.size} samples/channel  ·  ${fade} ms default edge ramps · ${m.blocks.filter(b=>b.ramp!=null).length} local overrides / 個別設定
Match / 照合  ${m.mode}  ·  Silence / 無音  ${totals(m).silent} frames
Shortest old tail / 旧音声の最短余り  ${m.extra} samples
Alignment / 位置合わせ  ${m.clock} · ${m.clock==='bwf'?'midnight sample clock / 午前 0 時基準':m.clock==='manual'?'input timestamps ignored / 時刻情報を無視':'aligned starts / 先頭揃え'}
Guide bext / ガイド時刻  ${stamp?m.baseB+' samples since midnight / 午前 0 時からのサンプル数':'off'}

`
 for(const [i,w] of m.waves.entries()){
  const k='guide-'+pad(i+1)+'.wav'
  const packet=container(w,m.size*w.block,stamp?m.baseB:null)
  splice(m,w,fade,0,m.size,false,false,packet.payload)
  data.set(k,packet.raw)
  note+=k+' = input '+(i+1)+' · '+w.bits+' bit · '+w.ch+' ch\n'
 }
 note+=`
Each guide follows the input list order. Source names are omitted unless sources.txt was requested. Import regions.txt as Audacity labels at the start of the guide. Check every join and muted span, especially music, tails and sound bridges. Rebuild these by ear in your original mix session.
See cut-map.csv for actual fade lengths. Adjacent source audio stays contiguous. At fractional boundaries a run may trim (-1) or pad (+1) one sample at the end. Times use the selected frame numbering. Semicolons mark drop frame. Sample indices start at zero. Original WAV metadata is omitted.
ガイドの番号は入力順です。regions.txt はガイド先頭をゼロとするラベルです。音楽、残響、音の先行・延長、無音区間を必ず確認してください。フェードの長さは cut-map.csv に記載。連続する旧音声はまとめて配置し、端数が出た場合は末尾で 1 サンプル削除または無音を追加します。元 WAV のメタデータは含みません。`
 data.set('Readme.txt',utf.encode(note))
 return zip(data)
}
