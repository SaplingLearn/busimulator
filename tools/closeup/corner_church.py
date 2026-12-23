"""The church at the corner of Beacon Street and Park Drive (relation/9685913, 874 to 880 Beacon Street), a
neighbour in line with modelled houses: a brick sanctuary with a limestone temple front to the west, a gambrel
roofed parish house to the south, and between them a square tower with an octagonal lantern and spire.

Source: the National Register nomination of 2010 (NPS reference 10000391), its text and its photographs 1 to 7.
From the text: the plan, the 130 ft (39.6 m) of the spire, red brick with limestone trim, the two belt courses, the
number and the kind of windows and doors on every side, the materials of the roofs. The widths are the map's.
Everything else here is an ESTIMATE from the photographs: the other heights, and where each opening stands.
Left out: the inscriptions, the sign boards, the carved swags' own pattern and the wheelchair ramp.
"""
import math
import types

from . import kit as K

G = None  # the generator's namespace, set by closeup.load()

PLAIN = {"church_gilt": (196, 156, 66)}

BRICK, LIME, SLATE = "wall_brick", "trim_stone", "slate"
TIP = 39.6                                  # the weather vane (published)
BELT, AISLE, EAVE, RIDGE = 4.4, 10.3, 15.2, 18.2     # sanctuary: belt course, side aisles, cornice, ridge
HALL, KNEE, GABLE = 8.0, 12.0, 13.8         # parish house: eave, knee and ridge of its gambrel
SHAFT, BELL, DRUM = 14.8, 20.4, 27.2        # tower: top of the brick, of the belfry stage, of the octagon
OUT = 0.3                                   # the walls stand this far outside the map's outline, as everywhere
PANE = 0.03


def build(mesh, b, ctx, vols):
    """The whole building; returns its height."""
    ring = vols[0].rings[0]
    n = len(ring)
    p, q = max(((ring[i], ring[(i + 1) % n]) for i in range(n)), key=lambda e: G.dist(*e))        # the party wall, to the east
    L = G.dist(p, q)
    s = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
    s = s if s[1] < 0 else (-s[0], -s[1])                                                          # towards Beacon Street
    e = (-s[1], s[0])
    u0, v0 = min(x * e[0] + y * e[1] for x, y in ring), min(x * s[0] + y * s[1] for x, y in ring)
    t = types.SimpleNamespace(mesh=mesh, far=mesh.detail, m=mesh.close, ctx=ctx, b=b, F=((u0 * e[0] + v0 * s[0], u0 * e[1] + v0 * s[1]), e, s))
    sanctuary(t)
    chancel(t)
    parish_house(t)
    tower(t)
    return TIP


# ---- helpers: u runs east from the west front, v south from the north wall -----------------------

def wall(t, u0, v0, u1, v1, du, dv):
    """The Wall between two points of the plan, facing (du, dv)."""
    a, b = G.chapel_xy(t.F, u0, v0), G.chapel_xy(t.F, u1, v1)
    n = G.chapel_dir(t.F, du, dv)
    return K.Wall(a, b, (n[0], -n[2]))


def block(t, u0, u1, v0, v1, h0, h1, mat=BRICK, lid=None, note=True, mesh=None):
    ring = [G.chapel_xy(t.F, *c) for c in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    (mesh or t.mesh).prism(mat, ring, h0, h1, lid)
    if note:
        t.ctx.record(ring, h0, h1)
    return ring


def up_face(t, mat, pts, want=(0.0, 1.0, 0.0), mesh=None):
    G.chapel_face(mesh or t.mesh, mat, [G.chapel_p(t.F, *c) for c in pts], want)


def band(t, line, y, h=.3, d=.09, mesh=None):
    K.sweep(mesh or t.far, line, [(0, 0), (d, .04), (d, h - .08), (0, h)], LIME, y, ends=True)


def light(t, w, u, width, y0, y1, round_=True, lights=(4, 5), rays=5, sill=True, stone="ring", rise=None, sash=True):
    """A window: its glass on the main mesh, sill and head on the detail tier, sash on the close one. y1: the top."""
    kind = "round" if round_ else "segmental" if rise else None
    a, c = u - width / 2, u + width / 2
    ys = y1 - (width / 2 if round_ else rise or 0.0)
    w.shape(t.mesh, "glass_dark", K.outline(K.Rect(a, c, y0, ys), kind, rise, 6), PANE)
    r, g = K.opening(a, c, y0, ys if kind else y1), w.out(PANE)
    if sash and kind:
        K.arched_sash(t.m, g, r, kind, rise, "hung", lights, rays, pane=False)
    elif sash:
        K.casing(t.m, g, r)
        K.hung(t.m, g, r, lights=lights)
    if sill:
        w.box(t.far, LIME, a - .12, c + .12, y0 - .16, y0, 0, .13, "flrb" + ("t" if y0 < K.TOP else ""))
    if stone == "ring":                     # a limestone arch, its foot on two short blocks
        K.trim(t.far, w, K.arch_points("round", a, c, ys, None, 8), [(0, 0), (0, .08), (.22, .08), (.22, 0)], LIME, ends=False)
        for x in (a - .3, c):
            w.box(t.far, LIME, x, x + .3, ys - .2, ys, 0, .1, "flrb")
    elif stone == "key":
        top = y1 + .02
        w.box(t.far, LIME, u - .12, u + .12, top, top + .36, 0, .09, "flrb")


def quoins(t, a, c, y0, y1, mat=LIME):
    K.quoins(t.m, (a, c), y0, y1, mat, .62, .36, .42, .035)


def corners(walls):
    """The corner points of walls that close a ring: K.sweep(closed=True) then mitres the last corner too."""
    return [w.a for w in walls]


def cornice(t, line, y, d=.55, h=.55, closed=False, teeth=True):
    """The dentilled limestone cornice under a roof, on the main mesh since it shapes the outline."""
    K.sweep(t.mesh, line, [(0, 0), (.1, .06), (.14, h * .45), (d - .06, h * .5), (d, h), (0, h)], LIME, y, closed=closed)
    if teeth:
        K.modillions(t.m, line, y + h * .5, LIME, .62, .15, d * .55, .2, out=.12, effort=1)


# ---- the sanctuary ---------------------------------------------------------------------------------

def sanctuary(t):
    a, c, mid, end = 7.65 - 5.4, 7.65 + 5.4, 7.65, 20.5
    block(t, -OUT, end, a, c, 0, EAVE)
    # the roof: standing seams, over the cornice of the long sides
    o = .5
    fall = (RIDGE - EAVE - .5) / (5.4 + o)
    for v, sg in ((a - o, -1), (c + o, 1)):
        up_face(t, "roof_metal", [(-OUT - .5, v, EAVE + .5), (end, v, EAVE + .5), (end, mid, RIDGE), (-OUT - .5, mid, RIDGE)])
        side = wall(t, -OUT, a if sg < 0 else c, end, a if sg < 0 else c, 0, sg)
        cornice(t, side, EAVE - .05)
        for k in range(5):                                  # the clerestory: five segmental heads a side
            light(t, side, side.L * (k + 1) / 6 if sg > 0 else side.L * (5 - k) / 6, 1.5, 11.6, 13.4, False, (3, 5), 0, stone="", rise=.25)
    front, rear = wall(t, -OUT, a, -OUT, c, -1, 0), wall(t, end, a, end, c, 1, 0)
    rear.shape(t.mesh, BRICK, [(-o, EAVE + .5), (rear.L + o, EAVE + .5), (rear.L / 2, RIDGE)])
    rear.rect(t.mesh, BRICK, 0, rear.L, EAVE, EAVE + .5)
    K.trim(t.far, rear, [(rear.L + o, EAVE + .5), (rear.L / 2, RIDGE), (-o, EAVE + .5)], [(-.18, 0), (-.18, .12), (.1, .12), (.1, 0)], LIME, ends=False)
    temple(t, front, fall)
    # the side aisles, set back from the temple front, with a parapet over their street ends
    for v0, v1, sg in ((-OUT, a, -1), (c, 15.3 + OUT, 1)):
        w0 = v0 if sg < 0 else v1                           # the outer face
        stop = end if sg < 0 else 18.3
        block(t, .5, end, v0, v1, 0, AISLE, lid="roof_gravel")
        side = wall(t, .5, w0, stop, w0, 0, sg)
        west = wall(t, .5, v0, .5, v1, -1, 0)
        line = [west, side] if sg > 0 else [side, west]
        band(t, line, BELT)
        K.sweep(t.mesh, line, [(0, 0), (.12, .08), (.2, .3), (.26, .42), (0, .46)], LIME, AISLE - .4)
        K.sweep(t.far, line, [(.08, 0), (.08, .62), (0, .7)], LIME, 0.0)
        at = (lambda u: side.L - u + .5) if sg < 0 else (lambda u: u - .5)
        wide = 2.9 if sg < 0 else 2.45
        for k in range(5):
            light(t, side, at(6.6 + k * wide), 1.65, BELT + .45, 9.0, True, (4, 6))
        light(t, side, at(2.3), .55, 1.9, 3.5, False, (2, 2), stone="key")
        # the block at the street end
        block(t, .5, 4.1, v0, v1, AISLE, AISLE + .3, LIME, LIME, note=False)
        for u0, u1 in ((.5, 1.1), (3.5, 4.1)):
            y = (w0, w0 + .6) if sg < 0 else (w0 - .6, w0)
            block(t, u0, u1, *y, AISLE + .3, AISLE + 1.35, LIME, LIME, note=False)
        rail = side.part(side.L - 3.0, side.L - .6) if sg < 0 else side.part(.6, 3.0)
        block(t, 1.1, 3.5, *((w0 + .12, w0 + .4) if sg < 0 else (w0 - .4, w0 - .12)), AISLE + 1.08, AISLE + 1.3, LIME, LIME, note=False)
        K.balustrade(t.m, rail, 0, rail.L, AISLE + .3, -.26, .9, LIME, .3, piers=False, effort=0)
        corner = (west, side) if sg > 0 else (side, west)
        quoins(t, *corner, .72, BELT)
        quoins(t, *corner, BELT + .32, AISLE - .42)
        back = side.part(0, side.L - 3.6) if sg < 0 else side.part(3.6, side.L)
        quoins(t, *((back, None) if sg < 0 else (None, back)), BELT + .32, AISLE - .42)


def temple(t, w, fall):
    """The west front: a rusticated limestone base with three pairs of doors, four pilasters, three tall round-headed
    windows, and a pediment with an oculus."""
    L, c = w.L, w.L / 2
    base = w.out(.12)
    w.box(t.mesh, LIME, 0, L, 0, BELT + .1, 0, .12, "flr")
    w.box(t.mesh, LIME, 0, L, BELT + .1, BELT + .101, 0, .12, "t")
    band(t, base, BELT - .2, .4, .1)
    pil = [.55, .55 + (L - 1.1) / 3, L - .55 - (L - 1.1) / 3, L - .55]
    bays = [(x + y) / 2 for x, y in zip(pil, pil[1:])]
    y0 = .6
    K.steps(t.mesh, base, .3, L - .3, y0, 4, "blk_granite", .34, .7, effort=0)
    K.nosings(t.m, base, .3, L - .3, [(.7 + .34 * k, y0 - .15 * k) for k in range(4)])
    holes = [K.Rect(u - .95, u + .95, y0, y0 + 3.0) for u in bays]
    for h in holes:
        for plane in (base, w):
            K.cut(t.mesh, t.ctx, plane, [h])
        K.recess(t.mesh, base, h, .5, LIME, "kit_oak", floor="blk_granite")
        d = base.out(-.5)
        K.door(t.m, d, h.u, y0, .88, 2.85, 2, "panel6", "kit_oak", "kit_oak", handle="pull", o=.03)
        K.trim(t.far, base, K.around(h), [(0, 0), (0, .06), (.2, .06), (.2, 0)], LIME, ends=False)
    u = bays[1]
    K.pediment(t.far, base, u - 1.55, u + 1.55, y0 + 3.3, .75, LIME, .55, effort=0)
    for x in (u - 1.25, u + 1.25):
        K.console(t.m, base, x, y0 + 3.3, LIME, .55, .4, .22)
    K.rustication(t.m, [base.at(0), base.at(holes[0].u0 - .25)], .7, BELT - .2, LIME, .46, .02, ends=False, effort=0)
    K.rustication(t.m, [base.at(holes[2].u1 + .25), base.at(L)], .7, BELT - .2, LIME, .46, .02, ends=False, effort=0)
    for x, z in ((holes[0].u1 + .25, holes[1].u0 - .25), (holes[1].u1 + .25, holes[2].u0 - .25)):
        K.rustication(t.m, [base.at(x), base.at(z)], .7, BELT - .2, LIME, .46, .02, ends=False, effort=0)
    # the order
    frieze = 13.3
    for u in pil:
        w.box(t.mesh, LIME, u - .42, u + .42, BELT + .1, frieze, 0, .26, "flr")
        w.box(t.far, LIME, u - .5, u + .5, BELT + .1, BELT + .55, 0, .34, "flr")
        w.box(t.far, LIME, u - .5, u + .5, frieze - .95, frieze - .8, 0, .32, "flrb")
        w.box(t.far, LIME, u - .56, u + .56, frieze - .14, frieze, 0, .42, "flrb")
        K.pilaster(t.m, w.out(.26), u, frieze - .8, frieze - .13, .8, .05, LIME, base=0, cap=.6, order="leaf", effort=1)
    w.box(t.mesh, LIME, 0, L, frieze, EAVE - .04, 0, .3, "flrb")
    for u in bays:
        light(t, w, u, 1.75, 5.7, 9.95, True, (4, 6), 7)
        w.box(t.far, LIME, u - 1.0, u + 1.0, BELT + .1, 5.55, 0, .12, "f")
        w.box(t.far, LIME, u - .14, u + .14, 9.95, 10.4, 0, .16, "flrb")
        K.panel(t.far, w, K.Rect(u - .95, u + .95, 11.3, 12.3), LIME, .05, .1, effort=0)
        K.ornament(t.m, w, u, 11.8, .7, "cartouche", LIME, .08, o=.05, effort=1)
    cornice(t, [w.at(-.02, .3), w.at(L + .02, .3)], EAVE - .05, .5)
    # the pediment
    o = .5
    foot, tip = EAVE + .5, RIDGE
    w.shape(t.mesh, BRICK, [(-o, foot), (L + o, foot), (c, tip)], .1)
    rake = [(L + o, foot), (c, tip), (-o, foot)]
    K.trim(t.mesh, w, rake, [(-.5, .1), (-.42, .3), (-.2, .36), (-.12, .62), (.06, .68), (.1, .5), (.1, -.05)], LIME, ends=True)
    K.disc(t.mesh, w, c, foot + 1.0, .13, .42, "glass_dark", 12)
    K.trim(t.far, w, K.circle(c, foot + 1.0, .42, 12), [(0, .1), (0, .2), (.18, .2), (.18, .1)], LIME, closed=True)


# ---- the chancel and the low offices behind the sanctuary --------------------------------------------

def chancel(t):
    a, c, mid, u0, u1, party = 3.35, 11.95, 7.65, 20.5, 27.4, 29.7 - .04
    low, eave, ridge = 4.6, 10.6, 13.6
    block(t, u0, party, -OUT, 15.3, 0, low, lid="roof_gravel")
    north, east = wall(t, u0, -OUT, party, -OUT, 0, -1), wall(t, party, -OUT, party, 15.3, 1, 0)
    K.sweep(t.far, [east, north], [(0, 0), (.06, .02), (.06, .3), (0, .3)], LIME, low - .3)
    light(t, north, north.L - 3.4, .95, 1.5, 3.1, False, (3, 2), stone="key")
    K.door(t.m, north, north.L - 6.2, 0, .95, 2.15, style="flush", mat="kit_green", frame_mat="kit_grey", handle="lever", far=t.far)
    north.box(t.far, LIME, north.L - 6.33, north.L - 6.07, 2.3, 2.62, 0, .07, "flrb")
    for v in (2.4, 10.3, 13.2):                             # three windows with sidelights to the yard
        for x, width in ((0, .95), (-.78, .4), (.78, .4)):
            light(t, east, east.L - OUT - v + x, width, 1.6, 3.2, False, (3 if not x else 1, 4), stone="")
    block(t, u0, u1, a, c, low, eave)
    back = wall(t, u1, a, u1, c, 1, 0)
    back.shape(t.mesh, BRICK, [(0, eave), (back.L, eave), (back.L / 2, ridge)])
    K.trim(t.far, back, [(back.L + .3, eave - .2), (back.L / 2, ridge), (-.3, eave - .2)], [(-.15, 0), (-.15, .25), (.12, .25), (.12, 0)], LIME, ends=False)
    r = K.Rect(back.L / 2 - 1.6, back.L / 2 + 1.6, 7.6, 7.6)
    back.shape(t.mesh, "glass_dark", K.arch_points("round", r.u0, r.u1, 7.6, None, 10), PANE)
    K.fanlight(t.m, back, r.u0, r.u1, 7.6, rays=7, o=PANE + .03, effort=1)
    K.trim(t.far, back, K.arch_points("round", r.u0, r.u1, 7.6, None, 10), [(0, 0), (0, .07), (.2, .07), (.2, 0)], LIME, ends=False)
    back.box(t.far, LIME, 0, back.L, 7.3, 7.6, 0, .06, "f")
    for v, sg in ((a, -1), (c, 1)):
        up_face(t, "roof_metal", [(u0, v + sg * .3, eave - .2), (u1 + .15, v + sg * .3, eave - .2), (u1 + .15, mid, ridge), (u0, mid, ridge)])
        up_face(t, LIME, [(u0, v, eave - .2), (u1 + .15, v, eave - .2), (u1 + .15, v + sg * .3, eave - .2), (u0, v + sg * .3, eave - .2)], (0, -1, 0), t.far)
        side = wall(t, u0, v, u1, v, 0, sg)
        for x in (-.62, .62):                               # tall paired lights in one limestone frame
            light(t, side, side.L / 2 + x, 1.0, low + .7, 9.4, True, (2, 6), 3, stone="", sill=False)
        K.trim(t.far, side, [(side.L / 2 + 1.2, low + .7), (side.L / 2 + 1.2, 8.7), (side.L / 2, 9.75), (side.L / 2 - 1.2, 8.7), (side.L / 2 - 1.2, low + .7)],
               [(0, 0), (0, .08), (.16, .08), (.16, 0)], LIME, ends=False)
    block(t, u0, u0 + 1.3, a - 1.5, a - .1, low, RIDGE + 1.6, note=False)                              # the boiler's flue
    block(t, u0 - .06, u0 + 1.36, a - 1.56, a - .04, RIDGE + 1.6, RIDGE + 1.85, LIME, "kit_dark", note=False)


# ---- the parish house ------------------------------------------------------------------------------

def parish_house(t):
    west, split, party, south, back = 16.3 - OUT, 25.3, 29.7 - .04, 34.3 + OUT, 15.3
    flat = 11.6
    step = south - 1.0                                      # the east bay stands behind the gable
    rear = 24.0
    block(t, 18.3 - OUT, party, back, rear, 0, flat, lid="roof_gravel")
    block(t, west, split, rear, south, 0, HALL)
    block(t, split, party, rear, step, 0, HALL)
    # the gambrel: its ridge runs north, its steep sides in slate
    mid, h = (west + split) / 2, (split - west) / 2
    knee, o = h * .5, .35
    line = [(-h, HALL), (-knee, KNEE), (0, GABLE), (knee, KNEE), (h, HALL)]
    over = [(-h - o, HALL + .25)] + line[1:-1] + [(h + o, HALL + .25)]
    for (x0, y0), (x1, y1) in zip(over, over[1:]):
        up_face(t, SLATE, [(mid + x0, rear, y0), (mid + x0, south - .25, y0), (mid + x1, south - .25, y1), (mid + x1, rear, y1)])
    south_w = wall(t, west, south, split, south, 0, 1)
    c = south_w.L / 2
    gable = [(c + x, y) for x, y in line]
    south_w.shape(t.mesh, BRICK, gable[::-1])
    wall(t, west, rear, split, rear, 0, -1).shape(t.mesh, BRICK, gable[::-1])
    K.trim(t.mesh, south_w, [(c + x, y + .12) for x, y in line[::-1]], [(-.12, -.25), (-.12, .1), (.12, .1), (.12, -.25)], LIME, ends=True)
    west_w = wall(t, west, 27.85, west, south, -1, 0)
    court = wall(t, 18.3 - OUT, 15.6, 18.3 - OUT, 21.2, -1, 0)
    east_w = wall(t, split, step, party, step, 0, 1)
    ret = wall(t, split, step, split, south, 1, 0)
    band(t, [west_w, south_w, ret], BELT, .26, .07)
    band(t, east_w, BELT, .26, .07)
    K.sweep(t.far, [west_w, south_w, ret], [(.06, 0), (.06, .55), (0, .6)], LIME, 0.0)
    cornice(t, west_w, HALL - .2, .35, .45)
    cornice(t, east_w, HALL - .2, .35, .45)
    # brick corners, proud of the wall
    quoins(t, west_w, south_w, .62, BELT, BRICK)
    quoins(t, west_w, south_w, BELT + .28, HALL - .25, BRICK)
    quoins(t, south_w, ret, .62, HALL - .25, BRICK)
    for k in (-1, 0, 1):
        light(t, south_w, c + 2.75 * k, 1.15, 1.25, 3.95, True, (3, 4), 5, stone="key")
    for k in (-1, 1):
        light(t, south_w, c + 2.75 * k, 1.05, 5.15, 7.05, False, (3, 4), stone="key")
    # the tall window with sidelights on its little iron balcony
    light(t, south_w, c, .95, 4.75, 7.35, False, (3, 6), stone="key", sill=False)
    for k in (-1, 1):
        light(t, south_w, c + k * .82, .42, 4.75, 7.35, False, (1, 6), stone="", sill=False)
    K.balcony(t.far, south_w, c - 1.25, c + 1.25, 4.75, .65, .12, "slab", LIME, "iron", h=.95, small=t.m, effort=0)
    # the Palladian window in the gable
    light(t, south_w, c, 1.0, 8.5, 11.3, True, (3, 4), 5, stone="ring")
    for k in (-1, 1):
        light(t, south_w, c + k * .98, .46, 8.5, 10.6, False, (1, 4), stone="")
    # the two bays to the west, and their dormers
    for k in (0, 1):
        u = west_w.L * (.27 + .46 * k)
        light(t, west_w, u, 1.15, 1.25, 3.95, True, (3, 4), 5, stone="key")
        light(t, west_w, u, 1.05, 5.15, 7.05, False, (3, 4), stone="key")
        dormer(t, wall(t, west + .35, 27.85, west + .35, south, -1, 0), u)
    if court.L > 3:
        light(t, court, court.L / 2, 1.05, 5.15, 7.05, False, (3, 4), stone="key")
    # the east bay: a mansard front with one dormer, over the entry
    up_face(t, SLATE, [(split - .2, step + .3, HALL + .25), (party, step + .3, HALL + .25), (party, step - 1.7, flat), (split - .2, step - 1.7, flat)])
    up_face(t, "roof_gravel", [(split - .2, step - 1.7, flat), (party, step - 1.7, flat), (party, rear, flat), (split - .2, rear, flat)])
    flank = wall(t, party, rear, party, step, 1, 0)         # on the party wall
    side = [(0, HALL), (flank.L, HALL), (flank.L, flat), (1.7, flat), (0, HALL + .25)]
    at_south = G.dist(flank.a, G.chapel_xy(t.F, party, step)) < .01
    flank.shape(t.mesh, BRICK, side if at_south else [(flank.L - u, y) for u, y in side][::-1])
    x = east_w.L / 2
    light(t, east_w, x, 1.0, 5.5, 7.05, False, (3, 2), stone="key")
    dormer(t, wall(t, split, step - .35, party, step - .35, 0, 1), x)
    entry(t, east_w, x)
    # behind: two windows a storey over the yard
    yard = wall(t, 18.3 - OUT, back, party, back, 0, -1)
    K.sweep(t.far, [yard, court], [(0, 0), (.06, .02), (.06, .26), (0, .26)], LIME, flat - .26)
    for y in (5.2, 8.6):
        for u in (.9, 3.0):                                 # from the party wall
            light(t, yard, u, .95, y, y + 1.7, False, (3, 2), stone="key")


def dormer(t, w, u):
    K.dormer(t.far, w, u, HALL + .75, 1.25, 1.75, 1.35, "gable", .55, "kit_white", SLATE, SLATE, small=t.m, lights=(3, 2), effort=1)


def entry(t, w, u):
    """The parish house's own door: a one-storey pavilion with a pediment, a six-panel door between engaged columns and
    a round fanlight over it, up a short flight of concrete steps."""
    d, h, y0 = 1.3, 4.1, .6
    a, c = u - 1.65, u + 1.65
    f = w.out(d)
    w.box(t.mesh, BRICK, a, c, 0, h, 0, d, "flr")
    ends = [w.at(a, 0), w.at(a, d), w.at(c, d), w.at(c, 0)]
    t.ctx.record([w.at(a), w.at(c), w.at(c, d), w.at(a, d)], 0, h)
    K.sweep(t.mesh, ends, [(0, 0), (.14, .16), (.2, .32), (0, .32)], LIME, h - .2, ends=False)
    f.shape(t.mesh, BRICK, [(a - .2, h + .12), (c + .2, h + .12), (u, h + 1.35)])
    K.trim(t.mesh, f, [(c + .2, h + .12), (u, h + 1.35), (a - .2, h + .12)], [(-.16, 0), (-.16, .16), (.06, .22), (.06, -.1)], LIME, ends=True)
    top = K.Wall(w.a, w.b, tops=True)
    for x, g in ((a - .2, 1), (c + .2, -1)):
        q = [(x, h + .12, d + .15), (u, h + 1.35, d + .15), (u, h + 1.35, 0), (x, h + .12, 0)]
        top.face(t.mesh, SLATE, q[::-1] if g > 0 else q)
    K.steps(t.mesh, f, u - 1.25, u + 1.25, y0, 4, "trim_concrete", .3, 1.0, effort=0)
    K.door(t.m, f, u, y0, 1.05, 2.2, 1, "panel6", "kit_oak", "kit_white", handle="knob", far=t.far)
    f.shape(t.mesh, "glass_dark", K.arch_points("round", u - .56, u + .56, y0 + 2.4, None, 8), .02)
    K.fanlight(t.m, f, u - .56, u + .56, y0 + 2.4, rays=5, o=.05, effort=1)
    K.trim(t.far, f, K.arch_points("round", u - .56, u + .56, y0 + 2.4, None, 8), [(0, 0), (0, .09), (.2, .09), (.2, 0)], LIME, ends=False)
    for k in (-1, 1):
        f.box(t.far, LIME, u + k * .72 - .1, u + k * .72 + .1, y0, y0 + 2.4, 0, .1, "flr")
        K.column(t.m, f, (u + k * .72, .13), y0, y0 + 2.4, .1, LIME, sides=8, effort=1)
        K.lantern(t.m, f, u + k * 1.2, 2.75, effort=1)
        K.glow(t.ctx, f, K.Rect(u + k * 1.2 - .08, u + k * 1.2 + .08, 2.63, 2.87), o=.28)
    for x in (u - 1.2, u + 1.2):
        K.railing(t.m, f, [(x, y0, .1), (x, y0, 1.0), (x, 0.0, 2.0)], .9, effort=1)


# ---- the tower -------------------------------------------------------------------------------------

def tower(t):
    cu, cv, half = 15.2, 24.5, 3.35
    box = lambda r, y0, y1, mat, lid=None, note=False: block(t, cu - r, cu + r, cv - r, cv + r, y0, y1, mat, lid, note)
    sides = lambda r: [wall(t, cu - r, cv - r, cu - r, cv + r, -1, 0), wall(t, cu - r, cv + r, cu + r, cv + r, 0, 1),
                       wall(t, cu + r, cv + r, cu + r, cv - r, 1, 0), wall(t, cu + r, cv - r, cu - r, cv - r, 0, -1)]
    box(half, 0, SHAFT, BRICK, None, True)
    faces = sides(half)
    K.sweep(t.far, corners(faces), [(.08, 0), (.08, .62), (0, .7)], LIME, 0.0, closed=True)
    K.sweep(t.far, corners(faces), [(0, 0), (.09, .04), (.09, .22), (0, .3)], LIME, BELT, closed=True)
    K.sweep(t.mesh, corners(faces), [(0, 0), (.16, .1), (.2, .34), (0, .4)], LIME, SHAFT - .4, closed=True)
    for i in (0, 1, 3):
        w = faces[i]
        c = w.L / 2
        if i < 2:
            light(t, w, c, .85, 6.9, 8.8, False, (3, 5), stone="key")
        K.disc(t.mesh, w, c, 12.7, .05, 1.0, "kit_black", 16)                        # a clock, dark with pale hands
        K.trim(t.far, w, K.circle(c, 12.7, 1.0, 16), [(0, 0), (0, .14), (.2, .14), (.2, 0)], LIME, closed=True)
        for k in range(12):
            g = math.pi * k / 6
            K.trim(t.far, w, [(c + .68 * math.sin(g), 12.7 + .68 * math.cos(g)), (c + .86 * math.sin(g), 12.7 + .86 * math.cos(g))], [(-.03, .06), (.03, .06)], "kit_plate", ends=False)
        for g, r in ((math.radians(305), .5), (math.radians(60), .78)):               # ten past ten
            K.trim(t.far, w, [(c, 12.7), (c + r * math.sin(g), 12.7 + r * math.cos(g))], [(-.04, .075), (.04, .075)], "kit_plate", ends=False)
    south = faces[1].part(0, 16.3 - OUT - cu + half)                                 # the tower's own door, beside the parish house
    y0 = .3
    K.steps(t.mesh, south, south.L / 2 - 1.3, south.L / 2 + 1.3, y0, 2, "blk_granite", .32, .6, effort=0)
    K.door(t.m, south, south.L / 2, y0, 1.1, 2.4, 1, "panel6", "kit_oak", "kit_oak", handle="pull", far=t.far)
    K.trim(t.far, south, K.around(K.Rect(south.L / 2 - .62, south.L / 2 + .62, y0, y0 + 2.5)), [(0, 0), (0, .12), (.3, .12), (.3, 0)], LIME, ends=False)
    K.pediment(t.far, south, south.L / 2 - 1.1, south.L / 2 + 1.1, y0 + 2.8, .01, LIME, .3, effort=0)
    # the belfry: four pilasters a side, a louvred arch, an entablature with a low pediment
    r = 3.0
    box(r, SHAFT, BELL, LIME, LIME, True)
    faces = sides(r)
    for w in faces:
        c = w.L / 2
        for u in (.32, 1.15, w.L - 1.15, w.L - .32):
            w.box(t.far, LIME, u - .26, u + .26, SHAFT, BELL - 1.0, 0, .16, "flr")
            w.box(t.far, LIME, u - .32, u + .32, BELL - 1.25, BELL - 1.0, 0, .24, "flrb")
        q = K.Rect(c - .85, c + .85, SHAFT + .8, BELL - 2.4)
        w.shape(t.mesh, "kit_dark", K.outline(q, "round", None, 6), PANE)
        n = 9
        for k in range(n):                                                          # copper louvres
            y = q.y0 + (q.h + .6) * (k + .5) / n
            s = math.sqrt(max(0, .85 ** 2 - max(0, y - q.y1) ** 2)) - .03
            w.box(t.m, "copper", c - s, c + s, y, y + .1, PANE, .1, "fb")
        K.trim(t.far, w, K.arch_points("round", q.u0, q.u1, q.y1, None, 8), [(0, 0), (0, .1), (.24, .1), (.24, 0)], LIME, ends=False)
        w.shape(t.mesh, LIME, [(-.1, BELL), (w.L + .1, BELL), (c, BELL + 1.15)], .28)
        K.trim(t.mesh, w, [(w.L + .35, BELL), (c, BELL + 1.2), (-.35, BELL)], [(-.12, .28), (-.02, .5), (.08, .5), (.08, -.6)], LIME, ends=True)
    K.sweep(t.mesh, corners(faces), [(0, -.95), (.2, -.9), (.2, -.35), (.55, -.2), (.6, .02), (0, .06)], LIME, BELL, closed=True, tops=True)
    c0 = G.chapel_xy(t.F, cu, cv)
    o = K.at_point(c0, t.F[1], tops=True)
    urn = [(.2, 0), (.1, .4), (.28, .85), (.12, 1.15), (.0, 1.5)]
    for su in (-1, 1):
        for sv in (-1, 1):
            block(t, *sorted((cu + su * 2.65, cu + su * 3.35)), *sorted((cv + sv * 2.65, cv + sv * 3.35)), BELL, BELL + .7, LIME, LIME, note=False)
            K.lathe(t.far, o, (su * 3.0, BELL + .7, sv * 3.0), urn, LIME, sides=6, back=True)
    # the octagon, pierced by an arch on each side
    turn, foot = 22.5, BELL + 1.5
    box(2.45, BELL, foot, LIME, LIME)
    R = 2.35
    pts = [o.at(R * math.cos(math.radians(turn + 45 * k)), R * math.sin(math.radians(turn + 45 * k))) for k in range(8)]
    ring = G.oriented(pts, True)
    t.mesh.prism(LIME, ring, foot, DRUM)
    t.ctx.record(ring, foot, DRUM)
    for k in range(8):
        w = K.Wall(ring[k], ring[(k + 1) % 8])
        if (w.at(w.L / 2, 1)[0] - c0[0]) ** 2 + (w.at(w.L / 2, 1)[1] - c0[1]) ** 2 < (w.at(w.L / 2)[0] - c0[0]) ** 2 + (w.at(w.L / 2)[1] - c0[1]) ** 2:
            w = K.Wall(w.b, w.a)
        q = K.Rect(w.L / 2 - .47, w.L / 2 + .47, foot + .75, foot + 2.9)
        K.cut(t.mesh, t.ctx, w, [K.outline(q, "round", None, 6)])
        K.recess(t.mesh, w, q, .4, LIME, None, "round", n=6)
        inner = K.Wall(w.at(w.L - .17, -.4), w.at(.17, -.4))                         # the inside of the wall, seen through the arches opposite
        for u0, u1, y0, y1 in ((0, inner.L / 2 - .47, foot, DRUM), (inner.L / 2 + .47, inner.L, foot, DRUM), (inner.L / 2 - .47, inner.L / 2 + .47, foot + 3.37, DRUM)):
            inner.rect(t.mesh, LIME, u0, u1, y0, y1)
        K.panel(t.far, w, K.Rect(w.L / 2 - .45, w.L / 2 + .45, foot + 3.75, foot + 4.45), LIME, .05, .06, effort=0)
    turned = lambda m, p, mat=LIME: K.lathe(m, o, (0, 0, 0), p, mat, sides=8, turn=turn, back=True, caps=False)
    turned(t.mesh, [(R, DRUM - .7), (R + .12, DRUM - .6), (R + .15, DRUM - .3), (R + .42, DRUM - .1), (R + .42, DRUM + .1), (1.95, DRUM + .12)])
    turned(t.mesh, [(1.95, DRUM + .1), (1.95, DRUM + .5), (1.15, DRUM + 1.7), (1.15, DRUM + 2.0), (1.0, DRUM + 2.1)])
    for k in range(8):
        g = math.radians(turn + 45 * k)
        x, z = math.cos(g), math.sin(g)
        K.lathe(t.far, o, ((R + .02) * x, foot + .1, (R + .02) * z), [(.23, .1), (.17, .2), (.16, 4.2), (.26, 4.45)], LIME, sides=5, back=True)
        K.lathe(t.mesh, o, ((R + .02) * x, DRUM + .1, (R + .02) * z), [(.2, 0), (.2, 1.0), (.02, 1.05)], LIME, sides=4, turn=turn + 45 * k + 45, back=True)
        K.lathe(t.far, o, ((R + .02) * x, DRUM + 1.05, (R + .02) * z), [(.06, 0), (.18, .36), (.0, .85)], LIME, sides=5, back=True)
    turned(t.mesh, [(R + .1, DRUM + .75), (R + .1, DRUM + .92), (R - .12, DRUM + .92), (R - .12, DRUM + .75), (R + .1, DRUM + .75)])   # the balustrade's rail
    # the spire: a tapered shaft with six raised bands, a ball and a gilded cock
    y0, y1, r0, r1 = DRUM + 2.05, TIP - 2.0, 1.0, .13
    turned(t.mesh, [(r0, y0), (r1, y1), (0.0, y1 + .1)])
    for k in range(6):
        y = y0 + (y1 - y0) * (.03 + .155 * k)
        r = r0 + (r1 - r0) * (y - y0) / (y1 - y0)
        turned(t.far, [(r, y), (r + .08, y + .04), (r + .07, y + .18), (r - .03, y + .22)])
    K.lathe(t.mesh, o, (0, y1, 0), [(.04, 0), (.04, .25), (.2, .4), (.2, .6), (.03, .75), (.03, 1.45)], "kit_black", sides=6, back=True, caps=False)
    cock = [(-.42, .28), (-.2, .02), (.16, .02), (.26, .22), (.42, .3), (.3, .36), (.24, .5), (.12, .3), (-.08, .22), (-.3, .52)]
    for w in (o, K.at_point(c0, (-t.F[1][0], -t.F[1][1]))):
        sg = 1 if w is o else -1
        w.shape(t.mesh, "church_gilt", K._ccw([(sg * x, TIP - .56 + y) for x, y in cock]), .01)

