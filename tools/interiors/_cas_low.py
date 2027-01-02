"""What stands in the basement and on the first floor of cas.py: lobbies and vestibules, study lounge 105, offices, seminar rooms, classrooms,
laboratories, washrooms and the corridors there; not the lecture halls (_cas_halls.py). Rooms, seats, teaching walls: _cas_plan.py;
what is READ about them: refs/survey/cas-inside.md. Furniture of its own: _cas_low_kit.py.

READ: lounge 105 (glass wall with single words, raised strip along the windows with a glass guard and a round rail, speckled counters with punched
fronts and white stools, red and orange armchairs, flowered tub chairs, drum tables, three huddle places, two meeting rooms with a screen,
single cubbies, long tables, boards on wheels, a tower for telephones, ring lamps); seats and boards of B06, B08, 114 and 116; the
lockers, the base, the notice boards and the inlaid floor of the corridors; the oak front with three screens (seen, its place not known: here in
lobby 705). That B08 is for archaeology is an ESTIMATE of the survey. ESTIMATE: every place inside a room, all offices (102 to 112, B02, B04,
B05), the washrooms, both lobbies, and the pipes under the basement's ceiling. Every word on a wall is ours.
"""
import math

from ._cas_low_kit import MATERIALS, parts                  # noqa: F401  (cas.py reads both here)
from ._cas_plan import C0, C1, F1, FB, G
from ._cds_kit import face

OAK, TEAL, MAROON, BASE, LINE = "arts_oak", "cas_teal", "cas_maroon", "cas_base", "cas_low_line"
GREEN, BLACK = "#3f6a54", "#2b3034"                         # the boards
NAVY, TABLET = "#2c3a5e", "#cdb282"                         # the old classrooms' chairs
RED, ORANGE, RUST = "#9c4636", "#b9693a", "#7c483c"
GREY, DARK, BLUE, SAND, WHITE = "#8d9196", "#34373d", "#48617e", "#b9a687", "#dcdcd6"
WASH = dict(dado=("cas_low_green_tile", 1.45))
STRIPES = dict(floor="cas_low_stripes")
LOOK = {
    "study lounge 105": dict(floor="cas_low_plank"), "meeting room 105 west": dict(floor="cas_low_dark", walls={"left": "cas_low_ochre"}),
    "meeting room 105 east": dict(floor="cas_low_dark", walls={"left": "cas_low_blue"}),
    "dean's office 106": dict(floor="cas_low_warm"), "dean's room 1": dict(floor="cas_low_warm", wall="cas_cream"), "dean's room 2": dict(floor="cas_low_warm", walls={"right": "cas_low_grey"}),
    "office 109": dict(walls={"left": "cas_low_ochre"}), "graduate office 112": dict(walls={"right": "cas_low_blue"}),
    "seminar room 114A": STRIPES, "seminar room 114B": STRIPES, "classroom 116": dict(wall="cas_cream", **STRIPES),
    "office B02": dict(floor="cas_low_warm", wall="cas_low_buff"), "office B04": dict(floor="cas_vinyl"), "office B05": dict(floor="cas_low_dark", walls={"left": "cas_low_grey"}),
    "classroom B06A": dict(wall="cas_cream"), "classroom B06B": dict(walls={"back": "cas_low_blue"}),
    "lab B08A": dict(floor="cas_vinyl"), "lab B08B": dict(floor="concrete_polished", walls={"left": "cas_low_buff"}),
    "washroom men B": WASH, "washroom women B": WASH, "washroom all 1": WASH,
}
OWN_LIGHT = {"study lounge 105"}

UP = 0.45                                                   # the raised strip of the lounge over its floor: an ESTIMATE
S1, NOTCH = 3.05, (23.6, 25.2)                              # its edge, and where the steps are cut into it, before the door
Z = lambda p, y: (p[0], y, -p[1])


def loc(u, v, rot, x, z):
    """A place given in the frame of a part that stands at (u, v) turned by rot: x to its right, z out of its front."""
    a = math.radians(rot)
    return u + x * math.cos(a) + z * math.sin(a), v + x * math.sin(a) - z * math.cos(a)


def along(I, r, part, u, v, rot, xs, z, tints=(GREY,), turn=180, rng=None, y=0.0, slack=7):
    """Seats along one side of a table that stands at (u, v) turned by rot, looking at it."""
    for i, x in enumerate(xs):
        q = loc(u, v, rot, x, z + (rng.uniform(0, 0.04) if rng else 0) * (1 if z > 0 else -1))
        I.put(r, part, *q, rot + (turn if z > 0 else turn + 180) + (rng.uniform(-slack, slack) if rng else 0), y=y, tint=tints[i % len(tints)])


def round_of(I, r, part, u, v, n, d, tints, start=0.0, **k):
    """n seats round a table, looking at it."""
    for i in range(n):
        a = start + 360 * i / n
        I.put(r, part, *loc(u, v, a, 0, d), a + 180, tint=tints[i % len(tints)], **k)


def work(I, r, u, v, rot, tint=DARK, chair=True, desk="cas_low_desk", h=0.735, more=()):
    """A desk somebody works at: he sits at its front."""
    I.put(r, desk, u, v, rot)
    I.put(r, "computer_set", *loc(u, v, rot, -0.15, 0.0), rot, y=h, loose=True)
    if chair:
        I.put(r, "cas_low_task_chair", *loc(u, v, rot, -0.12, 0.66), rot + 180, tint=tint)
    for part, x, z, t in more:
        I.put(r, part, *loc(u, v, rot, x, z), rot + t, y=h, loose=True)


TRAY, CALL, LAMP, MUG, BOOKS, LEAF = ("papers", 0.42, 0.05, 8), ("phone", 0.52, -0.12, 0), ("lamp_desk", 0.60, -0.16, 30), ("mug", 0.30, 0.16, 40), ("books_pile", 0.55, -0.1, 12), ("plant_table", 0.60, -0.2, 0)


def spans(H, r, wall, y0, y1, gap=0.09):
    return H.free(r, wall, y0, y1, gap, 0.08)


def rail(H, r, mat, y0=0.84, y1=0.95, walls=("front", "back", "left", "right"), d=0.018):
    """A band of wood at the height of the chairs' backs, wherever there is wall."""
    for w in walls:
        for a, b in spans(H, r, w, y0, y1):
            with H.I.on_wall(r, w, (a + b) / 2) as m:
                m.box(mat, -(b - a) / 2, y0, 0, (b - a) / 2, y1, d, "-z")


def edge_line(H, r, d=0.32, w=0.05, mat=LINE):
    """The dark line in the vinyl, a tile away from the walls."""
    u0, v0, u1, v1 = r.rect
    v1 = min(p[1] for p in r.ring if p[1] > (v0 + v1) / 2)
    a, b, c, e = u0 + d, v0 + d, u1 - d, v1 - d
    for q in ((a, b, c, b + w), (a, e - w, c, e), (a, b + w, a + w, e - w), (c - w, b + w, c, e - w)):
        flat(r, mat, q)


def flat(r, mat, rect, y=0.008, step=2.6):
    """A flat piece laid into the floor, cut up so that the light of the lamps runs along it."""
    a, b, c, d = rect
    n, k = max(1, round((c - a) / step)), max(1, round((d - b) / step))
    for i in range(n):
        for j in range(k):
            p = [(a + (c - a) * (i + x) / n, b + (d - b) * (j + z) / k) for x, z in ((0, 0), (1, 0), (1, 1), (0, 1))]
            face(r.trim, mat, [Z(q, r.y + y) for q in p], (0, 1, 0))


def ring(r, mat, u, v, r0, r1, n=28, y=0.011):
    A = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n + 1)]
    for a, b in zip(A, A[1:]):
        face(r.trim, mat, [Z((u + p[0] * s, v + p[1] * s), r.y + y) for p, s in ((a, r0), (a, r1), (b, r1), (b, r0))], (0, 1, 0))


def heat(H, r, walls=("front", "back"), part="radiator_column", tint="#cfc9ba", blind=True):
    """An old radiator under every window, a roller blind in it."""
    for w in walls:
        try:
            panes = H.panes(r, w)
        except Exception:                                  # a room without such a wall
            continue
        for at, wide, sill, head in panes:
            H.I.wall_put(r, part, w, at, tint=tint)
            if blind and wide > 1.5:
                H.I.wall_put(r, "cas_low_blind", w, at, y=head - 0.09, loose=True)


def small(H, r, *things):
    """(part, wall, at, height, tint): what hangs on the walls."""
    for part, wall, at, *o in things:
        H.I.wall_put(r, part, wall, at, y=o[0] if o else 0.0, tint=o[1] if len(o) > 1 else None)


# ---- study lounge 105 -----------------------------------------------------------------------------------

def guard(I, r, a, b, y):
    """The glass guard of the strip with its round steel rail."""
    m, L = r.trim, math.dist(a, b)
    Q = lambda t, h: (a[0] + (b[0] - a[0]) * t, y + h, -a[1] - (b[1] - a[1]) * t)
    n = max(1, round(L / 1.45))
    for i in range(n + 1):
        m.rod("steel", Q(i / n, 0), Q(i / n, 1.0), 0.02, 5)
    for i in range(n):
        e = 0.05 * n / L / n
        p, q = i / n + 0.04 / L, (i + 1) / n - 0.04 / L
        m.sheet("glass", Q(p, 0.08), Q(q, 0.08), Q(q, 0.90), Q(p, 0.90))
    m.rod("steel", Q(0, 1.0), Q(1, 1.0), 0.026, 7, True)
    I._fence(a, b, y - UP, y + 1.0)


def lounge(H):
    I, r, rng = H.I, H.r["study lounge 105"], H.b.rng("cas lounge")
    u0, v0, u1, v1 = r.rect
    top, (n0, n1) = r.y + UP, NOTCH
    # the strip along the windows
    for q in ((u0, v0, n0, S1), (n0, v0, n1, S1 - 0.9), (n1, v0, u1, S1)):
        I.platform(r, q, top, "cas_low_dark", "cas_low_grey")
    I.steps(r, (n0, S1 - 0.9, n1, S1), r.y, top, "front", mat="cas_low_speckle")
    for a, b in (((u0 + 0.06, S1 - 0.05), (n0 - 0.05, S1 - 0.05)), ((n1 + 0.05, S1 - 0.05), (u1 - 0.06, S1 - 0.05)), ((n0 - 0.05, S1 - 0.05), (n0 - 0.05, S1 - 0.9)), ((n1 + 0.05, S1 - 0.05), (n1 + 0.05, S1 - 0.9))):
        guard(I, r, a, b, top)
    flat(r, "cas_low_line", (n0, S1 + 0.02, n1, S1 + 0.1))
    at = [12.96 + 1.72 * i for i in range(6)] + [26.50 + 1.72 * i for i in range(3)]
    for i, u in enumerate(at):
        I.put(r, "cas_low_ledge", u, 1.33, 180, y=UP)
        for k in range(3):
            I.put(r, "cas_low_stool_strip", u + 0.573 * (k - 1), 1.80 + 0.03 * ((i + k) % 3), 0, y=UP)
        I.ceil_put(r, "pendant_cone", u, 1.45, tint=WHITE)
        for part, x, z, t, odd in (("laptop", -0.5, 0.02, 180, 3), ("cup_paper", 0.25, 0.1, 0, 2), ("books_open", 0.55, 0.0, 170, 4)):
            if i % odd == 1:
                I.put(r, part, u + x, 1.33 + z, t, y=UP + 0.94, loose=True)
    # under it: the single cubbies
    for i in range(5):
        u = 18.45 + 0.955 * i
        I.put(r, "carrel", u, S1 + 0.02, 180, tint="#b4b7ba"), I.put(r, "cas_low_chair", u, S1 + 1.02, 0 + 6 * (i % 2), tint=(WHITE, ORANGE)[i % 2])
    # two long tables
    for k, u in enumerate((14.62, 17.05)):
        I.put(r, "cas_low_long_table", u, 6.2, 90)
        for z in (-0.70, 0.70):
            along(I, r, "cas_low_chair", u, 6.2, 90, [-1.5 + 0.6 * i for i in range(6)], z, (WHITE, GREY, ORANGE, WHITE, GREY)[k:], rng=rng)
        for part, x, z, t in (("laptop", -0.9 + k, 0.24, 90), ("books_pile", 0.35, -0.25, 20), ("cup_paper", 1.1, 0.2, 0), ("papers", -0.3 * k - 0.2, -0.22, 270)):
            I.put(r, part, *loc(u, 6.2, 90, x, z), t, y=0.745, loose=True)
    for _ in range(26):                                    # a red plank here and there
        u, v = rng.uniform(12.3, 28.2), 0.18 * rng.randrange(18, 51)
        flat(r, "cas_low_streak", (u, v + 0.01, u + rng.uniform(0.8, 1.5), v + 0.17), 0.006, 9)
    # the soft corner: a red and orange weave, flowered tub chairs, drums
    I.put(r, "rug_round", 20.35, 6.12, tint="#5d6168", tint2="#c0694a", loose=True), I.put(r, "cas_low_table_drum", 20.35, 6.12)
    round_of(I, r, "cas_low_armchair", 20.35, 6.12, 4, 1.02, (RED, ORANGE), 45, tint2=RUST)
    I.put(r, "cas_low_table_drum", 22.35, 7.65), I.put(r, "cas_low_table_drum_small", 21.35, 7.95)
    for part, a, t in (("cas_low_tub_chair_flowers", 100, ORANGE), ("cas_low_tub_chair", 10, ORANGE), ("cas_low_tub_chair_flowers", 190, RED)):
        I.put(r, part, *loc(22.35, 7.65, a, 0, 0.88), a + 180, tint=t)
    I.put(r, "books_open", 20.4, 6.1, 30, y=0.40, loose=True), I.put(r, "cup_paper", 22.3, 7.7, y=0.40, loose=True)
    # small grey tables
    for u, v in ((26.15, 4.75), (27.75, 4.95), (26.15, 7.0), (27.75, 7.2)):
        I.put(r, "cas_low_table_small", u, v, 0)
        along(I, r, "cas_low_chair", u, v, 0, (0,), 0.58, (GREY,), rng=rng), along(I, r, "cas_low_chair", u, v, 0, (0,), -0.58, (ORANGE,), rng=rng)
    I.put(r, "laptop", 26.15, 4.65, 180, y=0.735, loose=True), I.put(r, "mug", 27.9, 7.1, y=0.735, loose=True)
    # three huddle places with their backs to the east wall
    for i, v in enumerate((4.13, 6.13, 8.13)):
        u = u1 - 1.05
        I.put(r, "cas_low_nook", u, v, 270)
        I.put(r, "cas_low_bench_nook", u - 0.03, v + 0.655, 0), I.put(r, "cas_low_bench_nook", u - 0.03, v - 0.655, 180)
        I.put(r, "cas_low_table_nook", u - 0.03, v, 0), I.ceil_put(r, "pendant_dome", u, v, drop=0.35, tint=("#c8642c", "#dcdcd6", "#5d7f78")[i])
        I.put(r, ("laptop", "papers", "cup_paper")[i], u + 0.1, v + 0.08, (0, 30, 0)[i], y=0.735, loose=True)
    # boards on wheels, the tower for the telephones, bins, plants
    I.put(r, "whiteboard_mobile", 27.6, 8.75, 0), I.put(r, "whiteboard_mobile", 19.3, 8.85, 4)
    I.put(r, "cas_low_charger", 25.85, 8.9, 0)
    I.wall_put(r, "bin_recycling", "left", 5.6, off=0.27), I.put(r, "plant_floor", 12.5, 8.85, 20, tint="#d8d8d2"), I.put(r, "plant_snake", 12.3, 3.3, tint="#c8642c")
    small(H, r, ("switch_double", "left", 4.62), ("switch", "left", 8.05), ("clock_wall", "left", 5.6, 0.18))
    # grey panels between the windows, colour over the huddle places, words
    for a, b in spans(H, r, "front", UP + 0.1, 3.25, 0.2):
        with I.on_wall(r, "front", (a + b) / 2) as m:
            m.box("cas_low_grey", -(b - a) / 2, UP + 0.02, 0, (b - a) / 2, 3.32, 0.03, "-z-y")
    with I.on_wall(r, "right", 6.13) as m:
        for k, mat in enumerate(("cas_low_ochre", "cas_low_grey", "cas_low_ochre")):
            m.box(mat, -2.97 + 2.0 * k, 1.9, 0, -1.03 + 2.0 * k, 3.1, 0.025, "-z")
        for k, word in enumerate(("ROOM", "TO", "THINK")):     # a word to a panel: none runs over the gap between two
            I._letters(m, word, -2.0 + 2.0 * k, 2.5, 0.0, 1.7, 0.4, 0.045, mat="paint_white")
    H.text(r, "left", 5.6, 2.82, "LOUNGE 105", 0.15, 1.6)
    cell, here = H.corridor(0, 20), []
    here += [(12.1 + 11.35 * (i + 0.5) / 9, w) for i, w in ((0, "READ"), (1, "ASK"), (3, "ARGUE"), (4, "MEET"), (6, "DRAW"), (7, "LISTEN"))]
    here += [(25.35 + 6.04 * (i + 0.5) / 5, w) for i, w in ((0, "BEGIN"), (3, "PAUSE"))]
    for i, (u, w) in enumerate(here):
        for q, wall in ((cell, "front"), (r, "back")):
            with I.on_wall(q, wall, u) as m:
                I._letters(m, w, 0, 1.5 + 0.22 * (i % 3 - 1), 0, 0.98, 0.17, -0.066, mat="paint_white")
    # lamps
    for u in (14.2, 18.3, 22.4, 26.5):
        I.ceil_put(r, "cas_low_ring_lamp", u, 6.2)
    for u in (13.2, 16.6, 20.0, 23.4, 26.8):
        for v in (4.2, 8.6):
            I.ceil_put(r, "downlight", u, v), I.light(r, u, v, 3.2, 0.9)


def meeting(H):
    I, rng = H.I, H.b.rng("cas meeting")
    for name, v, tint, board in (("meeting room 105 west", 2.95, ORANGE, "back"), ("meeting room 105 east", 7.3, BLUE, "front")):
        r, west = H.r[name], name.endswith("west")
        I.put(r, "cas_low_table_meeting", 9.05, v, 0)
        for z in (-0.83, 0.83):
            along(I, r, "cas_low_task_chair", 9.05, v, 0, (-0.78, 0, 0.78), z, (tint,), rng=rng)
        if west:
            I.put(r, "cas_low_task_chair", 10.55, v, 270, tint=tint)
        else:
            I.put(r, "cas_low_chair", 7.5, 5.65, 180, tint=GREY), I.put(r, "plant_floor", 11.4, 5.7, 60, tint="#d8d8d2")
        I.wall_put(r, "tv_wall", "left", v, 0.0), I.wall_put(r, "whiteboard", board, 9.3)
        I.put(r, "papers", 8.6, v + 0.15, 200, y=0.74, loose=True), I.put(r, "laptop", 9.7, v - 0.2, 180, y=0.74, loose=True)
        small(H, r, ("switch", "right", v + (1.72 if west else 0.75)), ("thermostat", "right", v + (1.95 if west else 1.0)))
        heat(H, r, ("front",))


# ---- offices of the first floor -----------------------------------------------------------------------------

def dean(H):
    I, rng = H.I, H.b.rng("cas dean")
    r = H.r["dean's office 106"]
    I.put(r, "cas_low_front_counter", 21.85, 14.45, 90)
    I.put(r, "computer_set", *loc(21.85, 14.45, 90, 0.55, -0.12), 270, y=0.735, loose=True), I.put(r, "phone", *loc(21.85, 14.45, 90, -0.75, -0.1), 270, y=0.735, loose=True)
    I.put(r, "flowers", *loc(21.85, 14.45, 90, -0.9, 0.2), y=1.10, loose=True), I.put(r, "papers", *loc(21.85, 14.45, 90, 0.1, 0.2), 80, y=1.10, loose=True)
    work(I, r, 16.64, 14.2, 90, BLUE, more=(TRAY, CALL)), work(I, r, 16.64, 16.1, 90, BLUE, more=(BOOKS, MUG, LAMP)), work(I, r, 19.2, 13.47, 180, BLUE, more=(TRAY, LEAF))
    for u in (17.95, 18.9):
        I.wall_put(r, "cabinet_lateral", "back", u, tint="#b9bcbc")
    I.put(r, "printer", 18.0, 16.9, 0, y=1.0, loose=True), I.put(r, "copier", 20.15, 16.82, 0)
    # who waits
    I.put(r, "sofa_modern", 27.6, 13.56, 180, tint="#5a6a72", tint2="#c8743c"), I.put(r, "cas_low_table_drum", 27.6, 14.75), I.put(r, "cas_low_tub_chair", 29.3, 14.35, 250, tint="#a89a80")
    I.put(r, "rug_plain", 27.7, 14.6, 0, tint="#8a5a4a", tint2="#c9b08a", loose=True), I.put(r, "books_open", 27.55, 14.75, 20, y=0.40, loose=True)
    I.put(r, "plant_palm", 26.35, 16.35, 40, tint="#5b4a3c"), I.put(r, "plant_floor", 25.85, 13.5, tint="#5b4a3c")
    for u in (27.6, 28.9):
        I.wall_put(r, "bookcase_wide", "back", u, tint="#8a5c3a")
    work(I, r, 31.05, 14.75, 90, DARK, more=(CALL, TRAY, MUG)), I.wall_put(r, "cabinet_file", "right", 13.45, tint="#b9bcbc")
    small(H, r, ("picture_landscape", "front", 30.9, 0, "#a5803f"), ("picture_set", "front", 27.6, 0.25, "#3a3a3c"), ("switch_double", "front", 25.55), ("cas_low_board_notes", "left", 15.2), ("clock_wall", "right", 15.6),
          ("picture_abstract", "front", 22.75, 0, "#3a3a3c"))
    H.text(r, "back", 27.3, 2.72, "OFFICE OF THE DEAN", 0.16, 3.0, mat="cas_plate")
    rail(H, r, OAK, 0.90, 0.98, ("front", "back", "left", "right"))

    r = H.r["dean's room 1"]
    I.put(r, "rug_border", 18.75, 19.55, 0, tint="#7c3a34", tint2="#c9a878", loose=True)
    I.put(r, "desk_writing", 18.8, 20.05, 180, tint="#7a4a2e"), I.put(r, "chair_executive", 18.8, 20.85, 0, tint="#3a2c26")
    for part, x, z, t in (("lamp_banker", -0.5, -0.1, 180), ("papers", 0.05, 0.1, 185), ("phone", 0.5, -0.05, 180), ("laptop", -0.1, 0.12, 180)):
        I.put(r, part, *loc(18.8, 20.05, 180, x, z), t, y=0.76, loose=True)
    for u in (18.35, 19.25):
        I.put(r, "chair_dining", u, 19.2, 180 + (u - 18.8) * 20, tint="#6a7468", tint2="#7a4a2e")
    for v in (18.15, 19.12, 20.09):
        I.wall_put(r, "bookcase_tall", "left", v, tint="#7a4a2e")
    I.put(r, "table_round", 21.55, 20.25, 0, tint="#7a4a2e"), round_of(I, r, "chair_dining", 21.55, 20.25, 3, 0.90, ("#6a7468",), 30, tint2="#7a4a2e")
    small(H, r, ("picture_landscape", "front", 18.2, 0, "#a5803f"), ("switch", "front", 20.85), ("picture_portrait", "right", 20.25, 0, "#a5803f"), ("picture_set", "right", 18.9, 0.2, "#7a4a2e"))
    heat(H, r, ("back",)), rail(H, r, OAK, 0.90, 0.98, ("front", "right"))

    r = H.r["dean's room 2"]
    I.put(r, "table_conference", 26.1, 19.75, 0, tint="#8a5c3a")
    for z in (-0.92, 0.92):
        along(I, r, "cas_low_task_chair", 26.1, 19.75, 0, (-1.0, 0, 1.0), z, (DARK,), rng=rng)
    I.put(r, "cas_low_task_chair", 24.15, 19.75, 90, tint=DARK), I.put(r, "cas_low_task_chair", 28.05, 19.75, 270, tint=DARK)
    small(H, r, ("tv_wall", "right", 19.75), ("whiteboard", "left", 19.9), ("switch", "front", 24.85), ("picture_abstract", "front", 28.6, 0, "#3a3a3c"))
    for u in (26.0, 27.0):
        I.wall_put(r, "bookcase_low", "front", u, tint="#8a5c3a")
    I.put(r, "plant_snake", 27.9, 17.65, tint="#d8d8d2"), I.put(r, "papers", 25.4, 19.6, 10, y=0.75, loose=True), I.put(r, "papers", 26.6, 20.0, 190, y=0.75, loose=True), I.put(r, "bottle_water", 26.0, 19.75, y=0.75, loose=True)
    heat(H, r, ("back",))

    r = H.r["dean's room 3"]
    work(I, r, 32.16, 19.6, 270, RUST, more=(TRAY, CALL, LAMP)), I.put(r, "cas_low_chair", 30.35, 20.6, 60, tint=SAND)
    I.wall_put(r, "bookcase_tall", "left", 19.2, tint="#a8794c"), I.wall_put(r, "cabinet_file", "left", 20.0, tint="#b9bcbc")
    small(H, r, ("switch", "front", 31.35), ("cas_low_board_black", "right", 18.3), ("picture_landscape", "left", 21.05, 0, "#3a3a3c"))
    heat(H, r, ("back",))


def offices(H):
    I, rng = H.I, H.b.rng("cas offices")
    # 109: where students are helped to practical experience
    r = H.r["office 109"]
    I.put(r, "cas_low_front_counter", 44.3, 6.75, 180)
    I.put(r, "computer_set", 44.75, 6.63, 0, y=0.735, loose=True), I.put(r, "phone", 43.6, 6.65, 0, y=0.735, loose=True), I.put(r, "plant_table", 43.35, 6.95, y=1.10, loose=True), I.put(r, "papers", 44.5, 6.95, 170, y=1.10, loose=True)
    for u, v, seed in ((40.30, 3.0, 0), (40.30, 4.75, 1), (44.3, 3.0, 2)):
        work(I, r, u + 0.39, v, 90, BLUE, more=((TRAY, CALL), (BOOKS, MUG), (LEAF, TRAY))[seed]), work(I, r, u - 0.39, v, 270, ORANGE, more=((BOOKS, LAMP), (TRAY, CALL), (TRAY, MUG))[seed])
        I.put(r, "cas_low_divider", u, v, 90, loose=True)
    I.put(r, "table_round", 39.95, 7.95, 0, tint="#c8a06a"), round_of(I, r, "cas_low_chair", 39.95, 7.95, 4, 0.92, (ORANGE, GREY), 0)
    I.put(r, "laptop", 39.9, 7.85, 200, y=0.75, loose=True)
    for v in (4.3, 5.0, 5.7):
        I.put(r, "cas_low_chair", 47.7, v, 270, tint=BLUE)
    I.put(r, "cas_low_table_drum_small", 47.65, 6.35), I.put(r, "plant_floor", 47.6, 3.35, tint="#d8d8d2")
    I.wall_put(r, "magazine_rack", "back", 45.55, tint="#a8794c"), I.wall_put(r, "magazine_rack", "back", 44.55, tint="#a8794c")
    small(H, r, ("whiteboard", "back", 42.0), ("map_wall", "left", 7.9, 0, "#a8794c"), ("cas_low_board_notes_long", "right", 5.2), ("switch_double", "back", 47.75), ("poster", "left", 5.6, 0.1, "#3f6a84"), ("poster", "left", 6.4, 0.1, "#b2602e"),
          ("poster", "left", 4.8, 0.1, "#5a7a52"), ("clock_wall", "right", 7.8))
    for v in (1.55, 2.5):
        I.wall_put(r, "cabinet_lateral", "right", v, tint="#b9bcbc")
    heat(H, r, ("front",)), H.text(r, "back", 45.05, 2.7, "TRY IT OUT", 0.16, 2.2, mat="cas_plate")

    # 112: the office of the graduate school
    r = H.r["graduate office 112"]
    I.put(r, "cas_low_front_counter", 65.5, 16.05, 0)
    I.put(r, "computer_set", 65.0, 16.17, 180, y=0.735, loose=True), I.put(r, "phone", 66.2, 16.15, 180, y=0.735, loose=True), I.put(r, "papers", 65.9, 15.85, 10, y=1.10, loose=True), I.put(r, "flowers", 64.5, 15.85, y=1.10, loose=True)
    for v in (14.6, 15.25, 15.9):
        I.put(r, "chair_sled", 69.95, v, 270, tint="#7c3a34")
    I.put(r, "cas_low_table_drum_small", 69.95, 13.95), I.put(r, "plant_floor", 69.9, 13.4, 100, tint="#5b4a3c")
    I.wall_put(r, "magazine_rack", "front", 67.3, tint="#8a5c3a"), I.wall_put(r, "cubbies", "left", 14.9, tint="#8a5c3a")
    work(I, r, 63.63, 18.2, 90, DARK, more=(TRAY, CALL)), work(I, r, 63.63, 20.2, 90, DARK, more=(LEAF, MUG)), work(I, r, 69.86, 18.0, 270, DARK, more=(BOOKS, TRAY)), work(I, r, 69.86, 20.0, 270, DARK, more=(TRAY, LAMP))
    I.put(r, "table_library_plain", 66.75, 19.1, 90, tint="#a8794c"), I.put(r, "papers", 66.6, 18.5, 80, y=0.76, loose=True), I.put(r, "papers", 66.9, 19.6, 265, y=0.76, loose=True), I.put(r, "books_pile", 66.7, 20.0, y=0.76, loose=True)
    I.put(r, "copier", 67.1, 21.75, 0)
    for v in (16.4, 16.9):
        I.wall_put(r, "cabinet_file", "right", v, tint="#8f9699")
    small(H, r, ("switch_double", "front", 66.15), ("picture_landscape", "front", 68.7, 0, "#3a3a3c"), ("picture_set", "right", 15.2, 0.25, "#3a3a3c"), ("cas_low_board_notes", "left", 19.2), ("clock_wall", "left", 17.0), ("socket", "right", 21.2))
    heat(H, r, ("back",)), H.text(r, "right", 16.0, 2.7, "GRADUATE SCHOOL", 0.17, 2.9, mat="paint_white")


# ---- seminar rooms, 116, the basement's classrooms ----------------------------------------------------------------

def screen_over(I, r, wall, at, part="screen_projection"):
    """A screen let down before the boards."""
    I.wall_put(r, part, wall, at, y=0.55, off=0.13, loose=True)


def teaching(H):
    I, rng = H.I, H.b.rng("cas teaching")
    for name, u, tint, tv, (b0, b1) in (("seminar room 114A", 72.0, DARK, 71.24, (("blackboard", 15.9), ("blackboard", 19.75))), ("seminar room 114B", 75.53, BLUE, 76.4, (("blackboard", 16.0), ("blackboard_small", 19.35)))):
        r = H.r[name]
        I.put(r, "cas_low_table_seminar", u, 17.95, 90)
        for z in (-0.74, 0.74):
            along(I, r, "cas_low_task_chair", u, 17.95, 90, [-2.62 + 0.749 * i for i in range(8)], z, (tint,), rng=rng, slack=4)
        I.put(r, "cas_low_task_chair", u, 14.55, 180, tint=tint), I.put(r, "cas_low_task_chair", u, 21.33, 0, tint=tint)
        for w in ("left", "right"):
            for part, v in (b0, b1):
                I.wall_put(r, part, w, v, tint=GREEN)
        I.wall_put(r, "tv_wall", "front", tv), heat(H, r, ("back",))
        for part, x, z, t in (("papers", -2.2, 0.2, 90), ("laptop", -0.3, -0.26, 270), ("cup_paper", 1.3, 0.3, 0), ("books_open", 2.1, -0.2, 260), ("bottle_water", 0.6, 0.15, 0)):
            I.put(r, part, *loc(u, 17.95, 90, x * (1 if name.endswith("A") else -1), z), t, y=0.735, loose=True)
        small(H, r, ("switch", "right" if name.endswith("A") else "left", 13.35), ("clock_wall", "front", tv - 0.1, 0.5))

    r = H.r["classroom 116"]                               # 40 black chairs on wheels, boards on three walls
    for i in range(5):
        for j in range(8):
            I.put(r, "cas_low_wheel_chair_tablet", 82.35 + 0.94 * i + rng.uniform(-0.05, 0.05), 14.72 + 0.84 * j + rng.uniform(-0.05, 0.05), 270 + rng.uniform(-14, 14), tint=DARK)
    for w, v in (("left", 15.12), ("left", 18.98), ("right", 15.5), ("right", 19.3)):
        I.wall_put(r, "blackboard", w, v, tint=GREEN)
    I.wall_put(r, "blackboard", "front", 82.1, tint=GREEN), screen_over(I, r, "left", 15.12)
    I.put(r, "lectern_media", 80.75, 20.1, 90, tint="#a8794c"), I.put(r, "cas_low_table_flip", 80.55, 17.4, 270), I.put(r, "papers", 80.5, 17.2, 265, y=0.735, loose=True), I.put(r, "books_pile", 80.5, 17.9, y=0.735, loose=True)
    I.ceil_put(r, "projector", 82.9, 15.12, 90)
    small(H, r, ("switch_double", "front", 85.5), ("clock_wall", "right", 17.4, 0.35)), heat(H, r, ("back",)), rail(H, r, OAK, 0.72, 0.84, ("front", "left", "right"))
    I.put(r, "backpack", 84.75, 21.0, 30, tint="#3f5a78", loose=True)

    r = H.r["classroom B06A"]                              # 38 tablet chairs before 10 m of black board
    gaps = {(4, 0), (4, 7)}
    for i in range(5):
        for j in range(8):
            if (i, j) not in gaps:
                I.put(r, "chair_tablet", 21.75 + 0.88 * i, 14.55 + 0.72 * j + (0.72 if j > 3 else 0), 270 + rng.uniform(-3, 3), tint=NAVY, tint2=TABLET)
    for v in (15.3, 19.1):
        I.wall_put(r, "blackboard", "left", v, tint=BLACK)
    I.wall_put(r, "blackboard_small", "front", 21.1, tint=BLACK), screen_over(I, r, "left", 19.1)
    I.put(r, "lectern", 20.55, 17.15, 90, tint="#a8794c"), I.put(r, "cas_low_table_flip", 20.1, 20.9, 0, loose=True)
    small(H, r, ("switch_double", "front", 24.2), ("clock_wall", "right", 17.4), ("cas_low_board_notes", "right", 15.6), ("alarm_strobe", "front", 23.2)), heat(H, r, ("back",)), rail(H, r, OAK), edge_line(H, r)
    I.put(r, "bin_waste", 19.85, 13.5, tint="#3a3c40")

    r = H.r["classroom B06B"]                              # 39, the board opposite the windows, the window wall blue
    for i in range(6):
        for j in range(7):
            if (i, j) not in {(5, 0), (0, 6), (5, 6)}:
                I.put(r, "chair_tablet", 26.55 + 0.72 * j + (0.72 if j > 3 else 0), 16.1 + 0.88 * i, rng.uniform(-3, 3), tint=NAVY, tint2=TABLET)
    I.wall_put(r, "blackboard", "front", 28.6, tint=BLACK), screen_over(I, r, "front", 28.6)
    I.put(r, "lectern", 27.0, 14.55, 180, tint="#a8794c"), I.put(r, "cas_low_table_flip", 28.5, 14.35, 0), I.put(r, "papers", 28.3, 14.35, 185, y=0.735, loose=True), I.ceil_put(r, "projector", 28.6, 16.2, 180)
    small(H, r, ("switch_double", "front", 30.85), ("clock_wall", "back", 29.36, 0.1), ("map_wall", "right", 15.9, 0, "#a8794c"), ("cas_low_board_notes", "right", 18.4), ("poster", "left", 17.0, 0.1, "#46688a"), ("poster", "left", 18.0, 0.1, "#a8542e"))
    heat(H, r, ("back",)), rail(H, r, OAK), edge_line(H, r)


def laboratories(H):
    I, rng = H.I, H.b.rng("cas labs")
    r = H.r["lab B08A"]                                    # six tables of butcher's block, 24 steel stools on castors
    for i, u in enumerate((38.15, 40.55)):
        for j, v in enumerate((15.75, 17.95, 20.1)):
            I.put(r, "cas_low_table_block", u, v, 0)
            for z in (-0.60, 0.60):
                along(I, r, "cas_low_stool_wheels", u, v, 0, (-0.46, 0.46), z, (None,), rng=rng, slack=30)
            for part, x, z, t in ((("papers", -0.5, 0.15, 10), ("microscope", 0.35, -0.1, 180)), (("books_open", 0.4, 0.1, 0), ("box_carton_small", -0.3, 0.0, 15)), (("microscope", -0.4, 0.1, 0), ("papers", 0.3, -0.15, 170)))[(i + j) % 3]:
                I.put(r, part, u + x, v + z, t, y=0.90, loose=True)
    I.wall_put(r, "blackboard", "front", 38.3, tint=BLACK)
    for v in (14.9, 15.9, 16.9):
        I.wall_put(r, "cas_low_drawers", "left", v)
    for v in (19.3, 19.8, 20.3):
        I.wall_put(r, "cabinet_file", "left", v, tint="#7f8a86")
    for u in (37.61, 40.91):
        I.wall_put(r, "cas_low_finds", "back", u)
    I.put(r, "globe", 42.0, 21.3, tint="#8a5c3a"), I.put(r, "trolley_steel", 36.6, 21.2, 0)
    small(H, r, ("map_wall", "left", 18.15, 0, "#a8794c"), ("map_wall", "right", 16.3, 0, "#a8794c"), ("cas_low_board_notes", "right", 18.2), ("switch_double", "front", 40.75), ("clock_wall", "right", 19.6), ("extinguisher", "right", 14.6), ("radiator_column", "right", 19.6, 0, "#cfc9ba"))
    edge_line(H, r)
    r = H.r["lab B08B"]                                    # one large grey table, old cabinets of drawers, shelves of small finds
    I.put(r, "cas_low_table_sorting", 44.2, 18.75, 90)
    for z in (-0.71, 0.71):
        along(I, r, "cas_low_stool_wheels", 44.2, 18.75, 90, [-1.92 + 0.64 * i for i in range(7)], z, (None,), rng=rng, slack=30)
    I.put(r, "cas_low_stool_wheels", 44.2, 16.25, 0)
    for v in (13.75, 14.75, 15.75):
        I.wall_put(r, "cas_low_drawers", "left", v)
    for w, at in (("right", 14.7), ("right", 15.65), ("back", 44.2)):
        I.wall_put(r, "cas_low_finds", w, at)
    for part, x, z, t, y in (("microscope", -1.5, 0.2, 90, 0), ("box_carton_small", -0.9, -0.2, 10, 0), ("papers", -0.3, 0.25, 80, 0), ("box_carton_small", 0.5, 0.15, 70, 0), ("lamp_desk", 1.1, 0.0, 120, 0), ("papers", 1.6, -0.25, 270, 0), ("balance", 1.9, 0.15, 90, 0)):
        I.put(r, part, *loc(44.2, 18.75, 90, x, z), t, y=0.89, loose=True)
    small(H, r, ("switch", "front", 44.05), ("map_wall", "left", 17.6, 0, "#a8794c"), ("cas_low_board_notes", "left", 19.6), ("poster", "right", 18.6, 0.1, "#7a6a4a"), ("poster", "right", 19.5, 0.1, "#46688a"))


# ---- the basement's offices -----------------------------------------------------------------------------------

def below(H):
    I, rng = H.I, H.b.rng("cas below")
    r = H.r["office B02"]                                  # the center for the humanities: books, a table to read at, a corner to talk
    for v in (14.0, 15.3, 16.6, 17.9):
        I.wall_put(r, "bookcase_wide", "left", v, tint="#7a4a2e")
    for u in (1.9, 3.2):
        I.wall_put(r, "bookcase_low", "front", u, tint="#7a4a2e")
    I.put(r, "table_library_plain", 3.75, 15.9, 90, tint="#8a5c3a")
    for z in (-0.86, 0.86):
        along(I, r, "chair_library", 3.75, 15.9, 90, (-0.72, 0.15), z, ("#5a3c30",), rng=rng, slack=4)
    for part, x, z, t in (("lamp_banker", 0.0, 0, 90), ("books_open", -0.6, 0.3, 90), ("books_pile", 0.8, -0.2, 10), ("papers", 0.2, 0.35, 95)):
        I.put(r, part, *loc(3.75, 15.9, 90, x, z), t, y=0.76, loose=True)
    work(I, r, 7.93, 15.9, 270, RUST, more=(TRAY, CALL)), work(I, r, 7.93, 18.1, 270, RUST, more=(BOOKS, LAMP))
    I.put(r, "rug_border", 2.55, 20.1, 90, tint="#6a3a34", tint2="#c9a878", loose=True), I.put(r, "sofa_2", 1.24, 20.1, 90, tint="#54655c")
    I.put(r, "table_coffee", 2.4, 20.1, 90, tint="#7a4a2e"), I.put(r, "armchair_club", 3.55, 19.55, 290, tint="#8e5a3c"), I.put(r, "chair_lounge", 3.5, 20.75, 250, tint="#a89a80", tint2="#8a5c3a")
    I.put(r, "lamp_floor", 1.1, 21.25, tint="#e0d2b0", tint2="#4a4036"), I.put(r, "books_pile", 2.4, 20.3, y=0.42, loose=True), I.put(r, "mug", 2.45, 19.8, y=0.42, loose=True)
    I.wall_put(r, "bookcase_tall", "right", 20.1, tint="#7a4a2e"), I.wall_put(r, "bookcase_tall", "right", 21.1, tint="#7a4a2e"), I.put(r, "plant_floor", 4.9, 21.5, tint="#5b4a3c")
    small(H, r, ("picture_landscape", "front", 4.9, 0, "#7a4a2e"), ("picture_set", "right", 14.6, 0.2, "#7a4a2e"), ("switch_double", "front", 6.65), ("cas_low_board_notes", "right", 17.0), ("radiator_column", "back", 6.04, 0, "#cfc9ba"), ("picture_portrait", "left", 20.1, 0.1, "#a5803f"))

    r = H.r["office B04"]                                  # classroom technology: a workshop for projectors and screens
    for v in (14.9, 16.15, 17.4, 18.65):
        I.put(r, "shelf_stock", 19.39 - 0.25, v, 270, tint="#8f9699")
    I.put(r, "workbench", 16.62, 16.9, 90, tint="#c8a06a"), I.put(r, "workbench", 16.62, 18.8, 90, tint="#c8a06a")
    for part, v, t in (("monitor", 16.4, 90), ("laptop", 17.2, 95), ("monitor", 18.3, 80), ("radio", 19.3, 90)):
        I.put(r, part, 16.6, v, t, y=0.94, loose=True)
    I.put(r, "stool_lab", 17.45, 16.9, 270, tint=DARK), I.put(r, "stool_lab", 17.45, 18.7, 270, tint=DARK)
    small(H, r, ("tool_board", "left", 16.9, 1.25), ("tool_board", "left", 18.8, 1.25), ("switch", "front", 17.85), ("cabinet_steel", "left", 20.6, 0, "#7f8a86"), ("panel_electric", "left", 14.6, 0, "#9ea3a4"), ("radiator_column", "back", 17.81, 0, "#cfc9ba"))
    I.put(r, "trolley_steel", 18.95, 20.2, 90), I.put(r, "box_carton", 18.9, 21.35, 12, loose=True), I.put(r, "box_carton", 18.92, 21.35, 30, y=0.28, loose=True), I.put(r, "stepladder", 16.7, 21.4, 80, tint="#c8642c", loose=True)

    r = H.r["office B05"]                                  # the control room: a wall of pictures, whoever calls from a classroom is answered here
    I.wall_put(r, "cas_low_monitors", "left", 5.2)
    for v, t in ((4.43, DARK), (5.97, DARK)):
        I.put(r, "cas_low_desk", 20.55, v, 90), I.put(r, "cas_low_task_chair", 21.22, v, 270, tint=t)
        I.put(r, "monitor", 20.5, v - 0.3, 78, y=0.735, loose=True), I.put(r, "computer_set", 20.55, v + 0.28, 96, y=0.735, loose=True)
    I.put(r, "phone", 20.65, 5.2, 90, y=0.735, loose=True)
    for v in (1.75, 2.45):
        I.put(r, "rack_server", 19.1, v, 90)
    I.wall_put(r, "cabinet_steel", "left", 8.5, tint="#7f8a86")
    for v, a, b in ((2.55, (TRAY, CALL), (BOOKS, MUG)), (4.3, (MUG, TRAY), (LEAF, CALL))):
        work(I, r, 25.05, v, 90, BLUE, more=a), work(I, r, 24.27, v, 270, BLUE, more=b), I.put(r, "cas_low_divider", 24.66, v, 90, loose=True)
    I.put(r, "cas_low_front_counter", 25.55, 7.75, 90), I.put(r, "computer_set", *loc(25.55, 7.75, 90, 0.5, -0.12), 270, y=0.735, loose=True), I.put(r, "laptop", *loc(25.55, 7.75, 90, -0.5, 0.2), 90, y=1.10, loose=True)
    for v in (1.9, 2.85, 3.8):
        I.wall_put(r, "cabinet_steel", "right", v, tint="#7f8a86")
    for v in (5.6, 6.25):
        I.put(r, "cas_low_chair", 27.9, v, 270, tint=ORANGE)
    small(H, r, ("switch_double", "back", 26.55), ("cas_low_board_notes", "right", 7.3), ("whiteboard", "back", 22.6), ("clock_wall", "left", 5.2, 0.35), ("poster", "right", 5.0, 0.1, "#46688a"))
    heat(H, r, ("front",), blind=False), H.text(r, "right", 5.95, 2.55, "ROOM NOT WORKING > ASK", 0.11, 2.3)


def washrooms(H):
    I = H.I
    for name, stalls, basins, n, (w0, w1) in (("washroom men B", "right", "left", 4, (8.5, 10.35)), ("washroom women B", "left", "right", 6, (14.15, 16.0))):
        r = H.r[name]
        for i in range(n):
            I.wall_put(r, "wc_stall_end" if i == 0 else "wc_stall", stalls, 21.0 - 0.945 * i, tint="#6f8f84")
        I.item(r, (w0, 14.35, 0, w1, 14.47, 2.05), "cas_low_green_tile"), I.item(r, (w0, 14.34, 2.05, w1, 14.48, 2.08), "cas_sill", solid=False)
        I.wall_put(r, "basins_row", basins, 18.6, tint="#8f9492"), I.wall_put(r, "basins_pair", basins, 16.3, tint="#8f9492")
        small(H, r, ("hand_dryer", basins, 15.2), ("dispenser_towel", basins, 20.05), ("switch", "front", 10.15 if w0 < 10 else 14.35), ("radiator_column", "back", (w0 + w1) / 2 + (1.0 if w0 < 10 else -1.0), 0, "#cfc9ba"))
        I.put(r, "bin_swing", r.rect[0] + 0.24 if basins == "left" else r.rect[2] - 0.24, 20.55, 90 if basins == "left" else 270, tint="#8f9492")
        if n == 4:
            for v in (15.2, 15.95, 16.7):
                I.wall_put(r, "urinal", "right", v)
    r = H.r["washroom all 1"]
    small(H, r, ("wc", "back", 78.15), ("grab_rail", "left", 16.95), ("basin_wall", "right", 15.9), ("mirror_wall", "right", 15.9, 0.05, "#a4a8ab"), ("dispenser_soap", "right", 15.5), ("dispenser_towel", "right", 15.1), ("changing_table", "left", 15.2), ("switch", "left", 13.4))
    I.put(r, "bin_swing", 79.32, 17.2, 270, tint="#8f9492")


# ---- lobbies, vestibules, corridors ---------------------------------------------------------------------------

def directory(H, r, wall, at, lines, w=1.5):
    """A framed black board that says what is on which floor."""
    h = 0.20 * len(lines) + 0.24
    with H.I.on_wall(r, wall, at) as m:
        m.box(OAK, -w / 2, 2.15 - h, 0, w / 2, 2.15, 0.035, "-z"), m.quad("cas_low_black", (-w / 2 + 0.04, 2.19 - h, 0.045), (w / 2 - 0.04, 2.19 - h, 0.045), (w / 2 - 0.04, 2.11, 0.045), (-w / 2 + 0.04, 2.11, 0.045))
        for i, (n, text) in enumerate(lines):
            y = 2.15 - 0.22 - 0.20 * i
            H.I._letters(m, n, -w / 2 + 0.17, y, 0, 0.12, 0.085, 0.053, mat="cas_low_note_y")
            k = 0.085 / 7 * (6 * len(text) - 1)
            k = min(k, w - 0.45)
            H.I._letters(m, text, -w / 2 + 0.32 + k / 2, y, 0, k, 0.085, 0.053, mat="paint_white")


def lobbies(H):
    I = H.I
    for name, (u0, v0, u1, v1), s0, s1 in (("vestibule 725", H.r["vestibule 725"].rect, 2.90, 4.20), ("vestibule 705", H.r["vestibule 705"].rect, 2.20, 3.50)):
        r, um, high = H.r[name], (u0 + u1) / 2, H.LEVEL[0] - H.r[name].y
        I.item(r, (um - 1.1, v0 + 0.35, 0, um + 1.1, s0 - 0.35, 0.012), "mat_dark", solid=False)
        for u in (u0 + 0.08, u1 - 0.08):                   # rails up the steps
            r.trim.rod(OAK, (u, r.y + 0.92, -(s0 - 0.25)), (u, r.y + 0.92 + high, -(s1 + 0.1)), 0.026, 6, True)
            for v, y in ((s0 - 0.1, 0.04), (s1 - 0.1, high - 0.08)):
                x = u0 if u < um else u1
                r.trim.rod("steel_dark", (u, r.y + 0.9 + y, -v), (x, r.y + 0.84 + y, -v), 0.01, 3)
        small(H, r, ("cas_low_board_black", "left", s0 - 1.1), ("radiator_panel", "right", s0 - 1.0, 0, "#cfc9ba"), ("alarm_pull", "right", s0 - 0.35), ("light_emergency", "left", s0 - 1.1, 0.4))

    r, c = H.r["lobby 725"], H.corridor(0, 34)
    directory(H, r, "right", 7.35, [("B", "B02-B20  LABS"), ("1", "LOUNGE 105  DEAN 106"), ("2", "201-220  HALL 211"), ("3", "303-320  HALL 313"), ("4", "400-422  ADVICE 402"), ("5", "500-524  HALL 522"), ("6", "603-605  SKY DECK")], 2.0)
    I.put(r, "cas_low_bench", 35.24, 3.5, 90), I.put(r, "cas_low_bench", 37.9, 3.5, 270), I.put(r, "plant_palm", 35.75, 1.95, 30, tint="#5b4a3c"), I.put(r, "plant_floor", 37.75, 1.6, 200, tint="#5b4a3c")
    small(H, r, ("cas_low_board_notes_long", "left", 7.55), ("picture_abstract", "left", 3.5, 0.1, "#3a3a3c"), ("cas_low_board_notes", "right", 3.5), ("radiator_column", "front", 36.57, 0, "#cfc9ba"), ("extinguisher_cabinet", "right", 5.6, 0, "#b23a30"))
    I.put(r, "bin_swing", 37.9, 8.9, 270, tint="#3a3c40"), I.put(r, "umbrella_stand", 35.25, 5.2, tint="#4a4e54", loose=True)
    ring(c, MAROON, 34.3, 11.2, 1.18, 1.46), ring(c, "cas_low_light", 34.3, 11.2, 0.0, 0.42, 16)
    for u in (31.75, 36.85):
        flat(c, MAROON, (u - 0.15, C0 + 0.02, u + 0.15, C1 - 0.02))
    flat(r, MAROON, (31.9, 5.95, 38.0, 6.2)), flat(r, MAROON, (31.9, 8.95, 38.0, 9.2))

    r, c = H.r["lobby 705"], H.corridor(0, 80)
    for i in range(4):                                     # the oak front with three screens
        I.wall_put(r, "cas_low_stand_bar", "left", 2.35 + 1.24 * i)
    for v in (2.9, 4.2, 5.5):
        I.put(r, "computer_set", 76.45, v, 90, y=1.10, loose=True)
    H.text(r, "left", 4.2, 2.35, "LOOK IT UP HERE", 0.16, 3.0, mat="cas_plate")
    directory(H, r, "left", 8.15, [("B", "HALLS B18 B20"), ("1", "GRADUATES 112"), ("2", "216-220"), ("4", "OBSERVING"), ("5", "524")], 1.5)
    I.put(r, "cas_low_bench", 79.72, 3.0, 270), I.put(r, "cas_low_bench", 87.1, 2.6, 270), I.put(r, "cas_low_bench", 87.1, 6.4, 270), I.put(r, "cas_low_bench", 83.63, 2.9, 90)
    small(H, r, ("cas_low_board_notes_long", "right", 6.4), ("picture_landscape", "right", 2.6, 0.1, "#3a3a3c"), ("clock_wall", "right", 4.5, 0.2))
    for u, v, part, t in ((79.5, 1.0, "plant_palm", 10), (86.8, 0.95, "plant_palm", 200), (86.95, 8.75, "plant_floor", 120), (76.6, 0.95, "plant_floor", 60)):
        I.put(r, part, u, v, t, tint="#5b4a3c")
    I.wall_put(r, "radiator_column", "front", 84.83, tint="#cfc9ba")
    flat(r, MAROON, (76.35, 8.95, 87.2, 9.2)), flat(r, MAROON, (80.0, 5.3, 83.4, 5.55)), ring(r, MAROON, 81.68, 7.25, 1.05, 1.33)


# what stands in place of lockers: floor, wall, from, to
CLEAR = [(0, "back", 21.2, 24.0), (0, "back", 25.2, 28.3), (0, "back", 35.5, 37.5), (0, "back", 43.5, 48.0), (0, "back", 60.5, 63.0), (0, "front", 8.4, 12.0), (0, "front", 43.6, 47.5), (0, "front", 47.5, 49.5), (0, "front", 61.0, 63.0),
         (0, "back", 65.8, 67.4), (0, "back", 83.1, 86.0), (0, "back", 73.0, 76.5), (0, "back", 76.5, 79.0),
         (-1, "front", 24.0, 27.0), (-1, "front", 37.0, 41.5), (-1, "front", 60.5, 63.0), (-1, "front", 45.9, 47.9), (-1, "back", 15.0, 20.5), (-1, "back", 28.4, 31.2), (-1, "back", 42.0, 46.5), (-1, "back", 48.0, 51.6), (-1, "back", 65.4, 67.9), (-1, "back", 76.0, 78.6), (-1, "front", 84.5, 87.4), (-1, "back", 32.0, 36.0)]


def corridors(H):
    I = H.I
    for k in (-1, 0):
        for u in (30, 75):
            r = H.corridor(k, u)
            for wall in ("front", "back"):
                for a, b in H.free(r, wall, 0, 2.3):
                    cuts = sorted((c, d) for n, w, c, d in CLEAR if n == k and w == wall and c < b and d > a)
                    x = a
                    for c, d in cuts + [(b, b)]:
                        if c - x > 1.6:
                            H.lockers(r, wall, x + 0.15, c - 0.15)
                        x = max(x, d)
            u0, _, u1, _ = r.rect
            for v in (C0 + 0.42, C1 - 0.54):               # the lighter strip before the lockers
                flat(r, "cas_low_light", (u0 + 0.05, v, u1 - 0.05, v + 0.12), 0.004)
            if k < 0:                                      # the pipes of the heating
                for v, y, t in ((C0 + 0.20, 2.98, 0.06), (C0 + 0.36, 3.04, 0.035)):
                    n = round((u1 - u0) / 3)
                    for i in range(n):
                        a, b = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n
                        r.trim.rod("cas_low_pipe", (a, r.y + y, -v), (b, r.y + y, -v), t, 8)
                        r.trim.rod("steel_dark", (a + 0.5, r.y + y, -v), (a + 0.53, r.y + y, -v), t + 0.012, 8, True)
                        r.trim.rod("steel_dark", (a + 0.515, r.y + y + t, -v), (a + 0.515, r.y + r.h, -v), 0.008, 4)
    first, east = H.corridor(0, 20), H.corridor(0, 70)
    low, far = H.corridor(-1, 20), H.corridor(-1, 70)
    seat = lambda r, u, wall: I.put(r, "cas_low_bench", u, C0 + 0.25 if wall == "front" else C1 - 0.25, 180 if wall == "front" else 0)
    # first floor
    seat(first, 10.3, "front"), seat(first, 26.9, "back"), seat(first, 45.8, "back"), seat(east, 84.5, "back"), seat(first, 45.1, "front")
    small(H, first, ("cas_low_board_notes", "front", 10.3), ("cas_low_board_notes_long", "back", 26.9), ("cas_low_board_black", "back", 22.6), ("cas_low_board_notes_long", "back", 45.8), ("fountain", "back", 36.6, 0, "#a4a8ab"), ("extinguisher", "back", 62.3, 0, "#b23a30"),
          ("alarm_pull", "back", 61.9), ("cas_low_board_black", "front", 48.3), ("cas_low_board_notes", "front", 45.1), ("cas_low_board_notes", "front", 62.0), ("alarm_strobe", "back", 36.6, 0.2), ("poster", "back", 61.2, 0.1, "#46688a"))
    small(H, east, ("cas_low_board_notes", "back", 66.9), ("cas_low_board_black", "back", 73.54), ("cas_low_board_notes_long", "back", 84.28), ("cas_low_board_notes", "back", 76.9), ("alarm_pull", "back", 75.8))
    I.put(first, "bin_swing", 37.35, C1 - 0.24, 0, tint="#3a3c40"), I.put(east, "bin_swing", 83.4, C1 - 0.24, 0, tint="#3a3c40")
    # basement
    seat(low, 25.3, "front"), seat(low, 39.2, "front"), seat(low, 49.9, "back"), seat(low, 29.9, "back"), seat(far, 77.3, "back"), seat(far, 66.7, "back")
    small(H, low, ("cas_low_board_notes_long", "front", 25.3), ("cas_low_board_notes_long", "front", 39.0), ("cas_low_board_notes", "back", 29.9), ("cas_low_board_notes_long", "back", 49.9), ("fountain", "back", 19.3, 0, "#a4a8ab"),
          ("cas_low_board_black", "back", 43.15), ("extinguisher", "front", 61.3, 0, "#b23a30"), ("alarm_pull", "front", 61.8))
    small(H, far, ("cas_low_board_notes", "back", 66.7), ("cas_low_board_notes", "back", 77.3), ("cas_low_board_notes", "front", 86.4))
    I.put(low, "bin_swing", 18.35, C1 - 0.24, 0, tint="#3a3c40"), I.put(low, "bin_recycling", 46.9, C0 + 0.3, 180)
    for u in (17.2, 46.6):
        flat(low, MAROON, (u - 0.15, C0 + 0.02, u + 0.15, C1 - 0.02))
    ring(low, MAROON, 34.3, 11.2, 1.18, 1.46)
    for k in (-1, 0):                                      # before the lifts
        r = H.corridor(k, 5)
        small(H, r, ("cas_low_board_notes", "back", 5.0) if k < 0 else ("cas_low_board_black", "back", 4.2), ("extinguisher", "front", 7.0, 0, "#b23a30"))
        I.put(r, "bin_swing", 8.1, C1 - 0.24, 0, tint="#3a3c40") if k < 0 else I.put(r, "plant_floor", 7.95, C0 + 0.42, 150, tint="#5b4a3c")
        flat(r, MAROON, (3.2, C0 + 0.05, 3.45, C1 - 0.05))


def build(H):
    """H: House in cas.py."""
    lounge(H), meeting(H), dean(H), offices(H), teaching(H), laboratories(H), below(H), washrooms(H), lobbies(H), corridors(H)
