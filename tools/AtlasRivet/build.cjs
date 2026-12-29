'use strict'
const fs=require('fs')
process.chdir(__dirname)
const {source}=require('./lib.cjs')
fs.mkdirSync('release',{recursive:true})
const read=f=>fs.readFileSync(f,'utf8').trim()
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro'
 const js='(()=>{\n'+source+'\n;\n'+read('app.js').replace('@PRO',String(pro)).replace('@INPUT',()=>pro?read('open.js'):'')+'\n})()'
 new Function(js)
 if(/<\/script/i.test(js))throw Error('Script boundary')
 const html=read('page.html').replaceAll('@ED',ed) .replace('@AUDIT',pro?'<button id="audit" data-ja="照合">Verify</button>':'').replace('@OPEN',pro?'<button class="primary" id="open" data-ja="ファイルを開く">Open files</button>':'').replace('@FORM',()=>pro?read('open.html'):'').replace('@CSS',()=>read('style.css')).replace('@SCRIPT',()=>js)
 if((/type="file"/.test(html))!==pro)throw Error('Wrong file controls')
 fs.writeFileSync('release/AtlasRivet-'+ed+'.html',html+'\n')
}
