'use strict';
const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const art=['ink01','ink02','ink03','ink04','ink05','ink06','ink07','ink08','key01','key08',...Array.from({length:8},(_,i)=>'sky'+(i+1)),'guide1'].map(f=>fs.readFileSync('demo/'+f+'.png').toString('base64'));
const btn=id=>'<button id="'+id+'" data-t="'+id+'"></button>';
fs.mkdirSync('release',{recursive:true});
for(const ed of ['Pro','Demo']){
 const pro=ed==='Pro',src=['regions','leaks','zip','png','session','copy','tracks','app',...(pro?['pro']:[])].map(n=>read(n+'.js')).join('\n');
 new Function(src);
 const fields={ED:ed,DEMO:!pro,DATA:JSON.stringify(art),OPEN:pro?btn('load')+btn('restore'):'',SAVE:pro?btn('save'):'',KEY:btn('end')+(pro?btn('seed'):'')+btn('resetFrame'),CSS:read('style.css'),JS:src};
 const html=read('page.html').replace(/@@FILES@@([\s\S]*?)@@FILES@@/,pro?'$1':'').replace(/@@([A-Z]+)@@/g,(_,f)=>fields[f]);
 if(html.includes('@@')||html.includes('function readFiles')!==pro)throw Error('boundary');
 fs.writeFileSync('release/FlatKite-'+ed+'.html',html);
}
