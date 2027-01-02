"""The College of Arts and Sciences (705 to 725 Commonwealth Avenue): the tall bays of the avenue and of the
back, the doorways, the blank end wall on Marsh Plaza with its one tall window, and the tower.

From photographs of 1956 and 2009 (the end wall, the tower) and of 2023 to 2026 (the front and the back), only
looked at: refs/survey/realism/cas-castle-722.md. The widths come from the map's outline; the heights of the front
were worked out from two photographs against surveyed lamp posts and are good to about 5 %. The building is put
together from the pieces of the Hayden Memorial next to it (cas_hayden.py), which is of the same family.

Its floors, over the pavement (from those heights): the basement about -1.8, then 2.05, 5.9, 9.8, 13.6 and 17.5, roof 20.6.
"""
import math
import types

from . import kit as K
from . import cas_hayden as H

G = None
LIME, TRIM, STEEL = H.LIME, H.TRIM, H.STEEL

# Walls by the edge of the outline: 9 to 18 the back, from Hayden to the cloister; 19 over the cloister, 20 the north
# block, 0 a step, 1 the tower's shaft, 2 its return, 3 the south block; 4 the long wing on the avenue, 5 a step, 6 the
# east wing, 7 its end.
OWN = (*range(9, 21), 0, 1, 2, 3, 4, 5, 6, 7)
FLOORS = 0.0, 2.05, 5.9, 9.76, 13.62, 17.48, 20.6       # for the inside (tools/interiors/facades.json); the first is the pavement, not a floor
BASE = 2.04                                             # the base course's top
SILL, GROUND = 6.7, (2.97, 5.35)                        # the string course under the tall bays; the windows of the first floor
ARCHES = 16.2, 1.25, 3.86, 2.65, 3, SILL, GROUND, .95   # of a bay (cas_hayden.py, TALL): springing, rise, storey, glass, storeys
HALF, HEAD = 1.05, 17.7                                 # half a bay's clear width; where the wall over the arches begins
TOPS = 18.25, 20.15                                     # the windows over the arches
GRILLE = .5, 1.5                                        # the basement's low windows
PITCH = 3.3
# The avenue. Wall 4: sixteen equal bays (ESTIMATE from two photographs). Wall 6, as SEEN from the east: three bays under joined
# hoods with a pair of slim windows over each, then a pavilion with a raised parapet and one taller bay. The small pointed
# doorways (SEEN) stand under a column of slim windows, which light a stair: their heads are half way between floors.
LONG, EAST = [7.4 + PITCH * k for k in range(16)], [5.0 + PITCH * k for k in range(3)]
SMALL = {4: (2.95, .8, .38, (19.1, 15.1, 11.1, 7.1)), 6: (1.45, .77, .3, (15.1, 11.1, 7.1))}       # axis, half the doorway, half a window, heads
SLIM = 2.0                                              # height of those windows
MAIN = 7                                                # the long wing's bay over the doorway of 725
PAVILION = 13.7, 18.9, 3.15                             # where it begins, its axis, the slim windows left and right of that
TALLER = 18.8, 1.08, 3.86, 2.65, 4, SILL, GROUND, .95   # its bay
RAISED = 23.9
# The main doorways (705 SEEN from the side: seven or so steps between solid stone walls, tall dark doors, the number four
# metres up; 725: its stone walls SEEN at the end of the footway, the doorway itself an ESTIMATE after 705)
STOOP, RISERS, TREAD, LEAVES = 1.25, 7, .32, 2.6
# The back: (first bay, how many) by wall. SEEN at its west end: the same bays as in front; the count is an ESTIMATE.
BACK = {9: (3.3, 2), 11: (2.7, 4), 13: (2.0, 14), 15: (1.85, 2), 17: (2.73, 1)}
# The end wall
PLAZA_ARCH = 19.6, 1.1, 3.86, 2.65, 4, SILL, GROUND, .95        # the tall window of the north block
COLUMN = .95, .6, SMALL[4][3]                           # the south block's one column: from the return, half width, heads
NORTH_TOP, SHOULDER = 22.8, 24.7


def close(mesh, b, ctx):
    """Every wall of OWN, in all three tiers (called by cas_hayden.py while it finishes the building)."""
    m, d = mesh.close, ctx.cas_walls
    d["v"].floors_at = FLOORS
    edges = {e["i"]: e for e in d["edges"]}
    walls = [H._wall(edges[i]) for i in OWN]
    rng, gaps, over, high = K.rng(b, "cas_plaza"), {}, {}, {}        # gaps: in the base; over: windows that the string course steps over; high: none of the frieze's band
    for k, (i, w) in enumerate(zip(OWN, walls)):
        if i in SMALL:
            gaps[k] = _front(mesh, ctx, d, rng, w, i)
            u, _, half, heads = SMALL[i]
            over[k] = [(u, half, heads[-1])]
        elif i in BACK:
            gaps[k] = _back(mesh, ctx, d, rng, w, i)
        elif i == 20:
            _north_block(mesh, ctx, d, rng, w)
        else:
            w.rect(mesh, LIME, 0, w.L, -.2, d["y_roof"])
        if i == 3:
            _column(mesh, ctx, d, rng, w)
            over[k] = [(COLUMN[0], COLUMN[1], COLUMN[2][-1])]
        if i == 6:
            high[k] = [(PAVILION[0], w.L)]
    doors = {k: [(u - h, u + h) for u, h in ((SMALL[i][0], SMALL[i][1]), (LONG[MAIN] if i == 4 else PAVILION[1], 1.05))] for k, i in enumerate(OWN) if i in SMALL}
    H._base(mesh, m, H._runs(walls, gaps), h=BASE, d=.1, lip=H._runs(walls, doors))
    _string(mesh, walls, over)
    # a flat band under the parapet, and the coping's moulding
    y = d["y_top"] - 1.3
    c = walls[OWN.index(20)].L / 2                      # the plaza's window reaches up into it
    for line in H._runs(walls, {**high, OWN.index(20): [(c - 1.45, c + 1.45)]}):
        K.sweep(mesh.detail, line, [(0, y), (.05, y + .04), (.05, y + .16), (0, y + .2)], TRIM, ends=False)
    y = d["y_top"] - .3
    for line in H._runs(walls, high):
        K.sweep(m, line, [(0, y - .2), (.03, y - .2), (.03, y - .15), (.07, y - .08), (.13, y - .03), (.13, y)], LIME, ends=False)
    _tower_close(mesh, ctx)


def _string(mesh, walls, over):
    """The string course under the tall bays, its top sloped back to their sills. Over a stair's window that stands in
    its way it steps up, as a label (SEEN at the east end). over: {number of the wall: [(axis, half width, head)]}."""
    y, gaps = SILL, {k: [(u - h - .16, u + h + .16) for u, h, _ in v] for k, v in over.items()}
    for line in H._runs(walls, gaps):
        K.sweep(mesh, line, [(0, y - .28), (.12, y - .24), (.12, y - .12), (0, y)], TRIM, tops=True)
        K.sweep(mesh.close, line, [(0, y - .42), (.03, y - .42), (.03, y - .37), (.06, y - .31), (.11, y - .27), (.11, y - .24)], LIME, ends=False)
    for k, v in over.items():
        for u, h, top in v:
            a, t = h + .1, top + .12
            K.trim(mesh.detail, walls[k], [(u + a, y - .28), (u + a, t), (u - a, t), (u - a, y - .28)], [(0, 0), (0, .1), (.12, .07), (.16, 0)], TRIM)


def _bays(mesh, ctx, d, rng, w, a, z, mids, form, head, top, doors=(), front=True):
    """Tall bays in the stretch a..z of a wall, and the plain stone over them up to the roof (top)."""
    H._tall_block(mesh, ctx, dict(d, y_arch=head - .1), rng, w.out(-H.PIER), a, z, HALF, mids, doors, front, form, False)
    w.rect(mesh, LIME, a, z, head, top)


def _grilles(mesh, w, mids, front=True):
    """The basement's wide low windows in the base course, barred. Returns the gaps they leave in it."""
    m, low = mesh.close, [K.Rect(c - .95, c + .95, *GRILLE) for c in mids]
    for r in low:
        w.box(mesh, TRIM, r.u0 - .01, r.u1 + .01, -.2, r.y0, 0, .1, "ft")
        w.box(mesh, TRIM, r.u0 - .01, r.u1 + .01, r.y1, BASE, 0, .1, "ftb")
        back, _ = K.recess(mesh, w, r, .3, LIME, "glass_dark", floor=TRIM)
        if front:
            K.frame(mesh.detail, back, STEEL, r, r.grow(-.06), .06)
        for k in range(1, 8 if front else 5):
            x = r.u0 + r.w * k / (8 if front else 5)
            back.box(m, STEEL, x - .02, x + .02, r.y0, r.y1, 0, .05, "flr" if front else "f")
        back.box(m, STEEL, r.u0, r.u1, (r.y0 + r.y1) / 2 - .02, (r.y0 + r.y1) / 2 + .02, 0, .055, "ft")
    return low, [(r.u0, r.u1) for r in low]


def _front(mesh, ctx, d, rng, w, i):
    """One wing on the avenue. Returns the gaps its doorways leave in the base course."""
    m, v, roof = mesh.close, d["v"], d["y_roof"]
    mids, small = (LONG, EAST)[i == 6], SMALL[i]
    p0, axis, side = PAVILION
    main = LONG[MAIN] if i == 4 else axis
    end = w.L if i == 4 else p0
    _bays(mesh, ctx, d, rng, w, 0, end, mids, ARCHES, HEAD, roof, (main,))
    if i == 4:
        tops, slim = [K.Rect(c - .95, c + .95, *TOPS) for c in mids], []
    else:
        _bays(mesh, ctx, d, rng, w, p0, w.L, [axis], TALLER, 20.0, roof, (axis,))
        tops = []
        slim = [(K.Rect(c + s * .62 - .36, c + s * .62 + .36, *TOPS), 5) for c in mids for s in (-1, 1)]
        slim += [(K.Rect(axis + s * side - .36, axis + s * side + .36, *ys), k) for s in (-1, 1)
                 for k, ys in enumerate([GROUND] + [(SILL + 3.86 * n + .05, SILL + 3.86 * n + 2.55) for n in range(3)] + [(18.35, 19.85)])]
    slim += [(K.Rect(small[0] - small[2], small[0] + small[2], y - SLIM, y), 4 - k) for k, y in enumerate(small[3])]
    low = [K.Rect(c - .95, c + .95, *GRILLE) for c in mids if c != main]
    K.cut(mesh, ctx, w, tops + low + [r for r, _ in slim])
    for r in tops:
        H._low_window(mesh, ctx, v, rng, w, r, .28, 5, (G.B_BLUEGLASS, *H.CLEAR))
    for r, k in slim:
        _slim(mesh, ctx, v, rng, w, r, k)
    low, gaps = _grilles(mesh, w, [c for c in mids if c != main])
    for k, r in enumerate(low):                         # the first floor's windows: corbels in their upper corners; grilles for air under some (SEEN)
        for s, x in ((1, r.u0), (-1, r.u1)):
            a, z = sorted((x, x + s * .13))
            w.bracket(m, LIME, [(-.28, GROUND[1] - .24), (-.1, GROUND[1] - .24), (0, GROUND[1] - .13), (0, GROUND[1])], a, z)
        if k % 3 == 1:
            K.louvre(m, w, K.Rect(r.u0 + .55, r.u0 + 1.35, BASE + .3, BASE + .62), mat="kit_steel", pitch=.07, depth=.03, effort=1)
    # the small doorway to a stair
    u, half = small[:2]
    H._doorway(mesh, ctx, w, u, half, 1.02, .45, plan="1" if i == 6 else "2", leaf=.91 if i == 6 else .72, side=.15 if i == 6 else 0, base=BASE)
    a, z = max(.12, u - 1.35), u + 1.35
    H._landing(mesh, w, a, z, (a + .1, z - .1))
    H._lamp(m, ctx, w, u + 1.15)
    K.bell_push(m, w, u + 1.15, 1.45, "kit_black", "reader")
    gaps.append((u - half, u + half))
    _stoop(mesh, ctx, w, main, "705" if i == 6 else "725")
    gaps.append((main - 1.05, main + 1.05))
    if i == 6:
        _hoods(mesh, w, mids)
        _pavilion(mesh, w, axis)
        K.downspout(m, w, p0 - .3, 20.1, foot=BASE, mat="kit_lead", hopper=True, over=[(SILL - .42, SILL, .13)], effort=1)
    else:
        K.sprinkler_connection(m, w.out(.1), mids[9] + PITCH / 2, .62)
        K.hose_bib(m, w.out(.1), mids[12] + PITCH / 2, .6)
    return gaps


def _stoop(mesh, ctx, w, c, number):
    """A main doorway up its flight of steps between two solid walls that step down with it."""
    m, r = mesh.close, 1.5
    H._doorway(mesh, ctx, w, c, 1.05, 1.5, .45, base=BASE, foot=STOOP, tall=LEAVES)
    K.nosings(m, w, c - r, c + r, K.steps(mesh, w, c - r, c + r, STOOP, RISERS, tread=TREAD, landing=1.3, effort=0))
    t = K.Wall(w.a, w.b, tops=True)
    out = 1.3 + TREAD * (RISERS - 1)
    for s in (-1, 1):
        a, z = sorted((c + s * r, c + s * (r + .5)))
        for o0, o1, y in ((0, 1.75, STOOP + .7), (1.75, out + .12, STOOP + .2)):         # (too high to step on to from the treads)
            t.box(mesh, LIME, a, z, -.2, y - .12, o0, o1, "flr")
            t.box(mesh, TRIM, a - .04, z + .04, y - .12, y, o0, o1 + .04, "flrtb")
        H._lamp(m, ctx, w, c + s * 1.75, 3.1)
    K.numerals(m, w, c + 1.75, 3.9, number, h=.2, mat="kit_bronze", o=.012, effort=2)           # SEEN at this height
    K.intercom(m, w, c + 1.3, STOOP + 1.2)


def _hoods(mesh, w, mids):
    """One label over the three bays, rising and falling like a wave, and a small finial on each pier."""
    lo, hi, n = 16.6, 17.75, 10
    path = [(c + PITCH / 2 * (1 - 2 * k / n), lo + (hi - lo) * (.5 - .5 * math.cos(2 * math.pi * k / n))) for c in reversed(mids) for k in range(n)]
    path.append((mids[0] - PITCH / 2, lo))
    K.trim(mesh.detail, w, path, [(0, 0), (0, .2), (.1, .26), (.2, .1), (.2, 0)], K.laid(LIME))
    for k in range(len(mids) + 1):
        _finial(mesh.detail, w, mids[0] + PITCH * (k - .5), lo + .15, 1.5)


def _finial(m, w, u, y, tall):
    """A slender shaft on the wall with a knop and a pointed end."""
    t = K.Wall(w.a, w.b, tops=True)
    w.box(m, TRIM, u - .06, u + .06, y, y + tall * .7, 0, .13, "flr")
    for f in (.3, .6):
        w.box(m, TRIM, u - .12, u + .12, y + tall * f, y + tall * f + .12, 0, .2, "flrtb")
    q, tip = [(u - .06, y + tall * .7, 0), (u - .06, y + tall * .7, .13), (u + .06, y + tall * .7, .13), (u + .06, y + tall * .7, 0)], (u, y + tall, .03)
    for a, e in zip(q, q[1:]):
        t.face(m, TRIM, [a, e, tip])


def _pavilion(mesh, w, axis):
    """What tells the pavilion from the wing: shallow piers beside its bay, the label over it, a fluted field and two blank
    lozenges in the raised parapet. Real carving is left plain."""
    far = mesh.detail
    spr, rise, p = *TALLER[:2], w.out(.17)
    K.trim(far, w, K.arch_points("pointed", axis - 1.3, axis + 1.3, spr, H._outside(HALF, rise, .25), 8), [(0, 0), (0, .16), (.1, .2), (.18, .05), (.18, 0)], K.laid(LIME), ends=False)
    for s in (-1, 1):
        w.box(far, LIME, axis + s * 1.5 - .11, axis + s * 1.5 + .11, SILL, 21.0, 0, .12, "flrb")
        u, y = axis + s * PAVILION[2], 22.2
        p.shape(far, TRIM, [(u, y - .34), (u + .34, y), (u, y + .34), (u - .34, y)], .03)
    for k in range(-2, 3):
        p.box(far, TRIM, axis + k * .42 - .05, axis + k * .42 + .05, 21.3, RAISED - .45, 0, .07, "flrb")


def _back(mesh, ctx, d, rng, w, i):
    """One wall of the back: the bays of the front, plainer. Between the windows of the first floor stand piers with
    sloped heads (SEEN). The real ground is lower here and the basement has full windows; the game's ground is level."""
    first, n = BACK[i]
    m, mids = mesh.close, [first + PITCH * k for k in range(n)]
    _bays(mesh, ctx, d, rng, w, 0, w.L, mids, ARCHES, HEAD, d["y_roof"], front=False)
    K.cut(mesh, ctx, w, [K.Rect(c - .95, c + .95, *GRILLE) for c in mids])
    for c in mids:
        H._low_window(mesh, ctx, d["v"], rng, w, K.Rect(c - .95, c + .95, *TOPS), 0, 5, (G.B_BLUEGLASS, *H.CLEAR))
    _, gaps = _grilles(mesh, w, mids, False)
    for k in range(1, n):
        u = mids[k] - PITCH / 2
        w.bracket(mesh, LIME, [(.28, -.2), (.28, 5.4), (0, 5.95)], u - .36, u + .36)
    if i == 13:                                         # the rear has the rain pipes, beside the piers
        for k in (3, 7, 11):
            K.downspout(m, w, mids[k] + PITCH / 2 + .48, 20.1, foot=BASE, mat="kit_lead", hopper=True, over=[(SILL - .42, SILL, .13)], effort=1)
        K.hose_bib(m, w.out(.1), mids[5] + 1.12, .9)
        K.electric_meter(m, w.out(.1), mids[9] + 1.12, 1.5)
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
    off, h, heads = COLUMN
    rs = [K.Rect(off - h, off + h, y - SLIM, y) for y in heads]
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
        for y in (4.75, top - .12):
            w.box(mesh.detail, TRIM, u - .3, u + .3, y, y + .14, 0, .36, "flrtb")
        tip, q = (u, top + 1.35, .1), [(u - .27, top, -.04), (u - .27, top, .33), (u + .27, top, .33), (u + .27, top, -.04)]
        for a, e in zip(q, q[1:]):
            t.face(mesh, TRIM, [a, e, tip])
        for s in (-1, 1):                               # its sunk faces
            w.box(mesh.close, LIME, u + s * .2 - .04, u + s * .2 + .04, BASE + .2, 4.65, .3, .34, "flrtb")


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
    # the pavilion over 705: its parapet stands higher, with two pinnacles over the bay (SEEN; the depth an ESTIMATE)
    w, (u0, mid, _) = e[6], PAVILION
    _raised(mesh, w, u0, w.L + .15, 4.6, y_top - .4, RAISED, .17)
    K.Wall(w.a, w.b, tops=True).bracket(mesh, LIME, [(0, y_top - .65), (.17, y_top - .4)], u0, w.L + .15, caps=False)
    for s in (-1, 1):
        _pinnacle(mesh, w.at(mid + s * 1.5, .0), w.eu, .24, RAISED, 1.3)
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


def _raised(mesh, w, u0, u1, deep, y0, y1, o=.005):
    """A raised piece of the parapet with its coping, its front o before the wall."""
    w.box(mesh, LIME, u0, u1, y0, y1 - .25, -deep, o, "flrk")
    w.box(mesh, TRIM, u0 - .08, u1 + .08, y1 - .25, y1, -deep - .06, o + .085, "flrtbk")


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
