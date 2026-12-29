'use strict'
function example(){
 const fps='24',zero=frames('01:00:00:00',fps)
 function make(list){
  let at=zero
  return ['TITLE: Tide station','FCM: NON-DROP FRAME','',...list.flatMap(([key,s,n],i)=>{
   const row=[pad(i+1).padStart(3,'0'),key,'V','C',...[s,s+n,at,at+n].map(j=>tc(j,fps))].join('  ')
   at+=n
   return [row,'* FROM CLIP NAME: '+key+'.mov','']
  })].join('\n')
 }
 const before=make([['FOG',0,72],['GATE',0,48],['LIFT',0,48],['GATE',0,48],['PIER',0,72]])
 const after=make([['FOG',0,48],['PIER',0,72],['GATE',12,24],['BUOY',0,36],['LIFT',24,48],['FOG',48,24]])
 const sr=48000,n=sr*12
 function track(id){
  const data=new Uint8Array(n*2)
  let seed=773+id,lp=0
  for(let j=0;j<n;j++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const noise=seed/2147483648-1,t=j/sr
   const shot=t<3?0:t<5?1:t<7?2:t<9?3:4
   lp+=(noise-lp)*[.031,.16,.13,.45,.067][shot]
   // Procedural non-musical wind, air brake bursts and contact clicks.
   const delay=t%[.78,.66,.38,.24,1.18][shot]
   const burst=Math.exp(-delay*[9,16,22,34,5][shot])
   const value=id===0?lp*(.20+.8*burst):noise*burst*.16
   pcm(data,j*2,2,Math.round(30000*value))
  }
  return readWave(wave({ch:1,bits:16,block:2,sr},data),id?'Foley.wav':'Wind.wav')
 }
 return session({before,after,waves:[track(0),track(1)],mode:'name',fps,sample:true})
}
