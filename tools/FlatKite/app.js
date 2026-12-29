const $=id=>document.getElementById(id),put=(id,value)=>$(id).textContent=value;
let inks=[],s,k=3,ref=0,tool='pin',active=rgb('#FFF1C9'),stroke=null,selected=-1,zoom=1,compare=true,inkOnly=false,exterior=false,busy=false,practice=true,dirty=false,timer=0,toastTimer;
let past=[],future=[],focusGap=null,kites=false;
const safeColor=c=>c?hex(c):t('clear');
const node=(tag,label='')=>{const a=document.createElement(tag);a.textContent=label;return a};
function notify(m){put('toast',m);$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function dialog(title,text,buttons=[['ok',false]]){
  stop();
  $('newColor').hidden=title!==t('swap');
  return new Promise(resolve=>{
    $('toast').hidden=true;put('diaHeading',title);put('diaBody',text);$('choices').replaceChildren();
    for(const [key,v] of buttons){
      const b=node('button',t(key));if(v&&!(key==='replace'&&(buttons.length>2||text.includes(t('emptyRef')))))b.className='prime';
      b.onclick=()=>{$('modal').close();resolve(v)};
      $('choices').append(b)
    }
    $('modal').oncancel=()=>resolve(false);
    $('modal').showModal();
  })
}
const ask=(title,text,y='yes')=>dialog(title,text,[['cancel',false],[y,true]]);
async function run(task){
  if(busy)return;busy=true;stop();$('app').inert=true;
  try{await task()}
  catch(e){await dialog(t('warning'),(e.file?e.file+'\n':'')+t(Object.hasOwn(copy,e.message)?e.message:'unknown'))}
  finally{busy=false;$('app').inert=false;if($('toast').textContent.startsWith(t('working')))$('toast').hidden=true}
}
const on=(id,fn)=>{if($(id))$(id).onclick=()=>run(fn)};
function palette(){
  const colors=new Set();
  for(const e of s.edit)for(const [,c] of e.pins)if(c)colors.add(c);
  const base=practice?['#23253F']:['#272B44','#FF7959','#FEBA43','#FFF1C9','#47C6AE','#78ADFF','#977BEA'];
  for(const h of base)colors.add(rgb(h));colors.add(active);
  const a=$('palette');a.replaceChildren();
  for(const c of colors){
    const b=node('button');b.className='swatch'+(c===active?' sel':'');b.style.background=hex(c);b.title=hex(c);b.setAttribute('aria-label',hex(c));b.onclick=()=>{stop();selectColor(c)};a.append(b)
  }
  $('swap').disabled=!s.edit.some(v=>v.pins.some(p=>p[1]===active));$('color').value=hex(active);put('hex',hex(active));
  for(const id of ['pin','free','seal','clear'])$(id).classList.toggle('on',id===tool);
  put('instruction',t(stroke!==null?'second':({pin:'insPin',free:'insFree',seal:'insSeal',clear:'insClear'})[tool]));
}
function selectColor(c){
  if(!c){notify(t('noPick'));return}
  active=c;if(tool!=='seal')tool='pin';palette()
}
function resize(){
  if(!s)return;
  document.querySelector('.boards').classList.toggle('solo',!compare);
  for(const id of ['ref','view']){
    if(id==='ref'&&!compare)continue;
    const v=$(id),a=v.parentElement,w=a.clientWidth,h=a.clientHeight,z=Math.min(w/v.width,h/v.height)*.97*(id==='view'?zoom:1);
    const W=Math.max(1,Math.floor(v.width*z)),H=Math.max(1,Math.floor(v.height*z));
    Object.assign(v.style,{width:W+'px',height:H+'px',left:Math.max(0,(w-W)/2)+'px',top:Math.max(0,(h-H)/2)+'px'})
  }
}
function center(x,y){
  resize();
  const v=$('view'),a=$('viewport');
  const z=zoom,id=k;
  function align(){
    if(z!==zoom||id!==k)return;
    resize();
    a.scrollTo(v.offsetLeft+(x+.5)*v.clientWidth/v.width-a.clientWidth/2,v.offsetTop+(y+.5)*v.clientHeight/v.height-a.clientHeight/2)
  }
  align();requestAnimationFrame(align)
}
function paintCanvas(canvas,i,detail){
  const g=s.graphs[i],row=s.rows[i],w=g.w,h=g.h;
  const p=pixelsFor(g,row,detail&&inkOnly?'ink':'composite');
  if(!timer)for(let j=0;j<p.length;j++){
    const id=g.ids[j];
    if(id===0&&detail&&exterior)p[j]=0xC7B5F8FF;
    if(id>0&&row[id-1].c===null&&(!detail||!inkOnly))p[j]=(j%w+Math.floor(j/w))%10>4?0xFF9C7AFF:0xFFF0BDFF;
    if(detail&&selected===id&&id>0&&((j%w+Math.floor(j/w))%8<2))p[j]=0xBB89FFFF
  }
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.putImageData(new ImageData(toRGBA(p),w,h),0,0);
  if(detail&&stroke!==null){
    const x=stroke%w,y=Math.floor(stroke/w);ctx.strokeStyle='#ff3366';ctx.lineWidth=2;
    ctx.strokeRect(x-3,y-3,7,7)
  }
  if(detail&&!timer&&focusGap){
    const {x,y,count,step}=focusGap;
    ctx.strokeStyle='#ff6241';ctx.lineWidth=1;ctx.setLineDash([3,1]);
    ctx.strokeRect(x-3.5,y-3.5,6+(step===1?count:focusGap.lines.length),6+(step===1?focusGap.lines.length:count))
  }
  if(detail&&!timer&&selected>0){
    const r=g.regs[selected-1];ctx.strokeStyle='#8553d7';ctx.lineWidth=Math.max(1,Math.round(w/360));ctx.setLineDash([5,3]);ctx.strokeRect(r.x0-4,r.y0-4,r.w+8,r.h+8);ctx.setLineDash([])
  }
}
function timeline(){
  const film=$('film'),old=film.scrollLeft;
  film.replaceChildren();
  $('from').replaceChildren();
  const temp=node('canvas');
  inks.forEach((f,i)=>{
    const o=node('option',pad(i));o.value=i;$('from').append(o);
    const a=node('button'),c=node('canvas'),l=node('label',pad(i)),z=tally([s.rows[i]]);
    if(s.edit[i].cut)l.append(node('span','Ⅱ'));else if(s.edit[i].links?.length)l.append(node('span','⇄'));
    if(z.pin)l.append(node('span','◆'));if(z.missing||!z.count)l.append(node('b','! '+(z.missing||'—')));
    a.title=f.name;a.onclick=()=>{stop();go(i)};a.append(c,l);film.append(a);
    c.width=Math.min(f.w,240);c.height=Math.max(1,Math.round(c.width*f.h/f.w));
    paintCanvas(temp,i,false);const cc=c.getContext('2d');cc.imageSmoothingEnabled=false;cc.drawImage(temp,0,0,c.width,c.height)
  });film.scrollLeft=old;$('from').value=ref
}
function describe(){
  const g=s.graphs[k],row=s.rows[k],r=g.regs[selected-1],a=$('proposals');
  a.replaceChildren();
  $('bridge').hidden=!focusGap;
  if(focusGap){put('region',t('ready')+'  '+focusGap.count+' × '+focusGap.lines.length+' px');return}
  if(!r){
    put('region',g.regs.length?pad(k)+'   ·   '+g.regs.length+' '+t('cells')+'   ·   '+s.edit[k].lines.length+' '+t('repairs'):t('noFrames'));
    return
  }
  const v=row[selected-1];
  put('region','#'+r.id+'  ·  '+r.s+' px  ·  '+t(v.status==='pin'?'locked':v.status)+(v.c!==null?'  ·  '+safeColor(v.c):''));
  for(const link of [v.l,v.r])if(link&&v.c===null){
    const b=node('button',pad(link.source)+'  '+safeColor(link.c));b.style.borderBottom='3px solid '+(link.c?hex(link.c):'#858398');b.onclick=()=>run(()=>applyColor(selected,link.c,r.at));a.append(b)
  }
}
function frame(){
  const g=s.graphs[k],ngaps=s.graphs.reduce((n,v)=>n+v.gaps.length,0);
  $('gap').hidden=!ngaps;put('gap',t('gap')+' '+ngaps);
  $('tracks').hidden=inks.length<2;
  put('tracks',t('trackAction')+(s.twins.some(v=>v.hint)?'  ·  '+t('motionAlert'):s.twins.length?'  ·  '+s.twins.length+' '+t('twinsShort'):''));
  $('tracks').classList.toggle('alert',!!s.twins.length);
  put('name',practice?t(kites?'skyName':'start'):inks[k].name);
  put('target',t('edit')+' '+pad(k)+' / '+pad(inks.length-1));
  put('stats',g.regs.length+' '+t('cells')+'  ·  '+t('outside')+' '+Math.round(100*g.ext/(g.w*g.h))+'%');
  paintCanvas($('view'),k,true);put('coord','');
  for(const [i,b] of [...$('film').children].entries())b.classList.toggle('on',k===i);
  const b=$('film').children[k],a=$('film'),x=b.getBoundingClientRect().left-a.getBoundingClientRect().left;
  if(x<0||x+b.offsetWidth>a.clientWidth)a.scrollLeft+=x-(a.clientWidth-b.offsetWidth)/2;
  describe();$('resetFrame').disabled=!s.edit[k].pins.length;
  for(const x of ['ink','air','compare'])$(x).classList.toggle('on',({ink:inkOnly,air:exterior,compare})[x])
}
function full(){
  document.documentElement.lang=ja?'ja':'en';
  document.querySelectorAll('[data-t]').forEach(b=>b.textContent=t(b.dataset.t));put('lang',ja?'English':'日本語');
  put('meta',inks[0].w+' × '+inks[0].h+' PX    /    '+inks.length+' '+t('frames')+'    /    '+(inks[0].mode==='paper'?'B&W':'RGBA'));
  put('play',t('play'));put('legend',t('legend'));
  const a=tally(s.rows);
  put('open',a.missing?a.missing+' '+t('remaining'):a.count?t('done'):'—');
  put('summary',a.pin+' '+t('manual')+'  +  '+a.match+' '+t('matched')+'  /  '+a.count);
  $('meter').children[0].style.width=100*a.pin/(a.count||1)+'%';$('meter').children[1].style.width=100*a.match/(a.count||1)+'%';
  $('undo').disabled=!past.length;$('redo').disabled=!future.length;
  $('end').hidden=!practice||kites;
  put('hintText',t(kites?'skyHint':practice?(s.edit[7].pins.length?'help2':'help1'):(a.missing||!a.count?'help3':'help4')));
  timeline();palette();paintCanvas($('ref'),ref,false);frame();resize()
}
function update(edit,resetSelection=true){
  const answer=solve(inks,edit,s);
  past.push({edit:s.edit,k});if(past.length>40)past.shift();future=[];
  s=answer;dirty=true;stroke=null;if(resetSelection)selected=-1;focusGap=null;full()
}
function revert(from,to){
  if(!from.length)return;
  const v=from.pop();to.push({edit:s.edit,k});
  s=solve(inks,v.edit,s);dirty=true;k=v.k;selected=-1;stroke=null;focusGap=null;full()
}
function applyColor(id,c,at){
  const g=s.graphs[k],e=structuredClone(s.edit);
  if(c===null&&s.rows[k][id-1].status!=='pin')return notify(t('unpinned'));
  pin(e,g,k,id,c,at);inkOnly=false;update(e)
}
$('gap').onclick=()=>{
  stop();
  const all=s.graphs.flatMap((g,i)=>g.gaps.map(v=>[i,v]));
  if(!all.length)return;
  const index=all.findIndex(([i,v])=>i===k&&v===focusGap);
  [k,focusGap]=all[(index+1)%all.length];
  zoom=Math.min(64,Math.max(1,Math.floor(Math.min(inks[k].w,inks[k].h)/30)));
  exterior=true;stroke=null;selected=-1;inkOnly=false;
  frame();palette();center(focusGap.x,focusGap.y)
};
on('bridge',()=>{
  if(!focusGap||!s.graphs[k].gaps.includes(focusGap))return;
  const e=structuredClone(s.edit);e[k].lines.push(...focusGap.lines);update(e)
});
on('swap',async()=>{
  const n=s.edit.flatMap(v=>v.pins).filter(p=>p[1]===active).length;
  if(!n)return;
  $('newColor').value=hex(active);
  if(!await ask(t('swap'),hex(active)+'  ·  '+n+' '+t('manual')+'\n\n'+t('recolor'),'change'))return;
  const val=rgb($('newColor').value);
  if(val===active)return;
  const e=structuredClone(s.edit);
  for(const v of e)for(const p of v.pins)if(p[1]===active)p[1]=val;
  active=val;update(e)
});
function nextOpen(){
  stop();focusGap=null;describe();let pos=0;
  const list=[];
  for(let i=0;i<inks.length;i++)for(const r of s.graphs[i].regs){
    if(i<k||(i===k&&r.id<=selected))pos++;
    list.push([i,r])
  }
  for(let j=0;j<list.length;j++){
    const [i,r]=list[(j+pos)%list.length];
    if(s.rows[i][r.id-1].c===null){
      k=i;selected=r.id;stroke=null;inkOnly=false;
      const g=s.graphs[k];zoom=Math.min(12,Math.max(1,Math.floor(Math.min(g.w/r.w,g.h/r.h)/4)));
      frame();palette();center((r.x0+r.x1)/2,(r.y0+r.y1)/2);return
    }
  }
  notify(t(list.length?'noMissing':'pending'))
}
function go(n){
  k=(n+inks.length)%inks.length;focusGap=null;selected=-1;stroke=null;frame();if(!timer)palette()
}
function stop(){
  if(timer){clearInterval(timer);timer=0;put('play',t('play'));frame()}
}
function toggle(){
  if(timer)return stop();
  selected=-1;stroke=null;focusGap=null;inkOnly=false;exterior=false;zoom=1;resize();palette();
  put('play',t('pause'));timer=setInterval(()=>go(k+1),1000/parseInt($('speed').value));frame()
}
function position(v,e){
  const box=v.getBoundingClientRect();
  return [Math.min(v.width-1,Math.max(0,Math.floor((e.clientX-box.left)*v.width/box.width))),Math.min(v.height-1,Math.max(0,Math.floor((e.clientY-box.top)*v.height/box.height)))]
}
on('tracks',async()=>{
  if(inks.length<2)return;
  const result=await trackDialog(s,inks,k);
  if(result){
    const before=k;update(result.edit);past[past.length-1].k=before;
    go(result.i);zoom=1;resize();ref=result.i-1;$('from').value=ref;paintCanvas($('ref'),ref,false)
  }
});
function interact(e,source){
  stop();
  const [x,y]=position(e.currentTarget,e),i=source?ref:k,g=s.graphs[i],p=x+y*g.w,id=g.ids[p];
  if(source||e.altKey)return selectColor(id<0?g.ink[p]:s.rows[i][id-1]?.c);
  if(e.shiftKey){
    if(id<=0)return notify(t(id<0?'onWall':'leak'));
    selected=id;focusGap=null;stroke=null;palette();frame();return
  }
  if(tool==='seal'){
    focusGap=null;
    if(stroke===null){stroke=p;palette();frame();return}
    const edit=structuredClone(s.edit);const strokeData=[stroke,p,active,1],next=g.ink.slice();
    drawBarrier(next,g.w,g.h,strokeData);
    stroke=null;palette();frame();
    if(!next.some((c,i)=>c!==g.ink[i]))return notify(t('noChange'));
    edit[k].lines.push(strokeData);update(edit);return
  }
  if(id<=0)return notify(t(id<0?'onWall':'leak'));
  applyColor(id,tool==='free'?null:tool==='clear'?0:active,p)
}
function adopt(input,edit,answer,demo,sky=false){
  kites=sky;
  inks=input;focusGap=null;s=answer;past=[];future=[];k=demo?(sky?4:3):0;ref=0;stroke=null;selected=-1;zoom=1;inkOnly=false;exterior=false;practice=demo;dirty=false;tool='pin';active=rgb('#FFF1C9');full()
}
async function example(sky=false){
  const input=[];
  for(let i=0;i<8;i++){
    const b=raw(demoData[(sky?10:0)+i]),d=await decode(b,'alpha');
    input.push({...d,hash:await fingerprint(b),name:(sky?'sky':'ink0')+(i+1)+'.png',mode:'alpha'})
  }
  const edit=fresh(input),a=solve(input,edit);
  edit[0].pins=rgbaFromRef(a.graphs[0],(await decode(raw(demoData[sky?18:8]),'ref')).p).anchors;
  adopt(input,edit,solve(input,edit,a),true,sky)
}
function raw(b64){return Uint8Array.from(atob(b64),x=>x.charCodeAt(0))}
function download(blob,name){
  const a=node('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
$('play').onclick=toggle;$('speed').onchange=()=>{if(timer){stop();toggle()}};
$('prev').onclick=()=>{stop();go(k-1)};$('next').onclick=()=>{stop();go(k+1)};
$('from').onchange=()=>{stop();ref=Number($('from').value);paintCanvas($('ref'),ref,false)};
$('lang').onclick=()=>{stop();ja=!ja;full()};
$('undo').onclick=()=>{stop();revert(past,future)};$('redo').onclick=()=>{stop();revert(future,past)};
$('color').onchange=()=>{stop();selectColor(rgb($('color').value))};
$('jump').onclick=nextOpen;$('compare').onclick=()=>{stop();compare=!compare;frame();resize()};
$('ink').onclick=()=>{stop();inkOnly=!inkOnly;selected=-1;frame()};
$('air').onclick=()=>{stop();exterior=!exterior;frame()};
for(const name of ['pin','clear','free','seal'])$(name).onclick=()=>{
  stop();tool=name;stroke=null;focusGap=null;if(name==='seal')active=practice?rgb('#23253F'):rgb('#000000');
  palette();frame()
};
for(const id of ['larger','smaller','fit'])$(id).onclick=()=>{
  stop();const v=$('view'),a=$('viewport');
  const x=(a.scrollLeft+a.clientWidth/2-v.offsetLeft)*v.width/v.clientWidth,
        y=(a.scrollTop+a.clientHeight/2-v.offsetTop)*v.height/v.clientHeight;
  zoom=id==='fit'?1:Math.min(64,Math.max(1,zoom*(id==='larger'?2:.5)));center(x,y)
};
let drag=null;
$('view').onpointerdown=e=>{if(e.shiftKey){drag={x:e.clientX,y:e.clientY,left:$('viewport').scrollLeft,top:$('viewport').scrollTop,moved:false};$('view').setPointerCapture(e.pointerId)}};
$('view').onpointermove=e=>{
  if(drag&&e.buttons){if(Math.abs(drag.x-e.clientX)+Math.abs(drag.y-e.clientY)>3)drag.moved=true;
    $('viewport').scrollLeft=drag.left+drag.x-e.clientX;$('viewport').scrollTop=drag.top+drag.y-e.clientY}
  const [x,y]=position($('view'),e),g=s.graphs[k],id=g.ids[x+g.w*y];put('coord',x+' , '+y+(id>0?'  #'+id:''))
};
$('view').onpointercancel=()=>drag=null;
for(const id of ['view','ref'])$(id).onclick=e=>{
  const moved=drag?.moved;drag=null;if(!moved)run(()=>interact(e,id==='ref'))
};
on('manual',()=>dialog(t('guide'),t('docs')+'\n\n'+t('trackHelp')+(DEMO?'\n\n'+t('demoNote'):'')));
on('sample',async()=>{if(!dirty||await ask(t('question'),t('discard')))await example()});
on('sky',async()=>{if(!dirty||await ask(t('question'),t('discard')))await example(true)});
on('end',async()=>{
  if(!practice||kites)return;
  if(s.edit[7].pins.length&&!await ask(t('refTitle'),t('refBody')))return;
  const edit=structuredClone(s.edit);
  edit[7].pins=rgbaFromRef(s.graphs[7],(await decode(raw(demoData[9]),'ref')).p).anchors;
  update(edit)
});
on('resetFrame',()=>{const e=structuredClone(s.edit);e[k].pins=[];update(e)});
on('export',async()=>{
  const a=tally(s.rows);
  if(!a.count||a.missing){nextOpen();await dialog(t('review'),t('pending'));return}
  const gaps=s.graphs.reduce((n,g)=>n+g.gaps.length,0);const blank=s.graphs.map((g,i)=>g.regs.length?null:pad(i)).filter(Boolean);
  if(!await ask(t('outTitle'),t('outBody')+(s.twins.length?'\n\n'+t('checkTwins')+'  '+s.twins.map(v=>pad(v.i-1)+'→'+pad(v.i)).join(', '):'')+(gaps?'\n\n'+t('gap')+' '+gaps:'')+(blank.length?'\n\n'+t('noFrames')+' '+blank.join(' '):''),'confirm'))return;
  const out=await bundle(inks,s,i=>notify(t('working')+' '+pad(i)+' / '+inks.length));
  download(out,'FlatKite-'+(practice?'Practice':'Cels')+'.zip')
});
window.addEventListener('keydown',e=>{
  if(busy||!s||$('tracking').open||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)||$('modal').open)return;
  if(e.key==='Escape'){focusGap=null;stroke=null;selected=-1;palette();frame();return}
  if(e.ctrlKey||e.metaKey){if(e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}return}
  const id=({ArrowRight:'next',ArrowLeft:'prev',' ':'play',j:'jump',J:'jump'})[e.key];
  if(id&&!(e.key===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))){e.preventDefault();$(id).click()}
});
new ResizeObserver(resize).observe($('viewport'));
run(example);
