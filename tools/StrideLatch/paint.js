const tint=['#55efce','#ff9462'],navy='#101e34',ice='#f2f5ff'
function pen(ctx,x,y,u,v,col,w=1){
 ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
}
function dot(ctx,x,y,r,col){
 ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
}
function ink(ctx,s,x,y,n,col=ice,align='left',face='monospace'){
 ctx.fillStyle=col;ctx.font='700 '+n+'px '+face;ctx.textAlign=align;ctx.fillText(s,x,y)
}
function path(ctx,p,col,w=0){
 if(!p.length)return
 ctx.beginPath();ctx.moveTo(...p[0]);for(const v of p.slice(1))ctx.lineTo(...v)
 if(w){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}else{ctx.closePath();ctx.fillStyle=col;ctx.fill()}
}
function setupCanvas(canvas){
 const ratio=clamp(devicePixelRatio,1,2),{width:w,height:h}=canvas.getBoundingClientRect()
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
 const z=canvas.getContext('2d')
 z.setTransform(ratio,0,0,ratio,0,0);z.clearRect(0,0,w,h)
 return [z,w,h]
}
function sceneInfo(){
 const nodes=m.nodes
 const bounds=ids=>{
  let floor=Infinity,top=-Infinity,left=Infinity,right=-Infinity,near=Infinity,far=-Infinity
  for(const id of ids){
   const a=m.pts[id]
   for(let j=0;j<=m.n;j+=Math.max(1,Math.floor(m.n/36))){
    const i=j*3,x=a[i],y=a[i+1],z=a[i+2]
    floor=Math.min(floor,y);top=Math.max(top,y);left=Math.min(left,x);right=Math.max(right,x);near=Math.min(near,z);far=Math.max(far,z)
   }
  }
  return {x:(left+right)/2,y:floor,z:(near+far)/2,size:Math.max(.00001,top-floor,hyp(right-left,far-near)*.66)}
 }
 const ids=nodes.map(x=>x.id),feet=c.feet.filter(id=>id>=0),carrier=new Set()
 for(const id of feet)for(let i=id;i!==-1;i=nodes[i].p)carrier.add(i)
 const ref=feet.length?bounds(feet):bounds(ids.slice(0,128))
 const rank=ids.map(i=>({i,d:hyp(m.pts[i][0]-ref.x,m.pts[i][2]-ref.z,m.pts[i][1]-ref.y)}))
 const visible=rank.filter(a=>carrier.has(a.i)||a.d<=ref.size*6||!r?.ok).sort((a,b)=>Number(carrier.has(b.i))-Number(carrier.has(a.i))||a.d-b.d).slice(0,360).map(x=>x.i)
 const include=new Set(visible),edges=[]
 for(const id of visible)if(include.has(nodes[id].p))edges.push([nodes[id].p,id])
 const boundsSet=visible.filter(i=>!r?.ok||rank[i].d<=ref.size*6||feet.includes(i))
 return {visible,edges,...bounds(boundsSet),truncated:visible.length<ids.length}
}
function stage(){
 if(!m)return
 const [g,w,h]=setupCanvas($('stage'))
 if(w<10||h<10)return
 const bg=g.createLinearGradient(0,0,w*.8,h);bg.addColorStop(0,'#132c49');bg.addColorStop(.6,'#12233e');bg.addColorStop(1,'#0d192c')
 g.fillStyle=bg;g.fillRect(0,0,w,h)
 const {x:cx,y:floor,z:cz,size,visible,edges}=scenery,k=clamp(tick,0,m.n),i=Math.floor(k),j=Math.min(m.n,i+1),f=k-i
 const [vx,vz]=r?.ok?r.dir:[0,1],ca=Math.cos(angle),sa=Math.sin(angle)
 const ax=vx*ca-vz*sa,az=vz*ca+vx*sa
 const z=Math.min(h*.69,w*.58)*zoom/size,cy=h*.838
 const lift=.21,at=(x,y,b)=>[w*.49+z*x,cy+z*(lift*b-y)]
 const project=(p,d=0)=>{
  const x=p[0]-cx+vx*d,y=p[1]-floor,b=p[2]-cz+vz*d
  return at(ax*x+az*b,y,ax*b-az*x)
 }
 const speed=r?.ok?(match?r.speed:c.target):0,dist=speed*(lap*m.n+k)*m.dt/c.scale
 const step=size/5,scroll=mod(dist,step)
 function flat(u,v){return at(ca*u-sa*v,0,sa*u+ca*v)}
 g.save();g.beginPath();g.rect(0,cy-h*.19,w,h);g.clip()
 for(let q=-45;q<46;q++){
  const s=q*step
  pen(g,...flat(s-scroll,-50*step),...flat(s-scroll,50*step),'#32506d',.85)
  pen(g,...flat(-50*step,s),...flat(50*step,s),q===0?'#6387ac':'#2b4864',.85)
 }
 const grad=g.createLinearGradient(0,cy-h*.19,0,cy-h*.1)
 grad.addColorStop(0,'#12223d');grad.addColorStop(1,'#12223d00');g.fillStyle=grad;g.fillRect(0,cy-h*.19,w,h*.1);g.restore()
 g.save();g.translate(w*.49,cy);g.scale(1,.145)
 const shade=g.createRadialGradient(0,0,0,0,0,z*size*.34);shade.addColorStop(0,'#000a');shade.addColorStop(1,'#08172700');dot(g,0,0,z*size*.34,shade);g.restore()
 const positions=new Map()
 for(const id of visible){
  const a=m.pts[id],p=[0,1,2].map(d=>a[3*i+d]*(1-f)+a[3*j+d]*f)
  positions.set(id,{xy:project(p),depth:(p[2]-cz)*ax-(p[0]-cx)*az})
 }
 const series=r?.spans||[]
 for(const [s,id] of c.feet.entries()){
  if(id<0)continue
  const a=m.pts[id],col=tint[s],p=positions.get(id)?.xy
  if(!p)continue
  const arc=[]
  for(let h=0;h<=m.n;h+=Math.ceil(m.n/180))arc.push(project(point(a,h)))
  path(g,arc,col+'65',1.4)
  for(const run of series.filter(b=>b.side===s)){
   const elapsed=mod(k-run.from,m.n)
   if(elapsed>run.len)continue
   const trail=[]
   for(let q=0;q<=Math.floor(elapsed);q++){
    const v=run.arr[q]
    trail.push(project([v.x/c.scale,floor,v.z/c.scale],(q-elapsed)*m.dt*speed/c.scale))
   }
   path(g,trail,col,4)
   const [x,y]=trail[0]
   pen(g,x-8,y-2,x+8,y+2,col,2);pen(g,x+8,y-2,x-8,y+2,col,2)
   pen(g,x,y,x,y-23,col+'bb',1.5)
   dot(g,x,y-24,4,col)
  }
 }
 g.lineCap='round';g.lineJoin='round'
 const S=clamp(z*size/250,.35,3.5)
 if(isExample){
  const pt=id=>positions.get(id).xy
  path(g,[pt(14),pt(17),pt(10),pt(6)],'#40689b')
  path(g,[pt(14),pt(17),pt(1)],'#7599c4')
  path(g,[pt(14),pt(2),pt(1)],'#a4c4e3')
 }
 const depth=([a,b])=>positions.get(a).depth+positions.get(b).depth
 for(const [a,b]of edges.slice().sort((a,b)=>depth(a)-depth(b))){
  if(isExample&&b===5)continue
  const u=positions.get(a).xy,v=positions.get(b).xy
  const s=isExample?(b>=6&&b<=9||b>=14&&b<=16?0:b>=10&&b<=13||b>=17?1:-1):c.feet.indexOf(b)
  const col=s>=0?tint[s]:'#d3e4ff'
  const wide=(isExample?(b===5?17:b===1||b===2?13:b===7||b===11?11:8):edges.length<48?4:2.3)*S
  pen(g,...u,...v,'#0c1b31',wide+3*S)
  pen(g,...u,...v,col,wide)
  if(isExample){
   pen(g,u[0]-S,u[1]-S,v[0]-S,v[1]-S,'#fff6',wide*.25)
   dot(g,...u,5*S,'#112642');dot(g,...u,2.4*S,'#e0ecf8')
  }else dot(g,...v,Math.max(1.7,wide*.74),'#d4e3ff')
 }
 if(isExample){
  const head=positions.get(4).xy
  dot(g,...head,18*S,'#11223f');dot(g,...head,15.5*S,'#e5ecff')
  pen(g,head[0]-6*S,head[1]-S,head[0]+12*S,head[1]-S,'#102844',9*S)
  pen(g,head[0]+3*S,head[1]-S,head[0]+10*S,head[1]-S,'#69ffde',3.2*S)
 }
 for(const [s,id] of c.feet.entries())if(id>=0){
  const p=positions.get(id)?.xy;if(!p)continue
  const on=series.some(b=>b.side===s&&mod(k-b.from,m.n)<b.len)
  dot(g,...p,11,tint[s]+(on?'66':'22'));dot(g,...p,6,navy);dot(g,...p,4,tint[s])
  const px=p[0]+(s===0?-23:23)
  pen(g,...p,px,p[1]-22,tint[s],1);dot(g,px,p[1]-22,9,tint[s]);ink(g,s?'R':'L',px,p[1]-18,11,navy,'center')
 }
 g.lineCap='butt'
 ink(g,'XYZ   /   Y ↑',17,24,11,'#a8c2da')
 ink(g,(match&&r?.ok?'FIT   '+fmt(r.rate,2):'BASE   1.00')+'×',w-17,24,12,match?tint[0]:tint[1],'right')
 ink(g,'#'+String(m.ci).padStart(2,'0')+'   '+fmt(k*m.dt,3)+' s',17,h-15,12)
 ink(g,T(picking<0?'drag':'aim'),w-17,h-15,11,'#bdd2e9','right','system-ui')
 picks=positions
 if(picking>=0){
  for(const v of positions.values())dot(g,...v.xy,3.4,'#ebf6ff')
  const hot=positions.get(nearest)
  if(hot){
   const [x,y]=hot.xy;dot(g,x,y,10,tint[picking]);dot(g,x,y,4,navy)
   ink(g,'#'+nearest+'   '+m.nodes[nearest].name.slice(0,34),18,51,13,tint[picking])
  }
 }
}
function contactChart(){
 const [g,w,h]=setupCanvas($('bands'))
 if(!m||w<10)return
 const n=m.n,lead=27,unitW=(w-lead-8)/n
 for(let q=0;q<=4;q++){
  const x=lead+q*n*unitW/4
  pen(g,x,5,x,h-21,'#c9d3d9',1)
  ink(g,fmt(q*m.duration/4,2),x,h-5,10,'#5c6e82',q===4?'right':'center')
 }
 for(const [s,id]of c.feet.entries()){
  const y=5+47*s
  ink(g,s?'R':'L',10,y+25,13,navy,'center')
  g.fillStyle='#e9eef3';g.fillRect(lead,y,n*unitW,40)
  if(id<0)continue
  const a=m.pts[id],alt=Array.from({length:n+1},(_,i)=>a[i*3+1]),lo=Math.min(...alt),range=Math.max(.000001,Math.max(...alt)-lo)
  const accepted=new Set()
  for(const b of r?.spans||[])if(b.side===s)for(let j=0;j<b.len;j++)accepted.add((b.from+j)%n)
  c.masks[s].forEach((on,j)=>{
   if(!on)return
   g.fillStyle=accepted.has(j)?tint[s]:'#b7c0c9';g.fillRect(lead+unitW*j,y,unitW+.4,40)
  })
  path(g,alt.map((v,j)=>[lead+j*unitW,y+33-(v-lo)/range*26]),'#223556',1.5)
  for(const b of r?.spans||[])if(b.side===s){
   const x=lead+b.from*unitW
   path(g,[[x,y+11],[x-5,y],[x+5,y]],navy)
  }
 }
 const x=lead+tick*unitW
 pen(g,x,2,x,h-20,navy,2)
 dot(g,x,4,4,navy)
}
function reportImage(){
 const el=document.createElement('canvas');el.width=1480;el.height=914
 const g=el.getContext('2d')
 g.fillStyle='#eef2f6';g.fillRect(0,0,1480,914)
 g.fillStyle='#132640';g.fillRect(0,0,1480,264)
 ink(g,'StrideLatch',53,66,40,ice,'left','system-ui')
 ink(g,'C L I P    #'+String(m.ci).padStart(2,'0')+'    /    '+fmt(m.duration,3)+' s',1420,65,23,tint[0],'right')
 const labels=['NATIVE  m/s','TARGET  m/s','PLAYBACK','TRAVEL  m/cycle','PEAK DRIFT  mm']
 const values=[fmt(r.speed,3),fmt(c.target,3),fmt(r.rate,3)+'×',fmt(r.distance,3),fmt(r.worst*1000,1)]
 for(let j=0;j<labels.length;j++){
  ink(g,labels[j],53+j*285,142,20,'#aac2d8');ink(g,values[j],53+j*285,217,50,j===2?tint[0]:ice)
 }
 ink(g,'PLANT WINDOWS    /    seconds',53,322,21,navy)
 for(let j=0;j<=5;j++)ink(g,fmt(m.duration*j/5,3),105+j*260,481,17,'#546682',j===5?'right':'left')
 for(let j=0;j<2;j++){
  const y=349+j*58;ink(g,j?'R':'L',54,y+30,25,navy)
  g.fillStyle='#d9e0e9';g.fillRect(105,y,1300,43)
  for(const s of r.spans.filter(x=>x.side===j)){
   g.fillStyle=j?'#ff915a':'#1acba4'
   for(let a=0;a<s.len;a++)g.fillRect(105+(s.from+a)%m.n*1300/m.n,y,1300/m.n+.3,43)
   g.fillStyle=navy;g.fillRect(105+s.from*1300/m.n,y,3,43)
  }
 }
 ink(g,'PEAK HORIZONTAL DRIFT FROM PLANT   /   mm',53,568,21,navy)
 const max=Math.max(.001,r.worst,r.before)
 for(const [i,v]of [r.before,r.worst].entries()){
  const y=600+66*i;ink(g,i?'FIT':'1.0×',53,y+30,21,navy)
  g.fillStyle=i?'#1acba4':'#fa844e';g.fillRect(132,y,Math.max(1,1040*v/max),40);ink(g,fmt(v*1000,2),1414,y+30,24,navy,'right')
 }
 ink(g,'L / R   #'+c.feet.join('  #')+'     XZ   '+r.v.map(v=>fmt(v,4)).join(' / ')+' m/s     SCALE   '+fmt(c.scale,3),53,784,22,navy)
 ink(g,(c.custom?'EDITED':'SUGGESTED')+'     '+(r.warnings.join('  /  ')||'Review foot placement before use.'),53,844,20,navy)
 return new Promise((res,rej)=>el.toBlob(async blob=>blob?res(new Uint8Array(await blob.arrayBuffer())):rej(new Error('PNG'))))
}
