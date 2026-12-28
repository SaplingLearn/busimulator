"""The service station at 850 Commonwealth Avenue (way/985664753): the one-storey shop with its three service doors, and what
stands in the yard before it: the canopy on two columns, the island with two pumps, the pole with its boards, the kerbed beds.
The ground (concrete, asphalt, lids), the ways in, the cars and the lamps' light are in src/gas-station.js; the outlines agree.

Seen in pictures of 2015 to 2021 and air photos up to 2025; what is certain, what an ESTIMATE and what is NOT RESOLVED:
refs/survey/gas-station.md. No real name, brand, or letter style: plain words. Places are in the station's own metres, u east
along the shop's front from its north-west corner, v north from there; plan points are (x, -z).
"""
import math

from . import kit as K, fronts_kit as F, fronts_west as W, kcb_grounds, signs as S
from .west_front import Site, Front

G = None
REF = "way/985664753"
GLASS = "glass_dark"
O, E = (-504.9, 59.7), (.98825, -.1529)                       # the corner, and u in plan (x, -z); v is E turned left

BUFF, WHITE, FASCIA, SHINGLE = "brick_cbb893", "gas_white_trim", "gas_fascia_metal", "gas_shingle_roof"
LINE, FLAT, ROOF, RUST, SOFFIT, RIB = "gas_board_line", "gas_flat_roof", "gas_canopy_roof", "aloft_gas_rust", "gas_soffit_metal", "gas_soffit_line"
STEEL, PUMP, CHEEK, DARK, PANEL, HOOP, ISLAND = "gas_column_metal", "gas_pump_paint", "gas_pump_cheek", "gas_dark_plastic", "gas_pump_panel", "gas_hoop_paint", "gas_island_concrete"
TYRE, SKIP, SKIP_LID, LEAF, LEAF2 = "gas_tyre_rubber", "gas_skip_paint", "gas_skip_lid", "gas_shrub_leaf", "gas_shrub_dark"
PLAIN = {
    BUFF: (203, 184, 147), WHITE: (232, 231, 224), FASCIA: (226, 226, 220), SHINGLE: (72, 68, 66), LINE: (186, 186, 179), FLAT: (196, 194, 187),
    ROOF: (176, 158, 140), RUST: (134, 98, 74), SOFFIT: (226, 228, 226), RIB: (190, 193, 192), STEEL: (228, 229, 226), PUMP: (38, 78, 140), CHEEK: (206, 209, 211),
    DARK: (38, 40, 44), PANEL: (178, 184, 190), HOOP: (206, 184, 116), ISLAND: (182, 178, 168), TYRE: (36, 36, 38), SKIP: (44, 84, 132), SKIP_LID: (34, 40, 48),
    LEAF: (74, 104, 52), LEAF2: (52, 80, 44),
}
BLUE, PALE, RED = "#1F55A5", "#F4F5F2", "#E8452F"
OPEN, NIGHT = (16.0, 24.0), (16.3, 30.5)                      # the shop's hours; what burns till morning
OUT = .3                                                      # G.WALL_OUT: the drawn walls stand so far out of the outline

EAVE, RIDGE, ROOF_Y, TOP = 3.2, 4.65, 3.7, 4.65
EAST = 22.95                                                  # the neighbour's wall
CANOPY = (.6, 9.75, .6, 9.8, 4.1, 4.85)                       # u0, u1, v0, v1, underside, top
WELL = (5.15, 5.15, 3.2, .35)                                 # the round recess under it: middle, radius, depth
COLUMNS, MID = (4.2, 5.6), 5.8                                # u of the columns; v of the island's middle
PUMPS = (1.55, 6.55)
# the hoops' pipe: flats of 8.4 cm, for the collision bake leaves out what is narrower than 8 (GLB_MIN_LENGTH in src/collision.js)
HOOP_PIPE = [(.055, -.042), (.055, .042), (.042, .055), (-.042, .055), (-.055, .042), (-.055, -.042), (-.042, -.055), (.042, -.055)]
BEDS = ([(-1, 11.15), (-.4, 10.6), (3.2, 10.5), (3.7, 11), (3.2, 11.8), (-.4, 11.8)], [(-7.2, .6), (-6.9, .3), (-6.6, .3), (-6.3, .6), (-6.3, 7.4), (-6.7, 7.8), (-7.2, 7.4)])


def P(u, v):
    return O[0] + u * E[0] - v * E[1], O[1] + u * E[1] + v * E[0]


def X(u, v, y):
    x, n = P(u, v)
    return x, y, -n


def uv(p):
    dx, dy = p[0] - O[0], p[1] - O[1]
    return dx * E[0] + dy * E[1], dy * E[0] - dx * E[1]


def at(u, v, turn=0):
    """A Wall that stands free at (u, v), looking north (turn 0), west (1), south (2) or east (3)."""
    e = [(-E[0], -E[1]), (E[1], -E[0]), E, (-E[1], E[0])][turn]
    return K.at_point(P(u, v), e, tops=True)


def slab(m, mat, u0, u1, v0, v1, y0, y1, faces="flrtk"):
    """A block with its sides along the station's axes."""
    w = at((u0 + u1) / 2, (v0 + v1) / 2, 0)
    h, d = (u1 - u0) / 2, (v1 - v0) / 2
    w.box(m, mat, -h, h, y0, y1, -d, d, faces)


def build(mesh, b, ctx, rng, vols):
    s = Site(mesh, b, ctx, vols, "retail")
    shop(s)
    canopy(s)
    island(s)
    pole(s)
    yard(s)
    vols[0].floors_at = (0.0, ROOF_Y - .1)
    return TOP


# ---- the shop --------------------------------------------------------------------------------------------

def shop(s):
    m, d, c = s.m, s.d, s.c
    ws = s.block(s.raw, ROOF_Y, BUFF, par=0, skip=range(len(s.raw)), roof=FLAT, base=0.0)
    front = max(ws, key=lambda w: w.n[0] * -E[1] + w.n[1] * E[0])
    west = max(ws, key=lambda w: w.n[0] * -E[0] + w.n[1] * -E[1])
    for w in ws:
        if w not in (front, west):
            w.rect(m, BUFF, 0, w.L, -.2, ROOF_Y)
    fu = lambda u: uv(front.a)[0] - u                          # the front's own u runs west
    wu = lambda v: uv(west.a)[1] - v                           # the west side's runs south
    # the strip up to the neighbour, under the same roof
    gap = [P(uv(front.a)[0], -9.7), P(EAST, -9.7), P(EAST, OUT), P(uv(front.a)[0], OUT)]
    m.wall(BUFF, gap[2], gap[3], -.2, ROOF_Y)
    m.flat(FLAT, [gap], ROOF_Y, True)
    s.ctx.record(gap, 0.0, ROOF_Y)

    f = Front(s, front, BUFF, -.2, 2.95, 0, fu(3.0))
    for a, z in ((18.1, 21.3), (13.9, 17.1), (9.7, 12.9)):
        W.up_and_over(s, f, fu(z), fu(a), 2.75, WHITE, rows=5, glazed=(2,), cols=4, line=LINE, depth=.22)
    f.win(fu(8.0), fu(5.5), .85, 2.6, us=(.5,), frame="kit_white", lit="shop", sill=WHITE)
    way = f.recess(fu(4.65), fu(3.55), .012, 2.75, .12, None, GLASS)
    F.entrance(m, s.ctx, way, fu(4.1), "1", "doors", 0, .92, 2.1, transom=.42, mat="kit_white", lamps=0, lit="lit_soft", hours=OPEN)
    f.done()
    # the mini mart: glass over a brick sill, round the corner
    front.rect(m, BUFF, fu(3.0), front.L, -.2, .55)
    W.glass_wall(s, front, fu(3.0), front.L - .06, .55, 2.95, 3, (), None, "kit_white", lit=OPEN)
    glazed = wu(-2.3)
    west.rect(m, BUFF, 0, glazed, -.2, .55)
    W.glass_wall(s, west, .06, glazed, .55, 2.95, 2, (), None, "kit_white", lit=OPEN)
    for w, u0, u1 in ((front, front.L - .06, front.L), (west, 0, .06)):
        w.rect(m, WHITE, u0, u1, .55, 2.95)
    for w, u0, u1 in ((front, fu(3.0), front.L), (west, 0, glazed)):
        w.box(d, WHITE, u0, u1, .5, .56, 0, .06, "ft")
    west.rect(m, BUFF, glazed, west.L, -.2, 2.95)
    F._door(m, s.ctx, west, wu(-3.35), .92, 2.1, 1, "kit_white", lamp=False)
    K.ac_unit(c, west, K.opening(wu(-3.0), wu(-3.7), 2.32, 2.8), effort=1)
    K.sign_panel(d, west, K.Rect(wu(-5.4), wu(-6.7), 1.0, 2.2), mat="gas_pump_panel", rim="kit_white", d=.05, effort=0)
    # fascia, eave and the shingled mansard on two sides
    front.box(m, FASCIA, fu(EAST), front.L + .35, 2.9, EAVE, 0, .35, "frb")
    west.box(m, FASCIA, -.35, west.L, 2.9, EAVE, 0, .35, "flb")
    e, r, back = OUT + .35, OUT - .55, -9.8 - OUT
    m.face(SHINGLE, [X(EAST, e, EAVE), X(-e, e, EAVE), X(-r, r, RIDGE), X(EAST, r, RIDGE)])
    m.face(SHINGLE, [X(-e, e, EAVE), X(-e, back, EAVE), X(-r, back, RIDGE), X(-r, r, RIDGE)])
    m.face(SHINGLE, [X(-r, r, RIDGE), X(-r, r, ROOF_Y), X(EAST, r, ROOF_Y), X(EAST, r, RIDGE)][::-1])
    m.face(SHINGLE, [X(-r, back, RIDGE), X(-r, back, ROOF_Y), X(-r, r, ROOF_Y), X(-r, r, RIDGE)][::-1])
    m.face(SHINGLE, [X(-e, back, EAVE), X(-r, back, ROOF_Y), X(-r, back, RIDGE)])
    m.face(SHINGLE, [X(EAST, e, EAVE), X(EAST, r, RIDGE), X(EAST, r, ROOF_Y)])
    for k in range(1, 6):                                      # courses
        t = k / 6
        a, y = e + (r - e) * t + .012, EAVE + (RIDGE - EAVE) * t
        a2, y2 = a - .015 * .62, y + .015
        d.face(LINE_DARK, [X(EAST, a, y), X(-a, a, y), X(-a2, a2, y2), X(EAST, a2, y2)])
        d.face(LINE_DARK, [X(-a, a, y), X(-a, back, y), X(-a2, back, y2), X(-a2, a2, y2)])
    # the white gable over the two western doors
    g0, g1, mid, gy, o = fu(18.1), fu(8.9), fu(13.5), 4.55, .47
    face = front.out(o)
    face.shape(m, WHITE, [(g0, 2.88), (g1, 2.88), (g1, EAVE), (mid, gy), (g0, EAVE)])
    for u in (g0, g1):
        t = K.Wall(front.at(u, .35), front.at(u, o)) if u == g1 else K.Wall(front.at(u, o), front.at(u, .35))
        t.rect(m, WHITE, 0, t.L, 2.88, EAVE)
    deep = OUT + .35 - (gy - EAVE) * .9 / (RIDGE - EAVE) - OUT  # where the ridge meets the mansard
    front.face(m, SHINGLE, [(g0, EAVE, o + .06), (mid, gy, o + .06), (mid, gy, deep), (g0, EAVE, .33)][::-1])
    front.face(m, SHINGLE, [(mid, gy, o + .06), (g1, EAVE, o + .06), (g1, EAVE, .33), (mid, gy, deep)][::-1])
    front.face(m, WHITE, [(g0, 2.88, .35), (g1, 2.88, .35), (g1, 2.88, o), (g0, 2.88, o)])
    n = 30
    for k in range(1, n):                                      # upright boards
        u = g0 + (g1 - g0) * k / n
        y1 = EAVE + (gy - EAVE) * (1 - abs(u - mid) / (g1 - mid)) - .05
        if y1 > 3.4:
            face.rect(d, LINE, u - .008, u + .008, 3.36, y1, .006)
    for a, z in (((g0, EAVE), (mid, gy)), ((mid, gy), (g1, EAVE))):
        face.face(d, FASCIA, [(a[0], a[1] - .16, .02), (z[0], z[1] - .16, .02), (z[0], z[1], .02), (a[0], a[1], .02)])
    face.box(d, S.paint(BLUE), mid - 3.0, mid + 3.0, 2.95, 3.3, 0, .05, "flrtb")
    S.letters(d, face, mid, 3.125, "SERVICE", .2, S.paint(PALE), .056)
    # lanterns on the piers, the bench under the window
    for u in (21.42, 17.6, 13.4, 9.3):
        K.lantern(c, front, fu(u), 2.35, "kit_black", .4, .18, effort=1)
        K.glow(s.ctx, front, K.Rect(fu(u) - .06, fu(u) + .06, 2.27, 2.45), .26, "lit_warm", *NIGHT)
    a, z = fu(7.6), fu(6.0)
    for k in range(4):
        front.box(m if k in (0, 3) else d, DARK, a, z, .42, .455, .14 + .1 * k, .21 + .1 * k, "flrtb")
    for y in (.6, .78):
        front.box(d, DARK, a, z, y, y + .07, .08, .11, "flrtb")
    for u in (a + .1, z - .1):
        front.box(m, DARK, u - .025, u + .025, -.05, .42, .12, .5, "flrk")
        front.box(d, DARK, u - .025, u + .025, .42, .85, .06, .1, "flr")
    # on the roof: a fan and two pipes (ESTIMATE; the air photos show small things there)
    s.plant(front, fu(12), 5.5, .5, .5, ROOF_Y, 4.35)
    for u in (4.5, 16.5):
        K.vent_stack(d, P(u, -6), ROOF_Y, .7, effort=0)


LINE_DARK = "gas_shingle_line"
PLAIN[LINE_DARK] = (54, 51, 50)


# ---- the canopy ------------------------------------------------------------------------------------------

def canopy(s):
    m, d, c = s.m, s.d, s.c
    u0, u1, v0, v1, y0, y1 = CANOPY
    ring = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]        # anticlockwise
    white, blue = S.paint(PALE, "lit"), S.paint(BLUE, "lit")
    band = y0 + (y1 - y0) * .45
    for i in range(4):
        w = K.Wall(ring[i], ring[(i + 1) % 4])
        west = i == 3
        w.rect(m, white, 0, w.L, y0, band)
        # the blue band; at the north end of the west side it leaves a white field for the word
        a = 2.75 if west else 0
        if a:
            w.rect(m, white, 0, a, band, y1)
            S.letters(d, w, a / 2, (y0 + y1) / 2, "FUEL", .42, blue, .012)
        w.rect(m, blue, a, w.L, band, y1)
        inner = K.Wall(P(*_in(i, .16)), P(*_in(i + 1, .16)))
        m.face(WHITE, [w.P(0, y1), w.P(w.L, y1), inner.P(inner.L, y1), inner.P(0, y1)])
        m.wall(WHITE, inner.b, inner.a, y1 - .14, y1)
    m.flat(ROOF, [[P(*_in(i, .16)) for i in range(4)]], y1 - .14, True)
    for k in range(9):                                         # the dirt lies in stripes between its ribs
        v = v0 + .7 + (v1 - v0 - 1.4) * k / 8
        half = .12 + .07 * ((k * 5) % 3)
        d.face(RUST, [X(u0 + .2, v + half, y1 - .125), X(u0 + .2, v - half, y1 - .125), X(u1 - .2, v - half, y1 - .125), X(u1 - .2, v + half, y1 - .125)])
    # underneath: ribbed metal round a wide round recess
    cu, cv, r, deep = WELL
    n = 24
    hole = [P(cu + r * math.cos(2 * math.pi * k / n), cv + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    m.flat(SOFFIT, [ring, G.oriented(hole, False)], y0, False)
    m.flat(SOFFIT, [hole], y0 + deep, False)
    for p, q in zip(hole, hole[1:] + hole[:1]):
        m.wall(SOFFIT, q, p, y0, y0 + deep)
    count = 16
    for k in range(1, count):
        v = v0 + (v1 - v0) * k / count
        x = math.sqrt(max(0.0, r * r - (v - cv) ** 2))
        for a, z in ((u0 + .05, cu - x - .05), (cu + x + .05, u1 - .05)) if x else ((u0 + .05, u1 - .05),):
            d.face(RIB, [X(a, v - .02, y0 - .008), X(z, v - .02, y0 - .008), X(z, v + .02, y0 - .008), X(a, v + .02, y0 - .008)][::-1])
    for u in (2.0, 8.35):                                      # four square lamps towards the corners (their number: NOT RESOLVED)
        for v in (2.0, 8.4):
            w = at(u, v, 0)
            w.box(d, RIB, -.33, .33, y0 - .05, y0, -.33, .33, "flrk")
            q = [X(u - .28, v + .28, y0 - .055), X(u + .28, v + .28, y0 - .055), X(u + .28, v - .28, y0 - .055), X(u - .28, v - .28, y0 - .055)][::-1]
            q = q if _down(q) else q[::-1]
            d.face("kit_lamp", q)
            if s.ctx.lit is not None:
                s.ctx.lit.face("lit_neutral", [(x, y - .012, z) for x, y, z in q], [NIGHT] * 4)


def _down(q):
    ax, az, bx, bz = q[1][0] - q[0][0], q[1][2] - q[0][2], q[2][0] - q[0][0], q[2][2] - q[0][2]
    return az * bx - ax * bz < 0


def _in(i, k):
    u0, u1, v0, v1, *_ = CANOPY
    return [(u0 + k, v0 + k), (u1 - k, v0 + k), (u1 - k, v1 - k), (u0 + k, v1 - k)][i % 4]


# ---- the island ------------------------------------------------------------------------------------------

def island(s):
    m, d, c = s.m, s.d, s.c
    a, z, v0, v1, k = .1, 8.1, MID - .65, MID + .65, .3
    ring = [(a + k, v0), (z - k, v0), (z, v0 + k), (z, v1 - k), (z - k, v1), (a + k, v1), (a, v1 - k), (a, v0 + k)]
    m.prism(ISLAND, [P(*q) for q in ring], -.1, .15, ISLAND)
    for u in COLUMNS:
        slab(m, STEEL, u - .18, u + .18, MID - .18, MID + .18, .1, CANOPY[4], "flrk")
        slab(d, STEEL, u - .25, u + .25, MID - .25, MID + .25, .15, .19)
    slab(m, STEEL, COLUMNS[0] + .18, COLUMNS[1] - .18, MID - .14, MID + .14, 3.7, CANOPY[4], "fkb")
    slab(d, PUMP, COLUMNS[0] + .18, COLUMNS[1] - .18, MID - .03, MID + .03, 1.25, 2.15)
    for turn in (0, 2):                                        # what lies in it: plain panels
        w = at(sum(COLUMNS) / 2, MID, turn)
        w.rect(d, S.paint(PALE), -.42, .42, 1.34, 2.06, .034)
        S.letters(c, w, 0, 1.86, "PAY AT PUMP", .075, S.paint(BLUE), .038)
        S.letters(c, w, 0, 1.6, "OR INSIDE", .075, S.paint(BLUE), .038)
    for u in (3.45, 7.5):                                      # bins
        slab(m, DARK, u - .23, u + .23, MID - .23, MID + .23, .15, 1.05)
        slab(d, PANEL, u - .25, u + .25, MID - .25, MID + .25, 1.05, 1.1)
    for u in (a + .22, z - .16):                               # the hoops of bent pipe
        w = at(u, MID, 1)
        h, half, r = .9, .48, .16
        bend = lambda q: [(q * (half - r + r * math.sin(t * math.pi / 6)), h - r + r * math.cos(t * math.pi / 6), 0) for t in range(4)]
        K.tube(m, w, [(-half, .1, 0)] + bend(-1)[::-1] + bend(1) + [(half, .1, 0)], HOOP_PIPE, HOOP, caps=False)
    for u, n in zip(PUMPS, ("4", "2")):
        pump(s, u, n)


def pump(s, u, number):
    m, d, c = s.m, s.d, s.c
    y0 = .15
    slab(m, PUMP, u - .42, u + .42, MID - .26, MID + .26, y0, 1.95, "flrk")
    for a in (u - .5, u + .42):                                # the pale ends, waisted like a bottle
        prof = [(-.31, y0), (.31, y0), (.31, 1.2), (.24, 1.42), (.24, 1.95), (-.24, 1.95), (-.24, 1.42), (-.31, 1.2)]
        for turn, x in ((3, a + .08 - u), (1, u - a)):
            w = at(u, MID, turn)
            w.shape(m, CHEEK, prof, x)
        e = at(a + .04, MID, 3)
        for (o0, h0), (o1, h1) in zip(prof[1:] + prof[:1], prof[2:] + prof[:2]):
            if h0 != h1 or o0 == o1:
                e.face(m, CHEEK, [(o0, h0, .04), (o0, h0, -.04), (o1, h1, -.04), (o1, h1, .04)])
    for turn in (0, 2):
        w = at(u, MID, turn)
        # the rounded top
        n, hw, r = 4, .56, .16
        arc = lambda q: [(q * (hw - r + r * math.sin(t * math.pi / 2 / n)), 2.33 - r + r * math.cos(t * math.pi / 2 / n)) for t in range(n + 1)]
        w.slab(m, STEEL, [(-hw, 1.95), (hw, 1.95)] + arc(1)[::-1] + arc(-1), 0, .3)
        S.letters(d, w, 0, 2.13, "FUEL", .15, S.paint(BLUE), .306)
        # one side to fill up from: price windows, card reader, grades, two hoses
        f = w.out(.262)
        f.rect(d, PANEL, -.38, .38, .98, 1.86)
        f.rect(d, DARK, -.3, .12, 1.52, 1.78, .006)
        for y, t in ((1.71, "0.00"), (1.59, "3.59")):
            S.letters(c, f, -.09, y, t, .07, S.paint("#D9E4D2", "lit"), .01)
        f.box(c, DARK, .18, .33, 1.44, 1.78, 0, .03, "flrtb")
        f.rect(c, S.paint("#9FB7C4", "lit"), .2, .31, 1.66, 1.76, .033)
        for i in range(3):
            for j in range(3):
                f.rect(c, PANEL, .2 + .038 * i, .23 + .038 * i, 1.48 + .05 * j, 1.515 + .05 * j, .033)
        for i, (t, h) in enumerate((("87", "#2D6FB5"), ("89", "#8A8F96"), ("93", "#C23B31"))):
            x = -.27 + .16 * i
            f.rect(c, S.paint(h), x - .06, x + .06, 1.32, 1.45, .008)
            S.letters(c, f, x, 1.385, t, .06, S.paint(PALE), .012)
        S.letters(c, f, -.11, 1.24, "REGULAR", .045, S.paint("#26282C"), .008)
        f.rect(d, DARK, -.36, .36, .3, .92, .004)
        S.letters(c, f, 0, .62, number, .22, S.paint(PALE), .008)
        for q in (-1, 1):
            x = q * .3
            f.box(d, DARK, x - .05, x + .05, .98, 1.24, .0, .09, "flrtb")          # the nozzle in its holster
            K.tube(c, f, [(x, 1.2, .1), (x, 1.12, .15), (x - q * .02, .98, .13)], K.flat_section(.03, .03), "kit_steel")
            K.tube(c, f, [(q * .5, 1.98, .02), (q * .53, 1.75, .12), (q * .5, 1.0, .2), (q * .46, .55, .22), (q * .4, .42, .2), (q * .34, .55, .16), (x, 1.0, .11)],
                   K.round_section(.017, 5), "kit_rubber", caps=False)


# ---- the pole and the yard -------------------------------------------------------------------------------

def pole(s):
    m, d, c = s.m, s.d, s.c
    u, v = 2.1, 11.2
    slab(m, WHITE, u - .4, u + .4, v - .28, v + .28, -.1, .55)
    slab(d, PANEL, u - .2, u + .2, v - .2, v + .2, .55, .58)
    slab(m, STEEL, u - .09, u + .09, v - .09, v + .09, .5, 4.0, "flrk")
    lit, blue = S.paint(PALE, "lit"), S.paint(BLUE, "lit")
    for turn, sg in ((1, -1), (3, 1)):                         # its two faces, for who comes along the avenue
        w = at(u, v, turn)
        mid = sg * .1                                          # the board stands a little towards the street
        hw, y0, y1, r, n = 1.26, 3.84, 4.94, .3, 4
        arc = lambda cx, cy, a0: [(cx + r * math.cos(a0 + math.pi / 2 * t / n), cy + r * math.sin(a0 + math.pi / 2 * t / n)) for t in range(n + 1)]
        w.slab(m, lit, [(mid + p, q) for p, q in arc(hw - r, y0 + r, -math.pi / 2) + arc(hw - r, y1 - r, 0) + arc(-hw + r, y1 - r, math.pi / 2) + arc(-hw + r, y0 + r, math.pi)], 0, .14)
        S.letters(d, w, mid, (y0 + y1) / 2, "FUEL", .56, blue, .148)
        w.box(m, blue, -.52, .52, 2.06, 3.31, 0, .11, "flrtb")
        S.letters(d, w, 0, 3.08, "REGULAR", .14, S.paint(PALE, "lit"), .116)
        w.rect(d, DARK, -.44, .44, 2.42, 2.9, .114)
        S.letters(d, w, -.03, 2.66, "3.59", .34, S.paint(RED, "lit"), .12)
        S.letters(c, w, 0, 2.24, "ALL TAXES INCLUDED", .055, S.paint(PALE, "lit"), .116)


def yard(s):
    m, d = s.m, s.d
    for k, bed in enumerate(BEDS):
        kcb_grounds.raised(m, [(P(*q)[0], -P(*q)[1]) for q in bed], .2, .14)
    spots = [(-.35, 11.2), (.35, 11.35), (1.05, 11), (3.05, 11.2)] + [(-6.75 + .1 * (-1) ** k, .85 + .72 * k) for k in range(10)]
    for k, (u, v) in enumerate(spots):
        r, h = .27 + .05 * (k * 7 % 3) / 2, .5 + .22 * (k * 5 % 4) / 3
        if k < 3:
            h *= .75
        K.lathe(d, at(u, v), (0, .17, 0), [(r * .75, 0), (r, h * .4), (r * .7, h * .8), (0, h)], LEAF if k % 3 else LEAF2, sides=6, turn=17 * k, back=True)
    for v, n in ((1.95, 4), (2.72, 3)):                        # tyres by the neighbour's wall
        for i in range(n):
            K.lathe(m if i == n - 1 or i == 0 else d, at(22.45, v), (0, .02 + .21 * i, 0), [(.3, 0), (.34, .05), (.34, .15), (.3, .2)] if i else [(.34, 0), (.34, .2)], TYRE, sides=10, back=True, caps=i == n - 1)
    slab(m, SKIP, -7.3, -5.4, -9.4, -8.1, .12, 1.25)           # the dumpster
    slab(m, SKIP_LID, -7.35, -5.35, -9.45, -8.05, 1.25, 1.33)
    for u in (-7.0, -6.35, -5.7):
        slab(d, SKIP, u - .04, u + .04, -8.1, -8.03, .2, 1.2, "flrk")
