'use strict'
const utf=new TextEncoder(),K=72/25.4
function must(x,code){if(!x)throw Object.assign(Error(code),{reason:code})}
const Fit=(()=>{
 const sizes={a4:[210,297],letter:[215.9,279.4]},identity=[1,0,0,1,0,0]
 const dims=s=>sizes[s.paper]
 const sites=s=>{
  const [w,h]=dims(s),u=w/2-26,v=h/2-32
  return [[-u,-v],[u,-v],[-u,v],[u,v],[0,0]]
 }
 function check(s){
  const num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b
  must(s&&['RectoGauge/1','RectoGauge/1.1'].includes(s.schema)&&['a4','letter'].includes(s.paper)&&['long','short'].includes(s.flip)&&
       ['auto','shift','affine'].includes(s.fit)&&['pairs','backs','odd'].includes(s.pages),'settings')
  must(num(s.goal,.15,2)&&num(s.safe,0,45)&&num(s.limit,0,20),'settings')
  must(Array.isArray(s.sheets)&&s.sheets.length>=1&&s.sheets.length<=5,'sheets')
  for(const sheet of s.sheets){
   must(Array.isArray(sheet)&&sheet.length===5,'sheets')
   for(const v of sheet)must(Array.isArray(v)&&v.length===2&&v.every(x=>num(x,-5,5)),'readings')
  }
  const clean={schema:'RectoGauge/1',paper:s.paper,flip:s.flip,fit:s.fit,pages:s.pages,goal:s.goal,safe:s.safe,limit:s.limit,sheets:s.sheets.map(r=>r.map(a=>a.slice()))}
  if('proof' in s||'proofKey' in s){
   const k=s.proofKey
   must(Array.isArray(k)&&k.length===9&&['a4','letter'].includes(k[0])&&['long','short'].includes(k[1])&&['pairs','backs','odd'].includes(k[2])&&k.slice(3).every(v=>num(v,-50,50)),'badProfile')
   must(Array.isArray(s.proof)&&s.proof.length===5&&s.proof.every(v=>Array.isArray(v)&&v.length===2&&v.every(x=>num(x,-5,5))),'badProfile')
   clean.proofKey=k.slice();clean.proof=s.proof.map(v=>v.slice())
  }
  if(s.schema==='RectoGauge/1.1')must(s.hasProof===!!clean.proof,'badProfile')
  return clean
 }
 function initial(){
  return {schema:'RectoGauge/1',paper:'a4',flip:'long',fit:'auto',goal:.6,safe:9,limit:4,pages:'pairs',sheets:[Array.from({length:5},()=>[null,null])]}
 }
 function demo(id='tilt'){
  const s=initial()
  const base=[[.2,-1.35],[.55,-.55],[1.85,-1.55],[2.2,-.75],[1.2,-1.05]]
  s.sheets=[-.1,0,.1].map((j,k)=>base.map(([x,y],i)=>{
   const round=v=>Math.round(v*100)/100
   if(id==='shift')return [round(1+j),round(-.5-j)]
   if(id==='feed')return [round(x+12*j),round(y+j*6)]
   return [round(x+j+(i===k?.05:0)),round(y-j+(i===4?.05:0))]
  }))
  return s
 }
 const act=([a,b,c,d,e,f],[x,y])=>[a*x+c*y+e,b*x+d*y+f]
 function inverse([a,b,c,d,e,f]){
  const den=a*d-b*c
  must(den>.65&&den<1.45,'range')
  return [d,-b,-c,a,c*f-d*e,b*e-a*f].map(v=>v/den)
 }
 function mean(records){
  return records[0].map((_,i)=>records.reduce((a,b)=>a+b[i],0)/records.length)
 }
 function measure(s,row,kind='affine'){
  const [u,v]=sites(s)[3],v4=row.slice(0,4)
  const [dx,dy]=mean(v4)
  if(kind==='shift')return [1,0,0,1,dx,dy]
  const grad=(k,axis)=>v4.reduce((t,a,i)=>t+(i&axis?1:-1)*a[k],0)/4/(axis===1?u:v)
  return [1+grad(0,1),grad(1,1),grad(0,2),1+grad(1,2),dx,dy]
 }
 function matrix(c,flip,W,H){
  // C is the inverse measured in the front's right/down basis. Conjugate
  // through the sheet flip and the PDF lower-left coordinate convention.
  const [a,b,k,d,e,f]=c,sign=flip==='long'?-1:1
  return [a,b,k,d,(1-a)*W/2-k*H/2+sign*e*K,(1-d)*H/2-b*W/2+sign*f*K]
 }
 function clearance(s,correct,inset=s.safe,size=dims(s)){
  const [w,h]=size
  let room=Infinity
  for(const x of [-1,1])for(const y of [-1,1]){
   const [a,b]=act(correct,[x*(w/2-inset),y*(h/2-inset)])
   room=Math.min(room,w/2-Math.abs(a),h/2-Math.abs(b))
  }
  return room
 }
 function required(s,c){
  // Search the display grid itself so an exact boundary stays admissible.
  let left=0,right=600
  while(left<right){
   const mid=(left+right)>>1
   if(clearance(s,c,mid/10)>=s.limit-1e-7)right=mid;else left=mid+1
  }
  return right/10
 }
 const norm=v=>Math.hypot(...v)
 function residual(point,offset,system,correction){
  const [x,y]=point,[l,t]=act(correction,point),[a,b,c,d]=system
  return [offset[0]+a*(l-x)+c*(t-y),offset[1]+b*(l-x)+d*(t-y)]
 }
 function fit(s,kind){
  const pts=sites(s),fits=s.sheets.map(row=>measure(s,row,kind)),model=mean(fits),corr=inverse(model)
  const results=s.sheets.map((row,i)=>{
   const test=measure(s,row),outside=fits.filter((_,j)=>j!==i)
   const held=outside.length?inverse(mean(outside)):corr
   return row.map((offset,j)=>({
    offset,
    after:residual(pts[j],offset,test,corr),
    validation:residual(pts[j],offset,test,held)
   }))
  })
  const worst=key=>Math.max(...results.flat().map(t=>norm(t[key])))
  const [a,b,c,d]=model
  const extreme=Math.max(Math.abs(a-1),Math.abs(d-1))>.021||Math.max(Math.abs(b),Math.abs(c))>.036
  return {kind,corr,model,results,before:worst('offset'),after:worst('after'),risk:worst('validation'),
    center:Math.max(...results.map(r=>norm(r[4].validation))),extreme,room:clearance(s,corr),required:required(s,corr)}
 }
 // Short visual reference for matching printed verification sheets to a correction.
 function proofId(proofKey){
  const word=crc32(utf.encode(JSON.stringify(proofKey))).toString(16).padStart(8,'0').toUpperCase()
  return 'RG-'+word.slice(0,4)+'-'+word.slice(4)
 }
 function analyze(input){
  const s=check(input),shift=fit(s,'shift'),affine=fit(s,'affine')
  const simpler=shift.risk<=affine.risk+.1&&!(shift.risk>s.goal&&affine.risk<=s.goal)
  const best=s.fit==='auto'?(simpler||affine.extreme?shift:affine):s.fit==='affine'?affine:shift
  const noise=Math.max(0,...s.sheets.flatMap(a=>s.sheets.flatMap(b=>a.map(([x,y],k)=>norm([x-b[k][0],y-b[k][1]])))))
  const maxTravel=Math.max(...sites(s).map(p=>norm(act(best.corr,p).map((v,i)=>v-p[i]))))
  const proofKey=[s.paper,s.flip,s.pages,...best.corr]
  const proofMax=s.proof?Math.max(...s.proof.map(v=>norm(v))):null
  const proofState=!s.proof?'none':!proofKey.every((n,i)=>n===s.proofKey[i])?'stale':proofMax>s.goal+1e-8?'miss':'pass'
  const estimate=best.extreme||maxTravel>7?'range':best.before<.075?'already':best.risk>=best.before-.001?'worse':
    best.risk>s.goal+1e-8?'unstable':best.room<s.limit-1e-7?'margin':'ready'
  const reason=estimate==='ready'?(proofState==='miss'?'paperMiss':proofState==='stale'?'stale':estimate):estimate
  return {s,shift,affine,best,noise,reason,estimate,proofKey,proofMax,proofState,canApply:reason==='ready',canProof:['ready','margin'].includes(estimate)}
 }
 function choose(mode,n){
  must(Number.isInteger(n)&&n>0&&n<=120,'pages')
  must(['pairs','backs','odd'].includes(mode),'settings')
  must(mode==='backs'||n%2===0,'pairs')
  return Array.from({length:n},(_,i)=>mode==='backs'||i%2===(mode==='pairs'?1:0))
 }
 return {identity,proofId,dims,sites,check,initial,demo,act,inverse,measure,matrix,clearance,required,residual,fit,analyze,choose}
})()
