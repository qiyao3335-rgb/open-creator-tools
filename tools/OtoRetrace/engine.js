'use strict'
const utf=new TextEncoder(), S=1e9, N=1e6, M=1024*1024
function need(ok,code,at=''){if(!ok)throw Object.assign(Error(code),{code,at})}
function readWav(bytes){
  need(bytes instanceof Uint8Array&&bytes.length>=44&&bytes.length<=12*M,'wav')
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const u=i=>v.getUint32(i,true),h=i=>v.getUint16(i,true)
  need(u(0)===0x46464952&&u(4)===bytes.length-8&&u(8)===0x45564157,'wav')
  let rate=0,data=null,n=0
  for(let i=12;i<bytes.length;){
    need(i+8<=bytes.length&&++n<=1024,'wav')
    const id=u(i),len=u(i+4),j=i+8
    i=j+len+(len%2)
    need(i<=bytes.length,'wav')
    if(id===0x20746d66){
      need(!rate&&(len===16||len===18&&h(j+16)===0)&&h(j)===1&&h(j+2)===1&&h(j+14)===16&&h(j+12)===2,'pcm')
      rate=u(j+4);need([44100,48000].includes(rate)&&u(j+8)===2*rate,'pcm')
    }else if(id===0x61746164){
      need(rate&&!data&&len>0&&len%2===0&&len<=240*rate,'wav')
      const arr=bytes.subarray(j,j+len)
      data=new Int16Array((arr.byteOffset%2?arr.slice():arr).buffer,arr.byteOffset%2?0:arr.byteOffset,len/2)
    }
  }
  need(data&&new Uint8Array(new Uint16Array([1]).buffer)[0]===1,'wav')
  return {rate,data,n:data.length}
}
function ns(s,line){
  s=s.trim()
  if(!s)return 0
  need(/^[+-]?(?:\d{1,7}(?:\.\d{0,6})?|\.\d{1,6})$/.test(s),'number',line)
  const x=Math.round(Number(s)*N)
  need(Math.abs(x)<=120000*N,'number',line)
  return x
}
function ms(x){return (x/N).toFixed(6).replace(/\.?0+$/,'')}
function parseOto(bytes,encoding){
  need(bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=2*M,'oto')
  need(['utf-8','shift_jis'].includes(encoding),'encoding')
  const bom=bytes[0]===239&&bytes[1]===187&&bytes[2]===191
  need(!bom||encoding==='utf-8','bom')
  const d=new TextDecoder(encoding,{fatal:true,ignoreBOM:true})
  const rows=[],keys=new Set()
  let pos=bom?3:0,line=0
  while(pos<bytes.length){
    const p=pos
    while(pos<bytes.length&&bytes[pos]!==10&&bytes[pos]!==13)pos++
    const end=pos
    if(pos<bytes.length&&bytes[pos++]===13&&bytes[pos]===10)pos++
    line++
    if(end===p)continue
    need(end-p<4096,'oto',line)
    let s
    try{s=d.decode(bytes.subarray(p,end))}catch{need(false,'encoding',line)}
    if(!s.trim())continue
    need(!/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ufeff]/.test(s),'syntax',line)
    const k=s.split('='),file=k[0]
    need(k.length===2&&file.trim()===file&&!/[\\/:,?"*<>|]/.test(file)&&/^.+\.wav$/i.test(file),'syntax',line)
    const a=k[1].split(','),commas=[]
    for(let j=p;j<end;j++)if(bytes[j]===44)commas.push(j)
    need(a.length===6&&commas.length===5,'syntax',line)
    const [off,fixed,cut,pre,ov]=a.slice(1).map(x=>ns(x,line))
    const alias=a[0]||file.slice(0,-4)
    rows.push({line,file,alias,off,fixed,cut,pre,ov,commas})
    keys.add(file)
    need(rows.length<=4000&&keys.size<=400,'limit')
  }
  need(rows.length>0,'oto')
  return {rows,bytes,encoding,keys}
}
// Represent the active interval by nearest sample boundaries, with ties forward.
// A positive right blank counts from EOF. A negative value measures from the offset.
function span(r,w){
  const {off,fixed,cut,pre,ov}=r,rate=w.rate
  const onset=off*rate,end=cut<0?(off-cut)*rate:w.n*S-cut*rate
  if(off<0||fixed<0||pre<0||end>w.n*S||end<=onset+fixed*rate||
     end<onset+pre*rate||end<onset+ov*rate)return null
  return [Math.round(onset/S),Math.round(end/S)]
}
function findAll(hay,needle){
  const prefix=new Uint32Array(needle.length),hits=[]
  for(let i=1,j=0;i<needle.length;i++){
    while(j&&needle[i]!==needle[j])j=prefix[j-1]
    if(needle[i]===needle[j])j++
    prefix[i]=j
  }
  for(let i=0,j=0;i<hay.length;i++){
    while(j&&hay[i]!==needle[j])j=prefix[j-1]
    if(hay[i]===needle[j])j++
    if(j===needle.length){
      hits.push(i+1-j)
      if(hits.length>12)return hits
      j=prefix[j-1]
    }
  }
  return hits
}
function same(a,b){
  if(a.length!==b.length)return false
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
  return true
}
// Compare the exported decimal fields as binary64 against a duration in
// 100 ns ticks too. Equality in the integer model can fail after parsing.
function timeFits(r,b,off,cut){
  const duration=Math.trunc((b.n/b.rate)*1e7)/1e4
  const left=off/N,blank=cut/N,right=blank<0?left-blank:duration-blank
  return right<=duration&&right>=left+r.pre/N&&right>=left+r.ov/N&&right>left+r.fixed/N
}
function proposal(r,a,b,start){
  const move=start-r.lo
  const offset=r.off+Math.round(move*S/a.rate)
  const cutoff=r.cut<0?r.cut:r.cut+Math.round((b.n-a.n-move)*S/a.rate)
  // Nearest ns can fall just below a half-sample boundary. Try the adjacent
  // nanosecond only if needed, preserving the exact integer-frame interval.
  function checkPosition(off,cut,edge=false,precision=false){
    if(cut<0&&r.cut>=0)return null
    const bounds=span({...r,off,cut},b)
    if(!bounds||bounds[0]!==start||bounds[1]!==r.hi+move)return null
    if(!timeFits(r,b,off,cut)){
      if(precision)return null
      // A tick is 100 ns. Try the smallest correction first, keeping the
      // duration convention and both PCM boundaries. Never change a negative cut.
      for(let j=1;j<=101;j++){
        const fit=(r.cut>=0&&cut>=j&&checkPosition(off,cut-j,edge,true))||
                  (off>=j&&checkPosition(off-j,cut,edge,true))
        if(fit)return fit
      }
      return null
    }
    return {off,cut,move,start,stop:bounds[1],edge,precision}
  }
  for(const d of [0,1,-1]){
    for(const e of r.cut<0?[0]:[0,-1,1]){
      const result=checkPosition(offset+d,cutoff+e)
      if(result)return result
    }
  }
  // A trim exactly at the nearest sampled boundary can leave a fractional
  // negative blank. Only move it to the edge if no sample changes. Keep
  // negative cutoff durations exact, and send these exceptions for review.
  const stop=r.hi+move
  if(start!==0&&stop!==b.n)return null
  let off=offset,cut=cutoff
  if(!start&&off<0)off=0
  if(stop===b.n){
    if(r.cut>=0&&cut<0)cut=0
    if(r.cut<0)off=Math.min(off,Math.floor(b.n*S/b.rate)+cut)
  }
  if(off===offset&&cut===cutoff)return null
  return checkPosition(off,cut,true)
}
// A recording can have many aliases. Index PCM values once for this pair.
// A match must contain even the least frequent of the probed samples. The
// index only filters starts. Compare every sample before accepting a hit.
function pcmSearch(hay,stats){
  const first=new Int32Array(65536).fill(-1),freq=new Uint32Array(65536)
  const next=new Int32Array(hay.length)
  for(let i=hay.length-1;i>=0;i--){
    const k=hay[i]+32768
    next[i]=first[k];first[k]=i;freq[k]++
  }
  return needle=>{
    if(needle.length>hay.length)return []
    let at=0,best=Infinity
    const stride=Math.max(1,Math.floor(needle.length/96))
    for(let i=0;i<needle.length;i+=stride){
      const n=freq[needle[i]+32768]
      if(!n)return []
      if(n<best){best=n;at=i}
    }
    let comparisons=0
    const hits=[]
    for(let p=first[needle[at]+32768];p>=0;p=next[p]){
      const start=p-at
      if(start<0)continue
      if(start+needle.length>hay.length)break
      let j=0
      while(j<needle.length&&hay[start+j]===needle[j])j++
      comparisons+=j+1
      if(comparisons>hay.length){
        stats.steps+=hay.length;stats.fallbacks++
        return findAll(hay,needle)
      }
      if(j===needle.length){
        hits.push(start)
        if(hits.length>12)break
      }
    }
    stats.steps+=comparisons
    return hits
  }
}
function traceRow(r,a,b,identical,search=null){
  const bounds=span(r,a)
  if(!bounds)return {issue:'timing'}
  const [lo,hi]=bounds
  const basis={lo,hi,rate:a.rate}
  if(!b)return {...basis,issue:'newMissing'}
  if(a.rate!==b.rate)return {...basis,issue:'rate'}
  const needle=a.data.subarray(lo,hi)
  if(needle.length<a.rate/50)return {...basis,issue:'short'}
  let changes=0
  for(let i=1;i<needle.length&&changes<12;i++)if(needle[i]!==needle[i-1])changes++
  if(changes<12)return {...basis,issue:'flat'}
  const matches=identical?[lo]:search?search.edit(needle):findAll(b.data,needle)
  if(!matches.length)return {...basis,issue:'changed'}
  if(matches.length>12)return {...basis,issue:'many'}
  const options=matches.map(x=>proposal({...r,lo,hi},a,b,x)).filter(Boolean)
  const excluded=matches.length-options.length
  if(!options.length)return {...basis,issue:'boundary',excluded}
  const repeatedSource=!identical&&(search?search.original(needle):findAll(a.data,needle)).length>1
  const manual=matches.length>1||repeatedSource||options.some(o=>o.edge||o.precision)
  return {...basis,options,excluded,repeatedSource,manual,choice:manual?-1:0}
}
function chosen(r){return r.options?.[r.choice]}
function label(r){
  if(r.order==='conflict')return 'conflict'
  if(r.issue)return r.issue
  const c=chosen(r)
  return !c?'pick':r.manual?'picked':c.off!==r.off||c.cut!==r.cut?'moved':'same'
}
// Exact candidates come from PCM matches. A shared source sample must go to
// one destination sample. Each connected group of overlaps has one shift.
// Disjoint groups can move by different amounts but cannot trade places.
function constrain(rows){
  const runs=[]
  for(const r of [...rows].sort((a,b)=>a.lo-b.lo||a.hi-b.hi||a.line-b.line)){
    let g=runs.at(-1)
    if(!g||r.lo>=g.hi){
      g={lo:r.lo,hi:r.hi,rows:[],votes:new Map()}
      runs.push(g)
    }
    g.hi=Math.max(g.hi,r.hi)
    g.rows.push(r)
    const selected=chosen(r)
    for(const opt of selected?[selected]:r.options){
      g.votes.set(opt.move,(g.votes.get(opt.move)||0)+1)
    }
  }
  // Earliest possible end of the prefix, latest possible start of the suffix.
  // Holding only their extremes suffices because the links are inequalities.
  let left=-Infinity,right=Infinity
  for(const g of runs){
    g.left=left
    const shifts=[...g.votes].filter(([,n])=>n===g.rows.length).map(([d])=>d)
    g.shifts=shifts
    left=Infinity
    for(const d of shifts)if(g.lo+d>=g.left)left=Math.min(left,g.hi+d)
  }
  for(let i=runs.length-1;i>=0;i--){
    const g=runs[i]
    g.right=right;right=-Infinity
    for(const d of g.shifts)if(g.hi+d<=g.right)right=Math.max(right,g.lo+d)
    for(const r of g.rows){
      const cur=chosen(r)
      r.allowed=r.options.map(o=>{
        const d=o.move
        // Reconsider this one row without relaxing another confirmed choice.
        const mine=!cur||cur.move===d?1:0
        return (g.votes.get(d)||0)-mine===g.rows.length-1&&g.lo+d>=g.left&&g.hi+d<=g.right
      })
      r.linked=g.rows.length
      r.cluster=g.rows[0].line
      r.prevLine=i?runs[i-1].rows[0].line:null
      r.nextLine=i+1<runs.length?runs[i+1].rows[0].line:null
    }
  }
  return left!==Infinity
}
function reconcile(m){
  const groups=new Map()
  for(const r of m.rows){
    if(!groups.has(r.file))groups.set(r.file,[])
    groups.get(r.file).push(r)
  }
  for(const [file,rows] of groups){
    const exact=rows.filter(r=>r.options?.length)
    const fits=constrain(exact),unlocked=m.relaxed.has(file)
    for(const r of rows){
      r.order=!r.options?'unmatched':unlocked?'independent':!fits?'conflict':rows.length!==exact.length?'partial':'ordered'
      r.fits=fits
      r.linked=r.linked||0
    }
  }
  return m
}
function resolved(r){return !!chosen(r)&&r.order!=='conflict'}
function allowed(r,j){return !!r.options?.[j]&&(r.order==='independent'||r.allowed?.[j]===true)}
async function analyze(ini,old,edited,tick=async()=>{}){
  let i=0
  const rows=[],groups=new Map(),pairs=new Map()
  const scan={budget:450000000,charged:0,legacy:0,indexedPairs:0,fallbacks:0}
  for(const r of ini.rows){
    if(!groups.has(r.file))groups.set(r.file,[])
    groups.get(r.file).push(r)
  }
  for(const [name,list] of groups){
    const ao=old.get(name),bo=edited.get(name)
    let a,b,issue
    try{a=ao&&readWav(ao);b=bo&&readWav(bo)}catch(e){if(!e.code)throw e;issue=e.code}
    if(!issue&&!a)issue='oldMissing'
    const identical=a&&b&&a.rate===b.rate&&same(a.data,b.data)
    pairs.set(name,{a,b})
    const index=!issue&&a&&b&&!identical&&b.rate===a.rate&&list.length>=6
    const unit=(a?.n||0)+(identical?0:b?.n||0)
    const stats={steps:unit,fallbacks:0}
    const search=index?{original:pcmSearch(a.data,stats),edit:pcmSearch(b.data,stats)}:null
    if(index)scan.indexedPairs++
    const prior=scan.charged
    let legacy=0
    for(const r of list){
      legacy+=unit;scan.legacy+=unit
      const part=issue?{issue}:traceRow(r,a,b,identical,search)
      if(index||identical)stats.steps+=part.hi!=null?part.hi-part.lo:0
      // Never reject a file solely because it now pays an indexing cost.
      scan.charged=prior+(index||identical?Math.min(legacy,stats.steps):legacy)
      need(scan.charged<=scan.budget,'work',r.line)
      rows.push({...r,...part})
      if(++i%16===0||scan.charged>3e7&&list.at(-1)===r)await tick(i,ini.rows.length)
    }
    scan.fallbacks+=stats.fallbacks
  }
  return reconcile({ini,pairs,scan,relaxed:new Set(),rows:rows.sort((a,b)=>a.line-b.line)})
}
function patch(model){
  reconcile(model)
  need(model.rows.every(resolved),'hold')
  const {ini,rows}=model,edits=[]
  need(rows.length===ini.rows.length,'hold')
  for(const r of rows){
    const c=chosen(r),{a,b}=model.pairs.get(r.file)
    need(c&&a&&b,'hold',r.line)
    need(same(a.data.subarray(r.lo,r.hi),b.data.subarray(c.start,c.stop)),'changed',r.line)
    for(const [k,ix] of [['off',0],['cut',2]])if(c[k]!==r[k]){
      edits.push([r.commas[ix]+1,r.commas[ix+1],utf.encode(ms(c[k]))])
    }
  }
  const size=edits.reduce((sum,[p,q,z])=>sum+z.length-(q-p),ini.bytes.length)
  const result=new Uint8Array(size)
  let inpos=0,outpos=0
  for(const [p,q,z] of edits){
    result.set(ini.bytes.subarray(inpos,p),outpos)
    outpos+=p-inpos
    result.set(z,outpos);outpos+=z.length;inpos=q
  }
  result.set(ini.bytes.subarray(inpos),outpos)
  const reread=parseOto(result,ini.encoding)
  need(reread.rows.length===rows.length,'hold')
  reread.rows.forEach((x,i)=>{
    const r=rows[i],c=chosen(r),s=span(x,model.pairs.get(x.file).b)
    need(x.off===c.off&&x.cut===c.cut&&x.alias===r.alias&&x.file===r.file&&
      x.fixed===r.fixed&&x.pre===r.pre&&x.ov===r.ov&&s&&timeFits(x,model.pairs.get(x.file).b,x.off,x.cut)&&s[0]===c.start&&s[1]===c.stop,'hold',r.line)
  })
  return result
}
function cell(v){
  if(v==null)return ''
  let s=String(v)
  if(typeof v==='string'&&/^[\s\u200b]*[=+\-@＝＋－＠]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
function deliver(m,reportOnly){
  reconcile(m)
  const data=m.rows.map(r=>{
    const c=chosen(r),w=m.pairs.get(r.file)
    return {line:r.line,wav:r.file,alias:r.alias,status:label(r),hz:r.rate??null,original_frames:w.a?.n??null,
      edited_frames:w.b?.n??null,start:r.lo??null,stop:r.hi??null,new_start:c?.start??null,new_stop:c?.stop??null,
      shift_frames:c?.move??null,offset_ms:r.off/N,new_offset_ms:c?c.off/N:null,cutoff_ms:r.cut/N,new_cutoff_ms:c?c.cut/N:null,
      alternatives:r.options?.length??0,repeated_source:r.repeatedSource??null,selected:c?r.choice+1:null,
      order:r.order,overlap_group_rows:r.linked,order_choices:r.allowed?.flatMap((yes,j)=>yes?[j+1]:[]).join('|')||null,
      selected_edge_adjustment:c?!!c.edge:null,selected_precision_guard:c?!!c.precision:null,invalid_positions:r.excluded||0}
  })
  const ready=m.rows.every(resolved)
  const obj={version:'1.1',encoding:m.ini.encoding,scan:m.scan,complete:ready,patchIncluded:!reportOnly,
    boundaries:'nearest frame, ties forward, end exclusive',rows:data}
  const csv=[Object.keys(data[0]).join(','),...data.map(row=>Object.values(row).map(cell).join(','))].join('\r\n')
  const entries=new Map([['matches.json',utf.encode(JSON.stringify(obj,null,2))],['matches.csv',utf.encode('\ufeff'+csv+'\r\n')]])
  if(!reportOnly)entries.set('oto.ini',patch(m))
  return zip(entries)
}
