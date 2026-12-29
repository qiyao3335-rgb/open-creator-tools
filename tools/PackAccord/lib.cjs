const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8')
const common=['engine.js','zip.js','out.js'].map(read).join('\n;\n')
const source="'use strict';const utf=new TextEncoder();\n"+common
const api=Function(source+';return {Accord,handoff,zip}')()
const file=name=>new File([fs.readFileSync(path.resolve(__dirname,'tests/fixtures',name))],name)
const names=['Core','Harbor','Kana','Tidefix'].map(x=>x+'.pck')
module.exports={read,source,file,names,...api}
