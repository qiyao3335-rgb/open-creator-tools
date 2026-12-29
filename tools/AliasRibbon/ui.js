'use strict'
const $=id=>document.getElementById(id),el=(tag,text='',className='')=>{const a=document.createElement(tag);a.textContent=text;if(className)a.className=className;return a}
const set=(k,v)=>$(k).textContent=v,id=(a,n)=>{a.id=n;return a}
function action(fn){return async function(e){try{await fn(e)}catch(err){if($('modal').open)fail(err);else notice(message(err),true)}}}
const click=(k,f)=>$(k).onclick=action(f),btn=(s,f,cl='')=>{const b=el('button',s,cl);b.onclick=action(f);return b}
const show=(k,yes)=>$(k).hidden=!yes
let jp=navigator.language.startsWith('ja'),bank,model,words,stats,suggestions,referenceName,undo=[],redo=[]
let color='',note=60,first=60,last=83,origin=36,filter='all',anchor=60
const t=(en,ja)=>jp?ja:en,main=c=>c||t('Main','通常'),sname=k=>({
 direct:t('Direct','一致'),main:t('Main fallback','通常へ'),bare:t('Bare name','原名へ'),missing:t('Missing','なし'),duplicate:t('Duplicate','重複'),clash:t('Overlap','競合')
})[k],fmt=n=>n.toLocaleString('en-US')
const pairText=r=>!r?t('Unassigned','未設定'):r.clash?t('Overlap','範囲競合'):r.p||r.s?r.p+'◌'+r.s:t('Bare alias','原名のまま')
const rowFor=(c=color)=>model.find(x=>x.c===c)
const cursor=()=>rowFor().keys[note]
const percent=(a,n)=>n?Math.round(a*1000/n)/10+'%':'—'
const dates=(q)=>R.label(q.a,q.b)
const badge=(k,txt=sname(k))=>el('span',txt,'badge '+k)
function notice(text='',bad=false){
 const a=$('message');a.hidden=!text;a.textContent=text;a.className=bad?'bad':''
}
function message(e){
 const table={
   folder:t('Select one Classic bank folder containing character.txt and oto.ini.','character.txt と oto.ini がある Classic 音源の親フォルダーを選んでください。'),
   nested:t('Select one bank. Nested character files found.','複数の音源が含まれています。音源を一つ選んでください。'),
   folderSize:t('Select one bank with 1–40,000 files.','1〜40,000 ファイルの音源を一つ選んでください。'),
   classic:t('Only OpenUtau Classic / UTAU banks are supported.','OpenUtau Classic の UTAU 音源専用です。'),
   large:t('Bank exceeds the file, line or byte limits in Help.','使い方に記載の行数・容量・ファイル数の上限を超えています。'),
   case:t('Check name spelling, casing and duplicate paths.','ファイル名の大文字小文字とパスの重複を確認してください。'),
   yaml:t('Use one UTF-8 block mapping. Check fields, indentation and duplicate keys. No tags, anchors or aliases.','UTF-8 の単一ブロックマップ用です。キーの重複や字下げを確認してください。タグ・アンカー・参照は非対応です。'),
   empty:t('No usable aliases. Check the WAV names and oto.ini encoding.','使用できるエイリアスがありません。WAV 名と oto.ini の文字コードを確認してください。'),
   read:t('Cannot read the selected file.','ファイルを読み込めません。'),
   encoding:t('Only Shift JIS and UTF-8 text are supported.','文字コードは Shift JIS または UTF-8 に対応します。'),
   decode:t('Invalid text. Check the declared encoding.','文字コードを確認してください。'),
   bank:t('Use color, prefix, suffix and tone_ranges in subbanks.','subbanks には color、prefix、suffix、tone_ranges を使用してください。'),
   tone:t('Use ascending tone ranges within C-1 to B9.','C-1 から B9 の範囲内で低音から高音の順に指定してください。'),
   pair:t('Use plain text up to 48 characters per field. Quote numeric names in YAML.','各欄は 48 文字まで。YAML の数値名は引用符で囲んでください。'),
   color:t('Choose a new, non-empty color name. Up to 16 colors including Main.','通常を含め 16 色まで。未使用の名前を指定してください。'),
   mapfile:t('Check the three tab-separated columns in prefix.map.','prefix.map は各行をタブ区切りの 3 列にしてください。'),
   wavpath:t('Use WAV file names in the same folder as oto.ini.','oto.ini と同じフォルダーの WAV ファイル名を指定してください。'),
   session:t('Use a session saved with this exact bank configuration and alias list.','保存したときと同じ音源・元の設定・エイリアス一覧を指定してください。'),
   confirm:t('Confirm the scope before exporting.','確認してから出力してください。'),
   verify:t('Recheck failed. Configuration export stopped.','再確認に失敗したため設定を出力できません。'),
   overlap:t('Resolve overlapping settings before creating YAML.','競合する範囲を一つの設定にしてから書き出してください。'),
   noRoutes:t('Assign a range before creating YAML.','音域を設定してください。'),
   probes:t('Enter 1–512 alias stems, one per line. Limit 96 characters each.','接辞を除いた名前を 1〜512 件、1 行 1 件、各 96 文字以内で指定してください。'),
   many:t('Too many color ranges. See Help for limits.','声色や範囲が多すぎます。上限は使い方で確認できます。')
 }
 return (table[e.code]??t('Could not complete the operation. Reopen the original files.','処理できません。元ファイルを開き直してください。'))+(e.hint?'  ·  '+e.hint:'')
}
function fail(e){set('error',message(e));$('error').scrollIntoView({block:'nearest'})}
function modal(title){
 set('error','');set('heading',title);const a=$('inside')
 a.replaceChildren()
 if(!$('modal').open)$('modal').showModal()
 $('modal').scrollTop=0
 return a
}
const closeBox=()=>$('modal').close()
function save(data,name){
 const url=URL.createObjectURL(data),a=el('a')
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),20000)
}
function snapshot(){return {model,words,referenceName,color,note,first,last,origin}}
function replace(next,track=true){
 const analysis=R.analyze(bank.store,next.model,next.words)
 const choices=R.suggest(bank.store,next.model,next.words)
 if(track){undo.push(snapshot());if(undo.length>60)undo.shift();redo=[]}
 ;({model,words,referenceName,color,note,first,last,origin}=next)
 stats=analysis;suggestions=choices;filter='all';$('query').value='';anchor=note
 notice();render()
}
function install(b,session=null){
 b.id=Reports.signature(b)
 const base=R.initial(b.store,b.model)
 const restored=session===null?null:Reports.restore(b,session)
 const m=restored?.model??b.model,ww=restored?.words??b.words??base.words
 const calc=R.analyze(b.store,m,ww)
 const pick=calc.runs.find(x=>x.r?.clash)??calc.runs.find(x=>x.r&&x.n.direct<ww.length)??calc.runs.find(x=>x.r&&x.a<=60&&x.b>=60)??calc.runs.find(x=>x.r)
 const n=pick?Math.min(pick.b,Math.max(pick.a,60)):60
 const choices=R.suggest(b.store,m,ww)
 bank=b;model=m;words=ww;stats=calc;suggestions=choices
 referenceName=restored?'session.json':b.words?'Example':(base.rule?pairText(base.rule):'◌')+' · '+fmt(base.count)
 undo=[];redo=[];origin=Math.max(0,Math.min(84,Math.floor(n/12)*12-24))
 note=n;anchor=n;color=pick?.c??'';first=pick?.a??48;last=pick?.b??71;filter='all';$('query').value=''
 if($('modal').open)closeBox()
 render()
 let msg=''
 if(b.counts.bad)msg=b.counts.bad+t(' rows excluded. See Files.',' 行を除外。ファイル欄をご確認ください。')
 if(!restored&&base.count>512)msg+=t(' Testing only the first 512 stems. Edit the test list.',' 先頭の 512 件だけをテスト中。テスト一覧で変更できます。')
 if(!b.model.some(row=>row.keys.some(Boolean)))msg+=t(' No pitch settings found. Select a range and define test stems, then assign a prefix or suffix.',' 音域設定がありません。範囲とテスト名を指定し、接頭辞・接尾辞を割り当ててください。')
 notice(msg,!!msg)
}
function select(c,n,extend=false,exact=false){
 const r=rowFor(c)
 if(!r||n<0||n>=R.N)return
 if(extend&&c===color){first=Math.min(anchor,n);last=Math.max(anchor,n)}
 else{
   first=last=anchor=n
   if(!exact&&r.keys[n]){
     while(first&&R.equal(r.keys[first-1],r.keys[n]))first--
     while(last+1<R.N&&R.equal(r.keys[last+1],r.keys[n]))last++
   }
 }
 color=c;note=n
 if(note<origin||note>=origin+48)origin=Math.max(0,Math.min(84,Math.floor(note/12)*12-12))
 filter='all';$('query').value='';notice()
 render()
}
const colors={direct:'#7ae0b2',main:'#ffc177',bare:'#beaffc',missing:'#ff907d',duplicate:'#ffacd8',clash:'#ffacd8'}
function chart(){
 const grid=(a)=>{const b=el('div','','grid');a.append(b);return b}
 const mount=$('matrix'),labels=$('notes'),keys=$('keys')
 for(const el0 of [mount,labels,keys])el0.replaceChildren()
 labels.className=keys.className='oct'
 labels.append(el('label',t('Voice color','声色')))
 const oct=grid(labels)
 for(let j=0;j<4;j++){
   const tag=el('span',R.axis[origin+j*12]);tag.style.gridColumn='span 12';oct.append(tag)
 }
 for(const row of stats.rows){
   const use=row.c===color
   const line=el('div','','stripe'+(use?' active':''))
   const b=btn(main(row.c),()=>select(row.c,note),'cname')
   b.title=main(row.c);line.append(b)
   const cells=grid(line),zone=el('div','','zone')
   for(let i=origin;i<origin+48;i++){
     const item=row.cells[i]
     const k=btn('',e=>select(row.c,i,e.shiftKey),'tile'+(item.r?' set':''))
     k.dataset.note=R.axis[i]
     const info=[main(row.c),R.axis[i],pairText(item.r),item.n.direct+'/'+words.length].join(' · ')
     k.title=info;k.setAttribute('aria-label',info)
     if(item.r){
       const stops=[];let sum=0
       for(const kind of R.statuses)if(item.n[kind]){
         const prev=sum;sum+=item.n[kind]
         stops.push(colors[kind]+' '+(100*prev/words.length)+'% '+(100*sum/words.length)+'%')
       }
       k.style.setProperty('--back','linear-gradient(to bottom,'+stops.join(',')+')')
       if(stops.length===1)k.style.setProperty('--back',colors[R.statuses.find(s=>item.n[s])])
     }
     cells.append(k)
   }
   function overlay(q,a,b){
     a=Math.max(origin,a);b=Math.min(origin+47,b)
     if(b<a)return
     q.style.gridColumn=(a-origin+1)+' / span '+(b-a+1);q.style.gridRow='1';zone.append(q)
   }
   for(const q of R.ranges([rowFor(row.c)])){
     if(!q.r||Math.min(origin+47,q.b)-Math.max(origin,q.a)<3)continue
     overlay(el('span',pairText(q.r)),q.a,q.b)
   }
   if(use&&last>=first)overlay(el('i'),first,last)
   cells.append(zone);mount.append(line)
 }
 const pos=el('span',R.axis[note],'pos')
 pos.append(el('small',t('Test pitch','テスト音高')));keys.append(pos)
 const piano=grid(keys)
 for(let k=origin;k<origin+48;k++){
   const pitch=R.axis[k],tag=pitch.includes('#')?'':pitch.slice(0,1)
   const key=btn(tag,e=>select(color,k,e.shiftKey,true),'key'+(pitch.includes('#')?' black':'')+(k===note?' live':''))
   key.setAttribute('aria-label',pitch);key.title=pitch;piano.append(key)
 }
 $('prev').disabled=origin===0;$('next').disabled=origin===84
}
function proposal(){
 const p=$('prefix').value,s=$('suffix').value
 return {p,s}
}
function pending(){
 const r=cursor(),v=proposal()
 return (r?r.p!==v.p||r.s!==v.s:!!(v.s||v.p))||first>last||
   !!r&&!r.clash&&rowFor().keys.slice(first,last+1).some(x=>!R.equal(v,x))
}
function valid(){
 const v=proposal(),r=cursor(),ordered=first<=last
 const changed=ordered&&rowFor().keys.slice(first,last+1).some(x=>!R.equal(v,x))
 const score=words.filter(x=>bank.store.get(R.join(v,x))?.n===1).length
 set('score',score+' / '+words.length)
 const old=stats.rows.find(x=>x.c===color).cells[note]
 $('meter').firstElementChild.style.width=(100*score/words.length)+'%'
 $('apply').disabled=!changed||!R.validPair(v)||!score
 set('apply',!ordered?t('Check start and end','開始と終了を確認'):!score?t('No exact hits for this pair','この組み合わせに一致なし'):!changed?t('Already applied','反映済み'):t('Apply to ','反映   ')+main(color)+'   ·   '+R.label(first,last))
 $('apply').title=pairText(r)
 const prompt=bank.demo&&!bank.issue&&color==='Soft'&&note>=60&&note<=83&&cursor()?.s==='_S_G4'
 set('caution',prompt?t('Try ◌_S_F4 for Soft at C4–B5. Apply before exporting.','Soft の C4〜B5 は ◌_S_F4 を選択し、反映してから出力してください。'):t('◌ is the test name. Confirm the voice and pitch before applying.','◌ はテスト名です。録音の声色・音高を確認してから反映してください。'))
 set('before',t('Direct hits','一致数')+'   ·   '+old.n.direct+(pending()?t(' → preview',' → 候補'):''))
 $('review').classList.toggle('pending',pending())
 for(const box of $('pick').children)box.classList.toggle('byChoice',box.dataset.id===R.pairKey(v))
}
function choose(x){
 $('prefix').value=x.p;$('suffix').value=x.s
 valid()
}
function selectButton(x,fn){
 const b=btn('',()=>fn(x),'pair')
 b.dataset.id=R.pairKey(x)
 b.append(el('strong',pairText(x)),el('span',x.direct+'/'+words.length));b.title=pairText(x)
 return b
}
function edit(){
 $('color').replaceChildren(...model.map(row=>new Option(main(row.c),row.c)))
 $('color').value=color;$('lo').value=first;$('hi').value=last
 const c=cursor()
 $('conflict').hidden=!c?.clash
 set('conflict',c?.clash?t('Overlapping assignments   ','範囲が競合   ')+c.clash.slice(0,180):'')
 const box=$('pick');box.replaceChildren()
 const choices=suggestions.filter(x=>x.direct>0).sort((x,y)=>y.direct-x.direct||Number(y.p===c?.p&&y.s.slice(0,3)===c?.s.slice(0,3))-Number(x.p===c?.p&&x.s.slice(0,3)===c?.s.slice(0,3)))
 for(const item of choices.slice(0,4))box.append(selectButton(item,choose))
 if(!box.children.length)box.append(el('small',t('Try a different reference.','基準を変更してください。')))
 choose(c??{p:'',s:''})
}
function trace(){
 const query=$('query').value.toLowerCase()
 const parts=stats.rows.find(x=>x.c===color).cells[note]
 const list=$('list');list.replaceChildren()
 const filters=$('filters');filters.replaceChildren()
 set('cursor',main(color)+'  /  '+R.axis[note])
 for(const k of ['all',...R.statuses]){
   const num=k==='all'?words.length:parts.n[k]
   if(!num&&k!==filter)continue
   const b=btn('',()=>{filter=k;trace()},k===filter?'active':'')
   b.dataset.k=k
   if(k==='all')b.textContent=t('All  ','全件  ')+num
   else b.append(badge(k,sname(k)+'  '+num))
   filters.append(b)
 }
 let n=0
 for(const [idx,w]of words.entries()){
   const q=R.query(bank.store,parts.r,parts.main,w,color)
   if(filter!=='all'&&filter!==q.kind)continue
   if(query&&![w,q.expect,q.got].some(s=>s.toLowerCase().includes(query)))continue
   const tr=el('tr');tr.tabIndex=0;tr.dataset.i=idx
   for(const [k,txt]of [w,q.expect||'—',q.got||'—'].entries()){
     const cell=el('td',txt,k===1&&q.kind!=='direct'?'wrong':'')
     cell.title=txt;tr.append(cell)
   }
   const state=el('td');state.append(badge(q.kind));tr.append(state)
   tr.onclick=()=>detail(w)
   tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();detail(w)}}
   list.append(tr);n++
 }
 if(!n){
   const tr=el('tr'),a=el('td',t('No results','該当なし'));a.colSpan=4;tr.append(a);list.append(tr)
 }
 list.closest('.tableScroll').scrollTop=0
 set('filterInfo',n+' / '+words.length)
 $('back').disabled=note===0;$('forth').disabled=note===131
}
function render(){
 document.documentElement.lang=jp?'ja':'en'
 const delta=Reports.comparison(bank.model,model)
 const settings={language:jp?'English':'日本語',guide:t('Help','使い方'),practice:t('Practice','練習例'),open:t('Open bank folder','音源を開く'),
 mode:bank.demo?t('Practice bank   /   simulated files','練習用音源   /   仮データ'):t('Local folder   /   Classic','ローカル音源   /   Classic'),
 root:bank.root,meta:fmt(bank.store.size)+t(' aliases',' エイリアス')+'   ·   '+model.length+t(' colors',' 色')+'   ·   '+bank.origin,
 sources:t('Files','ファイル')+((bank.counts.bad+bank.counts.duplicates)?'  !':''),
 probe:t('Test list  ','テスト一覧  ')+words.length,undo:t('↶ Undo','↶ 戻す'),redo:t('↷ Redo','↷ やり直す'),
 boardTitle:t('Pitch coverage','音域ごとの一致率'),center:t('C2–B5','C2〜B5'),
 instruction:t('Select a band to edit  ·  Select a key for one pitch  ·  Shift + click to extend','色の帯で音域を選択  ·  鍵盤で 1 音を選択  ·  Shift ＋ クリックで範囲を拡張'),
 editTitle:t('Edit a range','音域を編集'),newcolor:t('＋ Color','＋ 声色'),colorLabel:t('Voice color','声色'),startLabel:t('From','開始'),endLabel:t('Through','終了'),prefLabel:t('Prefix','接頭辞'),suffLabel:t('Suffix','接尾辞'),
 choices:t('Matches in this bank','音源内の候補'),allPairs:t('Browse pairs ↗','候補一覧 ↗'),
 caution:t('◌ stands for the test name. Verify the voice and pitch before applying.','◌ はテスト名です。録音の声色・音高を確認してから反映してください。'),
 traceTitle:t('Alias lookup','検索結果'),inspect:t('Compare edits','変更を比較'),h0:t('Test name','テスト名'),h1:t('Requested','指定先'),h2:t('Found','見つかった名前'),h3:t('Route','結果'),
 traceHelp:t('Select a row for the lookup order and source line. Uses applied settings only.','行を押すと検索順と元の行を確認できます。反映済みの設定で表示します。'),
 changeCount:delta.length?delta.length+t(' changed ranges',' 件の範囲を変更'):t('Original mapping','元の音域設定'),
 local:t('Local processing  ·  No synthesis or phonemizer  ·  Unsaved edits stay in this tab','ローカル処理  ·  音素化・合成なし  ·  保存前の変更はこのタブ内のみ'),
 report:t('Report only','確認表のみ'),review:t('Review & export  ↗','確認して出力  ↗')}
 for(const [k,s]of Object.entries(settings))set(k,s)
 $('query').placeholder=t('Find a name…','名前を検索…')
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 const v=stats.totals,total=Object.values(v).reduce((x,y)=>x+y,0)
 set('testRatio',percent(v.direct,total)+t(' direct',' 一致'))
 set('summary',fmt(v.direct)+' / '+fmt(total)+t(' direct on assigned keys','  設定済みの音高 × テスト名で一致'))
 $('legends').replaceChildren(...['direct','main','bare','missing','clash'].map(x=>badge(x,x==='clash'?t('Conflict','競合・重複'):sname(x))))
 chart();edit();trace()
}
