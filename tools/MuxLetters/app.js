'use strict'
const $=k=>document.getElementById(k),el=(tag,txt,name)=>{
 const item=document.createElement(tag);if(txt!=null)item.textContent=txt;if(name)item.className=name;return item
}
let jp=false,proof=null,selected=null,mode='all',page=0,demo=true,title='',busy=false
const L=(en,ja)=>jp?ja:en,str=v=>v.split('|')[Number(jp)]
const names={mime:'FFmpeg type|FFmpeg 形式',all:'All runs|全区間',total:'Text cues|字幕行',loss:'New gaps|新たな不足',bad:'Delivery issues|納品側の要確認',width:'Width change|字幅の変化',gain:'Recovered|改善',review:'Manual review|目視確認',same:'No flag|指摘なし',check:'Check B|B を確認',absent:'Name absent|該当名なし',ambiguous:'Multiple matches|候補が複数',style:'Style absent|書体なし',glyph:'Unmapped|未収録',found:'Mapped|対応あり'}
const label=k=>str(names[k]),style=r=>r.font+' · '+r.weight+(r.italic?' Italic':'')
function note(s=''){$('note').hidden=!s;$('note').textContent=s}
function setLang(){
 document.documentElement.lang=jp?'ja':'en';$('lang').textContent=jp?'English':'日本語'
 for(const v of document.querySelectorAll('[data-l]'))v.textContent=str(v.dataset.l)
 $('find').placeholder=L('Find text, font or time','文字・フォント・時刻')
}
function openData(p,practice,name){
 focusGroup=null;deskData=Report.desk(p)
 selected=p.rows.find(x=>x.changed.length)||p.rows.find(x=>x.status==='loss')||p.rows[0];proof=p;demo=practice;title=name;mode='all';page=0;$('find').value='';note();paint()
}
function paint(){
 setLang();if(!proof)return
 const p=proof
 $('srt').disabled=!p.rows.some(x=>(x.status!=='same'||x.review)&&Cues.clock(x.r.finish)>x.r.time)
 $('source').textContent=(demo?L('PRACTICE','練習'):L('LOCAL','ローカル'))+'   /   '+title
 $('caption').textContent=demo&&title==='pier.ass · MIME'?L('Same TTC bytes. The tested FFmpeg subtitles filter skipped B because of its attachment type.','同じ TTC でも添付形式が異なるため、テストした FFmpeg の字幕フィルターは B を読み込みませんでした。'):demo&&title==='partial.ass'?L('Select WФ. A already lacks Ф, but B now also lacks the requested regular face for W.','WФ を選択。A の Ф は未収録で、B では W に必要な標準書体も見つかりません。'):demo?L('Compare the two W’s at 0:02, then check which characters are missing at 0:04.','0:02 の W 2 文字の幅と、0:04 で欠けた文字を確認しましょう。'):L('Compare the same text against two supplied sets. Verify every flagged cue in your player.','同じ字幕を 2 組のフォントで照合します。指摘された行はプレーヤーでご確認ください。')
 $('sets').replaceChildren(...[p.base,p.delivery].map((pack,i)=>{
  const wrap=el('div',null,'slot flex'),heading=el('div'),catalog=el('div',null,'slotNames')
  const type=pack.source==='mkv'?L('attached','添付'):L('loose','単体')
  heading.append(el('strong',i?L('Delivery','納品用'):L('Reference','制作用')),el('small',pack.files.length+' · '+type))
  if(pack.files.some(f=>f.mimeRisk))heading.append(el('small',L('Check MIME','MIME 要確認'),'typeWarn'))
  const list=pack.files.map(f=>Intake.faceLabel(f))
  if(pack.files.some(f=>f.collection))heading.children[1].textContent=pack.sources+L(pack.sources===1?' file · ':' files · ',' 件 · ')+pack.files.length+L(pack.files.length===1?' face':' faces',' 書体')
  catalog.textContent=list.length?list.slice(0,3).join(' / ')+(list.length>3?'  +'+(list.length-3):''):L('No attached fonts','添付フォントなし')
  catalog.title=list.join('\n')
  wrap.append(el('i',i?'B':'A'),heading,catalog);return wrap
 }))
 const tests={all:x=>true,loss:x=>x.status==='loss',bad:x=>x.b.state!=='found',width:x=>x.changed.length,review:x=>x.review,gain:x=>x.status==='gain',same:x=>x.status==='same'}
 $('filter').replaceChildren(...Object.keys(tests).map(k=>new Option(label(k),k)));$('filter').value=mode
 $('counts').replaceChildren(...['total','loss','bad','width','review'].map(k=>{
  const b=el('button',null,'stat '+k),m=k==='total'?'all':k
  b.append(el('strong',p.stats[k]),el('span',label(k)));b.setAttribute('aria-pressed',String(m===mode))
  b.title=L('Distinct subtitle lines. Groups overlap.','字幕行単位の件数。重複あり。')
  b.onclick=()=>{focusGroup=null;mode=m;page=0;$('find').value='';paint()};return b
 }))
 $('focusLine').hidden=!focusGroup
 if(focusGroup)$('focusName').textContent=focusGroup.label
 const key=Intake.canon($('find').value)
 const rows=p.rows.filter(x=>(!focusGroup||focusGroup.ids.has(x.id))&&tests[mode](x)&&(!key||Intake.canon([x.r.font,x.r.style,x.r.start,x.r.text,x.a.face?.file,x.b.face?.file].join(' ')).includes(key)))
 const start=page*40,end=Math.min(start+40,rows.length),part=rows.slice(start,end)
 if(!part.includes(selected))selected=part[0]
 const panel=$('rows');const pos=panel.scrollTop
 panel.replaceChildren(...part.map(x=>{
  const item=el('button',null,'run'),desc=el('span',null,'short')
  item.dataset.id=x.id;item.setAttribute('aria-pressed',String(x===selected))
  desc.append(el('b',x.r.text),el('small',style(x.r)))
  item.append(el('time',x.r.start),desc,el('span',label(x.status),'chip '+x.status))
  item.onclick=()=>{
   const old=panel.querySelector('[aria-pressed="true"]');if(old)old.setAttribute('aria-pressed','false')
   selected=x;item.setAttribute('aria-pressed','true');detail()
   if(innerWidth<830)$('inspect').scrollIntoView({block:'start'})
  }
  return item
 }))
 panel.scrollTop=pos
 if(!part.length)panel.append(el('p',L('No matching runs.','該当する区間はありません。'),'empty'))
 $('page').textContent=rows.length?(start+1)+'–'+end+' / '+rows.length:'0'
 $('prev').disabled=!start;$('next').disabled=end===rows.length;detail()
}
const symbols=items=>items.slice(0,32).map(n=>String.fromCodePoint(n)+' '+Proof.cp(n)).join(' / ')+(items.length>32?' …':'')
function detail(){
 const node=$('inspect'),x=selected;node.replaceChildren()
 if(!x){node.append(el('p',L('Choose another filter.','条件を変更してください。')));return}
 const {a,b,r}=x,top=el('div',null,'flex meta')
 top.append(el('small','L'+r.line+'   /   '+r.start+' → '+r.finish),el('span',label(x.status),'chip '+x.status))
 const text=el('h2',r.text);text.dir='auto'
 const hint=el('div',r.style+'   /   '+style(r),'spec')
 node.append(top,text,hint)
 const measures=el('div',null,'measures')
 const maximum=Math.max(0.001,a.width||0,b.width||0)
 for(const [i,m] of [a,b].entries()){
  const box=el('div',null,'measure'),name=el('div',null,'flex'),track=el('div',null,'track'),fill=el('div')
  name.append(el('i',i?'B':'A'),el('b',m.face?Intake.faceLabel(m.face):label(m.state)),el('strong',m.width==null?'—':Report.width(m.width)+' em'))
  fill.style.width=(m.width==null?0:100*m.width/maximum)+'%';track.append(fill)
  const caption=el('p',label(m.state)+(m.alias?L(' · name alias',' · 別名'):'')+(m.missing.size?' · '+Report.codes(m.missing):''))
  box.append(name,track,caption)
  if(m.face?.mime){
   const tag=el('small','MIME · '+m.face.mime,m.face.mimeRisk?'typeWarn':'mediaType')
   box.append(tag)
  }
  measures.append(box)
 }
 node.append(measures)
 const list=el('div',null,'evidence')
 function item(k,v){const row=el('div',null,'explain');row.append(el('b',k),el('span',v));list.append(row)}
 if(x.changed.length){
  for(const {n,k,x:old,y:now} of x.changed.slice(0,24)){
   const delta=Report.width((now.w/now.upm-old.w/old.upm)*k)
   item(String.fromCodePoint(n)+' · '+Proof.cp(n)+' × '+k,Report.width(old.w/old.upm)+' → '+Report.width(now.w/now.upm)+' em    ('+(delta>0?'+':'')+delta+')')
  }
  if(x.changed.length>24)item('…','Widths.csv')
 }
 if(x.unresolved.length)item(L('No exact face in B','B の書体が不明'),L('Previously mapped in A. Mapping in B is unknown. ','A で収録を確認。B は判定できません。')+symbols(x.unresolved))
 if(x.lost.length)item(L('Newly unmapped','新たに欠けた文字'),symbols(x.lost))
 if(x.restored.length)item(L('Restored','復元した文字'),symbols(x.restored))
 const explain={
  found:L('Play this time range to check positioning and line breaks.','この時間帯の配置と改行を再生して確認してください。'),
  absent:L('Check B’s attachments and the internal font family in this style or inline tag.','B の添付と、スタイルや行内タグのフォント名を確認してください。'),
  ambiguous:L('B contains more than one exact match. Check for duplicate internal names.','B に一致する候補が複数あります。内部名の重複を確認してください。'),
  style:L('The family is present. Check the weight and italic face in B.','ファミリー名はあります。B の太さと斜体を確認してください。'),
  glyph:L('Check the subset and any fallback in the final player.','サブセットの文字とプレーヤーの代替フォントを確認してください。')
 }
 item(L('Next check','次の確認'),explain[b.state])
 if(x.typeRisk)item(L('FFmpeg type','FFmpeg 形式'),L('The tested FFmpeg 8.1.3 subtitles filter may skip this attachment. Compare a short render in the target player. A valid MKV type can still be ignored.','検証した FFmpeg 8.1.3 の字幕フィルターではこの添付を読み飛ばす可能性があります。MKV で有効な形式でも、短い映像で実際の表示を確認してください。'))
 if(x.review&&(!x.typeRisk||r.review||a.alias||b.alias||x.skip.length))item(L('Review','目視確認'),L('Check aliases, control characters and advanced tags manually.','別名、制御文字、特殊なタグは目視確認してください。'))
 if(b.state==='ambiguous'||b.state==='style'){
  const all=proof.delivery.index.get(Intake.canon(r.font))||[]
  item(L('Matching names in B','B の同名候補'),all.slice(0,6).map(f=>Intake.faceLabel(f)+' · '+f.weight+(f.italic?' Italic':'')).join(' / ')+(all.length>6?' …':''))
 }
 node.append(list,el('p',L('Text uses your browser’s type. The bars compare raw advances only. Shaping, spacing, fallback and effects can change the final result.','文字はブラウザーの書体で表示。棒は字送りの単純合計です。組版、間隔、代替フォントや効果で実際の幅は変わります。'),'fine'))
 if(proof.doc.notes.length)node.append(el('p',L('Manual checks in script','台本に目視確認あり')+' · '+proof.doc.notes.join(', '),'fine alert'))
}
async function practice(collection=false){
 if(busy)return
 busy=true
 try{
  const file=n=>new File([Uint8Array.from(atob(example[n]),v=>v.charCodeAt(0))],n)
  const [script,ref,del]=collection==='mime'?['pier.ass','Legacy.mkv','Dock.mkv']:collection?['partial.ass','Dock.ttc','Stage.ttc']:['pier.ass','master.mkv','delivery.mkv']
  const doc=Cues.parse(Intake.readText(await file(script).arrayBuffer()))
  openData(Proof.compare(doc,await Intake.pack([file(ref)]),await Intake.pack([file(del)])),true,script+(collection==='mime'?' · MIME':''))
 }catch(e){note('Practice unavailable · '+e.message)}
 finally{busy=false}
}
$('lang').onclick=()=>{jp=!jp;note();paint()}
$('demo').onclick=()=>practice()
$('filter').onchange=()=>{mode=$('filter').value;page=0;$('rows').scrollTop=0;paint()}
$('find').oninput=()=>{page=0;$('rows').scrollTop=0;paint()}
function step(n){page+=n;$('rows').scrollTop=0;paint()}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1)
$('srt').onclick=()=>{
 if(!proof||busy)return
 const text=Report.watch(proof);if(!text)return
 const link=el('a'),url=URL.createObjectURL(new Blob([text],{type:'application/x-subrip'}))
 link.href=url;link.download='MuxLetters-'+(demo?'Practice-':'')+'Checkpoints.srt'
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 note(L('Review track saved. Open it as an external subtitle to see flags and source line numbers at script times. It contains no dialogue.','確認用 SRT を保存しました。外部字幕として開くと台本の時刻に指摘と行番号を表示します。台詞は含みません。'))
}
$('save').onclick=()=>{
 if(!proof||busy)return
 try{
  const link=el('a'),url=URL.createObjectURL(zip(Report.build(proof,demo)))
  link.href=url;link.download='MuxLetters-'+(demo?'Practice':'Private')+'.zip';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
  note(L('Review ZIP prepared. Keep it private. It includes dialogue and font filenames.','確認用 ZIP を作成しました。台詞とフォント名を含むため、非公開で保管してください。'))
 }catch{note(L('Could not create the ZIP. Try a shorter script.','ZIP を作成できません。短い字幕でお試しください。'))}
}
$('guide').onclick=()=>{
 const paragraphs=jp?['練習では WAVE, WAIT の W の幅が 0.72 em から 0.94 em に増えます。次の潮風の行は B で 2 文字が欠けます。','Pro は外部の UTF-8 ASS 1 件を固定し、各組の MKV・MKS の添付、または静的 TTF・OTF・TTC・OTC を照合します。Demo は練習のみです。','内部名、太さ、斜体の完全一致と Unicode の割り当てを確認します。再生結果や書体の見た目は判定しません。件数は字幕行単位で、区間の分類には重複があります。','「確認用 SRT」は台詞を含まず、指摘と行番号を動画の上で確認できます。保存した ZIP を開き Review.html で時刻を確認します。全区間は Runs.csv、字幅の差は Widths.csv にあります。台詞とファイル名が含まれます。']:['Select WAVE, WAIT. Each W changes from 0.72 to 0.94 em. The next cue loses two characters in B.','Pro checks one external UTF-8 ASS script against two sets of MKV / MKS attachments or loose static TTF / OTF / TTC / OTC files. Demo uses the included exercise only.','Name, weight and italic style must match. Coverage checks Unicode mappings. Playback and appearance still need review. Counts are distinct dialogue lines. Groups overlap.','Review SRT places flags and source line numbers at script times without dialogue. Extract the ZIP. Start with Review.html and check the timestamps. Runs.csv lists all runs, Widths.csv lists changed advances. Keep the report private.']
 paragraphs.push(L('Font desk groups delivery issues and changed widths. View the relevant runs or try the TTC and MKV examples. TYPE signals a potential compatibility issue in the tested FFmpeg subtitles filter. Fix list CSV omits dialogue, timing and filenames but still contains requested font names and code points.','「書体一覧」で納品側の指摘と字幅の変化をまとめて確認し、該当区間を表示できます。TTC・MKV の作例もあります。TYPE は検証した FFmpeg の字幕フィルターでの形式注意です。修正一覧 CSV は台詞・時刻・ファイル名を含みませんが、要求されたフォント名と文字コードが残ります。'))
 $('helpBody').replaceChildren(...paragraphs.map(x=>el('p',x)));$('help').showModal()
}
setLang()
