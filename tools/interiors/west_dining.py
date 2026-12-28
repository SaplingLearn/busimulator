"""275 Babcock Street: the dining hall on the ground floor of the West Campus halls, drawn by hand.

It goes through three buildings: the middle hall, the link with the bulging glass, and since 2023 the south hall. Here they are ONE
inside: the walls and windows of the other two are added to the middle hall's (merge()), so that no wall has to be guessed between
them at run time; the game shows the outdoors only through the holes of windows and doors, whichever building they belong to.

What is known, estimated and not resolved: refs/survey/west-dining.md. The homes above and beside stay shut, their doors unnamed.

Three plans, each with x along its front and y into the house (class Plan): N the middle hall (this inside's own plan: u from the link to
the north-west), S the south hall (x from its east end to the link), L the servery in the link (x along the edge of its bowl).
"""
import math

from . import _facade
from ._builder import Opening, area
from ._cds_kit import face
from ._west_dining_kit import MATERIALS, TOPS, parts     # noqa: F401  (make_interiors.py reads both here)
from .cds import House

REF, LINK, SOUTH = "way/813732836", "way/813732837", "way/29889456"
BUILDINGS = {REF}
FRONT = {REF: 61}                                        # the playing field

HIGH, BOWL, DROP = 3.1, 4.75, 2.86                       # ceilings: the halls, the bowl, the dark tiles over aisle and servery
IN = -1.72                                               # the inner face of the window strip
OLIVE, WEATHER = "#70744a", "#96826c"
STEEL = "stainless"


class Plan:
    """A plan turned by a degrees at (u, v) of this inside's own."""

    def __init__(self, I, o, a):
        self.I, self.o, self.a = I, o, a
        t = math.radians(a)
        self.ex, self.ey = (math.cos(t), math.sin(t)), (-math.sin(t), math.cos(t))

    def p(self, x, y):
        return (self.o[0] + self.ex[0] * x + self.ey[0] * y, self.o[1] + self.ex[1] * x + self.ey[1] * y)

    def back(self, q):
        d = (q[0] - self.o[0], q[1] - self.o[1])
        return (d[0] * self.ex[0] + d[1] * self.ex[1], d[0] * self.ey[0] + d[1] * self.ey[1])

    def ring(self, r):
        if len(r) == 4 and not isinstance(r[0], (tuple, list)):
            r = [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]
        return [self.p(*q[:2]) for q in r]

    def put(self, r, part, x, y, rot=0.0, h=0.0, **k):
        return self.I.put(r, part, *self.p(x, y), rot + self.a, y=h, **k)

    def on(self, r, part, x, y, h, rot=0.0, **k):
        """Something that stands on a counter."""
        return self.put(r, part, x, y, rot, h, loose=True, **k)

    def ceil(self, r, part, x, y, rot=0.0, drop=0.0, **k):
        return self.I.ceil_put(r, part, *self.p(x, y), rot + self.a, drop=drop, **k)

    def draw(self, r):
        """x along, y up, z = -y of this plan: see box()."""
        return self.I.frame(r, *self.o, self.a)

    def box(self, r, mat, x0, y0, h0, x1, y1, h1, solid=True, skip=""):
        with self.draw(r) as m:
            m.box(mat, x0, h0, -y1, x1, h1, -y0, skip + ("-y" if h0 <= 0 else ""))
        if solid and h0 < 1.9:
            self.I.solid(r, self.ring((x0, y0, x1, y1)), h0, h1)

    def flat(self, r, mat, ring, h, up=True):
        """A level piece: a stripe in the floor, a field of the ceiling. ring: convex."""
        with self.draw(r) as m:
            for i in range(1, len(ring) - 1):
                face(m, mat, [(x, h, -y) for x, y in (ring[0], ring[i], ring[i + 1])], (0, 1 if up else -1, 0))

    def words(self, r, text, x, y, h, w=2.0, tall=0.17, rot=0.0, mat="wd_ink"):
        with self.I.frame(r, *self.p(x, y), rot + self.a) as m:
            self.I._letters(m, text, 0, h, 0, w, tall, 0, mat=mat)


def merge(b):
    """Adds walls and windows of the link and of the south hall to b. Returns {ref: (facade, its windows here)}."""
    out = {}
    for ref in (LINK, SOUTH):
        o = _facade.of(ref)
        to = lambda p, o=o: b.local(*o.world(*p))
        a, e = to((0, 0)), to((1, 0))
        turn = math.degrees(math.atan2(e[1] - a[1], e[0] - a[0]))
        for v in o.volumes:
            ring = [to(p) for p in v.ring]
            b.volumes.append(_facade.Volume(ring if area(ring) > 0 else ring[::-1], v.base, v.top, v.use, v.style, v.levels, v.storeys))
        mine = []
        for w in o.windows:
            u, v = to((w.u, w.v))
            mine.append(_facade.Window(w.i + (10000 if ref == LINK else 20000), u, v, w.w, w.y0, w.y1, (w.facing + turn) % 360, w.kind, w.storey))
        b.windows += mine
        out[ref] = (o, mine, to, turn)
    v = b.volumes[0]                                        # the podium of the middle hall stands out beyond the tower, at its far end
    b.volumes.append(_facade.Volume([(31.0, -2.05), (49.0, -2.05), (49.0, 22.0), (31.0, 22.0)], 0.0, 4.6, v.use, v.style, 1, [0.0, 4.6]))
    b.W = max(b.W, *(abs(c) for v in b.volumes for p in v.ring for c in p)) + 2      # how far from the origin: the file's unit comes from it
    return out


def cross_at(p, d, q, e):
    """Where the lines p + s d and q + t e meet."""
    k = d[0] * e[1] - d[1] * e[0]
    s = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / k
    return (p[0] + d[0] * s, p[1] + d[1] * s)


class Hall(House):
    def __init__(self, I, b):
        super().__init__(I, b)
        self.rng = b.rng("west dining")
        got = merge(b)
        o, self.south_glass, to, turn = got[SOUTH]
        self.glass_link = [w for w in got[LINK][1]]
        self.N = Plan(I, (0.0, 0.0), 0.0)
        self.S = Plan(I, to((0, 0)), turn)
        N, S = self.N, self.S
        # the bowl's glazed side: a line 0.35 m behind every pane, from the south hall's wall to the middle hall's
        self.sx, self.nx = 47.03, 0.10
        line = []
        for w in sorted(self.glass_link, key=lambda w: w.u):
            f = math.radians(w.facing)
            n = (math.sin(f), -math.cos(f))
            line.append(((w.u - n[0] * 0.35, w.v - n[1] * 0.35), (-n[1], n[0])))
        first = cross_at(S.p(self.sx, 0), S.ey, *line[0])
        last = cross_at((self.nx, 0), (0, 1), *line[-1])
        self.curve = [first] + [cross_at(*p, *q) for p, q in zip(line, line[1:])] + [last]
        a, z = S.p(self.sx, 4.15), (self.nx, 3.95)          # the bowl's inner edge
        self.long = math.dist(a, z)
        self.L = Plan(I, a, math.degrees(math.atan2(z[1] - a[1], z[0] - a[0])))

    # ---- between two rooms, at places given on the plan

    def spot(self, a, b, p, q):
        """The pair of walls of a and b that p-q lies on: (edge, edge, from, to)."""
        best = None
        for e, f, lo, hi in self.shared(a, b):
            c, _, _, d, n = a.edge(e)
            t = sorted((x[0] - c[0]) * d[0] + (x[1] - c[1]) * d[1] for x in (p, q))
            off = abs(((p[0] + q[0]) / 2 - c[0]) * n[0] + ((p[1] + q[1]) / 2 - c[1]) * n[1])
            if t[0] > lo - 0.01 and t[1] < hi + 0.01 and (best is None or off < best[0]):
                best = off, e, f, max(lo, t[0]), min(hi, t[1])
        if not best or best[0] > 0.6:
            raise ValueError(f"{a.name} and {b.name} do not meet at {p}, {q}: {self.shared(a, b)}")
        return best[1:]

    def way(self, a, b, p, q, h, frame="wd_cream", y0=0.0):
        o = self.cut("open", a, b, *self.spot(a, b, p, q), y0, h)
        self.I._case(o, frame, w=0.07)
        self.I._sill(o, a.o["floor"] if not y0 else frame)
        return o

    def gates(self, a, b, p, q, leaf, frame, leaves=2, into=None, h=2.2, style="glass", glazed=1.0):
        o = self.cut("door", a, b, *self.spot(a, b, p, q), 0.0, h)
        self.I._case(o, frame)
        self.I._sill(o, b.o["floor"])
        self.I._leaves(o, leaf, leaves, "left", into is a, glazed, "auto", style)
        return o


def panes(cols, rows, mat, shade=0.0):
    """The frame of a window: a grid of panes, a roller shade at its head."""
    def draw(m, o):
        W, y0, y1, z1 = o.w, o.y0, o.y1, -o.gap + 0.16
        z0 = z1 - 0.10
        for x0, a, x1, c, s in ((0, y0, 0.06, y1, "-x-y+y-z"), (W - 0.06, y0, W, y1, "+x-y+y-z"), (0.06, y0, W - 0.06, y0 + 0.08, "-x+x-y-z"), (0.06, y1 - 0.08, W - 0.06, y1, "-x+x+y-z")):
            m.box(mat, x0, a, z0, x1, c, z1, s)
        for k in range(1, cols):
            m.box(mat, W * k / cols - 0.045, y0 + 0.08, z0, W * k / cols + 0.045, y1 - 0.08, z1, "-y+y-z")
        for k in range(1, rows):
            y = y0 + (y1 - y0) * k / rows
            for j in range(cols):
                m.box(mat, W * j / cols + 0.045, y - 0.04, z0, W * (j + 1) / cols - 0.045, y + 0.04, z1, "-x+x-z")
        z = z0 + 0.03
        m.quad("glass", (0.05, y0, z), (W - 0.05, y0, z), (W - 0.05, y1, z), (0.05, y1, z))
        if shade:
            m.box("wd_cream", 0.05, y1 - shade, z1 + 0.03, W - 0.05, y1 - 0.01, z1 + 0.05, "+y")
    return draw


def build(I, b):
    I.floor(0, 0.0, HIGH, "1")
    H = Hall(I, b)
    from . import _west_dining_halls as dorms, _west_dining_rooms as rooms
    rooms.shell(H)
    rooms.north(H)
    rooms.bowl(H)
    rooms.servery(H)
    rooms.south(H)
    rooms.lobbies(H)
    dorms.claflin(H)
    dorms.sleeper(H)
