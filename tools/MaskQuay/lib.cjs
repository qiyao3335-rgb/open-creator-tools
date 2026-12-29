'use strict';
const fs=require('node:fs'),path=require('node:path');
const source=['const utf=new TextEncoder();',...['zip.js','pixels.js','core.js','export.js'].map(x=>fs.readFileSync(path.join(__dirname,x),'utf8'))].join('\n');
const draft=fs.readFileSync(path.join(__dirname,'draft.js'),'utf8');
const api=new Function(source+'\n'+draft+'\nreturn {Pixels,Quay,Pack,Draft,zip}')();
module.exports={...api,source};

