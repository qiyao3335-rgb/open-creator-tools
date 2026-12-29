// Original joint animation. Coordinates in metres. Analytic two-link knees.
function exercise(){
 const doc={asset:{version:'2.0',generator:'StrideLatch / luojin'},scene:0,scenes:[{nodes:[0]}],nodes:[],animations:[],bufferViews:[],accessors:[],buffers:[]}
 let bytes=0
 const parts=[],names=['Pelvis','Spine','Chest','Neck','Head','Crown','LeftThigh','LeftLeg','LeftFoot','LeftToeBase','RightThigh','RightLeg','RightFoot','RightToeBase','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand']
 const parents=[-1,0,1,2,3,4,0,6,7,8,0,10,11,12,2,14,15,2,17,18]
 doc.nodes=names.map((name,i)=>{const children=names.map((_,j)=>j).filter(j=>parents[j]===i);return children.length?{name,children}:{name}})
 function buffer(data,type){
  const v=new Float32Array(data),i=parts.length
  parts.push(new Uint8Array(v.buffer));doc.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:v.byteLength})
  const a={bufferView:i,componentType:5126,count:data.length/(type==='SCALAR'?1:3),type}
  if(type==='SCALAR'){a.min=[0];a.max=[v.at(-1)]}
  doc.accessors.push(a);bytes+=v.byteLength;return i
 }
 const plus=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),times=(a,s)=>a.map(v=>v*s)
 for(const [name,N,speed,hold,yaw,offset,scuff]of [['Walk',120,1.5,.55,0,.1,0],['Diagonal run',80,3.2,.325,.72,.05,0],['Uneven stride',120,1.6,.5,0,.15,.19]]){
  const D=N/120,axis=[Math.sin(yaw),0,Math.cos(yaw)],side=[axis[2],0,-axis[0]],up=[0,1,0]
  const vec=(x,y,z)=>plus(times(side,x),plus(times(up,y),times(axis,z)))
  const joint=(u,v,limb,front)=>{
   const d=sub(v,u),m=times(plus(u,v),.5),l=hyp(...d)
   const projection=d.reduce((a,w,i)=>a+w*axis[i],0)/(l*l)
   return plus(m,times(unit(sub(axis,times(d,projection))),front*Math.sqrt(Math.max(0,limb*limb-l*l/4))))
  }
  const curves=names.map(()=>[])
  for(let j=0;j<=N;j++){
   const t=j/N,w=2*Math.PI*(t+offset),run=N===80
   const wave=Math.cos(w),p=[vec(.027*Math.sin(w),.901+(run?.037:.027)*Math.cos(w*2-.3),0)]
   p.push(plus(p[0],vec(0,.155,run?.045:.01)),plus(p[0],vec(0,.395,run?.135:.025)))
   p.push(plus(p[2],vec(0,.136,.025)),plus(p[2],vec(0,.262,.053)),plus(p[2],vec(0,.39,.055)))
   for(const k of [0,1]){
    const sign=k===0?-1:1,phase=mod(t+offset+k*.5,1),q=(phase-hold)/(1-hold)
    const dist=speed*D*(1+sign*scuff),swing=Math.max(0,Math.sin(Math.PI*clamp(q,0,1)))
    const z=dist*(phase<=hold?hold/2-phase:-hold/2-(1-hold)*q+q*q*(3-2*q))
    const ankle=vec(sign*.103,.08+(run?.275:.14)*swing*swing,z)
    const hip=plus(p[0],vec(sign*.098,0,0))
    p.push(hip,joint(hip,ankle,.49,1),ankle,plus(ankle,vec(0,-.046,.168)))
   }
   for(const sign of [-1,1]){
    const shoulder=plus(p[2],vec(sign*.224,.031,sign*.045*wave))
    const angle=(run?.86:.63)*sign*Math.cos(w-.07)-.22,lower=angle+(run?1.43:.71)
    const elbow=plus(shoulder,vec(.043*sign,-.3*Math.cos(angle),.3*Math.sin(angle)))
    p.push(shoulder,elbow,plus(elbow,vec(-sign*.039,-.283*Math.cos(lower),.283*Math.sin(lower))))
   }
   p.forEach((v,i)=>curves[i].push(...(i?sub(v,p[parents[i]]):v)))
  }
  const input=buffer(Array.from({length:N+1},(_,i)=>i/120),'SCALAR')
  const samplers=curves.map(v=>({input,output:buffer(v,'VEC3')}))
  doc.animations.push({name,channels:curves.map((v,i)=>({sampler:i,target:{node:i,path:'translation'}})),samplers})
 }
 doc.buffers.push({byteLength:bytes})
 return container(doc,parts)
}
function container(doc,parts){
 const j=utf.encode(JSON.stringify(doc)),n=(j.length+3)&~3,len=parts.reduce((t,v)=>t+v.byteLength,0)
 const b=new Uint8Array(28+n+len),v=new DataView(b.buffer)
 ;[0x46546c67,2,b.length,n,0x4e4f534a].forEach((x,i)=>v.setUint32(4*i,x,true))
 b.fill(32,20,20+n);b.set(j,20);v.setUint32(20+n,len,true);v.setUint32(24+n,0x004e4942,true)
 let pos=28+n;for(const p of parts){b.set(p,pos);pos+=p.byteLength}
 return b
}
