'use strict';
const Intake=(()=>{
 const Mi=1048576,utf8=new TextDecoder('utf-8',{fatal:true}),wide=new TextDecoder('utf-16be',{fatal:true});
 function need(ok,why='format'){if(!ok)throw new Error(why)}
 const canon=s=>s.trim().normalize('NFC').toLowerCase().replace(/\s+/gu,' ');
 const safe=s=>s&&s.length<=256&&!/[\0-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(s);
 function readText(b){try{return utf8.decode(b)}catch{throw Error('utf8')}}
 // Offsets stay inside the relevant table. Font programs and outlines are never run.
 function lens(u){
  const d=new DataView(u.buffer,u.byteOffset,u.byteLength),n=u.byteLength;
  const ck=(x,l)=>need(x>=0&&l>=0&&x<=n-l,'table');
  return {n,b:(x,l)=>{ck(x,l);return u.subarray(x,x+l)},u16:x=>{ck(x,2);return d.getUint16(x)},u32:x=>{ck(x,4);return d.getUint32(x)},i16:x=>{ck(x,2);return d.getInt16(x)}}
 }
 function mapping(cm,count){
  const n=cm.u16(2);need(cm.u16(0)===0&&n>0&&n<=128,'cmap');
  let choice=null;
  for(let i=0;i<n;i++){
   const p=4+8*i,plat=cm.u16(p),enc=cm.u16(p+2),off=cm.u32(p+4),fmt=cm.u16(off);
   if(!(plat===0||plat===3&&(enc===10||enc===1))||![4,12].includes(fmt))continue;
   const rank=fmt*10+Number(plat===3);if(!choice||rank>choice.rank)choice={off,fmt,rank}
  }
  need(choice,'cmap');const {off,fmt}=choice,t=lens(cm.b(off,cm[fmt===4?'u16':'u32'](off+(fmt===4?2:4))));
  const m=fmt===4?t.u16(6)/2:t.u32(12);need(m>0&&Number.isInteger(m)&&m<=(fmt===4?8190:200000),'cmap');
  const start=i=>fmt===4?t.u16(16+2*m+2*i):t.u32(16+12*i),end=i=>fmt===4?t.u16(14+2*i):t.u32(20+12*i);
  let last=-1;
  for(let i=0;i<m;i++){
   const a=start(i),b=end(i);need(a>last&&b>=a&&b<=0x10ffff,'cmap');last=b;
   if(fmt===4){const k=16+6*m+2*i,r=t.u16(k);if(r)need(!(r%2)&&k+r>=16+8*m&&k+r+(b-a)*2<t.n-1,'cmap')}
   else need(t.u32(24+12*i)+(b-a)<count,'cmap')
  }
  return cp=>{
   let l=0,r=m;while(l<r){const i=(l+r)>>>1;if(end(i)<cp)l=i+1;else r=i}
   if(l===m||cp<start(l))return 0;
   if(fmt===12)return t.u32(24+12*l)+cp-start(l);
   const k=16+6*m+2*l,delta=t.i16(16+4*m+2*l),range=t.u16(k);
   const v=range?t.u16(k+range+2*(cp-start(l))):cp;
   const id=range&&!v?0:(v+delta)&65535;need(id<count,'cmap');return id
  }
 }
 // Table offsets in a collection are absolute, including tables shared by faces.
 // Check the directories before decoding names. Tables can precede a later face.
 function collection(bytes,remaining){
  const b=lens(bytes),version=b.u32(4),count=b.u32(8)
  need(version===65536||version===131072,'collection')
  need(count&&count<=128&&count<=remaining,'faces')
  const last=12+4*count,header=last+(version===131072?12:0)
  need(header<=b.n,'collection')
  let limit=b.n
  if(version===131072){
   const tag=b.u32(last),size=b.u32(last+4),offset=b.u32(last+8)
   if(tag||size||offset){
    need(tag===0x44534947&&offset>=header&&size>0&&offset+size===b.n,'collection')
    limit=offset
   }
  }
  const dirs=[],ranges=[]
  for(let i=0;i<count;i++){
   const pos=b.u32(12+4*i)
   need(pos>=header&&pos%4===0&&pos+12<=limit,'collection')
   const n=b.u16(pos+4),end=pos+12+16*n
   need(n>=6&&n<=256&&end<=limit,'collection')
   dirs.push(pos);ranges.push({p:pos,end,table:false})
   for(let j=0;j<n;j++){
    const q=pos+12+16*j,p=b.u32(q+8),len=b.u32(q+12)
    need(p>=header&&p%4===0&&p+len<=limit,'collection')
    if(len)ranges.push({p,end:p+len,table:true})
   }
  }
  ranges.sort((a,b)=>a.p-b.p||b.end-a.end)
  for(let i=1;i<ranges.length;i++){
   const a=ranges[i-1],v=ranges[i]
   need(a.end<=v.p||a.table&&v.table&&a.p===v.p&&a.end===v.end,'collection')
  }
  return dirs
 }
 function faces(bytes,file,remaining=128,budget={names:0,chars:0}){
  const multi=bytes.length>=4&&lens(bytes).u32(0)===0x74746366
  need(multi||!/[.](ttc|otc)$/i.test(file),'collection')
  need(bytes.length<=(multi?128:32)*Mi,'size')
  need(remaining>0,'faces')
  const dirs=multi?collection(bytes,remaining):[0]
  const result=dirs.map((pos,index)=>{
   const face=font(bytes,file,pos,budget)
   face.faceIndex=index;face.faceCount=dirs.length;face.collection=multi
   return face
  })
  return result
 }
 const faceLabel=f=>f.file+(f.collection?' [#'+f.faceIndex+']':'')
 function font(bytes,file,dir=0,budget={names:0,chars:0}){
  need(bytes.length<=(dir?128:32)*Mi,'size');
  const b=lens(bytes),n=b.u16(dir+4),tables=new Map();
  need([65536,0x4f54544f].includes(b.u32(dir))&&n>=6&&n<=256,'font');
  for(let i=0;i<n;i++){
   const pos=dir+12+16*i,key=String.fromCharCode(...b.b(pos,4)),off=b.u32(pos+8),len=b.u32(pos+12);
   need(!tables.has(key)&&(dir!==0||off>=12+16*n),'table');tables.set(key,lens(b.b(off,len)))
  }
  const get=k=>{need(tables.has(k),'table');return tables.get(k)};
  need(!tables.has('fvar'),'variable');
  const names=get('name'),nrec=names.u16(2),base=names.u16(4);
  need(nrec<=4096&&base>=6+12*nrec,'name');
  const primary=new Map(),aliases=new Map();
  for(let i=0;i<nrec;i++){
   const p=6+12*i,plat=names.u16(p),kind=names.u16(p+6);
   if(![0,3].includes(plat)||![1,4,6,16].includes(kind))continue;
   const len=names.u16(p+8);if(!len||len>512||len%2)continue;
   need((budget.names+=len)<=8388608,'limit')
   let name;try{name=wide.decode(names.b(base+names.u16(p+10),len)).trim()}catch{continue}
   if(safe(name))(kind===1||kind===16?primary:aliases).set(canon(name),name)
  }
  need(primary.size,'name');
  const os=get('OS/2'),weight=os.u16(4),flags=os.u16(62),italic=!!(flags&513),upm=get('head').u16(18);
  const count=get('maxp').u16(4),m=get('hhea').u16(34),h=get('hmtx');
  need(weight>=1&&weight<=1000&&upm>=16&&upm<=16384&&m>0&&m<=count&&h.n>=m*4+2*(count-m),'metrics');
  const cmap=get('cmap');need((budget.chars+=cmap.n)<=67108864,'limit')
  const glyph=mapping(cmap,count);
  return {primary,aliases,weight,italic,file,upm,count,name:primary.values().next().value,lookup(cp){
    const gid=glyph(cp);if(!gid)return null;
    const w=h.u16(Math.min(m-1,gid)*4);
    return {gid,w,upm}
  }}
 }
 // Cross-checked against the installed FFmpeg subtitles filter with identical
 // attached font bytes. This is a filter compatibility hint, not MIME validation.
 const observed=new Set(['application/x-truetype-font','font/sfnt','font/ttf','font/otf','application/font-sfnt','application/vnd.ms-opentype','application/x-font-ttf','font/woff','font/woff2','application/font-woff'])
 // Read element headers by range and jump past whole clusters, never copy video streams.
 async function attachments(f,accept,stop=()=>false){
  const total=f.size;need(Number.isSafeInteger(total)&&total>=12&&total<=1024**4,'mkv');
  let offset=-1,buf=new Uint8Array(),visits=0,loaded=0;
  async function block(p,len){
   need(p>=0&&p+len<=total,'mkv');need(!stop(),'stop');
   const data=new Uint8Array(await f.slice(p,p+len).arrayBuffer());need(data.length===len,'read');loaded+=len;return data
  }
  function vint(pos,id){
   let flag=128,len=1;const b=buf[pos];need(b,'mkv');
   while(!(b&flag)){flag>>=1;len++}
   need(len<=(id?4:8)&&pos+len<=buf.length,'mkv');
   let v=id?b:b&(flag-1),all=!id&&v===flag-1;
   for(let k=1;k<len;k++){v=v*256+buf[pos+k];all=all&&buf[pos+k]===255}
   need(all||Number.isSafeInteger(v),'mkv');return [all?-1:v,len]
  }
  async function head(p,end,outer=false){
   need(++visits<=150000&&p<end,'mkv');
   if(offset<0||p<offset||p+Math.min(12,end-p)>offset+buf.length){
    offset=p;buf=await block(p,Math.min(1024,total-p))
   }
   const [id,a]=vint(p-offset,true),[len,b]=vint(p-offset+a,false),data=p+a+b;
   need(len>=0||(outer&&id===0x18538067),'unknownSize');
   const next=len<0?end:data+len;need(next>p&&data<=next&&next<=end,'mkv');return {id,data,len:next-data,next}
  }
  const first=await head(0,total);need(first.id===0x1a45dfa3,'mkv');
  let segment=null,found=0,containers=0;
  for(let p=first.next;p<total;){
   const a=await head(p,total,true);p=a.next;
   if(a.id===0x18538067){need(!segment,'mkv');segment=a}
   else need(a.id===0xec||a.id===0xbf,'mkv')
  }
  need(segment,'mkv');
  for(let p=segment.data;p<segment.next;){
   const a=await head(p,segment.next);p=a.next;
   if(a.id!==0x1941a469)continue;
   for(let q=a.data;q<a.next;){
    const b=await head(q,a.next);q=b.next;if(b.id!==0x61a7)continue;
    need(++containers<=512,'limit');let name='',mime='',slot=null;
    for(let r=b.data;r<b.next;){
     const c=await head(r,b.next);r=c.next;
     if(c.id===0x465c){need(!slot,'mkv');slot=c}
     if(c.id===0x466e||c.id===0x4660){
      need(c.len<=2048,'mkv');const str=readText(await block(c.data,c.len)).replace(/\0+$/,'');
      if(c.id===0x466e)name=str;else mime=str
     }
    }
    need(slot&&name,'mkv');
    if(!/\.(?:ttf|otf|ttc|otc|woff2?)$/i.test(name)&&!/font|opentype|truetype/i.test(mime))continue;
    need(safe(name),'name');found++;
    await accept(name,slot.len,()=>block(slot.data,slot.len),mime)
   }
  }
  return {found,loaded,containers}
 }
 async function pack(list,stop=()=>false){
  need(list.length>0&&list.length<=128,'count');
  const files=[],index=new Map(),budget={names:0,chars:0};let sources=0,size=0,source='files',bytesRead=0;
  async function accept(name,n,load,mime=null){
   need(!stop(),'stop');need(++sources<=128&&safe(name)&&n>0&&n<=(/\.(?:ttf|otf)$/i.test(name)?32:128)*Mi&&(size+=n)<=128*Mi,'size');
   const bytes=await load();need(bytes.length===n,'read');need(!stop(),'stop')
   for(const face of faces(bytes,name,128-files.length,budget)){
    face.sourceIndex=sources
    face.mime=mime===null?'':safe(mime)?mime:'(missing or invalid)'
    face.mimeRisk=mime!==null&&!observed.has(mime.toLowerCase())
    files.push(face)
    for(const key of new Set([...face.primary.keys(),...face.aliases.keys()])){
     if(!index.has(key))index.set(key,[]);index.get(key).push(face)
    }
   }
  }
  if(list.length===1&&/\.mk[vs]$/i.test(list[0].name)){
   const info=await attachments(list[0],accept,stop);source='mkv';bytesRead=info.loaded
  }else{
   for(const file of list){need(/\.(ttf|otf|ttc|otc)$/i.test(file.name),'kind');await accept(file.name,file.size,async()=>new Uint8Array(await file.arrayBuffer()))}
   bytesRead=size
  }
  return {files,index,size,source,bytesRead,sources}
 }
 return {canon,safe,readText,need,font,faces,faceLabel,attachments,pack}
})();
