"""808 Commonwealth Avenue, a car showroom of 1928: the university's common ground center on its first and second floor, drawn by hand.

READ or seen in photographs: which rooms there are and what they look like, the arcade with its porch at the corner, the great room, the
stair over its oak landing, the event space west of it, the gallery in what is left of the showroom, the long corridor behind them.
ESTIMATE: every wall's place, and all that stands further back. Item by item: refs/survey/thurman-center.md.

Plan: u west from Essex Street, v into the block from the avenue. Floor 0 is called 1 in the house, floor 1 is 2; above it the stairs
end at a shut door. The columns stand 9.19 m apart, as the piers outside do. The halls are in _thurman_ground.py and
_thurman_second.py, what they are furnished with in _thurman_kit.py.
"""
import math

from . import cds
from ._cds_kit import face
from ._mesh import Mesh
from ._thurman_kit import MATERIALS, parts                 # noqa: F401  (make_interiors.py reads both here)

REF = "relation/65269"
BUILDINGS = {REF}

HIGH, UPPER = 5.24, 3.75                                   # clear heights: the showroom, the second floor
LOW = 3.3                                                  # the rooms behind the showroom
BAY = 9.19                                                 # from column to column
LINE = [0.3 + BAY * k for k in range(9)]                   # the columns' lines, west from the corner
STAIR = (13.9, 12.0, 19.6, 16.0)                           # the hole in the second floor over the main stair
STEP = 1.05                                                # the oak landing
LIFT = (23.4, 18.45, 25.3, 20.3)
BACK = (12.75, 24.35, 15.35, 30.6)                         # the second stair

Z = lambda p, y: (p[0], y, -p[1])


class House(cds.House):
    """The helpers of cds.py, with this house's colours."""

    def cell(self, name, k, ring, y=None, h=None, floor="th_terrazzo", wall="th_white", ceil="th_white", lamps="always", skirting="th_base", window_trim="th_white", **o):
        return super().cell(name, k, ring, y, h, floor, wall, ceil, lamps, skirting, window_trim=window_trim, **o)

    def hole(self, a, b, e, f, lo, hi, y0, y1, mat="th_white", more=(False, False)):
        return super().hole(a, b, e, f, lo, hi, y0, y1, mat, more)

    def way(self, a, b, lo, hi, h, axis=0, mat="th_white", sill=0.0):
        """An opening without a door between two rooms, lo..hi along u (axis 0) or v (axis 1) of the wall they share."""
        for e, f, s0, s1 in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            if abs(d[axis]) < 0.9:
                continue
            t = sorted((x - p[axis]) / d[axis] for x in (lo, hi))
            t = max(t[0], s0 + 0.01), min(t[1], s1 - 0.01)
            if t[1] - t[0] > 0.6:
                return self.hole(a, b, e, f, *t, a.y + sill, a.y + h, mat)
        raise ValueError(f"{a.name} and {b.name} do not meet at {lo}..{hi}")

    def pane(self, o, step=1.3, solid=True, **_):
        """Glass in an opening: a thin black frame, joints, dots at the height of the eye."""
        m, W, z, f = o.trim, o.w, -o.gap / 2, "th_black"
        y0, y1 = o.y0, o.y1
        for x0, a, x1, c in ((0, y0, W, y0 + 0.06), (0, y1 - 0.05, W, y1), (0, y0, 0.04, y1), (W - 0.04, y0, W, y1)):
            m.box(f, x0, a, z - 0.03, x1, c, z + 0.03)
        n = max(1, round(W / step))
        for k in range(1, n):
            m.box(f, W * k / n - 0.015, y0 + 0.06, z - 0.02, W * k / n + 0.015, y1 - 0.05, z + 0.02, "-y+y")
        m.sheet("glass", (0.04, y0 + 0.05, z), (W - 0.04, y0 + 0.05, z), (W - 0.04, y1 - 0.04, z), (0.04, y1 - 0.04, z))
        if solid:
            self.I._fence(*[((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(o.pa, o.pb)], y0, y1, 0.03)

    def glazed(self, a, b, lo, hi, h, doors=(), axis=0, step=1.3, high=2.3):
        """A glass wall between two rooms from lo to hi along u (axis 0) or v (1), h high, with glazed doors: [(at, w, leaves, into), ...]."""
        y0 = max(a.y, b.y)
        for e, f, s0, s1 in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            if abs(d[axis]) < 0.9:
                continue
            t0, t1 = sorted((x - p[axis]) / d[axis] for x in (lo, hi))
            t, t1 = max(t0, s0 + 0.02), min(t1, s1 - 0.02)
            if t1 - t < 0.3:
                continue
            for s, w, n, into in sorted(((at - p[axis]) / d[axis], w, n, into) for at, w, n, into in doors):
                if s - w / 2 - t > 0.2:
                    self.pane(self.hole(a, b, e, f, t, s - w / 2 - 0.06, y0, y0 + h, "th_black"), step)
                o = self.cut("door", a, b, e, f, s - w / 2, s + w / 2, y0, y0 + high)
                self.I._case(o, "th_black", w=0.05)
                self.I._sill(o, b.o["floor"])
                self.I._leaves(o, "th_black", n, "left", into is a, 1.0, "auto", "glass")
                if h - high > 0.3:
                    self.pane(self.hole(a, b, e, f, s - w / 2, s + w / 2, y0 + high + 0.06, y0 + h, "th_black"), 9)
                t = s + w / 2 + 0.06
            if t1 - t > 0.2:
                self.pane(self.hole(a, b, e, f, t, t1, y0, y0 + h, "th_black"), step)
            return
        raise ValueError(f"no wall for glass between {a.name} and {b.name} at {lo}-{hi}")

    def door(self, a, b, at, into=None, w=0.95, h=2.15, leaves=1, leaf="th_oak", style="flush"):
        return self.I.door(a, b, at=at, w=w, h=h, leaf=leaf, leaves=leaves, frame="th_black", style=style, into=into, glazed=0.4 if style == "vision" else 0.0)

    def flat(self, r, mat, ring, y=0.006, up=True):
        """A level piece: a field of the floor or of the ceiling. ring: a rectangle or a convex outline."""
        if len(ring) == 4 and not isinstance(ring[0], (tuple, list)):
            u0, v0, u1, v1 = ring
            ring = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        for i in range(1, len(ring) - 1):
            face(r.trim, mat, [(u, r.y + y, -v) for u, v in (ring[0], ring[i], ring[i + 1])], (0, 1 if up else -1, 0))

    def box(self, r, mat, u0, v0, y0, u1, v1, y1, solid=True, skip=""):
        self.I.item(r, (u0, v0, y0, u1, v1, y1), mat, solid, skip)

    def words(self, r, wall, at, y, text, h=0.16, w=3.0, mat="th_ink", off=0.0):
        with self.I.on_wall(r, wall, at) as m:
            self.I._letters(m, text, 0, y, off, w, h, 0.009, mat=mat)

    def spots(self, r, us, vs, part="th_can", power=1.0, every=1):
        """Lamps in the ceiling where the room has one; every nth throws light."""
        n = 0
        for u in us:
            for v in vs:
                if r.holds((u, v)) and self.I._wall_gap(r, (u, v)) > 0.3 and not any(a < u < c and b < v < d for a, b, c, d in r.ceil_voids):
                    self.I.ceil_put(r, part, u, v)
                    if power and n % every == 0:
                        self.I.light(r, u, v, r.h - 0.5, power)
                    n += 1

    def around(self, r, part, u, v, n, R, tint, turn=0.0, **k):
        """n chairs round a point, looking at it."""
        for i in range(n):
            a = math.radians(turn + 360 / n * i)
            self.I.put(r, part, u + R * math.sin(a), v - R * math.cos(a), turn + 360 / n * i + 180, tint=tint, **k)

    def fittings(self, r, *walls):
        """A switch, an extinguisher, an exit sign: (part, wall, at)."""
        for part, wall, at in walls:
            self.I.wall_put(r, part, wall, at)


def every(a, b, step):
    n = max(1, round((b - a) / step))
    return [a + (b - a) * (k + 0.5) / n for k in range(n)]


def frame(cols=3, bar=None):
    """draw() of a window: a slim dark frame, cols panes side by side, a bar at the height `bar` above the pavement."""
    def draw(m, o):
        W, y0, y1, z1 = o.w, o.y0, o.y1, -o.gap + 0.16
        z0 = z1 - 0.10
        for q in ((0, y0, 0.05, y1), (W - 0.05, y0, W, y1), (0.05, y0, W - 0.05, y0 + 0.07), (0.05, y1 - 0.06, W - 0.05, y1)):
            m.box("th_steel", q[0], q[1], z0, q[2], q[3], z1)
        for k in range(1, cols):
            m.box("th_steel", W * k / cols - 0.025, y0 + 0.07, z0, W * k / cols + 0.025, y1 - 0.06, z1, "-y+y")
        if bar and y0 + 0.3 < bar < y1 - 0.3:
            m.box("th_steel", 0.05, bar - 0.03, z0, W - 0.05, bar + 0.03, z1, "-x+x")
        z = z0 + 0.04
        m.quad("glass", (0.04, y0, z), (W - 0.04, y0, z), (W - 0.04, y1, z), (0.04, y1, z))
    return draw


def windows(H):
    for w in H.b.windows:
        if w.storey == 0:
            H.I.window(w.i, draw=frame(3 if w.w > 6 else 2 if w.w > 2 else 1, 3.3 if w.y1 > 4 else None))
        elif w.storey == 1:
            H.I.window(w.i, draw=frame(5 if w.w > 6 else 2))


def build(I, b):
    from . import _thurman_ground as ground, _thurman_second as second
    I.floor(0, 0.0, HIGH, "1")
    I.floor(1, b.storeys[1], UPPER, "2")
    H = House(I, b)
    windows(H)
    ground.shell(H)
    second.shell(H)
    I.lift(LIFT, stops=[(0, H.r["great room"], "back"), (1, H.r["hall 2"], "back")], name="A")
    ground.stairs(H)
    ground.build(H)
    second.build(H)
