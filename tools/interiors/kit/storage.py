"""Bookcases, library ranges, cabinets, wardrobes, lockers, shelves and coat racks."""
import math

from ._draw import MATERIALS, arc, col, family, mix, part, rng, shade
from .tables import drawers


def _case(P, wood, x0, x1, y0, y1, d, shelves, t=.022, back=True, z0=.006, plinth=.08, top=True):
    """The carcass of a bookcase: sides, top, shelves at the given heights, a back."""
    for a in (x0, x1 - t):
        P.box(wood, a, a + t, y0, y1, z0, d)
    if top:
        P.box(wood, x0 + t, x1 - t, y1 - t, y1, z0, d, skip="lr")
    for y in shelves:
        P.box(wood, x0 + t, x1 - t, y - t, y, z0 + .005, d - .004, skip="lrk")
    if plinth:
        P.box(wood, x0 + t, x1 - t, y0, y0 + plinth, d - .03, d - .012, only="f")
    if back:
        P.box(shade(wood, .8), x0 + t, x1 - t, y0, y1 - t, z0, z0 + .005, only="f")
        P.box(wood, x0, x1, y0, y1, z0, z0 + .005, only="k")


@part("bookcase_tall", "storage", mount="wall", tint=("wood",), w=.9, h=2.05, rows=6)
@part("bookcase_low", "storage", mount="wall", tint=("wood",), w=.9, h=1.05, rows=3)
@part("bookcase_wide", "storage", mount="wall", tint=("wood",), w=1.2, h=1.8, rows=5)
def bookcase_tall(P, wood="walnut", w=.9, h=2.05, d=.30, rows=6):
    """Bookcase with a small cornice, full of books, a few laid flat."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    pitch = (h - .10 - .03) / rows
    ys = [.10 + pitch * i for i in range(rows)]
    _case(P, wood, -w / 2, w / 2, 0, h, d, ys)
    P.run(wood, [(d, h - .05), (d + .012, h - .035), (d + .014, h - .02), (d + .03, h + .004), (d + .03, h + .016), (0, h + .016)], -w / 2 - .02, w / 2 + .02, "01", back=.0)
    R = rng("case", w, h)
    for i, y in enumerate(ys):
        a, b = -w / 2 + .026, w / 2 - .026
        full = R.uniform(.62, 1.0)
        P.books(a, b, y, .02, d - .035, pitch - .03, f"{w}{h}{i}", full, wide=(.022, .05))
        x = a + (b - a) * full + .02
        if P.near and b - x > .15:
            for k in range(R.randint(1, 4)):                 # a few lying flat
                c = R.choice(((120, 38, 36), (38, 58, 88), (166, 142, 98), (62, 90, 104)))
                P.box({"": "paper", "f": c, "t": shade(c, .95)}, x, min(b, x + .16), y + .028 * k, y + .028 * (k + 1) - .002, .06, d - .05 - .008 * k)


@part("bookcase_built", "storage", mount="wall", tint=("wood",))
def bookcase_built(P, wood="white", w=1.1, h=2.4):
    """Built-in bookcase: cupboards below, open shelves above, a moulded cornice."""
    P.solid(-w / 2, w / 2, 0, h, 0, .42)
    P.box(wood, -w / 2, w / 2, 0, .86, 0, .40)
    P.box(wood, -w / 2, w / 2, 0, .10, .40, .412)
    P.bev(wood, -w / 2 - .01, w / 2 + .01, .86, .89, 0, .43, .008, "tb")
    for s in (-1, 1):
        a, b = sorted((s * .006, s * (w / 2 - .04)))
        with P.at(0, 0, .40):
            P.box(wood, a, b, .12, .84, 0, .018, only="lrtb")
            P.panel(wood, a, b, .12, .84, .018, .06)
        P.knob("brass", s * .05, .6, .418)
    ys = [.89 + .36 * i for i in range(4)]
    _case(P, wood, -w / 2, w / 2, .89, h - .08, .28, ys[1:], plinth=0, z0=.0)
    for x in (-w / 2, w / 2 - .055):
        P.box(wood, x, x + .055, .89, h - .08, .28, .295)
    P.box(wood, -w / 2, w / 2, h - .16, h - .08, .28, .295)
    P.run(wood, [(.295, h - .12), (.31, h - .10), (.315, h - .08), (.34, h - .05), (.37, h - .02), (.37, h)], -w / 2, w / 2, "01")
    P.box(wood, -w / 2, w / 2, h - .08, h, 0, .295, only="lr")
    for i, y in enumerate(ys):
        P.books(-w / 2 + .03, w / 2 - .03, y, .02, .25, .31, f"built{i}", (.9, .7, 1, .55)[i], wide=(.022, .05))


def _range(P, metal, w, h, d, side, end, key):
    """One face of a library range: shelves of books in a steel frame, z from 0 to side * d."""
    n = 6
    with P.at(ry=0 if side > 0 else 180):
        for i in range(n):
            y = .10 + (h - .16) * i / n
            P.box(metal, -w / 2 + .01, w / 2 - .01, y - .02, y, .01, d, skip="k")
            P.books(-w / 2 + .02, w / 2 - .02, y, .02, d - .03, (h - .16) / n - .035, f"{key}{i}", rng(key, i).uniform(.72, 1.0), wide=(.034, .07), sets=.45)
            if P.near:                                   # a label holder on the shelf's edge
                P.box("paper", -.04, .04, y - .017, y - .003, d, d + .001, only="f")
        P.box(metal, -w / 2 + .01, w / 2 - .01, 0, .08, d - .03, d - .02, only="f")


@part("stack_double", "storage", tint=("panel", "metal"))
def stack_double(P, panel="oak", metal="beige/plain", w=1.8, h=2.2, d=.27):
    """Double-sided library range 1.8 m long, wooden end panels with a card holder: set them end to end."""
    P.solid(-w / 2, w / 2, 0, h, -d - .01, d + .01)
    for s in (1, -1):
        for k in (0, 1):
            with P.at((k - .5) * w / 2 * 1.0, 0, 0):
                _range(P, metal, w / 2, h, d, s, True, f"stack{s}{k}")
    P.box(metal, -w / 2, w / 2, .08, h - .03, -.006, .006, only="fk")
    for x in (-w / 2 + .012, 0, w / 2 - .012):
        P.box(metal, x - .012, x + .012, 0, h, -.03, .03, skip="b")
    P.box(metal, -w / 2, w / 2, h - .025, h, -d, d)
    for s in (-1, 1):
        a, b = sorted((s * w / 2, s * (w / 2 + .022)))
        P.box(panel, a, b, 0, h + .02, -d - .015, d + .015)
        with P.at(s * (w / 2 + .022), 0, 0, ry=90 * s):
            P.box("brass", -.09, .09, 1.5, 1.62, 0, .006, only="flrtb")
            P.box("paper", -.078, .078, 1.512, 1.608, .006, .0075, only="f")
            if P.near:
                for k in range(3):
                    P.box("charcoal", -.055, .055 - .02 * k, 1.585 - .026 * k, 1.593 - .026 * k, .0075, .0082, only="f")


@part("stack_single", "storage", mount="wall", tint=("metal",))
def stack_single(P, metal="beige/plain", w=.9, h=2.2, d=.27):
    """Library shelving for a wall, 0.9 m long."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    with P.at(0, 0, .012):
        _range(P, metal, w, h, d, 1, False, "single")
    P.box(metal, -w / 2, w / 2, .0, h, .004, .012, only="f")
    P.box(metal, -w / 2, w / 2, h - .025, h, .004, d)
    for x in (-w / 2 + .01, w / 2 - .01):
        P.box(metal, x - .01, x + .01, 0, h - .025, .01, .06)


@part("magazine_rack", "storage", mount="wall", tint=("wood",))
def magazine_rack(P, wood="oak", w=.95, h=1.6):
    """Sloping rack of magazines and newspapers."""
    P.solid(-w / 2, w / 2, 0, h, 0, .36)
    for x in (-w / 2, w / 2 - .02):
        P.ext(wood, [(0, 0), (.36, 0), (.36, .12), (.16, h), (0, h)], x, x + .02, "x")
    P.box(wood, -w / 2 + .02, w / 2 - .02, .0, h, 0, .018, only="fk")
    R = rng("mags")
    n = 5
    for i in range(n):
        y = .10 + .29 * i
        z = .36 - .20 * y / h
        dz = .20 * .27 / h
        P.poly(shade(wood, .9), [(-w / 2 + .02, y, z - .03), (w / 2 - .02, y, z - .03), (w / 2 - .02, y + .27, z - .03 - dz - .03), (-w / 2 + .02, y + .27, z - .03 - dz - .03)])
        P.box(wood, -w / 2 + .02, w / 2 - .02, y - .012, y, z - .09, z + .012, skip="lr")
        P.box(wood, -w / 2 + .02, w / 2 - .02, y, y + .035, z, z + .012, skip="lrb")
        for k in range(4):
            x = -w / 2 + .045 + .22 * k
            c = R.choice(((178, 62, 50), (52, 84, 120), (228, 214, 180), (86, 120, 92), (206, 156, 70), (60, 60, 66), (150, 100, 130)))
            g = lambda u, v, e: (x + u, y + .004 + v, z - .024 - dz * v / .27 - .11 * v + e)
            P.poly(c, [g(0, 0, .0), g(.2, 0, .0), g(.2, .255, .0), g(0, .255, .0)])
            if P.near:
                P.poly(shade(c, 1.5), [g(.015, .2, .0012), g(.185, .2, .0012), g(.185, .24, .0012), g(.015, .24, .0012)])
                P.poly(shade(c, .6), [g(.03, .06, .0012), g(.17, .06, .0012), g(.17, .17, .0012), g(.03, .17, .0012)])


@part("cabinet_file", "storage", mount="wall", tint=("paint",))
def cabinet_file(P, paint="grey", w=.46, h=1.32, d=.62):
    """Four-drawer filing cabinet with label holders."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(paint, -w / 2, w / 2, 0, h, .01, d - .02)
    for i in range(4):
        y0, y1 = .05 + .31 * i, .05 + .31 * (i + 1) - .012
        P.bev(shade(paint, 1.05), -w / 2 + .012, w / 2 - .012, y0, y1, d - .02, d, .006, "tvb", skip="k")
        if P.near:
            P.box("chrome", -.045, .045, y1 - .075, y1 - .035, d, d + .004, only="flrtb")
            P.box("paper", -.038, .038, y1 - .07, y1 - .04, d + .004, d + .005, only="f")
            P.box("chrome", -.06, .06, y1 - .125, y1 - .105, d, d + .022)
        P.box("black", w / 2 - .06, w / 2 - .05, y1 - .06, y1 - .05, d, d + .002, only="f") if P.near else None


@part("cabinet_lateral", "storage", mount="wall", tint=("paint",))
def cabinet_lateral(P, paint="pale", w=.9, h=1.0, d=.46):
    """Wide low filing cabinet."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(paint, -w / 2, w / 2, .05, h - .025, .01, d - .02)
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .05, .03, d - .05)
    P.box("oak_light", -w / 2 - .005, w / 2 + .005, h - .025, h, .005, d + .005)
    drawers(P, shade(paint, 1.05), -w / 2 + .01, w / 2 - .01, .06, h - .035, d - .02, 3, "charcoal", "bar")


@part("cabinet_steel", "storage", mount="wall", tint=("paint",))
def cabinet_steel(P, paint="smoke", w=.9, h=1.83, d=.46):
    """Two-door steel cupboard."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(paint, -w / 2, w / 2, 0, h, .01, d - .018)
    for s in (-1, 1):
        a, b = sorted((s * .003, s * (w / 2 - .012)))
        P.bev(shade(paint, 1.06), a, b, .06, h - .02, d - .018, d, .005, "tvb", skip="k")
    P.box("black", .02, .05, .92, 1.08, d, d + .006, only="flrtb")
    P.tube("chrome", [(.035, 1.0, d + .004), (.035, 1.0, d + .03), (.035, .92, d + .034)], .007, 5)
    if P.near:
        for s in (-1, 1):
            for i in range(5):
                P.box(shade(paint, .6), s * w / 4 - .07, s * w / 4 + .07, h - .17 + .018 * i, h - .163 + .018 * i, d, d + .001, only="f")


@part("wardrobe", "storage", mount="wall", tint=("wood",))
def wardrobe(P, wood="walnut", w=1.15, h=2.0, d=.58):
    """Freestanding wardrobe: two panelled doors, a drawer below, a cornice."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(wood, -w / 2, w / 2, .06, h - .06, .01, d - .02)
    P.bev(wood, -w / 2 - .015, w / 2 + .015, 0, .09, .0, d + .005, .012, "t")
    P.run(wood, [(d - .02, h - .10), (d, h - .08), (d + .005, h - .05), (d + .035, h - .015), (d + .035, h), (0, h)], -w / 2 - .03, w / 2 + .03, "01")
    drawers(P, shade(wood, 1.05), -w / 2 + .03, w / 2 - .03, .11, .36, d - .02, 1)
    for s in (-1, 1):
        a, b = sorted((s * .003, s * (w / 2 - .03)))
        P.box(wood, a, b, .38, h - .12, d - .02, d, only="lrtb")
        with P.at(0, 0, d):
            P.panel(wood, a, b, .38, 1.0, 0, (.07, .07, .035))
            P.panel(wood, a, b, 1.0, h - .12, 0, (.07, .035, .07))
        P.knob("brass", s * .04, 1.0, d)


@part("wardrobe_dorm", "storage", mount="wall", tint=("wood",))
def wardrobe_dorm(P, wood="oak_light", w=.95, h=1.95, d=.6):
    """Residence-hall wardrobe: one door, an open side with hanging clothes, drawers."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    for x in (-w / 2, -.02, w / 2 - .022):
        P.box(wood, x, x + .022, 0, h, .01, d)
    P.box(wood, -w / 2, w / 2, h, h + .025, .0, d + .01)
    P.box(shade(wood, .8), -w / 2 + .022, w / 2 - .022, .0, h, .01, .016, only="f")
    P.box(wood, -w / 2 + .022, -.02, .06, .08, .016, d - .01, skip="lr")
    P.box(wood, .002, w / 2 - .022, .62, .64, .016, d - .02, skip="lr")
    drawers(P, shade(wood, 1.06), .004, w / 2 - .024, .06, .62, d - .02, 3, "charcoal", "bar")
    P.box(shade(wood, 1.04), .0, w / 2 - .002, .645, h - .005, d - .002, d + .018)
    P.pull("charcoal", .04, 1.25, d + .018, .14, up=True)
    clothes(P, -w / 2 + .05, -.05, 1.72, .32, "dorm", 7)


def clothes(P, x0, x1, y, z, key, n, metal="chrome", lengths=(.62, .95), swing=.23):
    """A rail with clothes on hangers, seen end on: shoulders, sleeves, hems of different lengths."""
    R = rng("clothes", key)
    P.tube(metal, [(x0 - .02, y, z), (x1 + .02, y, z)], .012, 6)
    cs = ["navy", "linen", "red", "forest", "cloth", "mustard", "teal", "charcoal", "plum", "white", "burgundy", "blue"]
    n = n if P.near else max(3, n // 2)
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .5) / n
        c, L, w = shade(R.choice(cs), R.choice((.85, 1.0))), R.uniform(*lengths), R.uniform(.02, .03)
        if not P.near:
            w *= 1.8
        s = swing * R.uniform(.92, 1.05)
        o = [(z - s, y - .13), (z - s - .02, y - .5), (z - s + .05, y - .5), (z - s + .055, y - .06 - L), (z + s - .055, y - .06 - L), (z + s - .05, y - .5), (z + s + .02, y - .5), (z + s, y - .13), (z + .05, y - .055), (z - .05, y - .055)]
        if not P.near:
            o = [o[k] for k in (0, 3, 4, 7, 8, 9)]
        P.ext(c, o, x - w, x + w, "x", skip=() if P.near else (1,))
        if P.near:
            P.tube(metal, [(x, y - .06, z), (x, y - .01, z), (x, y + .016, z + .006), (x, y + .014, z - .014)], .0025, 3)


@part("dresser", "storage", mount="wall", tint=("wood",), mirror=False)
@part("dresser_mirror", "storage", mount="wall", tint=("wood",), mirror=True)
def dresser(P, wood="cherry", w=1.2, h=.86, d=.47, mirror=False):
    """Chest of six drawers on a plinth, with or without a mirror."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(wood, -w / 2, w / 2, .05, h - .03, .01, d - .018)
    P.bev(wood, -w / 2 - .012, w / 2 + .012, 0, .08, .0, d, .012, "t")
    P.bev(wood, -w / 2 - .018, w / 2 + .018, h - .03, h, .0, d + .015, .01, "tb")
    for s in (-1, 1):
        a, b = sorted((s * .008, s * (w / 2 - .02)))
        drawers(P, shade(wood, 1.05), a, b, .1, h - .04, d - .018, 3, heights=(1.25, 1.1, 1))
    if mirror:
        for s in (-1, 1):
            P.bev(wood, s * .44 - .018, s * .44 + .018, h, h + .82, .04, .075, .006, "tv")
        P.box(wood, -.40, .40, h + .10, h + .86, .035, .06)
        with P.at(0, 0, .06):
            P.panel(wood, -.40, .40, h + .10, h + .86, .018, .05, .012, .012, c2="mirror")


@part("chest_drawers", "storage", mount="wall", tint=("wood",))
def chest_drawers(P, wood="oak_light", w=.8, h=1.15, d=.47):
    """Tall chest of five drawers."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(wood, -w / 2, w / 2, .06, h - .025, .01, d - .018)
    P.feet(wood, -w / 2 + .03, w / 2 - .03, .04, d - .05, .06, .025, .018)
    P.bev(wood, -w / 2 - .01, w / 2 + .01, h - .025, h, .0, d + .01, .008, "tb")
    drawers(P, shade(wood, 1.06), -w / 2 + .015, w / 2 - .015, .07, h - .03, d - .018, 5, "charcoal", "bar", heights=(1.2, 1.2, 1.1, 1, .8))


@part("credenza", "storage", mount="wall", tint=("wood",))
def credenza(P, wood="walnut", w=1.7, h=.72, d=.46):
    """Long low sideboard with sliding doors and drawers in the middle."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.bev(wood, -w / 2, w / 2, .17, h, .005, d - .012, .006, "tvb")
    P.feet(wood, -w / 2 + .14, w / 2 - .14, .09, d - .1, .17, .018, .012, .03)
    for a, b in ((-w / 2 + .02, -w / 6), (w / 6, w / 2 - .02)):
        P.box(shade(wood, 1.05), a, b, .19, h - .02, d - .012, d + .002, skip="k")
        n = 14 if P.near else 0
        for i in range(n):                                 # reeded doors
            x = a + (b - a) * (i + .5) / n
            P.box(shade(wood, .7), x - .002, x + .002, .2, h - .03, d + .002, d + .0028, only="f")
    drawers(P, shade(wood, 1.05), -w / 6 + .004, w / 6 - .004, .19, h - .02, d - .012, 3, "brass", "cup")


@part("cabinet_glass", "storage", mount="wall", tint=("wood",))
def cabinet_glass(P, wood="mahogany", w=1.0, h=2.0, d=.42):
    """Glazed cabinet with china on its shelves, cupboards below."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(wood, -w / 2, w / 2, 0, .8, .01, d - .018)
    P.bev(wood, -w / 2 - .015, w / 2 + .015, .8, .83, .0, d + .01, .009, "tb")
    ys = [1.18, 1.52]
    _case(P, wood, -w / 2 + .02, w / 2 - .02, .83, h - .06, d - .08, ys, plinth=0)
    P.run(wood, [(d - .08, h - .09), (d - .06, h - .06), (d - .02, h - .01), (d - .02, h + .01), (0, h + .01)], -w / 2 - .02, w / 2 + .02, "01")
    for s in (-1, 1):
        a, b = sorted((s * .004, s * (w / 2 - .015)))
        P.box(wood, a, b, .06, .78, d - .018, d, only="lrtb")
        with P.at(0, 0, d):
            P.panel(wood, a, b, .06, .78, 0, .06)
        P.knob("brass", s * .04, .55, d)
        a, b = sorted((s * .004, s * (w / 2 - .03)))
        z = d - .08
        for x0, x1, y0, y1 in ((a, a + .04, .84, h - .1), (b - .04, b, .84, h - .1), (a + .04, b - .04, .84, .88), (a + .04, b - .04, h - .14, h - .1)):
            P.box(wood, x0, x1, y0, y1, z, z + .02)
        P.poly("glass", [(a + .04, .88, z + .008), (b - .04, .88, z + .008), (b - .04, h - .14, z + .008), (a + .04, h - .14, z + .008)], two=False)
        P.knob("brass", s * .025, 1.25, z + .02)
    R = rng("china")
    for y in [.83] + ys:
        for i in range(5):
            x = -w / 2 + .12 + .185 * i
            k = R.random()
            if k < .5:                                    # plates standing against the back
                P.lathe(["porcelain", "blue/plain", "porcelain"], [(.11, .0), (.10, .008), (.075, .004), (0, .0)], x, y + .12, .06, "z", 12)
            else:
                P.lathe("porcelain", [(.02, 0), (.045, .03), (.05, .09), (.036, .13), (.04, .15)] if k < .8 else [(.03, 0), (.035, .05), (.045, .08)], x, y, .2, n=8, caps="1")


@part("cubbies", "storage", mount="wall", tint=("wood",))
def cubbies(P, wood="ply", w=1.2, h=1.2, d=.34, nx=4, ny=4):
    """Pigeonholes with a few bags, shoes and boxes in them."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    t = .018
    _case(P, wood, -w / 2, w / 2, 0, h, d, [h * i / ny + t / 2 for i in range(1, ny)], t=t, plinth=0, z0=.014)
    P.box(wood, -w / 2 + t, w / 2 - t, 0, .02, .01, d - .004, only="tf")
    for i in range(1, nx):
        x = -w / 2 + w * i / nx
        P.box(wood, x - t / 2, x + t / 2, .02, h - t, .019, d - .005, skip="tbk")
    R = rng("cubby")
    for i in range(nx):
        for j in range(ny):
            x, y = -w / 2 + w * (i + .5) / nx, h * j / ny + (.02 if j == 0 else t / 2)
            k = R.random()
            if k < .25:
                P.bev(R.choice(("navy", "red", "forest", "charcoal", "mustard")), x - .10, x + .10, y, y + .2, .06, d - .04, .03, "tv")
            elif k < .45:
                P.box(R.choice(("cork", "pale", "teal", "beige")), x - .11, x + .11, y, y + .14, .05, d - .03)
            elif k < .6:
                P.books(x - .12, x + .05, y, .05, d - .06, .24, f"cub{i}{j}", 1)


@part("shelf_wall", "storage", mount="wall", tint=("wood",))
def shelf_wall(P, wood="oak", w=.9, d=.22):
    """One wall shelf on brackets with books, a pot and a frame; its board is at y = 0."""
    P.bev(wood, -w / 2, w / 2, -.028, .0, .002, d, .004, "tvb", skip="k")
    for x in (-w * .33, w * .33):
        P.ext("iron", [(0, -.18), (.012, -.18), (.012, -.05), (d * .8, -.036), (d * .8, -.028), (0, -.028)], x - .01, x + .01, "x")
    P.books(-w / 2 + .03, .02, 0, .02, d - .03, .25, "shelf", 1)
    P.lathe(["terracotta", "terracotta", "terracotta", "soil"], [(.035, 0), (.048, .075), (.052, .075), (.052, .09), (0, .085)], w * .2, 0, d * .5, n=8)
    leaves(P, w * .2, .085, d * .5, .1, "shelf", 9)
    with P.at(w * .38, 0, .06, rx=-10):
        P.box("black", -.055, .055, 0, .15, -.005, .005)
        P.box("paper", -.045, .045, .01, .14, .005, .0062, only="f")
        P.box("slate_blue", -.028, .028, .03, .12, .0062, .0074, only="f")


def leaves(P, x, y, z, size, key, n, c="leaf"):
    """A tuft of leaves from one point."""
    R = rng("leaves", key)
    if not P.near:
        n = max(3, n // 3)
    for i in range(n):
        a, e = 360 * i / n + R.uniform(-25, 25), R.uniform(25, 70)
        L, w = size * R.uniform(.8, 1.3) * (1 if P.near else 1.3), size * R.uniform(.16, .24) * (1 if P.near else 2)
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        h, r = math.sin(math.radians(e)), math.cos(math.radians(e))
        f = lambda t, s, up: (x + ca * r * L * t - sa * s * w, y + h * L * t - .25 * L * t * t + up, z + sa * r * L * t + ca * s * w)
        cc = shade(c, R.choice((.8, .92, 1.0, 1.08)))
        P.poly(cc, [f(.05, 0, 0), f(.5, 1, .02 * L), f(1, 0, 0), f(.5, -1, .02 * L)][::-1], two=True)


@part("shelf_stock", "storage", tint=("metal",))
def shelf_stock(P, metal="steel", w=1.2, h=1.9, d=.46):
    """Open steel shelving with cartons, crates and tins."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    for x in (-w / 2 + .015, w / 2 - .015):
        for z in (-d / 2 + .015, d / 2 - .015):
            P.box(metal, x - .015, x + .015, 0, h, z - .015, z + .015)
    R = rng("stock")
    for i in range(5):
        y = .12 + .43 * i
        P.box(metal, -w / 2 + .005, w / 2 - .005, y - .03, y, -d / 2 + .005, d / 2 - .005)
        if i == 4:
            break
        x = -w / 2 + .05
        while x < w / 2 - .2:
            bw, bh, bd = R.uniform(.18, .38), R.uniform(.14, .33), R.uniform(.28, .4)
            bw = min(bw, w / 2 - .04 - x)
            c = R.choice(("cork", "cork", (176, 140, 98), "slate_blue", "pale"))
            P.box(c, x, x + bw, y, y + bh, -bd / 2, bd / 2)
            if P.near and c != "slate_blue":
                P.box(shade(c, 1.35), x + bw / 2 - .025, x + bw / 2 + .025, y, y + bh + .0012, -bd / 2 - .0012, bd / 2 + .0012, skip="lrb")
                P.box("paper", x + bw * .1, x + bw * .1 + .07, y + bh * .5, y + bh * .5 + .05, bd / 2, bd / 2 + .0012, only="f")
            x += bw + R.uniform(.01, .05)


@part("lockers", "storage", mount="wall", tint=("paint",), tiers=2)
@part("lockers_tall", "storage", mount="wall", tint=("paint",), tiers=1)
@part("lockers_box", "storage", mount="wall", tint=("paint",), tiers=5)
def lockers(P, paint="slate_blue", tiers=2, n=3, u=.305, h=1.83, d=.46):
    """Three steel lockers side by side on a base, with vents, number plates and handles."""
    w = n * u
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(paint, -w / 2, w / 2, .1, h, .01, d - .015)
    P.box("charcoal", -w / 2, w / 2, 0, .1, .01, d - .05)
    H = (h - .1) / tiers
    for i in range(n):
        for j in range(tiers):
            a, b, y0, y1 = -w / 2 + u * i + .006, -w / 2 + u * (i + 1) - .006, .1 + H * j + .008, .1 + H * (j + 1) - .008
            P.bev(shade(paint, 1.05), a, b, y0, y1, d - .015, d, .004, "tvb", skip="k")
            if not P.near:
                continue
            if tiers < 5:
                for k in range(4):
                    for y in (y1 - .07 - .02 * k,) + ((y0 + .07 + .02 * k,) if tiers == 1 else ()):
                        P.box(shade(paint, .5), a + .07, b - .07, y - .004, y + .004, d, d + .001, only="f")
            P.box("aluminium", (a + b) / 2 - .025, (a + b) / 2 + .025, y1 - (.17 if tiers < 5 else .05), y1 - (.15 if tiers < 5 else .03), d, d + .002, only="f")
            y = y0 + (y1 - y0) * (.55 if tiers < 5 else .4)
            P.box("chrome", b - .055, b - .025, y - .05, y + .05, d, d + .003, only="flrtb")
            P.box("charcoal", b - .048, b - .032, y - .03, y + .03, d + .003, d + .012)


@part("coat_stand", "storage", tint=("wood",))
def coat_stand(P, wood="walnut"):
    """Bentwood coat stand with a coat, a scarf and an umbrella."""
    P.solid(-.18, .18, 0, 1.8, -.18, .18)
    P.lathe(wood, [(.022, .1), (.02, 1.72), (.03, 1.75), (.018, 1.8), (.028, 1.84), (0, 1.88)], n=8)
    for a in range(0, 360, 90):
        with P.at(ry=a):
            P.tube(wood, [(0, .42, .02), (0, .30, .10), (0, .1, .20), (0, .012, .28)], [.012, .014, .014, .012], 5)
            P.tube(wood, [(0, 1.55, .02), (0, 1.60, .11), (0, 1.70, .17), (0, 1.76, .14)], .009, 5)
    P.tube(wood, [(.14 * math.cos(math.radians(a)), .42, .14 * math.sin(math.radians(a))) for a in range(0, 360, 30 if P.near else 60)], .008, 5, closed=True)
    c = "navy"
    with P.at(0, 0, .16, ry=8):
        P.sheet(c, [[(x * k, y, z) for x, z in ((-.2, -.06), (-.13, .05), (0, .08), (.13, .05), (.2, -.06))] for y, k in ((.75, 1.15), (1.1, 1.0), (1.45, .95), (1.58, .5), (1.66, .12))], thick=.05)
    P.tube("black", [(-.17, .03, .1), (-.15, .75, .08)], [.008, .03], 6)


@part("coat_hooks", "storage", mount="wall", tint=("wood",))
def coat_hooks(P, wood="oak", w=1.0):
    """Board of hooks at 1.65 m, with two coats and a bag."""
    P.bev(wood, -w / 2, w / 2, 1.6, 1.71, .0, .022, .006, "tvb", skip="k")
    for i in range(5):
        x = -w / 2 + w * (i + .5) / 5
        P.tube("iron", [(x, 1.69, .022), (x, 1.70, .06), (x, 1.73, .075)], .006, 5)
        P.tube("iron", [(x, 1.64, .022), (x, 1.62, .045), (x, 1.645, .06)], .006, 5)
    for i, c, L in ((0, "forest", .95), (3, "charcoal", .8)):
        x = -w / 2 + w * (i + .5) / 5
        P.sheet(c, [[(x + u * k, y, z) for u, z in ((-.19, .03), (-.12, .1), (0, .12), (.12, .1), (.19, .03))] for y, k in ((1.62 - L, 1.05), (1.3, 1.0), (1.5, .85), (1.62, .2))], two=True)
    x = -w / 2 + w * 2.5 / 5
    P.bev("tan", x - .13, x + .13, 1.05, 1.32, .03, .12, .02, "tvb")
    P.tube("tan", [(x - .09, 1.31, .075), (x - .02, 1.62, .06), (x + .02, 1.62, .06), (x + .09, 1.31, .075)], (.012, .006), caps=False)


@part("umbrella_stand", "storage", tint=("metal",))
def umbrella_stand(P, metal="brass"):
    """Umbrella stand with three umbrellas."""
    P.solid(-.12, .12, 0, .55, -.12, .12)
    P.lathe([metal, metal, metal, metal, metal, "black"], [(.11, 0), (.115, .02), (.105, .03), (.105, .5), (.115, .52), (.098, .52), (.098, .1)], n=10)
    for x, z, a, c in ((.03, .02, 8, "black"), (-.04, .03, -10, "burgundy/plain"), (.0, -.05, 4, "navy/plain")):
        with P.at(x, .08, z, rz=-a, rx=a):
            P.lathe([c, c, "steel"], [(.008, 0), (.032, .12), (.012, .62), (.006, .7)], n=6)
            P.tube("walnut", [(0, .68, 0), (0, .80, 0), (.015, .84, 0), (.045, .84, 0), (.055, .80, 0)], .008, 5)


@part("trunk", "storage", tint=("leather",))
def trunk(P, leather="leather", w=.9, h=.46, d=.5):
    """Travelling trunk with wooden ribs and brass corners."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box(leather, -w / 2, w / 2, 0, h - .002, -d / 2, d / 2)
    for y in (0, h * .62, h - .03):
        P.box("oak", -w / 2 - .008, w / 2 + .008, y, y + .03, -d / 2 - .008, d / 2 + .008)
    for x in (-w * .3, 0, w * .3):
        P.box("oak", x - .02, x + .02, .031, h + .011, -d / 2 - .006, d / 2 + .006)
    for x in (-w / 2, w / 2):
        for y in (0, h):
            P.box("brass", x - (.035 if x > 0 else .014), x + (.014 if x > 0 else .035), y - .035 if y else 0, y + .015 if y else .045, d / 2 - .035, d / 2 + .014)
    P.box("brass", -.035, .035, h * .52, h * .74, d / 2 + .006, d / 2 + .014)


@part("tv_bench", "storage", mount="wall", tint=("wood",))
def tv_bench(P, wood="oak", w=1.5, h=.48, d=.4):
    """Low cabinet for a television, with open middle shelves."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.bev(wood, -w / 2, w / 2, h - .025, h, .0, d, .005, "tb")
    P.box(wood, -w / 2, w / 2, .08, .10, .01, d - .005)
    P.box("black", -w / 2 + .05, w / 2 - .05, 0, .08, .05, d - .05)
    for x in (-w / 2, -w / 6 - .01, w / 6 - .01, w / 2 - .02):
        P.box(wood, x, x + .02, .10, h - .025, .01, d - .005)
    P.box(shade(wood, .75), -w / 2 + .02, w / 2 - .02, .1, h - .025, .01, .018, only="f")
    P.box(wood, -w / 6 + .01, w / 6 - .01, .27, .285, .018, d - .02, skip="lr")
    for s in (-1, 1):
        a, b = sorted((s * (w / 6 + .012), s * (w / 2 - .003)))
        P.bev(shade(wood, 1.06), a, b, .105, h - .03, d - .005, d + .013, .004, "tvb", skip="k")
        P.pull("charcoal", s * (w / 6 + .05), .28, d + .013, .1, up=True)
    P.box("black", -.17, .17, .285, .33, .06, .33)
    if P.near:
        P.box("sign_green", -.15, -.14, .305, .311, .33, .331, only="f")


parts = family(__name__)
