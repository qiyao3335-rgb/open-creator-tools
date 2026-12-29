'use strict';
const Media=(()=>{
 const MB=1048576,LIMIT=32*MB;
 const abort=(code,detail='')=>{throw Object.assign(new Error(code),{code,detail:String(detail).slice(0,190)})};
 const expect=(v,code,detail)=>{if(!v)abort(code,detail)};
 const int=(v,a=0,b=0xffffffff)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
 const ascii=(a,p,n)=>String.fromCharCode(...a.subarray(p,p+n));
 const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 function join(...chunks){
  const size=chunks.reduce((n,c)=>n+c.length,0),a=new Uint8Array(size);let p=0;
  for(const c of chunks){a.set(c,p);p+=c.length}return a
 }
 function safe(name,ext){
  return typeof name==='string'&&name.length>ext.length&&name.length<=118&&name===name.trim()
   &&!/^[ .]|[\\/:*?"<>|\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(name)
   &&!/^(con|aux|prn|nul|com[1-9¹²³]|lpt[1-9¹²³])\s*\./i.test(name)&&name.toLowerCase().endsWith(ext)
 }
 const stem=name=>name.slice(0,-4).normalize('NFC').toLowerCase();
 // Ogg uses a forward CRC, unlike the ZIP container.
 const tab=Uint32Array.from({length:256},(_,v)=>{
  let r=v<<24;for(let k=0;k<8;k++)r=(r<<1)^((r>>>31)?0x04c11db7:0);return r>>>0
 });
 function check(page){
  let r=0;for(let j=0;j<page.length;j++){
   const val=j>=22&&j<26?0:page[j];
   r=(r<<8)^tab[(r>>>24)^val]
  }
  return r>>>0
 }
 const fixed=(kind,a)=>a.length>=7&&a[0]===kind&&ascii(a,1,6)==='vorbis';
 function header(old,packets){
  const lace=[];for(const packet of packets){
   const n=packet.length;for(let k=0;k<Math.floor(n/255);k++)lace.push(255);lace.push(n%255)
  }
  expect(lace.length<=255,'largeHeader');
  const bytes=join(old.subarray(0,26),Uint8Array.of(lace.length,...lace),...packets);
  view(bytes).setUint32(22,check(bytes),true);return bytes
 }
 function meta(data){
  const dv=view(data);let pos=7;
  function word(){expect(pos+4<=data.length,'meta');const n=dv.getUint32(pos,true);pos+=4;return n}
  function field(){const n=word();expect(n<=data.length-pos,'meta');const item=data.subarray(pos,pos+n);pos+=n;return item}
  const vendor=field(),n=word(),rows=[],other=[],fields=[];
  expect(n<=1024,'largeHeader');
  const decode=b=>{try{return decoder.decode(b)}catch{abort('meta')}};
  expect(!/LOOP(?:START|LENGTH|END)/.test(decode(vendor)),'embedded');
  for(let j=0;j<n;j++){
   const bytes=field(),s=decode(bytes),i=s.indexOf('=');
   expect(i>0&&/^[\x20-\x3c\x3e-\x7d]+$/.test(s.slice(0,i)),'meta');
   const key=s.slice(0,i),value=s.slice(i+1),tag=key.trim().toUpperCase();
   const match=/^LOOP(?:[ _-]?)(START|LENGTH|END)$/.exec(tag);
   if(match)fields.push({key,part:match[1],value});
   else{expect(!/LOOP(?:START|LENGTH|END)/.test(s),'embedded');other.push(bytes)}
   rows.push(bytes)
  }
  expect(pos<data.length&&data[pos]===1&&data.subarray(pos+1).every(x=>x===0),'meta');
  return {vendor,rows,other,fields}
 }
 function inspect(fields,total){
  const bad=why=>({state:'invalid',why,interval:null});
  if(!fields.length)return {state:'missing',why:'noTags',interval:null};
  const parts=new Map();let canonical=true;
  for(const f of fields){
   if(parts.has(f.part))return bad('duplicate');
   if(!/^\d{1,10}$/.test(f.value.trim())||!int(Number(f.value)))return bad('notNumber');
   parts.set(f.part,+f.value);
   canonical&&=f.key==='LOOP'+f.part&&f.value===String(+f.value)
  }
  if(!parts.has('START')||!parts.has('LENGTH')&&!parts.has('END'))return bad('partial');
  const a=parts.get('START'),e=parts.has('LENGTH')?a+parts.get('LENGTH'):parts.get('END');
  if(parts.has('END')&&parts.get('END')!==e)return bad('conflict');
  if(!int(a,0,total-1)||!int(e,a+1,total))return bad('outside');
  canonical&&=!parts.has('END');
  return {state:canonical?'clean':'alternate',why:canonical?'readable':parts.has('END')?'endTag':'aliases',interval:[a,e]}
 }
 function parse(name,b){
  expect(safe(name,'.ogg'),'oggName',name);
  expect(b instanceof Uint8Array&&b.length<=LIMIT&&b.length>=58,'size',name);
  const dv=view(b),u=p=>dv.getUint32(p,true);
  let pos=0,seq=0,serial=null,expectCont=false,finished=false,last=-1,audioAt=0,audioPackets=0;
  const packets=[],heads=[];
  while(pos<b.length){
   expect(!finished,'chain');expect(pos+27<=b.length&&ascii(b,pos,4)==='OggS'&&b[pos+4]===0,'container');
   const flag=b[pos+5],count=b[pos+26],p=pos+27+count;
   expect(count>0&&p<=b.length&&flag<8,'container');
   if(seq===0)serial=u(pos+14);
   expect(u(pos+14)===serial&&u(pos+18)===seq&&!!(flag&2)===(seq===0),'chain');
   expect(!!(flag&1)===expectCont,'continuation');
   let n=0,ends=0;
   for(let i=pos+27;i<p;i++){n+=b[i];if(b[i]<255)ends++}
   const stop=p+n;expect(stop<=b.length,'truncated');
   const page=b.subarray(pos,stop);
   expect(check(page)===u(pos+22),'crc',seq);
   const lo=u(pos+6),hi=u(pos+10);finished=!!(flag&4);
   const tail=b[p-1]===255;
   if(packets.length<3){
    expect(!finished&&!tail&&lo===0&&hi===0&&ends>0,'largeHeader');
    expect(seq>0?packets.length+ends<=3:ends===1&&n===30,'format');
    heads.push(page);let start=p,cur=p;
    for(let i=pos+27;i<p;i++){
     cur+=b[i];if(b[i]!==255){
      const packet=b.subarray(start,cur);
      expect(fixed(1+packets.length*2,packet),packets.length?'meta':'format');
      packets.push(packet);start=cur
     }
    }
    if(packets.length===3)audioAt=stop
   }else{
    if(ends){expect(hi===0&&lo>=last,'granule');last=lo}
    else expect(hi===0xffffffff&&lo===0xffffffff,'granule');
    let first=!expectCont,cur=p;
    for(let i=pos+27;i<p;i++){
     if(first)expect(b[i]>0&&!(b[cur]&1),'packet');
     cur+=b[i];first=b[i]<255
    }
    audioPackets+=ends
   }
   expectCont=tail;pos=stop;seq++;expect(seq<=65536,'size')
  }
  expect(finished&&!expectCont&&audioPackets>=2&&last>0&&packets.length===3,'truncated');
  const [id,comment,setup]=packets,rate=view(id).getUint32(12,true),channels=id[11];
  expect(view(id).getUint32(7,true)===0&&id[29]===1&&setup.length>12,'format');
  const a=id[28]&15,z=id[28]>>>4;
  expect(a>=6&&z>=a&&z<=13&&int(rate,8000,96000)&&(channels===1||channels===2),'codec');
  expect(last<=rate*1200,'duration');
  const tags=meta(comment),report=inspect(tags.fields,last);
  // An engine scanning raw decimal bytes can absorb a digit from the next little-endian
  // field length. Flag this even when a structured Vorbis comment reader sees valid data.
  if(report.state==='clean'){
   const flat=new TextDecoder('windows-1252').decode(comment);
   const start=Number(flat.match(/LOOPSTART=([0-9]+)/)?.[1]),length=Number(flat.match(/LOOPLENGTH=([0-9]+)/)?.[1]);
   if(start!==report.interval[0]||start+length!==report.interval[1]){
    report.state='alternate';report.why='adjacent'
   }
  }
  return {name,b,heads,id,comment,setup,rate,channels,total:last,audioAt,tags,serial,seq,audioPackets,...report}
 }
 function encodeComment(tags,range){
  // Keep decimal fields last, adjacent, and separated by a short non-digit length.
  const fields=[...tags.other,utf.encode('LOOPSTART='+range[0]),utf.encode('LOOPLENGTH='+(range[1]-range[0]))];
  expect(fields.length<=1024,'largeHeader');
  function word(n){const b=new Uint8Array(4);view(b).setUint32(0,n,true);return b}
  return join(Uint8Array.of(3),utf.encode('vorbis'),word(tags.vendor.length),tags.vendor,word(fields.length),
   ...fields.flatMap(b=>[word(b.length),b]),Uint8Array.of(1))
 }
 function validate(d,r){return Array.isArray(r)&&r.length===2&&int(r[0],0,d.total-1)&&int(r[1],r[0]+1,d.total)}
 function patch(d,range){
  expect(validate(d,range),'range');
  const comment=encodeComment(d.tags,range);
  const modified=header(d.heads[1],d.heads.length===2?[comment,d.setup]:[comment]);
  const b=join(d.heads[0],modified,...d.heads.slice(2),d.b.subarray(d.audioAt));
  const test=parse(d.name,b);
  expect(test.state==='clean'&&equal(test.interval,range)&&equal(d.id,test.id)&&equal(d.setup,test.setup)&&
    equal(d.tags.vendor,test.tags.vendor)&&test.tags.other.length===d.tags.other.length&&d.tags.other.every((x,i)=>equal(x,test.tags.other[i]))&&
    equal(d.b.subarray(d.audioAt),test.b.subarray(test.audioAt)),'mismatch');
  return b
 }
 function wav(name,b){
  expect(safe(name,'.wav')&&b instanceof Uint8Array&&b.length>=44&&b.length<=128*MB,'wavName');
  const dv=view(b),u=p=>dv.getUint32(p,true),v=p=>dv.getUint16(p,true);
  expect(ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WAVE'&&u(4)===b.length-8,'wav');
  let at=12,fmt=0,smpl=0,bytes=0;
  while(at+8<=b.length){
   const key=ascii(b,at,4),n=u(at+4);at+=8;expect(n<=b.length-at,'wav');
   if(key==='fmt '){expect(!fmt&&n>=16,'wav');fmt=at}
   if(key==='data'){expect(!bytes&&n>0,'wav');bytes=n}
   if(key==='smpl'){expect(!smpl&&n>=60,'smpl');smpl=at}
   at+=n+(n&1)
  }
  expect(at===b.length&&fmt&&bytes,'wav');expect(smpl,'smpl');
  const rate=u(fmt+4),channels=v(fmt+2),bits=v(fmt+14),stride=v(fmt+12),total=bytes/stride;
  expect(v(fmt)===1&&int(rate,8000,192000)&&[1,2].includes(channels)&&[8,16,24,32].includes(bits)&&stride===channels*bits/8&&u(fmt+8)===rate*stride&&int(total,1),'wav');
  const range=[u(smpl+44),u(smpl+48)+1];
  expect(u(smpl+28)===1&&u(smpl+40)===0&&u(smpl+52)===0&&u(smpl+56)===0&&validate({total},range),'smpl');
  return {name,rate,total,range,kind:'WAV'}
 }
 return {MB,LIMIT,parse,patch,inspect,wav,expect,int,abort,equal,validate,stem,safe,join,check,header}
})();

