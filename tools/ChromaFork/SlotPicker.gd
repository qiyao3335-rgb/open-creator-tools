# ChromaFork 1.1 | optional helper for Skin.tscn. No global class name.
# Keep one instance per distinct kit. Call clear() on live texture edits.
# Use Sprite2D-local coordinates, e.g. sprite.get_local_mouse_position().
extends RefCounted

var _source: Texture2D
var _palette: Texture2D
var _ids: Image
var _table: Image

func clear() -> void:
    _source = null
    _palette = null
    _ids = null
    _table = null

func _prepare(sprite: Sprite2D) -> bool:
    if not is_instance_valid(sprite) or sprite.texture == null or not sprite.material is ShaderMaterial:
        return false
    var material := sprite.material as ShaderMaterial
    var lut := material.get_shader_parameter("swatches") as Texture2D
    if not lut or sprite.texture is AtlasTexture or lut is AtlasTexture:
        return false
    if sprite.texture != _source or lut != _palette:
        _source = sprite.texture
        _palette = lut
        _ids = _source.get_image()
        _table = _palette.get_image()
    return _ids != null and _table != null and not _ids.is_compressed() and not _table.is_compressed() and _table.get_height() >= 2 and _ids.get_size() == Vector2i(_source.get_size())

# Zero means outside, transparent or unsupported. Positive IDs match slots.csv.
func slot_at(sprite: Sprite2D, local_point: Vector2) -> int:
    if not _prepare(sprite) or not local_point.is_finite():
        return 0
    var bounds := sprite.get_rect()
    if not bounds.has_point(local_point):
        return 0
    var area := Rect2(Vector2.ZERO, _source.get_size())
    if sprite.region_enabled:
        var region := sprite.region_rect
        if not area.encloses(region) or not region.has_area() or region.position != region.position.floor() or region.size != region.size.floor():
            return 0
        area = region
    var span := area.size / Vector2(sprite.hframes, sprite.vframes)
    if span != span.floor() or span != bounds.size:
        return 0
    var cell := (local_point - bounds.position).floor()
    if sprite.flip_h:
        cell.x = span.x - 1 - cell.x
    if sprite.flip_v:
        cell.y = span.y - 1 - cell.y
    var texel := Vector2i(area.position + Vector2(sprite.frame_coords) * span + cell)
    var id := _ids.get_pixelv(texel).a8
    if id <= 0 or id >= _table.get_width():
        return 0
    return id

# Palette sRGB values before tint, visibility, occlusion, lighting or blending.
func rgba_at(sprite: Sprite2D, local_point: Vector2) -> Color:
    var id := slot_at(sprite, local_point)
    if id == 0:
        return Color(0,0,0,0)
    var material := sprite.material as ShaderMaterial
    var index := int(material.get_shader_parameter("skin"))
    var rgb := _table.get_pixel(id, clampi(index,0,_table.get_height()-2))
    rgb.a = _table.get_pixel(id, _table.get_height()-1).a
    return rgb

func hit_at(sprite: Sprite2D, local_point: Vector2, minimum_alpha: int = 1) -> bool:
    var id := slot_at(sprite,local_point)
    return id > 0 and _table.get_pixel(id, _table.get_height()-1).a8 >= clampi(minimum_alpha,1,255)
