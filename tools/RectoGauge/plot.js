let hit=[],grid=null
const chart=$('chart'),letters='ABCDE'
const cut=v=>Math.max(-5,Math.min(5,Math.round(v*10)/10))
function draw(){
 const W=chart.clientWidth,H=chart.clientHeight,d=Math.min(devicePixelRatio||1,2)
 if(!W||!H)return
 chart.width=Math.round(W*d);chart.height=Math.round(H*d)
 const ctx=chart.getContext('2d');ctx.scale(d,d)
 const txt=(t,x,y,c='#c0d0ed',size=12,align='center')=>{
  ctx.font='600 '+size+'px Consolas, monospace';ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(t,x,y)
 }
 function line(x,y,u,v,c,w=1){
  ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
 }
 function dot(x,y,r,c,stroke=false){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  if(stroke){ctx.lineWidth=1.5;ctx.strokeStyle=c;ctx.stroke()}
  else{ctx.fillStyle=c;ctx.fill()}
 }
 const coral='#ff9f70',mint='#76edcb'
 const read=state.sheets[sheet],values=result?.best.results[sheet]
 grid=null;hit=[]
 if(focusSite>=0){
  const i=focusSite,cx=W/2,cy=H/2+5,k=Math.min(W-56,H-86)/10
  grid={cx,cy,k}
  for(let j=-10;j<=10;j++){
   const p=j/2*k,c=j===0?'#afc4ec':j%2?'#1c2e4b':'#304867'
   line(cx+p,cy-5*k,cx+p,cy+5*k,c)
   line(cx-5*k,cy+p,cx+5*k,cy+p,c)
   if(j%2===0){
    txt(String(j/2),cx+p,cy+5*k+16,'#bccfee',11)
    if(j)txt(String(j/2),cx-5*k-12,cy+p+4,'#bccfee',11)
   }
  }
  const [x,y]=read[i]
  txt(letters[i]+'   /   '+(x??'–')+' , '+(y??'–')+' mm',15,21,'#fbfcff',15,'left')
  txt('X →   Y ↓',W-15,21,'#9db6df',12,'right')
  const after=values?.[i].after
  if(after)dot(cx+after[0]*k,cy+after[1]*k,6,mint)
  if(Number.isFinite(x)&&Number.isFinite(y)){
   const a=cx+x*k,b=cy+y*k
   line(cx,cy,a,b,coral,1.3);dot(a,b,9,coral,true);dot(a,b,3,coral)
  }
  return
 }
 const R=Math.min(W*.145,H*.146),dx=W*.255,dy=H*.308
 const cx=W/2,cy=H/2
 const coords=[[-1,-1],[1,-1],[-1,1],[1,1],[0,0]]
 const pts=coords.map(([x,y])=>[cx+x*dx,cy+y*dy])
 const unit=Math.max(2.5,...read.map(v=>Math.max(...v.map(n=>Math.abs(n||0)))),...((values||[]).map(v=>Math.max(...v.after.map(Math.abs)))))
 const scale=R*.81/unit
 for(let x=12;x<W;x+=14)for(let y=12;y<H;y+=14)dot(x,y,.7,'#344766')
 const edge='#36547b'
 for(const [a,b] of [[0,1],[1,3],[3,2],[2,0],[0,4],[1,4],[2,4],[3,4]])line(...pts[a],...pts[b],edge)
 for(const [i,[x,y]] of pts.entries()){
  hit.push([x,y,R])
  dot(x,y,R,'#172a49');dot(x,y,R,'#3a5377',true)
  for(let m=0;m<32;m++){
   const a=m*Math.PI/16,k=m%4?3:6
   line(x+(R-k)*Math.cos(a),y+(R-k)*Math.sin(a),x+R*Math.cos(a),y+R*Math.sin(a),m%4?'#375073':'#6888b2')
  }
  line(x-.81*R,y,x+.81*R,y,'#557096');line(x,y-.81*R,x,y+.81*R,'#557096')
  dot(x,y,Math.max(2,scale*(result?.s.goal||.6)),'#4c967f',true)
  for(let j=0;j<state.sheets.length;j++){
   if(j===sheet)continue
   const [a,b]=state.sheets[j][i]
   if(Number.isFinite(a)&&Number.isFinite(b))dot(x+a*scale,y+b*scale,3,'#ffb38770')
  }
  let suffix='—'
  const [a,b]=read[i],after=values?.[i].after
  if(Number.isFinite(a)&&Number.isFinite(b)){
   suffix=Math.hypot(a,b).toFixed(2)
   if(after){
    line(x+a*scale,y+b*scale,x+after[0]*scale,y+after[1]*scale,'#e4ecff',1.4)
    dot(x+after[0]*scale,y+after[1]*scale,5.1,mint)
   }
   dot(x+a*scale,y+b*scale,5,coral)
   dot(x+a*scale,y+b*scale,8,coral,true)
  }
  txt(letters[i]+'  '+suffix,x,y+R+16,'#e6efff',12)
 }
 txt(state.paper.toUpperCase(),12,19,'#8ea6c9',11,'left')
 txt('±'+unit.toFixed(1)+' mm',W-12,19,'#8ea6c9',11,'right')
}
function magnify(i){
 focusSite=i
 update()
 chart.focus({preventScroll:true})
}
chart.onclick=e=>{
 const x=e.offsetX,y=e.offsetY
 if(grid){
  if(live()&&Math.abs(x-grid.cx)<=5.05*grid.k&&Math.abs(y-grid.cy)<=5.05*grid.k)editPoint(cut((x-grid.cx)/grid.k),cut((y-grid.cy)/grid.k))
 }else{
  const i=hit.findIndex(([a,b,r])=>Math.hypot(a-x,b-y)<=r+6)
  if(i!==-1)magnify(i)
 }
}
chart.onkeydown=e=>{
 if(e.key==='Escape')magnify(-1)
 if(!live()||focusSite<0||!e.key.startsWith('Arrow'))return
 e.preventDefault()
 const [x,y]=state.sheets[sheet][focusSite]
 editPoint(cut((x??0)+(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0)),cut((y??0)+(e.key==='ArrowDown'?.1:e.key==='ArrowUp'?-.1:0)))
}
