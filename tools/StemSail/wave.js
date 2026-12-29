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
 check(file&&file.size>=44&&file.size<=536870912,'size')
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
   check((format===1&&[16,24].includes(bits)||format===3&&bits===32)&&[22050,24000,32000,44100,48000,88200,96000].includes(rate)&&[1,2].includes(channels)&&step===channels*bits/8&&d.getUint32(8,true)===step*rate)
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
 check(seconds>=.2,'length')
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
   if(!(x>=-16&&x<=16))throw Error('samples')
   out[pos++]=x
  }
 }
 return out
}
