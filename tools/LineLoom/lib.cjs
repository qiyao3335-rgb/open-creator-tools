'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const prefix='const utf=new TextEncoder();\n'
const source=prefix+read('zip.js')+'\n'+read('loom.js')
module.exports={...new Function(source+'\nreturn {Loom,zip,utf}')(),read,prefix,source}

