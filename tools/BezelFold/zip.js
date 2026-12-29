const utf=new TextEncoder()
const table=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=(i&1)?0xedb88320^(i>>>1):(i>>>1);return i});
function crc32(b,start=0,end=b.length){
  let v=0xffffffff;for(let i=start;i<end;i++)v=table[(v^b[i])&255]^(v>>>8);
  return (~v)>>>0
}
function zip(entries){
  const parts=[],dir=[];
  function pack(...n){
    const a=[];
    for(const x of n){const f=Array.isArray(x),v=f?x[0]:x;a.push(v&255,(v>>>8)&255);if(f)a.push((v>>>16)&255,(v>>>24)&255)}
    return Uint8Array.from(a)
  }
  let offset=0,len=0;
  for(const [key,data] of entries){
    const name=utf.encode(key);
    const h=[20,2048,0,0,33,[crc32(data)],[data.length],[data.length],name.length,0];
    const l=pack([0x04034b50],...h),c=pack([0x02014b50],20,...h,0,0,0,[0],[offset]);
    parts.push(l,name,data);dir.push(c,name);offset+=l.length+name.length+data.length;len+=c.length+name.length
  }
  return new Blob([...parts,...dir,pack([0x06054b50],0,0,entries.size,entries.size,[len],[offset],0)],{type:'application/zip'})
}
