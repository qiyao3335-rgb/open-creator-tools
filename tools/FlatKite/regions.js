'use strict';
const limits={frames:32,side:4096,total:16000000,per:4200000,regions:384,repairs:256,filesize:16*1024*1024};
function insist(ok,msg){if(!ok) throw new Error(msg)}
function validColor(c){return Number.isInteger(c)&&c>=0&&c<=0xffffffff&&(!c||(c&255)===255)}
function hex(c){return c?'#'+c.toString(16).padStart(8,'0').slice(0,6).toUpperCase():'clear'}
const rgb=n=>(parseInt(n.slice(1),16)*256+255)>>>0;
function drawBarrier(buffer,w,h,[p,q,ink,preserve=0]){
  insist([p,q].every(i=>Number.isInteger(i)&&i>=0&&i<w*h)&&ink&&validColor(ink),'line');
  let x=p%w,y=Math.floor(p/w),u=q%w,v=Math.floor(q/w);
  let dx=Math.abs(u-x),dy=-Math.abs(v-y),sx=x<u?1:-1,sy=y<v?1:-1,e=dx+dy;
  for(;;){
    if(!preserve||!buffer[x+y*w])buffer[x+y*w]=ink;
    if(x===u&&y===v)break;
    const f=e*2;
    if(f>=dy){e+=dy;x+=sx}
    if(f<=dx){e+=dx;y+=sy}
  }
}
// Negative labels mean a barrier. A four-connected flood from any edge is exterior.
function partition(src,w,h,lines=[]){
  const n=w*h;
  insist(Number.isInteger(w)&&Number.isInteger(h)&&w>=3&&h>=3&&Math.max(w,h)<=limits.side&&n<=limits.per&&n===src.length,'dimensions');
  insist(lines.length<=limits.repairs,'line');
  const ink=lines.length?src.slice():src;
  for(const line of lines)drawBarrier(ink,w,h,line);
  const ids=new Int16Array(n),stack=new Uint32Array(n);
  let l=w,r=-1,t=h,b=-1,wall=0;
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    if(ink[i]){ids[i]=-1;l=Math.min(x,l);r=Math.max(r,x);t=Math.min(y,t);b=Math.max(y,b);wall++}
    else ids[i]=-2
  }
  insist(wall<n,'solid');
  let top=0,ext=0;
  const put=(i,label)=>{if(ids[i]===-2){stack[top++]=i;ids[i]=label}};
  const visit=(i,v)=>{
    if(i>=w)put(i-w,v);if(i+w<n)put(i+w,v);
    if(i%w)put(i-1,v);if(i%w!==w-1)put(i+1,v)
  };
  for(let x=0;x<w;x++){put(x,0);put(n-w+x,0)}
  for(let y=0;y<h;y++){put(y*w,0);put(y*w+w-1,0)}
  while(top){ext++;visit(stack[--top],0)}
  const regs=[];
  for(let at=0;at<n;at++)if(ids[at]===-2){
    const id=regs.length+1;
    insist(id<=limits.regions,'many');
    let x0=w,x1=0,y0=h,y1=0,s=0,sx=0,sy=0;
    put(at,id);
    while(top){
      const i=stack[--top],x=i%w,y=Math.floor(i/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      s++;sx+=x;sy+=y;visit(i,id)
    }
    regs.push({id,at,x0,y0,x1,y1,w:x1-x0+1,h:y1-y0+1,x:sx/s,y:sy/s,s,bins:new Float32Array(36),edges:new Set(),types:new Float32Array(4)})
  }
  function edge(v,k,step){
    const len=Math.min(12,k);let color=0,other=-1;
    for(let j=1;j<=len;j++){
      const z=idx+j*step;
      if(ids[z]!==-1){other=ids[z];break}
      if(!color)color=ink[z];
    }
    if(!color||other===v.id)return;
    if(other>0)v.edges.add(other);
    const R=color>>>24,B=(color>>>8)&255,G=(color>>>16)&255;
    v.types[(R>G+50&&R>B+42)?0:(B>G+35&&B>R+42)?1:(other===0?2:3)]++;
  }
  let idx=0;
  for(let y=0; y<h;y++)for(let x=0;x<w;x++,idx++){
    if(ids[idx]<=0)continue;
    const g=regs[ids[idx]-1];
    g.bins[6*Math.floor(6*(y-g.y0)/g.h)+Math.floor(6*(x-g.x0)/g.w)]++;
    if(ids[idx-1]<0)edge(g,x,-1);
    if(ids[idx+1]<0)edge(g,w-1-x,1);
    if(ids[idx-w]<0)edge(g,y,-w);
    if(ids[idx+w]<0)edge(g,h-1-y,w)
  }
  for(const g of regs){
    const d=g.types.reduce((a,b)=>a+b,0)||1;
    for(let i=0;i<36;i++)g.bins[i]/=g.s;
    for(let i=0;i<4;i++)g.types[i]/=d;
  }
  return {w,h,ink,ids,regs,ext,wall,cx:(l+r)/2,cy:(t+b)/2,span:Math.max(r-l+1,b-t+1)}
}
function intersect(a,b){let f=0;for(let i=0;i<a.length;i++)f+=Math.min(a[i],b[i]);return f}
function ratio(a,b){return Math.min(a,b)/Math.max(a,b)}
// Build both directions together. Test stationary and whole-drawing translations.
function pair(A,B){
  const {w,h}=A;
  insist(B.w===w&&B.h===h,'size');
  const K=B.regs.length,N=A.regs.length;
  const dx=Math.round(B.cx-A.cx),dy=Math.round(B.cy-A.cy);
  const local=new Uint32Array(N*K),moved=new Uint32Array(N*K),sim=new Float64Array(N*K);
  const scale=Math.max(6,Math.min(A.span,B.span)*.086);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const a=A.ids[i]-1;if(a<0)continue;
    const b=B.ids[i]-1;if(b>=0)local[a*K+b]++;
    if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;
    const c=B.ids[i+dy*w+dx]-1;if(c>=0)moved[a*K+c]++;
  }
  for(let i=0;i<N;i++)for(let j=0;j<K;j++){
    const a=A.regs[i],b=B.regs[j],k=i*K+j;
    const d=Math.min(Math.hypot(a.x-b.x,a.y-b.y),Math.hypot(a.x+dx-b.x,a.y+dy-b.y));
    const area=ratio(a.s,b.s);
    const dist=1/(1+(d/(scale+.12*Math.sqrt(Math.min(a.s,b.s))))**2);
    const ov=Math.max(local[k],moved[k])/Math.min(a.s,b.s);
    const shape=intersect(a.bins,b.bins);
    const bounds=ratio(a.w,b.w)*ratio(a.h,b.h);
    const types=intersect(a.types,b.types);
    const near=ratio(1+a.edges.size,1+b.edges.size);
    sim[k]=.26*dist+.23*ov+.15*area+.14*shape+.08*bounds+.09*types+.05*near;
    if(d>3*scale&&ov<.05)sim[k]*=.59
  }
  function links(count,m,flip){
    const rows=[];
    for(let i=0;i<count;i++){
      let best=-1,score=0,runner=0;
      for(let j=0;j<m;j++){
        const v=sim[flip?j*K+i:i*K+j];
        if(v>score){runner=score;score=v;best=j}else if(v>runner)runner=v
      }
      rows.push({best,score,margin:score-runner});
    }
    return rows
  }
  const left=links(K,N,true),right=links(N,K,false);
  for(const [arr,back] of [[left,right],[right,left]])arr.forEach((p,i)=>{
    const q=back[p.best];
    p.unique=!!q&&q.best===i;
    p.safe=p.unique&&p.score>=.73&&Math.min(q.margin,p.margin)>=.092;
  });
  // Retain look-alikes for review even if the best geometric path is unique.
  // Coincident drawings can hide a swap. Never infer identity from this warning.
  const twins=[];
  for(let a=0;a<N;a++)if(right[a].safe){
    for(let b=a+1;b<N;b++)if(right[b].safe&&
      lookAlike(A.regs[a],A.regs[b])&&lookAlike(B.regs[right[a].best],B.regs[right[b].best]))
      twins.push(a,b)
  }
  return {left,right,twins:Uint16Array.from(twins)}
}
function lookAlike(a,b){
  return Math.min(a.s,b.s)>=16&&ratio(a.s,b.s)>=.93&&ratio(a.w,b.w)>=.94&&ratio(a.h,b.h)>=.94&&
    intersect(a.bins,b.bins)>=.95&&intersect(a.types,b.types)>=.90
}
function rgbaFromRef(g,pixels){
  insist(pixels.length===g.ids.length,'size');
  const values=g.regs.map(()=>new Map());
  for(let i=0;i<pixels.length;i++)if(g.ids[i]>0){
    const m=values[g.ids[i]-1],c=pixels[i];
    if(m.size<96||m.has(c))m.set(c,(m.get(c)||0)+1)
  }
  const anchors=[],mixed=[];
  for(const r of g.regs){
    const m=values[r.id-1];
    if(m.size===1&&validColor(m.keys().next().value))anchors.push([r.at,m.keys().next().value]);
    else mixed.push(r.id);
  }
  return {anchors,mixed}
}
function anchorsById(g,anchors){
  const rows=Array(g.regs.length).fill(null);
  insist(anchors.length<=g.regs.length,'anchor');
  for(const [at,c] of anchors){
    const id=g.ids[at];
    insist(Number.isInteger(at)&&id>0&&validColor(c)&&rows[id-1]===null,'anchor');
    rows[id-1]=c
  }
  return rows
}
function infer(graphs,joins,pins){
  const manual=graphs.map((g,i)=>anchorsById(g,pins[i]));
  function sweep(step){
    const path=[];
    for(let i=step===1?0:graphs.length-1;i>=0&&i<graphs.length;i+=step){
      const prev=path[i-step],links=prev?(step===1?joins[i-1].left:joins[i].right):null;
      path[i]=manual[i].map((c,j)=>{
        if(c!==null)return {c,source:i,safe:true,score:1};
        const m=links?.[j],v=prev?.[m?.best];
        if(!v||m.score<.46)return null;
        return {c:v.c,source:v.source,safe:v.safe&&m.safe,score:Math.min(m.score,v.score)}
      });
    }
    return path
  }
  const L=sweep(1),R=sweep(-1);
  return manual.map((row,i)=>row.map((c,j)=>{
    const l=L[i][j],r=R[i][j];
    if(c!==null)return {status:'pin',c};
    if(!l&&!r)return {status:'empty',c:null};
    if(l&&r&&l.c!==r.c)return {status:'clash',c:null,l,r};
    const v=l?.safe?l:r?.safe?r:l||r;
    if(!v.safe)return {status:'weak',c:null,l,r};
    return {status:'match',c:v.c,l,r}
  }))
}
function pixelsFor(g,row,mode){
  const data=new Uint32Array(g.ink.length);
  for(let i=0;i<data.length;i++){
    const id=g.ids[i];
    if(id<0&&mode!=='flats')data[i]=g.ink[i];
    else if(id>0&&mode!=='ink')data[i]=row[id-1].c||0
  }
  return data
}
if(typeof module!=='undefined')module.exports={limits,validColor,hex,rgb,drawBarrier,partition,pair,rgbaFromRef,anchorsById,infer,pixelsFor};
