"""The buildings round Kenmore Square: One Kenmore Square, 642 to 660 Beacon Street, Kenmore Tower and the Hotel
Buckminster. (The hotel on the south side: kenmore_hotel.py.)

Each is built whole here, from its map outline up; the generator only registers them. Sources, what is known and what
is not: refs/survey/kenmore-buildings.md. In short: published plans give storeys and heights, photographs the look and
the order of things, and every other size is an ESTIMATE from proportions. No names, numbers or signs anywhere.

The bricks are paler here than in the photographs (#9C4A42, #8F4A38, #744A3E, #8E3D2E), because the game's light makes
them deeper and redder. The walls are fronts of kenmore_front.py: real openings with one sheet of glass behind them. Material names ending in
a colour (brick_a56c64) say which surface the game draws on them (KINDS in src/building-surface.js).
"""
import math
import random
import types

from . import kit as K
from . import kenmore_front as F
from .kenmore_front import Front, holes, sash, lit

G = None

_COLOURS = """painted_8c7a60 painted_14161a painted_857762 brick_a56c64 brick_a06552 brick_8a6a5e brick_9c5a4a brick_9a5a48 trim_stone_c6b8a8 stucco_c6b8a8 trim_stone_c6b8a8
    trim_stone_ddd6c9 stucco_ddd6c9 painted_34363a painted_34363a painted_3a3f44 painted_4b463a painted_3b3430 metal_6e7073
    panel_edeeee panel_72767b panel_7c8083 panel_8b9095 trim_concrete_c4c5c3 trim_concrete_b4b3ad painted_2e2b2a paving_6e6e6c
    trim_stone_c0b19b trim_stone_c0b19b ashlar_large_c9ad99 trim_stone_b3988a trim_stone_d6bcaa painted_3d3936 painted_6b625a painted_5a4c42 painted_7d6c60 trim_stone_cfc2a6 painted_6a5b50 painted_e4dbc4 brick_e2dac8 trim_stone_e2dac8
    stucco_ceb99f painted_35312e""".split()
PLAIN = {name: tuple(int(name[-6:][k:k + 2], 16) for k in (0, 2, 4)) for name in _COLOURS}
PLAIN["glass_blind"] = (126, 136, 142)          # a pane with its pale shade down

WHOOP, B660, B656, B654, B650, B642 = ("way/" + n for n in "1188211556 29559484 485216309 485216311 485216313 485216314".split())
TOWER, BUCK = "way/29613388", "way/286531247"
OUT = 0.3                                        # the walls stand this far outside the map's outline, as everywhere


def build(mesh, b, ctx, rng, vols):
    """What the generator calls for each of them; returns the height."""
    v = vols[0]
    v.party = True
    T = types.SimpleNamespace(mesh=mesh, far=mesh.detail, m=mesh.close, ctx=ctx, b=b, v=v)
    return {WHOOP: one_kenmore, B660: loft_660, B656: part_of_block, B654: new_block, B650: part_of_block, B642: loft_642,
            TOWER: kenmore_tower, BUCK: buckminster}[b.ref](T, v.rings[0])


# ---- shared -----------------------------------------------------------------------------------------

def out(ring, ds):
    return G.offset_ring_var(ring, ds if isinstance(ds, list) else [ds] * len(ring))


def edge(ring, i):
    return Front([ring[i], ring[(i + 1) % len(ring)]])


def night(T, f, hs, o, floor, use=None, share=1.0):
    """The lights behind the openings hs of one floor: the generator's own schedules for offices and for homes."""
    if T.ctx.lit is None:
        return
    r = random.Random(G.h32(f"{T.v.key}|{floor}|{round(f.pts[0][0])}|{round(f.pts[0][1])}"))
    T.v.use = use or T.v.use
    plan = G._floor_plan(T.ctx, T.v, floor)
    for h in hs:
        a, b, y0, y1 = h
        x, d1, d2, tint = r.random(), r.random(), r.random(), r.random()
        if plan is None:
            room = G._room_schedule(r, T.v.use)
            if room and x < share:
                F.lit(T.ctx, f, a, b, y0, y1, o, "lit_warm" if tint < .6 else "lit_soft", room[:2])
        elif plan[0] and x < .9 * share:
            F.lit(T.ctx, f, a, b, y0, y1, o, "lit_cool", (plan[1] + d1 * .3, plan[2] + d2 * .25))


def shades(T, f, h, o, lights, r, share=.6):
    """Pale shades drawn part of the way down behind some of the lights of a window. On the main mesh, so that the bake
    lays the light of a lit room over them (settle_lit); on the detail tier they would stay dark before it."""
    a, b, y0, y1 = h
    w = (b - a) / lights
    down = .35 + .4 * r.random()
    for k in range(lights):
        if r.random() < share:
            f.rect(T.mesh, "glass_blind", a + k * w, a + (k + 1) * w, y1 - (y1 - y0) * (down if r.random() < .8 else .9), y1, o + .02)


def pair(T, f, s, o, y=0.0, width=1.9, height=2.35, mat="painted_3a3f44"):
    """A pair of glazed doors in a glass front at o: the frame reads from afar, the pulls only from near."""
    a, b = s - width / 2, s + width / 2
    for p, q in ((a - .08, a), (b, b + .08), (s - .05, s + .05)):
        f.box(T.far, mat, p, q, y, y + height, o, o + .1, "flr")
    f.box(T.far, mat, a - .08, b + .08, y + height, y + height + .1, o, o + .12, "fb")
    f.box(T.far, mat, a, b, y, y + .22, o, o + .08, "ft")
    w = f.wall(a, b, o)
    for sg in (-1, 1):
        K.pull(T.m, w, width / 2 + sg * .13, y + .8, y + 1.5, .08, "kit_steel", .015)
    w.box(T.m, "kit_steel", 0, width, y, y + .015, 0, .2, "ft")


def service(T, f, s, width=1.0, height=2.15, mat="kit_grey"):
    f.box(T.far, "kit_steel", s - width / 2 - .07, s + width / 2 + .07, 0, height + .07, 0, .03, "f")
    f.box(T.far, mat, s - width / 2, s + width / 2, 0, height, 0, .05, "f")


def uprights(T, f, mat, a, b, y0, y1, o, pitch, w=.06, proud=.07, gaps=()):
    n = max(1, round((b - a) / pitch))
    for k in range(n + 1):
        s = a + (b - a) * k / n
        if not any(p < s < q for p, q in gaps):
            f.rect(T.far, mat, s - w / 2, s + w / 2, y0, y1, o + proud)
            if y0 < 6:
                f.end(T.m, mat, s - w / 2, y0, y1, o, o + proud)
                f.end(T.m, mat, s + w / 2, y0, y1, o, o + proud, right=True)


def bezier(p, c, d, q, n):
    m = lambda t, k: (1 - t) ** 3 * p[k] + 3 * (1 - t) ** 2 * t * c[k] + 3 * (1 - t) * t * t * d[k] + t ** 3 * q[k]
    return [(m(i / n, 0), m(i / n, 1)) for i in range(n + 1)]


def unit(a, b):
    L = math.dist(a, b)
    return ((b[0] - a[0]) / L, (b[1] - a[1]) / L)


def toward(p, d, s):
    return (p[0] + d[0] * s, p[1] + d[1] * s)


def plain_windows(T, f, mat, y0, y1, floors, width, pitch, margin=1.2, depth=.12, frame="painted_3a3f44", use=None, cols=2, a=0.0, b=None, share=1.0, rows=(.5,)):
    """An ordinary wall: a window every `pitch` metres on each of the floors [(foot, head), ...]."""
    b = f.L if b is None else b
    n = max(1, int((b - a - 2 * margin + pitch - width) / pitch))
    c0 = (a + b) / 2 - pitch * (n - 1) / 2
    row = [(c0 + pitch * k - width / 2, c0 + pitch * k + width / 2) for k in range(n)]
    hs = holes(T, f, mat, y0, y1, [(lo, hi, row) for lo, hi in floors], a, b, depth)
    for h in hs:
        sash(T, f, h, depth, frame, cols, rows)
    for k, (lo, hi) in enumerate(floors):
        night(T, f, [h for h in hs if h[2] == lo], -depth, k + 1, use, share)
    return hs


# ---- One Kenmore Square ------------------------------------------------------------------------------
# Known: 8 storeys, about 112 ft, a six-storey street wall with a round corner and a stepped front, two glass storeys
# set back; the number and order of the windows (3 on Deerfield Street, one bent round the corner, a very wide one, two
# on each step), five rows, no sills, brick standing out over a dark glass ground floor. The sizes are ESTIMATES.
WH_GROUND, WH_BRICK, WH_TOP = 5.0, 26.0, 34.1
WH_SILLS = [6.3 + 3.85 * k for k in range(5)]
WH_HIGH, WH_IN = 3.0, 1.2                        # a window's height; how far the ground floor stands back


def one_kenmore(T, raw):
    BR, FR = "brick_a56c64", "painted_3a3f44"
    ro = out(raw, OUT)
    d0, d3 = unit(ro[0], ro[1]), unit(ro[3], ro[4])
    A, B = ro[1], ro[4]
    k = .36 * math.dist(A, B)
    street = [ro[0]] + bezier(A, toward(A, d0, k), toward(B, d3, -k), B, 9) + ro[5:11]
    f = Front(street)
    at = lambda p: f.cum[min(range(len(f.pts)), key=lambda i: math.dist(f.pts[i], p))]
    sA, sB, s5, s6, s7, s8, s9 = (at(p) for p in (A, B, ro[5], ro[6], ro[7], ro[8], ro[9]))
    # (from, to, lights) of the windows, left to right
    cols = [(1.7, 5.2, 4), (7.5, 11.2, 4), (13.7, 17.5, 5), (sA + .7, sA + 5.0, 5), (sB - 7.0, sB - 1.5, 7), (s5 + 1.7, s5 + 6.4, 5),
            (s5 + 8.1, s6 - 1.0, 5), (s7 + 1.7, s7 + 5.7, 4), (s7 + 7.7, s8 - 1.3, 5), (s9 + 1.8, s9 + 5.0, 3), (s9 + 7.6, f.L - 3.0, 5)]
    lights = {round(a, 3): n for a, _, n in cols}
    hs = holes(T, f, BR, WH_GROUND, WH_BRICK, [(y, y + WH_HIGH, [c[:2] for c in cols]) for y in WH_SILLS], depth=.17)
    r = random.Random(G.h32(T.b.ref + "|shades"))
    for h in hs:
        n = lights[round(h[0], 3)]
        sash(T, f, h, .17, FR, n, (), w=.055, rim=.07)
        shades(T, f, h, -.17, n, r, .5 + .1 * WH_SILLS.index(h[2]))      # the higher, the more of them
    for i, y in enumerate(WH_SILLS):
        night(T, f, [h for h in hs if h[2] == y], -.145, i + 1, "office")   # before the shades: a lit room shows through them
    for y in (WH_SILLS[1] - .42, WH_SILLS[3] - .42):          # the thin joints that divide the brick
        f.rect(T.m, "kit_dark", 0, f.L, y, y + .02, .004)

    # the ground floor: dark glass well behind the brick, thin columns in front of it
    o = -WH_IN
    f.lid(T.mesh, "metal_6e7073", 0, f.L, WH_GROUND, o, 0, up=False)
    f.rect(T.mesh, "glass_dark", .5, f.L - .5, .12, 4.45, o)
    f.rect(T.mesh, FR, .5, f.L - .5, 4.45, WH_GROUND, o)
    f.rect(T.mesh, FR, .5, f.L - .5, -.2, .12, o)
    f.box(T.mesh, BR, 0, .5, -.2, WH_GROUND, o, 0, "fr")
    f.box(T.mesh, BR, f.L - .5, f.L, -.2, WH_GROUND, o, 0, "fl")
    doors = [3.4, s5 + 8.5, s9 + 8.5]
    gaps = [(s - 1.0, s + 1.0) for s in doors]
    uprights(T, f, FR, .5, f.L - .5, .1, 4.5, o, 1.75, gaps=gaps)
    for a, b in f_gaps(gaps, .5, f.L - .5):
        f.rect(T.far, FR, a, b, 3.12, 3.2, o + .05)
    for s in doors:
        pair(T, f, s, o)
    for s in (sA + .5, sA + 6.4, sB - .5, s6 - .5, s8 - .5, f.L - 6.0):
        w = f.wall(s - .5, s + .5)
        K.lathe(T.mesh, w, (.5, -.2, -.42), [(.2, 0), (.2, WH_GROUND + .2)], "trim_concrete_b4b3ad", sides=8, back=True, caps=False)
    f.box(T.mesh, FR, 1.5, 5.3, 3.5, 3.72, o, 1.3)             # the flat canopy at the offices' own door
    w = f.wall(1.5, 5.3)
    for u in (.8, 1.9, 3.0):
        K.downlight(T.m, w, u, .3, 3.5, .08, ctx=T.ctx)
    n = round(f.L / 3.4)
    for i in range(n):
        F.lit(T.ctx, f, .5 + (f.L - 1) * i / n, .5 + (f.L - 1) * (i + 1) / n, .15, 4.4, o, "lit_soft", (15.0, 24.0))

    # the lane and the back: nobody photographed them. Plain brick with a few of the same windows: ESTIMATE
    ring = street + [ro[11]]
    for f2, pitch, door in ((Front([ro[10], ro[11]]), 6.4, 28.0), (Front([ro[11], ro[0]]), 6.6, None)):
        plain_windows(T, f2, BR, -.2, WH_BRICK, [(y, y + WH_HIGH) for y in WH_SILLS], 3.4, pitch, 3.0, .17, FR, "office", 4, rows=())
        if door:                                              # the way down to the cars (its place is an ESTIMATE)
            K.overhead_door(T.far, f2.wall(door, door + 6.4), K.Rect(0, 6.4, 0, 3.6), "slats", "kit_grey", FR, slat=.4, hood=0, effort=0)
            service(T, f2, door - 2.0)

    # the roof terrace, and the two glass storeys: the lower one follows the steps, the upper one bends away from them
    T.mesh.flat("roof_gravel", [ring], WH_BRICK - .15, True)
    loop = lambda r: Front(r + [r[0]])
    edge_ = loop(ring)                                         # its rail is of clear glass: only the bar and the posts show
    edge_.box(T.mesh, "metal_6e7073", 0, edge_.L, WH_BRICK + 1.0, WH_BRICK + 1.05, -.2, -.14, "ftb")
    n = round(edge_.L / 2.4)
    for i in range(n):
        edge_.rect(T.far, "metal_6e7073", edge_.L * (i + .5) / n - .025, edge_.L * (i + .5) / n + .025, WH_BRICK, WH_BRICK + 1.0, -.15)
    edge_.box(T.mesh, "painted_3a3f44", 0, edge_.L, WH_BRICK, WH_BRICK + .06, -.32, .03, "ft")
    r7 = out(ring, -2.2)
    y7 = 30.2
    r8 = out(ring, -4.0)
    p1, q = toward(r8[0], d0, .72 * math.dist(ro[0], A)), toward(r8[-2], unit(r8[-2], r8[-1]), 14.0)
    r8 = [r8[0]] + bezier(p1, toward(p1, d0, 11.0), toward(q, unit(ro[10], ro[9]), 24.0), q, 10) + [r8[-1]]
    for rr, lo, hi in ((r7, WH_BRICK - .15, y7), (r8, y7, WH_TOP)):
        g = loop(rr)
        g.rect(T.mesh, "glass_dark", 0, g.L, lo, hi - .35)
        g.rect(T.mesh, "painted_3a3f44", 0, g.L, hi - .35, hi, .06)
        g.lid(T.mesh, "painted_3a3f44", 0, g.L, hi - .35, 0, .06, up=False)
        T.mesh.flat("roof_dark", [rr], hi, True)
        uprights(T, g, "metal_6e7073", 0, g.L, lo, hi - .35, 0, 1.6, .06, .05)
        g.rect(T.far, "metal_6e7073", 0, g.L, hi - .95, hi - .9, .045)
        k = round(g.L / 1.6)
        for i in range(k):                                     # shades down behind half of the panes
            if r.random() < .5:
                g.rect(T.mesh, "glass_blind", g.L * i / k, g.L * (i + 1) / k, lo + .15 + 1.4 * r.random(), hi - .35, .02)
        n = round(g.L / 6.4)
        night(T, g, [(g.L * i / n + .1, g.L * (i + 1) / n - .1, lo + .3, hi - .5) for i in range(n)], .02, 7 if lo < 27 else 8, "office")
    T.ctx.record(ring, WH_GROUND, WH_BRICK)
    T.ctx.record(G.oriented([f.at(s, o) for s in [0] + [b for _, b in f.pieces(0, f.L)]] + [ro[11]], True), 0.0, WH_GROUND)
    T.ctx.record(r7, WH_BRICK, y7)
    T.ctx.record(r8, y7, WH_TOP)
    return WH_TOP


def f_gaps(gaps, a, b):
    s = a
    for p, q in sorted(gaps):
        if p > s:
            yield s, p
        s = q
    if b > s:
        yield s, b


# ---- the two old lofts, 660 and 642 to 648 Beacon Street ---------------------------------------------
# Known: 660 has 6 storeys and 83 ft; both have three wide metal-framed bays under flat arches, broad piers with hanging
# ornaments, a bracketed cornice and a parapet that bows up over the middle. 660: tan stone with red brick at its
# edges; 642: cream above, two storeys painted black below. The widths and the storey lines are ESTIMATES by eye.
# 642 to 648 is the higher one: in the photographs its parapet ends 2.4 m above the white grid next door.
LOFT_ARCH = .75


def storeys(base, second, sill, pitch, window, up=0.0):
    """The heights of a loft: `up` is how much higher than 25 m its parapet ends."""
    return types.SimpleNamespace(base=base, second=second, sill=sill, pitch=pitch, window=window, head=22.75 + up, top=23.2 + up, roof=24.2 + up,
                                 parapet=25.0 + up, up=up, sills=[second[0] + .3] + [sill + pitch * k for k in range(4)])


Y660 = storeys(8.6, (5.1, 7.9), 9.3, 3.5, 2.55)
Y642 = storeys(9.2, (5.4, 8.45), 10.0, 4.2, 2.8, 3.2)


def loft_660(T, raw):
    ro = out(raw, [-G.SHARED_INSET, OUT, OUT, OUT])            # e0: the new block stands against it
    f = Front([ro[3], ro[0]])
    look = dict(y=Y660, wall="stucco_c6b8a8", trim="trim_stone_c6b8a8", frame="painted_4b463a", panel="painted_4b463a", back=.17, base="trim_stone_c6b8a8", dark="painted_35312e")
    bays = [(3.2, 8.2, 3), (10.9, 17.4, 5), (20.1, 25.1, 3)]
    loft_front(T, f, bays, look)
    red = "brick_a06552"
    for a, b in ((-.04, 1.85), (f.L - 1.0, f.L)):                # the brick bands at the two edges
        f.box(T.mesh, red, a, b, Y660.base + .5, 22.0, 0, .04, "flr")
        f.box(T.mesh, red, a, b, 22.35, 23.0, 0, .04, "flr")
    for a, b in ((8.2, 10.9), (17.4, 20.1)):                   # and a thin strip in every pier
        for s in ((a + b) / 2 - .62, (a + b) / 2 + .62):
            f.box(T.far, red, s - .09, s + .09, Y660.base + .6, 20.6, 0, .025, "f")
    side = Front([ro[2], ro[3]])
    g = side.L
    flank(T, side, look, (g - 7.4, g - 2.6, 3), red, "brick_9a5a48", 5)
    side.box(T.mesh, red, g - 1.5, g + .04, Y660.base + .5, 22.0, 0, .04, "flr")
    back = Front([ro[1], ro[2]])
    plain_windows(T, back, "brick_9a5a48", -.2, 25.0, [(y, y + 1.9) for y in (5.6, 9.3, 12.8, 16.3, 19.8)], 1.5, 3.2, use="office")   # not seen: ESTIMATE
    K.overhead_door(T.far, back.wall(4, 7.4), K.Rect(0, 3.4, 0, 3.4), "slats", "kit_grey", "kit_steel", slat=.4, hood=0, effort=0)
    T.mesh.wall("brick_9a5a48", ro[0], ro[1], -.2, 25.0)
    roof(T, ro, 24.2, 25.0, "brick_9a5a48", skip=(3,))
    T.ctx.record(raw, 0.0, 25.0)
    return 25.8


def loft_642(T, raw):
    ro = out(raw, [OUT, -G.SHARED_INSET, OUT, OUT])            # e1: the new block
    f = Front([ro[2], ro[3]])
    look = dict(y=Y642, wall="stucco_ddd6c9", trim="trim_stone_ddd6c9", frame="painted_3b3430", panel="stucco_ddd6c9", back=.05, base="painted_34363a", dark="painted_34363a")
    bays = [(1.9, 6.0, 3), (8.3, 14.7, 4), (17.0, 21.5, 4)]
    loft_front(T, f, bays, look)
    side = Front([ro[3], ro[0]])
    flank(T, side, look, (2.4, 7.4, 4), None, "stucco_ddd6c9", 4)
    back = Front([ro[0], ro[1]])
    plain_windows(T, back, "stucco_ddd6c9", -.2, Y642.parapet, [(y, y + 2.2) for y in Y642.sills], 1.5, 3.2, use="office")   # not seen: ESTIMATE
    T.mesh.wall("stucco_ddd6c9", ro[1], ro[2], -.2, Y642.parapet)
    roof(T, ro, Y642.roof, Y642.parapet, "stucco_ddd6c9", skip=(2,))
    top = Front([ro[3], ro[0]])
    for y in (Y642.parapet + .45, Y642.parapet + .9):                                   # a thin rail on the open side's roof
        top.box(T.far, "kit_steel", 1.0, top.L - .5, y, y + .04, -.6, -.56, "f")
    T.ctx.record(raw, 0.0, Y642.parapet)
    return Y642.parapet + .8


def roof(T, ro, y, y1, mat, skip=()):
    """A flat roof behind a plain parapet."""
    T.mesh.flat("roof_gravel", [ro], y, True)
    inner = out(ro, -.35)
    n = len(ro)
    for i in range(n):
        j = (i + 1) % n
        T.mesh.wall(mat, inner[j], inner[i], y, y1)
        G.lmb_quad(T.mesh, "kit_lead", [(p[0], y1, -p[1]) for p in (ro[i], ro[j], inner[j], inner[i])], (0, 1, 0))
        if i not in skip:
            Front([ro[i], ro[j]]).box(T.far, "kit_lead", 0, math.dist(ro[i], ro[j]), y1 - .12, y1, 0, .05, "fb")


def brow(L, y, rise, s):
    """The height at s of a parapet that bows up by `rise` over the middle of a front L wide."""
    t = min(1.0, abs(s - L / 2) / (L * .30))
    return y + rise * (.5 + .5 * math.cos(math.pi * t)) ** .8


def loft_front(T, f, bays, look):
    wall, trim, frame, base = look["wall"], look["trim"], look["frame"], look["base"]
    Y = look["y"]
    top = Y.top
    high = [(a, b) for a, b, _ in bays]
    joint = "painted_14161a" if base == "painted_34363a" else "painted_8c7a60"
    # two storeys of base: three wide openings in each, the middle one below with the doors
    mid = bays[1]
    low = holes(T, f, base, -.2, Y.base, [(.55, 4.0, high), (*Y.second, high)], depth=.4)
    for h, (_, _, n) in zip(low, bays * 2):
        sash(T, f, h, .4, frame if h[2] > 1 else look["dark"], n + 1, (.72,) if h[2] < 1 else (.62,), w=.07, rim=.09)
    F.courses(T, f, joint, 0, f.L, 0, Y.base - .28, .6, low)
    c = (mid[0] + mid[1]) / 2
    f.box(T.mesh, look["dark"], c - 1.35, c + 1.35, -.2, 3.1, -.4, 0, "f")        # the doorway: a dark frame, a glazed pair in it
    f.rect(T.mesh, "glass_dark", c - 1.05, c + 1.05, .1, 2.75, .012)
    pair(T, f, c, .012, 0, 1.9, 2.4, look["dark"])
    f.box(T.far, look["dark"], mid[0], mid[1], 4.0, 4.14, 0, .32, "fbtlr")
    f.box(T.mesh, look["dark"] if base == "painted_34363a" else trim, 0, f.L, Y.base - .28, Y.base, 0, .16, "fbtlr")
    night(T, f, [h for h in low if h[2] > 1], -.4, 1, "office", .7)
    for h in low:
        if h[2] < 1:
            F.lit(T.ctx, f, h[0], h[1], h[2], h[3], -.4, "lit_soft", (15.6, 22.5))
    # four storeys above in one tall opening a bay, under a flat arch
    dp, band = .32, Y.pitch - Y.window
    tall = holes(T, f, wall, Y.base, top, [(Y.sill, Y.head, high)], depth=dp)
    for h, (a, b, n) in zip(tall, bays):
        path = F.arched(T, f, wall, a, b, Y.head, LOFT_ARCH, dp)
        F.over(T.far, f, path, trim, .02, .34, 0, .07)
        f.box(T.far, trim, a - .12, b + .12, Y.sill - .2, Y.sill, 0, .1, "fblr")
        for k in range(3):                                     # the panels between the storeys
            y = Y.sill + Y.pitch * k + Y.window
            f.box(T.mesh, look["panel"], a, b, y, y + band, -dp, -look["back"], "fb")
            f.box(T.far, frame, a, b, y + band - .1, y + band + .02, -look["back"], -look["back"] + .1, "fb")
            for i in range(n):
                p, q = a + (b - a) * i / n + .16, a + (b - a) * (i + 1) / n - .16
                K.frame(T.far, f.wall(p, q), frame if look["panel"] == frame else trim, K.Rect(0, q - p, y + .16, y + band - .21), K.Rect(.05, q - p - .05, y + .21, y + band - .26),
                        .03 - look["back"], returns="")
        for i in range(n + 1):
            s = a + (b - a) * i / n
            half = .11 if 0 < i < n else .14
            s = min(max(s, a + half), b - half)
            f.rect(T.far, frame, s - half, s + half, Y.sill, Y.head - (LOFT_ARCH * .8 if i in (0, n) else .1), .1 - dp)
        for k in range(4):
            y = Y.sill + Y.pitch * k
            f.rect(T.far, frame, a, b, y + Y.window * .6, y + Y.window * .6 + .07, .06 - dp)
            f.rect(T.far, frame, a, b, y, y + .08, .06 - dp)
            night(T, f, [(a + (b - a) * i / n + .1, a + (b - a) * (i + 1) / n - .1, y + .08, y + Y.window - .05) for i in range(n)], -dp, k + 2, "office", .8)
    # the hanging ornaments at the heads of the piers: plain tapered drops
    piers = [0.0] + [s for a, b, _ in bays for s in (a, b)] + [f.L]
    for p, q in zip(piers[::2], piers[1::2]):
        for s in ((p + .55, q - .55) if q - p > 1.6 else ((p + q) / 2,)):
            if .4 < s < f.L - .4:
                w = f.wall(s - .5, s + .5)
                f.box(T.far, trim, s - .2, s + .2, 21.55 + Y.up, 21.85 + Y.up, 0, .2, "fblr")
                w.face(T.far, trim, [(.36, 21.55 + Y.up, .14), (.44, 20.2 + Y.up, .05), (.56, 20.2 + Y.up, .05), (.64, 21.55 + Y.up, .14)])
                for u, v, sg in ((.36, .44, 1), (.64, .56, -1)):
                    q4 = [(u, 21.55 + Y.up, 0), (v, 20.2 + Y.up, 0), (v, 20.2 + Y.up, .05), (u, 21.55 + Y.up, .14)]
                    w.face(T.far, trim, q4 if sg > 0 else q4[::-1])
                for y in (21.2 + Y.up, 20.75 + Y.up):
                    f.box(T.m, trim, s - .13, s + .13, y, y + .12, 0, .17, "fblr")
    # the cornice on its brackets, following the bow of the parapet
    n = 20
    xs = [0.0, f.L * .2] + [f.L * (.2 + .6 * k / n) for k in range(1, n)] + [f.L * .8, f.L]
    line = [(s, brow(f.L, Y.parapet, .8, s)) for s in xs]
    for (s, y), (t, z) in zip(line, line[1:]):
        T.mesh.face(wall, [f.P(s, top), f.P(t, top), f.P(t, z), f.P(s, y)])
        T.mesh.face(wall, [f.P(t, Y.roof, -.35), f.P(s, Y.roof, -.35), f.P(s, y, -.35), f.P(t, z, -.35)])
        T.mesh.face("kit_lead", [f.P(s, y, 0), f.P(t, z, 0), f.P(t, z, -.35), f.P(s, y, -.35)])
    F.over(T.mesh, f, line, trim, -1.05, -.72, 0, .62)
    F.over(T.far, f, line, trim, -.72, -.6, 0, .72)
    F.over(T.far, f, line, trim, -.12, .02, 0, .08)
    F.over(T.far, f, line, trim, -1.75, -1.62, 0, .06)
    big = [s for s in piers[1:-1]] + [(a + b) / 2 for a, b, _ in bays] + [.35, f.L - .35]
    s, step = .35, (f.L - .7) / round((f.L - .7) / .82)
    while s < f.L:
        y = brow(f.L, Y.parapet, .8, s) - 1.05
        if not any(abs(s - g) < .4 for g in big):
            f.box(T.far, trim, s - .1, s + .1, y - .26, y, 0, .46, "fblr")
        s += step
    for g in big:
        y = brow(f.L, Y.parapet, .8, g) - 1.05
        f.box(T.far, trim, g - .2, g + .2, y - .75, y, 0, .5, "fblr")
        f.box(T.m, trim, g - .15, g + .15, y - 1.0, y - .75, 0, .3, "fblr")


def flank(T, f, look, bay, strip, plain, n):
    """The open side of a loft: one bay in the street front's dress beside the corner, then a plain wall."""
    a, b, lights = bay
    at_end = a > f.L / 2
    edge_ = a - 1.5 if at_end else b + 1.5
    p, q = (edge_, f.L) if at_end else (0.0, edge_)
    dp, frame, Y = .32, look["frame"], look["y"]
    band = Y.pitch - Y.window
    low = holes(T, f, look["base"], -.2, Y.base, [(.55, 4.0, [(a, b)]), (*Y.second, [(a, b)])], p, q, .4)
    for h in low:
        sash(T, f, h, .4, frame, lights, (.65,), w=.07, rim=.09)
    F.courses(T, f, "painted_14161a" if look["base"] == "painted_34363a" else "painted_8c7a60", p, q, 0, Y.base - .28, .6, low)
    F.lit(T.ctx, f, a, b, .6, 3.9, -.4, "lit_soft", (15.6, 22.5))
    holes(T, f, look["wall"], Y.base, Y.parapet, [(Y.sill, Y.head, [(a, b)])], p, q, dp)
    path = F.arched(T, f, look["wall"], a, b, Y.head, LOFT_ARCH, dp)
    F.over(T.far, f, path, look["trim"], .02, .34, 0, .07)
    f.box(T.mesh, look["trim"], p, q, Y.base - .28, Y.base, 0, .16, "fbtlr")
    f.box(T.mesh, look["trim"], p, q, 23.95 + Y.up, 24.28 + Y.up, 0, .62, "fbtlr")
    for k in range(round((q - p) / .82)):
        f.box(T.far, look["trim"], p + .3 + .82 * k, p + .5 + .82 * k, 23.69 + Y.up, 23.95 + Y.up, 0, .46, "fblr")
    for k in range(3):
        y = Y.sill + Y.pitch * k + Y.window
        f.box(T.mesh, look["panel"], a, b, y, y + band, -dp, -look["back"], "fb")
        f.box(T.far, frame, a, b, y + band - .1, y + band + .02, -look["back"], -look["back"] + .1, "fb")
    for i in range(lights + 1):
        s = min(max(a + (b - a) * i / lights, a + .13), b - .13)
        f.rect(T.far, frame, s - .12, s + .12, Y.sill, Y.head - (LOFT_ARCH * .8 if i in (0, lights) else .1), .1 - dp)
    for k in range(4):
        y = Y.sill + Y.pitch * k
        f.rect(T.far, frame, a, b, y + Y.window * .6, y + Y.window * .6 + .07, .06 - dp)
        night(T, f, [(a + .1, b - .1, y + .08, y + Y.window - .05)], -dp, k + 2, "office", .8)
    if strip:
        for s in (a - .7, b + .5):
            f.box(T.far, strip, s - .1, s + .1, Y.base + .6, 21.4 + Y.up, 0, .03, "f")
    p, q = (0.0, edge_) if at_end else (edge_, f.L)
    wide = 1.7 if strip else 3.2
    pitch = (q - p) / n
    plain_windows(T, f, plain, -.2, Y.parapet, [(y, y + (2.5 if Y.up else 2.1)) for y in Y.sills], wide, pitch, .8, .14, frame, "office", 2 if strip else 4, p, q, .8)
    f.box(T.far, look["trim"], p, q, 24.4 + Y.up, 24.55 + Y.up, 0, .06, "fb")


# ---- 650 to 656 Beacon Street: the new building of 2023 on three old plots ---------------------------------
# Known: 7 storeys, 100 ft, a mechanical floor; the white grid and the order of its windows, the open bay at its east
# end, the glass storey under a dark roof that stands far forward. The three plots keep their records on the map; this
# is drawn once, with the middle one.
NB_GRID, NB_WHITE, NB_ROOF = 8.7, 25.8, 30.5
NB_SILLS = [9.55 + 4.0 * k for k in range(4)]


def ring_of(ctx, ref):
    return next(rings[0] for cell in ctx.grid.values() for key, rings in cell if key == ref)


def part_of_block(T, raw):
    T.ctx.record(raw, 0.0, NB_WHITE)
    return NB_ROOF


def new_block(T, raw):
    T.m = T.far                                                # nothing on the close tier: it may not stand over another plot
    west, east = ring_of(T.ctx, B656), ring_of(T.ctx, B650)
    low = lambda r: sorted(r, key=lambda p: p[1])[:2]          # the two corners on the square
    A, B = min(low(west)), max(low(east))
    D, C = min(sorted(west, key=lambda p: -p[1])[:2]), max(sorted(east, key=lambda p: -p[1])[:2])
    ro = out([A, B, C, D], [OUT, 0.0, OUT, 0.0])
    f = Front([ro[0], ro[1]])
    WH, GR, FR = "panel_edeeee", "panel_72767b", "painted_3a3f44"
    L, e = f.L, .8
    k = (L - 29.4) / 3
    cols, s = [], e                                            # widths from the west: see the note
    for w, pier in ((1.1, 1.0), (3.3 + k, .8), (1.5, 1.5), (1.5, .8), (3.3 + k, .8), (1.5, 1.5), (1.6, .8), (3.6 + k, 1.0)):
        cols.append((s, s + w))
        s += w + pier
    E = s                                                       # here the open end bay begins
    piers = [(cols[2][1], cols[3][0]), (cols[5][1], cols[6][0])]
    hs = holes(T, f, WH, NB_GRID, NB_WHITE, [(y, y + 3.15, cols) for y in NB_SILLS], e, E, .14)
    r = random.Random(G.h32(T.b.ref + "|shades"))
    for h in hs:
        n = 2 if h[1] - h[0] > 2.5 else 1
        sash(T, f, h, .14, FR, n, (.8,) if n == 2 else (), w=.06, rim=.06, sides=False)
        shades(T, f, h, -.14, n, r, .4)
    for i, y in enumerate(NB_SILLS):
        night(T, f, [h for h in hs if h[2] == y], -.115, i + 2, "office")
    # the end bay: the white floor edges run across it, the glass stands back
    q = L - e
    f.end(T.mesh, WH, E, NB_GRID, NB_WHITE, -1.2, 0, right=True)
    f.end(T.mesh, GR, q, 0, NB_WHITE, -1.4, .02)
    ys = [NB_GRID] + [y for s0 in NB_SILLS for y in (s0, s0 + 3.15)] + [NB_WHITE]
    for lo, hi in zip(ys[::2], ys[1::2]):
        f.box(T.mesh, WH, E, q, lo, hi, -1.2, 0, "fbt")
    f.rect(T.mesh, "glass_dark", E, q, NB_GRID, NB_WHITE, -1.2)
    night(T, f, [(E + .1, q - .1, y + .1, y + 3.0) for y in NB_SILLS], -1.2, 3, "office")
    # dark strips at the two party edges, from the ground up (they close the slits to the neighbours, too)
    f.box(T.mesh, GR, -.12, e, -.2, NB_WHITE + .35, -.5, .02, "flr")
    f.box(T.mesh, GR, q, L + .12, -.2, NB_WHITE + .35, -.5, .02, "fr")
    # storey 2 behind the white frame, the open ground floor under it
    o2, o1 = -.6, -1.5
    g = Front([f.at(e, o2), f.at(q, o2)])
    c2 = [(a - e, b - e) for a, b in cols] + [(E - e + .1, q - e - .3)]
    second = holes(T, g, GR, 4.6, NB_GRID, [(5.5, 8.15, c2)], depth=.1)
    for h in second:
        sash(T, g, h, .1, FR, 2 if h[1] - h[0] > 2.5 else 1, (), w=.06, rim=.06, sides=False)
    night(T, g, second, -.1, 1, "office")
    f.lid(T.mesh, WH, e, q, NB_GRID, o2, 0, up=False)
    f.lid(T.mesh, GR, e, q, 4.6, o1, o2, up=False)
    f.rect(T.mesh, "glass_dark", e, q, .12, 4.6, o1)
    f.rect(T.mesh, FR, e, q, -.2, .12, o1)
    f.end(T.mesh, GR, e, -.2, 4.6, o1, o2, right=True)
    f.box(T.mesh, "metal_6e7073", e, q, 3.55, 3.67, o1, -.25, "fbt")
    for a, b in piers:                                          # two white piers come down to the ground
        f.box(T.mesh, WH, a, b, -.2, NB_GRID, o1, 0, "flr")
    doors = [(piers[0][1] + piers[1][0]) / 2, piers[1][1] + 2.6]
    gaps = [(d - 1.0, d + 1.0) for d in doors] + piers
    uprights(T, f, FR, e, q, .1, 4.6, o1, 1.6, gaps=gaps)
    for d in doors:
        pair(T, f, d, o1)
    n = 9
    for i in range(n):
        F.lit(T.ctx, f, e + (q - e) * i / n, e + (q - e) * (i + 1) / n, .15, 3.5, o1, "lit_soft", (15.4, 22.3))
    # the seventh storey and its roof
    y7, back = 29.75, -2.3
    f.lid(T.mesh, "roof_gravel", 0, L, NB_WHITE, back, 0)
    f.rect(T.mesh, "glass_dark", 0, L, NB_WHITE, y7, back)
    uprights(T, f, FR, 0, L, NB_WHITE, y7, back, 1.25, .07, .08)
    f.rect(T.far, FR, 0, L, 28.6, 28.68, back + .06)
    night(T, f, [(L * i / 5 + .1, L * (i + 1) / 5 - .1, 26.1, 28.5) for i in range(5)], back, 7, "office")
    f.box(T.mesh, GR, 0, L, NB_WHITE, NB_WHITE + .3, -.3, 0, "ft")
    deep = math.dist(ro[1], ro[2])
    SL = "panel_7c8083"
    f.box(T.mesh, SL, -.35, L + .35, y7, NB_ROOF, -7.0, .55, "flrb")
    f.lid(T.mesh, "roof_dark", -.35, L + .35, NB_ROOF, -deep, .55)
    # sides over the neighbours, and the back. Neither has been seen: plain grey, an even row of windows (ESTIMATE)
    for p, r_ in ((ro[1], ro[2]), (ro[3], ro[0])):
        w = Front([p, r_])
        w.rect(T.mesh, GR, 0, w.L, 8.0, NB_ROOF)
        T.far.wall(SL, p, r_, NB_ROOF - .4, NB_ROOF)
    rear = Front([ro[2], ro[3]])
    plain_windows(T, rear, GR, -.2, NB_ROOF, [(y, y + 2.4) for y in [5.6] + [s0 + .2 for s0 in NB_SILLS] + [26.4]], 2.6, 3.7, .6, use="office")
    service(T, rear, 5.0)
    K.overhead_door(T.far, rear.wall(8, 12), K.Rect(0, 4, 0, 3.8), "slats", "kit_grey", "kit_steel", slat=.4, hood=0, effort=0)
    # the mechanical floor, higher to the east, with a few steel stacks
    for a, b, o0, h in ((2.5, 17.0, -8.0, 2.4), (17.0, 28.5, -6.5, 3.3)):
        ring = f.ring(a, b, -deep + 4, o0)
        T.mesh.prism("panel_8b9095", ring, NB_ROOF, NB_ROOF + h, "roof_dark")
        T.ctx.record(ring, NB_ROOF, NB_ROOF + h)
    for i in range(4):
        c = f.at(21.0 + 1.3 * i, -10.0)
        K.vent_stack(T.far, c, NB_ROOF + 3.3, 1.5, .16, "kit_steel", 6)
    T.ctx.record(raw, 0.0, NB_WHITE)
    T.ctx.record(f.ring(0, L, -deep, back), NB_WHITE, y7)
    return NB_ROOF


# ---- Kenmore Tower, 566 Commonwealth Avenue ------------------------------------------------------------
# Known: 1968, 13 storeys, 37 m; the order of what follows what on its north and east sides, solid concrete balcony
# fronts, the hoods over the stacks, the deep portal, the lift tower. The widths and the west and south sides: ESTIMATE.
KT_POD, KT_FLOOR, KT_STEP, KT_N, KT_SET = 4.3, 7.2, 2.6, 12, 1.5
KT_TOP = KT_FLOOR + KT_STEP * KT_N               # 38.4 m
KT_PORTAL, KT_DEEP, KT_LAND = (22.2, 33.2), 5.2, .39      # along the north front from the east; its depth; its floor


def kenmore_tower(T, raw):
    CO, BR, FR, DIM = "trim_concrete_c4c5c3", "brick_8a6a5e", "painted_2e2b2a", "trim_concrete_b4b3ad"
    T.v.use = "apartment"
    ro = out(raw, OUT)
    rt = out(raw, -KT_SET)                                     # the tower stands back; its balconies reach the base's face
    n = Front([ro[0], ro[1]])
    p0, p1 = KT_PORTAL
    # the base: brown brick with dark slots, a ribbed concrete band round the terrace on top of it
    pod = lambda f, a, b: base_wall(T, f, a, b, BR, CO)
    pod(n, 0, p0)
    pod(n, p1, n.L)
    for i in (1, 2, 3):
        pod(edge(ro, i), 0, edge(ro, i).L)
    deck = [n.at(0), n.at(p0), n.at(p0, -KT_DEEP), n.at(p1, -KT_DEEP), n.at(p1), n.at(n.L), ro[2], ro[3]]
    T.mesh.flat("roof_gravel", [G.oriented(deck, True)], KT_POD - .5, True)
    portal(T, n, CO, FR, DIM)
    # the four fronts of the tower: (what, width) from the left, seen from the street
    k = (n.L - 2 * (OUT + KT_SET)) / 49.8
    north = [(w, x * k) for w, x in (("c", 3.0), ("s", .75), ("b", 3.9), ("s", .85), ("B", 5.2), ("s", .85), ("b", 4.0), ("s", .85), ("D", 11.4), ("s", .85), ("b", 5.4), ("s", .85), ("B", 6.0), ("s", .85), ("c", 5.05))]
    side = [("c", 1.0), ("B", 5.6), ("b", 1.5), ("c", .35), ("w", 2.4), ("c", .8), ("s", .9), ("b", 1.3), ("B", 5.6), ("c", .8)]
    for i, plan in ((0, north), (1, side[::-1]), (2, north[::-1]), (3, side)):
        f = edge(rt, i)
        if i == 1:                                             # the west side was not seen close by: the east side, plainer
            plan = [("b", w) if x == "w" else (x, w) for x, w in plan]
        slab_front(T, f, plan, CO, BR, FR, i)
    T.mesh.flat("roof_gravel", [G.oriented(rt, True)], KT_TOP, True)
    g = Front(rt + [rt[0]])
    g.box(T.mesh, CO, 0, g.L, KT_TOP, KT_TOP + .35, -.3, 0, "ft")
    # the lift and chimney tower, east of the middle: pale concrete with a brick panel
    mid = Front([rt[0], rt[1]])
    ring = mid.ring(12.6, 17.6, -11.5, -7.0)
    T.mesh.prism(CO, ring, KT_TOP, KT_TOP + 4.5, "kit_dark")
    T.ctx.record(ring, KT_TOP, KT_TOP + 4.5)
    for s, o, d in ((13.2, -7.0, 1),):
        mid.rect(T.mesh, BR, s, s + 3.8, KT_TOP, KT_TOP + 3.6, o + .02)
    T.ctx.record(G.oriented(deck, True), 0.0, KT_POD - .5)
    e = OUT + KT_SET
    tall = [n.at(e, -e), n.at(p0, -e), n.at(p0, -KT_DEEP), n.at(p1, -KT_DEEP), n.at(p1, -e), n.at(n.L - e, -e), rt[2], rt[3]]
    T.ctx.record(G.oriented(tall, True), KT_POD - .5, KT_FLOOR)
    T.ctx.record(rt, KT_FLOOR, KT_TOP)
    return KT_TOP + .35


def base_wall(T, f, a, b, BR, CO):
    f.rect(T.mesh, BR, a, b, -.2, 3.3)
    f.box(T.mesh, CO, a, b, 3.3, KT_POD, -.3, .08, "fbtlr")
    n = max(1, round((b - a) / 5.2))
    for k in range(n):
        s = a + (b - a) * (k + .5) / n
        w = f.wall(s - .36, s + .36)                           # louvres in a steel frame
        q = K.Rect(0, w.L, .3, 3.1)
        w.rect(T.far, "painted_3d3936", .05, w.L - .05, .35, 3.05, .012)
        K.frame(T.far, w, "painted_6b625a", q, q.grow(-.06), .05, 0, returns="o")
        K.louvre(T.m, w, q.grow(-.05), "painted_6b625a", pitch=.13, rim=.012, depth=.04)
    f.box(T.far, "painted_2e2b2a", a, b, KT_POD + .28, KT_POD + .34, -.12, -.08, "ftb")     # the terrace's thin rail


def slab_front(T, f, plan, CO, BR, FR, which):
    """One face of the tower. b: brick, crossed by a pale line at every floor; c: concrete; s: a strip of windows;
    w: brick with one small square window a floor; B: a stack of balconies; D: a double one."""
    total = sum(w for _, w in plan)
    ys = [KT_FLOOR + KT_STEP * k for k in range(KT_N + 1)]
    s = 0.0
    stacks = []
    way = (KT_PORTAL[0] - OUT - KT_SET, KT_PORTAL[1] - OUT - KT_SET) if which == 0 else (0, 0)     # the portal runs in under the tower

    def low(mat, a, b):
        for p, q in f_gaps([way], a, b):
            f.rect(T.mesh, mat, max(p, a), min(q, b), KT_POD - .5, KT_FLOOR)

    for what, w in plan:
        a, b = s, s + w * f.L / total
        s = b
        if what in "bc" or what == "w":
            f.rect(T.mesh, BR if what != "c" else CO, a, b, KT_FLOOR, KT_TOP)
            low(CO if what == "c" else "glass_dark", a, b)
        else:
            f.rect(T.mesh, "glass_dark", a, b, KT_FLOOR, KT_TOP)
            low("glass_dark", a, b)
        if what == "s":
            for y in ys[:-1]:
                f.rect(T.far, CO, a, b, y - .12, y + .13, .03)
                f.rect(T.far, "glass_blind", a, b, y + .13, y + .75, .02)
                f.rect(T.far, FR, a, b, y + .75, y + .82, .03)
            for x in (a, b - .08):
                f.rect(T.far, CO, x, x + .08, KT_FLOOR, KT_TOP, .04)
        elif what in "bw":
            for y in ys[:-1]:
                f.rect(T.far, CO, a, b, y - .12, y + .13, .03)
        if what == "w":
            for y in ys[:-1]:
                c = (a + b) / 2
                K.frame(T.far, f.wall(c - .4, c + .4), CO, K.Rect(0, .8, y + 1.0, y + 1.8), K.Rect(.1, .7, y + 1.1, y + 1.7), .04, returns="")
                f.rect(T.far, "glass_dark", c - .3, c + .3, y + 1.1, y + 1.7, .02)
        if what == "c" and w > 2.5 and which in (0, 2):
            for y in ys[:-1]:                                  # the small windows of the concrete ends
                f.rect(T.far, "glass_dark", a + .7, a + 1.5, y + 1.2, y + 1.65, .02)
        if what in "BD":
            stacks.append((a, b, what == "D"))
    f.box(T.mesh, CO, 0, f.L, KT_FLOOR - .35, KT_FLOOR - .1, 0, .06, "fb")
    top = KT_TOP + 1.6
    for a, b, double in stacks:
        mids = [a, (a + b) / 2, b] if double else [a, b]
        o1 = KT_SET
        for y in ys[:-1]:
            f.box(T.mesh, CO, a - .1, b + .1, y - .22, y + .72, 0, o1, "flrb")
            f.lid(T.mesh, CO, a - .1, b + .1, y + .72, o1 - .12, o1)
            f.box(T.far, FR, a - .1, b + .1, y + .9, y + 1.02, o1 - .1, o1, "ftblr")
            f.rect(T.m, "kit_dark", a + .1, b - .1, y - .02, y + .02, o1 + .003)      # the slot that drains it
        posts = 4
        for i in range(posts + 1):
            x = a + .02 + (b - a - .1) * i / posts
            f.box(T.m, FR, x, x + .05, ys[0] + .72, ys[0] + .92, o1 - .08, o1 - .02, "flr")
        # the hood
        f.box(T.mesh, CO, a - .1, b + .1, top - .5, top, -1.8, o1, "flrktb")
        for x in mids:
            f.box(T.mesh, CO, max(a - .1, x - .1), min(b + .1, x + .1), KT_FLOOR - .2 if x == mids[-1] or x == mids[0] else KT_FLOOR, top - .5, -.02, .45, "flr")
            f.box(T.mesh, CO, max(a - .1, x - .1), min(b + .1, x + .1), KT_TOP, top - .5, -1.8, -.02, "lr")
        # window frames behind, and the rooms' lights
        for p, q in zip(mids, mids[1:]):
            m = 4 if q - p > 4.6 else 3
            for i in range(1, m):
                x = p + (q - p) * i / m
                f.rect(T.far, FR, x - .05, x + .05, KT_FLOOR, KT_TOP, .03)
        for j, y in enumerate(ys[:-1]):
            night(T, f, [(p + .15, q - .15, y + .1, y + 2.3) for p, q in zip(mids, mids[1:])], 0, j + 1, "apartment")
    # the tall storey over the terrace: posts of concrete in the glass
    for a, b, _ in stacks:
        for x in [x for x in (a - .2, (a + b) / 2 - .15, b - .1) if not way[0] - .3 < x < way[1]]:
            f.box(T.far, CO, x, x + .3, KT_POD - .5, KT_FLOOR, 0, .2, "flr")


def portal(T, n, CO, FR, DIM):
    """The way in from Commonwealth Avenue: concrete walls and a lid two storeys high, broad low steps, the lobby's
    glass at the back with upright fins over it."""
    p0, p1 = KT_PORTAL
    d, y0, lid, top = KT_DEEP, KT_LAND, 6.2, KT_FLOOR
    W = p1 - p0
    side = .45
    a, b = p0 + side, p1 - side
    for s, t, inner in ((p0, a, "r"), (b, p1, "l")):
        n.box(T.mesh, CO, s, t, -.2, top - .2, -d, .25, "flr")
        n.lid(T.mesh, CO, s, t, top - .2, -d, .25)
    n.box(T.mesh, CO, a, b, lid, top - .2, -d, .25, "fbt")
    f = Front([n.at(a, -d), n.at(b, -d)])                      # the lobby's front
    w = f.L
    f.rect(T.mesh, "glass_dark", 0, w, y0 + .1, 3.2)
    f.rect(T.mesh, DIM, 0, w, 3.2, 3.95)
    f.rect(T.mesh, "glass_dark", 0, w, 3.95, 5.7)
    f.rect(T.mesh, DIM, 0, w, 5.7, lid)
    f.rect(T.mesh, DIM, 0, w, -.2, y0 + .1)
    k = 15
    for i in range(k + 1):
        x = .1 + (w - .2) * i / k
        f.box(T.far, CO, x - .09, x + .09, 3.95, 5.7, 0, .32, "flr")
    f.box(T.mesh, DIM, w * .5 - .2, w * .5 + .2, y0, 3.2, 0, .3, "flr")
    door = w * .72                                              # to the right of the middle, in a deep dark frame
    for x in (door - 1.35, door + 1.1):
        f.box(T.mesh, FR, x, x + .25, y0, 3.2, 0, .75, "flr")
    f.box(T.mesh, FR, door - 1.35, door + 1.35, 2.85, 3.25, 0, .75, "ftb")
    pair(T, f, door, 0, y0, 2.0, 2.3, FR)
    for x in (.9, 2.8, w * .5 - 1.4, w - .7):
        f.rect(T.far, FR, x - .04, x + .04, y0, 3.2, .05)
    # floor and steps: four low risers, so that the way in is open to a walker
    front = n.wall(a, b, -1.75)
    land = Front([n.at(a, -1.75), n.at(b, -1.75)])
    land.lid(T.mesh, "paving_6e6e6c", 0, land.L, y0, -(d - 1.75), 0)
    K.steps(T.mesh, front, 0, front.L, y0, 4, "paving_6e6e6c", .34, .36, effort=0)
    K.nosings(T.m, front, 0, front.L, [(.36 + .34 * i, y0 - y0 / 4 * i) for i in range(4)], "paving_6e6e6c")
    for x in (door - 1.75, door + 1.6):                         # two planters beside the door
        x = min(max(x, .1), w - .8)
        f.box(T.mesh, "kit_black", x, x + .6, y0, y0 + .6, .95, 1.5, "flrt")
        F.stop(T.ctx, f, x + .3, 1.22, y0 + .6)
        w_ = f.wall(x, x + .6, 1.22)
        for i in range(9):
            g = 2.4 * i
            w_.face(T.m, "kit_vine", [(.3, y0 + .55, 0), (.3 + .32 * math.cos(g), y0 + .95 + .05 * (i % 3), .24 * math.sin(g)), (.3 + .12 * math.cos(g + .5), y0 + 1.15 + .06 * (i % 4), .14 * math.sin(g + .5))])
            w_.face(T.m, "kit_vine_dark", [(.3 + .12 * math.cos(g + .5), y0 + 1.15 + .06 * (i % 4), .14 * math.sin(g + .5)), (.3 + .32 * math.cos(g), y0 + .95 + .05 * (i % 3), .24 * math.sin(g)), (.3, y0 + .55, 0)])
    lw = n.wall(a, b, -d)
    for o in (1.2, 3.4):
        for i in range(4):
            K.downlight(T.m, lw, w * (i + .5) / 4, o, lid, .11, rim="kit_bronze", ctx=T.ctx, effort=1)
    F.lit(T.ctx, f, .05, w - .05, y0 + .1, 3.2, 0, "lit_neutral", (15.0, 35.9))
    F.lit(T.ctx, f, .05, w - .05, 3.95, 5.7, 0, "lit_neutral", (15.0, 35.9))


# ---- Hotel Buckminster, 645 Beacon Street ------------------------------------------------------------------
# Known: the Landmarks Commission's report of 2023 (order, materials, how many bays) and a photograph of November 2025
# (the round corner). Closed and empty: the scene shows it whole, with hardly a light. Brookline Avenue and Beacon
# Street follow the report; sizes are ESTIMATES. The outline and the storey lines are the generator's of before.
BU_BASE, BU_EAVE, BU_CROWN, BU_TOP = 8.9, 22.0, 23.0, 23.7
BU_RET = 3.6                                     # the four return bays beside the corner on either street
BU_ROWS = {3: (9.35, 12.2), 4: (13.3, 15.2), 5: (16.4, 18.3), 6: (19.75, 21.15)}


def buckminster(T, raw):
    LI, TR, BR, PB, CR = "trim_stone_c0b19b", "trim_stone_c0b19b", "brick_9c5a4a", "brick_e2dac8", "trim_stone_cfc2a6"
    SA = "painted_e4dbc4"
    ro = out(raw, OUT)
    f = Front([ro[i] for i in range(4, 19)] + [ro[0]])
    s0, s1 = f.cum[1], f.cum[-2]                               # where the corner begins and ends
    T.v.use = "site"                                           # an emptied house: the odd lamp
    pb, pk, pc = (s0 - 4 * BU_RET) / 9, (f.L - s1 - 4 * BU_RET) / 9, (s1 - s0) / 5
    bays = [(pb * (i + .5), "bow" if i in (0, 3, 5, 8) else "door" if i == 4 else "brook") for i in range(9)]
    bays += [(s0 - BU_RET * (3.5 - i), "bret") for i in range(4)]
    bays += [(s0 + pc * (i + .5), "entry" if i == 2 else "corner") for i in range(5)]
    bays += [(s1 + BU_RET * (i + .5), "ret") for i in range(4)]
    bays += [(s1 + 4 * BU_RET + pk * (i + .5), "porch" if i == 4 else "wide" if i in (0, 3, 5, 8) else "beacon") for i in range(9)]
    span = lambda c, w: (c - w / 2, c + w / 2)
    street = lambda k: k in ("corner", "ret", "wide", "beacon")
    # the base: grooved limestone on a smooth plinth round the corner and along Beacon Street, painted brick on Brookline Avenue
    S1, S2 = (2.1, 4.75), (5.95, 7.7)
    b1 = [span(c, 1.1 if k in ("corner", "ret") else 1.5) for c, k in bays if street(k)]
    b2 = [span(c, 1.7 if k == "wide" else 1.0) for c, k in bays if street(k) or k == "entry"]
    way = next(c for c, k in bays if k == "entry")
    w0, w1 = way - 2.5, way + 2.5                              # the wall is open here behind the entrance
    for a, b in ((s0, w0), (w1, f.L)):
        f.rect(T.mesh, "ashlar_large_c9ad99", a, b, -.2, 1.75, .06)
        f.lid(T.mesh, "ashlar_large_c9ad99", a, b, 1.75, 0, .06)
    for a, b in ((s0, w0), (w1, f.L)):                         # its foot and its moulded top
        f.box(T.far, "trim_stone_b3988a", a, b, -.2, .3, .06, .1, "ft")
        f.box(T.far, "trim_stone_d6bcaa", a, b, 1.62, 1.78, .06, .13, "ftb")
    f.end(T.mesh, "ashlar_large_c9ad99", s0, -.2, 1.75, 0, .06)
    hs = holes(T, f, LI, 1.75, BU_BASE, [(*S1, b1), (*S2, b2)], s0, w0, .2) + holes(T, f, LI, 4.75, BU_BASE, [(*S2, b2)], w0, w1, .2)
    hs += holes(T, f, LI, 1.75, BU_BASE, [(*S1, b1), (*S2, b2)], w1, f.L, .2)
    F.courses(T, f, "painted_857762", s0, f.L, 1.75, BU_BASE - .2, .62, hs + [(w0, w1, 0, 5.72)])
    hs += holes(T, f, PB, -.2, BU_BASE, [(1.6, 3.6, [span(c, 1.2) for c, k in bays if k in ("brook", "bret", "bow")]), (5.95, 7.7, [span(c, 1.1) for c, k in bays if k in ("brook", "bret")])], 0, s0, .2)
    for h in hs:
        tall = h[3] - h[2] > 2.2
        sash(T, f, h, .2, SA if h[2] > 5 else "painted_6a5b50", 1 if h[1] - h[0] < 1.6 else 2, (.5,), w=.07, rim=.08)
        if h[2] == S2[0] and h[0] > s0:
            path = F.arched(T, f, LI, h[0], h[1], h[3], .16 if h[1] - h[0] < 1.4 else .5, .2)
            F.over(T.far, f, path, TR, 0, .22, 0, .05)
            f.box(T.far, TR, h[0] - .15, h[1] + .15, h[2] - .14, h[2], 0, .12, "fblr")
        elif tall:                                             # little stone balusters at the foot of the tall windows
            f.box(T.far, TR, h[0], h[1], h[2] + .62, h[2] + .74, -.2, .06, "ftb")
            f.box(T.far, TR, h[0], h[1], h[2], h[2] + .08, -.2, .06, "ft")
            w = f.wall(h[0], h[1])
            n = 4 if w.L < 1.3 else 6
            for i in range(n):
                K.lathe(T.m, w, (w.L * (i + .5) / n, h[2] + .08, -.03), [(.05, 0), (.085, .16), (.05, .54)], TR, sides=5)
                f.rect(T.far, TR, h[0] + w.L * (i + .5) / n - .06, h[0] + w.L * (i + .5) / n + .06, h[2] + .08, h[2] + .62, -.06)
    # the brick above
    bow = [c for c, k in bays if k == "bow"]
    rows = []
    for j, (lo, hi) in BU_ROWS.items():
        wide = {3: 1.75, 4: 1.7, 5: 1.7, 6: 1.1}[j]
        rows.append((lo, hi, [span(c, wide if k in ("corner", "entry", "ret", "wide", "porch") else min(wide, 1.2)) for c, k in bays if k != "bow"]))
    up = holes(T, f, BR, BU_BASE, BU_EAVE, rows, 0, f.L, .16)
    for h in up:
        a, b, lo, hi = h
        j = next(k for k, v in BU_ROWS.items() if v[0] == lo)
        sash(T, f, h, .16, SA, 2 if b - a > 1.5 else 1, (.72, .36) if j == 3 else (.5,), w=.1, rim=.07, sides=False)
        dress = a > s0 or j < 6
        if j == 3 and a > s0:                                   # a stone case with its own little cornice
            for p, q in ((a - .3, a), (b, b + .3)):
                f.box(T.far, TR, p, q, lo - .2, hi + .1, 0, .09, "flr")
            f.rect(T.far, TR, a - .3, b + .3, hi + .06, hi + .45, .09)
            f.box(T.far, TR, a - .48, b + .48, hi + .45, hi + .68, 0, .3, "fblr")
        elif j < 6:
            f.box(T.far, TR, a - .16, b + .16, hi, hi + .34, 0, .05, "fb")
            f.box(T.far, TR, a - .1, b + .1, lo - .12, lo, 0, .09, "fb")
        elif a > s0:                                            # eared frames under the eaves
            K.frame(T.far, f.wall(a - .24, b + .24), TR, K.Rect(0, b - a + .48, lo - .16, hi + .26), K.Rect(.24, b - a + .24, lo, hi), .06, returns="")
            f.rect(T.far, TR, a - .38, b + .38, hi + .02, hi + .28, .065)
        else:
            f.box(T.far, TR, a - .1, b + .1, lo - .12, lo, 0, .09, "fb")
            f.box(T.far, TR, a - .14, b + .14, hi, hi + .26, 0, .05, "fb")
    for i, y in enumerate(sorted({h[2] for h in hs + up})):
        night(T, f, [h for h in hs + up if h[2] == y], -.2 if y < BU_BASE else -.16, i, "site", .4)
    # the bows on Brookline Avenue, second storey to eaves
    line = []
    for c in bow:
        g = bow_stack(T, f, c, 3.6, .75, [(5.0, BU_BASE, PB), (BU_BASE, BU_EAVE, BR)], [(5.95, 7.7)] + list(BU_ROWS.values()), SA, TR)
        line.append((c, g))
    # courses and the great cornice, which runs out round every bow
    path = [f.pts[0]]
    for c, g in line:
        path += g.pts
    path += f.pts[1:]
    P = Front(path)
    K.sweep(T.mesh, path, [(0, 0), (.13, .03), (.16, .28), (0, .34)], TR, BU_BASE - .2)
    c0 = next(s for s, p in zip(P.cum, P.pts) if math.dist(p, f.pts[1]) < 1e-6)
    P.box(T.mesh, TR, c0, P.L, 18.95, 19.22, 0, .12, "fbl")
    P.rect(T.mesh, CR, 0, P.L, BU_EAVE - .02, 22.75, .06)
    P.lid(T.mesh, CR, 0, P.L, BU_EAVE - .02, 0, .06, up=False)
    K.sweep(T.mesh, path, [(.06, 0), (.62, .04), (.72, .3), (.8, .45), (-.35, .55)], CR, 22.72, tops=True)
    n = round(P.L / .95)
    for i in range(n):
        s = P.L * (i + .5) / n
        P.box(T.far, CR, s - .13, s + .13, 22.05, 22.72, .06, .5, "flr")
        P.box(T.m, CR, s - .1, s + .1, 21.9, 22.05, .06, .24, "fblr")
    for i in range(round(P.L / 1.9)):                           # the knobs of the cresting; the corner lost its own in 1938
        s = 1.9 * (i + .5)
        if not c0 - 4 * BU_RET < s < P.L - (f.L - s1 - 4 * BU_RET):
            w = P.wall(s - .3, s + .3, .55)
            w.shape(T.far, CR, [(.12, 23.2), (.48, 23.2), (.42, 23.46), (.3, 23.6), (.18, 23.46)])
    # Beacon Street: a pavilion one bay wide at each end, edged with quoins, and the little balcony in the middle (photograph)
    a = s1 + 4 * BU_RET
    for c in (a + pk * .5, a + pk * 8.5):
        for side in (-1, 1):
            e = min(c + side * pk / 2, f.L - .02)
            for k in range(19):
                wide = .62 if k % 2 else .42
                y = BU_BASE + .16 + k * .515
                f.box(T.far, TR, e - wide if side > 0 else e, e if side > 0 else e + wide, y, y + .49, 0, .09, "flr")
    c = a + pk * 4.5
    f.box(T.mesh, TR, c - 1.25, c + 1.25, 16.0, 16.22, 0, .85, "flrtb")
    for x in (c - .8, c + .6):
        f.box(T.far, TR, x, x + .2, 15.5, 16.0, 0, .6, "flrb")
    f.box(T.far, "kit_iron", c - 1.2, c + 1.2, 17.05, 17.1, .74, .8, "ftb")
    for k in range(13):
        f.rect(T.far, "kit_iron", c - 1.2 + .2 * k - .015, c - 1.2 + .2 * k + .015, 16.22, 17.05, .77)
    f.box(T.far, TR, c - 1.25, c + 1.25, 18.5, 18.72, 0, .5, "flrtb")
    entrance(T, f, bays[15][0], TR)
    porch(T, f, next(c for c, k in bays if k == "porch"), TR, LI)
    c = next(c for c, k in bays if k == "door")                 # the old way in from Brookline Avenue: a brick arch, shut
    f.box(T.mesh, BR, c - 1.5, c + 1.5, -.2, 6.4, 0, .08, "flrt")
    f.rect(T.mesh, "glass_dark", c - .95, c + .95, .1, 4.6, .092)
    F.arched(T, f, BR, c - .95, c + .95, 4.6, .6, .01, o=.1)
    pair(T, f, c, .092, 0, 1.8, 2.4, "painted_6a5b50")
    f.box(T.far, "kit_lead", c - 1.1, c + 1.1, 2.75, 2.95, .08, .4, "ftblr")
    # the back: plain brick over two storeys of cement panels, small windows in the long wall
    for i in (0, 1, 2, 3):
        w = edge(ro, i)
        w.rect(T.mesh, "stucco_ceb99f", 0, w.L, -.2, BU_BASE)
        if i in (2, 3):
            plain_windows(T, w, "brick_9a5a48", BU_BASE, BU_CROWN, [BU_ROWS[j] for j in (4, 5, 6)] + [(9.6, 11.4)], .95, 4.4, 1.5, .12, SA, "site", 1, share=.4)
        else:
            w.rect(T.mesh, "brick_9a5a48", 0, w.L, BU_BASE, BU_CROWN)
        w.box(T.mesh, "brick_9a5a48", 0, w.L, BU_CROWN, BU_TOP - .4, -.3, 0, "ftk")
        for k in range(1, round(w.L / 1.22)):
            w.rect(T.m, "kit_mortar", 1.22 * k - .01, 1.22 * k + .01, 0, BU_BASE, .004)
    service(T, edge(ro, 2), 8.0)
    ring = G.oriented([ro[0], ro[1], ro[2], ro[3]] + path[:-1], True)
    T.mesh.flat("roof_dark", [ring], BU_CROWN, True)
    c = G.ring_centroid(raw)
    eu = unit(ro[18], ro[0])
    T.mesh.box("panel_8b9095", c, eu, 3.0, 2.0, BU_CROWN, BU_CROWN + 2.4, top_mat="roof_metal")
    T.ctx.record(raw, 0.0, BU_CROWN)
    return BU_TOP


def bow_stack(T, f, c, width, d, walls, floors, frame, trim, lintel=.3):
    """A stack of windows on a smooth curve of six facets, two one-over-one windows a storey."""
    h = width / 2
    pts = [f.at(c + h * x, d * o) for x, o in ((-1, 0), (-.86, .55), (-.5, .92), (0, 1.0), (.5, .92), (.86, .55), (1, 0))]
    g = Front(pts)
    for lo, hi, mat in walls:
        g.rect(T.mesh, mat, 0, g.L, lo, hi)
    T.mesh.flat(trim, [G.oriented(pts, True)], walls[0][0], False)
    g.box(T.far, trim, 0, g.L, walls[0][0], walls[0][0] + .3, 0, .07, "ft")
    m = g.L / 2
    for j, (lo, hi) in enumerate(floors):
        for s in (m - .78, m + .78):
            a, b = s - .5, s + .5
            g.rect(T.mesh, "glass_dark", a, b, lo, hi, .012)
            for p, q, y0, y1 in ((a - .08, a, lo - .06, hi + .06), (b, b + .08, lo - .06, hi + .06)):
                g.box(T.far, frame, p, q, y0, y1, 0, .09, "flr")
            for y in (lo - .04, (lo + hi) / 2, hi):
                g.rect(T.far, frame, a, b, y - .03, y + .05, .07)
        g.box(T.far, trim, m - 1.45, m + 1.45, hi + .08, hi + .08 + lintel, 0, .06, "fb")
        g.box(T.far, trim, m - 1.4, m + 1.4, lo - .2, lo - .07, 0, .1, "fb")
        night(T, g, [(m + s - .5, m + s + .5, lo, hi) for s in (-.78, .78)], .012, j + 1, None, .5)
    return g


def entrance(T, f, c, TR):
    """The dark two-storey surround of the way in at the round corner (photograph): two flat piers under a moulded top,
    in it a cream panel with a wide grid window between two narrow ones, a shallow hood, columns and a glazed pair."""
    DK, SA, L = "painted_6a5b50", "painted_e4dbc4", "painted_35312e"
    w = f.wall(c - 3.55, c + 3.55)
    # stands on the chord, so it is flat; its ends reach the bent wall
    bulge = max(0.0, max((f.at(c)[k] - (w.a[k] + w.b[k]) / 2) * w.n[k] for k in (0, 1)))
    off = sum((f.at(c)[k] - (w.a[k] + w.b[k]) / 2) * w.n[k] for k in (0, 1)) + .12
    g = Front([w.at(0, off), w.at(w.L, off)])
    W = g.L
    back = -(off + .4)
    pier, top = 1.05, 5.72
    for a, b in ((0, pier), (W - pier, W)):
        g.box(T.mesh, DK, a, b, -.2, 4.75, back, 0, "flr")
        q = K.Rect(a + .2, b - .2, .95, 4.4)                   # a sunk panel in a moulded rim
        g.rect(T.far, "painted_5a4c42", q.u0, q.u1, q.y0, q.y1, .008)
        K.frame(T.far, g.wall(0, W), "painted_7d6c60", q, q.grow(-.07), .035, 0, returns="")
        g.box(T.far, DK, a - .05, b + .05, -.2, .55, 0, .07, "flrt")
    g.box(T.mesh, DK, 0, W, 4.75, top - .2, back, .03, "flrb")
    g.box(T.mesh, DK, -.12, W + .12, top - .2, top, back, .24, "flrtb")
    g.box(T.far, DK, -.06, W + .06, 4.72, 4.86, -.3, .14, "ftblr")
    # the panel over the door
    a, b, o = pier, W - pier, -.12
    g.rect(T.mesh, SA, a, b, 2.95, 4.75, o)
    m = W / 2
    wins = ((m - 1.45, m + 1.45, 5, .26), (a + .2, m - 1.75, 1, .2), (m + 1.75, b - .2, 1, .2))
    for p, q, n, rise in wins:
        g.rect(T.mesh, "glass_dark", p, q, 3.1, 4.6, o + .012)
        F.arched(T, g, SA, p, q, 4.6, rise, .02, o=o + .03)
        for i in range(n + 1):
            x = p + (q - p) * i / n
            g.rect(T.far, SA, x - .03, x + .03, 3.1, 4.58 - (rise if i in (0, n) else 0), o + .04)
        for y in (3.1, 3.6, 4.1):
            g.rect(T.far, SA, p, q, y - .03, y + .03, o + .045)
    g.box(T.mesh, DK, a - .1, b + .1, 2.62, 2.95, o, .75, "ftblr")              # the shallow flat hood
    # the doors behind their columns
    d = back + .02
    deep = Front([g.at(a, d), g.at(b, d)])
    n = deep.L
    g.lid(T.mesh, L, a, b, 2.62, d, 0, up=False)
    deep.rect(T.mesh, L, 0, n, -.2, 2.95)
    for p, q in ((n / 2 - .95, n / 2 + .95), (n / 2 - 1.75, n / 2 - 1.12), (n / 2 + 1.12, n / 2 + 1.75)):
        deep.rect(T.mesh, "glass_dark", p, q, .25, 2.4, .012)
        for y in (.75, 1.25, 1.75):
            deep.rect(T.far, DK, p, q, y - .05, y + .05, .05)
    pair(T, deep, n / 2, .012, 0, 1.9, 2.4, DK)
    for x in (.24, .62, n - .62, n - .24):
        K.lathe(T.mesh, g.wall(a + x - .2, a + x + .2), (.2, -.2, -.22), [(.14, 0), (.14, 2.82)], DK, sides=8, back=True, caps=False)


def porch(T, f, c, TR, LI):
    """The hotel's own door on Beacon Street: an arch through both storeys of the base and a canopy on posts (report)."""
    DK = "painted_6a5b50"
    a, b = c - 1.3, c + 1.3
    f.box(T.mesh, TR, a - .55, b + .55, -.2, 8.35, 0, .14, "flrt")
    f.rect(T.mesh, "glass_dark", a, b, .1, 7.9, .152)
    F.arched(T, f, TR, a, b, 7.9, 1.2, .01, n=8, o=.17)
    f.box(T.far, TR, a - .75, b + .75, 8.3, 8.6, 0, .4, "fblrt")
    f.box(T.far, DK, a, b, 2.6, 3.3, .152, .24, "fb")
    pair(T, f, c, .152, 0, 1.8, 2.5, DK)
    for x in (a + .9, b - .9):
        f.rect(T.far, DK, x - .05, x + .05, 3.3, 7.6, .2)
    for y in (4.6, 5.9):
        f.rect(T.far, DK, a, b, y - .04, y + .04, .2)
    f.box(T.mesh, "kit_black", c - 2.2, c + 2.2, 2.95, 3.55, .35, 4.3, "flrtb")
    for p, q, y in ((c - 2.1, c + 2.1, 3.03),):
        f.box(T.far, "painted_e4dbc4", p, q, y, y + .44, 4.3, 4.315, "f")
    for s in (c - 2.0, c + 2.0):
        for o in (.55, 4.1):
            f.box(T.mesh, "kit_black", s - .06, s + .06, -.2, 2.95, o - .06, o + .06, "flrk")
        F.stop(T.ctx, f, s, 4.1, 2.95)


BUILDINGS = {WHOOP, B660, B654, B642, TOWER, BUCK}


def finish(mesh, b, ctx, vols, top):
    """Everything is drawn by build() already; the entry lets tools/check_closeup.py --area find the buildings."""
