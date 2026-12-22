"""Desks, tables, reading tables, carrels."""
import math

from ._draw import MATERIALS, arc, family, part, rng, rounded, shade


def drawers(P, c, x0, x1, y0, y1, z, n, metal="brass", style="knob", gap=.004, heights=None):
    """n drawer fronts one above another in the plane z, standing 14 mm proud, with handles."""
    H = (y1 - y0) if heights is None else 0
    y = y0
    for i in range(n):
        h = H / n if heights is None else (y1 - y0) * heights[i] / sum(heights)
        a, b = y + gap / 2, y + h - gap / 2
        P.bev(c, x0 + gap / 2, x1 - gap / 2, a, b, z, z + .016, .004, "tvb" if P.near else "", skip="k")
        m, w = (a + b) / 2, x1 - x0
        if style == "knob":
            for x in ((x0 + x1) / 2,) if w < .5 else (x0 + w * .22, x1 - w * .22):
                P.knob(metal, x, m, z + .016)
        elif style == "bar":
            P.pull(metal, (x0 + x1) / 2, m + h * .18, z + .016, min(.16, w * .4))
        elif style == "cup" and P.near:
            P.ext(metal, [(z + .016, m - .012), (z + .034, m - .010), (z + .034, m + .004), (z + .016, m + .014)], (x0 + x1) / 2 - .045, (x0 + x1) / 2 + .045, "x")
        y += h


@part("desk_office", "tables", tint=("top",))
def desk_office(P, top="oak_light", body="smoke", w=1.5, d=.75):
    """Office desk: laminate top, steel pedestals of drawers, a modesty panel."""
    P.solid(-w / 2, w / 2, 0, .74, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, .71, .74, -d / 2, d / 2, .004, "tvb", )
    P.box(shade(body, .8), -w / 2 + .046, w / 2 - .43, .18, .71, -d / 2 + .06, -d / 2 + .08)
    x0, x1 = w / 2 - .43, w / 2 - .02
    P.box(body, x0, x1, .05, .71, -d / 2 + .08, d / 2 - .04)
    P.box("black", x0 + .02, x1 - .02, 0, .05, -d / 2 + .1, d / 2 - .08)
    drawers(P, shade(body, 1.08), x0, x1, .06, .705, d / 2 - .04, 3, "chrome", "bar", heights=(2, 1, 1))
    P.box(body, -w / 2 + .02, -w / 2 + .045, 0, .71, -d / 2 + .04, d / 2 - .04)
    if P.near:
        P.cyl("black", -w / 2 + .12, .7405, -d / 2 + .09, .03, .003, 10)


@part("desk_writing", "tables", tint=("wood",))
def desk_writing(P, wood="walnut", leather="forest/plain", w=1.4, d=.7):
    """Panelled pedestal desk with a leather top and brass handles."""
    P.solid(-w / 2, w / 2, 0, .76, -d / 2, d / 2)
    P.bev(wood, -w / 2 - .01, w / 2 + .01, .725, .76, -d / 2 - .01, d / 2 + .01, .01, "tb")
    P.poly(leather, [(-w / 2 + .09, .7612, d / 2 - .08), (w / 2 - .09, .7612, d / 2 - .08), (w / 2 - .09, .7612, -d / 2 + .08), (-w / 2 + .09, .7612, -d / 2 + .08)])
    for s in (-1, 1):
        a, b = sorted((s * w / 2, s * (w / 2 - .4)))
        P.box(wood, a, b, .06, .60, -d / 2 + .02, d / 2 - .02)
        P.bev(wood, a - .012, b + .012, 0, .07, -d / 2 + .008, d / 2 - .008, .012, "t")
        drawers(P, shade(wood, 1.05), a + .02, b - .02, .09, .60, d / 2 - .02, 3, heights=(3, 2, 2))
        with P.at(s * w / 2, 0, 0, ry=90 * s):
            P.panel(wood, -d / 2 + .03, d / 2 - .03, .08, .70, .0015, .07)
    P.box(wood, -w / 2, w / 2, .60, .725, -d / 2 + .02, d / 2 - .02)
    for x0, x1 in ((-w / 2 + .02, -w / 2 + .38), (-w / 2 + .42, w / 2 - .42), (w / 2 - .38, w / 2 - .02)):
        drawers(P, shade(wood, 1.05), x0, x1, .61, .718, d / 2 - .02, 1)
    P.box(wood, -w / 2 + .4, w / 2 - .4, .06, .6, -d / 2 + .02, -d / 2 + .04)


@part("desk_dorm", "tables", tint=("wood",))
def desk_dorm(P, wood="oak_light", w=1.07, d=.6):
    """Residence-hall desk with a pencil drawer, a pedestal and a shelf unit on top."""
    P.solid(-w / 2, w / 2, 0, 1.25, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, .735, .765, -d / 2, d / 2, .005, "tb")
    for x in (-w / 2 + .012, w / 2 - .035):
        P.box(wood, x, x + .023, 0, .735, -d / 2 + .02, d / 2 - .03)
    P.box(wood, w / 2 - .40, w / 2 - .378, .05, .735, -d / 2 + .02, d / 2 - .04)
    P.box(wood, -w / 2 + .03, w / 2 - .03, .35, .735, -d / 2 + .02, -d / 2 + .035)
    P.box(wood, w / 2 - .38, w / 2 - .03, .05, .07, -d / 2 + .02, d / 2 - .04)
    drawers(P, shade(wood, 1.06), w / 2 - .395, w / 2 - .014, .06, .73, d / 2 - .045, 3, "charcoal", "bar", heights=(2, 1.2, 1.2))
    drawers(P, shade(wood, 1.06), -w / 2 + .035, w / 2 - .4, .655, .73, d / 2 - .045, 1, "charcoal", "bar")
    P.box(wood, -w / 2 + .04, w / 2 - .4, .655, .66, -d / 2 + .02, d / 2 - .045)
    z0, z1 = -d / 2, -d / 2 + .24
    for x in (-w / 2, w / 2 - .02, .12):
        P.box(wood, x, x + .02, .765, 1.24, z0 + .008, z1, skip="tb")
    P.box(wood, -w / 2, w / 2, 1.24, 1.26, z0, z1)
    P.box(wood, -w / 2 + .02, w / 2 - .02, .98, 1.0, z0, z1 - .01, skip="lr")
    P.box(shade(wood, .8), -w / 2 + .02, w / 2 - .02, .765, 1.24, z0, z0 + .008, only="f")
    P.box(wood, -w / 2, w / 2, .765, 1.24, z0, z0 + .008, only="klr")
    P.books(.15, w / 2 - .03, 1.0, z0 + .01, z1 - .03, .22, "dorm desk", .8)
    P.books(-w / 2 + .03, .0, 1.0, z0 + .01, z1 - .03, .22, "dorm desk b", .45)


@part("desk_teacher", "tables", tint=("wood",))
def desk_teacher(P, wood="oak", w=1.5, d=.76):
    """Solid old teacher's desk with two pedestals and a kneehole."""
    desk_writing(P, wood, wood, w, d)


@part("desk_standing", "tables", tint=("top",))
def desk_standing(P, top="maple", metal="charcoal", w=1.4, d=.7, h=1.05):
    """Height-adjustable desk, raised."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, h - .025, h, -d / 2, d / 2, .004, "tvb")
    for s in (-1, 1):
        x = s * (w / 2 - .2)
        P.bev(metal, x - .035, x + .035, 0, .035, -d / 2 + .03, d / 2 - .03, .01, "t")
        P.box(metal, x - .035, x + .035, .035, .62, -.05, .02, skip="b")
        P.box("aluminium", x - .027, x + .027, .62, h - .06, -.042, .012, skip="b")
        P.box(metal, x - .03, x + .03, h - .06, h - .025, -d / 2 + .08, d / 2 - .08)
    P.box(metal, -w / 2 + .2, w / 2 - .2, h - .075, h - .035, -.05, .0)
    P.box("black", w / 2 - .32, w / 2 - .2, h - .045, h - .025, d / 2 - .03, d / 2 + .004)


@part("table_class", "tables", tint=("top",), w=1.5)
@part("table_class_single", "tables", tint=("top",), w=.7)
def table_class(P, top="oak_light", metal="charcoal", w=1.5, d=.5):
    """Classroom table on cantilever steel legs."""
    P.solid(-w / 2, w / 2, 0, .74, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, .715, .74, -d / 2, d / 2, .004, "tvb")
    for s in (-1, 1):
        x = s * (w / 2 - .09)
        P.tube(metal, [(x, .02, -d / 2 + .0), (x, .02, d / 2 - .03)], (.045, .03))
        P.tube(metal, [(x, .03, -d / 2 + .1), (x, .69, -d / 2 + .1)], (.04, .055), caps=False)
        P.tube(metal, [(x, .70, -d / 2 + .05), (x, .70, d / 2 - .06)], (.04, .025))
    P.box(metal, -w / 2 + .1, w / 2 - .1, .42, .70, -d / 2 + .095, -d / 2 + .105, skip="lr")


def _reading_lamp(P, x, metal="brass", glass="forest/plain", y=.76, w=.36):
    """The long green-shaded lamp of a reading table, lighting both sides."""
    P.lathe(metal, [(.085, 0), (.085, .012), (.04, .03), (.016, .05), (.012, .30), (.022, .32), (.012, .34)], x, y, 0, n=10)
    P.tube(metal, [(x - w / 2 + .03, y + .345, 0), (x + w / 2 - .03, y + .345, 0)], .008, 5)
    o = [(-.085, y + .30), (-.075, y + .355), (-.035, y + .395), (.035, y + .395), (.075, y + .355), (.085, y + .30)]
    P.ext(glass, o, x - w / 2, x + w / 2, "x", skip=(5,))
    P.poly("bulb", [(x - w / 2 + .01, y + .3005, -.08), (x + w / 2 - .01, y + .3005, -.08), (x + w / 2 - .01, y + .3005, .08), (x - w / 2 + .01, y + .3005, .08)])
    P.lamp(x, y + .27, 0, .45)


@part("table_library", "tables", tint=("wood",), w=2.4, lamps=1)
@part("table_library_long", "tables", tint=("wood",), w=3.6, lamps=2)
@part("table_library_plain", "tables", tint=("wood",), w=2.4, lamps=0)
def table_library(P, wood="oak_dark", metal="brass", w=2.4, d=1.2, lamps=1):
    """Reading-room table: thick top, square panelled legs, apron, brass lamps down the middle."""
    P.solid(-w / 2, w / 2, 0, .76, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, .715, .76, -d / 2, d / 2, .012, "tb")
    P.box(shade(wood, .9), -w / 2 + .09, w / 2 - .09, .632, .715, -d / 2 + .09, d / 2 - .09)
    P.box(wood, -w / 2 + .085, w / 2 - .085, .62, .632, -d / 2 + .085, d / 2 - .085)
    xs = [-w / 2 + .13, w / 2 - .13] + ([0] if w > 3 else [])
    for x in xs:
        for z in (-d / 2 + .13, d / 2 - .13):
            P.bev(wood, x - .05, x + .05, .12, .62, z - .05, z + .05, .012, "v", skip="tb")
            P.bev(wood, x - .062, x + .062, 0, .12, z - .062, z + .062, .014, "t")
        P.box(wood, x - .025, x + .025, .13, .21, -d / 2 + .16, d / 2 - .16)
    P.box(wood, -w / 2 + .15, w / 2 - .15, .14, .20, -.035, .035)
    for i in range(lamps):
        _reading_lamp(P, w * ((i + .5) / lamps - .5), metal)


@part("table_library_modern", "tables", tint=("wood",))
def table_library_modern(P, wood="maple", metal="charcoal", w=2.4, d=1.2):
    """Modern study table with a low screen and sockets down the middle."""
    P.solid(-w / 2, w / 2, 0, .74, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, .71, .74, -d / 2, d / 2, .005, "tvb")
    for s in (-1, 1):
        x = s * (w / 2 - .1)
        P.box(metal, x - .025, x + .025, 0, .03, -d / 2 + .06, d / 2 - .06)
        for z in (-d / 2 + .085, d / 2 - .085):
            P.box(metal, x - .025, x + .025, .03, .68, z - .025, z + .025, skip="tb")
        P.box(metal, x - .025, x + .025, .68, .71, -d / 2 + .06, d / 2 - .06)
    P.box(metal, -w / 2 + .1, w / 2 - .1, .66, .70, -.03, .03, skip="lr")
    P.bev("cloth", -w / 2 + .15, w / 2 - .15, .78, 1.08, -.014, .014, .006, "tv")
    for x in (-w / 2 + .3, 0, w / 2 - .3):
        P.box(metal, x - .015, x + .015, .74, .80, -.02, .02)
        P.bev("black", x + .1, x + .3, .74, .775, -.045, .045, .006, "tv")
        if P.near:
            for s in (-1, 1):
                for k in (0, 1):
                    P.box("white", x + .125 + .08 * k, x + .175 + .08 * k, .7755, .7765, s * .024 - .014, s * .024 + .014, only="t")


@part("carrel", "tables", tint=("wood",), mount="wall")
def carrel(P, wood="oak", w=.95, d=.72):
    """Study carrel: a desk between screens, with a shelf and a light under it. Stands against a wall or another carrel."""
    P.solid(-w / 2, w / 2, 0, 1.3, 0, d)
    for s in (-1, 1):
        a, b = sorted((s * w / 2, s * (w / 2 - .028)))
        o = [(0, 0), (d - .06, 0), (d - .06, .70), (d, .73), (d, .78), (d - .12, 1.0), (d - .26, 1.3), (0, 1.3)]
        P.ext(wood, o, a, b, "x")
    P.box(wood, -w / 2 + .028, w / 2 - .028, .55, 1.3, .004, .026, skip="lrb")
    P.bev(wood, -w / 2 + .028, w / 2 - .028, .71, .745, .026, d - .02, .006, "tb", skip="lrk")
    P.box(wood, -w / 2 + .028, w / 2 - .028, 1.1, 1.125, .026, .29, skip="lrk")
    P.bev("white", -.28, .28, 1.065, 1.1, .16, .24, .006, "b", skip="t")
    P.poly("tube", [(-.26, 1.0645, .17), (.26, 1.0645, .17), (.26, 1.0645, .23), (-.26, 1.0645, .23)])
    P.lamp(0, 1.03, .22, .35)
    P.box("white", w / 2 - .20, w / 2 - .12, .80, .92, .026, .031, only="flrt")
    P.books(-w / 2 + .04, w / 2 - .04, 1.125, .03, .2, .17, "carrel", .5)
    P.seat(0, .45, d + .15, 180)


@part("table_dining", "tables", tint=("wood",), w=1.6)
@part("table_dining_large", "tables", tint=("wood",), w=2.2)
def table_dining(P, wood="walnut", w=1.6, d=.9):
    """Dining table with turned legs."""
    P.solid(-w / 2, w / 2, 0, .75, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, .72, .75, -d / 2, d / 2, .010, "tvb")
    P.box(wood, -w / 2 + .09, w / 2 - .09, .62, .72, -d / 2 + .08, d / 2 - .08)
    for x in (-w / 2 + .1, w / 2 - .1):
        for z in (-d / 2 + .09, d / 2 - .09):
            P.box(wood, x - .038, x + .038, .58, .72, z - .038, z + .038, skip="t")
            P.lathe(wood, [(.018, 0), (.026, .03), (.02, .06), (.03, .30), (.036, .46), (.024, .50), (.038, .53), (.03, .58)] if P.near else [(.02, 0), (.036, .58)], x, 0, z, n=8)


@part("table_round", "tables", tint=("wood",))
def table_round(P, wood="cherry", r=.56):
    """Round pedestal dining table on four curved feet."""
    P.solid(-r * .8, r * .8, 0, .75, -r * .8, r * .8)
    P.lathe(wood, [(.10, .70), (r - .02, .72), (r, .73), (r, .745), (r - .012, .752), (0, .752)], n=24 if P.near else 12)
    P.lathe(wood, [(.05, .18), (.075, .22), (.05, .28), (.045, .34), (.07, .46), (.04, .56), (.05, .64), (.10, .70)], n=10)
    for a in (45, 135, 225, 315):
        with P.at(ry=a):
            P.tube(wood, [(0, .24, .02), (0, .19, .16), (0, .06, .30), (0, .025, .38)], [.034, .03, .024, .02], 5)


@part("table_cafe", "tables", tint=("top",))
def table_cafe(P, top="marble", metal="iron", r=.35):
    """Round marble cafe table on an iron stem."""
    P.solid(-r * .8, r * .8, 0, .74, -r * .8, r * .8)
    P.lathe(top, [(.05, .715), (r - .004, .715), (r, .72), (r, .736), (r - .005, .741), (0, .741)], n=20 if P.near else 10)
    P.lathe(metal, [(.21, 0), (.22, .012), (.17, .03), (.06, .055), (.03, .09), (.024, .30), (.036, .33), (.024, .36), (.024, .66), (.05, .70), (.05, .715)], n=12)
    for a in range(0, 360, 90):
        with P.at(ry=a):
            P.tube(metal, [(0, .66, .02), (0, .70, .18)], (.02, .012))


@part("table_cafe_square", "tables", tint=("top",), w=.7)
@part("table_canteen", "tables", tint=("top",), w=1.2)
def table_cafe_square(P, top="beech", metal="charcoal", w=.7, d=.7):
    """Square cafe or dining-hall table on a steel column (two when it is long)."""
    P.solid(-w / 2, w / 2, 0, .74, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, .712, .74, -d / 2, d / 2, .005, "tvb")
    if P.near:
        P.box(shade(top, .7), -w / 2 - .0012, w / 2 + .0012, .718, .734, -d / 2 - .0012, d / 2 + .0012, skip="tb")
    for x in (0,) if w < 1 else (-w / 4, w / 4):
        P.lathe(metal, [(.034, 0), (.034, .70)], x, .012, 0, n=8)
        for a in (0, 90):
            with P.at(x, 0, 0, ry=a):
                P.bev(metal, -.28, .28, 0, .028, -.03, .03, .009, "t")
        P.box(metal, x - .15, x + .15, .70, .712, -.15, .15)


@part("booth", "tables", tint=("vinyl", "top"), mount="wall")
def booth(P, vinyl="red/plain", top="offwhite", metal="chrome", w=1.75, d=1.25):
    """Diner booth, end to the wall: two padded benches back to back with others, and a table between."""
    P.solid(-w / 2 - .02, -w / 2 + .5, 0, 1.1, 0, d)
    P.solid(w / 2 - .5, w / 2 + .02, 0, 1.1, 0, d)
    P.solid(-.33, .33, 0, .75, .05, d)
    for s in (-1, 1):
        with P.at(mirror=s < 0):
            a = w / 2
            P.box("walnut", a - .48, a - .06, .09, .32, .01, d - .02)
            P.box("black", a - .47, a - .06, 0, .09, .01, d - .03)
            P.cushion(vinyl, a - .5, a - .1, .32, .46, .01, d, .03, .015)
            P.box("walnut", a - .06, a + .01, 0, 1.07, .0, d)
            n = 6 if P.near else 1
            for i in range(n):                              # fluted back
                z0, z1 = .01 + (d - .02) * i / n, .01 + (d - .02) * (i + 1) / n
                P.bev(vinyl, a - .15, a - .06, .47, 1.04, z0, z1, .028, "tvb", skip="r")
            P.bev(metal, a - .13, a + .015, 1.07, 1.1, -.0, d + .012, .008, "tv")
            for z in (.35, .9):
                P.seat(a - .3, .47, z, -90)
    P.bev(top, -.36, .36, .725, .755, .02, d, .004, "tb")
    P.box(metal, -.363, .363, .7255, .7485, .018, d + .003, skip="")
    P.cyl(metal, 0, .02, .75, .035, .7, 10, caps="")
    P.lathe(metal, [(.24, 0), (.24, .012), (.06, .035)], 0, 0, .75, n=12)


@part("table_conference", "tables", tint=("wood",), w=3.2)
@part("table_conference_small", "tables", tint=("wood",), w=2.2)
def table_conference(P, wood="walnut", metal="aluminium", w=3.2, d=1.2):
    """Boat-shaped conference table with a cable tray lid and two panel legs."""
    P.solid(-w / 2, w / 2, 0, .74, -d / 2 + .05, d / 2 - .05)
    n = 8 if P.near else 4
    e = lambda x: d / 2 - .16 * (2 * x / w) ** 2
    o = [(-w / 2 + w * i / n, e(-w / 2 + w * i / n)) for i in range(n + 1)] + [(w / 2 - w * i / n, -e(w / 2 - w * i / n)) for i in range(n + 1)]
    P.ext(wood, o, .70, .74, "y")
    P.ext(shade(wood, .75), [(x * .985, z * .965) for x, z in o], .685, .70, "y", caps="0")
    for s in (-1, 1):
        x = s * w * .28
        P.box(shade(wood, .92), x - .03, x + .03, .03, .685, -.32, .32)
        P.box(metal, x - .045, x + .045, 0, .03, -.36, .36)
    P.box(shade(wood, .85), -w * .28, w * .28, .2, .5, -.015, .015, skip="lr")
    P.bev("charcoal", -.3, .3, .7405, .747, -.06, .06, .003, "tv")
    if P.near:
        P.box("aluminium", -.29, .29, .7472, .748, -.004, .004, only="t")


@part("table_coffee", "tables", tint=("wood",))
def table_coffee(P, wood="oak", w=1.1, d=.55):
    """Coffee table with a shelf below, a few magazines on it."""
    P.solid(-w / 2, w / 2, 0, .42, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, .385, .42, -d / 2, d / 2, .008, "tvb")
    P.feet(wood, -w / 2 + .05, w / 2 - .05, -d / 2 + .05, d / 2 - .05, .385, .022, .016, .015)
    P.box(wood, -w / 2 + .05, w / 2 - .05, .13, .15, -d / 2 + .05, d / 2 - .05)
    for i, c in enumerate(((168, 60, 48), (62, 88, 118), (214, 196, 150))):
        with P.at(-.2 + .012 * i, .15 + .008 * i, .02 * i, ry=6 * i - 4):
            P.box({"t": c, "": "paper"}, -.11, .11, 0, .008, -.14, .14)


@part("table_coffee_glass", "tables", tint=("metal",))
def table_coffee_glass(P, metal="chrome", w=1.0, d=1.0):
    """Square glass coffee table on a crossed steel base."""
    P.solid(-w / 2, w / 2, 0, .42, -d / 2, d / 2)
    P.bev("glass", -w / 2, w / 2, .405, .42, -d / 2, d / 2, .003, "tb")
    for s in (-1, 1):
        for t in (-1, 1):
            P.box(metal, s * (w / 2 - .08) - .012, s * (w / 2 - .08) + .012, 0, .405, t * (d / 2 - .08) - .012, t * (d / 2 - .08) + .012)
        P.box(metal, -w / 2 + .09, w / 2 - .09, .38, .404, s * (d / 2 - .08) - .012, s * (d / 2 - .08) + .012, skip="lr")
        P.box(metal, s * (w / 2 - .08) - .012, s * (w / 2 - .08) + .012, .02, .044, -d / 2 + .09, d / 2 - .09, skip="fk")


@part("table_side", "tables", tint=("wood",))
def table_side(P, wood="mahogany", r=.24):
    """Small round side table on a tripod."""
    P.solid(-.18, .18, 0, .58, -.18, .18)
    P.lathe(wood, [(.05, .54), (r, .555), (r + .004, .575), (r - .012, .58), (r - .016, .574), (0, .574)], n=16)
    P.lathe(wood, [(.03, .16), (.035, .2), (.018, .26), (.026, .38), (.016, .48), (.05, .54)], n=8)
    for a in (0, 120, 240):
        with P.at(ry=a):
            P.tube(wood, [(0, .21, .015), (0, .16, .10), (0, .05, .18), (0, .014, .235)], [.018, .017, .014, .013], 5)


@part("table_console", "tables", mount="wall", tint=("wood",))
def table_console(P, wood="mahogany", w=1.1, d=.36):
    """Narrow hall table with two drawers."""
    P.solid(-w / 2, w / 2, 0, .8, 0, d)
    P.bev(wood, -w / 2, w / 2, .775, .80, .005, d, .008, "tb")
    P.box(wood, -w / 2 + .04, w / 2 - .04, .65, .775, .02, d - .03)
    drawers(P, shade(wood, 1.06), -w / 2 + .06, -.01, .66, .768, d - .03, 1)
    drawers(P, shade(wood, 1.06), .01, w / 2 - .06, .66, .768, d - .03, 1)
    for x in (-w / 2 + .06, w / 2 - .06):
        for z in (.04, d - .05):
            P.leg(wood, (x, 0, z), (x, .66, z), .011, .02)
    P.box(wood, -w / 2 + .06, w / 2 - .06, .16, .18, .03, d - .04)


@part("nightstand", "tables", mount="wall", tint=("wood",))
def nightstand(P, wood="walnut", w=.45, d=.38):
    """Bedside table: one drawer over an open shelf with a book."""
    P.solid(-w / 2, w / 2, 0, .58, 0, d)
    P.bev(wood, -w / 2 - .01, w / 2 + .01, .56, .585, .0, d + .01, .008, "tb")
    for s in (-1, 1):
        P.box(wood, s * w / 2 - (.02 if s > 0 else 0), s * w / 2 + (0 if s > 0 else .02), 0, .56, .01, d)
    P.box(wood, -w / 2 + .02, w / 2 - .02, .38, .56, .01, d - .012, skip="lr")
    P.box(wood, -w / 2 + .02, w / 2 - .02, .10, .12, .01, d - .01, skip="lr")
    P.box(shade(wood, .8), -w / 2 + .02, w / 2 - .02, .12, .38, .01, .02, only="f")
    drawers(P, shade(wood, 1.06), -w / 2 + .024, w / 2 - .024, .39, .55, d - .012, 1)
    P.box({"t": (62, 88, 118), "": "paper"}, -.12, .05, .12, .15, .08, .30)


@part("table_folding", "tables", tint=("top",))
def table_folding(P, top="pale", metal="smoke", w=1.83, d=.76):
    """Folding table for events."""
    P.solid(-w / 2, w / 2, 0, .74, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, .70, .74, -d / 2, d / 2, .012, "tv")
    for s in (-1, 1):
        x = s * (w / 2 - .18)
        P.tube(metal, [(x, .0, -d / 2 + .06), (x, .69, -d / 2 + .06)], .013, 5)
        P.tube(metal, [(x, .0, d / 2 - .06), (x, .69, d / 2 - .06)], .013, 5)
        for y in (.09, .6):
            P.tube(metal, [(x, y, -d / 2 + .06), (x, y, d / 2 - .06)], .011, 5, caps=False)
        P.tube(metal, [(x, .42, 0), (s * .3, .69, 0)], .009, 5)
        P.tube(metal, [(x, .42, -d / 2 + .06), (x, .42, d / 2 - .06)], .009, 5, caps=False)


@part("workbench", "tables", tint=("top",))
def workbench(P, top="maple", body="slate_blue", w=1.8, d=.75):
    """Heavy workshop bench with a vice, a shelf and tool drawers."""
    P.solid(-w / 2, w / 2, 0, .9, -d / 2, d / 2)
    for i in range(3):
        z = -d / 2 + d * i / 3
        P.bev(shade(top, 1 - .05 * (i % 2)), -w / 2, w / 2, .84, .90, z, z + d / 3 - .002, .004, "t")
    for x in (-w / 2 + .1, w / 2 - .1):
        for z in (-d / 2 + .07, d / 2 - .07):
            P.box(body, x - .035, x + .035, 0, .84, z - .035, z + .035, skip="t")
    P.box(body, -w / 2 + .06, w / 2 - .06, .77, .84, d / 2 - .07, d / 2 - .04)
    P.box(body, -w / 2 + .06, w / 2 - .06, .2, .23, -d / 2 + .06, d / 2 - .06)
    P.box(body, w / 2 - .56, w / 2 - .13, .45, .84, -d / 2 + .1, d / 2 - .05)
    drawers(P, shade(body, 1.1), w / 2 - .555, w / 2 - .135, .46, .835, d / 2 - .05, 3, "chrome", "bar")
    x = -w / 2 + .35
    P.bev("smoke", x - .08, x + .08, .90, .94, d / 2 - .2, d / 2 - .02, .01, "tv")
    P.bev("slate_blue", x - .07, x + .07, .94, 1.04, d / 2 - .13, d / 2 - .07, .01, "tv")
    P.bev("slate_blue", x - .07, x + .07, .94, 1.04, d / 2 - .03, d / 2 + .03, .01, "tv")
    P.cyl("steel", x, .97, d / 2 + .03, .014, .1, 6, axis="z")
    P.tube("steel", [(x - .1, .97, d / 2 + .11), (x + .1, .97, d / 2 + .11)], .007, 5)


@part("table_high", "tables", tint=("wood",))
def table_high(P, wood="oak", metal="iron", w=1.8, d=.6):
    """High bar table with a foot rail."""
    P.solid(-w / 2, w / 2, 0, 1.06, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, 1.015, 1.06, -d / 2, d / 2, .008, "tvb")
    for s in (-1, 1):
        for z in (-d / 2 + .06, d / 2 - .06):
            P.box(metal, s * (w / 2 - .08) - .02, s * (w / 2 - .08) + .02, 0, 1.015, z - .02, z + .02, skip="t")
        P.box(metal, s * (w / 2 - .08) - .015, s * (w / 2 - .08) + .015, .26, .29, -d / 2 + .08, d / 2 - .08)
    P.box(metal, -w / 2 + .08, w / 2 - .08, .26, .29, -.015, .015, skip="lr")


parts = family(__name__)
