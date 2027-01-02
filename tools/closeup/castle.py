"""The Castle, 225 Bay State Road (1915; opened again in 2018), and the glass room of that year on its river side.

Built from the architect's plans and elevations in the filing with the Boston Landmarks Commission of 13 December
2016, which the city's roof outlines agree with. The outline on the map is the plot's edge on the river side: the
front of the glass room and its patio, not the house, whose wall stands 5.8 to 8 m behind it. Sources, estimates and
what is open: refs/survey/realism/cas-castle-722.md. Heights: 0 is the pavement of Granby Street; the real ground
falls some 2.4 m from the garden to the back, the game's is level.

Coordinates as in kit.py (plan points: x east, y north). No lettering or arms on anything.
"""
import math

from . import kit as K
from .bay_state import Site, light, bars

G = None

CASTLE, ROOM = "way/29887049", "way/1563657701"
BUILDINGS = {CASTLE, ROOM}
PLAIN = {
    "castle_slate": (126, 135, 127), "castle_metal_roof": (85, 87, 90), "castle_oak_door": (138, 74, 43), "castle_dark_frame": (62, 58, 52),
    "castle_sash_paint": (96, 92, 82), "castle_paving": (176, 170, 158), "castle_clad_stone": (190, 178, 152), "castle_clad_door": (168, 157, 134), "castle_party_brick": (142, 88, 68),
    "castle_earth_grass": (112, 128, 78),
}
STONE, TRIM, SLATE, FRAME = "sandstone", "sand_trim", "castle_slate", "castle_dark_frame"
L1, L2, EAVES, RIDGE = 2.45, 6.5, 10.1, 15.2
GARDEN = 1.43
R = K.Rect


# ---- pieces --------------------------------------------------------------------------------------

def wall(t, w, poly, holes=(), mat=STONE):
    """A wall of any outline (u, y) with openings, on the main mesh."""
    rings = [K._ccw(list(poly))] + [K._ccw(K.outline(h) if isinstance(h, R) else list(h)) for h in holes]
    K._block(t.mesh.prim(mat), lambda p: w.P(p[0], p[1]), (w.n[0], 0.0, -w.n[1]), rings)


def plain(w, y0, y1):
    return [(0, y0), (w.L, y0), (w.L, y1), (0, y1)]


def lights(t, w, r, n, floor, kind="round", transom=None, sill=True, hood=True, lead=True):
    """A stone window: n lights under small arched heads between mullions, set back in the wall, with sill, label and
    leaded panes. Returns its hole for wall()."""
    deep = .22
    K.recess(t.mesh, w, r, deep, STONE, "glass_dark", floor=TRIM)
    W = r.w / n
    rise = 0 if kind is None else W * (.42 if kind == "round" else .5)
    for k in range(1, n):
        w.box(t.mesh, TRIM, r.u0 + W * k - .07, r.u0 + W * k + .07, r.y0, r.y1, -deep, -.06, "f")
        w.box(t.far, TRIM, r.u0 + W * k - .07, r.u0 + W * k + .07, r.y0, r.y1, -deep, -.06, "lr")
    if transom:
        w.box(t.mesh, TRIM, r.u0, r.u1, transom - .07, transom + .07, -deep, -.07, "f")
        w.box(t.far, TRIM, r.u0, r.u1, transom - .07, transom + .07, -deep, -.07, "tb")
    for k in range(n):
        a, b = r.u0 + W * k + (.07 if k else 0), r.u0 + W * (k + 1) - (.07 if k < n - 1 else 0)
        for top in ([r.y1] + ([transom - .07] if transom and kind == "round" and n > 5 else [])) if rise else []:
            p = K.arch_points("round" if kind == "round" else "pointed", a, b, top - rise, rise if kind != "round" else None, 6)
            p = [(u, min(y, top - .01)) for u, y in p]
            w.shape(t.far, TRIM, [(b, top), (a, top)] + p[::-1], -.08)
        K.frame(t.m, w, "castle_sash_paint", R(a, b, r.y0, r.y1), R(a + .045, b - .045, r.y0 + .045, r.y1 - .03), -deep + .04, -deep, "")
    if lead:                                                    # square leaded panes
        g = w.out(-deep)
        K.joints(t.m, g, [r.u0 + .2 * k for k in range(1, int(r.w / .2) + 1)], [r.y0 + .27 * k for k in range(1, int(r.h / .27) + 1)], r.u0, r.u1, r.y0, r.y1, "kit_lead", .012, .012)
    if sill:
        w.box(t.far, TRIM, r.u0 - .12, r.u1 + .12, r.y0 - .13, r.y0, 0, .09, "flrtb")
    if hood:
        K.mould(t.far, w, r.u0 - .1, r.u1 + .1, r.y1 + .1, "square", [(0, 0), (.02, .1), (.07, .1), (.12, 0)], TRIM, legs=.28, stops="return", effort=0)
    light(t, w, r, -deep, floor, "lit_warm", .12)
    return r


def course(t, w, y, u0=0.0, u1=None, h=.14):
    w.box(t.far, TRIM, u0, w.L if u1 is None else u1, y - h, y, 0, .08, "ftblr")


def ball(t, c, y, r=.17):
    w = K.at_point(c, tops=True)
    w.box(t.mesh, TRIM, -.2, .2, y - .25, y, -.2, .2, "flrkt")
    K.lathe(t.far, w, (0, y, 0), [(.07, 0), (.08, .06), (r, .06 + r), (r * .7, .06 + r * 1.75), (0, .06 + 2 * r)], TRIM, sides=8, back=True, caps=False)


def tip(t, c, y):
    """The stone finial on a gable."""
    w = K.at_point(c, tops=True)
    K.lathe(t.mesh, w, (0, y, 0), [(.2, 0), (.15, .35), (.26, .45), (.24, .62), (.13, .8), (0, 1.05)], TRIM, sides=6, back=True, caps=False)


def gable(t, w, u0, u1, y0, apex_u, y1, balls=True):
    """The coping of a gable and its finials; its wall is part of the wall it stands in."""
    K.gable_coping(t.mesh, w, [(u1, y0), (apex_u, y1), (u0, y0)], .42, .2, .08, TRIM, effort=0)
    tip(t, w.at(apex_u, -.15), y1 + .1)
    if balls:
        for u in (u0 + .02, u1 - .02):
            ball(t, w.at(u, -.12), y0 + .28)


def pitched(t, p, q, half, ye, yr, foot=None, mats=(SLATE, SLATE), sides=(1, 1), cheek=STONE):
    """A pitched roof with its ridge over p -> q; under its eaves plain upright sides down to foot."""
    for s, mat, on in ((-1, mats[0], sides[0]), (1, mats[1], sides[1])):     # -1: to the right of p -> q
        if not on:
            continue
        w = K.Wall(p, q, tops=True) if s < 0 else K.Wall(q, p, tops=True)
        w.face(t.mesh, mat, [(0, ye, half), (w.L, ye, half), (w.L, yr, 0), (0, yr, 0)])
        if foot is not None:
            w.rect(t.mesh, cheek, 0, w.L, foot, ye, half)
    w = K.Wall(p, q, tops=True)
    w.box(t.far, "copper_green", 0, w.L, yr - .06, yr + .07, -.09, .09, "ftk")


def stack(t, c, hu, hv, y0, y1, pots, mat=STONE, eu=(1.0, 0.0)):
    t.mesh.box(mat, c, eu, hu, hv, y0, y1)
    for y in (y1 - 1.2, y1):
        t.mesh.box(TRIM, c, eu, hu + .09, hv + .09, y - .18, y, top_mat=TRIM, bottom=True)
    for k in range(pots):
        d = (k - (pots - 1) / 2) * 2 * hu * .72 / max(1, pots - 1) if pots > 1 else 0
        t.mesh.box("chimney_brick", (c[0] + eu[0] * d, c[1] + eu[1] * d), eu, .14, .14, y1, y1 + .6)


def crown(t, line, y, foot=.35, h=.35):
    """Battlements along a line."""
    K.battlements(t.mesh, line, y, .75, .5, h, foot, .3, STONE, TRIM, string=False, effort=0)
    for w in K.bow(K.plan_line(line)):
        course(t, w, y + .02)


def frame_ring(points):
    return G.oriented(points, True)


# ---- the house -------------------------------------------------------------------------------------

A_RIVER, B_RIVER = (329.76, 103.0), (315.62, 104.28)            # the river wall, east to west
NW_E, NW_W = (315.81, 106.43), (306.75, 107.24)
SW, SE = (304.89, 87.28), (313.61, 85.94)
IN_W = (314.44, 93.73)
GR_S = (328.9, 91.8)


def castle(mesh, b, ctx, rng, vols):
    """The house: six gables round a hall, every wall of buff sandstone, slate and dark metal over it."""
    t = Site(mesh, b, ctx, vols, "venue")
    v = t.v
    v.top, v.levels, v.door = 11.0, 3, False
    river(t)
    west_wing(t)
    front(t)
    granby(t)
    roofs(t)
    garden(t)
    house = [A_RIVER, B_RIVER, NW_E, NW_W, SW, SE, IN_W, (319.0, 93.4), (319.0, 89.6), (323.5, 89.6), (324.4, 90.7), (326.4, 90.6), GR_S]
    ctx.record(frame_ring(house), 0.0, 9.6)
    ctx.record(frame_ring([(306.9, 94.0), (325.5, 94.0), (325.5, 103.2), (306.9, 103.6)]), 9.0, 11.0)
    return 18.4


def river(t):
    """Towards the river: two equal gables, the battlemented bow, and between them the hall with its tall window."""
    m, far = t.mesh, t.far
    w = K.Wall(A_RIVER, B_RIVER)
    L = w.L
    # the tall window of the hall
    big = R(9.85, 11.65, 4.98, 7.45)
    rise = .95
    back_, _ = K.recess(m, w, big, .28, STONE, "glass_dark", "pointed", rise, floor=TRIM, n=8)
    arch = K.outline(big, "pointed", rise, 8)
    for k in (1, 2):
        u = big.u0 + big.w * k / 3
        w.box(m, TRIM, u - .06, u + .06, big.y0, big.y1 + rise * .62, -.28, -.08, "f")
        w.box(far, TRIM, u - .06, u + .06, big.y0, big.y1 + rise * .62, -.28, -.08, "lr")
    w.box(m, TRIM, big.u0, big.u1, 6.35, 6.47, -.28, -.09, "f")
    for k in range(3):                                          # the heads of its lights, and circles over them
        a, c = big.u0 + big.w * k / 3 + .06, big.u0 + big.w * (k + 1) / 3 - .06
        for y in (6.2, 7.35):
            K.trim(far, w, K.arch_points("pointed", a, c, y - .3, .28, 4), [(-.01, -.26), (-.01, -.1), (.05, -.1), (.05, -.26)], TRIM, ends=False)
        K.trim(far, w, K.circle((a + c) / 2, 7.62 if k != 1 else 7.85, .2, 8), [(-.01, -.26), (-.01, -.1), (.05, -.1), (.05, -.26)], TRIM, closed=True)
    K.joints(t.m, back_, [big.u0 + .2 * k for k in range(1, 9)], [big.y0 + .27 * k for k in range(1, 10)], big.u0, big.u1, big.y0, big.y1, "kit_lead", .012, .012)
    K.trim(far, w, [(big.u1, big.y0)] + K.arch_points("pointed", big.u0, big.u1, big.y1, rise, 8) + [(big.u0, big.y0)], [(0, 0), (.02, .07), (.14, .07), (.18, 0)], TRIM, ends=False)
    w.box(far, TRIM, big.u0 - .2, big.u1 + .2, big.y0 - .16, big.y0, 0, .12, "flrtb")
    # the course that steps up and round it
    K.trim(far, w, [(L, 7.16), (12.75, 7.16), (12.75, 7.6)] + K.arch_points("round", big.u0 - .45, big.u1 + .45, 7.6, None, 8) + [(8.75, 7.6), (8.75, 7.16), (6.0, 7.16)],
           [(0, 0), (.02, .08), (.1, .08), (.13, 0)], TRIM)
    light(t, w, R(big.u0, big.u1, big.y0, big.y1), -.28, 1, "lit_warm", 0)
    # two round-headed doors onto the balcony, under round hoods
    holes = [arch]
    for u in (7.7, 13.72):
        r = R(u - .45, u + .45, L1, 4.0)
        q, _ = K.recess(m, w, r, .3, STONE, "glass_dark", "round", None, floor=TRIM, n=8)
        holes.append(K.outline(r, "round", None, 8))
        bars(far, q, R(r.u0, r.u1, L1, 4.0), "castle_oak_door", (u,), (L1 + .55, 3.95), bw=.09)
        K.lathe(t.m, q, (u + .1, 3.45, .06), [(.035, 0), (.03, .05), (0, .06)], "kit_brass", axis="o", sides=6)
        K.mould(far, w, u - .55, u + .55, 4.0, "round", [(0, 0), (.02, .11), (.09, .11), (.14, 0)], TRIM, legs=.15, stops="return", effort=0)
        light(t, w, R(r.u0, r.u1, 3.05, 4.0), -.3, 0, "lit_warm", 0)
    holes += [lights(t, w, R(10.05, 11.35, 3.1, 3.95), 3, 0, None, hood=False), lights(t, w, R(12.3, 12.7, 3.4, 4.05), 1, 0, None, hood=False)]
    # over the bow
    holes.append(lights(t, w, R(2.5, 4.7, 10.75, 11.95), 3, 2, None))
    wall(t, w, [(0, -.2), (L, -.2), (L, EAVES), (7.0, EAVES), (7.0, 11.6), (3.55, RIDGE + .1), (0, 11.6)], holes)
    gable(t, w, 0, 7.0, 11.6, 3.55, RIDGE + .1)
    course(t, w, EAVES + .1, 7.05, L, .22)
    bow(t, w)
    # the balcony, its stone piers and balusters; the front of the portico under it lies behind the glass room
    deck = [w.at(L), w.at(6.05), w.at(6.05, 2.12), w.at(L, 2.12)]
    m.flat("castle_paving", [frame_ring(deck)], L1, True)
    g = w.out(2.12)
    for a, c in ((6.05, 6.75), (8.55, 9.2), (12.05, 12.7)):
        g.box(m, STONE, a, c, L1, 3.02, -.42, 0, "flrk"), g.box(m, TRIM, a - .05, c + .05, 3.02, 3.14, -.47, .05, "flrktb")
    K.balustrade(far, g, 9.2, 12.05, L1, -.21, .62, TRIM, .27, .2, piers=False, effort=0)
    e = K.Wall(w.at(6.05, 2.12), w.at(6.05))                    # its east end, an arch looking onto the patio
    e = K.Wall(e.b, e.a) if (e.n[0] * w.eu[0] + e.n[1] * w.eu[1]) > 0 else e
    r = R(.45, e.L - .35, .35, 1.35)
    K.recess(m, e, r, .3, STONE, "glass_dark", "round", .55, floor=TRIM, n=6)
    wall(t, e, plain(e, -.2, L1), [K.outline(r, "round", .55, 6)])
    # -- the north-west block --
    w = K.Wall(NW_E, NW_W)
    holes = [lights(t, w, R(1.45, 5.05, 3.05, 5.5), 4, 0, None, 4.85), lights(t, w, R(2.15, 4.4, 7.25, 8.75), 3, 1, None),
             lights(t, w, R(2.5, 4.5, 11.0, 12.5), 3, 2, None), lights(t, w, R(6.45, 7.1, 3.2, 4.55), 1, 0, None)]
    lo = R(6.5, 7.8, 7.25, 8.7)
    K.louvre(far, w, lo, "castle_dark_frame", pitch=.18, effort=0)
    K.mould(far, w, lo.u0 - .1, lo.u1 + .1, lo.y1 + .1, "square", [(0, 0), (.02, .1), (.07, .1), (.12, 0)], TRIM, legs=.28, stops="return", effort=0)
    wall(t, w, [(0, -.2), (w.L, -.2), (w.L, 9.8), (6.8, 9.8), (6.8, 11.6), (3.4, RIDGE + .1), (0, 11.6)], holes)
    gable(t, w, 0, 6.8, 11.6, 3.4, RIDGE + .1)
    course(t, w, 7.1), course(t, w, 9.9, 6.8, w.L, .2)
    side = K.Wall(B_RIVER, NW_E)
    side = K.Wall(side.b, side.a) if side.n[0] < 0 else side
    wall(t, side, plain(side, -.2, 11.6), [lights(t, side, R(.8, 1.4, 7.4, 8.7), 1, 1, None)])
    course(t, side, 7.1)


def bow(t, w):
    """The half-round bow: five windows below, four above, battlements."""
    c, half, deep = 3.45, 2.39, 1.75
    rad = (half * half + deep * deep) / (2 * deep)
    a0 = math.asin(half / rad)

    def arc(n, k=0.0):
        return [w.at(c + (rad + k) * math.sin(-a0 + 2 * a0 * i / n), deep - rad + (rad + k) * math.cos(-a0 + 2 * a0 * i / n)) for i in range(n + 1)]
    for n, y0, y1, a, z, floor in ((5, -.2, 6.9, 3.16, 5.05, 0), (4, 6.9, EAVES, 7.25, 8.87, 1)):
        for k, q in enumerate(K.bow(arc(n))):
            hs = [lights(t, q, R(q.L / 2 - .33, q.L / 2 + .33, a, z), 1, floor, "round", hood=False)]
            if n == 5 and k in (1, 3):                          # the low windows onto the patio
                hs.append(lights(t, q, R(q.L / 2 - .3, q.L / 2 + .3, .5, 1.7), 1, 0, None, hood=False))
            wall(t, q, plain(q, y0, y1), hs)
    ring = arc(5)
    t.mesh.flat(TRIM, [frame_ring(ring)], 6.9, True)
    K.sweep(t.mesh, ring, [(0, -.12), (.1, -.1), (.1, .12), (-.05, .2)], TRIM, 6.95)
    K.sweep(t.far, ring, [(0, 0), (.08, .02), (.08, .13), (0, .16)], TRIM, 5.3)
    K.sweep(t.far, arc(4), [(0, 0), (.08, .02), (.08, .13), (0, .16)], TRIM, 9.3)
    t.mesh.flat("castle_metal_roof", [frame_ring(arc(4))], EAVES - .02, True)
    crown(t, arc(8), EAVES - .03, .3, .35)


def west_wing(t):
    """The wing on Bay State Road: eight lights in two tiers, six, four, a small one; slender corner turrets."""
    m, far = t.mesh, t.far
    w = K.Wall(SW, SE)
    holes = [lights(t, w, R(1.9, 7.6, 3.05, 5.6), 8, 0, "round", 4.47), lights(t, w, R(2.6, 6.75, 7.2, 8.85), 6, 1), lights(t, w, R(3.4, 5.95, 10.85, 12.5), 4, 2),
             lights(t, w, R(4.45, 4.95, 13.35, 14.15), 1, 2, "pointed", hood=False)]
    wall(t, w, [(0, -.2), (w.L, -.2), (w.L, 10.2), (8.3, 11.1), (4.7, 15.4), (1.1, 11.1), (0, 10.2)], holes)
    gable(t, w, 1.1, 8.3, 11.1, 4.7, 15.4, balls=False)
    w.slab(far, TRIM, [(4.7, 9.25), (5.45, 10.0), (4.7, 10.75), (3.95, 10.0)], 0, .07)
    w.shape(far, STONE, [(4.7, 9.45), (5.25, 10.0), (4.7, 10.55), (4.15, 10.0)], .075)
    course(t, w, 2.9), course(t, w, 6.0, 1.5, 8.0)
    for u in (.12, w.L - .12):
        c = w.at(u, .02)
        k = K.at_point(c, w.eu, tops=True)
        K.lathe(m, k, (0, 4.3, 0), [(.05, 0), (.3, .55), (.3, 7.3), (.38, 7.4), (.38, 7.7), (.24, 8.1), (.24, 9.9), (.32, 10.0), (.3, 10.2), (.1, 10.4), (.2, 10.65), (0, 11.0)],
                STONE, sides=8, turn=22.5, back=True, caps=False)
    e = K.Wall(SE, IN_W)
    holes = [lights(t, e, R(1.3, 2.7, 3.15, 4.6), 2, 0), lights(t, e, R(1.3, 2.7, 7.2, 8.85), 2, 1), lights(t, e, R(3.2, 4.9, 10.65, 12.0), 3, 2)]
    wall(t, e, [(0, -.2), (e.L, -.2), (e.L, EAVES), (5.55, EAVES), (5.55, 12.1), (4.05, 14.0), (2.55, 12.1), (2.55, EAVES), (0, EAVES)], holes)
    gable(t, e, 2.55, 5.55, 12.1, 4.05, 14.0, balls=False)
    course(t, e, 2.9), course(t, e, 7.05), course(t, e, 10.0, 0, 2.5), course(t, e, 10.0, 5.6, e.L)


def front(t):
    """The entrance side: the recess with its Gothic bay, the great chimney, the porch tower, the bow and the gable."""
    m, far, ctx = t.mesh, t.far, t.ctx
    w = K.Wall(IN_W, (321.4, 93.45))
    u = lambda x: (x - IN_W[0]) / w.eu[0]
    wall(t, w, plain(w, -.2, 10.3), [lights(t, w, R(u(314.75), u(316.6), 7.4, 8.85), 3, 1)])
    crown(t, [w.at(0), w.at(u(316.8))], 10.3)
    for x in (315.4, 320.6):                                    # two dormers with steel windows behind the parapet
        q = w.out(-.9)
        a, z = u(x) - .85, u(x) + .85
        q.box(m, SLATE, a - .12, z + .12, EAVES, 12.75, -2.4, 0, "lrt")
        wall(t, q, [(a - .12, EAVES), (z + .12, EAVES), (z + .12, 12.75), (a - .12, 12.75)], [R(a, z, 11.0, 12.6)], TRIM)
        K.recess(m, q, R(a, z, 11.0, 12.6), .08, FRAME, "glass_dark")
        bars(far, q.out(-.08), R(a, z, 11.0, 12.6), FRAME, [a + .57, a + 1.13], [11.55, 12.05], bw=.045)
        light(t, q, R(a, z, 11.0, 12.6), -.08, 2, "lit_warm", .1)
    # the Gothic bay
    pts = [(314.4, 93.15), (315.02, 92.5), (316.15, 92.38), (316.85, 93.6)]
    for q in K.bow(pts):
        n = 1 if q.L < 1.3 else 2
        half = min(q.L / 2 - .12, .33 * n)
        wall(t, q, plain(q, -.2, 6.5), [lights(t, q, R(q.L / 2 - half, q.L / 2 + half, 2.85, 6.0), n, 0, "pointed", 4.7, hood=False)])
    K.sweep(far, pts, [(0, 0), (.08, .02), (.08, .13), (0, .16)], TRIM, 6.2)
    m.flat("castle_metal_roof", [frame_ring(pts)], 6.5, True)
    crown(t, pts, 6.45, .3, .35)
    # the great chimney, up from the ground
    m.box(STONE, (318.15, 93.35), (1, 0), 1.35, .62, -.2, 16.6)
    for y, d in ((10.4, .1), (15.6, .1), (16.6, .16), (17.2, .06)):
        m.box(TRIM, (318.15, 93.35), (1, 0), 1.35 + d, .62 + d, y - .25, y, top_mat=TRIM, bottom=True)
    m.box(STONE, (318.15, 93.35), (1, 0), 1.35, .62, 16.6, 17.0)
    for d in (-.7, -.2, .3):
        m.box("chimney_brick", (318.15 + d, 93.35), (1, 0), .15, .15, 17.2, 17.9)
    # the porch tower
    a, z, y = 319.0, 323.5, 89.6
    f = K.Wall((a, y), (z, y))
    we, ea = K.Wall((a, 93.4), (a, y)), K.Wall((z, y), (z, 92.4))
    du = 321.0 - a
    door = R(du - .62, du + .62, 1.7, 3.75)
    wall(t, f, plain(f, -.2, 10.0), [K.outline(door, "round", None, 10), lights(t, f, R(1.1, 3.0, 7.4, 9.2), 3, 1)])
    q, _ = K.recess(m, f, door, .4, STONE, "castle_oak_door", "round", None, floor="blk_granite", n=10)
    K.arched_door(t.m, q, du, 1.7, 1.24, 2.67, "round", None, 1, "castle_oak_door", orders=None, lights=.9, effort=2)
    pane = R(du - .36, du + .36, 2.75, 3.7)                     # its glazed upper half
    q.shape(far, "glass_dark", K.outline(pane, "round", None, 6), .05)
    bars(t.m, q, pane, "castle_oak_door", [du - .12, du + .12], [3.05, 3.4], o=.05, d=.02, bw=.03)
    light(t, f, pane, -.33, 0, "lit_warm", 0)
    for k, (gap, pr) in enumerate(((0, .1), (.16, .16), (.32, .2))):   # the orders round it, and the round hood
        K.trim(far, f, [(door.u1 + gap, 1.7)] + K.arch_points("round", door.u0 - gap, door.u1 + gap, door.y1, None, 10) + [(door.u0 - gap, 1.7)], [(0, 0), (.02, pr), (.12, pr), (.16, 0)], TRIM, ends=False)
    K.mould(far, f, door.u0 - .55, door.u1 + .55, 3.75, "round", [(0, 0), (.02, .26), (.12, .26), (.18, 0)], TRIM, legs=.1, stops="return", n=10, effort=0)
    f.box(m, "blk_granite", du - 1.0, du + 1.0, GARDEN - .1, 1.57, 0, .75, "flrt"), f.box(m, "blk_granite", du - .85, du + .85, 1.57, 1.7, 0, .4, "flrt")
    for s in (-1, 1):
        K.lantern(t.m, f, du + s * 1.45, 3.6, "kit_black", effort=2)
        K.glow(ctx, f, R(du + s * 1.45 - .09, du + s * 1.45 + .09, 3.48, 3.72), .3)
    for q_ in (we, ea):
        wall(t, q_, plain(q_, -.2, 10.0))
    for p in ([(a, 93.4), (a, y), (z, y), (z, 92.4)],):
        K.sweep(far, p, [(0, 0), (.09, .02), (.09, .16), (0, .2)], TRIM, 9.7)
        K.sweep(far, p, [(0, 0), (.09, .02), (.09, .14), (0, .3)], TRIM, 6.9)
        crown(t, p, 10.0, .45, .55)
    m.flat("castle_metal_roof", [frame_ring([(a, 93.4), (a, y), (z, y), (z, 93.4)])], 10.05, True)
    for s, x in ((-1, a), (1, z)):                              # the wings of its front, stepping in twice
        for d, y1, y2 in ((.62, 4.4, 4.9), (.34, 7.1, 7.6)):
            x0, x1 = (x - d, x) if s < 0 else (x, x + d)
            k = K.Wall((x0, y), (x1, y), tops=True)
            k.box(m, STONE, 0, d, -.2, y1, -.8, 0, "flrk")
            p = [(0, y1), (d, y1), (d, y2)] if s < 0 else [(0, y1), (d, y1), (0, y2)]
            k.shape(m, STONE, p, 0)
            hi, lo = (d, 0) if s < 0 else (0, d)
            quad = [(lo, y1, .03), (hi, y2, .03), (hi, y2, -.8), (lo, y1, -.8)]
            k.face(m, TRIM, quad[::-1] if s < 0 else quad)
    # -- east of the porch: the gable and its bow --
    w = K.Wall((321.4, 92.45), GR_S)
    u = lambda x: (x - 321.4) / w.eu[0]
    wall(t, w, [(0, -.2), (w.L, -.2), (w.L, 9.7), (u(328.6), 11.7), (u(325.05), RIDGE + .1), (u(321.5), 11.7), (0, 11.7)], [lights(t, w, R(u(324.05), u(326.0), 10.95, 12.6), 3, 2)])
    gable(t, w, u(321.5), u(328.6), 11.7, u(325.05), RIDGE + .1)
    r = K.Wall((321.4, 93.45), (321.4, 92.45))
    r.rect(m, STONE, 0, r.L, 9, 11.7)
    pts = [(323.55, 92.3), (324.4, 90.75), (326.35, 90.6), (327.15, 91.98)]
    for k, q in enumerate(K.bow(pts)):
        n = 2 if k == 1 else 1
        h = .36 * n
        wall(t, q, plain(q, -.2, 9.3), [lights(t, q, R(q.L / 2 - h, q.L / 2 + h, *yy), n, fl, "round", hood=False) for yy, fl in (((3.3, 5.05), 0), ((7.2, 8.95), 1))])
    for yy in (5.45, 6.95, 9.15):
        K.sweep(far, pts, [(0, 0), (.08, .02), (.08, .13), (0, .16)], TRIM, yy)
    m.flat("castle_metal_roof", [frame_ring(pts)], 9.3, True)
    crown(t, pts, 9.28, .5, .5)
    course(t, w, 7.1, u(327.2)), course(t, w, 5.5, u(327.2))


def granby(t):
    """The wall on Granby Street: a gable in the middle, an oriel, the side door between two lanterns."""
    m, far = t.mesh, t.far
    w = K.Wall(GR_S, A_RIVER)
    L = w.L
    door = R(5.2, 6.15, 0, 1.62)
    holes = [lights(t, w, R(5.02, 6.3, 11.2, 12.6), 2, 2)]
    holes += [lights(t, w, R(a, z, 7.25, 8.85), 2, 1) for a, z in ((1.15, 2.45), (5.0, 6.3), (8.9, 10.2))]
    holes += [lights(t, w, R(8.9, 10.1, 3.2, 5.1), 2, 0), lights(t, w, R(1.6, 2.95, .85, 2.0), 2, 0, None, hood=False), lights(t, w, R(8.9, 10.2, .85, 2.0), 2, 0, None, hood=False)]
    holes += [lights(t, w, R(u - .24, u + .24, .75, 2.0), 1, 0, "pointed", hood=False) for u in (4.4, 6.98)]
    q, _ = K.recess(m, w, door, .3, STONE, "castle_oak_door", "round", None, floor="blk_granite", n=8)
    K.arched_door(t.m, q, 5.675, 0.0, .95, 2.095, "round", None, 1, "castle_oak_door", orders=None, lights=.45, effort=2)
    K.trim(far, w, [(door.u1, 0)] + K.arch_points("round", door.u0, door.u1, door.y1, None, 8) + [(door.u0, 0)], [(0, 0), (.03, .08), (.13, .08), (.17, 0)], TRIM, ends=False)
    holes.append(K.outline(door, "round", None, 8))
    K.trim(far, w, [(7.4, 2.05), (7.4, 2.45), (3.95, 2.45), (3.95, 2.05)], [(0, 0), (.02, .1), (.08, .1), (.12, 0)], TRIM)
    wall(t, w, [(0, -.2), (L, -.2), (L, 9.7), (8.55, 9.7), (8.55, 12.35), (5.65, 15.5), (2.8, 12.35), (2.8, 9.7), (0, 9.7)], holes)
    gable(t, w, 2.8, 8.55, 12.35, 5.65, 15.5, balls=False)
    w.slab(far, TRIM, [(5.65, 9.75), (6.35, 10.45), (5.65, 11.0), (4.95, 10.45)], 0, .07)
    w.box(far, TRIM, 5.1, 6.2, 3.45, 4.45, 0, .04, "flrtb")     # a plain stone where a tablet is drawn; blank
    course(t, w, 4.65, 2.8, 8.6), course(t, w, 7.1)
    for u in (3.2, 7.75):
        K.lantern(t.m, w, u, 1.9, "kit_black", h=.6, o=.16, effort=2)
        w.box(far, "kit_black", u - .1, u + .1, 1.72, 2.08, .06, .26, "flrtb")
        K.glow(t.ctx, w, R(u - .1, u + .1, 1.74, 2.06), .27)
    # the oriel
    a, z = 1.0, 2.7
    pts = [w.at(a), w.at(a + .35, .6), w.at(z - .35, .6), w.at(z)]
    for q in K.bow(pts):
        h = q.L / 2 - .1                                        # one light a side, crossed by a transom
        wall(t, q, plain(q, 3.1, 5.0), [lights(t, q, R(q.L / 2 - h, q.L / 2 + h, 3.35, 4.8), 1, 0, None, 4.2, hood=False)], TRIM)
    foot = [w.at(a + .35), w.at(a + .6, .28), w.at(z - .6, .28), w.at(z - .35)]                # it tapers to a corbel: plain where the real one is carved
    for (p, q), (r, s) in zip(zip(pts, pts[1:]), zip(foot, foot[1:])):
        m.face(TRIM, [(r[0], 2.78, -r[1]), (s[0], 2.78, -s[1]), (q[0], 3.1, -q[1]), (p[0], 3.1, -p[1])])
    m.flat(TRIM, [frame_ring(foot)], 2.78, False)
    K.console(far, w, (a + z) / 2, 2.8, TRIM, .5, .24, .36, effort=1)
    top = [w.at(a - .1, .0), w.at(a + .3, .68), w.at(z - .3, .68), w.at(z + .1)]
    apex = w.at((a + z) / 2, .0)
    for p, q in zip(top, top[1:]):
        m.face("castle_metal_roof", [(p[0], 5.0, -p[1]), (q[0], 5.0, -q[1]), (apex[0], 5.4, -apex[1])])
    m.flat("castle_metal_roof", [frame_ring(top)], 5.0, False)
    for u0, u1 in ((1.6, 2.95), (8.9, 10.2)):                   # iron grilles before the ground floor's pairs of windows
        for b0, b1 in ((u0, (u0 + u1) / 2 - .07), ((u0 + u1) / 2 + .07, u1)):
            K.joints(t.m, w, [b0 + (b1 - b0) * i / 6 for i in range(7)], [.87, 1.05, 1.42, 1.8, 1.98], b0, b1, .85, 2.0, "kit_iron", .022, -.03)
    # the eaves: slate running out steeply over the wall on both sides of the gable
    k = K.Wall(w.a, w.b, tops=True)
    for u0, u1 in ((.1, 2.8), (8.55, L - .1)):
        k.face(m, SLATE, [(u0, 9.75, .42), (u1, 9.75, .42), (u1, 11.7, -.1), (u0, 11.7, -.1)])
        k.box(m, TRIM, u0, u1, 9.6, 9.75, 0, .42, "fbl" + "r")


def roofs(t):
    m, far = t.mesh, t.far
    # the main roof, dark metal towards the river
    p, q = (306.9, 98.75), (325.6, 98.75)
    pitched(t, p, q, 5.1, EAVES, RIDGE, None, (SLATE, "castle_metal_roof"))
    k = K.Wall((325.6, 103.85), (306.9, 103.85), tops=True)
    # the studio's great steel window in that slope: its plane is the roof's, a little proud
    s = lambda x: 325.6 - x
    slope = (RIDGE - EAVES) / 5.1
    P = lambda u, y, o: (u, y, -(y - EAVES) / slope + o)
    b_ = K.Wall(A_RIVER, B_RIVER)
    u0, u1 = s(b_.at(8.3)[0]), s(b_.at(13.3)[0])
    y0, y1 = 10.8, 14.3
    up = .22
    k.face(m, "glass_dark", [P(u0, y0, up), P(u1, y0, up), P(u1, y1, up), P(u0, y1, up)])
    for a, z in ((u0, u0), (u1, u1)):
        s_ = [P(a, y0, up), P(a, y1, up), P(a, y1, 0), P(a, y0, 0)]
        k.face(m, FRAME, s_), k.face(m, FRAME, s_[::-1])
    k.face(m, FRAME, [P(u0, y0, 0), P(u1, y0, 0), P(u1, y0, up), P(u0, y0, up)])
    k.face(m, FRAME, [P(u0, y1, up), P(u1, y1, up), P(u1, y1, 0), P(u0, y1, 0)])
    for i in range(16):
        x = u0 + (u1 - u0) * i / 15
        d = .07 if i % 5 == 0 else .025
        k.face(far, FRAME, [P(max(u0, x - d), y0, up + .03), P(min(u1, x + d), y0, up + .03), P(min(u1, x + d), y1, up + .03), P(max(u0, x - d), y1, up + .03)])
    for i in range(6):
        y = y0 + (y1 - y0) * i / 5
        a, z = max(y0, y - .035), min(y1, y + .035)
        k.face(far, FRAME, [P(u0, a, up + .035), P(u1, a, up + .035), P(u1, z, up + .035), P(u0, z, up + .035)])
    # the north-west block, and the steep slate west of its gable with a flat behind
    w = K.Wall(NW_E, NW_W)
    a = w.at(3.4, -.02)
    pitched(t, a, (a[0] - w.n[0] * 8.6, a[1] - w.n[1] * 8.6), 3.42, 11.6, RIDGE + .02, 9.6)
    k = K.Wall(w.a, w.b, tops=True)
    k.face(m, SLATE, [(6.8, 9.8, .05), (w.L, 9.8, .05), (w.L, RIDGE, -3.0), (6.8, RIDGE, -3.0)])
    m.flat("castle_metal_roof", [frame_ring([w.at(3.4, -3.0), w.at(w.L, -3.0), (306.9, 98.7), (311.8, 98.7)])], RIDGE, True)
    for y0, y1, o in ((11.05, 12.4, -.35), (13.4, 14.9, -1.6)):
        q = w.out(o)
        x0, x1 = (7.0, 8.7) if o > -1 else (7.4, 8.5)
        q.box(m, SLATE, x0, x1, y0 - .5, y1 + .12, -2.4, 0, "lrt"), q.rect(m, TRIM, x0, x1, y0 - .5, y1 + .12)
        r = R(x0 + .14, x1 - .14, y0, y1)
        q.rect(m, "glass_dark", r.u0, r.u1, r.y0, r.y1, .012)
        bars(far, q, r, FRAME, [(r.u0 + r.u1) / 2] if o > -1 else (), [(y0 + y1) / 2], o=.012, d=.04, bw=.06)
        light(t, q, r, .012, 2, "lit_warm", .2)
    # the wing on Bay State Road and its small cross gable
    w = K.Wall(SW, SE)
    a = w.at(4.7, -.02)
    pitched(t, a, (a[0] - w.n[0] * 12.2, a[1] - w.n[1] * 12.2), 4.2, 10.35, 15.32, 9.4)
    e = K.Wall(SE, IN_W)
    a = e.at(4.05, -.02)
    pitched(t, a, (a[0] - e.n[0] * 4.0, a[1] - e.n[1] * 4.0), 1.5, 12.1, 13.95, 9.9)
    # the east side from gable to gable, and the gable on Granby Street
    p, q = (325.05, 92.2), (326.2, 103.3)
    w = K.Wall(p, q)
    pitched(t, p, q, 3.5, 11.65, RIDGE + .02, 9.4)
    w = K.Wall(GR_S, A_RIVER)
    a = w.at(5.66, -.02)
    pitched(t, a, (a[0] - w.n[0] * 3.6, a[1] - w.n[1] * 3.6), 2.87, 12.35, 15.42, 9.6)
    # chimneys, and the brick party wall along the building to the west
    stack(t, w.at(8.3, -1.3), 1.45, .5, 10.5, 16.7, 3, STONE, w.eu)
    stack(t, (307.5, 101.6), .42, .42, 14.5, 16.7, 1, STONE)
    stack(t, (305.95, 91.4), .5, .75, 9.5, 18.3, 1, "castle_party_brick")
    p = K.Wall((306.55, 106.9), (305.2, 88.2), tops=True)
    K.Wall(NW_W, SW).rect(m, STONE, 0, 20.0, -.2, 10.2)
    p.box(m, "castle_party_brick", 0, p.L, 9.6, 15.55, -.4, 0, "flrk"), p.box(m, TRIM, 0, p.L, 15.55, 15.67, -.45, .05, "flrkt")


def garden(t):
    """The raised front garden behind its stone wall, with the gate and the steps on the door's axis. The real
    pavement is wider than the game's: the wall is pulled back about a metre and a half so that one is left."""
    m, far = t.mesh, t.far
    west = [(307.4, 86.8), (310.2, 85.55), (313.4, 84.6), (316.6, 83.75), (319.7, 83.4)]
    east = [(322.3, 83.4), (323.3, 82.6), (327.95, 82.75), (328.6, 91.9)]
    gate = ((319.7, 83.4), (322.3, 83.4))
    inner = [(319.95, 83.4), (319.95, 86.6), (322.05, 86.6), (322.05, 83.4)]
    lawn = [*west[:-1], *inner[:2], *inner[2:], *east[1:], (327.0, 92.0), (323.4, 92.5), (319.0, 93.5), (314.2, 93.8), (313.5, 86.0)]
    lawn = [q for k, q in enumerate(lawn) if G.dist(q, lawn[k - 1]) > .02]
    m.flat("castle_earth_grass", [frame_ring(lawn)], GARDEN, True)
    path = [(320.2, 86.6), (321.8, 86.6), (321.8, 89.6), (320.2, 89.6)]
    m.flat("castle_paving", [frame_ring(path)], GARDEN + .02, True)
    for run in (west, east):
        for i, (p, q) in enumerate(zip(run, run[1:])):
            w = K.Wall(p, q, tops=True)
            w.rect(m, STONE, 0, w.L, -.2, GARDEN + .15)
            w.box(m, TRIM, -.02, w.L + .02, GARDEN + .15, GARDEN + .27, -.36, .06, "ftb")
            w.box(m, TRIM, -.02, w.L + .02, GARDEN + .78, GARDEN + .9, -.32, .03, "ftkb")
            K.balustrade(far, w, .1, w.L - .1, GARDEN + .27, -.15, .55, TRIM, .3, .18, piers=False, effort=0)
        for q in run:
            m.box(STONE, q, (1, 0), .22, .22, -.2, GARDEN + .95, top_mat=TRIM)
    for q in gate:                                              # the posts of the gate, with their balls
        m.box(STONE, q, (1, 0), .3, .3, -.2, 2.6), m.box(TRIM, q, (1, 0), .37, .37, 2.6, 2.74, top_mat=TRIM, bottom=True)
        ball(t, q, 2.98, .2)
    ball(t, east[2], GARDEN + 1.2, .18)
    K.iron_gate(m, (321.0, 83.4), (1, 0), 2.0, 2.2, .02, ajar=88, piers=0, effort=0)            # open: one walks up to the front door
    s = K.Wall((319.95, 83.6), (322.05, 83.6), tops=True)       # seven steps between two walls
    n = 8
    for i in range(n):
        y = GARDEN * (i + 1) / n
        s.box(m, "blk_granite", 0, s.L, y - GARDEN / n - .02, y, -3.2, -.7 - .3 * i, "ft")
    for a, b_ in ((inner[1], inner[0]), (inner[3], inner[2])):
        w = K.Wall(a, b_)
        w = w if (w.n[0] > 0) == (a[0] < 321) else K.Wall(b_, a)
        w.rect(m, STONE, 0, w.L, -.2, GARDEN)
    m.flat("castle_paving", [frame_ring([(319.95, 83.4), (322.05, 83.4), (322.05, 84.4), (319.95, 84.4)])], .02, True)
    rng = K.rng("castle", "garden")                             # shrubs along the wall, higher than its rail (seen 2023 to 2026; which, and where each, is an ESTIMATE)
    for x, y, r, h in ((314.6, 85.5, .7, 1.5), (316.2, 85.0, .85, 1.9), (318.2, 84.6, .75, 1.6), (324.0, 83.6, .7, 1.4), (325.6, 83.7, .85, 1.7),
                       (327.1, 84.2, .8, 1.6), (327.3, 86.0, .85, 1.9), (327.5, 87.8, .8, 1.7), (327.7, 89.6, .75, 2.0)):
        G.CLOSEUP.chapel_theology.bush(m, (x, y), r, GARDEN, h, 45 * rng.random())
        G.CLOSEUP.chapel_theology._leaves(t.m, rng, (x, y), r, GARDEN, h)


# ---- the glass room ---------------------------------------------------------------------------------

DECK, GUARD = L1, 3.5


def room(mesh, b, ctx, rng, vols):
    """The room of 2018 between the house and the plot's edge: seven glass panels towards the river, a terrace on its
    roof level with the first floor, a clad service bay to the west, a fenced patio to the east."""
    t = Site(mesh, b, ctx, vols, "venue")
    m, far = t.mesh, t.far
    nw, ne, se, sw = (311.61, 112.63), (324.47, 111.47), (323.95, 105.7), (311.09, 106.85)
    front_, east = K.Wall(ne, nw), K.Wall(se, ne)
    for w, n in ((front_, 7), (east, 3)):
        w.rect(m, "blk_granite", 0, w.L, -.2, .3)
        w.rect(m, "glass_dark", 0, w.L, .3, 2.15)
        w.box(m, FRAME, 0, w.L, 2.15, DECK, 0, .06, "flrtb")
        us = [w.L * k / n for k in range(n + 1)]
        for u in us:
            w.box(far, FRAME, max(0, u - .045), min(w.L, u + .045), .1, 2.15, 0, .09, "flr")
        for q in (w, K.Wall(w.b, w.a)):
            q.rect(far, "glass_rail", 0, w.L, DECK, GUARD)
        w.box(far, FRAME, 0, w.L, GUARD - .03, GUARD + .03, -.03, .03, "fktb")
        for u in us:
            w.box(far, FRAME, max(0, u - .025), min(w.L, u + .025), DECK, GUARD, -.03, .03, "fk")
        for p, q in zip(us, us[1:]):
            light(t, w, R(p + .05, q - .05, .35, 2.12), 0, 0, "lit_warm", 0)
    # its doors: one towards the river, one onto the patio
    for w, u in ((front_, front_.L * 5.5 / 7), (east, 1.0)):
        w.rect(m, "glass_dark", u - .5, u + .5, .0, .32, .012)
        K.door(t.m, w, u, .0, .91, 2.1, 1, "entrance", FRAME, FRAME, handle="pull", far=far)
    house = K.Wall(A_RIVER, B_RIVER)
    m.flat("castle_paving", [frame_ring([nw, sw, se, ne])], DECK, True)
    m.flat("castle_paving", [frame_ring([sw, NW_E, house.at(6.05, 2.12), se])], DECK - .005, True)      # the strip up to the balcony
    c = K.Wall(house.at(6.05, 2.12), se)
    c = K.Wall(c.b, c.a) if c.n[0] < 0 else c
    c.rect(m, STONE, 0, c.L, -.2, DECK)
    # two low planters of stone on the terrace
    for u in (4.4, 9.0):
        p = K.Wall(sw, se).at(u, -2.3)
        m.box("castle_clad_stone", p, front_.eu, 1.0, .45, DECK, DECK + .5, top_mat="castle_earth_grass")
    # the service bay
    s_nw, s_sw = (307.47, 113.0), (306.95, 107.22)
    H = 5.1
    n_, e_ = K.Wall(nw, s_nw), K.Wall(sw, nw)
    for w in (n_, e_):
        w.rect(m, "castle_clad_stone", 0, w.L, -.2, 3.3 if w is n_ else H)
        w.box(m, FRAME, 0, w.L, H - .1, H, -.02, .05, "flrtb")
    n_.rect(m, "kit_dark", 0, n_.L, 3.3, H - .1, -.12)           # a mesh screen over the doors
    for k in range(29):
        u = n_.L * k / 28
        n_.box(far, "castle_dark_frame", max(0, u - .02), min(n_.L, u + .02), 3.3, H - .1, -.08, .0, "flr")
    for y in (3.32, 3.9, 4.5):
        n_.box(far, "castle_dark_frame", 0, n_.L, y - .03, y + .03, -.05, .02, "ftb")
    for y in (.9, 1.7, 2.5):
        K.joints(t.m, n_, (), [y], 0, n_.L, 0, 3.3, "kit_dark", .014)
    K.joints(t.m, e_, [1.45, 2.9, 4.35], [3.3, 4.2], 0, e_.L, DECK, H, "kit_dark", .014)
    K.door(t.m, n_, 1.35, .0, 1.7, 2.2, 2, "flush", "castle_clad_door", FRAME, far=far)
    K.door(t.m, n_, 3.3, .0, .95, 2.2, 1, "flush", "castle_clad_door", FRAME, far=far)
    m.flat("castle_metal_roof", [frame_ring([nw, s_nw, s_sw, sw])], H - .05, True)
    K.Wall(s_nw, s_sw).rect(m, "castle_clad_stone", 0, 5.8, -.2, H)
    g = K.Wall(s_nw, (306.42, 113.09))                          # the barred gate of the passage along the building to the west
    g.rect(m, "kit_dark", 0, g.L, -.2, 3.3, -.25)
    for k in range(8):
        u = .03 + (g.L - .06) * k / 7
        g.box(far, FRAME, u - .02, u + .02, .05, 3.3, -.06, 0, "flr")
    for y in (.1, 1.1, 3.27):
        g.box(m, FRAME, 0, g.L, y - .04, y + .04, -.06, .01, "ftb")
    patio(t, ne)
    ctx.record(frame_ring([nw, s_nw, s_sw, sw]), 0.0, H)
    ctx.record(frame_ring([nw, sw, se, ne]), 0.0, DECK)
    return H


def patio(t, ne):
    """The patio at the corner: pavers, three round tables, a black fence and the old stone post with its ball."""
    m, far = t.mesh, t.far
    corner, end = (330.4, 110.93), (329.95, 104.6)
    ring = [ne, (323.95, 105.7), (323.8, 103.75), (329.7, 103.05), end, corner]
    m.flat("castle_paving", [frame_ring(ring)], .03, True)
    w = K.Wall(corner, ne)
    K.railing(m, w, [(.25, 0, -.04), (w.L, 0, -.04)], 1.5, "kit_iron", .13, effort=0)
    e = K.Wall(end, corner)
    K.railing(m, e, [(0, 0, -.04), (3.6, 0, -.04)], 1.5, "kit_iron", .13, effort=0)
    K.railing(m, e, [(3.75, 0, -.04), (e.L - .25, 0, -.04)], 1.5, "kit_iron", .13, effort=0)     # the gate, closed
    k = K.Wall(A_RIVER, end)
    k.box(m, STONE, 0, k.L, -.2, 1.5, -.35, 0, "flrk"), k.box(m, TRIM, 0, k.L + .04, 1.5, 1.62, -.4, .05, "flrkt")
    m.box(STONE, corner, w.eu, .26, .26, -.2, 1.75), m.box(TRIM, corner, w.eu, .33, .33, 1.75, 1.87, top_mat=TRIM, bottom=True)
    ball(t, corner, 2.1, .2)
    for c in ((325.9, 109.8), (328.6, 109.2), (326.6, 107.5)):
        q = K.at_point(c, tops=True)
        K.lathe(far, q, (0, .03, 0), [(.22, 0), (.04, .04), (.04, .7), (.42, .7), (.42, .74), (0, .74)], "kit_black", sides=8, back=True, caps=False)
        for a in (.6, 2.7, 4.8):
            s = (c[0] + math.cos(a) * .72, c[1] + math.sin(a) * .72)
            eu = (math.cos(a), math.sin(a))
            far.box("kit_black", s, eu, .19, .19, .42, .46, top_mat="kit_black", bottom=True)
            far.box("kit_black", (s[0] + eu[0] * .19, s[1] + eu[1] * .19), eu, .015, .19, .46, .86)
            for x, y in ((-.16, -.16), (.16, -.16), (.16, .16), (-.16, .16)):
                t.m.box("kit_black", (s[0] + eu[0] * x - eu[1] * y, s[1] + eu[1] * x + eu[0] * y), eu, .012, .012, .03, .42)


KINDS = {"castle": castle, "bay_pub": room}
