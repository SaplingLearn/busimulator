"""Bathrooms and washrooms."""
import math

from ._draw import MATERIALS, family, part, shade

P_ = "porcelain"


def _oval(rx, zf, zb, n=12, z0=0.0):
    """An egg: rx half its width, zf forward and zb back of z0. (x, z) points."""
    return [(rx * math.cos(2 * math.pi * k / n), z0 + (zf if math.sin(2 * math.pi * k / n) >= 0 else zb) * math.sin(2 * math.pi * k / n)) for k in range(n)]


def _flat(P, c, pts, y):
    """A level face over (x, z) points that run as _oval gives them."""
    pts = [(x, y, z) for x, z in reversed(pts)]
    while len(pts) > 8:
        P.poly(c, pts[:8])
        pts = [pts[0]] + pts[7:]
    P.poly(c, pts)


def _square(x, z, a, front, back, n):
    """n points of a rectangle's edge, in step with the points of an oval inside it (n a multiple of 8)."""
    out = []
    for k in range(n):
        c, s = math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)
        m = max(abs(c), abs(s))
        out.append((x + a * c / m, z + (front if s > 0 else back) * s / m))
    return out


def hull(P, c, rings, caps="", inside=False):
    """A skin over rings of (x, z) points at rising heights: [(y, points), ...], each going the same way."""
    n = len(rings[0][1])
    for (y0, a), (y1, b) in zip(rings, rings[1:]):
        for k in range(n):
            j = (k + 1) % n
            q = [(a[k][0], y0, a[k][1]), (a[j][0], y0, a[j][1]), (b[j][0], y1, b[j][1]), (b[k][0], y1, b[k][1])]
            P.poly(c, q if inside else q[::-1])
    for w, (y, r), up in (("0", rings[0], False), ("1", rings[-1], True)):
        if w in caps:
            pts = [(x, y, z) for x, z in r]
            pts = pts[::-1] if up else pts
            while len(pts) > 8:
                P.poly(c, pts[:8])
                pts = [pts[0]] + pts[7:]
            P.poly(c, pts)


def bowl(P, y=.40, seat="white", lid=True, n=14):
    """A WC bowl whose back is at z = 0, with its seat; lid up against whatever is behind."""
    n = n if P.near else 8
    E = lambda rx, f, b, z=.33: _oval(rx, f, b, n, z)
    hull(P, P_, [(0, E(.11, .15, .24)), (.05, E(.095, .13, .22)), (.18, E(.10, .15, .22)), (.30, E(.165, .30, .24)), (y - .02, E(.18, .36, .26)), (y, E(.18, .36, .26))])
    o, i = E(.18, .36, .26), E(.125, .27, .14)
    for k in range(n):
        j = (k + 1) % n
        P.poly(P_, [(o[j][0], y, o[j][1]), (o[k][0], y, o[k][1]), (i[k][0], y, i[k][1]), (i[j][0], y, i[j][1])])
        P.poly(shade(P_, .85), [(i[j][0], y, i[j][1]), (i[k][0], y, i[k][1]), (i[k][0] * .45, y - .13, (i[k][1] - .3) * .4 + .28), (i[j][0] * .45, y - .13, (i[j][1] - .3) * .4 + .28)])
    _flat(P, "water", [(x * .5, (z - .3) * .45 + .28) for x, z in i], y - .125)
    a, b = E(.185, .37, .20), E(.12, .255, .13)                # the seat
    for k in range(n):
        j = (k + 1) % n
        P.poly(seat, [(a[j][0], y + .022, a[j][1]), (a[k][0], y + .022, a[k][1]), (b[k][0], y + .022, b[k][1]), (b[j][0], y + .022, b[j][1])])
        P.poly(seat, [(a[k][0], y + .022, a[k][1]), (a[j][0], y + .022, a[j][1]), (a[j][0], y + .004, a[j][1]), (a[k][0], y + .004, a[k][1])])
        if P.near:
            P.poly(shade(seat, .9), [(b[j][0], y + .022, b[j][1]), (b[k][0], y + .022, b[k][1]), (b[k][0], y + .002, b[k][1]), (b[j][0], y + .002, b[j][1])])


@part("wc", "bath", mount="wall")
def wc(P):
    """WC with its tank, seat down and lid up."""
    P.solid(-.2, .2, 0, .8, 0, .72)
    with P.at(0, 0, .03):
        bowl(P)
    P.box(P_, -.10, .10, .20, .40, .02, .16)
    P.bev(P_, -.21, .21, .40, .74, .012, .185, .02, "vb")
    P.bev(P_, -.222, .222, .74, .775, .006, .20, .012, "tv")
    P.box("chrome", -.16, -.10, .675, .69, .185, .205)
    with P.at(0, .43, .20, rx=-6):                          # the lid, up
        P.ext("white", [(x, z) for x, z in _oval(.18, .40, .02, 14 if P.near else 8, .0)], .0, .014, "z")


@part("wc_wall", "bath", mount="wall")
def wc_wall(P):
    """Wall-hung washroom WC with an open seat and a chrome flush valve."""
    P.solid(-.2, .2, 0, .7, 0, .62)
    n = 14 if P.near else 8
    y = .42
    E = lambda rx, f, b, z=.26: _oval(rx, f, b, n, z)
    hull(P, P_, [(.10, E(.07, .06, .22)), (.18, E(.12, .16, .25)), (.32, E(.175, .32, .26)), (y, E(.18, .34, .26))], "0")
    o, i = E(.18, .34, .26), E(.125, .26, .12)
    for k in range(n):
        j = (k + 1) % n
        P.poly(P_, [(o[j][0], y, o[j][1]), (o[k][0], y, o[k][1]), (i[k][0], y, i[k][1]), (i[j][0], y, i[j][1])])
        P.poly(shade(P_, .85), [(i[j][0], y, i[j][1]), (i[k][0], y, i[k][1]), (i[k][0] * .5, y - .13, (i[k][1] - .24) * .5 + .24), (i[j][0] * .5, y - .13, (i[j][1] - .24) * .5 + .24)])
        if math.sin(2 * math.pi * (k + .5) / n) < .93:       # the seat, open in front
            a, b = E(.183, .345, .14), E(.12, .25, .10)
            P.poly("black", [(a[j][0], y + .022, a[j][1]), (a[k][0], y + .022, a[k][1]), (b[k][0], y + .022, b[k][1]), (b[j][0], y + .022, b[j][1])])
            P.poly("black", [(a[k][0], y + .022, a[k][1]), (a[j][0], y + .022, a[j][1]), (a[j][0], y + .003, a[j][1]), (a[k][0], y + .003, a[k][1])])
    _flat(P, "water", [(x * .55, (z - .24) * .55 + .24) for x, z in i], y - .125)
    P.tube("chrome", [(0, .42, .05), (0, .72, .05)], .016, 8)
    P.lathe("chrome", [(.03, .70), (.034, .72), (.034, .80), (.022, .83), (0, .835)], 0, 0, .05, n=10, caps="0")
    P.tube("chrome", [(.0, .76, .05), (0, .76, .01)], .014, 6)
    P.lathe("chrome", [(.035, 0), (.035, .008)], 0, .76, 0, "z", 10, caps="1")
    P.tube("chrome", [(.03, .76, .05), (.07, .765, .075), (.12, .77, .09)], .006, 5)


@part("wc_stall", "bath", mount="wall", tint=("paint",), door=True)
@part("wc_stall_end", "bath", mount="wall", tint=("paint",), door=True, end=True)
def wc_stall(P, paint="slate_blue/plain", w=.92, d=1.5, door=True, end=False):
    """One washroom stall: the partition on its left, pilasters, a door ajar, a paper holder. wc_stall_end
    closes a row on the right as well. Put a WC in the middle of each."""
    P.solid(-w / 2 - .015, -w / 2 + .015, .3, 1.8, 0, d)
    P.box(paint, -w / 2 - .0125, -w / 2 + .0125, .30, 1.80, .02, d)
    if end:
        P.solid(w / 2 - .015, w / 2 + .015, .3, 1.8, 0, d)
        P.box(paint, w / 2 - .0125, w / 2 + .0125, .30, 1.80, .02, d)
    for x0, x1 in ((-w / 2 - .0125, -w / 2 + .11), (w / 2 - .11, w / 2 + (.0125 if end else -.0125))):
        P.box(paint, x0, x1, .10, 2.08, d + .0005, d + .030)
        P.box("stainless", x0 - .002, x1 + .002, 0, .10, d - .002, d + .034)
        P.solid(x0, x1, .0, 2, d, d + .03)
    P.box("aluminium", -w / 2 - .0125, w / 2 + (.0125 if end else -.0125), 2.08, 2.12, d - .004, d + .034)
    with P.at(-w / 2 + .115, 0, d + .015, ry=28):
        P.box(paint, 0, w - .24, .30, 1.80, -.012, .012)
        P.box("chrome", w - .30, w - .27, 1.0, 1.06, .012, .03)
        P.box("chrome", w - .30, w - .27, 1.0, 1.06, -.03, -.012)
    P.lathe("chrome", [(.06, 0), (.06, .10)], -w / 2 + .013, .62, .62, "x", 10, caps="1")


@part("urinal", "bath", mount="wall")
def urinal(P):
    """Wall urinal with a flush valve."""
    P.solid(-.18, .18, 0, 1.0, 0, .36)
    n = 10 if P.near else 8
    half = lambda rx, f: [(rx * math.cos(math.pi * k / n), f * math.sin(math.pi * k / n)) for k in range(n + 1)]
    out = [(.48, half(.10, .16)), (.56, half(.165, .33)), (.64, half(.18, .36)), (.70, half(.18, .30)), (.95, half(.17, .13)), (1.10, half(.15, .10))]
    for (y0, a), (y1, b) in zip(out[:3], out[1:3]):
        for k in range(n):
            P.poly(P_, [(a[k + 1][0], y0, a[k + 1][1]), (a[k][0], y0, a[k][1]), (b[k][0], y1, b[k][1]), (b[k + 1][0], y1, b[k + 1][1])])
    P.poly(P_, [(x, .48, z) for x, z in half(.10, .16)][:8]) if n < 8 else None
    for (y0, a), (y1, b) in zip(out[2:], out[3:]):
        for k in range(n):
            q = [(a[k + 1][0], y0, a[k + 1][1]), (a[k][0], y0, a[k][1]), (b[k][0], y1, b[k][1]), (b[k + 1][0], y1, b[k + 1][1])]
            if k < 2 or k >= n - 2:
                P.poly(P_, q)
                P.poly(shade(P_, .92), [(x * .8, y, z * .9 + .004) for x, y, z in q][::-1])
            if k in (1, n - 2):                             # the edges of the shield
                (x0, _, z0), (x1, _, z1) = (q[0], q[3]) if k == 1 else (q[1], q[2])
                P.poly(P_, [(x0, y0, z0), (x0 * .8, y0, z0 * .9 + .004), (x1 * .8, y1, z1 * .9 + .004), (x1, y1, z1)], two=True)
    o, i = half(.18, .36), half(.135, .30)
    for k in range(n):
        P.poly(P_, [(o[k + 1][0], .64, o[k + 1][1]), (o[k][0], .64, o[k][1]), (i[k][0], .64, i[k][1] + .02), (i[k + 1][0], .64, i[k + 1][1] + .02)])
        P.poly(shade(P_, .8), [(i[k + 1][0], .64, i[k + 1][1] + .02), (i[k][0], .64, i[k][1] + .02), (i[k][0] * .4, .54, i[k][1] * .4 + .05), (i[k + 1][0] * .4, .54, i[k + 1][1] * .4 + .05)])
    P.poly(shade(P_, .7), [(x * .4, .54, z * .4 + .05) for x, z in reversed(i)][:8])
    P.poly(shade(P_, .95), [(-.14, .60, .012), (.14, .60, .012), (.13, 1.10, .012), (-.13, 1.10, .012)])
    P.bev(P_, -.16, .16, 1.09, 1.14, 0, .115, .012, "tv")
    P.tube("chrome", [(0, 1.13, .05), (0, 1.30, .05), (0, 1.32, .01)], .013, 6)
    P.lathe("chrome", [(.028, 1.20), (.028, 1.28), (0, 1.29)], 0, 0, .05, n=8, caps="0")


def _basin_tap(P, x, y, z, c="chrome"):
    P.bev(c, x - .075, x + .075, y, y + .014, z - .022, z + .022, .006, "tv")
    P.tube(c, [(x, y + .01, z), (x, y + .075, z + .01), (x, y + .085, z + .06), (x, y + .065, z + .11)], [.014, .013, .011, .010], 6)
    for s in (-1, 1):
        P.lathe(c, [(.014, 0), (.012, .03), (.018, .035), (.016, .045)], x + s * .055, y + .012, z, n=6, caps="1")


def _basin(P, x, y, w=.52, d=.44, c=P_, z=.0):
    """A wall basin with its back at z: an apron, a sunk oval bowl, a tap."""
    P.ext(c, [(z, y - .17), (z + .20, y - .17), (z + d - .06, y - .12), (z + d, y - .05), (z + d, y), (z, y)], x - w / 2, x + w / 2, "x", skip=(4, 5))
    n = 16 if P.near else 8
    m = z + d * .56
    i = [(x + w * .37 * math.cos(2 * math.pi * k / n), m + d * .30 * math.sin(2 * math.pi * k / n)) for k in range(n)]
    o = _square(x, m, w / 2, z + d - m, m - z, n)
    for k in range(n):
        j = (k + 1) % n
        P.poly(c, [(o[j][0], y, o[j][1]), (o[k][0], y, o[k][1]), (i[k][0], y, i[k][1]), (i[j][0], y, i[j][1])])
        b = lambda q: (x + (i[q][0] - x) * .62, y - .10, m + (i[q][1] - m) * .62)
        P.poly(shade(c, .88), [(i[j][0], y, i[j][1]), (i[k][0], y, i[k][1]), b(k), b(j)])
    _flat(P, shade(c, .8), [(x + (p - x) * .62, m + (q - m) * .62) for p, q in i], y - .10)
    if P.near:
        P.cyl("chrome", x, y - .10, m, .02, .002, 8)
    _basin_tap(P, x, y, z + .055)


@part("basin_pedestal", "bath", mount="wall")
def basin_pedestal(P):
    """Pedestal basin."""
    P.solid(-.28, .28, 0, .85, 0, .47)
    _basin(P, 0, .84, .56, .46)
    P.lathe(P_, [(.13, 0), (.125, .03), (.085, .08), (.075, .4), (.09, .66), (.12, .72)], 0, 0, .19, n=10)


@part("basin_wall", "bath", mount="wall")
def basin_wall(P):
    """Washroom basin on the wall with its trap and pipes."""
    P.solid(-.26, .26, 0, .85, 0, .45)
    _basin(P, 0, .84, .52, .45)
    P.tube("chrome", [(0, .70, .22), (0, .56, .22), (0, .52, .19), (0, .54, .14), (0, .60, .10), (0, .60, 0)], .018, 6)
    for x in (-.12, .12):
        P.tube("chrome", [(x, .70, .10), (x, .56, .10), (x, .56, 0)], .008, 5)


@part("vanity", "bath", mount="wall", tint=("paint",))
def vanity(P, paint="walnut", top="marble", w=.9, mirror=True):
    """Vanity: a cupboard with a stone top and a sunk bowl, and a framed mirror above."""
    P.solid(-w / 2, w / 2, 0, .85, 0, .53)
    P.box(paint, -w / 2, w / 2, .09, .82, 0, .50, skip="kt")
    P.box("black", -w / 2 + .01, w / 2 - .01, 0, .09, .43, .44, only="f")
    P.panel(paint, -w / 2 + .01, 0, .10, .81, .5005, .055)
    P.panel(paint, 0, w / 2 - .01, .10, .81, .5005, .055)
    for x in (-.035, .035):
        P.pull("brass", x, .66, .5, .12, True)
    P.box(top, -w / 2 - .01, w / 2 + .01, .82, .85, 0, .53, skip="tkb")
    P.ring(top, (-w / 2 - .01, w / 2 + .01, 0, .53), (-.22, .22, .15, .46), .85)
    P.well(P_, -.22, .22, .15, .46, .85, .13, .06)
    P.box(top, -w / 2 - .01, w / 2 + .01, .85, .95, 0, .018, skip="kb")
    _basin_tap(P, 0, .85, .09)
    if mirror:
        P.panel(paint, -w * .42, w * .42, 1.08, 1.92, .025, .045, .008, .006, c2="mirror")
        P.box(paint, -w * .42, w * .42, 1.08, 1.92, 0, .025, skip="fk")


@part("basins_row", "bath", mount="wall", tint=("top",), n=3)
@part("basins_pair", "bath", mount="wall", tint=("top",), n=2)
def basins_row(P, top="granite", n=3):
    """Long washroom counter with sunk basins, taps and one wide mirror."""
    w = .75 * n
    P.solid(-w / 2, w / 2, .5, .86, 0, .55)
    P.box(top, -w / 2, w / 2, .70, .86, .53, .55, skip="k")
    P.box(top, -w / 2, w / 2, .82, .86, 0, .53, skip="tkfb")
    xs = [-w / 2 + .75 * (i + .5) for i in range(n)]
    for x in xs:
        P.ring(top, (x - .375, x + .375, 0, .55), (x - .2, x + .2, .14, .45), .86)
        P.well(P_, x - .2, x + .2, .14, .45, .86, .13, .07)
        P.tube("chrome", [(x, .86, .08), (x, .96, .085), (x, .975, .13), (x, .95, .20)], [.018, .016, .014, .012], 6)
        P.lathe("chrome", [(.012, .86), (.012, .92), (.02, .93), (.012, .95)], x + .2, 0, .07, n=6, caps="1")
        P.tube("chrome", [(x, .725, .30), (x, .60, .30), (x, .56, .24), (x, .60, .17), (x, .60, 0)], .018, 6, caps=False)
    for x in (-w / 2 + .01, w / 2 - .04):
        P.box(shade(top, .9), x, x + .03, .45, .82, 0, .50)
    P.box(top, -w / 2, w / 2, .86, .96, 0, .018, skip="kb")
    P.box("mirror", -w / 2 + .01, w / 2 - .01, 1.05, 1.95, 0, .026, skip="k")      # in front of the cap of a tiled dado (20 mm)


@part("bath_tub", "bath", mount="wall")
def bath_tub(P, w=1.52, d=.76, tiles=True):
    """Built-in bath along a wall, with a shower head, a mixer and a curtain rail. The taps are on the left."""
    y = .42
    P.solid(-w / 2, w / 2, 0, y, 0, d)
    P.box(P_, -w / 2, w / 2, 0, y - .03, 0, d - .012, only="flr")
    P.box(P_, -w / 2, w / 2, y - .03, y, 0, d, skip="tkb")
    n = 16 if P.near else 8
    a, b, cx, cz = w / 2 - .08, d / 2 - .075, 0.0, d / 2
    sq = lambda v: math.copysign(abs(v) ** .55, v)
    i = [(cx + a * sq(math.cos(2 * math.pi * k / n)), cz + b * sq(math.sin(2 * math.pi * k / n))) for k in range(n)]
    o = _square(cx, cz, w / 2, d / 2, d / 2, n)
    f = lambda q: (cx + (i[q][0] - cx) * .82 + .02, .08, cz + (i[q][1] - cz) * .72)
    for k in range(n):
        j = (k + 1) % n
        P.poly(P_, [(o[j][0], y, o[j][1]), (o[k][0], y, o[k][1]), (i[k][0], y, i[k][1]), (i[j][0], y, i[j][1])])
        P.poly(shade(P_, .92), [(i[j][0], y, i[j][1]), (i[k][0], y, i[k][1]), f(k), f(j)])
    _flat(P, shade(P_, .88), [(f(k)[0], f(k)[2]) for k in range(n)], .08)
    P.cyl("chrome", -w / 2 + .25, .08, d / 2, .025, .002, 8) if P.near else None
    with P.at(-w / 2, 0, d / 2, ry=90):                     # on the end wall
        P.lathe("chrome", [(.07, 0), (.07, .008), (.02, .014), (.02, .05)], 0, .95, 0, "z", 12, caps="1")
        P.tube("chrome", [(0, .95, .045), (.05, .99, .06)], .008, 5)
        P.tube("chrome", [(0, .60, 0), (0, .60, .10), (0, .575, .125)], .022, 7)
        P.tube("chrome", [(0, 1.98, 0), (0, 2.03, .08), (0, 1.99, .15)], .010, 6)
        with P.at(0, 1.98, .155, rx=125):
            P.lathe("chrome", [(.015, -.03), (.05, .01), (.052, .025)], 0, 0, 0, "z", 10, caps="1")


@part("bath_curtain", "bath", mount="wall", tint=("cloth",))
def bath_curtain(P, cloth="pale/fabric", w=1.52, d=.76):
    """Shower curtain on its rail for bath_tub, drawn half back. Same origin as the bath."""
    P.tube("chrome", [(-w / 2, 2.0, d - .03), (w / 2, 2.0, d - .03)], .012, 6)
    n = 22 if P.near else 7
    x0, x1 = w / 2 - .62, w / 2 - .02
    P.soft = .45
    rows = [[(x0 + (x1 - x0) * j / n, y, d - .03 + (.035 if j % 2 else -.035) * k) for j in range(n + 1)] for y, k in ((.22, 1.0), (1.1, .9), (1.96, .6))]
    P.sheet(cloth, rows, True)
    for j in range(1, n, 2) if P.near else ():
        x = x0 + (x1 - x0) * j / n
        P.tube("chrome", [(x, 1.955, d - .03), (x, 1.985, d - .012), (x, 2.015, d - .03), (x, 1.985, d - .048)], .002, 3, closed=True)


@part("bath_claw", "bath", tint=("paint",))
def bath_claw(P, paint="white"):
    """Free-standing roll-top bath on four feet, with a floor-standing mixer."""
    P.solid(-.80, .80, 0, .6, -.38, .38)
    n = 16 if P.near else 8
    sq = lambda v: math.copysign(abs(v) ** .75, v)
    E = lambda a, b: [(a * sq(math.cos(2 * math.pi * k / n)), b * sq(math.sin(2 * math.pi * k / n))) for k in range(n)]
    hull(P, paint, [(.13, E(.55, .20)), (.20, E(.66, .27)), (.40, E(.73, .32)), (.56, E(.76, .345))], "0")
    hull(P, P_, [(.56, E(.76, .345)), (.555, E(.80, .38)), (.585, E(.80, .38)), (.60, E(.77, .355)), (.585, E(.74, .325))] if P.near else [(.56, E(.76, .345)), (.595, E(.79, .37)), (.585, E(.74, .325))])
    hull(P, shade(P_, .92), [(.20, E(.52, .20)), (.30, E(.66, .28)), (.585, E(.74, .325))], inside=True)
    P.poly(shade(P_, .88), [(x, .20, z) for x, z in reversed(E(.52, .20)[::2])])
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.tube("brass", [(sx * .46, .20, sz * .22), (sx * .52, .12, sz * .27), (sx * .50, .04, sz * .27), (sx * .53, .014, sz * .30)], [.035, .03, .018, .024], 5)
    for x in (-.06, .06):
        P.tube("brass", [(x, 0, -.42), (x, .68, -.42)], .011, 6)
    P.tube("brass", [(-.10, .68, -.42), (.10, .68, -.42)], .02, 6)
    P.tube("brass", [(0, .69, -.42), (0, .78, -.40), (0, .79, -.30), (0, .74, -.26)], .012, 6)


@part("shower", "bath", mount="wall")
def shower(P, w=.9, d=.9, tile="white/plain"):
    """Shower cubicle: a tray, tiled backs, two glass sides with a door, a head on a riser."""
    P.solid(-w / 2, w / 2, 0, .06, 0, d)
    P.solid(-w / 2, -w / 2 + .02, 0, 2, 0, d)
    P.solid(-w / 2, w / 2, 0, 2, d - .02, d)
    P.box(P_, -w / 2, w / 2, 0, .07, 0, d, skip="t")
    P.ring(P_, (-w / 2, w / 2, 0, d), (-w / 2 + .05, w / 2 - .05, .05, d - .05), .07)
    P.well(P_, -w / 2 + .05, w / 2 - .05, .05, d - .05, .07, .03, .02)
    m = "chrome"
    P.box(tile, -w / 2, w / 2, .07, 2.1, 0, .008, only="ft")
    if P.near:
        for i in range(1, 14):
            P.box(shade("white", .8), -w / 2, w / 2, .07 + .15 * i - .0015, .07 + .15 * i + .0015, .008, .009, only="f")
        for i in range(1, 6):
            P.box(shade("white", .8), -w / 2 + .15 * i - .0015, -w / 2 + .15 * i + .0015, .07, 2.1, .008, .009, only="f")
    for x, z in ((-w / 2 + .012, d - .012), (w / 2 - .012, d - .012), (-w / 2 + .012, .021), (w / 2 - .012, .021)):
        P.box(m, x - .0135, x + .0135, .0705, 2.0, z - .0135, z + .0135)
    for y in (.084, 1.99):
        P.box(m, -w / 2 + .022, w / 2 - .022, y - .012, y + .012, d - .02, d)
        for x in (-w / 2, w / 2 - .02):
            P.box(m, x, x + .02, y - .012, y + .012, .032, d - .022)
    for x in (-w / 2 + .01, w / 2 - .01):
        P.poly("glass", [(x, .09, .03), (x, .09, d - .02), (x, 1.98, d - .02), (x, 1.98, .03)], two=True)
    P.poly("glass", [(-w / 2 + .02, .09, d - .01), (w / 2 - .02, .09, d - .01), (w / 2 - .02, 1.98, d - .01), (-w / 2 + .02, 1.98, d - .01)], two=True)
    P.tube(m, [(w / 2 - .12, .95, d + .0), (w / 2 - .12, .95, d + .045), (w / 2 - .12, 1.2, d + .045), (w / 2 - .12, 1.2, d)], .008, 5, caps=False)
    P.tube(m, [(0, 1.05, .04), (0, 1.98, .04), (0, 2.02, .10), (0, 2.0, .22)], .010, 6)
    P.lathe(m, [(.09, 0), (.088, .008), (.012, .02)], 0, 1.975, .23, n=12, caps="0")
    P.bev(m, -.12, .12, 1.03, 1.075, .012, .055, .01)


@part("shower_gang", "bath", mount="wall")
def shower_gang(P):
    """One place of a changing-room shower: a chrome column with a push knob, a head and a soap dish."""
    P.bev("stainless", -.09, .09, .9, 2.05, 0, .06, .012, "tvb")
    with P.at(0, 1.98, .06, rx=35):
        P.lathe("chrome", [(.03, 0), (.045, .03), (.045, .04)], 0, 0, 0, "z", 10, caps="1")
    P.lathe("chrome", [(.035, 0), (.035, .02), (.025, .035)], 0, 1.15, .06, "z", 10, caps="1")
    P.box("stainless", -.08, .08, .98, .99, .06, .15)
    P.cyl("chrome", 0, .0, .75, .07, .003, 10) if P.near else None


@part("towel_rail", "bath", mount="wall", tint=("towel",))
def towel_rail(P, towel="slate_blue/fabric", y=1.15):
    """Chrome bar with a folded towel over it."""
    P.tube("chrome", [(-.30, y, .07), (.30, y, .07)], .009, 6)
    for x in (-.29, .29):
        P.tube("chrome", [(x, y, .0), (x, y, .07)], .011, 6)
        P.lathe("chrome", [(.024, 0), (.024, .006)], x, y, 0, "z", 8, caps="1")
    P.ext(towel, [(.050, y - .42), (.066, y - .42), (.066, y + .0), (.078, y + .0), (.080, y - .52), (.098, y - .52), (.094, y - .0), (.084, y + .018), (.066, y + .020), (.052, y + .006)], -.19, .19, "x")
    P.box(shade(towel, 1.25), -.19, .19, y - .46, y - .43, .0965, .099, only="f")


@part("mirror_cabinet", "bath", mount="wall")
def mirror_cabinet(P):
    """Mirror-fronted medicine cabinet."""
    P.box("white", -.23, .23, 1.35, 2.0, 0, .11, skip="k")
    P.box("mirror", -.228, .228, 1.352, 1.998, .11, .116, skip="k")
    P.box("chrome", -.232, .232, 1.342, 1.35, .105, .12)


@part("dispenser_soap", "bath", mount="wall")
def dispenser_soap(P, y=1.05):
    """Soap dispenser."""
    P.bev("white", -.05, .05, y, y + .20, 0, .09, .018, "tv")
    P.box("charcoal", -.03, .03, y - .012, y + .03, .05, .10)
    P.box("water", -.012, .012, y + .08, y + .15, .09, .0905, only="f")


@part("dispenser_towel", "bath", mount="wall", tint=("body",))
def dispenser_towel(P, body="stainless", y=1.15):
    """Paper-towel dispenser with a towel hanging out."""
    P.bev(body, -.14, .14, y, y + .36, 0, .11, .008, "tvb")
    P.box("black", -.11, .11, y + .008, y + .03, .11, .1106, only="f")
    P.poly("paper", [(-.09, y - .06, .10), (.09, y - .07, .105), (.09, y + .005, .09), (-.09, y + .005, .09)], two=True)
    P.box("black", -.01, .01, y + .26, y + .30, .11, .1106, only="f")


@part("hand_dryer", "bath", mount="wall", tint=("body",))
def hand_dryer(P, body="white", y=1.05):
    """Warm-air hand dryer."""
    P.bev(body, -.14, .14, y, y + .28, 0, .16, .035, "tvb")
    P.tube("chrome", [(0, y + .03, .13), (0, y - .02, .17)], .028, 8)
    P.cyl("chrome", 0, y + .15, .16, .028, .01, 10, axis="z")


@part("changing_table", "bath", mount="wall")
def changing_table(P, y=.85):
    """Fold-down baby changing table, closed against the wall."""
    P.bev("pale", -.44, .44, y, y + .55, 0, .10, .02)
    P.box(shade("pale", .85), -.34, .34, y + .09, y + .46, .10, .103)
    P.box("charcoal", -.08, .08, y + .50, y + .53, .10, .115)


@part("grab_rail", "bath", mount="wall")
def grab_rail(P, y=.85, w=.9):
    """Steel grab rail."""
    P.tube("stainless", [(-w / 2, y, 0), (-w / 2, y, .06), (w / 2, y, .06), (w / 2, y, 0)], .017, 7, caps=False)
    for x in (-w / 2, w / 2):
        P.lathe("stainless", [(.038, 0), (.038, .005)], x, y, 0, "z", 10, caps="1")


@part("mop_sink", "bath", mount="wall")
def mop_sink(P):
    """Janitor's floor sink with a wall tap."""
    P.solid(-.31, .31, 0, .3, 0, .62)
    P.box("pale", -.31, .31, 0, .28, 0, .62, skip="t")
    P.ring("pale", (-.31, .31, 0, .62), (-.26, .26, .05, .57), .28)
    P.well("pale", -.26, .26, .05, .57, .28, .22)
    P.tube("chrome", [(-.08, .95, 0), (-.08, .95, .06), (.08, .95, .06), (.08, .95, 0)], .012, 6, caps=False)
    P.tube("chrome", [(0, .95, .06), (0, .97, .16), (0, .92, .22)], .012, 6)


parts = family(__name__)
