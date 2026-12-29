'use strict'
const fs=require('node:fs'),{src,read}=require('./lib.cjs')
process.chdir(__dirname)
fs.mkdirSync('release',{recursive:true})
for(const mode of ['Demo','Pro']){
 const pro=mode==='Pro'
 const script=[src,read('strings.js'),read('ui.js'),pro?read('pro.js'):'','setup();'+(pro?'proUI()':'')].join('\n;\n')
 new Function(script)
 const fields={MODE:mode,CSS:read('style.css'),RETRY:pro?'<button id="replace" data-t="replace" hidden></button><input type="file" id="reprint" accept=".wav" hidden>':'',OPEN:pro?'<button class="acid" id="open" data-t="open"></button>':'',FORM:pro?read('pro.html'):'',SOURCE:script}
 const html=read('layout.html').replace(/@@([A-Z]+)@@/g,(_,k)=>fields[k])
 fs.writeFileSync('release/MinusGrid-'+mode+'.html',html)
 console.log(mode,Buffer.byteLength(html))
}
