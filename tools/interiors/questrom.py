"""595 Commonwealth Avenue, the business school: entrance hall, atrium and the floors round it, drawn by hand.

READ from the school's own floor maps and from photographs: where the rooms, stairs, lifts and the atrium lie, and what they look
like. What is estimated or not known is listed item by item in refs/survey/questrom-inside.md.

Plan: u east from Silber Way, v into the block from the avenue. Floor k (0, 1, ...) is the school's floor k + 1; LEVEL has its height.

The atrium is one cell from the ground to the glass, without a ceiling. Round it lie the halls and galleries of every floor, cells of
their own; its brick parapets are its wall, open from SILL over each gallery's floor on, so that what stands on a gallery is left
out of a view from below. TOP is the highest floor that is open: over it stand closed galleries (_questrom_atrium.py) and the
stairs have a cord. Floor by floor: _questrom_rooms.py and _questrom_ground.py (1), _questrom_second.py, _questrom_third.py,
_questrom_fourth.py, _questrom_fifth.py, _questrom_sixth.py. From the third up each has shell(H), all its cells and openings, among
them "north gallery n", "south gallery n", "west lift hall n", "west stair n", "east lift hall n", "east stair n" (_questrom_spine.py
makes them), and build(H), what stands in them. All stairs but the library's, the lifts and the atrium are drawn here.
"""
import math

from . import _facade, cds
from ._cds_kit import face
from ._format import holes_out
from ._mesh import Mesh
from ._questrom_kit import MATERIALS, parts               # noqa: F401  (make_interiors.py reads both here)

REF = "way/256604722"
BUILDINGS = {REF}
FRONT = {REF: 189}                                        # the avenue

UP = 4.5                                                  # m: the second floor
H1, H2 = 3.7, 2.75                                        # clear heights of the halls of the two floors
ROOM = 3.1                                                # and of the classrooms
G = 0.08                                                  # m between two cells of one open space
UPPER = (8.155, 11.81, 15.465, 19.12)                     # floors 3 to 6: 3.655 m apart, as the rows of windows are drawn outside
LEVEL = (0.0, UP, *UPPER)
TOP = 6                                                   # the highest floor one can go to
MAIN = 3                                                  # the main stair ends here: on the map of floor 4 rooms lie in its place
SILL = 0.97                                               # m: how high the parapet round the atrium is a wall
SKY = 22.4                                                # the glass over the atrium
A0, A1, B0, B1 = 54.75, 76.8, 16.3, 27.7                  # the atrium's opening, 0.9 m wider between M0 and M1
M0, M1, WIDE = 61.6, 70.0, 0.9
ATRIUM = [(A0, B0), (M0, B0), (M0, B0 - WIDE), (M1, B0 - WIDE), (M1, B0), (A1, B0), (A1, B1), (M1, B1), (M1, B1 + WIDE), (M0, B1 + WIDE), (M0, B1), (A0, B1)]
STAIR = (63.5, 30.55, 68.0, 38.2)                         # the main stair

Z = lambda p, y: (p[0], y, -p[1])


def ring_off(ring, d):
    """A closed outline (counter-clockwise, right angles) moved d metres inwards; outwards with d < 0."""
    out = []
    for i, p in enumerate(ring):
        a, b = ring[i - 1], ring[(i + 1) % len(ring)]
        n = []
        for q, r in ((a, p), (p, b)):
            L = math.dist(q, r)
            n.append((-(r[1] - q[1]) / L, (r[0] - q[0]) / L))
        out.append((p[0] + d * (n[0][0] + n[1][0]), p[1] + d * (n[0][1] + n[1][1])))
    return out


class House(cds.House):
    """The helpers of cds.py, with this house's glass walls, stone, wood and rails."""

    def cell(self, name, k, ring, y=None, h=None, floor="qu_floor", wall="qu_panel", ceil="qu_tiles", lamps="always", skirting=None, **o):
        return super().cell(name, k, ring, y, h, floor, wall, ceil, lamps, skirting, **o)

    def hole(self, a, b, e, f, lo, hi, y0, y1, mat="qu_cream", more=(False, False)):
        return super().hole(a, b, e, f, lo, hi, y0, y1, mat, more)

    def join(self, a, b, y0, y1, only=None, mat="qu_panel"):
        return super().join(a, b, y0, y1, only, mat)

    def melt(self, hall, a, b, y0, y1, floor=None, sill=0.0):
        """The atrium's cell and the two halls round it are one space: nothing is left standing where their corners meet,
        neither the ends of walls nor their posts. floor: what fills the slits between the cells there. sill: the wall between
        the atrium and the two stays up to that height."""
        near = lambda p: min(self._to_line(p, ATRIUM[i - 1], ATRIUM[i]) for i in range(len(ATRIUM))) < 0.13
        for r in (a, b):
            for e, f, lo, hi in self.shared(hall, r):
                self.hole(hall, r, e, f, lo, hi, y0 + sill, y1, "qu_cream", (True, True))
        for e, f, lo, hi in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            ends = [near((p[0] + d[0] * t, p[1] + d[1] * t)) for t in (lo, hi)]
            self.hole(a, b, e, f, lo, hi, y0, y1, "qu_panel", ends)
        for r in (hall, a, b):                             # the few centimetres left at the ends of these walls and between the two halls
            for e in range(len(r.ring)):
                p, q, L, _, _ = r.edge(e)
                if not (near(p) and near(q)):
                    continue
                at = 0.0
                low = y0 + (0.0 if min((abs(o[2] - y0) for o in r.openings[e]), default=9) < 1e-3 else sill)       # the joint between the two halls, or a side of the atrium
                for o in sorted((o for o in r.openings[e] if abs(o[2] - low) < 1e-3), key=lambda o: o[0]) + [None]:
                    to = o[0] if o else L
                    if 1e-3 < to - at < 0.2:
                        r.openings[e].append((at, to, low, y1, r.openings[e][0][4]))
                    at = o[1] if o else L
        if floor:
            big = ring_off(ATRIUM, -G)
            for c, d in zip(ATRIUM, big):
                u0, u1, v0, v1 = *sorted((c[0], d[0])), *sorted((c[1], d[1]))
                face(hall.trim, floor, [Z((u0, v0), y0), Z((u1, v0), y0), Z((u1, v1), y0), Z((u0, v1), y0)], (0, 1, 0))
            for u, v in ((big[0][0], 22.0), (A1, 24.5)):
                face(hall.trim, floor, [Z((u, v), y0), Z((u + G, v), y0), Z((u + G, v + G), y0), Z((u, v + G), y0)], (0, 1, 0))

    @staticmethod
    def _to_line(p, a, b):
        L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
        t = max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2))
        return math.dist(p, (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))

    @staticmethod
    def block(m, mat, u0, v0, y0, u1, v1, y1, skip=""):
        m.box(mat, u0, y0, -v1, u1, y1, -v0, skip)

    def pane(self, o, step=1.3, solid=True, rail=True):
        """Glass in an opening: a light metal frame, a cross bar at the height of a door."""
        m, W, z, f = o.trim, o.w, -o.gap / 2, "qu_frame"
        y0, y1 = o.y0, o.y1
        for x0, a, x1, c in ((0, y0, W, y0 + 0.08), (0, y1 - 0.05, W, y1), (0, y0, 0.045, y1), (W - 0.045, y0, W, y1)):
            m.box(f, x0, a, z - 0.03, x1, c, z + 0.03)
        n = max(1, round(W / step))
        for k in range(1, n):
            m.box(f, W * k / n - 0.02, y0 + 0.08, z - 0.03, W * k / n + 0.02, y1 - 0.05, z + 0.03, "-y+y")
        if rail and y1 - y0 > 2.6:
            m.box(f, 0.045, y0 + 2.2, z - 0.029, W - 0.045, y0 + 2.25, z + 0.029, "-x+x")
        m.sheet("glass", (0.04, y0 + 0.05, z), (W - 0.04, y0 + 0.05, z), (W - 0.04, y1 - 0.04, z), (0.04, y1 - 0.04, z))
        if solid:
            self.I._fence(*[((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(o.pa, o.pb)], y0, y1, 0.03)

    def glass(self, a, b, lo, hi, y1, doors=(), step=1.3, h=2.2, edge=None):
        """A glass wall between two rooms from lo to hi along it, with glazed doors in it: [(at, w, leaves, into), ...]."""
        y0 = max(a.y, b.y)
        for e, f, s0, s1 in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            axis = 0 if abs(d[0]) > 0.5 else 1
            if edge is not None and axis != edge:
                continue
            t0, t1 = sorted(((x - p[axis]) / d[axis] for x in (lo, hi)))
            t0, t1 = max(t0, s0 + 0.02), min(t1, s1 - 0.02)
            if t1 - t0 < 0.3:
                continue
            t = t0
            for s, w, n, into in sorted(((at - p[axis]) / d[axis], w, n, into) for at, w, n, into in doors):
                if not t0 + w / 2 < s < t1 - w / 2:
                    continue
                if s - w / 2 - t > 0.2:
                    self.pane(self.hole(a, b, e, f, t, s - w / 2 - 0.05, y0, y1, "qu_frame"), step)
                o = self.cut("door", a, b, e, f, s - w / 2, s + w / 2, y0, y0 + h)
                self.I._case(o, "qu_frame", w=0.05)
                self.I._sill(o, b.o["floor"])
                self.I._leaves(o, "qu_frame", n, "left", into is a, 1.0, "auto", "glass")
                if y1 - y0 - h > 0.3:
                    self.pane(self.hole(a, b, e, f, s - w / 2, s + w / 2, y0 + h + 0.06, y1, "qu_frame"), 9, rail=False)
                t = s + w / 2 + 0.05
            if t1 - t > 0.2:
                self.pane(self.hole(a, b, e, f, t, t1, y0, y1, "qu_frame"), step)
            return
        raise ValueError(f"no wall for glass between {a.name} and {b.name} at {lo}-{hi}")

    def door(self, a, b, at, w=0.95, h=2.15, into=None, side=0.32, leaves=1, leaf="qu_wood_door"):
        """The school's room door: red-brown wood in a light metal frame, with a narrow window beside it (side 0: none)."""
        o = self.I.door(a, b, at=at, w=w, h=h, leaf=leaf, leaves=leaves, frame="qu_frame", style="flush" if side else "vision", into=into)
        if side:
            e, f = o.ea, o.eb
            t0, t1 = o.ta
            p, _, L, d, _ = a.edge(e)
            q, _, M, g, _ = b.edge(f)
            across = lambda t: (p[0] + d[0] * t - q[0]) * g[0] + (p[1] + d[1] * t - q[1]) * g[1]
            for s0, s1 in ((t1 + 0.12, t1 + 0.12 + side), (t0 - 0.12 - side, t0 - 0.12)):
                if 0.05 < s0 and s1 < L - 0.05 and all(0.05 < across(t) < M - 0.05 for t in (s0, s1)) and all(x[1] < s0 - 0.02 or x[0] > s1 + 0.02 for x in a.openings[e] if x[4] is not o):
                    self.pane(self.hole(a, b, e, f, s0, s1, max(a.y, b.y), max(a.y, b.y) + h, "qu_frame"), 9)
                    break
        return o

    def words(self, r, wall, at, y, text, h=0.16, w=3.0, mat="qu_ink", off=0.0):
        """Letters on a wall. The file's grid is 3 mm wide in a house of this length: what lies on something keeps 6 mm off it."""
        with self.I.on_wall(r, wall, at) as m:
            self.I._letters(m, text, 0, y, off, w, h, 0.009, mat=mat)

    @staticmethod
    def side(r, c, axis=0):
        """The longest wall of a room that lies at u = c (axis 1: at v = c), as an edge number."""
        return max((e for e in range(len(r.ring)) if all(abs(p[axis] - c) < 0.02 for p in r.edge(e)[:2])), key=lambda e: r.edge(e)[2])

    # ---- what runs along walls -------------------------------------------------------------------

    def strip(self, r, y0, y1, mat, out=0.02, walls=None, top=True, lo=None, hi=None, y=None):
        """A band y0..y1 above the floor along the walls, `out` before them, left out at every opening. walls: edge numbers."""
        base = r.y if y is None else y
        for e in range(len(r.ring)) if walls is None else walls:
            a, b, L, d, n = r.edge(e)
            P = lambda t, h, z: (a[0] + d[0] * t + n[0] * z, h, -(a[1] + d[1] * t + n[1] * z))
            holes = [(o[0] - 0.08, o[1] + 0.08, o[2] - 0.02, o[3] + 0.08) for o in r.openings[e]]
            for t0, t1, q0, q1 in holes_out(lo or 0, L if hi is None else hi, base + y0, base + y1, holes):
                if t1 - t0 < 0.04 or q1 - q0 < min(0.015, (y1 - y0) * 0.9):
                    continue
                r.trim.quad(mat, P(t1, q0, out), P(t0, q0, out), P(t0, q1, out), P(t1, q1, out))
                if out > 0.012:
                    if top:
                        r.trim.quad(mat, P(t1, q1, out), P(t0, q1, out), P(t0, q1, 0), P(t1, q1, 0))
                    for t, s in ((t0, 1), (t1, -1)):
                        q = [P(t, q0, out), P(t, q0, 0), P(t, q1, 0), P(t, q1, out)]
                        r.trim.quad(mat, *(q if s > 0 else q[::-1]))

    def panels(self, r, y0, y1, step=2.4, at=(2.2,), walls=None, studs=True):
        """Cream wall panels: thin joints, and a small square stud where they cross."""
        for e in range(len(r.ring)) if walls is None else walls:
            a, b, L, d, n = r.edge(e)
            if L < 0.7:
                continue
            for h in at:
                self.strip(r, h - 0.008, h + 0.008, "qu_joint", 0.009, (e,), False)
            k = max(1, round(L / step))
            for i in range(1, k):
                t = L * i / k
                self.strip(r, y0, y1, "qu_joint", 0.009, (e,), False, t - 0.008, t + 0.008)
                if studs:
                    for h in at:
                        self.strip(r, h - 0.03, h + 0.03, "qu_dado", 0.012, (e,), False, t - 0.03, t + 0.03)

    def stone_walls(self, r, walls=None):
        """The first floor's walls: stone up to a moulding at 1.05 m, cream panels over it."""
        self.strip(r, 0, 1.0, "qu_dado", 0.03, walls), self.strip(r, 1.0, 1.07, "qu_plinth", 0.055, walls)
        self.panels(r, 1.07, r.h - 0.02, walls=walls)

    def wood_rail(self, r, walls=None):
        """The second floor's halls: a red-brown rail on the wall and a skirting."""
        self.strip(r, 0.86, 0.98, "qu_wood", 0.035, walls), self.strip(r, 0, 0.12, "qu_wood", 0.018, walls)
        for e in range(len(r.ring)) if walls is None else walls:           # a darker course of tiles along the wall
            a, b, L, d, n = r.edge(e)
            if L > 1.2:
                P = lambda t, z: (a[0] + d[0] * t + n[0] * z, r.y + 0.007, -(a[1] + d[1] * t + n[1] * z))
                r.trim.quad("qu_border", P(L - 0.3, 0.30), P(0.3, 0.30), P(0.3, 0.60), P(L - 0.3, 0.60))

    def lamps(self, r, us, vs, power=None, part="qu_lamp", y=None):
        for u in us:
            for v in vs:
                if r.holds((u, v)) and self.I._wall_gap(r, (u, v)) > 0.3 and not any(a < u < c and b < v < d for a, b, c, d in r.ceil_voids):
                    self.I.ceil_put(r, part, u, v)
                    if power:
                        self.I.light(r, u, v, r.h - 0.4, power)

    # ---- rails -----------------------------------------------------------------------------------

    def pipe_rail(self, m, a, b, ya, yb, h=1.0, n=4, solid=False, posts=1.3, wood=True):
        """Cream bars one over the other between posts, a red-brown wooden hand rail."""
        L = math.dist(a, b)
        if L < 0.1:
            return
        P = lambda t, y: (a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * t + y, -(a[1] + (b[1] - a[1]) * t))
        k = max(1, round(L / posts))
        for i in range(k + 1):
            m.rod("qu_cream", P(i / k, 0), P(i / k, h - 0.02), 0.026, 4)
        for i in range(n):
            y = 0.18 + (h - 0.34) * i / max(1, n - 1)
            m.rod("qu_cream", P(0, y), P(1, y), 0.016, 4)
        m.rod("qu_wood" if wood else "qu_cream", P(0, h), P(1, h), 0.035, 6, True)
        if solid:
            self.I._fence(a, b, ya - 0.2, ya + h) if abs(ya - yb) < 0.02 else self.I._ramp_fence(a, b, ya, yb)

    def barrier(self, r, a, b, y, rot, rooms=None):
        """A cord across the foot of a stair that goes on up, with a plate."""
        m = Mesh()
        for p in (a, b):
            m.rod("qu_steel", Z(p, y), Z(p, y + 1.0), 0.024, 6, True)
        for h in (0.5, 0.95):
            m.rod("qu_red", Z(a, y + h), Z(b, y + h), 0.018, 5)
        self.I._fence(a, b, y - 0.3, y + 1.1)
        self.I.stair_runs.append((m, rooms or (r,)))
        with self.I.frame(r, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, rot, y - r.y) as f:
            f.box("qu_white", -0.34, 0.60, 0.02, 0.34, 0.90, 0.035)
            self.I._letters(f, f"FLOORS {TOP + 1} - 6" if TOP < 5 else "FLOOR 6", 0, 0.80, 0.0, 0.56, 0.055, 0.044, mat="qu_ink"), self.I._letters(f, "CLOSED TODAY", 0, 0.69, 0.0, 0.56, 0.055, 0.044, mat="qu_red")

    def steps_up(self, m, u0, v0, u1, v1, y0, y1, n, up=1, slab=0.3):
        """A flight nobody walks on, along v: up 1 into the block, -1 towards the avenue."""
        L, k = v1 - v0, (y1 - y0) / n
        at = lambda s: v0 + s if up > 0 else v1 - s
        for i in range(n):
            a, b, y = at(L * i / n), at(L * (i + 1) / n), y0 + k * i
            face(m, "qu_plinth", [Z((u0, a), y), Z((u1, a), y), Z((u1, a), y + k), Z((u0, a), y + k)], (0, 0, up))
            face(m, "qu_plinth", [Z((u0, a), y + k), Z((u1, a), y + k), Z((u1, b), y + k), Z((u0, b), y + k)], (0, 1, 0))
        a, b = at(0), at(L)
        for u, s in ((u0, -1), (u1, 1)):
            face(m, "qu_cream", [Z((u, a), y0 - 0.02), Z((u, b), y1 - slab), Z((u, b), y1 + 0.06), Z((u, a), y0 + k + 0.06)], (s, 0, 0))
        face(m, "qu_cream", [Z((u0, a), y0 - 0.02), Z((u1, a), y0 - 0.02), Z((u1, b), y1 - slab), Z((u0, b), y1 - slab)], (0, -1, 0))


def build(I, b):
    from . import _questrom_atrium as atrium, _questrom_ground as ground, _questrom_rooms as rooms, _questrom_second as second, _questrom_third as third, _questrom_fourth as fourth, _questrom_fifth as fifth, _questrom_sixth as sixth
    for k, y in enumerate(LEVEL):
        I.floor(k, y, H2 if k else H1, str(k + 1))
    H = House(I, b)
    over = (third, fourth, fifth, sixth)                   # floors 3 to TOP; imported by name, as make_interiors.py looks there for what has changed
    rooms.windows(H)
    rooms.shell(H)
    ground.shell(H)
    for n, m in enumerate(over, 3):
        m.shell(H)
        y = LEVEL[n - 1]
        H.melt(H.r["atrium"], H.r[f"south gallery {n}"], H.r[f"north gallery {n}"], y, y + H2 - 0.01, sill=SILL)
    rooms.lifts(H)
    rooms.stairs(H)
    rooms.finishes(H)
    atrium.build(H)
    rooms.first(H)
    ground.build(H)
    second.build(H)
    for m in over:
        m.build(H)
