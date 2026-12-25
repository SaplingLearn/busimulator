"""A front that may bend: the shared tool of tools/closeup/kenmore.py.

A Front follows plan points (x east, y north; outside on the right of the way along them) and everything on it is
placed in its own metres, as on a Wall of kit.py: s along it (to the right as you face it), y up, o out. On a round
corner a rectangle comes out as one face per facet, so one front serves for straight and curved walls alike.

holes() draws a wall with real openings cheaply: a band between two rows of windows, a pier between two windows, and
ONE sheet of glass behind the lot. A window costs about 4 triangles on the main mesh, whatever its size.
"""
import math

from . import kit as K

G = None


class Front:
    def __init__(self, pts):
        self.pts = [p for i, p in enumerate(pts) if i == 0 or math.dist(p, pts[i - 1]) > 1e-3]
        self.cum = [0.0]
        for p, q in zip(self.pts, self.pts[1:]):
            self.cum.append(self.cum[-1] + math.dist(p, q))
        self.L = self.cum[-1]
        self.mit = K._mitres(self.pts, False)

    def at(self, s, o=0.0):
        k = next((i for i in range(len(self.pts) - 2) if s <= self.cum[i + 1]), len(self.pts) - 2)
        t = (s - self.cum[k]) / (self.cum[k + 1] - self.cum[k])
        (ax, ay), (bx, by), (mx, my), (nx, ny) = self.pts[k], self.pts[k + 1], self.mit[k], self.mit[k + 1]
        c = min(1.0, max(0.0, t))
        return (ax + (bx - ax) * t + o * (mx + (nx - mx) * c), ay + (by - ay) * t + o * (my + (ny - my) * c))

    def P(self, s, y, o=0.0):
        x, z = self.at(s, o)
        return (x, y, -z)

    def wall(self, a, b, o=0.0):
        """The straight kit.Wall between two places on it."""
        return K.Wall(self.at(a, o), self.at(b, o))

    def pieces(self, a, b):
        c = [a] + [s for s in self.cum if a + 1e-3 < s < b - 1e-3] + [b]
        return list(zip(c, c[1:]))

    # -- drawing --------------------------------------------------------------------------------
    def rect(self, m, mat, a, b, y0, y1, o=0.0):
        if b - a > 1e-3 and y1 - y0 > 1e-3:
            for s, t in self.pieces(a, b):
                m.face(mat, [self.P(s, y0, o), self.P(t, y0, o), self.P(t, y1, o), self.P(s, y1, o)])

    def lid(self, m, mat, a, b, y, o0, o1, up=True):
        if b - a > 1e-3 and o1 - o0 > 1e-3:
            for s, t in self.pieces(a, b):
                q = [self.P(s, y, o1), self.P(t, y, o1), self.P(t, y, o0), self.P(s, y, o0)]
                m.face(mat, q if up else q[::-1])

    def end(self, m, mat, s, y0, y1, o0, o1, right=False):
        """An upright face square to the wall, looking back along it (or on along it: right)."""
        if y1 - y0 > 1e-3 and o1 - o0 > 1e-3:
            q = [self.P(s, y0, o0), self.P(s, y0, o1), self.P(s, y1, o1), self.P(s, y1, o0)]
            m.face(mat, q[::-1] if right else q)

    def box(self, m, mat, a, b, y0, y1, o0, o1, faces="flrtb"):
        for f in faces:
            if f == "f":
                self.rect(m, mat, a, b, y0, y1, o1)
            elif f in "lr":
                self.end(m, mat, a if f == "l" else b, y0, y1, o0, o1, f == "r")
            else:
                self.lid(m, mat, a, b, y1 if f == "t" else y0, o0, o1, f == "t")

    def ring(self, a, b, o0, o1):
        """The plan outline between two places and two distances out, counter-clockwise."""
        s = [a] + [t for _, t in self.pieces(a, b)]
        return G.oriented([self.at(x, o1) for x in s] + [self.at(x, o0) for x in reversed(s)], True)


def holes(T, f, mat, y0, y1, rows, a=0.0, b=None, depth=.15, glass="glass_dark", reveal=None, back=True):
    """The wall from a to b and y0 to y1 with rows of openings [(foot, head, [(s0, s1), ...]), ...], glass `depth`
    behind it. The reveals go to the detail tier. Returns the openings as (s0, s1, y0, y1)."""
    b = f.L if b is None else b
    out, y = [], y0
    for lo, hi, cols in sorted(rows, key=lambda r: r[0]):
        cols = sorted(c for c in cols if c[1] > a and c[0] < b)
        if not cols:
            continue
        f.rect(T.mesh, mat, a, b, y, lo)
        s = a
        for u, v in cols:
            f.rect(T.mesh, mat, s, u, lo, hi)
            s = v
            out.append((u, v, lo, hi))
        f.rect(T.mesh, mat, s, b, lo, hi)
        y = hi
    f.rect(T.mesh, mat, a, b, y, y1)
    if out and back:
        beyond = max(.02, 7 * depth) if depth < .5 else .02     # the sheet runs on behind the wall: no gap in a slanting view
        f.rect(T.mesh, glass, max(a, min(h[0] for h in out) - beyond), min(b, max(h[1] for h in out) + beyond), min(h[2] for h in out) - .02, max(h[3] for h in out) + .02, -depth)
    for h in out:
        lining(T.far if depth < .5 else T.mesh, f, h, depth, reveal or mat)
    return out


def lining(m, f, h, depth, mat):
    a, b, y0, y1 = h
    f.end(m, mat, a, y0, y1, -depth, 0, right=True)
    f.end(m, mat, b, y0, y1, -depth, 0)
    if y0 < K.TOP and y0 > .05:
        f.lid(m, mat, a, b, y0, -depth, 0)
    if y1 > K.LOW:
        f.lid(m, mat, a, b, y1, -depth, 0, up=False)


def sash(T, f, h, depth, mat, cols=(), rows=(), w=.05, rim=.06, proud=.05, sides=True):
    """The frame of an opening and its bars: cols and rows as fractions of it, or how many equal lights. The faces
    are on the detail tier; the sides of the uprights, which show from close by only, on the close one."""
    a, b, y0, y1 = h
    o = proud - depth
    cols = [k / cols for k in range(1, cols)] if isinstance(cols, int) else cols
    rows = [k / rows for k in range(1, rows)] if isinstance(rows, int) else rows
    up = [(a, a + rim), (b - rim, b)] + [(a + (b - a) * k - w / 2, a + (b - a) * k + w / 2) for k in cols]
    for s, t in up:
        f.rect(T.far, mat, s, t, y0, y1, o)
        if sides and y0 < 9:
            f.end(T.m, mat, s, y0, y1, -depth, o)
            f.end(T.m, mat, t, y0, y1, -depth, o, right=True)
    for p, q in [(y0, y0 + rim), (y1 - rim, y1)] + [(y0 + (y1 - y0) * k - w / 2, y0 + (y1 - y0) * k + w / 2) for k in rows]:
        f.rect(T.far, mat, a + rim, b - rim, p, q, o - .004)


def courses(T, f, mat, a, b, y0, y1, step, gaps=(), m=None, w=.03):
    """Level joints on smooth stone from a to b, left out before the openings `gaps`, [(s0, s1, y0, y1), ...]."""
    n = max(1, round((y1 - y0) / step))
    for k in range(1, n):
        y, s = y0 + (y1 - y0) * k / n, a
        for p, q in sorted((g[0], g[1]) for g in gaps if g[2] - .02 < y < g[3] + .02 and g[1] > a and g[0] < b) + [(b, b)]:
            f.rect(m or T.far, mat, s, p, y - w / 2, y + w / 2, .006)
            s = q


def arc(a, b, spring, rise, n=6):
    """(s, y) along a flat arch from a to b, left to right."""
    h = (b - a) / 2
    R = (h * h + rise * rise) / (2 * rise)
    t = math.asin(min(1.0, h / R))
    return [(a + h + R * math.sin(-t + 2 * t * k / n), spring + rise - R + R * math.cos(-t + 2 * t * k / n)) for k in range(n + 1)]


def arched(T, f, mat, a, b, top, rise, depth, n=6, o=0.0, m=None):
    """Turns the square head of an opening into a flat arch with its crown at `top`: fills the two corners."""
    p = arc(a, b, top - rise, rise, n)
    for (s, y), (t, z) in zip(p, p[1:]):
        q = [(s, y), (t, z)] + [(x, top) for x, w in ((t, z), (s, y)) if top - w > 1e-3]
        if len(q) > 2:
            (m or T.mesh).face(mat, [f.P(x, w, o) for x, w in q])
        T.far.face(mat, [f.P(s, y, o - depth), f.P(t, z, o - depth), f.P(t, z, o), f.P(s, y, o)])
    return p


def over(m, f, path, mat, r0, r1, o0, o1):
    """A plain band along (s, y) points on the wall, from r0 to r1 above them and o1 out."""
    for (s, y), (t, z) in zip(path, path[1:]):
        m.face(mat, [f.P(s, y + r0, o1), f.P(t, z + r0, o1), f.P(t, z + r1, o1), f.P(s, y + r1, o1)])
        m.face(mat, [f.P(s, y + r0, o0), f.P(t, z + r0, o0), f.P(t, z + r0, o1), f.P(s, y + r0, o1)])
        if min(y, z) + r1 > 20 or max(y, z) + r1 < K.TOP:
            m.face(mat, [f.P(s, y + r1, o1), f.P(t, z + r1, o1), f.P(t, z + r1, o0), f.P(s, y + r1, o0)])
    for (s, y), right in ((path[0], False), (path[-1], True)):
        f.end(m, mat, s, y + r0, y + r1, o0, o1, right)


def stop(ctx, f, s, o, top):
    """A slim thing standing free at (s, o) stops the player: the least volume the collision takes (it adds 0.3 m)."""
    ctx.record(f.ring(s - .055, s + .055, o - .055, o + .055), 0.0, top)


def lit(ctx, f, a, b, y0, y1, o, mat, span):
    """A window alight from span[0] to span[1], a pane for each facet."""
    if ctx.lit is not None:
        for s, t in f.pieces(a, b):
            if t - s > .2:
                ctx.lit.wall(mat, f.at(s, o + .01), f.at(t, o + .01), y0, y1, (span[0], span[0], span[1], span[1]))
