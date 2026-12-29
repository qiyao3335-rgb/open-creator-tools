'use strict';
const fs=require('node:fs'),path=require('node:path');
const source=['const utf=new TextEncoder();',...['zip.js','archive.js','compare.js','report.js'].filter(f=>fs.existsSync(path.join(__dirname,f))).map(n=>fs.readFileSync(path.join(__dirname,n),'utf8'))].join('\n');
const read=f=>fs.readFileSync(path.join(__dirname,'tests',f));
function file(p,rel=null){
 const x=new File([fs.readFileSync(p)],path.basename(p));
 if(rel)x.rel=rel;return x
}
function folder(dir){return fs.readdirSync(dir,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(x=>{const p=path.join(x.parentPath,x.name);return file(p,'Assets/'+path.relative(dir,p).split(path.sep).join('/'))})}
module.exports={source,read,file,folder,...new Function(source+'\nreturn {Intake,zip,crc32,Compare:typeof Compare==="undefined"?null:Compare,Report:typeof Report==="undefined"?null:Report}')()};

