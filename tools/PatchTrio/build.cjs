'use strict';
require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'),path=require('node:path'),{source}=require('./lib.cjs');
process.chdir(__dirname);
const txt=n=>fs.readFileSync(n,'utf8');
function item(name){return {name,data:fs.readFileSync('tests/desk/'+name).toString('base64')}}
const local=fs.readdirSync('tests/desk/Assets',{recursive:true,withFileTypes:true}).filter(v=>v.isFile()).map(v=>item(path.relative('tests/desk',path.join(v.parentPath,v.name)).split(path.sep).join('/')));
const sample={old:item('Lumen-1.0.unitypackage'),incoming:item('Lumen-1.1.unitypackage'),local};
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro';
 const js=[source,'const PRO='+pro+',EXAMPLE='+JSON.stringify(sample)+';',
 ...['text.js','app.js',...(pro?['pro.js']:[])].map(txt),'attach();language();'+(pro?'setupPro();':'')+'practice()'].join('\n');
 new Function(js);
 const values={ED:ed,STYLE:txt('style.css'),JS:js,OPEN:pro?'<button id="open" data-t="open"></button>':'',DIALOG:pro?txt('inputs.html'):''};
 const html=txt('shell.html').replace(/%%([A-Z]+)%%/g,(_,s)=>values[s]);
 fs.writeFileSync('release/PatchTrio-'+ed+'.html',html);console.log(ed,html.length)
}

