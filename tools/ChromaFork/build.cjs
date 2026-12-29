'use strict'
require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs')
process.chdir(__dirname)
const read=n=>fs.readFileSync(n,'utf8')
for(const mode of ['Demo','Pro']){
 const pro=mode==='Pro'
 const code='const pickerSource='+JSON.stringify(read('SlotPicker.gd'))+';\n'+['zip.js','pixels.js','regions.js','engine.js','sample.js','strings.js','ui.js','cut.js',...(pro?['restore.js','input.js']:[])].map(read).join('\n;\n')+'\n;boot();'+(pro?'attach();':'')
 new Function(code)
 const fields={MODE:mode,CSS:read('style.css'),SOURCE:code,OPEN:pro?'<button class="gold" id="open" data-t="open"></button><input hidden type="file" accept=".png,image/png" multiple id="files"><button id="restore" data-t="restore"></button><input hidden type="file" accept=".zip,application/zip" id="kitfile">':'<strong data-t="demo"></strong>'}
 const html=read('layout.html').replace(/@@([A-Z]+)@@/g,(_,k)=>fields[k])
 fs.writeFileSync('release/ChromaFork-'+mode+'.html',html)
 console.log(mode,Buffer.byteLength(html))
}
