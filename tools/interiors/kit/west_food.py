"""Food places west of the river bridge: what makes a grill house, a sushi bar or a donut shop that and not another.

Counters, machines and dishes of tools/interiors/food_west.py (fw_...). All of it typical and invented: words of the
trade on the boards, no names. Chairs and stools are those of seating.py; the bench along a wall here has seats too.
"""
import math

from ._draw import MATERIALS, arc, family, lit, part, rng, shade, sign  # noqa: F401


def _blob(P, c, x, y, z, r, h=.6, n=5):
    P.lathe(c, [(r * .95, 0), (r * .72, r * h * .8), (0, r * h)], x, y, z, n=n)


def _plate(P, c, r=.12, x=0.0, z=0.0, y=0.0):
    P.lathe(c, [(r * .55, 0), (r, .017), (r * .6, .008), (0, .008)], x, y, z, n=9)


def _bowl(P, c, fill, r=.10, x=0.0, z=0.0, h=.07):
    P.lathe([c, c, fill], [(r * .5, 0), (r, h), (r * .88, h - .010), (0, h - .008)], x, 0, z, n=9)


def _glass(P, c, x, z, r=.032, h=.13):
    P.cyl("glass", x, 0, z, r * .85, h, 7, r1=r, caps="")
    P.cyl(c, x, .006, z, r * .78, h * .72, 7, r1=r * .9)


def _donut(P, c, glaze, x, y, z, r=.042, n=7, small=False):
    if small:                                                # one of a hundred in a case
        P.lathe([c, glaze, glaze], [(r, .004), (r * .92, .018), (r * .62, .030), (r * .26, .012)], x, y, z, n=5)
        return
    P.lathe([c, glaze, glaze, c], [(r, .006), (r, .016), (r * .68, .030), (r * .34, .017), (r * .34, .004)], x, y, z, n=n)


DOUGH = (206, 150, 84)
GLAZES = ((232, 150, 170), (94, 56, 38), (240, 232, 214), (222, 174, 98), (240, 206, 90), (160, 116, 176), (120, 176, 160))


# ---- counters -------------------------------------------------------------------------------------------

@part("fw_counter_tile", "west_food", tint=("tile", "top"))
def counter_tile(P, tile="teal/plain", top="oak_light", w=1.2, d=.70, h=1.0):
    """Order counter with a tiled front and a wooden top."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("black", -w / 2, w / 2, 0, .1, -d / 2, d / 2 - .06, only="fklr")
    P.box(shade(tile, .8), -w / 2, w / 2, .1, h - .04, -d / 2, d / 2 - .012, skip="tb")
    rows, cols = (6, 8) if P.near else (0, 0)
    for j in range(rows):
        y0, y1 = .105 + j * .142, .105 + j * .142 + .136
        for i in range(cols):
            x = -w / 2 + (i + .5) * w / cols
            P.box(shade(tile, (1.0, 1.06, .95, 1.02)[(i * 3 + j * 5) % 4]), x - w / cols / 2 + .003, x + w / cols / 2 - .003, y0, y1, d / 2 - .012, d / 2, only="f")
    P.bev(top, -w / 2, w / 2, h - .04, h, -d / 2 - .01, d / 2 + .03, .006, "tb")


@part("fw_counter_slat", "west_food", tint=("wood", "top"))
def counter_slat(P, wood="oak_light", top="white", w=1.2, d=.70, h=1.0):
    """Order counter with upright slats in front and a pale stone top."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("black", -w / 2, w / 2, 0, .1, -d / 2, d / 2 - .06, only="fklr")
    P.box(shade(wood, .62), -w / 2, w / 2, .1, h - .04, -d / 2, d / 2 - .025, skip="tb")
    n = 15 if P.near else 0
    for i in range(n):
        x = -w / 2 + (i + .5) * w / n
        P.box(wood, x - .026, x + .026, .1, h - .04, d / 2 - .025, d / 2, skip="tbk")
    if not P.near:
        P.box(shade(wood, .9), -w / 2, w / 2, .1, h - .04, d / 2 - .025, d / 2 - .004, only="f")
    P.bev(top, -w / 2, w / 2, h - .04, h, -d / 2 - .01, d / 2 + .03, .006, "tb")


@part("fw_line_taco", "west_food", tint=("front",), fill=((92, 50, 34), (180, 104, 48), (214, 178, 96), (60, 40, 34), (186, 52, 40), (112, 150, 62), (240, 232, 214), (130, 168, 84)))
@part("fw_line_green", "west_food", tint=("front",), fill=((104, 156, 66), (60, 110, 52), (222, 120, 48), (190, 48, 52), (228, 206, 120), (120, 58, 92), (236, 228, 206), (150, 180, 88)))
@part("fw_line_grill", "west_food", tint=("front",), fill=((226, 184, 82), (150, 92, 50), (186, 60, 44), (122, 160, 76), (232, 224, 206), (196, 116, 60), (90, 128, 60), (214, 150, 150)))
def line(P, front="oak_light", fill=(), w=1.6, d=.80, h=.92):
    """Counter where a meal is put together before one's eyes: eight pans, a glass between, a rail for the tray."""
    P.solid(-w / 2, w / 2, 0, 1.0, -d / 2, d / 2 + .20)
    P.box("black", -w / 2, w / 2, 0, .1, -d / 2, d / 2 - .06, only="fklr")
    P.box(front, -w / 2, w / 2, .1, h - .03, -d / 2, d / 2, skip="tb")
    P.box(shade(front, .7), -w / 2, w / 2, .46, .50, d / 2, d / 2 + .006, only="f")
    z0, z1 = -d / 2 + .16, d / 2 - .10
    P.box("stainless", -w / 2, w / 2, h - .03, h, -d / 2 - .01, d / 2 + .01, skip="t")
    P.ring("stainless", (-w / 2, w / 2, -d / 2 - .01, d / 2 + .01), (-w / 2 + .04, w / 2 - .04, z0, z1), h)
    R = rng("line", front if isinstance(front, str) else "f", len(fill), fill[0][0])
    for i in range(8):
        a, b = -w / 2 + .04 + (w - .08) * (i % 4) / 4, -w / 2 + .04 + (w - .08) * (i % 4 + 1) / 4
        p, q = (z0, (z0 + z1) / 2) if i < 4 else ((z0 + z1) / 2, z1)
        c = fill[i]
        P.box("stainless", a, b, h - .06, h - .002, p, q, only="t") if not P.near else P.ring("stainless", (a, b, p, q), (a + .015, b - .015, p + .015, q - .015), h - .002)
        P.box(c, a + .015, b - .015, h - .05, h - .022, p + .015, q - .015, only="t")
        for _ in range(6 if P.near else 0):
            s = R.uniform(.020, .032)
            _blob(P, shade(c, R.choice((.82, 1.0, 1.14))), R.uniform(a + .045, b - .045), h - .026, R.uniform(p + .04, q - .04), s, .9, 5)
    for x in (-w / 2 + .03, w / 2 - .03):
        P.tube("stainless", [(x, h, d / 2 - .06), (x, h + .40, d / 2 - .06), (x, h + .44, d / 2 - .26)], .010, 5)
    P.poly("glass", [(-w / 2 + .03, h + .12, d / 2 - .06), (w / 2 - .03, h + .12, d / 2 - .06), (w / 2 - .03, h + .40, d / 2 - .06), (-w / 2 + .03, h + .40, d / 2 - .06)], two=True)
    P.poly("glass", [(-w / 2 + .03, h + .40, d / 2 - .05), (w / 2 - .03, h + .40, d / 2 - .05), (w / 2 - .03, h + .445, d / 2 - .28), (-w / 2 + .03, h + .445, d / 2 - .28)], two=True)
    P.box("tube", -w / 2 + .06, w / 2 - .06, h + .405, h + .42, d / 2 - .22, d / 2 - .19, skip="t")
    for z in (.05, .10, .15):
        P.tube("stainless", [(-w / 2, .86, d / 2 + z), (w / 2, .86, d / 2 + z)], .008, 4, caps=False)
    for x in (-w / 2 + .1, w / 2 - .1):
        P.box("stainless", x - .012, x + .012, .82, .855, d / 2, d / 2 + .17)
    P.lamp(0, h + .36, 0, .4)


@part("fw_sushi_case", "west_food", tint=("wood",))
def sushi_case(P, wood="oak_light", w=1.2, d=.86, h=1.06):
    """A sushi counter: pale wood, a ledge to eat at, the glass case with the fish, the cook's board behind it."""
    P.solid(-w / 2, w / 2, 0, h + .24, -d / 2, d / 2 - .20)
    P.box("black", -w / 2, w / 2, 0, .1, -d / 2, d / 2 - .26, only="fklr")
    P.box(wood, -w / 2, w / 2, .1, h - .05, -d / 2, d / 2 - .20, skip="tb")
    for i in range(5 if P.near else 0):
        P.box(shade(wood, .7), -w / 2 + w * i / 5, -w / 2 + w * i / 5 + .008, .1, h - .05, d / 2 - .20, d / 2 - .198, only="f")
    P.bev(wood, -w / 2, w / 2, h - .05, h, -.02, d / 2, .008, "tb")
    P.box("stainless", -w / 2, w / 2, .86, .90, -d / 2, -.02, skip="b")
    P.box(shade(wood, 1.05), -w / 2, w / 2, .90, h, -.04, -.02)
    y0, y1 = h, h + .23
    P.box("white", -w / 2 + .01, w / 2 - .01, y0, y0 + .03, -.02, .16)
    for x in (-w / 2, w / 2 - .008):
        P.poly("glass", [(x + .004, y0, -.02), (x + .004, y1, -.02), (x + .004, y1, .08), (x + .004, y0, .17)], two=True)
    P.poly("glass", [(-w / 2, y0, .17), (w / 2, y0, .17), (w / 2, y1 - .02, .10), (-w / 2, y1 - .02, .10)])
    P.poly("glass", [(-w / 2, y1 - .02, .10), (w / 2, y1 - .02, .10), (w / 2, y1, -.02), (-w / 2, y1, -.02)])
    P.box("stainless", -w / 2, w / 2, y1 - .01, y1 + .005, -.03, -.01)
    c = ((214, 84, 60), (236, 142, 96), (238, 226, 214), (188, 50, 56), (228, 188, 110), (240, 170, 140))
    for i in range(8 if P.near else 4):
        n = 8 if P.near else 4
        x = -w / 2 + .05 + (w - .1) * (i + .5) / n
        for j in range(2 if P.near else 1):
            z = .02 + .07 * j
            P.bev(c[(i * 2 + j) % 6], x - .045, x + .045, y0 + .03, y0 + .065, z - .025, z + .028, .010, "t")
    P.box("maple", -.30, .20, .90, .925, -d / 2 + .06, -.10)
    P.box("steel", -.18, .06, .927, .931, -d / 2 + .12, -d / 2 + .15)
    P.box("black", .06, .16, .926, .940, -d / 2 + .12, -d / 2 + .15)
    P.box((236, 142, 96), -.10, .04, .925, .955, -.20, -.13)
    P.lamp(0, y1 + .1, .05, .35)


@part("fw_donut_case", "west_food", tint=("front",))
def donut_case(P, front="rose/plain", w=1.2, d=.72, h=1.2):
    """Glass counter full of donuts on trays, a painted front below."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .1, -d / 2 + .05, d / 2 - .05)
    P.box(front, -w / 2, w / 2, .1, .46, -d / 2, d / 2, skip="b")
    P.box("white", -w / 2, w / 2, .43, .46, d / 2, d / 2 + .006, only="f")
    P.box("white", -w / 2, w / 2, .46, h - .03, -d / 2, -d / 2 + .015, only="fk")
    for x in (-w / 2 + .006, w / 2 - .006):
        P.poly("glass", [(x, .46, d / 2), (x, .46, -d / 2), (x, h - .02, -d / 2), (x, h - .02, d / 2)], two=True)
    P.poly("glass", [(-w / 2, .46, d / 2), (w / 2, .46, d / 2), (w / 2, h - .02, d / 2), (-w / 2, h - .02, d / 2)])
    P.bev("white", -w / 2 - .005, w / 2 + .005, h - .025, h, -d / 2, d / 2 + .01, .005, "tb")
    P.box("tube", -w / 2 + .05, w / 2 - .05, h - .045, h - .027, d / 2 - .08, d / 2 - .05, skip="t")
    for i, y in enumerate((.465, .70, .93)):
        if i:
            P.box("glass", -w / 2 + .02, w / 2 - .02, y - .008, y, -d / 2 + .05, d / 2 - .06, skip="lrk")
        for j in range(3):
            a, b = -w / 2 + .03 + (w - .06) * j / 3 + .01, -w / 2 + .03 + (w - .06) * (j + 1) / 3 - .01
            z0, z1 = d / 2 - .46, d / 2 - .09
            P.box("oak_light", a, b, y, y + .012, z0, z1, skip="b")
            g = GLAZES[(i * 3 + j * 2) % 7]
            if P.near:
                for u in range(3):
                    for v in range(2):
                        _donut(P, DOUGH, g if (u + v) % 4 else shade(g, .8), a + .062 + (b - a - .124) * u / 2, y + .012, z1 - .062 - .13 * v, .054, small=True)
            else:
                P.box(g, a + .02, b - .02, y + .012, y + .036, z0 + .03, z1 - .02, skip="kb")
    P.lamp(0, h + .1, d / 2, .4)


@part("fw_ice_case", "west_food", tint=("front",))
def ice_case(P, front="sage/plain", w=1.5, d=.85, h=1.2):
    """Freezer with ten tubs of ices behind a leaning pane."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .1, -d / 2 + .05, d / 2 - .05)
    P.box(front, -w / 2, w / 2, .1, .80, -d / 2, d / 2, skip="bt")
    P.box("white", -w / 2, w / 2, .80, .83, -d / 2, d / 2, skip="tb")
    P.ring("white", (-w / 2, w / 2, -d / 2, d / 2), (-w / 2 + .05, w / 2 - .05, -d / 2 + .10, d / 2 - .06), .83)
    c = ((240, 226, 190), (120, 74, 50), (226, 122, 132), (160, 196, 120), (238, 200, 90), (196, 160, 206), (236, 150, 80), (206, 226, 228), (196, 150, 100), (150, 60, 90))
    for i in range(10):
        a, b = -w / 2 + .05 + (w - .1) * (i % 5) / 5, -w / 2 + .05 + (w - .1) * (i % 5 + 1) / 5
        z0 = -d / 2 + .10 + (.345 if i > 4 else 0)
        z1 = z0 + .345
        P.box("stainless", a + .008, b - .008, .74, .825, z0 + .008, z1 - .008, skip="tb") if P.near else None
        P.lathe([c[i], shade(c[i], 1.08), c[i]], [(.135, 0), (.13, .03), (.075, .075), (0, .085)], (a + b) / 2, .745, (z0 + z1) / 2, n=7 if P.near else 5)
        P.box(c[i], a + .01, b - .01, .74, .75, z0 + .01, z1 - .01, only="t")
    for x in (-w / 2 + .006, w / 2 - .006):
        P.poly("glass", [(x, .83, d / 2), (x, .83, -d / 2 + .12), (x, h, -d / 2 + .12), (x, h, -d / 2 + .35)], two=True)
    P.poly("glass", [(-w / 2, .83, d / 2), (w / 2, .83, d / 2), (w / 2, h, -d / 2 + .35), (-w / 2, h, -d / 2 + .35)], two=True)
    P.box("stainless", -w / 2, w / 2, h - .01, h + .012, -d / 2 + .10, -d / 2 + .37)
    P.lamp(0, h, 0, .4, "tube")


# ---- tables and a bench --------------------------------------------------------------------------------------

@part("fw_grill_table", "west_food", tint=("top",))
def grill_table(P, top="charcoal", w=1.24, d=.80, h=.75):
    """Table with a round grill let into its middle, meat on it, small dishes round it."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, h - .045, h, -d / 2, d / 2, .008, "tvb")
    P.box("oak_dark", -w / 2 + .01, w / 2 - .01, h - .06, h - .045, -d / 2 + .01, d / 2 - .01, skip="t")
    P.box("smoke", -.27, .27, .06, h - .06, -.22, .22, skip="tb")
    P.box("black", -.24, .24, 0, .06, -.19, .19, skip="tb")
    P.lathe(["brass", "brass", "iron"], [(.20, h), (.20, h + .012), (.165, h + .012), (.155, h + .004)], n=16)
    P.lathe(lit((226, 90, 36)), [(.155, h + .004), (0, h + .004)], n=12)
    for i in range(7 if P.near else 3):
        x = -.12 + .24 * i / (6 if P.near else 2)
        z = math.sqrt(max(0, .155 ** 2 - x * x))
        P.box("iron", x - .006, x + .006, h + .010, h + .015, -z, z, skip="b")
    R = rng("banchan")
    for i, (x, z) in enumerate(((-.06, -.05), (.05, -.06), (-.05, .05), (.06, .04), (0, 0))):
        P.bev(R.choice(((150, 72, 56), (118, 66, 44), (184, 96, 80))), x - .032, x + .032, h + .015, h + .026, z - .018, z + .018, .005, "t")
    fills = ((188, 60, 40), (112, 150, 70), (236, 226, 200), (222, 176, 84), (84, 120, 60), (170, 60, 44), (240, 236, 226), (150, 100, 60))
    for i, (x, z) in enumerate(((-.30, -.27), (-.42, -.05), (-.30, .27), (-.48, .22), (.30, -.27), (.42, .05), (.30, .27), (.48, -.22))):
        if P.near or i % 2 == 0:
            P.lathe(["porcelain", "porcelain", fills[i]], [(.030, h), (.055, h + .032), (.050, h + .032), (0, h + .024)], x, 0, z, n=8)
    P.box("steel", .13, .16, h, h + .006, .20, .36)
    P.lamp(0, h + .1, 0, .15, (255, 150, 80))


@part("fw_table_banquet", "west_food", tint=("cloth",))
def table_banquet(P, cloth="burgundy/plain", r=.76, h=.75):
    """Round table under a cloth with a turning tray in its middle, a teapot and dishes on it."""
    for x, z in ((.89, .33), (.68, .68), (.33, .89)):          # round, as near as three blocks get
        P.solid(-r * x, r * x, 0, h, -r * z, r * z)
    n = 20 if P.near else 12
    P.lathe([cloth], [(r + .05, h - .30), (r, h)], n=n)
    P.lathe([shade(cloth, .8)], [(.62, .02), (r * .95, h - .3)], n=n)
    P.lathe(["white"], [(r, h), (0, h)], n=n)
    P.lathe(["oak_dark", "oak_dark"], [(.36, h + .03), (.36, h + .05), (0, h + .05)], n=16)
    P.cyl("brass", 0, h, 0, .08, .03, 8)
    y = h + .05
    with P.at(0, y, 0):
        P.lathe(["porcelain", "porcelain", "porcelain"], [(.05, 0), (.085, .05), (.06, .10), (0, .115)], -.14, 0, .05, n=9)
        P.tube("porcelain", [(-.07, .05, .05), (-.03, .09, .05)], .011, 5)
        P.tube("porcelain", [(-.22, .03, .05), (-.26, .06, .05), (-.21, .09, .05)], .008, 5)
        _plate(P, "porcelain", .12, .14, .10)
        for k in range(5 if P.near else 2):
            _blob(P, ((206, 96, 48), (110, 150, 66), (224, 186, 110))[k % 3], .14 + .05 * math.sin(k * 1.3), .012, .10 + .05 * math.cos(k * 1.3), .032, .8)
        P.lathe(["porcelain", (120, 80, 40)], [(.04, 0), (.05, .04), (0, .036)], .02, 0, -.20, n=8)
    for k in range(6 if P.near else 0):
        a = math.radians(60 * k + 30)
        x, z = .56 * math.sin(a), .56 * math.cos(a)
        P.lathe("porcelain", [(.055, h), (.085, h + .012), (.05, h + .006), (0, h + .006)], x, 0, z, n=9)
        P.lathe(["porcelain", (170, 130, 70)], [(.022, h), (.032, h + .05), (0, h + .04)], x + .10 * math.cos(a), 0, z - .10 * math.sin(a), n=6)


@part("fw_table_four", "west_food", tint=("top", "leg"))
def table_four(P, top="oak_light", leg="black", w=1.24, d=.76, h=.75):
    """Dining table for four on two splayed feet."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, h - .035, h, -d / 2, d / 2, .006, "tvb")
    for s in (-1, 1):
        x = s * (w / 2 - .22)
        P.box(leg, x - .03, x + .03, .02, h - .035, -.03, .03, skip="tb")
        P.box(leg, x - .035, x + .035, 0, .025, -d / 2 + .08, d / 2 - .08)
        P.box(leg, x - .035, x + .035, h - .055, h - .035, -d / 2 + .12, d / 2 - .12, skip="t")


@part("fw_banquette", "west_food", mount="wall", tint=("cloth", "wood"))
def banquette(P, cloth="forest", wood="oak_dark", w=1.2, d=.56):
    """Padded bench along a wall, two seats a piece."""
    P.solid(-w / 2, w / 2, 0, 1.05, 0, .12)
    P.solid(-w / 2, w / 2, 0, .46, 0, d)
    P.box(wood, -w / 2, w / 2, .08, .34, .02, d - .03, skip="kb")
    P.box("black", -w / 2, w / 2, 0, .08, .02, d - .09, only="f")
    P.cushion(cloth, -w / 2 + .003, w / 2 - .003, .34, .46, .10, d, .03, .012)
    n = 4 if P.near else 1
    for i in range(n):
        P.bev(cloth, -w / 2 + w * i / n + .002, -w / 2 + w * (i + 1) / n - .002, .47, 1.0, .02, .11, .025, "tv", skip="k")
    P.box(wood, -w / 2, w / 2, 1.0, 1.05, .0, .12, skip="k")
    for x in (-.3, .3):
        P.seat(x, .47, .30, 0)


# ---- machines ---------------------------------------------------------------------------------------------

@part("fw_exhaust", "west_food", mount="ceiling", tint=("metal",), drop=1.75)
@part("fw_exhaust_long", "west_food", mount="ceiling", tint=("metal",), drop=2.35)
def exhaust(P, metal="copper", drop=1.75):
    """A smoke pipe that comes down over a grill table, in joints, with a bell at its end."""
    n = 10 if P.near else 6
    P.cyl("smoke", 0, -.06, 0, .11, .06, n)
    P.lathe(metal, [(.055, -drop + .35), (.055, -.05)], n=n)
    P.lathe("smoke", [(.068, -drop + .75), (.068, -drop + .83)], n=n, caps="01")
    P.lathe(metal, [(.065, -drop + .10), (.065, -drop + .55)], n=n, caps="1")
    P.lathe([metal, metal], [(.15, -drop), (.15, -drop + .02), (.065, -drop + .10)], n=n)
    P.lathe("iron", [(.05, -drop + .09), (.148, -drop + .002)], n=n)
    P.tube("brass", [(.07, -drop + .3, 0), (.13, -drop + .3, 0)], .008, 4)
    P.cyl("bulb", 0, -drop + .03, 0, .045, .02, 6, caps="0")                    # a light in the bell, on the fire and the plates
    P.lamp(0, -drop - .02, 0, .5)


@part("fw_tanks", "west_food", mount="wall")
def tanks(P, w=2.0, d=.62):
    """Two rows of water tanks with fish and lobsters, on a steel stand."""
    P.solid(-w / 2, w / 2, 0, 1.95, 0, d)
    for x in (-w / 2, w / 2 - .05):
        for z in (.02, d - .07):
            P.box("steel", x, x + .05, 0, 1.92, z, z + .05)
    P.box("smoke", -w / 2 + .05, w / 2 - .05, .10, .42, .10, d - .06, skip="kb")
    P.box("steel", -w / 2, w / 2, 1.87, 1.93, .02, d)
    water = shade("water", 1.05)
    R = rng("tank")
    for j, y in enumerate((.50, 1.22)):
        P.box("steel", -w / 2, w / 2, y - .05, y, .02, d, skip="k")
        for i in range(2):
            a, b = -w / 2 + .055 + i * (w - .1) / 2, -w / 2 + .045 + (i + 1) * (w - .1) / 2
            P.box(water, a + .01, b - .01, y, y + .46, .03, .06, only="f")
            P.box((190, 176, 140), a + .01, b - .01, y, y + .035, .06, d - .04, only="ft")
            P.box("glass", a, b, y, y + .54, .05, d - .02, only="flr")
            P.box("glass", a + .01, b - .01, y + .44, y + .445, .06, d - .03, only="t")
            P.box("tube", a + .08, b - .08, y + .575, y + .595, d / 2 - .03, d / 2 + .03, skip="t")
            for k in range(5 if P.near else 2):
                x, h, z = R.uniform(a + .16, b - .16), y + R.uniform(.12, .38), R.uniform(.18, d - .16)
                s = R.choice((-1, 1))
                if j == 0 and k < 4:                         # lobsters on the ground
                    h = y + .05
                    P.bev((72, 60, 66), x - .09, x + .06, h, h + .035, z - .022, z + .022, .010, "tv")
                    P.poly((64, 54, 60), [(x + .06, h + .02, z), (x + .15, h + .02, z - .06), (x + .17, h + .02, z - .035)], True)
                    P.poly((64, 54, 60), [(x + .06, h + .02, z), (x + .17, h + .02, z + .035), (x + .15, h + .02, z + .06)], True)
                else:
                    c = R.choice(((156, 160, 164), (196, 120, 80), (110, 120, 116)))
                    P.poly(c, [(x + s * .12, h, z), (x + s * .03, h + .045, z), (x - s * .10, h + .008, z), (x - s * .15, h + .05, z), (x - s * .14, h - .045, z), (x - s * .10, h - .008, z), (x + s * .03, h - .045, z)][:3] + [(x - s * .10, h - .008, z), (x + s * .03, h - .045, z)], True)
                    P.poly(shade(c, .8), [(x - s * .10, h, z), (x - s * .16, h + .045, z), (x - s * .16, h - .045, z)], True)
    P.lamp(0, 1.6, d + .2, .5, "tube")


@part("fw_spit", "west_food", mount="top")
def spit(P):
    """Meat turning on an upright spit before a glowing wall."""
    P.box("stainless", -.28, .28, 0, .05, -.26, .28)
    P.box("stainless", -.24, .24, .05, .92, -.26, -.18)
    P.box(lit((240, 104, 40)), -.19, .19, .14, .84, -.18, -.176, only="f")
    for y in (.30, .48, .66):
        P.box("stainless", -.20, .20, y, y + .012, -.176, -.16, skip="k")
    P.box("stainless", -.10, .10, .92, .96, -.24, .10)
    P.cyl("stainless", 0, .05, .04, .012, .88, 6)
    P.lathe("stainless", [(.17, .05), (.18, .075), (0, .06)], 0, 0, .04, n=10)
    n = 10 if P.near else 6
    prof = [(.07, .12), (.10, .22), (.095, .30), (.125, .40), (.12, .50), (.15, .62), (.145, .72), (.12, .80), (0, .82)]
    P.lathe([(142, 80, 46), (166, 100, 58), (128, 70, 40), (170, 104, 60), (138, 76, 44), (164, 98, 56), (134, 74, 42), (110, 62, 38)], prof, 0, 0, .04, n=n)
    P.tube("stainless", [(.20, .06, .25), (.24, .03, .26), (.24, .22, .27)], .006, 4)
    P.lamp(0, .5, .3, .3, (255, 150, 90))


@part("fw_griddle", "west_food", mount="wall")
def griddle(P, w=1.1, d=.82, h=.92):
    """Flat iron griddle with things frying on it, a splash wall behind."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box("stainless", -w / 2, w / 2, .12, h - .03, 0, d, skip="kb")
    P.box("black", -w / 2 + .03, w / 2 - .03, .52, .74, d, d + .003, only="f")
    P.tube("steel", [(-w / 2 + .12, .70, d + .03), (w / 2 - .12, .70, d + .03)], .010, 5)
    for i in range(4):
        P.cyl("black", -w / 2 + .18 + i * (w - .36) / 3, .82, d, .022, .025, 7, axis="z")
    P.box("iron", -w / 2, w / 2, h - .03, h, .06, d - .08, skip="b")
    P.box("stainless", -w / 2, w / 2, h - .03, h, d - .08, d + .01)
    P.box("stainless", -w / 2, w / 2, h, h + .40, 0, .05, skip="kb")
    P.feet("steel", -w / 2 + .05, w / 2 - .05, .08, d - .06, .12, .025)
    R = rng("griddle")
    for i in range(14 if P.near else 5):
        x, z = R.uniform(-w / 2 + .1, w / 2 - .1), R.uniform(.16, d - .18)
        _blob(P, R.choice(((150, 84, 46), (118, 64, 40), (228, 200, 150), (206, 150, 80), (112, 146, 70))), x, h, z, R.uniform(.03, .055), .45, 6)
    P.box("steel", .1, .3, h + .012, h + .02, .3, .34)


@part("fw_oven_dome", "west_food", mount="wall", tint=("tile",))
def oven_dome(P, tile="brick", r=.80):
    """Round pizza oven with a fire in it, its tiled dome on a brick base."""
    P.solid(-r, r, 0, 2.0, 0, 1.7)
    z = .86
    n = 16 if P.near else 9
    P.lathe(shade(tile, .85), [(r, 0), (r, .98)], 0, 0, z, n=n)
    P.lathe("granite", [(r + .05, .98), (r + .05, 1.04), (r * .9, 1.04)], 0, 0, z, n=n)
    pr = [(r * .97 * math.cos(math.radians(a)), 1.04 + .78 * math.sin(math.radians(a))) for a in (0, 18, 36, 54, 72)] + [(0, 1.84)]
    P.lathe([tile, shade(tile, 1.08), tile, shade(tile, 1.08), tile], pr, 0, 0, z, n=n)
    P.cyl("smoke", 0, 1.78, z, .11, .75, 8, caps="")
    f = z + r - .10
    P.box("granite", -.36, .36, 1.04, 1.50, f - .1, f + .10, skip="kb")
    o = [(-.24, 1.08), (.24, 1.08), (.24, 1.24)] + [(.24 * math.cos(math.radians(a)), 1.24 + .16 * math.sin(math.radians(a))) for a in (30, 60, 90, 120, 150)] + [(-.24, 1.24)]
    P.shape((30, 22, 20), o, lambda a, b: (a, b, f + .102))
    P.shape(lit((255, 140, 46)), [(-.18, 1.09), (.14, 1.09), (.10, 1.18), (.03, 1.14), (-.03, 1.26), (-.09, 1.16), (-.14, 1.21)], lambda a, b: (a, b, f + .105))
    P.box("granite", -.42, .42, 1.0, 1.045, f + .10, f + .28)
    P.lamp(0, 1.25, f + .35, .5, (255, 160, 90))


@part("fw_roaster", "west_food", tint=("body",))
def roaster(P, body="forest/plain"):
    """Coffee roaster: a drum, a hopper on it, a round tray where the beans cool."""
    P.solid(-.45, .45, 0, 1.6, -.75, .75)
    P.box("iron", -.38, .38, 0, .10, -.68, .30)
    P.box(body, -.34, .34, .10, .72, -.62, .06)
    P.lathe([body], [(.36, -.64), (.36, .10)], 0, 1.05, 0, axis="z", n=14 if P.near else 8, caps="01")
    P.lathe("brass", [(.37, .10), (.37, .14), (.20, .15), (0, .15)], 0, 1.05, 0, axis="z", n=14 if P.near else 8)
    P.cyl("glass", .0, 1.05, .15, .07, .02, 8, axis="z")
    P.box("brass", .18, .24, .98, 1.12, .15, .20)
    P.lathe([body, "brass", "brass"], [(.10, 1.40), (.24, 1.70), (.25, 1.74), (.22, 1.74)], 0, 0, -.12, n=10)
    P.lathe((86, 54, 34), [(.22, 1.71), (0, 1.73)], 0, 0, -.12, n=10)
    P.cyl("smoke", -.2, 1.35, -.45, .07, 1.3, 8)
    P.lathe(["stainless", "stainless", "stainless", (92, 58, 36)], [(.33, .50), (.35, .64), (.33, .64), (.32, .60), (0, .60)], 0, 0, .44, n=16 if P.near else 9)
    P.cyl("iron", 0, .10, .44, .09, .42, 8)
    P.cyl("brass", 0, .60, .44, .02, .10, 6)
    for a in (0, 120, 240):
        P.leg("stainless", (0, .67, .44), (.28 * math.cos(math.radians(a)), .62, .44 + .28 * math.sin(math.radians(a))), .010)


@part("fw_tea_urns", "west_food", mount="top")
def tea_urns(P):
    """Four steel tea urns with taps, a slip of colour on each."""
    for i in range(4):
        x = -.45 + .30 * i
        P.lathe(["stainless", "stainless", "black", "black"], [(.115, .10), (.115, .44), (.12, .45), (.12, .48), (0, .50)], x, 0, 0, n=10 if P.near else 6)
        P.cyl("black", x, 0, 0, .10, .10, 8, caps="")
        P.box(GLAZES[(i * 2 + 1) % 7], x - .05, x + .05, .24, .34, .108, .118, only="flr")
        P.box("black", x - .012, x + .012, .12, .17, .10, .17)


@part("fw_sealer", "west_food", mount="top")
def sealer(P):
    """The machine that closes a cup with a film, and a shaker beside it."""
    P.bev("white", -.16, .16, 0, .08, -.20, .20, .01, "tv")
    P.box("white", -.16, .16, .08, .50, -.20, -.06)
    P.bev("white", -.16, .16, .36, .54, -.20, .18, .015, "tv")
    P.box((226, 96, 120), -.13, .13, .40, .49, .181, .183, only="f")
    P.box("screen", -.10, -.01, .42, .47, .183, .185, only="f")
    P.cyl("rose/plain", 0, .57, -.06, .05, .22, 9, axis="x") if P.near else None
    P.cyl("glass", 0, .08, .06, .042, .14, 8, r1=.048)
    P.cyl("stainless", .27, 0, .04, .045, .16, 8, r1=.052)
    P.cyl("stainless", .27, .16, .04, .05, .05, 8, r1=.025)


@part("fw_syrups", "west_food", mount="top")
def syrups(P):
    """Bottles of syrup with pumps in a row."""
    c = ((190, 60, 70), (230, 170, 60), (120, 160, 90), (150, 90, 50), (120, 90, 150), (236, 220, 190))
    for i in range(6):
        x = -.30 + .12 * i
        P.lathe([c[i], c[i], "white"], [(.036, 0), (.036, .19), (.014, .24), (.014, .28)], x, 0, 0, n=7)
        P.tube("white", [(x, .27, 0), (x, .31, 0), (x, .30, .06)], .006, 4)


@part("fw_pasta_rack", "west_food", mount="top")
def pasta_rack(P):
    """Ribbons of fresh pasta drying over rods."""
    for x in (-.30, .30):
        P.box("oak_light", x - .012, x + .012, 0, .46, -.015, .015)
        P.box("oak_light", x - .012, x + .012, 0, .02, -.12, .12)
    for y in (.44, .30):
        P.tube("oak_light", [(-.32, y, 0), (.32, y, 0)], .008, 5)
        for i in range(11 if P.near else 5):
            q = 11 if P.near else 5
            x = -.26 + .52 * i / (q - 1)
            for s in (-1, 1):
                P.box(((232, 204, 130), (226, 190, 112), (150, 168, 96))[i % 3], x - .017, x + .017, y - .22 - .02 * (i % 3), y + .01, s * .012 - .002, s * .012 + .002, skip="tb")


@part("fw_pizza_case", "west_food", mount="top")
def pizza_case(P, w=.95):
    """Warm glass case with whole pizzas on two shelves."""
    P.box("stainless", -w / 2, w / 2, 0, .06, -.26, .26)
    P.box("stainless", -w / 2, w / 2, .56, .62, -.26, .26)
    for x in (-w / 2, w / 2 - .02):
        for z in (-.26, .24):
            P.box("stainless", x, x + .02, .06, .56, z, z + .02)
    P.box("glass", -w / 2, w / 2, .06, .56, -.25, .25, only="flr")
    P.box(lit((255, 206, 130)), -w / 2 + .05, w / 2 - .05, .545, .56, -.05, .05, skip="t")
    P.box("steel", -w / 2 + .02, w / 2 - .02, .31, .318, -.24, .24)
    for y in (.062, .32):
        for i in range(2):
            _pizza(P, -w / 4 + i * w / 2, y, 0, .20, i + round(y * 4))
    P.lamp(0, .4, .4, .3, (255, 206, 130))


def _pizza(P, x, y, z, r, k=0):
    P.lathe([(198, 146, 82), (214, 160, 92), (206, 152, 88), (216, 96, 52) if k % 3 else (232, 200, 120)], [(r * .96, 0), (r, .012), (r * .90, .026), (r * .86, .014), (0, .014)], x, y, z, n=14 if P.near else 8)
    R = rng("pizza", k)
    for _ in range(12 if P.near else 0):
        a, q = R.uniform(0, 6.3), r * R.uniform(.12, .74)
        P.lathe(((164, 44, 36), (96, 138, 62), (240, 224, 180))[(k + _ % 2) % 3], [(.026, y + .014), (.022, y + .019), (0, y + .019)], x + q * math.cos(a), 0, z + q * math.sin(a), n=6)
    if P.near:
        for a in (0, 45, 90, 135):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            P.poly((128, 60, 36), [(x - r * .9 * c - .002 * s, y + .0205, z - r * .9 * s + .002 * c), (x + r * .9 * c - .002 * s, y + .0205, z + r * .9 * s + .002 * c), (x + r * .9 * c + .002 * s, y + .0205, z + r * .9 * s - .002 * c), (x - r * .9 * c + .002 * s, y + .0205, z - r * .9 * s - .002 * c)])


# ---- what stands and hangs on walls ------------------------------------------------------------------------

@part("fw_donut_wall", "west_food", mount="wall", tint=("wood",))
def donut_wall(P, wood="oak_light", w=1.8, h=2.1):
    """Leaning shelves of donuts and rolls behind a counter."""
    P.solid(-w / 2, w / 2, 0, h, 0, .42)
    P.box("white", -w / 2, w / 2, .0, .75, .0, .42, skip="kb")
    P.box(wood, -w / 2, w / 2, .75, .78, .0, .44, skip="k")
    P.box("white", -w / 2, w / 2, .78, h, 0, .02, only="f")
    for x in (-w / 2, w / 2 - .03):
        P.box(wood, x, x + .03, .78, h, 0, .36, skip="k")
    P.box(wood, -w / 2, w / 2, h, h + .04, 0, .40, skip="k")
    for j in range(4):
        y = .84 + .31 * j
        with P.at(0, y, .03, rx=18):
            P.box(wood, -w / 2 + .03, w / 2 - .03, 0, .015, 0, .31)
            P.box(wood, -w / 2 + .03, w / 2 - .03, .015, .035, .295, .31)
            for i in range(5):
                a = -w / 2 + .05 + (w - .1) * i / 5
                q = (w - .1) / 5
                g = GLAZES[(i * 2 + j * 3) % 7]
                if not P.near:
                    P.box(g, a + .02, a + q - .02, .015, .042, .03, .28, skip="kb")
                    continue
                for u in range(3):
                    for v in range(2):
                        _donut(P, DOUGH, g if (u + v + j) % 5 else (240, 232, 214), a + .060 + (q - .12) * u / 2, .015, .08 + .13 * v, .054, small=True)
    P.lamp(0, h - .1, .6, .4)


@part("fw_wine_wall", "west_food", mount="wall", tint=("wood",))
def wine_wall(P, wood="walnut", w=1.4, h=2.2):
    """Shelf of wine: bottles lying in squares above, standing below."""
    P.solid(-w / 2, w / 2, 0, h, 0, .34)
    P.box(shade(wood, .6), -w / 2, w / 2, 0, h, 0, .02, only="f")
    for x in (-w / 2, w / 2 - .03):
        P.box(wood, x, x + .03, 0, h, 0, .34, skip="k")
    for y in (.0, .42, .84, h - .03):
        P.box(wood, -w / 2, w / 2, y, y + .03, 0, .34, skip="k")
    c = ((40, 58, 44), (56, 34, 40), (46, 50, 40), (150, 140, 90))
    for y in (.03, .45):
        for i in range(10 if P.near else 6):
            x = -w / 2 + .09 + (w - .18) * i / (9 if P.near else 5)
            P.lathe([c[i % 4], c[i % 4], c[(i + 1) % 4]], [(.038, y), (.038, y + .19), (.014, y + .25), (.014, y + .31)], x, 0, .20, n=6)
            P.box("cream/plain", x - .025, x + .025, y + .05, y + .13, .236, .240, only="f") if P.near else None
    n = 7
    for i in range(1, n):
        x = -w / 2 + w * i / n
        P.box(wood, x - .006, x + .006, .87, h - .03, .02, .30, skip="ktb")
    for j in range(5):
        y = .87 + (h - .9) * j / 5
        P.box(wood, -w / 2 + .03, w / 2 - .03, y - .006, y + .006, .02, .30, skip="klr") if j else None
        for i in range(n):
            if (i * 5 + j * 3) % 7:
                x = -w / 2 + w * (i + .5) / n
                P.cyl(c[(i + j) % 4], x, y + .055, .06, .040, .22, 6, axis="z")
                P.cyl(((150, 40, 40), (198, 160, 80), (40, 40, 44))[(i + 2 * j) % 3], x, y + .055, .28, .015, .03, 5, axis="z")


@part("fw_coffee_shelf", "west_food", mount="wall", tint=("wood",))
def coffee_shelf(P, wood="oak", w=1.5):
    """Three boards on the wall with bags of coffee, mugs and jars of beans."""
    R = rng("bags")
    for j, y in enumerate((1.25, 1.62, 1.99)):
        P.box(wood, -w / 2, w / 2, y - .03, y, 0, .26, skip="k")
        for x in (-w / 2 + .15, w / 2 - .15):
            P.box("black", x - .008, x + .008, y - .16, y - .03, 0, .02, skip="k")
        x = -w / 2 + .06
        while x < w / 2 - .14:
            k = R.choice((0, 0, 1, 2))
            if k == 0:
                c = R.choice(((58, 60, 62), (196, 150, 96), (226, 216, 196), (160, 74, 54), (70, 104, 96)))
                P.ext(c, [(.06, y), (.19, y), (.17, y + .19), (.13, y + .24), (.12, y + .24), (.08, y + .19)], x, x + .12, "x")
                P.box("cream/plain", x + .02, x + .10, y + .05, y + .12, .186, .1885, only="f")
                x += .135
            elif k == 1:
                P.cyl(R.choice(("white", "sage/plain", "terracotta")), x + .045, y, .13, .040, .09, 7)
                x += .11
            else:
                P.cyl("glass", x + .06, y, .13, .055, .20, 8)
                P.cyl((92, 58, 36), x + .06, y + .004, .13, .048, .14, 8)
                P.cyl(wood, x + .06, y + .20, .13, .058, .02, 8)
                x += .14


@part("fw_pickup", "west_food", mount="wall", tint=("wood",))
def pickup(P, wood="oak_light", w=1.2):
    """Open shelves where orders wait: paper bags, bowls, cups."""
    P.solid(-w / 2, w / 2, 0, 1.75, 0, .38)
    for x in (-w / 2, w / 2 - .03):
        P.box(wood, x, x + .03, 0, 1.75, 0, .38, skip="k")
    P.box(shade(wood, .8), -w / 2, w / 2, 0, 1.75, 0, .015, only="f")
    R = rng("orders")
    for y in (.10, .62, 1.14, 1.72):
        P.box(wood, -w / 2, w / 2, y, y + .03, 0, .38, skip="k")
    for y in (.13, .65, 1.17):
        for i in range(4):
            x = -w / 2 + .17 + i * .285
            k = R.randint(0, 3)
            if k < 2:
                c = R.choice(((190, 146, 98), (236, 230, 216)))
                P.box(c, x - .10, x + .10, y, y + .26, .10, .26, skip="bt")
                P.box(shade(c, .6), x - .10, x + .10, y + .23, y + .24, .10, .26, only="t")
                P.tube(shade(c, .9), [(x - .04, y + .25, .26), (x - .04, y + .31, .25), (x + .04, y + .31, .25), (x + .04, y + .25, .26)], .005, 3, caps=False)
            elif k == 2:
                for q in range(2):
                    P.cyl("white", x, y + q * .075, .19, .075, .07, 9, r1=.09)
            else:
                for q in (-.05, .05):
                    P.cyl(((206, 160, 110), (226, 140, 150))[q > 0], x + q, y, .19, .035, .13, 7, r1=.042)
                    P.cyl("white", x + q, y + .13, .19, .045, .015, 7)


@part("fw_shutter", "west_food", mount="wall", tint=("paint",))
def shutter(P, paint="smoke/plain", w=2.6, h=2.5, y=.0):
    """A roller shutter pulled down before a stall that is to let."""
    n = 14 if P.near else 0
    P.solid(-w / 2, w / 2, 0, 2.0, 0, .06)
    P.box(paint, -w / 2, w / 2, y, y + h, 0, .03, skip="kb")
    for i in range(n):
        P.box(shade(paint, .86), -w / 2 + .05, w / 2 - .05, y + (i + .5) * h / n, y + (i + .5) * h / n + .03, .03, .036, skip="k")
    P.box(shade(paint, .7), -w / 2, w / 2, y + h, y + h + .28, 0, .22, skip="k")
    for x in (-w / 2 - .03, w / 2 - .03):
        P.box(shade(paint, .7), x, x + .06, y, y + h, 0, .06, skip="k")
    P.box("steel", -.12, .12, y + .10, y + .13, .036, .06)


STALLS = {"noodles": ("NOODLES", (178, 52, 40)), "skewers": ("SKEWERS", (40, 58, 84)), "wok": ("SPICY WOK", (206, 120, 40)), "vegan": ("VEGAN", (74, 122, 70)),
          "shut": ("", (96, 100, 104))}


def _stall(P, word="", hue=(0, 0, 0), w=4.2, d=3.2, h=2.95):
    """A stall of a food hall: a wall at each side, a lit board with a plain word across its front. Without a word: to let, its shutter down."""
    for x in (-w / 2, w / 2 - .10):
        P.solid(x, x + .10, 0, 2.0, 0, d)
        P.box("offwhite", x, x + .10, 0, h, 0, d, skip="kb")
        P.box("charcoal", x - .01, x + .11, 0, .12, d - .02, d + .01, skip="kb")
    P.box(hue, -w / 2, w / 2, h - .62, h, d - .12, d + .10, skip="")
    P.box("oak_light", -w / 2 + .10, w / 2 - .10, h - .66, h - .62, d - .12, d + .10, skip="t")
    if word:
        P.text(sign((250, 244, 228)), word, 0, h - .46, d + .103, .30)
        P.box("tube", -w / 2 + .3, w / 2 - .3, h - .675, h - .66, d - .04, d, skip="t")
        P.box(shade(hue, .72), -w / 2 + .10, w / 2 - .10, 0, h, 0, .012, only="f")
        P.lamp(0, h - .75, d - .6, .8)
        return
    P.solid(-w / 2, w / 2, 0, 2.0, d - .12, d - .04)
    n = 15 if P.near else 1
    for i in range(n):
        y0, y1 = (h - .66) * i / n, (h - .66) * (i + 1) / n
        P.box("steel", -w / 2 + .10, w / 2 - .10, y0 + (.012 if n > 1 else 0), y1, d - .10, d - .06, skip="klr")
        P.box("smoke", -w / 2 + .10, w / 2 - .10, y0, y0 + .012, d - .10, d - .072, only="f") if n > 1 else None


for _k, (_w, _h) in STALLS.items():
    part(f"fw_stall_{_k}", "west_food", mount="wall", word=_w, hue=_h, note="A stall of a food hall.")(_stall)


@part("fw_net", "west_food", mount="wall")
def net(P, w=2.2, h=1.1, y=1.35):
    """A fishing net hung in a bow with corks, two buoys and a ring of rope."""
    rope = (190, 168, 124)
    sag = lambda x: .22 * (1 - (2 * x / w) ** 2)
    n = 11 if P.near else 5
    xs = [-w / 2 + w * i / n for i in range(n + 1)]
    for i, x in enumerate(xs[:-1]):
        for s in (0, 1):
            a, b = (xs[i + s], xs[i + 1 - s])
            P.tube(rope, [(a, y + h - sag(a) * .4, .02), (b, y + .25 - sag(b) * .5, .025)], .004, 3, caps=False)
    for q in range(4 if P.near else 2):
        k = q / (3 if P.near else 1)
        P.tube(rope, [(x, y + h - sag(x) * .4 - k * (h - .25 + sag(x) * .1), .028) for x in xs], .005 if 0 < k < 1 else .010, 4, caps=False)
    for x in xs[1:-1:2]:
        P.ball("orange/plain", x, y + h - sag(x) * .4, .04, .035, 6)
    for x, c, d in ((-w / 2 + .35, (190, 52, 44), (240, 236, 226)), (w / 2 - .45, (44, 84, 140), (238, 196, 70))):
        P.lathe([c, d, c, c], [(.05, 0), (.085, .08), (.085, .20), (.06, .34), (.015, .36)], x, y - .10, .10, n=8, caps="0")
        P.tube(rope, [(x, y + .26, .10), (x, y + .55, .03)], .006, 4)


@part("fw_papel", "west_food", mount="ceiling", w=3.0)
def papel(P, w=3.0, drop=.30):
    """A string of cut paper flags, each of another colour."""
    c = ((206, 44, 84), (240, 180, 40), (40, 140, 130), (236, 112, 40), (120, 76, 150), (90, 160, 70), (240, 232, 216))
    n = 9
    sag = lambda x: -drop - .22 * (1 - (2 * x / w) ** 2)
    P.tube("white", [(-w / 2, 0, 0), *((x, sag(x), 0) for x in (-w / 2 + .05, -w / 4, 0, w / 4, w / 2 - .05)), (w / 2, 0, 0)], .004, 3, caps=False)
    for i in range(n):
        x = -w / 2 + .18 + (w - .36) * i / (n - 1)
        y = sag(x)
        q = c[i % 7]
        a, b = x - .125, x + .125
        P.poly(q, [(a, y, .002), (a, y - .05, .002), (b, y - .05, .002), (b, y, .002)], True)
        for p in (a, b - .10):                               # a slit up the middle, a point at each foot
            P.poly(q, [(p, y - .05, .002), (p, y - .21, .002), (p + .10, y - .21, .002), (p + .10, y - .05, .002)], True)
            P.poly(q, [(p, y - .21, .002), (p + .05, y - .27, .002), (p + .10, y - .21, .002)], True)


@part("fw_rattan", "west_food", mount="ceiling", tint=("cane",))
def rattan(P, cane="rush", drop=1.0, r=.30):
    """Wide lamp woven of cane."""
    n = 12 if P.near else 8
    P.tube("black", [(0, 0, 0), (0, -drop + .28, 0)], .005, 3, caps=False)
    P.cyl("black", 0, -.03, 0, .05, .03, 8)
    pr = [(r, -drop), (r * .92, -drop + .10), (r * .62, -drop + .21), (.05, -drop + .29)]
    P.lathe([shade(cane, .9), cane, shade(cane, .85)], pr, n=n)
    P.lathe(shade(cane, .7), pr[::-1], n=n)
    P.ball("bulb", 0, -drop + .09, 0, .06, 7)
    P.lamp(0, -drop, 0, .8)


@part("fw_drop", "west_food", mount="ceiling", tint=("glass",))
def drop_lamp(P, glass="mustard/plain", drop=1.15):
    """Small bell lamp of coloured enamel, low over a table."""
    n = 11 if P.near else 7
    P.tube("black", [(0, 0, 0), (0, -drop + .22, 0)], .004, 3, caps=False)
    P.cyl("black", 0, -.03, 0, .045, .03, 8)
    P.lathe([glass, glass, "brass"], [(.15, -drop), (.13, -drop + .09), (.045, -drop + .18), (.02, -drop + .23)], n=n)
    P.lathe("white", [(.045, -drop + .175), (.128, -drop + .085), (.147, -drop + .002)], n=n)
    P.ball("bulb", 0, -drop + .06, 0, .038, 6)
    P.lamp(0, -drop - .02, 0, .7)


NEON = {
    "cup": ((255, 130, 170), [[(-.20, .50), (-.13, 0), (.13, 0), (.20, .50), (-.20, .50)], [(-.23, .50), (-.20, .58), (.20, .58), (.23, .50)], [(.03, .58), (.12, .84)]], [(-.07, .07), (.05, .06), (-.01, .14), (.08, .15), (-.09, .16)]),
    "fish": ((110, 200, 255), [[(-.42, .24), (-.20, .42), (.08, .44), (.26, .26), (.08, .08), (-.20, .10), (-.42, .24)], [(.26, .26), (.44, .42), (.40, .26), (.44, .10), (.26, .26)], [(-.16, .16), (-.10, .26), (-.16, .36)]], [(-.29, .29)]),
    "flame": ((255, 120, 60), [[(0, 0), (-.22, .10), (-.26, .30), (-.12, .48), (-.10, .66), (.06, .54), (.10, .40), (.18, .48), (.26, .28), (.20, .10), (0, 0)], [(0, .06), (-.10, .16), (-.02, .32), (.08, .20), (0, .06)]], []),
    "leaf": ((130, 240, 140), [[(-.02, 0), (-.24, .22), (-.18, .48), (.02, .68), (.20, .46), (.22, .20), (-.02, 0)], [(-.02, -.10), (.0, .54)], [(-.01, .14), (.12, .26)], [(-.01, .28), (-.12, .40)]], []),
    "bird": ((255, 210, 70), [[(-.30, .10), (-.10, 0), (.14, .04), (.24, .22), (.20, .40), (.30, .46), (.20, .54), (.08, .50), (.02, .34), (-.18, .30), (-.34, .42), (-.30, .10)], [(.12, .56), (.14, .64), (.19, .56)]], [(.15, .45)]),
    "sun": ((255, 180, 70), [arc(0, .32, .17, 0, 360, 12)] + [[(.22 * math.cos(a), .32 + .22 * math.sin(a)), (.32 * math.cos(a), .32 + .32 * math.sin(a))] for a in (math.radians(45 * k) for k in range(8))], []),
}


def _neon(P, shape="cup", y=1.55, s=1.0):
    """A plain figure of light tube on the wall."""
    c, lines, dots = NEON[shape]
    for q in lines:
        P.tube(sign(c), [(a * s, y + b * s, .045) for a, b in q], .009, 5 if P.near else 3, caps=True)
    for a, b in dots:
        P.ball(sign(c), a * s, y + b * s, .045, .018 * s, 6)
    for a, b in (lines[0][0], lines[0][len(lines[0]) // 2]):
        P.box("black", a * s - .006, a * s + .006, y + b * s - .006, y + b * s + .006, 0, .04)
    P.lamp(0, y + .3 * s, .3, .3, c)


for _k in NEON:
    part(f"fw_neon_{_k}", "west_food", mount="wall", shape=_k, note="A plain figure of light tube on the wall.")(_neon)


# ---- painted walls: large flat pictures ----------------------------------------------------------------------

@part("fw_mural_sun", "west_food", mount="wall")
def mural_sun(P, w=3.4, h=1.9, y=1.0):
    """Painted wall: a low sun, hills, agaves."""
    f = lambda c, pts, z: P.shape(c, pts, lambda a, b: (a, y + b, z))
    f((236, 170, 84), [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], .003)
    f((228, 120, 62), [(-w / 2, 0), (w / 2, 0), (w / 2, h * .62), (-w / 2, h * .50)], .0045)
    f((248, 214, 120), arc(.35, h * .60, .46, 0, 345, 18), .006)
    f((150, 66, 60), [(-w / 2, 0), (w / 2, 0), (w / 2, .62), (w * .22, .92), (0, .60), (-w * .2, .84), (-w / 2, .52)], .0075)
    f((74, 96, 92), [(-w / 2, 0), (w / 2, 0), (w / 2, .30), (w * .1, .44), (-w * .25, .30), (-w / 2, .42)], .009)
    for x, s in ((-w * .34, 1.0), (w * .02, .8), (w * .36, 1.1)):
        for a in (-64, -40, -18, 0, 18, 40, 64):
            t = math.radians(a)
            u, v = math.sin(t), math.cos(t)
            f(((70, 140, 110), (92, 164, 124))[abs(a) % 4 == 0], [(x - .035 * v, .10 + .035 * u), (x + .035 * v, .10 - .035 * u), (x + .03 * v + .22 * s * u, .10 + .22 * s * v), (x + .50 * s * u, .10 + .50 * s * v), (x - .03 * v + .22 * s * u, .10 + .22 * s * v)], .0105 + .0004 * (a > 0))


@part("fw_mural_wave", "west_food", mount="wall")
def mural_wave(P, w=3.4, h=1.7, y=1.0):
    """Painted wall: rows of waves under a pale sky, a small boat."""
    f = lambda c, pts, z: P.shape(c, pts, lambda a, b: (a, y + b, z))
    f((214, 224, 218), [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], .003)
    f((232, 120, 74), arc(-w * .28, h * .72, .24, 0, 340, 16), .0045)
    f((90, 60, 46), [(.40, .98), (1.12, .98), (1.28, 1.14), (.28, 1.14)], .0045)
    f((240, 236, 224), [(.76, 1.20), (1.16, 1.20), (.76, 1.62)], .0045)
    f((196, 60, 52), [(.36, 1.20), (.72, 1.20), (.72, 1.54)], .0045)
    for k, c in enumerate(((120, 172, 180), (70, 132, 152), (44, 96, 124), (30, 66, 94))):
        top = 1.02 - .26 * k
        pts = [(-w / 2, 0), (w / 2, 0)]
        n = 24
        for i in range(n + 1):
            x = w / 2 - w * i / n
            pts.append((x, top + .09 * abs(math.sin((x * 1.9 + k * .8) * 1.6)) - .03))
        f(c, pts, .006 + .0015 * k)


@part("fw_mural_leaf", "west_food", mount="wall")
def mural_leaf(P, w=3.2, h=2.0, y=.9):
    """Painted wall: broad leaves on a dark green ground."""
    f = lambda c, pts, z: P.shape(c, pts, lambda a, b: (a, y + b, z))
    f((40, 74, 62), [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], .003)
    R = rng("mural leaf")
    for k in range(15):
        x, v, s, a = -w / 2 + .30 + (w - .6) * ((k * 7) % 15) / 14, .30 + (h - .60) * ((k * 4) % 15) / 14, R.uniform(.22, .30), math.radians(R.choice((-50, -20, 15, 45, 70)))
        q = lambda p, t: (max(-w / 2, min(w / 2, x + (p * math.cos(a) + t * math.sin(a)) * s)), max(0, min(h, v + (t * math.cos(a) - p * math.sin(a)) * s)))
        c = ((84, 138, 92), (122, 164, 98), (58, 112, 88), (188, 192, 120))[k % 4]
        z = .0045 + .0012 * (k % 6)
        f(c, [q(0, -1), q(.34, -.45), q(.42, .1), q(.22, .65), q(0, 1), q(-.22, .65), q(-.42, .1), q(-.34, -.45)], z)
        f(shade(c, .7), [q(-.015, -.95), q(.015, -.95), q(.008, .85), q(-.008, .85)], z + .0006)


@part("fw_mural_field", "west_food", mount="wall")
def mural_field(P, w=3.2, h=1.8, y=1.0):
    """Painted wall: a stripe of hills in cream, sage and rose, plain and quiet."""
    f = lambda c, pts, z: P.shape(c, pts, lambda a, b: (a, y + b, z))
    f((236, 222, 196), [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], .003)
    f((226, 156, 120), arc(w * .22, h * .60, .34, 0, 345, 18), .0045)
    for k, (c, t, p) in enumerate((((206, 180, 150), .95, .3), ((158, 176, 142), .70, 1.7), ((104, 134, 112), .42, 2.9))):
        pts = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 - w * i / 18, t + .16 * math.sin((w / 2 - w * i / 18) * 1.5 + p)) for i in range(19)]
        f(c, pts, .006 + .0015 * k)


# ---- boards with what there is ------------------------------------------------------------------------------------

BOARDS = {
    "pizza": (("SLICES", "PIES", "DRINKS"), (196, 48, 40)), "taco": (("TACOS", "BOWLS", "DRINKS"), (226, 120, 40)), "tea": (("MILK TEA", "FRUIT", "ICES"), (214, 112, 140)),
    "coffee": (("COFFEE", "TEA", "BAKED"), (70, 104, 96)), "chicken": (("WINGS", "COMBOS", "SIDES"), (222, 160, 40)), "grill": (("PLATES", "WRAPS", "SIDES"), (60, 130, 90)),
    "green": (("BOWLS", "GREENS", "SOUPS"), (92, 146, 78)), "rolls": (("ROLLS", "RICE", "SOUPS"), (60, 60, 64)), "subs": (("SUBS", "SALADS", "DRINKS"), (40, 110, 80)),
    "viet": (("BANH MI", "NOODLES", "COFFEE"), (196, 70, 50)), "donuts": (("DONUTS", "COFFEE", "BAGELS"), (226, 110, 140)),
}


def _board(P, words=(), hue=(0, 0, 0), w=1.8, drop=1.0, h=.62):
    """Three lit boards over a counter: a heading, pictures of dishes, lines for the rest."""
    y = -drop
    P.box("charcoal", -w / 2 - .02, w / 2 + .02, y - .02, y + h + .02, -.05, 0)
    for x in (-w / 2 + .15, w / 2 - .15):
        P.tube("black", [(x, 0, -.025), (x, y + h, -.025)], .008, 4, caps=False)
    R = rng("board", *words)
    n = w / 3
    pale, dark = lit((238, 230, 212)), lit((64, 58, 54))
    for i, word in enumerate(words):
        a, b = -w / 2 + n * i + .012, -w / 2 + n * (i + 1) - .012
        P.box(pale, a, b, y, y + h, 0, .004, only="f")
        P.box(lit(hue), a, b, y + h - .13, y + h, .004, .006, only="f")
        P.text(pale, word, (a + b) / 2, y + h - .10, .0065, .07, w=None) if P.near else None
        for j in range(3):
            x, q = a + .10 + .19 * j, y + h - .245
            P.lathe([lit((250, 248, 240)), lit(R.choice(((206, 110, 60), (126, 160, 80), (220, 180, 90), (180, 70, 56), (150, 96, 60)))), ], [(.075, .005), (.062, .0065), (0, .0065)], x, q, 0, axis="z", n=9)
        for j in range(4 if P.near else 0):
            q = y + .22 - .055 * j
            P.box(dark, a + .05, a + .05 + R.uniform(.22, .36), q, q + .018, .004, .0055, only="f")
            P.box(dark, b - .10, b - .04, q, q + .018, .004, .0055, only="f")
    P.lamp(0, y + h / 2, .3, .4)


for _k, (_w, _h) in BOARDS.items():
    part(f"fw_menu_{_k}", "west_food", mount="ceiling", words=_w, hue=_h, note="Lit boards over a counter: headings of the trade, pictures of dishes.")(_board)


# ---- what is on the tables ----------------------------------------------------------------------------------------------

@part("fw_sushi_set", "west_food", mount="top")
def sushi_set(P):
    """A wooden board with sushi, a dish of soy, sticks."""
    P.box("oak_light", -.15, .15, .02, .04, -.06, .06)
    for x in (-.10, .10):
        P.box("oak_light", x - .01, x + .01, 0, .02, -.055, .055)
    c = ((214, 84, 60), (236, 142, 96), (238, 226, 214), (190, 52, 56), (228, 188, 110))
    for i in range(5):
        x = -.115 + .048 * i
        P.bev("porcelain", x - .016, x + .016, .04, .062, -.045, .015, .006, "tv") if P.near else None
        P.bev(c[i], x - .018, x + .018, .060, .072, -.05, .02, .005, "t")
    for i in range(3 if P.near else 1):
        P.cyl("black", .13, .04, -.03 + .035 * i, .016, .025, 7)
        P.cyl("porcelain", .13, .0652, -.03 + .035 * i, .012, .001, 6)
    P.lathe(["porcelain", (60, 36, 26)], [(.02, 0), (.034, .018), (0, .012)], .22, 0, -.02, n=8)
    for z in (.10, .115):
        P.box("mahogany", -.12, .10, 0, .007, z, z + .006)


@part("fw_boil", "west_food", mount="top")
def boil(P):
    """A tray of crayfish, corn and potatoes on paper, a bowl of butter."""
    P.box("paper", -.27, .27, 0, .002, -.20, .20, only="t")
    P.box("steel", -.22, .22, .002, .03, -.15, .15, skip="t")
    P.box((176, 82, 48), -.21, .21, .01, .024, -.14, .14, only="t")
    R = rng("boil")
    for i in range(16 if P.near else 6):
        x, z = R.uniform(-.17, .17), R.uniform(-.10, .10)
        if i % 4 == 1:
            P.cyl((238, 200, 80), x - .035, .042, z, .021, .07, 6, axis="x", caps="01")
        elif i % 4 == 2:
            _blob(P, (222, 184, 116), x, .024, z, .032, 1.3, 6)
        else:
            a = R.uniform(0, 360)
            with P.at(x, .026, z, ry=a):
                P.bev((196, 50, 34), -.045, .03, 0, .026, -.014, .014, .007, "tv")
                P.poly((206, 58, 38), [(.03, .014, 0), (.075, .018, -.03), (.085, .018, -.012)], True)
                P.poly((206, 58, 38), [(.03, .014, 0), (.085, .018, .012), (.075, .018, .03)], True)
    P.lathe(["porcelain", (240, 206, 110)], [(.03, 0), (.045, .03), (0, .024)], .245, .002, -.16, n=8)


@part("fw_bucket", "west_food", mount="top")
def bucket(P):
    """A tin bucket with crackers and picks, a roll of paper on its stand."""
    P.lathe(["stainless", "stainless", "smoke"], [(.065, 0), (.085, .15), (.08, .15), (.065, .02)], -.09, 0, 0, n=10)
    P.tube("steel", [(-.17, .14, 0), (-.09, .22, 0), (-.01, .14, 0)], .004, 4)
    for x, z in ((-.11, .02), (-.07, -.02), (-.09, .03)):
        P.tube("steel", [(x, .04, z), (x * 1.15, .22, z * 1.6)], .006, 4)
    P.cyl("oak_light", .10, 0, 0, .065, .015, 9)
    P.cyl("white", .10, .015, 0, .058, .24, 10)
    P.cyl("oak_light", .10, .255, 0, .010, .05, 6)


@part("fw_tea_cups", "west_food", mount="top")
def tea_cups(P):
    """Three tall cups of iced tea with pearls and wide straws."""
    for i, (x, z, c, s) in enumerate(((-.09, .02, (206, 164, 118), (214, 80, 110)), (.01, -.04, (226, 150, 150), (70, 140, 130)), (.10, .03, (170, 196, 120), (240, 180, 60)))):
        P.lathe([c, c, "white", "white"], [(.031, .004), (.042, .15), (.046, .152), (.046, .160), (0, .162)], x, 0, z, n=8)
        P.lathe((48, 32, 28), [(.0315, .003), (.0345, .04)], x, 0, z, n=8)
        P.tube(s, [(x, .15, z), (x + .015, .235, z)], .006, 5)


@part("fw_donuts", "west_food", mount="top")
def donuts(P):
    """An open box of six donuts and a cup of coffee."""
    P.box("rose/plain", -.17, .09, 0, .045, -.09, .09, skip="t")
    P.box("white", -.165, .085, .008, .010, -.085, .085, only="t")
    P.poly("rose/plain", [(-.17, .045, -.09), (.09, .045, -.09), (.09, .20, -.14), (-.17, .20, -.14)], True)
    for i in range(6):
        _donut(P, DOUGH, GLAZES[i], -.125 + .085 * (i % 3), .010, -.042 + .085 * (i // 3), .040, 7)
    P.cyl("white", .17, 0, .03, .034, .11, 8, r1=.042)
    P.cyl((94, 60, 40), .17, .11, .03, .044, .012, 8)


@part("fw_basket", "west_food", mount="top")
def basket(P):
    """A paper-lined basket of fried chicken and fries, a dip beside it."""
    P.lathe([(170, 48, 40), (170, 48, 40), "paper", "paper"], [(.10, 0), (.14, .05), (.135, .055), (.10, .012), (0, .012)], n=9)
    R = rng("fried")
    for i in range(6 if P.near else 3):
        _blob(P, R.choice(((186, 108, 48), (206, 130, 60), (168, 88, 40))), R.uniform(-.075, .02), .014 + .018 * (i % 2), R.uniform(-.06, .06), R.uniform(.030, .042), 1.0, 6)
    for i in range(6 if P.near else 3):
        x, z = R.uniform(.02, .10), R.uniform(-.05, .05)
        P.box((236, 192, 92), x - .006, x + .006, .02, .075 + R.uniform(0, .02), z - .006, z + .006, skip="b")
    P.lathe(["white", (206, 60, 40)], [(.022, 0), (.032, .03), (0, .024)], .19, 0, .04, n=8)
    P.lathe(["white", (238, 226, 200)], [(.022, 0), (.032, .03), (0, .024)], .19, 0, -.04, n=8)


@part("fw_tacos", "west_food", mount="top")
def tacos(P):
    """Three tacos on an oval plate, limes, a small salsa."""
    P.lathe((60, 124, 130), [(.09, 0), (.15, .014), (0, .010)], n=10)
    for i in range(3):
        x = -.075 + .075 * i
        P.ext((230, 192, 116), [(x - .028, .060), (x - .014, .011), (x + .014, .011), (x + .028, .060), (x + .018, .054), (x - .018, .054)], -.065, .065, "z") if P.near else P.box((230, 192, 116), x - .024, x + .024, .01, .055, -.065, .065)
        for k in range(3 if P.near else 0):
            _blob(P, ((110, 160, 70), (196, 56, 44), (120, 70, 42), (240, 232, 214))[(k + i) % 4], x, .048, -.04 + .04 * k, .019, 1.0, 5)
    P.ball((150, 190, 80), .11, .02, .07, .018, 6)
    P.lathe(["porcelain", (190, 50, 36)], [(.022, 0), (.034, .028), (0, .022)], .20, 0, -.05, n=8)


@part("fw_curry", "west_food", mount="top")
def curry(P):
    """A bowl of curry, a plate with rice and greens, a glass of iced tea."""
    _bowl(P, "porcelain", (218, 146, 60), .085, -.07, -.03)
    for i in range(3 if P.near else 0):
        _blob(P, ((94, 146, 70), (196, 60, 44), (236, 226, 206))[i % 3], -.07 + .035 * math.cos(i * 1.7), .058, -.03 + .035 * math.sin(i * 1.7), .015)
    _plate(P, "porcelain", .10, .10, .03)
    _blob(P, (244, 242, 234), .10, .008, .03, .048, 1.2, 7)
    P.box((92, 144, 66), .13, .17, .010, .022, .0, .06, skip="b")
    _glass(P, (206, 110, 50), -.02, .12)


@part("fw_banh", "west_food", mount="top")
def banh(P):
    """A filled baguette on paper, a glass of iced coffee."""
    P.box("paper", -.17, .10, 0, .002, -.07, .07, only="t")
    P.ext((206, 146, 78), [(-.034, .004), (.034, .004), (.040, .022), (-.040, .022)], -.15, .08, "x", caps="01")
    P.ext((188, 122, 60), [(-.040, .036), (.040, .036), (.026, .060), (-.026, .060)], -.15, .08, "x", caps="01")
    P.box((116, 160, 74), -.145, .075, .020, .038, -.044, .044)
    for i in range(5 if P.near else 0):
        P.box(((230, 130, 50), (240, 234, 216))[i % 2], -.13 + .045 * i, -.105 + .045 * i, .030, .039, .040, .048)
    _glass(P, (120, 78, 50), .17, .02, .034, .14)


@part("fw_greens", "west_food", mount="top")
def greens(P):
    """A bowl of leaves, grains and roots, a fork."""
    P.lathe([(196, 158, 106), (196, 158, 106), (84, 138, 62)], [(.06, 0), (.115, .075), (.10, .064), (0, .066)], n=10)
    c = ((222, 120, 48), (160, 60, 92), (236, 220, 170), (198, 54, 48), (130, 176, 84), (70, 116, 54))
    for i in range(8 if P.near else 4):
        a = i * 2.4
        _blob(P, c[i % 6], .062 * math.cos(a) * (1 if i % 3 else .4), .064, .062 * math.sin(a) * (1 if i % 3 else .4), .027, .9)
    P.box("steel", .15, .162, 0, .004, -.08, .08)


@part("fw_rolls", "west_food", mount="top")
def rolls(P):
    """Rolls of rice and seaweed, cut, on a long plate; a cup of soup."""
    P.box("charcoal", -.15, .11, .004, .014, -.05, .05)
    c = ((236, 178, 80), (110, 156, 72), (214, 96, 62))
    for i in range(7):
        x = -.125 + .035 * i
        P.cyl((36, 48, 40), x, .040, -.0275 if i % 2 else -.0225, .026, .05, 8, axis="z", caps="")
        P.lathe(["porcelain"], [(.026, 0), (0, .0)], x, .040, .0275 if i % 2 else .0325, axis="z", n=8)
        P.box(c[i % 3], x - .009, x + .009, .032, .048, .033, .0345, only="f") if P.near else None
    _bowl(P, "stainless", (206, 120, 60), .05, .19, 0, .05)


@part("fw_burrito", "west_food", mount="top")
def burrito(P):
    """A burrito in foil on a tray, chips in a bag, a paper cup."""
    P.bev((158, 44, 38), -.19, .19, 0, .014, -.13, .13, .008, "t")
    P.cyl("aluminium", -.13, .045, .03, .034, .10, 9, axis="x", caps="01")
    P.cyl((230, 206, 160), -.03, .045, .03, .032, .07, 9, axis="x", caps="01")
    for i in range(7 if P.near else 2):
        P.poly((232, 184, 90), [(-.12 + .02 * i, .016 + .004 * (i % 3), -.09), (-.07 + .02 * i, .016 + .004 * (i % 3), -.08), (-.10 + .02 * i, .03 + .004 * (i % 2), -.04)], True)
    P.cyl("white", .12, .014, -.02, .034, .13, 8, r1=.043)
    P.cyl((206, 60, 44), .12, .144, -.02, .045, .010, 8)
    P.tube("white", [(.12, .15, -.02), (.13, .22, -.02)], .004, 4)


@part("fw_slice", "west_food", mount="top")
def slice_(P):
    """Two slices of pizza on paper plates, a can."""
    for x, z, a in ((-.11, .0, 20), (.10, .06, 200)):
        P.lathe("white", [(.075, 0), (.115, .012), (.07, .006), (0, .006)], x, 0, z, n=11)
        with P.at(x, .008, z, ry=a):
            P.poly((224, 132, 62), [(-.065, .010, -.07), (0, .010, .10), (.065, .010, -.07)])
            P.box((206, 152, 88), -.07, .07, 0, .022, -.088, -.066)
            for p, q in ((-.022, -.035), (.026, -.03), (.002, .02)):
                P.lathe((170, 46, 36), [(.014, .010), (.012, .014), (0, .014)], p, 0, q, n=6)
    P.cyl((196, 44, 40), .06, 0, -.10, .031, .115, 9)
    P.cyl("aluminium", .06, .115, -.10, .029, .004, 9)


@part("fw_pizza", "west_food", mount="top", tint=("cloth",))
def pizza_stand(P, cloth="red/plain"):
    """A whole pizza on a wire stand, plates and a shaker."""
    P.lathe("aluminium", [(.17, .115), (.18, .125), (0, .12)], n=12)
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        P.tube("steel", [(.14 * c, .115, .14 * s), (.15 * c, .0, .15 * s)], .004, 4)
    _pizza(P, 0, .124, 0, .165, 1)
    _plate(P, "porcelain", .09, -.30, .02)
    _plate(P, "porcelain", .09, .30, -.02)
    P.cyl("glass", .20, 0, .16, .024, .08, 7)
    P.cyl("steel", .20, .08, .16, .026, .02, 7)


@part("fw_pasta", "west_food", mount="top")
def pasta(P):
    """A deep plate of pasta with red sauce, a fork, a glass of wine."""
    P.lathe(["porcelain", "porcelain", (228, 184, 96)], [(.06, 0), (.13, .024), (.085, .012), (0, .02)], n=10)
    for i in range(3 if P.near else 2):
        a = i * 2.1
        P.lathe((232, 196, 110), [(.044, .016), (.048, .032), (.018, .038)], .032 * math.cos(a), .003 * i, .032 * math.sin(a), n=7)
    _blob(P, (186, 48, 34), 0, .038, 0, .040, .6, 7)
    P.box((92, 142, 64), -.012, .012, .060, .066, -.012, .010)
    P.box("steel", -.17, -.16, 0, .004, -.09, .09)
    P.lathe(["glass"] * 4, [(.034, .003), (.005, .008), (.005, .08), (.034, .12), (.028, .18)], .18, 0, -.06, n=6)
    P.lathe((110, 24, 38), [(.006, .085), (.031, .118), (0, .119)], .18, 0, -.06, n=6)


@part("fw_wine", "west_food", mount="top")
def wine(P):
    """A bottle, a candle and a small vase."""
    P.lathe([(40, 58, 44), (40, 58, 44), (110, 30, 38)], [(.036, 0), (.036, .19), (.013, .25), (.014, .30)], -.06, 0, 0, n=8, caps="1")
    P.lathe("cream/plain", [(.0365, .06), (.0365, .14)], -.06, 0, 0, n=8)
    P.cyl("glass", .05, 0, .03, .028, .06, 8)
    P.cyl("flame", .05, .012, .03, .012, .035, 6)


@part("fw_teapot", "west_food", mount="top", tint=("glaze",))
def teapot(P, glaze="slate_blue/plain"):
    """A round teapot and two small cups."""
    P.lathe([glaze, glaze, glaze, shade(glaze, .8)], [(.045, 0), (.075, .045), (.05, .09), (.02, .095), (0, .115)], -.05, 0, 0, n=10)
    P.tube(glaze, [(.015, .045, 0), (.055, .085, 0)], .010, 5)
    P.tube("rush", [(-.10, .08, 0), (-.05, .15, 0), (0, .08, 0)], .006, 4)
    for x, z in ((.12, .06), (.10, -.07)):
        P.lathe([glaze, (186, 150, 80)], [(.018, 0), (.028, .045), (0, .036)], x, 0, z, n=7)


@part("fw_sub", "west_food", mount="top")
def sub(P):
    """A long sandwich in two halves in a basket, chips, a cup."""
    P.lathe([(60, 116, 84), (60, 116, 84), "paper", "paper"], [(.11, 0), (.15, .045), (.145, .05), (.11, .010), (0, .010)], n=12)
    for z in (-.045, .045):
        P.bev((212, 158, 92), -.10, .06, .012, .036, z - .032, z + .032, .008, "vb")
        P.box((120, 164, 76), -.10, .062, .036, .044, z - .036, z + .036)
        P.box((190, 70, 56), -.10, .061, .044, .052, z - .033, z + .033)
        P.bev((204, 146, 80), -.10, .06, .052, .084, z - .032, z + .032, .014, "tv")
    P.cyl("white", .21, 0, .0, .034, .13, 8, r1=.043)
    P.cyl((60, 116, 84), .21, .13, .0, .045, .010, 8)


@part("fw_sauces", "west_food", mount="top")
def sauces(P):
    """Four squeeze bottles and a box of napkins."""
    for i, c in enumerate(((190, 44, 34), (238, 232, 216), (96, 142, 66), (232, 176, 50))):
        P.lathe([c, c], [(.024, 0), (.024, .13), (0, .185)], -.12 + .055 * i, 0, 0, n=5)
    P.box("black", .09, .19, 0, .13, -.05, .05)
    P.box("paper", .10, .18, .13, .15, -.02, .02)


@part("fw_boxes", "west_food", mount="top")
def boxes(P):
    """A stack of flat pizza boxes, a little askew."""
    R = rng("boxes")
    for i in range(12 if P.near else 1):
        h = .042 * (1 if P.near else 12)
        with P.at(R.uniform(-.008, .008), .042 * i, R.uniform(-.008, .008), ry=R.uniform(-3, 3)):
            P.box((206, 176, 132), -.21, .21, 0, h - .003, -.21, .21, skip="" if i in (0, 11) or not P.near else "")


@part("fw_cups", "west_food", mount="top")
def cups(P):
    """Towers of paper cups and lids beside a counter."""
    for i, (x, z, h, c) in enumerate(((-.15, 0, .34, "white"), (-.05, .02, .28, "terracotta"), (.05, -.01, .38, "white"), (.15, .02, .20, "sage/plain"))):
        P.cyl(c, x, 0, z, .040, h, 8, r1=.034)
        for k in range(4 if P.near else 0):
            P.lathe(shade(c, .85), [(.0405, h * (k + 1) / 5), (.0405, h * (k + 1) / 5 + .004)], x, 0, z, n=8)


@part("fw_chair_slat", "west_food", tint=("seat", "wood"), note="A plain wooden restaurant chair, light to draw: for rooms with many.")
def fw_chair_slat(P, wood="walnut", seat="walnut"):
    P.solid(-.21, .21, 0, .86, -.23, .21)
    P.seat(0, .455, 0)
    P.box(seat, -.20, .20, .435, .458, -.19, .20, skip="b")
    P.box(shade(wood, .85), -.18, .18, .39, .435, -.17, .18, skip="tb")
    for x in (-1, 1):
        P.box(wood, x * .185 - .016, x * .185 + .016, 0, .435, .165, .195, skip="tb")
        P.tube(wood, [(x * .18, 0, -.215), (x * .18, .44, -.18), (x * .185, .86, -.245)], [.018, .021, .015], 4, caps=False)
    for y, z in ((.56, -.198), (.67, -.215), (.79, -.234)) if P.near else ((.69, -.218),):
        h = .032 if P.near else .13
        P.box(shade(wood, 1.06), -.18, .18, y - h, y + h, z - .008, z + .010, skip="lr")


@part("fw_chair_shell", "west_food", tint=("shell",), note="A moulded shell on four steel legs, light to draw.")
def fw_chair_shell(P, shell="slate_blue", frame="chrome"):
    P.solid(-.21, .21, 0, .8, -.23, .22)
    P.seat(0, .45, 0)
    P.box(shell, -.20, .20, .432, .452, -.17, .21, skip="")
    q = [(-.17, .452), (-.205, .54), (-.225, .80)]
    for (z0, y0), (z1, y1) in zip(q, q[1:]):
        P.poly(shell, [(-.195, y0, z0), (.195, y0, z0), (.185, y1, z1), (-.185, y1, z1)])
        P.poly(shade(shell, .86), [(.195, y0, z0 - .008), (-.195, y0, z0 - .008), (-.185, y1, z1 - .008), (.185, y1, z1 - .008)])
    for x in (-1, 1):
        for z in (.19, -.20):
            P.tube(frame, [(x * .205, 0, z), (x * .165, .432, z * .8)], .010, 4, caps=False)


@part("fw_chair_bow", "west_food", tint=("seat", "wood"), note="A cafe chair with a bent back, light to draw.")
def fw_chair_bow(P, seat="rush", wood="mahogany"):
    P.solid(-.21, .21, 0, .87, -.24, .22)
    P.seat(0, .46, 0)
    P.lathe([wood, seat], [(.195, .428), (.205, .458), (0, .455)], 0, 0, .01, n=9)
    for x in (-1, 1):
        P.tube(wood, [(x * .185, 0, .185), (x * .135, .43, .135)], .013, 4, caps=False)
    hoop = lambda w, y, k: [(-w, 0, -.225), (-w * .92, .44, -.165), (-w * .95, y - .12, -.205), (-w * .5, y, -.225), (w * .5, y, -.225), (w * .95, y - .12, -.205), (w * .92, .44, -.165), (w, 0, -.225)]
    P.tube(wood, hoop(.185, .87, 0), .013, 4, caps=False)
    if P.near:
        P.tube(wood, [(-.10, .44, -.17), (-.10, .68, -.20), (0, .76, -.212), (.10, .68, -.20), (.10, .44, -.17)], .009, 4, caps=False)


@part("fw_stool", "west_food", tint=("seat", "metal"), note="A bar stool with a low back, light to draw.")
def fw_stool(P, seat="burgundy", metal="chrome", h=.75):
    P.solid(-.21, .21, 0, h, -.21, .21)
    P.seat(0, h, 0)
    P.lathe([metal, seat, seat], [(.16, h - .06), (.185, h - .045), (.175, h - .005), (0, h)], n=10)
    for x in (-1, 1):
        for z in (-1, 1):
            P.tube(metal, [(x * .19, 0, z * .19), (x * .12, h - .05, z * .12)], .012, 4, caps=False)
        P.tube(metal, [(x * .165, .26, -.165), (x * .165, .26, .165)], .008, 4, caps=False)
        P.tube(metal, [(-.165, .26, x * .165), (.165, .26, x * .165)], .008, 4, caps=False)
    q = [(-.17, -.05), (-.12, -.15), (.12, -.15), (.17, -.05)]
    for (x0, z0), (x1, z1) in zip(q, q[1:]):
        P.poly(seat, [(x0, h - .02, z0), (x1, h - .02, z1), (x1 * 1.05, h + .20, z1 * 1.1), (x0 * 1.05, h + .20, z0 * 1.1)], two=True)


@part("fw_dome", "west_food", mount="ceiling", tint=("shade_",), note="An enamelled dome lamp, light to draw.")
def fw_dome(P, shade_="forest/plain", drop=.9):
    P.tube("black", [(0, 0, 0), (0, -drop + .24, 0)], .004, 3, caps=False)
    pr = [(.21, 0), (.18, .085), (.06, .17), (.03, .25)]
    P.lathe(shade_, pr, 0, -drop, 0, n=10)
    P.lathe("white", [(.045, .165), (.175, .082), (.205, 0)], 0, -drop, 0, n=10)
    P.ball("bulb", 0, -drop + .06, 0, .040, 6)
    P.lamp(0, -drop + .02, 0, 1.0)


@part("fw_duct", "west_food", mount="ceiling", tint=("metal",), note="Three metres of round duct along x, light to draw: set them end to end.")
def fw_duct(P, metal="steel", w=3.0, r=.2, drop=.35):
    y = -drop - r
    P.lathe(metal, [(r, -w / 2), (r, w / 2)], 0, y, 0, "x", 10)
    for x in (-w / 2, 0) if P.near else ():
        P.lathe(shade(metal, .8), [(r, x), (r + .012, x + .02), (r + .012, x + .05), (r, x + .07)], 0, y, 0, "x", 10)
    for x in (-w / 2, w / 2):
        P.lathe("charcoal", [(0, x), (r - .001, x)] if x < 0 else [(r - .001, x), (0, x)], 0, y, 0, "x", 10)
    for x in (-w / 4, w / 4):
        for z in (-r - .012, r + .012):
            P.poly("steel", [(x - .015, 0, z), (x + .015, 0, z), (x + .015, y, z), (x - .015, y, z)], two=True)


@part("fw_stool_wood", "west_food", tint=("wood",), h=.74, note="A wooden bar stool, light to draw.")
def fw_stool_wood(P, wood="oak", h=.74):
    P.solid(-.18, .18, 0, h, -.18, .18)
    P.seat(0, h, 0)
    P.lathe(wood, [(.15, h - .032), (.165, h - .012), (0, h)], n=9)
    for x in (-1, 1):
        for z in (-1, 1):
            P.tube(wood, [(x * .19, 0, z * .19), (x * .105, h - .03, z * .105)], .014, 4, caps=False)
        P.tube(wood, [(x * .165, .22, -.165), (x * .165, .22, .165)], .009, 4, caps=False)
        P.tube(wood, [(-.145, .40, x * .145), (.145, .40, x * .145)], .009, 4, caps=False)


@part("fw_table_long", "west_food", tint=("wood", "leg"), note="A long table for six, light to draw.")
def fw_table_long(P, wood="oak_light", leg="black", w=2.2, d=.90, h=.75):
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, h - .045, h, -d / 2, d / 2, .008, "tvb")
    for x in (-w / 2 + .16, w / 2 - .16):
        for z in (-1, 1):
            P.tube(leg, [(x, 0, z * (d / 2 - .10)), (x, h - .045, z * (d / 2 - .22))], .024, 4, caps=False)
        P.box(leg, x - .022, x + .022, h - .085, h - .045, -d / 2 + .2, d / 2 - .2, skip="t")
    P.box(leg, -w / 2 + .16, w / 2 - .16, h - .085, h - .045, -.02, .02, skip="tlr")


@part("fw_table_round", "west_food", tint=("top", "metal"), note="A round cafe table on an iron stem, light to draw.")
def fw_table_round(P, top="marble", metal="iron", r=.35, h=.741):
    P.solid(-r * .8, r * .8, 0, h, -r * .8, r * .8)
    P.lathe(top, [(.05, h - .026), (r - .004, h - .026), (r, h - .005), (r - .006, h), (0, h)], n=14 if P.near else 9)
    P.lathe(metal, [(.21, 0), (.20, .018), (.05, .045), (.026, .09), (.026, h - .06), (.07, h - .026)], n=9)


@part("fw_booth", "west_food", tint=("vinyl", "top"), mount="wall", note="Two padded benches and a table between, end to the wall, light to draw.")
def fw_booth(P, vinyl="red/plain", top="offwhite", metal="chrome", w=1.75, d=1.25):
    P.solid(-w / 2 - .02, -w / 2 + .5, 0, 1.1, 0, d)
    P.solid(w / 2 - .5, w / 2 + .02, 0, 1.1, 0, d)
    P.solid(-.33, .33, 0, .75, .05, d)
    for s in (-1, 1):
        with P.at(mirror=s < 0):
            a = w / 2
            P.box("black", a - .46, a - .06, 0, .09, .01, d - .03, only="fl")
            P.box("walnut", a - .48, a - .06, .09, .33, .01, d - .01, only="fl")
            P.bev(vinyl, a - .5, a - .1, .33, .46, .01, d, .022, "tv")
            for i in range(4 if P.near else 1):              # fluted back
                n = 4 if P.near else 1
                P.bev(vinyl, a - .15, a - .06, .46, 1.04, .01 + (d - .02) * i / n, .01 + (d - .02) * (i + 1) / n, .026, "v", skip="rb")
            P.box("walnut", a - .06, a + .01, 0, 1.07, 0, d, skip="tb")
            P.box(metal, a - .13, a + .015, 1.04, 1.075, 0, d + .012, skip="k")
            for z in (.35, .9):
                P.seat(a - .3, .47, z, -90)
    P.box(metal, -.36, .36, .725, .748, .02, d, skip="kt")
    P.box(top, -.36, .36, .748, .755, .02, d, skip="kb")
    P.cyl(metal, 0, .02, .75, .035, .7, 7, caps="")
    P.lathe(metal, [(.24, 0), (.22, .018), (.04, .035)], 0, 0, .75, n=9)


@part("fw_rack", "west_food", note="Steel shelving with stacks of plates, bowls and glasses, light to draw.")
def fw_rack(P, w=1.1, d=.5, h=1.75):
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    for x in (-w / 2, w / 2):
        for z in (-d / 2, d / 2):
            P.box("chrome", x - .011, x + .011, 0, h, z - .011, z + .011, skip="b")
    R = rng("rack")
    for i in range(4):
        y = .23 + .47 * i
        P.box("steel", -w / 2, w / 2, y - .025, y, -d / 2, d / 2)
        for j in range(4 if i < 3 else 0):
            x, k, m = -w / 2 + w * (j + .5) / 4, (i + j * 2) % 3, R.randint(5, 11)
            if not P.near:
                P.box("white", x - .09, x + .09, y, y + .02 * m, -.09, .09, skip="b")
            elif k == 0:
                P.lathe("white", [(.105, y), (.112, y + .012 * m), (.105, y + .024 * m), (0, y + .024 * m)], x, 0, 0, n=8)
            elif k == 1:
                P.lathe("white", [(.05, y), (.082, y + .06), (.082, y + .05 + .02 * m), (0, y + .02 * m)], x, 0, 0, n=8)
            else:
                for u in range(4):
                    P.cyl("glass", x - .05 + .10 * (u % 2), y, -.06 + .12 * (u // 2), .032, .12, 6)


@part("fw_pots", "west_food", mount="top", note="Three pots on the stove, light to draw.")
def fw_pots(P):
    for x, z, r, h, c in ((-.28, .02, .13, .20, "stainless"), (.03, -.05, .10, .13, "stainless"), (.30, .04, .13, .05, "black")):
        P.lathe([c, c, "smoke" if h > .1 else (150, 78, 40)], [(r, 0), (r, h), (r - .01, h), (0, h * .8)], x, 0, z, n=9)
        if h > .1:
            for s in (-1, 1):
                P.box(c, x + s * r - .015, x + s * r + .015, h * .72, h * .80, z - .03, z + .03)
        else:
            P.box(c, x - .014, x + .014, h - .02, h, z + r, z + r + .18)


@part("fw_planter", "west_food", tint=("wood",), w=2.2, note="A long box with greenery between groups of tables, a bench along its front.")
def fw_planter(P, wood="oak_light", w=2.2, d=.52, h=.62):
    P.solid(-w / 2, w / 2, 0, 1.05, -d, 0)
    P.solid(-w / 2, w / 2, 0, .45, 0, .42)
    P.box(wood, -w / 2, w / 2, 0, h, -d, 0)
    P.box((70, 52, 40), -w / 2 + .03, w / 2 - .03, h - .02, h + .004, -d + .03, -.03, only="t")
    P.box(wood, -w / 2, w / 2, .40, .45, 0, .42, skip="k")
    for x in (-w / 2 + .1, 0, w / 2 - .1):
        P.box("black", x - .025, x + .025, 0, .40, .04, .38, skip="tb")
    for k in (-1, 0, 1):
        P.seat(k * .68, .45, .20)
    R = rng("planter")
    for i in range(9 if P.near else 4):
        x, z = -w / 2 + .15 + (w - .3) * i / (8 if P.near else 3), -d / 2 + (.09 if i % 2 else -.07)
        g = ((74, 122, 66), (96, 148, 78), (58, 100, 66))[i % 3]
        t = R.uniform(.26, .42)
        P.lathe(g, [(.05, h), (.15, h + t * .45), (.09, h + t * .85), (0, h + t)], x, 0, z, n=5)
        for a in range(3 if P.near else 0):
            q = math.radians(120 * a + 40 * i)
            c, s = math.cos(q), math.sin(q)
            P.poly(shade(g, 1.15), [(x - .03 * s, h + t * .4, z + .03 * c), (x + .03 * s, h + t * .4, z - .03 * c), (x + .20 * c, h + t * 1.15, z + .17 * s)], True)


parts = family(__name__)
