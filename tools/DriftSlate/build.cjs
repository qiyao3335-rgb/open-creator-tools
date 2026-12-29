'use strict'
const fs=require('node:fs'),{read,source}=require('./lib.cjs')
process.chdir(__dirname);fs.mkdirSync('release',{recursive:true})
for(const edition of ['Demo','Pro']){
 const pro=edition==='Pro'
 const script=';(()=>{\n'+[source,read('words.js'),read('app.js'),pro?read('pro.js'):'','localize();demo()'].join(';\n')+'\n})();'
 new Function(script)
 const vars={edition,script,style:read('style.css'),open:pro?'<button id="open" class="accent" data-k="open"></button>':'',inputs:pro?read('inputs.html'):''}
 const page=read('page.html').replace(/@([a-z]+)@/g,(_,k)=>vars[k])
 fs.writeFileSync('release/DriftSlate-'+edition+'.html',page);console.log(edition,page.length)
}
