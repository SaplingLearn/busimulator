"""Plans drawn by hand, room by room: what flats_shops.py, generic.py and theology.py have in common.

A Plan takes generous rectangles and trims every room to the building's own outline, puts the doors into the
middle of the walls that two rooms share, and furnishes at the end, when all doors are known. Finishes and
colours come from the tables of rows.py (FINISH, LOOKS); a flat inside a rectangle comes from _block.Block.flat.
"""
import math

from . import _checks, _facade, _sets
from ._block import G, Block, shared
from ._builder import PlanError, area, rect_ring
from ._dress import Dress
from ._facade import Window, _inside

FAR = 500.0
IN = 0.33                                                   # the inner face of an outer wall, behind the outline


# ---- outlines -------------------------------------------------------------------------------------------

def _pieces(A, B):
    """The edges of A, cut where they meet the outline B."""
    for i in range(len(A)):
        p, q = A[i - 1], A[i]
        d = (q[0] - p[0], q[1] - p[1])
        ts = [0.0, 1.0]
        for j in range(len(B)):
            a, b = B[j - 1], B[j]
            e = (b[0] - a[0], b[1] - a[1])
            k = d[0] * e[1] - d[1] * e[0]
            if abs(k) > 1e-9:
                t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / k
                s = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / k
                if 0 < t < 1 and -1e-9 <= s <= 1 + 1e-9:
                    ts.append(t)
            else:
                L = d[0] ** 2 + d[1] ** 2
                for c in (a, b):
                    if L > 0 and _checks.seg_dist(c, p, q) < 1e-6:
                        ts.append(((c[0] - p[0]) * d[0] + (c[1] - p[1]) * d[1]) / L)
        ts = sorted(ts)
        for s, t in zip(ts, ts[1:]):
            if t - s > 1e-7:
                yield (p[0] + d[0] * s, p[1] + d[1] * s), (p[0] + d[0] * t, p[1] + d[1] * t)


def _where(p, d, R):
    """1 inside, -1 outside, 2 on an edge that runs the same way, 0 on one that runs against it."""
    for i in range(len(R)):
        a, b = R[i - 1], R[i]
        if _checks.seg_dist(p, a, b) < 1e-6:
            return 2 if (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1] > 0 else 0
    return 1 if _inside(R, p) else -1


def _trace(segs):
    left, out = list(segs), []
    while left:
        ring = [left.pop()]
        while math.dist(ring[-1][1], ring[0][0]) > 1e-4:
            k = min(range(len(left)), key=lambda k: math.dist(left[k][0], ring[-1][1]), default=None)
            if k is None or math.dist(left[k][0], ring[-1][1]) > 1e-4:
                break
            ring.append(left.pop(k))
        r = tidy([s[0] for s in ring])
        if len(r) > 2 and area(r) > 0.05:
            out.append(r)
    return sorted(out, key=lambda r: -area(r))


def tidy(r, least=0.02):
    """Without doubled corners and corners on a straight line."""
    r = [p for i, p in enumerate(r) if math.dist(p, r[i - 1]) > least]
    k = 0
    while k < len(r) and len(r) > 3:
        a, b, c = r[k - 1], r[k], r[(k + 1) % len(r)]
        if _checks.seg_dist(b, a, c) < 0.004:
            r.pop(k)
            k = max(0, k - 1)
        else:
            k += 1
    return r


def ccw(r):
    return list(r) if area(r) > 0 else list(r)[::-1]


def meet(A, B):
    """What two outlines have in common, the largest piece first."""
    A, B = ccw(A), ccw(B)
    segs = []
    for p, q in _pieces(A, B):
        if _where(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), (q[0] - p[0], q[1] - p[1]), B) > 0:
            segs.append((p, q))
    for p, q in _pieces(B, A):
        if _where(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), (q[0] - p[0], q[1] - p[1]), A) == 1:
            segs.append((p, q))
    return _trace(segs)


def less(A, B):
    """A without B."""
    A, B = ccw(A), ccw(B)
    R = B[::-1]
    segs = []
    for p, q in _pieces(A, B):
        w = _where(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), (q[0] - p[0], q[1] - p[1]), B)
        if w in (-1, 0):
            segs.append((p, q))
    for p, q in _pieces(R, A):
        if _where(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), (q[0] - p[0], q[1] - p[1]), A) == 1:
            segs.append((p, q))
    return _trace(segs)


def box(ring, slack=0.01):
    """The upright rectangle inside a room of four sides, whose walls may stand a little askew."""
    us, vs = [p[0] for p in ring], [p[1] for p in ring]
    cu, cv = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
    return (max(u for u in us if u < cu) + slack, max(v for v in vs if v < cv) + slack, min(u for u in us if u > cu) - slack, min(v for v in vs if v > cv) - slack)


def wide(r, k=0.0):
    """A rectangle whose sides may be left out (None: as far as the building goes), k larger all round."""
    return tuple((s * FAR if q is None else q) + s * k for q, s in zip(r, (-1, -1, 1, 1)))


# ---- the windows of tall bays ------------------------------------------------------------------------------

def tame(I, b, bays=None):
    """Panes that run through several floors, or along several rooms, as one pane a floor (and a bay).
    Call it when the floors are declared. bays: the longest stretch of glass that stays one piece."""
    out, n = [], 100000
    for w in b.windows:
        fl = [(max(w.y0, y), min(w.y1, y + h - 0.05)) for y, h, _ in I.floors.values()]
        fl = [(p, q) for p, q in fl if q - p > min(0.7, 0.5 * (w.y1 - w.y0))]
        k = max(1, round(w.w / bays)) if bays and w.w > bays * 1.3 else 1
        if len(fl) < 2 and k == 1:
            out.append(w)
            continue
        f = math.radians(w.facing)
        d = (math.cos(f), math.sin(f))
        for p, q in fl or [(w.y0, w.y1)]:
            for i in range(k):
                s = w.w * ((i + 0.5) / k - 0.5)
                x = Window(n, w.u + d[0] * s, w.v + d[1] * s, w.w / k - (0.06 if k > 1 else 0), p, q, w.facing, w.kind, w.storey)
                n += 1
                out.append(x)
    b.windows[:] = out


# ---- a plan -----------------------------------------------------------------------------------------------------

class Plan(Block):
    def __init__(self, I, b, finish="T3", look="S1", use="H", inset=IN, odd=False, style=(), **more):
        from .rows import Style
        self.I, self.b, self.rng = I, b, b.rng("plan")
        self.s = dict(finish=finish, look=look, use=use)
        self.fin = Style(self.s, self.rng, odd)
        self.fin.f.update(style)
        self.fin.look.update(more)
        self.jobs, self.names, self.part, self.parts, self.done, self.seen = [], {}, None, [], set(), set()
        self.inner, self.now = b.inset(inset), (None, None, None)

    def floors(self, *rows, first=0):
        """rows: (height above the pavement, clear height) of every floor, from `first` upwards."""
        for k, (y, h) in enumerate(rows, first):
            self.I.floor(k, y=y, h=h, label="B" if k < 0 else str(k + 1))

    def shape(self, rect, less_=()):
        ring = ccw(rect) if isinstance(rect[0], (tuple, list)) else rect_ring(wide(rect))
        got = meet(self.inner, ring)
        if not got:
            raise PlanError(f"nothing of {rect} is inside the building")
        for q in less_:
            got = [x for r in got for x in less(r, ccw(q) if isinstance(q[0], (tuple, list)) else rect_ring(wide(q)))]
        return max(got, key=area)

    def room(self, k, label, finish, rect, what=None, *a, poly=None, always=False, cut=(), like=None, opts=(), **kw):
        """A room on floor k: a rectangle (or outline) trimmed to the building, without the rectangles `cut`.
        what(D, *a, **kw) furnishes it. like: rooms with the same word get the same furniture."""
        n = self.names[label, k] = self.names.get((label, k), 0) + 1
        tag, look, kf = self.now
        if tag:
            m = self.names[label, k, tag] = self.names.get((label, k, tag), 0) + 1
            like = f"{tag} {label} {m}"
        o = self.fin.room(finish, k if kf is None else kf)
        ring = self.shape(poly or rect, cut)
        us, vs = [p[0] for p in ring], [p[1] for p in ring]
        if always or not self._lit((min(us), min(vs), max(us), max(vs)), k):
            o["lamps"] = "always"
        o.update(opts)
        r = self.I.room(f"{label} {k}" + ("" if n == 1 else f" ({n})"), k, poly=ring, **o)
        if what:
            self.jobs.append((r, what, a, kw, like, look))
        return r

    def mood(self, tag=None, look=None, k=None):
        """For the rooms that come next: the same furniture and paint on every floor (tag, k), the things of somebody else (look)."""
        from .rows import LOOKS
        self.now = (tag, {**self.fin.look, **LOOKS[look]} if look else None, k)

    def door(self, a, b, at=None, w=0.86, h=2.05, **o):
        """A door where two rooms share a wall: in its middle, or at the place given."""
        h = min(h, a.y + a.h - max(a.y, b.y) - 0.08, b.y + b.h - max(a.y, b.y) - 0.08)
        return self.I.door(a, b, at=at, w=w, h=h, **{**self.fin.doors, **o})

    def join(self, a, b, wall, w=0.86, **o):
        """As in Block; in a room that a bay or a corner of the outline cuts, the door goes where there is wall left."""
        try:
            return super().join(a, b, wall, w=w, **o)
        except PlanError:
            return self.door(a, b, w=min(w, 0.8), **o)

    def gap(self, a, b, at=None, w=1.4, h=2.3, **o):
        """A wide opening without a door."""
        h = min(h, a.h - 0.08, b.h - 0.08)
        return self.I.opening(a, b, at=at, w=w, h=h, **{"frame": self.fin.f["trim"], **o})

    def shut(self, r, wall, at, w=0.86, **o):
        f = self.fin.doors
        return self.I.shut_door(r, wall, at, w=w, h=min(2.05, r.h - 0.1), **{"leaf": f["leaf"], "frame": f["frame"], "style": f["style"], **o})

    def stairs(self, rooms, rect, up="back", kind="dogleg", turn="left", **o):
        """The same stair through all the floors of `rooms`."""
        for a, b in zip(rooms, rooms[1:]):
            self.I.stair(a, b, rect, up=up, kind=kind, turn=turn, **{**self.fin.stair, **o})

    def flats(self, k, r, plan, open_=None):
        """Flats round the corridor or stair hall r. plan: {tag: (rectangle, look, its door's place or nothing)}: each is cut out of
        its rectangle, its door in the wall that they share (in that piece of it). open_: the tags of those one can
        walk into; the others are shut doors."""
        for tag, (q, look, *span) in plan.items():
            ring = self.shape(q)                            # what the building leaves of it
            us, vs = [p[0] for p in ring], [p[1] for p in ring]
            q = (min(us), min(vs), max(us), max(vs))
            on = [(*s, e) for e, s in enumerate(shared(q, x) for x in self.sides(r)) if s]
            if span:                                        # (from, to), or (the flat's side, from, to)
                lo, hi = span[0][-2:]
                on = [(s[0], max(s[1], lo), min(s[2], hi), s[3]) for s in on if len(span[0]) == 2 or s[0] == span[0][0]]
            w = max((s for s in on if s[2] - s[1] > 0.95), key=lambda s: s[2] - s[1], default=None)
            if not w:
                raise PlanError(f"the flat {tag} does not touch {r.name}")
            *w, e = w
            if open_ is not None and tag not in open_:
                self.shut(r, e, (w[1] + w[2]) / 2)
                continue
            n, first = sum(map(ord, tag)) % 7, len(self.I.rooms)
            self.mood(tag, look, n)
            X, Z = (q[2] - q[0], q[3] - q[1])[::1 if w[0] in ("front", "back") else -1]
            if Z >= 7.6 and X >= 4.4 or X >= 9.0 and Z >= 4.2:
                self.home(k, r, q, w, n)
                self.mood()
                for m in self.I.rooms[first:]:
                    m.flat = True                           # _residences.py
                continue
            self.part = type("Part", (), dict(rect=q, u0=q[0], v0=q[1], u1=q[2], v1=q[3], area=(q[2] - q[0]) * (q[3] - q[1])))
            self.flat(k, self.part, r, w)
            self.part = None
            self.mood()
            for m in self.I.rooms[first:]:
                m.flat = True

    def clear(self, k, q, axis, x, most=1.3):
        """The place nearest to x where a wall across the rectangle q (at u = x, or v = x for axis 1) ends beside the windows, not in one."""
        y, h = self.I.floors[k][:2]
        hit = []
        for w in self.b.windows:
            f = round(w.facing / 90) % 2                    # 0: in a wall along u, which a wall at u = x meets
            if f == axis and w.y0 < y + h and w.y1 > y and q[0] - 1 < w.u < q[2] + 1 and q[1] - 1 < w.v < q[3] + 1:
                hit.append(((w.u, w.v)[axis], w.w / 2 + 0.13))
        for i in range(int(most / 0.05)):
            for t in (x + 0.05 * i, x - 0.05 * i):
                if all(abs(t - c) >= z for c, z in hit):
                    return t
        return x

    def home(self, k, r, q, wall, look=0):
        """A flat with a passage, for rectangles that Block.flat finds too big. wall: (its side with the door, from, to).
        A deep one has the passage from the door to a living room at the end, bath, kitchen and bedrooms along it; a
        shallow one has the passage along the wall with the door and all rooms in a row at the windows."""
        S, (side, a, b) = _sets, wall
        u0, v0, u1, v1 = q
        ax = 0 if side in ("front", "back") else 1
        X0, X, Z = (u0, u1 - u0, v1 - v0) if ax == 0 else (v0, v1 - v0, u1 - u0)
        turn = {"front": lambda x0, x1, z0, z1: (u0 + x0, v0 + z0, u0 + x1, v0 + z1), "back": lambda x0, x1, z0, z1: (u0 + x0, v1 - z1, u0 + x1, v1 - z0),
                "left": lambda x0, x1, z0, z1: (u0 + z0, v0 + x0, u0 + z1, v0 + x1), "right": lambda x0, x1, z0, z1: (u1 - z1, v0 + x0, u1 - z0, v0 + x1)}[side]
        low = side in ("front", "left")
        Z0 = {"front": v0, "back": v1, "left": u0, "right": u1}[side]
        zat = lambda z: Z0 + z if low else Z0 - z
        cx = lambda x: self.clear(k, q, ax, X0 + x) - X0
        cz = lambda z: abs(self.clear(k, q, 1 - ax, zat(z)) - Z0)
        room = lambda label, fin, x0, x1, z0, z1, what, *n, **o: self.room(k, label, fin, turn(x0, x1, z0, z1), what, *n, **o)
        e = (a + b) / 2 - X0
        fire = (None, "fireplace_wood", "fireplace_cold", "fireplace_marble")[look % 4]
        if Z >= 7.6:
            c0, c1 = e - 0.6, e + 0.6
            if c0 < 1.8:
                c0, c1 = 0.0, min(max(1.2, e + 0.5), X - 1.8)
            elif X - c1 < 1.8:
                c0, c1 = max(min(X - 1.2, e - 0.5), 1.8), X
            end = cz(Z - min(4.6, max(3.7, Z * 0.42)))      # the living room begins here
            deep = end - G
            pas = room("passage", "hall", c0, c1, 0, deep, S.hall, seat=False, coats=True, always=True)
            self.door(r, pas, at=X0 + (c0 + c1) / 2 if a <= X0 + (c0 + c1) / 2 <= b else None)
            cols = sorted((c for c in ((0.0, c0 - G), (c1 + G, X)) if c[1] - c[0] >= 1.6), key=lambda c: c[1] - c[0])
            split = None
            if X > 7.2:                                     # a bedroom beside the living room
                on = (c0 + c1) / 2
                split = cx(X * 0.6 if on < X / 2 else X * 0.4)
                if on < X / 2:
                    split = max(split, c1 + 0.3) if split < c1 else split
                    li = room("living room", "best", 0, split - G / 2, end, Z, S.living, fire=fire, tv=look % 3 != 0)
                    bd = room("large bedroom", "bed", split + G / 2, X, end, Z, S.bedroom)
                else:
                    split = min(split, c0 - 0.3) if split > c0 else split
                    li = room("living room", "best", split + G / 2, X, end, Z, S.living, fire=fire, tv=look % 3 != 0)
                    bd = room("large bedroom", "bed", 0, split - G / 2, end, Z, S.bedroom)
                self.door(li, bd)
            else:
                li = room("living room", "best", 0, X, end, Z, S.living, fire=fire, tv=look % 3 != 0, desk=look % 2 == 0)
            self.door(pas, li, glazed=0.6 if look % 2 else 0.0)
            wet, dry = cols[0], cols[1:]
            if not dry and deep > 7.4:
                m = [2.15, cz(deep - 2.9)]
            elif not dry and deep < 4.6:
                m = [min(2.1, deep / 2)] * 2
            else:
                m = [cz(min(2.3, deep * 0.45))] * 2
            full = wet
            if wet[1] - wet[0] > 4.4:                       # a wide strip: a store behind the bath, from the kitchen
                wet = (wet[0], wet[0] + 2.5) if wet[0] > c0 else (wet[1] - 2.5, wet[1])
            ba = room("bathroom", "bath", *wet, 0, m[0], S.bath, "claw" if look % 5 == 0 else None)
            rest = (wet[1] + G, full[1]) if wet[0] > c0 else (full[0], wet[0] - G)
            wet = full
            ki = room("kitchen", "kitchen", *wet, m[1] + G, deep, S.kitchen, **(dict(table=False, small=True) if wet[1] - wet[0] < 2.2 else {}))
            self.door(pas, ba, w=0.76), self.door(pas, ki)
            if rest[1] - rest[0] > 1.0 and m[0] == m[1]:
                self.door(ki, room("store", "bed", *rest, 0, m[0], S.closet), w=0.76)
            if m[1] - m[0] > 2.4:
                self.door(pas, room("bedroom", "bed", *wet, m[0] + G, m[1], S.bedroom if split is None else S.study))
            for c in dry:
                n = max(1, round(deep / 3.7))
                zs = [0.0, *(cz(deep * i / n) for i in range(1, n)), deep]
                for i, (p, z) in enumerate(zip(zs, zs[1:])):
                    kind = [("bedroom", "bed", S.bedroom), ("child's room", "bed", S.child), ("study", "room", S.study)][(i + (1 if split else 0) + look) % 3 if i or split else 0]
                    self.door(pas, room(*kind[:2], *c, p + (G / 2 if i else 0), z - (G / 2 if i < n - 1 else 0), kind[2]))
            return li
        w = 1.2 + G                                         # the passage and its wall
        names = [("living room", "best", 4.5)] + ([("kitchen", "kitchen", 2.7)] if X > 10.4 else []) + [("bathroom", "bath", 2.0), ("bedroom", "bed", 3.5)] + ([("small bedroom", "bed", 3.2)] if X > 14.6 else [])
        f = X / (sum(n[2] for n in names) + G * (len(names) - 1))
        def cut(names):
            xs, t = [0.0], 0.0
            for n in names[:-1]:
                t += (n[2] + G) * f
                xs.append(cx(t))
            return xs + [X]
        best = max((names, names[::-1]), key=lambda n: min(e - 0.6 - cut(n)[1], cut(n)[-2] - e - 0.6))
        xs = cut(best)
        lo, hi = min(xs[1] + G / 2, e - 0.65), max(xs[-2] - G / 2, e + 0.65)
        if lo < xs[1] + G / 2 - 0.01:                       # the flat's door lies before an end room: that one begins behind the passage
            lo = min(lo, xs[1] - G / 2 - 1.1)
        if hi > xs[-2] - G / 2 + 0.01:
            hi = max(hi, xs[-2] + G / 2 + 1.1)
        pas = room("passage", "hall", max(0.0, lo), min(X, hi), 0, 1.2, S.hall, seat=False, coats=True, always=True)
        self.door(r, pas, at=X0 + e)
        made = {}
        for i, (label, fin, _) in enumerate(best):
            x0, x1 = xs[i] + (G / 2 if i else 0), xs[i + 1] - (G / 2 if i < len(best) - 1 else 0)
            full = i in (0, len(best) - 1) and (x1 < lo - 0.01 if i == 0 else x0 > hi + 0.01)
            what = {"living room": S.living if len(names) > 3 else S.kitchen_living, "kitchen": S.kitchen, "bathroom": S.bath, "bedroom": S.bedroom, "small bedroom": S.study if look % 2 else S.child}[label]
            m = made[label] = room(label, fin, x0, x1, 0 if full else w, Z, what, **(dict(fire=fire) if what is S.living else {}))
            if full and Z > 1.4:
                self.door(pas, m)
            else:
                self.door(pas, m, w=0.76 if label == "bathroom" else 0.86)
        if "kitchen" in made:
            self.gap(made["living room"], made["kitchen"], w=1.2)
        return made["living room"]

    def sides(self, r):
        """A room as thin rectangles along its walls: what a neighbour may touch."""
        for e in range(len(r.ring)):
            a, b, L, d, n = r.edge(e)
            c = (b[0] + n[0] * 0.2, b[1] + n[1] * 0.2)
            yield min(a[0], b[0], c[0]), min(a[1], b[1], c[1]), max(a[0], b[0], c[0]), max(a[1], b[1], c[1])

    def dress(self):
        for r, what, a, kw, like, look in self.jobs:
            what(Dress(self.I, r, self.b.rng(like or r.name), look or self.fin.look), *a, **kw)
        self.jobs = []


def behind(b, d, reach=0.9):
    """(u, v) a little behind a door of the outside."""
    f = math.radians(d.facing)
    return d.u - math.sin(f) * reach, d.v + math.cos(f) * reach


def ways_in(I, b, most=0.24):
    """Every door of the outside that has a room behind it at its height leads into it; the others stay shut."""
    for d in b.doors:
        if any(o.kind == "entry" and o.facade is d for o in I.ports):
            continue
        for reach in (0.75, 1.3, 2.2):
            p = behind(b, d, reach)
            r = next((r for r in I.rooms if r.holds(p) and abs(r.y - d.y) <= most), None)
            if r:
                try:
                    I.entry(r, d)
                except (PlanError, IndexError):             # a wall askew, or something in the way: the door stays shut
                    pass
                break


def doors_first(I, b):
    """A pane that the outside draws in or right behind a front door is that door's own glass, unless it goes on beside it."""
    for w in b.windows:
        if not getattr(w, "beside", False) and any(w.w < d.w + 0.75 and abs(w.u - d.u) < d.w / 2 + 0.1 and abs(w.v - d.v) < 0.45 and w.y0 < d.y + d.h - 0.3 and w.y1 > d.y + 0.1 for d in b.doors):
            I.skip_window(w.i, "behind the front door")


def beside_doors(b, shut=(), post=0.045):
    """A sheet of shop glass with a door in it becomes the panes left and right of that door and the one over it: taken whole, it was
    left out for the door's sake and the room had a wall there. shut: numbers of doors that nobody goes through; they become a pane
    of their own, a locked glass door."""
    out, n = [], 200000
    for w in b.windows:
        f = math.radians(w.facing)
        c, s = math.cos(f), math.sin(f)
        d = next((d for d in b.doors if abs((d.facing - w.facing + 180) % 360 - 180) < 8 and abs((d.u - w.u) * s - (d.v - w.v) * c) < 0.45 and d.y < w.y0 + 0.5
                  and abs((d.u - w.u) * c + (d.v - w.v) * s) < w.w / 2 and w.w > d.w + 0.5), None)
        if not d:
            out.append(w)
            continue
        t, top = (d.u - w.u) * c + (d.v - w.v) * s, d.y + d.h + post
        a, z = t - d.w / 2 - post, t + d.w / 2 + post
        parts = [(-w.w / 2, a, w.y0, w.y1), (z, w.w / 2, w.y0, w.y1), (a + post, z - post, top + post, w.y1)]
        if d.i in shut:
            parts.append((a + post, z - post, w.y0, top - post))
        for x0, x1, y0, y1 in parts:
            if x1 - x0 > 0.3 and y1 - y0 > 0.32:
                out.append(Window(n, w.u + c * (x0 + x1) / 2, w.v + s * (x0 + x1) / 2, x1 - x0, y0, y1, w.facing, w.kind, w.storey))
                out[-1].beside = True
                n += 1
    b.windows[:] = out


# ---- rooms by rule that _sets.py has not ------------------------------------------------------------------------------

def bare(D, *lamps, spacing=3.2):
    """Nothing but lamps, a switch and what every ceiling has."""
    D.lamp(lamps[0] if lamps else D.look["ceiling"], spacing=spacing)
    D.switches()
    D.finish()


def corridor(D, plants=1, board=False, runner=False):
    """A corridor of a house with many doors: lamps, a radiator, what hangs on its walls."""
    D.wall("extinguisher", "any", front=0)
    D.wall("fountain", "any", front=0) if board else None
    D.wall("noticeboard", "any", front=0) if board else None
    D.wall("light_emergency", "end", front=0, y=0.0)
    _sets.plant(D, plants)
    lamp = D.look["ceiling"]                                # (whoever steps out of a lift looks straight at the first one: a hanging lamp in a low corridor fills the picture)
    D.lamp("flush_dome" if "pendant" in lamp and D.r.h < 3.2 else lamp, spacing=3.4)
    L = max(D.r.rect[2] - D.r.rect[0], D.r.rect[3] - D.r.rect[1])
    if L > 11:                                              # a long one: another thing on every floor
        for what in D.rng.sample(("bookcase_low", "chair_lounge", "table_console", "bench_wood"), 2):
            D.wall(what, "any", front=0.95, tint="cloth" if what == "chair_lounge" else "wood", **({"tint2": "wood"} if what == "chair_lounge" else {}))
    _sets.fittings(D, pictures=2 + int(L / 8))
    D.finish()


def ducts(D, side=0.24, part="duct_round"):
    """A round duct on straps along the room, where the ceiling is high and bare, with sprinklers beside it."""
    r = D.r
    if r.h < 3.2:
        return
    u0, v0, u1, v1 = r.rect
    long = u1 - u0 > v1 - v0
    a, z = (u0, u1) if long else (v0, v1)
    c = (v0 + (v1 - v0) * side) if long else (u0 + (u1 - u0) * side)
    n = int((z - a - 0.5) / 3.0)
    x = (a + z) / 2 - 1.5 * (n - 1)
    at = lambda t, w: (t, c + w) if long else (c + w, t)
    for i in range(n):
        if all(r.holds(at(x + t, w)) for t in (-1.6, 0, 1.6) for w in (-0.45, 0.45)):
            D.I.ceil_put(r, part, *at(x, 0), 0 if long else 90)
            D.I.ceil_put(r, "sprinkler", *at(x, 0.75)) if r.holds(at(x, 0.9)) else None
        x += 3.0


def island(D, w, d, margin=0.7, near=None):
    """The free place for a group of w x d nearest a point, or None."""
    return D.middle(w, d, (0, 90), margin, near=near)


def filled(D, islands, along, pictures=4):
    """Groups in the free middle of a large room, then pieces along its walls. islands: (part, w, d, seat, seats, things on it)."""
    r = D.r
    for i, (part, w, d, seat, n, things) in enumerate(islands):
        k = (i + 0.5) / len(islands)
        m = island(D, w, d, 0.6, (r.rect[0] + (r.rect[2] - r.rect[0]) * (0.3, 0.7)[i % 2], r.rect[1] + (r.rect[3] - r.rect[1]) * k))
        t = D.spot(part, *m, tint="wood", tint2="metal") if m else None
        if not t:
            continue
        if seat and seat.startswith("sofa"):
            D.spot("rug_large", *m, tint="rug", tint2="cloth2")
            for z, a in ((1.15, 180), (-1.15, 0)):
                D.at(t, seat, 0, z, a, tint="cloth")
        elif seat:
            _sets.seats(D, t, seat, n, tint="cloth", tint2="wood")
        for j, q in enumerate(things):
            D.on(t, q, (0.35, -0.35, 0.0)[j % 3], (0.0, 0.08, 0.2)[j % 3])
    for part in along:
        D.wall(part, "any", D.walls(blank=True), front=0.6, tint="wood")
    D.pictures(pictures)


def works(D):
    """The boiler, the meters and the pipes of a house."""
    for p in ("boiler", "water_heater", "panel_electric", "pipe_riser", "pipe_riser", "shelf_stock", "mop_sink", "broom_set", "stepladder", "box_carton"):
        D.wall(p, "corner" if p in ("boiler", "pipe_riser", "stepladder") else "any", front=0.4 if p in ("boiler", "mop_sink") else 0.0)
    D.lamp("bulb_bare" if D.r.h < 2.6 else "strip_light", spacing=2.6)
    D.switches()
    D.finish()


def bins(D):
    """Where the bins and bicycles of a house stand."""
    for k in range(4):
        D.wall("bin_wheelie", "corner" if k == 0 else "any", front=0.4)
    D.wall("bin_recycling", "any", front=0.3)
    D.wall("broom_set", "any", front=0)
    D.lamp("strip_light", spacing=2.8)
    D.switches()
    D.finish()
