'use strict';
const valid=(w,h)=>w<=320&&h<=270&&(w>=270||h>=270);
const pad=i=>String(i).padStart(2,'0');
function inspect(frames){
 const {w,h}=frames[0];let x=w,y=h,r=-1,b=-1,opaque=0,repeats=0,blanks=[];
 for(const [i,f] of frames.entries()){
  let solid=true,seen=false;
  if(i&&!delta(frames[i-1],f))repeats++;
  for(let a=3,j=0;a<f.rgba.length;a+=4,j++){
   if(f.rgba[a]===0){solid=false;continue}
   seen=true;const l=j%w,t=Math.floor(j/w);x=Math.min(x,l);y=Math.min(y,t);r=Math.max(r,l);b=Math.max(b,t)
  }
  if(!seen)blanks.push(i);if(solid)opaque++
 }
 return {box:r<0?{x:0,y:0,w,h}:{x,y,w:r-x+1,h:b-y+1},opaque,repeats,blanks,still:repeats===frames.length-1}
}
// True area sampling in premultiplied alpha. All frames share a single crop and scale.
function fit(f,box,w,h){
 const out={...plane(w,h),n:f.n,d:f.d},src=f.rgba,s=Math.min(w/box.w,h/box.h);
 const dw=Math.min(w,Math.max(1,Math.round(s*box.w))),dh=Math.min(h,Math.max(1,Math.round(s*box.h)));
 const dx=Math.floor((w-dw)/2),dy=Math.floor((h-dh)/2),X=box.w/dw,Y=box.h/dh;
 if(X===1&&Y===1){Pixels.blit(out,{...box,rgba:Pixels.crop(f,box.x,box.y,box.w,box.h)},dx,dy);return out}
 for(let y=0;y<dh;y++){
  const t=y*Y,b=Math.min(box.h,(y+1)*Y);
  for(let x=0;x<dw;x++){
   const l=x*X,r=Math.min(box.w,(x+1)*X);
   let red=0,green=0,blue=0,alpha=0;
   for(let v=Math.floor(t);v<b;v++)for(let u=Math.floor(l);u<r;u++){
    const i=((v+box.y)*f.w+box.x+u)*4;
    const a=src[i+3]*(Math.min(b,v+1)-Math.max(t,v))*(Math.min(r,u+1)-Math.max(l,u));
    alpha+=a;red+=a*src[i];green+=a*src[i+1];blue+=a*src[i+2]
   }
   const p=((y+dy)*w+x+dx)*4,chan=out.rgba;
   chan[p+3]=Math.round(alpha/(X*Y));
   if(chan[p+3]){chan[p]=Math.round(red/alpha);chan[p+1]=Math.round(green/alpha);chan[p+2]=Math.round(blue/alpha)}
  }
 }
 return out
}
// Shared palette across the animation. Separate transparency and solid pixels from antialiasing.
function reduceColors(frames,limit){
 if(!limit)return frames;
 const index=(p,i)=>(p[i]>>3)*8192+(p[i+1]>>3)*256+(p[i+2]>>3)*8+(p[i+3]===255?7:Math.min(p[i+3]>>5,6));
 const sums=new Float64Array(262144*5),ids=[[],[]];
 for(const f of frames){
  const p=f.rgba;
  for(let i=0;i<p.length;i+=4){
   if(!p[i+3])continue;
   const k=index(p,i),j=k*5;
   if(!sums[j]++)ids[+(p[i+3]===255)].push(k);
   for(let c=0;c<4;c++)sums[j+c+1]+=p[i+c]
  }
 }
 const avg=(k,c)=>sums[k*5+1+c]/sums[k*5];
 function bucket(a){
  let weight=0;const lo=[256,256,256,256],hi=[0,0,0,0];
  for(const k of a){weight+=sums[5*k];for(let c=0;c<4;c++){const val=avg(k,c);lo[c]=Math.min(lo[c],val);hi[c]=Math.max(hi[c],val)}}
  const span=hi.map((v,c)=>(v-lo[c])*[1,1.18,.92,1.6][c]),best=Math.max(...span);
  return {a,c:span.indexOf(best),weight,score:best*Math.sqrt(weight)}
 }
 const set=ids.filter(a=>a.length).map(bucket);
 while(set.length<limit-1&&set.length){
  set.sort((a,b)=>b.score-a.score);const {a,c,weight,score}=set[0];if(!score)break;
  a.sort((x,y)=>avg(x,c)-avg(y,c)||x-y);let i=0,s=0;
  while(i<a.length-1&&s<weight/2)s+=sums[a[i++]*5];
  set.splice(0,1,bucket(a.slice(0,i)),bucket(a.slice(i)))
 }
 const table=new Uint8Array(262144*4);
 for(const {a,weight} of set){
  const color=[0,1,2,3].map(c=>Math.round(a.reduce((s,k)=>s+sums[k*5+c+1],0)/weight));
  for(const k of a)table.set(color,k*4)
 }
 return frames.map(f=>{
  const p=f.rgba,q=new Uint8Array(p.length);
  for(let i=0;i<p.length;i+=4)if(p[i+3]){const j=index(p,i)*4;for(let c=0;c<4;c++)q[i+c]=table[j+c]}
  return {...f,rgba:q}
 })
}
function defaultPlan(src,main=false){
 const t=exact(src.frames);
 const seconds=Math.max(1,Math.min(4,Math.round(t.value)));
 const stats=inspect(src.frames),first=stats.blanks.includes(0)?Math.max(0,src.frames.findIndex(f=>Pixels.ink(f.rgba))):0;
 return {seconds,plays:Math.min(src.plays||1,Math.floor(4/seconds)),first,uniform:false,trim:!main&&!valid(src.w,src.h),colors:0}
}
function prepare(src,plan,main){
 const {seconds,plays,first,uniform,trim,colors}=plan;const f=src.frames;
 need(Number.isInteger(seconds)&&Number.isInteger(plays)&&seconds>0&&plays>0&&seconds*plays<=4&&Number.isInteger(first)&&first>=0&&first<f.length,'duration');
 const stats=inspect(f),box=trim?stats.box:{x:0,y:0,w:src.w,h:src.h};
 const target=apportion(f,seconds*1000,uniform);
 let w=src.w,h=src.h;
 if(main)w=h=240;
 else if(trim||!valid(w,h)){
  const scale=Math.min(320/box.w,270/box.h);
  w=Math.max(2,Math.round(box.w*scale/2)*2);h=Math.max(2,Math.round(box.h*scale/2)*2)
 }
 const move=w!==src.w||h!==src.h||box.w!==w||box.h!==h;
 const ordered=f.map((_,i)=>(i+first)%f.length);
 const uncolored=ordered.map(i=>({...move?fit(f[i],box,w,h):f[i],n:target[i],d:1000}));
 const frames=reduceColors(uncolored,colors),view=inspect(frames);
 const errors=[],notes=[...src.flags];
 if(view.opaque)errors.push('opaque');
 if(view.still)errors.push('still');
 if(view.blanks.includes(0))errors.push('blank');
 if(view.blanks.length)notes.push('empty');
 if(view.repeats)notes.push('repeat');
 if(view.box.w<w-12||view.box.h<h-12)notes.push('margin');
 if(move)notes.push('scale');
 if(colors)notes.push('loss');
 return {frames,plays,view,errors,notes,w,h,ordered}
}
async function encodeChecked(result){
 const {frames,plays,w,h}=result,b=await writeAP(frames,plays),out=await readAP(b);
 need(out.w===w&&out.h===h&&out.frames.length===frames.length&&out.plays===plays&&exact(out.frames).whole,'verify');
 for(const [i,f] of out.frames.entries()){
  need(f.n===frames[i].n&&f.d===1000&&!delta(f,frames[i]),'verify',i)
 }
 if(b.length>1000000)result.errors.push('oversize');
 result.bytes=b;return result
}
async function makeEntry(src,plan,main=false){return encodeChecked(prepare(src,plan,main))}
async function prepareTab(src){
 const out=fit(src,{x:0,y:0,w:src.w,h:src.h},96,74),a=await Pixels.encode(out),check=await Pixels.decode(a);
 need(!delta(out,check),'verify');
 return {...out,bytes:a,errors:!Pixels.ink(out.rgba)?['blank']:inspect([out]).opaque?['opaque']:[]}
}
function audit(row,filename){
 const {name,src,plan,result:r}=row;
 return {input:name,output:filename,source:{width:src.w,height:src.h,bytes:src.size,plays:src.plays,cycle_seconds:exact(src.frames),frames:src.frames.map(f=>[f.n,f.d])},settings:plan,outputSize:[r.w,r.h],bytes:r.bytes.length,source_order_1_based:r.ordered.map(i=>i+1),delays_ms:r.frames.map(f=>f.n),blocking:r.errors,warnings:r.notes}
}
function listTiming(name,row){
 const {result,src}=row;
 return result.frames.map((f,i)=>{
  const j=result.ordered[i],a=src.frames[j];
  return [name,i+1,j+1,a.n,a.d,f.n,result.plays].join(',')
 })
}
function deliver(rows,main,tab,proof,sheet){
 need(rows.length>0&&rows.length<=24&&rows.every(r=>r.result)&&main?.result&&tab,'missing');
 const ready=[8,16,24].includes(rows.length)&&!rows.some(r=>r.result.errors.length)&&!main.result.errors.length&&!tab.errors.length;
 need(proof||ready,'blocked');
 const files=new Map(),logs=[],lines=['output,frame,source_frame,source_num,source_den,target_ms,plays'];
 for(const [i,row] of [...rows,main].entries()){
  const name=i===rows.length?'main.png':pad(i+1)+'.png';
  files.set(name,row.result.bytes);logs.push(audit(row,name));lines.push(...listTiming(name,row))
 }
 files.set('tab.png',tab.bytes);
 if(proof){
  files.set('TIMELINE.csv',utf.encode(lines.join('\r\n')+'\r\n'));
  files.set('AUDIT.json',utf.encode(JSON.stringify({product:'PaceParcel 1.0',checks_pass:ready,animation:logs,tab:{input:tab.label,blocking:tab.errors}},null,2)));
  if(sheet)files.set('FIRST-FRAMES.png',sheet)
 }
 const blob=zip(files);need(proof||blob.size<=60000000,'oversize');return blob
}
