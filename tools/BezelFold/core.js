const BF=(()=>{
const {need}=Pixels
const roles=['normal','hover','pressed','disabled']
const nat=(n,m,M)=>Number.isInteger(n)&&m<=n&&n<=M
const blank=(w,h)=>({w,h,rgba:new Uint8Array(4*w*h)})
function valid(im,preview=false){
 need(im&&nat(im.w,preview?3:8,preview?1024:512)&&nat(im.h,preview?3:8,512)&&im.rgba instanceof Uint8Array&&im.rgba.length===im.w*im.h*4,'size')
 need(Pixels.ink(im.rgba),'empty')
 return im
}
// A strip is a token of all pixels along the orthogonal axis, across all states.
// For a period p and a left guard a, the first unequal pair fixes the minimum
// right guard. Every longer interval would contain that unequal pair.
function axis(images,vertical,start,finish,freeze){
 const n=vertical?images[0].h:images[0].w
 need(nat(start,1,n-2)&&nat(finish,1,n-2)&&start+finish<n,'guard')
 const fixed={n,lo:start,hi:finish,period:0,seed:n,min:n}
 if(freeze)return fixed
 let best=fixed
 const mid=Math.floor((n-1)/2),m=vertical?images[0].w:images[0].h
 const views=images.map(({rgba})=>rgba.byteOffset%4?new Uint32Array(rgba.slice().buffer):new Uint32Array(rgba.buffer,rgba.byteOffset,rgba.length/4))
 for(let p=1;p<=Math.min(32,(n-start-finish)/2);p++){
  let stop=n-finish-p
  for(let x=stop-1;x>=start;x--){
   test:for(const view of views){
    const d=vertical?p*m:p,base=vertical?x*m:x,stride=vertical?1:n
    for(let k=0,j=base;k<m;k++,j+=stride)if(view[j]!==view[j+d]){stop=x;break test}
   }
   if(x>mid||stop-x<p||stop+p<=Math.floor(n/2))continue
   const hi=n-stop-p,seed=x+hi+p
   if(seed<best.seed||seed===best.seed&&(p<best.period||p===best.period&&Math.abs(x-hi)<Math.abs(best.lo-best.hi))){
    best={n,lo:x,hi,period:p,seed,min:seed+(n-seed)%p}
   }
  }
 }
 return best
}
const limit=(a,max)=>a.period?max:a.n
function snap(a,size,max){
 if(!a.period)return a.n
 const k=Math.max(0,Math.min(Math.floor((max-a.min)/a.period),Math.round((size-a.min)/a.period)))
 return a.min+k*a.period
}
const aligned=(a,n)=>a.period?(n-a.n)%a.period===0:a.n===n
function dimensions(plan,w,h){
 return nat(w,plan.x.min,limit(plan.x,1024))&&nat(h,plan.y.min,limit(plan.y,512))
}
function transform(im,w,h,u,v){
 const out=blank(w,h)
 for(let y=0;y<h;y++){
  const from=v[y]*im.w
  for(let x=0;x<w;x++){
   const i=(from+u[x])*4,j=(x+y*w)*4
   for(let k=0;k<4;k++)out.rgba[j+k]=im.rgba[i+k]
  }
 }
 return out
}
const pick=a=>Array.from({length:a.seed},(_,i)=>i<a.seed-a.hi?i:i+a.n-a.seed)
function reduce(im,{x,y}){
 need(im.w===x.n&&im.h===y.n,'family')
 return transform(im,x.seed,y.seed,pick(x),pick(y))
}
const spread=(a,n)=>Array.from({length:n},(_,i)=>!a.period||i<a.lo?i:i>=n-a.hi?a.seed-n+i:a.lo+(i-a.lo)%a.period)
function expand(im,plan,w,h){
 const {x,y}=plan
 need(dimensions(plan,w,h)&&im.w===x.seed&&im.h===y.seed,'target')
 return transform(im,w,h,spread(x,w),spread(y,h))
}
function diff(a,b,paint=false){
 need(a.w===b.w&&a.h===b.h,'target')
 const {w,h}=a,heat=paint?blank(w,h):null
 let count=0,left=w,top=h,right=-1,bottom=-1
 for(let i=0;i<a.rgba.length;i+=4){
  let same=true
  for(let j=0;j<4;j++)if(a.rgba[i+j]!==b.rgba[i+j])same=false
  if(heat){
   const v=40+Math.floor(a.rgba[i+1]*0.48)
   heat.rgba.set(same?[v,v,v,a.rgba[i+3]]:[255,41,111,255],i)
  }
  if(!same){
   count++
   const x=(i/4)%w,y=Math.floor(i/4/w)
   left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)
  }
 }
 return {count,box:count?[left,top,right,bottom]:null,heat}
}
function analyze(inputs,g,freeze=[false,false]){
 need(inputs&&Object.hasOwn(inputs,'normal')&&Object.keys(inputs).every(k=>roles.includes(k)),'normal')
 const keys=roles.filter(k=>Object.hasOwn(inputs,k)),images=keys.map(k=>valid(inputs[k]))
 const {w,h}=images[0]
 need(images.every(im=>im.w===w&&im.h===h),'family')
 need(Array.isArray(g)&&g.length===4&&Array.isArray(freeze)&&freeze.length===2&&freeze.every(x=>typeof x==='boolean'),'guard')
 const x=axis(images,false,g[0],g[1],freeze[0]),y=axis(images,true,g[2],g[3],freeze[1])
 const plan={x,y,keys,reduced:{},savings:1-x.seed*y.seed/(w*h),active:!!(x.period||y.period)}
 for(const key of keys){
  const piece=reduce(inputs[key],plan)
  need(!diff(inputs[key],expand(piece,plan,w,h)).count,'verify')
  plan.reduced[key]=piece
 }
 return plan
}
function compare(plan,proofs){
 return Object.entries(proofs).map(([key,im])=>{
  valid(im,true)
  need(plan.keys.includes(key),'normal')
  const {w,h}=im
  if(!dimensions(plan,w,h))return {key,w,h,count:null,box:null}
  const {count,box}=diff(expand(plan.reduced[key],plan,w,h),im)
  return {key,w,h,count,box}
 })
}
function generate(inputs,proofs,g,freeze,w,h){
 const plan=analyze(inputs,g,freeze),checks=compare(plan,proofs)
 need(plan.active,'fixed');need(dimensions(plan,w,h),'target')
 need(checks.every(c=>c.count===0),'proofFail')
 return {plan,checks}
}
return {roles,analyze,compare,generate,diff,expand,reduce,dimensions,snap,aligned,blank,valid,limit}
})()
