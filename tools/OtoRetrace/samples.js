// Procedural pitched test pulses with distinct noisy attacks. No vocal recordings.
function sampleWav(pcm,rate=44100){
  const b=new Uint8Array(44+pcm.length*2),v=new DataView(b.buffer)
  const u=(i,n)=>v.setUint32(i,n,true),h=(i,n)=>v.setUint16(i,n,true)
  b.set(utf.encode('RIFF'));u(4,b.length-8);b.set(utf.encode('WAVEfmt '),8)
  u(16,16);h(20,1);h(22,1);u(24,rate);u(28,2*rate);h(32,2);h(34,16)
  b.set(utf.encode('data'),36);u(40,pcm.length*2);b.set(new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength),44)
  return b
}
function waveTrain(total,bursts){
  const pcm=new Int16Array(total*441/10)
  let seed=41
  for(const [t,d,hz] of bursts){
    const start=t*441/10,count=d*441/10
    let a=0
    for(let i=0;i<count;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const x=i/count,z=seed/2**31-1
      a+=Math.PI*2*hz*(1+.15*Math.sin(x*6)+.04*z)/44100
      pcm[start+i]=Math.round(9200*Math.sin(Math.PI*x)**.65*(.66+.21*Math.sin(x*17))*
        (.71*Math.sin(a)+.29*Math.sin(3*a)+.12*Math.sin(6*a)+z*(.05+.72*Math.exp(-18*x))))
    }
  }
  return pcm
}
function lesson(id){
  const old=new Map(),edited=new Map(),labels=[]
  const store=(f,a,b,lines)=>{
    old.set(f,sampleWav(a));edited.set(f,sampleWav(b))
    for(const s of lines)labels.push(f+'='+s)
  }
  const a=waveTrain(2000,[[240,260,184],[640,240,223],[1240,250,147],[1570,220,280]])
  const b=waveTrain(1000,[[70,310,212],[580,200,154]])
  if(id==='trim'){
    const c=new Int16Array(1560*44.1)
    c.set(a.subarray(5292,41454));c.set(a.subarray(50274,82908),36162)
    store('_hikari.wav',a,c,['- hi,210,80,-320,60,20','i ka,610,105,1090,85,25','a ri,1200,90,-320,75,18','i R,1540,100,180,80,-8'])
    const d=new Int16Array(1100*44.1);d.set(b,3528)
    store('_sora.wav',b,d,['- so,50,100,600,70,25','o ra,550,110,-250,80,15'])
    store('_umi.wav',b,b.slice(),['- u,50,80,-350,60,15'])
  }else if(id==='repeat'){
    const c=new Int16Array(2000*44.1);c.set(b);c.set(b.subarray(0,22050),57330)
    store('_sora.wav',b,c,['- so,50,100,-350,70,25','o ra,550,110,200,80,15'])
  }else{
    const c=a.slice();c[13230]+=1
    store('_hikari.wav',a,c,['- hi,210,80,-320,60,20','i ka,610,105,1090,85,25','a ri,1200,90,-320,75,18'])
    old.set('_umi.wav',sampleWav(b));labels.push('_umi.wav=- u,50,80,-350,60,15')
  }
  const bytes=utf.encode(labels.join('\r\n')+'\r\n')
  return {ini:parseOto(bytes,'utf-8'),old,edited}
}
