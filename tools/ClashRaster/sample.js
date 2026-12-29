// Original training pair. Integer silhouettes and five-tone palettes.
const Bots=(()=>{
 const W=80,H=56
 const framesA=[
 // duration, center, floor offset, glove center, arm height, active, extension
 [3,24,0,37,29,0,0],[2,21,2,32,30,0,0],[2,19,4,29,29,0,0],
 [2,29,-2,62,23,1,1],[2,31,-1,57,24,1,1],[3,30,0,48,27,0,1],[3,27,2,38,30,0,0],[4,24,0,37,29,0,0]
 ]
 const framesB=[[3,24,0,39,29,0,0],[3,21,2,33,31,0,0],[2,18,5,29,34,0,0],
 [2,25,2,56,30,1,1],[3,28,0,61,23,1,1],[2,30,-1,52,18,1,1],[4,28,2,43,25,0,1],[5,24,0,39,29,0,0]]
 function make(side){
  const poses=side?framesB:framesA,m=Clash.empty(W,H,4,2,0,poses.length,1)
  const art={w:4*W,h:2*H,rgba:new Uint8Array(4*W*2*H*4)}
  const palette=['0b1121','25334e','516684','aac2cf','fffbdf',...(side?['832146','e44355','ff8057','ffd274','fff3a6']:['125569','118d99','35e5c3','adffe3','e8fff7']),'ffc552','f27d46','a54339']
  const co=palette.map(v=>[...v.match(/../g).map(n=>parseInt(n,16)),255])
  poses.forEach(([ticks,c,k,fx,fy,on,ext],j)=>{
   const x0=j%4*W,y0=(j>>2)*H
   function box(x,y,w,h,n){
    for(let yy=Math.max(y,0);yy<Math.min(H,y+h);yy++)for(let xx=Math.max(x,0);xx<Math.min(W,x+w);xx++)art.rgba.set(co[n],((yy+y0)*art.w+x0+xx)*4)
   }
   function cut(x,y,w,h,n,b=1){
    box(x+b,y,w-b*2,h,n);box(x,y+b,w,h-b*2,n)
   }
   function panel(x,y,w,h,a=6,b=7){
    cut(x-1,y-1,w+2,h+2,0,2);cut(x,y,w,h,a);box(x+1,y,w-2,2,b);box(x+1,y+h-2,w-2,2,5)
   }
   const y=12+k,hip=38+k
   // Exhaust, counterweight and a visible wind-up.
   if(on){
    for(let s=0;s<3;s++){
     const l=c-13-s*4
     box(l-4,23+k+s*4,7,1,side?8:7)
     box(l-8,24+k+s*4,2,1,side?11:8)
    }
    if(side){
     box(fx-3,fy-10,17,1,8);box(fx+5,fy-12,10,1,7)
    }else{
     box(fx-12,fy-11,13,1,8);box(fx-7,fy-13,12,1,7)
    }
   }
   for(const s of [-1,1]){
    const foot=s<0?14+(on?-5:0):31+(ext?5:0),knee=Math.floor((foot+c+4*s)/2)
    cut(knee-4,hip-3,9,10,0,2);box(knee-2,hip,5,6,2)
    box(Math.min(foot,knee)-1,42,Math.abs(knee-foot)+4,4,0)
    cut(foot-5,42,13,6,0);cut(foot-4,43,11,4,s<0?5:6);box(foot-3,43,5,1,8);box(foot+3,44,3,2,7)
    box(foot-4,47,10,1,1)
   }
   cut(c-10,y+12,20,16,0,3);cut(c-8,y+13,16,14,1,2)
   panel(c-13,y+12,9,12);box(c-12,y+16,4,4,5);box(c-12,y+16,3,2,8)
   box(c-2,y+18,8,6,2);box(c-1,y+18,6,3,4);box(c-4,y+24,11,2,7);box(c+1,y+24,3,2,9)
   // Helmet. One round radio aerial, one swept-back crested helm.
   if(side){
    for(let i=0;i<7;i++){
     box(c-15+i,y-6+i,6,2,0);box(c-14+i,y-6+i,4,1,i<4?8:6)
     box(c-16+i,y+1+i,5,2,6)
    }
   }else{
    box(c-6,y-6,2,8,0);cut(c-8,y-9,6,6,0);cut(c-7,y-8,4,4,10);box(c-6,y-8,2,1,4)
   }
   cut(c-11,y,23,17,0,4);cut(c-10,y+1,21,15,6,3);cut(c-8,y+1,17,10,7,2)
   box(c-6,y+2,11,2,8);box(c-4,y+2,4,1,9)
   cut(c-4,y+5,16,10,0,2);cut(c-3,y+6,14,8,1);box(c-2,y+7,12,1,2)
   cut(c-11,y+6,7,8,0);cut(c-10,y+7,5,6,5);box(c-9,y+8,3,3,8)
   const lid=j===2?1:4
   box(c,y+9,2,lid,9);box(c+7,y+9,2,lid,9)
   if(side){box(c-1,y+8,3,1,7);box(c+2,y+9,2,1,7)}
   // Extendable arm and brass cuff.
   const sx=c+5,sy=y+18
   for(let dx=0;dx<=fx-sx;dx++){
    const yy=Math.round(sy+(fy-sy)*dx/Math.max(1,fx-sx))
    box(sx+dx,yy-4,1,9,0);box(sx+dx,yy-3,1,7,dx%5<2?2:1);box(sx+dx,yy-2,1,2,dx%5<2?3:2)
   }
   if(side){
    for(let d=0;d<17;d++){
     const half=Math.floor((16-d)/3)
     box(fx+d,fy-half-1,1,half*2+3,0);box(fx+d,fy-half,1,half+1,9);box(fx+d,fy+1,1,half,7)
    }
    panel(fx-6,fy-6,10,13);box(fx-2,fy-8,3,17,0);box(fx-1,fy-7,2,15,8);box(fx+1,fy-4,2,10,6)
   }else{
    cut(fx-10,fy-6,8,13,0);cut(fx-9,fy-5,6,11,10);box(fx-8,fy-4,2,6,4)
    panel(fx-6,fy-8,15,17);cut(fx-5,fy-7,13,11,7,2)
    box(fx+3,fy-5,3,9,8);box(fx-2,fy-6,5,2,9);box(fx+5,fy-3,3,1,6);box(fx+5,fy+1,3,1,6)
    cut(fx-5,fy+1,7,6,5);box(fx-4,fy+2,5,3,7)
   }
   if(on){box(fx-15,fy+6,9,1,8);box(fx-21,fy+8,12,1,7)}
   const f=m.frames[j];f.ox=24;f.oy=48;f.ticks=ticks
   f.hurt.push([c-9,y+1,19,25],[c-6,y+22,14,48-y-22])
   if(ext)f.hurt.push([c+8,fy-3,fx-c-11,7])
   if(on)f.hit.push(side?[fx-1,fy-4,17,9]:[fx-5,fy-7,14,15])
  })
  return {move:Clash.validate(m),art}
 }
 function pair(){
  const p=[make(0),make(1)],moves=p.map(q=>q.move),ref=Clash.copy(moves)
  ref[0].frames[3].hit[0][2]-=6
  return {images:p.map(q=>q.art),moves,ref,edge:96,g:72,d:0}
 }
 return {make,pair}
})()
