"""What the furniture and fittings kit is drawn with (docs/plan-interiors.md, "The kit").

A part is a plain function that draws on a Part, `def chair_ladder(P, wood="oak", seat="rush")`,
registered with @part(name, group, ...) in one of the family modules beside this file (seating.py,
kitchen.py ...). Every family ends with `parts = family(__name__)`: that is the engine's hook, which
draws its parts, near and far, on the engine's kit K.

Two more ways to use a part:

    build("sofa_3", lod=0, fabric="teal")          the Part itself: faces, size, solids, lamps, seats
    fit(mesh, "bookcase_built", u, v, y, rot, w=1.6)   drawn into an I.mesh(r) of an area's module, made to
                                                   measure: any size or colour the function takes. y from
                                                   the pavement: r.y for a part that stands on the floor

A Part has
    faces    [(points, colour, shades)]: convex flat polygons of 3 to 8 points, counter-clockwise seen
             from the front; colour a Col; shades one 0..1 number a corner (corners, under seats, near
             the floor), to be multiplied into the colour
    size     (x0, x1, y0, y1, z0, z1) of everything drawn
    solids   [(x0, x1, y0, y1, z0, z1)]: what a player bumps into (nothing above 2 m, no rugs)
    lamps    [(x, y, z, power, (r, g, b))]: light sources, 1 = one ordinary room lamp
    seats    [(x, y, z, turn)]: where somebody can sit, y the seat's height, turn degrees round y

Coordinates: metres, x to the right, y up, z toward whoever faces the part's front. `mount` says
where the origin is: "floor" the middle of the footprint; "wall" the middle of its back edge, the
wall being the plane z = 0, y = 0 the floor unless the note says otherwise; "ceiling" the point it
hangs from, everything at y < 0; "top" the middle of its foot, for a table, a shelf or a counter.
A room's skirting stands 0.014 out of its wall: what can be looked into near the floor has its back at
z >= 0.018. Wall parts and what stands against a wall are open behind; the others are closed all round.

Colours. A parameter that is a colour takes a name of COLOURS or an (r, g, b), sRGB 0..255. A name
stands for a material too (wood, cloth, metal ...); "red/plain" is the same red as paint or plastic.
At most two parameters can be recoloured in each placement: info(name).tint, the first by `tint`.
A kit file holds 256 materials for all buildings together: settle() turns every colour into one of a few
lists and a shade, so the whole kit takes 160 and leaves the rest to the areas.

Levels of detail: 0 near, 1 far (beyond 12 m). The shapes below thin themselves out at level 1
(fewer sides, no chamfers, bends straightened, whatever is under a pixel or two dropped); a part
asks `if P.near` only for what the far one leaves out altogether.

Look at parts with `python3 tools/interiors/kit/_gallery.py out --shoot --only sofa,chair --views front,rear`;
magenta there is a face seen from behind. Drawn parts are kept in __pycache__ until a file here changes:
the first run after a change takes about a minute, the others five seconds.
"""
import collections
import contextlib
import functools
import hashlib
import importlib
import inspect
import itertools
import json
import math
import multiprocessing
import operator
import os
import pathlib
import random
import sys
import zlib

MATT, LAMP, GLASS, SCREEN, SIGN = 0, 1, 2, 3, 4
Col = collections.namedtuple("Col", "r g b slot kind tex k", defaults=(0, MATT, "plain", 1.0))
Col.__doc__ = """A colour: sRGB; slot 1 or 2 where it can be tinted; kind (MATT, LAMP shining with the
room's lamps, GLASS seen through, SCREEN, SIGN always lit); tex the engine's kind of material; k how
much darker or lighter than the material's own colour."""
Info = collections.namedtuple("Info", "name group mount tint params fn note")

COLOURS = {
    # woods
    "oak": (178, 134, 86), "oak_light": (204, 167, 118), "oak_dark": (124, 84, 50), "walnut": (98, 66, 45), "mahogany": (110, 55, 38),
    "cherry": (148, 84, 52), "maple": (216, 183, 139), "pine": (220, 184, 132), "beech": (211, 172, 126), "ebony": (46, 38, 34), "ply": (206, 172, 124),
    # paints and laminates
    "white": (240, 238, 232), "offwhite": (229, 224, 212), "cream": (226, 214, 186), "black": (36, 36, 37), "charcoal": (64, 66, 70),
    "grey": (142, 145, 148), "pale": (198, 200, 200), "smoke": (104, 108, 112), "sage": (134, 150, 128), "slate_blue": (84, 104, 128), "brick": (150, 78, 60),
    # metals
    "steel": (164, 168, 171), "stainless": (188, 192, 194), "chrome": (208, 213, 216), "aluminium": (190, 193, 195), "brass": (186, 150, 80),
    "bronze": (92, 72, 52), "iron": (42, 41, 40), "copper": (176, 104, 70),
    # cloth, leather, rush, carpet
    "navy": (46, 60, 94), "blue": (58, 92, 148), "red": (158, 44, 44), "burgundy": (108, 34, 44), "green": (70, 102, 80), "forest": (42, 68, 54),
    "teal": (54, 112, 118), "mustard": (198, 152, 62), "orange": (206, 112, 48), "beige": (198, 183, 156), "taupe": (144, 130, 114), "cloth": (122, 125, 130),
    "plum": (92, 58, 84), "tan": (156, 104, 62), "leather": (92, 60, 43), "hide": (44, 42, 42), "rush": (194, 166, 110), "linen": (224, 216, 199), "rose": (188, 132, 124),
    # stone, glass, ceramics, paper, plants
    "marble": (226, 224, 218), "marble_dark": (70, 74, 72), "granite": (92, 90, 90), "limestone": (206, 198, 180), "slate": (54, 62, 62), "terracotta": (182, 104, 72),
    "porcelain": (245, 245, 242), "glass": (176, 204, 208), "mirror": (190, 204, 210), "paper": (240, 236, 224), "cork": (188, 146, 98), "rubber": (40, 40, 42),
    "soil": (62, 46, 36), "leaf": (72, 112, 58), "leaf_dark": (46, 82, 48), "leaf_pale": (124, 150, 82), "water": (96, 140, 150),
    # signs, lamps, screens
    "sign_red": (198, 34, 32), "sign_green": (30, 122, 72), "sign_blue": (40, 86, 150), "sign_yellow": (238, 190, 40), "bulb": (255, 240, 206), "tube": (246, 248, 244),
    "flame": (255, 176, 74), "screen": (26, 32, 40),
}
_KIND = {"bulb": LAMP, "tube": LAMP, "flame": LAMP, "glass": GLASS, "screen": SCREEN}
_TEX = {k: t for t, ks in {
    "wood": "oak oak_light oak_dark walnut mahogany cherry maple pine beech ebony ply",
    "metal": "steel stainless aluminium brass copper bronze chrome",
    "fabric": "navy blue red burgundy green forest teal mustard orange beige taupe cloth plum rose linen",
    "stone": "marble marble_dark granite limestone"}.items() for k in ks.split()}
_SCALE = {"stone": 2.4, "metal": 1.0, "fabric": 1.0, "wood": 1.0}
_GLOSS = {"chrome": .9, "stainless": .5, "brass": .6, "copper": .6, "steel": .4, "aluminium": .4, "bronze": .4, "porcelain": .6, "marble": .4, "marble_dark": .5, "granite": .4,
          "leather": .25, "hide": .25, "tan": .25, "ebony": .5, "mirror": 1.0, "glass": .9, "screen": .8, "walnut": .15, "mahogany": .25, "cherry": .2}


def col(c, slot=0, kind=None):
    """A Col from a name, "name/texture", an (r, g, b) or a Col."""
    if isinstance(c, Col):
        return c
    if isinstance(c, str):
        c, _, tex = c.partition("/")
        if c not in COLOURS:
            raise KeyError(f"no colour {c!r} in the kit")
        return Col(*COLOURS[c], slot, _KIND.get(c, MATT) if kind is None else kind, tex or _TEX.get(c, "plain"))
    return Col(*c, slot, kind or MATT)


def shade(c, k):
    """The colour made darker (k < 1) or lighter (k > 1, toward white); its slot and kind stay."""
    c = col(c)
    if k <= 1:
        return c._replace(k=c.k * k)
    k = min(1.0, k - 1)
    return c._replace(r=c.r + (255 - c.r) * k, g=c.g + (255 - c.g) * k, b=c.b + (255 - c.b) * k)


def mix(a, b, k):
    """a with a share k of b; a's slot and kind."""
    a, b = [[q.r * q.k, q.g * q.k, q.b * q.k] for q in (col(a), col(b))], col(a)
    p, q = a
    return b._replace(r=p[0] + (q[0] - p[0]) * k, g=p[1] + (q[1] - p[1]) * k, b=p[2] + (q[2] - p[2]) * k, k=1.0)


def lit(c):
    """The colour as a lamp."""
    return col(c)._replace(kind=LAMP)


def sign(c):
    """The colour as a sign that is always lit."""
    return col(c)._replace(kind=SIGN)


def rgb(c):
    """What the eye sees: (r, g, b), 0..255."""
    c = col(c)
    return (c.r * c.k, c.g * c.k, c.b * c.k)


def pane(c="glass"):
    """The colour as see-through glass."""
    return col(c)._replace(kind=GLASS)


def rng(*key):
    """A random.Random that is the same on every machine for the same key."""
    return random.Random(zlib.crc32("|".join(map(str, key)).encode()))


def arc(cx, cy, r, a0, a1, n, ry=None):
    """n + 1 points on an arc from a0 to a1 degrees, counter-clockwise from +x."""
    ry = r if ry is None else ry
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def curve(p0, p1, p2, n=4):
    """Points on a quadratic curve from p0 to p2, pulled toward p1 (in as many dimensions as given)."""
    out = []
    for k in range(n + 1):
        t = k / n
        out.append(tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c for a, b, c in zip(p0, p1, p2)))
    return out


def rounded(w, h, r, n=3, x=0.0, y=0.0):
    """The outline of a w x h rectangle round (x, y) with corners of radius r."""
    out = []
    for sx, sy, a in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        out += arc(x + sx * (w / 2 - r), y + sy * (h / 2 - r), r, a, a + 90, n)
    return out


def _area(p):
    return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2


def _sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _add(a, b, k=1.0):
    return (a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k)


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _unit(a):
    L = math.sqrt(_dot(a, a)) or 1.0
    return (a[0] / L, a[1] / L, a[2] / L)


def normal(pts):
    """The unit normal of a polygon (Newell)."""
    x = y = z = 0.0
    for i, q in enumerate(pts):
        p = pts[i - 1]
        x += (p[1] - q[1]) * (p[2] + q[2])
        y += (p[2] - q[2]) * (p[0] + q[0])
        z += (p[0] - q[0]) * (p[1] + q[1])
    return _unit((x, y, z))


def _thin(pts, tol):
    """The path with the points left out that lie within tol of it (Douglas and Peucker)."""
    if len(pts) < 3:
        return list(pts)
    a, b = pts[0], pts[-1]
    d = [q - p for p, q in zip(a, b)]
    L = math.sqrt(sum(x * x for x in d))
    worst, at = 0.0, 0
    for i in range(1, len(pts) - 1):
        v = [q - p for p, q in zip(a, pts[i])]
        t = max(0.0, min(1.0, sum(x * y for x, y in zip(v, d)) / (L * L))) if L > 1e-9 else 0.0
        e = math.sqrt(sum((x - t * y) ** 2 for x, y in zip(v, d)))
        if e > worst:
            worst, at = e, i
    if worst <= tol:
        return [a, b]
    return _thin(pts[:at + 1], tol)[:-1] + _thin(pts[at:], tol)


def _convex(p):
    n = len(p)
    return all((p[(i + 1) % n][0] - p[i][0]) * (p[(i + 2) % n][1] - p[(i + 1) % n][1]) - (p[(i + 1) % n][1] - p[i][1]) * (p[(i + 2) % n][0] - p[(i + 1) % n][0]) > -1e-9 for i in range(n))


def pieces(p, most=8):
    """A simple outline, counter-clockwise, cut into convex pieces of at most `most` points."""
    p = [q for i, q in enumerate(p) if math.dist(q, p[i - 1]) > 2e-4]
    if len(p) < 3 or _area(p) < 1e-8:
        return []
    if _convex(p):
        out = []
        while len(p) > most:
            out.append(p[:most])
            p = [p[0]] + p[most - 1:]
        return out + [p]
    tris, q = [], list(p)
    while len(q) > 3:
        for i in range(len(q)):
            a, b, c = q[i - 1], q[i], q[(i + 1) % len(q)]
            if (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 1e-10:
                continue
            t = (a, b, c)
            if any(r not in t and all((t[j][0] - t[j - 1][0]) * (r[1] - t[j - 1][1]) - (t[j][1] - t[j - 1][1]) * (r[0] - t[j - 1][0]) >= 0 for j in range(3)) for r in q):
                continue
            tris.append([a, b, c])
            del q[i]
            break
        else:
            break
    tris.append(q)
    done = []                      # put triangles back together while the piece stays convex
    while tris:
        a = tris.pop()
        again = True
        while again:
            again = False
            for k, b in enumerate(tris):
                j = _join(a, b)
                if j and len(j) <= most and _convex(j):
                    a, again = j, True
                    del tris[k]
                    break
        done.append(a)
    return done


def _join(a, b):
    for i in range(len(a)):
        for j in range(len(b)):
            if a[i - 1] == b[j] and a[i] == b[j - 1]:
                return a[i:] + a[:i] + (b[j:] + b[:j])[1:-1]
    return None


class Part:
    """What a part's function draws on. All sizes in metres, in the frame of the enclosing at()."""

    def __init__(self, lod=0, mount="floor"):
        self.lod, self.near, self.mount = lod, lod == 0, mount
        self.faces, self.solids, self.lamps, self.seats = [], [], [], []
        self.soft = 1.0            # how strong the soft shade is; less for folded cloth
        self._m = ((1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0))
        self._flip = False

    # -- placing ------------------------------------------------------------------------------

    @contextlib.contextmanager
    def at(self, x=0.0, y=0.0, z=0.0, ry=0.0, rx=0.0, rz=0.0, s=1.0, mirror=False):
        """Draw in a frame moved to (x, y, z), turned rz, then rx, then ry degrees; mirror: x and -x change."""
        old = self._m, self._flip
        cx, sx, cy, sy, cz, sz = [f(math.radians(a)) for a in (rx, ry, rz) for f in (math.cos, math.sin)]
        s = (s, s, s) if isinstance(s, (int, float)) else s
        f = (-s[0] if mirror else s[0], s[1], s[2])
        r = ((cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx), (cx * sz, cx * cz, -sx), (-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx))
        n = tuple(tuple(r[i][j] * f[j] for j in range(3)) + ((x, y, z)[i],) for i in range(3))
        m = self._m
        self._m = tuple(tuple(sum(m[i][k] * n[k][j] for k in range(3)) + (m[i][3] if j == 3 else 0) for j in range(4)) for i in range(3))
        self._flip = self._flip != mirror
        try:
            yield self
        finally:
            self._m, self._flip = old

    def _to(self, p):
        a, b, c = self._m
        return (a[0] * p[0] + a[1] * p[1] + a[2] * p[2] + a[3], b[0] * p[0] + b[1] * p[1] + b[2] * p[2] + b[3], c[0] * p[0] + c[1] * p[1] + c[2] * p[2] + c[3])

    # -- what is not drawn --------------------------------------------------------------------

    def solid(self, x0, x1, y0, y1, z0, z1):
        """A box the player bumps into (turned frames take the box round it)."""
        q = [self._to((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        self.solids.append(tuple(f(p[i] for p in q) for i in range(3) for f in (min, max)))

    def lamp(self, x, y, z, strength=1.0, c="bulb"):
        self.lamps.append((*self._to((x, y, z)), strength, tuple(col(c)[:3])))

    def seat(self, x, y, z, turn=0.0):
        o, d = self._to((x, y, z)), self._to((x + math.sin(math.radians(turn)), y, z + math.cos(math.radians(turn))))
        self.seats.append((*o, math.degrees(math.atan2(d[0] - o[0], d[2] - o[2]))))

    # -- faces --------------------------------------------------------------------------------

    def poly(self, c, pts, two=False):
        """A flat convex polygon, counter-clockwise seen from its front. two=True: seen from both sides."""
        q = []
        for p in pts:
            if not q or math.dist(p, q[-1]) > 2e-4:
                q.append(tuple(p))
        if len(q) > 1 and math.dist(q[0], q[-1]) <= 2e-4:
            q.pop()
        if len(q) < 3:
            return
        c = col(c)
        w = [self._to(p) for p in q]
        if self._flip:
            w.reverse()
        if len(w) == 4:            # a bent quad goes as two triangles
            n = normal(w)
            if abs(_dot(_sub(w[2], w[0]), n)) + abs(_dot(_sub(w[1], w[0]), n)) + abs(_dot(_sub(w[3], w[0]), n)) > 1.2e-3:
                k = 0 if math.dist(w[0], w[2]) <= math.dist(w[1], w[3]) else 1
                w = w[k:] + w[:k]
                for t in (w[:3], [w[0], w[2], w[3]]):
                    self._keep(c, t, two)
                return
        self._keep(c, w, two)

    def _keep(self, c, w, two):
        a = [0.0, 0.0, 0.0]
        for i in range(1, len(w) - 1):
            a = _add(a, _cross(_sub(w[i], w[0]), _sub(w[i + 1], w[0])))
        if _dot(a, a) < 1e-12:
            return
        if not self.near:          # beyond 12 m: nothing thinner than a pixel, no undersides, nothing that faces the wall
            A, L = math.sqrt(_dot(a, a)) / 2, max(math.dist(w[i], w[i - 1]) for i in range(len(w)))
            if A / L * (2 if len(w) == 3 else 1) < .014 or A < 1.2e-4 or (self.mount == "wall" and a[2] < -.95 * 2 * A and not two) or (a[1] < -.95 * 2 * A and self.mount != "ceiling" and w[0][1] < 1.3 and not two):
                return
        self.faces.append((tuple(w), c, None))
        if two:
            self.faces.append((tuple(reversed(w)), c, None))

    def shape(self, c, pts, to3, two=False):
        """A flat outline of 2D points, convex or not; to3 puts a 2D point in space and must keep
        the outline counter-clockwise seen from the front."""
        pts = list(pts) if _area(pts) > 0 else list(reversed(pts))
        for p in pieces(pts):
            self.poly(c, [to3(*q) for q in p], two)

    # -- boxes --------------------------------------------------------------------------------

    def box(self, c, x0, x1, y0, y1, z0, z1, skip="", only=None):
        """A block. skip / only: letters of faces: f front (+z), k back, l r sides, t top, b bottom.
        A bottom on the floor (y0 = 0 in the part's own frame) is left out. c may be a dict of
        colours by letter, "" for the rest."""
        if not only and min(x1 - x0, y1 - y0, z1 - z0) < 4e-4:
            return
        if not self.near and max(x1 - x0, y1 - y0, z1 - z0) < 0.045:
            return
        if abs(y0) <= 1e-6 and self._m[1] == (0, 1, 0, 0) and self.mount != "ceiling":
            skip += "b"
        p = {"f": ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), "k": ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)),
             "r": ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), "l": ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)),
             "t": ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)), "b": ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))}
        for f in only or "fkrltb":
            if f not in skip:
                self.poly(c.get(f, c.get("")) if isinstance(c, dict) else c, p[f])

    def bev(self, c, x0, x1, y0, y1, z0, z1, r=0.01, edges="tvb", skip=""):
        """A block with chamfered edges r wide: t the four round the top, b round the bottom, v the
        upright ones (44 triangles with all of them). A plain box at the far level of detail."""
        r = min(r, (x1 - x0) / 2 - 1e-3, (y1 - y0) / 2 - 1e-3, (z1 - z0) / 2 - 1e-3)
        if not self.near and r < 0.05 or r < 5e-4:
            return self.box(c, x0, x1, y0, y1, z0, z1, skip)
        if abs(y0) <= 1e-6 and self._m[1] == (0, 1, 0, 0) and self.mount != "ceiling":
            skip += "b"
        X, Y, Z, v = (x0, x1), (y0, y1), (z0, z1), "v" in edges
        got = {}
        for i in (0, 1):
            for j in (0, 1):
                h = ("b", "t")[j] in edges
                for k in (0, 1):
                    x, y, z, dx, dy, dz = X[i], Y[j], Z[k], r * (1 - 2 * i), r * (1 - 2 * j), r * (1 - 2 * k)
                    got[i, j, k] = ((x, y + dy * h, z + dz * v), [(x + dx, y, z + dz)] if h else [(x, y, z + dz), (x + dx, y, z)] if v else [(x, y, z)], (x + dx * v, y + dy * h, z))
        q = lambda i, j, k, f: got[i, j, k][f]
        for i, f in ((1, "r"), (0, "l")):
            if f not in skip:
                s = [q(i, 0, 1, 0), q(i, 0, 0, 0), q(i, 1, 0, 0), q(i, 1, 1, 0)]
                self.poly(c, s if i else s[::-1])
        for k, f in ((1, "f"), (0, "k")):
            if f not in skip:
                s = [q(0, 0, k, 2), q(1, 0, k, 2), q(1, 1, k, 2), q(0, 1, k, 2)]
                self.poly(c, s if k else s[::-1])
        for j, f in ((1, "t"), (0, "b")):
            if f not in skip:
                s = [p for i in (0, 1) for k in (0, 1) for p in q(i, j, k, 1)]
                mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
                s.sort(key=lambda p: math.atan2(mz - p[2], p[0] - mx))
                self.poly(c, s if j else s[::-1])
        if v:
            for i, k in ((1, 1), (1, 0), (0, 0), (0, 1)):
                a, b = (2, 0) if i == k else (0, 2)
                self.poly(c, [q(i, 0, k, a), q(i, 0, k, b), q(i, 1, k, b), q(i, 1, k, a)])
        for j, f in ((1, "t"), (0, "b")):
            if f in edges and not (f == "b" and "b" in skip):
                for k in (0, 1):
                    s = [q(0, j, k, 2), q(1, j, k, 2), q(1, j, k, 1)[0], q(0, j, k, 1)[0]]
                    self.poly(c, s if (j == 1) == (k == 1) else s[::-1])
                for i in (0, 1):
                    s = [q(i, j, 1, 0), q(i, j, 0, 0), q(i, j, 0, 1)[0], q(i, j, 1, 1)[0]]
                    self.poly(c, s if (j == 1) == (i == 1) else s[::-1])
                if v:
                    for i in (0, 1):
                        for k in (0, 1):
                            s = [q(i, j, k, 0), q(i, j, k, 1)[0], q(i, j, k, 2)]
                            self.poly(c, s if (i + j + k) % 2 else s[::-1])

    def cushion(self, c, x0, x1, y0, y1, z0, z1, r=0.035, crown=0.02, edges="tvb", skip=""):
        """A stuffed cushion: chamfered, its top swelling by `crown` in the middle."""
        if not self.near:
            return self.box(c, x0, x1, y0, y1 + crown * .5, z0, z1, skip)
        self.bev(c, x0, x1, y0, y1, z0, z1, r, edges, skip + "t")
        a = [(x0 + r, y1, z1 - r), (x1 - r, y1, z1 - r), (x1 - r, y1, z0 + r), (x0 + r, y1, z0 + r)]
        ix, iz = (x1 - x0) * .24, (z1 - z0) * .24
        b = [(x0 + ix, y1 + crown, z1 - iz), (x1 - ix, y1 + crown, z1 - iz), (x1 - ix, y1 + crown, z0 + iz), (x0 + ix, y1 + crown, z0 + iz)]
        for i in range(4):
            self.poly(c, [a[i - 1], a[i], b[i], b[i - 1]])
        self.poly(c, b)

    # -- turned, drawn out, bent ---------------------------------------------------------------

    def lathe(self, c, prof, x=0.0, y=0.0, z=0.0, axis="y", n=8, turn=None, sweep=360.0, caps=""):
        """A turned piece. prof: (radius, distance along the axis) points, going up on the outside,
        in over a rim and down on the inside. caps: "0" closes its first end, "1" its last."""
        if isinstance(c, list) and len(c) != len(prof) - 1:
            raise ValueError(f"{len(c)} colours for the {len(prof) - 1} bands of a turned piece")
        if not self.near:
            big = max(p[0] for p in prof)
            n = min(max(4 if big < .07 else 6 if big < .12 else 8 if big < .25 else 10, (n + 1) // 2), n)
            if isinstance(c, list):                        # thin each band of one colour by itself
                cuts = [i for i in range(len(prof)) if i in (0, len(prof) - 1) or c[i - 1] != c[i]]
                bands = [(c[a], _thin(prof[a:b + 1], .018)) for a, b in zip(cuts, cuts[1:])]
                c = [q for q, p in bands for _ in p[1:]]
                prof = prof[:1] + [q for _, p in bands for q in p[1:]]
            else:
                prof = _thin(prof, .018)
            i = 1
            while i < len(prof) and len(prof) > 2:         # a rim too thin to keep must not leave a slit
                if .0 < math.dist(prof[i - 1], prof[i]) < .014:
                    del prof[i if i < len(prof) - 1 else i - 1]
                    if isinstance(c, list):
                        c = c[:i - 1] + c[i:]
                else:
                    i += 1
            if max(p[0] for p in prof) < .016:
                if axis == "y" and abs(prof[-1][1] - prof[0][1]) > .2 and big > .005:
                    self.tube(c[len(c) // 2] if isinstance(c, list) else c, [(x, y + prof[0][1], z), (x, y + prof[-1][1], z)], max(big, .010))
                return
        e = {"y": ((1, 0, 0), (0, 0, -1), (0, 1, 0)), "z": ((1, 0, 0), (0, 1, 0), (0, 0, 1)), "x": ((0, 1, 0), (0, 0, 1), (1, 0, 0))}[axis]
        n = max(2, round(n * sweep / 360)) if sweep < 360 else n
        turn = (180 / n if sweep >= 360 else 0) if turn is None else turn
        an = [math.radians(turn + sweep * k / n) for k in range(n + 1)]

        def V(a, r, t):
            u, v = r * math.cos(a), r * math.sin(a)
            return (x + e[0][0] * u + e[1][0] * v + e[2][0] * t, y + e[0][1] * u + e[1][1] * v + e[2][1] * t, z + e[0][2] * u + e[1][2] * v + e[2][2] * t)
        cs = c if isinstance(c, list) else [c] * (len(prof) - 1)
        for (r0, t0), (r1, t1), cc in zip(prof, prof[1:], cs):
            if r0 < 3e-4 and r1 < 3e-4:
                continue
            if not self.near and axis == "y" and max(r0, r1) < .02 and abs(t1 - t0) > .2:      # a pole
                self.tube(cc, [(x, y + t0, z), (x, y + t1, z)], max(r0, r1, .0108), 4, caps=False)
                continue
            for k in range(n):
                self.poly(cc, [V(an[k], r0, t0), V(an[k + 1], r0, t0), V(an[k + 1], r1, t1), V(an[k], r1, t1)])
        for w, (r, t), rev in (("0", prof[0], True), ("1", prof[-1], False)):
            if w in caps and r > 3e-4:
                p = [V(a, r, t) for a in an[:n]]
                cc = cs[0] if rev else cs[-1]
                p = p[::-1] if rev else p
                while len(p) > 8:
                    self.poly(cc, p[:8])
                    p = [p[0]] + p[7:]
                self.poly(cc, p)

    def cyl(self, c, x, y, z, r, h, n=8, r1=None, axis="y", caps="1", turn=None):
        """A cylinder or cone from (x, y, z) h along its axis."""
        self.lathe(c, [(r, 0), (r if r1 is None else r1, h)], x, y, z, axis, n, turn, caps=caps)

    def ball(self, c, x, y, z, r, n=8, squash=1.0):
        k = 4 if self.near and n >= 8 else 3
        self.lathe(c, [(r * math.sin(math.pi * i / k), -r * squash * math.cos(math.pi * i / k)) for i in range(k + 1)], x, y, z, "y", n)

    def ext(self, c, outline, a0, a1, axis="z", caps="01", skip=()):
        """An outline carried from a0 to a1 along an axis: (x, y) points along z, (z, y) points
        along x, (x, z) points along y. caps "0", "1": its ends. skip: numbers of edges left out
        (edge i runs from point i to the next), in the order given."""
        to = {"z": lambda u, v, t: (u, v, t), "x": lambda u, v, t: (t, v, u), "y": lambda u, v, t: (u, t, v)}[axis]
        n = len(outline)
        ccw = (_area(outline) > 0) == (axis == "z")
        for i in range(n):
            if i in skip:
                continue
            p, q = outline[i], outline[(i + 1) % n]
            s = [to(*p, a0), to(*q, a0), to(*q, a1), to(*p, a1)]
            self.poly(c, s if ccw else s[::-1])
        pts = list(outline) if (_area(outline) > 0) else list(reversed(outline))
        for w, a in (("0", a0), ("1", a1)):
            if w in caps:
                for p in pieces(pts):
                    s = [to(*q, a) for q in p]
                    self.poly(c, s if (w == "1") == (axis == "z") else s[::-1])

    def run(self, c, prof, x0, x1, caps="", back=0.0):
        """A moulding along x that faces +z: prof is (z, y) points from its foot round the front to
        its top. caps: "0" the left end, "1" the right one, closed back to z = back."""
        if not self.near:
            prof = _thin(prof, .012)
        cs = c if isinstance(c, list) else [c] * (len(prof) - 1)
        for (z0, y0), (z1, y1), cc in zip(prof, prof[1:], cs):
            self.poly(cc, [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)])
        shut = [(back, prof[0][1])] + list(prof) + [(back, prof[-1][1])]
        if "1" in caps:
            self.shape(cs[0], [(-a, b) for a, b in shut], lambda a, b: (x1, b, -a))
        if "0" in caps:
            self.shape(cs[0], shut, lambda a, b: (x0, b, a))

    def tube(self, c, path, r, n=5, caps=True, closed=False):
        """A bar along points, bends mitred. r: a radius, a list of radii (one a point), or (across,
        deep): a flat bar; across is level unless the bar goes up, then it is along x."""
        if not self.near:
            big = max(r) / 2 if isinstance(r, tuple) else max(r) if isinstance(r, list) else r
            if big < .0108 and max(p[1] for p in path) - min(p[1] for p in path) < .15 or big < .004:
                return
            if big < .0108 and not isinstance(r, tuple):   # a rod that is kept is kept a pixel wide
                r = [.0108] * len(r) if isinstance(r, list) else .0108
            if isinstance(r, list):
                k = _thin([(*p, q) for p, q in zip(path, r)], .02)
                path, r = [p[:3] for p in k], [p[3] for p in k]
            elif not closed:
                path = _thin(path, .025)
            caps, n = caps and big > .03, 3 if big < .03 else min(n, 4)
        if isinstance(r, tuple):
            a, b = r[0] / 2, r[1] / 2
            sec = [(a, -b), (a, b), (-a, b), (-a, -b)]
        else:
            sec = [(math.cos(2 * math.pi * (k + .5) / n), math.sin(2 * math.pi * (k + .5) / n)) for k in range(n)]
        rad = r if isinstance(r, list) else [1.0 if isinstance(r, tuple) else r] * len(path)
        keep = [i for i in range(len(path)) if i == 0 or math.dist(path[i], path[i - 1]) > 1e-3]
        path, rad = [path[i] for i in keep], [rad[i] for i in keep]
        m = len(path)
        if m < 2:
            return
        segs = m if closed else m - 1
        ds = [_unit(_sub(path[(i + 1) % m], path[i])) for i in range(segs)]
        d = ds[0]
        t = (0.0, 0.0, 1.0) if abs(d[1]) > .9 else _unit(_add((0.0, 1.0, 0.0), d, -d[1]))
        first = last = None
        for i in range(segs):
            d = ds[i]
            if i:
                p = ds[i - 1]
                ax, k = _cross(p, d), _dot(p, d)
                if k > -.999:
                    t = _add(_add((t[0] * k, t[1] * k, t[2] * k), _cross(ax, t)), ax, _dot(ax, t) / (1 + k))
            s = _cross(t, d)
            pair = []
            for end, j in ((0, i), (1, (i + 1) % m)):
                nb = (ds[(i - 1) % segs] if end == 0 else ds[(i + 1) % segs]) if closed or 0 < i + end < segs else d
                bis = _unit(_add(d, nb))
                k = max(_dot(d, bis), .3)
                ring = []
                for a, b in sec:
                    v = _add((s[0] * a * rad[j], s[1] * a * rad[j], s[2] * a * rad[j]), t, b * rad[j])
                    ring.append(_add(_add(path[j], v), d, -_dot(v, bis) / k))
                pair.append(ring)
            for k in range(len(sec)):
                j = (k + 1) % len(sec)
                self.poly(c, [pair[0][k], pair[0][j], pair[1][j], pair[1][k]])
            first, last = first or pair[0], pair[1]
        if caps and not closed:
            self.poly(c, first[::-1])
            self.poly(c, last)

    def leg(self, c, a, b, r0, r1=None, n=4):
        """A straight leg from a to b, r0 thick (half its width) at a and r1 at b, square with n = 4."""
        r1 = r0 if r1 is None else r1
        k = math.sqrt(2) if n == 4 else 1.0
        path = [a, b]
        if not self.near and n == 4:
            k = 1.15
        self.tube(c, path, [r0 * k, r1 * k], n)

    def sheet(self, c, rows, two=False, thick=0.0, edge=None):
        """A surface through rows of points (from the bottom row up, each from left to right, seen
        from its front). two: seen from both sides. thick: a second surface that far behind, with
        its edges closed: moulded seats, cushions, curtains that show their back."""
        h, w = len(rows), len(rows[0])
        for i in range(h - 1):
            for j in range(w - 1):
                self.poly(c, [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], two and not thick)
        if not thick:
            return
        nr = [[(0.0, 0.0, 0.0)] * w for _ in range(h)]
        for i in range(h - 1):
            for j in range(w - 1):
                n = normal([rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]])
                for a, b in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)):
                    nr[a][b] = _add(nr[a][b], n)
        bk = [[_add(rows[i][j], _unit(nr[i][j]), -thick) for j in range(w)] for i in range(h)]
        for i in range(h - 1):
            for j in range(w - 1):
                self.poly(c, [bk[i][j + 1], bk[i][j], bk[i + 1][j], bk[i + 1][j + 1]])
        rim = [(0, j) for j in range(w)] + [(i, w - 1) for i in range(1, h)] + [(h - 1, j) for j in range(w - 2, -1, -1)] + [(i, 0) for i in range(h - 2, 0, -1)]
        for a, b in zip(rim, rim[1:] + rim[:1]):
            self.poly(edge or c, [bk[a[0]][a[1]], bk[b[0]][b[1]], rows[b[0]][b[1]], rows[a[0]][a[1]]])

    # -- things found everywhere ----------------------------------------------------------------

    def panel(self, c, x0, x1, y0, y1, z, rim=0.06, sink=0.008, mould=0.014, c2=None):
        """The front of a framed panel in the plane z: stiles and rails `rim` wide (or (side, bottom,
        top)), a bevelled edge, the field sunk behind. sink < 0: a raised field. 18 triangles, 2 far where the field hardly differs."""
        c2 = c2 or c
        if not self.near:
            if sink < .02 and c2 == c:
                return self.poly(c, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)])
            mould = 0
        s, b, t = rim if isinstance(rim, tuple) else (rim, rim, rim)
        a = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        i = [(x0 + s, y0 + b), (x1 - s, y0 + b), (x1 - s, y1 - t), (x0 + s, y1 - t)]
        d = [(x0 + s + mould, y0 + b + mould), (x1 - s - mould, y0 + b + mould), (x1 - s - mould, y1 - t - mould), (x0 + s + mould, y1 - t - mould)]
        # rails over the full width, stiles between them, as joiners' faces: no slanting mitres
        for q in ((a[0], a[1], (x1, i[0][1]), (x0, i[0][1])), ((x0, i[2][1]), (x1, i[2][1]), a[2], a[3]),
                  ((x0, i[0][1]), i[0], i[3], (x0, i[3][1])), (i[1], (x1, i[1][1]), (x1, i[2][1]), i[2])):
            self.poly(c, [(*p, z) for p in q])
        for k in range(4 if self.near else 0):
            j = (k + 1) % 4
            self.poly(c2, [(*i[k], z), (*i[j], z), (*d[j], z - sink), (*d[k], z - sink)])
        self.poly(c2, [(*p, z - sink) for p in d])

    def knob(self, c, x, y, z, r=0.014):
        if self.near:
            self.lathe(c, [(r * .5, 0), (r * .45, r * .7), (r, r * 1.2), (r * .7, r * 2)], x, y, z, "z", 6, caps="1")

    def pull(self, c, x, y, z, w=0.1, up=False, r=0.005, out=0.028):
        """A bar handle, level or upright."""
        if self.near:
            a, b = -w / 2, w / 2
            p = [(a, 0, 0), (a, 0, out), (b, 0, out), (b, 0, 0)]
            self.tube(c, [(x, y + q[0], z + q[2]) if up else (x + q[0], y, z + q[2]) for q in p], (2 * r, 2 * r), caps=False)

    def feet(self, c, x0, x1, z0, z1, y, r=0.02, r1=None, splay=0.0, n=4):
        """Four legs from the corners of a rectangle at height y down to the floor."""
        for sx, x in ((-1, x0), (1, x1)):
            for sz, z in ((-1, z0), (1, z1)):
                self.leg(c, (x + sx * splay, 0, z + sz * splay), (x, y, z), r if r1 is None else r1, r, n)

    def well(self, c, x0, x1, z0, z1, y, depth, taper=0.02, drain="chrome", c2=None):
        """The inside of a sink let into a top at height y: four sloping sides, a floor, a drain."""
        a = [(x0, z1), (x1, z1), (x1, z0), (x0, z0)]
        b = [(x0 + taper, z1 - taper), (x1 - taper, z1 - taper), (x1 - taper, z0 + taper), (x0 + taper, z0 + taper)]
        for i in range(4):
            j = (i + 1) % 4
            self.poly(shade(c, .9), [(a[j][0], y, a[j][1]), (a[i][0], y, a[i][1]), (b[i][0], y - depth, b[i][1]), (b[j][0], y - depth, b[j][1])][::-1])
        self.poly(shade(c2 or c, .8), [(p[0], y - depth, p[1]) for p in b])
        if drain and self.near:
            self.cyl(drain, (x0 + x1) / 2, y - depth, (z0 + z1) / 2, .024, .0025, 8)

    def ring(self, c, outer, inner, y):
        """A level surface at height y round a rectangular hole: outer and inner are (x0, x1, z0, z1)."""
        (a, b, e, f), (g, h, i, j) = outer, inner
        for x0, x1, z0, z1 in ((a, b, j, f), (a, b, e, i), (a, g, i, j), (h, b, i, j)):
            if x1 - x0 > 1e-4 and z1 - z0 > 1e-4:
                self.poly(c, [(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)])

    def tap(self, c, x, y, z, h=.22, reach=.17, lever=True):
        """A swan-neck tap whose foot is at (x, y, z), its spout toward +z."""
        if not self.near:
            return self.tube(c, [(x, y, z), (x, y + h, z), (x, y + h, z + reach)], .013, 3)
        self.lathe(c, [(.026, 0), (.026, .008), (.014, .014), (.013, .05)], x, y, z, n=8)
        r = reach / 2
        self.tube(c, [(x, y + .04, z), (x, y + h - r, z)] + [(x, y + h - r + r * math.sin(math.radians(q)), z + r - r * math.cos(math.radians(q))) for q in (40, 80, 120, 160)] + [(x, y + h - r - .03, z + reach)], .0095, 6)
        if lever:
            self.tube(c, [(x, y + .035, z), (x + .035, y + .04, z), (x + .075, y + .065, z)], .006, 5)

    def text(self, c, words, x, y, z, h, w=None, bold=.17):
        """Plain block capitals and figures standing on y, centred on x, in the plane z: for generic
        words only (EXIT, CAFE, 1 to 9). Returns the width."""
        w = w or h * .58
        gap = h * .2
        L = sum((w * .35 if q in " I1" else w) + gap for q in words) - gap
        x -= L / 2
        t = h * bold
        for q in words:
            k = w * .35 if q in " I1" else w
            for s in _GLYPHS.get(q, ()):
                if len(s) == 4:                                    # an upright rectangle
                    a, b, u, v = s
                    x0, x1 = x + a * (k - t), x + b * (k - t) + t
                    y0, y1 = y + u * (h - t), y + v * (h - t) + t
                    self.poly(c, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)])
                else:                                             # a slanting stroke
                    a, u, b, v, _ = s
                    if v < u:
                        a, u, b, v = b, v, a, u
                    x0, x1, y0, y1 = x + a * (k - t), x + b * (k - t), y + u * h, y + v * h
                    self.poly(c, [(x0, y0, z), (x0 + t, y0, z), (x1 + t, y1, z), (x1, y1, z)])
            x += k + gap
        return L

    def books(self, x0, x1, y, z0, z1, h, key, full=1.0, wide=(.018, .046), colours=None, sets=0.0):
        """A row of books standing on y between x0 and x1, spines toward +z near z1, h the space
        above the shelf. full: how much of the row is filled. sets: how likely a book is the next volume
        of the one before it."""
        R = rng("books", key)
        cs = [col(q) for q in (colours or BOOKS)]
        end = x0 + (x1 - x0) * full
        if not self.near:                     # a few blocks in the colours of many books
            n = max(1, round((end - x0) / .6))
            for i in range(n):
                c = mix(mix(R.choice(cs), R.choice(cs), .5), (112, 94, 78), .45)
                self.box(c, x0 + (end - x0) * i / n, x0 + (end - x0) * (i + 1) / n, y, y + h * R.uniform(.76, .84), z1 - .16, z1 - .01, only="f")
            return
        row, x = [], x0
        while x < end - .012:
            w = min(R.uniform(*wide), end - x)
            same = row and R.random() < sets
            row.append((x, x + w - .0012, *(row[-1][2:] if same else (h * R.uniform(.66, .93), z1 - .004 - (R.uniform(.006, .02) if R.random() < .25 else 0), shade(R.choice(cs), R.choice((.8, .9, 1.0)))))))
            x += w
        eye = self._to((0, y, 0))[1]
        for i, (a, b, t, f, c) in enumerate(row):
            lt = i == 0 or row[i - 1][2] < t - .008 or row[i - 1][3] < f - .003
            rt = i == len(row) - 1 or row[i + 1][2] < t - .008 or row[i + 1][3] < f - .003
            self.box({"": c, "t": "paper"}, a, b, y, y + t, f - min(z1 - z0, t * .72), f, skip="kb" + ("" if lt else "l") + ("" if rt else "r") + ("t" if eye > 1.7 else ""))
            if R.random() < .4 and b - a > .02 and .3 < eye < 2:     # a title band
                q = y + t * R.uniform(.55, .75)
                self.poly(shade(c, 1.55) if R.random() < .7 else col("brass"), [(a + .001, q, f + .0008), (b - .0015, q, f + .0008), (b - .0015, q + t * .12, f + .0008), (a + .001, q + t * .12, f + .0008)])

    # -- done ------------------------------------------------------------------------------------

    @property
    def size(self):
        p = [q for f in self.faces for q in f[0]]
        return tuple(f(q[i] for q in p) for i in range(3) for f in (min, max)) if p else (0,) * 6

    @property
    def triangles(self):
        return sum(len(f[0]) - 2 for f in self.faces)


# block letters: (x0, x1, y0, y1) bars and (x0, y0, x1, y1, "/") strokes, in shares of the letter
_L, _R, _T, _B, _M = (0, 0, 0, 1), (1, 1, 0, 1), (0, 1, 1, 1), (0, 1, 0, 0), (0, 1, .5, .5)
_GLYPHS = {
    "A": (_L, _R, _T, _M), "B": (_L, _R, _T, _B, _M), "C": (_L, _T, _B), "D": (_L, _R, _T, _B), "E": (_L, _T, _B, (0, .75, .5, .5)), "F": (_L, _T, (0, .75, .5, .5)),
    "G": (_L, _T, _B, (1, 1, 0, .5), (.5, 1, .5, .5)), "H": (_L, _R, _M), "I": ((0, 0, 0, 1),), "J": ((1, 1, 0, 1), _B, (0, 0, 0, .3)), "K": (_L, (0, .45, 1, 1, "/"), (0, .55, 1, 0, "/")),
    "L": (_L, _B), "M": (_L, _R, (0, 1, .5, .45, "/"), (.5, .45, 1, 1, "/")), "N": (_L, _R, (0, 1, 1, 0, "/")), "O": (_L, _R, _T, _B), "P": (_L, _T, _M, (1, 1, .5, 1)),
    "Q": (_L, _R, _T, _B, (.5, .3, 1, 0, "/")), "R": (_L, _T, _M, (1, 1, .5, 1), (.35, .5, 1, 0, "/")), "S": (_T, _M, _B, (0, 0, .5, 1), (1, 1, 0, .5)), "T": (_T, (.5, .5, 0, 1)),
    "U": (_L, _R, _B), "V": ((.5, 0, 0, 1, "/"), (.5, 0, 1, 1, "/")), "W": (_L, _R, (0, 0, .5, .55, "/"), (.5, .55, 1, 0, "/")), "X": ((0, 0, 1, 1, "/"), (0, 1, 1, 0, "/")),
    "Y": ((.5, .5, 0, 1, "/"), (.5, .5, 1, 1, "/"), (.5, .5, 0, .5)), "Z": (_T, _B, (0, 0, 1, 1, "/")),
    "0": (_L, _R, _T, _B), "1": ((0, 0, 0, 1),), "2": (_T, _M, _B, (1, 1, .5, 1), (0, 0, 0, .5)), "3": (_T, _M, _B, _R), "4": (_M, _R, (0, 0, .5, 1)), "5": (_T, _M, _B, (0, 0, .5, 1), (1, 1, 0, .5)),
    "6": (_L, _T, _M, _B, (1, 1, 0, .5)), "7": (_T, _R), "8": (_L, _R, _T, _B, _M), "9": (_T, _M, _B, _R, (0, 0, .5, 1)), "-": (_M,),
}

BOOKS = [(120, 38, 36), (38, 58, 88), (44, 74, 56), (92, 66, 44), (166, 142, 98), (54, 52, 56), (108, 96, 120), (178, 164, 138), (142, 84, 44), (62, 90, 104), (202, 196, 180), (86, 32, 48), (34, 40, 44), (150, 118, 60)]


# ---- soft shade --------------------------------------------------------------------------------

def soften(P, strength=1.0):
    """Give every corner of every face its shade: how much of the space just in front of it is
    taken up by the part itself, the floor or the wall. A coarse grid of cells, and sums over it."""
    if not P.faces:
        return
    x0, x1, y0, y1, z0, z1 = P.size
    span = max(x1 - x0, y1 - y0, z1 - z0)
    cell = min(max(.02, span / 56), .06)
    pad = 4
    nx, ny, nz = [int((b - a) / cell) + 2 * pad + 1 for a, b in ((x0, x1), (y0, y1), (z0, z1))]
    ox, oy, oz = x0 - pad * cell, y0 - pad * cell, z0 - pad * cell
    full = bytearray(nx * ny * nz)
    for w, c, _ in P.faces:
        if c.kind == GLASS:
            continue
        n = normal(w)
        for i in range(1, len(w) - 1):                     # points over the triangle, just behind its face
            a, u, v = w[0], _sub(w[i], w[0]), _sub(w[i + 1], w[0])
            nu, nv = (max(1, math.ceil(math.dist(w[0], w[j]) / (cell * .8))) for j in (i, i + 1))
            for back in (.4, 1.1):
                X, Y, Z = (a[0] - ox) / cell - n[0] * back, (a[1] - oy) / cell - n[1] * back, (a[2] - oz) / cell - n[2] * back
                ux, uy, uz, vx, vy, vz = (q / cell / m for d, m in ((u, nu), (v, nv)) for q in d)
                for s in range(nu + 1):
                    x, y, z = X + ux * s, Y + uy * s, Z + uz * s
                    for _ in range(round((1 - s / nu) * nv) + 1):
                        full[(int(x) * ny + int(y)) * nz + int(z)] = 1
                        x += vx
                        y += vy
                        z += vz
    floor, wall = P.mount in ("floor", "wall") and -.01 < y0 < .3, P.mount == "wall"
    low = min(ny, max(0, math.ceil(-oy / cell - .5))) if floor else 0      # cells under the floor and in the wall are full
    front = bytes([1]) * (min(nz, max(0, math.ceil(-oz / cell - .5))) if wall else 0)
    none = [0] * (nz + 1)
    sums = [[none] * (ny + 1)]                             # a table of sums: any box in eight look-ups
    for i in range(nx):
        run, before, now = none, sums[-1], [none]
        for j in range(ny):
            at = (i * ny + j) * nz
            row = bytes([1]) * nz if j < low else front + full[at + len(front):at + nz]
            run = list(map(operator.add, run, itertools.accumulate(row, initial=0)))
            now.append(list(map(operator.add, run, before[j + 1])))
        sums.append(now)

    def share(p, r):
        a = [min(max(int(round((p[i] - r - (ox, oy, oz)[i]) / cell)), 0), (nx, ny, nz)[i]) for i in range(3)]
        b = [min(max(int(round((p[i] + r - (ox, oy, oz)[i]) / cell)), 0), (nx, ny, nz)[i]) for i in range(3)]
        g = lambda i, j, k: sums[i][j][k]
        n = g(b[0], b[1], b[2]) - g(a[0], b[1], b[2]) - g(b[0], a[1], b[2]) - g(b[0], b[1], a[2]) + g(a[0], a[1], b[2]) + g(a[0], b[1], a[2]) + g(b[0], a[1], a[2]) - g(a[0], a[1], a[2])
        return n / max(1, round(2 * r / cell) ** 3)
    out = []
    for w, c, _ in P.faces:
        if c.kind != MATT:
            out.append((w, c, (1.0,) * len(w)))
            continue
        n = normal(w)
        m = tuple(sum(p[i] for p in w) / len(w) for i in range(3))
        sh = []
        for p in w:
            e = _sub(m, p)
            L = math.sqrt(_dot(e, e)) or 1.0
            q = _add(p, e, min(.5, cell * .7 / L))         # a little in from the corner
            o = 0.0
            for r, k in ((2.2 * cell, .5), (4 * cell, .5)):
                o += k * share(_add(q, n, r + cell * .3), r)
            sh.append(round(max(.42, 1 - strength * .95 * min(1.0, o * 1.25)), 3))
        out.append((w, c, tuple(sh)))
    P.faces = out


# ---- the list of parts -------------------------------------------------------------------------

_PARTS = {}
FAMILIES = ("seating", "tables", "storage", "soft", "kitchen", "bath", "services", "structure", "lights", "teaching", "shop", "food", "sport", "stage", "church", "lab", "hotel", "clutter")


def part(name, group, mount="floor", tint=(), note="", **fixed):
    """Register a function as a part of the kit. fixed: values for its parameters, so that one
    function can stand for several parts (sofa_2 and sofa_3)."""
    def add(fn):
        params = {k: fixed.get(k, p.default) for k, p in list(inspect.signature(fn).parameters.items())[1:]}
        if name in _PARTS and _PARTS[name].fn.__module__ != fn.__module__:
            raise ValueError(f"two parts are called {name}")
        for t in (*tint, *fixed):
            if t not in params:
                raise ValueError(f"{name} has no parameter {t}")
        _PARTS[name] = Info(name, group, mount, tuple(tint), params, fn, note or (fn.__doc__ or "").split("\n")[0])
        return fn
    return add


def load():
    """Read every family module (they register their parts as they are read)."""
    pkg = __name__.rpartition(".")[0]
    for t in FAMILIES:
        if (pathlib.Path(__file__).parent / f"{t}.py").exists():
            importlib.import_module(f"{pkg}.{t}")


def names(group=None):
    load()
    return [n for n, i in _PARTS.items() if group in (None, i.group)]


def info(name):
    if name not in _PARTS:
        load()
    return _PARTS[name]


def build(name, lod=0, soft=True, **params):
    """Draw a part: its name in the kit, or any function that draws on a Part. params override its
    colours and sizes."""
    if callable(name):
        i = Info(name.__name__, "", "floor", (), {k: p.default for k, p in list(inspect.signature(name).parameters.items())[1:]}, name, "")
    else:
        i = info(name)
    p = dict(i.params)
    for k in params:
        if k not in p:
            raise TypeError(f"{i.name} takes {', '.join(p) or 'nothing'}, not {k}")
    p.update(params)
    for s, t in enumerate(i.tint):
        p[t] = col(p[t])._replace(slot=s + 1)
    P = Part(lod, i.mount)
    i.fn(P, **p)
    if soft:
        soften(P, P.soft)
    return P


# ---- handing it to the engine --------------------------------------------------------------------

MATERIALS = {}          # every material the kit uses, by the name it has in the engine's table


def _M(*a):
    try:
        from .._materials import M
    except ImportError:
        M = collections.namedtuple("M", "rgb kind scale tone gloss glow glow_on", defaults=("plain", 1.0, 0.0, 0.0, 0.0, "lamp"))
    return M(*a)


_NAME = {v: k for k, v in reversed(COLOURS.items())}

# A kit file holds 256 materials for all buildings together, so whatever a part asks for becomes one of
# these. A plain colour is a bright one of the list times a shade (mean error 2 of 255); a colour that can
# be tinted, or glows, takes the nearest as it is.
_PLAIN = [(30, 122, 72), (40, 70, 170), (40, 86, 150), (84, 155, 215), (86, 32, 48), (92, 74, 118), (96, 140, 150), (96, 152, 245), (98, 170, 112), (108, 96, 120), (115, 170, 118),
          (118, 170, 82), (138, 202, 245), (153, 197, 215), (175, 207, 245), (190, 90, 60), (192, 215, 183), (215, 37, 35), (215, 138, 215), (215, 178, 164), (215, 186, 197),
          (218, 245, 131), (220, 237, 245), (238, 190, 40), (240, 238, 232), (242, 242, 245), (244, 213, 115), (245, 65, 109), (245, 76, 63), (245, 88, 70), (245, 93, 93),
          (245, 125, 124), (245, 140, 65), (245, 142, 167), (245, 146, 75), (245, 158, 111), (245, 178, 178), (245, 184, 110), (245, 192, 73), (245, 193, 98), (245, 195, 136),
          (245, 207, 84), (245, 216, 155), (245, 216, 173), (245, 232, 202), (245, 238, 225), (54, 112, 118), (216, 226, 176)]
_AS_IT_IS = "porcelain mirror screen leather hide glass".split()
_LISTS = {("plain", 0, MATT): _PLAIN, **{(t, slot, kind): [COLOURS[n] if isinstance(n, str) else n for n in (l.split() if isinstance(l, str) else l)] for (t, slot, kind), l in {
    ("wood", 0, MATT): "oak walnut ebony pine mahogany", ("metal", 0, MATT): "chrome stainless brass copper", ("stone", 0, MATT): "marble limestone",
    ("fabric", 0, MATT): ["white", "beige", "burgundy", "blue", "red", "forest", "mustard", "slate_blue", "rose", "plum", "teal"],
    ("plain", 0, LAMP): ["tube", "bulb", "flame", (230, 216, 186), (255, 100, 50), (90, 220, 130), (90, 160, 255), (206, 220, 230)],
    ("plain", 0, SIGN): ["bulb", (205, 38, 32), (222, 170, 56), (36, 112, 74), (40, 70, 165)],
    ("wood", 1, MATT): "oak walnut oak_dark oak_light maple mahogany cherry ebony", ("wood", 2, MATT): "oak oak_dark oak_light walnut mahogany",
    ("metal", 1, MATT): "brass stainless chrome bronze", ("metal", 2, MATT): "brass chrome bronze",
    ("fabric", 1, MATT): "burgundy blue linen cloth teal forest mustard navy slate_blue red plum black", ("fabric", 2, MATT): "navy mustard linen",
    ("fabric", 1, LAMP): [(233, 223, 201)], ("fabric", 2, LAMP): [(233, 223, 201)],
    ("stone", 1, MATT): "limestone marble granite", ("stone", 2, MATT): "granite marble",
    ("plain", 1, MATT): ["white", "slate_blue", "black", "pale", "charcoal", "sign_blue", "offwhite", "hide", "smoke", "sign_red", "red", "leather", "grey", "forest", "beige", "terracotta",
                         "teal", "navy", (186, 148, 104), "sign_yellow", "orange"],
    ("plain", 1, SIGN): ["sign_red"], ("plain", 2, MATT): "white smoke charcoal sign_yellow offwhite"}.items()}}


@functools.lru_cache(None)
def settle(c):
    """(the Col the kit file will hold for this one, how far off it is): a colour of the lists, k the shade."""
    v = c[:3]
    if c.slot == 0 and (c.kind in (GLASS, SCREEN) or (c.tex == "plain" and _NAME.get(tuple(round(x) for x in v)) in _AS_IT_IS)):
        return c, 0.0
    key = (c.tex, c.slot, c.kind)
    if key not in _LISTS:
        key = ("plain" if ("plain", c.slot, c.kind) in _LISTS else c.tex, c.slot, c.kind if ("plain", c.slot, c.kind) in _LISTS else MATT)
    dim = c.slot == 0 and c.kind == MATT                  # only these may be a brighter one, darkened
    best = None
    for p in _LISTS.get(key, _PLAIN):
        f = min(1.0, sum(a * b for a, b in zip(v, p)) / sum(b * b for b in p)) if dim else 1.0
        e = max(abs(a - b * f) * w for a, b, w in zip(v, p, (1, 1.2, .8)))
        if best is None or e < best[0] - 1e-9:
            best = e, p, f
    e, p, f = best
    if c.slot == 0 and c.kind in (LAMP, SIGN) and e > 34:   # a dim or odd glow: the same as paint
        return settle(c._replace(kind=MATT, tex="plain"))
    return Col(*p, c.slot, key[2], key[0], c.k * f), e


def _keep(c):
    """The name of the material for a settled Col."""
    v = tuple(round(x) for x in c[:3])
    base = _NAME.get(v) or "%02x%02x%02x" % v
    name = "kit_" + base + ("" if c.tex == _TEX.get(base, "plain") else "_" + c.tex)
    name += {MATT: "", LAMP: "_lit", GLASS: "_clear" if base != "glass" else "", SCREEN: "", SIGN: "_sign"}[c.kind]
    if c.slot:
        name += "_tint" if c.slot == 1 else "_tint2"
    if name not in MATERIALS:
        kind = "glass" if c.kind == GLASS else c.tex
        glow, on = {LAMP: (1.0, "lamp"), SCREEN: (.25, "screen"), SIGN: (.9, "always")}.get(c.kind, (0.0, "lamp"))
        MATERIALS[name] = _M(v, kind, _SCALE.get(c.tex, 1.0), .5 if c.tex == "stone" else 0.0, _GLOSS.get(base, 0.0), glow, on)
    return name


for _key, _list in _LISTS.items():      # all declared from the start: fit() may need any of them later
    for _c in _list:
        _keep(Col(*_c, _key[1], _key[2], _key[0]))
for _c in _AS_IT_IS:
    _keep(col(_c))


def emit(P, to, place=None, late=False):
    """Draw a Part's faces with to.quad() and to.tri(), the shade of each corner along. place moves a point
    first. late: into a room's own drawing, where colours are kept exactly and nothing can be tinted."""
    for w, c, sh in P.faces:
        c = c._replace(slot=0) if late else c
        near, off = settle(c)
        if late and off > 4 and near.kind == MATT:         # the engine makes a material of any "#rrggbb/kind"
            m = "#%02x%02x%02x/%s" % (*(round(x) for x in c[:3]), c.tex)
        else:
            c, m = near, _keep(near)
        if place:
            w = [place(p) for p in w]
        sh = sh or (1.0,) * len(w)
        for i in range(1, len(w) - 1, 2):
            t = (0, i, i + 1, i + 2) if i + 2 < len(w) else (0, i, i + 1)
            (to.quad if len(t) == 4 else to.tri)(m, *[w[j] for j in t], shade=tuple(min(1.0, sh[j] * c.k) for j in t))


class _Tape:
    """Takes quads and triangles down as rows [material, corners, shades]."""

    def __init__(self):
        self.rows = []

    def quad(self, m, *pts, shade=None):
        self.rows.append([m, pts, shade])

    tri = quad


_FAMILIES = []


def ready(jobs):
    """Draw the families that are not kept yet, several at a time: half a minute for all of them in one process."""
    left = [m for m in _FAMILIES if not _file_of(m).exists()]
    if jobs > 1 and len(left) > 1:
        with multiprocessing.get_context("fork").Pool(min(jobs, len(left))) as pool:
            pool.map(_draw_family, left, chunksize=1)


def _draw_family(module):
    _drawn(module)


def _file_of(module):
    here = pathlib.Path(__file__).parent
    files = [p for p in sorted(here.glob("*.py")) if p.stem != "_gallery"]
    own = pathlib.Path(sys.modules[module].__file__)
    if own.parent != here:                                # an area's own parts: they change with its file
        files.append(own)
    key = hashlib.sha256(b"".join(p.read_bytes() for p in files)).hexdigest()[:16]
    return here / "__pycache__" / f"{module.rpartition('.')[2]}.{key}.json"


def _drawn(module):
    """All parts of a family, drawn: a row for each, and the materials they use. Drawing the whole kit takes
    a good while, so the rows are kept beside the compiled files until a file of the kit changes."""
    file = _file_of(module)
    try:
        return json.loads(file.read_text())
    except (OSError, ValueError):
        pass
    rows = []
    for n, i in list(_PARTS.items()):
        if i.fn.__module__ != module:
            continue
        near, far = build(n, 0), build(n, 1)
        tapes = _Tape(), _Tape()
        for P, t in zip((near, far), tapes):
            emit(P, t)
        rows.append([n, "floor" if i.mount == "top" else i.mount, i.group, tapes[0].rows, tapes[1].rows if near.triangles > 24 else [],
                     [[x0, z0, x1, z1, y1, y0] for x0, x1, y0, y1, z0, z1 in near.solids], [lamp[:4] for lamp in near.lamps],
                     sorted({_keep(settle(c)[0]) for _, c, _ in near.faces if c.slot})])
    used = {f[0] for r in rows for f in r[3] + r[4]}
    out = [rows, {m: list(MATERIALS[m]) for m in sorted(used)}]
    file.parent.mkdir(exist_ok=True)
    for old in file.parent.glob(f"{module.rpartition('.')[2]}.*.json"):
        old.unlink(missing_ok=True)
    part_way = file.with_suffix(f".{os.getpid()}")
    part_way.write_text(json.dumps(out))
    part_way.replace(file)
    return json.loads(file.read_text())


def family(module):
    """The hook of a family module: parts(K) draws all its parts on the engine's kit."""
    _FAMILIES.append(module)

    def parts(K):
        rows, used = _drawn(module)
        for m, (rgb_, *rest) in used.items():
            MATERIALS.setdefault(m, _M(tuple(rgb_), *rest))
        for name, mount, tags, near, far, solids, lights, tints in rows:
            p = K.part(name, mount=mount, tags=tags)
            for to, faces in ((p, near), (p.far, far)):
                for m, pts, sh in faces:
                    (to.quad if len(pts) == 4 else to.tri)(m, *map(tuple, pts), shade=tuple(sh))
            for s in solids:
                p.solid(*s)
            for q in lights:
                p.light(*q)
            for m in tints:
                p.tint(m)
    return parts


def fit(mesh, name, u, v, y=0.0, rot=0.0, lod=0, soft=True, **params):
    """Draw a part, or any function that draws on a Part, straight into an area's I.mesh(r), made to
    measure: its origin at (u, v) on the plan, y metres up, turned as I.put() turns it."""
    P = build(name, lod, soft, **params)
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    emit(P, mesh, lambda p: (u + p[0] * c + p[2] * s, y + p[1], v + p[0] * s - p[2] * c), late=True)
    return P
