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
from ._facade import Window
from ._materials import M
from .kit import _draw as kit

parts = _generic_kit.parts

MATERIALS = {
    "generic_rubber": M("#74797C", "carpet"),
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
    m_ = D.middle(2.6, 1.7, (0, 90), 0.7)
    t = D.spot("table_canteen", *m_, tint="wood") if m_ else None      # where one waits for the wind
    _sets.seats(D, t, "chair_folding", 4, tint="#4F6A80")
    D.on(t, "books_open", 0.35, 0), D.on(t, "mug", -0.4, 0.1)
    for part in ("generic_vests", "lockers_box", "stand_brochures", "plant_floor", "noticeboard"):
        D.wall(part, "any", lo + hi + front, front=0.4, tint="wood" if part != "generic_vests" else None, over=False)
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
    m_ = D.middle(2.0, 1.0, (90, 0), 0.7)
    t = D.spot("workbench", *m_, tint="wood") if m_ else None
    D.on(t, "bag_duffel", 0.3, 0, 20), D.on(t, "generic_sewing", -0.5, 0, 0)
    for part in ("generic_sails", "generic_paddles", "bench_wood", "box_carton", "bag_duffel", "shelf_wall", "stepladder"):
        D.wall(part, "any", front=0.4, tint="wood" if part in ("bench_wood", "shelf_wall") else None, y=1.5 if part == "shelf_wall" else 0, over=False)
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
        D.at(t, "stool_lab", x, 0.7, 180, tint="wood")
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
        if m:
            D.spot("flats_desks_4", *m, tint="cloth")
            continue
        _sets.study_corner(D)
        for i in range(2):                                  # too small for four: a desk each along the walls
            d = D.wall(("desk_office", "desk_standing")[i], "any", front=0.95, tint="wood")
            D.at(d, "chair_task", 0, 0.75, 180, tint="cloth")
            D.on(d, ("computer_set", "lamp_desk")[i], 0, 0), D.on(d, "papers", 0.45, 0.1, 12)
        c = D.wall("cabinet_lateral", "any", front=0.6, tint="metal")
        D.on(c, "flats_model", 0, 0)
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
    k = _sets.kitchen_wall(D)
    D.beside(k, "fridge_white", 1, front=0.7) or D.beside(k, "fridge_white", -1, front=0.7) or D.wall("fridge_white", "corner", D.walls(blank=True), front=0.7)
    m = D.middle(1.12, 1.12, margin=0.5)
    D.spot("rug_round", *m, tint="rug") if m else None
    t = D.spot("table_round", *m, tint="wood") if m else None
    _sets.seats(D, t, "chair_windsor", 3, tint="wood")
    D.on(t, "fruit_bowl")
    D.wall("coat_hooks", "any", front=0.2, tint="wood")
    D.wall("generic_shoe_rack", "any", front=0.3, tint="wood")
    D.wall("shelf_wall", "any", y=1.6, front=0, tint="wood")
    for part in ("cabinet_glass", "chest_drawers", "armchair_wing", "laundry_basket", "umbrella_stand", "bin_swing"):
        D.wall(part, "any", front=0.5, tint="wood" if part != "armchair_wing" else "cloth")
    _sets.plant(D, 2)
    D.lamp("pendant_cone", n=2)
    _sets.fittings(D, pictures=4)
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
                        cut=[(None, None, far, big - 1.1 - G) if side == 0 else (far, None, None, big - 1.1 - G)])
            pa.flat = True                                  # the flat's own, though it is called a passage (_residences.py)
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


# ---- 141 Carlton Street: a big old house, a residence of the university ---------------------------------------------------------------------------------------

def cottage(I, b):
    """A hall with the stair on its left, a long common room in the low wing, dining room and library along the right
    side, the kitchen at the back: all of them shared. The rooms upstairs are students' own and shut (_residences.py)."""
    P = Plan(I, b, "T6", "S6", "H1", curtains="tied")
    P.floors((b.doors[0].y, 3.15), (3.85, 2.85), (7.3, 2.5))
    doors_first(I, b)
    S, d = _sets, b.doors[0]
    w = min(p[0] for p in b.outline if p[1] < 0.5) + 0.33   # the main part begins here, the wing lies to its left
    r = d.u + 1.65                                          # the hall's right wall
    st = (w + 0.02, 3.5, w + 2.12, 7.15)
    H = [P.room(0, "hall", "hall", (w, None, r, 8.6), S.hall, always=True), P.room(1, "landing", "hall", (w, None, r, 10.1), S.hall, coats=False), P.room(2, "attic landing", "hall", (w, None, r, 8.6), S.landing, kind="home")]
    P.stairs(H, st)
    li = P.room(0, "common room", "best", (None, None, w - G, None), S.living, fire="fireplace_wood", piano="piano_grand", cut=[(w - 0.4, 13.0, None, None)])
    di = P.room(0, "dining hall", "best", (r + G, None, None, 5.9), S.dining, size="table_dining_large", fire="fireplace_wood")
    lb = P.room(0, "library", "best", (12.0 + G, 5.9 + G, None, 9.6), S.study)
    wc = P.room(0, "washroom", "bath", (r + G, 5.9 + G, 12.0, 7.7), S.washroom, 1, always=True)
    pa = P.room(0, "pantry", "kitchen", (r + G, 7.7 + G, 12.0, 9.6), S.closet, always=True)
    ki = P.room(0, "shared kitchen", "kitchen", (r + G, 9.6 + G, None, None), S.kitchen)
    ga = P.room(0, "lounge", "room", (w, 8.6 + G, r, None), S.living, tv=False)
    P.door(H[0], li, at=7.9), P.gap(H[0], di, at=2.3, w=1.4), P.door(H[0], wc), P.door(H[0], ga, at=r - 0.9, glazed=0.6), P.door(ga, ki), P.gap(di, lb, w=1.3), P.door(pa, ki), P.door(li, ga, at=11.0, w=1.3, leaves=2, glazed=0.6)
    a1 = P.room(1, "bedroom", "bed", (None, None, w - G, 8.4), S.bedroom, fire="fireplace_cold")
    a2 = P.room(1, "child's room", "bed", (None, 8.4 + G, w - G, None), S.child, cut=[(w - 0.4, 13.0, None, None)])
    a3 = P.room(1, "large bedroom", "best", (r + G, None, None, 5.2), S.bedroom, fire="fireplace_wood")
    a4 = P.room(1, "sewing room", "room", (r + G, 5.2 + G, None, 8.8), S.study)
    a5 = P.room(1, "guest room", "bed", (r + G, 8.8 + G, None, None), S.bedroom, guest=True)
    ba = P.room(1, "bathroom", "bath", (w, 10.1 + G, r, None), S.bath, "claw")
    for q, at in ((a1, 7.75), (a2, 9.3), (a3, 1.8), (a4, 7.6), (a5, 9.5), (ba, r - 1.0)):
        P.door(H[1], q, at=at)
    st_ = P.room(2, "studio", "best", (r + G, None, None, 7.0), attic_studio)
    pl = P.room(2, "playroom", "best", (r + G, 7.0 + G, None, None), S.games)
    bo = P.room(2, "box room", "bed", (w, 8.6 + G, r, None), S.store)
    P.door(H[2], st_, at=1.9), P.door(H[2], pl, at=7.9), P.door(H[2], bo, at=r - 1.0)
    ways_in(I, b)
    P.dress()


def attic_studio(D):
    """Easels, a long table with paints, an old sofa."""
    for _ in range(3):
        m = D.middle(0.9, 0.9, (0, 90, 45), 0.5, near=(D.rng.uniform(*D.r.rect[0::2]), D.rng.uniform(*D.r.rect[1::2])))
        D.spot("easel", *m[:2], D.rng.uniform(0, 360)) if m else None
    t = D.wall("workbench", "mid", front=0.8, tint="wood")
    for x, p in ((-0.6, "flowers"), (-0.2, "mug"), (0.2, "books_open"), (0.6, "fruit_bowl")):
        D.on(t, p, x, 0.0)
    D.at(t, "stool_wood", 0.1, 0.7, 180, tint="wood")
    D.wall("sofa_2", "any", front=0.7, tint="cloth2")
    D.wall("shelf_stock", "any", front=0.5)
    D.wall("trunk", "any", front=0.3)
    D.wall("chest_drawers", "any", front=0.4, tint="wood")
    _sets.plant(D, 2)
    D.pictures(4)
    D.lamp("pendant_cone", n=3)
    _sets.fittings(D, curtains="roller", pictures=0)
    D.finish()


# ---- 150 Mountfort Street: a practice for physiotherapy ------------------------------------------------------------------------------------

def exercise_room(D):
    r = D.r
    for part, n in (("flats_bars", 3), ("rack_dumbbells", 1), ("mats_rolled", 1), ("rack_kettlebells", 1), ("mirror_full", 2)):
        for _ in range(n):
            D.wall(part, "any" if n > 1 else "mid", D.walls(blank=True), front=0.6 if part != "mirror_full" else 0.3, tint="wood")
    m = D.middle(2.3, 1.9, (0, 90), 0.4)
    D.spot("flats_mats", *m, tint="accent") if m else None
    for part in ("treadmill", "bike_spin", "bike_recumbent", "rower", "elliptical"):
        if part in kit.names():
            b = D.box(part)
            m = D.middle(b[1] - b[0], b[5] - b[4], (0, 90), 0.4, near=(r.rect[0] + 1.6, D.rng.uniform(*r.rect[1::2])))
            D.spot(part, *m) if m else None
    m = D.middle(0.8, 2.0, (0, 90), 0.5)
    D.spot("bench_flat", *m) if m else None
    D.wall("balls_cart", "corner", front=0.2)
    D.wall("water_cooler", "any", front=0.3)
    D.wall("bench_pad", "any", front=0.4, tint="cloth")
    D.wall("clock_wall", "any", front=0)
    _sets.plant(D, 2)
    D.lamp("strip_hung", spacing=2.6)
    _sets.fittings(D, curtains="none", pictures=1)
    D.finish()


def treatment(D):
    m = D.middle(0.75, 2.0, (90, 0), 0.6)
    t = D.spot("table_exam", *m) if m else None
    D.on(t, "pillow", 0, -0.7, 0, 0.8, "cover") if t else None
    D.wall("unit_base", "corner", front=0.6, tint="unit", tint2="top")
    D.wall("basin_wall", "any", front=0.5)
    D.wall("chair_sled", "any", front=0.4, tint="cloth")
    D.wall("stool_lab", "any", front=0.2, tint="cloth")
    D.wall("skeleton_model", "corner", front=0.1) if D.r.area > 12 else None
    D.wall("coat_hooks", "any", front=0.2, tint="wood")
    D.wall("poster", "any", front=0, tint="accent")
    D.wall("mats_rolled", "any", front=0.3)
    D.wall("bin_waste", "corner", front=0)
    D.lamp("troffer", spacing=2.4)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def practice(I, b):
    """One floor in an L behind long glass: people wait in the middle, three rooms to be treated in, a room full of
    apparatus that looks over the garden."""
    P = Plan(I, b, "T7", "O2", "O", wood="#C9A878", cloth="#3E7476", accent="#D08B4A")
    P.floors((b.doors[0].y, 3.25))
    tame(I, b, bays=1.5)
    doors_first(I, b)
    S, d = _sets, b.doors[0]
    a, z, m = d.u - 4.3, d.u + 2.0, 4.6
    deep = max(p[1] for p in b.outline if p[0] > d.u)       # the right part of the L ends here
    side = min(p[0] for p in b.outline if p[1] > deep + 1 and p[0] > 4)
    w = P.room(0, "waiting room", "best", (a, None, z, m), S.reception, always=True)
    e = P.room(0, "exercise room", "best", (None, m + G, side - 0.33, None), exercise_room, opts=dict(floor_mat="maple_strip"))
    o = P.room(0, "office", "room", (None, None, a - G, m), S.office, 2, cut=[(None, 2.6 - G, 2.2 + G, None)])
    c = P.room(0, "washroom", "bath", (None, 2.6, 2.2, m), S.washroom, 1)
    t1 = P.room(0, "treatment room", "room", (z + G, None, None, 3.1), treatment)
    t2 = P.room(0, "treatment room", "room", (z + G, 3.1 + G, None, None), treatment)
    t3 = P.room(0, "treatment room", "room", (side - 0.33 + G, m + G, z, None), treatment)
    P.door(w, o, at=1.6), P.door(o, c), P.door(w, t1, at=2.0), P.door(w, t2, w=0.8), P.door(w, t3), P.door(w, e, w=1.5, leaves=2, glazed=0.9, at=(a + side) / 2)
    ways_in(I, b)
    P.dress()


# ---- the shops round the corner of Beacon Street ----------------------------------------------------------------------------------------------

def bakery_cafe(D):
    """A long counter with cakes at the inner side, an oven behind it, tables along the curved glass."""
    S, r = _sets, D.r
    inner = max((e for e in range(len(r.ring)) if not any(q[0] == e for q in D.windows)), key=lambda e: r.edge(e)[2])
    c = S._counter(D, ("counter_pastry", "counter_pastry", "counter_plain", "counter_plain", "counter_pastry"), "mid", 1.5, [inner], tint="wood")
    if len(c) > 3:
        D.on(c[2], "till", 0, 0, 180, top=1.0), D.on(c[3], "espresso_machine", 0, 0, 180, top=1.0)
    for part in ("oven_pizza", "back_bar", "shelf_shop", "fridge_drinks", "sink_commercial"):
        D.wall(part, "any", [inner], front=0.5, tint="wood")
    D.wall("menu_board", "mid", [inner], front=0)
    n = 0
    for w in sorted(D.windows, key=lambda w: w[0]):         # a table at every pane
        a, b, L, d, nn = r.edge(w[0])
        t = (w[1] + w[2]) / 2
        q = D.spot("table_cafe", a[0] + d[0] * t + nn[0] * 1.0, a[1] + d[1] * t + nn[1] * 1.0, 0, tint="top")
        if q:
            S.seats(D, q, "chair_bentwood", 3, tint="cloth", tint2="wood")
            D.on(q, ("mug", "flowers", "tray_meal", "laptop")[n % 4], 0.05, 0.03, 40 * n)
            n += 1
    S._tables(D, 9, "table_cafe_square", "chair_windsor", 2)
    D.wall("sofa_2", "any", front=0.6, tint="cloth")
    S.plant(D, 5)
    D.pictures(4)
    for p in ("exit_wall", "extinguisher", "coat_hooks", "bin_swing"):
        D.wall(p, "any", front=0, y=0.1 if p == "exit_wall" else 0)
    D.lamp("pendant_cone", spacing=2.6)
    D.switches()
    D.finish()


def corner_shops(I, b):
    """Five shops behind the curved glass, each with its own back door: a laundry, a barber, second-hand clothes,
    a bakery with a cafe, second-hand books."""
    S, R = _sets, b.outline
    P = Plan(I, b, "T4", "U2", "S", inset=0.35)
    P.floors((0.05, 3.35))
    doors_first(I, b)
    half = G / 2
    p1, p2 = R[1], R[2]                                      # where the glass of one shop ends and that of the next begins
    p3, p4 = R[8], R[21]
    inn = next(p for p in R if abs(p[0] - 15.25) < 0.6 and p[1] > 20)      # the inner corner that the third wall runs to
    f = math.hypot(p3[0] - inn[0], p3[1] - inn[1])
    q = ((p3[0] - inn[0]) / f, (p3[1] - inn[1]) / f)
    A, B = (inn[0] - q[0] * 6, inn[1] - q[1] * 6), (p3[0] + q[0] * 9, p3[1] + q[1] * 9)
    n = (-q[1] * half, q[0] * half)                         # to the side of the big shop
    big = [(A[0] + n[0], A[1] + n[1]), (B[0] + n[0], B[1] + n[1]), (60, 0), (60, p4[1] - half), (19.6 - half, p4[1] - half), (19.6 - half, 60), (-20, 60)]
    third = [(p2[0] + half, -20), (60, -20), (B[0] - n[0], B[1] - n[1]), (A[0] - n[0], A[1] - n[1]), (p2[0] + half, 40)]
    def shop(label, shape, look, what, *a, front=None, over=(), cut=(), **o):
        P.mood(label, look)
        r = P.room(0, label, "shop", shape, what, *a, always=True, cut=cut, opts=o)
        P.mood()
        return r
    def back(label, rect, what, *a, poly=None, **k):
        return P.room(0, label, "bath" if label == "washroom" else "cellar", rect, what, *a, poly=poly, always=True, **k)
    one = shop("laundry", (None, None, p1[0] - half, 11.5), "U4", stocked, "wash", floor_mat="checker_bw", wall_mat="#D7E3E4/plaster")
    e = back("back passage", (None, 11.5 + G, 3.0, None), bins)
    w = back("washroom", (3.0 + G, 11.5 + G, p1[0] - half, 13.6), S.washroom, 1)
    s = back("boiler room", (3.0 + G, 13.6 + G, p1[0] - half, None), works)
    P.door(one, e), P.door(e, w), P.door(e, s)
    two = shop("barber", (p1[0] + half, None, p2[0] - half, 11.8), "S10", stocked, "barber", floor_mat="tile_white", dado=("tile_subway", 1.3))
    x = min((d for d in b.doors if 160 < d.facing < 215 and p1[0] < d.u < p2[0]), key=lambda d: d.u).u
    e = back("back passage", (x - 0.95, 11.8 + G, x + 0.95, None), bins)
    w = back("washroom", (p1[0] + half, 11.8 + G, x - 0.95 - G, None), S.washroom, 1)
    s = back("store", (x + 0.95 + G, 11.8 + G, p2[0] - half, None), S.store)
    P.door(two, e), P.door(e, w), P.door(e, s)
    three = shop("second-hand clothes", third, "U3", stocked, "clothes", cut=[(None, 14.4, None, None)], floor_mat="row_boards_warm")
    s = back("store", None, S.store, poly=third, cut=[(None, None, None, 14.4 + G)])
    P.door(three, s)
    four = shop("bakery and cafe", big, "S2", bakery_cafe, cut=[(None, None, 19.6, None), (None, 24.0, 19.6 + 0.01, None)], floor_mat="row_boards_arts", walls={"left": "flats_brick"})
    k = back("bakehouse", None, bakehouse, poly=big, cut=[(19.6 - half + 0.0, None, None, None), (None, 26.8, None, None)])
    e = back("back passage", None, bins, poly=big, cut=[(19.6 - half, None, None, None), (None, None, None, 26.8 + G), (None, 31.2, None, None)])
    s = back("cold store", None, S.store, poly=big, cut=[(19.6 - half, None, None, None), (None, None, None, 31.2 + G)])
    P.gap(four, k, at=21.5, w=1.2), P.door(k, e), P.door(e, s)
    five = shop("second-hand books", (22.4 + G, p4[1] + half, None, None), "S11", stocked, "books", floor_mat="row_parquet")
    e = back("back passage", (19.6 + half, 30.4, 22.4, None), bins)
    w = back("washroom", (19.6 + half, 28.0, 22.4, 30.4 - G), S.washroom, 1)
    s = back("store", (19.6 + half, p4[1] + half, 22.4, 28.0 - G), S.store)
    P.door(five, e), P.door(e, w), P.door(five, s)
    ways_in(I, b)
    P.dress()


def stocked(D, kind):
    """A shop as in _sets, and what fills it: a second row of things to choose from, a place to wait, plants, pictures."""
    S = _sets
    S.SHOPS[kind](D)
    walls = lambda: D.walls(blank=True)
    if kind == "wash":
        for _ in range(4):
            D.wall("washer", "any", walls(), front=0.7, blank=True)
        m = D.middle(1.8, 0.9, margin=0.7)
        t = D.spot("table_laundry", *m, tint="unit") if m else None
        D.on(t, "laundry_basket", 0.35, 0)
        for part in ("bench_wood", "noticeboard_large", "vending_snacks", "sink_commercial", "shelf_stock", "magazine_rack", "ironing_board", "bench_wood"):
            D.wall(part, "any", front=0.4, tint="wood")
    elif kind == "barber":
        for _ in range(3):
            p = D.wall("vanity", "any", walls(), front=1.5, tint="wood")
            D.at(p, "chair_executive", 0, 1.05, 180, tint="accent") if p else None
        m = D.middle(2.6, 1.8, margin=0.6, near=(D.r.rect[0] + 1.8, D.r.rect[1] + 3.0))
        if m:
            D.spot("rug_plain", *m, tint="rug")
            t = D.spot("table_coffee", *m, tint="wood")
            D.on(t, "books_pile", 0.2, 0), D.on(t, "flowers", -0.25, 0)
        for part in ("sofa_2", "shelf_shop", "shelf_wall", "towel_rail", "coat_stand", "armchair_club", "armchair_club", "shelf_shop", "radio"):
            D.wall(part, "any", front=0.5, tint="cloth" if part.startswith(("sofa", "arm")) else "wood")
    elif kind == "clothes":
        for _ in range(5):
            D.wall("rack_clothes", "any", walls(), front=0.6)
        for _ in range(3):
            m = D.middle(1.5, 0.95, margin=0.65)
            t = D.spot("table_display", *m, tint="wood") if m else None
            D.on(t, "shoes", 0.3, 0), D.on(t, "books_pile", -0.35, 0.1)
        for part in ("mirror_full", "wardrobe", "trunk", "shelf_shop", "dresser_mirror", "armchair_wing", "suitcase", "shelf_wall"):
            D.wall(part, "any", front=0.5, tint="wood")
    elif kind == "books":
        for _ in range(4):
            m = D.middle(1.9, 0.6, margin=0.7)
            D.spot("stack_double", *m, tint="wood", tint2="metal") if m else None
        for _ in range(2):
            m = D.middle(1.5, 0.95, margin=0.6)
            t = D.spot("table_display", *m, tint="wood") if m else None
            D.on(t, "books_pile", 0.3, 0), D.on(t, "books_open", -0.3, 0)
        for part in ("bookcase_wide", "bookcase_wide", "armchair_wing", "lamp_floor", "globe", "bookcase_low", "bookcase_low"):
            D.wall(part, "any", front=0.6, tint="wood")
    S.plant(D, 3)
    D.pictures(5)
    D.wall("clock_wall", "any", front=0, tint="wood")
    D.wall("exit_wall", "any", front=0, y=0.1)
    D.wall("extinguisher", "any", front=0)
    D.lamp(D.look.get("shop_lamp", "track_spots"), spacing=2.6)
    D.switches()
    D.finish()


def club_library(D):
    """The reading room of the boathouse: more shelves than one long table needs, club chairs round a low table."""
    for _ in range(5):
        D.wall("bookcase_wide", "any", D.walls(blank=True), front=0.7, tint="wood", step=0.2)
    m = D.middle(3.0, 2.2, margin=0.5, near=(D.r.rect[2] - 2.4, D.r.rect[1] + 2.4))
    if m:
        D.spot("rug_border", *m, tint="rug")
        t = D.spot("table_coffee", *m, tint="wood")
        D.on(t, "books_open", 0.2, 0)
        for x, z, a in ((-1.25, 0, 90), (1.25, 0, 270)):
            D.at(t, "armchair_club", x, z, a, tint="cloth") if t else None
    for part in ("credenza", "generic_trophy_case", "lamp_floor"):
        D.wall(part, "any", front=0.5, tint="wood")
    D.pictures(6)
    _sets.library(D)


def bakehouse(D):
    for part in ("oven_pizza", "range_restaurant", "sink_commercial", "fridge_reach", "rack_dishes", "shelf_stock"):
        D.wall(part, "any", front=0.6)
    for _ in range(2):
        m = D.middle(1.8, 0.8, (0, 90), 0.6)
        t = D.spot("table_prep", *m) if m else None
        D.on(t, "trays", 0.3, 0.0, top=0.9)
    D.wall("broom_set", "any", front=0)
    D.wall("extinguisher", "any", front=0)
    D.lamp("strip_light_long", spacing=2.4)
    D.switches()
    D.finish()


# ---- an old house with a chapel room ------------------------------------------------------------------------------------------------

def chapel_room(D):
    """Chairs in rows before a plain altar at the back wall between two windows, round figures over it, a small organ."""
    r = D.r
    a = max((e for e in range(len(r.ring)) if r.edge(e)[4][1] < -0.7), key=lambda e: r.edge(e)[2])      # the back wall
    p, _, L, d, n = r.edge(a)
    free = sorted((w[1], w[2]) for w in D.windows if w[0] == a)
    gaps = [(q[0] + o[1]) / 2 for o, q in zip(free, free[1:])]
    t = min(gaps or [L / 2], key=lambda t: abs(t - L / 2))
    D.wall("generic_altar", t, a, front=1.0, over=True)
    for k, x in enumerate((-0.62, 0.0, 0.62)):
        D.wall(f"generic_roundel_{k + 1}", t + x, a, front=0, y=2.35 + (0.3 if k == 1 else 0), over=False)
    c = (p[0] + d[0] * t, p[1] + d[1] * t)
    for s in (-1, 1):
        D.spot("candlestick_floor", c[0] + s * 1.35, c[1] - 0.6, 0)
        D.spot("flowers_large", c[0] + s * 1.9, c[1] - 0.5, 0)
    D.spot("lectern", c[0] + 2.3, c[1] - 1.7, 0, tint="wood")
    D.spot("rug_runner", c[0], c[1] - 4.3, 90)
    top, first = r.rect[3] - 2.6, r.rect[1] + 1.5
    v = top
    while v > first:
        for s in (-1, 1):
            for i in range(5):
                u = c[0] + s * (0.95 + i * 0.58)
                if r.rect[0] + 0.7 < u < r.rect[2] - 0.7:
                    D.spot("chair_ladder", u, v, 180, tint="wood", tint2="cloth")
        v -= 0.98
    D.wall("piano_upright", "corner", front=0.8, tint="wood")
    D.wall("board_hymns", "any", front=0, tint="wood")
    D.wall("candles_votive", "corner", front=0.6)
    D.wall("bookcase_low", "any", front=0.5, tint="wood")
    D.lamp("generic_paper_lamp", spacing=2.9)
    _sets.fittings(D, curtains="none", pictures=0)
    D.finish()


def chapel_house(I, b):
    """Three floors round a small light well: a hall and the stair before it, the chapel room behind it, rooms for
    reading, eating and talking along the sides."""
    P = Plan(I, b, "T1", "S7", "H1", ceiling="pendant_school")
    P.floors((b.doors[0].y, 3.95), (4.5, 2.8), (7.65, 2.8))
    doors_first(I, b)
    S, W = _sets, 0.66                                      # the walls of the well are thick, its panes stand well inside them
    well = [w for w in b.windows if 2 < w.u < b.W - 2 and 2 < w.v < b.D - 2]
    l, r = min(w.u for w in well) - W, max(w.u for w in well) + W
    f, z = min(w.v for w in well) - W, max(w.v for w in well) + W
    c0, c1 = 4.9, 11.4
    H = []
    e = P.room(0, "entrance hall", "hall", (5.9, None, c1, 6.1), S.reception, always=True)
    for k in range(3):
        H.append(P.room(k, "stair hall" if k == 0 else "landing", "hall", (c0, 6.1 + G, c1, None), corridor if k else S.hall, always=True, board=True,
                        cut=[(l, f, None, None), (6.38, z - G, None, None)] + ([(None, 24.6, None, None)] if k else []), **(dict(seat=True) if k == 0 else dict(plants=2))))
    P.stairs(H, (c1 - 2.2, 7.4, c1 - 0.02, 11.5))
    P.gap(e, H[0], w=2.0)
    a = P.room(0, "reading room", "best", (None, None, 5.9 - G, 6.1), S.library)
    o = P.room(0, "office", "room", (None, 6.1 + G, c0 - G, 11.8), S.office, 2)
    q = P.room(0, "quiet room", "best", (None, 11.8 + G, c0 - G, z), quiet_room)
    w = P.room(0, "washroom", "bath", (None, z + G, c0 - G, 20.75), S.washroom, 3)
    v = P.room(0, "side room", "room", (None, 20.75 + G, c0 - G, None), S.store)
    d = P.room(0, "dining room", "best", (c1 + G, None, None, 11.75), S.dining, "table_dining_large", "fireplace_marble")
    ki = P.room(0, "kitchen", "kitchen", (r, 11.75 + G, None, z), S.kitchen)
    ch = P.room(0, "chapel room", "best", (6.38 + G, z + G, None, None), chapel_room)
    P.door(e, a, w=1.3, leaves=2, glazed=0.6), P.door(e, d, w=1.3, leaves=2, glazed=0.6, at=3.0), P.door(d, ki)
    P.door(H[0], ch, w=1.4, leaves=2, at=20.8)
    for x in (o, q, w, v):
        P.door(H[0], x)
    for k in (1, 2):
        big = P.room(k, "meeting room" if k == 1 else "music room", "best", (6.38 + G, z + G, None, None), S.seminar if k == 1 else S.music, **(dict(fire="fireplace_cold") if k == 1 else {}))
        mi = P.room(k, "sitting room" if k == 1 else "study", "best", (5.9, None, c1, 6.1), S.living if k == 1 else S.study, **(dict(tv=False, fire="fireplace_wood") if k == 1 else {}))
        P.door(H[k], big, w=1.3, leaves=2, at=21.0), P.door(H[k], mi, at=7.0)
        fr = P.room(k, "guest room", "bed", (None, None, 5.9 - G, 6.1), S.bedroom, guest=True, fire="fireplace_cold")
        P.door(mi, fr)
        ri = P.room(k, "library" if k == 1 else "sewing room", "best", (c1 + G, None, None, 8.75), S.library if k == 1 else S.study)
        P.door(mi, ri, at=4.5)
        s1 = P.room(k, "study", "room", (c1 + G, 8.75 + G, None, 12.4), S.study)
        P.door(ri, s1)
        w = P.room(k, "bathroom", "bath", (None, z + G, c0 - G, 20.75), S.bath, "claw" if k == 2 else None)
        P.door(H[k], w)
        g = P.room(k, "guest room", "bed", (None, 6.1 + G, c0 - G, 11.8), S.bedroom, guest=k == 1)
        P.door(H[k], g)
        for x in (14.8, 23.0):
            P.shut(H[k], "left", x)
    ways_in(I, b)
    P.dress()


def quiet_room(D):
    """Cushions on the floor, a low table, a plant."""
    for x in range(5):
        m = D.middle(0.8, 0.8, margin=0.25, near=(D.rng.uniform(*D.r.rect[0::2]), D.rng.uniform(*D.r.rect[1::2])))
        D.spot("ottoman", *m, tint="cloth2" if x % 2 else "cloth") if m else None
    D.wall("bench_pad", "any", front=0.4, tint="cloth")
    t = D.wall("table_console", "mid", D.walls(blank=True), front=0.6, tint="wood")
    for x, p in ((-0.35, "candle_jar"), (0.0, "flowers"), (0.35, "candle_jar")):
        D.on(t, p, x, 0)
    D.wall("mats_rolled", "corner", front=0.2)
    D.wall("coat_hooks", "any", front=0.2, tint="wood")
    _sets.plant(D, 2)
    D.pictures(2)
    D.lamp("pendant_globe", n=2)
    _sets.fittings(D, curtains="sheer", pictures=0)
    D.finish()


# ---- the children's house ----------------------------------------------------------------------------------------------------------------

def play(D, what="blocks", small=2):
    """A group's room: low shelves and hooks round the walls, small tables, a rug with things to play with."""
    S, rng = _sets, D.rng
    D.wall("generic_shoe_rack", "any", front=0.4, tint="wood")
    D.wall("coat_hooks", "any", y=-0.5, front=0.3, tint="wood")
    for n in ("generic_shelf_low", "generic_books_low", "generic_shelf_low", "cubbies", "generic_shelf_low"):
        D.wall(n, "any", front=0.5, tint="wood")
    first = {"kitchen": ("generic_play_kitchen", "generic_play_kitchen"), "sand": ("generic_sand_table", "easel"), "blocks": ("generic_books_low", "generic_beanbag"), "music": ("piano_upright", "guitar")}[what]
    for n in first:
        D.wall(n, "any", front=0.6, tint="cloth2")
    big = D.r.area > 30
    m = D.middle(2.3, 1.7, (0, 90), 0.2, near=(D.r.rect[0] + 2.0, D.r.rect[3] - 2.0))
    if m:
        g = D.spot("rug_plain" if what != "music" else "rug_round", *m, tint="cloth2")
        for i in range(5 if big else 3):
            D.at(g, rng.choice(("generic_blocks", "generic_blocks_wood")), rng.uniform(-0.8, 0.8), rng.uniform(-0.55, 0.55), rng.uniform(0, 360))
        D.at(g, "generic_beanbag", 1.35, 0.3, 90, tint="accent")
    for i in range(small):
        m = D.middle(1.5, 1.5, (0, 90), 0.45)
        t = D.spot("generic_table_child", *m, tint="wood") if m else None
        S.seats(D, t, "generic_chair_child", 4, tint=rng.choice(("cloth", "cloth2", "accent")))
        D.on(t, rng.choice(("papers", "generic_blocks_wood", "fruit_bowl", "books_open")), 0.05, 0.02, 20)
        D.on(t, "mug", -0.25, 0.12)
    D.wall("generic_chair_rocking", "any", front=0.4, tint="wood")
    D.wall("chest_drawers", "any", front=0.4, tint="wood")
    D.wall("noticeboard", "any", front=0)
    for i in range(3 if big else 1):
        D.wall("poster", "any", front=0, tint=("accent", "cloth", "cloth2")[i % 3])
    S.plant(D, 2)
    D.lamp("generic_paper_lamp", spacing=2.8)
    S.fittings(D, curtains="roller", pictures=1)
    D.finish()


def move_room(D):
    """Mats, a climbing frame of blocks, balls, a bench: where they run about when it rains."""
    m = D.middle(2.0, 4.0, (0, 90), 0.8)
    for x in (-1.0, 0.0, 1.0):
        D.spot("mat_exercise", m[0] + (x * 1.1 if m[2] == 0 else 0), m[1] + (0 if m[2] == 0 else x * 1.1), m[2], tint=("accent", "cloth", "cloth2")[int(x) + 1]) if m else None
    for p in ("mats_stack", "mats_rolled", "balls_cart", "bench_pad", "generic_beanbag", "generic_beanbag", "generic_blocks", "cubbies", "piano_upright", "mirror_full"):
        D.wall(p, "any", front=0.5 if p != "generic_blocks" else 0.1, tint="wood" if p in ("cubbies", "piano_upright") else "accent")
    _sets.plant(D, 2)
    D.lamp("pendant_school", spacing=3.0)
    _sets.fittings(D, curtains="roller", pictures=3)
    D.finish()


def nap_room(D):
    """Small beds in rows under a dim lamp."""
    r = D.r
    n = 0
    u = r.rect[0] + 0.75
    while u < r.rect[2] - 0.5:
        v = r.rect[1] + 1.05
        while v < r.rect[3] - 0.9:
            if n < 14 and D.spot("mat_exercise", u, v, 0, tint=("cloth", "cloth2", "accent")[n % 3]):
                D.spot("pillow", u, v - 0.6, 0, tint="cover")
            n += 1
            v += 2.25
        u += 1.25
    for p in ("generic_books_low", "generic_chair_rocking", "shelf_stock", "generic_shelf_low"):
        D.wall(p, "any", front=0.3, tint="wood")
    D.lamp("generic_paper_lamp", n=2)
    _sets.fittings(D, curtains="wide", pictures=2)
    D.finish()


def small_wash(D):
    """Low basins and low bowls in a row."""
    walls = D.walls(blank=True)
    for _ in range(2):
        D.wall("generic_sink_low", "any", walls, front=0.6)
    for _ in range(3):
        D.wall("wc", "any", walls, front=0.5)
    for p in ("changing_table", "bin_swing", "mirror_cabinet", "dispenser_soap", "dispenser_towel", "stool_low", "laundry_basket"):
        D.wall(p, "any", front=0.3 if p == "changing_table" else 0)
    D.lamp("troffer", spacing=2.4)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def small_dining(D):
    S = _sets
    for i in range(5):
        m = D.middle(1.6, 1.6, (0, 90), 0.4)
        t = D.spot("generic_table_child", *m, tint="wood") if m else None
        S.seats(D, t, "generic_chair_child", 4, tint=("cloth", "accent", "cloth2")[i % 3])
        D.on(t, "tray_meal" if i % 2 else "fruit_bowl", 0, 0)
        D.on(t, "mug", 0.25, 0.1)
    for p in ("high_chair", "high_chair", "credenza", "generic_shelf_low", "noticeboard"):
        D.wall(p, "any", front=0.5 if p != "noticeboard" else 0, tint="wood")
    S.plant(D, 2)
    D.pictures(4)
    D.lamp("pendant_dome", spacing=2.6)
    S.fittings(D, curtains="roller", pictures=0)
    D.finish()


def nursery(I, b):
    """An old mansion with a long wing: a hall with a cross passage and the stair in the main house, two group rooms, a
    room to sleep in, kitchen and dining room behind; in the wing one room after the other."""
    P = Plan(I, b, "T7", "S5", "C", cloth="#5E8F88", cloth2="#D8A24A", accent="#C8644A", wood="#D2AE7A")
    P.floors((0.12, 4.0), (4.5, 2.6))
    doors_first(I, b)
    S, h = _sets, G / 2
    c0, c1 = 37.4, 41.2                                     # the passage to the back, with the stair on its left
    H = [P.room(0, "hall", "hall", (32.9, None, None, 21.9), S.hall, always=True, letters=False, board=True, cut=[(None, None, c0, 7.2), (44.1, None, None, 7.2), (None, 9.7, c0, None), (c1, 9.7, None, None)]),
         P.room(1, "landing", "hall", (c0, 7.3, c1, 24.0), corridor, always=True, plants=2, board=True)]
    P.stairs(H, (c0 + 0.02, 10.9, c0 + 2.15, 14.9))
    of = P.room(0, "office", "room", (32.9, None, c0 - G, 7.2 - G), S.office, 2)
    ar = P.room(0, "paint room", "best", (44.1 + G, None, None, 7.2 - G), play, "sand", 1)
    na = P.room(0, "nap room", "bed", (32.9, 9.7 + G, c0 - G, 17.0), nap_room)
    wa = P.room(0, "children's washroom", "bath", (32.9, 17.0 + G, c0 - G, 21.9), small_wash)
    g1 = P.room(0, "group room", "best", (c1 + G, 9.7 + G, None, 16.6), play, "blocks", 2)
    g2 = P.room(0, "group room", "best", (c1 + G, 16.6 + G, None, None), play, "kitchen", 3, cut=[(None, 25.2, 42.0, None)])
    ki = P.room(0, "kitchen", "kitchen", (c0, 21.9 + G, c1, None), S.kitchen)
    di = P.room(0, "dining room", "best", (28.6, 21.9, c0 - G, None), small_dining, cut=[(32.4, None, None, 21.9 + G)])
    mo = P.room(0, "movement room", "best", (20.0 + h, None, 28.6 - G, None), move_room, opts=dict(floor_mat="maple_strip"))
    g3 = P.room(0, "group room", "best", (9.85, None, 20.0 - h, None), play, "music", 4)
    ne = P.room(0, "cloak room", "hall", (None, 20.9 + h, 9.85 - G, None), play, "blocks", 1)
    g4 = P.room(0, "toddlers' room", "best", (None, None, 9.0, 20.9 - h), play, "kitchen", 1)
    P.door(H[0], of, at=5.0), P.door(H[0], ar, at=5.0), P.door(H[0], na, at=15.9, glazed=0.6), P.door(H[0], wa), P.door(H[0], g1, at=12.0, glazed=0.6), P.door(H[0], g2, at=18.4, glazed=0.6)
    P.door(H[0], ki, at=40.3), P.gap(ki, di, w=1.4), P.door(di, mo, w=1.5, leaves=2, glazed=0.6), P.door(mo, g3, w=1.5, leaves=2, glazed=0.6), P.door(g3, ne, glazed=0.6), P.door(ne, g4, glazed=0.6, at=4.0)
    u1 = P.room(1, "office", "room", (32.9, None, c0 - G, 7.3 - G), S.office, 2)
    u2 = P.room(1, "teachers' room", "best", (c0, None, 44.1, 7.3 - G), S.living, tv=False)
    u3 = P.room(1, "office", "room", (44.1 + G, None, None, 7.3 - G), S.office, 2)
    u4 = P.room(1, "picture book room", "best", (32.9, 7.3, c0 - G, 12.7), S.library)
    u5 = P.room(1, "group room", "best", (c1 + G, 7.3, None, 16.6), play, "sand", 3)
    u6 = P.room(1, "music room", "best", (c1 + G, 16.6 + G, None, None), S.music, "piano_upright", cut=[(None, 25.2, 42.0, None)])
    u7 = P.room(1, "tea kitchen", "kitchen", (c0, 24.0 + G, c1, None), S.kitchen, small=True)
    u8 = P.room(1, "group room", "best", (28.6, 21.9, c0 - G, None), play, "kitchen", 3, cut=[(32.4, None, None, 21.9 + G)])
    u9 = P.room(1, "washroom", "bath", (32.9, 12.7 + G, c0 - G, 16.4), S.washroom, 2)
    ux = P.room(1, "workshop", "best", (20.0 + h, None, 28.6 - G, None), attic_studio)
    P.door(H[1], u2, at=40.5), P.door(u2, u1), P.door(u2, u3), P.door(H[1], u4), P.door(H[1], u5, glazed=0.6), P.door(H[1], u6), P.door(H[1], u7), P.door(H[1], u8, at=23.2, w=0.8), P.door(H[1], u9, at=15.6), P.door(u8, ux, glazed=0.6)
    P.shut(H[1], "left", 19.2), P.shut(ux, "left", 24.0)
    ways_in(I, b)
    P.dress()


# ---- the rowing boathouse --------------------------------------------------------------------------------------------------------------------

def boats(D, lines, v0, v1):
    """Shells on padded arms, one above another, keel up; the ways between them lead to the boat doors.
    lines: (u of a row of posts, the sides that have arms)."""
    rng = D.rng
    v = (v0 + v1) / 2
    for u, sides in lines:
        for s in sides:
            for t in (-3.3, 0.0, 3.3):
                D.spot("generic_rack_boats", u + s * 0.09, v + t, 90 if s > 0 else 270, force=True)
            for i, y in enumerate((0.56, 1.26, 1.96, 2.66)):
                kind = ("generic_hull_4", "generic_hull_2", "generic_hull_4", "generic_hull_1")[(i + int(u)) % 4]
                if rng.random() < 0.86:
                    D.spot(kind, u + s * 0.54, v + rng.uniform(-0.5, 0.5), 90, y=y, force=True)


def boat_hall(D):
    r = D.r
    boats(D, D.lines, r.rect[1] + 1.0, r.rect[3] - 1.4)
    for k in range(3):
        D.wall("generic_oars", "any", D.side("front"), front=0.4)
    for p in ("generic_vests", "generic_rope", "generic_dial", "extinguisher", "blackboard_small"):
        D.wall(p, "any", D.side("front"), front=0.2)
    for u, sides in D.lines[1:2]:
        for t in (-2.6, 2.6):
            D.spot("generic_sling", u + 2.6, r.rect[1] + 7.2 + t, 90)
        D.spot("generic_hull_1", u + 2.6, r.rect[1] + 7.2, 90, y=0.87, force=True)
    D.lamp("strip_light_long", spacing=3.4)
    D.switches()
    D.finish()


def rigging(D):
    """The workshop for boats: a bench, tools, oars to mend, engines of the launches."""
    w = D.wall("workbench", "mid", D.walls(blank=True), front=0.8, tint="wood")
    D.on(w, "radio", -0.6, -0.1), D.on(w, "papers", 0.3, 0.1, 20)
    _sets.above(D, w, "tool_board", y=1.12)
    m = D.middle(1.0, 8.4, (0, 90), 0.6)
    if m and D.r.area > 45:
        for t in (-2.2, 2.2):
            D.spot("generic_sling", m[0] + (0 if m[2] == 0 else t), m[1] + (t if m[2] == 0 else 0), 90 if m[2] == 0 else 0)
        D.spot("generic_hull_1", m[0], m[1], 90 if m[2] == 0 else 0, y=0.87, force=True)
    for p in ("generic_oars", "bench_joiner", "shelf_stock", "generic_outboard", "generic_outboard", "generic_rope", "generic_paddles", "bin_waste", "stepladder", "broom_set", "drill_press", "stool_lab"):
        D.wall(p, "any", front=0.5 if p in ("bench_joiner", "drill_press") else 0.2, tint="wood")
    D.lamp("strip_light_long", spacing=3.0)
    D.switches()
    D.finish()


def changing(D):
    """Lockers round the walls, benches in the middle, showers at one end."""
    r = D.r
    for _ in range(2):
        D.wall("shower", "corner", D.walls(blank=True), front=0.7)
    for _ in range(2):
        D.wall("wc_stall", "any", D.walls(blank=True), front=0.6)
    D.wall("basins_pair", "any", front=0.6)
    for _ in range(5):
        D.wall("lockers", "any", front=0.7, tint="cloth")
    for _ in range(2):
        m = D.middle(0.45, 1.8, (0, 90), 0.75)
        D.spot("bench_wood", m[0], m[1], m[2] + 90, tint="wood") if m else None
    for p in ("towel_rail", "hand_dryer", "bin_swing", "laundry_basket", "coat_hooks", "mirror_full"):
        D.wall(p, "any", front=0.2)
    D.lamp("troffer", spacing=2.8)
    _sets.fittings(D, curtains="none", pictures=0)
    D.finish()


def ergs(D):
    """Rowing machines in a row, weights along the wall, a clock."""
    r = D.r
    long = r.rect[2] - r.rect[0] > r.rect[3] - r.rect[1]
    n = 0
    a, z = (r.rect[0], r.rect[2]) if long else (r.rect[1], r.rect[3])
    x = a + 1.2
    while x < z - 0.8 and n < 8:
        c = (r.rect[1] + r.rect[3]) / 2 if long else (r.rect[0] + r.rect[2]) / 2
        if D.spot("rower", *((x, c) if long else (c, x)), 0 if long else 90):
            n += 1
        x += 1.15
    for p in ("rack_dumbbells", "mats_rolled", "rack_kettlebells", "water_cooler", "generic_dial", "clock_wall", "bench_flat", "mirror_full", "mirror_full", "balls_cart", "fan_floor", "generic_board_plain"):
        D.wall(p, "any", front=0.6 if p.startswith("rack") else 0.1)
    D.lamp("strip_hung", spacing=3.0)
    _sets.fittings(D, curtains="none", pictures=2)
    D.finish()


def great_hall(D):
    """The long room over the boats: tables for a dinner, cups in cases, an old shell under the ceiling."""
    r, S = D.r, _sets
    c = (r.rect[0] + r.rect[2]) / 2
    D.spot("generic_hull_8", c, r.rect[1] + 2.2, 0, y=r.h - 0.62, force=True)
    for t in (-5.0, 0.0, 5.0):
        D.I.ceil_put(r, "pendant_school", c + t + 2.5, r.rect[1] + 6.6, tint="#3A3A38")
    m = D.I.mesh(r)
    for t in (-5.0, 5.0):                                   # what the shell hangs in
        for q in (-0.31, 0.31):
            beam(m, "steel_dark", (c + t, r.y + r.h - 0.62, r.rect[1] + 2.2 + q), (c + t, r.y + r.h, r.rect[1] + 2.2 + q), 0.02, 0.02, (0, 0, 1))
        beam(m, "steel_dark", (c + t, r.y + r.h - 0.62, r.rect[1] + 1.87), (c + t, r.y + r.h - 0.62, r.rect[1] + 2.53), 0.03, 0.03)
    for i in range(3):
        for j in range(2):
            u, v = r.rect[0] + 4.0 + i * 6.3, r.rect[1] + 5.4 + j * 4.2
            t = D.spot("table_dining_large", u, v, 0, tint="wood")
            S.seats(D, t, "chair_windsor", 8, tint="wood")
            D.on(t, "flowers", 0, 0), D.on(t, "place_setting", 0.7, 0.3), D.on(t, "place_setting", -0.7, -0.3, 180)
    for u in (r.rect[0] + 2.6, r.rect[2] - 2.6):             # at both ends a place to sit
        t = D.spot("table_coffee", u, r.rect[3] - 3.0, 90, tint="wood")
        if t:
            D.spot("rug_large", u, r.rect[3] - 3.0, 90, tint="rug", tint2="cloth2")
            D.on(t, "books_pile", 0.2, 0), D.on(t, "mug", -0.2, 0.05)
            for x, z, a in ((0, 1.25, 180), (0, -1.25, 0)):
                D.at(t, "sofa_2", x, z, a, tint="cloth")
    for _ in range(3):
        D.wall("generic_trophy_case", "any", D.walls(blank=True), front=0.6, tint="wood")
    D.wall("credenza", "any", D.walls(blank=True), front=0.5, tint="wood")
    S.fireplace(D, "fireplace_wood", walls=D.walls(blank=True))
    D.wall("piano_upright", "any", D.walls(blank=True), front=0.8, tint="wood")
    for _ in range(4):
        D.wall("armchair_club", "corner", front=0.5, tint="cloth")
    D.pictures(8)
    S.plant(D, 4)
    D.wall("exit_wall", "any", front=0)
    S.fittings(D, curtains="none", pictures=2)
    D.finish()


def boathouse(I, b):
    """Shells below behind the wide doors at the water, changing rooms and workshops in the wings; above them a long hall
    with two balconies, rooms to train in on both sides."""
    P = Plan(I, b, "T8a", "S1", "C", cloth="#7C2F2F", wood="#B07A48")
    P.floors((b.doors[0].y, 3.15), (3.6, 3.05))
    for n, d in enumerate([d for d in b.doors if d.y > 1]):     # the glass doors to the balconies: shut, one looks out through them
        b.windows.append(Window(90000 + n, d.u, d.v, d.w, d.y + 0.05, d.y + d.h, d.facing, "made", 1))
        b.doors.remove(d)
    doors_first(I, b)
    S, h = _sets, G / 2
    bank = sorted(w.u for w in b.windows if abs(w.facing - 180) < 8 and w.w > 3.5 and w.y1 < 3)      # the boat doors
    mids = [(p + q) / 2 for p, q in zip(bank, bank[1:])]
    lo, hi = bank[0] - (bank[1] - bank[0]) / 2 + 0.12, bank[-1] + (bank[-1] - bank[-2]) / 2 - 0.05
    f = 6.2                                                 # the wall between the front rooms and the boats
    x0, x1 = 16.2, 26.4
    d1 = min((d for d in b.doors if abs((d.facing + 180) % 360 - 180) < 8), key=lambda d: d.u)
    H = [P.room(0, "entrance hall", "hall", (x0, None, x1, f), S.reception, always=True), P.room(1, "landing", "best", (x0, None, x1, f), S.landing, kind="dorm", always=True)]
    P.stairs(H, (x1 - 4.3, f - 2.2, x1 - 0.02, f - 0.02), up="right", turn="left")
    hall = P.room(0, "boat hall", "cellar", (lo, f + G, hi, None), None, always=True, opts=dict(floor_mat="concrete_polished", ceil_mat="generic_roof_boards", wall_mat="generic_tongue", skirting="concrete"))
    def with_lines(D):
        D.lines = [(lo, (1,)), *((u, (-1, 1)) for u in mids), (hi, (-1,))]
        boat_hall(D)
    P.jobs.append((hall, with_lines, (), {}, None, None))
    P.door(H[0], hall, at=20.0, w=1.7, leaves=2, glazed=0.6)
    cr = P.room(0, "crew entrance", "hall", (d1.u - 1.9, None, d1.u + 1.5, f), S.hall, letters=False, board=True, seat=True, always=True)
    of = P.room(0, "coaches' office", "room", (6.0 + G, None, d1.u - 1.9 - G, f), S.office, 2)
    st = P.room(0, "store", "cellar", (d1.u + 1.5 + G, None, x0 - G, f), S.store)
    ca = P.room(0, "crew room", "best", (x1 + G, None, 36.4, f), S.common)
    P.door(cr, of), P.door(cr, st), P.door(H[0], ca, w=1.3, leaves=2, glazed=0.6, at=1.6)
    lw = P.room(0, "changing room", "bath", (None, None, 6.0, 13.6), changing)
    le = P.room(0, "side entrance", "hall", (None, 13.6 + G, 6.0, None), S.hall, letters=False, seat=True, always=True)
    wa = P.room(0, "rigging shop", "cellar", (6.0 + G, 9.2, lo - G, None), rigging)
    co = P.room(0, "passage", "hall", (6.0 + G, f + G, lo - G, 9.2 - G), corridor, board=True, always=True)
    P.door(cr, co), P.door(co, lw), P.door(co, wa, at=9.6), P.door(cr, hall, w=1.0, at=d1.u + 0.75), P.door(le, wa, w=1.0), P.door(le, lw)
    rw = P.room(0, "changing room", "bath", (36.4 + G, None, None, None), changing)
    er = P.room(0, "rowing room", "best", (hi + G, 9.2, 36.4, None), ergs, opts=dict(floor_mat="generic_rubber"))
    co = P.room(0, "passage", "hall", (hi + G, f + G, 36.4, 9.2 - G), corridor, board=True, always=True)
    P.door(ca, co, at=34.0, glazed=0.6), P.door(co, rw), P.door(co, er, w=1.3, leaves=2, glazed=0.6), P.door(ca, hall, w=1.0, at=bank[-1])
    # upstairs
    g = P.room(1, "great hall", "best", (lo, f + G, hi, None), great_hall, opts=dict(floor_mat="maple_strip"))
    P.gap(H[1], g, w=2.6)
    a1 = P.room(1, "library", "best", (6.0 + G, None, x0 - G, f), club_library)
    a2 = P.room(1, "kitchen", "kitchen", (x1 + G, None, 36.4, f), S.kitchen)
    a3 = P.room(1, "training room", "best", (None, None, lo - G, None), ergs, cut=[(6.0, None, None, f + G)], opts=dict(floor_mat="generic_rubber"))
    a4 = P.room(1, "lounge", "best", (hi + G, None, None, 13.6), S.common, cut=[(None, None, 36.4 + G, f + G)])
    a5 = P.room(1, "meeting room", "room", (hi + G, 13.6 + G, None, None), S.seminar)
    P.door(H[1], a1, w=1.3, leaves=2, glazed=0.6, at=2.0), P.door(H[1], a2, at=2.0), P.door(g, a3, w=1.5, leaves=2, glazed=0.6, at=9.0), P.door(g, a4, w=1.5, leaves=2, glazed=0.6, at=9.0), P.door(a4, a5), P.door(a2, g, at=28.5)
    ways_in(I, b)
    P.dress()


# ---- apartments round a court, five doors ------------------------------------------------------------------------------------------------------

def court(I, b):
    """Five entrances, each with a stair of its own and two flats to a floor; every third or so stands open."""
    P = Plan(I, b, "T2", "S1", "H2")
    five = sorted((d for d in b.doors if abs(d.y - 0.14) < 0.12 and d.y < 1 and d.w < 1.0), key=lambda d: d.u)[:5]
    P.floors((five[0].y, 3.95), (4.5, 2.8), (7.65, 2.8))
    doors_first(I, b)
    I.even_windows()
    S, w = _sets, 1.2
    one, left, back, right, last = five
    lv, rv = left.v, right.v
    H = {}
    for n, d in enumerate(five):
        up = {0: "back", 90: "left", 270: "right"}[round(d.facing / 90) % 4 * 90]
        q = {"back": (d.u - w, None, d.u + w, d.v + 9.0), "left": (d.u - 9.6, d.v - w, d.u, d.v + w), "right": (d.u, d.v - w, d.u + 9.6, d.v + w)}[up]
        for k in range(3):
            H[n, k] = P.room(k, "stair hall", "hall", q, S.hall if k == 0 else S.landing, always=True, **(dict(seat=False, letters=True, board=n % 2 == 0, coats=False) if k == 0 else dict(kind="home")))
        x = box(H[n, 0].ring)
        st = {"back": (x[0], x[3] - 4.15, x[2], x[3]), "left": (x[0], x[1], x[0] + 4.15, x[3]), "right": (x[2] - 4.15, x[1], x[2], x[3])}[up]
        st = {"back": (d.u - 1.1, st[1], d.u + 1.1, st[3])}.get(up, (st[0], d.v - 1.1, st[2], d.v + 1.1))
        P.stairs([H[n, k] for k in range(3)], st, up=up, turn=("left", "right")[n % 2])
    t = w + G
    plans = {0: {"A": ((None, None, one.u - t, None), "S3"), "B": ((one.u + t, None, 15.32, 11.3), "S9")},
             1: {"C": ((10.5, 11.3 + G, 20.05, lv - t), "S2"), "D": ((10.5, lv + t, 20.05, 27.5), "U1")},
             2: {"E": ((18.0, 27.5 + G, back.u - t, None), "S5"), "F": ((back.u + t, 26.4, 32.25, None), "S7")},
             3: {"G": ((31.05, 12.4, 40.77, rv - t), "S10"), "H": ((31.05, rv + t, 40.77, 27.96), "S4")},
             4: {"I": ((37.05, None, last.u - t, 12.38), "U3"), "J": ((last.u + t, None, None, 12.38), "S6")}}
    open_ = {0: ({"A"}, {"B"}, set()), 1: ({"D"}, {"C"}, {"D"}), 2: (set(), {"E", "F"}, {"E"}), 3: ({"H"}, set(), {"G"}), 4: ({"J"}, {"I"}, {"J"})}
    for n, plan in plans.items():
        d = five[n]
        for k in range(3):
            span = (d.v + 0.4, d.v + 4.7) if n in (0, 2, 4) else (d.u - 5.0, d.u - 0.7) if n == 1 else (d.u + 0.7, d.u + 5.0)
            P.flats(k, H[n, k], {t_: (q, look, span) for t_, (q, look) in plan.items()}, open_=open_[n][k])
    ways_in(I, b)
    P.dress()


# ---- which function draws which building ----------------------------------------------------------------------------------

DRAW = {
    "relation/9685889": beacon, "way/29786804": pavilion, "way/29584368": arundel, "way/212272574": yard_house, "way/29793580": singles,
    "way/29949141": tall_house, "way/29588011": aberdeen_25, "way/29792470": aberdeen_21,
    "way/29635363": cottage, "way/29820161": practice, "relation/9685954": corner_shops,
    "relation/65059": chapel_house, "way/29793571": nursery,
    "way/263551761": boathouse, "way/29680834": court,
}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
