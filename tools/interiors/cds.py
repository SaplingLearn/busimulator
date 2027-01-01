"""665 Commonwealth Avenue, the computing and data sciences tower: its first, second and seventeenth floor, drawn by hand.

READ from the architect's published plans of these floors and from photographs of the opening: where the rooms, stairs, lifts,
the cafe, the seat steps, the open slot and the atrium lie, and what stands in them. What is estimated or not known is listed
item by item in refs/survey/cds-inside.md. The floors between stay closed: the stair ends on the second, and six lifts go on to the
seventeenth (_cds_top.py).

Plan: u east along the avenue, v into the block. Floor 0 is the first floor, floor 1 the second.

How the open space is cut into cells: the lobby (under the second floor), the slot (both storeys), the front hall and the
atrium (up to the top of the podium), and the seat steps in five pieces, because outdoors goes on under their upper half.
"""
import math

from . import _facade
from ._builder import Opening, rect_ring
from ._cds_kit import MATERIALS, face, parts            # noqa: F401  (make_interiors.py reads both here)
from ._mesh import Mesh, convex

REF = "way/277434241"
BUILDINGS = {REF}
FRONT = {REF: 189}                                       # the avenue

UP = 5.25                                                # m: the second floor
CEIL0, CEIL1, SKY = 5.0, 10.2, 20.9                      # ceilings of the two floors, and of the halls that go on up
G = 0.08                                                 # m between two cells of one open space
FR, ST, SL, WH = "cds_frame", "cds_steel", "cds_slats", "cds_white"
RED, TEAL, BLUE = "#ba2024", "#2698b2", "#2a5a9a"
PINK, WHITE, CHAIR = "#d8685c", "#e8e8e4", "#2c2e33"
SLOT = [(15.5, 5.5), (15.5, 6.5), (16.1, 7.1), (34.0, 10.4), (48.95, 10.4), (48.95, 5.5)]     # the open slot's edge, west to east
SPARK = [(11.65, 15.55), (11.65, 12.95), (11.2, 11.75), (10.35, 11.2), (3.2, 9.87), (0.4, 9.35)]   # the glass wall of the project floor

# the seat steps: twelve rises of 0.4375 m, 3.6 m apart, and three low steps for each along their north side
EDGE = [59.3 - 3.6 * n for n in range(13)]
RISE = UP / 12
seat_y = lambda n: RISE * (n + 1)
step_y = lambda k: RISE / 3 * (k + 1)
slope = lambda u: RISE * (59.3 - u) / 3.6 + RISE / 3      # the line of the low steps

Z = lambda p, y: (p[0], y, -p[1])


def offset(path, d):
    """A line of points moved d to its left, with its corners."""
    out = []
    for i, p in enumerate(path):
        n = []
        for q in ((path[i - 1], p) if i else None, (p, path[i + 1]) if i + 1 < len(path) else None):
            if q:
                L = math.dist(*q)
                n.append((-(q[1][1] - q[0][1]) / L, (q[1][0] - q[0][0]) / L))
        s = (sum(x[0] for x in n), sum(x[1] for x in n))
        k = len(n) * d / (s[0] ** 2 + s[1] ** 2)
        out.append((p[0] + s[0] * k, p[1] + s[1] * k))
    return out


class House:
    def __init__(self, I, b):
        self.I, self.b, self.win = I, b, 3000
        self.r = {}

    # ---- cells and what is between them ----------------------------------------------------------

    def cell(self, name, k, ring, y=None, h=None, floor="cds_stone", wall=FR, ceil="cds_ceiling", lamps="always", skirting=None, **o):
        """A room from [(u, v) or (u, v, wall material of the edge that starts here), ...], counter-clockwise."""
        if len(ring) == 4 and not isinstance(ring[0], (tuple, list)):
            ring = rect_ring(ring)
        walls = {i: p[2] for i, p in enumerate(ring) if len(p) > 2}
        walls.update(o.pop("walls", {}))
        r = self.I.room(name, k, poly=[p[:2] for p in ring], y=y, h=h, floor_mat=floor, wall_mat=wall, ceil_mat=ceil, lamps=lamps, skirting=skirting, walls=walls, **o)
        self.r[name] = r
        return r

    def shared(self, a, b):
        """[(edge of a, edge of b, from, to)], metres along the first: where walls of the two rooms face one another."""
        out = []
        for i in range(len(a.ring)):
            p, _, L, d, n = a.edge(i)
            for j in range(len(b.ring)):
                q, s, _, g, _ = b.edge(j)
                if d[0] * g[0] + d[1] * g[1] > -0.999:
                    continue
                gap = -((q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1])
                t = sorted((x[0] - p[0]) * d[0] + (x[1] - p[1]) * d[1] for x in (q, s))
                lo, hi = max(0.0, t[0]), min(L, t[1])
                if 0 <= gap < 0.3 and hi - lo > 0.35:
                    out.append((i, j, lo, hi))
        return out

    def cut(self, kind, a, b, e, f, lo, hi, y0, y1):
        """An opening in just this pair of walls (I.opening looks for the longest one, which here is often another)."""
        p, _, _, d, n = a.edge(e)
        q, _, _, g, _ = b.edge(f)
        P = lambda t: (p[0] + d[0] * t, p[1] + d[1] * t)
        gap = -((q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1])
        pa = (P(hi), P(lo))
        pb = tuple((x[0] - n[0] * gap, x[1] - n[1] * gap) for x in pa)
        tb = tuple(sorted((x[0] - q[0]) * g[0] + (x[1] - q[1]) * g[1] for x in pb))
        o = Opening(kind, a, e, (lo, hi), b, f, tb, y0, y1, pa, pb, n)
        self.I.ports.append(o)
        a.openings[e].append((lo, hi, y0, y1, o))
        b.openings[f].append((*tb, y0, y1, o))
        return o

    def hole(self, a, b, e, f, lo, hi, y0, y1, mat=ST, more=(False, False)):
        """more: another hole begins right at its lower, its upper end: no post between the two."""
        o = self.cut("open", a, b, e, f, lo + (0 if more[0] else 2e-3), hi - (0 if more[1] else 2e-3), y0, y1)
        W, g = o.w, o.gap
        if g > 1e-3:
            if not more[1]:
                o.trim.quad(mat, (0, y0, 0), (0, y0, -g), (0, y1, -g), (0, y1, 0))
            if not more[0]:
                o.trim.quad(mat, (W, y0, -g), (W, y0, 0), (W, y1, 0), (W, y1, -g))
            o.trim.quad(mat, (0, y1, -g), (W, y1, -g), (W, y1, 0), (0, y1, 0))
        self.I._sill(o, mat if y0 > max(a.y, b.y) + 0.01 else a.o["floor"])
        return o

    def join(self, a, b, y0, y1, only=None, mat=ST):
        """The two rooms are one space from y0 to y1, wherever they meet (only(u, v of the middle): or just there)."""
        out = []
        for e, f, lo, hi in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            m = (p[0] + d[0] * (lo + hi) / 2, p[1] + d[1] * (lo + hi) / 2)
            if only is None or only(*m):
                out.append(self.hole(a, b, e, f, lo, hi, y0, y1, mat))
        return out

    def pane(self, o, step=1.5, solid=True, dots=True, notes=None):
        """Glass in an opening: a thin dark frame, joints, a dotted line at the height of the eye."""
        m, W, z = o.trim, o.w, -o.gap / 2
        y0, y1 = o.y0, o.y1
        for x0, a, x1, c in ((0, y0, W, y0 + 0.05), (0, y1 - 0.05, W, y1), (0, y0, 0.03, y1), (W - 0.03, y0, W, y1)):
            m.box(FR, x0, a, z - 0.025, x1, c, z + 0.025)
        n = max(1, round(W / step))
        for k in range(1, n):
            m.box(FR, W * k / n - 0.006, y0 + 0.05, z - 0.008, W * k / n + 0.006, y1 - 0.05, z + 0.008)
        m.sheet("glass", (0.03, y0 + 0.05, z), (W - 0.03, y0 + 0.05, z), (W - 0.03, y1 - 0.05, z), (0.03, y1 - 0.05, z))
        base = max(o.a.y, o.b.y)
        if dots and y0 < base + 1.0 and W > 0.6:
            k = round(W / 0.16)
            for i in range(k):
                x = W * (i + 0.5) / k
                m.sheet("cds_black", (x - 0.012, base + 1.32, z + 0.002), (x + 0.012, base + 1.32, z + 0.002), (x + 0.012, base + 1.40, z + 0.002), (x - 0.012, base + 1.40, z + 0.002))
        if solid:
            mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(o.pa, o.pb)]
            self.I._fence(*mid, y0, y1, 0.03)

    def glass(self, a, b, y1, doors=(), only=None, h=2.5, step=1.5):
        """A glass wall wherever two rooms meet, with glazed doors in it: doors [(at, w, leaves, into), ...]."""
        y0 = max(a.y, b.y)
        for e, f, lo, hi in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            m = (p[0] + d[0] * (lo + hi) / 2, p[1] + d[1] * (lo + hi) / 2)
            if only and not only(*m):
                continue
            axis = 0 if abs(d[0]) >= abs(d[1]) else 1
            lo, hi = lo + 0.02, hi - 0.02
            here = sorted(((at - p[axis]) / d[axis], at, w, n, into) for at, w, n, into in doors)
            t = lo
            for s, at, w, n, into in here:
                if not lo + w / 2 < s < hi - w / 2:
                    continue
                if s - w / 2 - t > 0.15:
                    self.pane(self.hole(a, b, e, f, t, s - w / 2 - 0.05, y0, y1, FR), step)
                o = self.cut("door", a, b, e, f, s - w / 2, s + w / 2, y0, y0 + h)
                self.I._case(o, FR)
                self.I._sill(o, b.o["floor"])
                self.I._leaves(o, FR, n, "left", into is a, 1.0, "auto", "glass")
                self.pane(self.hole(a, b, e, f, s - w / 2, s + w / 2, y0 + h + 0.06, y1, FR), 9, dots=False)
                t = s + w / 2 + 0.05
            if hi - t > 0.15:
                self.pane(self.hole(a, b, e, f, t, hi, y0, y1, FR), step)

    def window(self, facing, c, lo, hi, y0, y1, bars=1.7, panel=0.0):
        """Glass of the outer wall between lo and hi along it: the facade is glass from slab to slab, its own windows are
        cut here to the rooms behind. facing: "s", "n", "w", "e", or degrees; c: where the wall stands, or the pane's middle (u, v); panel: opaque share of a bay."""
        self.win += 1
        mid = (lo + hi) / 2
        u, v = c if isinstance(c, tuple) else (mid, c) if facing in "sn" else (c, mid)
        self.b.windows.append(_facade.Window(self.win, u, v, hi - lo, y0, y1, {"s": 0.0, "e": 90.0, "n": 180.0, "w": 270.0}.get(facing, facing), "glass", 0 if y0 < 4 else 1))

        def draw(m, o):
            W, z1 = o.w, -o.gap + 0.17
            z0 = z1 - 0.13
            for q in ((0, o.y0, 0.05, o.y1), (W - 0.05, o.y0, W, o.y1), (0.05, o.y0, W - 0.05, o.y0 + 0.09), (0.05, o.y1 - 0.07, W - 0.05, o.y1)):
                m.box(FR, q[0], q[1], z0, q[2], q[3], z1)
            n = max(1, round(W / bars))
            for k in range(n):
                x = W * k / n
                if k:
                    m.box(FR, x - 0.03, o.y0 + 0.09, z0, x + 0.03, o.y1 - 0.07, z1)
                if panel:
                    m.box(WH, x + 0.03, o.y0 + 0.09, z0 - 0.02, x + W / n * panel, o.y1 - 0.07, z1 - 0.05)
            z = (z0 + z1) / 2
            m.quad("glass", (0.05, o.y0, z), (W - 0.05, o.y0, z), (W - 0.05, o.y1, z), (0.05, o.y1, z))
        self.I.window(self.win, draw=draw)

    # ---- stairs and guards -----------------------------------------------------------------------

    def guard(self, m, a, b, ya, yb, out, below=0.0, h=1.08, inner="cds_oak", outer=ST, solid=True, rail=False, t=0.09):
        """A closed guard of black steel from a to b, lined with oak on the side one walks: a, b lie on its inner face,
        out (unit) points away from the walker. below: how far its outer face hangs down over the edge of the slab."""
        A, B = (a[0] + out[0] * t, a[1] + out[1] * t), (b[0] + out[0] * t, b[1] + out[1] * t)
        o3, i3 = (out[0], 0, -out[1]), (-out[0], 0, out[1])
        face(m, inner, [Z(a, ya), Z(b, yb), Z(b, yb + h), Z(a, ya + h)], i3)
        face(m, outer, [Z(A, ya - below), Z(B, yb - below), Z(B, yb + h), Z(A, ya + h)], o3)
        face(m, outer, [Z(a, ya + h), Z(b, yb + h), Z(B, yb + h), Z(A, ya + h)], (0, 1, 0))
        face(m, outer, [Z(a, ya - below), Z(b, yb - below), Z(B, yb - below), Z(A, ya - below)], (0, -1, 0))
        L = math.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        for p, q, y, s in ((a, A, ya, -1), (b, B, yb, 1)):
            face(m, outer, [Z(p, y - below), Z(q, y - below), Z(q, y + h), Z(p, y + h)], (d[0] * s, 0, -d[1] * s))
        if rail:
            n = 0.07
            m.rod("steel", Z((a[0] - out[0] * n, a[1] - out[1] * n), ya + 0.9), Z((b[0] - out[0] * n, b[1] - out[1] * n), yb + 0.9), 0.02, 6, True)
        if solid:
            c = lambda p: (p[0] + out[0] * t / 2, p[1] + out[1] * t / 2)
            if abs(yb - ya) < 0.02:
                self.I._fence(c(a), c(b), ya - 0.3, ya + h)
            else:
                self.I._ramp_fence(c(a), c(b), ya, yb)

    def edge_guard(self, room, other, y, only=None, skip=(), **k):
        """A guard in `room` along its open edge towards `other`; skip [(u0, u1)]: left open there."""
        m = Mesh()
        for e, f, lo, hi in self.shared(room, other):
            p, _, _, d, n = room.edge(e)
            c = (p[0] + d[0] * (lo + hi) / 2, p[1] + d[1] * (lo + hi) / 2)
            if only and not only(*c):
                continue
            spans = [(lo, hi)]
            for u0, u1 in skip:
                a, b = sorted((x - p[0]) / d[0] for x in (u0, u1)) if abs(d[0]) > 0.3 else (9e9, 9e9)
                spans = [(x, y_) for s, t in spans for x, y_ in ((s, min(t, a)), (max(s, b), t)) if y_ - x > 0.05]
            for s, t in spans:
                q = [(p[0] + d[0] * x + n[0] * 0.09, p[1] + d[1] * x + n[1] * 0.09) for x in (s, t)]
                self.guard(m, *q, y, y, (-n[0], -n[1]), **k)
        self.I.stair_runs.append((m, (room, other)))

    def flight(self, m, foot, d, L, w, y0, y1, n, guards=True, walk=True, floor=0.0):
        """A straight flight in any direction: foot the middle of its lowest edge, d the way up on the plan."""
        r = (d[1], -d[0])                                # to the right of somebody going up
        P = lambda s, t: (foot[0] + d[0] * s + r[0] * t, foot[1] + d[1] * s + r[1] * t)
        g, rise, h = L / n, (y1 - y0) / n, w / 2
        back, slab = (-d[0], 0, d[1]), 0.30
        for k in range(n):
            a, b, y, t = k * g, (k + 1) * g, y0 + k * rise, y0 + (k + 1) * rise
            face(m, "cds_tread", [Z(P(a, -h), y), Z(P(a, h), y), Z(P(a, h), t), Z(P(a, -h), t)], back)
            face(m, "cds_tread", [Z(P(a - 0.02, -h), t), Z(P(a - 0.02, h), t), Z(P(b, h), t), Z(P(b, -h), t)], (0, 1, 0))
            face(m, "trim_grey", [Z(P(a - 0.021, -h), t - 0.035), Z(P(a - 0.021, h), t - 0.035), Z(P(a - 0.021, h), t), Z(P(a - 0.021, -h), t)], back)
            if walk:
                self.I.solids.append(([P(a, h), P(b, h), P(b, -h), P(a, -h)], max(floor, y - slab), t, "stair"))
        face(m, ST, [Z(P(0, -h), max(floor, y0 - slab)), Z(P(0, h), max(floor, y0 - slab)), Z(P(L, h), y1 - slab), Z(P(L, -h), y1 - slab)], (d[0], -2, -d[1]))
        if walk:
            self.I.walks.append(([P(0, h), P(L, h), P(L, -h), P(0, -h)], y0, y1, d, "flight"))
        if guards:
            for s in (1, -1):
                self.guard(m, P(0, s * (h - 0.0)), P(L, s * (h - 0.0)), y0, y1, (r[0] * s, r[1] * s), below=slab, solid=walk, rail=True)
        return P

    def deck(self, m, ring, y, thick=0.30, top="cds_concrete", walk=True):
        """A landing: any outline."""
        m.prism(ST, [Z(p, 0)[::2] for p in ring], y - thick, y - 0.005)
        for c in convex(ring):
            for i in range(1, len(c) - 1):
                face(m, top, [Z(c[0], y), Z(c[i], y), Z(c[i + 1], y)], (0, 1, 0))
        if walk:
            self.I.walks.append((ring, y, y, None, "landing"))
            self.I.solids.append((ring, y - thick, y, "stair"))

    # ---- small helpers ---------------------------------------------------------------------------

    def rug(self, r, u0, v0, u1, v1, mat, k=0.7, rooms=None):
        """A rug with round corners."""
        ring = []
        for cu, cv, a0 in ((u1 - k, v0 + k, -90), (u1 - k, v1 - k, 0), (u0 + k, v1 - k, 90), (u0 + k, v0 + k, 180)):
            ring += [(cu + k * math.cos(math.radians(a0 + 22.5 * i)), cv + k * math.sin(math.radians(a0 + 22.5 * i))) for i in range(5)]
        m = Mesh()
        m.prism(mat, [Z(p, 0)[::2] for p in ring], r.y + 0.001, r.y + 0.014)
        self.I.stair_runs.append((m, rooms or (r,)))

    def column(self, r, u, v, s=0.17):
        self.I.item(r, (u - s, v - s, 0, u + s, v + s, r.h), WH)

    def lamps(self, r, us, vs, power=None, part="downlight"):
        """Pairs of small round lamps in the ceiling, where the room has one."""
        for u in us:
            for v in vs:
                if r.holds((u, v)) and self.I._wall_gap(r, (u, v)) > 0.3:
                    for s in (-0.12, 0.12):
                        self.I.ceil_put(r, part, u + s, v)
                    if power:
                        self.I.light(r, u, v, r.h - 0.3, power)

    def words(self, r, wall, at, y, text, h=0.16, w=3.0, mat=WH, off=0.0):
        with self.I.on_wall(r, wall, at) as m:
            self.I._letters(m, text, 0, y, off, w, h, 0.004, mat=mat)

    def stuff(self, r, rng, u, v, rot, top, few=0.55):
        """What somebody left at their seat: (u, v) the edge of the table before them, rot where the person looks."""
        if rng.random() > few:
            return
        f = math.radians(rot)
        n, s = (math.sin(f), -math.cos(f)), (math.cos(f), math.sin(f))
        P = lambda a, b: (u + n[0] * a + s[0] * b, v + n[1] * a + s[1] * b)
        k = rng.random()
        put = lambda part, a, b, t=0, **o: self.I.put(r, part, *P(a, b), rot + 180 + t, y=top, loose=True, **o)
        if k < 0.62:
            put("laptop", 0.17, 0, rng.uniform(-12, 12), tint=rng.choice(("#b9bcc0", "#5a5d63", "#b9bcc0")))
        elif k < 0.8:
            put("books_open", 0.17, 0, rng.uniform(-10, 10))
        else:
            put("papers", 0.18, 0, rng.uniform(-15, 15))
        if rng.random() < 0.5:
            put(rng.choice(("cup_paper", "bottle_water", "mug", "cup_paper")), 0.12, 0.30)
        if rng.random() < 0.35:
            self.I.put(r, "backpack", *P(-0.55, rng.choice((-0.42, 0.42))), rng.uniform(0, 360), loose=True, tint=rng.choice(("#28324a", "#6a3038", "#3c4a40", "#303236", "#b0663a")))


def build(I, b):
    I.floor(0, 0.0, CEIL0, "1")
    I.floor(1, UP, CEIL1 - UP, "2")
    for w in b.windows:                                  # the drawn glass, cut anew to the rooms (House.window)
        I.skip_window(w.i, "cut to the rooms by House.window")
    H = House(I, b)
    from . import _cds_rooms as rooms, _cds_top as top
    rooms.shell(H)
    rooms.stairs(H)
    rooms.first(H)
    rooms.second(H)
    top.build(H)
    rooms.lifts(H, [(top.K, H.r["lift hall 17"])])
