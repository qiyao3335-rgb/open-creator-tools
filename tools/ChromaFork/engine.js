'use strict'
const utf=new TextEncoder(),{need}=Pixels;
function at(a,p){const i=p*4;return a[i+3]?((a[i]*256+a[i+1])*256+a[i+2])*256+a[i+3]:0}
function put(a,p,v){const i=4*p;a[i]=v>>>24;a[i+1]=(v>>>16)&255;a[i+2]=(v>>>8)&255;a[i+3]=v&255}
const hex=v=>'#'+v.toString(16).padStart(8,'0').slice(0,6).toUpperCase()
const checkSize=(w,h,n)=>need(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=4096&&h<=4096&&w*h*n<=16777216,'size')
function analyze(images){
 const {length:n}=images;need(n>=1&&n<=16,'count')
 const {w,h}=images[0],size=w*h;checkSize(w,h,n)
 const ids=new Uint8Array(size),rows=[],base=images[0].rgba
 let slots=[]
 for(let r=0;r<n;r++){
  const pic=images[r],a=pic.rgba
  need(pic.w===w&&pic.h===h&&a.length===size*4,'shape',r+1+' · '+pic.w+'×'+pic.h)
  let first=-1,bad=0
  if(r)for(let i=3;i<a.length;i+=4)if(a[i]!==base[i]){if(first<0)first=(i-3)/4;bad++}
  if(bad)Pixels.fail('alpha',`${r+1} · x ${first%w}, y ${Math.floor(first/w)} · ${bad} px`)
  // Each pass refines the partition by the next sheet. The key fits exactly in 40 bits.
  const groups=new Map();slots=[]
  for(let i=0;i<size;i++){
   const color=at(a,i);if(!color)continue
   const key=ids[i]*4294967296+color
   let slot=groups.get(key)
   if(!slot){
    need(slots.length<255,'capacity',`${r+1} · x ${i%w}, y ${Math.floor(i/w)}`)
    slot={id:slots.length+1,p:i,count:0};groups.set(key,slot);slots.push(slot)
   }
   ids[i]=slot.id;slot.count++
  }
  need(slots.length,'empty')
 }
 for(const {name,rgba} of images)rows.push({name,values:[0,...slots.map(s=>at(rgba,s.p))]})
 const m=partition(w,h,n,ids,rows)
 // Every non-transparent sample must reproduce exactly before enabling export.
 for(let r=0;r<n;r++)for(let i=0;i<size;i++)need(at(images[r].rgba,i)===rows[r].values[ids[i]],'verify')
 return m
}
// Best single replacement per base RGBA, weighted by area.
function naive(m,row){
 const v=m.rows[row].values,replaced=v.slice();let lost=0
 for(const g of m.split){
  const f=new Map()
  for(const s of g)f.set(v[s.id],(f.get(v[s.id])||0)+s.count)
  let size=0,winner=0
  for(const [color,n] of f)if(n>size){size=n;winner=color}
  for(const s of g){replaced[s.id]=winner;if(v[s.id]!==winner)lost+=s.count}
 }
 return {lost,replaced}
}
function paint(m,values,solo=0,mask=false){
 const rgba=new Uint8Array(4*m.ids.length)
 for(let i=0;i<m.ids.length;i++){
  const id=m.ids[i];if(!id)continue
  put(rgba,i,mask?(id===solo?0xffffffff:0):solo&&solo!==id?0x69687a40:values[id])
 }
 return {w:m.w,h:m.h,rgba}
}
function remix(m,r,id,rgb){
 need(m.slots[id-1]&&m.rows[r]&&/^#[0-9a-f]{6}$/i.test(rgb),'rgb')
 if(r<m.n)m.rows[m.n]={name:'Remix',values:m.rows[r].values.slice()}
 const v=m.rows[m.n].values
 v[id]=parseInt(rgb.slice(1),16)*256+(v[id]&255)
 return m.n
}
function shader(last){
 return `shader_type canvas_item;
render_mode unshaded;
uniform sampler2D swatches : source_color, filter_nearest, repeat_disable;
uniform int skin${last?' : hint_range(0, '+last+')':''} = 0;
varying vec4 sprite_tint;
void vertex() {
    sprite_tint = COLOR;
}
void fragment() {
    ivec2 dims = textureSize(TEXTURE, 0);
    ivec2 pos = clamp(ivec2(UV * vec2(dims)), ivec2(0), dims - ivec2(1));
    int slot_id = int(floor(texelFetch(TEXTURE, pos, 0).a * 255.0 + 0.5));
    ivec2 lim = textureSize(swatches, 0) - ivec2(1);
    int column_id = clamp(slot_id, 0, lim.x);
    int skin_id = clamp(skin, 0, max(0, lim.y - 1));
    vec3 rgb = texelFetch(swatches, ivec2(column_id, skin_id), 0).rgb;
    float opacity = texelFetch(swatches, ivec2(column_id, lim.y), 0).a;
    COLOR = vec4(rgb, opacity) * sprite_tint;
}
`
}
const scene=`[gd_scene load_steps=5 format=3]

[ext_resource type="Texture2D" path="indices.png" id="1_idx"]
[ext_resource type="Texture2D" path="swatches.png" id="2_lut"]
[ext_resource type="Shader" path="swap.gdshader" id="3_shader"]

[sub_resource type="ShaderMaterial" id="ShaderMaterial_skin"]
resource_local_to_scene = true
shader = ExtResource("3_shader")
shader_parameter/skin = 0
shader_parameter/swatches = ExtResource("2_lut")

[node name="Skin" type="Sprite2D"]
material = SubResource("ShaderMaterial_skin")
texture_filter = 1
texture = ExtResource("1_idx")
`
function slotReport(m){
 let csv='skin,slot,x,y,area,red,green,blue,alpha,split_base\r\n'
 m.rows.forEach(({values},r)=>{
  for(const s of m.slots){
   const v=values[s.id]
   csv+=[r,s.id,s.p%m.w,Math.floor(s.p/m.w),s.count,v>>>24,(v>>>16)&255,(v>>>8)&255,v&255,+!!s.split].join(',')+'\r\n'
  }
 })
 return csv
}
async function kit(m){
 const width=m.slots.length+1,rgba=new Uint8Array(width*(m.rows.length+1)*4),map=new Uint8Array(m.ids.length*4).fill(255)
 for(let i=0;i<m.ids.length;i++)map[4*i+3]=m.ids[i]
 const csv=slotReport(m)
 // Godot's Fix Alpha Border changes low-alpha RGB on import. Store opaque RGB
 // rows, then the shared coverage in the last row's alpha channel.
 for(let i=0;i<width;i++)put(rgba,width*m.rows.length+i,0xffffff00+(m.rows[0].values[i]&255))
 m.rows.forEach(({values},r)=>{
  put(rgba,width*r,255)
  for(const s of m.slots){
   const v=values[s.id];put(rgba,width*r+s.id,(v|255)>>>0)
  }
 })
 const lut=await Pixels.encode({w:width,h:m.rows.length+1,rgba})
 const index=await Pixels.encode({w:m.w,h:m.h,rgba:map})
 const a=await Pixels.decode(index),b=await Pixels.decode(lut)
 for(let i=0;i<m.ids.length;i++)need(a.rgba[i*4+3]===m.ids[i],'verify')
 for(let j=0;j<rgba.length;j++)need(b.rgba[j]===rgba[j],'verify')
 const info=`ChromaFork 1.1 / Godot 4.5 · Sprite2D
Keep the original ZIP. In ChromaFork Pro 1.1, Open kit restores its slots, rows and optional Remix. Original filenames, undo history and view settings are omitted.
Extract all files into a new subfolder inside a backed-up project. Let Godot import both PNGs first. Keep textures lossless, native size, no mipmaps, no premultiply. Open Skin.tscn with its sibling files. Keep the report folder together with its .gdignore so Godot skips CSV translation import. Change Material > Shader Parameters > Skin from 0 to ${m.rows.length-1} (input order; ${m.n===m.rows.length?'no remix':'last = Remix'}). Local materials allow per-instance values. For animation set Hframes/Vframes to match the original grid. Keep UVs in the original sheet. Check pixel alignment in your renderer.
indices.png stores integer slot IDs in alpha. Looks almost blank by design. swatches.png stores opaque RGB at (slot, skin). Only its final row carries opacity in alpha, shared by all skins. Keep this row. Slot 0 = transparent. report/slots.csv lists the first pixel of each visible slot. Rebuild the whole set after changing inputs. Do not mix indices and tables from different runs.

元の ZIP を残してください。Pro 1.1 の「ZIP を再編集」で枠と配色、Remix を復元できます。元のファイル名、操作履歴、表示状態は含みません。
Optional pixel picking in Godot 4.5
The native Sprite2D.is_pixel_opaque() sees ID bytes, not the rendered alpha. For clicks, keep one SlotPicker instance per kit in your own script and pass the Skin Sprite2D and local coordinates. Adjust res://Bird/ to your own folder.

var picker = preload("res://Bird/SlotPicker.gd").new()

func check_sprite(sprite: Sprite2D):
    var local = sprite.get_local_mouse_position()
    var slot = picker.slot_at(sprite, local)
    var color = picker.rgba_at(sprite, local)
    var hit = picker.hit_at(sprite, local, 1)
    print(slot, color, hit)

Slot 0 means transparent, outside or unsupported. RGBA is raw sRGB before tint. Set minimum alpha to 1 through 255. Uses two cached CPU image copies. Call picker.clear() after editing a texture in place. For this kit's lossless Sprite2D, whole-pixel grids, full texture or an integer in-bounds region and flip flags. No rotated atlas, custom UVs, modulation, visibility, occlusion or physics. Check input handling in your game.

バックアップ済みの Godot プロジェクト内の新規フォルダーにすべて展開。両 PNG の取り込み後に Skin.tscn を開き、マテリアルの Skin を 0～${m.rows.length-1} に変更します。入力順、Remix があれば末尾です。ロスレス、原寸、ミップマップなし、乗算済みアルファなし。連番は元の分割数を設定してください。indices.png はアルファに番号を持つため、ほぼ透明に見えます。swatches.png の末尾 1 行は共通のアルファ値です。削除しないでください。report 内の .gdignore は CSV の翻訳ファイル化を防ぎます。別出力のファイルとの混用は避けてください。
Sprite2D.is_pixel_opaque() は番号画像のアルファを見ます。クリック位置の判定には任意の SlotPicker.gd を利用できます。上記のパスを編集し、Sprite2D のローカル座標を渡します。slot_at は枠番号、rgba_at は補正前の配色、hit_at は元のアルファ値としきい値（1～255）で判定します。0 番は透明・範囲外・未対応です。整数のコマ分割、範囲内の整数領域、上下左右反転に対応。変調、遮蔽、物理判定、独自 UV は対象外です。画像 2 枚をメモリに保持します。同じ画像を更新したら clear() を呼んでください。
`
 return zip(new Map([['indices.png',index],['swatches.png',lut],['report/.gdignore',new Uint8Array()],['report/slots.csv',utf.encode(csv)],['swap.gdshader',utf.encode(shader(m.rows.length-1))],['Skin.tscn',utf.encode(scene)],['Setup.txt',utf.encode(info)],['SlotPicker.gd',utf.encode(pickerSource)]]))
}
