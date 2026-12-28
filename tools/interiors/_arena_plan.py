"""Where everything in the arena's bowl lies (refs/survey/arena-inside.md: what of it is READ, what ESTIMATE).

The bowl has a plan of its own, turned 4.6 degrees against the building's: t to the east, s to the north, both from the middle of
the ice. Its rim is a ring of 16 straight pieces, "facets": two long sides, two ends, three pieces round each corner. A place in it is
(facet, x along the facet, o): o metres outside the back edge of the last row, negative towards the ice.
"""
import math

from . import _facade
from ._builder import rot_of

MIDDLE = (-840.0, -252.5)                                 # the game's metres; as BARREL in tools/closeup/arena_fitrec.py
TILT = math.degrees(math.atan2(0.1456, 0.9894))           # the long axis against north
FAR = {0: 28.4, 22.5: 37.03, 45: 43.38, 67.5: 46.51, 90: 45.9}      # how far each facet's back edge is from the middle
ICE, HALL, UP = -4.5, 0.0, 5.1                            # heights: the ice, the lobby, the concourse
ROWS, DEEP, RISE, FIRST = 17, 0.83, 0.49, -4.0            # row k's tread lies at FIRST + RISE * k
RINK, ROUND = (30.48, 13.715), 6.71                       # half its length and width, the radius of its corners
SIDE, END = (-19.3, -7.1, 7.1, 19.3), (-6.0, 6.0)         # the aisles in the long sides and in the ends
AISLE = 1.2
SEAT = 0.51
TOP, TRUSS_FOOT = 19.5, 12.1                               # the top of the bowl's room; the undersides of the trusses
LOW = 5                                                   # rows left out over the ways in at the height of the ice


class Bowl:
    def __init__(self, b):
        self.c = b.local(*MIDDLE)
        n = b.local(MIDDLE[0] + math.sin(math.radians(TILT)) * 10, MIDDLE[1] - math.cos(math.radians(TILT)) * 10)
        self.ey = ((n[0] - self.c[0]) / 10, (n[1] - self.c[1]) / 10)
        self.ex = (self.ey[1], -self.ey[0])
        self.turn = math.degrees(math.atan2(self.ex[1], self.ex[0]))
        self.far = []
        for i in range(16):
            a = 22.5 * i % 180
            self.far.append(FAR[min(a, 180 - a)])

    def p(self, t, s):
        """The building's plan (u, v) of a place of the bowl."""
        return (self.c[0] + self.ex[0] * t + self.ey[0] * s, self.c[1] + self.ex[1] * t + self.ey[1] * s)

    def normal(self, i):
        a = math.radians(22.5 * (i % 16))
        return (math.cos(a), math.sin(a))

    def ts(self, i, x, o):
        c, s = self.normal(i)
        d = self.far[i % 16] + o
        return (c * d - s * x, s * d + c * x)

    def at(self, i, x, o):
        return self.p(*self.ts(i, x, o))

    def out(self, i):
        """The facet's outward direction on the building's plan."""
        c, s = self.normal(i)
        return (self.ex[0] * c + self.ey[0] * s, self.ex[1] * c + self.ey[1] * s)

    def span(self, i, o):
        """From where to where facet i runs, o outside its back edge."""
        d0, d1, d2 = (self.far[k % 16] + o for k in (i - 1, i, i + 1))
        c, s = math.cos(math.radians(22.5)), math.sin(math.radians(22.5))
        return -(d0 - d1 * c) / s, (d2 - d1 * c) / s

    def mid(self, i):
        a, b = self.span(i, 0)
        return (a + b) / 2

    def quad(self, i, x0, x1, o0, o1, gap=0.06):
        """The piece of facet i between x0 and x1 and o0 and o1 as a ring; None: to the facet's end, half a wall short of it."""
        q = []
        g = gap / math.cos(math.radians(11.25))
        for x, o in ((0, o0), (0, o1), (1, o1), (1, o0)):
            a, b = self.span(i, o)
            q.append(self.at(i, (a + g if x0 is None else x0) if x == 0 else (b - g if x1 is None else x1), o))
        return q

    def ring(self, o):
        return [self.at(i, self.span(i, o)[0], o) for i in range(16)]

    def band(self, first, last, o0, o1, gap=0.06):
        """Facets first to last in one piece between o0 and o1."""
        g = gap / math.cos(math.radians(11.25))
        inner = [self.at(first, self.span(first, o0)[0] + g, o0)] + [self.at(i, self.span(i, o0)[1], o0) for i in range(first, last)] + [self.at(last, self.span(last, o0)[1] - g, o0)]
        outer = [self.at(first, self.span(first, o1)[0] + g, o1)] + [self.at(i, self.span(i, o1)[1], o1) for i in range(first, last)] + [self.at(last, self.span(last, o1)[1] - g, o1)]
        return inner + outer[::-1]

    def along(self, i, x, o=0.0):
        """The number I.door and I.opening want for a place on a wall along facet i."""
        n = self.out(i)
        p = self.at(i, x, o)
        return p[0] if abs(n[1]) >= abs(n[0]) else p[1]

    def look(self, i, inward=True):
        n = self.out(i)
        return rot_of((-n[0], -n[1]) if inward else n)

    # ---- aisles, rows, seats

    def aisles(self):
        out = []
        for i in range(16):
            out += [(i, x) for x in (SIDE if i % 8 == 0 else END if i % 8 == 4 else (self.mid(i),))]
        return out


VOMITORIES = (2, 6, 14)                                   # facets with a way in at the height of the ice: north-east, north-west, south-east
BENCH = 3                                                 # rows that the benches and boxes take
CUTS = {0: (-6.4, 6.4, BENCH), 8: (-6.4, 6.4, BENCH)}     # the visitors' bench in the east; the home bench and the scorer in the west
BOX = {8: ((-14.6, -7.9, BENCH),)}                        # and the two penalty boxes beside it


def tread(k):
    return FIRST + RISE * k


def pieces(B, i, k):
    """The stretches of row k on facet i: [(from, to)], what is cut out left out. Row -1 stands on the floor behind the goals."""
    if i % 8 != 4 and k < 0 or i % 16 in VOMITORIES and k < LOW:
        return []
    a, b = B.span(i, (k + 1 - ROWS) * DEEP)
    a0, b0 = B.span(i, (k - ROWS) * DEEP)
    out = [(None, None)]
    for x0, x1, rows in ((CUTS[i],) if i in CUTS else ()) + BOX.get(i, ()):
        if k < rows:
            new = []
            for p, q in out:
                if (p is None or p < x0) and (q is None or q > x1):
                    new += [(p, x0), (x1, q)]
                else:
                    new.append((p, q))
            out = new
    return out


def blocks(B, i, k):
    """Where the seats of row k stand on facet i: [(first seat's middle, number)]."""
    o = (k + 1 - ROWS) * DEEP
    front = B.span(i, o - DEEP + 0.15)
    marks = [x for j, x in B.aisles() if j == i]
    out = []
    for p, q in pieces(B, i, k):
        lo, hi = front[0] + 0.04 if p is None else p + 0.03, front[1] - 0.04 if q is None else q - 0.03
        cuts = [lo] + [y for x in marks if lo < x < hi for y in (x - AISLE / 2, x + AISLE / 2)] + [hi]
        for a, b in zip(cuts[::2], cuts[1::2]):
            n = int((b - a) / SEAT + 1e-6)
            if n > 0:
                spare = b - a - n * SEAT
                at = a + spare / 2 if a != lo or b != hi else a + spare / 2
                out.append((at + SEAT / 2, n))
    return out
