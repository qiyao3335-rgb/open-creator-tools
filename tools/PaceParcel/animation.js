'use strict';
const utf=new TextEncoder();
const {need,fail,concat,PNG,num,chunk}=Pixels;
const plane=(w,h)=>({w,h,rgba:new Uint8Array(w*h*4)});
const bytes=(...v)=>Uint8Array.of(...v),empty=()=>chunk('IEND',bytes());
const words=p=>new Uint32Array(p.rgba.buffer,p.rgba.byteOffset,p.w*p.h);
function delta(a,b){
 if(!a)return {x:0,y:0,w:b.w,h:b.h};
 const p=words(a),q=words(b),w=b.w;
 let l=w,r=-1,t=b.h,u=-1;
 for(let i=0;i<q.length;i++)if(p[i]!==q[i]){
  const x=i%w,y=Math.floor(i/w);
  if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;u=y;
 }
 return r<0?null:{x:l,y:t,w:r-l+1,h:u-t+1}
}
function draw(dst,src,x,y,over){
 if(!over)Pixels.blit(dst,src,x,y);
 const s=src.rgba,d=dst.rgba;
 for(let j=0;j<src.h;j++)for(let i=0;i<src.w;i++){
  const a=(i+j*src.w)*4,b=(x+i+(y+j)*dst.w)*4;
  if(!over){if(!s[a+3])d.fill(0,b,b+4);continue}
  if(!s[a+3])continue;
  const f=s[a+3]*255,g=d[b+3]*(255-s[a+3]),v=f+g;
  for(let c=0;c<3;c++)d[b+c]=Math.round((s[a+c]*f+d[b+c]*g)/v);
  d[b+3]=Math.round(v/255)
 }
}
async function readAP(b,budget=42000000){
 need(b instanceof Uint8Array&&b.length>=45&&PNG.every((x,i)=>x===b[i]),'pngSig');
 need(b.length<=16000000,'fileLimit');
 const data=new DataView(b.buffer,b.byteOffset,b.byteLength),u=i=>data.getUint32(i),s=i=>data.getUint16(i);
 let w,h,depth,count,plays,seq=0,last='',frame,ended=false,idat=false,chunks=0;
 const aux=[],raw=[],poster=[],flags=new Set();
 for(let i=8;i+12<=b.length;){
  const n=u(i),p=i+8,q=p+n,k=String.fromCharCode(...b.subarray(i+4,p));
  need(++chunks<=16384&&q+4<=b.length&&/^[a-zA-Z]{2}[A-Z][a-zA-Z]$/.test(k),'pngData');
  need(crc32(b,i+4,q)===u(q),'pngCRC',k);
  need(w||k==='IHDR','pngSig');
  if(k==='IHDR'){
   need(!w&&n===13,'pngSig');w=u(p);h=u(p+4);depth=b.slice(p+8,q);
   need(w>0&&h>0&&w<=2048&&h<=2048,'pngSize',w+'×'+h)
  }else if(k==='acTL'){
   need(n===8&&count===undefined&&!idat,'control');count=u(p);plays=u(p+4);
   need(count>=5&&count<=20,'count',count);need(count*w*h<=budget,'budget')
  }else if(k==='fcTL'){
   need(count&&n===26&&u(p)===seq++&&(!frame||frame.data.length)&&raw.length<count,'control');
   frame={w:u(p+4),h:u(p+8),x:u(p+12),y:u(p+16),n:s(p+20),d:s(p+22)||100,dispose:b[p+24],blend:b[p+25],data:[]};
   const f=frame;need(f.w&&f.h&&f.w+f.x<=w&&f.h+f.y<=h&&f.dispose<=2&&f.blend<=1,'rect');
   need(raw.length||poster.length||f.w===w&&f.h===h,'first');
   if(!f.n)flags.add('zero');raw.push(f)
  }else if(k==='IDAT'){
   need(count,'static');need(raw.length<=1&&(!idat||last==='IDAT'),'control');
   idat=true;(frame?frame.data:poster).push(b.subarray(p,q))
  }else if(k==='fdAT'){
   need(idat&&frame&&(raw.length>1||poster.length)&&n>=4&&u(p)===seq++,'control');
   frame.data.push(b.subarray(p+4,q))
  }else if(k==='PLTE'||k==='tRNS'){
   need(!idat,'pngType');aux.push(b.subarray(i,q+4))
  }else if(k==='IEND'){
   need(n===0&&q+4===b.length&&idat&&count===raw.length&&frame.data.length,'control');ended=true;break
  }else{
   need(k[0]===k[0].toLowerCase(),'pngType',k);
   if(['gAMA','iCCP','cHRM','cICP'].includes(k))flags.add('color')
  }
  last=k;i=q+4
 }
 need(ended,'control');
 if(poster.length){
  await Pixels.decode(concat([PNG,chunk('IHDR',concat([num(w),num(h),depth])),...aux,chunk('IDAT',concat(poster)),empty()]));
  flags.add('poster')
 }
 let canvas=plane(w,h);
 const frames=[];
 for(const f of raw){
  const parts=[PNG,chunk('IHDR',concat([num(f.w),num(f.h),depth])),...aux,chunk('IDAT',concat(f.data)),empty()];
  const src=await Pixels.decode(concat(parts));
  const shown={w,h,rgba:canvas.rgba.slice()};
  draw(shown,src,f.x,f.y,f.blend);
  frames.push({...shown,n:f.n,d:f.d});
  if(f.dispose===0)canvas=shown;
  if(f.dispose===1){canvas={w,h,rgba:shown.rgba.slice()};Pixels.blit(canvas,plane(f.w,f.h),f.x,f.y)}
 }
 return {frames,plays,w,h,flags:[...flags],size:b.length}
}
function exact(frames){
 const gcd=(a,b)=>b?gcd(b,a%b):a;
 let n=0n,d=1n;
 for(const f of frames){const a=BigInt(f.n),b=BigInt(f.d);n=n*b+a*d;d*=b;const h=gcd(n,d);n/=h;d/=h}
 return {num:String(n),den:String(d),value:Number(n)/Number(d),whole:d===1n&&n>=1n&&n<=4n}
}
// Apportion the duration with a lower bound. Recompute free weights after fixing short holds.
function apportion(frames,total,uniform=false){
 const w=frames.map(f=>uniform?1:f.n/f.d||.01),out=w.map(()=>0);
 let left=total,ids=w.map((_,i)=>i);
 need(left>=10*ids.length&&Number.isInteger(total),'duration');
 while(ids.length){
  const sum=ids.reduce((s,i)=>s+w[i],0);
  const quota=i=>left*w[i]/sum;
  const tiny=ids.filter(i=>quota(i)<10);
  if(tiny.length){for(const i of tiny){out[i]=10;left-=10}ids=ids.filter(i=>!out[i]);continue}
  // Round cue boundaries instead of individual delays to avoid front-loading leftover milliseconds.
  let at=0,last=0;
  for(const i of ids){at+=quota(i);const boundary=Math.round(at);out[i]=boundary-last;last=boundary}
  break
 }
 need(out.every(n=>n>=10)&&out.reduce((a,b)=>a+b,0)===total,'duration');
 return out
}
function palette(frames){
 const map=new Map(),rgb=[],alpha=[];
 for(const f of frames){
  const p=words(f);
  for(let i=0;i<p.length;i++)if(!map.has(p[i])){
   if(map.size===256)return null;
   const q=i*4,a=f.rgba;map.set(p[i],map.size);rgb.push(a[q],a[q+1],a[q+2]);alpha.push(a[q+3])
  }
 }
 while(alpha.length&&alpha.at(-1)===255)alpha.pop();
 return {map,parts:[chunk('PLTE',bytes(...rgb)),...(alpha.length?[chunk('tRNS',bytes(...alpha))]:[])]}
}
async function patch(f,{x,y,w,h},pal,raw){
 const ch=pal?1:4,stride=w*ch+1,m=new Uint8Array(stride*h),a=words(f);
 for(let j=0;j<h;j++){
  const p=(y+j)*f.w+x,t=j*stride+1;
  if(pal){for(let i=0;i<w;i++)m[t+i]=pal.map.get(a[p+i])}
  else m.set(f.rgba.subarray(p*4,(p+w)*4),t)
 }
 const original=Pixels.compress(m,false);
 if(raw||w*h<90)return original;
 const sub=m.slice();
 for(let j=0;j<h;j++){
  const t=j*stride;sub[t]=1;
  for(let i=t+1+ch;i<t+stride;i++)sub[i]-=m[i-ch]
 }
 const [p,q]=await Promise.all([original,Pixels.compress(sub,false)]);
 return q.length<p.length?q:p
}
// Two possible incoming states: the previous frame, or the frame before it after a single PREVIOUS.
// Minimize compressed payload for this state graph, without throwing away duplicate holds.
async function writeAP(frames,plays,raw=false){
 const {w,h}=frames[0],pal=raw?null:palette(frames);
 const list=[PNG,chunk('IHDR',concat([num(w),num(h),bytes(8,pal?3:6,0,0,0)])),chunk('sRGB',bytes(0)),chunk('pHYs',concat([num(2835),num(2835),bytes(1)])),...(pal?.parts||[]),chunk('acTL',concat([num(frames.length),num(plays)]))];
 let states=[{cost:0,ops:[],base:null}];
 for(const [i,f] of frames.entries()){
  need(f.w===w&&f.h===h&&f.n>=0&&f.n<=65535&&f.d<=65535,'rect');
  const next=[],cache=new Map();
  for(const [idx,state] of states.entries()){
   const box=delta(raw?null:state.base,f)||{x:0,y:0,w:1,h:1};
   const key=JSON.stringify(box);
   if(!cache.has(key))cache.set(key,await patch(f,box,pal,raw));
   const buf=cache.get(key),cost=state.cost+buf.length;
   function option(k,base,d){if(!next[k]||next[k].cost>cost)next[k]={cost,base,ops:[...state.ops,{...box,buf,dispose:d}]}}
   option(0,f,0);
   if(!raw&&i>0&&idx===0&&i+1<frames.length)option(1,state.base,2)
  }
  states=next
 }
 let seq=0;
 for(const [i,b] of states[0].ops.entries()){
  const {n,d}=frames[i];
  list.push(chunk('fcTL',concat([num(seq++),num(b.w),num(b.h),num(b.x),num(b.y),bytes(n>>8,n,d>>8,d,b.dispose,0)])));
  list.push(i?chunk('fdAT',concat([num(seq++),b.buf])):chunk('IDAT',b.buf))
 }
 return concat([...list,empty()])
}
