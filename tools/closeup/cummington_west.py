"""Cummington Mall 64, 96-100, 110-112 and 111 (the long low building between the Mall and Warren Towers).

Drawn whole here, as tools/closeup/cummington.py draws their neighbours to the east, with its Face, Win and
frame(): walls of flat colour with real holes, set-back glass, bars on the detail tier. 64, 96-100 and 111
are painted concrete frames with coloured infill; 110-112 is an old brick stable with a later two-storey
block at its north end. Which photograph shows what, and what is NOT RESOLVED: refs/survey/mall-warren-back-as-built.md.

Plates and fascias that carry names are blank.
"""
import math

from . import cummington as C
from . import kit as K
from .cummington import BACK, SHOW, Win, cut_at, row

G = None

M64, M96, M110, M111 = "way/221299025", "way/221299026", "way/1189269258", "way/29680807"
# top of the walls (m): 111 and 110-112 as filed; 64 and 96-100 by the city's roof data (filed: 10.7, which only
# the stepped corner and the pier tops of 96-100 come near)
HEIGHTS = {M64: 8.9, M96: 9.4, M110: 16.5, M111: 8.8}
BUILDINGS = set(HEIGHTS)

PLAIN = {
    "cmw_white_paint": (230, 230, 224), "cmw_frame_paint": (220, 221, 213), "cmw_pike_paint": (223, 224, 220),
    "cmw_blue_paint": (122, 146, 160), "cmw_bluebar_frame": (132, 152, 162), "cmw_salmon_paint": (182, 146, 134),
    "cmw_salmonbar_frame": (170, 146, 134), "cmw_cream_paint": (232, 223, 196), "cmw_green_paint": (126, 154, 140),
    "cmw_greenframe_paint": (220, 215, 194), "cmw_greybar_frame": (150, 160, 160), "cmw_westblue_paint": (150, 166, 176),
    "cmw_creambar_frame": (228, 220, 190), "cmw_peach_paint": (216, 200, 174), "cmw_mauve_paint": (180, 164, 158),
    "cmw_alley_brick": (208, 200, 180), "cmw_alleybar_frame": (120, 132, 122), "cmw_lining_paint": (220, 220, 214),
    "cmw_brown_paint": (90, 58, 52), "cmw_creamblock_paint": (204, 190, 154), "cmw_rowlock_paint": (201, 203, 198),
    "cmw_coping_metal": (44, 44, 46), "cmw_stair_mesh": (158, 168, 175), "cmw_stair_steel": (141, 151, 156), "cmw_stair_metal": (122, 130, 136),
    "block_b29a91": (178, 154, 145), "block_8a7876": (138, 120, 118), "block_b5ac98": (181, 172, 152),
    "cmw_stable_brick": (158, 106, 90), "cmw_later_brick": (148, 98, 84), "cmw_archring_brick": (136, 88, 75),
    "cmw_buffpaint_brick": (182, 164, 150), "cmw_halfworn_brick": (150, 118, 108), "cmw_wornbuff_brick": (164, 146, 128), "cmw_worn_brick": (116, 78, 72), "cmw_rough_granite": (185, 177, 163),
    "cmw_sash_frame": (37, 39, 43), "cmw_cap_metal": (142, 151, 156), "cmw_sill_concrete": (200, 194, 180),
    "cmw_slot_glass": (58, 66, 74),
    "cmw_door_steel": (183, 192, 196), "cmw_door_pale": (226, 224, 214), "cmw_door_dark": (52, 56, 60), "cmw_door_grey": (120, 126, 128),
}
MAUVE, PIKE = "block_b29a91", "block_8a7876"        # painted concrete block: the name gives it the joints of blockwork


class Gap:
    """A hole a person can step into: its jambs, head, floor and back are drawn by Front.window()."""
    lit, sill = False, None

    def __init__(self, u0, u1, y1, deep, lining, y0=0.0, back=None):
        self.u0, self.u1, self.y0, self.y1, self.deep, self.lining, self.back = u0, u1, y0, y1, deep, lining, back or lining


class Front(C.Face):
    def window(self, h, reveal, o=0.0):
        if not isinstance(h, Gap):
            return super().window(h, reveal, o)
        w, m, i = self.w, self.m, o - h.deep
        w.box(m, h.lining, h.u0 - 1, h.u0, -.1, h.y1, i, o, "r")
        w.box(m, h.lining, h.u1, h.u1 + 1, -.1, h.y1, i, o, "l")
        w.box(m, h.lining, h.u0, h.u1, h.y1, h.y1 + 1, i, o, "b")
        w.box(m, "cmw_sill_concrete", h.u0, h.u1, -.3, .02, i, o, "tf")
        w.rect(m, h.back, h.u0, h.u1, -.1, h.y1, i)

    def uneven(self, h, cuts, transom=(), bar=None):
        """Bars of a band window whose lights are not alike: cuts and the lights with a transom, as shares of it."""
        w, i = self.w.out(BACK - h.deep), h.bar if bar is None else bar
        L = h.u1 - h.u0
        for t in cuts:
            u, s = h.u0 + L * t, .034
            w.rect(self.d, i, u - s, u + s, h.y0, h.y1, .046)
        for a, c in transom:
            y, mid = h.y0 + (h.y1 - h.y0) * .3, h.u0 + L * (a + c) / 2
            w.rect(self.d, i, h.u0 + L * a, h.u0 + L * c, y - .03, y + .03, .044)
            w.rect(self.d, i, mid - .025, mid + .025, y, h.y1, .043)

    def steel_door(self, u, y=0.0, wide=.95, high=2.15, mat="cmw_door_steel", o=BACK, frame="cmw_door_grey", lamp=True):
        self.leaf(u, wide, high, mat, frame, y=y, o=o)
        if lamp:
            K.wall_pack(self.d, self.w.out(o), u, y + high + .45, effort=0)
            K.glow(self.ctx, self.w.out(o), K.Rect(u - .13, u + .13, y + high + .4, y + high + .52), .17, "lit_neutral", 16.2, 30.6)


def facing(ring, places):
    """Walls of a ring by where they stand: for each world place (x, z) the index of the edge nearest to it."""
    out = []
    for x, z in places:
        def far(i):
            a, b = ring[i], ring[(i + 1) % len(ring)]
            dx, dy = b[0] - a[0], b[1] - a[1]
            t = max(0, min(1, ((x - a[0]) * dx + (-z - a[1]) * dy) / (dx * dx + dy * dy)))
            return math.hypot(a[0] + dx * t - x, a[1] + dy * t + z)
        out.append(min(range(len(ring)), key=far))
    if len(set(out)) != len(out):
        raise SystemExit("closeup/cummington_west.py: an outline is not the one this was drawn for")
    return out


def walls_of(ring, places, outs):
    order = facing(ring, places)
    ds = [0.0] * len(ring)
    for i, d in zip(order, outs):
        ds[i] = d
    out = C.outline(ring, ds)
    return out, [K.Wall(out[i], out[(i + 1) % len(out)]) for i in order]


def build(mesh, b, ctx, rng, vols):
    ring = vols[0].rings[0]
    return {M64: sixty_four, M96: ninety_six, M110: stable, M111: one_eleven}[b.ref](mesh, ctx, b.ref, ring)


def strips(f, mat, u0, u1, rows, o1=SHOW - .03):
    """Level members of a painted frame between two piers."""
    for y0, y1 in rows:
        f.box("m", mat, u0, u1, y0, y1, BACK, o1, "ftb")


# ---- 111 --------------------------------------------------------------------------------------------

# foot of the wall, the two bands of windows, and the frame's members between them
LOW, HIGH = (1.0, 3.3), (4.75, 7.0)
ROWS_111 = [(-.3, .22), (.86, 1.0), (3.3, 3.62), (4.45, 4.75), (7.0, 7.45), (8.05, 8.8)]
LIGHTS = (.2, .5, .8)


def one_eleven(mesh, ctx, key, ring):
    top = HEIGHTS[key]
    out, W = walls_of(ring, [(236, 102.5), (317, 118.4), (364, 117), (283, 95), (200.2, 88.3)], [.3] * 5)
    C.shell(mesh, ctx, out, top - .7, top, "cmw_white_paint", "cmw_white_paint", "cum_roof")
    rng = K.rng(key, "blinds")
    white, green = "cmw_white_paint", "cmw_greenframe_paint"
    BLUE, SALMON = ("cmw_blue_paint", "cmw_bluebar_frame", white), ("cmw_salmon_paint", "cmw_salmonbar_frame", white)
    CREAM, SAGE = ("cmw_cream_paint", "cum_white_paint", white), ("cmw_green_paint", "cmw_greybar_frame", green)

    def bay(f, a, c, look, low=None, high=True, frieze=True):
        """One bay between piers at a and c (their middles). low: its own openings of the ground storey."""
        panel, bar, mat = look
        p, q, wins = a + .375, c - .375, []
        bands = [HIGH] if high else []
        if low is None:
            bands = [LOW] + bands
        for y0, y1 in bands:
            h = Win(p + .12, q - .12, y0, y1, 1, 1, .12, "cum_glass", bar, blind=rng.choice((0, .35, .6, .6, .85)), wide=.07)
            wins.append(h)
            f.uneven(h, LIGHTS, ((0, .2), (.8, 1)))
        f.field(panel, a, c, -.3, top, wins + (low or []), BACK)
        gaps = [(h.u0 - .1, h.u1 + .1) for h in low or [] if h.y0 < .8]
        for y0, y1 in ROWS_111:
            for r, s in f.w.spans(gaps if y0 < 3.2 else [], p, q):
                f.box("m", mat, r, s, y0, y1, BACK, SHOW - .03, "ftb" + ("lr" if gaps and y0 < 3.2 else ""))
        if low is not None:                                  # what is wall beside the openings of a bay of its own is painted like the frame
            for r, s in f.w.spans([(h.u0, h.u1) for h in low], p, q):
                f.box("m", mat, r, s, 1.0, 3.3, BACK, SHOW - .05, "flr")

    # the Mall, west half: blue, salmon, cream; u from the west
    f = Front(mesh, ctx, key, W[0], share=.45)
    L, n = f.w.L, 12
    s = L / n
    for k in range(n):
        a, c = k * s, (k + 1) * s
        look = BLUE if k < 4 else SALMON if k < 11 else CREAM
        low = None
        if k == 7:                                           # the entrance: a deep recess with pale sides, a window either side
            low = [Win(a + .5, a + 1.75, *LOW, 2, 1, .12, bar=look[1], blind=.4, wide=.07), Gap(a + 2.1, a + 3.9, 3.3, 2.0, "cmw_lining_paint"),
                   Win(c - 1.6, c - .5, *LOW, 1, 1, .12, bar=look[1], blind=.7, wide=.07)]
            entrance = a + 3.0
        bay(f, a, c, look, low)
    piers = [(k * s, .75, top + .3 if k in (0, 4, 8, 9, 11) else None) for k in range(n + 1)]
    C.frame(f, white, piers, [], top)
    f.box("m", white, 0, L, 8.55, 8.62, SHOW, SHOW + .06, "ftb")
    for u, w2 in ((2.05 * s, .2), (9 * s + .55, .17)):       # narrow upright strips of the panel colour
        f.box("d", BLUE[0] if u < 25 else SALMON[0], u - w2, u + w2, .5, 8.3, BACK, SHOW + .012, "f")
    a, c = 8 * s, 9 * s                                      # the pavilion east of the entrance: a low stepped gablet
    f.gable(white, [(a, top), (c, top), (c, top + .4), (c - .7, top + .4), (c - .7, top + .62), ((a + c) / 2, top + .95), (a + .7, top + .62), (a + .7, top + .4), (a, top + .4)], -.3, SHOW)
    f.w.rect(f.d, SALMON[0], a + 1.3, c - 1.3, top + .12, top + .5, SHOW + .02)
    deep = Front(mesh, ctx, key, f.w.out(BACK - 2.0))
    deep.leaf(entrance, .95, 2.4, "cmw_door_dark", "cmw_sash_frame", 1, "entrance", transom=.5, handle="pull")
    K.glow(ctx, deep.w, K.Rect(entrance - .4, entrance + .4, .5, 2.9), .06, "lit_soft", 15.5, 30.5)
    f.w.out(SHOW).rect(f.d, "cum_44_sill", entrance + 1.0, entrance + 1.36, 1.35, 2.2, .02)       # a plate without letters
    K.glow(ctx, f.w.out(BACK - 1.95), K.Rect(entrance - .8, entrance - .55, 2.8, 3.0), .02, "lit_neutral", 16.2, 30.6)

    # the Mall, east half: cream, then green; u from the bend
    f = Front(mesh, ctx, key, W[1], share=.45)
    L, n = f.w.L, 15
    s, top_door = L / n, None
    for k in range(n):
        a, c = k * s, (k + 1) * s
        look, low = CREAM if k < 9 else SAGE, None
        if k == 2:                                           # two tall windows, a round vent, a service door under a louvre
            low = [Win(a + .55, a + 1.85, *LOW, deep=.12, bar=CREAM[1], blind=.35, wide=.07), Win(a + 3.75, a + 4.95, *LOW, deep=.12, bar=CREAM[1], blind=.5, wide=.07)]
        elif k == 5:                                         # the second recessed doorway
            low = [Win(a + .5, a + 1.5, *LOW, deep=.12, bar=CREAM[1], blind=.2, wide=.07), Gap(a + 1.9, a + 3.5, 3.3, 1.3, "cmw_white_paint", back="cum_dark"),
                   Win(a + 3.9, c - .5, *LOW, 2, 1, .12, bar=CREAM[1], blind=.6, wide=.07)]
        bay(f, a, c, look, low)
        if k == 2:
            f.leaf(a + 5.42, .8, 2.1, "cmw_door_pale", "cum_white_paint", o=SHOW - .05)
            K.louvre(f.d, f.w.out(SHOW - .05), K.Rect(a + 5.05, a + 5.8, 2.35, 3.15), "cmw_rowlock_paint", effort=0)
            K.lathe(f.d, f.w.out(SHOW - .05), (a + 2.8, 3.1, 0), [(.24, 0), (.24, .05), (0, .09)], "cmw_door_grey", axis="o", sides=12)
        if k == 5:
            Front(mesh, ctx, key, f.w.out(BACK - 1.3)).leaf(a + 2.7, .95, 2.3, "cmw_door_dark", "cmw_sash_frame", 1, "entrance", handle="pull")
            K.glow(ctx, f.w.out(BACK - 1.3), K.Rect(a + 2.3, a + 3.1, .5, 2.2), .06, "lit_soft", 15.5, 30.5)
    C.frame(f, white, [(k * s, .75, top + .3 if k in (0, 5) else None) for k in range(9)], [], top)
    C.frame(f, green, [(9 * s, .75, top + .3)] + [(k * s, .75, None) for k in range(10, 15)] + [(L - .45, .9, top + .3)], [], top)
    f.box("m", white, 0, 9 * s, 8.55, 8.62, SHOW, SHOW + .06, "ftb")
    f.box("m", green, 9 * s, L, 8.55, 8.62, SHOW, SHOW + .06, "ftb")
    f.box("d", SAGE[0], L - .75, L - .4, .5, 8.3, SHOW, SHOW + .012, "f")
    stair(f, 13 * s + 2.6, SAGE)                             # its landing ends some 3 m from the corner
    bed = [f.w.at(10.4 * s, 0), f.w.at(13 * s, 0)]
    K.planting(f.d, [bed[1], bed[0]] if K.Wall(*bed).n[0] * f.w.n[0] + K.Wall(*bed).n[1] * f.w.n[1] < 0 else bed, depth=1.5, out=SHOW + .04, pitch=.42, h=.95, seed=key, kinds=("shrub", "shrub", "shrub", "grass"), edge=None, effort=2)

    # Hinsdale Mall: a wide bay between two narrow ones that carry low gables, green; u from the south
    f = Front(mesh, ctx, key, W[2], share=.45)
    L = f.w.L
    q = (0, L / 4, L * 3 / 4, L)
    for k, (a, c) in enumerate(zip(q, q[1:])):
        low = None
        if k == 1:                                           # a long window over a plain foot, and the entrance in a recess
            low = [Win(a + .6, a + 5.6, *LOW, 4, 1, .12, bar=SAGE[1], blind=.5, wide=.07), Gap(a + 6.1, c - .6, 3.3, 1.2, green)]
            door = (a + 6.1 + c - .6) / 2
        bay(f, a, c, SAGE, low)
        m = (a + c) / 2                                      # a raised lozenge in the panel between the storeys
        f.w.face(f.d, "cmw_greybar_frame", [(m - .32, 4.03, BACK + .02), (m, 3.75, BACK + .02), (m + .32, 4.03, BACK + .02), (m, 4.32, BACK + .02)])
        if k == 1:
            for u0, u1 in ((a + .375, a + 6.1), (c - .6, c - .375)):       # no green beside the recess
                f.box("m", green, u0, u1, -.3, 1.0, BACK, SHOW - .05, "flr")
            f.box("m", green, a + .375, c - .375, 3.36, 3.5, SHOW - .03, SHOW + .2, "flrtb")
        else:
            f.gable(green, [(a, top), (c, top), (c, top + .45), (c - .8, top + .45), (m, top + .95), (a + .8, top + .45), (a, top + .45)], -.3, SHOW)
    deep = f.w.out(BACK - 1.2)
    Front(mesh, ctx, key, deep).leaf(door, .95, 2.2, "cmw_door_grey", "cmw_sash_frame", 1, "vision")
    K.glow(ctx, deep, K.Rect(door - .13, door + .13, 2.72, 2.86), .1, "lit_neutral", 16.2, 30.6)
    C.frame(f, green, [(.45, .9, None), (q[1], .8, None), (q[2], .8, None), (L - .4, .8, None)], [], top)
    f.box("m", green, 0, L, 8.55, 8.62, SHOW, SHOW + .06, "ftb")
    for u in (.57, q[1], q[2], L - .4):                      # an upright strip of the green in every pier
        f.box("d", SAGE[0], u - .17, u + .17, .95, 8.3, SHOW, SHOW + .012, "f")

    # the west end: white and pale blue, one large window over the drive, a stepped gablet
    f = Front(mesh, ctx, key, W[4], share=.45)
    L, mid, pale = f.w.L, f.w.L / 2, "cmw_westblue_paint"
    wins = [Win(mid - 1.9, mid + 1.9, *HIGH, 3, 1, .12, bar="cum_white_paint", blind=.4, wide=.07)]
    wins += [Win(u - .6, u + .6, *LOW, 1, 2, .12, bar="cum_white_paint", blind=.5, wide=.07) for u in (1.9, mid, L - 1.9)]
    f.field(pale, 0, L, -.3, top, wins, BACK)
    strips(f, white, .45, L - .45, [(-.3, .22), (.86, 1.0), (3.3, 3.62), (4.45, 4.75), (7.0, 7.45), (8.05, 8.8)])
    C.frame(f, white, [(.45, .9, top + .3), (mid - 2.4, .7, None), (mid + 2.4, .7, None), (L - .45, .9, top + .3)], [], top)
    f.gable(white, [(mid - 3.4, top), (mid + 3.4, top), (mid + 3.4, top + .35), (mid + 2.2, top + .35), (mid + 2.2, top + .62), (mid + 1.1, top + .62), (mid + 1.1, top + .9),
                    (mid - 1.1, top + .9), (mid - 1.1, top + .62), (mid - 2.2, top + .62), (mid - 2.2, top + .35), (mid - 3.4, top + .35)], -.3, SHOW)
    f.w.rect(f.d, pale, mid - 1.6, mid + 1.6, 7.6, 7.95, SHOW)

    # the alley: plain painted brick, tall windows, what hangs and stands on it. u from the east
    f = Front(mesh, ctx, key, W[3], share=.3)
    L, wins, doors = f.w.L, [], [f.w.L * t for t in ALLEY_DOORS]
    n = round(L / 3.9)
    for k in range(n):
        u = L * (k + .5) / n
        for j, y in enumerate((1.05, 4.9)):
            if j or min(abs(u - d) for d in doors) > 1.9:
                wins.append(Win(u - .8, u + .8, y, y + 2.45, 3, 4, .1, bar="cmw_alleybar_frame", blind=.4 if (k * 5 + j) % 4 == 0 else 0, wide=.05, sill="cmw_sill_concrete" if not j else None))
    f.field("cmw_alley_brick", 0, L, -.3, top - .22, wins)
    f.box("m", "cmw_white_paint", 0, L, top - .22, top, -.1, .06, "flrb")
    for d in doors:
        f.steel_door(d, mat="cmw_door_grey", o=0)
    for u in (24.0, 71.0, 103.0, 139.0):
        K.downspout(f.d, f.w, u, top - .3, effort=0)
    for u, y in ((12.0, 3.95), (57.5, 4.05), (121.0, 3.95)):
        K.conduit(f.d, f.w, [(u, .3), (u, y), (u + 13.5, y)], effort=0)
        K.cabinet(f.c, f.w, u - .3, u + .3, .9, 1.7, .14)
    C.roof_boxes(f, top - .7, ((22.0, 6.0, 5.0, 3.0, 1.6), (64.0, 7.5, 3.2, 2.2, 1.3), (96.0, 6.5, 6.0, 3.0, 1.9), (133.0, 5.5, 3.0, 2.4, 1.4)), "mech")
    C.solid(ctx, ring, top)
    return top + .95


ALLEY_DOORS = (.2155, .3494, .4970, .7751)                   # shares of the wall from the east: where small bridges cross the real, sunken alley (city data)


def stair(f, u, look):
    """The roofed steel stair on the Mall: a flight up to the east along the footway, back to the west along the wall."""
    st, mt, d, m = "cmw_stair_steel", "cmw_stair_metal", f.d, f.m
    w = K.Wall(f.w.a, f.w.b, tops=True)
    in0, in1, out0, out1, mid, high = .22, 1.4, 1.5, 2.75, 2.2, 4.3
    a, b, c = u, u + 4.5, u + 6.8                            # foot of the flight, edge of the landing, its far end
    post = K.flat_section(.12, .12)

    def infill(p, q):                                        # the mesh between the rails, seen from both sides
        lo, hi = [(*r[:1], r[1] + .16, r[2]) for r in (p, q)], [(*r[:1], r[1] + .94, r[2]) for r in (q, p)]
        w.face(d, "cmw_stair_mesh", lo + hi)
        w.face(d, "cmw_stair_mesh", (lo + hi)[::-1])

    def flight(ua, ya, ub, yb, o0, o1):
        n = round(abs(yb - ya) / .18)
        for o in (o0 + .03, o1 - .03):
            K.tube(m, w, [(ua, ya - .05, o), (ub, yb - .05, o)], K.flat_section(.06, .28), st)
            K.pipe_rail(d, w, [(ua, ya + .05, o), (ub, yb + .05, o)], h=.98, rails=3, mat=st, r=.022, every=1.3, square=True, effort=0)
            infill((ua, ya, o), (ub, yb, o))
        for k in range(1, n):
            t = k / n
            x, y = ua + (ub - ua) * t, ya + (yb - ya) * t
            w.box(d, mt, x - .14, x + .14, y - .03, y + .01, o0 + .06, o1 - .06, "ftblrk")

    def landing(p, q, y, o0, o1):
        w.box(m, st, p, q, y - .24, y, o0, o1, "flrktb")

    flight(a, .02, b, mid, out0, out1)
    landing(b, c, mid, in0, out1)
    flight(b, mid, a + .6, high, in0, in1)
    landing(a - 1.6, a + .6, high, in0, out0 + .3)
    K.pipe_rail(d, w, [(b, mid, out1 - .05), (c - .05, mid, out1 - .05), (c - .05, mid, in0 + .1)], h=1.05, rails=4, mat=st, r=.022, every=1.0, square=True, effort=0)
    K.pipe_rail(d, w, [(a - 1.55, high, in0 + .1), (a - 1.55, high, out0 + .25), (a + .6, high, out0 + .25)], h=1.05, rails=4, mat=st, r=.022, every=1.0, square=True, effort=0)
    for y, pts in ((mid, ((b, out1 - .05), (c - .05, out1 - .05), (c - .05, in0 + .1))), (high, ((a - 1.55, in0 + .1), (a - 1.55, out0 + .25), (a + .6, out0 + .25)))):
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            infill((x0, y, z0), (x1, y, z1))
    w.box(m, mt, a - .03, a + .03, -.1, 2.1, in0, in1, "flrk")       # a sheet closes the space under the upper flight
    # posts, and the crossed ties under the landing
    for x, o, y in ((a - .1, out1 + .02, 2.55), (b, out1 + .02, 5.0), (c, out1 + .02, 5.55), (c, in0 + .1, 5.55), (a - 1.6, out0 + .3, 6.95), (a + .6, out0 + .3, 6.95), (a - 1.6, in0 + .1, 6.95)):
        K.tube(m, w, [(x, -.1, o), (x, y, o)], post, st)
    for p, q, o0, o1 in ((b, c, out1, out1), (c, c, in0 + .1, out1)):
        for lo, hi in ((.1, mid - .25), (mid - .25, .1)):
            K.tube(d, w, [(p, lo, o0), (q, hi, o1)], K.flat_section(.06, .06), st)
    # the roofs: one leaning with the lower flight, level over the landing, and a small one over the upper door
    for p, q, y0, y1, o0, o1 in ((a - .5, b, 2.6, 5.2, out0 - .15, out1 + .3), (b, c + .25, 5.2, 5.62, in0, out1 + .3), (a - 1.9, a + 1.1, 7.05, 6.85, in0 - .1, out0 + .6)):
        t = .16
        for mat, pts in ((mt, [(p, y0 + t, o1), (q, y1 + t, o1), (q, y1 + t, o0), (p, y0 + t, o0)]), (mt, [(p, y0, o0), (q, y1, o0), (q, y1, o1), (p, y0, o1)]),
                         (st, [(p, y0, o1), (q, y1, o1), (q, y1 + t, o1), (p, y0 + t, o1)]), (st, [(q, y1, o0), (p, y0, o0), (p, y0 + t, o0), (q, y1 + t, o0)]),
                         (st, [(p, y0, o0), (p, y0, o1), (p, y0 + t, o1), (p, y0 + t, o0)]), (st, [(q, y1, o1), (q, y1, o0), (q, y1 + t, o0), (q, y1 + t, o1)])):
            w.face(m, mat, pts)
    w.box(d, st, a - .75, a - .5, 2.56, 2.8, out0 - .15, out1 + .3, "flrktb")
    f.leaf(a - .5, .95, 2.1, "cmw_door_grey", "cmw_sash_frame", 1, "vision", y=high + .02, o=.0)
    K.glow(f.ctx, f.w, K.Rect(b + .4, b + .7, 4.6, 4.75), .3, "lit_neutral", 16.2, 30.6)
    K.glow(f.ctx, f.w, K.Rect(a + .3, a + .55, 6.5, 6.65), .3, "lit_neutral", 16.2, 30.6)


# ---- 64 and 96-100 -------------------------------------------------------------------------------------

def upright(f, mat, u0, u1, y0, y1):
    f.box("m", mat, u0, u1, y0, y1, BACK, SHOW - .03, "flr")


def pike_side(f, top, n, beam, west=0):
    """The side toward the Turnpike: a white frame, painted block, three slits a bay at the foot of each panel. west: how
    many bays from the left have other windows."""
    s, L, white = f.w.L / n, f.w.L, "cmw_pike_paint"
    for k in range(n):
        a, c = k * s, (k + 1) * s
        for y0, y1, y in ((-.3, beam[0] + .3, 1.42), (beam[0] + .3, top, beam[1] + .1)):
            if k < west and k == 0:
                wins = [Win(a + 1.3, c - .9, y + .55, y + 1.5, 3, 1, .14, bar=white, blind=.3, wide=.06)]
            elif k < west:
                wins = [Win(u - .45, u + .45, y + .4, y + 1.35, 1, 1, .14, bar=white, wide=.06) for u in (a + 1.0, c - 1.0)]
            else:
                wins = [Win(u - .17, u + .17, y, y + 1.15, 1, 1, .14, "cmw_slot_glass", "cmw_sash_frame", wide=.03, lit=j == 1) for j, u in enumerate((a + .72, (a + c) / 2, c - .72))]
            f.field(PIKE, a, c, y0, y1, wins, BACK)
    C.frame(f, white, [(k * s, .7, None) for k in range(n + 1)], [(.7, 1.35), beam, (top - .75, top)], top)
    f.box("m", "cmw_coping_metal", 0, L, top, top + .12, -.3, SHOW + .04, "flrt")


def display(f, u0, u1, bar="cmw_creambar_frame", lights=2, y0=.8, y1=3.4):
    """A shop-high pane over a moulded sill."""
    f.box("m", "cmw_frame_paint", u0 - .1, u1 + .1, y0 - .16, y0, BACK, SHOW + .03, "flrtb")
    return Win(u0, u1, y0, y1, lights, 1, .14, "cum_glass", bar, wide=.09, thin=.035)


def sixty_four(mesh, ctx, key, ring):
    top, pale, cream, bar = HEIGHTS[key], "cmw_frame_paint", "cmw_cream_paint", "cmw_creambar_frame"
    out, W = walls_of(ring, [(273, 129), (269.5, 144.6), (299.9, 144), (242.7, 129.6)], [.3, .3, 0, 0])
    C.shell(mesh, ctx, out, top - .7, top, pale, pale)
    for w in W[2:]:
        mesh.wall(pale, w.a, w.b, -.3, top)
    # the Mall; u from the east
    f = Front(mesh, ctx, key, W[0], share=.45)
    L, n = f.w.L, 8
    s = L / n
    for k in range(n):
        a, c = k * s + .3, (k + 1) * s - .3
        low, posts, doors = [], [], []
        if k in (0, 4):
            low, posts = [display(f, a + .35, a + 4.4), display(f, a + 5.0, c - .35, lights=1)], [(a + 4.4, a + 5.0)]
        elif k in (1, 5):                                    # a window, a blank panel, a flush steel door
            low, doors = [display(f, a + .35, a + 3.6), Win(c - 1.45, c - .45, 0, 2.3, deep=.1, glass="cmw_door_grey", bar="cmw_door_grey", lit=False)], [c - .95]
            posts = [(a + 3.6, a + 3.95), (c - 1.85, c - 1.45), (c - .45, c)]
        elif k == 2:                                         # high windows over a rowlock sill
            low = [Win(a + .35, a + 4.2, 1.45, 3.4, 3, 2, .12, bar=bar, blind=.4, wide=.07), Win(a + 4.8, c - .35, 1.45, 3.4, 2, 2, .12, bar=bar, blind=.4, wide=.07)]
            f.box("m", "cmw_rowlock_paint", a + .25, c - .25, 1.32, 1.45, BACK, SHOW, "flrtb")
        elif k == 3:                                         # the main entrance beside a display window
            low, posts = [display(f, a + .35, a + 3.9), Gap(c - 2.25, c - .35, 3.4, .5, pale, back="cum_glass")], [(a + 3.9, c - 2.25), (c - .35, c)]
        elif k == 6:
            low = [Win(a + 3.4, c - .35, 1.45, 3.4, 3, 2, .12, bar=bar, blind=.5, wide=.07)]
            posts = [(a + 2.9, a + 3.3)]
        else:                                                # a recess lined with cream block, a slim post, a steel door
            low, posts = [Gap(a + .5, a + 3.1, 3.4, 1.4, "cmw_creamblock_paint")], [(a, a + .5), (a + 3.1, a + 3.7)]
        wide = (c - a) * (.62 if k == 6 else .9)
        mid = (a + c) / 2
        up = Win(mid - wide / 2, mid + wide / 2, 5.25, 7.45, 3 if k == 6 else 4, 2, .12, bar=bar, blind=(.4, .6, .3, .55)[k % 4], wide=.07, sill=pale)
        f.field(cream, k * s, (k + 1) * s, -.3, top, low + [up], BACK)
        for p, q in f.w.spans([(h.u0, h.u1) for h in low if h.y0 < .3], a, c):
            f.box("m", pale, p, q, -.3, .3, BACK, SHOW - .03, "flrt")
        for p, q in posts:
            upright(f, pale, p, q, .3 if q - p < 1 else -.3, 3.7)
        for d in doors:
            f.leaf(d, .92, 2.15, "cmw_door_steel", "cmw_door_grey", 1, "vision", o=BACK - .1)
            K.wall_pack(f.d, f.w.out(BACK), d, 2.8, effort=0)
        if k == 3:
            g, u = f.w.out(BACK - .5), c - 1.3
            K.door(f.c, g, u, 0, .85, 2.35, 2, "entrance", "cum_door_cream", bar, "cum_glass", .75, handle="pull", metal="kit_steel", far=f.d)
            K.glow(ctx, g, K.Rect(u - .8, u + .8, .5, 3.2), .05, "lit_soft", 15.5, 30.5)
            f.w.rect(f.d, "cum_44_sill", c - 3.0, c - 2.5, 1.5, 2.6, SHOW - .01)       # a plate without letters
        if k == 7:
            g = f.w.out(BACK - 1.4)
            K.door(f.c, g, a + 1.15, 0, .92, 2.15, 1, "vision", "cmw_door_steel", "cmw_door_grey", handle="lever", metal="kit_steel", far=f.d)
            f.box("m", pale, a + 2.0, a + 2.12, 0, 3.4, BACK - .12, BACK, "flrk")
            K.cabinet(f.d, f.w.out(BACK), a + 4.3, a + 4.8, 1.3, 2.0, .06, "cmw_frame_paint")
    C.frame(f, pale, [(k * s, .6, top + .55 if k in (0, 3, 4, 7) else None) for k in range(n + 1)], [(3.7, 4.5), (8.0, top)], top)
    f.box("m", pale, 0, L, 4.36, 4.5, SHOW - .03, SHOW + .05, "ftb")
    f.box("d", cream, .6, L - .6, 8.3, 8.42, SHOW - .03, SHOW - .02, "f")

    f = Front(mesh, ctx, key, W[1], share=.25)
    pike_side(f, top, 8, (3.95, 4.75))
    C.roof_boxes(f, top - .7, ((12.0, 7.0, 4.0, 2.4, 1.4), (36.0, 8.0, 5.0, 2.6, 1.7), (51.0, 6.0, 2.6, 2.0, 1.2)), "mech")
    C.solid(ctx, ring, top)
    return top + .55


def bushes(m, w, a, c, out, seed, depth=1.3, h=1.0):
    K.planting(m, [w.at(a), w.at(c)], depth=depth, out=out, pitch=.5, h=h, seed=f"{seed}{a:.1f}", kinds=("shrub", "shrub", "shrub", "grass"), edge=None, effort=2)


def ninety_six(mesh, ctx, key, ring):
    top, pale, brown = HEIGHTS[key], "cmw_frame_paint", "cmw_brown_paint"
    out, W = walls_of(ring, [(219.6, 116.1), (216.5, 131.1), (193.4, 117.6), (242.7, 129.6)], [.3, .3, .3, 0])
    C.shell(mesh, ctx, out, top - .7, top, pale, pale)
    mesh.wall(pale, W[3].a, W[3].b, -.3, top)
    # the Mall; u from the east
    f = Front(mesh, ctx, key, W[0], share=.4)
    L, n = f.w.L, 7
    s, dark = L / n, "cmw_sash_frame"
    slim = dict(deep=.14, bar=pale, wide=.05)
    for k in range(n):
        a, c = k * s + .3, (k + 1) * s - .3
        mid, low, posts = (a + c) / 2, [], []
        if k in (0, 2, 4):
            low = [Win(u - .35, u + .35, .95, 3.15, blind=.5, **slim) for u in ((a + .9, mid, c - .9) if k != 2 else (a + 1.2, c - 1.2))]
        elif k == 1:
            low = [Win(u - .35, u + .35, .95, 3.15, blind=.7, **slim) for u in (mid - 1.5, mid + 1.5)]
        elif k == 3:                                         # a steel door, a flat brown panel, a slim window under a louvre
            low = [Win(a + .5, a + 1.5, 0, 2.3, deep=.1, glass="cmw_door_grey", bar="cmw_door_grey", lit=False), Win(c - 1.5, c - .8, .95, 2.6, blind=.6, **slim), Win(c - 1.9, c - .4, 2.75, 3.4, deep=.1, bar=pale, louvre=True, thin=.12)]
            posts = [(a, a + .5), (a + 1.5, a + 1.95), (a + 3.4, a + 3.85)]
        elif k == 5:                                         # the entrance recess, dark inside
            low, posts = [Gap(a + 1.2, a + 3.6, 3.7, 1.6, brown), Win(c - 1.4, c - .7, .95, 3.15, blind=.4, **slim)], [(a + .75, a + 1.2), (a + 3.6, a + 4.05)]
        else:
            low = [Win(a + .5, c - .5, 2.3, 3.5, 4, 1, .12, bar=pale, blind=.3, wide=.06)]
        if k in (1, 4):
            up = [Win(u - .4, u + .4, 5.8, 7.3, blind=.5, **slim) for u in (a + 1.2, c - 1.2)]
        elif k == 5:
            up = [Win(mid - .4, mid + .4, 5.8, 7.3, blind=.3, **slim)]
        else:
            up = [Win(u - .4, u + .4, 5.8, 7.3, blind=.4 * (k % 2), **slim) for u in (a + 1.0, mid, c - 1.0)]
        f.field(MAUVE, k * s, (k + 1) * s, -.3, top, low + up, BACK)
        gaps = [(h.u0, h.u1) for h in low if h.y0 < .3]
        for p, q in f.w.spans(gaps, a, c):                   # a white foot with a dark slot in it
            f.box("m", pale, p, q, -.3, .62, BACK, SHOW - .03, "flrt")
            f.w.rect(f.d, brown, p + .25, q - .25, .22, .36, SHOW - .024)
        for p, q in posts:
            upright(f, pale, p, q, .62, 4.0)
        if k == 3:
            f.leaf(a + 1.0, .92, 2.15, "cmw_door_steel", "cmw_door_grey", o=BACK - .1)
            f.w.rect(f.m, "cmw_salmon_paint", a + 1.95, a + 3.4, .62, 3.4, BACK + .02)
            K.wall_pack(f.d, f.w.out(BACK), a + 1.0, 2.8, effort=0)
        if k == 5:
            g = f.w.out(BACK - 1.6)
            K.door(f.c, g, a + 2.4, 0, .9, 2.3, 2, "entrance", "cmw_door_dark", dark, "cum_glass", .8, handle="pull", metal="kit_steel", far=f.d)
            K.glow(ctx, g, K.Rect(a + 1.6, a + 3.2, .5, 3.1), .05, "lit_soft", 15.5, 30.5)
            f.w.rect(f.d, "cum_44_sill", a + 3.68, a + 3.98, 1.4, 2.3, SHOW - .02)
    C.frame(f, pale, [(k * s, .6, top + .6 if k in (0, 3, 6, 7) else None) for k in range(n + 1)], [(4.0, 4.6), (8.55, top)], top)
    f.box("m", pale, 0, L, 4.48, 4.6, SHOW - .03, SHOW + .05, "ftb")

    f = Front(mesh, ctx, key, W[1], share=.25)               # u from the west
    pike_side(f, top, 7, (4.0, 4.8), west=2)
    f.box("m", "cmw_pike_paint", 0, .35, top + .12, 10.7, -.3, SHOW, "flrkt")
    C.roof_boxes(f, top - .7, ((14.0, 7.0, 4.5, 2.6, 1.5), (33.0, 8.0, 3.0, 2.2, 1.3)), "mech")

    # the end toward the court: peach panels in a mauve-grey frame, the parapet steps up to the south; u from the north
    f = Front(mesh, ctx, key, W[2], share=.4)
    L, n, mauve = f.w.L, 4, "cmw_mauve_paint"
    s = L / n
    for k in range(n):
        a, c = k * s, (k + 1) * s
        mid = (a + c) / 2
        low = Win(mid - .5, mid + .5, 0, 2.3, deep=.1, glass="cmw_door_dark", bar=dark, lit=False) if k in (1, 3) else Win(mid - .75, mid + .75, 1.3, 2.5, 2, 1, .14, bar=dark, blind=.3, wide=.05)
        f.field("cmw_peach_paint", a, c, -.3, top, [low, Win(mid - .45, mid + .45, 5.6, 7.0, 1, 1, .14, bar=dark, blind=.4 * (k % 2), wide=.05)], BACK)
        for p, q in f.w.spans([(low.u0, low.u1)] if low.y0 < .1 else [], a, c):
            f.box("m", mauve, p, q, -.3, .3, BACK, SHOW - .03, "flrt")
        if k in (1, 3):
            f.leaf(mid, .92, 2.15, "cmw_door_dark", dark, 1, "vision", o=BACK - .1)
            f.lamp_at(mid, 2.8)
    C.frame(f, mauve, [(k * s, .55, None) for k in range(n + 1)], [(4.0, 4.55), (8.6, top)], top)
    f.gable(mauve, [(L - x, y) for x, y in ((0, top), (2.7 * s, top), (2.7 * s, top + .35), (1.6 * s, top + .35), (1.6 * s, top + .8), (.7 * s, top + .8), (.7 * s, top + 1.3), (0, top + 1.3))], -.3, SHOW)
    for a, c in ((.5, 1.12 * s), (1.9 * s, 3.1 * s)):       # bushes at its foot, clear of the two doors, behind the benches
        bushes(f.d, f.w, a, c, SHOW + .04, key)
    C.solid(ctx, ring, top)
    return top + 1.3


# ---- 110-112 -------------------------------------------------------------------------------------------

STOREYS = (4.2, 8.2, 12.2)
NORTH = 8.2                         # top of the two-storey block, and how deep it is
DEPTH = 7.5


def arched(f, h, brick, rise=.2, o=0.0, ring="cmw_archring_brick"):
    """A square opening becomes a segmental one: brick in its two upper corners, a ring of bricks on edge over it."""
    n = 6
    arc = [(h.u0 + (h.u1 - h.u0) * k / n, h.y1 - rise * (2 * k / n - 1) ** 2) for k in range(n + 1)]
    for p, q in zip(arc, arc[1:]):                           # up to the head of the opening
        f.w.face(f.m, brick, [(p[0], p[1], o - .02), (q[0], q[1], o - .02), (q[0], h.y1 + .01, o - .02), (p[0], h.y1 + .01, o - .02)])
        f.w.face(f.d, ring, [(p[0], p[1] + .01, o + .02), (q[0], q[1] + .01, o + .02), (q[0], q[1] + .34, o + .02), (p[0], p[1] + .34, o + .02)])


def lintel(f, u0, u1, y, seed, h=.34):
    """Rough granite over an opening, in blocks of uneven length."""
    rng, u = K.rng(seed, f"lintel{u0:.1f}"), u0
    while u < u1 - .05:
        v = min(u1, u + .7 + rng.random() * .9)
        v = u1 if u1 - v < .4 else v
        f.box("d", "cmw_rough_granite", u, v - .015, y + rng.random() * .03, y + h - rng.random() * .05, 0, .03 + rng.random() * .03, "flrtb")
        u = v


def stable(mesh, ctx, key, ring):
    top, red, later, sash, stone = HEIGHTS[key], "cmw_stable_brick", "cmw_later_brick", "cmw_sash_frame", "cmw_rough_granite"
    out, W = walls_of(ring, [(181.6, 103.9), (165, 117.7), (171, 84), (154.3, 98.6)], [.3, .3, .3, 0])
    east, south, north, west = W
    cut = east.L - DEPTH                                     # u on the east front where the later block begins
    back = DEPTH * west.L / east.L
    p, q = east.at(cut), west.at(back)
    old = G.oriented([south.a, east.a, p, q], True)
    new = G.oriented([p, east.b, north.b, q], True)
    C.shell(mesh, ctx, old, top - .8, top, red, "cmw_coping_metal")
    C.shell(mesh, ctx, new, NORTH - .5, NORTH, later, "cmw_cap_metal")
    f = Front(mesh, ctx, key, east, share=.4)
    kw = dict(deep=.16, bar=sash, wide=.06, thin=.03)

    # the old east front; u from the south
    L, wins = cut, []
    low = [Win(u - .47, u + .47, 1.0, 3.0, 1, 2, blind=.5 if k % 3 else 0, sill=stone, **kw) for k, u in enumerate((4.6, 6.8, 10.0, 12.2, 19.0, 21.3, 24.4, 26.0))]
    low += [Win(1.4, 2.6, 0, 2.7, deep=.12, glass="cmw_door_pale", bar="cmw_door_pale", lit=False), Gap(14.2, 17.2, 3.35, 1.3, "cmw_archring_brick", back=red)]
    for y in STOREYS:
        for k in range(11):
            u = 1.75 + 2.36 * k
            wins.append(Win(u - .5, u + .5, y + .75, y + 2.85, 1, 2, blind=(0, .5, .5, .3)[(k * 3 + int(y)) % 4], sill=stone, **kw))
    f.field(red, 0, cut, -.3, top - .3, low + wins)
    for h in wins:
        arched(f, h, red)
    arched(f, low[-1], red, .5)
    f.leaf(2.0, 1.05, 2.55, "cmw_door_pale", "cmw_door_pale", o=-.12)
    for a, c in ((1.2, 2.8), (3.9, 7.5), (9.3, 12.9), (18.3, 22.0), (23.7, 26.7)):
        lintel(f, a, c, 3.12, key)
    for a, c in ((2.9, 9.0), (9.4, 13.9), (17.5, 27.1)):     # stones of the old foot
        lintel(f, a, c, .02, key + "foot", .42)
    for u in (14.0, 17.4):
        f.box("d", stone, u - .2, u + .2, 2.7, 3.7, 0, .05, "flrtb")
    g = east.out(-1.3)
    K.door(f.c, g, 15.7, 0, 1.0, 2.35, 2, "entrance", "cmw_door_dark", sash, "cum_glass", .5, handle="pull", metal="kit_steel", far=f.d)
    K.glow(ctx, g, K.Rect(14.9, 16.5, .5, 2.9), .05, "lit_soft", 15.5, 30.5)
    f.w.rect(f.d, "cum_44_sill", 17.75, 18.15, 1.3, 2.1, .03)          # a plate without letters
    f.lamp_at(2.0, 3.6)
    f.box("m", "cmw_coping_metal", 0, cut, top - .3, top, -.1, .06, "flrb")

    # the later block: deep square openings, a course of bricks on end over each, thick concrete sills
    sq = dict(deep=.35, bar=sash, wide=.07, thin=.035)
    def openings(face, us, wide, u0, u1):
        hs = [Win(u - wide / 2, u + wide / 2, y, y + 1.45, 2 if wide > 2 else 1, 1, blind=.3 if (round(u) + int(y)) % 3 == 0 else 0, **sq) for u in us for y in (1.35, 5.35)]
        face.field(later, u0, u1, -.3, NORTH - .22, hs)
        for h in hs:
            face.box("m", "cmw_sill_concrete", h.u0 - .08, h.u1 + .08, h.y0 - .3, h.y0, -.35, .05, "flrtb")
            face.w.rect(face.d, "cmw_archring_brick", h.u0 - .1, h.u1 + .1, h.y1 + .01, h.y1 + .42, .012)
        face.box("m", "cmw_cap_metal", u0, u1, NORTH - .22, NORTH, -.1, .07, "flrb")
    openings(f, [east.L - 2.0], 2.4, cut, east.L)
    f.w.rect(f.d, "cum_44_sill", cut + .3, cut + .75, 1.75, 2.1, .02)
    f.w.rect(f.d, "cmw_rowlock_paint", east.L - .73, east.L - .7, 0, NORTH - .3, .008)
    fn = Front(mesh, ctx, key, north, share=.4)
    pitch = 2.4                                              # wide openings with slim brick between them, from 2.8 m off the corner
    openings(fn, [3.75 + pitch * k for k in range(int((north.L - 5.2) // pitch) + 1)], 1.9, 0, north.L)
    # above it the old north wall, nearly blank
    up = Front(mesh, ctx, key, K.Wall(p, q), share=.3)
    hs = [Win(u - .5, u + .5, y, y + 1.7, 1, 2, blind=.4, sill=stone, **kw) for u in (4.5, 14.0, 21.0) for y in (9.0, 13.0)]
    up.field(red, 0, up.w.L, NORTH - .5, top - .3, hs)
    for h in hs:
        arched(up, h, red)
    up.box("m", "cmw_coping_metal", 0, up.w.L, top - .3, top, -.1, .06, "flrb")

    # toward the Turnpike: buff paint, worn to the brick at its foot; u from the west
    f = Front(mesh, ctx, key, south, share=.35)
    L = f.w.L
    k = L / 27.4
    us, wins = (2.1, 4.6, 6.5, 8.3, 11.5, 13.3, 15.0, 16.8), []
    for j, y in enumerate((2.7, 6.75, 10.1, 13.35)):
        for i, u in enumerate(us):
            if (i, j) in ((2, 1), (2, 0)):
                continue
            tall = 1.6 if i in (1, 2, 5, 6) or j in (0, 3) else 1.0
            wins.append(Win(u * k - .47, u * k + .47, y + 1.6 - tall, y + 1.6, 1, 2, .14, bar="cmw_rowlock_paint", blind=.4 * ((i + j) % 2), wide=.05, sill="cmw_sill_concrete"))
        wins.append(Win(19.7 * k - .3, 19.7 * k + .3, y + .1, y + 1.3, 1, 2, .14, bar="cmw_rowlock_paint", wide=.05))
        if j:
            wins.append(Win(25.4 * k - .5, 25.4 * k + .5, y - 1.25, y - .5, 1, 1, .14, bar="cmw_rowlock_paint", wide=.05))
    low = [Win(u * k - .55, u * k + .55, .3, 1.05, 1, 1, .14, "cum_dark", "cmw_worn_brick", lit=False) for u in (2.3, 5.0, 8.0, 11.4, 13.0, 17.0)]
    line, high = 2.35, 4.75                                  # brick laid bare, then half bare, then paint
    f.field("cmw_worn_brick", 0, L, -.3, line, low)
    f.field("cmw_halfworn_brick", 0, L, line, high, [h for h in wins if h.y1 < high])
    f.field("cmw_buffpaint_brick", 0, L, high, top - .3, [h for h in wins if h.y1 > high])
    rng = K.rng(key, "worn")
    def clear(x0, x1, y0, y1):
        return not any(h.u0 - .1 < x1 and h.u1 + .1 > x0 and h.y0 - .1 < y1 and h.y1 + .4 > y0 for h in wins)

    for y, mat in ((line, "cmw_worn_brick"), (high, "cmw_halfworn_brick")):      # the ragged edges
        x = 0.0
        while x < L - .3:
            d, h = .6 + rng.random() * 2.2, .12 + rng.random() * .5
            e = min(L, x + d)
            if clear(x, e, y, y + h):
                f.w.face(f.d, mat, [(x, y - .02, .015), (e, y - .02, .015), (x + (e - x) * .9, y + h * .7, .015), (x + (e - x) * .12, y + h, .015)])
            x = e
    for k2 in range(60):                                     # flat flakes: bare brick low down and under the stair's head, paint left on the bare part
        low_down = k2 < 38
        x, y = rng.random() * (L - 2) if low_down else 17.5 * k + rng.random() * 6, (.9 + rng.random() * 3.9) if low_down else 9 + rng.random() * 6.6
        d, h = .5 + rng.random() * 1.2, .1 + rng.random() * .22
        mat = "cmw_halfworn_brick" if not low_down or y < line - h else "cmw_worn_brick" if k2 % 3 else "cmw_buffpaint_brick"
        if clear(x, x + d, y, y + h) and not any(h0.u0 < x + d and h0.u1 > x and h0.y1 + .1 > y for h0 in low) and (y + h < line or y > line + .02):
            f.w.face(f.d, mat, [(x, y, .02), (x + d * .85, y + .02, .02), (x + d, y + h, .02), (x + d * .2, y + h * .9, .02)])
    for h in wins:
        if h.y1 - h.y0 > 1.2 and h.u1 - h.u0 > .7:
            arched(f, h, "cmw_halfworn_brick" if h.y1 < high else "cmw_buffpaint_brick", .14, ring="cmw_wornbuff_brick")
    f.box("m", "cmw_coping_metal", 0, L, top - .3, top, -.1, .06, "flrb")
    mesh.wall(red, west.a, west.b, -.3, top)
    K.tube(f.d, f.w, [(.7, 0, .1), (.7, top - .4, .1)], K.round_section(.07, 5), "cmw_coping_metal")
    # the head of the stair and an older brick housing on the roof
    for u, o, l, dp, h, mat in ((21.6 * k, 1.52, 3.6, 3.0, 3.0, "cmw_wornbuff_brick"), (10.5 * k, 11.0, 5.5, 5.0, 3.1, red)):
        mesh.box(mat, f.w.at(u, -o), f.w.eu, l / 2, dp / 2, top - .8, top + h, top_mat="cum_roof")
    C.roof_boxes(f, top - .8, ((15.5, 6.0, 2.4, 1.6, 1.2), (5.0, 8.0, 2.0, 1.5, 1.1)), "mech")

    # the court's wall toward the Turnpike, from this corner to 96-100
    e = (192.3, -124.75)
    a = south.at(L - .1, -.15)
    w = K.Wall(a, e, tops=True)
    w.box(mesh, "cmw_white_paint", 0, w.L, -.3, 1.85, -.2, .0, "f")       # painted white toward the Turnpike
    w.box(mesh, "block_b5ac98", 0, w.L, -.3, 1.85, -.2, .0, "k")
    w.box(mesh, "cmw_sill_concrete", 0, w.L, 1.85, 1.95, -.24, .04, "fktb")
    w = K.Wall(e, a)                                         # its other face: a bush at either end
    for p, q in ((2.2, 5.4), (w.L - 3.4, w.L - .9)):
        bushes(mesh.detail, w, p, q, .24, key, 1.1, 1.15)
    ctx.record(old, 0.0, top)
    ctx.record(old, 0.0, 4.0)
    ctx.record(new, 0.0, NORTH)
    ctx.record(new, 0.0, 4.0)
    return top + 3.1
