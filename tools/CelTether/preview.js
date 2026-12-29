function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
async function compose(sprite,sheet){
 const {w,h,depth,layers,frames}=sprite
 need(sheet||!sprite.modes.length,'sheet')
 const output=[]
 for(const f of frames)for(const cel of f.cels.values())if(cel.kind===2||cel.kind===0){
  const src=cel.source
  src.unpacked=await pixels(src)
 }
 if(sheet){
  const v=dv(sheet)
  need(sheet.length>=33&&sheet.length<=32*M&&v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a&&v.getUint32(8)===13&&v.getUint32(12)===0x49484452,'grid')
  const W=v.getUint32(16),H=v.getUint32(20),columns=W/w
  need(W&&H&&W%w===0&&H%h===0&&W*H<=24*M&&W<=16384&&H<=16384&&columns*H/h>=frames.length&&columns*(H/h-1)<frames.length,'grid')
  for(let off=8;off<sheet.length;){
   need(off+12<=sheet.length&&v.getUint32(off+4)!==0x6163544C&&v.getUint32(off+4)!==0x65584966,'grid')
   off+=v.getUint32(off)+12
   need(off<=sheet.length,'grid')
  }
  let bmp
  try{bmp=await createImageBitmap(new Blob([sheet],{type:'image/png'}))}catch{throw Error('grid')}
  try{
   need(bmp.width===W&&bmp.height===H,'grid')
   for(let i=0;i<frames.length;i++){
    const c=surface(w,h)
    c.getContext('2d').drawImage(bmp,i%columns*w,Math.floor(i/columns)*h,w,h,0,0,w,h)
    output.push(c)
   }
  }finally{bmp.close()}
 }else{
  const tile=surface(1,1)
  for(const f of frames){
   const c=surface(w,h),ctx=c.getContext('2d')
   for(const cel of [...f.cels.values()].sort((a,b)=>a.layer-b.layer)){
    const layer=layers[cel.layer]
    if(!layer.show)continue
    const {width,height,unpacked}=cel.source
    tile.width=width;tile.height=height
    const paint=tile.getContext('2d'),im=paint.createImageData(width,height)
    if(depth===32)im.data.set(unpacked)
    else for(let i=0,j=0;i<unpacked.length;i+=2,j+=4){
     im.data[j]=im.data[j+1]=im.data[j+2]=unpacked[i];im.data[j+3]=unpacked[i+1]
    }
    paint.putImageData(im,0,0)
    ctx.globalAlpha=cel.opacity*layer.opacity/65025;ctx.drawImage(tile,cel.x,cel.y)
   }
   output.push(c)
  }
 }
 for(const f of frames)for(const cel of f.cels.values())if(cel.source)delete cel.source.unpacked
 return output
}
