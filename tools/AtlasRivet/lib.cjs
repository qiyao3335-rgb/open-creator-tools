const fs=require('fs'),path=require('path')
const list=['zip','pixels','unity','match','practice','export','audit']
const source=list.map(s=>fs.readFileSync(path.join(__dirname,s+'.js'),'utf8').trim()).join('\n;\n')
const api=new Function(source+'\nreturn {read,utf,sha,importer,clip,rewrite,assign,act,create,compareSprite,state,practice,rover,deliver,Pixels,csvSheet,measure,audit}')()
module.exports={...api,source}
