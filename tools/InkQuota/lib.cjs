const fs=require('fs')
const core=['zip.js','solver.js'].map(n=>fs.readFileSync(__dirname+'/'+n,'utf8')).join('\n')
module.exports={core,...new Function(core+'\nreturn {Q,CELL,crc32,shape,cuts,distortion,score,markBox,plan,allocate,natural,formatCheck}')()}
