'use strict'
require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'), {source,read,names}=require('./lib.cjs')
process.chdir(__dirname)
const practice=names.map(n=>[n,fs.readFileSync('tests/fixtures/'+n).toString('base64')])
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro'
 const script=source+'\n;const practiceFiles='+JSON.stringify(practice)+';\n'+read('app.js')+(pro?'\n'+read('restore.js')+'\n'+read('pro.js'):'')+'\nstart()'
 new Function(script)
 if(/<\/script/i.test(script))throw Error('delimiter')
 const page=read('layout.html').replaceAll('EDITION',ed).replace('/*STYLE*/',()=>read('style.css')).replace('<!--INPUT-->',pro?'<button id="recall" hidden></button><input id="plan" type="file" accept=".json" hidden><button id="open"></button><input id="pick" type="file" multiple accept=".pck" hidden>':'').replace('/*SCRIPT*/',()=>';(()=>{\n'+script+'\n})()')
 fs.writeFileSync('release/PackAccord-'+ed+'.html',page)
 console.log(ed,Buffer.byteLength(page))
}
