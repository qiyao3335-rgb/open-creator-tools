'use strict';
const Pack=(()=>{
 const {parse,patch,expect,int,validate,stem,safe,equal,MB}=Media;
 const MAX=48,srcLimit=160*MB,refLimit=320*MB;
 const rescale=(pair,from,to)=>pair.map(n=>Math.floor((n*to*2+from)/(2*from)));
 const same=(a,b)=>a!=null&&b!=null&&equal(a,b);
 function load(files){
  expect(Array.isArray(files)&&files.length&&files.length<=MAX,'packSize');
  const seen=new Set();let size=0;
  for(const {name,bytes} of files){
   expect(safe(name,'.ogg'),'oggName',name);const k=stem(name);
   expect(!seen.has(k),'nameConflict',name);seen.add(k);
   expect(bytes instanceof Uint8Array&&(size+=bytes.length)<=srcLimit,'packSize')
  }
  const docs=[],skips=[];
  for(const {name,bytes} of files){
   try{docs.push(parse(name,bytes))}catch(e){if(!e.code)throw e;skips.push({name,why:e.code})}
  }
  if(!docs.length)Media.abort(skips[0].why,skips[0].name);
  return {docs,skips}
 }
 function references(list){
  const refs=new Map();
  function accept(r){
   const k=stem(r.name);
   expect(!refs.has(k),'nameConflict',r.name);
   if(r.kind!=='TXT')expect(int(r.rate,8000,192000)&&int(r.total,1,192000*3600)&&validate(r,r.range),'bank',r.name);
   refs.set(k,r);expect(refs.size<=MAX,'refSize')
  }
  expect(list.length>0&&list.length<=MAX&&list.reduce((n,v)=>n+v.bytes.length,0)<=refLimit,'refSize');
  for(const {name,bytes} of list){
   try{
    if(safe(name,'.txt'))accept(Labels.read(name,bytes));
    else if(safe(name,'.json')){
     expect(bytes.length<=131072,'bank');
     let obj;try{obj=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{Media.abort('bank')}
     expect(obj?.format==='LoopWharf/1'&&Array.isArray(obj.tracks)&&obj.tracks.length>0&&obj.tracks.length<=MAX,'bank');
     for(const v of obj.tracks){
      expect(v&&safe(v.name,'.ogg'),'bank');
      accept({name:v.name,rate:v.rate,total:v.total,kind:'JSON',range:[v.start,v.end]})
     }
    }else if(safe(name,'.wav'))accept(Media.wav(name,bytes));
    else{
     expect(safe(name,'.ogg'),'refType');
     const d=parse(name,bytes);expect(d.state==='clean','notClean');
     accept({name,rate:d.rate,total:d.total,range:d.interval,kind:'OGG'})
    }
   }catch(e){if(e.code&&!e.detail)e.detail=name;throw e}
  }
  return refs
 }
 function compare(d,refs){
  const ref=refs.get(stem(d.name));if(!ref)return {state:'none'};
  if(ref.kind==='TXT'){
   const scaled=rescale(ref.range,Labels.US,d.rate);
   // Text labels carry no source duration. Never classify them as automatic matches.
   const inside=ref.range[1]*d.rate<=d.total*Labels.US+Math.floor(d.rate/2);
   return {state:inside&&validate(d,scaled)?'labelCheck':'noFit',ref,scaled}
  }
  const scaled=rescale(ref.range,ref.rate,d.rate);
  const delta=d.total/d.rate-ref.total/ref.rate;
  if(Math.abs(delta)>.0005000001)return {state:'durationDiff',delta,ref,scaled};
  if(ref.range[1]===ref.total&&Math.abs(scaled[1]-d.total)<=1)scaled[1]=d.total;
  if(!validate(d,scaled))return {state:'noFit',ref,scaled,delta};
  return {state:d.state==='clean'&&same(scaled,d.interval)?'agrees':'match',ref,scaled,delta}
 }
 function fromRate(d,rate){
  expect(int(rate,8000,192000),'oldRate');
  const raw=Media.inspect(d.tags.fields,0xffffffff);
  expect(raw.interval,'notNumeric');
  const scaled=rescale(raw.interval,rate,d.rate);
  expect(validate(d,scaled),'range');return scaled
 }
 function session(set){
  const {docs,skips}=set;
  let staged=docs.map(()=>null),refs=new Map(),past=[],future=[];
  function commit(n){
   if(JSON.stringify(n)===JSON.stringify(staged))return false;
   past.push(staged);if(past.length>60)past.shift();future=[];staged=n;return true
  }
  function use(next,i,pair,origin,sourceRate=0){
   const d=docs[i];expect(validate(d,pair),'range',d.name);
   next[i]=d.state==='clean'&&same(d.interval,pair)?null:{range:pair.slice(),origin,sourceRate}
  }
  const current=i=>staged[i]?.range||docs[i].interval;
  function store(i,pair,how='manual',rate=0){
   const next=staged.slice();if(pair)use(next,i,pair,how,rate);else next[i]=null;return commit(next)
  }
  function batch(type,includeGood=false){
   const next=staged.slice(),chosen=[];
   docs.forEach((d,i)=>{
    if(staged[i])return;
    if(type==='reference'){
     const m=compare(d,refs);
     if(m.state!=='match'||d.state==='clean'&&!includeGood)return;
     use(next,i,m.scaled,'ref-'+m.ref.kind,m.ref.rate)
    }else if(type==='normalize'){
     if(d.state!=='alternate')return;
     use(next,i,d.interval,'normalize')
    }else Media.abort('unknown');
    chosen.push(i)
   });
   return {chosen,run:()=>commit(next)}
  }
  function move(arr,dest){if(!arr.length)return;dest.push(staged);staged=arr.pop()}
  return {docs,skips,current,store,batch,get refs(){return refs},setRefs(v){refs=v},get staged(){return staged},
   get before(){return past.length>0},get after(){return future.length>0},undo:()=>move(past,future),redo:()=>move(future,past),
   get changed(){return staged.filter(Boolean).length},match:i=>compare(docs[i],refs)}
 }
 function bank(s){
  const tracks=[];
  s.docs.forEach((d,i)=>{
   const r=s.current(i);if(!r||(!s.staged[i]&&d.state!=='clean'))return;
   tracks.push({name:d.name,rate:d.rate,total:d.total,start:r[0],end:r[1]})
  });
  return JSON.stringify({format:'LoopWharf/1',tracks},null,2)+'\n'
 }
 const cell=v=>typeof v==='number'?String(v):'"'+(/^[\s\ufeff]*[+@=−\-＝＋＠－]/u.test(v)?"'":'')+String(v).replace(/"/g,'""')+'"';
 function report(s){
  const rows=['filename,sample_rate,channels,total_samples,input_status,note,input_start,input_end_exclusive,reference,reference_rate,action,basis_rate,output_start,output_end_exclusive,output_length,copy_in_zip'];
  const add=(...a)=>rows.push(a.map(cell).join(','));
  s.docs.forEach((d,i)=>{
   const direct=d.interval||['',''],r=s.current(i),m=s.match(i),p=s.staged[i],approved=p||d.state==='clean';
   add(d.name,d.rate,d.channels,d.total,d.state,d.why,...direct,m.state,m.ref?.rate??'',p?.origin||'unchanged',p?.sourceRate||'',approved?r[0]:'',approved?r[1]:'',approved?r[1]-r[0]:'',p?'yes':'no')
  });
  for(const x of s.skips)add(x.name,'','','','skipped',x.why,'','','','','excluded','','','','','no');
  return '\ufeff'+rows.join('\r\n')+'\r\n'
 }
 function bundle(s,withLabels=false){
  const out=new Map();
  s.docs.forEach((d,i)=>{
   if(!s.staged[i])return;
   try{out.set('patched/'+d.name,patch(d,s.staged[i].range))}catch(e){e.detail=d.name;throw e}
  });
  out.set('audit.csv',utf.encode(report(s)));
  const manifest=bank(s),n=JSON.parse(manifest).tracks.length;
  if(n)out.set('loop-bank.json',utf.encode(manifest));
  if(withLabels&&n){
   for(const row of JSON.parse(manifest).tracks){
    const name=row.name.slice(0,-4)+'.txt';
    const b=Labels.write(row,[row.start,row.end]);
    const input=Labels.read(name,b);
    expect(same(rescale(input.range,Labels.US,row.rate),[row.start,row.end]),'mismatch');
    out.set('labels/'+name,b)
   }
  }
  const notes=[
   'LoopWharf 1.1   /   Vorbis loop handoff',
   ...(withLabels&&n?['labels/   '+n+'  ·  Audacity TXT, seconds from the beginning of each full file. Only the LOOP region is included. Import alongside the matching full track.','labels/ は音源冒頭からの秒数を記録した LOOP 区間のみです。同名の音源全体に読み込んでください。']:[]),
   'Patched copies / 変更したコピー     '+s.changed,
   'Bank entries / 設定の収録件数      '+n,
   'Skipped files / 読み込み対象外      '+s.skips.length,
   '',
   'Only staged copies are in patched/. No unchanged or rejected source file is copied. Check the last column of audit.csv. No copies means the report is all you requested.',
   'Keep the original pack. Extract to a fresh folder. Check the intro, join and tail in your game. The new comments are LOOPSTART and LOOPLENGTH, in source sample frames. The reported end is exclusive.',
   'No audio data was re-encoded. Every patched file was reopened to compare all audio pages, stream headers and unrelated fields. Playback and seamless looping still depend on your source and player.',
   'The bank, if present, contains approved points only. Match by filename stem and review each cut after any edit or resampling. The report contains filenames. Text beginning like a formula may be prefixed with an apostrophe.',
   '',
   'patched/ に入るのは変更を適用したコピーのみです。未変更や読み込み対象外の元データは含みません。audit.csv の最終列で確認してください。コピーが 0 件のときはレポート用の出力です。',
   '元データを残して別のフォルダへ展開します。ゲーム内で冒頭、継ぎ目、末尾を確認してください。LOOPSTART と LOOPLENGTH は音源のサンプル単位です。終了位置は範囲に含みません。',
   '音声の再圧縮は行いません。書き出したファイルを再読込し、音声ページ、識別と設定のヘッダー、他のメタデータを照合しました。実際の再生は元音源と再生環境に依存します。',
   '設定 JSON がある場合は、適用済みと標準形式の有効な範囲のみ収録されます。拡張子を除く名前で照合します。編集や変換後は各位置を再確認してください。レポートにはファイル名も含まれます。式に見える文字列には先頭に引用符が付く場合があります。',''
  ];
  out.set('READ-ME.txt',utf.encode(notes.join('\r\n')));return out
 }
 return {MAX,same,srcLimit,refLimit,load,references,rescale,compare,fromRate,session,bank,report,bundle}
})();

