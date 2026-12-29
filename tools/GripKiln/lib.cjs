'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const source=['zip','pixels','motions','bake','export'].map(n=>read(n+'.js')).join(';\n')
const api=new Function(source+';return {Pixels,Bake,Output,zip,Motions}')()
module.exports={...api,source,read}
