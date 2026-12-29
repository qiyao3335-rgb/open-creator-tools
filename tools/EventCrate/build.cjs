'use strict'
require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'),{source,read}=require('./lib.cjs')
process.chdir(__dirname)
for(const edition of ['Demo','Pro']){
 const pro=edition==='Pro'
 const choose=k=>pro?'<button id="'+k+'Button" data-i="load"></button><input id="'+k+'Files" type="file" accept=".json" multiple hidden>':''
 const script=[source,'const guideText='+JSON.stringify(read('Guide.txt'))+';',read('words.js'),read('app.js'),pro?read('input.js'):'','init()'].join('\n')
 new Function(script)
 if(/<\/script/i.test(script))throw Error('delimiter')
 const html=read('layout.html').replaceAll('EDITION',edition).replace('<!--SRC-->',choose('src')).replace('<!--DST-->',choose('dst')).replace('/*STYLE*/',()=>read('style.css')).replace('/*SCRIPT*/',()=>';(()=>{\n'+script+'\n})()')
 fs.writeFileSync('release/EventCrate-'+edition+'.html',html);console.log(edition,Buffer.byteLength(html))
}
