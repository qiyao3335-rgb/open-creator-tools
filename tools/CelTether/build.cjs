require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const {source,read}=require('./lib.cjs'),fs=require('node:fs')
process.chdir(__dirname)
const media=['press.aseprite','contact.wav'].map(p=>fs.readFileSync('tests/practice/'+p).toString('base64'))
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro'
 const js=[source,read('preview.js'),read('words.js'),'const PRO='+pro+',guide='+JSON.stringify(read('Guide.txt'))+',demoBytes='+JSON.stringify(media),read('player.js'),read('app.js'),pro?read('pro.js'):'','language();practice()'].join('\n;\n')
 new Function(js)
 if(/<\/script/i.test(js))throw Error('delimiter')
 const values={SCRIPT:';(()=>{'+js+'\n})()',STYLE:read('style.css'),ED:ed,OPEN:pro?'<button id="open" data-t="open" class="primary"></button>':'',IMPORT:pro?read('pro.html'):''}
 const page=read('screen.html').replace(/%([A-Z]+)%/g,(_,k)=>values[k])
 fs.writeFileSync('release/CelTether-'+ed+'.html',page);console.log(ed,page.length)
}
