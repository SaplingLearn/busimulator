"""The College of Arts and Sciences (705 to 725 Commonwealth Avenue) towards the avenue and Marsh Plaza: the tall
pointed bays of the front, the blank end wall with its one tall window, and the tower.

From photographs of 1956 and 2009 (the end wall, the tower) and of 2025 and 2026 (the front), only looked at:
refs/survey/realism/cas-castle-722.md. The widths come from the map's outline; heights are scaled from the
photographs against them and good to a metre or so. The front is built with the pieces of the Hayden Memorial
next to it (cas_hayden.py), which is of the same family. The back of the building is cas_hayden.py.
"""
import math
import types

from . import kit as K
from . import cas_hayden as H

G = None
LIME, TRIM, STEEL = H.LIME, H.TRIM, H.STEEL

# Walls by the edge of the outline: 20 the north block, 0 a step, 1 the tower's shaft, 2 its return, 3 the south
# block; 4 the long wing on the avenue, 5 a step, 6 the east wing, 7 its end.
OWN = (20, 0, 1, 2, 3, 4, 5, 6, 7)
BASE = 1.25                                             # the base course's top
ARCHES = 14.3, 1.9, 3.15, 2.2, 4                        # of a bay (cas_hayden.py, TALL): springing, rise, storey, glass, storeys
HALF, HEAD = 1.05, 16.9                                 # half a bay's clear width; where the wall over the arches begins
TOPS = 17.4, 19.9                                       # the wide windows over the arches
# The avenue: first bay and how many, one every PITCH; the small pointed doorway under a column of small windows; the
# bay with the main doorway. Mapped footways end on all three doorways; the pitch is an ESTIMATE from two photographs.
PITCH = 3.3
FRONTS = {4: (7.25, 16, 2.85, 7), 6: (5.6, 6, 1.45, None)}
SMALL = 17.7, 13.9, 10.2                                # heads of those small windows
GRILLE = .28, 1.0                                       # the basement's low windows
# The end wall
PLAZA_ARCH = 19.6, 1.1, 3.3, 2.3, 5                     # the tall window of the north block
COLUMN = .95, .6, 2.2, (19.3, 15.6, 11.9, 8.2, 4.5)     # the south block's one column: from the return, half width, height, heads
NORTH_TOP, SHOULDER = 22.8, 24.7


def close(mesh, b, ctx):
    """Every wall of OWN, in all three tiers (called by cas_hayden.py while it finishes the building)."""
    m, d = mesh.close, ctx.cas_walls
    edges = {e["i"]: e for e in d["edges"]}
    walls = [H._wall(edges[i]) for i in OWN]
    rng, gaps = K.rng(b, "cas_plaza"), {}
    for k, (i, w) in enumerate(zip(OWN, walls)):
        if i in FRONTS:
            gaps[k] = _front(mesh, ctx, d, rng, w, i)
        elif i == 20:
            _north_block(mesh, ctx, d, rng, w)
        else:
            w.rect(mesh, LIME, 0, w.L, -.2, d["y_roof"])
        if i == 3:
            _column(mesh, ctx, d, rng, w)
    H._base(mesh, m, H._runs(walls, gaps), h=BASE, d=.1)
    H._course(mesh, walls)
    # a flat band under the parapet, and the coping's moulding
    y = d["y_top"] - 1.3
    K.sweep(mesh.detail, walls, [(0, y), (.05, y + .04), (.05, y + .16), (0, y + .2)], TRIM, ends=False)
    y = d["y_top"] - .3
    K.sweep(m, walls, [(0, y - .2), (.03, y - .2), (.03, y - .15), (.07, y - .08), (.13, y - .03), (.13, y)], LIME, ends=False)
    _tower_close(mesh, ctx)


def _front(mesh, ctx, d, rng, w, i):
    """One wing on the avenue. Returns the gaps its doorways leave in the base course."""
    m, v = mesh.close, d["v"]
    first, n, small, main = FRONTS[i]
    mids = [first + PITCH * k for k in range(n)]
    doors = () if main is None else (mids[main],)
    H._tall_block(mesh, ctx, dict(d, y_arch=HEAD - .1), rng, w.out(-H.PIER), 0, w.L, HALF, mids, doors, True, ARCHES, False)
    w.rect(mesh, LIME, 0, w.L, HEAD, d["y_roof"])
    tops = [K.Rect(c - 1.0, c + 1.0, *TOPS) for c in mids]
    low = [K.Rect(c - 1.0, c + 1.0, *GRILLE) for c in mids if c not in doors]
    slim = [K.Rect(small - .45, small + .45, y - 1.9, y) for y in SMALL]
    K.cut(mesh, ctx, w, tops + low + slim)
    for r in tops:
        H._low_window(mesh, ctx, v, rng, w, r, .28, 5)
    for k, r in enumerate(slim):
        _slim(mesh, ctx, v, rng, w, r, 4 - k)
    gaps = [(small - .8, small + .8)] + [(r.u0, r.u1) for r in low]
    for r in low:                                       # wide low windows in the base, barred
        w.box(mesh, TRIM, r.u0 - .01, r.u1 + .01, -.2, r.y0, 0, .1, "ft")
        w.box(mesh, TRIM, r.u0 - .01, r.u1 + .01, r.y1, BASE, 0, .1, "ftb")
        back, _ = K.recess(mesh, w, r, .3, LIME, "glass_dark", floor=TRIM)
        K.frame(mesh.detail, back, STEEL, r, r.grow(-.06), .06)
        for k in range(1, 8):
            x = r.u0 + r.w * k / 8
            back.box(m, STEEL, x - .02, x + .02, r.y0, r.y1, 0, .05, "flr")
        back.box(m, STEEL, r.u0, r.u1, (r.y0 + r.y1) / 2 - .02, (r.y0 + r.y1) / 2 + .02, 0, .055, "ft")
    H._doorway(mesh, ctx, w, small, .8, 1.05, .45, plan="1" if i == 6 else "2", leaf=.91 if i == 6 else .72, side=.15 if i == 6 else 0, base=BASE)
    a, z = max(.12, small - 1.35), small + 1.35
    H._landing(mesh, w, a, z, (a + .1, z - .1))
    H._lamp(m, ctx, w, small + 1.15)
    if i == 6:
        K.numerals(m, w, small + 1.55, 1.95, "705", h=.18, mat="kit_bronze", o=.012, effort=2)
    K.bell_push(m, w, small + 1.15, 1.45, "kit_black", "reader")
    for c in doors:
        H._doorway(mesh, ctx, w, c, 1.05, 1.5, .45, base=BASE)
        H._landing(mesh, w, c - 1.7, c + 1.7, (c - 1.6, c + 1.6))
        for u in (c - 1.5, c + 1.5):
            H._lamp(m, ctx, w, u)
        K.numerals(m, w, c + 1.5, 1.95, "725", h=.18, mat="kit_bronze", o=.012, effort=2)
        K.intercom(m, w, c + 1.5, 1.45)
        gaps.append((c - 1.05, c + 1.05))
    if i == 4:
        K.sprinkler_connection(m, w.out(.1), mids[9] + PITCH / 2, .62)
        K.hose_bib(m, w.out(.1), mids[12] + PITCH / 2, .6)
    return gaps


def _slim(mesh, ctx, v, rng, w, r, floor):
    """A small steel window set back in plain stone."""
    m = mesh.close
    back, _ = K.recess(mesh, w, r, .22, LIME, None, floor=TRIM)
    H._pane(mesh, back, [(r.u0, r.y0), (r.u1, r.y0), (r.u1, r.y1), (r.u0, r.y1)], G.B_BLUEGLASS, (10, 42), H.CLEAR[1], rng.randrange(40))
    H._room(ctx, v, rng, back, r.grow(-.02), floor)
    K.frame(mesh.detail, back, STEEL, r, r.grow(-.05), .06)
    back.box(mesh.detail, STEEL, r.u0, r.u1, r.y0 + r.h * .66 - .03, r.y0 + r.h * .66 + .03, 0, .06, "f")
    for t in (1 / 3, 2 / 3):
        back.box(m, STEEL, r.u0 + r.w * t - .014, r.u0 + r.w * t + .014, r.y0, r.y1, 0, .045, "flr")
    for t in (.33,):
        back.box(m, STEEL, r.u0, r.u1, r.y0 + r.h * t - .014, r.y0 + r.h * t + .014, 0, .045, "ft")
    w.box(m, TRIM, r.u0 - .1, r.u1 + .1, r.y0 - .11, r.y0, 0, .06, "flrtb")


def _column(mesh, ctx, d, rng, w):
    """The south block: blank but for one column of windows close to the tower."""
    off, h, tall, heads = COLUMN
    rs = [K.Rect(off - h, off + h, y - tall, y) for y in heads]
    K.cut(mesh, ctx, w, rs)
    for k, r in enumerate(rs):
        _slim(mesh, ctx, d["v"], rng, w, r, 4 - k)


def _north_block(mesh, ctx, d, rng, w):
    """The north block: one tall pointed window between two slender shafts with pointed caps. What stands under the
    window could not be seen (NOT RESOLVED); the wall is left plain there."""
    c = w.L / 2
    H._tall_block(mesh, ctx, dict(d, y_arch=NORTH_TOP - 1.7), rng, w.out(-H.PIER), 0, w.L, 1.1, [c], (c,), True, PLAZA_ARCH, False)
    top = 6.9
    t = K.Wall(w.a, w.b, tops=True)
    for u in (c - 1.8, c + 1.8):
        w.box(mesh, LIME, u - .25, u + .25, -.2, top, 0, .3, "flr")
        for y in (H.SILL, top - .12):
            w.box(mesh.detail, TRIM, u - .3, u + .3, y, y + .14, 0, .36, "flrtb")
        tip, q = (u, top + 1.35, .1), [(u - .27, top, -.04), (u - .27, top, .33), (u + .27, top, .33), (u + .27, top, -.04)]
        for a, e in zip(q, q[1:]):
            t.face(mesh, TRIM, [a, e, tip])
        for s in (-1, 1):                               # its sunk faces
            w.box(mesh.close, LIME, u + s * .2 - .04, u + s * .2 + .04, 1.4, H.SILL - .1, .3, .34, "flrtb")


# ---- the tower ------------------------------------------------------------------------------------

STAGE, BAND, BELFRY, EAVE, TIP = 28.6, 29.3, 30.0, 33.5, 38.3
LANCET = .27, 25.2, 27.6, .5                            # of the square stage: half width, sill, springing, rise
PAIR = .34, .17, 30.1, 32.0, .3                         # of the belfry: from the axis, half width, sill, springing, rise
CORE = 1.55                                             # half the octagon's width
STEPS = ((3.92, .62, 29.6), (3.3, .5, 31.5), (2.68, .42, 33.4))       # the corner buttresses: how far out on the diagonal, half width, height


def main(mesh, b, ctx, spec, axis, y_top):
    """What stands over the roof: the raised north block, the shaft's shoulder, the tower: a square stage with one
    lancet a side, a band with three blank roundels, an eight-sided belfry with pairs of lancets, buttresses stepping
    in at the corners under small gables, a spire of plain courses. Returns the height of the tip."""
    d, y_roof = ctx.cas_walls, ctx.cas_walls["y_roof"]
    e = {e["i"]: H._wall(e) for e in d["edges"]}
    # the north block's parapet, a storey-high box as deep as the block looks from the roof's edge (ESTIMATE)
    _raised(mesh, e[20], 0, e[20].L, 5.2, y_top - .32, NORTH_TOP)
    for t in (.25, .75):
        p = e[20].at(e[20].L * t, -.16)
        _pinnacle(mesh, p, e[20].eu, .17, NORTH_TOP, 1.15)
    c = ctx.frame.to_local(*spec["ll"])
    L = math.hypot(*axis)
    eu = (axis[0] / L, axis[1] / L)
    ev = (-eu[1], eu[0])
    sq = lambda r: G.oriented([(c[0] + x * r * eu[0] + y * r * ev[0], c[1] + x * r * eu[1] + y * r * ev[1]) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], True)
    rot = math.atan2(eu[1], eu[0])
    octo = lambda r: [(c[0] + r / math.cos(math.pi / 8) * math.cos(rot + math.pi / 8 + k * math.pi / 4), c[1] + r / math.cos(math.pi / 8) * math.sin(rot + math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    h = spec["width"] / 2
    shaft, stage, belt = sq(h), sq(h - .16), sq(h - .06)
    # the shaft goes on over the coping up to its shoulder
    mesh.prism(LIME, sq(h + .005), y_roof - .1, SHOULDER - .95, top_mat=TRIM)
    mesh.prism(LIME, sq(h + .07), SHOULDER - .95, SHOULDER, top_mat=TRIM, bottom=True)
    t = types.SimpleNamespace(stage=[], belt=[], belfry=[], octo=octo, steps=[])
    for i in range(4):
        w = K.Wall(stage[i], stage[(i + 1) % 4], tops=True)
        t.stage.append(w)
        w.rect(mesh, LIME, 0, w.L, SHOULDER, STAGE)
        t.belt.append(K.Wall(belt[i], belt[(i + 1) % 4], tops=True))
    mesh.prism(LIME, belt, STAGE, BAND, top_mat=TRIM, bottom=True)
    ring = octo(CORE)
    for i in range(8):
        w = K.Wall(ring[i], ring[(i + 1) % 8], tops=True)
        w.rect(mesh, LIME, 0, w.L, BAND, EAVE)
        if i % 2:
            t.belfry.append(w)
    half, y0, spr, rise = LANCET
    for w in t.stage:
        hole = K.outline(K.Rect(w.L / 2 - half, w.L / 2 + half, y0, spr), "pointed", rise, 3)
        K.cut(mesh, ctx, w, [hole])
        K.recess(mesh, w, K.Rect(w.L / 2 - half, w.L / 2 + half, y0, spr), .25, LIME, "cas_void", "pointed", rise, floor=TRIM, n=3)
    off, half, y0, spr, rise = PAIR
    for w in t.belfry:
        rs = [K.Rect(w.L / 2 + s * off - half, w.L / 2 + s * off + half, y0, spr) for s in (-1, 1)]
        K.cut(mesh, ctx, w, [K.outline(r, "pointed", rise, 2) for r in rs])
        for r in rs:
            K.recess(mesh, w, r, .22, LIME, "cas_void", "pointed", rise, floor=TRIM, n=2)
    # the buttresses, on the diagonals
    for i in range(4):
        p = shaft[i]
        r = math.dist(p, c)
        out = ((p[0] - c[0]) / r, (p[1] - c[1]) / r)
        side = (-out[1], out[0])
        foot = SHOULDER
        for k, (reach, half, y) in enumerate(STEPS):
            f = K.Wall((c[0] + out[0] * reach - side[0] * half, c[1] + out[1] * reach - side[1] * half),
                       (c[0] + out[0] * reach + side[0] * half, c[1] + out[1] * reach + side[1] * half), tops=True)
            back, up = -(reach - 1.2), y + half * 1.9
            f.box(mesh, LIME, 0, 2 * half, foot, y, back, 0, "flr")
            f.shape(mesh, LIME, [(0, y), (2 * half, y), (half, up)], 0)
            f.face(mesh, TRIM, [(-.05, y - .08, .06), (half, up + .02, .06), (half, up + .02, back), (-.05, y - .08, back)])
            f.face(mesh, TRIM, [(half, up + .02, .06), (2 * half + .05, y - .08, .06), (2 * half + .05, y - .08, back), (half, up + .02, back)])
            t.steps.append((f, half, foot, y))
            foot = y - .4
    mesh.prism(TRIM, octo(CORE + .1), EAVE - .16, EAVE, top_mat=TRIM, bottom=True)
    mesh.pyramid(LIME, octo(CORE + .04), EAVE, TIP)
    K.lathe(mesh, K.at_point(c, tops=True), (0, TIP - .25, 0), [(.08, 0), (.1, .2), (0, .75)], TRIM, sides=5, back=True, caps=False)
    ctx.record(shaft, 0.0, EAVE)
    ctx.cas_tower = t
    return TIP + .5


def _raised(mesh, w, u0, u1, deep, y0, y1):
    """A raised piece of the parapet with its coping."""
    w.box(mesh, LIME, u0, u1, y0, y1 - .25, -deep, .005, "flrk")
    w.box(mesh, TRIM, u0 - .08, u1 + .08, y1 - .25, y1, -deep - .06, .09, "flrtbk")


def _pinnacle(mesh, p, eu, half, y, tall):
    mesh.box(TRIM, p, eu, half, half, y - .02, y + tall * .45, top_mat=TRIM)
    ring = K.ring(p, eu, half * 1.05, half * 1.05)
    mesh.pyramid(TRIM, G.oriented(ring, True), y + tall * .45, y + tall)


def _tower_close(mesh, ctx):
    """Labels over the lancets, the roundels, the panels of the buttresses, the courses of the spire."""
    t, m, far = ctx.cas_tower, mesh.close, mesh.detail
    half, y0, spr, rise = LANCET
    for w in t.stage:
        c = w.L / 2
        K.trim(far, w, [(c + half, y0)] + K.arch_points("pointed", c - half, c + half, spr, rise, 4) + [(c - half, y0)], [(.0, .0), (.02, .05), (.12, .05), (.16, 0)], TRIM, ends=False)
        w.box(far, TRIM, c - half - .15, c + half + .15, y0 - .12, y0, 0, .08, "flrtb")
    for w in t.belt:
        y = (STAGE + BAND) / 2
        for k in (-1, 0, 1):
            u = w.L / 2 + k * .85
            w.shape(far, "cas_joint", [(u, y - .22), (u + .22, y), (u, y + .22), (u - .22, y)], .012)
            K.trim(m, w, K.circle(u, y, .2, 10), [(-.03, .012), (-.02, .05), (.03, .05), (.04, 0)], TRIM, closed=True)
    off, half, y0, spr, rise = PAIR
    for w in t.belfry:
        for s in (-1, 1):
            c = w.L / 2 + s * off
            K.trim(far, w, [(c + half, y0)] + K.arch_points("pointed", c - half, c + half, spr, rise, 4) + [(c - half, y0)], [(0, 0), (.02, .04), (.09, .04), (.12, 0)], TRIM, ends=False)
        w.box(far, TRIM, .05, w.L - .05, y0 - .12, y0, 0, .07, "ftb")
    for f, half, foot, y in t.steps:
        f.box(far, TRIM, half - .07, half + .07, foot + .7, y - .1, 0, .08, "flrtb")
    for k in range(1, 9):
        g = k / 9
        K.sweep(far, t.octo((CORE + .04) * (1 - g)), [(0, -.02), (.05, 0), (.0, .12)], TRIM, y=EAVE + (TIP - EAVE) * g, closed=True, tops=True)
