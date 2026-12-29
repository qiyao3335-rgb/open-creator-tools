'use strict'
// Map a picture boundary to its actual sample inside a joined run.
// Adjacent shots may share a run; rounding each shot separately would lose phase.
function indexRuns(m,fade){
 const group=[]
 for(const g of runs(m,fade))for(let i=g.first;i<=g.last;i++)group[i]=g
 return group
}
function edgeKind(m,i,group){
 if(i===0)return 'start'
 if(m.blocks[i-1].choice===null||m.blocks[i].choice===null)return 'pending'
 const a=group[i-1],b=group[i]
 if(a.old===null)return b.old===null?'silence':'return'
 if(b.old===null)return 'intoMute'
 return a===b?'continuous':'jump'
}
function isSeam(k){return k==='jump'||k==='return'||k==='intoMute'}
function sampleOf(g,j){
 return g&&g.old!==null&&j>=g.to&&j<g.to+g.count?g.from+j-g.to:null
}
function sampleAt(w,g,j,ch,raw=false){
 const pos=sampleOf(g,j)
 if(pos===null)return 0
 const size=w.bits/8,v=signed(w.data,pos*w.block+size*ch,size)
 if(raw)return v
 const left=j-g.to,right=g.count-1-left
 if(left<g.left)return Math.round(v*(left/Math.max(1,g.left-1)))
 if(right<g.right)return Math.round(v*(right/Math.max(1,g.right-1)))
 return v
}
function difference(w,a,b,j,ch,raw){
 return Math.abs(sampleAt(w,b,j,ch,raw)-sampleAt(w,a,j-1,ch,raw))
}
function peakStep(w,a,b,j){
 let raw=0,wet=0
 for(let c=0;c<w.ch;c++){
  raw=Math.max(raw,difference(w,a,b,j,c,true))
  wet=Math.max(wet,difference(w,a,b,j,c,false))
 }
 return {raw,wet}
}
function markers(m,w,group){
 const list=[]
 for(let i=1;i<m.blocks.length;i++){
  const kind=edgeKind(m,i,group)
  if(isSeam(kind))list.push({i,kind,...peakStep(w,group[i-1],group[i],atB(m,m.blocks[i].r))})
 }
 return list
}
function joinReport(m,fade){
 check(!totals(m).wait,'resolve')
 const group=indexRuns(m,fade)
 const lines=['before_block,after_block,kind,new_in,guide_sample,guide,channel,bits,old_file_sample_before,old_file_sample_after,hard_step_pcm,guide_step_pcm,hard_pct_fs,guide_pct_fs,join_ms,local_override']
 for(let i=1;i<m.blocks.length;i++){
  const a=group[i-1],b=group[i],j=atB(m,m.blocks[i].r),kind=edgeKind(m,i,group)
  for(const [k,w]of m.waves.entries())for(let ch=0;ch<w.ch;ch++){
   const mag=2**(w.bits-1),raw=difference(w,a,b,j,ch,true),wet=difference(w,a,b,j,ch,false)
   const fileAt=(g,p)=>sampleOf(g,p)===null?'':sampleOf(g,p)+w.trim
   lines.push([i,i+1,kind,tc(m.blocks[i].r,m.fps),j,k+1,ch+1,w.bits,fileAt(a,j-1),fileAt(b,j),raw,wet,(100*raw/mag).toFixed(5),(100*wet/mag).toFixed(5),isSeam(kind)?rampAt(m,i,fade):'',m.blocks[i].ramp!=null?1:0].join(','))
  }
 }
 return lines.join('\r\n')+'\r\n'
}
function scopeData(m,w,j,fade){
 const half=Math.round(w.sr*.025),lo=Math.max(0,j-half),hi=Math.min(m.size,j+half)
 const hard=splice(m,w,0,lo,hi,true,true)
 return {lo,hi,half,hard,wet:splice(m,w,fade,lo,hi,true)}
}
function renderScope(w,j,fade){
 const canvas=$('zoom'),width=Math.max(220,canvas.clientWidth),height=74,ctx=canvas.getContext('2d')
 canvas.width=width*2;canvas.height=height*2;ctx.scale(2,2)
 const {lo,hi,half,hard,wet}=scopeData(m,w,j,fade),mag=2**(w.bits-1)
 ctx.fillStyle='#142343';ctx.fillRect(0,0,width,height)
 ctx.fillStyle='#233963';ctx.fillRect(width/2,0,width/2,height)
 for(let ch=0;ch<w.ch;ch++){
  const mid=(ch+.5)*height/w.ch,dy=(height/w.ch-6)/2
  ctx.fillStyle='#5f7492';ctx.fillRect(0,mid,width,1)
  for(const raw of [true,false]){
   ctx.fillStyle=raw?'#ffb375':'#63eed3'
   for(let x=0;x<width;x++){
    const start=j-half+Math.floor(2*half*x/width),stop=j-half+Math.floor(2*half*(x+1)/width)
    let mn=0,mx=0
    for(let k=start;k<stop;k++){
     const s=k<lo||k>=hi?0:signed(raw?hard:wet,(k-lo)*w.block+ch*(w.bits/8),w.bits/8)
     mn=Math.min(s,mn);mx=Math.max(s,mx)
    }
    if(mn||mx)ctx.fillRect(x,mid-dy*mx/mag,1,Math.max(1,(mx-mn)*dy/mag))
   }
  }
 }
 ctx.fillStyle='#fff';ctx.fillRect(Math.floor(width/2),0,1,height)
}
function drawSeam(){
 if(!m)return
 const hidden=pending&&m.blocks[ix].choice!==null
 $('detail').hidden=hidden;$('emptyNote').hidden=!hidden
 if(hidden){write('focus',t('none'));write('span','');return}
 const fade=+$('fade').value,group=indexRuns(m,fade),w=m.waves[stem],kind=edgeKind(m,ix,group),list=markers(m,w,group)
 const b=m.blocks[ix],prev=group[ix-1],here=group[ix],j=atB(m,b.r)
 const allowed=ix>0&&kind!=='pending'
 const peak=list.reduce((best,p)=>!best||p.raw>best.raw?p:best,null)
 const next=list.find(v=>v.i>ix)||list[0]
 const move=p=>{if(p){pending=false;pick(p.i)}}
 $('peak').disabled=!peak||ix===peak.i;$('forward').disabled=!next||ix===next.i
 $('peak').onclick=()=>move(peak);$('forward').onclick=()=>move(next)
 $('localRamp').disabled=!allowed||!isSeam(kind)
 $('localRamp').value=b.ramp==null?'auto':String(b.ramp)
 $('localRamp').classList.toggle('special',b.ramp!=null)
 $('dry').disabled=!allowed||!rampAt(m,ix,fade)||!isSeam(kind)
 write('seamTitle',t('boundary')+'  ·  '+t('edge_'+kind))
 write('forward',t('forward')+(next&&next.i!==ix?' → #'+pad(next.i+1):''))
 $('zoom').hidden=$('zoomKey').hidden=!allowed
 if(allowed){
  const peak=peakStep(w,prev,here,j),pct=v=>(100*v/2**(w.bits-1)).toFixed(2)+'%'
  write('jump',pct(peak.raw)+'  →  '+pct(peak.wet))
  renderScope(w,j,fade)
 }else write('jump','')
}
function timingView(){
 const show=!m.sample&&(m.hasRef||m.clock!=='check'||isDF(m.fps))
 $('timing').hidden=!show
 const area=$('timingData');area.replaceChildren()
 if(show){
  const table=el('table'),head=el('tr')
  for(const key of ['stemNo','reference','leadTrim','leftTail'])head.append(el('th','',t(key)))
  table.append(head)
  for(const [i,w]of m.waves.entries()){
   const row=el('tr')
   for(const field of [pad(i+1),w.ref??'—',w.trim,w.n-m.need])row.append(el('td','',field))
   table.append(row)
  }
  area.append(table,el('small','',t('sampleUnits')))
  write('timingTitle',t('sync_'+m.clock)+'  ·  '+t('guideClock')+'  '+(m.canStamp?m.baseB:'—'))
  $('timing').classList.toggle('manual',m.clock==='manual')
 }
 $('stamp').disabled=!m.canStamp
 if(!m.canStamp)$('stamp').checked=false
 $('stampLabel').title=t(m.canStamp?'stampTip':'midnight')
 write('stampMeta',!m.canStamp?t('midnight'):$('stamp').checked?t('stampTip')+' '+m.baseB:'')
 $('stampMeta').hidden=m.canStamp&&!$('stamp').checked
}
