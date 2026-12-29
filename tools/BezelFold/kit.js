const Kit=(()=>{
const enc=v=>new TextEncoder().encode(v)
const body=(key,{x,y},padding,id)=>{
 const [l,r,t,b]=padding
 return [
  'texture = ExtResource("'+id+'")',
  'texture_margin_left = '+x.lo+'.0','texture_margin_top = '+y.lo+'.0',
  'texture_margin_right = '+x.hi+'.0','texture_margin_bottom = '+y.hi+'.0',
  'axis_stretch_horizontal = '+(x.period?1:0),'axis_stretch_vertical = '+(y.period?1:0),
  'content_margin_left = '+l+'.0','content_margin_top = '+t+'.0','content_margin_right = '+r+'.0','content_margin_bottom = '+b+'.0'
 ].join('\n')+'\n'
}
const style=(dir,key,plan)=>{
 const {x,y}=plan,space=a=>a.min-a.lo-a.hi
 const pad=[x.lo+Math.floor(space(x)/2),x.hi+Math.ceil(space(x)/2),y.lo+Math.floor(space(y)/2),y.hi+Math.ceil(space(y)/2)]
 return '[gd_resource type="StyleBoxTexture" load_steps=2 format=3]\n\n[ext_resource type="Texture2D" path="res://'+dir+'/'+key+'.png" id="1_tex"]\n\n[resource]\n'+body(key,plan,pad,'1_tex')
}
const ring='[sub_resource type="StyleBoxFlat" id="focus_ring"]\ndraw_center = false\nborder_width_left = 2\nborder_width_right = 2\nborder_width_top = 2\nborder_width_bottom = 2\nborder_color = Color(0.99, 0.8, 0.27, 1)\nexpand_margin_left = 3.0\nexpand_margin_top = 3.0\nexpand_margin_right = 3.0\nexpand_margin_bottom = 3.0'
const resource=(dir,keys)=>keys.map(k=>'[ext_resource type="StyleBox" path="res://'+dir+'/'+k+'.tres" id="1_'+k+'"]').join('\n')
function theme(dir,keys){
 const routes={normal:'normal',hover:'hover',disabled:'disabled',pressed:'pressed',hover_pressed:'pressed'}
 const names=Object.fromEntries(Object.entries(routes).map(([k,v])=>[k,keys.includes(v)?v:'normal']))
 const data=`[gd_resource type="Theme" load_steps=${keys.length+2} format=3]

${resource(dir,keys)}

${ring}

[resource]
${Object.entries(names).map(([k,v])=>'Button/styles/'+k+' = ExtResource("1_'+v+'")').join('\n')}
Button/styles/focus = SubResource("focus_ring")
`
 return {data,names}
}
function labelScene(dir,plan,fit,w,h){
 // Local StyleBox subresources keep the plain theme's margins intact.
 const textures=[],boxes=[],names=theme(dir,plan.keys).names
 for(const k of plan.keys){
  textures.push('[ext_resource type="Texture2D" path="res://'+dir+'/'+k+'.png" id="tex_'+k+'"]')
  boxes.push('[sub_resource type="StyleBoxTexture" id="label_'+k+'"]\n'+body(k,plan,fit.padding,'tex_'+k))
 }
 const config=Object.entries(names).map(([k,v])=>'Button/styles/'+k+' = SubResource("label_'+v+'")').join('\n')
 return [
  '[gd_scene load_steps='+(2*plan.keys.length+3)+' format=3]',textures.join('\n'),...boxes,ring,
  '[sub_resource type="Theme" id="label_theme"]\n'+config+'\nButton/styles/focus = SubResource("focus_ring")',
  '[node name="Button" type="Button"]\ntexture_filter = 1\ncustom_minimum_size = Vector2('+fit.min.join(', ')+')\noffset_right = '+w+'.0\noffset_bottom = '+h+'.0\ntheme = SubResource("label_theme")\ntheme_override_font_sizes/font_size = '+fit.font+'\n'
 ].join('\n\n')
}
function scene(dir,keys,w,h){
 const width=Math.max(540,w+200),height=54+(keys.length+1)*(h+22)
 const project=`config_version=5

[application]
config/name="BezelFold • ${dir}"
run/main_scene="res://preview.tscn"

[display]
window/size/viewport_width=${width}
window/size/viewport_height=${height}
window/size/window_width_override=${Math.min(width,1200)}
window/size/window_height_override=${Math.min(height,880)}
window/stretch/mode="canvas_items"
window/stretch/aspect="keep"

[rendering]
renderer/rendering_method="gl_compatibility"
textures/default_filters/use_nearest_mipmap_filter=false
environment/defaults/default_clear_color=Color(0.058, 0.075, 0.12, 1)
`
 let data=`[gd_scene load_steps=${keys.length+2} format=3]

${resource(dir,keys)}
[ext_resource type="PackedScene" path="res://${dir}/button.tscn" id="2_button"]

[node name="Preview" type="Control"]
layout_mode = 3
anchors_preset = 15
anchor_right = 1.0
anchor_bottom = 1.0
grow_horizontal = 2
grow_vertical = 2
texture_filter = 1

`
 for(const [i,k] of ['live',...keys].entries()){
  const y=30+i*(h+22)
  data+=`[node name="Title_${k}" type="Label" parent="."]
offset_left = 28.0
offset_top = ${y+Math.floor(h/2)-14}.0
offset_right = 154.0
offset_bottom = ${y+Math.floor(h/2)+14}.0
text = "${i?k.toUpperCase():'TRY ME  >'}"
vertical_alignment = 1

[node name="${k}" ${i?'type="Panel" parent="."':'parent="." instance=ExtResource("2_button")'}]
offset_left = 168.0
offset_top = ${y}.0
offset_right = ${168+w}.0
offset_bottom = ${y+h}.0
${i?'theme_override_styles/panel = ExtResource("1_'+k+'")':''}

`
 }
 return {project,data}
}
function sizes(axis,max){
 if(!axis.period)return [axis.n]
 return Array.from({length:1+Math.floor((max-axis.min)/axis.period)},(_,i)=>axis.min+i*axis.period)
}
function checkDir(s){
 Pixels.need(typeof s==='string'&&/^[a-z][a-z0-9_]{0,31}$/.test(s),'folder')
 return 'bf_'+s
}
async function pack({inputs,proofs,guards,freeze,w,h,folder,practice,label},notes){
 const dir=checkDir(folder)
 const {plan,checks}=BF.generate(inputs,proofs,guards,freeze,w,h)
 const fit=Fit.layout(plan,w,h,label)
 Pixels.need(fit.ok,'fitOverflow')
 const {x,y,keys,reduced}=plan,{names,data}=theme(dir,keys),sc=scene(dir,keys,w,h)
 const z=new Map()
 const put=(key,text)=>z.set(key,typeof text==='string'?enc(text):text)
 put('preview/project.godot',sc.project)
 put('preview/preview.tscn',sc.data)
 put('preview/'+dir+'/buttons.tres',data)
 put('preview/'+dir+'/button.tscn',labelScene(dir,plan,fit,w,h))
 if(fit.enabled)put('label-fit.csv',Fit.csv(fit))
 const stats={fit,tool:'BezelFold 1.1',practice,folder:dir,roles:keys,theme:names,guards,freeze,
  x,y,requested:[w,h],phaseAligned:[BF.aligned(x,w),BF.aligned(y,h)],nativeEqual:true,proofs:checks}
 for(const key of keys){
  const im=reduced[key],png=await Pixels.encode(im)
  const again=await Pixels.decode(png,im.w,im.h)
  Pixels.need(BF.diff(again,im).count===0,'verify')
  Pixels.need(BF.diff(inputs[key],BF.expand(again,plan,x.n,y.n)).count===0,'verify')
  put('preview/'+dir+'/'+key+'.png',png)
  put('preview/'+dir+'/'+key+'.tres',style(dir,key,plan))
  put('renders/'+key+'.png',await Pixels.encode(BF.expand(again,plan,w,h)))
  put('originals/'+key+'.png',await Pixels.encode(inputs[key]))
 }
 const list=(axis,m,v)=>sizes(axis,m).filter(i=>i>=fit.min[v==='width'?0:1]).map(i=>v+','+i)
 put('phase-sizes.csv',['Axis,Pixels',...list(x,1024,'width'),...list(y,512,'height')].join('\r\n')+'\r\n')
 put('layout.json',JSON.stringify(stats,null,2))
 put('READ-ME.txt',`BezelFold 1.1    /    ${practice?'PRACTICE · 練習':'CUSTOM · 制作'}\nres://${dir}/button.tscn   ·   ${w} × ${h} px\n${stats.phaseAligned.every(Boolean)?'Phase aligned · 周期一致':'Partial tile at edge · 端に半端な繰り返しあり'}\n\n`+notes)
 return zip(z)
}
return {pack,sizes,checkDir}
})()
