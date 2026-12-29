'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const source=['audio','zip','engine','delivery','sample'].map(n=>read(n+'.js')).join(';\n')
module.exports={source,read,...new Function(source+';return {Splice,Delivery,AudioIO,practiceFile}')()}
