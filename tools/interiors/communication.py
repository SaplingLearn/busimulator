"""640 Commonwealth Avenue, the college of communication: three floors along one corridor, and the glazed stair before the front.

READ: a lecture hall of 240 fixed seats on a sloped, carpeted floor with a stage and a podium; on the first floor a student lounge with
tables to work at together and four class rooms; on the second one class rooms and a conference room for 12; on the third a studio of
111 m2 with three cameras, a news studio with a fixed desk and a place for interviews, two rooms with four microphones each, edit bays for
one to three people with two screens, an edit lab with four computers, class and conference rooms, the rooms of a radio station.
Which room lies where on its floor, all furniture and all colours are ESTIMATE: refs/survey/communication-inside.md. What is not shown is a shut door.

Plan: u along the lawn, v away from it. The entrance from the lawn is at u 64, the hall at the low end of u, the stair before the front at u 30 to 40.
"""
import math

from . import _sets
from ._facade import Window
from ._materials import M
from ._plans import Plan, doors_first, ways_in
from .auditorium import SEAT, rows_of
from .booth import _turned, flat
from .kenmore_class import class_room as _class_room, lobby

REF = "way/29787983"
BUILDINGS = {REF}

MATERIALS = {
    "com_floor": M("#A7A39B", "terrazzo", 0.9, 0.04, 0.3), "com_wall": M("#ECE8DF", "plaster"), "com_carpet": M("#4A5058", "carpet"), "com_edge": M("#2F3338"), "com_dado": M("#8FA2AE", gloss=0.15),
    "com_oak": M("#B98A58", "wood", gloss=0.2), "com_brick": M("#8E4A38", "brick", 0.2, 0.08), "com_black": M("#232425", "fabric"), "com_studio": M("#3A3C3F", "concrete", gloss=0.35),
    "com_cyc": M("#3F8F5B"), "com_set": M("#274B63", gloss=0.3), "com_set_lt": M("#5E93AE", gloss=0.3), "com_glow": M((214, 232, 246), glow=0.9, glow_on="always"),
    "com_foam": M("#565A61", "fabric"), "com_orange": M("#C4622D"), "com_steel": M("#3C3F42", "metal", gloss=0.35), "com_screen": M("#1B2833", gloss=0.5),
    "com_sky": M((96, 146, 182), glow=0.45, glow_on="always"), "com_town": M((38, 54, 72), glow=0.25, glow_on="always"),
}
OAK, BLUE, RUST = "#B98A58", "#3E5F7A", "#B4532E"
Y = 0.1, 4.9, 9.25
H = 4.1, 3.95, 3.3
C0, C1 = 16.0, 18.6                                         # the corridor
F, B_ = C0 - 0.15, C1 + 0.15                                # the front rooms' back wall, the rear rooms' front wall
END = 17.5                                                  # the lecture hall's rear wall
ROWS, PITCH, FALL, ROW1 = 9, 0.98, 0.09, 6.0
LOW = Y[0] - FALL * (ROWS - 1)



def class_room(D, side, seats):
    _class_room(D, side, seats, seat="cas_upper_chair_tablet")


def way(D, more=()):
    """A long corridor: something on its walls every few metres, never the same twice running."""
    u0, v0, u1, v1 = D.r.rect
    things = ("noticeboard_large", "bench_wood", "poster", "picture_set", "fountain", "noticeboard", "poster_2", "bench_wood", "picture_abstract", "extinguisher", "poster_3", "map_wall", "clock_wall", "bin_recycling", *more)
    k, L = 0, u1 - u0
    for side in ("front", "back"):
        for e in D.side(side):
            n = int(D.r.edge(e)[2] / 3.1)
            for i in range(n):
                p = things[(k + 3 * (side == "back")) % len(things)]
                k += 1
                D.wall(p, D.r.edge(e)[2] * (i + 0.5) / n, e, front=0.9 if p in ("fountain", "bench_wood") else 0, tint=OAK)
    D.wall("light_emergency", "any", D.side("left") + D.side("right"), front=0)
    D.lamp("troffer", spacing=3.2)
    D.switches()
    D.finish()


def hall(I, r):
    """240 seats: 7, 14 and 7 in eight rows, 16 in the last; the floor falls 9 cm a row towards a stage at the blank end wall."""
    u0, v0, u1, v1 = r.rect
    mid, m = (v0 + v1) / 2, I.mesh(r)
    for k in range(1, ROWS):
        I.platform(r, (ROW1 + PITCH * k, v0, ROW1 + PITCH * (k + 1) if k < ROWS - 1 else u1, v1), LOW + FALL * k, "com_carpet", edge="com_edge")
    for k in range(ROWS):
        u, y = ROW1 + PITCH * k + 0.5, FALL * k
        side = 7 * SEAT + 1.35 + 3.5 * SEAT
        for c, n in ((mid, 14), (mid - side, 7), (mid + side, 7)) if k < ROWS - 1 else ((mid, 16),):
            for q, x in rows_of(n):
                I.put(r, f"aud_seat_theatre_{q}", u, c + x, 270, y=y)
    # ---- the stage, the boards behind it, a screen over them
    top = 0.42
    I.platform(r, (u0, mid - 6.2, u0 + 3.1, mid + 6.2), LOW + top, "com_oak", edge="com_oak")
    for s in (-1, 1):
        a, c = sorted((mid + s * 6.2, mid + s * 7.3))
        I.steps(r, (u0 + 0.3, a, u0 + 1.7, c), LOW, LOW + top, up="back" if s < 0 else "front", mat="com_oak")
    for k in range(int((v1 - v0) / 0.24)):                  # upright slats, left out behind the board
        v = v0 + 0.06 + 0.24 * k
        if abs(v + 0.08 - mid) > 2.7:
            m.box("com_oak", u0, LOW + (top if abs(v + 0.08 - mid) < 6.1 else 0), v, u0 + 0.05, LOW + r.h - 0.3, v + 0.15, "-y-x")
    I.wall_put(r, "blackboard_sliding", "left", mid, y=top - 0.25, loose=True)
    I.put(r, "lectern_media", u0 + 2.0, mid - 4.0, 90, y=top, tint=OAK)
    I.put(r, "table_library_plain", u0 + 1.9, mid + 3.6, 90, y=top, tint=OAK)
    for d in (-0.55, 0.55):
        I.put(r, "chair_stack", u0 + 0.9, mid + 3.6 + d, 90, y=top, tint=BLUE)
    I.put(r, "bottle_water", u0 + 1.9, mid + 4.1, y=top + 0.76, loose=True), I.put(r, "papers", u0 + 1.9, mid + 3.3, 80, y=top + 0.76, loose=True)
    for s in (-1, 1):
        I.wall_put(r, "speaker_floor", "left", mid + s * 7.7, loose=True)
    # ---- the ceiling: boards that hang in steps towards the stage, rows of light between them
    head = LOW + r.h
    for k in range(5):
        u = 3.6 + 2.75 * k
        m.box("com_wall", u - 1.0, head - 0.34, v0 + 1.2, u + 1.0, head - 0.28, v1 - 1.2)
        for v in (-6.6, -3.3, 0.0, 3.3, 6.6):
            I.ceil_put(r, "strip_light", u + 1.38, mid + v, 90, loose=True)
        for v in (-5.5, 0.0, 5.5):
            I.light(r, u + 1.3, mid + v, r.h - 0.5, 2.6)
    I.ceil_put(r, "projector", 9.1, mid, 90, loose=True)
    back = Y[0] - LOW
    for v in (v0 + 1.2, v1 - 3.6):
        I.wall_put(r, "extinguisher", "right", v, y=back)
    I.wall_put(r, "clock_wall", "right", mid + 4.5, y=back * 0.6)
    for v in (8.6, 13.4, 17.3):
        I.wall_put(r, "exit_wall", "right", v, y=back + 0.05)
    for u, p in ((8.4, "poster_2"), (11.0, "poster"), (13.6, "poster_3")):
        I.wall_put(r, p, "back", u, y=back * 0.7)


def lounge(D, groups=3):
    """Tables to work at together, high ones at the window, sofas, a printer."""
    for p in ("tv_wall", "noticeboard_large", "vending_snacks", "vending_drinks", "trash_station", "copier", "noticeboard"):
        D.wall(p, "any", D.walls(blank=True), front=0.7 if p not in ("tv_wall", "noticeboard", "noticeboard_large") else 0, tint="wood")
    u0, v0, u1, v1 = D.r.rect

    def put(k, near):
        if k % 3 == 1:
            m = D.middle(2.3, 2.9, (0, 90), 0.3, near)
            t = D.spot("table_coffee", *m, tint="wood") if m else None
            if t:
                D.at(t, "sofa_modern", 0, -1.0, 0, tint="cloth"), D.at(t, "sofa_modern", 0, 1.0, 180, tint=RUST)
                D.on(t, "books_pile", 0.25, 0)
            return bool(t)
        m = D.middle(2.1, 1.9, (0, 90), 0.35, near)
        t = D.spot("table_class" if k % 3 == 2 else "table_round", *m, tint=OAK) if m else None
        if t:
            _sets.seats(D, t, "chair_stack", 4, tint=("cloth", RUST)[k % 2])
            D.on(t, ("laptop", "papers", "cup_paper")[k % 3], 0.18, 0.05, 15, top=0.745), D.on(t, "laptop", -0.25, 0.0, 180, top=0.745)
        return bool(t)
    D.fill(put, least=1.55, most=groups)
    _sets.plant(D, 2)
    D.lamp("troffer_square", spacing=2.8)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def grid(m, r, y, step=2.3):
    """Pipes under a black ceiling, lamps with barn doors on them."""
    u0, v0, u1, v1 = r.rect
    nu, nv = round((u1 - u0) / step), round((v1 - v0) / step)
    for i in range(nu):
        u = u0 + (u1 - u0) * (i + 0.5) / nu
        m.rod("com_steel", (u, y, v0 + 0.1), (u, y, v1 - 0.1), 0.025, 5)
        for j in range(nv):
            v = v0 + (v1 - v0) * (j + 0.5) / nv + (0.35 if i % 2 else -0.35)
            m.rod("com_steel", (u, y, v), (u, y - 0.22, v), 0.015, 4)
            m.box("com_steel", u - 0.15, y - 0.48, v - 0.15, u + 0.15, y - 0.2, v + 0.15)
            m.box("lamp_warm", u - 0.11, y - 0.486, v - 0.11, u + 0.11, y - 0.48, v + 0.11, "+y")
    for j in range(3):
        v = v0 + (v1 - v0) * (j + 0.5) / 3
        m.rod("com_steel", (u0 + 0.1, y + 0.05, v), (u1 - 0.1, y + 0.05, v), 0.025, 5)


def drapes(m, r, wall, a, c, y1, mat="com_black", off=0.16):
    """A folded curtain along a wall, from a to c."""
    u0, v0, u1, v1 = r.rect
    n = max(2, int((c - a) / 0.22))
    at = {"left": lambda t, k: (u0 + k, t), "right": lambda t, k: (u1 - k, t), "front": lambda t, k: (t, v0 + k), "back": lambda t, k: (t, v1 - k)}[wall]
    for k in range(n):
        p, q = at(a + (c - a) * k / n, off + (0.09 if k % 2 else 0)), at(a + (c - a) * (k + 1) / n, off + (0 if k % 2 else 0.09))
        f = [(p[0], r.y + 0.04, p[1]), (q[0], r.y + 0.04, q[1]), (q[0], y1, q[1]), (p[0], y1, p[1])]
        m.quad(mat, *(f if wall in ("back", "left") else f[::-1]))


def mixer(I, r, u, v, rot):
    """A desk with a slanting board of sliders on it and two screens behind: drawn here, since two rooms of one house have it."""
    with I.frame(r, u, v, rot) as w:
        w.box("com_oak", -0.85, 0.7, -0.4, 0.85, 0.74, 0.4)
        for s in (-1, 1):
            w.box("com_oak", *sorted((s * 0.85, s * 0.8))[:1], 0, -0.36, max(s * 0.85, s * 0.8), 0.7, 0.36, "-y+y")
        w.box("com_edge", -0.6, 0.74, -0.34, 0.6, 0.8, 0.12, "-y")
        for k in range(12):
            x = -0.55 + 0.1 * k
            w.box("com_steel", x - 0.008, 0.8, -0.3, x + 0.008, 0.803, -0.08, "-y")
            w.box("com_wall", x - 0.016, 0.803, -0.28 + 0.03 * (k * 5 % 6), x + 0.016, 0.82, -0.25 + 0.03 * (k * 5 % 6), "-y")
            for j in range(2):
                w.box(("com_orange", "com_set_lt", "com_dado")[(k + j) % 3], x - 0.015, 0.8, -0.02 + 0.06 * j, x + 0.015, 0.815, 0.01 + 0.06 * j, "-y")
    I.solid(r, _turned(u, v, rot, -0.85, -0.4, 0.85, 0.4), 0, 0.8)
    a = math.radians(rot)
    for x in (-0.3, 0.3):
        I.put(r, "monitor", u + x * math.cos(a) + 0.26 * math.sin(a), v + x * math.sin(a) - 0.26 * math.cos(a), rot + 180, y=0.74, loose=True)


def studio_east(I, r):
    """The open studio: a green wall rounded into the floor, a small set of two chairs, three cameras, black curtains."""
    u0, v0, u1, v1 = r.rect
    m, y = I.mesh(r), r.y
    a, c, bend = v0 + 1.3, v1 - 1.9, 0.9
    pts = [(u0 + 4.6, y + 0.012), (u0 + bend, y + 0.012)] + [(u0 + 0.06 + (bend - 0.06) * (1 - math.sin(t)), y + 0.012 + bend * (1 - math.cos(t))) for t in (math.pi / 2 * k / 6 for k in range(1, 7))] + [(u0 + 0.06, y + 2.75)]
    for p, q in zip(pts, pts[1:]):
        m.quad("com_cyc", (q[0], q[1], a), (p[0], p[1], a), (p[0], p[1], c), (q[0], q[1], c))
    I.solid(r, (u0, a, u0 + 0.5, c), 0, 2.7)
    drapes(m, r, "front", u0 + 0.3, u1 - 0.3, y + 2.75), drapes(m, r, "back", u0 + 0.3, u0 + 9.2, y + 2.75)
    for x0, x1, v in ((u0 + 0.2, u1 - 0.2, v0 + 0.2), (u0 + 0.2, u0 + 9.3, v1 - 0.2)):
        m.rod("com_steel", (x0, y + 2.78, v), (x1, y + 2.78, v), 0.02, 5)
    grid(m, r, y + r.h - 0.12)
    mid = (a + c) / 2
    I.put(r, "rug_round", u0 + 3.0, mid, tint="#8C8378")
    for s in (-1, 1):
        I.put(r, "chair_lounge", u0 + 2.6, mid + s * 0.95, 90 + s * 32, tint=RUST, tint2=OAK)
    I.put(r, "table_side", u0 + 2.5, mid, 0, tint=OAK), I.put(r, "mug", u0 + 2.5, mid, y=0.58, loose=True)
    for u, v, t in ((u0 + 6.6, mid - 2.9, 300), (u0 + 7.4, mid, 270), (u0 + 6.6, mid + 2.9, 240)):
        I.put(r, "camera_studio", u, v, t)
    for v, t in ((mid - 3.1, 60), (mid + 3.0, 120)):
        I.put(r, "spot_floor", u0 + 4.9, v, t)
    mixer(I, r, u1 - 1.5, mid - 1.6, 90), I.put(r, "chair_task", u1 - 0.6, mid - 1.6, 270, tint="#33373B")
    flat(I, r, u1 - 2.1, v0 + 1.6, 160, "com_set"), I.put(r, "stepladder", u1 - 0.6, v0 + 5.9, 270)
    I.put(r, "shelf_stock", u0 + 8.3, v1 - 0.55, 180)
    for p in ((u0 + 2.5, mid), (u0 + 7.0, mid - 2.5), (u0 + 7.0, mid + 2.5), (u1 - 2.4, mid)):
        I.light(r, *p, 2.6, 2.6)
    I.wall_put(r, "extinguisher", "right", v0 + 7.0), I.wall_put(r, "exit_wall", "back", u0 + 11.0, y=0.1)


def studio_west(I, r):
    """The news studio: the desk for two before a wall of light and screens, a second corner for interviews, three cameras."""
    u0, v0, u1, v1 = r.rect
    m, y = I.mesh(r), r.y
    grid(m, r, y + r.h - 0.12)
    drapes(m, r, "left", v0 + 0.3, v1 - 0.3, y + 2.75), drapes(m, r, "front", u0 + 0.3, u0 + 4.0, y + 2.75)
    # ---- the wall behind the news desk, along the far end: fields of blue, strips of light, a town at dusk on three screens
    w, mid = u1 - 0.3, (v0 + v1) / 2 - 0.6
    m.box("com_set", w - 0.12, y, mid - 3.5, w, y + 2.7, mid + 3.5, "-y")
    I.solid(r, (w - 0.25, mid - 3.5, u1, mid + 3.5), 0, 2.7)
    for s in (-1, 1):
        for k, x in enumerate((1.28, 2.45)):
            lo, hi = sorted((mid + s * x, mid + s * (x + 1.02)))
            m.box("com_set_lt", w - 0.16, y + 0.25, lo, w - 0.12, y + 2.5, hi)
            lo, hi = sorted((mid + s * (x - 0.06), mid + s * (x - 0.02)))
            m.box("com_glow", w - 0.15, y + 0.1, lo, w - 0.12, y + 2.6, hi)
    m.box("com_screen", w - 0.17, y + 0.95, mid - 1.15, w - 0.12, y + 2.3, mid + 1.15)
    m.box("com_sky", w - 0.174, y + 1.0, mid - 1.1, w - 0.17, y + 2.25, mid + 1.1)
    for k, h in enumerate((0.34, 0.5, 0.3, 0.62, 0.85, 0.55, 0.4, 0.7, 0.45, 0.3, 0.38)):
        m.box("com_town", w - 0.178, y + 1.0, mid - 1.1 + 0.2 * k, w - 0.174, y + 1.0 + h, mid - 0.9 + 0.2 * k)
    # the desk: a flat bow with a light under its edge
    c, n, pts = (w + 0.25, mid), 8, []
    for k in range(n + 1):
        t = math.radians(-33 + 66 * k / n)
        pts.append((math.cos(t), math.sin(t)))
    at = lambda p, rad: (c[0] - p[0] * rad, c[1] + p[1] * rad)
    for p, q in zip(pts, pts[1:]):
        o0, o1, i0, i1 = at(p, 3.0), at(q, 3.0), at(p, 2.25), at(q, 2.25)
        f0, f1 = at(p, 2.9), at(q, 2.9)
        m.quad("com_oak", (o0[0], y + 0.78, o0[1]), (o1[0], y + 0.78, o1[1]), (i1[0], y + 0.78, i1[1]), (i0[0], y + 0.78, i0[1]))
        m.quad("com_oak", (i0[0], y + 0.72, i0[1]), (i1[0], y + 0.72, i1[1]), (o1[0], y + 0.72, o1[1]), (o0[0], y + 0.72, o0[1]))
        m.quad("com_glow", (o0[0], y + 0.72, o0[1]), (o1[0], y + 0.72, o1[1]), (o1[0], y + 0.78, o1[1]), (o0[0], y + 0.78, o0[1]))
        m.quad("com_oak", (i1[0], y + 0.72, i1[1]), (i0[0], y + 0.72, i0[1]), (i0[0], y + 0.78, i0[1]), (i1[0], y + 0.78, i1[1]))
        m.quad("com_set", (f0[0], y, f0[1]), (f1[0], y, f1[1]), (f1[0], y + 0.72, f1[1]), (f0[0], y + 0.72, f0[1]))
        m.quad("com_edge", (f1[0], y, f1[1]), (f0[0], y, f0[1]), (f0[0], y + 0.72, f0[1]), (f1[0], y + 0.72, f1[1]))
        I.solid(r, [i0, i1, o1, o0], 0, 0.78)
    for p, t in ((pts[0], 1), (pts[-1], -1)):               # its two ends
        q = [(*at(p, 2.25), 0), (*at(p, 2.9), 0), (*at(p, 2.9), 0.72), (*at(p, 2.25), 0.72)]
        q = [(a, y + h, c_) for a, c_, h in q]
        m.quad("com_set", *q), m.quad("com_set", *q[::-1])
    for s in (-1, 1):
        I.put(r, "chair_task", w - 1.15, mid + s * 0.62, 270, tint="#33373B")
        I.put(r, "papers", w - 2.28, mid + s * 0.62, 270, y=0.78, loose=True)
    for u, v, t in ((u0 + 8.0, mid - 2.3, 62), (u0 + 7.5, mid, 90), (u0 + 8.0, mid + 2.3, 118)):
        I.put(r, "camera_studio", u, v, t)
    # ---- the corner for interviews: three chairs on a low step before a wall of wood
    I.platform(r, (u0 + 0.9, v0 + 0.5, u0 + 4.7, v0 + 3.2), y + 0.15, "com_oak", edge="com_edge")
    for k in range(15):
        m.box("com_oak", u0 + 1.0 + 0.25 * k, y + 0.15, v0 + 0.34, u0 + 1.14 + 0.25 * k, y + 2.5, v0 + 0.4, "-y")
    for u, t in ((1.7, 24), (2.8, 0), (3.9, 336)):
        I.put(r, "chair_lounge", u0 + u, v0 + 1.35, t, y=0.15, tint=BLUE, tint2=OAK)
    I.put(r, "table_coffee_glass", u0 + 2.8, v0 + 2.5, y=0.15), I.put(r, "flowers", u0 + 2.8, v0 + 2.5, y=0.57, loose=True)
    for u, v, t in ((u0 + 5.4, v0 + 2.0, 250), (u0 + 6.3, v0 + 4.0, 290)):
        I.put(r, "spot_floor", u, v, t)
    # ---- who writes and cuts sits at the back
    for k in range(3):
        u = u0 + 1.3 + 1.75 * k
        I.put(r, "desk_office", u, v1 - 2.3, 180, tint=OAK), I.put(r, "computer_set", u, v1 - 2.3, 180, y=0.745, loose=True), I.put(r, "chair_task", u, v1 - 1.5, 180, tint="#33373B")
    for p in ((u0 + 2.8, v0 + 2.2), (u0 + 3.0, v1 - 2.4), (u1 - 2.2, mid - 1.5), (u1 - 2.2, mid + 1.5), (u0 + 7.2, mid)):
        I.light(r, *p, 2.6, 2.6)
    I.wall_put(r, "extinguisher", "back", u0 + 7.6), I.wall_put(r, "exit_wall", "back", u0 + 9.1, y=0.1)


def microphones(D):
    """A round table with four microphones on arms, foam on the walls, a small desk for the sound."""
    r, I = D.r, D.I
    u0, v0, u1, v1 = r.rect
    m, y = I.mesh(r), r.y
    for side, a, c in (("left", v0, v1), ("right", v0, v1)):            # squares of foam, every second one turned
        for i in range(int((c - a - 1.0) / 0.62)):
            for j in range(2):
                v, h = a + 0.5 + 0.62 * i, y + 0.95 + 0.62 * j
                x0, x1 = (u0, u0 + 0.07) if side == "left" else (u1 - 0.07, u1)
                m.box("com_foam" if (i + j) % 2 else "com_orange", x0, h, v, x1, h + 0.58, v + 0.58, "-x" if side == "left" else "+x")
    u, v = (u0 + u1) / 2, v1 - 2.35
    t = D.spot("table_round", u, v, tint=OAK)
    for a in (45, 135, 225, 315):
        s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
        D.spot("chair_stack", u + 0.95 * s, v + 0.95 * c, a, tint=BLUE) or D.spot("chair_stack", u + 1.12 * s, v + 1.12 * c, a, tint=BLUE)
        p, q, e = (u + 0.1 * s, y + 0.75, v + 0.1 * c), (u + 0.28 * s, y + 1.12, v + 0.28 * c), (u + 0.5 * s, y + 1.05, v + 0.5 * c)
        m.rod("com_steel", p, q, 0.01, 4), m.rod("com_steel", q, e, 0.01, 4)
        m.cyl("com_black", e[0], e[2], e[1] - 0.09, e[1] + 0.05, 0.035, n=7)
    d = D.wall("desk_dorm", "mid", D.side("front"), front=0.7, tint=OAK)
    D.on(d, "computer_set"), D.at(d, "chair_task", 0, 0.72, 180, tint="#33373B")
    D.wall("light_emergency", "any", D.side("front"), front=0)
    D.lamp("troffer_square", spacing=2.9)
    _sets.fittings(D, curtains="roller", pictures=0, radiators=False)
    D.finish()


def edit_bays(I, r):
    """Six bays along the window wall, each with a desk, two screens and two chairs, and an aisle before them."""
    u0, v0, u1, v1 = r.rect
    m, y, n = I.mesh(r), r.y, 6
    deep = v1 - 3.3
    for k in range(n):
        a, c = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
        if k:
            m.box("com_foam", a - 0.05, y, deep, a + 0.05, y + 2.2, v1 - 0.25, "-y"), m.box("com_oak", a - 0.06, y + 2.2, deep - 0.01, a + 0.06, y + 2.24, v1 - 0.25)
            I.solid(r, (a - 0.05, deep, a + 0.05, v1 - 0.25), 0, 2.2)
        I.put(r, "desk_standing", a + 0.42, v1 - 1.75, 90, tint=OAK)
        for s in (-0.3, 0.3):
            I.put(r, "monitor", a + 0.3, v1 - 1.75 + s, 90, y=1.05, loose=True)
        for s in (-0.45, 0.45):
            I.put(r, "stool_lab", a + 1.2, v1 - 1.75 + s, 270, tint=BLUE)
        I.ceil_put(r, "troffer_square", (a + c) / 2, v1 - 1.7), I.light(r, (a + c) / 2, v1 - 1.7, 2.8, 0.9)
    for k in range(3):
        u = u0 + (u1 - u0) * (k + 0.5) / 3
        I.ceil_put(r, "troffer", u, v0 + 1.4), I.light(r, u, v0 + 1.4, 2.8, 1.1)
    I.put(r, "table_high", u0 + 3.4, v0 + 0.4, 0, tint=OAK), I.put(r, "printer", u0 + 3.1, v0 + 0.4, 0, y=1.06, loose=True)
    I.wall_put(r, "poster_2", "front", u0 + 8.6), I.wall_put(r, "noticeboard", "front", u0 + 10.4, tint=OAK), I.wall_put(r, "extinguisher", "front", u0 + 5.4)


def edit_lab(D):
    """Four computers with large screens, a table to lay pictures on, shelves, a printer."""
    u0, v0, u1, v1 = D.r.rect
    for k in range(4):
        d = D.spot("desk_office", u0 + 1.3 + (k % 2) * 3.4, v0 + 2.5 + (k // 2) * 2.6, 0, tint=OAK)
        D.on(d, "computer_set", -0.28, 0.0), D.on(d, "monitor", 0.38, -0.05), D.at(d, "chair_task", 0, 0.8, 180, tint="cloth")
    t = D.middle(1.9, 0.8, (0, 90), 0.6, (u1 - 1.8, v1 - 2.5))
    t = D.spot("table_high", *t, tint="wood") if t else None
    D.on(t, "papers", -0.3, 0, top=1.06), D.on(t, "books_open", 0.4, 0, top=1.06)
    for p in ("copier", "shelf_stock", "bookcase_wide", "whiteboard", "noticeboard_large", "poster", "poster_3", "clock_wall", "bin_recycling", "coat_hooks"):
        D.wall(p, "any", front=0.6 if p in ("copier", "shelf_stock", "bookcase_wide") else 0, tint="wood")
    _sets.plant(D, 1)
    D.lamp("troffer", spacing=2.9)
    _sets.fittings(D, curtains="slats", pictures=0)
    D.finish()


def radio_station(D):
    """A desk with sliders, two microphones, walls of records, a sofa for who waits."""
    r, I = D.r, D.I
    u0, v0, u1, v1 = r.rect
    m, y = I.mesh(r), r.y
    u, v = (u0 + u1) / 2, v0 + 3.9
    mixer(I, r, u, v, 0)
    D._block(_turned(u, v, 0, -0.85, -0.4, 0.85, 0.4), y, y + 1.2)
    D.spot("chair_task", u, v - 0.85, 0, tint=RUST)
    g = D.spot("table_class", u, v + 1.5, 180, tint=OAK)
    if g:
        D.at(g, "chair_task", -0.38, -0.72, 0, tint=BLUE), D.at(g, "chair_task", 0.38, -0.72, 0, tint=BLUE)
        for s in (-0.4, 0.4):
            m.rod("com_steel", (u + s, y + 0.74, v + 1.35), (u + s, y + 1.08, v + 1.55), 0.01, 4), m.cyl("com_black", u + s, v + 1.6, y + 1.0, y + 1.14, 0.035, n=7)
    for i in range(6):
        for j in range(2):
            a, h = v0 + 1.2 + 0.72 * i, y + 1.0 + 0.72 * j
            m.box("com_foam" if (i + j) % 2 else "com_set_lt", u0, h, a, u0 + 0.07, h + 0.67, a + 0.67, "-x")
    for p in ("bookcase_wide", "bookcase_wide", "bookcase_wide", "speaker_floor", "sofa_2", "poster", "poster_2", "poster_3", "noticeboard", "clock_wall"):
        D.wall(p, "any", front=0.5 if p.startswith(("book", "sofa", "speak")) else 0, tint="cloth" if p == "sofa_2" else "wood")
    _sets.plant(D, 1)
    D.lamp("track_spots", spacing=2.8)
    _sets.fittings(D, curtains="roller", pictures=0)
    D.finish()


def entrance(D):
    """The lobby behind the front door: a desk, benches, boards, a wall of brick."""
    for p in ("noticeboard_large", "stand_brochures", "bench_wood", "map_wall", "bench_wood", "tv_wall", "bin_recycling", "extinguisher"):
        D.wall(p, "any", D.walls(blank=True), front=0.5 if p in ("bench_wood", "stand_brochures") else 0, tint=OAK)
    m = D.middle(2.0, 2.0, (0,), 0.6, (D.r.rect[0] + 2.2, D.r.rect[1] + 5.0))
    t = D.spot("table_coffee", *m, tint=OAK) if m else None
    D.at(t, "sofa_2", 0, 0.95, 180, tint=BLUE), D.at(t, "sofa_2", 0, -0.95, 0, tint=RUST)
    for d in D.doors:
        if d[3].kind == "entry":
            D.wall("exit_wall", (d[1] + d[2]) / 2, d[0], front=0, y=0.3)
    _sets.plant(D, 3)
    D.lamp("pendant_drum", spacing=2.9)
    _sets.fittings(D, curtains="none", pictures=2)
    D.finish()


def stairs(D):
    """The glazed stair's landings."""
    for p in ("noticeboard_large", "bench_wood", "poster_2", "extinguisher", "poster"):
        D.wall(p, "any", D.walls(blank=True), front=0.6 if p == "bench_wood" else 0, tint=OAK)

    def put(k, near):
        m = D.middle(1.9, 1.9, (0,), 0.3, near)
        t = D.spot("table_round", *m, tint=OAK) if m else None
        _sets.seats(D, t, "chair_stack", 4, tint=(BLUE, RUST)[k % 2]) if t else None
        return bool(t)
    if D.r.area > 60:
        D.fill(put, least=1.9, most=3)
    _sets.plant(D, 2)
    D.lamp("troffer_square", spacing=3.0)
    _sets.fittings(D, curtains="none", pictures=1, radiators=False)
    D.finish()


def build(I, b):
    # the stair's glass runs over all floors, and a little past its walls: one pane a floor
    b.windows[:] = [w for w in b.windows if not (w.y1 > 16 and w.v < 5)]
    n = 300000
    for y, h in zip(Y, H):
        for u, face in ((29.55, 270.0), (40.33, 90.0)):
            b.windows.append(Window(n, u, 3.25, 4.9, max(0.5, y + 0.3), y + h - 0.35, face, "glass", 0))
            n += 1
    P = Plan(I, b, "T4", "U1", "O", ceiling="troffer", curtains="roller", cloth=BLUE, wood=OAK)
    P.fin.accent = "#5B7C93"
    P.floors(*zip(Y, H))
    doors_first(I, b)
    hard = dict(floor_mat="com_floor", wall_mat="com_wall", dado=None)
    oak = dict(leaf="door_oak", frame="com_edge", style="vision")
    soft = dict(floor_mat="com_carpet", wall_mat="com_wall", dado=None)
    wash = lambda k, a, c, front=True, **o: P.room(k, "washroom", "bath", (a, None, c, F) if front else (a, B_, c, None), _sets.toilets, 3, always=True, **o)
    cor, hot = [], []
    for k in range(3):
        cor.append(P.room(k, "corridor", "hall", (17.65 if k == 0 else 7.8, C0, None, C1), way, always=True, opts={**hard, "dado": ("com_dado", 1.15)}))
        r = P.room(k, "stair hall", "hall", (30.2, None, 39.7, F), stairs, always=True, opts=dict(use="lobby", **hard), cut=[(37.55, 13.6, 41, F + 1)])
        hot.append(r)
    P.stairs(hot, (31.9, 0.62, 37.5, 3.7), up="right", kind="dogleg", turn="left", mat="com_floor", rail="steel", under="open")
    for k in range(3):
        P.gap(hot[k], cor[k], at=33.6, w=4.6, h=2.9 if k < 2 else 2.7)
    I.lift((37.7, 13.85, 39.7, F), [(k, c, "front") for k, c in enumerate(cor)], name="A")

    def row(k, front, rooms):
        """rooms: (from, to, label, finish, furnish, its arguments, its door's place, more)."""
        for a, c, label, fin, what, args, at, *more in rooms:
            o = dict(more[0]) if more else {}
            style = {**oak, **o.pop("style", {})}
            opts = {**soft, **o.pop("opts", {})}
            r = P.room(k, label, fin, (a, None, c, F) if front else (a, B_, c, None), what, *args, always=True, opts=opts, **o)
            P.door(cor[k], r, at=at, **{"w": 0.95, **style})
            yield r

    double = dict(w=1.7, leaves=2, style="glass")
    # ---- first floor
    lob = P.room(0, "lobby", "hall", (59.3, None, 67.7, F), entrance, always=True, opts=dict(walls={"left": "com_brick"}, **hard))
    P.gap(lob, cor[0], w=5.2, h=2.9)
    foyer = P.room(0, "foyer", "hall", (END + 0.15, None, 29.95, F), lobby, 2, always=True, opts=dict(use="lobby", **hard))
    P.gap(foyer, cor[0], at=25.2, w=4.6, h=2.9)
    big = P.room(0, "lecture hall", "best", (None, None, END, None), always=True, opts=dict(y=LOW, h=H[0] + Y[0] - LOW, use="theatre", **soft))
    for r, v in ((foyer, 8.6), (foyer, 13.4), (cor[0], 17.3)):
        I.door(r, big, at=v, w=1.6, h=2.1, leaves=2, style="vision", leaf="door_oak", frame="com_edge", into=r, y=Y[0])
    list(row(0, True, [
        (40.3, 47.2, "class room", "best", class_room, ("right", 28), 41.2), (47.35, 59.15, "class room", "best", class_room, ("right", 50), 48.4),
        (67.85, 80.55, "students' lounge", "best", lounge, (8,), 74.2, dict(style=double, opts=dict(walls={"left": "com_brick"}))),
        (80.7, None, "class room", "best", class_room, ("left", 60), 94.6)]))
    list(row(0, False, [
        (17.65, 21.6, "washroom", "bath", _sets.toilets, (3,), 20.5, dict(style=dict(style="flush"), opts=dict(floor_mat="tile_grey"))),
        (21.75, 25.7, "washroom", "bath", _sets.toilets, (3,), 22.8, dict(style=dict(style="flush"), opts=dict(floor_mat="tile_grey"))),
        (39.85, 45.2, "meeting room", "room", _sets.seminar, (), 41.0), (45.35, 58.25, "class room", "best", class_room, ("right", 34), 46.3),
        (58.4, 69.6, "office", "room", _sets.office, (4,), 64.0), (69.75, 84.05, "class room", "best", class_room, ("left", 40), 83.0),
        (84.2, 91.3, "reading room", "room", _sets.library, (), 87.7)]))
    rear = P.room(0, "rear hall", "hall", (30.2, B_, 39.7, None), lobby, 1, always=True, opts=dict(use="lobby", **hard))
    P.gap(rear, cor[0], at=33.6, w=3.0, h=2.9)
    side = P.room(0, "side hall", "hall", (91.45, B_, None, None), stairs, always=True, opts=dict(use="lobby", **hard))
    P.gap(side, cor[0], w=2.2, h=2.7)
    # ---- second floor
    k = 1
    r = P.room(k, "class room", "best", (None, None, 7.65, None), class_room, "back", 60, always=True, opts=soft)
    P.door(cor[k], r, at=17.3, w=0.95, **oak)
    list(row(k, True, [
        (7.8, 14.6, "class room", "best", class_room, ("right", 28), 8.7), (14.75, 22.0, "class room", "best", class_room, ("right", 30), 15.7), (22.15, 29.95, "open office", "room", _sets.office, (4,), 26.0),
        (40.3, 47.2, "class room", "best", class_room, ("right", 28), 41.2), (47.35, 60.7, "class room", "best", class_room, ("right", 60), 48.4), (60.85, 68.65, "class room", "best", class_room, ("right", 34), 61.8),
        (68.8, 79.9, "class room", "best", class_room, ("right", 48), 69.8),
        (80.05, 84.0, "washroom", "bath", _sets.toilets, (3,), 82.9, dict(style=dict(style="flush"), opts=dict(floor_mat="tile_grey"))),
        (84.15, 88.1, "washroom", "bath", _sets.toilets, (3,), 85.2, dict(style=dict(style="flush"), opts=dict(floor_mat="tile_grey"))),
        (88.25, None, "office", "room", _sets.office, (3,), 91.5)]))
    list(row(k, False, [
        (7.8, 18.55, "class room", "best", class_room, ("left", 28), 17.5), (18.7, 27.55, "class room", "best", class_room, ("left", 24), 26.6), (27.7, 39.3, "students' lounge", "best", lounge, (5,), 33.6, dict(style=double)),
        (39.45, 45.2, "meeting room", "room", _sets.seminar, (), 41.0), (45.35, 58.25, "class room", "best", class_room, ("right", 34), 46.3), (58.4, 64.95, "meeting room", "room", _sets.seminar, (), 61.6),
        (65.1, 69.6, "office", "room", _sets.office, (1,), 67.3), (69.75, 84.05, "class room", "best", class_room, ("left", 40), 83.0), (84.2, None, "class room", "best", class_room, ("left", 28), 94.4)]))
    # ---- third floor
    k = 2
    for w in b.windows:
        if w.y0 > 9.5 and (w.v < 7 and w.u > 69 and w.facing in (0, 359, 360) or w.u > 95 and w.v < 12):
            I.skip_window(w.i, "behind it hangs a studio's black curtain")
    r = P.room(k, "class room", "best", (None, None, 7.65, None), class_room, "back", 60, always=True, opts=soft)
    P.door(cor[k], r, at=17.3, w=0.95, **oak)
    dark = dict(windows=False, floor_mat="com_studio", wall_mat="com_edge", ceil_mat="com_edge", skirting=None, walls={}, use="paint")
    made = list(row(k, True, [
        (7.8, 14.6, "radio station", "best", radio_station, (), 11.2, dict(opts=dict(use="workshop"))), (14.75, 22.0, "office", "room", _sets.office, (3,), 18.4),
        (22.15, 25.95, "washroom", "bath", _sets.toilets, (3,), 24.9, dict(style=dict(style="flush"), opts=dict(floor_mat="tile_grey"))),
        (26.1, 29.95, "washroom", "bath", _sets.toilets, (3,), 27.1, dict(style=dict(style="flush"), opts=dict(floor_mat="tile_grey"))),
        (40.3, 47.2, "class room", "best", class_room, ("right", 28), 41.2), (47.35, 53.45, "meeting room", "room", _sets.seminar, (), 50.4), (53.6, 59.6, "meeting room", "room", _sets.seminar, (), 56.6),
        (59.75, 68.85, "computer room", "best", edit_lab, (), 64.3),
        (69.0, 80.95, "studio east", "best", None, (), 80.0, dict(style=dict(w=1.7, leaves=2, style="flush"), opts=dark)),
        (81.1, None, "studio west", "best", None, (), 90.2, dict(style=dict(w=1.7, leaves=2, style="flush"), opts=dark))]))
    low = list(row(k, False, [
        (7.8, 18.55, "class room", "best", class_room, ("left", 28), 17.5), (18.7, 27.55, "class room", "best", class_room, ("left", 24), 26.6), (27.7, 39.3, "students' lounge", "best", lounge, (5,), 33.6, dict(style=double)),
        (39.45, 45.2, "meeting room", "room", _sets.seminar, (), 41.0), (45.35, 58.25, "class room", "best", class_room, ("right", 34), 46.3), (58.4, 69.6, "class room", "best", class_room, ("right", 30), 59.4),
        (69.75, 84.05, "edit bays", "best", None, (), 70.9, dict(opts=dict(use="print"))), (84.2, 91.3, "microphone room", "best", microphones, (), 90.3, dict(opts=dict(use="meeting room"))),
        (91.45, None, "microphone room", "best", microphones, (), 92.4, dict(opts=dict(use="meeting room")))]))
    ways_in(I, b)
    hall(I, big)
    studio_east(I, made[8]), studio_west(I, made[9]), edit_bays(I, low[6])
    P.dress()
