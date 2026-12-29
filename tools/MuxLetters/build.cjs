const fs=require('node:fs'),{source,read}=require('./lib.cjs')
process.chdir(__dirname)
for(const d of ['shop','release','tests/out'])fs.mkdirSync(d,{recursive:true})
const practice=Object.fromEntries(['pier.ass','master.mkv','delivery.mkv','partial.ass','Dock.ttc','Stage.ttc','Legacy.mkv','Dock.mkv'].map(n=>[n,fs.readFileSync('tests/fixtures/'+n).toString('base64')]))
for(const edition of ['Demo','Pro']){
 const pro=edition==='Pro'
 const body=source+';\nconst PRO='+pro+',example='+JSON.stringify(practice)+';\n'+read('app.js')+'\n'+read('desk.js')+'\n'+(pro?read('pro.js'):'')+'\npractice()'
 new Function(body)
 const html=read('layout.html').replaceAll('%%ED%%',edition).replace('%%OPEN%%',pro?'<button class="main" id="open" data-l="Open files|ファイルを開く"></button>':'').replace('%%INPUT%%',pro?read('inputs.html'):'').replace('%%CSS%%',()=>read('style.css')).replace('%%JS%%',()=>body)
 if(/<\/script/i.test(body)||/%%[A-Z]+%%/.test(html))throw Error('build')
 fs.writeFileSync('release/MuxLetters-'+edition+'.html',html)
}

