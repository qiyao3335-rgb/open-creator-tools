// Landing distributions for all shortest inputs, with a replayable example per endpoint.
let branchPick=0
const minText=n=>n.length<=10?n:n.slice(0,4)+'… ('+n.length+tr(' digits',' 桁')+')'
function nodeNote(g,id){
 const v=g.nodes[g.by.get(id)]
 if(!v)return ''
 return (v.disabled?tr(' · disabled',' · 無効'):'')+(v.focus==='click'?tr(' · click focus',' · クリック'):v.focus==='accessibility'?tr(' · accessibility',' · 支援'):'')
}
function matchInfo(r){
 const q=r.lanes
 if(q.count==='0')return tr('No route in A','A に経路なし')
 return minText(q.hits)+' / '+minText(q.count)+tr(' reach the goal in B',' 本が B で到着')
}
function showLanes(){
 const r=selected(),v=r.lanes
 const exact=tr('Hit ','到着 ')+v.hits+tr(' • wrong ','  • 誤着 ')+v.wrong+tr(' • exit ','  • 範囲外 ')+v.exits
 $('hit').textContent=matchInfo(r)
 $('hit').className=r.fragile?'warn':''
 $('hit').title=exact
 $('auditNote').textContent=(r.hidden?tr('Replay A passes. Another shortest input fails.','A の代表例は成功。別の最短入力で失敗します。'):r.fragile?tr('Test the failing inputs, including scope exits.','失敗する入力と範囲外への移動を確認。'):r.one?tr('All shortest A inputs reach the same goal in B.','A の全最短入力で B の同じ目的地に到着。'):tr('No shortest A input to replay.','A に再現可能な最短入力がありません。'))+nodeNote(p.preview,p.target)
 $('details').textContent=exact
 const items=v.branches.map((x,j)=>[j,(x.end===null?tr('Exit scope','範囲外'):x.end===r.id?'✓ '+x.end:'× '+x.end)+'  ·  '+minText(x.count)])
 branchPick=Math.max(0,v.branches.findIndex(z=>z.end!==r.id))
 opts('endpoint',items,branchPick)
 $('endpoint').disabled=$('witness').disabled=!v.branches.length
 $('witness').textContent=tr('Replay example','例を再現')
 $('proof').classList.toggle('risk',r.fragile)
}
function showRisk(){
 const g=p.graph
 $('riskValue').textContent=g.risk
 $('riskNote').textContent=g.hidden?tr(g.hidden+' hidden by Replay A','代表例で見逃すもの '+g.hidden+' 件'):tr('All shortest A inputs checked','A の最短入力を全件確認')
 $('showRisk').disabled=!g.risk
 $('showRisk').title=tr('Jump to next destination with a failing shortest sequence','次の失敗例を表示')
 if(p.edits.length)$('riskNote').textContent+=tr(' · was ',' · 変更前 ')+p.original.risk
}
function nextRisk(){
 const rows=p.graph.rows.filter(q=>q.fragile).sort((a,b)=>Number(b.hidden)-Number(a.hidden))
 if(!rows.length)return
 const next=rows[(rows.findIndex(v=>v.id===p.target)+1)%rows.length]
 $('find').value='';choose(next.id);setMode('witness')
}
function probeBar(){
 const n=p.probe.length,active=mode==='probe'
 $('pinKeys').disabled=!keys||step<1||step>64
 $('pinKeys').title=tr('Keep the first 1–64 steps with this session and its exported report.','現在の手順まで 1〜64 入力をセッションとレポートに残します。')
 $('replayPin').hidden=$('dropPin').hidden=!n
 $('replayPin').setAttribute('aria-pressed',active)
 $('replayPin').textContent=tr('Pinned','固定済み')+' · '+n
 $('replayPin').title=p.probe.map(i=>ICON[i]).join(' ')
 $('witness').setAttribute('aria-pressed',mode==='witness')
}
function saveRun(){
 if(!keys||step<1||step>64)return
 p.probe=keys.slice(0,step);dirty=true;probeBar()
 notify(tr('Pinned to this entry. The ZIP includes Probe.csv, MenuMilesProbe.json and a restorable session.','この出発点で固定。ZIP に Probe.csv、MenuMilesProbe.json と復元用セッションが入ります。'))
}
function describePath(){
 if(mode==='probe')return tr('Pinned input sequence. Check captured and preview stops in Probe.csv.','固定した入力を再現中。Probe.csv に取得時と仮変更後の移動先を記録します。')
 if(mode!=='witness')return null
 const a=Miles.alternate(p,keys)
 if(!a)return tr('This input has the same stops in A and B.','この入力は途中の移動先も同じです。')
 const msg=tr('Step '+a.split+'  '+ICON[a.dir]+' from '+a.from+' · A → '+symbol(a.to)+'  /  B → '+symbol(a.had), '手順 '+a.split+'  '+a.from+' から '+ICON[a.dir]+' · A → '+symbol(a.to)+'  /  B → '+symbol(a.had))
 return msg+(a.possible?'':tr(' · No matching target to assign in B.',' · B に同じ移動先がありません。'))
}
function changeImpact(){
 const elBox=$('impact')
 elBox.replaceChildren()
 if($('preview').disabled)return
 const src=$('origin').value,d=+$('dir').value,dst=$('dest').value
 if(!p.b.by.has(src)||!p.b.by.has(dst))return
 const changes=Miles.impact(p,Miles.oneEdit(p,src,d,dst))
 const total=el('span',tr('Targets with a failure ','失敗する目的地 ')+p.graph.risk+' → '+changes.risk,elBox)
 total.className='delta'
 for(const [ids,a,b] of [[changes.gained,'More hits','成功増'],[changes.lost,'Fewer hits','成功減'],[changes.unreachable,'Lost','到達不可'],[changes.moreTraps,'New traps','片道化']]){
  if(ids.length){
    const n=el('span',tr(a,b)+' '+ids.length+' · '+ids.slice(0,2).join(', ')+(ids.length>2?' …':''),elBox)
    n.title=ids.join(' / ');n.className=ids===changes.gained?'better':'warn'
  }
 }
 if(p.preview.nodes[p.preview.by.get(dst)].disabled)el('span',tr('Target disabled. Focus does not enable activation.','無効なボタンです。フォーカスと決定操作は別です。'),elBox).className='warn'
}
function pickExample(){
 branchPick=+$('endpoint').value
 if(!selected().lanes.branches[branchPick])return
 setMode('witness')
}
$('witness').onclick=pickExample
$('endpoint').onchange=pickExample
$('showRisk').onclick=nextRisk
$('pinKeys').onclick=saveRun
$('replayPin').onclick=()=>setMode('probe')
$('dropPin').onclick=()=>{p.probe=[];dirty=true;notify();if(mode==='probe')setMode('ref');else probeBar()}
