const fs=require('fs')
process.chdir(__dirname)
const {core}=require('./lib.cjs')
const src=n=>fs.readFileSync(n,'utf8').trim()
fs.mkdirSync('release',{recursive:true})
const pics=Array.from({length:6},(_,i)=>fs.readFileSync('examples/page'+(i+1)+'.png').toString('base64'))
for(const ed of ['Pro','Demo']){
 const trim=s=>s.replace(/<!--PRO-->([\s\S]*?)<!--END-->/g,(_,h)=>ed==='Pro'?h:'').replace(/\/\*PRO\*\/([\s\S]*?)\/\*END\*\//g,(_,h)=>ed==='Pro'?h:'')
 const code=[core,"const edition='"+ed+"',examples="+JSON.stringify(pics),src('media.js'),trim(src('ui.js'))].join('\n')
 new Function(code)
 const html=trim(src('main.html')).replaceAll('[[ED]]',ed).replace('[[CSS]]',()=>src('style.css')).replace('[[JS]]',()=>code)
 fs.writeFileSync('release/InkQuota-'+ed+'.html',html+'\n')
}
