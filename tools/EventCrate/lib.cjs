const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const source=['project.js','outside.js','engine.js','zip.js','export.js','practice.js'].map(read).join('\n')
module.exports={read,source,api:new Function(source+'\nreturn {exercise,project,readDoc,plan,candidate,cell,translateEvent,fmt,addMap,indexMapPages,outsideReferences}')()}
