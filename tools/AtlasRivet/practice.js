'use strict'
// Original 48-pixel courier with mirror-mounted wings.
function rover(i,paint=false){
 const rgba=new Uint8Array(48*48*4),w=48,h=48
 const pal=['181331','332655','f45754','fe8a41','ffbd44','ffed90','fffbe4','4fffea','3a9ac9','885bdf','fa557e','86ffc9'].map(x=>[...x.match(/../g).map(c=>parseInt(c,16)),255])
 const shift=[0,-1,-3,-2,0,2,3,2][i]
 const fill=(x,y,W,H,col)=>{for(let j=0;j<H;j++)for(let k=0;k<W;k++){
  const a=x+k,b=y+shift+j
  if(a>=0&&b>=0&&a<48&&b<48)rgba.set(pal[col],(b*48+a)*4)
 }}
 const body=paint?11:4,edge=paint?8:3
 const spin=[0,3,5,2,0,-3,-5,-3][i]
 for(let side=0;side<2;side++){
  const rect=(x,y,a,b,c)=>fill(side?48-x-a:x,y,a,b,c)
  for(let n=0;n<6;n++){
   const y=21+Math.round(n*spin/3)-n
   rect(11-n*2,y,4,10-n,0);rect(12-n*2,y+2,2,6-n,2);rect(12-n*2,y+2,2,2,10)
  }
  rect(14,29,7,8,0);rect(15,31,5,4,1);rect(16,32,4,2,8)
  for(let j=0;j<3;j++){
   const len=[5,6,8,6,5,3,4,3][i]
   rect(15+j,37,5-j*2,len-j*2+1,[2,4,6][j])
  }
  rect(9,18,8,13,0);rect(10,19,5,10,2);rect(11,19,3,4,3);rect(10,25,4,2,1)
 }
 fill(22,6,4,7,0);fill(22,6,2,5,8);fill(20,4,8,6,0);fill(21,3,6,8,0)
 fill(21,5,6,4,2);fill(22,4,4,3,10);fill(22,5,2,2,6)
 fill(12,15,24,15,0);fill(14,12,20,20,0);fill(17,10,14,24,0)
 fill(14,16,20,13,edge);fill(16,14,16,16,edge);fill(18,12,12,20,edge)
 fill(14,16,20,11,body);fill(16,14,16,14,body);fill(18,12,12,17,body)
 fill(17,15,4,2,6);fill(20,13,9,2,5)
 fill(14,19,20,7,0);fill(16,17,16,11,0);fill(16,19,16,5,1)
 const look=[0,1,1,1,0,-1,-1,0][i]
 for(const x of [18,27]){
  fill(x+look,i===4?23:20,3,i===4?1:5,7);if(i!==4)fill(x+look,20,2,2,6)
 }
 fill(22,25,4,1,8);fill(15,26,3,1,2);fill(30,26,3,1,2)
 fill(20,30,8,1,2);fill(22,29,4,2,5)
 if(i%2){fill(5,9,1,5,7);fill(3,11,5,1,7);fill(42,32,2,2,5)}
 else{fill(42,7,1,5,5);fill(40,9,5,1,5);fill(4,34,2,2,7)}
 return {w,h,rgba}
}
async function practice(){
 async function build(next){
  const frames=next?[5,2,7,1,6,3,0,4,6]:[0,1,2,3,4,5,6,7],cols=next?3:4
  const w=cols*48,h=Math.ceil(frames.length/cols)*48,atlas={w,h,rgba:new Uint8Array(w*h*4)}
  const g=next?'bc'.repeat(16):'a1'.repeat(16),ids=[],table=[]
  let text='fileFormatVersion: 2\nguid: '+g+'\nTextureImporter:\n  spriteMode: 2\n  spritePixelsToUnits: 32\n  spriteSheet:\n    serializedVersion: 2\n    sprites:\n'
  frames.forEach((k,i)=>{
   const name='Frame_0'+i,id=String(BigInt(next?107:91)*100000000000000n+BigInt(i+1)*(i%2?1n:-1n))
   ids.push(id)
   const x=i%cols*48,top=Math.floor(i/cols)*48
   Pixels.blit(atlas,rover(k,next&&k===4),x,top)
   const pivot=next&&k===2
   text+='    - serializedVersion: 2\n      name: '+name+'\n      rect:\n        serializedVersion: 2\n        x: '+x+'\n        y: '+(h-top-48)+'\n        width: 48\n        height: 48\n      alignment: '+(pivot?9:0)+'\n      pivot: {x: '+(pivot?0.5625:0.5)+', y: 0.5}\n      internalID: '+id+'\n'
   table.push('      '+name+': '+id)
  })
  return {g,ids,png:await Pixels.encode(atlas),meta:utf.encode(text+'    nameFileIdTable:\n'+table.join('\n')+'\n')}
 }
 const a=await build(false),b=await build(true)
 function anim(name,frames){
  const pp=frames.map(i=>'{fileID: '+a.ids[i]+', guid: '+a.g+', type: 3}')
  const series=pp.map((v,i)=>'    - time: '+i/8+'\n      value: '+v).join('\n')
  const text='%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n--- !u!74 &7400000\nAnimationClip:\n  m_Name: '+name+'\n  serializedVersion: 7\n  m_Compressed: 0\n  m_PPtrCurves:\n  - serializedVersion: 2\n    curve:\n'+series+'\n    attribute: m_Sprite\n    path: Jet\n    classID: 212\n    script: {fileID: 0}\n    flags: 2\n  m_SampleRate: 8\n  m_ClipBindingConstant:\n    genericBindings: []\n    pptrCurveMapping:\n    - '+pp.join('\n    - ')+'\n  m_AnimationClipSettings:\n    m_StartTime: 0\n    m_StopTime: '+frames.length/8+'\n  m_Events: []\n'
  return {name:name+'.anim',body:utf.encode(text)}
 }
 return {a,b,clips:[anim('Hover',[0,1,2,3,4,5,6,7,6,4,2,0]),anim('Flash',[5,4,3,2,7,0])],demo:true}
}
