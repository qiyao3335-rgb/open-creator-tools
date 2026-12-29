const utf=new TextEncoder(),magic=[137,80,78,71,13,10,26,10];
function header(b){
  insist(b.length>56&&b.length<=limits.filesize&&magic.every((v,i)=>b[i]===v),'png');
  const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
  let data=false,finish=false,count=0;
  for(let i=8;i<b.length;){
    insist(i+12<=b.length&&++count<65536,'png');
    const size=d.getUint32(i),end=i+size+12,type=String.fromCharCode(...b.subarray(i+4,i+8));
    insist(end<=b.length&&crc32(b,i+4,end-4)===d.getUint32(end-4),'png');
    insist(!['acTL','fcTL','fdAT'].includes(type),'apng');
    if(i===8)insist(type==='IHDR'&&size===13&&b[24]<=8,'png');
    else insist(type!=='IHDR','png');
    if(type==='IDAT')data=true;
    if(type==='IEND'){insist(size===0&&end===b.length,'png');finish=true}
    i=end
  }
  insist(data&&finish,'png');
  const w=d.getUint32(16),h=d.getUint32(20);
  insist(w>=3&&h>=3&&Math.max(w,h)<=limits.side&&w*h<=limits.per,'dimensions');
  return [w,h]
}
function toRGBA(p){
  const d=new Uint8ClampedArray(p.length*4);
  for(let i=0,j=0;i<p.length;i++){
    const c=p[i]; d[j++]=c>>>24;d[j++]=c>>>16&255;d[j++]=c>>>8&255;d[j++]=c&255
  }
  return d
}
function pixels(bytes,mode='ref'){
  const p=new Uint32Array(bytes.length/4);
  for(let i=0,j=0;i<bytes.length;i+=4,j++){
    const a=bytes[i+3],c=bytes[i]*16777216+bytes[i+1]*65536+bytes[i+2]*256+a;
    insist(a===0||a===255,'alpha');
    if(mode==='paper')insist(c===0xffffffff||c===255,'paper');
    p[j]=(!a||(mode==='paper'&&c===0xffffffff))?0:c
  }
  return p
}
async function decode(bytes,mode,expected){
  const [w,h]=header(bytes);
  if(expected)insist(w===expected[0]&&h===expected[1],'size');
  const bmp=await createImageBitmap(new Blob([bytes],{type:'image/png'}),{imageOrientation:'none',colorSpaceConversion:'none',premultiplyAlpha:'none'});
  try{
    insist(bmp.width===w&&bmp.height===h,'size');
    const ctx=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
    ctx.drawImage(bmp,0,0);
    return {w,h,p:pixels(ctx.getImageData(0,0,w,h).data,mode)}
  }finally{bmp.close()}
}
async function png(w,h,p){
  function chunk(name,data){
    const bytes=new Uint8Array(12+data.length),d=new DataView(bytes.buffer);
    d.setUint32(0,data.length);bytes.set(utf.encode(name),4);bytes.set(data,8);
    d.setUint32(8+data.length,crc32(bytes,4,8+data.length));return bytes
  }
  const head=new Uint8Array(13),d=new DataView(head.buffer);
  d.setUint32(0,w);d.setUint32(4,h);head.set([8,6,0,0,0],8);
  const raw=new Uint8Array(4*p.length+h),colors=toRGBA(p);
  for(let y=0;y<h;y++)raw.set(colors.subarray(w*y*4,w*(y+1)*4),y*(w*4+1)+1);
  const deflated=await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
  const file=new Blob([new Uint8Array(magic),chunk('IHDR',head),chunk('IDAT',new Uint8Array(deflated)),chunk('IEND',new Uint8Array())]);
  return new Uint8Array(await file.arrayBuffer())
}
async function fingerprint(bytes){
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
}
