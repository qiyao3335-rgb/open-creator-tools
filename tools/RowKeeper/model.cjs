const fs=require('node:fs'),crypto=require('node:crypto');
const data=fs.readFileSync(__dirname+'/ja.json','utf8');
if(crypto.createHash('sha256').update(data).digest('hex')!=='bbfb3a6e3bcfd4e808ce6cbd65518cfa4730d398de40692e0f7057d4d01b4dc3')throw Error('model mismatch');
if(!Object.values(JSON.parse(data)).every(dict=>Object.values(dict).every(Number.isInteger)))throw Error('invalid table');
module.exports='const weights=JSON.parse('+JSON.stringify(data)+');\n';
