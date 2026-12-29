const $=id=>document.getElementById(id)
let ja=navigator.language.startsWith('ja'),busy=false,m=null,a=null,mode='repair',current='',tab='shared',term='',page=0
let previous=null
const text=(en,jp)=>ja?jp:en
const palette=['','#a1c7f8','#ffc181','#c8adff','#73e2c0','#f3b3cc','#d8e877','#92e6f4','#e2bba6']
const pro=!!$('pick'),size=10,menu='ui/menu.txt',bell='old/bell.txt'
const chip=id=>id===null?'—':id===0?'<span class="warm">'+text('Out','なし')+'</span>':'<span class="dot" style="--color:'+palette[id]+'">P'+id+'</span>'
const name=id=>id===null?'—':id===0?text('Absent','不在'):claim(m,id)
const button=(action,label,params='',off=false,css='')=>'<button data-go="'+action+'" '+params+' class="'+css+'" '+(off?'disabled':'')+'>'+label+'</button>'
const select=(x,y)=>x===y?' selected':''
const para=s=>'<p>'+s+'</p>'
const tr=order=>'<span class="chain">'+order.map(chip).join(' → ')+'</span>'
const basename=()=>text('Base','基本')
const local=()=>text('Local files','手元のファイル')
function note(s=''){$('notice').hidden=!s;$('notice').textContent=s}
function error(code){
 const message={
  count:['Choose 2–8 PCKs together.','PCK をまとめて 2〜8 個選んでください。'],
  name:['Use standalone .pck files with short, simple names.','短い名前の単独 .pck ファイルを指定してください。'],
  same:['Give each pack a distinct filename first.','各パックに異なるファイル名を付けてください。'],
  size:['A pack is too small or exceeds 64 GiB.','小さすぎるパックか 64 GiB を超えたパックがあります。'],
  magic:['Expected a standalone PCK, without a launcher.','実行ファイルと一体化していない単独の PCK が必要です。'],
  version:['Supported headers are Godot 4.0–4.4 v2 and 4.5 v3.','対応ヘッダーは Godot 4.0〜4.4 の v2 と 4.5 の v3 です。'],
  locked:['Encrypted entries or directories are unsupported.','暗号化されたファイルやディレクトリは非対応です。'],
  bundle:['Sparse bundles and unknown flags are unsupported.','スパース形式や未知のフラグには対応しません。'],
  limit:['Limit reached. Use up to 32,000 entries per pack, 60,000 combined and 16 MiB of directories.','上限は各パック 32,000 件、全体 60,000 件、目録合計 16 MiB です。'],
  duplicate:['The same path occurs twice within one pack.','同じパックの中でパスが重複しています。'],
  pinlimit:['Remove a pin before adding another. Up to 10 pins.','指定は 10 件までです。別の指定を解除してください。']
 }[code]||['Unsupported path, damaged directory or read failure. Check the files.','非対応のパス、目録の破損、読み取りエラーが考えられます。']
 return text(...message)
}
function top(){
 document.documentElement.lang=ja?'ja':'en'
 $('language').textContent=ja?'English':'日本語';$('language').lang=ja?'en':'ja'
 $('manual').textContent=text('Guide','ガイド')
 $('examples').textContent=text('Practice','練習')
 if(pro){$('open').textContent=text('Open packs','PCK を開く');$('recall').hidden=mode!=='user';$('recall').textContent=text('Reuse plan','計画を再利用')}
 $('save').textContent=text('Export ZIP ↓','ZIP 出力 ↓')
}
function order(){
 $('order').innerHTML='<div class="row"><div><h1>'+text('Pack load order','パックの読み込み順')+'</h1>'+para(text('First pack sets the base. Move a pack or change how it handles an existing path.','先頭が基本パックです。順番や既存パスの扱いを変更できます。'))+'</div><div class="kind">'+(mode==='user'?local():text('Practice / ','練習 / ')+label(mode))+'</div></div><div class="packs" style="--num:'+Math.min(4,m.packs.length)+'">'+m.order.map((id,i)=>{
 const p=m.packs[id-1],nm=enc(p.name),ar=(d,txt)=>button(d<0?'up':'down',d<0?'←':'→','data-id="'+id+'" title="'+txt+'" aria-label="'+txt+' '+nm+'"',i+d<0||i+d>=m.order.length)
 return '<div class="pack" data-pack="'+id+'"><div class="key">'+chip(id)+'<span class="name">'+nm+'</span></div><small>'+p.version+' / '+p.entries.size+text(' paths',' パス')+'</small><div class="row">'+(i?'<select aria-label="'+text('Mode','動作')+' '+nm+'" data-mode="'+id+'"><option value="replace">'+text('Replace','上書き')+'</option><option value="keep"'+select(m.keep.has(id),true)+'>'+text('Keep existing','既存を保持')+'</option></select>':'<span class="base">'+basename()+(m.keep.has(id)?text(' · Keep if moved',' ・ 移動後は保持'):'')+'</span>')+'<span class="arrows">'+ar(-1,text('Load earlier','前へ'))+ar(1,text('Load later','後へ'))+'</span></div></div>'
 }).join('')+'</div>'
}
function solution(){
 const blocked=!a.best,empty=!m.pins.size,ready=a.swaps===0
 const v=blocked?text('No order fits','順番では解決できません'):empty?text('Choose a path to pin a provider','パスを選び、提供元を指定'):ready?text('All pins match','すべての指定に一致'):text(a.count+' of '+a.total+' orders '+(a.count===1?'fits':'fit'),a.total+' 通り中 '+a.count+' 通りが一致')
 const hint=blocked?text('One smallest conflicting set','最少の競合例')+' · '+a.blockers.map(enc).join(' + '):empty?text('The first pack stays fixed in suggestions. A removal always clears its path.','候補では先頭を固定します。削除指定は常に優先されます。'):text(a.met+'/'+m.pins.size+' pins match now · '+a.swaps+(a.swaps===1?' adjacent swap · ':' adjacent swaps · ')+a.side+(a.side===1?' other path changes':' other paths change'),'現在 '+a.met+'/'+m.pins.size+' 件一致 ・ 隣り合う入れ替え '+a.swaps+' 回 ・ 他に '+a.side+' パスが変化')
 const alarm=a.lost?'<p class="alarm">'+text(a.lost+(a.lost===1?' unpinned path':' unpinned paths')+' would disappear. Check Newly missing before applying.','指定外で '+a.lost+' 件が消えます。適用前に「新たな消失」を確認してください。')+'</p>':''
 const rollback=previous?button('rollback',text('Undo apply','適用を戻す')):''
 const act=blocked?button('blockers',text('Review pins','競合を確認')):!ready?button('apply',text('Apply order','順番を適用'),' ',false,'solid'):''
 $('solution').className=blocked?'warn':''
 $('solution').innerHTML='<div><div class="result"><div class="verdict">'+v+'</div>'+(a.best&&!empty?tr(a.best):'')+'</div>'+para(hint)+alarm+'</div><div class="tools">'+rollback+(m.pins.size?button('clear',text('Clear pins','指定を解除')):'')+act+'</div>'
}
function compare(){
 const box=$('compare')
 box.hidden=!a.best||!a.swaps
 box.replaceChildren()
 if(box.hidden)return
 const labels={moves:text('Fewest swaps','入れ替え最少'),paths:text('Fewest other changes','他の変更を最少に'),missing:text('Fewest disappearances','消えるパスを最少に')}
 const metric=(n,t)=>'<span><b>'+n+'</b> '+t+'</span>'
 const entry=([key,c])=>{
  const active=key===a.priority
  const content='<span class="rank-label">'+labels[key]+'<i>'+(active?'✓':'')+'</i></span>'+tr(c.order)+
   '<span class="metrics">'+metric(c.swaps,text(c.swaps===1?'swap':'swaps','回'))+metric(c.side,text(c.side===1?'other change':'other changes','件変更'))+metric(c.lost,text('lost','件消失'))+'</span>'
  return button('priority',content,'data-rank="'+key+'" aria-pressed="'+active+'"',false,'rank')
 }
 const [low,high]=a.range
 const desc=low===high?text('Other changes and losses count only unpinned paths. Different priorities can give the same order.','変更と消失は指定外のパスだけを集計します。優先条件が違っても同じ候補になる場合があります。'):
   text('Even with the fewest swaps, '+low+'–'+high+' unpinned paths can change. Ties favor fewer changes.','同じ最少回数の入れ替えでも、指定外の変更は '+low+'〜'+high+' 件。少ない候補を優先します。')
 let extra=''
 if(a.ties.length>1){
  extra='<div class="tools tie">'+button('tie','←','data-step="-1" aria-label="'+text('Previous tied order','前の同点候補')+'"')+'<b>'+text('Tied order ','同点の候補 ')+(a.selected+1)+' / '+a.ties.length+'</b>'+button('tie','→','data-step="1" aria-label="'+text('Next tied order','次の同点候補')+'"')+'</div>'
 }
 if(a.varied)extra+=button('showvary',text('Compare '+a.varied+(a.varied===1?' path':' paths'),'差のある '+a.varied+' 件を比較'))
 if(a.lost)extra+=button('showlost',text('Review '+a.lost+(a.lost===1?' missing path':' missing paths'),'消える '+a.lost+' 件を確認'),' ',false,'danger')
 box.innerHTML='<div class="row"><h2>'+text('Compare orders','順番を比較')+'</h2><div class="tools">'+extra+'</div></div><div class="priorities">'+Object.entries(a.choices).map(entry).join('')+'</div>'+para(desc)
}
function inspectDelta(which='changes'){
 tab=which;page=0;term=''
 const first=a.rows.find(x=>which==='lost'?x.missing:which==='vary'?x.varies:x.diff&&!x.pinned)||a.rows.find(x=>x.diff)
 if(first){current=first.r.path;page=Math.floor(shown().findIndex(x=>x.r===first.r)/size)}
 filters();list();detail()
}
function categories(){
 return {shared:[text('Shared','重複'),x=>x.r.count>1],pins:[text('Pinned','指定'),x=>x.pinned],changes:[text('Changes','変化'),x=>x.diff],lost:[text('Newly missing','新たな消失'),x=>x.missing],vary:[text('Between orders','候補の差'),x=>x.varies],removed:[text('Absent now','不在'),x=>!x.current],near:[text('Similar','類似'),x=>!!x.r.near],all:[text('All','すべて'),()=>true]}
}
function filters(){
 const search=text('Search all paths','全パスから検索')
 const cats=categories()
 $('filters').innerHTML='<div class="pathbar"><h2>'+text('Resource paths','リソースパス')+'</h2><input id="search" type="search" spellcheck="false" maxlength="512" aria-label="'+search+'" placeholder="'+search+'"></div><div class="tabs">'+Object.keys(cats).map(k=>{
 const [s,sift]=cats[k]
 return button('filter',s+' '+a.rows.filter(sift).length,'data-filter="'+k+'" aria-pressed="'+(tab===k)+'"')
 }).join('')+'</div>'
 $('search').value=term
}
function shown(){const sift=categories()[tab][1],q=term.trim().toLowerCase().replace(/^res:\/\//,'');return a.rows.filter(x=>sift(x)&&x.r.path.toLowerCase().includes(q))}
function list(){
 const rows=shown(),pages=Math.max(1,Math.ceil(rows.length/size))
 page=Math.min(pages-1,Math.max(0,page))
 const names=[text('Path','パス'),text('Now','現在'),text('Proposed','候補'),text('Pin','指定')]
 const mark=(v,style='')=>'<span class="mark '+style+'">'+v+'</span>'
 $('list').innerHTML='<div class="cols labels">'+names.map(n=>'<span>'+n+'</span>').join('')+'</div>'+rows.slice(page*size,(page+1)*size).map(x=>{
   const k=x.r.path
   const alert=x.missing?mark(text('will disappear','消失予定'),'bad'):a.blockers.includes(k)?mark(text('conflict','競合'),'bad'):x.r.near?mark(text('case / form','表記')):x.r.removes?mark(text('removal','削除')):''
   const tip=name(x.current)+' → '+name(x.next)
   return button('inspect','<span class="path">'+enc(k)+' '+alert+'</span><span>'+chip(x.current)+'</span><span class="'+(x.diff?'delta':'')+'">'+chip(x.next)+'</span><span class="pin">'+(x.pinned?chip(m.pins.get(k)):'＋')+'</span>','data-path="'+enc(k)+'" aria-pressed="'+(k===current)+'" title="'+enc(tip)+'"',false,'cols file')
 }).join('')+(rows.length?'':para('<span class="muted" style="display:block;padding:16px">'+text('No matching paths. Try All or clear the search.','対象パスがありません。「すべて」か検索の解除をお試しください。')+'</span>'))+'<div class="row pages"><span>'+rows.length+text(' paths',' 件')+' · '+(page+1)+' / '+pages+'</span><div class="tools">'+button('prev',text('Back','前へ'),'',!page)+button('next',text('Next','次へ'),'',page+1>=pages)+'</div></div>'
}
function detail(){
 const r=m.paths.get(current)
 if(!r){$('focus').innerHTML=para(text('These packs have no entries.','パックにパスがありません。'));return}
 const pin=m.pins.get(current),sel=m.order.filter(id=>r.ops[id]===1)
 if(r.removes)sel.push(0)
 const section=(order,label)=>{
  if(!order)return ''
  const steps=[],last=Accord.owner(r,order,m.keep,steps)
  const verbs={add:text('Added','追加'),kept:text('Skipped','保持のため除外'),replace:text('Replaced','上書き'),remove:text('Removed','削除')}
  return '<h3>'+label+'</h3>'+steps.map(([id,op])=>'<div class="step '+(id===last?'win':'')+'">'+chip(id)+'<b>'+enc(m.packs[id-1].name)+'</b><small>'+verbs[op]+(id===last?' ✓':'')+'</small></div>').join('')+'<p class="note">'+text('Result','結果')+' · '+enc(name(last))+'</p>'
 }
 const row=a.rows.find(x=>x.r===r)
 const contrast=row.varies?'<div class="alt">'+[text('Fewest swaps','入れ替え最少'),text('Fewest other changes','他の変更を最少に'),text('Fewest disappearances','消えるパスを最少に')].map((goal,i)=>'<div class="row"><b>'+goal+'</b>'+chip(row.options[i])+'</div>').join('')+'</div>':''
 const lock=!row.pinned&&(row.diff||row.varies)?button('lock',text('Pin current result','現在の結果を指定'),' ',m.pins.size>=10):''
 const advice=a.blockers.includes(current)?text('Part of a smallest conflicting set. Change a pin, the base or the loading mode.','最少の競合例に含まれます。指定、基本パック、読み込み設定を見直してください。'):pin===undefined?text('Choose the pack that should supply this path.','このパスの提供元にしたいパックを選びます。'):Accord.owner(r,m.order,m.keep)===pin?text('Already matches.','現在の順で一致します。'):text('Currently different.','現在の順では一致しません。')
 $('focus').innerHTML='<div class="tag">'+text('Path inspector','パスの詳細')+'</div><h2>res://'+enc(current)+'</h2><div class="goal"><label for="want">'+text('Pin the final provider','最終的な提供元を指定')+'</label><select id="want"><option value="">'+text('No preference','指定なし')+'</option>'+sel.map(id=>'<option value="'+id+'"'+select(pin,id)+'>'+enc(name(id))+'</option>').join('')+'</select>'+para(advice)+lock+'</div>'+contrast+section(m.order,text('Current order','現在の順番'))+(a.best&&a.swaps?section(a.best,text('Proposed order','候補の順番')):'')+(r.near?'<div class="note">'+text('Similar spelling, separate paths','表記の近い別のパス')+' · '+r.near.filter(k=>k!==current).slice(0,4).map(enc).join(', ')+'</div>':'')
}
function draw(){
 a=Accord.analyze(m);top();order();solution();compare();filters();list();detail()
 $('foot').innerHTML=para(text('Directory entries only. Remaps, UIDs, caches and dependencies need a fresh engine test. Export includes file and pack names.','目録のみを確認します。リマップ、UID、キャッシュ、依存関係はエンジンを再起動して確認してください。出力にはファイル名とパック名が含まれます。'))
}

function label(k){return {repair:text('Keep the translation','翻訳を残す'),block:text('Conflicting pins','両立できない指定'),restore:text('Restore a file','削除後の復元'),fewer:text('One more swap','あと一度の入れ替え'),loss:text('Save the bell','ベルを残す'),tie:text('Equal moves, different impact','同じ回数、異なる影響')}[k]}
async function load(files,kind){
 busy=true;document.querySelectorAll('header button').forEach(e=>e.disabled=true)
 $('root').inert=true;note(text('Reading directories…','目録の読み込み中…'))
 try{
   const next=await Accord.open(files)
   if(kind==='repair'){next.pins.set(menu,3);next.pins.set('maps/pier.dat',4)}
   if(kind==='block'){next.pins.set(menu,3);next.pins.set('db/prices.json',4)}
   if(kind==='restore'){next.keep.add(2);next.pins.set(bell,2)}
   if(kind==='fewer'){next.order=[3,1,4,2];next.keep=new Set([1,2,4]);next.pins.set('maps/pier.dat',4)}
   if(kind==='loss'){next.order=[3,2,4,1];next.pins.set(menu,4)}
   if(kind==='tie'){next.order=[2,1,3,4];next.keep.add(4);next.pins.set(bell,1)}
   previous=null;m=next;mode=kind;page=0;term='';tab=m.rows.some(x=>x.count>1)?'shared':'all'
   current=kind==='user'?(m.rows.find(r=>r.count>1)||m.rows[0])?.path||'':kind==='restore'||kind==='tie'?bell:kind==='fewer'?'maps/pier.dat':menu
   draw();note()
 }catch(e){note(error(e.message)+' '+(m?text('Previous session retained.','前のセッションを保持しています。'):''))}
 finally{busy=false;$('root').inert=false;document.querySelectorAll('header button').forEach(e=>e.disabled=false)}
}
const demo=k=>load(practiceFiles.map(([name,data])=>new File([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],name)),k)
function dialog(which){
 const practice=which==='practice',d=$(which)
 let html='<div class="row"><h2>'+(practice?text('Try a pack order','読み込み順を試す'):text('How to compare packs','使い方'))+'</h2>'+button('close',text('Close','閉じる'))+'</div>'
 if(practice){
  html+=para(text('Choosing a practice replaces this session. Original files stay untouched.','選ぶと現在のセッションが練習用に切り替わります。元のファイルは変更されません。'))
  const cases=[['repair',text('Keep Kana’s menu and Tidefix’s map. See which two other paths also change.','Kana のメニューと Tidefix のマップを指定。ほかに変わる 2 件を確認します。')],['block',text('Two packs both need to be last. Clear one pin to see a solution.','2 つのパックがそれぞれ最後になる必要があります。片方の指定を解除してください。')],['restore',text('A removal clears the bell. Harbor can add it back even in Keep mode.','削除されたベルを、既存を保持する設定の Harbor で再追加します。')]]
  cases.splice(1,0,
    ['loss',text('One swap fixes the menu but removes the bell. Keep it with three swaps.','1 回の入れ替えでメニューが直り、ベルが消えます。3 回でベルを残しましょう。')],
    ['fewer',text('Trade one extra swap for zero changes outside the pin.','入れ替えを 1 回増やすと指定外のパスをそのまま残せます。')],
    ['tie',text('Two swaps can change zero or four extra paths. Check the tie-break.','同じ 2 回でも指定外の変更が 0 件と 4 件に分かれます。')])
  html+=cases.map(([k,h])=>button('sample',label(k)+'<span>'+h+'</span>','data-case="'+k+'"',false,'choice')).join('')
 }else{
  html+=[pro?text('Choose 2–8 standalone unencrypted Godot PCKs together, including your base. Opening a valid set replaces this session.','基本を含む単独の暗号化されていない Godot PCK を 2〜8 個一括で選びます。読み込めると現在のセッションに代わります。'):text('Demo includes six exercises and ZIP export. Pro opens your own pack files.','Demo は 6 つの練習と ZIP 出力に対応。Pro ではお持ちのパックを開けます。'),
  text('1. Read the cards in order. Use arrows to change the base or move add-ons. P numbers identify packs and stay the same when moved.','1. カードを順に読みます。矢印で先頭の基本パックや追加パックの位置を変更します。P 番号は移動しても変わりません。'),
  text('2. Replace means replace_files=true. Keep existing adds only missing paths. A removal record clears the path in either mode. The base always starts with an empty map.','2. 上書きは replace_files=true。既存を保持する場合は未登録のパスだけを追加。削除指定はどちらでも有効です。先頭は空の状態から読みます。'),
  text('3. Pick a shared path and pin the provider you want. Up to 10 pins. The first pack stays fixed while all add-on orders are tested. Compare adjacent swaps, unpinned provider changes and newly missing unpinned paths. Fewest swaps breaks ties by fewer other changes, then fewer disappearances. All three priorities obey your pins.','3. 重複するパスを選び、提供元を最大 10 件指定します。先頭を固定し、追加パックの全順序を調べます。隣接入れ替え・指定外の変更・指定外の新たな消失を比較します。入れ替え回数が同じなら変更が少なく、次に消失が少ない候補を優先。すべての候補が指定を守ります。'),
  text('4. Check Changes, Newly missing and Between orders. Pin current result protects one path. Inspect the selected order before applying. Export ZIP to review both orders. It includes a private path CSV, plan JSON and an English overview. Apply changes only the preview. Undo apply is available until a pin, mode or order edit. Reload clears everything.','4. 「変化」「新たな消失」「候補の差」を確認。「現在の結果を指定」でそのパスを保護できます。適用前に候補を確認し、両方の順番を ZIP で保存します。非公開のパス CSV、計画 JSON、英語の概要を含みます。適用は表示のみで、指定・設定・順番を編集する前なら戻せます。再読み込みでリセットされます。'),
  ...(pro?[text('To recheck a build, open the new packs with matching names. Reuse plan reads the exported plan.json and restores the saved current order, modes and pins. It recalculates the proposal.','ビルドを再確認する場合は、同名の新しいパックを開きます。「計画を再利用」で出力した plan.json を選ぶと、保存時の順番、設定、指定を復元し、候補を再計算します。')]:[]),
  text('A check mark identifies the final provider for an exact directory path. It does not verify content. Test in the intended game. See Guide.txt for support limits.','チェック印は目録の同一パスを最終的に提供するパックです。内容は検証しません。実際のゲームでお試しください。制限は Guide.txt をご確認ください。')].map(para).join('')
 }
 d.innerHTML=html;d.showModal()
}
function changeTab(k){
 tab=k;page=0;term='';filters();list()
}
function start(){
 top()
 $('language').onclick=()=>{ja=!ja;note();draw()}
 $('manual').onclick=()=>dialog('help')
 $('examples').onclick=()=>dialog('practice')
 $('save').onclick=()=>{
  try{
   const data=zip(handoff(m,a,mode!=='user')),link=document.createElement('a')
   link.download='PackAccord-'+(mode==='user'?'review':'practice')+'.zip'
   const url=URL.createObjectURL(data);link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch{note(text('Could not export. Try a smaller set.','出力に失敗しました。少ないパックでお試しください。'))}
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='search'){term=e.target.value;page=0;if(term&&tab!=='all'){tab='all';document.querySelectorAll('[data-filter]').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.filter==='all')))}list()}
 })
 document.addEventListener('change',e=>{
  const t=e.target
  if(t.dataset.mode){
    previous=null;m.tie=null
    const id=+t.dataset.mode
    if(t.value==='keep')m.keep.add(id);else m.keep.delete(id)
    draw()
  }else if(t.id==='want'){
    if(t.value==='')m.pins.delete(current)
    else if(!m.pins.has(current)&&m.pins.size>=10){detail();note(error('pinlimit'));return}
    else m.pins.set(current,+t.value)
    previous=null;m.tie=null;note();draw();$('want').focus({preventScroll:true})
  }
 })
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-go]');if(!b||busy)return
  const d=b.dataset,k=d.go
  if(k==='close'||k==='sample'){b.closest('dialog').close();if(k==='sample')demo(d.case);return}
  note()
  if(k==='inspect'){current=d.path;list();detail();if(matchMedia('(max-width:840px)').matches)$('focus').scrollIntoView({block:'start'});return}
  if(k==='filter'){changeTab(d.filter);return}
  if(k==='next'||k==='prev'){page+=k==='next'?1:-1;list();return}
  if(k==='blockers'){current=a.blockers[0];changeTab('pins');detail();return}
  if(k==='rollback'&&previous){
    m.order=previous.order;m.tie=previous.tie;previous=null;tab='changes';term='';page=0;draw();return
  }
  if(k==='lock'){
    const row=a.rows.find(x=>x.r.path===current)
    if(!row||row.pinned||m.pins.size>=10)return
    m.pins.set(current,row.current);previous=null;m.tie=null;tab='pins';term='';page=0
    draw();return
  }
  if(k==='showvary'){inspectDelta('vary');$('board').scrollIntoView({block:'start'});return}
  if(k==='showlost'){inspectDelta('lost');$('board').scrollIntoView({block:'start'});return}
  if(k==='priority'||k==='tie'){
    if(k==='priority'){if(m.priority!==d.rank)m.tie=null;m.priority=d.rank}
    else m.tie=a.ties[(a.selected+Number(d.step)+a.ties.length)%a.ties.length].slice()
    a=Accord.analyze(m);solution();compare();inspectDelta()
    const anchor=k==='priority'?'[data-rank="'+m.priority+'"]':'[data-step="'+d.step+'"]'
    document.querySelector(anchor)?.focus({preventScroll:true})
    return
  }
  if(k==='apply'&&a.best)previous={order:m.order.slice(),tie:m.tie?.slice()||null}
  if(['clear','up','down'].includes(k))previous=null
  if(['clear','apply','up','down'].includes(k))m.tie=null
  if(k==='clear'){m.pins.clear();tab=a.shared?'shared':'all';term='';page=0}
  if(k==='apply'&&a.best){m.order=a.best.slice();tab='pins';term='';page=0}
  if(k==='up'||k==='down'){
    const i=m.order.indexOf(+d.id),j=i+(k==='up'?-1:1)
    if(j>=0&&j<m.order.length){[m.order[i],m.order[j]]=[m.order[j],m.order[i]]}
  }
  draw()
 })
 demo('repair')
}
