"""I: what an area's build(I, b) draws a building's inside with. The contract is docs/plan-interiors.md.

Plan coordinates (u to the right along the front, v into the building, y up). Faces are kept in model
space, X = u, Y = y, Z = -v, which src/interiors.js turns and moves into the world.
"""
import contextlib
import math

from . import _doors, _facade
from ._mesh import Mesh, convex

FACES = {"front": (0, 1), "back": (0, -1), "left": (1, 0), "right": (-1, 0)}      # a wall's inward normal
UP = {"back": (0, 1), "front": (0, -1), "right": (1, 0), "left": (-1, 0)}         # a direction on the plan
REACH = 0.9              # m: walls of two rooms at most this far apart can have an opening through them
WINDOW_REACH = 1.35      # m from an outer room's wall to the pane outside (bays and bows stand forward)
PERSON = 0.27            # m: radius of somebody indoors
CASE = 0.075             # m: width of a door case
POST = CASE + 0.03         # m: wall that stays between a front door's hole and the glass beside it
DIM, DIM_LOW = 0.09, 0.25     # glass to floor: a room with less is lit by day too; and one below the street, whose windows look into a pit
OUTDOORS, NEXT = -1, -2       # what is behind an opening without a second room: the street, or the building next door
LINK_REACH = 1.6         # m from a room's wall to the line where it meets the next building


class PlanError(Exception):
    pass


def rot_of(n):
    """The rot that faces along n."""
    return math.degrees(math.atan2(n[0], -n[1])) % 360


def holes_out(x0, x1, y0, y1, holes):
    """The rectangle without the holes [(x0, x1, y0, y1)], as rectangles: strips as high as they go."""
    xs = sorted({x0, x1, *(min(max(h[i], x0), x1) for h in holes for i in (0, 1))})
    out = []
    for a, b in zip(xs, xs[1:]):
        if b - a < 1e-6:
            continue
        y = y0
        spans = []
        for h in sorted((h for h in holes if h[0] < (a + b) / 2 < h[1]), key=lambda h: h[2]):
            if h[2] > y + 1e-6:
                spans.append((y, h[2]))
            y = max(y, h[3])
        if y < y1 - 1e-6:
            spans.append((y, y1))
        if out and out[-1][1] == a and out[-1][2] == spans:
            out[-1] = (out[-1][0], b, spans)
        else:
            out.append((a, b, spans))
    return [(a, b, p, q) for a, b, spans in out for p, q in spans]


def clip(poly, a, b, c):
    """The part of a convex polygon where a*u + b*v <= c."""
    out = []
    for i in range(len(poly)):
        p, q = poly[i - 1], poly[i]
        dp, dq = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if dp <= 1e-9 and dq <= 1e-9:
            out.append(q)
        elif dp <= 1e-9 or dq <= 1e-9:
            t = dp / (dp - dq)
            m = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
            out += [m, q] if dq <= 1e-9 else [m]
    out = [p for i, p in enumerate(out) if math.dist(p, out[i - 1]) > 1e-6]
    return out if len(out) > 2 and abs(area(out)) > 1e-6 else []


def without(polys, rect):
    """Convex polygons without a rectangle."""
    u0, v0, u1, v1 = rect
    out = []
    for p in polys:
        out += [clip(p, 1, 0, u0), clip(p, -1, 0, -u1)]
        m = clip(clip(p, -1, 0, -u0), 1, 0, u1)
        if m:
            out += [clip(m, 0, 1, v0), clip(m, 0, -1, -v1)]
    return [p for p in out if p]


def area(r):
    return sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r))) / 2


def rect_ring(r):
    u0, v0, u1, v1 = r
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def arch_curve(kind, w, y, rise, n=6):
    """The edge of an arch over a hole w wide that springs at height y: [(x, y), ...] from left to right."""
    h = w / 2
    if kind == "pointed":
        if rise < h - 1e-9:
            raise PlanError("a pointed arch rises at least half its width")
        R = (rise * rise + h * h) / (2 * h)
        t1 = math.acos((R - h) / R)
        left = [(R - R * math.cos(t1 * k / n), y + R * math.sin(t1 * k / n)) for k in range(n + 1)]
        left[-1] = (h, y + rise)
        return left + [(w - a, b) for a, b in left[-2::-1]]
    if kind == "round":
        return [(h - h * math.cos(math.pi * k / (2 * n)), y + rise * math.sin(math.pi * k / (2 * n))) for k in range(2 * n + 1)]
    if kind == "segment":
        R = (h * h + rise * rise) / (2 * rise)
        a = math.asin(min(1.0, h / R))
        return [(h + R * math.sin(a * (k / n - 1)), y + rise - R + R * math.cos(a * (k / n - 1))) for k in range(2 * n + 1)]
    raise PlanError(f"arch kind {kind!r}")


def band(m, mat, pts, w, z0, z1, closed=False):
    """A flat moulding of width w along the outside of a line [(x, y), ...] that runs clockwise round a
    hole (up its left side, over, down its right), standing from z0 out to z1."""
    n = len(pts)
    out = []
    for i in range(n):
        a = pts[i - 1] if i or closed else pts[0]
        b = pts[(i + 1) % n] if i < n - 1 or closed else pts[-1]
        d1 = _unit(pts[i][0] - a[0], pts[i][1] - a[1]) or _unit(b[0] - pts[i][0], b[1] - pts[i][1])
        d2 = _unit(b[0] - pts[i][0], b[1] - pts[i][1]) or d1
        nx, ny = -(d1[1] + d2[1]), d1[0] + d2[0]           # to the left of the way: away from the hole
        L = math.hypot(nx, ny) or 1.0
        c = max(0.35, (nx * -d1[1] + ny * d1[0]) / L)
        out.append((pts[i][0] + nx / L * w / c, pts[i][1] + ny / L * w / c))
    front = z1 > z0
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        p, q, r, s = pts[i], pts[j], out[j], out[i]
        for f in ([(*p, z1), (*q, z1), (*r, z1), (*s, z1)], [(*s, z1), (*r, z1), (*r, z0), (*s, z0)], [(*q, z1), (*p, z1), (*p, z0), (*q, z0)]):
            m.quad(mat, *(f if front else f[::-1]))


def _unit(x, y):
    k = math.hypot(x, y)
    return (x / k, y / k) if k > 1e-9 else None


class Room:
    def __init__(self, i, name, k, ring, y, h, o):
        self.i, self.name, self.k, self.y, self.h, self.o = i, name, k, y, h, o
        self.ring = ring
        self.openings = {e: [] for e in range(len(ring))}       # edge: [(t0, t1, y0, y1, opening)]
        self.floor_voids, self.ceil_voids = [], []
        self.mesh = Mesh(-1)          # I.mesh(room) and everything built in, plan coordinates
        self.trim = Mesh()            # skirtings and the like, model space
        self.shell = []               # (points, material, surface number or None)
        self.reached = False
        self.flat = False             # a room inside a flat, whatever it is called (_residences.py)

    def __repr__(self):
        return f"<room {self.name!r} on {self.k}>"

    def edge(self, e):
        """a, b, length, direction, inward normal of wall e (from ring[e] to the next corner)."""
        a, b = self.ring[e], self.ring[(e + 1) % len(self.ring)]
        L = math.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        return a, b, L, d, (-d[1], d[0])

    @property
    def rect(self):
        us, vs = [p[0] for p in self.ring], [p[1] for p in self.ring]
        return min(us), min(vs), max(us), max(vs)

    @property
    def area(self):
        return area(self.ring)

    def holds(self, p):
        return _facade._inside(self.ring, p)


# guard rails: newels, balusters, hand rail, how they are drawn
RAILS = {"wood": ("trim_white", "trim_white", "oak_dark", "wood"), "oak": ("oak", "oak", "oak", "wood"), "dark": ("oak_dark", "oak_dark", "oak_dark", "wood"), "walnut": ("oak_dark", "trim_white", "oak_dark", "wood"),
         "iron": ("iron_black", "iron_black", "oak_dark", "iron"), "steel": ("steel", "steel", "steel", "steel"), "glass": ("steel", "glass", "steel", "glass")}


class Opening:
    """A hole through the wall between two rooms, or to the outside (b None). As seen from room a: pa
    the left and right end on a's wall, pb the same two on the other side."""

    def __init__(self, kind, a, ea, ta, b, eb, tb, y0, y1, pa, pb, n):
        self.kind, self.a, self.ea, self.ta, self.b, self.eb, self.tb = kind, a, ea, ta, b, eb, tb
        self.y0, self.y1, self.pa, self.pb, self.n = y0, y1, pa, pb, n
        self.gap = math.dist(pa[0], pb[0])
        self.w = math.dist(pa[0], pa[1])
        self.trim, self.leaves, self.state, self.swing, self.facade = Mesh(), [], "open", None, None
        self.made = {}                         # how its leaf and case were asked for, see Interior.close()
        self.link = None                       # the building an opening leads to, see Interior.link()
        self.light = 1.0                       # the share of the light a window's glass lets by
        self.turned = None                     # the way a front door faces, into the room: the wall may run a degree or two off it
        self.face, self.hole, self.cover, self.pad, self.lift = 0.0, None, 0.0, 0.0, 0.0       # a front door: how far its leaves stand out before the outer end, and its height outdoors

    def model(self, p):
        """From the opening's own frame (x right, y up, z towards room a) to model space."""
        ex = ((self.pa[1][0] - self.pa[0][0]) / self.w, (self.pa[1][1] - self.pa[0][1]) / self.w)
        u = self.pa[0][0] + ex[0] * p[0] + self.n[0] * p[2]
        v = self.pa[0][1] + ex[1] * p[0] + self.n[1] * p[2]
        return (u, p[1], -v)


IN_TURN = ("picture_landscape", "picture_abstract", "poster")      # parts that have a second and a third kind: _2, _3 (kit/clutter.py)

class Interior:
    """The `I` of build(I, b)."""

    def __init__(self, b, kit, mats):
        self.b, self.kit, self.mats = b, kit, mats
        self.floors, self.rooms, self.ports, self.placed = {}, [], [], []
        self.stairs, self.walks, self.solids, self.lamps, self.lifts, self.extra = [], [], [], [], [], []
        self.stair_runs = []          # (mesh, (rooms))
        self.fronts = {}              # the leaves of its front doors: {part: (KitPart, thickness)}, in the building's own file
        self.hand_rails = []          # along walls, for what hangs there: (a, b, height at a, at b)
        self.rails, self.ends = [], []        # guard rails, drawn by finish(); foot and head of every stair: (room, a, b, way in, what)
        self.voids, self.skipped, self.errors, self.warnings = [], {}, [], []
        self.window_as = {}           # window number: what I.window() said about it
        self.zones = []               # (ring, y0, y1, what): where no furniture may stand
        d = next((d for d in b.doors if d.main), None)
        self.y0 = d.y if d else 0.0
        self.k0 = min(range(len(b.storeys)), key=lambda i: abs(b.storeys[i] - self.y0))      # the storey of floor 0

    def error(self, text):
        self.errors.append(text)

    def mat(self, m):
        if m not in self.mats and not (isinstance(m, str) and m.startswith("#")):
            raise PlanError(f"no material {m!r}")
        return m

    # ---- floors and rooms ------------------------------------------------------------------------

    def floor(self, k, y=None, h=None, label=None):
        s, i = self.b.storeys, self.k0 + k
        if y is None:
            y = self.y0 if k == 0 else s[i] if 0 <= i < len(s) - 1 else None
            if y is None:
                raise PlanError(f"floor {k}: the facade has no such storey, give y=")
        if h is None:
            over = s[i + 1] if 0 <= i < len(s) - 1 else y + 3.0
            h = over - y - (0.35 if i + 2 < len(s) else 0.25)
        self.floors[k] = (y, h, label if label is not None else ("G" if k == 0 else str(k)))
        return y, h

    def room(self, name, k=0, rect=None, poly=None, floor_mat="oak_boards", wall_mat="paint_white", ceil_mat="ceiling_white", h=None, y=None,
             skirting="trim_white", crown=None, dado=None, lamps=None, use=None, windows=True, walls=None, window_trim="trim_white"):
        if k not in self.floors:
            self.floor(k)
        fy, fh, _ = self.floors[k]
        ring = [(float(u), float(v)) for u, v in (rect_ring(rect) if rect else poly)]
        ring = [p for i, p in enumerate(ring) if math.dist(p, ring[i - 1]) > 1e-4]
        if area(ring) < 0:
            ring.reverse()
        y = fy if y is None else y
        h = fy + fh - y if h is None else h
        if any(r.name == name for r in self.rooms):
            raise PlanError(f"two rooms are called {name!r}")
        o = dict(floor=self.mat(floor_mat), wall=self.mat(wall_mat), ceil=self.mat(ceil_mat) if ceil_mat else None, skirting=skirting, crown=crown, dado=dado,
                 lamps=lamps, use=use or name, windows=windows, walls=walls or {}, window_trim=window_trim)
        if lamps not in (None, "evening", "always"):
            raise PlanError(f"{name}: lamps is 'evening', 'always' or None")
        r = Room(len(self.rooms), name, k, ring, y, h, o)
        self.rooms.append(r)
        return r

    def round_void(self, low, high, at, radius, rail="iron", rail_h=1.05, n=None):
        """void() with a round hole: at (u, v) the middle, radius a number or (across, deep) for an oval; n sides."""
        ru, rv = (radius, radius) if isinstance(radius, (int, float)) else radius
        n = 4 * max(3, round((ru + rv) / 2 * math.pi * 2 / 0.7 / 4)) if n is None else 4 * max(2, round(n / 4))
        rect = self.void(low, high, (at[0] - ru, at[1] - rv, at[0] + ru, at[1] + rv), rail=None, edge=False)
        ring = [(at[0] + ru * math.cos(2 * math.pi * k / n), at[1] + rv * math.sin(2 * math.pi * k / n)) for k in range(n)]
        y0, y1 = low.y + low.h, high.y
        m, g = Mesh(), Mesh()
        for q in range(4):                                  # the four corners of the rectangle that stay floor
            c = (at[0] + ru * (1, -1, -1, 1)[q], at[1] + rv * (1, 1, -1, -1)[q])
            arc = [ring[(q * n // 4 + k) % n] for k in range(n // 4 + 1)]
            for a, b in zip(arc, arc[1:]):
                high.shell.append(([(p[0], y1, -p[1]) for p in (c, b, a)], high.o["floor"], 0))
                if low.o["ceil"]:
                    low.shell.append(([(p[0], y0, -p[1]) for p in (c, a, b)], low.o["ceil"], 1))
            self.walks.append(([c, *arc[::-1]], y1, y1, None, "platform"))
        for a, b in zip(ring, ring[1:] + ring[:1]):
            m.quad(low.o["ceil"] or high.o["ceil"] or "ceiling_white", (b[0], y0, -b[1]), (a[0], y0, -a[1]), (a[0], y1, -a[1]), (b[0], y1, -b[1]))
            if rail:
                self._rail(g, a, b, y1, y1, rail, rail_h)
                self._fence(a, b, y1 - 0.3, y1 + rail_h)
        self.stair_runs.append((m, (low, high)))
        if rail:
            self.stair_runs.append((g, (high, low)))
        return rect

    def void(self, low, high, rect, rail="iron", rail_h=1.05, open_sides=(), edge=True):
        """A hole in low's ceiling and high's floor, with a guard rail round it (left open where a stair goes on)."""
        rect = tuple(map(float, rect))
        low.ceil_voids.append(rect)
        high.floor_voids.append(rect)
        self.voids.append((low, high, rect))
        u0, v0, u1, v1 = rect
        y0, y1 = low.y + low.h, high.y
        m = Mesh()
        for (a, b) in (((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))):
            # the slab's edge, seen from inside the hole
            if edge:
                m.quad(low.o["ceil"] or high.o["ceil"] or "ceiling_white", (b[0], y0, -b[1]), (a[0], y0, -a[1]), (a[0], y1, -a[1]), (b[0], y1, -b[1]))
        self.stair_runs.append((m, (low, high)))
        if rail:
            for name, a, b in (("front", (u0, v0), (u1, v0)), ("right", (u1, v0), (u1, v1)), ("back", (u1, v1), (u0, v1)), ("left", (u0, v1), (u0, v0))):
                mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                if name in open_sides or self._wall_gap(high, mid) < 0.12:
                    continue
                self.rails.append((low, high, a, b, rail, rail_h))
        return rect

    def _open_rails(self):
        """The guard rails, open where a stair starts or ends (stairs above one another): (low, high, a, b, kind, h, d, [(from, to)])."""
        for low, high, a, b, kind, h in self.rails:
            L = math.dist(a, b)
            d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            on = lambda p: ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1], abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]))
            left = [(0.0, L)]
            for r, p, q, _, _ in self.ends:
                (s, x), (t, y) = on(p), on(q)
                if r is high and max(x, y) < 0.12:
                    s, t = min(s, t) - 0.02, max(s, t) + 0.02
                    left = [(u, v) for u0, v0 in left for u, v in ((u0, min(v0, s)), (max(u0, t), v0)) if v - u > 0.12]
            yield low, high, a, b, kind, h, d, left

    def rails_ahead(self, r):
        """[(ring, y0, y1, what)]: the guard rails finish() will draw in room r, for whoever furnishes it before."""
        out = []
        for _, high, a, _, _, h, d, left in self._open_rails():
            if high is r:
                n = (-d[1] * 0.05, d[0] * 0.05)
                for s, t in left:
                    p, q = [(a[0] + d[0] * k, a[1] + d[1] * k) for k in (s, t)]
                    out.append(([(p[0] - n[0], p[1] - n[1]), (q[0] - n[0], q[1] - n[1]), (q[0] + n[0], q[1] + n[1]), (p[0] + n[0], p[1] + n[1])], high.y - 0.3, high.y + h, "rail"))
        return out

    def finish(self):
        """After build(): the guard rails; numbers for the pieces that are left."""
        for i, p in enumerate(self.placed):
            p["i"] = i
        glass, by = {}, {}
        for o in self.ports:
            if o.kind == "window":
                glass[o.a] = glass.get(o.a, 0.0) + o.w * (o.y1 - o.y0) * o.light
            elif o.kind == "open" and o.b in self.rooms:
                by.setdefault(o.a, []).append(o.b)
                by.setdefault(o.b, []).append(o.a)
        for r in self.rooms:                                 # little daylight: the lamps are on by day too
            if r.o["lamps"] is None:
                some = glass.get(r, 0.0) + sum(glass.get(q, 0.0) for q in by.get(r, ())) / 3
                r.o["lamps"] = "evening" if some > (DIM_LOW if r.y < -0.5 else DIM) * abs(area(r.ring)) else "always"
        for low, high, a, b, kind, h, d, left in list(self._open_rails()):
            m = Mesh()
            for s, t in left:
                p, q = [(a[0] + d[0] * k, a[1] + d[1] * k) for k in (s, t)]
                self._rail(m, p, q, high.y, high.y, kind, h)
                self._fence(p, q, high.y - 0.3, high.y + h)
            if left:
                self.stair_runs.append((m, (high, low)))
        self.rails = []

    def _fence(self, a, b, y0, y1, t=0.04):
        d = math.dist(a, b)
        n = (-(b[1] - a[1]) / d * t, (b[0] - a[0]) / d * t)
        self.solids.append(([(a[0] - n[0], a[1] - n[1]), (b[0] - n[0], b[1] - n[1]), (b[0] + n[0], b[1] + n[1]), (a[0] + n[0], a[1] + n[1])], y0, y1, "rail"))

    @staticmethod
    def _wall_gap(room, p):
        return min(seg_dist(p, *room.edge(e)[:2]) for e in range(len(room.ring)))

    def _rail(self, m, a, b, ya, yb, kind, h=1.05):
        """A guard rail from a to b on the plan, its foot rising from ya to yb."""
        L = math.dist(a, b)
        if L < 0.05:
            return
        P = lambda t, y: (a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * t + y, -(a[1] + (b[1] - a[1]) * t))
        post, bar, top, kind = RAILS[kind] if isinstance(kind, str) else tuple(self.mat(c) for c in kind[:3]) + ("wood",)
        m.rod(top, P(0, h), P(1, h), 0.028, 6, True)
        if kind == "glass":
            n = max(1, round(L / 1.2))
            for k in range(n):
                p, q = (k + 0.03) / n, (k + 0.97) / n
                m.sheet("glass", P(p, 0.08), P(q, 0.08), P(q, h - 0.06), P(p, h - 0.06))
        else:
            n = max(1, round(L / (0.125 if kind != "steel" else 1.3)))
            for k in range(1, n):
                m.rod(bar, P(k / n, 0.0), P(k / n, h), 0.011 if kind == "iron" else 0.016, 4)
            if kind == "steel":
                for y in (0.25, 0.45, 0.65, 0.85):
                    m.rod(bar, P(0, y), P(1, y), 0.008, 4)
        for t in (0, 1):
            if kind == "wood":                            # a turned newel
                x, y, z = P(t, 0)
                m.lathe(post, x, z, [(0.05, y), (0.05, y + 0.24), (0.03, y + 0.31), (0.042, y + 0.55), (0.03, y + h - 0.2), (0.05, y + h - 0.13), (0.05, y + h + 0.05), (0.062, y + h + 0.07), (0.04, y + h + 0.11), (0.0, y + h + 0.15)], 6)
            else:
                m.rod(post, P(t, 0), P(t, h + 0.03), 0.02, 6, True)

    # ---- openings --------------------------------------------------------------------------------

    def _shared(self, r1, r2, at):
        """The place where walls of r1 and r2 run along each other: (e1, e2, lo, hi) on e1, gap. at: the plan's u or v there, or
        the place itself (u, v), where the two rooms meet at walls on opposite sides."""
        best = None
        for e1 in range(len(r1.ring)):
            a, b, L, d, n = r1.edge(e1)
            axis = 0 if abs(d[0]) >= abs(d[1]) else 1
            if isinstance(at, tuple):
                if abs((at[0] - a[0]) * n[0] + (at[1] - a[1]) * n[1]) > 0.5:
                    continue
                t_at = (at[0] - a[0]) * d[0] + (at[1] - a[1]) * d[1]
            else:
                t_at = None if at is None else (at - a[axis]) / d[axis]
            for e2 in range(len(r2.ring)):
                p, q, M, g, m = r2.edge(e2)
                if d[0] * g[0] + d[1] * g[1] > -0.999:
                    continue
                gap = -((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1])
                if not 0.0 <= gap <= REACH:
                    continue
                t = sorted((r[0] - a[0]) * d[0] + (r[1] - a[1]) * d[1] for r in (p, q))
                lo, hi = max(0.0, t[0]), min(L, t[1])
                if hi - lo < 0.3 or t_at is not None and not lo - 1e-6 <= t_at <= hi + 1e-6:
                    continue
                k = (hi - lo, -gap)
                if best is None or k > best[0]:
                    best = (k, e1, e2, lo, hi, gap, t_at)
        if not best:
            raise PlanError(f"{r1.name} and {r2.name} share no wall" + (f" at {at}" if at is not None else ""))
        return best[1:]

    def _cut(self, kind, r1, r2, at, w, h, y0=None):
        if w is None and at is not None:
            raise PlanError("w=None takes the whole shared wall: leave at out")
        e1, e2, lo, hi, gap, t = self._shared(r1, r2, at)
        if w is None:
            lo, hi = lo + 1e-3, hi - 1e-3
        else:
            t = (lo + hi) / 2 if t is None else t
            if t - w / 2 < lo - 1e-6 or t + w / 2 > hi + 1e-6:
                raise PlanError(f"{kind} {r1.name} - {r2.name} at {at if at is not None else 'the middle'}: {w} m do not fit, the rooms share {hi - lo:.2f} m of wall")
            lo, hi = t - w / 2, t + w / 2
        a, b, L, d, n = r1.edge(e1)
        c, _, _, g, _ = r2.edge(e2)
        y0 = max(r1.y, r2.y) if y0 is None else y0
        y1 = min(r1.y + r1.h, r2.y + r2.h) - 0.002 if h is None else y0 + h
        if y1 > min(r1.y + r1.h, r2.y + r2.h) + 1e-6:
            raise PlanError(f"{kind} {r1.name} - {r2.name}: higher than the ceiling")
        P = lambda t: (a[0] + d[0] * t, a[1] + d[1] * t)
        pa = (P(hi), P(lo))                       # from inside r1 the wall's far end is on the left
        m, turn = P((lo + hi) / 2), n[0] * g[1] - n[1] * g[0]
        gap = ((m[0] - c[0]) * g[1] - (m[1] - c[1]) * g[0]) / turn     # walls a little askew: as at the middle of the hole
        pb = tuple((p[0] - n[0] * gap, p[1] - n[1] * gap) for p in pa)
        tb = sorted((p[0] - c[0]) * g[0] + (p[1] - c[1]) * g[1] for p in pb)
        o = Opening(kind, r1, e1, (lo, hi), r2, e2, tuple(tb), y0, y1, pa, pb, n)
        self.ports.append(o)
        r1.openings[e1].append((lo, hi, y0, y1, o))
        r2.openings[e2].append((*tb, y0, y1, o))
        return o

    def _case(self, o, mat, sides=("a", "b"), w=CASE, d=0.018, foot=True, lining=None):
        """The lining of the hole and the case round it, on the walls it goes through."""
        m, W, g = o.trim, o.w, o.gap
        lin = lining or mat
        if g > 1e-3 and lining != "":                  # ("": it has one already)
            y0, y1 = o.y0, o.y1
            m.quad(lin, (0, y0, 0), (0, y0, -g), (0, y1, -g), (0, y1, 0))
            m.quad(lin, (W, y0, -g), (W, y0, 0), (W, y1, 0), (W, y1, -g))
            m.quad(lin, (0, y1, -g), (W, y1, -g), (W, y1, 0), (0, y1, 0))
        if not mat:
            return
        for s in sides:
            r = o.a if s == "a" else o.b
            z0, z1, skip = (0, d, "-z") if s == "a" else (-g - d, -g, "+z")
            m.box(mat, -w, o.y0, z0, 0, o.y1 + w, z1, skip)
            m.box(mat, W, o.y0, z0, W + w, o.y1 + w, z1, skip)
            m.box(mat, 0, o.y1, z0, W, o.y1 + w, z1, skip + "-x+x")

    def _sill(self, o, mat):
        if o.gap > 1e-3:
            o.trim.quad(mat, (0, o.y0, 0), (o.w, o.y0, 0), (o.w, o.y0, -o.gap), (0, o.y0, -o.gap))

    def opening(self, r1, r2, at=None, w=1.2, h=2.2, frame="trim_white", y=None):
        """y: the height of its sill above the pavement, where that is not the higher floor of the two: on to a
        platform, a tier or a gallery inside one of the rooms, or a hatch to look through."""
        o = self._cut("open", r1, r2, at, w, h, y)
        self._case(o, frame if w is not None else None, lining=frame or r1.o["wall"])
        o.made = dict(frame=frame)
        self._sill(o, r1.o["floor"])
        return o

    def door(self, r1, r2, at=None, w=0.86, h=2.05, leaf="door_panel", leaves=1, hinge="left", into=None, glazed=0.0, frame="trim_white", state="auto", style=None, y=None):
        """y: the height of its sill above the pavement where it leads on to a platform or a tier (see opening())."""
        if state not in ("auto", "open", "shut"):
            raise PlanError(f"door state {state!r}")
        o = self._cut("door", r1, r2, at, w, h, y)
        self._case(o, frame)
        self._sill(o, r2.o["floor"])
        o.made = dict(leaf=leaf, frame=frame, style=style)
        self._leaves(o, leaf, leaves, hinge, into is r1, glazed, state, style)
        return o

    def _leaves(self, o, leaf, leaves, hinge, to_a, glazed, state, style, plane=None):
        """Door leaves in the hole: placements of kit parts made to measure, that turn about a hinge."""
        o.state, W = state, o.w
        w = W / leaves
        z = (0.0 if to_a else -o.gap) if plane is None else plane
        style = style or ("glass" if glazed > 0.8 else "half" if glazed > 0.2 else "panel" if leaf in ("door_panel", "door_oak", "door_dark") else "flush")
        part = f"~leaf|{style}|{round((w - 0.006) * 1000)}|{round((o.y1 - o.y0 - 0.012) * 1000)}|{leaf}|{'bar' if style == 'glass' else 'knob' if style in ('panel', 'half') else 'lever'}"
        for k in range(leaves):
            left = hinge == "left" if leaves == 1 else k == 0
            hx = (0.003 if left else W - 0.003) if leaves == 1 else (0.003 if k == 0 else W - 0.003)
            # the leaf's part has its hinge at x = 0 and reaches to +x; a right-hand one is turned round
            o.leaves.append((part, hx, z, left, to_a, 1 if left != to_a else -1))
        swing = w + 0.05
        room = o.a if to_a else o.b
        if room is not None:
            n = o.n if to_a else (-o.n[0], -o.n[1])
            p = o.pa if to_a else o.pb
            self.zones.append(([p[0], p[1], (p[1][0] + n[0] * swing, p[1][1] + n[1] * swing), (p[0][0] + n[0] * swing, p[0][1] + n[1] * swing)], o.y0 + 0.02, o.y1, f"the swing of the door {o.a.name} - {o.b.name if o.b else 'street'}"))

    def shut_door(self, r, wall, at=None, w=0.86, h=2.05, leaf="door_panel", sign=None, frame="trim_white", style=None, glazed=0.0, y=None):
        """A closed door on a wall with nothing behind it; y: its sill, where it is not the room's own floor (a gallery)."""
        y = r.y if y is None else y
        e, t = self._on_wall(r, wall, at)
        a, b, L, d, n = r.edge(e)
        if t - w / 2 - CASE < 0 or t + w / 2 + CASE > L:
            raise PlanError(f"shut door in {r.name}: does not fit on that wall")
        P = lambda t: (a[0] + d[0] * t, a[1] + d[1] * t)
        pa = (P(t + w / 2), P(t - w / 2))
        o = Opening("shut", r, e, (t - w / 2, t + w / 2), None, None, None, y, y + h, pa, tuple((p[0] - n[0] * 0.05, p[1] - n[1] * 0.05) for p in pa), n)
        self.ports.append(o)
        r.openings[e].append((t - w / 2, t + w / 2, y, y + h, o))
        self._case(o, frame, ("a",))
        self._leaves(o, leaf, 1, "left", False, glazed, "shut", style)
        self.zones.pop() if o.b else None
        if sign:
            self._letters(o.trim, sign, w / 2, y + 1.55, 0.0, 0.16, 0.055, -0.04)
        return o

    def close(self, rooms):
        """Take rooms away again, with all that stands in them. A door from a room that stays into one of them becomes a shut
        door with nothing behind it, at the same place and of the same size. After build() and _windows(), before finish()."""
        gone = set(rooms)
        if not gone:
            return
        within = lambda ring, y0, y1: any(r.holds((sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))) and y0 < r.y + r.h and y1 > r.y - 0.01 for r in gone)
        for low, high, *_ in self.stairs:
            if (low in gone) != (high in gone):
                raise PlanError(f"close: the stair {low.name} - {high.name} leads into a room that is taken away")
        usual = next((o.made for o in self.ports if o.kind == "door" and o.made), {})
        ports = []
        for o in self.ports:
            if o.a not in gone and o.b not in gone:
                ports.append(o)
            elif o.b is not None and (o.a in gone) != (o.b in gone):
                r, e, (t0, t1) = (o.b, o.eb, o.tb) if o.a in gone else (o.a, o.ea, o.ta)
                a, _, _, d, n = r.edge(e)
                pa = tuple((a[0] + d[0] * t, a[1] + d[1] * t) for t in (t1, t0))
                q = Opening("shut", r, e, (t0, t1), None, None, None, o.y0, o.y1, pa, tuple((p[0] - n[0] * 0.05, p[1] - n[1] * 0.05) for p in pa), n)
                how = o.made if o.made.get("leaf") else {**usual, **o.made}
                self._case(q, how.get("frame") or "trim_white", ("a",))
                style = how.get("style")
                self._leaves(q, how.get("leaf") or "door_panel", 2 if t1 - t0 > 1.25 else 1, "left", False, 0.0, "shut", "panel" if style in ("half", "glass", "vision") else style)
                r.openings[e] = [(*x[:4], q) if x[4] is o else x for x in r.openings[e]]
                ports.append(q)
        self.ports = ports
        keep = [x[0] not in gone for x in self.extra]
        at = [sum(keep[:i]) for i in range(len(keep))]
        self.extra = [x for x, k in zip(self.extra, keep) if k]
        self.rooms = [r for r in self.rooms if r not in gone]
        for i, r in enumerate(self.rooms):
            r.i = i
            r.shell = [(p, m, ("x", at[k[1]]) if isinstance(k, tuple) else k) for p, m, k in r.shell]
        self.placed = [p for p in self.placed if p["room"] not in gone]
        self.lamps = [x for x in self.lamps if x[0] not in gone]
        self.solids = [x for x in self.solids if not within(*x[:3])]
        self.walks = [x for x in self.walks if not within(*x[:3])]
        self.stairs, self.ends, self.voids, self.rails = [[x for x in part if x[0] not in gone] for part in (self.stairs, self.ends, self.voids, self.rails)]
        self.stair_runs = [x for x in self.stair_runs if not any(r in gone for r in x[1])]

    def entry(self, r, door=0, wall=None, at=None, w=1.0, h=2.2, leaves=None, frame=None, glazed=None, leaf=None, style=None, y=None):
        """Room r is joined to a facade door: the way in from the street. y: the height of the landing one steps on to
        behind it, where that is a platform and not the room's floor. Its leaves and the lining of the hole are the outside's own
        (front-doors.json), whatever leaves, glazed, leaf and style say: those are for a door that the outside does not draw.
        frame: the case round it in the room (usually the outside's colour too)."""
        if wall is not None:
            e, t = self._on_wall(r, wall, at)
            a, b, L, d, n = r.edge(e)
            p = (a[0] + d[0] * t, a[1] + d[1] * t)
            k = self._outside(p, (-n[0], -n[1]))
            D = _facade.Door(-1, p[0] - n[0] * k, p[1] - n[1] * k, w, h, r.y, rot_of((-n[0], -n[1])), leaf or "#4a3a30", False, "made", 0.0, 0.0)
        else:
            D = door if isinstance(door, _facade.Door) else self.b.doors[door]
            if len(D.pairs()) > 1:                     # a post stands between them: two ways in
                return [self.entry(r, q, None, None, w, h, leaves, frame, glazed, leaf, style, y) for q in D.pairs()][0]
        F = D.front
        f = math.radians(D.facing)
        out = (math.sin(f), -math.cos(f))
        best = None
        for e in range(len(r.ring)):
            a, b, L, d, n = r.edge(e)
            if n[0] * out[0] + n[1] * out[1] > -0.97:
                continue
            gap = -((D.u - a[0]) * n[0] + (D.v - a[1]) * n[1])
            t = (D.u - a[0]) * d[0] + (D.v - a[1]) * d[1]
            if -0.1 < gap < 3.0 and -0.4 < t < L + 0.4 and (best is None or gap < best[0]):
                best = (gap, e, t)
        if not best:
            raise PlanError(f"entry: no wall of {r.name} is behind {D!r}")
        gap, e, t = best
        a, b, L, d, n = r.edge(e)
        real, gap = gap, max(gap, 0.06)
        W, true = min(D.w, L - 0.02), t
        t = min(max(t, W / 2 + 0.01), L - W / 2 - 0.01)
        y0, y1 = max(D.y, r.y), min(D.y + D.h, r.y + r.h - 0.02)
        on = r.y if y is None else y
        if abs(D.y - on) > 0.25:
            self.error(f"entry: the floor of {r.name} is {on - D.y:+.2f} m off the threshold")
        P = lambda t: (a[0] + d[0] * t, a[1] + d[1] * t)
        pa = (P(t + W / 2), P(t - W / 2))
        # a room whose wall ends beside the door, or does not run quite along the front, has the reveal run askew to where the door is
        k = 1 if -out[1] * d[0] + out[0] * d[1] > 0 else -1
        along, mid = (-out[1] * k, out[0] * k), (D.u - n[0] * (gap - real), D.v - n[1] * (gap - real))
        o = Opening("entry", r, e, (t - W / 2, t + W / 2), None, None, None, y0, y1, pa, tuple((p[0] - n[0] * gap, p[1] - n[1] * gap) for p in pa) if not F else tuple((mid[0] + along[0] * s, mid[1] + along[1] * s) for s in (D.w / 2, -D.w / 2)), n)
        o.gap, o.facade = gap, D
        self.ports.append(o)
        r.openings[e].append((t - W / 2, t + W / 2, y0, y1, o))
        if F:
            self._front(o, D, F, frame, t + W / 2 - true, out, gap - real)
            self._sill(o, r.o["floor"])
            return o
        frame = frame or "trim_dark"
        self._case(o, frame, ("a",), lining=frame)
        self._sill(o, r.o["floor"])
        nl = leaves or D.leaves or (2 if W > 1.3 else 1)
        gl = glazed if glazed is not None else 1.0 if D.glazed else 0.0
        self._leaves(o, leaf or D.leaf, nl, "right" if D.hand == "l" else "left", True, gl, "auto", style or D.look or (None if gl else "panel"), plane=-gap + 0.07)
        return o

    def _front(self, o, D, F, frame, mid, out, more):
        """The leaves of a front door as the outside draws them, and the hole lined up to their face in the colour of its frame.
        mid: where the door's middle is in the opening's own frame; out: the way the door faces; more: m that the hole ends farther out than it stands."""
        color, face, m = F["frame"] or "trim_dark", F["face"] / 1000 - more, o.trim
        self._case(o, frame or color, ("a",), lining="")
        p, q, t0, t1 = o.model((0, 0, 0)), o.model((1, 0, 0)), D.y, D.y + D.h
        ux, uz = q[0] - p[0], p[2] - q[2]                  # the frame's own x in the plan
        e = (-out[1], out[0]) if -out[1] * ux + out[0] * uz > 0 else (out[1], -out[0])
        at = lambda h: (mid + h * (e[0] * ux + e[1] * uz) + face * (out[0] * ux + out[1] * uz), -o.gap + h * (e[0] * o.n[0] + e[1] * o.n[1]) + face * (out[0] * o.n[0] + out[1] * o.n[1]))
        (x0, z0), (x1, z1) = at(-D.w / 2), at(D.w / 2)
        m.quad(color, (0, o.y0, 0), (x0, t0, z0), (x0, t1, z0), (0, o.y1, 0))
        m.quad(color, (x1, t0, z1), (o.w, o.y0, 0), (o.w, o.y1, 0), (x1, t1, z1))
        m.quad(color, (x0, t1, z0), (x1, t1, z1), (o.w, o.y1, 0), (0, o.y1, 0))
        arch = [(*at(-s / 1000), t0 + y / 1000) for s, y in F.get("arch") or ()]       # the hole's two corners beside the head of an arched leaf
        for (ax, az, ay), (bx, bz, by) in zip(arch, arch[1:]):
            q = [(ax, ay, az), (bx, by, bz), (bx, t1, bz), (ax, t1, az)]
            m.quad(color, *q), m.quad(color, *q[::-1])
        o.turned = (-out[0], -out[1])
        o.state, o.face, o.hole = "auto", face, (t0, t1)
        o.cover, o.pad, o.lift = (F.get(k, 0) / 1000 for k in ("cover", "pad", "lift"))
        for k, (part, s) in enumerate(F["leaves"]):
            leaf = F["parts"][part]
            name = f"~front|{leaf[0]}|{part}"
            full = f"{name}|{leaf[1]}"
            if full not in self.fronts:
                self.fronts[full] = _doors.front(full, leaf, F["mats"])
            left = leaf[1] == "R"                      # seen from inside
            o.leaves.append((name, *at(-s / 1000), left, True, 1 if not left else -1))
        swing = max(abs(F["parts"][p][2]) for p, _ in F["leaves"]) / 1000 + 0.05
        p, n = o.pa, o.n
        self.zones.append(([p[0], p[1], (p[1][0] + n[0] * swing, p[1][1] + n[1] * swing), (p[0][0] + n[0] * swing, p[0][1] + n[1] * swing)], o.y0 + 0.02, o.y1, f"the swing of the door {o.a.name} - street"))

    def _outside(self, p, n):
        """Metres from p along n to the drawn face of the building's outer wall."""
        best = None
        for v in self.b.volumes:
            r = v.ring
            for i in range(len(r)):
                a, b = r[i - 1], r[i]
                k = n[0] * (b[1] - a[1]) - n[1] * (b[0] - a[0])
                if abs(k) < 1e-9:
                    continue
                s = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / k
                t = ((a[0] - p[0]) * n[1] - (a[1] - p[1]) * n[0]) / k
                if s > -0.05 and 0 <= t <= 1 and (best is None or s > best):
                    best = s
        return (best or 0.0) + _facade.FACE

    def link(self, r, to, at, y=None, w=1.0, h=2.1, leaf="door_panel", leaves=1, hinge="left", glazed=0.0, frame="trim_white", state="auto", style=None):
        """A way from room r into the building `to`, which has one too at the same place: the walls of both end
        at the line between them, each has its own half of the hole and its own leaf, opening into its own room
        (leaf=None: a wide open hole). at: the middle of the hole on that line, on this plan; the other
        building takes the same place with I.there(). y: the height of the floor there, the room's when left out."""
        e, t, gap = None, 0, LINK_REACH
        for k in range(len(r.ring)):
            a, b, L, d, n = r.edge(k)
            g, s = -((at[0] - a[0]) * n[0] + (at[1] - a[1]) * n[1]), (at[0] - a[0]) * d[0] + (at[1] - a[1]) * d[1]
            if -0.01 <= g < gap and w / 2 - 0.01 <= s <= L - w / 2 + 0.01:
                e, t, gap = k, s, g
        if e is None:
            raise PlanError(f"link {r.name} - {to}: no wall of the room is within {LINK_REACH} m of {at[0]:.2f}, {at[1]:.2f} and wide enough")
        a, b, L, d, n = r.edge(e)
        gap = max(gap, 0.03)
        y0 = r.y if y is None else y
        y1 = y0 + h
        if y1 > r.y + r.h - 0.01:
            raise PlanError(f"link {r.name} - {to}: higher than the ceiling")
        P = lambda s: (a[0] + d[0] * s, a[1] + d[1] * s)
        pa = (P(t + w / 2), P(t - w / 2))
        o = Opening("door" if leaf else "open", r, e, (t - w / 2, t + w / 2), None, None, None, y0, y1, pa, tuple((p[0] - n[0] * gap, p[1] - n[1] * gap) for p in pa), n)
        o.link = to
        self.ports.append(o)
        r.openings[e].append((t - w / 2, t + w / 2, y0, y1, o))
        self._case(o, frame, ("a",), lining=frame or r.o["wall"])
        self._sill(o, r.o["floor"])
        if leaf:
            self._leaves(o, leaf, leaves, hinge, True, glazed, state, style)
        return o

    def there(self, b, u, v):
        """A place of another building's plan (b: its _facade.Facade) on this one's."""
        return self.b.local(*b.world(u, v))

    def even_windows(self, most=0.35):
        """Give the windows above one another the same place in every floor, so that like rooms are alike to the
        millimetre and are stored once. Call it when all floors are declared. The storeys of the facade's table and
        its rows of windows drift apart by a few centimetres a floor; what is off by more than `most` stays."""
        level = sorted((y, y + h, k) for k, (y, h, _) in self.floors.items())
        columns = []
        for w in self.b.windows:
            k = next((k for k, (a, z, _) in enumerate(level) if a - 0.2 < (w.y0 + w.y1) / 2 < z + 0.3), None)
            if k is None:
                continue
            c = next((c for c in columns if math.dist((c[0].u, c[0].v), (w.u, w.v)) < 0.25 and abs((c[0].facing - w.facing + 180) % 360 - 180) < 3 and abs(c[0].w - w.w) < 0.15), None)
            if c is None:
                columns.append([w])
            else:
                c.append(w)
            w.at = level[k][0]
        middle = lambda x: sorted(x)[len(x) // 2]
        for c in columns:
            if len(c) < 3:
                continue
            lo, hi, u, v, wide = (middle([f(w) for w in c]) for f in (lambda w: w.y0 - w.at, lambda w: w.y1 - w.at, lambda w: w.u, lambda w: w.v, lambda w: w.w))
            for w in c:
                if abs(w.y0 - w.at - lo) < most and abs(w.y1 - w.at - hi) < most:
                    w.y0, w.y1, w.u, w.v, w.w = w.at + lo, w.at + hi, u, v, wide

    def skip_window(self, i, why):
        self.skipped[i] = why

    def window(self, i, kind=None, light=1.0, arch=None, draw=None, size=None):
        """How facade window i looks from inside. kind: as windows= of a room. light: the share of the
        daylight its glass lets by. arch: (kind, rise) of the head, see arch(). draw(m, o): draws the
        frame and the glass itself, in the opening's frame (x 0..o.w to the right, y up, z 0 on the
        room's wall and -o.gap at the pane). size: (w, y0, y1) of the hole instead of the facade's own
        (which gives the largest upright rectangle of a pointed window)."""
        self.window_as[i] = dict(kind=kind, light=light, arch=arch, draw=draw, size=size)

    def arch(self, o, rise, kind="pointed", mat=None, case=None, w=0.12, d=0.04, n=6):
        """Fill the top of an opening so that its head is an arch: kind pointed, round or segment, `rise`
        metres from its springing to the top of the hole. case: a moulding of width w along its edge."""
        m, g, top = o.trim, o.gap, o.y1
        pts = arch_curve(kind, o.w, top - rise, rise, n)
        sides = [(0.0, 1, mat or o.a.o["wall"])]
        if o.b is not None:
            sides.append((-g, -1, mat or o.b.o["wall"]))
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            for z, s, c in sides:
                q = [(x0, y0, z), (x1, y1, z), (x1, top, z), (x0, top, z)]
                m.quad(c, *(q if s > 0 else q[::-1]))
            m.quad(mat or o.a.o["wall"], (x0, y0, -g), (x1, y1, -g), (x1, y1, 0), (x0, y0, 0))
        if case:
            band(m, case, [(0.0, o.y0)] + pts + [(o.w, o.y0)], w, 0.0, d)
            if o.b is not None:
                band(m, case, [(0.0, o.y0)] + pts + [(o.w, o.y0)], w, -g, -g - d)

    def pane(self, r, wall, at, y, w, h, draw, light=0.3, arch=None, gap=0.4):
        """A window the facade does not list (it is only painted there), or the light behind a pane in a
        cellar: a hole of w x h, y metres up, with what draw(m, o) puts into it (see window()). Its glass
        must not be clear: there is no view behind it."""
        e, t = self._on_wall(r, wall, at)
        a, b, L, d, n = r.edge(e)
        if t - w / 2 < 0.02 or t + w / 2 > L - 0.02 or y + h > r.h - 0.02:
            raise PlanError(f"pane in {r.name}: does not fit on that wall")
        P = lambda t: (a[0] + d[0] * t, a[1] + d[1] * t)
        pa = (P(t + w / 2), P(t - w / 2))
        o = Opening("window", r, e, (t - w / 2, t + w / 2), None, None, None, r.y + y, r.y + y + h, pa, tuple((p[0] - n[0] * gap, p[1] - n[1] * gap) for p in pa), n)
        o.facade = _facade.Window(-1, *o.pb[0], w, o.y0, o.y1, 0.0, "made", 0)
        self.window_as[-1] = dict(light=light, arch=arch, draw=draw)
        self.ports.append(o)
        r.openings[e].append((t - w / 2, t + w / 2, o.y0, o.y1, o))
        self._window_unit(o, None, r)
        return o

    def between(self, r, p, n, gap, y0, y1):
        """The room that lies between place p of a wall of room r (n: into r) and a pane outside, gap metres off, or None."""
        for s in self.rooms:
            if s is not r and s.y < y1 - 0.05 and s.y + s.h > y0 + 0.05:
                if any(s.holds((p[0] - n[0] * k, p[1] - n[1] * k)) for k in (gap / 3, gap * 2 / 3, gap - 0.03)):
                    return s
        return None

    def _windows(self, r):
        """Cut the facade's windows that this room's outer walls cover."""
        kind = r.o["windows"]
        for e in range(len(r.ring)):
            a, b, L, d, n = r.edge(e)
            facing = rot_of((-n[0], -n[1]))
            reach = max([WINDOW_REACH] + [o[4].gap + 0.15 for o in r.openings[e] if o[4].kind == "entry"])   # (the glass beside a front door lies as far off as the door)
            for w in self.b.windows:
                if w.i in self.skipped or getattr(w, "cut", None) or abs((w.facing - facing + 180) % 360 - 180) > 8:
                    continue
                gap = -((w.u - a[0]) * n[0] + (w.v - a[1]) * n[1])
                t = (w.u - a[0]) * d[0] + (w.v - a[1]) * d[1]
                if not 0.05 < gap < reach or t < 0 or t > L:
                    continue
                ww, wy0, wy1 = self.window_as.get(w.i, {}).get("size") or (w.w, w.y0, w.y1)
                t0, t1 = max(t - ww / 2, 0.03), min(t + ww / 2, L - 0.03)
                y0, y1 = max(wy0, r.y + 0.02), min(wy1, r.y + r.h - 0.04)
                if t1 - t0 < max(0.25, 0.4 * ww) or y1 - y0 < max(0.3, 0.35 * (wy1 - wy0)):
                    continue
                there = [q for q in r.openings[e] if t0 < q[1] + 0.03 and t1 > q[0] - 0.03 and y0 < q[3] + 0.04 and y1 > q[2] - 0.04]   # (the panes of one shop window stand just 4 cm apart)
                if any(q[4].kind != "entry" for q in there):
                    continue
                if any(o_.kind == "window" and o_.facade is w for o_ in self.ports):
                    continue
                P = lambda t: (a[0] + d[0] * t, a[1] + d[1] * t)
                for t0, t1, y0, y1 in self._beside(t0, t1, y0, y1, there) if there else [(t0, t1, y0, y1)]:
                    if self.between(r, P((t0 + t1) / 2), n, gap, y0, y1):          # another room's window, or nobody's
                        continue
                    pa = (P(t1), P(t0))
                    o = Opening("window", r, e, (t0, t1), None, None, None, y0, y1, pa, tuple((p[0] - n[0] * gap, p[1] - n[1] * gap) for p in pa), n)
                    o.facade, w.cut = w, r.name
                    self.ports.append(o)
                    r.openings[e].append((t0, t1, y0, y1, o))
                    self._window_unit(o, kind if isinstance(kind, str) else None, r)

    @staticmethod
    def _beside(t0, t1, y0, y1, doors):
        """What is left of a sheet of glass that front doors stand in: the parts between and beside them, and those over them."""
        out, at = [], t0
        for q0, q1, _, top, _ in sorted(doors, key=lambda q: q[0]):
            if q0 - POST - at > 0.35:
                out.append((at, q0 - POST, y0, y1))
            if y1 - top - POST > 0.35 and min(q1, t1) - max(q0, t0) > 0.35:
                out.append((max(q0, t0), min(q1, t1), top + POST, y1))
            at = max(at, q1 + POST)
        if t1 - at > 0.35:
            out.append((at, t1, y0, y1))
        return out

    def _window_unit(self, o, kind, r):
        W, H, g, m, t = o.w, o.y1 - o.y0, o.gap, o.trim, r.o["window_trim"]
        y0, y1 = o.y0, o.y1
        own = self.window_as.get(o.facade.i, {})
        o.light = own.get("light", 1.0)
        kind = own.get("kind") or kind
        if own.get("arch"):
            self.arch(o, own["arch"][1], own["arch"][0])
        if own.get("draw"):
            lin = r.o["wall"]
            m.quad(lin, (0, y0, 0), (0, y0, -g), (0, y1, -g), (0, y1, 0))
            m.quad(lin, (W, y0, -g), (W, y0, 0), (W, y1, 0), (W, y1, -g))
            m.quad(lin, (0, y1, -g), (W, y1, -g), (W, y1, 0), (0, y1, 0))
            m.quad(lin, (0, y0, 0), (W, y0, 0), (W, y0, -g), (0, y0, -g))
            own["draw"](m, o)
            return
        kind = kind or ("shop" if W > 2.2 or H > 2.8 else "fixed" if o.facade.kind == "glass" and W > 1.3 else "sash" if self.b.kind in ("row", "apt") or H > 1.1 else "casement")
        low = y0 - r.y < 0.3
        lin = r.o["wall"] if kind in ("shop", "fixed") else t
        m.quad(lin, (0, y0, 0), (0, y0, -g), (0, y1, -g), (0, y1, 0))
        m.quad(lin, (W, y0, -g), (W, y0, 0), (W, y1, 0), (W, y1, -g))
        m.quad(lin, (0, y1, -g), (W, y1, -g), (W, y1, 0), (0, y1, 0))
        m.quad(t, (0, y0, 0), (W, y0, 0), (W, y0, -g), (0, y0, -g))
        if t and kind != "shop":                                 # case and stool
            c, d = CASE, 0.018
            a0, a1 = max(-c, -(self._room_left(o))), min(W + c, W + self._room_right(o))
            top = min(y1 + c, r.y + r.h - 0.002)
            if a0 < -0.01:
                m.box(t, a0, y0, 0, 0, top, d, "-z")
            if a1 > W + 0.01:
                m.box(t, W, y0, 0, a1, top, d, "-z")
            m.box(t, 0, y1, 0, W, top, d, "-z-x+x")
            if not low:
                m.box(t, a0, y0 - 0.028, 0, a1, y0, 0.045, "-z")
                m.box(t, a0 + 0.02, y0 - 0.1, 0, a1 - 0.02, y0 - 0.028, d, "-z+y")
        fm = {"shop": "aluminium", "fixed": "aluminium"}.get(kind, t or "trim_white")
        z1 = -g + min(0.14, g * 0.6)
        z0, f = z1 - 0.045, 0.045 if kind in ("sash", "casement") else 0.05
        m.box(fm, 0, y0, z0, f, y1, z1, "-x")
        m.box(fm, W - f, y0, z0, W, y1, z1, "+x")
        m.box(fm, f, y0, z0, W - f, y0 + f * 1.4, z1, "-x+x-y")
        m.box(fm, f, y1 - f, z0, W - f, y1, z1, "-x+x+y")
        bars = []
        if kind == "sash":
            bars = [(0, (y0 + y1) / 2 - 0.02, 1)]
            n = 0
        elif kind == "casement":
            n = max(0, round(W / 0.75) - 1)
        else:
            n = max(0, math.ceil(W / 1.7) - 1)
            if H > 2.6:
                bars = [(0, y0 + 2.2, 1)]
        for _, y, _ in bars:
            m.box(fm, f, y, z0, W - f, y + 0.042, z1 + (0.012 if kind == "sash" else 0), "-x+x")
        for k in range(1, n + 1):
            x = W * k / (n + 1)
            m.box(fm, x - 0.022, y0 + f, z0, x + 0.022, y1 - f, z1, "-y+y")
        z = (z0 + z1) / 2
        m.quad("glass", (f, y0 + f, z), (W - f, y0 + f, z), (W - f, y1 - f, z), (f, y1 - f, z))

    def _room_left(self, o):
        return o.a.edge(o.ea)[2] - o.ta[1] - 0.004        # left as seen from inside is towards the edge's end

    def _room_right(self, o):
        return o.ta[0] - 0.004

    # ---- stairs, platforms, lifts ------------------------------------------------------------------

    def stair(self, low, high, rect, up="back", kind="straight", turn="left", mat="stair_wood", rail="wood", under="closed", w=None, riser=None, gap=0.08, side=None, runner=None):
        """side: what the strings and the underside are made of; runner: a strip of carpet up the middle, or (carpet, its edges).
        rail: a name of RAILS, or (newels, balusters, hand rail) as materials."""
        u0, v0, u1, v1 = rect = tuple(map(float, rect))
        for r in (low, high):
            if not all(r.holds((u0 + (u1 - u0) * s, v0 + (v1 - v0) * t)) for s in (0.01, 0.99) for t in (0.01, 0.99)):
                raise PlanError(f"stair: {rect} is not inside {r.name}")
        if any(a < u1 - 0.05 and c > u0 + 0.05 and b < v1 - 0.05 and e > v0 + 0.05 for a, b, c, e in low.floor_voids):
            under = "open"                     # over another stair: a closed one would fill its headroom
        H = high.y - low.y
        n = max(2, round(H / 0.175))
        if H / n > 0.195 or H <= 0:
            raise PlanError("stair: the upper room is not above the lower one")
        rise = riser or H / n
        # a frame on the plan: along (s) the first flight, across (t) to its left
        d = UP[up]
        lft = (-d[1], d[0])
        c0 = {"back": (u1, v0), "front": (u0, v1), "right": (u0, v0), "left": (u1, v1)}[up]     # the right-hand corner at the foot
        S, T = (abs((u1 - u0) * d[0] + (v1 - v0) * d[1]), abs((u1 - u0) * lft[0] + (v1 - v0) * lft[1]))
        P = lambda s, t: (c0[0] + d[0] * s + lft[0] * t, c0[1] + d[1] * s + lft[1] * t)
        m = Mesh()
        mat, side = self.mat(mat), side and self.mat(side)
        flights = []       # (s0, t0, s1, t1, direction in (s, t), first riser's foot, risers)
        lands = []
        if kind == "straight":
            flights = [(0, 0, S, T, (1, 0), 0, n)]
        elif kind == "dogleg":
            fw = (T - gap) / 2
            land = max(0.8, min(fw, 1.4))
            na = n // 2
            run = S - land
            # turn left: the first flight on the right half, back on the left half
            a, b = ((0, fw), (T - fw, T)) if turn == "left" else ((T - fw, T), (0, fw))
            flights = [(0, a[0], run, a[1], (1, 0), 0, na), (0, b[0], run, b[1], (-1, 0), na, n - na)]
            lands = [(run, 0, S, T, na)]
        elif kind == "quarter":
            fw = w or min(1.2, 0.45 * min(S, T))
            r1, r2 = S - fw, T - fw
            na = max(1, min(n - 1, round(n * r1 / (r1 + r2))))
            if turn == "left":
                flights = [(0, 0, r1, fw, (1, 0), 0, na), (r1, fw, S, T, (0, 1), na, n - na)]
                lands = [(r1, 0, S, fw, na)]
            else:
                flights = [(0, T - fw, r1, T, (1, 0), 0, na), (r1, 0, S, T - fw, (0, -1), na, n - na)]
                lands = [(r1, T - fw, S, T, na)]
        else:
            raise PlanError(f"stair kind {kind!r}")
        if min(min(abs(s1 - s0), abs(t1 - t0)) if kind == "straight" else fw for s0, t0, s1, t1, *_ in flights) < 0.7:
            raise PlanError(f"stair {low.name} - {high.name}: its flights are under 0.7 m wide")
        for s0, t0, s1, t1, dr, k0, k in flights:
            going = (s1 - s0 if dr[0] else t1 - t0) / k
            if going < 0.2:
                raise PlanError(f"stair {low.name} - {high.name}: only {going:.2f} m of going a step; make it longer")
            self._flight(m, P, (s0, t0, s1, t1), dr, low.y + k0 * rise, rise, k, going, mat, under, low.y, rail, rect, high, last=k0 + k == n, side=side, runner=runner, low=low)
        for s0, t0, s1, t1, k in lands:
            y = low.y + k * rise
            q = [P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)]
            self._block(m, q, low.y if under == "closed" else y - 0.18, y, side or mat, r_=low, top=mat)
            self.walks.append((q, y, y, None, "landing"))
            self.solids.append((q, low.y if under == "closed" else y - 0.18, y, "stair"))
        self.stair_runs.append((m, (low, high)))
        arrive = {"straight": up, "dogleg": {"back": "front", "front": "back", "left": "right", "right": "left"}[up],
                  "quarter": {("back", "left"): "left", ("back", "right"): "right", ("front", "left"): "right", ("front", "right"): "left", ("right", "left"): "back",
                              ("right", "right"): "front", ("left", "left"): "front", ("left", "right"): "back"}[up, turn]}[kind]
        self.void(low, high, rect, rail=rail or "iron", open_sides=(arrive,))
        if kind != "straight":                 # close the rest of the arrival side beside the last flight
            s0, t0, s1, t1, dr, _, _ = flights[-1]
            if kind == "dogleg":
                o = flights[0]
                a, b = P(0, o[1]), P(0, o[3] + (gap if o[1] < t0 else 0))
                if o[1] > t0:
                    a, b = P(0, o[1] - gap), P(0, o[3])
                self.rails.append((low, high, a, b, rail or "iron", 1.05))
        f0, fl = flights[0], flights[-1]
        mid = lambda f, end: P((f[0] + f[2]) / 2 if not f[4][0] else ((f[2] if f[4][0] > 0 else f[0]) if end else (f[0] if f[4][0] > 0 else f[2])),
                               (f[1] + f[3]) / 2 if f[4][0] else ((f[3] if f[4][1] > 0 else f[1]) if end else (f[1] if f[4][1] > 0 else f[3])))
        dirp = lambda q: (d[0] * q[0] + lft[0] * q[1], d[1] * q[0] + lft[1] * q[1])
        foot, head = mid(f0, False), mid(fl, True)
        df, dh = dirp(f0[4]), dirp(fl[4])
        for r, f, end, e in ((low, f0, False, df), (high, fl, True, (-dh[0], -dh[1]))):     # the edge one steps over, and the way onto the flight
            if f[4][0]:
                s = f[2] if (f[4][0] > 0) == end else f[0]
                edge = P(s, f[1]), P(s, f[3])
            else:
                t = f[3] if (f[4][1] > 0) == end else f[1]
                edge = P(f[0], t), P(f[2], t)
            self.ends.append((r, *edge, e, f"the {'head' if end else 'foot'} of the stair {low.name} - {high.name}"))
        self.stairs.append((low, high, (foot[0] - df[0] * 0.45, foot[1] - df[1] * 0.45), (head[0] + dh[0] * 0.45, head[1] + dh[1] * 0.45)))
        wd = min(f0[3] - f0[1] if f0[4][0] else f0[2] - f0[0], 1.4) / 2
        for r, q, e in ((low, foot, (-df[0], -df[1])), (high, head, dh)):
            s = (-e[1] * wd, e[0] * wd)
            self.zones.append(([(q[0] - s[0], q[1] - s[1]), (q[0] + s[0], q[1] + s[1]), (q[0] + s[0] + e[0] * 0.8, q[1] + s[1] + e[1] * 0.8), (q[0] - s[0] + e[0] * 0.8, q[1] - s[1] + e[1] * 0.8)], r.y + 0.02, r.y + 1.9, f"the way to the stair in {r.name}"))
        self.zones.append((rect_ring(rect), low.y + 0.02, high.y + 1.9, f"the stair {low.name} - {high.name}"))
        return rect

    def _block(self, m, q, y0, y1, mat, r_=None, top=True):
        """An upright prism over a plan polygon (counter-clockwise)."""
        if area(q) < 0:
            q = q[::-1]
        z = lambda p, y: (p[0], y, -p[1])
        for i in range(len(q)):
            a, b = q[i - 1], q[i]
            m.quad(mat, z(a, y0), z(b, y0), z(b, y1), z(a, y1))
        if top:
            m._fan(mat if top is True else top, [z(p, y1) for p in q])
        if y0 > (r_.y if r_ else -99) + 0.01:
            m._fan(mat, [z(p, y0) for p in q[::-1]])

    def _flight(self, m, P, box, dr, y0, rise, n, going, mat, under, floor_y, rail, rect, high, last, side=None, runner=None, low=None):
        s0, t0, s1, t1 = box
        along = (lambda k, x: P(s0 + k if dr[0] > 0 else s1 - k, x)) if dr[0] else (lambda k, x: P(x, t0 + k if dr[1] > 0 else t1 - k))
        lo, hi = (t0, t1) if dr[0] else (s0, s1)
        z = lambda p, y: (p[0], y, -p[1])
        flip = area([along(0, lo), along(1, lo), along(1, hi), along(0, hi)]) < 0
        A, B = (hi, lo) if flip else (lo, hi)          # A on the right going up
        q = lambda c, *p: m.quad(c, *p)
        nose, trim = 0.022, "trim_white" if mat == "stair_wood" else mat
        side = side or trim
        for k in range(n):
            a, b, y = k * going, (k + 1) * going, y0 + k * rise
            t = y + rise
            q(trim, z(along(a, B), y), z(along(a, A), y), z(along(a, A), t), z(along(a, B), t))                   # riser
            f = a - nose
            q(mat, z(along(f, B), t), z(along(f, A), t), z(along(b, A), t), z(along(b, B), t))                    # tread
            q(mat, z(along(f, B), t - 0.03), z(along(f, A), t - 0.03), z(along(f, A), t), z(along(f, B), t))      # nosing
            foot = (lambda x: floor_y) if under == "closed" else (lambda x: max(floor_y, y0 + (x / going - 1) * rise - 0.12))
            q(side, z(along(a, A), foot(a)), z(along(b, A), foot(b)), z(along(b, A), t), z(along(a, A), t))       # side strings
            q(side, z(along(b, B), foot(b)), z(along(a, B), foot(a)), z(along(a, B), t), z(along(b, B), t))
            if runner:
                strips = [(self.mat(runner), 0.0, 1.0)] if isinstance(runner, str) else [(self.mat(runner[1]), 0.0, 0.1), (self.mat(runner[0]), 0.1, 0.9), (self.mat(runner[1]), 0.9, 1.0)]
                half = min(0.36, abs(A - B) / 2 - 0.1)
                for c, e0, e1 in strips:
                    X, Y = [(A + B) / 2 + (1 if A > B else -1) * half * (2 * e - 1) for e in (e0, e1)]
                    q(c, z(along(a - 0.005, X), y), z(along(a - 0.005, Y), y), z(along(a - 0.005, Y), t - 0.03), z(along(a - 0.005, X), t - 0.03))
                    q(c, z(along(f - 0.005, X), t - 0.03), z(along(f - 0.005, Y), t - 0.03), z(along(f - 0.005, Y), t + 0.005), z(along(f - 0.005, X), t + 0.005))
                    q(c, z(along(f - 0.005, X), t + 0.005), z(along(f - 0.005, Y), t + 0.005), z(along(b, Y), t + 0.005), z(along(b, X), t + 0.005))
            ring = [along(a, A), along(b, A), along(b, B), along(a, B)]
            self.solids.append((ring, floor_y if under == "closed" else foot(a), t, "stair"))
        L = n * going
        if under != "closed":
            q(side, z(along(0, A), max(floor_y, y0 - rise - 0.12)), z(along(0, B), max(floor_y, y0 - rise - 0.12)), z(along(L, B), y0 + (n - 1) * rise - 0.12), z(along(L, A), y0 + (n - 1) * rise - 0.12))
        ring = [along(0, A), along(L, A), along(L, B), along(0, B)]
        top = y0 + n * rise
        d = along(1, A), along(0, A)
        self.walks.append((ring, y0, top, (d[0][0] - d[1][0], d[0][1] - d[1][1]), "flight"))
        if rail:
            for x, s in ((A, 1), (B, -1)):
                e = 0.05 if (x < (lo + hi) / 2) else -0.05
                deep = [k for k in range(41) if low and y0 + rise + 0.86 + (top - y0 - rise) * k / 40 < low.y + low.h]       # where it is the lower room's wall that counts
                free = sum(self._wall_gap(low, along(L * k / 40, x)) > 0.15 for k in deep) > 0.5 * max(1, len(deep))         # open to that room: posts, no rail in the air
                if not free and self._wall_gap(high, along(L / 2, x)) < 0.15:       # against a wall: a handrail on brackets
                    # only as far as the wall goes: past its end the rail would stand free in the hall
                    near = [self._wall_gap(high, along(L * k / 40, x)) < 0.15 for k in range(41)]
                    k0 = k1 = 20
                    while k0 > 0 and near[k0 - 1]:
                        k0 -= 1
                    while k1 < 40 and near[k1 + 1]:
                        k1 += 1
                    h = lambda k: y0 + rise + 0.86 + (top - y0 - rise) * k / 40
                    self.hand_rails.append((along(L * k0 / 40, x), along(L * k1 / 40, x), h(k0), h(k1)))
                    m.rod("oak_dark", z(along(L * k0 / 40, x + e * 1.2), h(k0)), z(along(L * k1 / 40, x + e * 1.2), h(k1)), 0.022, 6, True)
                    n_ = max(2, round(L * (k1 - k0) / 40 / 1.3) + 1)
                    for i in range(n_) if k1 > k0 else ():
                        k = k0 + (k1 - k0) * (0.06 + 0.88 * i / (n_ - 1))
                        wall = self._wall_gap(high, along(L * k / 40, x))
                        m.rod("steel_dark", z(along(L * k / 40, x + e * 1.2), h(k) - 0.01), z(along(L * k / 40, x - e * 20 * max(0.012, wall - 0.004)), h(k) - 0.06), 0.009, 3)
                    continue
                p0, p1 = along(going / 2, x + e), along(L - going / 2, x + e)
                self._rail(m, p0, p1, y0 + rise, top, rail, 0.95)
                self._ramp_fence(along(0, x), along(L, x), y0, top)

    def _ramp_fence(self, a, b, ya, yb):
        n = max(1, round((yb - ya) / 0.5))
        for k in range(n):
            p, q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (k / n, (k + 1) / n)]
            y = ya + (yb - ya) * k / n
            self._fence(p, q, y - 0.1, y + (yb - ya) / n + 1.0, 0.03)

    def steps(self, r, rect, y0, y1, up="back", mat=None, rail=None):
        """A few steps inside one room: up to a stage, between tiers."""
        u0, v0, u1, v1 = map(float, rect)
        n = max(1, math.ceil((y1 - y0) / 0.18 - 0.05))
        d = UP[up]
        lft = (-d[1], d[0])
        c0 = {"back": (u1, v0), "front": (u0, v1), "right": (u0, v0), "left": (u1, v1)}[up]
        S, T = (abs((u1 - u0) * d[0] + (v1 - v0) * d[1]), abs((u1 - u0) * lft[0] + (v1 - v0) * lft[1]))
        P = lambda s, t: (c0[0] + d[0] * s + lft[0] * t, c0[1] + d[1] * s + lft[1] * t)
        m = Mesh()
        self._flight(m, P, (0, 0, S, T), (1, 0), y0, (y1 - y0) / n, n, S / n, mat or r.o["floor"], "closed", r.y, rail, rect, r, True)
        self.stair_runs.append((m, (r,)))
        self.zones.append((rect_ring((u0, v0, u1, v1)), y0 + 0.02, y1 + 1.9, f"steps in {r.name}"))

    def platform(self, r, shape, y, mat, edge="oak_dark", solid=True, base=None):
        ring = rect_ring(shape) if isinstance(shape[0], (int, float)) else [tuple(map(float, p)) for p in shape]
        if area(ring) < 0:
            ring = ring[::-1]
        base = r.y if base is None else base
        m = Mesh()
        self._block(m, ring, base, y, self.mat(edge), r, top=False)
        self.stair_runs.append((m, (r,)))
        us, vs = [p[0] for p in ring], [p[1] for p in ring]
        s = len(self.extra)
        self.extra.append((r, (min(us), y, -min(vs)), (max(us) - min(us), 0, 0), (0, 0, -(max(vs) - min(vs))), (0, 1, 0)))
        for c in convex(ring):
            r.shell.append(([(p[0], y, -p[1]) for p in c], self.mat(mat), ("x", s)))
        self.walks.append((ring, y, y, None, "platform"))
        if solid:
            self.solids.append((ring, base, y, "platform"))
        return ring

    def lift(self, rect, stops, name="A", w=0.95, h=2.1, places=None):
        """A lift: the same car at every stop. stops: [(floor, room, wall of that room), ...] or [(floor, room), ...].
        places: {floor: rect}, where the car stands on a floor whose lobby lies beside the true shaft, as long and as wide:
        who rides sees only the car, and steps out there."""
        cars, shaft = [], rect
        for k, room, *wall in stops:
            rect = (places or {}).get(k, shaft)
            if abs(rect[2] - rect[0] - shaft[2] + shaft[0]) > 0.002 or abs(rect[3] - rect[1] - shaft[3] + shaft[1]) > 0.002:
                raise PlanError(f"lift {name}: its car has another size on floor {k}")
            at = None if not wall else (rect[1] + rect[3]) / 2 if wall[0] in ("left", "right") else (rect[0] + rect[2]) / 2
            car = self.room(f"lift {name} {k}", k, rect=rect, y=room.y, h=2.35, floor_mat="vinyl_grey", wall_mat="stainless", ceil_mat="laminate_white", skirting="steel_dark", lamps="always",
                            use="lift", windows=False)
            o = self._cut("lift", room, car, at, w, h)
            self._case(o, "stainless", ("a",), w=0.12)
            self._sill(o, "steel_dark")
            o.state = "auto"
            part = f"~slide|{round(w * 500)}|{round(h * 1000)}|stainless"
            o.leaves = [(part, 0.0, -o.gap * 0.5, True, False, -1), (part, w / 2, -o.gap * 0.5, True, False, 1)]
            u0, v0, u1, v1 = car.rect
            m = car.trim
            m.box("lamp_always", u0 + 0.3, car.y + 2.33, -(v1 - 0.3), u1 - 0.3, car.y + 2.351, -(v0 + 0.3), "+y")
            self.lamps.append((car, (u0 + u1) / 2, car.y + 2.2, (v0 + v1) / 2, 1.0))
            for e in range(4):                               # a handrail on the walls without the door
                if car.openings[e]:
                    continue
                a, b, L, d, n = car.edge(e)
                q = lambda t, y: (a[0] + d[0] * t + n[0] * 0.05, y, -(a[1] + d[1] * t + n[1] * 0.05))
                m.rod("chrome", q(0.12, car.y + 0.95), q(L - 0.12, car.y + 0.95), 0.018, 6, True)
            # the call plate beside the doors
            W = o.w
            o.trim.box("steel_dark", W + 0.24, room.y + 1.0, 0, W + 0.33, room.y + 1.22, 0.012, "-z")
            o.trim.box("exit_red", W + 0.27, room.y + 1.1, 0.012, W + 0.30, room.y + 1.13, 0.016, "-z")
            self._letters(o.trim, self.floors[k][2], W / 2, room.y + h + 0.17, 0.0, 0.4, 0.09, 0.001, mat="lamp_always")
            cars.append((k, car))
        self.lifts.append((name, cars))
        return [c for _, c in cars]

    # ---- furniture ------------------------------------------------------------------------------

    def _on_wall(self, r, wall, at):
        """(edge, metres along it) of a place on a wall."""
        if isinstance(wall, int):
            cand = [wall % len(r.ring)]
        else:
            w = FACES[wall]
            cand = [e for e in range(len(r.ring)) if (lambda n: n[0] * w[0] + n[1] * w[1] > 0.75)(r.edge(e)[4])]
        best = None
        for e in cand:
            a, b, L, d, n = r.edge(e)
            axis = 0 if abs(d[0]) >= abs(d[1]) else 1
            t = L / 2 if at is None else (at - a[axis]) / d[axis]
            if -1e-6 <= t <= L + 1e-6 and (best is None or L > best[0]):
                best = (L, e, t)
        if not best:
            raise PlanError(f"{r.name} has no {wall} wall" + (f" at {at}" if at is not None else ""))
        return best[1], best[2]

    def put(self, r, part, u, v, rot=0.0, y=0.0, tint=None, tint2=None, loose=False):
        return self._place(r, part, u, v, r.y + y, rot, tint, tint2, loose, "floor")

    def _place(self, r, part, u, v, y, rot, tint, tint2, loose, how, wall=None):
        if part in IN_TURN:                                 # the same picture does not hang in room after room
            n = r.__dict__["hung"] = r.__dict__.get("hung", 0) + 1
            k = (sum(map(ord, r.name)) + 2 * r.k + len(self.b.ref) + int(self.b.ref[-1]) + n) % 3
            part = part if k == 0 else f"{part}_{k + 1}"
        if part not in self.kit.parts:
            raise PlanError(f"no part {part!r} in the kit")
        p = dict(part=part, room=r, u=float(u), v=float(v), y=float(y), rot=float(rot) % 360, tint=tint, tint2=tint2, loose=loose, how=how, wall=wall, i=len(self.placed))
        self.placed.append(p)
        return p

    def wall_put(self, r, part, wall, at=None, y=0.0, tint=None, tint2=None, loose=False, off=0.0):
        e, t = self._on_wall(r, wall, at)
        a, b, L, d, n = r.edge(e)
        return self._place(r, part, a[0] + d[0] * t + n[0] * off, a[1] + d[1] * t + n[1] * off, r.y + y, rot_of(n), tint, tint2, loose, "wall", (e, t))

    def ceil_put(self, r, part, u, v, rot=0.0, drop=0.0, tint=None, tint2=None, loose=False):
        return self._place(r, part, u, v, r.y + r.h - drop, rot, tint, tint2, loose, "ceiling")

    def row(self, r, part, a, b, n, rot=0.0, **k):
        return [self.put(r, part, a[0] + (b[0] - a[0]) * i / max(1, n - 1), a[1] + (b[1] - a[1]) * i / max(1, n - 1), rot, **k) for i in range(n)]

    def light(self, r, u, v, y, power=1.0):
        self.lamps.append((r, float(u), r.y + y, float(v), float(power)))

    def item(self, r, box, mat, solid=True, skip=""):
        u0, v0, y0, u1, v1, y1 = map(float, box)
        r.mesh.box(self.mat(mat), u0, r.y + y0, v0, u1, r.y + y1, v1, skip + ("-y" if y0 <= 0 else ""))
        if solid and y0 < 1.9:
            self.solids.append((rect_ring((u0, v0, u1, v1)), r.y + y0, r.y + y1, "item"))

    def mesh(self, r):
        return r.mesh

    @contextlib.contextmanager
    def frame(self, r, u, v, rot=0.0, y=0.0):
        """Draw something of the room's own as a part of the kit is drawn: x to the right, y up, z out of
        its front, the origin at (u, v) on the plan and turned as put() turns a part.
        with I.frame(room, 3, 2, 90) as m: m.box("oak", -0.5, 0, -0.2, 0.5, 0.8, 0.2)"""
        m = Mesh()
        yield m
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        r.trim.faces += [(tuple((u + p[0] * c + p[2] * s, r.y + y + p[1], -v - p[0] * s + p[2] * c) for p in f), k, sh) for f, k, sh in m.faces]

    def on_wall(self, r, wall, at=None, y=0.0):
        """frame() on a wall: x along it to the right as one looks at it, z out into the room."""
        e, t = self._on_wall(r, wall, at)
        a, b, L, d, n = r.edge(e)
        return self.frame(r, a[0] + d[0] * t, a[1] + d[1] * t, rot_of(n), y)

    def solid(self, r, shape, y0, y1):
        ring = rect_ring(shape) if isinstance(shape[0], (int, float)) else [tuple(map(float, p)) for p in shape]
        self.solids.append((ring if area(ring) > 0 else ring[::-1], r.y + y0, r.y + y1, "solid"))

    def sign(self, r, wall, at, y, w, h, text, mat="trim_dark", board="laminate_white"):
        """Plain lettering on a board: generic words and numbers only."""
        e, t = self._on_wall(r, wall, at)
        a, b, L, d, n = r.edge(e)
        with_ = Opening("sign", r, e, (t, t), None, None, None, 0, 0, ((a[0] + d[0] * (t + w / 2), a[1] + d[1] * (t + w / 2)), (a[0] + d[0] * (t - w / 2), a[1] + d[1] * (t - w / 2))), ((0, 0), (0, 0)), n)
        m = Mesh()
        if board:
            m.box(self.mat(board), 0, r.y + y, 0, w, r.y + y + h, 0.015, "-z")
        self._letters(m, text, w / 2, r.y + y + h / 2, 0, w * 0.86, h * 0.6, 0.0155, mat=mat)
        r.trim.faces += [(tuple(with_.model(p) for p in f), c, s) for f, c, s in m.faces]

    def _letters(self, m, text, x, y, z, width, height, off=0.0, mat="trim_dark"):
        """5 x 7 block letters, centred on (x, y) in the frame of m."""
        text = str(text).upper()
        px = min(height / 7, width / (6 * len(text) - 1))
        x0, y0 = x - px * (6 * len(text) - 1) / 2, y - px * 3.5
        for i, c in enumerate(text):
            for j, bits in enumerate(FONT.get(c, FONT[" "])):
                k = 0
                while k < 5:
                    if bits >> (4 - k) & 1:
                        s = k
                        while k < 5 and bits >> (4 - k) & 1:
                            k += 1
                        a, b, h = x0 + px * (6 * i + s), x0 + px * (6 * i + k), y0 + px * (6 - j)
                        m.quad(mat, (a, h, z + off), (b, h, z + off), (b, h + px, z + off), (a, h + px, z + off))
                    k += 1


FONT = {c: [int(x, 16) for x in rows.split()] for c, rows in {
    "A": "E 11 11 1F 11 11 11", "B": "1E 11 11 1E 11 11 1E", "C": "E 11 10 10 10 11 E", "D": "1E 11 11 11 11 11 1E", "E": "1F 10 10 1E 10 10 1F", "F": "1F 10 10 1E 10 10 10",
    "G": "E 11 10 17 11 11 F", "H": "11 11 11 1F 11 11 11", "I": "E 4 4 4 4 4 E", "J": "7 2 2 2 2 12 C", "K": "11 12 14 18 14 12 11", "L": "10 10 10 10 10 10 1F",
    "M": "11 1B 15 15 11 11 11", "N": "11 19 15 13 11 11 11", "O": "E 11 11 11 11 11 E", "P": "1E 11 11 1E 10 10 10", "Q": "E 11 11 11 15 12 D", "R": "1E 11 11 1E 14 12 11",
    "S": "F 10 10 E 1 1 1E", "T": "1F 4 4 4 4 4 4", "U": "11 11 11 11 11 11 E", "V": "11 11 11 11 11 A 4", "W": "11 11 11 15 15 15 A", "X": "11 11 A 4 A 11 11",
    "Y": "11 11 A 4 4 4 4", "Z": "1F 1 2 4 8 10 1F", "0": "E 11 13 15 19 11 E", "1": "4 C 4 4 4 4 E", "2": "E 11 1 6 8 10 1F", "3": "E 11 1 6 1 11 E", "4": "2 6 A 12 1F 2 2",
    "5": "1F 10 1E 1 1 11 E", "6": "6 8 10 1E 11 11 E", "7": "1F 1 2 4 8 8 8", "8": "E 11 11 E 11 11 E", "9": "E 11 11 F 1 2 C", "-": "0 0 0 1F 0 0 0", ".": "0 0 0 0 0 C C",
    ":": "0 C C 0 C C 0", "/": "1 1 2 4 8 10 10", "&": "C 12 14 8 15 12 D", " ": "0 0 0 0 0 0 0", ">": "10 8 4 2 4 8 10", "<": "1 2 4 8 4 2 1", "+": "0 4 4 1F 4 4 0"}.items()}


def seg_dist(p, a, b):
    d = (b[0] - a[0], b[1] - a[1])
    L = d[0] * d[0] + d[1] * d[1]
    t = max(0.0, min(1.0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / L)) if L else 0.0
    return math.dist(p, (a[0] + d[0] * t, a[1] + d[1] * t))
