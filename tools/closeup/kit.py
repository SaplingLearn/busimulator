"""The shared kit of close-up building parts (docs/plan-realism-pass.md).

How to use it, in an area's module (tools/closeup/example.py is a whole building done this way):

    from . import kit as K
    def finish(mesh, b, ctx, vols, top):
        m = mesh.close                                 # the tier the pieces go to
        faces = K.street_faces(K.painted(mesh, ctx), ctx, b)
        for f in faces[:2]:                            # the walls you can stand in front of
            for s in f.storeys:                        # bottom to top
                for r in s.windows:                    # the painted windows of that storey
                    K.window(m, f.w, r, "hung", mat="kit_white", sill_mat="trim_stone", head_kind="flat")

Coordinates. Every part stands on a Wall and is placed in the wall's own metres: `u` along it
(to the right as you face it from outside), `y` up from the ground, `o` out of it (0 = the wall
face, + = toward the street). Wall(a, b) takes two plan points (x east, y north) with the outside on
the right of a -> b, the generator's rule for every edge, so a facet of a bow, a dormer's cheek or a
chimney is a Wall like any other, and a Wall can stand anywhere: K.at_point(c, eu) puts one on a
roof. Rect(u0, u1, y0, y1) is a rectangle on a wall. Parts that follow several walls (mouldings,
dentils, copings) take a `line`: a list of plan points, a Wall, or a list of Walls, and mitre.

docs/closeup-kit.md lists every part in a line, with what it costs and an example: start there.

A wall is one opaque quad: what is drawn behind its face does not show. Most recesses are made by
standing the surround proud of what is inside it, and the window panes are set back by the glass
shader, so keep the glass rectangle clear: a part never puts a pane over a painted window. Where the
depth matters (an entrance, an arcade, a garage bay) cut() makes a real hole in the wall and
recess() lines it; Storey.blank() paints a window out; clear_lit() puts out its light at night.

At night the lit pane lies on the wall itself, wherever light_windows() put it: settle_lit() in the
generator moves it there, so sashes and bars standing in front of the wall stand in front of the
light too. A lit quad under 0.57 m both ways, or a lit_neutral one that is no window, is a lamp
(glow(), downlight()): always lit, in its own colour.

What was there before. The generator already put plain sills, lintels, frames and doors on
mesh.detail. Take them out (clear_windows, clear_bands, clear_box, or take() with a test of your
own) and give window(), door() and door_case() far=mesh.detail: they then leave a plain copy there,
a little less proud, for the distance where the close tier is not drawn. Leave far out where nothing
was taken out: the detail tier may not grow. Read painted() first, before any of it: windows that a
door or a bay already hides are in Storey.hidden, not in Storey.windows. The lintels and sills that
are only painted on the wall are hidden by sill() and head() themselves (Storey.masonry()).

effort: 2 = everything (within reach), 1 = the shapes without the small profiles (first floors),
0 = the least that still reads from the pavement. None, the default everywhere, picks it from the
part's height (effort_at). Faces nobody on the ground can see (backs against the wall, tops above
2.6 m, undersides below 1.6 m) are left out by themselves; build a Wall with tops=True to keep them.

Triangle costs in the docstrings are measured at effort 2 / 1 / 0 with the part's default sizes
(tools/closeup/gallery.py prints them all and photographs every part).

Materials are names: the generator's own (trim_stone, wall_brick, glass_dark ...), any module's
PLAIN, or the kit_* colours below. Every plain colour is a vertex colour: a new one costs no draw.
The game draws courses and joints of its own on plain masonry (src/building-surface.js goes by the
material's name). Right for a corbel or a pier; stones and bricks set one by one use laid(), which
arch(), head(), quoins() and the like do by themselves. "wall_brick" is the average of ONE painted
brick: for pieces in the very brick of a wall take Storey.brick().
"""
import math
import random

G = None  # the generator's namespace, set by closeup.load()

PLAIN = {
    "kit_iron": (30, 29, 28),        # painted ironwork, near black
    "kit_steel": (146, 150, 152),    # galvanised steel: ducts, conduit, louvres
    "kit_alum": (176, 180, 183),     # clear anodised storefront framing
    "kit_bronze": (66, 57, 50),      # dark bronze anodised framing, lamps
    "kit_brass": (172, 138, 72),     # knobs, letter slots, sprinkler caps
    "kit_white": (232, 230, 224),    # painted wood sash and trim
    "kit_cream": (216, 206, 182),
    "kit_green": (44, 66, 54),       # dark green sash and doors
    "kit_black": (38, 37, 36),       # black painted wood and steel sash
    "kit_oak": (112, 74, 44),        # varnished doors
    "kit_door_red": (104, 34, 30), "kit_door_blue": (38, 54, 78),
    "kit_grey": (142, 146, 144),     # service doors, meters, cabinets
    "kit_red": (158, 34, 28),        # bells, sprinkler connections
    "kit_mortar": (96, 90, 84),      # joints between voussoirs and coping stones
    "kit_dark": (20, 21, 24),        # the dark behind louvres and in vents
    "kit_rubber": (34, 34, 34),
    "kit_lamp": (250, 238, 206),     # lamp glass by day
    "kit_lead": (118, 122, 126),     # flashings
    "kit_pot": (164, 98, 70),        # clay chimney pots
    "kit_canvas": (52, 70, 62), "kit_canvas_red": (122, 40, 38), "kit_canvas_blue": (60, 86, 130),
    "kit_sign": (54, 54, 52),        # blank sign panels
    "kit_plate": (240, 238, 230),    # number plates, numerals
    "kit_yellow": (214, 172, 44),    # bollards, clearance bars, dock edges
    "kit_soot": (72, 68, 62),        # the shade in a carving's or a dentil row's hollows
    "kit_vine": (58, 88, 44), "kit_vine_dark": (40, 66, 36), "kit_shrub": (66, 98, 50), "kit_shrub_dark": (50, 80, 43), "kit_stem": (84, 66, 50),
    "kit_grass": (120, 138, 74), "kit_soil": (74, 60, 48),
    "kit_signal_red": (190, 38, 30), "kit_signal_green": (44, 150, 82),
    "kit_seal": (28, 28, 30),        # dock seals, gaskets
}

TOP = 2.6      # m: a face looking straight up is not drawn above this
LOW = 1.6      # m: a face looking straight down is not drawn below this
FAR = 40.0     # m: the farthest anyone sees the close tier from
FARTHER = 0.02 # m: how much less proud the plain copy for the detail tier is (`far` in window())
SASH = 0.075   # m: the widest frame a sash shows round its glass
BRICK, COURSE = 0.213, 0.0677     # a brick with its joint: along the wall, and one course high


# ---- walls and rectangles --------------------------------------------------------------------

def _is_brick(mat):
    return "brick" in mat or mat in ("wall_buff", "warren_pier", "chimney")


def _srgb(rgb):
    """Linear 0..1 to sRGB 0..255."""
    return tuple(round(255 * (12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055), 1) for c in rgb)


def laid(mat):
    """The material `mat` for units that a part lays one by one, with joints of its own: the same
    stone or brick without the courses the game would draw across it. A wall's colour is the average
    of its bricks and its mortar; the laid brick has the colour of a brick."""
    c = G.PLAIN.get(mat)
    if c is None or mat.startswith(("laid_", "trim_", "kit_", "mortar_")):
        return mat
    if _is_brick(mat):
        j, share = _mortar(c), .195                     # of a real brick wall, a fifth is joints
        c = _srgb([max(0.0, (G.srgb_to_linear(x) - share * k) / (1 - share)) for x, k in zip(c, j)])
    return G.plain_material("laid_" + mat, c)


def _mortar(c):
    """The mortar the game draws between bricks whose wall averages c (sRGB), linear: pale, and
    taking after the brick (the same sum as in building-surface.js, surfJoint, darkened by its depth)."""
    c = [max(.003, G.srgb_to_linear(x)) for x in c]
    m = max(c)
    return [.86 * (.1 + .95 * m) * (x / m) ** (1 / 3) for x in c]


def _units(mat, joint="kit_mortar"):
    """(material, joint material) of voussoirs and soldier bricks: laid(), and for brick the same
    mortar as in the wall."""
    if joint == "kit_mortar" and mat in G.PLAIN and _is_brick(mat) and not mat.startswith("laid_"):
        c = _srgb(_mortar(G.PLAIN[mat]))
        joint = G.plain_material("mortar_%02x%02x%02x" % tuple(round(x) for x in c), c)
    return laid(mat), joint


class Wall:
    """A wall edge a -> b (plan points, x east, y north) with the outside on its right. If `n`, a
    normal, is given and lies on the left, a and b are swapped. L: its length; eu, n: unit vectors
    along it and out of it. tops=True keeps the faces only seen from above (see the module head)."""
    __slots__ = ("a", "b", "L", "eu", "n", "tops")

    def __init__(self, a, b, n=None, tops=False):
        if n is not None and (b[1] - a[1]) * n[0] - (b[0] - a[0]) * n[1] < 0:
            a, b = b, a
        self.a, self.b = (a[0], a[1]), (b[0], b[1])
        self.L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = self.L or 1.0
        self.eu = ((b[0] - a[0]) / k, (b[1] - a[1]) / k)
        self.n = (self.eu[1], -self.eu[0])
        self.tops = tops

    def P(self, u, y, o=0.0):
        """The glTF point (x, up, south) at u along, y up, o out."""
        return (self.a[0] + self.eu[0] * u + self.n[0] * o, y, -(self.a[1] + self.eu[1] * u + self.n[1] * o))

    def at(self, u, o=0.0):
        """The plan point at u along and o out."""
        return (self.a[0] + self.eu[0] * u + self.n[0] * o, self.a[1] + self.eu[1] * u + self.n[1] * o)

    def part(self, u0, u1):
        """The piece of this wall from u0 to u1, as a Wall."""
        return Wall(self.at(u0), self.at(u1), tops=self.tops)

    def out(self, o):
        """This wall moved o metres out: for work on the face of a projecting box or cornice."""
        return Wall(self.at(0, o), self.at(self.L, o), tops=self.tops)

    def lean(self, slope, y0=0.0):
        """This wall leaning out `slope` metres for every metre above y0 (negative: back): a raked
        glass front, a battered base. Everything drawn in (u, y, o) follows it, so every part that
        takes a Wall works on it; what follows a plan line (sweep, coping ...) does not."""
        return _Leaning(self, slope, y0)

    def returns(self, u0, u1, o, back=0.0):
        """A plan line that leaves the wall at u0, runs o metres in front of it and returns at u1:
        give it to sweep() or dentils() to carry a moulding round a pier, a hood or a door head."""
        return [self.at(u0, back), self.at(u0, o), self.at(u1, o), self.at(u1, back)]

    def spans(self, gaps, u0=0.0, u1=None, least=0.05):
        """What is left of u0..u1 (the whole wall) between `gaps`, a list of (from, to)."""
        out, s = [], u0
        end = self.L if u1 is None else u1
        for g0, g1 in sorted(gaps):
            if min(g0, end) - s > least:
                out.append((s, min(g0, end)))
            s = max(s, g1)
        if end - s > least:
            out.append((s, end))
        return out

    # -- drawing, all in (u, y, o) ------------------------------------------------------------

    def face(self, m, mat, pts):
        """A planar polygon of (u, y, o) points, counter-clockwise seen from its front."""
        m.face(mat, [self.P(*p) for p in pts])

    def rect(self, m, mat, u0, u1, y0, y1, o=0.0):
        """A rectangle facing the street (2 triangles)."""
        if u1 - u0 > 5e-4 and y1 - y0 > 5e-4:
            P = self.P
            m.face(mat, [P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o)])

    def box(self, m, mat, u0, u1, y0, y1, o0, o1, faces=None):
        """A block from o0 to o1 out. faces: any of "f" front, "l" "r" sides, "t" top, "b" bottom,
        "k" back; by default everything that can be seen (at most 10 triangles, never the back)."""
        if u1 - u0 < 5e-4 or y1 - y0 < 5e-4 or o1 - o0 < 5e-4:
            return
        if faces is None:
            faces = "flr" + ("t" if self.tops or y1 <= TOP else "") + ("b" if y0 >= LOW else "")
        P = self.P
        c = [P(u0, y0, o0), P(u1, y0, o0), P(u1, y1, o0), P(u0, y1, o0),
             P(u0, y0, o1), P(u1, y0, o1), P(u1, y1, o1), P(u0, y1, o1)]
        for f in faces:
            m.face(mat, [c[i] for i in _BOX[f]])

    def shape(self, m, mat, pts, o=0.0):
        """A flat outline of (u, y) points facing the street; it may be concave."""
        _cap(m, mat, lambda p: self.P(p[0], p[1], o), pts)

    def slab(self, m, mat, pts, o0, o1, edges=True):
        """An outline (u, y), convex or not, thickened from o0 to o1: its front and the edges that
        can be seen (n - 2 triangles and 2 an edge)."""
        pts = _ccw(pts)
        self.shape(m, mat, pts, o1)
        if edges:
            for (ua, ya), (ub, yb) in zip(pts, pts[1:] + pts[:1]):
                L = math.hypot(ub - ua, yb - ya)
                if L > 5e-4 and not self._hid(-(ub - ua) / L, 0.0, (ya + yb) / 2):
                    self.face(m, mat, [(ua, ya, o1), (ua, ya, o0), (ub, yb, o0), (ub, yb, o1)])

    def bracket(self, m, mat, prof, u0, u1, caps=True):
        """A side profile of (o, y) points, from its foot on the wall round the front to its top,
        carried from u0 to u1, with its two sides: consoles, steps, corbels, hoods."""
        for (o0, y0), (o1, y1) in zip(prof, prof[1:]):
            L = math.hypot(o1 - o0, y1 - y0)
            if L > 5e-4 and not self._hid(-(o1 - o0) / L, (y1 - y0) / L, (y0 + y1) / 2):
                self.face(m, mat, [(u0, y0, o0), (u1, y0, o0), (u1, y1, o1), (u0, y1, o1)])
        if caps:
            pts = list(prof)
            _cap(m, mat, lambda p: self.P(u0, p[1], p[0]), pts)
            _cap(m, mat, lambda p: self.P(u1, p[1], -p[0]), [(-o, y) for o, y in reversed(pts)])

    def plan(self, m, mat, pts, y0, y1, top=None, bottom=None):
        """A plan outline of (u, o) points, listed left to right along its front, carried up from
        y0 to y1 (fluted pilasters, bay piers), with its lid where that can be seen (or as told)."""
        for (ua, oa), (ub, ob) in zip(pts, pts[1:]):
            if math.hypot(ub - ua, ob - oa) > 5e-4:
                self.face(m, mat, [(ua, y0, oa), (ub, y0, ob), (ub, y1, ob), (ua, y1, oa)])
        if top or (top is None and (self.tops or y1 <= TOP)):
            _cap(m, mat, lambda p: self.P(p[0], y1, -p[1]), [(u, -o) for u, o in pts])
        if bottom or (bottom is None and y0 >= LOW):
            _cap(m, mat, lambda p: self.P(p[0], y0, p[1]), list(pts))

    def _hid(self, ny, no, y):
        if ny > 0.02:
            return not self.tops and y > TOP and no * FAR < ny * (y - TOP)
        return ny < -0.02 and y < LOW and no * FAR < -ny * (LOW - y)


class _Leaning(Wall):
    __slots__ = ("slope", "foot")

    def __init__(self, w, slope, foot):
        Wall.__init__(self, w.a, w.b, tops=w.tops)
        self.slope, self.foot = slope, foot

    def P(self, u, y, o=0.0):
        return Wall.P(self, u, y, o + (y - self.foot) * self.slope)

    def part(self, u0, u1):
        return _Leaning(Wall.part(self, u0, u1), self.slope, self.foot)

    def out(self, o):
        return _Leaning(Wall.out(self, o), self.slope, self.foot)


_BOX = {"f": (4, 5, 6, 7), "k": (1, 0, 3, 2), "l": (0, 4, 7, 3), "r": (5, 1, 2, 6), "t": (7, 6, 2, 3), "b": (0, 1, 5, 4)}


class Rect:
    """A rectangle on a wall: u0..u1 along, y0..y1 up. A painted window's Rect is its GLASS; fx, fy
    are how far the painted frame reaches round it (r.painted is the whole of it), and r.opening is
    the hole in the masonry that the parts fill: the glass with a sash's width round it. Where the
    painted frame is wider than that, the sill and the head grow to cover the rest.
    band, bay, lites: the atlas band, the bay it stands in and the painted glazing bars as
    fractions (across from the left, up from the bottom). storey: the Storey of a painted window."""
    __slots__ = ("u0", "u1", "y0", "y1", "fx", "fy", "band", "bay", "lites", "storey", "du")

    def __init__(self, u0, u1, y0, y1, fx=0.0, fy=0.0, band=None, bay=0, lites=((), ()), storey=None):
        self.storey, self.du = storey, 0.0          # du: how far a joined front has moved it (see join())
        self.u0, self.u1, self.y0, self.y1 = u0, u1, y0, y1
        self.fx, self.fy, self.band, self.bay, self.lites = fx, fy, band, bay, lites

    w = property(lambda s: s.u1 - s.u0)
    h = property(lambda s: s.y1 - s.y0)
    u = property(lambda s: (s.u0 + s.u1) / 2)
    painted = property(lambda s: Rect(s.u0 - s.fx, s.u1 + s.fx, s.y0 - s.fy, s.y1 + s.fy, 0, 0, s.band, s.bay, s.lites))
    opening = property(lambda s: Rect(s.u0 - min(s.fx, SASH), s.u1 + min(s.fx, SASH), s.y0 - min(s.fy, SASH), s.y1 + min(s.fy, SASH), 0, 0, s.band, s.bay, s.lites))

    def grow(self, du, down=None, up=None):
        """The rectangle grown (or shrunk) by du at the sides, `down` and `up` below and above."""
        down = du if down is None else down
        return Rect(self.u0 - du, self.u1 + du, self.y0 - down, self.y1 + (down if up is None else up))


def opening(u0, u1, y0, y1, frame=0.06, lites=((), ())):
    """The Rect of a window that is not painted, from its hole in the masonry: the glass is what is
    left inside a frame `frame` metres wide."""
    return Rect(u0 + frame, u1 - frame, y0 + frame, y1 - frame, frame, frame, None, 0, lites)


def as_wall(e):
    """A Wall from a Wall, an edge record of the generator ({"a", "b", "n"} or {"p", "q", "n"}),
    a LmbWall, or a pair of plan points."""
    if isinstance(e, Wall):
        return e
    if isinstance(e, dict):
        return Wall(e.get("a", e.get("p")), e.get("b", e.get("q")), e.get("n"))
    if hasattr(e, "eu"):
        return Wall(e.a, (e.a[0] + e.eu[0] * e.L, e.a[1] + e.eu[1] * e.L), e.n)
    return Wall(e[0], e[1])


def at_point(c, eu=(1.0, 0.0), tops=False):
    """A Wall whose u = 0, o = 0 is the plan point c, u running along eu: for things that stand
    free, on a roof for example."""
    return Wall(c, (c[0] + eu[0], c[1] + eu[1]), tops=tops)


def bow(points):
    """The Walls of a faceted bow or bay from its plan points (outside on the right)."""
    return [Wall(p, q) for p, q in zip(points, points[1:]) if math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3]


def plan_line(line):
    """The plan points of a `line` argument: points, a Wall, or Walls that follow each other."""
    if isinstance(line, Wall):
        return [line.a, line.b]
    line = list(line)
    if line and isinstance(line[0], Wall):
        return [line[0].a] + [w.b for w in line]
    return line


def effort_at(y):
    """The default effort for a part whose foot is y metres up: 2 below 4.6 m, 1 below 9 m, 0."""
    return 2 if y < 4.6 else 1 if y < 9.0 else 0


def _eff(effort, y):
    return effort_at(y) if effort is None else effort


def rng(b, tag):
    """A random.Random for building b (or any string key) and a tag: the same on every machine."""
    return random.Random(G.h32(f"{getattr(b, 'ref', b)}|{tag}"))


def pick(b, tag, *choices):
    """One of `choices`, always the same for this building and tag: colours, hardware, shapes."""
    return choices[G.h32(f"{getattr(b, 'ref', b)}|{tag}") % len(choices)]


def _area(p):
    return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2


def _ccw(p):
    return list(p) if _area(p) > 0 else list(reversed(p))


def _cap(m, mat, to3, pts):
    """A flat 2D outline, counter-clockwise from its front, as one fan where a fan covers it, else
    as triangles."""
    p = [q for i, q in enumerate(pts) if math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 5e-4]
    n = len(p)
    if n < 3 or abs(_area(p)) < 1e-7:
        return
    p = _ccw(p)
    for k in range(n):
        q = p[k:] + p[:k]
        if all((q[i][0] - q[0][0]) * (q[i + 1][1] - q[0][1]) - (q[i][1] - q[0][1]) * (q[i + 1][0] - q[0][0]) > 2e-7 for i in range(1, n - 1)):
            m.face(mat, [to3(v) for v in q])
            return
    v, tris = G.triangulate([p])
    for k in range(0, len(tris), 3):
        t = _ccw([v[tris[k]], v[tris[k + 1]], v[tris[k + 2]]])
        if _area(t) > 1e-7:
            m.face(mat, [to3(q) for q in t])


# ---- profiles --------------------------------------------------------------------------------
# A profile is the moulding's outline seen from its left end: (o, y) points from its foot on the
# wall, round the front, to its top. The pieces below start at (0, 0); stack() sets them on each other.

def _arc(cx, cy, rx, ry, a0, a1, n):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def step(d, h=0.0):
    """A straight piece: d out (negative: back), h up."""
    return [(0.0, 0.0), (d, h)]


def ovolo(h, d, n=3):
    """A convex quarter round, swelling d out over h."""
    return _arc(0, h, d, h, -90, 0, n)


def cavetto(h, d, n=3):
    """A concave quarter round, flaring d out over h."""
    return [(d - x, y) for x, y in _arc(0, 0, d, h, 0, 90, n)]


def cyma(h, d, n=2):
    """Cyma recta, the crown of a cornice: convex below, flaring concave above."""
    return stack(ovolo(h / 2, d / 2, n), cavetto(h / 2, d / 2, n))


def ogee(h, d, n=2):
    """Cyma reversa: concave below, swelling convex above."""
    return stack(cavetto(h / 2, d / 2, n), ovolo(h / 2, d / 2, n))


def bead(h, n=4):
    """A half round h high that returns to where it started."""
    return _arc(0, h / 2, h / 2, h / 2, -90, 90, n)


def stack(*parts):
    """Pieces set one on another, each starting where the last ended."""
    out = [(0.0, 0.0)]
    for p in parts:
        x, y = out[-1]
        out += [(x + a - p[0][0], y + b - p[0][1]) for a, b in p[1:]]
    return out


def cornice_profile(h=0.55, d=0.4, effort=2):
    """A classical cornice d proud: ogee bed mould, soffit, corona, fillet and cyma crown (36 / 14 / 6
    triangles for every wall it runs along, however long)."""
    if effort >= 2:
        return stack(step(.05 * d), step(0, .06 * h), ogee(.16 * h, .17 * d), step(.02 * d), step(0, .05 * h), step(.36 * d),
                     step(0, .27 * h), step(.05 * d), step(0, .05 * h), cyma(.31 * h, .33 * d), step(.02 * d), step(0, .1 * h), step(-d))
    if effort == 1:
        return stack(step(0, .05 * h), step(.22 * d, .17 * h), step(.38 * d), step(0, .33 * h), step(.36 * d, .35 * h), step(.04 * d), step(0, .1 * h), step(-d))
    return stack(step(.62 * d, .1 * h), step(0, .5 * h), step(.38 * d, .4 * h), step(-d))


def sill_profile(h=0.1, d=0.06, slope=0.02, drip=True):
    """A stone sill: underside with a drip groove, square nose, top sloped to shed water."""
    under = [(0.0, 0.0), (d * .45, 0.0), (d * .45, .012), (d * .72, .012), (d * .72, 0.0)] if drip and d > .045 else [(0.0, 0.0)]
    return under + [(d, 0.0), (d, h - slope), (0.0, h)]


def string_profile(h=0.2, d=0.08, effort=2):
    """A string course: fillet, ovolo, plain face, sloped top (7 / 4 / 2 facets)."""
    if effort >= 2:
        return stack(step(.3 * d), step(0, .14 * h), ovolo(.24 * h, .5 * d, 2), step(.2 * d), step(0, .42 * h), step(-d, .2 * h))
    if effort == 1:
        return stack(step(.8 * d, .3 * h), step(.2 * d), step(0, .5 * h), step(-d, .2 * h))
    return [(0, 0), (d, 0), (d, h)]


def water_table_profile(h=0.45, d=0.08, cap=0.12):
    """A base course h high and d proud whose top slopes back to the wall over `cap` metres."""
    return [(d, 0.0), (d, h - cap), (d + .015, h - cap), (d + .015, h - cap + .03), (0.0, h)]


def torus_base_profile(h=0.3, d=0.12, n=4):
    """An attic base: plinth, torus, fillet, hollow, small torus."""
    return stack([(0, 0), (d, 0)], step(0, .38 * h), step(-.12 * d), bead(.24 * h, n), step(-.12 * d), step(0, .05 * h),
                 [(0, 0), (-.28 * d, .07 * h), (-.28 * d, .13 * h)], bead(.13 * h, max(2, n - 1)), step(-.48 * d, .07 * h))


def drip_profile(h=0.12, d=0.09):
    """A drip or label mould: hollow underneath, upright nose, steep sloped top."""
    return stack(step(.2 * d), cavetto(.38 * h, .5 * d, 2), step(.3 * d), step(0, .22 * h), step(-d, .4 * h))


def coping_profile(width=0.36, over=0.05, h=0.09, slope=0.03, peak=0.0):
    """A parapet coping seen from its left end, for sweep() along the parapet's outer face: drips on
    both sides, top falling to the roof, or with `peak` metres of ridge along its middle."""
    top = [(-width / 2, h + peak), (-width - over, h)] if peak else [(-width - over, h - slope)]
    return [(0, 0), (over - .015, 0), (over, .012), (over, h)] + top + [(-width - over, .012), (-width, 0)]


def band_profile(h=0.45, d=0.05, drip=0.03):
    """A precast band course: chamfered up from the wall, a hanging drip, flat face, top weathered back."""
    return [(0, drip), (d - .02, 0), (d, 0), (d, h - .02), (0, h)]


def reeded_profile(h=0.3, d=0.08, n=5, effort=2):
    """A coping or string of n half-round reeds between two fillets, for sweep()."""
    f = .1 * h
    return stack(step(d - (h - 2 * f) / n / 2), step(0, f), *[bead((h - 2 * f) / n, 4 if effort >= 2 else 2)] * n, step(0, f), step(-d + (h - 2 * f) / n / 2))


def brick_eave_profile(n=3, h=0.07, d=0.05):
    """A brick eave: n courses each stepping out d, the top one closed back to the wall (hang a
    gutter(kind="half", out=n * d) on it)."""
    return [q for k in range(n) for q in ((k * d, k * h), ((k + 1) * d, k * h))] + [(n * d, n * h), (0, n * h)]


def shop_cornice_profile(h=0.25, d=0.25):
    """The pressed-metal cornice over a shopfront: fascia, drip, cyma, a top that sheds water."""
    return stack(step(.16 * d), step(0, .34 * h), step(.3 * d), step(0, -.03), step(.03), step(0, .11 * h + .03), cyma(.33 * h, .54 * d - .03), step(0, .06 * h), step(-d, .16 * h))


# ---- sweeps, turnings and tubes --------------------------------------------------------------

def _mitres(pts, closed):
    """Per vertex of a 2D path, the vector that offsets it 1 m to the right of travel, mitred."""
    n = len(pts)
    segs = n if closed else n - 1
    nr = []
    for i in range(segs):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
        L = math.hypot(bx - ax, by - ay) or 1.0
        nr.append(((by - ay) / L, -(bx - ax) / L))
    out = []
    for i in range(n):
        if not closed and i in (0, n - 1):
            out.append(nr[0] if i == 0 else nr[-1])
            continue
        p, q = nr[i - 1], nr[i % segs]
        k = max(1 + p[0] * q[0] + p[1] * q[1], 0.22)
        out.append(((p[0] + q[0]) / k, (p[1] + q[1]) / k))
    return out


def sweep(m, line, profile, mat, y=0.0, out=0.0, ends=True, closed=False, tops=False):
    """Carry a moulding `profile` along `line`, mitred at every outside and inside corner.

    line: a Wall, Walls that follow each other (a bow, a run of facades) or plan points, outside on
    the right; closed=True joins the last to the first. y: height of the profile's zero. out: how
    far in front of the line the profile starts (a crown on the face of a cornice box: out=0.4).
    ends: close the two ends (True, False, or a pair for the left and the right end).
    Cost: 2 triangles per facet and wall, plus the ends. Facets nobody can see are left out."""
    pts = plan_line(line)
    pts = [p for i, p in enumerate(pts) if i == 0 or math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-3]
    n = len(pts)
    if n < 2:
        return
    mit = _mitres(pts, closed)
    hid = at_point((0, 0), tops=tops)._hid

    def V(i, o, dy):
        (x, z), (mx, mz) = pts[i], mit[i]
        return (x + mx * (out + o), y + dy, -(z + mz * (out + o)))
    for (o0, y0), (o1, y1) in zip(profile, profile[1:]):
        L = math.hypot(o1 - o0, y1 - y0)
        if L < 5e-4 or hid(-(o1 - o0) / L, (y1 - y0) / L, y + (y0 + y1) / 2):
            continue
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            m.face(mat, [V(i, o0, y0), V(j, o0, y0), V(j, o1, y1), V(i, o1, y1)])
    if closed or not ends:
        return
    el, er = ends if isinstance(ends, tuple) else (True, True)
    shut = list(profile)
    if min(o for o, _ in profile) >= -1e-9:   # it stands on the wall: close it there
        shut = [(0.0, profile[0][1])] + shut + [(0.0, profile[-1][1])]
    if el:
        _cap(m, mat, lambda p: V(0, p[0], p[1]), shut)
    if er:
        _cap(m, mat, lambda p: V(n - 1, -p[0], p[1]), [(-o, yy) for o, yy in reversed(shut)])


def trim(m, w, path, profile, mat, closed=False, ends=True, o=0.0):
    """Carry a profile along a path drawn ON the wall, mitred: casings, arch mouldings, panel beads,
    label moulds. path: (u, y) points running counter-clockwise round the opening (up its right
    side, over the head, down its left side). profile: (r, o) points, r away from the opening and o
    out of the wall, starting at the opening's edge.
    Cost: 2 triangles per facet and piece of path, plus the ends."""
    n = len(path)
    mit = _mitres(path, closed)

    def V(i, r, oo):
        return w.P(path[i][0] + mit[i][0] * r, path[i][1] + mit[i][1] * r, o + oo)
    segs = n if closed else n - 1
    for (r0, o0), (r1, o1) in zip(profile, profile[1:]):
        L = math.hypot(r1 - r0, o1 - o0)
        if L < 5e-4:
            continue
        for i in range(segs):
            j = (i + 1) % n
            (ax, ay), (bx, by) = path[i], path[j]
            K = math.hypot(bx - ax, by - ay)
            if K < 5e-4 or w._hid(-(o1 - o0) / L * (ax - bx) / K, (r1 - r0) / L, (ay + by) / 2):
                continue
            m.face(mat, [V(i, r0, o0), V(i, r1, o1), V(j, r1, o1), V(j, r0, o0)])
    if closed or not ends:
        return
    shut = [(profile[0][0], 0.0)] + list(profile) + [(profile[-1][0], 0.0)]
    _cap(m, mat, lambda p: V(0, p[0], p[1]), [q for q in reversed(shut)])
    _cap(m, mat, lambda p: V(n - 1, -p[0], p[1]), [(-r, oo) for r, oo in shut])


def around(r, sides="rtl"):
    """The path round a Rect for trim(): "rtl" up the right side, over and down the left (a casing
    standing on its sill); "t" just the head; "ring" all four sides (use closed=True)."""
    c = {"r": [(r.u1, r.y0), (r.u1, r.y1)], "t": [(r.u1, r.y1), (r.u0, r.y1)], "l": [(r.u0, r.y1), (r.u0, r.y0)]}
    if sides == "ring":
        return [(r.u1, r.y0), (r.u1, r.y1), (r.u0, r.y1), (r.u0, r.y0)]
    out = []
    for s in sides:
        out += [p for p in c[s] if not out or p != out[-1]]
    return out


def frame(m, w, mat, outer, inner, o1, o0=0.0, returns="i"):
    """A flat picture frame between two Rects, its face o1 out: a sash, a door frame, a panel's
    stiles and rails. returns: "i" the edges round the hole, "o" the outer edges, back to o0
    (8 triangles for the face, at most 8 for either set of edges)."""
    a, b = outer, inner
    w.rect(m, mat, a.u0, a.u1, b.y1, a.y1, o1)
    w.rect(m, mat, a.u0, a.u1, a.y0, b.y0, o1)
    w.rect(m, mat, a.u0, b.u0, b.y0, b.y1, o1)
    w.rect(m, mat, b.u1, a.u1, b.y0, b.y1, o1)
    if o1 - o0 < 1e-3:
        return
    if "i" in returns:   # a box turned inside out
        for f, keep in (("l", b.u1 < a.u1 - 1e-3), ("r", b.u0 > a.u0 + 1e-3), ("t", b.y0 > a.y0 + 1e-3 and (w.tops or b.y0 < TOP)),
                        ("b", b.y1 < a.y1 - 1e-3 and b.y1 > LOW)):
            if keep:
                if f == "l":
                    w.box(m, mat, b.u1, b.u1 + 1, b.y0, b.y1, o0, o1, "l")
                elif f == "r":
                    w.box(m, mat, b.u0 - 1, b.u0, b.y0, b.y1, o0, o1, "r")
                elif f == "t":
                    w.box(m, mat, b.u0, b.u1, b.y0 - 1, b.y0, o0, o1, "t")
                else:
                    w.box(m, mat, b.u0, b.u1, b.y1, b.y1 + 1, o0, o1, "b")
    if "o" in returns:
        w.box(m, mat, a.u0, a.u1, a.y0, a.y1, o0, o1, "lr" + ("t" if w.tops or a.y1 < TOP else "") + ("b" if a.y0 > LOW else ""))


def lathe(m, w, c, prof, mat, axis="y", sides=8, turn=0.0, arc=360.0, back=False, caps=True):
    """A turned piece: prof is (radius, distance along the axis) points, starting at c = (u, y, o).
    axis: "y" upright (columns, finials, pots), "o" straight out of the wall (knobs, bells, lamps,
    gauges), "u" along it. turn: degrees the facets are rotated by. Facets that face the wall are
    dropped unless back=True (free-standing pieces). Cost: 2 x sides triangles a step of the
    profile, half of that against a wall."""
    e = {"y": ((0, 0, 1), (1, 0, 0), (0, 1, 0)), "o": ((1, 0, 0), (0, 1, 0), (0, 0, 1)), "u": ((0, 1, 0), (0, 0, 1), (1, 0, 0))}[axis]
    n = max(1, round(sides * arc / 360.0))
    ang = [math.radians(turn + arc * k / n) for k in range(n + 1)]

    def V(a, r, t):
        k0, k1 = r * math.cos(a), r * math.sin(a)
        return tuple(c[i] + e[0][i] * k0 + e[1][i] * k1 + e[2][i] * t for i in range(3))
    for (r0, t0), (r1, t1) in zip(prof, prof[1:]):
        L = math.hypot(r1 - r0, t1 - t0)
        if L < 5e-4 or max(r0, r1) < 5e-4:
            continue
        nr, nt = (t1 - t0) / L, -(r1 - r0) / L
        for k in range(n):
            am = (ang[k] + ang[k + 1]) / 2
            d = [e[0][i] * math.cos(am) * nr + e[1][i] * math.sin(am) * nr + e[2][i] * nt for i in range(3)]
            if (not back and d[2] < -0.3) or w._hid(d[1], abs(d[2]) if not back else math.hypot(d[0], d[2]), c[1] + (e[2][1] * (t0 + t1) / 2)):
                continue
            q = [V(ang[k], r0, t0)]
            if r0 > 5e-4:
                q.append(V(ang[k + 1], r0, t0))
            if r1 > 5e-4:
                q.append(V(ang[k + 1], r1, t1))
            q.append(V(ang[k], r1, t1))
            w.face(m, mat, q)
    if caps and prof[-1][0] > 5e-4 and arc >= 360:
        r1, t1 = prof[-1]
        if not w._hid(e[2][1], e[2][2] if not back else 0, c[1] + e[2][1] * t1):
            w.face(m, mat, [V(a, r1, t1) for a in ang[:-1]])


def _v(a, b, k=1.0):
    return (a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k)


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _unit(a):
    L = math.sqrt(_dot(a, a)) or 1.0
    return (a[0] / L, a[1] / L, a[2] / L)


def round_section(r, sides=6):
    """The section of a round bar for tube()."""
    return [(r * math.cos(2 * math.pi * (k + .5) / sides), r * math.sin(2 * math.pi * (k + .5) / sides)) for k in range(sides)]


def flat_section(across, deep):
    """The section of a flat or square bar for tube(): full width across the way it bends, and full
    depth in the plane it bends in (for a level bar: wide and high)."""
    a, b = across / 2, deep / 2
    return [(a, -b), (a, b), (-a, b), (-a, -b)]


def tube(m, w, path, section, mat, caps=True, closed=False, skip_back=False):
    """A bar, pipe or rail along (u, y, o) points, with mitred bends. section: round_section(),
    flat_section() or any counter-clockwise outline; a number means a round bar of that radius
    with 6 sides. caps: close the ends (True, False, or a pair for the first and the last).
    skip_back: leave out the faces turned to the wall.
    Cost: 2 triangles a side and piece (a square bar 8, a round pipe 12), plus the caps."""
    sec = round_section(section) if isinstance(section, (int, float)) else section
    path = [p for i, p in enumerate(path) if i == 0 or math.dist(p, path[i - 1]) > 1e-3]
    n = len(path)
    if n < 2:
        return
    segs = n if closed else n - 1
    dirs = [_unit(_v(path[(i + 1) % n], path[i], -1)) for i in range(segs)]
    d = dirs[0]
    t = (0.0, 0.0, 1.0) if abs(d[1]) > .9 else _unit(_v((0.0, 1.0, 0.0), d, -d[1]))
    rings = []
    for i in range(segs):
        d = dirs[i]
        if i:   # turn the section with the bend
            p = dirs[i - 1]
            ax, c = _cross(p, d), _dot(p, d)
            if c > -.999:
                t = _v(_v((t[0] * c, t[1] * c, t[2] * c), _cross(ax, t)), ax, _dot(ax, t) / (1 + c))
        s = _cross(t, d)
        offs = [_v((s[0] * a, s[1] * a, s[2] * a), t, b) for a, b in sec]
        pair = []
        for end, q in ((0, path[i]), (1, path[(i + 1) % n])):
            nb = (dirs[(i - 1) % segs] if end == 0 else dirs[(i + 1) % segs]) if closed or 0 < i + end < segs else d
            bis = _unit(_v(d, nb))
            k = max(_dot(d, bis), .2)
            pair.append([_v(_v(q, v), d, -_dot(v, bis) / k) for v in offs])
        rings.append(pair)
        for k in range(len(sec)):
            j = (k + 1) % len(sec)
            q = [pair[0][k], pair[0][j], pair[1][j], pair[1][k]]
            nn = _unit(_cross(_v(q[1], q[0], -1), _v(q[3], q[0], -1)))
            if (skip_back and nn[2] < -.5) or w._hid(nn[1], math.hypot(nn[0], nn[2]), (q[0][1] + q[2][1]) / 2):
                continue
            w.face(m, mat, q)
    first, last = caps if isinstance(caps, tuple) else (caps, caps)
    if first and not closed:
        w.face(m, mat, rings[0][0][::-1])
    if last and not closed:
        w.face(m, mat, rings[-1][1])


def disc(m, w, u, y, o, r, mat, sides=8):
    """A flat disc facing the street (sides - 2 triangles)."""
    w.face(m, mat, [(u + r * math.cos(2 * math.pi * (k + .5) / sides), y + r * math.sin(2 * math.pi * (k + .5) / sides), o) for k in range(sides)])


def spaced(line, pitch, margin=0.0, out=0.0, centred=True):
    """Places for a row of things along a `line`, evenly spaced on each of its walls: yields
    (Wall, u). pitch: about how far apart; margin: kept clear at both ends of every wall."""
    pts = plan_line(line)
    mit = _mitres(pts, False)
    for i in range(len(pts) - 1):
        w = Wall((pts[i][0] + mit[i][0] * out, pts[i][1] + mit[i][1] * out), (pts[i + 1][0] + mit[i + 1][0] * out, pts[i + 1][1] + mit[i + 1][1] * out))
        free = w.L - 2 * margin
        n = int(free / pitch + 1e-6)
        if free < 0 or (centred and n < 1):
            continue
        if centred:
            for k in range(n):
                yield w, margin + free * (k + .5) / n
        else:
            n = max(1, round(free / pitch))
            for k in range(n + 1):
                yield w, margin + free * k / n


# ---- finding a building's walls, storeys and windows -----------------------------------------

# How paint_window() framed each band's window: (frame px, glazing bars across, bars up). A list is
# one entry per registered rectangle. Bands not listed have no painted frame to speak of.
_PAINTED = {
    "B_BRICK": (3, 1, 1), "B_BRICK_GROUND": (3, 2, 0), "B_BROWNSTONE": (3, 0, 1), "B_WOOD": (3, 1, 1), "B_BUFF": (2, 1, 0),
    "B_WARREN": (2, 0, 0), "B_SERT_TOWER": (4, 1, 0), "B_SERT_TOWER_G": (4, 1, 0), "B_HARIRI": (3, 2, 1), "B_HOTEL": (3, 0, 1),
    "B_TERRA": [(2, 0, 0)] * 4, "B_TERRACOTTA": (4, 2, 1), "B_PHOTONICS": (2, 0, 1), "B_QUESTROM": [(2, 1, 0), (2, 0, 0)],
    "B_WARREN_1": (3, 0, 0), "B_WARREN_3": (3, 0, 0), "B_CAS_1": (2, 1, 1), "B_WEST_1": [(3, 0, 0)] + [(2, 0, 0)] * 3, "B_WEST_3": (3, 3, 0),
    "B_ORD_BASE": (3, 0, 0), "B_ORD_UPPER": (3, 5, 2), "B_ORD_UPPER_BUFF": (3, 5, 2),
}
_FRAMES = {}


def _band_rects(band):
    """[(x0, y0, x1, y1, frame px, bars across, bars up)] of a band, bars as fractions of the glass."""
    if band in _FRAMES:
        return _FRAMES[band]
    name = next((k for k in _PAINTED if getattr(G, k) == band), None)
    out = []
    for i, (x0, y0, x1, y1) in enumerate(G.WINDOWS.get(band) or ()):
        spec = _PAINTED.get(name, (0, 0, 0))
        fw, cols, rows = spec[min(i, len(spec) - 1)] if isinstance(spec, list) else spec
        w, h = x1 - x0 + 2 * fw, y1 - y0 + 2 * fw
        ups = tuple(1 - (h * k // (rows + 1) - fw) / (y1 - y0) for k in range(rows, 0, -1))
        out.append((x0, y0, x1, y1, fw, tuple((w * k // (cols + 1) - fw) / (x1 - x0) for k in range(1, cols + 1)), ups))
    _FRAMES[band] = out
    return out


_CLEAR, _REACH = {}, {}


def _clear_strip(band):
    """The widest strip of plain wall (x0, x1), pixels, between the windows of a band and the stones
    painted round them; None when there is none worth the name."""
    if band not in _CLEAR:
        cut = sorted((x0 - fw - 6, x1 + fw + 6) for x0, _, x1, _, fw, _, _ in _band_rects(band))
        gaps, at = [], cut[-1][1] - G.TEX_W if cut else 0
        for a, b in cut or [(G.TEX_W, G.TEX_W)]:
            gaps.append((a - at, at, a))
            at = max(at, b)
        w, a, b = max(gaps)
        _CLEAR[band] = None if w < 3 else _between_shutters(band, a, b) if cut else (a, b)
    return _CLEAR[band]


def _between_shutters(band, a, b):
    """The longest stretch of the plain strip a..b that is all one colour: painted shutters or a
    coloured panel reach into some, and what masonry() hangs over a wall showed slivers of them."""
    oy = band * G.BAND_H
    n = round(b - a)
    cols = [G.ATLAS.mean(x, oy + G.BAND_H * .35, x + 1, oy + G.BAND_H * .65) for x in ((a + k) % G.TEX_W for k in range(n))]
    runs = [[0, 1]]
    for k in range(1, n):
        if max(abs(i - j) for i, j in zip(cols[k], cols[runs[-1][0]])) > 20:
            runs.append([k, k + 1])
        runs[-1][1] = k + 1
    k0, k1 = max(runs, key=lambda r: r[1] - r[0])
    return (a, b) if k1 - k0 >= n - 1 else (a + k0 + .5, a + k1 - .5)


def _paint_reach(band, x0, y0, x1, y1):
    """How far (pixels: above, below) a lintel, a sill and its shadow are painted beyond a window's
    painted frame, found by comparing the atlas with the plain wall beside it. 0 when there is
    nothing, or when what is there does not end within 8 pixels: then it is a panel, not a stone."""
    key = (band, x0, y0, x1, y1)
    if key not in _REACH:
        a, b = _clear_strip(band) or (0, 0)
        if a < 0:
            a, b = a + G.TEX_W, b + G.TEX_W
        parts = [(a, min(b, G.TEX_W))] + ([(0, b - G.TEX_W)] if b > G.TEX_W + 1 else [])
        a, b = max(parts, key=lambda q: q[1] - q[0])
        oy, out = band * G.BAND_H, []

        def differs(y):
            if not 0 <= y < G.BAND_H:
                return False
            q, mid = G.ATLAS.mean(a, oy + y, b, oy + y + .25), (x0 + x1) / 2
            return any(max(abs(i - j) for i, j in zip(G.ATLAS.mean(c, oy + y, d, oy + y + .25), q)) > least
                       for c, d, least in ((x0, x1, 11), (mid - 3, mid + 3, 36)))         # the second: a keystone
        for first, way in ((y0 - .25, -.25), (y1, .25)):
            n, last = 0, 0
            while n < 40 and n - last < 6:
                n += 1
                if differs(first + way * (n - 1)):
                    last = n
            out.append(0 if last > 32 or b - a < 2 else last / 4)
        _REACH[key] = tuple(out)
    return _REACH[key]


class Storey:
    """One painted storey of one wall: w (its Wall), y0..y1, band (atlas band), nb (bays across;
    0 = no windows), k (0 = the wall's lowest storey), windows (Rects, left to right), hidden (the
    painted windows a door, a sign or a panel already stands in front of: leave them alone), mat
    (the facade material)."""
    __slots__ = ("w", "k", "y0", "y1", "band", "nb", "windows", "hidden", "mat", "uv")

    def __init__(self, w, y0, y1, uv, mat=None):
        self.w, self.k, self.y0, self.y1, self.mat, self.uv = w, 0, y0, y1, mat, uv
        U0, U1, V0, V1 = uv
        self.band = int(min(V0, V1) * G.NBANDS + 1e-6)
        self.nb, self.windows, self.hidden = 0, [], []
        if abs(U0 - G.BLANK_U[0]) < 1e-4 and abs(U1 - G.BLANK_U[1]) < 1e-4 or U1 - U0 < 1e-6:
            return
        self.nb = max(1, round(U1 - U0))

        def X(i, px):
            return (i + px / G.TEX_W - U0) / (U1 - U0) * w.L

        def Y(py):
            return y0 + (y1 - y0) * ((py / G.BAND_H + self.band) / G.NBANDS - V0) / (V1 - V0)
        for i in range(math.floor(U0 + 1e-6), math.ceil(U1 - 1e-6)):
            for x0, p0, x1, p1, fw, across, up in _band_rects(self.band):
                r = Rect(max(0.0, X(i, x0)), min(w.L, X(i, x1)), max(y0, Y(p1)), min(y1, Y(p0)), X(i, x0 + fw) - X(i, x0), Y(p0) - Y(p0 + fw),
                         self.band, i, (across, up), self)
                if r.w > .5 * (X(i, x1) - X(i, x0)) and r.h > .3 * (Y(p0) - Y(p1)):
                    self.windows.append(r)
        self.windows.sort(key=lambda r: r.u0)

    def piers(self, margin=0.1, u0=0.0, u1=None):
        """The spans (from, to) of wall between the windows' openings, `margin` clear of each."""
        return self.w.spans([(r.u0 - r.fx - margin, r.u1 + r.fx + margin) for r in self.windows], u0, u1, .1)

    def masonry(self, m, u0, u1, y0, y1, o=0.004):
        """Hang the storey's own plain wall, the masonry between its windows, over the Rect u0..u1,
        y0..y1: hides something painted (2 triangles, courses in line). Returns False when the band
        has no plain strip to take it from."""
        strip = _clear_strip(self.band)
        y0, y1 = max(y0, self.y0), min(y1, self.y1)
        if not strip or self.mat is None or y1 - y0 < .004 or u1 - u0 < .01:
            return False
        V0, V1 = self.uv[2:]
        va, vb = (V0 + (V1 - V0) * (y - self.y0) / (self.y1 - self.y0) for y in (y0, y1))
        a, b = strip[0] / G.TEX_W, strip[1] / G.TEX_W
        w = self.w
        m.face(self.mat, [w.P(u0, y0, o), w.P(u1, y0, o), w.P(u1, y1, o), w.P(u0, y1, o)], [(a, va), (b, va), (b, vb), (a, vb)])
        return True

    def brick(self):
        """The plain material of this storey's own brickwork, for corbels, soldier courses, piers and
        whatever else stands in the same brick as the wall. "wall_brick" when it is not brick."""
        slots, strip = G.SURFACE_WALLS.get(self.band, ()), _clear_strip(self.band)
        i = next((i for i, q in enumerate(slots) if q[0] in ("brick", "brick_old")), None)
        if i is None or not strip or self.mat not in G.MAT_INDEX:
            return "wall_brick"
        kind, y0, y1 = slots[i][:3]
        if i == 0 and len(slots) > 1:                    # the second kind lies over the first
            y0, y1 = max((y0, min(y1, slots[1][1])), (max(y0, slots[1][2]), y1), key=lambda q: q[1] - q[0])
        a, b = strip if strip[0] >= 0 else (0, strip[1])
        oy = self.band * G.BAND_H
        tint = G.MATERIALS[G.MAT_INDEX[self.mat]]["color"]
        c = _srgb([G.srgb_to_linear(x) * G.srgb_to_linear(t) for x, t in zip(G.ATLAS.mean(a, oy + y0, min(b, G.TEX_W), oy + y1), tint)])
        return G.plain_material("%s_%02x%02x%02x" % (kind, *(round(x) for x in c)), c)

    def hide(self, m, r, side, under=0.0, over=0.0):
        """Hide the lintel (side "over") or the sill with its shadow (side "under") painted at the
        window r where the real one, `over` or `under` metres high from the opening's edge, leaves
        it showing. sill() and head() do this by themselves for painted windows."""
        found = self._stones(r)
        if not found:
            return
        up, down, row, a, b, q, op = found
        if side == "over" and up >= 1 and q.y1 + up * row > op.y1 + over + .004:
            self.masonry(m, a, b, q.y1, q.y1 + (up + .6) * row)
        if side == "under" and down >= 1 and q.y0 - down * row < op.y0 - under - .004:
            self.masonry(m, a, b, q.y0 - (down + .6) * row, op.y0 - under + .01)

    def blank(self, m, r, o=0.012):
        """Plain wall over the painted window r, its painted lintel, sill and shadow included (2
        triangles): where a door, a sign or a flue takes its place, or the building has no window.
        clear_lit() puts its night light out. False when the band has no plain strip."""
        found = self._stones(r)
        if not found:
            return False
        up, down, row, a, b, q, _ = found
        return self.masonry(m, a, b, q.y0 - (down + .6) * row, q.y1 + (up + .6) * row, o)

    def _stones(self, r):
        """What is painted round the window r: how many rows its lintel and its sill reach beyond the
        frame, a row's height, the span they take, and r's painted and opening Rects on this wall."""
        if r.du:
            r = Rect(r.u0 - r.du, r.u1 - r.du, r.y0, r.y1, r.fx, r.fy, r.band, r.bay, r.lites)
        rect = next((q for q in _band_rects(self.band) if abs(q[0] / G.TEX_W - self._px(r.u0)) < .02), None)
        if not rect:
            return None
        x0, y0, x1, y1, fw = rect[:5]
        up, down = _paint_reach(self.band, x0 - fw, y0 - fw, x1 + fw, y1 + fw)
        row, col, q = (self.y1 - self.y0) / G.BAND_H, 5.5 * r.w / (x1 - x0), r.painted
        others = [t.painted for t in self.windows if abs(t.u - r.u) > .02 or abs(t.y0 - r.y0) > .02]
        a = max([(t.u1 + q.u0) / 2 for t in others if t.u1 <= q.u0] + [0, q.u0 - col])
        b = min([(t.u0 + q.u1) / 2 for t in others if t.u0 >= q.u1] + [self.w.L, q.u1 + col])
        return up, down, row, a, b, q, r.opening

    def _px(self, u):
        """The place u along the wall within its bay, 0 to 1."""
        return (self.uv[0] + (self.uv[1] - self.uv[0]) * u / self.w.L) % 1.0


class Face:
    """A wall of the building with its painted storeys, lowest first: w, storeys, y0, y1, and
    ahead: metres of open ground in front of it (0 against a neighbour; see painted())."""
    __slots__ = ("w", "storeys", "ahead")

    def __init__(self, w):
        self.w, self.storeys, self.ahead = w, [], 0.0

    y0 = property(lambda s: s.storeys[0].y0)
    y1 = property(lambda s: s.storeys[-1].y1)
    ys = property(lambda s: [t.y0 for t in s.storeys] + [s.storeys[-1].y1])

    def windows(self):
        """Every (storey, window) of the face, from the ground up."""
        return [(s, r) for s in self.storeys for r in s.windows]


def painted(mesh, ctx, ahead=True):
    """Every textured wall of the building just built, as Faces in the order they were drawn, with
    the exact rectangle of every painted window: read back from the walls themselves, so it is the
    same for the generic buildings, the typed ones (rows, shops ...), bows and every landmark.
    Blank party walls are plain-coloured and do not appear. Works inside finish() only (main()
    notes in ctx.start where the building's geometry begins)."""
    faces, order = {}, []
    for mat, p in mesh.prims.items():
        if mat not in G.TEXTURED or not p.n:
            continue
        n0, b0 = ctx.start["main"].get(mat, (0, 0, 0))[:2]
        v = n0
        for cnt in p.polys[b0:]:
            if cnt == 4:
                q = [tuple(p.pos[3 * (v + i):3 * (v + i) + 3]) for i in range(4)]
                t = [tuple(p.uv[2 * (v + i):2 * (v + i) + 2]) for i in range(4)]
                if abs(q[0][1] - q[1][1]) + abs(q[2][1] - q[3][1]) + abs(q[0][0] - q[3][0]) + abs(q[0][2] - q[3][2]) < 2e-3 and abs(t[0][1] - t[3][1]) > 1e-6:
                    key = tuple(round(x, 2) for x in (q[0][0], q[0][2], q[1][0], q[1][2]))
                    f = faces.get(key)
                    if f is None:
                        f = faces[key] = Face(Wall((q[0][0], -q[0][2]), (q[1][0], -q[1][2])))
                        order.append(f)
                    f.storeys.append(Storey(f.w, q[0][1], q[3][1], (t[0][0], t[1][0], t[0][1], t[3][1]), mat))
            v += cnt
    fronts = _fronts(mesh, ctx)
    for f in order:
        w, cover = f.w, []
        for (nx, nz), polys in fronts.items():
            if nx * w.n[0] - nz * w.n[1] > .3:             # flat in front of it, or a facet of a bay
                for pts in polys:
                    x, _, z = pts[0]
                    if -.05 < (x - w.a[0]) * w.n[0] - (z + w.a[1]) * w.n[1] < 1.6:
                        u0, u1, y0, y1, o0, o1 = on(w, pts)
                        if u1 > .02 and u0 < w.L - .02 and o0 > -.05 and o1 > .015:
                            cover.append((u0, u1, y0, y1))
        for s in f.storeys if cover else ():
            for r in s.windows[:]:
                at = [(r.u + i * r.w, (r.y0 + r.y1) / 2 + j * r.h) for i, j in ((0, .07), (.3, .3), (-.3, .3), (.3, -.3), (-.3, -.3))]
                if sum(any(a < u < b and c < y < d for a, b, c, d in cover) for u, y in at) >= 3:
                    s.windows.remove(r)
                    s.hidden.append(r)
        f.storeys.sort(key=lambda s: s.y0)
        for k, s in enumerate(f.storeys):
            s.k = k
        if ahead:
            f.ahead = open_ahead(f.w, ctx) if f.y0 < 3.0 else 99.0
    return order


def _fronts(mesh, ctx):
    """The upright faces of the building just built, main and detail tier: {(nx, nz) of the normal in
    steps of 0.05: [corner points]}, without the thin ones (bars, frames)."""
    out = {}
    for tier, x in (("main", mesh), ("detail", mesh.detail)):
        for mat, p in x.prims.items():
            v, b0, _ = ctx.start[tier].get(mat, (0, 0, 0))
            for cnt in p.polys[b0:]:
                k = 3 * v
                v += cnt
                if abs(p.nrm[k + 1]) < .2:
                    ys, xs, zs = p.pos[k + 1:k + 3 * cnt:3], p.pos[k:k + 3 * cnt:3], p.pos[k + 2:k + 3 * cnt:3]
                    if max(ys) - min(ys) > .12 and max(xs) - min(xs) + max(zs) - min(zs) > .12:
                        out.setdefault((round(p.nrm[k] * 20) / 20, round(p.nrm[k + 2] * 20) / 20), []).append(list(zip(xs, ys, zs)))
    return out


def open_ahead(w, ctx, far=16.0):
    """Metres of open ground in front of a wall at the ground (to the next footprint, its own
    building's included), up to `far`: no work goes on a wall with less than about 1.5."""
    for d in (.4, .8, 1.2, 1.6, 2.5, 4, 6, 8, 10, 13, far):
        if d >= far:
            return far
        if sum(ctx.footprint_at(w.at(w.L * t, d)) is not None for t in (.15, .5, .85)) >= 2:
            return d - .4
    return far


def street_faces(faces, ctx, b, least=1.5):
    """The faces with open ground ahead that stand at street level, the best street front first:
    nearest its addr:street (then any street) and facing it; the other open walls follow, longest
    first. A second look at f.ahead tells how far away a player can stand."""
    street = b.tags.get("addr:street")

    def rank(f):
        mid = f.w.at(f.w.L / 2)
        for i, name in enumerate([street, None] if street else [None]):
            d, q = ctx.nearest_street(mid, name)
            if q is not None and d < 80 and ((q[0] - mid[0]) * f.w.n[0] + (q[1] - mid[1]) * f.w.n[1]) / max(d, 1e-6) > .35:
                return (0, d - .05 * min(f.w.L, 40) + 15 * i)
        return (1, -f.w.L)
    return sorted((f for f in faces if f.ahead >= least and f.y0 < 1.0 and f.w.L > .8), key=rank)


def runs(faces):
    """Chain Walls (or Faces) that meet end to end into lines for sweep(), so a moulding turns
    their corners: a list of (points, closed?)."""
    ws = [f.w if isinstance(f, Face) else f for f in faces]
    same = lambda p, q: math.hypot(p[0] - q[0], p[1] - q[1]) < .02
    left, out = list(ws), []
    while left:
        w = left.pop(0)
        pts = [w.a, w.b]
        grown = True
        while grown and not same(pts[0], pts[-1]):
            grown = False
            for x in left:
                if same(x.a, pts[-1]):
                    pts.append(x.b)
                elif same(x.b, pts[0]):
                    pts.insert(0, x.a)
                else:
                    continue
                left.remove(x)
                grown = True
                break
        closed = len(pts) > 3 and same(pts[0], pts[-1])
        out.append((pts[:-1] if closed else pts, closed))
    return out


def roofline(v):
    """Where a generic or typed volume's flat roof puts its cornice (build_flat_top): dict of eave
    (the top storey's top), soffit and top (the cornice box's underside and top), lip (how far it
    stands out; a plain parapet's coping 0.06) and trim (its material)."""
    _, _, _, family, cornice, _ = G.facade_mats(v)
    typed = getattr(v, "otype", None)
    top = v.top + G.ROOF_UP + .9 if typed else v.top + G.roof_up(v.top) + v.parapet
    ch = getattr(v, "cornice_h", None) or (.35 if family == "glass" else .55)
    lip = getattr(v, "lip", None) or (.15 if family == "glass" else .4)
    return {"eave": top - v.parapet, "top": top, "soffit": top - (ch if v.cornice else .14), "lip": lip if v.cornice else .06,
            "trim": getattr(v, "trim_mat", None) or G.CORNICE_MAT[cornice]}


def on(w, pts):
    """Where a few glTF points stand on a Wall: (u0, u1, y0, y1, o0, o1), the box round them in the
    wall's own metres. For the tests given to take()."""
    q = [(x - w.a[0], y, -z - w.a[1]) for x, y, z in pts]
    u, y, o = [x * w.eu[0] + z * w.eu[1] for x, _, z in q], [v[1] for v in q], [x * w.n[0] + z * w.n[1] for x, _, z in q]
    return min(u), max(u), min(y), max(y), min(o), max(o)


def take(mesh, ctx, test, tier="detail", to=None):
    """Take faces the generator already built for this building out of a tier ("detail" or "main"),
    without touching the code that built them: to=None drops them (the kit's own piece replaces them),
    to="close" or "detail" moves them there (what is too small to see beyond 50 m belongs on close), and
    a function to(source, mat, pts, uvs) draws something else in their place (cut() does).
    test(mat, pts) -> bool for every flat face, pts its corners (x, up, south); see on().
    Works inside finish() only. Returns the triangles taken."""
    source = mesh if tier == "main" else getattr(mesh, tier)
    taken = 0
    for mat, p in list(source.prims.items()):
        n0, b0, i0 = ctx.start[tier].get(mat, (0, 0, 0))
        if p.n == n0:
            continue
        keep, v, t, tri, some = [], n0, 0, list(p.idx[i0:]), False
        for cnt in list(p.polys[b0:]):
            pos = [tuple(p.pos[3 * (v + i):3 * (v + i) + 3]) for i in range(cnt)]
            uv = [tuple(p.uv[2 * (v + i):2 * (v + i) + 2]) for i in range(cnt)] if p.uv is not None else None
            t0 = t
            while t < len(tri) and v <= tri[t] < v + cnt:
                t += 3
            fan = t - t0 == 3 * (cnt - 2) and tri[t0] == v and tri[t0 + 1] == v + 1
            parts = [list(range(cnt))] if fan else [[i - v for i in tri[k:k + 3]] for k in range(t0, t, 3)]
            go = bool(test(mat, pos))
            some |= go
            taken += (t - t0) // 3 if go else 0
            if not go and not fan:                            # a face with holes stays one block
                keep.append((None, [i - v for i in tri[t0:t]], (pos, uv, p.nrm[3 * v:3 * (v + cnt)])))
            elif not go or to:
                keep += [(go, [pos[i] for i in part], [uv[i] for i in part] if uv else None) for part in parts]
            v += cnt
        if not some:
            continue
        del p.pos[3 * n0:], p.nrm[3 * n0:], p.idx[i0:], p.polys[b0:]
        if p.uv is not None:
            del p.uv[2 * n0:]
        p.n = n0
        for go, pos, uv in keep:
            if go is None:
                (pts, tex, nrm), base = uv, p.n
                p.pos.extend(c for q in pts for c in q)
                p.nrm.extend(nrm)
                if tex:
                    p.uv.extend(c for q in tex for c in q)
                p.idx.extend(base + i for i in pos)
                p.n += len(pts)
                p.polys.append(len(pts))
            elif go and callable(to):
                to(source, mat, pos, uv)
            else:
                (getattr(mesh, to) if go else source).face(mat, pos, uv)
    return taken


def clear_windows(mesh, ctx, faces, side=0.4, below=0.5, above=0.5, proud=0.2):
    """Drop the plain sills, lintels and frames the generator put on the detail tier round the painted
    windows of these Faces, so that window(..., far=mesh.detail) can replace them. A piece goes when
    it lies wholly within `side`, `below` and `above` metres of one painted frame and stands less than
    `proud` out; string courses, cornices and doors are longer or thicker and stay."""
    zones = [(f.w, [r.painted.grow(side, below, above) for _, r in f.windows()]) for f in faces]
    zones = [(w, *w.a, *w.n, rects) for w, rects in zones if rects]

    def test(mat, pts):
        x, _, z = pts[0]
        for w, ax, ay, nx, ny, rects in zones:
            if -.05 < (x - ax) * nx - (z + ay) * ny < proud:          # quick: is its first corner at this wall?
                u0, u1, y0, y1, o0, o1 = on(w, pts)
                if -.05 < o0 and o1 < proud and any(r.u0 < u0 and u1 < r.u1 and r.y0 < y0 and y1 < r.y1 for r in rects):
                    return True
        return False
    return take(mesh, ctx, test)


def clear_bands(mesh, ctx, faces, y0, y1, least=3.0, proud=0.2):
    """Drop the plain bands the generator ran along these Faces on the detail tier (granite base,
    string courses) wholly between the heights y0 and y1: pieces longer than `least` metres and less
    than `proud` out. A sweep() of the right profile replaces them at no more triangles."""
    def test(mat, pts):
        for f in faces:
            u0, u1, a, b, o0, o1 = on(f.w, pts)
            if y0 < a and b < y1 and u1 - u0 > min(least, .8 * f.w.L) and -.05 < o0 and o1 < proud and u0 > -.3 and u1 < f.w.L + .3:
                return True
        return False
    return take(mesh, ctx, test)


def clear_box(mesh, ctx, w, r, proud=1.0, tiers=("detail", "main")):
    """Drop everything the generator built in front of the Rect r of the Wall w, up to `proud` out
    from 2 mm in front of the wall: an old door with its surround before a new one goes in. The wall
    itself, textured or not, stays."""
    def test(mat, pts):
        u0, u1, y0, y1, o0, o1 = on(w, pts)
        return -.05 < o0 and .002 < o1 < proud and r.u0 < u0 and u1 < r.u1 and r.y0 < y0 and y1 < r.y1
    return sum(take(mesh, ctx, test, t) for t in tiers)


# ---- openings: holes, recesses, and what else is behind or in a wall ----------------------------

def outline(r, kind=None, rise=None, n=8):
    """The outline of an opening for cut() and recess(): the Rect r, or with kind ("round",
    "segmental", "pointed", "tudor" ...) an arch springing from its top edge."""
    if kind is None:
        return [(r.u0, r.y0), (r.u1, r.y0), (r.u1, r.y1), (r.u0, r.y1)]
    return [(r.u0, r.y0), (r.u1, r.y0)] + arch_points(kind, r.u0, r.u1, r.y1, rise, n)


def _minus(poly, holes):
    """A convex outline without the holes (outlines that do not overlap each other), as a list of
    [outer ring, hole rings ...]; both counter-clockwise."""
    n, cum = len(poly), [0.0]
    for i in range(n):
        cum.append(cum[-1] + math.dist(poly[i], poly[(i + 1) % n]))
    P = cum[-1]

    def sides(q):       # the edges of poly that q lies on, with the place on the way round
        out = {}
        for i in range(n):
            (ax, ay), (bx, by) = poly[i], poly[(i + 1) % n]
            L = cum[i + 1] - cum[i]
            if abs((bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax)) < 1e-5 * L:
                out[i] = cum[i] + math.dist(poly[i], q)
        return out
    chains, inner = [], []
    for h in holes:
        for i in range(n):
            (ax, ay), (bx, by) = poly[i], poly[(i + 1) % n]
            h = G.clip_halfplane(h, by - ay, ax - bx, (bx - ax) * ay - (by - ay) * ax)
        h = [q for i, q in enumerate(h) if math.dist(q, h[i - 1]) > 1e-5]
        if len(h) < 3 or _area(h) < 1e-6:
            continue
        on_ = [sides(q) for q in h]
        k = len(h)
        shared = [bool(set(on_[i]) & set(on_[(i + 1) % k])) for i in range(k)]
        if all(shared):
            return []
        if not any(shared):
            inner.append(h)
            continue
        for i in range(k):
            if shared[i - 1] and not shared[i]:
                run = [i]
                while not shared[run[-1] % k]:
                    run.append(run[-1] + 1)
                pts = [h[j % k] for j in run]
                e0, e1 = set(on_[(i - 1) % k]) & set(on_[i]), set(on_[run[-1] % k]) & set(on_[(run[-1] + 1) % k])
                chains.append((on_[run[-1] % k][min(e1)] % P, on_[i][min(e0)] % P, pts[::-1]))
    loops, left = [], set(range(len(chains)))
    while left:
        first = min(left)
        k, ring = first, []
        while True:
            left.discard(k)
            ring += chains[k][2]
            pos = chains[k][1]
            ahead = lambda s: (s - pos) % P if (s - pos) % P < P - 1e-5 else 0.0
            k = min(left | {first}, key=lambda j: ahead(chains[j][0]) + (P if j == first and left and ahead(chains[j][0]) < 1e-5 else 0))
            d = ahead(chains[k][0])
            ring += [poly[i] for _, i in sorted((ahead(cum[i]), i) for i in range(n)) if 1e-5 < ahead(cum[i]) < d - 1e-5]
            if k == first:
                break
        ring = [q for i, q in enumerate(ring) if math.dist(q, ring[i - 1]) > 1e-5]
        if len(ring) > 2 and _area(ring) > 1e-6:
            loops.append(ring)
    if not chains:
        loops = [list(poly)]
    out = [[r] for r in loops]
    for h in inner:
        next((r for r in out if G.point_in_ring(h[0], r[0])), out[0]).append(h)
    return out


def _block(p, to3, normal, rings, uv=None):
    """Append an outline with holes to a Prim as one block of faces (for cut())."""
    pts, tris = G.triangulate(rings)
    base = p.n
    for q in pts:
        p.pos.extend(to3(q))
        p.nrm.extend(normal)
        if p.uv is not None:
            p.uv.extend(uv(q) if uv else (.5, .5))
    # each triangle touches one before it, the largest first: the game takes a run of them for one wall
    # (addSurfaceAttributes), and shades its foot by where that wall begins
    size = lambda t: _area([pts[i] for i in t])
    left = sorted((tris[k:k + 3] for k in range(0, len(tris), 3)), key=lambda t: -abs(size(t)))
    met = set(left[0]) if left else set()
    while left:
        t = left.pop(next((k for k, t in enumerate(left) if met & set(t)), 0))
        met |= set(t)
        p.idx.extend(base + i for i in (t if size(t) >= 0 else [t[0], t[2], t[1]]))
    p.n += len(pts)
    p.polys.append(len(pts))


def cut(mesh, ctx, w, holes, tier="main", deep=0.03):
    """Cut real holes in a wall the generator built: every flat face of the tier that lies in the
    plane of the Wall w (within `deep`) loses the `holes`, a list of Rects or of outline()s, and keeps
    its paint. Then stand something in the hole: recess(mesh, ...) on the same tier, or there is
    nothing behind it. A hole costs about 8 triangles of the main mesh, so keep it for what needs
    depth: entrances, garage bays, arcades, the ground floor of a named building. Holes may not
    overlap; more can be cut in the same wall later.
    Read painted() first (a cut wall is no longer found by it), and clear_lit() a lit window that was
    there. Returns how many faces were cut; 0 means that w is not where the wall is."""
    rings = [_ccw(outline(h) if isinstance(h, Rect) else list(h)) for h in holes]
    boxes = [(min(u for u, _ in r), max(u for u, _ in r), min(y for _, y in r), max(y for _, y in r)) for r in rings]
    cuts, known = [0], ctx.__dict__.setdefault("cut_faces", {})       # what a cut face was before, by its corners now
    key = lambda mat, pts: (tier, mat, tuple(c for p in pts for c in p))

    def flat(p):
        x, z = p[0] - w.a[0], -p[2] - w.a[1]
        return x * w.eu[0] + z * w.eu[1], p[1]

    def test(mat, pts):
        u0, u1, y0, y1, o0, o1 = on(w, pts)
        if o0 < -deep or o1 > deep or u1 - u0 < .01 or y1 - y0 < .01:
            return False
        if key(mat, pts) not in known and _area([flat(p) for p in pts]) < 1e-5:
            return False
        return any(a < u1 - 1e-4 and b > u0 + 1e-4 and c < y1 - 1e-4 and d > y0 + 1e-4 for a, b, c, d in boxes)

    def redo(source, mat, pos, uv, before=()):
        q = [flat(p) for p in pos]
        k = next((k for k in range(2, len(q)) if abs(_area([q[0], q[1], q[k]])) > 1e-6), None)
        if k is None:
            return
        (ax, ay), (bx, by), (cx, cy) = q[0], q[1], q[k]
        det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)

        def mix(p, vs):                  # what is linear on the face, at the point p
            s, t = ((p[0] - ax) * (cy - ay) - (cx - ax) * (p[1] - ay)) / det, ((bx - ax) * (p[1] - ay) - (p[0] - ax) * (by - ay)) / det
            return tuple(a + s * (b - a) + t * (c - a) for a, b, c in zip(vs[0], vs[1], vs[k]))
        cuts[0] += 1
        out, was = source.prim(mat), (mat, pos, uv, [*before, *rings])
        for part in _minus(_ccw(q), was[3]):
            n = out.n
            _block(out, lambda p: mix(p, pos), (w.n[0], 0.0, -w.n[1]), part, (lambda p: mix(p, uv)) if uv else None)
            known[key(mat, [tuple(out.pos[3 * i:3 * i + 3]) for i in range(n, out.n)])] = was
    again = {}
    if known:                            # faces cut before start over from what they were
        for stay in (True, False):
            def old(mat, pts):
                was = known.get(key(mat, pts))
                if was is None:
                    return False
                if stay:
                    if test(mat, pts):
                        again[id(was)] = was
                    return False
                return id(was) in again
            take(mesh, ctx, old, tier) if stay or again else None
    take(mesh, ctx, test, tier, redo)
    for mat, pos, uv, before in again.values():
        redo(mesh if tier == "main" else getattr(mesh, tier), mat, pos, uv, before)
    return cuts[0]


def recess(m, w, r, depth=0.12, reveal="trim_stone", back="glass_dark", kind=None, rise=None, splay=0.0, floor=None, n=8):
    """The inside of a hole made with cut(): its reveals, `depth` deep, and what closes it at the
    back (back=None: nothing, for a door or a deeper room). Returns (Wall, Rect) of the back: stand a
    sash, a door or a storefront on them, while sill(), head() and arch() stay on w itself.
    kind, rise, n: an arched head springing from r's top edge, as in outline(). splay: how much
    narrower each side is at the back. floor: another material for the bottom ("" = none).
    Use the tier that was cut. A window 10 triangles, a round head 31.

        r = K.opening(1.0, 2.2, .9, 2.6)
        K.cut(mesh, ctx, f.w, [r.opening])
        back, q = K.recess(mesh, f.w, r.opening, .2, reveal=s.brick(), back="glass_dark")
        K.steel_sash(m, back, r, cols=4, rows=3)"""
    o = outline(r, kind, rise, n)
    mit = _mitres(o, True)
    q = [(u - a * splay, y - (b * splay if i > 1 else 0.0)) for i, ((u, y), (a, b)) in enumerate(zip(o, mit))]
    up = Wall(w.a, w.b, tops=True)
    for i in range(len(o)):
        j = (i + 1) % len(o)
        if i == 0 and floor == "":
            continue
        up.face(m, floor or reveal if i == 0 else reveal, [o[i] + (0.0,), o[j] + (0.0,), q[j] + (-depth,), q[i] + (-depth,)])
    if back:
        w.shape(m, back, q, -depth)
    return w.out(-depth), Rect(r.u0 + splay, r.u1 - splay, r.y0, r.y1 - (0 if kind else splay))


def clear_lit(ctx, w, r=None, o=None, reach=0.6):
    """Take the lit night panes of this building out of the Rect r of the Wall w (None: the whole
    wall), up to `reach` in front of it or behind it: wherever a door, a louvre or a recess takes the
    place of a painted window. o: move them to o metres in front of the wall instead (negative:
    behind it, into a recess). Works inside finish() only. Returns how many panes."""
    count, q = 0, r or Rect(0, w.L, -99, 999)
    for mat, p in ctx.lit.prims.items():
        for b in range(getattr(ctx, "lit_start", {}).get(mat, 0), p.n, 4):
            pts = [tuple(p.pos[3 * i:3 * i + 3]) for i in range(b, b + 4)]
            u0, u1, y0, y1, o0, o1 = on(w, pts)
            if not (q.u0 < (u0 + u1) / 2 < q.u1 and q.y0 < (y0 + y1) / 2 < q.y1 and -reach < o0 and o1 < reach):
                continue
            count += 1
            for i in range(b, b + 4):
                if o is None:                                # the schedule write_lit_bin leaves out
                    p.uv[2 * i], p.uv[2 * i + 1] = G.LIT_SKIP_SCHEDULE
                else:
                    p.pos[3 * i] += w.n[0] * (o - o1)
                    p.pos[3 * i + 2] -= w.n[1] * (o - o1)
    return count


def buried(q, y, blocks, slack=0.02):
    """Is the plan point q at height y inside one of `blocks`, a list of (rings, y0, y1) or of
    Volumes? For buildings made of several volumes: skip what stands on a wall another block covers
    (test a point some centimetres in front of it: K.buried(w.at(u, .1), y, vols))."""
    for v in blocks:
        rings, y0, y1 = (v.rings, getattr(v, "base", 0.0), v.top) if hasattr(v, "rings") else v
        if y0 - slack < y < y1 - slack and G.poly_contains(rings if isinstance(rings[0][0], (tuple, list)) else [rings], q):
            return True
    return False


def panes(mesh, ctx, frame=0.0, least=0.35, tiers=("main", "detail")):
    """The windows of a front that has no paint: every upright rectangle of plain glass (materials
    with "glass" in their name) the generator built for this building, as [(Wall, [Rect ...])], one
    Wall for each plane of glass, u from its leftmost pane. That plane is where the glass is: when it
    lies d behind the masonry, w.out(d) is the masonry's face. frame: how much of the pane a sash may
    cover, so that r.opening is the whole pane. For landmarks whose openings are really open."""
    planes = {}
    for tier in tiers:
        for mat, p in (mesh if tier == "main" else mesh.detail).prims.items():
            if "glass" not in mat or mat in G.TEXTURED:
                continue
            v, b0, _ = ctx.start[tier].get(mat, (0, 0, 0))
            for cnt in p.polys[b0:]:
                q = [tuple(p.pos[3 * i:3 * i + 3]) for i in range(v, v + cnt)]
                nx, ny, nz = p.nrm[3 * v:3 * v + 3]
                v += cnt
                if cnt != 4 or abs(ny) > .02:
                    continue
                key = (round(nx, 2), round(nz, 2), round(q[0][0] * nx + q[0][2] * nz, 1))
                planes.setdefault(key, []).append(q)
    out = []
    for key in sorted(planes):
        eu = _unit((-key[1], 0, key[0]))                     # n = (eu.y, -eu.x) in plan
        t = lambda p: p[0] * eu[0] + p[2] * eu[2]
        quads = planes[key]
        p0 = min((p for q in quads for p in q), key=t)
        p1 = max((p for q in quads for p in q), key=t)
        if t(p0) == t(p1):
            continue
        w, rects = Wall((p0[0], -p0[2]), (p1[0], -p1[2]), (key[0], -key[1])), []
        for q in quads:
            u0, u1, y0, y1, o0, o1 = on(w, q)
            if min(u1 - u0, y1 - y0) >= least and abs(_area([(p[0] * w.eu[0] - p[2] * w.eu[1], p[1]) for p in q])) > .97 * (u1 - u0) * (y1 - y0):
                rects.append(Rect(u0 + frame, u1 - frame, y0 + frame, y1 - frame, frame, frame))
        if rects:
            out.append((w, sorted(rects, key=lambda r: (round(r.y0, 1), r.u0))))
    return out


class _Joined(Storey):
    """The tiles of one height on a joined front (see join()), used like a Storey."""
    __slots__ = ("tiles",)

    def __init__(self, w, tiles):
        first = tiles[0][0]
        self.w, self.k, self.y0, self.y1, self.mat, self.uv, self.band, self.nb = w, 0, first.y0, first.y1, first.mat, first.uv, first.band, 0
        self.tiles, self.windows, self.hidden = tiles, [], []
        for s, du in tiles:
            self.nb += s.nb
            for a, b in ((s.windows, self.windows), (s.hidden, self.hidden)):
                for r in a:
                    q = Rect(r.u0 + du, r.u1 + du, r.y0, r.y1, r.fx, r.fy, r.band, r.bay, r.lites, s)
                    q.du = du
                    b.append(q)

    def masonry(self, m, u0, u1, y0, y1, o=0.004):
        return any([s.masonry(m, max(0.0, u0 - du), min(s.w.L, u1 - du), y0, y1, o) for s, du in self.tiles if u1 - du > 0 and u0 - du < s.w.L])

    def brick(self):
        return self.tiles[0][0].brick()

    def blank(self, m, r, o=0.012):
        return r.storey.blank(m, r, o)


def join(faces, gap=0.5, off=0.03):
    """Faces that lie on one front made whole: walls the generator put together from a tile a window
    or a bay (the sheet houses, some landmarks) become one Face again, its storeys with all their
    windows from left to right. Give it to street_faces(), which looks at each Face for itself:
    K.street_faces(K.join(K.painted(mesh, ctx)), ctx, b). gap: the widest slot between two tiles;
    off: how far their planes may differ. Faces that stand alone come back as they are."""
    left, out = list(faces), []
    while left:
        group, grown = [left.pop(0)], True
        w = group[0].w
        span = lambda f: sorted(((p[0] - w.a[0]) * w.eu[0] + (p[1] - w.a[1]) * w.eu[1]) for p in (f.w.a, f.w.b))
        while grown:
            grown = False
            for f in left:
                d = max(abs((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]) for p in (f.w.a, f.w.b))
                if d < off and f.w.n[0] * w.n[0] + f.w.n[1] * w.n[1] > .999 and any(span(f)[0] < span(g)[1] + gap and span(f)[1] > span(g)[0] - gap for g in group):
                    group.append(f)
                    left.remove(f)
                    grown = True
                    break
        if len(group) == 1:
            out.append(group[0])
            continue
        u0, u1 = min(span(f)[0] for f in group), max(span(f)[1] for f in group)
        face = Face(Wall(w.at(u0), w.at(u1)))
        rows = {}
        for f in sorted(group, key=lambda f: span(f)[0]):
            for s in f.storeys:
                rows.setdefault((round(s.y0, 1), round(s.y1, 1)), []).append((s, span(f)[0] - u0))
        face.storeys = [_Joined(face.w, rows[k]) for k in sorted(rows)]
        for k, s in enumerate(face.storeys):
            s.k = k
        face.ahead = max((f.ahead for f in group if f.y0 < 3.0), default=group[0].ahead)
        out.append(face)
    return out


def skin(m, face, mat, o=0.012, ends=None):
    """A painted wall in another plain material (stucco, shiplap, stone) with only its painted windows
    kept: a sheet over the Face, `o` proud, open at every window's painted frame. The plain sills and
    lintels on the detail tier show through: clear_windows() and clear_bands() first. The windows stay
    where they were: face.windows(). Put it on the main mesh, or the paint shows again from afar, and
    frame every window or its edge is seen. 4 triangles a storey and 2 a pier. ends: from where to where
    along the wall, when not all of it (arrises())."""
    w = face.w
    a0, b0 = ends or (0, w.L)
    for s in face.storeys:
        rs = [r.painted for r in s.windows]
        if not rs:
            w.rect(m, mat, a0, b0, s.y0, s.y1, o)
            continue
        lo, hi = min(r.y0 for r in rs), max(r.y1 for r in rs)
        w.rect(m, mat, a0, b0, s.y0, lo, o)
        w.rect(m, mat, a0, b0, hi, s.y1, o)
        for a, b in w.spans([(r.u0, r.u1) for r in rs], a0, b0, least=.002):
            w.rect(m, mat, a, b, lo, hi, o)
        for r in rs:                                         # a window lower than its neighbours
            w.rect(m, mat, r.u0, r.u1, lo, r.y0, o)
            w.rect(m, mat, r.u0, r.u1, r.y1, hi, o)


def arrises(face, faces, o=0.012):
    """From where to where along `face` a sheet `o` proud has to run to meet the sheets of the walls beside it
    (`faces`): a little further at an outer corner, or the paint shows as a line there, and less at an inner one."""
    w, ends = face.w, [0.0, face.w.L]
    for i, p in ((0, w.a), (1, w.b)):
        for f in faces:
            t = f.w
            if t is not w and math.dist(p, t.b if i == 0 else t.a) < .02 and f.y0 < face.y1 and face.y0 < f.y1:
                e = (-t.eu[0], -t.eu[1]) if i == 0 else t.eu
                away = e[0] * w.n[0] + e[1] * w.n[1]                                       # below 0 at an outer corner
                ends[i] += (o * abs(away) / (1 + t.n[0] * w.n[0] + t.n[1] * w.n[1]) + .001) * (1 if away < 0 else -1) * (1 if i else -1)
                break
    return ends


def fit_door(storey, u, width=0.91, leaves=1, jamb=0.055, case=0.16, least=0.76):
    """The widest door that fits between two painted windows: looks for the pier of wall nearest u and
    returns {"u", "width", "case"} for door(u=, width=) and door_case(width=), `width` at most. When
    the pier is narrow the case shrinks first (to 0.06), then the leaf (to `least`); None when not
    even that fits: then hide a window (Storey.blank) or put the door in its place."""
    piers = storey.piers(.02)
    if not piers:
        return None
    a, b = min(piers, key=lambda p: max(p[0] - u, u - p[1], 0) + (0 if p[1] - p[0] > leaves * least + 2 * jamb + .12 else 50))
    free = b - a - 2 * jamb
    c = max(.06, min(case, (free - leaves * width) / 2))
    wide = min(width, (free - 2 * c) / leaves)
    if wide < least:
        return None
    half = leaves * wide / 2 + jamb + c
    return {"u": max(a + half, min(b - half, u)), "width": wide, "case": c}


def along(line, s0, s1):
    """The piece of a plan line (points, a Wall, a bow) from s0 to s1 metres along it, as plan points:
    a sill under one window of a bow, a lintel round a corner: K.sweep(m, K.along(bow, 1.0, 2.4), ...)."""
    pts, out, d = plan_line(line), [], 0.0
    for p, q in zip(pts, pts[1:]):
        L = math.dist(p, q)
        for s in (s0, s1):
            if d - 1e-9 <= s <= d + L + 1e-9 and L > 0:
                t = (s - d) / L
                out.append((s, (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)))
        d += L
        if s0 < d < s1:
            out.append((d, q))
    out.sort()
    return [p for i, (s, p) in enumerate(out) if i == 0 or s - out[i - 1][0] > 1e-3]


# ---- windows ---------------------------------------------------------------------------------
# All of these take the window's Rect (its glass) and stand on r.opening, the hole in the masonry.
# Front to back: head and sill 0.05 to 0.12 out, casing 0.05, upper sash 0.036, lower sash 0.014.

def casing(m, w, r, mat="kit_white", width=0.05, proud=0.05, sides="rtl", effort=None):
    """The brick mould round an opening: a reveal back to the sash, a splayed face, an outer
    return; 2 cm of it lies over the masonry and tucks behind the head and the sill.
    22 / 16 / 12 triangles on three sides."""
    e, op = _eff(effort, r.y0), r.opening
    prof = ([(0, .012), (0, proud * .72), (width * .5, proud), (width, proud), (width, 0)], [(0, .012), (0, proud), (width, proud), (width, 0)],
            [(0, 0), (0, proud), (width, proud)])[2 - e]
    trim(m, w, around(op.grow(.02 - width, .02 - width if sides == "ring" else .015, .02 - width), sides), prof, mat, closed=sides == "ring", ends=False)


def sill(m, w, r, mat="trim_stone", h=0.1, d=0.1, ears=0.06, slope=0.02, effort=None, far=None):
    """A stone sill under an opening, d proud and `ears` wider at each side, top sloped, a drip
    groove under it (26 / 10 / 4 triangles high up, fewer below eye level where its underside
    cannot be seen). A sill painted below it is hidden (2 more). far: see window()."""
    e, op = _eff(effort, r.y0), r.opening
    h = max(h, op.y0 - r.painted.y0 + .012)
    if r.storey:
        r.storey.hide(m, r, "under", under=h)
    prof = sill_profile(h, d, slope, drip=e == 2)
    line = w.part(op.u0 - ears, op.u1 + ears)
    sweep(m, line, prof if e else [(0, 0), (d, 0), (d, h - slope / 2), (0, h)], mat, op.y0 - h, ends=e > 0, tops=w.tops)
    if far:
        w.box(far, mat, op.u0 - ears + .005, op.u1 + ears - .005, op.y0 - h + .004, op.y0 - slope, 0, d - FARTHER, "f" + ("t" if op.y0 < TOP else "") + ("b" if op.y0 - h > LOW else ""))


def head(m, w, r, kind="flat", mat="trim_stone", h=0.2, d=0.06, ears=0.1, rise=0.18, joint="kit_mortar", key=None, fill="kit_white", effort=None, far=None):
    """What carries the wall over an opening; sits on r.opening's top edge, d proud.
    "flat"       a stone lintel (8 triangles)
    "cap"        a lintel with a small moulded cornice on it (70 / 30 / 30)
    "splayed"    a flat arch of tapering voussoirs with joints (20 / 16 / 8)
    "key"        the same with a proud keystone (34 / 20 / 16)
    "soldier"    upright bricks with their joints, nearly flush: give a brick colour (42 / 14 / 8)
    "segmental", "round", "pointed", "tudor"   an arch() springing from the opening's top corners,
                 the space under it filled in `fill` (wood) because the painted glass is square
                 (segmental 54 / 40 / 28, round 76 / 58 / 28, pointed 127 / 91 / 33)
    "hood"       a label mould over the head with short drops (46 / 30 / 16)
    "pediment"   a triangular pediment on a flat cornice (71 / 35 / 29)
    A lintel painted above it is hidden (2 more). far: see window()."""
    e, op = _eff(effort, r.y1), r.opening
    u0, u1, y = op.u0, op.u1, op.y1
    if mat == "wall_brick" and r.storey:
        mat = r.storey.brick()
    unit, unit_joint = _units(mat, joint)
    if kind != "hood":
        h = max(h, r.painted.y1 - y + .012)
        if r.storey:
            r.storey.hide(m, r, "over", over=h)
    if far:
        q = Rect(u0 - ears + .005, u1 + ears - .005, y + .004, y + h - .004)
        if kind in ("flat", "cap", "pediment"):
            w.box(far, mat, q.u0, q.u1, q.y0, q.y1, 0, d - FARTHER, "fb" if y > LOW else "f")
        elif kind in ("splayed", "key"):
            w.rect(far, unit, q.u0, q.u1, q.y0, q.y1, d * .7 - FARTHER)
        elif kind != "soldier" and kind != "hood":
            arch(far, w, u0, u1, y, kind, mat, rise=rise if kind == "segmental" else None, ring=h - .01, d=max(.012, d - FARTHER), fill=None, effort=0)
    if kind in ("flat", "cap"):
        w.box(m, mat, u0 - ears, u1 + ears, y, y + h, 0, d)
        if kind == "cap":
            c = .09 + .3 * h
            prof = stack(step(.012), ogee(.45 * c, .035), step(.02), step(0, .3 * c), step(-.067, .25 * c)) if e == 2 else [(0, 0), (.055, .3 * c), (.067, .75 * c), (0, c)]
            sweep(m, w.returns(u0 - ears, u1 + ears, d), prof, mat, y + h)
    elif kind in ("splayed", "key"):
        n = 7 if e == 2 else 5
        s = min(.35 * h, ears + .06)
        x0, x1 = u0 - .02, u1 + .02
        w.slab(m, unit, [(x0, y), (x1, y), (x1 + s, y + h), (x0 - s, y + h)], 0, d * .7)
        for k in range(1, n) if e else ():
            t = k / n
            a, b = x0 + (x1 - x0) * t, x0 - s + (x1 - x0 + 2 * s) * t
            if kind == "splayed" or abs(t - .5) > 1 / n:
                w.shape(m, unit_joint, [(a - .004, y), (a + .004, y), (b + .004, y + h), (b - .004, y + h)], d * .7 + .003)
        if kind == "key":
            keystone(m, w, (u0 + u1) / 2, y - .02, y + h + .04, key or mat, .13 + .02 * h, d * .7, d * .7 + .04, e)
    elif kind == "soldier":
        w.box(m, unit, u0 - ears, u1 + ears, y, y + h, 0, .012)
        n = round((u1 - u0 + 2 * ears) / COURSE / (1 if e == 2 else 4))
        for k in range(1, n) if e else ():
            u = u0 - ears + (u1 - u0 + 2 * ears) * k / n
            w.rect(m, unit_joint, u - .005, u + .005, y, y + h, .015)
    elif kind == "hood":
        drop = min(.3, .2 * op.h)
        prof = [(0, 0), (.0, d * .6), (.02, d + .03), (.05, d + .03), (.1, 0)] if e else [(0, 0), (0, d + .03), (.08, d + .03)]
        p = [(u1 + .06, y - drop), (u1 + .06, y + .05), (u0 - .06, y + .05), (u0 - .06, y - drop)]
        trim(m, w, p, prof, mat)
        if e == 2:
            for s, x in ((-1, u0 - .06), (1, u1 + .06)):
                w.box(m, mat, min(x, x + s * .14), max(x, x + s * .14), y - drop - .1, y - drop, 0, d + .035, "flrb")
    elif kind == "pediment":
        pediment(m, w, u0 - ears, u1 + ears, y + .02, min(rise * (u1 - u0 + 2 * ears) * 1.2, .6), mat, d=d + .06, effort=e)
    else:
        arch(m, w, u0, u1, y, kind, mat, rise=rise if kind == "segmental" else None, ring=h, d=d, key=key, joint=joint, fill=fill, effort=e)


def _sash_lites(r, lights):
    """(bars across as fractions, bars up per sash) from lights: None = as painted, (cols, rows)."""
    if lights is None:
        return r.lites[0], 1
    return tuple(k / lights[0] for k in range(1, lights[0])), lights[1]


def muntins(m, w, r, us, ys, mat="kit_white", o=0.012, width=0.022, effort=None):
    """Glazing bars across the Rect r at the heights ys and along it at the places us, their face o
    out: bevelled bars 6 triangles each at effort 2, flat ones 2 below that."""
    e, h = _eff(effort, r.y0), width / 2
    k = h * .45
    for u in us:
        if e == 2:
            for a, b, oa, ob in ((-h, -k, o - .012, o), (-k, k, o, o), (k, h, o, o - .012)):
                w.face(m, mat, [(u + a, r.y0, oa), (u + b, r.y0, ob), (u + b, r.y1, ob), (u + a, r.y1, oa)])
        else:
            w.rect(m, mat, u - h, u + h, r.y0, r.y1, o)
    for y in ys:
        if e == 2:
            for a, b, oa, ob in ((-h, -k, o - .012, o), (-k, k, o, o), (k, h, o, o - .012)):
                w.face(m, mat, [(r.u0, y + a, oa), (r.u1, y + a, oa), (r.u1, y + b, ob), (r.u0, y + b, ob)])
        else:
            w.rect(m, mat, r.u0, r.u1, y - h, y + h, o)


def hung(m, w, r, mat="kit_white", lights=None, meet=0.5, up=0.0, effort=None):
    """A double-hung sash filling the opening inside its casing: upper sash in front of the lower
    one, meeting rail, stiles that cover the painted frame, and muntins. lights: (columns, rows) of
    EACH sash, so (3, 2) is six over six, or ((3, 2), (1, 1)) for six over one; None follows the
    painted bars. meet: height of the meeting rail (fraction). up: how far the lower sash stands
    open (m). One over one 26 / 14 / 2 triangles, plus 6 / 2 / 0 a muntin."""
    e, op = _eff(effort, r.y0), r.opening
    pair = lights if lights and isinstance(lights[0], tuple) else (lights, lights)
    if lights is None and r.lites[1]:
        meet = r.lites[1][len(r.lites[1]) // 2]
    ym = r.y0 + r.h * meet
    if e == 0:
        w.rect(m, mat, r.u0, r.u1, ym - .03, ym + .03, .02)
        return
    s = max(.04, .012 + .3 * r.fx)
    out = Rect(op.u0 + .02, op.u1 - .02, op.y0, op.y1 - .02)
    gu0, gu1 = max(r.u0, out.u0 + s), min(r.u1, out.u1 - s)
    ou, ol = .036, .014
    for k, (y0, y1, g0, g1, o) in enumerate(((ym - .02, out.y1, ym + .02, min(r.y1, out.y1 - .045), ou),
                                           (out.y0 + up, ym - .02 + up, max(r.y0, out.y0 + .07) + up, ym - .02 + up, ol))):
        g = Rect(gu0, gu1, g0, g1)
        frame(m, w, mat, Rect(out.u0, out.u1, y0, y1), g, o, returns="i" if e == 2 else "")
        if k == 0 and e == 2 and y0 > LOW - .3:
            w.box(m, mat, out.u0, out.u1, y0, y0 + .1, ol, ou, "b")
        across, rows = _sash_lites(r, pair[k])
        muntins(m, w, g, [r.u0 + r.w * f for f in across], [g0 + (g1 - g0) * i / rows for i in range(1, rows)], mat, o - .003, effort=e)


def casement(m, w, r, mat="kit_white", leaves=None, lights=None, ajar=None, effort=None):
    """Side-hung casements between mullions: a fixed frame, each leaf's own stiles and rails and its
    glazing bars. leaves: how many side by side (None: where the painting has upright bars);
    lights: (columns, rows) of a leaf (None: the painted cross bars). ajar: index of a leaf shown
    standing open by a hand's breadth. Two plain leaves 28 / 16 / 2 triangles."""
    e, op = _eff(effort, r.y0), r.opening
    edges = [0.0] + list(r.lites[0]) + [1.0] if leaves is None else [k / leaves for k in range(leaves + 1)]
    out = Rect(op.u0 + .02, op.u1 - .02, op.y0, op.y1 - .02)
    if e == 0:
        for f in edges[1:-1]:
            w.rect(m, mat, r.u0 + r.w * f - .03, r.u0 + r.w * f + .03, r.y0, r.y1, .02)
        return
    n = len(edges) - 1
    for k in range(n):
        a = out.u0 if k == 0 else r.u0 + r.w * edges[k] + .004
        b = out.u1 if k == n - 1 else r.u0 + r.w * edges[k + 1] - .004
        o = .024 + (.035 if ajar == k else 0)
        g = Rect(max(a + .045, r.u0) if k == 0 else a + .045, min(b - .045, r.u1) if k == n - 1 else b - .045, max(r.y0, out.y0 + .05), min(r.y1, out.y1 - .045))
        frame(m, w, mat, Rect(a, b, out.y0, out.y1), g, o, returns="i" if e == 2 or ajar == k else "")
        if ajar == k:
            w.box(m, mat, a, b, out.y0, out.y1, 0, o, "lr")
        cols, rows = lights or (1, len(r.lites[1]) + 1)
        ys = [r.y0 + r.h * f for f in r.lites[1]] if lights is None else [g.y0 + g.h * i / rows for i in range(1, rows)]
        muntins(m, w, g, [g.u0 + g.w * i / cols for i in range(1, cols)], ys, mat, o - .003, effort=e)


def steel_sash(m, w, r, mat="kit_black", cols=None, rows=None, vent=None, open_by=0.0, effort=None):
    """An industrial steel sash: a slim frame, thin bars, and an operable vent (a heavier frame round
    a block of panes). cols, rows: panes across and up (None: as painted). vent: (first column, last
    column, first row, last row) of the vent, counted from the left and from the bottom, inclusive.
    open_by: metres its foot stands out (0 = shut). 4 x 3 panes with a vent 64 / 26 / 12 triangles, open 100 / 74 / 12."""
    e, op = _eff(effort, r.y0), r.opening
    us = [r.u0 + r.w * (f if cols is None else 0) for f in r.lites[0]] if cols is None else [r.u0 + r.w * k / cols for k in range(1, cols)]
    ys = [r.y0 + r.h * f for f in r.lites[1]] if rows is None else [r.y0 + r.h * k / rows for k in range(1, rows)]
    frame(m, w, mat, op, Rect(r.u0 + .012, r.u1 - .012, r.y0 + .012, r.y1 - .012), .022, returns="i" if e == 2 else "")
    if e == 0:
        muntins(m, w, r, us[len(us) // 2:len(us) // 2 + 1], ys[len(ys) // 2:len(ys) // 2 + 1], mat, .012, .03, 0)
        return
    muntins(m, w, r, us, ys, mat, .014, .026, e)
    if vent:
        U, Y = [r.u0] + us + [r.u1], [r.y0] + ys + [r.y1]
        a, b, c, d = U[vent[0]], U[vent[1] + 1], Y[vent[2]], Y[vent[3] + 1]
        if open_by <= 0:
            frame(m, w, mat, Rect(a - .02, b + .02, c - .02, d + .02), Rect(a + .022, b - .022, c + .022, d - .022), .03, returns="io" if e == 2 else "")
        else:   # hung at the top, its foot pushed out; the two stays
            q = [(a, d, .02), (a, c, .02 + open_by), (b, c, .02 + open_by), (b, d, .02)]
            tube(m, w, q, flat_section(.04, .04), mat, closed=True)
            mid = [(U[k], Y[j], .02 + open_by * (d - Y[j]) / (d - c)) for k in range(vent[0] + 1, vent[1] + 1) for j in (vent[2], vent[3] + 1)]
            for p, s in zip(mid[::2], mid[1::2]):
                tube(m, w, [p, s], flat_section(.026, .02), mat, caps=False)
            for x in (a + .01, b - .01):
                tube(m, w, [(x, (c + d) / 2, .0), (x, c + .05, .02 + open_by * .93)], flat_section(.012, .02), mat, caps=False)


def fixed(m, w, r, mat="kit_alum", us=None, ys=None, bar=0.05, proud=0.045, effort=None):
    """A fixed metal window: square frame and square mullions and transoms at the painted bars (or
    at the fractions us across and ys up). 14 / 8 / 8 triangles and 6 / 2 / 2 a bar."""
    e, op = _eff(effort, r.y0), r.opening
    us, ys = r.lites[0] if us is None else us, r.lites[1] if ys is None else ys
    frame(m, w, mat, op, r.grow(-.01), proud, returns="i" if e == 2 else "")
    h = bar / 2
    for f in us:
        w.box(m, mat, r.u0 + r.w * f - h, r.u0 + r.w * f + h, r.y0, r.y1, 0, proud - .006, "flr" if e == 2 else "f")
    for f in ys:
        y = r.y0 + r.h * f
        w.box(m, mat, r.u0, r.u1, y - h, y + h, 0, proud - .01, "f" + ("t" if y < TOP else "b") if e == 2 else "f")


def storefront(m, w, r, mat="kit_alum", mullions=2, transom=None, bulkhead=0.45, base="blk_granite", bar=0.05, proud=0.09,
               sill=0.0, cap=0.0, beads=False, doors=(), effort=None):
    """Shop glazing between piers, r the whole opening: a bulkhead with its sill, square tubes for
    the head, the sill and the uprights, and a transom bar. mullions: how many between the ends, or
    their places as fractions. transom: height of the transom bar (m from the ground); a rail at 0.75
    is one too, with bulkhead=0. Three lites with a transom 84 / 42 / 20 triangles.
    sill: height of a sloping sill track or of a kerb in `base` under the glass (use bulkhead=0).
    cap: width of a pressure cap with a bevelled nose on every upright (10 each). beads: chamfered
    glazing beads round the lites (8 each; both at effort 2 only). doors: [(u0, u1)] where sill,
    bulkhead and transom stop: put mullions at their sides and a door() between them. Round a curved
    corner: storefront_run()."""
    e = _eff(effort, r.y0)
    us = [k / (mullions + 1) for k in range(1, mullions + 1)] if isinstance(mullions, int) else mullions
    y0 = r.y0
    if doors or sill or cap or beads:
        _storefront(m, w, r, mat, us, transom, bulkhead, base, bar, proud, sill, cap, beads, doors, e)
        return
    if bulkhead:
        y0 = r.y0 + bulkhead
        w.rect(m, base, r.u0, r.u1, r.y0, y0 - .05, .05)
        w.box(m, mat, r.u0, r.u1, y0 - .05, y0, 0, proud + .025, "ftb" if y0 > LOW else "ft")
        for a, b in zip([0.0] + list(us), list(us) + [1.0]) if e == 2 else ():   # a sunk panel under each lite
            q = Rect(r.u0 + r.w * a + .09, r.u0 + r.w * b - .09, r.y0 + .1, y0 - .14)
            if q.w > .2 and q.h > .1:
                trim(m, w, around(q, "ring"), [(0, .064), (.02, .064), (.02, .05)], base, closed=True)
    side = "flr" if e else "f"
    w.box(m, mat, r.u0, r.u1, r.y1 - bar, r.y1, 0, proud, "fb" if e else "f")
    w.box(m, mat, r.u0, r.u1, y0, y0 + bar, 0, proud, "ft" if e and y0 < TOP else "f")
    for x in [r.u0] + [r.u0 + r.w * f - bar / 2 for f in us] + [r.u1 - bar]:
        w.box(m, mat, x, x + bar, y0 + bar, r.y1 - bar, 0, proud, side)
    if transom:
        w.box(m, mat, r.u0 + bar, r.u1 - bar, transom - bar / 2, transom + bar / 2, 0, proud - .008, "fb" if e else "f")


def _storefront(m, w, r, mat, us, transom, bulkhead, base, bar, proud, sill, cap, beads, doors, e):
    ends = [r.u0] + [r.u0 + r.w * f - bar / 2 for f in us] + [r.u1 - bar]
    foot = r.y0 + (bulkhead or 0)
    side = "flr" if e else "f"
    for a, b in w.spans(doors, r.u0, r.u1):
        if bulkhead:                                         # as in storefront(): the plinth, its ledge, a sunk panel under each lite
            sides = "lr" if e and doors else ""
            w.box(m, base, a, b, r.y0, foot - .05, 0, .05, "f" + sides)
            w.box(m, mat, a, b, foot - .05, foot, 0, proud + .025, ("ftb" if foot > LOW else "ft") + sides)
            for x0, x1 in zip(ends, ends[1:]) if e == 2 else ():
                q = Rect(x0 + bar / 2 + .09, x1 + bar / 2 - .09, r.y0 + .1, foot - .14)
                if q.w > .2 and q.h > .1 and a < q.u and q.u < b:
                    trim(m, w, around(q, "ring"), [(0, .064), (.02, .064), (.02, .05)], base, closed=True)
        if sill:                                             # a kerb of stone, or a metal track that sheds water
            sweep(m, w.part(a, b), [(proud + .03, 0), (proud + .03, sill * .55), (0, sill)], mat if sill <= .11 else base, foot, ends=bool(doors) and e > 0)
        w.box(m, mat, a, b, foot + sill, foot + sill + bar, 0, proud, "ft" if e else "f")
        if transom:
            w.box(m, mat, a, b, transom - bar / 2, transom + bar / 2, 0, proud - .008, "fb" if e else "f")
    w.box(m, mat, r.u0, r.u1, r.y1 - bar, r.y1, 0, proud, "fb" if e else "f")
    for x in ends:
        c = x + bar / 2
        lo = r.y0 if any(abs(c - d) < bar * 1.5 for q in doors for d in q) else foot + sill
        if any(a + bar < c < b - bar for a, b in doors):
            continue
        w.box(m, mat, x, x + bar, lo, r.y1 - bar, 0, proud, side)
        if cap and e == 2:
            h = cap / 2
            w.plan(m, mat, [(c - h, proud), (c - h, proud + .015), (c - h + .012, proud + .03), (c + h - .012, proud + .03), (c + h, proud + .015),
                    (c + h, proud)], lo, r.y1 - .005, False, False)
    if beads and e == 2:
        for x0, x1 in zip(ends, ends[1:]):
            door = any(a - bar < x0 and x1 < b + bar for a, b in doors)
            for y0, y1 in ([(foot + sill + bar, transom - bar / 2), (transom + bar / 2, r.y1 - bar)] if transom else [(foot + sill + bar, r.y1 - bar)]):
                if y1 - y0 > .1 and x1 - x0 > .15 + bar and not (door and y0 < 1):
                    trim(m, w, around(Rect(x0 + bar + .02, x1 - .02, y0 + .02, y1 - .02), "ring"), [(0, .008), (.02, .03)], mat, closed=True)


def curtain_caps(m, w, us, ys, y0, y1, mat="kit_alum", u0=0.0, u1=None, width=0.06, proud=0.07, nose=False, gasket=False, splice=0.0, gaps=(), effort=None):
    """Snap-on caps of a curtain wall: uprights at `us` (m along the wall) from y0 to y1, level caps
    at the heights ys running u0..u1, a little less proud. 4 to 6 triangles each (effort 0: 2), however long:
    put them on the painted mullions. gaps: Rects (doors, signs) the caps stop at.
    For effort 2: nose, a bevelled front (4 more an upright); gasket, a dark line at each side (4);
    splice, a joint every so many metres up, one storey as a rule (2 each), and a clip at the foot (10)."""
    e, h = _eff(effort, y0), width / 2
    u1 = w.L if u1 is None else u1
    c = min(.018, .3 * width) if nose and e == 2 else 0
    for u in us:
        for a, b in w.spans([(r.y0, r.y1) for r in gaps if r.u0 < u < r.u1], y0, y1):
            if c:
                w.plan(m, mat, [(u - h, 0), (u - h, proud - c), (u - h + c, proud), (u + h - c, proud), (u + h, proud - c), (u + h, 0)], a, b, False, False)
            else:
                w.box(m, mat, u - h, u + h, a, b, 0, proud, "flr" if e else "f")
            if e < 2:
                continue
            for s in (-1, 1) if gasket else ():
                w.rect(m, "kit_seal", u + s * (h + .006) - .006, u + s * (h + .006) + .006, a, b, .004)
            for k in range(1, int((b - a) / splice) + 1) if splice else ():
                if a + k * splice < b - .1:
                    w.rect(m, "kit_seal", u - h + c, u + h - c, a + k * splice - .004, a + k * splice + .004, proud + .002)
            if splice and a < .5:
                w.box(m, mat, u - h - .02, u + h + .02, a, a + .06, 0, proud + .006)
    for y in ys:
        for a, b in w.spans([(r.u0, r.u1) for r in gaps if r.y0 < y < r.y1], u0, u1):
            w.box(m, mat, a, b, y - h, y + h, 0, proud - .015, "f" + ("t" if y < TOP else "") + ("b" if y > LOW else "") if e else "f")


def louvre(m, w, r, mat="kit_steel", pitch=0.09, rim=0.04, depth=0.05, dark="kit_dark", effort=None):
    """A louvred grille in a frame, r its outside: sloping blades over a dark back.
    16 + 2 a blade (1 m high 44 / 38 / 20 triangles; the lower efforts take wider blades)."""
    e = _eff(effort, r.y0)
    pitch *= (2.2, 1.5, 1)[e]
    q = r.grow(-rim)
    w.rect(m, dark, q.u0, q.u1, q.y0, q.y1, .006)
    frame(m, w, mat, r, q, depth + .008, returns="io" if e else "")
    n = max(2, round(q.h / pitch))
    p = q.h / n
    for k in range(n):
        y = q.y0 + k * p
        w.face(m, mat, [(q.u0, y, depth), (q.u1, y, depth), (q.u1, y + p * .8, .01), (q.u0, y + p * .8, .01)])


def window_bars(m, w, r, mat="kit_iron", pitch=0.12, o=0.07, rails=2, belly=0.0, effort=None):
    """A security grille over an opening: upright square bars through flat rails that are let into
    the masonry at both sides. belly: how far the bars bulge out in their lower half (0.12).
    A 1 m opening 90 / 62 / 12 triangles, bellied 258 / 174 / 28."""
    e, op = _eff(effort, r.y0), r.opening
    n = max(2, round(op.w / (pitch * (1.8 if e == 0 else 1))))
    for k in range(1, n):
        u = op.u0 + op.w * k / n
        if belly:
            bow_ = [(0, 0), (.1, .75), (.28, 1), (.45, .7), (.62, 0), (1, 0)] if e == 2 else [(0, 0), (.25, 1), (.62, 0), (1, 0)]
            line = [(op.y0 + .03 + (op.h - .06) * t, o + belly * b) for t, b in bow_]
            for (ya, oa), (yb, ob) in zip(line, line[1:]):
                w.face(m, mat, [(u - .008, ya, oa + .016), (u + .008, ya, oa + .016), (u + .008, yb, ob + .016), (u - .008, yb, ob + .016)])
                for s in (-1, 1) if e else ():
                    q = [(u + s * .008, ya, oa), (u + s * .008, ya, oa + .016), (u + s * .008, yb, ob + .016), (u + s * .008, yb, ob)]
                    w.face(m, mat, q if s < 0 else q[::-1])
            continue
        w.box(m, mat, u - .008, u + .008, op.y0 + .03, op.y1 - .03, o, o + .016, "flr" if e == 2 else "f")
    for k in range(rails):
        y = op.y0 + op.h * (.12 + .76 * (k / (rails - 1) if rails > 1 else .5))
        w.box(m, mat, op.u0 - .07, op.u1 + .07, y - .016, y + .016, o + .001, o + .022, "flrtb" if e else "f")
        for u in (op.u0 - .07, op.u1 + .045) if e else ():
            w.box(m, mat, u, u + .025, y - .016, y + .016, 0, o + .001, "lr" + ("t" if y < TOP else "") + ("b" if y > LOW else ""))


def shutters(m, w, r, mat="kit_green", slats=True, dogs=False, iron="kit_iron", effort=None, far=None):
    """A pair of louvred shutters folded back against the wall beside an opening, each half its
    width. dogs: their hinges and the S-shaped iron catches that hold them open (64 more).
    136 / 96 / 4 triangles the pair. far: the mesh.detail for a flat copy 0.02 out (4), behind this one;
    take the old slab out first."""
    e, op = _eff(effort, r.y0), r.opening
    if far:
        for u in (op.u0 - .03 - op.w / 2, op.u1 + .03):
            w.rect(far, mat, u + .004, u + op.w / 2 - .004, op.y0 + .024, op.y1 - .014, .02)
    if dogs and e:
        for s, u in ((-1, op.u0), (1, op.u1)):
            for y in (op.y0 + .16 * op.h, op.y1 - .14 * op.h):
                a, c = sorted((u - s * .02, u + s * .14))
                w.box(m, iron, a, c, y - .014, y + .014, .04, .047, "f" + ("t" if y < TOP else "b"))
            x, y = u + s * (.03 + op.w / 2) - s * .02, op.y0 + .05      # the catch at the foot of the outer stile
            pts = [(x - .02, y - .075), (x + .012, y - .07), (x + .006, y - .02), (x - .006, y + .02), (x - .012, y + .06), (x + .02, y + .075)]
            tube(m, w, [(a, b, .05) for a, b in pts], [(.006, -.004), (0, .006), (-.006, -.004)], iron, caps=False, skip_back=True)
            disc(m, w, x, y, .06, .014, iron, 6)
    b = op.w / 2
    for u in (op.u0 - .03 - b, op.u1 + .03):
        s = Rect(u, u + b, op.y0 + .02, op.y1 - .01)
        if e == 0:
            w.box(m, mat, s.u0, s.u1, s.y0, s.y1, 0, .04, "f")
            continue
        mid = s.y0 + s.h * .47
        w.box(m, mat, s.u0, s.u1, s.y0, s.y1, 0, .024)
        for y0, y1 in ((s.y0 + .09, mid - .04), (mid + .04, s.y1 - .07)):
            n = round((y1 - y0) / (.07 if e == 2 else .14)) if slats else 1
            for k in range(n):
                y = y0 + (y1 - y0) * k / n
                w.face(m, mat, [(s.u0 + .055, y, .037), (s.u1 - .055, y, .037), (s.u1 - .055, y + (y1 - y0) / n * .85, .025), (s.u0 + .055, y + (y1 - y0) / n * .85, .025)])
        for a, c in ((s.u0, s.u0 + .055), (s.u1 - .055, s.u1)):
            w.box(m, mat, a, c, s.y0, s.y1, .024, .04)
        for y0, y1 in ((s.y0, s.y0 + .09), (mid - .04, mid + .04), (s.y1 - .07, s.y1)):
            w.rect(m, mat, s.u0 + .055, s.u1 - .055, y0, y1, .04)


def window(m, w, r, kind="hung", mat="kit_white", lights=None, sill_mat="trim_stone", head_kind="flat", head_mat=None,
           sill_h=0.1, sill_d=0.1, head_h=0.2, head_d=0.06, effort=None, far=None, **kw):
    """A whole window round a painted (or explicit) glass rectangle: casing, sash, sill and head.
    kind: "hung", "casement", "steel", "fixed", or None for the surround alone; kw goes to that
    function (cols, rows, vent, leaves, meet ...). sill_mat / head_kind None: without. A two over
    two hung window with sill and flat head: 94 / 52 / 26 triangles.
    far: the mesh.detail to put plain copies of the sill and the head on, 8 triangles, a little less
    proud so that this one covers them: they are what is left of the window beyond the close tier's
    reach. Take the old sills and heads out first (clear_windows)."""
    e = _eff(effort, r.y0)
    if kind in ("hung", "casement", None):
        casing(m, w, r, mat, effort=e)
    if kind == "hung":
        hung(m, w, r, mat, lights, effort=e, **kw)
    elif kind == "casement":
        casement(m, w, r, mat, lights=lights, effort=e, **kw)
    elif kind == "steel":
        steel_sash(m, w, r, mat, effort=e, **kw)
    elif kind == "fixed":
        fixed(m, w, r, mat, effort=e, **kw)
    if sill_mat:
        sill(m, w, r, sill_mat, sill_h, sill_d, effort=e, far=far)
    if head_kind:
        head(m, w, r, head_kind, head_mat or sill_mat or "trim_stone", head_h, head_d, effort=e, far=far)


# ---- arches ----------------------------------------------------------------------------------

def arch_points(kind, u0, u1, y, rise=None, n=8):
    """An arch's underside from its right springing over the crown to its left one, as n + 1 (u, y)
    points: "round", "segmental" (rise as a fraction of the span if under 1, else metres; default
    0.18), "elliptic", "pointed" (rise default 0.87 of the span, equilateral) or "tudor"
    (four-centred, rise default 0.33). Pointed kinds use an even n so that a point is the apex."""
    s, c = (u1 - u0) / 2, (u0 + u1) / 2
    span = 2 * s
    rise = {"round": s, "segmental": .18 * span, "elliptic": .3 * span, "pointed": .866 * span,
            "tudor": .33 * span}[kind] if rise is None else rise * span if rise < 1 and kind != "round" else rise
    if kind in ("round", "elliptic"):
        rise = s if kind == "round" else rise
        return [(c + s * math.cos(math.pi * k / n), y + rise * math.sin(math.pi * k / n)) for k in range(n + 1)]
    if kind == "segmental":
        R = (s * s + rise * rise) / (2 * rise)
        t = math.asin(min(1.0, s / R)) if rise <= s else math.pi - math.asin(s / R)
        return [(c + R * math.sin(t - 2 * t * k / n), y + rise - R + R * math.cos(t - 2 * t * k / n)) for k in range(n + 1)]
    n = max(2, n + n % 2)
    if kind == "pointed":
        R = (s * s + rise * rise) / (2 * s)
        t = math.asin(min(1.0, rise / R))
        half = [(s - R + R * math.cos(t * k / (n // 2)), R * math.sin(t * k / (n // 2))) for k in range(n // 2 + 1)]
    else:   # tudor: a tight curve at the haunch, then nearly straight to the apex
        r = min(.55 * rise, .4 * s)
        dx, D = s - r, math.hypot(s - r, rise)
        t = math.pi - math.atan2(rise, dx) - math.acos(min(1.0, r / D))
        k1 = max(2, n // 4 + 1)
        half = [(s - r + r * math.cos(t * k / k1), r * math.sin(t * k / k1)) for k in range(k1 + 1)]
        k2 = max(1, n // 2 - k1)
        (x, h) = half[-1]
        half += [(x * (1 - k / k2), h + (rise - h) * (k / k2) + .03 * rise * math.sin(math.pi * k / k2)) for k in range(1, k2 + 1)]
    half[-1] = (0.0, rise)
    return [(c + a, y + b) for a, b in half] + [(c - a, y + b) for a, b in reversed(half[:-1])]


def keystone(m, w, u, y0, y1, mat="trim_stone", width=0.18, o0=0.0, o1=0.1, effort=2):
    """A wedge-shaped keystone centred on u from y0 to y1, its face o1 out, wider at the top
    (18 / 8 / 8 triangles; effort 2 gives its face a raised, bevelled centre)."""
    mat = laid(mat)
    a, b = width * .4, width * .58
    w.slab(m, mat, [(u - a, y0), (u + a, y0), (u + b, y1), (u - b, y1)], o0, o1)
    if effort >= 2:
        k, h = .55, (y1 - y0) * .14
        p = [(u - a, y0), (u + a, y0), (u + b, y1), (u - b, y1)]
        q = [(u - a * k, y0 + h), (u + a * k, y0 + h), (u + b * k, y1 - h), (u - b * k, y1 - h)]
        for i in range(4):
            j = (i + 1) % 4
            w.face(m, mat, [p[i] + (o1,), p[j] + (o1,), q[j] + (o1 + .018,), q[i] + (o1 + .018,)])
        w.face(m, mat, [v + (o1 + .018,) for v in q])


def orders_profile(orders, roll=0.02):
    """The (r, o) profile of a moulded arch or door order for trim(): orders is a list of (width,
    proud) from the opening outward, each a square step with its inner edge rolled off."""
    out, r, last = [(0.0, 0.0)], 0.0, 0.0
    for width, o in orders:
        out += [(r, max(last, o - roll)), (r + roll * .3, o - roll * .3), (r + roll, o)]
        r, last = r + width, o
        out.append((r, o))
    return out + [(r, 0.0)]


def arch(m, w, u0, u1, y, kind="round", mat="trim_stone", rise=None, ring=0.25, d=0.05, stones=None, key=None, joint="kit_mortar",
         fill=None, legs=0.0, orders=None, hood=None, effort=None):
    """An arched head over the opening u0..u1 springing at height y, d proud: a ring of voussoirs
    `ring` metres deep with their joints, its underside and its back.

    kind, rise: see arch_points(). stones: how many voussoirs (default by size; use about
    length / 0.07 with mat="wall_brick" for a brick rowlock). key: material of a proud keystone
    (round, segmental and elliptic). fill: material of a flat panel under the arch, for a square
    window. orders: instead of voussoirs, a moulded arch, a list of (width, proud) from the opening
    outward (orders_profile), whose mouldings run `legs` metres down the jambs. hood: material of a
    label mould round the back of the ring.
    A 1.2 m round head of 11 stones 84 / 68 / 24 triangles; two moulded orders 196 / 160 / 68."""
    e = _eff(effort, y)
    span = u1 - u0
    mat, joint = _units(mat, joint)
    if orders:
        n = (10, 8, 6)[2 - e]
        p = arch_points(kind, u0, u1, y, rise, n)
        if legs:
            p = [(u1, y - legs)] + p + [(u0, y - legs)]
        trim(m, w, p, orders_profile(orders, .02 if e else 1e-5), mat, ends=legs == 0 or y - legs > .3)
        ring = sum(x for x, _ in orders)
    else:
        length = sum(math.dist(a, b) for a, b in zip(*(lambda q: (q, q[1:]))(arch_points(kind, u0, u1, y, rise, 8))))
        n = stones or max(5, round(length * 1.15 / .19))
        n = n if e == 2 else max(5, round(n * .7)) if e == 1 else 5
        n += (n % 2 == 0) if kind in ("round", "segmental", "elliptic") else n % 2
        p = arch_points(kind, u0, u1, y, rise, n)
        n = len(p) - 1
        mit = _mitres(p, False)
        if kind != "segmental":
            mit[0], mit[-1] = (1.0, 0.0), (-1.0, 0.0)
        q = [(a[0] + b[0] * ring, a[1] + b[1] * ring) for a, b in zip(p, mit)]
        for k in range(n):
            w.face(m, mat, [p[k] + (d,), q[k] + (d,), q[k + 1] + (d,), p[k + 1] + (d,)])
            w.face(m, mat, [p[k] + (0.0,), p[k] + (d,), p[k + 1] + (d,), p[k + 1] + (0.0,)])
            if e and not w._hid(1.0, 0.0, q[k][1]) or e and abs(q[k + 1][1] - q[k][1]) > .5 * abs(q[k + 1][0] - q[k][0]):
                w.face(m, mat, [q[k] + (d,), q[k] + (0.0,), q[k + 1] + (0.0,), q[k + 1] + (d,)])
        for k in range(1, n) if e else ():
            t = _unit((p[k + 1][0] - p[k - 1][0], p[k + 1][1] - p[k - 1][1], 0))
            j = .0045
            w.face(m, joint, [(p[k][0] - t[0] * j, p[k][1] - t[1] * j, d + .003), (q[k][0] - t[0] * j, q[k][1] - t[1] * j, d + .003),
                              (q[k][0] + t[0] * j, q[k][1] + t[1] * j, d + .003), (p[k][0] + t[0] * j, p[k][1] + t[1] * j, d + .003)])
        for a, b, sg in ((p[0], q[0], 1), (p[-1], q[-1], -1)) if y > LOW else ():
            w.face(m, mat, [a + (0.0,), b + (0.0,), b + (d,), a + (d,)][::sg])
        if key:
            top = max(v for _, v in p)
            keystone(m, w, (u0 + u1) / 2, top - .03, top + ring + .05, key, span * .1 + .06, 0, d + .035, e)
    if fill:
        w.shape(m, fill, p[1 if legs and orders else 0:len(p) - (1 if legs and orders else 0)], .022)
    if hood:
        path = [(a[0] + b[0] * ring, a[1] + b[1] * ring) for a, b in zip(p, _mitres(p, False))]
        trim(m, w, path, [(0, d), (0, d + .05), (.05, d + .05), (.09, 0)] if e else [(0, d), (0, d + .04), (.08, 0)], hood)


# ---- more windows ----------------------------------------------------------------------------

def _under(path, u):
    """How high an arch path (points from right to left) stands at u."""
    for (a, ya), (b, yb) in zip(path, path[1:]):
        if min(a, b) - 1e-6 <= u <= max(a, b) + 1e-6 and abs(a - b) > 1e-6:
            return ya + (yb - ya) * (u - a) / (b - a)
    return path[0][1]


def slider(m, w, r, mat="kit_alum", split=0.5, side=1, screen=False, effort=None):
    """An aluminium sliding window: outer frame, a sash that slides in front at the right (side=1)
    or the left (-1), the meeting stile at `split` of the width, its finger pull. screen: an insect
    screen over the sliding half. For flats of the 1950s on, 1.2 to 2.4 m wide.
    1.8 m wide 46 / 18 / 2 triangles."""
    e, op = _eff(effort, r.y0), r.opening
    c = r.u0 + r.w * split
    if e == 0:
        w.rect(m, mat, c - .03, c + .03, r.y0, r.y1, .03)
        return
    frame(m, w, mat, op, r.grow(-.012), .048, returns="i" if e == 2 else "")
    q = Rect(c - .025, r.u1 - .012, r.y0 + .012, r.y1 - .012) if side > 0 else Rect(r.u0 + .012, c + .025, r.y0 + .012, r.y1 - .012)
    frame(m, w, mat, q, q.grow(-.04), .032, returns="i" if e == 2 else "")
    if screen:
        w.rect(m, "kit_soot", q.u0 + .04, q.u1 - .04, q.y0 + .04, q.y1 - .04, .02)
    if e == 2:
        w.box(m, mat, *((q.u0 - .012, q.u0) if side > 0 else (q.u1, q.u1 + .012)), q.y0, q.y1, .008, .032, "f" + ("l" if side > 0 else "r"))
        w.box(m, "kit_black", c - .008, c + .008, r.y0 + r.h * .42, r.y0 + r.h * .42 + .12, .032, .046, "flrt")


def window_group(m, w, rs, kind="hung", mat="kit_white", lights=None, sill_mat="trim_stone", head_kind="flat", head_mat=None, post=None,
                 sill_h=0.1, sill_d=0.1, head_h=0.2, head_d=0.06, effort=None, far=None, **kw):
    """Windows side by side in one opening: two or three lights under one lintel and over one sill,
    with solid posts between them. rs: the Rect of each light, left to right (painted ones or
    opening()s). lights: as in window(), or a list with one entry a light (a wide middle sash
    between narrow side lights). post: material of the posts (default: the sash's).
    Three one over ones 0.5 m wide 204 / 118 / 60 triangles."""
    rs = sorted(rs, key=lambda r: r.u0)
    e = _eff(effort, rs[0].y0)
    for k, r in enumerate(rs):
        window(m, w, r, kind, mat, lights[k] if isinstance(lights, list) else lights, sill_mat=None, head_kind=None, effort=e, **kw)
    a, b = rs[0].opening, rs[-1].opening
    for p, q in zip(rs, rs[1:]):
        p, q = p.opening, q.opening
        if q.u0 - p.u1 > .11:
            w.box(m, post or mat, p.u1 + .015, q.u0 - .015, a.y0, a.y1, 0, .062, "flr" if e == 2 else "f")
    whole = Rect(a.u0, b.u1, a.y0, a.y1)
    for r in rs:
        if r.storey:
            r.storey.hide(m, r, "under", under=sill_h) if sill_mat else None
            r.storey.hide(m, r, "over", over=head_h) if head_kind else None
    if sill_mat:
        sill(m, w, whole, sill_mat, sill_h, sill_d, effort=e, far=far)
    if head_kind:
        head(m, w, whole, head_kind, head_mat or sill_mat or "trim_stone", head_h, head_d, effort=e, far=far)


def metal_surround(m, w, r, mat="kit_bronze", width=0.045, proud=0.16, lip=0.0, pan=False, mullions=0, effort=None):
    """A metal fin frame round a window (offices and halls since 1960): four bars `width` wide
    standing `proud` out, a hole's depth of shadow round the glass. lip: an inner step, so many
    metres behind the face. pan: a sloping sill pan with its drip instead of the bottom bar.
    mullions: uprights of the same metal between. Butt joints at the four corners.
    50 / 26 / 22 triangles; proud=.02 is a flat picture frame (12)."""
    e, op = _eff(effort, r.y0), r.opening
    q = op.grow(width)
    if pan:
        q = Rect(q.u0, q.u1, op.y0, q.y1)
        sweep(m, w.part(q.u0 - .015, q.u1 + .015), [(proud + .02, -.03), (proud + .02, .008), (0, .05)] if not e
                else [(0, -.012), (proud + .008, -.03), (proud + .025, -.035), (proud + .025, .008), (0, .05)], mat, op.y0, ends=e > 0)
    if proud <= .03:
        frame(m, w, mat, q, op, proud, returns="io" if e == 2 else "")
        return
    frame(m, w, mat, q, op, proud, returns="io")
    if lip and e == 2:
        frame(m, w, mat, op, op.grow(-.02), proud - lip, returns="i")
    for k in range(1, mullions + 1):
        u = op.u0 + op.w * k / (mullions + 1)
        w.box(m, mat, u - width * .45, u + width * .45, op.y0, op.y1, 0, proud - .01, "flr" if e else "f")
    if e == 2:
        for u in (op.u0, op.u1):
            for y in (op.y1,) if pan else (op.y0, op.y1):
                a, b = (q.u0, u) if u == op.u0 else (u, q.u1)
                w.rect(m, "kit_seal", a, b, y - .0025, y + .0025, proud + .002)


def metal_casement(m, w, r, mat="kit_bronze", leaves=2, transom=None, bars=(1, 3), vent=None, kind=None, rise=None, glass=None, saddles=0, effort=None):
    """A steel or bronze casement window, square or running up into an arch: slim frame, meeting
    stiles, a transom at the fraction `transom` of its height, thin glazing bars, handles. bars:
    (columns, rows) of each leaf below the transom. vent: index of a light over the transom that
    stands open on its stay. kind, rise: as in outline(), r being the part below the springing;
    then glass= lays the pane too (the wall is not painted there). saddles: round bars across in
    front (leaded church glass). 1.2 x 2.0 m, two leaves and a transom 112 / 60 / 12 triangles."""
    e, op = _eff(effort, r.y0), r.opening
    n = (10, 8, 6)[2 - e]
    up = arch_points(kind, r.u0, r.u1, r.y1, rise, n) if kind else [(r.u1, r.y1), (r.u0, r.y1)]
    ring_ = [(r.u0, r.y0), (r.u1, r.y0)] + up
    if glass:
        w.shape(m, glass, ring_, .004)
    f = max(.02, min(.05, op.u1 - r.u1))
    trim(m, w, ring_, [(-.012, .012), (-.012, .034), (f, .034), (f, 0)] if e == 2 else [(-.012, .034), (f, .034)], mat, closed=True)
    top = lambda u: _under(up, u) if kind else r.y1
    yt = r.y0 + r.h * transom if transom else None
    for k in range(1, leaves):
        u = r.u0 + r.w * k / leaves
        w.box(m, mat, u - .024, u + .024, r.y0, top(u), 0, .038, "flr" if e == 2 else "f")
        if e == 2:
            w.rect(m, "kit_seal", u - .002, u + .002, r.y0 + .01, yt or top(u) - .02, .04)
    if transom:
        w.box(m, mat, r.u0, r.u1, yt - .024, yt + .024, 0, .036, "f" + ("t" if yt < TOP else "b") if e == 2 else "f")
    if e == 0:
        return
    for k in range(leaves):
        a, b = r.u0 + r.w * k / leaves, r.u0 + r.w * (k + 1) / leaves
        y1 = yt or r.y1
        for i in range(1, bars[0]):
            u = a + (b - a) * i / bars[0]
            muntins(m, w, Rect(a, b, r.y0, top(u)), [u], [], mat, .02, .02, e)
        muntins(m, w, Rect(a, b, r.y0, y1), [], [r.y0 + (y1 - r.y0) * i / bars[1] for i in range(1, bars[1])] + ([y1] if kind and not transom else []), mat, .02, .02, e)
        if e == 2 and leaves > 1:
            to = 1 if k < leaves / 2 else -1
            u = b - .012 if to > 0 else a + .012
            w.box(m, "kit_brass" if mat == "kit_bronze" else mat, *sorted((u, u - .09 * to)), r.y0 + (y1 - r.y0) * .45, r.y0 + (y1 - r.y0) * .45 + .016, .038, .052, "flrt")
        if vent == k and transom:
            q = [(a + .02, r.y1 - .01, .03), (a + .02, yt + .03, .2), (b - .02, yt + .03, .2), (b - .02, r.y1 - .01, .03)]
            tube(m, w, q, flat_section(.03, .024), mat, closed=True)
            tube(m, w, [((a + b) / 2, yt, .03), ((a + b) / 2, yt + .04, .19)], flat_section(.014, .014), mat, caps=False)
    for i in range(saddles):
        y = r.y0 + r.h * (i + 1) / (saddles + 1)
        tube(m, w, [(r.u0 - .02, y, .045), (r.u1 + .02, y, .045)], round_section(.008, 4), "kit_iron", caps=False, skip_back=True)


def arched_sash(m, w, r, kind="round", rise=None, style="hung", lights=(2, 1), rays=4, mat="kit_white", glass="glass_dark", pane=True,
                surround=None, ring=0.2, effort=None):
    """A window whose glass runs up into its arch: r is the glass below the springing, the arch
    stands on it. style: "hung" (a double-hung sash below, the springing its top rail), "casement"
    or "fixed" (upright bars that run on into the arch). lights: as in hung(), casement(), or
    (columns, rows) of a fixed light. rays: bars fanning out from the middle of the springing (0:
    the columns go on up). pane=True lays the glass itself: for a wall without a painted window
    there (Storey.blank() first) or a hole made with cut(). surround: material of an arch() of
    voussoirs round it, `ring` deep. 1.0 m wide, 1.3 m to the springing 279 / 135 / 57 triangles."""
    e, op = _eff(effort, r.y0), r.opening
    n = (10, 8, 6)[2 - e]
    p = arch_points(kind, r.u0, r.u1, r.y1, rise, n)
    f = max(.03, op.u1 - r.u1)
    if pane:
        w.shape(m, glass, [(r.u0, r.y0), (r.u1, r.y0)] + p, .003)
    q = [(r.u1, r.y1)] + p + [(r.u0, r.y1)]
    trim(m, w, p, [(-.005, .008), (-.005, .036), (f * .5, .036), (f * .6, .052), (f, .052), (f, 0)] if e == 2 else [(0, .036), (f, .045)], mat, ends=False)
    low = Rect(r.u0, r.u1, r.y0, r.y1 - f, f, f)               # its head rail ends at the springing
    if style == "hung":
        casing(m, w, low, mat, sides="rl", effort=e)
        hung(m, w, low, mat, lights, effort=e)
    elif style == "casement":
        casing(m, w, low, mat, sides="rl", effort=e)
        casement(m, w, low, mat, leaves=2, lights=lights, effort=e)
    else:
        trim(m, w, [(r.u0, r.y1), (r.u0, r.y0), (r.u1, r.y0), (r.u1, r.y1)], [(-.005, .008), (-.005, .036), (f, .036), (f, 0)] if e == 2 else [(0, .036), (f, .036)], mat, ends=False)
        muntins(m, w, r, [], [r.y0 + r.h * i / lights[1] for i in range(1, lights[1] + (1 if rays else 0))], mat, .026, .03, e)
    c, base = r.u, r.y1
    cols = lights[0] if not isinstance(lights[0], tuple) else lights[0][0]
    if not rays or style == "fixed":
        for i in range(1, cols):
            u = r.u0 + r.w * i / cols
            muntins(m, w, Rect(r.u0, r.u1, r.y0 if style == "fixed" else base, _under(p, u) if not rays else base), [u], [], mat, .026, .026, e)
    for k in range(rays) if rays and e else ():
        t = math.pi * (k + 1) / (rays + 1)
        d = (math.cos(t), math.sin(t))
        far_ = next((s / 40 * 1.2 * max(r.w, .1) for s in range(1, 60)
                if base + d[1] * s / 40 * 1.2 * r.w > _under(p, min(max(c + d[0] * s / 40 * 1.2 * r.w, r.u0), r.u1)) or abs(d[0] * s / 40 * 1.2 * r.w) > r.w / 2), r.w / 2)
        h, r0 = .011, .22 * r.w
        w.face(m, mat, [(c + d[0] * a + d[1] * s * h, base + d[1] * a - d[0] * s * h, .028) for a, s in ((r0, 1), (far_, 1), (far_, -1), (r0, -1))])
    if rays and e:
        trim(m, w, [(c + .22 * r.w * math.cos(math.pi * i / 6), base + .22 * r.w * math.sin(math.pi * i / 6)) for i in range(7)], [(-.011, .03), (.011, .03)], mat, ends=False)
    if surround:
        arch(m, w, r.u0 - f, r.u1 + f, r.y1, kind, surround, rise, ring=ring, d=.07, effort=e)


def storefront_run(m, line, y0, y1, mat="kit_alum", pitch=1.5, transom=None, bulkhead=0.45, base="blk_granite", glass="glass_dark",
                   fascia=0.0, fascia_mat=None, bar=0.05, proud=0.09, posts=True, gaps=(), effort=None):
    """Shop glazing or a ribbon window along a curved or faceted front: `line` is a bow(), Walls that
    follow each other or plan points. Every facet gets its glass (None: it is painted there), the
    bulkhead, sill, transom and head run round the corners in one piece, uprights stand about every
    `pitch` metres and, with posts, on every corner. fascia: height of a sign band over the head (its
    top is then y1 + fascia). gaps: (from, to) along the whole line that stay open below the head,
    for doors. Five facets, 6 m in all, with a transom 200 / 200 / 90 triangles."""
    e = _eff(effort, y0)
    pts = plan_line(line)
    walls = bow(pts)
    foot = y0 + bulkhead
    at, starts = 0.0, []
    for w in walls:
        starts.append(at)
        at += w.L
    free = Wall((0, 0), (at, 0)).spans(gaps) if gaps else [(0.0, at)]
    for a, b in free:
        run = along(pts, a, b)
        if bulkhead:
            sweep(m, run, [(.05, 0), (.05, bulkhead - .05)], base, y0, ends=False)
            sweep(m, run, [(.05, 0), (proud + .025, 0), (proud + .025, .05), (0, .05)] if e else [(proud + .025, 0), (proud + .025, .05)], mat, foot - .05, ends=bool(gaps) and e > 0)
        sweep(m, run, [(proud, 0), (proud, bar), (0, bar)] if e else [(proud, 0), (proud, bar)], mat, foot, ends=bool(gaps) and e > 0)
        if transom:
            sweep(m, run, [(0, -bar / 2), (proud - .008, -bar / 2), (proud - .008, bar / 2)] if e else [(proud - .008, -bar / 2), (proud - .008, bar / 2)], mat,
                    transom, ends=bool(gaps) and e > 0)
    sweep(m, pts, [(0, 0), (proud, 0), (proud, bar)] if e else [(proud, 0), (proud, bar)], mat, y1 - bar)
    if fascia:
        sweep(m, pts, [(proud, 0), (proud + .03, 0), (proud + .03, fascia - .03), (proud + .06, fascia - .03), (proud + .06, fascia), (0, fascia + .02)] if e
                else [(proud + .03, 0), (proud + .03, fascia)], fascia_mat or mat, y1)
    inside = lambda s: any(a + .01 < s < b - .01 for a, b in gaps)
    mit = _mitres(pts, False)
    for k, w in enumerate(walls):
        if glass:
            for a, b in w.spans([(g0 - starts[k], g1 - starts[k]) for g0, g1 in gaps]):
                w.rect(m, glass, a, b, foot, y1, .004)
        n = max(1, round(w.L / pitch))
        for i in range(1, n):
            u = w.L * i / n
            if not inside(starts[k] + u):
                w.box(m, mat, u - bar / 2, u + bar / 2, foot + bar, y1 - bar, 0, proud, "flr" if e else "f")
    for k, p in enumerate(pts) if posts else ():           # a post on every corner, turned to face it
        s = starts[k] if k < len(starts) else at
        if inside(s):
            continue
        a = _unit((mit[k][0], mit[k][1], 0))
        c = Wall(p, (p[0] - a[1], p[1] + a[0]))
        end = k in (0, len(pts) - 1)
        reach = proud / max(.5, math.hypot(*mit[k]) and 1 / math.hypot(*mit[k]))
        c.box(m, mat, -bar * (.5 if not end or k else 0), bar * (.5 if not end or not k else 0), foot + bar, y1 - bar, 0, reach + .004, "flr" if e else "f")
    if gaps:
        for g0, g1 in gaps:
            for s in (g0, g1):
                k = max(i for i in range(len(starts)) if starts[i] <= s + 1e-6)
                walls[k].box(m, mat, s - starts[k] - bar / 2, s - starts[k] + bar / 2, y0, y1 - bar, 0, proud, "flr" if e else "f")


# ---- stone windows, tracery, buttresses ------------------------------------------------------

def mould(m, w, u0, u1, y, kind="round", profile=None, mat="trim_stone", rise=None, legs=0.0, stops=None, n=None, o=0.0, effort=None):
    """Any moulding carried up the jambs and over the head of an opening u0..u1 springing at y: a
    label or hood mould, a roll round a church door, a rib. kind: as in arch_points(), or "square"
    (y is then the top of the opening). profile: (r, o) points, r away from the opening (default: a
    drip 0.1 high; orders_profile() makes stepped orders). legs: how far it runs down below y.
    stops: "return" turns the feet of a label outward, "block" ends them on a small cube, "boss" on
    a round knob. A 1.2 m square label with blocks 64 / 38 / 32 triangles, a pointed one with legs 256 / 188 / 152."""
    e = _eff(effort, y)
    prof = profile or ([(yy, oo) for oo, yy in drip_profile(.1, .09)] if e == 2 else [(0, 0), (.02, .09), (.055, .09), (.1, 0)] if e else [(0, 0), (.01, .08), (.09, 0)])
    if kind == "square":
        p = [(u1, y), (u0, y)]
    else:
        p = arch_points(kind, u0, u1, y, rise, n or (12, 8, 6)[2 - e])
    if legs:
        p = [(u1, y - legs)] + p + [(u0, y - legs)]
    d, t = max(oo for _, oo in prof), max(r for r, _ in prof)
    if stops == "return":
        p = [(u1 + .16, y - legs)] + p + [(u0 - .16, y - legs)]
    trim(m, w, p, prof, mat, o=o, ends=stops not in ("block", "boss"))
    for s, u in ((1, u1), (-1, u0)) if stops in ("block", "boss") else ():
        c, yb = u + s * t / 2, y - legs
        if stops == "block":
            k = t * .72
            w.box(m, mat, c - k, c + k, yb - 2 * k + .01, yb + .01, 0, o + d + .02)
            if e == 2:                                        # a pyramid on its face
                q = [(c - k, yb - 2 * k + .01), (c + k, yb - 2 * k + .01), (c + k, yb + .01), (c - k, yb + .01)]
                for i in range(4):
                    w.face(m, mat, [q[i] + (o + d + .022,), q[(i + 1) % 4] + (o + d + .022,), (c, yb + .01 - k, o + d + .05)])
        else:
            lathe(m, w, (c, yb - t * .5, 0), [(t * .75, 0), (t * .85, d * .5), (t * .6, d + .02), (0, d + .05)] if e else [(t * .8, 0), (0, d + .04)], mat,
                    axis="o", sides=8 if e == 2 else 6)


def spandrels(m, w, u0, u1, y, top, kind="tudor", rise=None, mat="trim_stone", border=0.06, d=0.03, field=None, margin=0.0, effort=None):
    """The two corners between an arch (springing at y over u0..u1) and the square head above it at
    `top`: each a sunk panel inside a raised border `border` wide and d proud. margin: how far from
    the arch line they begin (the width of its moulding). field: material of the sunk ground.
    74 / 56 / 8 triangles."""
    e = _eff(effort, y)
    p = arch_points(kind, u0, u1, y, rise, (12, 8, 4)[2 - e])
    if margin:
        p = [(a[0] + b[0] * margin, a[1] + b[1] * margin) for a, b in zip(p, _mitres(p, False))]
    half = len(p) // 2
    for side in (p[:half + 1], [(-u, yy) for u, yy in p[half:]][::-1]):
        s = 1 if side is not None and side[0][0] == p[0][0] else -1
        edge_ = side[0][0]                                    # its upright side; the thin foot is cut off square
        q = [(u, yy) for u, yy in side if yy < top - border * 1.2 and edge_ - u > border * 1.3]
        if len(q) < 2:
            continue
        ring_ = [(edge_, top), (q[-1][0], top)] + q[::-1] + [(edge_, q[0][1])]
        ring_ = _ccw(ring_)
        if len(ring_) > 3 and math.dist(ring_[0], ring_[-1]) < 1e-3:
            ring_.pop()
        inner = [(a[0] - b[0] * border, a[1] - b[1] * border) for a, b in zip(ring_, _mitres(ring_, True))]
        if _area(inner) < .002 or any(math.dist(a, b) > 4 * border for a, b in zip(ring_, inner)):
            inner = None
        flip = (lambda pts: pts) if s > 0 else (lambda pts: [(-u, yy) for u, yy in pts][::-1])
        if inner is None or not e:
            w.shape(m, mat, flip(ring_), d)
            continue
        low = [(a[0] - b[0] * border * 1.35, a[1] - b[1] * border * 1.35) for a, b in zip(ring_, _mitres(ring_, True))]
        for i in range(len(ring_)):
            j = (i + 1) % len(ring_)
            for A, B, oa, ob in ((ring_, inner, d, d), (inner, low, d, .006)):
                f = [A[i] + (oa,), A[j] + (oa,), B[j] + (ob,), B[i] + (ob,)]
                w.face(m, mat, f if s > 0 else [(-u, yy, oo) for u, yy, oo in f][::-1])
        w.shape(m, field or mat, flip(low), .006)


def circle(u, y, r, n=16, ry=None):
    """A closed path for tracery(), trim() or cut(): a circle, or an ellipse r wide and ry high (half)."""
    return [(u + r * math.cos(2 * math.pi * k / n), y + (ry or r) * math.sin(2 * math.pi * k / n)) for k in range(n)]


def foil(u, y, r, lobes=4, n=5, turn=None, depth=0.36):
    """The cusped outline of a foiled light, closed, for tracery(): `lobes` round lobes (3 trefoil, 4
    quatrefoil, 6, 8) inside the radius r, n points each. depth: how far the cusps come in."""
    out, t0 = [], (90.0 if lobes % 2 else 45.0 if lobes == 4 else 0.0) if turn is None else turn
    a = math.pi / lobes
    c = r * (1 - depth) * .92
    rr = r - c
    q = (c * math.cos(a), c * math.sin(a))                    # where two lobes meet, on the bisector
    reach = rr * rr - q[1] ** 2
    x = q[0] / math.cos(a) if reach <= 0 else (c * math.cos(a) + math.sqrt(max(0.0, rr * rr - (c * math.sin(a)) ** 2)))
    ang = math.atan2(x * math.sin(a), x * math.cos(a) - c)
    rl = math.hypot(x * math.sin(a), x * math.cos(a) - c)
    for k in range(lobes):
        t = math.radians(t0) + 2 * a * k
        for i in range(n):
            b = -ang + 2 * ang * i / n
            px, py = c + rl * math.cos(b), rl * math.sin(b)
            out.append((u + px * math.cos(t) - py * math.sin(t), y + px * math.sin(t) + py * math.cos(t)))
    return out


def tracery(m, w, paths, mat="trim_stone", width=0.14, fillet=0.05, o0=0.0, o1=0.16, effort=None):
    """Stone bars with chamfered sides along paths drawn on the wall, `width` wide where they meet
    the glass at o0 and `fillet` wide at their face o1 out. paths: open lists of (u, y) points
    (mullions, arch_points()) or closed ones as (points, True) (circle(), foil()). Bars that cross
    just run into each other: end them on each other's middle. 6 triangles a segment, 4 at effort 1
    without the fillet, 2 at 0. window_tracery() draws whole patterns."""
    for path in paths:
        pts, closed = path if isinstance(path, tuple) and isinstance(path[1], bool) else (path, False)
        e = _eff(effort, min(y for _, y in pts))
        h, f = width / 2, fillet / 2
        prof = ([(-h, o0), (-f, o1), (f, o1), (h, o0)], [(-h, o0), (0, o1), (h, o0)], [(-h * .7, (o0 + o1) / 2), (h * .7, (o0 + o1) / 2)])[2 - e]
        trim(m, w, pts, prof, mat, closed=closed, ends=False)


def window_tracery(u0, u1, y0, y, kind="pointed", rise=None, lights=2, lobes=4, n=8):
    """Paths for tracery(): a church window u0..u1 from the sill y0 to its springing y: `lights`
    lancets on mullions, and over them, where the arch leaves room, a circle with a foil of `lobes`
    in it (0: none; over three lights two circles). Its outer arch is not among them: mould() it."""
    P = arch_points(kind, u0, u1, y, rise, 2 * n)
    W = (u1 - u0) / lights
    drop = .15 * W
    out, heads = [], []
    for k in range(lights):
        a = u0 + W * k
        heads.append(arch_points("pointed" if kind != "round" else "round", a, a + W, y - drop, None if kind != "tudor" else .4, n))
    out += [[(u0 + W * k, y0), (u0 + W * k, y - drop)] for k in range(1, lights)]
    out += heads

    def far(p, line):
        return min(G.point_seg_dist(p, a, b)[0] for a, b in zip(line, line[1:]))
    spots = [(u0 + u1) / 2] if lights % 2 == 0 or lights == 1 else [u0 + W, u1 - W]
    for c in spots if lobes and lights > 1 else ():
        spots_ = []
        top = _under(P, c)
        for i in range(1, 60):
            yy = y - drop + (top - y + drop) * i / 60
            r = min([far((c, yy), P), top - yy] + [far((c, yy), h) for h in heads] + ([abs(c - (u0 + u1) / 2)] if len(spots) > 1 else []))
            spots_.append((r, yy))
        best = next(q for q in spots_ if q[0] > .985 * max(spots_)[0])      # as low as it can lie: on the lights
        if best[0] > .12:
            out.append((circle(c, best[1], best[0], 2 * n), True))
            if best[0] > .2:
                out.append((foil(c, best[1], best[0] - .05, lobes, max(3, n // 2)), True))
    return out


def mullioned(m, w, r, lights=2, transom=None, kind="tudor", rise=0.3, mat="trim_stone", glass=None, surround=0.16, proud=0.16, label=True,
              quarrels=0.0, effort=None):
    """A Tudor or collegiate stone window: a splayed stone surround `surround` wide, chamfered
    mullions between `lights` lights, each with its own small arched head (kind and rise as in
    arch_points(); None: square), a sloped sill and a label mould. transom: height of a cross bar as
    a fraction. r: the glass (glass= lays it, for a wall with no painted window there). quarrels:
    size of leaded panes, drawn as thin lines (0.12; 2 triangles a line).
    Two lights 1.3 x 1.5 m 222 / 118 / 40 triangles."""
    e = _eff(effort, r.y0)
    if glass:
        w.rect(m, glass, r.u0, r.u1, r.y0, r.y1, .004)
    W = r.w / lights
    if quarrels and e == 2:
        joints(m, w, [r.u0 + quarrels * i for i in range(1, int(r.w / quarrels) + 1)],
                [r.y0 + quarrels * 1.4 * i for i in range(1, int(r.h / quarrels / 1.4) + 1)], r.u0, r.u1, r.y0, r.y1, "kit_lead", .007, .008)
    q = r.grow(surround)
    # the surround: a splay from its face back to the glass
    prof = [(0, .01), (.35 * surround, proud * .5), (.45 * surround, proud * .5), (.7 * surround, proud), (surround, proud),
            (surround, 0)] if e == 2 else [(0, .01), (.6 * surround, proud), (surround, proud), (surround, 0)] if e else [(0, .02), (.6 * surround, proud),
                    (surround, proud), (surround, 0)]
    trim(m, w, around(r), prof, mat, ends=False)
    sweep(m, w.part(q.u0 - .02, q.u1 + .02), [(proud + .03, 0), (proud + .03, .05), (.01, surround + .02)], mat, r.y0 - surround, ends=e > 0)
    paths = [[(r.u0 + W * k, r.y0), (r.u0 + W * k, r.y1)] for k in range(1, lights)]
    if transom:
        paths.append([(r.u1, r.y0 + r.h * transom), (r.u0, r.y0 + r.h * transom)])
    tracery(m, w, paths, mat, .13, .05, .01, proud * .82, e)
    if kind and e:                                            # the spandrels over each light, one stone each
        R = rise * W if rise < 1 else rise
        for k in range(lights):
            a, b = r.u0 + W * k + .05, r.u0 + W * (k + 1) - .05
            p = arch_points(kind, a, b, r.y1 - R, R, 8 if e == 2 else 4)
            z = .34 * surround
            A, B, T = r.u0 - z if k == 0 else a - .05, r.u1 + z if k == lights - 1 else b + .05, r.y1 + z
            w.slab(m, mat, [(B, T), (A, T), (A, r.y1 - R)] + p[::-1] + [(B, r.y1 - R)], .006, proud * .5)
    if label:
        mould(m, w, q.u0 - .02, q.u1 + .02, q.y1 + .01, "square", mat=mat, legs=min(.35, .25 * r.h), stops="block" if e == 2 else None, o=0.0, effort=e)


def shaft(m, w, u, y0, y1, r=0.07, mat="trim_stone", o=0.0, rings=(), effort=None):
    """A slender shaft standing against the wall or in the angle of a jamb: moulded base, five faces
    of the round, bell capital under a square abacus. rings: heights of shaft rings. 108 / 40 / 6 triangles."""
    e = _eff(effort, y0)
    n = 10 if e == 2 else 8 if e else 6
    b, c = 2.4 * r, 3.0 * r
    prof = [(1.7 * r, 0), (1.7 * r, .35 * b), (1.35 * r, .5 * b), (1.45 * r, .75 * b), (r, b)] if e == 2 else [(1.6 * r, 0), (1.5 * r, .6 * b), (r, b)] if e else [(r, 0)]
    prof += [(r, y1 - y0 - c), (1.15 * r, y1 - y0 - c + .3 * r), (r, y1 - y0 - c + .5 * r), (1.15 * r, y1 - y0 - .45 * c),
            (1.75 * r, y1 - y0 - .9 * r)] if e == 2 else [(r, y1 - y0 - c), (1.7 * r, y1 - y0 - .8 * r)] if e else [(r, y1 - y0)]
    lathe(m, w, (u, y0, o), prof, mat, sides=n, turn=0 if n != 6 else 30, caps=False)
    if e:
        w.box(m, mat, u - 1.9 * r, u + 1.9 * r, y1 - .9 * r, y1, 0, o + 1.9 * r, "flrb")
    for y in rings if e else ():
        lathe(m, w, (u, y - .5 * r, o), [(r, 0), (1.4 * r, .3 * r), (1.4 * r, .7 * r), (r, r)] if e == 2 else [(1.35 * r, 0), (1.35 * r, r)], mat, sides=n, caps=False)


def buttress(m, w, u, stages, width=0.7, y0=0.0, mat="trim_stone", cap_mat=None, pitch=1.4, drip=0.03, plinth=0.0, gablet=False, effort=None):
    """A stepped buttress against the wall, centred on u: stages is [(top, depth) ...] from the
    ground up, each ending in a sloped, dripping set-off (`pitch` metres of rise a metre) back to the
    next depth; the last slopes into the wall, or carries a gablet. plinth: height of a chamfered
    base. Anything deeper than 0.3 m belongs on the main mesh (effort=1 there), its set-off caps on
    close. Two stages 44 / 44 / 24 triangles."""
    e = _eff(effort, y0)
    a, b, cap_ = u - width / 2, u + width / 2, cap_mat or mat
    prof, y = [(0, y0)], y0
    if plinth:
        d = stages[0][1] + .06
        prof += [(d, y0), (d, y0 + plinth - .06), (stages[0][1], y0 + plinth)]
    for k, (t, d) in enumerate(stages):
        nxt = stages[k + 1][1] if k + 1 < len(stages) else 0.0
        if not (k == 0 and plinth):
            prof.append((d, y))
        y = t + (d - nxt) * pitch
        prof.append((d, t))
        if not (gablet and k == len(stages) - 1):
            prof.append((nxt, y))
    if gablet:
        prof.append((0, stages[-1][0]))
    w.bracket(m, mat, [q for i, q in enumerate(prof) if i == 0 or math.dist(q, prof[i - 1]) > 1e-3], a, b)
    for k, (t, d) in enumerate(stages) if e else ():          # the weathering stone, lapping over
        if gablet and k == len(stages) - 1:
            rise = width * .75
            T = t + .02
            front = [(a - drip, T, d + drip), (b + drip, T, d + drip), (u, T + rise, d + drip)]
            w.face(m, cap_, front)
            w.face(m, cap_, [(a - drip, T, 0), (b + drip, T, 0), (b + drip, T, d + drip), (a - drip, T, d + drip)])
            for q in ([front[2], front[1], (b + drip, T, 0), (u, T + rise, 0)], [front[0], front[2], (u, T + rise, 0), (a - drip, T, 0)]):
                w.face(m, cap_, q)
            continue
        nxt = stages[k + 1][1] if k + 1 < len(stages) else 0.0
        top_ = t + (d - nxt) * pitch
        w.bracket(m, cap_, [(d + .002, t - .05), (d + drip, t - .05), (d + drip, t - .01), (nxt + .012, top_ + .012)], a - drip, b + drip, caps=False)
        for uu in (a - drip, b + drip):
            q = [(uu, t - .05, nxt), (uu, t - .05, d + drip), (uu, t - .01, d + drip), (uu, top_ + .012, nxt)]
            w.face(m, cap_, q if uu < u else q[::-1])


def pinnacle(m, c, y, h=3.0, r=0.28, shaft_=0.35, eu=(1.0, 0.0), sides=8, crockets=4, gablets=True, mat="trim_stone", effort=None):
    """A Gothic pinnacle standing free on the plan point c, its foot at y: a panelled shaft (`shaft_`
    of the height), a ring of gablets, a spire with leaf crockets up every second arris, collar and
    finial. h, r: whole height and the shaft's radius. Seen against the sky: put its effort 0 on the
    detail tier. 310 / 226 / 28 triangles."""
    e = _eff(effort, y)
    w = at_point(c, eu)
    n = sides if e else max(4, sides // 2)
    hs, turn = h * shaft_, 180.0 / n
    top = h * (1 - .13)
    lathe(m, w, (0, y, 0), [(1.12 * r, 0), (1.12 * r, .1 * hs), (r, .16 * hs), (r, hs)] if e else [(r, 0), (r, hs)], mat, sides=n, turn=turn, back=True, caps=False)
    lathe(m, w, (0, y + hs, 0), [(r, 0), (1.18 * r, .05 * hs), (1.18 * r, .12 * hs), (.86 * r, .2 * hs), (.1 * r, top - hs)] if e
            else [(1.15 * r, 0), (.12 * r, top - hs)], mat, sides=n, turn=turn, back=True, caps=False)
    if gablets and e:
        ap = r * math.cos(math.pi / n)
        for k in range(n):
            t = 2 * math.pi * k / n
            d = (math.cos(t), math.sin(t))
            g = Wall(w.at(d[0] * (ap + .012) + d[1] * .5, d[1] * (ap + .012) - d[0] * .5), w.at(d[0] * (ap + .012) - d[1] * .5, d[1] * (ap + .012) + d[0] * .5))
            g = Wall(g.b, g.a, tops=True) if (g.n[0] * (g.a[0] - c[0]) + g.n[1] * (g.a[1] - c[1])) < 0 else Wall(g.a, g.b, tops=True)
            b = r * math.sin(math.pi / n) * 1.02
            q = [(.5 - b, y + hs * .86), (.5 + b, y + hs * .86), (.5, y + hs * .86 + 2.6 * b)]
            g.slab(m, mat, q, 0, .05 * r + .03)
            g.face(m, mat, [(*p, 0) for p in q[::-1]])        # its back, seen past the spire
            if e == 2:                                        # a sunk panel's shadow on every face of the shaft
                g.rect(m, "kit_soot", .5 - b * .5, .5 + b * .5, y + hs * .26, y + hs * .78, 0)
    ys = lambda t: y + hs * 1.2 + (top - hs * 1.2) * t
    rs = lambda t: .86 * r + (.1 * r - .86 * r) * t
    for k in range(crockets) if e else ():
        t = (k + .6) / (crockets + .2)
        for j in range(0, n, 1 if e == 2 and n <= 6 else 2):
            a = math.radians(turn) + 2 * math.pi * j / n
            z = max(.045, .3 * r * (1.15 - .6 * t))
            d, s = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
            P = lambda out, side, up: (d[0] * (rs(t) + out) + s[0] * side, ys(t) + up, d[1] * (rs(t) + out) + s[1] * side)
            tip = P(z, 0, z * .55)
            q = [P(-.01, .4 * z, 0), P(-.01, 0, -.55 * z), P(-.01, -.4 * z, 0), P(-.02, 0, z * .9)]
            for i in range(4 if e == 2 else 0):
                w.face(m, mat, [q[(i + 1) % 4], tip, q[i]])
            if e == 1:
                w.face(m, mat, [q[1], tip, q[3]])
                w.face(m, mat, [q[3], tip, q[1]])
    f = .13 * h
    lathe(m, w, (0, y + top, 0), [(.1 * r, 0), (.34 * r, .12 * f), (.12 * r, .26 * f), (.42 * r, .55 * f), (.16 * r, .78 * f), (0, f)] if e == 2
            else [(.12 * r, 0), (.38 * r, .5 * f), (0, f)], mat, sides=6 if e else 4, back=True)


def battlements(m, line, y, merlon=0.9, gap=0.6, h=0.7, foot=0.35, thick=0.35, mat="trim_stone", cap_mat=None, over=0.05, string=True, closed=False, out=0.0, effort=None):
    """Battlements along a parapet: line runs along its outer face, y is their foot. A low wall
    `foot` high, merlons h higher over it, a sloped coping on every merlon and in every gap, a moulded
    string underneath. The rhythm is fitted to each wall, a merlon at both ends. Seen against the
    sky from both sides, so it has its backs too: the main or the detail tier (effort=0 or 1).
    38 / 36 / 28 triangles a merlon and its gap."""
    e, cap_ = _eff(effort, y), cap_mat or mat
    pts = plan_line(line)
    if closed:
        pts = pts + pts[:1]
    if string and e:
        sweep(m, line, string_profile(.16, .09, e), cap_, y - .16, out, closed=closed)
    for w in bow(pts):
        w = Wall(w.at(0, out), w.at(w.L, out), tops=True)
        n = max(1, round((w.L - merlon) / (merlon + gap)))
        k = w.L / (n * (merlon + gap) + merlon)
        a, g = merlon * k, gap * k
        w.box(m, mat, 0, w.L, y, y + foot, -thick, 0, "fk" + ("" if closed else "lr"))
        for i in range(n + 1):
            u = i * (a + g)
            w.box(m, mat, u, u + a, y + foot, y + foot + h, -thick, 0, "fklr")
            for u0, u1, yy in ((u, u + a, y + foot + h), (u + a, u + a + g, y + foot)) if i < n else ((u, u + a, y + foot + h),):
                x = over if yy > y + foot + .01 else 0
                if e == 0:
                    w.box(m, cap_, u0 - x, u1 + x, yy, yy + .08, -thick - over, over, "ftklr")
                    continue
                q = [(-thick - over, .0), (-thick - over, .05), (-thick * .5, .13), (over, .05), (over, 0)]
                for (oa, ya), (ob, yb) in zip(q, q[1:]):
                    w.face(m, cap_, [(u1 + x, yy + ya, oa), (u0 - x, yy + ya, oa), (u0 - x, yy + yb, ob), (u1 + x, yy + yb, ob)])
                w.face(m, cap_, [(u0 - x, yy + b, o) for o, b in q[::-1]])
                w.face(m, cap_, [(u1 + x, yy + b, o) for o, b in q])
                if e == 2 and x:
                    w.face(m, cap_, [(u0 - x, yy, 0), (u1 + x, yy, 0), (u1 + x, yy, over), (u0 - x, yy, over)])


def arched_door(m, w, u, y=0.0, width=1.6, height=2.9, kind="tudor", rise=None, leaves=2, mat="kit_oak", iron="kit_iron", planks=0.16, studs=True,
                straps=2, frame_mat=None, orders=((.1, .07), (.12, .12), (.1, .17)), stone="trim_stone", label=False, lights=0, o=0.03, effort=None, far=None):
    """A planked church or college door under an arch, centred on u: `height` to the crown of the
    arch (kind, rise as in arch_points()), boards with dark grooves, rows of studs, strap hinges,
    ring pulls. orders: the moulded stone arch round it ((width, proud) from the inside out; None:
    without). label: a hood mould over that. lights: a small glazed light with bars in each leaf, so
    many metres high. Returns the Rect inside the stone. far: as in door().
    1.6 x 2.9 m pair with its stone arch 598 / 326 / 111 triangles."""
    e = _eff(effort, y)
    u0, u1 = u - width / 2, u + width / 2
    R = {"round": width / 2, "pointed": .866 * width, "tudor": .26 * width, "segmental": .18 * width}.get(kind,
            .3 * width) if rise is None else rise * width if rise < 1 and kind != "round" else rise
    ys = y + height - R
    if far:
        arched_door(far, w, u, y, width, height, kind, R, 1, mat, iron, 0, False, 0, frame_mat,
                ((sum(a for a, _ in orders), max(b for _, b in orders) - FARTHER),) if orders else None, stone, False, 0, o - .015, 0)
    p = arch_points(kind, u0, u1, ys, R, (12, 8, 6)[2 - e])
    if e == 0:
        w.shape(m, mat, [(u0, y), (u1, y)] + p, o)
    W = width / leaves
    for k in range(leaves) if e else ():
        a, b = u0 + W * k + .004, u0 + W * (k + 1) - .004
        left = k == 0 if leaves > 1 else True
        q = [(a, y + .01), (b, y + .01)]
        q += [(b, _under(p, b))] + [v for v in p if a + 1e-3 < v[0] < b - 1e-3] + [(a, _under(p, a))]
        w.shape(m, mat, q, o)
        n = max(1, round((b - a) / planks)) if planks else 1
        for i in range(1, n):
            x = a + (b - a) * i / n
            w.rect(m, "kit_dark", x - .004, x + .004, y + .02, _under(p, x) - .01, o + .003)
        hinge, lock = (a, b) if left else (b, a)
        to = 1 if left else -1
        tops_ = ys - .1
        rows = [y + .32 + (tops_ - y - .32) * i / max(1, straps - 1) for i in range(straps)]
        for yy in rows:
            strap_hinge(m, w, hinge, yy, to, W * .82, o, iron, e)
        if studs and e == 2:
            for yy in [y + .12] + [(c + d) / 2 for c, d in zip(rows, rows[1:])]:
                for i in range(n):
                    x = a + (b - a) * (i + .5) / n
                    z = [(x - .014, yy), (x, yy - .014), (x + .014, yy), (x, yy + .014)]
                    for j in range(4):
                        w.face(m, iron, [z[j] + (o,), z[(j + 1) % 4] + (o,), (x, yy, o + .014)])
        if lights:
            g = Rect((a + b) / 2 - .11, (a + b) / 2 + .11, tops_ - .12 - lights, tops_ - .12)
            w.rect(m, "glass_dark", g.u0, g.u1, g.y0, g.y1, o + .005)
            frame(m, w, iron, g.grow(.03), g, o + .014, o, returns="")
            muntins(m, w, g, [g.u], [g.y0 + g.h * i / 3 for i in (1, 2)], iron, o + .012, .014, 1)
        if leaves == 1 or k == 1:
            x, yy = lock + to * .1, y + 1.05
            lathe(m, w, (x, yy, o), [(.045, 0), (.04, .008), (0, .02)], iron, axis="o", sides=6)
            if e == 2:
                ring_ = [(x + .055 * math.sin(math.pi * i / 4), yy - .055 - .055 * math.cos(math.pi * i / 4), o + .02) for i in range(8)]
                tube(m, w, ring_, [(.007, -.005), (.007, .005), (-.007, 0)], iron, closed=True)
    if e and leaves > 1:
        w.box(m, mat, u - .025, u + .025, y + .01, y + height - .02, o, o + .014, "flr")
    jamb = [(u1, y)] + p + [(u0, y)]
    if e and frame_mat:
        trim(m, w, jamb, [(-.05, o), (-.05, o + .03), (0, o + .03)], frame_mat, ends=False)
    if orders:
        trim(m, w, jamb, orders_profile(orders, .02 if e else 1e-5), stone, ends=False)
        t = sum(a for a, _ in orders)
        if label and e:
            q = arch_points(kind, u0, u1, ys, R, 12 if e == 2 else 8)
            q = [(a[0] + b[0] * t, a[1] + b[1] * t) for a, b in zip(q, _mitres(q, False))]
            d = orders[-1][1]
            trim(m, w, q, [(0, d - .02), (.01, d + .05), (.045, d + .05), (.09, 0)], stone)
        if e:
            w.box(m, stone, u0 - t, u1 + t, y - .02, y + .02, 0, max(b for _, b in orders) + .04, "flrt")
    return Rect(u0, u1, y, y + height)


# ---- cornices, brackets, corners, columns ------------------------------------------------------

def dentils(m, line, y, mat="trim_stone", h=0.09, width=0.07, d=0.06, pitch=0.13, out=0.0, slots=False, effort=None):
    """A row of dentil blocks hanging from height y along a line (a Wall, a bow, Wall.returns()),
    d deep from `out` in front of it. 8 / 4 / 0 triangles each: at the default pitch 60 / 30 a metre,
    so keep them for the lower fronts (at effort 0 the row is one plain strip). slots=True: the plain
    strip with a dark slot between every two blocks, 2 triangles each, for rows high up."""
    e = _eff(effort, y)
    if e == 0 or slots:
        sweep(m, line, [(0, 0), (d * (.8 if slots else .5), 0), (d * (.8 if slots else .5), h)], mat, y - h, out)
        for w, u in spaced(line, pitch, 0, out + d * .8) if slots else ():
            w.rect(m, "kit_soot", u - (pitch - width) / 2, u + (pitch - width) / 2, y - h, y, .003)
        return
    for w, u in spaced(line, pitch, .02, out):
        w.box(m, mat, u - width / 2, u + width / 2, y - h, y, 0, d, "flrb" if e == 2 else "fb")


CONSOLES = {   # side profiles of brackets, (o, y) as fractions of depth and height, foot to top
    "block": [(0, 0), (.75, .28), (1, .45), (1, 1), (0, 1)],
    "taper": [(0, 0), (1, .62), (1, 1), (0, 1)],
    "scroll": [(0, 0), (.16, .0), (.27, .07), (.27, .16), (.2, .27), (.24, .42), (.44, .56), (.72, .6), (.92, .66), (1, .78), (.96, .9), (.86, 1), (0, 1)],
    "ogee": [(0, 0), (.1, .02), (.2, .16), (.3, .42), (.5, .58), (.8, .66), (1, .8), (1, 1), (0, 1)],
}


def console(m, w, u, ytop, mat="trim_stone", h=0.4, d=0.3, width=0.14, style="scroll", cap=True, effort=None):
    """One bracket under a cornice, hood, sill or balcony, centred on u with its top at ytop.
    style: "scroll" an S-scroll console, "ogee" a plainer curve, "block" a modillion block, "taper".
    cap: a thin slab on top. Scroll 52 / 36 / 8 triangles, block 20 / 20 / 12."""
    e = _eff(effort, ytop - h)
    prof = CONSOLES[style if e == 2 or style in ("block", "taper") else "ogee" if e == 1 else "taper"]
    t = min(.03, .1 * h) if cap and e else 0
    w.bracket(m, mat, [(o * d, ytop - h + y * (h - t)) for o, y in prof], u - width / 2, u + width / 2)
    if t:
        w.box(m, mat, u - width / 2 - .015, u + width / 2 + .015, ytop - t, ytop, 0, d + .015, "flrb")


def brackets(m, line, ytop, mat="trim_stone", pitch=0.7, h=0.4, d=0.3, width=0.14, style="scroll", margin=0.15, out=0.0, pairs=False, effort=None):
    """Consoles evenly spaced along a line under a cornice (see console for the cost of each);
    pairs=True sets them two by two."""
    for w, u in spaced(line, pitch, margin, out, centred=False):
        for du in (-width * .85, width * .85) if pairs else (0,):
            if 0 <= u + du <= w.L:
                console(m, w, u + du, ytop, mat, h, d, width, style, effort=effort)


def modillions(m, line, ytop, mat="trim_stone", pitch=0.45, h=0.13, d=0.24, width=0.13, out=0.0, effort=None):
    """Flat scroll blocks under a cornice's soffit: wider than deep, evenly spaced.
    14 / 8 / 4 triangles each."""
    e = _eff(effort, ytop)
    for w, u in spaced(line, pitch, .1, out):
        if e == 2:
            w.bracket(m, mat, [(0, ytop - h), (d * .45, ytop - h * .95), (d * .8, ytop - h * .55), (d, ytop - h * .6), (d, ytop)], u - width / 2, u + width / 2)
        else:
            w.box(m, mat, u - width / 2, u + width / 2, ytop - h * .8, ytop, 0, d, "flrb" if e else "fb")


def corbel_table(m, line, ytop, mat="wall_brick", h=0.42, d=0.12, pitch=0.42, kind="stepped", out=0.0, steps=3, effort=None):
    """Brickwork stepping out under a parapet or cornice: a projecting band on a row of corbels.
    kind "stepped": brick corbels of `steps` courses (24 / 16 / 0 triangles each with three, 16 / 12
    / 0 with two); "arched": little round arches between them (32 / 26 / 0)."""
    e = _eff(effort, ytop - h)
    band = h * .3
    sweep(m, line, [(0, 0), (d, 0), (d, band), (0, band)], mat, ytop - band, out)
    for w, u in spaced(line, pitch, 0, out):
        if kind == "arched" and e:
            k = 6 if e == 2 else 4
            p = pitch if w.L < pitch else w.L / int(w.L / pitch + 1e-6)
            r = p * .36
            a = [(u + r * math.cos(math.pi * i / k), ytop - band - h * .42 + r * math.sin(math.pi * i / k)) for i in range(k + 1)]
            yb = ytop - h
            w.shape(m, mat, [(u + p / 2, yb), (u + p / 2, ytop - band), (u - p / 2, ytop - band), (u - p / 2, yb), (u - r, yb)] + a[::-1] + [(u + r, yb)], d * .8)
            for (x0, y0), (x1, y1) in zip([(u + r, yb)] + a, a + [(u - r, yb)]):
                w.face(m, mat, [(x0, y0, 0), (x0, y0, d * .8), (x1, y1, d * .8), (x1, y1, 0)])
            for s in (-1, 1):   # the corbel's foot
                w.box(m, mat, u + s * p / 2 - (p / 2 - r if s > 0 else 0), u + s * p / 2 + (p / 2 - r if s < 0 else 0), yb - .001, yb, 0, d * .8, "b")
            continue
        for i in range(steps) if e else ():
            b = pitch * (.62 - .42 * i / steps) / 2
            y1 = ytop - band - i * (h - band) / steps
            w.box(m, mat, u - b, u + b, y1 - (h - band) / steps, y1, 0, d * (.85 - .75 * i / steps), "flrb" if e == 2 else "fb" if i else "flrb")


def quoins(m, corner, y0, y1, mat="trim_stone", long=0.55, short=0.32, course=0.33, d=0.025, gap=0.012, effort=None):
    """Corner stones, long and short in turn on the two walls. corner: (Wall, Wall) that meet, the
    first ending where the second starts; only one of them may be given (the other None).
    16 / 8 / 4 triangles a stone, both walls together."""
    a, b = corner
    mat = mat if _is_brick(mat) else laid(mat)           # brick quoins are courses of brick
    n = max(1, round((y1 - y0) / course))
    c = (y1 - y0) / n
    for k in range(n):
        la, lb = (long, short) if k % 2 else (short, long)
        y = y0 + k * c
        e = _eff(effort, y)
        prof = [(0, gap / 2), (d, gap / 2 + .012), (d, c - gap / 2 - .012), (0, c - gap / 2)] if e == 2 else [(d, gap / 2), (d, c - gap / 2)]
        p = a.b if a else b.a
        line = ([a.at(a.L - la)] if a else []) + [p] + ([b.at(lb)] if b else [])
        sweep(m, line, prof, mat, y, ends=(a is not None and e > 0, b is not None and e > 0))


def rustication(m, line, y0, y1, mat="trim_stone", course=0.4, d=0.04, groove=0.035, block=0.0, joint="kit_mortar", ends=True, effort=None):
    """A rusticated base: courses d proud with V-grooves between them; block > 0 also cuts them into
    blocks that long, in running bond. line: the wall between openings (Storey.piers and Wall.part).
    6 triangles a course and wall, 2 a joint (effort 0: only every other groove)."""
    n = max(1, round((y1 - y0) / course))
    e = _eff(effort, y0)
    if e == 0:
        n = max(1, n // 2)
    mat = mat if _is_brick(mat) else laid(mat)
    c, g = (y1 - y0) / n, groove / 2
    prof = [(0, 0), (d, g)]
    for k in range(1, n):
        prof += [(d, k * c - g), (d * .25, k * c), (d, k * c + g)]
    prof += [(d, n * c - g), (0, n * c)]
    sweep(m, line, prof, mat, y0, ends=ends)
    if block and e:
        for w, _ in {id(w): (w, u) for w, u in spaced(line, 1e9, 0, d, centred=False)}.values():
            for k in range(n):
                q = max(1, round(w.L / block))
                for i in range(1, q + (k % 2)):
                    u = w.L * (i - (.5 if k % 2 else 0)) / q
                    if .06 < u < w.L - .06:
                        w.rect(m, joint, u - .006, u + .006, y0 + k * c + g, y0 + (k + 1) * c - g, .003)


def pilaster(m, w, u, y0, y1, width=0.45, d=0.1, mat="trim_stone", flutes=0, base=0.3, cap=0.3, order="tuscan", effort=None):
    """A flat column on the wall, centred on u: shaft (with `flutes` hollow flutes), moulded base
    `base` high (0 = none) and a capital `cap` high: "tuscan" (necking, ovolo, slab), "block" (a
    plain slab) or "leaf" (a bell of plain upright leaves, no carving).
    Plain tuscan 138 / 108 / 30 triangles, 9 more a flute."""
    e, h = _eff(effort, y0), width / 2
    a, b = y0 + base, y1 - cap
    if flutes and e:
        r = width * .1
        s = (width - 2 * r) / flutes
        pts = [(u - h, 0), (u - h, d)]
        for k in range(flutes):
            x = u - h + r + k * s
            pts += [(x + .12 * s, d), (x + .35 * s, d - .3 * s), (x + .65 * s, d - .3 * s), (x + .88 * s, d)]
        w.plan(m, mat, pts + [(u + h, d), (u + h, 0)], a, b, False, False)
        w.box(m, mat, u - h + r, u + h - r, a - .001, a, d - .31 * s, d, "t")     # and end on the base and under the cap
        w.box(m, mat, u - h + r, u + h - r, b, b + .001, d - .31 * s, d, "b")
    else:
        w.box(m, mat, u - h, u + h, a, b, 0, d, "flr")
    line = w.returns(u - h, u + h, d)
    if base:
        sweep(m, line, torus_base_profile(base, .07, 4 if e == 2 else 2) if e else [(.06, 0), (.06, .5 * base), (0, base)], mat, y0, ends=False, tops=w.tops)
    if cap:
        t = cap
        if order == "leaf" and e:
            n = 4 if e == 2 else 3
            w.box(m, mat, u - h, u + h, b, b + .56 * t, 0, d, "flr")
            for k in range(n):   # leaves leaning out of the bell
                x0, x1 = u - h + width * k / n, u - h + width * (k + 1) / n
                c = (x0 + x1) / 2
                w.face(m, mat, [(x0 + .01, b, d + .004), (x1 - .01, b, d + .004), (x1 - .015, b + .5 * t, d + .02), (c, b + .68 * t, d + .055), (x0 + .015, b + .5 * t, d + .02)])
            sweep(m, line, [(0, .55 * t), (.06, .8 * t), (.09, .82 * t), (.09, t), (0, t)], mat, b, ends=False)
        elif order == "block" or not e:
            sweep(m, line, [(0, 0), (.05, .3 * t), (.05, t), (0, t)], mat, b, ends=False)
        else:
            sweep(m, line, stack(step(.015), step(0, .1 * t), step(-.015), step(0, .3 * t), ovolo(.25 * t, .05, 3 if e == 2 else 1), step(.015), step(0, .35 * t), step(-.065)),
                  mat, b, ends=False)
    return line


def column(m, w, c, y0, y1, r=0.16, mat="trim_stone", order="tuscan", sides=12, flutes=False, effort=None):
    """A free-standing round column at c = (u, o): square plinth, torus base, tapering shaft (with
    hollow flutes if asked), and a plain capital: "tuscan", "ionic" (two scroll rolls) or "leaf" (a
    bell of plain leaves). A porch column is a real object: build it on the main mesh.
    Tuscan of 12 sides 294 / 106 / 106 triangles, fluted 342 / 186 / 106."""
    e = _eff(effort, y0)
    n = sides if e == 2 else max(6, sides * 2 // 3)
    H, (u, o) = y1 - y0, c
    p, k = r * 1.35, r * .5
    w.box(m, mat, u - p, u + p, y0, y0 + k, o - p, o + p, "flrkt")
    q = (u, y0 + k, o)
    shaft = y1 - r * (1.0 if order == "tuscan" else 1.6)
    if e == 2:
        lathe(m, w, q, [(r * 1.3, 0), (r * 1.33, r * .18), (r * 1.18, r * .36), (r * 1.05, r * .42), (r, r * .55)], mat, sides=n, back=True)
    else:
        lathe(m, w, q, [(r * 1.3, 0), (r * 1.25, r * .3), (r, r * .5)], mat, sides=n, back=True)
    yb = y0 + k + r * (.55 if e == 2 else .5)
    if flutes and e:
        ring = []
        for i in range(16):
            for f, rr in ((.1, 1.0), (.5, .9), (.9, 1.0)):
                a = 2 * math.pi * (i + f) / 16
                ring.append((rr * math.cos(a), rr * math.sin(a)))
        for i in range(len(ring)):
            (x0, z0), (x1, z1) = ring[i], ring[(i + 1) % len(ring)]
            w.face(m, mat, [(u + z0 * r, yb, o + x0 * r), (u + z1 * r, yb, o + x1 * r), (u + z1 * r * .86, shaft, o + x1 * r * .86), (u + z0 * r * .86, shaft, o + x0 * r * .86)])
    else:
        lathe(m, w, (u, yb, o), [(r, 0), (r, H * .3), (r * .86, shaft - yb)] if e == 2 else [(r, 0), (r * .86, shaft - yb)], mat, sides=n, back=True, caps=False)
    t = y1 - shaft
    if order == "leaf":
        lathe(m, w, (u, shaft, o), [(r * .86, 0), (r * .92, t * .45), (r * 1.2, t * .78)], mat, sides=n, back=True, caps=False)
        for i in range(8) if e else ():
            a = 2 * math.pi * i / 8
            ca, sa = math.cos(a), math.sin(a)
            pt = lambda rr, yy, side: (u + sa * rr + ca * side, shaft + yy, o + ca * rr - sa * side)
            g = r * .3
            q = [pt(r * .9, 0, -g), pt(r * .9, 0, g), pt(r * 1.05, t * .4, g * .8), pt(r * 1.32, t * .62, 0), pt(r * 1.05, t * .4, -g * .8)]
            w.face(m, mat, q)
            w.face(m, mat, q[::-1])    # and its back, seen past the shaft
    elif order == "ionic":
        lathe(m, w, (u, shaft, o), [(r * .86, 0), (r * 1.05, t * .35)], mat, sides=n, back=True, caps=False)
        for s in (-1, 1):   # the two scrolls: rolls running from front to back
            lathe(m, w, (u + s * r * .95, shaft + t * .32, o - r * 1.02), [(0, 0), (r * .42, 0), (r * .3, r * 1.0), (r * .42, r * 2.04), (0, r * 2.04)], mat,
                    axis="o", sides=8, back=True)
        w.box(m, mat, u - r * .95, u + r * .95, shaft + t * .34, shaft + t * .72, o - r, o + r, "flrkb")
    else:
        lathe(m, w, (u, shaft, o), [(r * .86, 0), (r * .95, t * .08), (r * .95, t * .16), (r * .87, t * .18), (r * .87, t * .4), (r * 1.22, t * .68)] if e == 2 else
              [(r * .86, 0), (r * .86, t * .35), (r * 1.22, t * .68)], mat, sides=n, back=True, caps=False)
    a = r * 1.32
    w.box(m, mat, u - a, u + a, y1 - t * (.32 if order == "tuscan" else .24), y1, o - a, o + a, "flrkb")


BALUSTER = [(.5, 0), (.5, .08), (.3, .12), (.42, .2), (.5, .32), (.36, .5), (.24, .66), (.24, .8), (.36, .84), (.36, .88), (.5, .92), (.5, 1)]


def baluster(m, w, c, h=0.55, width=0.14, mat="trim_stone", sides=8, effort=None):
    """One turned stone or wood baluster standing at c = (u, y, o) (176 / 48 / 24 triangles)."""
    e = _eff(effort, c[1])
    prof = BALUSTER if e == 2 else [(.5, 0), (.3, .12), (.5, .32), (.24, .7), (.5, 1)][:: 1 if e else 1] if e else [(.4, 0), (.5, .3), (.3, 1)]
    lathe(m, w, c, [(r * width, t * h) for r, t in prof], mat, sides=sides if e == 2 else 6, back=True, caps=False)


def balustrade(m, w, u0, u1, y, o=0.0, h=0.9, mat="trim_stone", pitch=0.24, depth=0.22, piers=True, engaged=False, effort=None):
    """A stone balustrade between u0 and u1, its middle o out: moulded plinth and rail, turned
    balusters, and a pier at each end. engaged=True: half of it, standing against the wall (o = 0),
    under a window. The 0.9 m high 2 m long one 1114 / 346 / 124 triangles, engaged 602 / 194 / 82:
    balusters are dear, use effort 1 above the first floor."""
    e = _eff(effort, y)
    if engaged:
        _half_balustrade(m, w, u0, u1, y, h, mat, pitch, depth, piers, e)
        return
    a, d = depth / 2, .16 * h
    pw = depth * .75
    s0, s1 = (u0 + 2 * pw, u1 - 2 * pw) if piers else (u0, u1)
    w.box(m, mat, s0, s1, y, y + d, o - a, o + a, "fkt" if w.tops or y < TOP else "fkb")
    rail = [(-a + .02, 0), (a - .02, 0), (a, .03), (a, d - .03), (a - .03, d), (-a + .03, d), (-a, d - .03), (-a, .03), (-a + .02, 0)]
    ry = y + h - d
    line = [w.at(s0, o), w.at(s1, o)]
    sweep(m, line, rail if e else [(-a, 0), (a, 0), (a, d), (-a, d), (-a, 0)], mat, ry, ends=False, tops=w.tops)
    n = max(1, round((s1 - s0) / pitch / (1 if e else 1.6)))
    for k in range(n):
        baluster(m, w, (s0 + (s1 - s0) * (k + .5) / n, y + d, o), h - 2 * d, depth * .62, mat, 8 if e == 2 else 6, effort=e)
    for u in (u0, u1 - 2 * pw) if piers else ():
        w.box(m, mat, u, u + 2 * pw, y, y + h - .06, o - pw, o + pw, "flrk")
        w.box(m, mat, u - .03, u + 2 * pw + .03, y + h - .06, y + h + .03, o - pw - .03, o + pw + .03, "flrkb" + ("t" if w.tops or y + h < TOP else ""))


def _half_balustrade(m, w, u0, u1, y, h, mat, pitch, depth, piers, e):
    a, d, pw = depth / 2, .16 * h, depth * .75
    s0, s1 = (u0 + 2 * pw, u1 - 2 * pw) if piers else (u0, u1)
    w.box(m, mat, s0, s1, y, y + d, 0, a, "f" + ("t" if w.tops or y < TOP else "b") + ("" if piers else "lr"))
    sweep(m, w.part(s0, s1), [(0, 0), (a - .02, 0), (a, .03), (a, d - .03), (a - .03, d), (0, d)] if e else [(0, 0), (a, 0), (a, d), (0, d)], mat, y + h - d,
            ends=not piers, tops=w.tops)
    n = max(1, round((s1 - s0) / pitch / (1 if e else 1.6)))
    prof = (BALUSTER, [(.5, 0), (.3, .12), (.5, .32), (.24, .7), (.5, 1)], [(.4, 0), (.5, .3), (.3, 1)])[2 - e]
    for k in range(n):
        lathe(m, w, (s0 + (s1 - s0) * (k + .5) / n, y + d, 0), [(r * depth * .62, t * (h - 2 * d)) for r, t in prof], mat, sides=8 if e == 2 else 6, turn=0
                if e == 2 else 30, caps=False)
    for u in (u0, u1 - 2 * pw) if piers else ():
        w.box(m, mat, u, u + 2 * pw, y, y + h - .06, 0, pw)
        w.box(m, mat, u - .03, u + 2 * pw + .03, y + h - .06, y + h + .03, 0, pw + .03, "flrb" + ("t" if w.tops or y + h < TOP else ""))


def pediment(m, w, u0, u1, y, rise=0.4, mat="trim_stone", d=0.18, field=None, effort=None):
    """A triangular pediment on the wall: a level cornice with returns, a flat field and two raking
    cornices, d proud (71 / 35 / 29 triangles)."""
    e = _eff(effort, y)
    c = min(.14, .3 * rise)
    line = w.returns(u0, u1, d * .35)
    w.box(m, mat, u0, u1, y - .001, y, 0, d * .35, "b" if y > LOW else "")
    sweep(m, line, cornice_profile(c, d * .65, max(0, e - 1)), mat, y, ends=False)
    a, b, h = u0 - d * .5, u1 + d * .5, y + c
    w.shape(m, field or mat, [(a, h), (b, h), ((a + b) / 2, h + rise)], d * .35 + .004)
    prof = [(-.02, d * .35), (.02, d * .6), (.04, d * .9), (.09, d), (.12, d), (.12, 0)] if e == 2 else [(0, d * .35), (.03, d), (.12, d), (.12, 0)]
    trim(m, w, [(b, h), ((a + b) / 2, h + rise), (a, h)], prof, mat, ends=e > 0)


def panel(m, w, r, mat="trim_stone", raise_=0.02, edge=0.05, fielded=False, field=None, o=0.0, effort=None):
    """A spandrel or frieze panel, r its outside: a raised moulded border round a flat field (24 /
    24 / 10 triangles), or with fielded=True a raised slab with bevelled edges (10)."""
    e = _eff(effort, r.y0)
    if fielded:
        q = r.grow(-edge)
        R, Q = around(r, "ring"), around(q, "ring")
        for i in range(4):
            j = (i + 1) % 4
            w.face(m, mat, [R[i] + (o + .002,), R[j] + (o + .002,), Q[j] + (o + raise_,), Q[i] + (o + raise_,)])
        w.rect(m, field or mat, q.u0, q.u1, q.y0, q.y1, o + raise_)
        return
    q = r.grow(-edge)
    w.rect(m, field or mat, q.u0, q.u1, q.y0, q.y1, o + .008)      # (clear of Storey.hide(), which lies at .004)
    trim(m, w, around(q, "ring"), [(0, .008), (.3 * edge, raise_), (edge, raise_), (edge, 0)] if e else [(0, raise_), (edge, raise_)], mat, closed=True, o=o)


def joints(m, w, us=(), ys=(), u0=0.0, u1=None, y0=0.0, y1=3.0, mat="kit_dark", width=0.012, o=0.004):
    """Panel joints or movement joints: thin dark lines, upright at the places us, level at the
    heights ys (2 triangles each)."""
    u1 = w.L if u1 is None else u1
    for u in us:
        w.rect(m, mat, u - width / 2, u + width / 2, y0, y1, o)
    for y in ys:
        w.rect(m, mat, u0, u1, y - width / 2, y + width / 2, o)


def anchor_plate(m, w, u, y, mat="kit_iron", r=0.13, star=True, effort=None):
    """The cast-iron star or round washer of a tie rod in an old brick wall (18 / 10 / 6)."""
    e = _eff(effort, y)
    if e == 0:
        disc(m, w, u, y, .02, r, mat)
        return
    if star:
        for k in range(5):
            a0, a1, a2 = (math.pi / 2 + 2 * math.pi * (k + s) / 5 for s in (-.5, 0, .5))
            p = [(u + rr * math.cos(a), y + rr * math.sin(a), oo) for rr, a, oo in ((r * .42, a0, .004), (r, a1, .004), (r * .42, a2, .004), (0, 0, .03))]
            w.face(m, mat, [p[3], p[0], p[1]])
            w.face(m, mat, [p[3], p[1], p[2]])
    else:
        lathe(m, w, (u, y, 0), [(r, 0), (r * .9, .02), (0, .03)], mat, axis="o", sides=8)
    if e == 2:
        w.box(m, mat, u - .02, u + .02, y - .02, y + .02, .02, .05)


# ---- doors -----------------------------------------------------------------------------------
# A door stands in front of the wall like everything else: frame 0.075 out, leaf 0.03, panels sunk
# into the leaf. Put a surround (0.1 or more) round it and it reads as set in.

# Leaves by name: stile width, and rows from the bottom as (foot, head, columns, what) in metres of a
# 2.13 m leaf; what: "panel", "glass" or "louvre".
LEAVES = {
    "panel6": (.11, [(.24, .84, 2, "panel"), (1.0, 1.64, 2, "panel"), (1.74, 2.0, 2, "panel")]),
    "panel4": (.11, [(.24, .84, 2, "panel"), (1.0, 2.0, 2, "panel")]),
    "panel2": (.12, [(.24, .84, 1, "panel"), (1.0, 2.0, 1, "panel")]),
    "half": (.11, [(.24, .84, 2, "panel"), (1.0, 2.0, 1, "glass")]),
    "half9": (.11, [(.24, .84, 2, "panel"), (1.0, 2.0, 1, "glass")]),
    "glazed": (.12, [(.26, 2.0, 1, "glass")]),
    "french": (.10, [(.26, 2.02, 1, "glass")]),
    "oval": (.11, [(.24, .7, 1, "panel"), (.84, 2.0, 1, "glass")]),
    "alum": (.055, [(.2, 2.07, 1, "glass")]),
    "entrance": (.09, [(.25, 2.03, 1, "glass")]),            # a heavy storefront leaf
    "flush": (0, []), "vision": (0, [(1.25, 1.85, 1, "vision")]), "louvred": (0, [(.25, .75, 1, "louvre")]),
}


def grid(cols=2, rows=4, stile=0.11, foot=0.22, lock=None, what="panel"):
    """A leaf of its own for door(style=) and door_leaf(style=): cols x rows equal panels. lock: the
    row (from the bottom) under a wider lock rail. A tuple written as in LEAVES does as well."""
    mid = .09
    h = (2.13 - foot - .12 - (rows - 1) * mid - (.07 if lock is not None else 0)) / rows
    out, y = [], foot
    for k in range(rows):
        out.append((y, y + h, cols, what))
        y += h + mid + (.07 if k == lock else 0)
    return stile, tuple(out)


def door_leaf(m, w, r, style="panel6", mat="door", o=0.03, glass="glass_dark", bars=None, hand="l", field=True, effort=None):
    """One door leaf filling the Rect r, its face o out. style: a key of LEAVES, grid(), or
    "frameless" (a sheet of glass in patch fittings, 26 / 10 / 2). Sunk, bevelled
    panels with raised fields; glass 1.6 cm behind the face; bars: (columns, rows) of glazing bars
    ("half9" and "french" have theirs). hand: the hinged side seen from outside.
    panel6 146 / 86 / 2, panel4 98 / 58 / 2, half9 90 / 54 / 4, glazed 18 / 18 / 4, flush 2
    triangles (effort 0 is a flat leaf with its glass; field=False: the glass alone)."""
    e = _eff(effort, r.y0)
    if style == "frameless":
        w.box(m, glass, r.u0, r.u1, r.y0, r.y1, o - .012, o, "flr" if e == 2 else "f")
        for y, h in ((r.y0, .09), (r.y1 - .07, .07)) if e else ():       # the rail at the foot, the patch at the head
            a, b = (r.u0, r.u1) if y == r.y0 else (r.u0, r.u0 + .16) if hand == "l" else (r.u1 - .16, r.u1)
            w.box(m, mat, a, b, y, y + h, o, o + .012, ("flrt" if y == r.y0 else "flrb") if e == 2 else "f")
        return
    st, rows = LEAVES[style] if isinstance(style, str) else style
    k = r.h / 2.13
    if e == 0 or style == "flush":                 # flat: a panel's shadow does not carry that far
        if field or e:
            w.rect(m, mat, r.u0, r.u1, r.y0, r.y1, o)
        for a, b, cols, what in rows:
            if what in ("glass", "vision"):
                n = .12 if what == "vision" else r.w / 2 - st
                w.rect(m, glass, r.u - n, r.u + n, r.y0 + a * k, r.y0 + b * k, o + .003)
        return
    if style in ("vision", "louvred"):
        a, b, _, what = rows[0]
        q = Rect(r.u - .12, r.u + .12, r.y0 + a * k, r.y0 + b * k) if what == "vision" else Rect(r.u0 + .15, r.u1 - .15, r.y0 + a * k, r.y0 + b * k)
        w.rect(m, mat, r.u0, r.u1, r.y0, r.y1, o)
        if what == "vision":
            frame(m, w, mat, q.grow(.03), q, o + .012, o, returns="i")
            w.rect(m, glass, q.u0, q.u1, q.y0, q.y1, o + .004)
        else:
            louvre(m, _Out(w, o), q, mat, pitch=.06, rim=.03, depth=.012, effort=e)
        return
    bars = bars or {"half9": (3, 3), "french": (2, 5)}.get(style if isinstance(style, str) else None)
    y = r.y0
    for a, b, cols, what in rows:
        ya, yb = r.y0 + a * k, r.y0 + b * k
        w.rect(m, mat, r.u0, r.u1, y, ya, o)
        y = yb
        mid = st * .8
        cw = (r.w - 2 * st - (cols - 1) * mid) / cols
        for c in range(cols + 1):
            x = r.u0 if c == 0 else r.u0 + st + c * cw + (c - 1) * mid
            w.rect(m, mat, x, x + (st if c in (0, cols) else mid), ya, yb, o)
        for c in range(cols):
            q = Rect(r.u0 + st + c * (cw + mid), r.u0 + st + c * (cw + mid) + cw, ya, yb)
            deep, inn = (o - .016, .006) if what == "glass" else (o - .014, .02)
            p, R, Q = q.grow(-inn), around(q, "ring"), around(q.grow(-inn), "ring")
            for i in range(4):                     # the moulding round it, sloping in
                j = (i + 1) % 4
                w.face(m, mat, [R[i] + (o,), R[j] + (o,), Q[j] + (deep,), Q[i] + (deep,)])
            w.rect(m, glass if what == "glass" else mat, p.u0, p.u1, p.y0, p.y1, deep)
            if what == "panel" and e == 2:
                panel(m, _Out(w, deep), p.grow(-.018), mat, .01, .025, fielded=True)
            if what == "glass" and bars:
                muntins(m, w, p, [p.u0 + p.w * i / bars[0] for i in range(1, bars[0])], [p.y0 + p.h * i / bars[1] for i in range(1, bars[1])], mat, o - .002, effort=e)
    w.rect(m, mat, r.u0, r.u1, y, r.y1, o)


class _Out(Wall):
    """The same wall seen from o metres further out: u stays put (Wall.out keeps it too)."""
    __slots__ = ()

    def __init__(self, w, o):
        Wall.__init__(self, w.at(0, o), w.at(w.L, o), tops=w.tops)


def knob(m, w, u, y, o=0.03, mat="kit_brass", effort=None):
    """A round door knob on its rose (48 / 8 / 0 triangles)."""
    e = _eff(effort, y)
    if e == 2:
        lathe(m, w, (u, y, o), [(.03, 0), (.028, .007), (.011, .009), (.011, .032), (.028, .046), (.02, .064), (0, .068)], mat, axis="o", sides=6)
    elif e:
        w.box(m, mat, u - .025, u + .025, y - .025, y + .025, o, o + .055, "flrt")


def lever(m, w, u, y, o=0.03, mat="kit_steel", to=1, effort=None):
    """A lever handle on a tall back plate, pointing right (to=1) or left (-1) (22 / 10 / 0)."""
    e = _eff(effort, y)
    if e:
        w.box(m, mat, u - .022, u + .022, y - .11, y + .05, o, o + .006, "flrt" if e == 2 else "f")
        a, b = sorted((u - .01 * to, u + .115 * to))
        w.box(m, mat, a, b, y - .01, y + .01, o + .042, o + .056)
        if e == 2:
            w.box(m, mat, u - .011, u + .011, y - .011, y + .011, o + .006, o + .042, "lrt")


def pull(m, w, u, y0=0.85, y1=1.25, o=0.03, mat="kit_alum", r=0.012, plate=False, effort=None):
    """An upright D-shaped pull handle (20 / 8 / 0 triangles); y0=.35, y1=1.85 for a long tube.
    plate: a back plate behind it (8 more)."""
    e = _eff(effort, y0)
    if plate and e:
        w.box(m, mat, u - .035, u + .035, y0 - .05, y1 + .05, o, o + .005, "flrt" if e == 2 else "f")
    if e:
        tube(m, w, [(u, y0, o), (u, y0, o + .055), (u, y1, o + .055), (u, y1, o)] if e == 2 else [(u, y0, o + .05), (u, y1, o + .05)], flat_section(2 * r, 2 * r), mat, caps=False)


def push_bar(m, w, u0, u1, y=0.97, o=0.03, mat="kit_alum", r=0.014, effort=None):
    """A push bar across a glazed door between its stiles (36 / 18 / 2 triangles)."""
    e = _eff(effort, y)
    if e:
        tube(m, w, [(u0, y, o), (u0 + .02, y, o + .06), (u1 - .02, y, o + .06), (u1, y, o)], round_section(r, 6 if e == 2 else 4), mat, caps=False)
    else:
        w.rect(m, mat, u0, u1, y - r, y + r, o + .05)


def hinges(m, w, u, y0, y1, o=0.03, mat="kit_steel", n=3, effort=None):
    """Butt hinge knuckles down a door's hinged edge, for doors that open outward (8 / 2 / 0 each)."""
    e = _eff(effort, y0)
    for k in range(n) if e else ():
        y = y0 + .2 + (y1 - y0 - .4) * k / max(1, n - 1)
        w.box(m, mat, u - .011, u + .011, y - .05, y + .05, o, o + .022, "flrt" if e == 2 else "f")


def strap_hinge(m, w, u, y, to=1, length=0.55, o=0.03, mat="kit_iron", effort=None):
    """A wrought strap hinge from the hinged edge at u, tapering to a spear point (up to 19 / 5 / 5)."""
    x = lambda t: u + to * t * length
    pts = [(x(0), y - .035), (x(.62), y - .017), (x(.8), y - .045), (x(1), y), (x(.8), y + .045), (x(.62), y + .017), (x(0), y + .035)]
    w.slab(m, mat, pts, o, o + .008, edges=_eff(effort, y) == 2)


def kick_plate(m, w, u0, u1, y, h=0.25, o=0.03, mat="kit_steel"):
    """A metal kick plate across the foot of a leaf (4 triangles)."""
    w.box(m, mat, u0 + .03, u1 - .03, y + .02, y + .02 + h, o, o + .003, "ft")


def closer(m, w, u, y, o=0.03, mat="kit_steel", to=1, effort=None):
    """A surface door closer: its body near the hinged top corner u and the folding arm up to the
    head, reaching to the right (to=1) or left (32 / 8 / 0 triangles)."""
    e = _eff(effort, y - 2)
    if e:
        a, b = sorted((u + .06 * to, u + .3 * to))
        w.box(m, mat, a, b, y - .11, y - .05, o, o + .045, "flrb")
        if e == 2:
            s = flat_section(.02, .008)
            tube(m, w, [(u + .12 * to, y - .05, o + .03), (u + .36 * to, y - .02, o + .1)], s, mat)
            tube(m, w, [(u + .36 * to, y - .012, o + .1), (u + .16 * to, y + .01, o + .045)], s, mat)


def mail_slot(m, w, u, y, o=0.03, mat="kit_brass", width=0.26):
    """A letter plate with its flap (16 triangles)."""
    w.box(m, mat, u - width / 2, u + width / 2, y - .038, y + .038, o, o + .005, "flrt")
    w.bracket(m, mat, [(o + .005, y - .02), (o + .013, y - .02), (o + .009, y + .022), (o + .005, y + .022)], u - width * .38, u + width * .38)


def knocker(m, w, u, y, o=0.03, mat="kit_brass"):
    """A ring knocker (54 triangles)."""
    lathe(m, w, (u, y, o), [(.026, 0), (.02, .014), (0, .02)], mat, axis="o", sides=6)
    n = 6
    ring = [(u + .045 * math.sin(2 * math.pi * k / n), y - .045 - .045 * math.cos(2 * math.pi * k / n), o + .016) for k in range(n)]
    tube(m, w, ring, [(.006, -.005), (.006, .005), (-.006, 0)], mat, closed=True)


def threshold(m, w, u0, u1, y, d=0.14, h=0.03, mat="kit_steel"):
    """A saddle or stone sill under a door, sloping forward (12 triangles)."""
    sweep(m, w.part(u0, u1), [(d, 0), (d, h * .5), (d * .6, h), (0, h)], mat, y)


def fanlight(m, w, u0, u1, y, kind="round", mat="kit_white", glass="glass_dark", rays=5, rise=None, o=0.03, bar=0.05, effort=None):
    """An arched light over a door: rim, glass, radiating bars from a half-round hub (75 / 65 / 19
    triangles with 5 rays)."""
    e = _eff(effort, y)
    n = (10, 8, 6)[2 - e]
    p = arch_points(kind, u0, u1, y, rise, n)
    w.shape(m, glass, p, o - .016)
    q = arch_points(kind, u0 + bar, u1 - bar, y, None if rise is None else rise, n)
    trim(m, w, q, [(0, o - .016), (0, o + .012), (bar, o + .012)] if e else [(0, o + .01), (bar, o + .01)], mat, ends=False)
    w.box(m, mat, u0, u1, y - .001, y + bar * .8, o - .016, o + .014, "ft" if e else "f")
    c, s, top = (u0 + u1) / 2, (u1 - u0) / 2 - bar, max(v for _, v in q) - y
    for k in range(rays) if e else ():
        a = math.pi * (k + 1) / (rays + 1)
        ca, sa = math.cos(a), math.sin(a)
        r0 = .26 * s
        x, z = ca * s, sa * top
        t = .008
        w.face(m, mat, [(c + ca * r0 + sa * t, y + sa * r0 - ca * t, o), (c + x + sa * t, y + z - ca * t, o), (c + x - sa * t, y + z + ca * t, o),
                (c + ca * r0 - sa * t, y + sa * r0 + ca * t, o)])
    if e:
        hub = [(c + .26 * s * math.cos(math.pi * i / 6), y + .26 * s * math.sin(math.pi * i / 6)) for i in range(7)]
        trim(m, w, hub, [(-.008, o + .002), (.008, o + .002)], mat, ends=False)


def door(m, w, u, y=0.0, width=0.91, height=2.13, leaves=1, style="panel6", mat="door", frame_mat="kit_white", glass="glass_dark",
         transom=0.0, fan=False, side=0.0, bars=None, hand="l", handle="knob", metal="kit_brass", kick=False, closed_by=False,
         hinged=None, slot=False, sill_mat="kit_steel", jamb=0.055, o=0.036, effort=None, far=None):
    """A complete door centred on u with its foot at height y: frame, threshold, one leaf or a pair,
    what is over and beside it, and its hardware. Returns the Rect of the whole frame, for
    door_case(), arch() or a hood.

    width: of one leaf. style: a key of LEAVES ("alum" and "entrance" for storefront aluminium),
    grid(cols, rows) or "frameless". Two pairs and more in one frame: door_bank(). transom: height
    of a glazed light over the head (0 = none); fan=True makes it a fanlight, half round. side:
    width of a glazed sidelight at each side. hand: the hinged side of a single leaf, from outside.
    handle: "knob", "lever", "pull", "bar" (a push bar across, storefronts) or None. hinged=True
    shows hinge knuckles (doors that open outward: default for flush and alum leaves).
    o: the leaf's face in front of the wall; the frame stands 0.045 proud of it.
    far: the mesh.detail for a plain copy just behind this one, what is seen of it from beyond the
    close tier's reach (its effort 0 cost). Take the old door out first (clear_box).
    Six-panel leaf with a knob 244 / 126 / 8 triangles; aluminium pair 194 / 122 / 16; steel
    service door with lever, closer, kick plate and hinges 116 / 62 / 8."""
    if far:
        door(far, w, u, y, width, height, leaves, style, mat, frame_mat, glass, transom, fan, side, None, hand, None, metal, sill_mat=None, jamb=jamb, o=o - .022, effort=0)
    e = _eff(effort, y)
    W = width * leaves + (.006 if leaves > 1 else 0)
    u0, u1, y1, f = u - W / 2, u + W / 2, y + height, o + .045
    if hinged is None:
        hinged = style in ("alum", "entrance", "flush", "vision", "louvred")
    a0, a1 = u0 - jamb, u1 + jamb
    top = y1 + jamb
    over = transom and not fan
    if over:
        top = y1 + jamb + transom + jamb
    edge = "flr" if e else "f"
    s = side + jamb if side else 0
    # the frame: jambs, head, transom bar
    for a, b in ((a0, u0), (u1, a1)):
        w.box(m, frame_mat, a, b, y, top, 0, f, edge)
    w.box(m, frame_mat, a0 - s, a1 + s, top - jamb, top, 0, f, "fb" + ("lr" if e else "") if e else "f")
    if over:
        w.box(m, frame_mat, u0, u1, y1, y1 + jamb, 0, f, "fb" if e else "f")
        q = Rect(u0, u1, y1 + jamb, y1 + jamb + transom)
        g = q if e else q.grow(.03)                    # effort 0: in behind the frame, which has no sides there
        w.rect(m, glass, g.u0, g.u1, g.y0, g.y1, o - .01 if e else o)
        if bars or leaves > 1:
            n = bars[0] if bars else leaves
            muntins(m, w, q, [q.u0 + q.w * i / n for i in range(1, n)], [], frame_mat, o + .006, .03, effort=e)
    if fan:
        fanlight(m, w, a0, a1, top, mat=frame_mat, glass=glass, o=o + .012, effort=e)
    for sg in (-1, 1) if side else ():
        b0, b1 = (a0 - side, a0) if sg < 0 else (a1, a1 + side)
        w.box(m, frame_mat, *((b0 - jamb, b0) if sg < 0 else (b1, b1 + jamb)), y, top, 0, f, edge)
        g0 = y + (.72 if style not in ("alum", "entrance", "glazed", "french", "frameless") else .2)
        if g0 > y + .3:
            w.rect(m, frame_mat, b0, b1, y, g0, o)
            if e == 2 and side > .2:
                panel(m, w, Rect(b0 + .05, b1 - .05, y + .1, g0 - .1), frame_mat, .012, .03, fielded=True, o=o)
        else:
            w.rect(m, frame_mat, b0, b1, y, g0, o)
        g = Rect(b0, b1, g0, top - jamb)
        q = g if e else g.grow(.03, 0, .03)
        w.rect(m, glass, q.u0, q.u1, q.y0, q.y1, o - .012 if e else o)
        w.box(m, frame_mat, b0, b1, g0 - .02, g0 + .02, 0, o + .02, "ft" if e else "f")
        n = max(1, round(g.h / .42)) if style not in ("alum", "entrance", "frameless") else 1
        muntins(m, w, g, [], [g.y0 + g.h * i / n for i in range(1, n)], frame_mat, o + .004, effort=e)
    if e and sill_mat:
        threshold(m, w, u0, u1, y, f + .06, .025, sill_mat)
    # the leaves and their hardware
    if not e:                                      # one flat field for all of them, in behind the frame too
        w.rect(m, mat, u0 - .03, u1 + .03, y, y1 + .03, o)
    for k in range(leaves):
        x0 = u0 + k * (width + .006)
        r = Rect(x0 + .003, x0 + width - .003, y + .012, y1 - .003)
        left = (hand == "l") if leaves == 1 else k == 0
        door_leaf(m, w, r, style, mat, o, glass, bars if not over else None, "l" if left else "r", False, e)
        lock = r.u1 - .065 if left else r.u0 + .065
        to = -1 if left else 1
        if e and leaves > 1 and k == 0:
            w.box(m, mat, r.u1 - .012, r.u1 + .02, r.y0, r.y1, o, o + .012, "flr")
        if style in ("alum", "entrance", "frameless"):
            lock = r.u1 - .03 if left else r.u0 + .03
        if handle == "knob" and (leaves == 1 or k == 1 or style != "flush"):
            knob(m, w, lock, y + .95, o, metal, e)
            if e == 2 and leaves == 1:
                lathe(m, w, (lock, y + 1.12, o), [(.02, 0), (.018, .008), (0, .009)], metal, axis="o", sides=6)
        elif handle == "lever":
            lever(m, w, lock, y + .95, o, metal, to, e)
        elif handle == "pull":
            pull(m, w, lock, y + .85, y + 1.25, o, metal, effort=e)
        elif handle == "bar":
            push_bar(m, w, r.u0 + .03, r.u1 - .03, y + .97, o, metal, effort=e)
        if hinged:
            hinges(m, w, r.u0 if left else r.u1, r.y0, r.y1, o, metal, effort=e)
        if kick and e:
            kick_plate(m, w, r.u0, r.u1, r.y0, .25, o, metal)
        if closed_by:
            closer(m, w, r.u0 if left else r.u1, r.y1, o, metal, -to, e)
        if slot and k == 0 and e == 2:
            mail_slot(m, w, r.u, y + .92, o, metal)
    return Rect(a0 - s, a1 + s, y, top + (W / 2 + jamb if fan else 0))


def door_case(m, w, r, kind="architrave", mat="trim_stone", width=0.16, d=0.13, key=None, effort=None, far=None):
    """The surround of a door (or window) whose frame is the Rect r, d proud of the wall:
    "plain"       flat jambs and a lintel (20 / 20 / 6 triangles)
    "architrave"  moulded trim up both sides and over the head (42 / 24 / 12)
    "blocks"      the same with big blocks breaking it, and a triple keystone (140 / 122 / 12)
    "pilasters"   pilasters carrying an entablature with a cornice (356 / 272 / 104)
    "pediment"    the same with a pediment on it (433 / 313 / 139)
    "hood"        an architrave under a shelf on two consoles (194 / 120 / 52)
    far: as in door(). Returns the height of its top."""
    e = _eff(effort, r.y0)
    if far:
        door_case(far, w, r.grow(.004, 0, .004), kind, mat, width - .008, d - FARTHER, key, 0)
    if kind == "plain":
        for a, b in ((r.u0 - width, r.u0), (r.u1, r.u1 + width)):
            w.box(m, mat, a, b, r.y0, r.y1, 0, d, "flr" if e else "f")
        w.box(m, mat, r.u0 - width - .02, r.u1 + width + .02, r.y1, r.y1 + width * 1.3, 0, d + .015, "flrb" if e else "f")
        return r.y1 + width * 1.3
    if kind in ("architrave", "blocks", "hood"):
        prof = [(0, 0), (0, d * .7), (width * .45, d * .7), (width * .5, d * .8), (width * .78, d * .8), (width * .86, d), (width, d), (width, 0)]
        trim(m, w, around(r), prof if e == 2 else [(0, 0), (0, d * .7), (width * .7, d * .75), (width * .75, d), (width, 0)] if e else [(0, 0), (0, d), (width, d)], mat, ends=False)
        top = r.y1 + width
    if kind == "blocks" and e:
        n = max(2, round((r.y1 - r.y0) / .62))
        c = (r.y1 - r.y0) / n
        for k in range(n):
            for a, b in ((r.u0 - width - .05, r.u0 + .0), (r.u1 - .0, r.u1 + width + .05)):
                w.box(m, mat, a, b, r.y0 + k * c + .02, r.y0 + (k + .52) * c, 0, d + .04, "flr" + ("t" if r.y0 + k * c < TOP else "") + ("b" if r.y0 + k * c > LOW else ""))
        for i, x in ((-1, -.2), (1, .2), (0, 0)):
            keystone(m, w, r.u + x, r.y1 - .01, r.y1 + width * (1.5 if i else 1.8), key or mat, .19, 0, d + (.04 if i else .06), 1)
        return r.y1 + width * 1.8
    if kind == "hood":
        h0 = r.y1 + width + .14
        hw = r.w / 2 + width + .1
        sweep(m, w.returns(r.u - hw + .12, r.u + hw - .12, d + .12), cornice_profile(.2, .13, max(0, e - 1)), mat, h0, ends=False)
        w.rect(m, mat, r.u - hw + .12, r.u + hw - .12, r.y1 + width, h0, d * .5)
        w.box(m, mat, r.u - hw + .12, r.u + hw - .12, h0, h0 + .1, 0, d + .12, "b")
        for s in (-1, 1):
            console(m, w, r.u + s * (r.w / 2 + width / 2), h0, mat, .42, d + .1, .11, "scroll", effort=e)
        return h0 + .2
    if kind in ("pilasters", "pediment"):
        pw, eh, y1 = width * 1.35, .34, r.y1 - .01      # 1 cm down over the door's frame
        for s in (-1, 1):
            pilaster(m, w, r.u + s * (r.w / 2 + pw / 2 + .01), r.y0, y1, pw, d, mat, base=.2, cap=.16, effort=e)
        a, b = r.u0 - pw - .04, r.u1 + pw + .04
        w.box(m, mat, a, b, y1, y1 + eh * .55, 0, d + .01, "flrb")
        sweep(m, w.returns(a, b, d + .01), cornice_profile(eh * .45, .13, max(0, e - 1)), mat, y1 + eh * .55, ends=False)
        if kind == "pediment":
            pediment(m, w, a, b, y1 + eh * .55, (b - a) * .24, mat, d + .15, effort=e)
        return y1 + eh + (.0 if kind == "pilasters" else (b - a) * .24)
    return top


# ---- banks of doors, big doors, garages --------------------------------------------------------

def door_bank(m, w, u, plan="22", y=0.0, width=0.91, height=2.13, side=0.5, transom=0.6, style="entrance", mat="kit_bronze", frame_mat=None,
              glass="glass_dark", handle="pull", metal="kit_steel", closed_by=True, pivots=True, opener=False, jamb=0.055, o=0.036, effort=None, far=None):
    """Entrance doors in one metal frame, centred on u. plan reads left to right: "2" a pair, "1" a
    single leaf, "s" a fixed sidelight `side` wide, so "s22s" is two pairs between sidelights and
    "1212" is allowed too. style: "entrance" (wide stiles), "alum" (narrow), "frameless", or any
    leaf of door_leaf(). transom: height of the glass over the doors (0: none). handle: "pull" (long
    upright tubes), "bar" (push bars across), "rail" (a tall bent tube on frameless glass) or None.
    pivots: floor and head pivots; opener: a push-plate post button beside the right-hand leaf.
    Returns the Rect of the frame. far: as in door(). Two pairs with a transom 336 / 216 / 28 triangles."""
    if far:
        door_bank(far, w, u, plan, y, width, height, side, transom, style, mat, frame_mat, glass, None, metal, False, False, False, jamb, o - .022, 0)
    e, fm = _eff(effort, y), frame_mat or mat
    widths = [{"2": 2 * width + .006, "1": width, "s": side}[c] for c in plan]
    W = sum(widths) + jamb * (len(plan) + 1)
    a, f, y1 = u - W / 2, o + .045, y + height
    top = y1 + jamb + (transom + jamb if transom else 0)
    edge = "flr" if e else "f"
    at = [a]
    for d in widths:
        at.append(at[-1] + jamb + d)
    for x in at:
        w.box(m, fm, x, x + jamb, y, top - jamb, 0, f, edge)
    w.box(m, fm, a, a + W, top - jamb, top, 0, f, "fb" + ("lr" if e else "") if e else "f")
    for k, c in enumerate(plan):
        x0 = at[k] + jamb
        x1 = x0 + widths[k]
        if transom:
            w.box(m, fm, x0, x1, y1, y1 + jamb, 0, f - .004, "fb" if e else "f")
            w.rect(m, glass, x0, x1, y1 + jamb, top - jamb, o - .01)
            if c == "2" and e:
                w.box(m, fm, (x0 + x1) / 2 - .02, (x0 + x1) / 2 + .02, y1 + jamb, top - jamb, o - .01, f - .02, "flr" if e == 2 else "f")
        if c == "s":
            w.box(m, fm, x0, x1, y, y + .15, 0, o + .02, "ft" if e else "f")
            w.rect(m, glass, x0, x1, y + .15, y1, o - .012)
            continue
        if e:
            threshold(m, w, x0, x1, y, f + .05, .02, "kit_steel")
        n = 2 if c == "2" else 1
        for i in range(n):
            r = Rect(x0 + i * (width + .006) + .003, x0 + i * (width + .006) + width - .003, y + .012, y1 - .003)
            left = i == 0 if n == 2 else k < len(plan) / 2
            if e == 0 and i == 0:
                w.rect(m, mat, x0, x1, y, y1, o - .001)
            door_leaf(m, w, r, style, mat, o, glass, None, "l" if left else "r", False, e)
            if not e:
                continue
            lock, hinge, to = (r.u1, r.u0, 1) if left else (r.u0, r.u1, -1)
            if n == 2 and i == 0:
                w.rect(m, "kit_seal", r.u1 - .002, r.u1 + .008, r.y0, r.y1, o - .004)
            x = lock - to * (.045 if style != "alum" else .028)
            if handle == "pull":
                pull(m, w, x, y + .85, y + 1.45, o, metal, .013, effort=e)
            elif handle == "rail":
                h, z = .016, o + .07
                tube(m, w, [(x - to * .05, y + .35, o), (x - to * .05, y + .35, z), (x - to * .05, y + 1.85, z), (x - to * .05, y + 1.85, o)],
                        round_section(h, 6 if e == 2 else 4), metal, caps=False)
            elif handle == "bar":
                push_bar(m, w, r.u0 + .05, r.u1 - .05, y + 1.0, o, metal, effort=e)
            if closed_by and style != "frameless":
                closer(m, w, hinge, r.y1, o, metal, to, 1)
            if pivots and e == 2:
                for yy in (r.y0 - .004, r.y1 - .035):
                    w.box(m, metal, *sorted((hinge + to * .004, hinge + to * .06)), yy, yy + .035, o, o + .02, "flrt" if yy < 1 else "flrb")
    if opener and e:
        w.box(m, "kit_steel", a + W + .1, a + W + .22, y + .95, y + 1.07, 0, .03)
        w.rect(m, "kit_door_blue", a + W + .115, a + W + .205, y + .965, y + 1.055, .032)
    return Rect(a, a + W, y, top)


def vestibule(m, w, u, depth=1.2, plan="s2s", height=2.4, transom=0.45, side_lights=1, slab=0.2, over=0.5, mat="kit_bronze", slab_mat="trim_concrete",
              glass="glass_dark", y=0.0, lamps=2, ctx=None, effort=None, small=None, **kw):
    """A glazed entrance box in front of the wall: door_bank() across its front, glass sides, a flat
    slab over it that reaches `over` beyond, with lamps in its soffit. It is something to walk
    round: give the main mesh for m and mesh.close for small=, which then takes the door hardware and
    the frames' small parts. kw goes to door_bank() (width, style, handle ...). Returns (front Wall,
    Rect of the doors). 1.2 m deep, a pair and sidelights 326 / 250 / 68 triangles."""
    e = _eff(effort, y)
    front = w.out(depth)
    d = small or m
    q = door_bank(d, front, u, plan, y, height=height, transom=transom, mat=mat, glass=glass, effort=e, **kw)
    post = .055
    if small:                                                 # the box itself, plain, behind the good front
        front.rect(m, mat, q.u0 + .005, q.u1 - .005, q.y0, q.y1, 0)
        front.rect(m, glass, q.u0 + .06, q.u1 - .06, q.y0 + .05, q.y1 - .06, .004)
    for s, a, b in ((-1, w.at(q.u0), w.at(q.u0, depth)), (1, w.at(q.u1, depth), w.at(q.u1))):
        g = Wall(a, b)
        g.rect(m, glass, 0, g.L, y, q.y1, 0)
        for x in [i * (g.L - post) / side_lights for i in range(side_lights + 1)]:
            g.box(d, mat, x, x + post, y, q.y1, 0, .03, "flr" if e else "f")
        for yy, h in ((y, .12), (y + height, post), (q.y1 - post, post)):
            g.box(d, mat, post, g.L - post, yy, yy + h, 0, .026, "f" + ("t" if yy < 1 else "b") if e else "f")
    if slab:
        canopy(m, w, q.u0 - over, q.u1 + over, q.y1, depth + over, slab, slab_mat, small=small, effort=e)
        lamp_grid(d, front, q.u0, q.u1, .04, over - .08, q.y1 - .002, lamps, ctx=ctx, effort=e, r=min(.08, over * .3)) if lamps and e and over > .15 else None
    return front, q


def overhead_door(m, w, r, kind="slats", mat="kit_grey", trim_mat="kit_steel", lift=0.0, panels=0, lites=0, lite_row=None, slat=0.1, hood=0.36,
                  guides=0.08, handle=True, key=True, glass="glass_dark", dark="kit_dark", effort=None):
    """A big door that goes up, filling the opening r. kind: "slats" (a roller shutter of slats
    `slat` high), "sectional" (panels hinged on each other: `panels` of them, default every 0.55 m, with
    `lites` windows in the row lite_row, counted from the bottom) or "grille" (an open rolling grille
    before the dark). lift: how far it stands open: its foot is then so high over a dark opening.
    hood: height of the box it rolls into (0: none; sectional doors have none). guides: width of its
    side channels. handle, key: two lift handles with a slide bolt, a key switch beside it.
    3.0 x 3.0 m: slats 166 / 84 / 20 triangles; sectional 226 / 46 / 26, grille 122 / 62 / 18."""
    e = _eff(effort, r.y0 + max(0, r.h - 4.5))
    hood = 0 if kind == "sectional" else hood
    q = Rect(r.u0 + guides, r.u1 - guides, r.y0 + lift, r.y1 - (hood * .8 if hood else .05))
    o = .035
    if lift:
        w.rect(m, dark, r.u0, r.u1, r.y0, q.y0, .004)
    for a, b in ((r.u0, q.u0), (q.u1, r.u1)):
        w.box(m, trim_mat, a, b, r.y0, r.y1 - (hood or 0), 0, o + .045, "flr" if e else "f")
    if hood:
        d = .3
        prof = [(0, r.y1 - hood), (d - .04, r.y1 - hood), (d, r.y1 - hood + .06), (d, r.y1 - .05), (d - .07, r.y1), (0, r.y1)] if e else [(0, r.y1 - hood),
                (d, r.y1 - hood), (d, r.y1), (0, r.y1)]
        w.bracket(m, trim_mat, prof, r.u0 - .03, r.u1 + .03, caps=e > 0)
    else:
        w.box(m, trim_mat, r.u0, r.u1, r.y1 - .05, r.y1, 0, o + .045, "fb" if e else "f")
    foot = q.y0 + .1
    if kind == "grille":
        w.rect(m, dark, q.u0, q.u1, q.y0, q.y1, .004)
        n = max(1, round((q.y1 - foot) / (.12 if e == 2 else .24 if e else .6)))
        for i in range(1, n):
            yy = foot + (q.y1 - foot) * i / n
            w.rect(m, mat, q.u0, q.u1, yy - .008, yy + .008, o)
        k = max(1, round(q.w / (.3 if e == 2 else .6)))
        for i in range(1, k) if e else ():
            x = q.u0 + q.w * i / k
            w.rect(m, mat, x - .01, x + .01, foot, q.y1, o + .004)
    elif kind == "slats":
        n = max(2, round((q.y1 - foot) / (slat * (1 if e == 2 else 2))))
        h, d = (q.y1 - foot) / n, .02
        if e == 0:
            w.rect(m, mat, q.u0, q.u1, foot, q.y1, o)
            joints(m, w, (), [foot + (q.y1 - foot) * i / 5 for i in range(1, 5)], q.u0, q.u1, mat="kit_soot", width=.03, o=o + .004)
        for i in range(n) if e else ():                       # a curl: out at the foot, back at the top
            y0 = foot + h * i
            pr = [(o, y0), (o + d, y0 + .22 * h), (o, y0 + h)] if y0 < LOW else [(o + .004, y0), (o + d, y0 + .3 * h), (o + .004, y0 + h)]
            w.bracket(m, mat, pr, q.u0, q.u1, caps=False)
    else:
        n = panels or max(3, round((q.y1 - q.y0) / .55))
        h = (q.y1 - q.y0) / n
        lite_row = min(n - 1, 2) if lite_row is None else lite_row
        for i in range(n):
            y0, y1 = q.y0 + h * i, q.y0 + h * (i + 1)
            if e:
                w.bracket(m, mat, [(o - .012, y0), (o, y0 + .012), (o, y1 - .012), (o - .012, y1)], q.u0, q.u1, caps=False)
            else:
                w.rect(m, mat, q.u0, q.u1, y0 + .015, y1 - .015, o)
                w.rect(m, "kit_soot", q.u0, q.u1, y1 - .015, y1 + .015, o - .004)
            k = lites if lites and i == lite_row else max(1, round(q.w / 1.0)) if e == 2 else 0
            for j in range(k):
                a = q.u0 + q.w * (j + .5) / k
                g = Rect(a - q.w / k * .39, a + q.w / k * .39, y0 + .14 * h + .03, y1 - .14 * h - .03)
                if lites and i == lite_row:
                    w.rect(m, glass, g.u0, g.u1, g.y0, g.y1, o + .004)
                    if e:
                        frame(m, w, trim_mat, g.grow(.025), g, o + .014, o, returns="i" if e == 2 else "")
                elif lites != -1:                             # a pressed panel
                    trim(m, w, around(g, "ring"), [(-.02, o - .004), (0, o + .002)], mat, closed=True)
                    w.rect(m, mat, g.u0 + .02, g.u1 - .02, g.y0 + .02, g.y1 - .02, o + .003)
    if kind != "sectional":
        w.box(m, trim_mat, q.u0, q.u1, q.y0, foot, 0 if lift else .01, o + .02, ("ft" if e else "f") + ("b" if lift and q.y0 > LOW else ""))
    if e == 2:
        w.box(m, "kit_seal", q.u0, q.u1, q.y0 - (.02 if lift > .02 else 0), q.y0 + .02, .01, o + .024, "ft")
        if handle:
            for x in (q.u0 + q.w * .3, q.u0 + q.w * .7):
                w.box(m, trim_mat, x - .07, x + .07, foot + .05, foot + .075, o + .01, o + .05, "flrt")
        if key:
            w.box(m, "kit_steel", r.u1 + .14, r.u1 + .23, r.y0 + 1.2, r.y0 + 1.33, 0, .05)
            w.rect(m, "kit_dark", r.u1 + .178, r.u1 + .192, r.y0 + 1.25, r.y0 + 1.275, .052)


def corner_guard(m, w, u, side=1, y=0.0, h=1.15, leg=0.1, o=0.0, back=0.06, mat="kit_steel", stripes=None):
    """The steel angle that saves a jamb from trucks: `leg` wide on the wall at u, turning round the
    corner toward side (1: the opening is to its right, -1: left), `back` deep. stripes: a second
    colour in slanting bands (kit_yellow). 8 triangles, striped 18."""
    a, b = (u - leg, u) if side > 0 else (u, u + leg)
    w.box(m, mat, a, b, y, y + h, o, o + .012, "flrt")
    if back and o > back:
        w.box(m, mat, a, b, y, y + h, o - back, o, "r" if side > 0 else "l")
    if stripes:
        n = 5
        for i in range(n):
            y0, k = y + h * i / n, h / n * .5
            w.face(m, stripes, [(a, y0, o + .015), (b, y0 + k * .6, o + .015), (b, y0 + k * 1.4, o + .015), (a, y0 + k * .8, o + .015)])


def dock(m, w, u0, u1, y=1.15, out=0.28, mat="trim_concrete", bumpers=2, seal=0.0, door=None, lamp=True, leveller=True, effort=None):
    """A loading dock's edge between u0 and u1: a concrete lip `out` proud with a steel nosing at
    the height y, rubber bumpers under it, the steel leveller plate. seal: width of the black foam
    seal round the door (door: its Rect, or 2.4 x 2.6 over the lip). lamp: the dock light on its
    arm. 140 / 124 / 18 triangles; the overhead_door() stands on w at y."""
    e = _eff(effort, 0)
    w.box(m, mat, u0, u1, 0, y, 0, out, "flrt" if e else "ft")
    w.box(m, "kit_steel", u0 - .005, u1 + .005, y - .12, y + .006, out - .1, out + .012, "flrt" if e else "ft")
    c = (u0 + u1) / 2
    r = door or Rect(c - 1.2, c + 1.2, y, y + 2.6)
    for k in range(bumpers):
        x = r.u0 + .1 + (r.w - .2) * k / max(1, bumpers - 1)
        w.box(m, "kit_rubber", x - .14, x + .14, y - .52, y - .08, out, out + .11, "flrt" if e else "f")
        for yy in (y - .42, y - .18) if e == 2 else ():
            for s in (-.07, .07):
                w.rect(m, "kit_steel", x + s - .018, x + s + .018, yy - .018, yy + .018, out + .113)
    if leveller and e:
        t = Wall(w.a, w.b, tops=True)
        t.box(m, "kit_steel", r.u0 + .25, r.u1 - .25, y + .002, y + .02, .02, out - .02, "flrt")
    if seal:
        for q in (Rect(r.u0 - seal, r.u0, r.y0, r.y1 + seal), Rect(r.u1, r.u1 + seal, r.y0, r.y1 + seal), Rect(r.u0, r.u1, r.y1, r.y1 + seal)):
            w.box(m, "kit_seal", q.u0, q.u1, q.y0, q.y1, 0, .22, "flrb" if e else "f")
    if lamp and e:
        x = r.u1 + seal + .2
        w.box(m, "kit_steel", x - .05, x + .05, r.y1 - .4, r.y1 - .28, 0, .05)
        tube(m, w, [(x, r.y1 - .34, .05), (x, r.y1 - .34, .2), (x - .35, r.y1 - .34, .45)], flat_section(.025, .025), "kit_steel")
        lathe(m, w, (x - .35, r.y1 - .46, .45), [(.09, 0), (.09, .05), (.05, .18), (0, .2)], "kit_yellow", sides=6, back=True)
        lathe(m, w, (x - .35, r.y1 - .455, .45), [(0, 0), (.09, 0)], "kit_lamp", sides=6, back=True, caps=False)


def clearance_bar(m, w, u0, u1, y=2.13, o=0.4, r=0.05, mat="kit_yellow", stripe="kit_black", chains=0.35, mounts=True, effort=None):
    """The hanging height bar before a garage door, no lettering: a tube from u0 to u1 at height y, o
    in front of the wall, on two chains `chains` long from brackets (chains=0: fixed with angle
    irons), with dark bands. 156 / 124 / 44 triangles."""
    e = _eff(effort, y - 2)
    tube(m, w, [(u0, y, o), (u1, y, o)], round_section(r, (8, 6, 4)[2 - e]), mat)
    n = max(2, round((u1 - u0) / .5))
    for i in range(n) if stripe and e else ():
        a = u0 + (u1 - u0) * (i + .25) / n
        tube(m, w, [(a, y, o), (a + (u1 - u0) / n * .5, y, o)], round_section(r + .003, 8 if e == 2 else 6), stripe, caps=False)
    for x in (u0 + .3, u1 - .3) if mounts else ():
        if chains:
            tube(m, w, [(x, y + r * .8, o), (x, y + chains, o)], flat_section(.018, .018), "kit_steel", caps=False)
        w.box(m, "kit_steel", x - .025, x + .025, y + chains, y + chains + .05, 0, o + .03, "flrb")


def signal(m, w, u, y, mat="kit_black", lamps=("kit_signal_red", "kit_signal_green"), r=0.07, effort=None):
    """The stop-and-go lamps beside a garage ramp: a box with hooded round lenses, no lettering.
    70 / 70 / 18 triangles; glow() lights them."""
    e = _eff(effort, y - 2)
    h = len(lamps) * r * 2.9
    w.box(m, mat, u - r * 1.4, u + r * 1.4, y - h / 2, y + h / 2, 0, .1)
    for k, c in enumerate(lamps):
        yy = y + h / 2 - r * 1.45 - k * r * 2.9
        disc(m, w, u, yy, .103, r, c, 8 if e else 6)
        if e:
            p = [(u + r * 1.12 * math.cos(math.pi * i / 6), yy + r * 1.12 * math.sin(math.pi * i / 6), .1) for i in range(7)]
            for a, b in zip(p, p[1:]):
                q = [a, (a[0], a[1], .19), (b[0], b[1], .19), b]
                w.face(m, mat, q)
                w.face(m, mat, q[::-1])


def gate_arm(m, c, eu, y=0.0, length=3.0, up=False, mat="kit_yellow", arm="kit_white", stripe="kit_red", effort=None):
    """A parking gate: its cabinet on the plan point c and the arm reaching `length` along eu,
    striped, raised (up=True) or down. On the main or the detail tier with effort=0, the good one on
    close where nothing stands out more than 0.3 m from a wall. 86 / 74 / 22 triangles."""
    e = _eff(effort, y)
    w = at_point(c, eu, tops=True)
    w.box(m, mat, -.17, .17, y, y + 1.0, -.15, .15, "flrtk")
    if e:
        w.box(m, "kit_dark", -.19, .19, y + 1.0, y + 1.03, -.17, .17, "flrtk")
        w.rect(m, "kit_steel", -.11, .11, y + .2, y + .75, .153)
    d = (.12, 1.0) if up else (1.0, .02)
    k = math.hypot(*d)
    d = (d[0] / k, d[1] / k)
    P = lambda t: (.0 + d[0] * t, y + .88 + d[1] * t, .19)
    tube(m, w, [P(-.35), P(length)], flat_section(.04, .1), arm)
    n = max(2, round(length / .6))
    for i in range(n) if e else ():
        tube(m, w, [P(length * (i + .3) / n), P(length * (i + .8) / n)], flat_section(.044, .104), stripe, caps=False)
    if e == 2:
        w.box(m, "kit_dark", -.42, -.3, y + .8, y + .96, .13, .25, "flrtkb")


def ticket_post(m, c, eu, y=0.0, mat="kit_grey", island=1.6, effort=None):
    """A ticket or card post on its kerbed island, the driver's side along +o of eu: hooded head,
    screen, slot and button. island: its length (0: none). 40 / 40 / 34 triangles."""
    e = _eff(effort, y)
    w = at_point(c, eu, tops=True)
    if island:
        w.box(m, "kit_yellow", -island / 2, island / 2, y, y + .13, -.25, .25, "flrtk")
        w.box(m, "trim_concrete", -island / 2 + .05, island / 2 - .05, y, y + .134, -.2, .2, "t")
        y += .13
    w.box(m, mat, -.09, .09, y, y + .85, -.09, .09, "flrk")
    w.bracket(m, mat, [(-.13, y + .85), (.13, y + .85), (.13, y + .95), (.05, y + 1.3), (-.13, y + 1.35), (-.13, y + .85)], -.15, .15)
    if e:
        face_ = lambda a, b, t0, t1, mt: w.face(m, mt, [(a, y + .95 + .35 * t0, .134 - .08 * t0), (b, y + .95 + .35 * t0, .134 - .08 * t0),
                (b, y + .95 + .35 * t1, .134 - .08 * t1), (a, y + .95 + .35 * t1, .134 - .08 * t1)])
        face_(-.1, .1, .5, .9, "kit_dark")
        face_(-.1, .02, .22, .3, "kit_dark")
        face_(.05, .09, .18, .34, "kit_signal_green")


def garage_bay(m, w, r, guard=True, cables=5, dark="kit_dark", mat="kit_steel", curb=0.0, light=True, ctx=None, effort=None):
    """An open bay of a parking deck: the dark inside, with the ceiling's shade and a strip light
    seen in it, wire cables between two end plates in front (guard). On a painted or a plain wall
    it stands 4 mm out; in a cut() hole give w.out(-depth) of the recess. curb: height of a concrete
    upstand at its foot. ctx lights the strip at night. 34 / 24 / 12 triangles."""
    e = _eff(effort, r.y0)
    w.rect(m, dark, r.u0, r.u1, r.y0, r.y1, .004)
    if e:                                                     # the ceiling, running back into the dark
        w.face(m, "kit_soot", [(r.u0 + .16 * r.w, r.y1 - .17 * r.h, .006), (r.u1 - .16 * r.w, r.y1 - .17 * r.h, .006), (r.u1, r.y1, .006), (r.u0, r.y1, .006)])
    if light:
        c, y = r.u, r.y1 - .13 * r.h
        q = [(c - r.w * .2, y, .008), (c + r.w * .2, y, .008), (c + r.w * .17, y + .05, .008), (c - r.w * .17, y + .05, .008)]
        w.face(m, "kit_lamp", q)
        if ctx is not None:
            glow(ctx, w, Rect(c - r.w * .19, c + r.w * .19, y, y + .05), .012, "lit_neutral", 16.0, 31.0)
    if curb:
        w.box(m, "trim_concrete", r.u0, r.u1, r.y0, r.y0 + curb, 0, .06, "f" + ("t" if r.y0 < TOP else ""))
    if guard:
        y0, h = r.y0 + curb + .12, min(1.0, r.h * .75) - .12
        for i in range(cables if e else 2):
            y = y0 + h * i / (cables - 1 if e else 1)
            if e == 2:
                tube(m, w, [(r.u0, y, .05), (r.u1, y, .05)], [(.007, -.004), (0, .008), (-.007, -.004)], mat, caps=False, skip_back=True)
            else:
                w.rect(m, mat, r.u0, r.u1, y - .008, y + .008, .05)
        for x in (r.u0, r.u1 - .09) if e else ():
            w.box(m, mat, x, x + .09, y0 - .05, y0 + h + .05, 0, .058, "flr" if e == 2 else "f")


def bollard(m, c, y=0.0, h=1.0, r=0.09, mat="kit_yellow", band=None, sides=8, effort=None):
    """A steel bollard with a domed cap on the plan point c. band: colour of a reflective ring near
    its top. It is collided with: the main mesh, effort 0 or 1. 56 / 56 / 18 triangles."""
    e = _eff(effort, y)
    n = (sides, 8, 6)[2 - e]
    w = at_point(c)
    lathe(m, w, (0, y, 0), [(r, 0), (r, h - .6 * r), (r * .72, h - .18 * r), (0, h)] if e else [(r, 0), (r, h - .4 * r), (0, h)], mat, sides=n, back=True)
    if band and e:
        lathe(m, w, (0, y + h - .28, 0), [(r + .003, 0), (r + .003, .12)], band, sides=n, back=True, caps=False)


def bike_hoop(m, c, eu=(1.0, 0.0), y=0.0, width=0.75, h=0.85, r=0.025, mat="kit_steel", effort=None):
    """A bicycle hoop of bent tube on the plan point c, standing along eu, with its foot plates.
    Main mesh (it is collided with). 150 / 74 / 38 triangles."""
    e = _eff(effort, y)
    w = at_point(c, eu, tops=True)
    a, n = width / 2, (4, 2, 1)[2 - e]
    q = .28 * width
    corner = lambda s: [(s * (a - q + q * math.cos(math.pi / 2 * i / n)), y + h - q + q * math.sin(math.pi / 2 * i / n), 0) for i in range(n + 1)]
    tube(m, w, [(a, y, 0)] + corner(1) + corner(-1)[::-1] + [(-a, y, 0)], round_section(r, 6 if e == 2 else 4), mat, caps=False)
    for s in (-1, 1) if e else ():
        w.box(m, mat, s * a - .06, s * a + .06, y, y + .01, -.06, .06, "flrtk")


# ---- canopies and soffits ----------------------------------------------------------------------
# A canopy's slab is something you see from across the street: its box goes on the detail or the main
# mesh (it is over head height, so it stops nobody), what is under and on it on the close one.

def _under_face(m, w, mat, u0, u1, o0, o1, y):
    w.face(m, mat, [(u0, y, o0), (u1, y, o0), (u1, y, o1), (u0, y, o1)])


def downlight(m, w, u, o, y, r=0.09, rim="kit_alum", lens="kit_lamp", sides=8, ctx=None, on=16.3, off=30.5, effort=None):
    """A round lamp let into a soffit at the height y, o out from the wall: bevelled rim and lens
    (22 / 22 / 4 triangles). ctx: lights it at night with a level lit quad under the lens."""
    e = _eff(effort, y - 2)
    n = sides if e else 6
    q = [(r * math.cos(2 * math.pi * (k + .5) / n), r * math.sin(2 * math.pi * (k + .5) / n)) for k in range(n)]
    w.face(m, lens, [(u + a * .72, y - .012, o + b * .72) for a, b in q])
    if e:
        for (a, b), (c, d) in zip(q, q[1:] + q[:1]):
            w.face(m, rim, [(u + a, y - .002, o + b), (u + c, y - .002, o + d), (u + c * .7, y - .014, o + d * .7), (u + a * .7, y - .014, o + b * .7)])
    if ctx is not None and ctx.lit is not None:
        s = r * .8
        ctx.lit.face("lit_warm", [w.P(u - s, y - .02, o - s), w.P(u + s, y - .02, o - s), w.P(u + s, y - .02, o + s), w.P(u - s, y - .02, o + s)], [(on, off)] * 4)


def lamp_grid(m, w, u0, u1, o0, o1, y, cols=4, rows=1, ctx=None, effort=None, **kw):
    """cols x rows downlight()s evenly over a soffit (kw: r, rim, lens, sides)."""
    for i in range(cols):
        for j in range(rows):
            downlight(m, w, u0 + (u1 - u0) * (i + .5) / cols, o0 + (o1 - o0) * (j + .5) / rows, y, ctx=ctx, effort=effort, **kw)


def canopy(m, w, u0, u1, y, depth=1.5, thick=0.2, mat="trim_concrete", edge=None, seams=1.5, soffit=None, lines=1.3, lamps=0, rods=0, rise=1.1,
           rod_mat="kit_steel", signs=0, flash=True, ctx=None, small=None, effort=None):
    """A flat entrance canopy, its underside at the height y, `depth` out from the wall: slab, a metal
    edge (edge: its material; None: bare concrete with a drip groove) with a seam every `seams`
    metres, joints across the soffit every `lines`, flashing where it meets the wall. lamps: number
    of downlights along it (or (cols, rows)); rods: number of tie rods up to the wall, `rise` higher,
    with plates and clevises. signs: blank marquee panels along the front. ctx lights the lamps.
    small: another mesh for all but the slab itself (over 1.2 m deep the slab belongs on the main
    mesh, or check_closeup.py finds the rest too far out). 3 x 1.5 m with 3 lamps and 2 rods 184 / 144 / 20 triangles."""
    e = _eff(effort, y - 2.4)
    s = small or m
    top = "t" if w.tops or y + thick < TOP else ""
    k = .012 if edge else 0
    w.box(m, mat, u0, u1, y, y + thick, 0, depth, "flrb" + top)
    if edge and e:                                            # a folded metal edge with its drip and its lip
        line = w.returns(u0, u1, depth)
        sweep(s, line, [(-.03, -.012), (k, -.012), (k, thick + .03), (-.02, thick + .03)] if e == 2 else [(k, 0), (k, thick + .03)], edge, y, ends=False, tops=w.tops)
        for g, at in ((w.out(depth), None), (Wall(w.at(u0), w.at(u0, depth)), 0), (Wall(w.at(u1, depth), w.at(u1)), 0)) if seams and e == 2 else ():
            a, b = (u0, u1) if at is None else (0, depth)
            n = max(1, round((b - a) / seams))
            joints(s, g, [a + (b - a) * i / n for i in range(1, n)], y0=y - .012, y1=y + thick + .03, mat="kit_soot", width=.006, o=k + .003)
    elif e == 2:                                              # the drip groove, a hand behind the edge
        a, b, t, z = u0 + .05, u1 - .05, .02, y - .002
        for q in ((a, b, depth - .07, depth - .05), (a, a + t, 0, depth - .07), (b - t, b, 0, depth - .07)):
            _under_face(s, w, "kit_soot", *q, z)
    if soffit and e:
        _under_face(s, w, soffit, u0 + .09, u1 - .09, .02, depth - .09, y - .003)
    if lines and e == 2:
        n = max(1, round((u1 - u0) / lines))
        for i in range(1, n):
            x = u0 + (u1 - u0) * i / n
            _under_face(s, w, "kit_soot", x - .005, x + .005, 0, depth - .1, y - .005)
    if flash and e == 2 and (w.tops or y + thick < 4):
        w.box(s, "kit_lead", u0, u1, y + thick, y + thick + .1, 0, .014, "flr")
    cols, rows = lamps if isinstance(lamps, tuple) else (lamps, 1)
    if cols and e:
        lamp_grid(s, w, u0 + .1, u1 - .1, .1, depth - .1, y - (.003 if soffit else 0), cols, rows, ctx, e)
    for i in range(rods) if e or not small else ():
        x = u0 + .25 + (u1 - u0 - .5) * i / max(1, rods - 1)
        a, b = (x, y + thick + rise, .03), (x, y + thick + .03, depth - .22)
        tube(s, w, [a, b], round_section(.014, 6 if e == 2 else 3), rod_mat, caps=False)
        if e:
            lathe(s, w, (x, a[1], 0), [(.075, 0), (.065, .02), (0, .03)], rod_mat, axis="o", sides=8 if e == 2 else 6)
            w.box(s, rod_mat, x - .02, x + .02, y + thick, y + thick + .07, depth - .27, depth - .17, "flrk")
    if signs:
        g = w.out(depth + k)
        n, a = signs, .06
        for i in range(n):
            q = Rect(u0 + (u1 - u0) * i / n + a, u0 + (u1 - u0) * (i + 1) / n - a, y + .05, y + thick - .05)
            g.rect(s, "kit_plate", q.u0, q.u1, q.y0, q.y1, .006)
            if e:
                frame(s, g, edge or "kit_bronze", q.grow(.03), q, .02, 0, returns="io" if e == 2 else "")


def glass_canopy(m, w, u0, u1, y, depth=1.5, fall=0.08, ribs=4, mat="kit_steel", glass="glass_rail", rods=True, rise=1.0, posts=0, panes_=None, effort=None):
    """A light glass canopy, the front edge at the height y and the glass falling `fall` toward the
    wall (negative: outward): tapering steel ribs from the wall, the panes on them with open joints,
    a tie rod to every other rib's tip, or `posts` round columns under the front instead. panes_:
    panes between two ribs from back to front. 4 x 1.5 m on 4 ribs 270 / 206 / 94 triangles."""
    e = _eff(effort, y - 2.4)
    up = lambda o: y - fall * (1 - o / depth)
    xs = [u0 + .12 + (u1 - u0 - .24) * i / (ribs - 1) for i in range(ribs)]
    t = .012
    for x in xs:
        w.bracket(m, mat, [(0, up(0) - .2), (.02, up(0) - .2), (depth - .05, up(depth) - .07), (depth - .05, up(depth) - .01), (0, up(0) - .01)], x - t, x + t)
        if e:
            w.box(m, mat, x - .06, x + .06, up(0) - .26, up(0) + .04, 0, .015, "flrb" if e == 2 else "f")
    n = panes_ or max(1, round(depth / 1.6))
    cuts = [u0] + xs[1:-1] + [u1]
    for a, b in zip(cuts, cuts[1:]):
        for j in range(n):
            o0, o1 = .03 + (depth - .03) * j / n + (.005 if j else 0), .03 + (depth - .03) * (j + 1) / n - .005
            q = [(a + .005, up(o0), o0), (b - .005, up(o0), o0), (b - .005, up(o1), o1), (a + .005, up(o1), o1)]
            w.face(m, glass, q)
            w.face(m, glass, [(p[0], p[1] + .016, p[2]) for p in q[::-1]])
            if j == n - 1:
                w.face(m, "glass_teal" if "glass_teal" in G.PLAIN else mat, [q[3], q[2], (q[2][0], q[2][1] + .016, q[2][2]), (q[3][0], q[3][1] + .016, q[3][2])])
    for x, sg in ((u0 + .005, -1), (u1 - .005, 1)):
        q = [(x, up(.03), .03), (x, up(depth), depth - .005), (x, up(depth) + .016, depth - .005), (x, up(.03) + .016, .03)]
        w.face(m, mat, q if sg < 0 else q[::-1])
    if e == 2:                                                # the patch bolts that hold the panes
        for x in xs:
            for o in (.12 * depth, .85 * depth):
                _under_face(m, w, mat, x - .05, x + .05, o - .025, o + .025, up(o) - .004)
    for x in xs[::2] if rods and ribs % 2 else xs if rods else ():
        a, b = (x, up(0) + rise, .03), (x, up(depth) + .03, depth - .2)
        tube(m, w, [a, b], round_section(.011, 6 if e == 2 else 3), mat, caps=False)
        if e:
            lathe(m, w, (x, a[1], 0), [(.06, 0), (.05, .018), (0, .026)], mat, axis="o", sides=6)
            w.box(m, mat, x - .014, x + .014, up(depth) - .01, up(depth) + .06, depth - .24, depth - .16, "flrk")
    for i in range(posts):
        x = u0 + .2 + (u1 - u0 - .4) * i / max(1, posts - 1)
        lathe(m, w, (x, 0, depth - .2), [(.09, 0), (.09, .02), (.045, .03), (.045, up(depth) - .08)] if e else [(.045, 0), (.045, up(depth) - .08)], mat,
                sides=8 if e else 6, back=True, caps=False)


def slat_soffit(m, w, area, y, pitch=0.15, width=0.05, deep=0.09, mat="kit_oak", dark="kit_dark", along_="u", split=7.2, ends=False, effort=None):
    """A soffit of slats with dark gaps between them. area: its outline in (u, o) metres on w, convex
    or not, or (u0, u1, o0, o1); y: the underside of the slats. The slats run along the wall
    (along_="u") or out from it ("o"), cut every `split` metres with staggered joints; the ground
    above them is one dark plane with a dark lip round its edge (so nobody sees the back of a fascia
    through the gaps). ends=True: close the slats' two ends instead, where no fascia hides them (4 more
    a slat). 6 triangles a slat (2 below effort 2): 3 x 1.5 m 68 / 28 / 28."""
    e = _eff(effort, y - 2.4)
    if not isinstance(area[0], (tuple, list)):
        a, b, c, d = area
        area = [(a, c), (b, c), (b, d), (a, d)]
    pts = _ccw([(u, o) for u, o in area])
    _cap(m, dark, lambda p: w.P(p[0], y + deep, p[1]), pts)
    for (u0, o0), (u1, o1) in zip(pts, pts[1:] + pts[:1]) if not ends else ():
        if max(o0, o1) > .02:                                 # the lip, facing in; the wall closes its own side
            k = .002 / math.hypot(u1 - u0, o1 - o0)
            a, b = -(o1 - o0) * k, (u1 - u0) * k
            w.face(m, dark, [(u0 + a, y + .004, o0 + b), (u1 + a, y + .004, o1 + b), (u1 + a, y + deep, o1 + b), (u0 + a, y + deep, o0 + b)])
    s = 0 if along_ == "u" else 1
    q = [(p[s], p[1 - s]) for p in pts]                       # (along, across)
    lo, hi = min(b for _, b in q), max(b for _, b in q)
    n = max(1, round((hi - lo) / pitch))
    for i in range(n):
        c = lo + (hi - lo) * (i + .5) / n
        hits = sorted(a0 + (a1 - a0) * (c - b0) / (b1 - b0) for (a0, b0), (a1, b1) in zip(q, q[1:] + q[:1]) if (b0 <= c < b1) or (b1 <= c < b0))
        for a, b in zip(hits[::2], hits[1::2]):
            cuts, x = [a], a + split * (.5 if i % 2 else 1)
            while x < b - .4:
                cuts.append(x)
                x += split
            cuts.append(b)
            for g, h in zip(cuts, cuts[1:]):
                h -= .006 if h < b else 0
                c0, c1 = c - width / 2, c + width / 2
                R = (lambda a_, b_, yy: (a_, yy, b_)) if s == 0 else (lambda a_, b_, yy: (b_, yy, a_))
                f = [R(g, c0, y), R(h, c0, y), R(h, c1, y), R(g, c1, y)]
                w.face(m, mat, f if s == 0 else f[::-1])
                if e == 2:
                    for cc, sg in ((c0, -1), (c1, 1)):
                        f = [R(g, cc, y), R(g, cc, y + deep), R(h, cc, y + deep), R(h, cc, y)]
                        w.face(m, mat, f[::-1] if (sg > 0) == (s == 0) else f)
                    for z, sg in ((g, -1), (h, 1)) if ends else ():
                        f = [R(z, c0, y), R(z, c1, y), R(z, c1, y + deep), R(z, c0, y + deep)]
                        w.face(m, mat, f if (sg < 0) == (s == 0) else f[::-1])


# ---- masonry courses, panels, metal skins ----------------------------------------------------

def moulding(m, line, profile, y, mat="trim_stone", every=1.5, out=0.0, joint="kit_mortar", width=0.008, ends=True, closed=False, effort=None):
    """A sweep() in stones: the moulding `profile` along `line` with a joint every so many metres that
    follows its outline (2 triangles for every facet you can see it on). For belts, precast bands,
    hoods, base courses: band_profile(), string_profile(), sill_profile() ..., one of 18 / 18 / 14 triangles
    for a belt of 3 m."""
    e = _eff(effort, y)
    mat = laid(mat)
    sweep(m, line, profile, mat, y, out, ends, closed)
    if not every or not e:
        return
    pts = plan_line(line)
    pts = pts + pts[:1] if closed else pts
    hid = at_point((0, 0))._hid
    for w, u in spaced(pts, every, 0, out, centred=False):
        if u < .03 or u > w.L - .03:
            continue
        for (o0, y0), (o1, y1) in zip(profile, profile[1:]):
            L = math.hypot(o1 - o0, y1 - y0)
            ny, no = -(o1 - o0) / (L or 1), (y1 - y0) / (L or 1)
            if L < .012 or no < .1 or hid(ny, no, y + y0):
                continue
            k = .003
            w.face(m, joint, [(u - width / 2, y + y0 + ny * k, o0 + no * k), (u + width / 2, y + y0 + ny * k, o0 + no * k),
                    (u + width / 2, y + y1 + ny * k, o1 + no * k), (u - width / 2, y + y1 + ny * k, o1 + no * k)])


def ashlar(m, w, u0, u1, y0, y1, course=0.5, block=1.2, gaps=(), joint="kit_mortar", width=0.01, o=0.004, returns=0.0, shift=0.0, effort=None):
    """The joints of large stones or precast panels drawn on a plain wall: courses `course` high,
    upright joints about every `block` metres, staggered from course to course, both stopping at
    `gaps` (Rects: windows, doors). returns: depth of a pier's two sides that the level joints run
    round onto (give the pier's front as w and u0..u1 as its edges). course may be a list of joint
    heights. 2 triangles a piece: 3 x 3 m 38 / 38 / 22."""
    e = _eff(effort, y0)
    if isinstance(course, (list, tuple)):
        ys = [y for y in course if y0 < y < y1]
    else:
        n = max(1, round((y1 - y0) / course))
        ys = [y0 + (y1 - y0) * i / n for i in range(1, n)]
    h = width / 2
    for y in ys:
        for a, b in w.spans([(r.u0, r.u1) for r in gaps if r.y0 - h < y < r.y1 + h], u0, u1):
            w.rect(m, joint, a, b, y - h, y + h, o)
        for s, at in ((-1, u0), (1, u1)) if returns else ():
            P = [(at, y - h, o - returns), (at, y - h, o), (at, y + h, o), (at, y + h, o - returns)]
            P = [(u + s * .003, yy, oo) for u, yy, oo in P]
            w.face(m, joint, P if s < 0 else P[::-1])
    if not e or not block:
        return
    n = max(1, round((u1 - u0) / block))
    b = (u1 - u0) / n
    for k, (a, c) in enumerate(zip([y0] + ys, ys + [y1])):
        x = u0 + b * ((.5 if k % 2 else 1.0) + shift % 1)
        while x < u1 - .05:
            for p, q in w.spans([(r.y0, r.y1) for r in gaps if r.u0 - h < x < r.u1 + h], a, c):
                w.rect(m, joint, x - h, x + h, p + (h if p == a and k else 0), q - (h if q == c and c != y1 else 0), o)
            x += b


def relief_joint(m, line, y, mat="kit_dark", drip="kit_lead", h=0.02, out=0.0, effort=None):
    """The soft joint at a floor of a modern brick wall (a shelf angle): a dark slot with a metal drip
    under it (6 / 2 / 2 triangles a wall, however long). Upright expansion joints: joints()."""
    e = _eff(effort, y)
    sweep(m, line, [(.004, 0), (.004, h)], mat, y, out, ends=False)
    if e:
        sweep(m, line, [(0, -.004), (.018, -.016), (.02, -.012), (.004, 0)] if e == 2 else [(0, -.004), (.018, -.016)], drip, y, out, ends=False)


def pier(m, w, u, y0=0.0, y1=4.0, width=0.7, d=0.25, mat="trim_stone", chamfer=0.02, plinth=0.0, course=0.0, block=0.0, cap=False, joint="kit_mortar", effort=None):
    """A stone or precast pier standing `d` proud between windows, its edges chamfered: with plinth, a
    base so high; course: height of its stones, the joints running round onto its sides; cap: a plain
    projecting block at its head. Up to 0.3 m deep. 4 m high, plinth and courses 58 / 54 / 18 triangles."""
    e = _eff(effort, y0)
    a, b, c = u - width / 2, u + width / 2, chamfer if e == 2 else 0
    mat = laid(mat) if course else mat
    y = y0
    if plinth:
        x = .03
        w.plan(m, mat, [(a - x, 0), (a - x, d + x), (b + x, d + x), (b + x, 0)], y0, y0 + plinth - x, False, False)
        P = [(a - x, 0), (a - x, d + x), (b + x, d + x), (b + x, 0)]
        Q = [(a, 0), (a, d), (b, d), (b, 0)]
        for i in range(3):
            w.face(m, mat, [(P[i][0], y0 + plinth - x, P[i][1]), (P[i + 1][0], y0 + plinth - x, P[i + 1][1]), (Q[i + 1][0], y0 + plinth, Q[i + 1][1]), (Q[i][0], y0 + plinth, Q[i][1])])
        y = y0 + plinth
    top = y1 - (.12 if cap else 0)
    w.plan(m, mat, [(a, 0), (a, d - c), (a + c, d), (b - c, d), (b, d - c), (b, 0)] if c else [(a, 0), (a, d), (b, d), (b, 0)], y, top)
    if cap:
        w.box(m, mat, a - .04, b + .04, top, y1, 0, d + .04)
    if course and e:
        ashlar(m, w, a, b, y, top, course, block, (), joint, .008, d + .003, d, effort=e)


def gable_coping(m, w, path, width=0.3, h=0.15, over=0.04, mat="trim_stone", o=0.0, every=0.0, kneelers=True, joint="kit_mortar", effort=None):
    """A coping up and over a gable wall: raked, stepped or curved. path: (u, y) points along the top
    of the wall, from its right end to its left one; the stones are h thick, `over` proud of the wall,
    and `width` deep from there to the back. kneelers: a square block at each foot. every: joints.
    Drawn from both sides, since a gable stands against the sky. A 6 m gable 56 / 52 / 44 triangles."""
    e, mat = _eff(effort, min(y for _, y in path)), laid(mat)
    t = Wall(w.a, w.b, tops=True)
    f, b = over, over - width
    c = min(.02, h * .2) if e == 2 else 0
    prof = [(0, 0), (0, f), (h - c, f), (h, f - c), (h, b), (0, b)] if c else [(0, 0), (0, f), (h, f), (h, b), (0, b)]
    trim(m, t, path, prof, mat, o=o, ends=False)
    n = len(path)
    mit = _mitres(path, False)
    for i, s in ((0, 1), (n - 1, -1)):
        q = [(path[i][0] + mit[i][0] * r, path[i][1] + mit[i][1] * r, o + oo) for r, oo in ((0, b), (0, f), (h, f), (h, b))]
        t.face(m, mat, q[::-1] if s > 0 else q)
    for i in (0, n - 1) if kneelers else ():
        u, y = path[i]
        s = 1 if i == 0 else -1
        a, b_ = sorted((u - s * .02, u + s * .26))
        t.box(m, mat, a - (.0 if s > 0 else .02), b_ + (.02 if s > 0 else .0), y - .22, y + h * .5, o + b - .01, o + f + .015, "flrtbk")
    if every and e:
        for (ua, ya), (ub, yb) in zip(path, path[1:]):
            L = math.dist((ua, ya), (ub, yb))
            d, r = ((ub - ua) / L, (yb - ya) / L), ((yb - ya) / L, -(ub - ua) / L)
            for k in range(1, max(1, round(L / every))):
                s = L * k / max(1, round(L / every))
                q = [(ua + d[0] * (s + z) + r[0] * rr, ya + d[1] * (s + z) + r[1] * rr, o + f + .003) for z, rr in ((-.004, .01), (-.004, h - .02), (.004, h - .02), (.004, .01))]
                w.face(m, joint, q)


def cornice_end(m, w, u, profile, y, side=1, mat="trim_stone", cap="kit_lead", plate=0.02, out=0.0, effort=None):
    """Closes a cornice cut off at a party wall or a gap between houses: a plate `plate` thick with
    the cornice's own outline (the profile given to sweep()) and a lead cover on its slope.
    u: where the cornice ends, side: which way its open end looks (1 right, -1 left). 76 / 76 / 72 triangles."""
    e = _eff(effort, y)
    prof = [(o + out + (.012 if o > .01 else 0), yy + y) for o, yy in profile]
    prof = [(0.0, prof[0][1] - .01)] + prof + [(0.0, prof[-1][1] + .01)] if e else prof
    a, b = sorted((u, u + side * plate))
    w.bracket(m, laid(mat), prof, a, b)
    if cap and e:
        top = max(prof, key=lambda p: (round(p[1], 3), p[0]))
        t = Wall(w.a, w.b, tops=True)
        t.face(m, cap, [(a - .05, top[1] + .006, top[0] + .01), (b + .05, top[1] + .006, top[0] + .01), (b + .05, top[1] + .03, 0), (a - .05, top[1] + .03, 0)])


def bricked_up(m, w, r, mat="wall_brick", back=0.03, sill_mat="trim_stone", course=0.0, effort=None):
    """A window or door that was bricked up long ago: its opening filled with newer brick, seen as a
    shallow recess: the old edge as a raised border of shade, the sill left in place. r: the old
    opening (a painted window's Rect: its paint is covered). mat: the newer brick, a little off the
    wall's (G.plain_material). 28 / 16 / 12 triangles."""
    e, op = _eff(effort, r.y0), r.opening if r.fx < SASH else r.painted
    if r.storey:
        r.storey.hide(m, r, "over", over=.2)
        r.storey.hide(m, r, "under", under=.1)
    o = .012
    w.rect(m, mat, op.u0, op.u1, op.y0, op.y1, o)
    w.rect(m, "kit_soot", op.u0 - .004, op.u0 + .01, op.y0, op.y1, o + .002)
    w.rect(m, "kit_soot", op.u0, op.u1, op.y1 - .012, op.y1 + .002, o + .002)
    w.rect(m, "kit_mortar", op.u1 - .008, op.u1 + .002, op.y0, op.y1, o + .002)
    if course and e == 2:                                     # courses of its own: only on a plain wall
        n = max(1, round(op.h / course))
        joints(m, w, (), [op.y0 + op.h * i / n for i in range(1, n)], op.u0, op.u1, mat="kit_mortar", width=.009, o=o + .002)
    if sill_mat:
        sill(m, w, Rect(op.u0, op.u1, op.y0, op.y1), sill_mat, .1, .06, effort=e)


def corner_board(m, corner, y0, y1, width=0.12, d=0.025, mat="kit_white", effort=None):
    """A corner board on a wooden house or the metal trim on a panelled corner: two boards, mitred.
    corner: (point before, the corner, point after) in plan, as for quoins(). 8 / 8 / 4 triangles."""
    p, c, q = corner
    a, b = Wall(p, c), Wall(c, q)
    line = [a.at(a.L - width), c, b.at(width)]
    mit = _mitres(line, False)
    pts = [(P[0] + v[0] * d, P[1] + v[1] * d) for P, v in zip(line, mit)]
    for i in (0, 1):
        Wall(pts[i], pts[i + 1]).rect(m, mat, 0, math.dist(pts[i], pts[i + 1]), y0, y1)
    if _eff(effort, y0):
        Wall(line[0], pts[0]).rect(m, mat, 0, d, y0, y1)
        Wall(pts[2], line[2]).rect(m, mat, 0, d, y0, y1)


def corrugated(m, w, r, mat="kit_steel", pitch=0.15, deep=0.03, flat=0.45, o=0.004, up=True, flash=True, effort=None):
    """Corrugated or ribbed metal sheet over the Rect r: trapezoid ribs `deep` proud every `pitch`
    metres (flat: share of the pitch that is the rib's face), upright, or lying (up=False). flash: a
    drip flashing at its foot and a cap strip at its head. 8 triangles a rib (effort 1: 4, every other
    rib wider; 0: a flat sheet with shadow lines): 2.4 x 2.4 m 148 / 84 / 10."""
    e = _eff(effort, r.y0)
    span = r.w if up else r.h
    n = max(1, round(span / (pitch * (1 if e == 2 else 2 if e else 4))))
    p = span / n
    if e == 0:
        w.rect(m, mat, r.u0, r.u1, r.y0, r.y1, o + deep)
        ks = [(k + .5) * p for k in range(n)]
        joints(m, w, [r.u0 + k for k in ks] if up else (), () if up else [r.y0 + k for k in ks], r.u0, r.u1, r.y0, r.y1, "kit_soot", p * .12, o + deep + .004)
    else:
        a, s = p * flat, p * (.12 if e == 2 else .0)
        pts = []
        for k in range(n):
            c = (k + .5) * p
            pts += [(c - a / 2 - s, o), (c - a / 2, o + deep), (c + a / 2, o + deep), (c + a / 2 + s, o)]
        pts = [(0, o)] + pts + [(span, o)]
        for (xa, oa), (xb, ob) in zip(pts, pts[1:]):
            if math.hypot(xb - xa, ob - oa) < 1e-3:
                continue
            if up:
                w.face(m, mat, [(r.u0 + xa, r.y0, oa), (r.u0 + xb, r.y0, ob), (r.u0 + xb, r.y1, ob), (r.u0 + xa, r.y1, oa)])
            elif not w._hid(-(ob - oa) / math.hypot(xb - xa, ob - oa), (xb - xa) / math.hypot(xb - xa, ob - oa), r.y0 + xa):
                w.face(m, mat, [(r.u0, r.y0 + xa, oa), (r.u1, r.y0 + xa, oa), (r.u1, r.y0 + xb, ob), (r.u0, r.y0 + xb, ob)])
    if flash and e:
        d = o + deep + .012
        sweep(m, w.part(r.u0, r.u1), [(0, -.02), (d + .02, -.045), (d, -.02), (d, .03)], mat, r.y0)
        w.box(m, mat, r.u0, r.u1, r.y1 - .04, r.y1 + .03, 0, d, "flr" + ("b" if r.y1 > LOW else "t"))


def seams(m, w, r, mat="copper", pitch=0.5, h=0.03, width=0.025, o=0.004, sheet=True, laps=0.0, top=0.0, effort=None):
    """Standing-seam metal over the Rect r, on a wall or, with w leaning (Wall.lean), on a roof's
    slope: narrow upright folds every `pitch`; laps: level overlaps every so many metres; sheet=False
    draws the folds alone, on metal that is there. top: how much narrower each side is at its head.
    52 / 30 / 14 triangles for 2.5 x 2 m."""
    e = _eff(effort, r.y0)
    P = lambda t: (r.u0 + (r.u1 - r.u0) * t, r.u0 + top + (r.u1 - r.u0 - 2 * top) * t)
    if sheet:
        w.shape(m, mat, [(r.u0, r.y0), (r.u1, r.y0), (r.u1 - top, r.y1), (r.u0 + top, r.y1)], o)
    n = max(1, round(r.w / pitch))
    for k in range(0, n + 1):
        a, b = P(k / n)
        s = width / 2
        a, b = min(max(a, r.u0 + s), r.u1 - s), min(max(b, r.u0 + s), r.u1 - s)
        if e == 0:
            w.face(m, "kit_soot", [(a - s, r.y0, o + .004), (a + s, r.y0, o + .004), (b + s, r.y1, o + .004), (b - s, r.y1, o + .004)])
            continue
        q = [(-s, o), (-s * .4, o + h), (s * .4, o + h), (s, o)] if e == 2 else [(-s, o), (0, o + h), (s, o)]
        for (x0, o0), (x1, o1) in zip(q, q[1:]):
            w.face(m, mat, [(a + x0, r.y0, o0), (a + x1, r.y0, o1), (b + x1, r.y1, o1), (b + x0, r.y1, o0)])
        if e == 2 and k < n:
            w.face(m, mat, [(a - s, r.y0, o), (a + s, r.y0, o), (a + s * .4, r.y0, o + h), (a - s * .4, r.y0, o + h)][::-1])
    for i in range(1, max(1, round(r.h / laps))) if laps and e else ():
        y = r.y0 + r.h * i / round(r.h / laps)
        t = (y - r.y0) / r.h
        w.box(m, mat, r.u0 + top * t, r.u1 - top * t, y - .012, y, o, o + .008, "fb" if y > LOW else "ft")


def cladding(m, w, r, cols=3, rows=2, gap=0.02, mat="kit_alum", dark="kit_dark", proud=0.05, gaps=(), bevel=0.0, stagger=False, effort=None):
    """Rainscreen panels with open joints: cols x rows flat panels over the Rect r, `gap` apart,
    `proud` in front of a dark ground so that the joints have depth. gaps: Rects of windows and doors
    (panels are cut to them; their edges get returns). cols, rows: numbers or lists of joint places in metres on
    the wall. stagger: every other row shifted by half. 3 x 2 panels 68 / 56 / 24 triangles."""
    e = _eff(effort, r.y0)
    us = [r.u0 + r.w * i / cols for i in range(cols + 1)] if isinstance(cols, int) else [r.u0] + [u for u in cols if r.u0 < u < r.u1] + [r.u1]
    ys = [r.y0 + r.h * i / rows for i in range(rows + 1)] if isinstance(rows, int) else [r.y0] + [y for y in rows if r.y0 < y < r.y1] + [r.y1]
    free = lambda q: [Rect(*s) for s in _around_gaps(q, gaps)]
    for s in free(r):
        w.rect(m, dark, s.u0, s.u1, s.y0, s.y1, .003)
    g = gap / 2
    for j, (a, b) in enumerate(zip(ys, ys[1:])):
        U = us
        if stagger and j % 2:
            U = [us[0]] + [(p + q) / 2 for p, q in zip(us, us[1:])] + [us[-1]]
        for p, q in zip(U, U[1:]):
            for s in free(Rect(p, q, a, b)):
                t = Rect(s.u0 + (g if s.u0 > r.u0 else 0), s.u1 - (g if s.u1 < r.u1 else 0), s.y0 + (g if s.y0 > r.y0 else 0), s.y1 - (g if s.y1 < r.y1 else 0))
                if t.w > .02 and t.h > .02:
                    w.box(m, mat, t.u0, t.u1, t.y0, t.y1, .003, proud, ("flr" + ("t" if t.y1 < TOP else "") + ("b" if t.y0 > LOW else "")) if e == 2 else "flr" if e else "f")


def _around_gaps(q, gaps):
    """The rectangle q without the gaps, as (u0, u1, y0, y1) pieces."""
    left = [(q.u0, q.u1, q.y0, q.y1)]
    for g in gaps:
        out = []
        for a, b, c, d in left:
            if g.u0 >= b or g.u1 <= a or g.y0 >= d or g.y1 <= c:
                out.append((a, b, c, d))
                continue
            lo, hi = max(c, g.y0), min(d, g.y1)
            out += [s for s in ((a, b, c, lo), (a, b, hi, d), (a, g.u0, lo, hi), (g.u1, b, lo, hi)) if s[1] - s[0] > 1e-3 and s[3] - s[2] > 1e-3]
        left = out
    return left


def lattice_panel(m, w, r, pitch=0.12, bar=0.02, kind="square", mat="trim_stone", dark="kit_dark", border=0.06, d=0.03, effort=None):
    """A pierced or grated panel: a grid of bars over a dark ground in a raised border: transoms over
    old shop doors, screens, gridded fascias. kind: "square" or "diamond". 80 / 32 / 20 triangles for 1.2 x 0.8 m."""
    e = _eff(effort, r.y0)
    q = r.grow(-border)
    w.rect(m, dark, q.u0, q.u1, q.y0, q.y1, .003)
    if border:
        trim(m, w, around(q, "ring"), [(0, .003), (0, d + .012), (border, d + .012), (border, 0)] if e else [(0, d), (border, d)], mat, closed=True)
    k = pitch * (1 if e == 2 else 2)
    if kind == "square":
        nu, ny = max(1, round(q.w / k)), max(1, round(q.h / k))
        for i in range(1, nu):
            x = q.u0 + q.w * i / nu
            w.box(m, mat, x - bar / 2, x + bar / 2, q.y0, q.y1, .003, d, "flr" if e == 2 else "f")
        for i in range(1, ny):
            y = q.y0 + q.h * i / ny
            w.rect(m, mat, q.u0, q.u1, y - bar / 2, y + bar / 2, d - .004)
        return
    n = max(1, round((q.w + q.h) / (k * 1.414)))
    step_ = (q.w + q.h) / n
    for s in (1, -1):
        for i in range(1, n):
            c = i * step_                                     # the line x + y = c, mirrored for s < 0
            a = (min(c, q.w), max(0.0, c - q.w))
            b = (max(0.0, c - q.h), min(c, q.h))
            if math.dist(a, b) < bar * 1.5:
                continue
            h = bar / 1.414
            pts = [(a[0] - h if a[1] == 0 else a[0], a[1] if a[1] == 0 else a[1] - h), (a[0] + h if a[1] == 0 and a[0] + h < q.w else a[0], a[1] if a[1] == 0 else a[1] + h),
                   (b[0] + h if b[1] == q.h else b[0], b[1] if b[1] == q.h else b[1] + h), (b[0] - h if b[1] == q.h and b[0] > h else b[0], b[1] if b[1] == q.h else b[1] - h)]
            pts = [(min(max(x, 0), q.w), min(max(y, 0), q.h)) for x, y in pts]
            pts = [(q.u0 + x if s > 0 else q.u1 - x, q.y0 + y) for x, y in pts]
            w.shape(m, mat, pts, d - (.004 if s < 0 else 0))


def ornament(m, w, u, y, size=0.5, kind="rosette", mat="trim_stone", d=0.05, petals=8, back=None, ratio=1.0, o=0.0, effort=None):
    """Blank carved ornament in low relief, centred on (u, y), `size` across and d proud. kind:
      "rosette"    a flower of `petals` round a button (8 petals)
      "roundel"    a moulded ring round a plain field   "boss"  a plain dome
      "oval"       an oval medallion with leaves round it, ratio = height / width
      "shield"     a blank shield on a scrolled ground  "cartouche"  the same, oval, with side scrolls
      "lozenge"    a raised diamond with bevelled edges "block"  a square block with a diamond on it
      "shell"      a scallop, its hinge at the bottom   "wave"   a running wave crest (1 repeat)
      "leaf"       a fan of leaves standing on (u, y), for anthemion bands
    Nothing legible on any of them: no arms, no letters. back: material of a sunk disc behind it.
    Triangles: ring and oval 130 to 154 / 42 / 26, shield and cartouche 128 / 48 / 10, rosette and
    shell 50 / 34 / 20, the others 10 to 50 / 22 / 12. Repeated along a frieze: effort 1."""
    e = _eff(effort, y)
    s = size / 2
    P = lambda a, r, oo, k=1.0: (u + r * math.cos(a), y + r * math.sin(a) * k, o + oo)

    def leaf(cu, cy, a, L, W, h):                             # a pointed leaf from (cu, cy) along a, ridged
        ca, sa = math.cos(a), math.sin(a)
        Q = lambda t, x, oo: (cu + ca * t * L - sa * x * W, cy + sa * t * L + ca * x * W, o + oo)
        base, l, r_, tip, ridge = Q(0, 0, h * .5), Q(.55, .5, .004), Q(.55, -.5, .004), Q(1, 0, h * .4), Q(.6, 0, h)
        if e == 2:
            for f in ((base, r_, ridge), (r_, tip, ridge), (tip, l, ridge), (l, base, ridge)):
                w.face(m, mat, f)
        else:
            w.face(m, mat, [Q(0, 0, h * .5), Q(.55, -.5, h * .5), Q(1, 0, h * .5), Q(.55, .5, h * .5)])

    def ring_(r0, r1, k=1.0, n=16, h=d):
        n = n if e == 2 else n * 5 // 8
        trim(m, w, circle(u, y, r0, n, r0 * k), [(0, o + .003), (.35 * (r1 - r0), o + h), (.7 * (r1 - r0), o + h), (r1 - r0, o)] if e == 2
                else [(0, o + h), (r1 - r0, o)], mat, closed=True)
    if back:
        disc(m, w, u, y, o + .003, s, back, 12 if e == 2 else 8)
    if kind == "rosette":
        if e == 0:
            disc(m, w, u, y, o + d * .7, s * .9, mat, 8)
            return
        for i in range(petals):
            leaf(u + .16 * s * math.cos(2 * math.pi * i / petals), y + .16 * s * math.sin(2 * math.pi * i / petals), 2 * math.pi * i / petals, .84 * s,
                    1.7 * s * math.sin(math.pi / petals) * 1.05, d)
        lathe(m, w, (u, y, o), [(.26 * s, d * .5), (.2 * s, d * 1.15), (0, d * 1.3)], mat, axis="o", sides=6)
    elif kind in ("roundel", "boss", "oval"):
        k = ratio if kind == "oval" else 1.0
        if kind != "boss":
            ring_(.72 * s, s, k)
        n = 12 if e == 2 else 8
        rr = .5 * s if kind == "boss" else .66 * s
        rr = s if kind == "boss" else rr
        inner, outer = circle(u, y, rr * .55, n, rr * .55 * k), circle(u, y, rr, n, rr * k)
        for i in range(n) if e else ():
            j = (i + 1) % n
            w.face(m, mat, [outer[i] + (o + .004,), outer[j] + (o + .004,), inner[j] + (o + d * .8,), inner[i] + (o + d * .8,)])
        w.shape(m, mat, inner if e else outer, o + d * .8)
        if kind == "oval" and e == 2:
            for i in range(6):
                a = math.pi / 2 + (i - 2.5) * .5
                leaf(u + .86 * s * math.cos(a), y + .86 * s * k * math.sin(a), a, .55 * s, .34 * s, d * .8)
    elif kind in ("shield", "cartouche"):
        if e:                                                 # the scrolled ground behind it, half and mirrored
            g = [(.22, .9), (.36, 1.0), (.6, .97), (.62, .8), (.84, .78), (1.0, .6), (.94, .4), (.78, .36), (.74, .0), (.9, -.2), (.86, -.42), (.62, -.5),
                    (.56, -.76), (.3, -.8), (.14, -1.0)]
            g = [(0, .86)] + (g if e == 2 else g[1:14:2]) + [(0, -.94)]
            g = g + [(-a, b) for a, b in g[-2:0:-1]]
            w.slab(m, mat, [(u + a * s, y + b * s) for a, b in g], o, o + d * .4, edges=e == 2)
        if kind == "shield":
            pts = [(-.5, .66), (-.5, -.05), (-.4, -.38), (-.2, -.62), (0, -.76), (.2, -.62), (.4, -.38), (.5, -.05), (.5, .66), (.25, .6), (0, .68), (-.25, .6)]
        else:
            pts = [(.5 * math.cos(2 * math.pi * i / 12), .68 * math.sin(2 * math.pi * i / 12)) for i in range(12)]
        pts = _ccw([(u + a * s, y + b * s) for a, b in pts])
        c = (u, y - (.02 if kind == "shield" else 0))
        low = [(c[0] + (a - c[0]) * .78, c[1] + (b - c[1]) * .8) for a, b in pts]
        if e:
            n = len(pts)
            for i in range(n):
                j = (i + 1) % n
                w.face(m, mat, [pts[i] + (o + .004,), pts[j] + (o + .004,), low[j] + (o + d,), low[i] + (o + d,)])
        w.shape(m, mat, low if e else pts, o + d)
    elif kind in ("lozenge", "block"):
        if kind == "block":
            w.box(m, mat, u - s, u + s, y - s, y + s, 0, o + d * .5)
        z, r0 = (d * .5 if kind == "block" else 0), s * (.72 if kind == "block" else 1)
        A = [(u + r0, y), (u, y + r0 * ratio), (u - r0, y), (u, y - r0 * ratio)]
        B = [((a - u) * .55 + u, (b - y) * .55 + y) for a, b in A]
        for i in range(4) if e else ():
            j = (i + 1) % 4
            w.face(m, mat, [A[i] + (o + z + .003,), A[j] + (o + z + .003,), B[j] + (o + z + d * .5,), B[i] + (o + z + d * .5,)])
        w.shape(m, mat, B if e else A, o + z + d * .5)
    elif kind in ("shell", "leaf"):
        n = {"shell": 7, "leaf": 5}[kind] - (0 if e == 2 else 2)
        L = size * (.52 if kind == "shell" else 1.0)
        if kind == "leaf":
            for i in range(n):
                a = math.pi / 2 + (i - (n - 1) / 2) * (1.05 if n > 3 else 1.6) / (n - 1) * 1.6
                leaf(u, y, a, L * (1 - .22 * abs(i - (n - 1) / 2) / ((n - 1) / 2)), .26 * L, d)
            return
        rim = [math.pi * (i / (2 * n)) * 1.16 - .08 * math.pi for i in range(2 * n + 1)]
        c = (u, y - .3 * L)
        R = [(c[0] + L * (1.0 if i % 2 else .93) * math.cos(a), c[1] + L * 1.02 * (1.0 if i % 2 else .93) * math.sin(a), o + (d if i % 2 else .3 * d)) for i, a in enumerate(rim)]
        for a, b in zip(R, R[1:]):                            # ridges and hollows running from the hinge
            w.face(m, mat, [(c[0], c[1], o + d * .5), a, b])
        for a, b in zip(R, R[1:]) if e == 2 else ():
            w.face(m, mat, [(a[0], a[1], o), (b[0], b[1], o), b, a])
        w.box(m, mat, c[0] - .3 * L, c[0] + .3 * L, c[1] - .12 * L, c[1], 0, o + d * .8)
    elif kind == "wave":                                      # one crest, `size` long, breaking to the right
        W = size
        up = [(0, .06), (.18, .1), (.36, .24), (.5, .44), (.66, .56), (.84, .54), (.95, .42), (.94, .3), (.84, .24), (.8, .33), (.72, .36), (.66, .28),
                (.7, .12), (.84, .06), (1, .06)] if e == 2 else [(0, .06), (.36, .24), (.62, .56), (.9, .5), (.9, .3), (.7, .3), (.72, .06), (1, .06)]
        pts = [(u - W / 2 + a * W, y + b * W) for a, b in up]
        w.slab(m, mat, [(u - W / 2, y), (u + W / 2, y)] + pts[::-1], o, o + d, edges=e == 2)


def half_timber(m, w, r, posts=4, rails=(0.5,), braces=(0, -1), post=0.16, rail=0.18, d=0.025, mat="kit_oak", gaps=(), effort=None):
    """Half-timbering over a plastered wall: posts (a number, or places in metres), rails (heights as
    fractions of r, besides the sill and the head beam), slanting braces in the bays listed in
    `braces` (0 the first, -1 the last). gaps: Rects of windows the timber stops at. 80 / 28 / 28 triangles."""
    e = _eff(effort, r.y0)
    us = [r.u0 + post / 2 + (r.w - post) * i / (posts - 1) for i in range(posts)] if isinstance(posts, int) else list(posts)
    ed = "flr" if e == 2 else "f"
    for y in (r.y0 + rail / 2, r.y1 - rail / 2):
        w.box(m, mat, r.u0, r.u1, y - rail / 2, y + rail / 2, 0, d + .004, ("f" + ("b" if y > LOW else "") + ("t" if y < TOP else "")) if e == 2 else "f")
    a, b = r.y0 + rail, r.y1 - rail
    for u in us:
        for p, q in w.spans([(g.y0, g.y1) for g in gaps if g.u0 - post / 2 < u < g.u1 + post / 2], a, b):
            w.box(m, mat, u - post / 2, u + post / 2, p, q, 0, d, ed)
    for f in rails:
        y = r.y0 + r.h * f
        for p, q in zip(us, us[1:]):
            for s, t in w.spans([(g.u0, g.u1) for g in gaps if g.y0 - rail / 2 < y < g.y1 + rail / 2], p + post / 2, q - post / 2):
                w.box(m, mat, s, t, y - rail * .4, y + rail * .4, 0, d - .003, ("f" + ("b" if y > LOW else "") + ("t" if y < TOP else "")) if e == 2 else "f")
    for k in braces:
        k = k % (len(us) - 1)
        p, q = us[k] + post / 2, us[k + 1] - post / 2
        y0, y1 = a, r.y0 + r.h * (rails[0] if rails else 1) - rail * .4
        s, h = 1 if k < (len(us) - 1) / 2 else -1, post * .8
        A, B = ((p, y0), (q, y1)) if s > 0 else ((q, y0), (p, y1))
        L = math.dist(A, B)
        x, t = h * L / abs(B[1] - A[1]) / 2, h * L / abs(B[0] - A[0]) / 2
        pts = [A, (A[0] + s * 2 * x, A[1]), B, (B[0] - s * 2 * x, B[1])]
        w.slab(m, mat, pts, 0, d - .005, edges=e == 2)


def bargeboard(m, w, u0, u1, y, rise, depth=0.3, thick=0.05, out=0.3, kind="plain", drop=0.0, mat="kit_white", effort=None):
    """The boards along a gable's two slopes, `out` in front of the wall: from the eaves (u0, y) and
    (u1, y) to the ridge `rise` higher. kind: "plain", "scallop" (cut in waves along its foot) or
    "curved" (sweeping in at the feet). drop: length of a turned pendant at the apex. A 5 m gable
    135 / 127 / 4 triangles."""
    e = _eff(effort, y)
    c, g = (u0 + u1) / 2, w.out(out - thick)
    for s, a in ((1, u0), (-1, u1)):
        L = math.hypot(c - a, rise)
        d, n_ = ((c - a) / L, rise / L), (rise / L * s, -abs(c - a) / L)
        P = lambda t, k: (a + d[0] * t + n_[0] * k, y + d[1] * t + n_[1] * k)
        v = depth / (abs(c - a) / L)
        top = [P(0, 0), (c, y + rise)]
        if kind == "scallop" and e:
            k = max(3, round(L / .32))
            low = [(P(L * i / k, depth * (.78 if i % 2 == 0 else 1.0))) for i in range(k)]
            low = [q for q in low if (q[0] - c) * s < 0] + [(c, y + rise - v)]
        elif kind == "curved" and e:
            low = [P(0, depth * 1.6), P(L * .08, depth * 1.35), P(L * .2, depth * 1.08), P(L * .4, depth), (c, y + rise - v)]
        else:
            low = [P(0, depth), (c, y + rise - v)]
        g.slab(m, mat, top + low[::-1], 0, thick, edges=e > 0)
        if e == 2:                                            # a moulding along its upper edge
            q = [P(0, 0), (c, y + rise)]
            trim(m, g, q if s < 0 else q[::-1], [(-.07, thick), (-.05, thick + .03), (.012, thick + .03), (.012, thick)], mat, ends=False)
    if drop and e:
        lathe(m, w, (c, y + rise - depth - drop, out), [(0, 0), (.05, .1 * drop), (.03, .25 * drop), (.055, .4 * drop), (.035, .5 * drop), (.05, .7 * drop),
                (.05, drop + depth)], mat, sides=6, back=True)


# ---- steps, railings, bars -------------------------------------------------------------------

def steps(m, w, u0, u1, y, n, mat="blk_granite", tread=0.3, landing=0.35, nosing=0.025, ground=0.0, cheeks=0.0, cheek_mat=None, cheek_up=0.12,
          coping=True, effort=None):
    """A flight of n risers from the ground up to a landing at height y, running straight out of the
    wall between u0 and u1: treads with rounded-off nosings. cheeks: width of a sloping cheek wall
    at each side (0 = open ends), rising cheek_up above the nosings, with a coping.
    A flight stands more than 0.3 m out: build it on the main mesh (mesh, not mesh.close), and give
    an existing flight its nosings with nosings(). Returns (o, y) of every nosing, the top first.
    Four risers 64 / 64 / 32 triangles, with cheeks 84 / 84 / 40."""
    e = _eff(effort, ground)
    r = (y - ground) / n
    run = [(landing + tread * k, y - r * k) for k in range(n)]
    prof = []
    for o, top in reversed(run):
        if e:
            prof += [(o - nosing, top - r - (0 if prof else .1)), (o - nosing, top - .045), (o, top - .035), (o, top)]
        else:
            prof += [(o, top - r - (0 if prof else .1)), (o, top)]
    prof = [(0, ground - .1)] + prof + [(0, y)]
    up = Wall(w.a, w.b, tops=True)
    up.bracket(m, mat, prof, u0, u1, caps=not cheeks)
    far, cm = run[-1][0], cheek_mat or mat
    for s in (-1, 1) if cheeks else ():
        a, b = (u0 - cheeks, u0) if s < 0 else (u1, u1 + cheeks)
        side = [(0, ground - .1), (far + .02, ground - .1), (far + .02, ground + r + cheek_up), (landing, y + cheek_up), (0, y + cheek_up)]
        t = .05 if coping and e else 0
        up.bracket(m, cm, side, a, b)
        if t:
            q = side[2:]
            q[0] = (q[0][0] + .03, q[0][1])
            line = [(q[0][0], q[0][1]), (q[0][0], q[0][1] + t)] + [(o, h + t) for o, h in q[1:]]
            up.bracket(m, cm, line, a - .025, b + .025, caps=False)
            for x0, x1, sg in ((a - .025, a, -1), (b, b + .025, 1)):   # the coping's two edges
                x = x0 if sg < 0 else x1
                for (o0, h0), (o1, h1) in zip(q, q[1:]):
                    f = [(x, h0, o0), (x, h0 + t, o0), (x, h1 + t, o1), (x, h1, o1)]
                    up.face(m, cm, f if sg < 0 else f[::-1])
    return run


def nosings(m, w, u0, u1, run, mat="blk_granite", h=0.04, d=0.025):
    """Nosings for a flight that is already there as plain boxes: run is a list of (o, y), the front
    edge and height of every tread (12 triangles a step)."""
    up = Wall(w.a, w.b, tops=True)
    for o, y in run:
        up.bracket(m, mat, [(o, y - h), (o + d - .008, y - h), (o + d, y - h * .5), (o + d, y + .003), (o - .02, y + .003)], u0, u1)


def _along(path, d):
    """The point d metres along a (u, y, o) path, and the piece it falls on."""
    for i, (p, q) in enumerate(zip(path, path[1:])):
        L = math.dist(p, q)
        if d <= L or i == len(path) - 2:
            t = min(1.0, d / L) if L else 0
            return tuple(a + (b - a) * t for a, b in zip(p, q)), i
        d -= L


def finial(m, w, c, kind="spear", mat="kit_iron", size=0.03, effort=2):
    """The point on a picket or newel at c = (u, y, o): "spear" (12 / 4), "ball" (42 / 4 / 4)
    or "urn" (54)."""
    if kind == "spear":
        p = [(size * .9, .0), (0, 3.2 * size)] if effort < 2 else [(size * .6, 0), (size * .95, size * 1.1), (0, 3.6 * size)]
        lathe(m, w, c, p, mat, sides=4, turn=45, back=True, caps=False)
    elif kind == "ball":
        lathe(m, w, c, [(size * .4, 0), (size * .45, size * .3), (size, size * 1.1), (size * .75, size * 1.9), (0, size * 2.2)] if effort == 2
                else [(size, 0), (0, size * 2)], mat, sides=6 if effort == 2 else 4, back=True, caps=False)
    else:
        lathe(m, w, c, [(size * .9, 0), (size * .4, size * .5), (size * 1.1, size * 1.8), (size * .9, size * 2.6), (size * .3, size * 3), (0, size * 4)], mat,
                sides=6, back=True, caps=False)


def railing(m, w, path, h=0.9, mat="kit_iron", pitch=0.11, bar=0.016, top="flat", top_mat=None, spears=False, newels="ends", newel=0.045,
            newel_top="ball", curl=False, low=0.09, spear_every=1, light=False, effort=None):
    """An iron railing along `path`, the (u, y, o) points its foot follows (level, sloping with a
    stair, or both; corners allowed): top rail, bottom rail, square pickets, newel posts.

    h: height of the top rail. top: "flat" (a moulded flat bar), "round" (a pipe of 0.02 radius) or
    None when the pickets run through as spears (spears=True also adds points above the rail).
    newels: "ends", "all" (also at every corner) or None; newel_top: "ball", "urn", "spear", None.
    curl=True ends the top rail in a downward curl at the path's last point (the foot of a stair).
    low: height of the bottom rail (None: none, pickets go into the stone). spear_every: points on
    every nth picket only. light: pickets as a V of two faces, 4 triangles, seen from in front and
    from both ends but not from the house (0 from behind).
    The pickets cost 8 / 6 / 2 triangles each (at effort 0 4 where the railing runs out from the wall and
    is seen from both sides), spears 12 / 4 / 0 more: 3 m of plain railing with its two newels
    354 / 216 / 78, with spears 666 / 320 / 78. Anything standing free in front of a wall belongs on the detail tier with the
    main-mesh object it guards (a stoop, an areaway); put the pickets and points on close."""
    e = _eff(effort, path[0][1])
    up = lambda p, dy: (p[0], p[1] + dy, p[2])
    L = sum(math.dist(a, b) for a, b in zip(path, path[1:]))
    wide = {"flat": flat_section(.042, .014), "round": round_section(.021, 6 if e == 2 else 4), None: flat_section(.03, .012)}[top]
    rail = [up(p, h) for p in path]
    tw = Wall(w.a, w.b, tops=True)
    if curl:
        a, b = rail[-2], rail[-1]
        d = _unit((b[0] - a[0], 0, b[2] - a[2]))
        r = .055
        rail += [(b[0] + d[0] * r * f, b[1] + r * g, b[2] + d[2] * r * f) for f, g in ((1.0, -.35), (1.35, -1.2), (.9, -2.0), (.1, -1.9))[:4 if e == 2 else 2]]
    tube(m, tw, rail, wide, top_mat or mat)
    if e == 2 and top == "flat":
        tube(m, w, [up(p, h - .013) for p in path], flat_section(.026, .012), mat, caps=False)
    if low is not None:
        tube(m, tw, [up(p, low) for p in path], flat_section(.03, .012), mat, caps=False)
    n = max(1, round(L / (pitch * (1 if e else 1.5))))
    foot = low if low is not None else -.02
    k = bar / 2
    posts = {"ends": [path[0], path[-1]], "all": list(path), None: []}[newels]
    for j in range(1, n):
        p, i = _along(path, L * j / n)
        if any(math.dist(p, q) < newel for q in posts):
            continue
        y0, y1 = p[1] + foot, p[1] + h + (.1 if spears else -.012)
        if spears and j % spear_every:
            y1 = p[1] + h - .012
        if light and e:                                      # an edge toward whoever looks at it
            a, b = path[i], path[i + 1]
            d = _unit((b[0] - a[0], 0, b[2] - a[2]))
            c = [(p[0] - d[0] * k, p[2] - d[2] * k), (p[0] - d[2] * k, p[2] + d[0] * k), (p[0] + d[0] * k, p[2] + d[2] * k)]
            for (ua, oa), (ub, ob) in zip(c, c[1:]):
                w.face(m, mat, [(ua, y0, oa), (ub, y0, ob), (ub, y1, ob), (ua, y1, oa)])
        elif e == 2:
            w.box(m, mat, p[0] - k, p[0] + k, y0, y1, p[2] - k, p[2] + k, "flrk")
        elif e:   # three sides
            c = [(p[0], p[2] + k), (p[0] - k, p[2] - k * .7), (p[0] + k, p[2] - k * .7)]
            for (ua, oa), (ub, ob) in zip(c, c[1:] + c[:1]):
                w.face(m, mat, [(ub, y0, ob), (ub, y1, ob), (ua, y1, oa), (ua, y0, oa)][::-1])
        else:
            a, b = path[i], path[i + 1]
            d = _unit((b[0] - a[0], 0, b[2] - a[2]))
            q = [(p[0] - d[0] * k, y0, p[2] - d[2] * k), (p[0] + d[0] * k, y0, p[2] + d[2] * k), (p[0] + d[0] * k, y1, p[2] + d[2] * k), (p[0] - d[0] * k, y1, p[2] - d[2] * k)]
            for side in (q, q[::-1]) if abs(d[0]) < .7 else (q if d[0] > 0 else q[::-1],):
                w.face(m, mat, side)
        if spears and e and not j % spear_every:
            finial(m, w, (p[0], y1, p[2]), "spear", mat, bar * 1.25, e)
    s = newel / 2
    for p in posts:
        w.box(m, mat, p[0] - s, p[0] + s, p[1] - .02, p[1] + h + .07, p[2] - s, p[2] + s, "flrk" if e else "flrkt")
        if e:
            tw.box(m, mat, p[0] - s * 1.35, p[0] + s * 1.35, p[1] + h + .07, p[1] + h + .085, p[2] - s * 1.35, p[2] + s * 1.35, "flrkt" + ("b" if e == 2 else ""))
        if newel_top:
            finial(m, w, (p[0], p[1] + h + (.085 if e else .07), p[2]), newel_top, mat, newel * .75, min(e, 2) if e else 1)


def handrail(m, w, path, mat="kit_iron", r=0.02, off=0.075, every=1.1, effort=None):
    """A round handrail fixed to the wall on brackets: path gives its (u, y) line, off its distance
    from the wall; both ends turn back into the wall. A 2 m straight rail 76 / 34 / 18 triangles."""
    e = _eff(effort, path[0][1])
    a, b = path[0], path[-1]
    tw = Wall(w.a, w.b, tops=True)
    line = [(a[0], a[1], 0)] + [(u, y, off) for u, y in path] + [(b[0], b[1], 0)]
    tube(m, tw, line, round_section(r, 6 if e == 2 else 4), mat, caps=False)
    pts = [(u, y, off) for u, y in path]
    L = sum(math.dist(p, q) for p, q in zip(pts, pts[1:]))
    n = max(1, round(L / every))
    for k in range(n) if e else ():
        (u, y, o), _ = _along(pts, L * (k + .5) / n)
        tube(m, w, [(u, y - .075, .004), (u, y - .06, o * .8), (u, y - r * .5, o)] if e == 2 else [(u, y - .07, 0), (u, y - r * .5, o)], flat_section(.014, .014), mat, caps=False)
        if e == 2:
            disc(m, w, u, y - .075, .006, .03, mat, 6)


def pipe_rail(m, w, path, h=0.95, rails=2, mat="kit_steel", r=0.02, every=1.5, toe=False, square=False, effort=None):
    """A guard rail of plain pipes along (u, y, o) foot points (level, or down a flight of steps):
    `rails` level pipes, the top one at h, and posts about `every` metres. square: square tube of side
    2 r. toe: a kick board. 3 m with two rails 92 / 40 / 32 triangles."""
    e = _eff(effort, path[0][1])
    sec = flat_section(2 * r, 2 * r) if square else round_section(r, 6 if e == 2 else 4)
    tw = Wall(w.a, w.b, tops=True)
    if e == 0 and not square:
        sec = [(r, 0), (-r, r), (-r, -r)]
    a, b = _v(path[0], _unit(_v(path[1], path[0], -1)), -r), _v(path[-1], _unit(_v(path[-1], path[-2], -1)), r)
    for k in range(rails):
        tube(m, tw, [(u, y + h * (1 - k / rails), o) for u, y, o in ([a] + list(path[1:-1]) + [b] if k == 0 else path)], sec, mat, caps=k == 0)
    for p, q in zip(path, path[1:]):
        n = max(1, round(math.dist(p, q) / every))
        for k in range(n + (q is path[-1])):
            c = tuple(a + (b - a) * k / n for a, b in zip(p, q))
            tube(m, w, [c, (c[0], c[1] + h, c[2])], sec, mat, caps=False)
            if e == 2:
                w.box(m, mat, c[0] - .05, c[0] + .05, c[1], c[1] + .01, c[2] - .05, c[2] + .05, "ftlr")
    if toe:
        tube(m, tw, [(u, y + .06, o) for u, y, o in path], flat_section(.008, .1), mat, caps=False)


def areaway(m, w, u0, u1, o=1.1, h=0.95, curb=0.16, stone="trim_stone", mat="kit_iron", gate=None, spears=True, effort=None):
    """The guard round a sunken area in front of a house: a stone curb and a spiked railing from the
    wall at u0, along in front of it, and back at u1. gate: (from, to) left open. It stands more than
    0.3 m out, so it goes on the detail tier (curb on the main mesh if it is new)."""
    pts = [(u0, 0, .02), (u0, 0, o), (u1, 0, o), (u1, 0, .02)]
    pieces = [pts] if not gate else [[pts[0], pts[1], (gate[0], 0, o)], [(gate[1], 0, o), pts[2], pts[3]]]
    for p in pieces:
        if curb:
            sweep(m, [w.at(u, x) for u, _, x in p], [(.09, -.05), (.09, curb - .02), (.07, curb), (-.09, curb), (-.09, -.05)], stone, 0, tops=True)
        railing(m, w, [(u, curb, x) for u, _, x in p], h - curb, mat, spears=spears, newels="all", effort=effort)


# ---- balconies, guards, gates ----------------------------------------------------------------

def newel(m, w, c, h=1.0, size=0.05, mat="kit_iron", cap="ball", foot=True, effort=None):
    """One square iron post on (u, y, o) with its base plate and "ball", "pyramid" or flat cap, for
    the foot of a railing or by itself. 48 / 28 / 10 triangles."""
    e, k = _eff(effort, c[1]), size / 2
    u, y, o = c
    t = Wall(w.a, w.b, tops=True)
    w.box(m, mat, u - k, u + k, y, y + h, o - k, o + k, "flrk")
    if foot and e == 2:
        t.box(m, mat, u - 2 * k, u + 2 * k, y, y + .012, o - 2 * k, o + 2 * k, "flrtk")
    if cap == "ball" and e:
        lathe(m, w, (u, y + h, o), [(k * 1.3, 0), (k * .7, .012), (k * 1.5, k * 1.6), (0, k * 3.2)], mat, sides=6 if e == 2 else 4, back=True)
    elif cap and e:
        lathe(m, w, (u, y + h, o), [(k * 1.8, 0), (0, k * 1.6)], mat, sides=4, turn=45, back=True)
    else:
        t.box(m, mat, u - k, u + k, y + h - .001, y + h, o - k, o + k, "t")


def guard(m, w, path, infill="glass", h=1.07, mat="kit_alum", glass="glass_rail", every=1.5, base=0.12, bar=0.045, cables=8, pitch=0.12, two_sided=True, effort=None):
    """A modern guard along (u, y, o) foot points: balconies, terraces, ramps, roof edges. infill:
      "glass"    sheets of glass in a metal shoe `base` high, a top rail, open joints
      "clamped"  the same between posts with clamps   "cable"  posts and level wires
      "picket"   thin square uprights                 "mesh"   woven wire in a frame
      "panel"    solid sheets                         "bars"   level round bars
    every: about how far apart posts or joints are. 3 m with glass 28 / 28 / 20 triangles."""
    e = _eff(effort, path[0][1])
    k, t = bar / 2, Wall(w.a, w.b, tops=True)
    posts = infill not in ("glass",)
    path = [tuple(p) for p in path]
    tube(m, t, [(u, y + h - k, o) for u, y, o in path], flat_section(bar, bar) if e else [(k, -k), (0, k), (-k, -k)], mat)
    for seg, (a, b) in enumerate(zip(path, path[1:])):
        L = math.hypot(b[0] - a[0], b[2] - a[2])
        d = ((b[0] - a[0]) / L, (b[2] - a[2]) / L)
        n = max(1, round(L / every))
        last = seg == len(path) - 2
        Q = lambda s, y, x=0.0: (a[0] + d[0] * s - d[1] * x, a[1] + (b[1] - a[1]) * s / L + y, a[2] + d[1] * s + d[0] * x)

        def quad(s0, s1, y0, y1, mt, x=0.0, back=two_sided):
            q = [Q(s0, y0, x), Q(s1, y0, x), Q(s1, y1, x), Q(s0, y1, x)]
            w.face(m, mt, q)
            if back:
                w.face(m, mt, q[::-1])

        def post(s, y1=h - bar, z=k):
            c = [(-z, z), (z, z), (z, -z), (-z, -z)]
            for (x0, z0), (x1, z1) in zip(c, c[1:] + c[:1]) if e else ():
                w.face(m, mat, [Q(s + x0, 0, z0), Q(s + x1, 0, z1), Q(s + x1, y1, z1), Q(s + x0, y1, z0)])
            if not e:
                quad(s - z, s + z, 0, y1, mat)
        if posts:
            for i in range(1 if seg else 0, n + 1):           # one post on a corner, square on it
                post(max(L * i / n, k) if i < n else L - k if last else L)
        if infill in ("glass", "clamped"):
            z = 0.0 if posts else .006
            lo = .09 if posts else base * .6
            for i in range(n):
                s0, s1 = L * i / n + (k + .025 if posts else z), L * (i + 1) / n - (k + .025 if posts else z)
                quad(s0, s1, lo, h - bar - (.05 if posts else 0), glass)
                if posts and e:                               # four clamps
                    for s, sg in ((s0, 1), (s1, -1)):
                        for y in (lo + .12, h - bar - .2):
                            p, q = sorted((s - sg * .03, s + sg * .035))
                            quad(p, q, y, y + .05, mat, 0.012, False)
                            f = [Q(p, y, -.012), Q(q, y, -.012), Q(q, y + .05, -.012), Q(p, y + .05, -.012)]
                            w.face(m, mat, f[::-1])
            if not posts:
                tube(m, t, [Q(0, base / 2), Q(L, base / 2)], flat_section(.07, base), mat, caps=e > 0)
        elif infill in ("cable", "bars"):
            c = cables if e else 3
            r = .004 if infill == "cable" else .009
            for i in range(c):
                y = .1 + (h - bar - .12) * i / c
                if e == 2 and infill == "bars":
                    tube(m, w, [Q(0, y), Q(L, y)], round_section(r, 4), mat, caps=False)
                else:
                    quad(0, L, y - r, y + r, mat)
        elif infill == "picket":
            quad(0, L, .08, .08 + bar * .8, mat)
            c = max(1, round(L / (pitch * (1 if e else 2))))
            for i in range(1, c):
                s, z = L * i / c, .008
                if e == 2:                                    # a square bar on its corner: four faces
                    v = [(s - z, 0), (s, z), (s + z, 0), (s, -z)]
                    for (x0, z0), (x1, z1) in zip(v, v[1:] + v[:1]):
                        w.face(m, mat, [Q(x0, .1, z0), Q(x1, .1, z1), Q(x1, h - bar, z1), Q(x0, h - bar, z0)])
                else:
                    quad(s - z, s + z, .1, h - bar, mat)
        elif infill == "mesh":
            for i in range(n):
                s0, s1 = L * i / n + k + .02, L * (i + 1) / n - k - .02
                for q in ((s0, s1, .08, .105), (s0, s1, h - bar - .06, h - bar - .035), (s0, s0 + .02, .105, h - bar - .06), (s1 - .02, s1, .105, h - bar - .06)):
                    quad(*q, mat)
                if e:
                    p = .05 * (2 if e == 2 else 3)
                    for j in range(1, int((s1 - s0) / p)):
                        quad(s0 + p * j - .0025, s0 + p * j + .0025, .1, h - bar - .05, mat)
                    for j in range(1, int((h - bar - .15) / p)):
                        quad(s0, s1, .1 + p * j - .0025, .1 + p * j + .0025, mat)
        elif infill == "panel":
            for i in range(n):
                quad(L * i / n + k + .01, L * (i + 1) / n - k - .01, .07, h - bar - .04, glass if glass != "glass_rail" else mat)


def balcony(m, w, u0, u1, y, depth=1.2, thick=0.18, kind="slab", mat="trim_concrete", rail="picket", rail_mat="kit_iron", h=1.07, divider=False, small=None, effort=None, **kw):
    """A balcony, its floor at the height y. kind: "slab" (a concrete slab with a drip groove, or steel
    edged), "stone" (a moulded stone floor on scrolled consoles) or "iron" (a slatted fire balcony on
    raked brackets). rail: an infill of guard(), "iron" for railing(), "stone" for a balustrade() or
    None. m takes slab and consoles, small= (mesh.close) the railing's good version if it is another
    mesh. kw goes to the railing. 2.6 x 1.2 m slab with pickets 398 / 240 / 128 triangles."""
    e = _eff(effort, y)
    s, t = small or m, Wall(w.a, w.b, tops=True)
    if kind == "slab":
        w.box(m, mat, u0, u1, y - thick, y, 0, depth, "flrb" + ("t" if y < TOP or w.tops else ""))
        if e == 2:
            for q in ((u0 + .05, u1 - .05, depth - .07, depth - .05), (u0 + .05, u0 + .07, 0, depth - .07), (u1 - .07, u1 - .05, 0, depth - .07)):
                _under_face(s, w, "kit_soot", *q, y - thick - .002)
    elif kind == "stone":
        sweep(m, w.returns(u0, u1, depth - .08), [(-.02, -thick), (.02, -thick), (.02, -thick * .7), (.05, -thick * .55), (.08, -thick * .35), (.08, 0)] if e
                else [(0, -thick), (.08, -thick * .4), (.08, 0)], mat, y, ends=False)
        _under_face(m, w, mat, u0 + .02, u1 - .02, 0, depth - .1, y - thick)
        if w.tops or y < TOP:
            t.box(m, mat, u0 - .08, u1 + .08, y - .001, y, 0, depth, "t")
        n = max(2, round((u1 - u0) / 1.0) + 1)
        for i in range(n):
            console(s, w, u0 + .16 + (u1 - u0 - .32) * i / (n - 1), y - thick, mat, min(.55, depth * .9), depth - .16, .16, effort=e)
    else:
        n = max(4, round(depth / (.075 if e == 2 else .15)))
        for i in range(n):
            o = depth * (i + .5) / n
            for up in (False, True) if e else (False,):
                q = [(u0, y, o - depth / n * .28), (u1, y, o - depth / n * .28), (u1, y, o + depth / n * .28), (u0, y, o + depth / n * .28)]
                w.face(m, rail_mat, q[::-1] if up else q)
        tube(m, w, [(u0, y - .03, 0), (u0, y - .03, depth), (u1, y - .03, depth), (u1, y - .03, 0)], flat_section(.012, .06), rail_mat, caps=False)
        for i in range(max(2, round((u1 - u0) / 1.3) + 1)):
            x = u0 + .02 + (u1 - u0 - .04) * i / (max(2, round((u1 - u0) / 1.3) + 1) - 1)
            tube(s, w, [(x, y - .06, depth - .08), (x, y - depth * .85, .02)], flat_section(.03, .03) if e else [(.015, 0), (-.015, .01), (-.015, -.01)], rail_mat, caps=False)
            if e:
                w.box(s, rail_mat, x - .05, x + .05, y - depth * .85 - .09, y - depth * .85 + .06, 0, .02)
    i = .05 if kind != "stone" else .1
    path = [(u0 + i, y, 0), (u0 + i, y, depth - i), (u1 - i, y, depth - i), (u1 - i, y, 0)]
    if rail == "iron":
        railing(s, w, path, h, rail_mat, effort=e, **kw)
    elif rail == "stone":
        balustrade(s, w, u0, u1, y, depth - .14, h, mat, effort=e, **kw)
        for a, b in ((w.at(u0 + .14), w.at(u0 + .14, depth - .2)), (w.at(u1 - .14, depth - .2), w.at(u1 - .14))):
            g = Wall(a, b, tops=w.tops)
            balustrade(s, g, 0, g.L, y, 0, h, mat, piers=False, effort=min(e, 1), **kw)
    elif rail:
        guard(s, w, path, rail, h, rail_mat, effort=e, **kw)
    if divider:
        for a in (u0, u1):
            t.box(s, "glass_rail", a - .02, a + .02, y + .05, y + 1.9, 0, depth - .1, "flrk")


def iron_gate(m, c, eu, width=2.8, h=2.7, y=0.0, leaves=2, ajar=0.0, mat="kit_iron", pitch=0.12, bar=0.018, arch_=0.3, spears=True, piers=0.0, pier_mat="trim_stone", effort=None):
    """Iron gates between two posts, free-standing, seen from both sides: centred on the plan point c
    along eu. Leaves of square bars through three rails, dog bars at the foot, the top rising `arch_`
    metres in a curve to the middle, a lock box. ajar: how far the leaves stand open (degrees). piers:
    width of stone gate piers outside them (0: iron posts). Main mesh: it stops people.
    2.8 x 2.7 m 666 / 414 / 268 triangles."""
    e = _eff(effort, y)
    W = width / leaves
    base = at_point(c, eu, tops=True)
    for k in range(leaves):
        s = 1 if k == 0 else -1
        hinge = base.at(-s * width / 2)
        t = math.radians(ajar) * s
        d = (s * eu[0], s * eu[1])
        d = (d[0] * math.cos(t) - d[1] * math.sin(t), d[0] * math.sin(t) + d[1] * math.cos(t))
        w = at_point(hinge, d, tops=True)
        top = lambda u: y + h - arch_ + arch_ * math.sin(math.pi / 2 * u / W) if leaves == 2 else y + h - arch_ + arch_ * math.sin(math.pi * u / W)
        k2 = bar / 2
        for u in (.02, W - .025):
            w.box(m, mat, u - .02, u + .02, y + .06, top(u), -.02, .02, "flrk")
        for yy in (y + .1, y + h * .34, y + h * .4):
            w.box(m, mat, .04, W - .045, yy, yy + .035, -.012, .012, "fk" + ("t" if e == 2 else ""))
        n = max(3, round(W / (pitch * (1 if e else 2))))
        q = [(u, top(u), 0) for u in [W * i / 6 for i in range(7)]]
        tube(m, w, q, flat_section(.024, .035), mat, caps=False)
        for i in range(1, n):
            u = W * i / n
            a, b, z = y + .1, top(u) + (.14 if spears else 0), k2
            if e == 2:
                v = [(u - z, 0), (u, z), (u + z, 0), (u, -z)]
                for (x0, z0), (x1, z1) in zip(v, v[1:] + v[:1]):
                    w.face(m, mat, [(x0, a, z0), (x1, a, z1), (x1, b, z1), (x0, b, z0)])
            else:
                w.box(m, mat, u - z, u + z, a, b, -.001, .001, "fk")
            if e and i < n:                                   # dog bars between them, waist high
                x = u - W / n / 2
                w.box(m, mat, x - .006, x + .006, y + .1, y + h * .36, -.002, .002, "fk")
            if spears and e == 2:
                finial(m, w, (u, top(u) + .13, 0), "spear", mat, .024, 1)
        if k == 0 and e:
            w.box(m, mat, W - .14, W - .0, y + h * .34, y + h * .34 + .2, -.03, .03, "flrkb")
    for s in (-1, 1):
        u = s * (width / 2 + (piers / 2 if piers else .05))
        if piers:
            base.box(m, laid(pier_mat), u - piers / 2, u + piers / 2, y, y + h, -piers / 2, piers / 2, "flrk")
            for a, b, z in ((0, .25, .04), (h - .02, h + .1, .06)):
                base.box(m, laid(pier_mat), u - piers / 2 - z, u + piers / 2 + z, y + a, y + b, -piers / 2 - z, piers / 2 + z, "flrkt" + ("b" if a else ""))
            lathe(m, base, (u, y + h + .1, 0), [(piers * .3, 0), (piers * .16, .06), (piers * .34, .06 + piers * .3), (0, .06 + piers * .68)] if e == 2
                    else [(piers * .3, 0), (0, piers * .5)], pier_mat, sides=8, back=True)
        else:
            newel(m, base, (u, y, 0), h + .05, .09, mat, effort=e)


# ---- services --------------------------------------------------------------------------------

def downspout(m, w, u, top, foot=0.0, mat="kit_steel", size=(0.1, 0.075), shifts=(), over=(), hopper=False, every=2.4, shoe=True, effort=None):
    """A rectangular downspout from height top to foot, 2 cm off the wall. shifts: [(height, du)], a
    pair of elbows moving it du along the wall at that height (round a window). over: [(y0, y1, o)],
    mouldings o proud between those heights that the pipe bends out over. Where there is a base course
    give foot = the top of the base: the pipe steps out over it and runs on before it into the ground. hopper: a
    conductor head at the top. every: distance between its straps. shoe: the kicked-out foot; without it the pipe runs into the ground. 10 m plain 72 / 48 / 6 triangles."""
    e = _eff(effort, foot)
    a, d = size
    o = .02 + d / 2
    path, x = [(u, top, o)], u
    for y, *bend in sorted([(h, du) for h, du in shifts] + [(y1, y0, oo + .012 + d / 2) for y0, y1, oo in over if e and oo > .02], reverse=True):
        if len(bend) == 1:
            path += [(x, y + abs(bend[0]) * .55, o), (x + bend[0], y - abs(bend[0]) * .55, o)]
            x += bend[0]
        else:
            t = (bend[1] - o) * 1.2 + .03
            path += [(x, y + t, o), (x, y + .02, bend[1]), (x, bend[0] - .02, bend[1]), (x, bend[0] - t, o)]
    down = shoe and .3 < foot < 1.6                           # over a base: it would end in the air
    path += [(x, foot + .3, o), (x, foot + .08, o + .1), (x, -.05, o + .1)] if down else [(x, foot + .16, o), (x, foot + .05, o + .09)] if shoe and e else [(x, foot - (0 if shoe else .05), o)]
    tube(m, w, path, flat_section(a, d), mat, skip_back=True, caps=bool(shoe and e) and not down)
    if down and e:                                            # the iron it is let into, a hand's breadth up
        w.box(m, "kit_iron", x - a / 2 - .015, x + a / 2 + .015, -.05, .14, o, o + .1 + d / 2 + .015, "flrt")
    if hopper:
        for (h0, k0), (h1, k1) in (((0, .55), (.16, 1.0)), ((.16, 1.08), (.24, 1.08))):
            p0, p1 = a * 1.15 * k0, a * 1.15 * k1
            q0, q1 = d * .7 + .13 * k0 * .7, d * .7 + .13 * k1 * .7
            w.face(m, mat, [(u - p0, top + h0, q0), (u + p0, top + h0, q0), (u + p1, top + h1, q1), (u - p1, top + h1, q1)])
            w.face(m, mat, [(u - p0, top + h0, 0), (u - p0, top + h0, q0), (u - p1, top + h1, q1), (u - p1, top + h1, 0)])
            w.face(m, mat, [(u + p0, top + h0, q0), (u + p0, top + h0, 0), (u + p1, top + h1, 0), (u + p1, top + h1, q1)])
            if e:
                w.box(m, mat, u - p0, u + p0, top + h0, top + h0 + .1, 0, q0, "b")
    y = foot + 1.0
    bends = [(h + abs(du) * .6, h - abs(du) * .6) for h, du in shifts] + [(y1 + .15, y0 - .15) for y0, y1, _ in over]
    while y < top - .2 and e:
        x = u + sum(du for h, du in shifts if h > y)
        if not any(lo - .1 < y < hi + .1 for hi, lo in bends):
            w.box(m, mat, x - a / 2 - .012, x + a / 2 + .012, y, y + .035, 0, .02 + d + .008, "flrtb" if e == 2 else "flrb")
            if e == 2:
                for s in (-1, 1):
                    w.box(m, mat, x + s * (a / 2 + .03) - .02, x + s * (a / 2 + .03) + .02, y, y + .035, 0, .006, "f")
        y += every


def gutter(m, line, y, mat="kit_steel", size=0.14, out=0.0, ends=True, kind="ogee", effort=None):
    """An eaves gutter along a line, its rim at height y: "ogee" (12 / 6 / 4 triangles a wall, and its
    end caps) or "half", half-round with its bead (16 / 8 / 6)."""
    e, s = _eff(effort, y), size
    if kind == "half":
        n = (6, 4, 3)[2 - e]
        sweep(m, line, _arc(s / 2, 0, s / 2, s / 2, -180, 0, n) + ([(s + .008, .0), (s, .012)] if e == 2 else []), mat, y, out, ends=ends)
        return
    prof = {2: [(0, -s), (.5 * s, -s), (.62 * s, -.78 * s), (.86 * s, -.4 * s), (.98 * s, -.24 * s), (s, 0), (.86 * s, 0)],
            1: [(0, -s), (.55 * s, -s), (.95 * s, -.3 * s), (s, 0)], 0: [(0, -s), (.6 * s, -s), (s, 0)]}[e]
    sweep(m, line, prof, mat, y, out, ends=ends)


def vent_hood(m, w, u, y, width=0.32, h=0.26, d=0.16, mat="kit_steel", effort=None):
    """A sheet-metal wall hood (kitchen or boiler vent): sloping front, open underneath, flange
    round it (24 / 8 / 8 triangles). u, y: the middle of its foot."""
    e, b = _eff(effort, y), width / 2
    w.bracket(m, mat, [(d, y), (d, y + h * .3), (.015, y + h)], u - b, u + b)
    if y > LOW - .4:
        w.box(m, "kit_dark", u - b + .01, u + b - .01, y + .01, y + .02, 0, d - .01, "b")
    if e == 2:
        frame(m, w, mat, Rect(u - b - .035, u + b + .035, y - .035, y + h + .035), Rect(u - b, u + b, y, y + h), .006)


def dryer_vent(m, w, u, y, mat="kit_white", size=0.16, effort=None):
    """A clothes-dryer or bathroom vent: a flange with three tilting flaps (26 / 8 / 4)."""
    e, b = _eff(effort, y), size / 2
    w.box(m, mat, u - b, u + b, y - b, y + b, 0, .012, "flrt" if e == 2 else "f")
    n = 3 if e else 1
    for k in range(n):
        y0, y1 = y - b * .8 + 1.6 * b * k / n, y - b * .8 + 1.6 * b * (k + .92) / n
        w.face(m, mat, [(u - b * .8, y0, .045), (u + b * .8, y0, .045), (u + b * .8, y1, .014), (u - b * .8, y1, .014)])
        if e == 2:
            for s in (-1, 1):
                q = [(u + s * b * .8, y0, .012), (u + s * b * .8, y0, .045), (u + s * b * .8, y1, .014)]
                w.face(m, mat, q if s < 0 else q[::-1])
            if y > LOW:
                w.face(m, "kit_dark", [(u - b * .8, y0, .012), (u + b * .8, y0, .012), (u + b * .8, y0, .045), (u - b * .8, y0, .045)])


def electric_meter(m, w, u, y=1.3, mat="kit_grey", rise=1.2, effort=None):
    """An electric meter: socket box with its lid, round glass meter, and `rise` metres of conduit
    above it with a strap (88 / 38 / 10 triangles). y: the middle of the meter."""
    e = _eff(effort, y - .5)
    w.box(m, mat, u - .14, u + .14, y - .32, y + .22, 0, .11)
    if e:
        w.box(m, mat, u - .12, u + .12, y - .3, y - .12, .11, .118, "flrt")
        lathe(m, w, (u, y + .04, .11), [(.095, 0), (.095, .03), (.082, .035), (.078, .09), (.06, .1)] if e == 2 else [(.09, 0), (.08, .09)], "kit_steel",
                axis="o", sides=8 if e == 2 else 6, turn=22.5 if e == 2 else 30, caps=False)
        disc(m, w, u, y + .04, .21 if e == 2 else .2, .06 if e == 2 else .08, "glass_dark", 8 if e == 2 else 6)
    if rise:
        conduit(m, w, [(u, y + .22), (u, y + .22 + rise)], mat=mat, r=.022, off=.05, effort=e)


def gas_meter(m, w, u, y=0.0, mat="kit_grey", effort=None):
    """A gas meter on its pipework: riser from the ground, regulator, tin case with a dial, pipe
    through the wall (130 / 70 / 14 triangles). About 0.55 m wide, 0.95 m high, 0.24 m out."""
    e = _eff(effort, y)
    case = [(u - .02, u + .26, y + .32, y + .66)]
    for a, b, c, d in case:
        w.box(m, mat, a, b, c, d, .05, .22, "flrt")
        if e:
            w.box(m, mat, a - .008, b + .008, (c + d) / 2 - .012, (c + d) / 2 + .012, .05, .228, "flrt" if e == 2 else "f")
            w.box(m, "kit_white", a + .07, b - .07, d - .13, d - .06, .22, .224, "f")
    r = round_section(.02, 6 if e == 2 else 4)
    if e == 0:
        w.box(m, mat, u - .2, u - .16, y, y + .8, .1, .14, "flr")
        return
    tube(m, w, [(u - .18, y - .02, .13), (u - .18, y + .82, .13), (u + .04, y + .82, .13), (u + .04, y + .66, .13)], r, mat, caps=False)
    tube(m, w, [(u + .2, y + .66, .13), (u + .2, y + .82, .13), (u + .2, y + .82, 0)], r, mat, caps=False)
    lathe(m, w, (u - .18, y + .42, .13), [(0, -.045), (.07, -.02), (.07, .02), (.02, .05)], mat, axis="o", sides=8 if e == 2 else 6)
    if e == 2:
        lathe(m, w, (u - .18, y + .2, .13), [(.03, 0), (.03, .05), (.02, .05)], "kit_brass", sides=6)


def conduit(m, w, path, mat="kit_steel", r=0.014, off=0.03, every=1.2, box_at_end=False, effort=None):
    """Electrical conduit or a small pipe along (u, y) points, with straps (6 sides / 4 / a plain
    strip: 12 / 6 / 2 triangles a piece and 10 a strap). box_at_end: a junction box at its last point,
    without one it bends into the wall there."""
    e = _eff(effort, min(p[1] for p in path))
    if e:
        tube(m, w, [(u, y, off) for u, y in path] + ([] if box_at_end else [(*path[-1], -.01)]), round_section(r, 6 if e == 2 else 4), mat, skip_back=True, caps=False)
    else:
        for (ua, ya), (ub, yb) in zip(path, path[1:]):
            w.rect(m, mat, min(ua, ub) - r, max(ua, ub) + r, min(ya, yb) - r, max(ya, yb) + r, off)
    pts = [(u, y, 0) for u, y in path]
    L = sum(math.dist(p, q) for p, q in zip(pts, pts[1:]))
    for k in range(int(L / every)) if e == 2 else ():
        (u, y, _), i = _along(pts, every * (k + .5))
        up = abs(pts[i + 1][1] - pts[i][1]) > abs(pts[i + 1][0] - pts[i][0])
        a, b = (r * 2.4, .011) if up else (.011, r * 2.4)
        w.box(m, mat, u - a, u + a, y - b, y + b, 0, .006, "f")
        a, b = (r * 1.25, .011) if up else (.011, r * 1.25)
        w.box(m, mat, u - a, u + a, y - b, y + b, .006, off + r + .003, "flrtb")
    if box_at_end:
        junction_box(m, w, path[-1][0], path[-1][1], mat=mat, effort=e)


def junction_box(m, w, u, y, size=0.11, d=0.055, mat="kit_steel", effort=None):
    """A small box with a cover plate and its screws' plate line (18 / 12 / 2)."""
    e, s = _eff(effort, y), size / 2
    if e:
        w.box(m, mat, u - s, u + s, y - s, y + s, 0, d)
    w.box(m, mat, u - s - .006, u + s + .006, y - s - .006, y + s + .006, d, d + .005, "flrt" if e == 2 else "f")


def cabinet(m, w, u0, u1, y0, y1, d=0.2, mat="kit_grey", doors=1, effort=None):
    """A wall cabinet (switchgear, telephone, irrigation): body, doors with a gap round them, latch,
    sloping top (22 / 10 / 6 triangles with one door)."""
    e = _eff(effort, y0)
    w.bracket(m, mat, [(0, y0), (d, y0), (d, y1 - .03), (0, y1)], u0, u1)      # (all four corners: its sides need them)
    for k in range(doors) if e else ():
        a, b = u0 + (u1 - u0) * k / doors + .015, u0 + (u1 - u0) * (k + 1) / doors - .015
        w.box(m, mat, a, b, y0 + .02, y1 - .06, d, d + .012, "flrt" if e == 2 else "ft")
        if e == 2:
            w.box(m, "kit_iron", b - .05, b - .03, (y0 + y1) / 2 - .04, (y0 + y1) / 2 + .04, d + .012, d + .03, "flrt")


def hose_bib(m, w, u, y=0.55, mat="kit_brass", effort=None):
    """An outside tap: plate, spout, wheel (70 / 22 / 0 triangles)."""
    e = _eff(effort, y)
    if e:
        disc(m, w, u, y, .006, .032, mat, 6)
        tube(m, w, [(u, y, 0), (u, y, .07), (u, y - .055, .1)], round_section(.012, 4 if e < 2 else 5), mat)
        if e == 2:
            lathe(m, w, (u, y + .012, .055), [(.006, 0), (.006, .03), (.028, .032), (.024, .042)], "kit_red", sides=6, back=True)


def sprinkler_connection(m, w, u, y=0.75, mat="kit_brass", cap_mat="kit_red", effort=None):
    """A fire-department connection: round plate (blank), two hose inlets angled down with their
    capped ends (116 / 68 / 20 triangles)."""
    e = _eff(effort, y)
    n = 10 if e == 2 else 6
    lathe(m, w, (u, y, 0), [(.15, 0), (.14, .012)], mat, axis="o", sides=n)
    for s in (-1, 1):
        if e:
            tube(m, w, [(u + s * .05, y, .01), (u + s * .075, y - .015, .1)], round_section(.04, 8 if e == 2 else 5), mat, caps=False)
            tube(m, w, [(u + s * .072, y - .013, .09), (u + s * .085, y - .02, .135)], round_section(.05, 8 if e == 2 else 5), cap_mat)
        else:
            w.box(m, cap_mat, u + s * .075 - .045, u + s * .075 + .045, y - .05, y + .04, .012, .12, "f")


def alarm_bell(m, w, u, y, mat="kit_red", r=0.125, effort=None):
    """A fire or sprinkler alarm gong on its back box (90 / 30 / 16 triangles)."""
    e = _eff(effort, y - 2)
    if e:
        w.box(m, "kit_steel", u - .05, u + .05, y - .05, y + .05, 0, .035, "lrtb")
    lathe(m, w, (u, y, .035), [(r, 0), (r * .96, .03), (r * .6, .058), (.02, .066)] if e == 2 else [(r, 0), (r * .5, .06)], mat, axis="o", sides=(6, 8, 12)[e])


def camera(m, w, u, y, mat="kit_white", kind="bullet", to=1, effort=None):
    """A security camera: "bullet" on an arm, looking right (to=1) or left and down, with its sun
    hood; "dome" a smoked half-ball under a round base (76 / 40 / 24, 72 / 56 / 8)."""
    e = _eff(effort, y - 2)
    if kind == "dome":
        if e == 0:
            w.box(m, mat, u - .07, u + .07, y - .1, y - .02, 0, .18, "flrb")
            return
        w.box(m, mat, u - .05, u + .05, y, y + .06, 0, .04)
        lathe(m, w, (u, y - .05, .11), [(0, -.075), (.05, -.05), (.07, 0)], "kit_dark", sides=8 if e == 2 else 6, back=True, caps=False)
        lathe(m, w, (u, y - .05, .11), [(.065, 0), (.078, 0), (.078, .03), (0, .055)], mat, sides=8 if e == 2 else 6, back=True)
        return
    if e:
        w.box(m, mat, u - .04, u + .04, y - .04, y + .04, 0, .02)
        tube(m, w, [(u, y, .02), (u, y - .02, .09)], flat_section(.025, .025), mat, caps=False)
    a, b = (u - .06 * to, y - .0, .09), (u + .11 * to, y - .06, .16)
    tube(m, w, [a, b], round_section(.034, 8 if e == 2 else 4), mat)
    d = _unit(_v(b, a, -1))
    q = _v(b, d, .003)
    tube(m, w, [q, _v(q, d, .002)], round_section(.024, 6 if e == 2 else 4), "kit_dark")
    if e == 2:
        tube(m, w, [(a[0], a[1] + .04, a[2]), _v((b[0], b[1] + .04, b[2]), d, .04)], flat_section(.075, .004), mat)


def intercom(m, w, u, y=1.4, buttons=(2, 5), mat="kit_alum", effort=None):
    """An entry panel: plate, speaker slots, buttons in (columns, rows), all blank (54 / 8 / 2)."""
    e = _eff(effort, y - 1)
    h = .16 + .028 * buttons[1]
    w.box(m, mat, u - .07, u + .07, y - h / 2, y + h / 2, 0, .015, "flrt" if e == 2 else "f")
    if e:
        for k in range(3):
            w.rect(m, "kit_dark", u - .035, u + .035, y + h / 2 - .035 - .014 * k, y + h / 2 - .029 - .014 * k, .017)
        for i in range(buttons[0]):
            for j in range(buttons[1]):
                x, z = u + .06 * (i - (buttons[0] - 1) / 2), y + h / 2 - .1 - .028 * j
                if e == 2:
                    w.box(m, "kit_iron", x - .008, x + .008, z - .007, z + .007, .015, .02, "f")
                    w.rect(m, "kit_plate", x + .012, x + .03, z - .006, z + .006, .017) if buttons[0] < 3 else None


def gooseneck(m, w, u, y, reach=0.75, drop=0.1, mat="kit_black", shade=0.17, effort=None):
    """A barn-type sign lamp: wall plate, curved arm, shallow shade with a pale inside. y: the plate.
    The shade hangs reach out and a little under the arm (144 / 56 / 44 triangles)."""
    e = _eff(effort, y - 2)
    lathe(m, w, (u, y, 0), [(.055, 0), (.05, .02)], mat, axis="o", sides=6)
    n = {2: 5, 1: 3, 0: 1}[e]
    top = .3
    path = [(u, y, .02)] + [(u, y + top * math.sin(math.pi * t) - drop * t * t, .02 + reach * t) for t in [k / (n + 1) for k in range(1, n + 1)]] + [(u, y - drop, reach)]
    tube(m, w, path, round_section(.012, 5 if e == 2 else 3), mat, caps=False)
    c = (u, y - drop - .1, reach)
    s = 10 if e == 2 else 6
    lathe(m, w, c, [(shade, 0), (shade * .82, .05), (.04, .09), (.03, .13)] if e == 2 else [(shade, 0), (.03, .11)], mat, sides=s, back=True)
    w.face(m, "kit_lamp", [(c[0] - shade * math.sin(2 * math.pi * k / s), c[1], c[2] + shade * math.cos(2 * math.pi * k / s)) for k in range(s)])


def wall_pack(m, w, u, y, mat="kit_bronze", effort=None):
    """A wall-pack floodlight over a back door: box with a sloping glass front (22 / 22 / 6)."""
    e = _eff(effort, y - 2)
    w.box(m, mat, u - .16, u + .16, y + .09, y + .16, 0, .17, "flrb" if e else "f")
    w.bracket(m, "kit_lamp", [(.03, y - .07), (.15, y + .09)], u - .14, u + .14, caps=False)
    for s in (-1, 1) if e else ():
        q = [(u + s * .14, y - .07, 0), (u + s * .14, y - .07, .03), (u + s * .14, y + .09, .15), (u + s * .14, y + .09, 0)]
        w.face(m, mat, q if s < 0 else q[::-1])
    w.box(m, mat, u - .15, u + .15, y - .1, y - .07, 0, .035, "flb" + "r" if e else "f")


def lantern(m, w, u, y, mat="kit_black", h=0.42, o=0.2, glass="kit_lamp", square=False, effort=None):
    """A six-sided wall lantern on a scrolled arm: tapering glazed body with its corner bars, cap,
    finial (136 / 56 / 16 triangles). square: four posts under a pyramid cap (102 / 70 / 26).
    y: the middle of the glass; it glows at night with glow(..., o=o + about h * .2)."""
    e = _eff(effort, y - 2)
    g, r = h * .55, h * .22
    y0 = y - g / 2
    if square:
        a = h * .2
        tw = Wall(w.a, w.b, tops=True)
        tw.box(m, glass, u - a * .88, u + a * .88, y0, y0 + g, o - a * .88, o + a * .88, "flr")
        for q0, q1, k in ((y0 - .025, y0, 1.0), (y0 + g, y0 + g + .02, 1.12)):
            tw.box(m, mat, u - a * k, u + a * k, q0, q1, o - a * k, o + a * k, "flrb" + ("k" if e else ""))
        lathe(m, w, (u, y0 + g + .02, o), [(a * 1.12 * 2 ** .5, 0), (a * .5, h * .13), (a * .5, h * .17), (0, h * .24)] if e == 2
                else [(a * 1.12 * 2 ** .5, 0), (0, h * .22)], mat, sides=4, turn=45, back=True)
        t = a * .13
        for s in (-1, 1) if e else ():
            for oo in (o - a, o + a - 2 * t):
                w.box(m, mat, u + s * (a - t) - t, u + s * (a - t) + t, y0, y0 + g, oo, oo + 2 * t, "flr")
        if e:
            w.box(m, mat, u - .04, u + .04, y0 - .06, y0 + .2, 0, .012, "flrb")
            tube(m, w, [(u, y0 + .1, .01), (u, y0 - .02, o * .3), (u, y0 - .09, o * .7), (u, y0 - .025, o)] if e == 2
                    else [(u, y0 + .05, .01), (u, y0 - .03, o)], flat_section(.018, .018), mat, caps=False)
        return
    sides = 6 if e else 4
    lathe(m, w, (u, y0, o), [(r * .62, 0), (r, g)], glass, sides=sides, back=True, caps=False)
    lathe(m, w, (u, y0 + g, o), [(r * .9, 0), (r * 1.12, 0), (r * 1.12, .015), (r * .45, h * .16), (r * .2, h * .2), (0, h * .27)] if e == 2
            else [(r * .9, 0), (r * 1.12, 0), (0, h * .22)] if e else [(r * 1.02, 0), (0, h * .22)], mat, sides=sides, back=True)
    lathe(m, w, (u, y0 - .05, o), [(0, 0), (r * .3, .02), (r * .68, .05)] if e == 2 else [(0, 0), (r * .66, .05)], mat, sides=sides, back=True, caps=False)
    if e:
        for k in range(sides) if e == 2 else ():   # the corner bars, folded round the corners of the glass
            at = lambda i, rr, yy: (u + math.sin(2 * math.pi * i / sides) * rr, yy, o + math.cos(2 * math.pi * i / sides) * rr)
            a, b, f, g1 = r * .62 + .003, r + .003, .011 / (r * .62), .011 / r
            foot, top = at(k, a, y0), at(k, b, y0 + g)
            for s in (-1, 1):
                q = [foot, _v(foot, _v(at(k + s, a, y0), foot, -1), f), _v(top, _v(at(k + s, b, y0 + g), top, -1), g1), top]
                w.face(m, mat, q if s > 0 else q[::-1])
        w.box(m, mat, u - .04, u + .04, y0 - .02, y0 + .2, 0, .012, "flrb")
        tube(m, w, [(u, y0 + .08, .01), (u, y0 - .06, o * .45), (u, y0 - .05, o)] if e == 2 else [(u, y0 + .05, .01), (u, y0 - .04, o)], flat_section(.016, .016), mat)


def glow(ctx, w, r, o=0.02, mat="lit_warm", on=16.3, off=30.5):
    """Light a lamp or a pane at night: a lit quad over the Rect r, o out from the wall, from `on` to
    `off` on the generator's 12..36 h axis (the same quads as the lit windows)."""
    if ctx is not None and ctx.lit is not None:
        ctx.lit.wall(mat, w.at(r.u0, o), w.at(r.u1, o), r.y0, r.y1, (on, on, off, off))


def ac_unit(m, w, r, mat="kit_white", d=0.32, panel_mat="kit_white", effort=None):
    """A window air conditioner standing in the foot of a window (r its Rect): box with a finned
    back, side louvres, filler panels, support bracket (60 / 24 / 14 triangles). Below 2.2 m keep d
    under 0.3."""
    e, op = _eff(effort, r.y0), r.opening
    b = min(.26, op.w * .42)
    u, y0 = r.u, op.y0 + .03
    y1 = y0 + .38
    w.box(m, mat, u - b, u + b, y0, y1, 0, d)
    for a, c in ((op.u0 + .03, u - b), (u + b, op.u1 - .03)):
        w.rect(m, panel_mat, a, c, y0, y1, .02)
    w.box(m, panel_mat, op.u0 + .03, op.u1 - .03, y1, y1 + .035, 0, .035, "f" + ("b" if e else ""))
    if e:
        q = Rect(u - b + .035, u + b - .035, y0 + .05, y1 - .045)
        w.rect(m, "kit_dark", q.u0, q.u1, q.y0, q.y1, d + .003)
        n = 7 if e == 2 else 3
        for k in range(n):
            y = q.y0 + q.h * k / n
            w.rect(m, "kit_steel", q.u0, q.u1, y + .008, y + q.h / n * (.62 if e == 2 else .8), d + .007)
        for k in range(3) if e == 2 else ():
            y = y0 + .12 + .07 * k
            for s in (-1, 1):
                w.box(m, "kit_dark", u + s * (b + .002) - .001, u + s * (b + .002) + .001, y, y + .02, .1, d - .05, "l" if s < 0 else "r")
        if e == 2:
            for s in (-.7, .7):
                tube(m, w, [(u + s * b, y0 - .22, .01), (u + s * b, y0 + .012, d * .8)], flat_section(.025, .02), "kit_steel", caps=False)


def dish(m, w, u, y, mat="kit_grey", r=0.24, turn=25.0, effort=None):
    """A small satellite dish on a wall arm, facing up and out (66 / 46 / 12 triangles)."""
    e = _eff(effort, y - 3)
    n = {2: 10, 1: 8, 0: 6}[e]
    t, a = math.radians(turn), math.radians(30)
    ax = (math.sin(t) * math.cos(a), math.sin(a), math.cos(t) * math.cos(a))
    s = _unit(_cross((0, 1, 0), ax))
    v = _cross(ax, s)
    c = (u, y + .1, .3)
    ring = lambda k, rr, dd: tuple(c[i] + rr * (math.cos(2 * math.pi * k / n) * s[i] + math.sin(2 * math.pi * k / n) * v[i]) + dd * ax[i] for i in range(3))
    for k in range(n):
        w.face(m, mat, [c, ring(k, r, .05), ring(k + 1, r, .05)])
        w.face(m, mat, [_v(c, ax, -.012), ring(k + 1, r, .05), ring(k, r, .05)])
    if e:
        tube(m, w, [(u, y - .1, 0), (u, y - .1, .16), _v(c, ax, -.02)], round_section(.017, 4), "kit_steel", caps=False)
        w.box(m, "kit_steel", u - .05, u + .05, y - .18, y - .02, 0, .012)
        f = _v(_v(c, ax, .3), v, -.06)
        tube(m, w, [ring(int(n * .75), r, .04), f], flat_section(.014, .014), "kit_steel", caps=False)
        if e == 2:
            tube(m, w, [f, _v(f, ax, -.07)], round_section(.025, 5), "kit_white")


HUNG = []      # (mesh, wall, Rect, least, to) of every blank board, blade and awning of the building at work, its faces reaching at least
               # `least` and at most `to` out: signs.py takes down those a sign replaces


def letter_boxes(m, w, u, y, cols=3, rows=2, mat="kit_brass", cell=(0.13, 0.15), effort=None):
    """A bank of apartment letter boxes: frame and a little door each with its slot and lock (10 a
    box, 4 at effort 1). u, y: its middle."""
    e = _eff(effort, y - 1)
    a, b = cell
    W, H = cols * a / 2, rows * b / 2
    w.box(m, mat, u - W - .02, u + W + .02, y - H - .02, y + H + .02, 0, .035)
    for i in range(cols) if e else ():
        for j in range(rows):
            x, z = u - W + (i + .5) * a, y - H + (j + .5) * b
            w.box(m, mat, x - a * .44, x + a * .44, z - b * .44, z + b * .44, .035, .041, "ft")
            if e == 2:
                w.rect(m, "kit_dark", x - a * .3, x + a * .3, z + b * .2, z + b * .27, .043)
                w.rect(m, "kit_plate", x - a * .22, x + a * .22, z - b * .02, z + b * .08, .043)
                w.rect(m, "kit_dark", x + a * .25, x + a * .33, z - b * .25, z - b * .18, .043)


_DIGITS = {
    "0": [[(.25, 0), (.75, 0), (1, .2), (1, .8), (.75, 1), (.25, 1), (0, .8), (0, .2), (.25, 0)]], "1": [[(.6, 0), (.6, 1), (.2, .78)]],
    "2": [[(1, 0), (0, 0), (.95, .58), (1, .78), (.75, 1), (.25, 1), (0, .8)]], "3": [[(0, .16), (.25, 0), (.75, 0), (1, .2), (1, .4), (.72, .54), (.97, .68), (.97, .84), (.72, 1), (.25, 1), (.02, .85)]],
    "4": [[(1, .27), (0, .27), (.72, 1), (.72, 0)]], "5": [[(0, .16), (.25, 0), (.75, 0), (1, .2), (1, .42), (.75, .6), (.1, .58), (.16, 1), (.92, 1)]],
    "6": [[(.05, .38), (.28, .58), (.75, .58), (1, .4), (1, .18), (.75, 0), (.25, 0), (0, .2), (0, .5), (.25, .86), (.72, 1)]], "7": [[(.3, 0), (1, 1), (0, 1)]],
    "8": [[(.25, .53), (0, .36), (0, .17), (.25, 0), (.75, 0), (1, .17), (1, .36), (.75, .53), (.95, .68), (.95, .85), (.72, 1), (.28, 1), (.05, .85), (.05, .68), (.25, .53), (.75, .53)]],
    "9": [[(.95, .62), (.72, .42), (.25, .42), (0, .6), (0, .82), (.25, 1), (.75, 1), (1, .8), (1, .5), (.75, .14), (.28, 0)]],
}


def numerals(m, w, u, y, text, h=0.1, mat="kit_brass", o=0.008, bold=0.17, effort=None):
    """A street number in plain upright strokes, centred on (u, y): digits, "-" and spaces only (no
    lettering). About 18 triangles a digit, three times that at effort 2, where they have edges."""
    e, b, t = _eff(effort, y - 1), h * .55, h * bold / 2
    x = u - (len(text) * b + (len(text) - 1) * h * .22) / 2
    for ch in text:
        for path in _DIGITS.get(ch, [[(.9, .45), (.1, .45)]] if ch == "-" else []):
            _stroke(m, w, [(x + px * b, y - h / 2 + py * h) for px, py in path], t, o, mat, e == 2)
        x += b + h * .22


def _stroke(m, w, p, t, o, mat, edges):
    """A bent bar of half width t along the points p, its face o out: a square-cut piece for every stretch and a
    wedge over the outer side of every bend, so that even a sharp one closes without a spike. edges: its sides too."""
    ring = math.dist(p[0], p[-1]) < 1e-6
    dirs = [_unit((b[0] - a[0], b[1] - a[1], 0.0)) for a, b in zip(p, p[1:])]
    at = lambda q, d, s: (q[0] - d[1] * s, q[1] + d[0] * s)           # s to the left of a stretch
    for i, (a, b, d) in enumerate(zip(p, p[1:], dirs)):
        w.face(m, mat, [(*q, o) for q in (at(a, d, -t), at(b, d, -t), at(b, d, t), at(a, d, t))])
        for q0, q1 in ((at(a, d, -t), at(b, d, -t)), (at(b, d, t), at(a, d, t))) if edges else ():
            w.face(m, mat, [(*q0, 0), (*q1, 0), (*q1, o), (*q0, o)])
        if i + 1 == len(dirs) and not ring:
            break
        f = dirs[(i + 1) % len(dirs)]
        turn = d[0] * f[1] - d[1] * f[0]
        if abs(turn) > .02 or d[0] * f[0] + d[1] * f[1] < 0:
            q = [at(b, d, -t), at(b, f, -t)] if turn > 0 else [at(b, f, t), at(b, d, t)]
            w.face(m, mat, [(*b, o), (*q[0], o), (*q[1], o)])
            if edges:
                w.face(m, mat, [(*q[0], 0), (*q[1], 0), (*q[1], o), (*q[0], o)])


def number_plate(m, w, u, y, text="", h=0.1, mat="kit_black", ink="kit_plate", effort=None):
    """A plain plate with a street number (or blank): 8 triangles and the numerals."""
    b = max(1, len(text)) * h * .39 + h * .28
    w.box(m, mat, u - b, u + b, y - h * .78, y + h * .78, 0, .012)
    if text:
        numerals(m, w=_Out(w, .012), u=u, y=y, text=text, h=h, mat=ink, o=.004, effort=min(1, _eff(effort, y - 1)))


def sign_panel(m, w, r, mat="kit_sign", rim="kit_bronze", d=0.08, effort=None):
    """A blank sign panel in a slim raised frame, r its outside (22 / 22 / 14 triangles). Never
    lettered."""
    HUNG.append((m, w, r, 0.0, d))
    e = _eff(effort, r.y0 - 2)
    q = r.grow(-.035)
    w.rect(m, mat, q.u0, q.u1, q.y0, q.y1, d - .015)
    frame(m, w, rim, r, q, d, d - .015 if e else d, returns="i" if e else "")
    w.box(m, rim, r.u0, r.u1, r.y0, r.y1, 0, d, "lrb" + ("t" if r.y1 < TOP else "") if e else "lr")


def blade_sign(m, w, u, y, width=0.7, h=0.6, mat="kit_sign", iron="kit_iron", gap=0.12, d=0.05, effort=None):
    """A blank projecting sign hung from an iron arm, square to the wall at u, its top at y - 0.08.
    Keep y - h above 2.4 m (52 / 36 / 10 triangles)."""
    HUNG.append((m, w, Rect(u - d / 2 - .02, u + d / 2 + .02, y - .08 - h, y + .34), 0.0, gap + width + .06))
    e, t = _eff(effort, y - 3), d / 2
    y1, y0 = y - .08, y - .08 - h
    w.box(m, mat, u - t, u + t, y0, y1, gap, gap + width, "flrbk")
    if e:
        tube(m, w, [(u, y, 0), (u, y, gap + width + .06)], flat_section(.025, .03), iron)
        tube(m, w, [(u, y + .3, .005), (u, y + .015, gap + width * .8)], flat_section(.012, .012), iron, caps=False)
        w.box(m, iron, u - .035, u + .035, y - .08, y + .34, 0, .012)
        for x in (gap + .08, gap + width - .08) if e == 2 else ():
            w.box(m, iron, u - .006, u + .006, y1, y - .01, x - .012, x + .012, "flrk")


def awning(m, w, u0, u1, y, proj=0.95, drop=0.6, valance=0.22, mat="kit_canvas", iron="kit_steel", scallops=0, ribs=2, sides=True, effort=None):
    """A canvas awning: sloping cover from the wall at height y to a front bar proj out and drop
    lower, a valance (straight, or `scallops` cut points), closed or open ends, its bars seen from
    below. Keep y - drop - valance above 2.2 m. Its outline reads from afar: put it on the main
    mesh. 2 m wide 80 / 48 / 20 triangles."""
    HUNG.append((m, w, Rect(u0, u1, y - drop - valance, y), .3, proj + .06))
    e = _eff(effort, y - 3)
    yf, tw = y - drop, Wall(w.a, w.b, tops=True)
    top = [(u0, y, .02), (u0, yf, proj), (u1, yf, proj), (u1, y, .02)]
    tw.face(m, mat, top)
    tw.face(m, mat, top[::-1])
    n = scallops if e else 0
    if n:
        for k in range(n):
            a, b = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
            c = (a + b) / 2
            pts = [(a, yf - valance * .62), ((a + c) / 2, yf - valance * .93), (c, yf - valance), ((b + c) / 2, yf - valance * .93), (b, yf - valance * .62), (b, yf), (a, yf)]
            w.shape(m, mat, pts, proj)
            w.face(m, mat, [(x, z, proj) for x, z in pts[::-1]])
    else:
        q = [(u0, yf - valance, proj), (u1, yf - valance, proj), (u1, yf, proj), (u0, yf, proj)]
        w.face(m, mat, q)
        w.face(m, mat, q[::-1])
    for s, u in ((-1, u0), (1, u1)) if sides else ():
        for q in ([(u, yf, .02), (u, yf, proj), (u, y, .02)], [(u, yf - valance, .02), (u, yf - valance, proj), (u, yf, proj), (u, yf, .02)]):
            w.face(m, mat, q)
            w.face(m, mat, q[::-1])
    if e:
        sec = flat_section(.022, .022)
        for k in range(ribs + 2 if e == 2 else 2):
            u = u0 + .03 + (u1 - u0 - .06) * k / (ribs + 1 if e == 2 else 1)
            tube(m, w, [(u, y - .03, .03), (u, yf - .025, proj - .02)], sec, iron, caps=False)
            if k in (0, ribs + 1) and e == 2:
                tube(m, w, [(u, yf - .03, proj - .03), (u, yf - .03, .02)], sec, iron, caps=False)
        tube(m, w, [(u0 + .012, yf - .022, proj - .018), (u1 - .012, yf - .022, proj - .018)], flat_section(.03, .034), iron)


# ---- more small things on walls and at their foot --------------------------------------------

def flood(m, w, u, y, reach=0.25, mat="kit_black", tilt=40.0, effort=None):
    """A square floodlight on a short arm, looking down at the wall or the yard. 32 / 32 / 10 triangles."""
    e = _eff(effort, y - 2.5)
    a = math.radians(tilt)
    c, s = math.cos(a), math.sin(a)
    if e:
        w.box(m, mat, u - .05, u + .05, y - .05, y + .05, 0, .03, "flrb")
        tube(m, w, [(u, y, .02), (u, y, reach)], flat_section(.025, .025), mat, caps=False)
    R = lambda x, z, t: (u + x, y - s * t - c * z + .02, reach + .04 + c * t - s * z)
    f, b = [(-.11, .08), (.11, .08), (.11, -.08), (-.11, -.08)], .07
    k = .86 if e else 1
    w.face(m, "kit_lamp", [R(x * k, z * k, .062 if e else .06) for x, z in f])
    for (x0, z0), (x1, z1) in zip(f, f[1:] + f[:1]):
        w.face(m, mat, [R(x0, z0, .06), R(x0 * .75, z0 * .75, -b), R(x1 * .75, z1 * .75, -b), R(x1, z1, .06)])
        if e:
            w.face(m, mat, [R(x0 * .86, z0 * .86, .062), R(x0, z0, .06), R(x1, z1, .06), R(x1 * .86, z1 * .86, .062)])


def bell_push(m, w, u, y=1.2, mat="kit_brass", kind="bell", effort=None):
    """Small things beside a door: kind "bell" (a button on a round plate, 14 triangles), "reader" (a
    card reader with its lamp, 10) or "plate" (the square push plate of an automatic door, 10)."""
    if _eff(effort, y) == 0:
        return
    if kind == "bell":
        disc(m, w, u, y, .006, .032, mat, 8)
        w.box(m, "kit_plate", u - .009, u + .009, y - .009, y + .009, .006, .013, "flrt")
    elif kind == "reader":
        w.box(m, "kit_black", u - .024, u + .024, y - .06, y + .06, 0, .02)
        w.rect(m, "kit_signal_red", u - .008, u + .008, y + .03, y + .038, .022)
    else:
        w.box(m, "kit_steel", u - .06, u + .06, y - .06, y + .06, 0, .02)
        w.rect(m, "kit_door_blue", u - .045, u + .045, y - .045, y + .045, .022)


def sleeve_grille(m, w, r, mat="kit_bronze", fins=5, effort=None):
    """The flush grille of an air conditioner built into the wall under a flat's window (0.65 x 0.42 m):
    a thin rim, fins and the dark behind them. 26 / 16 / 2 triangles. One in a window: ac_unit()."""
    e = _eff(effort, r.y0)
    w.rect(m, "kit_dark" if e else mat, r.u0, r.u1, r.y0, r.y1, .006)
    if not e:
        return
    frame(m, w, mat, r, r.grow(-.025), .02, returns="o" if e == 2 else "")
    n = fins if e == 2 else 3
    q = r.grow(-.025)
    for i in range(n):
        y = q.y0 + q.h * (i + .5) / n
        w.rect(m, mat, q.u0, q.u1, y - q.h / n * .3, y + q.h / n * .3, .014)


def display_case(m, w, r, mat="kit_bronze", paper="kit_plate", d=0.08, sheets=(2, 2), effort=None):
    """A glazed notice or poster case, its papers blank: rim, dark back, sheets. sheets: (columns,
    rows). 0.75 x 1.35 m 38 / 32 / 24 triangles."""
    e = _eff(effort, r.y0)
    q = r.grow(-.045)
    w.box(m, mat, r.u0, r.u1, r.y0, r.y1, 0, d - .02 * (e == 2), "lr" + ("t" if r.y1 < TOP else "") + ("b" if r.y0 > LOW else ""))
    frame(m, w, mat, r, q, d, d - .02, returns="io" if e == 2 else "i")
    w.rect(m, "glass_dark", q.u0, q.u1, q.y0, q.y1, d - .02)
    nu, ny = sheets
    for i in range(nu) if e else ():
        for j in range(ny):
            a, b = q.u0 + q.w * (i + .12) / nu, q.u0 + q.w * (i + .88) / nu
            c, f = q.y0 + q.h * (j + .1 + .06 * ((i + j) % 2)) / ny, q.y0 + q.h * (j + .92) / ny
            w.rect(m, paper, a, b, c, f, d - .017)


def boot_scraper(m, w, u, o=0.12, y=0.0, mat="kit_iron", width=0.22):
    """The iron boot scraper beside old steps, let into the pavement o out from the wall (20)."""
    for x in (u - width / 2, u + width / 2):
        w.box(m, mat, x - .008, x + .008, y, y + .16, o - .008, o + .008, "flr")
        w.rect(m, mat, x - .02, x + .02, y + .15, y + .175, o + .009)
    w.box(m, mat, u - width / 2, u + width / 2, y + .07, y + .11, o - .003, o + .003, "ft")


def cheek_coping(m, w, u, run, width=0.3, over=0.03, h=0.05, mat="trim_stone", effort=None):
    """The coping on the low wall beside a flight of steps, following it down: u is the cheek wall's
    middle, run its top line as (o, y) points from the house outward, level pieces and slopes. 14
    triangles for a level and a slope."""
    e, a, b = _eff(effort, run[0][1]), u - width / 2 - over, u + width / 2 + over
    t = Wall(w.a, w.b, tops=True)
    pts = list(run)
    (o0, y0), (o1, y1) = pts[-2], pts[-1]
    pts[-1] = (o1 + over, y1 + (y1 - y0) / ((o1 - o0) or 1) * over)
    for (oa, ya), (ob, yb) in zip(pts, pts[1:]):
        t.face(m, mat, [(a, yb + h, ob), (b, yb + h, ob), (b, ya + h, oa), (a, ya + h, oa)])
        for x in (a, b) if e else ():
            q = [(x, ya, oa), (x, yb, ob), (x, yb + h, ob), (x, ya + h, oa)]
            t.face(m, mat, q if x == a else q[::-1])
    o, y = pts[-1]
    t.rect(m, mat, a, b, y, y + h, o)


def grating(m, w, u0, u1, o0=0.02, o1=0.5, y=0.0, kind="bars", mat="kit_steel", rim="trim_concrete", effort=None):
    """An area grating or cellar light let into the pavement at the foot of a wall: a kerb flush with the
    ground, bars over the dark ("bars"), a pair of steel cellar doors ("doors") or round lens
    glass ("lens"). It lies 1 to 2 cm up. 1.4 x 0.45 m 66 / 36 / 36 triangles."""
    e = _eff(effort, y)
    t = Wall(w.a, w.b, tops=True)
    b = .06
    top = lambda mt, a, c, d, f, yy: w.face(m, mt, [(a, yy, f), (c, yy, f), (c, yy, d), (a, yy, d)])
    t.box(m, rim, u0 - b, u1 + b, y, y + .012, o0, o1 + b, "flrt")
    if kind == "doors":
        c = (u0 + u1) / 2
        for a, d in ((u0, c - .005), (c + .005, u1)):
            t.box(m, mat, a, d, y + .012, y + .024, o0, o1, "flrt")
            if e:
                top("kit_dark", (a + d) / 2 - .05, (a + d) / 2 + .05, o1 - .12, o1 - .09, y + .026)
        return
    top("kit_dark", u0, u1, o0, o1, y + .015)
    if kind == "lens":
        nu, no = (max(1, round((u1 - u0) / .14)), max(1, round((o1 - o0) / .14))) if e else (1, 1)
        for i in range(nu):
            for j in range(no):
                x, z = u0 + (u1 - u0) * (i + .5) / nu, o0 + (o1 - o0) * (j + .5) / no
                w.face(m, "glass_teal" if "glass_teal" in G.PLAIN else "kit_grey",
                        [(x + .05 * math.cos(math.pi * k / 3), y + .018, z - .05 * math.sin(math.pi * k / 3)) for k in range(6)])
        return
    n = max(2, round((u1 - u0) / (.05 if e == 2 else .1)))
    for i in range(1, n):
        x = u0 + (u1 - u0) * i / n
        top(mat, x - .007, x + .007, o0, o1, y + .02)
    for z in ((o0 + o1) / 2,) if e == 2 else ():
        top(mat, u0, u1, z - .006, z + .006, y + .021)


def cellar_bulkhead(m, w, u, width=1.3, out=1.4, h=0.75, y=0.0, mat="trim_concrete", door_mat="kit_green", iron="kit_iron", small=None, effort=None):
    """The sloping cellar doors behind an old house: two cheeks, the pair of boarded or steel leaves
    leaning on them, hinges and handles. The body (m) stands far out: the main mesh; small= takes the
    rest. 100 / 32 / 16 triangles."""
    e = _eff(effort, y)
    a, b, s, t = u - width / 2, u + width / 2, small or m, Wall(w.a, w.b, tops=True)
    prof = [(0, y), (out, y), (out, y + .12), (.02, y + h), (0, y + h)]
    t.bracket(m, mat, prof, a, b)
    L = math.hypot(out - .02, h - .12)
    d, n = ((.02 - out) / L, (h - .12) / L), ((h - .12) / L, (out - .02) / L)
    P = lambda x, k, z: (x, y + .12 + d[1] * k * L + n[1] * z, out + d[0] * k * L + n[0] * z)
    for x0, x1, sg in ((a + .07, u - .004, 1), (u + .004, b - .07, -1)):
        q = [(x0, .04), (x1, .04), (x1, .96), (x0, .96)]
        t.face(s, door_mat, [P(x, k, .035) for x, k in q])
        for (xa, ka), (xb, kb) in zip(q, q[1:] + q[:1]) if e else ():
            t.face(s, door_mat, [P(xa, ka, 0), P(xb, kb, 0), P(xb, kb, .035), P(xa, ka, .035)])
        if e == 2:
            for i in range(1, 4):
                x = x0 + (x1 - x0) * i / 4
                t.face(s, "kit_dark", [P(x - .003, .05, .037), P(x + .003, .05, .037), P(x + .003, .95, .037), P(x - .003, .95, .037)])
            hx = x0 if sg > 0 else x1
            for k in (.2, .78):
                q2 = sorted((hx, hx + sg * .4))
                t.face(s, iron, [P(q2[0], k - .02, .041), P(q2[1], k - .02, .041), P(q2[1], k + .02, .041), P(q2[0], k + .02, .041)])
            x = u - sg * .07
            tube(s, t, [P(x, .42, .035), P(x, .42, .07), P(x, .5, .07), P(x, .5, .035)], flat_section(.014, .014), iron, caps=False)


def flagpole(m, w, u, y, length=3.6, rake=35.0, mat="kit_white", banner=None, banner_size=(0.9, 3.0), iron="kit_iron", ball="kit_brass", effort=None):
    """A flagpole leaning out from the wall at `rake` degrees up, in its iron socket with a ball on
    its end; banner: the colour of a plain cloth hanging from it or, with rake=0, a banner between
    two level arms (banner_size: how far out, how long). Nothing on the cloth. 106 / 48 / 23 triangles."""
    e = _eff(effort, y - 2.5)
    c, s = math.cos(math.radians(rake)), math.sin(math.radians(rake))
    P = lambda t, x=0.0: (u + x, y + s * t, .05 + c * t)
    sec = round_section(.03 if rake else .02, (8, 6, 3)[2 - e])
    tube(m, w, [P(0), P(length if rake else banner_size[0] + .1)], sec, mat if rake else iron, caps=(False, not rake or not e))
    if rake:
        lathe(m, w, P(length + .03), [(.0, -.05), (.05, 0), (0, .05)] if e < 2 else [(0, -.055), (.045, -.03), (.055, 0), (.045, .03), (0, .055)], ball, sides=6, back=True)
    if e:
        w.box(m, iron, u - .08, u + .08, y - .16, y + .16, 0, .02, "flrb")
        tube(m, w, [P(-.03), P(.28)], round_section(.045, 6 if e == 2 else 4), iron)
        if e == 2 and rake:                                   # the cleat below it
            w.box(m, iron, u - .012, u + .012, y - 1.0, y - .84, .03, .045)
    if banner:
        W, L = banner_size
        o0, o1 = (.14, .14 + W) if not rake else (.05 + c * length * .35, .05 + c * length * .95)
        top = (lambda o: y - .02) if not rake else (lambda o: y + s * (o - .05) / c - .03)
        if not rake:
            tube(m, w, [(u, y - L, .02), (u, y - L, W + .15)], sec, iron, caps=(False, True))
            if e:
                w.box(m, iron, u - .05, u + .05, y - L - .1, y - L + .1, 0, .02, "flrb")
        n = 4 if e == 2 and rake else 1
        for i in range(n):                                    # hanging in soft folds from a raked pole
            f = lambda k: .05 * math.sin(k * 2.2) if n > 1 else 0.0
            a, b = o0 + (o1 - o0) * i / n, o0 + (o1 - o0) * (i + 1) / n
            low = (lambda o: y - L + .02) if not rake else (lambda o: top(o) - L * .5)
            q = [(u, top(a), a), (u + f(i), low(a), a), (u + f(i + 1), low(b), b), (u, top(b), b)]
            for a_, b_, c_ in ((0, 1, 2), (0, 2, 3)):          # the same two triangles on both sides
                w.face(m, banner, [q[a_], q[b_], q[c_]])
                w.face(m, banner, [q[a_], q[c_], q[b_]])


def vine(m, w, r, share=0.5, clear=(), leaf=0.15, seed="vine", mats=("kit_vine", "kit_vine_dark"), stem="kit_stem", from_=None, ragged=0.35, effort=None):
    """Ivy or creeper on a wall over the Rect r: leaves folded along the middle (2 triangles),
    hanging point down and tilted out, thicker toward the foot and ragged at the edges, over a few
    dark stems. share: how much of the wall it covers. clear: Rects it keeps off (windows, doors,
    lamps). seed: building or string: the same leaves on every machine. from_: places along the wall
    where it comes out of the ground (default: one every 1.6 m). About 75 / 30 / 9 leaves a square metre
    at share 1; 2.4 x 2 m at the default share 378 / 154 / 42 triangles."""
    e = _eff(effort, r.y0)
    R = rng(seed, "vine")
    roots = list(from_) if from_ else [r.u0 + r.w * (i + .5) / max(1, round(r.w / 1.6)) for i in range(max(1, round(r.w / 1.6)))]
    size = leaf * (1.0, 1.5, 2.6)[2 - e]
    free = lambda u, y, k: r.u0 + k < u < r.u1 - k and r.y0 <= y < r.y1 and not any(c.u0 - k < u < c.u1 + k and c.y0 - k < y < c.y1 + k * 1.4 for c in clear)
    if e:
        for x in roots:                                       # stems: a wandering line and its forks
            for j in range(3 if e == 2 else 1):
                u, y, pts = x + (j - 1) * .05, r.y0, []
                lean_ = (j - 1) * .28
                while y < r.y0 + r.h * (.55 + .4 * R.random()) and free(u, y + .01, .02):
                    pts.append((u, y))
                    y += .3
                    u += lean_ * .3 + (R.random() - .5) * .14
                for (ua, ya), (ub, yb) in zip(pts, pts[1:]):
                    k = .014 * (1 - .6 * (ya - r.y0) / r.h)
                    w.face(m, stem, [(ua - k, ya, .012), (ua + k, ya, .012), (ub + k * .8, yb, .012), (ub - k * .8, yb, .012)])
    n = int(r.w * r.h * share * (75, 30, 9)[2 - e] * (.15 / leaf) ** 2)
    phase = [R.random() * 6.28 for _ in range(4)]
    edge = lambda u: r.y0 + r.h * (1 - ragged * (.5 + .28 * math.sin(u * 2.1 + phase[0]) + .22 * math.sin(u * 5.3 + phase[1])))
    side = lambda y: r.w * .12 * ragged * (1 + math.sin(y * 3.1 + phase[2]))
    tries = 0
    while n > 0 and tries < 40000:
        tries += 1
        u, y = r.u0 + r.w * R.random(), r.y0 + r.h * R.random() ** 1.15
        near = min(abs(u - x) for x in roots)
        if y > edge(u) or not r.u0 + side(y) < u < r.u1 - side(y) or not free(u, y, size * .5):
            continue
        thin = math.sin(u * 3.7 + y * 2.9 + phase[3]) + math.sin(y * 4.1 - u * 1.7)
        if R.random() < (.45 if thin < -.5 else 0) + .1 * near:
            continue
        n -= 1
        k = size * (.75 + .5 * R.random())
        a = -math.pi / 2 + (R.random() - .5) * 1.5
        out, tilt = .02 + .1 * R.random() ** 2, .2 + .5 * R.random()
        d, s = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        P = lambda t, x, o: (u + d[0] * t * k + s[0] * x * k, y + d[1] * t * k + s[1] * x * k, out + o * k)
        base, tip = P(-.5, 0, 0), P(.5, 0, tilt)
        L_, R_ = P(-.08, .46, tilt * .3 - .1), P(-.08, -.46, tilt * .3 - .1)
        mt = mats[0] if R.random() < .62 else mats[1]
        if e == 2:
            w.face(m, mt, [base, R_, tip])
            w.face(m, mt, [base, tip, L_])
        else:
            w.face(m, mt, [base, R_, tip, L_])


def _ivy_leaf(m, w, mat, u, y, k, a, out, tilt):
    """One leaf of k metres on the wall, its tip toward the angle a, folded along the rib. 2 triangles."""
    d, s = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    P = lambda t, x, o: (u + d[0] * t * k + s[0] * x * k, max(y + d[1] * t * k + s[1] * x * k, .01), out + o * k)
    base, tip = P(-.5, 0, 0), P(.5, 0, tilt)
    w.face(m, mat, [base, P(-.12, -.42, tilt * .3 - .1), tip])
    w.face(m, mat, [base, tip, P(-.12, .42, tilt * .3 - .1)])


def ivy(mesh, w, top, clear=(), seed="ivy", mat="morse_vine", leaves=("kit_vine", "kit_vine_dark"), cell=.55, thick=.115):
    """Old ivy on a whole wall. Main mesh: one ragged green sheet that grows out of the ground up to top(u) metres,
    thinner and with more gaps toward its upper edge, round the Rects in `clear` (src/foliage.js paints its leaves:
    the material must be of the kind `greens`). Detail tier: big leaves along its rim. Close tier: leaves over rim and face and
    shoots that run up past it. A wall of 20 x 12 m half covered: 420 / 610 / 2,800 triangles."""
    R = rng(seed, "ivy")
    nu, ny = max(1, round(w.L / cell)), int(max(top(w.L * i / 40) for i in range(41)) / cell) + 2
    cu, tab = w.L / nu, [[R.random() for _ in range(64)] for _ in range(64)]

    def noise(x, y):
        i, j = math.floor(x), math.floor(y)
        f, g = (t * t * (3 - 2 * t) for t in (x - i, y - j))
        q = lambda a, b: tab[(i + a) % 64][(j + b) % 64]
        return (q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - g) + (q(0, 1) * (1 - f) + q(1, 1) * f) * g
    blocked = lambda u, y, k=.0: any(c.u0 - k < u < c.u1 + k and c.y0 - k < y < c.y1 + k for c in clear)

    def grows(i, j):
        u, y = i * cu, j * cell
        t = top(u)
        return y < t and not blocked(u, y, .16) and noise(u / 1.5 + 9, y / 1.5) + .45 * (noise(u / .7, y / .7) - .5) < 1.02 - .55 * (y / t) ** 2
    on = {(i, j) for i in range(nu + 1) for j in range(ny + 1) if grows(i, j)}
    near = lambda i, j: ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1))
    seen, todo = set(), [p for p in on if p[1] <= 1]                # only what hangs together with its foot
    while todo:
        p = todo.pop()
        if p in seen or p not in on:
            continue
        seen.add(p)
        todo += near(*p)
    on = seen
    cut = {}

    def edge(p, q):
        """Where the rim crosses the line from the grown corner p to the bare corner q."""
        if (p, q) not in cut:
            t = .15 + .75 * R.random()
            while t > .12 and blocked((p[0] + (q[0] - p[0]) * t) * cu, (p[1] + (q[1] - p[1]) * t) * cell, .05):
                t -= .1
            cut[p, q] = ((p[0] + (q[0] - p[0]) * t) * cu, (p[1] + (q[1] - p[1]) * t) * cell)
        return cut[p, q]
    full, rim, face = set(), [], []
    for j in range(ny):
        for i in range(nu):
            c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            k = sum(p in on for p in c)
            if k == 4:
                full.add((i, j))
                face.append((i, j))
            elif k:
                pts, ends = [], []
                for p, q in zip(c, c[1:] + c[:1]):
                    if p in on:
                        pts.append((p[0] * cu, p[1] * cell))
                    if (p in on) != (q in on):
                        ends.append(edge(p, q) if p in on else edge(q, p))
                        pts.append(ends[-1])
                w.face(mesh, mat, [(u, y, thick) for u, y in pts])
                if k == 1 or len(ends) == 2:
                    rim.append(ends[:2])
                else:
                    rim += [ends[:2], ends[2:]]
    while full:                                                     # what is wholly grown over, in large rectangles
        i, j = min(full, key=lambda p: (p[1], p[0]))
        a = i
        while (a + 1, j) in full:
            a += 1
        b = j
        while all((k, b + 1) in full for k in range(i, a + 1)):
            b += 1
        full -= {(k, l) for k in range(i, a + 1) for l in range(j, b + 1)}
        w.face(mesh, mat, [(i * cu, j * cell, thick), ((a + 1) * cu, j * cell, thick), ((a + 1) * cu, (b + 1) * cell, thick), (i * cu, (b + 1) * cell, thick)])
    shade = lambda: leaves[R.random() > .6]
    down = lambda: -math.pi / 2 + (R.random() - .5) * 2.2
    for (u0, y0), (u1, y1) in rim:
        L = math.hypot(u1 - u0, y1 - y0)
        for tier, step, size, wide in ((mesh.detail, .24, .21, .1), (mesh.close, .075, .13, .26)):
            for _ in range(int(L / step + R.random())):
                t = R.random()
                u, y = u0 + (u1 - u0) * t + (R.random() - .5) * wide, y0 + (y1 - y0) * t + (R.random() - .5) * wide
                k = size * (.75 + .5 * R.random())
                if .05 < u < w.L - .05 and y > .05 and not blocked(u, y, k * .45):
                    _ivy_leaf(tier, w, shade(), u, y, k, down(), thick - .06 * R.random(), .2 + .4 * R.random())
    m = mesh.close
    for i, j in face:                                               # over the sheet: standing off it, in clumps
        for _ in range(int(4.5 * noise(i * .7, j * .7 + 20) + R.random())):
            _ivy_leaf(m, w, shade(), (i + R.random()) * cu, (j + R.random()) * cell, .13 * (.8 + .6 * R.random()), down(), thick + .01 + .07 * R.random(), .3 + .5 * R.random())
    for (u, y), _ in rim[::7]:                                       # shoots that run on over the bare wall
        a, n = math.pi / 2 + (R.random() - .5) * 1.8, 4 + int(7 * R.random())
        for q in range(n):
            u, y, a = u + math.cos(a) * .09, y + math.sin(a) * .09, a + (R.random() - .5) * .5
            if not .08 < u < w.L - .08 or y < .1 or blocked(u, y, .08):
                break
            _ivy_leaf(m, w, shade(), u, y, .11 - .005 * q, a + (.9 if q % 2 else -.9), .03, .4)


def sprigs(m, c, r, y0, h, prof, seed, mats=("kit_vine", "kit_vine_dark"), n=40, size=.1, blossom=False):
    """Close tier: single leaves that stand out of a round shrub or a cushion of flowers and break its outline. c: plan point,
    prof: the (share of r, share of h) its body was turned from (lathe()), the top last. blossom: small level petals
    on its upper side instead. 2 triangles each."""
    R, w = rng(seed, "sprigs"), at_point(c, tops=True)
    for k in range(n):
        t, a = (k + R.random()) / n * (len(prof) - 1), k * 2.39996
        i = min(int(t), len(prof) - 2)
        q, v = (prof[i][j] + (prof[i + 1][j] - prof[i][j]) * (t - i) for j in (0, 1))
        if blossom and v < .35:
            continue
        up = .25 + .75 * v
        N = _unit((math.cos(a) * (1.15 - up), up, math.sin(a) * (1.15 - up)))
        e = _unit((-math.sin(a) + (R.random() - .5) * 1.4, (R.random() - .5) * .6, math.cos(a)))       # across the leaf
        d = _unit(_cross(N, e))
        d = d if d[1] > 0 else tuple(-x for x in d)
        k_, lift = size * (.75 + .5 * R.random()), .15 if blossom else .5 + .6 * R.random()
        P = (math.cos(a) * r * q, y0 + h * v, math.sin(a) * r * q)
        at = lambda s, x: tuple(P[j] - N[j] * .015 + (d[j] + N[j] * lift) * s * k_ + e[j] * x * k_ for j in range(3))
        A, B, C, D = at(0, 0), at(.42, .3), at(1, 0), at(.42, -.3)
        f = (A, B, C, D) if _dot(_cross([x - y for x, y in zip(B, A)], [x - y for x, y in zip(C, A)]), N) > 0 else (A, D, C, B)
        mat = mats[int(R.random() * len(mats))]
        w.face(m, mat, f[:3])
        w.face(m, mat, (f[0], f[2], f[3]))


def planting(m, line, y=0.0, depth=0.6, out=0.05, pitch=0.35, h=0.45, seed="bed", kinds=("grass", "shrub"), edge="trim_stone", effort=None):
    """A planted strip at the foot of a wall: soil in a low kerb, tufts of grass (6 folded blades) and
    small shrubs (a five-sided dome) in a staggered row. line: as in sweep(); depth: how wide the bed;
    out: where it starts. Less than 0.3 m out for the close tier, else the detail tier. 2 m 124 / 71 / 40
    triangles."""
    e = _eff(effort, y)
    R = rng(seed, "planting")
    pts = plan_line(line)
    for w in bow(pts):
        t = Wall(w.a, w.b, tops=True)
        if edge:
            t.box(m, edge, 0, w.L, y, y + .09, out + depth - .07, out + depth, "flrt")
        t.box(m, "kit_soil", 0, w.L, y, y + .05, out, out + depth - .07, "t" + ("" if edge else "flr"))
        n = max(1, int(w.L / pitch))
        for i in range(n):
            u, o = w.L * (i + .3 + .4 * R.random()) / n, out + (depth - .07) * (.32 + .36 * (i % 2)) + .05 * (R.random() - .5)
            k = h * (.75 + .5 * R.random())
            rr = min(k * .5, o - out, out + depth - .07 - o, .3)
            if kinds[int(R.random() * len(kinds)) % len(kinds)] == "grass" or e == 0:
                b = (6, 4, 3)[2 - e]
                for j in range(b):
                    a = 2 * math.pi * (j + R.random() * .5) / b
                    d = (math.cos(a), math.sin(a))
                    s = (-d[1] * .035 * k / .45, d[0] * .035 * k / .45)
                    x, z = d[0] * max(rr, .08) * .9, d[1] * max(rr, .08) * .9
                    q = [(u + s[0], y + .04, o + s[1]), (u - s[0], y + .04, o - s[1]), (u + x, y + k * (.75 + .25 * R.random()), o + z)]
                    for f in (q, q[::-1]):
                        w.face(m, "kit_grass" if j % 2 else "kit_vine", f)
            else:
                lathe(m, t, (u, y + .03, o), [(max(rr, .1) * .8, 0), (max(rr, .1), k * .35), (max(rr, .1) * .6, k * .75), (0, k * .9)] if e == 2
                        else [(max(rr, .1), 0), (max(rr, .1) * .8, k * .55), (0, k * .85)], "kit_shrub" if i % 3 else "kit_shrub_dark", sides=6 if e == 2 else 5,
                                turn=60 * R.random(), back=True)


def spider(m, w, c, r=0.16, mat="kit_steel", arms=4, effort=None):
    """The four-armed fitting that holds the corners of glass panes, its stem starting at c = (u, y, o)
    and reaching o + 0.1 out of the wall: stem, arms, discs. 50 / 34 / 24 triangles."""
    e = _eff(effort, c[1] - 2)
    u, y, o = c
    if e:
        tube(m, w, [(u, y, o), (u, y, o + .06)], round_section(.018, 4), mat)
    for k in range(arms):
        a = math.pi / 4 + 2 * math.pi * k / arms
        p = (u + r * math.cos(a), y + r * math.sin(a), o + .09)
        tube(m, w, [(u, y, o + .05), p], [(.009, -.008), (0, .01), (-.009, -.008)], mat, caps=False)
        if e == 2:
            disc(m, w, p[0], p[1], o + .1, .03, mat, 6)


def cresting(m, line, y, h=0.28, pitch=0.55, mat="copper", kind="leaf", out=0.0, ends=None, effort=None):
    """Ornamental cresting along a cornice or a ridge: a row of "leaf" (knobbed leaves, 10 triangles
    each), "spike" (iron points on a rail) or "loop" (iron loops), standing on height y and seen from
    both sides. ends: height of a taller finial on every corner of the line. Its effort 0 (2 each) is
    for the detail tier: it stands against the sky. 3 m 166 / 142 / 126 triangles."""
    e = _eff(effort, y)
    pts = plan_line(line)
    sweep(m, line, [(-.025, 0), (.025, 0), (.025, .04), (-.025, .04)] if e else [(.02, 0), (.02, .05)], mat, y, out, tops=True)
    for w, u in spaced(pts, pitch * (1 if e else 1.5), pitch * .3, out):
        t = Wall(w.a, w.b, tops=True)
        if kind == "leaf":
            q = [(u - .06 * h, y + .04), (u + .06 * h, y + .04), (u + .3 * h, y + .5 * h), (u + .16 * h, y + .82 * h), (u, y + h), (u - .16 * h, y + .82 * h), (u - .3 * h, y + .5 * h)]
            if e == 2:
                c = (u, y + .55 * h)
                for z in (1, -1):
                    for a, b in zip(q[1:], q[2:] + q[:1]):
                        f = [a + (0.0,), b + (0.0,), c + (z * .22 * h,)]
                        t.face(m, mat, f if z > 0 else f[::-1])
            else:
                f = [q[i] + (0.0,) for i in ((0, 1, 2, 4, 6) if e else (0, 2, 4, 6))]
                t.face(m, mat, f)
                t.face(m, mat, f[::-1])
        elif kind == "spike":
            finial(m, t, (u, y + .03, 0), "spear", mat, h * .25, e)
        else:
            n = 6 if e == 2 else 4
            p = [(u + pitch * .46 * math.cos(math.pi * k / n), y + .03 + h * math.sin(math.pi * k / n), 0) for k in range(n + 1)]
            tube(m, t, p, flat_section(.012, .02) if e else [(0, .01), (0, -.01)], mat, caps=False)
    for p in pts if ends else ():
        finial(m, at_point(p, tops=True), (0, y, 0), "ball" if ends < .4 else "urn", mat, ends * (.4 if ends < .4 else .24), e)


# ---- roofs -----------------------------------------------------------------------------------
# On a roof use at_point(c, eu): u along eu, o to its right, y from the ground as everywhere.

def ring(c, eu, hu, hv):
    """The plan corners of a rectangle centred on c, half sizes hu along eu and hv across, outside on
    the right: for sweep(..., closed=True) round a chimney or a curb."""
    ev = (-eu[1], eu[0])
    return [(c[0] + a * hu * eu[0] + b * hv * ev[0], c[1] + a * hu * eu[1] + b * hv * ev[1]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def coping(m, line, y, width=0.36, over=0.05, h=0.09, mat="trim_stone", every=1.2, joint="kit_mortar", closed=False, tops=False, peak=0.0, effort=None):
    """A stone or metal coping on a parapet, its foot at y: line runs along the parapet's outer face,
    width is the parapet's thickness. Drips both sides, a joint every `every` metres (0 = none).
    peak: height of a ridge along its middle (a free-standing wall's capstone; tops=True to see it).
    8 triangles a wall and 2 a joint. Along a gable: gable_coping()."""
    e, mat = _eff(effort, y), laid(mat)
    sweep(m, line, coping_profile(width, over, h, peak=peak) if e or peak else [(0, 0), (over, 0), (over, h)], mat, y, closed=closed, tops=tops)
    pts = plan_line(line)
    for w, u in spaced(pts + pts[:1] if closed else pts, every, 0, over) if every and e else ():
        w.rect(m, joint, u - .005, u + .005, y + .012, y + h, .003)


def scupper(m, w, u, y, width=0.3, h=0.16, mat="kit_lead", box=True, effort=None):
    """A roof drain through the parapet: flanged opening, dark throat, and a leader box under it to
    head a downspout (26 / 20 / 12 triangles). y: the foot of the opening."""
    e, b = _eff(effort, y), width / 2
    w.rect(m, "kit_dark", u - b, u + b, y, y + h, .006)
    if e:
        frame(m, w, mat, Rect(u - b - .04, u + b + .04, y - .04, y + h + .04), Rect(u - b, u + b, y, y + h), .014, returns="i" if e == 2 else "")
    if box:
        w.bracket(m, mat, [(0, y - .42), (.1, y - .42), (.17, y - .26), (.17, y - .05)], u - b * .8, u + b * .8)


def roof_hatch(m, c, eu, y, size=(0.8, 0.95), h=0.32, mat="kit_steel", effort=None):
    """A roof hatch: insulated curb, overhanging lid, handle (42 / 42 / 18 triangles)."""
    w, (a, b) = at_point(c, eu, tops=True), size
    e = _eff(effort, y)
    w.box(m, mat, -a / 2, a / 2, y, y + h, -b / 2, b / 2, "flrk")
    w.box(m, mat, -a / 2 - .04, a / 2 + .04, y + h - .03, y + h + .05, -b / 2 - .04, b / 2 + .04, "flrkt")
    if e:
        tube(m, w, [(-.08, y + h + .05, b / 2 - .1), (-.08, y + h + .11, b / 2 - .1), (.08, y + h + .11, b / 2 - .1), (.08, y + h + .05, b / 2 - .1)],
                flat_section(.02, .02), mat, caps=False)


def vent_stack(m, c, y, h=0.6, r=0.055, mat="kit_lead", sides=8, effort=None):
    """A plumbing vent: pipe with a flashing cone and an open top (70 / 28 / 16 triangles)."""
    e = _eff(effort, y)
    n = sides if e == 2 else 6
    lathe(m, at_point(c, tops=True), (0, y, 0), [(r * 2.4, 0), (r * 1.15, .12), (r, .12), (r, h), (r * .75, h)] if e == 2 else [(r * 2.4, 0), (r, .12), (r, h)]
            if e else [(r, 0), (r, h)], mat, sides=n, back=True, caps=False)
    disc_up(m, c, y + h, r * (.75 if e == 2 else 1), "kit_dark", n)


def disc_up(m, c, y, r, mat, sides=8):
    """A flat disc looking up at height y (sides - 2 triangles)."""
    w = at_point(c, tops=True)
    w.face(m, mat, [(r * math.sin(2 * math.pi * k / sides), y, r * math.cos(2 * math.pi * k / sides)) for k in range(sides)])


def mushroom_fan(m, c, y, r=0.38, mat="kit_alum", effort=None):
    """A mushroom roof exhaust: square curb, throat, wide spun cap (140 / 96 / 50 triangles)."""
    e = _eff(effort, y)
    n = {2: 12, 1: 8, 0: 6}[e]
    w = at_point(c, tops=True)
    a = r * .72
    w.box(m, "kit_lead", -a, a, y, y + .22, -a, a, "flrkt")
    lathe(m, w, (0, y + .22, 0), [(r * .6, 0), (r * .6, .12)], "kit_dark", sides=n, back=True, caps=False)
    lathe(m, w, (0, y + .3, 0), [(r * .62, .03), (r, 0), (r, .09), (r * .72, .22), (r * .2, .27)] if e else [(r * .6, .02), (r, 0), (r * .5, .25)], mat, sides=n, back=True)


def duct(m, path, w_h=(0.5, 0.4), mat="kit_steel", every=1.5, legs=True, foot=None, effort=None):
    """Rectangular sheet-metal ductwork along (x east, y north, height) points (its centre line),
    mitred elbows, standing seams about `every` metres, and small legs down to the roof at height
    foot. A 4 m run with one elbow 68 / 68 / 20 triangles."""
    e = _eff(effort, path[0][2])
    w = at_point((0, 0), tops=True)
    p = [(x, h, -yy) for x, yy, h in path]
    a, b = w_h
    tube(m, w, p, flat_section(a, b), mat)
    for u, v in zip(p, p[1:]) if e else ():
        L = math.dist(u, v)
        d = _unit(_v(v, u, -1))
        n = max(1, round(L / every))
        for k in range(n + 1):
            s = min(max(L * k / n, .02), L - .02)
            q = _v(u, d, s)
            if e == 2 or k in (0, n):
                tube(m, w, [_v(q, d, -.012), _v(q, d, .012)], flat_section(a + .05, b + .05), mat)
            if legs and foot is not None and e == 2 and 0 < k < n and abs(d[1]) < .2:
                sd = (-d[2], 0, d[0])
                for g in (-1, 1):
                    t = _v(q, sd, g * a * .42)
                    tube(m, w, [(t[0], foot, t[2]), (t[0], t[1] - b / 2, t[2])], flat_section(.04, .04), mat, caps=False)


def louvred_housing(m, c, eu, y, size=(1.6, 1.2), h=1.2, mat="kit_steel", effort=None):
    """A rooftop penthouse vent: a box louvred on all four sides under an overhanging lid (132 / 108 /
    92 triangles)."""
    e = _eff(effort, y)
    rr = ring(c, eu, size[0] / 2, size[1] / 2)
    for i in range(4):
        s = Wall(rr[i], rr[(i + 1) % 4], tops=True)
        s.box(m, mat, .04, s.L - .04, y, y + .2, 0, .05, "ft")
        n = max(3, round((h - .2) / (.13, .19, .3)[2 - e]))
        p = (h - .2) / n
        s.rect(m, "kit_dark", 0, s.L, y + .2, y + h, 0)
        for k in range(n):
            s.face(m, mat, [(.04, y + .2 + k * p, .055), (s.L - .04, y + .2 + k * p, .055), (s.L - .04, y + .2 + (k + .8) * p, .005), (.04, y + .2 + (k + .8) * p, .005)])
        at_point(rr[i], eu, tops=True).box(m, mat, -.06, .06, y, y + h, -.06, .06, "flrk")
    a = at_point(c, eu, tops=True)
    a.box(m, mat, -size[0] / 2 - .12, size[0] / 2 + .12, y + h, y + h + .1, -size[1] / 2 - .12, size[1] / 2 + .12, "flrktb")


def ladder(m, w, u, y0, y1, mat="kit_steel", width=0.42, off=0.18, over=0.9, cage=False, effort=None):
    """A fixed steel ladder up a wall, its rails running `over` metres past the roof edge at y1 and
    bending in; rungs 0.3 m apart; stand-offs; cage: hoops and three straps from 2.4 m up.
    4 m high 208 / 116 / 66 triangles, with a cage 448 / 248 / 66."""
    e = _eff(effort, y0 + 2)
    b = width / 2
    s = flat_section(.02, .06)
    for sg in (-1, 1):
        path = [(u + sg * b, y0, off), (u + sg * b, y1 + over, off)]
        if over:
            path += [(u + sg * b, y1 + over + .1, off - .15), (u + sg * b, y1 + over, off - .4), (u + sg * b, y1, off - .4)][:3 if e == 2 else 1]
        tube(m, w, path, s, mat)
        for k in range(max(2, round((y1 - y0) / 1.8))) if e else ():
            y = y0 + .3 + (y1 - y0 - .6) * k / max(1, round((y1 - y0) / 1.8) - 1)
            w.box(m, mat, u + sg * b - .01, u + sg * b + .01, y - .02, y + .02, 0, off - .03, "lrtb" if e == 2 else "lrb")
    n = int((y1 - y0) / .3)
    for k in range(1, n + 1):
        y = y0 + .3 * k
        w.box(m, mat, u - b, u + b, y - .011, y + .011, off - .011, off + .011, "fktb" if e == 2 else "fb" if e else "f")
    if cage and e:
        r, m0 = .36, max(y0, 2.4)
        hoops = max(2, round((y1 + over - m0) / .95))
        arc = [(u + r * math.cos(t), off + .05 + (r * 1.6) * math.sin(t)) for t in [math.pi * k / 6 for k in range(7)]]
        for k in range(hoops + 1):
            y = m0 + (y1 + over - m0) * k / hoops
            tube(m, w, [(a, y, o) for a, o in arc[::1 if e == 2 else 2]], flat_section(.008, .05), mat, caps=False)
        for a, o in (arc[1], arc[3], arc[5]):
            tube(m, w, [(a, m0, o), (a, y1 + over, o)], flat_section(.05, .008), mat, caps=False)


def skylight(m, c, eu, y, size=(1.2, 1.8), curb=0.25, rise=0.35, mat="kit_alum", glass="glass_dark", bars=3, effort=None):
    """A ridged skylight on a curb: two glass slopes with bars, glazed gable ends (116 / 76 / 24)."""
    e = _eff(effort, y)
    a, b = size[0] / 2, size[1] / 2
    w = at_point(c, eu, tops=True)
    w.box(m, "kit_lead", -a, a, y, y + curb, -b, b, "flrk")
    w.box(m, mat, -a - .03, a + .03, y + curb - .04, y + curb + .02, -b - .03, b + .03, "flrkt")
    y0, y1 = y + curb + .02, y + curb + rise
    w.face(m, glass, [(-a, y0, b), (a, y0, b), (a, y1, 0), (-a, y1, 0)])
    w.face(m, glass, [(a, y0, -b), (-a, y0, -b), (-a, y1, 0), (a, y1, 0)])
    w.face(m, glass, [(a, y0, b), (a, y0, -b), (a, y1, 0)])
    w.face(m, glass, [(-a, y0, -b), (-a, y0, b), (-a, y1, 0)])
    if e:
        tube(m, w, [(-a - .02, y1, 0), (a + .02, y1, 0)], flat_section(.07, .04), mat)
        for k in range(bars + 1) if e == 2 else (0, bars):
            u = -a + 2 * a * k / bars
            for s in (-1, 1):
                tube(m, w, [(u, y0 + .01, s * b), (u, y1 + .01, 0)], flat_section(.035, .02), mat, caps=(True, False))


def chimney_cap(m, c, eu, hu, hv, y, mat="chimney", cap="trim_stone", pots=2, pot="kit_pot", steps_=3, effort=None):
    """The top of a brick chimney whose shaft (half sizes hu, hv round c) ends at y: brick courses
    stepping out, a sloping stone or mortar cap, and clay pots (214 / 74 / 66 triangles with two).
    The shaft itself belongs on the main mesh."""
    e = _eff(effort, y)
    rr = ring(c, eu, hu, hv)
    n = steps_ if e == 2 else 1
    h = .07 * steps_ / n
    prof = [(0, 0)]
    for k in range(n):
        d = .035 * steps_ * (k + 1) / n
        prof += [(d, k * h), (d, (k + 1) * h)]
    d = prof[-1][0]
    top = n * h
    sweep(m, rr, prof, mat, y - top, closed=True, tops=True)
    sweep(m, rr, [(d, 0), (d + .03, 0), (d + .03, .07), (-min(hu, hv) * .7, .14)] if e else [(d + .03, 0), (d + .03, .07), (-min(hu, hv) * .7, .14)], cap, y, closed=True, tops=True)
    m.flat(cap, [ring(c, eu, hu - min(hu, hv) * .7, hv - min(hu, hv) * .7)], y + .14, True)
    w = at_point(c, eu, tops=True)
    r = min(.13, hv * .45, hu * .7 / max(1, pots) * 1.3)
    for k in range(pots):
        u = (k - (pots - 1) / 2) * 2 * hu * .8 / max(1, pots)
        q = (u, y + .1, 0)
        s = 8 if e == 2 else 6
        lathe(m, w, q, [(r * 1.1, 0), (r * .85, .38), (r * 1.1, .4), (r * 1.1, .47), (r * .8, .48)] if e == 2 else [(r * 1.1, 0), (r, .47)], pot, sides=s, back=True, caps=False)
        disc_up(m, w.at(u, 0), y + .1 + (.475 if e == 2 else .465), r * (.8 if e == 2 else 1.0), "kit_dark", s)


def slate_rows(m, w, y0, y1, back, mat="slate", course=0.25, left=0.0, right=0.0, u0=0.0, u1=None, butt=0.014, slates=0.0, joint="kit_dark", effort=None):
    """Courses of slate on a steep roof or mansard: the slope rises from the wall line w at y0 to y1
    while going `back` metres in; left, right: how far its two edges draw in by the top (hips).
    Every course laps the one below by a visible butt edge, 4 / 4 / 2 triangles a course. slates: a
    width (0.25) cuts the courses into slates with dark joints, 2 triangles each: dear, so only
    where a roof comes down near the ground."""
    e = _eff(effort, y0)
    u1 = w.L if u1 is None else u1
    H = math.hypot(y1 - y0, back)
    n = max(1, round(H / (course * (1 if e else 2))))
    ny, no = back / H, (y1 - y0) / H
    P = lambda u, t, lift: (u, y0 + (y1 - y0) * t + ny * lift, -back * t + no * lift)
    E = lambda t: (u0 + left * t, u1 - right * t)
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        (a0, b0), (a1, b1) = E(t0), E(t1)
        w.face(m, mat, [P(a0, t0, butt + .004), P(b0, t0, butt + .004), P(b1, t1, .004), P(a1, t1, .004)])
        if e:
            w.face(m, mat, [P(a0, t0, .002), P(b0, t0, .002), P(b0, t0, butt + .004), P(a0, t0, butt + .004)])
        q = int((b0 - a0) / slates) if slates and e == 2 else 0
        for i in range(1, q + 1):
            u = a0 + slates * (i - (.5 if k % 2 else 0))
            if a1 + .02 < u < b1 - .02:
                w.face(m, joint, [P(u - .003, t0, butt + .006), P(u + .003, t0, butt + .006), P(u + .003, t1, .006), P(u - .003, t1, .006)])


def ridge_cap(m, p, q, mat="kit_lead", width=0.14, slope=(0.7, 0.7), every=0.0, roll=True, effort=None):
    """The cap along a ridge or a hip from p to q, both (x east, y north, height): two wings `width`
    wide and a rolled top. slope: how steeply the roof falls away (metres down a metre) to the left
    and to the right of p -> q; steep mansards are 2 to 3. every: distance between its straps.
    24 / 4 / 4 triangles."""
    e = _eff(effort, min(p[2], q[2]))
    w = at_point((0, 0), tops=True)
    a, b = (p[0], p[2], -p[1]), (q[0], q[2], -q[1])
    d = _unit(_v(b, a, -1))
    s = _unit((-d[2], 0, d[0]))
    wing = [(width / math.hypot(1, k), width * k / math.hypot(1, k)) for k in slope]
    for g, (out, drop) in zip((-1, 1), wing):
        f = [_v(a, (0, 1, 0), .02), _v(b, (0, 1, 0), .02), _v(_v(b, s, g * out), (0, 1, 0), .02 - drop), _v(_v(a, s, g * out), (0, 1, 0), .02 - drop)]
        w.face(m, mat, f[::-1] if g > 0 else f)
    if roll and e == 2:
        tube(m, w, [_v(a, (0, 1, 0), .03), _v(b, (0, 1, 0), .03)], round_section(.025, 6), mat)
    if every:
        L = math.dist(a, b)
        for k in range(1, int(L / every) + 1):
            c = _v(a, d, every * k)
            if every * k < L - .05:                    # a flat band from edge to edge, over the roll
                rr, yy = (.031, .03) if roll and e == 2 else (.006, .02)
                n = [math.pi / 2 + math.atan2(wing[0][1], wing[0][0]), math.pi / 2 - math.atan2(wing[1][1], wing[1][0])]
                line = [(-wing[0][0], .025 - wing[0][1])] + [(rr * math.cos(t), yy + rr * math.sin(t)) for t in (n[0], math.pi / 2, n[1])] + [(wing[1][0], .025 - wing[1][1])]
                line = [q for i, q in enumerate(line) if i == 0 or math.dist(q, line[i - 1]) > 2e-3]
                P = lambda q, z: _v(_v(_v(c, s, q[0]), (0, 1, 0), q[1]), d, z)
                for u, v in zip(line, line[1:]):
                    w.face(m, mat, [P(u, -.015), P(v, -.015), P(v, .015), P(u, .015)])


def flashing(m, line, y, h=0.2, mat="kit_lead", stepped=0.0, effort=None):
    """Counter-flashing where a roof or canopy meets a wall: a lead strip h high from y up, tucked in
    at the top, kicked out at the foot (14 / 6 / 2 triangles a wall). stepped: rise per metre, for a
    sloping roof: the strip goes up in brick-high steps."""
    e = _eff(effort, y)
    prof = [(0, 0), (.03, 0), (.012, .03), (.01, h), (0, h + .006)] if e == 2 else [(0, 0), (.02, 0), (.01, h), (0, h + .006)] if e else [(.012, 0), (.01, h)]
    if not stepped:
        sweep(m, line, prof, mat, y, ends=e == 2, tops=True)
        return
    for i, (p, q) in enumerate(zip(plan_line(line), plan_line(line)[1:])):
        w = Wall(p, q, tops=True)
        n = max(1, round(w.L * abs(stepped) / (2 * COURSE)))
        for k in range(n):
            yy = y + stepped * w.L * (k if stepped > 0 else k + 1) / n
            sweep(m, w.part(w.L * k / n - (.02 if k else 0), w.L * (k + 1) / n), prof, mat, yy, tops=True)


# ---- turrets, domes, dormers, roof plant -------------------------------------------------------

def turret_roof(m, c, r, y0, y1, sides=8, eu=(1.0, 0.0), arc=(0.0, 360.0), mat="slate", course=0.3, hips="kit_lead", eave=0.12, eave_mat="copper",
                top="ball", bell=0.0, effort=None):
    """The steep roof of a turret or a round bay: a cone or pyramid of `sides` faces on the plan point c,
    from the eaves (radius r, corner to corner, at y0) to its point at y1, in slate courses that step
    down like slate_rows(), hips on every arris, a moulded eave `eave` high, a finial (top: a kind of finial(),
    or None). arc: (from, to) in degrees round from eu when only part of it stands free. bell: how far
    the foot sweeps out (fraction of r). sides=16 or more is a round cone without hips.
    8 sides, r 1.6, 3 m high 450 / 268 / 76 triangles."""
    e = _eff(effort, y0)
    w = at_point(c, eu, tops=True)
    H, L = y1 - y0, math.hypot(y1 - y0, r)
    n = max(3, round(L / (course * (1, 2, 4)[2 - e])))
    a0, a1 = arc
    turn = a0 + (180.0 / sides if a1 - a0 >= 359 else 0)
    rad = lambda t: r * (1 - t) * (1 + bell * max(0.0, 1 - t / .3) ** 2)
    b = .022 if e else .0
    prof = []
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        prof += [(rad(t0) + b, H * t0), (rad(t1), H * t1)] if k < n - 1 else [(rad(t0) + b, H * t0), (0, H)]
    seg = sides * 360.0 / (a1 - a0) if a1 - a0 < 359 else sides
    lathe(m, w, (0, y0, 0), prof, mat, sides=round(seg), turn=turn, arc=a1 - a0, back=True, caps=False)
    if eave:
        d = eave * .8
        q = [(r * .9, -eave), (r + d * .35, -eave), (r + d * .5, -eave * .55), (r + d, -eave * .1), (r + d, .02), (r - .02, .06)] if e else [(r * .92, -eave),
                (r + d, -.02), (r - .01, .03)]
        lathe(m, w, (0, y0, 0), q, eave_mat, sides=round(seg), turn=turn, arc=a1 - a0, back=True, caps=False)
    if hips and sides <= 12 and e:
        k = round((a1 - a0) / (360.0 / seg))
        for i in range(k + (a1 - a0 < 359)):
            t = math.radians(turn + (a1 - a0) * i / k)
            line = [(rad(0) + .02, 0.0)] + ([(rad(.3) + .012, .3 * H)] if bell else []) + [(.02, H)]
            tube(m, w, [(x * math.sin(t), y0 + yy, x * math.cos(t)) for x, yy in line], flat_section(.07, .035) if e == 2 else [(.035, 0), (0, .03), (-.035, 0)], hips, caps=False)
    if top:
        finial(m, w, (0, y1 - .04, 0), top, hips or "kit_lead", max(.05, r * .07), e)


def dome_ribs(m, c, r, y0, rise, ribs=40, crown=0.12, sweep_=(0.0, 360.0), mat="copper", h=0.04, width=0.03, start=0.0, n=8, shell=None, effort=None):
    """Standing seams running up a dome to a ring near its crown: r and rise are the dome's own (an
    elliptic section), crown the fraction of r where they end, every second one stopping half way
    up where they crowd. sweep_: (from, to) degrees, for a dome seen from one side. shell: material
    of the dome itself, if it is not there yet. 2 triangles a rib and step, no tops cut: r 5.6 m, 40
    ribs 1360 / 690 / 240."""
    e = _eff(effort, y0)
    w = at_point(c, tops=True)
    n = (n, max(3, n // 2), 3)[2 - e]
    if shell:
        lathe(m, w, (0, y0, 0), [(r * math.cos(math.pi / 2 * k / n), rise * math.sin(math.pi / 2 * k / n)) for k in range(n)] + [(0, rise)], shell,
                sides=max(12, ribs if e == 2 else ribs // 2), back=True)
    a0, a1 = map(math.radians, sweep_)
    for k in range(ribs):                                     # on the arrises of a dome of that many sides
        t = a0 + (a1 - a0) * k / ribs
        d, s = (math.sin(t), math.cos(t)), (math.cos(t), -math.sin(t))
        end = math.acos(crown if k % 2 == 0 else .55)
        P = []
        for i in range(n + 1):
            f = math.radians(start) + (end - math.radians(start)) * i / n
            nx, ny = _unit((math.cos(f) / r, math.sin(f) / rise, 0))[:2]
            P.append((r * math.cos(f), rise * math.sin(f), nx, ny))
        z = width / 2
        for (xa, ya, na, ma), (xb, yb, nb, mb) in zip(P, P[1:]):
            V = lambda x, y, sx, k_, nn, mm: (d[0] * (x + nn * k_) + s[0] * sx, y0 + y + mm * k_, d[1] * (x + nn * k_) + s[1] * sx)
            if e == 0:
                w.face(m, "kit_soot", [V(xa, ya, -z, .012, na, ma), V(xa, ya, z, .012, na, ma), V(xb, yb, z, .012, nb, mb), V(xb, yb, -z, .012, nb, mb)])
                continue
            for sa, ka, sb, kb in ((-z, 0, 0, h), (0, h, z, 0)):
                w.face(m, mat, [V(xa, ya, sa, ka, na, ma), V(xa, ya, sb, kb, na, ma), V(xb, yb, sb, kb, nb, mb), V(xb, yb, sa, ka, nb, mb)])
    if e:
        f = math.acos(crown)
        lathe(m, w, (0, y0 + rise * math.sin(f), 0), [(r * crown + .05, -.02), (r * crown + .06, .05), (r * crown - .06, .07), (0, .08)], mat, sides=16
                if e == 2 else 10, back=True, caps=False)


def dormer(m, w, u, y, width=1.2, h=1.5, back=1.2, roof="gable", rise=0.5, mat="kit_white", roof_mat="slate", cheek_mat="slate", glass="glass_dark", kind="hung",
           lights=(2, 1), body=True, over=0.12, small=None, effort=None):
    """A dormer window on a slope or a mansard, its front standing in the plane of the Wall w, centred
    on u with its foot at y: front wall `width` x h, cheeks running `back` into the roof, window with
    casing and sill, and a roof. roof: "gable", "shed", "flat", "round" (a segmental lid) or
    "pediment" (a gable with a moulded cornice right round). rise: of the roof, in metres. body=False:
    only the dressing, for a dormer whose box is there already. m takes the body (detail tier),
    small= the window's own pieces (close). 133 / 87 / 41 triangles."""
    e = _eff(effort, y)
    s, t = small or m, Wall(w.a, w.b, tops=True)
    a, b, y1 = u - width / 2, u + width / 2, y + h
    f = max(.12, width * .13)
    q = opening(a + f, b - f, y + .16, y1 - .1)
    if body:
        frame(m, t, mat, Rect(a, b, y, y1), q.opening, .0, -.05, returns="i")
        w.rect(m, glass, q.opening.u0, q.opening.u1, q.opening.y0, q.opening.y1, -.05)
        t.box(m, cheek_mat, a, b, y, y1, -back, 0, "lr")
    w2 = w.out(-.05) if body else w
    if kind == "hung":
        hung(s, w2, q, mat, lights, effort=e)
    elif kind:
        casement(s, w2, q, mat, lights=lights if isinstance(lights, tuple) and not isinstance(lights[0], tuple) else None, leaves=2, effort=e)
    if e:
        casing(s, w, q, mat, .06, .04, effort=e)
        sill(s, t, q, mat, .06, .08, .05, effort=e)
    B, F, x = -back, over, over
    D = .07 if e else .05
    if roof in ("flat", "shed"):
        y2 = y1 + (rise if roof == "shed" else 0.0)
        top = [(a - x, y1, F), (b + x, y1, F), (b + x, y2, B), (a - x, y2, B)]
    if roof == "flat":
        t.box(m, mat, a - x, b + x, y1, y1 + D, B, F, "flrb")
        t.box(m, "kit_lead", a - x, b + x, y1 + D - .001, y1 + D, B, F, "t")
        if e == 2:
            sweep(s, w.returns(a, b, 0.0, B), cornice_profile(.14, x, 1), mat, y1 - .1, ends=False)
    elif roof == "shed":
        t.face(m, roof_mat, [(p, yy + D, o) for p, yy, o in top])
        t.rect(m, mat, a - x, b + x, y1, y1 + D, F)
        for g in (a - x, b + x):
            z = [(g, y1, F), (g, y1 + D, F), (g, y2 + D, B), (g, y2, B)]
            t.face(m, mat, z if g < u else z[::-1])
        for g, sg in ((a, -1), (b, 1)):
            z = [(g, y1, 0), (g, y1 + (y2 - y1) * F / (F - B), 0), (g, y2, B), (g, y1, B)]
            t.face(m, cheek_mat, [z[0], z[3], z[2], z[1]] if sg > 0 else z)
        t.face(m, mat, [(a - x, y1, F), (a - x, y1, 0), (b + x, y1, 0), (b + x, y1, F)])
    else:
        curved = roof == "round"
        n = (6, 4, 2)[2 - e] if curved else 2
        up = arch_points("segmental", a - x, b + x, y1, rise, n) if curved else [(b + x, y1 - x * rise / (width / 2)), (u, y1 + rise), (a - x, y1 - x * rise / (width / 2))]
        if body:                                              # the gable's own wall, between the walls and the roof
            g = [(b, y1)] + [(p, yy) for p, yy in up if a < p < b] + [(a, y1)]
            w.shape(m, mat, g, 0)
        for (ua, ya), (ub, yb) in zip(up, up[1:]):            # slates, soffit, the fascia board
            t.face(m, roof_mat, [(ua, ya + D, F), (ua, ya + D, B), (ub, yb + D, B), (ub, yb + D, F)])
            t.face(m, mat, [(ub, yb, F), (ub, yb, B), (ua, ya, B), (ua, ya, F)])
        trim(m, w, up, [(-.08, F - .03), (-.08, F), (D, F), (D, F - .03)] if e else [(-.08, F), (D, F)], mat, ends=False)
        for p, sg in ((up[0], 1), (up[-1], -1)):              # the eaves' edge
            z = [(p[0], p[1], F), (p[0], p[1], B), (p[0], p[1] + D, B), (p[0], p[1] + D, F)]
            t.face(m, mat, z if sg > 0 else z[::-1])
        if roof == "pediment" and e:
            sweep(s, w.returns(a - x + .05, b + x - .05, 0.02, 0.0), cornice_profile(.13, x - .03, 1), mat, y1 - .1, ends=False)
            if e == 2:
                trim(s, w, [(p, yy - .085) for p, yy in up], [(-.05, F - .02), (-.02, F + .03), (.03, F + .03)], mat, ends=False)
        if roof != "round" and e == 2:
            z = [w.at(u, F - .02), w.at(u, B)]
            ridge_cap(s, (z[0][0], z[0][1], y1 + rise + D), (z[1][0], z[1][1], y1 + rise + D), slope=(rise / (width / 2),) * 2, width=.1, roll=False, effort=1)


def exhaust_riser(m, c, eu, y, h=1.9, size=(0.5, 0.5), mat="kit_steel", cap="cowl", effort=None):
    """A square exhaust duct standing on a roof: curb, riser with its flanges, and a "cowl" bent to
    the side, a "rain" cap on legs or an open "stack" top. 64 / 40 / 40 triangles."""
    e = _eff(effort, y)
    w = at_point(c, eu, tops=True)
    a, b = size[0] / 2, size[1] / 2
    w.box(m, mat, -a - .08, a + .08, y, y + .2, -b - .08, b + .08, "flrtk")
    w.box(m, mat, -a, a, y + .2, y + h, -b, b, "flrk")
    for yy in (y + h * .5, y + h - .04) if e == 2 else ():
        w.box(m, mat, -a - .025, a + .025, yy, yy + .04, -b - .025, b + .025, "flrtkb")
    if cap == "cowl":
        prof = [(a, y + h), (a + .25, y + h), (a + .25, y + h + 2 * a * .8), (-a * .2, y + h + 2 * a * .8), (-a, y + h + a * .8), (-a, y + h)]
        w.slab(m, mat, prof, -b, b)
        _cap(m, mat, lambda p: w.P(-p[0], p[1], -b), [(-u, yy) for u, yy in prof])
        g = Wall(w.at(a + .25, b), w.at(a + .25, -b))
        g.rect(m, "kit_dark", .04, 2 * b - .04, y + h + .04, y + h + 2 * a * .8 - .04, .004)
    elif cap == "rain":
        for u in (-a + .03, a - .03) if e else ():
            for o in (-b + .03, b - .03):
                w.box(m, mat, u - .012, u + .012, y + h, y + h + .16, o - .012, o + .012, "flrk")
        w.box(m, mat, -a - .1, a + .1, y + h + .16, y + h + .2, -b - .1, b + .1, "flrtkb")
        w.box(m, "kit_dark", -a + .02, a - .02, y + h, y + h + .003, -b + .02, b - .02, "t")
    else:
        w.box(m, "kit_dark", -a + .02, a - .02, y + h, y + h + .003, -b + .02, b - .02, "t")


def lab_fan(m, c, eu, y, h=3.6, size=1.2, r=0.32, mat="kit_alum", stacks=1, pitch=1.6, curb=True, effort=None):
    """A laboratory exhaust fan: inlet box with its bolted panels, the bell-shaped housing, the tall
    high-plume nozzle with its wind band. stacks: several in a row along eu, `pitch` apart, on one plenum.
    One 308 / 124 / 74 triangles."""
    e = _eff(effort, y)
    n = (12, 8, 6)[2 - e]
    s = size / 2
    w0 = at_point(c, eu, tops=True)
    x0 = -(stacks - 1) * pitch / 2
    bh = h * .27
    if curb:
        w0.box(m, "kit_grey", x0 - s, -x0 + s, y, y + .18, -s, s, "flrtk")
    w0.box(m, mat, x0 - s + .04, -x0 + s - .04, y + .18, y + bh, -s + .04, s - .04, "flrtk")
    for k in range(stacks):
        w = at_point(w0.at(x0 + k * pitch), eu, tops=True)
        if e == 2:
            panel(m, w.out(s - .04), Rect(-s + .14, s - .14, y + .28, y + bh - .08), mat, .02, .04)
        t = h - bh
        lathe(m, w, (0, y + bh, 0), [(r * 1.5, 0), (r * 1.5, .22 * t), (r * 1.05, .4 * t), (r * .62, .74 * t), (r * .62, .9 * t)] if e
                else [(r * 1.5, 0), (r * 1.5, .22 * t), (r * .6, .74 * t)], mat, sides=n, back=True, caps=False)
        for q in ([(r * .6, .72 * t), (r * .95, .72 * t), (r * .95, .98 * t)],
                [(r * .9, .98 * t), (r * .9, .8 * t)]) if e == 2 else ([(r * .6, .72 * t), (r * .95, .72 * t), (r * .95, .98 * t)],):
            lathe(m, w, (0, y + bh, 0), q, mat, sides=n, back=True, caps=False)
        lathe(m, w, (0, y + bh + .8 * t, 0), [(r * .9, 0), (0, .004)], "kit_dark", sides=n, back=True)
        if e == 2:
            lathe(m, w, (0, y + bh + .2 * t, 0), [(r * 1.5, 0), (r * 1.6, .01), (r * 1.6, .05), (r * 1.5, .06)], mat, sides=n, back=True, caps=False)
            w.box(m, "kit_grey", r * 1.4, r * 1.4 + .3, y + bh + .02, y + bh + .3, -.16, .16, "flrtk")


def stack_row(m, c, eu, y, n=4, h=2.5, r=0.175, pitch=0.7, mat="kit_steel", cap="rain", curb=0.35, straps=True, effort=None):
    """A row of round flues on one curb, tied to each other by a strut: cap "rain" (cone caps on
    legs), "cone" (narrowing tops) or None (open). 4 flues 570 / 342 / 110 triangles."""
    e = _eff(effort, y)
    w = at_point(c, eu, tops=True)
    x0, s = -(n - 1) * pitch / 2, (10, 8, 5)[2 - e]
    w.box(m, "kit_grey", x0 - r - .15, -x0 + r + .15, y, y + curb, -r - .15, r + .15, "flrtk")
    for k in range(n):
        x, z = x0 + k * pitch, h - curb - (.22 if cap == "rain" else 0)
        q = (x, y + curb, 0)
        body = [(r + .04, 0), (r + .04, .06), (r, .08), (r, z)] if e == 2 else [(r, 0), (r, z)]
        lathe(m, w, q, body + ([(r * .7, z + .3)] if cap == "cone" else []), mat, sides=s, back=True, caps=False)
        top = z + (.3 if cap == "cone" else 0)
        lathe(m, w, (x, y + curb + top - .03, 0), [(r * (.7 if cap == "cone" else 1) - .005, 0), (0, .002)], "kit_dark", sides=s, back=True)
        if cap == "rain":
            if e:
                for a in range(3):
                    t = 2 * math.pi * a / 3
                    w.box(m, mat, x + r * .9 * math.cos(t) - .01, x + r * .9 * math.cos(t) + .01, y + curb + z - .05, y + curb + z + .13,
                            r * .9 * math.sin(t) - .01, r * .9 * math.sin(t) + .01, "flrk")
            lathe(m, w, (x, y + curb + z + .12, 0), [(0, .02), (r * 1.5, 0), (r * 1.5, .02), (0, .14)] if e else [(0, 0), (r * 1.5, 0), (0, .12)], mat, sides=s, back=True)
    if straps and n > 1 and e:
        for yy in (y + h * .62,):
            for o in (-r - .015, r + .015) if e == 2 else (r + .015,):
                tube(m, w, [(x0, yy, o), (-x0, yy, o)], flat_section(.03, .04), mat)


def air_handler(m, c, eu, y, size=(6.0, 2.2), h=2.2, mat="kit_alum", modules=4, legs=0.35, side=1, effort=None):
    """A long air handler on its steel rails: modules with flanged joints, doors with handles and small
    portholes, a louvred intake with a hood at one end. side: which long side has the doors (1: +o).
    6 x 2.2 m 282 / 218 / 26 triangles. A single small unit: louvred_housing()."""
    e = _eff(effort, y)
    w = at_point(c, eu, tops=True)
    a, b = size[0] / 2, size[1] / 2
    y0, y1 = y + legs, y + legs + h
    w.box(m, mat, -a, a, y0, y1, -b, b, "flrtk")
    for o in (-b + .1, b - .22):
        w.box(m, "kit_steel", -a, a, y0 - .16, y0, o, o + .12, "flrk")
    for i in range(modules + 1) if e else ():
        x = -a + size[0] * i / modules
        w.box(m, mat, x - .03, x + .03, y0, y1 + .03, -b - .03, b + .03, "flrtk")
        if i % 2 == 0:
            for o in (-b + .16, b - .16):
                w.box(m, "kit_steel", x - .05, x + .05, y, y0 - .16, o - .05, o + .05, "flrtk")
    g = w.out(b) if side > 0 else Wall(w.at(1, -b), w.at(0, -b))
    X = (lambda x: x) if side > 0 else (lambda x: 1 - x)
    for i in range(modules) if e else ():
        x0, x1 = sorted((X(-a + size[0] * i / modules), X(-a + size[0] * (i + 1) / modules)))
        if i == 0:
            louvre(m, g, Rect(x0 + .12, x1 - .12, y0 + .2, y1 - .3), mat, pitch=.14 if e == 2 else .28, effort=e)
            g.bracket(m, mat, [(0, y1 - .32), (.5, y1 - .5), (.5, y1 - .46), (0, y1 - .22)], x0 + .06, x1 - .06)
            continue
        q = Rect(x0 + (x1 - x0) * .25, x0 + (x1 - x0) * .25 + min(.75, (x1 - x0) * .5), y0 + .12, min(y1 - .15, y0 + 1.95))
        g.box(m, mat, q.u0, q.u1, q.y0, q.y1, 0, .03, "flrt")
        g.rect(m, "kit_dark", q.u - .1, q.u + .1, q.y1 - .55, q.y1 - .3, .034)
        for yy in (q.y0 + .3, q.y1 - .7) if e == 2 else ():
            g.box(m, "kit_dark", q.u1 - .1, q.u1 - .06, yy, yy + .16, .03, .06, "flrt")
    if e:
        for i in range(modules):
            x = -a + size[0] * (i + .5) / modules
            w.rect(m, "kit_soot", x - size[0] / modules * .42, x + size[0] / modules * .42, y1 - .012, y1 - .004, b + .003)


def cooling_tower(m, c, eu, y, size=(2.4, 2.4), h=2.6, cells=1, mat="kit_grey", effort=None):
    """A cooling tower: louvred lower half, plain casing, the round fan stack with its guard on top
    and a ladder's worth of piping. cells: several side by side along eu. One 238 / 158 / 72 triangles."""
    e = _eff(effort, y)
    w = at_point(c, eu, tops=True)
    A, b = size[0], size[1] / 2
    x0 = -A * cells / 2
    for x in (x0 + .1, -x0 - .1):
        w.box(m, "kit_steel", x - .08, x + .08, y, y + .25, -b, b, "flrk")
    base = y + .25
    w.box(m, mat, x0, -x0, base, y + h, -b, b, "flrtk")
    for k in range(cells):
        x = x0 + A * k
        for g, r in ((w.out(b), Rect(x + .1, x + A - .1, base + .15, base + h * .5)), (Wall(w.at(1, -b), w.at(0, -b)), Rect(1 - x - A + .1, 1 - x - .1, base + .15, base + h * .5))):
            louvre(m, g, r, mat, pitch=.13 if e == 2 else .3, depth=.06, effort=e)
        n = (14, 10, 6)[2 - e]
        rr = min(A, 2 * b) * .4
        q = (x + A / 2, y + h, 0)
        lathe(m, w, q, [(rr * 1.05, 0), (rr * .96, .15), (rr, .35)] if e else [(rr, 0), (rr, .35)], mat, sides=n, back=True, caps=False)
        lathe(m, w, (q[0], y + h + .3, 0), [(rr * .98, 0), (0, .004)], "kit_dark", sides=n, back=True)
        if e == 2:
            for t in range(3):
                an = math.pi * t / 3
                tube(m, w, [(q[0] - rr * math.cos(an), y + h + .36, -rr * math.sin(an)), (q[0] + rr * math.cos(an), y + h + .36, rr * math.sin(an))],
                        [(.012, 0), (0, .012), (-.012, 0)], "kit_steel", caps=False)
    if e:
        tube(m, w, [(-x0 + .12, y + .1, b * .5), (-x0 + .12, y + h * .7, b * .5), (-x0, y + h * .7, b * .5)], round_section(.09, 8 if e == 2 else 5), "kit_steel")


def lattice(m, w, p, q, size=0.4, chords=4, bar=0.05, lacing=0.02, bays=None, mat="kit_steel", round_=False, effort=None):
    """A lattice mast, boom or truss between two points (u, y, o): `chords` corner bars (4 square, 3
    triangular, 2 a flat truss) `size` apart with zigzag lacing between them. bays: panels along its
    length (default: as long as they are wide). round_: round tubes for chords. A 4 m mast 0.4 m
    square 680 / 312 / 152 triangles."""
    e = _eff(effort, min(p[1], q[1]))
    d = _unit(_v(q, p, -1))
    L = math.dist(p, q)
    s = _unit(_cross((0, 0, 1) if abs(d[1]) > .9 else (0, 1, 0), d))
    t = _cross(d, s)
    if chords == 2:
        off = [_v((0, 0, 0), t, k * size / 2) for k in (-1, 1)]
    else:
        R = size / 2 / math.sin(math.pi / chords)
        off = [_v(_v((0, 0, 0), s, R * math.cos(2 * math.pi * (k + .5) / chords)), t, R * math.sin(2 * math.pi * (k + .5) / chords)) for k in range(chords)]
    n = bays or max(1, round(L / size))
    n = n if e else max(1, n // 2)
    sec = round_section(bar / 2, 8 if e == 2 else 5) if round_ else flat_section(bar, bar) if e else [(bar / 2, -bar / 2), (0, bar / 2), (-bar / 2, -bar / 2)]
    free = Wall(w.a, w.b, tops=True)
    for o in off:
        tube(m, free, [_v(p, o), _v(q, o)], sec, mat)
    pairs = [(0, 1)] if chords == 2 else [(k, (k + 1) % chords) for k in range(chords)]
    z = lacing / 2
    thin = flat_section(lacing, lacing) if e == 2 else [(z, -z), (0, z), (-z, -z)]
    for i, j in pairs:
        A, B = _v(p, off[i]), _v(p, off[j])
        for k in range(n):
            a, b = (A, B) if k % 2 == 0 else (B, A)
            tube(m, free, [_v(a, d, L * k / n), _v(b, d, L * (k + 1) / n)], thin, mat, caps=False)
        if e == 2:
            for k in range(1, n):
                tube(m, free, [_v(A, d, L * k / n), _v(B, d, L * k / n)], thin, mat, caps=False)
