'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const common=['fit','orders','zip','press','package'].map(n=>read(n+'.js')).join(';\n')
const PDFLib=require('./vendor/pdf-lib.min.js')
module.exports={PDFLib,read,common,...new Function('PDFLib',common+';return {Fit,Press,Package,Orders}')(PDFLib)}
