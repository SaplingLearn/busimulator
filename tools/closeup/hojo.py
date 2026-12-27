"""The former motor hotel at 575 Commonwealth Avenue (way/316156067), its raised deck, its forecourt and the garage under it.

Levels, walls and columns come from src/hojo-data.js (tools/hojo_levels.mjs), which the player's feet and the
collision read too; here they are only drawn (the parked cars by
src/traffic.js, as every other). The building over them: five floors of rooms behind a pale concrete grid,
standing on columns; a full-height link, 5 m wide, to the school next door; a blank box on columns before the slab with the
covered drive under it; the lobby on the deck, under the slab. What was seen, read and estimated: refs/survey/hojo-decks-and-garage.md.
No name, number or sign. World metres in the data (x east, z south); plan points here are (x, -z).
"""
import math
import types

from . import fronts_kit as F, kit as K
from .kenmore import night
from .kenmore_front import Front
from .land import HOJO as D

G = None

GRID, BEAM, RIBS = "trim_concrete_c9c5b9", "trim_concrete_d6d3ca", "ribbed_b3a78f"
BOARDS, PANELS, COPING = "boards_ccc7ba", "precast_d2cdc0", "trim_concrete_dcd9d0"
GRANITE, FRAME, FLOOR, WALK = "granite_77736c", "painted_2b2d2f", "paving_c6c2b7", "paving_cfcbc0"
PLAIN = {n: tuple(int(n[-6:][k:k + 2], 16) for k in (0, 2, 4)) for n in (GRID, BEAM, RIBS, BOARDS, PANELS, COPING, GRANITE, FRAME, FLOOR, WALK)}
PLAIN.update({"glass_frosted": (176, 194, 192), "deck_ceiling": (186, 183, 174), "deck_wall": (168, 165, 156), "deck_floor": (128, 127, 122), "deck_ramp": (150, 148, 141),
              "deck_white": (214, 212, 202), "deck_panel": (166, 158, 138), "deck_granite": (112, 107, 99)})
# materials that begin with deck_ have a light of their own, day and night (src/building-surface.js): no daylight gets in there
PLAIN.update({"deck_concrete": (172, 169, 160), "deck_band": (112, 138, 132), "deck_band_up": (188, 160, 112), "deck_line": (222, 220, 210),
    "deck_lamp": (255, 250, 232), "deck_pipe": (148, 74, 62), "deck_conduit": (150, 152, 152), "deck_yellow": (232, 184, 44), "deck_black": (40, 40, 42),
    "deck_door": (124, 72, 54), "deck_drain": (48, 48, 50), "deck_stop": (196, 192, 180), "deck_sign": (58, 92, 138)})

OUT = .3                                                      # walls stand this far outside the map's outline, as everywhere
SOFFIT, Y0, STOREY, FLOORS, BAYS = 4.3, 5.0, 2.72, 5, 16
EAVE = Y0 + STOREY * FLOORS                                   # 18.6: the filed 60 ft
TOP = EAVE + .62
A, B, C, E = (690.7, 41.7), (756.3, 52.2), (753.5, 69.5), (687.9, 59.2)                       # the slab, the map's corners
LINK = [(689.7, 48.0), (686.9, 47.6), (686.1, 52.6), (688.9, 53.0)]                              # the last two but one lie on the neighbour's wall
FRONT = [(709.4, 64.0), (707.7, 74.8), (726.6, 77.8), (728.4, 66.9)]                             # the box before it
BOX_FOOT, BOX_TOP = 4.15, 8.7
U, V = (.98743, .15805), (-.15805, .98743)                  # along the slab, across it (towards the avenue)


def pt(p):
    return (p[0], -p[1])


def at(s, t):
    """The plan point s along the slab from its west end and t across from its back (world x, z)."""
    return (A[0] + U[0] * s + V[0] * t, A[1] + U[1] * s + V[1] * t)


def grown(ring, d=OUT):
    return G.offset_ring(G.oriented([pt(p) for p in ring], True), d)


def build(mesh, b, ctx, vols):
    v = max(vols, key=lambda q: q.top)
    v.style, v.use = "concrete", "dorm"
    T = types.SimpleNamespace(mesh=mesh, far=mesh.detail, m=mesh.close, ctx=ctx, b=b, v=v)
    slab(T)
    roof(T)
    front_box(T)
    lobby(T)
    grounds(T)
    garage(T)
    return EAVE + 3.1


# ---- the slab ---------------------------------------------------------------------------------------------

def slab(T):
    m, ctx = T.mesh, T.ctx
    body = grown([A, B, C, E])                               # counter-clockwise: every wall is body[i] -> body[i + 1]
    walls = [K.Wall(body[i], body[(i + 1) % 4]) for i in range(4)]
    m.flat("deck_ceiling", [body], SOFFIT, False)
    for w in walls:
        if w.L > 30:
            grid(T, w, south=w.n[1] < 0)
        else:
            end(T, w, east=w.n[0] > 0)
    # the link to the neighbour: from the garage to the roof; its west side stands behind the other's wall face
    link = grown(LINK)
    for i in range(4):
        w = K.Wall(link[i], link[(i + 1) % 4])
        if w.n[0] < -.9:
            continue
        if abs(w.n[0]) > .9:                                 # under the slab, towards the deck
            w.rect(m, BOARDS, 0, w.L, -1.7, SOFFIT)
            stair_door(T, w, w.L / 2, .92)
            stair_door(T, w, w.L / 2, floor_y(*w.at(w.L / 2)))
            continue
        a = w.L / 2
        w.rect(m, BOARDS, 0, a - .45, -1.7, TOP - .16)
        w.rect(m, BOARDS, a + .45, w.L, -1.7, TOP - .16)
        w.rect(m, BOARDS, a - .45, a + .45, -1.7, Y0 + .3)
        w.rect(m, BOARDS, a - .45, a + .45, EAVE - .4, TOP - .16)
        w.rect(m, "glass_dark", a - .45, a + .45, Y0 + .3, EAVE - .4, -.14)
        for k in range(1, FLOORS):
            w.box(T.far, GRID, a - .45, a + .45, Y0 + STOREY * k - .12, Y0 + STOREY * k + .12, -.14, -.01, "fb")
        K.glow(ctx, w, K.Rect(a - .4, a + .4, Y0 + .4, EAVE - .5), -.12, "lit_neutral", 16.4, 31.0)
    ctx.record(G.oriented([pt(p) for p in (A, B, C, E)], True), SOFFIT + .1, TOP)
    ctx.record(G.oriented([pt(p) for p in LINK], True), 0.0, TOP)


def end(T, w, east):
    """An end wall: white concrete, one dark strip of corridor windows in the middle (seen on the east end)."""
    m, a = T.mesh, w.L / 2
    f = Front([w.a, w.b])
    w.rect(m, BOARDS, 0, a - .8, SOFFIT, TOP - .16)
    w.rect(m, BOARDS, a + .8, w.L, SOFFIT, TOP - .16)
    w.rect(m, BOARDS, a - .8, a + .8, SOFFIT, Y0 + .4)
    w.rect(m, BOARDS, a - .8, a + .8, EAVE - .3, TOP - .16)
    w.rect(m, "glass_dark", a - .8, a + .8, Y0 + .4, EAVE - .3, -.18)
    for s in (a - .8, a + .8):
        f.end(T.far, BOARDS, s, Y0 + .4, EAVE - .3, -.18, 0, s < a)
    for k in range(FLOORS):
        y = Y0 + STOREY * k
        if k:
            w.box(T.far, GRID, a - .8, a + .8, y - .15, y + .15, -.18, -.02, "fbt")
        w.box(T.far, COPING, 0, w.L, y - .06, y + .06, 0, .03, "fbt")
        K.glow(T.ctx, w, K.Rect(a - .7, a + .7, max(y + .2, Y0 + .45), min(y + STOREY - .2, EAVE - .35)), -.16, "lit_neutral", 16.4, 31.0)


def grid(T, w, south):
    """Posts and floor edges, true depth; in each bay a ribbed panel with a light at one side and a narrow one at the other,
    here and there a balcony with a solid white front; the top row all glass."""
    m, L, n, deep = T.mesh, w.L, BAYS, .42
    f, p, ys = Front([w.a, w.b]), L / BAYS, [Y0 + STOREY * k for k in range(FLOORS + 1)]
    w.rect(m, "glass_dark", 0, L, Y0, EAVE, -deep)
    w.box(m, BEAM, 0, L, SOFFIT, Y0 + .12, -deep, .1, "fbt")                                 # the deep beam over the deck
    for k, y in enumerate(ys[1:], 1):
        w.box(m, GRID, 0, L, y - .22 if k < FLOORS else y - .2, y + .12 if k < FLOORS else TOP - .16, -deep, -.03, "fb" + ("t" if k < 3 else ""))
    for i in range(n + 1):
        x = min(max(p * i, .17), L - .17)
        w.box(m, GRID, x - .17, x + .17, Y0 + .12, TOP - .16, -deep, .05, "flr")
    r = K.rng(T.b, "grid" + str(south))
    o, wins = -deep + .05, {}
    for k in range(FLOORS - 1):
        open_ = set()
        while len(open_) < (3 if south else 2):
            i = r.randrange(1, n - 1)
            if not {i - 1, i, i + 1} & open_:
                open_.add(i)
        for i in range(n):
            a, b, y, z = p * i + .17, p * (i + 1) - .17, ys[k] + .12, ys[k + 1] - .22
            if i in open_:
                w.box(m, BEAM, a - .12, b + .12, y - .16, y + .95, -.1, .62, "flrtb")
                w.rect(T.far, "painted_2b2d2f", a, b, y + .95, z, -deep + .02)                 # it is dark behind it
                w.rect(T.far, "glass_dark", a + .5, b - .5, y + .95, z - .1, -deep + .03)
                wins.setdefault(k, []).append((a + .5, b - .5, y + .95, z - .1))
                continue
            left = (i + k) % 3 != 0
            c, d = (a + 1.2, b - .5) if left else (a + .5, b - 1.2)
            w.box(m, RIBS, c, d, y, z, -deep, -deep + .16, "f")
            for s, e in ((c, "l"), (d, "r")):
                w.box(T.far, RIBS, s, s + .001, y, z, -deep, -deep + .16, e)
            if k < 2:                                                                        # near the eye the ribs are bars
                q = max(4, round((d - c) / .24))
                for j in range(q):
                    s = c + (d - c) * (j + .5) / q
                    w.box(T.m, RIBS, s - .045, s + .045, y, z, -deep + .16, -deep + .2, "flr")
            wins.setdefault(k, []).append((a, c, y, z) if left else (d, b, y, z))
    k = FLOORS - 1
    wins[k] = [(p * i + .17, p * (i + 1) - .17, ys[k] + .12, EAVE - .2) for i in range(n)]
    for k, hs in wins.items():
        for a, b, y, z in hs:
            if k == FLOORS - 1:
                for x in (a + (b - a) * .25, a + (b - a) * .75):
                    w.rect(T.far, FRAME, x - .03, x + .03, y, z, o)
            w.rect(T.far, FRAME, a, b, y + (z - y) * .32, y + (z - y) * .32 + .05, o)
        night(T, f, hs, -deep + .03, k + 2, "dorm", .9)
    # round lamps in the ceiling behind the beam (seen)
    F.can_lamps(m, T.ctx, w, [(p * (2 * i + 1), -1.5) for i in range(n // 2)], SOFFIT - .02, r=.17, h=.05, mat="kit_alum")


def roof(T):
    m = T.mesh
    link = grown(LINK)
    G.photonics_metcalf_hojo_parapet(m, grown([A, B, C, E]), EAVE, TOP, GRID, COPING, roof="roof_light", walls=())
    G.photonics_metcalf_hojo_parapet(m, link, EAVE, TOP, BOARDS, COPING, roof="roof_light", walls=())
    # the glazed room at the east end and the plant beside it (seen from the avenue; sizes by eye)
    ring = [pt(at(*q)) for q in ((50.5, 5.0), (62.5, 5.0), (62.5, 13.2), (50.5, 13.2))]
    ring = G.oriented(ring, True)
    for i in range(4):
        w = K.Wall(ring[i], ring[(i + 1) % 4])
        w.rect(m, GRID, 0, w.L, EAVE, EAVE + .8)
        w.rect(m, "glass_dark", 0, w.L, EAVE + .8, EAVE + 2.75, -.05)
        n = max(2, round(w.L / 1.9))
        for k in range(n + 1):
            x = min(max(w.L * k / n, .06), w.L - .06)
            w.box(T.far, BEAM, x - .06, x + .06, EAVE + .8, EAVE + 2.75, -.05, .02, "flr")
        K.glow(T.ctx, w, K.Rect(.2, w.L - .2, EAVE + .9, EAVE + 2.6), -.02, "lit_warm", 16.5, 24.4)
    lid = G.offset_ring(ring, .5)
    m.prism(COPING, lid, EAVE + 2.75, EAVE + 3.05, "roof_light", bottom=True)
    c = lambda s, t: pt(at(s, t))
    m.box("mech", c(44.5, 9.0), (U[0], -U[1]), 3.4, 2.6, EAVE, EAVE + 2.3, top_mat="roof_metal")
    m.box(GRID, c(28.8, 8.6), (U[0], -U[1]), 3.1, 2.5, EAVE, EAVE + 2.7, top_mat="roof_dark")    # over the lifts (ESTIMATE)
    m.box("mech", c(12.0, 10.4), (U[0], -U[1]), 1.6, 1.1, EAVE, EAVE + 1.2, top_mat="roof_metal")


# ---- the box before the slab ----------------------------------------------------------------------------------

def front_box(T):
    """Blank pale panels with a slot, on columns; its roof edge rises from the west to the east (seen)."""
    m, ctx = T.mesh, T.ctx
    ring = grown(FRONT)
    m.flat("deck_ceiling", [ring], BOX_FOOT, False)
    edge = lambda p: BOX_TOP + .35 + 1.35 * max(0.0, min(1.0, (p[0] - 707.4) / 21.3))         # how high the roof's edge stands there
    inner = G.offset_ring(ring, -.3)
    n = len(ring)
    for i in range(n):
        w, k = K.Wall(ring[i], ring[(i + 1) % n]), (i + 1) % n
        h0, h1 = edge(ring[i]), edge(ring[k])
        top = lambda u: h0 + (h1 - h0) * u / w.L
        q, r = K.Wall(inner[i], inner[k]), K.Wall(ring[i], ring[k])
        m.face(COPING, [r.P(0, h0), r.P(r.L, h1), q.P(q.L, h1), q.P(0, h0)])
        q.face(m, PANELS, [(q.L, BOX_TOP, 0), (0, BOX_TOP, 0), (0, h0, 0), (q.L, h1, 0)])
        if w.n[1] > .5:                                                                         # against the slab: only what looks over it
            w.face(m, PANELS, [(0, BOX_FOOT, 0), (w.L, BOX_FOOT, 0), (w.L, h1, 0), (0, h0, 0)])
            continue
        street = w.n[1] < -.5
        slots = [(w.L * .3, w.L * .3 + .9)] if street else [(w.L * .55, w.L * .55 + .8)]
        s = 0.0
        for a, c in slots + [(w.L, w.L)]:
            w.face(m, PANELS, [(s, BOX_FOOT, 0), (a, BOX_FOOT, 0), (a, top(a), 0), (s, top(s), 0)])
            s = c
        f = Front([w.a, w.b])
        for a, c in slots:
            z = min(top(a), top(c)) - .5
            w.rect(m, "glass_dark", a, c, BOX_FOOT + .5, z, -.25)
            w.rect(m, PANELS, a, c, BOX_FOOT, BOX_FOOT + .5)
            w.face(m, PANELS, [(a, z, 0), (c, z, 0), (c, top(c), 0), (a, top(a), 0)])
            f.end(m, PANELS, a, BOX_FOOT + .5, z, -.25, 0, True)
            f.end(m, PANELS, c, BOX_FOOT + .5, z, -.25, 0)
            f.lid(m, PANELS, a, c, BOX_FOOT + .5, -.25, 0)
            for y in (BOX_FOOT + 1.9, BOX_FOOT + 3.2):
                w.box(T.far, FRAME, a, c, y - .04, y + .04, -.25, -.18, "ftb")
            K.glow(ctx, w, K.Rect(a + .05, c - .05, BOX_FOOT + .55, z - .05), -.22, "lit_soft", 16.0, 25.0)
        w.box(m, BEAM, -.08, w.L + .08, BOX_FOOT - .02, BOX_FOOT + .42, -.3, .09, "fbt")
        w.face(T.far, COPING, [(-.06, h0 - .16, .06), (w.L + .06, h1 - .16, .06), (w.L + .06, h1, .06), (-.06, h0, .06)])
    m.flat("roof_gravel", [inner], BOX_TOP, True)
    ctx.record(G.oriented([pt(p) for p in FRONT], True), BOX_FOOT + .27, BOX_TOP + 1.0)
    # square flat lamps over the covered drive and the cars
    w = K.Wall(pt((709.2, 68.5)), pt((727.8, 71.5)))
    for o in (2.2, -3.4):
        for k in range(4):
            K.downlight(T.m, w, w.L * (k + .5) / 4, o, BOX_FOOT, .2, ctx=ctx)


# ---- the lobby -------------------------------------------------------------------------------------------------

def lobby(T):
    """On the deck under the slab, where the covered drive passes: frosted glass between the columns with dark uprights (seen), in the
    middle the way in: a granite frame 0.9 m deep before the glass, under a slab that carries on over the drive (ESTIMATE)."""
    m, ctx, y = T.mesh, T.ctx, D["deck"]
    ring = G.oriented([pt(p) for p in D["lobby"]], True)
    for i in range(4):
        w = K.Wall(ring[i], ring[(i + 1) % 4])
        if w.n[1] > -.5:                                                                        # sides and back: panels under the deck's lamps
            w.rect(m, "deck_panel", 0, w.L, y, SOFFIT)
            w.box(T.far, "deck_wall", 0, w.L, y, y + .16, 0, .03, "ft")
            for k in range(1, round(w.L / 2.4)):
                x = w.L * k / round(w.L / 2.4)
                w.rect(T.m, "deck_wall", x - .012, x + .012, y + .16, SOFFIT, .006)
            if w.L < 12:
                stair_door(T, w, w.L * .4, y)
            continue
        L, c = w.L, w.L / 2
        w.box(m, GRANITE, 0, L, y, y + .3, 0, .12, "ft")
        w.rect(m, "glass_frosted", 0, L, y + .3, SOFFIT, .02)
        # the frame round the doors, its walls clad, its ceiling with lamps
        a, b, h, o = c - 3.0, c + 3.0, y + 2.95, .95
        for s0, s1 in ((a - .55, a), (b, b + .55)):
            w.box(m, GRANITE, s0, s1, y, h + .5, .02, o, "flr")
        w.box(m, BEAM, a - .9, b + .9, h, h + .34, .02, 3.1, "flrbt")
        w.box(T.far, FRAME, a - .9, b + .9, h + .28, h + .36, 3.1, 3.13, "ftb")
        for u in (a + .9, c, b - .9):
            for q in (.75, 2.2):
                K.downlight(T.m, w, u, q, h, .11, ctx=ctx)
        w.rect(m, "glass_dark", a, b, y, h, .06)
        door = F.entrance(m, ctx, w.out(.07), c, "22", "doors", y, .92, 2.2, transom=.62, mat="kit_alum", lit="lit_warm", hours=(15.4, 31.0))
        F.lobby_front(m, ctx, w.out(.06), [(a + .02, door.u0 - .02, 1), (door.u1 + .02, b - .02, 1)], y, h, mat="kit_alum")
        for s0, s1 in ((.05, a - .6), (b + .6, L - .05)):
            n = max(2, round((s1 - s0) / 1.15))
            F.lobby_front(m, ctx, w.out(.02), [(s0, s1, n)], y + .3, SOFFIT, bars=(y + 2.35,), mat=FRAME)
            for k in range(n + 1):
                x = s0 + (s1 - s0) * k / n
                w.box(T.far, FRAME, x - .035, x + .035, y + .3, SOFFIT, .02, .11, "flr")
            K.glow(ctx, w, K.Rect(s0, s1, y + .34, SOFFIT - .05), .03, "lit_soft", 15.4, 31.0)
        w.face(T.m, "deck_granite", [(a, y + .012, .1), (a, y + .012, 2.9), (b, y + .012, 2.9), (b, y + .012, .1)])   # the paving before the doors


def stair_door(T, w, u, y):
    w.rect(T.far, "deck_white", u - .58, u + .58, y, y + 2.12, .015)
    w.rect(T.far, "deck_door", u - .46, u + .46, y, y + 2.02, .025)
    w.box(T.m, "deck_conduit", u + .3, u + .36, y + .92, y + 1.06, .025, .09, "flrtb")
    w.box(T.far, "deck_lamp", u - .3, u + .3, y + 2.22, y + 2.32, 0, .08, "flrtb")


# ---- deck, drives, steps, ramps, walls -----------------------------------------------------------------------------

def up(m, mat, pts):
    """A piece one walks on, from (x, z, y) points in any order of turning."""
    q = [(p[0], p[2], p[1]) for p in pts]
    a = sum(q[i - 1][0] * q[i][2] - q[i][0] * q[i - 1][2] for i in range(len(q)))
    m.face(mat, q[::-1] if a > 0 else q)


def floor_y(e, n):
    a, b, c = D["floor"]
    return a * e - b * n + c


def grounds(T):
    m = T.mesh
    for name, ring, _ in D["upper"]:
        if name == "deck":
            m.flat(FLOOR, [G.oriented([pt(p) for p in ring], True)], D["deck"], True)
    for p, q, r, o in D["drives"].values():                                                          # top, top, foot, foot; in strips, each nearly level
        side = lambda t, k: (p[k] + (o[k] - p[k]) * t, q[k] + (r[k] - q[k]) * t)
        for i in range(4):
            t, v = i / 4, (i + 1) / 4
            (x0, x1), (z0, z1), (x2, x3), (z2, z3) = side(t, 0), side(t, 1), side(v, 0), side(v, 1)
            up(m, WALK, [(x0, z0, D["deck"] * (1 - t)), (x1, z1, D["deck"] * (1 - t)), (x3, z3, D["deck"] * (1 - v)), (x2, z2, D["deck"] * (1 - v))])
    steps(T)
    for w in D["walls"]:
        if w["l"] and w["k"] != "portal":
            wall(T, w)
    for k in ("west", "east"):                                                                    # the roadway of the two curved ramps, and a grated drain at its foot
        st = D["ramps"][k]
        for s, t in zip(st, st[1:]):
            q = [(s[0], s[1], s[4]), (s[2], s[3], s[4]), (t[2], t[3], t[4]), (t[0], t[1], t[4])]
            up(m, WALK, [q[0], q[1], q[3]])
            up(m, WALK, [q[1], q[2], q[3]])
        s, t = st[-1], st[-2]
        w = K.Wall(pt((s[0], s[1])), pt((s[2], s[3])), n=(t[0] - s[0], s[1] - t[1]))
        w.face(T.m, "deck_drain", [(.2, s[4] + .014, .1), (.2, s[4] + .06, .42), (w.L - .2, s[4] + .06, .42), (w.L - .2, s[4] + .014, .1)])
        # the doorway: the deck's edge over it, a height bar on two chains, a guard at each jamb
        w.box(m, BEAM, -.1, w.L + .1, D["soffit"], D["deck"] + .72, -.12, .14, "fbt")
        w.rect(m, BEAM, -.1, w.L + .1, D["soffit"], D["deck"] + .72, -.12)
        w.box(T.far, "kit_alum", 0, w.L, D["deck"] + .98, D["deck"] + 1.04, -.03, .03, "fktb")
        for i in range(5):
            u0, u1 = .3 + (w.L - .6) * i / 5, .3 + (w.L - .6) * (i + 1) / 5
            w.box(T.far, "deck_yellow" if i % 2 == 0 else "deck_black", u0, u1, D["soffit"] - .1, D["soffit"] - .02, .5, .58, "fktb")
        for u in (.8, w.L - .8):
            w.box(T.m, "deck_conduit", u - .012, u + .012, D["soffit"] - .02, D["soffit"] + .2, .52, .545, "flr")
        for u in (.1, w.L - .1):
            w.box(T.far, "deck_yellow", u - .12, u + .12, s[4], s[4] + 1.0, .02, .2, "flrt")
            w.box(T.m, "deck_black", u - .125, u + .125, s[4] + .4, s[4] + .6, .02, .205, "flrt")
    # over the alley: a steel rail on the low wall (its kind NOT RESOLVED)
    g = next(w for w in D["walls"] if w["k"] == "guard")["p"]
    w = K.Wall(pt(g[1]), pt(g[0]))
    y = D["deck"] + .72
    for z in (y + .3,):
        w.box(T.far, "kit_steel", 0, w.L, z, z + .05, -.025, .025, "fktb")
    for k in range(round(w.L / 2.4) + 1):
        u = min(max(.05, 2.4 * k), w.L - .05)
        w.box(T.far, "kit_steel", u - .025, u + .025, y, y + .3, -.025, .025, "fklr")
    w.box(m, BEAM, 0, w.L, D["soffit"] - .16, D["deck"] + .02, -.13, .2, "fbt")                      # the deck's edge beam
    n = round(w.L / 3.3)
    for k in range(1, n):                                                                          # joints in the wall, streaks come from the shader
        w.rect(T.far, "deck_drain", w.L * k / n - .012, w.L * k / n + .012, D["deck"] + .02, y, .124)
    # stall lines on the deck, slanted along the alley, straight under the slab
    for i in range(25):
        s = .55 + i * 2.72
        line(T, at(s + 1.35, -5.6), at(s - 1.25, -10.7), D["deck"], "deck_line")
    for i in range(17):
        s = .64 + 2.72 * i + 17 * 1.0
        if s > 43.8:
            line(T, at(s, 3.2), at(s, 7.9), D["deck"], "deck_line")
            line(T, at(s, 9.1), at(s, 13.7), D["deck"], "deck_line")


def line(T, p, q, y, mat, w=.05):
    dx, dz = q[0] - p[0], q[1] - p[1]
    L = math.hypot(dx, dz)
    nx, nz = -dz / L * w, dx / L * w
    up(T.far, mat, [(p[0] + nx, p[1] + nz, y + .014), (q[0] + nx, q[1] + nz, y + .014), (q[0] - nx, q[1] - nz, y + .014), (p[0] - nx, p[1] - nz, y + .014)])


def steps(T):
    a, b, c, d = D["steps"]                                                                       # a b at the deck, c d on the sidewalk
    n, y, m = 6, D["deck"], T.mesh
    w = K.Wall(pt(d), pt(c), n=(c[0] - b[0], b[1] - c[1]))
    run = math.dist(b, c)
    for k in range(n):
        w.box(m, WALK, 0, w.L, -.2 if not k else y * k / n - .02, y * (k + 1) / n, -run - .05, -run * k / n, "ft")
        w.rect(T.m, COPING, 0, w.L, y * (k + 1) / n - .05, y * (k + 1) / n, -run * k / n + .006)
    for u in (.12, w.L - .12):
        K.pipe_rail(T.m, w, [(u, y, -run - .5), (u, y, -run), (u, y / n, -.1), (u, 0, .25)], .9, rails=1, mat="kit_steel", r=.021, every=1.1, effort=1)


def wall(T, w):
    """A low wall along its line: both faces, a coping, its ends; foot and top follow the points."""
    m, p, y, t = T.mesh, [pt(q) for q in w["p"]], w["y"], w["t"]
    f = Front(p)                                                                                  # outside on the right
    n = len(p)
    r = [f.at(f.cum[i], t) for i in range(n)]
    l = [f.at(f.cum[i], -t) for i in range(n)]
    P = lambda q, h: (q[0], h, -q[1])
    for i in range(n - 1):
        j = i + 1
        m.face(BOARDS, [P(r[i], y[i][0]), P(r[j], y[j][0]), P(r[j], y[j][1]), P(r[i], y[i][1])])
        m.face(BOARDS, [P(l[j], y[j][0]), P(l[i], y[i][0]), P(l[i], y[i][1]), P(l[j], y[j][1])])
        c = [f.at(f.cum[k], s * (t + .03)) for k in (i, j) for s in (1, -1)]
        h0, h1 = y[i][1] + .05, y[j][1] + .05
        m.face(COPING, [P(c[0], h0), P(c[2], h1), P(c[3], h1), P(c[1], h0)])
        T.far.face(COPING, [P(c[0], h0 - .09), P(c[2], h1 - .09), P(c[2], h1), P(c[0], h0)])
        T.far.face(COPING, [P(c[3], h1 - .09), P(c[1], h0 - .09), P(c[1], h0), P(c[3], h1)])
    for i, a, b in ((0, l[0], r[0]), (n - 1, r[-1], l[-1])):
        m.face(BOARDS, [P(a, y[i][0]), P(b, y[i][0]), P(b, y[i][1] + .05), P(a, y[i][1] + .05)])


# ---- below, and what carries it all ----------------------------------------------------------------------------------

def garage(T):
    m, top = T.mesh, D["soffit"]
    ring = G.oriented([pt(p) for p in D["garage"]], True)
    m.flat("deck_ceiling", [ring], top, False)
    fa, fb, fc = D["floor"]
    for c in D["cells"]:
        if c[0] == 1 and abs(c[7] - fa) + abs(c[8] - fb) < 1e-6:
            up(m, "deck_floor", [(c[i], c[i + 1], fa * c[i] + fb * c[i + 1] + fc) for i in (1, 3, 5)])
    middle = pt(at(33, 4))
    for w in D["walls"]:
        if w["k"] == "earth":                                                                   # seen from inside only
            for p, q in zip(w["p"], w["p"][1:]):
                a = K.Wall(pt(p), pt(q), n=(middle[0] - p[0], middle[1] + p[1]))
                a.rect(m, "deck_wall", 0, a.L, -1.75, top, .02)
                if a.L > 9:
                    a.rect(T.far, "deck_white", 0, a.L, -1.45, -.35, .03)
                    a.rect(T.far, "deck_band", 0, a.L, -.35, -.22, .032)
        elif w["k"] == "sill":
            (p, q), y = w["p"], w["y"][0]
            a = K.Wall(pt(q), pt(p))
            a.box(m, BOARDS, 0, a.L, y[0], y[1], -.1, .1, "ft")
            a.box(m, "deck_wall", 0, a.L, y[0], y[1], -.1, .1, "k")
    eu = (U[0], -U[1])
    for x, z, h, foot, head in D["columns"]:
        c, lift = pt((x, z)), foot < 0
        q = K.at_point(c, eu)
        if lift:
            m.box("deck_wall", c, eu, h, h, foot, top)
            q.box(T.far, "deck_white", -h - .01, h + .01, foot + .2, foot + 1.25, -h - .01, h + .01, "fklr")
            q.box(T.m, "deck_band", -h - .015, h + .015, foot + 1.25, foot + 1.37, -h - .015, h + .015, "fklr")
        if head > top + 1:
            m.box(GRID, c, eu, h, h, D["deck"], head)
            q.box(T.far, "deck_yellow", -h - .012, h + .012, D["deck"], D["deck"] + .8, -h - .012, h + .012, "fklr")
            q.box(T.m, "deck_black", -h - .02, h + .02, D["deck"] + .3, D["deck"] + .48, -h - .02, h + .02, "fklr")
    for t in (.45, 9.2):                                                                             # beams on the column rows, a pipe, lamps
        w = K.Wall(pt(at(.4, t)), pt(at(65.6, t)))
        w.box(T.far, "deck_ceiling", 0, w.L, top - .16, top, -.22, .22, "fkb")
    w = K.Wall(pt(at(.4, 0)), pt(at(65.6, 0)))                                                      # its outside looks to the avenue
    for o, r, mat in ((3.1, .055, "deck_pipe"), (6.6, .035, "deck_conduit")):
        w.box(T.far, mat, 0, w.L, top - .1 - 2 * r, top - .1, o - r, o + r, "fkb")
    for t, y, n in ((-5.2, top, 12), (4.6, top, 12), (13.0, top, 12), (4.6, SOFFIT, 11), (12.6, SOFFIT, 11)):
        for k in range(n):
            s = w.L * (k + .5) / n
            if y > 1 and t > 8 and 15.5 < s < 42.5 or t == 4.6 and 21 < s < 36 or t == 13.0 and s < 3:
                continue
            w.box(T.far, "deck_lamp", s - .62, s + .62, y - .1, y - .03, t - .08, t + .08, "fkblr")
    q = G.oriented([pt(p) for p in D["blocks"]["lifts"]], True)
    for i in range(4):
        w = K.Wall(q[i], q[(i + 1) % 4])
        w.rect(m, "deck_panel", 0, w.L, -1.7, top)
        w.rect(m, "deck_panel", 0, w.L, D["deck"], SOFFIT)
        if w.n[1] > .5:                                                                          # towards the alley: two lifts and a stair on both levels
            for y in (floor_y(*w.at(w.L / 2)), D["deck"]):
                stair_door(T, w, 2.0, y)
                if y > 0:
                    for u in (6.0, 8.6):
                        w.rect(T.far, "deck_white", u - .75, u + .75, y, y + 2.25, .015)
                        w.rect(T.far, "deck_conduit", u - .6, u + .6, y, y + 2.12, .03)
                        w.rect(T.m, "deck_drain", u - .008, u + .008, y, y + 2.12, .036)
    for i in range(24):                                                                          # stalls below
        s = .54 + i * 2.72
        line(T, at(s, -5.2), at(s, -9.9), floor_at(s, -7.6), "deck_line")
        if 8 < s < 59:
            line(T, at(s, 11.6), at(s, 16.2), floor_at(s, 14), "deck_line")


def floor_at(s, t):
    x, z = at(s, t)
    return floor_y(x, -z) + .004

