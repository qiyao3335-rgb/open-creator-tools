let input,ref,srcName,refName,mode,locks,example,out,goal,selection=null,pool=[],page=0,epoch=0,busy=false,lastError='';
const size=6,sec=x=>(x/1000).toFixed(4),ms=x=>(x>0?'+':'')+x.toFixed(3)+' ms';

function practiceMode(){
 epoch++;lastError='';example=true;busy=false;const a=practice();
 input=parse(a.src);ref=parse(a.ref);srcName='Slate cues.mid';refName='Director cut.mid';mode='map';locks=[false,true,true,false];
 $('bpm').value='90';$('desired').value='';$('limit').selectedIndex=0;resetTable();render()
}
function resetTable(){page=0;selection=null;$('trackFilter').replaceChildren();$('kind').value='content'}
function add(parent,tag,txt,cn){
 const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cn)x.className=cn;parent.append(x);return x
}
function press(btn,value){btn.setAttribute('aria-pressed',String(value))}
function updateSide(){
 set('srcFile',srcName||'—');set('fileInfo',input?'SMF '+input.fmt+' · '+input.pp+' PPQ · '+input.tracks.length+w('count')+' · '+(60000000/input.changes[0].u).toFixed(2)+' BPM'+(input.usesDefault?' *':''):'');
 const m=mode==='map';press($('fromMap'),m);press($('fromBpm'),mode==='fixed');press($('fromSource'),mode==='self');
 $('fromSource').disabled=!input||busy
 $('bpmField').hidden=mode!=='fixed';
 if(m)set('mapInfo',ref?refName+' · '+ref.changes.length+w('steps')+' · '+ref.changes.slice(0,4).map(a=>+(60000000/a.u).toFixed(2)).join(' → ')+(ref.changes.length>4?' …':'')+' BPM':w('noRef'));
 else if(mode==='self')set('mapInfo',w(pro?'same':'sameTrial'))
 else{try{set('mapInfo',w('defaultBpm')+(60000000/fixed($('bpm').value).changes[0].u).toFixed(6))}catch{set('mapInfo','')}}
 set('linkNote',w('shared')+(input&&input.usesDefault?' * '+w('fallback'):''));
 const pos=$('tracks').scrollTop,previous=$('trackFilter').value||'*';
 $('tracks').replaceChildren();$('trackFilter').replaceChildren(new Option(w('any'),'*'));
 if(input)input.tracks.forEach(({name,channels},i)=>{
  const d=add($('tracks'),'div',undefined,'track'),r=add(d,'div',undefined,'row');
  add(r,'strong',(i+1)+' · '+name);add(r,'small',channels.length?'CH '+(channels.length<=4?channels.join('/'):'×'+channels.length):'META');
  const group=links(input,i);
  if(group.length>1)add(d,'div',w('linked')+' '+group.sort((a,b)=>a-b).map(j=>j+1).join(', '),'minor');
  const sw=add(d,'div',undefined,'switch');
  for(const t of [true,false]){
   let b=add(sw,'button',w(t?'time':'beat'));press(b,locks[i]===t);b.setAttribute('aria-label',(i+1)+' '+w(t?'time':'beat'));
   b.onclick=()=>{for(const j of links(input,i))locks[j]=t;render();$('tracks').children[i].querySelectorAll('button')[t?0:1].focus({preventScroll:true})}
  }
  $('trackFilter').append(new Option((i+1)+' · '+name,i))
 });
 $('tracks').scrollTop=pos;$('trackFilter').value=previous
}
let mapPoints=[],section=0;
function timelinePoints(){
 const points=[];let i=0,j=0,prev=0,next=0;
 while(i<input.changes.length||j<goal.changes.length){
  const s=input.changes[i],g=goal.changes[j],a=s?s.t*goal.pp:Infinity,b=g?g.t*input.pp:Infinity;
  if(a<=b){prev=s.u;i++}
  if(b<=a){next=g.u;j++}
  points.push([Math.min(a,b)/input.pp/goal.pp,60000000/prev,60000000/next])
 }
 return points
}
function mapPage(){
 $('maps').replaceChildren();
 const t=add($('maps'),'table'),h=add(t,'tr');
 for(const k of ['quarter','previous','effective'])add(h,'th',w(k));
 mapPoints.slice(section*8,section*8+8).forEach(([q,a,b])=>{
  const r=add(t,'tr');
  if(q>out.end/out.pp||q>out.used.at(-1).t/out.pp&&q>0&&goal.changes.length>out.used.length&&q>=goal.changes[out.used.length].t/goal.pp){r.className='trim';r.title=w('trim')}
  for(const v of [q,a,b])add(r,'td',+v.toFixed(4))
 });
 $('mapBack').disabled=section===0;$('mapForward').disabled=(section+1)*8>=mapPoints.length;
 set('part',(section+1)+' / '+Math.ceil(mapPoints.length/8)+' · BPM')
}
$('mapBack').onclick=()=>{section--;mapPage()};$('mapForward').onclick=()=>{section++;mapPage()};
function render(keep=false){
 if(keep!==true||loadingReturn)clearReturn();
 $('desired').setAttribute('aria-invalid','false');
 out=null;pool=[];$('export').disabled=true;$('output').hidden=true;shown=null;$('compare').hidden=true;
 localize();updateSide();$('error').hidden=false;
 if(busy){set('error',w('load'));return}
 try{
  guard(!lastError,lastError);guard(input,jp?'変換元の MIDI を開いてください。':'Open the source MIDI.');
  goal=mode==='map'?ref:mode==='self'?{pp:input.pp,changes:input.changes,explicit:1}:fixed($('bpm').value);guard(goal,w('noRef'));
  out=convert(input,goal,locks,parseFloat($('limit').value),getResolution());
  guard(out.report.some(x=>isContent(x.e)),'No channel, text, lyric, marker or cue events.');
  $('error').hidden=true;$('output').hidden=false;$('compare').hidden=false;
  mapPoints=timelinePoints();section=0;mapPage();
  $('stats').replaceChildren();
  for(const [k,v] of [['slip',out.drift.toFixed(2)+' ms'],['err',out.peak.toFixed(3)+' ms'],['retimed',out.shifted.toLocaleString()],['precision',out.pp]]){
   const el=add($('stats'),'div');add(el,'span',w(k));add(el,'strong',v)
  }
  set('badge',(example?'DEMO  /  ':'')+out.used.length+' TEMPO · '+sec(out.duration)+' s');
  showCheck()
 }catch(e){out=null;$('output').hidden=true;$('error').hidden=false;set('error',w('failed')+e.message)}
}
function eventName(x){
 const b=x.e.b;
 return (x.i+1)+' · '+(b[0]===255&&b[1]>0&&b[1]<10?decode.decode(b.subarray(2,130)).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim()||label(x.e):label(x.e))
}
function filter(){
 if(!out)return;
 const f=$('trackFilter').value,k=$('kind').value;
 pool=out.report.filter(x=>{
  if(f!=='*'&&x.i!==+f)return false;
  const b=x.e.b;
  return k==='flag'?audit?.byEvent.get(x.e)?.flag:k==='content'?isContent(x.e):k==='text'?b[0]===255&&[1,5,6,7].includes(b[1]):k==='note'?b[0]>=128&&b[0]<160:k==='moved'?x.t*input.pp!==x.e.t*out.pp:true
 });
 page=Math.min(page,Math.max(0,Math.ceil(pool.length/size)-1));
 if(!pool.slice(page*size,(page+1)*size).some(x=>x.e===selection)){
  let d=page*size;
  if(example&&page===0&&!selection&&pool[1]?.i===1&&pool[1]?.e.t===1920)d++;
  selection=pool[d]?.e
 }
 showPage()
}
function showPage(){
 $('rows').replaceChildren();const start=page*size;
 const subset=pool.slice(start,start+size);
 let chosen=null;
 for(const x of subset){
  const r=add($('rows'),'tr'),cell=add(r,'td'),b=add(cell,'button',eventName(x));b.title=b.textContent;
  if(x.e===selection){r.className='active';chosen=x}
  r.onclick=()=>{selection=x.e;for(const row of $('rows').children)row.classList.toggle('active',row===r);preview(x)};
  for(const s of [w(x.time?'shortTime':'shortBeat'),x.e.t+' → '+x.t,sec(x.orig),sec(x.before),sec(x.after)])add(r,'td',s)
  if(audit){
   const y=audit.byEvent.get(x.e)
   const cell=add(r,'td',y?(y.flag?'! ':'')+sec(y.ms):'—',y?.flag?'alert':'checked')
   if(y)cell.title=checkCaption(x).slice(5)
  }
 }
 set('range',pool.length?(start+1)+'–'+(start+subset.length)+' / '+pool.length:'0');
 $('prev').disabled=page===0;$('next').disabled=start+size>=pool.length;$('worst').disabled=!pool.length;
 preview(chosen)
}
let shown;
function preview(x){
 shown=x;
 set('eventTitle',x?eventName(x):w('empty'));set('state',x?w(x.time?'pinned':'onGrid'):'');
 set('caption',x?(x.time?w('rowT')+ms(x.before-x.orig)+w('comp')+ms(x.after-x.orig):w('rowB'))+(goal.changes.length>out.used.length?' '+w('warn'):'')+checkCaption(x):'');
 graph()
}
function graph(){
 const v=shown?audit?.byEvent.get(shown.e):null,c=$('timeline')
 c.classList.toggle('four',!!v)
 const width=c.clientWidth,h=c.clientHeight;
 if(!width||!out)return;
 const g=c.getContext('2d'),d=Math.min(3,devicePixelRatio||1);
 c.width=width*d;c.height=h*d;g.scale(d,d);const x=shown;if(!x)return;
 const small=width<570,left=small?12:142,right=width-(small?12:100);
 const span=Math.max(250,x.orig,x.before,x.after,v?.ms||0)*1.15;
 const at=z=>left+z/span*(right-left);
 const lanes=[[x.orig,w('input'),'#fcf6df'],[x.before,w('guide'),'#ffb35e'],[x.after,w('out'),'#91e8ca']];
 if(v)lanes.push([v.ms,w('returnLane'),v.flag?'#ffad98':'#8fd6fc'])
 g.font='12px Consolas, monospace';g.fillStyle='#aac5c0';g.strokeStyle='#28474c';g.lineWidth=1;
 for(let i=0;i<=6;i++){
  const X=at(i*span/6);
  g.fillRect(X,20,1,3);g.beginPath();g.moveTo(X,24);g.lineTo(X,h-12);g.stroke();
  if(!small||i%2===0){g.textAlign=i===0?'left':i===6?'right':'center';g.fillText(+(i*span/6000).toFixed(span<5000?3:1)+'s',X,14)}
 }
 g.setLineDash([4,4]);g.strokeStyle='#ccd8be';g.beginPath();g.moveTo(at(x.orig),31);g.lineTo(at(x.orig),h-16);g.stroke();g.setLineDash([]);
 lanes.forEach(([v,label,color],i)=>{
  const y=50+i*54,X=at(v);g.fillStyle='#355258';g.fillRect(left,y-2,right-left,4);
  g.fillStyle=color;g.fillRect(left,y-2,X-left,4);g.beginPath();g.arc(X,y,6,0,Math.PI*2);g.fill();
  g.textAlign='left';g.font='600 13px "Segoe UI","Yu Gothic UI",sans-serif';g.fillText(label,0,small?y-10:y+4);
  g.textAlign='right';g.font='bold 14px Consolas,monospace';g.fillText(sec(v)+' s',width-1,small?y-10:y+4)
 })
}
function bundle(){
 guard(out&&!busy&&!loadingReturn,'No current result');
 const events=['track,event,channel,data1,data2,clock,input_tick,output_tick,input_ms,if_left_on_beats_ms,output_ms,change_ms'];
 for(const x of out.report){
  const b=x.e.b,chan=b[0]!==255;
  events.push([x.i+1,label(x.e).split(' / ')[0].replace(/ [0-9]+.*/,''),chan?(b[0]&15)+1:'',chan?b[1]:'',chan?b[2]??'':'',x.time?'time':'beats',x.e.t,x.t,...[x.orig,x.before,x.after,x.after-x.orig].map(n=>n.toFixed(6))].join(','))
 }
 const maps=['map,tick,ppq,us_per_quarter,bpm'];
 for(const [key,p,m] of [['source',input.pp,input.changes],['written',out.pp,out.used]])for(const x of m)maps.push([key,x.t,p,x.u,(60000000/x.u).toFixed(8)].join(','));
 const check=parse(out.bytes);
 const tracks=['track,clock,input_end_tick,output_end_tick,events_moved_off_grid,max_abs_change_ms'];
 out.stats.forEach((s,i)=>tracks.push([i+1,locks[i]?'time':'beats',input.tracks[i].rows.at(-1).t,check.tracks[i].rows.at(-1).t,s.n,s.max.toFixed(6)].join(',')));
 const encode=a=>utf.encode(a.join('\r\n')+'\r\n');
 const info=['TempoBerth 1.1','Tempo mode '+mode,'Requested PPQ '+(getResolution()||'Auto'),audit?'See roundtrip.txt for the import check.':'No import check attached.',example?'Practice data':'Local input','MIDI format '+input.fmt+' / PPQ '+input.pp+' -> '+out.pp,'Time tolerance '+$('limit').value,'Time-lock peak error '+out.peak.toFixed(6)+' ms','Reference tempo points after end omitted: '+(goal.changes.length-out.used.length),'Source meter and key remain on the beat. Time in ms is relative to tick 0.','MIDI retains embedded text and metadata. Review before sharing. Keep your original file.','Import at project start and use the included tempo map. Confirm the target application reads it.','拍子と調号は元の拍に残ります。時刻は先頭からのミリ秒です。','MIDI に元のテキスト等が残ります。共有前にご確認ください。元のデータも保管してください。','プロジェクトの先頭に読み込み、出力 MIDI のテンポを反映して確認してください。'];
 const m=new Map([['retimed.mid',out.bytes],['events.csv',encode(events)],['tempos.csv',encode(maps)],['tracks.csv',encode(tracks)],['Readme.txt',encode(info)]]);
 if(audit)auditFiles(m,audit,returnSource.kind)
 if(example){const a=practice();m.set('input.mid',a.src);if(mode==='map')m.set('reference.mid',a.ref)}
 return zip(m)
}
$('practice').onclick=practiceMode;
$('lang').onclick=()=>{jp=!jp;render(true)};
$('fromMap').onclick=()=>{mode='map';render()};$('fromBpm').onclick=()=>{mode='fixed';if(input&&!ref)lastError='';render()};
$('fromSource').onclick=()=>{if(input&&!busy){mode='self';lastError='';$('desired').value='';render()}};
$('bpm').oninput=$('limit').onchange=render;
$('allTime').onclick=()=>{locks.fill(true);render()};
$('kind').onchange=$('trackFilter').onchange=()=>{page=0;selection=null;filter()};
$('next').onclick=()=>{page++;selection=null;filter()};
$('prev').onclick=()=>{page--;selection=null;filter()};
$('worst').onclick=()=>{
 if(!pool.length)return;
 const dist=x=>Math.abs(x.before-x.orig);
 let best=0;pool.forEach((x,i)=>{if(dist(x)>dist(pool[best]))best=i});
 page=Math.floor(best/size);selection=pool[best].e;showPage()
};
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('export').onclick=()=>{
 if(!out||busy||loadingReturn)return;
 download(bundle(),'TempoBerth-'+(example?'practice':'retimed')+'.zip')
};
window.addEventListener('resize',graph);attachReturn();practiceMode()
