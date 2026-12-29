'use strict'
// Accept only this application's stored members in their original order.
// No filesystem extraction, no code execution and no third-party ZIP support.
const readKit=(()=>{
 const coreKeys=['indices.png','swatches.png','report/.gdignore','report/slots.csv','swap.gdshader','Skin.tscn','Setup.txt']
 const maximum=68*1024*1024
 const sizes=[maximum,40000,0,350000,4096,4096,12000,12000]
 const decode=data=>new TextDecoder('utf-8',{fatal:true}).decode(data)
 const match=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
 async function entries(raw){
  need(raw instanceof Uint8Array&&raw.length<=maximum,'badKit')
  const buf=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
  const keys=coreKeys.slice()
  const list=new Map()
  const loc=[]
  let pos=0
  function common(off,i){
   const size=buf.getUint32(off+14,true)
   const n=buf.getUint16(off+22,true)
   need(size===buf.getUint32(off+18,true)&&size<=sizes[i]&&n===keys[i].length&&buf.getUint16(off+24,true)===0,'badKit')
   need(buf.getUint16(off,true)===20&&buf.getUint16(off+2,true)===2048&&buf.getUint16(off+4,true)===0,'badKit')
   return size
  }
  for(let i=0;i<keys.length;i++){
   const key=keys[i]
   need(buf.getUint32(pos,true)===0x04034b50,'badKit')
   const size=common(pos+4,i),begin=pos+30+key.length,end=begin+size
   need(end<=raw.length&&match(raw.subarray(pos+30,begin),utf.encode(key)),'badKit')
   need(crc32(raw,begin,end)===buf.getUint32(pos+14,true),'badKit')
   list.set(key,raw.subarray(begin,end));loc.push(pos);pos=end
   if(key==='Setup.txt'&&decode(list.get(key)).startsWith('ChromaFork 1.1 '))keys.push('SlotPicker.gd')
  }
  const start=pos
  for(let i=0;i<keys.length;i++){
   const end=pos+46+keys[i].length
   need(buf.getUint32(pos,true)===0x02014b50&&buf.getUint16(pos+4,true)===20,'badKit')
   need(match(raw.subarray(pos+6,pos+32),raw.subarray(loc[i]+4,loc[i]+30)),'badKit')
   need(buf.getUint32(pos+42,true)===loc[i]&&raw.subarray(pos+32,pos+42).every(x=>x===0),'badKit')
   need(match(raw.subarray(pos+46,end),utf.encode(keys[i])),'badKit')
   pos=end
  }
  need(pos+22===raw.length&&buf.getUint32(pos,true)===0x06054b50&&buf.getUint32(pos+4,true)===0&&buf.getUint16(pos+20,true)===0,'badKit')
  need(buf.getUint16(pos+8,true)===keys.length&&buf.getUint16(pos+10,true)===keys.length&&buf.getUint32(pos+12,true)===pos-start&&buf.getUint32(pos+16,true)===start,'badKit')
  return keys.map(k=>list.get(k))
 }
 async function parse(file){
  need(file&&file.size>0&&file.size<=maximum,'badKit')
  const [main,pal,,csv,source,resource,guide,picker]=await entries(new Uint8Array(await file.arrayBuffer()))
  const info=decode(guide)
  const signature=/^ChromaFork 1\.([01]) \/ Godot 4\.5 · Sprite2D\n/.exec(info)
  const limits=/Skin from 0 to (\d{1,2}) \(input order; (no remix|last = Remix)\)\./.exec(info)
  need(signature&&limits,'badKit')
  if(signature[1]==='1')need(picker&&match(utf.encode(pickerSource),picker),'badKit')
  const total=Number(limits[1])+1,n=total-Number(limits[2]==='last = Remix')
  need(n>=(signature[1]==='0'?2:1)&&n<=16&&total<=17,'badKit')
  need(match(utf.encode(shader(total-1)),source)&&match(utf.encode(scene),resource),'badKit')
  const dims=b=>{const v=new DataView(b.buffer,b.byteOffset,b.byteLength);return [v.getUint32(16),v.getUint32(20)]}
  const [cols,height]=dims(pal),[w,h]=dims(main)
  checkSize(w,h,n)
  need(cols>=2&&cols<=256&&height===total+1,'badKit')
  const lut=(await Pixels.decode(pal,cols,height)).rgba
  const rows=Array.from({length:total},(_,r)=>({name:r===n?'Remix':'Skin '+String(r).padStart(2,'0'),values:[0]}))
  for(let i=0;i<cols;i++){
   const alpha=4*(total*cols+i),a=lut[alpha+3]
   need(lut[alpha]===255&&lut[alpha+1]===255&&lut[alpha+2]===255&&(i?a>0:a===0),'badKit')
   for(let r=0;r<total;r++){
    const j=4*(r*cols+i)
    need(lut[j+3]===255,'badKit')
    if(!i)need(lut[j]===0&&lut[j+1]===0&&lut[j+2]===0,'badKit')
    else rows[r].values.push(((lut[j]*256+lut[j+1])*256+lut[j+2])*256+a)
   }
  }
  const data=(await Pixels.decode(main,w,h)).rgba
  const ids=new Uint8Array(w*h)
  for(let i=0;i<ids.length;i++){
   const j=i*4
   need(data[j]===255&&data[j+1]===255&&data[j+2]===255&&data[j+3]<cols,'badKit')
   ids[i]=data[j+3]
  }
  const m=partition(w,h,n,ids,rows)
  need(match(utf.encode(slotReport(m)),csv),'badKit')
  return m
 }
 return async f=>{try{return await parse(f)}catch{Pixels.fail('badKit')}}
})()
