'use strict';
const fs=require('node:fs');
process.chdir(__dirname);
const read=s=>fs.readFileSync(s,'utf8');
fs.mkdirSync('release',{recursive:true});
for(const ed of ['Pro','Demo']){
 const pro=ed==='Pro',script='const pro='+pro+';\n'+['clock','demo','zip','return','copy','review','app',...(pro?['pro']:[])].map(n=>read(n+'.js')).join('\n');
 new Function(script);
 const picker=(name,key)=>pro?'<button id="'+name+'Button" class="link" data-t="'+key+'"></button><input type="file" accept=".mid,.midi" hidden id="'+name+'Picker">':'<small data-t="example"></small>';
 const html=read('page.html').replaceAll('@ED@',ed).replace('@PICK1@',picker('source','open')).replace('@PICK2@',picker('target','ref')).replace('@RETURN@',pro?'<button class="loadReturn" id="returnButton" data-t="retOpen"></button><input type="file" accept=".mid,.midi" hidden id="returnPicker">':'<span data-t="retTrial" class="minor"></span>').replace('@CSS@',()=>read('style.css')).replace('@JS@',()=>script);
 fs.writeFileSync('release/TempoBerth-'+ed+'.html',html)
}
