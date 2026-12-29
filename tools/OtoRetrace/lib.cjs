const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const source=['engine.js','zip.js','samples.js'].map(read).join('\n')
module.exports={source,read,api:new Function(source+'\nreturn {readWav,ns,ms,parseOto,span,findAll,pcmSearch,traceRow,timeFits,proposal,same,chosen,label,constrain,reconcile,allowed,resolved,analyze,patch,deliver,sampleWav,waveTrain,lesson,cell,utf}')()}
