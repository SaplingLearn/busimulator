"""Gyms, courts, rinks and their seats."""
import math

from ._draw import MATERIALS, family, lit, part, shade

FRAME = "charcoal"


def bar(P, c, a, b, t=.03):
    """A square steel tube from a to b."""
    P.leg(c, a, b, t)


def _weight(P, x, y, z, r, t=.03, c="black", n=14):
    """A plate on a bar along x, its middle at x."""
    if not P.near:
        return P.cyl(c, x - t / 2, y, z, r, t, 16 if r > .16 else 12, axis="x", caps="01")
    P.lathe([c, shade(c, 1.35), "steel"], [(r, -t / 2), (r, t / 2), (r * .32, t / 2 + .001), (.026, t / 2 + .003)], x, y, z, "x", n - 2, caps="0")


def _barbell(P, x0, x1, y, z, plates=((.225, .04, "black"), (.18, .03, "sign_red"))):
    P.tube("chrome", [(x0, y, z), (x1, y, z)], .014, 6)
    for s, e in ((-1, x0), (1, x1)):
        P.tube("chrome", [(e, y, z), (e - s * .40, y, z)], .024, 8)
        x = e - s * .36
        for r, t, c in plates:
            with P.at(x + s * t / 2, y, z, ry=0 if s > 0 else 180):
                _weight(P, 0, 0, 0, r, t, c)
            x += s * (t + .004)


@part("treadmill", "sport", tint=("trim",))
def treadmill(P, trim="sign_red/plain"):
    """Treadmill; the runner faces -z."""
    P.solid(-.42, .42, 0, .25, -.95, .95)
    P.solid(-.42, .42, .25, 1.4, -.90, -.45)
    P.box(FRAME, -.42, .42, .06, .20, -.95, .92)
    P.box("black", -.27, .27, .19, .205, -.55, .925, only="tf")
    for s in (-1, 1):
        P.box("pale", *sorted((s * .27, s * .42)), .20, .215, -.60, .92, skip="b")
        P.box(trim, *sorted((s * .421, s * .4215)), .10, .13, -.6, .85, only="l" if s < 0 else "r")
        P.leg(FRAME, (s * .38, .10, -.62), (s * .36, 1.12, -.80), .035, .03)
        P.tube("black", [(s * .36, 1.02, -.80), (s * .36, 1.00, -.62), (s * .36, .97, -.32)], .020, 6)
        for z in (-.85, .85):
            P.cyl("black", s * .38, 0, z, .03, .06, 6)
    P.bev(FRAME, -.40, .40, .10, .32, -.95, -.55, .04, "tv")
    with P.at(0, 1.08, -.80, rx=-28):
        P.bev("black", -.40, .40, 0, .34, -.06, .0, .02)
        P.box("screen", -.20, .20, .08, .30, 0, .0012, only="f")
        for s in (-1, 1):
            for i in range(3):
                P.box(trim if i == 0 else "pale", s * .29 - .04, s * .29 + .04, .10 + .07 * i, .14 + .07 * i, 0, .0015, only="f")


@part("elliptical", "sport", tint=("trim",))
def elliptical(P, trim="sign_blue"):
    """Elliptical trainer; the user faces -z."""
    P.solid(-.33, .33, 0, 1.5, -.95, .90)
    P.box(FRAME, -.05, .05, .02, .09, -.85, .85)
    for z in (-.85, .85):
        P.box(FRAME, -.30, .30, 0, .06, z - .04, z + .04)
    P.lathe([FRAME, trim, "charcoal", "charcoal"], [(.28, -.055), (.28, .055), (.20, .06), (.05, .065), (0, .065)], 0, .36, -.52, "x", 16, caps="0")
    P.lathe(trim, [(.05, 0), (.20, .005)], -.06, .36, -.52, "x", 16) if P.near else None
    P.leg(FRAME, (0, .55, -.58), (0, 1.42, -.72), .035)
    with P.at(0, 1.38, -.72, rx=-24):
        P.bev("black", -.20, .20, 0, .26, -.05, 0, .02)
        P.box("screen", -.15, .15, .06, .22, 0, .0012, only="f")
    for s in (-1, 1):
        q = .10 * s
        P.leg("steel", (s * .13, .36 + q, -.52), (s * .20, .16 - q * .3, .50), .018)
        P.bev("black", *sorted((s * .11, s * .27)), .22 + q * .5, .26 + q * .5, -.10 + q, .28 + q, .03, "v")
        P.leg("steel", (s * .19, .24 + q * .5, .04 + q), (s * .19, .30 + q, -.45), .016)
        P.tube("steel", [(s * .24, .25 + q, -.46), (s * .24, 1.05, -.62 - q * .6), (s * .24, 1.45, -.50 - q)], .016, 6)
        P.tube("black", [(s * .24, 1.28, -.55 - q * .9), (s * .24, 1.55, -.47 - q)], .021, 6)
    P.tube("steel", [(-.24, 1.05, -.62), (.24, 1.05, -.62)], .012, 5)


@part("bike_spin", "sport", tint=("trim",))
def bike_spin(P, trim="sign_yellow"):
    """Indoor cycling bike; the rider faces -z."""
    P.solid(-.25, .25, 0, 1.1, -.62, .55)
    for z in (-.55, .48):
        P.box(FRAME, -.24, .24, .02, .08, z - .03, z + .03)
        for s in (-1, 1):
            P.box("black", s * .22 - .025, s * .22 + .025, 0, .03, z - .035, z + .035)
    bar(P, FRAME, (0, .06, -.55), (0, .62, -.30))
    bar(P, FRAME, (0, .06, .48), (0, .58, .20))
    bar(P, FRAME, (0, .60, -.32), (0, .34, .08))
    bar(P, FRAME, (0, .34, .08), (0, .60, .22))
    P.lathe(["steel", trim, "steel", "charcoal", "charcoal"], [(.235, -.018), (.24, 0), (.235, .018), (.19, .010), (.05, .012), (0, .02)], 0, .32, -.34, "x", 18, caps="0")
    P.leg("chrome", (0, .56, .20), (0, .92, .28), .018)
    P.ext("black", [(-.13, .92), (.14, .92), (.15, .97), (.02, .955), (-.13, .955)], -.03, .03, "x")
    P.bev("black", -.09, .09, .93, .985, .30, .42, .02)
    P.leg("chrome", (0, .60, -.30), (0, .98, -.42), .018)
    P.tube("black", [(-.20, 1.05, -.62), (-.20, 1.00, -.44), (.20, 1.00, -.44), (.20, 1.05, -.62)], .015, 6)
    P.box("screen", -.05, .05, 1.03, 1.09, -.47, -.45)
    for s in (-1, 1):
        P.leg("steel", (s * .07, .34, .08), (s * .08, .34 + s * .16, .10), .012)
        P.box("black", *sorted((s * .09, s * .18)), .325 + s * .16, .35 + s * .16, .04, .16)
    P.cyl("charcoal", -.07, .34, .08, .07, .14, 12, axis="x", caps="01")


@part("bike_recumbent", "sport", tint=("fabric",))
def bike_recumbent(P, fabric="black"):
    """Recumbent exercise bike; the rider faces -z."""
    P.solid(-.3, .3, 0, 1.1, -.8, .75)
    P.box(FRAME, -.05, .05, .08, .16, -.70, .65)
    for z in (-.70, .65):
        P.box(FRAME, -.28, .28, 0, .07, z - .04, z + .04)
    P.bev(FRAME, -.13, .13, .10, .62, -.78, -.28, .05, "tv")
    P.leg(FRAME, (0, .55, -.60), (0, 1.12, -.66), .035)
    with P.at(0, 1.05, -.64, rx=-22):
        P.bev("black", -.20, .20, 0, .26, -.05, 0, .02)
        P.box("screen", -.15, .15, .06, .22, 0, .0012, only="f")
    P.box(FRAME, -.05, .05, .16, .42, .28, .38)
    P.cushion(fabric, -.21, .21, .42, .50, .10, .50, .03, .01)
    with P.at(0, .50, .48, rx=14):
        P.cushion(fabric, -.21, .21, .02, .56, 0, .09, .03, 0)
    for s in (-1, 1):
        P.tube("black", [(s * .24, .44, .46), (s * .27, .46, .30), (s * .27, .62, .22)], .015, 6)
        P.leg("steel", (s * .14, .36, -.40), (s * .15, .36 + s * .14, -.42), .012)
        P.box("black", *sorted((s * .16, s * .25)), .345 + s * .14, .37 + s * .14, -.50, -.36)


@part("rower", "sport")
def rower(P):
    """Rowing machine with an air flywheel."""
    P.solid(-.3, .3, 0, .5, -1.2, 1.2)
    P.box("steel", -.05, .05, .22, .31, -.55, 1.15)
    P.box("black", -.06, .06, .19, .22, -.55, 1.15)
    P.leg("black", (0, .20, 1.05), (0, .03, 1.12), .025)
    P.box("black", -.22, .22, 0, .04, 1.09, 1.15)
    for s in (-1, 1):
        P.leg("black", (s * .04, .28, -.80), (s * .28, .02, -1.02), .02)
        P.poly("charcoal", [(s * .135 - .06, .18, -.14), (s * .135 + .06, .18, -.14), (s * .135 + .06, .42, -.32), (s * .135 - .06, .42, -.32)], two=True)
    P.lathe(["charcoal", "black", "charcoal", "steel"], [(.27, -.06), (.27, .06), (.20, .075), (.06, .08), (0, .08)], 0, .32, -.88, "x", 18, caps="0")
    P.leg("black", (0, .45, -.70), (0, .95, -.86), .02)
    P.box("black", -.10, .10, .88, 1.05, -.86, -.83)
    P.box("screen", -.08, .08, .91, 1.02, -.83, -.829, only="f")
    P.bev("black", -.17, .17, .335, .375, .35, .60, .02, "tv")
    P.tube("black", [(-.25, .46, -.46), (0, .47, -.49), (.25, .46, -.46)], .014, 6)


@part("bench_flat", "sport", tint=("fabric",))
def bench_flat(P, fabric="black"):
    """Flat weight bench."""
    P.solid(-.3, .3, 0, .46, -.62, .62)
    P.cushion(fabric, -.14, .14, .37, .45, -.60, .60, .025, .006)
    bar(P, FRAME, (0, .34, -.52), (0, .34, .52))
    for z in (-.48, .48):
        bar(P, FRAME, (0, .04, z), (0, .37, z))
        P.box(FRAME, -.28, .28, 0, .06, z - .03, z + .03)


@part("bench_incline", "sport", tint=("fabric",))
def bench_incline(P, fabric="black"):
    """Adjustable bench with its back up."""
    P.solid(-.3, .3, 0, 1.0, -.62, .65)
    P.cushion(fabric, -.14, .14, .40, .48, .18, .52, .025, .006)
    with P.at(0, .44, .16, rx=-42):
        P.cushion(fabric, -.14, .14, .02, .80, -.035, .04, .025, 0)
    bar(P, FRAME, (0, .06, -.55), (0, .38, .30))
    bar(P, FRAME, (0, .06, .55), (0, .40, .36))
    bar(P, "steel", (0, .16, -.28), (0, .74, -.16), .02)
    for z, w in ((-.55, .28), (.55, .22)):
        P.box(FRAME, -w, w, 0, .06, z - .03, z + .03)


@part("bench_press", "sport", tint=("fabric",))
def bench_press(P, fabric="black"):
    """Bench press with a loaded bar in its rack; the head end is at -z."""
    P.solid(-.65, .65, 0, 1.2, -.75, -.55)
    P.solid(-.25, .25, 0, .46, -.6, .62)
    P.cushion(fabric, -.15, .15, .37, .45, -.62, .60, .025, .006)
    bar(P, FRAME, (0, .33, -.62), (0, .33, .52), .035)
    bar(P, FRAME, (0, .04, .50), (0, .37, .50))
    P.box(FRAME, -.28, .28, 0, .06, .47, .53)
    for s in (-1, 1):
        bar(P, FRAME, (s * .56, 0, -.70), (s * .56, 1.18, -.70), .035)
        P.box(FRAME, s * .56 - .035, s * .56 + .035, 0, .06, -.95, -.30)
        P.box("steel", s * .56 - .037, s * .56 + .037, .98, 1.0, -.66, -.59)
        P.box("steel", s * .56 - .037, s * .56 + .037, 1.0, 1.06, -.60, -.585)
    bar(P, FRAME, (-.56, .33, -.70), (.56, .33, -.70), .035)
    _barbell(P, -1.1, 1.1, 1.02, -.635)


@part("rack_squat", "sport", tint=("frame",))
def rack_squat(P, frame="charcoal", w=1.22, d=1.3, h=2.3):
    """Power rack with a loaded bar, a chin-up bar and plates stored at the back (-z)."""
    P.solid(-w / 2 - .06, w / 2 + .06, 0, 2, -d / 2, -d / 2 + .1)
    P.solid(-w / 2 - .06, -w / 2 + .06, 0, 2, d / 2 - .1, d / 2)
    P.solid(w / 2 - .06, w / 2 + .06, 0, 2, d / 2 - .1, d / 2)
    for s in (-1, 1):
        x = s * w / 2
        for z in (-d / 2 + .035, d / 2 - .035):
            bar(P, frame, (x, 0, z), (x, h, z), .038)
            for i in range(12 if P.near else 0):
                P.box("black", x - .01, x + .01, .55 + .12 * i, .57 + .12 * i, z + .038, z + .0385, only="f")
        for y in (.04, h - .04):
            bar(P, frame, (x, y, -d / 2 + .07), (x, y, d / 2 - .07), .038)
        P.tube("steel", [(x, .80, -d / 2 + .07), (x, .80, d / 2 - .07)], .022, 6)
        P.box("steel", x - .045, x + .045, 1.36, 1.39, d / 2, d / 2 + .10)
        P.box("steel", x - .045, x + .045, 1.39, 1.46, d / 2 + .085, d / 2 + .10)
        for i, (y, r, c) in enumerate(((.42, .225, "black"), (.95, .18, "sign_blue"), (1.42, .15, "sign_yellow"))):
            with P.at(x + s * .04, y, -d / 2 + .035, ry=0 if s > 0 else 180):
                P.tube("chrome", [(0, 0, 0), (.20, 0, 0)], .022, 6)
                _weight(P, .05, 0, 0, r, .05, c, 12)
    bar(P, frame, (-w / 2, h - .04, -d / 2 + .035), (w / 2, h - .04, -d / 2 + .035), .036)
    bar(P, frame, (-w / 2, .04, -d / 2 + .035), (w / 2, .04, -d / 2 + .035), .036)
    P.tube("steel", [(-w / 2, h - .04, d / 2 - .035), (w / 2, h - .04, d / 2 - .035)], .018, 6)
    _barbell(P, -1.1, 1.1, 1.415, d / 2 + .055)


@part("rack_dumbbells", "sport", mount="wall")
def rack_dumbbells(P, w=2.4, n=8):
    """Three tiers of dumbbells."""
    P.solid(-w / 2, w / 2, 0, 1.15, 0, .65)
    for x in (-w / 2 + .05, w / 2 - .05):
        P.leg(FRAME, (x, .02, .58), (x, 1.10, .10), .035)
        P.box(FRAME, x - .035, x + .035, 0, .05, .02, .64)
        P.leg(FRAME, (x, 0, .08), (x, 1.05, .08), .03)
    for i, y in enumerate((.28, .66, 1.02)):
        z = .46 - .16 * i
        with P.at(0, y, z, rx=16):
            for q in (-.07, .07):
                P.box(FRAME, -w / 2 + .02, w / 2 - .02, -.012, 0, q - .03, q + .03)
            for j in range(n if P.near else n // 2):
                m = n if P.near else n // 2
                x = -w / 2 + .10 + (w - .2) * (j + .5) / m
                r = (.078, .062, .05)[i] * (1 - .02 * j) * (1.25 if not P.near else 1)
                for s in (-1, 1):
                    P.lathe(["black", "black", "steel"], [(r, .045), (r, .13), (r * .55, .131), (0, .131)], x, r + .004, 0, "z", 6, caps="0") if s > 0 else P.lathe("black", [(r, -.13), (r, -.045)], x, r + .004, 0, "z", 6, caps="1")
                if P.near:
                    P.tube("chrome", [(x, r + .004, -.045), (x, r + .004, .045)], .015, 5, caps=False)


@part("plate_tree", "sport")
def plate_tree(P):
    """A-frame tree of weight plates."""
    P.solid(-.3, .3, 0, 1.05, -.3, .3)
    for s in (-1, 1):
        P.leg(FRAME, (s * .24, 0, 0), (s * .03, 1.05, 0), .03)
        P.box(FRAME, s * .24 - .03, s * .24 + .03, 0, .05, -.28, .28)
    P.box(FRAME, -.18, .18, .32, .38, -.03, .03)
    for i, (y, x, r, c) in enumerate(((.30, .18, .225, "black"), (.72, .10, .17, "sign_red"), (1.0, .04, .13, "sign_yellow"))):
        for s in (-1, 1):
            with P.at(s * x, y, 0, ry=0 if s > 0 else 180):
                P.tube("chrome", [(0, 0, 0), (.24, 0, 0)], .022, 6)
                for k in range(2 if i < 2 else 1):
                    _weight(P, .08 + .055 * k, 0, 0, r, .05, c, 14)


@part("cable_machine", "sport", mount="wall", tint=("frame",))
def cable_machine(P, frame="charcoal", w=1.0, h=2.2):
    """Cable column: weight stack, two pulleys, a bar on a wire; the user faces it."""
    P.solid(-w / 2, w / 2, 0, 2, 0, .62)
    P.box(frame, -w / 2, w / 2, 0, .08, .03, .60)
    for x in (-.20, .20):
        bar(P, frame, (x, .08, .10), (x, h, .10), .035)
        P.tube("chrome", [(x * .55, .09, .28), (x * .55, h - .15, .28)], .012, 6)
    P.box(frame, -w / 2 + .1, w / 2 - .1, h - .08, h, .05, .62)
    n = 14 if P.near else 1
    for i in range(n):
        q = .10 + .72 * i / n
        P.box("black", -.16, .16, q, q + .72 / n - .006, .20, .36, skip="b" if i else "")
        if P.near:
            P.box("paper", -.03, .03, q + .012, q + .032, .36, .3605, only="f")
    P.box(shade(frame, 1.3), -.20, -.17, .1, 1.0, .18, .37)
    P.box(shade(frame, 1.3), .17, .20, .1, 1.0, .18, .37)
    P.cyl("steel", -.02, h - .14, .28, .06, .04, 12, axis="x", caps="01")
    P.cyl("steel", -.02, h - .14, .56, .06, .04, 12, axis="x", caps="01")
    P.tube("black", [(0, .82, .28), (0, h - .14, .28)], .004, 4, caps=False)
    P.tube("black", [(0, h - .14, .62), (0, 1.75, .62)], .004, 4, caps=False)
    P.tube("chrome", [(-.52, 1.58, .62), (-.38, 1.72, .62), (.38, 1.72, .62), (.52, 1.58, .62)], .015, 6)
    for s in (-1, 1):
        P.tube("black", [(s * .53, 1.57, .62), (s * .42, 1.68, .62)], .019, 6)
    P.cushion("black", -.22, .22, .40, .47, .70, .98, .025, .005)
    bar(P, frame, (0, .04, .60), (0, .04, .95))
    bar(P, frame, (0, .04, .84), (0, .40, .84))


@part("leg_press", "sport", tint=("fabric",))
def leg_press(P, fabric="burgundy"):
    """Seated weight machine with a stack beside it; the user faces -z."""
    P.solid(-.55, .55, 0, 1.6, -.85, .75)
    P.box(FRAME, -.30, .30, 0, .07, -.85, .70)
    bar(P, FRAME, (0, .05, -.10), (0, .42, .35), .04)
    P.cushion(fabric, -.23, .23, .40, .50, .05, .48, .03, .01)
    with P.at(0, .48, .46, rx=18):
        P.cushion(fabric, -.23, .23, .02, .75, 0, .10, .03, 0)
    P.box("steel", -.28, .28, .35, .95, -.78, -.74)
    for x in (-.2, .2):
        bar(P, FRAME, (x, .06, -.80), (x, .92, -.80))
    P.box(FRAME, .36, .42, 0, 1.55, -.20, .35)
    P.box(FRAME, .74, .80, 0, 1.55, -.20, .35)
    P.box(FRAME, .36, .80, 1.50, 1.56, -.20, .35)
    n = 14 if P.near else 1
    for i in range(n):
        q = .06 + .8 * i / n
        P.box("black", .43, .73, q, q + .8 / n - .006, 0, .16, skip="b" if i else "")
    for x in (.50, .66):
        P.tube("chrome", [(x, .86, .08), (x, 1.5, .08)], .012, 5, caps=False)
    for s in (-1, 1):
        P.tube("black", [(s * .27, .40, .40), (s * .29, .48, .20), (s * .29, .60, .16)], .015, 6)


@part("machine_press", "sport", tint=("shroud",))
def machine_press(P, shroud="charcoal"):
    """Machine for one exercise: a shrouded stack of weights, a seat before it, two arms from over the head; the user faces -z."""
    P.solid(-.55, .55, 0, 1.6, -.80, .72)
    P.bev(shroud, -.21, .21, .02, 1.50, -.78, -.47, .05, "tv")
    for s in (-1, 1):
        P.leg("steel", (s * .24, 0, -.62), (s * .24, 1.54, -.62), .03)
    P.box("pale", -.15, .15, 1.10, 1.40, -.7815, -.78, only="k")
    P.box("pale", -.14, .14, 1.16, 1.42, -.46, -.4585, only="f")
    P.box("black", -.09, .09, .22, 1.04, -.46, -.4585, only="f")
    P.box("steel", -.05, .05, .02, .10, -.46, .68)
    P.box("steel", -.34, .34, 0, .07, .58, .68)
    P.leg("steel", (0, .08, .52), (0, 1.30, .66), .035)
    P.leg("steel", (0, .08, .22), (0, .42, .22), .035)
    P.cushion("black", -.20, .20, .42, .50, .04, .44, .03, .01)
    with P.at(0, .54, .50, rx=8):
        P.cushion("black", -.15, .15, 0, .76, 0, .09, .03, 0)
    for s in (-1, 1):
        P.tube("steel", [(s * .10, 1.26, .66), (s * .44, 1.36, .50), (s * .48, 1.20, .12), (s * .46, .96, -.02)], .026, 5)
        P.tube("black", [(s * .46, .98, -.01), (s * .24, .98, -.05)], .021, 5)


@part("cable_tower", "sport", tint=("frame",))
def cable_tower(P, frame="steel"):
    """A tower for four: four stacks of weights in a cage under a ring, a pulley and a bar on each side, two of them with a seat."""
    P.solid(-.62, .62, 0, 2, -.62, .62)
    P.lathe(frame, [(.50, 2.26), (.50, 2.36), (.42, 2.36), (.42, 2.26)], 0, 0, 0, n=12, caps="")
    P.cyl("charcoal", 0, 2.28, 0, .42, .02, 12, caps="01")
    for k in range(4):
        with P.at(ry=90 * k):
            for x in (-.24, .24):
                P.leg(frame, (x, 0, .40), (x, 2.28, .40), .026)
            P.box("black", -.17, .17, .08, .92, .24, .40, skip="b")
            P.box(frame, -.27, .27, 0, .08, .20, .46)
            P.tube("chrome", [(0, .92, .33), (0, 2.26, .33)], .012, 4, caps=False)
            P.leg(frame, (0, 2.24, .40), (0, 2.12, .80), .03)
            P.tube("black", [(0, 2.12, .80), (0, 1.80, .80)], .006, 4, caps=False)
            P.tube("chrome", [(-.44, 1.66, .80), (-.30, 1.80, .80), (.30, 1.80, .80), (.44, 1.66, .80)], .015, 5)
            if k % 2:
                P.cushion("black", -.20, .20, .44, .52, .74, 1.08, .03, .01)
                P.leg(frame, (0, .05, .46), (0, .05, 1.0), .03)
                P.leg(frame, (0, .05, .92), (0, .44, .92), .03)


@part("rack_kettlebells", "sport", mount="wall")
def rack_kettlebells(P, w=1.4):
    """Two shelves: kettlebells below, medicine balls above."""
    P.solid(-w / 2, w / 2, 0, .95, 0, .5)
    for x in (-w / 2, w / 2 - .04):
        P.box(FRAME, x, x + .04, 0, .85, .03, .50)
    for y in (.16, .66):
        P.box(FRAME, -w / 2 + .04, w / 2 - .04, y - .03, y, .05, .48, skip="lr")
    cs = ("sign_red", "sign_yellow", "sign_blue", "sign_green", "black", "orange/plain")
    for i in range(6):
        x, r = -w / 2 + .14 + (w - .28) * i / 5, .075 + .006 * i
        P.lathe(["black", cs[i], "black"], [(r * .7, 0), (r, r * .7), (r, r * 1.2), (r * .45, r * 1.9)], x, .16, .28, n=10, caps="1")
        P.tube("black", [(x - r * .55, .16 + r * 1.6, .28), (x - r * .7, .16 + r * 2.7, .28), (x + r * .7, .16 + r * 2.7, .28), (x + r * .55, .16 + r * 1.6, .28)], .014, 5)
    for i in range(5):
        P.ball(cs[(i + 2) % 6], -w / 2 + .17 + (w - .34) * i / 4, .66 + .125, .26, .125, 10)


@part("mat_exercise", "sport", tint=("mat",))
def mat_exercise(P, mat="slate_blue"):
    """Exercise mat on the floor."""
    P.bev(mat, -.30, .30, .001, .012, -.90, .90, .02, "v")


@part("mats_rolled", "sport", mount="wall")
def mats_rolled(P):
    """Bin of rolled exercise mats."""
    P.solid(-.35, .35, 0, .6, 0, .4)
    for x in (-.35, .33):
        P.box("oak", x, x + .02, 0, .42, .02, .40)
    for z in (.02, .38):
        P.box("oak", -.33, .33, .05, .42, z, z + .02)
    P.box("oak", -.33, .33, .03, .05, .04, .38)
    for i in range(10):
        x, z = -.26 + .13 * (i % 5), .13 + .15 * (i // 5)
        P.lathe([("slate_blue/plain", "plum/plain", "teal/plain", "sage")[i % 4]] * 2 + ["black"], [(.058, .06), (.058, .72 - .04 * (i % 3)), (.02, .721 - .04 * (i % 3)), (0, .715 - .04 * (i % 3))], x, 0, z, n=8)


@part("mats_stack", "sport", tint=("mat",))
def mats_stack(P, mat="blue/plain"):
    """Pile of folded tumbling mats."""
    P.solid(-.6, .6, 0, .7, -.6, .6)
    for i in range(3):
        for k in range(4):
            y = .20 * i + .05 * k
            P.bev(shade(mat, .9 + .1 * (k % 2)), -.6, .6, y, y + .049, -.6, .6, .012, "v", skip="b" if i or k else "") if P.near else None
        if not P.near:
            P.box(shade(mat, 1 - .08 * (i % 2)), -.6, .6, .20 * i, .20 * i + .199, -.6, .6)
        for x in (-.3, .3):
            P.box("white/plain", x - .03, x + .03, .20 * i + .085, .20 * i + .115, .6, .603, skip="k") if P.near else None


@part("bag_punch", "sport", mount="ceiling", tint=("leather",))
def bag_punch(P, leather="hide", drop=2.0):
    """Heavy bag on chains."""
    P.solid(-.2, .2, .4, 2, -.2, .2)
    P.tube("steel", [(0, 0, 0), (0, -.5, 0)], .008, 5)
    P.lathe([leather, leather, "sign_red/plain", leather, leather], [(.10, -drop - .02), (.17, -drop), (.175, -drop + .35), (.175, -drop + .42), (.175, -.86), (.17, -.84)], n=14, caps="01")
    for i in range(4):
        a = math.radians(45 + 90 * i)
        P.tube("steel", [(0, -.5, 0), (.15 * math.cos(a), -.84, .15 * math.sin(a))], .006, 4)


@part("barre", "sport", mount="wall", tint=("wood",))
def barre(P, wood="maple", w=2.4):
    """Two ballet barres on wall brackets."""
    for y in (.80, 1.05):
        P.tube(wood, [(-w / 2, y, .22), (w / 2, y, .22)], .022, 8)
    for x in (-w / 2 + .25, w / 2 - .25):
        P.box("steel", x - .02, x + .02, .72, 1.12, 0, .012, skip="k")
        for y in (.80, 1.05):
            P.tube("steel", [(x, y - .025, 0), (x, y - .025, .22)], .012, 5)


# ---- courts ------------------------------------------------------------------------------------------

def _hoop(P, y=3.05, w=1.83, h=1.07, glass=True):
    """Backboard with its front at z = 0, ring and net; y the height of the ring."""
    b = y - .15
    if glass:
        P.poly("glass", [(-w / 2 + .03, b + .03, 0), (w / 2 - .03, b + .03, 0), (w / 2 - .03, b + h - .03, 0), (-w / 2 + .03, b + h - .03, 0)], two=True)
    else:
        P.box("white", -w / 2 + .001, w / 2 - .001, b + .001, b + h - .001, -.029, 0)
    c = "aluminium" if glass else "sign_red"
    for x0, x1, y0, y1 in ((-w / 2, w / 2, b, b + .04), (-w / 2, w / 2, b + h - .04, b + h), (-w / 2, -w / 2 + .04, b + .04, b + h - .04), (w / 2 - .04, w / 2, b + .04, b + h - .04)):
        P.box(c, x0, x1, y0, y1, -.03, .004)
    for x0, x1, y0, y1 in ((-.305, .305, y, y + .05), (-.305, .305, y + .40, y + .45), (-.305, -.255, y + .05, y + .40), (.255, .305, y + .05, y + .40)):
        P.box("white" if glass else "sign_red", x0, x1, y0, y1, .001, .0045, only="fk" if glass else "f")
    P.bev("sign_blue", -w / 2 - .02, w / 2 + .02, b - .05, b + .03, -.04, .015, .015) if P.near else P.box("sign_blue", -w / 2 - .02, w / 2 + .02, b - .05, b + .03, -.04, .015)
    r, z = .2286, .38
    n = 16 if P.near else 8
    P.tube("orange/plain", [(r * math.cos(2 * math.pi * i / n), y, z + r * math.sin(2 * math.pi * i / n)) for i in range(n)], .011, 5, closed=True)
    P.box("orange/plain", -.06, .06, y - .10, y + .005, .004, z - r)
    ring = lambda k, m, q: (k * math.cos(2 * math.pi * m), q, z + k * math.sin(2 * math.pi * m))
    rows = [(r, y), (r * .82, y - .15), (r * .62, y - .30), (r * .66, y - .44)] if P.near else [(r, y), (r * .64, y - .42)]
    k = 12 if P.near else 6
    for i, ((r0, y0), (r1, y1)) in enumerate(zip(rows, rows[1:])):
        for j in range(k):
            for s in (-.5, .5):
                P.tube("white", [ring(r0, (j + i / 2) / k, y0), ring(r1, (j + i / 2 + s) / k, y1)], .004 if P.near else .012, 3, caps=False)


@part("hoop_wall", "sport", mount="wall", glass=True)
@part("hoop_wall_plain", "sport", mount="wall", glass=False)
def hoop_wall(P, reach=1.2, glass=True):
    """Basketball hoop on arms from the wall, the ring at 3.05 m."""
    with P.at(0, 0, reach):
        _hoop(P, glass=glass)
    for x in (-.45, .45):
        P.box("charcoal", x - .04, x + .04, 2.7, 4.0, 0, .05)
        for y in (3.05, 3.75):
            P.tube("charcoal", [(x, y, .04), (x, y, reach - .03)], .025, 6)
        P.tube("charcoal", [(x, 3.75, .06), (x, 3.05, reach - .05)], .016, 5)
    P.tube("charcoal", [(-.45, 3.75, .05), (.45, 3.05, .05)], .016, 5)


@part("hoop_ceiling", "sport", mount="ceiling")
def hoop_ceiling(P, height=7.5):
    """Basketball hoop hung from the roof of a hall height metres high: use fit() with the hall's height."""
    with P.at(0, -height):
        _hoop(P)
        for x in (-.45, .45):
            P.tube("charcoal", [(x, 3.0, -.06), (x, height - .035, -.06)], .035, 6)
            P.tube("charcoal", [(x, 3.95, -.08), (x * 1.3, height - .04, -2.6)], .03, 6)
        P.tube("charcoal", [(-.45, 3.9, -.06), (.45, 3.9, -.06)], .03, 6)
        P.tube("charcoal", [(-.5, 5.4, -1.0), (.5, 5.4, -1.0)], .025, 5)


@part("hoop_portable", "sport", tint=("pad",))
def hoop_portable(P, pad="navy/plain"):
    """Arena basket on a wheeled base; the ring is over the origin's far side (+z)."""
    P.solid(-.65, .65, 0, 1.2, -3.0, -1.2)
    P.bev(pad, -.60, .60, .08, 1.15, -3.0, -1.2, .08, "tv")
    for x in (-.5, .5):
        for z in (-2.8, -1.45):
            P.cyl("black", x - .03, .06, z, .06, .06, 8, axis="x", caps="01")
    P.leg("charcoal", (0, 1.0, -2.2), (0, 2.9, -1.0), .13, .11)
    for x in (-.35, .35):
        P.leg("charcoal", (x * .3, 2.9, -1.0), (x, 3.65, -.05), .04)
        P.leg("charcoal", (x * .3, 2.85, -1.0), (x, 3.0, -.05), .04)
    P.leg("charcoal", (0, 1.05, -2.8), (0, 3.6, -.35), .05)
    _hoop(P)


@part("bleachers", "sport", tint=("seat",), rows=5)
@part("bleachers_tall", "sport", tint=("seat",), rows=9)
def bleachers(P, seat="oak_light", rows=5, w=3.0, rise=.29, run=.62):
    """Telescopic bleachers pulled out, 3 m wide to set side by side; the front row is at +z."""
    d = rows * run
    for i in range(rows):
        y, z = .10 + rise * i, d / 2 - run * i
        P.solid(-w / 2, w / 2, 0, min(1.9, y + .43), z - run, z - .10)
        P.box("charcoal", -w / 2, w / 2, y - .02, y, z - run - .05, z, skip="k")
        P.box("black" if i % 2 else "charcoal", -w / 2, w / 2, max(0, y - rise + .02) if i else 0, y - .02, z - .02, z - .015, only="f")
        P.box(seat, -w / 2, w / 2, y + .40, y + .435, z - run + .02, z - run + .28)
        P.box(shade(seat, .8), -w / 2, w / 2, y + .30, y + .40, z - run + .22, z - run + .24, only="fk")
        for x in (-w / 2 + .3, 0, w / 2 - .3) if P.near else ():
            P.box("charcoal", x - .02, x + .02, y, y + .40, z - run + .10, z - run + .16, skip="tb")
        for x in (-1.0, 0, 1.0):
            P.seat(x, y + .435, z - run + .15, 0)
        for x, f in ((-w / 2 - .001, "l"), (w / 2 + .001, "r")):         # the ends, closed with panels
            P.box("smoke", x, x, max(0, y - rise) if i else 0, y, -d / 2 - .05, z - .02, only=f)
    P.box("smoke", -w / 2, w / 2, 0, .10 + rise * (rows - 1), -d / 2 - .05, -d / 2 - .04, only="k")


@part("scoreboard", "sport", mount="wall", tint=("body",))
def scoreboard(P, body="black", w=2.4, h=1.3):
    """Scoreboard, its foot at y = 0 of the part: put it at 3 m or higher with y."""
    P.box(body, -w / 2, w / 2, 0, h, 0, .15, skip="k")
    P.text("white", "HOME", -w * .32, h - .22, .151, .12, .10)
    P.text("white", "GUEST", w * .32, h - .22, .151, .12, .10)
    for x, t in ((-w * .32, "42"), (w * .32, "38")):
        P.box(shade(body, .6), x - .32, x + .32, h - .72, h - .30, .15, .152, only="f")
        P.text(lit((250, 60, 40)), t, x, h - .68, .1535, .34, .20, .12)
    P.box(shade(body, .6), -.34, .34, h - .60, h - .24, .15, .152, only="f")
    P.text(lit((255, 190, 60)), "12", -.18, h - .55, .1535, .26, .12, .13)
    P.text(lit((255, 190, 60)), "00", .18, h - .55, .1535, .26, .12, .13)
    for q in (.34, .46):
        P.box(lit((255, 190, 60)), -.012, .012, h - q - .012, h - q + .012, .152, .1535, only="f")
    P.text("white", "PERIOD", 0, .32, .151, .07, .05)
    P.text(lit((90, 220, 110)), "2", 0, .10, .1535, .17, .10, .14)
    for s in (-1, 1):
        P.text("white", "FOULS", s * w * .32, .32, .151, .07, .05)
        P.text(lit((90, 220, 110)), "5" if s < 0 else "7", s * w * .32, .10, .1535, .17, .10, .14)


@part("scoreboard_hung", "sport", mount="ceiling")
def scoreboard_hung(P, drop=3.0, w=3.6, h=2.2):
    """Four-sided arena scoreboard hung from the roof."""
    y = -drop
    for a in range(4):
        with P.at(0, 0, 0, ry=90 * a):
            P.box("black", -w / 2, w / 2, y, y + h, w / 2 - .02, w / 2, only="f")
            P.box(lit((70, 96, 130)), -w / 2 + .15, w / 2 - .15, y + .55, y + h - .15, w / 2, w / 2 + .004, only="f")
            P.box(lit((190, 204, 216)), -w / 2 + .3, -.1, y + .75, y + h - .35, w / 2 + .004, w / 2 + .008, only="f")
            P.box(lit((206, 60, 50)), .1, w / 2 - .3, y + .75, y + h - .35, w / 2 + .004, w / 2 + .008, only="f")
            for x, t in ((-w * .3, "42"), (0, "12"), (w * .3, "38")):
                P.text(lit((255, 190, 60)), t, x, y + .13, w / 2 + .006, .28, .15, .13)
            P.box("charcoal", -w / 2, w / 2, y + .45, y + .50, w / 2, w / 2 + .03, skip="k")
    P.box("charcoal", -w / 2, w / 2, y, y + h, -w / 2, w / 2, only="tb")
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.tube("steel", [(sx * w * .4, y + h, sz * w * .4), (sx * w * .4, 0, sz * w * .4)], .02, 5, caps=False)
    P.lamp(0, y - .5, 0, 1.0)


@part("table_tennis", "sport", tint=("top",))
def table_tennis(P, top="sign_blue"):
    """Table-tennis table with its net, two bats and a ball; long side along x."""
    P.solid(-1.37, 1.37, 0, .76, -.76, .76)
    for s in (-1, 1):
        x0, x1 = sorted((s * .005, s * 1.37))
        P.bev(top, x0, x1, .735, .76, -.7625, .7625, .004, "v")
        for z0, z1 in ((-.7625, -.7425), (.7425, .7625), (-.0015, .0015)):
            P.box("white", x0, x1, .76, .7608, z0, z1, only="t")
        P.box("white", *sorted((s * 1.35, s * 1.37)), .76, .761, -.7425, .7425, only="t")
        P.box("charcoal", x0 + .1, x1 - .1, .68, .735, -.62, -.58)
        P.box("charcoal", x0 + .1, x1 - .1, .68, .735, .58, .62)
        for z in (-.6, .6):
            P.leg("charcoal", (s * 1.10, 0, z), (s * 1.10, .70, z), .022)
            P.leg("charcoal", (s * .20, .05, z), (s * .20, .70, z), .018)
            P.cyl("black", s * .20 - .012, .04, z, .04, .024, 8, axis="x", caps="01")
        P.box("charcoal", s * 1.10 - .02, s * 1.10 + .02, .20, .24, -.6, .6)
    P.box("navy/plain", -.0015, .0015, .765, .905, -.90, .90, skip="tb")
    P.box("white", -.004, .004, .90, .913, -.915, .915)
    for z in (-.915, .915):
        P.box("charcoal", -.01, .01, .70, .915, z - .01, z + .01)
    for x, z, a, c in ((.9, .3, 30, "sign_red"), (-.8, -.2, 200, "sign_red")):
        with P.at(x, .7612, z, ry=a):
            P.cyl(c, 0, 0, 0, .076, .012, 12, caps="1")
            P.box("oak_light", -.013, .013, 0, .016, .06, .17)
    P.ball("white", .2, .78, .25, .02, 8)


@part("ball_play", "sport", tint=("colour",))
def ball_play(P, colour="orange/plain"):
    """A ball in play; the game moves it (src/inside-games.js)."""
    P.ball(colour, 0, .12, 0, .12, 8)


@part("net_volley", "sport")
def net_volley(P, w=9.5):
    """Volleyball net on two posts, across x."""
    for s in (-1, 1):
        P.solid(s * w / 2 - .1, s * w / 2 + .1, 0, 2, -.1, .1)
        P.tube("steel", [(s * w / 2, 0, 0), (s * w / 2, 2.5, 0)], .045, 8)
        P.lathe("sign_blue", [(.12, .02), (.12, 1.8)], s * w / 2, 0, 0, n=10, caps="1")
    a = w / 2 - .25
    for y0, y1 in ((2.38, 2.43), (1.43, 1.47)):
        P.box("white", -a, a, y0, y1, -.004, .004)
    n = 38 if P.near else 12
    t = .004 if P.near else .012
    for i in range(n + 1):
        x = -a + 2 * a * i / n
        P.box("black", x - t / 2, x + t / 2, 1.47, 2.38, -.001, .001, only="fk")
    for i in range(1, 6 if P.near else 3):
        y = 1.47 + .91 * i / (6 if P.near else 3)
        P.box("black", -a, a, y - t / 2, y + t / 2, -.001, .001, only="fk")
    for s in (-1, 1):
        for y in (1.45, 2.41):
            P.tube("steel", [(s * a, y, 0), (s * w / 2, y, 0)], .005, 4, caps=False)


@part("boards_rink", "sport", tint=("cap",))
def boards_rink(P, cap="sign_blue", w=2.4):
    """2.4 m of rink boards with glass above; the ice is at +z."""
    P.solid(-w / 2, w / 2, 0, 2, -.12, .02)
    P.box("white", -w / 2, w / 2, 0, 1.05, -.03, 0, skip="t")
    P.box("sign_yellow", -w / 2, w / 2, 0, .20, 0, .012, skip="b")
    P.bev(cap, -w / 2, w / 2, 1.05, 1.09, -.14, .015, .006, "tb")
    for i in range(3):
        x = -w / 2 + .04 + (w - .08) * i / 2
        P.box("charcoal", x - .03, x + .03, 0, 1.05, -.12, -.03, skip="t")
    for y in (.1, .55):
        P.box("charcoal", -w / 2, w / 2, y, y + .05, -.10, -.03)
    for i in range(2):
        a = -w / 2 + w / 2 * i
        P.box("glass", a + .012, a + w / 2 - .012, 1.09, 2.9, -.03, -.018, only="fklr")
    for x in (-w / 2 + .012, 0, w / 2 - .012):
        P.box("aluminium", x - .012, x + .012, 1.09, 2.9, -.04, -.008)


@part("boards_rink_low", "sport", tint=("cap",))
def boards_rink_low(P, cap="sign_blue", w=2.4):
    """2.4 m of rink boards without glass, as before the players' benches."""
    P.solid(-w / 2, w / 2, 0, 1.09, -.12, .02)
    P.box("white", -w / 2, w / 2, 0, 1.05, -.03, 0, skip="t")
    P.box("sign_yellow", -w / 2, w / 2, 0, .20, 0, .012, skip="b")
    P.bev(cap, -w / 2, w / 2, 1.05, 1.09, -.14, .015, .006, "tb")
    for i in range(3):
        x = -w / 2 + .04 + (w - .08) * i / 2
        P.box("charcoal", x - .03, x + .03, 0, 1.05, -.12, -.03, skip="t")


@part("goal_hockey", "sport")
def goal_hockey(P, w=1.83, h=1.22, d=1.0):
    """Ice hockey goal, its mouth toward +z."""
    P.solid(-w / 2, w / 2, 0, h, -d, 0)
    P.tube("sign_red", [(-w / 2, 0, 0), (-w / 2, h, 0), (w / 2, h, 0), (w / 2, 0, 0)], .03, 8)
    a = [(-w / 2, .02, 0), (-w * .42, .02, -d), (w * .42, .02, -d), (w / 2, .02, 0)]
    P.tube("sign_red", a, .022, 6)
    b = [(-w / 2, h, 0), (-w * .42, h - .06, -d * .5), (w * .42, h - .06, -d * .5), (w / 2, h, 0)]
    P.tube("sign_red", b, .016, 6)
    mix_ = lambda p, q, k: tuple(u + (v - u) * k for u, v in zip(p, q))
    t = .003 if P.near else .010
    for i, n in ((0, 10), (1, 18), (2, 10)):
        n = n if P.near else n // 3
        for j in range(n + 1):
            P.tube("white", [mix_(a[i], a[i + 1], j / n), mix_(b[i], b[i + 1], j / n)], t, 3, caps=False)
        for j in range(1, 9 if P.near else 3):
            k = j / (9 if P.near else 3)
            P.tube("white", [mix_(a[i], b[i], k), mix_(a[i + 1], b[i + 1], k)], t, 3, caps=False)
    for j in range(1, 14 if P.near else 5):
        k = j / (14 if P.near else 5)
        P.tube("white", [(-w / 2 + w * k, h, 0), mix_(b[1], b[2], k)], t, 3, caps=False)


@part("bench_players", "sport", tint=("wood",))
def bench_players(P, wood="oak_light", w=2.4):
    """Long bench of three slats on steel frames, for teams and changing rooms."""
    P.solid(-w / 2, w / 2, 0, .45, -.18, .18)
    for i in range(3):
        P.bev(wood, -w / 2, w / 2, .42, .45, -.18 + .125 * i, -.07 + .125 * i, .006, "tb")
    for x in (-w / 2 + .25, w / 2 - .25):
        P.box("charcoal", x - .02, x + .02, .39, .42, -.17, .17)
        for z in (-.14, .14):
            P.box("charcoal", x - .02, x + .02, 0, .39, z - .02, z + .02, skip="t")
    for i in range(4):
        P.seat(-w / 2 + .3 + .6 * i, .45, 0, 0)


@part("balls_cart", "sport")
def balls_cart(P):
    """Rolling rack of basketballs."""
    P.solid(-.55, .55, 0, 1.1, -.28, .28)
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.tube("charcoal", [(sx * .53, .08, sz * .2), (sx * .53, 1.05, sz * .2)], .014, 5)
            P.cyl("black", sx * .53 - .012, .04, sz * .2, .04, .024, 8, axis="x", caps="01")
        P.tube("charcoal", [(sx * .53, 1.05, -.2), (sx * .53, 1.05, .2)], .014, 5)
    for i, y in enumerate((.18, .50, .82)):
        for z in (-.09, .09):
            P.tube("charcoal", [(-.53, y, z), (.53, y, z)], .010, 4)
        for j in range(4):
            x = -.375 + .25 * j
            P.ball("orange/plain" if (i + j) % 5 else "brick/plain", x, y + .085, 0, .12, 9 if P.near else 6)
            if P.near:
                P.lathe("black", [(.1212, -.002), (.1212, .002)], x, y + .085, 0, "z" if j % 2 else "x", 10)


parts = family(__name__)
