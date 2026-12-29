'use strict'
const fs=require('node:fs')
process.chdir(__dirname)
const read=n=>fs.readFileSync(n,'utf8')
fs.mkdirSync('release',{recursive:true})
for(const mode of ['Demo','Pro']){
 const pro=mode==='Pro'
 const code=['engine.js','walk.js','sample.js','bridge.js','strings.js','report.js','ui.js','foot.js',...(pro?['pro.js','input.js']:[])].map(read).join('\n;\n')+'\n;boot();'+(pro?'attach();':'')
 new Function(code)
 const fields={SESSION:pro?'<div class="resume" id="session" hidden><span data-t="remember"></span><button id="checkpoint" data-t="checkpoint"></button><button id="resume" data-t="resume"></button><input id="reviewFile" type="file" accept=".json" hidden><strong id="response" role="status"></strong></div>':'',MODE:mode,CSS:read('style.css')+'\n'+read('foot.css'),SOURCE:code,DIALOG:pro?read('pro.html'):'',OPEN:pro?'<button id="open" class="primary" data-t="open"></button>':''}
 const html=read('layout.html').replace(/@@([A-Z]+)@@/g,(_,k)=>fields[k])
 fs.writeFileSync('release/SlotSurvey-'+mode+'.html',html)
 console.log(mode,Buffer.byteLength(html))
}
