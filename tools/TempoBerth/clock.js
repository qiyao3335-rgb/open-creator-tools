'use strict';
const utf=new TextEncoder(), decode=new TextDecoder('utf-8'), maxBytes=5242880, maxEvents=80000, maxTick=2147483647;
function guard(ok,why){if(!ok)throw new Error(why)}
const u16=n=>[n>>8&255,n&255],u32=n=>[...u16(n>>>16),...u16(n)];
function vlq(n){
 guard(Number.isSafeInteger(n)&&n>=0&&n<268435456,'A delta needs more than four bytes. Shorten the gap or use a lower PPQ.');
 const v=[n&127];while(n>>>=7)v.unshift((n&127)|128);return v
}
function encodeMidi(pp,tracks){
 const out=[...utf.encode('MThd'),...u32(6),...u16(tracks.length>1?1:0),...u16(tracks.length),...u16(pp)];
 for(const rows of tracks){
  const a=[];let last=0;
  for(const {t,b} of rows){
   a.push(...vlq(t-last));last=t;
   if(b[0]===255){a.push(255,b[1],...vlq(b.length-2));for(let j=2;j<b.length;j++)a.push(b[j])}
   else a.push(...b)
  }
  out.push(...utf.encode('MTrk'),...u32(a.length));for(const x of a)out.push(x)
 }
 return Uint8Array.from(out)
}
const tempoMsg=u=>[255,81,...u32(u).slice(1)],tempoValue=b=>65536*b[2]+256*b[3]+b[4],meta=(e,k)=>e.b[0]===255&&e.b[1]===k;
function parse(a){
 guard(a instanceof Uint8Array&&a.length<=maxBytes,'Choose a .mid file up to 5 MiB.');
 let p=0,end=a.length,count=0;const tracks=[],changes=[];
 function byte(){guard(p<end,'Truncated MIDI event or chunk.');return a[p++]}
 function num(n){let x=0;while(n--)x=x*256+byte();return x}
 function value(){let n=0;for(let i=0;i<4;i++){const x=byte();n=n*128+(x&127);if(x<128)return n}throw Error('Invalid variable-length value.')}
 guard(num(4)===0x4d546864&&num(4)===6,'Expected a standard MIDI file with a six-byte header.');
 const fmt=num(2),n=num(2),pp=num(2);
 guard((fmt===0&&n===1||fmt===1&&n>=1)&&n<=128,'Use format 0 or 1 with up to 128 tracks.');
 guard(pp>0&&pp<32768,'Use positive PPQ timing. SMPTE division is unsupported.');
 for(let i=0;i<n;i++){
  guard(num(4)===0x4d54726b,'Missing MTrk chunk.');const length=num(4);end=p+length;guard(end<=a.length,'Track data is incomplete.');
  let t=0,run=0,done=false;const rows=[],channels=new Set();let name='';
  while(p<end){
   guard(++count<=maxEvents,'Over 80,000 events in one file.');t+=value();guard(t<=maxTick,'Track time is too long.');
   let op=byte(),b;
   if(op<128){guard(run,'Invalid running status.');p--;op=run}
   if(op<240){
    run=op;channels.add((op&15)+1);b=[op];const len=(op>>4)===12||(op>>4)===13?1:2;
    for(let j=0;j<len;j++){const d=byte();guard(d<128,'Invalid channel data byte.');b.push(d)}
    b=Uint8Array.from(b)
   }else{
    run=0;guard(op===255,'SysEx and system messages are unsupported. Export a plain MIDI copy.');
    const k=byte(),l=value();guard(k<128&&p+l<=end,'Invalid meta event length or type.');
    const sizes={0:2,32:1,33:1,47:0,81:3,88:4,89:2};
    guard(sizes[k]===undefined||sizes[k]===l,'Invalid meta event size.');
    guard(k!==84&&k!==127,'SMPTE offsets and sequencer-specific data are unsupported.');
    guard(k===0||k>=1&&k<=9||sizes[k]!==undefined,'Unsupported meta event 0x'+k.toString(16)+'.');
    b=new Uint8Array(l+2);b.set([255,k]);b.set(a.subarray(p,p+l),2);p+=l;
    if(k===3&&!name)name=decode.decode(b.subarray(2,98)).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
    if(k===47){guard(p===end,'Data after End of Track.');done=true}
    if(k===88)guard(b[2]>0&&b[3]<=7&&b[4]&&b[5],'Invalid or unsupported meter.');
    if(k===89)guard((b[2]<=7||b[2]>=249)&&b[3]<=1,'Invalid key signature.');
    if(k===32)guard(b[2]<16,'Invalid channel prefix.');
    if(k===81){
     guard(i===0,'Tempo events must be in the first track.');const u=tempoValue(b);guard(u>0,'Tempo must be positive.');
     let prev=changes.at(-1);guard(!prev||prev.t!==t||prev.u===u,'Conflicting tempos at one tick.');
     if(!prev||prev.t!==t)changes.push({t,u})
    }
   }
   rows.push({t,b})
  }
  guard(done,'Missing End of Track.');tracks.push({rows,name:name||'Track '+(i+1),channels:[...channels].sort((a,b)=>a-b)});end=a.length
 }
 guard(p===end,'Unexpected data after final track.');
 const explicit=changes.length,usesDefault=changes[0]?.t!==0;if(usesDefault)changes.unshift({t:0,u:500000});
 return {pp,tracks,changes,explicit,usesDefault,fmt,count}
}
function clock(changes){
 let area=0n;
 const nodes=changes.map(({t,u},i)=>{if(i){const last=changes[i-1];area+=BigInt(t-last.t)*BigInt(last.u)}return {t,u,area}});
 function find(earlier){let l=0,h=nodes.length;while(l+1<h){let m=(l+h)>>1;if(earlier(nodes[m]))l=m;else h=m}return nodes[l]}
 return {at(t){const x=find(y=>y.t<=t);return x.area+BigInt(t-x.t)*BigInt(x.u)},
 // Integral at the original beat, including hypothetical beats beyond the written end.
 atBeat(t,pp,base){
  const a=t*pp,x=find(y=>y.t*base<=a)
  return x.area*BigInt(base)+BigInt(a-x.t*base)*BigInt(x.u)
 },
 // Exact, unrounded destination in quarters for a source time a/base (microseconds).
 locate(a,pp,base){
  const t=a*BigInt(pp),d=BigInt(base),x=find(y=>y.area*d<=t),u=BigInt(x.u)
  return {n:BigInt(x.t)*d*u+t-x.area*d,d:d*u*BigInt(pp),u}
 }}
}
function fixed(value){
 guard(/^\d{1,3}(?:\.\d{1,3})?$/.test(value)&&+value>=4&&+value<=999,'Enter 4–999 quarter notes/min with up to three decimals.');
 return {pp:1,explicit:1,changes:[{t:0,u:Math.round(60000000/Number(value))}]}
}
function gcd(a,b){while(b)[a,b]=[b,a%b];return a}
function links(src,i){
 const group=new Set([i]),cs=new Set(src.tracks[i].channels);
 for(let before=-1;before!==group.size;){
  before=group.size;
  src.tracks.forEach((a,j)=>{if(!group.has(j)&&a.channels.some(c=>cs.has(c))){group.add(j);a.channels.forEach(c=>cs.add(c))}})
 }
 return [...group]
}
const isGrid=e=>meta(e,88)||meta(e,89),isEnd=e=>meta(e,47);
function label(e){
 const [op,k,v]=e.b;
 if(op===255)return ({0:'Sequence',1:'Text',2:'Copyright',3:'Name',4:'Instrument',5:'Lyric',6:'Marker',7:'Cue',8:'Program name',9:'Device',32:'Channel prefix',33:'Port',47:'End',81:'Tempo',88:'Meter',89:'Key'})[k];
 return ['Note off','Note '+(v?'on':'off'),'Aftertouch','CC','Program','Pressure','Bend'][(op>>4)-8]+' '+k+(v===undefined?'':' · '+v)+' / ch '+((op&15)+1)
}
// Try the previous successful resolutions first, then include the intervening multiples.
// Rechecking the most recent blocking positions keeps dense files economical.
function resolveGrid(base,positions,tol,exact){
 const cap=Math.floor(32767/base),steps=new Set()
 if(exact)steps.add(1)
 else{
  for(let k=1;k<cap;k*=2)steps.add(k)
  steps.add(cap)
  for(let k=1;k<cap;k++)steps.add(k)
 }
 let problem='',pivot=-1
 const ticks=new Float64Array(positions.length)
 for(const step of steps){
  const pp=base*step,p=BigInt(pp)
  const place=i=>{
   const {n,d,u}=positions[i],num=n*p
   const r=(2n*num+d)/(2n*d)
   const delta=(r*d-num)*u
   if(r>2147483647n)return 'Output time exceeds the supported range.'
   if((delta<0n?-delta:delta)>tol*p*d)return 'Time rounding exceeds the selected tolerance.'
   ticks[i]=Number(r)
   if(i>0&&ticks[i]<=ticks[i-1])return 'Two distinct time positions would merge.'
   return ''
  }
  if(pivot>=0){
   // A pivot and its predecessor must be evaluated with this PPQ, never stale ticks.
   if(pivot>0){
    const x=positions[pivot-1];ticks[pivot-1]=Number((2n*x.n*p+x.d)/(2n*x.d))
   }
   problem=place(pivot)
   if(problem)continue
  }
  problem=''
  for(let i=0;i<positions.length;i++){
   problem=place(i)
   if(problem){pivot=i;break}
  }
  if(!problem)return {ticks,pp}
 }
 throw Error(problem+(exact?' Try Auto or a different PPQ.':' Try a compatible tempo or another tolerance.'))
}
function convert(src,target,locks,budget=1,request=0){
 guard(locks.length===src.tracks.length&&locks.every(x=>typeof x==='boolean'),'Choose a clock for every track.')
 guard(target.explicit>0,'The reference has no tempo events. Choose a fixed tempo.')
 guard(Number.isInteger(request)&&request>=0&&request<=32767,'Use 1 to 32767 ticks per quarter, or choose Auto.')
 guard(Number.isFinite(budget)&&budget>=0&&budget<=1000,'Invalid timing tolerance.')
 const channels=new Map()
 src.tracks.forEach((x,i)=>x.channels.forEach(c=>{guard(!channels.has(c)||channels.get(c)===locks[i],'Tracks using one channel must move together.');channels.set(c,locks[i])}))
 const source=clock(src.changes),full=clock(target.changes)
 const raw=src.tracks.map((tr,i)=>tr.rows.filter(e=>!meta(e,81)).map(e=>({e,i,time:locks[i]&&!isGrid(e),area:source.at(e.t)})))
 const unique=[...new Set(raw.flat().filter(x=>x.time).map(x=>x.e.t))].sort((a,b)=>a-b)
 const positions=unique.map(t=>full.locate(source.at(t),target.pp,src.pp))
 const far=positions.at(-1)||{n:0n,d:1n}
 let beatEnd=0,gridBase=1
 const lcm=(a,b)=>a/gcd(a,b)*b
 for(const rows of raw)for(const {e,time} of rows)if(!time){
  beatEnd=Math.max(beatEnd,e.t)
  gridBase=lcm(gridBase,src.pp/gcd(src.pp,e.t))
 }
 // Omitted points cannot affect timing at any live position. Compare rational endpoints.
 const active=target.changes.filter(({t})=>t*src.pp<=beatEnd*target.pp||BigInt(t)*far.d<=far.n*BigInt(target.pp))
 let tempoBase=1
 for(const {t} of active)tempoBase=lcm(tempoBase,target.pp/gcd(target.pp,t))
 const minimum=lcm(tempoBase,gridBase)
 guard(minimum<=32767,'Cannot represent both grids exactly at MIDI resolution. Use another reference or fixed BPM.')
 let base=lcm(src.pp,tempoBase)
 if(base>32767)base=minimum
 if(request){
  guard(request%tempoBase===0,'Reference tempo positions need a multiple of '+tempoBase+' PPQ. Try Auto.')
  guard(request%gridBase===0,'Beat-locked positions need a multiple of '+gridBase+' PPQ. Try Auto.')
 }
 const limit=BigInt(Math.round(budget*1000))
 const {pp,ticks}=resolveGrid(request||base,positions,limit,!!request)
 const mapped=new Map(unique.map((t,i)=>[t,ticks[i]]))
 const used=active.map(({t,u})=>({t:t*pp/target.pp,u}))
 const dst=clock(used)
 const report=[],stats=[]
 let end=0,peak=0,drift=0,shifted=0
 const result=raw.map((rows,i)=>{
  const out=[];let max=0,n=0
  for(const {e,area,time} of rows){
   const t=time?mapped.get(e.t):e.t*pp/src.pp
   guard(Number.isSafeInteger(t)&&t<=maxTick,'Output time exceeds the supported range.')
   if(time){
    const delta=dst.at(t)*BigInt(src.pp)-area*BigInt(pp)
    guard((delta<0n?-delta:delta)<=limit*BigInt(pp*src.pp),'Time rounding exceeds the selected tolerance.')
   }
   end=Math.max(end,t)
   if(isEnd(e))continue
   out.push({t,b:e.b})
   const orig=Number(area)/src.pp/1000
   const before=Number(full.atBeat(e.t,target.pp,src.pp))/target.pp/src.pp/1000
   const after=Number(dst.at(t))/pp/1000
   if(time){
    peak=Math.max(peak,Math.abs(after-orig));drift=Math.max(drift,Math.abs(before-orig))
    if(t*src.pp!==e.t*pp){shifted++;n++}
   }
   max=Math.max(max,Math.abs(after-orig));report.push({i,e,t,orig,before,after,time})
  }
  stats.push({n,max});return out
 })
 for(const {t,u} of used){guard(t<=end,'Tempo past project end.');result[0].push({t,b:tempoMsg(u)})}
 result.forEach((rows,i)=>{
  rows.sort((a,b)=>a.t-b.t)
  const last=raw[i].at(-1),t=Math.max(rows.at(-1)?.t||0,last.time?mapped.get(last.e.t):last.e.t*pp/src.pp,i===0?end:0)
  rows.push({t,b:[255,47]})
 })
 guard(result.reduce((a,b)=>a+b.length,0)<=maxEvents,'Output exceeds 80,000 events.')
 const bytes=encodeMidi(pp,result);bytes[9]=src.fmt
 const check=parse(bytes)
 guard(check.pp===pp&&check.fmt===src.fmt&&check.tracks.length===result.length&&check.tracks.every((tr,i)=>tr.rows.length===result[i].length&&tr.rows.every(({t,b},j)=>{const r=result[i][j];return t===r.t&&b.length===r.b.length&&b.every((v,k)=>v===r.b[k])})),'Export did not pass read-back.')
 return {report,stats,pp,bytes,peak,drift,shifted,used,end,duration:Number(dst.at(end))/pp/1000}
}
