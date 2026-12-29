const fs=require('node:fs'),path=require('node:path')
const list=['glb','solve','sample','zip','handoff']
const code=list.filter(n=>fs.existsSync(path.join(__dirname,n+'.js'))).map(n=>fs.readFileSync(path.join(__dirname,n+'.js'),'utf8')).join('\n;\n')
module.exports=new Function(code+';return {unpack,sample,decode,exercise,windows,compact,container,trs,point,defaults,suggest,tighten,solve,setRange,round6,findFoot,value,zip,makeFiles:typeof makeFiles==="undefined"?null:makeFiles}')()
