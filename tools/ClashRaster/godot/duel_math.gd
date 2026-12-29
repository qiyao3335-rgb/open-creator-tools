# Portable integer geometry. No physics-layer settings or game scripts required.
extends RefCounted

static func duration(move: Dictionary) -> int:
    var total := 0
    for frame in move.frames:
        total += int(frame.ticks)
    return total

static func window(moves: Array, delay: int) -> Vector2i:
    return Vector2i(mini(0, delay), maxi(duration(moves[0]), delay + duration(moves[1])) - 1)

static func pose(move: Dictionary, tick: int, root_x: int, mirror: bool) -> Dictionary:
    var remaining := tick
    var i := 0
    while i + 1 < move.frames.size() and remaining >= int(move.frames[i].ticks):
        remaining -= int(move.frames[i].ticks)
        i += 1
    var frame: Dictionary = move.frames[i]
    var active := tick >= 0 and remaining < int(frame.ticks)
    var left := root_x + int(frame.ox) - int(move.w) if mirror else root_x - int(frame.ox)
    var result := {"index":i, "left":left, "top":-int(frame.oy), "hit":[], "hurt":[]}
    for channel in ["hit", "hurt"]:
        if channel == "hit" and not active:
            continue
        for r in frame[channel]:
            var u := int(move.w) - int(r[0]) - int(r[2]) if mirror else int(r[0])
            result[channel].append(Rect2i(left + u, int(r[1]) - int(frame.oy), int(r[2]), int(r[3])))
    return result

static func overlaps(strikes: Array, targets: Array) -> Array:
    var result := []
    for h in strikes:
        for t in targets:
            var r: Rect2i = h.intersection(t)
            if r.has_area():
                result.append(r)
    return result

static func at_tick(moves: Array, gap: int, delay: int, tick: int) -> Dictionary:
    var a := pose(moves[0], tick, 0, false)
    var b := pose(moves[1], tick - delay, gap, true)
    var ab := overlaps(a.hit, b.hurt)
    var ba := overlaps(b.hit, a.hurt)
    var code := int(not ab.is_empty()) + 2 * int(not ba.is_empty())
    return {"poses":[a,b], "areas":ab + ba, "code":code}

# 0 miss, 1 A connects, 2 B connects, 3 simultaneous. Endpoints in window() are inclusive.
static func first(moves: Array, gap: int, delay: int) -> Dictionary:
    var span := window(moves, delay)
    for tick in range(span.x, span.y + 1):
        var pair := at_tick(moves, gap, delay, tick)
        if pair.code != 0:
            return {"code":pair.code, "tick":tick}
    return {"code":0, "tick":null}
