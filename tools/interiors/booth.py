"""820 Commonwealth Avenue, the studio theatre of 2017 and the workshops behind it: the ground floor and the lobby's mezzanine.

READ: a lobby three storeys high behind a wall of glass (floor of blue stone in slabs of 0.61 x 1.22 m with strips of steel and light let
in, walls of eucalyptus veneer, a ceiling of mirror-bright metal tiles, upholstered benches), over it the edge of a mezzanine in black
metal with a line from Hamlet cut into it; a studio theatre of 250 seats with a black floor, slats of stained ash, nine lighting
trusses and a catwalk, and a door 5.5 m high to the scene shop; behind them one corridor nearly 90 m long with a mural and coloured
lamps, workshops for scenery, paint and costumes, design rooms and class rooms. Which room lies where, and which line of the play it is,
is an ESTIMATE. Item by item: refs/survey/booth-inside.md. What is not shown is a shut door.

Plan: u along the plaza to the west, v away from it. The theatre's block is u 63 to 99; the long rear wing runs along the whole of v 50 to 67.
"""
import math

from . import _sets
from ._facade import Window
from ._materials import M
from ._plans import Plan, doors_first, ways_in
from .kenmore_class import class_room

REF = "way/825285416"
BUILDINGS = {REF}

MATERIALS = {
    "bth_stone": M("#5F686D", "stone", 0.61, 0.10, 0.18), "bth_veneer": M("#8E6448", "wood", gloss=0.2), "bth_joint": M("#5E3F2B"),
    "bth_mirror": M("#AEB4B6", "grid", 0.61, gloss=0.7), "bth_strip": M((255, 244, 220), glow=0.9, glow_on="always"), "bth_steel": M("#A9AEB1", "metal", gloss=0.5),
    "bth_black": M("#1F1E1E", gloss=0.1), "bth_board": M("#37383A", "concrete", gloss=0.12), "bth_ash": M("#80593F", "wood", gloss=0.1),
    "bth_dark": M("#45413F", "plaster"), "bth_floor": M("#8C8983", "concrete", gloss=0.35), "bth_wall": M("#E6E3DB", "plaster"),
    "bth_shop": M("#B9B6AE", "concrete", gloss=0.1), "bth_rust": M("#B5532E"), "bth_teal": M("#2F7F86"), "bth_sun": M("#DCA23A"), "bth_plum": M("#6B3F63"),
    "bth_seat": M("#7A2B2E", "fabric"), "bth_canvas": M("#DCD2BC", "fabric"),
}
CAYENNE, ASH, STEEL = "#B0472B", "#8A6A4E", "#8E9599"
LOBBY_H, MEZZ = 11.3, 5.0
SEAT, PITCH, RISE, ROWS = 0.52, 0.95, 0.32, 11
LINE = "THE PLAY'S THE THING".replace("'", " ")


def truss(m, u0, u1, v, y):
    """A lighting truss from u0 to u1, its lower chords at y: four chords, lacing on both sides, a lantern every metre."""
    for h in (y, y + 0.3):
        for z in (v - 0.15, v + 0.15):
            m.box("bth_steel", u0, h - 0.022, z - 0.022, u1, h + 0.022, z + 0.022)
    n = round((u1 - u0) / 0.6)
    s = (u1 - u0) / n
    for k in range(n):
        for z in (v - 0.15, v + 0.15):
            m.rod("bth_steel", (u0 + s * k, y, z), (u0 + s * (k + 1), y + 0.3, z) if k % 2 else (u0 + s * (k + 1), y + 0.3, z), 0.012, 3) if k % 2 else m.rod("bth_steel", (u0 + s * k, y + 0.3, z), (u0 + s * (k + 1), y, z), 0.012, 3)
    for k in range(int(u1 - u0)):
        u = u0 + 0.5 + k
        m.box("bth_black", u - 0.1, y - 0.42, v - 0.1, u + 0.1, y - 0.06, v + 0.1)
        m.box("lamp_warm", u - 0.075, y - 0.426, v - 0.075, u + 0.075, y - 0.42, v + 0.075, "+y")


def flat(I, r, u, v, rot, mat, w=1.8, h=3.0, hole=True):
    """A painted wall of canvas with a window in it, a brace behind."""
    with I.frame(r, u, v, rot) as m:
        a, y0, y1 = (0.35, 1.0, 2.1) if hole else (0.0, 0.0, 0.0)
        for x0, x1, p, q in ((-w / 2, -a, 0, h), (a, w / 2, 0, h)) + (((-a, a, 0, y0), (-a, a, y1, h)) if hole else ()):
            m.box(mat, x0, p, -0.02, x1, q, 0.02, "-y-z"), m.quad("bth_canvas", (x1, p, -0.02), (x0, p, -0.02), (x0, q, -0.02), (x1, q, -0.02))
        for x0, x1, p, q in ((-a - 0.07, a + 0.07, y1, y1 + 0.07), (-a - 0.07, a + 0.07, y0 - 0.07, y0), (-0.02, 0.02, y0, y1), (-a, a, 1.53, 1.57)) if hole else ():
            m.box("trim_white", x0, p, -0.03, x1, q, 0.04)
        m.rod("pine", (0.6, 2.2, -0.03), (0.6, 0.03, -0.75), 0.025, 4)
    I.solid(r, _turned(u, v, rot, -w / 2, -0.75, w / 2, 0.04), 0, 2.2)


def _turned(u, v, rot, x0, z0, x1, z1):
    """A rectangle of a piece's own frame on the plan."""
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    return [(u + x * c + z * s, v + x * s - z * c) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]


def glass(b):
    """The sheets of the lobby's front, three rows of them; the outside has them as one wall of glass and lists only what stands by the doors."""
    gates = sorted((d.u - 1.56, d.u + 1.56) for d in b.doors if d.facing == 0)
    b.windows[:] = [w for w in b.windows if not (w.facing in (0, 1, 360) and w.v < 1 and w.w < 2)]
    n, face, lo, hi = 300000, b.doors[0].v, 64.0, 98.4
    add = lambda a, c, y0, y1: b.windows.append(Window(n + len(b.windows), (a + c) / 2, face, c - a - 0.06, y0, y1, 0.0, "glass", 0))
    cells = []
    at = lo
    for a, c in gates + [(hi, hi)]:
        k = max(1, round((a - at) / 2.13))
        cells += [(at + (a - at) * i / k, at + (a - at) * (i + 1) / k) for i in range(k)]
        at = c
    for a, c in cells:
        add(a, c, 0.12, 4.22)
    for a, c in gates:
        add(a, c, 2.8, 4.22)
    for y0, y1 in ((4.32, 8.45), (8.55, 11.15)):
        for k in range(16):
            add(lo + (hi - lo) * k / 16, lo + (hi - lo) * (k + 1) / 16, y0, y1)


def workshop(D, kind):
    """Worktables in the middle, what belongs to the trade along the walls."""
    r, I = D.r, D.I
    u0, v0, u1, v1 = r.rect
    if kind == "costume":
        for p in ("mirror_full", "ironing_board", "shelf_stock", "rack_clothes", "washer", "rack_clothes", "shelf_stock", "mirror_full", "rack_clothes"):
            D.wall(p, "any", front=0.7, tint="cloth" if p == "rack_clothes" else "wood")
        for k in range(3):
            D.spot("mannequin", u0 + 2.2 + 1.3 * k, v1 - 2.6, 200 - 15 * k, tint=("#DCD2BC", "#B0472B", "#2F7F86")[k])
    elif kind == "paint":
        for p in ("unit_sink", "shelf_stock", "shelf_stock", "stepladder", "broom_set", "mop_bucket", "shelf_stock"):
            D.wall(p, "any", front=0.7)
    else:
        for p in ("cubbies", "bookcase_low", "noticeboard_large", "whiteboard_large", "computer_set", "noticeboard_large", "shelf_stock", "printer_3d"):
            D.wall(p, "any", front=0.6 if p not in ("noticeboard_large", "whiteboard_large") else 0, tint="wood") if p not in ("computer_set", "printer_3d") else None
    nu, nv = max(1, int((u1 - u0 - 3.0) / 3.6)), 2 if v1 - v0 > 9 else 1
    for i in range(nu):
        for j in range(nv):
            u, v = u0 + (u1 - u0) * (i + 0.5) / nu, v0 + 4.0 + 3.9 * j
            if kind == "paint":
                continue
            t = D.spot("table_class", u, v, 0, tint="#C79E6B")
            if not t:
                continue
            for s in (-1, 1):
                for x in (-0.45, 0.45):
                    D.at(t, "stool_lab", x, s * 0.62, 0, tint=CAYENNE)
            D.on(t, ("papers", "books_open", "box_carton_small", "laptop")[(i + 2 * j) % 4], 0.25, 0.05, 12)
    if kind == "paint":                                     # canvases on the floor and on the wall, pots of colour beside them
        m = I.mesh(r)
        for k, (c, x) in enumerate((("bth_teal", 0.16), ("bth_sun", 0.42), ("bth_plum", 0.68))):
            a, w = u0 + (u1 - u0) * x, 4.2
            m.box("bth_canvas", a, r.y + 0.005, v0 + 4.0, a + w, r.y + 0.02, v0 + 9.0, "-y")
            for i in range(4):
                m.box(c if i % 2 == k % 2 else "bth_rust", a + 0.25 + i * 0.95, r.y + 0.02, v0 + 4.3 + 0.35 * i, a + 1.05 + i * 0.95, r.y + 0.024, v0 + 8.6 - 0.4 * ((i + k) % 3), "-y")
            for i in range(3):
                m.cyl(("bth_rust", "bth_teal", "bth_sun")[i], a + w + 0.35, v0 + 4.6 + 0.45 * i, r.y, r.y + 0.26, 0.13, n=8)
    D.lamp("strip_light_long", spacing=3.6)
    _sets.fittings(D, curtains="roller", pictures=0)
    D.finish()


def build(I, b):
    glass(b)
    P = Plan(I, b, "T4", "U1", "O", ceiling="strip_light_long", curtains="roller", cloth=CAYENNE, wood="#A9774A")
    P.fin.accent = "#3F7F86"
    P.floors((0.0, 4.4), (MEZZ, 3.3))
    doors_first(I, b)
    look = dict(wall_mat="bth_wall", floor_mat="bth_floor", ceil_mat="bth_dark", skirting="bth_black", lamps="always")
    R = lambda name, rect, k=0, **o: I.room(name, k, rect=rect, **{**look, **o})
    u0, u1, top = 63.2, 99.0, 66.8

    # ---- rooms
    lobby = R("lobby", (u0, 0.85, u1, 9.2), h=LOBBY_H, floor_mat="bth_stone", wall_mat="bth_veneer", ceil_mat="bth_mirror", skirting="bth_steel", window_trim="bth_black", walls={"front": "bth_black"}, use="lobby")
    under = R("box office", (u0, 9.35, 88.3, 12.9), h=4.4, floor_mat="bth_stone", wall_mat="bth_veneer", ceil_mat="bth_wall", skirting="bth_steel", use="lobby")
    wash = [P.room(0, "washroom", "bath", (a, 9.35, c, 12.9), _sets.toilets, 4, always=True) for a, c in ((88.45, 93.6), (93.75, u1))]
    mezz = R("mezzanine", (u0, 9.35, u1, 12.9), 1, h=LOBBY_H - MEZZ, ceil_mat="bth_wall", use="lobby")
    house = R("theatre", (66.5, 13.05, 95.7, 39.05), h=11.7, floor_mat="bth_board", wall_mat="bth_dark", skirting=None, use="theatre")
    west, east = R("passage", (u0, 13.05, 66.35, 39.05), h=3.4), R("east passage", (95.85, 13.05, u1, 49.85), h=3.4)
    scene = R("scene shop", (u0, 39.2, 95.7, 49.85), h=7.4, floor_mat="bth_shop", use="workshop")
    spine = R("corridor", (0.36, 50.0, u1, 52.4), h=3.6, use="corridor")
    soft = dict(floor_mat="bth_floor", skirting="bth_black")
    rooms = []
    for a, c, name, job, args in ((80.15, u1, "paint shop", workshop, ("paint",)), (64.15, 80.0, "costume shop", workshop, ("costume",)), (52.15, 64.0, "design studio", workshop, ("design",)),
                                  (40.15, 52.0, "class room", class_room, ("left", 36)), (25.15, 40.0, "design laboratory", workshop, ("design",)), (13.15, 25.0, "class room", class_room, ("left", 30))):
        rooms.append(P.room(0, name, "best", (a, 52.55, c, top), job, *args, always=True, opts=dict(use={"paint shop": "paint", "costume shop": "sew", "design studio": "design", "design laboratory": "design"}.get(name, name), **soft)))

    # ---- ways
    for d in b.doors:
        if d.facing == 0:
            I.entry(lobby, d)
    plain = dict(leaf="door_dark", frame="bth_black", style="flush", w=0.9, h=2.05)      # (sizes of leaves that other houses have too: kit.bin is full)
    pair = dict(leaf="door_dark", frame="bth_black", style="vision", w=1.7, h=2.2, leaves=2)
    for at, w in ((69.5, 5.0), (76.6, 6.4), (84.6, 6.4)):
        I.opening(lobby, under, at=at, w=w, h=3.6, frame="bth_black")
    for k, r in enumerate(wash):
        I.door(lobby, r, at=(r.rect[0] + r.rect[2]) / 2, **plain)
    view = (64.4, 97.8)
    I.opening(mezz, lobby, at=sum(view) / 2, w=view[1] - view[0], h=LOBBY_H - MEZZ - 0.5, frame="bth_black", y=MEZZ)
    I.solid(mezz, (view[0], 9.15, view[1], 9.38), -0.2, 1.1)
    I.stair(under, mezz, (64.9, 11.45, 73.7, 12.85), up="right", kind="straight", mat="bth_floor", rail=("bth_black", "bth_steel", "bth_veneer"), side="bth_black")
    for u in (75.6, 86.9):
        I.door(under, house, at=u, into=house, **pair)
    I.door(west, house, at=33.0, into=west, **pair), I.door(east, house, at=33.0, into=east, **pair)
    I.door(west, scene, at=64.8, **plain)
    I.opening(house, scene, at=81.1, w=5.2, h=5.5, frame="bth_steel")
    I.door(scene, spine, at=78.0, **pair)
    I.opening(east, spine, at=97.4, w=2.2, h=2.7, frame=None)
    for r, at in zip(rooms, (84.0, 72.0, 58.0, 50.9, 32.5, 23.9)):
        I.door(spine, r, at=at, w=1.0, h=2.2, style="glass", glazed=0.9, leaf="door_dark", frame="bth_black")
    for u in (20.0, 28.0, 36.0, 44.0, 52.0, 59.5):
        I.shut_door(spine, "front", u, **plain)
    for u in (3.0, 9.0):
        I.shut_door(spine, "back", u, **plain)
    ways_in(I, b)

    _lobby(I, lobby, under, mezz, view)
    _house(I, house)
    _scene(I, scene)
    _ways(I, west, east, spine, mezz)
    P.dress()


def _lobby(I, r, under, mezz, view):
    u0, v0, u1, v1 = r.rect
    m = I.mesh(r)
    for k in range(6):                                      # strips of steel and light let into the stone
        u = u0 + 3.0 + 5.95 * k
        m.box("bth_steel", u - 0.05, r.y, v0 + 0.5, u + 0.05, r.y + 0.004, v1 - 0.1, "-y")
        m.box("bth_strip", u - 0.02, r.y + 0.004, v0 + 0.5, u + 0.02, r.y + 0.006, v1 - 0.1, "-y")
    for u, s in ((u0, 1), (u1, -1)):                        # the veneer in panels: fine dark joints
        for k in range(1, 7):
            v = v0 + 1.2 * k
            m.box("bth_joint", *sorted((u, u + s * 0.006))[:1], 0.1, v - 0.008, max(u, u + s * 0.006), LOBBY_H, v + 0.008, "-y+y")
        for y in (2.4, 4.8, 7.2, 9.6):
            m.box("bth_joint", min(u, u + s * 0.006), y - 0.008, v0, max(u, u + s * 0.006), y + 0.008, v1, "-z+z")
    # the mezzanine's edge: black metal with the words cut into it, a glass guard over it
    a, c = view
    m.box("bth_black", a - 0.3, MEZZ - 0.95, v1 - 0.07, c + 0.3, MEZZ + 0.12, v1 - 0.005, "+z")
    with I.on_wall(r, "back", (a + c) / 2) as w:
        I._letters(w, LINE, 0, MEZZ - 0.42, 0.07, 19.0, 0.42, 0.004, mat="bth_strip")
        x = (6 * LINE.index(" S THE") + 2.5 - (6 * len(LINE) - 1) / 2) * 0.06      # the apostrophe, which the letters do not have
        w.box("bth_strip", x - 0.03, MEZZ - 0.33, 0.07, x + 0.03, MEZZ - 0.21, 0.075, "-z")
    n = 16
    for k in range(n):
        x0, x1 = a + (c - a) * k / n + 0.01, a + (c - a) * (k + 1) / n - 0.01
        m.box("glass", x0, MEZZ + 0.12, v1 - 0.045, x1, MEZZ + 1.05, v1 - 0.03)
    m.box("bth_steel", a, MEZZ + 1.05, v1 - 0.06, c, MEZZ + 1.09, v1 - 0.015)
    for k, u in enumerate((66.2, 71.0, 79.6, 82.8, 92.0, 96.2)):
        I.put(r, "bench_pad", u, 6.9 if k % 2 else 5.9, 90 if k % 2 else 0, tint=("#7E8B8F", CAYENNE)[k % 2])
    for u, v in ((66.2, 7.6), (95.0, 4.0)):
        I.put(r, "table_side", u, v, 0, tint=ASH)
    for u in (64.0, 98.2):
        I.put(r, "plant_palm", u, 2.0, tint="#3A3A3A")
    for d in (74.6, 87.6):
        I.put(r, "doormat", d, 1.75, 0)
    for k in range(5):
        u = 66.8 + 7.15 * k
        for v in (3.4, 6.8):
            I.ceil_put(r, "downlight", u, v, loose=True), I.light(r, u, v, 7.5, 3.2)
    I.wall_put(r, "exit_wall", "front", 74.6, y=0.6), I.wall_put(r, "exit_wall", "front", 87.6, y=0.6)
    # the box office under the mezzanine: a counter before a panelled wall
    for k in range(4):
        I.put(under, "counter_plain", 78.7 + 1.2 * k, 11.55, 0, tint="#8E6448", tint2="#1F1E1E", loose=True)
    for u in (79.9, 81.1):
        I.put(under, "till", u, 11.6, 0, y=1.0, loose=True)
    I.sign(under, "back", 80.5, 2.35, 2.2, 0.36, "TICKETS", mat="bth_strip", board="bth_black")
    I.wall_put(under, "stand_brochures", "back", 77.4, tint=ASH)
    for u in (84.2, 85.1):
        I.wall_put(under, "poster", "back", u, y=0.2)
    I.wall_put(under, "extinguisher", "back", 83.3), I.wall_put(under, "switch_double", "right", 11.0)
    for u in (66.5, 70.5, 74.5, 78.5, 82.5, 86.5):
        I.ceil_put(under, "downlight", u, 10.6), I.light(under, u, 10.8, 3.9, 1.3)
    m = I.mesh(mezz)
    for u in (66.0, 76.0, 84.0, 92.0):
        I.put(mezz, "bench_pad", u + 1.5, 12.2 if u > 70 else 10.0, 0, tint="#7E8B8F")
        I.ceil_put(mezz, "track_spots", u + 1.5, 11.2), I.light(mezz, u + 1.5, 11.0, 4.0, 2.0)
    for k, u in enumerate((74.6, 78.0, 81.0, 88.0, 91.0, 96.0)):
        I.wall_put(mezz, "poster" if k % 2 else "picture_abstract", "back", u, y=0.1, tint="#2A2A2A")


def _house(I, r):
    """The studio theatre: a bank of eleven rows at the plaza's end, the black floor before it, trusses and a catwalk over all."""
    u0, v0, u1, v1 = r.rect
    m = I.mesh(r)
    mid, back = 81.1, 16.1                                  # the bank's middle and its rear edge (one walks in behind it)
    half, aisle = 7 * SEAT / 2, 1.1
    wide = half + aisle + 8 * SEAT
    front = back + ROWS * PITCH
    for k in range(ROWS - 1, 0, -1):                        # row k stands k rises up; the last one is the highest
        v = front - PITCH * (k + 1)
        I.platform(r, (mid - wide, v, mid + wide, v + PITCH), RISE * k, "bth_board", edge="bth_black")
        for s in (-1, 1):                                   # half a step in both aisles
            a = mid + s * (half + aisle / 2)
            I.platform(r, (a - aisle / 2 + 0.05, v + PITCH, a + aisle / 2 - 0.05, v + PITCH + 0.34), RISE * (k - 0.5), "bth_board", edge="bth_strip" if k % 3 == 0 else "bth_steel", base=RISE * (k - 1))
    high = RISE * (ROWS - 1)
    for k in range(ROWS):
        v, y = front - PITCH * (k + 1) + 0.33, RISE * k
        for c, n in ((mid - half - aisle - 4 * SEAT, 8), (mid, 7), (mid + half + aisle + 4 * SEAT, 8)):
            if k == 0 and n == 7:                           # three places for wheelchairs in the first row: 250 seats in all
                I.row(r, "seat_theatre", (c - 0.1, v), (c + 1.64, v), 4, 180, y=y, tint="#6E2430", tint2="#8A5A34")
            else:
                I.put(r, f"aud_seat_theatre_{n}", c, v, 180, y=y)
    for s in (-1, 1):                                       # rails at both sides and behind the last row
        x = mid + s * (wide + 0.03)
        for k in range(ROWS):
            v, y = front - PITCH * (k + 1), RISE * k
            m.box("bth_steel", x - 0.02, y, v - 0.02, x + 0.02, y + 1.05, v + 0.02, "-y")
            m.rod("bth_steel", (x, y + 1.05, v), (x, max(0, y - RISE) + 1.05, v + PITCH), 0.02, 5)
            I.solid(r, (x - 0.04, v, x + 0.04, v + PITCH), y, y + 1.05) if k else None
    m.box("bth_black", mid - wide, 0, back - 0.04, mid + wide, high + 1.0, back, "-y+z")
    m.box("bth_steel", mid - wide, high + 1.0, back - 0.06, mid + wide, high + 1.05, back + 0.02)
    I.solid(r, (mid - wide, back - 0.05, mid + wide, back + 0.02), 0, high + 1.1)
    # ---- walls: slats of ash up to eight metres, black above
    def slats(wall, lo, hi, holes):
        with I.on_wall(r, wall, (lo + hi) / 2) as w:
            n = int((hi - lo) / 0.42)
            for i in range(n):
                x = (i + 0.5) * (hi - lo) / n - (hi - lo) / 2
                at = (lo + hi) / 2 + x * (1 if wall in ("back", "left") else -1)
                foot = next((h for a, c, h in holes if a - 0.15 < at < c + 0.15), 0.0)
                w.box("bth_ash", x - 0.11, foot, 0.02, x + 0.11, 8.0, 0.075, "-z-y" if not foot else "-z")
            w.box("bth_black", -(hi - lo) / 2, 8.0, 0.0, (hi - lo) / 2, 8.1, 0.12, "-z")
    slats("left", v0, v1, [(32.1, 33.9, 2.5)]), slats("right", v0, v1, [(32.1, 33.9, 2.5)])
    slats("back", u0, u1, [(78.3, 83.9, 5.7)]), slats("front", u0, u1, [(74.6, 76.6, 2.6), (85.9, 87.9, 2.6)])
    # ---- the floor: the lids of the traps, 12.8 x 10.9 m of them
    a, c, p, q = mid - 6.4, mid + 6.4, 27.4, 38.3
    for k in range(6):
        u, v = a + (c - a) * k / 5, p + (q - p) * k / 5
        m.box("bth_steel", u - 0.006, 0.0, p, u + 0.006, 0.002, q, "-y"), m.box("bth_steel", a, 0.0, v - 0.006, c, 0.002, v + 0.006, "-y")
    # ---- a play under way: three painted walls, a table for four, the lamp that stays on
    for k, (u, t, c) in enumerate(((75.6, -25, "bth_teal"), (77.5, 0, "bth_canvas"), (84.7, 0, "bth_canvas"), (86.6, 25, "bth_teal"))):
        flat(I, r, u, 36.3 - 0.4 * (k in (0, 3)), t, c)
    t = I.put(r, "table_dining", mid - 2.0, 33.2, 0, tint=ASH)
    for d, s in ((-0.45, 1), (0.45, 1), (-0.45, -1), (0.45, -1)):
        I.put(r, "chair_bentwood", t["u"] + d, t["v"] + s * 0.72, 0 if s > 0 else 180, tint=ASH)
    I.put(r, "flowers", t["u"], t["v"], y=0.75, loose=True)
    I.put(r, "armchair_wing", mid + 2.6, 33.4, 20, tint="#6B3F63"), I.put(r, "lamp_floor", mid + 3.7, 34.0)
    I.put(r, "trunk", mid + 4.9, 32.0, 60, tint=ASH)
    for u, v, t in ((68.3, 28.2, 60), (93.9, 28.2, 300)):
        I.put(r, "spot_floor", u, v, t), I.put(r, "speaker_floor", u, v + 2.0, t)
    t = I.put(r, "table_class", mid + wide + 2.2, 17.6, 180, tint="#3A3A3A")
    I.put(r, "laptop", t["u"] + 0.3, t["v"], 180, y=0.75, loose=True), I.put(r, "monitor", t["u"] - 0.35, t["v"], 180, y=0.75, loose=True)
    I.put(r, "stool_counter", t["u"], t["v"] - 0.85, 180, tint="#3A3A3A")
    # ---- nine trusses, three by three, and a catwalk across
    for v in (20.5, 27.3, 34.1):
        for u in (72.0, mid, 90.2):
            truss(m, u - 3.0, u + 3.0, v, 9.1)
            for s in (-2.6, 2.6):
                m.rod("bth_black", (u + s, 9.4, v), (u + s, 11.7, v), 0.01, 3)
            I.light(r, u, v, 8.4, 18.0)
    y = 8.7
    m.box("bth_black", u0, y - 0.1, 24.0, u1, y, 24.9)
    for v in (24.0, 24.9):
        m.box("bth_steel", u0, y + 0.98, v - 0.02, u1, y + 1.02, v + 0.02), m.box("bth_steel", u0, y + 0.5, v - 0.012, u1, y + 0.53, v + 0.012)
        for k in range(13):
            u = u0 + (u1 - u0) * k / 12
            m.box("bth_steel", u - 0.015, y, v - 0.015, u + 0.015, y + 1.0, v + 0.015, "-y")
    for wall, at in (("front", 75.6), ("front", 86.9), ("left", 33.0), ("right", 33.0)):
        I.wall_put(r, "exit_wall", wall, at, y=0.55)
    I.wall_put(r, "extinguisher", "front", 71.2, off=0.08, loose=True), I.wall_put(r, "extinguisher", "front", 90.4, off=0.08, loose=True)


def _scene(I, r):
    """The scene shop: benches and tools at one end, timber and finished walls by the tall door."""
    u0, v0, u1, v1 = r.rect
    m = I.mesh(r)
    for u, v in ((67.5, 42.0), (71.5, 42.0), (67.5, 45.6), (71.5, 45.6)):
        I.put(r, "bench_joiner", u, v, 0, tint=ASH)
    I.put(r, "auto_bandsaw", 75.3, 41.4, 0), I.put(r, "drill_press", 75.4, 47.9, 180)
    for v in (41.8, 44.4):
        I.wall_put(r, "tool_board", "left", v, y=1.0)
    for u in (66.0, 68.1, 70.2):
        I.put(r, "shelf_stock", u, v1 - 0.33, 0)
    for k in range(5):                                      # timber on brackets
        y = 0.35 + 0.42 * k
        m.box("steel_dark", 88.0, y - 0.05, v1 - 0.55, 94.4, y, v1 - 0.02)
        for i in range(4):
            m.box("pine", 88.1 + 0.15 * ((i + k) % 3), y, v1 - 0.52 + 0.12 * i, 93.6 + 0.2 * ((i * k) % 4), y + 0.09, v1 - 0.43 + 0.12 * i, "-y")
    I.solid(r, (88.0, v1 - 0.55, 94.4, v1), 0, 2.2)
    for u, t, c, h in ((87.5, 20, "bth_rust", True), (90.2, 0, "bth_wall", False), (92.9, -15, "bth_sun", True)):
        flat(I, r, u, 41.9, t, c, hole=h)
    I.put(r, "stepladder", 86.0, 45.5, 30), I.put(r, "box_carton", 94.9, 44.6), I.put(r, "auto_trolley", 76.9, 44.6, 90)
    I.put(r, "table_folding", 90.2, 46.0, 0, tint="#C79E6B")
    for u in (66.5, 72.5, 78.5, 84.5, 90.5):
        for v in (42.2, 46.9):
            I.ceil_put(r, "highbay", u, v), I.light(r, u, v, 6.4, 2.6)
    I.wall_put(r, "extinguisher", "back", 75.0), I.wall_put(r, "exit_wall", "back", 78.0, y=0.3), I.wall_put(r, "clock_wall", "right", 44.5, y=0.6)


def _ways(I, west, east, spine, mezz):
    """The passages beside the theatre and the long corridor: its mural on the wall without windows, lamps in four colours."""
    for r, at in ((west, (15.0, 19.0, 23.0, 27.0, 31.0, 35.0)), (east, (16.0, 20.5, 25.0, 29.5, 34.0, 38.5, 43.0, 47.5))):
        u = (r.rect[0] + r.rect[2]) / 2
        for v in at:
            I.ceil_put(r, "strip_light", u, v, 90), I.light(r, u, v, 3.1, 1.2)
    for v in (17.0, 20.0, 26.0, 29.0):
        I.wall_put(west, "poster", "right", v, y=0.1), I.wall_put(east, "poster", "left", v, y=0.1)
    I.wall_put(west, "lockers", "left", 28.0, tint=STEEL), I.wall_put(west, "extinguisher", "right", 15.0), I.wall_put(east, "extinguisher", "left", 15.0)
    for v in (37.0, 39.0, 41.0):
        I.wall_put(east, "lockers", "left", v, tint=STEEL)
    u0, v0, u1, v1 = spine.rect
    colours = ("bth_rust", "bth_teal", "bth_sun", "bth_plum")
    m = I.mesh(spine)
    for a, c in ((62.9, 76.5), (79.5, 95.4)):               # the mural: wide slanting bands
        n = int((c - a) / 1.7)
        s = (c - a) / n
        for k in range(n):
            x, z = a + s * k, v0 + 0.006
            m.quad(colours[k % 4], (x + s, 0.25, z), (x, 0.25, z), (x + s * 0.45 * (k < n - 1), 2.9, z), (x + s + s * 0.45 * (k < n - 1), 2.9, z)) if k < n - 1 else m.quad(colours[k % 4], (x + s, 0.25, z), (x, 0.25, z), (x + s * 0.45, 2.9, z), (x + s, 2.9, z))
    for k in range(24):
        u = u0 + 2.0 + (u1 - u0 - 4.0) * k / 23
        if k % 2:
            m.box(colours[(k // 2) % 4], u - 0.6, 3.3, 51.05, u + 0.6, 3.42, 51.35), m.box("bth_strip", u - 0.56, 3.292, 51.08, u + 0.56, 3.3, 51.32, "+y")
        else:
            I.ceil_put(spine, "strip_light", u, 51.2, loose=True)
        I.light(spine, u, 51.2, 3.1, 1.1)
    for k, u in enumerate((16.0, 24.0, 32.0, 40.0, 48.0, 56.0)):
        I.wall_put(spine, "noticeboard_large", "front", u, tint=ASH) if k % 2 else I.put(spine, "bench_wood", u, v0 + 0.3, 180, tint=ASH)
    for u in (12.0, 46.0, 75.8):
        I.wall_put(spine, "extinguisher", "back", u)
    I.wall_put(spine, "fountain", "back", 65.5), I.wall_put(spine, "exit_wall", "right", 50.7, y=0.35)
    I.wall_put(spine, "map_wall", "left", 51.2), I.wall_put(spine, "clock_wall", "front", 61.2)
