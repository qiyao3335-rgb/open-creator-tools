const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
const templates=Object.fromEntries(['project.godot','replay.tscn','duel_math.gd','replay.gd'].map(n=>[n,read('godot/'+n)]))
const src=['zip.js','pixels.js','engine.js','sample.js','kit.js'].map(read).join(';\n')+';\nconst Templates='+JSON.stringify(templates)+', HowTo='+JSON.stringify(read('godot/Readme.txt'))+';\n'
module.exports={src,read,...new Function(src+';return {Pixels,Clash,Bots,Kit,zip,crc32}')()}
