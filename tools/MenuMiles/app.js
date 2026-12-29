const $=id=>document.getElementById(id)
let jp=false,p,example=true,mode='ref',keys=[],step=0,issues=false,dirty=false,locked=false
const tr=(en,ja)=>jp?ja:en,pairText=s=>tr(...s.split('|'))
const codes={same:'Same stop|同じ行先',miss:'Wrong stop|行先が違う',gone:'Missing in B|B から消失',added:'New in B|B に追加',split:'Different path|経路が変化',cost:'Length changed|距離が変化',trap:'No return in B|B は片道',lost:'Lost in B|B は到達不可',isolated:'Unreachable|経路なし',gained:'Reachable in B|B で到達可'}
const caption=k=>pairText(codes[k]),symbol=x=>x===null?tr('Outside','範囲外'):x===''?tr('Stay','移動なし'):x
function el(tag,text,parent){const n=document.createElement(tag);n.textContent=text;if(parent)parent.append(n);return n}
function opts(id,list,selected){
 const n=$(id);n.replaceChildren()
 for(const [v,t] of list){const o=el('option',t,n);o.value=v;o.title=t}
 n.value=selected
}
const names=(l)=>l.map(x=>[x,x])
const verbs=()=>DIR.map((d,i)=>[i,ICON[i]+' '+tr(d,'左上右下'[i])])
function ui(){
 document.documentElement.lang=jp?'ja':'en'
 document.querySelectorAll('[data-l]').forEach(n=>n.textContent=pairText(n.dataset.l))
 $('lang').textContent=jp?'English':'日本語'
 $('find').placeholder=tr('Filter paths','パス検索')
 $('type').textContent=(example?tr('PRACTICE','練習中'):tr('LOCAL FILES','ローカル'))+'   /   GODOT 4.5   /   '+(p.edits.length?tr('PREVIEW','仮変更'):tr('SNAPSHOTS','取得時'))
 $('type').style.whiteSpace='pre-wrap'
 const text=jp?['1  実行中のデバッグビルドで、同じ範囲のメニューを変更前後に取得します。Pro に付属する menu_miles.gd をテスト用プロジェクトにコピーし、レイアウトとフォーカスが確定した後に各状態で一度だけ呼びます。','2  出力欄に表示された user:// 内の JSON を選択します。名前と子ノードの階層を維持してください。1 ファイルなら同じ記録で変更を試せます。2 ファイルの順番は画面で入れ替えできます。','3  目的地を選んで A の操作を B で再現します。共通ルートは同じ方向列で両方が目的地に着く最短手順です。範囲外の移動があると経路をそこで打ち切ります。','4  B の仮変更を試します。保存した ZIP の Inspector.csv を見て、テスト用シーンのインスペクターで対象ノードを選び直し、再取得します。Pro は Session.mmplan を開けます。出力と記録には相対ノード名が含まれます。','矢印は静的な推定です。キーイベントの横取り、動的なリスト、Tab、スクロール、カスタム処理は再現しません。実機でも検証してください。']:['1  Capture two states of the same menu in a running debug build. Copy menu_miles.gd from Pro into a test project. Call this once per state after layout and focus settle.','2  Pick the JSON files at the user:// paths printed in Output. Keep node paths stable. Use one file to plan changes on an identical copy. Swap the order if needed.','3  Choose a target and replay A on B. Shared route finds a shortest sequence that ends at the same target in both layouts. Leaving the capture ends a route.','4  Preview a link in B, then export. Use Inspector.csv and the node picker in a test copy. Capture again. Pro can reopen Session.mmplan. Captures and reports contain relative node names.','Arrows are static predictions. Custom input, interception, dynamic lists, Tab and scrolling are outside the model. Play-test on hardware.']
 text.push(tr('Lab · Tied routes. Choose Pad, then Replay example to inspect Down, Right. Replay A uses Right, Down and misses the regression. Each distinct shortest input counts once, including exits. Pin a sequence to include it in Probe.csv.','実験 · 同じ手数で Pad を選び、例を再現。下→右は失敗します。A の代表例は右→下なので問題が見えません。範囲外に出る入力も A の最短入力に含めます。手順を固定すると Probe.csv で共有できます。'))
 text.push(tr('Pro · To compare a real run, follow Guide.txt for the optional menu_miles_watch.gd and MenuMilesProbe.json. The helper observes your own digital key presses in a debug scene.','Pro · 実際の操作と比べるには Guide.txt の menu_miles_watch.gd と MenuMilesProbe.json の説明を参照。デバッグシーンで手動の方向入力を確認します。'))
 $('how').replaceChildren()
 if(!PRO)el('p',tr('Demo uses the included practice pairs only. The capture script and file import are in Pro.','Demo は付属サンプル専用です。取得スクリプトと読み込みは Pro に付属します。'),$('how')).className='warn'
 text.forEach((t,i)=>{el('p',t,$('how'));if(i===0)el('code','preload("res://menu_miles.gd").save($Menu, "Wide")',$('how'))})
}
const selected=()=>p.graph.rows.find(r=>r.id===p.target)
function notify(s=''){$('message').textContent=s;$('message').hidden=!s}
function subject(){
 const r=selected(),pa=tr('Choose a direction below.','下の方向ボタンを選んでください。')
 const custom=describePath()
 if(custom)return custom
 if(mode==='manual')return pa
 if(mode==='sync')return r.shared?tr('One input sequence reaches both targets. Intermediate stops may differ.','途中の経路が違っても、両方とも同じ目的地に到着します。'):tr('No shared route stays inside both snapshots. Check each layout separately.','両方の取得範囲内で共通ルートはありません。個別に確認してください。')
 if(!keys)return tr('No route within this capture.','この記録の範囲内に経路がありません。')
 if(mode==='ref'&&r.split>0){
  const at=r.split,k=ICON[keys[at-1]],v=Miles.trace(p.a,p.from,keys)[at],w=symbol(Miles.trace(p.preview,p.from,keys)[at])
  return tr('Step '+at+' '+k+' · A reaches '+v+' while B reaches '+w+'.','手順 '+at+' '+k+'　A は '+v+'、B は '+w+' に移動します。')
 }
 return tr('Replay the shortest path in '+(mode==='ref'?'A':'B')+'. Compare both stops below each map.',(mode==='ref'?'A':'B')+' の最短経路を再現します。両方の行先を確認してください。')
}
function board(){
 const g=p.graph
 $('total').textContent=g.rows.length+' '+tr('TARGETS','件')
 $('meters').replaceChildren()
 for(const [v,text,pre] of [[g.miss,tr('Replay misses · first route','代表例の失敗'),p.original.miss],[g.traps,tr('No return B','B 片道'),p.original.traps],[g.both,tr('Shared','共通あり'),p.original.both]]){
  const n=el('span','',$('meters'));el('b',String(v),n);n.append(text+(v===pre?'':tr(' · was ',' · 元 ')+pre))
 }
 $('flag').setAttribute('aria-pressed',issues)
 showRisk()
 const list=$('results');list.replaceChildren()
 const q=$('find').value.toLowerCase()
 const rows=g.rows.filter(x=>x.id.toLowerCase().includes(q)&&(!issues||x.status!=='same'||x.changed||x.fragile||x.blocked))
 for(const x of rows){
  const b=el('button','',list);b.className='record';b.setAttribute('aria-pressed',x.id===p.target)
  const v=el('span',x.id,b)
  const s=el('small',(x.hidden?tr('Tied route fails','別の最短経路で失敗'):caption(x.status))+(x.blocked?tr(' · disabled',' · 無効'):'')+(x.changed?' · Δ'+x.changed:''),v)
  if(x.fragile||x.blocked||x.status!=='same'&&x.status!=='gained')s.className='warn'
  for(const k of [x.one,x.two,x.shared])el('b',k===null?'—':String(k.length),b)
  b.onclick=()=>choose(x.id)
 }
 if(!rows.length)el('p',tr('No matching paths.','一致するパスはありません。'),list)
}
function map(g,side,route){
 const holder=$('canvas'+side);holder.replaceChildren()
 const end=route.at(-1),r=selected(),moves=side==='A'?r.one:r.two,back=side==='A'?r.backA:r.backB
 $('title'+side).textContent=g.label;$('title'+side).title=g.label+' · '+g.engine
 $('count'+side).textContent=moves?moves.length+tr(' MIN. KEYS',' 手'):tr('NO PATH','到達不可')
 $('land'+side).textContent=symbol(end)+nodeNote(g,end)
 $('return'+side).textContent=!moves?tr('No path to goal','目的地未達'):back?tr('Goal ↩ start','目的地 ↩ 出発点'):tr('No return','復路なし')
 $('return'+side).title=tr('Return to the start from the chosen target','目的地から出発点への経路')
 const ns='http://www.w3.org/2000/svg'
 function svg(tag,attrs={},par=holder){const x=document.createElementNS(ns,tag);for(const k in attrs)x.setAttribute(k,attrs[k]);par.append(x);return x}
 const L=Math.min(...g.nodes.map(n=>n.rect[0])),T=Math.min(...g.nodes.map(n=>n.rect[1])),W=Math.max(...g.nodes.map(n=>n.rect[0]+n.rect[2]))-L,H=Math.max(...g.nodes.map(n=>n.rect[1]+n.rect[3]))-T
 const vw=630,vh=252,s=Math.min((vw-42)/Math.max(1,W),(vh-38)/Math.max(1,H))
 const pos=new Map(g.nodes.map(n=>{let [x,y,w,h]=n.rect;return [n.id,[(x-L+w/2-W/2)*s+vw/2,(y-T+h/2-H/2)*s+vh/2,w*s,h*s]]}))
 const root=svg('svg',{viewBox:'0 0 '+vw+' '+vh,'aria-label':g.label})
 for(const [id,[x,y,w,h]] of pos){
  const target=id===p.target
  const gr=svg('g',{},root);svg('title',{},gr).textContent=id+nodeNote(g,id)
  svg('rect',{x:x-w*.46,y:y-h*.45,width:Math.max(1,w*.92),height:Math.max(1,h*.9),rx:Math.min(11,w*.1,h*.1),fill:id===end?'#2c4257':'#1c2a42',stroke:target?'#ffcf62':id===end?'var(--ink)':'#465671','stroke-width':target||id===end?3:1.5},gr)
  if(g.nodes[g.by.get(id)].disabled)svg('circle',{cx:x+w*.38,cy:y-h*.28,r:4,fill:'#ff9eaf'},gr)
  let name=id.split('/').at(-1)
  if(w>32&&h>21){
   const size=Math.min(21,h*.34,w*.26),max=Math.max(2,Math.floor(w*.77/(size*(/[^\x00-\x7f]/.test(name)?1:.62))))
   if(name.length>max)name=Array.from(name).slice(0,max-1).join('')+'…'
   svg('text',{x,y:y+size*.19,'font-size':size,'text-anchor':'middle',fill:target?'#ffdc8d':'#eef5ff'},gr).textContent=name
  }
  gr.onclick=()=>choose(id)
 }
 const centers=route.slice(-140).filter(id=>id!==null).map(id=>pos.get(id)).map(([x,y,w,h])=>[x,y+Math.min(25,h*.29)])
 const layer=svg('g',{'pointer-events':'none'},root)
 if(centers.length>1)svg('polyline',{points:centers.map(v=>v.join(',')).join(' '),stroke:'var(--ink)','stroke-width':4,'stroke-linejoin':'round',fill:'none'},layer)
 centers.forEach(([cx,cy],i)=>svg('circle',{cx,cy,r:i===centers.length-1?9:6,fill:'var(--ink)',stroke:'#102039','stroke-width':2},layer))
}
function play(){
 const part=keys?.slice(0,step)||[]
 const a=Miles.trace(p.a,p.from,part),b=Miles.trace(p.preview,p.from,part)
 map(p.a,'A',a);map(p.preview,'B',b)
 for(const k of ['ref','sync','other','manual'])$(k).setAttribute('aria-pressed',mode===k)
 const feed=$('keys');feed.replaceChildren()
 if(mode==='manual'){
  ICON.forEach((x,k)=>{const n=el('button',x,feed);n.onclick=()=>input(k);n.disabled=step>=64;n.title=verbs()[k][1]})
  el('span',part.slice(-16).map(i=>ICON[i]).join(''),feed)
 }else if(keys?.length){
  const offset=Math.max(0,Math.min(step-6,keys.length-14))
  keys.slice(offset,offset+14).forEach((d,k)=>{let i=k+offset;const n=el('button',ICON[d],feed);n.title=(i+1)+' · '+verbs()[d][1];n.className=i+1===step?'now':i<step?'done':'';n.onclick=()=>{step=i+1;play()}})
  const focus=feed.querySelector('.now');if(focus)feed.scrollLeft=Math.max(0,focus.offsetLeft-feed.offsetLeft-70)
 }else feed.textContent=keys?tr('Already at the start','出発点と同じ'):tr('No route','経路なし')
 $('tick').textContent=step+' / '+(keys?.length??0)
 $('rew').disabled=$('prev').disabled=step===0
 $('end').disabled=$('next').disabled=step===(keys?.length??0)
 probeBar()
 $('verdict').textContent=subject()
 $('verdict').className=keys&&a.at(-1)!==null&&a.at(-1)===b.at(-1)&&(mode==='manual'||step<keys.length||a.at(-1)===p.target)?'good':''
}
function setMode(k){
 mode=k;const r=selected();keys=k==='manual'?[]:k==='witness'?Miles.witness(r,branchPick):k==='probe'?p.probe.slice():k==='sync'?r.shared:k==='other'?r.two:r.one;step=keys?.length||0
 if(k==='witness'||k==='ref')autoLink()
 play()
}
function input(d){if(mode!=='manual'||step>=64)return;keys=keys.slice(0,step);keys.push(d);step++;play()}
function choose(target){notify();p.target=target;$('target').value=target;board();showLanes();setMode('ref')}
function oldLink(){
 const f=$('origin').value,d=+$('dir').value
 const link=p.preview.nodes[p.preview.by.get(f)].links[d]
 const a=p.a.by.has(f)?symbol(p.a.nodes[p.a.by.get(f)].links[d]):'—'
 $('oldLink').textContent='A → '+a+'  /  B → '+symbol(link)+tr('  ·  Preview only. Apply by hand in Godot.','  ·  仮変更のみ。Godot で手動設定してください。')
 $('preview').disabled=link===$('dest').value||!p.preview.by.has($('dest').value)
 changeImpact()
}
function autoLink(){
 const x=selected()
 let from=p.from,to=p.preview.by.has(p.target)?p.target:p.from,dir=2
 const route=mode==='witness'?keys:x.one
 if(route?.length){
  const diff=Miles.alternate(p,route)
  const path=Miles.trace(p.a,p.from,route),index=diff?.split??route.length
  from=path[index-1];dir=route[index-1]
  to=p.preview.by.has(path[index])?path[index]:''
 }else{to=p.preview.nodes[p.preview.by.get(from)].links[dir]||''}
 $('origin').value=from;$('dir').value=String(dir);$('dest').value=to;oldLink()
}
function paint(){
 ui()
 opts('start',names(p.shared),p.from);opts('target',names(p.graph.rows.map(x=>x.id)),p.target)
 const ids=names([...p.b.by.keys()].sort())
 opts('origin',ids,p.from);opts('dest',ids,p.from);opts('dir',verbs(),2)
 $('editCount').textContent=p.edits.length+' '+tr('LINKS','箇所')
 $('reset').disabled=!p.edits.length;$('edits').replaceChildren()
 for(const [i,x] of p.edits.entries()){
  const n=el('div',x.from+'  '+ICON[x.dir]+'  '+x.to,$('edits'));n.className='item'
  el('button',tr('Undo','解除'),n).onclick=()=>revise(p.edits.filter((v,j)=>j!==i))
 }
 const notes=[]
 if(!p.a.capture||!p.b.capture)notes.push(tr('Legacy capture. Use the 1.1 helper to include disabled and linked click-focus stops.','旧版の記録です。無効ボタンと直接指定のクリック対象は 1.1 で再取得してください。'))
 if(p.graph.blocked||p.a.nodes.some(n=>n.disabled))notes.push(tr('Pink dot = disabled. Focus can still land there.','ピンクの点は無効なボタン。フォーカスは移動できます。'))
 if(p.a.start!==p.from||p.b.start!==p.from)notes.push(tr('Captured focus','取得時のフォーカス')+' · A '+(p.a.start||'—')+' / B '+(p.b.start||'—'))
 if(p.original.outside||p.graph.outside||p.a.edges.some(e=>e.includes(-1)))notes.push(tr('A link leaves this scope. A replay stops there.','範囲外への移動あり。経路はそこで打ち切ります。'))
 if(p.b.engine!==p.a.engine)notes.push(tr('Different engine versions','エンジンのバージョンが異なります'))
 $('owner').textContent=notes.join(' · ')
 board();showLanes();setMode('ref')
}
function revise(edits){
 p=Miles.pair(p.a.data,p.b.data,{from:p.from,target:p.target,edits,probe:p.probe});dirty=true;notify();paint()
}
function confirmLoad(){return !dirty||confirm(tr('Replace the current preview and pinned inputs? Export first to keep a copy.','仮変更と固定手順を置き換えますか？ 残す場合は先に保存してください。'))}
function show(p2,demo){
 p=p2;example=demo;dirty=false;issues=false;$('find').value='';notify();paint()
}
function sample(k){
 show(Miles.pair(cases[k===4?5:0],cases[k],{target:k===4?'Pad':'Hangar'}),true)
 if(k===4)setMode('witness')
 $('sample').value=String(k)
}
$('lang').onclick=()=>{
 const st={branchPick,f:$('origin').value,d:$('dir').value,t:$('dest').value,mode,keys,step}
 jp=!jp;notify();paint();$('origin').value=st.f;$('dir').value=st.d;$('dest').value=st.t;oldLink()
 mode=st.mode;keys=st.keys;step=st.step;branchPick=st.branchPick;$('endpoint').value=String(branchPick);play()
}
$('help').onclick=()=>$('dialog').showModal()
let last=1
$('sample').onchange=()=>{if(!confirmLoad()){$('sample').value=String(last);return}last=+$('sample').value;sample(last)}
$('start').onchange=()=>{p=Miles.pair(p.a.data,p.b.data,{from:$('start').value,target:p.target,edits:p.edits,probe:p.probe});paint();if(p.probe.length)notify(tr('Pinned inputs now start at '+p.from,'固定手順の出発点を変更しました · '+p.from))}
$('target').onchange=()=>choose($('target').value)
$('find').oninput=board;$('flag').onclick=()=>{issues=!issues;board()}
for(const k of ['ref','sync','other','manual'])$(k).onclick=()=>setMode(k)
for(const k of ['dir','origin','dest'])$(k).onchange=oldLink
$('preview').onclick=()=>{
 const from=$('origin').value,dir=+$('dir').value,to=$('dest').value,old=p.b.nodes[p.b.by.get(from)].links[dir]
 const edits=p.edits.filter(x=>x.from!==from||x.dir!==dir)
 if(old!==to)edits.push({from,dir,to,old})
 revise(edits)
}
$('reset').onclick=()=>{if(confirm(tr('Discard every preview link?','全ての仮変更を解除しますか？')))revise([])}
$('rew').onclick=()=>{step=0;play()};$('prev').onclick=()=>{step=Math.max(0,step-1);play()};$('next').onclick=()=>{step=Math.min(keys?.length||0,step+1);play()};$('end').onclick=()=>{step=keys?.length||0;play()}
document.addEventListener('keydown',e=>{
 if(mode!=='manual'||e.repeat||$('dialog').open||e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return
 const i=DIR.findIndex(d=>'Arrow'+d===e.key);if(i>=0){e.preventDefault();input(i)}
})
$('export').onclick=()=>{
 const blob=zip(Miles.pack(p,example))
 const a=el('a','');a.href=URL.createObjectURL(blob);a.download='MenuMiles-'+(example?'Practice':'Review')+(p.edits.length?'-Preview':'')+'.zip'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 notify(tr('Download requested. Keep the ZIP private. Verify it before closing.','保存を開始しました。閉じる前に ZIP を確認してください。'))
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})

