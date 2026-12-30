"""Small things: bins, plants, pictures, office machines, what lies on tables and floors."""
import math

from ._draw import BOOKS, MATERIALS, family, part, rng, shade
from .storage import leaves


# ---- bins --------------------------------------------------------------------------------------------

@part("bin_waste", "clutter", tint=("body",))
def bin_waste(P, body="charcoal"):
    """Office waste-paper bin with a liner and paper in it."""
    P.lathe([body, body, "white", "pale"], [(.12, 0), (.15, .32), (.156, .325), (.148, .318), (.138, .20)], n=12)
    P.cyl("paper", 0, .20, 0, .139, .001, 12)
    R = rng("bin")
    for i in range(3 if P.near else 0):
        P.ball("paper", R.uniform(-.06, .06), .235, R.uniform(-.06, .06), .045, 6)


@part("bin_swing", "clutter", tint=("body",))
def bin_swing(P, body="stainless", h=.95):
    """Tall square bin with a swing flap."""
    P.solid(-.2, .2, 0, h, -.2, .2)
    P.bev(body, -.19, .19, .03, h - .20, -.19, .19, .012, "tv")
    P.box("black", -.18, .18, 0, .03, -.18, .18)
    P.ext("charcoal", [(-.195, h - .20), (.195, h - .20), (.195, h - .15), (.07, h), (-.07, h), (-.195, h - .15)], -.195, .195, "x")
    P.ext("black", [(.187, h - .134), (.095, h - .024), (.100, h - .018), (.192, h - .13)], -.13, .13, "x")


@part("bin_recycling", "clutter")
def bin_recycling(P):
    """Three-way sorting station: waste, bottles, paper, with blank coloured labels."""
    P.solid(-.72, .72, 0, 1.2, -.25, .25)
    for i, (c, k) in enumerate((("charcoal", 0), ("sign_blue", 1), ("sign_green", 2))):
        x = -.48 + .48 * i
        P.bev("pale", x - .235, x + .235, .04, .92, -.24, .24, .012, "tv")
        P.box("black", x - .22, x + .22, 0, .04, -.22, .22)
        P.box(c, x - .20, x + .20, .60, .84, .24, .2412, only="f")
        P.poly("black", [(x - .13, .9206, .14), (x + .13, .9206, .14), (x + .13, .9206, -.06), (x - .13, .9206, -.06)] if k != 2 else [(x - .15, .9206, .07), (x + .15, .9206, .07), (x + .15, .9206, .01), (x - .15, .9206, .01)])
        P.box(c, x - .235, x + .235, .92, 1.22, -.24, -.215)
        P.box("white", x - .11, x + .11, .99, 1.15, -.215, -.2138, only="f")
        P.box(c, x - .03, x + .03, 1.03, 1.11, -.2138, -.2125, only="f")
        P.box("steel", x - .04, x + .04, .50, .52, .24, .262)


@part("bin_wheelie", "clutter", tint=("body",))
def bin_wheelie(P, body="forest/plain"):
    """Wheeled rubbish bin."""
    P.solid(-.29, .29, 0, 1.05, -.36, .34)
    P.ext(body, [(.24, .04), (.30, .98), (-.30, .98), (-.22, .04)], -.26, .26, "x")
    P.ext(shade(body, .85), [(.34, .98), (.34, 1.0), (0, 1.07), (-.30, 1.07), (-.34, 1.02), (-.34, .98)], -.29, .29, "x")
    P.tube(shade(body, .7), [(-.22, .98, -.34), (-.22, 1.0, -.40), (.22, 1.0, -.40), (.22, .98, -.34)], .014, 5)
    for x in (-.28, .24):
        P.cyl("black", x, .10, -.24, .10, .04, 12, axis="x", caps="01")


# ---- plants ------------------------------------------------------------------------------------------

def _pot(P, c, r, h, style="round"):
    if style == "round":
        P.lathe(c, [(r * .72, 0), (r, h * .86), (r * 1.08, h * .87), (r * 1.08, h), (r * .95, h), (r * .92, h * .91)], n=12)
        P.cyl("soil", 0, h * .92, 0, r * .95, .002, 12)
    else:
        P.box(c, -r, r, 0, h, -r, r, skip="t")
        P.ring(c, (-r, r, -r, r), (-r * .88, r * .88, -r * .88, r * .88), h)
        P.well(c, -r * .88, r * .88, -r * .88, r * .88, h, .03, .002, None, "soil")


def blade(P, c, base, a, L, w, up, bend=.9, n=4):
    """A long arching leaf from base, toward angle a (degrees), L long, w wide, rising `up` of its length."""
    ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
    n = n if P.near else 2
    pts = []
    for i in range(n + 1):
        t = i / n
        r, y = L * t * (1 - up * .55), L * (up * t * 1.35 - bend * t * t * .75)
        k = w * (.35 + 2.1 * t - 2.4 * t * t) if t < 1 else 0
        k = max(k, 0) * (1 if P.near else 1.4)
        pts.append(((base[0] + ca * r - sa * k, base[1] + y, base[2] + sa * r + ca * k), (base[0] + ca * r + sa * k, base[1] + y, base[2] + sa * r - ca * k)))
    for (l0, r0), (l1, r1) in zip(pts, pts[1:]):
        P.poly(c, [r0, l0, l1, r1][::-1], two=True)


@part("plant_floor", "clutter", tint=("pot",))
def plant_floor(P, pot="white"):
    """Broad-leaved floor plant about 1.5 m high in a tall pot."""
    P.solid(-.2, .2, 0, 1.2, -.2, .2)
    _pot(P, pot, .19, .38)
    R = rng("ficus")
    for i in range(3):
        a = 120 * i + 20
        x, z = .04 * math.cos(a), .04 * math.sin(a)
        top = (x + R.uniform(-.12, .12), 1.25 + .15 * i, z + R.uniform(-.12, .12))
        P.tube((104, 84, 60), [(x, .34, z), ((x + top[0]) / 2 + .03, .8, z), top], [.013, .011, .006], 5)
        n = 12 if P.near else 4
        for j in range(n):
            t = .35 + .65 * j / (n - 1)
            q = (x + (top[0] - x) * t, .34 + (top[1] - .34) * t, z + (top[2] - z) * t)
            blade(P, shade(R.choice(("leaf", "leaf_dark")), R.choice((.85, 1.0, 1.1))), q, j * 137 + a, R.uniform(.26, .38) * (1 if P.near else 1.4), .078, .55, .75, 3)


@part("plant_palm", "clutter", tint=("pot",))
def plant_palm(P, pot="charcoal"):
    """Parlour palm about 1.8 m high in a square planter."""
    P.solid(-.2, .2, 0, 1.2, -.2, .2)
    _pot(P, pot, .19, .42, "square")
    R = rng("palm")
    n = 9 if P.near else 6
    for i in range(n):
        a = 360 * i / n + R.uniform(-15, 15)
        L, e = R.uniform(1.0, 1.35), R.uniform(.72, 1.0)
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        f = lambda t: (ca * L * t * t * (1 - e * .45), .42 + L * (1.25 * e * t - .35 * t * t), sa * L * t * t * (1 - e * .45))
        c = shade(R.choice(("leaf", "leaf_dark", "leaf_pale")), .9)
        if P.near:
            P.tube(shade("leaf_pale", .8), [f(0), f(.35), f(.7), f(1)], [.007, .006, .004, .002], 3)
        else:
            P.tube(shade("leaf_pale", .8), [f(0), f(.7)], .011, 3, caps=False)
        m = 8 if P.near else 3
        for j in range(m):
            t = .38 + .60 * j / (m - 1)
            p, q = f(t), f(min(1, t + .12))
            for s in (-1, 1):
                w = .20 * math.sin(math.pi * min(1, (t - .30) / .75)) + .06
                tip = (q[0] - s * sa * w, q[1] - .05 - w * .25, q[2] + s * ca * w)
                k = .05 if P.near else .12
                P.poly(c, [p, f(min(1, t + k)), tip], two=True)


@part("plant_snake", "clutter", tint=("pot",))
def plant_snake(P, pot="terracotta"):
    """Snake plant: stiff upright leaves with pale edges, 0.9 m high."""
    P.solid(-.14, .14, 0, .6, -.14, .14)
    _pot(P, pot, .14, .24)
    R = rng("snake")
    for i in range(11 if P.near else 6):
        a = 137 * i
        r = .02 + .007 * i
        x, z = r * math.cos(math.radians(a)), r * math.sin(math.radians(a))
        h = R.uniform(.38, .68)
        with P.at(x, .22, z, ry=-a + 90 + R.uniform(-30, 30), rx=R.uniform(3, 10)):
            o = [(-.018, 0), (.018, 0), (.030, h * .45), (.022, h * .8), (0, h), (-.022, h * .8), (-.030, h * .45)]
            P.poly((156, 164, 96), [(u, v, 0) for u, v in o], two=True)
            P.poly("leaf_dark", [(u * .72, v * .97, .0016) for u, v in o])
            P.poly("leaf_dark", [(u * .72, v * .97, -.0016) for u, v in o][::-1])


@part("plant_table", "clutter", mount="top", tint=("pot",))
def plant_table(P, pot="terracotta"):
    """Small leafy pot plant."""
    _pot(P, pot, .07, .11)
    leaves(P, 0, .10, 0, .15, "table", 14)


@part("plant_hanging", "clutter", mount="ceiling", tint=("pot",))
def plant_hanging(P, pot="white", drop=.9):
    """Trailing plant in a hanging pot."""
    for a in (0, 120, 240):
        a = math.radians(a)
        P.tube("linen", [(0, 0, 0), (.13 * math.cos(a), -drop + .14, .13 * math.sin(a))], .0025 if P.near else .006, 3, caps=False)
    with P.at(0, -drop, 0):
        _pot(P, pot, .12, .14)
        P.lathe(pot, [(0, 0), (.0865, 0)], n=12) if P.near else None
        R = rng("hang")
        for i in range(10 if P.near else 5):
            blade(P, shade(R.choice(("leaf", "leaf_pale")), R.choice((.85, 1))), (0, .13, 0), 36 * i * (1 if P.near else 2) + R.uniform(-9, 9), R.uniform(.35, .6), .018, .5, 1.5, 4)


@part("flowers", "clutter", mount="top", tint=("vase", "bloom"))
def flowers(P, vase="slate_blue/plain", bloom="sign_yellow"):
    """Vase of flowers."""
    P.lathe(vase, [(.035, 0), (.055, .04), (.05, .11), (.026, .16), (.034, .19), (.028, .188), (.022, .16)], n=10)
    P.cyl("leaf_dark", 0, .165, 0, .024, .001, 8)
    R = rng("flowers")
    for i in range(7 if P.near else 4):
        a, e = 360 * i / 7 * (1 if P.near else 1.75), R.uniform(8, 32)
        L = R.uniform(.14, .22)
        x, y, z = math.sin(math.radians(e)) * math.cos(math.radians(a)) * L, .18 + L * math.cos(math.radians(e)), math.sin(math.radians(e)) * math.sin(math.radians(a)) * L
        P.tube("leaf", [(0, .17, 0), (x, y, z)], .0025, 3, caps=False)
        with P.at(x, y, z, rz=-e * math.cos(math.radians(a)), rx=e * math.sin(math.radians(a))):
            P.lathe([shade(bloom, .85), bloom, shade(bloom, .8)], [(.005, -.018), (.026, .0), (.034, .014), (.010, .004)], n=7)
            P.ball((120, 84, 40), 0, .006, 0, .011, 5) if P.near else None
        blade(P, "leaf", (0, .18, 0), a + 25, .16, .014, .7, .6, 2)


@part("flowers_large", "clutter", tint=("vase", "bloom"))
def flowers_large(P, vase="limestone", bloom="white"):
    """Big arrangement in a stone urn on a pedestal, for a lobby or an altar step."""
    P.solid(-.2, .2, 0, 1.2, -.2, .2)
    P.bev("white", -.17, .17, 0, .10, -.17, .17, .015, "t")
    P.box("white", -.14, .14, .10, .72, -.14, .14)
    P.bev("white", -.17, .17, .72, .78, -.17, .17, .015, "tb")
    P.lathe(vase, [(.08, .78), (.08, .80), (.03, .84), (.06, .88), (.16, 1.0), (.17, 1.04), (.15, 1.04), (.14, 1.01)], n=12)
    P.cyl("leaf_dark", 0, 1.012, 0, .145, .001, 12)
    R = rng("urn")
    for i in range(34 if P.near else 10):
        a, e = 137.5 * i, 5 + 62 * ((i % 13) / 13 if P.near else (i % 5) / 5)
        L = R.uniform(.28, .46)
        p = (math.sin(math.radians(e)) * math.cos(math.radians(a)) * L, 1.02 + L * math.cos(math.radians(e)), math.sin(math.radians(e)) * math.sin(math.radians(a)) * L)
        if i % 2 == 0:
            blade(P, shade("leaf", R.uniform(.75, 1.05)), (0, 1.03, 0), a, L * 1.2, .06, .8, .7, 3)
        else:
            P.lathe(bloom if i % 4 == 1 else shade(bloom, .88), [(.012, -.035), (.062, .0), (.06, .03), (.02, .042), (0, .03)], *p, n=7 if P.near else 4)


# ---- pictures ----------------------------------------------------------------------------------------

def _frame(P, c, w, h, y, z=.03, m=.05, mat="paper"):
    for x0, x1, y0, y1 in ((-w / 2, -w / 2 + m, y, y + h), (w / 2 - m, w / 2, y, y + h), (-w / 2 + m, w / 2 - m, y, y + m), (-w / 2 + m, w / 2 - m, y + h - m, y + h)):
        P.box(c, x0, x1, y0, y1, 0, z)
    P.box(mat, -w / 2 + m, w / 2 - m, y + m, y + h - m, 0, .008, only="f")


@part("picture_landscape", "clutter", mount="wall", tint=("frame",))
@part("picture_landscape_2", "clutter", mount="wall", tint=("frame",), v=1)
@part("picture_landscape_3", "clutter", mount="wall", tint=("frame",), v=2)
def picture_landscape(P, frame="brass", w=1.1, h=.8, y=1.25, v=0):
    """Invented landscape in a gilt frame: sky, hills, water, trees; _2 a shore in the evening, _3 snow on a ridge. The engine takes them in turn."""
    m = .07
    P.panel(frame, -w / 2, w / 2, y, y + h, .035, .025, .02, .035)
    P.box(frame, -w / 2, w / 2, y, y + h, 0, .035, only="lrtb")
    z = .0165
    a, b, q, k = -w / 2 + m, w / 2 - m, y + m, h - 2 * m
    sky = ([(150, 176, 196), (182, 196, 200), (222, 206, 176)], [(92, 98, 132), (188, 122, 106), (232, 176, 112)], [(196, 208, 218), (210, 218, 224), (226, 228, 226)])[v]
    for i in range(3):
        P.poly(sky[i], [(a, q + k * (.85 - .15 * i) if i < 2 else q + k * .45, z), (b, q + k * (.85 - .15 * i) if i < 2 else q + k * .45, z), (b, q + k * (1 - .15 * i), z), (a, q + k * (1 - .15 * i), z)])
    if v == 1:                                              # the sea, a low sun, a spit of land with a boat
        P.poly((74, 92, 120), [(a, q, z + .001), (b, q, z + .001), (b, q + k * .46, z + .001), (a, q + k * .46, z + .001)])
        P.poly((246, 214, 150), [(a + .68 * (b - a) + .06 * math.cos(math.radians(t)), q + k * .56 + .06 * math.sin(math.radians(t)), z + .001) for t in range(0, 360, 45)])
        P.poly((222, 168, 120), [(a + .64 * (b - a), q + k * .10, z + .002), (a + .72 * (b - a), q + k * .10, z + .002), (a + .70 * (b - a), q + k * .44, z + .002), (a + .66 * (b - a), q + k * .44, z + .002)])
        P.shape((52, 50, 58), [(a, q), (a + .5 * (b - a), q), (a + .34 * (b - a), q + k * .16), (a, q + k * .30)], lambda u, v: (u, v, z + .003))
        P.poly((236, 226, 206), [(a + .40 * (b - a), q + k * .36, z + .003), (a + .47 * (b - a), q + k * .36, z + .003), (a + .41 * (b - a), q + k * .62, z + .003)])
        return
    if v == 2:                                              # a ridge under snow, dark woods, a white field
        P.shape((118, 130, 146), [(a, q + k * .38), (b, q + k * .38), (b, q + k * .58), (a + .74 * (b - a), q + k * .80), (a + .52 * (b - a), q + k * .56), (a + .3 * (b - a), q + k * .74), (a, q + k * .5)], lambda u, v: (u, v, z + .001))
        P.shape((240, 242, 242), [(a + .62 * (b - a), q + k * .67), (a + .70 * (b - a), q + k * .70), (a + .78 * (b - a), q + k * .66), (a + .86 * (b - a), q + k * .69), (a + .74 * (b - a), q + k * .80)], lambda u, v: (u, v, z + .002))
        P.poly((58, 76, 74), [(a, q + k * .30, z + .003), (b, q + k * .30, z + .003), (b, q + k * .42, z + .003), (a, q + k * .47, z + .003)])
        P.poly((232, 232, 226), [(a, q, z + .002), (b, q, z + .002), (b, q + k * .33, z + .002), (a, q + k * .33, z + .002)])
        return
    P.shape((112, 128, 136), [(a, q + k * .40), (b, q + k * .40), (b, q + k * .52), (a + .7 * (b - a), q + k * .62), (a + .5 * (b - a), q + k * .53), (a + .25 * (b - a), q + k * .66), (a, q + k * .5)], lambda u, v: (u, v, z + .001))
    P.poly((128, 154, 160), [(a, q + k * .22, z + .001), (b, q + k * .22, z + .001), (b, q + k * .40, z + .001), (a, q + k * .40, z + .001)])
    P.shape((86, 100, 58), [(a, q), (b, q), (b, q + k * .30), (a + .55 * (b - a), q + k * .20), (a, q + k * .32)], lambda u, v: (u, v, z + .002))
    for x, s in ((.16, 1.0), (.26, .7), (.86, .85)):
        x = a + (b - a) * x
        P.poly((58, 72, 44), [(x - .05 * s, q + k * .28, z + .003), (x + .05 * s, q + k * .28, z + .003), (x + .07 * s, q + k * (.28 + .24 * s), z + .003), (x, q + k * (.28 + .42 * s), z + .003), (x - .07 * s, q + k * (.28 + .22 * s), z + .003)])


@part("picture_abstract", "clutter", mount="wall", tint=("frame",))
@part("picture_abstract_2", "clutter", mount="wall", tint=("frame",), v=1)
@part("picture_abstract_3", "clutter", mount="wall", tint=("frame",), v=2)
def picture_abstract(P, frame="black", w=.9, h=.9, y=1.15, v=0):
    """Abstract of coloured blocks in a thin black frame; _2 bands, _3 rounds. The engine takes them in turn."""
    _frame(P, frame, w, h, y, .03, .02)
    a, b, q, r = -w / 2 + .10, w / 2 - .10, y + .10, y + h - .10
    if v == 2:
        for x, t, R, c in ((.36, .60, .30, (62, 104, 116)), (.70, .34, .24, (214, 142, 74)), (.60, .76, .12, (58, 54, 62))):
            z = .0092 + .001 * (R < .3) + .001 * (R < .2)
            P.poly(c, [(a + (b - a) * (x + R * math.cos(math.radians(g))), q + (r - q) * (t + R * math.sin(math.radians(g))), z) for g in range(0, 360, 36)])
        return
    blocks = ((0, 1, .78, 1, (44, 62, 84)), (0, 1, .58, .74, (118, 148, 150)), (0, .7, .42, .54, (224, 202, 158)), (0, 1, .16, .38, (190, 104, 84)), (.3, 1, 0, .12, (86, 62, 66))) if v == 1 else \
        ((0, .55, .45, 1, (196, 88, 62)), (.60, 1, .62, 1, (226, 178, 84)), (.60, 1, .30, .57, (64, 92, 118)), (0, .3, 0, .40, (52, 60, 66)), (.35, 1, 0, .25, (178, 172, 150)), (.35, .55, .30, .40, (108, 136, 118)))
    for x0, x1, y0, y1, c in blocks:
        P.box(c, a + (b - a) * x0, a + (b - a) * x1, q + (r - q) * y0, q + (r - q) * y1, .008, .0092, only="f")


@part("picture_portrait", "clutter", mount="wall", tint=("frame",))
def picture_portrait(P, frame="brass", w=.75, h=.95, y=1.25):
    """Dark old portrait of nobody in particular in a gilt frame."""
    P.panel(frame, -w / 2, w / 2, y, y + h, .04, .03, .024, .045)
    P.box(frame, -w / 2, w / 2, y, y + h, 0, .04, only="lrtb")
    z, m = .017, .077
    P.poly((48, 40, 34), [(-w / 2 + m, y + m, z), (w / 2 - m, y + m, z), (w / 2 - m, y + h - m, z), (-w / 2 + m, y + h - m, z)])
    P.shape((30, 28, 32), [(-.22, y + m), (.22, y + m), (.20, y + .28), (.08, y + .40), (-.08, y + .40), (-.20, y + .28)], lambda u, v: (u, v, z + .001))
    P.poly((222, 214, 200), [(-.045, y + .33, z + .002), (0, y + .26, z + .002), (.045, y + .33, z + .002), (.05, y + .41, z + .002), (-.05, y + .41, z + .002)])
    P.poly((74, 54, 38), [(.095 * math.cos(math.radians(a)), y + .53 + .125 * math.sin(math.radians(a)), z + .003) for a in range(0, 360, 45)])
    P.poly((198, 158, 128), [(.07 * math.cos(math.radians(a)) + .006, y + .505 + .10 * math.sin(math.radians(a)), z + .004) for a in range(0, 360, 45)])


@part("picture_set", "clutter", mount="wall", tint=("frame",))
def picture_set(P, frame="black"):
    """Six small framed prints and photos, hung as a group."""
    R = rng("set")
    for x, y, w, h in ((-.50, 1.45, .30, .40), (-.12, 1.55, .36, .28), (.32, 1.45, .40, .50), (-.12, 1.15, .28, .34), (-.50, 1.13, .24, .26), (.32, 1.10, .30, .28)):
        with P.at(x, y, 0):
            _frame(P, frame, w, h, 0, .022, .016) if P.near else P.box(frame, -w / 2, w / 2, 0, h, 0, .020, only="flr")
            c = R.choice(((120, 132, 140), (170, 150, 120), (98, 114, 96), (150, 120, 112)))
            a, b = w / 2 - .055, h - .055
            if not P.near:
                P.box("paper", -w / 2 + .016, w / 2 - .016, .016, h - .016, .02, .021, only="f")
                P.box(c, -a, a, .055, b, .02, .022, only="f")
                continue
            P.poly(c, [(-a, .055, .0092), (a, .055, .0092), (a, b, .0092), (-a, b, .0092)])
            P.poly(shade(c, .65), [(-a, .055, .0102), (a, .055, .0102), (a, .055 + (b - .055) * R.uniform(.2, .5), .0102), (-a, .055 + (b - .055) * R.uniform(.3, .6), .0102)])


@part("poster", "clutter", mount="wall", tint=("ground",))
@part("poster_2", "clutter", mount="wall", tint=("ground",), v=1)
@part("poster_3", "clutter", mount="wall", tint=("ground",), v=2)
def poster(P, ground="slate_blue", w=.6, h=.9, y=1.05, v=0):
    """Unframed poster: a coloured ground with plain shapes, three kinds. The engine takes them in turn."""
    P.box(ground, -w / 2, w / 2, y, y + h, 0, .010, only="fltr")         # nearer to the wall it flickers from across the room
    if v == 1:                                              # stripes across, a block of lines below
        for i, c in enumerate(((238, 230, 208), (222, 132, 84), (238, 230, 208), (72, 96, 112))):
            P.poly(c, [(-w / 2 + .03, y + .38 + .11 * i, .013), (w / 2 - .03, y + .46 + .11 * i, .013), (w / 2 - .03, y + .52 + .11 * i, .013), (-w / 2 + .03, y + .44 + .11 * i, .013)])
        for i in range(3):
            P.box("paper", -w / 2 + .05, w / 2 - .05 - .1 * i, y + .22 - .05 * i, y + .245 - .05 * i, 0, .013, only="f")
        return
    if v == 2:                                              # a large ring, a word's worth of lines on top
        for i in range(12):
            g, e = math.radians(30 * i), math.radians(30 * i + 30)
            P.poly((240, 226, 190), [(.13 * math.cos(g), y + .36 + .13 * math.sin(g), .013), (.22 * math.cos(g), y + .36 + .22 * math.sin(g), .013), (.22 * math.cos(e), y + .36 + .22 * math.sin(e), .013), (.13 * math.cos(e), y + .36 + .13 * math.sin(e), .013)])
        for i in range(2):
            P.box("paper", -w / 2 + .05 + .08 * i, w / 2 - .05 - .08 * i, y + .78 - .07 * i, y + .815 - .07 * i, 0, .013, only="f")
        return
    P.poly((236, 200, 120), [(.06 + .15 * math.cos(math.radians(a)), y + .58 + .15 * math.sin(math.radians(a)), .013) for a in range(0, 360, 45)])
    P.shape((32, 40, 52), [(-w / 2 + .02, y + .16), (w / 2 - .02, y + .16), (w / 2 - .02, y + .34), (.1, y + .46), (-.05, y + .34), (-.17, y + .52), (-w / 2 + .02, y + .38)], lambda u, v: (u, v, .016))
    for i in range(2):
        P.box("paper", -w / 2 + .05, w / 2 - .05 - .16 * i, y + .09 - .045 * i, y + .11 - .045 * i, 0, .013, only="f")


@part("mirror_wall", "clutter", mount="wall", tint=("frame",))
def mirror_wall(P, frame="brass", w=.7, h=1.0, y=1.1):
    """Mirror in a moulded frame."""
    P.panel(frame, -w / 2, w / 2, y, y + h, .035, .03, .022, .03, c2=None)
    P.box(frame, -w / 2, w / 2, y, y + h, 0, .035, only="lrtb")
    P.box("mirror", -w / 2 + .055, w / 2 - .055, y + .055, y + h - .055, .01, .0145, only="f")


@part("mirror_full", "clutter", mount="wall", tint=("frame",))
def mirror_full(P, frame="oak", w=.45, h=1.6):
    """Full-length mirror on the wall or a door."""
    _frame(P, frame, w, h, .2, .025, .03, "mirror")


# ---- office machines ---------------------------------------------------------------------------------

@part("monitor", "clutter", mount="top")
def monitor(P, w=.54):
    """Desk monitor, asleep."""
    P.bev("black", -.12, .12, 0, .012, -.09, .09, .006, "tv")
    P.box("black", -.025, .025, .012, .25, -.045, -.025)
    P.bev("black", -w / 2, w / 2, .11, .11 + w * .60, -.025, .012, .006, "tvb")
    P.box("screen", -w / 2 + .010, w / 2 - .010, .125, .11 + w * .60 - .010, .012, .0126, only="f")


@part("computer_set", "clutter", mount="top")
def computer_set(P):
    """Monitor, keyboard, mouse: a work place, the user at +z."""
    with P.at(0, 0, -.18):
        monitor(P)
    P.bev("charcoal", -.22, .16, 0, .016, .08, .21, .005, "tv")
    if P.near:
        for i in range(4):
            for j in range(12):
                x, z = -.205 + .0295 * j, .098 + .027 * i
                P.poly("black", [(x, .0168, z + .022), (x + .025, .0168, z + .022), (x + .025, .0168, z), (x, .0168, z)])
    P.bev("black", .21, .27, 0, .03, .10, .20, .012, "tv")


@part("laptop", "clutter", mount="top", tint=("body",))
def laptop(P, body="aluminium", on=True):
    """Open laptop computer."""
    P.box(body, -.16, .16, 0, .012, -.11, .11)
    if P.near:
        P.poly("black", [(-.14, .0126, .02), (.14, .0126, .02), (.14, .0126, -.085), (-.14, .0126, -.085)])
        P.poly(shade(body, .85), [(-.045, .0126, .095), (.045, .0126, .095), (.045, .0126, .035), (-.045, .0126, .035)])
    with P.at(0, .012, -.11, rx=-18):
        P.box(body, -.16, .16, 0, .215, -.007, 0)
        P.box("screen", -.153, .153, .01, .208, 0, .0008, only="f")


@part("printer", "clutter", mount="top")
def printer(P):
    """Desk laser printer."""
    P.bev("pale", -.20, .20, 0, .22, -.18, .18, .012, "tv")
    P.box("charcoal", -.19, .19, .14, .16, .18, .1806, only="f")
    P.box("paper", -.105, .105, .2206, .2218, -.10, .12, only="t")
    P.box("charcoal", -.16, .16, .03, .11, .18, .184, skip="k")
    P.box("screen", .09, .17, .205, .2206, .14, .175, only="t")


@part("copier", "clutter")
def copier(P):
    """Floor-standing copier with paper drawers, a feeder and a tilted panel."""
    P.solid(-.32, .32, 0, 1.15, -.33, .33)
    P.bev("pale", -.30, .30, .04, .84, -.32, .30, .012, "tv")
    P.box("charcoal", -.28, .28, 0, .04, -.28, .28)
    for i in range(4):
        P.box(shade("pale", .92), -.285, .285, .08 + .13 * i, .20 + .13 * i, .30, .312, skip="k")
        P.box("charcoal", -.07, .07, .165 + .13 * i, .185 + .13 * i, .312, .3128, only="f")
    P.box("charcoal", -.28, .28, .62, .74, .30, .301, only="f")
    P.box("paper", -.20, .14, .64, .65, .301, .33)
    P.bev("smoke", -.30, .30, .84, .92, -.32, .28, .01, "")
    P.bev("pale", -.30, .30, .925, 1.05, -.32, .26, .015, "tv")
    P.box("paper", -.22, .12, 1.05, 1.07, -.20, .05)
    with P.at(.18, .92, .30, rx=-55):
        P.box("charcoal", -.13, .13, -.01, .16, -.02, .0)
        P.box("screen", -.10, .10, .02, .13, 0, .001, only="f")


@part("phone", "clutter", mount="top")
def phone(P):
    """Desk telephone."""
    P.ext("black", [(-.10, 0), (.10, 0), (.10, .025), (-.10, .06)], -.10, .10, "x")
    P.box("black", -.095, -.045, .03, .075, -.10, .10)
    with P.at(.03, .043, 0, rx=10):
        P.box("screen", -.045, .06, 0, .003, -.08, -.035, only="t")
        if P.near:
            for i in range(4):
                for j in range(3):
                    P.box("cloth/plain", -.04 + .03 * j, -.02 + .03 * j, 0, .006, -.02 + .025 * i, -.004 + .025 * i, skip="b")


# ---- on tables ---------------------------------------------------------------------------------------

@part("books_pile", "clutter", mount="top", n=5)
@part("books_open", "clutter", mount="top", n=2)
def books_pile(P, n=5):
    """A pile of books; books_open has an open one on top."""
    R = rng("pile", n)
    y = 0
    for i in range(n):
        w, d, t = R.uniform(.075, .10), R.uniform(.11, .135), R.uniform(.018, .04)
        with P.at(R.uniform(-.015, .015), y, R.uniform(-.015, .015), ry=R.uniform(-14, 14)):
            c = shade(R.choice(BOOKS), .95)
            P.box(c, -w, w, 0, .003, -d, d)
            P.box("paper", -w + .004, w - .005, .003, t - .003, -d + .005, d - .005, only="rfk")
            P.box(c, -w, -w + .005, .003, t - .003, -d, d, skip="tb")
            P.box(c, -w, w, t - .003, t, -d, d)
        y += t
    if n < 4:
        with P.at(.02, y, 0, ry=12):
            for s in (-1, 1):
                P.sheet("paper", [[(s * q[0], q[1], .12) for q in (((0, .008), (.05, .022), (.15, .012)) if s > 0 else ((.15, .012), (.05, .022), (0, .008)))], [(s * q[0], q[1], -.12) for q in (((0, .008), (.05, .022), (.15, .012)) if s > 0 else ((.15, .012), (.05, .022), (0, .008)))]])
                P.box(R.choice(BOOKS), *sorted((0, s * .155)), 0, .004, -.125, .125)
                for i in range(6 if P.near else 0):
                    P.poly(shade("paper", .72), [(s * .10 - .04, .0175, .085 - .03 * i), (s * .10 + .035, .0175, .085 - .03 * i), (s * .10 + .035, .0175, .081 - .03 * i), (s * .10 - .04, .0175, .081 - .03 * i)])


@part("papers", "clutter", mount="top")
def papers(P):
    """Loose papers and a pen."""
    R = rng("papers")
    for i in range(4):
        with P.at(R.uniform(-.08, .08), .001 + .0012 * i, R.uniform(-.06, .06), ry=R.uniform(-35, 35)):
            P.poly(shade("paper", 1 - .03 * i), [(-.105, 0, .148), (.105, 0, .148), (.105, 0, -.148), (-.105, 0, -.148)])
            for j in range(6 if P.near and i == 3 else 0):
                P.poly(shade("paper", .7), [(-.08, .0008, -.10 + .035 * j), (.06 + .01 * (j % 3), .0008, -.10 + .035 * j), (.06, .0008, -.105 + .035 * j), (-.08, .0008, -.105 + .035 * j)])
    P.tube("sign_blue", [(.04, .010, .10), (.13, .010, .02)], .0045, 5)


@part("mug", "clutter", mount="top", tint=("body",))
def mug(P, body="white"):
    """Coffee mug, full."""
    P.lathe([body, body, body, body], [(.036, 0), (.041, .012), (.041, .095), (.036, .095), (.036, .075)], n=10)
    P.cyl((62, 38, 26), 0, .078, 0, .0365, .001, 10)
    P.tube(body, [(.038, .078, 0), (.066, .074, 0), (.066, .034, 0), (.038, .024, 0)], .006, 4)


@part("cup_paper", "clutter", mount="top", tint=("sleeve",))
def cup_paper(P, sleeve="tan"):
    """Paper cup with a lid and a sleeve."""
    P.lathe(["paper", sleeve + "/plain" if isinstance(sleeve, str) else sleeve, "paper", "white", "white", "white"], [(.028, 0), (.031, .03), (.037, .078), (.040, .105), (.043, .107), (.040, .122), (0, .122)], n=10)


@part("bottle_water", "clutter", mount="top", tint=("cap",))
def bottle_water(P, cap="sign_blue"):
    """Water bottle."""
    P.lathe(["glass", "water", "water", "glass", "glass", cap, cap], [(.028, 0), (.032, .01), (.032, .07), (.032, .13), (.030, .16), (.012, .19), (.013, .21), (0, .211)], n=8)
    P.cyl("water", 0, .13, 0, .0318, .001, 8)


@part("radio", "clutter", mount="top", tint=("wood",))
def radio(P, wood="walnut"):
    """Table radio with a cloth grille."""
    P.bev(wood, -.16, .16, .01, .19, -.08, .08, .015, "tv")
    P.box("linen", -.14, .02, .03, .17, .08, .081, only="f")
    P.box("cream", .04, .14, .11, .165, .08, .081, only="f")
    P.box("sign_red", .08, .084, .112, .163, .081, .082, only="f")
    for x in (.06, .12):
        P.cyl("brass", x, .06, .08, .016, .015, 8, axis="z")


@part("candle_jar", "clutter", mount="top")
def candle_jar(P):
    """Candle in a glass."""
    P.lathe(["cream", "glass"], [(.035, 0), (.035, .05), (.035, .08)], n=8)
    P.cyl("cream", 0, .05, 0, .034, .001, 8)
    P.lathe("flame", [(.002, .055), (.007, .065), (0, .085)], n=4)


@part("photo_frames", "clutter", mount="top", tint=("frame",))
def photo_frames(P, frame="brass"):
    """Two framed photographs standing on a shelf."""
    for x, a, w, h in ((-.09, 12, .13, .18), (.08, -14, .18, .13)):
        with P.at(x, 0, 0, ry=a, rx=-10):
            _frame(P, frame, w, h, 0, .012, .012, (150, 142, 128))
            P.poly((92, 98, 88), [(-w / 2 + .012, .012, .009), (w / 2 - .012, .012, .009), (w / 2 - .012, h * .45, .009), (-w / 2 + .012, h * .55, .009)])
            P.leg("charcoal", (0, .020, -.06), (0, h * .7, 0), .006)


# ---- on floors ---------------------------------------------------------------------------------------

@part("backpack", "clutter", tint=("body",))
def backpack(P, body="navy"):
    """Backpack leaning back."""
    with P.at(0, 0, 0, rx=-10):
        P.cushion(body, -.16, .16, .0, .42, -.09, .09, .05, .02)
        P.cushion(shade(body, .85), -.12, .12, .04, .22, .085, .14, .025, 0)
        P.tube("black", [(-.03, .43, -.02), (-.03, .48, -.02), (.03, .48, -.02), (.03, .43, -.02)], .007, 4)
        for x in (-.07, .07):
            P.tube(shade(body, .7), [(x, .38, -.09), (x * 1.3, .26, -.15), (x, .06, -.09)], (.05, .012))


@part("shoes", "clutter", tint=("leather",))
def shoes(P, leather="leather"):
    """Pair of shoes."""
    for s in (-1, 1):
        with P.at(s * .065, 0, 0, ry=s * 7):
            P.ext("black", [(-.035, -.13), (.035, -.13), (.045, .06), (.03, .14), (-.03, .14), (-.045, .06)][::-1], 0, .018, "y")
            P.ext(leather, [(-.125, .018), (.135, .018), (.13, .045), (.06, .06), (-.02, .10), (-.12, .095)], -.032, .032, "x")
            P.poly("black", [(-.022, .1005, -.03), (.022, .1005, -.03), (.022, .0985, -.105), (-.022, .0985, -.105)])


@part("laundry_basket", "clutter", tint=("body",))
def laundry_basket(P, body="linen"):
    """Laundry basket heaped with clothes."""
    P.lathe(body, [(.17, 0), (.22, .30), (.232, .31), (.215, .315), (.205, .27)], n=12)
    P.cyl("cloth", 0, .272, 0, .21, .001, 12)
    if P.near:
        for i in range(12):
            a = math.radians(30 * i + 15)
            for y in (.08, .16, .24):
                r = .17 + .05 * y / .30
                with P.at(r * math.cos(a) * .968, y, r * math.sin(a) * .968, ry=90 - math.degrees(a)):
                    P.poly(shade(body, .55), [(-.022, -.022, .002), (.022, -.022, .002), (.022, .022, .004), (-.022, .022, .004)])
    R = rng("wash")
    for i, c in enumerate(("navy", "white/fabric", "red", "cloth", "teal")):
        a = 72 * i
        P.ball(c, .09 * math.cos(math.radians(a)), .32, .09 * math.sin(math.radians(a)), R.uniform(.09, .12), 7, .6)


@part("box_carton", "clutter", tint=("card",), w=.4)
@part("box_carton_small", "clutter", tint=("card",), w=.28)
def box_carton(P, card=(186, 148, 104), w=.4):
    """Closed cardboard box with tape."""
    h, d = w * .7, w * .75
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box(card, -w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box(shade(card, 1.2), -w / 2 - .0008, w / 2 + .0008, h - .06, h + .0008, -.025, .025, only="tlr")
    P.box("paper", -w * .3, -w * .02, h * .45, h * .8, d / 2, d / 2 + .0008, only="f")


@part("parcels", "clutter")
def parcels(P):
    """Heap of parcels for a mail room or a lobby."""
    P.solid(-.45, .45, 0, .6, -.3, .3)
    for x, y, z, a, w in ((-.2, 0, 0, 5, .5), (.27, 0, .02, -8, .4), (-.16, .35, 0, -12, .34), (.24, .28, .0, 20, .26)):
        with P.at(x, y, z, ry=a):
            box_carton(P, shade((186, 148, 104), .88 + .1 * (x > 0)), w)
    P.solids = P.solids[:1]


@part("stepladder", "clutter", tint=("metal",))
def stepladder(P, metal="aluminium"):
    """Folding stepladder."""
    P.solid(-.24, .24, 0, 1.3, -.40, .30)
    for s in (-1, 1):
        P.tube(metal, [(s * .24, 0, .30), (s * .19, 1.30, -.02)], (.022, .055))
        P.tube(metal, [(s * .23, 0, -.42), (s * .19, 1.26, -.06)], (.020, .035))
    for i in range(1, 5):
        y = .26 * i
        P.box(metal, -.24 + .010 * i, .24 - .010 * i, y - .02, y, .25 - .064 * i, .33 - .064 * i)
    P.bev("sign_red", -.21, .21, 1.29, 1.33, -.10, .08, .008)


@part("mop_bucket", "clutter")
def mop_bucket(P):
    """Janitor's yellow bucket on wheels with a mop in the wringer."""
    P.solid(-.2, .2, 0, .8, -.3, .3)
    y = "sign_yellow"
    P.box(y, -.17, .17, .08, .42, -.28, .24, skip="t")
    P.ring(y, (-.185, .185, -.295, .255), (-.155, .155, -.265, .225), .42)
    P.well(y, -.155, .155, -.265, .225, .42, .09, .004, None, (120, 124, 120))
    for sx in (-1, 1):
        for z in (-.22, .18):
            P.cyl("black", sx * .15 - .012, .04, z, .04, .024, 8, axis="x", caps="01")
    P.box(y, -.15, .15, .30, .66, -.27, -.07)
    P.tube("steel", [(.15, .60, -.17), (.20, .62, -.17), (.20, 1.0, -.10)], .010, 5)
    P.tube("oak_light", [(0, .55, -.15), (.05, 1.45, -.38)], .012, 6)


@part("broom_set", "clutter", mount="wall")
def broom_set(P):
    """Broom and dustpan leaning on a wall."""
    P.tube("oak_light", [(-.1, .16, .22), (-.1, 1.35, .02)], .011, 6)
    with P.at(-.1, 0, .22, rx=-9):
        P.box("sign_red", -.15, .15, .12, .17, -.025, .025)
        P.ext((206, 182, 130), [(-.15, .12), (.15, .12), (.18, 0), (-.18, 0)], -.02, .02, "z")
    P.ext("sign_blue", [(.12, 0), (.34, 0), (.34, .22), (.12, .22)], .02, .05, "z")
    P.tube("sign_blue", [(.23, .22, .035), (.23, .75, .02)], .012, 5)


@part("ironing_board", "clutter")
def ironing_board(P):
    """Ironing board with an iron on it."""
    P.solid(-.62, .62, 0, .9, -.17, .17)
    o = [(-.62, -.13), (.30, -.18), (.52, -.12), (.62, 0), (.52, .12), (.30, .18), (-.62, .13)]
    P.ext("slate_blue/fabric", [(x, z) for x, z in o], .86, .885, "y")
    for s in (-1, 1):
        P.tube("steel", [(-.48, .012, s * .16), (.30, .86, s * .04)], .012, 5)
        P.tube("steel", [(.42, .012, s * .16), (-.36, .86, s * .05)], .012, 5)
    for x in (-.48, .42):
        P.tube("steel", [(x, .012, -.17), (x, .012, .17)], .012, 5)
    P.ext("chrome", [(-.42, .885), (-.18, .885), (-.24, .92), (-.42, .92)], -.05, .05, "z")
    P.ext("sign_blue", [(-.42, .92), (-.24, .92), (-.28, .97), (-.42, .965)], -.045, .045, "z")
    P.tube("sign_blue", [(-.40, .965, 0), (-.40, 1.02, 0), (-.29, 1.02, 0), (-.28, .97, 0)], .012, 5)


@part("water_cooler", "clutter")
def water_cooler(P):
    """Office water cooler with its bottle."""
    P.solid(-.17, .17, 0, 1.4, -.17, .17)
    P.bev("white", -.16, .16, .02, 1.0, -.16, .16, .015, "tv")
    P.box("charcoal", -.12, .12, .72, .90, .16, .161, only="f")
    P.box("pale", -.12, .12, .68, .70, .16, .24)
    for x, c in ((-.05, "sign_blue"), (.05, "sign_red")):
        P.box("white", x - .014, x + .014, .80, .85, .16, .20)
        P.box(c, x - .014, x + .014, .85, .868, .16, .21)
    P.lathe(["water", "water", "water", "glass", "glass"], [(.04, 1.0), (.13, 1.06), (.135, 1.12), (.135, 1.25), (.135, 1.34), (0, 1.38)], n=12)
    P.cyl("water", 0, 1.249, 0, .1345, .001, 12)


@part("mailboxes", "clutter", mount="wall", tint=("metal",))
def mailboxes(P, metal="brass", cols=8, rows=5):
    """Wall of lobby mailboxes with locks and blank label holders."""
    w, h, y0 = .15 * cols, .13 * rows, .75
    P.solid(-w / 2, w / 2, .75, 1.5, 0, .12)
    P.box(shade(metal, .6), -w / 2 - .03, w / 2 + .03, y0 - .03, y0 + h + .03, 0, .10)
    for i in range(cols):
        for j in range(rows):
            x, y = -w / 2 + .15 * i, y0 + .13 * j
            if not P.near:
                continue
            P.box(shade(metal, .95 + .05 * ((i + j) % 2)), x + .003, x + .147, y + .003, y + .127, .10, .106, skip="k")
            P.box("charcoal", x + .118, x + .130, y + .058, y + .070, .106, .107, only="f")
            P.box("paper", x + .03, x + .10, y + .092, y + .110, .106, .107, only="f")
    if not P.near:
        for i in range(cols):
            P.box(shade(metal, .95 + .05 * (i % 2)), -w / 2 + .15 * i + .008, -w / 2 + .15 * i + .142, y0, y0 + h, .10, .104, only="f")


@part("parcel_lockers", "clutter", mount="wall", tint=("metal",))
def parcel_lockers(P, metal="slate_blue/plain", w=1.8, h=1.9):
    """Bank of parcel lockers with a screen in the middle."""
    P.solid(-w / 2, w / 2, 0, h, 0, .5)
    P.box("charcoal", -w / 2, w / 2, 0, h, 0, .48)
    rows = {0: (.35, .35, .5, .6), 1: (.6, .35, .35, .5), 3: (.5, .5, .35, .45)}
    for i in range(4):
        x0 = -w / 2 + .45 * i + .006
        y = .06
        for k in rows.get(i, (.9,)):
            P.box(metal, x0, x0 + .438, y + .004, y + k - .004, .48, .50, skip="k")
            P.box("black", x0 + .39, x0 + .41, y + k / 2 - .03, y + k / 2 + .03, .50, .503, skip="k")
            y += k
        if i == 2:
            P.box("pale", x0, x0 + .438, .964, h - .04, .48, .50, skip="k")
            P.box("screen", x0 + .08, x0 + .36, 1.25, 1.62, .50, .505, skip="k")
            P.box("black", x0 + .14, x0 + .30, 1.08, 1.16, .50, .503, skip="k")


@part("guitar", "clutter", tint=("wood",))
def guitar(P, wood="cherry"):
    """Acoustic guitar on a stand."""
    P.solid(-.2, .2, 0, 1.0, -.15, .15)
    for s in (-1, 1):
        P.tube("black", [(s * .16, 0, .12), (s * .05, .28, -.04), (0, .5, -.09)], .008, 4)
        P.tube("black", [(s * .06, .16, .0), (s * .07, .13, .12)], .007, 4)
    P.tube("black", [(0, 0, -.18), (0, .5, -.09)], .008, 4)
    with P.at(0, .14, .06, rx=-12):
        half = [(.02, 0), (.13, .015), (.185, .09), (.19, .17), (.15, .25), (.115, .30), (.125, .37), (.13, .42), (.09, .47), (.03, .485)]
        o = half + [(-x, y) for x, y in reversed(half)]
        P.ext(wood, o, -.05, .04, "z", caps="0")
        P.shape((214, 168, 104), o, lambda x, y: (x, y, .04))
        P.shape("black", [(.045 * math.cos(2 * math.pi * i / 10), .335 + .045 * math.sin(2 * math.pi * i / 10)) for i in range(10)], lambda x, y: (x, y, .0412))
        P.box("ebony", -.07, .07, .15, .175, .04, .05)
        P.box("ebony", -.025, .025, .375, .84, .035, .055)
        P.ext(wood, [(-.028, .84), (.028, .84), (.036, .99), (-.036, .99)], .012, .034, "z")
        for i in range(6 if P.near else 0):
            for s in (-1, 1):
                if i < 3:
                    P.box("chrome", *sorted((s * .034, s * .055)), .865 + .04 * i, .88 + .04 * i, .018, .028)
            x = -.0175 + .007 * i
            P.box("chrome", x - .0006, x + .0006, .165, .85, .0565, .0575, only="f")


@part("umbrella", "clutter", mount="wall", tint=("cloth",))
def umbrella(P, cloth="black"):
    """Closed umbrella leaning in a corner."""
    P.tube("steel", [(0, .0, .14), (0, .86, .02)], .005, 4)
    with P.at(0, .06, .132, rx=-8):
        P.lathe(cloth, [(.008, 0), (.032, .10), (.036, .55), (.012, .66)], n=6)
    P.tube("oak_dark", [(0, .74, .037), (0, .88, .017), (0, .91, .035), (0, .90, .06), (0, .87, .065)], .010, 5)


@part("fan_floor", "clutter")
def fan_floor(P):
    """Standing fan."""
    P.solid(-.2, .2, 0, 1.2, -.2, .2)
    P.lathe("white", [(.20, 0), (.20, .02), (.03, .04), (.016, .05), (.016, 1.0)], n=12)
    P.cyl("white", 0, 1.08, -.13, .06, .14, 10, axis="z", caps="01")
    for z in (.02, .12) if P.near else (.07,):
        for r in (.20, .13, .07) if P.near else (.20,):
            k = 16 if P.near else 8
            P.tube("chrome", [(r * math.cos(2 * math.pi * i / k), 1.08 + r * math.sin(2 * math.pi * i / k), z) for i in range(k)], .0035 if P.near else .012, 3, closed=True)
        for a in range(0, 180, 30) if P.near else ():
            c, s = math.cos(math.radians(a)) * .2, math.sin(math.radians(a)) * .2
            P.tube("chrome", [(-c, 1.08 - s, z), (c, 1.08 + s, z)], .002, 3, caps=False)
    for a in (0, 120, 240):
        with P.at(0, 1.08, .07, rz=a):
            P.poly("slate_blue/plain", [(-.02, .02, -.01), (.03, .02, .01), (.08, .17, .012), (.0, .185, -.012)], two=True)


parts = family(__name__)
