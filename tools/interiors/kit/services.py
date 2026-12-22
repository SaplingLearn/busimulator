"""Heating, air, water, electricity, fire safety, signs, clocks, fireplaces."""
import math

from ._draw import MATERIALS, arc, col, family, lit, part, rng, shade, sign


@part("radiator_column", "services", mount="wall", tint=("paint",), n=12)
@part("radiator_column_small", "services", mount="wall", tint=("paint",), n=6)
def radiator_column(P, paint="offwhite", n=12, h=.76):
    """Cast-iron column radiator with its valve and pipes."""
    w = n * .062
    P.solid(-w / 2, w / 2, 0, h, .04, .26)
    for i in range(n):
        x = -w / 2 + .062 * (i + .5)
        if not P.near:
            break
        o = [(.055, .05), (.075, .02), (.225, .02), (.245, .05), (.25, h - .06), (.225, h - .01), (.15, h), (.075, h - .01), (.05, h - .06)]
        P.ext(paint, o, x - .024, x + .024, "x", skip=(1,))
        for s in (-1, 1):                               # the hollows between the columns
            for z in (.11, .19):
                P.poly(shade(paint, .62), [(x + s * .0246, .10, z - s * -.012), (x + s * .0246, .10, z - s * .012), (x + s * .0246, h - .10, z - s * .012), (x + s * .0246, h - .10, z - s * -.012)])
    if not P.near:
        P.box(shade(paint, .85), -w / 2, w / 2, .05, h, .05, .25)
    for y in (.09, h - .09):
        P.tube(shade(paint, .7), [(-w / 2 + .02, y, .15), (w / 2 - .02, y, .15)], .028, 6)
    for x in (-w / 2 + .031, w / 2 - .031):
        for z in (.08, .22):
            P.box(paint, x - .015, x + .015, 0, .06, z - .018, z + .018)
    P.tube(shade(paint, .9), [(w / 2, .09, .15), (w / 2 + .07, .09, .15), (w / 2 + .07, 0, .15)], .014, 6)
    P.lathe("brass", [(.018, 0), (.02, .04), (.012, .045)], w / 2 + .07, .09, .15, n=6, caps="1")
    P.lathe("black", [(.022, 0), (.026, .01), (.02, .025)], w / 2 + .07, .135, .15, n=8, caps="1")


@part("radiator_panel", "services", mount="wall", tint=("paint",))
def radiator_panel(P, paint="white", w=1.0, h=.55, y=.14):
    """Flat steel panel radiator with pressed flutes and a thermostat valve."""
    P.solid(-w / 2, w / 2, 0, y + h, 0, .11)
    P.bev(paint, -w / 2, w / 2, y, y + h, .035, .10, .006, "tvb")
    if P.near:
        n = int(w / .045)
        for i in range(n):
            x = -w / 2 + .03 + (w - .06) * (i + .5) / n
            P.poly(shade(paint, .88), [(x - .007, y + .04, .1008), (x + .007, y + .04, .1008), (x + .007, y + h - .04, .1008), (x - .007, y + h - .04, .1008)])
        for i in range(18):
            x = -w / 2 + .03 + (w - .06) * (i + .5) / 18
            P.box(shade(paint, .4), x - .018, x + .018, y + h, y + h + .0006, .05, .085, only="t")
    for x in (-w * .35, w * .35):
        P.box(paint, x - .02, x + .02, y + .05, y + h - .05, 0, .035)
    P.tube(paint, [(w / 2 + .03, 0, .06), (w / 2 + .03, y + .06, .06), (w / 2, y + .06, .06)], .009, 5)
    P.lathe("white", [(.018, 0), (.022, .02), (.02, .06)], w / 2 + .03, y + .06, .06, "z", 8, caps="1")


@part("convector", "services", mount="wall", tint=("paint",), w=1.5)
@part("convector_long", "services", mount="wall", tint=("paint",), w=3.0)
def convector(P, paint="beige/plain", w=1.5, h=.7, d=.24):
    """Steel cabinet under a window, with a grille along the top."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(paint, -w / 2, w / 2, .06, h, 0, d)
    P.box("black", -w / 2 + .01, w / 2 - .01, 0, .06, .02, d - .03)
    n = round(w / .75)
    for i in range(1, n):
        x = -w / 2 + w * i / n
        P.box(shade(paint, .6), x - .002, x + .002, .06, h, d, d + .0008, only="f")
    P.poly(shade(paint, .35), [(-w / 2 + .05, h + .0008, d - .04), (w / 2 - .05, h + .0008, d - .04), (w / 2 - .05, h + .0008, .05), (-w / 2 + .05, h + .0008, .05)])
    k = int((w - .1) / .035) if P.near else 0
    for i in range(k):
        x = -w / 2 + .05 + (w - .1) * (i + .5) / k
        P.poly(paint, [(x - .009, h + .0025, d - .04), (x + .009, h + .0025, d - .04), (x + .009, h + .0025, .05), (x - .009, h + .0025, .05)])
    if P.near:
        P.box("charcoal", w / 2 - .14, w / 2 - .08, h - .12, h - .07, d, d + .0015, only="f")


@part("heater_baseboard", "services", mount="wall", tint=("paint",))
def heater_baseboard(P, paint="white", w=1.8):
    """Low baseboard heater."""
    P.ext(paint, [(0, .02), (.055, .02), (.065, .05), (.065, .14), (.04, .18), (0, .19)], -w / 2, w / 2, "x")
    P.box(shade(paint, .45), -w / 2 + .03, w / 2 - .03, .025, .042, .0652, .0658, only="f")
    P.poly(shade(paint, .45), [(-w / 2 + .03, .147, .0628), (w / 2 - .03, .147, .0628), (w / 2 - .03, .165, .0514), (-w / 2 + .03, .165, .0514)])


def _fire(P, y, z, key, w=.42):
    """A grate with logs, embers and flames."""
    for i in range(6):
        x = -w / 2 + w * i / 5
        P.tube("iron", [(x, y + .10, z - .10), (x, y + .06, z + .06), (x, y + .14, z + .10)], .008, 4)
    P.box(lit((206, 74, 30)), -w * .42, w * .42, y + .065, y + .085, z - .09, z + .05)
    for x0, x1, dy, dz, r in ((-w * .5, w * .46, .115, -.05, .04), (-w * .42, w * .5, .12, .04, .038), (-w * .38, w * .36, .19, -.01, .035)):
        P.tube((78, 56, 42), [(x0, y + dy, z + dz), (x1, y + dy + .015, z + dz - .015)], r, 6)
    R = rng("fire", key)
    for i in range(7 if P.near else 3):
        x, h, dz = -w * .35 + w * .7 * i / (6 if P.near else 2), R.uniform(.16, .32), R.uniform(-.05, .03)
        k = .045 if P.near else .07
        dz += .003 * i
        P.poly(lit((255, 178, 74) if i % 2 else (255, 130, 44)), [(x - k, y + .12, z + dz), (x, y + .08, z + dz + .02), (x + k, y + .12, z + dz), (x + R.uniform(-.03, .03), y + .12 + h, z + dz)], two=True)
    P.lamp(0, y + .3, z + .2, .8, (255, 160, 80))


@part("fireplace_marble", "services", mount="wall", tint=("stone",), fire=True)
@part("fireplace_wood", "services", mount="wall", tint=("stone",), stone="white", fire=True)
@part("fireplace_cold", "services", mount="wall", tint=("stone",), stone="limestone", fire=False)
def fireplace_marble(P, stone="marble", hearth="slate", fire=True, w=1.5, h=1.2):
    """Chimneypiece with pilasters, a panelled frieze and a mantelshelf; a dark firebox with grate and logs."""
    P.solid(-w / 2, w / 2, 0, h, 0, .28)
    ow, oh, D = .84, .78, .26
    P.box(hearth, -w / 2 - .05, w / 2 + .05, 0, .035, 0, D + .32)
    a, b = ow / 2 + .10, w / 2 - .03
    for s in (-1, 1):
        x0, x1 = sorted((s * a, s * b))
        P.box(stone, x0, x1, .035, .97, 0, D - .04)
        P.bev(stone, x0 - .012, x1 + .012, .035, .19, 0, D - .015, .012, "t")
        with P.at(0, 0, D - .04):
            P.panel(stone, x0, x1, .19, .97, .012, .035, .008, .012)
        P.ext(stone, [(D - .03, .97), (D - .005, .99), (D - .005, 1.0), (D + .01, 1.02), (0, 1.02), (0, .97)], x0 - .01, x1 + .01, "x")
        x0, x1 = sorted((s * a, s * ow / 2))              # the slip of dark stone round the opening
        P.box(hearth, x0, x1, .035, oh, .0, D - .07, only="f" + ("r" if s < 0 else "l"))
    P.box(hearth, -a, a, oh, .885, 0, D - .07, only="fb")
    P.box(stone, -b, b, .885, 1.12, 0, D - .05)
    with P.at(0, 0, D - .05):
        P.panel(stone, -a, a, .90, 1.10, .012, .03, .008, .01)
    P.run(stone, [(D - .05, 1.07), (D - .02, 1.10), (D, 1.115), (D + .03, 1.145), (D + .05, 1.155), (D + .06, 1.16), (D + .06, h), (0, h)], -w / 2 - .04, w / 2 + .04, "01")
    zb = .020                                              # the firebox, drawn in front of the wall
    fb = (58, 48, 44)
    P.box(fb, -ow / 2, ow / 2, .035, oh, zb - .008, zb, only="f")
    for s in (-1, 1):
        P.poly(shade(fb, .8), [(s * ow / 2, .035, zb if s < 0 else D - .07), (s * ow / 2, .035, D - .07 if s < 0 else zb), (s * ow / 2, oh, D - .07 if s < 0 else zb), (s * ow / 2, oh, zb if s < 0 else D - .07)][::1 if s < 0 else 1])
    if P.near:
        for i in range(8):                                  # courses of firebrick
            y = .09 + .09 * i
            P.box(shade(fb, .55), -ow / 2, ow / 2, y - .003, y + .003, zb, zb + .001, only="f")
    if fire:
        _fire(P, .035, .13, stone)
    else:
        P.lathe("brass", [(.02, 0), (.03, .02), (.012, .06), (.02, .1), (.014, .3), (.028, .34), (0, .38)], -.3, .035, .20, n=8)
        P.lathe("brass", [(.02, 0), (.03, .02), (.012, .06), (.02, .1), (.014, .3), (.028, .34), (0, .38)], .3, .035, .20, n=8)
        for i in range(3):
            P.tube("oak_light", [(-.2, .07 + .07 * (i == 2), .1 + .08 * (i % 2)), (.2, .075 + .07 * (i == 2), .11 + .08 * (i % 2))], .035, 7)


@part("duct_round", "services", mount="ceiling", tint=("metal",), r=.2)
@part("duct_round_small", "services", mount="ceiling", tint=("metal",), r=.125)
def duct_round(P, metal="steel", w=3.0, r=.2, drop=.35):
    """Three metres of round spiral duct on straps, along x: set them end to end."""
    y = -drop - r
    n, k = 12, 6 if P.near else 1
    for i in range(k):
        x0, x1 = -w / 2 + w * i / k, -w / 2 + w * (i + 1) / k
        P.lathe(shade(metal, 1 if i % 2 else .96), [(r, x0), (r, x1)], 0, y, 0, "x", n)
        if P.near:
            P.lathe(shade(metal, .85), [(r, x1 - .012), (r + .006, x1 - .006), (r, x1)], 0, y, 0, "x", n)
    for x in (-w / 2, w / 2):
        P.lathe(shade(metal, .8), [(r - .001, x), (r + .014, x), (r + .014, x + (.05 if x < 0 else -.05)), (r, x + (.05 if x < 0 else -.05))][::1 if x < 0 else -1], 0, y, 0, "x", n)
        P.lathe("charcoal", [(0, x), (r - .001, x)] if x < 0 else [(r - .001, x), (0, x)], 0, y, 0, "x", n)
    for x in (-w / 4, w / 4):
        P.tube("steel", [(x, 0, -r - .012), (x, y, -r - .012)], (.03, .003))
        P.tube("steel", [(x, 0, r + .012), (x, y, r + .012)], (.03, .003))
        P.lathe("steel", [(r + .008, x - .015), (r + .008, x + .015)], 0, y, 0, "x", n, turn=90, sweep=180)
    if P.near:                                             # an outlet grille on the side
        with P.at(.0, y, 0, rx=20):
            P.box("aluminium", -.28, .28, -.06, .06, r - .03, r + .022)
            for i in range(5):
                P.box("charcoal", -.26, .26, -.045 + .02 * i, -.035 + .02 * i, r + .022, r + .0228, only="f")


@part("duct_square", "services", mount="ceiling", tint=("metal",))
def duct_square(P, metal="steel", w=2.4, a=.6, b=.35, drop=.2):
    """2.4 m of rectangular duct with flanged joints on threaded rods, along x."""
    y1, y0 = -drop, -drop - b
    P.box(metal, -w / 2, w / 2, y0, y1, -a / 2, a / 2, skip="lr")
    for x in (-w / 2, 0, w / 2 - .03):
        P.box(shade(metal, .85), x, x + .03, y0 - .02, y1 + .02, -a / 2 - .02, a / 2 + .02, skip="r" if x < 0 else "l" if x > 0 else "")
    if P.near:                                             # the crossed creases of a sheet panel
        for x0 in (-w / 2 + .03, .03):
            x1 = x0 + w / 2 - .06
            for z, s in ((a / 2 + .0008, 1), (-a / 2 - .0008, -1)):
                m = ((x0 + x1) / 2, (y0 + y1) / 2)
                P.poly(shade(metal, .93), [(x0, y0, z), (x1, y0, z), (*m, z)] if s > 0 else [(x1, y0, z), (x0, y0, z), (*m, z)])
            P.poly(shade(metal, .93), [(x0, y0 - .0008, -a / 2), (x1, y0 - .0008, -a / 2), ((x0 + x1) / 2, y0 - .0008, 0)])
    for x in (-w * .3, w * .3):
        P.box("steel", x - .02, x + .02, y0 - .035, y0 - .005, -a / 2 - .08, a / 2 + .08)
        for z in (-a / 2 - .05, a / 2 + .05):
            P.tube("steel", [(x, 0, z), (x, y0 - .03, z)], .006, 4)


@part("diffuser_square", "services", mount="ceiling")
def diffuser_square(P, a=.6):
    """Square ceiling air diffuser in stepped rings."""
    for i in range(4):
        r0, r1 = a / 2 - .072 * i, a / 2 - .072 * i - .045
        y0, y1 = -.012 - .003 * i, -.004
        for k in range(4):
            with P.at(ry=90 * k):
                P.poly("white", [(-r0, y0, r0), (-r1, y1, r1), (r1, y1, r1), (r0, y0, r0)])
                P.poly("charcoal", [(-r1, y1 + .001, r1), (-r1 + .027, y1 + .001, r1 - .027), (r1 - .027, y1 + .001, r1 - .027), (r1, y1 + .001, r1)])
                if i == 0:
                    P.poly("white", [(-r0, y0, r0), (r0, y0, r0), (r0, 0, r0), (-r0, 0, r0)])
    r = a / 2 - .072 * 4
    P.poly("white", [(-r - .02, -.02, -r - .02), (r + .02, -.02, -r - .02), (r + .02, -.02, r + .02), (-r - .02, -.02, r + .02)])


@part("grille_return", "services", mount="wall", tint=("paint",))
def grille_return(P, paint="white", w=.6, h=.35, y=2.2):
    """Wall air grille with slats."""
    P.bev(paint, -w / 2, w / 2, y, y + h, 0, .012, .004, "tvb", skip="f")
    P.panel(paint, -w / 2, w / 2, y, y + h, .012, .025, .008, .004, c2="charcoal")
    n = 12 if P.near else 0
    for i in range(n):
        q = y + .035 + (h - .07) * (i + .5) / n
        P.poly(paint, [(-w / 2 + .03, q - .011, .0125), (w / 2 - .03, q - .011, .0125), (w / 2 - .03, q + .006, .005), (-w / 2 + .03, q + .006, .005)])


@part("ceiling_tiles", "services", mount="ceiling")
def ceiling_tiles(P, w=2.4, d=2.4, t=.6, frame="white", tile="offwhite"):
    """A field of suspended ceiling, 2.4 m square: tiles in a white grid. Set them side by side, 0.6 m tiles."""
    nx, nz = round(w / t), round(d / t)
    R = rng("tiles")
    P.poly(tile, [(-w / 2, -.012, -d / 2), (w / 2, -.012, -d / 2), (w / 2, -.012, d / 2), (-w / 2, -.012, d / 2)])
    for i in range(nx + 1):
        x = -w / 2 + t * i
        a, b = max(-w / 2, x - .012), min(w / 2, x + .012)
        P.poly(frame, [(a, -.016, -d / 2), (b, -.016, -d / 2), (b, -.016, d / 2), (a, -.016, d / 2)])
    for j in range(nz + 1):
        z = -d / 2 + t * j
        a, b = max(-d / 2, z - .012), min(d / 2, z + .012)
        for i in range(nx):
            x0, x1 = -w / 2 + t * i + .012, -w / 2 + t * (i + 1) - .012
            P.poly(frame, [(x0, -.016, a), (x1, -.016, a), (x1, -.016, b), (x0, -.016, b)])
    if P.near:                                              # the pin holes of the tiles, a scatter of them
        for i in range(nx):
            for j in range(nz):
                for _ in range(9):
                    x, z, k = -w / 2 + t * (i + R.uniform(.08, .92)), -d / 2 + t * (j + R.uniform(.08, .92)), R.uniform(.004, .008)
                    P.poly(shade(tile, .72), [(x - k, -.0126, z), (x, -.0126, z - k), (x + k, -.0126, z), (x, -.0126, z + k)])


@part("sprinkler", "services", mount="ceiling")
def sprinkler(P):
    """Sprinkler head with its escutcheon."""
    P.lathe("chrome", [(.012, -.012), (.035, -.004), (.036, 0)], n=10)
    P.cyl("brass", 0, -.045, 0, .009, .035, 6, caps="")
    P.lathe("brass", [(0, -.052), (.022, -.051), (.022, -.047), (.004, -.045)], n=8)
    P.box("sign_red", -.003, .003, -.044, -.02, -.012, -.009)


@part("smoke_alarm", "services", mount="ceiling")
def smoke_alarm(P):
    """Round smoke detector."""
    P.lathe(["white", shade("white", .6), "white", "white"], [(.0, -.048), (.032, -.046), (.05, -.034), (.055, -.018), (.056, 0)], n=12)
    P.box("sign_red", .036, .042, -.0445, -.043, -.003, .003, only="b") if P.near else None


@part("extinguisher", "services", mount="wall", tint=("paint",))
def extinguisher(P, paint="sign_red"):
    """Fire extinguisher on its bracket, with a hose, a gauge and a sign over it."""
    P.solid(-.10, .10, .5, 1.2, 0, .2)
    z = .10
    P.lathe([shade(paint, .7), paint, paint, paint, "chrome"], [(.07, .62), (.078, .64), (.078, 1.0), (.05, 1.05), (.022, 1.07), (.02, 1.10)], 0, 0, z, n=12, caps="0")
    P.box("black", -.012, .012, 1.10, 1.125, z - .02, z + .07)
    P.tube("black", [(0, 1.125, z - .01), (0, 1.145, z + .05), (0, 1.15, z + .10)], (.018, .008))
    P.lathe("white", [(.016, 0), (.016, .012)], .022, 1.10, z, "x", 8, caps="1")
    P.tube("rubber", [(-.02, 1.10, z), (-.10, 1.07, z + .02), (-.105, .9, z + .02), (-.09, .74, z + .02)], .010, 6)
    P.lathe("rubber", [(.010, 0), (.016, -.06)][::-1], -.089, .74, z + .02, n=6, caps="0")
    P.poly("paper", [(-.045, .78, z + .0782), (.045, .78, z + .0782), (.045, .94, z + .0782), (-.045, .94, z + .0782)])
    if P.near:
        for i, c in enumerate(("sign_red", "charcoal", "charcoal")):
            P.poly(c, [(-.035, .90 - .035 * i, z + .0792), (.035, .90 - .035 * i, z + .0792), (.035, .915 - .035 * i, z + .0792), (-.035, .915 - .035 * i, z + .0792)])
    P.box("steel", -.05, .05, .6, .9, 0, .02)
    P.box("sign_red", -.08, .08, 1.42, 1.68, 0, .004)
    P.lathe("white", [(.026, 0), (.026, .001)], 0, 1.53, .004, "z", 10, caps="1")
    P.box("white", -.022, .022, 1.455, 1.53, .004, .0052, only="f")
    P.box("white", -.012, .03, 1.565, 1.578, .004, .0052, only="f")


@part("extinguisher_cabinet", "services", mount="wall", tint=("paint",))
def extinguisher_cabinet(P, paint="white"):
    """Glazed fire cabinet with an extinguisher behind the pane."""
    P.solid(-.18, .18, .75, 1.5, 0, .1)
    P.box(shade(paint, .75), -.16, .16, .80, 1.46, .0, .012, only="f")
    P.lathe(["sign_red", "sign_red", "sign_red", "black"], [(.062, .84), (.062, 1.18), (.03, 1.24), (.02, 1.26), (.022, 1.30)], 0, 0, .066, n=10, turn=180, sweep=180)
    for x0, x1, y0, y1 in ((-.19, -.145, .77, 1.49), (.145, .19, .77, 1.49), (-.145, .145, .77, .815), (-.145, .145, 1.445, 1.49)):
        P.box(paint, x0, x1, y0, y1, 0, .115)
    P.poly("glass", [(-.145, .815, .11), (.145, .815, .11), (.145, 1.445, .11), (-.145, 1.445, .11)])
    P.box("chrome", .155, .175, 1.08, 1.16, .115, .13)
    P.text("sign_red", "FIRE", 0, 1.452, .1158, .03)


@part("alarm_pull", "services", mount="wall")
def alarm_pull(P, y=1.2):
    """Red fire-alarm pull box."""
    P.bev("sign_red", -.055, .055, y - .07, y + .07, 0, .045, .006)
    P.box("white", -.038, .038, y - .02, y + .012, .045, .055)
    P.text("white", "FIRE", 0, y + .03, .0456, .022)
    P.text("sign_red", "PULL", 0, y - .012, .0558, .016)


@part("alarm_strobe", "services", mount="wall")
def alarm_strobe(P, y=2.25):
    """Fire-alarm horn and strobe."""
    P.bev("sign_red", -.06, .06, y - .08, y + .08, 0, .035, .006)
    P.bev("white", -.035, .035, y + .015, y + .06, .035, .06, .008)
    for i in range(4 if P.near else 0):
        P.box("black", -.035, .035, y - .06 + .017 * i, y - .052 + .017 * i, .035, .0358, only="f")


def _exit(P, c, z, w=.30, h=.19):
    P.text(sign(c), "EXIT", 0, h * .2, z, h * .6, h * .34, bold=.2)


@part("exit_wall", "services", mount="wall", tint=("letters",))
def exit_wall(P, letters="sign_red", y=2.2):
    """Lit exit sign flat on the wall, over a door."""
    with P.at(0, y, 0):
        P.bev("white", -.155, .155, 0, .19, 0, .045, .006)
        P.box(sign("bulb"), -.14, .14, .015, .175, .045, .0458, only="f")
        _exit(P, letters, .0468)


@part("exit_ceiling", "services", mount="ceiling", tint=("letters",))
def exit_ceiling(P, letters="sign_red", drop=.32):
    """Lit exit sign hanging from the ceiling, read from both sides."""
    P.lathe("white", [(.02, -.02), (.05, -.012), (.05, 0)], n=10)
    P.tube("white", [(0, 0, 0), (0, -drop + .19, 0)], .008, 5, caps=False)
    with P.at(0, -drop, 0):
        P.bev("white", -.155, .155, 0, .19, -.022, .022, .006)
        for a in (0, 180):
            with P.at(ry=a):
                P.box(sign("bulb"), -.14, .14, .015, .175, .022, .0228, only="f")
                _exit(P, letters, .0238)


@part("switch", "services", mount="wall", n=1)
@part("switch_double", "services", mount="wall", n=2)
def switch(P, n=1, y=1.15):
    """Light switch, or two, on a white plate."""
    w = .07 + .046 * (n - 1)
    P.bev("white", -w / 2, w / 2, y - .0575, y + .0575, 0, .006, .003, "tvb")
    for i in range(n):
        x = (i - (n - 1) / 2) * .046
        P.box(shade("white", .9), x - .006, x + .006, y - .012, y + .012, .006, .007, only="f")
        P.ext("white", [(.006, y - .002), (.017, y + .006), (.016, y + .011), (.006, y + .010)], x - .0045, x + .0045, "x")


@part("socket", "services", mount="wall")
def socket(P, y=.35):
    """Double wall socket."""
    P.bev("white", -.035, .035, y - .0575, y + .0575, 0, .006, .003, "tvb")
    for q in (y - .022, y + .022):
        P.lathe(shade("white", .95), [(.017, 0), (.017, .0015)], 0, q, .006, "z", 10, caps="1")
        for x in (-.006, .005):
            P.box("black", x - .0012, x + .0012, q - .001, q + .008, .0075, .0079, only="f")
        P.box("black", -.002, .002, q - .009, q - .005, .0075, .0079, only="f")


@part("thermostat", "services", mount="wall")
def thermostat(P, y=1.45):
    """Small round-cornered thermostat."""
    P.bev("white", -.05, .05, y - .04, y + .04, 0, .022, .01)
    P.box("screen", -.03, .03, y - .012, y + .022, .022, .0226, only="f")


@part("clock_wall", "services", mount="wall", tint=("rim",))
def clock_wall(P, rim="black", y=2.2, r=.16):
    """Round wall clock."""
    P.lathe([rim, rim, rim, "paper"], [(r, 0), (r + .008, .03), (r - .008, .045), (r - .014, .035), (0, .035)], 0, y, 0, "z", 20)
    for i in range(12):
        a = math.radians(30 * i)
        k = .012 if i % 3 else .02
        with P.at(math.sin(a) * (r - .032), y + math.cos(a) * (r - .032), .036, rz=-30 * i):
            P.poly("black", [(-.003, -k, 0), (.003, -k, 0), (.003, k * .5, 0), (-.003, k * .5, 0)])
    for a, L, t, z in ((-55, .08, .006, .037), (60, .115, .004, .0385)):
        with P.at(0, y, z, rz=-a):
            P.poly("black", [(-t, -.02, 0), (t, -.02, 0), (t * .6, L, 0), (-t * .6, L, 0)])


@part("clock_tall", "services", mount="wall", tint=("wood",))
def clock_tall(P, wood="mahogany"):
    """Longcase clock with a brass dial, a pendulum behind glass and an arched hood."""
    P.solid(-.26, .26, 0, 2.1, 0, .28)
    P.box(wood, -.24, .24, .06, .56, .01, .26)
    P.bev(wood, -.26, .26, 0, .08, .0, .28, .01, "t")
    with P.at(0, 0, .26):
        P.panel(wood, -.24, .24, .08, .56, .008, .05, .01)
    P.ext(wood, [(-.24, .56), (.24, .56), (.18, .63), (-.18, .63)], .01, .25, "z")
    P.box(wood, -.17, .17, .63, 1.46, .01, .2)
    for x0, x1, y0, y1 in ((-.17, -.12, .63, 1.46), (.12, .17, .63, 1.46), (-.12, .12, .63, .70), (-.12, .12, 1.39, 1.46)):
        P.box(wood, x0, x1, y0, y1, .2, .222)
    P.box("ebony", -.12, .12, .70, 1.39, .2, .201, only="f")
    P.box("brass", -.004, .004, .84, 1.39, .203, .206, only="flr")
    P.lathe("brass", [(.055, 0), (.05, .006), (0, .009)], 0, .84, .205, "z", 12)
    for x in (-.07, .07):
        P.cyl("brass", x, .98, .207, .016, .22, 6, caps="01")
        P.box("brass", x - .001, x + .001, 1.2, 1.39, .206, .208, only="f")
    P.poly("glass", [(-.12, .70, .216), (.12, .70, .216), (.12, 1.39, .216), (-.12, 1.39, .216)])
    P.ext(wood, [(-.18, 1.46), (.18, 1.46), (.24, 1.53), (-.24, 1.53)], .01, .25, "z")
    P.ext(wood, [(-.22, 1.53), (.22, 1.53), (.22, 1.9)] + arc(0, 1.9, .22, 0, 180, 6, ry=.14)[1:-1] + [(-.22, 1.9)], .01, .24, "z")
    P.poly("brass", [(-.165, 1.56, .2412), (.165, 1.56, .2412), (.165, 1.89, .2412), (-.165, 1.89, .2412)])
    P.lathe("paper", [(.15, 0), (.15, .001)], 0, 1.725, .2414, "z", 20, caps="1")
    for i in range(12 if P.near else 0):
        with P.at(math.sin(math.radians(30 * i)) * .125, 1.725 + math.cos(math.radians(30 * i)) * .125, .2436, rz=-30 * i):
            P.poly("black", [(-.004, -.014, 0), (.004, -.014, 0), (.004, .014, 0), (-.004, .014, 0)])
    for a, L in ((-55, .07), (60, .11)):
        with P.at(0, 1.725, .2446, rz=-a):
            P.poly("black", [(-.005, -.02, 0), (.005, -.02, 0), (.002, L, 0), (-.002, L, 0)])
    for x in (-.235, .235):
        P.lathe(wood, [(.018, 1.53), (.012, 1.56), (.012, 1.86), (.018, 1.89)], x, 0, .235, n=8)
    for x in (-.2, 0, .2):
        P.lathe("brass", [(.014, 0), (.02, .02), (.006, .04), (0, .08)], x, 2.02 if x == 0 else 1.92, .12, n=6)


@part("fountain", "services", mount="wall", tint=("metal",))
def fountain(P, metal="stainless"):
    """Two drinking fountains, high and low, with a bottle filler."""
    P.solid(-.48, .48, 0, 1.0, 0, .48)
    for x, y in ((-.24, .86), (.24, 1.0)):
        P.ext(metal, [(0, y - .32), (.30, y - .32), (.46, y - .12), (.47, y), (0, y)], x - .22, x + .22, "x", skip=(3,))
        P.box(metal, x - .22, x + .22, y - .001, y, 0, .06, only="t")
        o = [(-.18, .09), (.18, .09), (.18, .44), (-.18, .44)]
        i_ = [(-.13, .14), (.13, .14), (.13, .38), (-.13, .38)]
        q = [(-.22, .06), (.22, .06), (.22, .47), (-.22, .47)]
        for k in range(4):
            j = (k + 1) % 4
            P.poly(metal, [(x + q[j][0], y, q[j][1]), (x + q[k][0], y, q[k][1]), (x + o[k][0], y, o[k][1]), (x + o[j][0], y, o[j][1])])
            P.poly(shade(metal, .85), [(x + o[j][0], y, o[j][1]), (x + o[k][0], y, o[k][1]), (x + i_[k][0], y - .05, i_[k][1]), (x + i_[j][0], y - .05, i_[j][1])])
        P.poly(shade(metal, .75), [(x + a, y - .05, b) for a, b in reversed(i_)])
        P.tube("chrome", [(x - .14, y, .12), (x - .14, y + .05, .14), (x - .11, y + .06, .18)], .010, 6)
        P.box("charcoal", x - .07, x + .07, y - .075, y - .045, .467, .475)
    P.bev(metal, .06, .42, 1.0, 1.52, 0, .11, .012)
    P.box("charcoal", .12, .36, 1.06, 1.40, .11, .1112, only="f")
    P.box("chrome", .20, .28, 1.36, 1.40, .1112, .15)
    P.box("screen", .16, .32, 1.44, 1.48, .11, .1112, only="f")


@part("panel_electric", "services", mount="wall", tint=("paint",))
def panel_electric(P, paint="grey"):
    """Grey breaker panel with conduit running up from it."""
    P.solid(-.2, .2, 1.0, 1.8, 0, .12)
    P.box(paint, -.2, .2, 1.05, 1.8, 0, .10)
    P.bev(shade(paint, 1.05), -.185, .185, 1.07, 1.78, .10, .115, .005)
    P.box("black", .12, .15, 1.38, 1.48, .115, .125)
    P.box("sign_yellow", -.06, .06, 1.58, 1.66, .115, .1156, only="f")
    P.poly("black", [(-.012, 1.59, .1163), (.012, 1.59, .1163), (0, 1.65, .1163)])
    for x in (-.1, 0, .08):
        P.tube("steel", [(x, 1.8, .05), (x, 2.7, .05)], .014, 6, caps=False)


@part("pipe_riser", "services", mount="wall", tint=("paint",))
def pipe_riser(P, paint="offwhite", h=2.7):
    """Two heating pipes in the corner of a room, floor to ceiling."""
    P.solid(-.10, .10, 0, 2, 0, .14)
    for x, r in ((-.05, .03), (.05, .022)):
        P.tube(paint, [(x, 0, .07), (x, h, .07)], r, 8, caps=False)
        for y in (0.0, h - .015):
            P.lathe(paint, [(r + .03, 0), (r + .03, .008), (r, .015)] if y == 0 else [(r, 0), (r + .03, .007), (r + .03, .015)], x, y, .07, n=10, caps="1" if y == 0 else "0")


@part("water_heater", "services")
def water_heater(P):
    """Cylinder water heater with its flue and pipes, for a cellar."""
    P.solid(-.27, .27, 0, 1.6, -.27, .27)
    P.lathe(["charcoal", "pale", "pale", "pale", "pale"], [(.24, 0), (.25, .1), (.265, .11), (.265, 1.45), (.24, 1.5), (0, 1.52)], n=16)
    P.cyl("steel", 0, 1.5, 0, .06, 1.1, 10, caps="")
    for x, c in ((-.15, "copper"), (.15, "copper")):
        P.tube(c, [(x, 1.48, 0), (x, 2.3, 0)], .011, 6)
    P.box("charcoal", -.07, .07, .28, .42, .25, .30)
    P.box("sign_yellow", -.09, .09, .85, 1.1, .2655, .2662, only="f")


@part("boiler", "services", tint=("paint",))
def boiler(P, paint="brick"):
    """Old boiler for a cellar: a cast body, a burner, pipes and a flue."""
    P.solid(-.4, .4, 0, 1.4, -.5, .5)
    P.bev(paint, -.38, .38, .06, 1.25, -.5, .42, .03, "tv")
    P.box("charcoal", -.36, .36, 0, .06, -.48, .4)
    P.bev("iron", -.2, .2, .32, .62, .42, .46, .02)
    P.bev("iron", -.2, .2, .74, .95, .42, .45, .02)
    P.cyl("charcoal", 0, .2, .42, .09, .16, 10, axis="z")
    P.lathe("paper", [(.05, 0), (.05, .02)], 0, 1.1, .42, "z", 12, caps="1")
    P.tube("steel", [(0, 1.2, -.35), (0, 2.2, -.35), (0, 2.4, -.6)], .10, 10, caps=False)
    for x in (-.26, .26):
        P.tube(shade(paint, .8), [(x, 1.24, 0), (x, 2.0, 0), (x, 2.05, -.5)], .03, 8)


parts = family(__name__)
