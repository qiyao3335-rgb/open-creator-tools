'use strict'
const fs=require('fs'),{read,Loom,source,prefix,utf}=require('./lib.cjs')
process.chdir(__dirname)
const esc=s=>JSON.stringify(s).replaceAll('<','\\u003c')
const files=['station.rpy','sky.rpy'].map(path=>({path,bytes:utf.encode(read('tests/data/'+path))}))
const base=Loom.parse(files)
const lines=['{b}月{/b}への最終列車です、[passenger]。','切符を二枚。','時計に針はない。','ホームには誰もいない。','誰もいない。','窓側の席にする。','切符を残す','鳥に折る','朝が来る。\n線路はここまでだ。','[passenger]、切符を見せてください。','待って。{w=0.3}見て！']
const done=Loom.apply(base,Loom.compare(base,[]),new Map(base.rows.map((r,i)=>[r.key,lines[i]])))
const sample=files.map(f=>({path:f.path,raw:new TextDecoder('utf8',{ignoreBOM:true}).decode(done.get('changed/'+f.path))}))
const doc=Loom.parse(sample.map(f=>({path:f.path,bytes:utf.encode(f.raw)})))
function answer(who,edits){
 return Loom.reply(Loom.sheet(doc,doc.rows),who,new Map(edits.map(([i,value,note=''])=>[doc.rows[i].key,{value,note}])))
}
const A=answer('Aki',[[0,'{b}月{/b}行きの終電だよ、[passenger]。','親しみやすく。'],[1,'切符を二枚ください。'],[2,'その時計に針はない。'],[3,lines[3],'Keep the pause here.'],[8,'朝が来た。\n線路はここで途切れている。']])
const B=answer('Sol',[[0,'{b}月{/b}行きの最終列車ですよ、[passenger]。','駅員らしい言い方に。'],[1,'切符を二枚ください。'],[4,'ホームは無人だ。'],[6,'切符をとっておく']])
B.rows[2].base='駅には誰もいない。'
const pack={sample,replies:[A,B]}
const section=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b))
const core=read('loom.js')
const mini=prefix+section(core,"'use strict';",' function name(')+section(core,' function text(bytes)',' const encode=')+section(core,' function card(',' function compare(')+'return {templates,valid,formatIssue,reply,readReply,card,ok,fail,str}\n})()'
const html=(ed,program)=>read('layout.html').replaceAll('%%ED%%',ed).replace('%%CSS%%',()=>read('style.css')).replace('%%OPEN%%',()=>ed==='Pro'?read('pro.html'):'').replace('%%JS%%',()=>program)
const reader=html('Review',[mini,'const READER=true,PRO=false,DATA=__LL_DATA__;',read('strings.js'),read('app.js'),"startReader()"].join('\n'))
fs.mkdirSync('release',{recursive:true})
for(const ed of ['Demo','Pro']){
 const pro=ed==='Pro'
 const js=[source,'const READER=false,PRO='+pro+',DATA='+esc(pack)+',SHELL='+esc(reader)+';',read('strings.js'),read('app.js'),pro?read('pro.js'):'','sample()'].join('\n')
 if(/<\/script>/i.test(js))throw Error('script')
 new Function(js)
 fs.writeFileSync('release/LineLoom-'+ed+'.html',html(ed,js))
}

