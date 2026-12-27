"""The street front from 1030 Commonwealth Ave west to Packard's Corner and the fork behind it.

Whole buildings, not dressing: the generator's LANDMARK_FN reaches build() here for every id in BUILDINGS.
Front row only: worked out towards the street, plain behind. Walls are flat colour with real openings
(Front), glass set back in them; frames and trim on the detail tier, what only reads at arm's length on
the close tier. Heights are the 2021 public LiDAR's, looks are by eye from dated photographs: sources,
dates and what is NOT RESOLVED are in refs/survey/west-front.md.

No names, numerals, logos or billboards: signs and awnings are blank colour fields. The fork, the market
at 1 Brighton Ave and 1120-1124 stand on or past the west edge of the ground map: a backdrop.

Plan coordinates in here are (u, d): u along a front from its left end as seen from the street, d back
from it. Walls run with the outside on their right (kit.Wall), so u grows to the right for the viewer.
"""
import math
import random

from . import kit as K

G = None

PLAIN = {
    # 1035: renderings only
    "wf_1035_panel": (228, 224, 216), "wf_1035_frame": (52, 62, 86), "wf_1035_base_stone": (158, 153, 134), "wf_1035_joint": (186, 180, 170),
    "wf_1039_brick": (178, 146, 130), "wf_1039_side_brick": (126, 84, 74), "wf_1039_fascia": (43, 42, 41), "wf_1039_pier_stone": (92, 88, 84),
    "wf_1047_panel": (136, 137, 139), "wf_1047_top_panel": (169, 170, 180), "wf_1047_base_panel": (166, 165, 160), "wf_1047_joint_seal": (78, 77, 73),
    "wf_1055_concrete": (168, 157, 134), "wf_1055_brick": (165, 98, 63), "wf_1055_mullion": (196, 190, 176),
    "wf_1030_plaster": (196, 195, 194), "wf_1032_plaster": (218, 215, 210), "wf_1034_plaster": (206, 200, 188),
    "wf_1040_brick": (107, 81, 72), "wf_1040_top_plaster": (167, 171, 162), "wf_1040_mullion": (214, 216, 212),
    "wf_1056_brick": (160, 135, 113), "wf_1082_brick": (142, 110, 98), "wf_flats_stone": (207, 198, 178), "wf_flats_base_stone": (150, 142, 126),
    "wf_1082_copper": (95, 133, 119), "wf_1092_brick": (150, 114, 101), "wf_1092_brick_dark": (112, 80, 71), "wf_1092_cap_stone": (192, 180, 158), "wf_1092_panel_stone": (166, 154, 132), "wf_1092_blue_stone": (132, 148, 146),
    "wf_1110_cream": (216, 207, 168), "wf_1110_tan": (156, 145, 112), "wf_1110_white": (232, 230, 222), "wf_1110_greige": (196, 190, 174),
    "wf_1114_brick": (170, 146, 114), "wf_1114_cornice_trim": (74, 62, 52),
    # the Packard Building since its recladding: the dressed middle in pale restored concrete, metal panels elsewhere
    "wf_packard_concrete": (205, 201, 192), "wf_packard_trim_concrete": (216, 212, 204), "wf_packard_wood": (112, 86, 74),
    "wf_packard_blue_alu": (128, 134, 146), "wf_packard_dark_alu": (84, 90, 102), "wf_packard_pale_alu": (150, 153, 163), "wf_packard_rust_alu": (140, 98, 84),
    "wf_packard_reveal_alu": (192, 130, 92), "wf_packard_void": (46, 44, 44),
    "wf_1b_brick": (178, 126, 94), "wf_1b_stone": (201, 194, 176), "wf_1b_side_brick": (150, 94, 72), "wf_1b_block_glass_paint": (196, 184, 148),
    "wf_fork_brick": (132, 82, 64), "wf_fork_buff_brick": (196, 160, 112), "wf_fork_coping_metal": (128, 142, 152), "wf_fork_panel": (74, 74, 72),
    "wf_fork_maroon_frame": (104, 40, 42), "wf_fork_white_brick": (214, 210, 200), "wf_terracotta_white_trim": (233, 231, 224), "wf_fork_brown_fascia": (104, 72, 48),
    # blank awnings and sign fields
    "wf_awning_teal": (30, 112, 116), "wf_awning_blue": (44, 74, 124), "wf_awning_dark": (44, 46, 52), "wf_awning_green": (15, 122, 92),
    "wf_awning_red": (128, 44, 42), "wf_sign_white": (228, 226, 220), "wf_sign_dark": (50, 50, 50), "wf_frame_dark": (44, 46, 50),
}

GLASS = "glass_dark"


class Site:
    """What every builder needs: the three tiers, the building's plan and its lights."""

    def __init__(self, mesh, b, ctx, vols, use):
        self.m, self.d, self.c, self.b, self.ctx = mesh, mesh.detail, mesh.close, b, ctx
        self.raw = vols[0].rings[0]
        self.r = random.Random(G.h32(b.ref + "|west_front"))
        self.top = 0.0
        self.flats = use == "apartment"
        for v in vols:
            v.use, v.blk_off = use, True

    def light(self, w, u0, u1, y0, y1, o, kind):
        """The lit pane behind a window after dark: a home's evening, a shop's opening hours."""
        r = self.r
        if kind == "home":
            room = G._room_schedule(r, "apartment")
            if room is None:
                return
            on, off, morning = room
            mat = "lit_warm" if r.random() < .6 else "lit_soft"
            spans = [(on, off)] + ([(29.3 + r.random() * .8, 31.0 + r.random() * .6)] if morning and off < 29 else [])
        elif kind == "shop":
            mat, spans = "lit_soft", [(16.0 + r.random() * .5, 21.0 + r.random() * 1.8)]
        else:
            mat, spans = "lit_cool", [(15.5 + r.random(), 19.5 + r.random() * 2)]
        G._lit_quad(self.ctx, w.a, w.b, w.n, o + .01, u0 / w.L, u1 / w.L, y0, y1, mat, spans)

    # -- volumes ------------------------------------------------------------------------------

    def block(self, ring, y1, mat, par=.6, y0=-.2, out=None, skip=(), mats=None, roof="roof_gravel", cap=None, base=None, holes=()):
        """A plain mass: walls on every edge (out: how far each stands out of `ring`, .3 or, for a wall
        shared with a neighbour, a hair inside), a flat roof `par` below the top and a coping.
        Edges in `skip` get no wall: a Front goes there. -> its Walls by edge."""
        n = len(ring)
        ring_o = G.offset_ring_var(ring, out or [G.WALL_OUT] * n)
        walls = [K.Wall(ring_o[i], ring_o[(i + 1) % n]) for i in range(n)]
        for i, w in enumerate(walls):
            if i not in skip and w.L > .05:
                w.rect(self.m, (mats or {}).get(i, mat), 0, w.L, y0, y1)
        inner = G.offset_ring(ring_o, -.3)
        if par > .05:
            for i in range(n):
                self.m.wall(mat, inner[(i + 1) % n], inner[i], y1 - par, y1)
            self.m.flat(cap or mat, [ring_o, G.oriented(inner, False)], y1, True)
        self.m.flat(roof, [inner if par > .05 else ring_o, *[G.oriented(h, False) for h in holes]], y1 - par, True)
        self.ctx.record(ring, base if base is not None else max(0, y0), y1)
        self.top = max(self.top, y1)
        return walls

    def plant(self, w, u, d, hu, hd, y0, y1, mat="mech"):
        """A box on the roof (or a stair head), at (u, d) of a front."""
        self.m.box(mat, w.at(u, -d), w.eu, hu, hd, y0, y1, top_mat="roof_dark" if mat != "mech" else "mech")
        self.top = max(self.top, y1)


def plot(w, pts):
    """Plan points from (u, d) of a front; anticlockwise when listed along the front first."""
    return [w.at(u, -d) for u, d in pts]


class Front:
    """One plane of wall in one material, with openings: collect them, then done()."""

    def __init__(self, s, w, mat, y0, y1, u0=0.0, u1=None, tier=None):
        self.s, self.w, self.mat, self.y0, self.y1, self.u0, self.u1 = s, w, mat, y0, y1, u0, w.L if u1 is None else u1
        self.holes, self.m = [], tier or s.m

    def hole(self, u0, u1, y0, y1):
        self.holes.append((u0, u1, y0, y1))

    def done(self):
        w = self.w
        ring = [(self.u0, self.y0), (self.u1, self.y0), (self.u1, self.y1), (self.u0, self.y1)]
        holes = [[(a, c), (a, e), (b, e), (b, c)] for a, b, c, e in self.holes]
        K._block(self.m.prim(self.mat), lambda q: w.P(q[0], q[1], 0), (w.n[0], 0.0, -w.n[1]), [ring, *holes])

    def recess(self, u0, u1, y0, y1, depth, side=None, back=None, floor=None):
        """Cut it and line it. -> the Wall of its back plane."""
        self.hole(u0, u1, y0, y1)
        w, side = K.Wall(self.w.a, self.w.b, tops=True), side or self.mat
        q = [((u0, y0), (u1, y0)), ((u1, y0), (u1, y1)), ((u1, y1), (u0, y1)), ((u0, y1), (u0, y0))]
        for k, (p, r) in enumerate(q):
            if (k == 2 and y1 < 1.8) or (k == 0 and y0 > 9):        # nobody sees those faces
                continue
            w.face(self.m, floor if k == 0 and floor else side, [p + (0,), r + (0,), r + (-depth,), p + (-depth,)])
        if back:
            w.rect(self.m, back, u0, u1, y0, y1, -depth)
        return self.w.out(-depth)

    def win(self, u0, u1, y0, y1, us=(), ys=(), frame="kit_white", depth=.14, side=None, bar=.06, lit="home", sill=None, head=None, key=False, flat=False):
        """A window: glass set back in the wall (flat: laid on it, for sides nobody walks past), frame
        and bars at the fractions us, ys. sill, head: trim material."""
        s, w = self.s, self.w
        if flat:
            w.rect(self.m, GLASS, u0, u1, y0, y1, .015)
            back = w.out(.015)
        else:
            back = self.recess(u0, u1, y0, y1, depth, side, GLASS)
        sash(s, back, u0, u1, y0, y1, us, ys, frame, bar, near=not flat and y0 < 9)
        if lit:
            s.light(back, u0 + bar, u1 - bar, y0 + bar, y1 - bar, 0, lit)
        if sill:
            w.box(s.d, sill, u0 - .1, u1 + .1, y0 - .13, y0, 0, .1, "flrt" if y0 < 5 else "flrb")
        if head:
            x = .04 if key else .12
            w.box(s.d, head, u0 - x, u1 + x, y1, y1 + .26, 0, .06, "flrb")
            if key:
                c = (u0 + u1) / 2
                w.box(s.d, head, c - .15, c + .15, y1, y1 + .4, 0, .11, "flrb")
        return back


def sash(s, w, u0, u1, y0, y1, us=(), ys=(), frame="kit_white", bar=.06, near=True, d=.05):
    """Frame and bars before the glass plane w: fronts on the detail tier, their edges close by."""
    q = [(u0, u0 + bar, y0, y1), (u1 - bar, u1, y0, y1), (u0 + bar, u1 - bar, y0, y0 + bar), (u0 + bar, u1 - bar, y1 - bar, y1)]
    t = bar * .4
    q += [(u0 + (u1 - u0) * f - t, u0 + (u1 - u0) * f + t, y0 + bar, y1 - bar) for f in us]
    q += [(u0 + bar, u1 - bar, y0 + (y1 - y0) * f - t, y0 + (y1 - y0) * f + t) for f in ys]
    for k, (a, b, c, e) in enumerate(q):
        w.rect(s.d, frame, a, b, c, e, d)
        if near:
            w.box(s.c, frame, a, b, c, e, 0, d, "r" if k == 0 else "l" if k == 1 else "t" if k == 2 else "b" if k == 3 else "lr" if k < 4 + len(us) else "tb")


def even(n, u0, u1):
    """Centres of n equal bays."""
    return [u0 + (u1 - u0) * (k + .5) / n for k in range(n)]


def awning(s, w, u0, u1, y, mat, proj=1.0, drop=.75, val=.25):
    m, yf = s.m, y - drop
    K.HUNG.append((m, w, K.Rect(u0, u1, yf - val, y), .3, proj + .06))
    w.face(m, mat, [(u0, yf, proj), (u1, yf, proj), (u1, y, .02), (u0, y, .02)])
    w.face(m, mat, [(u0, yf - val, proj), (u1, yf - val, proj), (u1, yf, proj), (u0, yf, proj)])
    w.face(s.d, mat, [(u0, y - .02, .02), (u1, y - .02, .02), (u1, yf - .02, proj - .02), (u0, yf - .02, proj - .02)])     # from below
    w.face(m, mat, [(u0, yf, 0), (u0, yf, proj), (u0, y, .02)])
    w.face(m, mat, [(u1, yf, proj), (u1, yf, 0), (u1, y, .02)])
    for t in (0, .5, 1):
        u = u0 + .04 + (u1 - u0 - .08) * t
        K.tube(s.c, w, [(u, yf - .02, .03), (u, yf - .02, proj - .03)], K.flat_section(.025, .025), "kit_steel", caps=False)


def door(s, w, u, width=1.0, h=2.3, mat="wf_frame_dark", glazed=True):
    """A shop or street door in a glass or wall plane: stiles in relief, pull and kick plate."""
    a, b = u - width / 2, u + width / 2
    if not glazed:
        w.rect(s.d, mat, a, b, 0, h, .03)
        for f in (.08, .54):
            w.box(s.c, mat, a + .14, b - .14, .2 + h * f, .2 + h * (f + .36), .03, .05, "flrtb")
    for q in ((a, a + .09, 0, h), (b - .09, b, 0, h), (a + .09, b - .09, h - .1, h), (a + .09, b - .09, 0, .2)):
        w.box(s.d, mat, *q, 0, .07, "f")
        w.box(s.c, mat, *q, 0, .07, "lrtb")
    K.pull(s.c, w, b - .17, .85, 1.35, .07, "kit_steel", .014)
    K.threshold(s.c, w, a, b, 0)


def shop(f, u0, u1, y1=3.2, sign=None, aw=None, frame="wf_frame_dark", bulk="wf_sign_dark", depth=.3, panes=None, y0=.02, way=None, fascia=.8, lit="shop", dooru=None):
    """A shopfront in the Front f: glass over a bulkhead, a door, a blank sign band or awning over it."""
    s = f.s
    back = f.recess(u0, u1, y0, y1, depth, None, GLASS)
    n = panes or max(2, round((u1 - u0) / 1.5))
    at = [u0 + (u1 - u0) * k / n for k in range(n + 1)]
    k = (n // 2 if way is None else way) if dooru is None else dooru
    d0, d1 = at[k], at[k + 1]
    for a, b in ((u0, d0 - .04), (d1 + .04, u1)):                # (beside the door's posts, which come down to the ground)
        if b - a > .1:
            back.box(s.d, bulk, a, b, y0, .5, 0, .1, "flrt")
    for x in at:
        a, b = max(u0, x - .04), min(u1, x + .04)
        back.rect(s.d, frame, a, b, .5 if not d0 - .01 < x < d1 + .01 else 0, y1, .06)
        back.box(s.c, frame, a, b, .5, y1, 0, .06, "lr")
    yt = min(2.55, y1 - .4)
    back.rect(s.d, frame, u0, u1, yt - .04, yt + .04, .055)
    back.rect(s.d, frame, u0, u1, y1 - .08, y1, .055)
    door(s, back, (d0 + d1) / 2, min(1.05, d1 - d0 - .08), yt - .05, frame)
    if lit:
        s.light(back, u0 + .05, u1 - .05, .55, y1 - .1, 0, lit)
    if sign:
        f.w.box(s.m, sign, u0 - .05, u1 + .05, y1 + .1, y1 + .1 + fascia, 0, .12, "flrb")
        K.frame(s.c, f.w, "wf_frame_dark", K.Rect(u0 - .05, u1 + .05, y1 + .1, y1 + .1 + fascia), K.Rect(u0, u1, y1 + .15, y1 + .05 + fascia), .15, .12)
        for u in even(max(1, round((u1 - u0) / 2.4)), u0, u1):
            K.gooseneck(s.c, f.w, u, y1 + .35 + fascia, reach=.6)
    if aw:
        awning(s, f.w, u0, u1, y1 + .75, aw)
    return back


def flat_grid(s, w, n, rows, width, h, mat=None, us=(.5,), frame="kit_white", u0=0.0, u1=None, sill=None, lit="home"):
    """Windows laid on a side wall that is already there: n columns, a row at every height in rows."""
    f = Front(s, w, mat, 0, 0)
    for y in rows:
        for u in even(n, u0, w.L if u1 is None else u1):
            f.win(u - width / 2, u + width / 2, y, y + h, us, (), frame, flat=True, lit=lit, sill=sill)


def back_windows(s, w, n, rows, width, h, trim, base, base_y):
    """flat_grid() for the side of a brick block that can be walked past: sashes with sill and lintel, the
    base and the band over it going on round the corner from the front."""
    f = Front(s, w, None, 0, 0)
    for y in rows:
        for u in even(n, 0, w.L):
            f.win(u - width / 2, u + width / 2, y, y + h, (), (.5,), flat=True, lit="home", sill=trim, head=trim)
    w.rect(s.m, base, 0, w.L, -.2, base_y, .03)
    w.box(s.d, trim, 0, w.L, base_y, base_y + .18, 0, .07, "ft")


def girdle(m, line, y, h, d, mat, slope=0.0):
    """A plain moulding along plan points: a soffit, a face and a top."""
    K.sweep(m, line, [(0, 0), (d, slope), (d, h), (0, h + .03)], mat, y, tops=True)


# ---- north side ---------------------------------------------------------------------------------

def b1035(s):
    """Six storeys of flats, 2025. From the letting agent's renderings only: a pale block of thin courses with
    four columns of deep navy-lined windows, narrower than its lot and a step behind a stone portal two bays wide."""
    P, F, S = "wf_1035_panel", "wf_1035_frame", "wf_1035_base_stone"
    raw = s.raw
    lot = K.Wall(raw[2], raw[3])
    lo = s.block(raw, 5.9, P, out=[.3, 0, .3, .04], skip=(2,), cap=F, par=.9, roof="roof_light")
    fr = K.Wall(lot.a, lot.b)
    top, u0, u1, d = 20.4, 1.35, lot.L - 1.45, 1.2
    up = s.block(plot(fr, [(u0, d), (u1, d), (u1, 51.7), (u0, 51.7)]), top, P, y0=5.0, out=[0] * 4, skip=(0,), cap=F, par=.6, roof="roof_light", base=0)
    w = up[0]
    f = Front(s, w, P, 5.0, top)
    cols = [(1.3 + 4.2 * k, min(3.6 + 4.2 * k, w.L - .12)) for k in range(4)]
    rows = [(4.84 + 2.94 * k, 7.34 + 2.94 * k) for k in range(5)]
    for y0, y1 in rows:
        y = max(y0, 5.02)
        for a, b in cols:                                        # a navy lining, broad on the left and above, the glass in its corner
            back = f.recess(a, b, y, y1, .35, F, F)
            pane = back.out(.02)
            pane.rect(s.m, GLASS, a + .6, b - .04, y + .04, y1 - .42, 0)
            sash(s, pane, a + .6, b - .04, y + .04, y1 - .42, (.68,), (), "wf_frame_dark", .07, near=False)
            s.light(pane, a + .7, b - .12, y + .1, y1 - .5, 0, "home")
            w.box(s.d, F, a - .04, b + .04, y1, y1 + .07, 0, .1, "fb")
    f.done()
    edge = [0] + [x for c in cols for x in c] + [w.L]
    for k in range(20):                                          # the courses' shadow lines, on the wall between the windows
        y = 5.75 + .735 * k
        if y > top - .4:
            break
        gaps = list(zip(edge[::2], edge[1::2])) if any(a - .05 < y < b + .1 for a, b in rows) else [(0, w.L)]
        for a, b in gaps:
            if b - a > .3:
                w.rect(s.d, "wf_1035_joint", a, b, y - .014, y + .014, .006)
    W = lo[2]
    g = Front(s, W, S, -.2, 5.9)
    m = W.L / 2
    for a, b, k in ((.95, m - .35, 1), (m + .35, W.L - .95, 2)):
        back = shop(g, a, b, 4.2, frame="wf_frame_dark", bulk="wf_frame_dark", depth=.6, way=k, panes=5)
        back.box(s.m, "wf_1047_base_panel", a, b, 3.3, 4.2, 0, .12, "fb")           # the blank band over the doors
        if k == 1:                                               # the flats' side: pale stone either side of the glass
            back.box(s.m, P, a, a + (b - a) * .2, 0, 3.3, 0, .12, "flr")
        for o, h in ((.5, .16), (.26, .08)):                     # the portal's stepped surround
            K.frame(s.d, W, S, K.Rect(a - o, b + o, 0, 4.2 + o), K.Rect(a - o + .2, b + o - .2, 0, 4.2 + o - .2), h)
    g.done()
    W.box(s.m, S, 0, W.L, 5.35, 5.75, 0, .16, "flrb")
    W.box(s.m, F, -.02, W.L + .02, 5.75, 5.92, -.3, .24, "flrbt")
    for i in (1, 3):
        flat_grid(s, up[i], 11, [y0 + .3 for y0, _ in rows[1:]], 1.6, 1.8, frame="wf_frame_dark")
    s.plant(w, w.L * .55, 22, 2.2, 3.0, 19.8, 22.8, P)
    s.plant(w, w.L * .35, 38, 1.6, 2.4, 19.8, 21.4)


def b1039(s):
    """1039-1045: a one-storey shop, and beside it four storeys of brick with wide triple windows."""
    B, side = "wf_1039_brick", "wf_1039_side_brick"
    fr = K.Wall(s.raw[0], s.raw[1])
    L, D, um = fr.L, 51.8, 15.4
    lo = s.block(plot(fr, [(0, 0), (um, 0), (um, D), (0, D)]), 5.3, side, out=[.3, 0, .3, 0], skip=(0,), cap="wf_1039_fascia", par=.5)[0]
    top = 14.6
    # behind the front the brick part is only 10 m wide, and wide again at the back (LiDAR)
    hi = s.block(plot(fr, [(um, 0), (L, 0), (L, D), (um + 1, D), (um + 1, D - 8.5), (um + 5.4, D - 8.5), (um + 5.4, 9), (um, 9)]), top, side,
                 out=[.3, 0, .3, .1, .1, .1, .1, 0], skip=(0,), cap="wf_1039_pier_stone", par=.45)
    w = hi[0]
    f = Front(s, w, B, 4.4, top)
    for y in (5.75, 8.85, 11.95):
        for u in even(4, .3, w.L - .3):
            f.win(u - 1.2, u + 1.2, y, y + 1.55, (.28, .72), (), "kit_white", .12, sill="wf_1039_pier_stone")
            K.sleeve_grille(s.d, w, K.Rect(u - .35, u + .35, y - .62, y - .22), effort=0)
    f.done()
    w.box(s.m, "wf_1039_pier_stone", -.02, w.L + .02, top - .02, top + .16, -.3, .07, "flrbt")
    g = Front(s, w, "wf_1039_pier_stone", -.2, 4.4)
    shop(g, .7, w.L / 2 - .4, 3.1, sign="wf_sign_white")
    shop(g, w.L / 2 + .4, w.L - 2.6, 3.1, aw="wf_awning_dark")
    e = g.recess(w.L - 2.0, w.L - .6, .02, 2.75, .5, back=GLASS)
    door(s, e, w.L - 1.3, 1.0, 2.2)
    g.done()
    g = Front(s, lo, "wf_1039_pier_stone", -.2, 5.3)
    for a, b in ((.8, lo.L / 2 - .35), (lo.L / 2 + .35, lo.L - .8)):
        shop(g, a, b, 3.3)
    g.done()
    lo.box(s.m, "wf_1039_fascia", .1, lo.L - .1, 3.45, 4.95, 0, .28, "flrb")
    s.plant(fr, um + 9.5, 14, 1.9, 2.4, top - .5, 17.2, "wf_1110_white")
    for u, d in ((4, 12), (9, 22), (5, 34)):
        s.plant(fr, u, d, 1.0, .8, 4.8, 6.0)


def b1047(s):
    """Grey panels with tall pale windows; a paler metal storey on top whose windows stand out as bays."""
    P, T, J = "wf_1047_panel", "wf_1047_top_panel", "wf_1047_joint_seal"
    w = s.block(s.raw, 17.3, P, out=[.3, .3, .3, 0], skip=(1, 2), par=.05, roof="roof_light")
    fr, side = w[2], w[1]
    L = fr.L
    rows = [4.75 + 3.16 * k for k in range(4)]
    f = Front(s, fr, P, 4.1, 17.3)
    for y in rows:
        for u in even(4, .3, L - .3):
            f.win(u - .8, u + .8, y, y + 2.25, (.7,), (), "kit_white", .12, bar=.07)
    f.done()
    f = Front(s, side, P, 4.1, 17.3, 0, side.L)
    for j, u in enumerate(even(17, 1, side.L - 1)):
        for k, y in enumerate(rows):
            if k == 0:                                           # the 2nd storey has narrow slots towards the lane
                if j % 3 != 1:
                    f.win(u - .3, u + .3, y, y + 2.25, (), (), "kit_white", flat=True)
            elif j > 8:                                          # (u runs from the back to the street)
                f.win(u - .8, u + .8, y, y + 2.25, (.3,), (), "kit_white", .12, bar=.07)
            else:
                f.win(u - .8, u + .8, y, y + 2.25, (.3,), (), "kit_white", flat=True)
    f.done()
    for y in [4.1 + 1.05 * k for k in range(1, 13)]:
        fr.rect(s.d if y > 9 else s.c, J, 0, L, y - .012, y + .012, .006)
        side.rect(s.d if y > 9 else s.c, J, side.L * .5, side.L, y - .012, y + .012, .006)
    for q, a, col in ((fr, 0, 4), (side, side.L * .55, 8)):       # corner boards and the joint under the base storey
        for u in [a + (q.L - a) * k / col for k in range(col + 1)]:
            q.rect(s.c, J, max(0, u - .012), min(q.L, u + .012), 4.2, 17.3, .006)
    for q in (fr, side):
        q.box(s.m, "wf_1047_base_panel", 0, q.L, 3.95, 4.2, 0, .1, "ft" + "lr")
    g = Front(s, fr, "wf_1047_base_panel", -.2, 4.1)
    for k, u in enumerate(even(5, .2, L - .2)):
        b = g.recess(u - 1.15, u + 1.15, .02, 2.95, .4, back=GLASS)
        sash(s, b, u - 1.15, u + 1.15, .02, 2.95, (.5,), (.82,), "wf_frame_dark", .07)
        s.light(b, u - 1.05, u + 1.05, .1, 2.85, 0, "shop" if k != 3 else "office")
        if k == 3:                                               # the door, right of the middle
            door(s, b, u - .5, .95, 2.35)
            door(s, b, u + .5, .95, 2.35)
            fr.box(s.m, "wf_1047_top_panel", u - 1.5, u + 1.5, 3.05, 3.2, 0, .9, "flrtb")
    g.done()
    g = Front(s, side, "wf_1047_base_panel", -.2, 4.1)
    for u in (side.L - 2.6, side.L - 6.2, side.L - 9.8):
        g.win(u - 1.1, u + 1.1, .4, 2.95, (.5,), (), "wf_frame_dark", .3, lit="shop")
    g.done()
    # the top storey: back from the lane, a hand's breadth back on the street
    ring = plot(fr, [(.4, .45), (L - .3, .45), (L - .3, 91.5), (1.6, 91.5), (1.6, 14), (.4, 14)])
    t = s.block(ring, 20.2, T, y0=17.25, out=[0, -.3, 0, 0, 0, 0], par=.5, cap=T, roof="roof_light", base=17)
    s.m.flat(T, [G.offset_ring_var(s.raw, [.3, .3, .3, 0])], 17.3, True)
    for u in even(4, 0, t[0].L):
        bay(s, t[0], u, 17.35, 19.85, .95, 1.1, .42, T, "home", ("kit_white", (.7,)))
    lane = t[3]
    for u in even(13, 1, lane.L - 1):
        bay(s, lane, u, 17.35, 19.85, .95, 1.1, 1.0, T, "home", ("kit_white", (.3,)))
    for u in (3, 9.5):
        bay(s, t[5], u, 17.35, 19.85, .95, 1.1, .35, T, "home", ("kit_white", (.3,)))
    s.plant(fr, 6.5, 34, 2.4, 6.5, 19.7, 24.4, T)
    s.plant(fr, 6.0, 22, 2.0, 2.4, 19.7, 22.8)
    s.plant(fr, 5.0, 8, 3.2, 1.0, 19.7, 21.0)
    s.plant(fr, 8.0, 76, 2.2, 3.0, 19.7, 22.8, T)


def bay(s, w, u, y0, y1, a, b, d, mat, lit, fr=("kit_white", (.5,)), win=None):
    """A bay with splayed sides (half widths a in front, b at the wall) and one window in its front."""
    P = [w.at(u - b), w.at(u - a, d), w.at(u + a, d), w.at(u + b)]
    q = [K.Wall(P[k], P[k + 1]) for k in range(3)]
    for k in (0, 2):
        q[k].rect(s.m, mat, 0, q[k].L, y0, y1)
    f = Front(s, q[1], mat, y0, y1)
    f.win(.14, q[1].L - .14, y0 + .2, y1 - .3, fr[1], (), fr[0], .08, lit=lit)
    f.done()
    up = K.Wall(w.a, w.b, tops=True)
    up.face(s.m, mat, [(u - a, y1, d), (u + a, y1, d), (u + b, y1, 0), (u - b, y1, 0)])
    w.face(s.m, mat, [(u - b, y0, 0), (u + b, y0, 0), (u + a, y0, d), (u - a, y0, d)])


def b1055(s):
    """A beige concrete box: one tall gridded window upstairs, a deep blank fascia, and under the slab a
    set-back ground storey of rounded brick."""
    C = "wf_1055_concrete"
    fr = K.Wall(s.raw[2], s.raw[3])
    L = fr.L
    fw = s.block(plot(fr, [(0, 0), (L, 0), (L, 33), (0, 33)]), 9.1, C, out=[.3, .3, 0, .3], skip=(0,), par=.4)
    s.block(plot(fr, [(0, 33), (L, 33), (L, 92.2), (0, 92.2)]), 7.4, C, out=[0, .3, .3, .3], skip=(0,), par=.4)
    w = fw[0]
    L = w.L
    f = Front(s, w, C, 3.1, 9.1)
    b = f.recess(1.5, L - 1.5, 3.75, 7.5, .25, back=GLASS)
    n = 12
    for k in range(n + 1):
        u = 1.5 + (L - 3) * k / n
        b.box(s.d, "wf_1055_mullion", u - .035, u + .035, 3.75, 7.5, 0, .14, "flr")
    for y in (3.79, 4.7, 5.65, 6.6, 7.46):
        b.box(s.d, "wf_1055_mullion", 1.5, L - 1.5, y - .035, y + .035, 0, .11, "ftb")
    for k in range(0, n, 3):
        s.light(b, 1.55 + (L - 3) * k / n, 1.45 + (L - 3) * (k + 3) / n, 3.85, 7.4, 0, "office")
    f.done()
    w.box(s.m, C, 0, L, 3.05, 3.45, 0, .22, "fbtlr")
    w.box(s.m, C, -.02, L + .02, 8.95, 9.3, -.3, .05, "flrtb")
    for u in even(5, 0, L):
        w.rect(s.c, "kit_seal", u - 2.2, u - 2.18, 7.6, 8.95, .004)
    g = Front(s, w, C, -.2, 3.1)
    e = g.recess(1.5, L - 1.5, .0, 3.1 - .05, 1.7, side=C, back="wf_1055_brick", floor="trim_concrete")
    # the rounded brick wall: three shallow scallops standing in the recess, a glazed door between two
    span = (L - 3 - 2.6) / 3
    u = 1.5
    for k in range(3):
        N, pts = 6, []
        for j in range(N + 1):
            t = math.pi * j / N
            pts.append(e.at(u + span / 2 - span / 2 * math.cos(t), .02 + .5 * math.sin(t) ** .6))
        for p, q in zip(pts, pts[1:]):
            K.Wall(p, q).rect(s.m, "wf_1055_brick", 0, G.dist(p, q), 0, 3.05)
        u += span
        if k == 1:
            e.rect(s.m, GLASS, u + .1, u + 2.5, 0, 2.9, .03)
            dw = e.out(.03)
            sash(s, dw, u + .1, u + 2.5, 0, 2.9, (.5,), (.83,), "wf_frame_dark", .07)
            for t in (-.52, .52):
                door(s, dw, u + 1.3 + t, .98, 2.35)
            s.light(dw, u + .2, u + 2.4, .1, 2.8, 0, "office")
            u += 2.6
    g.done()
    for i, a, z in ((1, 2, 31), (3, 2, 31)):                       # cast joints on the long sides: what else is there is not known
        for u in range(a, z, 6):
            fw[i].rect(s.c, "kit_seal", u - .012, u + .012, 0, 8.9, .004)
    s.plant(fr, 8, 24, 1.8, 3.6, 8.7, 11.3)
    s.plant(fr, 14, 60, 2.2, 3.4, 7.0, 10.2)
    s.plant(fr, 5, 78, 1.2, 1.2, 7.0, 9.0)


# ---- south side ---------------------------------------------------------------------------------

def b1030(s):
    P = "wf_1030_plaster"
    w = s.block(s.raw, 9.7, P, out=[.3, .04, .3, .1], skip=(2,), par=.7)
    fr = w[2]
    L = fr.L
    f = Front(s, fr, P, -.2, 9.7)
    f.win(1.0, L - 1.0, 5.1, 8.0, (1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6), (.35,), "wf_frame_dark", .2, bar=.08, lit="office")
    shop(f, .7, L - .7, 3.0, panes=5)
    f.done()
    fr.box(s.m, "wf_sign_white", 1.0, L - 1.0, 3.35, 4.2, 0, .14, "flrb")
    fr.box(s.d, P, 0, L, 9.55, 9.75, 0, .08, "fb")
    s.plant(fr, 4, 16, 1.2, 1.6, 9.0, 10.4)


def b1032(s):
    P = "wf_1032_plaster"
    # OSM starts this outline 1.2 m behind its neighbour's; the LiDAR puts both fronts on one line
    fr = K.Wall(*(G.offset_ring_var(s.raw, [0, 0, 0, 1.2])[k] for k in (3, 0)))
    L = fr.L
    lo = s.block(plot(fr, [(0, 0), (L, 0), (L, 41.1), (0, 41.1)]), 8.8, P, out=[.3, .1, .3, 0], skip=(0,), par=.25)
    w = lo[0]
    f = Front(s, w, P, -.2, 8.8)
    f.win(1.2, w.L - 1.0, 5.0, 7.7, (.2, .4, .6, .8), (), "wf_frame_dark", .2, bar=.08, lit="office")
    shop(f, .8, w.L - .7, 3.1, panes=4, frame="wf_frame_dark")
    f.done()
    w.box(s.m, "wf_sign_dark", 1.4, w.L - 1.4, 3.45, 4.15, 0, .12, "flrb")
    hi = s.block(plot(fr, [(.1, 2.1), (L - .1, 2.1), (L - .1, 21), (.1, 21)]), 12.4, P, y0=8.5, out=[0] * 4, skip=(0,), par=.4, base=8.5)
    g = Front(s, hi[0], P, 8.5, 12.4)
    g.win(.9, L - 1.1, 8.95, 11.3, (.25, .5, .75), (), "wf_frame_dark", .15, bar=.08)
    g.done()
    glass_rail(s, w, .1, w.L - .1, 8.8, -.15)


def glass_rail(s, w, u0, u1, y, o):
    for a in (w, K.Wall(w.b, w.a)):
        p, q = (u0, u1) if a is w else (w.L - u1, w.L - u0)
        a.rect(s.d, "glass_rail", p, q, y, y + 1.0, o if a is w else -o)
    K.Wall(w.a, w.b, tops=True).box(s.d, "kit_steel", u0, u1, y + 1.0, y + 1.05, o - .03, o + .03, "fkt")


def b1034(s):
    """Pale plaster, three storeys, a rounded corner on Winslow Road. Its front has not been seen: the
    windows are the plainest that fit, and stay so until somebody looks."""
    P = "wf_1034_plaster"
    raw = s.raw
    n = len(raw)
    walls = [K.Wall(raw[i], raw[(i + 1) % n]) for i in range(n)]
    out = [.3 if i != 1 else 0 for i in range(n)]
    front = max((i for i in range(n) if walls[i].n[1] > .9), key=lambda i: walls[i].L)
    side = max((i for i in range(n) if walls[i].n[0] < -.9), key=lambda i: walls[i].L)
    w = s.block(raw, 12.7, P, out=out, skip=(front, side), par=.5)
    f = Front(s, w[front], P, -.2, 12.7)
    c = w[front].L / 2
    e = f.recess(c - .75, c + .75, .02, 2.8, .3, back=GLASS)
    door(s, e, c, 1.1, 2.3)
    for y in (4.9, 8.6):
        f.win(c - .8, c + .8, y, y + 1.9, (.5,), (), "wf_frame_dark", .14)
    f.done()
    w[front].box(s.m, "wf_awning_dark", .1, w[front].L - .1, 3.0, 3.2, 0, 1.1, "flrbt")
    f = Front(s, w[side], P, -.2, 12.7)
    for y in (1.2, 4.9, 8.6):
        for u in even(4, .5, w[side].L - .5):
            f.win(u - .7, u + .7, y, y + 1.8, (.5,), (), "wf_frame_dark", .14)
    f.done()
    girdle(s.d, [p for i in range(front, side + 1) for p in ([w[i].a] if i == front else []) + [w[i].b]], 12.45, .28, .1, P)


def b1040(s):
    """1040-1050: two storeys of brown brick and a pale third, four-light windows in every bay."""
    B, T = "wf_1040_brick", "wf_1040_top_plaster"
    raw = G.offset_ring_var(s.raw, [-.7, 0, 0, -.3])               # LiDAR: the real walls stand inside the outline
    w = s.block(raw, 13.8, B, out=[.3, 0, .3, .3], skip=(0, 3), par=.6, cap=T, mats={1: B})
    for i, bays in ((0, 5), (3, 6)):
        q = w[i]
        cs = even(bays, .6, q.L - .6)
        half = (q.L - 1.2) / bays / 2
        t = Front(s, q, T, 9.6, 13.8)
        f = Front(s, q, B, 4.3, 9.6)
        g = Front(s, q, B, -.2, 4.3)
        for k, u in enumerate(cs):
            h = half - .75
            t.win(u - h, u + h, 10.3, 12.4, (.25, .5, .75), (), "wf_1040_mullion", .16, bar=.09, lit="office")
            f.win(u - h, u + h, 5.35, 8.3, (.25, .5, .75), (.68,), "wf_1040_mullion", .16, bar=.09, lit="office")
            if i == 0 or k > 3:                                  # shops on the avenue and round the corner
                shop(g, u - h, u + h, 3.0, panes=4, way=(1, 2, 1, 2, 1, 2)[k])
                q.box(s.m, ("wf_sign_white", "wf_sign_dark", T)[k % 3], u - h, u + h, 3.15, 3.85, 0, .1, "flrb")
            else:
                g.win(u - h, u + h, 1.2, 3.0, (.25, .5, .75), (), "wf_1040_mullion", .16, bar=.09, lit="office")
        for x in (t, f, g):
            x.done()
        q.box(s.m, T, -.02, q.L + .02, 13.35, 13.9, 0, .28, "flrb")   # the flat cornice
        q.box(s.m, T, 0, q.L, 9.5, 9.72, 0, .08, "ftb")
        for u in [.6 + 2 * half * k for k in range(bays + 1)]:
            q.box(s.d, "wf_1092_brick_dark", u - .09, u + .09, .2, 9.5, 0, .1, "flr")
    s.plant(w[0], 6, 34, 2.6, 2.2, 13.2, 16.6, T)
    for u, d in ((8, 9), (17, 8), (24, 9), (14, 18), (22, 24)):
        s.plant(w[0], u, d, .9, .7, 13.2, 14.6)


def bow_line(L, bays, d, a, b):
    """The plan line (u, o) of a front with canted bays at `bays`, half widths a in front, b behind."""
    p = [(0, 0)]
    for u in bays:
        p += [(u - b, 0), (u - a, d), (u + a, d), (u + b, 0)]
    return p + [(L, 0)]


def flats(s, front, party, y, brick, trim, style, bays, door_u, base="wf_flats_base_stone", top=17.1, par=1.0, side=None, n_floor=5, foot=1.3, pitch=3.15):
    """A brick block of flats with canted bays the whole height: front = its edge, bays = their middles
    as fractions. style: "stepped" (crenellated parapet, small gables), "copper" (green cornice, columned
    porch) or "dark" (the deep cornice and chimneys of the row at the corner)."""
    raw = s.raw
    n = len(raw)
    out = [0 if i in party else .3 for i in range(n)]         # neighbours meet on their common line, no slit between
    walls = s.block(raw, top, brick, out=out, skip=(front,) + ((side,) if side is not None else ()), par=.35, cap=trim, roof="roof_dark")
    w = walls[front]
    L = w.L
    cs = [L * f for f in bays]
    A, B, D = 1.35, 2.25, .95
    line = [w.at(u, o) for u, o in bow_line(L, cs, D, A, B)]
    faces = [K.Wall(p, q) for p, q in zip(line, line[1:])]
    H = 1.75
    base_y = foot - .15
    s.m.flat("roof_dark", [G.oriented([w.at(u, o) for u, o in bow_line(L, cs, D, A, B)] + [w.at(L, -.4), w.at(0, -.4)], True)], top - .02, True)
    for q in faces:
        flat_bit = abs(q.n[0] * w.n[0] + q.n[1] * w.n[1]) > .99
        g = Front(s, q, brick, base_y, top)
        h = Front(s, q, base, -.2, base_y)
        wide = q.L > 2 * A + .3
        # as many as there is brick for: none on a strip at the party wall, one on a pier's width, two on a bay's front
        us = [q.L / 2] if not flat_bit or q.L < 2.4 else [q.L * .28, q.L * .72] if q.L < 2 * A + .3 else even(max(1, round(q.L / 2.6)), .2, q.L - .2)
        ww = .42 if not flat_bit or q.L < 1.7 else .5
        u_door = None
        if wide and flat_bit:
            x = (door_u * L - ((q.a[0] - w.a[0]) * w.eu[0] + (q.a[1] - w.a[1]) * w.eu[1]))
            if .9 < x < q.L - .9:
                u_door = x
        for k in range(n_floor):
            yy = foot + .75 + pitch * k
            for u in us:
                if q.L < 1.3 or (u_door is not None and k == 0 and abs(u - u_door) < 1.6):
                    continue
                g.win(u - ww, u + ww, yy, yy + H, (), (.5,), "kit_white" if style == "dark" else "kit_black", .13, bar=.05, sill=trim, head=trim, key=style != "dark")
                if k == 2 and style != "dark" and flat_bit and not wide:          # the third storey's little pediments
                    K.pediment(s.d, q, u - ww - .12, u + ww + .12, yy + H + .4, .3, trim, .16, effort=0)
        if u_door is not None:                                   # the entrance reaches from the pavement up into the brick
            x = u_door
            h.hole(x - .85, x + .85, .02, base_y - .001)
            g.hole(x - .85, x + .85, base_y + .001, 3.0)
            back = q.out(-.55)
            t = K.Wall(q.a, q.b, tops=True)
            for (a, c), (b, e) in (((x + .85, .02), (x + .85, 3.0)), ((x + .85, 3.0), (x - .85, 3.0)), ((x - .85, 3.0), (x - .85, .02))):
                t.face(s.m, trim, [(a, c, 0), (b, e, 0), (b, e, -.55), (a, c, -.55)])
            t.face(s.m, base, [(x - .85, .02, 0), (x + .85, .02, 0), (x + .85, .02, -.55), (x - .85, .02, -.55)])
            back.rect(s.m, GLASS, x - .85, x + .85, .02, 3.0)
            sash(s, back, x - .85, x + .85, .02, 3.0, (.5,), (.78,), "blk_leaf", .1)
            for t in (-.41, .41):
                door(s, back, x + t, .8, 2.25, "blk_leaf")
            s.light(back, x - .75, x + .75, 2.35, 2.9, 0, "home")
            K.frame(s.d, q, trim, K.Rect(x - 1.1, x + 1.1, 0, 3.3), K.Rect(x - .85, x + .85, 0, 3.0), .1)
            if style == "copper":
                porch(s, q, x, trim)
            else:
                q.box(s.m, trim, x - 1.35, x + 1.35, 3.3, 3.6, 0, .55, "flrbt")
                for t in (-1.15, 1.15):
                    K.console(s.d, q, x + t, 3.3, trim, .5, .4, .2, "taper", effort=0)
        g.done()
        h.done()
        if flat_bit and not wide and q.L > 1:                    # basement lights under the bays
            q.rect(s.d, GLASS, q.L / 2 - .45, q.L / 2 + .45, .3, .85, .02)
            K.window_bars(s.c, q, K.Rect(q.L / 2 - .45, q.L / 2 + .45, .3, .85), effort=1)
    cut = w.L * door_u                                            # the band over the base stops at the entrance
    o = [u for u, _ in bow_line(L, cs, D, A, B)]
    girdle(s.d, [p for p, u in zip(line, o) if u < cut] + [w.at(cut - 1.1)], base_y, .18, .07, trim)
    girdle(s.d, [w.at(cut + 1.1)] + [p for p, u in zip(line, o) if u > cut], base_y, .18, .07, trim)
    for k in (1, 4) if n_floor == 5 else (1,):
        girdle(s.d, line, foot + pitch * k + .35, .16, .06, trim)
    if style == "stepped":
        for q in faces:
            q.rect(s.m, brick, 0, q.L, top, top + .75)
        for q in faces[::-1]:
            K.Wall(q.b, q.a).rect(s.m, brick, 0, q.L, top, top + .75, .02)
        girdle(s.d, line, top - .3, .22, .16, trim)
        for q in faces:
            if q.L > 2 * A - .1:                                 # a merlon at each end, a small gable over the middle
                flat = abs(q.L - 2 * A) < .1
                for a, z in ((0, .5), (q.L - .5, q.L)):
                    q.box(s.m, brick, a, z, top + .7, top + 1.15, -.3, .02, "flrkt")
                    K.Wall(q.a, q.b, tops=True).box(s.d, trim, a - .04, z + .04, top + 1.15, top + 1.25, -.34, .06, "flrkt")
                if flat:
                    c = q.L / 2
                    q.slab(s.m, brick, [(c - .75, top + .7), (c + .75, top + .7), (c + .4, top + 1.25), (c, top + 1.45), (c - .4, top + 1.25)], -.25, .03)
                    K.Wall(q.b, q.a).shape(s.m, brick, [(c - .75, top + .7), (c + .75, top + .7), (c + .4, top + 1.25), (c, top + 1.45), (c - .4, top + 1.25)], .25)
        K.sweep(s.d, line, [(0, 0), (.05, 0), (.05, .1), (-.3, .1)], trim, top + .75, tops=True)
        s.top = max(s.top, top + 1.45)
    else:
        mat, hh, dd = ("wf_1082_copper", .85, .6) if style == "copper" else ("wf_1114_cornice_trim", .6, .7)
        K.sweep(s.m, line, [(0, 0), (.18, .06), (.26, hh * .45), (dd, hh * .6), (dd, hh), (-.35, hh + .12)], mat, top - .35, tops=True)
        if style == "copper":
            girdle(s.d, line, top - .95, .2, .12, mat)
            K.dentils(s.d, line, top - .35, mat, .16, .16, .16, .5, .02, effort=1)
        else:
            K.modillions(s.d, line, top - .08, mat, .8, .18, .4, .16, .1, effort=0)
        s.top = max(s.top, top + hh)
    if side is not None:
        q = walls[side]
        g = Front(s, q, brick, base_y, top)
        h = Front(s, q, base, -.2, base_y)
        for k in range(n_floor):
            yy = foot + .75 + pitch * k
            for u in even(max(2, round(q.L / 3.4)), .6, q.L - .6):
                g.win(u - .5, u + .5, yy, yy + H, (), (.5,), "kit_black", .12, bar=.05, sill=trim, head=trim)
        g.done()
        h.done()
        q.box(s.d, trim, 0, q.L, base_y, base_y + .18, 0, .07, "ft")
        K.sweep(s.d, [q.a, q.b], [(0, 0), (.18, .05), (.18, .3), (0, .33)], "wf_1082_copper" if style == "copper" else trim, top - .3, tops=True)
    # behind: a few windows where the yard is open, so the back is no blank cliff
    for i, q in enumerate(walls):
        if i not in party and i not in (front, side) and q.L > 7:
            k = max(2, round(q.L / 3.6))
            back_windows(s, q, k, [foot + .75 + pitch * j for j in range(n_floor)], .95, 1.6, trim, base, base_y)
    return w


def porch(s, w, x, trim):
    """1082, 1086: two storeys of paired pale columns before the entrance, a balcony slab on top."""
    top = 6.1
    for t in (-1.75, -1.25, 1.25, 1.75):
        for m, y0, y1, r in ((s.m, .35, top - .4, .19), (s.m, 0, .35, .27), (s.d, top - .4, top - .15, .26)):
            K.lathe(m, w, (x + t, 0, .85), [(r, y0), (r, y1)], trim, sides=8, caps=False)
    w.box(s.m, trim, x - 2.15, x + 2.15, top - .15, top + .45, 0, 1.2, "flrbt")
    w.box(s.d, trim, x - 2.25, x + 2.25, top + .3, top + .48, 0, 1.3, "flrbt")
    for t in (-2.0, 2.0):
        w.box(s.d, trim, x + t - .15, x + t + .15, 0, top - .15, 0, .12, "flr")


def b1056(s):
    w = flats(s, 8, (7, 9), 0, "wf_1056_brick", "wf_flats_stone", "stepped", (.17, .5, .83), .335)
    s.plant(w, 7, 13.5, 1.5, 1.3, 16.6, 20.4, "wf_1056_brick")
    s.plant(w, 16, 14, 1.0, 1.0, 16.6, 18.6)


def b1066(s):
    w = flats(s, 0, (6, 7), 0, "wf_1056_brick", "wf_flats_stone", "stepped", (.2, .8), .5, top=17.2, side=1)
    s.plant(w, 9, 16, 1.5, 1.4, 16.7, 20.0, "wf_1056_brick")
    small_shops(s, w, (.2, .8))


def b1082(s):
    w = flats(s, 6, (0, 7), 0, "wf_1082_brick", "wf_flats_stone", "copper", (.21, .79), .5, side=5)
    s.plant(w, 8, 15, 1.5, 1.4, 16.6, 19.6, "wf_1082_brick")
    small_shops(s, w, (.21, .79))


def b1086(s):
    w = flats(s, 0, (1, 9), 0, "wf_1082_brick", "wf_flats_stone", "copper", (.16, .5, .84), .33, top=17.3)
    s.plant(w, 12, 14, 1.5, 1.4, 16.8, 19.8, "wf_1082_brick")


def small_shops(s, w, bays):
    """1066 and 1082 have a shop below (assessors): a blank framed board under the first windows of each bay,
    between the band of the base and the sills."""
    for f in bays:
        q, u = w.out(.95), w.L * f
        r = K.Rect(u - 1.05, u + 1.05, 1.4, 1.84)
        q.box(s.d, "wf_sign_dark", r.u0, r.u1, r.y0, r.y1, 0, .045, "flrtb")
        K.frame(s.c, q, "wf_frame_dark", r.grow(.03), r.grow(-.03), .07, returns="io")


def b1114(s):
    """The row at Fuller Street, three storeys over a raised basement: buff brick, a dark cornice, many
    chimneys. LiDAR shows something about 1 m out in the middle of each front: drawn as one canted bay."""
    raw = s.raw
    n = len(raw)
    walls = [K.Wall(raw[i], raw[(i + 1) % n]) for i in range(n)]
    front = max((i for i in range(n) if walls[i].n[1] > .6 and walls[i].n[0] < 0), key=lambda i: walls[i].L)
    party = tuple(i for i in ((front - 1) % n, (front + 1) % n) if not (s.b.ref == "way/1051737245" and i == (front - 1) % n))
    low = .5 if s.b.ref == "way/1051737249" else 0
    w = flats(s, front, party, 0, "wf_1114_brick", "wf_flats_stone", "dark", (.52,), .17 if G.h32(s.b.ref) % 2 else .85, top=11.5 - low, n_floor=3, foot=1.55 - low / 2, pitch=3.15)
    for u, d in ((1.2, 3.0), (w.L - 1.3, 6.5), (3.4, 10.5), (w.L - 3.4, 12)):
        s.m.box("wf_1114_brick", w.at(u, -d), w.eu, .7, .35, 10.9, 13.1, top_mat="wf_flats_stone")
        s.m.box("wf_flats_stone", w.at(u, -d), w.eu, .78, .43, 13.1, 13.25, top_mat="kit_dark")
        for t in (-.35, .35):
            s.c.box("kit_pot", w.at(u + t, -d), w.eu, .12, .12, 13.25, 13.55, top_mat="kit_dark")


def b1092(s):
    """1092-1104: one storey of shops round the curve, red tapestry brick with pale and blue-grey stone let in.
    Two photographs (2009, 2025) show the three units at the east end: a round-topped gable, a flat one, a
    pointed gable with a lozenge. The rest of the curve has not been seen and is drawn flat."""
    B, D, T = "wf_1092_brick", "wf_1092_brick_dark", "wf_1092_cap_stone"
    n = len(s.raw)
    front = range(1, 10)
    w = s.block(s.raw, 5.6, D, out=[0 if i in (0, 10) else .3 for i in range(n)], skip=tuple(front), cap=T, par=.45)
    k = 0
    for i in front:
        q = w[i]
        f = Front(s, q, B, -.2, 5.6)
        m = 2 if q.L > 8 else 1
        for j in range(m):
            a, b = q.L * j / m + .4, q.L * (j + 1) / m - .4
            shop(f, a, b, 3.0, sign=(None, "wf_sign_white", None, "wf_sign_dark", "ord_fascia_red")[k % 5], aw=("wf_awning_green", None, "wf_awning_dark", None, None)[k % 5], fascia=.65, panes=2 if b - a < 3.6 else None)
            c = (a + b) / 2                                       # the patterned brick: a dark panel with a pale lozenge
            K.frame(s.d, q, D, K.Rect(a, b, 4.3, 5.05), K.Rect(a + .14, b - .14, 4.42, 4.93), .03)
            for x in (a, b):
                q.box(s.d, T, x - (.0 if x == b else .28), x + (.28 if x == b else 0), 4.55, 4.8, 0, .04, "f")
            q.shape(s.d, T, [(c - .22, 4.67), (c, 4.47), (c + .22, 4.67), (c, 4.87)], .025)
            k += 1
        f.done()
        q.rect(s.d, D, 0, q.L, 5.15, 5.27, .012)
        if i in (1, 3):
            gable(s, q, i == 1)
    girdle(s.d, [w[1].a] + [w[i].b for i in front], 5.42, .2, .07, T)
    for u, d in ((6, 5), (18, 7), (30, 9)):
        s.plant(K.Wall(s.raw[1], s.raw[5]), min(u, 20), d, .9, .7, 5.1, 6.3)


def gable(s, q, rounded):
    """A gable standing on the parapet: brick edge, stone panels let in, a pale lozenge in the middle."""
    B, D, T, P, U = "wf_1092_brick", "wf_1092_brick_dark", "wf_1092_cap_stone", "wf_1092_panel_stone", "wf_1092_blue_stone"
    c, r, y = q.L / 2, q.L / 2 - .12, 5.55
    if rounded:
        line = lambda k: [(c + (r - k) * math.cos(math.pi * j / 10), y + (2.0 - k) * math.sin(math.pi * j / 10)) for j in range(11)]
    else:
        line = lambda k: [(c + r - 1.5 * k, y), (c + r - 1.5 * k, y + .35), (c, y + 2.1 - k), (c - r + 1.5 * k, y + .35), (c - r + 1.5 * k, y)]
    out = line(0)
    q.slab(s.m, B, out, -.3, .06)
    K.Wall(q.b, q.a).shape(s.m, B, [(q.L - u, v) for u, v in out], .3)
    q.shape(s.d, D, line(.12), .066)
    q.shape(s.d, P, line(.3), .072)
    h = .95
    for u in (c - r * .42, c + r * .42):                         # the slips of blue stone that part the panels
        q.rect(s.d, U, u - .07, u + .07, y, y + (1.15 if rounded else .85), .078)
    q.shape(s.d, B, [(c - .62, y + h - .1), (c, y + h - .72), (c + .62, y + h - .1), (c, y + h + .52)], .078)
    q.shape(s.d, T, [(c - .36, y + h - .1), (c, y + h - .46), (c + .36, y + h - .1), (c, y + h + .26)], .084)
    cap = K.Wall(q.a, q.b, tops=True)
    for (u0, v0), (u1, v1) in zip(out, out[1:]):                  # the coping along the edge
        cap.face(s.d, T, [(u1, v1 + .02, -.34), (u0, v0 + .02, -.34), (u0, v0 + .02, .12), (u1, v1 + .02, .12)][::-1])
        cap.face(s.d, T, [(u1, v1 - .08, .12), (u1, v1 + .02, .12), (u0, v0 + .02, .12), (u0, v0 - .08, .12)])
    s.top = max(s.top, y + 2.1)


def b1110(s):
    """The painted tower: almost windowless stripes on the narrow front, columns of sliding windows with
    their conditioners on the long sides; a cream storey of shops with an arched entrance."""
    C, T, W_, X = "wf_1110_cream", "wf_1110_tan", "wf_1110_white", "wf_1110_greige"
    n = len(s.raw)
    pod = s.block(s.raw, 7.3, C, out=[.3 if i else 0 for i in range(n)], skip=(1,), par=.5, cap="wf_frame_dark", mats={0: X, 4: X})
    fr = pod[1]
    part = next(p for p in s.b.parts)
    ring = G.local_rings(s.ctx.frame, G.element_rings(part)[0][0], [])[0]
    j = max(range(4), key=lambda i: -K.Wall(ring[i], ring[(i + 1) % 4]).n[0] + K.Wall(ring[i], ring[(i + 1) % 4]).n[1])
    ring = ring[j:] + ring[:j]                                    # 0 the street, 1 south-west, 2 behind, 3 north-east
    t = s.block(ring, 25.9, W_, y0=6.8, out=[.3] * 4, skip=(0, 1, 3), par=.35, cap="wf_frame_dark", roof="roof_light", base=0)
    # the striped end
    w = t[0]
    m = 9
    for k in range(m):
        a, b = w.L * k / m, w.L * (k + 1) / m
        f = Front(s, w, T if k % 2 == 0 else C, 7.0, 25.9, a, b)
        if k in (2, 6):
            f.win((a + b) / 2 - .5, (a + b) / 2 + .5, 23.4, 24.2, (.5,), (), "wf_frame_dark", .1)
        f.done()
    # the long sides: ten columns of windows, a darker strip after every third
    for i in (1, 3):
        w = t[i]
        cols = 10
        h = w.L / cols
        f = Front(s, w, W_, 7.0, 25.9)
        for k in range(cols):
            u = h * (k + .5)
            for y in [8.1 + 3.02 * q for q in range(6)]:
                f.win(u - .85, u + .85, y, y + 1.35, (.5,), (), "wf_frame_dark", .1, bar=.05)
                w.box(s.d, "wf_1110_greige", u - .33, u + .33, y - .62, y - .2, 0, .22, "flrb")
                w.rect(s.d, "kit_dark", u - .28, u + .28, y - .57, y - .25, .225)
        f.done()
        for k in (0, 3, 6, 8, 10):
            u = min(max(k * h, .35), w.L - .35)
            w.rect(s.d, X, u - .35, u + .35, 7.35, 25.5, .02)
    for w in t:
        w.box(s.m, "wf_frame_dark", -.08, w.L + .08, 25.72, 26.0, 0, .12, "flrbt")
    flat_grid(s, t[2], 5, [8.1 + 3.02 * q for q in range(6)], 1.4, 1.3, frame="wf_frame_dark")
    # the ground storey: shops, blank awnings, and the arched entrance under the tower's middle
    f = Front(s, fr, C, -.2, 7.3)
    c = fr.L - 10.1                                               # (u runs from the curved shops to the corner of the side street)
    d_ = f.recess(c - .95, c + .95, .02, 2.7, .7, back=GLASS, floor="trim_concrete")
    sash(s, d_, c - .95, c + .95, .02, 2.7, (.5,), (.84,), "wf_frame_dark", .07)
    for q in (-.44, .44):
        door(s, d_, c + q, .84, 2.2)
    s.light(d_, c - .85, c + .85, .1, 2.6, 0, "home")
    K.arch(s.d, fr, c - .95, c + .95, 2.7, "segmental", T, .45, .3, .1, effort=0)
    fr.box(s.m, T, c - 1.55, c - 1.0, 0, 4.6, 0, .16, "flr")
    fr.box(s.m, T, c + 1.0, c + 1.55, 0, 4.6, 0, .16, "flr")
    fr.box(s.m, T, c - 1.7, c + 1.7, 4.6, 4.95, 0, .3, "flrbt")
    a0 = fr.L - 20.2
    for a, b, aw in ((1.0, 6.4, "wf_awning_dark"), (7.4, a0 - .5, "wf_awning_green"), (a0 + .6, c - 2.1, "wf_awning_blue"), (c + 2.1, fr.L - .8, "wf_awning_red")):
        shop(f, a, b, 3.0, aw=aw, bulk=C)
    f.done()
    fr.box(s.d, T, 0, fr.L, 5.35, 5.55, 0, .1, "fb")
    for u in even(6, a0, fr.L):
        K.frame(s.d, fr, T, K.Rect(u - 1.1, u + 1.1, 5.8, 6.6), K.Rect(u - .98, u + .98, 5.92, 6.48), .03)
    s.plant(K.Wall(ring[0], ring[1]), 15, 29, 2.4, 2.6, 25.5, 29.6, W_)


# ---- the Packard Building ---------------------------------------------------------------------------

PK_ROWS = (5.75, 8.65), (10.0, 12.9), (14.2, 17.3)


def packard(s, v):
    """1079-1089 Commonwealth Ave as its recladding of 2021-26 leaves it: the dressed, bent middle in pale
    restored concrete with balconies cut into it; the plain stretches either side in blue-grey metal panels, each
    bay one opening lined in rust with two big windows; on the east and north wings an open storey of
    terraces under a slab, and a flat set back on top. West stretch and Malvern Street: INFERRED, the last phase."""
    C, T = "wf_packard_blue_alu", "wf_packard_trim_concrete"
    DK, PALE = "wf_packard_dark_alu", "wf_packard_pale_alu"
    raw = v.rings[0]
    i0 = max(range(len(raw)), key=lambda i: -raw[i][0] - 2 * raw[i][1])                # the south-west corner
    raw = raw[i0:] + raw[:i0]                                     # edges: 0 west stretch, 1 middle, 2 east stretch, 3 east, 4 north, 5 west
    E, N = K.Wall(raw[0], raw[1]).eu, None
    N = (-E[1], E[0])
    at = lambda e, n: (raw[0][0] + E[0] * e + N[0] * n, raw[0][1] + E[1] * e + N[1] * n)
    court = [at(*q) for q in ((22.5, 31), (58.7, 31), (58.7, 80.5), (22.5, 80.5))]
    ring_o = G.offset_ring(raw, G.WALL_OUT)
    w = [K.Wall(ring_o[i], ring_o[(i + 1) % 6]) for i in range(6)]
    top, roof = 19.3, 18.6
    # the masses, as they are for collision and for hiding what stands behind
    j1, j2, se, ne, nw = raw[1], raw[2], raw[3], raw[4], raw[5]
    s.ctx.record([raw[0], j1, at(25.6, 31), at(22.5, 31), at(22.5, 101.8), nw], 0, top)
    s.ctx.record([j1, j2, at(58.7, 9.3), at(58.7, 31), at(25.6, 31)], 0, roof)
    s.ctx.record([at(58.7, 9.3), se, ne, at(58.7, 101.8)], 0, 19.1)
    s.ctx.record([at(22.5, 80.5), at(58.7, 80.5), at(58.7, 101.8), at(22.5, 101.8)], 0, 19.1)
    inner = G.offset_ring(ring_o, -.35)
    s.m.flat("roof_gravel", [inner, G.oriented(court, False)], roof, True)
    s.m.flat(C, [ring_o, G.oriented(inner, False)], top, True)
    for i in range(6):
        s.m.wall(C, inner[(i + 1) % 6], inner[i], roof, top)
    # the court: a flat roof at the first floor over its north, a garden open to the south
    for i in range(4):
        a, b = court[i], court[(i + 1) % 4]
        q = K.Wall(b, a)
        q.rect(s.m, C, 0, q.L, 0, roof)
        flat_grid(s, q, round(q.L / 6), (6.2, 10.4, 14.6), 2.2, 1.8, lit="home")
    s.m.flat("roof_light", [[at(22.5, 49), at(58.7, 49), at(58.7, 80.5), at(22.5, 80.5)]], 4.9, True)
    K.Wall(at(22.5, 49), at(58.7, 49)).rect(s.m, C, 0, 36.2, 0, 4.9)
    s.m.flat("grass", [[at(22.5, 31), at(58.7, 31), at(58.7, 49), at(22.5, 49)]], .03, True)
    # the set-back brown storeys on the east and north wings
    H, W_ = DK, "wf_frame_dark"
    ell = lambda e0, n0, e1, n1, a, b: [at(e0, n0), at(e1, n0), at(e1, n1), at(a, n1), at(a, b), at(e0, b)]
    up = s.block(ell(58.7, 10.4, 78.5, 100.7, 22.5, 81), 21.4, H, y0=18.5, out=[0] * 6, par=.35, base=18.5, roof="roof_dark")
    pent = s.block(ell(60, 13.8, 75.4, 97.6, 24, 82.5), 24.4, PALE, y0=21.0, out=[0] * 6, par=.3, base=21, roof="roof_dark")
    for q, y, h, k in ((up[0], 19.35, 1.6, 3), (up[1], 19.35, 1.6, 10), (up[2], 19.35, 1.6, 9), (pent[0], 21.7, 1.9, 3), (pent[1], 21.7, 1.9, 13), (pent[2], 21.7, 1.9, 9)):
        flat_grid(s, q, k, (y,), 3.0, h, us=(.5,), frame=W_, lit="home")
    e_out = (w[3].a[0] - up[1].a[0]) * up[1].n[0] + (w[3].a[1] - up[1].a[1]) * up[1].n[1]
    for q, i, n in ((up[0], 2, 3), (up[1], 3, 10), (up[2], 4, 9)):   # the slab over the terraces, its posts in the wall's plane, rails and blades on it
        d = (w[i].a[0] - q.a[0]) * q.n[0] + (w[i].a[1] - q.a[1]) * q.n[1]
        q.box(s.m, C, -e_out if i == 4 else 0, q.L + (e_out if i == 2 else 0), 21.2, 21.55, 0, d, "flrbt")
        bars(s, w[i].out(-.1), .3, w[i].L - .3, 21.55, 3, 2.9)
        bars(s, w[i].out(-.1), .3, w[i].L - .3, top, 2, 2.9)
        for k in range(n + 1):
            u = min(max(w[i].L * k / n, .32), w[i].L - .32)
            w[i].box(s.m, C, u - .3, u + .3, top, 21.25, -.5, 0, "flrk")
            if 0 < k < n:
                w[i].box(s.m, DK, u - .08, u + .08, 21.5, 23.2, -2.2, -.15, "flrkt")
    s.plant(pent[0], 5, 12, 3.2, 3.6, 24.1, 27.0, H)
    s.plant(K.Wall(raw[0], raw[1]), 16, 60, 3, 4, roof, 22.5, H)
    # the fronts
    for i, n in ((0, 3), (2, 3), (5, 12), (3, 10), (4, 9)):
        q = w[i]
        rich = i in (0, 2, 5)
        f = Front(s, q, C, -.2, top)
        bw = q.L / n
        for k in range(n):
            a, b = bw * k + .6, bw * (k + 1) - .6
            for r, (y0, y1) in enumerate(PK_ROWS):
                if r == 2 and i in (0, 5):                       # the west wing's top opening holds two low storeys of balconies
                    loft(s, f, a, b, y0, y1)
                else:
                    pair(s, f, a, b, y0 - .1, y1 - .15, rich)
            if i == 5 and k < 10:                                # Malvern Street: garage doors and dark windows of the old works
                f.win(a + .4, b - .4, 1.0, 3.6, (.25, .5, .75), (.5,), "wf_frame_dark", .25, lit=None)
            elif rich:
                shopfront(s, f, a, b, 1 + k % 3)
        f.done()
        q.box(s.m, C, -.05, q.L + .05, top - .4, top + .05, 0, .12, "flrb")
        for y in (4.85, 9.2, 13.5):                              # the joints of the panels
            q.rect(s.d, DK, 0, q.L, y, y + .025, .006)
        for k in range(1, n):
            for x in (-.6, .6):
                q.rect(s.c, DK, bw * k + x - .012, bw * k + x + .012, .3, top - .4, .006)
    middle(s, w[1], "wf_packard_concrete", T)
    return s.top


def bars(s, w, u0, u1, y, n=3, every=1.9):
    """An iron balcony rail: posts and level bars."""
    for k in range(n + 1):
        yy = y + .12 + .9 * k / n
        w.box(s.d, "kit_iron", u0, u1, yy - .02, yy + .02, 0, .04, "ft" if y < 6 else "fb")
    for k in range(int((u1 - u0) / every) + 1):
        u = u0 + .03 + (u1 - u0 - .06) * k / max(1, int((u1 - u0) / every))
        w.box(s.d, "kit_iron", u - .02, u + .02, y, y + 1.02, -.02, .03, "f")


def pair(s, f, a, b, y0, y1, deep):
    """One bay of the new skin: a rust-lined opening, two big windows with a louvre over each, panels between.
    deep: really set back; else laid on the wall, for the sides seen from far off."""
    R, O = "wf_packard_rust_alu", "wf_packard_reveal_alu"
    if deep:
        back = f.recess(a, b, y0, y1, .3, O, R)
    else:
        f.w.rect(s.m, R, a, b, y0, y1, .015)
        back = f.w.out(.015)
    K.frame(s.d, f.w, O, K.Rect(a - .06, b + .06, y0 - .06, y1 + .06), K.Rect(a + .04, b - .04, y0 + .04, y1 - .04), .05)
    g = Front(s, back, None, 0, 0)
    W = b - a
    for u0, u1 in ((a + W * .07, a + W * .4), (a + W * .6, a + W * .93)):
        g.win(u0, u1, y0 + .1, y1 - .5, (.5,), (.45,), "wf_frame_dark", flat=True, bar=.07)
        back.rect(s.m, "wf_packard_void", u0, u1, y1 - .5, y1 - .08, .015)
        for k in range(3):
            back.rect(s.c, "wf_packard_dark_alu", u0, u1, y1 - .46 + .13 * k, y1 - .4 + .13 * k, .022)


def shopfront(s, f, a, b, way):
    """The new shops: dark metal and glass, a blank band and a louvre over them."""
    f.hole(a, b, 3.95, 4.4)
    f.w.rect(s.m, "wf_packard_void", a, b, 3.95, 4.4, 0)
    for k in range(3):
        f.w.rect(s.c, "wf_packard_dark_alu", a, b, 4.0 + .14 * k, 4.06 + .14 * k, .01)
    shop(f, a, b, 3.1, way=way, panes=5)
    f.w.box(s.m, "wf_packard_dark_alu", a - .05, b + .05, 3.15, 3.9, 0, .1, "flrbt")


def loft(s, f, a, b, y0, y1):
    """The top opening: two low storeys of balconies in the shade, one over the other, each with its rail."""
    back = f.recess(a, b, y0, y1, 1.3, side="wf_packard_dark_alu", back="wf_packard_dark_alu")
    ym = (y0 + y1) / 2
    f.w.box(s.m, "wf_packard_blue_alu", a, b, ym - .14, ym + .1, -1.3, -.12, "fbt")
    g = Front(s, back, None, 0, 0)
    for y, k in ((y0 + .05, 0), (ym + .12, 1)):
        for c in ((a + b) / 2 - 1.7, (a + b) / 2 + 1.7):
            g.win(c - .95, c + .95, y, y + 1.18, (.5,), (), "wf_frame_dark", flat=True, bar=.05)
        bars(s, f.w.out(-.12), a, b, y - .05, 3 if k else 2)


def entrance(s, f, a, b):
    """The flats' entrance, in the east bay of the middle: a glazed bank of doors under a broad flat canopy, blank."""
    u = (a + b) / 2
    e = f.recess(a, b, .02, 3.3, .55, back=GLASS, floor="trim_concrete")
    sash(s, e, a, b, .02, 3.3, (.2, .4, .6, .8), (.72,), "kit_black", .08)
    for t in (-.5, .5):
        door(s, e, u + t, .96, 2.35, "kit_black")
    s.light(e, a + .1, b - .1, .1, 3.2, 0, "shop")
    f.w.box(s.m, "wf_packard_dark_alu", a - .3, b + .3, 3.45, 3.8, 0, 2.0, "flrbt")


def middle(s, w, C, T):
    """The dressed middle: four wide piers' bays, a deep balcony over the shops, two storeys of three tall
    openings, panelled aprons, a frieze with medallions, a cornice and a stone balustrade."""
    f = Front(s, w, C, -.2, 18.75)
    n = 4
    V = B = "wf_packard_wood"
    e0 = 1.0
    bw = (w.L - 2 * e0) / n
    for k in range(n):
        a, b = e0 + bw * k + .62, e0 + bw * (k + 1) - .62
        if k == n - 1:
            entrance(s, f, a, b)
        else:
            shopfront(s, f, a, b, 1 + k)
        back = f.recess(a, b, 5.9, 8.7, 1.3, side=B, back=V)
        g = Front(s, back, None, 0, 0)
        for c in ((a + b) / 2 - 1.2, (a + b) / 2 + 1.2):
            g.win(c - .9, c + .9, 6.0, 8.1, (.5,), (), "wf_frame_dark", flat=True, bar=.05)
        w.box(s.m, C, a, b, 5.9, 6.5, -.2, -.06, "ft")
        bars(s, w.out(-.14), a, b, 6.25, 2)
        t = (b - a + .3) / 3
        for y0, y1 in ((10.35, 13.0), (14.35, 17.2)):
            for j in range(3):
                p = a + t * j
                back = f.recess(p, p + t - .3, y0, y1, 1.1, side=B, back=V)
                Front(s, back, None, 0, 0).win(p + .1, p + t - .5, y0 + .02, y0 + 1.95, (), (), "wf_frame_dark", flat=True, bar=.05)
                bars(s, w.out(-.12), p, p + t - .3, y0 - .02, 2)
                K.frame(s.d, w, T, K.Rect(p, p + t - .3, y0 - 1.15, y0 - .28), K.Rect(p + .1, p + t - .4, y0 - 1.05, y0 - .38), .05)
                w.box(s.d, T, p - .05, p + t - .25, y0 - .14, y0, 0, .1, "flrbt")
            for j in (1, 2):                                      # slim columns between the openings
                p = a + t * j - .3
                w.box(s.d, T, p + .04, p + .26, y0, y1 - .22, 0, .07, "flr")
                w.box(s.d, T, p, p + .3, y1 - .22, y1, 0, .12, "flrb")
        K.disc(s.d, w, (a + b) / 2, 5.0, .03, .2, T, 8)
        w.box(s.d, T, (a + b) / 2 - .12, (a + b) / 2 + .12, 17.55, 17.95, 0, .12, "flrb")
    for k in range(n + 1):
        u = min(max(e0 + bw * k, .75), w.L - .75)
        w.box(s.d, T, u - .34, u + .34, .0, 17.2, 0, .07, "flr")   # the pier's raised face, and its medallion
        w.box(s.d, T, u - .4, u + .4, 17.38, 18.1, 0, .06, "flr")
        K.disc(s.d, w, u, 17.74, .09, .27, C, 8)
        w.box(s.m, C, u - .5, u + .5, 18.75, 20.15, -.35, .12, "flrkt")
    f.done()
    w.box(s.d, T, 0, w.L, 17.25, 17.38, 0, .09, "fb")
    K.sweep(s.m, [w.a, w.b], [(0, 0), (.18, .08), (.5, .3), (.55, .55), (0, .62)], T, 18.15, tops=True)
    K.dentils(s.d, [w.a, w.b], 18.22, T, .16, .16, .14, .42, effort=1)
    up = K.Wall(w.a, w.b, tops=True)
    up.box(s.m, C, 0, w.L, 18.75, 19.0, -.3, .08, "fkt")
    up.box(s.m, T, 0, w.L, 19.8, 20.0, -.3, .1, "fktb")
    for k in range(n):
        a, b = e0 + bw * k + .5, e0 + bw * (k + 1) - .5
        c = (a + b) / 2
        w.box(s.d, C, c - .2, c + .2, 19.0, 19.8, -.28, .06, "flrk")
        for j in range(20):
            u = a + (b - a) * (j + .5) / 20
            if abs(u - c) > .25:
                w.box(s.d, T, u - .07, u + .07, 19.0, 19.8, -.18, -.04, "flrk")
    s.top = max(s.top, 20.15)


# ---- the fork: a backdrop -----------------------------------------------------------------------

def market(s):
    """1 Brighton Ave, the corner shop: brick parapet over a pale stone frame, big dark windows, the
    entrance across the corner, blank green awnings."""
    B, T, side = "wf_1b_brick", "wf_1b_stone", "wf_1b_side_brick"
    raw = s.raw
    i = min(range(4), key=lambda k: raw[k][1] - raw[k][0])          # the south-east corner
    raw = raw[i:] + raw[:i]                                         # edges from it: 0 Malvern St, 1 north, 2 west, 3 the avenue
    a, b = K.Wall(raw[0], raw[1]), K.Wall(raw[3], raw[0])
    ring = [b.at(b.L - 2.6), a.at(2.6), raw[1], raw[2], raw[3]]     # 0 the corner, 1 Malvern, 2 north, 3 west, 4 the avenue
    w = s.block(ring, 6.3, side, out=[.3, .3, 0, .3, .3], skip=(0, 1, 4), mats={3: "wf_1110_white"}, cap=T, par=.9)
    n5 = plot(K.Wall(ring[4], ring[0]), [(0, 34.5), (K.Wall(ring[4], ring[0]).L + 2.4, 34.5), (K.Wall(ring[4], ring[0]).L + 2.4, 39.7), (0, 39.7)])
    s.block(n5, 7.6, side, y0=5.3, out=[0, .28, 0, .28], par=.3, base=5)
    def stone(q, u0, u1, bays, first=True, door_=False):
        f = Front(s, q, T, -.2, 4.9, u0, u1)
        bw = (u1 - u0) / bays
        for k in range(bays):
            c0, c1 = u0 + bw * k + .4, u0 + bw * (k + 1) - .4
            shop(f, c0, c1, 3.35, aw=None if door_ else "wf_awning_green", bulk=T, frame="wf_frame_dark", panes=2 if door_ else None, way=0 if door_ else None)
            if door_:
                q.rect(s.d, B, c0, c1, 3.6, 4.2, .02)
        f.done()
        q.rect(s.m, B, u0, u1, 4.9, 6.3)
        q.box(s.m, T, u0, u1, 4.75, 4.98, 0, .16, "flrb")
        q.box(s.d, T, u0, u1, 6.15, 6.38, 0, .08, "fb")
        for k in range(bays + 1):                                 # pilaster tops, each with its finial
            u = min(max(u0 + bw * k, u0 + .3), u1 - .3)
            q.box(s.d, T, u - .22, u + .22, .1, 4.75, 0, .1, "flr")
            q.box(s.m, T, u - .24, u + .24, 4.98, 5.85, 0, .14, "flrt")
            q.slab(s.d, T, [(u - .2, 5.85), (u + .2, 5.85), (u + .13, 6.2), (u, 6.6), (u - .13, 6.2)], 0, .12)
    stone(w[4], 0, w[4].L, 5)
    stone(w[0], 0, w[0].L, 1, door_=True)
    stone(w[1], 0, 8.5, 1)
    f = Front(s, w[1], side, -.2, 6.3, 8.5)
    for u in even(7, 9.5, w[1].L - 1):
        f.win(u - 1.3, u + 1.3, 2.0, 4.6, (.2, .4, .6, .8), (.25, .5, .75), "wf_1b_block_glass_paint", .15, lit=None, bar=.05, sill=T)
    f.done()
    s.plant(K.Wall(ring[4], ring[0]), 10, 14, 1.4, 1.1, 5.3, 6.9)
    s.plant(K.Wall(ring[4], ring[0]), 20, 22, 1.8, 1.2, 5.3, 6.7)


def market_back(s):
    """The long red-brick shed behind it on Malvern Street, a raised middle over its roof."""
    side = "wf_1b_side_brick"
    raw = s.raw
    walls = [K.Wall(raw[i], raw[(i + 1) % 4]) for i in range(4)]
    east = max(range(4), key=lambda i: walls[i].n[0])
    south = min(range(4), key=lambda i: walls[i].n[1])
    w = s.block(raw, 7.3, side, out=[0 if i == south else .3 for i in range(4)], skip=(east,), par=.4, cap="wf_1b_stone")
    q = w[east]
    f = Front(s, q, side, -.2, 7.3)
    for k, u in enumerate(even(11, 1, q.L - 1)):
        if k in (3, 8):
            b = f.recess(u - 1.8, u + 1.8, .02, 3.6, .25, back="ord_steel")
            for j in range(1, 9):
                b.rect(s.c, "blk_slat", u - 1.8, u + 1.8, .4 * j, .4 * j + .05, .01)
        else:
            f.win(u - 1.7, u + 1.7, 2.2, 5.4, (.2, .4, .6, .8), (.25, .5, .75), "wf_frame_dark", .15, lit="office", sill="wf_1b_stone")
    f.done()
    fr = walls[south]
    s.block(plot(fr, [(9, 9), (fr.L - 7, 9), (fr.L - 7, 58), (9, 58)]), 8.6, side, y0=6.5, out=[0] * 4, par=.1, roof="roof_dark", base=6.5)


def fork(s):
    """The two-storey block in the fork: patterned brick, buff columns, wide dark windows; round its nose
    the blank band and the white glazed brick under it."""
    B, F, M = "wf_fork_brick", "wf_fork_buff_brick", "wf_fork_coping_metal"
    n = len(s.raw)
    walls = [K.Wall(s.raw[i], s.raw[(i + 1) % n]) for i in range(n)]
    se = max(range(n), key=lambda i: walls[i].L * (walls[i].n[1] < 0))
    no = max(range(n), key=lambda i: walls[i].L * (walls[i].n[1] > .9))
    nose = list(range(se + 1, no)) if se < no else []
    top = 9.0
    w = s.block(s.raw, top, B, skip=(se, no, *nose), par=.5, cap=M, out=[.3 if walls[i].n[0] > 0 or i == no else 0 for i in range(n)])
    for i, bays in ((se, 8), (no, 8)):
        q = w[i]
        f = Front(s, q, B, -.2, top)
        bw = q.L / bays
        for k in range(bays):
            a, b = bw * k + .4, bw * (k + 1) - .4
            f.win(a, b, 5.35, 7.75, (.2, .4, .6, .8), (.7,), "wf_frame_dark", .2, bar=.07, lit="office")
            z = ("wf_awning_blue", None, None, "wf_awning_red", None, "wf_awning_dark", None, None)[k]
            shop(f, a, b, 3.1, aw=z, sign=None if z else ("wf_sign_white", "wf_sign_dark")[k % 2], fascia=.75)
            for y0, y1 in ((4.35, 5.05), (8.0, 8.6)):             # the buff panels of the friezes
                K.frame(s.d, q, F, K.Rect(a, b, y0, y1), K.Rect(a + .16, b - .16, y0 + .16, y1 - .16), .04)
                c = (a + b) / 2
                q.rect(s.d, F, a + .7, c - .45, (y0 + y1) / 2 - .07, (y0 + y1) / 2 + .07, .03)
                q.rect(s.d, F, c + .45, b - .7, (y0 + y1) / 2 - .07, (y0 + y1) / 2 + .07, .03)
                q.shape(s.d, F, [(c - .24, (y0 + y1) / 2), (c, y0 + .1), (c + .24, (y0 + y1) / 2), (c, y1 - .1)], .03)
        f.done()
        for k in range(bays + 1):
            u = min(max(bw * k, .2), q.L - .2)
            q.box(s.d, F, u - .16, u + .16, .0, 8.0, 0, .16, "flr")
    line = [w[nose[0]].a] + [w[i].b for i in nose]
    for i in nose:
        q = w[i]
        q.rect(s.m, "wf_fork_white_brick", 0, q.L, -.2, 3.3)
        q.rect(s.m, "wf_fork_panel", 0, q.L, 3.3, 7.6)
        q.rect(s.m, B, 0, q.L, 7.6, top)
        f = Front(s, q, None, 0, 0)
        if q.L > 1:
            f.win(.22, q.L - .22, 5.45, 7.35, () if q.L < 1.6 else (.5,), (), "wf_fork_maroon_frame", flat=True, lit="office")
            f.win(.26, q.L - .26, .72, 2.95, () if q.L < 1.6 else (.5,), (.76,), "wf_frame_dark", flat=True, lit="shop")
            q.box(s.d, "wf_sign_dark", .2, q.L - .2, .56, .7, 0, .1, "flrt")
            q.box(s.c, F, .16, q.L - .16, 2.99, 3.2, 0, .05, "flrb")
    K.sweep(s.m, line, [(0, 0), (.35, .02), (.35, 1.55), (0, 1.58)], "wf_sign_dark", 3.45, tops=True)
    girdle(s.d, line, -.2, .56, .05, "wf_fork_panel")             # a base under the glazed brick
    girdle(s.m, [w[se].a, *line, w[no].b], top - .1, .18, .08, M)


def terracotta(s):
    """White glazed terracotta, one storey under a tall openwork parapet of scrolls."""
    T = "wf_terracotta_white_trim"
    n = len(s.raw)
    walls = [K.Wall(s.raw[i], s.raw[(i + 1) % n]) for i in range(n)]
    fr = max(range(n), key=lambda i: walls[i].n[0] - walls[i].n[1])
    w = s.block(s.raw, 5.6, "wf_1039_side_brick", out=[.3 if i == fr else 0 for i in range(n)], skip=(fr,), par=.3)
    q = w[fr]
    f = Front(s, q, T, -.2, 5.9)
    bays, bw = 5, q.L / 5
    for k in range(bays):
        a, b = bw * k + .5, bw * (k + 1) - .5
        shop(f, a, b, 3.3, frame="wf_frame_dark", bulk=T)
        q.box(s.m, "wf_fork_brown_fascia", a, b, 3.4, 4.6, 0, .1, "flrb")
        c = (a + b) / 2
        q.box(s.m, T, a, b, 6.05, 6.2, -.12, .1, "flrkt")
        for x in even(9, a, b):
            q.box(s.d, T, x - .09, x + .09, 6.2, 6.85, -.08, .06, "flrk")
        q.box(s.m, T, a, b, 6.85, 7.02, -.14, .12, "flrktb")
        for sgn in (-1, 1):                                       # a pair of scrolls leaning on each other
            p = [(c, 7.02), (c + sgn * 1.0, 7.02), (c + sgn * 1.15, 7.3), (c + sgn * .95, 7.5), (c + sgn * .7, 7.35), (c + sgn * .35, 7.75), (c, 7.95)]
            q.slab(s.m, T, p, -.08, .08)
            K.Wall(q.b, q.a).shape(s.m, T, [(q.L - u, y) for u, y in p], .08)
    f.done()
    K.sweep(s.m, [q.a, q.b], [(0, 0), (.3, .15), (.3, .35), (0, .4)], T, 5.6, tops=True)
    for k in range(bays + 1):
        u = min(max(bw * k, .4), q.L - .4)
        q.box(s.m, T, u - .36, u + .36, -.2, 7.5, -.2, .22, "flrkt")
        for t in (-.2, 0, .2):
            q.box(s.c, "wf_fork_white_brick", u + t - .035, u + t + .035, .5, 5.2, .22, .235, "flr")
        q.slab(s.d, T, [(u - .3, 7.5), (u + .3, 7.5), (u + .1, 7.85), (u, 8.2), (u - .1, 7.85)], -.1, .12)


BUILD = {
    "way/408045323": (b1035, "apartment"), "way/109337434": (b1039, "apartment"), "way/29680690": (b1047, "apartment"), "way/29927955": (b1055, "medical"),
    "way/1119478976": (b1030, "retail"), "way/1119478975": (b1032, "retail"), "way/1119478974": (b1034, "apartment"), "way/29680723": (b1040, "retail"),
    "way/29586325": (b1056, "apartment"), "way/1051737242": (b1066, "apartment"), "way/408045296": (b1082, "apartment"), "way/408045227": (b1086, "apartment"),
    "way/29788111": (b1092, "retail"), "way/29629463": (b1110, "apartment"),
    "way/1051737245": (b1114, "apartment"), "way/696017180": (b1114, "apartment"), "way/1051737246": (b1114, "apartment"),
    "way/1051737247": (b1114, "apartment"), "way/1051737248": (b1114, "apartment"), "way/1051737249": (b1114, "apartment"),
    "way/29931141": (market, "retail"), "way/408045321": (market_back, "retail"), "way/408045237": (fork, "retail"), "way/408045465": (terracotta, "retail"),
}
IDS = frozenset(BUILD)                  # what the generator adds to its selection (NEXT_DOOR)
BUILDINGS = IDS | {"relation/65401"}


def build(mesh, b, ctx, rng, vols):
    """LANDMARK_FN: one building, all three tiers. -> its top."""
    if b.ref == "relation/65401":
        s = Site(mesh, b, ctx, vols, "apartment")
        return packard(s, vols[0])
    fn, use = BUILD[b.ref]
    if b.ref == "way/29629463":                                     # the podium's own outline, not the tower mapped as its part
        outer = G.local_rings(ctx.frame, b.rings_ll[0][0], [])
        vols[0].rings = outer
    s = Site(mesh, b, ctx, vols, use)
    fn(s)
    return s.top
