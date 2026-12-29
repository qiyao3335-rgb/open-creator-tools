'use strict';
require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'),{source,example}=require('./lib.cjs');
process.chdir(__dirname);
const file=n=>fs.readFileSync(n,'utf8');
const sample=example().map(set=>set.map(f=>({name:f.name,b64:f.bytes.toString('base64')})));
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro';
 const js=[source,'const PRO='+pro+',SAMPLE='+JSON.stringify(sample)+';',
 ...['copy.js','app.js','audio.js',...(pro?['pro.js']:[])].map(file),
 'setup();localeUI();samplePack();'+(pro?'setupPro();':'')].join('\n');
 new Function(js);
 const data={STYLE:file('style.css'),JS:js,ED:ed,PRO:pro?'<button id="load" data-t="load"></button><button id="open" class="solid" data-t="open"></button>':'',
 INPUTS:pro?'<input id="targetIn" accept=".ogg" type="file" multiple hidden><input id="refIn" accept=".wav,.ogg,.json,.txt" type="file" multiple hidden>':''};
 const page=file('shell.html').replace(/%%([A-Z]+)%%/g,(_,k)=>data[k]);
 fs.writeFileSync('release/LoopWharf-'+ed+'.html',page);console.log(ed,page.length)
}

