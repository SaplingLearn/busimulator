"""Classrooms and lecture halls: boards, screens, projectors, lecterns."""
import math

from ._draw import MATERIALS, family, lit, part, rng, shade

BOARD = (44, 62, 52)


def _chalk(P, x0, x1, y0, y1, z, key, c="paper", rows=5):
    """Writing on a board seen from across a room: rows of short strokes, a figure, a smear."""
    if not P.near:
        return
    R = rng("chalk", key)
    c = shade(c, .8)
    h = (y1 - y0) / rows
    for i in range(rows):
        x, y = x0 + R.uniform(0, .1), y1 - h * (i + .5)
        end = x0 + (x1 - x0) * R.uniform(.45, .95)
        while x < end:
            w = R.uniform(.02, .10)
            t = R.uniform(.004, .010)
            s = R.uniform(-.008, .008)
            P.poly(c, [(x, y - t + s, z), (x + w, y - t - s, z), (x + w, y + t - s, z), (x, y + t + s, z)])
            x += w + R.uniform(.012, .05)


@part("blackboard", "teaching", mount="wall", tint=("board",), w=3.6)
@part("blackboard_small", "teaching", mount="wall", tint=("board",), w=2.4)
def blackboard(P, board=BOARD, wood="oak", w=3.6, y=.92, h=1.2, writing=True):
    """Chalkboard in an oak frame with a chalk tray and some writing. Pass writing=False for a clean one."""
    P.box(board, -w / 2, w / 2, y, y + h, 0, .012, only="f")
    for x0, x1, y0, y1 in ((-w / 2 - .06, -w / 2, y - .06, y + h + .06), (w / 2, w / 2 + .06, y - .06, y + h + .06), (-w / 2, w / 2, y - .06, y), (-w / 2, w / 2, y + h, y + h + .06)):
        P.box(wood, x0, x1, y0, y1, 0, .028)
    P.ext(wood, [(.028, y - .05), (.10, y - .05), (.10, y - .03), (.094, y - .038), (.028, y - .038)], -w / 2, w / 2, "x")
    for i in range(1, round(w / 1.2)):
        x = -w / 2 + 1.2 * i
        P.box(shade(board, .6), x - .002, x + .002, y, y + h, .012, .013, only="f")
    if writing:
        P.poly(shade(board, 1.03), [(-w * .46, y + .12, .0128), (-w * .08, y + .10, .0128), (-w * .06, y + h - .2, .0128), (-w * .44, y + h - .12, .0128)])
        _chalk(P, -w * .45, -w * .1, y + .15, y + h - .1, .0140, w)
        _chalk(P, w * .02, w * .30, y + .4, y + h - .1, .0140, w + 1, rows=3)
        if P.near:                                          # axes and a curve
            c, x, q = shade("paper", .85), w * .33, y + .25
            P.poly(c, [(x, q, .014), (x + .35, q, .014), (x + .35, q + .008, .014), (x, q + .008, .014)])
            P.poly(c, [(x, q, .014), (x + .008, q, .014), (x + .008, q + .5, .014), (x, q + .5, .014)])
            for i in range(6):
                a, b = i / 6, (i + 1) / 6
                f = lambda t: q + .04 + .42 * t * t
                P.poly(c, [(x + .33 * a, f(a), .0145), (x + .33 * b, f(b), .0145), (x + .33 * b, f(b) + .009, .0145), (x + .33 * a, f(a) + .009, .0145)])
    for i, x in enumerate((-.3, -.18, .4)):
        P.box(("paper", "sign_yellow", "charcoal")[i], x, x + (.05 if i < 2 else .13), y - .038, y - (.028 if i < 2 else .008), .045, .055 if i < 2 else .088, skip="b")


@part("blackboard_sliding", "teaching", mount="wall", tint=("board",))
def blackboard_sliding(P, board=BOARD, w=4.8):
    """Lecture-hall boards: two banks of two panels, one of each pair slid up in front of the other."""
    P.solid(-w / 2, w / 2, 0, 2, 0, .16)
    for x in (-w / 2, 0, w / 2):
        P.box("aluminium", x - .035, x + .035, .55, 3.1, 0, .16)
    P.box("aluminium", -w / 2 - .035, w / 2 + .035, 3.1, 3.18, 0, .16)
    P.box("aluminium", -w / 2 - .035, w / 2 + .035, .47, .55, 0, .19)
    for s in (0, 1):
        a, b = -w / 2 + .035 + s * w / 2, -.035 + s * w / 2
        for k, (y, z) in enumerate(((1.85, .10), (.72, .04)) if s == 0 else ((1.55, .10), (.72, .04))):
            P.box("aluminium", a, b, y, y + 1.2, z, z + .025)
            P.box(board, a + .03, b - .03, y + .03, y + 1.17, z + .025, z + .0262, only="f")
            _chalk(P, a + .15, b - .3 - .4 * k, y + .15, y + 1.1, z + .0275, (s, k), rows=4)
            P.box("aluminium", (a + b) / 2 - .1, (a + b) / 2 + .1, y + .02, y + .035, z + .025, z + .05, only="ftlr")


@part("whiteboard", "teaching", mount="wall", w=2.4)
@part("whiteboard_large", "teaching", mount="wall", w=3.6)
def whiteboard(P, w=2.4, y=.9, h=1.2, writing=True):
    """Whiteboard in an aluminium frame with pens on its tray."""
    P.box("white/plain", -w / 2, w / 2, y, y + h, 0, .012, only="f")
    for x0, x1, y0, y1 in ((-w / 2 - .025, -w / 2, y - .025, y + h + .025), (w / 2, w / 2 + .025, y - .025, y + h + .025), (-w / 2, w / 2, y - .025, y), (-w / 2, w / 2, y + h, y + h + .025)):
        P.box("aluminium", x0, x1, y0, y1, 0, .022)
    P.box("aluminium", -w * .3, w * .3, y - .04, y - .025, .0, .08)
    for i, c in enumerate(("sign_red", "sign_blue", "black", "sign_green")):
        P.box(c, -w * .2 + .16 * i, -w * .2 + .16 * i + .12, y - .025, y - .009, .04, .056, skip="b")
    P.bev("charcoal", w * .18, w * .18 + .13, y - .025, y + .015, .025, .07, .006, "tv")
    if writing:
        _chalk(P, -w * .45, 0, y + .3, y + h - .1, .0140, w, "sign_blue", 4)
        _chalk(P, w * .08, w * .4, y + .5, y + h - .1, .0140, w + 2, "charcoal", 3)
        if P.near:
            for x, q, c in ((w * .12, y + .2, "sign_green"), (w * .30, y + .2, "sign_red")):
                for x0, x1, y0, y1 in ((x, x + .2, q, q + .008), (x, x + .2, q + .15, q + .158), (x, x + .008, q, q + .15), (x + .192, x + .2, q, q + .15)):
                    P.poly(c, [(x0, y0, .014), (x1, y0, .014), (x1, y1, .014), (x0, y1, .014)])


@part("whiteboard_mobile", "teaching")
def whiteboard_mobile(P, w=1.8, h=1.2):
    """Two-sided whiteboard on a wheeled frame."""
    P.solid(-w / 2, w / 2, 0, 2, -.3, .3)
    y = .75
    for a in (0, 180):
        with P.at(ry=a):
            P.box("white/plain", -w / 2, w / 2, y, y + h, 0, .014, only="f")
            _chalk(P, -w * .42, w * .1, y + .3, y + h - .12, .0158, (w, a), "sign_blue" if a else "charcoal", 4)
    for x0, x1, y0, y1 in ((-w / 2 - .02, -w / 2, y - .02, y + h + .02), (w / 2, w / 2 + .02, y - .02, y + h + .02), (-w / 2, w / 2, y - .02, y), (-w / 2, w / 2, y + h, y + h + .02)):
        P.box("aluminium", x0, x1, y0, y1, -.02, .02)
    for s in (-1, 1):
        x = s * (w / 2 + .04)
        P.box("steel", x - .02, x + .02, .08, y + h * .6, -.02, .02)
        P.box("steel", x - .02, x + .02, .07, .11, -.30, .30)
        for z in (-.27, .27):
            P.cyl("black", x - .012, .035, z, .035, .024, 10, axis="x", caps="01")
    P.box("steel", -w / 2 - .02, w / 2 + .02, .25, .28, -.015, .015)
    P.box("aluminium", -.3, .3, y - .035, y - .02, .02, .09)


@part("noticeboard_large", "teaching", mount="wall", tint=("frame",), w=1.8)
@part("noticeboard", "teaching", mount="wall", tint=("frame",), w=1.2)
def noticeboard(P, frame="oak", cork="cork", w=1.8, y=1.0, h=1.2):
    """Cork noticeboard with blank coloured notices pinned to it."""
    P.box(cork, -w / 2, w / 2, y, y + h, 0, .012, only="f")
    for x0, x1, y0, y1 in ((-w / 2 - .035, -w / 2, y - .035, y + h + .035), (w / 2, w / 2 + .035, y - .035, y + h + .035), (-w / 2, w / 2, y - .035, y), (-w / 2, w / 2, y + h, y + h + .035)):
        P.box(frame, x0, x1, y0, y1, 0, .026)
    R = rng("pins", w)
    cols = ["paper", "white/plain", (244, 226, 140), (176, 208, 232), (238, 178, 178), (188, 220, 178), "paper", (246, 200, 140)]
    n = round(w / .30)
    for i in range(n):
        for j in range(3):
            if R.random() < .2:
                continue
            a, b = R.choice(((.105, .14), (.14, .105), (.09, .12), (.075, .075)))
            x, q = -w / 2 + w * (i + .5) / n + R.uniform(-.02, .02), y + h * (j + .5) / 3 + R.uniform(-.04, .04)
            z = .0135 + .0012 * ((i + j) % 2)
            with P.at(x, q, z, rz=R.uniform(-5, 5)):
                c = R.choice(cols)
                P.poly(c, [(-a, -b, 0), (a, -b, 0), (a, b, .004), (-a, b, 0)])
                if P.near:
                    P.box(R.choice(("sign_red", "sign_blue", "charcoal")), -a * .75, a * .75, b * .55, b * .78, .0042, .0052, only="f")
                    for k in range(3):
                        P.poly(shade(c, .72), [(-a * .75, b * (.25 - .25 * k) - .004, .0046), (a * R.uniform(.2, .75), b * (.25 - .25 * k) - .004, .0046), (a * .2, b * (.25 - .25 * k) + .003, .0046), (-a * .75, b * (.25 - .25 * k) + .003, .0046)])
                    P.box("sign_red", -.005, .005, b * .9 - .005, b * .9 + .005, .004, .012, skip="k")


@part("screen_projection", "teaching", mount="wall", w=2.6)
@part("screen_projection_large", "teaching", mount="wall", w=4.2)
def screen_projection(P, w=2.6, top=2.75, on=True):
    """Roll-down projection screen in its case, showing a plain slide (on=False: blank)."""
    h = w * .5625
    y = top - .10 - h - .12
    P.bev("white", -w / 2 - .12, w / 2 + .12, top - .10, top, 0, .11, .02, "v")
    z = .06
    P.box("black", -w / 2 - .06, w / 2 + .06, y - .06, top - .10, z - .002, z, only="fk")
    P.box("white/plain" if not on else lit((206, 216, 226)), -w / 2, w / 2, y, y + h, z, z + .0012, only="f")
    P.box("black", -w / 2 - .07, w / 2 + .07, y - .08, y - .06, z - .012, z + .012)
    if on:
        P.box(lit((60, 92, 140)), -w * .42, w * .30, y + h * .78, y + h * .88, z, z + .003, only="f")
        for i in range(4):
            P.box(lit((120, 132, 146)), -w * .42, -w * (.02 + .05 * (i % 3)), y + h * (.62 - .13 * i), y + h * (.655 - .13 * i), z, z + .003, only="f")
        for i, k in enumerate((.25, .42, .34, .52)):
            P.box(lit(((214, 128, 60), (76, 140, 120))[i % 2]), w * (.10 + .08 * i), w * (.16 + .08 * i), y + h * .14, y + h * (.14 + k), z, z + .003, only="f")
        P.lamp(0, y + h / 2, .4, .5, "tube")


@part("projector", "teaching", mount="ceiling")
def projector(P, drop=.5):
    """Projector on a ceiling pole; it throws toward +z."""
    P.lathe("white", [(.04, -.02), (.07, -.01), (.07, 0)], n=10)
    P.tube("white", [(0, 0, 0), (0, -drop + .12, 0)], .018, 7, caps=False)
    P.bev("white", -.17, .17, -drop, -drop + .11, -.13, .13, .012)
    P.lathe(["charcoal", "charcoal", "mirror"], [(.045, 0), (.045, .02), (.034, .022), (0, .016)], .07, -drop + .055, .13, "z", 12)
    for i in range(5 if P.near else 0):
        P.box("charcoal", -.13 + .024 * i, -.118 + .024 * i, -drop + .025, -drop + .085, .13, .1306, only="f")
    P.box("black", -.05, .05, -drop + .11, -drop + .13, -.05, .05)


@part("lectern", "teaching", tint=("wood",))
def lectern(P, wood="walnut"):
    """Wooden lectern with a sloping top, a lip, a lamp and a microphone. The speaker stands behind it (-z)."""
    P.solid(-.32, .32, 0, 1.15, -.25, .25)
    P.bev(wood, -.32, .32, 0, .09, -.25, .25, .012, "t")
    P.ext(wood, [(-.20, .09), (.20, .09), (.20, 1.13), (-.20, 1.03)], -.28, .28, "x", skip=(0, 2, 3))
    P.box(shade(wood, .5), -.28, .28, .09, 1.03, -.16, -.15, only="k")
    for x, f in ((-.279, "r"), (.279, "l")):
        P.box(shade(wood, .75), x, x, .09, 1.035, -.20, -.15, only=f)
    for y in (.45, .75):
        P.box(wood, -.28, .28, y, y + .02, -.198, -.16, skip="lrf")
    with P.at(0, 0, .20):
        P.panel(wood, -.28, .28, .09, 1.10, .001, .06, .010, .02)
    for s in (-1, 1):
        with P.at(s * .28, 0, 0, ry=90 * s):
            P.panel(wood, -.20, .20, .09, 1.02, .001, .05, .010, .02)
    P.ext(wood, [(-.27, 1.00), (.27, 1.14), (.27, 1.19), (-.27, 1.035)], -.33, .33, "x")
    with P.at(0, 1.036, -.27, rx=-16):
        P.box(wood, -.33, .33, 0, .035, 0, .02)
        P.poly("paper", [(-.01, .006, .32), (.20, .006, .32), (.20, .006, .05), (-.01, .006, .05)])
        P.poly("paper", [(-.225, .0072, .32), (-.015, .0072, .32), (-.015, .0072, .05), (-.225, .0072, .05)])
    P.tube("black", [(.24, 1.17, .18), (.24, 1.30, .16), (.21, 1.42, .06), (.16, 1.45, -.02)], .005, 5)
    P.lathe("black", [(.010, 0), (.013, .02), (.012, .045), (0, .055)], .165, 1.447, -.01, "x", 6)


@part("lectern_media", "teaching", tint=("body",))
def lectern_media(P, body="maple"):
    """Classroom media desk with a screen, a document camera and a control panel."""
    P.solid(-.45, .45, 0, 1.05, -.33, .33)
    P.box(body, -.42, .42, .08, .92, -.28, .28)
    P.box("black", -.39, .39, 0, .08, -.25, .25)
    P.bev("charcoal", -.45, .45, .92, .955, -.33, .33, .006, "tb")
    P.box(shade(body, .8), -.41, .41, .10, .90, .28, .2806, only="f")
    for i in range(3):
        P.box(shade(body, .55), -.30, .30, .20 + .20 * i, .204 + .20 * i, .2806, .2814, only="f")
    P.box("black", -.33, -.05, .955, .965, .02, .16)
    with P.at(-.19, .965, .09, ry=180, rx=-12):
        P.bev("black", -.25, .25, .06, .37, -.012, .012, .005, "")
        P.box("screen", -.235, .235, .075, .355, .012, .0128, only="f")
        P.box("black", -.03, .03, 0, .08, -.03, -.012)
    P.box("charcoal", .10, .30, .955, .985, -.18, -.02)
    P.poly("screen", [(.12, .9856, -.03), (.28, .9856, -.03), (.28, .9856, -.17), (.12, .9856, -.17)])
    P.tube("stainless", [(.36, .955, .10), (.36, 1.30, .10), (.30, 1.36, .02)], .010, 6)
    P.box("charcoal", .24, .34, 1.35, 1.39, -.05, .06)


@part("globe", "teaching", tint=("wood",))
def globe(P, wood="mahogany"):
    """Floor globe in a wooden stand."""
    P.solid(-.24, .24, 0, .95, -.24, .24)
    for a in (45, 135, 225, 315):
        with P.at(ry=a):
            P.tube(wood, [(0, 0, .22), (0, .35, .17), (0, .62, .235)], [.012, .018, .014], 5)
            P.tube(wood, [(0, .28, 0), (0, .30, .18)], .010, 5)
    k = 16 if P.near else 8
    P.lathe(wood, [(.215, .60), (.27, .60), (.27, .625), (.215, .625), (.215, .60)], n=k)
    sea, land = (96, 140, 170), (178, 166, 112)
    R = rng("globe")
    with P.at(0, .62, 0, rz=23):
        r, m = .205, 7 if P.near else 5
        rows = [(r * math.sin(math.pi * i / m), -r * math.cos(math.pi * i / m)) for i in range(m + 1)]
        spots = [(R.uniform(0, 6.28), R.uniform(-.5, .8), R.uniform(.5, .95)) for _ in range(5)]
        for i in range(m):
            for j in range(k):
                a, b = 2 * math.pi * j / k, 2 * math.pi * (j + 1) / k
                th, la = (a + b) / 2, -math.cos(math.pi * (i + .5) / m)
                on = any(math.hypot(((th - q + math.pi) % (2 * math.pi) - math.pi) * .7, la - l) < s * .7 for q, l, s in spots) and abs(la) < .93
                V = lambda p, t: (p[0] * math.cos(t), p[1], -p[0] * math.sin(t))
                P.poly(land if on else sea, [V(rows[i], a), V(rows[i], b), V(rows[i + 1], b), V(rows[i + 1], a)])
        P.cyl("brass", 0, .20, 0, .008, .035, 6)


@part("easel", "teaching", tint=("wood",))
def easel(P, wood="beech", canvas=True):
    """Studio easel with a half-finished canvas."""
    P.solid(-.3, .3, 0, 1.8, -.4, .3)
    for s in (-1, 1):
        P.leg(wood, (s * .28, 0, .22), (s * .05, 1.85, -.10), .014)
    P.leg(wood, (0, 0, -.42), (0, 1.70, -.10), .014)
    P.box(wood, -.30, .30, .70, .73, .06, .15)
    if canvas:
        with P.at(0, .73, .115, rx=-10):
            P.box("linen", -.30, .30, 0, .78, -.02, .0)
            P.poly((122, 152, 178), [(-.29, .42, .0012), (.29, .42, .0012), (.29, .77, .0012), (-.29, .77, .0012)])
            P.poly((112, 134, 84), [(-.29, .12, .0012), (.29, .10, .0012), (.29, .42, .0012), (-.29, .42, .0012)])
            P.poly((66, 92, 60), [(-.24, .30, .0022), (-.02, .28, .0022), (-.06, .58, .0022), (-.18, .60, .0022)])
            P.poly((186, 120, 84), [(.05, .28, .0022), (.22, .28, .0022), (.22, .45, .0022), (.05, .45, .0022)])


@part("tv_wall", "teaching", mount="wall", w=1.45)
@part("tv_wall_small", "teaching", mount="wall", w=.97)
def tv_wall(P, w=1.45, y=1.15, on=False):
    """Flat screen on the wall."""
    h = w * .565
    P.box("black", -.2, .2, y + h * .3, y + h * .7, 0, .04)
    P.bev("black", -w / 2, w / 2, y, y + h, .04, .075, .006, "tvb")
    P.box("screen" if not on else lit((96, 128, 160)), -w / 2 + .012, w / 2 - .012, y + .018, y + h - .012, .075, .0757, only="f")


@part("music_stand", "teaching")
def music_stand(P):
    """Black music stand with sheets on it."""
    P.solid(-.2, .2, 0, 1.2, -.2, .2)
    for a in (0, 120, 240):
        with P.at(ry=a):
            P.tube("black", [(0, .18, 0), (0, .012, .25)], .008, 4)
    P.tube("black", [(0, .08, 0), (0, 1.0, 0)], .011, 6)
    with P.at(0, 1.0, .02, rx=-22):
        P.box("black", -.25, .25, 0, .34, -.004, 0)
        P.box("black", -.25, .25, 0, .012, 0, .05)
        for s in (-1, 1):
            a, b = sorted((s * .004, s * .215))
            P.box("paper", a, b, .012, .30, .002, .004, only="ft")
            for i in range(5 if P.near else 0):
                P.box("charcoal", a + .015, b - .015, .05 + .05 * i, .052 + .05 * i, .004, .0052, only="f")
                P.box("charcoal", a + .015, b - .015, .062 + .05 * i, .064 + .05 * i, .004, .0052, only="f")


@part("map_wall", "teaching", mount="wall", tint=("wood",))
def map_roll(P, wood="oak", w=1.5):
    """Old pull-down wall map in plain colours."""
    y = .95
    P.tube(wood, [(-w / 2 - .04, y + 1.25, .03), (w / 2 + .04, y + 1.25, .03)], .024, 7)
    P.tube(wood, [(-w / 2 - .02, y, .02), (w / 2 + .02, y, .02)], .014, 6)
    P.box((176, 200, 206), -w / 2, w / 2, y, y + 1.24, .018, .020, only="f")
    R = rng("map")
    for cx, cy, r, c in ((-.38, .75, .27, (214, 196, 140)), (-.28, .35, .17, (196, 178, 126)), (.12, .82, .20, (206, 170, 140)), (.42, .80, .27, (180, 190, 140)), (.16, .42, .22, (220, 200, 150)), (.52, .34, .12, (206, 170, 140))):
        k = 8
        P.shape(c, [(cx + r * R.uniform(.7, 1.15) * math.cos(2 * math.pi * i / k), cy + r * .8 * R.uniform(.7, 1.15) * math.sin(2 * math.pi * i / k)) for i in range(k)], lambda x, q: (x, y + q, .0212 + .001 * (r > .25) + .0006 * (c[0] == 206)))


parts = family(__name__)
