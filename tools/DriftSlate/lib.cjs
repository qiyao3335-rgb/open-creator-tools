const fs=require('node:fs'),path=require('node:path'),read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const source=['wave.js','sync.js','sweep.js','sample.js','zip.js','delivery.js'].map(read).join('\n;\n')
module.exports={read,source,api:new Function(source+'\nreturn {validate,wave,block,header,render,mapper,pcm,fit,match,assess,listen,practice,coverage,delivery,report,inspectOverlap,spans,exportSweep}')()}
