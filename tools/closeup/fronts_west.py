"""The bare fronts west of the drum: Harry Agganis Way, Babcock Street and the avenue from 949 to 1047.

Two kinds of work. BUILD: five buildings the old rules drew with the wrong height and in the wrong material, built whole
(the generator's LANDMARK_FN reaches build()): the garages 950, 966 and 972 Commonwealth Avenue, the shop and stages at 949,
and the Case athletic building, 285 Babcock Street. DRESS: what finish() hangs on walls other modules build.

Heights are the public LiDAR's of 2021, looks are by eye from the City's sign inventory photographs (2023-2026) and a
KartaView drive of July 2018, for looking only; every width and count is an ESTIMATE by eye. Per building what was SEEN, what is an
ESTIMATE and what is NOT RESOLVED: refs/survey/fronts-west.md. No names, numbers or signs: the signs team's.
World metres x east, z south; plan points are (x, -z).
"""
import math

from . import kit as K, fronts_kit as F, arena_fitrec as A
from .west_front import Site, Front, awning, sash

G = None
GLASS = "glass_dark"

TAN, TAN_UP, STUCCO = "brick_b19a7a", "brick_a98f6e", "stucco_b7a88c"                     # 949
BEIGE, RUST = "brick_cdbb95", "brick_8a4a34"                                               # 972
SLATE, PALE = "fw_slate_metal", "fw_pale_post_trim"                                        # 950, 966
CASE, RIB, EDGE = "brick_6f5048", "ribbed_dcdedb", "fw_case_edge_metal"                    # 285 Babcock
GRID, SLABS = "trim_concrete_cfc8b8", "trim_concrete_c9c1af"                               # the podium of 277 Babcock
PLAIN = {
    TAN: (177, 154, 122), TAN_UP: (169, 143, 110), STUCCO: (183, 168, 140), "rockface_857d6e": (133, 125, 110),
    BEIGE: (205, 187, 149), RUST: (138, 74, 52),
    SLATE: (47, 55, 64), PALE: (206, 203, 190), "fw_slate_foot_trim": (74, 82, 86),
    CASE: (111, 80, 72), RIB: (220, 222, 219), EDGE: (214, 206, 176),
    GRID: (207, 200, 184), SLABS: (201, 193, 175), "fw_joint_trim": (158, 151, 136), "fw_pattern_trim": (198, 178, 144),
    "fw_roller_white": (226, 226, 220), "fw_roller_line": (170, 171, 167), "fw_wood_post": (126, 82, 56),
    "fw_red_field": (150, 40, 38), "fw_red_door": (150, 34, 36), "fw_black_metal": (40, 42, 46), "fw_canopy_white": (228, 229, 226),
    "fw_rust_lamp_metal": (168, 84, 52), "fw_sconce_metal": (52, 50, 50), "fw_green_stripe": (74, 112, 84), "fw_light_fin": (188, 204, 196),
}
SHOP_HOURS, WORK_HOURS, NIGHT = (16.0, 22.5), (15.8, 19.2), (16.3, 30.5)


def loc(*pts):
    return [(x, -z) for x, z in pts]


def mass(s, ring, top, walls, par=.4, cap="kit_alum", roof="roof_dark", out=None, base=0.0):
    """A plain block. walls: for each edge None (a Front goes there, or a neighbour covers it) or (material, foot). -> its Walls."""
    ws = s.block(ring, top, walls_mat(walls), par=par, out=out, skip=range(len(ring)), roof=roof, cap=cap, base=base)
    for w, spec in zip(ws, walls):
        if spec:
            w.rect(s.m, spec[0], 0, w.L, spec[1], top)
    return ws


def walls_mat(walls):
    return next((q[0] for q in walls if q), "kit_grey")


def edge(ws, x, z):
    """The wall whose middle lies nearest the world point."""
    return min(ws, key=lambda w: math.dist(w.at(w.L / 2), (x, -z)))


def side(s, w, top, gaps=(), tag="", y=0.0, **k):
    """Things for a wall nobody has a picture of (ESTIMATE)."""
    F.bare_wall(s.m, s.ctx, w, F.typical(s.b, w, top, gaps, tag=tag, **k), base=.35)


def up_and_over(s, f, u0, u1, h, mat="fw_roller_white", rows=5, glazed=(2, 3, 4), cols=4, depth=.28, lit=WORK_HOURS, line="fw_roller_line"):
    """A sectional door set back in a bay: rows of panels, some of them glazed."""
    b = f.recess(u0, u1, .012, h, depth, None, mat, floor=GRID)
    dy = h / rows
    for i in range(1, rows):
        b.rect(s.d, line, u0, u1, i * dy - .015, i * dy + .015, .008)
    for i in glazed:                                                        # one strip of glass a row, its bars before it
        b.rect(s.m, GLASS, u0 + .12, u1 - .12, i * dy + .1, (i + 1) * dy - .1, .014)
        if lit and s.r.random() < .7:
            K.glow(s.ctx, b, K.Rect(u0 + .14, u1 - .14, i * dy + .12, (i + 1) * dy - .12), .02, "lit_cool", *lit)
    if glazed:
        for k in range(1, cols):
            u = u0 + (u1 - u0) * k / cols
            b.rect(s.d, mat, u - .04, u + .04, glazed[0] * dy + .1, (glazed[-1] + 1) * dy - .1, .03)
    for a in (u0 + .02, u1 - .1):                                           # the tracks, a handle
        b.box(s.c, "kit_steel", a, a + .08, 0, h, .03, .1, "flr")
    b.box(s.c, "kit_steel", (u0 + u1) / 2 - .12, (u0 + u1) / 2 + .12, .55, .6, .02, .06, "flrtb")
    b.box(s.c, "kit_rubber", u0, u1, 0, .05, .0, .03, "ft")
    return b


def glass_wall(s, w, u0, u1, y0, y1, n, bars=(2.35,), kerb=("fw_sconce_metal", .28, .1), mat="kit_bronze", gaps=(), o=.0, lit=SHOP_HOURS):
    """A sheet of shop glass with its metal, for a front that is glass from corner to corner."""
    g = w.out(o)
    cuts = [u0, *(u for q in gaps for u in (q.u0, q.u1)), u1]                  # in one piece with the door the inside takes it for no window
    for a, z in zip(cuts, cuts[1:]):
        g.rect(s.m, GLASS, a, z, y0, y1)
    K.glow(s.ctx, g, K.Rect(u0 + .05, u1 - .05, max(y0, .3), y1 - .05), .02, "lit_soft", *lit)
    F.lobby_front(s.m, s.ctx, g, [(u0, u1, n)], y0, y1, bars, gaps, mat, kerb=kerb)


# ---- the three garages ---------------------------------------------------------------------------------

def g950(s):
    """One storey: a dark metal band over a row of glazed service doors between pale posts, plain pale wall at the west end;
    the east wing is the shop, glass on two sides under a taller band."""
    top, raw = 5.4, s.raw
    ws = mass(s, raw, top, [None, None, None, ("fw_pale_post_trim", -.2), (SLATE, -.2), ("fw_pale_post_trim", -.2)], cap=SLATE)
    shop, ret, bays = ws[0], ws[1], ws[2]
    f = Front(s, bays, PALE, -.2, 3.7)
    n, a, p = 7, .55, 4.12
    for k in range(n):
        u = a + p * k
        up_and_over(s, f, u, u + p - .5, 3.35, rows=5, glazed=(1, 2, 3, 4), cols=4)
    f.done()
    bays.box(s.m, SLATE, 0, bays.L + .3, 3.7, top + .02, 0, .3, "flrtb")
    for k in range(0, n, 2):
        K.wall_pack(s.c, bays.out(.3), a + p * k + 1.8, 5.0, "kit_white")
        K.glow(s.ctx, bays.out(.3), K.Rect(a + p * k + 1.67, a + p * k + 1.93, 4.94, 5.08), .16, "lit_neutral", *NIGHT)
    F.bare_wall(s.m, s.ctx, bays.part(a + p * n, bays.L), [("door", 2.6, {"mat": "kit_grey"}), ("camera", .6), ("meters", 4.0, {"n": 2})], base=.35)
    # the shop
    q = F.entrance(s.m, s.ctx, shop.out(-.02), shop.L - 3.4, "2", "doors", 0, .95, 2.3, transom=.75, mat="kit_black", lamps=0, pane=False)
    glass_wall(s, shop, 0, shop.L, -.2, 3.4, 7, (2.35,), gaps=(q,), mat="kit_black")
    glass_wall(s, ret, 0, ret.L, -.2, 3.4, 2, (2.35,), mat="kit_black")
    for w, l, r in ((shop, .3, .75), (ret, .75, 0)):
        w.box(s.m, SLATE, -l if w is shop else 0, w.L + (r if w is shop else 0), 3.4, 6.05, -.02, .7, "flrtb")
    for k in range(4):
        K.downlight(s.c, shop, 1.8 + 3.2 * k, .4, 3.4, ctx=s.ctx, on=16.0, off=23.5)
    e = ws[5]
    side(s, e, top - .2, tag="e")
    side(s, ws[4], top - .2, tag="s")
    side(s, ws[3], top - .2, tag="w", door=False)
    s.plant(bays, 9, 6, 1.4, 1.1, top - .4, 6.1)
    s.plant(bays, 24, 8, 1.0, 1.0, top - .4, 6.0)


def g966(s):
    """The same firm's second garage: the dark band in two tones, broad glazed doors between pale posts with dark feet."""
    top = 5.3
    ws = mass(s, s.raw, top, [None, ("fw_pale_post_trim", -.2), (SLATE, -.2), ("fw_pale_post_trim", -.2)], cap=SLATE)
    w = ws[0]
    f = Front(s, w, PALE, -.2, 3.6)
    n = 5                                                                     # ESTIMATE: trees hide all but the two at the west
    p = (w.L - 6.6) / n
    for k in range(n):
        u = 6.3 + p * k
        up_and_over(s, f, u, u + p - .55, 3.3, rows=5, glazed=(1, 2, 3, 4), cols=4)
        w.box(s.d, "fw_slate_foot_trim", u + p - .5, u + p - .05, 0, 1.0, 0, .03, "ft")
    b = f.recess(.6, 5.8, .012, 3.3, .3, None, GLASS, floor=GRID)                            # the counter: ESTIMATE
    q = F.entrance(s.m, s.ctx, b, 4.4, "2", "doors", 0, .92, 2.25, transom=.6, mat="kit_black", lamps=0, pane=False)
    F.lobby_front(s.m, s.ctx, b, [(.6, 5.8, 4)], 0, 3.3, (2.3,), (q,), "kit_black", kerb=("fw_slate_foot_trim", .4, .1))
    K.glow(s.ctx, b, K.Rect(.7, 5.7, .4, 3.2), .02, "lit_soft", *SHOP_HOURS)
    f.done()
    w.box(s.m, SLATE, -.3, w.L + .3, 4.25, top + .02, 0, .34, "flrtb")
    w.box(s.m, "fw_slate_foot_trim", -.3, w.L + .3, 3.6, 4.25, 0, .3, "flrb")
    for u in (3.2, 12.8, 22.0):
        K.wall_pack(s.c, w.out(.34), u, 4.9, "kit_white")
        K.glow(s.ctx, w.out(.34), K.Rect(u - .13, u + .13, 4.84, 4.98), .16, "lit_neutral", *NIGHT)
    for k, q in enumerate(ws[1:]):
        side(s, q, top - .2, tag=str(k), door=k == 1)
    s.plant(w, 10, 5, 1.2, 1.0, top - .4, 6.0)


def g972(s):
    """A tire shop of 1950: a glass corner on the avenue under a beige brick band that goes round it, a brown brick pier at each
    end of the glass; behind it a lower range of service doors between wood posts, a buff brick chimney over the roof."""
    raw, hi, lo = s.raw, 5.55, 5.15
    P = lambda i: raw[i % len(raw)]
    # the wing on the avenue (edges 0-4) and the range behind it (5-11)
    e4, e12 = K.Wall(P(4), P(5)), K.Wall(P(12), P(0))
    cut = (P(5)[0] + (e12.b[0] - e12.a[0]) * 0, P(5)[1])
    t = (P(5)[1] - 0.5 - P(12)[1]) / (P(0)[1] - P(12)[1])
    cut = (P(12)[0] + (P(0)[0] - P(12)[0]) * t, P(5)[1] - .5)                 # where the wing ends on the east side
    ws = mass(s, [P(0), P(1), P(2), P(3), P(4), P(5), cut], hi, [None] * 5 + [(BEIGE, lo - .6), (BEIGE, -.2)], cap="kit_plate", par=.35)
    r = mass(s, [P(5), P(6), P(7), P(8), P(9), P(10), P(11), P(12), cut], lo, [None] + [(BEIGE, -.2)] * 7 + [None], cap="kit_plate", par=.35)
    head = 3.35
    n0, w4 = ws[0], ws[4]
    for w in ws[:5]:
        w.rect(s.m, BEIGE, 0, w.L, head, hi)
    line = [w.a for w in ws[:5]] + [ws[4].b]
    K.sweep(s.m, line, [(0, 0), (.07, 0), (.07, .2), (0, .2)], "kit_plate", hi - .16, tops=True)
    f = Front(s, n0, RUST, -.2, head, 0, 3.4)
    b = f.recess(1.5, 3.4, .012, head, 1.1, RUST, GLASS, floor=GRID)
    door = F.entrance(s.m, s.ctx, b, 2.45, "1", "doors", 0, .95, 2.25, transom=.7, mat="kit_bronze", lamps=0, lit="lit_soft", hours=SHOP_HOURS)
    f.done()
    glass_wall(s, n0, 3.4, n0.L, -.2, head, 5, (2.6,), ("kit_bronze", .4, .06))
    for w in ws[1:4]:
        glass_wall(s, w, 0, w.L, -.2, head, 1, (2.6,), ("kit_bronze", .4, .06))
    glass_wall(s, w4, 0, w4.L - 2.6, -.2, head, 6, (2.6,), ("kit_bronze", .4, .06))
    w4.box(s.m, RUST, w4.L - 2.6, w4.L, -.2, head, 0, .06, "fl")
    for w, us in ((n0, (2.4, 7.0)), (w4, (3.0, 8.0))):
        for u in us:
            K.flood(s.c, w, u, 5.0, .3)
            K.glow(s.ctx, w, K.Rect(u - .13, u + .13, 4.78, 4.95), .4, "lit_soft", 16.3, 24.0)
    # the range of doors
    w = r[0]
    f = Front(s, w, "fw_wood_post", -.2, 3.45)
    f0 = .5
    n = 9
    p = (w.L - 1.2) / n
    for k in range(n):
        u = f0 + p * k
        big = k % 4 == 1                                                      # one door in four is glass from top to bottom
        up_and_over(s, f, u, u + p - .42, 3.3, rows=5, glazed=(0, 1, 2, 3, 4) if big else (3,), cols=5)
    f.done()
    w.rect(s.m, BEIGE, 0, w.L, 3.45, lo)
    w.box(s.m, "kit_plate", 0, w.L + .06, lo - .12, lo + .05, 0, .07, "fb")
    w.box(s.m, RUST, w.L - .75, w.L + .02, -.2, 3.45, 0, .06, "flr")
    for k in range(0, n, 2):
        u = f0 + p * k + p / 2
        K.wall_pack(s.c, w, u, 4.75, "kit_bronze")
        K.glow(s.ctx, w, K.Rect(u - .13, u + .13, 4.69, 4.83), .16, "lit_neutral", *NIGHT)
    s.m.box("brick_c0a878", w.at(6.2, -8.0), w.eu, .75, .75, lo - .4, 8.8, top_mat="roof_dark")
    s.top = max(s.top, 8.8)
    side(s, r[1], lo - .2, tag="w")
    side(s, r[2], lo - .2, tag="s1", door=False)
    side(s, r[4], lo - .2, tag="s2")
    side(s, r[6], lo - .2, tag="s3")
    side(s, ws[6], hi - .3, tag="e1", door=False)
    s.plant(n0, 6, 7, 1.3, 1.0, hi - .4, 6.4)
    s.plant(w, 24, 7, 1.1, 1.1, lo - .4, 5.9)


PLAIN["brick_c0a878"] = (192, 168, 120)


# ---- 949 ------------------------------------------------------------------------------------------------

def g949(s):
    """Tan brick: one storey on the avenue with black windows, a stucco corner and a stone entry; behind it the two storeys of the
    stages, patterned brick over a stone band."""
    raw, hi, lo = s.raw, 8.5, 4.55
    P = lambda i: raw[i % len(raw)]
    e, w1 = K.Wall(P(3), P(4)), K.Wall(P(1), P(2))
    cut = e.at(15.2)                                                          # z -203.7, where the second storey starts (LiDAR)
    back = mass(s, [P(5), P(0), P(1), cut, P(4)], hi, [(TAN, -.2), (TAN, -.2), (TAN, lo - .5), None, (TAN, -.2)], cap="kit_alum", par=.45, out=[.05, .3, .3, .3, .3])
    front = mass(s, [P(1), P(2), P(3), cut], lo, [(TAN, -.2), None, None, None], cap="kit_alum", par=.4, out=[.1, .3, .3, 0])
    ave, east = front[1], front[2]
    # -- the avenue: from the west a stone entry, brick under a metal eave, the stucco corner
    f = Front(s, ave, "rockface_857d6e", -.2, 3.05, 0, 4.9)
    b = f.recess(1.3, 3.6, .012, 2.75, .9, None, GLASS, floor=GRID)
    F.entrance(s.m, s.ctx, b, 2.45, "2", "doors", 0, .92, 2.2, transom=.4, mat="kit_black", lamps=0, hours=(16.0, 26.0))
    f.done()
    ave.rect(s.m, TAN, 0, 4.9, 3.05, lo)
    ave.box(s.m, "fw_red_field", .1, 4.8, 3.05, 3.95, 0, .16, "flrtb")          # the blank red fascia
    ave.box(s.m, "fw_black_metal", .3, 4.6, 4.0, 5.3, .05, .3, "flrtb")         # the frame of the letter board, blank
    ave.rect(s.d, "kit_plate", .42, 4.48, 4.12, 5.18, .306)
    for u in (1.2, 2.45, 3.7):
        K.gooseneck(s.c, ave, u, 4.05, reach=.6)
    ave.rect(s.m, TAN, 4.9, ave.L - 3.1, -.2, lo)
    slope = ave.out(.75).lean(-.55, 3.35)
    K.seams(s.m, slope, K.Rect(4.9, ave.L - 3.1, 3.35, 4.62), "fw_black_metal", .45, effort=0)
    ave.rect(s.m, "fw_black_metal", 4.9, ave.L - 3.1, 3.2, 3.35, .75)
    for u, fl in ((4.9, 1), (ave.L - 3.1, -1)):
        q = [(u, 3.2, 0), (u, 3.2, .75), (u, 3.35, .75), (u, 4.62, .05), (u, 4.62, 0)]
        ave.face(s.m, "fw_black_metal", q if fl > 0 else q[::-1])
    ave.face(s.d, "kit_grey", [(4.9, 3.2, 0), (ave.L - 3.1, 3.2, 0), (ave.L - 3.1, 3.2, .75), (4.9, 3.2, .75)])
    ave.rect(s.m, "fw_red_field", 6.3, 9.6, .9, 2.8, .012)                       # a painted panel, its lettering left out
    F.bare_wall(s.m, s.ctx, ave, [("bell", 5.3, {}), ("tap", 10.4)], gaps=[K.Rect(6.3, 9.6, .9, 2.8)], base=0)
    f = Front(s, ave, STUCCO, -.2, lo + .55, ave.L - 3.1, ave.L)
    f.win(ave.L - 2.6, ave.L - .6, .75, 2.75, (.5,), (.3,), "kit_black", .14, lit="shop")
    f.done()
    # -- Harry Agganis Way, from the corner north
    f = Front(s, east, STUCCO, -.2, lo + .55, 0, 3.6)
    f.win(1.0, 3.0, .75, 2.75, (.5,), (.3,), "kit_black", .14, lit="shop")
    f.done()
    for w, a, z in ((ave, ave.L - 3.1, ave.L), (east, 0, 3.6)):
        w.box(s.m, "kit_alum", a, z, lo + .5, lo + .62, -.3, .04, "fbt")
        K.Wall(w.at(z, -.3), w.at(a, -.3)).rect(s.m, STUCCO, 0, z - a, lo - .4, lo + .55)
    east.box(s.m, "kit_alum", -1.1, 3.5, 3.12, 3.24, 0, 1.1, "flrtb")              # the thin steel canopy round the corner
    ave.box(s.m, "kit_alum", ave.L - 3.0, ave.L, 3.12, 3.24, 0, 1.1, "fltb")
    f = Front(s, east, TAN, -.2, lo, 3.6, 15.2)
    wins = [(4.4, 6.3), (9.4, 12.1), (12.7, 14.7)]
    for a, z in wins:
        f.win(a, z, .35, 2.7, (.5,) if z - a < 2.3 else (.33, .67), (.3,), "kit_black", .16, lit="shop")
    b = f.recess(7.3, 8.5, .012, 2.7, .16, None, GLASS, floor=GRID)
    F.entrance(s.m, s.ctx, b, 7.9, "1", "doors", 0, .95, 2.15, transom=.4, mat="kit_black", lamps=0, hours=SHOP_HOURS)
    f.done()
    for a, z in wins + [(7.3, 8.5)]:
        K.head(s.c, east, K.Rect(a, z, .3, 2.7), "soldier", TAN_UP, h=.25, d=.02)
    for u in (6.8, 8.95):
        K.wall_pack(s.c, east, u, 3.35, "kit_black")
        K.glow(s.ctx, east, K.Rect(u - .13, u + .13, 3.29, 3.43), .16, "lit_soft", *NIGHT)
    east.box(s.m, "kit_alum", 3.6, 15.2, lo - .06, lo + .06, 0, .05, "fb")
    # -- the stages
    q = back[3]                                                                # over the low roof
    q.rect(s.m, TAN, 0, q.L, lo - .5, hi)
    tall = K.Wall(east.at(15.2), back[4].a)
    f = Front(s, tall, TAN, -.2, hi)
    f.recess(tall.L - 9.0, tall.L - 7.0, .012, 2.5, .3, None, "kit_grey", floor=GRID)
    f.done()
    F.bare_wall(s.m, s.ctx, tall.out(-.28), [("door", tall.L - 8.0, {"wide": .92, "leaves": 2, "lamp": False})])
    F.bare_wall(s.m, s.ctx, tall, [("lamp", tall.L - 8.0, {"y": 3.0}), ("door", 6.0, {}), ("cabinet", 1.6), ("pipe", 13.0, {"top": 4.6, "hopper": False}),
                                   ("fire", 17.0), ("bell", 17.0), ("lamp", 19.0, {"y": 3.2}), ("louvre", 24.0, {"y0": 2.6, "wide": 1.2})],
                gaps=[K.Rect(tall.L - 9.0, tall.L - 7.0, 0, 2.5)], base=.3)
    tall.box(s.m, "fw_joint_trim", 0, tall.L + .06, 4.6, 4.82, 0, .07, "fbt")      # the stone band
    n = 6
    for k in range(n):                                                          # panels of laid patterns between flat piers
        a, z = tall.L * k / n + .5, tall.L * (k + 1) / n - .5
        K.frame(s.d, tall, TAN_UP, K.Rect(a, z, 5.2, 7.7), K.Rect(a + .28, z - .28, 5.48, 7.42), .03, returns="")
        c = (a + z) / 2
        tall.shape(s.d, "fw_pattern_trim", [(c - .45, 6.45), (c, 5.95), (c + .45, 6.45), (c, 6.95)], .02)
        for t in (-1, 1):
            tall.rect(s.d, "fw_pattern_trim", c + t * 1.35 - .14, c + t * 1.35 + .14, 6.31, 6.59, .02)
    side(s, back[4], hi - .4, tag="n")
    side(s, back[0], hi - .4, tag="w", door=False)
    side(s, front[0], lo - .3, tag="w1", door=False)
    s.plant(ave, 5, 5, 1.2, 1.0, lo - .4, 6.0)
    s.plant(ave, 9.6, 8, 1.5, 1.0, lo - .4, 6.2)
    s.plant(ave, 8.5, 33, 1.6, 1.2, hi - .4, 9.6)


# ---- the Case building ------------------------------------------------------------------------------------

def case(s):
    """Dark brick with the upper half in white ribbed metal: the ice hall (8.6 m), a gymnasium over the pool (18.4), a hall with
    the entrance (16.2) between a brick tower (21.1) and the podium of 277; a second tower at the south-east."""
    raw = s.raw
    P = lambda i: raw[i % len(raw)]
    bab, es = K.Wall(P(11), P(12)), K.Wall(P(3), P(4))                           # Babcock Street from the north; the east side
    wz = lambda z: bab.at((-P(11)[1] + z) * 0 + (z - -P(11)[1]) / ((-P(12)[1]) - (-P(11)[1])) * bab.L)
    ez = lambda z: es.at((z - -P(3)[1]) / (-P(4)[1] + P(3)[1]) * es.L)
    wd, ed = wz(-464.0), ez(-454.8)
    t0, t1 = wz(-426.0), wz(-421.4)
    away = lambda p, d: (p[0] + bab.n[0] * -d, p[1] + bab.n[1] * -d)
    t2, t3 = away(t1, 7.0), away(t0, 7.0)
    south, corner = P(0), (-1057.4, 419.0)
    h0, h1 = (-1088.45, 413.45), (-1058.9, 408.75)                             # beside the podium of 277, a hand's breadth free
    halls = 16.2
    # masses, each edge down to what stands before it
    ice = mass(s, [P(4), P(5), P(6), P(7), P(8), P(9), P(10), P(11), wd, ed], 8.6, [(CASE, -.2)] * 7 + [None, None, (CASE, -.2)], cap=EDGE, par=.3)
    gym = mass(s, [ed, wd, t0, t3, t2, corner, south, P(1), (-1035.1, 420.6), ez(-419.6)], 18.4,
               [(RIB, 8.2), None, None, None, (RIB, 12.0), (RIB, 12.0), (CASE, -.2), None, None, (CASE, -.2)], cap=EDGE, par=.35)
    tower = mass(s, [t0, t1, t2, t3], 21.1, [(CASE, -.2), (CASE, -.2), (CASE, 17), (CASE, 17)], cap="kit_alum", par=.4, out=[.34, .3, .1, .3])
    hall = mass(s, [t1, h0, h1, P(13), corner], halls, [None, (CASE, -.2), (CASE, -.2), (CASE, 12), None], cap="kit_alum", par=.35, out=[.3, 0, .1, .1, 0])
    low = mass(s, [P(13), P(14), P(15), south, corner], 12.9, [(CASE, -.2), (CASE, -.2), (CASE, -.2), None, None], cap="kit_alum", par=.35)
    mass(s, [P(2), P(3), ez(-419.6), (-1035.1, 420.6), P(1)], 21.3, [(CASE, -.2), (CASE, -.2), (CASE, 17), (CASE, 17), (CASE, -.2)], cap="kit_alum", par=.4)
    # -- the metal over the brick, on Babcock Street and the east side
    for w in (gym[1], gym[9]):
        w.rect(s.m, CASE, 0, w.L, -.2, 8.2)
        w.box(s.m, RIB, 0, w.L, 8.2, 18.1, 0, .12, "flrb")
        w.box(s.m, EDGE, -.02, w.L + .02, 18.05, 18.45, 0, .2, "flrbt")
        w.box(s.d, "fw_roller_line", 0, w.L, 8.12, 8.24, 0, .15, "fb")
    # -- the entrance: a hall of brick, its lower wall a hand behind the upper, white canopy, doors in glass
    w = hall[0]
    up, L = 8.3, w.L
    w.rect(s.m, CASE, 0, L - 1.1, up, halls)
    w.rect(s.m, CASE, L - 1.1, L, 10.6, halls)
    f = Front(s, w.out(-.5), CASE, -.2, up)
    deep = 1.6
    b = f.recess(.5, L - 1.5, .012, 4.55, deep, None, GLASS, floor=GRID)
    f.done()
    w.face(s.m, CASE, [(0, up, -.5), (L - 1.1, up, -.5), (L - 1.1, up, 0), (0, up, 0)])
    w.box(s.m, CASE, L - 1.2, L, -.2, 10.6, -.5, .7, "flrt")                          # the pier next to the podium
    w.box(s.d, "kit_alum", L - 1.24, L + .02, 10.6, 10.7, -.5, .74, "flrt")
    span = L - 2.0
    q = F.entrance(s.m, s.ctx, b, .5 + span / 2, "s22s", "doors", 0, .95, 2.25, transom=.9, side=.55, mat="kit_alum", lamps=0, pane=False)
    F.lobby_front(s.m, s.ctx, b, [(.5, .5 + span, 5)], 0, 4.55, (3.3,), (q,), "kit_alum")
    K.glow(s.ctx, b, K.Rect(.6, .4 + span, .1, 4.45), .02, "lit_soft", 15.5, 26.0)
    # the canopy goes on before the tower's foot; its face leans in at the bottom
    line = K.Wall(tower[0].at(tower[0].L - 2.6, .02), w.at(L - 1.2, .0))
    c = K.Wall(line.a, line.b, tops=True)
    c.bracket(s.m, "fw_canopy_white", [(0, 4.62), (3.6, 4.62), (4.0, 5.32), (0, 5.32)], 0, c.L)
    K.lamp_grid(s.c, c, .5, c.L - .5, .5, 3.4, 4.616, 6, ctx=s.ctx, r=.09)
    s.ctx.record(G.oriented([c.at(0), c.at(c.L), c.at(c.L, 4.0), c.at(0, 4.0)], True), 4.6, 5.32)
    for u in (3.0, 5.6):                                                            # two upright boxes of light on the brick
        w.box(s.m, "fw_light_fin", u - .16, u + .16, 10.4, 13.2, 0, .5, "flrtb")
        K.glow(s.ctx, w, K.Rect(u - .14, u + .14, 10.45, 13.15), .52, "lit_cool", 16.5, 25.0)
    # -- along Babcock Street
    foot = K.Wall(ice[7].a, gym[1].b)
    g = gym[1]
    F.bare_wall(s.m, s.ctx, g, [("door", g.L - 9.0, {"mat": "fw_red_door", "leaves": 2, "wide": .92}), ("lamp", g.L - 20.0, {"y": 4.2}), ("lamp", g.L - 32.0, {"y": 4.2}),
                                ("camera", g.L - 2.0, {"y": 4.4}), ("fire", g.L - 4.5), ("bell", g.L - 4.5), ("pipe", 1.0, {"top": 8.0}), ("louvre", g.L - 14.5, {"y0": 5.2, "wide": 1.8, "high": 1.1})])
    i = ice[7]
    i.rect(s.m, CASE, 0, i.L, -.2, 8.6)
    F.bare_wall(s.m, s.ctx, i, F.typical(s.b, i, 8.3, tag="ice"))                    # ESTIMATE
    for k, (q, top) in enumerate(((ice[9], 8.3), (gym[9], 8.0), (ice[1 + 1], 8.3), (ice[6], 8.3), (low[2], 12.5))):
        side(s, q, top, tag=f"s{k}")                                                # north and east: seen in no photograph
    for x, z, hu, hd, y0, y1 in ((-1066, -445, 3.4, 2.0, 18.0, 19.6), (-1048, -440, 2.2, 2.2, 18.0, 19.5), (-1050, -475, 3.0, 1.6, 8.3, 9.9), (-1073, -418.5, 2.6, 1.4, 15.8, 19.2)):
        s.m.box("mech", (x, -z), bab.eu, hu, hd, y0, y1, top_mat="mech")
    s.top = max(s.top, 21.3)


BUILD = {
    "way/29827118": (g950, "retail"), "way/29941560": (g966, "retail"), "way/29904687": (g972, "retail"),
    "way/408045401": (g949, "retail"), "way/29904697": (case, "office"),
}
IDS = frozenset(BUILD)
# m: the floors and the underside of the roof, for the insides (tools/interiors/_facade.py); the map's storeys are the old mistake
FLOORS = {"way/29827118": (0.0, 4.95), "way/29941560": (0.0, 4.85), "way/29904687": (0.0, 4.75), "way/408045401": (0.0, 4.1, 8.0)}


def build(mesh, b, ctx, rng, vols):
    """LANDMARK_FN: one building, all three tiers. -> its top."""
    fn, use = BUILD[b.ref]
    s = Site(mesh, b, ctx, vols, use)
    fn(s)
    if b.ref in FLOORS:
        vols[0].floors_at = FLOORS[b.ref]
    return s.top


# ---- walls other modules build -----------------------------------------------------------------------------

ARENA, FITREC, RICH, GARAGE = "way/102384832", "way/102385045", "way/29680668", "way/1026274040"


def rich(mesh, b, ctx, vols, top):
    """277 Babcock Street towards the street. Seen: under the tower a wall of square concrete slabs, four rows of them, and over it a
    band of small rounded openings with bluish glass under a white edge; no pink ribs come down to the pavement. The street
    falls 1.5 m along it, the game's does not: the heights are fitted to the storeys (ESTIMATE)."""
    ring = G.offset_ring(vols[0].rings[0], .3)
    w = K.Wall(ring[1], ring[2])
    m, d, c, o = mesh, mesh.detail, mesh.close, .36
    y0, y1, y2, y3 = 3.72, 6.96, 7.3, 7.84                                    # slabs; openings; lip; cap, at the storey's floor
    K.clear_lit(ctx, w, K.Rect(0, w.L, -.2, y3))
    f = w.out(o)
    f.rect(m, SLABS, 0, w.L, -.2, y0)
    f.rect(m, GLASS, 0, w.L, y0, y1, -.12)
    f.box(m, GRID, 0, w.L, y1, y2, -.12, 0, "fb")
    f.box(m, "fw_canopy_white", 0, w.L, y2, y3, -.36, .16, "flrbt")
    for a in (0, w.L):                                                        # its two ends
        q = K.Wall(w.at(a), w.at(a, o)) if a else K.Wall(w.at(a, o), w.at(a))
        q.rect(m, SLABS, 0, q.L, -.2, y3)
    rows, cols = 5, round(w.L / 1.02)
    h, p = (y1 - y0) / rows, w.L / cols
    for k in range(cols + 1):
        u = min(max(p * k, .06), w.L - .06)
        f.rect(m, GRID, u - .1, u + .1, y0, y1, 0)
        f.box(c, GRID, u - .1, u + .1, y0, y1, -.12, 0, "lr")
    for j in range(rows + 1):
        y = y0 + h * j
        f.rect(m, GRID, 0, w.L, max(y0 - .02, y - .08), min(y1 + .02, y + .08), .002)
        f.box(c, GRID, 0, w.L, y - .08, y + .08, -.12, .002, "tb")
    for u0, u1, on, off in ((3.0, 11.0, 16.0, 26.0), (18.4, 24.4, 15.8, 23.0), (33.6, 41.8, 16.2, 25.0)):
        K.glow(ctx, f, K.Rect(u0, u1, y0 + .1, y1 - .1), -.1, "lit_soft", on, off)
    n = round(w.L / 1.5)
    for k in range(1, n):
        u = w.L * k / n
        f.rect(d, "fw_joint_trim", u - .02, u + .02, 0, y0 - .1, .006)
    for j in range(1, 4):
        f.rect(d, "fw_joint_trim", 0, w.L, (y0 - .1) * j / 4 - .02, (y0 - .1) * j / 4 + .02, .007)
    at = w.L * 5 / n                                                          # near its northern end, where the photograph is
    F.bare_wall(mesh, ctx, f, [("door", at + .75, {"mat": "kit_grey"}), ("lamp", 15.0, {"y": 3.0}), ("lamp", 28.0, {"y": 3.0}), ("lamp", 41.0, {"y": 3.0}),
                               ("camera", 2.0, {"y": 3.3}), ("louvre", 22.6, {"y0": 1.9, "wide": 1.3, "high": .8}), ("fire", 31.0), ("tap", 36.0)])


def arena(mesh, b, ctx):
    """Harry Agganis Way. Seen: beside the avenue's wing a strip of pale metal from the base to the top, under it an entrance in
    the precast below a thin canopy; north of it seven blind squares in the brick with bare poles between them over a row of
    broad windows; tall dark lamps with a rust-coloured head on the precast."""
    ring = A.shell(b, ctx.frame)
    nw, sw = ring[A.nearest(ring, (-873.5, -308.6))], ring[A.nearest(ring, (-891.4, -199.6))]
    WW = lambda z: A.on_line(sw, nw, z)
    c, e, f, g, w0 = (WW(z) for z in (-281.0, -241.0, -236.0, -223.0, -208.9))
    m, d = mesh, mesh.detail
    # -- the metal strip and its entrance
    w = A.W(e, f)
    t = w.out(.17)
    t.rect(m, A.ALU, 0, w.L, 5.12, 14.7)
    for s0, s1 in ((w.a, None), (None, w.b)):
        q = K.Wall(w.at(0, .17), w.at(0)) if s1 is None else K.Wall(w.at(w.L), w.at(w.L, .17))
        q = K.Wall(q.b, q.a) if (q.n[0] * w.eu[0] + q.n[1] * w.eu[1]) * (-1 if s1 is None else 1) < 0 else q
        q.rect(m, A.ALU, 0, q.L, 5.12, 14.7)
    for k in range(1, 12):
        y = 5.12 + 9.58 * k / 12
        t.rect(d, A.LINE, 0, w.L, y - .015, y + .015, .006)
    base = w.out(.12)
    base.rect(m, "af_dark_glass", .35, w.L - .35, 0, 3.55)
    q = F.entrance(mesh, ctx, base, w.L / 2, "2", "doors", 0, .95, 2.3, transom=.5, mat="kit_alum", glass="af_dark_glass", lamps=0, pane=False)
    F.lobby_front(mesh, ctx, base, [(.35, w.L - .35, 4)], 0, 3.55, (1.2, 2.35), (q,), "kit_alum")
    K.glow(ctx, base, K.Rect(.45, w.L - .45, .1, 3.45), .02, "lit_soft", 16.0, 24.5)
    K.canopy(mesh, K.Wall(w.a, w.b, tops=True), -1.2, w.L + 1.2, 3.75, 1.9, .14, A.TAUPE, "kit_alum", lamps=4, ctx=ctx, small=mesh.close)
    # -- the seven squares, the poles, the windows under them
    w = A.W(c, e)
    b1 = w.out(.1)
    step = 4.35
    at = [2.9 + step * k for k in range(7)]
    wins = [K.Rect(u - 1.45, u + 1.45, .9, 3.6) for u in at]
    took = []
    here = lambda mat, pts: mat == A.JOINT and K.on(w, pts)[1] - K.on(w, pts)[0] > 20 and K.on(w, pts)[3] < 5
    K.take(mesh, ctx, here, "detail", lambda mm, mat, pts, uvs: took.append(1))
    if K.cut(mesh, ctx, b1, wins, deep=.04):
        for u in at:
            A.low_window(mesh, ctx, w, u, .9, 3.6, 1.45, on=A.DIM)
    A.base_joints(d, w, 0, w.L, 0, 4.95, .1, wins)
    for u in at:
        for half, y0, y1, mat, o in ((1.5, 6.15, 9.75, A.SOLDIER, .012), (1.12, 6.55, 9.35, A.BRICK, .02), (.72, 6.95, 8.95, A.BASE, .03)):
            w.rect(m if mat == A.BASE else d, mat, u - half, u + half, y0, y1, o)
        K.frame(mesh.close, w, A.SOLDIER, K.Rect(u - 1.5, u + 1.5, 6.15, 9.75), K.Rect(u - 1.36, u + 1.36, 6.29, 9.61), .06, returns="io")
    for k in range(8):
        A.pole(mesh, w, at[0] - step / 2 + step * k, None, 6.3, 12.8, strip=False)
    # -- lamps, boxes, plates on the precast
    for w, us in ((w, (at[-1] + 3.2, w.L - 1.6)), (A.W(f, g), (2.2, 8.2)), (A.W(g, w0), (2.4, 11.0))):
        for u in us:
            sconce(mesh, ctx, w.out(.1), u)
    w = A.W(f, g).out(.1)
    F.bare_wall(mesh, ctx, w, [("door", 5.2, {"mat": "af_taupe_metal"}), ("fire", 1.2), ("bell", 1.2), ("cabinet", 3.4, {"wide": .5}), ("camera", 11.0, {"y": 4.2})])
    w.box(mesh.close, "kit_plate", .4, .8, 2.0, 2.5, 0, .02, "flrtb")


def sconce(mesh, ctx, w, u, y0=2.35, y1=4.0):
    """A tall box of dark metal with a rust-coloured head, light washing down from it."""
    w.box(mesh.detail, "fw_sconce_metal", u - .13, u + .13, y0, y1 - .3, 0, .22, "flrb")
    w.box(mesh.detail, "fw_rust_lamp_metal", u - .15, u + .15, y1 - .3, y1, 0, .26, "flrtb")
    K.glow(ctx, w, K.Rect(u - .1, u + .1, y0 + .1, y1 - .5), .235, "lit_soft", 16.2, 30.4)


def fitrec(mesh, b, ctx):
    """Buick Street and the north. Seen, at the corner of the avenue: slim white louvred lamps upright on the tan base. The rest is
    seen in no photograph: the same lamps, vents and cameras, ESTIMATE. Nothing touches the ground: the street there is to be
    lowered, and where the doors are is NOT RESOLVED."""
    ring = A.shell(b, ctx.frame)
    P = lambda x, z: ring[A.nearest(ring, (x, z))]
    se, be, n1, n2, ne, nm, p1, p2 = (P(*q) for q in ((-686.0, -153.1), (-680.3, -187.5), (-685.4, -193.4), (-679.5, -192.4), (-676.4, -211.5), (-746.7, -223.1), (-742.3, -249.5), (-775.8, -255.1)))
    for p, q, us, vents, o in ((se, be, (3.0, 12.0, 21.0, 30.0), (16.5, 25.5), .1), (n2, ne, (4.5, 14.5), (9.5,), .1),
                               (ne, nm, (4.0, 16.0, 28.0, 40.0, 52.0, 64.0), (10.0, 22.0, 34.0, 58.0), .1), (nm, p1, (6.0, 20.0), (13.0,), 0), (p1, p2, (6.0, 28.0), (17.0,), 0)):
        w = A.W(p, q).out(o)
        for u in us:
            if u < w.L - 1:
                slim_lamp(mesh, ctx, w, u)
        F.bare_wall(mesh, ctx, w, [("louvre", u, {"y0": 3.0, "wide": 1.8, "high": 1.0}) for u in vents if u < w.L - 1.2] + [("camera", w.L - 1.0, {"y": 4.3})])
        up = w.out(-o)
        for u in vents:                                                       # overflow mouths under the coping
            if u < w.L - 1.2:
                up.box(mesh.detail, "kit_lead", u + 2.0, u + 2.35, 9.2, 9.4, 0, .16, "flrb")


def slim_lamp(mesh, ctx, w, u):
    w.box(mesh.detail, "kit_white", u - .12, u + .12, 2.3, 3.5, 0, .16, "flrtb")
    for k in range(5):
        w.rect(mesh.close, "kit_steel", u - .1, u + .1, 2.4 + .2 * k, 2.46 + .2 * k, .166)
    K.glow(ctx, w, K.Rect(u - .1, u + .1, 2.4, 3.4), .17, "lit_soft", 16.2, 30.4)


def garage(mesh, b, ctx, vols, top):
    """The field's garage: brick with limestone trim (read, a precaster's project page); seen in no photograph. The bays the
    generator paints get stone sills and heads, wires and a strip light close by, lamps and pipes stand between them: all ESTIMATE. No gate: which drive leads in is NOT RESOLVED."""
    for f in K.painted(mesh, ctx):
        w, st = f.w, f.storeys[0]
        if w.L < 20:
            continue
        n, h = round(st.uv[1] - st.uv[0]), st.y1 - st.y0                     # the dark strip painted in every bay (B_GARAGE)
        p = w.L / n
        wins = [K.Rect(p * (k + 10 / 128), p * (k + 118 / 128), st.y1 - h * 44 / 64, st.y1 - h * 18 / 64) for k in range(n)]
        for o in wins:
            for y0, y1, d, face in ((o.y0 - .16, o.y0, .07, "t"), (o.y1, o.y1 + .2, .06, "b")):
                w.rect(mesh.detail, GRID, o.u0 - .12, o.u1 + .12, y0, y1, d)
                w.box(mesh.close, GRID, o.u0 - .12, o.u1 + .12, y0, y1, 0, d, "lr" + face)
            K.garage_bay(mesh.close, w, o, ctx=ctx, cables=3, effort=1)
        mids = [(p.u1 + q.u0) / 2 for p, q in zip(wins, wins[1:])]
        items = [("lamp", u, {"y": 2.75}) for u in mids[1::3]] + [("pipe", u, {"top": 3.1, "hopper": False}) for u in mids[2::6]]
        F.bare_wall(mesh, ctx, w, items)


def b1039(mesh, b, ctx, vols, top):
    """The low shop beside 1041. Seen (2023): its fascia is ribbed off-white metal with one broad green stripe, the piers and the
    foot of the glass are rubble stone."""
    raw = vols[0].rings[0]
    w = K.Wall(raw[0], raw[1])
    w = K.Wall(w.at(0, .3), w.at(15.4, .3))
    L, f = w.L, w.out(.29)
    f.rect(mesh, RIB, .1, L - .1, 3.47, 4.93)
    f.box(mesh, "fw_green_stripe", .1, L - .1, 3.95, 4.4, 0, .02, "fb")
    for u0, u1 in ((0, .8), (L / 2 - .35, L / 2 + .35), (L - .8, L)):
        w.box(mesh, "rockface_857d6e", u0, u1, -.2, 3.42, 0, .1, "flr")
        w.box(mesh.detail, "fw_joint_trim", u0 - .02, u1 + .02, 3.34, 3.44, 0, .14, "flrb")
    for u in (L * .25, L * .75):
        F.can_lamps(mesh, ctx, w, [(u, .2)], 3.45, mat="kit_black")


def b1030(mesh, b, ctx, vols, top):
    """Seen (2025): beside the glass, next to 1028, a way up in a pale classical surround, its door black; over the glass a white
    metal fascia held by bolts; a moulding at the foot of the big window; an alarm, a camera."""
    raw = G.offset_ring_var(vols[0].rings[0], [.3, .04, .3, .1])
    w, P = K.Wall(raw[2], raw[3]), "wf_1030_plaster"
    w.box(mesh, P, .1, 1.62, -.1, 3.05, -.28, .03, "flrt")
    q = w.out(.03)
    r = K.door(mesh.close, q, .86, .0, .88, 2.2, 1, "flush", "kit_black", "kit_black", handle="pull", kick=False, closed_by=True, far=mesh.detail)
    for u in (r.u0 - .13, r.u1 + .13):
        q.box(mesh.detail, "wf_1032_plaster", u - .1, u + .1, 0, 2.62, 0, .07, "flr")
        q.box(mesh.close, "wf_1032_plaster", u - .13, u + .13, 2.45, 2.62, 0, .1, "flrb")
    q.rect(mesh.detail, "wf_1032_plaster", r.u0, r.u1, r.y1, 2.62, .012)
    K.sweep(mesh.close, q.returns(.12, 1.6, .02), K.shop_cornice_profile(.24, .2), "wf_1032_plaster", 2.62)
    q.box(mesh.detail, "wf_1032_plaster", .12, 1.6, 2.62, 2.84, 0, .12, "flrb")
    w.box(mesh.detail, P, 0, w.L, 4.62, 4.84, 0, .1, "fbt")
    w.box(mesh.detail, P, .8, w.L - .8, 8.0, 8.16, 0, .07, "fb")
    for k in range(7):                                                       # the bolts of the fascia
        for y in (3.45, 4.1):
            K.disc(mesh.close, w, 1.15 + (w.L - 2.3) * k / 6, y, .146, .022, "kit_steel", 6)
    K.alarm_bell(mesh.close, w, .4, 3.7, "kit_red", .1)
    K.camera(mesh.close, w, .72, 3.45, "kit_white")
    p = (w.L - 1.4) / 5                                                      # the pale foot of the glass, up to its door
    for u0, u1 in ((1.64, .66 + 2 * p), (.74 + 3 * p, w.L - .7)):
        w.box(mesh.detail, "kit_white", u0, u1, -.1, .32, -.05, .02, "ftlr")


def b1032(mesh, b, ctx, vols, top):
    """Seen (2018, 2025): the same pale plaster without a moulding; two lamps over the dark fascia. The long side towards the lane
    was seen in no photograph: ESTIMATE."""
    fr = K.Wall(*(G.offset_ring_var(vols[0].rings[0], [0, 0, 0, 1.2])[k] for k in (3, 0)))
    w = K.Wall(fr.at(0, .3), fr.at(fr.L, .3))
    for u in (w.L * .32, w.L * .68):
        K.gooseneck(mesh.close, w, u, 4.45, reach=.55)
        K.glow(ctx, w, K.Rect(u - .16, u + .16, 4.2, 4.34), .55, "lit_soft", 16.3, 24.0)
    w.box(mesh.detail, "kit_steel", 0, w.L, 8.72, 8.84, 0, .06, "fb")
    e = K.Wall(fr.at(fr.L, .1), fr.at(fr.L, -41.1))
    if e.n[0] * fr.eu[0] + e.n[1] * fr.eu[1] < 0:
        e = K.Wall(e.b, e.a)
    e = e.out(.1)
    F.bare_wall(mesh, ctx, e, F.typical(b, e, 8.4), base=.35)


DRESS = {"way/109337434": b1039, "way/1119478976": b1030, "way/1119478975": b1032,
         ARENA: lambda m, b, c, v, t: arena(m, b, c), FITREC: lambda m, b, c, v, t: fitrec(m, b, c), RICH: rich, GARAGE: garage}
BUILDINGS = IDS | set(DRESS)


def finish(mesh, b, ctx, vols, top):
    if b.ref in DRESS:
        DRESS[b.ref](mesh, b, ctx, vols, top)
