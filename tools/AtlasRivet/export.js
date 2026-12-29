'use strict'
function csvSheet(rows){
 function field(x){
  x=String(x)
  if(/^\s*[=@+-]|^\d{15,}$/.test(x))x="'"+x
  return '"'+x.replaceAll('"','""')+'"'
 }
 return utf.encode('\ufeff'+rows.map(a=>a.map(field).join(',')).join('\r\n')+'\r\n')
}
function deliver(m,full){
 const st=state(m)
 if(full)assert(st.ready&&st.changed>0,'Review every pair. No clip output if all references are unchanged.')
 const out=new Map(),by=new Map(m.rows.map(r=>[r.s.id,r.pick.b]))
 const pairs=m.rows.map(r=>[r.s.id,r.pick.b.id])
 out.set('Pairs.json',utf.encode(JSON.stringify({format:'AtlasRivet/1',sheets:[...m.a.stamp,...m.b.stamp],pairs},null,2)+'\n'))
 const sheet=[['old','new','keys','decision','name matches different pixels','visible pixels','target copies','offset x old px','offset y old px','old PPU','new PPU','old fileID text','new fileID text','old GUID','new GUID']]
 for(const r of m.rows){
  const {s,pick:p}=r,b=p.b,same=m.b.names.get(s.name)
  sheet.push([s.name,b.name,r.uses.length,r.ok?'accepted':r.chosen?'pinned':'suggested',same?String(same.hash!==s.hash):'n/a',p.blank?'empty':p.exact?'exact':'changed',b.copies,Number(p.dx.toFixed(6)),Number(p.dy.toFixed(6)),s.ppu,b.ppu,s.id,b.id,s.g,b.g])
 }
 out.set('Sprites.csv',csvSheet(sheet))
 const keys=[['clip','line','path','time seconds','old','new','decision','old fileID text','new fileID text','old GUID','new GUID']]
 let main=0,extra=0
 for(const c of m.clips){
  for(const k of c.keys){
   const r=k.r,b=r?.pick.b
   keys.push([c.name,k.line+1,k.path,k.t,r?.s.name??'',b?.name??'',!r?k.null?'keep null':'keep external':r.ok?'accepted':'pending',k.id??'0',b?.id??k.id??'0',k.g??'',b?.g??k.g??''])
  }
  if(full){
   const o=rewrite(c,m.a.g,by)
   out.set('Clips/'+c.name,o.data);main+=o.main;extra+=o.extra
  }
 }
 if(full)assert(main===st.changed,'Unexpected number of key changes.')
 out.set('Keys.csv',csvSheet(keys))
 if(m.pack.demo){
  for(const [n,s] of [['Old',m.pack.a],['New',m.pack.b]]){
   out.set('Practice/'+n+'.png',s.png);out.set('Practice/'+n+'.png.meta',s.meta)
  }
  for(const c of m.pack.clips)out.set('Practice/'+c.name,c.body)
 }
 const note=[
  'AtlasRivet 1.0 / '+(full?'Reviewed copies':'Review report only')+(m.pack.demo?' / SYNTHETIC PRACTICE, not an importable Unity project':''),
  st.approved+' of '+m.rows.length+' pairs approved. '+st.changed+' proposed key changes. '+main+' keys and '+extra+' binding entries written.',
  m.other+' external and '+m.empty+' null keys untouched. '+st.trap+' keys would see different visible pixels by name.',
  'Old GUID '+m.a.g,'New GUID '+m.b.g,
  'Pairs.json saves suggestions too. Reusing the plan requires the identical files in the same roles. Approval resets.',
  'CSV IDs are text. Use JSON for exact ID strings. X right, Y up. Offsets use visible box centers in old sprite pixels.',
  'Check visible matches, pivot, PPU, playback and all dependencies in a separate backup project. No offset compensation.',
  'Keep your original .anim.meta files. Replace only the intended .anim contents in a test branch. Do not add duplicate GUIDs.',
  'The new PNG and .meta must already exist with exactly those identifiers. No edits to other files or SpriteAtlas assets.',
  '別のテスト環境で確認してください。.anim.meta は元のものを残します。位置ずれは自動補正されません。',
  '同じ GUID のアセットを重複して入れないでください。対象外の参照や他のファイルは修正しません。'
 ]
 out.set('Readme.txt',utf.encode(note.join('\r\n')+'\r\n'))
 return zip(out)
}
