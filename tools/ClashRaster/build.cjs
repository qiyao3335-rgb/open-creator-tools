const fs=require('node:fs'),{src,read}=require('./lib.cjs')
process.chdir(__dirname)
fs.mkdirSync('release',{recursive:true})
for(const edition of ['Demo','Pro']){
 const pro=edition==='Pro'
 const code=[src,read('words.js'),read('render.js'),read('desk.js'),read('app.js'),pro?read('pro.js'):'','boot()'+(pro?';bindFiles()':'')].join(';\n')
 if(/<\/script/i.test(code))throw Error('script')
 new Function(code)
 const vals={edition,css:read('style.css'),code:';(()=>{\n'+code+'\n})()',dialog:pro?read('form.html'):'',
 proNav:pro?'<button id="restore" data-t="restore"></button><button id="store" data-t="store"></button>':'',
 sheet:pro?'<button id="load" class="bright" data-t="sheet"></button>':''}
 const html=read('page.html').replace(/%%(\w+)%%/g,(s,k)=>{if(!(k in vals))throw Error(k);return vals[k]})
 fs.writeFileSync('release/ClashRaster-'+edition+'.html',html)
 console.log(edition,Buffer.byteLength(html))
}
