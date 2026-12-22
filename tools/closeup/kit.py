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

Nothing can be drawn behind a wall's face (the wall is one opaque quad there): recesses are made by
standing the surround proud of what is inside it, and the window panes are set back by the glass
shader. So keep the glass rectangle clear: a part never puts a pane over a painted window.

At night the generator's lit pane still stands 0.12 m out from the wall (light_windows()), in front
of every sash here, so the bars of a lit window do not show and the pane slides against its frame
when seen from the side. That is to be put right where the panes are written and drawn, not in an
area's module: do not stand bars further out to beat it.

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
    "kit_canvas": (52, 70, 62), "kit_canvas_red": (122, 40, 38), "kit_canvas_blue": (44, 62, 92),
    "kit_sign": (54, 54, 52),        # blank sign panels
    "kit_plate": (240, 238, 230),    # number plates, numerals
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


_BOX = {"f": (4, 5, 6, 7), "k": (1, 0, 3, 2), "l": (0, 4, 7, 3), "r": (5, 1, 2, 6), "t": (7, 6, 2, 3), "b": (0, 1, 5, 4)}


class Rect:
    """A rectangle on a wall: u0..u1 along, y0..y1 up. A painted window's Rect is its GLASS; fx, fy
    are how far the painted frame reaches round it (r.painted is the whole of it), and r.opening is
    the hole in the masonry that the parts fill: the glass with a sash's width round it. Where the
    painted frame is wider than that, the sill and the head grow to cover the rest.
    band, bay, lites: the atlas band, the bay it stands in and the painted glazing bars as
    fractions (across from the left, up from the bottom). storey: the Storey of a painted window."""
    __slots__ = ("u0", "u1", "y0", "y1", "fx", "fy", "band", "bay", "lites", "storey")

    def __init__(self, u0, u1, y0, y1, fx=0.0, fy=0.0, band=None, bay=0, lites=((), ()), storey=None):
        self.storey = storey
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


def coping_profile(width=0.36, over=0.05, h=0.09, slope=0.03):
    """A parapet coping seen from its left end, for sweep() along the parapet's outer face: drips on
    both sides, top falling to the roof."""
    return [(0, 0), (over - .015, 0), (over, .012), (over, h), (-width - over, h - slope), (-width - over, .012), (-width, 0)]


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
    "B_WARREN": (3, 0, 1), "B_SERT_TOWER": (4, 1, 0), "B_SERT_TOWER_G": (4, 1, 0), "B_HARIRI": (3, 2, 1), "B_HOTEL": (3, 0, 1),
    "B_TERRA": [(3, 0, 0), (2, 0, 0)], "B_TERRACOTTA": (4, 2, 1), "B_PHOTONICS": (2, 0, 1), "B_QUESTROM": [(2, 1, 0), (2, 0, 0)],
    "B_WARREN_1": (3, 1, 0), "B_WARREN_3": (3, 0, 0), "B_CAS_1": (2, 1, 1), "B_WEST_1": [(3, 0, 0), (2, 0, 0)], "B_WEST_3": (3, 3, 0),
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
        _CLEAR[band] = (a, b) if w >= 3 else None
    return _CLEAR[band]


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
        rect = next((q for q in _band_rects(self.band) if abs(q[0] / G.TEX_W - self._px(r.u0)) < .02), None)
        if not rect:
            return
        x0, y0, x1, y1, fw = rect[:5]
        up, down = _paint_reach(self.band, x0 - fw, y0 - fw, x1 + fw, y1 + fw)
        row, col, q, op = (self.y1 - self.y0) / G.BAND_H, 5.5 * r.w / (x1 - x0), r.painted, r.opening
        others = [t.painted for t in self.windows if t is not r]
        a = max([(t.u1 + q.u0) / 2 for t in others if t.u1 <= q.u0] + [0, q.u0 - col])
        b = min([(t.u0 + q.u1) / 2 for t in others if t.u0 >= q.u1] + [self.w.L, q.u1 + col])
        if side == "over" and up >= 1 and q.y1 + up * row > op.y1 + over + .004:
            self.masonry(m, a, b, q.y1, q.y1 + (up + .6) * row)
        if side == "under" and down >= 1 and q.y0 - down * row < op.y0 - under - .004:
            self.masonry(m, a, b, q.y0 - (down + .6) * row, op.y0 - under + .01)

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
    to="close" or "detail" moves them there (what is too small to see beyond 50 m belongs on close).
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
            if not go or to:
                keep += [(go, [pos[i] for i in part], [uv[i] for i in part] if uv else None) for part in parts]
            v += cnt
        if not some:
            continue
        del p.pos[3 * n0:], p.nrm[3 * n0:], p.idx[i0:], p.polys[b0:]
        if p.uv is not None:
            del p.uv[2 * n0:]
        p.n = n0
        for go, pos, uv in keep:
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


def storefront(m, w, r, mat="kit_alum", mullions=2, transom=None, bulkhead=0.45, base="blk_granite", bar=0.05, proud=0.09, effort=None):
    """Shop glazing between piers, r the whole opening: a bulkhead with its sill, square tubes for
    the head, the sill and the uprights, and a transom bar. mullions: how many between the ends, or
    their places as fractions. transom: height of the transom bar (m from the ground).
    Three lites with a transom 84 / 42 / 20 triangles."""
    e = _eff(effort, r.y0)
    us = [k / (mullions + 1) for k in range(1, mullions + 1)] if isinstance(mullions, int) else mullions
    y0 = r.y0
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


def curtain_caps(m, w, us, ys, y0, y1, mat="kit_alum", u0=0.0, u1=None, width=0.06, proud=0.07, effort=None):
    """Snap-on caps of a curtain wall: uprights at `us` (m along the wall) from y0 to y1, level caps
    at the heights ys running u0..u1, a little less proud. 4 to 6 triangles each (effort 0: 2), however long:
    put them on the painted mullions."""
    e, h = _eff(effort, y0), width / 2
    u1 = w.L if u1 is None else u1
    for u in us:
        w.box(m, mat, u - h, u + h, y0, y1, 0, proud, "flr" if e else "f")
    for y in ys:
        w.box(m, mat, u0, u1, y - h, y + h, 0, proud - .015, "f" + ("t" if y < TOP else "") + ("b" if y > LOW else "") if e else "f")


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


def window_bars(m, w, r, mat="kit_iron", pitch=0.12, o=0.07, rails=2, effort=None):
    """A security grille over an opening: upright square bars through flat rails that are let into
    the masonry at both sides. A 1 m opening 90 / 62 / 12 triangles."""
    e, op = _eff(effort, r.y0), r.opening
    n = max(2, round(op.w / (pitch * (1.8 if e == 0 else 1))))
    for k in range(1, n):
        u = op.u0 + op.w * k / n
        w.box(m, mat, u - .008, u + .008, op.y0 + .03, op.y1 - .03, o, o + .016, "flr" if e == 2 else "f")
    for k in range(rails):
        y = op.y0 + op.h * (.12 + .76 * (k / (rails - 1) if rails > 1 else .5))
        w.box(m, mat, op.u0 - .07, op.u1 + .07, y - .016, y + .016, o + .001, o + .022, "flrtb" if e else "f")
        for u in (op.u0 - .07, op.u1 + .045) if e else ():
            w.box(m, mat, u, u + .025, y - .016, y + .016, 0, o + .001, "lr" + ("t" if y < TOP else "") + ("b" if y > LOW else ""))


def shutters(m, w, r, mat="kit_green", slats=True, effort=None):
    """A pair of louvred shutters folded back against the wall beside an opening, each half its
    width. 136 / 96 / 4 triangles the pair."""
    e, op = _eff(effort, r.y0), r.opening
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
    rise = {"round": s, "segmental": .18 * span, "elliptic": .3 * span, "pointed": .866 * span, "tudor": .33 * span}[kind] if rise is None else rise * span if rise < 1 and kind != "round" else rise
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


# ---- cornices, brackets, corners, columns ------------------------------------------------------

def dentils(m, line, y, mat="trim_stone", h=0.09, width=0.07, d=0.06, pitch=0.13, out=0.0, effort=None):
    """A row of dentil blocks hanging from height y along a line (a Wall, a bow, Wall.returns()),
    d deep from `out` in front of it. 8 / 4 / 0 triangles each: at the default pitch 60 / 30 a metre,
    so keep them for the lower fronts (at effort 0 the row is one plain strip)."""
    e = _eff(effort, y)
    if e == 0:
        sweep(m, line, [(0, 0), (d * .5, 0), (d * .5, h)], mat, y - h, out)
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


def corbel_table(m, line, ytop, mat="wall_brick", h=0.42, d=0.12, pitch=0.42, kind="stepped", out=0.0, effort=None):
    """Brickwork stepping out under a parapet or cornice: a projecting band on a row of corbels.
    kind "stepped": three-step brick corbels (24 / 16 / 0 triangles each); "arched": little round
    arches between them (32 / 26 / 0)."""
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
        for i in range(3) if e else ():
            b = pitch * (.62 - .14 * i) / 2
            y1 = ytop - band - i * (h - band) / 3
            w.box(m, mat, u - b, u + b, y1 - (h - band) / 3, y1, 0, d * (.85 - .25 * i), "flrb" if e == 2 else "fb" if i else "flrb")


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
            lathe(m, w, (u + s * r * .95, shaft + t * .32, o - r * 1.02), [(0, 0), (r * .42, 0), (r * .3, r * 1.0), (r * .42, r * 2.04), (0, r * 2.04)], mat, axis="o", sides=8, back=True)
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


def balustrade(m, w, u0, u1, y, o=0.0, h=0.9, mat="trim_stone", pitch=0.24, depth=0.22, piers=True, effort=None):
    """A stone balustrade between u0 and u1, its middle o out: moulded plinth and rail, turned
    balusters, and a pier at each end. The 0.9 m high 2 m long one 1114 / 346 / 124 triangles:
    balusters are dear, use effort 1 above the first floor."""
    e = _eff(effort, y)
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
    w.rect(m, field or mat, q.u0, q.u1, q.y0, q.y1, o + .004)
    trim(m, w, around(q, "ring"), [(0, .004), (.3 * edge, raise_), (edge, raise_), (edge, 0)] if e else [(0, raise_), (edge, raise_)], mat, closed=True, o=o)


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
    "flush": (0, []), "vision": (0, [(1.25, 1.85, 1, "vision")]), "louvred": (0, [(.25, .75, 1, "louvre")]),
}


def door_leaf(m, w, r, style="panel6", mat="door", o=0.03, glass="glass_dark", bars=None, hand="l", field=True, effort=None):
    """One door leaf filling the Rect r, its face o out. style: a key of LEAVES. Sunk, bevelled
    panels with raised fields; glass 1.6 cm behind the face; bars: (columns, rows) of glazing bars
    ("half9" and "french" have theirs). hand: the hinged side seen from outside.
    panel6 146 / 86 / 2, panel4 98 / 58 / 2, half9 90 / 54 / 4, glazed 18 / 18 / 4, flush 2
    triangles (effort 0 is a flat leaf with its glass; field=False: the glass alone)."""
    e = _eff(effort, r.y0)
    st, rows = LEAVES[style]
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
    bars = bars or {"half9": (3, 3), "french": (2, 5)}.get(style)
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


def pull(m, w, u, y0=0.85, y1=1.25, o=0.03, mat="kit_alum", r=0.012, effort=None):
    """An upright D-shaped pull handle (20 / 8 / 0 triangles)."""
    e = _eff(effort, y0)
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
        w.face(m, mat, [(c + ca * r0 + sa * t, y + sa * r0 - ca * t, o), (c + x + sa * t, y + z - ca * t, o), (c + x - sa * t, y + z + ca * t, o), (c + ca * r0 - sa * t, y + sa * r0 + ca * t, o)])
    if e:
        hub = [(c + .26 * s * math.cos(math.pi * i / 6), y + .26 * s * math.sin(math.pi * i / 6)) for i in range(7)]
        trim(m, w, hub, [(-.008, o + .002), (.008, o + .002)], mat, ends=False)


def door(m, w, u, y=0.0, width=0.91, height=2.13, leaves=1, style="panel6", mat="door", frame_mat="kit_white", glass="glass_dark",
         transom=0.0, fan=False, side=0.0, bars=None, hand="l", handle="knob", metal="kit_brass", kick=False, closed_by=False,
         hinged=None, slot=False, sill_mat="kit_steel", jamb=0.055, o=0.036, effort=None, far=None):
    """A complete door centred on u with its foot at height y: frame, threshold, one leaf or a pair,
    what is over and beside it, and its hardware. Returns the Rect of the whole frame, for
    door_case(), arch() or a hood.

    width: of one leaf. style: a key of LEAVES, or "alum" for storefront aluminium. transom: height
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
        hinged = style in ("alum", "flush", "vision", "louvred")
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
        g0 = y + (.72 if style not in ("alum", "glazed", "french") else .2)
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
        n = max(1, round(g.h / .42)) if style != "alum" else 1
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
        if style == "alum":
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
        lathe(m, w, c, [(size * .4, 0), (size * .45, size * .3), (size, size * 1.1), (size * .75, size * 1.9), (0, size * 2.2)] if effort == 2 else [(size, 0), (0, size * 2)], mat, sides=6 if effort == 2 else 4, back=True, caps=False)
    else:
        lathe(m, w, c, [(size * .9, 0), (size * .4, size * .5), (size * 1.1, size * 1.8), (size * .9, size * 2.6), (size * .3, size * 3), (0, size * 4)], mat, sides=6, back=True, caps=False)


def railing(m, w, path, h=0.9, mat="kit_iron", pitch=0.11, bar=0.016, top="flat", top_mat=None, spears=False, newels="ends", newel=0.045,
            newel_top="ball", curl=False, low=0.09, effort=None):
    """An iron railing along `path`, the (u, y, o) points its foot follows (level, sloping with a
    stair, or both; corners allowed): top rail, bottom rail, square pickets, newel posts.

    h: height of the top rail. top: "flat" (a moulded flat bar), "round" (a pipe of 0.02 radius) or
    None when the pickets run through as spears (spears=True also adds points above the rail).
    newels: "ends", "all" (also at every corner) or None; newel_top: "ball", "urn", "spear", None.
    curl=True ends the top rail in a downward curl at the path's last point (the foot of a stair).
    low: height of the bottom rail (None: none, pickets go into the stone).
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
        if e == 2:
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
        if spears and e:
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


def pipe_rail(m, w, path, h=0.95, rails=2, mat="kit_steel", r=0.02, every=1.5, toe=False, effort=None):
    """A guard rail of plain pipes along (u, y, o) foot points: `rails` level pipes, the top one at h,
    and posts about `every` metres. toe: a kick board. 3 m with two rails 92 / 40 / 32 triangles."""
    e = _eff(effort, path[0][1])
    sec = round_section(r, 6 if e == 2 else 4)
    tw = Wall(w.a, w.b, tops=True)
    if e == 0:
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


# ---- services --------------------------------------------------------------------------------

def downspout(m, w, u, top, foot=0.0, mat="kit_steel", size=(0.1, 0.075), shifts=(), over=(), hopper=False, every=2.4, shoe=True, effort=None):
    """A rectangular downspout from height top to foot, 2 cm off the wall. shifts: [(height, du)], a
    pair of elbows moving it du along the wall at that height (round a window). over: [(y0, y1, o)],
    mouldings o proud between those heights that the pipe bends out over. To end above a base course
    give foot = the top of the base: the shoe throws the water over it. hopper: a conductor head at the top. every: distance between its straps. shoe: the kicked-out
    foot; without it the pipe runs into the ground. 10 m plain 72 / 48 / 6 triangles."""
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
    path += [(x, foot + .16, o), (x, foot + .05, o + .09)] if shoe and e else [(x, foot - (0 if shoe else .05), o)]
    tube(m, w, path, flat_section(a, d), mat, skip_back=True, caps=bool(shoe and e))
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


def gutter(m, line, y, mat="kit_steel", size=0.14, out=0.0, ends=True, effort=None):
    """An ogee eaves gutter along a line, its rim at height y (12 / 6 / 4 triangles a wall, and its
    end caps)."""
    e, s = _eff(effort, y), size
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
        lathe(m, w, (u, y + .04, .11), [(.095, 0), (.095, .03), (.082, .035), (.078, .09), (.06, .1)] if e == 2 else [(.09, 0), (.08, .09)], "kit_steel", axis="o", sides=8 if e == 2 else 6, turn=22.5 if e == 2 else 30, caps=False)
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
    strip: 12 / 6 / 2 triangles a piece and 10 a strap). box_at_end: a junction box at its last point."""
    e = _eff(effort, min(p[1] for p in path))
    if e:
        tube(m, w, [(u, y, off) for u, y in path], round_section(r, 6 if e == 2 else 4), mat, skip_back=True, caps=False)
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
    w.bracket(m, mat, [(0, y0), (d, y0), (d, y1 - .03), (0, y1)] if y0 > LOW else [(d, y0), (d, y1 - .03), (0, y1)], u0, u1)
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


def lantern(m, w, u, y, mat="kit_black", h=0.42, o=0.2, glass="kit_lamp", effort=None):
    """A six-sided wall lantern on a scrolled arm: tapering glazed body with its corner bars, cap,
    finial (136 / 56 / 16 triangles). y: the middle of the glass."""
    e = _eff(effort, y - 2)
    g, r = h * .55, h * .22
    y0 = y - g / 2
    sides = 6 if e else 4
    lathe(m, w, (u, y0, o), [(r * .62, 0), (r, g)], glass, sides=sides, back=True, caps=False)
    lathe(m, w, (u, y0 + g, o), [(r * .9, 0), (r * 1.12, 0), (r * 1.12, .015), (r * .45, h * .16), (r * .2, h * .2), (0, h * .27)] if e == 2 else [(r * .9, 0), (r * 1.12, 0), (0, h * .22)] if e else [(r * 1.02, 0), (0, h * .22)], mat, sides=sides, back=True)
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
    lettering). About 14 triangles a digit, three times that at effort 2, where they have edges."""
    e, b, t = _eff(effort, y - 1), h * .55, h * bold / 2
    x = u - (len(text) * b + (len(text) - 1) * h * .22) / 2
    for ch in text:
        for path in _DIGITS.get(ch, [[(.9, .45), (.1, .45)]] if ch == "-" else []):
            p = [(x + px * b, y - h / 2 + py * h) for px, py in path]
            trim(m, w, p, [(-t, 0), (-t, o), (t, o), (t, 0)] if e == 2 else [(-t, o), (t, o)], mat, ends=False)
        x += b + h * .22


def number_plate(m, w, u, y, text="", h=0.1, mat="kit_black", ink="kit_plate", effort=None):
    """A plain plate with a street number (or blank): 8 triangles and the numerals."""
    b = max(1, len(text)) * h * .39 + h * .28
    w.box(m, mat, u - b, u + b, y - h * .78, y + h * .78, 0, .012)
    if text:
        numerals(m, w=_Out(w, .012), u=u, y=y, text=text, h=h, mat=ink, o=.004, effort=min(1, _eff(effort, y - 1)))


def sign_panel(m, w, r, mat="kit_sign", rim="kit_bronze", d=0.08, effort=None):
    """A blank sign panel in a slim raised frame, r its outside (22 / 22 / 14 triangles). Never
    lettered."""
    e = _eff(effort, r.y0 - 2)
    q = r.grow(-.035)
    w.rect(m, mat, q.u0, q.u1, q.y0, q.y1, d - .015)
    frame(m, w, rim, r, q, d, d - .015 if e else d, returns="i" if e else "")
    w.box(m, rim, r.u0, r.u1, r.y0, r.y1, 0, d, "lrb" + ("t" if r.y1 < TOP else "") if e else "lr")


def blade_sign(m, w, u, y, width=0.7, h=0.6, mat="kit_sign", iron="kit_iron", gap=0.12, d=0.05, effort=None):
    """A blank projecting sign hung from an iron arm, square to the wall at u, its top at y - 0.08.
    Keep y - h above 2.4 m (52 / 36 / 10 triangles)."""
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


# ---- roofs -----------------------------------------------------------------------------------
# On a roof use at_point(c, eu): u along eu, o to its right, y from the ground as everywhere.

def ring(c, eu, hu, hv):
    """The plan corners of a rectangle centred on c, half sizes hu along eu and hv across, outside on
    the right: for sweep(..., closed=True) round a chimney or a curb."""
    ev = (-eu[1], eu[0])
    return [(c[0] + a * hu * eu[0] + b * hv * ev[0], c[1] + a * hu * eu[1] + b * hv * ev[1]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def coping(m, line, y, width=0.36, over=0.05, h=0.09, mat="trim_stone", every=1.2, joint="kit_mortar", closed=False, tops=False, effort=None):
    """A stone or metal coping on a parapet, its foot at y: line runs along the parapet's outer face,
    width is the parapet's thickness. Drips both sides, a joint every `every` metres (0 = none).
    8 triangles a wall and 2 a joint."""
    e, mat = _eff(effort, y), laid(mat)
    sweep(m, line, coping_profile(width, over, h) if e else [(0, 0), (over, 0), (over, h)], mat, y, closed=closed, tops=tops)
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
        tube(m, w, [(-.08, y + h + .05, b / 2 - .1), (-.08, y + h + .11, b / 2 - .1), (.08, y + h + .11, b / 2 - .1), (.08, y + h + .05, b / 2 - .1)], flat_section(.02, .02), mat, caps=False)


def vent_stack(m, c, y, h=0.6, r=0.055, mat="kit_lead", sides=8, effort=None):
    """A plumbing vent: pipe with a flashing cone and an open top (70 / 28 / 16 triangles)."""
    e = _eff(effort, y)
    n = sides if e == 2 else 6
    lathe(m, at_point(c, tops=True), (0, y, 0), [(r * 2.4, 0), (r * 1.15, .12), (r, .12), (r, h), (r * .75, h)] if e == 2 else [(r * 2.4, 0), (r, .12), (r, h)] if e else [(r, 0), (r, h)], mat, sides=n, back=True, caps=False)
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
