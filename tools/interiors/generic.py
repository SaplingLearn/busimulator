"""The other generic buildings around the campus: shops, walk-ups, small houses, the two boat houses, a chapel in
an old house, a nursery school in a mansion (docs/plan-interiors.md, docs/interiors-kit.md).

ESTIMATE wherever nothing else is said: homes are invented, typical ones; what the public parts have was read in
published descriptions and is marked READ. Doors, windows, storeys and outlines come from the facade table only,
so these insides follow the outside when it is drawn again: every function below asks `b` where things are.
Closed doors are closed doors.
"""
import math

from . import _generic_kit, _sets
from ._plans import G, Plan, bare, behind, bins, box, corridor, doors_first, tame, ways_in, works
from ._builder import rect_ring, rot_of
from ._dress import Dress
from ._materials import M
from .kit import _draw as kit

parts = _generic_kit.parts

MATERIALS = {
    "generic_deck_grey": M("#8C9294", "boards_u", 0.14, 0.09, 0.08), "generic_tongue": M("#E9E4D6", "boards", 0.12, 0.05, 0.05), "generic_rafter": M("#C9A36C", "wood", gloss=0.05),
    "generic_roof_boards": M("#D9BC8C", "boards_u", 0.15, 0.08, 0.04), "generic_slat": M("#E3E1DA", "tile_brick", 0.1, 0.03, 0.15), "generic_track": M("#9C9C95", "tile", 0.305, 0.03, 0.1),
}


# ---- helpers ------------------------------------------------------------------------------------------------------

def grow(a, k):
    """The rectangle a, k smaller on every side."""
    return (a[0] + k, a[1] + k, a[2] - k, a[3] - k)


def mid(r):
    return (r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2


def notched(b, rect, d, back=0.10):
    """The room behind a shop front: where the door stands back in a lobby between two show windows, the room
    has a notch round it."""
    u0, v0, u1, v1 = rect
    if d.v < v0 - 0.02:
        return rect_ring(rect)
    side = [w for w in b.windows if -0.6 < w.v < d.v and abs(w.u - d.u) < 3.0 and abs(abs((w.facing + 180) % 360 - 180) - 90) < 60 and w.y0 < d.y + 1.2]
    l = max([w.u for w in side if w.u < d.u] or [d.u - d.w / 2 - 0.2]) - 0.10
    r = min([w.u for w in side if w.u > d.u] or [d.u + d.w / 2 + 0.2]) + 0.10
    v = d.v + back
    return [(u0, v0), (l, v0), (l, v), (r, v), (r, v0), (u1, v0), (u1, v1), (u0, v1)]


def face(m, mat, pts, towards):
    """A flat face in a room's drawing (u, y, v), turned so that it looks at a point."""
    a, b, c = pts[0], pts[1], pts[2]
    p, q = [b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)]
    n = (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])      # u, y, v is left-handed
    d = sum(n[i] * (towards[i] - a[i]) for i in range(3))
    m.poly(mat, pts if d < 0 else pts[::-1])


def beam(m, mat, a, b, w=0.12, h=0.2, up=(0, 1, 0)):
    """A straight timber from a to b (u, y, v), w wide and h deep, its top edge on the line."""
    d = [b[i] - a[i] for i in range(3)]
    L = math.sqrt(sum(x * x for x in d)) or 1.0
    d = [x / L for x in d]
    s = (d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0])
    k = math.sqrt(sum(x * x for x in s)) or 1.0
    s = [x / k * w / 2 for x in s]
    t = (s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0])
    k = math.sqrt(sum(x * x for x in t)) or 1.0
    t = [x / k * h for x in t]
    if t[1] > 0 or abs(t[1]) < 1e-6 and sum(t) > 0:
        t = [-x for x in t]
    P = lambda e, i, j: tuple(e[q] + s[q] * i + t[q] * j for q in range(3))
    mid_ = [(a[q] + b[q]) / 2 + t[q] / 2 for q in range(3)]
    out = lambda pts: face(m, mat, pts, [2 * sum(p[q] for p in pts) / 4 - mid_[q] for q in range(3)])
    out([P(a, -1, 1), P(a, 1, 1), P(b, 1, 1), P(b, -1, 1)])
    for i in (-1, 1):
        out([P(a, i, 0), P(b, i, 0), P(b, i, 1), P(a, i, 1)])


def dress(I, b, r, look):
    return Dress(I, r, b.rng(r.name), {**_sets.LOOK, **look})


def ceiling_things(I, r, sprinkler=False, every=5.0):
    """What a ceiling has besides its lamps."""
    u, v = mid(r)
    long = r.rect[3] - r.rect[1] > r.rect[2] - r.rect[0]
    I.ceil_put(r, "smoke_alarm", u + (0.6 if not long else 0), v + (0.6 if long else 0))
    if sprinkler:
        n = max(1, round(max(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]) / every))
        for i in range(n):
            t = (i + 0.5) / n
            I.ceil_put(r, "sprinkler", *((u - 0.45, r.rect[1] + (r.rect[3] - r.rect[1]) * t) if long else (r.rect[0] + (r.rect[2] - r.rect[0]) * t, v - 0.45)))


# ---- 838 Beacon Street: a corner shop --------------------------------------------------------------------------------

def beacon(I, b):
    d = b.doors[0]
    u0, _, u1, v1 = b.area()
    I.floor(0)
    back = min(16.2, v1 * 0.68)
    ring = notched(b, (u0, 0.10, u1, back), d)
    r = I.room("shop", 0, poly=ring, floor_mat="vinyl_grey", wall_mat="paint_white", ceil_mat="ceiling_grid", skirting="trim_grey", lamps="always", walls={}, dado=("generic_slat", 1.9))
    I.entry(r, d)
    I.shut_door(r, "back", at=u0 + 0.75, leaf="door_steel", frame="trim_grey", style="vision")
    front = max(p[1] for p in ring[:-2]) if len(ring) > 4 else 0.35
    L, R = u0, u1
    # two lines of shelves, their ends dressed, three ways
    a, n = front + 5.3, int((back - 2.2 - front - 5.3 - 0.9) / 1.2)
    for i, u in enumerate((L + 2.16, R - 2.16)):
        for k in range(n):
            I.put(r, "gondola" if (k + i) % 2 else "gondola_b", u, a + 0.6 + 1.2 * k, 90 if i else 270)
        I.put(r, "gondola_end", u, a - 0.02, 0)
        I.put(r, "gondola_end", u, a + 1.2 * n + 0.02, 180)
    # the walls: shelves on the left behind the counter's end, drinks behind glass at the back
    v = front + 5.0
    k = 0
    while v + 0.6 < back - 1.7:
        I.wall_put(r, "shelf_shop_drinks" if k == 5 else "shelf_shop", "left", v)
        v += 1.205
        k += 1
    v = front + 4.6
    for k in range(4):
        I.wall_put(r, "shelf_shop", "right", v)
        v += 1.205
    for k in range(2):
        I.put(r, "freezer_chest", R - 0.37, v + 0.25 + 1.56 * k, 270)
    u = L + 1.42 + 0.7
    while u + 0.7 < R - 0.02:
        I.wall_put(r, "fridge_drinks_double", "back", u)
        u += 1.42
    if R - u + 0.7 > 0.74:
        I.wall_put(r, "fridge_drinks", "back", u - 0.7 + 0.36)
    # the counter by the window, the wall behind it, coffee opposite
    c = I.put(r, "counter_shop", L + 1.62, front + 1.6, 90, tint="#8A6B4A", tint2="#4A4C4E")
    e = I.put(r, "counter_shop", L + 1.62, front + 1.6 + 1.84, 90, tint="#8A6B4A", tint2="#4A4C4E")
    I.put(r, "till", c["u"] - 0.02, c["v"] + 0.35, 270, y=0.95)
    I.put(r, "candle_jar", c["u"] + 0.1, c["v"] - 0.5, y=0.95)
    I.put(r, "books_pile", e["u"], e["v"] + 0.45, 20, y=0.95)
    I.put(r, "fruit_bowl", e["u"] + 0.02, e["v"] - 0.35, y=0.95)
    I.put(r, "stool_bar", L + 0.86, front + 1.9, 90)
    for k in range(3):
        I.wall_put(r, "shelf_shop", "left", front + 1.05 + 1.21 * k)
    I.wall_put(r, "magazine_rack", "right", front + 0.75)
    for k in range(2):
        q = I.wall_put(r, "unit_base", "right", front + 1.75 + 0.8 * k, tint="#4F5B52", tint2="#C9C4B8")
        I.put(r, ("coffee_urn", "coffee_maker")[k], R - 0.34, front + 1.75 + 0.8 * k, 270, y=0.94)
    for k in range(4):
        I.put(r, "cup_paper", R - 0.46, front + 2.05 + 0.1 * k, y=0.94)
    I.put(r, "bin_swing", R - 0.24, front + 3.2, 270)
    I.sign(r, "right", front + 2.2, 1.75, 1.2, 0.26, "COFFEE", board="#3C4A44", mat="paper")
    I.sign(r, "back", (L + 1.42 + R) / 2, 2.12, 1.6, 0.28, "COLD DRINKS", board="#2F4A66", mat="paper")
    I.sign(r, "left", front + 7.4, 2.12, 1.4, 0.26, "GROCERY", board="#3C4A44", mat="paper")
    I.sign(r, "right", front + 6.4, 2.12, 1.2, 0.26, "SNACKS", board="#8A3B2E", mat="paper")
    # in the show windows, on the floor
    lo, hi = ring[1][0] if len(ring) > 4 else d.u - 1.2, ring[4][0] if len(ring) > 4 else d.u + 1.2
    for a_, z in ((L, lo), (hi, R)):
        w = z - a_ - 0.1
        if w > 0.9:
            I.item(r, (a_ + 0.05, 0.14, 0, z - 0.05, 0.60, 0.16), "trim_grey")
            for k in range(int(w / 0.42)):
                I.put(r, ("box_carton_small", "box_carton", "fruit_bowl", "box_carton_small")[k % 4], a_ + 0.32 + 0.42 * k, 0.36, (k * 37) % 30 - 15, y=0.16)
    for k, (u, v) in enumerate(((R - 0.4, back - 1.35), (R - 0.45, back - 1.75))):
        I.put(r, "box_carton", u, v, 10 * k, tint=None)
    I.put(r, "stepladder", L + 0.5, back - 1.1, 90)
    m = I.mesh(r)
    way = (L + 2.16 + 0.46, R - 2.16 - 0.46)
    m.quad("generic_track", (way[0] + 0.3, r.y + 0.002, a), (way[1] - 0.3, r.y + 0.002, a), (way[1] - 0.3, r.y + 0.002, back - 1.2), (way[0] + 0.3, r.y + 0.002, back - 1.2))
    m.quad("mat_dark", (d.u - 0.75, r.y + 0.004, front + 0.12), (d.u + 0.75, r.y + 0.004, front + 0.12), (d.u + 0.75, r.y + 0.004, front + 1.5), (d.u - 0.75, r.y + 0.004, front + 1.5))
    n = max(3, round((back - 1.0) / 2.9))
    for u in (L + 1.55, (L + R) / 2, R - 1.55):
        for k in range(n):
            I.ceil_put(r, "strip_light_long", u, 1.7 + (back - 3.1) * k / (n - 1), 0)
    for k in range(3):
        I.ceil_put(r, "diffuser_square", (L + R) / 2 + 1.1, front + 2.5 + 4.6 * k)
    ceiling_things(I, r, True)
    I.wall_put(r, "exit_wall", "back", u0 + 0.75, y=0.05)
    I.wall_put(r, "extinguisher", "back", u0 + 0.15)
    I.wall_put(r, "switch_double", "right", front + 0.12)
    I.wall_put(r, "clock_wall", "left", front + 4.1, y=0.25, tint="#2B2B2B")
    I.wall_put(r, "thermostat", "right", front + 3.7)


# ---- the sailing pavilion on the river ----------------------------------------------------------------------------------

def hipped(I, b, r, rows, eave, ridge, whole, mat, rafter, every=1.0, tie=None):
    """The open roof over room r: boards on rafters under a hipped roof whose inner faces start at height `eave` on the lines of
    `whole` (u0, v0, u1, v1) and meet at `ridge`. tie: the height of tie beams, one every third rafter."""
    m = I.mesh(r)
    U0, V0, U1, V1 = whole
    c, half = (U0 + U1) / 2, (U1 - U0) / 2
    k = (ridge - eave) / half
    y = lambda u, v: eave + k * min(u - U0, U1 - u, v - V0, V1 - v)
    u0, v0, u1, v1 = r.rect
    look = ((u0 + u1) / 2, r.y + 1.0, (v0 + v1) / 2)
    for s in (0, 1):                                        # the two long slopes, cut by the hips
        e = u0 if s == 0 else u1
        lo = [(e, v0), (e, v1)]
        n = 6
        for i in range(n):
            a, z = e + (c - e) * i / n, e + (c - e) * (i + 1) / n
            da, dz = min(a - U0, U1 - a), min(z - U0, U1 - z)
            p = [(a, max(v0, V0 + da)), (a, min(v1, V1 - da)), (z, min(v1, V1 - dz)), (z, max(v0, V0 + dz))]
            if p[0][1] < p[1][1] - 0.01:
                face(m, mat, [(q[0], y(*q), q[1]) for q in p], look)
    for end, s in ((V0, 1), (V1, -1)):                      # a hip, where the room has the end of the house
        n = 6
        for i in range(n):
            a, z = half * i / n, half * (i + 1) / n
            va, vz = end + s * a, end + s * z
            if not (v0 - 0.4 < va < v1 + 0.4 and v0 - 0.4 < vz < v1 + 0.4):
                continue
            va, a = (min(max(va, v0), v1),) * 2
            a = abs(a - end)
            if abs(vz - va) < 0.01:
                continue
            face(m, mat, [(max(u0, U0 + a), eave + k * a, va), (min(u1, U1 - a), eave + k * a, va), (min(u1, U1 - z), eave + k * z, vz), (max(u0, U0 + z), eave + k * z, vz)], look)
    n = max(1, round((v1 - v0) / every))
    for i in range(n + 1):
        v = v0 + 0.05 + (v1 - v0 - 0.1) * i / n
        top = min(half, v - V0, V1 - v)
        for s in (0, 1):
            e = u0 if s == 0 else u1
            z = U0 + top if s == 0 else U1 - top
            if abs(z - e) > 0.3 and (z - e) * (1 if s == 0 else -1) > 0:
                beam(m, rafter, (e, y(e, V0 + half), v), (z, eave + k * top, v), 0.055, 0.14)
        if tie and i % 3 == (1 if n > 3 else 0) and top > 1.2:
            m.box(rafter, u0, tie, v - 0.05, u1, tie + 0.18, v + 0.05, "-x+x")
            m.box(rafter, c - 0.05, tie + 0.18, v - 0.05, c + 0.05, eave + k * top, v + 0.05, "-y+y")
    if v1 - v0 > 1:
        a, z = max(v0, V0 + half), min(v1, V1 - half)
        if z > a:
            m.box(rafter, c - 0.03, ridge - 0.22, a, c + 0.03, ridge, z, "+y")


def pavilion(I, b):
    d = b.doors[0]
    u0, v0, u1, v1 = b.area()
    eave, top = b.storeys[1], 6.56
    I.floor(0, h=top - d.y + 0.02)
    y = I.floors[0][0]
    side = -1 if d.u > b.W / 2 + 0.3 else 1
    way = u1 - 0.80                                         # the doors stand in line: one looks through the whole house
    # rooms: walls between two windows
    ws = sorted({round(w.v, 1) for w in b.windows if abs(w.facing - 270) < 20})
    gaps = [(p + q) / 2 for p, q in zip(ws, ws[1:])] or [v1 * 0.25, v1 * 0.45, v1 * 0.72]
    near = lambda x: min(gaps, key=lambda g: abs(g - x))
    cuts = [near(b.D * f) for f in (0.25, 0.44, 0.71)]
    look = dict(floor_mat="generic_deck_grey", wall_mat="generic_tongue", ceil_mat=None, skirting="trim_white", window_trim="trim_white")
    vs = [v0, *cuts, v1]
    names = ("check-in", "class room", "sail loft", "gear and repair")
    R = [I.room(n, 0, rect=(u0, a + (G / 2 if i else 0), u1, z - (G / 2 if i < 3 else 0)), lamps="always", **look) for i, (n, a, z) in enumerate(zip(names, vs, vs[1:]))]
    I.entry(R[0], d)
    ways_in(I, b)
    for p, q in zip(R, R[1:]):
        I.door(p, q, at=way, w=1.0, h=2.1, leaf="#5C6E66", style="panel", state="open", into=q)
    whole = (u0, v0, u1, v1)
    for r in R:
        hipped(I, b, r, 0, eave + 0.02, top, whole, "generic_roof_boards", "generic_rafter", tie=y + 2.72)
    check, cls, loft, gear = R
    L = u0
    # check-in: counter with tags behind it, life-jackets, paddles, benches
    a, z = check.rect[1], check.rect[3]
    c = I.put(check, "bar_counter", L + 1.75, z - 2.2, 90, tint="#B98A54", tint2="#6B5138")
    I.put(check, "bar_counter", L + 1.75, z - 0.42, 90, tint="#B98A54", tint2="#6B5138") if z - 2.2 + 1.8 + 0.9 < z else None
    I.wall_put(check, "generic_pigeonholes", "back", L + 0.95, tint="#C9A36C")
    I.put(check, "till", c["u"], c["v"] - 0.4, 270, y=1.08)
    I.put(check, "books_open", c["u"], c["v"] + 0.2, 80, y=1.08)
    I.put(check, "phone", c["u"] - 0.05, c["v"] + 0.65, 270, y=1.08)
    I.put(check, "stool_bar", L + 1.0, z - 2.1, 90)
    I.wall_put(check, "generic_dial", "back", L + 2.35, y=0.1)
    I.wall_put(check, "clock_wall", "back", L + 2.95, tint="#2B2B2B")
    I.wall_put(check, "blackboard_small", "back", L + 3.55, y=0.05) if way - 0.6 - (L + 3.55) > 1.3 else None
    D = dress(I, b, check, {"wood": "#B98A54", "accent": "#3E5E78"})
    lo, hi = D.side("left"), D.side("right")
    front = D.side("front")
    for k in range(2):
        D.wall("bench_wood", "any", lo + front, gap=0.02, front=0.5, tint="#A9814F")
    D.wall("generic_vests", "mid", D.side("right") + front, front=0.3, y=0.0)
    D.wall("umbrella_stand", "corner", front, front=0)
    D.wall("generic_rope", "any", front + D.side("back"), front=0)
    D.wall("extinguisher", "any", front=0)
    D.wall("shelf_wall", "any", D.side("back"), y=2.1, front=0, tint="wood")
    D.switches()
    D.finish()
    # class room: chairs before a board
    a, z = cls.rect[1], cls.rect[3]
    I.wall_put(cls, "generic_sail_board", "front", L + 2.0)
    I.wall_put(cls, "map_wall", "front", L + 3.75)
    for k in range(4):
        n = 5
        I.row(cls, "chair_folding", (L + 0.75, z - 0.75 - 0.95 * k), (L + 0.75 + 0.62 * (n - 1), z - 0.75 - 0.95 * k), n, 0, tint="#4F6A80")
    I.put(cls, "lectern", L + 0.75, a + 0.62, 180, tint="#A9814F")
    I.put(cls, "stool_wood", L + 2.9, a + 0.6, 0, tint="#A9814F")
    I.wall_put(cls, "generic_rope", "back", L + 1.3)
    I.wall_put(cls, "poster", "back", L + 2.6, tint="#5C86A0")
    I.wall_put(cls, "poster", "back", L + 3.4, tint="#D3A75B")
    I.ceil_put(cls, "generic_masts", (u0 + u1) / 2 - 0.2, (a + z) / 2 + 1.1, 0, drop=top - y + 0.02 - 2.72)
    # sail loft
    a, z = loft.rect[1], loft.rect[3]
    D = dress(I, b, loft, {"wood": "#B98A54"})
    for k, w in enumerate((D.side("left"), D.side("back"), D.side("front"))):
        D.wall("generic_sails", "corner" if k else "mid", w, front=0.6, over=False)
    m_ = D.middle(1.5, 0.76, (90, 0), 0.75)
    t = D.spot("table_folding", *m_) if m_ else None
    D.on(t, "generic_sewing", -0.35, 0, 180)
    D.on(t, "papers", 0.4, 0.05, 30)
    D.at(t, "stool_wood", -0.3, 0.72, 180, tint="wood")
    D.wall("shelf_stock", "any", front=0.6, over=False)
    D.wall("generic_rope", "any", D.side("front") + D.side("back"), front=0)
    D.wall("generic_rope", "any", D.side("front") + D.side("back"), front=0)
    D.wall("extinguisher", "any", front=0)
    D.switches()
    D.finish()
    for k in range(2):
        I.ceil_put(loft, "generic_masts", (u0 + u1) / 2 - 0.25, a + 2.0 + 3.0 * k, 0, drop=top - y + 0.02 - 2.72)
    # gear and repair
    a, z = gear.rect[1], gear.rect[3]
    I.put(gear, "generic_dinghy", (u0 + way) / 2 - 0.2, a + 4.4, 90, tint="#E4E7E4")
    D = dress(I, b, gear, {"wood": "#A9814F"})
    w = D.wall("workbench", "mid", D.side("back"), front=0.8, tint="wood")
    D.on(w, "radio", -0.6, -0.1)
    _sets.above(D, w, "tool_board", y=1.12)
    for k in range(4):
        D.wall("generic_board", "any", D.side("front") + D.side("left") + D.side("back"), y=(0.0, 0.85)[k % 2], front=0.0, tint=("#3F8F8C", "#D9A441", "#B5533C", "#5C86A0")[k])
    D.wall("generic_paddles", "any", front=0.4, over=False)
    D.wall("generic_vests", "any", front=0.3, over=False)
    D.wall("generic_paddles", "any", front=0.4, over=False)
    D.wall("generic_outboard", "corner", front=0.2)
    D.wall("generic_rope", "any", front=0)
    D.wall("mop_bucket", "corner", front=0)
    D.wall("extinguisher", "any", front=0)
    D.switches()
    D.finish()
    for r in R:
        a, z = r.rect[1], r.rect[3]
        n = max(2, round((z - a) / 3.2))
        for k in range(n):
            I.ceil_put(r, "pendant_dome", (u0 + u1) / 2, a + (z - a) * (k + 0.5) / n, drop=top - y + 0.02 - 3.35, tint="#6F7A74")
        if r in (check, loft):
            I.ceil_put(r, "ceiling_fan", (u0 + u1) / 2, (a + z) / 2, drop=top - y + 0.02 - 3.3)


# ---- 12 Arundel Street: a small house of designers ---------------------------------------------------------------------------

def sketches(D, n=2):
    """What designers leave on the walls and tables."""
    for _ in range(n):
        D.wall("flats_pinboard", "any", front=0, tint="board")
    D.wall("poster", "any", front=0, tint="accent")


def model_room(D):
    """A bench along the wall, a model on a table in the middle, card and wood on shelves."""
    m = D.middle(1.9, 0.95, margin=0.6)
    t = D.spot("workbench", *m, tint="wood") if m else None
    D.on(t, "flats_model", 0, 0)
    for x in (-0.5, 0.5):
        D.at(t, "stool_lab" if "stool_lab" in D.I.kit.parts else "stool_wood", x, 0.7, 180, tint="wood")
    w = D.wall("workbench", "mid", D.walls(blank=True), front=0.8, tint="wood")
    D.on(w, "printer_3d", -0.5, 0)
    D.on(w, "papers", 0.3, 0.1, 15)
    _sets.above(D, w, "tool_board", y=1.1)
    for part in ("shelf_stock", "flats_reams", "bin_waste", "box_carton", "stepladder"):
        D.wall(part, "any", front=0.3 if part == "shelf_stock" else 0)
    sketches(D, 1)
    D.lamp("pendant_dome", spacing=2.4)
    _sets.fittings(D, curtains="roller", pictures=0)
    D.finish()


def drawing_office(D, n=1):
    """Desks in fours, samples on shelves, a board full of sheets."""
    for _ in range(n):
        m = D.middle(3.0, 2.7, (0, 90), 0.15)
        D.spot("flats_desks_4", *m, tint="cloth") if m else _sets.study_corner(D)
    sketches(D, 1)
    _sets.shelves(D, 2)
    _sets.plant(D, 2)
    D.lamp("strip_hung", spacing=2.6)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def arundel(I, b):
    """Three small floors, the stair straight up along the party wall: people are received below, drawn for above."""
    P = Plan(I, b, "T7", "S9", "O", board="#B98A5C")
    P.floors((b.doors[0].y, 3.95), (4.5, 2.85), (7.65, 2.8))
    doors_first(I, b)
    S, d = _sets, b.doors[0]
    R = box(P.shape((b.W / 2, None, None, None)))[2]
    wall, u = R - 2.05, R - 0.94
    H = [P.room(0, "entrance hall", "hall", (None, None, None, None), S.hall, letters=False, always=True, cut=[(None, None, d.u - 0.75, None), (None, 2.0, wall, None)]),
         P.room(1, "landing", "hall", (wall, None, None, None), S.landing, kind="office"), P.room(2, "landing", "hall", (wall, None, None, None), S.landing, kind="office")]
    P.stairs(H[:2], (u, 1.9, R, b.D - 0.33 - 1.06), kind="straight"), P.stairs(H[1:], (u, 1.9, R, 6.3), kind="straight")
    L = d.u - 0.75 - G
    a = P.room(0, "reception", "best", (None, None, L, 4.7), S.reception)
    m = P.room(0, "model workshop", "room", (None, 4.7 + G, wall - G, None), model_room)
    w = P.room(0, "washroom", "bath", (L + G, 2.0 + G, wall - G, 4.7), S.washroom, 1)
    P.gap(H[0], a, w=1.0), P.door(H[0], m, glazed=0.6), P.door(H[0], w, at=4.0), P.door(a, m, at=1.3)
    for k in (1, 2):
        f = P.room(k, "drawing office", "best", (None, None, wall - G, 3.9), drawing_office)
        c = P.room(k, "tea kitchen" if k == 1 else "sample room", "kitchen" if k == 1 else "room", (None, 3.9 + G, 2.9, 5.6), S.kitchen if k == 1 else S.store, **(dict(table=False, small=True) if k == 1 else {}))
        q = P.room(k, "washroom" if k == 1 else "box room", "bath" if k == 1 else "room", (2.9 + G, 3.9 + G, wall - G, 5.6), S.washroom if k == 1 else S.closet, *((1,) if k == 1 else ()))
        g = P.room(k, "meeting room" if k == 1 else "studio", "best", (None, 5.6 + G, wall - G, None), S.seminar if k == 1 else drawing_office)
        P.door(H[k], f, at=2.6, glazed=0.6), P.door(H[k], q), P.door(H[k], g, at=7.6 if k == 2 else 6.2, glazed=0.6), P.gap(f, c, at=1.6, w=1.0)
    ways_in(I, b)
    P.dress()


# ---- the little house of three rooms over one another -----------------------------------------------------------------------------

def yard_kitchen(D):
    """Kitchen and table in one with the stair."""
    _sets.kitchen_wall(D)
    m = D.middle(1.12, 1.12, margin=0.5)
    t = D.spot("table_round", *m, tint="wood") if m else None
    _sets.seats(D, t, "chair_windsor", 3, tint="wood")
    D.on(t, "fruit_bowl")
    D.wall("coat_hooks", "any", front=0.2, tint="wood")
    D.wall("generic_shoe_rack", "any", front=0.3, tint="wood")
    D.wall("shelf_wall", "any", y=1.6, front=0, tint="wood")
    _sets.plant(D)
    D.lamp("pendant_cone", n=2)
    _sets.fittings(D, pictures=2)
    D.finish()


def yard_house(I, b):
    """A house as small as a tower: the kitchen below, the living room over it, the bedroom on top."""
    P = Plan(I, b, "T4", "S2", "H1", curtains="short", ceiling="pendant_cone")
    P.floors((b.doors[0].y, 3.95), (4.5, 2.85), (7.65, 2.8))
    S = _sets
    x = box(P.shape((None, None, None, None)))
    r, v = (x[2] - 1.78, x[3] - 3.92, x[2], x[3]), x[3] - 1.75
    a = P.room(0, "kitchen", "best", (None, None, None, None), yard_kitchen, cut=[(None, v - G, 2.0 + G, None)])
    w = P.room(0, "washroom", "bath", (None, v, 2.0, None), S.washroom, 1)
    q = P.room(1, "living room", "best", (None, None, None, None), S.living, fire="fireplace_cold", tv=False)
    h = P.room(2, "landing", "hall", (r[0] - 0.95, r[1] - 1.0, None, None), S.landing, kind="home")
    f = P.room(2, "bedroom", "bed", (None, None, None, None), S.bedroom, cut=[(r[0] - 0.95 - G, r[1] - 1.0 - G, None, None), (None, v - 0.3 - G, None, None)])
    t = P.room(2, "bathroom", "bath", (None, v - 0.3, r[0] - 0.95 - G, None), S.bath)
    P.stairs([a, q, h], r)
    P.door(a, w), P.door(h, f), P.door(h, t)
    ways_in(I, b)
    P.dress()


# ---- 53 Worthington Street: rooms for students on both sides of a corridor ------------------------------------------------------------

def singles(I, b):
    P = Plan(I, b, "T3", "D3", "D", odd=True)
    P.floors((b.doors[0].y, 3.9), (4.5, 2.8), (7.65, 2.8))
    doors_first(I, b)
    I.even_windows()
    S, d = _sets, b.doors[0]
    l, r = d.u - 0.80, d.u + 0.80
    x = box(P.shape((None, None, None, None)))
    s0, s1 = 7.0, 12.2                                      # the stair's bay on the right
    st = (x[2] - 2.05, s1 - 4.15, x[2], s1)
    H = [P.room(k, "corridor", "hall", (l, None, None, None), S.hall if k == 0 else corridor, always=True, cut=[(r, None, None, s0), (r, s1, None, None)], **(dict(seat=False, letters=True, board=True, coats=False) if k == 0 else {})) for k in range(3)]
    P.stairs(H, st)
    ws = sorted({round(w.v, 2) for w in b.windows if abs(w.facing - 270) < 20})
    cut = [None] + [(p + q) / 2 for p, q in zip(ws, ws[1:])] + [None]      # a wall between two windows
    sides = {"l": (None, l - G), "r": (r + G, None)}
    def cell(k, side, i, j, label, finish, what, *a, **kw):
        lo, hi = cut[i], cut[j]
        q = (sides[side][0], lo + G / 2 if lo else None, sides[side][1], hi - G / 2 if hi else None)
        room = P.room(k, label, finish, q, what, *a, like=f"{side}{i}", **kw)
        P.door(H[k], room, **({} if label != "common room" else dict(w=1.5, leaves=2, glazed=0.6)))
        return room
    cell(0, "l", 0, 2, "common room", "best", S.common, fire="fireplace_wood")
    cell(0, "r", 0, 2, "shared kitchen", "kitchen", S.shared_kitchen, 6)
    cell(0, "l", 2, 3, "laundry", "bath", S.laundry, 2)
    cell(0, "l", 3, 4, "washroom", "bath", S.washroom, 2)
    cell(0, "l", 4, 5, "bicycles and bins", "cellar", bins)
    for side, i in (("l", 5), ("l", 6), ("r", 5), ("r", 6)):
        cell(0, side, i, i + 1, "student room", "bed", S.dorm, 1)
    for k in (1, 2):
        for side, i in (("l", 0), ("l", 1), ("l", 2), ("l", 4), ("l", 5), ("l", 6), ("r", 0), ("r", 1), ("r", 5), ("r", 6)):
            if (k, side, i) in ((1, "l", 5), (1, "r", 1), (2, "l", 1), (2, "r", 6)):
                P.shut(H[k], "left" if side == "l" else "right", ((cut[i] or 0.4) + (cut[i + 1] or b.D - 0.4)) / 2)
            else:
                cell(k, side, i, i + 1, "student room", "bed", S.dorm, 1)
        cell(k, "l", 3, 4, "washroom", "bath", S.washroom, 3)
    ways_in(I, b)
    P.dress()


# ---- a narrow house of seven floors ------------------------------------------------------------------------------------------------

def tall_house(I, b):
    """Rooms for students over seven floors: stair and lift at the blank side, rooms along the windows, a big room at
    the front and at the back of every floor, and a common room under the roof where all four sides have windows."""
    P = Plan(I, b, "T5c", "D5", "D")
    ys = [b.doors[0].y] + b.storeys[1:-1]
    P.floors((ys[0], 3.95), *((y, 3.1) for y in ys[1:]))
    doors_first(I, b)
    I.even_windows()
    S, n = _sets, len(ys)
    x = box(P.shape((None, None, None, None)))
    l, r = 4.45, 5.95                                       # the corridor
    v0, v1 = 5.3, 10.3                                      # the stair's bay
    st = (x[0], v1 - 4.05, x[0] + 2.1, v1)
    ws = sorted({round(w.v, 2) for w in b.windows if abs(w.facing - 90) < 20})
    cut = [(p + q) / 2 for p, q in zip(ws, ws[1:])]         # walls between two windows
    front, back = cut[1], cut[5]
    H = []
    for k in range(n):
        last = k == n - 1
        q = (l, front + G, r, back - G)
        bay = [(None, None, l, v0 - G), (None, v1 + G / 2, l, None)]
        H.append(P.room(k, "hall" if k == 0 else "corridor", "hall", (None, front + G if k else None, r, back - G if k else None) if k else (None, 5.0, r, None), S.hall if k == 0 else corridor, always=True, cut=bay,
                        like=None if k == 0 else "corridor", **(dict(seat=False, letters=True, board=True, coats=False) if k == 0 else {})))
    P.stairs(H, st)
    lift = (l - G - 1.65, v1 + G + 0.06, l - G, v1 + G + 1.7)
    I.lift(lift, [(k, h) for k, h in enumerate(H)])
    v2 = lift[3] + G
    # ground: an entrance over the whole width, a common room at the back, a kitchen
    e = P.room(0, "entrance", "vestibule", (None, None, None, 5.0 - G), S.reception, always=True)
    P.gap(e, H[0], w=1.3)
    c = P.room(0, "common room", "best", (r + G, 5.0, None, cut[4]), S.common, piano=True, fire="fireplace_wood")
    kt = P.room(0, "shared kitchen", "kitchen", (r + G, cut[4] + G, None, None), S.shared_kitchen, 8)
    la = P.room(0, "laundry", "bath", (None, v2, l - G, 16.2), S.laundry, 3)
    bi = P.room(0, "bicycles and bins", "cellar", (None, 16.2 + G, l - G, None), bins)
    P.door(H[0], c, w=1.4, leaves=2, glazed=0.6, at=9.0), P.door(H[0], kt, glazed=0.6), P.door(H[0], la), P.door(H[0], bi)
    shut = {1: (3,), 2: (2, 4), 3: (4,), 4: (3,), 5: (2, 3)}
    for k in range(1, n):
        if k < n - 1:
            ends = [("large room", "bed", S.dorm, 4), ("shared kitchen", "kitchen", S.shared_kitchen, 10)]
            for i, q in enumerate(((None, None, None, front), (None, back, None, None))):
                name, fin, what, m = ends[(i + k) % 2]
                P.door(H[k], P.room(k, name, fin, q, what, m, like=f"end {i} {name}"), at=5.2, glazed=0.6 if fin == "kitchen" else 0.0)
            for i in (2, 3, 4, 5):
                lo, hi = cut[i - 1] + G / 2 + (G / 2 if i == 2 else 0), cut[i] - G / 2 - (G / 2 if i == 5 else 0)
                if i in shut[k]:
                    P.shut(H[k], "right", (lo + hi) / 2)
                else:
                    P.door(H[k], P.room(k, "single room", "bed", (r + G, lo, None, hi), S.dorm, 1, like=f"single {i}"))
            w = P.room(k, "washroom", "bath", (None, v2, l - G, back - G), S.washroom, 3, like="wash", always=True)
            P.door(H[k], w, at=v2 + 0.7)
        else:
            f = P.room(k, "common room", "best", (None, None, None, front), S.living, tv=False, piano="piano_upright")
            g = P.room(k, "reading room", "best", (None, back, None, None), S.library)
            w = P.room(k, "games room", "best", (None, v2, l - G, back - G), S.games)
            t = P.room(k, "study", "room", (r + G, front + G, None, cut[3] - G / 2), S.study)
            u = P.room(k, "tea kitchen", "kitchen", (r + G, cut[3] + G / 2, None, back - G), S.kitchen)
            P.door(H[k], f, at=5.2, glazed=0.6), P.door(H[k], g, at=5.2, glazed=0.6), P.door(H[k], w), P.door(H[k], t), P.door(H[k], u)
    ways_in(I, b)
    P.dress()


# ---- 19 to 25 Aberdeen Street: walk-ups with a door for each half ----------------------------------------------------------------------

def twin(I, b, finish, looks, shut):
    """Two halves behind twin doors, each with stairs of its own along the wall between them and one flat to a floor:
    the living room in front, the kitchen in the middle, bedrooms at the back. looks: whose things, floor by floor,
    left and right; shut: the (floor, half) that stay closed."""
    P = Plan(I, b, finish, "S1", "U")
    two = sorted((d for d in b.doors if abs((d.facing + 180) % 360 - 180) < 8), key=lambda d: d.w)[:2]
    two.sort(key=lambda d: d.u)
    P.floors((two[0].y, 3.95), (4.5, 2.8), (7.65, 2.8))
    for w in b.windows:
        if w.y0 < 3 and any(abs(w.u - d.u) < 0.7 and abs(w.v - d.v) < 0.45 for d in two):
            I.skip_window(w.i, "over the front doors")
    I.even_windows()
    S, half = _sets, G / 2
    c = (two[0].u + two[1].u) / 2                           # the wall between the halves, and its bend: the window over the
    bend, wide_, m = 0.62, 1.96, b.D * 0.47                 # doors belongs to the right half, the one at the back to the left
    big = m + 5.04
    rear = sorted({round(w.u, 1) for w in b.windows if abs(w.facing - 180) < 8 and w.y0 > 4.5})
    for side, d in enumerate(two):
        s = (-1, 1)[side]
        near, far = c + s * half, c + s * wide_
        span = lambda a, z: (min(a, z), max(a, z))
        out = lambda v0, v1: (None, v0, far - G, v1) if side == 0 else (far + G, v0, None, v1)      # a room at the outer side of the hall
        ha, st = span(near, far), span(near, near + s * 0.92)
        H = []
        for k in range(3):
            q, cut = (ha[0], None, ha[1], m), []
            if k and side == 0:
                cut = [(c - bend - half, None, None, 1.75)]
            elif k:
                q, cut = (c - bend + half, None, ha[1], m), [(None, 1.75 - G, c + half, None)]
            H.append(P.room(k, "stair hall", "hall", q, S.hall if k == 0 else S.landing, cut=cut, always=True, **(dict(seat=False, letters=True, coats=False) if k == 0 else dict(kind="home"))))
        I.entry(H[0], d)
        P.stairs(H[:2], (st[0], 2.55, st[1], 8.15), kind="straight"), P.stairs(H[1:], (st[0], 2.55, st[1], 6.9), kind="straight")
        wall = (rear[0] + rear[1]) / 2 if side == 0 else (rear[-2] + rear[-1]) / 2
        for k in range(3):
            if (k, side) in shut:
                P.shut(H[k], "back", c + s * 1.45)
                continue
            P.mood(f"{k}{side}", looks[k * 2 + side], k + side)
            li = P.room(k, "living room", "best", out(None, 5.4), S.living, fire=("fireplace_wood", "fireplace_cold", None)[(k + side) % 3], desk=k == 1)
            ki = P.room(k, "kitchen", "kitchen", out(5.4 + G, m + 1.35), S.kitchen)
            ba = P.room(k, "bathroom", "bath", out(m + 1.35 + G, big - 1.1 - 2 * G), S.bath)
            pa = P.room(k, "passage", "hall", (None, m + G, ha[1], big - G) if side == 0 else (ha[0], m + G, None, big - G), S.hall, seat=False, coats=True, always=True,
                        cut=[out(None, big - 1.1 - G)])
            bed = P.room(k, "bedroom", "bed", (None, big, wall - half, None) if side == 0 else (wall + half, big, None, None), S.bedroom)
            bend_ = c + bend
            oth = P.room(k, "small bedroom" if k else "garden room", "bed", (wall + half, big, bend_ - half, None) if side == 0 else (bend_ + half, big, wall - half, None), S.bedroom if k else S.study, **(dict(guest=True) if k else {}))
            P.door(H[k], pa), P.gap(ki, li, w=1.5), P.door(pa, ki), P.door(pa, ba), P.door(pa, oth), P.door(pa, bed)
            P.mood()
    ways_in(I, b)
    P.dress()


def aberdeen_25(I, b):
    twin(I, b, "T3", ("U1", "S2", "U5", "S8", "U4", "S9"), {(1, 1), (2, 0)})


def aberdeen_21(I, b):
    twin(I, b, "T2", ("S4", "U2", "S1", "S12", "S6", "U3"), {(0, 1), (2, 0)})


# ---- which function draws which building ----------------------------------------------------------------------------------

DRAW = {
    "relation/9685889": beacon, "way/29786804": pavilion, "way/29584368": arundel, "way/212272574": yard_house, "way/29793580": singles,
    "way/29949141": tall_house, "way/29588011": aberdeen_25, "way/29792470": aberdeen_21,
}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
