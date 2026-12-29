// Original workshop fixture. Short filtered noise bursts over a moving broadband bed.
function practice(kind='steady',rate=32000){
 const n=rate*(kind==='slip'?64:32),buf=new Float32Array(n+2*rate)
 let seed=823,lp=0
 function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1}
 let pulse=0,next=0,color=0
 for(let i=0;i<buf.length;i++){
  if(i>=next){pulse=.75;next=i+Math.floor((.10+.22*(noise()+1))*rate);color=.025+.055*(noise()+1)}
  pulse*=.9988
  lp+=(noise()-lp)*color
  buf[i]=lp*(.14+pulse*1.9)
 }
 function take(ref,iso=false){
  const v=new Float32Array(n)
  for(let i=0;i<n;i++){
   const t=i/rate
   const camera=(t-.145)/1.0015
   const local=kind==='slip'&&camera>=32.42&&camera<33.56?.043:0
   const j=ref?i+rate:(t-.145-(kind==='break'&&t>16?.048:0))*rate/1.0015+rate-local*rate,k=Math.floor(j),f=j-k
   if(iso){v[i]=bound((buf[k+1304]*(1-f)+buf[k+1305]*f)*.8,-.99,.99);continue}
   v[i]=bound((buf[k]*(1-f)+buf[k+1]*f)*(ref?.73:1)+.003*noise(),-.99,.99)
  }
  return new Blob([header(n,rate,1),pcm(v)])
 }
 return [take(true),take(false),take(false,true)]
}
