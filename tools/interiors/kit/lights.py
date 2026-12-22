"""Lamps: hanging, on the ceiling, on walls, standing. Each brings its light with P.lamp()."""
import math

from ._draw import MATERIALS, col, family, lit, mix, part, shade


def _rod(P, c, y, r=.006, cup=.05):
    """The ceiling cup and the stem down to y."""
    P.lathe(c, [(.012, -.035), (cup, -.018), (cup, 0)], n=10)
    P.tube(c, [(0, -.03, 0), (0, y, 0)], r, 5, caps=False)


@part("pendant_globe", "lights", mount="ceiling", tint=("metal",), drop=.75, r=.15)
@part("pendant_globe_large", "lights", mount="ceiling", tint=("metal",), drop=1.4, r=.24)
def pendant_globe(P, metal="brass", drop=.75, r=.15):
    """Opal glass globe on a stem."""
    _rod(P, metal, -drop + r * 1.9)
    P.lathe(metal, [(.055, -.05), (.055, 0), (.012, .035)], 0, -drop + 2 * r - .002, 0, n=10)
    k = 6 if P.near else 4
    P.lathe("bulb", [(r * math.sin(math.pi * i / k * .93), -r * math.cos(math.pi * i / k * .93)) for i in range(k + 1)], 0, -drop + r, 0, n=12)
    P.lamp(0, -drop + r, 0, 1.0)


@part("pendant_school", "lights", mount="ceiling", tint=("metal",))
def pendant_school(P, metal="bronze", drop=1.0):
    """Schoolhouse pendant: a stepped opal bowl under a bronze fitter."""
    _rod(P, metal, -drop + .24, .008, .065)
    P.lathe(metal, [(.075, .19), (.08, .21), (.05, .25), (.015, .28)], 0, -drop, 0, n=12)
    P.lathe("bulb", [(0, 0), (.09, .012), (.165, .06), (.175, .105), (.14, .14), (.085, .16), (.075, .19)], 0, -drop, 0, n=12)
    P.lamp(0, -drop + .05, 0, 1.2)


@part("pendant_dome", "lights", mount="ceiling", tint=("shade_",))
def pendant_dome(P, shade_="forest/plain", drop=.9):
    """Enamelled dome shade, white inside, with a bare bulb."""
    _rod(P, "black", -drop + .28, .004)
    o = [(.21, 0), (.205, .03), (.16, .10), (.09, .155), (.045, .185), (.04, .25), (.015, .28)]
    P.lathe(shade_, o, 0, -drop, 0, n=14)
    P.lathe("white", [(.03, .18), (.085, .145), (.15, .095), (.197, .028), (.2, 0), (.21, 0)], 0, -drop, 0, n=14)
    P.ball("bulb", 0, -drop + .06, 0, .038, 8)
    P.lamp(0, -drop + .02, 0, 1.0)


@part("pendant_drum", "lights", mount="ceiling", tint=("fabric",))
def pendant_drum(P, fabric="linen", drop=.7, r=.24):
    """Drum shade of cloth with a diffuser below."""
    _rod(P, "chrome", -drop + .24)
    c = lit(mix(fabric, "bulb", .35))
    P.lathe([col("chrome"), c, col("chrome")], [(r, 0), (r + .002, .012), (r + .002, .208), (r, .22)], 0, -drop, 0, n=16)
    P.cyl("bulb", 0, -drop + .004, 0, r + .0015, .001, 16, caps="0")
    P.lathe(shade(fabric, .9), [(r, .215), (.03, .215)], 0, -drop, 0, n=16)
    P.lamp(0, -drop + .05, 0, 1.0)


@part("pendant_cone", "lights", mount="ceiling", tint=("metal",))
def pendant_cone(P, metal="black", drop=1.1):
    """Slim metal cone for a counter or a bar."""
    _rod(P, metal, -drop + .24, .003, .04)
    P.lathe(metal, [(.075, 0), (.028, .2), (.012, .24)], 0, -drop, 0, n=10)
    P.lathe("white", [(.02, .17), (.068, .004), (.075, 0)], 0, -drop, 0, n=10)
    P.cyl("bulb", 0, -drop + .025, 0, .04, .002, 8, caps="0")
    P.lamp(0, -drop, 0, .5)


@part("pendant_lantern", "lights", mount="ceiling", tint=("metal",))
def pendant_lantern(P, metal="iron", drop=2.6):
    """Tall Gothic lantern on a chain, for a nave or a stair hall."""
    P.lathe(metal, [(.02, -.08), (.09, -.03), (.09, 0)], n=8)
    n = max(1, int((drop - .95) / .11))
    if P.near:
        for i in range(n):
            y = -.06 - (drop - 1.0) * i / n
            with P.at(0, y, 0, ry=90 * (i % 2)):
                P.tube(metal, [(-.014, -.02, 0), (0, 0, 0), (.014, -.02, 0), (.014, -.10, 0), (0, -.12, 0), (-.014, -.10, 0)], .004, 3, closed=True)
    else:
        P.box(metal, -.008, .008, -drop + .9, -.05, -.008, .008)
    y = -drop
    P.lathe(metal, [(0, 0), (.03, .03), (.05, .06), (.17, .09), (.19, .10), (.19, .125), (.17, .13)], 0, y, 0, n=6, turn=0)
    P.lathe(lit("cream"), [(.165, .13), (.165, .66)], 0, y, 0, n=6, turn=0)
    P.lathe(metal, [(.17, .655), (.20, .665), (.20, .70), (.13, .78), (.05, .87), (.02, .93), (.012, .98)], 0, y, 0, n=6, turn=0)
    for k in range(6):
        a = math.radians(60 * k)
        x, z = .172 * math.cos(a), .172 * math.sin(a)
        P.box(metal, x - .011, x + .011, y + .125, y + .67, z - .011, z + .011, skip="tb")
        a += math.radians(30)
        if P.near:
            x, z = .149 * math.cos(a), .149 * math.sin(a)
            P.box(metal, x - .005, x + .005, y + .13, y + .66, z - .005, z + .005, skip="tb")
    P.lathe(metal, [(.172, .40), (.180, .41), (.172, .42)], 0, y, 0, n=6, turn=0)
    P.lamp(0, y + .3, 0, 2.2)


@part("chandelier", "lights", mount="ceiling", tint=("metal",), arms=8, drop=1.5, r=.42)
@part("chandelier_small", "lights", mount="ceiling", tint=("metal",), arms=5, drop=.95, r=.30)
def chandelier(P, metal="brass", arms=8, drop=1.5, r=.42):
    """Turned brass chandelier with curved arms and candle lamps."""
    y = -drop
    P.lathe(metal, [(.015, -.05), (.07, -.02), (.07, 0)], n=10)
    P.tube(metal, [(0, -.04, 0), (0, y + .55, 0)], .009, 6, caps=False)
    P.lathe(metal, [(0, 0), (.02, .02), (.07, .07), (.085, .12), (.05, .17), (.025, .2), (.04, .26), (.055, .30), (.03, .36), (.02, .42), (.035, .47), (.02, .52), (.01, .56)], 0, y, 0, n=10)
    for i in range(arms):
        with P.at(0, y, 0, ry=360 * i / arms):
            P.tube(metal, [(0, .24, .03), (0, .17, .12), (0, .06, r * .5), (0, .05, r * .75), (0, .11, r * .95), (0, .19, r)], .008, 5)
            P.lathe(metal, [(.012, .17), (.045, .20), (.05, .215), (.03, .21), (.014, .22)], 0, 0, r, n=8)
            P.cyl("cream", 0, .21, r, .012, .09, 6, caps="")
            P.lathe("flame", [(.008, .30), (.014, .32), (.010, .35), (0, .375)], 0, 0, r, n=5)
    P.lamp(0, y + .25, 0, 2.4)


@part("chandelier_ring", "lights", mount="ceiling", tint=("metal",))
def chandelier_ring(P, metal="iron", r=.6, drop=1.8, n=10):
    """Iron ring with candle lamps on three chains, for a hall or a tavern."""
    y = -drop
    P.lathe(metal, [(.015, -.05), (.06, -.02), (.06, 0)], n=8)
    P.tube(metal, [(0, -.04, 0), (0, y + .75, 0)], .008, 5, caps=False)
    k = 24 if P.near else 10
    P.tube(metal, [(r * math.cos(2 * math.pi * i / k), y + .1, r * math.sin(2 * math.pi * i / k)) for i in range(k)], .016, 4, closed=True)
    for a in (0, 120, 240):
        a = math.radians(a)
        P.tube(metal, [(0, y + .75, 0), (r * math.cos(a), y + .11, r * math.sin(a))], .005, 4, caps=False)
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n
        x, z = r * math.cos(a), r * math.sin(a)
        P.lathe(metal, [(.012, .1), (.038, .13), (.04, .14), (.012, .14)], x, y, z, n=8)
        P.cyl("cream", x, y + .14, z, .013, .09, 6, caps="")
        P.lathe("flame", [(.008, .23), (.014, .25), (0, .30)], x, y, z, n=5)
    P.lamp(0, y + .3, 0, 2.6)


@part("strip_light", "lights", mount="ceiling", w=1.22)
@part("strip_light_long", "lights", mount="ceiling", w=2.44)
def strip_light(P, w=1.22):
    """Surface-mounted fluorescent fitting with a ribbed diffuser."""
    P.box("white", -.09, .09, -.025, 0, -w / 2, w / 2, skip="t")
    o = [(-.085, -.025), (-.08, -.06), (-.045, -.075), (.045, -.075), (.08, -.06), (.085, -.025)]
    P.ext("tube", o, -w / 2 + .02, w / 2 - .02, "z", skip=(5,), caps="")
    for s in (-1, 1):
        a, b = sorted((s * w / 2, s * (w / 2 - .022)))
        P.ext("white", [(-.09, -.02), (-.086, -.064), (-.048, -.08), (.048, -.08), (.086, -.064), (.09, -.02)], a, b, "z")
    P.lamp(0, -.12, 0, 1.4 * w / 1.22, "tube")


@part("strip_hung", "lights", mount="ceiling", tint=("metal",))
def strip_hung(P, metal="aluminium", w=2.4, drop=.6):
    """Slim linear light on wires, shining up and down."""
    y = -drop
    P.box(metal, -.035, .035, y, y + .07, -w / 2, w / 2, skip="tb")
    P.poly("tube", [(-.033, y + .004, -w / 2), (.033, y + .004, -w / 2), (.033, y + .004, w / 2), (-.033, y + .004, w / 2)])
    P.poly("tube", [(-.033, y + .066, w / 2), (.033, y + .066, w / 2), (.033, y + .066, -w / 2), (-.033, y + .066, -w / 2)])
    for s in (-1, 1):
        z = s * w * .38
        P.lathe(metal, [(.03, -.02), (.03, 0)], 0, 0, z, n=8, caps="0")
        P.tube("steel", [(0, 0, z), (0, y + .07, z)], .0016 if P.near else .0055, 3, caps=False)
    for i in (-1, 1):
        P.lamp(0, y - .05, i * w / 4, 1.0, "tube")


@part("troffer", "lights", mount="ceiling", w=.6, d=1.2)
@part("troffer_square", "lights", mount="ceiling", w=.6, d=.6)
def troffer(P, w=.6, d=1.2):
    """Recessed ceiling light for a tiled ceiling: a white frame, a diffuser in three ribs. Its face is 8 mm below the ceiling."""
    P.box("white", -w / 2, w / 2, -.008, 0, -d / 2, d / 2, only="lrfk")
    a, b = w / 2 - .025, d / 2 - .025
    for x0, x1, z0, z1 in ((-w / 2, w / 2, b, d / 2), (-w / 2, w / 2, -d / 2, -b), (-w / 2, -a, -b, b), (a, w / 2, -b, b)):
        P.poly("white", [(x0, -.008, z0), (x1, -.008, z0), (x1, -.008, z1), (x0, -.008, z1)])
    for x0, x1, c in ((-a, -a * .36, "tube"), (-a * .30, a * .30, "tube"), (a * .36, a, "tube")):
        P.poly(c, [(x0, -.0065, -b), (x1, -.0065, -b), (x1, -.0065, b), (x0, -.0065, b)])
    for s in (-1, 1):
        x0, x1 = sorted((s * a * .30, s * a * .36))
        P.poly("white", [(x0, -.0065, -b), (x1, -.0065, -b), (x1, -.0065, b), (x0, -.0065, b)])
    P.lamp(0, -.06, 0, 1.3 if d > 1 else .9, "tube")


@part("downlight", "lights", mount="ceiling")
def downlight(P, r=.075):
    """Small round recessed spot."""
    P.lathe("white", [(r * .72, -.003), (r, -.006), (r, 0)], n=14)
    P.cyl("bulb", 0, -.0035, 0, r * .73, .002, 14, caps="0", turn=180 / 14)
    P.lamp(0, -.05, 0, .55)


@part("track_spots", "lights", mount="ceiling", tint=("metal",))
def track_spots(P, metal="black", w=1.8):
    """Track with four spots turned different ways."""
    P.box(metal, -w / 2, w / 2, -.025, 0, -.017, .017, skip="t")
    for i, (a, b) in enumerate(((30, 40), (-20, 50), (15, 35), (200, 45))):
        x = -w / 2 + w * (i + .5) / 4
        P.box(metal, x - .02, x + .02, -.055, -.025, -.015, .015, skip="t")
        with P.at(x, -.075, 0, ry=a, rx=b):
            P.lathe(metal, [(.028, -.05), (.036, -.03), (.038, .10), (.034, .10)], 0, 0, 0, "z", 10, caps="0")
            P.cyl("bulb", 0, 0, .092, .034, .002, 10, axis="z")
        P.lamp(x, -.15, 0, .4)


@part("highbay", "lights", mount="ceiling")
def highbay(P, drop=.9):
    """Gymnasium light in a wire guard."""
    P.tube("steel", [(0, 0, 0), (0, -drop + .32, 0)], .008, 4, caps=False)
    y = -drop
    P.lathe("charcoal", [(.10, .10), (.13, .13), (.13, .28), (.09, .32), (0, .32)], 0, y, 0, n=12)
    P.lathe("aluminium", [(.235, .02), (.225, .045), (.13, .13)], 0, y, 0, n=16)
    P.lathe("white", [(.12, .12), (.225, .035), (.235, .02)], 0, y, 0, n=16)
    P.cyl("tube", 0, y + .05, 0, .21, .002, 14, caps="0")
    if P.near:
        for a in range(0, 180, 45):
            with P.at(0, y, 0, ry=a):
                P.tube("steel", [(-.235, .02, 0), (-.18, -.03, 0), (.18, -.03, 0), (.235, .02, 0)], .003, 3, caps=False)
    P.lamp(0, y, 0, 3.0, "tube")


@part("bulb_bare", "lights", mount="ceiling")
def bulb_bare(P):
    """Porcelain socket with a bare bulb, for a cellar."""
    P.lathe("porcelain", [(.012, -.052), (.028, -.05), (.05, -.02), (.055, 0)], n=8)
    P.lathe("bulb", [(0, -.15), (.022, -.142), (.03, -.12), (.024, -.09), (.014, -.05)], n=8)
    P.lamp(0, -.15, 0, .8)


@part("ceiling_fan", "lights", mount="ceiling", tint=("wood",))
def ceiling_fan(P, wood="walnut", metal="brass", drop=.45):
    """Ceiling fan with five blades and a light."""
    _rod(P, metal, -drop + .16, .012, .07)
    y = -drop
    P.lathe(metal, [(.06, 0), (.10, .02), (.115, .06), (.10, .12), (.05, .15), (.02, .17)], 0, y, 0, n=12)
    P.lathe("bulb", [(0, -.09), (.05, -.08), (.08, -.04), (.075, 0), (.06, .004)], 0, y, 0, n=10)
    for i in range(5):
        with P.at(0, y + .05, 0, ry=72 * i, rx=0):
            P.box(metal, .1, .2, -.003, .006, -.018, .018)
            with P.at(0, 0, 0, rx=10):
                P.ext(wood, [(.17, -.05), (.60, -.068), (.635, -.04), (.635, .04), (.60, .068), (.17, .05)], .0, .008, "y")
    P.lamp(0, y - .08, 0, 1.0)


@part("flush_dome", "lights", mount="ceiling", tint=("metal",))
def flush_dome(P, metal="brass", r=.17):
    """Flush glass bowl on a metal ring."""
    P.lathe(metal, [(r - .01, -.03), (r, -.028), (r, 0)], n=16)
    P.lathe("bulb", [(0, -.10), (r * .5, -.092), (r * .85, -.06), (r - .008, -.028)], n=16)
    P.lathe(metal, [(0, -.122), (.012, -.11), (.012, -.098)], n=6)
    P.lamp(0, -.14, 0, 1.0)


# ---- on walls: y = 0 is the floor, the lamp hangs at its real height ----------------------------

@part("sconce_candle", "lights", mount="wall", tint=("metal",))
def sconce_candle(P, metal="brass", y=1.7):
    """Two-armed wall light with candle lamps and small shades."""
    P.lathe(metal, [(.05, 0), (.05, .008), (.03, .018), (.018, .03)], 0, y, 0, "z", 10, caps="1")
    for s in (-1, 1):
        P.tube(metal, [(0, y, .02), (s * .05, y - .04, .07), (s * .10, y - .02, .10), (s * .11, y + .03, .10)], .006 if P.near else .011, 5)
        P.lathe(metal, [(.010, 0), (.026, .02), (.012, .022)], s * .11, y + .03, .10, n=8)
        P.cyl("cream", s * .11, y + .05, .10, .010, .06, 6, caps="")
        P.lathe(lit("linen"), [(.055, 0), (.036, .085)], s * .11, y + .09, .10, n=10)
        P.lathe(lit(shade("linen", .8)), [(.035, .084), (.054, .001)], s * .11, y + .09, .10, n=10)
    P.lamp(0, y + .12, .16, .7)


@part("sconce_globe", "lights", mount="wall", tint=("metal",))
def sconce_globe(P, metal="chrome", y=1.85):
    """Opal globe on a short arm."""
    P.lathe(metal, [(.055, 0), (.055, .012), (.02, .02)], 0, y, 0, "z", 10, caps="1")
    P.tube(metal, [(0, y, .01), (0, y - .02, .08), (0, y + .02, .11)], .010 if P.near else .011, 6)
    P.lathe(metal, [(.03, 0), (.035, .02)], 0, y + .015, .11, n=8, caps="0")
    P.ball("bulb", 0, y + .10, .11, .078, 10)
    P.lamp(0, y + .1, .2, .7)


@part("sconce_up", "lights", mount="wall", tint=("metal",))
def sconce_up(P, metal="bronze", y=1.9):
    """Half bowl throwing its light up the wall, for halls and theatres."""
    prof = [(.012, -.10), (.05, -.08), (.12, -.02), (.16, .05), (.165, .07)]
    P.lathe(metal, prof, 0, y, .004, n=12, turn=180, sweep=180)
    P.lathe(lit("cream"), [(.0, .045), (.155, .055)][::-1], 0, y, .004, n=12, turn=180, sweep=180)
    P.lathe(metal, [(.0, -.125), (.014, -.115), (.012, -.10)], 0, y, .02, n=6)
    P.lamp(0, y + .25, .15, .9)


@part("sconce_box", "lights", mount="wall", tint=("metal",))
def sconce_box(P, metal="aluminium", y=1.8):
    """Plain modern wall light: a lit panel between two metal edges."""
    P.box("bulb", -.05, .05, y - .16, y + .16, .006, .085)
    for s in (-1, 1):
        P.box(metal, -.055, .055, y + s * .165 - .008, y + s * .165 + .008, 0, .09)
    P.box(metal, -.055, .055, y - .16, y + .16, 0, .006)
    P.lamp(0, y, .16, .7)


@part("light_emergency", "lights", mount="wall")
def light_emergency(P, y=2.35):
    """Emergency light: a white box with two heads."""
    P.bev("white", -.14, .14, y - .06, y + .05, 0, .07, .008)
    for s in (-1, 1):
        with P.at(s * .085, y + .105, .040, rx=30, ry=s * 25):
            P.lathe("white", [(.022, -.03), (.04, .0), (.043, .03), (.036, .03)], 0, 0, 0, "z", 10, caps="0")
            P.cyl("chrome", 0, 0, .026, .038, .001, 10, axis="z")
    P.box("sign_red", -.012, -.004, y - .045, y - .037, .07, .071, only="f")


@part("mirror_light", "lights", mount="wall", tint=("metal",))
def mirror_light(P, metal="chrome", y=2.0, w=.6):
    """Bar with three globes over a bathroom mirror."""
    P.bev(metal, -w / 2, w / 2, y - .04, y + .04, 0, .025, .006)
    for i in range(3):
        x = (i - 1) * w * .33
        P.cyl(metal, x, y, .02, .022, .03, 8, axis="z")
        P.ball("bulb", x, y, .095, .048, 8)
    P.lamp(0, y, .16, .9)


# ---- standing --------------------------------------------------------------------------------------

def _shade_(P, c, x, y, z, r0, r1, h, n=14):
    k = lit(mix(c, "bulb", .3))
    P.lathe([shade(c, .75), k, shade(c, .75)], [(r0, 0), (r0 + (r1 - r0) * .05, h * .05), (r0 + (r1 - r0) * .95, h * .95), (r1, h)], x, y, z, n=n)
    P.lathe(lit("cream"), [(r1 - .001, h), (r0 - .001, 0)], x, y, z, n=n)


@part("lamp_table", "lights", mount="top", tint=("body", "fabric"))
def lamp_table(P, body="slate_blue", fabric="linen"):
    """Table lamp: a ceramic jar and a cloth shade."""
    P.lathe(["walnut", body, body, body, body, body, "brass", "brass"], [(.07, 0), (.07, .02), (.06, .03), (.095, .10), (.09, .18), (.05, .25), (.03, .27), (.012, .28), (.010, .40)], n=12)
    _shade_(P, fabric, 0, .33, 0, .17, .11, .22)
    P.ball("bulb", 0, .43, 0, .028, 6)
    P.lamp(0, .44, 0, .7)


@part("lamp_banker", "lights", mount="top", tint=("glass_",))
def lamp_banker(P, glass_="forest/plain", metal="brass"):
    """Desk lamp with a long green glass shade."""
    P.bev(metal, -.10, .10, 0, .02, -.07, .07, .008, "tv")
    P.tube(metal, [(0, .02, -.03), (0, .27, -.03), (0, .31, 0), (0, .33, .02)], .008, 6)
    o = [(-.07, .285), (-.062, .33), (-.03, .36), (.03, .36), (.062, .33), (.07, .285)]
    P.ext(glass_, [(a + .02, b) for a, b in o], -.135, .135, "x", skip=(5,))
    P.poly("bulb", [(-.128, .286, -.046), (.128, .286, -.046), (.128, .286, .086), (-.128, .286, .086)])
    P.lamp(0, .25, .03, .5)


@part("lamp_desk", "lights", mount="top", tint=("metal",))
def lamp_desk(P, metal="black"):
    """Jointed desk lamp."""
    P.lathe(metal, [(.085, 0), (.085, .02), (.02, .03)], n=12, caps="1")
    P.tube(metal, [(0, .03, 0), (0, .24, -.10)], .007, 5)
    P.tube(metal, [(0, .24, -.10), (0, .42, .06)], .007, 5)
    P.ball("chrome", 0, .24, -.10, .013, 6)
    with P.at(0, .41, .07, rx=155):
        P.lathe(metal, [(.075, .12), (.05, .04), (.022, .0), (.018, -.03)][::-1], 0, 0, 0, "y", 12, caps="0")
        P.cyl("bulb", 0, .10, 0, .06, .002, 10)
    P.lamp(0, .28, .14, .5)


@part("lamp_floor", "lights", tint=("fabric", "metal"))
def lamp_floor(P, fabric="linen", metal="bronze"):
    """Standard lamp with a cloth shade."""
    P.solid(-.12, .12, 0, 1.6, -.12, .12)
    P.lathe(metal, [(.15, 0), (.155, .015), (.05, .035), (.014, .05), (.012, .7), (.02, .72), (.012, .74), (.012, 1.38)], n=12)
    _shade_(P, fabric, 0, 1.30, 0, .24, .15, .27, 16)
    P.ball("bulb", 0, 1.42, 0, .03, 6)
    P.lamp(0, 1.42, 0, 1.0)


@part("lamp_arc", "lights", tint=("metal",))
def lamp_arc(P, metal="chrome"):
    """Arched floor lamp on a marble block, reaching over a sofa."""
    P.solid(-.14, .14, 0, .6, -.18, .18)
    P.bev("marble", -.12, .12, 0, .16, -.17, .17, .012, "tv")
    P.tube(metal, [(0, .16, -.05), (0, 1.35, -.05)] + [(0, 1.35 + .72 * math.sin(math.radians(a)), -.05 + .8 * (1 - math.cos(math.radians(a)))) for a in (20, 40, 60, 80, 100, 120)], .012, 6)
    y, z = 1.35 + .72 * math.sin(math.radians(120)), -.05 + .8 * 1.5
    P.lathe(metal, [(.17, -.10), (.15, -.02), (.08, .05), (.015, .075)], 0, y - .06, z, n=14)
    P.lathe(lit("cream"), [(.07, .04), (.145, -.02), (.165, -.10)], 0, y - .06, z, n=14)
    P.ball("bulb", 0, y - .12, z, .05, 8)
    P.lamp(0, y - .2, z, 1.0)


parts = family(__name__)
