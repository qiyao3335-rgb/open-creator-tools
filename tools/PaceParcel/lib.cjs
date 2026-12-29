const fs=require('fs'),path=require('path')
const code=['zip.js','pixels.js','animation.js','studio.js'].map(f=>fs.readFileSync(path.join(__dirname,f),'utf8')).join('\n')
module.exports=new Function(code+'\nreturn {code:undefined,Pixels,utf,crc32,zip,plane,readAP,writeAP,inspect,prepare,valid,makeEntry,defaultPlan,delta,exact,prepareTab,apportion,deliver,fit,bytes,num,chunk,concat,PNG}')()
module.exports.code=code
