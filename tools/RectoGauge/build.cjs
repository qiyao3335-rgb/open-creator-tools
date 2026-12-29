'use strict'
const {common,read}=require('./lib.cjs'),fs=require('node:fs'),crypto=require('node:crypto')
process.chdir(__dirname)
const vendor=fs.readFileSync('vendor/pdf-lib.min.js')
if(crypto.createHash('sha256').update(vendor).digest('hex')!=='0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f')throw Error('vendor mismatch')
fs.mkdirSync('release',{recursive:true})
for(const edition of ['Pro','Demo']){
 const pro=edition==='Pro'
 const worker=read('vendor/pdf-lib.min.js')+'\n;'+common+';\n'+read('worker.js').replace('const {task,state,example,file}=ev.data',t=>t+(pro?'':"\n if(!['raw','proof','sample','report'].includes(task))return"))
 const script=';(()=>{\nconst workerCode="'+Buffer.from(worker).toString('base64')+'"\n;'+[read('fit.js'),read('zip.js'),pro?read('orders.js'):'',read('words.js'),read('app.js'),read('plot.js'),pro?read('pro.js'):'','localize();fill()'].join(';\n')+'\n})();'
 new Function(script);new Function(worker)
 const vars={edition,style:read('style.css'),script,job:pro?read('job.html'):'<section class="card try"><p data-t="demoNote"></p></section>',
 restore:pro?'<button id="restore" data-t="restore"></button><input id="profile" type="file" hidden accept=".json">':''}
 const html=read('page.html').replace(/@([a-z]+)@/g,(_,k)=>vars[k])
 fs.writeFileSync('release/RectoGauge-'+edition+'.html',html)
}
