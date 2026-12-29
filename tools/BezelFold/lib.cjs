const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const src=['zip.js','pixels.js','core.js','sample.js','fit.js','kit.js'].map(read).join(';\n')
module.exports={src,read,...new Function(src+';return {BF,Example,Pixels,Kit,Fit}')()}
