"""Chapels, churches and other places of worship."""
import math

from ._draw import MATERIALS, family, part, rng, shade, sign
from .stage import folds

PANES = [sign(c) for c in ((168, 32, 40), (34, 62, 150), (222, 168, 52), (36, 112, 74), (112, 52, 128), (72, 140, 190), (232, 214, 178), (190, 92, 44))]


def _pipe(P, x, z, y0, y1, r, c="aluminium"):
    """An organ pipe: foot, mouth, body."""
    foot = min(.38, r * 4 + .10)
    n = 10 if r > .035 else 8
    if not P.near:                                         # the half that shows
        return P.lathe(c, [(r * .5, y0), (r, y0 + foot), (r, y1)], x, 0, z, n=12, turn=180, sweep=180)
    P.lathe(c, [(.012, y0), (r, y0 + foot), (r, y1), (r * .86, y1), (r * .8, y1 - .05)], x, 0, z, n=n)
    m = r * .72
    P.box("black", x - m, x + m, y0 + foot + .01, y0 + foot + .01 + r * .55, z + r * .93, z + r * .985, only="f")
    P.poly(shade(c, .82), [(x - m, y0 + foot + .01 + r * .55, z + r * .99), (x + m, y0 + foot + .01 + r * .55, z + r * .99), (x, y0 + foot + r * 3.4, z + r * 1.01)])


@part("organ_case", "church", mount="wall", tint=("wood",))
def organ_case(P, wood="oak_dark", w=4.2, h=6.0, d=1.1):
    """Organ case with three towers of pipes, two flats between them, carved shades and cornices."""
    P.solid(-w / 2, w / 2, 0, 2, 0, d + .1)
    P.box(wood, -w / 2, w / 2, 0, 2.1, 0, d, skip="k")
    P.box(shade(wood, .45), -w / 2 + .05, w / 2 - .05, 2.1, h * .84, .10, .12, only="f")
    P.run(wood, [(d, 0), (d + .06, 0), (d + .06, .18), (d + .02, .22), (d, .24)], -w / 2 - .03, w / 2 + .03, "01", d - .02)
    P.run(wood, [(d, 1.98), (d + .05, 2.02), (d + .08, 2.10), (d + .08, 2.14), (0, 2.14)], -w / 2 - .06, w / 2 + .06, "01")
    n = 7
    for i in range(n):
        P.panel(wood, -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n, .24, 1.98, d + .001, (.06, .10, .10), .02, .03)
    tw = w * .19
    towers = ((-w / 2 + tw / 2, h * .86, 5), (0, h, 5), (w / 2 - tw / 2, h * .86, 5))
    for x, top, m in towers:
        for s in (-1, 1):
            P.box(wood, x + s * tw / 2 - .05, x + s * tw / 2 + .05, 2.14, top - .30, d * .3, d - .02, skip="b")
        for k in range(m):
            u = (k - (m - 1) / 2) / (m - 1) * 2
            _pipe(P, x + u * tw * .38, d - .10 + .10 * (1 - u * u), 2.16, top - .55 - .35 * abs(u), .058)
        P.run(wood, [(d + .04, top - .32), (d + .06, top - .28), (d + .10, top - .10), (d + .16, top - .04), (d + .16, top), (.2, top)], x - tw / 2 - .10, x + tw / 2 + .10, "01", .2)
        P.box(wood, x - tw / 2 + .05, x + tw / 2 - .05, top - .32, top - .02, .2, d + .03, skip="t")
        P.ext(shade(wood, 1.12), [(x - tw / 2 + .05, top - .55), (x, top - .42), (x + tw / 2 - .05, top - .55), (x + tw / 2 - .05, top - .32), (x - tw / 2 + .05, top - .32)], d + .01, d + .04, "z")
        P.lathe(wood, [(.05, top), (.09, top + .08), (.03, top + .16), (0, top + .30)], x, 0, d, n=8)
    for s in (-1, 1):
        a, b = s * tw / 2, s * (w / 2 - tw)
        m = 9 if P.near else 6
        for k in range(m):
            t = (k + .5) / m
            y1 = h * (.70 - .10 * math.sin(math.pi * t))
            _pipe(P, a + (b - a) * t, d * .72, 2.16, y1 - .25, abs(b - a) / m * .42)
        x0, x1 = sorted((a, b))
        q = [(x0 + (x1 - x0) * i / 6, h * (.72 - .10 * math.sin(math.pi * i / 6)) - .32) for i in range(7)]
        P.ext(wood, [(x0, h * .76), *q, (x1, h * .76)], d * .72 + .06, d * .72 + .12, "z") if P.near else P.box(wood, x0, x1, h * .64, h * .76, d * .72 + .06, d * .72 + .12)
        P.run(wood, [(d * .72 + .12, h * .74), (d * .72 + .2, h * .80), (d * .72 + .2, h * .82), (.2, h * .82)], x0, x1, "01", .2)


@part("organ_console", "church", tint=("wood",))
def organ_console(P, wood="oak_dark", w=1.7):
    """Organ console with three manuals, draw stops, pedals and its bench; the organist sits at +z."""
    P.solid(-w / 2, w / 2, 0, 1.3, -.5, .15)
    P.solid(-.6, .6, 0, .6, .5, .85)
    P.box(wood, -w / 2, w / 2, 0, 1.20, -.50, -.22)
    for s in (-1, 1):
        P.box(wood, *sorted((s * w / 2, s * (w / 2 - .05))), 0, 1.20, -.22, .15)
        with P.at(s * (w / 2 - .20), .82, -.10, ry=-28 * s):
            P.box(shade(wood, .8), -.14, .14, 0, .34, -.02, 0, only="f")
            for i in range(4 if P.near else 0):
                for j in range(5):
                    P.lathe(["ebony", "porcelain", "porcelain"], [(.007, 0), (.013, .03), (.013, .036), (0, .037)], -.10 + .066 * i, .04 + .065 * j, 0, "z", 6)
    P.bev(wood, -w / 2 - .03, w / 2 + .03, 1.20, 1.24, -.53, .17, .01, "tb")
    P.box(wood, -w / 2 + .05, w / 2 - .05, .64, .70, -.22, .12)
    for i in range(3):
        y, z = .74 + .075 * i, .08 - .10 * i
        P.box(wood, -.46, .46, y - .05, y - .02, z - .20, z, skip="b")
        P.box("porcelain", -.42, .42, y - .02, y, z - .14, z, skip="kb")
        for k in range(36 if P.near else 0):
            x = -.42 + .84 * k / 36
            if k % 7 not in (0, 3) and k:
                P.box("ebony", x - .006, x + .006, y, y + .009, z - .14, z - .05, skip="kb")
            elif k:
                P.box("smoke", x - .0008, x + .0008, y, y + .0006, z - .14, z, only="t")
    with P.at(0, 1.24, -.2, rx=-14):
        P.box(wood, -.36, .36, 0, .28, -.02, 0)
        P.box("paper", -.22, .22, .02, .28, 0, .004, skip="k")
    for i in range(20 if P.near else 7):
        m = 20 if P.near else 7
        x = -.62 + 1.24 * i / (m - 1)
        P.box("oak_light" if i % 2 == 0 else "ebony", x - .013, x + .013, .06, .09 + (.03 if i % 2 else 0), -.15, .42 if i % 2 == 0 else .10, skip="b")
    P.box(wood, -.70, .70, 0, .06, -.2, .44)
    P.bev(wood, -.62, .62, .56, .60, .52, .84, .01, "tb")
    for x in (-.60, .55):
        P.box(wood, x, x + .05, 0, .56, .54, .82, skip="t")
    P.box(wood, -.55, .55, .20, .25, .66, .70, skip="lr")


@part("altar", "church", tint=("stone", "cloth"))
def altar(P, stone="marble", cloth="white", w=2.2, d=.9, h=1.0):
    """Stone altar with a white cloth, two candles, a cross and a book."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box(stone, -w / 2 + .05, w / 2 - .05, 0, .12, -d / 2 + .05, d / 2 - .05, skip="b")
    P.box(stone, -w / 2 + .15, w / 2 - .15, .12, h - .10, -d / 2 + .15, d / 2 - .15, skip="tb")
    for i in range(3):
        a = -w / 2 + .20 + (w - .4) * i / 3
        P.panel(stone, a, a + (w - .4) / 3, .16, h - .14, d / 2 - .149, .06, .015, .02)
    P.bev(stone, -w / 2, w / 2, h - .10, h, -d / 2, d / 2, .015, "tb")
    P.box(cloth, -w / 2 - .003, w / 2 + .003, h + .001, h + .004, -d / 2 + .08, d / 2 - .08, only="t")
    for s in (-1, 1):
        P.box(cloth, *sorted((s * (w / 2 + .004), s * (w / 2 + .007))), h - .55, h + .004, -d / 2 + .08, d / 2 - .08, skip="b")
        P.box("mustard", *sorted((s * (w / 2 + .007), s * (w / 2 + .008))), h - .55, h - .51, -d / 2 + .08, d / 2 - .08, only="l" if s < 0 else "r")
        candle(P, s * (w / 2 - .30), h + .004, -.12)
    P.box("brass", -.10, .10, h + .004, h + .03, -.30, -.18)
    P.box("brass", -.015, .015, h + .03, h + .50, -.255, -.225)
    P.box("brass", -.13, .13, h + .32, h + .35, -.254, -.226)
    with P.at(.0, h + .02, .10, rx=14):
        for s in (-1, 1):
            P.poly("paper", [(0, .035, .13), (s * .15, .045, .13), (s * .15, .045, -.13), (0, .035, -.13)][::s], two=True)
            P.box("burgundy", *sorted((0, s * .16)), .02, .03, -.14, .14)


def candle(P, x, y, z, h=.32, metal="brass"):
    P.lathe([metal, metal, metal, metal, metal, "cream", "cream"], [(.06, 0), (.055, .02), (.015, .04), (.022, .09), (.012, .15), (.04, .17), (.014, .171), (.013, h)], x, y, z, n=8)
    P.cyl("cream", x, y + h, z, .013, .001, 6)
    P.lathe("flame", [(.002, h + .01), (.008, h + .025), (0, h + .055)], x, y, z, n=5)


@part("candlestick_floor", "church", tint=("metal",))
def candlestick_floor(P, metal="brass"):
    """Tall candlestick for beside the altar."""
    P.solid(-.15, .15, 0, 1.3, -.15, .15)
    P.lathe([metal] * 7 + ["cream", "cream"], [(.15, 0), (.14, .03), (.04, .07), (.025, .35), (.045, .40), (.022, .46), (.02, .98), (.09, 1.04), (.035, 1.045), (.034, 1.45)], n=10)
    P.cyl("cream", 0, 1.449, 0, .034, .001, 10)
    P.lathe("flame", [(.003, 1.46), (.012, 1.485), (0, 1.53)], n=6)
    P.lamp(0, 1.5, 0, .1, "flame")


@part("candles_votive", "church", mount="wall")
def candles_votive(P, w=1.0):
    """Iron stand with three rows of small candles in red and blue glass."""
    P.solid(-w / 2, w / 2, 0, 1.0, 0, .5)
    for x in (-w / 2 + .03, w / 2 - .03):
        P.leg("iron", (x, 0, .44), (x, .62, .44), .012)
        P.leg("iron", (x, 0, .04), (x, .92, .04), .012)
    R = rng("votive")
    for i in range(3):
        y, z = .62 + .12 * i, .38 - .15 * i
        P.box("iron", -w / 2, w / 2, y - .015, y, z - .07, z + .07)
        n = 9 if P.near else 5
        for j in range(n):
            x = -w / 2 + .06 + (w - .12) * j / (n - 1)
            on = R.random() < .6
            c = ((200, 40, 36), (40, 70, 170))[(i + j) % 2] if j % 3 else (220, 170, 60)
            P.lathe(sign(c) if on else shade(c, .6), [(.022, 0), (.028, .06), (.024, .06), (.023, .046)] if P.near else [(.026, 0), (.026, .06)], x, y, z, n=7)
            P.cyl(sign((255, 214, 130)) if on else "cream", x, y + .045, z, .024, .001, 7)
    P.lamp(0, 1.0, .3, .3, "flame")


@part("pulpit", "church", tint=("wood",))
@part("pulpit_side", "church", tint=("wood",), side=True)
def pulpit(P, wood="oak_dark", y=.95, side=False):
    """Six-sided raised pulpit on a stem, with a stair behind it (or a short steep one behind and to its -x side) and a cushion for the book; it faces +z."""
    if side:
        P.solid(-.55, .55, 0, 2, -.55, .55), P.solid(-.95, -.5, 0, 1.2, -.6, 0)
    else:
        P.solid(-.65, .65, 0, 2, -.6, .65), P.solid(-.45, .45, 0, 1.2, -1.9, -.6)
    r = .72
    P.lathe(wood, [(.42, 0), (.42, .08), (.22, .16), (.20, .55), (.34, .72), (.66, y - .06), (.74, y - .02), (.74, y)], n=6, turn=0, caps="1")
    pt = lambda a, q: (q * math.cos(math.radians(a)), -q * math.sin(math.radians(a)))
    for i in range(6):
        if i == (2 if side else 1):                        # the way in, at the back
            continue
        a = 60 * i
        m = pt(a + 30, r * math.cos(math.pi / 6))
        with P.at(m[0], 0, m[1], ry=a + 120):
            P.box(wood, -r / 2, r / 2, y, y + .95, -.05, 0, skip="b")
            P.panel(wood, -r / 2 + .02, r / 2 - .02, y + .06, y + .86, .001, (.09, .08, .08), .018, .025)
            P.run(wood, [(0, y + .92), (.03, y + .94), (.05, y + .98), (.05, y + 1.0), (-.08, y + 1.0), (-.08, y + .95)], -r / 2 - .03, r / 2 + .03, "01")
    with P.at(0, y + 1.0, .52, rx=-14):
        P.cushion("burgundy", -.24, .24, 0, .05, -.17, .14, .02, .008)
        P.box("ebony", -.17, .17, .05, .061, -.13, .12)
        for s in (-1, 1):
            P.poly("paper", [(0, .062, .11), (s * .16, .072, .11), (s * .16, .072, -.12), (0, .062, -.12)][::s])
    k, half = (2, .3) if side else (5, .42)
    end = -.62 - .25 * k
    with P.at(0, 0, 0, ry=60 if side else 0):
        for i in range(k):
            q = y * (k - i) / (k + 1)
            P.box(wood, -half, half, 0, q, -.62 - .25 * (i + 1), -.62 - .25 * i, skip="b")
        for x in (-half, half):
            P.tube(wood, [(x, y * k / (k + 1) + .90, -.64), (x, y / (k + 1) + .85, end + .02)], .028, 6)
            for z, q in ((end + .05, y / (k + 1)), *(() if side else ((-1.24, y * .5),))):
                P.leg(wood, (x, q, z), (x, q + .86, z), .022)


@part("lectern_eagle", "church", tint=("metal",))
def lectern_eagle(P, metal="brass"):
    """Brass reading desk in the shape of an eagle with spread wings, on a turned stem. The reader is at -z."""
    P.solid(-.3, .3, 0, 1.4, -.3, .3)
    P.lathe(metal, [(.30, 0), (.30, .04), (.12, .10), (.05, .22), (.05, .50), (.08, .56), (.05, .62), (.045, .92), (.12, 1.0), (.12, 1.03), (0, 1.04)], n=12)
    P.lathe(metal, [(0, 1.0), (.07, 1.05), (.10, 1.14), (.08, 1.24), (0, 1.30)], 0, 0, .05, n=10)
    P.tube(metal, [(0, 1.22, .07), (0, 1.33, .16), (0, 1.36, .22)], [.06, .045, .03], 8)
    P.leg(shade(metal, .8), (0, 1.355, .23), (0, 1.33, .30), .014, .004)
    for s in (-1, 1):
        top = [(s * .04, 1.26, .12), (s * .22, 1.42, .16), (s * .36, 1.40, .10), (s * .40, 1.28, .02)]
        low = [(s * .03, 1.12, .02), (s * .18, 1.18, -.02), (s * .30, 1.14, -.06), (s * .34, 1.08, -.10)]
        for k in range(3):
            P.poly(shade(metal, 1 - .07 * k), [low[k], low[k + 1], top[k + 1], top[k]], two=True)
        for k in range(3 if P.near else 0):
            a, b = low[k], low[k + 1]
            P.poly(shade(metal, .8), [a, ((a[0] + b[0]) / 2, a[1] - .10, a[2] - .02), b], two=True)
    with P.at(0, 1.30, -.02, rx=32):
        P.box(metal, -.24, .24, 0, .02, -.18, .18)
        P.box(metal, -.24, .24, .02, .05, -.18, -.165)
        for s in (-1, 1):
            P.poly("paper", [(0, .03, .16), (s * .19, .045, .16), (s * .19, .045, -.16), (0, .03, -.16)][::s])
        P.box("burgundy", -.20, .20, .02, .028, -.165, .17)


def glass_field(P, inside, x0, x1, y0, y1, z, cell, key, lead=.012):
    """Coloured panes between leads: a pattern of diamonds, medallions and borders over the area where
    inside(x, y) says so. Panes are lit from behind, as by day."""
    R = rng("glass", key)
    nx, ny = max(2, round((x1 - x0) / cell)), max(2, round((y1 - y0) / cell))
    dx, dy = (x1 - x0) / nx, (y1 - y0) / ny
    pal = [R.randint(0, 7) for _ in range(64)]
    for i in range(nx):
        for j in range(ny):
            cx, cy = x0 + dx * (i + .5), y0 + dy * (j + .5)
            if not inside(cx, cy):
                continue
            m = min(i, nx - 1 - i)
            c = PANES[pal[(j % 4) * 8 + m % 8] if m else (2 if j % 2 else 0)]
            h, v, g = dx / 2 - lead / 2, dy / 2 - lead / 2, lead * .7
            if (i + j) % 2 and P.near:
                k = PANES[pal[32 + (j % 5)]]
                P.poly(k, [(cx - h * .62, cy, z), (cx, cy - v * .62, z), (cx + h * .62, cy, z), (cx, cy + v * .62, z)])
                for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    q = [(cx + sx * h, cy + sy * v, z), (cx + sx * h, cy + sy * g / 2, z), (cx + sx * (h * .62 + g), cy + sy * g / 2, z), (cx + sx * g / 2, cy + sy * (v * .62 + g), z), (cx + sx * g / 2, cy + sy * v, z)]
                    P.poly(c, q if sx * sy < 0 else q[::-1])
            else:
                P.poly(c, [(cx - h, cy - v, z), (cx + h, cy - v, z), (cx + h, cy + v, z), (cx - h, cy + v, z)])


@part("glass_lancet", "church", mount="wall", tint=("frame",))
def glass_lancet(P, frame="limestone", w=.9, h=3.2, cell=.15, key=1):
    """Pointed stained-glass window in a stone frame, its sill at y = 0 of the part. Made for the inside of a
    wall where the window is: fit() takes w and h."""
    r, s = w, h - w * math.sqrt(3) / 2                    # the two arcs, and where they spring
    q = w - .16
    glass_field(P, lambda x, y: y < s or math.hypot(abs(x) + w / 2, y - s) < r - .05, -q / 2, q / 2, .08, h - .10, .02, cell, key)
    k = 6 if P.near else 3
    right = [(w / 2, 0), *[(-w / 2 + r * math.cos(t), s + r * math.sin(t)) for t in (math.pi / 3 * i / k for i in range(k + 1))]]
    inner = [(w / 2 - .08, .08), *[(-w / 2 + (r - .08) * math.cos(t), s + (r - .08) * math.sin(t)) for t in (math.acos((w / 2) / (r - .08)) * i / k for i in range(k + 1))]]
    P.poly("black", [(-q / 2, .08, .012), (q / 2, .08, .012), (q / 2, s, .012), (-q / 2, s, .012)])
    top = inner[1:]
    P.shape("black", [(-q / 2, s), (q / 2, s)] + top[1:] + [(-x, y) for x, y in top[1:-1]][::-1], lambda x, y: (x, y, .012))
    for sx in (-1, 1):
        for (a, b), (c, d) in zip(zip(right, inner), zip(right[1:], inner[1:])):
            f = [(sx * a[0], a[1], .08), (sx * c[0], c[1], .08), (sx * d[0], d[1], .06), (sx * b[0], b[1], .06)]
            P.poly(frame, f if sx > 0 else f[::-1])
            g = [(sx * b[0], b[1], .06), (sx * d[0], d[1], .06), (sx * d[0], d[1], .0), (sx * b[0], b[1], .0)]
            P.poly(frame, g if sx > 0 else g[::-1])
            o = [(sx * a[0], a[1], 0), (sx * c[0], c[1], 0), (sx * c[0], c[1], .08), (sx * a[0], a[1], .08)]
            P.poly(frame, o if sx > 0 else o[::-1])
    P.bev(frame, -w / 2 - .06, w / 2 + .06, -.04, .09, 0, .14, .015, "tb")


@part("glass_rose", "church", mount="wall", tint=("frame",))
def glass_rose(P, frame="limestone", r=1.5):
    """Round window with twelve petals, its middle at y = 0 of the part; fit() takes r."""
    n = 12
    pt = lambda a, q, z: (q * math.cos(a), q * math.sin(a), z)
    m = 24 if P.near else 12
    P.shape("black", [(r * .97 * math.cos(2 * math.pi * i / m), r * .97 * math.sin(2 * math.pi * i / m)) for i in range(m)], lambda x, y: (x, y, .008))
    for i in range(m):
        a, b = 2 * math.pi * i / m, 2 * math.pi * (i + 1) / m
        for q0, z0, q1, z1 in ((r * .90, .10, r, .10), (r * .90, .02, r * .90, .10), (r, .10, r, 0)):
            P.poly(frame, [pt(a, q0, z0), pt(a, q1, z1), pt(b, q1, z1), pt(b, q0, z0)])
    for i in range(n):
        a0, w = 2 * math.pi * i / n, math.pi / n
        P.poly(PANES[(1, 4)[i % 2]], [pt(a0 - w * .62, r * .30, .016), pt(a0 + w * .62, r * .30, .016), pt(a0 + w * .80, r * .56, .016), pt(a0 - w * .80, r * .56, .016)][::-1])
        P.poly(PANES[(0, 2)[i % 2]], [pt(a0 - w * .80, r * .58, .016), pt(a0 + w * .80, r * .58, .016), pt(a0 + w * .84, r * .72, .016), pt(a0 + w * .45, r * .83, .016), pt(a0, r * .87, .016), pt(a0 - w * .45, r * .83, .016), pt(a0 - w * .84, r * .72, .016)][::-1])
        if P.near:
            P.poly(PANES[(5, 3)[i % 2]], [pt(a0 + w * .55, r * .845, .016), pt(a0 + w, r * .755, .016), pt(a0 + w * 1.45, r * .845, .016), pt(a0 + w, r * .885, .016)][::-1])
        b = a0 + w
        with P.at(0, 0, 0, rz=math.degrees(b)):
            P.box(frame, r * .24, r * .74 if P.near else r * .9, -.022, .022, .01, .07, skip="klr")
    for q in (.27,):
        P.lathe(frame, [(r * (q + .03), 0), (r * (q + .03), .08), (r * (q - .02), .08), (r * (q - .02), .01)], 0, 0, 0, "z", m)
    k = 8
    for i in range(k):
        a, b = 2 * math.pi * i / k + .04, 2 * math.pi * (i + 1) / k - .04
        P.poly(PANES[(2, 0)[i % 2]], [pt(a, r * .03, .016), pt(a, r * .235, .016), pt(b, r * .235, .016), pt(b, r * .03, .016)])


@part("font_baptism", "church", tint=("stone",))
def font_baptism(P, stone="limestone"):
    """Eight-sided stone font with water in it."""
    P.solid(-.4, .4, 0, 1.0, -.4, .4)
    P.lathe(stone, [(.42, 0), (.42, .10), (.24, .18), (.20, .52), (.30, .62), (.44, .74), (.44, .98), (.36, .98), (.32, .86)], n=8)
    P.cyl("water", 0, .87, 0, .33, .002, 8)


@part("rail_communion", "church", tint=("wood",))
def rail_communion(P, wood="oak_dark", w=1.8):
    """1.8 m of altar rail with turned posts and a kneeling cushion on its +z side."""
    P.solid(-w / 2, w / 2, 0, .75, -.06, .30)
    P.bev(wood, -w / 2, w / 2, .70, .75, -.09, .09, .015, "tb")
    P.box(wood, -w / 2, w / 2, 0, .08, -.05, .05, skip="b")
    n = 8 if P.near else 6
    for i in range(n):
        P.lathe(wood, [(.018, .08), (.034, .14), (.016, .24), (.030, .42), (.016, .60), (.024, .70)], -w / 2 + w * (i + .5) / n, 0, 0, n=6)
    P.cushion("burgundy", -w / 2 + .02, w / 2 - .02, 0, .12, .10, .36, .025, .008)


@part("board_hymns", "church", mount="wall", tint=("wood",))
def board_hymns(P, wood="oak_dark"):
    """Board with the numbers of the hymns, its foot at y = 0 of the part: hang it at 1.6 m."""
    P.box(wood, -.22, .22, 0, .78, 0, .03, skip="k")
    P.ext(wood, [(-.25, .78), (.25, .78), (.25, .82), (0, .95), (-.25, .82)], 0, .045, "z", caps="1")
    P.panel(shade(wood, .8), -.22, .22, 0, .78, .0305, .03, .006, .008)
    for i, t in enumerate(("214", "87", "340", "56")):
        y = .60 - .17 * i
        for k, q in enumerate(t):
            x = (k - (len(t) - 1) / 2) * .105
            P.box("paper", x - .046, x + .046, y, y + .13, .0265, .031, only="f")
            P.text("black", q, x, y + .025, .0318, .08, .045, .2)


@part("cross_wall", "church", mount="wall", tint=("wood",))
def cross_wall(P, wood="oak_dark", h=2.4):
    """Plain wooden cross, its foot at y = 0 of the part; set it at 2.5 m, or use fit() with h."""
    w, t = h * .6, h * .055
    P.bev(wood, -t / 2, t / 2, 0, h, .03, .03 + t * .7, .008, "tv")
    P.box(wood, -w / 2, w / 2, h * .66, h * .66 + t, .031, .03 + t * .7 - .001)
    P.box("iron", -.02, .02, h * .3, h * .8, 0, .03, only="lr")


@part("ark", "church", mount="wall", tint=("wood", "cloth"))
def ark(P, wood="walnut", cloth="navy", w=1.6, h=2.9, d=.65):
    """Cabinet for the scrolls with a curtain drawn across, columns, a pediment and a lamp above."""
    P.solid(-w / 2 - .1, w / 2 + .1, 0, 2, 0, d + .1)
    P.box(wood, -w / 2 - .12, w / 2 + .12, 0, .30, 0, d + .10, skip="k")
    P.box(wood, -w / 2 - .02, w / 2 + .02, .30, .32, 0, d, only="t")
    P.box(wood, -w / 2, w / 2, .30, h - .5, 0, d - .10, skip="kbf")
    P.box(shade(wood, .6), -w / 2, w / 2, .30, h - .5, d - .35, d - .34, only="f")
    for x, f in ((-w / 2 + .15, "r"), (w / 2 - .15, "l")):
        P.box(shade(wood, .8), x, x, .32, h - .5, d - .34, d - .06, only=f)
    for s in (-1, 1):
        P.box(wood, *sorted((s * w / 2, s * (w / 2 - .16))), .30, h - .5, d - .10, d - .04, skip="k")
        P.lathe(["marble", "marble", "brass", "brass"], [(.075, .30), (.060, .38), (.055, h - .68), (.075, h - .62), (.10, h - .5)], s * (w / 2 - .06), 0, d + .02, n=12)
    for s in (-1, 1):
        a, b = sorted((s * .01, s * (w / 2 - .16)))
        folds(P, cloth, a, b, .33, h - .52, d - .22, .16, .06, s + 3, "mustard")
    P.box(wood, -w / 2, w / 2, h - .5, h - .28, 0, d + .06, skip="k")
    P.run(wood, [(0, h - .30), (d + .06, h - .30), (d + .10, h - .28), (d + .14, h - .22), (d + .14, h - .20), (0, h - .20)], -w / 2 - .10, w / 2 + .10, "01")
    P.ext(wood, [(-w / 2 - .06, h - .20), (w / 2 + .06, h - .20), (0, h + .18)], 0, d + .08, "z", caps="1", skip=(0,))
    for s in (-1, 1):                                      # two rounded tablets
        P.ext("limestone", [(s * .10 - .09, h - .47), (s * .10 + .09, h - .47), *[(s * .10 + .09 * math.cos(math.radians(t)), h - .36 + .06 * math.sin(math.radians(t))) for t in (0, 45, 90, 135, 180)]], d + .06, d + .08, "z", caps="1")


@part("lamp_sanctuary", "church", mount="ceiling", tint=("metal",))
def lamp_sanctuary(P, metal="brass", drop=1.6):
    """Hanging lamp with a red glass on three chains."""
    P.tube(metal, [(0, 0, 0), (0, -drop + .55, 0)], .005, 4, caps=False)
    for a in range(3):
        t = 2 * math.pi * a / 3
        P.tube(metal, [(0, -drop + .55, 0), (.12 * math.cos(t), -drop + .18, .12 * math.sin(t))], .004, 3, caps=False)
    P.lathe(metal, [(.0, -drop - .06), (.03, -drop), (.10, -drop + .06), (.13, -drop + .16), (.12, -drop + .18), (.07, -drop + .10)], n=10)
    P.lathe(sign((214, 40, 34)), [(.055, -drop + .10), (.065, -drop + .20), (.05, -drop + .27)], n=8, caps="1")
    P.lamp(0, -drop + .2, 0, .2, (255, 120, 80))


@part("desk_reading", "church", tint=("wood", "cloth"))
def desk_reading(P, wood="walnut", cloth="navy", w=1.5, d=.9):
    """Raised reading table with a sloping top and an embroidered cover; the reader at -z."""
    P.solid(-w / 2, w / 2, 0, 1.05, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, 0, .10, -d / 2, d / 2, .012, "t")
    P.box(wood, -w / 2 + .05, w / 2 - .05, .10, .92, -d / 2 + .05, d / 2 - .05, skip="tb")
    for a, k, q in ((0, w, d), (90, d, w), (180, w, d), (270, d, w)):
        with P.at(ry=a):
            n = 3 if k == w else 2
            for i in range(n):
                P.panel(wood, -k / 2 + .06 + (k - .12) * i / n, -k / 2 + .06 + (k - .12) * (i + 1) / n, .12, .90, q / 2 - .049, .07, .012, .02)
    P.ext(cloth, [(-d / 2, .90), (d / 2, .90), (d / 2, 1.10), (-d / 2, .96)], -w / 2, w / 2, "x")
    P.box("mustard", -w / 2, w / 2, .92, .94, d / 2, d / 2 + .003, only="f")
    for i in range(24 if P.near else 0):
        x = -w / 2 + w * (i + .5) / 24
        P.box("mustard", x - .008, x + .008, .87, .92, d / 2, d / 2 + .003, only="f")


parts = family(__name__)
