'use strict'
const fs=require('node:fs')
process.chdir(__dirname)
const read=n=>fs.readFileSync(n,'utf8')
fs.mkdirSync('release',{recursive:true})
for(const mode of ['Demo','Pro']){
 const pro=mode==='Pro'
 const fields={MODE:mode,CSS:read('style.css'),OPEN:pro?'<button class="action" id="open" data-t="open"></button><input type="file" id="glb" hidden accept=".glb">':'',
 RESTORE:pro?'<button id="restore" data-t="restore" hidden></button><input type="file" id="json" hidden accept=".json">':'',
 SOURCE:['glb','solve','sample','zip','handoff','copy','paint','ui',...(pro?['review']:[])].map(n=>read(n+'.js')).join('\n;\n')+'\n;boot();'+(pro?'attach();':'')}
 new Function(fields.SOURCE)
 const html=read('index.html').replace(/@@([A-Z]+)@@/g,(_,k)=>fields[k])
 fs.writeFileSync('release/StrideLatch-'+mode+'.html',html)
 console.log(mode,Buffer.byteLength(html))
}
