'use strict'
function attach(){
 reviewActions()
 const form=$('input'),ack=$('ack')
 let working=false
 for(const fps of Object.keys(rates).sort((a,b)=>parseFloat(a)-parseFloat(b)||Number(isDF(a))-Number(isDF(b))))$('rate').add(new Option(displayRate(fps),fps))
 function showClock(){
  const clock=$('clock').value
  $('origin').disabled=clock==='bwf'
  $('syncTip').textContent=t('how_'+clock)
  $('syncTip').className=clock==='manual'?'manual':''
  for(const k of ['origin','start'])$(k).placeholder=k==='origin'&&clock==='bwf'?t('locked'):isDF($('rate').value)?'HH:MM:SS;FF':'HH:MM:SS:FF'
 }
 function diagnose(waves){
  if(!waves?.length)return
  $('diag').textContent=t('foundRef')+'  '+waves.map((w,i)=>pad(i+1)+' = '+(w.ref??'—')+'  ('+w.sr+' Hz)').join('   ·   ')
  $('diag').hidden=false
 }
 $('clock').onchange=()=>{
  if($('clock').value==='bwf')$('origin').value=''
  showClock()
 }
 $('rate').onchange=showClock
 $('load').onclick=()=>{stop();showClock();$('mistake').hidden=$('diag').hidden=true;ack.checked=false;form.showModal()}
 $('close').onclick=()=>form.close()
 form.oncancel=e=>{if(working)e.preventDefault()}
 form.oninput=e=>{if(e.target!==ack)ack.checked=false;$('mistake').hidden=$('diag').hidden=true}
 $('apply').onclick=async()=>{
  if(working)return
  working=true;form.inert=true
  const waves=[],bytes=[],clock=$('clock').value
  try{
   const a=$('before').files[0],b=$('after').files[0],files=[...$('files').files],fps=$('rate').value
   check(ack.checked&&Object.hasOwn(rates,fps),'required')
   check(a&&b&&files.length&&files.length<=4,'files')
   check(a.size<=2097152&&b.size<=2097152,'text')
   check(files.reduce((n,f)=>n+f.size,0)<=CAP,'size')
   for(const f of files){
    try{const raw=new Uint8Array(await f.arrayBuffer());waves.push(readWave(raw,f.name));bytes.push(raw)}
    catch(e){e.where='WAV '+(waves.length+1);throw e}
   }
   const readText=async(file,side)=>{
    try{const raw=await file.arrayBuffer();bytes.push(raw);return new TextDecoder('utf-8',{fatal:true}).decode(raw)}
    catch{check(false,'text',side)}
   }
   const next=session({clock,before:await readText(a,'A'),after:await readText(b,'B'),waves,fps,mode:$('mode').value,oldTC:$('origin').value.trim(),newTC:$('start').value.trim()})
   next.signature=await signature([...bytes,utf.encode(JSON.stringify([fps,next.origin,next.start,next.mode,...(clock==='bwf'?['bwf-midnight-v1']:[])]))])
   form.close()
   for(const k of ['before','after','files','origin','start','rate'])$(k).value=''
   $('clock').value='check';showClock()
   useModel(next)
   if(next.extra&&clock!=='bwf')tell((lang?'旧 WAV の末尾に未使用のサンプルがあります。開始 TC を確認してください。':'Unused samples at WAV tail. Verify your WAV start timecode. ')+' '+next.extra,true)
  }catch(e){
   if(['shift','missingRef','tail','late','midnight'].includes(e.code)||e.code==='aligned'&&waves.some(w=>w.ref!=null))diagnose(waves)
   $('mistake').hidden=false;write('mistake',errorLine(e));$('mistake').scrollIntoView({block:'nearest'})
  }finally{form.inert=false;working=false}
 }
}
