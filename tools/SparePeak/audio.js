'use strict'
const utf=new TextEncoder()
const AudioIO=(()=>{
 const MiB=1048576,per=1536*MiB,maxFrames=172800000
 const rates=[16000,24000,32000,44100,48000,88200,96000]
 function check(v,id,file=''){if(!v)throw Object.assign(Error(id),{id,file})}
 const text=(a,i,n)=>String.fromCharCode(...a.subarray(i,i+n))
 const put=(v,i,s)=>{for(let k=0;k<s.length;k++)v.setUint8(i+k,s.charCodeAt(k))}
 async function read(file,pos,n){
  let bytes
  try{bytes=new Uint8Array(await file.slice(pos,pos+n).arrayBuffer())}catch{check(false,'read',file.name)}
  check(bytes.length===n,'read',file.name);return bytes
 }
 async function parse(file){
  const name=file.name,fail=(v,id='riff')=>check(v,id,name)
  fail(typeof name==='string'&&name.length<=240&&/\.wav$/i.test(name)&&!/[\/\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(name),'wavName')
  fail(file.size>44&&file.size<=per,'limit')
  const head=await read(file,0,Math.min(file.size,65536))
  const range=(p,n)=>p+n<=head.length?head.subarray(p,p+n):read(file,p,n)
  fail(text(head,0,4)==='RIFF'&&text(head,8,4)==='WAVE'&&new DataView(head.buffer).getUint32(4,true)+8===file.size)
  let pos=12,fmt,data,length,i=0,fact
  while(pos<file.size){
   fail(++i<=256&&pos+8<=file.size)
   const h=await range(pos,8),id=text(h,0,4),n=new DataView(h.buffer,h.byteOffset,8).getUint32(4,true)
   pos+=8;const padding=(id==='data'&&pos+n===file.size)?0:n&1
   fail(pos+n+padding<=file.size)
   if(id==='fmt '){
    fail(!fmt&&[16,18,40].includes(n),'fmt')
    const b=await range(pos,n),d=new DataView(b.buffer,b.byteOffset,n)
    const u=k=>d.getUint16(k,true),w=k=>d.getUint32(k,true)
    let code=u(0)
    const ch=u(2),rate=w(4),width=u(14),step=u(12)
    fail(ch===1||ch===2,'fmt');fail(rates.includes(rate),'rate')
    if(code===65534){
     fail(n===40&&u(16)===22&&u(18)===width&&[0,ch===1?4:3].includes(w(20)),'fmt')
     fail([0,0,16,0,128,0,0,170,0,56,155,113].every((v,i)=>b[28+i]===v),'fmt')
     code=w(24)
    }else fail(n===16||n===18&&u(16)===0,'fmt')
    fail((code===1&&[16,24,32].includes(width))||(code===3&&width===32),'fmt')
    fail(step===ch*width/8&&w(8)===step*rate)
    fmt={ch,rate,width,step,float:code===3}
   }else if(id==='data'){fail(!data&&n>0);data=pos;length=n}
   else if(id==='fact'){
    fail(fact===undefined&&n>=4)
    const x=await range(pos,4);fact=new DataView(x.buffer,x.byteOffset,4).getUint32(0,true)
   }else if(id==='LIST'&&n>=4){fail(text(await range(pos,4),0,4)!=='wavl','fmt')}
   pos+=n+padding
  }
  fail(pos===file.size&&data&&fmt&&length%fmt.step===0)
  const frames=length/fmt.step
  fail(frames<=maxFrames,'limit')
  fail(fact==null||!fact||fact===frames)
  return {...fmt,file,name,frames,data}
 }
 async function slice(a,start,end,sum){
  check(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end<=a.frames&&start<end,'range')
  const bytes=await read(a.file,a.data+start*a.step,(end-start)*a.step),v=new DataView(bytes.buffer)
  if(sum)sum(a,bytes)
  const x=new Float64Array((end-start)*a.ch)
  if(a.float){
   for(let i=0;i<x.length;i++){
    const f=v.getFloat32(i*4,true);check(Number.isFinite(f)&&Math.abs(f)<=1,'nonfinite',a.name);x[i]=f
   }
  }else if(a.width===16)for(let i=0;i<x.length;i++)x[i]=v.getInt16(i*2,true)/32768
  else if(a.width===24)for(let i=0,j=0;i<x.length;i++,j+=3)x[i]=((bytes[j]<<8)|(bytes[j+1]<<16)|(bytes[j+2]<<24))/2147483648
  else for(let i=0;i<x.length;i++)x[i]=v.getInt32(i*4,true)/2147483648
  return x
 }
 return {parse,slice,check,put,per}
})()
