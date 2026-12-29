'use strict'
const utf=new TextEncoder(),Q=[40,52,64,74,82,88,93,97],CELL=16
const sum=terms=>terms.reduce((v,x)=>v+x,0),clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
function check(ok,en,jp=en){if(!ok)throw Object.assign(new Error(en),{jp})}
function whole(n,a,b){return Number.isSafeInteger(n)&&n>=a&&n<=b}
function shape(w,h,maxW,maxH){
 check(whole(w,1,8192)&&whole(h,1,16000)&&w*h<=32000000,'Source must be ≤ 8192 × 16000 and ≤ 32 MP.','画像は 8192 × 16000、3200 万画素まで。')
 check(whole(maxW,128,1200)&&whole(maxH,128,2400),'Width 128–1200, height 128–2400.','幅 128〜1200、高さ 128〜2400。')
 const x=Math.min(w,maxW)
 return [x,Math.max(1,Math.round(h*x/w))]
}
// Compute a row-spread score. Flat rows can be light, dark or colored.
// Each search keeps the theoretical minimum count and enough height for the remaining strips.
function cuts(rgba,w,h,cap,seek){
 check(whole(cap,1,2400)&&whole(w,1,1200)&&whole(h,1,16000)&&rgba.length===4*w*h,'Invalid slicing dimensions.','分割寸法が不正です。')
 let a=0,left=Math.ceil(h/cap)
 const spans=[]
 if(left===1)return [{y:0,h,edge:'end'}]
 function flat(y){
  const offset=y*w*4,r=rgba[offset],g=rgba[offset+1],b=rgba[offset+2]
  for(let k=offset+4;k<offset+w*4;k+=4)if(Math.max(Math.abs(r-rgba[k]),Math.abs(g-rgba[k+1]),Math.abs(b-rgba[k+2]))>5)return false
  return true
 }
 while(left>1){
  const high=a+cap,low=Math.max(a+Math.max(1,Math.floor(cap*.65)),h-cap*(left-1))
  let end=high,edge='hard'
  if(seek){
   let run=0,best=-Infinity
   for(let y=high-1;y>=low-1;y--){
    if(flat(y))run++
    else run=0
    if(run>=6){
     const mid=y+Math.floor(run/2),score=Math.min(run,32)-(high-mid)/16
     if(mid>=low&&mid<=high&&score>best){best=score;end=mid;edge='flat'}
    }
   }
  }
  spans.push({y:a,h:end-a,edge})
  a=end;left--
 }
 spans.push({y:a,h:h-a,edge:'end'})
 return spans
}
function distortion(a,b,w,h){
 check(a.length===b.length&&a.length===w*h*4,'Pixel mismatch.','画素の寸法が一致しません。')
 const nx=Math.ceil(w/CELL),ny=Math.ceil(h/CELL),bins=new Float64Array(nx*ny)
 let total=0,changed=0,max=0,worst=0
 for(let y=0,i=0;y<h;y++){
  const row=(y>>4)*nx
  for(let x=0;x<w;x++,i+=4){
   const r=a[i]-b[i],g=a[i+1]-b[i+1],blue=a[i+2]-b[i+2]
   if(!(r||g||blue))continue
   const l=x?i-4:i,t=y?i-4*w:i
   const edge=Math.abs(a[i]-a[l])+Math.abs(a[i+1]-a[l+1])+Math.abs(a[i+2]-a[l+2])>96||
    Math.abs(a[i]-a[t])+Math.abs(a[i+1]-a[t+1])+Math.abs(a[i+2]-a[t+2])>96
   const loss=(2*r*r+4*g*g+blue*blue)*(edge?4:1)
   const k=row+(x>>4)
   bins[k]+=loss;total+=loss;changed++
  }
 }
 for(let j=0;j<bins.length;j++)if(bins[j]>max){max=bins[j];worst=j}
 return {total,changed,bins,worst}
}
function markBox(r,w,h){
 if(!r)return null
 check(Array.isArray(r)&&r.length===4&&r.every(Number.isFinite),'Invalid region.','範囲が不正です。')
 const axis=(i,d)=>clamp((i<2?Math.floor:Math.ceil)(r[i]/CELL)*CELL,0,d)
 const [l,t,b,c]=[axis(0,w),axis(1,h),axis(2,w),axis(3,h)]
 return l<b&&t<c?[l,t,b,c]:null
}
function score(part,v){
 if(!v.bins||!v.total)return 0
 let s=v.total
 if(part.rect){
  const [x1,y1,x2,y2]=part.rect,nx=Math.ceil(part.w/CELL)
  for(let y=y1;y<y2;y+=CELL)for(let x=x1;x<x2;x+=CELL)s+=11*v.bins[(y>>4)*nx+(x>>4)]
 }
 return s*(part.boost?4:1)
}
function frontier(row){
 const list=row.slice().sort((a,b)=>a.bytes-b.bytes||a.loss-b.loss||b.q-a.q)
 const good=[]
 for(const c of list)if(!good.length||c.loss<good.at(-1).loss)good.push(c)
 return good
}
// Multiple-choice knapsack. Reserve the cheapest legal choice per image first.
// Round only additional bytes upwards. A feasible plan cannot be lost to rounding.
function allocate(rows,cap,steps=24576){
 const filtered=rows.map(frontier)
 const base=sum(filtered.map(r=>r[0].bytes)),space=cap-base
 if(space<0)return {base,ok:false}
 const richest=filtered.map(v=>v.at(-1))
 const cost=c=>sum(c.map(t=>t.bytes)),loss=c=>sum(c.map(t=>t.loss))
 if(cost(richest)<=cap)return {base,ok:true,chosen:richest,bytes:cost(richest),loss:loss(richest),step:1}
 const step=Math.max(1,Math.ceil(space/steps)),n=Math.floor(space/step)+1
 let prev=new Float64Array(n).fill(Infinity);prev[0]=0
 const path=[]
 for(const row of filtered){
  const incr=row.map(t=>Math.ceil((t.bytes-row[0].bytes)/step))
  const now=new Float64Array(n).fill(Infinity),pick=new Uint8Array(n)
  for(let j=0;j<row.length;j++){
   const d=incr[j],l=row[j].loss
   for(let k=d;k<n;k++){
    const trial=prev[k-d]+l
    if(trial<now[k]){now[k]=trial;pick[k]=j}
   }
  }
  path.push({pick,incr});prev=now
 }
 let idx=0
 for(let i=1;i<n;i++)if(prev[i]<prev[idx])idx=i
 const chosen=Array(rows.length)
 for(let i=rows.length-1;i>=0;i--){
  const {pick,incr}=path[i],j=pick[idx]
  chosen[i]=filtered[i][j];idx-=incr[j]
 }
 let free=cap-cost(chosen)
 // Reclaim unused allowance using marginal error reduction per byte.
 if(step>1)for(;;){
  let gain=0,key=-1,next
  filtered.forEach((row,j)=>{
   const old=chosen[j]
   for(const c of row){
    const delta=c.bytes-old.bytes
    if(delta<=0||delta>free)continue
    const v=(old.loss-c.loss)/delta
    if(v>gain){gain=v;key=j;next=c}
   }
  })
  if(key<0)break
  free-=next.bytes-chosen[key].bytes;chosen[key]=next
 }
 check(cost(chosen)<=cap&&idx===0,'Plan check failed.','配分の検証に失敗しました。')
 return {base,ok:true,chosen,bytes:cost(chosen),loss:loss(chosen),step}
}
function plan(parts,cap,limit,floor){
 check(parts.length&&parts.length<=100&&whole(cap,1000,200000000)&&whole(limit,1000,10000000)&&Q.includes(floor),'Enter a total of 1–200000 kB and a per-file limit of 1–10000 kB.','合計 1〜200000 kB、各画像 1〜10000 kB の整数を入力。')
 const invalid=[],minimum=[]
 const rows=parts.map((part,i)=>{
  const options=part.options.filter(c=>c.q===100||part.pin!==100&&c.q>=Math.max(part.pin,floor)).map((c,idx)=>({q:c.q,bytes:c.bytes,loss:score(part,c),value:c}))
  check(options.length>0,'No choices.','候補がありません。')
  const min=options.reduce((a,b)=>a.bytes<=b.bytes?a:b)
  minimum.push(min)
  if(min.bytes>limit)invalid.push(i)
  return options.filter(c=>c.bytes<=limit)
 })
 const base=sum(minimum.map(c=>c.bytes))
 if(invalid.length||base>cap)return {ok:false,base,bytes:base,chosen:minimum,invalid,limitMin:Math.max(...minimum.map(c=>c.bytes))}
 const result=allocate(rows,cap)
 check(result.ok,'Planner mismatch.','配分が一致しません。')
 // Compare with every common JPEG rung under the same floor and file cap.
 let common=null
 for(const q of Q){
  const v=rows.map(row=>row.find(c=>c.q===q))
  if(v.some(c=>!c))continue
  const bytes=sum(v.map(c=>c.bytes)),loss=sum(v.map(c=>c.loss))
  if(bytes<=cap&&(!common||loss<common.loss||loss===common.loss&&bytes<common.bytes))common={q,bytes,loss,chosen:v}
 }
 if(common&&(common.loss<result.loss||common.loss===result.loss&&common.bytes<result.bytes))Object.assign(result,{bytes:common.bytes,loss:common.loss,chosen:common.chosen})
 return {...result,invalid,common}
}
function natural(files){
 const collator=new Intl.Collator('en',{sensitivity:'base',numeric:true})
 return files.map((f,i)=>({f,i})).sort((a,b)=>collator.compare(a.f.name,b.f.name)||a.i-b.i).map(o=>o.f)
}
function formatCheck(b){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength)
 check(b.length>=24,'Incomplete image.','画像が途中で切れています。')
 if(d.getUint32(0)===0x89504e47&&d.getUint32(4)===0x0d0a1a0a){
  check(d.getUint32(8)===13&&d.getUint32(12)===0x49484452&&b[24]<=8,'Use 8-bit or indexed PNG.','8 ビット以下の PNG が必要です。')
  let p=8,end=false
  while(p<=b.length-12){
   const n=d.getUint32(p),t=d.getUint32(p+4)
   check(n<=b.length-p-12&&d.getUint32(p+8+n)===crc32(b,p+4,p+8+n),'PNG data or checksum error.','PNG データかチェックサムが不正です。')
   check(t!==0x6163544c,'Animated PNG is not supported.','APNG は未対応です。')
   p+=n+12
   if(t===0x49454e44){end=!n&&p===b.length;break}
  }
  check(end,'Invalid PNG ending.','PNG の末尾が不正です。')
  return {w:d.getUint32(16),h:d.getUint32(20),type:'image/png'}
 }
 check(d.getUint16(0)===0xffd8,'Choose static PNG or JPEG.','静止 PNG または JPEG を選んでください。')
 let p=2,wh=null,ended=false
 while(p<b.length-1){
  if(b[p++]!==255)break
  while(b[p]===255)p++
  const t=b[p++]
  if(t===218){ended=true;break}
  if(p>b.length-2||t===217)break
  const n=d.getUint16(p)
  if(n<2||p+n>b.length)break
  if(t===192||t===194){
   check(!wh&&n>=8&&b[p+2]===8&&[1,3].includes(b[p+7]),'Use RGB or grayscale JPEG.','RGB またはグレー JPEG を使用してください。')
   wh={h:d.getUint16(p+3),w:d.getUint16(p+5),type:'image/jpeg'}
  }
  p+=n
 }
 check(wh&&ended&&d.getUint16(b.length-2)===0xffd9,'Use a complete baseline or progressive JPEG.','標準またはプログレッシブ JPEG を確認してください。')
 return wh
}
