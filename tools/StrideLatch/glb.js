'use strict'
const utf=new TextEncoder(),clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),hyp=Math.hypot
function ok(v,code='bad'){if(!v)throw Object.assign(new Error(code),{code})}
const nat=n=>Number.isSafeInteger(n)&&n>=0
const fvec=(v,c)=>v!=null&&v.length===c&&Array.from(v).every(x=>Number.isFinite(x)&&Math.abs(x)<1e8)
const get=(a,i)=>{ok(nat(i)&&Array.isArray(a)&&a[i]!=null);return a[i]}
function array(a,max){ok(Array.isArray(a)&&a.length>0&&a.length<=max,'limit');return a}
const ID=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
function mul(a,b){
 const out=[]
 for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)out.push(a[i]*b[j]+a[4+i]*b[j+1]+a[8+i]*b[j+2]+a[12+i]*b[j+3])
 return out
}
function unit(a){
 const n=hyp(...a);ok(n>1e-10&&Number.isFinite(n),'rotation');return Array.from(a,v=>v/n)
}
function trs(t,r,s){
 const [x,y,z,w]=unit(r),[a,b,c]=s
 return [a*(1-2*(y*y+z*z)),a*2*(x*y+w*z),a*2*(x*z-w*y),0,
 b*2*(x*y-w*z),b*(1-2*(x*x+z*z)),b*2*(y*z+w*x),0,
 c*2*(x*z+w*y),c*2*(y*z-w*x),c*(1-2*(x*x+y*y)),0,...t,1]
}
function value(track,t){
 const {times:a,data:y,step,mode,prop}=track,rot=prop==='rotation',cubic=mode==='CUBICSPLINE',jump=step*(cubic?3:1)
 let i=0,k=a.length
 while(i+1<k){const m=(i+k)>>1;if(t>=a[m])i=m;else k=m}
 const at=i*jump+(cubic?step:0),to=at+jump
 if(t<=a[i]||i===a.length-1||mode==='STEP')return y.subarray(at,at+step)
 const dt=a[i+1]-a[i],p=(t-a[i])/dt,h=p*p,q=p*h
 const out=[]
 if(cubic){
  for(let j=0;j<step;j++)out[j]=(2*q-3*h+1)*y[at+j]+(q-2*h+p)*dt*y[at+step+j]+(3*h-2*q)*y[to+j]+(q-h)*dt*y[to-step+j]
 }else{
  let u=1-p,v=p
  if(rot){
   let dot=0;for(let j=0;j<4;j++)dot+=y[at+j]*y[to+j]
   const theta=Math.acos(Math.min(1,Math.abs(dot)))
   if(theta>1e-5){u=Math.sin((1-p)*theta)/Math.sin(theta);v=Math.sin(p*theta)/Math.sin(theta)}
   if(dot<0)v=-v
  }
  for(let j=0;j<step;j++)out[j]=u*y[at+j]+v*y[to+j]
 }
 return rot?unit(out):out
}
function label(s,d){return typeof s==='string'&&s.trim()?s.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,90):d}
function unpack(b){
 ok(b.byteLength>40&&b.byteLength<=134217728,'limit')
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),u=i=>dv.getUint32(i,true)
 ok(u(0)===0x46546c67&&u(4)===2&&u(8)===b.length&&u(16)===0x4e4f534a,'format')
 const n=u(12),pos=20+n
 ok(n<=12582912&&n%4===0&&pos+8<=b.length,'limit')
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(20,pos)))
 ok(doc?.asset?.version==='2.0'&&u(pos+4)===0x004e4942&&u(pos)%4===0&&pos+8+u(pos)===b.length,'format')
 ok(!doc.extensionsRequired?.length,'extensions')
 ok(doc.buffers?.length===1&&doc.buffers[0].uri===undefined&&!doc.images?.some(x=>x.uri!==undefined),'external')
 const size=doc.buffers[0].byteLength
 ok(nat(size)&&u(pos)>=size&&u(pos)-size<4)
 const nodes=array(doc.nodes,2048).map((x,i)=>{
  const t=x.translation??[0,0,0],r=x.rotation??[0,0,0,1],s=x.scale??[1,1,1]
  ok([t,r,s].every(Array.isArray)&&fvec(t,3)&&fvec(s,3)&&fvec(r,4)&&Math.abs(hyp(...r)-1)<.002)
  if(x.matrix!==undefined)ok(Array.isArray(x.matrix)&&fvec(x.matrix,16)&&x.matrix[15]===1&&[3,7,11].every(j=>x.matrix[j]===0)&&[x.translation,x.rotation,x.scale].every(a=>a===undefined))
  return {id:i,name:label(x.name,'Node '+i),p:-1,t,r,s,static:x.matrix!==undefined,local:x.matrix??trs(t,r,s)}
 })
 let links=0
 doc.nodes.forEach((x,i)=>{if(x.children!==undefined){
  ok(Array.isArray(x.children)&&x.children.length<=nodes.length)
  for(const j of x.children){const child=get(nodes,j);ok(child.p<0&&++links<nodes.length,'tree');child.p=i}
 }})
 const order=[],seen=new Set()
 function visit(i,d=0){
  ok(d<180,'tree');if(seen.has(i))return
  if(nodes[i].p>=0)visit(nodes[i].p,d+1)
  seen.add(i);order.push(i)
 }
 nodes.forEach((v,i)=>visit(i))
 ok(doc.animations?.length,'noanim')
 const clips=array(doc.animations,256).map((a,i)=>label(a.name,'Clip '+(i+1)))
 return {doc,nodes,order,clips,bin:b.subarray(pos+8,pos+8+size)}
}
function decode(source,ci){
 const {nodes,doc,bin}=source
 const a=get(doc.animations,ci),tracks=nodes.map(()=>new Map()),cache=new Map()
 let duration=0,budget=0,total=0
 function read(id,type){
  const v=get(doc.accessors,id),b=get(doc.bufferViews,v.bufferView),n=v.count,k={SCALAR:1,VEC3:3,VEC4:4}[type]
  ok(!v.sparse&&v.componentType===5126&&!v.normalized&&v.type===type&&b.buffer===0&&!b.extensions,'accessor')
  if(cache.has(id))return cache.get(id)
  const start=b.byteOffset??0,off=v.byteOffset??0,stride=b.byteStride??k*4
  ok(nat(n)&&n>0&&n<=300000&&nat(stride)&&stride%4===0&&stride>=k*4&&stride<=252,'limit')
  ok(nat(start)&&nat(off)&&nat(b.byteLength)&&(start+off)%4===0&&start+b.byteLength<=bin.length&&off+(n-1)*stride+k*4<=b.byteLength,'accessor')
  budget+=n*k;ok(budget<=6500000,'limit')
  const arr=new Float32Array(n*k),view=new DataView(bin.buffer,bin.byteOffset+start,b.byteLength)
  for(let i=0;i<n;i++)for(let j=0;j<k;j++){
   const x=view.getFloat32(off+i*stride+j*4,true)
   ok(Number.isFinite(x)&&Math.abs(x)<1e8,'number')
   arr[i*k+j]=x
  }
  cache.set(id,arr);return arr
 }
 let hasBones=false,stepped=false
 for(const channel of array(a.channels,4096)){
  const info=get(a.samplers,channel.sampler),prop=channel.target.path,id=channel.target.node
  const node=get(nodes,id),times=read(info.input,'SCALAR'),mode=info.interpolation??'LINEAR'
  ok((total+=times.length)<=3000000,'limit')
  ok(['LINEAR','STEP','CUBICSPLINE'].includes(mode),'interpolation')
  ok(times[0]>=0&&times.every((t,i)=>!i||t>times[i-1]),'times')
  duration=Math.max(duration,times.at(-1))
  if(prop==='weights')continue
  ok(['rotation','translation','scale'].includes(prop)&&!node.static&&!tracks[id].has(prop),'track')
  const step=prop==='rotation'?4:3,data=read(info.output,step===3?'VEC3':'VEC4')
  ok(data.length===times.length*step*(mode==='CUBICSPLINE'?3:1),'accessor')
  if(step===4)for(let p=mode==='CUBICSPLINE'?4:0;p<data.length;p+=mode==='CUBICSPLINE'?12:4)ok(Math.abs(hyp(...data.subarray(p,p+4))-1)<.002,'rotation')
  tracks[id].set(prop,{prop,step,times,data,mode});hasBones=true;stepped||=mode==='STEP'
 }
 ok(hasBones,'noanim');ok(duration>=.1&&duration<=12,'length')
 return {tracks,duration,stepped}
}
function sample(source,ci){
 const {nodes,order}=source,{tracks,duration,stepped}=decode(source,ci)
 const n=Math.round(120*duration),dt=duration/n
 ok((n+1)*nodes.length<=1100000,'limit')
 const pts=nodes.map(()=>new Float64Array((n+1)*3)),world=[]
 for(let j=0;j<=n;j++){
  const t=j===n?duration:j*dt
  for(const i of order){
   const node=nodes[i],q=tracks[i]
   const use=(k,def)=>q.has(k)?value(q.get(k),t):def
   const local=q.size?trs(use('translation',node.t),use('rotation',node.r),use('scale',node.s)):node.local
   const m=world[i]=node.p<0?local:mul(world[node.p],local)
   ok(m.every(v=>Number.isFinite(v)&&Math.abs(v)<1e8),'number')
   pts[i][j*3]=m[12];pts[i][j*3+1]=m[13];pts[i][j*3+2]=m[14]
  }
 }
 return {nodes,ci,pts,n,dt,duration,stepped}
}
function findFoot(nodes,s){
 const names=s===0?['left','l','左']:['right','r','右']
 let best=-1,score=0
 for(const x of nodes){
  const nm=x.name.toLowerCase().replace(/^.*:/,'').replace(/mixamorig\d*|[.\s_\-]/g,'')
  for(const [key,value]of [['foot',10],['ankle',9],['足首',9],['toebase',7],['toe',6],['つま先',6]])for(const side of names){
   if((nm===side+key||nm===key+side)&&value>score){score=value;best=x.id}
  }
 }
 return best
}
