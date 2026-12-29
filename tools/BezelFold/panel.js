let fit=null
const fitSpec=()=>({enabled:$('labelMode').checked,metrics:$('metrics').value,padding:guards.map(k=>$('pad_'+k).valueAsNumber)})
const labelSample='BF1 16 DEFAULT\n39x23\n74x23\n83x23'
function resetFit(){
 $('labelMode').checked=false
 $('metrics').value=labelSample
 for(const [i,k] of guards.entries())$('pad_'+k).value=i<2?8:4
}
function initFit(){
 for(const k of guards){
  const name=node('span'),el=node('input'),label=node('label')
  name.dataset.t=k;el.id='pad_'+k;el.type='number';el.min=0;el.max=512
  el.oninput=()=>{view='art';refresh(false)}
  label.append(name,el);$('insets').append(label)
 }
 $('labelMode').onchange=()=>{view='art';refresh(false)}
 $('metrics').oninput=()=>{view='art';refresh(false)}
 $('fitSample').onclick=()=>{
  if($('metrics').value!==labelSample&&$('metrics').value.trim()&&!confirm(lang?'現在の計測値を見本に置き換えますか？':'Replace the current measurements with the sample?'))return
  $('metrics').value=labelSample;view='art';refresh(false)
 }
 $('trim').onclick=()=>{
  const {w,h}=get(),suggested=Fit.trim(fit,w,h)
  if(!suggested)return
  guards.forEach((k,i)=>$('pad_'+k).value=suggested[i])
  view='art';refresh(false)
 }
 $('grow').onclick=()=>{if(fit?.grow.every(v=>v!=null))aim(...fit.grow)}
 if(custom)$('meter').onclick=()=>downloadMeter()
}
function fitCheck(s,usable){
 const enabled=s.label.enabled
 $('fitIntro').hidden=enabled;$('fitEdit').hidden=!enabled
 $('fitBox').classList.toggle('enabled',enabled)
 for(const id of ['labelMode','metrics','fitSample','meter',...guards.map(k=>'pad_'+k)])if($(id))$(id).disabled=busy
 $('grow').disabled=true;$('trim').hidden=true;$('trim').disabled=busy;fit=null
 put('grow',t('growFit'))
 $('metrics').rows=Math.max(4,Math.min(7,1+s.label.metrics.split('\n',7).length))
 put('fitNote',t(custom?'measurePro':'measureNote'))
 put('fitBadge',enabled?'—':t('labelOff'))
 put('fitMsg','');put('measure',!plan?t('needNormal'):t('target'))
 $('measure').parentElement.parentElement.classList.remove('bad')
 if(!usable)return ''
 try{
  fit=Fit.layout(plan,s.w,s.h,s.label)
 }catch(e){
  const msg=problem(e)
  $('measure').parentElement.parentElement.classList.add('bad')
  put('measure',msg)
  return msg
 }
 if(!enabled)return ''
 const {slot,largest,rows,padding,overflow,blocked,ok,grow,source,font}=fit
 const canGrow=grow.every(v=>v!==null)
 const same=canGrow&&grow[0]===s.w&&grow[1]===s.h
 $('grow').disabled=busy||!canGrow||same
 put('grow',canGrow&&!same?t('growFit')+'  '+pair(...grow):t('growFit'))
 const trim=Fit.trim(fit,s.w,s.h)
 $('trim').hidden=!trim
 if(trim)put('trim',t('trimFit')+' · '+trim.join('/'))
 if(s.label.metrics===labelSample)put('fitNote',t('sampleMetric'))
 put('fitBadge',(rows.length-overflow.length)+' / '+rows.length+' · '+font+' px')
 $('measure').parentElement.parentElement.classList.toggle('bad',!ok)
 put('measure',t('labelArea')+' '+pair(...slot.map(x=>Math.max(0,x)))+'   /   '+t('labelNeed')+' '+pair(...largest))
 let msg=ok?t('fitPass'):t('fitAt')+' '+overflow.join(', ')
 if(blocked.some(Boolean))msg+=' · '+t('fitLimit')+' '+['X','Y'].filter((n,i)=>blocked[i]).join(' / ')
 else if(!canGrow&&!ok)msg+=' · '+t('fitMax')
 if(source==='custom')msg+=' · '+t('fontNote')
 put('fitMsg',msg)
 return ok?'':t('fitOverflow')
}
function drawFit(ctx,scale){
 if(!fit?.enabled||view!=='art')return
 const [l,r,t,b]=fit.padding,[w,h]=fit.slot,[x,y]=fit.largest
 if(w<=0||h<=0)return
 ctx.save()
 ctx.setLineDash([5,3]);ctx.lineWidth=1;ctx.strokeStyle='rgba(248,251,255,.86)'
 ctx.strokeRect(l*scale+.5,t*scale+.5,w*scale-1,h*scale-1)
 ctx.fillStyle=fit.ok?'#ffca5d33':'#ff5f8055'
 ctx.setLineDash([]);ctx.lineWidth=2;ctx.strokeStyle=fit.ok?'#ffcb65':'#ff6489'
 const sx=(l+(w-x)/2)*scale,sy=(t+(h-y)/2)*scale
 ctx.fillRect(sx,sy,x*scale,y*scale);ctx.strokeRect(sx+1,sy+1,Math.max(0,x*scale-2),Math.max(0,y*scale-2))
 ctx.restore()
}
function deliver(blob,name){
 const a=node('a');a.href=URL.createObjectURL(blob)
 a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
