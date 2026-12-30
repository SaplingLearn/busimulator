"""The ninth floor of the old hotel at 91 Bay State Road, on top of the students' floors: once a ballroom, since 2023 a place to
study and to meet under a low roof with glass all round. Drawn by hand, every room at its measured size.

The walls are read off the architect's published drawing (the building taken apart, turned straight on the outline and checked against the
plan of the typical floor, which it meets to 0.3 m), the furniture off the published photographs; what is an ESTIMATE all the same stands in
refs/survey/kilachand-ninth.md. The outside of this storey: tools/closeup/hotel_ninth.py, which has the same measures.

    west wing   a lounge with windows on three sides; toward the street the new stair, the lifts, washrooms, a music room
    the link    a strip of oak boards along the river with places at the window, soft blocks in orange, three meeting rooms of glass
    east wing   a seminar room of glass inside a second lounge; toward the street the old stair and lift, washrooms, a quiet room
"""
import math

from . import _dorm_floor_rooms as _shared, _dorm_rooms as R, _sets
from ._builder import clip
from ._dress import Dress

Y, H = 29.26, 3.75                                                     # the floor; up to the ridge of the wings
LINK_H = 3.2
EAVE, RIDGE = 2.52, 3.62                                               # the ceiling at the windows and under the ridge, above the floor
RED, WINE, BLUE, GREY = "#B5312F", "#7A2740", "#5E92C2", "#6B6C6F"
ORANGE, YELLOW, BRICK, CHAR = "#E0602A", "#E2A02A", "#B83A32", "#45474B"
WARM, WHITE_LIGHT = "ninth_slat", "lamp_white"
COLUMNS = (15.7, 19.3, 23.0, 26.6)                                     # of the link, one bay 3.65 m
W0, W1, E0, E1 = 0.32, 12.32, 30.14, 42.8                              # the wings between their outer walls
RIVER, COURT, STREET = 32.45, 19.5, 7.28

HALL = dict(floor_mat="ninth_carpet_link", wall_mat="#E9E8E4/plaster", ceil_mat="ceiling_white", skirting="trim_white", window_trim="trim_white")
OPEN = dict(HALL, floor_mat="ninth_carpet", h=H, lamps="always")
LINK = dict(HALL, h=LINK_H, lamps="always")
WET = dict(floor_mat="tile_grey", wall_mat="#E6E8E6/plaster", ceil_mat="ceiling_white", skirting="trim_grey", h=2.6, windows=False)
STAIR = dict(floor_mat="vinyl_grey", wall_mat="paint_white", ceil_mat="ceiling_white", skirting="trim_grey", h=2.8, windows=False)


def ninth(I, b, k, stairs, cars, look):
    """The rooms of storey k. stairs, cars: what raise_floors() has brought up to here; the lifts get one stop more."""
    rng = b.rng("ninth")
    I.floor(k, y=Y, h=H, label=str(k + 1))
    room = lambda name, shape, use=None, **o: I.room(f"{name} {k}", k, **({"rect": shape} if isinstance(shape[0], (int, float)) else {"poly": shape}), use=use or name, **o)
    # ---- the west wing
    lounge = room("lounge", [(W0, 19.87), (5.56, 19.87), (5.56, 17.42), (W1, 17.42), (W1, RIVER), (2.72, RIVER), (W0, 30.05)], **dict(OPEN, walls={0: "#ECEBE7/plaster"}))
    walk = room("corridor", [(5.56, 7.2), (6.95, 7.2), (6.95, 13.42), (W1, 13.42), (W1, 15.2), (6.95, 15.2), (6.95, 17.3), (5.56, 17.3), (5.56, 16.75), (3.85, 16.75), (3.85, 15.5), (5.56, 15.5)], lamps="always", windows=False, **dict(HALL, h=2.6))
    lifts = room("lift hall", (0.46, 10.06, 5.3, 12.79), lamps="always", windows=False, **dict(HALL, h=2.8, walls={"front": "ninth_slate"}))
    stair_w = room("stair hall", (0.46, 12.91, 5.3, 15.29), lamps="always", **STAIR)
    wash = room("washroom", (W0, 15.44, 3.72, 19.72), lamps="always", **WET)
    wash_b = room("washroom (2)", (8.8, 10.75, W1, 13.28), use="washroom", lamps="always", **WET)
    music = room("music room", (7.5, 5.4, 11.85, 10.1), use="practice room", lamps="always", floor_mat="ninth_carpet_dark", wall_mat="#DAD8D2/plaster", ceil_mat="ceiling_grid", skirting="trim_dark", h=2.7, windows=False)
    I.opening(walk, lounge, at=6.25, w=1.24, h=2.4, frame=None), I.opening(lifts, walk, at=11.4, w=1.7, h=2.3)
    I.door(stair_w, lifts, at=1.05, w=0.92, h=2.1, leaf="door_oak", frame="trim_grey", style="vision", glazed=0.2)
    I.door(walk, wash, at=16.1, w=0.9, h=2.1, leaf="door_oak", frame="trim_grey", style="flush"), I.door(walk, wash_b, at=11.6, w=0.9, h=2.1, leaf="door_oak", frame="trim_grey", style="flush")
    I.door(walk, music, at=9.2, w=0.95, h=2.1, leaf="door_oak", frame="trim_grey", style="vision", glazed=0.2)
    # ---- the link
    ledge = room("study bar", (12.46, 17.12, 29.98, COURT), use="study room", floor_mat="ninth_oak", wall_mat="#EEEDE9/plaster", ceil_mat="ninth_deck", skirting="trim_white", h=LINK_H, lamps="always", window_trim="trim_white", walls={"right": "ninth_slate"})
    middle = room("lounge (2)", (12.46, 10.92, 29.98, 16.76), use="lounge", **dict(LINK, wall_mat="#EDECE8/plaster", walls={"front": "#7C7D80/plaster", "left": "#7C7D80/plaster", "right": "ninth_slate"}))
    glass_w = [(12.46, 19.2), (19.4, 22.9), (23.1, 29.98)]
    meet = [room("meeting room" + (f" ({n + 1})" if n else ""), (a, STREET, c, 10.72), use="meeting room", **dict(LINK, wall_mat="#EDECE8/plaster", walls={"left" if n else "right": "#77787B/plaster", "right" if n != 1 else "left": "#77787B/plaster"})) for n, (a, c) in enumerate(glass_w)]
    I.opening(lounge, ledge, at=18.4, w=1.9, h=2.4, frame=None), I.opening(walk, middle, at=14.3, w=1.6, h=2.4, frame=None)
    edges = [12.46, *COLUMNS, 29.98]
    for a, c in zip(edges, edges[1:]):                                  # between the columns, under a beam
        lo, hi = a + (0.26 if a in COLUMNS else 0.12), c - (0.26 if c in COLUMNS else 0.12)
        I.opening(ledge, middle, at=(lo + hi) / 2, w=hi - lo, h=2.36, frame="trim_white")
    for n, bays in enumerate((((12.75, 15.35), (16.05, 18.95)), ((19.65, 22.65),), ((23.35, 26.25), (26.95, 29.7)))):
        for i, (a, c) in enumerate(bays):                               # a leaf of glass that one opens, the rest stands
            left = (n + i) % 2 == 0
            at = a + 0.55 if left else c - 0.55
            I.door(middle, meet[n], at=at, w=1.0, h=2.3, leaf="door_glass", frame="trim_white", style="glass", glazed=1.0, hinge="left" if not left else "right", into=middle) if i == 0 else None
            s, t = (a + 1.16, c) if left else (a, c - 1.16)
            sheet(I, middle, meet[n], (s, t) if i == 0 else (a, c), 2.3)
    # ---- the east wing
    seminar = room("seminar room", (33.92, 19.87, E1, 28.26), **dict(OPEN, wall_mat="#F0EFEC/plaster"))
    ring = room("lounge (3)", [(E0, 17.42), (37.02, 17.42), (37.02, 19.72), (33.77, 19.72), (33.77, 28.41), (E1, 28.41), (E1, RIVER), (E0, RIVER)], use="lounge", **OPEN)
    walk_e = room("corridor (2)", [(30.14, 13.42), (36.0, 13.42), (36.0, 7.3), (37.16, 7.3), (37.16, 17.3), (36.0, 17.3), (36.0, 15.2), (30.14, 15.2)], use="corridor", lamps="always", windows=False, **dict(HALL, h=2.6))
    stair_e = room("stair hall (2)", (30.96, 11.01, 35.34, 13.29), use="stair hall", lamps="always", **STAIR)
    quiet = room("quiet study room", (37.31, 15.75, E1, 19.72), use="study room", **dict(HALL, h=2.7, lamps="always", walls={"left": "#44607C/plaster"}))
    wash_c = room("washroom (3)", [(37.31, 14.2), (39.75, 14.2), (39.75, 11.72), (E1, 11.72), (E1, 15.6), (37.31, 15.6)], use="washroom", lamps="always", **WET)
    wash_d = room("washroom (4)", [(37.31, 7.3), (E1, 7.3), (E1, 11.58), (39.75, 11.58), (39.75, 9.0), (37.31, 9.0)], use="washroom", lamps="always", **WET)
    I.opening(ledge, ring, at=18.4, w=1.9, h=2.4, frame=None), I.opening(middle, walk_e, at=14.3, w=1.6, h=2.4, frame=None), I.opening(walk_e, ring, at=36.51, w=0.95, h=2.4, frame=None)
    I.door(stair_e, walk_e, at=34.8, w=0.92, h=2.1, leaf="door_oak", frame="trim_grey", style="vision", glazed=0.2)
    for r, at in ((quiet, 16.6), (wash_c, 14.9), (wash_d, 8.15)):
        I.door(walk_e, r, at=at, w=0.9, h=2.1, leaf="door_oak", frame="trim_grey", style="glass" if r is quiet else "flush", glazed=0.8 if r is quiet else 0.0)
    I.door(ring, seminar, at=22.0, w=1.7, h=2.3, leaves=2, leaf="door_glass", frame="trim_white", style="glass", glazed=1.0), I.door(ring, seminar, at=35.4, w=1.0, h=2.3, leaf="door_glass", frame="trim_white", style="glass", glazed=1.0)
    for a, c in ((20.05, 20.98), (23.02, 25.45), (25.62, 28.08)):
        sheet(I, ring, seminar, (a, c), 2.3)
    for a, c in ((34.12, 34.74), (36.8, 38.6), (38.75, 40.6), (40.75, 42.6)):
        sheet(I, ring, seminar, (a, c), 2.3)
    sheet(I, ring, seminar, (34.12, 36.8), 2.3, v=19.8)
    # ---- the ways up, and the doors that stay shut
    for key, r, rect, up in (("stair w", stair_w, (1.75, 12.95, 5.2, 15.25), "right"), ("stair e", stair_e, (31.0, 11.05, 34.25, 13.0), "left")):
        I.stair(stairs[key][1], r, rect, up=up, kind="dogleg", mat=look["steps"], rail=look["rail"])
    cars["lift hall w"][1].append((k, lifts, "front")), cars["lift hall e"][1].append((k, walk_e, 6))
    I.wall_put(lifts, "lift_front", "front", 1.67)
    for r, wall, at in ((walk, 0, 6.25), (walk_e, 2, 36.58)):           # to the roof
        I.shut_door(r, wall, at, w=0.88, h=2.05, leaf="door_steel", frame="trim_grey", style="flush")
    panes(I, b)
    # ---- under the roofs
    for r, ridge in ((lounge, 6.3), (seminar, 36.47), (ring, 36.47)):
        gable(I, r, head, ridge)
    lean(I, ledge, lambda v: 2.55 + (COURT - v) * 0.19, "ninth_plank")
    for r in meet:
        lean(I, r, lambda v: 2.55 + (v - STREET) * 0.15, "ceiling_white")
    west(I, lounge, rng), bar(I, ledge, rng), blocks(I, middle, rng), east(I, ring, rng), seminars(I, seminar, rng)
    for n, r in enumerate(meet):
        meeting(I, r, n, rng)
    practice(I, music), silent(I, quiet, rng)
    I.wall_put(lifts, "noticeboard_large", "back", 3.7, tint=look["wood"]), I.put(lifts, "bin_recycling", 0.8, 11.0, 90)
    for u in (1.7, 4.0):
        I.ceil_put(lifts, "troffer_square", u, 11.4)
    I.sign(lifts, "back", 2.0, 1.9, 1.0, 0.24, "FLOOR 9")
    dress = {**look, "accent2": BLUE, "accent": RED}
    here = lambda r: Dress(I, r, b.rng(f"ninth {r.name}"), {**_sets.LOOK, "wood": look["wood"], "cloth": BLUE, "cloth2": RED})
    for r, n in ((wash, 2), (wash_b, 1), (wash_c, 2), (wash_d, 2)):
        _sets.washroom(here(r), n, 0)
    for r, wall, at, text in ((walk, 1, 10.2, "MUSIC ROOM"), (walk, 2, 10.6, "WC"), (walk_e, 3, 15.75, "QUIET STUDY"), (walk_e, 3, 14.05, "WC"), (walk_e, 3, 9.0, "WC")):
        I.sign(r, wall, at, 1.5, 0.62 if len(text) > 2 else 0.24, 0.16, text)
    for n, at in enumerate((14.4, 21.0, 25.0)):
        I.sign(middle, "front", at, 2.42, 1.2, 0.17, f"MEETING ROOM {n + 1}")
    I.sign(ring, 3, 22.0, 2.42, 1.4, 0.19, "SEMINAR ROOM")
    for r, what in ((walk, "corridor"), (walk_e, "corridor"), (stair_w, "stair hall"), (stair_e, "stair hall")):
        _shared.furnish(I, r, what, b.rng(f"ninth {r.name}"), dress)
    for r in (lounge, ledge, middle, ring, seminar, music, quiet, *meet):
        R.ends(here(r))
    for r, box in ((lounge, (W0, 20.1, W0 + 0.17, 29.9)), (lounge, (2.95, RIVER - 0.17, W1 - 0.2, RIVER)), (lounge, (W1 - 0.17, 19.95, W1, RIVER - 0.2)),
                   (ring, (E0, 20.0, E0 + 0.17, RIVER - 0.2)), (ring, (E0 + 0.2, RIVER - 0.17, E1 - 0.2, RIVER)), (ring, (E1 - 0.17, 28.6, E1, RIVER - 0.2)), (seminar, (E1 - 0.17, 20.05, E1, 28.1)),
                   *((r, (r.rect[0] + 0.1, STREET, r.rect[2] - 0.1, STREET + 0.17)) for r in meet)):
        I.item(r, (*box[:2], 0.1, *box[2:], 0.66), "ninth_white")       # the heating under the glass
        long = 0 if box[2] - box[0] > box[3] - box[1] else 1
        n = round((box[2 + long] - box[long]) / 1.05)
        for i in range(1, n):                                           # the joints of its covers
            at = box[long] + (box[2 + long] - box[long]) * i / n
            q = (at - 0.004, box[1] - 0.002, at + 0.004, box[3] + 0.002) if long == 0 else (box[0] - 0.002, at - 0.004, box[2] + 0.002, at + 0.004)
            I.item(r, (*q[:2], 0.12, *q[2:], 0.662), "trim_grey", solid=False)


def head(u):
    """How high the glass and the ceiling are in the two wings, above the floor."""
    return EAVE + (RIDGE - EAVE) * (1 - (abs(u - 6.3) / 6.3 if u < 20 else abs(u - 36.475) / 6.625))


def panes(I, b):
    """The large panes of this storey in their white posts; those of the two gables follow the roof."""
    def draw(m, o):
        W, z = o.w, -o.gap + 0.09
        (ua, va), (ub, vb) = o.pa
        slope = min(va, vb) > RIVER - 0.4 and abs(va - vb) < 0.3
        a, c = (Y + head(ua) - 0.02, Y + head(ub) - 0.02) if slope else (o.y1, o.y1)
        y0, t = o.y0, 0.045
        for x0, x1, h in ((0, t, min(a, c)), (W - t, W, min(a, c))):
            m.box("trim_white", x0, y0, z - 0.035, x1, h, z + 0.035, "-y")
        m.box("trim_white", t, y0, z - 0.035, W - t, y0 + 0.06, z + 0.035, "-y-x+x")
        m.quad("trim_white", (0, a - 0.06, z + 0.035), (W, c - 0.06, z + 0.035), (W, c, z + 0.035), (0, a, z + 0.035))
        m.quad("trim_white", (0, a - 0.06, z - 0.035), (W, c - 0.06, z - 0.035), (W, c - 0.06, z + 0.035), (0, a - 0.06, z + 0.035))
        m.quad("glass", (t, y0 + 0.06, z), (W - t, y0 + 0.06, z), (W - t, c - 0.05, z), (t, a - 0.05, z))
        m.quad("trim_white", (0, a, -o.gap), (W, c, -o.gap), (W, c, 0), (0, a, 0))                     # under the roof's edge
        m.box("trim_white", 0, y0 - 0.03, -o.gap + 0.12, W, y0 + 0.012, 0.06, "-z")                    # the sill
    for w in b.windows:
        if 29.9 < w.y0 < 30.2:
            I.window(w.i, draw=draw)


# ---- walls of glass, ceilings, light --------------------------------------------------------------------------------------------

def sheet(I, r, s, span, h, v=None):
    """A fixed sheet of glass from the floor up in a white frame, in the wall between two rooms."""
    a, c = span
    o = I.opening(r, s, at=(a + c) / 2 if v is None else ((a + c) / 2, v), w=c - a, h=h, frame="trim_white")
    g, w, m = o.gap / 2, o.w, o.trim
    m.sheet("glass", (0.03, o.y0 + 0.04, -g), (w - 0.03, o.y0 + 0.04, -g), (w - 0.03, o.y1 - 0.04, -g), (0.03, o.y1 - 0.04, -g))
    n = max(1, round(w / 1.3))
    for i in range(n + 1):
        x = 0.025 + (w - 0.05) * i / n
        m.box("trim_white", x - 0.025, o.y0, -g - 0.025, x + 0.025, o.y1, -g + 0.025, "-y+y")
    for y in (o.y0, o.y1 - 0.05):
        m.box("trim_white", 0, y, -g - 0.025, w, y + 0.05, -g + 0.025, "-x+x")
    m.sheet("glass_frosted", (0.05, o.y0 + 1.0, -g + 0.006), (w - 0.05, o.y0 + 1.0, -g + 0.006), (w - 0.05, o.y0 + 1.14, -g + 0.006), (0.05, o.y0 + 1.14, -g + 0.006))
    p, q = o.pa
    mid = [((p[i] + o.pb[0][i]) / 2, (q[i] + o.pb[1][i]) / 2) for i in (0, 1)]
    I._fence((mid[0][0], mid[1][0]), (mid[0][1], mid[1][1]), o.y0, o.y1, 0.03)


def under(I, r, pts, mat):
    """A plane of (u, v, y) seen from below, y above the floor; in pieces, for the light."""
    m, A = I.mesh(r), sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
    q = [(u, r.y + y, v) for u, v, y in (pts[::-1] if A > 0 else pts)]
    m.poly(mat, q)


def down(m, mat, u0, v0, u1, v1, y0, y1=None):
    """A rectangle seen from below; y1: its height at v1."""
    y1 = y0 if y1 is None else y1
    m.quad(mat, (u0, y1, v1), (u1, y1, v1), (u1, y0, v0), (u0, y0, v0))


def cells(r, us, vs):
    """The room cut into rectangles along those lines."""
    for a, c in zip(us, us[1:]):
        for e, f in zip(vs, vs[1:]):
            if r.holds(((a + c) / 2, (e + f) / 2)):
                yield a, e, c, f


def lines(r, i, step, extra=()):
    xs = sorted({round(p[i], 3) for p in r.ring} | set(extra))
    out = []
    for a, c in zip(xs, xs[1:]):
        n = max(1, round((c - a) / step))
        out += [a + (c - a) * j / n for j in range(n)]
    return out + [xs[-1]]


def gable(I, r, high, ridge):
    """White panels up to the ridge of the wing, their joints, and lines of light in them."""
    m = I.mesh(r)
    lo, hi = min(p[0] for p in r.ring), max(p[0] for p in r.ring)
    corner = r.name.startswith("lounge") and "(" not in r.name
    us, vs = lines(r, 0, 1.5, [ridge] if lo < ridge < hi else []), lines(r, 1, 1.5)
    for a, e, c, f in cells(r, us, vs):
        pts = [(a, e), (c, e), (c, f), (a, f)]
        if corner:                                                      # where the corner of the wing is cut off
            pts = clip(pts, -1, 1, 30.05 - W0)
        if len(pts) > 2:
            under(I, r, [(u, v, high(u)) for u, v in pts], "ceiling_white")
    for u in us[1:-1]:
        if abs(u - ridge) > 0.2:
            for a, e, c, f in cells(r, [u - 0.006, u + 0.006], vs):
                if not (corner and f > 30 and a < 2.7):
                    down(m, "trim_grey", a, e, c, f, r.y + high(u) - 0.004)
    for n, u in enumerate(x for x in (ridge - 4.4, ridge - 2.2, ridge + 2.2, ridge + 4.4) if lo + 0.5 < x < hi - 0.5):
        v = min(p[1] for p in r.ring) + 1.2 + 0.7 * (n % 2)
        while v < max(p[1] for p in r.ring) - 1.4:
            if r.holds((u, v)) and r.holds((u, v + 1.2)) and r.holds((u - 0.3, v + 0.6)):
                y = high(u) - 0.01
                s = (high(u + 0.05) - high(u - 0.05)) / 2
                under(I, r, [(u - 0.05, v, y - s), (u + 0.05, v, y + s), (u + 0.05, v + 1.2, y + s), (u - 0.05, v + 1.2, y - s)], WHITE_LIGHT)
                I.light(r, u, v + 0.6, y - 0.1, 0.55)
            v += 2.6


def lean(I, r, high, mat):
    """A ceiling that comes down toward the windows."""
    for a, e, c, f in cells(r, lines(r, 0, 1.6), lines(r, 1, 0.8)):
        under(I, r, [(a, e, high(e)), (c, e, high(e)), (c, f, high(f)), (a, f, high(f))], mat)


def lamp_line(I, r, pts, y, closed=True, w=0.07, h=0.085, wires=True, power=0.5):
    """A thin line of light that hangs from the ceiling, along a line of (u, v): white outside, bright below."""
    m, n = I.mesh(r), len(pts)
    off = []
    for i in range(n):
        p = pts[i]
        a = pts[i - 1] if closed or i else None
        c = pts[(i + 1) % n] if closed or i < n - 1 else None
        d0 = unit(a, p) if a else unit(p, c)
        d1 = unit(p, c) if c else d0
        k = 1 + d0[0] * d1[0] + d0[1] * d1[1]
        nx, ny = (-d0[1] - d1[1]) / k, (d0[0] + d1[0]) / k
        off.append(((p[0] + nx * w / 2, p[1] + ny * w / 2), (p[0] - nx * w / 2, p[1] - ny * w / 2)))
    y0, y1 = r.y + y, r.y + y + h
    for i in range(n if closed else n - 1):
        (a, b), (c, d) = off[i], off[(i + 1) % n]
        m.quad("ninth_white", (b[0], y1, b[1]), (d[0], y1, d[1]), (c[0], y1, c[1]), (a[0], y1, a[1]))
        m.quad(WHITE_LIGHT, (b[0], y0, b[1]), (a[0], y0, a[1]), (c[0], y0, c[1]), (d[0], y0, d[1]))
        for p, q in ((a, c), (d, b)):
            m.sheet("ninth_white", (p[0], y0, p[1]), (q[0], y0, q[1]), (q[0], y1, q[1]), (p[0], y1, p[1]))
    long = sorted(range(n if closed else n - 1), key=lambda i: -math.dist(pts[i], pts[(i + 1) % n]))[:4]
    for i in long:
        p, q = pts[i], pts[(i + 1) % n]
        I.light(r, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y - 0.08, power)
        if wires:
            m.rod("ninth_leg", ((p[0] + q[0]) / 2, y1, (p[1] + q[1]) / 2), ((p[0] + q[0]) / 2, r.y + r.h - 0.02, (p[1] + q[1]) / 2), 0.004, 3)


def unit(p, q):
    L = math.dist(p, q) or 1.0
    return ((q[0] - p[0]) / L, (q[1] - p[1]) / L)


def loop(u0, v0, u1, v1, r=0.35, n=3):
    """A rectangle with round corners as a line of (u, v)."""
    out = []
    for cu, cv, a in ((u1 - r, v1 - r, 0), (u0 + r, v1 - r, 90), (u0 + r, v0 + r, 180), (u1 - r, v0 + r, 270)):
        out += [(cu + r * math.cos(math.radians(a + 90 * k / n)), cv + r * math.sin(math.radians(a + 90 * k / n))) for k in range(n + 1)]
    return out


def column(I, r, u, v, top, w=0.36):
    I.item(r, (u - w / 2, v - w / 2, 0, u + w / 2, v + w / 2, top), "#F0EFEC/plaster", skip="+y")
    I.item(r, (u - w / 2 - 0.02, v - w / 2 - 0.02, 0, u + w / 2 + 0.02, v + w / 2 + 0.02, 0.12), "trim_white", solid=False)


def patches(I, r, rng, mats, share=0.34, w=0.5, d=1.0):
    """Carpet tiles of other colours, by twos."""
    m, box = I.mesh(r), (min(p[0] for p in r.ring), min(p[1] for p in r.ring), max(p[0] for p in r.ring), max(p[1] for p in r.ring))
    v, row = box[1], 0
    while v + d <= box[3] + 1e-6:
        u = box[0] + (w / 2 if row % 2 else 0)
        while u + w <= box[2] + 1e-6:
            n = rng.choice((1, 2, 2, 3))
            if rng.random() < share and u + n * w <= box[2] and all(r.holds((x, y)) for x in (u + 0.01, u + n * w - 0.01) for y in (v + 0.01, v + d - 0.01)):
                y = r.y + 0.003
                m.quad(rng.choice(mats), (u, y, v), (u + n * w, y, v), (u + n * w, y, v + d), (u, y, v + d))
            u += n * w
        v, row = v + d, row + 1


def screen(I, r, u, v, rot, w=1.45, y=1.0):
    """A television on a wall of the room's own."""
    h = w * 0.565
    with I.frame(r, u, v, rot, y) as m:
        m.box("ninth_black", -w / 2, 0, 0, w / 2, h, 0.05, "-z")
        m.quad("screen", (-w / 2 + 0.02, 0.02, 0.0515), (w / 2 - 0.02, 0.02, 0.0515), (w / 2 - 0.02, h - 0.02, 0.0515), (-w / 2 + 0.02, h - 0.02, 0.0515))


def braces(I, r, wall):
    """The white struts across two panes behind the glass: ((u, v), (u, v)), from the sill up to the head."""
    m, (p, q) = I.mesh(r), wall
    for (a, y0), (c, y1) in (((p, 0.82), (((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), 2.5)), ((((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), 2.5), (q, 0.82))):
        m.rod("trim_white", (a[0], r.y + y0, a[1]), (c[0], r.y + y1, c[1]), 0.05, 4)


def group(I, r, u, v, start, n=4, tint=BLUE, things=("laptop", "books_open")):
    """A round table with blue shells round it."""
    I.put(r, "ninth_table_round", u, v, 0)
    for k in range(n):
        a = start + 360 * k / n
        s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
        I.put(r, "qu_chair_shell", u + 0.98 * s, v - 0.98 * c, a + 180, tint=tint)
    for k, what in enumerate(things):
        a = math.radians(start + 180 * k)
        I.put(r, what, u + 0.3 * math.sin(a), v - 0.3 * math.cos(a), start + 180 * k, y=0.74, loose=True)


# ---- the rooms ------------------------------------------------------------------------------------------------------------------

def west(I, r, rng):
    """The large lounge: grey sofas along the west windows, high tables between the two columns, blue shells, red chairs at the river."""
    patches(I, r, rng, ("ninth_carpet_warm", "ninth_carpet_warm", "ninth_carpet_dark"))
    for v in (22.4, 28.3):
        column(I, r, 6.3, v, 2.9)
    I.item(r, (6.08, 19.9, 2.72, 6.52, RIVER, 3.62), "#EFEEEA/plaster", solid=False)
    for v in (21.3, 22.2, 23.1, 24.0):                                  # the corner of grey sofas
        I.put(r, "cds_sofa", 1.02, v, 90, tint=GREY)
    for u in (1.92, 2.82, 3.72):
        I.put(r, "cds_sofa", u, 24.02, 0, tint=GREY)
    for v in (25.8, 26.7, 27.6):
        I.put(r, "cds_sofa", 1.02, v, 90, tint=GREY)
    I.put(r, "cds_drum", 2.35, 22.5), I.put(r, "books_pile", 2.3, 22.5, 20, y=0.37, loose=True), I.put(r, "cds_side", 2.0, 26.7)
    I.put(r, "qu_chair_shell", 3.6, 21.8, 285, tint=BLUE), I.put(r, "qu_chair_shell", 3.2, 27.3, 260, tint=BLUE), I.put(r, "qu_chair_shell", 3.1, 26.0, 285, tint=BLUE)
    for v in (24.0, 26.6):                                              # the high tables
        I.put(r, "ninth_table_high", 6.3, v, 90)
        for s in (-1, 1):
            for x in (-0.68, 0, 0.68):
                I.put(r, "qu_stool", 6.3 + s * 0.62, v + x, 90 if s < 0 else 270, tint="#8C8B88") if s > 0 or x else I.put(r, "qu_stool", 6.3 + s * 0.62, v + x, 90, tint="#8C8B88")
        I.put(r, "laptop", 6.45, v - 0.6, 90, y=0.92, loose=True), I.put(r, "books_open", 6.15, v + 0.6, 270, y=0.92, loose=True), I.put(r, "cup_paper", 6.4, v + 0.2, y=0.92, loose=True)
    group(I, r, 9.9, 21.4, 45), group(I, r, 9.9, 24.7, 20, things=("books_open", "laptop")), group(I, r, 9.8, 28.0, 60)
    for u, v, a in ((3.6, 31.3, 25), (5.2, 31.4, 340), (8.2, 31.4, 20), (9.8, 31.2, 335)):
        I.put(r, "cds_swivel", u, v, a, tint=RED)
    I.put(r, "cds_pouffe", 4.4, 30.4, tint=RED), I.put(r, "cds_side", 9.0, 30.6), I.put(r, "cds_pouf_big", 11.2, 30.3, tint=RED)
    I.put(r, "whiteboard_mobile", 6.6, 30.1, 0)
    screen(I, r, 2.0, 19.87, 180, 1.55, 1.05)
    with I.frame(r, 4.63, 19.87, 180) as m:                             # boards of oak round the way to the lifts
        m.box("ninth_slat", -0.9, 0, 0, 0.9, 2.5, 0.03, "-z-y")
        for k in range(1, 10):
            m.box("ninth_deck", -0.9, 0.25 * k - 0.004, 0.03, 0.9, 0.25 * k + 0.004, 0.0312, "-z-x+x-y+y")
    for a in ((4.2, 22.6, 7.6, 24.6, 2.75), (5.0, 24.0, 8.8, 26.2, 2.62), (4.4, 25.8, 7.4, 28.0, 2.75), (8.3, 20.6, 11.2, 22.6, 2.62)):
        lamp_line(I, r, loop(*a[:4], 0.45), a[4])
    braces(I, r, ((0.42, 24.2), (0.42, 27.4))), braces(I, r, ((W1 - 0.1, 24.4), (W1 - 0.1, 28.0)))


def bar(I, r, rng):
    """Oak boards along the river, white ledges at two heights before the glass, slats of oak and lamps overhead."""
    m = I.mesh(r)
    high = lambda v: 2.55 + (COURT - v) * 0.19
    for u in [12.7 + 0.42 * i for i in range(42)]:                       # slats across the strip, below the deck
        if u < 29.9 and not any(abs(u - 14.9 - 3.65 * j) < 0.14 for j in range(5)):
            v0, v1, y0, y1 = 17.14, 18.75, r.y + high(17.14), r.y + high(18.75)
            for x, s in ((u - 0.022, -1), (u + 0.022, 1)):
                q = [(x, y0 - 0.2, v0), (x, y1 - 0.2, v1), (x, y1 - 0.02, v1), (x, y0 - 0.02, v0)]
                m.quad(WARM, *(q if s > 0 else q[::-1]))
            down(m, WARM, u - 0.022, v0, u + 0.022, v1, y0 - 0.2, y1 - 0.2)
            m.quad(WARM, (u + 0.022, y1 - 0.2, v1), (u - 0.022, y1 - 0.2, v1), (u - 0.022, y1, v1), (u + 0.022, y1, v1))
    for j in range(5):
        u, v0, v1 = 14.9 + 3.65 * j, 17.3, 18.7
        if u < 29.6:
            y = high(18.7) - 0.24
            m.box("ninth_white", u - 0.075, r.y + y, v0, u + 0.075, r.y + y + 0.1, v1, "-y"), down(m, WHITE_LIGHT, u - 0.07, v0, u + 0.07, v1, r.y + y)
            I.light(r, u, 18.0, y - 0.1, 0.9)
    kinds = "hhllhhllh"
    for n, kind in enumerate(kinds):
        u = 13.62 + 1.9 * n
        tall = kind == "h"
        q = "ninth_ledge_high" if tall else "ninth_ledge_low"
        I.put(r, q, u, COURT - 0.06, 0)
        for x in (-0.45, 0.42):
            I.put(r, "ninth_stool" if tall else "cds_pouffe", u + x + rng.uniform(-0.05, 0.05), COURT - 0.84, 180, **({} if tall else {"tint": CHAR}))
        y = 1.05 if tall else 0.74
        if n % 2 == 0:
            I.put(r, "laptop", u - 0.45, COURT - 0.36, 0, y=y, loose=True)
        if n % 3 == 1:
            I.put(r, "bottle_water", u + 0.7, COURT - 0.25, 0, y=y, loose=True), I.put(r, "books_open", u + 0.4, COURT - 0.36, 0, y=y, loose=True)
    braces(I, r, ((19.5, COURT - 0.02), (22.8, COURT - 0.02))), braces(I, r, ((26.7, COURT - 0.02), (29.7, COURT - 0.02)))


def blocks(I, r, rng):
    """The middle: soft blocks in red, orange and yellow on both sides of a wall with two televisions, roof lights, lines of light."""
    m = I.mesh(r)
    I.item(r, (21.02, 12.05, 0, 21.24, 15.1, 2.5), "#77787B/plaster"), I.item(r, (21.0, 12.03, 0, 21.26, 15.12, 0.1), "trim_white", solid=False)
    screen(I, r, 21.24, 13.6, 90, 1.5, 1.1), screen(I, r, 21.02, 13.6, 270, 1.5, 1.1)
    for part, u, v, a, t in (("block", 14.1, 14.6, 8, YELLOW), ("long", 15.6, 14.35, 6, ORANGE), ("long", 17.5, 14.0, 12, "#D24A2E"), ("block", 18.95, 13.6, 14, BRICK), ("long", 17.3, 13.05, 10, YELLOW),
                             ("block", 28.1, 13.9, 4, BRICK), ("long", 26.6, 13.8, 2, "#D24A2E"), ("long", 24.65, 13.75, 0, ORANGE), ("long", 25.7, 14.68, 1, BRICK), ("block", 23.15, 13.3, 350, YELLOW)):
        I.put(r, f"ninth_sofa_{part}", u, v, a, tint=t, loose=True)
    for u, v in ((13.4, 13.3), (15.9, 12.95), (19.6, 14.7), (22.4, 14.6), (24.2, 12.6), (27.2, 12.7)):
        I.put(r, "cds_pouffe", u, v, tint=CHAR)
    for u, v in ((16.4, 13.45), (25.6, 12.95)):
        I.put(r, "cds_side", u, v)
    for u in (14.3, 18.0, 23.8, 27.4):                                  # the four roof lights
        u0, v0, u1, v1, y, z = u - 0.75, 12.65, u + 0.75, 13.95, r.y + LINK_H - 0.01, r.y + LINK_H - 0.02
        down(m, "ninth_sky", u0, v0, u1, v1, y)
        for a, c, e, f in ((u0 - 0.03, u1 + 0.03, v0 - 0.03, v0), (u0 - 0.03, u1 + 0.03, v1, v1 + 0.03), (u0 - 0.03, u0, v0, v1), (u1, u1 + 0.03, v0, v1)):
            down(m, "trim_white", a, e, c, f, z)
    zig = lambda s: [(s, 11.5), (s + 3.2, 11.5), (s + 3.2, 12.2), (s + 4.4, 12.2), (s + 4.4, 15.4), (s + 2.6, 15.4), (s + 2.6, 14.5), (s, 14.5)]
    lamp_line(I, r, zig(14.6), 2.72, power=0.9), lamp_line(I, r, zig(23.2), 2.72, power=0.9)
    for u in (13.2, 20.2, 22.0, 29.3):
        for v in (11.6, 16.0):
            I.ceil_put(r, "downlight", u, v)
    I.put(r, "whiteboard_mobile", 20.0, 11.6, 0)


def meeting(I, r, n, rng):
    """White tables on castors, red chairs of net, a television, a whiteboard, the city outside."""
    u0, u1 = r.rect[0], r.rect[2]
    c, v = (u0 + u1) / 2, 8.95
    if n == 1:
        for x in (-0.375, 0.375):
            I.put(r, "ninth_table_flip", c - 0.05, v + x, 0, loose=True)
        places = [(c - 0.5, 1.12), (c + 0.4, 1.12), (c - 0.5, -1.12), (c + 0.4, -1.12)]
    else:
        for x in (-0.905, 0.905):
            I.put(r, "ninth_table_flip", c + x, v, 0, loose=True)
        places = [(c + x, s * 0.75) for x in (-1.35, -0.45, 0.45, 1.35) for s in (-1, 1)]
    for u, s in places:
        I.put(r, "ninth_chair_net", u + rng.uniform(-0.05, 0.05), v + s, (0 if s > 0 else 180) + rng.uniform(-9, 9), tint=RED, tint2=WINE)
    screen(I, r, u1 if n == 0 else u0, 9.0, 270 if n == 0 else 90, 1.5, 1.0)
    I.wall_put(r, "whiteboard", "left" if n == 0 else "right", 9.0, y=0.0)
    I.put(r, "laptop", c - 0.6, v - 0.2, 180, y=0.735, loose=True), I.put(r, "laptop", c + 0.6, v + 0.2, 0, y=0.735, loose=True), I.put(r, "papers", c, v, 30, y=0.735, loose=True), I.put(r, "mug", c + 0.15, v - 0.2, y=0.735, loose=True)
    m = I.mesh(r)
    for u in ((c,) if n == 1 else (c - 1.6, c + 1.6)):                  # square lamps on wires
        y = r.y + 2.48
        m.box("ninth_white", u - 0.32, y, v - 0.32, u + 0.32, y + 0.08, v + 0.32, "-y"), down(m, WHITE_LIGHT, u - 0.3, v - 0.3, u + 0.3, v + 0.3, y)
        m.rod("ninth_leg", (u, y + 0.08, v), (u, r.y + 2.79, v), 0.005, 3)
        I.light(r, u, v, 2.4, 1.0)


def seminars(I, r, rng):
    """Twenty red chairs round a hollow square of white tables; the lines of light above it follow the square."""
    patches(I, r, rng, ("ninth_carpet_warm", "ninth_carpet_dark"), 0.25)
    column(I, r, 36.5, 22.1, 2.95)
    I.item(r, (36.28, 19.9, 2.75, 36.72, 28.23, 3.62), "#EFEEEA/plaster", solid=False)
    N, S, c = 26.65, 23.45, 38.75
    for x in (-1.81, 0, 1.81):
        for v, a in ((N, 0), (S, 180)):
            I.put(r, "ninth_table_flip", c + x, v, a, loose=True)
            for d in (-0.45, 0.45):
                I.put(r, "ninth_chair_net", c + x + d, v + (0.72 if a == 0 else -0.72), a + rng.uniform(-10, 10), tint=RED, tint2=WINE)
    for s in (-1, 1):
        for v in (24.43, 25.67):
            I.put(r, "ninth_table_flip_short", c + s * 2.34, v, 90 if s < 0 else 270, loose=True)
            I.put(r, "ninth_chair_net", c + s * 3.06, v, (90 if s < 0 else 270) + rng.uniform(-10, 10), tint=RED, tint2=WINE)
    for u, v, a, what in ((37.4, N, 0, "laptop"), (39.2, N, 0, "books_open"), (41.0, S, 180, "laptop"), (38.3, S, 180, "papers"), (41.1, 24.7, 270, "laptop"), (36.4, 25.6, 90, "mug")):
        I.put(r, what, u, v, a, y=0.735, loose=True)
    screen(I, r, 39.1, 19.87, 180, 1.9, 1.05)
    I.wall_put(r, "whiteboard", "front", 41.5), I.put(r, "lectern_media", 37.7, 20.9, 180, tint="#E8E8E4")
    lamp_line(I, r, loop(36.6, 23.3, 40.9, 26.8, 0.5), 2.68, power=0.8), lamp_line(I, r, loop(38.4, 21.0, 41.6, 24.6, 0.5), 2.56, power=0.8)
    braces(I, r, ((E1 - 0.1, 22.4), (E1 - 0.1, 26.6)))


def east(I, r, rng):
    """The strip of lounge round the seminar room, at the windows to the court and the river."""
    patches(I, r, rng, ("ninth_carpet_warm", "ninth_carpet_warm", "ninth_carpet_dark"))
    column(I, r, 36.5, 28.85, 2.95, 0.34)
    group(I, r, 31.75, 25.2, 45, 3), group(I, r, 32.0, 30.5, 20), group(I, r, 38.7, 30.6, 45, things=("books_open", "laptop"))
    for u, v, a in ((35.0, 31.3, 10), (41.4, 31.5, 340), (41.7, 29.8, 290)):
        I.put(r, "cds_swivel", u, v, a, tint=RED)
    I.put(r, "cds_side", 34.2, 31.5), I.put(r, "cds_pouf_big", 35.9, 30.4, tint=RED)
    for v in (21.2, 22.1, 23.0):
        I.put(r, "cds_sofa", 30.85, v, 90, tint=GREY)
    I.put(r, "cds_side", 31.75, 22.1)
    lamp_line(I, r, loop(30.9, 24.0, 32.8, 27.6, 0.45), 2.62), lamp_line(I, r, loop(34.5, 29.4, 40.2, 31.5, 0.45), 2.7)


def practice(I, r):
    """A room in a room, so that nobody hears it: grey foam on the walls, a piano, drums, stands."""
    for wall, n, span in (("left", 1, (5.9, 7.9)), ("right", 3, (5.8, 9.8)), ("front", 3, (7.9, 11.4)), ("back", 3, (7.9, 11.4))):
        for i in range(n):
            at = span[0] + (span[1] - span[0]) * (i + 0.5) / n
            with I.on_wall(r, wall, at, 1.0) as m:
                w = min(1.0, (span[1] - span[0]) / n * 0.86)
                m.box("ninth_foam" if i % 2 == 0 else I.mat("#A83A32/fabric"), -w / 2, 0, 0, w / 2, 1.2, 0.05, "-z")
    I.wall_put(r, "piano_upright", "front", 8.6), I.put(r, "stool_piano", 8.6, 6.55, 0)
    I.put(r, "drum_kit", 10.7, 6.5, 180) if "drum_kit" in I.kit.parts else None
    I.put(r, "chair_stack", 8.6, 8.4, 160, tint=RED), I.put(r, "chair_stack", 10.2, 8.9, 0, tint=RED), I.put(r, "music_stand", 9.0, 7.65, 0), I.put(r, "music_stand", 10.0, 8.1, 180)
    I.put(r, "speaker_floor", 11.4, 9.6, 315) if "speaker_floor" in I.kit.parts else None
    for u in (8.8, 10.6):
        for v in (6.6, 8.8):
            I.ceil_put(r, "troffer_square", u, v)


def silent(I, r, rng):
    """Desks along the walls and a table in the middle, for those who want it quiet."""
    I.put(r, "ninth_table_flip", 40.0, 17.75, 0)
    for u, s in ((39.55, 1), (40.45, 1), (39.55, -1), (40.45, -1)):
        I.put(r, "ninth_chair_net", u, 17.75 + 0.75 * s, 0 if s > 0 else 180, tint=RED, tint2=WINE)
    I.put(r, "qu_chair_shell", 41.6, 19.0, 45, tint=BLUE), I.put(r, "cds_side", 42.3, 18.4)
    I.wall_put(r, "bookcase_low", "back", 39.0, tint="#C9A06C") if "bookcase_low" in I.kit.parts else None
    I.wall_put(r, "whiteboard", "front", 40.2)
    I.put(r, "books_open", 39.6, 17.95, 0, y=0.735, loose=True), I.put(r, "laptop", 40.4, 17.55, 180, y=0.735, loose=True)
    lamp_line(I, r, loop(38.9, 17.2, 41.1, 18.4, 0.3), 2.3)
    for u in (38.2, 42.0):
        I.ceil_put(r, "downlight", u, 16.6), I.ceil_put(r, "downlight", u, 19.0)
