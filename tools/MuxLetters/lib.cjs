'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const source=['const utf=new TextEncoder()','intake.js','cues.js','proof.js','report.js','zip.js'].filter(n=>n.startsWith('const')||fs.existsSync(path.join(__dirname,n))).map(n=>n.startsWith('const')?n:read(n)).join(';\n')
const api=new Function(source+';return {Intake,Cues,Proof,Report:typeof Report==="undefined"?null:Report,zip:typeof zip==="undefined"?null:zip}')()
const file=f=>new File([fs.readFileSync(path.join(__dirname,'tests/fixtures',f))],f)
module.exports={...api,file,read,source}

