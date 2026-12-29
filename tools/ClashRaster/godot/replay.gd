# A two-move contact test, not a game or a physics simulation.
extends Node2D
const Duel = preload("res://duel_math.gd")
const SHEETS = [preload("res://A.png"), preload("res://B.png")]
const TONES = [Color("8c9fbe"), Color("55ead3"), Color("ff8c70"), Color("ffdd79")]
const RESULTS = ["MISS","A FIRST","B FIRST","TRADE"]
var document: Dictionary
var moves: Array
var gap: int
var delay: int
var tick: int
var playing := false
var reference := false
var contact: Dictionary
var span: Vector2i
var scale_factor: float
var origin: Vector2

func _ready() -> void:
    document = JSON.parse_string(FileAccess.get_file_as_string("res://match.json"))
    gap = int(document.gap)
    delay = int(document.delay)
    inspect_cell()

func inspect_cell() -> void:
    moves = document.reference if reference else document.moves
    span = Duel.window(moves, delay)
    contact = Duel.first(moves,gap,delay)
    tick = int(contact.tick) if contact.tick != null else span.x
    playing = false
    frame_camera()
    queue_redraw()

func _physics_process(_delta: float) -> void:
    if playing:
        if tick < span.y:
            tick += 1
        else:
            tick = span.x
        queue_redraw()

func _unhandled_key_input(event: InputEvent) -> void:
    if not (event is InputEventKey and event.pressed):
        return
    match event.keycode:
        KEY_SPACE:
            if not event.echo:
                playing = not playing
        KEY_COMMA, KEY_PERIOD:
            playing = false
            tick = clampi(tick + (1 if event.keycode == KEY_PERIOD else -1),span.x,span.y)
        KEY_R:
            if document.reference != null and not event.echo:
                reference = not reference
                inspect_cell()
        KEY_LEFT, KEY_RIGHT:
            gap = clampi(gap + (1 if event.keycode == KEY_RIGHT else -1),0,int(document.max_gap))
            inspect_cell()
        KEY_UP, KEY_DOWN:
            delay = clampi(delay + (1 if event.keycode == KEY_UP else -1),-24,24)
            inspect_cell()
        KEY_HOME:
            inspect_cell()
    queue_redraw()

func caption(x: float, y: float, line: String, pixels: int, color: Color = Color.WHITE) -> void:
    draw_string(ThemeDB.fallback_font,Vector2(x,y),line,HORIZONTAL_ALIGNMENT_LEFT,-1,pixels,color)

# Keep anchors stationary even when origins or outermost boxes vary between frames.
func frame_camera() -> void:
    var bounds := Rect2(Vector2.ZERO,Vector2(gap,1))
    for i in range(2):
        var m: Dictionary = moves[i]
        var clock := 0
        for frame in m.frames:
            var pose := Duel.pose(m,clock,gap if i else 0,i == 1)
            bounds = bounds.merge(Rect2(pose.left,pose.top,m.w,m.h))
            for r in pose.hit + pose.hurt:
                bounds = bounds.merge(Rect2(r))
            clock += int(frame.ticks)
    scale_factor = minf(920.0 / bounds.size.x,310.0 / bounds.size.y)
    if scale_factor >= 1:
        scale_factor = floorf(scale_factor)
    origin = (Vector2(500,276)-bounds.get_center()*scale_factor).round()

func _draw() -> void:
    if moves.is_empty():
        return
    var pair := Duel.at_tick(moves,gap,delay,tick)
    draw_rect(Rect2(0,0,1000,560),Color("111b2d"))
    for i in range(25):
        draw_line(Vector2(20+i*40,98),Vector2(20+i*40,446),Color("1e2c42"))
    draw_line(Vector2(20,origin.y),Vector2(980,origin.y),Color("7295ac"),1)
    for i in range(2):
        var m: Dictionary = moves[i]
        var pose: Dictionary = pair.poses[i]
        var cell := int(m.start) + int(pose.index)
        var sz := Vector2(m.w,m.h)
        var source := Rect2(Vector2(cell % int(m.cols),floori(cell / float(m.cols))) * sz,sz)
        var start := origin + Vector2(pose.left,pose.top) * scale_factor
        if i == 1:
            start.x += sz.x * scale_factor
        draw_set_transform(start,0.0,Vector2(-scale_factor if i else scale_factor,scale_factor))
        draw_texture_rect_region(SHEETS[i],Rect2(Vector2.ZERO,sz),source)
        draw_set_transform(Vector2.ZERO,0.0,Vector2.ONE)
    for i in range(2):
        var pose: Dictionary = pair.poses[i]
        var tone: Color = TONES[i+1]
        for k in ["hurt","hit"]:
            for r in pose[k]:
                var rect := Rect2(origin+Vector2(r.position)*scale_factor,Vector2(r.size)*scale_factor)
                if k == "hit":
                    draw_rect(rect,Color(tone,0.33))
                draw_rect(rect,tone,false,2.0 if k=="hit" else 1.0)
    for r in pair.areas:
        draw_rect(Rect2(origin+Vector2(r.position)*scale_factor,Vector2(r.size)*scale_factor),Color("fff5ac"))
    var suffix := ("  @  " + str(contact.tick)) if contact.tick != null else ""
    caption(30,44,"ClashRaster   /   " + ("REFERENCE" if reference else "CURRENT"),24)
    caption(720,44,RESULTS[contact.code]+suffix,24,TONES[contact.code])
    caption(30,80,"Spacing  %d px     B start  %d ticks     A clock  %d       /       now   %s" % [gap,delay,tick,RESULTS[pair.code]],17,TONES[0])
    draw_rect(Rect2(30,463,940,4),Color("334a65"))
    draw_circle(Vector2(30+940*(tick-span.x)/float(maxi(1,span.y-span.x)),465),6,TONES[3])
    caption(30,512,"Left / Right    spacing        Up / Down    B start        Space    play        , / .    step        Home    contact",17)
    caption(30,540,"R   compare reference if saved      /      60 ticks per second      /      filled attack, outline hurt",15,TONES[0])
