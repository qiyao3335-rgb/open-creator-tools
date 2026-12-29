'use strict'
// Original non-musical calibration signals. No voice, song or third-party recording.
function practice(kind='leak'){
 const meta={rate:24000,ch:2,frames:288000},titles=['Anchor','Page','Room','Click','Stage','Bed','Dry']
 const list=titles.map(()=>AudioIO.wav(meta,false))
 let seed=8471
 const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1}
 let h=0,v=0
 for(let i=0;i<meta.frames;i++){
  const t=i/meta.rate
  h=h*.965+noise()*630;v=v*.7+noise()*510
  for(let c=0;c<2;c++){
   const base=Math.round((h+v+noise()*470)*(c?.75:1))
   const gate=t>=5.25&&t<6?1:Math.max(0,Math.sin(2.6*t-.45))**4
   const page=2*Math.round(gate*(noise()*1800+v*.54)*(c?.65:1))
   const room=Math.round(noise()*1050*Math.sin(1.1*t)**2)
   const click=Math.round(noise()*8600*Math.exp(-42*((t+.05*c)%.83)))
   const full=base+page+room+click
   const vals=[full,page,room,click,full-page+(t>=5.25&&t<6?page/2:0),base,full-room]
   if(kind==='cycle'){vals[4]=base;vals[5]=full-room;vals[6]=full-page}
   if(kind==='duplicate'){vals[4]=base;vals[5]=base;vals[6]=full-page}
   for(let j=0;j<vals.length;j++)list[j].d.setInt16(44+(i*2+c)*2,vals[j],true)
  }
 }
 const files=list.map(({b},i)=>new File([b],titles[i]+'.wav',{type:'audio/wav'}))
 return {files,recipe:[[-1,0,0],[-1,-1,-1],[0,-1,0]]}
}
