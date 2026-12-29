const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
let ja=navigator.language.startsWith('ja'),sample=true,docs=[],pages=[],current=null,selected=new Map(),historyStack=[],cfg,engine,family,localFace=null,pending=false,busy=false,part=0;
const t=(a,b)=>ja?b:a;
const names=()=>({
 all:t('All','全件'),ready:t('Same rows','同じ行数'),extra:t('More rows','行追加案'),review:t('Check','要確認'),fits:t('Fits','幅内'),pick:t('Staged','選択済み')
});
function message(code){
 const lookup={
  PROFILE:['Open an extracted RowKeeper MZ 1.0 profile.json. Load the same local font first if it used one.','書き出した RowKeeper MZ 1.0 の profile.json を指定してください。ローカルフォントを使った場合は先に同じファイルを開いてください。'],
  FILES:['Select Map001–999.json, CommonEvents.json or Troops.json. Actors.json and System.json are optional.','Map001～999.json、CommonEvents.json、Troops.json を選択。Actors.json と System.json は任意です。'],
  DEPTH:['Object nesting exceeds 79 levels.','階層が深すぎます。'],
  JSON:['Invalid JSON. No files replaced.','JSON を読み込めません。変更していません。'],
  ENCODING:['Expected UTF-8 JSON.','UTF-8 の JSON が必要です。'],
  DUP:['Duplicate file name or JSON property. Load only one project.','同名ファイルか重複キーがあります。1 作品ずつ読み込んでください。'],
  SHAPE:['Unexpected data shape. Use the original MZ data names.','形式が一致しません。MZ の data 内のファイル名を使ってください。'],
  STRUCT:['Incomplete 101 / 401 sequence or invalid event list.','101 / 401 の並び、またはイベントリストを確認してください。'],
  MZ:['Show Text needs all five MZ parameters, including the speaker.','名前を含む MZ の文章パラメータ 5 個が必要です。'],
  LIMIT:['Up to 64 files, 6 MiB each, 16 MiB together, 4,000 messages and 300,000 text units.','最大 64 件、各 6 MiB、計 16 MiB、4,000 文章、本文 30 万 UTF-16 単位。'],
  EMPTY:['No Show Text blocks found.','「文章の表示」がありません。'],
  ROUND:['Export verification failed. Nothing saved.','書き出しの照合に失敗。保存を中止しました。'],
  CAST:['Enter one example per line. Use N[1]=Ada or V[3]=7|100. No duplicate keys or escapes.','N[1]=アヤ または V[3]=7|100 の形で 1 行ずつ入力。重複や制御文字は使えません。'],
  LENGTH:['Over four lines, 600 units or invalid Unicode. Inspect in MZ.','4 行・600 単位超、または不正な文字です。MZ で確認してください。'],
  SCRIPT:['Possible plugin tag, control character or unsupported script direction. Width unavailable.','プラグイン用タグ、特殊文字、または非対応の文字方向を含むため幅を算出しません。'],
  VALUE:['Supply every variable, name and currency code in the width model.','変数・名前・通貨単位を「置換の試算」に補ってください。'],
  CONTROL:['Contains unmodelled controls such as font, position or line speed. Read only.','サイズ・座標・行速度など非対応の制御文字を含むため読み取りのみです。'],
  SPACE:['Blank rows, padding or repeated spaces. Keep the original spacing and review in MZ.','空行や字下げ、連続スペースがあります。間隔を保つため手作業で確認してください。'],
  TIGHT:['No suitable break pattern in four lines. Shorten the copy or widen the window.','4 行以内の改行案がありません。文章を短くするか、ウィンドウを広げてください。'],
  TALL:['Large font. Check height manually.','文字が大きいため高さを確認してください。'],
  NARROW:['Less than 50 px left for text. Check the width model.','本文が 50 px 未満です。幅を確認してください。'],
  FONT:['Choose a valid local TTF / OTF / WOFF / WOFF2 up to 20 MiB.','20 MiB 以内の有効な TTF / OTF / WOFF / WOFF2 を選択してください。'],
  SETTINGS:['Width model outside its range. Check the settings, including System.json.','幅の設定が範囲外です。System.json も確認してください。'],
  ERROR:['Could not complete this step. Check the input and try again.','処理できませんでした。入力内容をご確認ください。']};
 return t(...(lookup[code]||lookup.ERROR))
}
function warn(s=''){$('warn').hidden=!s;$('warn').textContent=s;if(s)$('warn').scrollIntoView({block:'nearest'})}
function safe(fn){return async e=>{if(busy)return;warn();busy=true;try{await fn(e)}catch(ex){warn((ex.fileNameHint?ex.fileNameHint+' · ':'')+message(ex.message))}finally{busy=false}}}
function fields(){
 const q={family:$('family').value,cast:parseCast($('values').value)};
 for(const k of ['ui','font','face','reserve','icon']){
   assert($(k).checkValidity(),'SETTINGS');q[k]=Number($(k).value)
 }
 return q
}
function model(conf,data,src){
 const face={Sans:'Arial, "Yu Gothic", sans-serif',Serif:'Georgia, "Yu Mincho", serif',Mono:'Consolas, monospace',Local:'RKLocal, Arial, sans-serif'}[conf.family];
 const family=conf.font+'px '+face;
 const ctx=el('canvas').getContext('2d');ctx.font=family;
 const db={actors:data.find(d=>d.actors)?.actors,unit:data.find(d=>d.system)?.system?.unit};
 const engine=analyzer(conf,s=>ctx.measureText(s).width,db);
 const scans=src.map(m=>engine.scan(m));
 return {engine,scans,family}
}
function question(){
 return !selected.size&&!pages.some(m=>m.moved)||confirm(t('Discard staged changes and manual break adjustments?','選択と改行の手動調整を破棄しますか？'))
}
function install(data,example,conf,src,plan,keep=false){
 docs=data;sample=example;cfg=conf;engine=plan.engine;family=plan.family;pages=src;
 pages.forEach((m,i)=>{m.a=plan.scans[i];m.moved=false});
 selected=new Map();historyStack=[];pending=false;
 if(!keep){current=pages[0];$('query').value='';$('filter').value='all';part=0}
 for(const k of ['ui','font','face','reserve','icon','family'])$(k).value=conf[k];
 $('values').value=Object.entries(conf.cast).map(([n,a])=>n+'='+a.join('|')).join('\n');
 paint()
}
function openSet(data,example){
 const src=limits(data),system=data.find(d=>d.system)?.system;
 const conf={ui:system?system.width:816,font:system?system.font:26,reserve:12,face:160,icon:32,family:!example&&localFace&&cfg?.family==='Local'?'Local':'Sans',cast:parseCast(example?t('N[1]=Ada|Charlotte\nV[2]=12','N[1]=アヤ|シャルロット\nV[2]=12'):'')};
 if(!(conf.ui>=300&&conf.ui<=3840&&conf.font>=12&&conf.font<=32))throw Object.assign(Error('SETTINGS'),{fileNameHint:'System.json'});
 const plan=model(conf,data,src);
 if(question())install(data,example,conf,src,plan)
}
function recheck(){
 const conf=fields(),plan=model(conf,docs,pages);
 if(question())install(docs,sample,conf,pages,plan,true)
}
function mark(){
 pending=true;buttons()
}
function translate(){
 document.documentElement.lang=ja?'ja':'en';
 for(const a of document.querySelectorAll('[data-t]'))a.textContent=t(...a.dataset.t.split('|'));
 $('lang').textContent=ja?'English':'日本語';
 $('query').placeholder=t('Search text','文章を検索');
 $('help').title=t('How to use','使い方');
 $('editionNote').textContent=pro?t('Pro · MZ JSON → local ZIP · No plugin required','Pro ・ MZ の JSON から ZIP へ ・ プラグイン不要'):t('Demo · Lighthouse practice only · Open your files in Pro','Demo ・ 灯台の作例専用 ・ 自作ファイルは Pro で対応');
}
function list(){
 const status=$('filter').value||'all',query=$('query').value.trim().toLowerCase();
 return pages.filter(m=>(status==='all'||m.a.status===status||status==='pick'&&selected.has(m))&&(!query||[m.name,m.event,m.ev,m.speaker,...m.rows].join(' ').toLowerCase().includes(query)))
}
function badge(m){
 const kind=selected.has(m)?'pick':m.a.status;
 return el('span',names()[kind],'badge '+kind)
}
function queue(){
 const nm=names(),counts={all:pages.length,ready:0,extra:0,review:0,fits:0,pick:selected.size};
 for(const m of pages)counts[m.a.status]++;
 const old=$('filter').value||'all';$('filter').replaceChildren();$('summaryCounts').replaceChildren();
 for(const [k,v]of Object.entries(nm)){
   $('filter').add(new Option(v+' · '+counts[k],k));
   if(k==='pick'||k==='all')continue;
   const b=el('button',undefined,old===k?'sel':'');b.append(el('b',counts[k]),el('span',v));b.onclick=()=>{$('filter').value=k===old?'all':k;filter()};$('summaryCounts').append(b)
 }
 $('filter').value=old;
 const arr=list(),zone=$('inbox');
 if(!arr.includes(current)){current=arr[0]||null;part=0}
 const i=arr.indexOf(current);part=Math.floor(Math.max(0,i)/50);
 const was=zone.scrollTop;zone.replaceChildren();
 if(!arr.length)zone.append(el('p',t('No matches','該当なし'),'no'));
 for(const m of arr.slice(part*50,part*50+50)){
   const b=el('button',undefined,m===current?'sel':'');
   const title=el('span',undefined,'lead');title.append(el('b',m.name.slice(0,-5)+' · '+m.ev),badge(m));
   b.append(title,el('span',m.event.slice(0,60)+'   /   p'+m.pn+'   ·   #'+m.idx,'loc'),el('span',m.rows[0].slice(0,70),'snippet'));
   b.onclick=()=>{current=m;paint()};zone.append(b)
 }
 zone.scrollTop=was;const btn=zone.querySelector('.sel');
 if(btn){const r=btn.getBoundingClientRect(),s=zone.getBoundingClientRect();if(r.bottom>s.bottom)zone.scrollTop+=r.bottom-s.bottom;if(r.top<s.top)zone.scrollTop-=s.top-r.top}
 $('position').textContent=(i+1)+' / '+arr.length;$('previous').disabled=i<=0;$('next').disabled=i<0||i+1>=arr.length;
 $('total').textContent=pages.length+' × 101';
 $('origin').textContent=sample?t('Lighthouse practice','灯台の作例'):t('Project files','読込ファイル')+' × '+docs.length+(docs.some(d=>d.system)?' · System':'')+(docs.some(d=>d.actors)?' · Actors':'');
}
function filter(){current=null;paint()}
function step(d){const a=list();current=a[a.indexOf(current)+d]||current;paint()}
function scene(zone,rows,widths,second){
 zone.replaceChildren();
 if(!rows||!current||!widths.length)return;
 const title=el('div',undefined,'caption'),limit=current.a.limit,over=Math.max(...widths)-limit;
 title.append(el('b',second?(current.a.status==='extra'?t('Editor suggestion','エディタ用の案'):t('After reflow','改行後')):t('Original','変更前')),el('span',widths.join('  ·  ')+'  /  '+limit+' px  '+(over>0?'(+'+over+')':'✓'),over>0?'red':'green'));
 const c=el('canvas'),ctx=c.getContext('2d');
 const hue=second?'#64e1bf':'#ff977e',f=current.face?cfg.face:0,start=22+f,edge=start+limit,W=edge+Math.min(176,Math.max(42,Math.max(...current.a.widths)-limit+19)),step=Math.max(cfg.font+10,cfg.icon+4,36),H=33+step*Math.max(rows.length,2)+18;
 c.width=Math.ceil(W*1.5);c.height=Math.ceil(H*1.5);ctx.scale(1.5,1.5);
 c.setAttribute('aria-label',rows.join('\n'));ctx.fillStyle='#142c3a';ctx.fillRect(0,0,W,H);
 ctx.fillStyle=second?'#1d4248':'#462f37';ctx.fillRect(edge,0,W-edge,H);
 ctx.fillStyle='#6e8a94';for(let i=start;i<edge;i+=20)ctx.fillRect(i,0,1,(i-start)%100===0?9:5);
 ctx.fillStyle=hue;ctx.fillRect(edge,0,2,H);
 const portraitSize=Math.min(f-20,H-25);
 if(portraitSize>20){
   const dx=(f-portraitSize)/2+8,dy=(H-portraitSize)/2;
   if(sample)portrait(ctx,dx,dy,portraitSize,/Finn|フィン/.test(current.speaker));
   else{ctx.strokeStyle='#7197a0';ctx.strokeRect(dx,dy,portraitSize,portraitSize);ctx.fillStyle='#a3c2c9';ctx.font='bold 14px Consolas';ctx.fillText('FACE',dx+5,H/2+5,portraitSize-8)}
 }
 ctx.fillStyle='#9ec0c9';ctx.font='bold 14px Consolas, sans-serif';ctx.fillText(current.speaker.slice(0,42)||'101',start,24,limit-4);
 ctx.textBaseline='middle';ctx.font=family;
 let ink='#fff9e9';
 for(let i=0;i<rows.length;i++){
   const y=32+step*i+step/2;let x=start;
   for(const tok of engine.tokenize(rows[i])){
     if(tok.type==='color'){ink=+tok.raw.slice(3,-1)===0?'#fff9e9':'#67e3c7';continue}
     if(tok.type==='icon'){
       const r=cfg.icon;ctx.fillStyle='#ffd16d';ctx.fillRect(x+1,y-r/2,r,r);ctx.fillStyle='#244756';ctx.font='bold '+Math.max(9,r*.5)+'px Consolas';ctx.fillText(tok.raw.slice(3,-1),x+3,y,r-5);ctx.font=family
     }else if(tok.display){ctx.fillStyle=tok.type==='value'?'#ffd16d':x+tok.w>edge?'#ff9984':ink;ctx.fillText(tok.display,x,y)}
     x+=tok.w
   }
   if(x>W-10){ctx.fillStyle='#4e2e35';ctx.fillRect(W-31,y-16,31,32);ctx.fillStyle='#ffac98';ctx.fillText('…',W-29,y)}
 }
 zone.append(title,c)
}
