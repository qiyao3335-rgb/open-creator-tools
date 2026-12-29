function pickFiles(id){$(id).value='';$(id).click()}
$('load').onclick=()=>pickFiles('files');
$('files').onchange=safe(async()=>{
 const files=Array.from($('files').files);if(!files.length)return;
 assert(files.length<=64&&files.every(f=>f.size<=6*1048576)&&files.reduce((s,f)=>s+f.size,0)<=16*1048576,'LIMIT');
 const input=[];
 for(const f of files){
   assert(fileOK(f.name),'FILES');let s;
   try{
     assert(!input.some(d=>d.name===f.name),'DUP');
     try{s=bytes(await f.arrayBuffer())}catch{throw Error('ENCODING')}
     input.push(readData(f.name,s))
   }catch(e){e.fileNameHint=f.name;throw e}
 }
 openSet(input,false)
});
$('loadFont').onclick=()=>pickFiles('fontFile');
$('fontFile').onchange=safe(async()=>{
 const f=$('fontFile').files[0];if(!f)return;
 assert(/\.(?:ttf|otf|woff2?)$/i.test(f.name)&&f.size<=20*1048576,'FONT');
 let face;
 try{face=await new FontFace('RKLocal',await f.arrayBuffer()).load()}catch{throw Error('FONT')}
 const conf={...fields(),family:'Local'};
 if(!question())return;
 if(localFace)document.fonts.delete(localFace.font);
 document.fonts.add(face);
 localFace={name:f.name,font:face};
 let custom=$('family').querySelector('[value=Local]');
 if(!custom){custom=new Option('Local','Local');$('family').add(custom)}
 custom.title=f.name;
 $('loadFont').removeAttribute('data-t');$('loadFont').textContent='＋ '+f.name;$('loadFont').title=f.name;
 const plan=model(conf,docs,pages);install(docs,sample,conf,pages,plan,true)
});
$('reuse').onclick=()=>pickFiles('profileFile');
$('profileFile').onchange=safe(async()=>{
 const f=$('profileFile').files[0];if(!f)return;
 assert(f.size<=128*1024,'PROFILE');
 let q;
 try{
   const v=JSON.parse(bytes(await f.arrayBuffer()));
   assert(v?.format==='RowKeeper-MZ-1.0'&&['Sans','Serif','Mono','Local'].includes(v.family),'PROFILE');
   if(v.family==='Local')assert(localFace&&localFace.name===v.fontFile,'PROFILE');
   q={family:v.family};
   for(const k of ['ui','font','icon','face','reserve']){
     assert(Number.isInteger(v[k])&&v[k]>=+$(k).min&&v[k]<=+$(k).max,'PROFILE');q[k]=v[k]
   }
   assert(v.cast&&typeof v.cast==='object'&&!Array.isArray(v.cast),'PROFILE');
   const rows=Object.entries(v.cast).map(([k,a])=>{
     assert(/^(G|[NPV]\[\d{1,5}\])$/.test(k)&&Array.isArray(a)&&a.every(s=>typeof s==='string'&&!/[|\n\r]/.test(s)),'PROFILE');
     return k+'='+a.join('|')
   }).join('\n');
   assert(rows.length<=8192,'PROFILE');q.cast=parseCast(rows);
   assert(JSON.stringify(q.cast)===JSON.stringify(v.cast),'PROFILE')
 }catch{throw Error('PROFILE')}
 const plan=model(q,docs,pages);
 if(question())install(docs,sample,q,pages,plan,true)
});
