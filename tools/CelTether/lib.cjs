const fs=require('node:fs'),path=require('node:path')
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8')
const source=['formats.js','timing.js','zip.js'].map(read).join('\n;\n')
module.exports={read,source,api:new Function(source+'\nreturn {readAse,readWav,pixels,setup,solve,alter,basic,deliver,hash,writeAse,allot,scoped,prepare,tagRange,cumulative,where}')()}
