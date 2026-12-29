'use strict'
const fs=require('fs'),path=require('path')
process.chdir(__dirname)
const {code}=require('./lib.cjs'),read=f=>fs.readFileSync(f,'utf8')
const names=['Love-letter','Delivered','Goodnight','Oh-no','High-five','Crush','Shining','See-you'].map(n=>n+'.png')
const seeds=names.map(n=>[n,fs.readFileSync('examples/'+n).toString('base64')])
if(!fs.existsSync('release'))fs.mkdirSync('release')
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro';
 const src=[code,'const seeds='+JSON.stringify(seeds)+';',read('app.js'),pro?read('import.js'):''].join('\n')
 new Function(src)
 const markup=pro?'<button class="primary" id="open" data-en="Open sticker APNGs" data-ja="APNG を開く"></button><input id="chooser" type="file" accept="image/png,image/apng,.png,.apng" multiple hidden>':''
 const page=read('page.html').replaceAll('__EDITION__',ed).replace('__IMPORT__',markup).replace('__CSS__',()=>read('style.css')).replace('__SCRIPT__',()=>src)
 fs.writeFileSync('release/PaceParcel-'+ed+'.html',page)
}
