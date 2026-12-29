'use strict';
const Quay=(()=>{
const {need,fail}=Pixels,limit=64;
const triplet=c=>[c>>>16,(c>>>8)&255,c&255],hex=c=>'#'+c.toString(16).padStart(6,'0'),color=(a,k)=>a[k]*65536+a[k+1]*256+a[k+2];
const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,30}$/.test(s);
const img=(w,h)=>({w,h,rgba:new Uint8Array(w*h*4)});
function shape(w,h){
 need(Number.isInteger(w)&&Number.isInteger(h)&&w>=1&&h>=1&&w<=4096&&h<=4096&&w*h<=8388608,'size');
}
function blank(scene,prefix='room'){
 shape(scene.w,scene.h);need(scene.rgba.length===scene.w*scene.h*4,'size');need(valid(prefix),'key');
 return {scene,prefix,regions:[],ids:new Uint8Array(scene.w*scene.h),discarded:0,soft:0}
}
function clone(p){return {...p,ids:p.ids.slice(),regions:p.regions.map(r=>({...r}))}}
function insert(p,key,rgb){
 need(valid(key)&&!p.regions.some(r=>r.key===key),'key',key);
 need(p.regions.length<limit,'count');
 need(Number.isInteger(rgb)&&rgb>=0&&rgb<=0xffffff&&!p.regions.some(r=>r.rgb===rgb),'color');
 return p.regions.push({key,rgb})
}
function parse(scene,mask,{prefix='room',threshold=128,ignore=null,meta=null}={}){
 const p=blank(scene,prefix),a=mask.rgba;
 need(scene.w===mask.w&&scene.h===mask.h&&a.length===p.ids.length*4,'size');
 need(Number.isInteger(threshold)&&threshold>=1&&threshold<=255,'alpha');
 const ids=new Map();
 if(meta){
  need(meta.format==='MaskQuay-1'&&meta.width===scene.w&&meta.height===scene.h&&Array.isArray(meta.zones)&&valid(meta.scene),'manifest');
  p.prefix=meta.scene;
  for(const r of meta.zones){
   need(r&&typeof r.color==='string'&&/^#[0-9A-Fa-f]{6}$/.test(r.color),'manifest');
   const c=parseInt(r.color.slice(1),16);ids.set(c,insert(p,r.id,c))
  }
 }
 for(let i=0;i<p.ids.length;i++){
  const k=i*4,alpha=a[k+3];
  if(!alpha)continue;
  if(alpha!==255)p.soft++;
  const c=color(a,k);
  if(alpha<threshold||ignore===c){p.discarded++;continue}
  if(!ids.has(c)){
   need(!meta,'manifest',hex(c));
   ids.set(c,insert(p,'spot_'+String(ids.size+1).padStart(2,'0'),c))
  }
  p.ids[i]=ids.get(c)
 }
 need(p.regions.length,'empty');if(meta){
  const now=analyze(p,true);
  need(meta.covered===now.covered&&meta.cropped===now.cropped&&now.zones.every((r,i)=>
   ['x','y','width','height','area','islands','tiny'].every(k=>r[k]===meta.zones[i][k])),'mismatch')
 }
 return p
}
function join(p,from,to=0){
 need(from>0&&from<=p.regions.length&&to>=0&&to<=p.regions.length&&from!==to,'index');
 for(let i=0;i<p.ids.length;i++){
  const t=p.ids[i]===from?to:p.ids[i];p.ids[i]=t>from?t-1:t
 }
 p.regions.splice(from-1,1);return to>from?to-1:to
}
function zone(p,x,y){const {w,h}=p.scene;return x>=0&&y>=0&&x<w&&y<h?p.ids[Math.floor(y)*w+Math.floor(x)]:0}
function flood(p,x,y,to){
 const {ids,scene:{w,h}}=p;
 need(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<w&&y>=0&&y<h&&Number.isInteger(to)&&to>=0&&to<=p.regions.length,'index');
 const from=ids[y*w+x];if(from===to)return 0;
 const work=new Int32Array(ids.length);let i=0,n=0;
 function add(v){if(ids[v]===from){ids[v]=to;work[n++]=v}}
 add(y*w+x);
 while(i<n){
  const k=work[i++];if(k%w)add(k-1);if(k%w!==w-1)add(k+1);
  if(k>=w)add(k-w);if(k+w<ids.length)add(k+w)
 }
 return n
}
function stroke(p,x0,y0,x1,y1,r,id,lock=true){
 need([x0,y0,x1,y1,r,id].every(Number.isInteger)&&r>=0&&r<=80&&id>=0&&id<=p.regions.length,'index');
 const {ids,scene:{w,h}}=p;let changed=0;
 need([x0,x1].every(x=>x>=0&&x<w)&&[y0,y1].every(y=>y>=0&&y<h),'index');
 const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
 for(let i=0;i<=steps;i++){
  const x=Math.round(x0+(x1-x0)*i/steps),y=Math.round(y0+(y1-y0)*i/steps);
  for(let j=Math.max(y-r,0);j<=Math.min(y+r,h-1);j++){
   const span=Math.floor(Math.sqrt(r*r-(j-y)*(j-y)));
   for(let k=j*w+Math.max(x-span,0),end=j*w+Math.min(x+span,w-1);k<=end;k++){
    if(ids[k]===id||(id&&lock&&ids[k]))continue;ids[k]=id;changed++
   }
  }
 }
 return changed
}
// Fill a closed shape at pixel centers. Top and left edges are inclusive.
function polygon(p,points,id,lock=true){
 const {ids,scene:{w,h}}=p;let changed=0;
 need(points.length>=3&&points.length<=512&&Number.isInteger(id)&&id>0&&id<=p.regions.length,'index');
 for(const [x,y] of points)need(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<w&&y>=0&&y<h,'index');
 const ys=points.map(pt=>pt[1]),top=Math.min(...ys),bottom=Math.max(...ys);
 for(let y=top;y<bottom;y++){
  const hits=[];
  for(let i=0;i<points.length;i++){
   const [x1,y1]=points[i],[x2,y2]=points[(i+1)%points.length];
   if((y1>y)===(y2>y))continue;
   hits.push(x1+(x2-x1)*(y+.5-y1)/(y2-y1))
  }
  hits.sort((a,b)=>a-b);
  for(let i=1;i<hits.length;i+=2){
   const end=Math.ceil(hits[i]-.5);
   for(let x=Math.ceil(hits[i-1]-.5);x<end;x++){
    const k=y*w+x;if(ids[k]===id||lock&&ids[k])continue;
    ids[k]=id;changed++
   }
  }
 }
 return changed
}
function analyze(p,strict=false,marks=null){
 const {scene:{w,h},ids,regions}=p;
 const stats=regions.map(({key,rgb})=>({id:key,color:hex(rgb),x:w,y:h,x2:-1,y2:-1,area:0,islands:0,tiny:0}));
 const seen=ids.slice(),q=new Int32Array(ids.length);let total=0,footprint=0;
 for(let start=0;start<ids.length;start++){
  const id=seen[start];if(!id)continue;
  const r=stats[id-1];need(r,'index');let i=0,n=0;
  function visit(k){if(seen[k]===id){seen[k]=0;q[n++]=k}}
  visit(start);
  while(i<n){
   const k=q[i++],x=k%w,y=Math.floor(k/w);
   r.x=Math.min(r.x,x);r.x2=Math.max(r.x2,x);r.y=Math.min(r.y,y);r.y2=Math.max(r.y2,y);
   if(x)visit(k-1);if(x<w-1)visit(k+1);if(y)visit(k-w);if(y<h-1)visit(k+w)
  }
  r.area+=n;total+=n;r.islands++;if(n<5)r.tiny++;
  if(marks){
   const a=(marks[id-1]??={small:[],other:[]}),slot=n<5?a.small:a.other;
   if(slot.length<128)slot.push({x:start%w,y:Math.floor(start/w),area:n})
  }
 }
 for(const r of stats){
  if(!r.area){r.x=r.y=0;if(strict)fail('unpainted',r.id)}
  r.width=r.x2-r.x+1;r.height=r.y2-r.y+1;delete r.x2;delete r.y2;
  footprint+=r.width*r.height
 }
 if(strict){
  need(total,'empty');need(footprint<=25165824,'extent');
  need(valid(p.prefix)&&regions.every(r=>valid(r.key))&&new Set(regions.map(r=>r.key)).size===regions.length,'key')
 }
 return {format:'MaskQuay-1',scene:p.prefix,width:w,height:h,covered:total,cropped:footprint,zones:stats}
}
function map(p){
 const a=img(p.scene.w,p.scene.h),pal=[0,...p.regions.map(r=>r.rgb)];
 for(let i=0;i<p.ids.length;i++){
  if(!p.ids[i])continue;
  const c=pal[p.ids[i]],k=4*i;a.rgba[k]=c>>>16;a.rgba[k+1]=c>>>8;a.rgba[k+2]=c;a.rgba[k+3]=255
 }
 return a
}
function cut(p,id,r){
 const a=img(r.width,r.height),b=img(r.width,r.height),{w}=p.scene;
 const [red,green,blue]=triplet(p.regions[id-1].rgb);
 for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
  const t=(r.y+y)*w+r.x+x;if(p.ids[t]!==id)continue;
  const edge=!x||!y||x===r.width-1||y===r.height-1||p.ids[t-1]!==id||p.ids[t+1]!==id||p.ids[t-w]!==id||p.ids[t+w]!==id;
  const k=(y*r.width+x)*4;a.rgba.fill(255,k,k+4);
  b.rgba[k]=edge?255:red;b.rgba[k+1]=edge?255:green;b.rgba[k+2]=edge?255:blue;b.rgba[k+3]=edge?243:80
 }
 return {mask:a,hover:b,idle:img(r.width,r.height)}
}
return {blank,parse,clone,insert,zone,analyze,join,flood,stroke,polygon,map,cut,hex,valid,img}
})();

