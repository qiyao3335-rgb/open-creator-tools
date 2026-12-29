// Original non-musical timing test. No audio, notes, lyrics or external data.
function practice(){
 const text=(t,k,s)=>({t,b:[255,k,...utf.encode(s)]}),end=t=>({t,b:[255,47]}),bpm=(t,u)=>({t,b:tempoMsg(u)}),cc=(t,ch,id,val)=>({t,b:[176+ch,id,val]});
 const src=encodeMidi(480,[
  [text(0,3,'Transport'),bpm(0,500000),{t:0,b:[255,88,4,2,24,8]},end(5760)],
  [text(0,3,'Picture hits'),text(480,7,'Tail slate'),text(1920,7,'Door opens'),text(2880,7,'Sign lights'),text(3840,7,'Cut away'),text(4800,7,'Blackout'),end(5760)],
  [text(0,3,'Light fades'),...[0,480,970,1200,1440,1920,2160,2400,2640,2880,3120,3360,3840,4313,4800,5280].map((t,i)=>cc(t,0,20,[0,16,24,35,64,127,112,100,91,75,55,36,24,9,2,0][i])),end(5760)],
  [text(0,3,'Beat triggers'),...Array.from({length:12},(_,i)=>cc(i*480,1,21,i%4?0:127)),end(5760)]
 ]);
 const ref=encodeMidi(960,[[text(0,3,'Timing reference'),bpm(0,500000),bpm(1920,1000000),bpm(5760,400000),end(11520)]]);
 return {src,ref}
}
