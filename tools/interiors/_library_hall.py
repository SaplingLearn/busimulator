"""The big hall of library.py: check-in desk and gates, services desk, the study hall under the mezzanine, the gallery with its sofas.
Sources and what is estimated: refs/survey/library-inside.md."""
import math

from ._cds_kit import face
from ._library_rooms import SAGE, grid, hang, hanging, pc, side, span, table
from ._mesh import Mesh
from .library import DECK, EAST, HALL, MID, N, S, WEST

Z = lambda p, y: (p[0], y, -p[1])
UNDER = HALL - DECK[0]                                    # how far the mezzanine's ceiling lies below the hall's


def build(H):
    mezzanine(H), services(H), study(H), gallery(H)


def mezzanine(H):
    """The slab with its tile ceiling, the oak-topped parapet, the shelves that show over it."""
    I, r, m = H.I, H.r["study hall"], Mesh()
    (u0, u1), (y0, y1) = MID, DECK
    v0, v1 = S, N
    f = lambda mat, u, v, y, U, V, n: face(m, mat, [Z((u, v), y), Z((U, v), y), Z((U, V), y), Z((u, V), y)], n)
    f("mu_tiles", u0, v0, y0, u1, v1, (0, -1, 0)), f("mu_carpet", u0, v0, y1, u1, v1, (0, 1, 0))
    for u, s in ((u0, -1), (u1, 1)):
        a, b = u, u - s * 0.12
        face(m, "mu_band", [Z((a, v0), y0), Z((a, v1), y0), Z((a, v1), y1 + 0.96), Z((a, v0), y1 + 0.96)], (s, 0, 0))
        face(m, "mu_plaster", [Z((b, v0), y1), Z((b, v1), y1), Z((b, v1), y1 + 0.96), Z((b, v0), y1 + 0.96)], (-s, 0, 0))
        x0, x1 = sorted((u - s * 0.42, u + s * 0.02))
        m.box("mu_oak", x0, y1 + 0.96, -v1 + 0.01, x1, y1 + 1.03, -v0 - 0.01)
        x0, x1 = sorted((u, u + s * 0.02))
        m.box("mu_oak", x0, y0 - 0.02, -v1 + 0.01, x1, y0 + 0.10, -v0 - 0.01)
    I.stair_runs.append((m, (r, H.r["services hall"], H.r["gallery"])))
    I.solids.append(([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], y0, y1, "solid"))
    for u in (u0 + 2.0, u1 - 2.0):
        for k in range(7):
            I.put(r, "mu_range", u, v0 + 2.6 + 3.3 * k, 90, y=y1)
    grid(H, r, span(u0 + 0.4, u1 - 0.4, 3.3), span(v0 + 0.3, v1 - 0.3, 3.4), 1.0, UNDER)
    for u in span(u0, u1, 6.2):
        for v in span(v0, v1, 8.5):
            I.ceil_put(r, "mu_lamp", u, v)


def services(H):
    I, r, rng, W = H.I, H.r["services hall"], H.b.rng("services"), WEST
    grid(H, r, (10.4, 13.9), span(24.8, 52.0, 3.4), 1.5)
    # check-in: a desk, a rail to the wall, three lanes of gates to the corner of the lifts
    I.put(r, "desk_reception", 12.6, 30.3, 0, tint="#c49458"), I.put(r, "chair_task", 12.6, 31.35, 0, tint="#3c4046")
    a, b = (11.26, 30.3), (W(30.3) + 0.06, 30.3)
    m = Mesh()
    m.box("mu_oak", b[0], 0.96, -30.34, a[0], 1.02, -30.26), m.box("mu_frame", b[0], 0.0, -30.33, a[0], 0.06, -30.27, "-y")
    m.sheet("glass", (b[0], 0.06, -30.3), (a[0], 0.06, -30.3), (a[0], 0.96, -30.3), (b[0], 0.96, -30.3))
    I.stair_runs.append((m, (r,))), I.solid(r, (b[0], 30.25, a[0], 30.35), 0, 1.02)
    p, q = (14.58, 30.2), (15.08, 26.97)
    L = math.dist(p, q)
    d = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
    rot = math.degrees(math.atan2(d[1], d[0])) + 0.0
    for k in range(4):
        I.put(r, "mu_gate", p[0] + d[0] * L * k / 3, p[1] + d[1] * L * k / 3, rot)
    hanging(H, r, 12.6, 30.3, 2.6, "WELCOME", 0, 1.7, top=HALL)
    # services desk
    for k in range(6):
        I.put(r, "mu_counter", 11.45, 34.2 + 2.0 * k, 90)
    for v in (35.0, 38.8, 42.8):
        I.put(r, "monitor", 11.3, v, 270, y=1.06), I.put(r, "papers", 11.5, v + 0.7, 80, y=1.06, loose=True)
    for v in (36.6, 41.0, 44.4):
        I.put(r, "books_pile", 11.4, v, rng.uniform(0, 360), y=1.06, loose=True)
    I.put(r, "mu_range", 10.4, 45.6, 0)
    for v in (36.4, 41.4):                                 # shelves of course books across, a desk between them
        I.put(r, "mu_shelf_low", 9.75, v, 0)
    hanging(H, r, 11.45, 39.0, 2.75, "LIBRARY SERVICES", 90, 3.0, "mu_blue", "mu_paper", top=HALL)
    for v in (47.6, 48.8, 50.0):                           # copiers with their back to the glass
        I.put(r, "mu_copier", W(v) + 1.05, v, 90)
    pc(H, r, rng, 13.9, 48.6, 90)
    I.put(r, "bin_recycling", 9.7, 51.4, 90)
    I.put(r, "plant_palm", 8.9, 28.6), I.put(r, "bench_pad", 9.0, 26.6, 90, tint=SAGE)
    hang(H, r, "noticeboard_large", 14.2, 24.38, 1.0), hang(H, r, "clock_wall", 11.6, 24.38, 3.4)
    west = side(r, W(40), 40)[0]
    H.strip(r, 4.62, 5.02, "mu_oak", 0.06, (west,))        # the beam between the two rows of windows
    H.strip(r, 4.55, 5.35, "mu_band", 0.03, (side(r, 12.0, 24.38)[0],))
    H.strip(r, 0, 0.12, "mu_dark", 0.014)


def study(H):
    I, r, rng = H.I, H.r["study hall"], H.b.rng("study")
    for u in (19.0, 25.4, 31.8, 38.2):                     # round columns; under the mezzanine they end at its ceiling
        for v in (31.6, 38.4, 45.2):
            I.put(r, "mu_column_low", u, v)
    for u in (22.2, 28.6):                                 # the computers
        for v in (33.6, 37.6):
            pc(H, r, rng, u, v, 0)
    for u, v in ((35.0, 33.6), (35.0, 37.6), (22.2, 41.8), (28.6, 41.8), (35.0, 41.8)):
        table(H, r, "mu_table_long", u, v, 0, 2.7, 1.1, 3, "mu_chair", rng=rng, few=0.65)
    for u, v in ((22.2, 45.8), (28.6, 45.8), (35.0, 45.8)):
        I.put(r, "mu_table_round", u, v)
        for k in range(4):
            t = math.radians(90 * k + 20)
            I.put(r, "mu_chair", u + 0.86 * math.sin(t), v - 0.86 * math.cos(t), 90 * k + 200)
    for u, v, t in ((25.4, 34.9, 90), (31.8, 41.8, 90), (18.3, 41.8, 90)):
        I.put(r, "whiteboard_mobile", u, v, t)
    for k in range(4):                                     # books for leisure, an oak board on top with some that stand open
        u = 25.8 + 2.0 * k
        I.put(r, "mu_shelf_low", u, 49.6, 0)
        for j in range(3):
            I.put(r, "mu_book_stand", u - 0.55 + 0.55 * j, 49.55, rng.uniform(-12, 12), y=1.16, tint=rng.choice(("#2f5fa0", "#c2452f", "#e0a83a", "#3c7d5a", "#7a4a86", "#cf7a9a")), loose=True)
    hanging(H, r, 28.8, 49.6, 2.8, "READ FOR FUN", 0, 2.4, "mu_yellow", "mu_ink", top=DECK[0])
    for u in (34.6, 36.2):
        I.put(r, "mu_seat_round", u, 49.4, 0, tint="#b8622f", tint2="#2d3f5c")
    I.put(r, "table_side", 35.4, 49.5)
    hanging(H, r, 25.4, 31.0, 2.9, "OPEN STUDY", 0, 2.2, top=DECK[0])
    hang(H, r, "clock_wall", 31.6, N, 2.9), hang(H, r, "noticeboard_large", 21.6, S, 1.0), hang(H, r, "poster", 39.6, S, 1.2)
    I.put(r, "bin_recycling", 20.6, S + 0.45, 180), I.put(r, "plant_floor", 34.0, 29.4)
    H.strip(r, 0, 0.12, "mu_dark", 0.014)


def gallery(H):
    I, r, rng = H.I, H.r["gallery"], H.b.rng("gallery")
    grid(H, r, (42.4, 46.0, 49.4), span(27.6, 52.0, 3.5), 1.5)
    for v in (31.6, 38.4, 45.2):
        I.put(r, "mu_column", 44.4, v)
    # curved sofas round white tables: the walker comes in at the open side
    for u, v, turn in ((47.6, 31.0, 0), (47.6, 36.0, 180), (47.4, 41.2, 0), (47.4, 46.4, 180)):
        I.put(r, "mu_table_round", u, v)
        for k in range(6):
            t = turn + (k - 2.5) * 34.0
            a = math.radians(t)
            I.put(r, "mu_bench_curved", u + 1.3 * math.sin(a), v - 1.3 * math.cos(a), t + 180)
        for k in (-1, 1):
            a = math.radians(turn + 180 + 24 * k)
            I.put(r, "mu_chair", u + 0.95 * math.sin(a), v - 0.95 * math.cos(a), turn + 24 * k)
        if rng.random() < 0.8:
            I.put(r, rng.choice(("laptop", "books_open", "papers")), u + 0.1, v + 0.1, rng.uniform(0, 360), y=0.735, loose=True)
        I.put(r, "cup_paper", u - 0.3, v - 0.12, 0, y=0.735, loose=True)
    for u, k in ((46.0, 0), (47.8, 1), (49.6, 2)):         # lit cases on the brick wall, portraits over them
        hang(H, r, f"mu_vitrine_{k}", u, S, off=0.31)
    for u in (44.6, 46.4, 48.2, 50.0, 51.8):
        hang(H, r, "picture_portrait", u, S, 2.75)
    for k, v in enumerate((39.4, 41.2, 43.0, 46.6, 48.4, 50.2)):
        hang(H, r, f"mu_vitrine_{(k + 1) % 4}", EAST(v), v, off=0.31)
    hang(H, r, "picture_abstract", EAST(44.8), 44.8, 2.5)
    for v in (34.0, 41.6, 48.4):
        table(H, r, "mu_table_long", 42.3, v, 90, 2.7, 1.1, 3, "mu_chair", rng=rng, few=0.6)
    H.strip(r, 4.55, 5.35, "mu_band", 0.03, (side(r, 47.0, S)[0],))
    H.words(r, *side(r, 47.0, S), 4.95, "CLOTH FROM NEAR AND FAR", 0.36, 6.0, "mu_ink", 0.03)
    I.put(r, "plant_palm", 52.2, 28.0), I.put(r, "plant_palm", 52.1, 36.9)
    H.strip(r, 0, 0.12, "mu_dark", 0.014)
