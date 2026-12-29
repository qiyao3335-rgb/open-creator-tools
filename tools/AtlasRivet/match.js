'use strict'
function measure(s,image){
 const top=image.h-s.y-s.h
 assert(top>=0&&s.x+s.w<=image.w,'Rectangle outside the PNG · '+s.name)
 const p=Pixels.crop(image,s.x,top,s.w,s.h)
 let l=s.w,r=-1,t=s.h,b=-1
 for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++){
  const o=(y*s.w+x)*4
  if(p[o+3]){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  else p[o]=p[o+1]=p[o+2]=0
 }
 s.blank=r<0
 if(s.blank){l=t=0;r=s.w-1;b=s.h-1}
 const width=r-l+1,height=b-t+1
 const data=Pixels.crop({rgba:p,w:s.w,h:s.h},l,t,width,height)
 const cx=l+width/2-s.w*s.px,cy=s.h-t-height/2-s.h*s.py
 const box={l,t,width,height,cx,cy}
 // Integral coverage of each cell in a 12 x 12 comparison grid. Color is premultiplied.
 const feature=new Float64Array(12*12*4)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const k=4*(y*width+x)
  if(!data[k+3])continue
  for(let j=Math.floor(y*12/height);j<Math.ceil((y+1)*12/height);j++){
   const h=Math.min((j+1)*height,(y+1)*12)-Math.max(j*height,y*12)
   for(let i=Math.floor(x*12/width);i<Math.ceil((x+1)*12/width);i++){
    const w=Math.min((i+1)*width,(x+1)*12)-Math.max(i*width,x*12)
    const a=data[k+3]*h*w/(255*width*height),q=(j*12+i)*4
    feature[q]+=data[k]*a/255;feature[q+1]+=data[k+1]*a/255;feature[q+2]+=data[k+2]*a/255;feature[q+3]+=a
   }
  }
 }
 // Compare nearby color distances and alpha coverage even when a palette changes.
 const structure=new Float64Array(12*12*3)
 for(let i=0;i<144;i++){
  const k=i*4
  const dist=d=>Math.sqrt(((feature[k]-feature[k+d])**2+(feature[k+1]-feature[k+d+1])**2+(feature[k+2]-feature[k+d+2])**2)/3)
  structure[i*3]=i%12?dist(-4):0
  structure[i*3+1]=i>=12?dist(-48):0
  structure[i*3+2]=feature[k+3]*2
 }
 Object.assign(s,{top,box,feature,structure})
 return data
}
async function sheet(src){
 const a=importer(src.meta),image=await Pixels.decode(src.png)
 const hist=new Map()
 for(const x of a.items){
  const data=measure(x,image)
  x.hash=x.box.width+'x'+x.box.height+'-'+await sha(data)
  hist.set(x.hash,(hist.get(x.hash)||0)+1)
 }
 for(const x of a.items)x.copies=hist.get(x.hash)
 return {...a,image,stamp:[await sha(src.png),await sha(src.meta)]}
}
function compareSprite(a,b){
 let diff=0,total=0
 for(let i=0;i<a.feature.length;i++){
  const x=a.feature[i],y=b.feature[i],c=i%4===3?3:1
  diff+=Math.abs(x-y)*c;total+=Math.max(x,y)*c
 }
 const dx=b.box.cx*a.ppu/b.ppu-a.box.cx,dy=b.box.cy*a.ppu/b.ppu-a.box.cy
 const rep=a.ppu!==b.ppu,offset=Math.max(Math.abs(dx),Math.abs(dy))>1e-5
 const blank=a.blank||b.blank,exact=!blank&&a.hash===b.hash
 const unique=exact&&a.copies===1&&b.copies===1
 const safe=unique&&!offset&&!rep
 const shape=(Math.min(a.box.width,b.box.width)/Math.max(a.box.width,b.box.width)+Math.min(a.box.height,b.box.height)/Math.max(a.box.height,b.box.height))/2
 let edge=0,all=0
 for(let i=0;i<a.structure.length;i++){
  const x=a.structure[i],y=b.structure[i]
  edge+=Math.abs(x-y);all+=Math.max(x,y)
 }
 const similar=blank?0:Math.max(0,1-diff/total)*.32+Math.max(0,1-edge/all)*.60+shape*.08
 const score=exact?1:similar
 const weight=(exact?4000000:0)+Math.round(10000*score)+(a.name===b.name?85:0)+(a.g===b.g&&a.id===b.id?35:0)+(!rep&&!offset?60:0)
 return {a,b,exact,safe,blank,unique,dx,dy,offset,rep,score,weight}
}
// Rectangular minimum-cost assignment. Rows are the unpinned sources, columns the free targets.
function assign(cost){
 const n=cost.length;if(!n)return []
 const m=cost[0].length
 assert(n<=m&&m<=256&&cost.every(row=>row.length===m),'Not enough free target slices.')
 const u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),back=Array(m+1)
 for(let i=1;i<=n;i++){
  p[0]=i
  const d=Array(m+1).fill(Infinity),seen=Array(m+1).fill(false)
  let j=0
  do{
   seen[j]=true
   const a=p[j]
   let low=Infinity,idx=0
   for(let k=1;k<=m;k++)if(!seen[k]){
    const c=cost[a-1][k-1]-u[a]-v[k]
    if(c<d[k]){d[k]=c;back[k]=j}
    if(d[k]<low){low=d[k];idx=k}
   }
   for(let k=0;k<=m;k++)if(seen[k]){u[p[k]]+=low;v[k]-=low}else d[k]-=low
   j=idx
  }while(p[j])
  do{const k=back[j];p[j]=p[k];j=k}while(j)
 }
 const sol=Array(n)
 for(let k=1;k<=m;k++)if(p[k])sol[p[k]-1]=k-1
 return sol
}
function resolve(m){
 const free=[],taken=new Set()
 for(const r of m.rows){
  if(!r.chosen&&!r.ok){free.push(r);continue}
  assert(r.pick&&!taken.has(r.pick.b.id),'A target cannot be pinned twice.')
  taken.add(r.pick.b.id)
 }
 const cols=m.b.items.filter(b=>!taken.has(b.id))
 const result=assign(free.map(r=>cols.map(b=>4011000-r.opts[b.i].weight)))
 free.forEach((r,i)=>r.pick=r.opts[cols[result[i]].i])
 assert(new Set(m.rows.map(r=>r.pick.b.id)).size===m.rows.length,'Conflicting assignments.')
}
function restore(m,data){
 assert(data.format==='AtlasRivet/1'&&[...m.a.stamp,...m.b.stamp].join()===data.sheets?.join()&&Array.isArray(data.pairs)&&data.pairs.length<=256,'Plan does not match both PNGs and metadata files.')
 const used=new Set(),seen=new Set()
 for(const [left,right] of data.pairs){
  assert(m.a.ids.has(left)&&m.b.ids.has(right)&&!seen.has(left)&&!used.has(right),'Invalid or duplicate saved pair.')
  seen.add(left);used.add(right)
  const r=m.by.get(left)
  if(r){r.pick=r.opts[m.b.ids.get(right).i];r.chosen=true;m.restored++}
 }
 assert(m.restored,'Saved pair list has no sources in this batch.')
}
async function create(pack){
 assert(pack.clips.length>=1&&pack.clips.length<=48&&pack.clips.reduce((n,c)=>n+c.body.length,0)<=12*MiB,'Use 1–48 .anim files, up to 12 MiB combined.')
 const names=new Set()
 const clips=pack.clips.map(c=>{
  const name=c.name.normalize('NFC').toLowerCase()
  assert(!names.has(name),'Duplicate clip filename.');names.add(name)
  try{return clip(c.body,c.name)}catch(e){throw Error(c.name+' · '+e.message)}
 })
 assert(clips.reduce((n,c)=>n+c.keys.length,0)<=20000,'Over 20,000 keys in this batch.')
 const a=await sheet(pack.a),b=await sheet(pack.b)
 const rows=[],by=new Map(),lanes=[]
 let count=0,other=0,empty=0
 for(const c of clips){
  let hits=0
  for(const lane of c.curves){
   let seen=0
   for(const k of lane.series){
    if(k.null){empty++;continue}
    if(k.g!==a.g){other++;continue}
    const s=a.ids.get(k.id)
    assert(s,c.name+' · Missing source ID '+k.id+'. Select the matching old .meta.')
    if(!by.has(s.id)){
     const opts=b.items.map(x=>compareSprite(s,x))
     const r={s,i:rows.length,opts,uses:[],ok:false,chosen:false,pick:null}
     by.set(s.id,r);rows.push(r)
    }
    const r=by.get(s.id)
    r.uses.push({c,lane,k});hits++;seen++;count++;k.r=r
   }
   if(seen)lanes.push({c,lane})
  }
  assert(hits,c.name+' · No keys reference the old sheet GUID.')
 }
 assert(rows.length<=b.items.length,'There are fewer target slices than used source IDs.')
 const m={a,b,rows,by,clips,lanes,count,other,empty,history:[],pack,restored:0}
 if(pack.plan)restore(m,JSON.parse(read(pack.plan,1)))
 resolve(m)
 return m
}
function state(m){
 let approved=0,safe=0,uses=0,changed=0,trap=0
 for(const r of m.rows){
  if(r.ok){approved++;uses+=r.uses.length}
  if(!r.ok&&r.pick.safe)safe++
  if(r.pick.b.id!==r.s.id||r.s.g!==r.pick.b.g)changed+=r.uses.length
  const alt=m.b.names.get(r.s.name)
  if(alt&&alt.hash!==r.s.hash)trap+=r.uses.length
 }
 return {approved,safe,uses,changed,trap,ready:approved===m.rows.length}
}
function act(m,mode,i=0,j=-1){
 const r=m.rows[i]
 if(mode==='undo'){
  const a=m.history.pop()
  if(!a)return
  m.rows.forEach((x,z)=>{const [k,hold,ok]=a[z];x.pick=x.opts[k];x.chosen=hold;x.ok=ok})
  return
 }
 if(mode==='pick')assert(r.opts[j]&&!m.rows.some(x=>x!==r&&(x.chosen||x.ok)&&x.pick.b.i===j),'Release that target first.')
 if(mode==='many')assert(state(m).safe,'No eligible pairs.')
 m.history.push(m.rows.map(x=>[x.pick.b.i,x.chosen,x.ok]))
 if(m.history.length>64)m.history.shift()
 if(mode==='pick'){r.chosen=true;r.ok=false;r.pick=r.opts[j]}
 else if(mode==='release'){r.ok=r.chosen=false}
 else if(mode==='approve')r.ok=true
 else if(mode==='many'){for(const x of m.rows)if(x.pick.safe)x.ok=true}
 else throw Error('Unknown operation.')
 resolve(m)
}
