"""Doors, mouldings, panelling, columns, stairs and lifts.

The engine draws the rooms' own doors, skirtings and stairs (I.door, I.room(skirting=), I.stair).
These parts are for what stands apart from that: doors that are only looked at, panelled walls,
stairs of note, lift fronts. All of them take their sizes as parameters: draw them made to measure
with fit(I.mesh(r), "stair_flight", u, v, y, rot, steps=15, width=1.2), or with the functions here.
"""
import math

from ._draw import MATERIALS, arc, col, family, part, shade


# ---- mouldings: profiles of (z, y), z out of the wall ---------------------------------------------

SKIRTING = {
    "plain": [(.014, 0), (.014, .09), (.010, .10), (0, .10)],
    "tall": [(.02, 0), (.02, .14), (.016, .15), (.016, .16), (.010, .172), (.008, .19), (0, .19)],
    "rubber": [(.012, 0), (.006, .01), (.004, .1), (0, .1)],
}
CROWN = {      # y = 0 at the ceiling, going down
    "cove": [(0, -.07), (.006, -.07), (.012, -.045), (.028, -.022), (.052, -.008), (.075, -.006), (.075, 0)],
    "classic": [(0, -.16), (.012, -.16), (.012, -.145), (.03, -.13), (.035, -.10), (.05, -.095), (.05, -.08), (.08, -.05), (.12, -.03), (.13, -.028), (.13, 0)],
    "plain": [(0, -.07), (.055, -.012), (.055, 0)],
}
CASING = [(0, .012), (.012, .018), (.05, .018), (.056, .012), (.07, .014), (.078, .026), (.095, .026), (.095, 0)]     # (away from the opening, out)


@part("skirting", "mouldings", mount="wall", tint=("paint",), kind="tall")
@part("skirting_plain", "mouldings", mount="wall", tint=("paint",), kind="plain")
def skirting(P, paint="white", kind="tall", w=1.0):
    """A metre of skirting board."""
    P.run(paint, SKIRTING[kind], -w / 2, w / 2, "01")


@part("cornice", "mouldings", mount="wall", tint=("paint",), kind="classic")
@part("cornice_cove", "mouldings", mount="wall", tint=("paint",), kind="cove")
def cornice(P, paint="white", kind="classic", w=1.0, dentils=True):
    """A metre of cornice under the ceiling; y = 0 is the ceiling, the wall is z = 0."""
    P.run(paint, CROWN[kind], -w / 2, w / 2, "01")
    if dentils and kind == "classic" and P.near:
        n = round(w / .055)
        for i in range(n):
            x = -w / 2 + w * (i + .5) / n
            P.box(paint, x - .016, x + .016, -.128, -.098, .03, .052, skip="kt")


@part("wainscot", "mouldings", mount="wall", tint=("wood",), w=1.2, h=.95, n=2)
@part("panelling", "mouldings", mount="wall", tint=("wood",), w=1.2, h=2.3, n=2)
def wainscot(P, wood="oak_dark", w=1.2, h=.95, n=2):
    """Wooden panelling 1.2 m long: base, framed panels, cap rail. Full-height panelling has a frieze of small panels on top."""
    P.box(wood, -w / 2, w / 2, 0, h, 0, .018, only="lr")
    P.run(wood, [(.034, 0), (.034, .13), (.026, .145), (.018, .15)], -w / 2, w / 2, "01")
    P.run(wood, [(.018, h - .05), (.026, h - .045), (.03, h - .025), (.05, h - .015), (.05, h), (0, h)], -w / 2, w / 2, "01")
    rows = [(.15, h - .05)] if h < 1.4 else [(.15, h * .36), (h * .36, h * .82), (h * .82, h - .05)]
    for y0, y1 in rows:
        for i in range(n):
            a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            P.panel(wood, a, b, y0, y1, .018, (.045, .05, .05), .010, .018)


@part("column_round", "structure", tint=("stone",), r=.2, h=3.2)
def column_round(P, stone="limestone", r=.2, h=3.2, flutes=False):
    """Round column with a moulded base and a plain Tuscan capital."""
    P.solid(-r, r, 0, 2, -r, r)
    P.box(stone, -r * 1.4, r * 1.4, 0, r * .35, -r * 1.4, r * 1.4)
    b = r * .35
    P.lathe(stone, [(r * 1.38, b), (r * 1.4, b + r * .12), (r * 1.3, b + r * .24), (r * 1.12, b + r * .28), (r * 1.1, b + r * .36), (r, b + r * .46), (r, h * .35), (r * .87, h - r * .9), (r * .95, h - r * .85), (r * .95, h - r * .78), (r * .87, h - r * .74), (r * .87, h - r * .55), (r * 1.2, h - r * .3), (r * 1.22, h - r * .25)], n=20)
    P.box(stone, -r * 1.3, r * 1.3, h - r * .25, h, -r * 1.3, r * 1.3)


@part("column_square", "structure", tint=("stone",), a=.45, h=3.2)
def column_square(P, stone="white", a=.45, h=3.2):
    """Square pier with panelled faces, a base and a cap."""
    P.solid(-a / 2, a / 2, 0, 2, -a / 2, a / 2)
    for k in range(4):
        with P.at(ry=90 * k):
            P.panel(stone, -a / 2, a / 2, .18, h - .12, a / 2, (.06, .08, .06), .012, .014)
    for y0, y1, e in ((0, .16, .03), (.16, .18, .015), (h - .14, h - .12, .012), (h - .12, h - .06, .025), (h - .06, h, .05)):
        P.box(stone, -a / 2 - e, a / 2 + e, y0, y1, -a / 2 - e, a / 2 + e)


# ---- doors -----------------------------------------------------------------------------------------

def leaf(P, c, w, h, kind="six", z0=-.022, z1=.022, metal="brass", hinge=-1, x=0.0, sides=(1, -1)):
    """A door leaf standing between z0 and z1, seen from both sides, centred on x. kind: six, four, two,
    shaker (panels), flush, vision (narrow pane), half (upper half glazed), glass (stiles and one big pane), all."""
    a, b = x - w / 2, x + w / 2
    glazed = {"vision": [(b - .32 if hinge < 0 else a + .2, b - .2 if hinge < 0 else a + .32, .95, 1.75)], "half": [(a + .12, b - .12, .98, h - .14)], "glass": [(a + .11, b - .11, .26, h - .12)]}.get(kind, [])
    P.box(c, a, b, .008, h, z0, z1, only="lrtb")
    s, m = min(.11, w * .14), w * .055
    rows = {"six": ((.22, .78, 2), (.92, 1.50, 2), (1.60, h - .11, 2)), "four": ((.22, .82, 2), (.98, h - .11, 2)), "two": ((.22, .86, 1), (1.02, h - .11, 1)), "shaker": ((.2, h - .11, 1),)}.get(kind, ())
    for side in sides:
        with P.at(0, 0, 0, ry=0 if side > 0 else 180):
            lo, hi = (a, b) if side > 0 else (-b, -a)
            z = z1 if side > 0 else -z0
            if not rows and not glazed:
                P.box(c, lo, hi, .008, h, z - .01, z, only="f")
            elif glazed and len(sides) == 1 and kind == "vision":     # a shut door: a dark pane in a steel bead
                P.box(c, lo, hi, .008, h, z - .01, z, only="f")
                (x0, x1, y0, y1), = glazed
                P.panel(metal, x0 - .02, x1 + .02, y0 - .02, y1 + .02, z + .004, .02, .003, .002, c2="screen")
                P.box(metal, x0 - .02, x1 + .02, y0 - .02, y1 + .02, z, z + .004, skip="fk")
            elif glazed:
                for x0, x1, y0, y1 in glazed:
                    if side < 0:
                        x0, x1 = -x1, -x0
                    for q in ((lo, x0, .008, h), (x1, hi, .008, h), (x0, x1, .008, y0), (x0, x1, y1, h)):
                        P.box(c, *q, z - .01, z, only="f")
                    for q in ((x0, x0, y0, y1), (x1, x1, y0, y1)):
                        e = [(q[0], y0, z), (q[0], y0, 0), (q[0], y1, 0), (q[0], y1, z)]
                        P.poly(shade(c, .8), e if q[0] == x0 else e[::-1])
                    P.poly(shade(c, .9), [(x0, y0, z), (x1, y0, z), (x1, y0, 0), (x0, y0, 0)])
                    P.poly(shade(c, .7), [(x0, y1, 0), (x1, y1, 0), (x1, y1, z), (x0, y1, z)])
                    P.poly("glass", [(x0, y0, .002), (x1, y0, .002), (x1, y1, .002), (x0, y1, .002)])
                    if kind == "half" and P.near:
                        P.box(c, x0, x1, (y0 + y1) / 2 - .011, (y0 + y1) / 2 + .011, .0, z, skip="lrk")
                        P.box(c, (x0 + x1) / 2 - .011, (x0 + x1) / 2 + .011, y0, y1, .0, z - .001, skip="tbk")
                if kind == "half":
                    P.poly(shade(c, .93), [(lo + .13, .24, z + .0008), (hi - .13, .24, z + .0008), (hi - .13, .84, z + .0008), (lo + .13, .84, z + .0008)])
            else:                                          # panels between stiles and rails
                y = .008
                for y0, y1, n in rows:
                    P.box(c, lo, hi, y, y0, z - .01, z, only="f")
                    xs = [lo + s, hi - s] if n == 1 else [lo + s, (lo + hi) / 2 - m, (lo + hi) / 2 + m, hi - s]
                    e = [lo] + xs + [hi]
                    for i in range(0, len(e), 2):
                        P.box(c, e[i], e[i + 1], y0, y1, z - .01, z, only="f")
                    for i in range(0, len(xs), 2):
                        P.panel(c, xs[i], xs[i + 1], y0, y1, z, 0, .009, .014)
                        if P.near and kind != "shaker":     # the raised field
                            x0, x1 = xs[i] + .035, xs[i + 1] - .035
                            P.panel(c, x0, x1, y0 + .035, y1 - .035, z - .009, 0, -.005, .012)
                    y = y1
                P.box(c, lo, hi, y, h, z - .01, z, only="f")
            hx = (hi - .065) if (hinge < 0) == (side > 0) else (lo + .065)       # knob or lever on the free side
            k = -1 if hx > (lo + hi) / 2 else 1
            if not P.near:
                P.box(metal, hx - .03, hx + .03, .94, 1.0, z, z + .05)
            elif metal == "brass":
                P.lathe(metal, [(.026, 0), (.026, .004), (.012, .008), (.010, .025), (.026, .04), (.028, .052), (.016, .064), (0, .066)], hx, .96, z, "z", 10)
                P.box(metal, hx - .008, hx + .008, .84, .875, z, z + .0015, only="f")
            else:
                P.lathe(metal, [(.026, 0), (.026, .006), (.010, .008), (.010, .045)], hx, .98, z, "z", 10)
                P.tube(metal, [(hx, .98, z + .042), (hx + k * .115, .98, z + .042)], (.016, .012))
    if P.near:
        for y in (.25, h / 2, h - .25):                    # knuckles of the hinges
            P.cyl(metal, x + hinge * (w / 2 + .003), y - .045, z1 + .004, .007, .09, 6, caps="01")


def case(P, c, w, h, depth=.12, both=False, profile=CASING, z=0.0):
    """The lining and the moulded casing round a w x h opening, the wall's face at z, the lining going
    back `depth`; both: a casing on the far side too. The casing is mitred at the corners."""
    pr = profile if P.near else [profile[0], profile[3], profile[-2], profile[-1]]
    for side in (1, -1) if both else (1,):
        with P.at(0, 0, z if side > 0 else z - depth, ry=0 if side > 0 else 180):
            for (r0, o0), (r1, o1) in zip(pr, pr[1:]):
                P.poly(c, [(w / 2 + r0, 0, o0), (w / 2 + r1, 0, o1), (w / 2 + r1, h + r1, o1), (w / 2 + r0, h + r0, o0)])
                P.poly(c, [(-w / 2 - r1, 0, o1), (-w / 2 - r0, 0, o0), (-w / 2 - r0, h + r0, o0), (-w / 2 - r1, h + r1, o1)])
                P.poly(c, [(-w / 2 - r0, h + r0, o0), (w / 2 + r0, h + r0, o0), (w / 2 + r1, h + r1, o1), (-w / 2 - r1, h + r1, o1)])
    a, b, e = z - depth, z, pr[0][1]
    P.poly(shade(c, .95), [(-w / 2, 0, b + e), (-w / 2, 0, a - (e if both else 0)), (-w / 2, h, a - (e if both else 0)), (-w / 2, h, b + e)])
    P.poly(shade(c, .95), [(w / 2, 0, a - (e if both else 0)), (w / 2, 0, b + e), (w / 2, h, b + e), (w / 2, h, a - (e if both else 0))])
    P.poly(shade(c, .9), [(-w / 2, h, a - (e if both else 0)), (w / 2, h, a - (e if both else 0)), (w / 2, h, b + e), (-w / 2, h, b + e)])


@part("door_six_panel", "doors", mount="wall", tint=("paint", "frame"), kind="six")
@part("door_two_panel", "doors", mount="wall", tint=("paint", "frame"), kind="two", paint="oak_dark", frame="oak_dark")
@part("door_shaker", "doors", mount="wall", tint=("paint", "frame"), kind="shaker")
@part("door_half_glass", "doors", mount="wall", tint=("paint", "frame"), kind="half", paint="oak", frame="oak")
@part("door_flush", "doors", mount="wall", tint=("paint", "frame"), kind="flush", paint="maple", frame="smoke", metal="stainless")
@part("door_vision", "doors", mount="wall", tint=("paint", "frame"), kind="vision", paint="maple", frame="smoke", metal="stainless")
def door_shut(P, paint="white", frame="white", kind="six", metal="brass", w=.86, h=2.05):
    """A closed door in its casing, to set against a wall where nothing is behind it."""
    P.solid(-w / 2 - .1, w / 2 + .1, 0, 2, 0, .05)
    if kind in ("vision", "half"):
        P.box("charcoal", -w / 2, w / 2, 0, h, 0, .001, only="f")
    with P.at(0, 0, .028):
        leaf(P, paint, w - .006, h - .003, kind, -.026, .006, metal, sides=(1,))
    steel = metal == "stainless"
    pr = [(0, .042), (.05, .042), (.05, 0)] if steel else [(r, o + .026) if o else (r, 0) for r, o in CASING]
    if not P.near and not steel:
        pr = [pr[0], pr[3], pr[-2], pr[-1]]
    for (r0, o0), (r1, o1) in zip(pr, pr[1:]):
        P.poly(frame, [(w / 2 + r0, 0, o0), (w / 2 + r1, 0, o1), (w / 2 + r1, h + r1, o1), (w / 2 + r0, h + r0, o0)])
        P.poly(frame, [(-w / 2 - r1, 0, o1), (-w / 2 - r0, 0, o0), (-w / 2 - r0, h + r0, o0), (-w / 2 - r1, h + r1, o1)])
        P.poly(frame, [(-w / 2 - r0, h + r0, o0), (w / 2 + r0, h + r0, o0), (w / 2 + r1, h + r1, o1), (-w / 2 - r1, h + r1, o1)])
    o = pr[0][1]
    P.poly(shade(frame, .9), [(-w / 2, 0, o), (-w / 2, 0, .03), (-w / 2, h, .03), (-w / 2, h, o)])
    P.poly(shade(frame, .9), [(w / 2, 0, .03), (w / 2, 0, o), (w / 2, h, o), (w / 2, h, .03)])
    P.poly(shade(frame, .8), [(-w / 2, h, .03), (w / 2, h, .03), (w / 2, h, o), (-w / 2, h, o)])
    if steel:
        P.box("stainless", -w / 2 + .02, w / 2 - .02, .02, .24, .034, .0355, only="f")


@part("door_exit", "doors", mount="wall", tint=("paint", "frame"))
def door_exit(P, paint="grey", frame="smoke", w=1.8, h=2.1):
    """Pair of steel doors with push bars and narrow panes, closed."""
    P.solid(-w / 2 - .06, w / 2 + .06, 0, 2, 0, .06)
    P.box("charcoal", -w / 2, w / 2, 0, h, 0, .001, only="f")
    for s in (-1, 1):
        with P.at(s * w / 4, 0, .028):
            leaf(P, paint, w / 2 - .008, h - .003, "vision", -.026, .006, "stainless", hinge=s, sides=(1,))
            P.bev("stainless", -w / 4 + .07, w / 4 - .07, .96, 1.03, .03, .055, .008)
            for x in (-w / 4 + .07, w / 4 - .13):
                P.box("charcoal", x - .002, x + .062, .95, 1.04, .006, .06)
            P.box("stainless", -w / 4 + .02, w / 4 - .02, .02, .26, .006, .0075, only="f")
        P.box("smoke", s * w / 4 - .13, s * w / 4 + .13, h - .10, h - .04, .034, .08)
    for x0, x1, y0, y1 in ((-w / 2 - .055, -w / 2, 0, h + .055), (w / 2, w / 2 + .055, 0, h + .055), (-w / 2, w / 2, h, h + .055)):
        P.box(frame, x0, x1, y0, y1, 0, .06)


@part("door_glass_pair", "doors", mount="floor", tint=("metal",))
def door_glass_pair(P, metal="bronze", w=1.9, h=2.3):
    """Pair of glazed lobby doors in a metal frame with a transom light, standing free (an inner porch)."""
    P.solid(-w / 2 - .06, w / 2 + .06, 0, 2.6, -.06, .06)
    H = h + .5
    for x0, x1, y0, y1 in ((-w / 2 - .06, -w / 2, 0, H), (w / 2, w / 2 + .06, 0, H), (-w / 2, w / 2, h, h + .07), (-w / 2, w / 2, H - .06, H)):
        P.box(metal, x0, x1, y0, y1, -.055, .055)
    P.poly("glass", [(-w / 2, h + .07, 0), (w / 2, h + .07, 0), (w / 2, H - .06, 0), (-w / 2, H - .06, 0)], two=True)
    for s in (-1, 1):
        x0, x1 = sorted((s * .004, s * (w / 2 - .003)))
        for a, b, y0, y1 in ((x0, x0 + .05, .01, h - .005), (x1 - .05, x1, .01, h - .005), (x0 + .05, x1 - .05, .01, .22), (x0 + .05, x1 - .05, h - .075, h - .005)):
            P.box(metal, a, b, y0, y1, -.022, .022)
        P.poly("glass", [(x0 + .05, .22, 0), (x1 - .05, .22, 0), (x1 - .05, h - .075, 0), (x0 + .05, h - .075, 0)], two=True)
        for z in (-1, 1):
            P.tube("stainless", [(s * .075, .85, z * .022), (s * .075, .85, z * .07), (s * .075, 1.35, z * .07), (s * .075, 1.35, z * .022)], .011, 6, caps=False)


# ---- stairs ----------------------------------------------------------------------------------------

BALUSTER = [(.020, 0), (.020, .17), (.011, .19), (.022, .27), (.012, .44), (.010, .60), (.018, .66), (.018, 1.0)]


def baluster(P, c, x, y, z, h, style="turned"):
    """One baluster h high: turned wood, a square iron bar or a twisted one with a knop."""
    if style == "turned" and P.near:
        P.lathe(c, [(r, t * h) for r, t in BALUSTER], x, y, z, n=5)
    elif style == "turned":
        P.box(c, x - .016, x + .016, y, y + h, z - .016, z + .016, skip="tb")
    else:
        P.box(c, x - .008, x + .008, y, y + h, z - .008, z + .008, skip="tb")
        if style == "knop" and P.near:
            P.lathe(c, [(.008, 0), (.024, .02), (.026, .03), (.024, .04), (.008, .06)], x, y + h * .55, z, n=6)


def newel(P, c, x, y, z, h=1.1, a=.055, ball=True):
    """A square newel post with a sunk panel, a cap and a ball."""
    P.box(c, x - a, x + a, y, y + h - .10, z - a, z + a, skip="tb")
    P.bev(c, x - a - .012, x + a + .012, y, y + .16, z - a - .012, z + a + .012, .010, "t")
    if P.near:
        for k in range(4):
            with P.at(x, y, z, ry=90 * k):
                P.poly(shade(c, .82), [(-a * .55, .28, a + .0012), (a * .55, .28, a + .0012), (a * .55, h - .24, a + .0012), (-a * .55, h - .24, a + .0012)])
    P.bev(c, x - a - .02, x + a + .02, y + h - .10, y + h - .05, z - a - .02, z + a + .02, .012, "tb")
    if ball:
        P.lathe(c, [(a * .8, 0), (a * .45, .025), (a * .95, .07), (a * .95, .10), (a * .5, .14), (0, .15)], x, y + h - .05, z, n=10)


def rail(P, c, path, w=.06, h=.055):
    """A moulded wooden handrail along points (at the rail's top)."""
    P.tube(c, [(x, y - h / 2, z) for x, y, z in path], (w, h))
    P.tube(shade(c, .9), [(x, y - h - .004, z) for x, y, z in path], (w * .55, .016), caps=False) if P.near else None


@part("stair_flight", "stairs", tint=("tread", "paint"), steps=14)
@part("stair_flight_iron", "stairs", tint=("tread", "paint"), steps=14, tread="slate", paint="iron", wood="oak", style="knop", open_=False)
@part("stair_flight_steel", "stairs", tint=("tread", "paint"), steps=14, tread="smoke", paint="charcoal", wood="stainless", style="bar", open_=True)
def stair_flight(P, tread="oak", paint="white", wood="mahogany", steps=14, rise=.18, going=.27, width=1.0, sides="r", style="turned", runner=None, open_=False):
    """A straight flight going up away from you, its foot at z = 0: treads with nosings, risers, strings,
    balusters, a handrail and newels on the open sides ("l", "r" or both)."""
    H, L = steps * rise, steps * going
    P.solid(-width / 2, width / 2, 0, min(2, H), -L, 0)
    for i in range(steps):
        y, z = rise * (i + 1), -going * i
        P.bev(tread, -width / 2 - (.03 if "l" in sides else -.01), width / 2 + (.03 if "r" in sides else -.01), y - .032, y, z - going - .005, z + .028, .008, "t" if P.near else "", skip="k")
        if not open_:
            P.poly(paint, [(-width / 2, y - rise, z), (width / 2, y - rise, z), (width / 2, y - .032, z), (-width / 2, y - .032, z)])
        if runner:
            a = width * .36
            P.poly(runner, [(-a, y + .003, z + .03), (a, y + .003, z + .03), (a, y + .003, z - going + .004), (-a, y + .003, z - going + .004)])
            P.poly(shade(runner, .9), [(-a, y - rise + .003, z + .004), (a, y - rise + .003, z + .004), (a, y - .03, z + .031), (-a, y - .03, z + .031)])
            P.poly(runner, [(-a, y - .032, z + .031), (a, y - .032, z + .031), (a, y + .003, z + .031), (-a, y + .003, z + .031)])
    k = rise / going
    for s, n in ((-1, "l"), (1, "r")):                     # strings: cut to the steps on an open side
        x0, x1 = sorted((s * width / 2, s * (width / 2 - .035)))
        if n in sides and not open_:
            if P.near:
                for i in range(steps):                     # one piece a step, so that every piece is convex
                    z0, z1, y1 = -going * (i + 1), -going * i, rise * (i + 1) - .032
                    lo = lambda z: max(0, -z * k - .22)
                    q = [(z1, lo(z1)), (z1, y1), (z0, y1), (z0, lo(z0))]
                    P.shape(paint, [(-s * z, y) for z, y in q], lambda u, y: (s * width / 2, y, -s * u))
            else:
                P.shape(paint, [(-s * z, y) for z, y in ((0, 0), (0, rise), (-L, H), (-L, H - .3), (-.22 / k, 0))], lambda u, y: (s * width / 2, y, -s * u))
        else:
            q = [(.02, 0), (.02, rise + .04), (-L, H + .06 + .02), (-L, H - .30), (-.30 / k, 0)]
            P.ext(paint, q, x0 if s < 0 else x1 - .035, x0 + .035 if s < 0 else x1, "x")
    if not open_:                                           # the sloping soffit
        P.poly(shade(paint, .9), [(width / 2, .0, -.22 / k), (width / 2, H - .22, -L), (-width / 2, H - .22, -L), (-width / 2, .0, -.22 / k)][::-1])
    rh = .86
    for s, n in ((-1, "l"), (1, "r")):
        if n not in sides:
            continue
        x = s * (width / 2 - .02)
        m = 2 if style != "bar" else 1
        for i in range(steps):
            for j in range(m if P.near else 1):
                z = -going * (i + (j + .5) / m if P.near else i + .5)
                y0 = rise * (i + 1)
                baluster(P, paint, x, y0, z, rh + rise + (-z) * k - y0 - .05, style)
        rail(P, wood, [(x, rh + rise * .9, .06), (x, rh + rise + L * k, -L)])
        newel(P, wood if style == "turned" else paint, x, 0, .10, 1.2, .05 if style == "turned" else .03, style == "turned")
        newel(P, wood if style == "turned" else paint, x, H, -L - .04, 1.05, .05 if style == "turned" else .03, style == "turned")


@part("balustrade", "stairs", tint=("wood", "paint"), style="turned")
@part("balustrade_iron", "stairs", tint=("wood", "paint"), style="knop", paint="iron", wood="oak")
def balustrade(P, wood="mahogany", paint="white", style="turned", w=1.2, h=.95):
    """1.2 m of level balustrade for a landing or a gallery: set them end to end along x."""
    P.solid(-w / 2, w / 2, 0, h, -.04, .04)
    P.box(paint, -w / 2, w / 2, 0, .05, -.03, .03)
    n = round(w / .11)
    for i in range(n):
        baluster(P, paint, -w / 2 + w * (i + .5) / n, .05, 0, h - .10, style)
    rail(P, wood, [(-w / 2, h, 0), (w / 2, h, 0)])


@part("balustrade_glass", "stairs", tint=("metal",))
def balustrade_glass(P, metal="stainless", w=1.2, h=1.05):
    """1.2 m of glass guard rail with a steel handrail."""
    P.solid(-w / 2, w / 2, 0, h, -.04, .04)
    P.box(metal, -w / 2, w / 2, 0, .10, -.03, .03)
    P.bev("glass", -w / 2 + .006, w / 2 - .006, .10, h - .02, -.007, .007, .002, "")
    P.tube(metal, [(-w / 2, h, 0), (w / 2, h, 0)], .022, 8)


@part("newel", "stairs", tint=("wood",))
def newel_post(P, wood="mahogany"):
    """Newel post with a panel and a ball."""
    P.solid(-.07, .07, 0, 1.2, -.07, .07)
    newel(P, wood, 0, 0, 0, 1.15)


@part("handrail_wall", "stairs", mount="wall", tint=("wood",))
def handrail_wall(P, wood="oak", w=1.2, y=.9):
    """1.2 m of round handrail on wall brackets."""
    P.tube(wood, [(-w / 2, y, .07), (w / 2, y, .07)], .02, 8)
    for x in (-w * .33, w * .33):
        P.tube("brass", [(x, y - .06, 0), (x, y - .06, .06), (x, y - .018, .07)], .006, 5)
        P.lathe("brass", [(.024, 0), (.024, .005)], x, y - .06, 0, "z", 8, caps="1")


@part("stair_spiral", "stairs", tint=("metal",))
def stair_spiral(P, metal="iron", tread="oak", r=.8, H=2.8, steps=14, turn=300):
    """Iron spiral stair round a post, one storey high."""
    P.solid(-r, r, 0, 2, -r, r)
    P.lathe(metal, [(.13, 0), (.13, .02), (.05, .05), (.05, H + .95), (.06, H + .97), (0, H + 1.02)], n=10)
    pts = []
    for i in range(steps):
        a0, a1 = [math.radians(-90 + turn * (i + k) / steps) for k in (-.06, 1.0)]
        y = H * (i + 1) / steps
        q = [(.05 * math.cos(a0), .05 * math.sin(a0)), (r * math.cos(a0), r * math.sin(a0)), (r * 1.0 * math.cos((a0 + a1) / 2), r * math.sin((a0 + a1) / 2)), (r * math.cos(a1), r * math.sin(a1)), (.05 * math.cos(a1), .05 * math.sin(a1))]
        P.ext(tread, q if P.near else [q[0], q[1], q[3]], y - .035, y, "y")
        P.tube(metal, [(q[0][0], y - .05, q[0][1]), (q[1][0], y - .05, q[1][1])], (.03, .03)) if P.near else None
        for k in ((.15, .65) if P.near else (.4,)):
            a = a0 + (a1 - a0) * k
            x, z = (r - .025) * math.cos(a), (r - .025) * math.sin(a)
            P.box(metal, x - .008, x + .008, y - .05, y + .92 + H / steps * (k - .15), z - .008, z + .008, skip="tb")
            pts.append((x, y + .92 + H / steps * (k - .15), z))
    P.tube(metal, pts, .019, 6)


# ---- lifts -----------------------------------------------------------------------------------------

@part("lift_front", "lifts", mount="wall", tint=("metal", "frame"))
def lift_front(P, metal="stainless", frame="stainless", w=1.07, h=2.13):
    """Closed centre-opening lift doors in a deep steel frame, with call buttons and a floor indicator."""
    P.solid(-w / 2 - .12, w / 2 + .12, 0, 2, 0, .05)
    z = .018                                               # in front of the wall's skirting
    for s in (-1, 1):
        a, b = sorted((s * .0015, s * w / 2))
        P.box(metal, a, b, 0, h, 0, z, only="f")
        P.poly(shade(metal, .5), [(-.003, .01, z + .0008), (.003, .01, z + .0008), (.003, h, z + .0008), (-.003, h, z + .0008)]) if s > 0 else None
        for q in (.30, .62):
            x = s * w / 2 * q
            P.poly(shade(metal, .9), [(x - .004, .01, z + .0006), (x + .004, .01, z + .0006), (x + .004, h, z + .0006), (x - .004, h, z + .0006)]) if P.near else None
    f = .085
    for x0, x1, y0, y1 in ((-w / 2 - f, -w / 2, 0, h + f), (w / 2, w / 2 + f, 0, h + f), (-w / 2, w / 2, h, h + f)):
        P.box(frame, x0, x1, y0, y1, 0, .055)
    P.box(shade(metal, .6), -w / 2, w / 2, 0, .006, z, .05, only="t")
    with P.at(w / 2 + f + .16, 0, 0):
        P.bev("stainless", -.045, .045, .95, 1.22, 0, .008, .003)
        for y, up in ((1.13, 1), (1.04, -1)):
            P.lathe(["chrome", "bulb" if up > 0 else "white"], [(.022, 0), (.019, .006), (0, .006)], 0, y, .008, "z", 12)
            P.poly("charcoal", [(-.008, y - .005 * up, .0146), (.008, y - .005 * up, .0146), (0, y + .009 * up, .0146)][::up])
    P.bev("charcoal", -.13, .13, h + f + .06, h + f + .17, 0, .02, .005)
    P.poly((255, 150, 50), [(-.06, h + f + .095, .0208), (-.03, h + f + .095, .0208), (-.045, h + f + .135, .0208)])
    P.text(col((255, 150, 50)), "1", .04, h + f + .092, .0208, .045)


@part("lift_front_old", "lifts", mount="wall", tint=("metal", "frame"))
def lift_front_old(P, metal="brass", frame="marble_dark", w=1.0, h=2.13):
    """Lift doors of the 1920s and 30s: brass leaves with fluted panels in a marble surround, a dial above."""
    P.solid(-w / 2 - .22, w / 2 + .22, 0, 2, 0, .06)
    P.box(metal, -w / 2, w / 2, 0, h, 0, .018, only="f")
    for s in (-1, 1):
        a, b = sorted((s * .012, s * (w / 2 - .012)))
        for y0, y1 in ((.06, .72), (.78, h - .06)):
            P.panel(metal, a, b, y0, y1, .0185, .035, -.006, .008)
            n = 5
            for i in range(n if P.near else 0):
                x = a + .06 + (b - a - .12) * (i + .5) / n
                P.poly(shade(metal, .72), [(x - .009, y0 + .07, .0252), (x + .009, y0 + .07, .0252), (x + .009, y1 - .07, .0252), (x - .009, y1 - .07, .0252)])
    P.poly("black", [(-.003, 0, .0265), (.003, 0, .0265), (.003, h, .0265), (-.003, h, .0265)])
    f = .2
    for x0, x1, y0, y1 in ((-w / 2 - f, -w / 2, 0, h + f), (w / 2, w / 2 + f, 0, h + f), (-w / 2, w / 2, h, h + f)):
        P.box(frame, x0, x1, y0, y1, 0, .06)
    P.box(frame, -w / 2 - f - .03, w / 2 + f + .03, h + f, h + f + .07, 0, .09)
    k = 10
    fan = [(math.cos(math.radians(a)) * .22, math.sin(math.radians(a)) * .22) for a in range(0, 181, 180 // k)]
    P.shape(metal, fan, lambda x, y: (x, h + f + .11 + y, .02))
    P.shape("paper", [(x * .86, y * .86 + .006) for x, y in fan], lambda x, y: (x, h + f + .11 + y, .0215))
    for i in range(7 if P.near else 0):
        a = math.radians(15 + 25 * i)
        with P.at(math.cos(a) * .165, h + f + .11 + math.sin(a) * .165, .0225, rz=15 + 25 * i - 90):
            P.poly("black", [(-.003, -.012, 0), (.003, -.012, 0), (.003, .012, 0), (-.003, .012, 0)])
    with P.at(0, h + f + .115, .024, rz=38):
        P.poly("black", [(-.007, 0, 0), (.007, 0, 0), (.001, .15, 0), (-.001, .15, 0)])


@part("lift_car", "lifts", tint=("wall",))
def lift_car(P, wall="ply", w=1.7, d=1.4, h=2.35):
    """The inside of a lift car seen from its door (open at +z): panelled walls, a rail, a button panel, a lit ceiling."""
    m = "stainless"
    P.solid(-w / 2 - .05, w / 2 + .05, 0, 2, -d / 2 - .05, -d / 2)
    P.solid(-w / 2 - .05, -w / 2, 0, 2, -d / 2, d / 2)
    P.solid(w / 2, w / 2 + .05, 0, 2, -d / 2, d / 2)
    P.poly("charcoal", [(-w / 2, .004, d / 2), (w / 2, .004, d / 2), (w / 2, .004, -d / 2), (-w / 2, .004, -d / 2)])
    P.poly("white", [(-w / 2, h, -d / 2), (w / 2, h, -d / 2), (w / 2, h, d / 2), (-w / 2, h, d / 2)])
    P.box("tube", -w / 2 + .25, w / 2 - .25, h - .03, h, -d / 2 + .25, d / 2 - .25, only="lrfkb")
    P.lamp(0, h - .15, 0, 1.0, "tube")
    for t, L, z in ((0, w, -d / 2), (90, d, -w / 2), (-90, d, -w / 2)):
        with P.at(ry=t):
            P.box(m, -L / 2, L / 2, 0, .12, z, z + .008, only="ft")
            n = 3 if L > 1.5 else 2
            for i in range(n):
                a, b = -L / 2 + L * i / n + .012, -L / 2 + L * (i + 1) / n - .012
                P.box(wall, a, b, .13, .86, z, z + .012, only="flrtb")
                P.box(wall, a, b, .96, h - .06, z, z + .012, only="flrtb")
            P.box(shade(m, .7), -L / 2, L / 2, 0, h, z, z + .001, only="f")
            P.tube(m, [(-L / 2 + .12, .91, z + .055), (L / 2 - .12, .91, z + .055)], .018, 8)
            for x in (-L / 2 + .2, L / 2 - .2):
                P.box(m, x - .012, x + .012, .895, .92, z, z + .05)
    with P.at(ry=-90):                                      # the panel by the door
        z = -w / 2
        P.box(m, -d / 2 + .06, -d / 2 + .3, .7, 1.75, z, z + .02, only="flrtb")
        for i in range(5 if P.near else 0):
            for j in range(2):
                P.lathe(["chrome", "white"], [(.02, 0), (.017, .006), (0, .006)], -d / 2 + .13 + .1 * j, .85 + .11 * i, z + .02, "z", 10)
        P.box("screen", -d / 2 + .11, -d / 2 + .25, 1.55, 1.66, z + .02, z + .021, only="f")


parts = family(__name__)
