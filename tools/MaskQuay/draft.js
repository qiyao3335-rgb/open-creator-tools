'use strict';
const Draft=(()=>{
 const {need,concat}=Pixels;
 const maxSize=44*1024*1024,magic=utf.encode('MQWORK01'),modes=['test','select','paint','erase','poly','fill'];
 const int=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
 const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 function controls(a,p){
  const ok=Array.isArray(a.points)&&a.points.length<=512&&a.points.every(v=>Array.isArray(v)&&v.length===2&&int(v[0],p.scene.w-1)&&int(v[1],p.scene.h-1));
  need(ok&&modes.includes(a.mode)&&int(a.selected,p.regions.length)&&(!p.regions.length||a.selected>0)&&
   (!a.points.length||(a.mode==='poly'&&a.selected>0))&&int(a.radius,60)&&typeof a.lock==='boolean'&&
   typeof a.practice==='boolean'&&['godot','renpy'].includes(a.target),'draftBad');
  return {mode:a.mode,selected:a.selected,points:a.points.map(v=>v.slice()),radius:a.radius,lock:a.lock,practice:a.practice,target:a.target}
 }
 async function encode(p,options){
  const {w,h,rgba}=p.scene;
  need(p.ids.length===w*h&&rgba.length===w*h*4&&p.ids.every(x=>x<=p.regions.length),'draftBad');
  const meta={w,h,scene:p.prefix,zones:p.regions.map(r=>[r.key,r.rgb]),tools:controls(options,p)};
  const json=utf.encode(JSON.stringify(meta)),colors=await Pixels.compress(rgba,false),ids=await Pixels.compress(p.ids,false);
  const head=new Uint8Array(20),view=new DataView(head.buffer);head.set(magic);
  [json,colors,ids].forEach((b,i)=>view.setUint32(8+i*4,b.length,true));
  const payload=concat([head,json,colors,ids]);need(payload.length+32<=maxSize&&json.length<=32768,'draftBad');
  return concat([payload,await digest(payload)])
 }
 async function decode(bytes){
  need(bytes instanceof Uint8Array&&bytes.length>56&&bytes.length<=maxSize&&magic.every((c,i)=>bytes[i]===c),'draftBad');
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),j=dv.getUint32(8,true),c=dv.getUint32(12,true),n=dv.getUint32(16,true);
  need(j>0&&j<=32768&&c>0&&n>0&&20+j+c+n+32===bytes.length,'draftBad');
  const sum=await digest(bytes.subarray(0,-32));
  need(sum.every((x,i)=>x===bytes[bytes.length-32+i]),'draftDamaged');
  let m;
  try{m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,20+j)))}catch{Pixels.fail('draftBad')}
  need(m&&int(m.w,4096)&&int(m.h,4096)&&m.w*m.h>0&&m.w*m.h<=8388608&&Quay.valid(m.scene)&&Array.isArray(m.zones)&&m.zones.length<=64&&m.tools,'draftBad');
  const amount=m.w*m.h;
  const rgba=await Pixels.compress(bytes.subarray(20+j,20+j+c),true,4*amount);
  const p=Quay.blank({w:m.w,h:m.h,rgba},m.scene);
  for(const r of m.zones){
   need(Array.isArray(r)&&r.length===2,'draftBad');Quay.insert(p,r[0],r[1])
  }
  const ids=await Pixels.compress(bytes.subarray(20+j+c,-32),true,amount);
  need(ids.every(v=>v<=p.regions.length),'draftBad');p.ids.set(ids);
  return {p,tools:controls(m.tools,p)}
 }
 return {encode,decode,maxSize}
})();

