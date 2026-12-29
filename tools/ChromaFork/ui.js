'use strict'
const $=id=>document.getElementById(id),write=(id,s)=>$(id).textContent=s
let m,row,selected,mode,busy=false,dirty=false,sample=false
let past=[],future=[]
const ask=()=>!m||!dirty||confirm(t('replaceSet'))
function snapshot(){
 return {m:{...m,rows:m.rows.map(r=>({name:r.name,values:r.values.slice()}))},row,selected}
}
function remember(){
 past.push(snapshot())
 future=[]
 // Snapshots of colors share immutable ID maps. Bound the number of distinct full-sheet maps.
 const maps=new Set()
 for(let i=past.length-1;i>=0;i--){
  maps.add(past[i].m.ids)
  if(past.length-i>40||maps.size*m.ids.byteLength>48*1024*1024){past.splice(0,i+1);break}
 }
 dirty=true;notice('')
}
function act(redo){
 const from=redo?future:past,to=redo?past:future
 if(!from.length||busy)return
 to.push(snapshot())
 const prev=from.pop()
 m=prev.m;row=prev.row;selected=prev.selected;mode='exact';dirty=true
 $('filter').value='all';notice('');render(true)
}
function notice(v,bad=false){
 const el=$('notice');el.hidden=!v;el.className=bad?'bad':'';el.textContent=v
}
function openModel(next,restored=false,isSample=false){
 m=next;selected=m.split[0]?.[0].id||1
 row=restored&&m.rows.length>m.n?m.n:Math.min(1,m.n-1);mode='exact'
 sample=isSample;past=[];future=[];dirty=false
 $('zoom').value='0';$('filter').value='all';notice('');render(true)
 $('view').scrollTo(0,0)
}
function start(images){openModel(analyze(images),false,true)}
function normalExample(){return sample&&m.slots.length===10&&m.rows.length===m.n&&m.rows[0].name==='Daybreak'}
function button(cls,active,fn){
 const b=document.createElement('button');b.className=cls;b.setAttribute('aria-pressed',active);b.onclick=()=>{if(!busy)fn()};return b
}
function label(v,cls='',el='span'){const o=document.createElement(el);o.textContent=v;o.className=cls;return o}
const pad=i=>String(i).padStart(2,'0')
function chips(values){
 const box=label('','chips')
 for(const v of values){const i=document.createElement('i');i.style.background=hex(v);box.append(i)}
 return box
}
function reveal(el){const b=el.querySelector('[aria-pressed=true]');if(b){const y=b.offsetTop-el.firstElementChild.offsetTop;if(y<el.scrollTop||y+b.offsetHeight>el.scrollTop+el.clientHeight)el.scrollTop=Math.max(0,y-el.clientHeight/2)}}
function draw(){
 const {lost,replaced}=naive(m,row)
 write('lost',lost+' px')
 if((mode==='naive'||mode==='diff'))write('tip',lost+' '+t('miss'))
 else write('tip',t(mode==='solo'?'isolated':'ok'))
 if(!selected)write('tip',t('filterEmpty'))
 for(const id of ['exact','naive','diff','solo'])$(id).setAttribute('aria-pressed',id===mode)
 const pic=paint(m,mode==='naive'?replaced:m.rows[row].values,mode==='solo'?selected:0)
 if(mode==='diff')for(let i=0;i<m.ids.length;i++){
  const id=m.ids[i]
  if(id)put(pic.rgba,i,replaced[id]!==m.rows[row].values[id]?0xff2572ff:0x403753ff)
 }
 const canvas=$('art');canvas.width=m.w;canvas.height=m.h
 canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pic.rgba.buffer),m.w,m.h),0,0)
 scale()
}
function scale(){
 const z=+$('zoom').value,art=$('art')
 $('view').classList.toggle('fit',!z)
 art.style.width=z?m.w*z+'px':'100%'
 art.style.height=z?m.h*z+'px':'auto'
 art.style.maxWidth=z?'none':Math.max(1,438*m.w/m.h)+'px'
}
function render(scroll=false){
 document.documentElement.lang=lang?'ja':'en'
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
 write('dims',m.w+' × '+m.h)
 write('base',m.groups.size);write('slots',m.slots.length);write('split',m.split.length)
 const seq=[...m.groups.values()].sort((a,b)=>b.length-a.length).flat()
 const filter=$('filter').value
 const slots=seq.filter(s=>filter==='all'||(filter==='split'?s.split:s.count<=4))
 if(!slots.some(s=>s.id===selected))selected=slots[0]?.id||0
 const s=m.slots[selected-1],v=m.rows[row].values[selected]
 if(!s&&mode==='solo')mode='exact'
 write('where',s?'#'+pad(selected)+'  ·  '+s.count+' px':'—')
 write('pos',s?'x '+s.p%m.w+', y '+Math.floor(s.p/m.w):'—')
 $('rgb').value=s?hex(v):'';$('rgb').setCustomValidity('');$('color').value=hex(v)
 write('info',s?'#'+pad(selected)+' · α '+(v&255)+'/255':'—')
 $('divide').disabled=!s||s.count<2||m.slots.length>=255
 for(const key of ['mask','color','solo','rgb','hexGo'])$(key).disabled=!s
 const room=m.n<16&&m.w*m.h*(m.n+1)<=16777216
 $('commitRow').disabled=m.rows.length===m.n||!room
 $('commitRow').title=t(room?'rowInfo':'rowLimit')
 write('how',t(!s?'filterEmpty':m.rows.length>m.n?(room?'rowInfo':'rowLimit'):m.slots.length>=255?'full':s.count<2?'single':'guide'))
 $('promote').disabled=!row||m.rows.length>m.n;$('discard').disabled=m.rows.length===m.n
 $('undo').disabled=!past.length;$('redo').disabled=!future.length
 $('beak').hidden=!normalExample()
 write('walkTitle',t(normalExample()?'exercise':'external'))
 write('walkText',t(normalExample()?'lesson':'howSplit'))
 const list=$('list'),grid=$('grid')
 list.replaceChildren(...m.rows.map((r,i)=>{
  const b=button('skin',i===row,()=>{row=i;render(true)})
  b.append(label(pad(i),'count'),label(r.name),chips(seq.slice(0,14).map(s=>r.values[s.id])));b.title=r.name;return b
 }))
 grid.replaceChildren(...slots.map(s=>{
  const b=button('slot',s.id===selected,()=>select(s.id,false))
  const n=m.rows[row].values[s.id]
  b.append(label('#'+pad(s.id),'count'),chips([s.key,n]),label(hex(n),'mono'))
  if(s.split)b.append(label(t('splitTag'),'','em'))
  b.append(label(s.count+' px','count'))
  b.title=`x ${s.p%m.w}, y ${Math.floor(s.p/m.w)} · ${hex(s.key)} → ${hex(n)} · α ${n&255}`
  return b
 }))
 if(!slots.length)grid.append(label(t('none')))
 if(scroll){reveal(list);reveal(grid)}
 draw()
}
function select(id,fromCanvas){
 if(!id)return
 selected=id;mode='solo';if(fromCanvas)$('filter').value='all'
 render(true)
 if(!fromCanvas&&+$('zoom').value){
  const view=$('view'),z=+$('zoom').value,p=m.slots[id-1].p
  view.scrollLeft=z*(p%m.w)-view.clientWidth/2;view.scrollTop=z*Math.floor(p/m.w)-view.clientHeight/2
 }
}
async function task(fn){
 if(busy)return
 busy=true;notice(t('work'));document.querySelector('main').inert=true
 try{await fn()}catch(e){notice(t('fail'),true)}finally{document.querySelector('main').inert=false;busy=false}
}
const save=(name,blob)=>{
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);notice(t('done')+' · '+name)
}
function boot(){
 bindSelection()
 start(practice())
 $('undo').onclick=()=>act(false);$('redo').onclick=()=>act(true)
 document.addEventListener('keydown',e=>{
  if($('sep').open||busy||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
  const key=e.key.toLowerCase()
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(key)){e.preventDefault();act(key==='y'||e.shiftKey)}
 })
 if($('files'))window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
 $('lang').onclick=()=>{lang=1-lang;notice('');render(true)}
 $('practice').onclick=()=>{if(ask())start(practice())}
 let bg=0
 $('bg').onclick=()=>{bg=(bg+1)%3;$('view').classList.toggle('dark',bg===1);$('view').classList.toggle('paper',bg===2)}
 $('zoom').onchange=scale;$('filter').onchange=()=>{
  const id=selected
  $('grid').scrollTop=0;render(true)
  if(selected&&selected!==id)select(selected,false)
 }
 $('art').onclick=e=>{
  const rect=e.currentTarget.getBoundingClientRect()
  const x=Math.floor(m.w*(e.clientX-rect.left)/rect.width),y=Math.floor(m.h*(e.clientY-rect.top)/rect.height)
  if(x>=0&&x<m.w&&y>=0&&y<m.h)select(m.ids[y*m.w+x],true)
 }
 for(const id of ['exact','naive','diff','solo'])$(id).onclick=()=>{mode=id;draw()}
 $('discard').onclick=()=>{if(confirm(t('confirm'))){remember();m.rows.length=m.n;row=Math.min(m.n-1,row);render(true)}}
 $('promote').onclick=()=>{
  if(!row||m.rows.length!==m.n)return
  const next=asBase(m,row)
  remember();m=next;row=0;mode='exact';$('filter').value='all';render(true)
 }
 $('commitRow').onclick=()=>{
  if($('commitRow').disabled||m.rows.length!==m.n+1)return
  remember();row=m.n
  m.rows[row].name='Skin '+pad(row);m.n++
  mode='exact';render(true)
 }
 function colorChange(color){
  if(!selected)return
  if(row<m.n&&m.rows.length>m.n&&!confirm(t('confirm'))){render();return}
  remember();row=remix(m,row,selected,color);mode='exact';render(true)
 }
 $('color').onchange=e=>colorChange(e.target.value)
 $('rgb').oninput=()=>$('rgb').setCustomValidity('')
 $('rgb').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('hexGo').click()}}
 $('hexGo').onclick=()=>{
  const val=$('rgb').value.trim().replace(/^#/,'')
  if(!/^[0-9a-f]{6}$/i.test(val)){
   $('rgb').setCustomValidity(t('hexFail'));$('rgb').reportValidity();return
  }
  colorChange('#'+val)
 }
 $('kit').onclick=()=>task(async()=>{save('ChromaFork-kit.zip',await kit(m));if($('restore'))dirty=false})
 for(const id of ['mask','sheet'])$(id).onclick=()=>task(async()=>{
  if(id==='mask'&&!selected){notice(t('filterEmpty'),true);return}
  const mask=id==='mask',png=await Pixels.encode(paint(m,m.rows[row].values,mask?selected:0,mask))
  save((mask?'slot-'+pad(selected):'skin-'+pad(row))+'.png',new Blob([png],{type:'image/png'}))
 })
}
