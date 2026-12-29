"""The arena's side to the avenue: the long curved lobby with its wall of pale wood, the glazed hall at either end with a grand stair up to
the concourse, the ticket hall in the south-east corner, lifts and washrooms behind the wood, the club room over the lobby, and the hall at the
height of the ice. Places: _arena_plan.py; what is READ and what ESTIMATE: refs/survey/arena-inside.md."""
import math

from . import _facade
from ._arena_bowl import put, slab, solid
from ._arena_kit import DARK, RED
from ._arena_plan import HALL, ICE, UP
from ._builder import rot_of
from ._mesh import Mesh

TAN, GREY = "#8a5a36", "#5a5e66"
O0, O1, EDGE = 1.9, 5.7, 7.4                               # the stair lies so far inside the corner's glass; the wood wall and the gallery's rail
FOOT, HEAD = -7.3, 2.4                                     # where along that glass it begins and where it reaches the concourse's height
OUT = 8.69                                                 # outside the concourse's outer wall


def cross_at(p, d, q, e):
    k = d[0] * e[1] - d[1] * e[0]
    s = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / k
    return (p[0] + d[0] * s, p[1] + d[1] * s)


class Corner:
    """One end of the lobby: places as (a, o): a metres along the avenue's glass from its middle, away from the lobby; o metres inside it."""

    def __init__(self, line, away):
        (self.p0, d) = line
        self.d = (d[0] * away, d[1] * away)
        self.n = (-d[1], d[0])

    def __call__(self, a, o):
        return (self.p0[0] + self.d[0] * a + self.n[0] * o, self.p0[1] + self.d[1] * a + self.n[1] * o)


class Lobby:
    def __init__(self, I, b, B, bowl, facet):
        self.I, self.b, self.B, self.bowl, self.facet = I, b, B, bowl, facet
        self.front()
        self.hall()
        self.corners()
        self.tickets()
        self.cores()
        self.landings()
        for c, low, high in ((self.E, self.hall_e, self.up_e), (self.W, self.hall_w, self.up_w)):
            self.grand_stair(c, low, high)
        self.club()
        self.below()
        self.fittings()

    # ---- the drawn front

    def front(self):
        """Lines 0.35 m behind the bow's nine bays and the glass of the two corner halls."""
        ws = [w for w in self.b.windows if w.y0 < 1 and w.v < 25]
        line = self.behind_pane
        bow = sorted([w for w in ws if 3 < w.w < 4.6], key=lambda w: w.u)
        L = [line(w) for w in bow]
        self.joint = [cross_at(*p, *q) for p, q in zip(L, L[1:])]        # between bay k and k + 1
        self.first, self.last = L[0], L[-1]
        glass = sorted([w for w in ws if w.w > 7], key=lambda w: w.u)
        self.west, self.east = [line(w) for w in glass[:2]], [line(w) for w in glass[2:]]       # each: the side street's (west: first), the avenue's
        self.W, self.E = Corner(self.west[1], -1), Corner(self.east[0], 1)
        self.bays = bow
        for w in [w for w in self.b.windows if w.y0 > 5 and w.v < 14 and w.w > 9]:            # the upper glass, where the hall ends and the landing begins
            self.split(w, [(HEAD if w.u > 45 else -HEAD, w.y0)])
        self.part_panes(glass + [bow[4]])

    def split(self, w, marks):
        b, d = self.b, (math.cos(math.radians(w.facing)), math.sin(math.radians(w.facing)))
        xs = [-w.w / 2] + [x for x, _ in marks] + [w.w / 2]
        for k, (a, z) in enumerate(zip(xs, xs[1:])):
            m = (a + z) / 2
            b.windows.append(_facade.Window(21000 + 10 * w.i + k, w.u + d[0] * m, w.v + d[1] * m, z - a - 0.14, w.y0, w.y1, w.facing, w.kind, w.storey))
        b.windows.remove(w)

    def part_panes(self, panes):
        """A door stands in the glass: the pane is cut beside and over it, for a wall can have only one hole at a place."""
        b = self.b
        for w in panes:
            f = math.radians(w.facing)
            d = (math.cos(f), math.sin(f))
            to = lambda p: (p[0] - w.u) * d[0] + (p[1] - w.v) * d[1]
            doors = sorted((to((q.u, q.v)) - q.w / 2 - 0.08, to((q.u, q.v)) + q.w / 2 + 0.08) for q in b.doors if abs(q.facing - w.facing) < 3 and math.dist((q.u, q.v), (w.u, w.v)) < w.w / 2)
            if not doors:
                continue
            x0, x1 = doors[0][0], doors[-1][1]
            parts = [(-w.w / 2, x0, w.y0), (x0, x1, 2.62), (x1, w.w / 2, w.y0)]
            at = HEAD if w.u > 45 else -HEAD
            if w.w > 9:                                      # and where the hall ends
                parts = [q for a, z, y in parts for q in (((a, at - 0.05, y), (at + 0.05, z, y)) if a < at < z else ((a, z, y),))]
            for k, (a, z, y0) in enumerate(parts):
                m = (a + z) / 2
                b.windows.append(_facade.Window(20000 + 10 * w.i + k, w.u + d[0] * m, w.v + d[1] * m, z - a - 0.06, y0, w.y1, w.facing, w.kind, w.storey))
            b.windows.remove(w)

    def on(self, l, axis, value):
        p, d = l
        t = (value - p[axis]) / d[axis]
        return (p[0] + d[0] * t, p[1] + d[1] * t)

    @staticmethod
    def behind_pane(w):
        """The line of the inner wall behind a pane: (a point, its direction)."""
        n = (math.sin(math.radians(w.facing)), -math.cos(math.radians(w.facing)))
        return ((w.u - n[0] * 0.35, w.v - n[1] * 0.35), (-n[1], n[0]))

    def lineof(self, k):
        return self.behind_pane(self.bays[k])

    def sill(self, u):
        """v of the lobby's front wall at u."""
        J = self.joint
        k = next((k for k in range(len(J) - 1) if J[k][0] <= u <= J[k + 1][0]), 0)
        return self.on(self.lineof(k + 1), 0, u)[1]

    def wall_at(self, r, p):
        from ._builder import seg_dist
        return min(range(len(r.ring)), key=lambda e: seg_dist(p, *r.edge(e)[:2]))

    # ---- the lobby

    LOOK = dict(floor_mat="arena_floor", ceil_mat="ceiling_white", skirting="steel_dark", lamps="always", use="lobby")

    def hall(self):
        I, J = self.I, self.joint
        self.L0, self.L1 = J[0][0], J[-1][0]
        W, E = self.W, self.E
        at_u = lambda c, u: c((u - c(0, EDGE)[0]) / c.d[0], EDGE)
        self.wood = wood = [at_u(W, self.L0 + 0.06), (33.6, 10.5), (38.6, 9.1), (44.0, 8.6), (50.0, 8.7), (56.0, 9.5), (61.6, 11.0), (66.9, 13.2), at_u(E, self.L1 - 0.06)]
        ring = []
        for k in range(1, 8):                                # two corners behind each pane: the outline cuts the corners between the bays
            p, d = self.lineof(k)
            ring += [(p[0] + d[0] * x, p[1] + d[1] * x) for x in ((-2.3, 2.3) if d[0] > 0 else (2.3, -2.3))]
        ring[0] = self.on(self.lineof(1), 0, self.L0 + 0.06)
        ring[-1] = self.on(self.lineof(7), 0, self.L1 - 0.06)
        n = len(ring)
        ring += wood[::-1]
        walls = {k: "arena_panel" for k in range(n, n + len(wood) - 1)}
        walls.update({k: "arena_stone" for k in range(n - 1)})
        r = self.r = I.room("lobby", 0, poly=ring, walls=walls, wall_mat="arena_white", h=4.86, **self.LOOK)
        up = lambda p, d: (p[0] + d[0], p[1] + d[1])
        for p, q in zip(wood, wood[1:]):                      # the wood in large squares between strips of steel, a foot of steel under it
            L = math.dist(p, q)
            d = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
            o = (d[1], -d[0])                                 # into the lobby
            P = lambda t, z=0.012: (p[0] + d[0] * t + o[0] * z, p[1] + d[1] * t + o[1] * z)
            put(r, "stainless", [(*P(0), 0.02), (*P(L), 0.02), (*P(L), 0.3), (*P(0), 0.3)], (*o, 0))
            for y in (1.42, 2.54, 3.66):
                put(r, "arena_joint", [(*P(0), y - 0.008), (*P(L), y - 0.008), (*P(L), y + 0.008), (*P(0), y + 0.008)], (*o, 0))
            m = round(L / 1.45)
            for k in range(m):
                t = L * k / m
                put(r, "arena_joint", [(*P(t), 0.3), (*P(t + 0.016), 0.3), (*P(t + 0.016), 4.84), (*P(t), 4.84)], (*o, 0))
        # the lower ceiling of grey metal along the windows, its lit edge in a long bow
        inner = []
        for k in range(1, 8):
            p, d = self.lineof(k)
            for x in (-2.95, 2.95):
                inner.append(((p[0] + d[0] * x, p[1] + d[1] * x), (p[0] + d[0] * x * 0.94 - d[1] * 4.3, p[1] + d[1] * x * 0.94 + d[0] * 4.3)))
        inner = inner[1:-1]
        inner = [(self.on(self.lineof(1), 0, self.L0 + 0.1), (self.L0 + 0.1, inner[0][1][1] + 0.35))] + inner + [(self.on(self.lineof(7), 0, self.L1 - 0.1), (self.L1 - 0.1, inner[-1][1][1] + 0.35))]
        y = 4.42
        for (a, c), (b_, d) in zip(inner, inner[1:]):
            put(r, "arena_metal", [(*a, y), (*b_, y), (*d, y), (*c, y)], (0, 0, -1))
            t = (d[1] - c[1], c[0] - d[0])
            s = 1 if t[1] > 0 else -1
            put(r, "arena_glow", [(*c, y), (*d, y), (*d, 4.6), (*c, 4.6)], (t[0] * s, t[1] * s, 0))
            put(r, "arena_white", [(*c, 4.6), (*d, 4.6), (*d, 4.86), (*c, 4.86)], (t[0] * s, t[1] * s, 0))
        # a dark bow in the pale floor, and grey and red fields between the mats
        for p, q in zip(wood, wood[1:]):
            L = math.dist(p, q)
            o = ((q[1] - p[1]) / L, -(q[0] - p[0]) / L)
            put(r, "arena_grey", [(*up(p, (o[0] * 1.7, o[1] * 1.7)), 0.004), (*up(q, (o[0] * 1.7, o[1] * 1.7)), 0.004), (*up(q, (o[0] * 2.05, o[1] * 2.05)), 0.004), (*up(p, (o[0] * 2.05, o[1] * 2.05)), 0.004)], (0, 0, 1))
        for k in range(1, 8):
            p, d = self.lineof(k)
            n_ = (-d[1], d[0])
            P = lambda x, z: (p[0] + d[0] * x + n_[0] * z, p[1] + d[1] * x + n_[1] * z, 0.008)
            for z0, z1, mat, x0, x1 in ((2.1, 3.5, "arena_rubber", -2.9, 2.9), (4.4, 5.8, "arena_rubber", -2.7, 2.7), (3.6, 4.3, "arena_floor_red", -0.7, 0.7)):
                if k in (1, 7):
                    x0, x1 = max(x0, -2.2), min(x1, 2.2)
                put(r, mat, [P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)], (0, 0, 1))

    # ---- the two glazed halls and what lies beyond the stair

    def corners(self):
        I, W, E = self.I, self.W, self.E
        look = {**self.LOOK, "wall_mat": "arena_white", "h": 8.18}
        wood = self.wood
        g = 0.06
        u = self.L1 + 0.06
        end = (u, E((u - E(0, EDGE)[0]) / E.d[0], EDGE)[1])
        ring = [end, (u, self.on(self.last, 0, u)[1]), self.on(self.last, 0, 77.35), (77.35, 11.0), self.on(self.east[0], 0, 77.9), E(HEAD - g, 0), E(HEAD - g, EDGE)]
        self.hall_e = I.room("east hall", 0, poly=ring, walls={0: "arena_white"}, **look)
        u = self.L0 - 0.06
        end = (u, W((u - W(0, EDGE)[0]) / W.d[0], EDGE)[1])
        ring = [end, W(HEAD - g, EDGE), W(HEAD - g, 0), self.on(self.west[1], 0, 23.1), (23.75, 7.2), self.on(self.first, 0, 23.75), (u, self.on(self.first, 0, u)[1])]
        self.hall_w = I.room("west hall", 0, poly=ring, **look)
        for r in (self.hall_w, self.hall_e):
            I.opening(r, self.r, w=None, h=4.7, frame=None)
        # beyond the stair, behind glass: tickets in the east, a side entrance in the west
        corner = cross_at(*self.east[1], *self.east[0])
        self.hall_t = I.room("ticket hall", 0, poly=[E(HEAD + g, 0), corner, self.on(self.east[1], 1, 24.4), (86.5, 26.8), self.on((E(HEAD + g, 0), E.n), 1, 26.8)], wall_mat="arena_white", h=4.86, **self.LOOK)
        corner = cross_at(*self.west[0], *self.west[1])
        self.hall_s = I.room("west entrance", 0, poly=[W(HEAD + g, 0), corner, self.on(self.west[0], 1, 19.6), (13.0, 21.95), self.on((W(HEAD + g, 0), W.n), 1, 21.95)], wall_mat="arena_white", h=4.86, **self.LOOK)
        for c, hall, far in ((E, self.hall_e, self.hall_t), (W, self.hall_w, self.hall_s)):
            v = lambda o: c(HEAD, o)[1]
            I.opening(hall, far, at=v(2.85), w=5.1, h=4.2, frame="arena_frame")
            I.door(hall, far, at=v(6.45), w=1.5, h=2.3, leaf="arena_frame", leaves=2, glazed=0.9, frame="arena_frame", into=far)
            self.pane(hall, c(HEAD, 0.32), c(HEAD, 5.38), 0, 4.18, 4, 5)
        for d in self.b.doors:
            if d.v < 25 and d.glazed:
                I.entry(self.room_of(d), d)
        for r, c, s in ((self.hall_e, E, 1), (self.hall_w, W, -1)):      # the wood goes on beside the stair, up to the gallery's edge
            for a in [HEAD - 0.1 - 1.5 * k for k in range(7)]:
                p, q = c(a, EDGE - 0.012), c(a - 0.02, EDGE - 0.012)
                put(r, "arena_joint", [(*p, 0.3), (*q, 0.3), (*q, 4.7), (*p, 4.7)], (-c.n[0], -c.n[1], 0))
            p, q = c(HEAD - 0.08, EDGE - 0.006), c(-7.35, EDGE - 0.006)
            for y0, y1, mat in ((0.0, 0.3, "stainless"), (0.3, 4.72, "arena_panel")):
                for x0, x1 in self.beside(c, a0=-7.35, a1=HEAD - 0.08) if y0 < 2 else ():
                    p, q = c(x0, EDGE - 0.006), c(x1, EDGE - 0.006)
                    put(r, mat, [(*p, y0), (*q, y0), (*q, y1), (*p, y1)], (-c.n[0], -c.n[1], 0))
            p, q = c(DOOR - 0.72, EDGE - 0.006), c(DOOR + 0.72, EDGE - 0.006)
            put(r, "arena_panel", [(*p, 2.42), (*q, 2.42), (*q, 4.72), (*p, 4.72)], (-c.n[0], -c.n[1], 0))

    def beside(self, c, a0, a1):
        return ((a0, DOOR - 0.72), (DOOR + 0.72, a1))

    def room_of(self, d):
        for c, near, far in ((self.E, self.hall_e, self.hall_t), (self.W, self.hall_w, self.hall_s)):
            if math.dist((d.u, d.v), c(0, 0)) < 12:
                a = (d.u - c.p0[0]) * c.d[0] + (d.v - c.p0[1]) * c.d[1]
                return near if a < HEAD - 0.5 else far
        return self.r

    def pane(self, r, p, q, y0, y1, n, m):
        """A fixed glass wall from p to q: n fields wide, m high, white bars."""
        L = math.dist(p, q)
        d = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
        o = (-d[1], d[0])
        for s in (1, -1):
            put(r, "arena_glass", [(*p, y0), (*q, y0), (*q, y1), (*p, y1)], (o[0] * s, o[1] * s, 0))
        at = lambda t, z: (p[0] + d[0] * t + o[0] * z, p[1] + d[1] * t + o[1] * z)
        for k in range(n + 1):
            slab(r, "arena_frame", at(max(0, L * k / n - 0.04), -0.05), at(min(L, L * k / n + 0.04), -0.05), y0, y1, 0.1)
        for k in range(m + 1):
            y = y0 + (y1 - y0) * k / m
            slab(r, "arena_frame", at(0, -0.04), at(L, -0.04), max(y0, y - 0.03), min(y1, y + 0.03), 0.08)
        solid(self.I, [at(0, -0.06), at(L, -0.06), at(L, 0.06), at(0, 0.06)], y0, y1)

    def tickets(self):
        """Eight windows under a long board, the counter under them red; behind them the office."""
        I, r = self.I, self.hall_t
        lo = min(p[0] for p in r.ring if abs(p[1] - 26.8) < 0.01)
        o = self.office = I.room("ticket office", 0, poly=[(lo + 0.3, 26.92), (86.4, 26.92), (86.3, 30.2), (lo + 0.3, 30.2)], h=3.0, floor_mat="carpet_grey", wall_mat="paint_white", lamps="always", windows=False, use="office")
        n = 8
        a, z = lo + 1.9, 85.9
        step = (z - a) / n
        self.windows = [a + step * (k + 0.5) for k in range(n)]
        for u in self.windows:
            I.opening(r, o, at=u, w=0.78, h=1.25, y=1.05, frame="steel_dark")
            for s in (1, -1):
                put(r, "arena_glass", [(u - 0.39, 26.86, 1.26), (u + 0.39, 26.86, 1.26), (u + 0.39, 26.86, 2.3), (u - 0.39, 26.86, 2.3)], (0, s, 0))
            I.put(o, "chair_task", u, 28.0, 0, tint=GREY)
            I.put(o, "computer_set", u, 27.3, 180, y=0.98, loose=True)
            put(r, "stainless", [(u - 0.45, 26.5, 1.012), (u + 0.45, 26.5, 1.012), (u + 0.45, 26.8, 1.012), (u - 0.45, 26.8, 1.012)], (0, 0, 1))
        slab(r, "arena_band", (a - 0.1, 26.52), (z + 0.1, 26.52), 0.12, 1.0, 0.28, "arena_white")
        slab(r, "steel_dark", (a - 0.1, 26.56), (z + 0.1, 26.56), 0.0, 0.12, 0.24)
        solid(I, [(a - 0.1, 26.5), (z + 0.1, 26.5), (z + 0.1, 26.8), (a - 0.1, 26.8)], 0, 1.1)
        slab(o, "laminate_white", (a, 27.0), (z, 27.0), 0.93, 0.98, 0.6)
        with I.on_wall(r, self.wall_at(r, ((a + z) / 2, 26.8)), (a + z) / 2) as m:
            w = (z - a) / 2
            m.box("arena_black", -w, 2.45, 0, w, 3.75, 0.1, "-z")
            for k in range(3):
                x = -w + 0.06 + k * (2 * w - 0.12) / 3
                m.quad("arena_screen_red", (x, 2.51, 0.105), (x + (2 * w - 0.12) / 3, 2.51, 0.105), (x + (2 * w - 0.12) / 3, 3.69, 0.105), (x, 3.69, 0.105))
            I._letters(m, "TICKETS", 0, 2.86, 0.106, 2.5, 0.46, 0.004, mat="arena_white")
        for u in (a + 2, z - 2):
            I.ceil_put(o, "troffer", u, 28.4)
        I.door(r, o, at=lo + 1.0, leaf="arena_maple", state="shut", style="flush", frame="steel_dark")

    # ---- lifts, washrooms, the stair down

    def cores(self):
        I, E, W = self.I, self.E, self.W
        look = dict(floor_mat="arena_floor", wall_mat="arena_white", skirting="steel_dark", lamps="always", windows=False, use="corridor", h=4.0)
        q = EDGE + 0.12
        k = self.on((E(HEAD - 0.06, 0), E.n), 1, 26.4)
        self.core_e = I.room("lifts east", 0, poly=[(72.02, 26.4), (72.02, 17.0), E((72.5 - E(0, q)[0]) / E.d[0], q), E(HEAD - 0.06, q), k], **look)
        k = self.on((W(HEAD - 0.06, 0), W.n), 1, 22.0)
        self.core_w = I.room("lifts west", 0, poly=[(28.08, 22.0), k, W(HEAD - 0.06, q), W((28.08 - W(0, q)[0]) / W.d[0], q)], **look)
        for c, hall, core in ((E, self.hall_e, self.core_e), (W, self.hall_w, self.core_w)):
            I.opening(hall, core, at=c(DOOR, EDGE)[0], w=1.4, h=2.4, frame="arena_frame")
        self.washroom("washroom east 1", (64.4, 21.42, 71.9, 26.4), self.core_e, 22.3, "right", "WOMEN", True)
        self.washroom("washroom east 2", (71.5, 26.52, 76.7, 31.0), self.core_e, 72.9, "front", "MEN", False)
        self.washroom("washroom west 1", (21.9, 22.12, 25.2, 27.4), self.core_w, 22.75, "front", "MEN", False)
        self.washroom("washroom west 2", (25.32, 22.12, 30.6, 27.4), self.core_w, 26.2, "front", "WOMEN", True)

    def washroom(self, name, rect, hall, at, side, sign, women):
        """A washroom with an anteroom: the way in, a screen wall so that nobody looks in, basins, then the stalls."""
        I = self.I
        r = I.room(name, 0, rect=rect, h=2.7, floor_mat="arena_tile", wall_mat="tile_white", skirting=None, lamps="always", windows=False, use="washroom")
        u0, v0, u1, v1 = rect
        I.door(hall, r, at=at, w=0.95, leaf="door_wood", into=r)
        if side == "front":
            I.sign(hall, self.wall_at(hall, (at, v0)), at + 1.05, 1.55, 0.7, 0.2, sign)
            n = int((u1 - u0 - 0.2) / 0.92)
            for j in range(n):
                I.wall_put(r, "wc_stall_end" if j == 0 else "wc_stall", "back", u1 - 0.56 - 0.92 * j, tint=GREY)
            I.item(r, (at + 0.72, v0, 0, at + 0.82, v0 + 1.5, 2.1), "tile_white")
            I.wall_put(r, "basins_row", "right", v0 + 1.35)
            I.wall_put(r, "hand_dryer", "left", v0 + 2.4)
        else:
            I.sign(hall, self.wall_at(hall, (u1, at)), at + 1.05, 1.55, 0.7, 0.2, sign)
            n = int((v1 - v0 - 0.2) / 0.92)
            for j in range(n):
                I.wall_put(r, "wc_stall_end" if j == 0 else "wc_stall", "left", v1 - 0.56 - 0.92 * j, tint=GREY)
            I.item(r, (u1 - 1.7, v0 + 1.6, 0, u1, v0 + 1.7, 2.1), "tile_white")
            I.wall_put(r, "basins_row", "back", u0 + 3.4)
            I.wall_put(r, "hand_dryer", "back", u0 + 5.8)
        for t in (0.3, 0.7):
            I.ceil_put(r, "troffer", u0 + (u1 - u0) * (0.5 if side == "front" else t), v0 + (v1 - v0) * (t if side == "front" else 0.5))
        return r

    # ---- up on the concourse's level

    def landings(self):
        """Round the head of each stair: glass on two sides, a gallery with high tables over the wood wall, wide open to the concourse."""
        I, B, E, W = self.I, self.B, self.E, self.W
        look = dict(y=UP, h=3.08, floor_mat="arena_floor", wall_mat="arena_white", skirting="steel_dark", lamps="always", use="concourse")
        g, q = 0.06, EDGE + 0.06
        lo, hi = B.span(14, OUT)
        side = self.east[1]
        ring = [E(HEAD + g, 0), cross_at(*side, *self.east[0]), self.on(side, 1, 24.4), (86.3, 30.0), B.at(14, hi - 0.2, OUT), B.at(14, lo, OUT), (72.02, B.at(13, B.span(13, OUT)[1] - 0.6, OUT)[1] - 0.12),
                (72.02, 17.0), E((72.5 - E(0, q)[0]) / E.d[0], q), E(HEAD + g, q)]
        self.up_e = I.room("landing east", 1, poly=ring, walls={5: "arena_lime", 6: "arena_lime"}, **look)
        I.opening(self.up_e, self.facet[14], at=B.along(14, (lo + hi) / 2 + 0.6, OUT), w=9.4, h=2.75, frame="arena_grey")
        lo, hi = B.span(10, OUT)
        side = self.west[0]
        ring = [W(HEAD + g, 0), W(HEAD + g, q), W((28.08 - W(0, q)[0]) / W.d[0], q), (28.08, B.at(11, B.span(11, OUT)[0] + 2.6, OUT)[1] - 0.12), B.at(10, hi, OUT), B.at(10, lo + 0.2, OUT), (13.1, 28.0), self.on(side, 1, 19.6),
                cross_at(*side, *self.west[1])]
        self.up_w = I.room("landing west", 1, poly=ring, **look)
        I.opening(self.up_w, self.facet[10], at=B.along(10, (lo + hi) / 2 - 0.6, OUT), w=9.4, h=2.75, frame="arena_grey")
        for c, low, high in ((E, self.hall_e, self.up_e), (W, self.hall_w, self.up_w)):
            I.opening(low, high, at=c(HEAD, 3.7)[1], w=7.2, h=2.98, y=UP, frame=None)
            I.opening(low, high, at=c(-2.3, EDGE)[0], w=8.7, h=2.98, y=UP, frame=None)
            self.guard(high, [c(-7.0, q + 0.03), c(HEAD + g + 0.03, q + 0.03), c(HEAD + g + 0.03, O1 + 0.05)], UP)
            self.guard(high, [c(HEAD + g + 0.03, O0 - 0.05), c(HEAD + g + 0.03, 0.05)], UP)
            for a in [-6.0 + 1.9 * k for k in range(4)]:
                p = c(a, q + 0.62)
                turn = rot_of(c.n)
                I.put(high, "un_table_bar", *p, turn, tint="#c79a62", loose=True)
                for s in (-0.6, 0.6):
                    I.put(high, "un_stool_back", *c(a + s, q + 0.62), rot_of((c.d[0] * (-1 if s > 0 else 1), c.d[1] * (-1 if s > 0 else 1))), tint=DARK, loose=True)
        # painted pictures of nobody in particular on the gallery's wall, and a figure of a player of old on each landing
        for r, u in ((self.up_e, 72.02), (self.up_w, 28.08)):
            side_ = "left" if r is self.up_e else "right"
            for k, v in enumerate((22.2, 23.7) if side_ == "left" else (17.4, 19.0)):
                I.wall_put(r, "picture_portrait", self.wall_at(r, (u, v)), v, y=0.1, tint=RED if k % 2 else TAN)
        self.figure(self.up_e, E(4.9, 6.0), rot_of((-E.d[0], -E.d[1])))
        self.figure(self.up_w, W(4.7, 6.2), rot_of((-W.d[0], -W.d[1])), bust=True)

    def figure(self, r, at, rot, bust=False):
        """A bronze: somebody in a long coat with an arm up, or only the head and shoulders on a wooden plinth. No name."""
        I = self.I
        with I.frame(r, *at, rot) as m:
            b = "arena_bronze"
            if bust:
                m.box("arena_panel", -0.3, 0, -0.3, 0.3, 1.05, 0.3, "-y")
                m.box(b, -0.2, 1.05, -0.14, 0.2, 1.12, 0.14), m.rod(b, (0, 1.12, 0), (0, 1.42, 0), 0.2, 8, True), m.rod(b, (-0.24, 1.42, 0), (0.24, 1.42, 0), 0.1, 8, True), m.rod(b, (0, 1.42, 0), (0, 1.64, 0), 0.07, 6, True), m.rod(b, (0, 1.6, 0.01), (0, 1.86, 0.01), 0.115, 8, True)
            else:
                m.box("arena_grey", -0.55, 0, -0.55, 0.55, 0.32, 0.55, "-y")
                for x in (-0.13, 0.13):
                    m.rod(b, (x * 1.3, 0.32, 0), (x, 1.2, 0), 0.095, 8, True), m.box(b, x * 1.3 - 0.07, 0.32, -0.05, x * 1.3 + 0.07, 0.42, 0.22)
                m.rod(b, (0, 0.95, 0), (0, 1.25, 0), 0.2, 8, True), m.rod(b, (0, 1.2, 0), (0, 1.72, 0), 0.235, 8, True), m.rod(b, (-0.24, 1.7, 0), (0.24, 1.7, 0), 0.1, 8, True)
                m.rod(b, (0, 1.7, 0), (0, 1.9, 0), 0.065, 6, True), m.rod(b, (0, 1.86, 0.01), (0, 2.1, 0.01), 0.105, 8, True)
                for q in (((-0.3, 1.7, 0), (-0.38, 1.38, 0.04)), ((-0.38, 1.38, 0.04), (-0.3, 1.12, 0.18)), ((0.3, 1.7, 0), (0.44, 1.95, 0.14)), ((0.44, 1.95, 0.14), (0.4, 2.25, 0.3))):
                    m.rod(b, *q, 0.055, 6, True)
        w = 0.32 if bust else 0.56
        I.solid(r, (at[0] - w, at[1] - w, at[0] + w, at[1] + w), 0, 2.1)
        for k in range(4):                                   # four posts with a red rope round it
            a = [(at[0] + x, at[1] + y) for x, y in ((-0.95, -0.95), (0.95, -0.95), (0.95, 0.95), (-0.95, 0.95))]
            p, q = a[k], a[(k + 1) % 4]
            r.trim.rod("stainless", (p[0], r.y, -p[1]), (p[0], r.y + 0.95, -p[1]), 0.025, 5, True)
            m_ = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            r.trim.rod("arena_band", (p[0], r.y + 0.9, -p[1]), (m_[0], r.y + 0.68, -m_[1]), 0.02, 4), r.trim.rod("arena_band", (m_[0], r.y + 0.68, -m_[1]), (q[0], r.y + 0.9, -q[1]), 0.02, 4)

    def guard(self, r, pts, y, h=1.05):
        """A glass guard rail with a wooden handrail along pts."""
        for p, q in zip(pts, pts[1:]):
            L = math.dist(p, q)
            o = (-(q[1] - p[1]) / L, (q[0] - p[0]) / L)
            for s in (1, -1):
                put(r, "arena_glass", [(*p, y + 0.02), (*q, y + 0.02), (*q, y + h - 0.05), (*p, y + h - 0.05)], (o[0] * s, o[1] * s, 0))
            r.trim.rod("arena_maple", (p[0], y + h, -p[1]), (q[0], y + h, -q[1]), 0.035, 6, True)
            ring = slab(r, "stainless", p, q, y, y + 0.03, 0.03)
            n = max(1, round(L / 1.4))
            for k in range(n + 1):
                t = min(max(k / n, 0.02 / L), 1 - 0.02 / L)
                x = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
                r.trim.rod("stainless", (x[0], y, -x[1]), (x[0], y + h, -x[1]), 0.018, 4)
            solid(self.I, ring, y, y + h)

    def grand_stair(self, c, low, high):
        """Two flights in one line, 3.8 m wide, a rail in the middle, glass on both sides."""
        I = self.I
        n, rise, going = 15, UP / 30, 0.285
        S = lambda s, t: c(FOOT + s, O0 + t)
        w = O1 - O0
        L = HEAD + 0.06 - FOOT
        f = n * going
        m = Mesh()
        treads, side = I.mat("arena_stair"), I.mat("arena_white")
        for s, y in ((0.0, 0.0), (L - f, UP / 2)):
            I._flight(m, S, (s, 0, s + f, w), (1, 0), y, rise, n, going, treads, "closed" if y == 0 else "open", 0.0, None, None, high, last=y > 0, side=side)
            q, y0, y1, d, kind = I.walks.pop()                 # one walk on each side of the rail in the middle
            half = lambda a, b: tuple((a[i] + b[i]) / 2 for i in (0, 1))
            for r_ in ([q[0], q[1], half(q[1], q[2]), half(q[0], q[3])], [half(q[0], q[3]), half(q[1], q[2]), q[2], q[3]]):
                I.walks.append((r_, y0, y1, d, kind))
        q = [S(f, 0), S(L - f, 0), S(L - f, w), S(f, w)]
        I._block(m, q, UP / 2 - 0.2, UP / 2, side, r_=low, top=treads)
        I.walks.append((q, UP / 2, UP / 2, None, "platform"))
        I.solids.append((q if self.ccw(q) else q[::-1], UP / 2 - 0.2, UP / 2, "stair"))
        I.stair_runs.append((m, (low, high)))
        y_at = lambda s: 0.0 if s <= 0 else rise * (s / going + 1) if s < f else UP / 2 if s <= L - f else min(UP, UP / 2 + rise * ((s - L + f) / going + 1))
        for t in (0.0, w):
            o = 0.03 if t == 0 else -0.03
            for s0, s1 in ((0.05, f), (f, L - f), (L - f, L - 0.05)):
                y0, y1 = max(rise, y_at(s0)), y_at(s1 - 0.01)
                if s0 == f:
                    y0 = y1 = UP / 2
                p, q_ = S(s0, t + o), S(s1, t + o)
                out = c.n
                for e in (1, -1):
                    put(low, "arena_glass", [(*p, y0 + 0.05), (*q_, y1 + 0.05), (*q_, y1 + 0.98), (*p, y0 + 0.98)], (out[0] * e, out[1] * e, 0))
                low.trim.rod("arena_maple", (p[0], y0 + 1.0, -p[1]), (q_[0], y1 + 1.0, -q_[1]), 0.035, 6, True)
                low.trim.rod("stainless", (S(s0, t + 2.5 * o)[0], y0 + 0.86, -S(s0, t + 2.5 * o)[1]), (S(s1, t + 2.5 * o)[0], y1 + 0.86, -S(s1, t + 2.5 * o)[1]), 0.02, 5, True)
                k = 6 if s0 != f else 1
                for j in range(k):                           # nobody walks through it, on either side
                    a, b = s0 + (s1 - s0) * j / k, s0 + (s1 - s0) * (j + 1) / k
                    ring = [S(a, t), S(b, t), S(b, t + 2 * o), S(a, t + 2 * o)]
                    ya, yb = y0 + (y1 - y0) * j / k, y0 + (y1 - y0) * (j + 1) / k
                    solid(I, ring, ya if s0 >= f else 0, yb + 0.95)
        for s0, s1 in ((0.1, f), (L - f + 0.1, L - 0.1)):     # the rail in the middle
            y0, y1 = y_at(s0), y_at(s1 - 0.01)
            p, q_ = S(s0, w / 2), S(s1, w / 2)
            low.trim.rod("stainless", (p[0], y0 + 0.92, -p[1]), (q_[0], y1 + 0.92, -q_[1]), 0.025, 6, True)
            for k in range(5):
                t = k / 4
                x = (p[0] + (q_[0] - p[0]) * t, p[1] + (q_[1] - p[1]) * t)
                y = y0 + (y1 - y0) * t
                low.trim.rod("stainless", (x[0], y - 0.1, -x[1]), (x[0], y + 0.92, -x[1]), 0.02, 5)
            for j in range(6):
                a, b = s0 + (s1 - s0) * j / 6, s0 + (s1 - s0) * (j + 1) / 6
                ya, yb = y0 + (y1 - y0) * j / 6, y0 + (y1 - y0) * (j + 1) / 6
                solid(I, [S(a, w / 2 - 0.03), S(b, w / 2 - 0.03), S(b, w / 2 + 0.03), S(a, w / 2 + 0.03)], ya, yb + 0.9)
        for s in (1.0, L - 1.2):                               # light from the high ceiling
            pass

    @staticmethod
    def ccw(q):
        from ._builder import area
        return area(q) > 0

    # ---- the club room over the lobby

    def club(self):
        """5,600 square feet over the lobby: seven tall windows with their blinds down, a wall of wood, high tables, a bar at each end."""
        I, B, J = self.I, self.B, self.joint
        o = 12.55
        u0, u1 = 30.24, 69.86
        ring = []
        for k in range(1, 8):
            p, d = self.lineof(k)
            ring += [(p[0] + d[0] * x - d[1] * 0.55, p[1] + d[1] * x + d[0] * 0.55) for x in ((-2.2, 2.2) if d[0] > 0 else (2.2, -2.2))]
        ring[0], ring[-1] = (u0, ring[1][1] + 0.9), (u1, ring[-2][1] + 1.0)
        n = len(ring)
        line = lambda i: (B.at(i, B.mid(i) if i % 4 else 0, o), (B.at(i, 1, o)[0] - B.at(i, 0, o)[0], B.at(i, 1, o)[1] - B.at(i, 0, o)[1]))
        ring += [self.on(line(13), 0, u1), B.at(12, B.span(12, o)[1], o), B.at(12, B.span(12, o)[0], o), self.on(line(11), 0, u0)]
        r = self.club_r = I.room("club room", 1, poly=ring, walls={n: "arena_panel", n + 1: "arena_panel", n + 2: "arena_panel"}, y=UP, h=5.8, floor_mat="arena_carpet", wall_mat="arena_white", skirting="trim_dark",
                                 lamps="always", windows=False, use="lounge")
        v = self.club_v = I.room("club entrance", 1, poly=B.quad(12, -2.4, 2.4, OUT, o - 0.12), y=UP, h=2.9, floor_mat="arena_rubber", wall_mat="arena_block", ceil_mat="arena_panel", skirting="arena_panel", lamps="always", windows=False, use="corridor")
        I.opening(self.facet[12], v, at=B.along(12, 0, OUT), w=4.4, h=2.7, frame="arena_panel")
        I.door(v, r, at=B.along(12, 0, o), w=1.9, h=2.35, leaf="arena_panel", leaves=2, glazed=0.85, frame="arena_panel", into=r)
        with I.frame(v, *B.at(12, -2.38, 10.6), B.look(12) - 90) as m:
            I._letters(m, "CLUB ROOM", 0, 1.6, 0.004, 1.5, 0.17, 0.004, mat="steel_dark")
        for k in range(1, 8):                                 # the windows as one sees them from inside: pale blinds behind white bars
            p, d = self.lineof(k)
            u = p[0]
            if not u0 + 2 < u < u1 - 2:
                continue
            i_ = (-d[1], d[0])
            P = lambda x, z: (p[0] + d[0] * x + i_[0] * z, p[1] + d[1] * x + i_[1] * z)
            put(r, "arena_blind", [(*P(-2.0, 0.57), 6.3), (*P(2.0, 0.57), 6.3), (*P(2.0, 0.57), 10.75), (*P(-2.0, 0.57), 10.75)], (*i_, 0))
            for x in (-2.0, -1.45, 0, 1.45, 2.0):
                slab(r, "arena_frame", P(x - 0.05, 0.58), P(x + 0.05, 0.58), 6.3, 10.75, 0.05)
            for y in (6.3, 7.3, 8.3, 9.3, 10.3):
                slab(r, "arena_frame", P(-2.0, 0.58), P(2.0, 0.58), y - 0.04, y + 0.04, 0.05)
        wood = ring[n:n + 4]                                  # joints in the wood
        for p, q in zip(wood, wood[1:]):
            L = math.dist(p, q)
            d = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
            c = (d[1], -d[0]) if d[0] > 0 else (-d[1], d[0])
            P = lambda t: (p[0] + d[0] * t + c[0] * 0.012, p[1] + d[1] * t + c[1] * 0.012)
            for y in (UP + 1.6, UP + 3.0, UP + 4.4) if L > 14 or True else ():
                for a, z in ((0, L),) if y > UP + 2.5 or L < 14 else ((0, L / 2 - 1.1), (L / 2 + 1.1, L)):
                    put(r, "arena_joint", [(*P(a), y - 0.01), (*P(z), y - 0.01), (*P(z), y + 0.01), (*P(a), y + 0.01)], (*c, 0))
        # a bar at each end, its back in red
        for u, s in ((u0, 1), (u1, -1)):
            v0 = 5.2 if s > 0 else 6.6
            x = lambda t: u + s * t
            a, b_ = (x(1.55), v0), (x(1.55), v0 + 5.4)
            lo, hi = sorted((x(1.5), x(2.05)))
            I.item(r, (lo, v0, 0, hi, v0 + 5.4, 1.02), "arena_panel")
            I.item(r, (lo - 0.05, v0 - 0.05, 1.02, hi + 0.05, v0 + 5.45, 1.07), "arena_ink")
            lo, hi = sorted((x(0.02), x(0.5)))
            I.item(r, (lo, v0, 0, hi, v0 + 5.4, 0.95), "arena_ink")
            with I.on_wall(r, "left" if s > 0 else "right", v0 + 2.7) as m:
                m.box("arena_band", -2.7, 1.15, 0, 2.7, 2.5, 0.03, "-z"), m.box("arena_black", -0.75, 2.75, 0, 0.75, 3.6, 0.06, "-z")
                m.quad("arena_screen", (-0.7, 2.8, 0.065), (0.7, 2.8, 0.065), (0.7, 3.55, 0.065), (-0.7, 3.55, 0.065))
            for k in range(3):
                I.put(r, "un_stool_back", x(2.5), v0 + 1.2 + 1.5 * k, 270 if s > 0 else 90, tint=DARK, loose=True)
        rng = 0
        for u in [35.6 + 3.3 * k for k in range(10)]:
            for row in range(3):
                v_ = self.sill(u) + 2.3 + 3.0 * row
                if row == 2 and 48 < u < 54:                 # the way in
                    continue
                turn = (rng * 37) % 90
                rng += 1
                I.put(r, "un_table_bar", u, v_, 0, tint="#c79a62", loose=True)
                for k in range(3 if row != 1 else 4):
                    a = math.radians(turn + (120 if row != 1 else 90) * k)
                    I.put(r, "un_stool_back", u + math.sin(a) * 0.68, v_ - math.cos(a) * 0.68, (math.degrees(a) + 180) % 360, tint="#b98a55", loose=True)
        for u in [34 + 4.4 * k for k in range(9)]:
            for d in (3.0, 8.0):
                v_ = self.sill(min(max(u, u0 + 0.2), u1 - 0.2)) + d
                I.ceil_put(r, "strip_light_long", u, v_, 0)
                I.light(r, u, v_, 4.4, 2.0)

    # ---- the hall at the height of the ice

    def below(self):
        I, B = self.I, self.B
        lo14, hi14 = B.span(14, 0.12)
        a, b_ = B.at(14, lo14 + 0.1, 0.12), B.at(14, hi14, 0.12)
        c = B.at(15, B.span(15, 0.12)[0] + 5.0, 0.12)
        r = self.low = I.room("ice level hall", -1, poly=[(72.02, 17.0), (76.4, 17.0), (76.4, 28.4), (84.6, 28.4), (84.6, 43.6), (c[0] + 0.4, 43.6), c, b_, a, (a[0] + 0.6, 28.4), (72.02, 28.4)], y=ICE, h=3.6, floor_mat="concrete_polished",
                              wall_mat="arena_block", skirting="steel_dark", lamps="always", windows=False, use="corridor")
        I.stair(r, self.core_e, (74.0, 19.6, 75.6, 25.9), up="front", mat="arena_aisle", rail="steel", side="steel_dark")
        I.opening(self.bowl.r, r, at=B.along(14, B.mid(14), 0), w=4.1, h=3.4, frame="steel_dark")
        self.washroom_low("washroom low 1", (84.72, 29.0, 88.4, 34.0), 29.9, "WOMEN")
        self.washroom_low("washroom low 2", (84.72, 34.12, 88.0, 39.2), 35.0, "MEN")
        # lifts: a pair in the south-east from the ice up to the concourse, one in the south-west from the lobby up
        for k, v in enumerate((17.15, 19.25)):
            I.lift((70.0, v, 71.9, v + 1.9), [(-1, r, "left"), (0, self.core_e, "left"), (1, self.up_e, "left")], name="AB"[k])
        I.lift((28.2, 14.35, 30.1, 16.25), [(0, self.core_w, "right"), (1, self.up_w, "right")], name="C")
        I.shut_door(r, "back", w=1.8, h=2.1, leaf="door_steel", frame="steel_dark", style="flush")
        for u, v in ((69.6, 31.4), (77, 31.4), (82, 31.4), (78, 36.5), (82.4, 36.5), (81, 41.5), (73, 24), (74.4, 18)):
            I.ceil_put(r, "strip_light_long", u, v)
        I.put(r, "bench_wood", 80.4, 43.2, 0, tint=TAN, loose=True)
        with I.on_wall(r, self.wall_at(r, (80.5, 28.4)), 80.5) as m:
            m.box("arena_band", -3.6, 1.0, 0.001, 3.6, 1.5, 0.004, "-z")
            m.box("steel_dark", -3.6, 1.5, 0.001, 3.6, 1.6, 0.004, "-z")

    def washroom_low(self, name, rect, at, sign):
        I = self.I
        r = I.room(name, -1, rect=rect, y=ICE, h=2.7, floor_mat="arena_tile", wall_mat="tile_white", skirting=None, lamps="always", windows=False, use="washroom")
        u0, v0, u1, v1 = rect
        I.door(self.low, r, at=at, w=0.95, leaf="door_wood", into=r)
        I.sign(self.low, self.wall_at(self.low, (84.6, at)), at + 1.05, 1.55, 0.7, 0.2, sign)
        for k in range(3):
            I.wall_put(r, "wc_stall_end" if k == 0 else "wc_stall", "right", v0 + 1.4 + 0.92 * k, tint=GREY)
        I.wall_put(r, "basins_row", "back", u0 + 1.1)
        I.ceil_put(r, "troffer", (u0 + u1) / 2, (v0 + v1) / 2)

    # ---- lamps, mats, bins, pictures

    def fittings(self):
        I, W, E, r = self.I, self.W, self.E, self.r
        for u in [32 + 4.0 * k for k in range(10)]:
            v = self.sill(u)
            for d, y, p in ((2.2, 4.42, 1.5), (7.0, 4.86, 1.5)):
                if v + d < 13.0:
                    I.ceil_put(r, "downlight", u, v + d, drop=4.86 - y)
                    I.light(r, u, v + d, y - 0.25, p)
        for c, hall, far, high, core in ((E, self.hall_e, self.hall_t, self.up_e, self.core_e), (W, self.hall_w, self.hall_s, self.up_w, self.core_w)):
            for a in (-6.0, -2.0, 1.0):
                for o in (2.0, 5.6):
                    I.ceil_put(hall, "downlight", *c(a, o))
                    I.light(hall, *c(a, o), 5.4, 3.0)
            for a, o in ((3.9, 2.0), (3.9, 6.0), (4.0, 9.5)):
                for q, y in ((far, 4.4), (high, 2.9)):
                    I.ceil_put(q, "downlight", *c(a, o))
                    I.light(q, *c(a, o), y, 1.8)
            for a in (-5.0, -1.5, 1.6):
                I.ceil_put(high, "downlight", *c(a, 9.2))
                I.light(high, *c(a, 9.2), 2.9, 1.5)
            for a in (-4.4, -0.6):
                I.ceil_put(core, "downlight", *c(a, 9.0))
                I.light(core, *c(a, 9.0), 3.7, 1.3)
            a = c(-6.6, 0.7)
        for d in self.b.doors:                               # mats behind the doors
            if d.v < 25 and d.glazed:
                f = math.radians(d.facing)
                n = (-math.sin(f), math.cos(f))
                room = self.room_of(d)
                w = d.w / 2 + 0.1
                c = lambda s, t: (d.u + n[0] * s - n[1] * t, d.v + n[1] * s + n[0] * t, 0.011)
                put(room, "arena_rubber", [c(0.62, -w), c(0.62, w), c(1.9, w), c(1.9, -w)], (0, 0, 1))
        for u in (35.9, 42.0, 54.2, 60.2, 66.0):
            I.put(r, "bin_recycling", u, self.sill(u) + 0.75, 180)
        # on the wood: a board with moving pictures on each side of the middle, framed plaques of brushed metal between them
        for k, mat in ((1, "arena_screen_red"), (5, "arena_screen_red")):
            p, q = self.wood[k], self.wood[k + 1]
            with I.on_wall(r, self.wall_at(r, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)), (p[0] + q[0]) / 2) as m:
                m.box("arena_black", -1.3, 1.5, 0.012, 1.3, 3.2, 0.09, "-z")
                m.quad(mat, (-1.25, 1.55, 0.095), (1.25, 1.55, 0.095), (1.25, 3.15, 0.095), (-1.25, 3.15, 0.095))
                I._letters(m, "WELCOME", 0, 2.35, 0.096, 1.9, 0.28, 0.004, mat="arena_white")
                m.quad("arena_white", (-0.95, 2.1, 0.098), (0.95, 2.1, 0.098), (0.95, 2.16, 0.098), (-0.95, 2.16, 0.098))
        for k, w, h in ((2, 0.62, 0.62), (3, 0.95, 1.05), (4, 0.62, 0.62)):
            p, q = self.wood[k], self.wood[k + 1]
            with I.on_wall(r, self.wall_at(r, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)), (p[0] + q[0]) / 2) as m:
                m.box("arena_maple", -w - 0.08, 2.0 - h, 0.012, w + 0.08, 2.0 + h, 0.05, "-z")
                m.quad("stainless", (-w, 2.08 - h, 0.052), (w, 2.08 - h, 0.052), (w, 1.92 + h, 0.052), (-w, 1.92 + h, 0.052))
                for j in range(4):
                    y = 2.0 - h * 0.7 + j * h * 0.4
                    m.quad("steel_dark", (-w * 0.6, y, 0.054), (w * 0.6, y, 0.054), (w * 0.6, y + 0.025, 0.054), (-w * 0.6, y + 0.025, 0.054))
        for u, v in ((14.0, 18.4), (14.0, 20.4)):
            I.put(self.hall_s, "bench_wood", u + 0.4, v, 90, tint=TAN, loose=True)
        I.shut_door(self.hall_s, "back", at=16.0, w=1.8, h=2.1, leaf="door_steel", frame="steel_dark", style="flush")
        I.ceil_put(self.hall_e, "exit_ceiling", *E(-7.6, 1.6), 0, drop=4.6)


DOOR = -1.4                                                 # the doorway through the wood to the lifts, along the corner's glass
