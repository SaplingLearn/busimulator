"""What parts of the kit and built-in things are drawn on (docs/plan-interiors.md, "The kit").

Faces are kept in a right-handed space (x right, y up, z out of a part's front). The meshes of
I.mesh(r) take plan coordinates (x = u, y up, z = v) instead: `zs` = -1 turns every z they are given.
"""
import contextlib
import math


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def unit(a):
    k = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / k, a[1] / k, a[2] / k)


def normal(p):
    """Unit normal of a polygon, counter-clockwise seen from its front (Newell)."""
    x = y = z = 0.0
    for i in range(len(p)):
        a, b = p[i - 1], p[i]
        x += (a[1] - b[1]) * (a[2] + b[2])
        y += (a[2] - b[2]) * (a[0] + b[0])
        z += (a[0] - b[0]) * (a[1] + b[1])
    return unit((x, y, z))


class Mesh:
    def __init__(self, zs=1):
        self.faces = []                      # (points: 3 or 4, material's name, shades or None)
        self._zs = zs
        self._m = ((1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0))

    # -- placing: move to (x, y, z), then turn rz, rx, ry degrees
    @contextlib.contextmanager
    def at(self, x=0.0, y=0.0, z=0.0, rx=0.0, ry=0.0, rz=0.0):
        cx, sx, cy, sy, cz, sz = [f(math.radians(a)) for a in (rx, ry, rz) for f in (math.cos, math.sin)]
        r = ((cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx), (cx * sz, cx * cz, -sx), (-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx))
        n = [(*r[i], (x, y, z * self._zs)[i]) for i in range(3)]
        m = self._m
        self._m = tuple(tuple(sum(m[i][k] * n[k][j] for k in range(3)) + (m[i][3] if j == 3 else 0) for j in range(4)) for i in range(3))
        try:
            yield self
        finally:
            self._m = m

    def _put(self, mat, p, shade=None):
        """p: points in the mesh's own right-handed frame."""
        m = self._m
        w = tuple(tuple(r[0] * q[0] + r[1] * q[1] + r[2] * q[2] + r[3] for r in m) for q in p)
        self.faces.append((w, mat, tuple(shade) if shade else None))

    def _z(self, p):
        return (p[0], p[1], p[2] * self._zs)

    # -- faces, counter-clockwise seen from their front
    def quad(self, mat, a, b, c, d, shade=None):
        self._put(mat, [self._z(p) for p in (a, b, c, d)], shade)

    def tri(self, mat, a, b, c, shade=None):
        self._put(mat, [self._z(p) for p in (a, b, c)], shade)

    def poly(self, mat, pts, shade=None):
        """A flat convex polygon."""
        self._fan(mat, [self._z(p) for p in pts], shade)

    def sheet(self, mat, a, b, c, d):
        self.quad(mat, a, b, c, d)
        self.quad(mat, d, c, b, a)

    def _fan(self, mat, p, shade=None):
        for i in range(1, len(p) - 1, 2):
            t = (0, i, i + 1, i + 2) if i + 2 < len(p) else (0, i, i + 1)
            self._put(mat, [p[j] for j in t], [shade[j] for j in t] if shade else None)

    # -- shapes: outside faces only
    def box(self, mat, x0, y0, z0, x1, y1, z1, skip=""):
        if self._zs < 0:
            z0, z1 = -z1, -z0
            skip = skip.replace("-z", "#").replace("+z", "-z").replace("#", "+z")
        if min(x1 - x0, y1 - y0, z1 - z0) < 2e-4:
            return
        for f, p in (("+z", ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))), ("-z", ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0))),
                     ("+x", ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1))), ("-x", ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0))),
                     ("+y", ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0))), ("-y", ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)))):
            if f not in skip and not (f == "-y" and self._ground(y0)):
                self._put(mat, p)

    def _ground(self, y):
        return False

    def prism(self, mat, pts, y0, y1, caps=True):
        """An outline [(x, z), ...] pushed up from y0 to y1."""
        p = [(x, z * self._zs) for x, z in pts]
        if sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) > 0:
            p.reverse()                      # clockwise in (x, z) is counter-clockwise from above
        for i in range(len(p)):
            a, b = p[i - 1], p[i]
            self._put(mat, [(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])])
        if caps:
            for c in convex(p):
                self._fan(mat, [(x, y1, z) for x, z in c])
                if not self._ground(y0):
                    self._fan(mat, [(x, y0, z) for x, z in reversed(c)])

    def slab(self, mat, pts, z0, z1):
        """A profile [(x, y), ...] pushed along z."""
        if self._zs < 0:
            z0, z1 = -z1, -z0
        p = list(pts)
        if sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) < 0:
            p.reverse()
        for i in range(len(p)):
            a, b = p[i - 1], p[i]
            self._put(mat, [(a[0], a[1], z1), (a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1)])
        for c in convex(p):
            self._fan(mat, [(x, y, z1) for x, y in c])
            self._fan(mat, [(x, y, z0) for x, y in reversed(c)])

    def cyl(self, mat, x, z, y0, y1, r, r1=None, n=8, caps=True):
        self.lathe(mat, x, z, [(r, y0), (r if r1 is None else r1, y1)], n, caps)

    def lathe(self, mat, x, z, prof, n=10, caps=True):
        """A profile [(r, y), ...] turned round the upright axis at (x, z)."""
        z *= self._zs
        a = [2 * math.pi * (k + 0.5) / n for k in range(n)]
        rings = [[(x + r * math.cos(t), y, z - r * math.sin(t)) for t in a] if r > 1e-4 else None for r, y in prof]
        for i in range(1, len(prof)):
            lo, hi, up = rings[i - 1], rings[i], prof[i][1] >= prof[i - 1][1]
            for k in range(n):
                j = (k + 1) % n
                p = ([(x, prof[i - 1][1], z)] if lo is None else [lo[k], lo[j]]) + ([(x, prof[i][1], z)] if hi is None else [hi[j], hi[k]])
                if len(p) > 2:
                    self._put(mat, p if up else p[::-1])
        if caps:
            for r, y, ring, top in ((*prof[-1], rings[-1], True), (*prof[0], rings[0], False)):
                if ring and not (not top and self._ground(y)):
                    self._fan(mat, ring if top == (prof[-1][1] >= prof[0][1]) else ring[::-1])

    def rod(self, mat, p, q, r, n=5, caps=False):
        """A round bar from p to q."""
        p, q = self._z(p), self._z(q)
        d = unit(sub(q, p))
        s = unit(cross((0, 1, 0) if abs(d[1]) < 0.95 else (1, 0, 0), d))
        t = cross(d, s)
        k = [(math.cos(2 * math.pi * i / n + 0.4) * r, math.sin(2 * math.pi * i / n + 0.4) * r) for i in range(n)]
        A, B = [[tuple(o[j] + s[j] * u + t[j] * v for j in range(3)) for u, v in k] for o in (p, q)]
        for i in range(n):
            self._put(mat, [A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]])
        if caps:
            self._fan(mat, B)
            self._fan(mat, A[::-1])

    def chamfer_box(self, mat, x0, y0, z0, x1, y1, z1, c=0.01):
        """A block with its upright and top edges bevelled."""
        if self._zs < 0:
            z0, z1 = -z1, -z0
        lo = [(x0 + c, z1), (x1 - c, z1), (x1, z1 - c), (x1, z0 + c), (x1 - c, z0), (x0 + c, z0), (x0, z0 + c), (x0, z1 - c)]
        hi = [(x0 + c, z1 - c), (x1 - c, z1 - c), (x1 - c, z1 - c), (x1 - c, z0 + c), (x1 - c, z0 + c), (x0 + c, z0 + c), (x0 + c, z0 + c), (x0 + c, z1 - c)]
        for i in range(8):
            j = (i + 1) % 8
            self._put(mat, [(lo[i][0], y0, lo[i][1]), (lo[j][0], y0, lo[j][1]), (lo[j][0], y1 - c, lo[j][1]), (lo[i][0], y1 - c, lo[i][1])])
            t = [(lo[i][0], y1 - c, lo[i][1]), (lo[j][0], y1 - c, lo[j][1]), (hi[j][0], y1, hi[j][1])]
            self._put(mat, t if hi[i] == hi[j] else t + [(hi[i][0], y1, hi[i][1])])
        self._put(mat, [(hi[k][0], y1, hi[k][1]) for k in (0, 1, 3, 5)])
        if not self._ground(y0):
            self._fan(mat, [(x, y0, z) for x, z in reversed(lo)])

    @property
    def triangles(self):
        return sum(len(f[0]) - 2 for f in self.faces)


def convex(p):
    """A simple outline, counter-clockwise or not, as convex pieces turning the same way."""
    n = len(p)
    area = sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(n))
    if area < 0:
        return [c[::-1] for c in convex(p[::-1])]
    turn = lambda a, b, c: (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
    good = lambda r: all(turn(r[i - 2], r[i - 1], r[i]) > -1e-9 for i in range(len(r)))
    p = [q for i, q in enumerate(p) if math.dist(q, p[i - 1]) > 1e-6]
    if good(p):
        return [p]
    out, q = [], list(p)
    while len(q) > 3:
        for i in range(len(q)):
            a, b, c = q[i - 1], q[i], q[(i + 1) % len(q)]
            if turn(a, b, c) <= 1e-10 or any(r not in (a, b, c) and turn(a, b, r) >= 0 and turn(b, c, r) >= 0 and turn(c, a, r) >= 0 for r in q):
                continue
            out.append([a, b, c])
            del q[i]
            break
        else:
            break
    out.append(q)
    done = []
    while out:                               # join triangles while the piece stays convex
        a, again = out.pop(), True
        while again:
            again = False
            for k, b in enumerate(out):
                j = next((a[i:] + a[:i] + (b[m:] + b[:m])[1:-1] for i in range(len(a)) for m in range(len(b)) if a[i - 1] == b[m] and a[i] == b[m - 1]), None)
                if j and good(j):
                    a, again = j, True
                    del out[k]
                    break
        done.append(a)
    return done


class KitPart(Mesh):
    """One part of the kit: K.part(name, mount, tags)."""

    def __init__(self, name, mount="floor", tags=""):
        super().__init__()
        if mount not in ("floor", "wall", "ceiling"):
            raise ValueError(f"{name}: no mount {mount!r}")
        self.name, self.mount, self.tags = name, mount, tags
        self.solids, self.lights, self.tints, self.far = [], [], [], Mesh()
        self._box = -1, None

    def _ground(self, y):
        return self.mount != "ceiling" and abs(y) < 1e-6 and self._m[1] == (0, 1, 0, 0)

    def solid(self, x0, z0, x1, z1, top, base=0.0):
        self.solids.append((min(x0, x1), max(x0, x1), base, top, min(z0, z1), max(z0, z1)))

    def light(self, x, y, z, power=1.0):
        m = self._m
        self.lights.append((*(r[0] * x + r[1] * y + r[2] * z + r[3] for r in m), power))

    def tint(self, mat):
        if mat not in self.tints:
            self.tints.append(mat)

    @property
    def box_(self):
        """x0, x1, y0, y1, z0, z1 of what is drawn. Kept until more is drawn: every piece put anywhere asks for it."""
        n = len(self.faces)
        if self._box[0] != n:
            p = [q for f in self.faces for q in f[0]]
            self._box = n, tuple(f(q[i] for q in p) for i in range(3) for f in (min, max)) if p else (0.0,) * 6
        return self._box[1]


class Kit:
    def __init__(self):
        self.parts = {}

    def part(self, name, mount="floor", tags=""):
        if name in self.parts:
            raise ValueError(f"two parts are called {name}")
        p = self.parts[name] = KitPart(name, mount, tags)
        return p
