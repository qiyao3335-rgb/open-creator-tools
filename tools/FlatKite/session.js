// Immutable source, one change per undo, no editing of original files.
const pad=i=>String(i+1).padStart(3,'0');
function fresh(frames){
  return frames.map(()=>({pins:[],lines:[]}))
}
// Manual correspondence is a bijection on the selected regions. Orphaned
// automatic links cannot borrow a reserved endpoint, in either direction.
function connect(A,B,auto,e){
  const links=e.links||[];
  if(!links.length&&!e.cut)return auto;
  const src=new Map(),dst=new Map();
  for(const [p,q] of links){
    const a=A.ids[p]-1,b=B.ids[q]-1;
    insist(Number.isInteger(p)&&Number.isInteger(q)&&a>=0&&b>=0&&!src.has(a)&&!dst.has(b),'linkPoint');
    src.set(a,b);dst.set(b,a)
  }
  const patch=(rows,own,reserved)=>rows.map((m,i)=>{
    if(e.cut)return null;
    if(own.has(i))return {best:own.get(i),manual:true,unique:true,safe:true,score:1};
    return reserved.has(m.best)?null:m
  });
  return {left:patch(auto.left,dst,src),right:patch(auto.right,src,dst),twins:auto.twins}
}
// Local four-cel comparison. A turn or bounce is a legitimate alternative.
// This measures changes in displacement, and never decides a fill.
function motionHint(s,i,a,b,x,y){
  if(i<2||i+1>=s.graphs.length)return null;
  const incoming=s.joins[i-2].left,outgoing=s.joins[i].right;
  if(![incoming[a],incoming[b],outgoing[x],outgoing[y]].every(v=>v?.safe))return null;
  const sub=(q,p)=>[q.x-p.x,q.y-p.y],difference=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1]);
  function cost(u,v){
    const A=s.graphs[i-1].regs[u],B=s.graphs[i].regs[v];
    const old=sub(A,s.graphs[i-2].regs[incoming[u].best]),mid=sub(B,A),
          next=sub(s.graphs[i+1].regs[outgoing[v].best],B);
    return difference(old,mid)+difference(next,mid)+difference(old,next)
  }
  const same=cost(a,x)+cost(b,y),swap=cost(a,y)+cost(b,x);
  return swap+8<same*.85?{same:Math.round(same),swap:Math.round(swap)}:null
}
function twinChecklist(state){
  const list=[];
  for(let i=1;i<state.graphs.length;i++){
    const {right,twins}=state.joins[i-1];
    if(state.edit[i].cut)continue;
    let pick=null,examined=0;
    for(let j=0;j<twins.length;j+=2){
      const a=twins[j],b=twins[j+1],u=right[a],v=right[b];
      if(!u||!v||u.manual||v.manual)continue;
      const different=(row,x,y)=>row[x].c!==null&&row[y].c!==null&&row[x].c!==row[y].c;
      if(different(state.rows[i-1],a,b)||different(state.rows[i],u.best,v.best)){
        const hint=motionHint(state,i,a,b,u.best,v.best);
        if(!pick||hint)pick={i,a,b,x:u.best,y:v.best,hint};
        if(hint||++examined>=256)break
      }
    }
    if(pick)list.push(pick)
  }
  return list
}
function addLink(e,A,B,p,q){
  const a=A.ids[p],b=B.ids[q];
  insist(a>0&&b>0&&!e.cut,'linkPoint');
  e.links=(e.links||[]).filter(([u,v])=>A.ids[u]!==a&&B.ids[v]!==b);
  e.links.push([p,q]);
}
function colorMerge(g,pins,anchors){
  const painted=anchors.filter(([,c])=>c!==0),ids=new Set(painted.map(([at])=>g.ids[at]));
  return pins.filter(([p])=>!ids.has(g.ids[p])).concat(painted)
}
function custom(e){return !!(e.cut||e.links?.length||e.lines.some(a=>a.length===4))}
function solve(inks,edit,last=null){
  insist(edit.length===inks.length,'recipe');
  const graphs=inks.map(({w,h,p},i)=>{
    const {lines}=edit[i];
    const reuse=last&&JSON.stringify(lines)===JSON.stringify(last.edit[i].lines);
    return reuse?last.graphs[i]:partition(p,w,h,lines)
  });
  for(const g of graphs)if(!g.gaps)g.gaps=leaks(g);
  insist(!edit[0].cut&&!edit[0].links?.length,'recipe');
  const automatic=graphs.slice(1).map((g,i)=>last&&last.graphs[i]===graphs[i]&&last.graphs[i+1]===g?last.automatic[i]:pair(graphs[i],g));
  const joins=automatic.map((auto,i)=>connect(graphs[i],graphs[i+1],auto,edit[i+1]));
  const rows=infer(graphs,joins,edit.map(a=>a.pins));
  const state={edit,graphs,automatic,joins,rows};
  state.twins=twinChecklist(state);return state
}
function recipe(inks,edit){
  const extended=edit.some(custom);
  return {schema:extended?'FlatKite/2':'FlatKite/1',mode:inks[0].mode,w:inks[0].w,h:inks[0].h,frames:inks.map((f,i)=>{
    const e=edit[i],out={name:f.name,sha256:f.hash,pins:e.pins,lines:e.lines};
    if(e.links?.length)out.links=e.links;
    if(e.cut)out.cut=true;
    return out
  })}
}
function parseRecipe(text,inks){
  let o;
  try{o=JSON.parse(text)}catch{throw Error('recipe')}
  const extended=o?.schema==='FlatKite/2';
  insist(o&&(extended||o.schema==='FlatKite/1')&&o.mode===inks[0].mode&&o.w===inks[0].w&&o.h===inks[0].h&&Array.isArray(o.frames)&&o.frames.length===inks.length,'recipe');
  return o.frames.map((v,i)=>{
    insist(v&&v.sha256===inks[i].hash,'recipe');
    const valid=(arr,len,max,preserve=false)=>Array.isArray(arr)&&arr.length<=max&&arr.every(a=>
      Array.isArray(a)&&(a.length===len||(preserve&&extended&&a.length===4&&a[3]===1))&&a.every(Number.isSafeInteger));
    insist(valid(v.pins,2,limits.regions)&&valid(v.lines,3,limits.repairs,true),'recipe');
    const e={pins:v.pins,lines:v.lines};
    if(Object.hasOwn(v,'links')){
      insist(extended&&i>0&&valid(v.links,2,limits.regions),'recipe');
      if(v.links.length)e.links=v.links
    }
    if(Object.hasOwn(v,'cut')){
      insist(extended&&i>0&&typeof v.cut==='boolean','recipe');
      if(v.cut)e.cut=true
    }
    return e
  })
}
function pin(edit,g,k,id,color,at){
  const a=edit[k].pins.filter(([p])=>g.ids[p]!==id);
  if(color!==null)a.push([at,color]);edit[k].pins=a
}
function tally(s){
  const totals={pin:0,match:0,empty:0,weak:0,clash:0,missing:0,done:0,count:0};
  for(const v of s.flat()){
    totals[v.status]++;totals.count++;
    if(v.c===null)totals.missing++;else totals.done++
  }
  return totals
}
async function bundle(inks,s,progress){
  const t=tally(s.rows);
  insist(!t.missing&&t.count>0,'pending');
  const {w,h}=inks[0];
  const files=new Map(),csv=['frame,region,area_px,inside_x,inside_y,color,status,from_left,from_right,link_floor_left,link_floor_right,manual_previous_region,manual_next_region'],report=[];
  for(let i=0;i<inks.length;i++){
    progress(i);
    const g=s.graphs[i],row=s.rows[i];
    for(const mode of ['ink','flats','composite']){
      const pix=pixelsFor(g,row,mode);
      files.set(mode+'/'+pad(i)+'.png',await png(w,h,pix))
    }
    report.push([i+1,g.ext,g.wall,g.regs.length,s.edit[i].lines.length,g.gaps.length,Number(!!s.edit[i].cut),s.edit[i].links?.length||0,Number(s.twins.some(v=>v.i===i)),Number(s.twins.some(v=>v.i===i&&v.hint))].join(','));
    for(const r of g.regs){
      const v=row[r.id-1],L=v.l,R=v.r,prev=s.joins[i-1]?.left[r.id-1],next=s.joins[i]?.right[r.id-1];
      csv.push([i+1,r.id,r.s,r.at%w,Math.floor(r.at/w),hex(v.c),v.status,L?L.source+1:'',R?R.source+1:'',L?L.score.toFixed(4):'',R?R.score.toFixed(4):'',prev?.manual?prev.best+1:'',next?.manual?next.best+1:''].join(','))
    }
  }
  files.set('regions.csv',utf.encode(csv.join('\r\n')+'\r\n'));
  files.set('frames.csv',utf.encode('frame,exterior_px,ink_px,region_count,repair_strokes,possible_gaps,cut_before,saved_links_from_previous,check_twins_before,possible_cross_before\r\n'+report.join('\r\n')+'\r\n'));
  files.set('FlatKite.json',utf.encode(JSON.stringify(recipe(inks,s.edit))));
  files.set('Readme.txt',utf.encode('FlatKite 1.1 | 1-based frames. Pixel origin top left (0,0).\r\nUse ink over flats, or use composite. Exterior and intentional clear regions are transparent. Ink includes any repairs. Check every cel before publishing. Manual links score 1 by convention. Scores do not measure accuracy. In frames.csv, cut_before stops transfers in both directions and suppresses any saved links. check_twins_before flags possible look-alikes, not proven errors. possible_cross_before compares changes in motion across four frames. A bounce can look like a crossing. The recipe needs the same input files and mode in Pro. It includes original file names and hashes.\r\n\r\nink を flats の上に重ねるか、composite を使用します。補修線は ink に含まれます。外側と透明指定の領域は透明です。必ず全コマをご確認ください。再開には Pro で同じ元ファイルとモードが必要です。JSON には元のファイル名とハッシュが含まれます。手動の対応のスコアは便宜上 1 です。cut_before で伝播を切った箇所では手動の対応も無効です。check_twins_before は似た形を示す目安です。possible_cross_before は動きの変化から見た交差の候補です。反転の可能性もあります。'));
  return zip(files)
}
