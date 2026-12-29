'use strict'
const utf=new TextEncoder(),check=(ok,k='format')=>{if(!ok)throw Error(k)}
const bound=(x,a,b)=>Math.max(a,Math.min(b,x))
async function bytes(file,p,n){
 const b=await file.slice(p,p+n).arrayBuffer()
 check(b.byteLength===n,'truncated')
 return new DataView(b)
}
const four=(d,k)=>String.fromCharCode(...new Uint8Array(d.buffer,k,4))
async function wave(file,channel=0){
 check(file&&file.size>=44&&file.size<=1500000000,'size')
 let h=await bytes(file,0,12)
 check(four(h,0)==='RIFF'&&four(h,8)==='WAVE'&&h.getUint32(4,true)+8===file.size)
 let rate,channels,step,bits,format,start,count,stamp=null,p=12,chunks=0
 while(p<file.size){
  check(p+8<=file.size&&++chunks<=512)
  h=await bytes(file,p,8)
  const length=h.getUint32(4,true),tag=four(h,0)
  p+=8;check(p+length+(length%2)<=file.size,'truncated')
  if(tag==='fmt '){
   check(!rate&&length>=16&&length<=4096)
   const d=await bytes(file,p,length),w=i=>d.getUint16(i,true)
   format=w(0);channels=w(2);rate=d.getUint32(4,true);step=w(12);bits=w(14)
   if(format===65534){
    check(length>=40&&w(16)>=22&&w(16)+18<=length&&w(18)===bits)
    check(Array.from(new Uint8Array(d.buffer,26,14)).join()==='0,0,0,0,16,0,128,0,0,170,0,56,155,113')
    format=w(24)
   }
   check((format===1&&[16,24].includes(bits)||format===3&&bits===32)&&[32000,44100,48000].includes(rate)&&[1,2].includes(channels)&&step===channels*bits/8&&d.getUint32(8,true)===step*rate)
  }else if(tag==='data'){
   check(!start&&step&&length>0&&length%step===0)
   start=p;count=length/step
  }else if(tag==='bext'){
   check(stamp===null&&length>=346)
   stamp=(await bytes(file,p+338,8)).getBigUint64(0,true).toString()
  }else check(tag!=='LIST'||length<4||four(await bytes(file,p,4),0)!=='wavl')
  p+=length+(length%2)
 }
 check(start&&p===file.size)
 check(channel===0||channel===1&&channels===2,'side')
 const seconds=count/rate
 check(seconds>=20&&seconds<=3600,'length')
 return {file,start,count,stamp,seconds,channels,step,rate,bits,format,channel}
}
// Indexing is always in channel frames. Only the requested portion is read.
async function block(w,start,count,which=w.channel){
 check(Number.isSafeInteger(start)&&Number.isSafeInteger(count)&&count>=0&&count<=w.rate*30,'range')
 const ch=which===-1?w.channels:1
 const out=new Float32Array(count*ch),lo=Math.max(start,0),hi=Math.min(w.count,start+count)
 if(hi<=lo)return out
 const d=await bytes(w.file,w.start+lo*w.step,(hi-lo)*w.step)
 let pos=(lo-start)*ch
 for(let j=0;j<hi-lo;j++){
  let k=j*w.step+(which===-1?0:which*w.bits/8)
  for(let c=0;c<ch;c++,k+=w.bits/8){
   const x=w.bits===16?d.getInt16(k,true)/32768:w.bits===24?(d.getUint16(k,true)+d.getInt8(k+2)*65536)/8388608:d.getFloat32(k,true)
   if(!(x>=-1&&x<=1))throw Error('samples')
   out[pos++]=x
  }
 }
 return out
}
function header(n,rate,ch){
 const b=new Uint8Array(44),v=new DataView(b.buffer),size=n*ch*3
 check(size<=1073741824,'size')
 b.set(utf.encode('RIFF'));b.set(utf.encode('WAVEfmt '),8);b.set(utf.encode('data'),36)
 const u=(i,x)=>v.setUint32(i,x,true),s=(i,x)=>v.setUint16(i,x,true)
 u(4,36+size+(size%2));u(16,16);s(20,1);s(22,ch);u(24,rate);u(28,rate*ch*3);s(32,ch*3);s(34,24);u(40,size)
 return b
}
function pcm(arr,gain=1){
 const out=new Uint8Array(arr.length*3)
 let p=0
 for(let i=0;i<arr.length;i++){
  const x=arr[i]*gain
  if(!(x>=-1&&x<=1))throw Error('clip')
  const k=Math.min(8388607,Math.sign(x)*Math.round(Math.abs(x)*8388608))
  out[p++]=k;out[p++]=k>>8;out[p++]=k>>16
 }
 return out
}
const RADIUS=32,PHASE=1024
function kernel(step){
 const bank=new Float32Array(2*RADIUS*PHASE),cut=.94/Math.max(1,step)
 for(let p=0;p<PHASE;p++){
  let total=0
  const start=p*2*RADIUS
  for(let j=0;j<2*RADIUS;j++){
   const x=j-RADIUS+1-p/PHASE,u=Math.PI*x/RADIUS
   const v=(x===0?cut:Math.sin(Math.PI*cut*x)/(Math.PI*x))*(.42+.5*Math.cos(u)+.08*Math.cos(2*u))
   bank[start+j]=v;total+=v
  }
  for(let j=0;j<2*RADIUS;j++)bank[start+j]/=total
 }
 return bank
}
function mapper(a,b,offset,ppm){
 const step=b.rate/a.rate*(1+ppm/1e6),at=offset*b.rate
 const lo=bound(Math.ceil(-at/step),0,a.count),hi=bound(Math.ceil((b.count-at)/step),0,a.count)
 return {at,step,lo,hi,bank:kernel(step)}
}
async function render(b,map,pos,n,channel=-1){
 const {step,at,bank}=map,ch=channel===-1?b.channels:1
 const out=new Float32Array(n*ch)
 const lo=Math.max(pos,map.lo),hi=Math.min(pos+n,map.hi)
 if(lo>=hi)return out
 const base=Math.floor(at+lo*step)-RADIUS
 const samples=await block(b,base,Math.ceil(at+(hi-1)*step)-base+RADIUS+2,channel)
 for(let i=lo;i<hi;i++){
  const q=Math.round((at+i*step)*PHASE)
  const k=(q%PHASE)*2*RADIUS
  const first=(Math.floor(q/PHASE)-RADIUS+1-base)*ch
  let l=0,r=0
  if(ch===1){
   for(let j=0;j<2*RADIUS;j++)l+=bank[k+j]*samples[first+j]
   out[i-pos]=l
  }else{
   for(let j=0,t=first;j<2*RADIUS;j++,t+=2){
    const v=bank[k+j];l+=v*samples[t];r+=v*samples[t+1]
   }
   out[(i-pos)*2]=l;out[(i-pos)*2+1]=r
  }
 }
 return out
}
