"""What only the restaurants east of the river bridge need (food_east.py): counters of their trade (sushi, oysters on ice,
pizza, bowls put together before you, skewers over charcoal), what stands on the tables, ovens and pans, lamps and what
hangs on the walls. Drawn like the parts in kit/ (see kit/_draw.py); every name starts with east_. Shapes of our own, no
brands, no words; menus are blank bars. All sizes ESTIMATE from ordinary furniture."""
import math

from .kit import _draw as kit
from .kit._draw import arc, lit, mix, part, rng, shade, sign
from .kit.food import bottle, guard, pan

RAW = [(226, 120, 84), (196, 62, 62), (240, 196, 176), (232, 226, 210), (236, 168, 120)]
LEAVES, LEMON, RICE, CRUST, FRIED = (98, 142, 62), (240, 214, 92), (240, 234, 214), (206, 154, 88), (190, 120, 52)
CHEESE, TOMATO, BROWN, ICE = (240, 206, 116), (190, 58, 40), (112, 68, 40), (222, 232, 236)


def disc(P, c, x, y, z, r, n=12):
    P.poly(c, [(x + r * math.cos(2 * math.pi * k / n), y, z - r * math.sin(2 * math.pi * k / n)) for k in range(n)])


def base(P, front, w, d, h, slats=0, z1=None):
    """The body of a counter: a dark foot, the front to the guests (boards, or slats), open at the back."""
    z1 = d / 2 if z1 is None else z1
    P.box("black", -w / 2, w / 2, 0, .1, z1 - .08, z1 - .06, only="f")
    P.box(front, -w / 2, w / 2, .1, h, -d / 2, z1, skip="btk")
    P.box("stainless", -w / 2, w / 2, .1, h, -d / 2, -d / 2 + .01, only="k")
    n = round(w / slats) if slats and P.near else 0
    for i in range(n):
        x = -w / 2 + w * (i + .5) / n
        P.box(shade(front, .82 if i % 2 else 1.06), x - slats * .34, x + slats * .34, .1, h, z1, z1 + .016, skip="bk")


def torus(P, c, x, y, z, r, t, top=None, n=9, m=5):
    """A ring that lies flat; top: its upper half in another colour."""
    if not P.near:
        return P.lathe([c, top or c], [(r + t, y), (r + t * .5, y + 2 * t), (0, y + 2 * t)], x, 0, z, n=6)
    at = lambda i, j: (lambda a, b: (x + (r + t * math.cos(b)) * math.cos(a), y + t + t * .85 * math.sin(b), z - (r + t * math.cos(b)) * math.sin(a)))(2 * math.pi * i / n, 2 * math.pi * j / m)
    for i in range(n):
        for j in range(m):
            b = 2 * math.pi * (j + .5) / m
            if math.sin(b) > -.8:
                P.poly(top if top and math.sin(b) > .3 else c, [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)])


# ---- sushi ------------------------------------------------------------------------------------------------

@part("east_sushi_bar", "east", tint=("front", "top"))
def sushi_bar(P, front="oak_light", top="oak", w=1.2, d=.95):
    """1.2 m of sushi bar, to set end to end: guests on stools at +z before a glass case of fish, the cook at -z."""
    P.solid(-w / 2, w / 2, 0, 1.06, -d / 2, d / 2 - .22)
    P.solid(-w / 2, w / 2, .9, 1.06, d / 2 - .22, d / 2)
    base(P, front, w, d, .88, .075, d / 2 - .24)
    P.box(front, -w / 2, w / 2, .88, 1.02, d / 2 - .53, d / 2 - .24, skip="bt")
    P.bev(top, -w / 2, w / 2, 1.02, 1.06, d / 2 - .52, d / 2, .006, "", skip="")
    P.box("stainless", -w / 2, w / 2, .88, .90, -d / 2, d / 2 - .5, skip="lrb")
    P.box("maple", -.42, .12, .90, .93, -d / 2 + .04, -d / 2 + .34, skip="b")
    z0, z1 = -.10, d / 2 - .53                                 # the case
    P.box("stainless", -w / 2, w / 2, .90, 1.0, z0, z1, skip="b")
    P.box("glass", -w / 2 + .01, w / 2 - .01, 1.0, 1.24, z1 - .01, z1, skip="b")
    P.box("glass", -w / 2 + .01, w / 2 - .01, 1.24, 1.25, z0, z1, skip="b")
    P.box("tube", -w / 2 + .03, w / 2 - .03, 1.225, 1.238, z0 + .01, z0 + .03, skip="t")
    R = rng("sushi")
    for i in range(6 if P.near else 3):
        n = 6 if P.near else 3
        x0 = -w / 2 + .05 + (w - .1) * i / n
        P.box("leaf", x0, x0 + (w - .1) / n - .01, 1.0, 1.006, z0 + .03, z1 - .03, skip="b")
        c = RAW[i % 5]
        for k in range(3 if P.near else 1):
            a = x0 + .012 + .052 * k
            P.bev(shade(c, R.uniform(.9, 1.08)), a, a + .046, 1.006, 1.05, z0 + .05, z1 - .05, .012, "t", skip="b")
    P.lamp(0, 1.4, .1, .25, "bulb")


@part("east_sushi", "east", mount="top")
def sushi(P):
    """A wooden block with six pieces of fish on rice and a roll, soy in a dish, chopsticks."""
    P.box("oak_light", -.15, .15, .02, .04, -.08, .08)
    for x in (-.11, .11):
        P.box("oak", x - .015, x + .015, 0, .02, -.07, .07, skip="bt")
    for i in range(5):
        x, c = -.115 + .045 * i, RAW[i % 5]
        P.box(RICE, x - .014, x + .014, .04, .058, -.055, .0, skip="b")
        P.bev(c, x - .016, x + .016, .058, .068, -.062, .006, .005, "t", skip="b") if P.near else P.box(c, x - .016, x + .016, .058, .068, -.062, .006, skip="b")
    for i in range(6 if P.near else 0):
        x = -.115 + .038 * i
        P.cyl((40, 52, 44), x, .04, .045, .017, .028, 7, caps="")
        disc(P, RICE, x, .068, .045, .017, 7), disc(P, RAW[1], x, .0685, .045, .007, 5)
    P.ball((150, 186, 96), .128, .045, -.04, .013, 5, .7) if P.near else None
    P.lathe(["porcelain", "porcelain", (52, 32, 24)], [(.028, 0), (.042, .02), (.036, .018), (0, .016)], .21, 0, -.03, n=9)
    for z in (.105, .118):
        P.box("mahogany", -.11, .12, .004, .011, z, z + .007)


@part("east_sake", "east", mount="wall", tint=("wood",))
def sake(P, wood="oak_light", w=1.2):
    """Two wall shelves with tall bottles and small cups."""
    R = rng("sake")
    cs = [(58, 84, 60), (74, 52, 36), (206, 214, 208), (46, 62, 92), (128, 84, 44)]
    for j, y in enumerate((1.35, 1.78)):
        P.box(wood, -w / 2, w / 2, y - .03, y, 0, .22, skip="k")
        n = 9 if P.near else 5
        for i in range(n):
            x = -w / 2 + .07 + (w - .14) * i / (n - 1)
            if j == 0 and i % 4 == 3 and P.near:
                for q in range(3):
                    P.lathe(((92, 130, 158), "white")[q % 2], [(.022, y + .05 * q), (.03, y + .05 * q + .045), (0, y + .05 * q + .04)], x, 0, .1, n=7)
            else:
                bottle(P, x, y, .12, R.choice(cs), R.uniform(.28, .36), .038, R.choice(("paper", "cream", (176, 54, 46))), 6)


@part("east_noren", "east", mount="ceiling", tint=("cloth",), w=1.8, drop=.9)
@part("east_noren_low", "east", mount="ceiling", tint=("cloth",), w=1.8, drop=1.5)
def noren(P, cloth="navy", w=1.8, drop=.9, h=.55):
    """A short split curtain on a bamboo pole, hung over a counter."""
    P.tube("oak_light", [(-w / 2 - .08, -drop, 0), (w / 2 + .08, -drop, 0)], .014, 6)
    for x in (-w / 2 + .1, w / 2 - .1):
        P.tube("black", [(x, 0, 0), (x, -drop, 0)], .004, 3, caps=False)
    n = round(w / .45)
    for i in range(n):
        a, b = -w / 2 + w * i / n + .008, -w / 2 + w * (i + 1) / n - .008
        z = .025 if i % 2 else -.015
        P.poly(cloth, [(a, -drop - h, z), (b, -drop - h, z * .4), (b, -drop, 0), (a, -drop, 0)], two=True)
        if P.near:
            x, y = (a + b) / 2, -drop - h * .52
            for s in (1, -1):
                P.shape("offwhite/plain", arc(x, y, .075, 0, 330, 10), lambda p, q, s=s: (p, q, z * .75 + s * .012), two=False) if s > 0 else P.poly("offwhite/plain", [(x + .06, y - .02, z * .6 - .014), (x - .06, y - .02, z * .6 - .014), (x - .06, y + .02, z * .6 - .014), (x + .06, y + .02, z * .6 - .014)])


@part("east_slips", "east", mount="wall", tint=("wood",))
def slips(P, wood="oak_light", w=2.4, y=1.92):
    """The day's dishes on wooden slips in a row under a rail; the writing is a few strokes that say nothing."""
    R = rng("slips")
    P.box("oak_dark", -w / 2, w / 2, y + .44, y + .48, 0, .03, skip="k")
    n = 16
    for i in range(n):
        x = -w / 2 + .08 + (w - .16) * i / (n - 1)
        P.box(shade(wood, R.uniform(.94, 1.08)), x - .045, x + .045, y, y + .43, .004, .016, skip="k")
        for k in range(R.randint(3, 5) if P.near else 0):
            q = y + .37 - .075 * k
            P.box("black", x - .022, x + .022, q, q + .009, .016, .0168, only="f")
            P.box("black", x - .005 + R.uniform(-.012, .012), x + .004 + R.uniform(-.012, .012) + .006, q - .03, q + .03, .016, .0168, only="f")


# ---- skewers ------------------------------------------------------------------------------------------------

@part("east_robata", "east", tint=("front", "top"))
def robata(P, front="oak_dark", top="oak", w=1.2, d=.95):
    """1.2 m of counter round a charcoal grill: skewers over the coals behind a pane, guests on stools at +z."""
    P.solid(-w / 2, w / 2, 0, 1.06, -d / 2, d / 2 - .22)
    P.solid(-w / 2, w / 2, .9, 1.06, d / 2 - .22, d / 2)
    base(P, front, w, d, .88, .12, d / 2 - .24)
    P.box(front, -w / 2, w / 2, .88, 1.02, d / 2 - .45, d / 2 - .24, skip="bt")
    P.bev(top, -w / 2, w / 2, 1.02, 1.06, d / 2 - .45, d / 2, .006, "", skip="")
    P.box("stainless", -w / 2, w / 2, .88, .90, -d / 2, d / 2 - .44, skip="lrb")
    P.ring("iron", (-w / 2 + .06, w / 2 - .06, -.38, -.06), (-w / 2 + .1, w / 2 - .1, -.34, -.10), .98)
    P.box("iron", -w / 2 + .06, w / 2 - .06, .90, .98, -.38, -.06, skip="tb")
    R = rng("coals")
    for i in range(9 if P.near else 3):
        n = 9 if P.near else 3
        a = -w / 2 + .1 + (w - .2) * i / n
        P.box(lit(R.choice(((236, 92, 40), (150, 48, 30), (246, 140, 60)))), a, a + (w - .2) / n, .93, .94, -.34, -.10, only="t")
    for i in range(12 if P.near else 5):
        x = -w / 2 + .14 + (w - .28) * i / (11 if P.near else 4)
        P.box("oak_light", x - .003, x + .003, .985, .991, -.42, -.03)
        for k in range(3 if P.near else 1):
            z = -.29 + .075 * k
            P.box(((150, 84, 44), (112, 60, 34), LEAVES)[(i + k * 2) % 3], x - .016, x + .016, .98, 1.004, z - .03, z + (.03 if P.near else .16), skip="b")
    P.box("glass", -w / 2 + .01, w / 2 - .01, 1.06, 1.34, .04, .05, skip="b")
    P.lamp(0, 1.15, -.2, .5, (255, 150, 80))


@part("east_skewers", "east", mount="top")
def skewers(P):
    """A plate of skewers, a flask and two small cups."""
    P.box((70, 78, 84), -.13, .10, 0, .014, -.07, .07)
    for k in range(4):
        z = -.05 + .032 * k
        P.box("oak_light", -.12, .13, .02, .024, z, z + .004)
        for i in range(4 if P.near else 1):
            P.box(((150, 84, 44), (120, 66, 36), LEAVES)[(i + k) % 3], -.10 + .045 * i, -.062 + .045 * i + (0 if P.near else .13), .014, .034, z - .010, z + .014, skip="b")
    P.lathe((92, 130, 158), [(.030, 0), (.036, .05), (.030, .09), (.014, .115), (.022, .14), (0, .135)], .18, 0, -.05, n=9)
    for x, z in ((.17, .05), (.23, .02)):
        P.lathe(["white", ICE], [(.016, 0), (.022, .032), (0, .028)], x, 0, z, n=7)


# ---- oysters ------------------------------------------------------------------------------------------------

def _oyster(P, x, y, z, a, s=1.0):
    with P.at(x, y, z, ry=a, s=s):
        o = [(-.045, 0, 0), (-.02, 0, .024), (.025, 0, .027), (.048, 0, .006), (.03, 0, -.022), (-.018, 0, -.022)]
        P.poly((112, 114, 112), [(p[0] * 1.12, .006, p[2] * 1.12) for p in o])
        P.poly((228, 224, 214), [(p[0], .010, p[2]) for p in o])
        P.poly((184, 176, 158), [(p[0] * .55, .013, p[2] * .55) for p in o]) if P.near else None


@part("east_raw_bar", "east", tint=("front", "top"))
def raw_bar(P, front="white", top="marble", w=1.2, d=.95):
    """1.2 m of oyster bar: a bed of ice with shells, lemons and a lobster behind low glass, a marble ledge for guests at +z."""
    P.solid(-w / 2, w / 2, 0, 1.06, -d / 2, d / 2 - .2)
    P.solid(-w / 2, w / 2, .9, 1.06, d / 2 - .2, d / 2)
    base(P, front, w, d, .86, 0, d / 2 - .22)
    P.box(front, -w / 2, w / 2, .86, 1.01, d / 2 - .45, d / 2 - .22, skip="bt")
    n = 8 if P.near else 0
    for i in range(1, n):                                      # tiles
        x = -w / 2 + w * i / n
        P.box("pale", x - .002, x + .002, .1, 1.01, d / 2 - .22, d / 2 - .2192, only="f")
    for j in range(1, 10 if P.near else 0):
        P.box("pale", -w / 2, w / 2, .1 + .091 * j - .002, .1 + .091 * j + .002, d / 2 - .22, d / 2 - .2192, only="f")
    P.tube("brass", [(-w / 2, .2, d / 2 - .1), (w / 2, .2, d / 2 - .1)], .018, 6, caps=False)
    P.bev(top, -w / 2, w / 2, 1.01, 1.06, d / 2 - .46, d / 2, .008, "", skip="")
    P.box("stainless", -w / 2, w / 2, .86, 1.0, -d / 2 + .004, d / 2 - .45, skip="tb")
    P.poly(ICE, [(-w / 2, 1.06, .01), (w / 2, 1.06, .01), (w / 2, .97, -d / 2 + .04), (-w / 2, .97, -d / 2 + .04)][::-1])
    P.poly(ICE, [(-w / 2, 1.08, .0), (w / 2, 1.08, .0), (w / 2, .98, -d / 2 + .03), (-w / 2, .98, -d / 2 + .03)])
    R = rng("oysters")
    y = lambda z: 1.08 + (z) * .222 + .004
    for j in range(4 if P.near else 2):
        for i in range(8 if P.near else 4):
            m = 8 if P.near else 4
            z = -.06 - (.10 if P.near else .2) * j
            _oyster(P, -w / 2 + .07 + (w - .4) * (i + .5) / m, y(z), z, R.uniform(60, 120), 1.0 if P.near else 1.7)
    for k in range(6 if P.near else 2):
        P.ball(LEMON, .37 + .06 * (k % 3), y(-.08) + .02, -.05 - .06 * (k // 3), .028, 6)
    with P.at(.46, y(-.30) + .02, -.29, ry=80):                 # the lobster
        c = (176, 52, 38)
        P.bev(c, -.10, .06, 0, .05, -.03, .03, .014, "tv")
        for k in range(4 if P.near else 0):
            P.box(shade(c, .85), -.16 - .03 * k + .03, -.135 - .03 * k + .03, 0, .04 - .005 * k, -.026, .026)
        for s in (-1, 1):
            P.tube(c, [(.05, .02, s * .02), (.10, .025, s * .07), (.15, .02, s * .05)], [.010, .012, .018], 5)
    P.box("glass", -w / 2 + .01, w / 2 - .01, 1.06, 1.26, .015, .025, skip="b")
    P.lamp(0, 1.5, 0, .25, "tube")


@part("east_oysters", "east", mount="top")
def oysters(P):
    """A round tray of ice on a low stand, a dozen on the half shell, lemon, a small pot of sauce."""
    P.lathe("stainless", [(.10, 0), (.02, .02), (.02, .07), (.10, .085)], n=9)
    P.lathe(["stainless", "stainless", ICE], [(.17, .085), (.185, .11), (.175, .105), (0, .112)], n=14)
    for k in range(9 if P.near else 5):
        a = 40 * k if P.near else 72 * k
        _oyster(P, .115 * math.cos(math.radians(a)), .112, .115 * math.sin(math.radians(a)), -a, .85 if P.near else 1.3)
    P.lathe(["stainless", TOMATO], [(.03, .11), (.03, .135), (0, .13)], .02, 0, .015, n=8)
    for x, z in ((-.045, -.01), (-.01, -.05)):
        P.ball(LEMON, x, .125, z, .022, 6)


# ---- pizza ------------------------------------------------------------------------------------------------

def _pizza(P, x, y, z, r, key, cut=False):
    n = 14 if P.near else 9
    P.lathe([CRUST, CRUST, CHEESE], [(r, y), (r, y + .018), (r * .9, y + .012), (0, y + .012)], x, 0, z, n=n)
    R = rng("pizza", key)
    kind = R.choice(((168, 44, 36), (168, 44, 36), LEAVES, (232, 226, 210)))
    for k in range((9 if P.near else 4) if key % 4 else 0):
        a, q = k * 2.4, r * .8 * math.sqrt((k + .5) / 9)
        disc(P, kind, x + q * math.cos(a), y + .0145, z + q * math.sin(a), r * .11 if P.near else r * .18, 7)
    if P.near:
        for a in range(0, 180, 45):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            t = .0022
            P.poly(shade(CRUST, .7), [(x - r * .93 * c - t * s, y + .0155, z + r * .93 * s - t * c), (x - r * .93 * c + t * s, y + .0155, z + r * .93 * s + t * c), (x + r * .93 * c + t * s, y + .0155, z - r * .93 * s + t * c), (x + r * .93 * c - t * s, y + .0155, z - r * .93 * s - t * c)])


@part("east_pizza_case", "east", tint=("front",))
def pizza_case(P, front="red/plain", w=1.2, d=.8, h=1.3):
    """1.2 m of counter with whole pizzas on two levels behind glass, warm lamps over them; guests at +z."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    base(P, front, w, d, .82, .3)
    P.box("stainless", -w / 2, w / 2, .82, .86, -d / 2 - .005, d / 2 + .01, skip="b")
    P.box("glass", -w / 2, w / 2, 1.08, 1.09, -d / 2 + .06, d / 2 - .12, skip="lrk")
    P.poly("glass", [(-w / 2, .86, d / 2 - .01), (w / 2, .86, d / 2 - .01), (w / 2, h, d / 2 - .14), (-w / 2, h, d / 2 - .14)])
    P.box("stainless", -w / 2, w / 2, h, h + .04, -d / 2, d / 2 - .12, skip="")
    for x in (-w / 2, w / 2 - .02):
        P.box("stainless", x, x + .02, .86, h, -d / 2, -d / 2 + .03)
        P.poly("glass", [(x + .01, .86, d / 2 - .02), (x + .01, .86, -d / 2), (x + .01, h, -d / 2), (x + .01, h, d / 2 - .15)], two=True)
    for y in (1.07, h - .004):
        P.box(lit((255, 196, 120)), -w / 2 + .06, w / 2 - .06, y - .008, y, -.03, .02, skip="t")
    k = 0
    for y in (.862, 1.092):
        for x in (-.29, .29):
            P.cyl("iron", x, y, 0, .255, .008, 14, caps="1")
            _pizza(P, x, y + .008, 0, .235, k)
            k += 1
    P.lamp(0, 1.2, .1, .4, (255, 196, 130))


@part("east_pizza", "east", mount="top")
def pizza(P):
    """A whole pizza on a wire stand, a shaker and a stack of plates."""
    for a in (0, 120, 240):
        P.tube("chrome", [(.12 * math.cos(math.radians(a)), 0, .12 * math.sin(math.radians(a))), (.14 * math.cos(math.radians(a)), .13, .14 * math.sin(math.radians(a)))], .005, 4)
    P.cyl("aluminium", 0, .13, 0, .20, .006, 14, caps="1")
    _pizza(P, 0, .136, 0, .185, 1)
    P.lathe(["glass", (220, 206, 160), "steel", "steel"], [(.022, 0), (.024, .06), (.024, .08), (.018, .10), (0, .10)], .26, 0, .05, n=8)
    P.cyl("porcelain", -.02, 0, .02, .09, .03, 10)


@part("east_slice", "east", mount="top")
def slice_(P):
    """A slice on a paper plate, a paper cup with a straw."""
    P.lathe("paper", [(.09, 0), (.125, .014), (.09, .006), (0, .006)], n=12)
    P.poly(CHEESE, [(-.075, .020, -.06), (0, .020, .10), (.075, .020, -.06)])
    P.poly(shade(CRUST, .8), [(-.075, .008, -.06), (0, .008, .10), (0, .02, .10), (-.075, .02, -.06)]), P.poly(shade(CRUST, .8), [(0, .008, .10), (.075, .008, -.06), (.075, .02, -.06), (0, .02, .10)])
    P.bev(CRUST, -.082, .082, .008, .032, -.085, -.055, .008, "t")
    for x, z in ((-.02, -.03), (.025, -.015), (0, .035)):
        disc(P, (168, 44, 36), x, .0215, z, .014, 7)
    P.lathe(["red/plain", "white", "white"], [(.030, 0), (.040, .12), (.042, .125), (0, .127)], .19, 0, -.04, n=9)
    P.tube("white", [(.195, .12, -.04), (.205, .19, -.045)], .004, 4) if P.near else None


@part("east_boxes", "east", mount="top", tint=("card",))
def boxes(P, card=(226, 220, 206), n=9):
    """A stack of flat boxes for whole pizzas."""
    R = rng("boxes")
    for k in range(n if P.near else 1):
        j = R.uniform(-.012, .012)
        P.box(shade(card, R.uniform(.9, 1.04)), -.18 + j, .18 + j, .045 * k + .001, .045 * (k + 1 if P.near else n) - .002, -.18 - j, .18 - j, skip="b")
    P.box((176, 60, 44), -.08, .08, .045 * n - .0015, .045 * n - .001, -.08, .08, only="t")


@part("east_gyro", "east", mount="top")
def gyro(P):
    """A turning spit of meat before its glowing heater, with a tray for what falls."""
    P.box("stainless", -.22, .22, 0, .06, -.24, .24)
    P.box("stainless", -.18, .18, .06, .86, -.24, -.17)
    for k in range(4):
        P.box(lit((250, 110, 50)), -.14, .14, .14 + .17 * k, .26 + .17 * k, -.17, -.165, only="f")
    P.cyl("steel", 0, .06, .04, .010, .80, 6)
    P.lathe([(150, 88, 48), (168, 100, 56), (140, 80, 42), (160, 94, 52), (120, 70, 38)], [(.05, .12), (.085, .22), (.105, .38), (.125, .56), (.12, .68), (0, .70)], 0, 0, .04, n=9)
    P.box("stainless", -.16, .16, .84, .88, -.24, .12)
    P.lamp(0, .5, .2, .25, (255, 140, 80))


# ---- a Yemeni room ----------------------------------------------------------------------------------------

@part("east_majlis", "east", mount="wall", tint=("cloth", "pillow"), w=1.5)
def majlis(P, cloth="burgundy", pillow="mustard", w=1.5, d=.72):
    """A long low seat against the wall: thick cushions, a woven band, pillows between the places."""
    P.solid(-w / 2, w / 2, 0, .42, 0, d)
    P.box("oak_dark", -w / 2, w / 2, 0, .14, .02, d - .03, skip="k")
    P.cushion(cloth, -w / 2 + .005, w / 2 - .005, .14, .42, .10, d, .04, .015)
    P.box(pillow, -w / 2 + .01, w / 2 - .01, .24, .32, d, d + .002, only="f")
    for i in range(10 if P.near else 0):                       # the woven band
        x = -w / 2 + w * (i + .5) / 10
        P.poly("offwhite/plain", [(x - .03, .28, d + .003), (x, .25, d + .003), (x + .03, .28, d + .003), (x, .31, d + .003)])
    for x in (-w / 4, w / 4):
        P.cushion(cloth, x - w / 4 + .01, x + w / 4 - .01, .43, .86, .02, .17, .035, 0)
        P.seat(x, .43, .42)
    with P.at(0, .44, .22, rx=-14):
        P.cushion(pillow, -.15, .15, 0, .28, -.05, .05, .04, 0)


@part("east_table_low", "east", tint=("metal", "wood"))
def table_low(P, metal="brass", wood="walnut", r=.40, h=.44):
    """A low round table: a hammered metal tray on a folding wooden frame."""
    P.solid(-r * .8, r * .8, 0, h, -r * .8, r * .8)
    P.lathe([metal, metal, metal], [(r - .01, h - .02), (r, h + .012), (r - .02, h), (0, h)], n=18)
    for a in range(0, 360, 60):
        b = a + 60
        p = lambda t, k=.26: (k * math.cos(math.radians(t)), k * math.sin(math.radians(t)))
        P.leg(wood, (p(a)[0], 0, p(a)[1]), (p(b)[0], h - .02, p(b)[1]), .012, .012)
        P.leg(wood, (p(b)[0], 0, p(b)[1]), (p(a)[0], h - .02, p(a)[1]), .012, .012) if P.near else None


@part("east_mandi", "east", mount="top")
def mandi(P):
    """A wide platter of rice with roast lamb on it, almonds, herbs, a small bowl of hot sauce."""
    P.lathe(["stainless", "stainless", (232, 196, 116), (238, 208, 134)], [(.17, 0), (.21, .018), (.185, .014), (.10, .045), (0, .055)], n=14)
    R = rng("mandi")
    for k in range(3):
        a = k * 2.1
        with P.at(.055 * math.cos(a), .045, .055 * math.sin(a), ry=k * 70):
            P.bev((132, 74, 40), -.05, .045, 0, .04, -.028, .028, .012, "tv") if P.near else P.box((132, 74, 40), -.05, .045, 0, .04, -.028, .028)
            P.tube("cream/plain", [(.04, .02, 0), (.09, .035, 0)], .007, 4)
    for k in range(10 if P.near else 0):
        a, q = R.uniform(0, 6.3), R.uniform(.09, .15)
        P.box((LEAVES, (214, 170, 110))[k % 2], q * math.cos(a) - .006, q * math.cos(a) + .006, .03, .043 - .1 * (q - .1), q * math.sin(a) - .006, q * math.sin(a) + .006, skip="b")
    P.lathe(["porcelain", "porcelain", TOMATO], [(.03, 0), (.045, .03), (.038, .024), (0, .024)], .26, 0, .08, n=9)


@part("east_tea", "east", mount="top", tint=("metal",))
def tea(P, metal="brass"):
    """A pot with a long spout and three small glasses of tea."""
    P.lathe(metal, [(.045, 0), (.065, .03), (.068, .07), (.035, .115), (.030, .13), (.038, .135), (.02, .16), (.006, .175), (.006, .19), (0, .192)], n=11)
    P.tube(metal, [(.055, .045, 0), (.10, .075, 0), (.125, .135, 0)], [.012, .009, .005], 5)
    P.tube(metal, [(-.045, .11, 0), (-.10, .10, 0), (-.095, .05, 0), (-.06, .035, 0)], .006, 5)
    for x, z in ((.02, .13), (.10, .12), (-.06, .13)):
        P.lathe(["glass", (170, 84, 34), (170, 84, 34)], [(.018, 0), (.016, .025), (.023, .052), (0, .052)], x, 0, z, n=8)


@part("east_flatbread", "east", mount="top")
def flatbread(P):
    """Big round flat breads, one on the other, in a wide basket."""
    P.lathe("rush", [(.15, 0), (.20, .05), (.185, .05), (.14, .01)], n=12)
    for k in range(4 if P.near else 1):
        P.lathe([(222, 186, 128), (204, 158, 98)], [(.17, .02 + .015 * k), (.165, .034 + .015 * k + (0 if P.near else .04)), (0, .036 + .015 * k + (0 if P.near else .04))], .01 * (k % 2), 0, .008 * (k % 3), n=11)
    for k in range(8 if P.near else 0):
        a = k * 2.4
        disc(P, (150, 98, 52), .1 * math.cos(a) * (k + 2) / 9, .084, .1 * math.sin(a) * (k + 2) / 9, .013, 6)


@part("east_lantern", "east", mount="ceiling", tint=("metal",), drop=.7)
@part("east_lantern_low", "east", mount="ceiling", tint=("metal",), drop=1.4)
def lantern(P, metal="brass", drop=.7):
    """A pierced metal lantern with panes of coloured glass, on a chain."""
    P.cyl(metal, 0, -drop, 0, .005, drop, 4, caps="")
    y = -drop
    P.lathe(metal, [(.09, y - .10), (.05, y - .05), (.015, y)], n=8)
    P.lathe(metal, [(.012, y - .50), (.05, y - .44), (.10, y - .40), (.12, y - .38)], n=8)
    cs = [lit((240, 150, 60)), lit((190, 60, 50)), lit((90, 150, 130)), lit((236, 200, 110))]
    for k in range(8):
        a, b = math.radians(45 * k), math.radians(45 * (k + 1))
        p, q = (math.cos(a), math.sin(a)), (math.cos(b), math.sin(b))
        f = [(.12 * p[0], y - .38, -.12 * p[1]), (.12 * q[0], y - .38, -.12 * q[1]), (.09 * q[0], y - .10, -.09 * q[1]), (.09 * p[0], y - .10, -.09 * p[1])]
        P.poly(cs[k % 4], f)
        P.tube(metal, [f[0], f[3]], .006, 3, caps=False) if P.near else None
    P.lamp(0, y - .3, 0, .5, (255, 196, 120))


@part("east_qamariya", "east", mount="wall")
def qamariya(P, r=.55, y=1.75):
    """A half-round window of coloured glass in white plaster, lit from behind, as over the windows of old houses in Sana'a."""
    P.shape("white", arc(0, y, r + .1, 0, 180, 14), lambda a, b: (a, b, .03))
    P.box("white", -r - .1, r + .1, y - .08, y, 0, .05, skip="k")
    cs = [lit(c) for c in ((206, 62, 48), (238, 178, 62), (54, 126, 150), (90, 150, 84), (232, 226, 200))]
    for j, (r0, r1, n) in enumerate(((.06, .20, 4), (.23, .37, 6), (.40, r, 8))):
        for k in range(n):
            a0, a1 = 180 * k / n + 3 / r1 * .3, 180 * (k + 1) / n - 3 / r1 * .3
            p = [(q * math.cos(math.radians(a)), y + .02 + q * math.sin(math.radians(a)), .032) for q, a in ((r0, a0), (r1, a0), (r1, (a0 + a1) / 2), (r1, a1), (r0, a1))]
            P.poly(cs[(j * 2 + k) % 5], [p[1], p[2], p[3], p[4], p[0]])
    P.lamp(0, y + .3, .3, .3, (255, 214, 160))


@part("east_tannour", "east", tint=("shell",))
def tannour(P, shell=(196, 160, 120), s=.95, h=.98):
    """A clay oven let into a tiled block, its mouth open at the top, long hooks beside it."""
    P.solid(-s / 2, s / 2, 0, h, -s / 2, s / 2)
    P.box(shell, -s / 2, s / 2, 0, h - .05, -s / 2, s / 2, skip="tb")
    P.ring("stainless", (-s / 2 - .01, s / 2 + .01, -s / 2 - .01, s / 2 + .01), (-.24, .24, -.24, .24), h)
    P.box("stainless", -s / 2 - .01, s / 2 + .01, h - .05, h, -s / 2 - .01, s / 2 + .01, skip="tb")
    P.lathe("terracotta", [(.33, h + .001), (.30, h + .05), (.22, h + .06), (.21, h)], n=14)
    P.lathe([shade("terracotta", .6), shade("terracotta", .4)], [(.215, h + .02), (.24, h - .20), (.24, h - .21)], n=12)
    disc(P, lit((226, 96, 44)), 0, h - .19, 0, .24, 12)
    for i in range(1, 5 if P.near else 0):
        P.box(shade(shell, .8), -s / 2 + s * i / 5 - .003, -s / 2 + s * i / 5 + .003, 0, h - .05, s / 2, s / 2 + .001, only="f")
    for x in (.36, .41):
        P.tube("steel", [(x, h, -.36), (x, h + .62, -.42)], .005, 4)
    P.lamp(0, h + .3, 0, .4, (255, 150, 90))


# ---- a Korean chicken house, a hot pot ------------------------------------------------------------------------

@part("east_chicken", "east", mount="top", tint=("basket",))
def chicken(P, basket="red/plain"):
    """A basket of fried chicken in paper, a pot of sauce, a dish of pickled radish."""
    P.lathe(basket, [(.10, 0), (.14, .06), (.13, .06), (.09, .01)], n=10)
    P.lathe("paper", [(.115, .03), (.155, .085), (.12, .05)], n=8)
    R = rng("chicken")
    for k in range(8 if P.near else 3):
        a, q = k * 2.4, .075 * math.sqrt(k / 8)
        P.ball(R.choice((FRIED, (168, 62, 34), shade(FRIED, .85))), q * math.cos(a), .055 + .03 * (k < 3), q * math.sin(a), .042 if P.near else .07, 6, .75)
    for x, z, c in ((.20, -.05, TOMATO), (.21, .06, "white")):
        P.lathe(["stainless", "stainless", c], [(.03, 0), (.036, .03), (.030, .026), (0, .028)], x, 0, z, n=8)


@part("east_pitcher", "east", mount="top")
def pitcher(P):
    """A jug of beer and two glasses of it."""
    beer, foam = (222, 160, 50), (246, 240, 222)
    P.lathe(["glass", beer, foam, foam], [(.055, 0), (.055, .02), (.06, .17), (.06, .20), (0, .20)], n=11)
    P.tube("glass", [(-.058, .18, 0), (-.11, .17, 0), (-.105, .06, 0), (-.056, .05, 0)], .008, 5)
    for x, z in ((.13, .05), (.12, -.07)):
        P.lathe([beer, foam, foam], [(.026, 0), (.034, .10), (.034, .125), (0, .125)], x, 0, z, n=9)


@part("east_table_steel", "east", tint=("body",))
def table_steel(P, body="red/plain", r=.38, h=.74):
    """A round steel table on a painted drum."""
    P.solid(-r * .85, r * .85, 0, h, -r * .85, r * .85)
    P.lathe(["stainless"] * 3, [(r, h - .03), (r, h), (r - .03, h + .001), (0, h)], n=18)
    P.lathe([body, body, "steel", body, body, "steel"], [(.25, 0), (.25, .22), (.262, .24), (.25, .26), (.25, .48), (.262, .50), (.25, .52)], n=14)
    P.cyl(body, 0, .52, 0, .25, .19, 14, caps="")


def _neon(name, note, lines, colours):
    @part(name, "east", mount="wall")
    def f(P):
        for pts, c in zip(lines, colours):
            P.tube(sign(c), [(x, y, .045) for x, y in pts], .012, 5 if P.near else 3)
            for x, y in (pts[0], pts[-1]):
                P.box("black", x - .012, x + .012, y - .012, y + .012, 0, .045)
        P.lamp(0, 2.0, .4, .35, colours[0])
    f.__doc__ = note
    return f


_oval = lambda x, y, a, b, t0=0, t1=350, n=16: [(x + a * math.cos(math.radians(t0 + (t1 - t0) * k / n)), y + b * math.sin(math.radians(t0 + (t1 - t0) * k / n))) for k in range(n + 1)]
_neon("east_neon_leg", "A drumstick in coloured tube.", [_oval(-.12, 2.05, .24, .17, -15, 320), [(.10, 1.98), (.30, 1.84), (.36, 1.86), (.40, 1.80), (.34, 1.76), (.28, 1.79), (.06, 1.92)]], [(255, 120, 60), (255, 236, 200)])
_neon("east_neon_fish", "A fish in coloured tube.", [_oval(-.06, 2.0, .30, .14, 20, 340), [(.22, 2.05), (.42, 2.16), (.38, 2.0), (.42, 1.84), (.22, 1.95)], _oval(-.22, 2.03, .02, .02, 0, 330, 6)], [(90, 200, 230), (90, 200, 230), (255, 240, 220)])
_neon("east_neon_bowl", "A bowl that steams, in coloured tube.", [[(-.34, 2.0), (.34, 2.0), (.28, 1.84), (.14, 1.74), (-.14, 1.74), (-.28, 1.84), (-.33, 1.98)], [(-.12, 2.08), (-.08, 2.15), (-.14, 2.22), (-.10, 2.30)], [(.10, 2.08), (.14, 2.15), (.08, 2.22), (.12, 2.30)]], [(255, 90, 80), (255, 236, 200), (255, 236, 200)])


@part("east_hotpot", "east", mount="top")
def hotpot(P):
    """A pot with two broths on its burner, plates of thin meat, greens and mushrooms round it."""
    P.box("black", -.15, .15, 0, .03, -.15, .15)
    P.lathe("stainless", [(.13, .03), (.15, .11), (.145, .11), (.14, .095)], n=14)
    for s, c in ((0, (190, 54, 32)), (180, (236, 222, 186))):
        P.poly(c, [(0, .096, 0)] + [(.141 * math.cos(math.radians(s + a)), .096, -.141 * math.sin(math.radians(s + a))) for a in range(0, 181, 30)])
    P.box("stainless", -.141, .141, .09, .108, -.002, .002)
    for x, z, c in ((-.27, -.10, (206, 96, 88)), (-.27, .13, LEAVES), (.27, .11, (222, 208, 180)), (.27, -.12, (236, 226, 206))):
        P.lathe(["porcelain", "porcelain"], [(.06, 0), (.095, .012), (0, .008)], x, 0, z, n=10)
        for k in range(4 if P.near else 1):
            P.bev(shade(c, 1.05 - .08 * k), x - .055 + .028 * k, x - .032 + .028 * k + (0 if P.near else .08), .01, .035, z - .045, z + .045, .008, "t", skip="b")


@part("east_sauce_bar", "east", tint=("front", "top"))
def sauce_bar(P, front="oak_dark", top="marble_dark", w=1.2, d=.7, h=.9):
    """Where guests mix their own sauce: two rows of small pots with spoons, bowls below a shelf."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    base(P, front, w, d, h - .04, .1)
    P.bev(top, -w / 2, w / 2, h - .04, h, -d / 2 - .01, d / 2 + .02, .006, "", skip="")
    cs = [(120, 40, 30), (196, 120, 50), LEAVES, (232, 224, 200), (52, 34, 26), TOMATO, (222, 190, 90), (150, 170, 90), (90, 60, 40), (240, 236, 220)]
    for i in range(10):
        x, z = -.46 + .23 * (i % 5), -.02 + .20 * (i // 5)
        P.lathe(["porcelain", "porcelain", cs[i]], [(.06, h), (.078, h + .075), (.066, h + .06), (0, h + .06)], x, 0, z, n=9)
        P.tube("stainless", [(x, h + .06, z), (x + .05, h + .14, z - .04)], .004, 4) if P.near else None
    for x in (-w / 2 + .04, w / 2 - .04):
        P.box("steel", x - .01, x + .01, h, h + .32, -.30, -.28)
    P.box("glass", -w / 2 + .02, w / 2 - .02, h + .30, h + .31, -.33, -.10, skip="")
    for i in range(5):
        P.lathe("white", [(.03, h + .31), (.055, h + .35), (.055, h + .40), (0, h + .39)], -.4 + .2 * i, 0, -.21, n=8)


# ---- curry ------------------------------------------------------------------------------------------------

@part("east_thali", "east", mount="top")
def thali(P):
    """A round steel plate with rice, four small bowls and a piece of bread."""
    P.lathe(["stainless", "stainless", "stainless"], [(.15, 0), (.165, .018), (.155, .008), (0, .008)], n=16)
    for k, c in enumerate(((206, 112, 40), (96, 122, 58), (150, 52, 34), (232, 200, 110))):
        a = math.radians(35 + 38 * k)
        P.lathe(["copper", "copper", c], [(.028, .008), (.036, .04), (.032, .033), (0, .034)], .105 * math.cos(a), 0, -.105 * math.sin(a), n=9)
    P.lathe([RICE, RICE], [(.055, .008), (.035, .03), (0, .035)], -.045, 0, .055, n=9)
    P.poly((222, 182, 118), [(.01, .014, .10), (.07, .014, .125), (.13, .014, .05), (.10, .014, .0), (.04, .014, .03)])


@part("east_chafers", "east", tint=("front",))
def chafers(P, front="mahogany", w=1.2, d=.75, h=.9):
    """1.2 m of buffet: three copper pans with round lids, one of them open; guests at +z."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    base(P, front, w, d, h - .04, .3)
    P.bev("granite", -w / 2, w / 2, h - .04, h, -d / 2, d / 2 + .02, .006, "", skip="")
    for k, x in enumerate((-.39, 0, .39)):
        for a in (45, 135, 225, 315):
            P.box("brass", x + .15 * math.cos(math.radians(a)) - .008, x + .15 * math.cos(math.radians(a)) + .008, h, h + .12, .15 * math.sin(math.radians(a)) - .008, .15 * math.sin(math.radians(a)) + .008)
        P.lathe("copper", [(.12, h + .08), (.17, h + .14), (.175, h + .17), (.165, h + .17)], x, 0, 0, n=14)
        if k == 1:
            disc(P, (196, 104, 40), x, h + .1695, 0, .163, 14)
            with P.at(x, h + .17, -.17, rx=-80):
                P.lathe("copper", [(.17, 0), (.15, .07), (.09, .12), (0, .14)], 0, 0, .17, n=12)
                P.lathe(shade("copper", .7), [(0, .12), (.08, .11), (.14, .065), (.165, 0)], 0, 0, .17, n=12)
        else:
            P.lathe("copper", [(.172, h + .17), (.15, h + .24), (.09, h + .29), (0, h + .31)], x, 0, 0, n=14)
            P.ball("brass", x, h + .32, 0, .018, 6)


@part("east_screen", "east", tint=("wood",))
def screen(P, wood="walnut", w=1.2, h=1.75):
    """A carved wooden screen that stands between tables: a lattice in a frame on two feet."""
    P.solid(-w / 2, w / 2, 0, h, -.05, .05)
    for x in (-w / 2, w / 2 - .07):
        P.box(wood, x, x + .07, 0, h, -.03, .03)
        P.box(wood, x - .01, x + .08, 0, .06, -.17, .17)
    for y in (.10, .55, h - .07):
        P.box(wood, -w / 2 + .07, w / 2 - .07, y, y + .07, -.025, .025)
    P.box(shade(wood, .85), -w / 2 + .07, w / 2 - .07, .17, .55, -.012, .012)
    x0, x1, y0, y1 = -w / 2 + .07, w / 2 - .07, .62, h - .07
    s = .177 if P.near else .353
    nx, ny = round((x1 - x0) / s), round((y1 - y0) / s)
    dx, dy = (x1 - x0) / nx, (y1 - y0) / ny
    t = .013
    for i in range(nx):
        for j in range(ny):
            a, b, c, e = x0 + dx * i, y0 + dy * j, x0 + dx * (i + 1), y0 + dy * (j + 1)
            for p, q in (((a, b), (c, e)), ((c, b), (a, e))):
                n = (-(q[1] - p[1]), q[0] - p[0])
                L = math.hypot(*n)
                n = (n[0] / L * t, n[1] / L * t)
                f = [(p[0] - n[0], p[1] - n[1]), (q[0] - n[0], q[1] - n[1]), (q[0] + n[0], q[1] + n[1]), (p[0] + n[0], p[1] + n[1])]
                P.poly(wood, [(*k, .001) for k in f], two=True)
            if P.near:
                m, k = ((a + c) / 2, (b + e) / 2), .034
                f = [(m[0] - k, m[1]), (m[0], m[1] - k), (m[0] + k, m[1]), (m[0], m[1] + k)]
                P.poly(shade(wood, 1.15), [(*q, .003) for q in f]), P.poly(shade(wood, 1.15), [(*q, -.003) for q in reversed(f)])


# ---- bowls, coffee, bakery -----------------------------------------------------------------------------------

@part("east_bowl_line", "east", tint=("front",))
def bowl_line(P, front="oak_light", w=1.2, d=.85, h=.92):
    """1.2 m of counter where a bowl is put together before you: rice, fish, greens in cold pans behind a guard."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    base(P, front, w, d, h - .04, .1)
    P.ring("stainless", (-w / 2, w / 2, -d / 2, d / 2 + .02), (-w / 2 + .03, w / 2 - .03, -d / 2 + .24, d / 2 - .16), h)
    P.box("stainless", -w / 2, w / 2, h - .04, h, -d / 2, d / 2 + .02, skip="tb")
    cs = [RAW[0], RAW[1], (246, 206, 96), LEAVES, (226, 96, 40), (150, 70, 100), (236, 230, 210), (60, 84, 58), (214, 190, 120), (238, 150, 130)]
    for i in range(5):
        for j in range(2):
            x, z = -w / 2 + .035 + (w - .07) * i / 5, -d / 2 + .245 + (d - .405) / 2 * j
            pan(P, x + .003, x + (w - .07) / 5 - .003, z, z + (d - .405) / 2 - .006, h - .004, ("bowls", i, j), c=cs[i * 2 + j])
    guard(P, -w / 2, w / 2, h, d / 2 - .05, .42)
    P.lamp(0, h + .5, 0, .3, "tube")


@part("east_bowl", "east", mount="top", tint=("cup",))
def bowl(P, cup=(228, 222, 208)):
    """A paper bowl of rice with fish, greens, mango and seeds, a fork beside it."""
    P.lathe([cup, cup, RICE], [(.055, 0), (.09, .06), (.085, .054), (0, .054)], n=12)
    for k, c in enumerate((RAW[0], LEAVES, (246, 190, 80), (150, 70, 100), RAW[1], (222, 226, 190))):
        a, b = math.radians(60 * k + 4), math.radians(60 * k + 56)
        P.poly(c, [(.02 * math.cos((a + b) / 2), .068, -.02 * math.sin((a + b) / 2)), (.078 * math.cos(a), .058, -.078 * math.sin(a)), (.082 * math.cos((a + b) / 2), .062, -.082 * math.sin((a + b) / 2)), (.078 * math.cos(b), .058, -.078 * math.sin(b))])
    P.box("oak_light", .12, .132, 0, .006, -.08, .08)


@part("east_beans", "east", mount="wall", tint=("wood", "bag"))
def beans(P, wood="oak", bag="forest", w=1.2):
    """Three wall shelves with bags of coffee, mugs and glass jugs."""
    R = rng("beans")
    for j, y in enumerate((1.05, 1.42, 1.79)):
        P.box(wood, -w / 2, w / 2, y - .03, y, 0, .25, skip="k")
        n = 8
        for i in range(n):
            x = -w / 2 + .08 + (w - .16) * i / (n - 1)
            if (i + j * 3) % 8 < 5:
                P.box(bag if j == 0 else (182, 146, 104), x - .045, x + .045, y, y + .20, .09, .17, skip="kb") if j < 2 else P.box("offwhite", x - .045, x + .045, y, y + .20, .09, .17, skip="kb")
                P.box("offwhite" if j < 2 else bag, x - .028, x + .028, y + .05, y + .12, .17, .1705, only="f")
            else:
                P.lathe(R.choice(("white", bag, "charcoal")), [(.035, y), (.038, y + .09), (.032, y + .09), (.03, y + .02)], x, 0, .13, n=9)


@part("east_donut_rack", "east", mount="wall", tint=("wood",))
def donut_rack(P, wood="offwhite", w=1.2, h=2.1):
    """A wall of slanting shelves full of doughnuts over a low cupboard."""
    P.solid(-w / 2, w / 2, 0, h, 0, .42)
    P.box(wood, -w / 2, w / 2, .08, .82, 0, .42, skip="kb")
    P.box("black", -w / 2, w / 2, 0, .08, 0, .36, only="f")
    P.panel(wood, -w / 2, 0, .08, .82, .421, .05), P.panel(wood, 0, w / 2, .08, .82, .421, .05)
    for x in (-w / 2, w / 2 - .025):
        P.box(wood, x, x + .025, .82, h, 0, .36, skip="k")
    P.box(shade(wood, .8), -w / 2, w / 2, .82, h, 0, .01, only="f")
    P.box(wood, -w / 2, w / 2, h - .04, h, 0, .38, skip="k")
    R = rng("donuts")
    tops = [(236, 150, 170), (96, 54, 34), (240, 232, 214), (222, 170, 96), (200, 60, 60), (246, 214, 110)]
    for j in range(4):
        y = .92 + .29 * j
        P.poly("steel", [(-w / 2 + .03, y, .34), (w / 2 - .03, y, .34), (w / 2 - .03, y + .12, .03), (-w / 2 + .03, y + .12, .03)])
        P.box(wood, -w / 2 + .025, w / 2 - .025, y - .03, y + .03, .34, .36, skip="k")
        c = [tops[(j + q) % 6] for q in range(3)]
        for i in range(8 if P.near else 5):
            for k in range(3 if P.near else 1):
                n = 8 if P.near else 5
                x = -w / 2 + .09 + (w - .18) * i / (n - 1)
                with P.at(x, y + .022 + .038 * k * 1.02, .28 - .10 * k - (0 if P.near else .1), rx=21):
                    torus(P, (206, 150, 86), 0, 0, 0, .030 if P.near else .05, .018 if P.near else .03, c[i * 3 // n], 6, 3)
    P.box("tube", -w / 2 + .05, w / 2 - .05, h - .055, h - .04, .30, .33, skip="t")
    P.lamp(0, 1.8, .5, .3, "tube")


@part("east_donuts", "east", mount="top")
def donuts(P):
    """Three doughnuts on a plate, a paper cup of coffee."""
    P.lathe("porcelain", [(.07, 0), (.115, .012), (.08, .008), (0, .008)], n=12)
    for x, z, c in ((-.045, -.02, (236, 150, 170)), (.045, -.025, (96, 54, 34)), (0, .05, (240, 232, 214))):
        torus(P, (206, 150, 86), x, .008, z, .028, .017, c, 8, 5)
    P.lathe(["white", (190, 110, 50), "white", "white"], [(.028, 0), (.031, .03), (.036, .09), (.04, .11), (0, .115)], .17, 0, .02, n=9)


@part("east_bagel_bins", "east", mount="wall", tint=("wood",))
def bagel_bins(P, wood="oak", w=1.2):
    """Slanting baskets of bagels, four kinds in two rows, over a shelf of bread."""
    P.solid(-w / 2, w / 2, 0, 1.75, 0, .45)
    P.box(wood, -w / 2, w / 2, .08, .84, 0, .45, skip="kb")
    P.box("black", -w / 2, w / 2, 0, .08, 0, .38, only="f")
    P.panel(wood, -w / 2, 0, .08, .84, .451, .05), P.panel(wood, 0, w / 2, .08, .84, .451, .05)
    P.box(shade(wood, .7), -w / 2, w / 2, .84, 1.75, 0, .012, only="f")
    R = rng("bagels")
    kinds = [(196, 134, 70), (150, 92, 48), (226, 186, 120), (118, 74, 44)]
    for j, y in enumerate((.90, 1.32)):
        for i in range(2):
            x0, x1 = -w / 2 + .02 + .59 * i, -w / 2 + .59 + .59 * i
            P.poly("rush", [(x0, y, .42), (x1, y, .42), (x1, y + .18, .05), (x0, y + .18, .05)])
            P.box("rush", x0, x1, y - .02, y + .09, .42, .44)
            for x in (x0, x1 - .015):
                P.poly("rush", [(x, y - .02, .43), (x, y + .09, .43), (x, y + .27, .04), (x, y + .16, .04)], two=True)
            c = kinds[j * 2 + i]
            for k in range(12 if P.near else 4):
                a, b = (k % 4, k // 4) if P.near else (k % 2, k // 2)
                n, m = (4, 3) if P.near else (2, 2)
                z = .36 - .27 * b / (m - 1)
                with P.at(x0 + .08 + .41 * a / (n - 1), y + .02 + (.42 - z) * .49 + R.uniform(0, .02), z, rx=25, ry=R.uniform(-20, 20)):
                    torus(P, shade(c, R.uniform(.92, 1.06)), 0, 0, 0, .034 if P.near else .07, .022 if P.near else .04, None, 6, 4)


@part("east_bagel", "east", mount="top")
def bagel(P):
    """A bagel with cream cheese cut in two on paper, a mug."""
    P.box("paper", -.12, .12, 0, .003, -.09, .09)
    torus(P, (196, 134, 70), -.05, .003, .0, .036, .022, None, 9, 5), torus(P, (232, 206, 160), .06, .003, .01, .036, .016, (248, 244, 234), 9, 5)
    P.lathe(["charcoal", "charcoal", (70, 42, 28)], [(.036, 0), (.04, .09), (.036, .08), (0, .08)], .18, 0, -.05, n=10)


@part("east_cookies", "east", mount="wall")
def cookies(P, w=1.2):
    """Trays of cookies in a tall rack on wheels, against the wall."""
    P.solid(-w / 2, w / 2, 0, 1.75, 0, .5)
    for x in (-w / 2, w / 2 - .03):
        for z in (.035, .455):
            P.box("aluminium", x, x + .03, .10, 1.75, z, z + .03)
            P.cyl("black", x + .003, .05, z + .015, .045, .025, 8, axis="x", caps="01")
        P.box("aluminium", x, x + .03, 1.72, 1.75, .05, .47)
    R = rng("cookies")
    kinds = [(196, 142, 84), (120, 74, 44), (222, 184, 124), (168, 76, 60)]
    for j in range(7):
        y = .30 + .21 * j
        P.box("steel", -w / 2 + .03, w / 2 - .03, y, y + .015, .03, .49)
        for i in range((8 if P.near else 4) if j > 1 else 0):
            for k in range(3 if P.near else 1):
                n = 8 if P.near else 4
                P.lathe([kinds[(j + i // 4) % 4]] * 2, [(.052 if P.near else .1, y + .015), (.044 if P.near else .09, y + .032), (0, y + .034)], -w / 2 + .11 + (w - .22) * i / (n - 1), 0, .11 + .15 * k + (0 if P.near else .15), n=7)


@part("east_crepes", "east", mount="top")
def crepes(P):
    """Two round griddles, one with a crepe on it, a spreader, a jug of batter."""
    for x in (-.27, .27):
        P.bev("stainless", x - .22, x + .22, 0, .11, -.22, .22, .02, "tv")
        P.cyl("iron", x, .11, 0, .20, .018, 16, caps="1")
        P.cyl("red/plain", x + .12, .055, .22, .018, .012, 7, axis="z")
    P.lathe([(228, 186, 110), (236, 200, 130)], [(.185, .1285), (.18, .133), (0, .133)], -.27, 0, 0, n=14)
    disc(P, (96, 54, 34), -.24, .1345, .03, .06, 8), disc(P, (206, 60, 60), -.32, .1345, -.04, .018, 6), disc(P, (206, 60, 60), -.32, .1345, .05, .018, 6)
    P.box("oak_light", .18, .36, .130, .142, -.01, .01), P.box("oak_light", .262, .278, .135, .150, 0, .24)


@part("east_crepe", "east", mount="top")
def crepe(P):
    """A folded crepe on a plate, with strawberries and cream."""
    P.lathe("porcelain", [(.08, 0), (.13, .014), (.09, .008), (0, .008)], n=12)
    P.poly((230, 190, 116), [(-.08, .030, .05), (.09, .030, .06), (.02, .030, -.09)]), P.poly((206, 160, 90), [(-.08, .008, .05), (.09, .008, .06), (.09, .03, .06), (-.08, .03, .05)])
    P.poly((206, 160, 90), [(.02, .008, -.09), (-.08, .008, .05), (-.08, .03, .05), (.02, .03, -.09)]), P.poly((206, 160, 90), [(.09, .008, .06), (.02, .008, -.09), (.02, .03, -.09), (.09, .03, .06)])
    for x, z in ((.0, .02), (.03, -.01), (-.02, .035)):
        P.ball((200, 50, 52), x, .04, z, .014, 5)
    P.ball("white", .045, .04, .03, .022, 6)


# ---- the kitchen side ------------------------------------------------------------------------------------------

@part("east_griddle", "east", mount="wall")
def griddle(P, w=1.2, d=.78, h=.92):
    """A flat griddle with burgers and buns on it, a rail with turners, two drawers below."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box("stainless", -w / 2, w / 2, .10, h - .06, .02, d, skip="kb")
    for x in (-w / 2 + .05, w / 2 - .05):
        P.cyl("black", x, 0, d - .08, .025, .10, 6, caps=""), P.cyl("black", x, 0, .1, .025, .10, 6, caps="")
    P.box("charcoal", -w / 2 + .02, w / 2 - .02, h - .06, h, .04, d - .04, skip="b")
    P.box("stainless", -w / 2, w / 2, h - .06, h + .12, .02, .05), P.box("stainless", -w / 2, -w / 2 + .02, h, h + .08, .05, d - .1), P.box("stainless", w / 2 - .02, w / 2, h, h + .08, .05, d - .1)
    R = rng("griddle")
    for i in range(6 if P.near else 3):
        for k in range(2):
            x, z = -.45 + (.13 if P.near else .3) * i, .28 + .19 * k
            P.lathe([BROWN, shade(BROWN, .8)], [(.048, h), (.046, h + .018), (0, h + .02)], x, 0, z, n=8)
            P.box(CHEESE, x - .04, x + .04, h + .02, h + .024, z - .04, z + .04, skip="b") if (i + k) % 2 else None
    for i in range(3 if P.near else 0):
        P.lathe([(214, 158, 88), (226, 172, 100)], [(.05, h), (.045, h + .03), (0, h + .04)], .42, 0, .22 + .14 * i, n=8)
    for i in range(4):
        P.cyl("black", -.42 + .28 * i, h - .16, d, .022, .025, 7, axis="z")
    P.box("steel", -w / 2, w / 2, .40, .41, d, d + .003, only="f")
    P.lamp(0, 1.5, .5, .2, "bulb")


@part("east_burger", "east", mount="top", tint=("tray",))
def burger(P, tray="red/plain"):
    """A tray with a burger in paper, a box of fries and a cup with a straw."""
    P.box(tray, -.19, .19, .004, .012, -.13, .13)
    P.ring(tray, (-.20, .20, -.14, .14), (-.185, .185, -.125, .125), .014), P.box(tray, -.20, .20, .004, .014, -.14, .14, skip="tb")
    P.box("paper", -.15, .04, .012, .014, -.11, .10)
    P.lathe([(206, 146, 78), BROWN, LEAVES, CHEESE, (214, 154, 82), (222, 168, 96), (222, 168, 96)], [(.045, .014), (.05, .03), (.053, .042), (.056, .047), (.05, .052), (.05, .068), (.03, .085), (0, .09)], -.07, 0, .0, n=11)
    P.box((190, 48, 40), .05, .11, .012, .075, .02, .06)
    for i in range(9 if P.near else 2):
        x = .053 + .006 * i if P.near else .055 + .027 * i
        P.box((238, 200, 104), x, x + (.006 if P.near else .024), .06, .095 + .008 * (i * 5 % 4), .025 + .008 * (i % 3), .035 + .008 * (i % 3), skip="b")
    P.lathe(["white", (190, 48, 40), "white", "white"], [(.03, 0.012), (.033, .05), (.036, .10), (.04, .13), (0, .134)], .13, 0, -.06, n=10)
    P.tube("white", [(.13, .13, -.06), (.14, .20, -.065)], .004, 4) if P.near else None


@part("east_wok", "east", mount="wall")
def wok(P, w=1.5, d=.8, h=.86):
    """A range for two woks, high flames under them, ladles on the rail, a tap over the back."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box("stainless", -w / 2, w / 2, .10, h, .02, d, skip="kbt")
    P.box("stainless", -w / 2, w / 2, h, h + .30, .02, .05)
    P.ring("stainless", (-w / 2, w / 2, .05, d), (-w / 2 + .1, w / 2 - .1, .2, d - .1), h), P.box("black", -w / 2 + .1, w / 2 - .1, h - .02, h - .006, .2, d - .1, only="t")
    for s, x in enumerate((-.36, .36)):
        P.lathe("iron", [(.23, h - .02), (.21, h + .05), (.17, h + .05), (.19, h - .04)], x, 0, .45, n=12)
        if s == 0:
            for a in range(0, 360, 45):
                c, q = .15 * math.cos(math.radians(a)), .15 * math.sin(math.radians(a))
                P.poly("flame", [(x + c - .02, h - .02, .45 + q), (x + c + .02, h - .02, .45 + q), (x + c * 1.1, h + .07, .45 + q * 1.1)], two=True)
        P.lathe([shade("iron", .9), "iron", "iron", shade("iron", .7), (196, 140, 60) if s else shade("iron", .6)], [(.06, h + .035), (.17, h + .09), (.24, h + .17), (.225, h + .165), (.12, h + .085), (0, h + .08)], x, 0, .45, n=14)
        P.tube("iron", [(x, h + .165, .68), (x, h + .20, .86)], .012, 5)
        for k in range(7 if s and P.near else 0):
            a = k * 2.4
            P.box((LEAVES, (214, 90, 50), RAW[4])[k % 3], x + .08 * math.cos(a) - .018, x + .08 * math.cos(a) + .018, h + .085, h + .11, .45 + .08 * math.sin(a) - .01, .45 + .08 * math.sin(a) + .01, skip="b")
    P.tap("chrome", 0, h + .1, .06, .22, .2, False)
    for i in range(4):
        P.tube("steel", [(-.15 + .1 * i, h + .28, .06), (-.15 + .1 * i, h + .02, .09)], .006, 4), P.ball("steel", -.15 + .1 * i, h + .02, .1, .03, 6)
    for i in range(3):
        P.cyl("black", -.45 + .45 * i, .55, d, .028, .03, 8, axis="z")
    P.lamp(-.36, h + .3, .5, .35, (255, 170, 90))


@part("east_roller", "east", mount="top")
def roller(P):
    """Sausages on hot rollers under a pane, tongs beside them."""
    P.box("stainless", -.30, .30, 0, .13, -.22, .22)
    for k in range(7):
        P.cyl("steel", -.27, .145, -.16 + .052 * k, .016, .54, 6, axis="x", caps="01")
    for k in range(6):
        for i in range(3 if (k * 5) % 4 else 2):
            P.cyl((176, 84, 54), -.24 + .17 * i, .172, -.134 + .052 * k, .015, .14, 6, axis="x", caps="01")
    P.poly("glass", [(-.30, .18, .20), (.30, .18, .20), (.30, .42, .06), (-.30, .42, .06)], two=True)
    P.box("tube", -.26, .26, .40, .42, .0, .05), P.box("stainless", -.30, .30, .42, .44, -.20, .06)
    for x in (-.295, .285):
        P.box("stainless", x, x + .01, .13, .42, -.20, -.17)


# ---- on the walls ------------------------------------------------------------------------------------------------

def _board(name, note, draw, w=1.2, h=.95, ground="slate", y=1.25):
    @part(name, "east", mount="wall", tint=("frame",))
    def f(P, frame="oak"):
        P.box(frame, -w / 2, w / 2, y, y + h, 0, .03, skip="k")
        P.box(ground, -w / 2 + .04, w / 2 - .04, y + .04, y + h - .04, .03, .031, only="f")
        R = rng(name)
        c = "offwhite/plain" if ground != "offwhite" else "charcoal/plain"
        z = [.0322]

        def put(pts, col):                                     # one over the other
            z[0] += .001
            P.shape(col, pts, lambda a, b: (a, b, z[0]))
        draw(P, y + h - .32, put)
        for i in range(2):
            x = -w / 2 + .10 + i * (w / 2 - .04)
            for j in range(6 if P.near else 3):
                q = y + .09 + .072 * j * (1 if P.near else 2)
                P.box(c, x, x + R.uniform(.20, .34), q, q + .016, .031, .0322, only="f")
                P.box(((222, 170, 80), c)[j % 2], x + w / 2 - .20, x + w / 2 - .14, q, q + .016, .031, .0322, only="f")
    f.__doc__ = note
    return f


def _fish(P, y, put):
    put([(-.22, y + .10), (-.12, y + .04), (.06, y + .02), (.20, y + .09), (.06, y + .17), (-.12, y + .16)], (150, 190, 200)), put([(.18, y + .09), (.30, y + .02), (.30, y + .17)], (150, 190, 200))


def _oyster_draw(P, y, put):
    for x, c in ((-.22, (190, 198, 196)), (.0, (150, 190, 200)), (.22, (190, 198, 196))):
        put([(x - .08, y + .05), (x - .02, y), (x + .06, y + .03), (x + .08, y + .11), (x, y + .19), (x - .07, y + .15)], c), put([(x - .03, y + .07), (x + .03, y + .06), (x + .04, y + .12), (x - .01, y + .14)], "offwhite/plain")


def _pie(P, y, put):
    put(arc(0, y + .09, .12, 0, 340, 14), (222, 170, 80))
    for a, q in ((20, .06), (140, .07), (260, .05), (80, .03)):
        put(arc(q * math.cos(math.radians(a)), y + .09 + q * math.sin(math.radians(a)), .022, 0, 320, 7), (190, 58, 40))


def _cup(P, y, put):
    put([(-.09, y + .14), (-.06, y), (.06, y), (.09, y + .14)], "offwhite/plain"), put([(-.10, y + .14), (.10, y + .14), (.10, y + .165), (-.10, y + .165)], (222, 170, 80))


def _bun(P, y, put):
    put([(-.13, y + .10), (.13, y + .10), (.10, y + .17), (.04, y + .20), (-.04, y + .20), (-.10, y + .17)], (222, 160, 80)), put([(-.13, y + .055), (.13, y + .055), (.13, y + .085), (-.13, y + .085)], (150, 80, 44)), put([(-.12, y), (.12, y), (.13, y + .045), (-.13, y + .045)], (222, 160, 80))


_board("east_board_fish", "A slate with a fish drawn in chalk over blank lines.", _fish)
_board("east_board_oyster", "A slate with three shells drawn in chalk over blank lines.", _oyster_draw)
_board("east_board_pizza", "A board with a pizza painted over blank lines.", _pie)
_board("east_board_cup", "A slate with a cup drawn over blank lines.", _cup)
_board("east_board_burger", "A pale board with a burger painted over blank lines.", _bun, ground="offwhite")


@part("east_atm", "east", mount="wall", tint=("body",))
def atm(P, body="navy", w=.8, d=.42):
    """A cash machine: a lit head, a slanted screen, keys, the slots under it."""
    P.solid(-w / 2, w / 2, 0, 1.9, 0, d)
    P.box("charcoal", -w / 2, w / 2, 0, .9, 0, d, skip="bk")
    P.box("steel", -w / 2, w / 2, .9, 1.62, 0, d - .1, skip="bk")
    P.box(body, -w / 2, w / 2, 1.62, 1.9, 0, d, skip="k")
    P.box("tube", -w / 2 + .06, w / 2 - .06, 1.70, 1.82, d, d + .004, only="f")
    P.box("black", -.24, .24, 1.14, 1.52, d - .1, d - .07, skip="k")
    P.box("screen", -.21, .21, 1.17, 1.49, d - .07, d - .068, only="f")
    P.box("stainless", -.16, .16, .9, .93, d - .1, d + .04, skip="b")
    for i in range(4 if P.near else 0):
        for j in range(3):
            P.box("offwhite", -.12 + .065 * i, -.075 + .065 * i, .93, .94, d - .07 + .035 * j, d - .045 + .035 * j, skip="b")
    P.box("black", -.2, .2, .62, .68, d, d + .012, skip="k")


@part("east_mirror", "east", mount="wall", tint=("frame",))
def mirror(P, frame="brass", w=1.6, h=.9, y=1.35):
    """A long bevelled mirror for a dining room."""
    P.box(frame, -w / 2, w / 2, y, y + h, 0, .03, skip="k")
    P.box("mirror", -w / 2 + .05, w / 2 - .05, y + .05, y + h - .05, .03, .032, only="f")


@part("east_pans", "east", mount="wall")
def pans(P, w=1.2, y=1.55):
    """Copper and iron pans on a rail."""
    P.tube("brass", [(-w / 2, y + .32, .06), (w / 2, y + .32, .06)], .009, 5)
    for x in (-w / 2 + .03, w / 2 - .03):
        P.box("brass", x - .01, x + .01, y + .31, y + .33, 0, .06)
    for i, (r, c) in enumerate(((.11, "copper"), (.09, "copper"), (.12, "iron"), (.08, "copper"), (.10, "iron"))):
        x = -w / 2 + .13 + (w - .26) * i / 4
        P.cyl(c, x, y + .05, .02, r, .045, 12, axis="z", caps="01")
        P.box(shade(c, .8), x - .01, x + .01, y + .05 + r, y + .32, .03, .042)


@part("east_soy", "east", mount="top")
def soy(P):
    """A soy bottle with a red cap, a beaker of chopsticks, a napkin holder."""
    P.lathe([(44, 26, 20), (44, 26, 20), "sign_red", "sign_red"], [(.028, 0), (.028, .07), (.012, .10), (.014, .125), (0, .13)], -.10, 0, .01, n=8)
    P.lathe((92, 110, 128), [(.032, 0), (.036, .11)], .0, 0, 0, n=8)
    for i in range(6):
        a = i * 1.05
        P.box((168, 60, 44) if i % 2 else (198, 160, 110), .016 * math.cos(a) - .003, .016 * math.cos(a) + .003, .03, .22 + .01 * (i % 3), .016 * math.sin(a) - .003, .016 * math.sin(a) + .003, skip="b")
    P.box("paper", .07, .15, 0, .07, -.05, .05)


@part("east_sub", "east", mount="top")
def sub(P):
    """A long filled roll on its paper, half unwrapped."""
    P.poly("paper", [(-.20, .004, .10), (.18, .004, .12), (.20, .004, -.09), (-.17, .004, -.11)])
    P.bev((206, 150, 84), -.15, .15, .008, .035, -.035, .035, .010, "tv")
    P.box((92, 146, 62), -.145, .145, .035, .043, -.042, .042)
    P.box((206, 60, 46), -.14, .14, .043, .050, -.038, .038, skip="b")
    P.box((236, 214, 140), -.143, .143, .050, .055, -.040, .040, skip="b")
    P.bev((214, 160, 92), -.15, .15, .055, .092, -.036, .036, .014, "tv")


parts = kit.family(__name__)
