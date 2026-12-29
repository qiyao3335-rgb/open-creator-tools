'use strict';
const Pack=(()=>{
function renpy(m,dir){
 const lines=['# Put '+dir+'/ in game/. Use call screen '+dir+' and read _return.',
 '# Designed for a '+m.width+' x '+m.height+' virtual screen at 1:1.','screen '+dir+'():','    modal True','    add "'+dir+'/scene.png" pos (0, 0) anchor (0, 0)'];
 for(const r of m.zones){
  const src=dir+'/'+r.id;
  lines.push('    imagebutton:',
   '        pos ('+r.x+', '+r.y+') anchor (0, 0)',
   '        xysize ('+r.width+', '+r.height+')',
   '        padding (0, 0) background None foreground None',
   '        idle "'+src+'_idle.png"',
   '        hover "'+src+'_hover.png"',
   '        focus_mask Image("'+src+'_mask.png")',
   '        action Return("'+r.id+'")')
 }
 lines.push('    key "game_menu" action Return(None)','');
 return lines.join('\n')
}
function godot(m,dir){
 const path='res://'+dir+'/';
 const scn='[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="'+path+dir+'.gd" id="1_mq"]\n\n[node name="'+dir+'" type="Control"]\noffset_right = '+m.width+'.0\noffset_bottom = '+m.height+'.0\nmouse_filter = 2\nscript = ExtResource("1_mq")\n';
 const lines=[
 'extends Control','','signal picked(id: String)','var last_pick: String = ""','',
 'func _ready() -> void:',
 '    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST',
 '    var photo := TextureRect.new()',
 '    photo.texture = preload("'+path+'scene.png")',
 '    photo.mouse_filter = Control.MOUSE_FILTER_IGNORE',
 '    add_child(photo)'];
 for(const r of m.zones){
  const p='preload("'+path+r.id+'_';
  lines.push('    _spot("'+r.id+'", Vector2('+r.x+', '+r.y+'), '+p+'idle.png"), '+p+'hover.png"), '+p+'mask.png"))')
 }
 lines.push('',
 'func _spot(id: String, at: Vector2, idle_image: Texture2D, active: Texture2D, alpha: Texture2D) -> void:',
 '    var b := TextureButton.new()',
 '    b.name = "mq_" + id',
 '    b.position = at',
 '    b.texture_normal = idle_image',
 '    b.texture_hover = active',
 '    b.texture_pressed = active',
 '    b.size = idle_image.get_size()',
 '    var hits := BitMap.new()',
 '    hits.create_from_image_alpha(alpha.get_image(), 0.5)',
 '    b.texture_click_mask = hits',
 '    b.focus_mode = Control.FOCUS_NONE',
 '    b.pressed.connect(_pick.bind(id))',
 '    add_child(b)',
 '',
 'func _pick(id: String) -> void:',
 '    last_pick = id',
 '    picked.emit(id)','');
 return {gd:lines.join('\n'),tscn:scn}
}
function guide(m,dir,target){
 const ren=target==='renpy';
 return [
 'MaskQuay  /  '+dir+'  /  '+(ren?'Ren\'Py 8':'Godot 4'),
 m.width+' x '+m.height+' px  /  '+m.zones.length+' areas  /  '+m.covered+' active pixels',
 '',
 'Start with a copy of your project. Copy just '+dir+'/ as a whole. Keep all names exactly as supplied.',
 ren?'Place it under game/. Set the virtual screen size to the background dimensions. In a label use:':
 'Place it at res://'+dir+'/. Allow the editor to import the PNGs (lossless, original size). Open '+dir+'.tscn, run the scene or add it to your UI and connect picked(id).',
 ren?'    call screen '+dir+'\n    if _return == "'+m.zones[0].id+'":\n        "Found it!"\nEscape or right-click returns None.':'The example is a pointer UI at (0,0), native size. A click emits the ID string and sets last_pick. Add your own navigation and actions.',
 '',
 'Test holes, borders and each action in your game. Verify that no overlay eats clicks. Do not scale the pieces separately.',
 'To resume in Pro, use '+dir+'/scene.png, source/ids.png and source/areas.json together. Keep the originals. The mapping uses exact colors, 4-way connected islands and top-left source pixels. Faint edges were flattened.',
 '',
 '作業前にバックアップを取り、'+dir+'/ フォルダーだけをコピーしてください。ファイル名は変更しないでください。',
 ren?'game/ 直下に置き、仮想画面を画像と同じサイズにします。上記の call screen の例で _return を確認します。右クリックまたは Esc で None が返ります。':
 'res:// 直下に置き、PNG を等倍・可逆で取り込みます。シーンを開いて picked(id) シグナルに処理を接続します。直前の ID は last_pick に残ります。',
 '原点は左上です。穴の部分と境界を実機で確認し、画面の移動や各操作の処理を追加してください。',
 'Pro で再編集するには '+dir+'/scene.png と source/ids.png、source/areas.json を一緒に読み込みます。元ファイルは別途保管してください。',''
 ].join('\n')
}
async function fingerprint(a){
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',a));
 return Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')
}
async function integrity(p,map,m){
 return {version:1,scene:await fingerprint(p.scene.rgba),ids:await fingerprint(map.rgba),layout:await fingerprint(utf.encode(JSON.stringify(m)))}
}
async function verify(p,map,m){
 if(!Object.hasOwn(m,'integrity'))return false;
 const expected=await integrity(p,map,Quay.analyze(p,true));
 Pixels.need(m.integrity&&Object.keys(expected).every(k=>m.integrity[k]===expected[k]),'mismatch');
 return true
}
async function files(p,target='godot'){
 Pixels.need(target==='godot'||target==='renpy','target');
 const m=Quay.analyze(p,true),dir='mq_'+m.scene,list=new Map(),put=(file,text)=>list.set(file,utf.encode(text));
 const png=async(file,buf)=>list.set(file,await Pixels.encode(buf));
 const map=Quay.map(p);m.integrity=await integrity(p,map,m);
 await png(dir+'/scene.png',p.scene);await png('source/ids.png',map);
 put('source/areas.json',JSON.stringify(m,null,2)+'\n');
 for(const [j,r] of m.zones.entries()){
  const layers=Quay.cut(p,j+1,r);
  for(const type of ['idle','mask','hover'])await png(dir+'/'+r.id+'_'+type+'.png',layers[type])
 }
 if(target==='renpy')put(dir+'/'+dir+'.rpy',renpy(m,dir));
 else {for(const [ext,s] of Object.entries(godot(m,dir)))put(dir+'/'+dir+'.'+ext,s)}
 put('START.txt',guide(m,dir,target));return list
}
return {files,verify}
})();

