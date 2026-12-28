"""Bare walls, once every building stands: the sheets of plain wall that no builder has put anything on.

The end walls of office blocks, the long sides of halls and garages, the backs along an alley come out of
the generator as one flat sheet from the ground to the roof. This pass looks at the finished meshes of all
the buildings together and finds them there, whoever drew them, by what is on the wall and before it:

    find()     every upright sheet of the main mesh without a painted window, storeys put together to one
               wall, less what stands on it or before it: windows, doors and trim of any tier, a neighbour's
               wall, another part of the same house
    Bare       such a wall: free(u0, u1, y0, y1) says whether a rectangle on it is bare and can be seen
    run()      gives each what such a wall has in Boston, by a seed: panel joints where it is a smooth sheet (the
               shader draws them), a few of the building's own windows, some long bricked up, piers, a base course,
               a coping, pipes, and along the ground doors, meters, louvres, vents, lamps and the stains under them

What reads from afar is in the painted wall itself (main tier, no more than the wall cut up), the piers,
sills and pipes are on the detail tier, all the rest on the close one.
"""
import math
import re

from . import fronts_kit
from . import grammar
from . import kit as K
from . import seams

G = None

LEAST = (3.2, 3.4, 16.0)        # m, m, m2: a smaller piece of bare wall is no fault: its width, height, area
AHEAD = 0.95                    # m: what stands no farther out than this hangs on the wall
BLOCKED = (0.7, 1.7, 2.6)       # m out from the wall: where something solid there hides it, nobody stands before it
FINE = .25                      # m: the squares a wall is looked at by
CELL = 6.0                      # m: of the grid the walls are looked up in
NOT_WALL = ("roof", "glass", "slate", "copper", "grass", "seat", "pole", "door", "frame", "awning", "canvas", "paving", "floor", "area", "step", "iron",
            "lamp", "sign", "kit_", "water", "soffit", "mech", "hatch", "void", "vine", "mirror", "shingle", "sash", "steel", "deck_", "board_black", "field", "ks_")


class Bare:
    """A plain wall: w a kit Wall over its whole length, y0 and y1 its foot and top, ref its building; ok: what of it is
    bare, by squares of about FINE, rows from the foot up."""

    def __init__(self, b, w, y0, y1, ok, faces, bands, feet=()):
        self.b, self.w, self.y0, self.y1, self.ok = b, w, y0, y1, ok        # b: which building, as a number
        self.faces = faces                      # its plain sheets: (u0, u1, y0, y1, material, number of the face, band)
        self.bands = bands                      # courses that run along it: (u0, u1, y0, y1, how far out)
        self.feet = feet                        # the bases that stand on it or right beside it: (height, how far out, material)
        self.du, self.dy = w.L / len(ok[0]), (y1 - y0) / len(ok)

    def over(self, u):
        """The courses a pipe at u bends out over, and the top and depth of the base it ends on, as K.downspout() wants them."""
        got = sorted((y0, y1, o) for a, b, y0, y1, o in self.bands if a < u + .06 and b > u - .06)
        base = max(((y1, o) for y0, y1, o in got if y0 < .3), default=(0.0, 0.0))
        return base, [q for q in got if q[0] >= .3 and q[2] > .02]

    def _span(self, u0, u1, y0, y1):
        e = 1e-6
        return (max(0, int(u0 / self.du + e)), min(len(self.ok[0]), math.ceil(u1 / self.du - e)),
                max(0, int((y0 - self.y0) / self.dy + e)), min(len(self.ok), math.ceil((y1 - self.y0) / self.dy - e)))

    def free(self, u0, u1, y0, y1):
        if u0 < -.001 or u1 > self.w.L + .001 or y1 > self.y1 + .001:
            return False
        i0, i1, j0, j1 = self._span(u0, u1, y0, y1)
        return all(0 not in self.ok[j][i0:i1] for j in range(j0, j1))

    def take(self, u0, u1, y0, y1):
        """Something hangs there from now on."""
        i0, i1, j0, j1 = self._span(u0, u1, y0, y1)
        for j in range(j0, j1):
            self.ok[j][i0:i1] = bytes(i1 - i0)

    def spans(self, y0, y1, least=.5):
        """The stretches (u0, u1) that are free from y0 to y1."""
        _, _, j0, j1 = self._span(0, 1, y0, y1)
        out, i, n = [], 0, len(self.ok[0])
        rows = self.ok[j0:j1]
        row = [all(r[i] for r in rows) for i in range(n)]
        while i < n:
            k = i
            while k < n and row[k]:
                k += 1
            if (k - i) * self.du >= least:
                out.append((i * self.du, k * self.du))
            i = max(k, i + 1)
        return out

    def rects(self, wide=LEAST[0], high=LEAST[1], area=LEAST[2], most=8):
        """The largest bare rectangles (u0, u1, y0, y1), none over another."""
        ok, out, n = [bytearray(r) for r in self.ok], [], len(self.ok[0])
        while len(out) < most:
            best, h = None, [0] * (n + 1)
            for j, row in enumerate(ok):
                stack = []                      # (start, height) of the columns still open: the largest rectangle under a histogram
                for i in range(n + 1):
                    v = h[i] = h[i] + 1 if i < n and row[i] else 0
                    s = i
                    while stack and stack[-1][1] > v:
                        s, g = stack.pop()
                        w, t = (i - s) * self.du, g * self.dy
                        if w >= wide and t >= high and w * t >= area and (best is None or w * t > best[0]):
                            best = (w * t, s, i, j + 1 - g, j + 1)
                    if v and (not stack or stack[-1][1] < v):
                        stack.append((s, v))
            if not best:
                break
            _, i0, i1, j0, j1 = best
            out.append((i0 * self.du, i1 * self.du, self.y0 + j0 * self.dy, self.y0 + j1 * self.dy))
            for j in range(j0, j1):
                ok[j][i0:i1] = bytes(i1 - i0)
        return out


def is_wall(mat):
    return not any(word in mat for word in NOT_WALL)


def find(mesh, done, solid):
    """done: [closeup.Done], solid(x, y, h): whether something stands at that plan point and height.
    -> [Bare], and per building the storeys of its painted walls: {(y0, y1): {(band, material, width of a bay): area}}"""
    planes, fronts = {}, [{} for _ in done]
    for m, p in mesh.prims.items():
        wallish, tex = is_wall(m), m in G.TEXTURED
        if not wallish and not tex:
            continue
        pos, nrm, uv, polys = p.pos, p.nrm, p.uv, p.polys
        marks = [d.start["main"].get(m, (0, 0, 0))[1] for d in done] + [len(polys)]
        v = 0
        b = 0
        for k, n in enumerate(polys):
            while marks[b + 1] <= k:
                b += 1
            i, v = v, v + n
            if n != 4 or abs(nrm[3 * i + 1]) > .01:
                continue
            nx, nz = nrm[3 * i], nrm[3 * i + 2]
            ex, ez = nz, -nx            # along the wall, to the right seen from outside: (east, south)
            c = [(pos[3 * q] * ex + pos[3 * q + 2] * ez, pos[3 * q + 1]) for q in range(i, i + 4)]
            u0, u1 = min(q[0] for q in c), max(q[0] for q in c)
            y0, y1 = min(q[1] for q in c), max(q[1] for q in c)
            if (u1 - u0) * (y1 - y0) < .5 or u1 - u0 < .4 or y1 - y0 < .25:
                continue
            if any(min(abs(q[0] - u0), abs(q[0] - u1)) > .01 or min(abs(q[1] - y0), abs(q[1] - y1)) > .01 for q in c):
                continue
            plain, band = True, None
            if tex:
                plain, band, n_bays = _windowless(uv, i)
                if not plain and band is not None and n_bays > .99:
                    row = fronts[b].setdefault((round(y0, 2), round(y1, 2)), {})
                    key = (band, m, round((u1 - u0) / n_bays, 2))
                    row[key] = row.get(key, 0) + (u1 - u0) * (y1 - y0)
            off = pos[3 * i] * nx + pos[3 * i + 2] * nz
            planes.setdefault((b, round(math.atan2(nx, nz) * 500), round(off / .025)), []).append((u0, u1, y0, y1, plain, m, nx, nz, off, k, band))
    walls = []
    for (b, _, _), faces in planes.items():
        bare = [f for f in faces if f[4]]
        if not bare or max(f[3] for f in bare) - min(f[2] for f in bare) < LEAST[1] or max(f[1] for f in bare) - min(f[0] for f in bare) < LEAST[0] \
                or sum((f[1] - f[0]) * (f[3] - f[2]) for f in bare) < LEAST[2]:
            continue
        walls.append(_Sheet(b, faces, bare))
    grid = {}
    for s in walls:
        s.cells(grid)
    for tier in (mesh, mesh.detail, mesh.close):
        _before(tier, grid)
    out = []
    for s in walls:
        w = s.bare(solid)
        if w:
            out.append(w)
    return out, fronts


def _windowless(uv, i):
    """(whether a painted quad shows no window, its band or None for a wall of glass, how many bays it is wide)"""
    us, vs = uv[2 * i:2 * i + 8:2], uv[2 * i + 1:2 * i + 8:2]
    band = min(G.NBANDS - 1, max(0, int(sum(vs) / 4 * G.NBANDS)))
    a, b = min(us), max(us)
    if band in G.CURTAIN_BANDS:
        return False, None, b - a
    wins = G.WINDOWS.get(band, ())
    if not wins:
        return b - a < 1.0 and not G.GLAZING.get(band), None, b - a
    lo = math.floor(a)
    return all(b - lo <= (x0 - 2) / G.TEX_W or a - lo >= (x1 + 2) / G.TEX_W for x0, _, x1, _ in wins), band, b - a


class _Sheet:
    """All the upright faces of one building in one plane."""

    def __init__(self, b, faces, bare):
        self.b, self.faces, self.plain = b, faces, bare
        self.nx, self.nz, self.off = bare[0][6:9]
        self.u0, self.u1 = min(f[0] for f in bare), max(f[1] for f in bare)
        self.y0, self.y1 = min(f[2] for f in bare), max(f[3] for f in bare)
        self.on, self.bands, self.feet = [], [], {}

    def cells(self, grid):
        ex, ez = self.nz, -self.nx
        n = int((self.u1 - self.u0) / (CELL / 2)) + 1
        for k in range(n + 1):
            u = self.u0 + (self.u1 - self.u0) * k / n
            for o in (0.0, AHEAD):
                x, z = ex * u + self.nx * (self.off + o), ez * u + self.nz * (self.off + o)
                c = grid.setdefault((int(x // CELL), int(z // CELL)), [])
                if self not in c:
                    c.append(self)

    def bare(self, solid):
        L, H = self.u1 - self.u0, self.y1 - self.y0
        n, m = max(1, round(L / FINE)), max(1, round(H / FINE))
        ok, du, dy = [bytearray(n) for _ in range(m)], L / n, H / m

        def paint(f, to):
            i0, i1 = max(0, (f[0] - self.u0) / du), min(n, (f[1] - self.u0) / du)
            j0, j1 = max(0, (f[2] - self.y0) / dy), min(m, (f[3] - self.y0) / dy)
            if to:                              # only squares that lie wholly in it (a hair of a seam does not count) ...
                i0, i1, j0, j1 = math.ceil(i0 - .2), int(i1 + .2), math.ceil(j0 - .2), int(j1 + .2)
            else:                               # ... or that it touches at all
                i0, i1, j0, j1 = int(i0 + .05), math.ceil(i1 - .05), int(j0 + .05), math.ceil(j1 - .05)
            if i1 > i0:
                for j in range(j0, j1):
                    ok[j][i0:i1] = bytes([to]) * (i1 - i0)
        for f in self.plain:
            paint(f, 1)
        for f in self.faces:
            if not f[4]:
                paint(f, 0)
        for f in self.on:
            paint(f, 0)
        ex, ez = self.nz, -self.nx
        # what stands a metre or two before it is asked every two metres
        ku, ky = max(1, round(L / 2.0)), max(1, round(H / 2.0))
        for i in range(ku):
            u = self.u0 + L * (i + .5) / ku
            for j in range(ky):
                y = max(.3, self.y0 + H * (j + .5) / ky)
                if any(solid(ex * u + self.nx * (self.off + o), -(ez * u + self.nz * (self.off + o)), y) for o in BLOCKED):
                    paint((self.u0 + L * i / ku, self.u0 + L * (i + 1) / ku, self.y0 + H * j / ky, self.y0 + H * (j + 1) / ky), 0)
        if not any(1 in r for r in ok):
            return None
        # plan points are (east, north): the wall runs from its left end to its right one, seen from outside
        a, b = ((ex * u + self.nx * self.off, -(ez * u + self.nz * self.off)) for u in (self.u0, self.u1))
        return Bare(self.b, K.Wall(a, b), self.y0, self.y1, ok, [(f[0] - self.u0, f[1] - self.u0, *f[2:4], f[5], f[9], f[10]) for f in self.plain],
                    [(q[0] - self.u0, q[1] - self.u0, *q[2:]) for q in self.bands], sorted(self.feet, key=lambda q: (-self.feet[q], q)))


def _before(tier, grid):
    """Note on every sheet what of this tier hangs on it."""
    for mat, p in tier.prims.items():
        pos, v = p.pos, 0
        for n in p.polys:
            i, v = 3 * v, v + n
            c = grid.get((int(pos[i] // CELL), int(pos[i + 2] // CELL)), ())
            if n > 3:                           # one longer than a cell may begin beside the wall
                q = i + 6
                far = math.hypot(pos[q] - pos[i], pos[q + 2] - pos[i + 2])
                for t in range(1, int(far / CELL) + 2) if far > 1 else ():
                    t /= int(far / CELL) + 1
                    e = grid.get((int((pos[i] + (pos[q] - pos[i]) * t) // CELL), int((pos[i + 2] + (pos[q + 2] - pos[i + 2]) * t) // CELL)), ())
                    if e is not c and e:
                        c = {*c, *e}
            for s in sorted(c, key=id) if type(c) is set else c:
                nx, nz = s.nx, s.nz
                d = pos[i] * nx + pos[i + 2] * nz - s.off
                if not -.05 < d < AHEAD:
                    continue
                pts = range(i, i + 3 * n, 3)
                ds = [pos[q] * nx + pos[q + 2] * nz - s.off for q in pts]
                if max(ds) < .003 or min(ds) > AHEAD:
                    continue
                us = [pos[q] * nz - pos[q + 2] * nx for q in pts]
                ys = [pos[q + 1] for q in pts]
                f = (min(us), max(us), min(ys), max(ys))
                if f[2] < .1 and .15 < f[3] < 1.3 and f[1] - f[0] > 1.2 and max(ds) - min(ds) < .01 and .01 < max(ds) < .2 and f[1] > s.u0 - .6 and f[0] < s.u1 + .6 \
                        and p.uv is None and p.nrm[i] * nx + p.nrm[i + 2] * nz > .99:
                    q = (round(f[3], 2), round(max(ds), 3), mat)
                    s.feet[q] = s.feet.get(q, 0) + f[1] - f[0]
                if f[1] > s.u0 and f[0] < s.u1 and f[3] > s.y0 and f[2] < s.y1:
                    if f[1] - f[0] < .07 and max(ds) < .035:            # the joint between two panels
                        continue
                    # a base or a string course is no hindrance: things stand out over it
                    course = f[1] - f[0] > 1.5 and max(ds) < .2 and (f[3] - f[2] < .5 or f[2] < .3 and f[3] < 1.1)
                    if course:
                        s.bands.append((*f, max(ds)))
                    else:
                        s.on.append(f)


# ---- what a wall is made of -------------------------------------------------------------------------

_KINDS = {}


def kind(mat):
    """The game's kind of surface of a plain material: the tables of src/building-surface.js, read from there."""
    if not _KINDS:
        text = (G.ROOT / "src/building-surface.js").read_text()
        cut = lambda a: text[text.index(a):text.index("\n}", text.index(a)) if a.endswith("{") else text.index("\n];", text.index(a))]
        _KINDS["kinds"] = set(re.findall(r"^  (\w+): kind\(", cut("const KINDS = {"), re.M))
        _KINDS["names"] = dict(re.findall(r"(\w+): '(\w+)'", cut("const BY_NAME = {")))
        _KINDS["rules"] = [(re.compile(a), b) for a, b in re.findall(r"\[/(.*?)/, '(\w+)'\]", cut("const RULES = ["))]
    exact = re.fullmatch(r"([a-z_]+)_[0-9a-f]{6}", mat)
    if exact and exact[1] in _KINDS["kinds"]:
        return exact[1]
    return _KINDS["names"].get(mat) or next((k for r, k in _KINDS["rules"] if r.search(mat)), "painted")


def stuff(mat, band=None):
    """(kind of surface, sRGB) of a wall's material; band: of the facade atlas, where it is a painted one."""
    c = G.MATERIALS[G.MAT_INDEX[mat]]["color"]
    if mat not in G.TEXTURED:
        return kind(mat), tuple(c)
    band = G.B_BRICK if band is None else band
    slots = G.SURFACE_WALLS.get(band) or (("painted",),)
    mean = G.band_average(band, *(round(u * G.TEX_W) for u in G.blank_u(band)))
    return slots[0][0], K._srgb([G.srgb_to_linear(x) * G.srgb_to_linear(t) for x, t in zip(mean, c)])


def tone(sort, rgb, k=1.0, by=(0, 0, 0)):
    """A flat colour of that kind of surface, k times as light and `by` (sRGB steps) off."""
    c = tuple(max(0, min(255, round(q * k + d))) for q, d in zip(rgb, by))
    return G.plain_material("%s_%02x%02x%02x" % (sort, *c), c)


MASONRY = {"brick", "brick_old", "block", "ashlar", "ashlar_large", "sandstone", "brownstone", "rockface", "granite", "rustic", "trim_brown"}
BRICKS = {"brick", "brick_old"}
WOODEN = {"clapboard", "wood", "shake", "shingle"}
RUNS = MASONRY | {"trim_concrete", "trim_granite", "trim_stone", "aggregate", "precast", "boards", "stucco", "render"}   # what water leaves its marks on
SHEETS = {"trim_concrete": "precast", "aggregate": "precast", "trim_granite": "ashlar_large", "trim_stone": "ashlar_large", "stucco": "render", "painted": "render", "metal": "panel"}
#        a smooth sheet, and what it becomes: the same surface with its joints (src/building-surface.js KINDS)


# ---- dressing them ----------------------------------------------------------------------------------

_pipes = {}                     # building -> where its rain pipes come down
FLOOR = 2.75                    # m: the windows of the storey standing on the ground are left out
DOORS = ("kit_grey", "kit_bronze", "kit_green", "kit_grey", "kit_door_blue")


def run(mesh, ctx, done, note=None):
    """Called once by the generator, before it writes its files. done: [closeup.Done]. note(building) is told of
    every wall when it is dressed (tools/check_closeup.py)."""
    # (most of the backdrop houses note no volumes: their outline on the map stands for them)
    outlines = {}
    for cell in ctx.grid.values():
        for ref, rings in cell:
            outlines.setdefault(ref, {})[id(rings)] = rings[0]
    done = [d if d.massing else d._replace(massing=[(ring, 0.0, d.top) for ring in outlines.get(d.ref, {}).values()]) for d in done]
    seams.apart(mesh, ctx, done)
    walls, fronts = find(mesh, done, solids(done))
    _pipes.clear()
    drop = {}                                   # material -> numbers of the faces of the main mesh that are replaced
    for w in walls:
        lit = {m: q.n for m, q in ctx.lit.prims.items()}
        _Dress(mesh, ctx, w, done[w.b], fronts[w.b], drop).all()
        for m, q in ctx.lit.prims.items():
            ctx.lit_owner[m].extend([w.b] * ((q.n - lit.get(m, 0)) // 4))
        if note:
            note(done[w.b].ref)
    _remove(mesh, drop)
    seams.run(mesh, done)


def solids(done):
    """solid(x, y, h): whether a building stands at that plan point and height, by the volumes of all of them."""
    size, grid = 16.0, {}
    for d in done:
        for ring, base, top in d.massing:
            xs, ys = [p[0] for p in ring], [p[1] for p in ring]
            for i in range(int(min(xs) // size), int(max(xs) // size) + 1):
                for j in range(int(min(ys) // size), int(max(ys) // size) + 1):
                    grid.setdefault((i, j), []).append(([ring], base, top))

    def solid(x, y, h):
        return any(base < h < top and G.poly_contains(rings, (x, y)) for rings, base, top in grid.get((int(x // size), int(y // size)), ()))
    return solid


def _remove(mesh, drop):
    for m, gone in drop.items():
        p = mesh.prims[m]
        q = type(p)(p.uv is not None, mesh.exact)
        v = i = 0
        for k, n in enumerate(p.polys):
            # the triangles of a face follow each other and name only its own vertices
            j = i
            while j < len(p.idx) and v <= p.idx[j] < v + n:
                j += 3
            if k not in gone:
                q.pos.extend(p.pos[3 * v:3 * (v + n)])
                q.nrm.extend(p.nrm[3 * v:3 * (v + n)])
                if q.uv is not None:
                    q.uv.extend(p.uv[2 * v:2 * (v + n)])
                q.idx.extend(c - v + q.n for c in p.idx[i:j])
                q.n += n
                q.polys.append(n)
            v, i = v + n, j
        assert v == p.n and i == len(p.idx), m
        mesh.prims[m] = q


class _Dress:
    """One bare wall being dressed."""

    def __init__(self, mesh, ctx, bare, d, front, drop):
        self.mesh, self.far, self.m, self.ctx, self.bare, self.d, self.drop = mesh, mesh.detail, mesh.close, ctx, bare, d, drop
        self.w = w = bare.w
        x, y = w.at(w.L / 2)
        self.r = K.rng(f"{d.ref}|bare {x:.0f} {y:.0f} {bare.y0:.0f}", "")
        self.big = max(bare.faces, key=lambda f: (f[1] - f[0]) * (f[3] - f[2]))
        self.kind, self.rgb = stuff(self.big[4], self.big[6])
        self.front, self.now = front, {}         # now: number of a face -> what joints() made of it
        self.drops = K.rng(f"{d.ref}|bare {x:.0f} {y:.0f} {bare.y0:.0f}", " drops")
        self.H = bare.y1 - max(0.0, bare.y0)
        self.ground = bare.y0 < .6
        R = grammar.REACH
        self.near = R[0] < x < R[1] and R[2] < y < R[3]
        self.seen = R[0] - 120 < x < R[1] + 120 and R[2] - 120 < y < R[3] + 120
        self.doors = []
        # what hangs on it comes from its own module, by a photograph or as an estimate (fronts_kit.bare_wall): not a second time from here
        self.furnished = any(n[0] * w.n[0] + n[1] * w.n[1] > .98 and abs((x - p[0]) * n[0] + (y - p[1]) * n[1]) < .7
                             and abs((x - p[0]) * n[1] - (y - p[1]) * n[0]) < (L + w.L) / 2 - .5 * min(L, w.L) for p, n, L in fronts_kit.DRESSED)

    def all(self):
        self.rects = self.bare.rects()
        if not self.rects:
            return
        windows = self.windows() if self.d.kind != "own" else []
        if not windows:
            self.joints()
        if not self.seen:
            return
        self.trim(windows)
        self.piers = [] if windows else self.stand_piers()
        if not windows and not self.piers:
            self.relief()
        self.plan_foot()
        if self.near and self.ground and not self.furnished:
            self.pipes()
            self.along_the_ground()
        self.foot()

    def here(self, u, y):
        """(kind of surface, sRGB, foot) of the wall at that spot: it may be stone below and brick above."""
        if self.now is not None:
            for u0, u1, y0, y1, mat, k, band in self.bare.faces:
                if u0 - .01 <= u <= u1 + .01 and y0 - .01 <= y <= y1 + .01:
                    kind, rgb = stuff(mat, band)
                    return self.now.get(k, kind), rgb, y0
        return self.kind, self.rgb, self.bare.y0

    # -- main tier: the sheet itself

    def joints(self):
        """A smooth sheet gets the joints of its slabs: the same surface under the name that has them. One with grooves drawn
        on it has its joints already."""
        if len({round(y0, 1) for a, c, y0, y1, o in self.bare.bands if y1 - y0 < .12 and y0 > .5}) > 1:
            return
        for u0, u1, y0, y1, mat, k, band in self.bare.faces:
            if mat in G.TEXTURED or (u1 - u0) * (y1 - y0) < 6 or y1 - y0 < 1.5:
                continue
            sort, rgb = stuff(mat)
            to = SHEETS.get(sort)
            if to and "paint" not in mat:
                self.drop.setdefault(mat, set()).add(k)
                self.w.rect(self.mesh, tone(to, rgb), u0, u1, y0, y1)
                self.now[k] = to
                if mat == self.big[4]:
                    self.kind = to

    def windows(self):
        """A few of the building's own windows, on its own storeys. -> their Rects, the bricked-up ones apart in self.shut."""
        self.shut = []
        rows = {q: max(v, key=v.get) for q, v in self.front.items()}
        if not rows or self.kind not in MASONRY | WOODEN | {"precast", "boards", "stucco", "aggregate"}:
            return []
        areas = {}
        for (y0, y1), v in self.front.items():
            for key, a in v.items():
                if y0 > FLOOR:
                    areas[key[:2]] = areas.get(key[:2], 0) + a
        if not areas:
            return []
        band, mat = max(areas, key=areas.get)
        wins = G.WINDOWS.get(band, ())
        bays = [k[2] for v in self.front.values() for k in v if k[0] == band]
        bay = sorted(bays)[len(bays) // 2]
        rows = sorted(q for q in rows if q[0] > FLOOR and q[1] - q[0] > 2.3 and q[1] < self.bare.y1 + .02)
        rows = [q for i, q in enumerate(rows) if not i or q[0] > rows[i - 1][1] - .05]
        L, r = self.w.L, self.r
        if not wins or not rows or L < bay + .8 or len(wins) > 3 or not 1.6 < bay < 6:
            return []
        n = max(1, min(int((L - .6) / (bay * 1.15)), round(L / (5.2 if len(rows) > 5 else 6.4) + r.uniform(-.4, .4))))
        cell = L / n
        at = [cell * (i + .5) + r.uniform(-.5, .5) * min(1.6, cell - bay - .2) for i in range(n)] if cell > bay + .2 else [cell * (i + .5) for i in range(n)]
        if n == 1:
            at = [L * r.choice((.35, .5, .65)) if L > 2 * bay else L / 2]
        x0, x1 = min(q[0] for q in wins) / G.TEX_W, max(q[2] for q in wins) / G.TEX_W
        cols = [u - bay * (x0 + x1) / 2 for u in at]                    # where the bays begin
        cols = [c for c in cols if c > .02 and c + bay < L - .02]
        open_, got = {}, []
        dead = {c for c in cols if r.random() < .18}                    # a flue behind it: bricked up from top to bottom
        for y0, y1 in rows:
            for c in cols:
                a, b = c + bay * x0 - .15, c + bay * x1 + .15
                lo, hi = y1 - (y1 - y0) * max(q[3] for q in wins) / G.BAND_H, y1 - (y1 - y0) * min(q[1] for q in wins) / G.BAND_H
                if not self.bare.free(a, b, lo - .2, hi + .2):
                    continue
                if c in dead and len(cols) > 1 or r.random() < .1:
                    self.shut += [K.Rect(c + bay * q[0] / G.TEX_W, c + bay * q[2] / G.TEX_W, lo, hi) for q in wins]
                else:
                    open_[y0, y1, c] = True
                    got += [K.Rect(c + bay * q[0] / G.TEX_W, c + bay * q[2] / G.TEX_W, y1 - (y1 - y0) * q[3] / G.BAND_H, y1 - (y1 - y0) * q[1] / G.BAND_H, 0, 0, band) for q in wins]
        if not got:
            self.shut = []
            return []
        # The sheets are laid anew in the material of the front, cut along its floors and beside the windows.
        vb, vt = G.band_v(band)
        a0, a1 = G.blank_u(band)
        for u0, u1, y0, y1, old, k, _ in self.bare.faces:
            self.drop.setdefault(old, set()).add(k)
            mine = [q for q in rows if q[0] > y0 - .03 and q[1] < y1 + .03]
            cs = [c for c in cols if c > u0 - .001 and c + bay < u1 + .001 and any((*q, c) in open_ for q in mine)]
            us = [u0] + [q for c in cs for q in (c, c + bay)] + [u1]
            for i, (a, b) in enumerate(zip(us, us[1:])):
                if b - a < .001:
                    continue
                # a strip without windows stays in one piece from the bottom to the top; seams.py puts a strip behind its edges
                cut = [q for q in mine if (*q, us[i]) in open_] if i % 2 else []
                y = y0
                for q in cut:
                    if q[0] > y + .04:
                        self.mesh.wall(mat, self.w.at(a), self.w.at(b), y, q[0], (a0, a1, vb, vt))
                        y = q[0]
                    top = q[1] if q[1] < y1 - .04 else y1
                    self.mesh.wall(mat, self.w.at(a), self.w.at(b), y, top, (0.0, 1.0, vb, vt))
                    y = top
                if y < y1 - .001:
                    self.mesh.wall(mat, self.w.at(a), self.w.at(b), y, y1, (a0, a1, vb, vt))
        for y0, y1, c in open_:
            G.light_windows(self.ctx, self.d.vol, band, self.w.at(c), self.w.at(c + bay), y0, y1, 1, self.w.n, floor=rows.index((y0, y1)) + 1)
        self.kind, self.rgb = stuff(mat, band)
        self.now = None                         # one stuff all over now
        for q in got + self.shut:
            self.bare.take(q.u0 - .2, q.u1 + .2, q.y0 - .15, q.y1 + .25)
        return got

    # -- detail tier: what stands out of it

    def trim(self, windows):
        """Sills, lintels, stains under them; the windows that were bricked up."""
        w, far, m, r = self.w, self.far, self.m, self.r
        stone = K.pick(self.d.ref, "bare sills", "trim_stone", "trim_stone", "trim_concrete")
        lintels = self.kind in MASONRY and K.pick(self.d.ref, "bare heads", True, True, False)
        for q in windows + getattr(self, "shut", []):
            w.box(far, stone, q.u0 - .09, q.u1 + .09, q.y0 - .11, q.y0, 0, .07, "flrt" if q.y0 < 9 else "f")
            if lintels:
                w.box(far, stone, q.u0 - .12, q.u1 + .12, q.y1, q.y1 + .2, 0, .025, "f")
            if q.y0 < 16 and self.near:
                for u in (q.u0 - .03, q.u1 + .03):
                    if r.random() < .7:
                        self.stain(u, q.y0 - .11, r.uniform(.07, .13), r.uniform(.4, 1.3))
        old = tone(self.kind, self.rgb, .93, (4, 0, -3))
        for q in getattr(self, "shut", []):
            w.rect(far, old, q.u0, q.u1, q.y0, q.y1, .02)
            if q.y0 < 14 and self.near:
                w.rect(m, "kit_soot", q.u0 - .004, q.u0 + .012, q.y0, q.y1, .024)
                w.rect(m, "kit_soot", q.u0, q.u1, q.y1 - .014, q.y1 + .002, .024)
                w.rect(m, "kit_mortar", q.u1 - .01, q.u1 + .002, q.y0, q.y1, .024)

    def stain(self, u, y, wide, long, k=.94):
        """Where water has run down from y: a few thin streaks that end at different heights, hardly darker than the wall is there."""
        kind, rgb, foot = self.here(u, y - .05)
        long, r = min(long, y - .02, y - foot), self.drops
        if long < .15 or kind not in RUNS:
            return
        n = max(2, min(5, round(wide / .06)))
        for i in range(n):
            x, a, h = u + wide * ((i + r.uniform(.2, .8)) / n - .5), r.uniform(.006, .015), long * r.uniform(.3, 1.0)
            self.w.face(self.m, tone(kind, rgb, k if i % 2 else (1 + k) / 2), [(x + r.uniform(-.006, .006), y - h, .005), (x + a, y, .005), (x - a, y, .005)])

    def stand_piers(self):
        """Piers every five metres or so on a long low wall, with a course or two stepping out over the bays between them; on a
        high one a string course at every other floor. -> the middles of the piers."""
        w, far, b = self.w, self.far, self.bare
        L, got = w.L, []
        if self.kind in WOODEN or self.kind in ("panel", "ribbed", "terracotta", "glass"):
            return got
        brick = self.kind in BRICKS
        if self.ground and (brick or self.kind not in MASONRY):
            got = self.stand_between(0.0, L, b.y1, brick)
            if not got:                         # windows above: the piers end under them
                low = max((q for q in self.rects if q[2] < .6 and q[3] < b.y1 - .5), key=lambda q: q[1] - q[0], default=None)
                got = low and self.stand_between(low[0], low[1], low[3], brick) or []
        if not got and self.H > 11 and L > 4 and self.d.kind != "own":
            stone = "trim_stone" if brick else tone("trim_concrete", self.rgb, .95)
            for y in sorted({round(q[0], 2) for q in self.front if q[0] > 3})[::3]:
                for u0, u1 in b.spans(y - .3, y + .3, 2.0):
                    w.box(far, stone, u0, u1, y - .12, y + .12, 0, .05, "fb" if y > 3 else "f")
        return got

    def stand_between(self, a, c, top, brick):
        """The piers from a to c along the wall, up to `top`: their middles, none where fewer than three have room."""
        w, far, b, L = self.w, self.far, self.bare, c - a
        if L < 7.5 or not 3.4 < top - max(0.0, b.y0) < 13.5:
            return []
        n = max(2, round((L - .5) / K.rng(self.d.ref, "piers").uniform(4.4, 6.0)))
        half, d, got = (.24 if top < 8 else .3), .11, []
        at = [a + half + .04 + (L - 2 * half - .08) * i / n for i in range(n + 1)]
        at = [u for u in at if b.free(u - half, u + half, max(.0, b.y0), top - .3) and not any(y1 > .8 and p < u < q and o > .02 for p, q, y0, y1, o in b.bands if y1 < top - .8)]
        if len(at) < 3 and L > 12:
            return []
        for u in at:
            y = min(b.y0, -.25)
            while y < top - .33:                # each stretch in the stuff the wall has there
                kind, rgb, _ = self.here(u, max(y, b.y0) + .02)
                up = min([f[3] for f in b.faces if f[0] <= u <= f[1] and f[2] <= max(y, b.y0) + .02 < f[3] and self.now is not None and f[3] < top - .4] + [top - .32])
                w.box(far, tone(kind, rgb), u - half, u + half, y, up, 0, d, "flr")
                y = up
            w.bracket(far, tone(kind, rgb), [(d, top - .32), (.0, top - .16)], u - half, u + half, caps=False)
            b.take(u - half, u + half, b.y0, top)
            got.append(u)
        if len(got) > 2 and brick:
            mine = tone(self.kind, self.rgb)
            for u0, u1 in zip(got, got[1:]):
                if u1 - u0 < 7 and b.free(u0 + half + .05, u1 - half - .05, top - .9, top - .35):
                    w.box(far, mine, u0 + half, u1 - half, top - .72, top - .4, 0, .055, "fb")
                    for k in range(2) if self.near and top < 9 else ():
                        w.box(self.m, mine, u0 + half, u1 - half, top - .72 - .068 * (k + 1), top - .72 - .068 * k, 0, .036 - .018 * k, "fb")
        self.fill_bays(got, half)
        return got

    def relief(self):
        """A large sheet without windows or piers, seen across a yard: a coping, a course over the ground storey, slots
        from there to the top every few metres and banks of louvres between them."""
        w, far, b, r = self.w, self.far, self.bare, K.rng(self.d.ref, "bare relief")
        L, top = w.L, b.y1
        if not self.ground or self.H < 6.5 or L < 9 or self.kind in WOODEN or self.kind in MASONRY - BRICKS:
            return
        dark, edge = tone("painted", self.rgb, .62), tone("metal", self.rgb, .8)
        for u0, u1 in b.spans(top - .3, top, 2.0):
            w.box(far, edge, u0, u1, top - .26, top - .02, 0, .07, "fb")
        y = 3.55
        for u0, u1 in b.spans(y - .1, y + .2, 3.0):
            w.box(far, edge, u0, u1, y, y + .16, 0, .05, "fb")
        n = max(2, round(L / r.uniform(5.2, 7.0)))
        pitch = L / n
        if top - y > 2.5:
            for i in range(1, n):
                u = pitch * i
                if b.free(u - .06, u + .06, y + .3, top - .4):
                    w.rect(far, dark, u - .05, u + .05, y + .2, top - .3, .008)
        high = min(1.5, (top - y) * .32)
        for i in range(r.randrange(2), n, 2 if n > 3 else 3):
            u, y0 = pitch * (i + .5), y + (top - y) * .52
            q = K.Rect(u - min(1.3, pitch * .3), u + min(1.3, pitch * .3), y0, y0 + high)
            if high > .7 and b.free(q.u0 - .1, q.u1 + .1, q.y0 - .1, q.y1 + .1):
                w.rect(far, "kit_dark", q.u0, q.u1, q.y0, q.y1, .01)
                K.frame(far, w, edge, q, q.grow(-.07), .05, 0, returns="")
                k = max(3, round(high / .3))
                for j in range(k):
                    h = (q.h - .14) / k
                    w.rect(far, edge, q.u0 + .07, q.u1 - .07, q.y0 + .07 + h * j, q.y0 + .07 + h * (j + .55), .03)
                b.take(q.u0 - .1, q.u1 + .1, q.y0 - .1, q.y1 + .1)

    def fill_bays(self, piers, half):
        """Between the piers of a hall or a garage: an opening long bricked up, a barred window, a louvre, or nothing."""
        w, far, m, r, b = self.w, self.far, self.m, self.r, self.bare
        sash = K.pick(self.d.ref, "bare sash", "kit_iron", "kit_grey", "kit_green")
        pane = K.pick(self.d.ref, "bare panes", "bricked", "barred", "mixed")
        sill = min(max(1.5, self.H * .42), 3.0)
        high = min(1.7, self.H - sill - 1.1)
        if high < .7:
            return
        for u0, u1 in zip(piers, piers[1:]):
            u, wide = (u0 + u1) / 2, min(2.1, (u1 - u0) * .42)
            q = K.Rect(u - wide / 2, u + wide / 2, sill, sill + high)
            x = r.random()
            if u1 - u0 > 7.5 or x < .3 or not b.free(q.u0 - .1, q.u1 + .1, q.y0 - .2, q.y1 + .3):
                continue
            kind, rgb, _ = self.here(u, sill + high / 2)
            old, stone = tone(kind, rgb, .92, (5, 0, -4)), "trim_stone" if kind in BRICKS else "trim_concrete"
            w.box(far, stone, q.u0 - .08, q.u1 + .08, q.y0 - .1, q.y0, 0, .06, "flrt" if q.y0 < 2.6 else "flr")
            w.box(far, stone, q.u0 - .15, q.u1 + .15, q.y1, q.y1 + .2, 0, .02, "f")
            if pane == "bricked" or pane == "mixed" and x < .65:
                w.rect(far, old, q.u0, q.u1, q.y0, q.y1, .014)
                w.rect(m, "kit_soot", q.u0 - .004, q.u0 + .012, q.y0, q.y1, .018)
                w.rect(m, "kit_soot", q.u0, q.u1, q.y1 - .014, q.y1 + .002, .018)
                w.rect(m, "kit_mortar", q.u1 - .01, q.u1 + .002, q.y0, q.y1, .018)
            else:
                w.rect(far, "glass_dark", q.u0, q.u1, q.y0, q.y1, .014)
                n, k = max(2, round(wide / .5)), max(2, round(high / .42))
                K.frame(far, w, sash, q, q.grow(-.045), .03, 0, returns="")
                for i in range(1, n):
                    x = q.u0 + wide * i / n
                    w.rect(m, sash, x - .013, x + .013, q.y0 + .04, q.y1 - .04, .028)
                for i in range(1, k):
                    y = q.y0 + high * i / k
                    w.rect(m, sash, q.u0 + .04, q.u1 - .04, y - .013, y + .013, .026)
                if q.y0 < 2.4:
                    K.window_bars(m, w, q, pitch=.16, effort=1)
            for s in (q.u0 - .02, q.u1 + .02):
                self.stain(s, q.y0 - .1, r.uniform(.08, .16), r.uniform(.4, 1.1))
            b.take(q.u0 - .15, q.u1 + .15, q.y0 - .2, q.y1 + .2)

    def plan_foot(self):
        """Where a base course goes: where the wall comes down to the ground without one."""
        b, self.base = self.bare, None
        if not self.ground:
            return
        r = K.rng(self.d.ref, "bare base")
        h, d = r.choice((.3, .45, .6, .75)), .045
        low = min(b.faces, key=lambda f: (f[2], f[0] - f[1]))           # (a wall may be stone below and brick above)
        kind, rgb = (self.kind, self.rgb) if low[4] == self.big[4] else stuff(low[4], low[6])
        if kind in WOODEN:
            mat, h = "trim_concrete", .45
        elif kind in BRICKS and r.random() < .5:
            mat = "blk_granite"
        else:
            mat = tone("trim_concrete", rgb if kind not in BRICKS else (170, 164, 154), .82)
        if b.feet:                                              # as the one it has already, or its neighbour in the same wall
            h, d, mat = b.feet[0]
        there = [(a, c) for a, c, y0, y1, o in b.bands if y0 < .3]
        spans = [q for a, c in b.spans(max(0.0, b.y0), h, .5) for q in self.w.spans(there, a, c, .4)]
        # it runs behind the piers
        for p in self.piers:
            spans.append((p - .3, p + .3))
        spans.sort()
        run = []
        for a, c in spans:
            if run and a < run[-1][1] + .3:
                run[-1][1] = max(c, run[-1][1])
            else:
                run.append([a, c])
        self.base = (h, d, mat, run)
        b.bands += [(a, c, min(b.y0, -.25), h, d) for a, c in run]

    def foot(self):
        if self.base:
            h, d, mat, run = self.base
            for a, c in run:
                for a, c in self.w.spans(self.doors, max(0.0, a), min(self.w.L, c), .1):
                    self.w.bracket(self.far, mat, [(d, min(self.bare.y0, -.25)), (d, h - .03), (0, h)], a, c)

    # -- close tier: what hangs on it

    def pipes(self):
        """Rain pipes from the top to the ground, beside a pier or near an end."""
        w, b, r = self.w, self.bare, self.r
        L, top = w.L, b.y1 - .25
        if top < 2.6 or self.d.kind == "own" and (top > 25 or L < 9):      # (a short one of those is the side of a porch)
            return
        n, there = max(1, round(L / 14)), _pipes.setdefault(self.d.ref, [])
        for i in range(n):
            goal = L * (i + .5) / n if n > 1 else r.choice((.3, L - .3))
            if self.piers:
                goal = min((p + s * .5 for p in self.piers for s in (-1, 1)), key=lambda u: abs(u - goal))
            for u in sorted((k * .25 + .25 for k in range(int(L / .25))), key=lambda u: abs(u - goal)):
                if abs(u - goal) > 3 or u < .2 or u > L - .2:
                    continue
                (base, out), over = b.over(u)
                if any(G.dist(w.at(u), q) < 6.0 for q in there):          # (a wall in short steps has one for them all)
                    continue
                if b.free(u - .12, u + .12, base, top) and not any(abs(u - p) < .36 for p in self.piers):
                    there.append(w.at(u))
                    mat = K.pick(self.d.ref, "bare pipe", "kit_steel", tone("metal", self.rgb, .72), tone("metal", self.rgb, .9))
                    w.box(self.far, mat, u - .045, u + .045, base + .15, top, 0, .085, "flr")
                    K.downspout(self.m, w, u, top, foot=base, mat=mat, over=over, hopper=top < 12, effort=2 if top < 9 else 1, every=2.4)
                    b.take(u - .2, u + .2, base, top)
                    break

    def along_the_ground(self):
        """Doors, meters, louvres, vents, taps and lamps: more of them the longer the wall, none beside its like."""
        w, b, r, L = self.w, self.bare, self.r, self.w.L
        if self.d.kind == "own" and L < 9:
            return
        most = {"door": 1 + int(L / 26) if L > 5.5 else 0, "meters": 1, "gas": 1, "louvre": 1 + int(L / 14), "low": 1 + int(L / 18), "hood": 1 + int(L / 16),
                "dryers": 1 if self.d.kind != "own" else 0, "tap": 1, "conduit": 1 + int(L / 15), "fire": 1 if L > 14 else 0, "box": 1 + int(L / 20)}
        if self.d.kind == "own" and self.kind not in BRICKS | {"precast", "render", "panel", "boards", "ribbed"}:
            most.update(door=0, meters=0, gas=0, dryers=0, hood=0)          # a hall of cut stone keeps those at the back
        half = {"door": .72, "meters": .55, "gas": .42, "louvre": .42, "low": .5, "hood": .3, "dryers": .45, "tap": .15, "conduit": .2, "fire": .25, "box": .2}
        up = {"door": 3.3, "meters": 3.2, "gas": 1.1, "louvre": 2.95, "low": 1.15, "hood": 3.0, "dryers": 2.6, "tap": 1.0, "conduit": 3.0, "fire": 1.1, "box": 1.8}
        weight = {"door": 6, "meters": 3, "gas": 2, "louvre": 3, "low": 2, "hood": 2, "dryers": 2, "tap": 1.5, "conduit": 3, "fire": 1, "box": 2}
        for a, c in b.spans(1.2, 2.2, 1.0):
            u = a + r.uniform(.3, 1.3)
            while u < c - .3:
                can = [k for k in most if most[k] > 0 and u + 2 * half[k] < c - .1 and up[k] < b.y1 - .2]
                if not can:
                    break
                k = r.choices(can, [weight[q] for q in can])[0]
                x = u + half[k]
                base, out = b.over(x)[0]
                if out > .16 or base > 1.0 or self.ctx.footprint_at(w.at(x, .7)) is not None or not b.free(x - half[k], x + half[k], base if k != "door" else 0.0, up[k]):
                    u += .5
                    continue
                if getattr(self, k)(x, base, out) is not False:
                    most[k] -= 1
                    b.take(x - half[k], x + half[k], 0.0, up[k])
                    u = x + half[k] + r.uniform(.5, 2.4 if L < 20 else 3.4)
                else:
                    u += .5
        y = 3.5
        if self.H > 4.4:
            for i in range(max(1, round(L / 12)) if L > 6 else 0):
                u = L * (i + .5) / max(1, round(L / 12))
                if b.free(u - .25, u + .25, y - .25, y + .3) and not any(abs(u - (p + q) / 2) < 4 for p, q in self.doors):
                    self.lamp(u, y)

    def lamp(self, u, y):
        K.wall_pack(self.m, self.w, u, y)
        self.w.box(self.far, "kit_bronze", u - .15, u + .15, y - .06, y + .15, 0, .13, "fb")
        K.glow(self.ctx, self.w, K.Rect(u - .1, u + .1, y - .1, y), o=.14, mat="lit_cool", on=17.0, off=30.8)
        self.bare.take(u - .25, u + .25, y - .25, y + .3)

    def door(self, u, base, out):
        w, m, r = self.w, self.m, self.r
        pair = r.random() < .22
        if pair and not self.bare.free(u - 1.1, u + 1.1, 0.0, 3.3):
            pair = False
        k = 2 if pair else 1
        y = .12
        q = K.door(m, w, u, y, .91, leaves=k, style=r.choice(("flush", "vision", "flush", "louvred")), mat=r.choice(DOORS), frame_mat="kit_grey", handle="lever",
                   metal="kit_steel", kick=True, closed_by=True, far=self.far)
        w.box(self.far, "trim_concrete", q.u0 - .15, q.u1 + .15, -.2, y, 0, .29, "flrt")
        K.flashing(m, w.part(q.u0 - .08, q.u1 + .08), q.y1 + .02, .06, "kit_steel")
        self.doors.append((q.u0 - .02, q.u1 + .02))
        if self.H > 6 and self.bare.free(q.u0 - .35, q.u1 + .35, 2.9, 3.3):
            a, c = q.u0 - .3, q.u1 + .3
            w.box(self.far, "trim_concrete", a, c, 3.02, 3.16, 0, .8, "flrb")
            for x in (a + .08, c - .12):        # held by two brackets
                w.bracket(m, "kit_steel", [(.0, 2.62), (.06, 2.62), (.7, 3.0), (.7, 3.02), (0, 3.02)], x, x + .04)
        self.lamp(u, q.y1 + .45)
        if r.random() < .4 and self.bare.free(q.u1 + .1, q.u1 + .5, 1.0, 1.7):
            K.junction_box(m, w, q.u1 + .28, 1.35, size=.12)

    def meters(self, u, base, out):
        w = self.w.out(out) if base > .9 else self.w
        n = self.r.choice((1, 2, 2, 3))
        for i in range(n):
            K.electric_meter(self.m, w, u + .36 * (i - (n - 1) / 2), 1.5, rise=0 if n > 1 else 1.3)
        w.box(self.far, "kit_grey", u - .18 * n + .05, u + .18 * n - .05, 1.2, 1.7, 0, .1, "flr")
        if n > 1:
            w.box(self.m, "kit_grey", u - .18 * n, u + .18 * n, 1.84, 2.0, 0, .12)
            K.conduit(self.m, w, [(u, 2.0), (u, 3.1)], mat="kit_grey", r=.03, off=.05)

    def gas(self, u, base, out):
        K.gas_meter(self.m, self.w.out(out), u, 0.0)
        self.w.box(self.far, "kit_grey", u + .0, u + .24, .34, .64, out, out + .2, "flrt")

    def louvre(self, u, base, out):
        q = K.Rect(u - .36, u + .36, 2.3, 2.86)
        K.louvre(self.m, self.w, q, mat=K.pick(self.d.ref, "bare vents", "kit_steel", "kit_bronze"), pitch=.07, depth=.03)
        self.w.rect(self.far, "kit_dark", q.u0, q.u1, q.y0, q.y1, .005)
        self.stain(u, q.y0, .6, self.r.uniform(.4, .9) * self.r.uniform(.8, 1.0))

    def low(self, u, base, out):
        if base > .3:
            return False
        q = K.Rect(u - .42, u + .42, .4, 1.0)
        K.louvre(self.m, self.w, q, mat="kit_grey", pitch=.07, depth=.03)
        self.w.rect(self.far, "kit_dark", q.u0, q.u1, q.y0, q.y1, .005)

    def hood(self, u, base, out):
        K.vent_hood(self.m, self.w, u, 2.5, .4, .32, .19)
        self.w.box(self.far, "kit_steel", u - .19, u + .19, 2.51, 2.76, 0, .15, "flr")
        self.stain(u, 2.5, .34, self.r.uniform(.5, 1.0), .9)

    def dryers(self, u, base, out):
        for i in range(self.r.choice((2, 3))):
            K.dryer_vent(self.m, self.w, u - .3 + .3 * i, 2.3, "kit_white")

    def tap(self, u, base, out):
        K.hose_bib(self.m, self.w, u, max(.6, base + .15))
        self.stain(u, max(.6, base + .15) - .06, .12, .5, .9)

    def conduit(self, u, base, out):
        side = self.r.choice((-1, 1))
        K.conduit(self.m, self.w, [(u, 1.3), (u, 2.7), (u + side * .12, 2.82)] if self.r.random() < .5 else [(u, max(base, .3)), (u, 2.9)], box_at_end=True)
        K.junction_box(self.m, self.w, u, 1.35, size=.16, d=.07, mat="kit_grey")

    def fire(self, u, base, out):
        K.sprinkler_connection(self.m, self.w.out(out) if base > .6 else self.w, u, .85)

    def box(self, u, base, out):
        K.cabinet(self.m, self.w, u - .17, u + .17, 1.15, 1.7, d=.16)
        K.conduit(self.m, self.w, [(u, 1.7), (u, 2.6)], mat="kit_grey", r=.016)
