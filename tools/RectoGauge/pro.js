let secondFile=null,secondInfo=null,queue=null
function resetOrder(clearType=false){
 if(clearType)$('layout').value='paired'
 $('frontPages').value=$('backPages').value=''
 $('reverse').checked=false;$('trialIndex').value=1
}
function clearSecond(){secondFile=secondInfo=null;$('pdfB').value=''}
function clearFile(){
 documentFile=docInfo=null;$('pdf').value='';clearSecond();resetOrder(true)
}
function options(){
 const layout=$('layout').value,two=layout==='two',manual=layout==='manual'
 return {layout,front:manual||two?$('frontPages').value:'',back:manual||two?$('backPages').value:'',
  reverse:(layout==='halves'||two)&&$('reverse').checked}
}
function jobOptions(task){
 return {options:options(),second:$('layout').value==='two'?secondFile:undefined,
   trial:task==='trial'?$('trialIndex').valueAsNumber:0}
}
function focusSheet(scroll=false){
 const n=$('trialIndex').valueAsNumber,valid=queue&&Number.isInteger(n)&&n>=1&&n<=queue.sheets
 for(const button of $('sheetMap').children){
  const here=valid&&Number(button.dataset.sheet)===n
  button.setAttribute('aria-pressed',here?'true':'false')
  if(scroll&&here)button.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 $('trial').disabled=$('job').disabled||!valid
}
function showPlan(){
 const holder=$('sheetMap'),left=holder.scrollLeft,top=holder.scrollTop
 holder.replaceChildren()
 $('sheetArea').hidden=!queue
 if(!queue)return
 const {rows,sheets,omitted}=queue
 $('trialIndex').max=sheets
 set('queueCount',sheets+L(' sheets  ·  ',' 枚  ·  ')+rows.length+L(' output pages',' ページ出力'))
 $('omissions').hidden=!omitted.length
 set('omissions',L('Not included  ','出力しないページ  ')+omitted.join(', '))
 for(let i=1;i<=sheets;i++){
  const button=make(holder,'button','','pair')
  button.dataset.sheet=i
  const group=rows.filter(r=>r.sheet===i)
  make(button,'span',L('Sheet ','用紙 ')+i,'sheetID')
  const cells=make(button,'div','','sides')
  for(const item of group){
   const cell=make(cells,'span','','side '+(item.back?'rear':'face'))
   make(cell,'small',item.back?t('back'):t('face'))
   make(cell,'b',item.source+item.sourcePage)
  }
  make(button,'small',L('Output ','出力 ')+group.map(r=>r.page).join(' + '),'outpages')
  button.onclick=()=>{$('trialIndex').value=i;focusSheet()}
  holder.append(button)
 }
 holder.scrollLeft=left;holder.scrollTop=top
}
function showFile(warn=false){
 const config=options(),layout=config.layout,two=layout==='two',manual=layout==='manual'
 const paired=layout==='paired'
 $('layout').disabled=!live()
 $('browse').disabled=!live()
 $('browseB').disabled=!live()||!docInfo
 $('pickerB').hidden=!two;$('pageInputs').hidden=!manual&&!two;$('reverseLabel').hidden=!two&&layout!=='halves'
 for(const id of ['frontPages','backPages','reverse'])$(id).disabled=!live()
 set('layoutHelp',t('hint'+layout))
 const all=info=>info?L('All '+info.length+' pages','全 '+info.length+' ページ'):L('All pages','全ページ')
 $('frontPages').placeholder=two?all(docInfo):L('E.g. 1-3','例 1-3')
 $('backPages').placeholder=two?all(secondInfo):L('E.g. 4','例 4')
 set('lock',live()?L('Local print files','印刷用 PDF'):L('Use My measurements first','自分の測定値で有効'))
 function info(id,label,file,src){
  set(id,label+'   '+(file?file.name+' · '+src.length+L(' pages',' ページ'):t('pick')))
 }
 info('file','A',documentFile,docInfo);info('fileB','B',secondFile,secondInfo)
 set('sourceOrder',t('pagesMode')+'  /  '+t(state.pages))
 queue=null
 let error=''
 if(docInfo){
  try{
   must(!two||secondInfo,'needSecond')
   must(documentFile.size+((two&&secondFile?.size)||0)<=40*1048576,'heavy')
   queue=Orders.plan(state.pages,docInfo.length,two?secondInfo.length:0,config)
   const src={A:docInfo,B:secondInfo}
   const empty=queue.rows.find(r=>src[r.source][r.sourcePage-1].blank)
   if(empty){queue=null;throw {reason:'blankUsed',where:empty.source+empty.sourcePage}}
   const nums=queue.rows.filter(r=>r.back).map(r=>r.page)
   set('pageList',L('Pages to correct  ','補正ページ  ')+nums.join(', ')+'   /   '+L('Fronts unchanged  ','補正しない表  ')+(queue.rows.length-nums.length)+(state.pages==='odd'?'   ·   '+t('oddHint'):state.pages==='backs'?'   ·   '+t('handHint'):''))
  }catch(e){
   error=(e.where?e.where+'  ·  ':'')+t(e.reason==='pairs'?'pairError':e.reason)
   set('pageList',error)
   if(warn)toast(error)
  }
 }else set('pageList','')
 $('pageList').className=error?'blocked':''
 $('job').disabled=!live()||!queue||!result?.canApply
 $('trialIndex').disabled=!queue
 set('jobNote',!live()?t('jobLive'):!result?t('readings'):!result.canApply?t(result.reason+'Help'):!queue?t('jobPlan'):state.pages==='backs'?t('trialSingle'):t('trialHelp'))
 showPlan();focusSheet()
}
$('changeOrder').onclick=()=>{$('pages').scrollIntoView({block:'center'});$('pages').focus()}
$('trialIndex').oninput=()=>focusSheet(true)
$('layout').onchange=()=>{clearSecond();resetOrder();toast('');showFile()}
for(const id of ['frontPages','backPages','reverse'])$(id).oninput=()=>{$('trialIndex').value=1;toast('');showFile()}
for(const suffix of ['','B']){
 const field=$('pdf'+suffix)
 $('browse'+suffix).onclick=()=>{if(live()){field.value='';field.click()}}
 field.onchange=async()=>{
  const f=field.files[0]
  if(!f||!live())return
  if(suffix){clearSecond();$('backPages').value='';$('reverse').checked=false}
  else{documentFile=docInfo=null;field.value='';clearSecond();resetOrder()}
  $('trialIndex').value=1;showFile()
  const rows=await run('inspect',f)
  if(rows){
   if(suffix){secondFile=f;secondInfo=rows}
   else{documentFile=f;docInfo=rows}
  }
  showFile(!!rows&&!suffix&&$('layout').value==='paired')
 }
}
for(const task of ['job','trial'])$(task).onclick=async()=>{
 if(!documentFile||!live()||!result?.canApply||!queue||$(task).disabled)return
 if(await run(task,documentFile)&&task==='job')dirty=false
}
$('restore').onclick=()=>{$('profile').value='';$('profile').click()}
$('profile').onchange=async()=>{
 const f=$('profile').files[0]
 if(!f)return
 try{
  must(f.size<=32000,'badProfile')
  const obj=JSON.parse(await f.text())
  must(obj.example===false,'badProfile')
  const clean=Fit.check(obj)
  const inspected=Fit.analyze(clean)
  if(dirty&&!await confirmLoss())return
  replaceMode('live',clean)
  toast(obj.schema==='RectoGauge/1'?t('oldProfile'):inspected.proofState==='miss'?t('paperMissHelp'):inspected.proofState==='stale'?t('staleHelp'):
   L('Measurements restored. Choose the original PDF and check its page order.','測定値を復元しました。元の PDF を選択し、ページ順を確認してください。'))
 }catch{toast(t('badProfile'))}
}
