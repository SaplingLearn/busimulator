"""The recreation center's side on Buick Street and round the corner to Student Village I's court (way/102385045).

Called by arena_fitrec.fitrec(), which builds the rest of the house. What is known and from where: refs/survey/gym-back.md.
In short: pale precast in deep level joints between flat piers, windows of the same grid as on the avenue in three bays at the
avenue and three beside the lower street, blind bays between; brick above it. North: three ways out under thin canopies, at the
street, at the court and on a raised terrace with steps; windows between them; the pool's three windows to the lawn.

Heights. The house keeps the avenue's heights (y = 0 is its ground floor), as its front and its roofs do; the street beside it lies
up to 4 m lower (land.foot). In truth the ground floor lies 2.5 m over the court, which the game has level with it: that much is taken
out of the base's lower part and out of the terrace, which rises 1.2 m here.
World metres, x east, z south; walls run with the outside on their right; u along a wall, o out of it.
"""
from . import arena_fitrec as A, kit as K
from .land import foot, lowered

G = None

PLAIN = {"gb_joint_trim": (106, 91, 72), "gb_paver": (154, 103, 91), "gb_step_stone": (176, 170, 156), "gb_canopy_alu": (206, 207, 204), "gb_rail_steel": (150, 153, 154)}
JOINT, PAVER, STEP, ALU, RAIL = PLAIN

BASE_TOP, BAND, HEAD, SILL = 5.3, 4.62, 4.3, .7    # the base; the flat band over its bays; its windows, as on the avenue
IN, OUT = -.1, .1                                  # the bays' face and the piers' (the brick's is 0)
LOW_SILL = -2.05                                   # the windows beside the lower street
PIER = 1.2
PANE = 1.22
COURT_EDGE = 5.35                                  # along the north wall: where the court ends and the street's level begins
TERRACE = 1.2
DAY = (15.8, 23.4)                                 # when light shows in the halls


def up(w):
    return K.Wall(w.a, w.b, tops=True)


def deepest(w, u0, u1):
    return min(foot(w, u0 + .05), foot(w, (u0 + u1) / 2), foot(w, u1 - .05)) - .3


COURSES = [5.14 - 5.14 / 8 * k for k in range(1, 8)] + [.643 - .8 * k for k in range(1, 8)]    # the precast's joints: one lattice round the house, taller in the plinth


def joints(d, w, u0, u1, o, top=5.14, gaps=(), floor=None):
    """The level joints of the precast from `top` down to the ground, which may fall along the wall."""
    n = 1 if floor is not None else max(1, round((u1 - u0) / 1.5))
    us = [u0 + (u1 - u0) * k / n for k in range(n + 1)]
    ground = [foot(w, min(max(u, u0 + .05), u1 - .05)) if floor is None else floor for u in us]
    for y in COURSES:
        if y > top - .1:
            continue
        runs = []
        for k in range(n):
            if max(ground[k], ground[k + 1]) < y - .04:
                if runs and runs[-1][1] == us[k]:
                    runs[-1][1] = us[k + 1]
                else:
                    runs.append([us[k], us[k + 1]])
        for a, z in runs:
            for p, q in w.spans([(g.u0, g.u1) for g in gaps if g.y0 < y < g.y1], a, z):
                w.rect(d, JOINT, p, q, y - .027, y + .027, o + .006)


def grid(mesh, ctx, w, u0, u1, y0, y1, o=IN, deep=.28, side=A.BASE, glass="af_blue_glass", on=DAY, slope=True):
    """Two broad lights between narrow ones of half their height: the grid of the avenue's windows."""
    r, d = K.Rect(u0, u1, y0, y1), mesh.detail
    back = A.niche(mesh, w, r, deep, side, glass, o)
    a, z = u0 + .5, u1 - .5
    n = max(2, round((y1 - y0) / PANE))
    at = lambda k: y0 + (y1 - y0) * k / n
    A.bars(d, back, (u0 + .045, a, (u0 + u1) / 2, z, u1 - .045), [y0 + .045] + [at(k) for k in range(1, n)] + [y1 - .045], u0, u1, y0, y1, .08)
    for s0, s1 in ((u0, a), (z, u1)):
        for k in range(n):
            back.rect(d, A.BAR, s0, s1, at(k + .5) - .03, at(k + .5) + .03, .05)
    A.lit(ctx, back, u0, u1, y0, y1, on)
    if slope:                                       # the sill falls outwards
        w.face(d, side, [(u0, y0 + .005, o), (u1, y0 + .005, o), (u1, y0 + .09, o - deep + .06), (u0, y0 + .09, o - deep + .06)])
    return r


def corner_glass(mesh, ctx, w, u0, u1, on=DAY):
    """The upper window at the avenue's corner: glass flush with the brick, round the corner without a pier."""
    y0, y1, head, d = 6.3, 13.0, 12.4, mesh.detail
    w.rect(mesh, "af_blue_glass", u0, u1, y0, head, .03)
    w.rect(mesh, A.ALU, u0, u1, head, y1, .03)
    n = 3
    A.bars(d, w, [u0 + .045] + [u0 + (u1 - u0) * k / n for k in range(1, n)] + [u1 - .045], [y0 + .045, head] + [y0 + (head - y0) * k / 5 for k in range(1, 5)], u0, u1, y0, y1, .09, .05)
    A.lit(ctx, w, u0, u1, y0, head, on, o=.045)
    return K.Rect(u0, u1, y0, y1)


def way_out(mesh, ctx, w, u0, u1, floor, head, pairs=1, o=IN, deep=.35, live=False):
    """A glazed opening down to the floor with doors and a tall light over them. live: doors that open, on to the house's real inside."""
    r = K.Rect(u0, u1, floor - .1, head)
    back = A.niche(mesh, w, r, deep, A.BASE, "af_dark_glass", o)
    c, d = (u0 + u1) / 2, mesh.detail
    with lowered(mesh, floor):
        if live:
            rs = [K.door_bank(d, back, c + (k - (pairs - 1) / 2) * 2.3, "2", width=.98, height=2.42, transom=0, mat=A.BAR, glass="glass_door", handle="pull", metal="af_iron", o=.07) for k in range(pairs)]
            a, z = rs[0].u0, rs[-1].u1
        else:
            a, z = A.doors(mesh, back, c, pairs, 2.42)
        back.rect(mesh, "glass_door", a + .1, z - .1, .02, 2.42, .012)
        up(back).box(d, A.COURSE, a, z, -.05, .02, 0, deep + .05, "ft")
    n = max(1, round((head - floor - 2.6) / 1.1))
    A.bars(d, back, (u0 + .045, u1 - .045), [floor + 2.6 + (head - floor - 2.6) * k / n for k in range(n)] + [head - .045], u0, u1, floor, head, .08)
    A.bars(d, back, (a, z), (), u0, u1, floor + 2.54, head, .08)
    A.lit(ctx, back, u0, u1, floor + .05, head, (15.8, 30.4), o=.03)
    return r


def canopy(mesh, ctx, w, u0, u1, y, deep=1.25, rim=.26, thick=.24, lamps=2):
    """A thin roof on the wall: a pale metal rim round a darker field, as seen from the air."""
    t, y0 = up(w), y - thick
    t.box(mesh, ALU, u0, u1, y0, y, OUT + deep - rim, OUT + deep, "flrtbk")
    for a in (u0, u1 - rim):
        t.box(mesh, ALU, a, a + rim, y0, y, IN, OUT + deep - rim, "lrtb")
    t.box(mesh, "af_louvre", u0 + rim, u1 - rim, y - .1, y - .06, IN, OUT + deep - rim, "tb")
    for k in range(lamps):
        K.downlight(mesh.close, w, u0 + (u1 - u0) * (k + .5) / lamps, OUT + deep / 2, y - .1, .08, ctx=ctx, on=16.2, off=30.0, effort=1)


def lamp(mesh, ctx, w, u, y, o=OUT):
    """The slim white louvred lamp upright on a pier."""
    q = w.out(o)
    q.box(mesh.detail, "kit_white", u - .11, u + .11, y, y + .56, 0, .13, "flrtb")
    for k in range(4):
        q.rect(mesh.close, "kit_steel", u - .1, u + .1, y + .1 + .12 * k, y + .13 + .12 * k, .136)
    K.glow(ctx, q, K.Rect(u - .09, u + .09, y + .04, y + .52), .14, "lit_soft", 16.2, 30.4)


def base(mesh, ctx, w, piers, bays, bottom=None, lamps=None, floor=None):
    """The precast base of one wall. piers: middles, clipped at the wall's ends; bays: for each space between two of them None (blind)
    or a function of its two ends that draws what is in it and returns (Rect, plinth's top or None). bottom: how deep the wall goes
    of itself (else to A.FOOT: land.py runs it down where the ground falls)."""
    d, t = mesh.detail, up(w)
    L = w.L
    ends = [(max(-.02, c - PIER / 2), min(L + .02, c + PIER / 2)) for c in piers]
    down = lambda a, z: A.FOOT if bottom is None else deepest(w, a, z)
    for a, z in ends:
        w.box(mesh, A.BASE, a, z, down(a, z), BAND, IN, OUT, "flr")
        joints(d, w, a, z, OUT, floor=floor)
    w.box(mesh, A.BASE, 0, L, BAND, BASE_TOP, IN, OUT, "flrb")
    t.box(mesh, A.COURSE, 0, L, 5.14, 5.32, 0, .16, "flrtb")
    for (_, a), (z, _), fill in zip(ends, ends[1:], bays):
        if z - a < .05:
            continue
        r, plinth = fill(a, z) if fill else (None, None)
        lo = down(a, z)
        if plinth is not None:                      # the plinth under a window stands level with the piers
            t.box(mesh, A.BASE, a, z, lo, plinth, IN, OUT, "ft")
            joints(d, w, a, z, OUT, plinth, floor=floor)
            w.rect(d, JOINT, a, a + .03, lo, plinth, OUT + .006)
        y0 = lo if plinth is None else plinth
        A.panel(mesh, w, A.BASE, a, z, y0, BAND, [r] if r else [], IN)
        joints(d, w, a, z, IN, gaps=[r] if r else [], floor=max(floor or -9, plinth) if plinth is not None else floor)
    for u, y in lamps or ():
        lamp(mesh, ctx, w, u, y)


def brick(mesh, w, top, holes=(), seams=(), courses=()):
    """The brick over the base with its bands and its stone edge."""
    d, t = mesh.detail, up(w)
    A.panel(mesh, w, A.BRICK, 0, w.L, BASE_TOP, top - .5, holes)
    w.rect(d, A.SOLDIER, 0, w.L, 5.36, 5.7, .008)
    w.rect(d, A.SOLDIER, 0, w.L, top - .9, top - .56, .008)
    for u0, u1, y0, y1 in courses:
        t.box(mesh, A.COURSE, u0, u1, y0, y1, 0, .12, "flrtb")
    for u in seams:
        w.rect(d, A.SOLDIER, u - .03, u + .03, 6.3, top - .95, .01)
    A.coping(mesh, w, top, .6 if top > 14 else .5, .16)


# ---- the walls ---------------------------------------------------------------------------------------------

def at_the_avenue(mesh, ctx, w):
    """From the avenue's corner to the notch, 34.9 m: three bays with windows below and above, then two blind ones."""
    piers = (.3, 6.4, 13.1, 19.9, 26.55, w.L - .6)
    win = lambda c: lambda a, z: (grid(mesh, ctx, w, max(a, c - 2.0), min(z, c + 2.0), SILL, HEAD), SILL)
    base(mesh, ctx, w, piers, (win(3.1), win(9.9), win(16.5), None, None), lamps=[(u, 2.2) for u in piers[1:5]])
    holes = [corner_glass(mesh, ctx, w, 0, 4.4), A.tall_window(mesh, ctx, w, 10.0, "af_blue_glass", DAY), A.tall_window(mesh, ctx, w, 16.5, "af_blue_glass", DAY)]
    end = 20.3                                      # the bands end with the windows
    brick(mesh, w, 14.9, holes, (26.55, 33.4), [(0, end, 6.05, 6.27), (0, end, 13.02, 13.3)])
    for a, z in w.spans([(r.u0, r.u1) for r in holes], 0, end):
        w.rect(mesh, A.COURSE, a, z, 12.3, 13.02, .02)
    for u in (6.4, 13.1, 19.9):                     # without cloths: their colours are NOT RESOLVED
        A.pole(mesh, w, u, None, turn=1)
    K.camera(mesh.close, w.out(OUT), .45, 3.35, "kit_white")


def notch(mesh, ctx, south, west, north):
    """The gap between the two blocks: its floor is the street's; glass at the foot of its back (what it is, a door or a window: NOT RESOLVED,
    so plain panes), a window in its north side."""
    base(mesh, ctx, south, (.6, south.L - .3), (None,), bottom=True)
    brick(mesh, south, 14.9)
    g = foot(west, west.L / 2)
    base(mesh, ctx, west, (.2, west.L - .2), (lambda a, z: (grid(mesh, ctx, west, west.L / 2 - 1.4, west.L / 2 + 1.4, g + .12, g + 3.8, slope=False), None),), bottom=True)
    brick(mesh, west, 14.9)                         # (the higher block's own wall)
    base(mesh, ctx, north, (.2, north.L - .6), (lambda a, z: (grid(mesh, ctx, north, a + .35, min(z, a + 3.5), LOW_SILL, HEAD), LOW_SILL),), bottom=True)
    brick(mesh, north, 10.6, courses=[(0, north.L, 6.05, 6.27), (0, north.L, 8.86, 9.1)])


def at_the_low_street(mesh, ctx, w):
    """From the notch to the corner beside the steps, 19.3 m: three tall windows over a plinth."""
    piers = (.45, 6.3, 13.05, w.L - .75)
    win = lambda u0, u1: lambda a, z: (grid(mesh, ctx, w, max(a, u0), min(z, u1), LOW_SILL, HEAD), LOW_SILL)
    base(mesh, ctx, w, piers, (win(1.05, 5.05), win(7.7, 11.7), win(14.1, 17.2)), bottom=True, lamps=[(u, -.75) for u in piers[1:3]])
    brick(mesh, w, 10.6, seams=piers[1:3], courses=[(0, w.L, 6.05, 6.27), (0, w.L, 8.86, 9.1)])


def to_the_court(mesh, ctx, w):
    """The north wall, 71.3 m: at the street, along the court, the terrace and the planted bank, to the pool wing."""
    low = w.part(0, COURT_EDGE)                     # stands a storey deeper
    g = foot(w, 1.0)
    base(mesh, ctx, low, (.55, COURT_EDGE + .05), (lambda a, z: (way_out(mesh, ctx, low, a + .45, z - .35, g, .1), None),), bottom=True)
    canopy(mesh, ctx, w, 1.4, 5.15, .42)
    rest = w.part(COURT_EDGE, w.L)
    s = COURT_EDGE
    piers = [u - s for u in (6.0, 12.6, 18.7, 24.8, 30.9, 37.2, 43.3, 49.3, 55.5, 61.6, 70.7)]
    win = lambda c, y=SILL: lambda a, z: (grid(mesh, ctx, rest, max(a, c - s - 1.9), min(z, c - s + 1.9), y, HEAD), y)
    door = lambda c, floor, head: lambda a, z: (way_out(mesh, ctx, rest, c - s - 1.6, c - s + 1.6, floor, head), None)
    wide = lambda a, z: (way_out(mesh, ctx, rest, a + .5, z - .5, 0, 3.3, 2, live=True), None)
    base(mesh, ctx, rest, piers, (door(9.5, 0, 3.2), win(15.6), door(21.7, TERRACE, 4.35), win(27.8, TERRACE + SILL), win(34.1), win(40.3), win(46.2), win(52.4), win(58.5), wide),
         lamps=[(u, 2.2) for u in piers[:-1]], floor=0)
    canopy(mesh, ctx, w, 7.6, 11.4, 3.62)
    canopy(mesh, ctx, w, 19.7, 23.6, 4.6)
    canopy(mesh, ctx, w, 61.8, 70.3, 3.78, 1.6, .3, .3, 4)
    brick(mesh, w, 10.6, seams=[p + s for p in piers[1:]], courses=[(0, w.L, 6.05, 6.27), (0, w.L, 8.86, 9.1)])
    terrace(mesh, ctx, w)


def pool(mesh, ctx, w):
    """The pool wing's wall to the lawn: brick down to the ground, three wide windows."""
    holes = [grid(mesh, ctx, w, u, u + 4.5, 1.3, 6.3, 0, .28, A.BRICK) for u in (8.15, 15.1, 22.0)]
    A.panel(mesh, w, A.BRICK, 0, w.L, A.FOOT, 10.1, holes)
    t = up(w)
    for r in holes:
        t.box(mesh.detail, A.COURSE, r.u0 - .1, r.u1 + .1, r.y0 - .16, r.y0, 0, .07, "flrtb")
        w.rect(mesh.detail, A.SOLDIER, r.u0, r.u1, r.y1, r.y1 + .34, .008)
    for a, z in w.spans([(r.u0, r.u1) for r in holes]):
        w.rect(mesh.detail, A.SOLDIER, a, z, 5.36, 5.7, .008)
    t.box(mesh, A.COURSE, 0, w.L, 8.3, 8.5, 0, .1, "flrtb")
    w.rect(mesh.detail, A.SOLDIER, 0, w.L, 9.7, 10.04, .008)
    A.coping(mesh, w, 10.6, .5, .16)


# ---- the terrace --------------------------------------------------------------------------------------------

def terrace(mesh, ctx, w):
    """The raised landing before the middle door: paved, a low wall round it, steps down to the east, a planted box. Outline: air
    photos and lidar. It is 2.5 m high in truth, up from a court that lies lower than the game's."""
    t, h, wall = up(w), TERRACE, .35
    U0, UA, UX, U1, O1, O2, S = 18.3, 24.15, 27.3, 30.9, 3.95, 6.25, OUT
    t.box(mesh, PAVER, U0 + wall, U1 - wall, A.FOOT, h, S, O1 - wall, "t")
    t.box(mesh, PAVER, UX, U1 - wall, A.FOOT, h, O1 - wall, O2 - wall, "t")
    top = h + .45
    for u0, u1, o0, o1 in ((U0, U0 + wall, S, O1), (U0 + wall, UX, O1 - wall, O1), (UA, U1, O2 - wall, O2), (U1 - wall, U1, S, O2 - wall)):
        t.box(mesh, A.BASE, u0, u1, A.FOOT, top, o0, o1, "flrk")
        t.box(mesh, A.COURSE, u0 - .04, u1 + .04, top, top + .1, o0 - (.04 if o0 > S else 0), o1 + .04, "flrkt")
    n, run = 8, (UX - UA - .25) / 7                 # eight risers of 15 cm
    for k in range(1, n + 1):                       # (up from the east: u grows with the height)
        y, a = h * k / n, UA + .25 + run * (k - 1)
        t.box(mesh, STEP, a, a + run if k < n else UX + .02, y - h / n - (.05 if k == 1 else 0), y, O1, O2 - wall, "lt")
        t.box(mesh.detail, A.COURSE, a - .003, a + .05, y - .03, y + .003, O1, O2 - wall, "lt")
    for o in (O1 + .1, O2 - wall - .1):             # handrails on brackets
        P = lambda u, y: (u, y, o)
        K.tube(mesh.detail, w, [P(UA - .1, .92), P(UA + .25, .95), P(UX - .06, h + .92)], K.round_section(.024, 6), RAIL)
        for u, y in ((UA + .25, 0), (UX - .06, h)):  # (its upper end stays off the terrace, where one turns round it)
            t.box(mesh.detail, RAIL, u - .02, u + .02, y, y + .93, o - .02, o + .02, "flrk")
    a, z, b, c = 24.9, 27.1, 2.2, O1 - wall         # the planted box
    q = lambda u, o: (w.at(u, o)[0], -w.at(u, o)[1])
    with lowered(mesh, h):
        A.bed(mesh, [q(a, b), q(z, b), q(z, c), q(a, c)], .4, .16, "gym terrace", False, A.BASE)


def finish(mesh, b, ctx, vols, top):
    """Nothing: arena_fitrec.fitrec() calls the walls above while it builds the house."""
