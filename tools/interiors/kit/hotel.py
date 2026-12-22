"""Hotels, lobbies and halls of residence."""
import math

from ._draw import MATERIALS, family, lit, part, rng, shade


@part("desk_reception", "hotel", tint=("wood", "top"))
def desk_reception(P, wood="walnut", top="marble", w=2.6, d=.85, h=1.10):
    """Reception desk: a panelled front with a lit foot, a high ledge for guests (+z), a low worktop behind with a
    screen, a telephone and a bell on the ledge."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    f = d / 2 - .06
    P.box("black", -w / 2 + .06, w / 2 - .06, 0, .10, -.05, f - .06, skip="tb")
    P.box(lit((255, 214, 150)), -w / 2 + .06, w / 2 - .06, .085, .10, f - .06, f - .05, skip="k")
    P.box(wood, -w / 2, w / 2, .10, h - .04, f - .10, f, skip="t")
    P.box(shade(wood, .8), -w / 2 + .05, w / 2 - .05, .08, .102, -.055, f - .10, only="tk")
    n = 5
    for i in range(n):
        a = -w / 2 + .04 + (w - .08) * i / n
        P.panel(wood, a, a + (w - .08) / n, .14, h - .08, f + .001, .05, .012, .02)
    P.box("brass", -w / 2 + .001, w / 2 - .001, .115, .13, f, f + .006, skip="k")
    for s in (-1, 1):
        P.box(wood, *sorted((s * w / 2, s * (w / 2 - .05))), 0, h - .04, -d / 2, f - .10, skip="b")
    P.bev(top, -w / 2 - .03, w / 2 + .03, h - .04, h, f - .30, d / 2, .008, "tb")
    P.box(wood, -w / 2 + .05, w / 2 - .05, .72, .75, -d / 2 + .02, f - .10)
    for x in (-.35, .55):
        P.box(shade(wood, .9), x - .20, x + .20, .10, .72, -d / 2 + .10, f - .12, skip="tb")
        for i in range(3):
            y = .12 + .20 * i
            P.box(wood, x - .19, x + .19, y, y + .19, -d / 2 + .085, -d / 2 + .10, skip="f")
            P.box("brass", x - .04, x + .04, y + .13, y + .14, -d / 2 + .07, -d / 2 + .085, skip="f")
    for x in (-.75, .12):
        with P.at(x, .75, -.05, ry=180):
            P.bev("black", -.10, .10, 0, .012, -.08, .08, .02, "v")
            P.box("black", -.02, .02, .012, .12, -.02, 0)
            P.bev("black", -.25, .25, .10, .42, 0, .025, .006)
            P.box("screen", -.24, .24, .112, .408, .025, .0256, only="f")
            P.box("charcoal", -.20, .20, .0, .018, .14, .26, skip="b")
    P.lathe(["ebony", "chrome", "chrome", "chrome"], [(.045, h), (.045, h + .012), (.040, h + .03), (.020, h + .048), (0, h + .05)], w * .30, 0, f - .10, n=12)
    P.cyl("chrome", w * .30, h + .05, f - .10, .006, .012, 6)
    P.box("paper", -.25, -.05, h, h + .03, f - .22, f - .08, skip="b")
    P.box("black", .15, .35, h, h + .012, f - .20, f - .07, skip="b")


@part("rack_keys", "hotel", mount="wall", tint=("wood",))
def rack_keys(P, wood="walnut", w=1.2, h=.9):
    """Old-fashioned key rack with pigeonholes, its foot at y = 0 of the part: hang it 1.2 m up. No numbers."""
    P.box(wood, -w / 2, w / 2, 0, h, 0, .02, only="lrtb")
    P.box(shade(wood, .7), -w / 2, w / 2, 0, h, 0, .012, only="f")
    m, n = 8, 5
    for i in range(m + 1):
        x = -w / 2 + (w - .018) * i / m
        P.box(wood, x, x + .018, 0, h, .012, .13)
    for j in range(n + 1):
        y = (h - .018) * j / n
        P.box(wood, -w / 2, w / 2, y, y + .018, .012, .129, skip="lr" if 0 < j < n else "")
    R = rng("keys")
    for i in range(m if P.near else 0):
        for j in range(n):
            x, y = -w / 2 + (w - .018) * (i + .5) / m + .009, (h - .018) * j / n + .018
            if R.random() < .7:
                P.box("brass", x - .003, x + .003, y + .10, y + .13, .012, .03, skip="k")
                P.box("brass", x - .009, x + .009, y + .035, y + .10, .020, .028)
            if R.random() < .3:
                P.box("paper", x + .02, x + .024, y, y + .11, .03, .12)


@part("cart_luggage", "hotel", tint=("carpet",))
def cart_luggage(P, carpet="burgundy"):
    """Bellhop's trolley: a brass cage over a carpeted deck, a hanging bar, two cases on it."""
    P.solid(-.55, .55, 0, 1.75, -.30, .30)
    P.bev(carpet, -.52, .52, .18, .23, -.28, .28, .05, "v")
    P.tube("brass", [(-.50, .24, .29), (.50, .24, .29), (.54, .24, .25), (.54, .24, -.25), (.50, .24, -.29), (-.50, .24, -.29), (-.54, .24, -.25), (-.54, .24, .25)], .012, 5, closed=True)
    for x in (-.42, .42):
        for z in (-.2, .2):
            P.cyl("black", x - .018, .08, z, .08, .036, 10, axis="x", caps="01")
            P.box("brass", x - .024, x + .024, .15, .18, z - .03, z + .03, skip="t")
    for z in (-.24, .24):
        k = 4 if P.near else 2
        arch = [(-.50, .24, z), (-.50, 1.45, z)] + [(-.50 + .22 * (1 - math.cos(t)), 1.45 + .30 * math.sin(t), z * (1 - .4 * t / (math.pi / 2))) for t in (math.pi / 2 * i / k for i in range(1, k + 1))]
        P.tube("brass", arch + [(-x, y, q) for x, y, q in arch[::-1]], .015, 6)
    P.tube("brass", [(-.28, 1.75, -.15), (-.28, 1.75, .15)], .012, 5)
    P.tube("brass", [(.28, 1.75, -.15), (.28, 1.75, .15)], .012, 5)
    P.tube("brass", [(-.28, 1.75, 0), (.28, 1.75, 0)], .012, 5)
    with P.at(-.20, .23, 0, ry=90):
        suitcase(P, "navy/plain")
    with P.at(.16, .23, .02, ry=84):
        suitcase(P, "tan", h=.50, w=.38)


@part("suitcase", "hotel", tint=("shell",))
def suitcase(P, shell="teal/plain", w=.44, h=.66, d=.26):
    """Hard suitcase on wheels with its handle up."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    for x in (-w / 2 + .06, w / 2 - .06):
        for z in (-d / 2 + .05, d / 2 - .05):
            P.cyl("black", x - .01, .022, z, .022, .02, 7, axis="x", caps="01")
    P.bev(shell, -w / 2, w / 2, .04, h, -d / 2, d / 2, .035)
    for i in range(5 if P.near else 0):
        x = -w / 2 + .08 + (w - .16) * i / 4
        for z, f in ((-d / 2, -1), (d / 2, 1)):
            P.box(shade(shell, .85), x - .008, x + .008, .09, h - .05, *sorted((z, z + f * .004)), skip="k" if f > 0 else "f")
    P.box("black", -w / 2 - .001, w / 2 + .001, .05, h - .01, -.004, .004) if P.near else None
    P.tube("steel", [(-.09, h - .01, -d / 2 + .05), (-.09, h + .30, -d / 2 + .05), (.09, h + .30, -d / 2 + .05), (.09, h - .01, -d / 2 + .05)], .008, 5, caps=False)
    P.box("black", -.09, .09, h + .285, h + .315, -d / 2 + .035, -d / 2 + .065)
    P.box("black", -.07, .07, h + .0, h + .025, -.012, .012)


@part("bag_duffel", "hotel", tint=("cloth",))
def bag_duffel(P, cloth="forest"):
    """Soft travel bag with straps."""
    P.solid(-.3, .3, 0, .3, -.15, .15)
    n = 10 if P.near else 6
    ring = lambda x, k: [(x, .155 + .155 * k * math.sin(2 * math.pi * i / n + .3), .15 * k * math.cos(2 * math.pi * i / n + .3)) for i in range(n + 1)]
    P.sheet(cloth, [ring(.30, .82), ring(.24, 1.0), ring(-.24, 1.0), ring(-.30, .82)])
    for s in (-1, 1):
        P.lathe(shade(cloth, .85), [(.127, 0), (0, .012)], s * .30, .155, 0, "x", n) if s > 0 else P.lathe(shade(cloth, .85), [(0, -.012), (.127, 0)], s * .30, .155, 0, "x", n)
        P.tube("tan", [(-.13, .06, s * .125), (-.12, .28, s * .10), (-.06, .37, s * .03), (.06, .37, s * .03), (.12, .28, s * .10), (.13, .06, s * .125)], .009, 4)


@part("desk_concierge", "hotel", tint=("wood",))
def desk_concierge(P, wood="mahogany", w=1.2, d=.6, h=1.05):
    """Small standing desk for a doorman, with a lamp and a book; he stands at -z."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, 0, .10, -d / 2, d / 2, .015, "t")
    P.box(wood, -w / 2 + .04, w / 2 - .04, .10, h - .04, -d / 2 + .04, d / 2 - .04, skip="tb")
    for a, k, q in ((0, w - .08, d - .08), (90, d - .08, w - .08), (270, d - .08, w - .08)):
        with P.at(ry=a):
            m = 2 if k > .8 else 1
            for i in range(m):
                P.panel(wood, -k / 2 + k * i / m, -k / 2 + k * (i + 1) / m, .11, h - .06, q / 2 + .001, .07, .012, .025)
    P.bev(wood, -w / 2, w / 2, h - .04, h, -d / 2, d / 2, .012, "tb")
    P.lathe("brass", [(.07, h), (.06, h + .015), (.01, h + .03), (.01, h + .30)], -.38, 0, .05, n=10)
    P.lathe(["forest/plain", "forest/plain"], [(.10, h + .27), (.05, h + .37), (.02, h + .38)], -.38, 0, .05, n=12)
    P.lathe("bulb", [(0, h + .285), (.085, h + .29)], -.38, 0, .05, n=12)
    for s in (-1, 1):
        P.poly("paper", [(.12, h + .022, .16), (.12 + s * .18, h + .03, .16), (.12 + s * .18, h + .03, -.12), (.12, h + .022, -.12)][::s])
    P.box("burgundy/plain", -.07, .31, h, h + .02, -.13, .17, skip="b")
    P.lamp(-.38, h + .25, .05, .3)


@part("stand_brochures", "hotel", mount="wall", tint=("wood",))
def stand_brochures(P, wood="oak", w=.8, h=1.6):
    """Rack of leaflets, blank covers."""
    P.solid(-w / 2, w / 2, 0, h, 0, .3)
    for x in (-w / 2, w / 2 - .02):
        P.ext(wood, [(0, 0), (.32, 0), (.32, .12), (.10, h), (0, h)], x, x + .02, "x")
    P.poly(shade(wood, .8), [(-w / 2, .12, .22), (w / 2, .12, .22), (w / 2, h, .04), (-w / 2, h, .04)])
    P.box(wood, -w / 2 + .02, w / 2 - .02, 0, .12, .28, .30, skip="lr")
    R = rng("leaflets")
    cs = [(60, 110, 150), (190, 90, 60), (90, 140, 90), (220, 180, 80), (150, 70, 90), (230, 226, 214), (70, 80, 110)]
    for i in range(5):
        y, z = .14 + .28 * i, .245 - .036 * i
        P.box(wood, -w / 2 + .02, w / 2 - .02, y, y + .07, z + .035, z + .045, skip="lr")
        P.box(wood, -w / 2 + .02, w / 2 - .02, y - .012, y, z - .04, z + .045, skip="lrk")
        for j in range(6):
            a = -w / 2 + .03 + (w - .06) * j / 6
            c = R.choice(cs)
            P.poly(c, [(a + .006, y, z + .026), (a + .115, y, z + .026), (a + .115, y + .20, z + .002), (a + .006, y + .20, z + .002)])
            if P.near:
                P.poly("paper", [(a + .016, y + .155, z + .0088), (a + .105, y + .155, z + .0088), (a + .105, y + .18, z + .0058), (a + .016, y + .18, z + .0058)])


@part("stanchion", "hotel", tint=("rope",))
def stanchion(P, rope="burgundy", w=1.5):
    """Two brass posts with a velvet rope between them."""
    for s in (-1, 1):
        P.solid(s * w / 2 - .12, s * w / 2 + .12, 0, .95, -.12, .12)
        P.lathe("brass", [(.15, 0), (.15, .02), (.03, .05), (.024, .90), (.04, .91), (.04, .93), (.028, .95), (0, .985)], s * w / 2, 0, 0, n=10)
    k = 8 if P.near else 4
    P.tube(rope, [(-w / 2 + w * i / k, .86 - .26 * (1 - (2 * i / k - 1) ** 2), 0) for i in range(k + 1)], .018, 6)


@part("safe_wall", "hotel", mount="top")
def safe_wall(P):
    """Small room safe for a wardrobe shelf."""
    P.bev("charcoal", -.20, .20, 0, .22, -.17, .17, .006)
    P.box("smoke", -.175, .175, .02, .20, .17, .176, skip="k")
    P.box("screen", -.10, .0, .13, .16, .176, .177, only="f")
    for i in range(3 if P.near else 0):
        for j in range(3):
            P.box("pale", -.095 + .035 * j, -.07 + .035 * j, .045 + .025 * i, .062 + .025 * i, .176, .178, skip="k")
    P.cyl("chrome", .10, .11, .176, .028, .02, 12, axis="z")


@part("tray_room", "hotel", mount="top")
def tray_room(P):
    """Tray with a teapot, two cups and a covered dish."""
    P.bev("walnut", -.26, .26, 0, .015, -.18, .18, .03, "v")
    P.lathe("porcelain", [(.035, .015), (.065, .05), (.060, .10), (.03, .125), (.010, .135), (.012, .145), (0, .15)], -.13, 0, -.04, n=10)
    P.tube("porcelain", [(-.075, .06, -.04), (-.045, .08, -.04), (-.03, .115, -.04)], [.012, .009, .007], 5)
    P.tube("porcelain", [(-.19, .10, -.04), (-.225, .09, -.04), (-.215, .05, -.04), (-.185, .045, -.04)], .006, 4)
    for x, z in ((-.05, .10), (-.17, .10)):
        P.lathe("porcelain", [(.05, .016), (.052, .022), (.02, .018)], x, 0, z, n=10)
        P.lathe(["porcelain", "porcelain", "porcelain", (110, 66, 36)], [(.018, .02), (.036, .062), (.032, .062), (.028, .05), (0, .05)], x, 0, z, n=9)
    P.lathe("chrome", [(.11, .015), (.11, .03), (.08, .085), (.03, .105), (.010, .11), (.013, .13), (0, .135)], .12, 0, 0, n=14)


parts = family(__name__)
