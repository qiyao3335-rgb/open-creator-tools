const fs=require('fs'),path=require('path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const source=read('lanes.js')+'\n'+read('route.js')+'\n'+read('zip.js')
const {Miles,zip}=new Function(source+'\nreturn {Miles,zip}')()
const cases=[0,1,2,3,4].map(i=>JSON.parse(read('tests/case'+i+'.json')))
module.exports={read,source,Miles,zip,cases}

