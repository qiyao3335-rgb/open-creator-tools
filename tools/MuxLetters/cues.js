'use strict';
const Cues=(()=>{
 const {canon,need,safe}=Intake;
 const fields=(text,keys)=>{
  const out=Object.create(null);let s=text;
  keys.forEach((k,j)=>{
   const i=j===keys.length-1?s.length:s.indexOf(',');need(i>=0,'fields');
   out[k]=k==='text'?s.slice(0,i):s.slice(0,i).trim();s=s.slice(i+1)
  });
  return out
 };
 function clock(s){
  const g=/^(\d{1,2}):([0-5]\d):([0-5]\d)\.(\d\d)$/.exec(s);need(g,'time');
  return ((+g[1]*60+ +g[2])*60+ +g[3])*100+ +g[4]
 }
 function parse(text){
  need(text&&text.length<=2097152&&!text.includes('\0'),'script');
  const styles=new Map(),cues=[],notes=new Set();
  let section='',fmt=null,wrap=0,total=0;
  for(const [i,raw] of text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).entries()){
   need(i<60000&&raw.length<=24000,'limit');
   const line=raw.trimStart();if(!line||line[0]===';')continue;
   if(line.startsWith('[')){section=line.trim().toLowerCase();fmt=null;if(section==='[fonts]')notes.add('embedded');continue}
   if(section==='[script info]'){const val=/^wrapstyle:\s*(\d)/i.exec(line);if(val)wrap=+val[1];continue}
   const entry=/^(format|style|dialogue):[ \t]*(.*)$/i.exec(line);
   if(!entry||!['[events]','[v4+ styles]'].includes(section))continue;
   const key=entry[1].toLowerCase(),payload=entry[2];
   if(key==='format'){
    fmt=payload.split(',').map(canon);
    const want=section==='[events]'?['style','text','start','end']:['name','fontname','bold','italic'];
    need(want.every(x=>fmt.includes(x))&&new Set(fmt).size===fmt.length&&fmt.length<=64&&(section!=='[events]'||fmt.at(-1)==='text'),'fields');continue
   }
   need(fmt,'fields');
   const item=fields(payload,fmt);
   if(key==='style'){
    need(section==='[v4+ styles]'&&safe(item.name)&&safe(item.fontname)&&styles.size<1024&&!styles.has(item.name),'style');
    need(/^(?:-?1|0)$/.test(item.bold)&&/^(?:-?1|0)$/.test(item.italic),'style');
    styles.set(item.name,{font:item.fontname,weight:+item.bold?700:400,italic:!!+item.italic});
   }else{
    need(section==='[events]'&&safe(item.style)&&cues.length<20000,'script');
    const time=clock(item.start),end=clock(item.end);need(time<=end,'time');
    cues.push({time,end,start:item.start,finish:item.end,style:item.style,raw:item.text,line:i+1})
   }
  }
  need(styles.size&&cues.length,'script');
  const runs=[];
  for(const c of cues){
   const original=styles.get(c.style);need(original,'style');
   let base=original,face={...base},draw=0,q=wrap,part='',review=false,invalid=false,boundary=false;
   const pieces=[];
   function push(){
    if(part){
     const last=pieces.at(-1);
     if(!boundary&&last&&face.weight===last.weight&&face.italic===last.italic&&face.font===last.font)last.text+=part;
     else pieces.push({...face,text:part});part='';boundary=false
    }
   }
   const cmd=t=>{
    let m;
    if(/^fn/i.test(t)){face.font=t.slice(2).trim()||base.font;need(safe(face.font),'tag')}
    else if(/^r/.test(t)){
     const name=t.slice(1).trim();base=name?styles.get(name):original;need(base,'style');
     face={...base};draw=0;q=wrap
    }else if((m=/^b(-?\d*)$/i.exec(t))){
     if(m[1]==='')face.weight=base.weight;
     else{const w=+m[1];need(w===0||Math.abs(w)===1||(w>=100&&w<=1000),'tag');face.weight=w===0?400:Math.abs(w)===1?700:w}
    }else if((m=/^i(-?1|0)?$/i.exec(t)))face.italic=m[1]===undefined?base.italic:!!+m[1];
    else if((m=/^p(\d+)$/i.exec(t)))draw=+m[1];
    else if((m=/^q([0-3])$/i.exec(t)))q=+m[1];
    else if(/^t\s*\(/i.test(t)){review=true;notes.add('transform')}
    else if(/^(?:fe|b[^eo]|p(?!os|bo)|i(?!clip)|fscx|fsp)/i.test(t)){review=true;notes.add('manual')}
   };
   const s=c.raw;
   for(let i=0;i<s.length;){
    const x=s[i++];
    if(x==='{'){
     push();const end=s.indexOf('}',i);need(end>=i,'tag');
     const v=s.slice(i,end);need(!v.includes('{'),'tag');let a=0,d=0;
     for(let j=0;j<=v.length;j++){
      if(v[j]==='(')d++;
      if(v[j]===')'&&d)d--;
      if(j===v.length||v[j]==='\\'&&!d){if(a)cmd(v.slice(a,j).trim());a=j+1}
     }
     if(d&&v.includes('\\'))invalid=true;
     i=end+1;continue
    }
    if(draw)continue;
    if(x==='\\'&&i<s.length){
     if(s[i]==='N'||s[i]==='n'&&q===2){i++;push();boundary=true;continue}
     if(s[i]==='n'||s[i]==='h'){part+=s[i++]==='h'?'\u00a0':' ';continue}
     if(s[i]==='{'||s[i]==='}'){part+=s[i++];continue}
    }
    if(x==='}')invalid=true;part+=x
   }
   need(!invalid,'tag');push();
   for(const v of pieces){
    if(!v.text)continue;
    need(runs.length<40000&&(total+=v.text.length)<=400000,'limit');
    if(v.font.startsWith('@')||/[\p{M}\p{Cf}\p{Cc}]/u.test(v.text)){notes.add('manual');review=true}
    runs.push({line:c.line,start:c.start,finish:c.finish,time:c.time,style:c.style,...v,review})
   }
  }
  need(runs.length,'empty');
  return {cues:cues.length,runs:runs.sort((a,b)=>a.time-b.time||a.line-b.line),notes:Array.from(notes)}
 }
 return {parse,clock}
})();
