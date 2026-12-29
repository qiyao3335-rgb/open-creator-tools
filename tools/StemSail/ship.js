const bytesSize=1024*1024*1024
const sha=async arr=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',arr)),b=>b.toString(16).padStart(2,'0')).join('')
const csv=rows=>utf.encode('\ufeff'+rows.map(row=>row.map(x=>{
 let value=String(x??'').replace(/[\r\n\t]/g,' ')
 if(typeof x==='string'&&/^\s*[=+@-]/.test(value))value="'"+value
 return '"'+value.replaceAll('"','""')+'"'
}).join(',')).join('\r\n')+'\r\n')
async function sealedFile(file){
 let crc=0
 for(let n=0;n<file.size;n+=4194304){
  const data=await bytes(file,n,Math.min(4194304,file.size-n))
  crc=crc32(new Uint8Array(data.buffer),crc)
 }
 return {blob:file,crc,length:file.size}
}
function usable(m,r){return state(m.rows,r)}
function counts(m){
 const v={use:0,keep:0,open:0,ready:0,hold:0,review:0,changed:0,size:0}
 for(const row of m.rows){
  const k=usable(m,row)
  if(k==='use'){v.use++;v.changed+=row.r.uses.length;v.size+=m.rev[row.b].file.size}
  else if(k==='keep')v.keep++
  else{v.open++;if(k==='ready')v.ready++;else if(k==='review')v.review++;else v.hold++}
 }
 return v
}
const rule0=()=>({remove:'',add:'_rev',prefix:''})
function model(doc,raw,rev,rule=rule0(),demo=false){
 const m={doc,raw,rev,rule,demo,rows:propose(doc,raw,rev,rule)}
 return m
}
async function evaluateRow(m,row){
 row.test=null;row.choice=''
 if(row.a<0||row.b<0)return
 try{row.test=await analyze(m.raw[row.a],m.rev[row.b],row.r.uses)}
 catch(e){row.test={reason:['size','samples','length','truncated'].includes(e.message)?e.message:'format',hard:true,points:[]}}
}
async function scan(m,tick=()=>{}){
 for(const [i,r] of m.rows.entries()){
  tick(i+1,m.rows.length)
  await evaluateRow(m,r)
  if(i%4===3)await new Promise(r=>setTimeout(r,0))
 }
}
async function plan(m){
 const f=v=>v?[v.rel,v.file.size]:null
 return {version:'StemSail/1',sha256:await sha(utf.encode(m.doc.text)),rule:m.rule,pairs:m.rows.map(r=>({old:f(m.raw[r.a]),new:f(m.rev[r.b]),action:r.choice}))}
}
function tableReport(m,paths=new Map()){
 const summary=[['source_id','file_leaf','FILE_count','first_line','recording','revision','action','check','revision_path','old_sample_frames','new_sample_frames','old_hz','new_hz','old_channels','new_channels','old_bwf','new_bwf']]
 const uses=[['source_id','line','track_index','item_index','take_index','position_s','section','action']]
 const hits=[['source_id','sample_frame','window_frames','search_each_side','channel','lag_samples','peak_abs','other_peak','signed_at_zero','polarity','distinct_peak','opposite_stronger','extra_FILE_line']]
 for(const r of m.rows){
  const id=ordinal(r.r.id),t=r.test,a=t?.a,b=t?.b
  summary.push([id,r.r.base,r.r.uses.length,r.r.uses[0].line,m.raw[r.a]?.rel,m.rev[r.b]?.rel,r.choice||'open',t?.reason||'unpaired',paths.get(r.r.id),a?.count,b?.count,a?.rate,b?.rate,a?.channels,b?.channels,a?.stamp,b?.stamp])
  for(const u of r.r.uses)uses.push([id,u.line,u.track.id,u.item,u.take,u.pos,+u.section,r.choice||'open'])
  for(const p of t?.points||[])p.links.forEach((x,j)=>hits.push([id,p.at,p.n,p.radius,j+1,x.lag,Number(x.score.toFixed(6)),Number(x.second.toFixed(6)),Number(x.zero.toFixed(6)),x.pol,+x.valid,+(x.opposite||false),p.line]))
 }
 return new Map([['Pairs.csv',csv(summary)],['Uses.csv',csv(uses)],['Probes.csv',csv(hits)]])
}
async function deliver(m,full,tick=()=>{}){
 const c=counts(m),p=await plan(m),json=utf.encode(JSON.stringify(p,null,2))
 const assets=new Map(),paths=new Map(),map=new Map(),crcs=[]
 if(full){
  check(!c.open&&c.use>0&&c.size<=bytesSize,'finish')
  for(const r of m.rows)if(r.choice==='use'){
   const file=m.rev[r.b]?.file,t=r.test
   check(file&&t&&!t.hard&&t.a.file===m.raw[r.a].file&&t.b.file===file&&!assets.has(r.b)&&!map.has(r.a),'choice')
   tick(assets.size+1,c.use)
   const sealed=await sealedFile(file);assets.set(r.b,sealed);map.set(r.a,r.r.id);crcs.push([r.r.id,sealed.crc])
  }
 }
 const digest=(await sha(utf.encode(JSON.stringify([p,crcs])))).slice(0,16)
 const root='SS_'+digest
 const out=new Map()
 if(full){
  check(!m.doc.rows.some(r=>fold(r.path).split('/').includes(fold(root))),'collision')
  for(const r of m.rows)if(r.choice==='use'){
   const target=root+'/S'+ordinal(r.r.id)+'.wav'
   paths.set(r.r.id,target);out.set(target,assets.get(r.b))
  }
  const result=rewrite(m.doc,paths)
  check(result.edited===c.changed,'validation')
  out.set(root+'.rpp',utf.encode(result.text))
  if(m.demo)for(const r of m.rows)if(r.choice==='keep'){
   const old=m.raw[r.a]
   check(old&&r.r.path==='Practice/'+old.name&&/^Practice\/[A-Za-z0-9_]+\.wav$/.test(r.r.path),'validation')
   out.set(r.r.path,await sealedFile(old.file))
  }
 }
 const dir=full?root+'/Audit/':''
 for(const [n,value] of tableReport(m,paths))out.set(dir+n,value)
 out.set(dir+'Selections.json',json)
 out.set(dir+'Readme.txt',utf.encode('StemSail 1.0   |   '+c.changed+' / '+m.doc.calls.length+' FILE   |   '+m.doc.extras.length+' other FILE lines\r\n'+
 (full?(m.demo?'Unpack in a new folder. Open the included practice project. All required exercise WAVs are here.\r\n新しいフォルダーに展開し、練習用 RPP を開いてください。\r\n':
 'Extract in a clean folder, then copy the new RPP and its SS_ folder TOGETHER beside a backed-up original project. Never overwrite existing files. Kept sources and other assets still use their old paths. This is not a self-contained archive. The RPP may contain private paths, notes and plug-in state.\r\n空の場所で展開し、元プロジェクトのバックアップを取ってから新しい RPP と SS_ フォルダーを一緒に元の RPP の隣へ置きます。上書き禁止。保留した元音声や他の素材は元の位置が必要です。RPP はパス、メモ、プラグイン設定などを含みます。\r\n'):
 'Check report only. No RPP or audio included.\r\n確認表です。RPP と音声は含みません。\r\n')+
 'One row per source in Pairs. Uses tracks each reference. A positive lag means the revision is later. Timing was sampled, not checked continuously. Review all edits in REAPER. Selections include file names and sizes. Reopening selections in Pro does not approve changes.\r\nPairs は音源ごと、Uses は参照ごとの一覧です。正のずれは新版が遅いことを表します。一部区間での検査です。REAPER で全体を確認してください。設定はファイル名とサイズを含みます。再読込時は再確認が必要です。'))
 return {blob:zip(out),root}
}
