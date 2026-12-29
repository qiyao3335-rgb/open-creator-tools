'use strict'
require('node:fs').mkdirSync(require('node:path').join(__dirname,'release'),{recursive:true});
const fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
function core(pro){
 const files=['vendor/yaml.js','zip.js','routing.js',...(pro?['folder.js']:[]),'data.js']
 return ["'use strict';","const utf=new TextEncoder(),PRO="+pro+";",...files.map(read)].join('\n;\n')
}
if(require.main!==module)module.exports=new Function(core(true)+'\n;return {R,Folder,Reports,exercise,zip,crc32,Y}')()
else for(const ed of ['Pro','Demo']){
 const pro=ed==='Pro'
 const s=[core(pro),read('ui.js'),...(pro?[read('open.js')]:[]),read('panels.js')].join('\n;\n')
 new Function(s)
 const html=read('shell.html').replaceAll('@ED@',ed).replace('@STYLE@',()=>read('style.css')).replace('@JS@',()=>s)
 if(/XMLHttpRequest|fetch\(|localStorage|D:\\|file:\/\/|https?:\/\/[^"' ]*github/.test(html)||html.split('</script>').length!==2||html.includes('webkitdirectory')!==pro||html.includes('const Folder=')!==pro)throw Error('bundle')
 fs.writeFileSync(path.join(__dirname,'release','AliasRibbon-'+ed+'.html'),html)
}
