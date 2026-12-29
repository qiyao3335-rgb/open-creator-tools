const fs=require('fs'),path=require('path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const src=['audio.js','assignment.js','compare.js','report.js','zip.js','sample.js'].map(read).join('\n;\n')
module.exports={src,read,...new Function(src+'\nreturn {AudioIO,Grid,Matching,practice,reports,zip}')()}
