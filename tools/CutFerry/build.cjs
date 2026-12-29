'use strict'
const fs=require('node:fs')
process.chdir(__dirname)
const read=n=>fs.readFileSync(n,'utf8')
fs.mkdirSync('release',{recursive:true})
for(const mode of ['Demo','Pro']){
 const pro=mode==='Pro'
 const fields={MODE:mode,CSS:read('style.css'),CHECK:pro?'<div id="recall" hidden><button id="snapshot" data-t="snapshot"></button><button id="restore" data-t="restore"></button><input hidden type="file" id="checkpoint" accept=".json"></div>':'',OPEN:pro?'<button id="load" class="primary" data-t="open"></button>':'<span class="tag" data-t="demo"></span>',FORM:pro?read('form.html'):'',
 SOURCE:['zip.js','engine.js','wave.js','joins.js','sample.js','copy.js','view.js',...(pro?['review.js','pro.js']:[])].map(read).join('\n;\n')+'\n;boot();'+(pro?'attach();':'')}
 new Function(fields.SOURCE)
 const html=read('index.html').replace(/@@([A-Z]+)@@/g,(_,k)=>fields[k])
 fs.writeFileSync('release/CutFerry-'+mode+'.html',html)
 console.log(mode,Buffer.byteLength(html))
}
