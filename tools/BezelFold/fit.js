// Keep the art's minimum separate from the space consumed by text.
// The exported Button supplies custom_minimum_size. Each embedded StyleBox
// therefore only needs to report its real content padding.
const Fit=(()=>{
 const {need}=Pixels
 function parse(s){
  need(typeof s==='string'&&s.length<=2048,'fitSyntax')
  const lines=s.trim().split(/\r\n?|\n/).map(x=>x.trim())
  let font=16,source='manual'
  if(lines[0].startsWith('BF1')){
   const head=/^BF1 +([1-9][0-9]{0,2}) +(DEFAULT|CUSTOM)$/.exec(lines.shift())
   need(head&&Number(head[1])>=6&&Number(head[1])<=128,'fitSyntax')
   font=Number(head[1]);source=head[2].toLowerCase()
  }
  need(lines.length>=1&&lines.length<=32,'fitSyntax')
  const rows=lines.map(line=>{
   const v=/^([1-9][0-9]{0,5})(?:\s*[xX×,]\s*|\s+)([1-9][0-9]{0,5})$/.exec(line)
   need(v,'fitSyntax')
   return [Number(v[1]),Number(v[2])]
  })
  return {rows,font,source}
 }
 function phaseAtLeast(axis,n,cap){
  if(!axis.period)return n<=axis.n?axis.n:null
  const out=axis.min+Math.max(0,Math.ceil((n-axis.min)/axis.period))*axis.period
  return out<=cap?out:null
 }
 function layout(plan,w,h,spec){
  need(BF.dimensions(plan,w,h),'target')
  const enabled=spec?.enabled===true
  const input=enabled?parse(spec.metrics):{rows:[],font:16,source:'none'}
  const padding=enabled?spec.padding:[0,0,0,0]
  need(Array.isArray(padding)&&padding.length===4&&padding.every(x=>Number.isInteger(x)&&x>=0&&x<=512),'paddingError')
  const [l,r,t,b]=padding,delta=[l+r,t+b],axes=[plan.x,plan.y],actual=[w,h]
  const slot=[w-l-r,h-t-b]
  const largest=axes.map((_,k)=>Math.max(0,...input.rows.map(x=>x[k])))
  const limitingRows=axes.map((_,k)=>1+input.rows.findIndex(row=>row[k]===largest[k]))
  const min=axes.map((a,k)=>Math.max(a.min,largest[k]+delta[k]))
  const caps=[1024,512]
  const phaseMin=axes.map((a,k)=>phaseAtLeast(a,min[k],caps[k]))
  const grow=axes.map((a,k)=>phaseAtLeast(a,Math.max(actual[k],min[k]),caps[k]))
  const blocked=axes.map((a,k)=>min[k]>(a.period?caps[k]:a.n))
  const overflow=input.rows.flatMap(([x,y],j)=>x>slot[0]||y>slot[1]?[j+1]:[])
  return {enabled,...input,padding,slot,largest,limitingRows,min,phaseMin,grow,blocked,overflow,ok:!overflow.length}
 }
 // Preserve each pair of insets unless it competes with the text.
 function trim(f,w,h){
  if(!f?.enabled||f.ok||f.largest[0]>w||f.largest[1]>h)return null
  const p=f.padding.slice()
  for(const [j,n] of [w,h].entries()){
   const a=j*2,b=a+1,total=p[a]+p[b],avail=n-f.largest[j]
   if(total>avail){p[a]=Math.round(avail*p[a]/total);p[b]=avail-p[a]}
  }
  return p
 }
 function csv(f){
  const out=['Row,TextWidth,LineHeight,AvailableWidth,AvailableHeight,SpareWidth,SpareHeight']
  f.rows.forEach(([w,h],i)=>out.push([i+1,w,h,...f.slot,f.slot[0]-w,f.slot[1]-h].join(',')))
  return out.join('\r\n')+'\r\n'
 }
 return {layout,parse,csv,phaseAtLeast,trim}
})()
