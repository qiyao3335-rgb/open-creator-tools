// Original synthetic sound-check. No recorded people, music or third-party samples.
function practiceFile(rate=48000){
 const frames=rate*10+1,data=new Uint8Array(44+frames*4),v=new DataView(data.buffer)
 const put=(i,s)=>AudioIO.put(v,i,s),u=(i,n)=>v.setUint16(i,n,true),w=(i,n)=>v.setUint32(i,n,true)
 put(0,'RIFF');w(4,data.length-8);put(8,'WAVEfmt ');w(16,16);u(20,1);u(22,2)
 w(24,rate);w(28,rate*4);u(32,4);u(34,16);put(36,'data');w(40,frames*4)
 let seed=3948128
 const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
 const clip=x=>Math.min(32767,Math.max(-32768,Math.round(x*32768)))
 let hiss=0,body=0,rumble=0,phase=0
 const buffer=new Float64Array(frames)
 for(let i=0;i<frames;i++){
  const t=i/rate
  hiss=.82*hiss+.18*noise();body=.93*body+.07*hiss;rumble=.98*rumble+.02*body
  phase+=2*Math.PI*(146+88*Math.sin(4.83*t)+32*Math.sin(11.93*t))/rate
  const carrier=.68*Math.sin(phase)+.17*Math.cos(phase*2.21)+hiss*.6+body*.32
  let env=.05+.09*Math.abs(Math.sin(10*t))+.13*Math.abs(Math.cos(4.9*t))
  for(const [p,g,dur] of [[1.03,2.72,.12],[2.86,2.11,.087],[4.55,2.54,.13],[6.45,3.12,.18],[8.58,2.39,.18]]){
   const q=(t-p)/dur
   if(Math.abs(q)<3)env+=g*Math.exp(-q*q)
  }
  buffer[i]=env*carrier+.13*hiss+.6*rumble
 }
 for(let i=0;i<frames;i++){
  const t=i/rate,s=buffer[i],delayed=buffer[Math.max(0,i-3)]
  let backup=delayed*.1+noise()*.00003
  if(t>2.35&&t<3.42)backup=Math.max(-1,Math.min(1,delayed))*.1
  if(t>8.15&&t<9.13)backup=noise()*.034
  v.setInt16(44+i*4,clip(s),true);v.setInt16(46+i*4,clip(backup),true)
 }
 return new File([data],'check.wav',{type:'audio/wav'})
}
