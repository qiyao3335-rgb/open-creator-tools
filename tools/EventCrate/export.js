function candidate(src,dst,p){
 need(!p.blocked&&p.commands.length>0,'hold')
 const [labels,entries]=additionsFor(src,p.map,p.padding,p.commands)
 const system=appendOnly(dst.sys,labels)
 const common=appendOnly(dst.events,entries)
 const test=project(system,common)
 for(const kind of ['E','S','V']){
  const prior=dst.tables[kind],next=test.tables[kind]
  need(next.length===prior.length+p.map[kind].size+(p.padding[kind]||0),'recheck')
  need(JSON.stringify(prior)===JSON.stringify(next.slice(0,prior.length)),'recheck')
  for(const [from,to] of p.map[kind]){
   if(kind==='E')need(next[to].id===to&&next[to].name===src.tables[kind][from].name,'recheck')
   else need(next[to]===(src.tables[kind][from]??''),'recheck')
  }
 }
 return {system,common}
}
function cell(value){
 let s=String(value??'')
 if(/^[\s\u200B]*[=+@\-＝＋＠－]/.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'
}
function csv(table){
 return utf.encode('\ufeff'+table.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n')
}
function bundle(src,dst,p,practice,reportOnly){
 const m=new Map(),report={version:1,toolVersion:'1.1',maps:{source:src.maps,destination:dst.maps},practice,containsData:!reportOnly,engine:src.engine,
 ...Object.fromEntries(['roots','edges','chain','outside','changes','refs','padding','assets','notes','blocked','total'].map(k=>[k,p[k]]))}
 if(!reportOnly){
  const out=candidate(src,dst,p)
  const prefix=practice?'exercise/':''
  for(const [folder,sys,common] of [['candidate',out.system,out.common],['original',dst.sys.raw,dst.events.raw]]){
   m.set(prefix+folder+'/data/System.json',utf.encode(sys))
   m.set(prefix+folder+'/data/CommonEvents.json',utf.encode(common))
  }
 }
 m.set('report.json',utf.encode(JSON.stringify(report)))
 m.set('id-map.csv',csv([['Type','Old ID','New ID','Source label','Old slot exists','Target label at old ID'],
   ...p.changes.map(x=>[x.type,x.from,p.blocked?'':x.to,x.name,x.reserved?'yes':'no',x.prior])]))
 m.set('references.csv',csv([['Source event','Line (0 = trigger)','Role','Type','First','Last','New first','New last'],
   ...p.refs.map(r=>[r.id,r.line,r.why,r.type,r.lo,r.hi,p.blocked?'':p.map[r.type].get(r.lo),p.blocked?'':p.map[r.type].get(r.hi)])]))
 m.set('outside.csv',csv([['Project','Map (blank = common)','Page','Event','Line (0 = trigger or gate)','Code','Role','Type','Overlap first','Overlap last','Area','New first (source)','New last (source)'],
   ...p.outside.hits.map(r=>[r.side,r.map,r.page,r.id,r.line,r.code,r.role,r.type,r.lo,r.hi,r.area,
    ...(!p.blocked&&r.side==='source'?[p.map[r.type].get(r.lo),p.map[r.type].get(r.hi)]:['',''])])]))
 m.set('partial.csv',csv([['Project','Map (blank = common)','Page','Event','Line (0 = trigger or gate)','Code'],
   ...p.outside.skipped.map(r=>[r.side,r.map,r.page,r.id,r.line,r.code])]))
 m.set('media.csv',csv([['Check path (no extension)','First event','Line','References'],...p.assets.map(a=>[a.file,a.id,a.line,a.count])]))
 m.set('READ-ME.txt',utf.encode(guideText+(practice?'\nPRACTICE ONLY. Never put the exercise data in a project.\n練習用です。実際のプロジェクトには入れないでください。\n':'')+
 (reportOnly?'\nREPORT ONLY. No project files included.\nレポートのみ。プロジェクトファイルなし。\n':'')))
 return zip(m)
}
