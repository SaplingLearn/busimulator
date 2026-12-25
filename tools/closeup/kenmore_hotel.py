"""The hotel on the south side of Kenmore Square (2003): the forward block with its two pavilions and the long wing.

Known, from photographs of 2010 to 2025: the order of everything on the forward block's front; that the wing's ground
floor is a row of flat stone arches, one under every bow and one under every brick bay between; bows of cast stone with
a balustrade and a real dormer on each. The map says 5 storeys under the roof, 20.6 m. Sizes are ESTIMATES.
How many shops there are today and which arches hold their doors is NOT known: SHOPS below is an invented rhythm, so
that the row reads as separate shops. No names, no lettering. Sources: refs/survey/kenmore-buildings.md.
"""
import math
import types

from . import kit as K
from . import kenmore_front as F
from .kenmore_front import Front, holes, sash

G = None

_COLOURS = """trim_stone_cbc4b6 painted_8f897c trim_stone_c4bdaf trim_stone_b9b2a4 brick_a8836a trim_cream_d9cfb4 granite_a8765f painted_d9d2bd painted_2f2a26 slate_5c545a
    metal_4e474a""".split()
PLAIN = {name: tuple(int(name[-6:][k:k + 2], 16) for k in (0, 2, 4)) for name in _COLOURS}
BASE, STONE, DARKER, BRICK, CREAM, GRANITE = "trim_stone_cbc4b6", "trim_stone_c4bdaf", "trim_stone_b9b2a4", "brick_a8836a", "trim_cream_d9cfb4", "granite_a8765f"
JOINT = "painted_8f897c"
PALE, BRONZE, SLATE, CAP = "painted_d9d2bd", "painted_2f2a26", "slate_5c545a", "metal_4e474a"

OUT = 0.3
FLOORS = (6.2, 9.25, 12.3, 15.35)                # the four storeys over the ground floor
EAVE, WING_TOP, PAV_TOP, MID_TOP = 18.4, 21.0, 24.4, 25.2
SILL, HEAD = .85, 2.45                           # of a window above its floor
PAV, MID = (0.0, 10.4), (10.4, 18.1)             # from the east: a pavilion, the set-back middle, then the other pavilion
BACK = 2.5                                       # how far the middle stands back above the ground floor
BOWS, BOW_AT, BOW_STEP = 9, 3.2, 8.17            # along the wing, from the forward block
STATION = (7.1, 13.3)                            # here the way into the station stands before the wing (tools/closeup/kenmore_station.py)
# the wing's arches from the east, two to a bow: (how many, frames, the arch with the door, leaves, a blank blade sign). INVENTED
SHOPS = ((2, BRONZE, 0, 1, False), (3, PALE, 1, 2, True), (2, BRONZE, 1, 1, False), (4, BRONZE, 2, 2, False), (2, PALE, 0, 1, True), (2, BRONZE, 1, 2, False))


def build(mesh, b, ctx, rng, vols):
    v = vols[0]
    v.party = True
    T = types.SimpleNamespace(mesh=mesh, far=mesh.detail, m=mesh.close, ctx=ctx, b=b, v=v)
    raw = v.rings[0]
    ro = G.offset_ring_var(raw, [OUT] * len(raw))
    n = len(ro)
    edges = [Front([ro[i], ro[(i + 1) % n]]) for i in range(n)]
    north = lambda f: f.pts[1][0] < f.pts[0][0] - 5 and f.L > 10
    fwd, wing = sorted((f for f in edges if north(f)), key=lambda f: f.L)[-2:]
    if fwd.pts[0][1] < wing.pts[0][1]:
        fwd, wing = wing, fwd
    forward_base(T, fwd)
    forward_top(T, fwd)
    wing_base(T, wing)
    wing_top(T, wing)
    for f in edges:
        if f not in (fwd, wing):
            side(T, f)
            if f.L > 12 and math.dist(f.pts[1], fwd.pts[0]) < .1:
                corner_bay(T, f)
    # the low slate slopes round the whole outline, and the roof
    inner = G.offset_ring_var(raw, [-1.5] * n)
    for i in range(n):
        j = (i + 1) % n
        f = edges[i]
        a, c = (.0, f.L)
        if f is fwd:
            continue
        mesh.face(SLATE, [f.P(a, EAVE, .0), f.P(c, EAVE, .0), (inner[j][0], WING_TOP, -inner[j][1]), (inner[i][0], WING_TOP, -inner[i][1])])
        if f.L > 1:
            f.box(mesh, CAP, 0, f.L, EAVE - .06, EAVE + .16, -.1, .42, "ftblr")
    mesh.flat("roof_dark", [inner], WING_TOP, True)
    ctx.record(raw, 0.0, FLOORS[0])
    ctx.record(notched(raw, fwd), FLOORS[0], EAVE)
    ctx.record(inner, EAVE, WING_TOP)
    return PAV_TOP


def notched(raw, f):
    """The outline above the ground floor: the middle of the forward block stands back."""
    a, b = f.pts
    i = min(range(len(raw)), key=lambda k: math.dist(raw[k], a))
    return G.oriented(raw[:i + 1] + [f.at(MID[0], -OUT), f.at(MID[0], -BACK - OUT), f.at(MID[1], -BACK - OUT), f.at(MID[1], -OUT)] + raw[i + 1:], True)


def night(T, f, hs, o, floor, share=.8):
    from . import kenmore
    kenmore.night(T, f, hs, o, floor, None, share)


def shop_light(T, f, a, b, y0, y1, o, on=15.4, off=22.6):
    F.lit(T.ctx, f, a, b, y0, y1, o, "lit_soft", (on, off))


def doors(T, f, s, o, leaves, mat, height=2.3):
    w = .95 * leaves
    a, b = s - w / 2, s + w / 2
    for p, q in ((a - .07, a), (b, b + .07)) + (((s - .05, s + .05),) if leaves == 2 else ()):
        f.box(T.far, mat, p, q, .02, height, o, o + .1, "flr")
    f.box(T.far, mat, a - .07, b + .07, height, height + .1, o, o + .11, "fb")
    f.box(T.far, mat, a, b, .02, .28, o, o + .08, "ft")
    wl = f.wall(a, b, o)
    for u in ((w / 2 - .13, w / 2 + .13) if leaves == 2 else (.12,)):
        K.pull(T.m, wl, u, .8, 1.5, .08, "kit_steel", .015)


# ---- the ground floors --------------------------------------------------------------------------------
def string_course(T, f, a, b):
    f.box(T.mesh, STONE, a, b, 5.55, 5.8, 0, .1, "fbtlr")
    f.box(T.mesh, STONE, a, b, FLOORS[0] - .14, FLOORS[0] + .06, 0, .16, "fbtlr")


def forward_base(T, f):
    rect, arch = [(c - .85, c + .85) for c in (1.75, 8.65, 19.85, 26.75)], [(3.7, 6.7), (12.4, 16.1), (21.2, 25.3)]
    top = 4.75
    hs = holes(T, f, BASE, -.2, FLOORS[0], [(0.0, top, rect + arch)], depth=.35)
    for h in hs:
        a, b, _, _ = h
        flat = b - a < 2
        if not flat:
            p = F.arched(T, f, BASE, a, b, top, .6, .35, 8)
            F.over(T.far, f, p, STONE, .02, .36, 0, .06)
        else:
            f.box(T.far, STONE, a - .1, b + .1, top, top + .3, 0, .05, "fb")
        if (a, b) in arch[:2]:                                # the restaurant's door and the hotel's
            hotel = (a, b) == arch[1]
            mat, s = "kit_black" if not hotel else BRONZE, (a + b) / 2
            f.rect(T.far, mat, a, b, 2.75, 3.1, -.27)
            for x in (a, s - 1.05, s + .97, b - .08):
                f.rect(T.far, mat, x, x + .08, 0, 2.8, -.28)
            for x in (s - .62, s + .54) if hotel else (s - .5, s + .42):
                f.rect(T.far, PALE, x, x + .07, 3.1, top - .05, -.28)
            doors(T, f, s, -.35, 2, mat, 2.6)
            F.lit(T.ctx, f, a + .1, b - .1, .1, top - .7, -.35, "lit_neutral" if hotel else "lit_soft", (15.2, 34.5 if hotel else 23.5))
            continue
        f.box(T.mesh, GRANITE, a, b, -.2, .8, -.35, -.06, "ft")
        sash(T, f, (a, b, .8, top), .35, PALE, 2 if flat else 4, (.33, .66), w=.07, rim=.08)
        shop_light(T, f, a + .05, b - .05, .85, top - (.1 if flat else .65), -.35, 15.2, 23.5)
    F.courses(T, f, JOINT, 0, f.L, .8, 4.1, .55, hs)
    s = 0.0                                                    # the granite foot between the openings
    for a, b in sorted(rect + arch) + [(f.L, f.L)]:
        f.box(T.mesh, GRANITE, s, a, -.2, .8, 0, .05, "ftlr")
        s = b
    string_course(T, f, 0, f.L)
    f.box(T.mesh, BASE, MID[0] - .15, MID[1] + .15, 5.0, FLOORS[0] + .06, 0, .2, "fbtlr")
    f.lid(T.mesh, "roof_gravel", *MID, FLOORS[0] + .06, -BACK, .2)
    w = f.wall(*MID)
    for a, b in ((0, 1.35), (w.L - 1.35, w.L)):
        w.box(T.mesh, STONE, a, b, FLOORS[0] + .06, FLOORS[0] + 1.05, -.1, .14, "flrtk")
    K.balustrade(T.far, w, 1.35, w.L - 1.35, FLOORS[0] + .06, .02, .95, STONE, .3, .2, piers=False, effort=0)
    # the blank black awning over the restaurant's door
    K.awning(T.mesh, f.wall(3.5, 6.9), 0, 3.4, 3.65, 1.2, .55, .3, "kit_black", ribs=2, effort=0)
    dome(T, f, (arch[1][0] + arch[1][1]) / 2)
    for s in (11.35, 17.15):                                   # the two lanterns beside the hotel's door
        w = f.wall(s - .5, s + .5)
        K.lantern(T.far, w, .5, 3.3, "kit_black", .7, .3)
        K.glow(T.ctx, w, K.Rect(.38, .62, 3.15, 3.45), .45, "lit_warm", 15.2, 34.5)


def dome(T, f, c):
    """The black round-topped canopy to the kerb, on four slim posts; blank."""
    h, o0, o1, lo = 2.05, .02, 3.6, 2.85
    n = 8
    p = [(c - h * math.cos(math.pi * k / n), lo + .25 + .95 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    for (s, y), (t, z) in zip(p, p[1:]):
        T.mesh.face("kit_black", [f.P(s, y, o1), f.P(t, z, o1), f.P(t, z, o0), f.P(s, y, o0)])
        T.far.face("kit_dark", [f.P(t, z, o1), f.P(s, y, o1), f.P(s, y, o0), f.P(t, z, o0)])
    T.mesh.face("kit_black", [f.P(c - h, lo, o1), f.P(c + h, lo, o1)] + [f.P(s, y, o1) for s, y in reversed(p)])
    T.far.face("kit_dark", [f.P(c + h, lo, o1), f.P(c - h, lo, o1)] + [f.P(s, y, o1) for s, y in p])
    for s, right in ((c - h, False), (c + h, True)):
        f.end(T.mesh, "kit_black", s, lo, lo + .25, o0, o1, right)
        f.end(T.far, "kit_dark", s, lo, lo + .25, o0, o1, not right)
    for s in (c - h + .06, c + h - .06):
        for o in (o1 - .06,):
            f.box(T.mesh, "kit_iron", s - .035, s + .035, -.05, lo, o - .035, o + .035, "flrk")
            F.stop(T.ctx, f, s, o, lo)


def wing_base(T, f):
    bays = [BOW_AT + BOW_STEP / 2 * k for k in range(BOWS * 2 - 1)]
    row = [(c - 1.5, c + 1.5) for c in bays if not STATION[0] - 1.2 < c < STATION[1] + 1.2]
    top, dp = 4.55, .35
    look = [(BRONZE, True, 1, False)]                          # the first arch, by itself: what it is, is not known
    for n, frame, door, leaves, sign in SHOPS:
        look += [(frame, k == door, leaves, sign and k == n - 1) for k in range(n)]
    hs = holes(T, f, BASE, -.2, FLOORS[0], [(0.0, top, row)], depth=dp)
    for i, (h, (frame, door, leaves, sign)) in enumerate(zip(hs, look)):
        a, b, _, _ = h
        c = (a + b) / 2
        p = F.arched(T, f, BASE, a, b, top, .55, dp, 6)
        F.over(T.far, f, p, STONE, .02, .3, 0, .06)
        if door:
            s = c if leaves == 2 else b - .5 - .06
            doors(T, f, s, -dp, leaves, frame, 2.35)
            for p_, q in ((a, s - .55 * leaves), (s + .55 * leaves, b)):
                if q - p_ > .3:
                    f.box(T.mesh, GRANITE, p_, q, -.2, .45, -dp, -.08, "ftlr")
            sash(T, f, (a, b, 2.45, top), dp, frame, 3, (.5,), w=.07, rim=.08)
            for x in (a + 1.0, b - 1.0) if leaves == 1 else (a + .04, b - .04):
                f.rect(T.far, frame, x - .04, x + .04, .1, 2.5, .05 - dp)
        else:
            f.box(T.mesh, GRANITE, a, b, -.2, .75, -dp, -.06, "ft")
            sash(T, f, (a, b, .75, top), dp, frame, 3, 4, w=.07, rim=.08)
        shop_light(T, f, a + .05, b - .05, .5 if door else .8, top - .6, -dp, 15.4, 21.6 + (i * 7 % 5) * .45)
        if sign:                                               # a small blade sign, blank
            s = b + .54
            f.box(T.far, "kit_iron", s - .02, s + .02, 3.72, 3.76, 0, .85, "flrtb")
            f.box(T.far, "kit_black", s - .03, s + .03, 3.05, 3.68, .2, .82, "flrtb")
    s = 0.0
    for a, b in row + [(f.L, f.L)]:
        f.box(T.mesh, GRANITE, s, a, -.2, .75, 0, .05, "ftlr")
        s = b
    F.courses(T, f, JOINT, 0, f.L, .75, 4.05, .55, hs + [(*STATION, 0, 9)])
    m = sum(STATION) / 2                                       # the station's way in, until its own front stands here
    f.rect(T.mesh, "kit_dark", m - 1.7, m + 1.7, 0, 2.7, .012)
    string_course(T, f, 0, f.L)
    for i, (a, b) in enumerate(row):                           # small lamps on the piers
        if i % 2:
            w = f.wall(a - .8, a - .3)
            K.lantern(T.far, w, .25, 3.0, "kit_black", .34, .14)
            K.glow(T.ctx, w, K.Rect(.16, .34, 2.9, 3.1), .26, "lit_warm", 15.4, 30.0)


# ---- the storeys above ----------------------------------------------------------------------------------
def wall_over(T, f, cols, a=0.0, b=None, guards=False, plain=False):
    """Brick with one window a storey in each column, stone panels between them, the last storey cream."""
    b = f.L if b is None else b
    rows = [(y + SILL, y + HEAD, cols) for y in FLOORS]
    hs = holes(T, f, BRICK, FLOORS[0], FLOORS[3], rows[:3], a, b, .14)
    hs += holes(T, f, CREAM, FLOORS[3], EAVE, rows[3:], a, b, .14)
    for h in hs:
        p, q, lo, hi = h
        sash(T, f, h, .14, PALE, 2 if q - p > 1.5 and not plain else 1, () if plain and f.L > 60 else (.5,), w=.05, rim=.06, sides=False)
        for s, t in ((p - .16, p), (q, q + .16)) if not plain else ():
            f.rect(T.far, STONE, s, t, lo - .1, hi + .16, .03)
        f.rect(T.far, STONE, p, q, hi, hi + .16, .03)
        f.box(T.far, STONE, p - .16, q + .16, lo - .12, lo, 0, .07, "fb")
        if not plain and lo > 8 and lo < FLOORS[3]:                # the panel under it
            f.rect(T.far, STONE, p - .16, q + .16, lo - 1.32, lo - .2, .02)
            f.rect(T.far, DARKER, p, q, lo - 1.16, lo - .36, .032)
        if guards and lo < FLOORS[1]:                          # black iron before the first row above the shops
            w = f.wall(p - .08, q + .08)
            f.box(T.far, "kit_iron", p - .08, q + .08, lo + .72, lo + .76, .06, .14, "ftb")
            f.box(T.far, "kit_iron", p - .08, q + .08, lo + .04, lo + .08, .06, .14, "ftb")
            m = round(w.L / .16)
            for i in range(m + 1):
                f.rect(T.m, "kit_iron", p - .08 + w.L * i / m - .01, p - .08 + w.L * i / m + .01, lo + .08, lo + .72, .11)
    for i, y in enumerate(FLOORS):
        night(T, f, [h for h in hs if abs(h[2] - y - SILL) < .01], -.14, i + 1)
    f.box(T.mesh, STONE, a, b, FLOORS[3] - .12, FLOORS[3] + .1, 0, .09, "fbt")
    f.box(T.far, CREAM, a, b, EAVE - .5, EAVE - .36, 0, .06, "fb")
    k = 0 if plain else max(1, round((b - a) / .62))
    for i in range(k):
        s = a + (b - a) * (i + .5) / k
        f.box(T.far, CREAM, s - .1, s + .1, EAVE - .26, EAVE - .06, 0, .26, "fb")


CURVE = ((-1, 0), (-.94, .62), (-.74, 1), (.74, 1), (.94, .62), (1, 0))


def bow(T, f, c, floors, width=4.3, d=.95, foot=None):
    """A bow of cast stone, flat in the middle with round corners: a wide window between two narrow ones, and one on
    each bend, on every floor; a balustrade on top."""
    h = width / 2
    y0, y1 = FLOORS[floors[0]] + .12, FLOORS[floors[-1] + 1] + .25
    pts = [f.at(c + h * x, d * o) for x, o in CURVE]
    g = Front(pts)
    g.rect(T.mesh, STONE, 0, g.L, y0, y1)
    ring = G.oriented(pts, True)
    T.mesh.flat(STONE, [ring], y0, False)
    T.mesh.flat("roof_gravel", [ring], y1, True)
    if foot:                                                   # it hangs on a smaller moulding
        inner = Front([f.at(c + h * .92 * x, d * .78 * o) for x, o in CURVE])
        inner.rect(T.mesh, STONE, 0, inner.L, y0 - .28, y0)
        T.mesh.flat(STONE, [G.oriented(inner.pts, True)], y0 - .28, False)
    m = g.L / 2
    bend = (g.cum[1] + g.cum[2]) / 2
    wins = [(m - .95, m + .95, 2), (m - 1.47, m - 1.13, 1), (m + 1.13, m + 1.47, 1), (bend - .3, bend + .3, 1), (g.L - bend - .3, g.L - bend + .3, 1)]
    for j in floors:
        y = FLOORS[j]
        for a, b, n in wins:
            glass_on(T, g, a, b, y + SILL, y + HEAD, n)
        g.box(T.far, STONE, 0, g.L, y + .02, y + .16, 0, .08, "fbt")
        g.rect(T.far, DARKER, m - 1.45, m + 1.45, y + .24, y + .74, .01)
        night(T, g, [(a, b, y + SILL, y + HEAD) for a, b, _ in wins[:1]], .012, j + 1)
    g.box(T.mesh, STONE, 0, g.L, y1 - .16, y1 + .08, -.1, .14, "fbt")
    g.rect(T.mesh, STONE, 0, g.L, y1 + .72, y1 + .9, .1)
    g.lid(T.mesh, STONE, 0, g.L, y1 + .9, -.12, .1)
    g.lid(T.far, STONE, 0, g.L, y1 + .72, -.12, .1, up=False)
    Front(g.pts[::-1]).rect(T.far, STONE, 0, g.L, y1 + .72, y1 + .9, .12)
    k = round(g.L / .26)
    for i in range(k):
        s = g.L * (i + .5) / k
        wide = .2 if i % 7 == 0 else .07
        g.rect(T.far, STONE, s - wide, s + wide, y1 + .08, y1 + .72, .03)
    return y1


def glass_on(T, g, a, b, lo, hi, n, frame=PALE, o=.0):
    g.rect(T.mesh, "glass_dark", a, b, lo, hi, o + .012)
    for p, q in ((a - .05, a + .03), (b - .03, b + .05)):
        g.rect(T.far, frame, p, q, lo - .05, hi + .05, o + .05)
        g.box(T.m, frame, p, q, lo - .05, hi + .05, o, o + .05, "lr") if lo < 9 else None
    for y in (lo - .02, (lo + hi) / 2, hi - .02) if n > 1 else (lo - .02, hi - .02):
        g.rect(T.far, frame, a, b, y - .03, y + .03, o + .045)
    for i in range(1, n):
        x = a + (b - a) * i / n
        g.rect(T.far, frame, x - .025, x + .025, lo, hi, o + .055)


def dormer(T, f, c, y0, width=2.7, o=.45, triangle=False, back=1.4, y1=19.35):
    """The stone window over a bow, half before the wall and half in the slates, under a round or a pointed gable."""
    h = width / 2
    a, b = c - h, c + h
    f.box(T.mesh, STONE, a, b, y0, y1, -back, o, "flr")
    f.box(T.mesh, STONE, a - .22, b + .22, y1 - .02, y1 + .2, -back, o + .2, "flrtb")
    rise = .95 if triangle else .78
    n = 2 if triangle else 8
    p = [(a - .22, y1 + .2), (c, y1 + .2 + rise), (b + .22, y1 + .2)] if triangle else F.arc(a - .22, b + .22, y1 + .2, rise, n)
    T.mesh.face(STONE, [f.P(s, y, o + .1) for s, y in p[::1]][::-1])
    for (s, y), (t, z) in zip(p, p[1:]):
        T.mesh.face(STONE, [f.P(s, y + .05, o + .24), f.P(t, z + .05, o + .24), f.P(t, z + .05, -back - .8), f.P(s, y + .05, -back - .8)])
        T.mesh.face(STONE, [f.P(s, y - .15, o + .24), f.P(t, z - .15, o + .24), f.P(t, z + .05, o + .24), f.P(s, y + .05, o + .24)])
        T.far.face(STONE, [f.P(t, z - .15, o + .24), f.P(s, y - .15, o + .24), f.P(s, y - .15, o + .1), f.P(t, z - .15, o + .1)])
    wide = 1.15 if triangle else .85
    glass_on(T, f, c - wide, c + wide, y0 + .95, y1 - .35, 3, PALE, o)
    K.frame(T.far, f.wall(c - wide - .25, c + wide + .25, 0), STONE, K.Rect(0, 2 * wide + .5, y0 + .8, y1 - .12), K.Rect(.2, 2 * wide + .3, y0 + .92, y1 - .32), o + .06, returns="")
    night(T, f, [(c - wide, c + wide, y0 + .95, y1 - .35)], o + .012, 4)


def mansard(T, f, a, b, front, deep, top, lean=1.25):
    """A tall steep roof on the pavilion from a to b, its flared metal cap on it."""
    e = .32
    lo = [(a - e, front + e), (b + e, front + e), (b + e, front - deep), (a - e, front - deep)]
    k = lean
    hi = [(a + k, front - k), (b - k, front - k), (b - k, front - deep + k), (a + k, front - deep + k)]
    cap = [(s + (.42 if s > (a + b) / 2 else -.42), o + (.42 if o > front - deep / 2 else -.42)) for s, o in hi]
    y1 = top - .8
    for i in range(4):
        j = (i + 1) % 4
        T.mesh.face(SLATE, [f.P(lo[i][0], EAVE + .1, lo[i][1]), f.P(lo[j][0], EAVE + .1, lo[j][1]), f.P(hi[j][0], y1, hi[j][1]), f.P(hi[i][0], y1, hi[i][1])])
        T.mesh.face(CAP, [f.P(hi[i][0], y1, hi[i][1]), f.P(hi[j][0], y1, hi[j][1]), f.P(cap[j][0], top - .14, cap[j][1]), f.P(cap[i][0], top - .14, cap[i][1])])
        T.mesh.face(CAP, [f.P(cap[i][0], top - .14, cap[i][1]), f.P(cap[j][0], top - .14, cap[j][1]), f.P(cap[j][0], top, cap[j][1]), f.P(cap[i][0], top, cap[i][1])])
    T.mesh.face("roof_dark", [f.P(s, top, o) for s, o in cap])
    f.box(T.mesh, CAP, a - e - .08, b + e + .08, EAVE - .06, EAVE + .12, front - .1, front + e + .1, "ftblr")
    T.ctx.record(f.ring(a + .6, b - .6, front - deep + .6, front - .6), EAVE, top - .3)


def forward_top(T, f):
    for a in (PAV[0], MID[1]):
        b = PAV[1] if a == 0 else f.L
        c = (a + b) / 2
        wall_over(T, f, [(a + .95, a + 2.05), (b - 2.05, b - .95)], a, b)
        # quoins at the corners: strips of the same stone, cut level
        for s, t in ((a, a + .42), (b - .42, b)):
            f.rect(T.far, BASE, s, t, FLOORS[0] + .06, FLOORS[3] - .12, .03)
        # the flat bay one floor up, the bow over it, the dormer
        f.box(T.mesh, STONE, c - 1.75, c + 1.75, FLOORS[0] - .55, FLOORS[1] + .1, 0, .38, "flrb")
        for p, q, n in ((c - .95, c + .95, 2), (c - 1.55, c - 1.2, 1), (c + 1.2, c + 1.55, 1)):
            glass_on(T, f, p, q, FLOORS[0] + SILL, FLOORS[0] + HEAD, n, PALE, .38)
        night(T, f, [(c - .95, c + .95, FLOORS[0] + SILL, FLOORS[0] + HEAD)], .392, 1)
        y = bow(T, f, c, (1, 2), 4.5, 1.05, foot=True)
        dormer(T, f, c, y)
        mansard(T, f, a, b, 0.0, 11.0, PAV_TOP)
    g = Front([f.at(MID[0], -BACK), f.at(MID[1], -BACK)])
    c = g.L / 2
    wall_over(T, g, [(.5, 1.35), (g.L - 1.35, g.L - .5)])
    y = bow(T, g, c, (1, 2), 4.1, .95, foot=True)
    dormer(T, g, c, y, 3.0, .45, triangle=True, y1=19.0)
    mansard(T, f, MID[0] + .3, MID[1] - .3, -BACK, 8.5, MID_TOP, 1.1)
    for s, p, q in ((MID[0], -BACK, 0), (MID[1], -BACK, 0)):    # the pavilions' inner sides
        right = s == MID[0]
        f.end(T.mesh, BRICK, s, FLOORS[0], FLOORS[3], p, q, right)
        f.end(T.mesh, CREAM, s, FLOORS[3], EAVE, p, q, right)


def wing_top(T, f):
    cs = [BOW_AT + BOW_STEP * k for k in range(BOWS)]
    mid = [(p + q) / 2 for p, q in zip(cs, cs[1:])]
    wall_over(T, f, [(c - .95, c + .95) for c in mid], guards=True)
    for c in cs:
        y = bow(T, f, c, (0, 1, 2), 4.3, .95, foot=True)
        dormer(T, f, c, y, back=1.2, y1=19.2)


def side(T, f):
    """The other walls: the same storeys, plain. Only the east one, on the side street, can be seen well."""
    if f.L < 6:
        f.rect(T.mesh, BASE, 0, f.L, -.2, FLOORS[0])
        f.rect(T.mesh, BRICK, 0, f.L, FLOORS[0], FLOORS[3])
        f.rect(T.mesh, CREAM, 0, f.L, FLOORS[3], EAVE)
        return
    back = f.L > 60
    n = round(f.L / (5.6 if back else 4.2))
    cols = [(f.L * (i + .5) / n - .95, f.L * (i + .5) / n + .95) for i in range(n)]
    wall_over(T, f, cols, plain=True)
    if back:
        f.rect(T.mesh, BASE, 0, f.L, -.2, FLOORS[0])
        for s in (12.0, 48.0, 80.0):
            f.box(T.far, "kit_steel", s - .6, s + .6, 0, 2.25, 0, .03, "f")
            f.box(T.far, "kit_grey", s - .52, s + .52, 0, 2.17, 0, .05, "f")
    else:
        hs = holes(T, f, BASE, -.2, FLOORS[0], [(.9, 4.4, cols[1:-1] if f.L > 30 else cols)], depth=.3)
        for h in hs:
            sash(T, f, h, .3, PALE, 2, (.33, .66), w=.07, rim=.08)
        shop = [h for h in hs]
        for h in shop:
            shop_light(T, f, h[0], h[1], h[2], h[3], -.3)
        f.box(T.mesh, GRANITE, 0, f.L, -.2, .8, 0, .05, "ftlr")
    string_course(T, f, 0, f.L)


def corner_bay(T, f):
    """On the side street, beside the corner: quoins, and one stack like those of the front, shallower (photo of 2010)."""
    n = round(f.L / 4.2)
    c = f.L * (n - 1.5) / n                                    # over the last but one column of windows
    for s in (f.L - .42, c - 3.9):
        f.rect(T.far, BASE, s, s + .42, FLOORS[0] + .06, FLOORS[3] - .12, .03)
    f.box(T.mesh, STONE, c - 1.6, c + 1.6, FLOORS[0] - .55, FLOORS[1] + .1, 0, .3, "flrb")
    glass_on(T, f, c - .95, c + .95, FLOORS[0] + SILL, FLOORS[0] + HEAD, 2, PALE, .3)
    night(T, f, [(c - .95, c + .95, FLOORS[0] + SILL, FLOORS[0] + HEAD)], .312, 1)
    dormer(T, f, c, bow(T, f, c, (1, 2), 4.0, .7, foot=True))


BUILDINGS = {"way/29650741"}


def finish(mesh, b, ctx, vols, top):
    """Everything is drawn by build() already; the entry lets tools/check_closeup.py --area find the building."""
