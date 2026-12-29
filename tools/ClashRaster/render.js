const $=id=>document.getElementById(id),C=Clash
let state,grid,baseline,diff,art,side=0,frame=3,clock=0,running=false,history=[],future=[],viewRef=false,showBoxes=true,changes=false,busy=false,dirty=false
const changed=()=>!!(diff.flips+diff.retimed)
const color=['#91a3bf','#46e1c2','#ff8166','#ffd872']
const signed=n=>n>0?'+'+n:String(n)
const outcome=r=>t(C.results[r.out])+(r.tick==null?'':'  /  '+signed(r.tick)+' t')
const nowGrid=()=>viewRef&&baseline?baseline:grid
const canvasOf=img=>{
 const canvas=document.createElement('canvas')
 canvas.width=img.w;canvas.height=img.h
 canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.rgba),img.w,img.h),0,0)
 return canvas
}
function stamp(ctx,sheet,m,cell,x,y,z,flip=false){
 const i=m.start+cell
 ctx.save()
 ctx.imageSmoothingEnabled=false
 ctx.translate(x+(flip?m.w*z:0),y);ctx.scale(flip?-1:1,1)
 ctx.drawImage(sheet,i%m.cols*m.w,Math.floor(i/m.cols)*m.h,m.w,m.h,0,0,m.w*z,m.h*z)
 ctx.restore()
}
function label(c,text,x,y,size,col,align='left',family='Consolas'){
 c.font='bold '+size+'px "'+family+'", "Yu Gothic UI", sans-serif'
 c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.fillText(text,x,y)
}
function solid(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function rule(c,x1,y1,x2,y2,col,w=1){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function arena(c,resultGrid,tick,ref,outline=true){
 const W=c.canvas.width,H=c.canvas.height
 c.save();c.scale(W/1280,H/550)
 const {g,d}=state,p=C.instant(resultGrid.sides,g,d,tick),moves=ref?state.ref:state.moves
 const grad=c.createLinearGradient(0,0,0,550)
 grad.addColorStop(0,'#101828');grad.addColorStop(.72,'#213554');grad.addColorStop(.73,'#112139');grad.addColorStop(1,'#0b1627')
 solid(c,0,0,1280,550,grad)
 for(let i=0;i<2;i++){
  const x=i?1060:220,glow=c.createRadialGradient(x,310,20,x,310,380)
  glow.addColorStop(0,i?'#f4534a22':'#3de5e622');glow.addColorStop(1,'#00000000');solid(c,x-380,0,760,548,glow)
 }
 for(let x=0;x<=1280;x+=40)rule(c,x,0,x,400,'#91c7ea10')
 for(let y=0;y<400;y+=40)rule(c,0,y,1280,y,'#91c7ea10')
 for(let i=-11;i<12;i++)rule(c,640+i*60,400,640+i*88,550,'#4e78953f',2)
 for(const y of [400,420,449,492,546])rule(c,0,y,1280,y,'#4e78953f',2)
 for(let i=0;i<64;i++){
  let h=8+((i*37)%19)*2
  solid(c,i*20,390-h,16,h,'#344f7138')
 }
 const bounds=[0,-1,g,1]
 // Use one fit per cell for the whole animation, including hand-drawn reach outside a sprite.
 for(let i=0;i<2;i++){
  const m=moves[i]
  for(const f of m.frames){
   const x=i?g+f.ox-m.w:-f.ox,y=-f.oy
   const include=([a,b,w,h])=>{bounds[0]=Math.min(bounds[0],a);bounds[1]=Math.min(bounds[1],b);bounds[2]=Math.max(bounds[2],a+w);bounds[3]=Math.max(bounds[3],b+h)}
   include([x,y,m.w,m.h])
   for(const r of [...f.hit,...f.hurt])include(C.flip(r,f.ox,f.oy,i,g))
  }
 }
 const scale=Math.min(1190/(bounds[2]-bounds[0]),381/(bounds[3]-bounds[1]))
 const z=scale>=2?Math.floor(scale):scale
 const X=Math.round(640-(bounds[0]+bounds[2])*z/2),Y=Math.round(264-(bounds[1]+bounds[3])*z/2)
 rule(c,35,Y,1245,Y,'#a8bfce85',2)
 for(let i=0;i<2;i++){
  const m=moves[i],o=i?p.b:p.a,f=m.frames[o.i],cx=X+(i?g*z:0)
  const labelX=i?1236:44
  solid(c,i?1221:44,30,15,15,color[i+1])
  label(c,(i?'B':'A')+'   /   '+String(o.i+1).padStart(2,'0')+'   •   '+signed(tick-(i?d:0))+' t',labelX+(i?-27:27),38,24,color[i+1],i?'right':'left')
  c.beginPath();c.ellipse(cx,Y+3,m.w*z*.24,Math.min(13,1.6*z),0,0,Math.PI*2);c.fillStyle='#04091683';c.fill()
  stamp(c,art[i],m,o.i,cx+(i?f.ox-m.w:-f.ox)*z,Y-f.oy*z,z,!!i)
  rule(c,cx,Y+4,cx,484,color[i+1]+'95',2)
  solid(c,cx-5,Y-5,10,10,color[i+1])
 }
 if(outline){
  for(let i=0;i<2;i++)for(const k of ['hurt','hit']){
   const col=color[i+1]
   for(const [x,y,w,h] of (i?p.b:p.a)[k]){
    const l=X+(x+(i?g:0))*z,v=Y+y*z
    solid(c,l,v,w*z,h*z,col+(k==='hit'?'57':'10'))
    c.strokeStyle=col;c.lineWidth=3
    c.setLineDash(k==='hurt'?[10,6]:[]);c.strokeRect(l,v,w*z,h*z);c.setLineDash([])
   }
  }
  for(const [x,y,w,h] of [...p.A,...p.B]){
   solid(c,X+x*z,Y+y*z,w*z,h*z,'#fff5a8')
   c.strokeStyle='#ffd872';c.lineWidth=2;c.strokeRect(X+x*z,Y+y*z,w*z,h*z)
  }
 }
 c.setLineDash([6,5]);rule(c,X,483,X+g*z,483,'#a2b5cd',2);c.setLineDash([])
 solid(c,Math.round(X+g*z/2)-72,463,144,39,'#111e33')
 label(c,g+' px',X+g*z/2,483,26,'#ecf5ff','center')
 label(c,(ref?'REF  ':'NOW  ')+signed(tick)+' t',640,39,24,'#aabbd9','center')
 const txt=p.result?['','A HIT','B HIT','TRADE'][p.result]:'—'
 label(c,txt,1236,514,26,color[p.result], 'right')
 label(c,'60 Hz',44,514,23,'#91a3bf')
 c.restore()
}
function drawMap(){
 const img=Kit.raster(grid),canvas=$('heat')
 if(changes&&baseline)for(let y=0;y<img.h;y++)for(let x=0;x<img.w;x++){
  const i=y*img.w+x,c=diff.values[(img.h-1-y)*img.w+x]
  if(!c)img.rgba.set([35,48,65],4*i)
  else if(c===2)img.rgba.set([183,152,255],4*i)
  else if(!grid.wins[(img.h-1-y)*img.w+x])img.rgba.set([185,202,221],4*i)
 }
 canvas.width=img.w;canvas.height=img.h
 canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.rgba),img.w,img.h),0,0)
 $('ruler').innerHTML=[0,1,2,3,4].map(n=>'<span>'+n*grid.edge/4+'</span>').join('')
 const names=[1,2,3,0],totals=grid.freq.slice()
 if(changes){
  totals.fill(0);for(let i=0;i<diff.values.length;i++)if(diff.values[i]===1)totals[grid.wins[i]]++
 }
 $('legend').innerHTML=names.map(i=>'<span><b style="background:'+(i===0?(changes?'#b9cadd':'#2a394e'):color[i])+'"></b>'+t(C.results[i])+' <strong>'+totals[i]+'</strong></span>').join('')+(changes?'<span><b style="background:#b798ff"></b>'+t('timing')+' <strong>'+diff.retimed+'</strong></span>':'')
 $('diff').innerHTML=baseline?'<strong>'+diff.flips+'</strong> '+t('flip')+'　<strong>'+diff.retimed+'</strong> '+t('timeFlip'):'<strong>'+grid.wins.length+'</strong> '+t('tested')
}
function inspect(){
 const {g,d}=state
 $('gap').max=state.edge;$('gap').value=g;$('delay').value=d;$('edge').value=state.edge
 $('plot').style.setProperty('--x',(g+.5)/grid.cols*100+'%')
 $('plot').style.setProperty('--y',(C.MAX-d+.5)/grid.rows*100+'%')
 const cell=C.read(grid,g,d),ref=baseline&&C.read(baseline,g,d)
 $('live').textContent=outcome(cell);$('live').style.color=color[cell.out]
 $('prior').textContent=ref?outcome(ref):t('baseNone');$('prior').style.color=ref?color[ref.out]:'#91a3bf'
 $('why').textContent=t(['noHit','aHit','bHit','pairHit'][cell.out])
 $('plot').setAttribute('aria-label',g+' pixels, B '+signed(d)+', '+outcome(cell))
 $('jump').textContent=t(C.read(nowGrid(),g,d).tick==null?'closeUp':'jump')
 const [a,b]=C.timeRange(nowGrid().sides,d)
 $('tick').min=a;$('tick').max=b
 clock=Math.min(b,Math.max(a,clock))
 $('compare').disabled=!baseline;$('compare').textContent=t(viewRef?'return':'compare')
 $('changes').disabled=!baseline;$('seek').disabled=!changed()
 for(const [k,v] of [['boxes',showBoxes],['compare',viewRef],['changes',changes]])$(k).setAttribute('aria-pressed',v)
 repaint()
}
function repaint(){
 $('time').textContent=signed(clock)+' t';$('tick').value=clock
 arena($('stage').getContext('2d'),nowGrid(),clock,viewRef,showBoxes)
}
function proofImage(){
 const c=document.createElement('canvas');c.width=1280;c.height=690
 const x=c.getContext('2d'),s=document.createElement('canvas');s.width=1280;s.height=550
 arena(s.getContext('2d'),grid,C.proof(grid,state.g,state.d),false)
 x.drawImage(s,0,0);solid(x,0,550,1280,140,'#0b1220')
 const cell=C.read(grid,state.g,state.d)
 label(x,'ClashRaster    /    '+state.g+' px     B '+signed(state.d)+' t',46,591,28,'#e2eaf7')
 label(x,t('current')+'    '+outcome(cell),46,643,32,color[cell.out])
 if(baseline)label(x,t('base')+'    '+outcome(C.read(baseline,state.g,state.d)),1235,643,29,'#bdcce0','right')
 label(x,'FIRST CONTACT   /   60 Hz',1235,591,23,'#91a3bf','right')
 const rgba=x.getImageData(0,0,c.width,c.height).data
 return Pixels.encode({w:c.width,h:c.height,rgba})
}
