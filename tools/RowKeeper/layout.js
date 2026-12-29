const seg=new Intl.Segmenter('ja',{granularity:'grapheme'});
const jpPart=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff01-\uff60\u30fc\u30fb]/u;
const opens=/[「『【〔｛〈《（［〖〘〚“‘(\[{]/u;
const closes=/[。、」』】〕｝〉》）］〗〙〛”’)\]}：；？！・ー〜～…‥々ゝゞヽヾぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶ％°,.:;!?\u3099\u309a]/u;
const gap=(l,r)=>jpPart.test(l.slice(-2).match(/.$/u)?.[0]||'')||jpPart.test(r.match(/^./u)?.[0]||'')?'':' ';
function joinText(rows){
 let s=rows[0];for(let i=1;i<rows.length;i++)s+=gap(rows[i-1],rows[i])+rows[i];
 return s
}
function parseCast(s){
 const out=Object.create(null);
 for(let line of s.split(/\r?\n/)){
   if(!line.trim())continue;
   let m=/^\\?(G|[NPV]\[\d{1,5}\])=(.+)$/i.exec(line.trim());
   assert(m&&m[2].length<=80&&!/[\\\x00-\x1f<>]/.test(m[2])&&m[2].split('|').every(x=>x.length)&&!Object.hasOwn(out,m[1].toUpperCase()),'CAST');
   out[m[1].toUpperCase()]=m[2].split('|')
 }
 return out
}
function analyzer(conf,measure,db={}){
 const cache=new Map(),adv=ch=>{
   if(!cache.has(ch))cache.set(ch,measure(ch));
   return cache.get(ch)
 };
 const valueWidth=v=>Math.max(measure(v),Array.from(v).reduce((s,c)=>s+adv(c),0));
 function tokenize(line){
   const t=[];
   let i=0;
   while(i<line.length){
     if(line[i]!=='\\'){
       let j=line.indexOf('\\',i);if(j<0)j=line.length;
       for(const {segment:g}of seg.segment(line.slice(i,j))){
         t.push({raw:g,w:valueWidth(g),ink:g,display:g,type:g===' '?'blank':'text'})
       }
       i=j;continue
     }
     const part=/^\\(?:([CINPV])\[(\d{1,5})\]|([G\\.!|^$]))/i.exec(line.slice(i));
     if(!part)throw Error('CONTROL');
     const raw=part[0],tag=(part[1]||part[3]).toUpperCase(),n=+part[2],key=raw.slice(1).toUpperCase();
     i+=raw.length;
     if(tag==='I')t.push({raw,w:conf.icon+4,ink:'▣',display:'▣',type:'icon'});
     else if(tag==='\\')t.push({raw,w:adv('\\'),ink:'\\',display:'\\',type:'text'});
     else if('NPGV'.includes(tag)){
       let values=conf.cast[key];
       if(!values&&tag==='N'&&db.actors?.[n])values=[db.actors[n]];
       if(!values&&tag==='G'&&db.unit)values=[db.unit];
       if(!values||values.some(v=>v.length>80||/[\\\x00-\x1f<>\u0590-\u08ff\u202a-\u202e\u2066-\u2069]/.test(v)))throw Error('VALUE');
       const widest=values.map(display=>({display,w:valueWidth(display)})).sort((a,b)=>b.w-a.w)[0];
       t.push({raw,...widest,ink:'◆',type:'value'})
     }else t.push({raw,w:0,ink:'',display:'',type:tag==='C'?'color':'pause'})
   }
   return t
 }
 function width(tokens){
   let run='',sum=0,w=0;
   const flush=()=>{w+=Math.max(sum,measure(run));run='';sum=0};
   for(const t of tokens){
     if(t.type==='icon'){flush();w+=t.w}
     else if(t.type==='color'||t.type==='pause')flush();
     else{sum+=t.w;run+=t.display}
   }
   flush();return Math.ceil(w)
 }
 function stops(t){
   const n=t.length,start=[0],end=[0],pref=[0];
   for(let k=0;k<n;k++)pref.push(pref[k]+t[k].w);
   for(let i=1;i<n;i++){
     const space=t[i].type==='blank',next=i+Number(space);
     if(next>=n||t[i-1].type==='blank'||t[next].type==='blank'||t[i-1].type==='color'||t[next].type==='pause')continue;
     let l=i-1,r=next;
     while(l>=0&&!t[l].ink)l--;
     while(r<n&&!t[r].ink)r++;
     if(l<0||r>=n||opens.test(t[l].ink)||closes.test(t[r].ink))continue;
     if(gap(t[i-1].raw,t[next].raw)!==(space?' ':''))continue;
     end.push(i);start.push(next)
   }
   start.push(n);end.push(n);
   return {start,end,pref}
 }
 function shift(m,a,k,dir){
   if(!a.lines||k<0||k+1>=a.lines.length)return null;
   const lines=a.lines.slice(),both=joinText(lines.slice(k,k+2)),t=tokenize(both),{start,end}=stops(t);
   const split=tokenize(lines[k]).length;
   let j=end.indexOf(split);
   if(j===-1)return null;
   for(j+=dir;j>0&&j<end.length-1;j+=dir){
     const pair=[t.slice(0,end[j]),t.slice(start[j])];
     if(pair.some(s=>width(s)>a.limit||!width(s)))continue;
     lines.splice(k,2,...pair.map(s=>s.map(x=>x.raw).join('')));
     if(joinText(lines)!==joinText(m.rows))continue;
     return {...a,lines,after:lines.map(s=>width(tokenize(s)))}
   }
   return null
 }
 function solve(t,limit,count){
   const {start,end,pref}=stops(t),extra=cadence(t,end);
   const last=start.length-1,score=new Float64Array(last+1);
   score.fill(Infinity);score[0]=0;
   const best=[];
   for(let b=0;b<4;b++){
     const row=new Int32Array(last+1),cost=new Float64Array(last+1);cost.fill(Infinity);
     for(let k=0;k<last;k++){
       if(!Number.isFinite(score[k]))continue;
       for(let j=k+1;j<=last;j++){
         const w=pref[end[j]]-pref[start[k]];
         if(w>limit+.000001)break;
         if(w<1)continue;
         const rag=(1-w/limit)**2;
         const c=score[k]+extra[j]+rag*(j===last?.76:1)+(j===last&&w<limit*.18?.4:0);
         if(c<cost[j]){cost[j]=c;row[j]=k}
       }
     }
     best.push(row);score.set(cost);
     if(b+1>=count&&Number.isFinite(cost[last])){
       let j=last;const lines=[];
       for(let i=b;i>=0;i--){
         const k=best[i][j];lines.unshift(t.slice(start[k],end[j]).map(x=>x.raw).join(''));j=k
       }
       return lines
     }
   }
   return null
 }
 function scan(m){
   const rows=m.rows,limit=conf.ui-36-conf.reserve-(m.face?conf.face:0);
   const a={limit,widths:[],status:'review',reason:'',dynamic:false};
   const flag=reason=>({...a,reason});
   if(rows.length>4||rows.some(s=>s.length>600||!s.isWellFormed())||rows.join('').length>600)return flag('LENGTH');
   if(rows.some(s=>/\\[<>]/.test(s)))return flag('CONTROL');
   if(rows.some(s=>/[\x00-\x1f<>\u0590-\u08ff\u202a-\u202e\u2066-\u2069\u200b\u00ad]/.test(s)))return flag('SCRIPT');
   if(limit<50)return flag('NARROW');
   if(conf.font>32)return flag('TALL');
   try{
     const old=rows.map(tokenize);a.widths=old.map(width);a.dynamic=old.flat().some(t=>t.type==='value');
     if(!a.widths.some(v=>v>limit))return {...a,status:'fits'};
     if(rows.some(s=>!s.trim()||s!==s.trim()||/ {2}|\u3000|\u00a0/.test(s)))return flag('SPACE');
     const full=joinText(rows),atoms=tokenize(full);
     const lines=solve(atoms,limit,rows.length);
     if(!lines||lines.some(x=>!x.trim())||joinText(lines)!==full)return flag('TIGHT');
     const next=lines.map(tokenize);
     const keep=t=>t.filter(x=>!['text','blank'].includes(x.type)).map(x=>x.raw);
     if(JSON.stringify(keep(old.flat()))!==JSON.stringify(keep(next.flat())))return flag('CONTROL');
     const after=next.map(width);
     if(after.some(v=>v>limit))return flag('TIGHT');
     return {...a,status:lines.length===rows.length?'ready':'extra',lines,after}
   }catch(e){if(['VALUE','CONTROL'].includes(e.message))return flag(e.message);throw e}
 }
 return {scan,tokenize,width,shift}
}
