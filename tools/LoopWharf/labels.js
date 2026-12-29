'use strict';
// Audacity text labels. Keep times as integer microseconds until the destination rate is known.
const Labels=(()=>{
 const {expect,safe}=Media,US=1000000,limit=128*1024;
 const time=v=>{
  const p=/^(\d{1,4})(?:\.(\d{1,6}))?$/.exec(v);
  expect(p,'labelFormat');
  const n=Number(p[1])*US+Number((p[2]||'').padEnd(6,'0'));
  expect(n<=1200*US,'labelTime');return n
 };
 function read(name,bytes){
  expect(safe(name,'.txt')&&bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=limit,'labelFile');
  let body;
  try{body=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{Media.abort('labelFormat')}
  expect(!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(body),'labelFormat');
  const rows=body.split(/\r\n|\r|\n/);
  let region=null,start=null,end=null,n=0,prev=false;
  for(const line of rows){
   if(line==='')continue;
   const p=line.split('\t');expect(p.length===3,'labelFormat');
   if(p[0]==='\\'){
    expect(prev&&p.slice(1).every(s=>/^-?\d{1,9}(?:\.\d{1,9})?$/.test(s)),'labelFormat');
    prev=false;continue
   }
   prev=true;expect(++n<=1024,'labelFile');
   const a=time(p[0]),b=time(p[1]),key=p[2].trim().toUpperCase();
   expect(b>=a,'labelTime');
   if(key==='LOOP'){
    expect(!region&&start==null&&end==null&&b>a,'labelAmbiguous');
    region=[a,b]
   }else if(key==='LOOPSTART'||key==='LOOPEND'){
    expect(!region&&a===b,'labelAmbiguous');
    if(key==='LOOPSTART'){expect(start==null,'labelAmbiguous');start=a}
    else{expect(end==null,'labelAmbiguous');end=a}
   }else if(/^LOOP(?:[\s_-]*(?:START|END|LENGTH)|[\s_-]|$)/.test(key))Media.abort('labelAmbiguous')
  }
  expect(region||start!=null&&end!=null&&start<end,'labelAmbiguous');
  return {name,kind:'TXT',range:region||[start,end],rate:null,total:null}
 }
 const seconds=v=>Math.floor(v/US)+'.'+String(v%US).padStart(6,'0');
 function write(d,range){
  expect(Media.validate(d,range),'range');
  const fields=range.map(n=>seconds(Math.floor((n*US*2+d.rate)/(2*d.rate))));
  return utf.encode(fields.join('\t')+'\tLOOP\r\n')
 }
 const display=r=>r.map(x=>seconds(x)).join(' → ')+' s';
 return {read,write,display,US,limit}
})();

