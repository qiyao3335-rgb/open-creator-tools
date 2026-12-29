'use strict';
const Proof=(()=>{
 const {need,canon}=Intake;
 const cp=n=>'U+'+n.toString(16).toUpperCase().padStart(4,'0');
 function match(r,pack){
  const key=canon(r.font),choices=pack.index.get(key)||[];
  const names=choices.filter(f=>f.primary.has(key)),pool=names.length?names:choices;
  const exact=pool.filter(f=>f.weight===r.weight&&f.italic===r.italic);
  if(!exact.length)return {state:choices.length?'style':'absent'};
  if(exact.length!==1)return {state:'ambiguous'};
  return {face:exact[0],state:'found',alias:!names.length}
 }
 function compare(doc,base,delivery){
  const issues=new Map(),deltas=new Map();
  const remember=(side,what,r,n)=>{
   const key=JSON.stringify([side,what,r.font,r.weight,r.italic,n]);
   let item=issues.get(key);
   if(!item){item={side,what,font:r.font,weight:r.weight,italic:r.italic,code:n==null?'':cp(n),start:r.start,line:r.line,runs:0};issues.set(key,item)}
   item.runs++
  };
  const rows=doc.runs.map((r,i)=>{
   const a=match(r,base),b=match(r,delivery),tally=new Map(),skip=[];
   for(const ch of r.text){
    if(/[\p{Cf}\p{Cc}\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u.test(ch)){skip.push(cp(ch.codePointAt(0)));continue}
    const n=ch.codePointAt(0);tally.set(n,(tally.get(n)||0)+1)
   }
   function measure(m,which){
    m.missing=new Set();m.advances=new Map();m.width=null;
    if(!m.face){remember(which,m.state,r);return}
    let width=0;
    for(const [n,count] of tally){
     const glyph=m.face.lookup(n);
     if(!glyph){m.missing.add(n);remember(which,'glyph',r,n)}
     else{m.advances.set(n,glyph);width+=count*glyph.w}
    }
    if(m.missing.size)m.state='glyph';
    else if(tally.size)m.width=width/m.face.upm
   }
   measure(a,'A');measure(b,'B');
   const changed=[],lost=[],restored=[];
   if(a.face&&b.face){
    for(const [n,k] of tally){
     const x=a.advances.get(n),y=b.advances.get(n);
     if(x&&!y)lost.push(n);
     if(!x&&y)restored.push(n);
     if(x&&y&&x.w*y.upm!==y.w*x.upm){
      changed.push({n,k,x,y});const key=JSON.stringify([r.font,r.weight,r.italic,n]);
      if(!deltas.has(key))deltas.set(key,{n,x,y,r,count:0});
      deltas.get(key).count+=k
     }
    }
   }
   // Keep a confirmed unmapped glyph separate from a previously mapped character
   // whose exact face has become unavailable or ambiguous in the delivery.
   const unresolved=b.face?[]:[...a.advances.keys()]
   const typeRisk=!!(a.face?.mimeRisk||b.face?.mimeRisk)
   const broken=a.state!=='found'||b.state!=='found',review=!!(typeRisk||r.review||a.alias||b.alias||skip.length);
   const status=b.state!=='found'?(unresolved.length||lost.length?'loss':'check'):a.state!=='found'?'gain':changed.length?'width':review?'review':'same';
   return {id:i+1,r,a,b,changed,lost,restored,unresolved,typeRisk,status,review,broken,skip}
  });
  const nums=pred=>new Set(rows.filter(pred).map(x=>x.r.line)).size;
  const stats={total:nums(()=>true),bad:nums(x=>x.b.state!=='found'),loss:nums(x=>x.status==='loss'),width:nums(x=>x.changed.length),review:nums(x=>x.review),gain:nums(x=>x.status==='gain')};
  return {doc,base,delivery,rows,stats,issues:[...issues.values()],deltas:[...deltas.values()]}
 }
 return {compare,match,cp}
})();
