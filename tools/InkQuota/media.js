const get=id=>document.getElementById(id), number=i=>String(i+1).padStart(3,'0')
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d',{alpha:false,willReadFrequently:true})
}
function toImage(ctx,q=100){
 const type=q===100?'image/png':'image/jpeg'
 return new Promise((resolve,reject)=>ctx.canvas.toBlob(b=>b&&b.type===type?resolve(b):reject(Error('Encoder unavailable')),type,q/100))
}
const pixels=c=>c.getImageData(0,0,c.canvas.width,c.canvas.height).data,hash=b=>crc32(new Uint8Array(b.buffer,b.byteOffset,b.byteLength)).toString(16).padStart(8,'0')
async function decoded(blob,c){
 const im=await createImageBitmap(blob)
 try{
  check(im.width===c.canvas.width&&im.height===c.canvas.height,'Unexpected decoded dimensions.','復号後の寸法が不正です。')
  c.drawImage(im,0,0)
  return pixels(c)
 }finally{im.close()}
}
const mb=1048576
async function analyze(files,cfg,progress){
 const {width,height,seek}=cfg
 check(files.length>0&&files.length<=100&&sum(files.map(f=>f.size))<=200*mb,'Choose 1–100 files up to 200 MiB total.','1〜100 枚、合計 200 MiB まで。')
 let area=0,cache=0
 const out=[]
 for(const [i,f] of natural(files).entries()){
  try{
   progress(i,files.length,0)
   const header=formatCheck(new Uint8Array(await f.arrayBuffer()))
   shape(header.w,header.h,width,height)
   area+=header.w*header.h
   check(area<=60000000,'Maximum 60 megapixels per batch.','合計 6000 万画素まで。')
   const im=await createImageBitmap(f.slice(0,f.size,header.type))
   const [w,scaledHeight]=shape(im.width,im.height,width,height)
   const page=canvas(w,scaledHeight)
   try{
    page.fillStyle='#fff';page.fillRect(0,0,w,scaledHeight)
    page.imageSmoothingEnabled=true;page.imageSmoothingQuality='high'
    page.drawImage(im,0,0,w,scaledHeight)
   }finally{im.close()}
   const spans=cuts(pixels(page),w,scaledHeight,height,seek)
   check(out.length+spans.length<=100,'Over 100 slices. Increase height or split the batch.','分割後 100 枚を超えます。高さを上げるか、入力を分けてください。')
   for(const [j,{y,h,edge}] of spans.entries()){
    const src=canvas(w,h),copy=canvas(w,h)
    src.drawImage(page.canvas,0,-y)
    const a=pixels(src),originalCrc=hash(a),options=[]
    const ratio=Math.min(96/w,136/h,1)
    const thumb=canvas(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)))
    thumb.imageSmoothingQuality='high';thumb.drawImage(src.canvas,0,0,thumb.canvas.width,thumb.canvas.height)
    for(const [k,q] of [100,...Q].entries()){
     progress(i,files.length,(j+k/9)/spans.length)
     const blob=await toImage(src,q)
     cache+=blob.size
     check(cache<=350*mb,'Trial cache exceeds 350 MiB. Use fewer files.','試行データが 350 MiB を超えます。枚数を減らしてください。')
     const b=await decoded(blob,copy)
     const diff=distortion(a,b,w,h)
     check(q!==100||!diff.changed,'PNG round-trip mismatch.','PNG の復号結果が一致しません。')
     options.push({q,blob,bytes:blob.size,...diff})
    }
    out.push({name:f.name,source:i+1,w,h,y,scaledHeight,edge,options,originalCrc,pin:0,boost:false,rect:null,thumb:thumb.canvas.toDataURL()})
    src.canvas.width=copy.canvas.width=thumb.canvas.width=1
   }
   page.canvas.width=1
  }catch(err){if(err.aborted)throw err
   const label=f.name.slice(0,90)+' · '
   throw Object.assign(Error(label+(err.message||'Decode failed')),{jp:label+(err.jp||'画像を読み込めません。')})
  }
 }
 progress(files.length,files.length,0)
 return out
}
async function kit(parts,job,p,cfg,progress){
 check(p.ok&&p.chosen.length===parts.length,'No valid plan.','配分が未確定です。')
 const entries=new Map(),slices=[],images=[]
 let total=0
 for(const [i,part] of parts.entries()){
  progress(i,parts.length,0)
  const {value,bytes,q,loss}=p.chosen[i],{w,h,source,scaledHeight,y,edge,rect,boost,pin,originalCrc}=part
  const file='upload/'+number(i)+(q===100?'.png':'.jpg')
  const data=new Uint8Array(await value.blob.arrayBuffer()),header=formatCheck(data)
  check(header.w===w&&header.h===h&&header.type===(q===100?'image/png':'image/jpeg')&&bytes===data.length&&bytes<=job.limit,'File verification failed.','画像の検証に失敗しました。')
  const ctx=canvas(w,h),a=await decoded(part.options[0].blob,ctx),b=await decoded(value.blob,ctx),res=distortion(a,b,w,h)
  ctx.canvas.width=1
  check(hash(a)===originalCrc&&loss===score(part,res)&&value.changed===res.changed,'Decoded result changed. Please reopen.','復号結果が変化しました。開き直してください。')
  entries.set(file,data);total+=bytes
  slices.push({file,bytes,w,h,source,y,scaledHeight,edge,q,pin,boost,rect,changed:res.changed,weightedError:loss,crc32:hash(data),normalizedRGBA:originalCrc})
  images.push('<img src="'+file+'" width="'+w+'" height="'+h+'" alt="'+number(i)+'">')
 }
 progress(parts.length,parts.length,0)
 check(total===p.bytes&&total<=job.cap,'Total size mismatch.','合計サイズが不正です。')
 const common=p.common?{q:p.common.q,bytes:p.common.bytes,weightedError:p.common.loss}:null
 const manifest={tool:'InkQuota 1.0',edition,practice:cfg.practice,...cfg,...job,total,unit:'bytes',minimum:p.base,step:p.step,weightedError:p.loss,common,slices}
 const fields=['file','bytes','w','h','source','y','scaledHeight','edge','q','pin','boost','changed','weightedError','crc32']
 entries.set('sizes.csv',utf.encode([fields.join(','),...slices.map(v=>fields.map(k=>v[k]).join(','))].join('\r\n')+'\r\n'))
 entries.set('plan.json',utf.encode(JSON.stringify(manifest,null,2)+'\n'))
 entries.set('reader.html',utf.encode('<!doctype html><meta charset="utf-8"><title>InkQuota · '+(cfg.practice?'Practice':'Reader')+'</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#242635;margin:0}img{display:block;height:auto;max-width:100%;margin:auto}</style>'+images.join('')))
 return zip(entries)
}
