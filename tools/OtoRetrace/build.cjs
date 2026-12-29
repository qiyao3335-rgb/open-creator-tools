require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'),{source,read}=require('./lib.cjs')
process.chdir(__dirname)
for(const ed of ['Demo','Pro']){
  const pro=ed==='Pro',js=[source,read('words.js'),read('app.js'),pro?read('pro.js'):'','init()'].join('\n')
  new Function(js)
  if(/<\/script/i.test(js))throw Error('delimiter')
  const page=read('layout.html').replaceAll('EDITION',ed).replace('<!--IMPORT-->',()=>pro?read('input.html'):'').replace('/*STYLE*/',()=>read('style.css')).replace('/*SCRIPT*/',()=>';(()=>{\n'+js+'\n})()')
  fs.writeFileSync('release/OtoRetrace-'+ed+'.html',page)
  console.log(ed,Buffer.byteLength(page))
}
