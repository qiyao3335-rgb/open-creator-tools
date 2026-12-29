const Press=(()=>{
 const {PDFDocument,PDFName,PDFArray,PDFStream,PDFDict,PDFNumber,StandardFonts,rgb,degrees}=PDFLib
 const black=rgb(.07,.11,.17),gray=rgb(.37,.42,.47),pale=rgb(.75,.77,.79),white=rgb(1,1,1)
 const point=x=>x*K
 async function blank(){
  const doc=await PDFDocument.create({updateMetadata:false})
  const reg=await doc.embedFont(StandardFonts.Helvetica)
  const bold=await doc.embedFont(StandardFonts.HelveticaBold)
  doc.setTitle('RectoGauge | '+String('Print test'));doc.setCreator('RectoGauge 1.1')
  return {doc,reg,bold}
 }
 function pens(page,pkg,h){
  const Y=y=>point(h-y)
  function line(x,y,u,v,w=.18,color=black){
   page.drawLine({start:{x:point(x),y:Y(y)},end:{x:point(u),y:Y(v)},thickness:point(w),color})
  }
  function box(x,y,w,h,color,border=black,stroke=.2){
   page.drawRectangle({x:point(x),y:Y(y+h),width:point(w),height:point(h),color,borderColor:border,borderWidth:point(stroke)})
  }
  function label(text,x,y,size=10,em=true,color=black,align='center'){
   const font=em?pkg.bold:pkg.reg,dx=align==='left'?0:font.widthOfTextAtSize(text,size)*(align==='right'?1:.5)
   page.drawText(text,{x:point(x)-dx,y:Y(y),size,font,color})
  }
  function circle(x,y,r,color,border=black,stroke=.16){
   page.drawCircle({x:point(x),y:Y(y),size:point(r),color,borderWidth:point(stroke),borderColor:border})
  }
  return {label,line,box,circle}
 }
 const axis='ABCDE'
 async function targets(s,fix=null){
  const pkg=await blank(),{doc}=pkg,[w,h]=Fit.dims(s),paper=s.paper.toUpperCase(),edge=s.flip==='long'?'LONG':'SHORT'
  const [cx,cy]=[w/2,h/2],key=h*.272
  const page=()=>doc.addPage([point(w),point(h)])
  const front=page(),back=page()
  doc.catalog.set(N('RectoGaugeTargets'),N(fix?'Proof':'Calibration'))
  const {line,label,box,circle}=pens(front,pkg,h)
  const ink=pens(back,pkg,h)
  const f=(x,y)=>s.flip==='long'?[w-x,y]:[x,h-y]
  function target(x,y,code){
   label(code,x,y-12.7,14)
   for(let i=-10;i<=10;i++){
    const r=i/2,c=i===0?black:i%2===0?gray:pale,t=i===0?.16:i%2===0?.095:.07
    line(x+r,y-5,x+r,y+5,t,c);line(x-5,y+r,x+5,y+r,t,c)
    if(i&&i%4===0){
     label(String(Math.abs(r)),x+r,y-5.9,5.2,false)
     label((i>0?'+':'')+r,x-6.2,y+r+.6,5.2,false,black,'right')
    }
   }
   label('-X',x-12.2,y+.9,7.5);label('-Y',x,y-8.5,6.5);label('+X',x+8.5,y+.9,7.5);label('+Y',x,y+9,7.5)
   const [u,v]=f(x,y)
   ink.circle(u,v,1.03,undefined,black,.22)
   ink.circle(u,v,.27,black,black,.06)
  }
  Fit.sites(s).forEach(([x,y],i)=>target(x+cx,y+cy,axis[i]))
  label('RECTOGAUGE    /    '+(fix?'VERIFICATION':'CALIBRATION'),cx,22,13)
  label(paper+'     /     '+edge+' EDGE     /     100% ACTUAL SIZE',cx,29,9,true,gray)
  const order=s.pages==='odd'?'PRINT 2 THEN 1  /  DOTS FIRST':s.pages==='backs'?'MATCH YOUR MANUAL FEED PATH':'PRINT 1 THEN 2  /  GRID FIRST'
  const code=fix?Fit.proofId([s.paper,s.flip,s.pages||'pairs',...fix]):'UNCORRECTED'
  label(code+'     /     '+order,cx,36,9)
  label('Read through this side',cx,46,16)
  label('Use a light behind the page. Keep A at top left.',cx,52,10,false)
  box(cx-10,key-9,20,18,undefined,black,.32)
  label('FLIP OK',cx+14,key+1.4,10,true,black,'left')
  label('The large solid dot goes here.',cx,key+15,9,false)
  const [u,v]=f(cx,key)
  ink.circle(u,v,2.4,black,black,.1)
  label('Read the tiny dots at A, B, C, D and E.',cx,cy-32,11)
  label('One square = 0.5 mm. Right is +X. Down is +Y.',cx,cy-25,10,false)
  label('Two small squares left and one down means X -1, Y +0.5.',cx,cy+20,9,false)
  label(fix?'Verify only. Do not use these readings as a new baseline.':'For a repeat test print a fresh copy of these same two pages.',cx,cy+27,9,true)
  box(cx-10,h-key-9,20,18,undefined,gray,.23)
  label('WRONG FLIP',cx+14,h-key+1.2,9,true,gray,'left')
  label('If the large dot lands here, check your duplex setting.',cx,h-key+16,9,false)
  line(cx-50,h-35,cx+50,h-35,.25)
  for(let i=0;i<=100;i++){
   const x=cx-50+i
   line(x,h-35,x,h-35-(i%10===0?3.7:i%5===0?2.2:1),i%10===0?.25:.12)
  }
  label('100 mm   /   Check with a ruler before taking readings',cx,h-28,9)
  label('RECTOGAUGE    1.1       /       FRONT     1 OF 2',cx,h-16,8,true,gray)
  ink.label('BACK    /    '+code+'    /    '+edge+' EDGE',cx,h-16,8,true,gray)
  if(fix)wrap(doc,back,Fit.matrix(fix,s.flip,w*K,h*K))
  return doc.save({useObjectStreams:false})
 }
 async function sample(s){
  const pkg=await blank(),{doc}=pkg,[w,h]=Fit.dims(s)
  doc.setTitle('RectoGauge | Geometric test deck')
  const color=[rgb(.13,.32,.42),rgb(.79,.34,.17),rgb(.20,.48,.45),rgb(.28,.26,.53)]
  for(let pair=0;pair<2;pair++)for(const isBack of [false,true]){
   const p=doc.addPage([w*K,h*K]),{label,line,box,circle}=pens(p,pkg,h)
   const run=pair*6
   for(let i=0;i<6;i++){
    const x=w/2+((i%3)-1)*60,y=h/2+(i<3?-1:1)*47
    const X=isBack&&s.flip==='long'?w-x:x,Y=isBack&&s.flip==='short'?h-y:y
    const n=run+i+1,c=color[(n-1)%4]
    box(X-27,Y-44,54,88,white,c,.38)
    box(X-24,Y-41,48,82,undefined,c,.15)
    label(isBack?'BACK':'FACE',X,Y-32,8,true,c)
    if(!isBack){
     for(let k=0;k<4;k++)circle(X,Y-4+k*1.9,18-k*4,undefined,c,.34)
     for(let k=0;k<n+3;k++){
      const a=k*Math.PI*2/(n+3)
      circle(X+18*Math.cos(a),Y-4+18*Math.sin(a),.87,c,c,.1)
     }
    }else{
     for(let k=0;k<6;k++)box(X-18+3*k,Y-20+3*k,36-6*k,36-6*k,undefined,c,.14+k*.05)
    }
    label(String(n).padStart(2,'0'),X,Y+30,20,true,c)
   }
   label('RECTOGAUGE     /     SYNTHETIC SHEET    '+(pair+1)+'     /     '+(isBack?'BACK':'FRONT'),w/2,23,10)
   label('Hold to light and compare the rectangular frames. The same numbers should pair.',w/2,h-20,9,false)
  }
  return doc.save({useObjectStreams:false})
 }

 const N=PDFName.of
 const entry=(obj,k)=>obj.get(N(k))
 const has=(obj,keys)=>keys.some(k=>obj.has(N(k)))
 const val=t=>t?.toString?.()||''
 // The v1.0 writer left a distinctive uncompressed pair of wrapper streams.
 // A fresh page dict marker also survives normal v1.1 page copies.
 function knownWrapper(contents){
  if(!(contents instanceof PDFArray)||contents.size()<3)return false
  const first=contents.lookup(0),last=contents.lookup(contents.size()-1)
  if(!(first instanceof PDFStream)||!(last instanceof PDFStream)||first.getContentsSize()>175||last.getContentsSize()!==3)return false
  if(first.dict.has(N('Filter'))||last.dict.has(N('Filter')))return false
  const start=String.fromCharCode(...first.getContents()),end=String.fromCharCode(...last.getContents())
  return end==='\nQ\n'&&/^q\n(?:-?\d{1,5}\.\d{10} ){6}cm\n$/.test(start)
 }
 function inspect(doc,s,role='standard'){
  const catalog=doc.catalog,C=doc.context
  if(role!=='output'){
   must(!has(catalog,['RectoGaugeCorrection']),'processed')
   must(!has(catalog,['RectoGaugeTargets']),'targetFile')
  }
  must(!doc.isEncrypted&&!C.trailerInfo.Encrypt,'locked')
  must(!has(catalog,['AcroForm','OpenAction','AA','Perms','Collection','OCProperties','AF','NeedsRendering','DSS','Outlines','Threads','StructTreeRoot','Extensions']),'features')
  const names=catalog.lookup(N('Names'))
  if(names)must(names instanceof PDFDict&&!has(names,['JavaScript','EmbeddedFiles','Renditions','AlternatePresentations']),'features')
  const objects=C.enumerateIndirectObjects()
  must(objects.length<80000,'heavy')
  for(const [,obj] of objects){
   const dict=obj instanceof PDFStream?obj.dict:obj
   if(!(dict instanceof PDFDict))continue
   must(!has(dict,['JS','JavaScript','AA','ByteRange','XFA','EmbeddedFiles','AF','RichMediaContent']),'features')
   must(!['/Annot','/Sig','/Filespec','/EmbeddedFile','/Action','/XRefStm'].includes(val(entry(dict,'Type'))),'features')
  }
  const [W,H]=Fit.dims(s),pages=doc.getPages(),selected=Fit.choose(role==='source'?'backs':s.pages,pages.length)
  must(new Set(pages.map(p=>p.node)).size===pages.length,'features')
  return pages.map((page,i)=>{
   const node=page.node,box=page.getMediaBox()
   const unit=node.lookup(N('UserUnit'))
   must(!unit||unit instanceof PDFNumber&&unit.asNumber()===1,'geometry')
   must(!has(node,['AA','PresSteps','VP','B','Trans','Dur','PieceInfo']),'features')
   const annotations=node.lookup(N('Annots'))
   must(!annotations||annotations instanceof PDFArray&&annotations.size()===0,'features')
   must(page.getRotation().angle===0&&Math.abs(box.x)<.00001&&Math.abs(box.y)<.00001,'geometry')
   const w=box.width,h=box.height
   must(Math.abs(w/K-W)<.36&&Math.abs(h/K-H)<.36,'paper')
   const crop=page.getCropBox()
   must(['x','y','width','height'].every(k=>Math.abs(box[k]-crop[k])<.001),'crop')
   const contents=node.lookup(N('Contents'))
   if(role!=='output')must(!has(node,['RectoGaugeBack'])&&!knownWrapper(contents),'processed')
   if(role==='source'&&(!entry(node,'Contents')||contents instanceof PDFArray&&contents.size()===0))return {page:i+1,w,h,back:selected[i],blank:true}
   if(contents instanceof PDFArray){
    must(contents.size()>0&&contents.size()<4096,'contents')
    for(let j=0;j<contents.size();j++)must(contents.lookup(j) instanceof PDFStream,'contents')
   }else must(contents instanceof PDFStream,'contents')
   return {page:i+1,w,h,back:selected[i]}
  })
 }
 function wrap(doc,page,matrix){
  const C=doc.context,node=page.node,ref=node.get(N('Contents')),value=C.lookup(ref)
  const str=matrix.map(n=>n.toFixed(10)).join(' ')
  const begin=C.register(C.stream('q\n'+str+' cm\n')),end=C.register(C.stream('\nQ\n'))
  // Never edit an array in place. It can be referenced by a front as well.
  const parts=value instanceof PDFArray?value.asArray().slice():[ref]
  node.set(N('Contents'),C.obj([begin,...parts,end]))
  node.set(N('RectoGaugeBack'),N('v1_1'))
 }
 async function read(bytes){
  must(bytes instanceof Uint8Array&&bytes.length<=40*1048576&&bytes.length>32,'heavy')
  must(String.fromCharCode(...bytes.subarray(0,5))==='%PDF-','invalid')
  try{
   return await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true,parseSpeed:500})
  }catch(e){must(false,e.message?.toLowerCase().includes('encrypt')?'locked':'invalid')}
 }
 async function collate(a,b,rows){
  const doc=await PDFDocument.create({updateMetadata:false})
  for(const src of [a,b])if(src){
   must(!has(src.catalog,['OutputIntents']),'printProfile')
  }
  const copies=new Map()
  for(const [label,src] of [['A',a],['B',b]]){
   if(!src)continue
   const selected=rows.filter(r=>r.source===label)
   const cloned=await doc.copyPages(src,selected.map(r=>r.sourcePage-1))
   selected.forEach((r,i)=>copies.set(r.page,cloned[i]))
  }
  for(const r of rows)doc.addPage(copies.get(r.page))
  return doc
 }
 async function correct(bytes,result,options={},second=null,trial=0){
  must(result.canApply,'hold')
  const {s,best}=result
  must(bytes instanceof Uint8Array&&(!second||second instanceof Uint8Array)&&bytes.length+(second?.length||0)<=40*1048576,'heavy')
  const a=await read(bytes),b=second?await read(second):null
  const inputs={A:inspect(a,s,'source'),B:b?inspect(b,s,'source'):[]}
  const plan=Orders.plan(s.pages,inputs.A.length,inputs.B.length,options)
  must(!plan.rows.some(r=>inputs[r.source][r.sourcePage-1].blank),'blankUsed')
  must(Number.isInteger(trial)&&trial>=0&&trial<=plan.sheets,'trialRange')
  const pick=trial?plan.rows.filter(r=>r.sheet===trial):plan.rows
  const doc=!trial&&plan.layout==='paired'?a:await collate(a,b,pick)
  const rows=inspect(doc,s)
  must(rows.length===pick.length,'recheck')
  const pages=doc.getPages()
  for(const [i,row] of rows.entries()){
   const src=pick[i],input=inputs[src.source][src.sourcePage-1]
   must(row.back===src.back&&row.w===input.w&&row.h===input.h,'recheck')
   Object.assign(row,{source:src.source,sourcePage:src.sourcePage,sheet:src.sheet})
   row.transform=row.back?Fit.matrix(best.corr,s.flip,row.w,row.h):Fit.identity.slice()
   if(row.back){
    must(Fit.clearance(s,best.corr,s.safe,[row.w/K,row.h/K])>=s.limit-1e-7,'margin')
    wrap(doc,pages[i],row.transform)
   }
  }
  doc.catalog.set(N('RectoGaugeCorrection'),N('v1_1'))
  const content=await doc.save({useObjectStreams:false,updateFieldAppearances:false})
  const reread=await read(content)
  const verify=inspect(reread,s,'output'),again=reread.getPages()
  must(verify.length===rows.length&&rows.every((r,i)=>r.back===verify[i].back&&r.w===verify[i].w&&r.h===verify[i].h&&
   r.back===again[i].node.has(N('RectoGaugeBack'))&&(!r.back||knownWrapper(again[i].node.lookup(N('Contents'))))),'recheck')
  return {content,rows,plan}
 }
 return {targets,sample,read,inspect,correct}
})()
