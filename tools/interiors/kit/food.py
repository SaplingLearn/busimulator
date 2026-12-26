"""Dining halls, cafes, bars and their kitchens."""
from ._draw import MATERIALS, family, lit, part, rng, shade
from .shop import GOODS

FOODS = [(170, 104, 54), (206, 160, 78), (92, 128, 58), (188, 62, 42), (224, 200, 142), (120, 74, 46), (214, 128, 58), (236, 226, 196)]


def pan(P, x0, x1, z0, z1, y, key, metal="stainless", c=None):
    """A steel food pan let into a counter at height y, heaped with something."""
    R = rng("pan", key)
    c = c or R.choice(FOODS)
    P.ring(metal, (x0, x1, z0, z1), (x0 + .015, x1 - .015, z0 + .015, z1 - .015), y + .006)
    P.box(metal, x0, x1, y, y + .006, z0, z1, only="f")
    a, b, e, f = x0 + .015, x1 - .015, z0 + .015, z1 - .015
    if not P.near:
        return P.poly(c, [(a, y - .01, f), (b, y - .01, f), (b, y - .01, e), (a, y - .01, e)])
    P.box(shade(metal, .8), a, b, y - .05, y + .006, e - .001, e, only="f")
    P.box(shade(metal, .8), a, b, y - .05, y + .006, f, f + .001, only="k")
    P.box(shade(metal, .8), a - .001, a, y - .05, y + .006, e, f, only="r")
    P.box(shade(metal, .8), b, b + .001, y - .05, y + .006, e, f, only="l")
    n, m = 5, 5                                            # an uneven heap
    h = [[y - .035 + (.035 * R.random() if 0 < i < n and 0 < j < m else 0) + .015 for i in range(n + 1)] for j in range(m + 1)]
    for j in range(m):
        for i in range(n):
            X = lambda q: a + (b - a) * q / n
            Z = lambda q: f - (f - e) * q / m
            P.poly(shade(c, R.uniform(.78, 1.08)), [(X(i), h[j][i], Z(j)), (X(i + 1), h[j][i + 1], Z(j)), (X(i + 1), h[j + 1][i + 1], Z(j + 1)), (X(i), h[j + 1][i], Z(j + 1))])


def guard(P, x0, x1, y, z, h=.48, metal="stainless"):
    """A sneeze guard: a sloping pane and a shelf of glass on posts; diners at +z."""
    n = max(2, round((x1 - x0) / 1.2) + 1)
    for i in range(n):
        x = x0 + .03 + (x1 - x0 - .06) * i / (n - 1)
        P.tube(metal, [(x, y, z - .10), (x, y + h * .45, z), (x, y + h, z - .14)], .012, 6)
    P.poly("glass", [(x0, y + h * .42, z + .008), (x1, y + h * .42, z + .008), (x1, y + h, z - .135), (x0, y + h, z - .135)], two=True)
    P.box("glass", x0, x1, y + h, y + h + .01, z - .45, z - .10, skip="")


def tray_rail(P, x0, x1, y, z, metal="stainless"):
    """Three bars on brackets for sliding trays, out from z."""
    for i in range(3):
        P.tube(metal, [(x0, y, z + .07 + .10 * i), (x1, y, z + .07 + .10 * i)], .012, 6)
    n = max(2, round((x1 - x0) / 1.0) + 1)
    for i in range(n):
        x = x0 + .08 + (x1 - x0 - .16) * i / (n - 1)
        P.ext(metal, [(z, y - .15), (z + .03, y - .15), (z + .31, y - .03), (z + .31, y - .012), (z, y - .012)], x - .008, x + .008, "x")


@part("counter_hot", "food", tint=("front",))
def counter_hot(P, front="oak", w=2.4, d=.8, h=.9):
    """Serving counter, 2.4 m: six hot pans under lamps, a sneeze guard, a tray rail. Diners at +z, cooks at -z."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.solid(-w / 2, w / 2, .7, h, d / 2, d / 2 + .32)
    _counter(P, front, w, d, h)
    P.ring("stainless", (-w / 2, w / 2, -d / 2, d / 2), (-w / 2 + .08, w / 2 - .08, -d / 2 + .10, d / 2 - .16), h)
    for i in range(6):
        x = -w / 2 + .08 + (w - .16) * i / 6
        pan(P, x + .004, x + (w - .16) / 6 - .004, -d / 2 + .105, d / 2 - .165, h - .004, ("hot", i))
    guard(P, -w / 2 + .02, w / 2 - .02, h, d / 2 - .06)
    for x in (-w / 4, w / 4):
        P.box("charcoal", x - .4, x + .4, h + .43, h + .47, -.10, .02)
        P.box(lit((255, 170, 90)), x - .38, x + .38, h + .428, h + .43, -.09, .01, only="b")
        P.lamp(x, h + .3, 0, .3, (255, 190, 120))
    tray_rail(P, -w / 2, w / 2, .86, d / 2)


def _counter(P, front, w, d, h):
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .10, -d / 2 + .05, d / 2 - .05)
    P.box(front, -w / 2, w / 2, .10, h - .04, -d / 2, d / 2, skip="tb")
    P.box("stainless", -w / 2, w / 2, h - .04, h, -d / 2 - .005, d / 2 + .005, skip="tb")
    n = round(w / .6)
    for i in range(1, n):
        x = -w / 2 + w * i / n
        P.box(shade(front, .6), x - .002, x + .002, .10, h - .04, d / 2, d / 2 + .0008, only="f")


@part("counter_salad", "food", tint=("front",))
def counter_salad(P, front="white", w=2.4, d=1.0, h=.88):
    """Self-service salad bar, open on both sides, twelve pans on ice under a double guard."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    _counter(P, front, w, d, h)
    P.ring("stainless", (-w / 2, w / 2, -d / 2, d / 2), (-w / 2 + .08, w / 2 - .08, -d / 2 + .14, d / 2 - .14), h)
    for i in range(6):
        x = -w / 2 + .08 + (w - .16) * i / 6
        for j in range(2):
            z = -d / 2 + .145 + (d - .29) / 2 * j
            pan(P, x + .004, x + (w - .16) / 6 - .004, z, z + (d - .29) / 2 - .008, h - .004, ("salad", i, j), c=[(92, 142, 58), (190, 56, 40), (226, 190, 72), (222, 226, 190), (112, 60, 72), (214, 118, 50), (150, 170, 84), (110, 74, 46), (236, 232, 214), (74, 100, 52), (200, 150, 90), (170, 60, 60)][i + 6 * j])
    for x in (-w / 2 + .06, 0, w / 2 - .06):
        P.tube("stainless", [(x, h, 0), (x, h + .55, 0)], .016, 6)
    P.box("glass", -w / 2 + .03, w / 2 - .03, h + .55, h + .56, -.18, .18)
    P.box("tube", -w / 2 + .1, w / 2 - .1, h + .535, h + .55, -.03, .03, skip="t")
    for s in (-1, 1):
        q = [(-w / 2 + .03, h + .28, s * .40), (w / 2 - .03, h + .28, s * .40), (w / 2 - .03, h + .55, s * .18), (-w / 2 + .03, h + .55, s * .18)]
        P.poly("glass", q, two=True)
    P.lamp(0, h + .45, 0, .6, "tube")


@part("counter_plain", "food", tint=("front", "top"))
def counter_plain(P, front="oak", top="granite", w=1.2, d=.7, h=1.0):
    """1.2 m of plain counter, to set end to end; diners at +z, shelves open behind."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("black", -w / 2, w / 2, 0, .1, d / 2 - .08, d / 2 - .06, only="f")
    P.box(front, -w / 2, w / 2, .1, h - .04, d / 2 - .03, d / 2 - .001, skip="bt")
    for i in range(2):
        P.panel(front, -w / 2 + w * i / 2, -w / 2 + w * (i + 1) / 2, .1, h - .04, d / 2, .055, .008, .012)
    for x in (-w / 2, w / 2 - .02):
        P.box(shade(front, .9), x, x + .02, 0, h - .04, -d / 2, d / 2 - .03)
    for y in (.12, .5):
        P.box("white", -w / 2 + .02, w / 2 - .02, y, y + .02, -d / 2 + .01, d / 2 - .03, skip="lrf")
    P.bev(top, -w / 2, w / 2, h - .04, h, -d / 2 - .01, d / 2 + .04, .006, "", skip="")


@part("counter_pastry", "food", tint=("front",))
def counter_pastry(P, front="oak_dark", w=1.2, d=.75, h=1.25):
    """Glass pastry case with three shelves of cakes and rolls, a wooden front below."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .1, -d / 2 + .05, d / 2 - .05)
    P.box(front, -w / 2, w / 2, .1, .5, -d / 2, d / 2, skip="b")
    for i in range(2):
        P.panel(front, -w / 2 + w * i / 2, -w / 2 + w * (i + 1) / 2, .1, .5, d / 2 + .001, .05)
    for x in (-w / 2, w / 2 - .02):
        P.ext("charcoal", [(-d / 2, .5), (-d / 2 + .03, .5), (-d / 2 + .03, h - .02), (-d / 2, h - .02)], x, x + .02, "x")
        P.poly("glass", [(x + .01, .5, d / 2), (x + .01, .5, -d / 2 + .03), (x + .01, h - .02, -d / 2 + .03), (x + .01, h - .02, d / 2 - .22), (x + .01, h - .16, d / 2 - .03)], two=True)
    P.poly("glass", [(-w / 2, .5, d / 2 - .005), (w / 2, .5, d / 2 - .005), (w / 2, h - .16, d / 2 - .03), (-w / 2, h - .16, d / 2 - .03)])
    P.poly("glass", [(-w / 2, h - .16, d / 2 - .03), (w / 2, h - .16, d / 2 - .03), (w / 2, h - .02, d / 2 - .22), (-w / 2, h - .02, d / 2 - .22)])
    P.box("stainless", -w / 2, w / 2, h - .02, h, -d / 2, d / 2 - .20)
    P.box("tube", -w / 2 + .04, w / 2 - .04, h - .035, h - .02, d / 2 - .27, d / 2 - .24, skip="t")
    P.box("charcoal", -w / 2 + .02, w / 2 - .02, .5, h - .02, -d / 2 + .01, -d / 2 + .02, only="fk")
    R = rng("cakes")
    for i, (y, q) in enumerate(((.501, .02), (.74, .08), (.97, .16))):
        if i:
            P.box("glass", -w / 2 + .02, w / 2 - .02, y - .010, y, -d / 2 + .04, d / 2 - q, skip="lrk")
        z1 = d / 2 - q - .03
        for j in range(4):
            x = -w / 2 + .05 + (w - .1) * (j + .5) / 4
            P.box("white", x - .125, x + .125, y, y + .012, z1 - .30, z1, skip="b")
            k, c = R.randint(0, 3), R.choice(((196, 134, 70), (156, 92, 48), (226, 196, 140), (92, 54, 38), (220, 160, 160)))
            for u in range(3):
                for v in range(3 if P.near else 0):
                    a, b = x - .08 + .08 * u, z1 - .05 - .095 * v
                    if k == 0:
                        P.lathe([shade(c, .8), c, shade(c, .9)], [(.026, 0), (.036, .035), (.028, .055), (0, .062)], a, y + .012, b, n=6)
                    elif k == 1:
                        P.box({"t": shade(c, 1.1), "": c}, a - .032, a + .032, y + .012, y + .055, b - .038, b + .038, skip="kb")
                    elif k == 2:
                        P.ext(c, [(a - .036, y + .012), (a + .036, y + .012), (a + .026, y + .044), (a, y + .054), (a - .026, y + .044)], b - .032, b + .032, "z", skip=(0,), caps="1")
                    else:
                        P.lathe([c, shade(c, .85)], [(.036, .008), (.040, .022), (.016, .034)], a, y + .012, b, n=7)
            if not P.near:
                P.box(c, x - .11, x + .11, y + .012, y + .055, z1 - .28, z1 - .02, skip="kb")
    P.lamp(0, h + .1, d / 2, .4)


@part("trays", "food", mount="top", tint=("tray",))
def trays(P, tray="orange/plain", n=14):
    """Stack of cafeteria trays."""
    for i in range(n if P.near else 1):
        y = .012 * i
        P.bev(shade(tray, .82 + .18 * (i % 2)), -.225, .225, y, y + (.0115 if P.near else .012 * n), -.17, .17, .03, "v", skip="t" if i < n - 1 and P.near else "")
    y = .012 * n
    P.box(shade(tray, .8), -.20, .20, y, y + .0006, -.145, .145, only="t")


@part("tray_meal", "food", mount="top", tint=("tray",))
def tray_meal(P, tray="smoke"):
    """Tray with a plate of food, a bowl, a glass and cutlery."""
    P.bev(tray, -.225, .225, 0, .014, -.17, .17, .03, "v")
    with P.at(.0, .0145, .02):
        plate_(P, True)
    with P.at(-.15, .0145, -.09):
        P.lathe(["white", "white", (196, 96, 48)], [(.03, 0), (.062, .042), (.056, .038), (0, .036)], n=10)
    P.lathe(["glass", "glass"], [(.030, .0145), (.036, .075), (.037, .12)], .155, 0, -.09, n=8)
    P.cyl((214, 140, 50), .155, .0145, -.09, .029, .06, 8, r1=.034)
    fork_(P, -.155, .0148, .05)
    fork_(P, .155, .0148, .05, True)


def fork_(P, x, y, z, knife=False):
    if not P.near:
        return
    P.box("chrome", x - .005, x + .005, y, y + .002, z - .02, z + .09, skip="b")
    if knife:
        P.box("chrome", x - .008, x + .008, y, y + .002, z - .11, z - .02, skip="b")
    else:
        P.box("chrome", x - .011, x + .011, y, y + .002, z - .055, z - .02, skip="b")
        for i in (-1, 0, 1):
            P.box("chrome", x + .008 * i - .002, x + .008 * i + .002, y, y + .002, z - .10, z - .055, skip="b")


def plate_(P, meal=False, r=.125):
    P.lathe(["white", "white", "white", shade("white", .9)], [(r * .6, 0), (r, .018), (r * .97, .020), (r * .62, .006), (0, .006)], n=14)
    if meal and P.near:
        P.lathe((188, 120, 60), [(.045, .006), (.042, .024), (0, .032)], -.03, 0, .02, n=7)
        P.lathe((92, 134, 60), [(.04, .006), (.034, .024), (0, .034)], .04, 0, -.02, n=6)
        P.lathe((236, 222, 176), [(.032, .006), (.03, .02), (0, .03)], .02, 0, .05, n=6)


@part("place_setting", "food", mount="top", tint=("napkin",))
def place_setting(P, napkin="burgundy"):
    """Plate, side plate, cutlery, a glass and a folded napkin; the diner at +z."""
    plate_(P)
    with P.at(-.21, 0, -.08):
        plate_(P, r=.075)
    fork_(P, -.16, .0005, .03)
    fork_(P, .155, .0005, .03, True)
    P.lathe(["glass", "glass", "glass", "glass"], [(.033, 0), (.004, .008), (.004, .08), (.036, .11), (.032, .19)], .17, 0, -.13, n=10)
    P.ext(napkin, [(-.05, .0062), (.05, .0062), (0, .09)], -.004, .004, "z") if not P.near else P.lathe(napkin, [(.055, .0062), (.02, .05), (.0, .10)], n=5)


@part("condiments", "food", mount="top")
def condiments(P):
    """Napkin holder, salt, pepper, two squeeze bottles."""
    P.box("stainless", -.06, .06, 0, .10, -.03, -.026)
    P.box("stainless", -.06, .06, 0, .10, .026, .03)
    P.box("paper", -.058, .058, .004, .12, -.024, .024)
    for x, c in ((.09, "white"), (.125, "charcoal")):
        P.lathe(["glass", "chrome", "chrome"], [(.015, 0), (.014, .055), (.014, .07), (0, .076)], x, 0, .01, n=7)
        P.cyl(c, x, 0, .01, .012, .04, 6)
    for x, c in ((-.10, "sign_red"), (-.145, "sign_yellow")):
        P.lathe(c, [(.025, 0), (.026, .12), (.006, .15), (.004, .18), (0, .18)], x, 0, .0, n=8)


@part("drinks_machine", "food", mount="top", tint=("body",))
def drinks_machine(P, body="charcoal", w=.75):
    """Fizzy-drink dispenser with eight valves and an ice chute."""
    P.bev(body, -w / 2, w / 2, .10, .95, -.38, .05, .012, "tv")
    P.bev(body, -w / 2, w / 2, .52, .95, .05, .22, .012, "tvb", skip="k")
    P.box("stainless", -w / 2, w / 2, 0, .10, -.38, .26)
    P.box("charcoal", -w / 2 + .02, w / 2 - .02, .1, .1008, .06, .25, only="t")
    P.box(lit((206, 220, 230)), -w / 2 + .03, w / 2 - .03, .62, .92, .22, .222, only="f")
    P.box("stainless", -w / 2 + .02, w / 2 - .02, .10, .52, .05, .052, only="f")
    for i in range(8):
        x = -w / 2 + w * (i + .5) / 8
        P.box(GOODS[i], x - .032, x + .032, .66, .80, .222, .224, only="f")
        P.box("black", x - .02, x + .02, .42, .52, .08, .17)
        P.box("pale", x - .015, x + .015, .36, .42, .13, .15)


@part("coffee_urn", "food", mount="top")
def coffee_urn(P):
    """Pair of steel coffee urns with taps."""
    for x in (-.17, .17):
        P.lathe(["black", "stainless", "stainless", "stainless", "stainless", "black"], [(.13, 0), (.13, .04), (.14, .05), (.14, .42), (.12, .46), (.03, .48), (.02, .52)], x, 0, 0, n=14, caps="1")
        P.box("black", x - .012, x + .012, .09, .13, .13, .19)
        P.box("chrome", x - .008, x + .008, .06, .09, .172, .188)
        P.box("black", x - .01, x + .01, .13, .165, .17, .185)
        for s in (-1, 1):
            P.box("black", *sorted((x + s * .135, x + s * .175)), .34, .36, -.03, .03)


@part("espresso_machine", "food", mount="top", tint=("body",))
def espresso_machine(P, body="stainless", w=.78):
    """Two-group espresso machine: portafilters, steam wands, cups on top. The barista at +z."""
    P.bev(body, -w / 2, w / 2, .06, .16, -.28, .26, .012, "tvb")
    for x in (-w / 2 + .06, w / 2 - .06):
        for z in (-.22, .20):
            P.cyl("black", x, 0, z, .022, .06, 8)
    P.box("charcoal", -w / 2 + .05, w / 2 - .05, .16, .1606, .02, .24, only="t")
    for i in range(9 if P.near else 0):
        P.box("stainless", -w / 2 + .06, w / 2 - .06, .1612, .164, .03 + .023 * i, .042 + .023 * i, skip="b")
    P.box(body, -w / 2 + .02, w / 2 - .02, .16, .36, -.27, -.02)
    P.ext(body, [(-.28, .36), (.14, .36), (.18, .40), (.14, .50), (-.28, .50)], -w / 2, w / 2, "x")
    for x in (-w * .22, w * .22):
        P.lathe("chrome", [(.040, .30), (.042, .33), (.036, .36)], x, 0, .08, n=10, caps="0")
        P.lathe("chrome", [(.034, .26), (.036, .30)], x, 0, .08, n=10, caps="0")
        P.tube("black", [(x, .285, .11), (x, .275, .24)], [.012, .016], 6)
        for q in (-.012, .012):
            P.tube("chrome", [(x + q, .262, .08), (x + q, .235, .08)], .006, 5)
        P.lathe(["white", "white", "white"], [(.022, .164), (.030, .20), (.027, .20), (.022, .175)], x, 0, .08, n=8)
        for k in range(4 if P.near else 0):
            P.box("pale", x - .045 + .025 * k, x - .028 + .025 * k, .415, .435, .165, .180, skip="k")
    for s in (-1, 1):
        P.tube("chrome", [(s * (w / 2 - .05), .42, .15), (s * (w / 2 - .04), .40, .20), (s * (w / 2 - .07), .19, .23)], .006, 5)
        P.cyl("black", s * (w / 2 - .06), .45, .155, .02, .03, 8, axis="z")
    P.lathe("paper", [(.03, 0), (.03, .008)], 0, .445, .155, "z", 10, caps="1")
    P.tube("chrome", [(-w / 2 + .02, .50, -.26), (-w / 2 + .02, .55, -.26), (-w / 2 + .02, .55, .10), (w / 2 - .02, .55, .10), (w / 2 - .02, .55, -.26), (w / 2 - .02, .50, -.26)], .006, 4)
    for i in range(7 if P.near else 0):
        for j in range(2):
            P.lathe("white", [(.024, .501), (.033, .550), (.022, .515), (0, .515)], -w / 2 + .09 + .1 * i, 0, -.18 + .13 * j, n=6)
    if not P.near:
        P.box("white", -w / 2 + .06, w / 2 - .06, .50, .54, -.23, .05)


@part("coffee_grinder", "food", mount="top")
def coffee_grinder(P):
    """Coffee grinder with a hopper of beans."""
    P.bev("black", -.10, .10, 0, .05, -.15, .17, .01, "tv")
    P.bev("black", -.085, .085, .05, .36, -.14, .04, .015, "tv")
    P.lathe(["glass", "glass", "black"], [(.05, .36), (.085, .46), (.09, .56), (0, .565)], 0, 0, -.05, n=10)
    P.lathe((70, 42, 28), [(.045, .362), (.078, .46), (0, .47)], 0, 0, -.05, n=8)
    P.box("chrome", -.045, .045, .17, .25, .04, .12)
    P.box("chrome", -.012, .012, .11, .125, .04, .14)


@part("beer_taps", "food", mount="top", tint=("metal",))
def beer_taps(P, metal="brass", n=5):
    """Tower with five beer taps over a drip tray; the barman at -z."""
    w = .14 * n
    for s in (-1, 1):
        P.lathe(metal, [(.05, 0), (.05, .02), (.03, .04), (.026, .32)], s * w * .36, 0, 0, n=10)
    P.tube(metal, [(-w / 2 - .02, .35, 0), (w / 2 + .02, .35, 0)], .045, 10)
    for i in range(n):
        x = -w / 2 + .14 * (i + .5)
        P.tube("chrome", [(x, .35, -.03), (x, .345, -.10), (x, .27, -.12)], .011, 6)
        P.lathe([("black", "forest/plain", "burgundy/plain", "cream", "navy/plain")[i % 5]] * 4, [(.010, .345), (.016, .42), (.022, .55), (.014, .60), (0, .605)], x, 0, -.075, n=8)
    P.box("stainless", -w / 2, w / 2, 0, .015, -.24, -.06)


@part("glasses_row", "food", mount="top")
def glasses_row(P):
    """Two rows of upturned glasses on a bar mat."""
    P.box("rubber", -.30, .30, 0, .008, -.09, .09)
    for i in range(8):
        for j in range(2):
            x, z = -.262 + .075 * i, -.042 + .084 * j
            P.lathe(["glass", "glass", "glass"], [(.034, .008), (.028, .13), (.028, .14), (0, .14)], x, 0, z, n=8)


@part("bar_counter", "food", tint=("wood", "top"))
def bar_counter(P, wood="oak_dark", top="mahogany", w=1.8, h=1.08, d=.65):
    """1.8 m of bar, to set end to end: panels, a brass foot rail, a thick top with a rounded nose. Guests at +z."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    f = d / 2 - .22
    P.box(wood, -w / 2, w / 2, 0, h - .05, f - .06, f, skip="ft")
    for i in range(3):
        P.panel(wood, -w / 2 + w * i / 3, -w / 2 + w * (i + 1) / 3, .16, h - .14, f, (.05, .06, .06), .012, .02)
    P.run(wood, [(f + .03, 0), (f + .03, .13), (f + .015, .15), (f, .16)], -w / 2, w / 2, "01", f - .02)
    P.run(wood, [(f, h - .14), (f + .02, h - .13), (f + .05, h - .07), (f + .07, h - .05)], -w / 2, w / 2, "01", f - .02)
    P.ext(top, [(-d / 2, h - .05), (d / 2 - .02, h - .05), (d / 2, h - .035), (d / 2, h - .012), (d / 2 - .012, h), (-d / 2, h)], -w / 2, w / 2, "x")
    P.tube("brass", [(-w / 2, .18, f + .16), (w / 2, .18, f + .16)], .022, 8)
    for x in (-w / 2 + .3, w / 2 - .3):
        P.tube("brass", [(x, .10, f + .02), (x, .11, f + .10), (x, .17, f + .16)], .012, 6)
    for x in (-w / 2, 0, w / 2 - .02):
        P.box(shade(wood, .85), x, x + .02, 0, h - .05, -d / 2 + .02, f - .06)
    for y in (.12, .55):
        P.box(shade(wood, .9), -w / 2 + .02, w / 2 - .02, y, y + .02, -d / 2 + .03, f - .06, skip="lrf")
    R = rng("under")
    for i in range(6 if P.near else 0):
        x = -w / 2 + .16 + .28 * i
        P.box(R.choice(("pale", "charcoal", (120, 84, 54))), x - .09, x + .09, .57, .57 + R.uniform(.12, .26), -d / 2 + .06, -d / 2 + .3)


def bottle(P, x, y, z, c, h=.30, r=.037, label="paper", n=8):
    """A bottle seen from the front only."""
    if not P.near:
        return P.box(c, x - r, x + r, y, y + h * .85, z - r, z + r, skip="kbt")
    P.lathe([c, label, c, c], [(r, 0), (r, h * .18), (r, h * .50), (r * .36, h * .74), (r * .36, h)], x, y, z, n=n, turn=180, sweep=180, caps="1")


@part("back_bar", "food", mount="wall", tint=("wood",))
def back_bar(P, wood="oak_dark", w=2.4, h=2.5):
    """Back bar 2.4 m wide: cupboards below, a mirror and three shelves of bottles, pilasters and a cornice."""
    P.solid(-w / 2, w / 2, 0, .95, 0, .5)
    P.solid(-w / 2, w / 2, .95, 2, 0, .26)
    P.box(wood, -w / 2, w / 2, .08, .91, 0, .48, skip="k")
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .08, .4, .42, only="f")
    for i in range(4):
        a = -w / 2 + .02 + (w - .04) * i / 4
        P.panel(wood, a, a + (w - .04) / 4, .1, .9, .481, .06, .010, .018)
        P.knob("brass", a + (w - .04) / 4 * (.86 if i % 2 == 0 else .14), .62, .481)
    P.bev(shade(wood, .8), -w / 2 - .01, w / 2 + .01, .91, .95, 0, .52, .008, "tb")
    P.box("mirror", -w / 2 + .1, w / 2 - .1, .95, h - .3, 0, .02, only="f")
    for x in (-w / 2, -.05, w / 2 - .1):
        P.box(wood, x, x + .1, .95, h - .3, 0, .25)
        P.panel(wood, x, x + .1, 1.0, h - .34, .251, .02, .006, .008) if P.near else None
    P.box(wood, -w / 2, w / 2, h - .3, h - .12, 0, .26)
    P.run(wood, [(.26, h - .14), (.28, h - .12), (.29, h - .09), (.34, h - .03), (.36, h - .02), (.36, h), (0, h)], -w / 2 - .06, w / 2 + .06, "01")
    R = rng("bottles")
    cs = [(46, 74, 50), (120, 66, 30), (188, 196, 190), (52, 34, 28), (170, 110, 44), (70, 96, 122), (140, 36, 34), (206, 190, 140)]
    for i, y in enumerate((.951, 1.32, 1.66)):
        if i:
            P.box(wood, -w / 2 + .1, w / 2 - .1, y - .022, y, .02, .21, skip="k")
        for a, b in ((-w / 2 + .12, -.07), (.07, w / 2 - .12)):
            n = 9 if P.near else 5
            for j in range(n):
                bottle(P, a + (b - a) * (j + .5) / n, y, .10 + .035 * (j % 2), R.choice(cs), R.uniform(.24, .32), .036 if P.near else .07, R.choice(("paper", "cream", "black", (180, 60, 50))), 6)
    P.lamp(0, h - .4, .4, .5)


@part("menu_board", "food", mount="ceiling", w=2.4)
@part("menu_board_small", "food", mount="ceiling", w=1.2)
def menu_board(P, w=2.4, drop=.95, h=.6):
    """Lit menu panels over a counter, hung from the ceiling, with rows of blank bars for the dishes."""
    n = round(w / .6)
    y = -drop
    P.box("charcoal", -w / 2, w / 2, y - .03, y + h + .03, -.05, 0)
    for x in (-w / 2 + .1, w / 2 - .1):
        P.tube("black", [(x, 0, -.025), (x, y + h, -.025)], .008, 4, caps=False)
    R = rng("menu", w)
    for i in range(n):
        a = -w / 2 + .6 * i + .015
        b = a + .57
        P.box(lit((46, 44, 46) if i % 2 else (222, 214, 196)), a, b, y, y + h, 0, .004, only="f")
        c, k = (lit((236, 226, 206)), lit((206, 150, 70))) if i % 2 else (lit((70, 62, 56)), lit((170, 74, 50)))
        P.box(k, a + .05, a + .05 + R.uniform(.2, .32), y + h - .10, y + h - .06, .004, .0052, only="f")
        for j in range(6 if P.near else 0):
            q = y + h - .17 - .065 * j
            P.box(c, a + .05, a + .05 + R.uniform(.16, .33), q, q + .018, .004, .0052, only="f")
            P.box(c, b - .10, b - .05, q, q + .018, .004, .0052, only="f")
    P.lamp(0, y + h / 2, .3, .4)


# ---- kitchens behind ---------------------------------------------------------------------------------

@part("range_restaurant", "food", mount="wall")
def range_restaurant(P, w=.92, d=.85, h=.92):
    """Six-burner restaurant range with an oven and a high shelf."""
    s = "stainless"
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    for x in (-w / 2 + .05, w / 2 - .05):
        for z in (.08, d - .1):
            P.cyl("steel", x, 0, z, .022, .15, 8)
    P.box(s, -w / 2, w / 2, .15, h - .03, .02, d - .04)
    P.box("black", -w / 2, w / 2, h - .03, h, .02, d - .06)
    P.box(s, -w / 2, w / 2, h, 1.45, 0, .03)
    P.box(s, -w / 2, w / 2, 1.42, 1.45, .03, .28)
    P.bev(s, -w / 2 + .06, w / 2 - .06, .22, .66, d - .04, d - .01, .008, "tvb", skip="k")
    P.tube("chrome", [(-w / 2 + .12, .62, d - .012), (-w / 2 + .12, .62, d + .03), (w / 2 - .12, .62, d + .03), (w / 2 - .12, .62, d - .012)], .012, 6, caps=False)
    for i in range(7):
        P.cyl("black", -w / 2 + w * (i + .5) / 7, .79, d - .04, .024, .03, 8, axis="z")
    for i in range(3):
        for j in range(2):
            x, z = -w / 2 + w * (i + .5) / 3, .22 + .32 * j
            P.lathe("charcoal", [(.05, h), (.03, h + .015), (0, h + .015)], x, 0, z, n=8)
            for k in range(4):
                with P.at(x, h + .022, z, ry=45 + 90 * k):
                    P.box("iron", .03, .19, 0, .018, -.007, .007, skip="b")
            for q in (-.142, .134):
                P.box("iron", x + q, x + q + .008, h + .0, h + .038, z - .15, z + .15, skip="b")
    P.lathe(["stainless", "stainless", "stainless"], [(.12, h + .04), (.125, h + .22), (.118, h + .22), (.115, h + .18)], -w / 3, 0, .22, n=12)
    P.cyl((168, 92, 44), -w / 3, h + .185, .22, .1165, .001, 12)
    P.lathe("iron", [(.10, h + .04), (.13, h + .075), (.125, h + .075), (.10, h + .046), (0, h + .046)], w / 3, 0, .54, n=12)
    P.tube("iron", [(w / 3, h + .07, .66), (w / 3, h + .10, .90)], (.025, .010))


@part("fryer", "food", mount="wall")
def fryer(P, w=.4, d=.8, h=.92):
    """Deep fryer with two baskets."""
    s = "stainless"
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(s, -w / 2, w / 2, .1, h, 0, d - .04, skip="t")
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .1, .04, d - .1)
    P.box(s, -w / 2, w / 2, h, 1.15, 0, .05)
    P.ring(s, (-w / 2, w / 2, .05, d - .04), (-w / 2 + .04, w / 2 - .04, .22, d - .12), h)
    P.well(s, -w / 2 + .04, w / 2 - .04, .22, d - .12, h, .10, .002, None, (190, 140, 50))
    P.bev(s, -w / 2 + .02, w / 2 - .02, .16, .62, d - .04, d - .02, .006, skip="k")
    P.pull("chrome", w / 2 - .06, .45, d - .02, .14, True)
    for x in (-.075, .075):
        P.box("steel", x - .06, x + .06, h - .06, h + .06, .26, .62, skip="tb")
        P.well("steel", x - .06, x + .06, .26, .62, h + .06, .06, .002, None)
        P.poly((206, 160, 70), [(x - .058, h + .015, .618), (x + .058, h + .015, .618), (x + .058, h + .015, .262), (x - .058, h + .015, .262)])
        P.tube("black", [(x, h + .06, .62), (x, h + .11, .72), (x, h + .11, .86)], .010, 5)


@part("hood_kitchen", "food", mount="ceiling")
def hood_kitchen(P, w=2.4, d=1.2, drop=.85):
    """Big steel canopy over the cooking line, with filters and lamps; its back is at -z."""
    y0, y1, s = -drop, 0.0, "stainless"
    P.box(s, -w / 2, w / 2, y0, y1, -d / 2, d / 2, only="flrk")
    P.box(shade(s, .75), -w / 2, w / 2, y0, y0 + .001, d / 2 - .06, d / 2, only="b")
    P.box(shade(s, .6), -w / 2, w / 2, y0 + .45, y0 + .46, -d / 2, d / 2, only="b")
    for z, f in ((-d / 2, "f"), (d / 2, "k")):
        P.box(shade(s, .7), -w / 2, w / 2, y0, y0 + .45, z - .001, z + .001, only=f)
    for x, f in ((-w / 2, "r"), (w / 2, "l")):
        P.box(shade(s, .7), x - .001, x + .001, y0, y0 + .45, -d / 2, d / 2, only=f)
    n = 5
    for i in range(n):
        a = -w / 2 + .05 + (w - .1) * i / n
        P.poly("steel", [(a + .01, y0 + .06, -.05), (a + (w - .1) / n - .01, y0 + .06, -.05), (a + (w - .1) / n - .01, y0 + .42, .20), (a + .01, y0 + .42, .20)][::-1], two=True)
    for x in (-w / 4, w / 4):
        P.lathe("bulb", [(.0, y0 + .30), (.06, y0 + .33), (.07, y0 + .40), (.05, y0 + .45)], x, 0, .38, n=8)
        P.lamp(x, y0 + .2, .38, .8, "tube")


@part("table_prep", "food")
def table_prep(P, w=1.5, d=.75, h=.9):
    """Steel work table with a shelf below, pans, a cutting board."""
    s = "stainless"
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(s, -w / 2, w / 2, h - .04, h, -d / 2, d / 2, .006, "tb")
    for x in (-w / 2 + .05, w / 2 - .05):
        for z in (-d / 2 + .05, d / 2 - .05):
            P.cyl("steel", x, 0, z, .021, h - .04, 8, caps="")
    P.box(s, -w / 2 + .05, w / 2 - .05, .24, .26, -d / 2 + .05, d / 2 - .05)
    P.bev((232, 230, 220), -.50, -.08, h, h + .02, -.16, .16, .006, "tv")
    P.box("chrome", -.2, -.18, h + .0205, h + .022, -.12, .08, only="t")
    P.box("black", -.203, -.177, h + .0205, h + .03, .08, .15, skip="b")
    for i in range(3):
        P.lathe([s, s, shade(s, .8)], [(.14 - .02 * i, 0), (.17 - .02 * i, .09), (.165 - .02 * i, .09), (.13 - .02 * i, .02)], .35, h + .035 * i, 0, n=12)
    for x, k in ((-.4, .14), (0, .18), (.42, .12)):
        P.lathe(s, [(k, .26), (k, .42), (k * .96, .42), (k * .9, .30), (0, .30)], x, 0, 0, n=10)


@part("sink_commercial", "food", mount="wall")
def sink_commercial(P, w=2.0, d=.7, h=.92):
    """Three-bowl pot sink with drainers and a spray arm."""
    s = "stainless"
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(s, -w / 2, w / 2, h, h + .25, 0, .02, skip="kb")
    x = [-w / 2, -.63, -.21, .21, .63, w / 2]
    P.box(s, x[0], x[1], h - .02, h, 0, d, skip="r")
    P.box(s, x[4], x[5], h - .02, h, 0, d, skip="l")
    P.box(s, x[1], x[4], h - .36, h, 0, d, skip="t")
    for i in range(3):
        a = x[1] + .42 * i
        P.ring(s, (a, a + .42, 0, d), (a + .02, a + .40, .12, d - .05), h)
        P.well(s, a + .02, a + .40, .12, d - .05, h, .33)
    for q in (-w / 2 + .05, -.6, .6, w / 2 - .05):
        for z in (.06, d - .06):
            P.cyl("steel", q, 0, z, .02, h - (.02 if abs(q) > .7 else .36), 8, caps="")
    P.tap("chrome", -.21, h, .06, .26, .2, False)
    P.tube("chrome", [(.21, h, .06), (.21, h + .85, .06), (.21, h + .95, .14), (.21, h + .80, .24), (.21, h + .45, .26)], .011, 6)
    P.tube("black", [(.21, h + .45, .26), (.21, h + .28, .28)], [.014, .02], 6)
    P.box(s, -w / 2, w / 2, .22, .24, .06, d - .06)


@part("rack_dishes", "food")
def rack_dishes(P, w=1.1, d=.5, h=1.75):
    """Chrome wire shelving with stacks of plates, bowls and glasses."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    for x in (-w / 2, w / 2):
        for z in (-d / 2, d / 2):
            P.tube("chrome", [(x, 0, z), (x, h, z)], .012, 6)
    R = rng("dishes")
    for i in range(4):
        y = .25 + .47 * i
        P.box("chrome", -w / 2, w / 2, y - .03, y - .022, -d / 2, d / 2, only="tb") if not P.near else None
        for q in (-d / 2, d / 2):
            P.tube("chrome", [(-w / 2, y - .02, q), (w / 2, y - .02, q)], .005 if P.near else .012, 4, caps=False)
        for q in (-w / 2, w / 2):
            P.tube("chrome", [(q, y - .02, -d / 2), (q, y - .02, d / 2)], .005 if P.near else .012, 4, caps=False)
        for j in range(6 if P.near else 0):
            P.box("chrome", -w / 2, w / 2, y - .02, y - .016, -d / 2 + .071 * (j + 1) - .003, -d / 2 + .071 * (j + 1) + .003, skip="lr")
        if i == 3:
            break
        for j in range(4):
            x, k = -w / 2 + w * (j + .5) / 4, R.randint(0, 2)
            m = R.randint(6, 12)
            if k == 0:
                P.lathe("white", [(.06, y - .016)] + [q for u in range(m // 2 if P.near else 1) for q in ((.115, y + .024 * u), (.09, y + .024 * u + .014))] + [(0, y + .024 * (m // 2 if P.near else 1))], x, 0, 0, n=9)
            elif k == 1:
                P.lathe("white", [(.04, y - .016), (.08, y + .05), (.08, y + .05 + .02 * m), (.075, y + .05 + .02 * m), (0, y + .02 * m)], x, 0, 0, n=10)
            else:
                for u in range(4 if P.near else 1):
                    s = 1 if P.near else 2
                    P.lathe("glass", [(.034 * s, y - .014), (.03 * s, y + .11), (0, y + .11)], x - .04 * (s == 1) + .08 * (u % 2), 0, -.05 * (s == 1) + .1 * (u // 2), n=8)


@part("dishwasher_pass", "food", mount="wall")
def dishwasher_pass(P, w=.65, d=.75):
    """Pass-through dish machine with its hood up."""
    s = "stainless"
    P.solid(-w / 2, w / 2, 0, 1.9, 0, d)
    P.box(s, -w / 2, w / 2, .1, .85, 0, d)
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .1, .04, d - .06)
    P.box(s, -w / 2, w / 2, .85, 2.0, 0, .12)
    P.bev(s, -w / 2, w / 2, 1.35, 1.85, .12, d, .02, "tv")
    P.tube("chrome", [(-w / 2 + .02, 1.38, d - .05), (-w / 2 + .02, 1.33, d + .05), (w / 2 - .02, 1.33, d + .05), (w / 2 - .02, 1.38, d - .05)], .014, 6)
    P.box("sign_blue", -.25, .25, .85, .95, .17, .67, skip="t")
    P.well(shade("sign_blue", .8), -.25, .25, .17, .67, .95, .05, .002, None)
    for i in range(6 if P.near else 0):
        with P.at(-.19 + .075 * i, .905, .42, rz=8):
            P.lathe("white", [(.115, 0), (.07, .012), (0, .012)], 0, .12, 0, "x", 10, caps="0")
    P.box("screen", -.15, .15, .60, .68, d, d + .003, only="f")


@part("fridge_reach", "food", mount="wall")
def fridge_reach(P, w=1.35, d=.8, h=2.05):
    """Two-door steel kitchen refrigerator."""
    s = "stainless"
    P.solid(-w / 2, w / 2, 0, 2, 0, d)
    for x in (-w / 2 + .06, w / 2 - .06):
        P.cyl("black", x, 0, d - .1, .035, .1, 8)
    P.box(s, -w / 2, w / 2, .1, h, 0, d - .06)
    for i in range(2):
        a, b = -w / 2 + w / 2 * i, -w / 2 + w / 2 * (i + 1)
        P.bev(s, a + .006, b - .006, .16, h - .26, d - .06, d, .012, skip="k")
        x = b - .06 if i == 0 else a + .06
        P.box("black", x - .02, x + .02, .95, 1.25, d, d + .035, skip="k")
    P.box(s, -w / 2, w / 2, h - .24, h, d - .06, d - .01, skip="k")
    for i in range(6 if P.near else 0):
        P.box("black", -w / 2 + .1, w / 2 - .4, h - .20 + .025 * i, h - .19 + .025 * i, d - .01, d - .0092, only="f")
    P.box(lit((90, 200, 140)), w / 2 - .26, w / 2 - .16, h - .15, h - .11, d - .01, d - .008, only="f")


@part("oven_pizza", "food", mount="wall")
def oven_pizza(P, w=1.4, d=1.0):
    """Two-deck pizza oven on legs."""
    s = "stainless"
    P.solid(-w / 2, w / 2, 0, 1.65, 0, d)
    for x in (-w / 2 + .06, w / 2 - .06):
        for z in (.08, d - .08):
            P.box("charcoal", x - .03, x + .03, 0, .55, z - .03, z + .03, skip="tb")
    P.box(s, -w / 2, w / 2, .55, 1.65, 0, d - .04)
    for y in (.62, 1.14):
        P.bev("charcoal", -w / 2 + .06, w / 2 - .24, y + .05, y + .38, d - .04, d - .01, .008, skip="k")
        P.tube("chrome", [(-w / 2 + .14, y + .34, d - .012), (-w / 2 + .14, y + .34, d + .035), (w / 2 - .32, y + .34, d + .035), (w / 2 - .32, y + .34, d - .012)], .012, 6, caps=False)
        P.box(lit((240, 150, 70)), -w / 2 + .3, w / 2 - .5, y + .13, y + .25, d - .01, d - .008, only="f")
        for k in range(3):
            P.cyl("black", w / 2 - .12, y + .10 + .12 * k, d - .04, .024, .03, 8, axis="z")


@part("trash_station", "food", mount="wall", tint=("wood",))
def trash_station(P, wood="oak", w=1.4):
    """Dining-hall clearing station: three openings, a shelf for trays above."""
    P.solid(-w / 2, w / 2, 0, 1.25, 0, .62)
    P.box(wood, -w / 2, w / 2, .06, 1.2, 0, .6, skip="k")
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .06, .5, .55, only="f")
    P.bev("white", -w / 2 - .015, w / 2 + .015, 1.2, 1.235, 0, .62, .006, "tb")
    for i, c in enumerate(("charcoal", "sign_blue", "sign_green")):
        a, b = -w / 2 + .02 + (w - .04) * i / 3, -w / 2 + .02 + (w - .04) * (i + 1) / 3
        P.box(shade(wood, .97), a + .004, b - .004, .08, .78, .6, .612, skip="k")
        P.pull("steel", b - .05, .6, .612, .12, True)
        P.box("black", a + .07, b - .07, .86, 1.02, .6, .602, only="f")
        P.box("steel", a + .06, b - .06, .85, .86, .6, .612, skip="k")
        P.box(c, a + .07, b - .07, 1.06, 1.14, .6, .602, only="f")
    with P.at(w / 2 - .3, 1.235, .3):
        trays(P, n=8)


@part("high_chair", "food")
def high_chair(P, wood="beech"):
    """Wooden high chair of the restaurant kind."""
    P.solid(-.25, .25, 0, .75, -.25, .25)
    for x in (-.22, .22):
        P.leg(wood, (x * 1.1, 0, -.24), (x, .74, -.18), .016)
        P.leg(wood, (x * 1.1, 0, .24), (x, .74, .18), .016)
        P.box(wood, x - .012, x + .012, .70, .735, -.20, .24)
        P.box(wood, x - .010, x + .010, .20, .225, -.21, .21)
        P.box(wood, x - .012, x + .012, .56, .585, -.18, .19)
    P.box(wood, -.22, .22, .47, .49, -.16, .18)
    for y in (.56, .70):
        P.box(wood, -.22, .22, y, y + .03, -.19, -.175)
    P.box(wood, -.22, .22, .70, .73, .225, .24)
    P.box("black", -.02, .02, .50, .70, .19, .194)


parts = family(__name__)
