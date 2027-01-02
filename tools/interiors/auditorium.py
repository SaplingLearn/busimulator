"""602 Commonwealth Avenue, the domed auditorium of 1907: foyer, one great hall with a gallery on three sides, a platform.

READ: 685 fixed seats, a balcony, a sloped floor with carpet, a stage, twelve feet of chalkboard, a screen; a dome, and an architect
of theatres who was asked for a clear view of the platform. No plan and no photograph of the inside was found, so every place and
every shape is an ESTIMATE, fitted to the outside: the gallery's floor lies between its two lower rows of windows, and the dome
inside stands under the one on the roof. Item by item: refs/survey/auditorium-inside.md.

Plan: u west along the avenue, v into the block. The hall's own floor is the lowest place, before the platform; its seats stand on
strips that rise 4 cm a row towards the foyer.
"""
import math

from ._builder import band, arch_curve
from ._materials import M
from ._plans import doors_first
from .chapel import face

REF = "way/337210330"
BUILDINGS = {REF}

MATERIALS = {
    "aud_cream": M("#E8DCC0", "plaster"), "aud_mould": M("#F3EBD8"), "aud_dome": M("#DDE3DC", "plaster"), "aud_rib": M("#EFE4C6"),
    "aud_gold": M("#B08D45", "metal", gloss=0.35), "aud_oak": M("#8A5A34", "wood", gloss=0.2), "aud_boards": M("#A9774A", "boards", 0.09, 0.08, 0.25),
    "aud_carpet": M("#5A4A44", "carpet"), "aud_floor": M("#7A756C", "concrete"), "aud_check": M((170, 164, 154), "checker", 0.45, 0.42, 0.35),
    "aud_marble": M("#D8D3C6", "stone", 0.9, 0.12, 0.3), "aud_base": M("#6E675C", "stone", 0.9, 0.1, 0.2), "aud_iron": M((44, 42, 42), gloss=0.2),
    "aud_pad": M("#6E2430", "fabric"), "aud_cove": M((255, 232, 190), glow=0.9, glow_on="always"), "aud_nose": M("#C9B27A"),
}
SLOPE, ROW = 0.04, 0.92                                     # m a row
SEAT, ROWS, FIRST = 0.52, 16, 8.55                          # a seat's width; rows; the back edge of the last one
LOW = SLOPE * (ROWS - 1)                                    # how far the floor falls
WALL, BACK = 6.7, 6.9                                       # between foyer and hall
GAL, RIM = 4.55, 11.0                                       # the gallery's floor, the ceiling round the dome
ARM, ARM_END = 3.0, 24.7                                    # how far the gallery's arms stand out, where they end
STAGE, STAGE_Y = 25.3, 0.34
DOME_R, DRUM, TOP = 5.3, 11.9, 15.3
Z = lambda u, v, y: (u, y, v)


def parts(K):
    for n in (7, 8):
        _seats(K, n)
    p = K.part("aud_pendant", "ceiling", "lamp")           # a bowl of pale glass in a bronze ring on a long rod
    for m, n in ((p, 12), (p.far, 6)):
        m.cyl("aud_iron", 0, 0, -3.0, 0, 0.014, n=4, caps=False)
        m.lathe("lamp_warm", 0, 0, [(0.06, -3.44), (0.3, -3.36), (0.43, -3.18), (0.45, -3.06)], n=n)
        m.cyl("aud_gold", 0, 0, -3.08, -3.0, 0.47, n=n)
    for k in range(3):
        a = 2.1 * k
        p.rod("aud_gold", (0.44 * math.cos(a), -3.02, 0.44 * math.sin(a)), (0, -2.45, 0), 0.01, 4)
    p.light(0, -3.3, 0, 5.0)
    p = K.part("aud_bowl", "ceiling", "lamp")              # close to the ceiling under the gallery
    for m, n in ((p, 10), (p.far, 6)):
        m.lathe("lamp_warm", 0, 0, [(0.05, -0.17), (0.13, -0.14), (0.18, -0.05)], n=n)
        m.cyl("aud_gold", 0, 0, -0.05, 0, 0.2, n=n)
    p.light(0, -0.3, 0, 1.0)


def _seats(K, n):
    """n folding seats side by side, tipped up; the row looks along +z. Nobody sits in them by himself (NO_SEAT in src/inside-places.js)."""
    p = K.part(f"aud_seat_theatre_{n}", "floor", "seat")
    f, x0 = p.far, -n * SEAT / 2
    for k in range(n):
        a, c = x0 + k * SEAT + 0.03, x0 + (k + 1) * SEAT - 0.03
        q = (a, 0.34, -0.10), (c, 0.34, -0.10), (c, 0.88, -0.22), (a, 0.88, -0.22)         # the back, leaning: its front side
        r = [(x, y, z - 0.035) for x, y, z in q]
        p.quad("aud_oak", r[1], r[0], r[3], r[2]), p.quad("aud_oak", q[3], q[2], r[2], r[3]), p.quad("aud_oak", *q)
        p.quad("aud_pad", (a + 0.03, 0.42, -0.085), (c - 0.03, 0.42, -0.085), (c - 0.03, 0.83, -0.18), (a + 0.03, 0.83, -0.18))
        p.box("aud_pad", a + 0.01, 0.40, -0.05, c - 0.01, 0.78, 0.02, "-z-y")              # the seat, tipped up
        p.quad("aud_oak", (a + 0.01, 0.40, 0.024), (c - 0.01, 0.40, 0.024), (c - 0.01, 0.78, 0.024), (a + 0.01, 0.78, 0.024))
        f.quad("aud_oak", (a, 0.36, 0.0), (c, 0.36, 0.0), (c, 0.88, -0.20), (a, 0.88, -0.20))
    f.quad("aud_oak", (-x0 - 0.03, 0.36, -0.13), (x0 + 0.03, 0.36, -0.13), (x0 + 0.03, 0.88, -0.25), (-x0 - 0.03, 0.88, -0.25))
    f.quad("aud_pad", (x0 + 0.03, 0.88, -0.20), (-x0 - 0.03, 0.88, -0.20), (-x0 - 0.03, 0.88, -0.25), (x0 + 0.03, 0.88, -0.25))
    for k in range(n + 1):
        x = x0 + k * SEAT
        p.box("aud_iron", x - 0.016, 0, -0.14, x + 0.016, 0.56, 0.02, "-y+y")
        p.box("aud_oak", x - 0.026, 0.56, -0.17, x + 0.026, 0.59, 0.09)
    p.solid(x0, -0.24, -x0, 0.06, 0.88)


def rows_of(n):
    """A row of n seats as parts of 7 and 8: [(seats, middle from the row's middle), ...]."""
    eights = next(k for k in range(9) if (n - 8 * k) % 7 == 0 and n >= 8 * k)
    out, x = [], -n * SEAT / 2
    for k in [8] * eights + [7] * ((n - 8 * eights) // 7):
        out.append((k, x + k * SEAT / 2))
        x += k * SEAT
    return out


def level(v):
    """The hall's floor at v, above its lowest place."""
    return LOW - SLOPE * min(ROWS - 1, max(0, math.floor((v - FIRST) / ROW + 1e-6)))


def ring(m, mat, c, prof, n=48):
    """A moulding round the dome: prof [(radius, y), ...] seen from inside and below."""
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
            p = [Z(c[0] + r * math.cos(t), c[1] + r * math.sin(t), y) for r, t, y in ((r0, a, y0), (r0, b, y0), (r1, b, y1), (r1, a, y1))]
            p = [q for i, q in enumerate(p) if math.dist(q, p[i - 1]) > 1e-4]
            if len(p) > 2:
                face(m, mat, p, (c[0], min(y0, y1) - 1.5, c[1]))


def ceiling(m, rect, c):
    """The flat ceiling with the round hole, the drum with its ring of lamps, the dome and its ribs."""
    u0, v0, u1, v1 = rect
    n = 48
    angles = sorted({2 * math.pi * k / n for k in range(n)} | {math.atan2(v - c[1], u - c[0]) % (2 * math.pi) for u in (u0, u1) for v in (v0, v1)})

    def rim(t):
        x, y = math.cos(t), math.sin(t)
        k = min(((u1 if x > 0 else u0) - c[0]) / x if abs(x) > 1e-9 else 1e9, ((v1 if y > 0 else v0) - c[1]) / y if abs(y) > 1e-9 else 1e9)
        return c[0] + x * k, c[1] + y * k
    for a, b in zip(angles, angles[1:] + [angles[0] + 2 * math.pi]):
        p, q = rim(a), rim(b)
        face(m, "aud_cream", [Z(c[0] + DOME_R * math.cos(a), c[1] + DOME_R * math.sin(a), RIM), Z(c[0] + DOME_R * math.cos(b), c[1] + DOME_R * math.sin(b), RIM), Z(*q, RIM), Z(*p, RIM)], (c[0], 0, c[1]))
    ring(m, "aud_mould", c, [(DOME_R + 0.55, RIM), (DOME_R + 0.5, RIM - 0.12), (DOME_R + 0.1, RIM - 0.16), (DOME_R - 0.02, RIM - 0.05), (DOME_R, RIM + 0.02)])
    ring(m, "aud_cream", c, [(DOME_R, RIM), (DOME_R, DRUM - 0.25)])
    ring(m, "aud_gold", c, [(DOME_R, DRUM - 0.25), (DOME_R - 0.1, DRUM - 0.2), (DOME_R - 0.1, DRUM - 0.12)])
    ring(m, "aud_cove", c, [(DOME_R - 0.1, DRUM - 0.12), (DOME_R - 0.02, DRUM)])
    arc = [(DOME_R * math.cos(t) - 0.02, DRUM + (TOP - DRUM) * math.sin(t)) for t in (math.pi / 2 * k / 8 for k in range(9))]
    arc[-1] = (0.0, TOP)
    ring(m, "aud_dome", c, arc, 32)
    for k in range(16):                                    # its ribs run up to a flat boss
        a = 2 * math.pi * k / 16
        for (r0, y0), (r1, y1) in zip(arc[:-1], arc[1:-1] + [(0.5, TOP - 0.06)]):
            w0, w1 = 0.13 * r0 / DOME_R + 0.04, 0.13 * r1 / DOME_R + 0.04
            P = lambda r, s, y: Z(c[0] + r * math.cos(a) - s * math.sin(a), c[1] + r * math.sin(a) + s * math.cos(a), y)
            face(m, "aud_rib", [P(r0 - 0.07, -w0, y0), P(r0 - 0.07, w0, y0), P(r1 - 0.05, w1, y1 - 0.05), P(r1 - 0.05, -w1, y1 - 0.05)], (c[0], DRUM - 1, c[1]))
            for s in (-1, 1):
                face(m, "aud_rib", [P(r0 - 0.07, s * w0, y0), P(r0 + 0.02, s * w0, y0), P(r1 + 0.02, s * w1, y1), P(r1 - 0.05, s * w1, y1 - 0.05)], P(r0, s * 9, y0 - 1))
    ring(m, "aud_gold", c, [(0.62, TOP - 0.1), (0.56, TOP - 0.16), (0.0, TOP - 0.2)], 16)


def pilaster(m, wall, v, y0, y1, u, s):
    """A flat pilaster on a side wall at u (s: into the room)."""
    a, b = sorted((u, u + s * 0.12))
    m.box("aud_mould", a, y0, v - 0.3, b, y1 - 0.45, v + 0.3, "-y+y")
    for k, (d, h) in enumerate(((0.16, 0.45), (0.22, 0.28), (0.28, 0.12))):
        a, b = sorted((u, u + s * d))
        m.box("aud_mould" if k != 1 else "aud_gold", a, y1 - h, v - 0.3 - d / 3, b, y1 - (0.28, 0.12, 0.0)[k], v + 0.3 + d / 3, "+y" if k == 2 else "")


def build(I, b):
    door = b.doors[0]
    u0, v0, u1, v1 = b.area()
    mid = (u0 + u1) / 2
    I.floor(0, 0.0, 3.95, "1")
    I.floor(1, GAL, RIM - GAL, "2")
    look = dict(wall_mat="aud_cream", ceil_mat="aud_mould", skirting="aud_base", window_trim="aud_mould", lamps="always")
    foyer = I.room("foyer", 0, rect=(u0, v0, u1, WALL), floor_mat="aud_check", dado=("aud_marble", 1.2), crown="aud_mould", **look)
    hall = I.room("auditorium", 0, rect=(u0, BACK, u1, v1), y=-LOW, h=TOP + 0.3 + LOW, floor_mat="aud_carpet", dado=("aud_oak", 1.1), use="theatre", **look)
    gallery = I.room("gallery", 1, rect=(u0, v0, u1, WALL), floor_mat="aud_carpet", dado=("aud_oak", 1.0), use="theatre", **look)
    doors_first(I, b)
    I.entry(foyer, door)

    # ---- ways: three pairs of doors, a stair in each corner, three wide openings above
    for u in (6.43, mid, 15.0):
        I.door(foyer, hall, at=u, w=1.5, h=2.3, leaves=2, leaf="door_oak", frame="aud_oak", style="vision", into=foyer, y=0.0)
    left, right = (u0 + 0.06, 0.55, u0 + 2.3, 5.35), (u1 - 2.3, 0.55, u1 - 0.06, 5.35)
    for rect, turn in ((left, "left"), (right, "right")):
        I.stair(foyer, gallery, rect, up="front", kind="dogleg", turn=turn, mat="aud_marble", rail="iron", side="aud_cream", runner="aud_pad")
    arches = [(u0 + 0.25, u0 + ARM - 0.1, GAL), (u0 + ARM + 0.3, u1 - ARM - 0.3, GAL + 0.95), (u1 - ARM + 0.1, u1 - 0.25, GAL)]
    for a, c, y in arches:
        o = I.opening(gallery, hall, at=(a + c) / 2, w=c - a, h=RIM - 0.55 - y, frame=None, y=y)
        I.arch(o, 1.2 if y == GAL else 1.5, "segment" if y > GAL else "round", "aud_cream", case="aud_mould", w=0.18, d=0.05, n=10)

    _hall(I, b, hall, (u0, BACK, u1, v1), mid)
    _gallery(I, gallery, hall, (u0, v0, u1, WALL), mid, arches[1])
    _foyer(I, foyer, door, (u0, v0, u1, WALL), mid, (left, right))


def _hall(I, b, r, rect, mid):
    u0, v0, u1, v1 = rect
    m = I.mesh(r)
    # ---- the floor: a strip a row, and a wide one at the doors
    at = [FIRST + ROW * k for k in range(ROWS)]
    for k in range(ROWS - 1):
        I.platform(r, (u0, v0 if k == 0 else at[k], u1, at[k + 1]), -SLOPE * k, "aud_carpet", edge="aud_floor")
    # ---- the gallery's arms: an aisle at the wall, the back row a step higher than the front one
    for s, a in ((1, u0), (-1, u1)):
        X = lambda d: a + s * d
        q = lambda d0, d1, e0, e1: (min(X(d0), X(d1)), e0, max(X(d0), X(d1)), e1)
        I.platform(r, q(0, ARM, v0, ARM_END), GAL, "aud_carpet", edge="aud_mould", base=GAL - 0.42)
        I.platform(r, q(0, 1.95, v0 + 1.0, ARM_END), GAL + 0.16, "aud_carpet", edge="aud_floor", base=GAL)
        under = q(0, ARM, v0, ARM_END)
        face(m, "aud_mould", [Z(under[0], under[1], GAL - 0.425), Z(under[2], under[1], GAL - 0.425), Z(under[2], under[3], GAL - 0.425), Z(under[0], under[3], GAL - 0.425)], (mid, 0, 15))
        front(I, r, m, (X(ARM - 0.1), v0), (X(ARM - 0.1), ARM_END), GAL, -s, 0)
        front(I, r, m, (X(0), ARM_END - 0.1), (X(ARM), ARM_END - 0.1), GAL, 0, 1)
        for v in (9.06, 12.33, 15.6, 18.87, 22.14):        # slim columns at the edge of the side aisle
            c = X(1.18)
            m.cyl("aud_mould", c, v, -LOW, GAL - 0.42, 0.085, n=10, caps=False)
            m.cyl("aud_gold", c, v, GAL - 0.62, GAL - 0.56, 0.11, n=10)
            m.cyl("aud_mould", c, v, GAL - 0.56, GAL - 0.42, 0.12, r1=0.17, n=10, caps=False)
            I.solid(r, (c - 0.09, v - 0.09, c + 0.09, v + 0.09), -LOW, GAL - 0.42)
            I.ceil_put(r, "aud_bowl", X(2.1), v + 1.63, drop=r.y + r.h - (GAL - 0.43), loose=True)
        turn = 90 if s > 0 else 270
        for c in (v0 + 1.1 + 7.5 * SEAT, ARM_END - 0.3 - 7.5 * SEAT):
            for d, y in ((1.5, GAL + 0.16), (2.42, GAL)):
                for n, x in rows_of(15):
                    I.put(r, f"aud_seat_theatre_{n}", X(d), c + x, turn, y=y - r.y)
    # ---- the seats below: 8 + 14 + 8 a row; three places for wheelchairs in the last one
    for k, v in enumerate(at):
        y = -SLOPE * k - r.y
        for c, n in ((mid - 7 * SEAT - 1.25 - 4 * SEAT, 8), (mid, 14), (mid + 7 * SEAT + 1.25 + 4 * SEAT, 8)):
            if k == 0 and n == 14:                         # 11 of 14: what is left of the row is open floor
                I.put(r, "aud_seat_theatre_7", mid - 3.5 * SEAT, v + 0.34, 180, y=y)
                I.row(r, "seat_theatre", (mid + 0.5 * SEAT + 0.02, v + 0.34), (mid + 3.5 * SEAT + 0.1, v + 0.34), 4, 180, y=y, tint="#6E2430", tint2="#8A5A34")
                continue
            for q, x in rows_of(n):
                I.put(r, f"aud_seat_theatre_{q}", c + x, v + 0.34, 180, y=y)
    # ---- the platform: a bowed front, steps at both ends
    half, deep = 6.2, v1 - STAGE
    bow = [(mid + half * math.cos(t), STAGE + 0.75 - 0.95 * math.sin(t)) for t in (math.pi * k / 10 for k in range(11))]
    I.platform(r, [(mid + half, v1), (mid - half, v1)] + bow[::-1], STAGE_Y, "aud_boards", edge="aud_oak")
    for p, q in zip(bow, bow[1:]):
        face(m, "aud_nose", [Z(*p, STAGE_Y - 0.06), Z(*q, STAGE_Y - 0.06), Z(*q, STAGE_Y + 0.004), Z(*p, STAGE_Y + 0.004)], (mid, 0, 10))
    I.steps(r, (mid - half - 1.5, v1 - 3.0, mid - half, v1 - 1.6), -LOW, STAGE_Y, up="right", mat="aud_boards")
    I.steps(r, (mid + half, v1 - 3.0, mid + half + 1.5, v1 - 1.6), -LOW, STAGE_Y, up="left", mat="aud_boards")
    # ---- behind it a wide shallow arch round a plain wall, board and screen
    with I.on_wall(r, "back", mid) as w:
        base = STAGE_Y - r.y
        pts = [(x - 5.6, y) for x, y in arch_curve("segment", 11.2, 6.9 - r.y, 1.9, 14)]
        line = [(-5.6, base)] + pts + [(5.6, base)]
        band(w, "aud_mould", line, 0.42, 0.0, 0.16)
        band(w, "aud_gold", [(x * 0.985, y - 0.05) for x, y in line], 0.07, 0.0, 0.19)
        w.poly("aud_dome", [(x, y, 0.006) for x, y in [(-5.6, base), (5.6, base)] + pts[::-1]])
    I.wall_put(r, "blackboard_sliding", "back", mid, y=STAGE_Y - r.y, off=0.01, loose=True)
    with I.on_wall(r, "back", mid) as w:                   # the screen over it, in its case
        y = 3.5 - r.y
        w.box("aud_iron", -2.5, y, 0.02, 2.5, y + 2.9, 0.06, "-z")
        w.quad("laminate_white", (-2.42, y + 0.08, 0.065), (2.42, y + 0.08, 0.065), (2.42, y + 2.82, 0.065), (-2.42, y + 2.82, 0.065))
        w.box("aud_mould", -2.65, y + 2.9, 0.0, 2.65, y + 3.1, 0.2, "-z")
    up = STAGE_Y - r.y
    I.put(r, "lectern_media", mid - 3.9, STAGE + 1.5, 0, y=up, tint="#8A5A34")
    t = I.put(r, "table_library_plain", mid + 2.0, STAGE + 2.0, 0, y=up, tint="#8A5A34")
    I.put(r, "bottle_water", t["u"] + 0.5, t["v"], y=up + 0.75, loose=True), I.put(r, "papers", t["u"] - 0.4, t["v"] - 0.05, 8, y=up + 0.75, loose=True)
    for d in (-0.65, 0.05, 0.75):
        I.put(r, "chair_library", t["u"] + d, t["v"] + 0.85, 0, y=up, tint="#8A5A34")
    I.put(r, "piano_grand", mid + 4.6, v1 - 1.9, 300, y=up)
    for s, wall in ((-1, "left"), (1, "right")):           # a plain door on either side of it, closed
        I.shut_door(r, "back", mid + s * 8.9, leaf="door_oak", frame="aud_oak")
        I.wall_put(r, "exit_wall", "back", mid + s * 8.9, y=0.35)
    # ---- walls: pilasters between the windows, a cornice, a ceiling with its dome
    ceiling(m, rect, (mid, 15.6))
    vs = sorted({round(w.v, 1) for w in b.windows if w.facing > 260 and w.facing < 280 and w.v > BACK})
    edges = [(p + q) / 2 for p, q in zip(vs, vs[1:])]
    for u, s in ((u0, 1), (u1, -1)):
        for v in edges:
            pilaster(m, None, v, GAL + 0.16 if v < ARM_END else -LOW, RIM - 0.3, u, s)
        for d, lo, hi, mat in ((0.3, RIM - 0.3, RIM, "aud_mould"), (0.34, RIM - 0.2, RIM - 0.14, "aud_gold")):
            a, c = sorted((u, u + s * d))
            m.box(mat, a, lo, v0, c, hi, v1, "+y-z+z")
    for v, s in ((v0, 1), (v1, -1)):
        a, c = sorted((v, v + s * 0.3))
        m.box("aud_mould", u0 + 0.3, RIM - 0.3, a, u1 - 0.3, RIM, c, "+y-x+x")
    for u, v in ((u0 + 4.0, 9.0), (u1 - 4.0, 9.0), (u0 + 4.0, 23.4), (u1 - 4.0, 23.4)):
        I.ceil_put(r, "aud_pendant", u, v, drop=r.y + r.h - RIM)
    for k in range(6):                                     # the ring of lamps at the foot of the dome
        a = math.pi / 3 * k
        I.light(r, mid + 4.4 * math.cos(a), 15.6 + 4.4 * math.sin(a), DRUM - 0.6 - r.y, 3.0)
    for d in (-3, 0, 3):                                   # the platform's own light
        I.light(r, mid + d, STAGE + 0.6, 6.3 - r.y, 2.2)
    for wall in ("left", "right"):
        for v in (8.0, 24.4):
            I.wall_put(r, "sconce_globe", wall, v - 0.55, y=LOW * (v < 12) + 0.1)
        for w in vs:
            if w < 23:
                I.wall_put(r, "radiator_column", wall, w, y=level(w) + 0.0, tint="#D8CFB8")
    for u in (4.3, 17.1):
        I.wall_put(r, "exit_wall", "front", u, y=LOW + 0.2)
    I.wall_put(r, "extinguisher", "front", 8.3, y=LOW)
    I.wall_put(r, "switch_double", "front", 7.5, y=LOW)


def front(I, r, m, p, q, y, du, dv):
    """The gallery's front: cream panels with a gold line on the side of the hall, an oak rail. (du, dv) looks into the gallery's
    back for the arms' sides, 1 along v for their ends."""
    a, c = (min(p[0], q[0]), min(p[1], q[1])), (max(p[0], q[0]), max(p[1], q[1]))
    along = 1 if c[1] - a[1] > c[0] - a[0] else 0
    t = 0.07
    box = lambda mat, lo, hi, d, s0=0.0, s1=None: (m.box(mat, a[0] - d, lo, a[1] + s0, a[0] + d, hi, a[1] + s1 if s1 else c[1]) if along else m.box(mat, a[0] + s0, lo, a[1] - d, a[0] + s1 if s1 else c[0], hi, a[1] + d))
    box("aud_mould", y - 0.42, y + 0.93, t)
    box("aud_oak", y + 0.93, y + 1.0, 0.11)
    box("aud_gold", y + 0.70, y + 0.74, t + 0.012)
    box("aud_mould", y - 0.42, y - 0.26, t + 0.06)
    L = c[along] - a[along]
    n = max(1, round(L / 1.63))
    for k in range(n):                                     # raised fields between the posts
        box("aud_cream", y - 0.12, y + 0.60, t + 0.02, L * k / n + 0.16, L * (k + 1) / n - 0.16)
    I.solid(r, (a[0] - t, a[1], a[0] + t, c[1]) if along else (a[0], a[1] - t, c[0], a[1] + t), y - 0.4, y + 1.05)


def _gallery(I, r, hall, rect, mid, view):
    u0, v0, u1, v1 = rect
    a, c = u0 + 2.75, u1 - 2.75
    top = [v1 - 1.05 - ROW * k for k in range(4)]          # the lower edge of each row's step
    for k in range(1, 4):
        I.platform(r, (a, top[k] if k < 3 else v0, c, top[k - 1]), GAL + 0.16 * k, "aud_carpet", edge="aud_floor")
    for k in range(4):                                     # 22 a row
        for n, x in rows_of(22):
            I.put(r, f"aud_seat_theatre_{n}", mid + x, top[k] + 0.30, 180, y=0.16 * k)
    m = I.mesh(r)
    m.box("aud_oak", view[0] - 0.1, GAL + 0.95, v1 - 0.06, view[1] + 0.1, GAL + 1.02, v1 + 0.1)
    for u in (u0 + 1.2, mid - 5, mid, mid + 5, u1 - 1.2):
        I.ceil_put(r, "aud_bowl", u, 3.2 if abs(u - mid) < 6 else 6.0)
        I.light(r, u, 3.2, 4.2, 1.5)
    for u in (4.3, 17.1):
        I.wall_put(r, "exit_wall", "front", u, y=0.9)
    I.wall_put(r, "extinguisher", "front", 4.3, y=0.48)
    I.wall_put(r, "switch", "front", 17.1, y=0.48)


def _foyer(I, r, door, rect, mid, stairs):
    u0, v0, u1, v1 = rect
    m = I.mesh(r)
    for u in (u0 + 3.3, mid - 2.9, mid + 2.9, u1 - 3.3):   # flat beams from pier to pier
        m.box("aud_mould", u - 0.16, r.h - 0.22, v0, u + 0.16, r.h, v1, "+y-z+z")
    for u in (mid - 5.3, mid, mid + 5.3):
        I.ceil_put(r, "pendant_lantern", u, 3.4, tint="#B08D45")
        I.light(r, u, 3.4, 2.7, 1.4)
    for s, q in zip((1, -1), stairs):
        I.ceil_put(r, "aud_bowl", (q[0] + q[2]) / 2, 6.1)
    I.put(r, "doormat", door.u, v0 + 0.75, 0)
    for u in (mid - 2.15, mid + 2.15):
        I.put(r, "bench_wood", u, v1 - 0.32, 0, tint="#8A5A34")
        I.wall_put(r, "poster", "back", u, y=0.25)
    for u, part in ((4.25, "noticeboard_large"), (17.2, "noticeboard_large")):
        I.wall_put(r, part, "back", u, tint="#8A5A34")
    for u in (4.2, 14.0):
        I.wall_put(r, "radiator_column", "front", u, tint="#D8CFB8")
    I.wall_put(r, "table_console", "front", 7.45, tint="#8A5A34")
    I.put(r, "flowers", 7.45, v0 + 0.22, y=0.8, loose=True)
    I.wall_put(r, "stand_brochures", "front", 10.75, tint="#8A5A34")
    I.put(r, "stanchion", mid - 1.2, 4.9), I.put(r, "stanchion", mid + 1.2, 4.9)
    I.put(r, "plant_palm", u0 + 2.85, v0 + 0.5, tint="#8E8373"), I.put(r, "plant_palm", u1 - 2.85, v0 + 0.5, tint="#8E8373")
    I.wall_put(r, "exit_wall", "front", door.u + 1.3, y=0.45)
    I.wall_put(r, "extinguisher", "back", 8.15)
    I.wall_put(r, "switch_double", "front", 10.15)
    I.wall_put(r, "bin_waste", "back", 13.5)
