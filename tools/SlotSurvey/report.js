const alias=i=>'S'+String(i+1).padStart(2,'0')
const pos=(m,n=16)=>Array.from({length:n},(_,i)=>i).filter(i=>m>>i&1)
const taskKey=r=>r.reason==='origin'?'Torigin':'T'+r.via
const assignment=(r,set)=>31-Math.clz32((r.mask&set)&-(r.mask&set))
const markID=(r,j)=>r.index+'-'+j
const doneKey=(r,set)=>markID(r,assignment(r,set))
const actor=r=>typeof r.extra==='number'?r.extra:''
const issue=r=>'R'+String(r.index+1).padStart(3,'0')
function marks(set){
 const masks=new Map()
 for(const k of set){
  const [i,j]=k.split('-').map(Number)
  masks.set(i,(masks.get(i)||0)|(1<<j))
 }
 return masks
}
function saveCSV(text,name){
 const href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=href;a.download='SlotSurvey-'+name+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(href),15000)
 clearTimeout(saveCSV.timer)
 $('message').textContent=t('saved');saveCSV.timer=setTimeout(()=>$('message').textContent='',3300)
}
function encodeRows(a){
 const cell=v=>'"'+String(v).replaceAll('"','""')+'"'
 return '\ufeff'+a.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
}
function csv(data,set,pins,done,plan,fix){
 const names=data.names.map((_,i)=>alias(i))
 const a=[['Report','Row','Level','Type','ID','Context','Actor_ID','Event_Switch','Change','Name_Candidate_ID','Replay','Status','Action',...names,'Row_status','Fix_slots','Checked_slots']]
 // Never include arbitrary database strings, filenames, positions or values.
 const rows=data.rows.slice(),failures=marks(fix),seen=marks(done)
 const refs=m=>m?pos(m).map(alias).join(' '):''
 if(plan)rows.sort((a,b)=>assignment(a,set)-assignment(b,set)||a.index-b.index)
 for(const r of rows){
  const j=assignment(r,set),test=markID(r,j),pending=failures.get(r.index)
  const status=done.has(test)?'checked':fix.has(test)?'fix':'open'
  a.push([plan?'Plan':'Matrix',issue(r),t(r.level===2?'urgent':'review'),t('K'+r.k),r.k==='Game'?'':r.id,t('V'+r.via),actor(r),r.k==='Self'?'E'+r.extra:'',t('R'+r.reason),r.jump||'',alias(j),status,t(taskKey(r)),...names.map((_,i)=>r.mask>>i&1?(plan&&i===j?'test':'seen'):''),pending?'fix':status,refs(pending),refs(seen.get(r.index))])
 }
 if(plan)for(const i of pos(set))if(!rows.some(r=>assignment(r,set)===i))a.push(['Plan','Pinned','','','','','','','','',alias(i),'manual',language?'追加テスト':'Extra replay',...names.map((_,j)=>i===j?'pin':''),'manual','',''])
 return encodeRows(a)
}
function retestCSV(data,set,fix){
 const output=[['Slot','Row','Level','Type','ID','Context','Actor_ID','Event_Switch','Change','Action','In_plan','Assigned_replay']]
 const flagged=marks(fix)
 for(let i=0;i<data.names.length;i++)for(const r of data.rows){
  if(!(flagged.get(r.index)&(1<<i)))continue
  output.push([alias(i),issue(r),t(r.level===2?'urgent':'review'),t('K'+r.k),r.k==='Game'?'':r.id,t('V'+r.via),actor(r),r.k==='Self'?'E'+r.extra:'',t('R'+r.reason),t(taskKey(r)),set&(1<<i)?'yes':'no',alias(assignment(r,set))])
 }
 return encodeRows(output)
}
function walkCSV(data){
 const a=[['Slot','Map_ID','Row','Finding','Skipped_build','Before_steps','After_steps','Before_tiles','After_tiles','Lost_open_tiles','Lost_steps','First_break','Old_route_steps','Tileset_A','Tileset_B','Short_set','Missing_flag_ID_sample','Missing_flag_count']]
 const related=new Map(data.rows.filter(r=>r.walk).map(r=>[r.walk,issue(r)]))
 const dir=m=>Transit.directions(m)||'none'
 data.walks.forEach((w,i)=>{
  const info=[alias(i),w.id,related.get(w)||'',w.skip||w.reason,w.side||'']
  const stats=w.skip?Array(10).fill(''):[dir(w.a.moves),dir(w.b.moves),w.a.count,w.b.count,w.lost,dir(w.missing),w.first?Transit.letters[w.first.d]:'',w.route.size||'',w.a.g.id,w.b.g.id]
  a.push(info.concat(stats,w.gap?[w.gap.id,w.gap.ids.join(' '),w.gap.count]:['','','']))
 })
 return encodeRows(a)
}
