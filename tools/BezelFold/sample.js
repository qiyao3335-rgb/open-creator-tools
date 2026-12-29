// Original geometric pixel frames. Draw the proof independently at final size.
const Example=(()=>{
const palette={
 normal:['141528','352441','693743','be5638','ff9254','ffd588','ffefbf','203754','31536c','50879c','86e1d3'],
 hover:['131c31','1a3349','155268','168b94','41d4b2','94fbd3','f1ffd9','243c63','365f83','48a4bc','ffe68b'],
 pressed:['160f25','272143','60356d','9c4990','dc74ac','ffa6c1','ffe1c8','382748','533568','885392','ffd46e'],
 disabled:['171929','28283a','37394e','54566b','7a7f93','a6b0c7','d4d6df','292e45','394057','515a73','8899b2']
}
function draw(role,w=112,h=44){
 const image=BF.blank(w,h),pal=palette[role].map(s=>s.match(/../g).map(v=>parseInt(v,16)))
 const put=(x,y,c)=>{if(c>=0)image.rgba.set([...pal[c],255],(y*w+x)*4)}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=Math.min(x,w-1-x),v=Math.min(y,h-1-y),r=Math.min(u,v),shade=y>=h/2
  let c=(x+y)%2?7:8
  if(r<8)c=[0,1,2,4,3,1,0,9][r]
  if(v<8&&u>=8)c=shade?[0,1,2,3,4,2,0,7][v]:[0,2,5,6,4,3,1,9][v]
  if(u<8&&v>=8)c=[0,1,5,4,3,2,0,9][u]
  if((v===3||v===4)&&u>=10)c=(x+v)%6<2?2:c
  if(u===3&&v>=10)c=y%4<2?5:3
  if(r>=8)c=(x+y)%2?7:8
  if(v===8&&u>=8)c=shade?9:1
  if(u+v<5)c=-1
  else if(u+v<8)c=u+v===5?0:u+v===6?5:3
  if(u<15&&v<14){
   const d=Math.abs(u-7)+Math.abs(v-7)
   if(d<=7)c=[6,10,9,7,0,5,3,0][d]
   if(d===2&&v<7)c=10
   if(u===12&&v===8)c=5
  }
  if(v>=8&&v<=10&&u>=13&&u<=19)c=(v===9&&u<=17)?5:u===18&&v===8?6:2
  if(u===8&&v>10&&v<15)c=5
  if(role==='pressed'&&v===9&&u>=20)c=shade?1:9
  put(x,y,c)
 }
 return image
}
function sample(){
 return Object.fromEntries(BF.roles.map(k=>[k,draw(k)]))
}
function proof(bad=false){
 const im=draw('hover',178,56)
 if(bad)for(const [x,y] of [[7,7],[8,7],[7,8]])im.rgba.set([255,30,102,255],(im.w*y+x)*4)
 return im
}
return {draw,sample,proof}
})()
