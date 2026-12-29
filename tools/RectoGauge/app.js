const $=id=>document.getElementById(id),pro=!!$('browse')
let lang=+(navigator.language.startsWith('ja')),mode='tilt',sheet=0,focusSite=-1,state=Fit.demo(),result=null,dirty=false
let timer,client=null,documentFile=null,docInfo=null,cancelRun=null
const L=(a,b)=>lang?b:a,t=k=>(dict[k]||dict.error).split('|')[lang],live=()=>mode==='live'
const set=(id,value)=>$(id).textContent=value
function make(parent,tag,text='',cls=''){
 const a=document.createElement(tag);a.textContent=text;a.className=cls;parent.append(a);return a
}
function toast(x){
 clearTimeout(timer);set('toast',x);$('toast').hidden=!x
 if(x)timer=setTimeout(()=>$('toast').hidden=true,7500)
}
function localize(){
 document.documentElement.lang=lang?'ja':'en'
 set('lang',lang?'English':'日本語')
 document.querySelectorAll('[data-t]').forEach(a=>a.textContent=t(a.dataset.t))

}
function fill(){
 for(const k of ['paper','flip','goal','fit','safe','limit','pages'])$(k).value=state[k]??''
 $('mode').value=mode
 const fields=$('fields');fields.replaceChildren()
 state.sheets[sheet].forEach((v,i)=>{
  const row=make(fields,'div','','gridNums'),btn=make(row,'button',letters[i])
  btn.id='site'+i;btn.onclick=()=>magnify(focusSite===i?-1:i)
  for(let j=0;j<2;j++){
   const z=make(row,'input')
   z.type='number';z.min=-5;z.max=5;z.step='any';z.value=v[j]??''
   z.readOnly=!live();z.id=(j?'y':'x')+i;z.setAttribute('aria-label',letters[i]+' '+(j?'Y':'X'))
   z.oninput=()=>{if(!live())return;v[j]=Number.isFinite(z.valueAsNumber)?z.valueAsNumber:null;dirty=true;update()}
   z.onfocus=()=>{if(focusSite>=0&&focusSite!==i){focusSite=i;update()}}
  }
 })
 const tabs=$('tabs');tabs.replaceChildren()
 state.sheets.forEach((_,i)=>{
  const b=make(tabs,'button',(i===0?L('Sheet ','用紙 '):'')+(i+1))
  b.setAttribute('aria-pressed',i===sheet)
  b.onclick=()=>{sheet=i;fill()}
 })
 $('add').disabled=!live()||state.sheets.length>=5
 $('remove').disabled=!live()||state.sheets.length===1
 $('new').hidden=live();$('fresh').hidden=!live();$('mode').value=mode
 update()
}
function mm(x){return Number.isFinite(x)?x.toFixed(2)+' mm':'—'}
function update(){
 let error
 try{result=Fit.analyze(state)}catch(e){result=null;error=e.reason||'error'}
 const b=result?.best,reason=result?.reason||'pending'
 const ready=result?.canApply
 $('decision').className=ready?'':result?'warn':'wait'
 const displayReason=ready&&result.proofState==='pass'?'checked':reason
 set('status',t(displayReason))
 set('reason',result?t(displayReason+'Help'):t(error))
 $('orderNote').hidden=state.pages==='pairs'
 set('orderNote',state.pages==='odd'?t('oddHint'):t('handHint'))
 set('before',mm(b?.before));set('after',mm(b?.after))
 const stats=$('stats');stats.replaceChildren()
 const add=(key,value)=>{const r=make(stats,'div');make(r,'dt',key);make(r,'dd',value)}
 add(t('method'),b?t(b.kind):'—')
 add(state.sheets.length===1?L('Single fit','1 枚の推定'):t('validation'),mm(b?.risk))
 add(t('center'),mm(b?.center))
 add(t('noise'),state.sheets.length>1?mm(result?.noise):'—')
 let worst=null
 if(b)b.results.forEach((row,k)=>row.forEach((v,i)=>{
  const n=Math.hypot(...v.validation);if(!worst||n>worst.n)worst={n,i,k}
 }))
 set('marginNote',b?L('Minimum clear edge ','必要な余白 ')+b.required.toFixed(1)+' mm  ·  '+L('Worst ','最大誤差 ')+(worst.k+1)+' / '+letters[worst.i]:t('caution'))
 set('sourceNote',!live()?L('Read-only example. Start measuring to enter your own values.','作例は閲覧用です。測定を開始すると入力できます。'):state.sheets.length===1?L('One sheet cannot reveal feed variation. Three are recommended.','1 枚では給紙のばらつきを判定できません。3 枚を推奨します。'):L('Same printer and stock. Use fresh uncorrected sheets.','同じ機器と用紙で未補正の測定用紙を使います。'))
 $('sample').disabled=!ready;$('proof').disabled=!result?.canProof;$('report').disabled=!result
 $('overview').disabled=focusSite<0
 for(let i=0;i<5;i++)$('site'+i).setAttribute('aria-pressed',focusSite===i)
 set('units',focusSite<0?'mm   /   '+(sheet+1)+' of '+state.sheets.length:'0.5 mm')
 set('prompt',focusSite<0?t('view'):live()?t('zoom'):L('Example detail. Use All points to return.','作例の拡大。全体図で戻ります。'))
 draw()
 if(pro)showFile()
 recordView()
}
function editPoint(x,y){
 state.sheets[sheet][focusSite]=[x,y]
 dirty=true;fill();chart.focus({preventScroll:true})
}
function confirmLoss(message=t('discard')){
 const dlg=$('confirm');set('switchMessage',message);dlg.returnValue=''
 return new Promise(resolve=>{
  const form=dlg.querySelector('form')
  const finish=ok=>{form.onsubmit=dlg.oncancel=null;dlg.close();resolve(ok)}
  form.onsubmit=e=>{e.preventDefault();finish(e.submitter?.value==='yes')}
  dlg.oncancel=e=>{e.preventDefault();finish(false)}
  dlg.showModal()
 })
}
function replaceMode(next,s){
 state=s;mode=next;sheet=0;focusSite=-1;dirty=false
 if(pro)clearFile()
 toast('');fill()
}
async function switchMode(next){
 $('mode').value=mode
 if(next===mode||dirty&&!await confirmLoss())return
 const old=state,now=next==='live'?Fit.initial():Fit.demo(next==='pure'?'shift':next)
 now.paper=old.paper;now.flip=old.flip;now.pages=old.pages
 replaceMode(next,now)
}
$('mode').onchange=()=>switchMode($('mode').value)
$('new').onclick=()=>switchMode('live')
$('fresh').onclick=async()=>{
 if(!live()||!await confirmLoss(t('discard')))return
 replaceMode('live',{...Fit.initial(),paper:state.paper,flip:state.flip,pages:state.pages})
}
$('pages').onchange=async()=>{
 const next=$('pages').value
 $('pages').value=state.pages
 if(next===state.pages)return
 if(live()&&state.sheets.flat(2).some(Number.isFinite)){
  const yes=$('confirm').querySelector('button[value=yes]'),previous=yes.textContent
  yes.textContent=t('sameOrder')
  const ok=await confirmLoss(t(next)+' · '+t('differentOrder'))
  yes.textContent=previous
  if(!ok)return
 }
 state.pages=next
 if(live())dirty=true
 fill()
}
$('lang').onclick=()=>{lang=1-lang;localize();fill();toast('')}
$('overview').onclick=()=>magnify(-1)
$('help').onclick=()=>{
 $('manual').replaceChildren()
 guide.forEach((a,i)=>make($('manual'),'p',(i+1)+'. '+a[lang]))
 $('guide').showModal()
}
$('add').onclick=()=>{
 if(!live()||state.sheets.length>=5)return
 sheet=state.sheets.push(Fit.initial().sheets[0])-1;dirty=true;fill()
}
$('remove').onclick=async()=>{
 if(!live()||state.sheets.length<2)return
 if(state.sheets[sheet].flat().some(Number.isFinite)&&!await confirmLoss(L('Remove sheet ','用紙 ')+(sheet+1)+L(' and its measurements?',' の測定値を削除しますか？')))return
 state.sheets.splice(sheet,1);sheet=Math.max(0,sheet-1);dirty=true;fill()
}
for(const k of ['flip','paper'])$(k).onchange=async()=>{
 const current=$(k).value
 $(k).value=state[k]
 if(live()&&state.sheets.flat(2).some(Number.isFinite)&&!await confirmLoss(t('stockWarning')+' '+t('discard')))return
 delete state.proof;delete state.proofKey;state[k]=current
 if(live()){state.sheets=Fit.initial().sheets;sheet=0;focusSite=-1;dirty=false}
 if(pro)clearFile()
 fill()
}
for(const k of ['safe','goal','limit','fit'])$(k).oninput=()=>{
 state[k]=k==='fit'?$(k).value:$(k).valueAsNumber
 if(live())dirty=true
 update()
}
function download(blob,name){
 const link=make(document.body,'a');link.download=name;link.href=URL.createObjectURL(blob)
 link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),120000)
}
async function run(task,file){
 if(client)return
 toast('');$('working').showModal()
 let url
 try{
  const src=Uint8Array.from(atob(workerCode),c=>c.charCodeAt(0))
  url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
  client=new Worker(url)
  const data=await new Promise((resolve,reject)=>{
   const fail=x=>reject(Object.assign(Error(),{reason:x}))
   const limit=setTimeout(()=>fail('timeout'),45000)
   client.onmessage=e=>{clearTimeout(limit);resolve(e.data)}
   client.onerror=e=>{e.preventDefault();clearTimeout(limit);fail('error')}
   cancelRun=()=>{clearTimeout(limit);fail('cancel')}
   const extra=pro&&['job','trial'].includes(task)?jobOptions(task):{}
   client.postMessage({task,state,example:!live(),file,...extra})
  })
  if(data.error)throw {reason:data.error}
  if(task==='inspect')return data.rows
  const ref=task==='proof'?'-'+Fit.proofId(result.proofKey):task==='raw'?'-'+state.pages:''
  const name={trial:'Sheet-'+$('trialIndex')?.value,raw:'Calibration',proof:'Verification',job:'Corrected',sample:'Sample',report:'Readings'}[task]
  download(data.blob,'RectoGauge-'+name+'-'+state.paper+'-'+state.flip+ref+(['raw','proof','trial'].includes(task)?'.pdf':'.zip'))
  toast(t('done'))
  return true
 }catch(e){
  if(e.reason!=='cancel')toast(t(e.reason==='pairs'?'pairError':e.reason))
  return null
 }finally{
  client?.terminate();if(url)URL.revokeObjectURL(url)
  client=null;cancelRun=null;$('working').close()
 }
}
$('abort').onclick=()=>cancelRun?.()
$('working').oncancel=e=>{e.preventDefault();cancelRun?.()}
for(const id of ['raw','proof','sample','report'])$(id).onclick=async()=>{
 if(await run(id)&&id==='report')dirty=false
}
function recordView(){
 $('verification').hidden=!live()
 $('record').disabled=!result?.canProof
 $('proofID').hidden=!result?.canProof
 set('proofID',result?.canProof?Fit.proofId(result.proofKey):'')
 const record=state.proof
 const max=record?Math.max(...record.map(v=>Math.hypot(...v))):null
 const label=record?result?.proofState||'stale':'unverified'
 set('recordLabel',t(label)+(record?'  ·  '+mm(max):''))
 $('recordLabel').className=label==='pass'?'pass':record?'bad':''
}
function openCheck(){
 const host=$('checks');host.replaceChildren()
 if(!result?.canProof)return
 set('confirmID',L('Match the code on the printed sheet   ','確認用紙の番号と照合   ')+Fit.proofId(result.proofKey))
 const rows=(result.proofState==='stale'?Fit.initial().sheets[0]:state.proof||Fit.initial().sheets[0]).map(v=>v.slice())
 function refresh(){
  let max=0,valid=true
  rows.forEach((v,i)=>{
   const ok=v.every(a=>Number.isFinite(a)&&Math.abs(a)<=5)
   const dist=ok?Math.hypot(...v):null
   set('check'+i,ok?mm(dist):'—')
   $('check'+i).className=ok?(dist<=state.goal+1e-8?'pass':'bad'):''
   valid=valid&&ok
   if(ok)max=Math.max(max,dist)
  })
  const ok=max<=state.goal+1e-8
  $('keep').disabled=!valid
  set('outcome',valid?(ok?t('pass'):t('miss'))+'  ·  '+mm(max)+' / '+mm(state.goal):t('readings'))
  $('outcome').className=valid?ok?'pass':'bad':''
 }
 rows.forEach((v,i)=>{
  const row=make(host,'div','','checkrow')
  make(row,'b',letters[i])
  for(let j=0;j<2;j++){
   const e=make(row,'input')
   e.type='number';e.min=-5;e.max=5;e.step='any'
   e.id='v'+i+j;e.value=v[j]??'';e.setAttribute('aria-label','Proof '+letters[i]+' '+(j?'Y':'X'))
   e.oninput=()=>{v[j]=e.valueAsNumber;refresh()}
  }
  make(row,'b','—').id='check'+i
 })
 refresh()
 $('keep').onclick=()=>{
  state.proof=rows;state.proofKey=result.proofKey.slice();dirty=true
  $('checkDialog').close();update()
 }
 $('closeCheck').onclick=()=>$('checkDialog').close()
 $('checkDialog').showModal()
}
$('record').onclick=openCheck
new ResizeObserver(()=>draw()).observe($('surface'))
