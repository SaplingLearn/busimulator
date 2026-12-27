"""The CITGO sign over Kenmore Square: the steel it stands on, the two panels behind its faces and their black edges.
The faces themselves, with their light, are src/roof-sign.js (the numbers under "shared" stand there, too).

The sign was rebuilt in 2026 on the block of 650 to 656 Beacon Street, 120 ft east of its old place and 30 ft higher.
What is known, what was read off photographs and what is an ESTIMATE: refs/survey/roof-sign.md. The steel of the lower
part is thinned out: main members, the big crosses, the two work platforms that hang there.

Everything is on the main mesh: it is seen from the whole square, and the close tier may not rise that high over a roof.
"""
import math

from . import kit as K

G = None

PLAIN = {
    "rs_steel": (132, 137, 141),          # galvanised steel, new
    "rs_plate_steel": (176, 181, 184),    # the paler joint plates and the platforms' rails
    "rs_edge_paint": (17, 17, 19),        # the panels' black edges
    "rs_back_metal": (66, 68, 72),        # their backs
    "rs_deck_metal": (92, 95, 98),        # the walkways inside
    "rs_plank_paint": (164, 116, 62),     # the planks of the two platforms
}
BUILDINGS = {"way/485216311"}             # the plot whose record draws the whole block of 650 to 656 (kenmore.py)

# shared with src/roof-sign.js
X, Z, BEARING = 949.8, 70.3, 69.0
BOTTOM, SIZE, OUT, CORNER = 44.6, 18.288, 1.42, 1.6

ROOF = 32.9                               # the mechanical floor's roof, NB_ROOF + 2.4 in kenmore.py
HALF, DEEP = 7.62, 1.05                   # the frame: 50 ft long (as the old one, and measured), this far to either side
LOW, TOP = 44.3, 62.6                     # where the upright part begins and ends
KNEE, FOOT, MID = 40.3, 4.93, 36.6        # below, it narrows to this half length at this height
SPLAY = 3.2                               # the eastern legs' feet
LEVELS = 8

_b = math.radians(BEARING)
_out = (math.sin(_b), -math.cos(_b))      # x, z: the way the east face looks
_along = (_out[1], -_out[0])              # to the right for who looks at the east face: northwards
FREE = K.Wall((0, 0), (1, 0), tops=True)  # its (u, y, o) are the glTF axes themselves


def at(a, y, o):
    """a metres north along the sign, y up, o out towards the east."""
    return (X + _along[0] * a + _out[0] * o, y, Z + _along[1] * a + _out[1] * o)


def bar(m, mat, p, q, w=.16, d=None, caps=False):
    K.tube(m, FREE, [at(*p), at(*q)], K.flat_section(w, d or w), mat, caps=caps)


def face(m, mat, pts):
    FREE.face(m, mat, [at(*p) for p in pts])


def finish(mesh, b, ctx, vols, top):
    for side in (1, -1):
        panel(mesh, side)
    upright(mesh)
    legs(mesh)
    for side in (1, -1):
        platform(mesh, side)
    name_plate(mesh)


def panel(m, side):
    """The black tray that a face lies in: its rim, its bottom behind the face (it throws the shadow) and its back."""
    h, r, ring = SIZE / 2, CORNER, []
    for a, y, t0 in ((h - r, h - r, 0), (r - h, h - r, 90), (r - h, r - h, 180), (h - r, r - h, 270)):
        ring += [(side * (a + r * math.cos(math.radians(t0 + 30 * k))), BOTTOM + h + y + r * math.sin(math.radians(t0 + 30 * k))) for k in range(4)]
    n, o0, o1 = len(ring), side * (OUT - .45), side * (OUT - .015)
    for i in range(n):
        p, q = ring[i], ring[(i + 1) % n]
        face(m, "rs_edge_paint", [(*p, o1), (*p, o0), (*q, o0), (*q, o1)])
    face(m, "rs_edge_paint", [(*p, side * (OUT - .12)) for p in ring])
    face(m, "rs_back_metal", [(*p, o0) for p in ring[::-1]])


def upright(m):
    """Between the two faces: open at both ends, a walkway at every level, beams and a railing over the top."""
    ys = [LOW + (TOP - LOW) * k / LEVELS for k in range(LEVELS + 1)]
    for e in (-1, 1):
        a = e * HALF
        for o in (-DEEP, DEEP):
            bar(m, "rs_steel", (a, LOW - .1, o), (a, TOP, o), .2)
        for k, y in enumerate(ys):
            bar(m, "rs_steel", (a, y, -DEEP), (a, y, DEEP), .14)
            if k < LEVELS:
                s = DEEP if k % 2 else -DEEP
                bar(m, "rs_steel", (a, y, -s), (a, ys[k + 1], s), .1)
                bar(m, "rs_plate_steel", (a - e * .3, y + 1.0, -DEEP), (a - e * .3, y + 1.0, DEEP), .05)
    for y in ys:                                                                # the walkways, from above and below
        q = [(-HALF, -DEEP + .1), (HALF, -DEEP + .1), (HALF, DEEP - .1), (-HALF, DEEP - .1)]
        face(m, "rs_deck_metal", [(a, y, o) for a, o in q[::-1]])
        face(m, "rs_deck_metal", [(a, y - .06, o) for a, o in q])
    beam = TOP + .42
    for k in range(5):
        a = (HALF - .1) * (k - 2) / 2
        bar(m, "rs_steel", (a, beam, -2.7), (a, beam, 2.7), .16, .26, caps=True)
    for o in (-DEEP, DEEP):
        bar(m, "rs_plate_steel", (-HALF, TOP + 1.5, o), (HALF, TOP + 1.5, o), .06)
        for k in range(5):
            a = (HALF - .1) * (k - 2) / 2
            bar(m, "rs_plate_steel", (a, TOP, o), (a, TOP + 1.5, o), .06)
    for o in (-2.6, 2.6):
        bar(m, "rs_plate_steel", (-HALF, beam + .2, o), (HALF, beam + .2, o), .05)


def legs(m):
    """Below the faces: two planes of steel that draw together to the knee, then crosses down to the roof. The western
    one stands upright, the eastern one spreads its feet."""
    def o(side, y):
        return -DEEP if side < 0 else DEEP + (0 if y >= KNEE else (SPLAY - DEEP) * (KNEE - y) / (KNEE - ROOF))

    def half(y):
        return FOOT + (HALF - FOOT) * max(0.0, y - KNEE) / (LOW - KNEE)
    c = HALF / 2
    step = (LOW + KNEE) / 2
    for s in (-1, 1):
        def line(a0, y0, a1, y1, w=.16):
            bar(m, "rs_steel", (a0, y0, o(s, y0)), (a1, y1, o(s, y1)), w)
        line(-HALF, LOW, HALF, LOW, .2)
        line(-half(step), step, half(step), step, .12)
        line(-FOOT, KNEE, FOOT, KNEE, .2)
        line(-FOOT, MID, FOOT, MID, .12)
        for e in (-1, 1):
            line(e * HALF, LOW, e * FOOT, KNEE, .22)
            line(e * c, LOW, 0, KNEE)
            line(e * c, LOW, e * FOOT, KNEE)
            line(0, LOW, e * FOOT, KNEE)
            line(e * FOOT, KNEE, e * FOOT, ROOF - .3, .24)
            line(e * FOOT, KNEE, 0, ROOF)
            line(0, KNEE, e * FOOT, ROOF)
        line(0, LOW, 0, ROOF - .3, .2)
        for a, y in ((-c * 1.5, LOW), (-c, LOW), (-c / 2, LOW), (c / 2, LOW), (c, LOW), (c * 1.5, LOW), (-FOOT, KNEE), (0, KNEE), (FOOT, KNEE)):
            r = .42                                                             # the joint plates
            q = [(a - r, y), (a, y - r), (a + r, y), (a, y + r)]
            face(m, "rs_plate_steel", [(u, v, o(s, y) + s * .13) for u, v in (q if s > 0 else q[::-1])])
    for a in (-FOOT, 0, FOOT):
        for y in (KNEE, MID):
            bar(m, "rs_steel", (a, y, o(-1, y)), (a, y, o(1, y)), .12)
        bar(m, "rs_steel", (a, KNEE, -DEEP), (a, ROOF, SPLAY), .12)
        bar(m, "rs_steel", (a, ROOF, -DEEP), (a, KNEE, DEEP), .12)
    for a in (-c, 0, c):
        bar(m, "rs_steel", (a, LOW, -DEEP), (a, LOW, DEEP), .12)


def platform(m, side):
    """A long work platform of light trusses, hung under the face on either side (there in every photograph since)."""
    o0, o1, y, h = side * 2.1, side * 2.9, KNEE + .7, 8.6
    lo, hi = min(o0, o1), max(o0, o1)
    for mat, yy, turn in (("rs_plank_paint", y, 1), ("rs_deck_metal", y + .08, -1)):
        face(m, mat, [(-h, yy, lo), (h, yy, lo), (h, yy, hi), (-h, yy, hi)][::turn])
    for o in (o0, o1):
        bar(m, "rs_plate_steel", (-h, y + 1.0, o), (h, y + 1.0, o), .07)
        bar(m, "rs_plate_steel", (-h, y + .04, o), (h, y + .04, o), .1)
        for k in range(7):
            bar(m, "rs_plate_steel", (-h + 2 * h * k / 6, y, o), (-h + 2 * h * k / 6, y + 1.0, o), .06)
    for e in (-1, 1):
        bar(m, "rs_steel", (e * FOOT, KNEE, side * DEEP), (e * FOOT, y - .05, o1), .1)


def name_plate(m):
    """Behind the plate with the square's name, under the east face."""
    a0, a1, y0, y1, o = -6.8, -.65, BOTTOM - 1.8, BOTTOM - .5, OUT + .08
    face(m, "rs_edge_paint", [(a1, y0, o - .1), (a0, y0, o - .1), (a0, y1, o - .1), (a1, y1, o - .1)])
    for a in (a0 + .8, a1 - .8):
        bar(m, "rs_steel", (a, y0 + .3, DEEP), (a, y0 + .3, o - .1), .1)
        bar(m, "rs_steel", (a, LOW, DEEP), (a, y0, DEEP), .1)
