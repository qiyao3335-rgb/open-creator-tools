// Passage desk. Diagnostic coordinates stay on screen, never in the exported sheet.
Object.assign(words,{
 KWalk:['Map','マップ'],Vwalk:['Walk from save','セーブ位置から徒歩'],
 Twalk:['Load a copy. On foot, try the lost step or the old path. Check events, tileset switches and alternate exits.','複製をロードし徒歩で旧経路を試します。イベント、タイルセット変更、別の出口も確認してください。'],
 Rsealed:['No way out','移動先なし'],Rcut:['Route cut','経路分断'],Rfewer:['Exit lost','進める方向が減少'],
 Rsteady:['No loss found','減少なし'],Rstill:['No step in A or B','両版とも移動先なし'],Ropened:['Step gained','移動先が増加'],
 SbadFlags:['Check Tilesets.json, its flags and tile IDs','Tilesets.json・フラグ・タイル ID を確認'],
 Splanes:['Check six map layers and scroll type','マップの6層とスクロール設定を確認'],
 SnoMap:['Map not listed','マップ登録なし'],Soutside:['Outside map','マップ範囲外'],
 SmapSize:['Over 262,144 cells','262,144 マスを超過'],
 SnoTiles:['Tilesets.json missing','Tilesets.json がありません'],
 StileLimit:['Tilesets.json exceeds the file or folder allowance','Tilesets.json 読込時に容量上限を超過'],
 SnotFoot:['Vehicle, through mode or unconfirmed walking state','乗り物・すり抜け・徒歩状態不明'],
 Sswapped:['Saved tileset differs from map A','セーブ内のタイルセットが A と異なります'],
 eachFix:['Retest every flagged save, including those outside the plan.','最少の組み合わせに含まれないセーブも、要修正なら再確認してください。'],
 nextFlag:['Review flags','要修正を巡回'],fixList:['↓ Retests CSV','↓ 再確認 CSV'],
 entryCount:['flag entries','件のフラグ'],gapSample:['Missing IDs (sample)','不足 ID の例'],gapLocation:['First seen','最初の箇所'],gapHits:['references','箇所'],
 assigned:['Plan','担当'],pickTest:['Pick a save to log its result.','セーブを選んで結果を記録。'],
 replaceLog:['Start a new comparison and clear current pins and results? Save progress first if needed.','新しい比較で現在の固定と結果を消去しますか？ 必要なら先に進捗を保存してください。'],
 retained:['Current results kept.','直前の結果を保持しました。'],
 legacyOK:['Progress restored from 1.0. Review new walking rows separately.','1.0 の進捗を復元しました。新しい通行の行は別途ご確認ください。'],
 practiceWalk:['Old saves, new walls','旧セーブの先に、新しい壁'],
 practicePitch:['Try a bridge closure with six saves.','セーブ6件で橋が閉ざされた例を試せます。'],
 bridgeTitle:['PRACTICE  /  THE CLOSED BRIDGE','練習  /  通れなくなった橋'],
 tryBridge:['Try bridge patch','橋の更新例を試す'],returnFerry:['Ferry example','渡し船の例'],
 walkTitle:['Walk from the save','セーブ位置からの通行'],
 walkOpen:['Compare routes','経路を比較'],walkReport:['↓ Routes CSV','↓ 通行 CSV'],walkDone:['checked','件を調査'],walkLost:['with losses','件で減少'],walkSkip:['skipped','件は対象外'],
 walkStatic:['Static tiles only. No event tiles, character collisions, plugins or transfers. Confirm in a game copy.','静的タイルのみ。タイルイベント、キャラ衝突、プラグイン、場所移動は含みません。ゲームの複製で要確認。'],
 walkSkipped:['Not checked','未調査'],walkNoData:['See slot details','対象外の理由'],
 walkAll:['Static walk','徒歩の推定'],walkTiles:['reachable','到達可'],walkFirst:['First moves','最初の一歩'],
 walkNone:['None','なし'],lostLabel:['Open tiles cut off','分断された通行マス'],
 mapStart:['Save tile','セーブ位置'],breakAt:['First break','最初の分断'],mapGoal:['Old destination','旧到達点'],
 walkPath:['Old path','旧経路'],walkCount:['steps','歩'],walkWalls:['Blocked','通行不可'],
 walkSpace:['Reachable','到達可'],walkOff:['Unreachable','到達不可'],walkDiff:['Lost access','行けなくなった場所'],
 walkInspect:['Select a tile to inspect its exits. Arrow keys move the cursor.','マスを選ぶと進める方向が分かります。矢印キーでも移動できます。'],
 walkFocus:['Showing','表示位置'],walkExits:['Exits','通行方向'],walkStar:['All star layers','全層が星'],
 walkLayer:['Layer','レイヤー'],walkTile:['Tile','タイル'],walkSet:['Set','セット'],
 stepSource:['Blocked on departure','出発側で通行不可'],stepArrival:['Blocked on entry','到着側で進入不可'],stepEdge:['Map edge or wrap changed','端・ループ先が変化'],
 walkRule:['The loss count includes tiles you could reach in A that still have an exit in B but are now cut off. Cropped and sealed cells are excluded.','分断数は、更新後も移動先があるのにセーブ位置から行けなくなったマスの数です。範囲外と孤立マスは除きます。'],
 walkNotFinding:['This save adds no walking row. Test it manually if needed.','このセーブによる通行の指摘はありません。必要に応じて手動で確認してください。'],
 jumpRow:['Review finding','指摘に移動'],dismiss:['Close','閉じる'],
 scope:['Standard MZ references and optional static tile checks. No event execution, plugins or load guarantee. Use copies.','MZ の標準参照と、可能な場合は静的タイルを確認。イベント実行、プラグイン、ロードの成否は対象外。複製でお試しください。'],
 h3:['◆ assigns one save. Pick any affected save to log a test. Flags stay visible across plan changes. Status in CSV follows the assignment, Row_status includes other failures. Routes compare on-foot tiles in two builds using Tilesets.json. No names, positions or values in CSV. Pro restores progress on identical inputs.','◆ は担当です。該当するセーブを選び、結果を記録できます。担当を変えても要修正は残ります。CSV の Status は担当、Row_status は他の要修正も反映します。通行は両版の Tilesets.json を使った徒歩の推定です。CSV では名前・座標・変数値を省略。Pro では同じデータで進捗を復元できます。'],
 local:['Include Tilesets.json in both folders to check walking. Local files only. Comparing again replaces current results.','徒歩の確認には両方の Tilesets.json が必要です。端末内で処理し、再比較で直前の結果を入れ替えます。']
})
function renderSummary(){
 const w=data.walks||[],checked=w.filter(o=>!o.skip).length,lost=w.filter(o=>o.first).length
 const totals=checked+'/'+w.length+' '+t('walkDone')+' · '+lost+' '+t('walkLost')+' · '+(w.length-checked)+' '+t('walkSkip')
 $('passage').innerHTML='<div class="quick"><div class="tagPath" aria-hidden="true">↱</div><div><b>'+t(w.length?'walkTitle':'practiceWalk')+'</b><span>'+(w.length?totals:t('practicePitch'))+'</span></div></div><div class="walkActions">'+(demo?'<button id="practice2">'+t(data.bridge?'returnFerry':'tryBridge')+'</button>':'')+(w.length?'<button class="ink" id="routes">'+t(checked?'walkOpen':'walkNoData')+'</button>':'')+'</div>'
 if(demo)$('practice2').onclick=()=>practiceChoice(!data.bridge)
 if(w.length)$('routes').onclick=()=>{
  let j=w.findIndex(v=>v.first)
  if(j<0)j=w.findIndex(v=>!v.skip)
  openWalk(Math.max(0,j))
 }
}
const dirs=m=>Transit.directions(m,Transit.arrows)||t('walkNone')
function walkDetail(w){
 return '<div class="brief"><b>'+t('walkAll')+' · '+w.a.count+' → '+w.b.count+'</b><span>'+t('walkFirst')+'　'+dirs(w.a.moves)+' → '+dirs(w.b.moves)+'</span><button id="showMap">'+t('walkOpen')+' ↗</button></div>'
}
function openWalk(slot){
 const dlg=$('atlas')
 function select(j){
  const w=data.walks[j],row=data.rows.find(r=>r.walk===w)
  const tabs=data.walks.map((q,i)=>'<button data-slot="'+i+'" aria-pressed="'+(i===j)+'" class="'+(q.skip?'muted':q.first?'hasLoss':'')+'">'+alias(i)+(q.skip?' ·':q.first?' !':q.reason==='still'?' ?':' ○')+'</button>').join('')
  $('maps').innerHTML='<div class="mapHead"><div><div class="eyebrow">MZ  /  '+t('walkAll')+'</div><h2 id="walkTitle">'+t('walkTitle')+'</h2></div><button id="walkingCSV">'+t('walkReport')+'</button><button id="shut" aria-label="'+t('dismiss')+'">×</button></div><div class="tabs">'+tabs+'</div><div id="diagram"></div><p class="mapLimit">'+t('walkStatic')+'</p>'
  $('shut').onclick=()=>dlg.close()
  $('walkingCSV').onclick=()=>saveCSV(walkCSV(data),'Routes')
  $('maps').querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{select(+b.dataset.slot);$('maps').querySelector('[data-slot="'+b.dataset.slot+'"]').focus({preventScroll:true})})
  const title=alias(j)+' · '+t('KWalk')+' #'+w.id
  if(w.skip){
   const g=w.gap
   const missing=g?'<p class="diagnosis">'+t('walkSet')+' #'+g.id+' · '+g.length+' '+t('entryCount')+'　/　'+t('gapSample')+'　'+g.ids.join(' · ')+'<br>'+t('gapLocation')+' ('+g.x+', '+g.y+') · '+t('walkLayer')+' '+g.layer+'　/　'+g.count+' '+t('gapHits')+'</p>':''
   $('diagram').innerHTML='<div class="skipped"><b>'+title+'　/　'+t('walkSkipped')+'</b><p>'+(w.side?w.side+' · ':'')+t('S'+w.skip)+'</p>'+missing+'</div>'
   return
  }
  const pt=(x,y)=>'('+x+', '+y+')'
  const one=(key,z)=>'<div class="mapCaption"><span>'+t(key)+'</span><b>'+z.count+' '+t('walkTiles')+'</b><span>'+dirs(z.moves)+'</span></div>'
  const {a,b,first,goal,route}=w
  const target=goal>=0?Transit.point(a.g,goal):null
  const choices=[['mapStart',w.x,w.y]]
  if(first)choices.push(['breakAt',first.x,first.y])
  if(target)choices.push(['mapGoal',...target])
  function explain(){
   if(!first)return ''
   const {x,y,d,dest}=first,i=Transit.at(b.g,x,y),k=Transit.step(b.g,i,d)
   const why=k<0||k!==Transit.at(b.g,...dest)?'stepEdge':b.g.block[i]&(1<<d)?'stepSource':'stepArrival'
   return '<div class="cutInfo"><b>'+t('breakAt')+'　'+pt(x,y)+' '+Transit.arrows[d]+' '+pt(...dest)+'</b><span>'+t(why)+'</span></div>'
  }
  $('diagram').innerHTML='<div class="mapIntro"><b>'+title+'　'+pt(w.x,w.y)+'</b><span class="flag '+(first?'f2':w.reason==='still'?'f1':'')+'">'+t('R'+w.reason)+'</span><span>'+t('lostLabel')+'　<b>'+w.lost+'</b></span>'+(row?'<button id="rowJump">'+t('jumpRow')+' '+issue(row)+' →</button>':'')+'</div>'+
   '<div class="mapDuo"><div>'+one('before',a)+'<div id="boardA" class="board"></div><div class="reading" id="readA"></div></div><div>'+one('after',b)+'<div id="boardB" class="board"></div><div class="reading" id="readB"></div></div></div>'+
   '<div class="keyMap">'+[['can','walkSpace'],['far','walkOff'],['blocked','walkWalls'],['lost','walkDiff'],['trail','walkPath']].map(([cl,k])=>'<span><i class="'+cl+'"></i>'+t(k)+(k==='walkPath'&&target?' · '+route.size+' '+t('walkCount'):'')+'</span>').join('')+'</div>'+
   '<div class="jumpMap">'+choices.map(([k],i)=>'<button data-jump="'+i+'">'+['◎ ','× ','◇ '][i]+t(k)+'</button>').join('')+'<span id="cursor"></span></div>'+
   explain()+'<p class="hintMap">'+t('walkInspect')+' '+t('walkRule')+'</p>'
  if(row)$('rowJump').onclick=()=>{
   dlg.close();$('filter').value='all';$('slot').value='all'
   selected=row.index;focusSlot=j;drawRows()
   const found=$('list').querySelector('[data-row="'+row.index+'"]')
   found.scrollIntoView({block:'center'});found.focus({preventScroll:true})
  }
  let cx,cy
  function inspect(x,y,side,focus){
   if(Transit.at(a.g,x,y)<0&&Transit.at(b.g,x,y)<0)return
   cx=x;cy=y
   $('cursor').textContent=t('walkFocus')+' '+pt(x,y)
   $('maps').querySelectorAll('[data-jump]').forEach(el=>{
    const [,u,v]=choices[+el.dataset.jump]
    el.setAttribute('aria-pressed',String(x===u&&y===v))
   })
   const cols=13,rows=9
   const origin=(v,n,limit)=>limit<n?Math.floor((limit-n)/2):Math.max(0,Math.min(v-Math.floor(n/2),limit-n))
   const left=origin(x,cols,Math.max(a.g.w,b.g.w)),top=origin(y,rows,Math.max(a.g.h,b.g.h))
   for(const [name,z] of [['A',a],['B',b]]){
    const g=z.g,board=$('board'+name),parts=[]
    for(let v=top;v<top+rows;v++)for(let u=left;u<left+cols;u++){
     const i=Transit.at(g,u,v),org=Transit.at(a.g,u,v)
     if(i<0){parts.push('<i class="void"></i>');continue}
     const links=g.links[i],isStart=u===w.x&&v===w.y,isBreak=first&&u===first.x&&v===first.y,isGoal=goal>=0&&org===goal
     const type=!links?'blocked':z.via[i]?'can':name==='B'&&org>=0&&a.via[org]?'lost':'far'
     const traced=name==='A'&&route.has(i)
     const mark=isStart?'◎':isBreak?'×':isGoal?'◇':traced?Transit.arrows[route.get(i)]:''
     const label=pt(u,v)+' '+dirs(links)
     const active=u===x&&v===y
     parts.push('<button data-x="'+u+'" data-y="'+v+'" title="'+label+'" aria-label="'+label+'" class="sq '+type+(traced?' trail':'')+(isStart?' start':'')+(isBreak?' crack':'')+(isGoal?' goal':'')+'" aria-pressed="'+active+'" tabindex="'+(active?0:-1)+'" style="border-width:'+ [8,4,1,2].map(bit=>links&bit?'0':'2px').join(' ')+'">'+mark+'</button>')
    }
    board.innerHTML=parts.join('')
    const i=Transit.at(g,x,y)
    $('read'+name).textContent=i<0?t('Soutside'):t('walkSet')+' '+g.id+'  /  '+(g.layer[i]?t('walkLayer')+' '+g.layer[i]+' · '+t('walkTile')+' '+g.tile[i]:t('walkStar'))+'  /  '+t('walkExits')+' '+dirs(g.links[i])
    board.onclick=e=>{
     const q=e.target.closest('button.sq')
     if(q)inspect(+q.dataset.x,+q.dataset.y,name,true)
    }
    board.onkeydown=e=>{
     const d=['ArrowDown','ArrowLeft','ArrowRight','ArrowUp'].indexOf(e.key)
     if(d>=0){e.preventDefault();inspect(cx+[0,-1,1,0][d],cy+[1,0,0,-1][d],name,true)}
    }
   }
   if(focus)($('board'+side).querySelector('[aria-pressed=true]')||$('diagram').querySelector('.sq[aria-pressed=true]'))?.focus({preventScroll:true})
  }
  $('diagram').querySelectorAll('[data-jump]').forEach(el=>el.onclick=()=>{const [,x,y]=choices[+el.dataset.jump];inspect(x,y)})
  inspect(first?.x??w.x,first?.y??w.y)
 }
 select(slot)
 dlg.showModal()
 dlg.scrollTop=0
 $('shut').focus({preventScroll:true})
}
