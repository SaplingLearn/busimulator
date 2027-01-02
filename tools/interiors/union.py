"""775 Commonwealth Avenue, the student union: its first floor, drawn by hand.

The entry lobby beside the Link (_union_lobby.py), the food court (_union_food.py), the two one meets on coming into it, the coffee
bar at once on the left and the convenience store at once on the right (_union_shops.py), the lounges at the avenue and the back
court with its two rooms (_union_rooms.py). The floors above and below
stay shut. The Link itself (u over 65) belongs to the library's inside, way/130209089.

READ, LOOKED AT and ESTIMATE, item by item: refs/survey/student-union-inside.md. In short: which places there are and what they look
like is known; where exactly each wall stands is not.

Plan: u from west to east along the avenue, v into the block. The front doors stand at v 4.2, behind the colonnade, between the west
wing and the east block.
"""
import math

from . import _facade, cds
from ._cds_kit import face
from . import _union_food_kit, _union_kit

MATERIALS = {**_union_kit.MATERIALS, **_union_food_kit.MATERIALS}      # make_interiors.py reads this and parts() here


def parts(K):
    _union_kit.parts(K)
    _union_food_kit.parts(K)


REF = "way/130209090"
BUILDINGS = {REF}
FRONT = {REF: 189}                                        # the avenue

HIGH = 3.95                                               # m: clear height of the first floor
AISLE = (33.4, 37.0)                                      # the dark planks run from the doors to the back court
COLS_U = (22.5, 30.9, 39.4, 47.8, 56.3)                   # lines of columns: the seven bays of the front
COLS_V = (14.15, 22.6, 31.0, 39.5, 47.9)
# the rooms' outlines, inner faces of their walls
LOUNGE = (22.35, 0.35, 47.82, 14.02)
FOOD = (12.0, 14.28, 64.85, 50.0)                         # the whole hall; its cells: _union_food.py
# where one comes in from the Link: the coffee bar on the left, its tables on to the avenue; the shop on the right
COFFEE = [(48.1, 0.35), (64.55, 0.35), (64.55, 17.12), (53.7, 17.12), (53.7, 25.5), (45.0, 25.5, "un_green"), (45.0, 14.28, "un_green"), (48.1, 14.28)]
SHOP = (43.0, 31.12, 53.7, 42.5)
STUDY = (5.93, 0.35, 22.1, 14.0)
LOBBY = (53.98, 23.3, 64.6, 32.7)
LINK = (65.0, 29.0, 3.0, 2.6)                             # the way into the Link: u, v of its middle, width, height
# the openings of the food court: from, to, height
TO_LOUNGE, TO_LOBBY, TO_COURT, TO_COURT_EAST = (30.0, 41.0, 3.3), (23.5, 30.6, 3.0), (31.5, 38.7, 3.3), (46.0, 60.0, 3.3)


class House(cds.House):
    def cell(self, name, k, ring, y=None, h=None, floor="un_stone", wall="un_wall", ceil="un_ceil", lamps="always", skirting="un_base", window_trim=None, **o):
        return super().cell(name, k, ring, y, h, floor, wall, ceil, lamps, skirting, window_trim=window_trim, **o)

    def hole(self, a, b, e, f, lo, hi, y0, y1, mat="un_beam", more=(False, False)):
        return super().hole(a, b, e, f, lo, hi, y0, y1, mat, more)

    def way(self, a, b, lo, hi, h, axis=0, mat="un_beam", y0=0.0):
        """An opening without a door between two rooms, lo..hi along u (axis 0) or v (axis 1) of the wall they share."""
        for e, f, s0, s1 in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            if abs(d[axis]) < 0.9:
                continue
            t = sorted((x - p[axis]) / d[axis] for x in (lo, hi))
            t = max(t[0], s0 + 0.02), min(t[1], s1 - 0.02)
            if t[1] - t[0] > 0.6:
                return self.hole(a, b, e, f, *t, y0, h, mat)
        raise ValueError(f"{a.name} and {b.name} do not meet at {lo}..{hi}")

    # ---- drawing on the plan: u, v and heights

    def box(self, r, mat, u0, v0, y0, u1, v1, y1, solid=True, skip=""):
        self.I.item(r, (u0, v0, y0, u1, v1, y1), mat, solid, skip)

    def flat(self, r, mat, ring, y=0.006, up=True):
        """A level piece: a field of the floor or of the ceiling. ring: a rectangle or a convex outline."""
        if len(ring) == 4 and not isinstance(ring[0], (tuple, list)):
            u0, v0, u1, v1 = ring
            ring = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        for i in range(1, len(ring) - 1):
            face(r.trim, mat, [(u, r.y + y, -v) for u, v in (ring[0], ring[i], ring[i + 1])], (0, 1 if up else -1, 0))

    def beam(self, r, u0, v0, u1, v1, low=3.45):
        self.I.item(r, (u0, v0, low, u1, v1, r.h - 0.002), "un_beam", False, "+y")

    def column(self, r, u, v, lamps=(), low="un_tile", w=0.45):
        """A square column in white tile on a dark foot; low: what it wears below 1.2 m; lamps: the sides that carry one."""
        top = r.h - 0.002
        self.box(r, "un_base", u - w - 0.012, v - w - 0.012, 0, u + w + 0.012, v + w + 0.012, 0.15, False)
        if low == "un_tile":
            self.box(r, "un_tile", u - w, v - w, 0.15, u + w, v + w, top, False, "+y-y")
        else:
            self.box(r, low, u - w, v - w, 0.15, u + w, v + w, 1.2, False, "+y-y")
            self.box(r, "un_tile", u - w, v - w, 1.2, u + w, v + w, top, False, "+y-y")
        self.I.solid(r, (u - w, v - w, u + w, v + w), 0, 2.4)
        for s in lamps:
            a = math.radians(s)
            self.I.put(r, "un_hourglass", u + math.sin(a) * w, v - math.cos(a) * w, s, loose=True)

    def words(self, r, text, u, v, y, rot=0, h=0.2, w=3.0, mat="un_ink", board=None, pad=0.12):
        """Letters that stand free at (u, v), readable from the side rot looks to; board: a plate behind them."""
        with self.I.frame(r, u, v, rot) as m:
            px = min(h / 7, w / (6 * len(text) - 1))
            W, T = px * (6 * len(text) - 1) / 2 + pad, px * 3.5 + pad * 0.8
            if board:
                m.box(board, -W, y - T, -0.03, W, y + T, 0.03)
            self.I._letters(m, text, 0, y, 0.0, w, h, 0.04 if board else 0.012, mat=mat)

    def lines(self, r, us, vs, rot=0):
        """Lines of light in the ceiling, along u (rot 0) or v (rot 90)."""
        for u in us:
            for v in vs:
                self.I.ceil_put(r, "un_line", u, v, rot, loose=True)

    def seats(self, r, u, v, rot=0.0, part="un_table_two", n=2, chair="un_chair", tint="#6cb0ac", top="#8a6248", out=0.42, turn=0.0):
        """A table and n chairs, half of them on either side: rot 0, they sit before and behind it. out: from its edge to a chair's middle."""
        own = "high" in part or "bar" in part
        self.I.put(r, part, u, v, rot, **({} if own else {"tint": top}))
        f = math.radians(rot)
        c, s = math.cos(f), math.sin(f)
        k = max(1, n // 2)
        w = {"un_table": 1.2, "un_table_long": 1.9, "un_table_high": 2.4}.get(part, 0.7)
        deep = {"un_table_two": 0.35, "un_table_high": 0.36}.get(part, 0.38)
        for side in (-1, 1) if n > 1 else (1,):
            for i in range(k):
                x, y = w * ((i + 0.5) / k - 0.5), side * (deep + out - 0.2)
                self.I.put(r, chair, u + c * x - s * y, v + s * x + c * y, rot + (0 if side > 0 else 180) + turn, **({"tint": tint} if chair == "un_chair" else {}))

    def round(self, r, u, v, turn=45.0, n=4, tint="#6cb0ac", top="#d8d2c4"):
        self.I.put(r, "un_table_round", u, v, turn, tint=top)
        for k in range(n):
            a = math.radians(turn + 360 / n * k)
            self.I.put(r, "un_chair", u + 0.80 * math.sin(a), v - 0.80 * math.cos(a), turn + 360 / n * k + 180, tint=tint)


def frame_of(cols=1, bar=None):
    """draw() of a window: a dark frame, cols panes side by side, a bar at the height `bar` above the pavement."""
    def draw(m, o):
        W, y0, y1, z1 = o.w, max(o.y0, 0.0), o.y1, -o.gap + 0.18
        z0 = z1 - 0.12
        for q in ((0, y0, 0.05, y1), (W - 0.05, y0, W, y1), (0.05, y0, W - 0.05, y0 + 0.08), (0.05, y1 - 0.06, W - 0.05, y1)):
            m.box("un_frame", q[0], q[1], z0, q[2], q[3], z1)
        for k in range(1, cols):
            m.box("un_frame", W * k / cols - 0.03, y0 + 0.08, z0, W * k / cols + 0.03, y1 - 0.06, z1, "-y+y")
        if bar and y0 + 0.3 < bar < y1 - 0.3:
            m.box("un_frame", 0.05, bar - 0.06, z0, W - 0.05, bar + 0.06, z1, "-x+x")
        z = z0 + 0.04
        m.quad("glass", (0.04, y0, z), (W - 0.04, y0, z), (W - 0.04, y1, z), (0.04, y1, z))
    return draw


def windows(H):
    """Glass by rule: what lies in a drawn door is the door's; and the building is drawn as several blocks, each with windows all
    round, so many a pane inside the outline looks into the next block."""
    I, b = H.I, H.b
    for w in b.windows:
        if w.storey or w.y0 > 4.0:
            continue
        f = math.radians(w.facing)
        q = (w.u + 0.8 * math.sin(f), w.v - 0.8 * math.cos(f))
        if _facade._inside(b.outline, q) and q[0] < 65.2:  # farther east only the upper floors step out
            I.skip_window(w.i, "behind it stands another block of this building")
            continue
        wide = abs(math.sin(f)) < 0.7
        a = w.u if wide else w.v
        for d in b.doors:
            if abs((d.facing - w.facing + 180) % 360 - 180) < 20 and abs((d.v - w.v) if wide else (d.u - w.u)) < 0.6 and abs(a - (d.u if wide else d.v)) < (w.w + d.w) / 2 - 0.02:
                I.skip_window(w.i, "a part of the front doors")
                break
        else:
            I.window(w.i, draw=frame_of(1, 2.95 if w.y1 > 3.3 else None))


def posts(H):
    """Where the wide openings of the food court meet, a slip of wall is left: a slim black steel post stands round it."""
    for room, u, v, d in (("food west court", 33.24, 14.15, 0.16), ("food west court", 33.24, 25.54, 0.09), ("food west court", 33.24, 27.9, 0.09), ("food counters", 33.24, 35.76, 0.09),
                          ("food counters", 33.24, 50.14, 0.17), ("food hall", 50.0, 50.14, 0.17), ("food booths", 38.3, 25.54, 0.09), ("food booths", 42.6, 25.54, 0.09),
                          ("food booths", 38.3, 35.76, 0.09)):
        H.box(H.r[room], "un_base", u - 0.09, v - d, 0, u + 0.09, v + d, HIGH - 0.004, False, "+u-u+v-v")
    H.box(H.r["food booths"], "un_base", 53.67, 25.37, 0, 54.0, 25.71, TO_LOBBY[2] + 0.01, False, "+y")   # between the ways in: hall, coffee bar
    H.box(H.r["food booths"], "un_oak", 44.67, 25.40, 0, 45.10, 25.62, HIGH - 0.004, False, "+y")        # where the bar's green wall ends


def build(I, b):
    I.floor(0, 0.0, HIGH, "1")
    H = House(I, b)
    # one comes in from the Link; the building's own doors are those to the court behind it
    H.doors = [d for d in b.doors if abs(d.facing % 360 - 90) < 20 and 64 < d.u < 67 and 50.3 < d.v < 64]
    from . import _union_food as food, _union_lobby as lobby, _union_rooms as rooms, _union_shops as shops
    lobby.shell(H)
    shops.shell(H)
    rooms.shell(H)
    food.shell(H, FOOD)
    rooms.food_ways(H)
    shops.ways(H)
    windows(H)
    lobby.furnish(H)
    shops.furnish(H)
    rooms.furnish(H)
    food.furnish(H)
    posts(H)
