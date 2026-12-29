# BezelFold 1.1 • standalone label meter • luojin
# The only optional asset paths are res://font.ttf and res://font.otf.
# No network, clipboard automation, file writes or edits to a game project.
extends Control

var entry := TextEdit.new()
var result := TextEdit.new()
var font_size_input := SpinBox.new()
var hint := Label.new()
var type_hint := Label.new()
var sample := Button.new()
var external_font: Font
var invalid_font := false
var japanese := false
var rows := VBoxContainer.new()

func tr2(en: String, ja: String) -> String:
    return ja if japanese else en

func add_row(control: Control) -> void:
    rows.add_child(control)
    control.size_flags_horizontal = Control.SIZE_EXPAND_FILL

func caption(value: String) -> void:
    var cap := Label.new()
    cap.text = value
    cap.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    add_row(cap)

func _ready() -> void:
    japanese = OS.get_locale_language() == "ja"
    var frame := MarginContainer.new()
    add_child(frame)
    frame.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    for side in ["left", "right", "top", "bottom"]:
        frame.add_theme_constant_override("margin_" + side, 22)
    frame.add_child(rows)
    rows.add_theme_constant_override("separation", 9)
    var head := Label.new()
    head.text = "BezelFold   /   " + tr2("Label meter", "文字サイズ計測")
    head.add_theme_font_size_override("font_size", 24)
    head.add_theme_color_override("font_color", Color("#84e8ce"))
    add_row(head)
    caption(tr2("One button caption per line. To test a custom font, add font.ttf or font.otf beside project.godot and reimport.", "1 行に 1 つのボタン名を入力。独自フォントは project.godot と同じ場所に font.ttf または font.otf を置き、再インポートします。"))
    for path in ["res://font.ttf", "res://font.otf"]:
        if FileAccess.file_exists(path):
            if external_font != null or not ResourceLoader.exists(path):
                invalid_font = true
                break
            external_font = load(path) as Font
            if external_font == null:
                invalid_font = true
    type_hint.text = tr2("Font size (px)   /   ", "文字サイズ (px)   /   ") + ("CUSTOM" if external_font != null else "DEFAULT")
    add_row(type_hint)
    font_size_input.min_value = 6
    font_size_input.max_value = 128
    font_size_input.step = 1
    font_size_input.value = 16
    add_row(font_size_input)
    entry.wrap_mode = TextEdit.LINE_WRAPPING_NONE
    entry.text = "PLAY\nSETTINGS\nCONTINUE"
    entry.size_flags_vertical = Control.SIZE_EXPAND_FILL
    add_row(entry)
    var measure_button := Button.new()
    measure_button.text = tr2("Measure all lines", "全行を計測")
    measure_button.pressed.connect(measure)
    add_row(measure_button)
    hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    add_row(hint)
    result.editable = false
    result.wrap_mode = TextEdit.LINE_WRAPPING_NONE
    result.size_flags_vertical = Control.SIZE_EXPAND_FILL
    add_row(result)
    sample.visible = false
    sample.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
    add_child(sample)
    for key in ["normal", "hover", "pressed", "hover_pressed", "disabled", "normal_mirrored", "hover_mirrored", "pressed_mirrored", "hover_pressed_mirrored", "disabled_mirrored"]:
        sample.add_theme_stylebox_override(key, StyleBoxEmpty.new())
    if external_font != null:
        sample.add_theme_font_override("font", external_font)
    entry.text_changed.connect(clear_result)
    font_size_input.value_changed.connect(func(_v): clear_result())
    measure()

func clear_result() -> void:
    result.text = ""
    hint.text = tr2("Measure again after editing.", "変更後は再度計測してください。")

func measure() -> void:
    clear_result()
    if invalid_font:
        hint.text = tr2("Import exactly one optional font.ttf or font.otf first.", "font.ttf と font.otf のうち 1 つだけをインポートしてください。")
        return
    var content := entry.text.replace("\r", "").trim_suffix("\n")
    var items := content.split("\n")
    if content.length() > 8192 or items.size() > 32:
        hint.text = tr2("Use up to 32 lines.", "32 行までです。")
        return
    var px := int(font_size_input.value)
    sample.add_theme_font_size_override("font_size", px)
    var lines := PackedStringArray(["BF1 %d %s" % [px, "CUSTOM" if external_font != null else "DEFAULT"]])
    for line in items:
        if line.strip_edges().is_empty() or line.length() > 180 or "\t" in line:
            hint.text = tr2("No blank lines or tabs. Up to 180 characters per line.", "空行・タブを除き、各行を 180 文字以内にしてください。")
            return
        sample.text = line
        var dims := sample.get_minimum_size()
        if dims.x <= 0 or dims.y <= 0 or dims.x > 99999 or dims.y > 99999:
            hint.text = tr2("Check the font and text.", "文字とフォントを確認してください。")
            return
        lines.append("%dx%d" % [ceili(dims.x), ceili(dims.y)])
    result.text = "\n".join(lines)
    hint.text = tr2("Copy this entire block into Label fit. Use the same font and locale in your game.", "下の全行を文字枠の欄にコピー。ゲームでは同じフォントとロケールを使用してください。")
