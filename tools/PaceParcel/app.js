'use strict';
const $=id=>document.getElementById(id);
let ja=navigator.language.toLowerCase().startsWith('ja'),rows=[],sel=0,mainSrc,tabSrc,mainOut,tabOut,sample=true,busy=false,editing=false,original=false,playing=false,cursor=0,elapsed=0,lastTick=0;
const t=(e,j)=>ja?j:e,fmt=ms=>ms.toLocaleString('en-US',{maximumFractionDigits:3});
const size=b=>b<1000?b+' B':(b/1000).toFixed(1)+' kB';
const row=()=>rows[sel],warn=s=>{$('notice').textContent=s};
function node(tag,cls='',txt=''){const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e}
function invoke(id,f){$(id).onclick=()=>{if(!busy)f()}}
function action(label,f,cls=''){const b=node('button',cls,label);b.onclick=()=>{if(!busy)f()};return b}
function opts(el,pairs,value){el.replaceChildren(...pairs.map(([v,label])=>new Option(label,v)));el.value=String(value)}
function paint(c,p){
 c.width=p.w;c.height=p.h;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.putImageData(new ImageData(new Uint8ClampedArray(p.rgba.buffer,p.rgba.byteOffset,p.rgba.length),p.w,p.h),0,0);return c
}
const picture=p=>paint(node('canvas'),p);
function message(code){
 return ({
 pngData:t('Truncated or invalid PNG data.','PNG データ破損・途中終了'),
 pngCRC:t('Chunk CRC mismatch.','CRC 不一致'),
 pngType:t('Use non-interlaced 8-bit PNG or indexed PNG.','非インターレースの 8 bit またはインデックス PNG を使用'),
 pngSig:t('Not a PNG.','PNG ではありません'),
 pngSize:t('Source dimensions must be 1–2048 px.','元画像は各辺 1〜2048 px'),
 count:t('Needs 5–20 frames per file.','1点につき 5〜20 コマ必要'),
 budget:t('42 million decoded pixels per batch. Split the batch.','展開後の合計は 4,200 万画素以内。分割してください'),
 rect:t('Invalid frame bounds, disposal or blend.','フレーム領域または合成方法が不正'),
 first:t('Invalid initial frame size.','最初のコマがキャンバスと不一致'),
 poster:t('Separate poster removed. Check the new first pose.','別の初期画像を除去。先頭の絵を確認'),
 fileLimit:t('16 MB per file.','1ファイル 16 MB 以内'),
 control:t('Damaged animation control or sequence.','APNG の制御情報・順番が不正'),
 static:t('Static PNG. Add an animated sticker instead.','静止画です。動くスタンプを選択'),
 zero:t('Zero delay given a 10 ms timing weight.','0 秒のコマに 10 ms の重みを設定'),
 color:t('Color profile stripped. Check against sRGB.','プロファイルを除去。sRGB と比較してください'),
 blank:t('Empty first pose. Choose a visible frame.','先頭が透明です。見えるコマを選択'),
 opaque:t('Missing fully transparent pixels. Inspect the background.','完全透明な画素のないコマあり。背景を確認'),
 still:t('Every displayed frame is identical.','全コマが同一の絵です'),
 repeat:t('Consecutive repeats kept as separate frames.','連続する同じ絵も別コマのまま保持'),
 empty:t('Transparent hold included. Check the preview.','透明なコマあり。プレビューを確認'),
 margin:t('Check outer padding.','周囲の余白を確認'),
 scale:t('Resized or reframed to fit.','寸法または余白を調整済み'),
 loss:t('Fewer colors. Compare edges before export.','減色あり。輪郭を比較してください'),
 oversize:t('Above 1 MB. Try fewer colors.','1 MB 超過。減色をお試しください'),
 verify:t('Export readback differs. Export stopped.','書き戻し不一致。出力を中止しました'),
 blocked:t('Fix the set before export.','問題を解消後に出力してください')
 })[code]||t('Unable to process file. Check input and browser support.','処理できません。ファイルとブラウザの対応を確認してください。')
}
function report(e){return message(e.code)+(e.info!==undefined&&e.info!==''?' ('+String(e.info).slice(0,50)+')':'')}
function language(){
 document.documentElement.lang=ja?'ja':'en';
 for(const e of document.querySelectorAll('[data-ja]'))e.textContent=ja?e.dataset.ja:e.dataset.en;
 $('lang').textContent=ja?'EN':'日本語';
 $('manual').replaceChildren(...[
  t('Practice uses eight original courier cats. #01 takes 996 ms per loop. Repairing it adds 4 ms across the 12 frames. #02 loops forever. #05 starts empty. Click a pose to choose the shop still.','練習用は配達ねこ 8 点。01 は 996 ms の 1 周を 12 コマのまま 4 ms 延ばします。02 は無限ループ、05 は先頭が透明。下の絵で店頭に出る先頭を選べます。'),
  t('Pro opens sticker APNG files (.png / .apng) together in natural filename order. Leave out main.png and tab.png. Add appends to your own set. Originals stay untouched. A failed import keeps the last good set. Close or reload to discard work.','Pro はスタンプ本体の APNG（.png / .apng）をまとめて開き、ファイル名の自然順で並べます。main.png と tab.png は除外してください。追加も可能です。原本はそのまま。読み込みに失敗すると直前のセットを保持。閉じるか再読込で作業内容は消えます。'),
  t('Input: 5–20 frames, non-interlaced 8-bit or indexed PNG. Up to 24 files, 16 MB each, 2048 px per side, 42M total frame pixels. Separate posters are dropped. No GIF, ZIP or still sequence.','入力は 5〜20 コマ、非インターレースの 8 bit またはインデックス PNG。最大 24 点、各 16 MB、各辺 2048 px、展開後合計 4200 万画素。別ポスターは破棄。GIF・ZIP・連番静止画は非対応。'),
  t('The output plan rounds a cycle to 1–4 whole seconds and caps plays at four seconds total. Ratio mode assigns integer milliseconds with a 10 ms floor. Before shows original order. After repeats for inspection, regardless of the saved play count. Playback in other apps may differ.','出力は 1 周を 1〜4 秒の整数に丸め、合計 4 秒まで。比率モードでは 10 ms を下限に整数ミリ秒を配分します。元画像は元の順番で表示。出力プレビューは指定回数にかかわらず確認用に繰り返します。他のアプリの再生には差が出ます。'),
  t('Invalid dimensions are fitted automatically. Trim uses the union of visible pixels across all poses. Main and tab are derived independently from the chosen sticker and its first pose. Check their small previews for padding, type and legibility. Color profiles and metadata are discarded. No background removal.','規定外のサイズは自動調整します。余白調整は全コマ共通の描画範囲を使用。メインとタブは別々に選択でき、タブは先頭の絵を使います。余白・文字・縮小時の見やすさは目視確認。プロファイルとメタ情報は除去。背景削除機能はありません。'),
  t('Proof ZIP includes review files and original names in AUDIT.json even for incomplete or blocked sets. Image ZIP requires 8, 16 or 24, with no blocking issues. It contains images only. Open the images and check the latest submission rules. No portal login, upload, rights review or guarantee of approval. Practice artwork is for local learning only.','確認用 ZIP は未完成でも出力可能。AUDIT.json に元のファイル名を含みます。画像 ZIP は 8・16・24 点でブロック項目がない場合のみ。画像だけを収録します。画像と最新の入稿条件はご自身で確認。自動申請・権利確認・審査保証はありません。練習素材は端末内の練習専用です。')
 ].map(s=>node('p','',s)))
}
function localChecks(r){
 const {src,plan}=r,timing=exact(src.frames);
 return !timing.whole||src.plays!==plan.plays||timing.value!==plan.seconds||!valid(src.w,src.h)||plan.first||plan.colors||plan.uniform||plan.trim||src.flags.includes('zero')||src.flags.includes('poster')||src.frames.some((f,i)=>f.n*1000!==r.result.frames[i].n*f.d)
}
function refreshList(){
 const list=$('list'),top=list.scrollTop,left=list.scrollLeft;
 list.replaceChildren(...rows.map((r,i)=>{
  const b=action('',()=>{sel=i;redraw(true)},'slot'+(sel===i?' chosen':''));
  b.setAttribute('aria-pressed',String(i===sel));b.title=r.name;
  const text=node('div'),timing=exact(r.src.frames);
  text.append(node('b','',r.name),node('small','',fmt(timing.value*1000)+' ms × '+(r.src.plays||'∞')));
  const err=r.result.errors.length,change=localChecks(r);
  b.title=r.name+' · '+timing.num+'/'+timing.den+' s × '+(r.src.plays||'∞')+' → '+r.plan.seconds+' s × '+r.plan.plays;
  b.append(node('span','ind',pad(i+1)),picture(r.result.frames[0]),text,node('span',err?'bad':change?'note':'ok',err?'!':change?'↻':'✓'));
  return b
 }));
 list.scrollTop=top;list.scrollLeft=left;
 const a=list.children[sel],r=list.getBoundingClientRect(),s=a.getBoundingClientRect();
 if(s.bottom>r.bottom)list.scrollTop+=s.bottom-r.bottom+4;
 if(s.top<r.top)list.scrollTop-=r.top-s.top+4;
 if(s.right>r.right)list.scrollLeft+=s.right-r.right+4;
 if(s.left<r.left)list.scrollLeft-=r.left-s.left+4;
 $('counter').textContent=rows.length+' / 24';
 $('before').disabled=sel===0;$('after').disabled=sel+1===rows.length;
 const tools=$('listTools');
 tools.replaceChildren(node('span','',t('↻  Adjusted plan','↻  調整あり')));
 if(!sample){
  const del=action(t('Remove','除外'),()=>removeRow(),'link');del.disabled=rows.length===1;tools.append(del);
  const add=action(t('+ Add','＋追加'),()=>pick(true),'link');add.disabled=rows.length===24;tools.append(add)
 }else tools.append(node('span','',t('Practice only','練習専用')))
}
function drawFrame(){
 if(!row())return;
 const f=original?row().src.frames:row().result.frames,p=f[cursor];
 paint($('preview'),p);
 $('dimensions').textContent=p.w+' × '+p.h+' px';
 $('position').textContent=pad(cursor+1)+' / '+pad(f.length);
 $('elapsed').textContent=fmt(1000*p.n/p.d)+' ms';
 $('seek').max=f.length-1;$('seek').value=cursor;
 const j=original?cursor:row().result.ordered[cursor];
 for(const [i,el] of Array.from($('film').children).entries())el.classList.toggle('here',i===j)
}
function stop(){
 playing=false;$('play').textContent='▶';elapsed=0
}
function tick(now){
 if(playing&&!busy&&row()){
  elapsed+=Math.min(now-lastTick,200);
  const f=original?row().src.frames:row().result.frames;
  const ms=()=>Math.max(10,1000*f[cursor].n/f[cursor].d);
  const old=cursor;
  while(elapsed>=ms()){elapsed-=ms();cursor=(cursor+1)%f.length}
  if(old!==cursor)drawFrame()
 }
 lastTick=now;requestAnimationFrame(tick)
}
function showMode(before){
 stop();original=before;cursor=0;
 $('original').classList.toggle('on',before);$('output').classList.toggle('on',!before);
 drawFrame()
}
function renderEditor(){
 const r=row(),s=r.src,p=r.plan,out=r.result,time=exact(s.frames);
 $('number').textContent=pad(sel+1);$('file').textContent=r.name;$('file').title=r.name;
 $('source').textContent=t('IN  ','元  ')+fmt(time.value*1000)+' ms × '+(s.plays||'∞');
 $('target').textContent='→ '+(p.seconds*1000)+' ms × '+p.plays;
 const diff=p.seconds*1000-time.value*1000;
 $('fraction').textContent=(diff>1e-7?'+':'')+fmt(Math.abs(diff)<1e-7?0:diff)+' ms '+t('/ loop','/ 周');
 $('fraction').title=time.num+'/'+time.den+' s';
 $('total').textContent=p.seconds*p.plays+' s '+t('total','合計');
 opts($('seconds'),[1,2,3,4].map(i=>[i,i+' s']),p.seconds);
 opts($('plays'),[1,2,3,4].filter(i=>i*p.seconds<=4).map(i=>[i,'× '+i]),p.plays);
 $('rhythm').value=p.uniform?'even':'ratio';$('trim').checked=p.trim;$('colors').value=p.colors;
 const oldScroll=$('film').scrollLeft;
 $('film').style.setProperty('--poses',s.frames.length);
 $('film').replaceChildren(...s.frames.map((f,i)=>{
  const n=out.frames[out.ordered.indexOf(i)].n,b=action('',()=>change({first:i}),'pose'+(p.first===i?' lead':''));
  b.title='#'+(i+1)+' · '+f.n+'/'+f.d+' s → '+n+' ms';
  b.setAttribute('aria-label',b.title);b.append(picture(out.frames[out.ordered.indexOf(i)]),node('span','',n+' ms'));return b
 }));
 $('film').scrollLeft=oldScroll;
 $('fileSize').textContent=size(s.size)+' → '+size(out.bytes.length)+' / 1 MB';
 const rate=Math.round((out.bytes.length/s.size-1)*100);
 $('saving').textContent=(rate>0?'+':'')+rate+'%';
 $('meter').style.width=Math.min(100,out.bytes.length/10000)+'%';
 $('meter').style.background=out.bytes.length>1000000?'var(--red)':'var(--teal)';
 const checks=out.errors.map(c=>node('div','bad','!  '+message(c)));
 if(!checks.length)checks.push(node('div','ok',t('✓  Decoded and checked · ','✓  出力を再読込済み · ')+out.frames.length+t(' frames',' コマ')));
 if(out.notes.length)checks.push(node('div','note',out.notes.map(message).join(' ')));
 $('checks').replaceChildren(...checks);$('single').disabled=out.errors.length>0;
 showMode(false)
}
function setStatus(){
 const failed=rows.filter(r=>r.result.errors.length).length;
 const count=[8,16,24].includes(rows.length),ready=!failed&&count&&!mainOut.result.errors.length&&!tabOut.errors.length;
 const labels=rows.map((r,i)=>[i,'#'+pad(i+1)]),ex=$('extras');ex.replaceChildren();
 for(const [key,ref,p,errors] of [['main',mainSrc,mainOut.result.frames[0],mainOut.result.errors],['tab',tabSrc,tabOut,tabOut.errors]]){
  const ship=node('label','ship'),choices=node('select'),wrap=node('div');
  opts(choices,labels,rows.indexOf(ref));choices.id=key+'Pick';
  choices.onchange=()=>run(async()=>{
   const src=rows[+choices.value];
   await regenerate(key==='main'?src:mainSrc,key==='tab'?src:tabSrc);editing=true;
   redraw()
  });
  const name=node('b',errors.length?'bad':'',key+'.png');name.title=p.w+' × '+p.h;
  wrap.append(name,choices);ship.append(picture(p),wrap);ex.append(ship)
 }
 const state=failed?t(failed+' blocked. Select ! to inspect.',failed+' 点に問題。! を確認'):mainOut.result.errors.length?'main.png · '+message(mainOut.result.errors[0]):tabOut.errors.length?'tab.png · '+message(tabOut.errors[0]):!count?t('Needs 8, 16 or 24 stickers','8・16・24 点で出力可'):t(rows.length+2+' images · checks passed',(rows.length+2)+' ファイル・検査通過');
 $('verdict').replaceChildren(node('b',ready?'':'warn',state),node('span','',sample?t('Practice only · do not submit','練習専用・申請不可'):t('Review art and rights separately','絵と権利は別途確認')));
 $('send').disabled=!ready;
 $('proof').title=t('Includes audit with input names','元のファイル名を含む確認用');
 $('title').textContent=sample?t('The courier cats','配達ねこのスタンプ'):t('Your sticker set','マイスタンプ');
 $('kicker').textContent=(sample?t('PRACTICE SET','練習セット'):t('LOCAL SET','ローカル'))+'   /   APNG   '+pad(rows.length);
 $('sample').disabled=sample&&!editing;
}
function redraw(newSel=false){
 if(!rows.length)return;
 if(newSel)$('film').scrollLeft=0;
 refreshList();renderEditor();setStatus()
}
function lock(on){
 busy=on;document.body.dataset.busy=on?'true':'false';
 for(const el of document.querySelectorAll('.desk,.dispatch,.ops,header'))el.inert=on
}
async function run(fn){
 if(busy)return;
 stop();lock(true);warn('');
 try{await fn()}
 catch(e){warn(report(e));if(rows.length)redraw()}
 finally{lock(false)}
}
async function extra(m,tb){
 const main={...m,result:await makeEntry(m.src,m.plan,true)};
 const tab=await prepareTab(tb.result.frames[0]);tab.label=tb.name;
 return {main,tab}
}
async function regenerate(m,tb){
 const {main,tab}=await extra(m,tb);
 mainSrc=m;tabSrc=tb;mainOut=main;tabOut=tab
}
async function batch(inputs,practice,append=false){
 need(inputs.length&&inputs.length+(append?rows.length:0)<=24,'countBatch');
 let budget=42000000-(append?rows.reduce((s,r)=>s+r.src.w*r.src.h*r.src.frames.length,0):0);
 const collected=[],failed=[];
 for(const [i,item] of inputs.entries()){
  warn(t('Reading and verifying ','読込と再検査中 ')+(i+1)+' / '+inputs.length);
  try{
   need(item.size<=16000000,'fileLimit');
   const src=await readAP(await item.bytes(),budget);
   budget-=src.frames.length*src.w*src.h;
   const plan=defaultPlan(src);
   collected.push({name:item.name,src,plan,result:await makeEntry(src,plan)})
  }catch(e){failed.push(item.name+' — '+report(e))}
 }
 if(failed.length){
  warn(t('Batch not loaded. Previous set unchanged.\n','読込中止。直前のセットを保持しています。\n')+failed.join('\n'));return
 }
 const arr=append?[...rows,...collected]:collected;
 if(!append)await regenerate(arr[0],arr[0]);
 rows=arr;sel=rows.indexOf(collected[0]);sample=practice;editing=append||!practice;
 warn('');redraw(true)
}
function practice(){
 if(editing&&!confirm(t('Replace the current set with practice stickers?','作業中のセットを練習用に置き換えますか？')))return;
 run(()=>batch(seeds.map(([name,b64])=>({name,size:0,bytes:()=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0))})),true))
}
function change(patch,all=false){
 run(async()=>{
  const prior=rows,arr=[];
  for(const [i,r] of prior.entries()){
   if(!all&&i!==sel){arr.push(r);continue}
   if(all)warn(t('Re-timing ','再計算中 ')+(i+1)+' / '+rows.length);
   const plan={...r.plan,...patch};
   plan.plays=Math.min(plan.plays,Math.floor(4/plan.seconds));
   arr.push({...r,plan,result:await makeEntry(r.src,plan)})
  }
  if(all||row()===mainSrc||row()===tabSrc)await regenerate(arr[prior.indexOf(mainSrc)],arr[prior.indexOf(tabSrc)]);
  rows=arr;editing=true;warn('');redraw()
 })
}
function shift(dir){
 const j=sel+dir;if(!rows[j])return;
 [rows[j],rows[sel]]=[rows[sel],rows[j]];sel=j;editing=true;redraw(true)
}
function removeRow(){
 if(rows.length<2||!confirm(t('Remove from the working set?','作業中のセットから外しますか？')))return;
 run(async()=>{
  const next=rows.filter(r=>r!==row());
  await regenerate(mainSrc===row()?next[0]:mainSrc,tabSrc===row()?next[0]:tabSrc);
  rows=next;sel=Math.min(sel,rows.length-1);redraw(true)
 })
}
function save(name,data){
 const a=node('a');a.download=(sample?'Practice-':'PaceParcel-')+name;a.href=URL.createObjectURL(data);
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function sheet(){
 const canvas=node('canvas');canvas.width=1040;canvas.height=52+Math.ceil(rows.length/4)*237;
 const c=canvas.getContext('2d',{willReadFrequently:true});
 c.fillStyle='#212a32';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='white';c.font='bold 20px Consolas';c.fillText('PaceParcel    /    FIRST FRAMES'+(sample?'    /    PRACTICE ONLY':''),18,33);
 for(const [i,r] of rows.entries()){
  const x=i%4*260+8,y=52+Math.floor(i/4)*237,p=r.result.frames[0],s=Math.min(228/p.w,179/p.h);
  c.fillStyle='#fff9ec';c.fillRect(x,y,244,223);c.drawImage(picture(p),x+122-p.w*s/2,y+94-p.h*s/2,p.w*s,p.h*s);
  c.fillStyle=r.result.errors.length?'#c8371f':'#0a584d';c.font='bold 16px Consolas';
  c.fillText(pad(i+1)+'.png   '+r.plan.seconds+'s × '+r.plan.plays+'  '+size(r.result.bytes.length),x+13,y+209)
 }
 return Pixels.encode({w:canvas.width,h:canvas.height,rgba:new Uint8Array(c.getImageData(0,0,canvas.width,canvas.height).data)})
}
function exportZip(proof){
 run(async()=>{
  const out=deliver(rows,mainOut,tabOut,proof,proof?await sheet():null);
  save(proof?'Review.zip':'Images.zip',out);
  warn(proof?t('Review only. AUDIT.json contains original names.','確認用です。AUDIT.json に元のファイル名を含みます。'):sample?t('Practice only. Do not submit this artwork.','練習専用です。この素材で申請しないでください。'):t('Images only. Check your stickers in the destination app.','画像のみの ZIP。実際の環境で再生をご確認ください。'))
 })
}
invoke('lang',()=>{ja=!ja;language();redraw()});
invoke('sample',practice);
invoke('help',()=>{$('guide').showModal();stop()});invoke('close',()=>$('guide').close());
invoke('before',()=>shift(-1));invoke('after',()=>shift(1));
invoke('reset',()=>change(defaultPlan(row().src)));
invoke('apply',()=>{if(!confirm(t('Apply these seconds, plays and rhythm to every sticker?','全点に秒数・ループ数・コマ割りを適用しますか？')))return;const {seconds,plays,uniform}=row().plan;change({seconds,plays,uniform},true)});
invoke('single',()=>save(pad(sel+1)+'.png',new Blob([row().result.bytes],{type:'image/png'})));
invoke('send',()=>exportZip(false));invoke('proof',()=>exportZip(true));
invoke('original',()=>showMode(true));invoke('output',()=>showMode(false));
invoke('play',()=>{if(playing)stop();else{playing=true;lastTick=performance.now();$('play').textContent='Ⅱ'}});
for(const id of ['seconds','plays','colors'])$(id).onchange=()=>change({[id]:+$(id).value});
$('seek').oninput=()=>{stop();cursor=+$('seek').value;drawFrame()};
$('rhythm').onchange=()=>change({uniform:$('rhythm').value==='even'});
$('trim').onchange=()=>change({trim:$('trim').checked});
for(const b of document.querySelectorAll('.sw'))b.onclick=()=>{
 $('stage').className=b.dataset.bg;
 for(const n of document.querySelectorAll('.sw'))n.classList.toggle('current',n===b)
};
language();requestAnimationFrame(tick);practice()
