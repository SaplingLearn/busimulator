"""855 Commonwealth Avenue, the college of the arts in a motor car showroom of the 1920s, and the wing behind it: both ground floors.

READ: five storeys; the front's big arched panes opened again; on the first floor an art gallery whose glass turns dark by itself, and a
studio for movement; a new lounge for students; washrooms for one; a way in in the middle of the front, in an alcove; rooms to practise
and to teach music. Which room lies where, and all the furniture, is ESTIMATE: refs/survey/fine-arts-inside.md. The floors above are
shut doors. In the wing behind, which the map knows only as a part of the college, the music rooms are invented.

Plan of each: u along its front, v into it.
"""
import math

from . import _sets
from ._materials import M
from ._plans import Plan, doors_first, ways_in
from .kenmore_class import class_room

MAIN, WING = "way/29680728", "way/29580360"
BUILDINGS = {MAIN, WING}
MATERIALS = {"far_floor": M("#A9A49A", "concrete", gloss=0.3), "far_white": M("#F0EEE8", "plaster"), "far_sprung": M("#C69A66", "boards", 0.09, 0.06, 0.3), "far_green": M("#4F6B5E"), "far_clay": M("#B4613F")}
OAK = "#A9774A"
HUES = "#B4613F", "#2F7F86", "#DCA23A", "#6B3F63", "#4F6B5E", "#3E5F8A"


def gallery(D):
    """White walls, loose walls in the middle with works on both sides, three pieces on plinths."""
    r, I = D.r, D.I
    u0, v0, u1, v1 = r.rect
    m = I.mesh(r)
    n = 3
    for k in range(n):
        u = u0 + (u1 - u0) * (k + 0.5) / n
        a, c, v = u - 2.1, u + 2.1, (v0 + v1) / 2 + (0.9 if k % 2 else -0.5)
        m.box("far_white", a, r.y, v - 0.14, c, r.y + 3.1, v + 0.14, "-y")
        I.solid(r, (a, v - 0.14, c, v + 0.14), 0, 3.1)
        for s in (-1, 1):                                   # flat works, framed: bands of colour
            for j in range(2):
                x, z = u - 1.0 + 2.0 * j, v + s * 0.141
                lo, hi = sorted((z, z + s * 0.03))
                m.box("trim_black", x - 0.66, r.y + 1.05, lo, x + 0.66, r.y + 2.15, hi)
                h = 1.0 / 4
                for i in range(4):
                    lo2, hi2 = sorted((z + s * 0.03, z + s * 0.034))
                    m.box(("far_clay", "far_green", "far_white", "bth_teal", "bth_sun", "bth_plum")[(i * (j + 2) + k + s) % 6], x - 0.6, r.y + 1.1 + h * i, lo2, x + 0.6, r.y + 1.1 + h * (i + 1), hi2)
    for k in range(3):                                      # plinths with something round, something square, something tall
        u, v = u0 + (u1 - u0) * (k + 1) / 4 + (0.9 if k == 1 else 0), v0 + 2.2 if k % 2 else v1 - 2.0
        m.box("far_white", u - 0.3, r.y, v - 0.3, u + 0.3, r.y + 0.95, v + 0.3, "-y")
        I.solid(r, (u - 0.3, v - 0.3, u + 0.3, v + 0.3), 0, 1.7)
        if k == 0:
            m.lathe("far_clay", u, v, [(0.05, r.y + 0.95), (0.2, r.y + 1.1), (0.24, r.y + 1.3), (0.12, r.y + 1.52), (0.16, r.y + 1.6)], n=14)
        elif k == 1:
            for i in range(4):
                m.box("bronze", u - 0.2 + 0.04 * i, r.y + 0.95 + 0.17 * i, v - 0.14, u + 0.08 + 0.05 * i, r.y + 1.12 + 0.17 * i, v + 0.14)
        else:
            m.cyl("marble", u, v, r.y + 0.95, r.y + 1.75, 0.13, r1=0.05, n=10)
    for p in ("auto_painting", "auto_print", "auto_painting", "auto_painting", "auto_print", "auto_painting"):
        D.wall(p, "any", D.walls(blank=True), front=0, gap=0.5, tint=D.rng.choice(HUES))
    for u in (u0 + (u1 - u0) / 3, u0 + 2 * (u1 - u0) / 3):
        D.spot("bench_pad", u, (v0 + v1) / 2, 90, tint="#3A3A3A")
    D.lamp("auto_track", spacing=2.9)
    D.switches()
    D.finish()


def movement(D):
    """A sprung floor, mirrors along one wall, bars, a piano."""
    r, I = D.r, D.I
    u0, v0, u1, v1 = r.rect
    m = I.mesh(r)
    a, c = u0 + 9.5, u1 - 1.5                               # mirrors side by side over the back wall, past the door from the lobby
    n = int((c - a) / 1.5)
    for k in range(n):
        x = a + 1.5 * k
        m.box("mirror", x + 0.01, r.y + 0.12, v1 - 0.03, x + 1.49, r.y + 2.3, v1)
    for y in (0.78, 1.06):                                  # two bars before them
        m.box("far_sprung", a, r.y + y, v1 - 0.34, a + 1.5 * n, r.y + y + 0.045, v1 - 0.295)
    for k in range(0, n + 1, 2):
        m.box("trim_black", a + 1.5 * k - 0.02, r.y, v1 - 0.36, a + 1.5 * k + 0.02, r.y + 1.12, v1 - 0.28)
    I.solid(r, (a, v1 - 0.36, a + 1.5 * n, v1), 0, 1.12)
    D.wall("piano_upright", "corner", front=0.9, tint="#2A2A2A")
    for p in ("mats_stack", "speaker_floor", "mirror_full", "clock_wall", "coat_hooks"):
        D.wall(p, "any", front=0.3, tint="cloth") if p != "speaker_floor" else None
    D.lamp("strip_light_long", spacing=3.4)
    _sets.fittings(D, curtains=None, pictures=0)
    D.finish()


def atelier(D, kind):
    """Painting, modelling or printing: what the trade stands on, its shelves and sink along the walls."""
    r = D.r
    u0, v0, u1, v1 = r.rect
    around = dict(paint=("auto_sink", "auto_rack_canvas", "auto_rack_canvas", "auto_pinup", "auto_painting", "auto_painting"),
                  model=("auto_sink", "auto_bins_clay", "auto_shelf_pots", "auto_shelf_pots", "auto_shelf_pots", "shelf_stock"),
                  prints=("auto_sink", "auto_rack_drying", "auto_rack_drying", "auto_print", "auto_pinup", "auto_print"))[kind]
    for p in around:
        D.wall(p, "any", front=0.5 if p not in ("auto_pinup", "auto_painting", "auto_print") else 0, tint=D.rng.choice(HUES) if "print" in p or "paint" in p else "wood")
    nu, nv = int((u1 - u0 - 2.4) / 2.6), int((v1 - v0 - 3.4) / 2.7)
    for i in range(nu):
        for j in range(nv):
            u, v = u0 + 1.2 + (u1 - u0 - 2.4) * (i + 0.5) / nu, v0 + 1.8 + (v1 - v0 - 3.2) * (j + 0.5) / nv
            if kind == "paint":
                e = D.spot("auto_easel", u, v, (i * 3 + j * 5) % 8 * 20 - 70, tint=HUES[(i + 2 * j) % 6], tint2=HUES[(i * 2 + j + 3) % 6])
                D.at(e, "stool_low", 0.35, 0.95, tint="wood") if e else None
                D.at(e, "auto_cart_paint", 0.85, 0.35) if e and (i + j) % 2 == 0 else None
            elif kind == "model":
                e = D.spot("auto_wheel" if j == 0 else "auto_bench_sculpt", u, v, 0 if j else 180, tint="wood")
                D.at(e, "stool_low", 0.0, 0.95, tint="wood") if e and j else None
            elif (i + j) % 2 == 0:
                D.spot("auto_press" if j % 2 else "auto_table_cutting", u, v, 0, tint="wood")
            else:
                D.spot("auto_drawers_flat", u, v, 0, tint="#8E9599")
    D.lamp("strip_light_long", spacing=3.2)
    _sets.fittings(D, curtains=None, pictures=0)
    D.finish()


def lounge(D):
    r = D.r
    u0, v0, u1, v1 = r.rect
    for p in ("vending_snacks", "vending_drinks", "noticeboard_large", "water_cooler", "auto_painting", "auto_painting", "bin_recycling"):
        D.wall(p, "any", front=0.7 if "vend" in p else 0, tint=HUES[1])
    for i in range(2):
        for j in range(3):
            u, v = u0 + (u1 - u0) * (0.27 + 0.46 * i), v0 + 2.6 + (v1 - v0 - 5.0) * j / 2
            if (i + j) % 2:
                t = D.spot("table_round", u, v, tint=OAK)
                _sets.seats(D, t, "chair_bentwood", 4, tint=OAK) if t else None
            else:
                t = D.spot("table_coffee", u, v, 0, tint=OAK)
                if t:
                    D.at(t, "un_sofa", 0, -1.05, 0, tint=HUES[(i + j) % 3]), D.at(t, "un_sofa", 0, 1.05, 180, tint=HUES[(i + j + 1) % 3])
                    D.on(t, "books_open", 0.2, 0)
    _sets.plant(D, 3)
    D.lamp("pendant_dome", spacing=3.3)
    _sets.fittings(D, curtains=None, pictures=2)
    D.finish()


def ensemble(D, n):
    """Chairs and stands in arcs round a conductor, a grand piano, drums behind."""
    r = D.r
    u0, v0, u1, v1 = r.rect
    u, v = (u0 + u1) / 2, v0 + 2.2
    D.spot("stool_wood", u, v, 180, tint=OAK), D.spot("music_stand", u, v + 0.9, 180)
    D.spot("piano_grand", u1 - 2.2, v0 + 2.4, 90), D.spot("drum_kit", u, v1 - 1.9, 0, tint="#7A2B2E")
    for rad, k in ((2.6, 6), (3.9, 8), (5.2, 11))[:n]:
        for i in range(k):
            a = math.radians(25 + 130 * i / (k - 1))
            t = math.degrees(a) - 90
            if D.spot("chair_stack", u + rad * math.cos(a), v + rad * math.sin(a), t, tint="#3E5570") and i % 2 == 0:
                D.spot("music_stand", u + (rad - 0.66) * math.cos(a), v + (rad - 0.66) * math.sin(a), t)
    for p in ("whiteboard_large", "cubbies", "cubbies", "clock_wall", "noticeboard_large"):
        D.wall(p, "any", front=0.5 if p == "cubbies" else 0, tint=OAK)
    D.lamp("troffer", spacing=3.0)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def practice(D):
    """Hardly more than a piano, its bench, a stand and a mirror."""
    p = D.wall("piano_upright", "mid", D.walls(), front=1.0, tint="#5A3A26")
    D.at(p, "piano_bench", 0, 0.85, tint="#2A2A2A") if p else None
    D.spot("music_stand", (D.r.rect[0] + D.r.rect[2]) / 2 - 0.5, D.r.rect[1] + 1.6, 20)
    for q in ("mirror_wall", "coat_hooks", "chair_stack"):
        D.wall(q, "any", front=0, tint=OAK) if q != "chair_stack" else None
    D.lamp("troffer", n=1)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def passage(D, boards=3):
    for k in range(boards):
        D.wall("noticeboard_large", "any", D.walls(blank=True), front=0, tint=OAK)
    for p in ("fountain", "extinguisher", "extinguisher", "auto_lockers", "auto_lockers", "auto_lockers", "clock_wall", "map_wall"):
        D.wall(p, "any", D.walls(blank=True), front=0.6 if "lock" in p else 0, tint="#8E9599")
    for k in range(2):
        D.wall("bench_wood", "any", D.walls(blank=True), front=0.6, tint=OAK)
    D.lamp("troffer", spacing=3.4)
    D.switches()
    D.finish()


def entrance(D):
    r = D.r
    if r.h > 4:                                             # the showroom's columns, a desk to ask at
        u0, v0, u1, v1 = r.rect
        m = D.I.mesh(r)
        for u in (u0 + 3.0, u1 - 3.0):
            for v in (v0 + 3.6, v1 - 3.2):
                m.cyl("far_white", u, v, r.y, r.y + 3.9, 0.27, n=12)
                m.lathe("far_white", u, v, [(0.27, r.y + 3.85), (0.33, r.y + 4.0), (0.62, r.y + 4.45), (0.62, r.y + r.h)], n=12)
                D.I.solid(r, (u - 0.27, v - 0.27, u + 0.27, v + 0.27), 0, 4.0)
        t = D.spot("desk_reception", u1 - 2.0, (v0 + v1) / 2 + 0.3, 90, tint=OAK)
        D.at(t, "chair_task", 0, -0.75, 0, tint="cloth") if t else None
    for p in ("bench_wood", "bench_wood", "noticeboard_large", "auto_painting", "auto_painting", "stand_brochures", "map_wall", "extinguisher"):
        D.wall(p, "any", D.walls(blank=True), front=0.5 if "bench" in p else 0, tint=OAK)
    _sets.plant(D, 2)
    D.lamp("pendant_globe_large" if r.h > 4 else "troffer", spacing=3.4)
    D.switches()
    D.finish()


def build(I, b):
    (main if b.ref == MAIN else wing)(I, b)


def start(I, b, h):
    P = Plan(I, b, "T4", "U1", "O", ceiling="troffer", curtains="roller", cloth="#3E5570", wood=OAK)
    P.fin.accent = "#4F6B5E"
    P.floors((0.0, h))
    doors_first(I, b)
    return P


def main(I, b):
    P = start(I, b, 4.6)
    I.skip_window(next(w.i for w in b.windows if w.kind == "glass" and w.storey == 0), "the front door")
    for w in b.windows:                                     # the showroom's pane behind the alcove of the door
        if w.storey == 0 and w.v < 1 and abs(w.u - 38.13) < 0.5:
            I.skip_window(w.i, "the front door")
    plain = dict(floor_mat="far_floor", dado=None)
    room = lambda n, rect, what, *a, **o: P.room(0, n, "best", rect, what, *a, always=True, opts={**plain, **o})
    front = P.room(0, "lobby", "hall", (31.5, None, 44.8, 12.0), entrance, always=True, opts={**plain, "h": 4.6})
    hall = P.room(0, "corridor", "hall", (None, 12.15, None, 14.7), passage, 4, always=True, opts={**plain, "h": 3.4})
    art = room("art gallery", (None, None, 31.35, 12.0), gallery, wall_mat="far_white", ceil_mat="far_white")
    dance = room("movement studio", (44.95, None, None, 12.0), movement, floor_mat="far_sprung")
    back = [room("modelling studio", (None, 14.85, 15.85, None), atelier, "model", use="sculpt"), room("painting studio", (16.0, 14.85, 31.35, None), atelier, "paint", use="paint"),
            room("students lounge", (31.5, 14.85, 44.8, None), lounge, use="students' lounge"), room("print studio", (53.3, 14.85, None, None), atelier, "prints", use="print")]
    wash = [P.room(0, "washroom", "bath", (a, 14.85, c, 20.0), _sets.toilets, n, always=True) for a, c, n in ((44.95, 49.05, 2), (49.2, 53.15, 2))]
    I.entry(front, wall="front", at=38.13, w=1.8, h=2.2, leaves=2, style="glass", glazed=1.0, leaf="#423932", frame="trim_black")
    P.gap(front, hall, w=4.4, h=2.9)
    oak = dict(leaf="door_oak", frame="trim_dark")
    I.opening(front, art, at=6.5, w=2.4, h=2.9, frame="trim_dark"), I.door(front, dance, at=9.0, w=1.7, h=2.2, leaves=2, style="vision", **oak)
    for r, at in zip(back, (12.0, 23.7, 38.1, 60.0)):
        I.door(hall, r, at=at, w=1.7, h=2.2, leaves=2, style="vision", **oak)
    for r, at in zip(wash, (46.0, 52.1)):
        I.door(hall, r, at=at, w=0.9, h=2.05, style="flush", **oak)
    for u in (4.0, 20.0, 50.0, 66.0):                       # to the stairs and the rest
        I.shut_door(hall, "front", u, w=0.9, style="flush", **oak)
    P.dress()


def wing(I, b):
    P = start(I, b, 3.6)
    plain = dict(floor_mat="far_floor", dado=None)
    G, c0, c1 = 0.15, 7.55, 9.75
    front = P.room(0, "lobby", "hall", (42.5, None, 48.5, c0 - G), entrance, always=True, opts=plain)
    hall = P.room(0, "corridor", "hall", (23.5, c0, 80.0, c1), passage, 3, always=True, opts=plain)
    oak = dict(leaf="door_oak", frame="trim_dark")
    P.gap(front, hall, w=3.0, h=2.6)
    for k in range(6):
        a = 23.5 + 3.15 * k
        r = P.room(0, "practice room", "best", (a, None, a + 3.0, c0 - G), practice, always=True, opts=dict(floor_mat="kcl_carpet"))
        I.door(hall, r, at=a + 1.5, w=1.0, h=2.05, style="vision", **oak)
    r = P.room(0, "class room", "best", (48.65, None, 62.0, c0 - G), class_room, "left", 40, always=True, opts=dict(floor_mat="kcl_carpet"))
    I.door(hall, r, at=61.0, w=1.0, h=2.05, style="vision", **oak)
    r = P.room(0, "teaching studio", "best", (62.15, None, 71.0, c0 - G), ensemble, 1, always=True, opts=dict(use="practice room", floor_mat="far_sprung"))
    I.door(hall, r, at=69.9, w=1.0, h=2.05, style="vision", **oak)
    r = P.room(0, "rehearsal room", "best", (51.0, c1 + G, 66.5, 23.5), ensemble, 3, always=True, opts=dict(use="practice room", floor_mat="far_sprung"))
    I.door(hall, r, at=52.3, w=1.7, h=2.2, leaves=2, style="vision", **oak)
    r = P.room(0, "washroom", "bath", (44.0, c1 + G, 50.85, 14.5), _sets.toilets, 4, always=True)
    I.door(hall, r, at=46.0, w=0.9, h=2.05, style="flush", **oak)
    for u in (30.0, 36.0, 69.5, 75.0):
        I.shut_door(hall, "back", u, w=0.9, style="flush", **oak)
    I.shut_door(hall, "front", 75.0, w=0.9, style="flush", **oak)
    ways_in(I, b)
    P.dress()
