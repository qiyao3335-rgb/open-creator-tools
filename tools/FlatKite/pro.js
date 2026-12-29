let importMode='alpha';
const choose=id=>{$(id).value='';$(id).click()};
on('load',async()=>{
  if(dirty&&!await ask(t('question'),t('discard')))return;
  const m=await dialog(t('opening'),t('openInfo'),[['cancel',false],['black','paper'],['transparent','alpha']]);
  if(m){importMode=m;choose('source')}
});
async function readFiles(files,m){
  const f=[...files].sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true})||(a.name<b.name?-1:a.name>b.name?1:0));
  insist(f.length>0&&f.length<=limits.frames&&f.reduce((n,v)=>n+v.size,0)<=64*1024*1024,'limit');
  insist(new Set(f.map(i=>i.name)).size===f.length,'dup');
  const result=[];
  for(let i=0;i<f.length;i++){
    const file=f[i];
    try{
      notify(t('working')+'  '+pad(i));
      insist(file.size<=limits.filesize,'png');
      const b=new Uint8Array(await file.arrayBuffer());
      const [w,h]=header(b);insist(w*h*f.length<=limits.total,'limit');
      const d=await decode(b,m,i?[result[0].w,result[0].h]:undefined);
      result.push({...d,hash:await fingerprint(b),name:file.name,mode:m})
    }catch(e){e.file=file.name;throw e}
  }
  return result
}
$('source').onchange=()=>run(async()=>{
  if(!$('source').files.length)return;
  const input=await readFiles($('source').files,importMode),edit=fresh(input),answer=solve(input,edit);
  adopt(input,edit,answer,false)
});
on('seed',()=>choose('painted'));
$('painted').onchange=()=>run(async()=>{
  const file=$('painted').files[0];if(!file)return;
  insist(file.size<=limits.filesize,'png');
  const g=s.graphs[k],d=await decode(new Uint8Array(await file.arrayBuffer()),'ref',[g.w,g.h]);
  const {anchors,mixed}=rgbaFromRef(g,d.p);
  insist(anchors.length,'noRef');
  const blank=anchors.filter(v=>!v[1]).length,paint=anchors.length-blank;
  const options=[['cancel',false]];
  if(paint&&(blank||mixed.length))options.push(['merge','merge']);
  options.push(['replace','replace']);
  const mode=await dialog(t('refTitle'),file.name+'  →  '+pad(k)+'\n'+anchors.length+' '+t('manual')+' · '+mixed.length+' '+t('mixed')+' · '+blank+' '+t('clear')+'\n\n'+
    (!paint?t('emptyRef')+'\n\n':'')+(options.length===3?paint+' '+t('mergeBody')+'\n\n':'')+t('refBody'),options);
  if(!mode)return;
  const edit=structuredClone(s.edit);edit[k].pins=mode==='merge'?colorMerge(g,edit[k].pins,anchors):anchors;
  update(edit);ref=k;$('from').value=ref;paintCanvas($('ref'),ref,false)
});
on('save',()=>download(new Blob([JSON.stringify(recipe(inks,s.edit))],{type:'application/json'}),'FlatKite.json'));
on('restore',()=>choose('saved'));
$('saved').onchange=()=>run(async()=>{
  const file=$('saved').files[0];if(!file)return;
  insist(file.size<=2*1024*1024,'recipe');
  const edit=parseRecipe(await file.text(),inks);
  if(await ask(t('restore'),t('restoreBody')))update(edit)
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});
