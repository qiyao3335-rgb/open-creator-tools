function downloadMeter(){
 const files=new Map()
 const add=(key,data)=>files.set('BezelFold-Meter/'+key,new TextEncoder().encode(data))
 add('project.godot','config_version=5\n[application]\nconfig/name="BezelFold • Label meter"\nrun/main_scene="res://meter.tscn"\n[display]\nwindow/size/viewport_width=720\nwindow/size/viewport_height=650\n[rendering]\nrenderer/rendering_method="gl_compatibility"\nenvironment/defaults/default_clear_color=Color(0.055, 0.075, 0.12, 1)\n')
 add('meter.tscn','[gd_scene load_steps=2 format=3]\n[ext_resource type="Script" path="res://meter.gd" id="1_m"]\n[node name="Meter" type="Control"]\nlayout_mode = 3\nanchors_preset = 15\nanchor_right = 1.0\nanchor_bottom = 1.0\nscript = ExtResource("1_m")\n')
 add('meter.gd',meterSource)
 add('READ-ME.txt','BezelFold Pro 1.1  /  luojin\n\nStandalone local project for Godot 4.5.1. Extract separately from your game. Review meter.gd before running. To test your own font, put a single font.ttf or font.otf next to project.godot, import the project, wait for import and run the main scene. Use one caption per line. Measure and copy the complete output to the Label fit box. The block contains pixel dimensions and font settings only. Reuse the same font, language and text settings in your game. Check glyph coverage and outlines. Your font is not copied to the game or to the theme. This meter is part of BezelFold Pro. MIT License. See the repository LICENSE.\n\nゲームとは別の場所に展開し、meter.gd を確認してください。独自フォントは font.ttf または font.otf のいずれか 1 つを project.godot の横に置きます。Godot 4.5.1 でインポート後、メインシーンを実行。1 行 1 件で計測し、下の出力全体を文字枠の欄へコピーします。文字列やフォントは出力に含まれません。ゲームで同じフォント・言語を指定し、字形と縁取りを確認してください。計測ツールは MIT ライセンスです。')
 deliver(zip(files),'BezelFold-Label-Meter.zip')
}
