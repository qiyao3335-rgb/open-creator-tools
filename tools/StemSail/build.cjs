'use strict'
require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8')
function core(pro){
 const pkg=read('vendor/fft.js').replace('module.exports = FFT;','')
 const files=['wave','zip','rpp','monitor','ship','practice',...(pro?['pro']:[])]
 return "'use strict';\nconst PRO="+pro+";\n/* fft.js 4.0.4\n"+read('vendor/FFT-License.txt')+'*/\n'+pkg+'\n;\n'+files.map(n=>read(n+'.js')).join('\n;\n')
}
if(require.main!==module)module.exports=new Function(core(true)+'\n;return {wave,block,sha,utf,project,readText,rewrite,autoPick,indexBank,propose,plan,restorePlan,model,usable,chooseRow,counts,evaluateRow,changeFile,scan,deliver,probe,analyze,exercise,testWave,openProject,listenBlock}')()
else for(const ed of ['Pro','Demo']){
 const pro=ed==='Pro'
 const script=core(pro)+'\n;\n'+read('words.js')+'\n;\n'+read('app.js')+'\n;\n'+(pro?read('import.js'):'')
 new Function(script)
 const page=read('shell.html').replaceAll('@ED@',ed).replace('@PRO@',()=>pro?read('import.html'):'').replace('@CSS@',()=>read('style.css')).replace('@SCRIPT@',()=>script)
 if(page.includes('webkitdirectory')!==pro||page.includes('async function openProject')!==pro||page.includes('id="rpp"')!==pro||page.match(/<\/script>/gi).length!==1||/localStorage|fetch\(|https?:\/\/|XMLHttpRequest|require\(|D:\\|C:\\Users/.test(page))throw Error('bundle boundary')
 fs.writeFileSync(path.join(__dirname,'release','StemSail-'+ed+'.html'),page)
}
