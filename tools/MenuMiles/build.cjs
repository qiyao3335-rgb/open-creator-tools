const fs=require('fs'),{read,source,Miles,cases}=require('./lib.cjs')
process.chdir(__dirname)
const native=JSON.parse(read('tests/edge.json')).cases
const practiceFolder='release/Practice'
fs.mkdirSync(practiceFolder,{recursive:true})
for(const [i,n] of [[6,'1-Wide'],[7,'2-Changed'],[8,'3-Fixed']]){
 fs.writeFileSync(practiceFolder+'/'+n+'.json',JSON.stringify(native[i],null,2))
}
const practicePlan=Miles.pair(native[6],native[7],{target:'Pad',probe:[3,2],edits:[{from:'Sound',dir:2,to:'Pad',old:'Sound'}]})
fs.writeFileSync(practiceFolder+'/Pinned.mmplan',JSON.stringify(Miles.project(practicePlan)))
const practice=[...cases.slice(0,4),native[7],native[6]]
practice.forEach(a=>Miles.parse(a))
const imports='<button id="swap" data-l="Swap|A/B 交換"></button><button id="open" data-l="Open files|ファイルを開く"></button><input id="openFiles" type="file" accept=".json,.mmplan" multiple hidden>'
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro'
 let script=source+'\nconst PRO='+pro+',cases='+JSON.stringify(practice).replaceAll('<','\\u003c')+';\n'+read('app.js')+'\n'+read('audit-ui.js')+'\n'+(pro?read('pro.js'):'')+'\nsample(1)\n'
 new Function(script)
 if(/<\/script/i.test(script))throw Error('script')
 const html=read('layout.html').replaceAll('%%ED%%',ed).replace('%%IMPORT%%',pro?imports:'').replace('%%CSS%%',()=>read('style.css')+'\n'+read('audit.css')).replace('%%JS%%',()=>script)
 fs.writeFileSync('release/MenuMiles-'+ed+'.html',html)
}

