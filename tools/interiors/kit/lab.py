"""Laboratories, workshops, consulting rooms."""
import math

from ._draw import MATERIALS, family, lit, part, rng, shade

LIQUIDS = [(70, 130, 180), (190, 70, 60), (220, 180, 70), (96, 150, 96), (150, 96, 150), (214, 220, 224)]


def glassware(P, x0, x1, y, z, key, n):
    """A row of flasks, beakers and bottles on y."""
    R = rng("glassware", key)
    n = n if P.near else max(2, n // 3)
    for i in range(n):
        x, zz, s = x0 + (x1 - x0) * (i + .5) / n, z + R.uniform(-.03, .03), R.uniform(.85, 1.2) * (1 if P.near else 1.5)
        k, c = R.randint(0, 3), R.choice(LIQUIDS)
        if not P.near:
            P.box((110, 64, 30) if k == 2 else c, x - .05, x + .05, y, y + .10 * s, zz - .05, zz + .05, skip="b")
            continue
        if k == 0:                                         # conical flask
            P.lathe("glass", [(.045 * s, 0), (.014 * s, .09 * s), (.014 * s, .13 * s), (.018 * s, .135 * s)], x, y, zz, n=9)
            P.lathe(c, [(.041 * s, .002), (.027 * s, .045 * s), (0, .045 * s)], x, y, zz, n=7)
        elif k == 1:                                       # beaker
            P.lathe("glass", [(.036 * s, 0), (.036 * s, .10 * s), (.040 * s, .105 * s)], x, y, zz, n=9)
            P.cyl(c, x, y + .002, zz, .033 * s, .05 * s, 7)
        elif k == 2:                                       # bottle of reagent
            P.lathe([(110, 64, 30), "paper", (110, 64, 30), (110, 64, 30), "black"], [(.036 * s, 0), (.036 * s, .03 * s), (.036 * s, .09 * s), (.034 * s, .11 * s), (.014 * s, .135 * s), (.017 * s, .165 * s)], x, y, zz, n=8, caps="1")
        else:                                              # measuring cylinder
            P.lathe("glass", [(.034 * s, 0), (.034 * s, .008), (.015 * s, .012), (.015 * s, .24 * s)], x, y, zz, n=8)
            P.cyl(c, x, y + .013, zz, .0125 * s, .12 * s, 6)


@part("glassware_row", "lab", mount="top")
def glassware_row(P):
    """Flasks, beakers and bottles standing in a row."""
    glassware(P, -.4, .4, 0, 0, "row", 7)


@part("flask_set", "lab", mount="top")
def flask_set(P):
    """Retort stand with a round flask over a burner, and a rack of test tubes."""
    P.box("charcoal", -.22, -.02, 0, .015, -.08, .08)
    P.tube("chrome", [(-.20, .01, -.05), (-.20, .55, -.05)], .006, 5)
    P.tube("steel", [(-.21, .36, -.05), (-.10, .36, 0)], .005, 4)
    P.lathe("glass", [(0, .17), (.045, .20), (.055, .235), (.045, .27), (.014, .30), (.014, .40), (.018, .405)], -.10, 0, 0, n=10)
    P.lathe(LIQUIDS[0], [(0, .175), (.042, .20), (.051, .235), (0, .236)], -.10, 0, 0, n=8)
    P.lathe(["steel", "brass", "brass"], [(.04, .015), (.03, .03), (.009, .035), (.009, .12)], -.10, 0, 0, n=8, caps="1")
    P.lathe((90, 150, 240), [(.004, .12), (.009, .135), (0, .165)], -.10, 0, 0, n=5)
    P.box("beech", .04, .30, .10, .112, -.03, .03)
    P.box("beech", .04, .30, 0, .012, -.03, .03)
    for x in (.04, .29):
        P.box("beech", x, x + .01, 0, .112, -.03, .03, skip="tb")
    for i in range(6):
        P.lathe("glass", [(0, .012), (.009, .02), (.009, .16), (.011, .162)], .07 + .04 * i, 0, 0, n=6)
        P.lathe(LIQUIDS[i], [(.0072, .018), (.0072, .07 + .012 * (i % 3)), (0, .071 + .012 * (i % 3))], .07 + .04 * i, 0, 0, n=5)


def _base(P, x0, x1, z0, z1, body, front, h=.86, key=0):
    """Lab base units: doors and drawers with bar handles, on a dark plinth."""
    P.box("black", x0, x1, 0, .10, z0, z1 - .06 * front, skip="tb")
    P.box(body, x0, x1, .10, h, z0, z1, skip="tb" + ("k" if front > 0 else ""))
    n = max(1, round((x1 - x0) / .5))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        cells = ((.12, .84),) if (i + key) % 3 != 1 or not P.near else ((.12, .40), (.41, .63), (.64, .84))
        for y0, y1 in cells:
            P.box(shade(body, 1.0), a + .006, b - .006, y0, y1, z1, z1 + .018, skip="k")
            P.box("steel", (a + b) / 2 - .07, (a + b) / 2 + .07, y1 - .06, y1 - .045, z1 + .018, z1 + .036, skip="k") if P.near else None


@part("bench_lab_wall", "lab", mount="wall", tint=("body",))
def bench_lab_wall(P, body="oak_light", w=1.8, d=.75, h=.92, shelf=True):
    """Wall bench 1.8 m: base units, black resin top, gas taps and sockets, reagent shelves with bottles above."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    _base(P, -w / 2, w / 2, 0, d - .05, body, 1)
    P.bev("black", -w / 2, w / 2, .86 + .02, h, 0, d, .006, "tb")
    P.box(body, -w / 2, w / 2, .84, .88, 0, d - .05, skip="tk")
    P.box("black", -w / 2, w / 2, h, h + .10, 0, .02, skip="kb")
    _taps(P, (-.5, .5), h, .10)
    if shelf:
        for x in (-w / 2 + .06, 0, w / 2 - .06):
            P.box("steel", x - .015, x + .015, h + .10, 1.95, 0, .02, skip="k")
        for y, k in ((1.38, 1), (1.74, 2)):
            P.box(body, -w / 2, w / 2, y, y + .02, .02, .28)
            P.box("steel", -w / 2, w / 2, y + .045, y + .052, .27, .277)
            glassware(P, -w / 2 + .06, w / 2 - .06, y + .02, .14, ("wall", k), 7)


def _taps(P, xs, y, z, turn=0):
    for x in xs if P.near else ():
        with P.at(x, y, z, ry=turn):
            P.lathe("chrome", [(.022, 0), (.016, .02), (.012, .09), (.016, .12), (0, .125)], n=7)
            for s in (-1, 1):
                P.tube("chrome", [(0, .08, 0), (s * .05, .08, .02), (s * .06, .065, .05)], [.007, .007, .005], 5)
                P.box("sign_yellow", s * .035 - .009, s * .035 + .009, .092, .098, -.004, .022)


@part("bench_lab_island", "lab", tint=("body",))
def bench_lab_island(P, body="oak_light", w=3.0, d=1.5, h=.92):
    """Island bench 3 m: units on both sides, black top, a middle shelf of glassware, gas taps, a sink at the +x end."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    for a in (0, 180):
        with P.at(ry=a):
            _base(P, -w / 2, w / 2, 0, d / 2 - .05, body, 1, key=a // 180)
    x0, x1, y = w / 2 - .52, w / 2 - .10, h
    P.box("black", -w / 2 - .02, x0, .86, h, -d / 2, d / 2, skip="r")
    P.box("black", x1, w / 2 + .02, .86, h, -d / 2, d / 2, skip="l")
    for z0, z1 in ((-d / 2, -.24), (.24, d / 2)):
        P.box("black", x0, x1, .86, h, z0, z1, skip="lr")
    P.well(shade("black", 1.15), x0, x1, -.24, .24, h, .28)
    P.tap("chrome", (x0 + x1) / 2, h, -.33, .34, .24, False)
    for s in (-1, 1):
        P.cyl("sign_blue" if s > 0 else "sign_red", (x0 + x1) / 2 + s * .05, h + .06, -.31, .016, .03, 6, axis="z")
    for x in (-w / 2 + .10, -.15, x0 - .15):
        P.box("steel", x - .015, x + .015, h, 1.72, -.02, .02, skip="b")
    for i, q in enumerate((1.28, 1.60)):
        P.box(body, -w / 2 + .06, x0 - .10, q, q + .02, -.16, .16)
        for s in (-1, 1):
            P.box("steel", -w / 2 + .06, x0 - .10, q + .05, q + .058, s * .155 - .003, s * .155 + .003)
        glassware(P, -w / 2 + .14, x0 - .18, q + .02, 0, ("island", i), 8)
    _taps(P, (-.95, -.1), h, .30)
    _taps(P, (-.95, -.1), h, -.30, 180)
    P.box("pale", -.68, -.36, h, h + .07, -.05, .05)
    for s in (-1, 1):
        for x in (-.60, -.44):
            P.box("black", x - .02, x + .02, h + .02, h + .055, *sorted((s * .05, s * .0508)), only="f" if s > 0 else "k")
    with P.at(-1.1, h, .55):
        glassware(P, -.15, .25, 0, 0, "bench", 3)


@part("hood_fume", "lab", mount="wall", tint=("body",))
def hood_fume(P, body="white", w=1.5, d=.85, h=2.45):
    """Fume cupboard with its sash half up, a lit inside with flasks, service taps on the posts."""
    P.solid(-w / 2, w / 2, 0, 2, 0, d)
    _base(P, -w / 2, w / 2, 0, d - .08, "pale", 1)
    P.box("black", -w / 2, w / 2, .86, .92, 0, d)
    for s in (-1, 1):
        x0, x1 = sorted((s * w / 2, s * (w / 2 - .11)))
        P.box(body, x0, x1, .92, h, 0, d, skip="b")
        for i, c in enumerate(("sign_blue", "sign_yellow", "sign_red")):
            P.cyl(c, s * (w / 2 - .055), 1.02 + .13 * i, d, .018, .03, 7, axis="z")
        P.box("black", s * (w / 2 - .055) - .022, s * (w / 2 - .055) + .022, 1.45, 1.52, d, d + .004, only="f")
    a = w / 2 - .11
    P.box(body, -a, a, 1.95, h, 0, d - .001, skip="lrk")
    P.box(shade(body, .92), -a, a, .92, 1.95, .12, .13, only="f")
    for i in range(3):
        P.box("charcoal", -a + .1, a - .1, 1.05 + .32 * i, 1.065 + .32 * i, .13, .1305, only="f")
    P.box("tube", -.4, .4, 1.935, 1.95, .35, .42, skip="t")
    P.box("glass", -a, a, 1.42, 2.0, d - .06, d - .05, only="f")
    P.box("steel", -a, a, 1.40, 1.44, d - .07, d - .03)
    P.box("steel", -a + .1, a - .1, 1.40, 1.415, d - .03, d - .005)
    P.box("screen", .30, .46, 2.05, 2.15, d - .001, d + .001, only="f")
    P.box(lit((90, 200, 140)), .33, .38, 2.08, 2.12, d + .001, d + .0016, only="f")
    with P.at(-.25, .92, .42):
        flask_set(P)
    glassware(P, .15, .55, .92, .45, "hood", 4)
    P.lamp(0, 1.8, .45, .6, "tube")


@part("microscope", "lab", mount="top")
def microscope(P):
    """Laboratory microscope; the user at +z."""
    P.bev("offwhite", -.09, .09, 0, .05, -.13, .10, .015, "tv")
    P.ext("offwhite", [(-.13, .05), (-.05, .05), (-.07, .22), (-.02, .30), (-.02, .34), (-.10, .34), (-.13, .28)], -.03, .03, "x")
    P.box("black", -.08, .08, .135, .15, -.06, .09)
    P.box("glass", -.035, .035, .1505, .152, -.01, .015, skip="b")
    P.lathe("charcoal", [(.022, .10), (.026, .135)], 0, 0, .02, n=8)
    P.lathe(lit((250, 244, 220)), [(.02, .052), (0, .054)], 0, 0, .02, n=8)
    P.lathe(["chrome", "chrome", "black", "black"], [(.006, .165), (.012, .20), (.012, .23), (.034, .24), (.034, .27)], 0, 0, .02, n=8, caps="1")
    P.box("offwhite", -.03, .03, .27, .33, -.05, .06)
    with P.at(0, .32, .04, rx=40):
        for s in (-1, 1):
            P.lathe("black", [(.017, 0), (.017, .09), (.021, .095), (.021, .115), (0, .112)], s * .030, 0, 0, n=8)
    for s in (-1, 1):
        P.cyl("black", s * .03 if s > 0 else -.055, .10, -.09, .022, .025, 9, axis="x", caps="01")


@part("balance", "lab", mount="top")
def balance(P):
    """Fine scale under a glass draught shield."""
    P.bev("white", -.11, .11, 0, .08, -.17, .17, .012, "tv")
    P.ext("charcoal", [(.10, .06), (.171, .015), (.171, .03), (.10, .082)], -.09, .09, "x")
    P.box("screen", -.05, .05, .035, .06, .1715, .172, only="f")
    P.lathe("chrome", [(.045, .09), (.045, .096), (0, .097)], 0, 0, -.03, n=12)
    P.box("glass", -.095, .095, .08, .30, -.15, .09, skip="b")
    for x in (-.095, .095):
        P.box("charcoal", x - .004, x + .004, .08, .30, .086, .094, skip="b")
    P.box("charcoal", -.099, .099, .30, .31, -.154, .094)


@part("centrifuge", "lab", mount="top")
def centrifuge(P):
    """Benchtop centrifuge."""
    P.bev("white", -.24, .24, .02, .24, -.28, .28, .02, "tv")
    P.box("black", -.20, .20, 0, .02, -.24, .24, skip="t")
    P.lathe(["pale", "pale", "charcoal"], [(.20, .24), (.19, .28), (.10, .30), (0, .302)], 0, 0, -.05, n=16)
    P.box("charcoal", -.20, .20, .06, .16, .28, .282, only="f")
    P.box("screen", -.16, -.02, .08, .14, .282, .283, only="f")
    P.cyl("pale", .08, .11, .282, .025, .02, 10, axis="z")


@part("oven_drying", "lab", mount="wall", tint=("body",))
def oven_drying(P, body="pale", w=.75, h=1.85, d=.72):
    """Tall incubator with a glass door and trays of dishes."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(body, -w / 2, w / 2, .06, h, 0, d - .05, skip="kf")
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .06, .04, d - .08, skip="t")
    P.box(shade(body, .8), -w / 2 + .05, w / 2 - .05, .12, h - .3, .08, .09, only="f")
    for x, f in ((-w / 2 + .05, "r"), (w / 2 - .05, "l")):
        P.box(shade(body, .9), x, x, .12, h - .3, .09, d - .05, only=f)
    P.box(shade(body, .9), -w / 2 + .05, w / 2 - .05, .12, .12, .09, d - .05, only="t")
    for x0, x1, y0, y1 in ((-w / 2, -w / 2 + .06, .06, h - .24), (w / 2 - .06, w / 2, .06, h - .24), (-w / 2 + .06, w / 2 - .06, .06, .13), (-w / 2 + .06, w / 2 - .06, h - .31, h - .24)):
        P.box(body, x0, x1, y0, y1, d - .055, d)
    P.box(body, -w / 2, w / 2, h - .24, h, d - .055, d, skip="k")
    P.box("glass", -w / 2 + .06, w / 2 - .06, .13, h - .31, d - .03, d - .025, only="f")
    P.box("screen", -.18, .02, h - .16, h - .07, d, d + .001, only="f")
    P.box(lit((250, 120, 60)), -.15, -.03, h - .135, h - .095, d + .001, d + .0016, only="f")
    P.pull("steel", w / 2 - .03, .95, d, .3, True)
    for i in range(4):
        y = .34 + .30 * i
        P.box("steel", -w / 2 + .05, w / 2 - .05, y, y + .008, .10, d - .10, skip="lrk")
        for j in range(4 if P.near else 0):
            P.cyl(LIQUIDS[(i + j) % 6], -.22 + .147 * j, y + .009, d - .22, .05, .018 + .016 * ((i + j) % 3), 9)


@part("shower_safety", "lab", mount="wall")
def shower_safety(P):
    """Emergency shower with its pull handle and an eye-wash bowl."""
    P.solid(-.2, .2, 0, 2, 0, .25)
    P.tube("sign_yellow", [(0, 0, .12), (0, 2.25, .12), (0, 2.30, .18), (0, 2.30, .55), (0, 2.24, .60), (0, 2.18, .60)], .022, 7)
    P.lathe("sign_yellow", [(0, 2.09), (.13, 2.08), (.13, 2.10), (.03, 2.20)], 0, 0, .60, n=12)
    P.tube("steel", [(.02, 2.28, .30), (.22, 2.28, .32), (.22, 1.62, .32)], .005, 4)
    P.tube("sign_yellow", [(.14, 1.50, .32), (.30, 1.50, .32), (.22, 1.62, .32)], .008, 5, closed=True)
    P.lathe("stainless", [(.04, .86), (.15, .94), (.16, .96), (.14, .955), (.03, .90), (0, .90)], 0, 0, .34, n=12)
    P.tube("sign_yellow", [(0, .84, .12), (0, .84, .34), (0, .88, .34)], .016, 6)
    for s in (-1, 1):
        P.lathe("sign_yellow", [(.008, .90), (.008, .98), (.018, .99), (.016, 1.01), (0, 1.01)], s * .05, 0, .34, n=7)
    P.box("sign_green", -.14, .14, 1.55, 1.83, .146, .15)
    P.box("white", -.03, .03, 1.60, 1.78, .15, .1508, only="f")
    P.box("white", -.09, .09, 1.66, 1.72, .15, .1509, only="f")


@part("table_optical", "lab")
def table_optical(P, w=2.4, d=1.2, h=.90):
    """Air-sprung optical table with rows of holes, posts, lenses and a small laser box."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("stainless", -w / 2, w / 2, h - .20, h, -d / 2, d / 2, only="t")
    P.box("black", -w / 2, w / 2, h - .20, h, -d / 2, d / 2, skip="t")
    for x in (-w / 2 + .35, w / 2 - .35):
        for z in (-d / 2 + .25, d / 2 - .25):
            P.lathe(["black", "black", "steel"], [(.13, 0), (.13, .55), (.09, .57), (.09, h - .2)], x, 0, z, n=12)
        P.box("black", x - .04, x + .04, .15, .23, -d / 2 + .25, d / 2 - .25)
    for i in range(23 if P.near else 0):
        for j in range(5):
            x, z = -w / 2 + .1 + .1 * i, -d / 2 + .1 + .25 * j
            P.box("black", x - .004, x + .004, h, h + .0008, z - .004, z + .004, only="t")
    P.bev("charcoal", -w / 2 + .15, -w / 2 + .60, h + .05, h + .17, -.09, .09, .008)
    P.box("black", -w / 2 + .2, -w / 2 + .55, h, h + .05, -.05, .05, skip="tb")
    P.box("sign_yellow", -w / 2 + .30, -w / 2 + .36, h + .08, h + .13, .09, .0908, only="f")
    P.tube((210, 40, 40), [(-w / 2 + .60, h + .11, 0), (.6, h + .11, 0)], .0015, 3, caps=False) if P.near else None
    for i, (x, z, a) in enumerate(((-.35, 0, 0), (-.05, 0, 0), (.25, 0, 0), (.6, 0, 45), (.6, .4, 45), (.15, .4, 0), (-.3, .4, 90))):
        P.box("charcoal", x - .03, x + .03, h, h + .012, z - .03, z + .03, skip="b")
        P.tube("steel", [(x, h + .01, z), (x, h + .08, z)], .007, 6, caps=False)
        with P.at(x, h + .11, z, ry=90 + a):
            if i % 3 == 0 or not P.near:                    # a mirror
                P.lathe(["black", "mirror"], [(.030, -.008), (.030, .008), (0, .009)], 0, 0, 0, "z", 12, caps="0")
            else:                                          # a lens in its ring
                P.lathe("black", [(.022, -.008), (.030, -.008), (.030, .008), (.022, .008), (.022, -.008)], 0, 0, 0, "z", 12)
                P.lathe("glass", [(.022, 0), (0, .004)], 0, 0, 0, "z", 12)


@part("printer_3d", "lab", mount="top")
def printer_3d(P):
    """3D printer with a half-made vase on its bed."""
    P.box("charcoal", -.22, .22, 0, .06, -.22, .22)
    for x in (-.21, .21):
        for z in (-.21, .21):
            P.box("aluminium", x - .012, x + .012, .06, .46, z - .012, z + .012, skip="b")
    for z in (-.21, .21):
        P.box("aluminium", -.198, .198, .436, .46, z - .012, z + .012, skip="lr")
    for x in (-.21, .21):
        P.box("aluminium", x - .012, x + .012, .436, .46, -.198, .198, skip="fk")
    P.box("black", -.15, .15, .11, .118, -.15, .15)
    P.lathe("orange/plain", [(.03, .118), (.05, .17), (.035, .22), (.03, .218), (0, .20)], 0, 0, 0, n=10)
    for q in (.245, .265):
        P.tube("chrome", [(-.21, q, .0), (.21, q, .0)], .005, 5, caps=False)
    P.box("black", -.055, -.005, .235, .31, -.03, .03)
    P.lathe("brass", [(.010, .235), (.003, .222)], -.03, 0, 0, n=6)
    P.box("screen", -.08, .08, .015, .05, .22, .2205, only="f")
    P.cyl("orange/plain", -.03, .40, -.29, .10, .05, 14, axis="z", caps="01")
    P.box("aluminium", -.05, -.01, .37, .44, -.24, -.222, skip="k")


@part("drill_press", "lab")
def drill_press(P):
    """Pedestal drill."""
    P.solid(-.25, .25, 0, 1.75, -.35, .35)
    P.bev("forest/plain", -.22, .22, 0, .06, -.30, .32, .01, "tv")
    P.tube("steel", [(0, .05, -.18), (0, 1.55, -.18)], .038, 10)
    P.bev("steel", -.17, .17, .92, .96, -.08, .26, .01, "tv")
    P.box("forest/plain", -.05, .05, .86, .97, -.24, -.06)
    P.bev("forest/plain", -.12, .12, 1.35, 1.68, -.32, .18, .03)
    P.cyl("charcoal", 0, 1.50, -.34, .09, .02, 10, axis="z", caps="0") if P.near else None
    P.box("sign_yellow", -.08, .08, 1.45, 1.55, .18, .181, only="f")
    P.lathe(["steel", "steel", "black", "steel", "steel"], [(.005, 1.05), (.006, 1.17), (.020, 1.18), (.032, 1.23), (.028, 1.25), (.028, 1.36)], 0, 0, .10, n=9, caps="0")
    for a in range(3):
        with P.at(.13, 1.48, .06, rx=120 * a + 20):
            P.tube("steel", [(0, 0, 0), (.02, .17, 0)], .006, 5)
            P.ball("black", .021, .175, 0, .016, 6)


@part("bench_joiner", "lab", tint=("wood",))
def bench_joiner(P, wood="beech", w=1.8, d=.75, h=.88):
    """Joiner's bench with a vice, a plane, a saw and some boards on the shelf."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, h - .08, h, -d / 2, d / 2, .006, "tb")
    P.feet(wood, -w / 2 + .12, w / 2 - .12, -d / 2 + .08, d / 2 - .08, h - .08, .045)
    P.box(wood, -w / 2 + .1, w / 2 - .1, .20, .23, -d / 2 + .06, d / 2 - .06)
    for z in (-d / 2 + .08, d / 2 - .08):
        P.box(wood, -w / 2 + .16, w / 2 - .16, h - .18, h - .08, z - .02, z + .02, skip="lr")
    P.box(shade(wood, .9), -w / 2 + .12, -w / 2 + .45, h - .20, h + .001, d / 2 + .04, d / 2 + .09)
    P.tube("steel", [(-w / 2 + .285, h - .11, d / 2), (-w / 2 + .285, h - .11, d / 2 + .16)], .016, 6)
    P.tube("steel", [(-w / 2 + .17, h - .11, d / 2 + .15), (-w / 2 + .40, h - .11, d / 2 + .15)], .008, 5)
    with P.at(-.1, h, .05, ry=15):                          # plane
        P.box("iron", -.13, .13, 0, .03, -.032, .032, skip="b")
        P.ext(wood, [(-.10, .03), (-.05, .03), (-.06, .10), (-.09, .11)], -.012, .012, "z")
        P.ball(wood, .08, .05, 0, .022, 7)
    with P.at(.5, h + .002, -.08, ry=-24):                  # saw
        P.poly("steel", [(-.28, 0, .02), (.20, 0, .06), (.20, 0, -.05), (-.28, 0, -.02)])
        P.box(wood, .20, .32, 0, .024, -.05, .06, skip="b")
    for i in range(3):
        P.box(("pine", "oak", "walnut")[i], -.6, .5 - .1 * i, .23 + .028 * i, .256 + .028 * i, -.2 + .02 * i, .05)


@part("tool_board", "lab", mount="wall")
def tool_board(P, w=1.5, h=.9):
    """Pegboard of hand tools, its foot at y = 0 of the part: hang it 1.1 m up."""
    P.box("ply", -w / 2, w / 2, 0, h, .01, .025, skip="k")
    for i in range(5):                                      # hammers and spanners
        x = -w / 2 + .12 + .13 * i
        if i % 2 == 0:
            P.box("beech", x - .012, x + .012, h - .42, h - .12, .03, .05)
            P.box("iron", x - .055, x + .045, h - .14, h - .10, .026, .056)
        else:
            P.box("steel", x - .010, x + .010, h - .38, h - .14, .028, .036)
            for y in (h - .39, h - .13):
                P.cyl("steel", x, y, .028, .022, .009, 6, axis="z")
    for i in range(6):                                      # screwdrivers
        x = .10 + .075 * i
        P.cyl(("sign_red", "sign_yellow", "sign_blue")[i % 3], x, h - .24, .045, .013, .10, 6, caps="01")
        P.box("steel", x - .003, x + .003, h - .24 - .08 - .015 * i, h - .24, .042, .048, skip="t")
    P.ext("steel", [(-.55, .12), (-.10, .20), (-.10, .26), (-.55, .28)], .028, .031, "z")
    P.box("beech", -.10, .02, .16, .30, .026, .046)
    P.ext("steel", [(.12, .10), (.60, .10), (.60, .13), (.15, .13), (.15, .40), (.12, .40)], .028, .032, "z", caps="1")


@part("saw_band", "lab")
def saw_band(P):
    """Workshop band saw."""
    P.solid(-.35, .35, 0, 1.8, -.3, .3)
    P.bev("charcoal", -.30, .20, 0, .62, -.22, .18, .015, "tv")
    P.bev("pale", -.32, .28, .62, .90, -.20, .16, .02, "v")
    P.box("pale", -.32, -.18, .90, 1.30, -.14, .10, skip="tb")
    P.bev("pale", -.32, .28, 1.28, 1.78, -.20, .16, .05)
    P.bev("steel", -.17, .40, .92, .95, -.28, .28, .008, "tv")
    P.box("steel", .118, .122, .95, 1.28, -.02, .0, skip="tb")
    P.box("steel", .09, .15, 1.12, 1.28, -.05, .02, skip="t")
    P.box("sign_red", -.24, -.16, .40, .48, .18, .19, skip="k")


@part("table_exam", "lab", tint=("fabric",))
def table_exam(P, fabric="slate_blue/plain"):
    """Examination couch with a raised head, a paper sheet and drawers; long side along x."""
    P.solid(-.95, .95, 0, .85, -.34, .34)
    P.box("white", -.85, .70, .06, .68, -.28, .28)
    P.box("charcoal", -.80, .65, 0, .06, -.24, .24, skip="t")
    for i in range(3):
        a = -.84 + .515 * i
        P.box(shade("white", .97), a, a + .50, .10, .62, .28, .295, skip="k")
        P.pull("steel", a + .25, .54, .295, .12)
    P.cushion(fabric, -.35, .95, .70, .80, -.34, .34, .03, .008)
    P.box("charcoal", -.86, .90, .68, .71, -.30, .30)
    with P.at(-.34, .72, 0, rz=-28):
        P.cushion(fabric, -.62, 0, .0, .10, -.34, .34, .03, .008)
        P.poly("paper", [(-.60, .1095, .25), (.0, .1095, .25), (.0, .1095, -.25), (-.60, .1095, -.25)])
    P.poly("paper", [(-.33, .8095, .25), (.95, .8095, .25), (.95, .8095, -.25), (-.33, .8095, -.25)])
    P.box("paper", .950, .955, .55, .81, -.25, .25, skip="tb")


@part("bed_ward", "lab", tint=("blanket",))
def bed_ward(P, blanket="slate_blue"):
    """Bed of a health centre with side rails and a raised head; the head is at -z."""
    P.solid(-.48, .48, 0, .9, -1.05, 1.05)
    for x in (-.34, .34):
        for z in (-.80, .80):
            P.cyl("charcoal", x - .015, .07, z, .07, .03, 10, axis="x", caps="01")
            P.box("pale", x - .02, x + .02, .10, .42, z - .03, z + .03, skip="tb")
    P.box("pale", -.42, .42, .40, .48, -.98, .98)
    P.cushion("white", -.44, .44, .48, .62, -.18, 1.0, .03, .006)
    P.cushion(blanket, -.455, .455, .50, .645, .05, .98, .03, .006)
    with P.at(0, .48, -.16, rx=38):
        P.cushion("white", -.44, .44, 0, .13, -.80, 0, .03, .006)
        P.cushion("white", -.30, .30, .12, .24, -.76, -.38, .05, .02)
    for z in (-1.02, 1.02):
        P.bev("maple", -.46, .46, .44, 1.02 if z < 0 else .86, z - .02, z + .02, .02)
    for s in (-1, 1):
        for y in (.66, .76, .86):
            P.tube("steel", [(s * .49, y, -.45), (s * .49, y, .30)], .010, 5)
        for z in (-.45, .30):
            P.tube("steel", [(s * .49, .44, z), (s * .49, .86, z)], .012, 5)


@part("trolley_steel", "lab")
def trolley_steel(P):
    """Steel trolley with three shelves and trays of instruments."""
    P.solid(-.38, .38, 0, .95, -.24, .24)
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.tube("chrome", [(sx * .36, .08, sz * .22), (sx * .36, .95, sz * .22)], .011, 5)
            P.cyl("black", sx * .36 - .012, .04, sz * .22, .04, .024, 8, axis="x", caps="01")
        P.tube("chrome", [(sx * .36, .95, -.22), (sx * .36, .95, .22)], .011, 5)
    for y in (.18, .50, .82):
        P.box("stainless", -.36, .36, y, y + .015, -.22, .22)
        for z in (-.22, .216):
            P.box("stainless", -.36, .36, y + .015, y + .04, z, z + .004)
    P.box("white", -.28, .02, .835, .875, -.13, .13, skip="b")
    P.lathe(["glass", "white"], [(.045, .835), (.045, .94), (.048, .95)], .12, 0, -.08, n=9, caps="1")
    P.lathe(["glass", "chrome"], [(.04, .835), (.04, .92), (.042, .93)], .24, 0, -.08, n=9, caps="1")
    P.box("sign_blue", -.25, .05, .515, .60, -.12, .12, skip="b")


@part("rack_server", "lab", tint=("body",))
def rack_server(P, body="black", w=.6, d=1.0, h=2.0):
    """Cabinet of computers with small lights, a perforated door; front +z."""
    P.solid(-w / 2, w / 2, 0, 2, -d / 2, d / 2)
    P.box(body, -w / 2, w / 2, .04, h, -d / 2, d / 2 - .03, skip="f")
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .04, -d / 2 + .04, d / 2 - .06, skip="t")
    for x0, x1, y0, y1 in ((-w / 2, -w / 2 + .05, .04, h), (w / 2 - .05, w / 2, .04, h), (-w / 2 + .05, w / 2 - .05, .04, .10), (-w / 2 + .05, w / 2 - .05, h - .07, h)):
        P.box(body, x0, x1, y0, y1, d / 2 - .062, d / 2, skip="k")
    R = rng("rack")
    n = 20 if P.near else 7
    for i in range(n):
        y0, y1 = .10 + (h - .17) * i / n, .10 + (h - .17) * (i + 1) / n
        c = R.choice(("charcoal", "smoke", "black", "charcoal"))
        P.box(c, -w / 2 + .05, w / 2 - .05, y0 + .003, y1 - .003, d / 2 - .06, d / 2 - .035, skip="klr")
        P.box("black", -w / 2 + .05, w / 2 - .05, y0 - .003, y0 + .003, d / 2 - .06, d / 2 - .059, only="f")
        for j in range(4 if P.near else 1):
            x = -w / 2 + .09 + .025 * j
            P.box(lit(R.choice(((90, 230, 120), (90, 230, 120), (90, 160, 255), (255, 170, 60)))), x - .004, x + .004, (y0 + y1) / 2 - .004, (y0 + y1) / 2 + .004, d / 2 - .035, d / 2 - .0342, only="f")
        if P.near and i % 3:
            P.box("black", .02, w / 2 - .09, y0 + .025, y1 - .025, d / 2 - .035, d / 2 - .0344, only="f")
    P.box("glass", -w / 2 + .05, w / 2 - .05, .10, h - .07, d / 2 - .01, d / 2 - .006, only="f")
    P.pull("steel", w / 2 - .025, 1.0, d / 2, .2, True)


@part("skeleton_model", "lab")
def skeleton_model(P):
    """Teaching skeleton on a stand."""
    P.solid(-.25, .25, 0, 1.75, -.2, .2)
    c = "cream"
    for a in range(4):
        with P.at(ry=45 + 90 * a):
            P.box("black", -.02, .02, .03, .06, 0, .28)
    P.tube("steel", [(0, .05, -.06), (0, 1.62, -.06), (0, 1.70, -.02)], .010, 5)
    P.lathe(c, [(0, 1.555), (.045, 1.57), (.068, 1.63), (.072, 1.69), (.05, 1.74), (0, 1.755)], 0, 0, .0, n=10)
    P.box(c, -.038, .038, 1.52, 1.585, .01, .075)
    for s in (-1, 1):
        P.box("black", s * .026 - .014, s * .026 + .014, 1.635, 1.665, .062, .072, only="f") if not P.near else P.lathe("black", [(.017, .0), (0, .001)], s * .026, 1.645, .0685, "z", 7)
    P.box("black", -.024, .024, 1.549, 1.553, .075, .0755, only="f")
    P.tube(c, [(0, 1.56, -.01), (0, 1.40, -.03), (0, 1.15, -.01), (0, .98, -.03)], .016, 5)
    for i in range(7 if P.near else 4):
        t = i / 6 if P.near else i / 3
        y, r = 1.40 - .25 * t, .075 + .06 * math.sin(math.pi * min(1, .25 + t * .6))
        P.tube(c, [(r * math.sin(a), y - .03 * math.cos(a) * .6 - .02, .015 + r * .72 * math.cos(a)) for a in [math.pi * (-1 + 2 * k / 9) for k in range(10)]], .006 if P.near else .012, 3, caps=False)
    P.box(c, -.012, .012, 1.20, 1.38, .09, .10)
    P.lathe(c, [(.05, .90), (.10, .96), (.13, 1.03), (.10, 1.02), (.06, .95)], 0, 0, 0, n=8)
    for s in (-1, 1):
        P.tube(c, [(s * .02, 1.41, .05), (s * .17, 1.42, .0)], .008, 4)
        P.tube(c, [(s * .17, 1.41, 0), (s * .20, 1.12, 0)], [.018, .013], 5)
        P.tube(c, [(s * .20, 1.11, 0), (s * .22, .86, .04)], [.013, .010], 5)
        P.box(c, s * .225 - .025, s * .225 + .025, .70, .855, .035, .055)
        P.tube(c, [(s * .10, .94, 0), (s * .085, .52, .01)], [.022, .018], 5)
        P.tube(c, [(s * .085, .50, .01), (s * .08, .12, 0)], [.020, .012], 5)
        P.ball(c, s * .085, .51, .015, .028, 6)
        P.box(c, s * .08 - .03, s * .08 + .03, .08, .12, -.03, .15)


@part("chair_dental", "lab", tint=("fabric",))
def chair_dental(P, fabric="teal/plain"):
    """Dentist's chair tipped back, with a lamp, a tray and a basin; the head is at -z."""
    P.solid(-.45, .45, 0, 1.0, -.95, .95)
    P.bev("white", -.28, .28, 0, .08, -.40, .45, .04, "tv")
    P.bev("white", -.16, .16, .08, .42, -.20, .25, .05, "v")
    P.cushion(fabric, -.27, .27, .42, .54, -.35, .30, .04, .01)
    with P.at(0, .52, .28, rx=10):
        P.cushion(fabric, -.25, .25, -.10, .02, 0, .75, .04, .01)
    with P.at(0, .50, -.32, rx=32):
        P.cushion(fabric, -.27, .27, -.06, .06, -.80, 0, .04, .01)
        P.cushion(fabric, -.13, .13, .0, .10, -1.02, -.80, .035, .01)
    for s in (-1, 1):
        P.bev("charcoal", s * .33 - .035, s * .33 + .035, .66, .70, -.40, .05, .015)
        P.tube("steel", [(s * .33, .67, -.18), (s * .30, .48, -.18)], .014, 5)
    P.tube("white", [(-.42, 0, -.55), (-.42, 1.75, -.55), (-.42, 1.90, -.40), (-.05, 1.85, -.30)], .026, 7)
    P.lathe(["tube", "white", "white"], [(0, 1.735), (.13, 1.72), (.12, 1.79), (.03, 1.84)], -.03, 0, -.28, n=12)
    P.tube("white", [(-.42, .95, -.55), (-.60, .97, -.10), (-.45, .97, .15)], .018, 6)
    P.box("stainless", -.62, -.28, .98, 1.0, .02, .28)
    P.lathe("porcelain", [(.04, .78), (.13, .88), (.135, .89), (.11, .88), (0, .82)], -.46, 0, -.42, n=12)
    P.lamp(0, 1.65, -.28, .5, "tube")


parts = family(__name__)
