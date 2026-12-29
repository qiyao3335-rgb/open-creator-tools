'use strict';
const utf=new TextEncoder();
const assert=(v,m)=>{if(!v)throw Error(m)};
const bytes=b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
const fileOK=n=>/^(?:Map(?!000)\d{3}|Troops|CommonEvents|System|Actors)\.json$/.test(n);
function readData(name,src){
 assert(fileOK(name),'FILES');
 const bom=src.startsWith('\uFEFF'),s=src.slice(+bom);
 // JSON.parse validates the grammar. Walk the same tokens to retain exact string ranges.
 let root;
 try{root=JSON.parse(s)}catch{throw Error('JSON')}
 let pos=0;const spans=new WeakMap(),ws=/[\t\n\r ]*/y,str=/"(?:[^"\\]|\\.)*"/y,other=/[^\s\],}]+/y;
 function next(re){re.lastIndex=pos;const m=re.exec(s);assert(m,'JSON');pos=re.lastIndex;return m[0]}
 function walk(v,depth){
   assert(depth<80,'DEPTH');
   next(ws);
   if(s[pos]==='['){
     pos++;let start;
     for(let i=0;i<v.length;i++){
       if(i)pos++;next(ws);start=pos;walk(v[i],depth+1);next(ws)
     }
     if(v.length===1&&typeof v[0]==='string')spans.set(v,[start+(+bom),s.charAt(pos-1)==='"'?pos+(+bom):start+(+bom)+s.slice(start,pos).trimEnd().length]);
     next(ws);assert(s[pos++ ]===']','JSON')
   }else if(s[pos]==='{'){
     pos++;next(ws);const seen=new Set();
     while(s[pos]!=='}'){
       if(seen.size){pos++;next(ws)}
       const k=JSON.parse(next(str));assert(!seen.has(k),'DUP');seen.add(k);
       next(ws);assert(s[pos++ ]===':','JSON');walk(v[k],depth+1);next(ws)
     }pos++
   }else if(s[pos]==='"')next(str);else next(other)
 }
 walk(root,0);next(ws);assert(pos===s.length,'JSON');
 const doc={name,src,pages:[]},db=['Actors.json','System.json'].includes(name);
 if(db){
   if(name==='Actors.json'){
     assert(Array.isArray(root)&&root[0]===null&&root.length<=10000,'SHAPE');
     doc.actors=root.map((a,i)=>{assert(a===null||a?.id===i&&typeof a.name==='string','SHAPE');return a?.name||''})
   }else{
     assert(root?.advanced&&Number.isInteger(root.advanced.uiAreaWidth)&&Number.isInteger(root.advanced.fontSize),'SHAPE');
     doc.system={width:root.advanced.uiAreaWidth,font:root.advanced.fontSize,unit:typeof root.currencyUnit==='string'?root.currencyUnit:''}
   }
   return doc
 }
 const map=name.startsWith('Map'),common=name.startsWith('Common');
 const records=map?root?.events:root;
 assert(Array.isArray(records)&&records[0]===null,'SHAPE');
 for(const [i,ev] of records.entries()){
   if(!ev) {assert(ev===null,'SHAPE');continue}
   assert(ev.id===i&&typeof ev.name==='string','SHAPE');
   const pages=common?[ev]:ev.pages;assert(Array.isArray(pages),'SHAPE');
   for(const [pn,page] of pages.entries()){
     const list=page?.list;assert(Array.isArray(list),'SHAPE');
     for(let j=0;j<list.length;j++){
       const h=list[j];assert(Number.isInteger(h?.code)&&h.code!==401,'STRUCT');
       if(h.code!==101)continue;
       const p=h.parameters,idx=j,rows=[],ranges=[];
       assert(Array.isArray(p)&&p.length===5&&typeof p[0]==='string'&&typeof p[4]==='string'&&p.slice(1,4).every(Number.isInteger)&&Number.isInteger(h.indent),'MZ');
       while(list[j+1]?.code===401){
         const item=list[++j],r=spans.get(item.parameters);
         assert(r&&item.indent===h.indent&&JSON.parse(src.slice(...r))===item.parameters[0],'STRUCT');
         ranges.push(r);rows.push(item.parameters[0])
       }
       assert(rows.length,'STRUCT');
       const nextCode=list[j+1]?.code;
       doc.pages.push({name,ev:i,event:ev.name,pn:pn+1,idx,link:[102,103,104].includes(nextCode)?nextCode:0,face:p[0],speaker:p[4],rows,ranges})
     }
   }
 }
 return doc
}
function limits(docs){
 const names=new Set(),all=docs.flatMap(d=>d.pages);let size=0;
 assert(docs.length<=64,'LIMIT');
 for(const d of docs){assert(!names.has(d.name),'DUP');names.add(d.name);let s=utf.encode(d.src).length;size+=s;assert(s<=6*1048576,'LIMIT')}
 assert(size<=16*1048576&&all.length<=4000&&all.reduce((t,m)=>t+m.rows.reduce((n,r)=>n+r.length,0),0)<=300000,'LIMIT');
 assert(all.length,'EMPTY');return all
}
function revised(doc,chosen){
 const edits=[],expect=[];
 for(const m of doc.pages){
   const after=chosen.get(m)||m.rows;expect.push(after);
   assert(after.length===m.rows.length,'ROUND');
   if(chosen.has(m)){
     assert(joinText(after)===joinText(m.rows),'ROUND');
     for(const [i,s]of after.entries()){
       if(s!==m.rows[i])edits.push([...m.ranges[i],JSON.stringify(s)])
     }
   }
 }
 if(!edits.length)return null;
 let last=0;const pieces=[];
 for(const [a,b,r]of edits){assert(a>=last,'ROUND');pieces.push(doc.src.slice(last,a),r);last=b}
 pieces.push(doc.src.slice(last));const result=pieces.join(''),again=readData(doc.name,result);
 assert(JSON.stringify(again.pages.map(m=>m.rows))===JSON.stringify(expect),'ROUND');return result
}
function csvCell(v){
 let s=String(v).replace(/[\0-\x1f]/g,' ');if(/^[\s\uFEFF]*[=+@\-\uFF1D\uFF0B\uFF20\uFF0D]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"'
}
function kit(list,docs,chosen,conf){
 const fields=['file','event_id','event','page','101_index_0based','next_input','speaker','face','status','detail','staged','budget_px','old_px','planned_px','source_401','suggestion_401'];
 const rows=[fields],more=[];
 for(const m of list){
   const a=m.a,r=chosen.get(m)||a.lines;
   rows.push([m.name,m.ev,m.event,m.pn,m.idx,m.link||'',m.speaker,m.face,a.status,a.reason||'',+chosen.has(m),a.limit,a.widths.join(' / '),r?a.after.join(' / '):'',JSON.stringify(m.rows),r?JSON.stringify(r):'']);
   if(a.status==='extra')more.push(m.name+'   #'+m.ev+'   p.'+m.pn+'   101['+m.idx+']\r\n'+r.join('\r\n'))
 }
 const out=new Map();
 out.set('report.csv',utf.encode('\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')));
 out.set('profile.json',utf.encode(JSON.stringify(conf,null,2)));
 if(more.length)out.set('manual-only.txt',utf.encode(more.join('\r\n\r\n')));
 for(const doc of docs){
   const edited=revised(doc,chosen);
   if(edited!==null){
     out.set('patched/'+doc.name,utf.encode(edited));out.set('original/'+doc.name,utf.encode(doc.src))
   }
 }
 out.set('READ-ME.txt',utf.encode('RowKeeper MZ 1.0 | '+chosen.size+' Show Text block(s) staged.\r\nOnly staged blocks go to patched/. Original files in original/. Back up separately. Close MZ, use a disposable project copy and playtest. Do not overwrite newer work. Reports and example substitutions may be private. Manual-only suggestions require review in the editor. Widths are estimates.\r\n選択した文章だけを patched に反映。original は読み込み時の原本です。別途バックアップを取り、MZ を閉じて、検証用プロジェクトのコピーだけで再生してください。進行中の編集を上書きしないでください。幅は推定です。manual-only は手作業用です。レポートと試算用の値は非公開で保管してください。'));
 return out
}
