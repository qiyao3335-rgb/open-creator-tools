'use strict'
function exercise(issue=false){
 const words=['あ','い','う','え','お','か','き','く','け','こ','- あ','a い']
 const store=new Map()
 const save=(w,p,line,n=1)=>store.set(w,{path:p,line,n})
 const rows=[]
 for(const [i,[c,s,t]]of [['','_D3','C2-B3'],['','_F4','C4-B5'],['Soft','_S_D3','C2-B3'],['Soft','_S_G4','C4-B5']].entries()){
   rows.push({color:c,prefix:'',suffix:s,tone_ranges:[t]})
   for(const [j,w]of words.entries()){
     if(issue&&i===3&&j%3===0||issue&&i===1&&[3,6].includes(j))continue
     const actual=i===3?'_S_F4':s
     save(w+actual,(c||'Main')+'/'+String(j+1).padStart(2,'0')+actual+'.wav',j+1,issue&&i===3&&j===5?2:1)
   }
 }
 if(issue){
   rows[3].suffix='_S_F4'
   rows.push({color:'Soft',prefix:'',suffix:'_S_D3',tone_ranges:['C4-D4']})
   save('え','Extras/E.wav',1)
 }
 const model=R.build(rows),doc=R.parse('name: "Practice · Ribbon"\ntext_file_encoding: utf-8\n')
 const generated=R.renderYaml(doc,R.build(rows.slice(0,4)))
 const data=R.parse(issue?generated+'  - color: "Soft"\n    prefix: ""\n    suffix: "_S_D3"\n    tone_ranges: ["C4-D4"]\n':generated)
 return {root:issue?'Crossed ranges':'Glasshouse',store,doc:data,origin:'character.yaml',model,warnings:[],counts:{bad:0,duplicates:issue?1:0,auto:0,lines:store.size+(issue?1:0),files:issue?5:4},maps:0,demo:true,issue,words}
}
const Reports=(()=>{
 const safe=x=>{
   const s=String(x??'').replace(/[\r\n\t]/g,' ')
   const b=/^[\s\u200b\ufeff]*[=+@\-＝＋＠－]/u.test(s)?"'"+s:s
   return '"'+b.replaceAll('"','""')+'"'
 }
 const csv=rows=>utf.encode('\ufeff'+rows.map(x=>x.map(safe).join(',')).join('\r\n')+'\r\n')
 function comparison(old,next){
   const rows=[]
   for(const row of next){
     const prev=old.find(x=>x.c===row.c)
     let a=0
     const same=(v,k)=>R.equal(v[a],v[k])
     for(let k=1;k<=R.N;k++){
       if(k<R.N&&same(row.keys,k)&&(!prev||same(prev.keys,k)))continue
       const earlier=prev?.keys[a]??null,r=row.keys[a]
       if(!R.equal(earlier,r))rows.push({c:row.c,a,b:k-1,earlier,r})
       a=k
     }
   }
   return rows
 }
 function counts(store,model,words,c,a,b){
   const result=Object.fromEntries(R.statuses.map(k=>[k,0]))
   for(let k=a;k<=b;k++)for(const w of words)result[R.at(store,model,c,k,w).kind]++
   return result
 }
 function signature(bank){
   let crc=crc32(utf.encode(JSON.stringify([bank.doc.raw,R.signature(bank.model)])))
   for(const [key,r]of bank.store)crc=(Math.imul(crc,31)+crc32(utf.encode(JSON.stringify([key,r.path,r.line,r.n]))))>>>0
   return crc.toString(16).padStart(8,'0')
 }
 function state(bank,model,words){
   return JSON.stringify({format:'AliasRibbon/1',catalog:bank.id,words,subbanks:R.groups(model)},null,2)
 }
 function restore(bank,input){
   R.need(typeof input==='string'&&input.length<=420000,'session')
   let obj
   try{obj=JSON.parse(input)}catch{R.need(false,'session')}
   R.need(obj?.format==='AliasRibbon/1'&&bank.id===obj.catalog&&Array.isArray(obj.words)&&obj.words.length<=512&&obj.words.every(s=>typeof s==='string'&&!/[\n\r]/.test(s)),'session')
   const words=R.probes(obj.words.join('\n')),model=R.build(obj.subbanks)
   R.need(JSON.stringify(words)===JSON.stringify(obj.words)&&bank.model.every((r,i)=>model[i]?.c===r.c),'session')
   R.groups(model);R.analyze(bank.store,model,words)
   return {model,words}
 }
 const title=c=>c||'(main)'
 const pair=r=>r?[r.p,r.s,r.clash||'']:['','','unassigned']
 function files(bank,model,words,withConfig=false,ack=false){
   R.need(!withConfig||ack,'confirm')
   const stats=R.analyze(bank.store,model,words)
   const files=new Map()
   const labels=['color','from','through','prefix','suffix','conflict_or_unassigned']
   const cover=[[...labels,...R.statuses]]
   const detail=[['color','from','through','requested_stem','result','wanted_alias','resolved_alias','candidates','source_line']]
   const changes=[['color','from','through','old_prefix','old_suffix','old_state','prefix','suffix','state']]
   const chosen=stats.runs.filter(q=>q.r||q.a<=83&&q.b>=36)
   const problemCount=chosen.reduce((n,r)=>n+words.length-r.n.direct,0)
   const sample=problemCount>35000
   let rows=0
   for(const r of stats.runs){
     const meta=[title(r.c),R.axis[r.a],R.axis[r.b]]
     cover.push([...meta,...pair(r.r),...R.statuses.map(k=>r.n[k])])
     if(!chosen.includes(r))continue
     for(const w of words){
       const q=R.query(bank.store,r.r,r.main,w,r.c)
       if(q.kind==='direct'||rows>=35000)continue
       detail.push([...meta,w,q.kind,q.expect,q.got,q.entry?.n??0,q.entry?.line??'']);rows++
     }
   }
   for(const q of comparison(bank.model,model))changes.push([title(q.c),R.axis[q.a],R.axis[q.b],...pair(q.earlier),...pair(q.r)])
   files.set('coverage.csv',csv(cover))
   files.set('exceptions.csv',csv(detail))
   files.set('changes.csv',csv(changes))
   files.set('test-aliases.txt',utf.encode(words.join('\r\n')+'\r\n'))
   const notes=['AliasRibbon 1.0   /   '+(bank.demo?'Sample data only · 練習用':'Local review · ローカル確認'),
     'Inputs / 元設定   '+bank.origin,'Aliases / テスト数   '+words.length,
     'Skipped rows / 除外行   '+bank.counts.bad+'   ·   Duplicate aliases / 重複   '+bank.counts.duplicates,
     'Exception rows / 例外行   '+rows+' / '+problemCount+(sample?'   PARTIAL · 先頭 35000 件のみ':''),
     'coverage.csv counts per key in each inclusive span. exceptions.csv covers configured spans and unassigned spans intersecting C2–B5.',
     'coverage.csv は各範囲の 1 音高あたりの件数。exceptions.csv は設定済みと C2〜B5 にかかる未設定範囲の例外です。',
     'direct = requested mapping, main = default mapping, bare = unmodified alias, missing = no candidate. duplicate and clash need manual review.',
     'direct は指定通り、main は通常音源へ、bare は元の名前、missing は候補なし。duplicate は名前、clash は設定の重複です。',
     'CSV may prefix formula-like text with an apostrophe. Line 0 denotes a file-name alias. Paths and audio are excluded.',
     'CSV の数式に見える文字は先頭に単一引用符を付けます。行 0 はファイル名由来です。音声とファイルパスは出力しません。',
     'Exact alias lookup only. No phonemizer, resampler or playback. Check a duplicate bank in OpenUtau.',
     'エイリアスの一致を調べます。音素化・合成・再生はしません。OpenUtau で音源のコピーを確認してください。']
   if(withConfig){
     const y=R.renderYaml(bank.doc,model)
     files.set('candidate/character.yaml',utf.encode(y))
     files.set('session.json',utf.encode(state(bank,model,words)))
     notes.push('Only use candidate/character.yaml on a copy. Its subbanks override prefix.map. Keep original metadata private.',
       'candidate/character.yaml は音源の複製にのみ適用してください。subbanks が prefix.map より優先されます。元の情報を含むため取り扱いに注意してください。')
   }
   files.set('Readme.txt',utf.encode(notes.join('\r\n')+'\r\n'))
   return files
 }
 return {comparison,counts,signature,state,restore,files,csv}
})()
