'use strict';
const fs=require('node:fs'),path=require('node:path');
const source=['const utf=new TextEncoder();',...['zip.js','format.js','labels.js','pack.js','join.js'].map(f=>fs.readFileSync(path.join(__dirname,f),'utf8'))].join('\n');
const read=f=>fs.readFileSync(path.join(__dirname,'tests',f));
const files=(dir,names)=>names.map(name=>({name,bytes:read(dir+'/'+name)}));
const example=()=>[files('pack',['Mist.ogg','Gate.ogg','Duct.ogg','Pond.ogg']),files('base',['Mist.ogg','Gate.wav'])];
module.exports={source,read,files,example,...new Function(source+'\nreturn {Media,Labels,Pack,Seam,zip,crc32}')()};

