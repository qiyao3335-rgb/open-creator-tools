'use strict'
const fs=require('node:fs'),path=require('node:path'),{read,source}=require('./lib.cjs')
fs.mkdirSync(path.join(__dirname,'release'),{recursive:true})
for(const edition of ['Demo','Pro']){
 const pro=edition==='Pro'
 const script=';(()=>{\n'+[source,read('words.js'),read('app.js'),pro?read('pro.js'):'','localize();load([practiceFile()],{},true)'].join(';\n')+'\n})();'
 new Function(script)
 const vars={edition,script,style:read('style.css'),open:pro?'<button id="open" class="prime" data-k="open"></button>':'',inputs:pro?read('inputs.html'):'',restore:pro?'<button id="recall" data-k="restore" hidden></button><input type="file" id="plan" hidden accept=".json">':''}
 const page=read('page.html').replace(/@([a-z]+)@/g,(_,k)=>vars[k])
 fs.writeFileSync(path.join(__dirname,'release','SparePeak-'+edition+'.html'),page)
}
