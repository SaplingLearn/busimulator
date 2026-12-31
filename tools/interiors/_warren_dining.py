"""The dining hall of Warren Towers on the fourth floor of the podium, and the way up to it. food_east.py calls rise().

What is known, estimated and not resolved: refs/survey/warren-dining.md. In short: that the hall lies on the fourth floor, has just been rebuilt and is
nearest to the east tower is READ; its look is from published photos; the plan, all sizes, the order of the counters and the place of the stair are
ESTIMATES. The real way up is an escalator; where it stands is not published, so here a stair stands beside the lobby, and a lift.

Plan: u from the east end, v from the avenue. Floor 1 of this inside is the fourth of the building; under it lies the garage, which is not drawn.
The hall is one space cut into cells: seats along the avenue (east, under the skylight, round it), and the servery behind them.
"""
import math

from . import _facade
from ._materials import M
from ._west_dining_rooms import on_wall, shut
from .cds import House
from .west_dining import Plan

Y, TOP, WELL = 8.75, 3.1, 4.75                           # the floor above the pavement; the ceiling, and that of the skylight's well
EAST = (17.0, 25.05, 32.61, 43.54)                       # the seats under the east tower, in three cells (so more people sit there)
X0, XE, XW, XP, X1 = 17.0, 43.54, 54.44, 58.36, 61.98    # from the east wall: the skylight from XE to XW, the way in from XP to the west wall
G = 0.04                                                 # half the gap between two cells
IN, BACK, LINE, WALL = 0.45, 14.34, 18.3, 23.0           # the inner face of the front; the end of the seats; the counters' front; the kitchen's wall
SKY = (3.46, 9.34)                                       # the skylight, from the avenue
STEEL, WHITE, BLACK, FRAME = "stainless", "wt_white", "wd_black", "cds_frame"
OAK, BROWN, TEAL = "#D2B084", "#7A2E26", "#27545E"
DARK = [(19.0, 23.0), (27.0, 31.0), (35.0, 39.0), (54.9, 58.2)]          # the dark fields of the ceiling
WORDS = "DINING HALL"

MATERIALS = {
    "wt_white": M((234, 233, 229), "plaster"), "wt_cream": M((238, 230, 212), "plaster"), "wt_tan": M((176, 138, 96), gloss=0.1), "wt_ceiling": M((240, 240, 238), "grid", 1.2),
    "wt_grey": M((84, 84, 88), "tile", 1.2, 0.03), "wt_taupe": M((112, 98, 88)), "wt_floor": M((190, 185, 176), "tile", 0.6, 0.07, 0.3), "wt_band": M((224, 221, 214), "tile", 0.6, 0.03, 0.3), "wt_lane": M((150, 138, 128), "tile", 0.6, 0.05, 0.3),
    "wt_ring": M((255, 252, 244), glow=1.0, glow_on="always"), "wt_back_lit": M((250, 243, 226), glow=0.85, glow_on="always"), "wt_letter": M((132, 72, 44), gloss=0.4),
    "wt_copper": M((150, 86, 52), "wood", gloss=0.3), "wt_tile": M((230, 229, 223), "boards", 0.076, 0.06, 0.4), "wt_tile_black": M((40, 40, 42), "boards", 0.076, 0.05, 0.45),
    "wt_flute": M((140, 86, 60), "boards", 0.05, 0.12, 0.3), "wt_slat": M((178, 126, 82), "boards", 0.045, 0.14, 0.15), "wt_oak": M((214, 182, 140), "wood", gloss=0.15),
    "wt_pearl": M((226, 222, 210), "tile_brick", 0.06, 0.08, 0.5), "wt_marble": M((236, 235, 231), "stone", 1.2, 0.12, 0.5), "wt_red": M((190, 42, 30), gloss=0.4),
    "wt_teal": M((48, 96, 106), gloss=0.2), "wt_wood": M((70, 48, 38), "wood", gloss=0.2), "wt_mesh": M((88, 88, 94)),
    "wt_top": M((240, 239, 236), gloss=0.3), "wt_sky": M((206, 224, 242), "glass", 0.6, glow=1.3, glow_on="day"), "wt_pier": M((186, 168, 146), "plaster"), "wt_screen": M((236, 240, 244), glow=0.7, glow_on="always"), "wt_rail": M((120, 84, 62), "wood", gloss=0.2), "wt_fire": M((255, 150, 60), glow=0.9, glow_on="always"),
}


def parts(K):
    """Few and small, for the shared file is nearly full: the chair, the high chair, the two tables, and what stands on them."""
    def part(name, tags=""):
        def deco(f):
            p = K.part(name, "floor", tags)
            f(p, p), f(p.far, None)
        return deco

    def sled(m, P, mat, x, h, z0, z1, rest=0):
        for s in (-x, x):
            for a, b in (((s, h, z1 - 0.04), (s, 0.01, z1)), ((s, 0.01, z1), (s, 0.01, z0)), ((s, 0.01, z0), (s, h, z0 + 0.10))) if P else (((s, h, z1), (s, 0, z0)),):
                m.rod(mat, a, b, 0.010 if P else 0.013, 3)
        if rest and P:
            m.rod(mat, (-x, rest, z1 - 0.03), (x, rest, z1 - 0.03), 0.010, 3)

    @part("wt_chair", "chairs")                            # black, a back of black mesh, chrome sled legs
    def _(m, P):
        m.box(BLACK, -0.23, 0.43, -0.20, 0.23, 0.46, 0.22, "" if P else "-y")
        with m.at(0, 0.56, -0.215, rx=-9):
            m.box(BLACK, -0.225, 0, -0.012, 0.225, 0.31, 0.012, "" if P else "-x+x-y+y")
            if P:
                for z, s in ((0.0125, 1), (-0.0125, -1)):
                    m.quad("wt_mesh", (-0.195 * s, 0.035, z), (0.195 * s, 0.035, z), (0.195 * s, 0.275, z), (-0.195 * s, 0.275, z))
        sled(m, P, "wd_tube", 0.235, 0.44, -0.27, 0.23)
        if P:
            for s in (-0.2, 0.2):
                m.rod(BLACK, (s, 0.45, -0.18), (s, 0.60, -0.22), 0.012, 3)
            P.solid(-0.24, -0.27, 0.24, 0.23, 0.86)

    @part("wt_stool_high", "stools")                       # one teal shell on a high sled
    def _(m, P):
        m.box("wt_teal", -0.215, 0.72, -0.18, 0.215, 0.75, 0.20, "" if P else "-y")
        with m.at(0, 0.75, -0.18, rx=-10):
            m.box("wt_teal", -0.21, 0, -0.014, 0.21, 0.32, 0.010, "-y")
        sled(m, P, "wt_teal", 0.22, 0.73, -0.26, 0.24, 0.30)
        if P:
            P.solid(-0.22, -0.25, 0.22, 0.23, 1.05)

    def long(name, h, w):
        @part(name, "tables")                              # 1.8 m, one sits along x; two of them end to end make the long ones
        def _(m, P):
            m.box("wt_top", -0.898, h - 0.03, -w, 0.898, h, w, "" if P else "-y")
            for x in (-0.62, 0.62):
                m.box(BLACK, x - 0.035, 0.05, -0.035, x + 0.035, h - 0.03, 0.035, "-y+y")
                m.box(BLACK, x - 0.04, 0, -w + 0.04, x + 0.04, 0.05, w - 0.04)
            if P:
                m.box(BLACK, -0.585, 0.08, -0.02, 0.585, 0.13, 0.02, "-x+x")
                P.solid(-0.898, -w, 0.898, w, h)
    long("wt_table", 0.742, 0.38)
    long("wt_table_high", 1.05, 0.36)

    @part("wt_caddy")                                      # napkins, salt and pepper
    def _(m, P):
        m.box(BLACK, -0.055, 0, -0.045, 0.055, 0.13, 0.045)
        if P:
            m.box("wt_top", -0.04, 0.13, -0.02, 0.04, 0.155, 0.02, "-y")
            for z in (-0.028, 0.028):
                m.box("wd_tube", 0.09, 0, z - 0.018, 0.126, 0.085, z + 0.018)

    @part("wt_plate")                                      # a red plate with something on it, a glass
    def _(m, P):
        n = 9 if P else 5
        m.lathe("wt_red", 0, 0, [(0.07, 0), (0.125, 0.018)], n)
        m.lathe("wd_bread", -0.03, 0.02, [(0.05, 0.018), (0.03, 0.045)], 5)
        m.lathe("wd_leaf", 0.045, -0.02, [(0.045, 0.018), (0.02, 0.04)], 5)
        if P:
            m.lathe("glass", 0.19, 0.08, [(0.028, 0), (0.036, 0.12)], 6, caps=False)

    @part("wt_bowls")                                      # three stacks of red bowls
    def _(m, P):
        for k, n in enumerate((4, 5, 3)):
            x = -0.22 + 0.22 * k
            prof = [(0.055, 0)] + [q for j in range(n) for q in ((0.098, 0.05 * j + 0.05), (0.08, 0.05 * j + 0.052))] if P else [(0.07, 0), (0.095, 0.05 * n)]
            m.lathe("wt_red", x, 0, prof, 8 if P else 5)


class Hall(House):
    def at(self, u):
        """The cell of the east part where u lies."""
        return self.east[sum(u > x for x in EAST[1:3])]

    def __init__(self, I, b):
        super().__init__(I, b)
        self.rng, self.P = b.rng("warren dining"), Plan(I, (0.0, 0.0), 0.0)
        self.seats = 0

    def room(self, name, ring, h=TOP, wall=WHITE, floor="wt_floor", ceil="wt_ceiling", use="dining hall", **o):
        return self.cell(name, 1, ring, y=Y, h=h, floor=floor, wall=wall, ceil=ceil, use=use, window_trim=None, **o)

    def glazing(self, u0, u1, n, w, y0=9.05, y1=11.6, v=None, facing=0.0, gap=0.30, bars=1.15, sky=False):
        """n windows that the outside does not show (here it hangs behind the works' net): black frames from hand to head height.
        sky: of the skylight, white bars and milky glass that is bright by day; the view over the roofs would cost 150,000 triangles."""
        for k in range(n):
            u = u0 + (u1 - u0) * (k + 0.5) / n
            at = (u, 0.003 * (u - 16)) if v is None else (u, v - gap if facing == 0 else v + gap) if facing in (0.0, 180.0) else (v + gap * (1 if facing == 90 else -1), u)
            self.win += 1
            self.b.windows.append(_facade.Window(self.win, *at, w, y0, y1, facing, "glass", 3))
            self.I.window(self.win, draw=lights(bars, "wt_top", glass="wt_sky") if sky else lights(bars), light=0.35 if sky else 0.6)               # (0.6: not one that src/glass-inside.js looks for from the street)


def lights(bars, mat=BLACK, rail=False, glass="glass"):
    """The frame of a window: upright bars, bars metres apart."""
    def draw(m, o):
        W, y0, y1, z1 = o.w, o.y0, o.y1, -o.gap + 0.15
        z0, n = z1 - 0.09, max(1, round(o.w / bars))
        m.box(mat, 0, y0, z0, W, y0 + 0.07, z1, "-x+x-y"), m.box(mat, 0, y1 - 0.06, z0, W, y1, z1, "-x+x+y")
        for k in range(n + 1):
            x = W * k / n
            m.box(mat, max(0, x - 0.035), y0 + 0.07, z0, min(W, x + 0.035), y1 - 0.06, z1, "-y+y")
        m.quad(glass, (0.03, y0, z0 + 0.04), (W - 0.03, y0, z0 + 0.04), (W - 0.03, y1, z0 + 0.04), (0.03, y1, z0 + 0.04))
        if rail:
            m.box("wt_rail", 0, y0 + 0.12, 0.05, W, y0 + 0.24, 0.10)
    return draw


def rise(I, b, lobby):
    """The way up from the lobby of the main entrance, and all that lies on the fourth floor."""
    I.floor(1, Y, TOP, "4")
    H = Hall(I, b)
    way_up(H, lobby)
    shell(H)
    ceiling(H)
    seats(H)
    servery(H)
    entrance(H)


# ---- the way up ------------------------------------------------------------------------------------------------------

WAY = (67.2, 9.05, 81.6, 10.9)                           # the stair: a long narrow flight beside a high white wall, as the escalator is


def capsule(P, r, x, y, h):
    """The lamp beside the entrance: copper and white, round at both ends."""
    with P.draw(r) as m:
        for mat, a, c, d in (("wt_copper", h - 0.17, h + 0.02, 0.09), ("wt_ring", h + 0.02, h + 0.20, 0.09)):
            m.box(mat, x - 0.07, a, -y, x + 0.07, c, -y + d, "-z")
    P.I.light(r, *P.p(x, y - 0.35), h + 0.1, 0.5)


def way_up(H, lobby):
    I, P = H.I, H.P
    look = dict(floor="wt_floor", wall=WHITE, ceil="wt_ceiling", skirting="trim_dark", window_trim=None)
    s = H.cell("stair hall 0", 0, [(66.6, 2.4), (85.88, 2.4), (85.88, 8.62), (82.98, 8.62), (82.98, 10.98), (66.6, 10.98)], y=0.0, h=8.4, use="stair hall", **look)
    I.opening(lobby, s, at=4.3, w=2.8, h=2.7, frame="trim_dark")
    u = H.cell("upper lobby 1", 1, [(62.2, 0.62, "wt_pier"), (81.76, 0.62), (81.76, 2.4), (85.76, 2.4), (85.76, 10.98), (62.2, 10.98)], y=Y, h=TOP, use="lobby", **look)
    I.stair(s, u, WAY, up="left", mat="steel_dark", rail="glass", under="open", side=STEEL)
    I.rails = [q for q in I.rails if q[1] is not u]        # instead of the rail round the hole: white walls with a wooden cap
    u0, v0, u1, v1 = WAY
    for q in ((u0, v0 - 0.14, u1 + 0.14, v0), (u1, v0, u1 + 0.14, v1 + 0.07)):
        P.box(u, WHITE, q[0], q[1], 0, q[2], q[3], 1.02, skip="+y")
        P.box(u, "wt_wood", q[0] - 0.02, q[1] - 0.02, 1.02, q[2] + 0.02, min(q[3] + 0.02, 10.97), 1.07, solid=False)
    with P.draw(s) as m:                                 # the black hand rail on the glass
        m.rod("plastic_black", (u1 - 0.1, Y / 50 + 0.96, -v0 - 0.05), (u0 + 0.1, Y + 0.96, -v0 - 0.05), 0.036, 6, True)
    I.lift((81.95, 0.74, 83.85, 2.28), [(0, s, "front"), (1, u, "front")], "D")

    # down in the hall
    I.sign(lobby, "left", 4.3, 2.86, 2.1, 0.3, WORDS, mat="#F4F2EC", board="#2B2A2C")
    I.sign(s, "back", 84.4, 2.4, 2.3, 0.3, "< " + WORDS, mat="#F4F2EC", board="#2B2A2C")
    P.put(s, "bench_pad", 76.4, 2.75, 180, tint="#2F5E9E"), P.put(s, "bench_pad", 78.6, 2.75, 180, tint="#2F5E9E")
    P.put(s, "plant_palm", 68.0, 3.4, 0, tint="#E8E4DA"), P.put(s, "plant_floor", 80.6, 2.85, 0, tint="#E8E4DA")
    I.wall_put(s, "noticeboard_large", "front", 73.2, tint="#B98C5C")
    with P.draw(s) as m:                                 # upright fields of plain colour on the wall that one sees on the way down
        for k, c in enumerate(("#3F7F86", "#D8A24A", "#B5483A", "#E6DCC6", "#2F5E9E", "#C98A5C", "#3F7F86")):
            m.box(f"{c}/plaster", 66.6, 2.6 + 0.2 * (k % 3), -(3.2 + 1.05 * k), 66.62, 6.6 - 0.35 * (k * 2 % 3), -(2.3 + 1.05 * k), "-x")
    for x in (70.5, 75.5, 80.5):
        for v in (4.6, 7.4):
            P.ceil(s, "wd_spot", x, v)
        I.light(s, x, 6.0, 4.6, 2.4), I.light(s, x, 6.0, 2.4, 0.9)
    for x in (72.0, 76.5, 81.0):
        W = Plan(I, (x, 2.41), 180)
        capsule(W, s, 0, 0, 3.0)

    # above: a red-brown desk beside the hole, the windows with their brown rail, the way into the hall
    H.glazing(62.3, 81.7, 5, 3.4)
    P.put(u, "desk_reception", 63.75, 9.75, 0, tint=BROWN, tint2="#E8E4DA")
    P.on(u, "computer_set", 63.5, 9.85, 1.1, 180)
    with P.draw(u) as m:
        m.box("wt_rail", 62.35, 0.80, -1.02, 81.7, 0.92, -0.96)
        for k in range(6):
            x = 62.6 + 3.76 * k
            m.box("wt_rail", x - 0.03, 0, -1.02, x + 0.03, 0.80, -0.96, "-y")
        fluted(m, 66.0, 7.6, 0.30)
    I.solid(u, (65.74, 7.34, 66.26, 7.86), 0, TOP)
    I._fence((62.35, 0.99), (81.7, 0.99), Y, Y + 0.92)
    stripes(H, s, 66.7, 85.8, [(x, 0.6) for x in (69.0, 73.6, 78.2, 82.8)], (3.3, 8.5), "wt_lane")
    stripes(H, u, 62.3, 85.7, [(x, 0.6) for x in (64.4, 69.0, 73.6, 78.2, 82.8)], (2.5, 8.9), "wt_lane")
    for x in (64.6, 68.8, 73.0, 77.2, 80.8):
        for v in (2.4, 5.4, 8.0):
            P.ceil(u, "wd_spot", x, v)
    for x in (70.6, 79.6):
        P.put(u, "bench_pad", x, 1.5, 180, tint="#2F5E9E")
    for x in (71.3, 76.0):                                 # to sit and wait for others, along the wall round the hole
        P.put(u, "sofa_modern", x, 8.2, 0, tint=BROWN, tint2="#E6DCC6"), P.put(u, "table_coffee", x, 6.95, 0, tint="#B98C5C")
        P.put(u, "armchair_club", x - 1.9, 6.9, 90, tint=TEAL), P.put(u, "armchair_club", x + 1.9, 6.9, 270, tint=TEAL)
    P.put(u, "plant_palm", 63.3, 2.0, 0, tint="#E8E4DA"), P.put(u, "plant_floor", 85.0, 8.4, 0, tint="#E8E4DA")
    I.wall_put(u, "noticeboard_large", "back", 72.5, tint="#B98C5C")
    P.ceil(u, "exit_ceiling", 66.6, 9.98, 270)

    # the lounge over the main entrance, behind the windows that the outside does show
    g = H.cell("lounge 1", 1, (85.9, 0.82, 106.7, 9.4), y=Y, h=TOP, floor="flats_carpet_tile", wall="wt_cream", ceil="wt_ceiling", skirting="trim_dark", use="lounge", window_trim=None,
               walls={2: "#3F7F86/plaster"})
    I.opening(g, u, at=5.2, w=2.4, h=2.4, frame=BLACK)
    for i in range(692, 700):
        I.window(i, draw=lights(1.3, "aluminium", rail=True))
    for x in (90.0, 96.2, 102.4):
        P.put(g, "sofa_modern", x, 7.9, 0, tint="#2F5E9E", tint2="#E6DCC6"), P.put(g, "table_coffee", x, 6.5, 0, tint="#B98C5C")
        P.put(g, "armchair_club", x - 1.0, 5.1, 160, tint="#9A3B34"), P.put(g, "armchair_club", x + 1.0, 5.1, 200, tint="#C98A5C")
    for x in (89.0, 92.0, 95.0, 98.0, 101.0, 104.0):
        P.put(g, "wd_table_bar", x, 2.2, 0, tint="#F0EFEC")
        for a in (90, 270):
            P.put(g, "wt_stool_high", x + 0.62 * (1 if a == 270 else -1), 2.2, a)
    I.wall_put(g, "tv_wall", "right", 5.4), I.wall_put(g, "noticeboard_large", "back", 93.1, tint="#B98C5C"), I.wall_put(g, "picture_abstract", "back", 99.3)
    P.put(g, "plant_palm", 105.7, 8.3, 0, tint="#E8E4DA"), P.put(g, "plant_floor", 86.7, 1.7, 0, tint="#E8E4DA")
    for x in (88.0, 92.0, 96.0, 100.0, 104.0):
        for v in (2.4, 5.0, 7.6):
            P.ceil(g, "wd_spot", x, v)


# ---- the cells of the hall -------------------------------------------------------------------------------------------

def shell(H):
    I, (s0, s1) = H.I, SKY
    H.east = [H.room("dining hall 1" + ("" if k == 0 else f" ({k + 2})"), (EAST[k] + (G if k else 0), IN, EAST[k + 1] - G, BACK - G), walls={} if k else {3: "wt_cream"}) for k in range(3)]
    d, f, e = H.east
    n = H.room("window hall 1", [(XE + G, IN), (X1, IN, "wt_cream"), (X1, 4.28), (XW + G, 4.28), (XW + G, s0 - G), (XE + G, s0 - G)])
    m = H.room("dining hall 1 (2)", [(XE + G, s1 + G), (XW + G, s1 + G), (XW + G, 4.36), (XP - G, 4.36), (XP - G, 9.28), (X1, 9.28, "wt_cream"), (X1, BACK - G), (XE + G, BACK - G)])
    k = H.room("skylight hall 1", (XE + G, s0 + G, XW - G, s1 - G), h=WELL)
    q = H.room("dining entrance 1", (XP + G, 4.36, X1, 9.2), skirting="wd_black")
    v = H.room("servery 1", [(X0, BACK + G), (X1, BACK + G), (X1, 17.0), (56.5, 17.0), (56.5, WALL), (X0, WALL)], wall="wt_tile")
    for a, c in ((d, f), (f, e)):                          # two holes without a post between: the middle of each lies in an aisle
        (i, j, lo, hi), = H.shared(a, c)
        p, _, _, w, _ = a.edge(i)
        t = (4.9 - p[1]) / w[1]
        H.hole(a, c, i, j, lo, t, Y, Y + TOP, WHITE, more=(False, True)), H.hole(a, c, i, j, t, hi, Y, Y + TOP, WHITE, more=(True, False))
    for a, c in ((e, n), (e, m), (e, k), (n, m), (n, k), (m, k), (d, v), (f, v), (e, v), (m, v)):
        H.join(a, c, Y, Y + TOP, mat=WHITE)
    H.join(q, m, Y, Y + TOP, only=lambda u, w: u < XP + 0.1, mat=WHITE)
    for a, only in ((n, None), (m, lambda u, w: w > 9)):   # black-framed glass on both sides of the way in, over dark wood
        for o in H.join(q, a, Y + 0.98, Y + 2.62, only=only, mat=FRAME):
            H.pane(o, step=1.2, dots=False)
    I.opening(q, H.r["upper lobby 1"], at=6.78, w=4.0, h=2.5, frame=None)
    for k, n in enumerate((2, 2, 3)):
        H.glazing(EAST[k] + 0.1, EAST[k + 1] - 0.1, n, 3.3)
    H.glazing(XE + 0.1, X1 - 0.1, 5, 3.3)
    # the skylight: glass all round, over the ceilings beside it
    H.glazing(XE + 0.3, XW - 0.3, 3, 3.2, Y + 3.62, Y + 4.6, s0 + G, 0.0, sky=True)
    H.glazing(XE + 0.3, XW - 0.3, 3, 3.2, Y + 3.62, Y + 4.6, s1 - G, 180.0, sky=True)
    for u, f in ((XE + G, 270.0), (XW - G, 90.0)):
        H.glazing(s0 + 0.3, s1 - 0.3, 2, 2.4, Y + 3.62, Y + 4.6, u, f, sky=True)


# ---- columns, floor, ceiling -----------------------------------------------------------------------------------------

def fluted(m, x, y, r, top=TOP):
    """A round fluted column with a ring of light on top."""
    ring = [(x + q * math.cos(t), -y + q * math.sin(t)) for k in range(44) for q, t in ((r if k % 2 else r - 0.028, math.pi * k / 22),)]
    m.prism(WHITE, ring, 0, top - 0.10, caps=False)
    m.cyl("wt_ring", x, -y, top - 0.10, top - 0.002, r - 0.03, n=16, caps=False)
    m.cyl("wt_band", x, -y, 0, 0.06, r + 0.02, n=16)


def stripes(H, r, u0, u1, along, across, mat="wt_band"):
    """Lighter bands in the tiles: along [(u, width)] from v to v, and two lines the other way."""
    v0, v1 = across
    for u, w in along:
        H.P.flat(r, mat, [(u - w / 2, v0), (u + w / 2, v0), (u + w / 2, v1), (u - w / 2, v1)], 0.006)
    for v in (v0 + 0.2, v1 - 0.2):
        H.P.flat(r, mat, [(u0, v - 0.2), (u1, v - 0.2), (u1, v + 0.2), (u0, v + 0.2)], 0.004)


def ring(H, r, u, v, long, wide, slant, h=TOP - 0.17):
    """A frame of light in a dark field: a slanting rectangle with round corners, long the way of v."""
    a, b, k, path = long / 2, wide / 2, 0.24, []
    for su, sv, t0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for t in (t0 + 10, t0 + 45, t0 + 80):
            y = sv * (a - k) + k * math.sin(math.radians(t))
            path.append((u + su * (b - k) + k * math.cos(math.radians(t)) + slant * y, v + y))
    P, w = H.P, 0.055
    c = (u, v)
    inner = [(p[0] + (c[0] - p[0]) * w / max(0.2, math.dist(p, c)) * 1.25, p[1] + (c[1] - p[1]) * w / max(0.2, math.dist(p, c)) * 1.25) for p in path]
    with P.draw(r) as m:
        for i in range(len(path)):
            p, q, s, t = path[i - 1], path[i], inner[i], inner[i - 1]
            z = lambda e, y: (e[0], y, -e[1])
            m.quad("wt_ring", z(t, h), z(s, h), z(q, h), z(p, h))
            for e, f in ((p, q), (s, t)):                 # the light goes a little way up its sides, so that it is seen from afar
                m.quad("wt_ring", z(e, h), z(f, h), z(f, h + 0.05), z(e, h + 0.05)), m.quad("wt_taupe", z(e, h + 0.05), z(f, h + 0.05), z(f, TOP - 0.015), z(e, TOP - 0.015))
    H.I.light(r, u, v, h - 0.12, 0.45 + 0.35 * long)


def ceiling(H):
    I, P, r = H.I, H.P, H.r
    s0, s1 = SKY
    n, m, k, v = (r[q] for q in ("window hall 1", "dining hall 1 (2)", "skylight hall 1", "servery 1"))
    for j, (a, c) in enumerate(DARK):
        for q, y0, y1 in ((H.at(a), IN + 0.02, BACK - G - 0.01),) if c < XE else ((n, IN + 0.02, 4.27), (m, 4.37, BACK - G - 0.01)):
            P.flat(q, "wt_grey", [(a, y0), (c, y0), (c, y1), (a, y1)], TOP - 0.012, up=False)
        s = 0.22 if j % 2 else -0.22
        if c < XE:
            for y, L, w in ((2.3, 2.7, 0.95), (4.95, 1.25, 1.0), (7.6, 2.7, 0.95), (11.0, 2.7, 0.95)):
                ring(H, H.at(a), a + 1.05, y, L, w, s)
            for y, L, w in ((3.4, 2.7, 0.95), (6.7, 2.7, 0.95), (9.3, 1.25, 1.0), (12.0, 2.7, 0.95)):
                ring(H, H.at(a), c - 1.05, y, L, w, s)
        else:
            ring(H, n, a + 1.65, 2.3, 2.4, 1.0, s), ring(H, m, a + 1.0, 6.7, 2.7, 0.95, s), ring(H, m, c - 0.9, 8.1, 1.6, 0.9, s), ring(H, m, a + 1.7, 11.8, 2.7, 1.0, s)
    # the white well of the skylight: glass all round under a white field with small lamps
    P.flat(v, "wt_grey", [(X0 + 0.02, BACK + G + 0.01), (X1 - 0.02, BACK + G + 0.01), (X1 - 0.02, 16.98), (X0 + 0.02, 16.98)], TOP - 0.012, up=False)
    P.flat(v, "wt_grey", [(X0 + 0.02, 16.98), (56.48, 16.98), (56.48, LINE - 0.06), (X0 + 0.02, LINE - 0.06)], TOP - 0.012, up=False)
    for x in (45.6, 47.9, 50.1, 52.4):
        for y in (5.0, 7.8):
            P.ceil(k, "wd_spot", x, y)
    for x in (46.0, 49.0, 52.0):
        I.light(k, x, 6.4, 3.2, 1.6)
    for x in (24.5, 33.3, 41.2):
        for y in (1.6, 4.4, 7.2, 10.0, 12.8):
            P.ceil(H.at(x), "wd_spot", x, y)
    for x in (45.6, 49.0, 52.4):
        P.ceil(n, "wd_spot", x, 1.9), P.ceil(m, "wd_spot", x, 10.8), P.ceil(m, "wd_spot", x, 13.2)
    P.ceil(m, "wd_spot", 60.2, 10.6), P.ceil(m, "wd_spot", 60.2, 12.8), P.ceil(n, "wd_spot", 60.2, 2.2)
    for x in range(19, 62, 3):
        for y in (15.4, 17.4):
            if v.holds((x, y)) and I._wall_gap(v, (x, y)) > 0.4:
                P.ceil(v, "wd_spot", x, y)
    # square white columns toward the avenue and round the skylight, fluted ones toward the counters
    for q, x, y in [(H.at(x), x, 2.9) for x in (20.2, 27.9, 35.6)] + [(k, x + d, y + w) for x, d in ((XE, 0.24), (XW, -0.24)) for y, w in ((s0, 0.24), (s1, -0.24))]:
        P.box(q, WHITE, x - 0.27, y - 0.27, 0, x + 0.27, y + 0.27, q.h - 0.002 if q is not k else TOP)
        P.box(q, "wt_band", x - 0.28, y - 0.28, 0, x + 0.28, y + 0.28, 0.08, solid=False)
    for x in (23.0, 31.0, 39.0, 47.0, 55.6):
        q = H.at(x) if x < XE else m
        with P.draw(q) as f:
            fluted(f, x, BACK - 0.46, 0.38)
        I.solid(q, (x - 0.34, BACK - 0.80, x + 0.34, BACK - 0.12), 0, TOP)
    for i, q in enumerate(H.east):
        stripes(H, q, EAST[i] + G + 0.02, EAST[i + 1] - G - 0.02, [(x, 0.5) for x in (22.53, 27.57, 35.13, 40.17) if H.at(x) is q], (IN + 0.02, BACK - G - 0.02))
    P.flat(m, "wt_band", [(XE + G + 0.02, BACK - 0.46), (X1 - 0.02, BACK - 0.46), (X1 - 0.02, BACK - G - 0.02), (XE + G + 0.02, BACK - G - 0.02)], 0.004)
    stripes(H, v, X0 + 0.02, 56.4, [(x, 0.5) for x in (22.53, 29.0, 40.17, 49.0)], (BACK + G + 0.02, 18.2))


def circles(H, r, P, x0, x1, y):
    """Three rows of tan circles and half circles on the cream wall that runs along x at y, seen from -y; light falls on them from above."""
    s, g = 0.66, H.rng
    n = int((x1 - x0) / s)
    a0 = (x0 + x1) / 2 - n * s / 2
    with P.draw(r) as m:
        for i in range(n):
            for j in range(3):
                x, h, k, R = a0 + s * (i + 0.5), 0.98 + s * j, g.choice("oouudlr"), 0.28
                a, w = {"o": (0, 360), "u": (0, 180), "d": (180, 180), "l": (90, 180), "r": (-90, 180)}[k]
                q = 12 if w == 360 else 7
                pts = [(x + R * math.cos(math.radians(a + w * t / (q if w == 360 else q - 1))), h + R * math.sin(math.radians(a + w * t / (q if w == 360 else q - 1))), -y + 0.006) for t in range(q)]
                m._fan("wt_tan", pts)
        m.box("wt_top", x0, 0, -y, x1, 0.46, -y + 0.05, "-z-y"), m.box("wt_ring", x0, TOP - 0.07, -y, x1, TOP - 0.03, -y + 0.05, "-z")
    for t in range(max(1, round((x1 - x0) / 3.5))):
        H.I.light(r, *P.p(x0 + (x1 - x0) * (t + 0.5) / max(1, round((x1 - x0) / 3.5)), y - 0.5), TOP - 0.25, 0.7)


# ---- seats -----------------------------------------------------------------------------------------------------------

def long_table(H, r, u, v, n, high=False, turn=90, gaps=()):
    """n tables end to end from v on (turn 90; with 0 from u on), three seats on each side of every one."""
    g, P, d = H.rng, H.P, 0.62 if not high else 0.60
    for k in range(n):
        c = 0.9 + 1.8 * k
        x, y = (u, v + c) if turn else (u + c, v)
        P.put(r, "wt_table_high" if high else "wt_table", x, y, turn)
        top = 1.05 if high else 0.742
        P.on(r, "wt_caddy", x, y, top, turn)
        for s in (-1, 1):
            for t in (-0.6, 0.0, 0.6):
                if (k, s) in gaps:
                    continue
                a = g.uniform(-7, 7) if g.random() < 0.35 else 0.0
                off = d + (g.uniform(0.02, 0.10) if g.random() < 0.3 else 0.0)
                q = (x + s * off, y + t, (270 if s > 0 else 90) + a) if turn else (x + t, y + s * off, (0 if s > 0 else 180) + a)
                P.put(r, "wt_stool_high" if high else "wt_chair", *q)
                H.seats += 1
                if g.random() < 0.24:
                    P.on(r, "wt_plate", *((x + s * 0.2, y + t) if turn else (x + t, y + s * 0.2)), top, q[2])


def bar(H, r, u, v, angles):
    """A small high table and its high chairs."""
    H.P.put(r, "wd_table_bar", u, v, 0, tint="#F0EFEC"), H.P.on(r, "wt_caddy", u, v, 1.05, 30)
    for a in angles:
        t = math.radians(a)
        H.P.put(r, "wt_stool_high", u + 0.64 * math.cos(t), v + 0.64 * math.sin(t), a + 270)
        H.seats += 1


def seats(H):
    r = H.r
    n, m, k = (r[q] for q in ("window hall 1", "dining hall 1 (2)", "skylight hall 1"))
    for i in range(10):
        u = 18.75 + 2.52 * i
        long_table(H, H.at(u), u, 3.75, 3)
        long_table(H, H.at(u), u, 9.95, 2 if i % 3 else 1, high=True)
    for i, u in enumerate((18.6, 22.4, 26.6, 30.2, 34.2, 38.0, 41.0)):
        bar(H, H.at(u), u, 1.55, (0, 180) if i % 3 != 2 else (0, 120, 240))
    long_table(H, n, 44.6, 1.78, 5, turn=0)
    for u, v in ((56.0, 1.6), (58.6, 1.6), (60.7, 2.9)):
        bar(H, n, u, v, (20, 140, 260))
    for i in range(4):
        long_table(H, k, 45.3 + 2.5 * i, 4.2, 2)
    for i in range(4):
        long_table(H, m, 45.2 + 2.5 * i, 10.0, 1, high=True)
    P, I = H.P, H.I
    circles(H, H.east[0], Plan(I, (X0, IN), 90), 0.15, BACK - G - IN - 0.15, 0.0)
    circles(H, n, Plan(I, (X1, 4.28), 270), 0.1, 4.28 - IN - 0.1, 0.0)
    circles(H, m, Plan(I, (X1, BACK - G), 270), 0.1, BACK - G - 9.28 - 0.1, 0.0)
    P.put(m, "plant_palm", 57.6, 5.2, 0, tint="#E8E4DA")
    P.put(m, "high_chair", 44.3, 13.7, 0), P.put(m, "high_chair", 45.0, 13.7, 0)
    P.ceil(H.east[2], "exit_ceiling", 42.6, 9.3, 270), P.ceil(m, "exit_ceiling", 58.0, 6.8, 270), P.ceil(H.east[0], "exit_ceiling", 17.6, 9.3, 90)


# ---- the counters ----------------------------------------------------------------------------------------------------

def front(H, r, u0, u1, mat="wt_flute", y=LINE, d=0.9, niche=None, glass=True, P=None, skip="+y"):
    """A built counter: a face of tile or wood on a steel foot, a white stone top, glass on steel posts. niche: (from, to), a dark hollow
    full of red bowls. Guests stand at y."""
    P = P or H.P
    h = 0.92
    P.box(r, STEEL, u0 + 0.03, y + 0.07, 0, u1 - 0.03, y + d - 0.03, 0.12, solid=False, skip=skip)
    for a, c, b0, b1 in ([(u0, u1, 0.12, h - 0.04)] if not niche else [(u0, niche[0], 0.12, h - 0.04), (niche[1], u1, 0.12, h - 0.04), (*niche, 0.12, 0.36), (*niche, 0.76, h - 0.04)]):
        P.box(r, mat, a, y, b0, c, y + 0.32, b1, solid=False, skip="+y")
    P.box(r, BLACK if niche else mat, u0, y + 0.32, 0.12, u1, y + d, h - 0.04, solid=False, skip=skip)
    P.box(r, "wt_marble", u0 - 0.02, y - 0.05, h - 0.04, u1 + 0.02, y + d + 0.02, h, solid=False)
    H.I.solid(r, P.ring((u0, y, u1, y + d)), 0, h)
    if niche:
        n = max(1, int((niche[1] - niche[0]) / 0.68))
        for k in range(n):
            P.on(r, "wt_bowls", niche[0] + (niche[1] - niche[0]) * (k + 0.5) / n, y + 0.17, 0.362, 0)
    if glass:
        n = max(1, round((u1 - u0) / 1.4))
        with P.draw(r) as m:
            for k in range(n + 1):
                a = u0 + 0.06 + (u1 - u0 - 0.12) * k / n
                m.rod(STEEL, (a, h, -y - 0.10), (a, h + 0.50, -y - 0.10), 0.017, 5)
            m.sheet("glass", (u0 + 0.04, h + 0.16, -y - 0.05), (u1 - 0.04, h + 0.16, -y - 0.05), (u1 - 0.04, h + 0.48, -y - 0.11), (u0 + 0.04, h + 0.48, -y - 0.11))
            m.box("glass", u0 + 0.04, h + 0.50, -y - 0.42, u1 - 0.04, h + 0.512, -y - 0.08)


def band(H, r, u0, u1, text, y=LINE - 0.06, h=2.36, P=None, tall=0.25):
    """The band over a station: back-lit cream in a copper-brown frame, thin copper letters, plain wall above it."""
    P = P or H.P
    P.box(r, "wt_copper", u0, y, h, u1, y + 0.16, h + 0.58, solid=False)
    P.box(r, WHITE, u0, y + 0.02, h + 0.58, u1, y + 0.14, TOP - 0.002, solid=False, skip="+y")
    with P.draw(r) as m:
        m.quad("wt_back_lit", (u0 + 0.05, h + 0.07, -y + 0.004), (u1 - 0.05, h + 0.07, -y + 0.004), (u1 - 0.05, h + 0.51, -y + 0.004), (u0 + 0.05, h + 0.51, -y + 0.004))
    P.words(r, text, (u0 + u1) / 2, y - 0.008, h + 0.29, min(u1 - u0 - 0.3, 0.215 * len(text)), tall, mat="wt_letter")
    H.I.light(r, *P.p((u0 + u1) / 2, y - 0.5), h - 0.05, 0.5)


def hood(H, r, u0, u1, v0=20.9, low=2.02):
    """A long flat hood of steel under the ceiling, lamps in it."""
    P = H.P
    P.box(r, STEEL, u0, v0, low, u1, WALL - 0.01, TOP - 0.002, solid=False, skip="+y")
    with P.draw(r) as m:
        m.box("steel_dark", u0 - 0.01, low - 0.005, -v0, u1 + 0.01, low + 0.05, -v0 + 0.012, "-z")
        m.box("wt_ring", u0 + 0.3, low - 0.012, -v0 - 0.75, u1 - 0.3, low - 0.004, -v0 - 0.6, "+y")
    for k in range(max(1, round((u1 - u0) / 2.4))):
        H.I.light(r, u0 + (u1 - u0) * (k + 0.5) / max(1, round((u1 - u0) / 2.4)), v0 + 0.7, low - 0.15, 0.8)


def island(H, r, u0, u1, v0, v1, mat="wt_oak", bowls=False):
    """A block in the middle of the floor, finished on all sides."""
    P = H.P
    P.box(r, STEEL, u0 + 0.05, v0 + 0.05, 0, u1 - 0.05, v1 - 0.05, 0.14, solid=False)
    P.box(r, mat, u0, v0, 0.14, u1, v1, 0.88, solid=False)
    P.box(r, "wt_marble", u0 - 0.03, v0 - 0.03, 0.88, u1 + 0.03, v1 + 0.03, 0.92, solid=False)
    H.I.solid(r, (u0, v0, u1, v1), 0, 0.92)
    if bowls:
        with P.draw(r) as m:
            m.box(BLACK, u0 + 0.12, 0.34, -v0, u1 - 0.12, 0.74, -v0 + 0.006, "-z")


def servery(H):
    I, P, r = H.I, H.P, H.r["servery 1"]
    y, back = LINE, WALL
    at = lambda part, u, **k: on_wall(H, r, P, part, u, back, **k)
    on = lambda part, u, dv=0.46, **k: P.on(r, part, u, y + dv, 0.92, 0, **k)

    # pizza: two round ovens with a fire in them, the first thing one comes to
    front(H, r, 50.4, 56.4, "wt_slat", niche=(51.4, 53.6))
    band(H, r, 50.4, 56.4, "PIZZA")
    for u in (51.4, 53.0, 54.9):
        on("wd_pizzas", u)
    with P.draw(r) as m:
        for u in (51.9, 54.4):
            m.cyl("wt_tile_black", u, -21.75, 0, 1.0, 0.98, n=16, caps=False)
            m.lathe("wt_copper", u, -21.75, [(1.02, 1.0), (1.02, 1.30), (0.86, 1.68), (0.50, 1.94), (0.20, 2.02)], 16)
            m.box("wd_dim", u - 0.34, 1.06, -20.86, u + 0.34, 1.42, -20.72)
            m.quad("wt_fire", (u - 0.27, 1.09, -20.715), (u + 0.27, 1.09, -20.715), (u + 0.20, 1.34, -20.715), (u - 0.20, 1.34, -20.715))
            m.box("wt_marble", u - 0.45, 1.0, -20.95, u + 0.45, 1.05, -20.62)
            m.cyl(STEEL, u, -21.75, 2.02, TOP - 0.002, 0.16, n=8, caps=False)
    for u in (51.9, 54.4):
        I.solid(r, (u - 0.85, 20.9, u + 0.85, 22.6), 0, 2.0), I.light(r, u, 20.4, 1.4, 0.6)

    # the grill
    front(H, r, 47.0, 49.9, "wt_flute", niche=(47.4, 49.5))
    P.put(r, "counter_hot", 45.75, y + 0.45, 0, tint="#8C5A3C")
    band(H, r, 44.5, 49.9, "GRILL")
    on("wd_buns", 47.6), on("wd_buns", 48.6), on("wt_bowls", 49.4)
    for u in (45.4, 46.7):
        at("wd_griddle", u)
    for u in (47.6, 48.05):
        at("fryer", u)
    at("fridge_reach", 49.2)
    hood(H, r, 44.6, 48.4)

    # what is cooked like at home, and the vegan part of it
    P.put(r, "counter_hot", 41.35, y + 0.45, 0, tint=OAK), P.put(r, "counter_hot", 38.92, y + 0.45, 0, tint=OAK)
    band(H, r, 40.1, 42.6, "HOME"), band(H, r, 37.7, 40.02, "VEGAN")
    for u in (38.4, 39.35, 40.9):
        at("wd_range", u)
    at("fridge_reach", 42.1)
    hood(H, r, 37.8, 41.5)

    # stir fry: the round grill in the open, an island with bowls before it, belts for the line
    front(H, r, 30.9, 37.0, "wt_flute", niche=(31.5, 36.4))
    band(H, r, 30.9, 37.0, "STIR FRY GRILL")
    for u in (31.8, 32.9, 35.1, 36.2):
        on("wd_cold_pans", u)
    with P.draw(r) as m:
        m.cyl(STEEL, 34.0, -20.75, 0, 0.86, 0.95, n=18, caps=False), m.cyl("steel_dark", 34.0, -20.75, 0.86, 0.92, 1.0, n=18)
        for k in range(14):
            t = 2.4 * k
            q = 0.25 + 0.045 * k
            m.lathe(("wd_leaf", "wd_bread", "wd_apple", "wd_orange")[k % 4], 34.0 + q * math.cos(t), -20.75 + q * math.sin(t), [(0.09, 0.92), (0.04, 0.965)], 5)
    I.solid(r, (33.2, 19.95, 34.8, 21.55), 0, 0.92)
    at("fridge_reach", 36.3)
    hood(H, r, 32.8, 35.4, 19.85)
    island(H, r, 33.0, 35.0, 15.85, 16.6, bowls=True)
    for u in (33.4, 34.0, 34.6):
        P.on(r, "wt_bowls", u, 16.22, 0.92, 0)
    P.on(r, "wt_bowls", 33.55, 15.8, 0.35, 0), P.on(r, "wt_bowls", 34.45, 15.8, 0.35, 0)
    for u, v, a in ((31.2, 15.15, 0), (31.2, 16.45, 0), (36.8, 15.9, 0)):
        P.put(r, "uf_belt", u, v, a)

    # pasta, before black tile
    P.put(r, "counter_hot", 28.15, y + 0.45, 0, tint=OAK)
    front(H, r, 29.4, 30.5, "wt_pearl")
    band(H, r, 26.9, 30.5, "PASTA")
    on("wd_soup", 29.95)
    P.box(r, "wt_tile_black", 27.2, back - 0.012, 0, 30.6, back, TOP - 0.002, solid=False, skip="+y")
    at("wd_range", 27.6), at("wd_range", 28.55)
    hood(H, r, 27.0, 29.1)

    # deli and soup: bread on shelves before black tile, the case of cakes at its end
    front(H, r, 20.9, 25.6, "wt_flute", niche=(22.2, 24.4))
    band(H, r, 20.9, 25.6, "DELI & SOUP")
    on("wd_bread_board", 21.7), on("wd_cold_pans", 23.0), on("wt_bowls", 23.9), on("wd_soup", 24.9)
    P.box(r, "wt_tile_black", 20.7, back - 0.012, 0, 25.4, back, TOP - 0.002, solid=False, skip="+y")
    for u in (21.4, 22.4):
        P.put(r, "wd_shelf", u, back - 0.24, 0)
    at("oven_pizza", 23.8)
    P.put(r, "table_prep", 22.4, 20.9, 180)

    # food without gluten: a counter of its own
    front(H, r, X0 + 0.03, 20.1, "wt_pearl")
    band(H, r, X0 + 0.03, 20.1, "GLUTEN FREE", tall=0.2)
    on("wd_cold_pans", 17.9), on("wd_cakes", 19.1)
    at("wd_range", 18.0), at("fridge_reach", 19.3)

    # between the counters: steel flaps, so that nobody but the cooks goes behind them; doors to the kitchen, which stay shut
    for u0, u1 in ((20.13, 20.87), (25.63, 26.93), (30.53, 30.87), (37.03, 37.70), (42.57, 44.53), (49.93, 50.37)):
        P.box(r, STEEL, u0, y + 0.30, 0.12, u1, y + 0.35, 0.96, solid=False)
        I.solid(r, (u0, y + 0.24, u1, y + 0.40), 0, 0.96)
    for u in (43.25, 44.07, 31.45, 32.27, 25.86, 26.68):
        shut(H, r, P, u, back, leaf="door_steel", frame=STEEL, w=0.78, style="vision", glazed=0.2)

    # in the middle: salad, cereal and milk, fruit
    for k in range(3):
        P.put(r, "counter_salad", 41.6 + 2.42 * k, 16.0, 0, tint=OAK)
    for P2, x in ((P, 44.02), (Plan(I, (44.02, 16.0), 180), 0)):
        P2.box(r, "wt_copper", x - 1.3, (15.92 if P2 is P else -0.08), 2.42, x + 1.3, (16.0 if P2 is P else 0.0), 2.80, solid=False, skip="+y")
        P2.words(r, "SALAD BAR", x, (15.915 if P2 is P else -0.085), 2.61, 1.9, 0.2, mat="wt_back_lit")
    with P.draw(r) as m:
        for x in (42.8, 45.2):
            m.rod(BLACK, (x, 2.8, -16.0), (x, TOP, -16.0), 0.012, 4)
    island(H, r, 50.6, 54.6, 15.7, 16.5, "wt_slat")
    P.on(r, "wd_cereal", 51.8, 16.1, 0.92, 0), P.on(r, "wd_milk_box", 53.3, 16.14, 0.92, 0), P.on(r, "wt_bowls", 54.1, 16.1, 0.92, 0)
    for u in (21.6, 23.2, 24.8):                           # thin black lamps over the bread, screens with what there is today
        P.box(r, BLACK, u - 0.012, y + 0.44, 2.35, u + 0.012, y + 0.464, TOP - 0.002, solid=False), P.box(r, BLACK, u - 0.04, y + 0.41, 1.98, u + 0.04, y + 0.49, 2.36, solid=False)
    for u in (22.4, 28.0, 31.9, 36.1, 41.3, 48.6, 55.4):
        P.box(r, BLACK, u - 0.36, y + 0.62, 1.92, u + 0.36, y + 0.66, 2.36, solid=False)
        P.box(r, BLACK, u - 0.02, y + 0.63, 2.36, u + 0.02, y + 0.65, TOP - 0.002, solid=False)
        with P.draw(r) as m:
            q = lambda mat, a, b, c, d, z=0.004: m.quad(mat, (u + a, 1.94 + b, -y - 0.62 + z), (u + c, 1.94 + b, -y - 0.62 + z), (u + c, 1.94 + d, -y - 0.62 + z), (u + a, 1.94 + d, -y - 0.62 + z))
            q("wt_screen", -0.34, 0, 0.34, 0.40), q("wt_red", 0.10, 0.02, 0.32, 0.38, 0.007)
            for i in range(4):
                q("wd_dim", -0.30, 0.31 - 0.075 * i, -0.02 - 0.05 * (i % 2), 0.335 - 0.075 * i, 0.007)
    # cakes in a case of glass and black steel
    P.box(r, "wt_pearl", 27.5, 15.7, 0.1, 28.9, 16.45, 0.55), P.box(r, STEEL, 27.55, 15.75, 0, 28.85, 16.4, 0.1, solid=False)
    I.solid(r, (27.5, 15.7, 28.9, 16.45), 0, 1.35)
    with P.draw(r) as m:
        for x in (27.5, 28.18, 28.86):
            for z in (-15.74, -16.45):
                m.box(BLACK, x, 0.55, z, x + 0.04, 1.32, z + 0.04, "-y+y")
        m.box(BLACK, 27.5, 1.30, -16.45, 28.9, 1.35, -15.7)
        for h in (0.55, 0.93):
            m.box("wt_marble" if h < 0.6 else "glass", 27.52, h, -16.43, 28.88, h + 0.012, -15.72, "-y" if h < 0.6 else "")
        for z in (-15.71, -16.44):
            m.sheet("glass", (27.52, 0.56, z), (28.88, 0.56, z), (28.88, 1.30, z), (27.52, 1.30, z))
    for h in (0.565, 0.945):
        P.on(r, "wd_cakes", 28.2, 16.07, h, 0)
    island(H, r, 24.0, 27.2, 15.7, 16.5, "wt_oak")
    P.on(r, "wd_fruit", 24.75, 15.95, 0.92, 0), P.on(r, "wd_utensils", 25.6, 16.1, 0.92, 0), P.on(r, "wd_microwave", 26.2, 16.1, 0.92, 0), P.on(r, "wt_bowls", 26.85, 16.1, 0.92, 0)

    # drinks and soft ice along the white tiles of the east end
    E = Plan(I, (X0, BACK + 0.2), 90)
    front(H, r, 0.1, 3.1, "wt_pearl", y=-0.78, d=0.76, glass=False, P=E)
    band(H, r, 0.1, 3.1, "DRINKS", y=-0.45, P=E)
    for x, part in ((0.55, "drinks_machine"), (1.4, "drinks_machine"), (2.05, "wd_soft_serve"), (2.7, "coffee_urn")):
        E.on(r, part, x, -0.38, 0.92, 0)

    # trays and dishes go back here, beside the way out
    x0, x1, w = 57.0, 60.1, 17.0
    with P.draw(r) as m:
        m.box(STEEL, x0 - 0.12, 0.78, -w, x1 + 0.12, 0.90, -w + 0.10, "-z"), m.box(STEEL, x0 - 0.12, 1.60, -w, x1 + 0.12, 1.78, -w + 0.10, "-z")
        for x in (x0 - 0.12, (x0 + x1) / 2 - 0.06, x1):
            m.box(STEEL, x, 0.90, -w, x + 0.12, 1.60, -w + 0.10, "-z-y+y")
        m.box("wd_dim", x0, 0.90, -w + 0.012, x1, 1.60, -w + 0.02, "-z")
        for k in range(16):                              # the strips of the curtain
            x = x0 + 0.02 + (x1 - x0) * k / 16
            m.box(BLACK, x, 1.24, -w + 0.03, x + 0.16, 1.60, -w + 0.035, "-z")
        m.box(BLACK, x0, 0.862, -w + 0.08, x1, 0.885, -w + 0.46, "-y")
    P.box(r, STEEL, x0, w - 0.52, 0, x1, w - 0.001, 0.86, skip="+y")
    for x, part in ((57.5, "wt_plate"), (58.2, "wt_bowls"), (59.1, "wt_plate"), (59.7, "tray_meal")):
        P.on(r, part, x, w - 0.27, 0.886, 0, **(dict(tint="#8a6a50") if part == "tray_meal" else {}))
    P.words(r, "DISHES", (x0 + x1) / 2, w - 0.01, 2.05, 1.3, 0.2, mat="wt_letter")
    on_wall(H, r, P, "trash_station", 61.18, w, tint="#B98C5C")
    on_wall(H, r, P, "clock_wall", 56.75, w)


# ---- the way in ------------------------------------------------------------------------------------------------------

def entrance(H):
    I, q, u = H.I, H.r["dining entrance 1"], H.r["upper lobby 1"]
    P = H.P
    for v, s in ((4.36, 1), (9.2, -1)):                    # dark wood under the glass, on both sides of it
        P.box(q, "wt_wood", XP + G + 0.01, min(v, v + 0.03 * s), 0.0, X1 - 0.01, max(v, v + 0.03 * s), 0.98, solid=False)
    # four steel cabinets, three lanes between them
    for v in (4.98, 5.90, 6.82, 7.74):
        P.put(q, "wd_gate", 60.5, v, 90)
        with P.draw(q) as m:
            m.box(BLACK, 61.05, 0.80, -v - 0.055, 61.125, 1.12, -v + 0.055), m.box("wd_ok", 61.126, 1.02, -v - 0.03, 61.129, 1.08, -v + 0.03, "-x")
    I.solid(q, (60.2, 4.37, 60.8, 4.86), 0, 1.0)
    P.box(q, STEEL, 60.48, 4.37, 0.5, 60.52, 4.88, 0.96, solid=False)
    # who has no card pays at the till beside them
    P.put(q, "counter_plain", 59.4, 8.5, 90, tint=BROWN, tint2="#E8E4DA")
    P.on(q, "till", 59.4, 8.55, 1.0, 270)
    for v in (5.4, 6.8, 8.3):
        P.ceil(q, "wd_spot", 59.4, v), P.ceil(q, "wd_spot", 61.1, v)
    # seen from the lobby: the black beam with its letters, a lamp on each side, a dark frame
    L = Plan(I, (62.2, 6.78), 90)
    with L.draw(u) as m:
        m.box(BLACK, -2.2, 2.42, 0, 2.2, 2.88, 0.10, "-z")
    L.words(u, WORDS, 0, -0.105, 2.65, 3.2, 0.30, mat="wt_top")
    for x in (-2.75, 2.75):
        capsule(L, u, x, -0.0, 1.85)
