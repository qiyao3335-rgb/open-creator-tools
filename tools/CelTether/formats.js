'use strict'
const M=1048576,utf=new TextEncoder(),number=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b
function need(ok,id='bad'){if(!ok)throw new Error(id)}
const dv=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
function readAse(bytes){
 const size=bytes.length
 need(bytes instanceof Uint8Array&&size>=128&&size<=48*M,'sprite')
 const data=dv(bytes),u=i=>data.getUint16(i,true),s=i=>data.getInt16(i,true),d=i=>data.getUint32(i,true)
 const count=u(6),w=u(8),h=u(10),depth=u(12),flags=d(14)
 need(d(0)===size&&u(4)===0xa5e0&&[8,16,32].includes(depth),'sprite')
 need(number(count,2,600)&&w&&h&&w<=4096&&h<=4096&&w*h*count<=16*M,'budget')
 const layers=[],stack=[],frames=[],tags=[],modes=new Set()
 if(depth===8)modes.add('indexed')
 if(flags&~7)modes.add('flags')
 if(bytes[34]&&bytes[35]&&bytes[34]!==bytes[35])modes.add('aspect')
 let off=128,budget=0,total=0,drawCost=0
 for(let frame=0;frame<count;frame++){
  need(off+16<=size&&u(off+4)===0xf1fa,'frame')
  const end=off+d(off),hold=u(off+8),chunks=d(off+12)||u(off+6)
  need(end<=size&&end>=off+16&&hold>0&&(total+=chunks)<=60000,'frame')
  const node={at:off+8,hold,cels:new Map()}
  let p=off+16
  for(let j=0;j<chunks;j++){
   need(p+6<=end,'chunk')
   const stop=p+d(p),type=u(p+4),q=p+6,n=stop-q
   need(stop<=end&&n>=0,'chunk')
   if(type===0x2004){
    need(frame===0&&n>=18&&layers.length<1024,'layer')
    const f=u(q),kind=u(q+2),level=u(q+4),blend=u(q+10)
    const opacity=(flags&1)?bytes[q+12]:255
    need(kind<=2&&level<=32&&(!level||stack[level-1]?.kind===1)&&18+u(q+16)+(kind===2?4:0)+((flags&4)?16:0)<=n,'layer')
    const show=!!(f&1)&&(!level||stack[level-1].show)
    if(kind===2||f&64||blend!==0||kind===1&&opacity!==255)modes.add('layers')
    const layer={kind,show,opacity}
    stack.length=level;stack.push(layer);layers.push(layer)
   }else if(type===0x2005){
    need(n>=16,'cel')
    const layer=u(q),kind=u(q+7),z=s(q+9)
    need(layers[layer]&&layers[layer].kind!==1&&!node.cels.has(layer)&&kind<=3,'cel')
    if(z)modes.add('z')
    const cel={x:s(q+2),y:s(q+4),opacity:bytes[q+6],layer,kind}
    if(kind===1){
     need(n===18&&u(q+16)<frame,'link')
     const earlier=frames[u(q+16)].cels.get(layer)
     need(earlier,'link')
     cel.source=earlier.source
    }else if(kind===3){
     need(layers[layer].kind===2&&n>48,'cel')
     modes.add('tiles')
    }else{
     need(layers[layer].kind===0&&n>=20,'cel')
     const width=u(q+16),height=u(q+18),area=width*height
     need(width&&height&&width<=8192&&height<=8192&&(budget+=area)<=32*M,'budget')
     need(kind===0?n-20===area*depth/8:n>20,'cel')
     cel.source={width,height,kind,expected:area*depth/8,data:bytes.subarray(q+20,stop)}
    }
    if(cel.source&&(drawCost+=cel.source.width*cel.source.height)>96*M)modes.add('cost')
    node.cels.set(layer,cel)
   }else if(type===0x2018){
    need(n>=10&&tags.length+u(q)<=1024,'tag')
    let t=q+10
    for(let a=0;a<u(q);a++){
     need(t+19<=stop,'tag')
     const low=u(t),high=u(t+2),len=u(t+17)
     need(low<=high&&high<count&&t+19+len<=stop&&len<=4096,'tag')
     tags.push({low,high,dir:bytes[t+4],repeat:u(t+5),name:new TextDecoder().decode(bytes.subarray(t+19,t+19+len)).slice(0,100)})
     t+=19+len
    }
    need(t===stop,'tag')
   }else if(type===0x2006||type===0x2023||type===0x2008)modes.add('special')
   p=stop
  }
  need(p===end,'chunk')
  frames.push(node);off=end
 }
 need(off===size&&layers.length,'frame')
 return {bytes,w,h,depth,frames,layers,tags,modes:[...modes],original:frames.map(x=>x.hold)}
}
async function pixels(src){
 if(src.kind===0)return src.data
 const stream=new Blob([src.data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
 const bytes=new Uint8Array(src.expected)
 let offset=0
 try{
  for(;;){
   const {done,value}=await stream.read()
   if(done)break
   need(value.length+offset<=bytes.length,'inflate')
   bytes.set(value,offset);offset+=value.length
  }
 }catch{throw Error('inflate')}finally{await stream.cancel().catch(()=>{})}
 need(offset===bytes.length,'inflate');return bytes
}
function writeAse(sprite,holds){
 need(holds.length===sprite.frames.length&&holds.every(v=>number(v,1,65535)),'unsafe')
 const b=new Uint8Array(sprite.bytes),view=dv(b)
 let prev=0
 for(const [i,{at}] of sprite.frames.entries()){
  need(at>prev&&view.getUint16(at,true)===sprite.original[i],'unsafe')
  view.setUint16(at,holds[i],true);prev=at+1
 }
 const again=readAse(b)
 let start=0
 for(const [i,{at,hold}] of again.frames.entries()){
  need(hold===holds[i]&&at===sprite.frames[i].at,'unsafe')
  for(;start<at;start++)need(sprite.bytes[start]===b[start],'unsafe')
  start+=2
 }
 for(;start<b.length;start++)need(sprite.bytes[start]===b[start],'unsafe')
 return b
}
function readWav(bytes){
 need(bytes instanceof Uint8Array&&bytes.length>=44&&bytes.length<=64*M,'wav')
 const v=dv(bytes),w=i=>v.getUint16(i,true),d=i=>v.getUint32(i,true)
 const id=i=>String.fromCharCode(...bytes.subarray(i,i+4))
 need(id(0)==='RIFF'&&d(4)+8===bytes.length&&id(8)==='WAVE','wav')
 let step,rate,count,bits,fmt,start,len,n=0
 for(let p=12;p<bytes.length;){
  need(p+8<=bytes.length&&++n<=8192,'wav')
  const type=id(p),size=d(p+4),q=p+8,next=q+size+(size&1)
  need(next<=bytes.length,'wav')
  if(type==='fmt '){
   need(!step&&size>=16,'wav')
   fmt=w(q);count=w(q+2);rate=d(q+4);bits=w(q+14);step=w(q+12)
   need((fmt===1&&[16,24].includes(bits)||fmt===3&&bits===32)&&[1,2].includes(count)&&number(rate,8000,96000)&&step===count*(bits>>3)&&d(q+8)===step*rate,'wav')
  }else if(type==='data'){
   need(step&&!start&&size&&size%step===0,'wav')
   start=q;len=size/step
  }
  p=next
 }
 need(start&&len<=rate*180&&count*len<=18000000&&len*1000>=rate*10,'wavsize')
 const ms=Math.floor(len*1000/rate),samples=Array.from({length:count},()=>new Float32Array(len)),peaks=new Float32Array(ms+1)
 for(let i=0,k=start;i<len;i++){
  let a=0
  for(let c=0;c<count;c++,k+=bits>>3){
   const x=bits===16?v.getInt16(k,true)/32768:bits===24?(v.getUint16(k,true)+v.getInt8(k+2)*65536)/8388608:v.getFloat32(k,true)
   need(Number.isFinite(x)&&Math.abs(x)<=1,'wav')
   samples[c][i]=x;a=Math.max(a,Math.abs(x))
  }
  const t=Math.floor(i*1000/rate)
  if(a>peaks[t])peaks[t]=a
 }
 const hits=[]
 let floor=0,max=0
 for(let i=0;i<ms;i++)max=Math.max(peaks[i],max)
 for(let i=0;i<ms;i++){
  const a=peaks[i]
  if(a>=Math.max(.012,max*.075)&&a>floor*2.6&&(!hits.length||i-hits.at(-1)>=60))hits.push(i)
  floor=Math.max(a,.96*floor)
 }
 return {ms,samples,peaks,hits,max,rate,len}
}
