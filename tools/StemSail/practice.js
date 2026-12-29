// Short original test sounds. No recordings and no external media.
function testWave(name,seed,channels=1,options={}){
 const rate=options.rate||48000,count=options.count||76800,lag=options.lag||0
 const data=new Uint8Array(44+count*channels*2),dv=new DataView(data.buffer)
 const w=(i,v)=>dv.setUint16(i,v,true),u=(i,v)=>dv.setUint32(i,v,true)
 data.set(utf.encode('RIFF'));u(4,data.length-8);data.set(utf.encode('WAVEfmt '),8)
 u(16,16);w(20,1);w(22,channels);u(24,rate);u(28,rate*channels*2);w(32,channels*2);w(34,16);data.set(utf.encode('data'),36);u(40,data.length-44)
 for(let side=0;side<channels;side++){
  let k=seed+side*217,q=0
  for(let i=0;i<count+Math.abs(lag);i++){
   k=(Math.imul(k,1664525)+1013904223)>>>0
   const noise=k/2147483648-1,t=i/rate,cycle=(t*(seed%4+2)+.05*side)%1
   q=.8*q+.2*noise
   const env=(.08+.92*Math.exp(-4.7*cycle))*Math.min(1,100*t,Math.max(0,(count-i)/400))
   const v=env*(.35*q+.11*noise+.13*Math.sin((125+seed%9*58+side*80)*6.283185307*t+3*q))
   const r=i+lag
   if(r<0||r>=count)continue
   const x=(options.edit?Math.tanh(v*2.3)*.58:v)*(options.reverse?-1:1)
   w(44+2*(r*channels+(options.swap?1-side:side)),Math.round(x*32767))
  }
 }
 return new File([data],name,{type:'audio/wav'})
}
function exercise(){
 const titles=['Pulse','Gate','Rain','Heel'],ids=[1,2,1,1],seeds=[83,305,777,941],a=[],b=[]
 for(let j=0;j<4;j++){
  a.push(testWave(titles[j]+'.wav',seeds[j],ids[j]))
  b.push(testWave(titles[j]+'_rev.wav',seeds[j],ids[j],{edit:true,lag:j===1?576:0,count:j===3?75600:76800}))
  if(j===1||j===3)b.push(testWave(titles[j]+'_fixed.wav',seeds[j],ids[j],{edit:true}))
 }
 const lines=['<REAPER_PROJECT 0.1 "7.0/win64" 0','  TEMPO 120 4 4','  SAMPLERATE 48000 1 0']
 for(let j=0;j<4;j++){
  lines.push('  <TRACK','    NAME "'+titles[j]+'"','    VOLPAN 0.7 0 -1 -1 1')
  for(let k=0;k<(j<2?2:1);k++){
   lines.push('    <ITEM','      POSITION '+(j*1.1+.6*k).toFixed(3),'      LENGTH '+(j<2?'0.52':'1.0'),'      LOOP 0','      FADEIN 1 0.01 0 1 0 0 0','      FADEOUT 1 0.02 0 1 0 0 0','      NAME "'+titles[j]+' / '+(k+1)+'"','      SOFFS '+(k?'.78':'.1'),'      PLAYRATE 1 1 0 -1 0 0.0025','      <SOURCE WAVE','        FILE "Practice/'+titles[j]+'.wav"','      >','    >')
  }
  lines.push('  >')
 }
 lines.push('>','')
 return model(project(lines.join('\r\n')),indexBank(a),indexBank(b),rule0(),true)
}
