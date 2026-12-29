'use strict';
const fs=require('node:fs'),{source}=require('./lib.cjs');
process.chdir(__dirname);
const read=k=>fs.readFileSync(k,'utf8'),practice=n=>fs.readFileSync('tests/fixture/'+n+'.png').toString('base64');
const sample={scene:practice('scene'),ids:practice('ids'),meta:JSON.parse(read('tests/fixture/areas.json'))};
fs.mkdirSync('release',{recursive:true});
const dialog='<dialog id="loader"><h1 data-t="openTitle"></h1><p data-t="limits"></p>'+
 '<label><span data-t="base"></span> * <input type="file" id="baseIn" accept=".png"></label>'+
 '<label><span data-t="readMode"></span><select id="type"><option data-t="colorMap" value="map"></option><option data-t="silhouette" value="layers"></option></select></label><label><span id="mapLabel" data-t="mask"></span><input type="file" id="mapIn" accept=".png"></label><div id="layerControls" hidden><p data-t="layerInfo"></p><div id="layerOrder"></div><label><span data-t="policy"></span><select id="policy"><option data-t="stop" value="stop"></option><option data-t="priority" value="first"></option></select></label></div>'+
 '<label id="bgRow"><span data-t="ignore"></span><select id="ignore"><option data-t="trans" value="none"></option><option data-t="black" value="0"></option><option data-t="white" value="16777215"></option></select></label>'+
 '<label><span data-t="alpha"></span><input type="number" id="threshold" min="1" max="255" value="128"></label>'+
 '<div id="resume"><p data-t="resume"></p><label><span data-t="meta"></span><input type="file" id="metaIn" accept=".json"></label></div>'+
 '<div role="status" id="warning"></div><div class="row"><button id="cancel" data-t="cancel"></button><button id="load" class="primary" data-t="load"></button></div></dialog>';
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro';
 const js=['"use strict";',source,'const PRO='+pro+', SAMPLE='+JSON.stringify(sample)+';',read('text.js'),read('app.js'),pro?['pro.js','draft.js','project.js'].map(read).join('\n'):''].join('\n');
 const html=read('main.html').replaceAll('%%ED%%',ed).replace('%%CSS%%',()=>read('style.css')).replace('%%OPEN%%',pro?'<button id="project" data-t="project"></button><button id="open" data-t="open" class="primary"></button>':'').replace('%%DIALOG%%',pro?dialog+read('project.html'):'').replace('%%JS%%',()=>js);
 if(/%%[A-Z]+%%/.test(html)||/<\/script>/i.test(js))throw Error('build');
 fs.writeFileSync('release/MaskQuay-'+ed+'.html',html)
}

