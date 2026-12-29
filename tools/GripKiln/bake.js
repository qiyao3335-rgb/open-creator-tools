'use strict'
const utf=new TextEncoder()
const Bake=(()=>{
 const {need}=Pixels,MAX=33554432
 const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
 const canvas=(w,h)=>({w,h,rgba:new Uint8Array(w*h*4)})
 const norm=n=>((n%360+540)%360)-180
 function ext(image){
  let l=image.w,r=-1,t=image.h,b=-1,n=0
  const {rgba,w}=image
  for(let k=3;k<rgba.length;k+=4)if(rgba[k]){
   const i=(k-3)/4,x=i%w,y=Math.floor(i/w)
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);n++
  }
  need(n,'empty')
  return {l,r,t,b,n}
 }
 async function hash(image){
  const k=await crypto.subtle.digest('SHA-256',image.rgba)
  return image.w+'x'+image.h+'-'+Array.from(new Uint8Array(k),v=>v.toString(16).padStart(2,'0')).join('')
 }
 function pose(w,h){
  return {x:Math.floor(w/2),y:Math.floor(h/2),angle:0,z:'front',ms:125,ready:false,mask:[]}
 }
 async function create(body,cols,rows,count,gear){
  need(int(cols,1,96)&&int(rows,1,96)&&int(count,1,Math.min(cols*rows,96))&&body.w%cols===0&&body.h%rows===0,'grid')
  const w=body.w/cols,h=body.h/rows
  need(int(w,1,128)&&int(h,1,128),'tileSize')
  need(Array.isArray(gear)&&int(gear.length,1,8),'items')
  const tiles=[]
  for(let f=0;f<count;f++)tiles.push({w,h,rgba:Pixels.crop(body,(f%cols)*w,Math.floor(f/cols)*h,w,h)})
  need(tiles.some(z=>Pixels.ink(z.rgba)),'empty')
  const items=[]
  for(const im of gear){
   need(int(im.w,1,128)&&int(im.h,1,128),'propSize')
   const box=ext(im)
   items.push({im,box,key:await hash(im),px:Math.floor((box.l+box.r)/2),py:Math.round(box.b-(box.b-box.t)*.23),trim:0})
  }
  return {w,h,cols,rows,bodyKey:await hash(body),tiles,items,mirror:false,loop:true,motions:Motions.clean(),poses:tiles.map(()=>pose(w,h))}
 }
 function recipe(m){
  const motions=Motions.validate(m.tiles.length,m.motions)
  const enhanced=motions.folder||motions.actions.length
  return {format:enhanced?'GripKiln-2':'GripKiln-1',...(enhanced?{motions}:{}),body:m.bodyKey,cols:m.cols,rows:m.rows,mirror:m.mirror,loop:m.loop,poses:m.poses.map(p=>({...p,mask:[...p.mask]})),gear:m.items.map(({key,px,py,trim})=>({key,px,py,trim}))}
 }
 // Validate before applying. Never carry pixel coordinates across different body images.
 function restore(m,data,allowReplacement=false){
  need(data&&['GripKiln-1','GripKiln-2'].includes(data.format)&&data.body===m.bodyKey&&data.cols===m.cols&&data.rows===m.rows,'bodyMismatch')
  need(Array.isArray(data.poses)&&data.poses.length===m.tiles.length&&Array.isArray(data.gear)&&int(data.gear.length,1,8)&&typeof data.mirror==='boolean'&&typeof data.loop==='boolean','recipe')
  const motions=data.format==='GripKiln-2'?Motions.validate(m.tiles.length,data.motions):Motions.clean()
  const poses=data.poses.map(p=>{
   need(p&&int(p.x,0,m.w-1)&&int(p.y,0,m.h-1)&&int(p.angle,-180,179)&&['front','back','off'].includes(p.z)&&int(p.ms,10,5000)&&typeof p.ready==='boolean','recipe')
   need(Array.isArray(p.mask)&&p.mask.length<=m.w*m.h&&p.mask.every((n,i)=>int(n,0,m.w*m.h-1)&&(!i||n>p.mask[i-1])),'recipe')
   return {x:p.x,y:p.y,angle:p.angle,z:p.z,ms:p.ms,ready:p.ready,mask:[...p.mask]}
  })
  if(!allowReplacement)need(data.gear.length===m.items.length,'gearMismatch')
  // Match decoded image identity before reserving any slot for a replacement.
  // Equal images consume occurrences in order so duplicate art can have distinct offsets.
  const free=m.items.slice(),slots=[],budget=m.items.length
  for(const g of data.gear){
   need(g&&typeof g.key==='string','gearMismatch')
   const i=free.findIndex(x=>x.key===g.key)
   if(i<0){need(allowReplacement,'gearMismatch');slots.push(null);continue}
   const [item]=free.splice(i,1)
   need(int(g.px,0,item.im.w-1)&&int(g.py,0,item.im.h-1)&&int(g.trim,-180,179),'recipe')
   slots.push({...item,px:g.px,py:g.py,trim:g.trim})
  }
  for(let i=0;i<slots.length&&free.length;i++)if(!slots[i])slots[i]=free.shift()
  const items=slots.filter(Boolean).concat(free)
  need(items.length===budget,'gearMismatch')
  m.motions=motions;m.poses=poses;m.items=items;m.mirror=data.mirror;m.loop=data.loop
 }
 // Clockwise in screen coordinates. Centers are integer pixels. Fixed point
 // coefficients and half-open ties make reflected and unreflected exports stable.
 const unit=1000000
 function matrix(p,item){
  const angle=norm(p.angle+item.trim),a=Math.PI*angle/180
  const c=Math.round(Math.cos(a)*unit),s=Math.round(Math.sin(a)*unit)
  const {l,r,t,b}=item.box
  const u=[],v=[],d=c*c+s*s
  for(const x of [l-.5-item.px,r+.5-item.px])for(const y of [t-.5-item.py,b+.5-item.py]){
   u.push(p.x+unit*(c*x-s*y)/d);v.push(p.y+unit*(s*x+c*y)/d)
  }
  return {angle,c,s,left:Math.ceil(Math.min(...u)-1e-7),right:Math.floor(Math.max(...u)+1e-7),top:Math.ceil(Math.min(...v)-1e-7),bottom:Math.floor(Math.max(...v)+1e-7)}
 }
 function bounds(m,includeUnplaced=false){
  let pad=0,top=0,bottom=0
  for(const p of m.poses){
   if(p.z==='off'||(!includeUnplaced&&!p.ready))continue
   for(const item of m.items){
    const a=matrix(p,item)
    pad=Math.max(pad,-a.left,a.right+1-m.w)
    top=Math.max(top,-a.top);bottom=Math.max(bottom,a.bottom+1-m.h)
   }
  }
  return {w:m.w+2*pad,h:m.h+top+bottom,pad,top,bottom}
 }
 function plan(m){
  const g=bounds(m),n=m.tiles.length
  // Keep previous layouts when possible. Only repack if empty trailing cells break the limit.
  const maxCols=Math.min(n,Math.floor(4096/g.w)),minCols=Math.ceil(n/Math.floor(4096/g.h))
  const variants=(m.items.length+1)*(m.mirror?2:1)
  need(maxCols>=minCols&&g.w*g.h*n*variants<=MAX,'budget')
  const preferred=Math.min(maxCols,Math.max(minCols,m.cols))
  let result=null
  for(let cols=minCols;cols<=maxCols;cols++){
   const rows=Math.ceil(n/cols),ww=g.w*cols,hh=g.h*rows
   if(ww>4096||hh>4096||ww*hh*variants>MAX)continue
   const solution={...g,cols,rows,ww,hh}
   if(cols===preferred)return solution
   if(!result||cols*rows<result.cols*result.rows||
    (cols*rows===result.cols*result.rows&&Math.abs(cols-preferred)<Math.abs(result.cols-preferred)))result=solution
  }
  need(result,'budget')
  return result
 }
 // Non-premultiplied RGBA source-over in encoded channel space.
 function over(dst,j,src,i){
  const sa=src[i+3]
  if(!sa)return
  const da=dst[j+3],den=sa*255+da*(255-sa)
  for(let k=0;k<3;k++)dst[j+k]=Math.round((src[i+k]*sa*255+dst[j+k]*da*(255-sa))/den)
  dst[j+3]=Math.round(den/255)
 }
 function frame(m,f,index,g=bounds(m,true)){
  const p=m.poses[f],item=m.items[index],body=m.tiles[f],o=canvas(g.w,g.h)
  const stats={area:0,covered:0,unread:0,shown:0}
  const bodyAt=(x,y)=>((y+g.top)*o.w+g.pad+x)*4
  function drawBody(){
   for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)over(o.rgba,bodyAt(x,y),body.rgba,(y*m.w+x)*4)
  }
  if(p.z!=='back')drawBody()
  if(item&&p.z!=='off'){
   const {c,s,left,right,top,bottom}=matrix(p,item)
   need(left+g.pad>=0&&top+g.top>=0&&right+g.pad<g.w&&bottom+g.top<g.h,'clipping')
   const read=new Uint8Array(item.im.w*item.im.h),mask=new Set(p.mask)
   let sampled=0
   for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    const dx=x-p.x,dy=y-p.y
    const ix=item.px+Math.floor((dx*c+dy*s+unit/2)/unit)
    const iy=item.py+Math.floor((-dx*s+dy*c+unit/2)/unit)
    if(ix<0||ix>=item.im.w||iy<0||iy>=item.im.h)continue
    const source=iy*item.im.w+ix,k=source*4
    if(!item.im.rgba[k+3])continue
    stats.area++
    if(!read[source]){sampled++;read[source]=1}
    const inside=x>=0&&x<m.w&&y>=0&&y<m.h
    const j=y*m.w+x
    const behind=inside&&(p.z==='back'||mask.has(j))
    if(behind&&body.rgba[j*4+3]===255)stats.covered++
    if(behind&&p.z==='front'){
     // The mask changes layer order, including at a partially transparent edge.
     const at=bodyAt(x,y)
     o.rgba.fill(0,at,at+4)
     over(o.rgba,at,item.im.rgba,k);over(o.rgba,at,body.rgba,j*4)
    }else over(o.rgba,bodyAt(x,y),item.im.rgba,k)
   }
   stats.unread=item.box.n-sampled;stats.shown=stats.area-stats.covered
  }
  if(p.z==='back')drawBody()
  return {...o,stats}
 }
 function reflect(im){
  const a=canvas(im.w,im.h)
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const i=(y*im.w+x)*4,d=(y*im.w+im.w-1-x)*4
   for(let k=0;k<4;k++)a.rgba[d+k]=im.rgba[i+k]
  }
  return {...a,stats:im.stats}
 }
 function sheet(m,index,rev=false,g=plan(m)){
  need(m.poses.every(p=>p.ready||p.z==='off'),'unplaced')
  const dest=canvas(g.ww,g.hh),frames=[]
  m.poses.forEach((p,i)=>{
   const im=frame(m,i,index,g),x=i%g.cols*g.w,y=Math.floor(i/g.cols)*g.h
   Pixels.blit(dest,rev?reflect(im):im,x,y)
   const has=index>=0&&p.z!=='off'
   frames.push({frame:i,x,y,ms:p.ms,grip_x:has?(rev?g.w-1-p.x-g.pad:p.x+g.pad):null,grip_y:has?p.y+g.top:null,angle:has?norm((rev?-1:1)*(p.angle+m.items[index].trim)):null,layer:has?p.z:'off',...im.stats})
  })
  return {image:dest,frames}
 }
 // Compare nearby poses on all props. Never mutate an artist's angle on inspection.
 function tune(m,index){
  const p=m.poses[index]
  if(!p.ready||p.z==='off')return null
  function at(d){
   const q={...p,angle:norm(p.angle+d)},tmp={...m,poses:[q],tiles:[m.tiles[index]]}
   const g=bounds(tmp),rows=m.items.map((_,j)=>frame(tmp,0,j,g).stats)
   return {angle:q.angle,rows,total:rows.reduce((n,v)=>n+v.unread,0)}
  }
  const before=at(0)
  let best=before
  for(const d of [-1,1,-2,2,-3,3]){
   if(!best.total)break
   const test=at(d)
   if(test.total>=best.total)continue
   if(test.rows.every((q,i)=>q.unread<=before.rows[i].unread&&(!before.rows[i].shown||q.shown)))best=test
  }
  return best===before?null:{before,after:best}
 }
 return {tune,create,canvas,pose,norm,bounds,plan,frame,sheet,reflect,recipe,restore,ext,matrix}
})()
