const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const read=n=>fs.readFileSync(n,'utf8').replace(/\r\n/g,'\n').trimEnd()
for(const edition of ['Demo','Pro']){
 const pro=edition==='Pro',code=require('./model.cjs')+['data','phrases','layout','zip','practice','ui',...(pro?['pro']:[]),'main'].map(n=>read(n+'.js')).join('\n');
 const html=read('index.html').replaceAll(/<!-- PRO -->([\s\S]*?)<!-- END -->/g,(_,content)=>pro?content:'').replace('@@CSS',()=>read('style.css')).replaceAll('@@ED',edition).replace('@@SCRIPT',()=>code);
 if(html.includes('@@')||code.toLowerCase().includes('</script'))throw Error('unsafe build');
 fs.mkdirSync('release',{recursive:true});
 fs.writeFileSync('release/RowKeeper-'+edition+'.html',html+'\n')
}
