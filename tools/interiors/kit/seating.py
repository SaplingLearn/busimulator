"""Chairs, stools, benches, tablet-arm and theatre seats, pews, arena seats."""
import math

from ._draw import MATERIALS, arc, family, part, rng, shade


def _shell(prof, half, dish=.02, cols=3, wing=0.0, flat=.72):
    """Rows for a moulded seat: prof (z, y) points from the front lip over the seat and up the back,
    half its half width at each; a flat middle, the sides rolled up by `dish` (more by `wing` on the
    back). cols = 1: no rolled sides."""
    rows = []
    for i, (z, y) in enumerate(prof):
        a, b = prof[max(0, i - 1)], prof[min(len(prof) - 1, i + 1)]
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        nz, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L          # the side a sitter touches
        w = half[i] if isinstance(half, (list, tuple)) else half
        e = dish + wing * max(0, nz)
        ts = ((-1, e), (-flat, 0), (flat, 0), (1, e)) if cols > 1 else ((-1, 0), (1, 0))
        rows.append([(w * t, y + ny * d, z + nz * d) for t, d in ts])
    return rows


@part("chair_ladder", "chairs", tint=("seat", "wood"))
def chair_ladder(P, wood="oak", seat="rush"):
    """Ladder-back dining chair with a woven seat."""
    w, d = .21, .19
    P.solid(-.23, .23, 0, .9, -.22, .22)
    P.seat(0, .45, .02)
    for s in (-1, 1):
        P.tube(wood, [(s * w, 0, -d + .01), (s * w, .45, -d), (s * w, 1.0, -d - .07)], [.017, .018, .013], 6)
        P.ball(wood, s * w, 1.01, -d - .071, .019, 6)
        P.tube(wood, [(s * (w + .02), 0, d), (s * (w + .02), .455, d)], [.014, .019], 6)
        for y in (.17, .29):
            P.tube(wood, [(s * w, y, -d), (s * (w + .02), y, d)], .010, 4, caps=False)
    for y in (.2, .32):
        P.tube(wood, [(-w - .02, y, d), (w + .02, y, d)], .011, 4, caps=False)
    P.tube(wood, [(-w, .24, -d), (w, .24, -d)], .010, 4, caps=False)
    # the seat: four triangles of rushes, each course a shade of its own
    k = 4 if P.near else 1
    y0, y1 = .425, .462
    f = [(-w - .025, d + .015), (w + .025, d + .015), (w + .012, -d - .005), (-w - .012, -d - .005)]
    m = (0, -.005)
    for i in range(4):
        a, b = f[i], f[(i + 1) % 4]
        for j in range(k):
            t0, t1 = j / k, (j + 1) / k
            q = lambda p, t: (p[0] + (m[0] - p[0]) * t, y1 - .012 * t, p[1] + (m[1] - p[1]) * t)
            P.poly(shade(seat, 1 - .1 * (j % 2) - .05 * (i % 2)), [q(a, t0), q(b, t0), q(b, t1), q(a, t1)])
        P.poly(shade(seat, .85), [(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])])
    P.poly(shade(seat, .7), [(*q,) for q in [(f[i][0], y0, f[i][1]) for i in (0, 3, 2, 1)]])
    for i in range(4):                                       # slats, bowed back
        y = .56 + .108 * i
        z = -d - .07 * (y - .45) / .55
        h = .05 + .006 * i
        n = 4 if P.near else 1
        lo = [(-w + 2 * w * t / n, y, z - .028 * math.sin(math.pi * t / n)) for t in range(n + 1)]
        hi = [(x, y + h * (1 + .22 * math.sin(math.pi * t / n)), zz - .006) for t, (x, _, zz) in enumerate(lo)]
        P.sheet(wood, [lo, hi], thick=.009)


@part("chair_windsor", "chairs", tint=("wood",))
def chair_windsor(P, wood="oak_dark"):
    """Bow-back Windsor chair: saddle seat, splayed turned legs, spindles in a bent bow."""
    P.solid(-.24, .24, 0, .9, -.24, .24)
    P.seat(0, .44, .02)
    o = [(-.13, -.19), (-.205, -.06), (-.225, .09), (-.19, .19), (-.08, .205), (0, .185), (.08, .205), (.19, .19), (.225, .09), (.205, -.06), (.13, -.19)]
    if not P.near:
        o = [o[i] for i in (0, 2, 3, 7, 8, 10)]
    P.ext(wood, o, .415, .445, "y", caps="0")
    m = (0, .432, -.02)
    for i in range(len(o)):
        a, b = o[i], o[(i + 1) % len(o)]
        P.poly(shade(wood, 1.04), [(b[0], .445, b[1]), m, (a[0], .445, a[1])])
    turn = [.012, .014, .021, .015, .02, .013, .017] if P.near else [.013, .017]
    n = len(turn)
    feet = {}
    for sx in (-1, 1):
        for sz, z0, z1 in ((1, .215, .12), (-1, -.24, -.11)):
            a, b = (sx * .23, 0, z0), (sx * .15, .418, z1)
            P.tube(wood, [tuple(p + (q - p) * k / (n - 1) for p, q in zip(a, b)) for k in range(n)], turn, 6)
            feet[sx, sz] = tuple(p + (q - p) * .42 for p, q in zip(a, b))
    for sx in (-1, 1):
        P.tube(wood, [feet[sx, -1], tuple((p + q) / 2 for p, q in zip(feet[sx, -1], feet[sx, 1])), feet[sx, 1]], [.008, .014, .008], 5, caps=False)
    a, b = [tuple((p + q) / 2 for p, q in zip(feet[s, -1], feet[s, 1])) for s in (-1, 1)]
    P.tube(wood, [a, tuple((p + q) / 2 for p, q in zip(a, b)), b], [.008, .014, .008], 5, caps=False)
    k = 10 if P.near else 5
    bow = []
    for x, y in arc(0, .70, .185, 0, 180, k, ry=.245):
        bow.append((x, y, -.155 - .13 * (y - .44) / .5))
    bow = [(.165, .44, -.145)] + bow + [(-.165, .44, -.145)]
    P.tube(wood, bow, .011, 5)
    for i in range(7):
        t = (i - 3) / 3
        x1 = .152 * t
        y1 = .70 + .245 * math.sqrt(max(0, 1 - (x1 / .185) ** 2))
        P.tube(wood, [(.115 * t, .44, -.165), (x1, y1, -.155 - .13 * (y1 - .44) / .5)], .006, 4 if P.near else 3, caps=False)


@part("chair_bentwood", "chairs", tint=("seat", "wood"))
def chair_bentwood(P, wood="walnut", seat="walnut"):
    """Bentwood cafe chair: round seat, two bent hoops for a back, a ring between the legs."""
    P.solid(-.21, .21, 0, .88, -.23, .21)
    P.seat(0, .455, 0)
    P.lathe([wood, wood, shade(seat, 1.05), shade(seat, 1.1)], [(.19, .425), (.205, .44), (.195, .455), (.165, .452), (0, .445)], n=16)
    P.lathe(shade(wood, .8), [(0, .43), (.19, .425)], n=8)
    P.tube(wood, [(.165 * math.cos(math.radians(a)), .20, .165 * math.sin(math.radians(a))) for a in range(0, 360, 30 if P.near else 72)], .009, 5, closed=True)
    for s in (-1, 1):
        P.tube(wood, [(s * .165, 0, .165), (s * .15, .2, .135), (s * .13, .43, .11)], [.011, .013, .015], 6)
    out = [(-.18, 0, -.215), (-.165, .22, -.165), (-.16, .45, -.15)] + [(x, y, -.15 - .10 * (y - .45) / .45) for x, y in reversed(arc(0, .70, .185, 0, 180, 8, ry=.2))] + [(.16, .45, -.15), (.165, .22, -.165), (.18, 0, -.215)]
    P.tube(wood, out, .0135, 6)
    inn = [(-.085, .45, -.14)] + [(x, y, -.142 - .10 * (y - .45) / .45) for x, y in reversed(arc(0, .69, .1, 0, 180, 6, ry=.13))] + [(.085, .45, -.14)]
    P.tube(wood, inn, .010, 5)


@part("chair_dining", "chairs", tint=("fabric", "wood"))
def chair_dining(P, wood="walnut", fabric="beige"):
    """Upholstered dining chair with tapered legs."""
    P.solid(-.23, .23, 0, .85, -.26, .23)
    P.seat(0, .47, 0)
    for s in (-1, 1):
        P.leg(wood, (s * .195, 0, .195), (s * .2, .40, .195), .013, .02)
        P.tube(wood, [(s * .19, 0, -.25), (s * .205, .42, -.2), (s * .205, .88, -.275)], [.018, .026, .019], 4)
        P.box(wood, s * .2 - .012, s * .2 + .012, .33, .39, -.19, .19)
    P.box(wood, -.19, .19, .33, .39, .185, .207)
    P.box(wood, -.19, .19, .33, .39, -.21, -.188)
    P.cushion(fabric, -.225, .225, .39, .455, -.19, .225, .025, .018)
    with P.at(0, .50, -.213, rx=-9.3):
        P.bev(fabric, -.19, .19, .0, .33, -.028, .03, .018)
    P.tube(wood, [(-.22, .90, -.262), (0, .91, -.285), (.22, .90, -.262)], (.055, .026))


@part("chair_stack", "chairs", tint=("shell",))
def chair_stack(P, shell="slate_blue", frame="chrome"):
    """Stacking classroom chair: a moulded plastic shell on a bent steel frame."""
    P.solid(-.23, .23, 0, .8, -.25, .24)
    P.seat(0, .45, 0)
    pr = [(.225, .425), (.205, .447), (.12, .452), (-.06, .438), (-.15, .455), (-.195, .52), (-.215, .62), (-.24, .76), (-.255, .80)]
    hw = [.17, .205, .215, .21, .20, .195, .205, .20, .165]
    if not P.near:
        pr, hw = [pr[i] for i in (1, 3, 5, 8)], [hw[i] for i in (1, 3, 5, 8)]
    P.sheet(shell, _shell(pr, hw, .022, 3 if P.near else 1, wing=.018), thick=.006, edge=shade(shell, .8))
    if P.near:
        P.poly(shade(shell, .45), [(-.05, .73, -.2285), (.05, .73, -.2285), (.05, .752, -.2325), (-.05, .752, -.2325)])
    for s in (-1, 1):
        P.tube(frame, [(s * .225, .012, .205), (s * .185, .40, .165), (s * .185, .425, .13), (s * .185, .425, -.12), (s * .19, .40, -.15), (s * .225, .012, -.235)], .0105, 6)
        for z in (.205, -.235):
            P.cyl("rubber", s * .225, 0, z, .015, .03, 6)
    for z in (.12, -.11):
        P.tube(frame, [(-.185, .418, z), (.185, .418, z)], .009, 4, caps=False)


@part("chair_folding", "chairs", tint=("paint",))
def chair_folding(P, paint="smoke"):
    """Steel folding chair, unfolded."""
    P.solid(-.23, .23, 0, .8, -.24, .24)
    P.seat(0, .44, 0)
    for s in (-1, 1):
        x = s * .205
        P.tube(paint, [(x, 0, .235), (x, .44, .02), (x, .74, -.127), (x, .79, -.14), (x - s * .03, .81, -.143)], .0115, 5)
        P.tube(paint, [(x - s * .03, 0, -.23), (x - s * .03, .42, .13)], .0105, 5)
        P.box("rubber", x - .015, x + .015, 0, .025, .222, .25)
        P.box("rubber", x - s * .03 - .014, x - s * .03 + .014, 0, .025, -.245, -.218)
    P.tube(paint, [(-.175, .81, -.143), (.175, .81, -.143)], .0115, 5, caps=False)
    P.tube(paint, [(-.17, .10, -.155), (.17, .10, -.155)], .008, 4, caps=False)
    P.tube(paint, [(-.2, .12, .176), (.2, .12, .176)], .008, 4, caps=False)
    P.sheet(paint, _shell([(.2, .418), (.185, .438), (.05, .442), (-.12, .43), (-.17, .428)] if P.near else [(.19, .435), (-.17, .43)], .185, .008, 3 if P.near else 1), thick=.014)
    rows = [[(-.195 + .39 * k / 4, y, -.02 - .14 * (y - .5) / .31 - .025 * math.sin(math.pi * k / 4)) for k in range(5)] for y in (.60, .635, .74, .775)]
    P.sheet(paint, rows if P.near else [[r[0], r[2], r[4]] for r in (rows[0], rows[3])], thick=.012)


@part("chair_task", "chairs", tint=("fabric",))
def chair_task(P, fabric="cloth", frame="charcoal"):
    """Office chair: five castors, gas lift, padded seat, mesh back, arms."""
    P.solid(-.3, .3, 0, .95, -.3, .3)
    P.seat(0, .48, 0)
    for i in range(5):
        a = math.radians(90 + 72 * i)
        x, z = math.cos(a) * .30, math.sin(a) * .30
        P.leg(frame, (0, .10, 0), (x, .075, z), .024, .015)
        if not P.near:
            P.box("rubber", x - .02, x + .02, 0, .056, z - .028, z + .028, skip="kt")
        with P.at(x, 0, z, ry=35 * i):
            for s in (-1, 1) if P.near else ():
                P.cyl("rubber", s * .017 - .009, .028, 0, .028, .018, 8, axis="x", caps="01")
            P.box(frame, -.007, .007, .03, .068, -.012, .012)
    P.lathe(frame, [(.035, .06), (.035, .12), (.024, .13), (.024, .24)], n=8)
    P.cyl("chrome", 0, .24, 0, .014, .14, 8, caps="")
    P.box(frame, -.11, .11, .375, .415, -.13, .12)
    P.tube(frame, [(.1, .39, .03), (.27, .385, .04)], .006, 4)
    P.box(shade(frame, .8), -.225, .225, .415, .43, -.2, .215)
    P.cushion(fabric, -.24, .24, .43, .485, -.21, .235, .03, .012)
    P.tube(frame, [(0, .39, -.12), (0, .40, -.26), (0, .5, -.30), (0, .8, -.275)], (.07, .025), caps=True)
    ys = (.555, .60, .75, .92, 1.0, 1.02) if P.near else (.56, 1.02)
    hw = (.17, .215, .23, .215, .185, .14) if P.near else (.2, .19)
    rows = []
    for y, w in zip(ys, hw):
        z = -.225 - .03 * math.sin((y - .55) / .47 * math.pi) * -1 - .05 * max(0, y - .75) / .27
        rows.append([(-w, y, z + .035), (-w * .5, y, z), (w * .5, y, z), (w, y, z + .035)])
    P.sheet(shade(fabric, .86), rows, thick=.016, edge=frame)
    if P.near:                                          # the lumbar bar and the weave of the mesh
        P.tube(frame, [(-.2, .66, -.225), (-.1, .66, -.24), (.1, .66, -.24), (.2, .66, -.225)], (.035, .012))
    for s in (-1, 1):
        P.tube(frame, [(s * .19, .41, -.02), (s * .275, .43, -.02), (s * .285, .66, -.02)], (.05, .018) if P.near else .014, caps=False)
        P.bev(frame, s * .285 - .04, s * .285 + .04, .655, .685, -.14, .11, .012, "tv")


@part("chair_executive", "chairs", tint=("leather",))
def chair_executive(P, leather="hide", metal="aluminium"):
    """High-backed conference chair, ribbed leather between cast side frames."""
    P.solid(-.3, .3, 0, 1.0, -.3, .3)
    P.seat(0, .47, 0)
    for i in range(5):
        a = math.radians(90 + 72 * i)
        x, z = math.cos(a) * .30, math.sin(a) * .30
        P.leg(metal, (0, .115, 0), (x, .07, z), .022, .012)
        P.cyl("rubber", x - .017, .028, z, .028, .034, 8, axis="x", caps="01") if P.near else P.box("rubber", x - .02, x + .02, 0, .056, z - .028, z + .028, skip="kt")
    P.cyl("charcoal", 0, .08, 0, .026, .16, 8, caps="")
    P.cyl("chrome", 0, .24, 0, .014, .15, 8, caps="")
    P.box("charcoal", -.09, .09, .385, .42, -.12, .1)
    pr = [(.245, .425), (.225, .455), (.1, .468), (-.1, .452), (-.185, .475), (-.23, .56), (-.245, .70), (-.27, .88), (-.30, 1.03), (-.315, 1.07)]
    if not P.near:
        pr = [pr[i] for i in (0, 1, 3, 5, 9)]
    # ribs across: every joint of the leather sinks a little
    prof = []
    for a, b in zip(pr, pr[1:]):
        L = math.dist(a, b)
        k = max(1, round(L / .055)) if P.near else 1
        for j in range(k):
            prof.append((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k))
    prof.append(pr[-1])
    P.sheet(leather, _shell(prof, .215, .01, 1), thick=.035, edge=shade(leather, .8))
    if P.near:
        for i in range(2, len(prof) - 1, 2):
            (z, y), (za, ya), (zb, yb) = prof[i], prof[i - 1], prof[i + 1]
            L = math.hypot(zb - za, yb - ya)
            nz, ny = (yb - ya) / L, -(zb - za) / L
            tz, ty = (zb - za) / L * .004, (yb - ya) / L * .004
            P.poly(shade(leather, .6), [(-.205, y - ty + ny * .012, z - tz + nz * .012), (.205, y - ty + ny * .012, z - tz + nz * .012), (.205, y + ty + ny * .012, z + tz + nz * .012), (-.205, y + ty + ny * .012, z + tz + nz * .012)])
    for s in (-1, 1):
        P.tube(metal, [(s * .23, .46, .2), (s * .235, .47, -.12), (s * .235, .52, -.215), (s * .235, .72, -.262), (s * .23, 1.03, -.318)], (.022, .03), caps=True)
        P.tube(metal, [(s * .235, .46, .10), (s * .285, .50, .13), (s * .29, .65, .12), (s * .29, .665, -.1), (s * .24, .665, -.245)], (.03, .014), caps=True)
        P.bev(leather, s * .29 - .025, s * .29 + .025, .668, .688, -.1, .11, .008, "tv")


@part("chair_library", "chairs", tint=("leather", "wood"))
def chair_library(P, wood="oak_dark", leather="burgundy"):
    """Heavy reading-room armchair: slatted back, broad arms, leather seat pad."""
    P.solid(-.29, .29, 0, .88, -.28, .27)
    P.seat(0, .46, 0)
    for s in (-1, 1):
        x = s * .255
        P.leg(wood, (x, 0, .225), (x, .65, .225), .019)
        P.tube(wood, [(x, 0, -.27), (x, .44, -.215), (x, .88, -.285)], (.036, .042))
        P.box(wood, x - .012, x + .012, .355, .42, -.2, .21)
        P.box(wood, x - .010, x + .010, .15, .18, -.23, .21)
        P.bev(wood, s * .26 - .035, s * .26 + .035, .65, .678, -.235, .255, .01, "tv")
    P.box(wood, -.24, .24, .355, .42, .21, .234)
    P.box(wood, -.245, .245, .15, .18, -.02, .0)
    P.box(wood, -.24, .24, .36, .42, -.225, -.2)
    P.cushion(leather, -.25, .25, .42, .455, -.2, .24, .015, .015)
    if P.near:
        for i in range(8):
            P.cyl("brass", -.21 + .06 * i, .432, .24, .006, .004, 5, axis="z")
    P.tube(wood, [(-.24, .835, -.277), (0, .845, -.30), (.24, .835, -.277)], (.08, .024))
    P.tube(wood, [(-.24, .52, -.228), (.24, .52, -.228)], (.04, .022), caps=False)
    n = 5
    for i in range(n):
        x = -.16 + .32 * i / (n - 1)
        P.tube(wood, [(x, .53, -.23), (x * 1.02, .82, -.289 + abs(x) * .06)], (.034, .012), caps=False)


@part("chair_sled", "chairs", tint=("fabric",))
def chair_sled(P, fabric="teal", metal="chrome"):
    """Waiting-room armchair: padded seat and back in two loops of steel tube."""
    P.solid(-.29, .29, 0, .82, -.28, .28)
    P.seat(0, .45, 0)
    for s in (-1, 1):
        x = s * .27
        loop = [(.24, .014), (.25, .05), (.225, .60), (.19, .64), (-.2, .64), (-.245, .60), (-.275, .05), (-.26, .014)]
        P.tube(metal, [(x, y, z) for z, y in loop], .0125, 6, closed=True)
        P.bev("black", x - .024, x + .024, .648, .672, -.16, .18, .008, "tv")
    for z in (.15, -.14):
        P.tube(metal, [(-.27, .375, z), (.27, .375, z)], .010, 5, caps=False)
    P.tube(metal, [(-.27, .60, -.243), (.27, .60, -.243)], .010, 5, caps=False)
    P.cushion(fabric, -.25, .25, .385, .45, -.21, .25, .025, .015)
    with P.at(0, .50, -.19, rx=-12):
        P.bev(fabric, -.25, .25, 0, .34, -.035, .035, .024)


@part("armchair_club", "sofas", tint=("fabric",))
def armchair_club(P, fabric="leather", wood="walnut"):
    """Deep club armchair with rolled arms and a loose seat cushion."""
    from .soft import settee
    settee(P, fabric, wood, seats=1)


@part("armchair_wing", "sofas", tint=("fabric", "wood"))
def armchair_wing(P, fabric="forest", wood="mahogany"):
    """Wing chair by the fire: high back with wings, scrolled arms, turned front legs."""
    P.solid(-.37, .37, 0, 1.1, -.36, .38)
    P.seat(0, .48, .05)
    for s in (-1, 1):
        P.lathe(wood, [(.012, 0), (.022, .03), (.016, .06), (.026, .12), (.026, .17)], s * .27, 0, .3, n=6)
        P.leg(wood, (s * .26, 0, -.33), (s * .25, .17, -.28), .015, .022)
    P.bev(fabric, -.31, .31, .165, .35, -.3, .335, .02, "v")
    P.cushion(fabric, -.245, .245, .35, .455, -.2, .36, .035, .025)
    with P.at(0, .40, -.2, rx=-9):
        P.bev(fabric, -.265, .265, 0, .74, -.1, .03, .035, "tvb")
        if P.near:
            for y in (.28, .5):
                for x in (-.12, 0, .12):
                    P.cyl(shade(fabric, .6), x, y, .03, .012, .006, 6, axis="z")
    for s in (-1, 1):
        with P.at(mirror=s < 0):
            P.bev(fabric, .24, .33, .345, .60, -.24, .3, .02, "v", skip="t")
            P.lathe(fabric, [(.05, 0), (.064, .012), (.064, .56), (.05, .57)], .292, .605, -.24, axis="z", n=8, caps="01")
            o = [(-.33, .60), (.1, .62), (.075, .8), (-.02, .96), (-.14, 1.09), (-.33, 1.12)] if P.near else [(-.33, .6), (.1, .62), (.05, .85), (-.14, 1.09), (-.33, 1.12)]
            P.ext(fabric, o, .262, .315, "x")


@part("chair_lounge", "sofas", tint=("fabric", "wood"))
def chair_lounge(P, fabric="mustard", wood="oak"):
    """Low modern lounge chair: loose cushions in a slim wooden frame."""
    P.solid(-.36, .36, 0, .78, -.38, .38)
    P.seat(0, .42, .03)
    for s in (-1, 1):
        x = s * .33
        P.leg(wood, (x, 0, .33), (x, .53, .27), .012, .018)
        P.leg(wood, (x, 0, -.37), (x, .56, -.25), .012, .018)
        P.tube(wood, [(x, .54, .33), (x, .565, .2), (x, .55, -.2), (x, .52, -.34)], [.02, .03, .026, .016], 5)
        P.box(wood, x - .014, x + .014, .255, .30, -.3, .29)
    P.box(wood, -.32, .32, .26, .30, .25, .275)
    P.box(wood, -.32, .32, .22, .26, -.3, -.275)
    with P.at(0, .30, 0, rx=4):
        P.cushion(fabric, -.3, .3, 0, .13, -.27, .33, .04, .02)
    with P.at(0, .37, -.24, rx=-20):
        P.bev(fabric, -.3, .3, 0, .46, -.06, .07, .04)
        for i in range(4):
            P.box(wood, -.3, .3, .06 + .11 * i, .09 + .11 * i, -.095, -.075)


# ---- stools and benches ----------------------------------------------------------------------

@part("stool_bar", "stools", tint=("leather", "metal"), h=.75, back=True)
@part("stool_counter", "stools", tint=("leather", "metal"), h=.64, back=False)
def stool_bar(P, leather="burgundy", metal="chrome", h=.75, back=True):
    """Bar stool on a pedestal with a foot ring; with a low padded back or without."""
    P.solid(-.22, .22, 0, h, -.22, .22)
    P.seat(0, h, 0)
    P.lathe(metal, [(.21, 0), (.21, .012), (.17, .022), (.05, .04), (.028, .06), (.028, h - .10), (.07, h - .08)], n=14)
    P.tube(metal, [(.165 * math.cos(math.radians(a)), .27, .165 * math.sin(math.radians(a))) for a in range(0, 360, 30 if P.near else 60)], .010, 5, closed=True)
    for a in (0, 120, 240):
        P.tube(metal, [(.026 * math.cos(math.radians(a)), .27, .026 * math.sin(math.radians(a))), (.16 * math.cos(math.radians(a)), .27, .16 * math.sin(math.radians(a)))], .007, 4, caps=False)
    P.lathe([metal, leather, leather, leather, leather], [(.175, h - .085), (.185, h - .065), (.195, h - .045), (.185, h - .012), (.13, h), (0, h + .004)], n=14)
    if back:
        n = 8 if P.near else 4
        rows = [[(-r * math.cos(math.radians(a)), y, -r * math.sin(math.radians(a))) for a in [20 + 140 * k / n for k in range(n + 1)]] for y, r in ((h + .06, .185), (h + .08, .172), (h + .22, .178), (h + .24, .19))]
        P.sheet(leather, rows if P.near else [rows[0], rows[3]], thick=.03)
        for s in (-1, 1):
            P.tube(metal, [(s * .1, h - .07, -.1), (s * .12, h - .04, -.19), (s * .12, h + .1, -.185)], .009, 5, caps=False)


@part("stool_wood", "stools", tint=("wood",), h=.74)
@part("stool_low", "stools", tint=("wood",), h=.46)
def stool_wood(P, wood="oak", h=.74):
    """Four-legged wooden stool."""
    P.solid(-.18, .18, 0, h, -.18, .18)
    P.seat(0, h, 0)
    P.lathe(wood, [(.13, h - .035), (.16, h - .028), (.165, h - .010), (.15, h), (0, h - .006)], n=12)
    r = lambda y: .19 - .085 * y / h
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.leg(wood, (sx * r(0), 0, sz * r(0)), (sx * r(h) , h - .03, sz * r(h)), .013, .016, 6)
    for k, (f, g) in enumerate(((.22, .3), (.55, .48)) if h > .6 else ((.35, .45),)):
        a, b = r(h * f), r(h * g)
        for s in (-1, 1):
            P.tube(wood, [(-a, h * f, s * a), (a, h * f, s * a)], .009, 5, caps=False)
            P.tube(wood, [(s * b, h * g, -b), (s * b, h * g, b)], .009, 5, caps=False)


@part("stool_lab", "stools", tint=("seat",))
def stool_lab(P, seat="black", metal="stainless"):
    """Laboratory stool: round padded seat, four tube legs, foot ring."""
    h = .62
    P.solid(-.2, .2, 0, h, -.2, .2)
    P.seat(0, h, 0)
    P.lathe([shade(seat, .7), seat, seat, seat], [(.15, h - .05), (.172, h - .045), (.178, h - .015), (.15, h), (0, h)], n=12)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        P.tube(metal, [(.12 * math.cos(a), h - .05, .12 * math.sin(a)), (.2 * math.cos(a), .012, .2 * math.sin(a))], .0115, 6)
        P.cyl("rubber", .2 * math.cos(a), 0, .2 * math.sin(a), .016, .025, 6)
    P.tube(metal, [(.172 * math.cos(math.radians(a)), .22, .172 * math.sin(math.radians(a))) for a in range(0, 360, 30 if P.near else 60)], .009, 5, closed=True)


@part("bench_wood", "stools", tint=("wood",), w=1.4)
def bench_wood(P, wood="oak", w=1.4):
    """Plain slatted bench for a corridor or a changing room."""
    P.solid(-w / 2, w / 2, 0, .45, -.2, .2)
    for x in (-w / 4, w / 4):
        P.seat(x, .45, 0)
    for i in range(4):
        P.bev(wood, -w / 2, w / 2, .418, .45, -.195 + .1 * i, -.105 + .1 * i, .006, "t")
    for s in (-1, 1):
        x = s * (w / 2 - .16)
        for z in (-.15, .15):
            P.leg(wood, (x + s * .03, 0, z * 1.1), (x, .418, z), .02, .025)
        P.box(wood, x - .02, x + .02, .37, .418, -.18, .18)
    P.box(wood, -w / 2 + .16, w / 2 - .16, .2, .235, -.012, .012)
    for s in (-1, 1):
        x = s * (w / 2 - .15)
        P.box(wood, x - .015, x + .015, .19, .245, -.15, .15)


@part("bench_pad", "stools", tint=("fabric", "metal"), w=1.5)
def bench_pad(P, fabric="hide", metal="stainless", w=1.5):
    """Upholstered lobby bench on flat steel legs."""
    P.solid(-w / 2, w / 2, 0, .45, -.25, .25)
    for x in (-w / 4, w / 4):
        P.seat(x, .45, 0)
    k = round(w / .5)
    for i in range(k):
        P.cushion(fabric, -w / 2 + w * i / k + .002, -w / 2 + w * (i + 1) / k - .002, .34, .435, -.25, .25, .022, .015)
    P.box(metal, -w / 2 + .05, w / 2 - .05, .31, .34, -.2, .2)
    for s in (-1, 1):
        x = s * (w / 2 - .14)
        for z in (-.22, .22):
            P.box(metal, x - .03, x + .03, 0, .31, z - .006, z + .006)
        P.box(metal, x - .03, x + .03, 0, .012, -.22, .22)


@part("ottoman", "sofas", tint=("fabric",))
def ottoman(P, fabric="plum", wood="walnut"):
    """Round tufted ottoman."""
    P.solid(-.36, .36, 0, .43, -.36, .36)
    P.seat(0, .43, 0)
    P.feet(wood, -.2, .2, -.2, .2, .08, .02, .014)
    P.lathe([shade(fabric, .9), fabric, fabric, fabric, fabric], [(.33, .075), (.35, .11), (.36, .36), (.33, .415), (.2, .435), (0, .42)], n=16)
    P.lathe(shade(fabric, .7), [(.356, .335), (.366, .345), (.357, .355)], n=16)


@part("piano_bench", "stools", tint=("leather",))
def piano_bench(P, leather="hide", wood="ebony"):
    """Piano bench with a buttoned pad."""
    P.solid(-.38, .38, 0, .5, -.17, .17)
    P.seat(0, .5, 0)
    P.feet(wood, -.33, .33, -.13, .13, .4, .024, .015)
    P.box(wood, -.365, .365, .38, .44, -.165, .165)
    P.cushion(leather, -.36, .36, .44, .485, -.16, .16, .02, .012)


# ---- seats in rows ---------------------------------------------------------------------------

@part("chair_tablet", "rows", tint=("shell", "wood"))
def chair_tablet(P, shell="slate_blue", wood="oak_light", frame="charcoal"):
    """Tablet-arm chair: a stacking shell with a writing board on the right and a basket below."""
    P.solid(-.27, .32, 0, .8, -.27, .3)
    P.seat(0, .45, 0)
    pr = [(.225, .425), (.205, .447), (.1, .452), (-.08, .438), (-.17, .46), (-.205, .54), (-.23, .72), (-.25, .82)]
    hw = [.17, .205, .215, .21, .20, .195, .20, .165]
    if not P.near:
        pr, hw = [pr[i] for i in (1, 3, 5, 7)], [hw[i] for i in (1, 3, 5, 7)]
    P.sheet(shell, _shell(pr, hw, .022, 3 if P.near else 1, wing=.018), thick=.007, edge=shade(shell, .8))
    for s in (-1, 1):
        P.tube(frame, [(s * .225, .01, .225), (s * .19, .41, .17), (s * .19, .425, .13), (s * .19, .425, -.12), (s * .2, .40, -.16), (s * .235, .01, -.25)], .0115, 6)
    P.tube(frame, [(.19, .425, -.1), (.29, .47, -.12), (.295, .66, -.08), (.27, .682, .0), (.24, .682, .16)], .0115, 6)
    o = [(.335, -.13), (.35, .1), (.33, .30), (.22, .37), (-.08, .36), (-.14, .30), (-.13, .19), (.02, .13), (.13, .02), (.17, -.13)]
    if not P.near:
        o = [o[i] for i in (0, 2, 3, 4, 6, 7, 9)]
    P.ext(wood, o, .692, .712, "y")
    for z in (-.12, 0, .12) if P.near else (0,):
        P.tube(frame, [(-.2, .17, z), (.2, .17, z)], .005, 4, caps=False)
    for x in (-.2, -.07, .07, .2) if P.near else (-.2, .2):
        P.tube(frame, [(x, .24, -.2), (x, .17, -.18), (x, .165, .15)], .005, 4, caps=False)


def _standard(P, metal, wood, arm=.62, foot=True):
    """The iron between two folding seats, at x = 0."""
    P.ext(metal, [(-.10, 0), (.12, 0), (.12, .02), (.045, .05), (.03, .42), (.10, .60), (.10, arm - .02), (-.20, arm - .02), (-.20, arm - .06), (-.06, .44), (-.04, .05), (-.10, .02)] if P.near else
          [(-.06, 0), (.06, 0), (.04, .4), (.10, arm - .02), (-.20, arm - .02), (-.05, .4)], -.014, .014, "x")
    P.bev(wood, -.028, .028, arm - .02, arm + .008, -.21, .14, .008, "tv")


@part("seat_theatre", "rows", mount="floor", tint=("fabric", "wood"), down=False, end=False)
@part("seat_theatre_down", "rows", mount="floor", tint=("fabric", "wood"), down=True, end=False)
@part("seat_theatre_end", "rows", mount="floor", tint=("fabric", "wood"), end=True)
def seat_theatre(P, fabric="burgundy", wood="oak_dark", metal="iron", down=False, end=False):
    """One folding theatre seat, 0.55 m from the next, with the iron on its left (end: only the iron that closes a row)."""
    if end:
        _standard(P, metal, wood)
        P.ext(wood, [(-.15, .1), (.07, .1), (.07, .35), (.10, .59), (-.19, .59), (-.10, .35)], .015, .03, "x")
        P.solid(-.03, .03, 0, .62, -.2, .14)
        return
    P.solid(-.275, .275, 0, .85, -.3, .12 if not down else .26)
    P.seat(0, .45, .02)
    with P.at(-.275):
        _standard(P, metal, wood)
    with P.at(0, .40, -.17, rx=-13):
        P.bev(wood, -.25, .25, -.04, .50, -.055, -.035, .008, "tv")
        P.cushion(fabric, -.235, .235, .0, .46, -.035, .025, .02, 0, "tvbf")
        if P.near:
            for x in (-.08, .08):
                P.box(shade(fabric, .72), x - .003, x + .003, .03, .43, .024, .0262, only="f")
    if down:
        P.box(wood, -.24, .24, .395, .41, -.18, .2)
        P.cushion(fabric, -.24, .24, .41, .455, -.17, .235, .02, .015)
    else:
        with P.at(0, .40, -.10, rx=-76):
            P.bev(wood, -.24, .24, -.018, .0, -.07, .335, .008, "bv")
            P.cushion(fabric, -.24, .24, .0, .045, -.06, .345, .02, .015)
    P.tube(metal, [(-.27, .39, -.09), (.27, .39, -.09)], .012, 5)


@part("seat_lecture", "rows", mount="floor", tint=("fabric", "wood"))
def seat_lecture(P, fabric="blue", wood="oak_light", metal="charcoal"):
    """One lecture-hall seat, 0.55 m from the next: plywood back, pad, writing tablet folded beside it."""
    P.solid(-.275, .275, 0, .85, -.3, .15)
    P.seat(0, .45, .02)
    with P.at(-.275):
        P.box(metal, -.016, .016, 0, .60, -.09, -.03)
        P.box(metal, -.02, .02, 0, .012, -.16, .12)
        P.box(metal, -.0175, .0175, .40, .60, -.14, .02)
        P.bev("black", -.025, .025, .60, .625, -.2, .1, .008, "tv")
        P.bev(wood, .03, .045, .36, .60, -.1, .14, .004, "")
    with P.at(0, .40, -.17, rx=-13):
        n = 4 if P.near else 2
        P.sheet(wood, [[(-.25 + .5 * k / n, y, -.05 - .02 * math.sin(math.pi * k / n)) for k in range(n + 1)] for y in ((-.05, .47, .49) if P.near else (-.05, .49))], thick=.014)
        P.cushion(fabric, -.22, .22, .05, .42, -.058, .012, .015, 0, "tvb")
    with P.at(0, .40, -.10, rx=-76):
        P.bev(wood, -.23, .23, -.016, .0, -.07, .335, .008, "bv")
        P.cushion(fabric, -.22, .22, .0, .035, -.055, .32, .015, .01)
    P.tube(metal, [(-.27, .39, -.09), (.27, .39, -.09)], .015, 5)


@part("seat_arena", "rows", mount="floor", tint=("shell",), down=False)
@part("seat_arena_down", "rows", mount="floor", tint=("shell",), down=True)
def seat_arena(P, shell="red/plain", metal="charcoal", down=False):
    """One arena seat, 0.50 m from the next: ribbed plastic back, tip-up seat, on a riser-fixed bracket."""
    P.solid(-.25, .25, 0, .82, -.22, .1)
    P.seat(0, .43, .02)
    n = 4 if P.near else 2
    ys = [(.42, -.135, .19), (.46, -.15, .215), (.62, -.165, .215), (.78, -.19, .21), (.82, -.205, .18)]
    ys = ys if P.near else [ys[0], ys[4]]
    P.sheet(shell, [[(w * (2 * k / n - 1), y, z + .03 * (2 * k / n - 1) ** 2) for k in range(n + 1)] for y, z, w in ys], thick=.014, edge=shade(shell, .82))
    if P.near:
        for x in (-.1, 0, .1):
            P.tube(shade(shell, .8), [(x, .49, -.146), (x, .62, -.158), (x, .75, -.178)], .006, 4)
    prof = [(.0, .0), (.05, -.012), (.2, -.012), (.34, .008), (.36, .03)]
    prof = prof if P.near else [prof[0], prof[4]]
    with P.at(0, .425 if down else .43, -.11 if down else -.10, rx=0 if down else -72):
        P.sheet(shell, [[(.205 * (2 * k / n - 1), .02 * abs(2 * k / n - 1) ** 2 + dy, z) for k in range(n + 1)] for z, dy in reversed(prof)], thick=.018, edge=shade(shell, .82))
    with P.at(-.25):
        P.ext(metal, [(-.20, .0), (.02, .0), (.0, .06), (-.03, .34), (.12, .55), (.12, .58), (-.16, .58), (-.155, .54), (-.11, .4), (-.14, .06), (-.2, .05)] if P.near else [(-.18, 0), (.0, 0), (-.03, .36), (.12, .58), (-.16, .58), (-.11, .4)], -.012, .012, "x")
        P.bev("black", -.024, .024, .575, .597, -.16, .13, .007, "tv")
    P.tube(metal, [(-.24, .405, -.105), (.24, .405, -.105)], .011, 5)


# ---- pews ------------------------------------------------------------------------------------

@part("pew", "rows", tint=("cushion", "wood"), w=2.4)
@part("pew_long", "rows", tint=("cushion", "wood"), w=3.6)
def pew(P, wood="oak_dark", cushion="burgundy", w=2.4):
    """Church pew: shaped ends with a sunk panel, book rack and kneeler behind, a cushion on the seat."""
    P.solid(-w / 2, w / 2, 0, .95, -.28, .28)
    k = max(2, round(w / .6))
    for i in range(k):
        P.seat(-w / 2 + w * (i + .5) / k, .47, .03)
    e = [(-.30, 0), (.27, 0), (.27, .09), (.235, .12), (.235, .40), (.21, .47), (.15, .54), (.10, .62), (.06, .74), (.02, .92), (-.05, .985), (-.14, 1.0), (-.21, .97), (-.25, .90), (-.255, .12), (-.30, .09)]
    if not P.near:
        e = [e[i] for i in (0, 1, 4, 7, 9, 11, 13)]
    for s in (-1, 1):
        a, b = sorted((s * w / 2, s * (w / 2 - .05)))
        P.ext(wood, e, a, b, "x")
        if P.near:                                     # the sunk panel on the outside, a pointed head
            x = s * (w / 2 + .0015)
            o = [(-.205, .16), (.185, .16), (.185, .40), (.10, .52), (.04, .66), (-.02, .84), (-.10, .90), (-.17, .87), (-.205, .82)]
            P.shape(shade(wood, .8), [(-s * z, y) for z, y in o], lambda u, y: (x, y, -s * u))
            o2 = [((z + .02) * .86 - .02, .52 + (y - .52) * .9) for z, y in o]
            P.shape(shade(wood, 1.06), [(-s * z, y) for z, y in o2], lambda u, y: (x + s * .0015, y, -s * u))
    a, b = -w / 2 + .05, w / 2 - .05
    P.bev(wood, a, b, .415, .445, -.19, .23, .008, "t", skip="lr")
    P.cushion(cushion, a + .01, b - .01, .445, .48, -.17, .215, .012, .008)
    P.box(wood, a, b, .08, .415, -.02, .0, only="fk")
    with P.at(0, .43, -.195, rx=-10):
        P.box(wood, a, b, 0, .49, -.03, 0, only="fk")
        P.bev(wood, a, b, .49, .53, -.055, .025, .010, "tb", skip="lr")
        for i in range(k):                             # panels on both faces of the back
            x0, x1 = a + (b - a) * i / k + .05, a + (b - a) * (i + 1) / k - .05
            if P.near:
                P.poly(shade(wood, .86), [(x1, .08, -.0315), (x0, .08, -.0315), (x0, .43, -.0315), (x1, .43, -.0315)])
                P.poly(shade(wood, .88), [(x0, .1, .0015), (x1, .1, .0015), (x1, .43, .0015), (x0, .43, .0015)])
        # the rack for books on the back
        P.box(wood, a, b, .20, .214, -.115, -.03, skip="f")
        P.box(wood, a, b, .214, .30, -.118, -.108, skip="b")
        R = rng("pew", w)
        if P.near:
            for i in range(k):
                x = a + (b - a) * (i + .5) / k
                for j in range(R.choice((1, 2, 3))):
                    c = R.choice(((112, 30, 36), (112, 30, 36), (34, 48, 78)))
                    P.box({"": c, "t": "paper"}, x + .035 * j, x + .035 * j + .03, .214, .39, -.105, -.05, skip="b")
    with P.at(0, .155, -.42, rx=0):                       # kneeler, let down
        P.box(wood, a + .04, b - .04, -.03, .0, -.08, .08)
        P.cushion(cushion, a + .05, b - .05, 0, .045, -.075, .075, .012, .006)
    for i in range(3):
        x = a + .12 + (b - a - .24) * i / 2
        P.box("iron", x - .015, x + .015, 0, .125, -.44, -.40)


@part("choir_stall", "rows", tint=("cushion", "wood"), w=1.8)
def choir_stall(P, wood="oak_dark", cushion="burgundy", w=1.8):
    """Choir stall: a bench with a panelled back and a sloped book desk in front with open tracery."""
    P.solid(-w / 2, w / 2, 0, 1.1, -.35, .02)
    P.solid(-w / 2, w / 2, 0, .85, .34, .56)
    k = round(w / .6)
    for i in range(k):
        P.seat(-w / 2 + w * (i + .5) / k, .47, -.05)
    P.box(wood, -w / 2, w / 2, .42, .45, -.28, .1)
    P.cushion(cushion, -w / 2 + .06, w / 2 - .06, .45, .48, -.26, .09, .01, .008)
    P.box(wood, -w / 2, w / 2, 0, 1.12, -.32, -.28)
    P.bev(wood, -w / 2 - .02, w / 2 + .02, 1.12, 1.16, -.35, -.25, .012, "tb")
    for i in range(k):
        x0, x1 = -w / 2 + w * i / k, -w / 2 + w * (i + 1) / k
        with P.at(0, 0, -.279):
            P.panel(shade(wood, 1.05), x0 + .02, x1 - .02, .5, 1.1, .012, .05)
    for i in range(k + 1):
        x = -w / 2 + w * i / k
        P.bev(wood, x - .025, x + .025, .0, .66, -.28, .1, .008, "tv")
    f = .44
    P.box(wood, -w / 2, w / 2, 0, .12, f - .02, f + .06)
    P.box(wood, -w / 2, w / 2, .70, .78, f - .02, f + .06)
    P.ext(wood, [(f - .15, .765), (f + .09, .86), (f + .09, .885), (f - .16, .787), (f - .165, .81), (f - .185, .803), (f - .175, .755)], -w / 2 - .02, w / 2 + .02, "x")
    P.ext(wood, [(f - .02, .76), (f + .06, .76), (f + .06, .85), (f - .02, .82)], -w / 2, w / 2, "x")
    m = 3 * k
    for i in range(m + 1):
        x = -w / 2 + .02 + (w - .04) * i / m
        P.box(wood, x - .018, x + .018, .12, .70, f, f + .04, skip="tb")
        if i < m and P.near:
            x1 = -w / 2 + .02 + (w - .04) * (i + 1) / m
            c, r = (x + x1) / 2, (x1 - x) / 2 - .018
            for s in (-1, 1):                           # pointed heads between the posts
                a = [(c + s * r, .70), (c + s * r, .56), (c + s * r * .75, .62), (c, .70)]
                P.shape(wood, a, lambda u, y: (u, y, f + .034))
                P.shape(wood, [(-u, y) for u, y in a], lambda u, y: (-u, y, f + .006))
                for p, q in ((a[1], a[2]), (a[2], a[3])):
                    e = [(*p, f + .034), (*q, f + .034), (*q, f + .006), (*p, f + .006)]
                    P.poly(shade(wood, .8), e if s > 0 else e[::-1])


parts = family(__name__)
