"""Five buildings of the western avenue, walls, roofs and all, with the heights and shapes the public lidar gives:

    874-880    (way/1189678818)  a white colonnade of five bays under urns, on a low terrace; a higher plain wing behind
    1010       (way/29591283)    a one-storey shop hall with a corner tower, and a five-storey block behind it
    1027-1033  (way/29588471)    four storeys of dark brick over the east half of the front, a shop row on the west half
    1028       (way/1119478977)  three storeys of red brick flats added over the shops: three bays between pale strips
    1065       (way/29680682)    the pale limestone car showroom of 1929, a grocery today

Sources, dates and what is NOT RESOLVED: refs/survey/avenue-west-as-built.md. No names, numerals or logos: every
sign is a blank board, the flags are plain.

(u, d) in here are metres along a front from its left end, seen from the street, and metres back from it; both start
at the outline's own corner. The pieces come from west_front.py (Site, Front) and west_small.py (shop glass, doors).
"""
import math

from . import kit as K
from . import west_front as WF
from . import west_small as WS

G = None

PLAIN = {
    "aw_874_paint": (217, 216, 210), "aw_874_trim": (226, 225, 219), "aw_874_side_paint": (201, 197, 187), "aw_874_urn_stone": (236, 235, 230),
    "aw_874_frame": (43, 45, 47), "aw_874_rail_iron": (30, 31, 32), "aw_874_step_concrete": (176, 173, 165),
    "aw_1010_stucco": (221, 210, 184), "aw_1010_pier_brick": (146, 100, 86), "aw_1010_base_concrete": (169, 166, 157), "aw_1010_coping_metal": (58, 54, 51),
    "aw_1010_frame": (38, 40, 43), "aw_1010_block_paint": (168, 164, 154), "aw_1010_spandrel_brick": (111, 75, 66),
    "aw_1027_brick": (106, 75, 65), "aw_1027_side_brick": (142, 108, 92), "aw_1027_field_paint": (138, 74, 67), "aw_1027_worn_paint": (146, 96, 84),
    "aw_1027_band_paint": (174, 167, 169), "aw_1027_fascia": (58, 53, 53), "aw_1027_frame": (211, 211, 207), "aw_1027_sill_stone": (150, 138, 130),
    "aw_1027_sign_green": (62, 84, 74), "aw_1027_sign_grey": (120, 122, 126), "aw_1027_sign_cream": (214, 206, 186),
    "aw_1028_wall_paint": (201, 200, 204), "aw_1028_coping_metal": (69, 70, 75), "aw_1028_frame": (31, 32, 35), "aw_1028_front_brick": (160, 104, 90), "aw_1028_strip_stone": (170, 164, 154), "aw_1028_pier_granite": (66, 68, 74), "aw_1028_rail_paint": (216, 194, 74),
    "aw_1065_stone": (207, 200, 186), "aw_1065_shade_stone": (179, 171, 157), "aw_1065_frame": (74, 59, 48), "aw_1065_sign_dark": (38, 38, 42), "aw_1065_sign_white": (232, 230, 222),
    "aw_1065_niche_pane_panel_blank": (157, 181, 165), "aw_1065_niche_rust_panel_blank": (168, 103, 76), "aw_1065_red_sign": (142, 52, 46), "aw_1065_yard_brick": (140, 88, 72),
    "aw_flag_banner": (226, 228, 230), "aw_flag_banner_blue": (72, 88, 122),
    "block_d3cbbe": (211, 203, 190),                # the block courses of 1065's long side (the name asks for that surface)
}
R874, R1010, R1027, R1028, R1065 = "way/1189678818", "way/29591283", "way/29588471", "way/1119478977", "way/29680682"
GLASS = WF.GLASS


# ---- shared pieces ------------------------------------------------------------------------------

def front_of(s, ny):
    """The outline's longest edge that faces the avenue (ny: -1 south, 1 north), as a Wall."""
    n = len(s.raw)
    return max((K.Wall(s.raw[i], s.raw[(i + 1) % n]) for i in range(n)), key=lambda w: w.L if w.n[1] * ny > .9 else 0)


def tall(w):
    """The same wall, drawing what is only seen from above too."""
    return K.Wall(w.a, w.b, tops=True)


def shopglass(f, u0, u1, y0, y1, lites, bars=(), frame="ws_dark_frame", depth=.25, door=None, floor=0.0, bulk=None, side=None, hours=(16.4, 22.0), light="lit_soft"):
    """A glazed opening in a Front, down to the floor: glass from y0 up (so that the game shows its room), a bulkhead
    under it, and door = (middle, leaves, leaf width, height) set into it with a light over it."""
    s, w = f.s, f.w
    m = s.m
    foot = floor + .02
    f.recess(u0, u1, foot if door or bulk else y0, y1, depth, side)
    b = w.out(-depth)
    parts = [(u0, u1)]
    if door:
        c, leaves, lw, h = door
        a, z = c - leaves * lw / 2, c + leaves * lw / 2
        parts = [(u0, a - .04), (z + .04, u1)]
        for x in (a, z):                                            # the posts the leaves hang on
            b.box(m, frame, x - .05, x + .05, foot, floor + h, 0, .07, "flr")
        WS.glass_doors(m, s.ctx, w, c, -depth, leaves, lw, h, y=floor, frame=frame, light=light, hours=hours)
        WS.glaze(m, s.ctx, w, (a - .04, z + .04, floor + h, y1), -depth, max(1, round((z - a) / 1.6)), [y for y in bars if y > floor + h + .3], frame, light, hours)
    for a, z in parts:
        if z - a < .3:                                              # (too narrow for glass: a frame member)
            b.rect(m, frame, a, z, foot, y1, .02)
            continue
        n = max(1, round(lites * (z - a) / (u1 - u0)))
        WS.glaze(m, s.ctx, w, (a, z, y0, y1), -depth, n, bars, frame, light, hours)
        if (door or bulk) and y0 - foot > .05:
            b.rect(m, bulk or frame, a, z, foot, y0, .02)
            K.trim(s.c, b, [(z, y0 - .02), (a, y0 - .02)], [(-.03, .02), (-.03, .07), (.03, .07), (.03, .02)], frame)


def lamp(s, w, u, y, wide=.2, h=.4, o=0.0, d=.14):
    """A plain wall lamp, lit after dark."""
    w.box(s.d, "kit_lamp", u - wide / 2, u + wide / 2, y, y + h, o, o + d, "flrtb")
    w.box(s.c, "kit_bronze", u - wide / 2 - .02, u + wide / 2 + .02, y - .04, y, o, o + d + .02, "flrtb")
    w.box(s.c, "kit_bronze", u - wide / 2 - .02, u + wide / 2 + .02, y + h, y + h + .04, o, o + d + .02, "flrtb")
    n = math.ceil(h / .5)                                           # (what is over half a metre tall counts as a window: lit in pieces)
    for k in range(n):
        K.glow(s.ctx, w, K.Rect(u - wide / 2, u + wide / 2, y + h * k / n, y + h * (k + 1) / n), o + d + .01, "lit_warm")


# ---- 874-880 ------------------------------------------------------------------------------------

def b874(s):
    P, T, F, IR, ST = "aw_874_paint", "aw_874_trim", "aw_874_frame", "aw_874_rail_iron", "aw_874_step_concrete"
    side = "aw_874_side_paint"
    fr = front_of(s, 1)
    L, D = fr.L, 81.0
    head = s.block(WF.plot(fr, [(0, 0), (L, 0), (L, 29), (19.3, 29), (19.3, 21.75), (0, 21.8)]), 7.1, side,
                   out=[.3, .3, 0, .3, .3, 0], skip=(0,), par=1.4, roof="roof_light")
    wing = s.block(WF.plot(fr, [(8.4, 29), (L, 29), (L, D), (8.4, D)]), 7.6, side, out=[0, .3, .3, .3], par=.3, roof="roof_light")
    w = head[0]
    t = tall(w)
    L = w.L - .3                                                    # (the wall runs on to the side wall's face)
    cs = [.45 + (L - .8) * k / 5 for k in range(6)]                 # pilasters at equal pitch, 6.4 m
    FL, GT = .60, 4.4
    f = WF.Front(s, w, P, -.2, 7.1)
    hours = (16.4, 22.0)
    for k in range(5):
        a, b = cs[k] + .46, cs[k + 1] - .46
        c = (a + b) / 2
        if k == 0:                                                  # a solid wall over a low dark window
            f.win(a + .5, b - .5, .75, 2.1, (1 / 3, 2 / 3), (), F, .2, bar=.07, lit="shop", sill=T)
            K.panel(s.d, w, K.Rect(a + .3, b - .3, 2.6, 4.1), P, .025, .06)
        elif k == 4:
            shopglass(f, a, b, .45, GT, 4, (3.3,), F, .3, bulk=T, hours=hours)
        else:
            door = {2: (c, 2, .92, 2.2), 3: (c - .3, 2, .92, 2.2)}.get(k)
            shopglass(f, a, b, FL + .22, GT, 4, (3.3,), F, .3, door=door, floor=FL, bulk=T, hours=hours)
    f.done()
    x1 = w.L
    # pilasters with small capitals, the entablature, the plain parapet with its cap
    for u in cs:
        w.box(s.m, T, u - .4, u + .4, -.2, GT, 0, .2, "flr")
        w.box(s.d, T, u - .46, u + .46, 0, .95 if 6 < u < 27.5 else .4, 0, .26, "flrt")
        line = w.returns(u - .4, u + .4, .2, 0)
        K.sweep(s.d, line, [(0, 0), (.03, 0), (.03, .06), (0, .06)], T, GT - .5, ends=False, tops=True)
        K.sweep(s.d, line, [(0, 0), (.03, .02), (.1, .14), (.1, .24), (0, .24)], T, GT - .24, ends=False)
        for k in range(5):
            x = u - .24 + .12 * k
            w.box(s.c, T, x - .022, x + .022, GT - .4, GT - .26, .2, .225, "flrb")
        w.rect(s.c, "aw_874_side_paint", u - .27, u + .27, 1.15, 1.17, .204)
    w.box(s.m, T, 0, x1, GT, GT + .5, 0, .22, "flrb")
    w.box(s.d, T, 0, x1, GT + .2, GT + .24, .22, .25, "ftb")
    ends = [w.at(0), w.at(x1)]
    K.sweep(s.m, ends, [(0, 0), (.24, .02), (.30, .12), (.50, .16), (.54, .36), (0, .42)], T, GT + .5, tops=True)
    K.dentils(s.c, ends, GT + .68, T, .09, .1, .08, .2, .22, effort=1)
    K.sweep(s.m, ends, [(0, 0), (.08, 0), (.08, .12), (-.36, .14)], T, 7.02, tops=True)
    for i in (1, 2):
        head[i].box(s.d, T, 0, head[i].L, 7.02, 7.14, 0, .06, "ftb")
    for k in range(5):
        K.panel(s.d, w, K.Rect(cs[k] + .75, cs[k + 1] - .75, 5.65, 6.7), P, .025, .06)
    URN = [(.15, 0), (.15, .06), (.07, .1), (.06, .18), (.17, .27), (.23, .42), (.24, .55), (.19, .62), (.22, .66), (.12, .74), (.05, .78), (.045, .84), (0, .9)]
    for u in cs:
        t.box(s.m, T, u - .4, u + .4, 5.32, 7.02, 0, .1, "flr")
        t.box(s.m, T, u - .34, u + .34, 7.14, 7.4, -.36, .08, "flrkt")
        K.lathe(s.m, t, (u, 7.4, -.14), URN, "aw_874_urn_stone", sides=8, back=True)
        s.top = max(s.top, 8.3)
    # the terrace: a deck, two flights cut into its edge, black rails, clipped hedges at its foot
    d0, d1, e0, e1 = 6.0, 27.0, 1.3, 1.75
    stairs = [(9.0, 12.0), (15.0, 18.0)]

    def slab(u0, u1, o0, o1, y, faces="flr"):
        t.box(s.m, ST, u0, u1, -.1, y, o0, o1, faces + "t")
    LO = FL - .025                                                  # a landing behind each flight, a hair over the deck: so the bake
    for a, b in stairs:                                             # (collision_steps.mjs) takes them for two ways up and not for one
        slab(a, b, -.02, e0, FL)
    for a, b in t.spans(stairs, d0, d1):
        slab(a, b, -.02, e0, LO)
        slab(a, b, e0, e1, LO)
        K.pipe_rail(s.d, w, [(a + .06, LO, e1 - .08), (b - .06, LO, e1 - .08)], .95, 4, IR, .022, 1.5, effort=1)
        t.box(s.d, T, a, b, LO - .09, LO + .005, e1, e1 + .03, "ftb")
        if b - a > 1.5:
            WS.shrubs(s.m, t, a + .15, b - .15, e1 + .08, e1 + .5, -.05, .8, max(2, round((b - a) / 1.3)), 1, True)
    for a, b in stairs:
        for k in (1, 2, 3):
            slab(a, b, e0 + .3 * (k - 1), e0 + .3 * k, FL - .15 * k)
            t.box(s.c, ST, a, b, FL - .15 * k - .04, FL - .15 * k + .004, e0 + .3 * k, e0 + .3 * k + .02, "ftb")
        for u in (a + .07, b - .07):
            K.pipe_rail(s.d, w, [(u, FL, e0 - .25), (u, FL, e0), (u, .05, e0 + .95)], .9, 1, IR, .026, 1.2, effort=1)
    for u in (d0 + .06, d1 - .06):
        K.pipe_rail(s.d, w, [(u, FL, .3), (u, FL, e1 - .08)], .95, 4, IR, .022, 1.4, effort=1)
    # behind: plain walls; two service doors on the yard (what is really there is not known)
    q = wing[2]
    WF.door(s, q, q.L * .3, 1.1, 2.2, "kit_grey", glazed=False)
    K.panel(s.d, q, K.Rect(q.L * .55, q.L * .55 + 3.2, .02, 3.0), "kit_grey", .03, .1)
    for x in range(1, 12):
        q.rect(s.c, "kit_dark", q.L * .55 + .1, q.L * .55 + 3.1, .02 + .25 * x, .03 + .25 * x, .034)
    for d in range(36, 80, 9):                                      # skylights down the wing's middle
        s.plant(fr, 20.6, d, 1.0, 1.6, 7.3, 7.9, "aw_874_side_paint")


# ---- 1010 ---------------------------------------------------------------------------------------

def arched(f, u0, u1, y0, y, rise, frame, depth=.22, side=None):
    """A window under a segmental arch, set back in a Front, with five lights."""
    s, w = f.s, f.w
    arch = K.arch_points("segmental", u0, u1, y, rise / (u1 - u0), 8)
    arch = arch if arch[0][0] < arch[-1][0] else arch[::-1]
    f.polys.append([(u0, y0)] + arch + [(u1, y0)])                  # clockwise, as Front's own holes
    ring = [(u0, y0), (u1, y0)] + arch[::-1]
    t, side = tall(w), side or f.mat
    for p, q in zip(ring, ring[1:] + ring[:1]):
        t.face(s.m, side, [p + (0,), q + (0,), q + (-depth,), p + (-depth,)])
    b = w.out(-depth)
    b.shape(s.m, GLASS, ring)
    K.trim(s.d, b, [(u1, y0)] + arch[::-1] + [(u0, y0)], [(0, .06), (.07, .06)], frame, closed=True)
    WF.sash(s, b, u0, u1, y0, y + .02, (.2, .4, .6, .8), (), frame, .07, near=False)
    for t in (.2, .4, .6, .8):                                      # the bars go on up to the curve
        b.rect(s.d, frame, u0 + (u1 - u0) * t - .028, u0 + (u1 - u0) * t + .028, y, y + rise * (.93 if .3 < t < .7 else .6), .05)
    s.light(b, u0 + .1, u1 - .1, y0 + .1, y, 0, "shop")
    K.sweep(s.d, [w.at(u0 - .1), w.at(u1 + .1)], [(0, 0), (.1, 0), (.1, .09), (0, .11)], "aw_1010_base_concrete", y0 - .1, tops=True)


class Front(WF.Front):
    """A Front whose holes may have any outline (polys, clockwise)."""

    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.polys = []

    def done(self):
        w = self.w
        ring = [(self.u0, self.y0), (self.u1, self.y0), (self.u1, self.y1), (self.u0, self.y1)]
        holes = [[(a, c), (a, e), (b, e), (b, c)] for a, b, c, e in self.holes] + self.polys
        K._block(self.m.prim(self.mat), lambda q: w.P(q[0], q[1], 0), (w.n[0], 0.0, -w.n[1]), [ring, *holes])


def b1010(s):
    C, B, BS, CO, F = "aw_1010_stucco", "aw_1010_pier_brick", "aw_1010_base_concrete", "aw_1010_coping_metal", "aw_1010_frame"
    N, SP = "aw_1010_block_paint", "aw_1010_spandrel_brick"
    fr = front_of(s, 1)
    L = fr.L
    HD, TW, TD, HALL, TOW = 19.0, 32.4, 5.2, 5.7, 8.1
    # the hall goes round the tower, which stands in its west corner
    hall = s.block(WF.plot(fr, [(0, 0), (TW, 0), (TW, TD), (L, TD), (L, HD), (0, HD)]), HALL, C, out=[.3, 0, 0, .3, 0, .3], skip=(0, 1, 2, 3, 4), par=.15, cap=CO)
    tower = s.block(WF.plot(fr, [(TW, 0), (L, 0), (L, TD), (TW, TD)]), TOW, C, out=[.3, .3, .1, .1], skip=(0, 1), mats={2: C, 3: C}, par=.4, cap=CO)
    block = s.block(WF.plot(fr, [(0, HD), (L, HD), (L, 38.2), (27, 38.2), (27.1, 43), (18.7, 43.1), (18.7, 38.4), (0, 38.4)]), 20.8, N,
                    out=[0, .3, .3, .3, .3, .3, .3, .3], skip=(0,), par=1.3, cap=CO, roof="roof_gravel")

    def pier(w, u, y1=HALL + .5, wide=.7, o=.25):
        t = tall(w)
        t.box(s.m, B, u - wide / 2, u + wide / 2, -.2, y1, -.3 if y1 > HALL + .3 else 0, o, "flrk" if y1 > HALL + .3 else "flr")
        t.box(s.d, CO, u - wide / 2 - .04, u + wide / 2 + .04, y1, y1 + .08, -.34, o + .04, "flrkt")
        t.box(s.m, B, u - wide / 2, u + wide / 2, y1 - .01, y1, -.3, o, "t")
        w.box(s.d, BS, u - wide / 2 - .03, u + wide / 2 + .03, -.1, 1.35, 0, o + .03, "flrt")
        for y in (4.42, 5.3):                                       # two thin pale courses
            w.box(s.d, BS, u - wide / 2 - .01, u + wide / 2 + .01, y, y + .07, 0, o + .01, "flr")
        for k in (1, 2):                                            # raked joints of the brick near the head
            w.box(s.c, "aw_1010_spandrel_brick", u - wide / 2 - .012, u + wide / 2 + .012, y1 - .16 * k - .06, y1 - .16 * k, 0, o + .012, "flrtb")
        lamp(s, w, u, 4.8, .16, .38, o)
    # the avenue: seven bays between eight piers
    w = hall[0]
    f = Front(s, w, C, -.2, HALL)
    x0, pitch = 1.0, (TW - .4 - 1.0) / 7
    for k in range(7):
        a, b = x0 + pitch * k + .35, x0 + pitch * (k + 1) - .35
        door = ((a + b) / 2, 2, .92, 2.25) if k == 5 else None     # (the second bay from the tower has tall upright bars only: taken for the way in)
        shopglass(f, a, b, .42, 4.5, 4, (1.45, 2.5, 3.5) if not door else (3.5,), F, .25, door=door, bulk=BS)
    f.done()
    for k in range(8):
        pier(w, x0 + pitch * k)
    w.box(s.d, CO, 0, w.L, HALL - .1, HALL + .03, 0, .07, "fbt")
    # the tower
    for i, w, us in ((0, tower[0], None), (1, tower[1], None)):
        a, b = 1.0, w.L - 1.0
        f = Front(s, w, C, -.2, TOW)
        shopglass(f, a, b, .3, 4.3, 5 if i == 0 else 3, (3.3,), F, .3, door=((a + b) / 2, 2, .92, 2.25) if i == 0 else None, bulk=BS)
        arched(f, a + .15, b - .15, 5.4, 6.3, .75, F)
        f.done()
        for u in (.42, w.L - .42):
            pier(w, u, TOW - .28, .84, .16)
        w.box(s.d, CO, -.05, w.L + .05, TOW - .1, TOW + .05, 0, .09, "flrbt")
        w.box(s.d, C, 0, w.L, 4.55, 4.7, 0, .06, "fbt")
    # the side street: the hall goes on, one very wide window
    w = hall[3]
    f = Front(s, w, C, -.2, HALL)
    f.win(1.6, w.L - 1.6, 1.6, 4.4, tuple(k / 8 for k in range(1, 8)), (.35, .68), F, .22, bar=.08, lit="shop", sill=BS)
    f.done()
    w.box(s.d, BS, 0, w.L, -.1, .5, 0, .04, "ft")
    w.box(s.d, CO, 0, w.L, HALL - .1, HALL + .03, 0, .07, "fbt")
    K.sweep(s.d, [hall[5].a, hall[5].b], [(0, 0), (.07, 0), (.07, .13), (0, .13)], CO, HALL - .1)
    for u, d, hu, hd, y in ((6, 9, 1.2, .9, 6.9), (13, 12, 1.4, 1.0, 7.3), (21, 8, 1.0, .8, 6.7), (27, 13, 1.3, 1.1, 7.5), (35, 12, 3.6, 1.6, 7.8)):
        s.plant(fr, u, d, hu, hd, 5.55, y)
    # the high block: five bays of wide six-light windows over brown spandrels
    w = block[0]
    f = Front(s, w, N, 5.5, 20.8)
    cs = [u + .3 for u in (5.9, 12.9, 20.0, 26.7, 33.9)]
    rows = [(5.76, 7.4), (9.0, 11.3), (12.9, 15.2), (16.8, 19.1)]
    six = tuple(k / 6 for k in range(1, 6))
    for y0, y1 in rows:
        for c in cs:
            f.win(c - 2.7, c + 2.7, y0, y1, six, (.28,) if y0 > 8 else (), F, .16, bar=.08, lit="office")
            if y0 > 8:
                w.rect(s.m, SP, c - 2.7, c + 2.7, y0 - .75, y0 - .06, .012)
                w.box(s.d, "aw_1010_base_concrete", c - 2.76, c + 2.76, y0 - .07, y0, 0, .07, "fbt")
    f.done()
    # sides and back have not been seen: the same windows, laid on plainly (INFERRED)
    for i, n in ((1, 3), (7, 3), (2, 2), (6, 2), (4, 1)):
        q = block[i]
        WF.flat_grid(s, q, n, [y for y, _ in ((1.3, 0), (5.1, 0), (9.0, 0), (12.9, 0), (16.8, 0))], min(5.4, q.L / n - 1.3), 2.3, us=(.25, .5, .75), frame=F, lit="office")
        for y in (5.1, 9.0, 12.9, 16.8):
            for c in WF.even(n, 0, q.L):
                h = min(5.4, q.L / n - 1.3) / 2
                q.rect(s.d, SP, c - h, c + h, y - .75, y - .06, .012)
    for i in range(8):
        block[i].box(s.d, CO, 0, block[i].L, 20.68, 20.84, 0, .07, "fbt")
    WF.door(s, block[3], block[3].L / 2, 1.1, 2.2, "kit_grey", glazed=False)
    s.plant(fr, 23, 39.5, 3.4, 2.8, 19.5, 22.9, N)
    s.plant(fr, 9, 33, 2.6, 2.2, 19.5, 22.0, N)
    s.plant(fr, 33, 32, 2.0, 1.6, 19.5, 21.8)


# ---- 1027-1033 ----------------------------------------------------------------------------------

def b1027(s):
    B, SB, FI, BA, FA, F, SI = "aw_1027_brick", "aw_1027_side_brick", "aw_1027_field_paint", "aw_1027_band_paint", "aw_1027_fascia", "aw_1027_frame", "aw_1027_sill_stone"
    fr = front_of(s, -1)
    L, D, um, top = fr.L, 51.85, 15.0, 15.1
    lo = s.block(WF.plot(fr, [(0, 0), (um, 0), (um, 8), (19, 8), (19, 33), (0, 33)]), 5.7, SB, out=[.3, 0, 0, 0, 0, 0], skip=(0, 1, 2, 3), cap=FA, par=.35)
    s.block(WF.plot(fr, [(0, 33), (19, 33), (19, 41), (um, 41), (um, D), (0, D)]), 4.6, SB, out=[0, 0, 0, 0, .3, 0], skip=(0, 1, 2, 3), cap=FA, par=.3)
    hi = s.block(WF.plot(fr, [(um, 0), (L, 0), (L, D), (um, D), (um, 41), (20.5, 41), (20.5, 8), (um, 8)]), top, SB,
                 out=[.3, 0, .3, 0, 0, 0, 0, 0], skip=(0, 1, 7), cap="aw_1027_fascia", par=.5)
    s.block(WF.plot(fr, [(19, 8), (20.5, 8), (20.5, 41), (19, 41)]), 12.4, SB, y0=4.4, out=[0] * 4, skip=(0, 1, 2), par=.2, base=0)
    # the brick front: three storeys of narrow and wide sashes over the painted band
    w = hi[0]
    f = Front(s, w, B, 5.6, top)
    for y in (5.95, 9.1, 12.25):
        for u, wide in ((16.3, .9), (17.8, .9), (20.6, 1.7), (23.6, .9), (25.1, 1.7), (27.6, .9), (29.2, 1.7)):
            c = u - um
            f.win(c - wide / 2, c + wide / 2, y, y + 1.5, (.5,) if wide > 1 else (), (.5,), F, .15, bar=.06, sill=SI)
            if y < 9:
                K.head(s.c, w, K.Rect(c - wide / 2, c + wide / 2, y, y + 1.5), "soldier", B, .22, .015)
    f.done()
    for u, y in ((20.6, 5.95), (29.2, 9.1), (25.1, 12.25)):          # air conditioners in a few of them
        w.box(s.d, "kit_white", u - um - .3, u - um + .3, y + .07, y + .48, -.1, .22, "flrtb")
        for k in range(6):
            w.rect(s.c, "kit_steel", u - um - .25, u - um + .25, y + .12 + .055 * k, y + .135 + .055 * k, .224)
    w.box(s.m, "aw_1027_fascia", -.02, w.L, top - .06, top + .08, -.3, .05, "flrbt")
    w.box(s.m, BA, 0, w.L, 4.0, 5.6, 0, .06, "flrtb")
    # its shops, and the door to the flats at u 22.4 (ESTIMATE)
    g = Front(s, w, BA, -.2, 4.0)
    ds = 22.4 - um
    for a, b, sign, k in ((.5, ds - .8, "aw_1027_sign_green", 0), (ds + .8, w.L - .45, "aw_1027_sign_cream", 1)):
        shopglass(g, a, b, .5, 2.95, max(4, round((b - a) / 1.4)), (2.45,), "ws_dark_frame", .3, door=(b - 1.6 if k == 0 else a + 1.6, 1, .95, 2.3), bulk=FA)
        w.box(s.m, sign, a, b, 3.12, 3.82, 0, .12, "flrb")
        K.frame(s.c, w, FA, K.Rect(a, b, 3.12, 3.82), K.Rect(a + .05, b - .05, 3.17, 3.77), .15, .12)
        for u in WF.even(3, a, b):
            K.gooseneck(s.c, w, u, 4.15, reach=.55)
    e = g.recess(ds - .55, ds + .55, .02, 2.75, .5, back=GLASS)
    WF.door(s, e, ds, 1.0, 2.2)
    s.light(e, ds - .45, ds + .45, 2.25, 2.7, 0, "home")
    g.done()
    # the side over the shop roofs: no windows, bare mottled brick on top, a big faded red field below it
    W = K.Wall(hi[7].a, hi[7].b)
    W.rect(s.m, SB, 0, W.L, 5.3, top)
    W.rect(s.m, FI, .35, W.L - .35, 5.6, 12.0, .012)
    r = s.r
    for k in range(12):                                             # worn through at its edges
        u, y = .5 + r.random() * (W.L - 1.8), 5.9 + r.random() * 5.6
        W.rect(s.d, "aw_1027_worn_paint", u, u + .5 + r.random() * .8, y, y + .2 + r.random() * .5, .018)
    for k in range(9):
        u, y = .3 + r.random() * (W.L - 1.6), 12.2 + r.random() * 2.2
        W.rect(s.d, "aw_1027_brick", u, u + .4 + r.random() * .9, y, y + .14 + r.random() * .4, .012)
    # the light well and the back: plain sashes (INFERRED)
    WF.flat_grid(s, hi[5], 8, (12.75,), 1.0, 1.3, us=(), frame=F)
    WF.flat_grid(s, hi[2], 5, (5.95, 9.1, 12.25), 1.0, 1.5, us=(), frame=F)
    WF.door(s, hi[2], 3.0, 1.0, 2.2, "kit_grey", glazed=False)
    # the shop row
    w = lo[0]
    g = Front(s, w, "aw_1027_side_brick", -.2, 5.7)
    n, bw = 3, w.L / 3
    for k in range(n):
        a, b = bw * k + .3, bw * (k + 1) - .3
        shopglass(g, a, b, .5, 3.3, 4, (2.6,), "ws_dark_frame", .3, door=(b - .85, 1, .95, 2.35), bulk=FA)
        w.box(s.m, ("aw_1027_sign_grey", "aw_1027_sign_cream", "aw_1027_sign_green")[k], a, b, 3.55, 4.35, 0, .13, "flrb")
        K.frame(s.c, w, FA, K.Rect(a, b, 3.55, 4.35), K.Rect(a + .05, b - .05, 3.6, 4.3), .16, .13)
    g.done()
    w.box(s.m, FA, 0, w.L, 4.5, 5.5, 0, .1, "flrb")
    w.box(s.d, "aw_1027_sill_stone", 0, w.L, 5.5, 5.72, -.02, .16, "flrtb")
    for u in [bw * k for k in range(1, n)]:
        w.box(s.d, FA, u - .12, u + .12, 0, 4.5, 0, .06, "flr")
    s.plant(fr, 6, 14, 1.2, .9, 5.35, 6.7)
    s.plant(fr, 11, 24, 1.0, .8, 5.35, 6.5)
    s.plant(fr, 26, 22, 1.6, 2.2, 14.6, 16.9, SB)


# ---- 1028 ---------------------------------------------------------------------------------------

def b1028(s):
    """The front as a letting page's picture shows it: brick between pairs of thin pale strips, wide three-part windows,
    a pale course over the shop storey, black glazing between piers of dark granite, the way to the flats at the west end."""
    P, CO, F, B = "aw_1028_wall_paint", "aw_1028_coping_metal", "aw_1028_frame", "aw_1028_front_brick"
    ST, GR = "aw_1028_strip_stone", "aw_1028_pier_granite"
    fr = front_of(s, 1)
    L, D, top = fr.L, 21.4, 13.4
    w4 = s.block(s.raw, top, P, out=[.3 if abs(K.Wall(s.raw[i], s.raw[(i + 1) % 4]).n[1]) > .9 else 0 for i in range(4)],
                 skip=[i for i in range(4) if K.Wall(s.raw[i], s.raw[(i + 1) % 4]).n[1] > .9], par=.25, cap=CO, roof="roof_light")
    w = max(w4, key=lambda q: q.n[1])
    back = min(w4, key=lambda q: q.n[1])
    HEAD, FOOT = 3.7, 4.05                                          # the black lintel over the shops
    x = [w.L * k / 3 for k in range(4)]
    up = Front(s, w, B, FOOT, top)
    strips = [(.08, .22), (.72, .86)] + [(c + e, c + e + .14) for c in x[1:3] for e in (-.42, .28)] + [(w.L - .86, w.L - .72), (w.L - .22, w.L - .08)]
    bays = [(strips[2 * k + 1][1], strips[2 * k + 2][0]) for k in range(3)]
    for y in (4.95, 7.85, 10.75):
        for a, z in bays:
            c = (a + z) / 2
            up.win(c - 1.95, c + 1.95, y, y + 1.5, (.29, .71), (), F, .16, bar=.07, sill=CO)
            b = w.out(-.16)
            for u0, u1 in ((c - 1.88, c - .85), (c + .85, c + 1.88)):    # the narrow lights are split at half height
                b.rect(s.d, F, u0, u1, y + .72, y + .78, .05)
                if y < 9:
                    b.box(s.c, F, u0, u1, y + .72, y + .78, 0, .05, "tb")
    up.done()
    for a, z in strips:
        w.box(s.m, ST, a, z, FOOT, top - .16, 0, .035, "flr")
        for y in (7.3, 10.2):                                       # a small dark outlet on each strip at two floors
            w.box(s.c, CO, a - .02, z + .02, y, y + .12, .035, .11, "flrtb")
    for a, z in bays:
        w.box(s.d, ST, a, z, 4.4, 4.54, 0, .05, "ftb")
    g = Front(s, w, GR, -.2, FOOT)
    for k in range(3):
        a, z = max(.8, x[k] + .4), min(w.L - .8, x[k + 1] - .4)
        if k == 2:                                                  # half a shop, and the hall of the flats
            m = (a + z) / 2
            shopglass(g, a, m - .12, .4, HEAD, 2, (2.4,), F, .25, bulk=GR)
            shopglass(g, m + .12, z, .4, HEAD, 2, (2.4,), F, .25, door=(z - .62, 1, 1.0, 2.36), bulk=GR, hours=(16.2, 30.0))
        else:                                                       # (where these two have their doors is not known)
            shopglass(g, a, z, .4, HEAD, 4, (2.4,), F, .25, door=(z - .62, 1, 1.0, 2.36), bulk=GR)
    g.done()
    w.box(s.m, F, 0, w.L, HEAD, FOOT, 0, .07, "flrtb")
    for u in (.47, x[1], x[2], w.L - .47):                           # black tube lamps that shine down
        w.box(s.d, F, u - .08, u + .08, 4.62, 5.2, .05, .21, "flrt")
        w.box(s.d, "kit_lamp", u - .07, u + .07, 4.58, 4.62, .06, .2, "flrb")
        K.glow(s.ctx, w, K.Rect(u - .07, u + .07, 4.56, 4.64), .215, "lit_warm")
    for q in w4:
        q.box(s.d, CO, 0, q.L, top - .16, top + .05, 0, .05, "fbt")
    WF.flat_grid(s, back, 3, (5.1, 8.1, 11.1), 4.0, 1.4, us=(.25, .75), frame=F)
    WF.door(s, back, 2.0, 1.0, 2.2, "kit_grey", glazed=False)
    # two roof houses; the east one stands flush with the side wall
    s.plant(fr, 1.8, 9.3, 1.79, 2.5, 13.1, 16.0, P)
    s.plant(fr, 13.7, 9.8, 2.7, 4.5, 13.1, 16.0, P)
    s.plant(fr, 13.2, 9.6, 1.6, 2.2, 16.0, 17.7)
    for u, d, hu, hd in ((1.8, 9.3, 1.79, 2.5), (13.7, 9.8, 2.7, 4.5)):
        s.ctx.record(WF.plot(fr, [(u - hu, d - hd), (u + hu, d - hd), (u + hu, d + hd), (u - hu, d + hd)]), 13.1, 16.0)
    t = tall(fr)
    K.pipe_rail(s.d, t, [(.35, 13.15, -12.2), (.35, 13.15, -20.6), (L - .5, 13.15, -20.6)], 1.05, 2, "aw_1028_rail_paint", .025, 2.0, effort=0)


# ---- 1065 ---------------------------------------------------------------------------------------

Y1065, TOP1065 = 8.1, 8.9


def b1065(s):
    S, SH, F = "aw_1065_stone", "aw_1065_shade_stone", "aw_1065_frame"
    raw, n = s.raw, len(s.raw)
    ws = [K.Wall(raw[i], raw[(i + 1) % n]) for i in range(n)]
    east = max(range(n), key=lambda i: ws[i].n[0] * ws[i].L)
    west = min(range(n), key=lambda i: ws[i].n[0] * ws[i].L)
    rear = max(range(n), key=lambda i: ws[i].n[1] * ws[i].L)
    souths = sorted((i for i in range(n) if ws[i].n[1] < -.9 and ws[i].L > 10), key=lambda i: ws[i].a[1])
    fwd, sett = souths[0], souths[1]
    turn = next(i for i in range(n) if i not in (east, west, rear, fwd, sett) and ws[i].L > 1)
    # the east side is drawn on the outline: the pavement of the side street runs half a metre from it
    skip = (east, west, rear, fwd, sett, turn)
    w = s.block(raw, TOP1065, S, out=[0 if i == east else .3 for i in range(n)], skip=skip, par=TOP1065 - Y1065, cap=SH)

    def pier(q, u, wide=.8, tip=9.5, o=.18):
        """A flat pier that rises over the parapet and steps in to a narrow tip."""
        t, e = tall(q), wide / 2
        a, b = max(0, u - e), min(q.L, u + e)
        u, e = (a + b) / 2, (b - a) / 2
        neck = tip - .5
        t.box(s.m, S, a, b, -.2, TOP1065, 0, o, "flr")
        t.box(s.m, S, a, b, TOP1065, neck, -.32, o, "flrkt")
        t.box(s.m, S, u - e * .62, u + e * .62, neck, tip - .22, -.26, o - .03, "flrkt")
        t.box(s.m, S, u - e * .3, u + e * .3, tip - .22, tip, -.2, o - .06, "flrkt")
        t.box(s.d, S, u - e * .36, u + e * .36, .55, neck, o, o + .035, "flrt")
        for x in (-.18, 0, .18):                                    # three flutes in the middle strip
            t.box(s.c, SH, u + e * x - .018, u + e * x + .018, 5.7, neck - .1, o + .035, o + .045, "flr")
        t.box(s.d, S, a - .03, b + .03, -.1, .42, 0, o + (.04 if o > .1 else .015), "flrt")     # (the pavement of the side street runs into the wall)

    def bands(q, gaps=()):
        """The carved band over the glass (its ornament is not known: a plain raised band), the fluted band under the coping."""
        for a, b in q.spans(gaps):
            q.box(s.d, S, a, b, 5.7, 5.95, 0, .07, "ftb")
            q.box(s.d, SH, a, b, 8.3, 8.6, 0, .03, "ftb")
            m = max(1, round((b - a) / .34))
            for k in range(m):
                x = a + (b - a) * (k + .5) / m
                q.box(s.c, S, x - .07, x + .07, 8.31, 8.59, .03, .055, "flrb")
            q.box(s.c, SH, a, b, 5.78, 5.87, .07, .085, "ftb")
        q.box(s.m, SH, 0, q.L, TOP1065 - .12, TOP1065 + .03, -.02, .08, "flrtb")

    def showroom(f, a, b, y0, y1, bar, parts, door=None):
        """Bronze-framed glass almost from the pavement up: main divisions, a heavy bar, thin mullions between."""
        shopglass(f, a, b, y0, y1, parts * 2, (bar,), F, .28, door=door, bulk=S, hours=(16.2, 23.0))
        g = f.w.out(-.28)
        for k in range(1, parts):
            x = a + (b - a) * k / parts
            if door and abs(x - door[0]) < door[1] * door[2] / 2 + .1:
                g.box(s.d, F, x - .06, x + .06, door[3] + .1, y1, .05, .12, "flr")
            else:
                g.box(s.d, F, x - .06, x + .06, y0, y1, .05, .12, "flr")
        g.box(s.d, F, a, b, bar - .07, bar + .07, .05, .11, "ftb")

    # ---- the forward front: two walls of glass, the narrow stepped centre between them
    q = w[fwd]
    x0 = .3                                                         # u of the sheet = u of this wall - x0: it starts at the return's face
    f = Front(s, q, S, -.2, TOP1065)
    U = lambda u: u + x0
    showroom(f, U(2.1), U(14.75), .35, 5.3, 4.0, 5)
    showroom(f, U(19.05), U(27.7), .35, 5.3, 4.0, 4)
    a, b = U(27.95), U(30.4)                                        # the way in: a recess under a blank white board
    shopglass(f, a, b, .35, 5.3, 2, (4.0,), F, .9, door=((a + b) / 2, 2, 1.0, 2.4), hours=(16.2, 23.0))
    q.box(s.m, "aw_1065_sign_white", a, b, 2.5, 3.1, -.5, .02, "fbt")
    c = U(16.9)
    f.recess(c - .75, c + .75, .02, 2.9, .5, SH, "aw_1065_frame")
    d = q.out(-.5)
    WF.door(s, d, c, 1.1, 2.3, F)
    d.rect(s.m, GLASS, c - .5, c + .5, .25, 2.2, .02)
    s.light(d, c - .45, c + .45, .4, 2.15, .02, "shop")
    f.done()
    t = tall(q)
    for u in (15.4, 18.4):
        pier(q, U(u), .8, 10.1, .26)
        t.box(s.m, S, U(u) - .27, U(u) + .27, 9.6, 9.9, -.3, .22, "flrkt")
        lamp(s, q, U(u), 4.6, .3, .75, .3, .16)
    # the stepped gable, thick enough to stand over the parapet
    steps = [(c - 1.1, TOP1065), (c + 1.1, TOP1065), (c + 1.1, 9.6), (c + .8, 9.6), (c + .8, 10.1), (c + .5, 10.1), (c + .5, 10.5), (c + .22, 10.5), (c + .22, 10.8),
             (c - .22, 10.8), (c - .22, 10.5), (c - .5, 10.5), (c - .5, 10.1), (c - .8, 10.1), (c - .8, 9.6), (c - 1.1, 9.6)]
    t.slab(s.m, S, steps, -.32, .14)
    r = K.Wall(q.b, q.a)
    r.shape(s.m, S, [(q.L - x, y) for x, y in steps][::-1], .32)
    s.top = max(s.top, 10.8)
    q.box(s.m, S, c - 1.1, c - .24, 2.95, TOP1065, 0, .14, "flrb")
    q.box(s.m, S, c + .24, c + 1.1, 2.95, TOP1065, 0, .14, "flrb")
    q.box(s.m, S, c - .24, c + .24, 2.95, 3.4, 0, .14, "fbt")
    q.box(s.m, S, c - .24, c + .24, 7.2, TOP1065, 0, .14, "fb")
    for k in range(6):                                              # coloured glass in the niche
        y = 3.4 + 3.8 * k / 6
        q.rect(s.m, "aw_1065_niche_rust_panel_blank" if k in (1, 4) else "aw_1065_niche_pane_panel_blank", c - .24, c + .24, y, y + 3.8 / 6, .015)
        q.box(s.c, F, c - .24, c + .24, y - .015, y + .015, .015, .04, "ftb")
    K.glow(s.ctx, q, K.Rect(c - .2, c + .2, 3.5, 7.1), .025, "lit_soft")
    for k, (h, y0, y1) in enumerate(((.95, 7.45, 7.75), (.72, 7.75, 8.05), (.48, 8.05, 8.4), (.24, 8.4, 8.8))):      # steps cut over the niche
        q.box(s.d, S, c - h, c + h, y0, y1, .14, .17 + .02 * k, "flrtb")
    for x in (-.9, -.7, -.5, .5, .7, .9):
        q.box(s.d, SH, c + x - .03, c + x + .03, 3.6, 7.2, .14, .155, "flr")
    pier(q, U(1.3), 1.6, 9.9, .2)
    pier(q, U(31.2), 1.6, 9.9, .2)
    for u in (1.3, 31.2):
        lamp(s, q, U(u), 4.6, .3, .75, .235, .16)
    bands(q, [(c - 1.95, c + 1.95)])
    q.out(-.28).rect(s.d, "aw_1065_red_sign", U(2.3), U(14.5), 1.55, 1.68, .02)

    # ---- the front set back to the west: five bays, blank dark boards on the middle three
    q = w[sett]
    f = Front(s, q, S, -.2, TOP1065)
    x1 = q.L                                                        # its right end is the inner corner
    U = lambda u: x1 + u
    ps = [-34.9, -27.9, -20.95, -13.8, -7.0, -.42]
    for k in range(5):
        a, b = U(ps[k]) + .5, U(ps[k + 1]) - .5
        showroom(f, a, b, .35, 4.9, 3.7, 3, door=((a + b) / 2, 2, 1.0, 2.4) if k == 3 else None)      # the coffee shop has its own way in (ESTIMATE: which bay)
        if k in (1, 2, 3):
            m = (a + b) / 2
            q.box(s.m, "aw_1065_sign_dark", m - 2.8, m + 2.8, 6.05, 7.65, 0, .14, "flrtb")
            K.frame(s.c, q, F, K.Rect(m - 2.8, m + 2.8, 6.05, 7.65), K.Rect(m - 2.74, m + 2.74, 6.11, 7.59), .17, .14)
    f.done()
    for u in ps:
        pier(q, U(u), .8, 9.8)
        lamp(s, q, U(u), 4.6, .3, .75, .215, .16)
    bands(q)
    forecourt(s, q)
    # the short return between the two
    q = w[turn]
    Front(s, q, S, -.2, TOP1065).done()
    bands(q)

    # ---- the side street: twelve bays, glass in the two at each end, a strip window high up in those between
    q = w[east]
    f = Front(s, q, S, -.2, TOP1065)
    ps = [.4, 9.2, 18.0, 25.8, 33.0, 40.3, 47.8, 55.0, 62.4, 70.0, 77.3, 84.5, q.L - .45]
    for k in range(12):
        a, b = ps[k] + .5, ps[k + 1] - .5
        if k in (0, 1, 10, 11):
            showroom(f, a, b, .35, 5.3, 4.0, 3)
        else:
            f.win(a + .1, b - .1, 4.7, 5.6, tuple(j / 5 for j in range(1, 5)), (), F, .2, bar=.06, lit="shop")
            q.rect(s.m, "block_d3cbbe", a, b, -.2, 4.6, .006)
    f.done()
    for k, u in enumerate(ps):
        pier(q, u, .8, 9.9 if k in (0, 1, 2, 10, 11, 12) else 9.5, .08)
    bands(q)

    # ---- the back street, on one level here (it lies 3.7 m lower): entrances below, tall glass over a blank board
    q = w[rear]
    f = Front(s, q, S, -.2, TOP1065)
    E = lambda u: 31.7 - u                                          # u of the sheet; this wall starts at the east corner
    ps = [E(u) for u in (31.3, 23.1, 14.8, 6.3, .8, -6.3, -13.2, -20.2, -27.3, -34.6)]
    for k in range(3):
        a, b = ps[k] + .55, ps[k + 1] - .55
        shopglass(f, a, b, .3, 2.45, 5, (), F, .3, door=((a + b) / 2, 2, 1.0, 2.2) if k == 0 else None, bulk=S, hours=(16.2, 23.0))
        shopglass(f, a, b, 3.4, 5.6, 5, (), F, .25, hours=(16.2, 23.0))
        q.box(s.m, "aw_1065_sign_white", a, b, 2.6, 3.2, 0, .12, "flrtb")
    f.done()
    for k, u in enumerate(ps):
        pier(q, min(max(u, .4), q.L - .4), .8, 9.8 if k < 4 else 9.5, .15)
    bands(q)

    # ---- the alley: plain, with the piers at its ends
    q = w[west]
    Front(s, q, "block_d3cbbe", -.2, TOP1065).done()
    for d in (q.L - .7, q.L - 6.5, 7.0, .5):
        pier(q, d, .8, 9.5, .12)
    bands(q)

    fr = ws[fwd]
    for u0, u1, d0, d1, y in ((14, 21.5, 46, 65, 11.6), (14, 18, 31, 45, 10.8), (14, 18, 67, 80, 10.8), (22, 25, 43, 50, 9.9), (25, 28, 54, 60, 10.2), (22.5, 26, 62, 66, 9.7)):
        s.plant(fr, (u0 + u1) / 2, (d0 + d1) / 2, (u1 - u0) / 2, (d1 - d0) / 2, Y1065, y, "mech" if y != 11.6 else SH)
    s.ctx.record(WF.plot(fr, [(14, 46), (21.5, 46), (21.5, 65), (14, 65)]), Y1065, 11.6)


def forecourt(s, q):
    """Before the set-back front: low brick posts with stone caps and a black rail between them, open at both ends and
    in the middle, and three flagpoles with plain flags."""
    t, o, S, B, I = tall(q), 3.9, "aw_1065_stone", "aw_1065_yard_brick", "aw_874_rail_iron"
    runs = [(3.0, 15.2), (19.6, 31.8)]
    for a, b in runs:
        us = [a + (b - a) * k / 4 for k in range(5)]
        for u in us:
            t.box(s.m, B, u - .22, u + .22, -.1, .85, o - .22, o + .22, "flrk")
            t.box(s.m, S, u - .28, u + .28, .85, .97, o - .28, o + .28, "flrkt")
        for u, z in zip(us, us[1:]):
            for y in (.3, .74):
                t.box(s.m, I, u + .22, z - .22, y, y + .05, o - .025, o + .025, "fktb")
            m = round((z - u - .44) / .16)
            for k in range(1, m):
                x = u + .22 + (z - u - .44) * k / m
                t.box(s.d, I, x - .01, x + .01, .35, .74, o - .01, o + .01, "flrk")
    for k, u in enumerate((14.0, 17.4, 20.8)):
        t.box(s.m, S, u - .25, u + .25, -.1, .5, 2.05, 2.55, "flrkt")     # (the foot is what stops the player)
        K.lathe(s.d, t, (u, .5, 2.3), [(.1, 0), (.1, .1), (.055, .12), (.035, 8.7)], "kit_alum", sides=6, back=True)
        K.lathe(s.d, t, (u, 9.2, 2.3), [(.08, 0), (.09, .08), (0, .18)], "kit_brass", sides=6, back=True)
        mat = "aw_flag_banner_blue" if k == 1 else "aw_flag_banner"
        p = [(u + .05, 9.0, 2.3), (u + .75, 8.86, 2.45), (u + 1.5, 8.9, 2.25)]
        for (ua, ya, oa), (ub, yb, ob) in zip(p, p[1:]):
            f = [(ua, ya - .95, oa), (ub, yb - .95, ob), (ub, yb, ob), (ua, ya, oa)]
            t.face(s.d, mat, f)
            t.face(s.d, mat, f[::-1])


BUILD = {R874: (b874, "retail"), R1010: (b1010, "office"), R1027: (b1027, "apartment"), R1028: (b1028, "apartment"), R1065: (b1065, "retail")}
IDS = BUILDINGS = frozenset(BUILD)


def build(mesh, b, ctx, rng, vols):
    """LANDMARK_FN: one building, all three tiers. -> its top."""
    fn, use = BUILD[b.ref]
    s = WF.Site(mesh, b, ctx, vols, use)
    fn(s)
    return s.top
