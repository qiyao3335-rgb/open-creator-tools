// Compare against a re-export, never edit it. Ignore conductor and descriptive metadata.
// An edited message prevents pairing the entire affected lane, even its unchanged prefix.
const isContent=e=>e.b[0]!==255||[1,5,6,7].includes(e.b[1])
const equalPayload=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
function projectImport(result,kind){
 const data=parse(result.bytes)
 if(kind==='ignore'){
  data.changes=[{t:0,u:500000}]
  data.explicit=0
  return data
 }
 const pp=Number(kind)
 guard([96,480,960].includes(pp),'Select a preview resolution.')
 const q=t=>Math.floor((2*t*pp+data.pp)/(2*data.pp))
 const tempo=[]
 for(const m of result.used){
  const t=q(m.t)
  if(tempo.at(-1)?.t===t)tempo.pop()
  tempo.push({t,u:m.u})
 }
 // In the simulation each absolute tick rounds once. The last tempo at a tick wins.
 for(const tr of data.tracks)for(const e of tr.rows)e.t=q(e.t)
 return {...data,pp,changes:tempo}
}
function compareReturn(src,result,observed,budget){
 const atA=clock(src.changes),atB=clock(result.used),atC=clock(observed.changes)
 const minimal=map=>map.filter((m,i)=>!i||map[i-1].u!==m.u)
 const a=minimal(result.used),b=minimal(observed.changes)
 const mapChanged=a.length!==b.length||!a.every((m,i)=>m.u===b[i].u&&m.t*observed.pp===b[i].t*result.pp)
 const tracks=src.tracks.map(()=>[])
 for(const x of result.report)if(isContent(x.e))tracks[x.i].push(x)
 const byEvent=new Map(),bins=new Map(),checks=[],rows=[]
 const tol=BigInt(Math.round(budget*1000)),cp=BigInt(observed.pp),bp=BigInt(result.pp),ap=BigInt(src.pp)
 for(let i=0;i<Math.max(tracks.length,observed.tracks.length);i++){
  const expected=tracks[i]||[],received=observed.tracks[i]?.rows.filter(isContent)||[]
  let status='matched'
  if(tracks.length!==observed.tracks.length)status='layout'
  else if(expected.length!==received.length)status='count'
  else if(!expected.every((x,j)=>equalPayload(x.e.b,received[j].b)))status='message'
  else if(!expected.length)status='empty'
  const check={i,status,written:expected.length,returned:received.length,flags:0}
  checks.push(check)
  if(status!=='matched')continue
  for(let j=0;j<expected.length;j++){
   const x=expected[j],tick=received[j].t
   const obs=atC.at(tick),ideal=x.time?atA.at(x.e.t):atB.at(x.t),den=x.time?ap:bp
   const delta=obs*den-ideal*cp
   const off=(delta<0n?-delta:delta)>tol*den*cp
   const grid=!x.time&&x.t*observed.pp!==tick*result.pp
   const ms=Number(obs)/observed.pp/1000
   const shift=Number(delta)/Number(cp*den)/1000
   const returnDrift=Number(obs*bp-atB.at(x.t)*cp)/Number(bp*cp)/1000
   const row={x,tick,ms,j,shift,returnDrift,grid,off,merged:false,flag:false}
   if(!bins.has(tick))bins.set(tick,{first:x.t,merge:false})
   else if(bins.get(tick).first!==x.t)bins.get(tick).merge=true
   rows.push(row);byEvent.set(x.e,row)
  }
 }
 let flags=0,over=0,beat=0,merged=0,worst=null,peak=0
 for(const r of rows){
  r.merged=bins.get(r.tick).merge
  r.flag=r.off||r.grid||r.merged
  if(r.flag){flags++;checks[r.x.i].flags++}
  if(r.off)over++
  if(r.grid)beat++
  if(r.merged)merged++
  peak=Math.max(peak,Math.abs(r.shift))
  if(!worst||Number(r.flag)>Number(worst.flag)||r.flag===worst.flag&&Math.abs(r.shift)>Math.abs(worst.shift))worst=r
 }
 const skipped=checks.filter(x=>!['matched','empty'].includes(x.status))
 return {byEvent,rows,checks,flags,over,beat,merged,worst,peak,skipped,pp:observed.pp,sourcePP:src.pp,writtenPP:result.pp,budget,mapChanged,noTempo:!observed.explicit}
}
function auditFiles(files,a,kind){
 const summary=[
  'TempoBerth 1.1   /   '+(kind==='file'?'Returned MIDI':kind==='ignore'?'Simulation at 120 BPM':'Simulation at '+kind+' PPQ'),
  'Input PPQ '+a.sourcePP+' | written PPQ '+a.writtenPP+' | tolerance '+a.budget+' ms',
  'Read PPQ '+a.pp+' | effective tempo changed '+Number(a.mapChanged)+' | no explicit tempo '+Number(a.noTempo),
  'Checked events '+a.rows.length+' | flagged '+a.flags+' | skipped tracks '+a.skipped.length,
  'Timing flags '+a.over+' | beat flags '+a.beat+' | events sharing a formerly distinct position '+a.merged,
  'Aim = original elapsed time for Keep time, written time for Keep beats. Positive is late.',
  'Compare channel messages, text 01, lyric, marker and cue in track order. Track count changes skip the entire comparison. Different message bytes or counts skip that track.',
  'Positions are measured from tick 0. No playback or hardware check. The returned file is never bundled.',
  '秒固定の目標は元時刻、拍固定は出力時刻。正の差は遅れです。件数または内容の違うトラックは比較しません。',
  'トラック数が違う場合は全体の比較を停止。読み戻しファイルは ZIP に含みません。'
 ]
 const csv=['track,ordinal,clock,input_tick,written_tick,check_tick,aim_ms,written_ms,check_ms,vs_aim_ms,vs_written_ms,over_tolerance,beat_changed,position_merged,flag']
 const n=v=>v.toFixed(6)
 for(const {x,tick,ms,j,shift,returnDrift,off,grid,merged,flag} of a.rows){
  csv.push([x.i+1,j+1,x.time?'time':'beats',x.e.t,x.t,tick,n(x.time?x.orig:x.after),n(x.after),n(ms),n(shift),n(returnDrift),+off,+grid,+merged,+flag].join(','))
 }
 const tracks=['track,status,written_events,checked_file_events,flagged_events',...a.checks.map(t=>[t.i+1,t.status,t.written,t.returned,t.flags].join(','))]
 for(const [name,lines] of [['roundtrip.csv',csv],['roundtrip-tracks.csv',tracks],['roundtrip.txt',summary]])files.set(name,utf.encode(lines.join('\r\n')+'\r\n'))
}
