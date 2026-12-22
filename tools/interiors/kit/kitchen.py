"""Kitchen units, cookers, fridges and what stands on a worktop at home."""
import math

from ._draw import MATERIALS, family, lit, part, rng, shade

TOP, DEEP = .91, .61                                       # height of a worktop, depth of a base unit


def front(P, c, x0, x1, y0, y1, z, handle="", metal="stainless", style="shaker"):
    """A cupboard door or drawer front 19 mm proud of z. handle: l, r (upright), t, b (level), k or ""."""
    g = .0016
    x0, x1, y0, y1 = x0 + g, x1 - g, y0 + g, y1 - g
    if style == "shaker" and P.near and min(x1 - x0, y1 - y0) > .2:
        P.box(c, x0, x1, y0, y1, z, z + .019, skip="fk")
        P.panel(c, x0, x1, y0, y1, z + .019, .055, .007, .003)
    else:
        P.box(c, x0, x1, y0, y1, z, z + .019, skip="k")
    if handle in ("l", "r"):
        x = x0 + .032 if handle == "l" else x1 - .032
        up = y1 - .12 if y1 < 1.2 else y0 + .12
        P.pull(metal, x, up, z + .019, .13, True)
    elif handle in ("t", "b"):
        P.pull(metal, (x0 + x1) / 2, y1 - .04 if handle == "t" else y0 + .04, z + .019, min(.16, (x1 - x0) * .5))


def base(P, c, x0, x1, kind="door", metal="stainless", style="shaker", d=DEEP):
    """One base unit without its worktop. kind: door, two (doors), drawers, false (doors under a sink)."""
    z = d - .04
    P.box(c, x0, x1, .10, TOP - .035, .0, z, skip="tb")
    P.box("black", x0, x1, 0, .10, z - .055, z - .05, only="f")
    a, b = .105, TOP - .04
    if kind == "drawers":
        y = [a, a + (b - a) * .40, a + (b - a) * .78, b]
        for i in range(3):
            front(P, c, x0, x1, y[i], y[i + 1], z, "t", metal, style)
    else:
        m = b - .15
        if kind == "false":
            front(P, c, x0, x1, m, b, z, "", metal, style)
        elif kind == "door":
            front(P, c, x0, x1, m, b, z, "t", metal, style)
        else:
            for u, v in ((x0, (x0 + x1) / 2), ((x0 + x1) / 2, x1)):
                front(P, c, u, v, m, b, z, "t", metal, style)
        if kind == "door":
            front(P, c, x0, x1, a, m, z, "r", metal, style)
        else:
            q = (x0 + x1) / 2
            front(P, c, x0, q, a, m, z, "r", metal, style)
            front(P, c, q, x1, a, m, z, "l", metal, style)


def worktop(P, top, x0, x1, d=DEEP + .025, sink=None, metal="stainless", splash=.10):
    """A worktop with a small upstand and, at sink = its middle, a steel sink with a tap."""
    y0, y1 = TOP - .035, TOP
    if sink is None:
        P.bev(top, x0, x1, y0, y1, 0, d, .004, "", skip="k")
    else:
        a, b, e, f = sink - .36, sink + .36, .13, .53
        P.box(top, x0, x1, y0, y1, 0, d, skip="tkb")
        P.ring(top, (x0, x1, 0, d), (a, b, e, f), y1)
        P.ring(metal, (a - .012, b + .012, e - .012, f + .012), (a, b, e, f), y1 + .002)
        P.well(metal, a, sink - .01, e, f, y1 + .002, .19)
        P.well(metal, sink + .01, b, e, f, y1 + .002, .19)
        P.poly(metal, [(sink - .01, y1 + .001, f), (sink + .01, y1 + .001, f), (sink + .01, y1 + .001, e), (sink - .01, y1 + .001, e)])
        P.tap("chrome", sink, y1, .075, .30, .19)
    if splash:
        P.box(top, x0, x1, y1, y1 + splash, 0, .018, skip="kb")


def wall_unit(P, c, x0, x1, y0=1.40, h=.75, d=.33, metal="stainless", style="shaker", glass=False):
    """A wall cupboard: one door up to 0.5 m wide, two from there."""
    P.box(c, x0, x1, y0, y0 + h, 0, d - .02, skip="k")
    n = 1 if x1 - x0 < .55 else 2
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        front(P, c, a, b, y0, y0 + h, d - .02, "r" if i == 0 else "l", metal, style)
        if glass and P.near:
            P.poly("mirror", [(a + .058, y0 + .058, d - .0068), (b - .058, y0 + .058, d - .0068), (b - .058, y0 + h - .058, d - .0068), (a + .058, y0 + h - .058, d - .0068)])


@part("unit_base", "kitchen", mount="wall", tint=("paint", "top"), kind="two", w=.8)
@part("unit_drawers", "kitchen", mount="wall", tint=("paint", "top"), kind="drawers", w=.6)
def unit_base(P, paint="white", top="granite", kind="two", w=.8):
    """Base unit with its worktop."""
    P.solid(-w / 2, w / 2, 0, TOP, 0, DEEP)
    base(P, paint, -w / 2, w / 2, kind)
    worktop(P, top, -w / 2, w / 2)


@part("unit_sink", "kitchen", mount="wall", tint=("paint", "top"))
def unit_sink(P, paint="white", top="granite", w=.9):
    """Sink unit with a double steel sink and a swan-neck tap."""
    P.solid(-w / 2, w / 2, 0, TOP, 0, DEEP)
    base(P, paint, -w / 2, w / 2, "false")
    worktop(P, top, -w / 2, w / 2, sink=0)


@part("unit_wall", "kitchen", mount="wall", tint=("paint",), glass=False)
@part("unit_wall_glass", "kitchen", mount="wall", tint=("paint",), glass=True)
def unit_wall(P, paint="white", w=.8, glass=False):
    """Wall cupboard, its foot 1.4 m up."""
    P.solid(-w / 2, w / 2, 1.4, 2.0, 0, .33)
    wall_unit(P, paint, -w / 2, w / 2, glass=glass)


@part("unit_tall", "kitchen", mount="wall", tint=("paint",))
def unit_tall(P, paint="white", w=.6, h=2.15):
    """Tall larder cupboard."""
    P.solid(-w / 2, w / 2, 0, 2, 0, DEEP)
    P.box(paint, -w / 2, w / 2, .10, h, 0, DEEP - .04, skip="k")
    P.box("black", -w / 2, w / 2, 0, .1, DEEP - .095, DEEP - .09, only="f")
    front(P, paint, -w / 2, w / 2, .105, 1.35, DEEP - .04, "r")
    front(P, paint, -w / 2, w / 2, 1.35, h, DEEP - .04, "r")


def _cooker(P, x0, body="stainless", w=.76, y=TOP):
    d = DEEP + .03
    x1 = x0 + w
    m = (x0 + x1) / 2
    P.box(body, x0, x1, .08, y - .012, .01, d - .035)
    P.box("black", x0 + .02, x1 - .02, 0, .08, .05, d - .08)
    P.box("black", x0, x1, y - .012, y + .006, .01, d - .01)
    P.bev(body, x0 + .004, x1 - .004, .10, .27, d - .035, d - .01, .005, "tvb", skip="k")
    P.bev(body, x0 + .004, x1 - .004, .28, .74, d - .035, d - .005, .005, "tvb", skip="k")
    P.box("screen", x0 + .12, x1 - .12, .40, .63, d - .005, d - .004, only="f")
    P.tube("chrome", [(x0 + .06, .70, d - .006), (x0 + .06, .70, d + .035), (x1 - .06, .70, d + .035), (x1 - .06, .70, d - .006)], .010, 6, caps=False)
    P.ext(body, [(d - .035, .75), (d, .75), (d - .012, y - .013), (d - .035, y - .013)], x0, x1, "x", skip=(3,))
    for i in range(5):
        with P.at(x0 + w * (i + 1) / 6, .825, d - .006, rx=-7):
            P.cyl("black", 0, 0, 0, .022, .022, 8, r1=.018, axis="z")
            if P.near:
                P.box("white", -.0015, .0015, .003, .017, .022, .0226, only="f")
    for i, (u, v) in enumerate(((-.19, .19), (.19, .19), (-.19, .46), (.19, .46))):
        r = .048 if i % 3 else .06
        P.lathe(["charcoal", "iron"], [(r, 0), (r * .8, .014), (0, .016)], m + u, y + .006, v, n=10)
    for u in (-.19, .19):                                  # cast grates
        for z in (.08, .33, .57):
            P.box("iron", m + u - .17, m + u + .17, y + .022, y + .034, z - .006, z + .006, skip="b")
        for q in (-.164, 0, .164):
            P.box("iron", m + u + q - .006, m + u + q + .006, y + .020 if abs(q) > .1 else y + .022, y + .0335, .08, .57, skip="b")
        for q in (-.164, .164):
            for z in (.08, .57):
                P.box("iron", m + u + q - .007, m + u + q + .007, y + .006, y + .022, z - .007, z + .007, skip="tb")


@part("cooker", "kitchen", mount="wall", tint=("body",))
def cooker(P, body="stainless", w=.76):
    """Gas range: four burners under cast grates, an oven with a window, five knobs, a drawer."""
    P.solid(-w / 2, w / 2, 0, TOP, 0, DEEP + .03)
    _cooker(P, -w / 2, body, w)


@part("cooktop_pan", "kitchen", mount="top", tint=("enamel",))
def cooktop_pan(P, enamel="brick/plain"):
    """Enamelled casserole with a lid."""
    P.lathe([enamel, enamel, "black", enamel, enamel, "chrome", "chrome"], [(.10, 0), (.115, .01), (.12, .10), (.122, .103), (.122, .108), (.03, .13), (.012, .132), (.018, .15)], n=14, caps="1")
    for s in (-1, 1):
        P.tube(enamel, [(s * .115, .085, -.035), (s * .155, .088, -.03), (s * .155, .088, .03), (s * .115, .085, .035)], (.012, .012))


def _fridge(P, x0, body="stainless", w=.76, h=1.75, d=.70):
    x1 = x0 + w
    P.box(shade(body, .75) if body == "stainless" else body, x0, x1, .03, h, .02, d - .065)
    P.box("black", x0 + .01, x1 - .01, 0, .03, .05, d - .07)
    m = h * .66
    P.bev(body, x0, x1, .05, m - .004, d - .06, d, .010, "tvb", skip="k")
    P.bev(body, x0, x1, m + .004, h, d - .06, d, .010, "tvb", skip="k")
    for a, b in ((m - .62, m - .06), (m + .05, m + .33)):
        P.tube("chrome", [(x0 + .06, a, d - .002), (x0 + .06, a, d + .042), (x0 + .06, b, d + .042), (x0 + .06, b, d - .002)], (.022, .016), caps=False)


@part("fridge", "kitchen", mount="wall", tint=("body",), body="stainless")
@part("fridge_white", "kitchen", mount="wall", tint=("body",), body="white")
def fridge(P, body="stainless", w=.76):
    """Fridge with a freezer above."""
    P.solid(-w / 2, w / 2, 0, 1.75, 0, .70)
    _fridge(P, -w / 2, body, w)


@part("fridge_mini", "kitchen", mount="wall", tint=("body",))
def fridge_mini(P, body="black", w=.48):
    """Small residence-hall fridge with a microwave on top."""
    P.solid(-w / 2, w / 2, 0, 1.15, 0, .50)
    P.box(body, -w / 2, w / 2, .015, .85, .01, .44)
    P.bev(body, -w / 2, w / 2, .02, .56, .445, .49, .008, skip="k")
    P.bev(body, -w / 2, w / 2, .57, .85, .445, .49, .008, skip="k")
    for y in (.50, .63):
        P.box("chrome", -w / 2 + .03, -w / 2 + .05, y - .06, y + .04, .49, .505, skip="k")
    with P.at(0, .85, 0):
        microwave_(P, w - .02, .28, .36, .04)


def microwave_(P, w=.50, h=.29, d=.37, z=.02, body="black"):
    P.box(body, -w / 2, w / 2, .012, h, z, z + d)
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .012, z + .03, z + d - .03, skip="t")
    f = z + d
    P.box(shade("stainless", .95), -w / 2 + .004, w / 2 - .12, .018, h - .006, f, f + .014, skip="k")
    P.box("screen", -w / 2 + .05, w / 2 - .17, .06, h - .05, f + .014, f + .015, only="f")
    P.tube("chrome", [(w / 2 - .14, .05, f + .012), (w / 2 - .14, .05, f + .04), (w / 2 - .14, h - .04, f + .04), (w / 2 - .14, h - .04, f + .012)], .007, 5, caps=False)
    P.box(lit((70, 190, 150)), w / 2 - .10, w / 2 - .02, h - .06, h - .035, f, f + .001, only="f")
    if P.near:
        for i in range(4):
            for j in range(3):
                P.box("cloth/plain", w / 2 - .098 + .028 * j, w / 2 - .078 + .028 * j, .06 + .034 * i, .082 + .034 * i, f, f + .002, only="ft")


@part("microwave", "kitchen", mount="top")
def microwave(P):
    """Countertop microwave oven. Its back is at z = -0.19."""
    with P.at(0, 0, -.19):
        microwave_(P)


def _dish(P, x0, body="stainless", w=.6):
    d = DEEP
    P.box("black", x0, x0 + w, 0, .10, d - .09, d - .08, only="f")
    P.box(body, x0, x0 + w, .10, TOP - .036, .01, d - .045, skip="k")
    P.bev(body, x0 + .002, x0 + w - .002, .105, TOP - .04, d - .04, d - .012, .005, skip="k")
    P.tube("chrome", [(x0 + .06, TOP - .11, d - .014), (x0 + .06, TOP - .11, d + .028), (x0 + w - .06, TOP - .11, d + .028), (x0 + w - .06, TOP - .11, d - .014)], .009, 6, caps=False)


@part("dishwasher", "kitchen", mount="wall", tint=("body", "top"))
def dishwasher(P, body="stainless", top="granite", w=.6):
    """Dishwasher under a piece of worktop."""
    P.solid(-w / 2, w / 2, 0, TOP, 0, DEEP)
    _dish(P, -w / 2, body, w)
    worktop(P, top, -w / 2, w / 2)


def _hood(P, x, w=.76, y=1.62, metal="stainless", h=.55):
    P.ext(metal, [(0, y), (.48, y), (.48, y + .05), (.27, y + .20), (0, y + .20)], x - w / 2, x + w / 2, "x", skip=(0, 4))
    P.poly("charcoal", [(x - w / 2, y, 0), (x + w / 2, y, 0), (x + w / 2, y, .48), (x - w / 2, y, .48)])
    P.box("bulb", x - .06, x + .06, y - .003, y - .001, .36, .42, only="b")
    P.box(metal, x - .14, x + .14, y + .20, y + .20 + h, 0, .25, skip="bk")
    if P.near:
        for i in range(3):
            P.cyl("black", x + .12 + .04 * i, y + .025, .48, .008, .006, 6, axis="z")
    P.lamp(x, y - .1, .3, .4)


@part("hood", "kitchen", mount="wall", tint=("metal",))
def hood(P, metal="stainless"):
    """Chimney hood over a cooker."""
    P.solid(-.38, .38, 1.62, 2, 0, .48)
    _hood(P, 0, metal=metal)


def _tiles(P, x0, x1, y0, y1, z=.004, c="white", w=.15, h=.075):
    """A splashback of brick-bond tiles, its joints drawn as thin lines."""
    P.box(c + "/plain" if isinstance(c, str) else c, x0, x1, y0, y1, 0, z, skip="k")
    if not P.near:
        return
    j = shade(c, .82)
    n = round((y1 - y0) / h)
    for i in range(1, n):
        P.poly(j, [(x0, y0 + h * i - .001, z + .0008), (x1, y0 + h * i - .001, z + .0008), (x1, y0 + h * i + .001, z + .0008), (x0, y0 + h * i + .001, z + .0008)])


@part("kitchen_run", "kitchen", mount="wall", tint=("paint", "top"), w=3.6)
@part("kitchen_run_small", "kitchen", mount="wall", tint=("paint", "top"), w=2.4)
def kitchen_run(P, paint="white", top="granite", w=3.6):
    """A whole kitchen wall, 3.6 or 2.4 m: fridge, units, sink, cooker with a hood, wall cupboards, tiles."""
    a, b = -w / 2, w / 2
    P.solid(a, b, 0, TOP, 0, DEEP + .03)
    P.solid(a, a + .78, 0, 1.75, 0, .7)
    P.solid(a + .78, b, 1.4, 2, 0, .33)
    _fridge(P, a + .01, w=.74)
    x = a + .78
    wall_unit(P, paint, a, x, 1.78, .37, .5)
    if w > 3:
        base(P, paint, x, x + .45, "drawers")
        base(P, paint, x + .45, x + 1.35, "false")
        worktop(P, top, x, x + 1.36, sink=x + .9)
        c = x + 1.36
        base(P, paint, c + .77, b, "two")
        worktop(P, top, c + .77, b)
        wall_unit(P, paint, x, x + .68)
        wall_unit(P, paint, x + .68, c)
        wall_unit(P, paint, c + .77, b)
    else:
        base(P, paint, x, b - .76, "false")
        worktop(P, top, x, b - .77, sink=(x + b - .77) / 2)
        c = b - .765
        wall_unit(P, paint, x, c)
    _cooker(P, c + .003)
    _hood(P, c + .385, .755)
    _tiles(P, x, b, TOP + .10, 1.40)
    for q in ((x + .2, "brick/plain"), (x + .29, "cream"), (x + .36, "forest/plain")) if w > 3 else ():
        P.cyl(q[1], q[0], TOP, .14, .035, .13 + .04 * ((q[0] * 10) % 1), 10)


@part("kitchen_island", "kitchen", tint=("paint", "top"))
def kitchen_island(P, paint="navy/plain", top="marble", w=1.9, d=.95):
    """Island with units on one side and an overhang for stools on the other (front, +z)."""
    P.solid(-w / 2, w / 2, 0, TOP, -d / 2, d / 2 - .25)
    P.solid(-w / 2, w / 2, .85, TOP, -d / 2, d / 2)
    with P.at(0, 0, d / 2 - .30, ry=180):
        n = 3
        for i in range(n):
            base(P, paint, -w / 2 + .03 + (w - .06) * i / n, -w / 2 + .03 + (w - .06) * (i + 1) / n, ("drawers", "two", "door")[i])
    P.box(paint, -w / 2 + .03, w / 2 - .03, 0, TOP - .035, d / 2 - .30, d / 2 - .285)
    for x in (-w / 2 + .012, w / 2 - .032):
        P.box(paint, x, x + .02, 0, TOP - .035, -d / 2 + .02, d / 2 - .284)
    with P.at(0, 0, d / 2 - .285):
        for i in range(3):
            P.panel(paint, -w / 2 + .03 + (w - .06) * i / 3, -w / 2 + .03 + (w - .06) * (i + 1) / 3, .1, TOP - .035, .001, .07)
    P.bev(top, -w / 2, w / 2, TOP - .035, TOP, -d / 2, d / 2, .006, "tb")
    leaves_bowl(P, .3, TOP, -.05)


def leaves_bowl(P, x, y, z, key="fruit"):
    """A bowl of fruit."""
    P.lathe(["cream", "cream", "cream", "oak", "oak"], [(.05, 0), (.055, .01), (.14, .07), (.135, .072), (.05, .02), (0, .018)], x, y, z, n=12)
    R = rng(key)
    for i, c in enumerate(("sign_red", "orange/plain", "leaf_pale", "sign_red", "orange/plain", "sign_yellow")[:6 if P.near else 2]):
        a = i * 1.15
        P.ball(c, x + math.cos(a) * .062 * (i > 0), y + .07 + .015 * R.random() + (.03 if i == 0 else 0), z + math.sin(a) * .062 * (i > 0), .037, 6)


@part("fruit_bowl", "kitchen", mount="top")
def fruit_bowl(P):
    """Bowl of apples and oranges."""
    leaves_bowl(P, 0, 0, 0)


@part("kitchenette", "kitchen", mount="wall", tint=("paint", "top"))
def kitchenette(P, paint="maple", top="offwhite", w=1.5):
    """Office or lounge kitchenette: units with a sink, cupboards above, a microwave, a coffee maker, mugs."""
    P.solid(-w / 2, w / 2, 0, TOP, 0, DEEP)
    P.solid(-w / 2, w / 2, 1.4, 2, 0, .33)
    base(P, paint, -w / 2, -w / 2 + .9, "false", "charcoal", "flush")
    base(P, paint, -w / 2 + .9, w / 2, "drawers", "charcoal", "flush")
    worktop(P, top, -w / 2, w / 2, sink=-w / 2 + .45)
    wall_unit(P, paint, -w / 2, 0, metal="charcoal", style="flush")
    wall_unit(P, paint, 0, w / 2, metal="charcoal", style="flush")
    with P.at(w / 2 - .27, TOP, .03):
        microwave_(P, .48, .27, .36, .02)


@part("toaster", "kitchen", mount="top", tint=("body",))
def toaster(P, body="stainless"):
    """Two-slot toaster."""
    P.bev(body, -.14, .14, .012, .185, -.08, .08, .025, "tv")
    P.box("black", -.13, .13, 0, .013, -.07, .07)
    for z in (-.03, .03):
        P.box("black", -.10, .10, .185, .1856, z - .013, z + .013, only="t")
    P.box("black", .14, .156, .11, .125, -.02, .02)


@part("kettle", "kitchen", mount="top", tint=("body",))
def kettle(P, body="stainless"):
    """Kettle with a spout and a black handle."""
    P.lathe(["black", body, body, body, "black", "black"], [(.085, 0), (.085, .02), (.088, .03), (.07, .15), (.05, .185), (.045, .2), (0, .205)], n=12)
    P.tube(body, [(-.065, .11, 0), (-.10, .15, 0), (-.125, .19, 0)], [.022, .016, .012], 6)
    P.tube("black", [(.045, .20, 0), (.10, .205, 0), (.125, .16, 0), (.115, .05, 0), (.085, .035, 0)], .010, 5)


@part("coffee_maker", "kitchen", mount="top")
def coffee_maker(P):
    """Drip coffee maker with a glass jug."""
    P.bev("black", -.09, .09, 0, .035, -.11, .12, .008, "tv")
    P.box("black", -.09, .09, .035, .33, -.11, -.02)
    P.bev("black", -.09, .09, .23, .34, -.02, .11, .01, "tvb", skip="k")
    P.lathe([(60, 34, 22), (60, 34, 22), "glass", "glass", "black"], [(.055, 0), (.072, .03), (.068, .09), (.05, .15), (.052, .165), (0, .17)], 0, .037, .05, n=12)
    P.cyl((60, 34, 22), 0, .1262, .05, .0675, .001, 12)
    P.tube("black", [(.05, .18, .05), (.115, .18, .05), (.115, .07, .05), (.068, .07, .05)], (.02, .012))
    P.box("sign_red", .05, .065, .275, .285, .11, .112, only="f")


@part("dish_drainer", "kitchen", mount="top")
def dish_drainer(P):
    """Wire rack with plates and mugs."""
    for z in (-.14, .14):
        P.tube("chrome", [(-.21, .11, z), (.21, .11, z), (.21, .02, z), (-.21, .02, z)], .004, 4, closed=True)
    for i in range(9 if P.near else 0):
        x = -.18 + .045 * i
        P.tube("chrome", [(x, .10, -.14), (x, .012, -.10), (x, .012, .10), (x, .10, .14)], .0025, 3)
    for i in range(5):
        with P.at(-.15 + .05 * i, .13, 0, rz=80):
            P.lathe("white", [(0, 0), (.07, .002), (.12, .018), (.118, .022), (.07, .008), (0, .006)], n=12 if P.near else 6)
    for z in (-.06, .06):
        P.lathe("slate_blue/plain", [(.04, .006), (.036, .09), (.03, .095), (0, .095)], .14, 0, z, n=8)


parts = family(__name__)
