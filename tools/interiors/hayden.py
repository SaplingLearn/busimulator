"""685 Commonwealth Avenue: the performance center in the middle of the building of 1948, its foyers, and the ground floor of the wings.

READ: 515 fixed seats on a main floor and a balcony, a projection booth behind the balcony; a proscenium 12.50 m wide and 5.42 m high, a
stage 1.09 m over the floor before it and 9.3 m deep, an apron of 3.6 m, no room to fly scenery; two catwalks over the seats 7.2 m above
the stage; a main curtain of peacock green that is gathered upwards; a shell of ten tall panels for orchestras; two long grand pianos,
grey chairs, black music stands, a walnut lectern; steps at all the doors to the avenue. All places below follow from these numbers
and from the outline. Colours of the hall, the number of rows, the foyers and the class rooms are ESTIMATE: refs/survey/hayden-inside.md.
What lies under the stage, and every other room of the school, is a shut door.

Plan: u along the avenue to the west, v into the block. One walks from the three doors through both foyers towards the stage.
"""
import math

from . import _sets
from ._materials import M
from ._plans import Plan, doors_first, ways_in
from .auditorium import SEAT, face, rows_of
from .kenmore_class import class_room

REF = "way/1007090940"
BUILDINGS = {REF}

MATERIALS = {
    "hay_terrazzo": M("#A39783", "terrazzo", 1.0, 0.3, 0.35), "hay_lime": M("#BDAE91", "stone", 0.7, 0.07, 0.1), "hay_wall": M("#E3DAC6", "plaster"),
    "hay_house": M("#CDBFA6", "plaster"), "hay_walnut": M("#6E4A32", "wood", gloss=0.18), "hay_carpet": M("#4C5A62", "carpet"), "hay_edge": M("#43515A"),
    "hay_stage": M("#9C6E45", "boards", 0.083, 0.08, 0.25), "hay_black": M("#2B2A2A", "fabric"), "hay_shell": M("#D9C09A", "wood", gloss=0.15),
    "hay_green": M("#1F7A74", "fabric"), "hay_green_dk": M("#175E5A", "fabric"), "hay_brass": M("#A98B4D", "metal", gloss=0.45), "hay_glow": M((255, 232, 196), glow=0.9, glow_on="always"),
    "hay_shade": M("#3E5660", "fabric"), "hay_iron": M((52, 52, 54), gloss=0.2), "hay_glass": M("#2A3338", gloss=0.6),
}
Y0, Y1 = 0.35, 4.3
MID = 45.5
L, R_ = 33.7, 57.4                                          # the middle part's side walls
FOY, HALL, PLASTER = 10.9, 18.45, 42.0                      # the foyers' back, the hall's back wall, the line of the proscenium
ROWS, PITCH, FALL = 12, 1.0, 0.06
LOW = Y0 - FALL * ROWS                                      # the floor before the stage
STAGE = LOW + 1.09
ROW1 = 37.0                                                # the front edge of the first row's strip
TOP = 10.2
GALLERY, BROWS, BPITCH, BRISE = 19.75, 5, 0.95, 0.22        # the balcony: where its last row's strip begins
Z = lambda u, v, y: (u, y, v)


def build(I, b):
    P = Plan(I, b, "T4", "U1", "O", ceiling="troffer", curtains="roller", cloth="#4C6A74", wood="#8A5F3E")
    P.fin.accent = "#5E7F8E"
    P.floors((Y0, 3.5), (Y1, 3.1))
    doors_first(I, b)
    b.doors[:] = [d for d in b.doors if d.facing == 0]      # the rear door lies behind the rail of its ramp, where the game's way in goes straight: it stays shut
    look = dict(wall_mat="hay_wall", ceil_mat="ceiling_white", skirting="hay_walnut", lamps="always", window_trim="hay_walnut")
    R = lambda name, rect, k=0, **o: I.room(name, k, rect=rect, **{**look, **o})
    foyer = R("foyer", (L, 0.36, R_, FOY), floor_mat="hay_terrazzo", dado=("hay_lime", 2.2), crown="trim_cream", use="lobby")
    inner = R("inner foyer", (41.05, FOY + 0.15, 49.95, HALL - 0.15), floor_mat="hay_carpet", dado=("hay_walnut", 1.1), use="lobby")
    wash = [P.room(0, "washroom", "bath", (a, FOY + 0.15, c, HALL - 0.15), _sets.toilets, 4, always=True) for a, c in ((L, 40.9), (50.1, R_))]
    hall = I.room("concert hall", 0, poly=[(L, HALL), (R_, HALL), (R_, 41.35), (55.95, 41.35), (55.95, PLASTER), (L, PLASTER)], y=LOW, h=TOP - LOW, floor_mat="hay_carpet", wall_mat="hay_house", dado=("hay_walnut", 1.2), use="theatre", **{k: v for k, v in look.items() if k not in ("wall_mat", )})
    stage = R("stage", (34.4, PLASTER + 0.25, 56.0, 51.2), y=STAGE, h=8.0, floor_mat="hay_stage", wall_mat="hay_black", ceil_mat="hay_black", skirting=None, use="theatre")
    upper = R("upper foyer", (L, 0.36, R_, FOY), 1, floor_mat="hay_carpet", dado=("hay_walnut", 1.0), crown="trim_cream", use="lobby")
    ways = [R(f"balcony way {n}", (a, FOY + 0.15, c, HALL - 0.15), 1, floor_mat="hay_carpet", dado=("hay_walnut", 1.0), use="corridor") for a, c, n in ((L, 36.9, "west"), (54.2, R_, "east"))]
    hard = dict(floor_mat="hay_terrazzo", wall_mat="hay_wall", dado=None, lamps="always")
    left, right = R("corridor east", (0.36, 8.6, L - 0.15, 10.8), h=3.1, floor_mat="hay_terrazzo", dado=("hay_lime", 1.3), use="corridor"), R("corridor west", (R_ + 0.15, 8.6, 90.6, 10.8), h=3.1, floor_mat="hay_terrazzo", dado=("hay_lime", 1.3), use="corridor")
    side = R("side hall", (85.6, 0.36, 90.6, 8.45), h=3.3, floor_mat="hay_terrazzo", dado=("hay_lime", 1.3), use="lobby")
    rear = R("rear hall", (R_ + 0.55, 10.95, 64.9, 19.7), h=3.3, floor_mat="hay_terrazzo", dado=("hay_lime", 1.3), use="lobby")
    soft = dict(floor_mat="kcl_carpet")
    rooms = []
    for c, rect, at, n, wall in ((right, (R_ + 0.15, 0.36, 71.4, 8.45), 70.3, 48, "left"), (right, (71.55, 0.36, 85.45, 8.45), 84.3, 48, "left"), (right, (65.05, 10.95, 77.8, 19.7), 66.1, 44, "right"),
                                 (right, (77.95, 10.95, 90.6, 19.7), 79.0, 44, "right"), (left, (19.4, 0.36, L - 0.15, 8.45), 20.5, 50, "right"), (left, (19.4, 10.95, 32.9, 19.7), 31.8, 50, "left")):
        rooms.append((c, P.room(0, "class room", "best", rect, class_room, wall, n, always=True, opts=soft), at))

    # ---- ways
    oak = dict(leaf="door_oak", frame="hay_walnut")
    pair = dict(w=1.7, h=2.2, leaves=2, style="vision", **oak)
    for d in b.doors:
        if d.i < 3:
            I.entry(foyer, d)
    I.opening(foyer, inner, at=MID, w=6.4, h=2.9, frame="hay_walnut")
    for r in wash:
        I.door(foyer, r, at=(r.rect[0] + r.rect[2]) / 2 + (0.6 if r.rect[0] < MID else -0.6), w=0.9, h=2.05, style="flush", **oak)
    for u in (43.1, 47.9):
        I.door(inner, hall, at=u, y=Y0, into=inner, **pair)
    for r, c in ((left, L), (right, R_)):
        I.opening(foyer, r, at=9.7, w=1.9, h=2.6, frame="hay_walnut")
    I.opening(right, side, at=88.1, w=2.6, h=2.6, frame="hay_walnut"), I.opening(right, rear, at=61.4, w=2.6, h=2.6, frame="hay_walnut")
    for c, r, at in rooms:
        I.door(c, r, at=at, w=1.0, h=2.05, style="vision", **oak)
    for u in (3.0, 9.5, 16.0):
        I.shut_door(left, "front", u, w=0.9, style="flush", **oak), I.shut_door(left, "back", u, w=0.9, style="flush", **oak)
    stairs = (L + 0.06, 0.95, L + 2.4, 5.75), (R_ - 2.4, 0.95, R_ - 0.06, 5.75)
    for rect, turn in zip(stairs, ("left", "right")):
        I.stair(foyer, upper, rect, up="front", kind="dogleg", turn=turn, mat="hay_terrazzo", rail="iron", side="hay_wall")
    for r in ways:
        u = (r.rect[0] + r.rect[2]) / 2
        I.opening(upper, r, at=u, w=1.8, h=2.5, frame="hay_walnut")
        I.door(r, hall, at=u, y=Y1, into=r, **pair)
    I.opening(hall, stage, at=MID, w=12.5, h=5.42, frame=None, y=STAGE)
    ways_in(I, b)
    I.shut_door(rear, "back", 61.44, w=0.9, style="flush", **oak)

    _hall(I, hall)
    _stage(I, stage)
    _foyers(I, b, foyer, inner, upper, ways)
    _wings(I, left, right, side, rear)
    P.dress()


def floor_at(v):
    """The hall's floor at v."""
    return Y0 - FALL * min(ROWS, max(0, math.floor((v - (ROW1 - PITCH * ROWS)) / PITCH + 1e-6) + 1)) if v >= ROW1 - PITCH * ROWS else Y0


def _hall(I, r):
    u0, v0, u1, v1 = L, HALL, R_, PLASTER
    m = I.mesh(r)
    back = ROW1 - PITCH * ROWS
    I.platform(r, (u0, v0, u1, back), Y0, "hay_carpet", edge="hay_edge")
    for k in range(ROWS - 1):
        I.platform(r, (u0, back + PITCH * k, u1, back + PITCH * (k + 1)), Y0 - FALL * (k + 1), "hay_carpet", edge="hay_edge")
    # ---- below: 7 + 14 + 7 in twelve rows, one place of them for a wheelchair
    for k in range(ROWS):
        v, y = back + PITCH * k + 0.42, Y0 - FALL * (k + 1) - LOW
        for c, n in ((MID - 7 * SEAT - 1.2 - 3.5 * SEAT, 7), (MID, 14), (MID + 7 * SEAT + 1.2 + 3.5 * SEAT, 7)):
            if k == 0 and n == 14:
                I.put(r, "aud_seat_theatre_7", MID - 3.5 * SEAT, v, 180, y=y)
                I.row(r, "seat_theatre", (MID + 0.5 * SEAT + 0.04, v), (MID + 5.5 * SEAT + 0.24, v), 6, 180, y=y, tint="#6E2430", tint2="#8A5A34")
                continue
            for q, x in rows_of(n):
                I.put(r, f"aud_seat_theatre_{q}", c + x, v, 180, y=y)
    # ---- the balcony: a cross aisle at the doors, five rows of 36 going down to its front
    end = GALLERY + BROWS * BPITCH + 0.35
    under = Y1 - BRISE * BROWS - 0.36
    I.platform(r, (u0, v0, u1, GALLERY), Y1, "hay_carpet", edge="hay_edge", base=under)
    half, aisle = 11 * SEAT, 1.15
    for k in range(BROWS):
        y, a, c = Y1 - BRISE * (k + 1), GALLERY + BPITCH * k, GALLERY + BPITCH * (k + 1) if k < BROWS - 1 else end
        I.platform(r, (u0, a, u1, c), y, "hay_carpet", edge="hay_edge", base=under)
        for s in (-1, 1):                                   # half a step in both aisles and along the walls
            for p, q in ((half + 0.05, half + aisle - 0.05), (half + aisle + 7 * SEAT + 0.05, (u1 - u0) / 2)):
                x0, x1 = sorted((MID + s * p, MID + s * q))
                I.platform(r, (max(u0, x0), a, min(u1, x1), a + 0.34), y + BRISE / 2, "hay_carpet", edge="hay_brass", base=y)
        for c_, n in ((MID - half - aisle - 3.5 * SEAT, 7), (MID, 22), (MID + half + aisle + 3.5 * SEAT, 7)):
            for q, x in rows_of(n):
                I.put(r, f"aud_seat_theatre_{q}", c_ + x, a + 0.42, 180, y=y - LOW)
    face(m, "hay_wall", [Z(u0, v0, under - 0.012), Z(u1, v0, under - 0.012), Z(u1, end, under - 0.012), Z(u0, end, under - 0.012)], (MID, 0, 21))
    y = Y1 - BRISE * BROWS
    m.box("hay_walnut", u0, under - 0.06, end - 0.1, u1, y + 0.72, end + 0.04)
    m.box("hay_brass", u0, y + 0.95, end - 0.06, u1, y + 1.0, end - 0.01)
    for k in range(24):
        u = u0 + (u1 - u0) * (k + 0.5) / 24
        m.box("hay_brass", u - 0.012, y + 0.72, end - 0.045, u + 0.012, y + 0.95, end - 0.02, "-y+y")
    for k in range(9):                                      # shallow fields in the balcony's front
        a = u0 + 0.35 + (u1 - u0 - 0.5) * k / 9
        m.box("hay_house", a, under + 0.14, end + 0.04, a + (u1 - u0) / 9 - 0.25, y + 0.52, end + 0.06, "-z")
    I.solid(r, (u0, end - 0.1, u1, end + 0.04), under - 0.06 - LOW, y + 1.0 - LOW)
    for u in (36.0, 40.7, 45.5, 50.3, 55.0):
        I.ceil_put(r, "downlight", u, 21.6, drop=TOP - under + 0.005, loose=True), I.light(r, u, 21.6, under - LOW - 0.3, 1.8)
    # ---- the glass of the projection booth over the last row
    with I.on_wall(r, "front", MID) as w:
        y = Y1 + 2.0 - LOW
        w.box("hay_walnut", -3.1, y - 0.1, 0, 3.1, y + 0.95, 0.05, "-z"), w.box("hay_glass", -3.0, y, 0.05, 3.0, y + 0.85, 0.056, "-z")
        for x in (-1.0, 1.0):
            w.box("hay_walnut", x - 0.03, y, 0.056, x + 0.03, y + 0.85, 0.07, "-z")
    # ---- the splayed walls towards the opening, its frame, the curtain gathered under its head
    for s in (-1, 1):
        wall, jamb = MID + s * (u1 - u0) / 2, MID + s * 9.3
        for k in range(3):                                  # three tall folds with light between them
            t0, t1 = k / 3, (k + 1) / 3
            p = (wall + (jamb - wall) * t0, 34.6 + (v1 - 34.6) * t0 ** 0.8)
            q = (wall + (jamb - wall) * t1, 34.6 + (v1 - 34.6) * t1 ** 0.8)
            e = (q[0], q[1] - 0.45 if k < 2 else v1)
            foot = LOW
            face(m, "hay_house", [Z(*p, foot + 1.2), Z(*e, foot + 1.2), Z(*e, TOP), Z(*p, TOP)], (MID, 4, 30))
            face(m, "hay_walnut", [Z(*p, foot), Z(*e, foot), Z(*e, foot + 1.2), Z(*p, foot + 1.2)], (MID, 4, 30))
            if k < 2:
                face(m, "hay_glow", [Z(*e, foot + 1.2), Z(*q, foot + 1.2), Z(*q, TOP), Z(*e, TOP)], (MID, 4, 30))
                face(m, "hay_walnut", [Z(*e, foot), Z(*q, foot), Z(*q, foot + 1.2), Z(*e, foot + 1.2)], (MID, 4, 30))
            I.solid(r, [p, q, (wall, v1)], 0, 3.0)
        a, c = sorted((MID + s * 6.25, MID + s * 7.05))
        m.box("hay_walnut", a, STAGE, v1 - 0.16, c, STAGE + 6.3, v1, "-y+z")
    m.box("hay_walnut", MID - 6.25, STAGE + 5.42, v1 - 0.16, MID + 6.25, STAGE + 6.3, v1, "+z")
    m.box("hay_brass", MID - 6.29, STAGE + 5.38, v1 - 0.18, MID + 6.29, STAGE + 5.42, v1 - 0.1)
    # ---- the apron: a wide bow
    half = 6.9
    bow = [(MID + half * math.cos(t), v1 - 1.2 - 2.4 * math.sin(t)) for t in (math.pi * k / 12 for k in range(13))]
    I.platform(r, [(MID + half, v1), (MID - half, v1)] + bow[::-1], STAGE, "hay_stage", edge="hay_walnut")
    for p, q in zip(bow, bow[1:]):
        face(m, "hay_brass", [Z(*p, STAGE - 0.05), Z(*q, STAGE - 0.05), Z(*q, STAGE + 0.004), Z(*p, STAGE + 0.004)], (MID, 0, 20))
    for s, up in ((-1, "right"), (1, "left")):
        a, c = sorted((MID + s * (half + 1.95), MID + s * half))
        I.steps(r, (a, v1 - 1.15, c, v1 - 0.1), LOW, STAGE, up=up, mat="hay_stage")
    m.box("hay_stage", MID - 6.25, STAGE - 0.1, v1 - 0.02, MID + 6.25, STAGE + 0.006, v1 + 0.27, "-y-z+z-x+x")
    # ---- over the seats: two catwalks, panels that throw the sound down, shades on the walls
    y = STAGE + 7.24
    for v in (PLASTER - 4.99, PLASTER - 10.26):
        m.box("hay_iron", u0, y, v - 0.4, u1, y + 0.08, v + 0.4)
        for w in (v - 0.4, v + 0.4):
            m.box("hay_iron", u0, y + 1.0, w - 0.02, u1, y + 1.04, w + 0.02)
            for k in range(1, 10):
                u = u0 + (u1 - u0) * k / 10
                m.box("hay_iron", u - 0.015, y + 0.08, w - 0.015, u + 0.015, y + 1.0, w + 0.015, "-y+y")
        for k in range(14):
            u = MID - 7.8 + 1.2 * k
            m.box("hay_black", u - 0.11, y - 0.45, v + 0.12, u + 0.11, y - 0.05, v + 0.36), m.box("lamp_warm", u - 0.08, y - 0.455, v + 0.15, u + 0.08, y - 0.45, v + 0.33, "+y")
    for v, h in ((27.6, 9.3), (34.2, 8.9)):
        for k in range(3):
            c = MID + 6.6 * (k - 1)
            f = [Z(c - 2.9, v - 1.5, h + 0.35), Z(c + 2.9, v - 1.5, h + 0.35), Z(c + 2.9, v + 1.5, h - 0.1), Z(c - 2.9, v + 1.5, h - 0.1)]
            face(m, "hay_shell", f, (c, 0, v)), face(m, "hay_wall", [(p[0], p[1] + 0.06, p[2]) for p in f], (c, 20, v))
            m.box("hay_glow", c - 2.9, h - 0.1, v + 1.5, c + 2.9, h - 0.04, v + 1.53)
    for u, s in ((u0, 1), (u1, -1)):
        for v in (27.2, 29.6, 32.0):
            a, c = sorted((u, u + s * 0.07))
            m.box("hay_shade", a, 2.1, v - 0.95, c, 8.6, v + 0.95)
            m.box("hay_walnut", a, 8.6, v - 1.0, max(c, u + s * 0.1) if s > 0 else c, 8.75, v + 1.0)
    for v in (26.5, 30.5, 34.5):
        for d in (-7.5, 0, 7.5):
            I.light(r, MID + d, v, 7.6 - LOW, 6.0)
    for d in (-4.5, 0, 4.5):
        I.light(r, MID + d, 38.4, 7.2 - LOW, 4.0), I.light(r, MID + d, 20.6, 7.4 - LOW, 2.6)
    for v in (25.9, 33.2):
        for wall in ("left", "right"):
            I.wall_put(r, "sconce_up", wall, v, y=floor_at(v) - LOW + 0.2)
    for u in (43.1, 47.9):
        I.wall_put(r, "exit_wall", "front", u, y=Y0 - LOW + 0.05)
    for u in (35.3, 55.8):
        I.wall_put(r, "exit_wall", "front", u, y=Y1 - LOW + 0.05)
    I.wall_put(r, "extinguisher", "front", 41.0, y=Y0 - LOW), I.wall_put(r, "extinguisher", "front", 50.2, y=Y0 - LOW)


def _stage(I, r):
    """Set for an orchestra: the shell, chairs in arcs with their stands, a grand piano, the conductor's step; over them the gathered curtain."""
    u0, v0, u1, v1 = r.rect
    m = I.mesh(r)
    n, half = 28, 6.35                                      # the curtain, drawn up: folds that hang deeper between its lines
    for k in range(n):
        for a, c, mat in ((0.0, 0.5, "hay_green"), (0.5, 1.0, "hay_green_dk")):
            x0, x1 = MID - half + 2 * half * (k + a) / n, MID - half + 2 * half * (k + c) / n
            d = lambda x: 0.75 + 0.28 * abs(math.sin(math.pi * (x - MID + half) / (2 * half) * 7))
            z0, z1 = (v0 + 0.15, v0 + 0.30) if a == 0 else (v0 + 0.30, v0 + 0.15)
            t = STAGE + 5.9
            q = [(x1, t, z1), (x0, t, z0), (x0, t - 0.5 - d(x0), z0), (x1, t - 0.5 - d(x1), z1)]
            m.quad(mat, *q[::-1]), m.quad(mat, *q)
    # the shell: five panels behind, two and a half at either side, each folded once
    panel = lambda p, q, s: (face(m, "hay_shell", [Z(*p, STAGE + 0.12), Z(*q, STAGE + 0.12), Z(*q, STAGE + 5.0), Z(*p, STAGE + 5.0)], (MID, STAGE + 2, 45.0)),
                             face(m, "hay_iron", [Z(*p, STAGE + 0.12), Z(*q, STAGE + 0.12), Z(*q, STAGE + 5.0), Z(*p, STAGE + 5.0)], (MID, STAGE + 2, 60.0) if s == 0 else (MID + s * 40, STAGE + 2, 47)))
    line = [(MID - 6.9, 43.6), (MID - 5.9, 46.2), (MID - 4.9, 48.8), (MID - 2.95, 49.9), (MID - 1.0, 50.3), (MID + 1.0, 50.3), (MID + 2.95, 49.9), (MID + 4.9, 48.8), (MID + 5.9, 46.2), (MID + 6.9, 43.6)]
    for k, (p, q) in enumerate(zip(line, line[1:])):
        s = -1 if k < 2 else 1 if k > 6 else 0
        c = ((p[0] + q[0]) / 2 + (0.12 * s), (p[1] + q[1]) / 2 + (0.14 if s == 0 else 0))
        t = lambda a, b_: (a[0] + (b_[0] - a[0]) * 0.03, a[1] + (b_[1] - a[1]) * 0.03)
        panel(t(p, c), c, s), panel(c, t(q, c), s)
        d = math.dist(p, q)
        nx, ny = -(q[1] - p[1]) / d * 0.1, (q[0] - p[0]) / d * 0.1
        I.solid(r, [(p[0] - nx, p[1] - ny), (q[0] - nx, q[1] - ny), (q[0] + nx, q[1] + ny), (p[0] + nx, p[1] + ny)], 0, 5.0)
    for s in (-1, 1):                                       # black legs in the wings
        for v in (43.3, 46.4):
            x0, x1 = sorted((MID + s * 7.4, MID + s * 8.9))
            for k in range(6):
                a, c = x0 + (x1 - x0) * k / 6, x0 + (x1 - x0) * (k + 1) / 6
                z0, z1 = (v, v + 0.12) if k % 2 else (v + 0.12, v)
                q = [(a, STAGE + 0.03, z0), (c, STAGE + 0.03, z1), (c, STAGE + 7.2, z1), (a, STAGE + 7.2, z0)]
                m.quad("hay_black", *q), m.quad("hay_black", *q[::-1])
    at = (MID, 43.9)                                        # where the conductor stands
    with I.frame(r, *at, 0) as w:
        w.box("hay_walnut", -0.55, 0, -0.55, 0.55, 0.2, 0.55, "-y")
        w.box("hay_black", -0.5, 0.2, -0.5, 0.5, 0.205, 0.5, "-y")
    I.solid(r, (at[0] - 0.55, at[1] - 0.55, at[0] + 0.55, at[1] + 0.55), 0, 0.2)
    I.put(r, "music_stand", at[0], at[1] + 0.95, 180)
    for rad, n, a0, a1 in ((2.3, 6, 22, 158), (3.7, 9, 20, 160), (5.1, 9, 38, 142)):
        for k in range(n):
            a = math.radians(a0 + (a1 - a0) * k / (n - 1))
            u, v = at[0] + rad * math.cos(a), at[1] + rad * math.sin(a)
            if u > MID + 2.2 and rad < 4 and v < 46.3:
                continue                                    # the piano's place
            t = math.degrees(a) - 90                        # everybody looks at the conductor
            I.put(r, "chair_stack", u, v, t, tint="#7C8388")
            if k % 2 == 0:
                I.put(r, "music_stand", u - 0.62 * math.cos(a), v - 0.62 * math.sin(a), t)
    I.put(r, "piano_grand", MID + 4.2, 44.6, 250)
    I.put(r, "lectern", MID - 5.2, 43.2, 20, tint="#6E4A32")
    for v in (44.2, 46.6, 49.0):
        for u in (MID - 3.6, MID, MID + 3.6):
            I.ceil_put(r, "track_spots", u, v, drop=2.3, loose=True), I.light(r, u, v, 5.4, 8.0)
    for u in (35.9, 55.0):
        I.light(r, u, 46.5, 5.0, 2.2)
    I.wall_put(r, "extinguisher", "left", 44.5), I.wall_put(r, "exit_wall", "right", 44.5, y=0.3)
    I.shut_door(r, "left", 46.6, w=0.9, leaf="door_dark", frame="hay_iron", style="flush"), I.shut_door(r, "right", 46.6, w=0.9, leaf="door_dark", frame="hay_iron", style="flush")


def _foyers(I, b, r, inner, upper, ways):
    u0, v0, u1, v1 = r.rect
    m = I.mesh(r)
    for d in b.doors:
        if d.i < 3:
            I.put(r, "doormat", d.u, 1.25, 0), I.wall_put(r, "exit_wall", "front", d.u, y=0.3)
    for u in (40.6, 43.9, 47.2, 50.5):                      # square piers of stone carry the floor above
        m.box("hay_lime", u - 0.28, Y0, 6.1, u + 0.28, Y0 + 3.5, 6.66, "-y+y")
        m.box("hay_walnut", u - 0.3, Y0, 6.08, u + 0.3, Y0 + 0.14, 6.68, "-y")
        I.solid(r, (u - 0.28, 6.1, u + 0.28, 6.66), 0, 3.5)
    for u in (38.8, 42.25, 45.5, 48.85, 52.3):
        for v in (3.4, 8.9):
            I.ceil_put(r, "pendant_drum" if v > 5 else "flush_dome", u, v, tint="#A98B4D"), I.light(r, u, v, 2.9, 1.1)
    for s, a in ((1, u0), (-1, u1)):
        I.put(r, "bench_wood", a + s * 0.3, 7.3, 90 if s > 0 else 270, tint="#6E4A32")
    for u in (37.2, 53.9):                                  # the counter for tickets and the one for coats
        for k in (-0.6, 0.6):
            I.put(r, "counter_plain", u + k, 7.9, 0, tint="#6E4A32", tint2="#BDAE91", loose=True)
    I.put(r, "till", 36.6, 7.9, 0, y=1.0, loose=True)
    I.sign(r, "back", 37.0, 2.45, 1.7, 0.3, "TICKETS", mat="hay_brass", board="hay_walnut")
    for u in (41.6, 49.4):
        I.wall_put(r, "poster", "back", u, y=0.25)
    I.wall_put(r, "extinguisher", "front", 40.3), I.wall_put(r, "switch_double", "front", 40.8), I.wall_put(r, "bin_waste", "front", 50.9)
    # ---- the inner foyer before the hall's doors
    for v in (12.9, 16.2):
        for u in (42.6, 45.5, 48.4):
            I.ceil_put(inner, "flush_dome", u, v), I.light(inner, u, v, 2.9, 1.0)
        for wall in ("left", "right"):
            I.wall_put(inner, "picture_landscape" if v < 14 else "picture_abstract", wall, v, tint="#6E4A32")
    I.put(inner, "table_console", MID, 18.07, 0, tint="#6E4A32"), I.put(inner, "flowers", MID, 18.07, y=0.8, loose=True)
    for u, rot, v in ((41.45, 90, 14.5), (49.55, 270, 14.5)):
        I.put(inner, "bench_wood", u, v, rot, tint="#6E4A32")
    # ---- above
    for u in (38.8, 42.25, 45.5, 48.85, 52.3):
        for v in (3.4, 8.2):
            I.ceil_put(upper, "pendant_globe", u, v, tint="#A98B4D"), I.light(upper, u, v, 2.5, 1.0)
    for u in (41.0, 45.5, 50.0):
        t = I.put(upper, "table_round", u, 5.4, tint="#6E4A32")
        for a in (35, 155, 275):
            I.put(upper, "chair_bentwood", u + 0.85 * math.sin(math.radians(a)), 5.4 - 0.85 * math.cos(math.radians(a)), (a + 180) % 360, tint="#6E4A32")
    for k, u in enumerate((40.0, 43.0, 48.0, 51.0)):
        I.wall_put(upper, "picture_set" if k % 2 else "picture_portrait", "back", u, tint="#6E4A32")
    with I.frame(upper, MID, 10.25, 0) as w:                # the bar for the interval
        w.box("hay_walnut", -1.9, 0, -0.3, 1.9, 1.04, 0.3, "-y"), w.box("hay_lime", -1.96, 1.04, -0.36, 1.96, 1.09, 0.36)
    I.solid(upper, (MID - 1.9, 9.95, MID + 1.9, 10.55), 0, 1.09)
    I.put(upper, "coffee_urn", MID - 1.0, 10.25, 0, y=1.09, loose=True), I.put(upper, "fruit_bowl", MID + 0.9, 10.25, 0, y=1.09, loose=True)
    I.put(upper, "plant_palm", 39.4, 1.2, tint="#6E675C"), I.put(upper, "plant_palm", 51.6, 1.2, tint="#6E675C")
    I.wall_put(upper, "extinguisher", "back", 38.6), I.wall_put(upper, "switch_double", "back", 52.8)
    for k, w in enumerate(ways):
        u = (w.rect[0] + w.rect[2]) / 2
        for v in (12.6, 16.0):
            I.ceil_put(w, "flush_dome", u, v), I.light(w, u, v, 2.6, 1.0)
        for v in (13.2, 15.6):
            I.wall_put(w, "picture_abstract" if k else "picture_landscape", "left" if k else "right", v, tint="#6E4A32")


def _wings(I, left, right, side, rear):
    for r in (left, right):
        u0, v0, u1, v1 = r.rect
        n = int((u1 - u0) / 3.2)
        for k in range(n):
            u = u0 + (u1 - u0) * (k + 0.5) / n
            I.ceil_put(r, "troffer", u, 9.7, loose=True), I.light(r, u, 9.7, 2.8, 1.1)
    for u in (59.0, 73.5, 81.5):
        I.wall_put(right, "noticeboard_large", "front", u, tint="#6E4A32")
    for u in (6.3, 12.8, 24.5, 28.5):
        I.wall_put(left, "noticeboard", "front", u, tint="#6E4A32")
    for u in (69.5, 83.0):
        I.put(right, "bench_wood", u, 10.5, 0, tint="#6E4A32")
    for u in (6.3, 12.8, 26.0):
        I.put(left, "bench_wood", u, 10.5, 0, tint="#6E4A32")
    I.wall_put(right, "fountain", "back", 74.0), I.wall_put(left, "fountain", "back", 23.0)
    for r, u in ((right, 68.0), (right, 86.9), (left, 18.3), (left, 1.2)):
        I.wall_put(r, "extinguisher", "front" if r is left else "back", u)
    I.wall_put(left, "clock_wall", "left", 9.7), I.wall_put(right, "clock_wall", "right", 9.7)
    for r, u, v in ((side, 88.1, 2.6), (side, 88.1, 6.2), (rear, 61.4, 13.0), (rear, 61.4, 17.0)):
        I.ceil_put(r, "troffer_square", u, v), I.light(r, u, v, 3.0, 1.3)
    I.put(side, "doormat", 87.74, 1.25, 0)
    I.put(side, "bench_wood", 90.3, 4.5, 270, tint="#6E4A32"), I.wall_put(side, "map_wall", "left", 4.5), I.wall_put(side, "bin_waste", "left", 6.9)
    for v in (13.0, 15.6):
        I.put(rear, "bench_wood", 58.25, v, 90, tint="#6E4A32")
    I.wall_put(rear, "noticeboard_large", "right", 14.5, tint="#6E4A32"), I.wall_put(rear, "vending_drinks", "right", 17.0), I.wall_put(rear, "vending_snacks", "right", 18.0)
    I.wall_put(side, "exit_wall", "front", 87.74, y=0.3), I.wall_put(rear, "exit_wall", "back", 61.44, y=0.3)
