'use strict';
const Report=(()=>{
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const cell=x=>{let s=String(x??'');return '"'+(typeof x==='string'&&/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(s)?"'":'')+s.replaceAll('"','""')+'"'};
 const csv=table=>utf.encode('\uFEFF'+table.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n');
 const width=x=>x==null?'':Number(x.toFixed(6));
 const codes=ns=>Array.from(ns).map(Proof.cp).join(' ');
 // Keep original centiseconds until final formatting. Divide simultaneous lines
 // into disjoint windows so players that display only one SRT cue keep every flag.
 function timecode(c){
  const pad=x=>String(x).padStart(2,'0')
  return pad(Math.floor(c/360000))+':'+pad(Math.floor(c/6000)%60)+':'+pad(Math.floor(c/100)%60)+','+pad(c%100)+'0'
 }
 function watch(p){
  const flags={loss:'GAP',check:'CHECK',width:'WIDTH',gain:'RESTORED',review:'MANUAL',mime:'TYPE'}
  const lines=new Map(),changes=new Map()
  for(const v of p.rows){
   if(v.status==='same'&&!v.review)continue
   const {line,start,finish}=v.r
   const from=Cues.clock(start),to=Cues.clock(finish)
   if(to<=from)continue
   if(!lines.has(line))lines.set(line,{line,from,to,kinds:new Set()})
   const k=lines.get(line).kinds
   if(Object.hasOwn(flags,v.status))k.add(flags[v.status])
   if(v.changed.length)k.add('WIDTH')
   if(v.review)k.add('MANUAL')
   if(v.typeRisk)k.add('TYPE')
  }
  function event(t,x,on){
   if(!changes.has(t))changes.set(t,[])
   changes.get(t).push([x,on])
  }
  for(const x of lines.values()){event(x.from,x,true);event(x.to,x,false)}
  const active=new Set(),counts=new Map(Object.values(flags).map(v=>[v,0]))
  const times=[...changes.keys()].sort((a,b)=>a-b),cues=[]
  for(let i=0;i<times.length-1;i++){
   const a=times[i],b=times[i+1]
   for(const [x,on] of changes.get(a)){
    if(on)active.add(x.line);else active.delete(x.line)
    for(const k of x.kinds)counts.set(k,counts.get(k)+(on?1:-1))
   }
   if(!active.size)continue
   const ids=[]
   for(const line of active){ids.push('L'+line);if(ids.length===4)break}
   const extra=active.size-ids.length
   const tags=[...counts].filter(([,n])=>n>0).map(([k])=>k).join(' / ')
   cues.push([cues.length+1,timecode(a)+' --> '+timecode(b),'QC  '+tags,ids.join(' ')+(extra?' +'+extra:'')].join('\r\n'))
  }
  return cues.length?cues.join('\r\n\r\n')+'\r\n\r\n':''
 }
 // Group by requested internal name and exact style. Never copy literal dialogue,
 // source filenames, script positions or per-run glyph order into the handoff.
 function desk(p){
  const groups=new Map(),uses=new Map()
  for(const row of p.rows){
   const {r,a,b}=row
   for(const m of [a,b])if(m.face){
    if(!uses.has(m.face))uses.set(m.face,new Set())
    uses.get(m.face).add(row.id)
   }
   const remember=(issue,cps)=>{
    const key=JSON.stringify([issue,r.font,r.weight,r.italic])
    if(!groups.has(key))groups.set(key,{issue,font:r.font,weight:r.weight,italic:r.italic,ids:new Set(),lines:new Set(),newLines:new Set(),codes:new Set(),lost:new Set(),unresolved:new Set(),first:r.start,line:r.line})
    const g=groups.get(key)
    g.ids.add(row.id);g.lines.add(r.line)
    if(issue!=='width'&&issue!=='mime'&&row.status==='loss')g.newLines.add(r.line)
    for(const n of cps)g.codes.add(n)
    if(issue!=='width'&&issue!=='mime'){
     for(const n of row.lost)g.lost.add(n)
     for(const n of row.unresolved)g.unresolved.add(n)
    }
   }
   if(b.face?.mimeRisk)remember('mime',[])
   if(b.state!=='found')remember(b.state,b.missing)
   if(row.changed.length)remember('width',row.changed.map(v=>v.n))
  }
  const fixes=[...groups.values()].sort((a,b)=>b.newLines.size-a.newLines.size||b.lines.size-a.lines.size||a.line-b.line)
  return {fixes,uses}
 }
 function handoff(d,practice){
  const table=[['scope','group','part','parts','request','weight','italic','issue','cue_count','new_gap_cues','unresolved_previously_mapped_count','code_points','newly_unmapped']]
  d.fixes.forEach((g,i)=>{
   const points=[...g.codes].sort((x,y)=>x-y),n=Math.max(1,Math.ceil(points.length/512))
   for(let j=0;j<n;j++){
    const part=points.slice(j*512,(j+1)*512)
    table.push([practice?'Practice':'User',i+1,j+1,n,g.font,g.weight,Number(g.italic),g.issue,g.lines.size,g.newLines.size,g.unresolved.size,codes(part),codes(part.filter(x=>g.lost.has(x)))])
   }
  })
  return csv(table)
 }
 function build(p,practice=false){
  const scope=practice?'Practice':'User',data=new Map();
  const runs=[['scope','start','end','line','run','status','style','font','weight','italic','visible_text','a_state','a_file','a_missing','a_em','b_state','b_file','b_missing','b_em','newly_unmapped','newly_mapped','changed_widths','manual_check','ignored_controls','a_source','a_face_index','b_source','b_face_index','unresolved_from_a','a_type_review','b_type_review']];
  const show=m=>[m.state,m.face?.file,codes(m.missing),width(m.width)];
  const proof=[['start','line','run','font','weight','italic','code_point','occurrences','a_advance','a_units_per_em','b_advance','b_units_per_em','change_em_each']];
  const list=[];
  for(const v of p.rows){
   const {r,a,b}=v;
   runs.push([scope,r.start,r.finish,r.line,v.id,v.status,r.style,r.font,r.weight,Number(r.italic),r.text,...show(a),...show(b),codes(v.lost),codes(v.restored),codes(v.changed.map(d=>d.n)),Number(v.review),v.skip.join(' '),a.face?.sourceIndex,a.face?.faceIndex,b.face?.sourceIndex,b.face?.faceIndex,codes(v.unresolved),+!!a.face?.mimeRisk,+!!b.face?.mimeRisk]);
   for(const {n,k,x,y} of v.changed)proof.push([r.start,r.line,v.id,r.font,r.weight,+r.italic,Proof.cp(n),k,x.w,x.upm,y.w,y.upm,width(y.w/y.upm-x.w/x.upm)]);
   if(v.status==='same'&&!v.review)continue;
   const describe={found:'Mapped',absent:'Name absent',style:'Style absent',ambiguous:'Multiple matches',glyph:'Unmapped'};
   const verdict={width:'Advance changed',loss:'New gap',gain:'Recovered',check:'Check delivery',review:'Manual check'};
   const side=m=>[describe[m.state],m.face&&Intake.faceLabel(m.face),codes(m.missing),m.width==null?'':width(m.width)+' em'].filter(Boolean).join(' · ');
   list.push([r.start+' / L'+r.line+' #'+v.id,r.font+' / '+r.weight+(r.italic?' italic':''),r.text,side(a),side(b),[verdict[v.status],v.typeRisk&&('FFmpeg type check '+[a.face?.mimeRisk&&'A',b.face?.mimeRisk&&'B'].filter(Boolean).join(' + ')),v.unresolved.length?'Previously mapped, now unresolved '+codes(v.unresolved):'',v.review&&v.status!=='review'?'Manual check':'',v.changed.length?(v.status==='width'?'':'Advance changed ')+codes(v.changed.map(d=>d.n)):''].filter(Boolean).join(' · ')])
  }
  const fix=[['set','issue','font','weight','italic','code_point','first_start','line','runs']];
  for(const x of p.issues)fix.push([x.side,x.what,x.font,x.weight,+x.italic,x.code,x.start,x.line,x.runs]);
  const inv=[['set','source','file','family_names','aliases','weight','italic','units_per_em','glyph_count','source_index','face_index','face_count','exact_runs','attachment_media_type','ffmpeg_type_review']];
  const deskData=desk(p)
  for(const [side,pack] of [['A',p.base],['B',p.delivery]])for(const f of pack.files)inv.push([side,pack.source,f.file,[...f.primary.values()].join(' / '),[...f.aliases.values()].join(' / '),f.weight,+f.italic,f.upm,f.count,f.sourceIndex,f.faceIndex,f.faceCount,deskData.uses.get(f)?.size||0,f.mime,f.mime?+f.mimeRisk:'']);
  const row=(values,tag='td')=>'<tr>'+values.map(x=>'<'+tag+'>'+esc(x)+'</'+tag+'>').join('')+'</tr>';
  const title='MuxLetters 1.1 · '+scope+' · Review';
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;"><title>'+title+'</title><style>body{margin:4%;font:14px/1.5 system-ui;color:#1e2432}h1{font-size:24px}table{border-collapse:collapse;table-layout:fixed;width:100%}tr{break-inside:avoid}td,th{border:1px solid #dad8d6;vertical-align:top;overflow-wrap:anywhere;padding:8px;white-space:pre-wrap}th{background:#262e46;color:white}tr:nth-child(even){background:#faf6ef}td:first-child{color:#a03119;font-weight:700}</style><h1>'+title+'</h1><p>One external ASS script. A = reference, B = delivery. '+p.stats.total+' cues with text · '+p.stats.bad+' with B issues · '+p.stats.loss+' with new losses · '+p.stats.width+' with advance changes. Totals can overlap.</p><p>Review only. Missing means no exact match in the supplied files. Width compares unshaped horizontal advances per em. Check actual playback, line breaks, complex scripts, fallback and player settings. No embedded subtitle tracks were verified.</p><p>Manual review flags · '+esc(p.doc.notes.join(', ')||'none recorded')+'</p><table><thead>'+row(['Start / line','Request','Text','A','B','Finding'],'th')+'</thead><tbody>'+list.map(v=>row(v)).join('')+'</tbody></table><p>See Runs.csv for all runs. A source file can contain several faces. #0 is its first face. Unresolved means the exact face could not be selected in B. It does not prove a missing glyph. FixList.csv groups delivery issues and changed advances. TYPE flags a MIME compatibility risk in the tested FFmpeg subtitles filter. Check playback even if the face is mapped. If included, load Checkpoints.srt as an external review track for timed flags. This report contains private dialogue and font filenames.</p></html>';
  data.set('Review.html',utf.encode(html));for(const [name,t] of [['Runs',runs],['Issues',fix],['Widths',proof],['Fonts',inv]])data.set(name+'.csv',csv(t));
  data.set('FixList.csv',handoff(deskData,practice))
  const track=watch(p);if(track)data.set('Checkpoints.srt',utf.encode(track))
  return data
 }
 return {build,codes,width,watch,desk,handoff}
})();
