'use strict'
const Output=(()=>{
 function sprites(g,animations,loop,folder='gripkiln',schedule=[]){
  let resource='[gd_resource type="SpriteFrames" format=3]\n\n',sub=''
  const body=[]
  animations.forEach(({name,frames},j)=>{
   const key='P'+j
   resource+='[ext_resource type="Texture2D" path="res://'+folder+'/'+name+'.png" id="'+key+'"]\n'
   const seq=[]
   frames.forEach(({x,y,ms},i)=>{
    const id='Cell_'+j+'_'+i
    sub+='[sub_resource type="AtlasTexture" id="'+id+'"]\natlas = ExtResource("'+key+'")\nregion = Rect2('+[x,y,g.w,g.h].join(', ')+')\nfilter_clip = true\n\n'
    seq.push('{"duration": '+(ms/100).toFixed(2)+', "texture": SubResource("'+id+'")}')
   })
   const add=(label,repeat,frames)=>body.push('{"frames": ['+frames.join(',\n')+'], "loop": '+repeat+', "name": &"'+label+'", "speed": 10.0}')
   add(name,loop,seq)
   for(const action of schedule)add(Motions.label(name,action.name),action.loop,action.indices.map(i=>seq[i]))
  })
  return resource+'\n'+sub+'[resource]\nanimations = ['+body.join(',\n')+']\n'
 }
 function scene(x,y,folder,start){
  const preferred=Motions.label('item_01',start)
  return '[gd_scene format=3]\n\n[ext_resource type="SpriteFrames" path="res://'+folder+'/variants.tres" id="V"]\n\n[node name="Gear" type="AnimatedSprite2D"]\ntexture_filter = 1\nsprite_frames = ExtResource("V")\nanimation = &"'+preferred+'"\nautoplay = "'+preferred+'"\ncentered = false\noffset = Vector2('+(-x)+', '+(-y)+')\n'
 }
 function project(g,folder){
  const scale=Math.max(1,Math.min(9,Math.floor(700/Math.max(g.w,g.h))))
  const w=Math.max(160,Math.max(g.w,g.h)*2+20),h=w
  const file='config_version=5\n\n[application]\nconfig/name="GripKiln preview"\nrun/main_scene="res://preview.tscn"\n\n[display]\nwindow/size/viewport_width='+w+'\nwindow/size/viewport_height='+h+'\nwindow/size/window_width_override='+Math.min(960,w*scale)+'\nwindow/size/window_height_override='+Math.min(960,h*scale)+'\nwindow/stretch/mode="viewport"\n\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n'
  const preview='[gd_scene format=3]\n\n[ext_resource type="PackedScene" path="res://'+folder+'/gear.tscn" id="G"]\n\n[node name="Preview" type="Node2D"]\n[node name="Gear" parent="." instance=ExtResource("G")]\nposition = Vector2('+Math.floor(w/2)+', '+(Math.floor(h/2)+g.h-g.bottom-Math.floor(g.h/2))+')\n'
  return {file,preview}
 }
 async function build(m,practice){
  const g=Bake.plan(m),files=new Map(),animations=[]
  const set=Motions.validate(m.tiles.length,m.motions),folder=Motions.path(set)
  const schedule=Motions.schedule(set,m.poses.map(p=>p.ms))
  const put=(path,data)=>files.set(path,typeof data==='string'?utf.encode(data):data)
  const anchor={x:Math.floor(m.w/2)+g.pad,y:m.h+g.top}
  const keys=['frame','x','y','ms','grip_x','grip_y','angle','layer','area','covered','unread','shown']
  const csv=['animation,'+keys.join(',')]
  const takes=['animation,sheet,action,loop,direction,step,frame,time_ms,hold_ms,x,y']
  for(let k=-1;k<m.items.length;k++)for(const rev of m.mirror?[false,true]:[false]){
   const name=(k<0?'plain':'item_'+String(k+1).padStart(2,'0'))+(rev?'_flip':'')
   const {image,frames}=Bake.sheet(m,k,rev,g)
   const png=await Pixels.encode(image)
   put(folder+'/'+name+'.png',png)
   animations.push({name,mirrored:rev,frames})
   for(const f of frames)csv.push([name,...keys.map(x=>f[x])].join(','))
   for(const a of schedule){
    let clock=0
    a.indices.forEach((i,step)=>{
     const {x,y,ms}=frames[i]
     takes.push([Motions.label(name,a.name),name,a.name,a.loop,a.direction,step,i,clock,ms,x,y].join(','))
     clock+=ms
    })
    Pixels.need(clock===a.duration,'holdError')
   }
  }
  const sceneFiles=project(g,folder)
  put('project.godot',sceneFiles.file);put('preview.tscn',sceneFiles.preview)
  put(folder+'/variants.tres',sprites(g,animations,m.loop,folder,schedule))
  put(folder+'/gear.tscn',scene(anchor.x,anchor.y,folder,set.start))
  put('frames.csv',csv.join('\r\n')+'\r\n')
  if(schedule.length)put('actions.csv','\ufeff'+takes.join('\r\n')+'\r\n')
  put('atlas.json',JSON.stringify({format:'GripKiln-atlas-1',practice,cell:g,anchor,loop:m.loop,folder,autoplay:Motions.label('item_01',set.start),actions:schedule,animations},null,2))
  put('poses.json',JSON.stringify(Bake.recipe(m)))
  put('Readme.txt',[
   'GripKiln 1.1  /  '+(practice?'Practice assets for evaluation only':'Local artwork'),
   'Cell '+g.w+' x '+g.h+' px, '+g.cols+' columns. Body origin in each cell '+g.pad+', '+g.top+'.',
   'Foot anchor (pixel edge) '+anchor.x+', '+anchor.y+'. All variants use the same padding.',
   'Rows and frame indices start at zero. x,y = top left in sheet. Grip coordinates = pixel centers inside a cell. Clockwise angles include item trim. Flip variants mirror the whole result.',
   'area = sampled nontransparent item pixels before layering. covered = pixels behind opaque body pixels. unread = distinct nontransparent source pixels missed by rotation. shown = area minus covered. Low opacity may still be hard to see.',
   'Use the PNG files in '+folder+'/ directly or import this folder as a Godot 4.5 project. Open preview.tscn and play. All animations are in '+folder+'/variants.tres.',
   'For an existing project, copy only the '+folder+' folder into its root if that path is unused. Never overwrite project files. Keep resource paths. Instance gear.tscn. Change the Animation property or call play("'+Motions.label('item_01',set.start)+'").',
   'To resume, open the same source artwork and load poses.json in GripKiln 1.1. The recipe contains checksums and masks but no source art. Save originals.',
   ...(schedule.length?['Named actions use existing cells. actions.csv lists the order, elapsed time and hold of each step. atlas.json contains zero-based indices in playback order per action. All full-length tracks remain available.','各アクションは同じ画像を参照します。actions.csv に再生順と時刻があります。コマ番号とステップ番号は 0 始まりです。']:[]),
   '全装備でセル寸法と余白は共通です。PNG は '+folder+' 内。単独で試すときはこのフォルダーを Godot 4.5 に読み込みます。',
   '既存のプロジェクトに入れる場合は同名のフォルダーがないことを確認し、'+folder+' だけをルートにコピーしてください。既存の project.godot は置き換えないでください。gear.tscn を配置してアニメーションを選びます。',
   '再編集には元画像と poses.json が必要です。元画像も保管してください。'
  ].join('\r\n'))
  return files
 }
 return {build,sprites}
})()
