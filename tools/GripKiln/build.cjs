'use strict'
const fs=require('node:fs'),{source,read}=require('./lib.cjs')
process.chdir(__dirname)
fs.mkdirSync('release',{recursive:true})
const imgs=Object.fromEntries(['ember','star','mallet','crystal'].map(k=>[k,fs.readFileSync('demo/'+k+'.png').toString('base64')]))
for(const pro of [false,true]){
 const edition=pro?'Pro':'Demo'
 const script=source+';\nconst pro='+pro+',timing='+read('demo/timing.json')+',demoImages='+JSON.stringify(imgs)+';\n'+read('words.js')+';\n'+read('app.js')+';\n'+read('action-ui.js')+';\n'+(pro?read('pro.js'):'')+';\nexample()'
 new Function(script)
 const imports=pro?'<button id="importTags" data-k="importTags"></button><input type="file" accept=".json" id="timingFile" hidden>':''
 const vars={edition,motions:read('motions.html').replace('@importTags@',()=>imports),style:read('style.css'),script,inputs:pro?read('inputs.html'):'',open:pro?'<button id="open" data-k="open"></button>':''}
 const html=read('page.html').replace(/@([a-z]+)@/g,(s,k)=>vars[k]??s)
 fs.writeFileSync('release/GripKiln-'+edition+'.html',html)
}
