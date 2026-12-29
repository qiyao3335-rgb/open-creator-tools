let audit=null,returnSource=null,returnEpoch=0,loadingReturn=false,returnError=''
function clearReturn(){
 returnEpoch++;loadingReturn=false;returnSource=null;audit=null;returnError=''
 $('trial').value=''
 if($('kind').value==='flag'){$('kind').value='content';page=0;selection=null}
}
function getResolution(){
 const s=$('desired').value.trim()
 if(!s)return 0
 if(!/^\d{1,5}$/.test(s)||+s<1||+s>32767){
  $('desired').setAttribute('aria-invalid','true')
  throw Error(w('wrongResolution'))
 }
 return +s
}
function evaluateCheck(){
 audit=null
 if(returnSource){
  try{
   const {kind,data}=returnSource
   audit=compareReturn(input,out,kind==='file'?data:projectImport(out,kind),parseFloat($('limit').value))
  }catch(e){returnSource=null;returnError=e.message}
 }
}
function renderCheck(){
 const a=audit,err=loadingReturn?w('taking'):returnError?w('badCheck')+returnError:''
 set('export',w(a?'checkExport':'export'))
 set('checkError',err);$('checkError').hidden=!err
 $('clearCheck').hidden=!a&&!err
 $('flagOption').disabled=$('flagOption').hidden=!a
 $('returnHead').hidden=$('resultBox').hidden=!a
 if(!a)return
 const {kind,name}=returnSource
 const mode=kind==='file'?name:kind==='ignore'?w('ignore'):kind+' PPQ'
 set('checkFile',w(kind==='file'?'actual':'simulated')+'  /  '+mode)
 set('checkMode',out.pp+' → '+a.pp+' PPQ')
 const desc=[]
 if(a.skipped.length){
  if(a.skipped[0].status==='layout')desc.push(w('trackChange'))
  else desc.push(w('mismatch')+' '+w('skipped')+' · '+a.skipped.map(t=>t.i+1).join(', ')+'.')
 }
 if(a.noTempo)desc.push(w('noMap'))
 if(a.mapChanged)desc.push(w('mapDifferent'))
 if(!a.rows.length)desc.push(w('noRows'))
 else if(!a.flags&&!a.skipped.length&&!a.mapChanged&&!a.noTempo)desc.push(w('clean'))
 if(a.flags)desc.push(w('overBudget')+' '+a.over+' · '+w('offGrid')+' '+a.beat+' · '+w('coalesce')+' '+a.merged+'.')
 if(kind!=='file'&&kind!=='ignore')desc.push(w('useRounded'))
 desc.push(w('auditTip'))
 $('resultBox').className=a.flags||a.skipped.length||a.mapChanged||a.noTempo||!a.rows.length?'risk':''
 $('checkSummary').replaceChildren()
 for(const [label,v] of [['compared',a.rows.length],['flagged',a.flags],['peakCheck',a.rows.length?a.peak.toFixed(3)+' ms':'—'],['merge',a.merged]]){
  const d=add($('checkSummary'),'div')
  add(d,'span',w(label));add(d,'strong',v)
 }
 set('auditStatus',desc.join(' '))
 $('findFlag').disabled=!a.worst
 $('onlyFlags').disabled=!a.flags
}
function showCheck(){
 if(!out||busy)return
 evaluateCheck();renderCheck();filter();$('export').disabled=loadingReturn
}
function showRisks(jump){
 if(!audit?.worst)return
 $('trackFilter').value='*';$('kind').value=audit.flags?'flag':'content'
 page=0;selection=null;filter()
 if(jump){
  const index=pool.indexOf(audit.worst.x)
  if(index<0)return
  page=Math.floor(index/size);selection=pool[index].e;showPage()
  document.querySelector('.plot').scrollIntoView({block:'start'})
 }else document.querySelector('.ledger').scrollIntoView({block:'nearest'})
}
function checkCaption(x){
 if(!audit||!isContent(x.e))return ''
 const y=audit.byEvent.get(x.e)
 if(!y)return '  /  '+w('skipLabel')
 return '  /  '+[w('vsAim')+ms(y.shift),y.grid?w('offGrid'):'',y.merged?w('coalesce'):''].filter(Boolean).join(' · ')
}
function attachReturn(){
 $('trial').onchange=()=>{
  const kind=$('trial').value
  clearReturn()
  if(kind){returnSource={kind};$('trial').value=kind}
  showCheck()
 }
 $('clearCheck').onclick=()=>{clearReturn();showCheck()}
 $('checkOnly').onclick=()=>{
  if(!out||!audit||busy||loadingReturn)return
  const files=new Map()
  auditFiles(files,audit,returnSource.kind)
  download(zip(files),'TempoBerth-check.zip')
 }
 $('onlyFlags').onclick=()=>showRisks(false)
 $('findFlag').onclick=()=>showRisks(true)
 $('desired').oninput=()=>render()
 $('ppAuto').onclick=()=>{$('desired').value='';render()}
}
