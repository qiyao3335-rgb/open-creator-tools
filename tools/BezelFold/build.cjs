require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'),{src,read}=require('./lib.cjs')
process.chdir(__dirname)
for(const edition of ['Demo','Pro']){
 const pro=edition==='Pro'
 const script=[src,'const guide='+JSON.stringify(read('Guide.txt')),read('words.js'),read('panel.js'),read('app.js'),pro?read('pro.js')+';\nconst meterSource='+JSON.stringify(read('meter.gd'))+';\n'+read('meter.js'):'','boot()'].join(';\n')
 new Function(script)
 if(/<\/script/i.test(script))throw Error('script delimiter')
 const vars={edition,meter:pro?'<button id="meter" type="button" data-t="getMeter"></button>':'',css:read('style.css'),script:';(()=>{\n'+script+'\n})()',
 new:pro?'<button id="newSet" class="primary" data-t="new"></button><input id="upload" type="file" accept=".png,image/png" hidden>':'',
 proof:pro?'<button id="addProof" data-t="uploadProof"></button><button id="removeProof" data-t="removeProof"></button>':''}
 const html=read('page.html').replace(/@([A-Za-z]+)@/g,(_,k)=>vars[k])
 fs.writeFileSync('release/BezelFold-'+edition+'.html',html)
}
