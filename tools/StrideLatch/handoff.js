function adapter(rows){
 const data={}
 for(const p of rows)data[p.clip]={duration:p.duration_s,speed:p.speed_mps,dir:p.xz_mps.map(v=>v/p.speed_mps),steps:p.steps.map(s=>[s.phase,s.foot])}
 return `# StrideLatch • Godot 4.5. Generated calibration data, no GLB or node names.
# preload("res://stride.gd") and pass the zero-based source clip number.
# Keep the phase unwrapped. Resync after a seek, teleport or clip change.
extends RefCounted

const CLIPS = ${JSON.stringify(data)}

static func speed_scale(id: int, ground_mps: float) -> float:
    if not CLIPS.has(str(id)) or ground_mps <= 0.0:
        return 0.0
    return ground_mps / float(CLIPS[str(id)].speed)

static func direction_xz(id: int) -> Vector2:
    if not CLIPS.has(str(id)):
        return Vector2.ZERO
    var a: Array = CLIPS[str(id)].dir
    return Vector2(float(a[0]), float(a[1]))

static func advance(id: int, phase: float, seconds: float, ground_mps: float) -> float:
    if not CLIPS.has(str(id)) or seconds <= 0.0:
        return phase
    return phase + seconds * speed_scale(id, ground_mps) / float(CLIPS[str(id)].duration)

# Ordered foot IDs in [previous_phase, next_phase). 0 = L, 1 = R.
# No replay on a backwards seek or a gap longer than 8 cycles.
static func impacts(id: int, previous_phase: float, next_phase: float) -> Array[int]:
    var feet: Array[int] = []
    if not CLIPS.has(str(id)) or next_phase <= previous_phase or next_phase - previous_phase > 8.0:
        return feet
    for lap in range(floori(previous_phase), floori(next_phase) + 1):
        for step in CLIPS[str(id)].steps:
            var mark: float = lap + float(step[0])
            if mark >= previous_phase and mark < next_phase:
                feet.append(int(step[1]))
    return feet
`
}
function makeFiles(rows,saveText,chart){
 ok(rows.length>0&&rows.length<=32,'maxPins')
 const out=new Map(),put=(name,s)=>out.set(name,utf.encode(s))
 const clips=['clip_index,left_node,right_node,duration_s,ticks,scale,game_mps,native_mps,playback,cycle_m,x_mps,z_mps,left_mps,right_mps,peak_before_m,peak_fitted_m,rms_m,seam_left_m,seam_right_m,contacts,flags']
 const steps=['clip_index,foot,start_tick,ticks,wraps,start_phase,clip_start_s,clip_duration_s,game_start_s,game_duration_s,peak_before_m,peak_fitted_m']
 const line=a=>a.map(x=>typeof x==='number'?round6(x):x).join(',')
 for(const p of rows){
  clips.push(line([p.clip,...p.foot_nodes,p.duration_s,p.ticks,p.scale,p.game_mps,p.speed_mps,p.playback,p.cycle_m,...p.xz_mps,...p.per_foot_xz_mps.map(v=>hyp(...v)),p.peak_before_m,p.peak_fitted_m,p.rms_m,...p.seam_m,p.source,p.flags.join('|')]))
  for(const s of p.steps)steps.push(line([p.clip,s.foot?'R':'L',s.start_tick,s.ticks,Number(s.start_tick+s.ticks>p.ticks),s.phase,s.start_s,s.length_s,s.start_s/p.playback,s.length_s/p.playback,s.peak_before_m,s.peak_fitted_m]))
 }
 put('clips.csv',clips.join('\r\n')+'\r\n');put('contacts.csv',steps.join('\r\n')+'\r\n')
 put('profiles.json',JSON.stringify({format:'StrideLatch.1',clips:rows},null,2))
 put('stride.gd',adapter(rows))
 if(saveText)put('review.json',saveText)
 if(chart)out.set('current.png',chart)
 put('Readme.txt',`StrideLatch 1.0    /    luojin
Current GLB animation index = ${rows[0].clip}. The remaining rows are pinned clips.
All indices start at 0. Foot 0 = left, 1 = right. Clip order follows the source GLB.
Set playback to ground speed in m/s divided by native speed. Use the scaled rig.
Peak compares horizontal travel from each planted point's initial position.
Before = target movement at 1x. Fitted = same target at adjusted playback.
Time columns identify positions within a single cycle. A wrapped stance continues next cycle.
Start events mark the first selected interval, not measured impacts. Confirm by eye and ear.
Use profiles.json for full precision. CSV values are rounded to 6 decimals.
current.png refers to the active clip. No GLB, filenames or animation names are included.
Review files, if present, store the source fingerprint and decisions. Keep them private.
Review warnings in Guide.txt. This is a single-clip estimate, not a blend or IK correction.

Godot 4.5 example (choose your clip ID, not the AnimationPlayer list index)
const Stride = preload("res://stride.gd")
var clip_id := ${rows[0].clip}
var phase := 0.0

func update_stride(player: AnimationPlayer, delta: float, ground_mps: float) -> void:
    player.speed_scale = Stride.speed_scale(clip_id, ground_mps)
    var previous := phase
    phase = Stride.advance(clip_id, phase, delta, ground_mps)
    for foot in Stride.impacts(clip_id, previous, phase):
        print("L" if foot == 0 else "R")

Start your matching loop at time zero, with custom_speed 1. Call this once per update.
Supply the measured horizontal speed in m/s. Do not include falls, turns or knockback.
Helper returns starts in [previous, next). Reset phase on seek or clip switch.
No footsteps are returned after skips over 8 cycles. No player nodes or sounds are installed.

クリップとノードの番号は元 GLB の 0 始まりです。左足 0、右足 1。
実際の水平速度（m/s）を基準速度で割った値が再生倍率です。
足の位置は接地区間の開始点からの水平距離で比較します。
接地開始は目安です。実際の音と映像で確認してください。
current.png は現在のクリップ、contacts.csv は全出力区間です。
Godot 用の補助スクリプトは、同じクリップを先頭から再生し、実際の水平速度で使用します。
シークや切替時には phase を合わせ直してください。8 周を超える飛びは鳴らしません。
review.json がある場合は元データの識別値を含むため、共有範囲にご注意ください。
警告と前提条件は同梱ガイドを参照してください。
`)
 return out
}
