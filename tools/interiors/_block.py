"""Wide blocks: flats or offices round a common stair, from the rectangles of _rows_data.BLOCKS.

Per floor: the stair and the corridors, two or three flats (or a run of offices) that are open, and shut doors
for the rest. A flat is cut out of its rectangle by rule: see _flat().
"""
import math

from . import _checks, _facade, _food_west_sets, _house, _residences, _rows_data, _sets
from ._builder import PlanError, area
from ._dress import Dress

G = 0.12
ALL_OPEN = {"way/29631663", "way/822626746"}                 # every room of the ground floor is one, and none covers the panes before it
OPEN = 3                                                    # flats a floor that one can walk into; in a university residence none is (_residences.py)
KINDS = (("own hall", "lobby"), ("hall+stair", "core"), ("hall", "lobby"), ("lobby", "lobby"), ("core", "core"), ("stairs", "core"), ("stair2", "spare"), ("corridor", "corridor"), ("passage", "corridor"), ("yard passage", "corridor"),
         ("link", "corridor"), ("house", "house"), ("shop", "shop"), ("store", "store"), ("bath", "F"), ("front", "F"), ("rear", "F"), ("corner", "F"), ("F", "F"), ("O", "O"))


def _clear(b, r, d=0.33):
    """Does a rectangle keep d away from the building's outline, inside it?"""
    ring = b.outline
    u0, v0, u1, v1 = r
    d = math.nextafter(d - 0.02, 9.0)                       # farther than that, and not just as far
    edges, band = b.__dict__.get("_edges") or b.__dict__.setdefault("_edges", _checks._edges(ring)), _checks._band(d)
    if any(_checks._near(edges, *p, d, *band) for p in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
        return False
    if any(u0 < p[0] < u1 and v0 < p[1] < v1 for p in ring):
        return False
    nu, nv = max(1, round((u1 - u0) / 0.7)), max(1, round((v1 - v0) / 0.7))
    line = [(u0 + (u1 - u0) * i / nu, v) for i in range(nu + 1) for v in (v0, v1)] + [(u, v0 + (v1 - v0) * i / nv) for i in range(nv + 1) for u in (u0, u1)]
    return all(_facade._inside(ring, p) for p in line) and not any(_checks._near(edges, *p, d, *band) for p in line)


class Plot:
    """Ground that is kept for a house of its own."""
    def __init__(self, rect):
        self.rect = rect


class Part:
    def __init__(self, text):
        t = text.split()
        self.name = " ".join(t[:-2]).split(": ")[-1]
        (self.u0, self.u1), (self.v0, self.v1) = [tuple(map(float, x.split("-"))) for x in t[-2:]]
        self.kind = next(k for n, k in KINDS if self.name.startswith(n))
        self.size()

    def size(self):
        self.rect = self.u0, self.v0, self.u1, self.v1
        self.area = (self.u1 - self.u0) * (self.v1 - self.v0)

    def fit(self, b, d=0.33):
        """Draw the sides in that stick out of the building, as little as it takes."""
        good = lambda *r: _clear(b, r, d)
        if self.kind == "house" or good(*self.rect):
            return
        cuts = [0.1 * i for i in range(26)]
        best = None
        for a in cuts:
            for z in cuts:
                for x, y in ((0, 0), (0.3, 0), (0, 0.3), (0.6, 0), (0, 0.6), (1.2, 0), (0, 1.2)):
                    for r in ((self.u0 + a, self.v0 + x, self.u1 - y, self.v1 - z), (self.u0 + x, self.v0 + a, self.u1 - y, self.v1 - z), (self.u0 + x, self.v0 + y, self.u1 - a, self.v1 - z)):
                        if r[2] - r[0] < 1.4 or r[3] - r[1] < 1.4:
                            continue
                        area = (r[2] - r[0]) * (r[3] - r[1])
                        if (best is None or area > best[0]) and good(*r):
                            best = area, r
        if best:
            self.u0, self.v0, self.u1, self.v1 = best[1]
            self.size()
        else:
            self.kind = "spare"

    def grow(self, b, parts, most=1.6):
        """Out to the outer wall, where that is near and nothing stands between: its windows are this room's."""
        if self.kind in ("house", "spare"):
            return
        long = self.u1 - self.u0 > self.v1 - self.v0
        for side in range(4):
            if self.kind == "corridor" and (side % 2 == 0) != long or self.kind == "lobby" and side != 1:
                continue
            best = None
            for i in range(1, round(most / 0.1) + 1):
                r = list(self.rect)
                r[side] += 0.1 * i * (-1 if side < 2 else 1)
                if any(q is not self and q.kind != "spare" and r[0] < q.u1 + G and r[2] > q.u0 - G and r[1] < q.v1 + G and r[3] > q.v0 - G for q in parts) or not _clear(b, r):
                    break
                best = r
            if best:
                self.u0, self.v0, self.u1, self.v1 = best
                self.size()


    def behind_glass(self, b, d=0.28):
        """Back from windows whose panes stand in this wall, or inside of it: only a wall behind the pane gets an opening."""
        for w in b.windows:
            side = {0: 1, 90: 2, 180: 3, 270: 0}.get(round(w.facing / 10) * 10 % 360)
            if side is None:
                continue
            at, along, lim = (w.v, w.u, (self.u0, self.u1)) if side % 2 else (w.u, w.v, (self.v0, self.v1))
            r = list(self.rect)
            s = 1 if side < 2 else -1
            if lim[0] < along < lim[1] and -0.9 < (r[side] - at) * s < 0.06:
                r[side] = at + s * d
                self.u0, self.v0, self.u1, self.v1 = r
                self.size()
                self.moved = True


def follow(b, rect, others, sides=(1, 3, 0, 2), reach=4.4):
    """A room's outline whose outer walls run along the building's own, where that stands askew or a little further out
    than the rectangle. None: the rectangle does as well. others: rectangles that stay clear."""
    r = list(rect)
    for side in sides:
        t = list(r)
        for _ in range(round(reach / 0.2)):
            t[side] += 0.2 * (-1 if side < 2 else 1)
            if any(t[0] < q[2] + G - 0.01 and t[2] > q[0] - G + 0.01 and t[1] < q[3] + G - 0.01 and t[3] > q[1] - G + 0.01 for q in others):
                t[side] -= 0.2 * (-1 if side < 2 else 1)
                break
        ends = [(t[side], r[1]), (t[side], r[3])] if side % 2 == 0 else [(r[0], t[side]), (r[2], t[side])]
        if not all(_facade._inside(b.outline, p) for p in ends):     # it gets as far as the outer wall
            r = t
    ring = b.inset(0.33)
    for axis, at, sign in ((0, r[0], 1), (0, r[2], -1), (1, r[1], 1), (1, r[3], -1)):
        out = []
        for i in range(len(ring)):
            p, q = ring[i - 1], ring[i]
            dp, dq = (p[axis] - at) * sign, (q[axis] - at) * sign
            if (dp < 0) != (dq < 0):
                t = dp / (dp - dq)
                out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
            if dq >= 0:
                out.append(q)
        ring = out
    ring = [p for i, p in enumerate(ring) if math.dist(p, ring[i - 1]) > 0.02]
    ring = [p for i, p in enumerate(ring) if abs((p[0] - ring[i - 1][0]) * (ring[(i + 1) % len(ring)][1] - p[1]) - (p[1] - ring[i - 1][1]) * (ring[(i + 1) % len(ring)][0] - p[0])) > 0.01]
    n = len(ring)
    if n < 4 or abs(area(ring)) < 1.03 * (rect[2] - rect[0]) * (rect[3] - rect[1]) or min(math.dist(ring[i - 1], ring[i]) for i in range(n)) < 0.3:
        return None
    for i in range(n):                                      # no neck, no spike
        for j in range(n):
            if j not in (i, (i + 1) % n) and _checks.seg_dist(ring[j], ring[i], ring[(i + 1) % n]) < 0.5:
                return None
    return ring


def shared(a, b, reach=0.45):
    """The wall two rectangles share: (side of a, from, to), None when they are not neighbours."""
    au0, av0, au1, av1 = a
    bu0, bv0, bu1, bv1 = b
    u, v = (max(au0, bu0), min(au1, bu1)), (max(av0, bv0), min(av1, bv1))
    if u[1] - u[0] > 0.5:
        if 0 <= bv0 - av1 < reach:
            return ("back", *u)
        if 0 <= av0 - bv1 < reach:
            return ("front", *u)
    if v[1] - v[0] > 0.5:
        if 0 <= bu0 - au1 < reach:
            return ("right", *v)
        if 0 <= au0 - bu1 < reach:
            return ("left", *v)
    return None


def _stair_in(r, need, n):
    """A place for a dogleg in a stair hall: the direction it goes up, its rectangle, and which ends stay free for
    the doors to `need` (rectangles). -> (up, rect) of the best, None when none fits."""
    u0, v0, u1, v1 = r
    best = None
    for wide in (2.3, 2.1, 2.0, 1.9):
        for land in (1.15, 1.0):
            run = [max(0.215 * -(-n // 2), min(0.255 * -(-n // 2), L - land - 1.0)) + 1.0 for L in (v1 - v0, u1 - u0)]
            for up, W, L, S in (("back", u1 - u0, v1 - v0, run[0]), ("front", u1 - u0, v1 - v0, run[0]), ("right", v1 - v0, u1 - u0, run[1]), ("left", v1 - v0, u1 - u0, run[1])):
                if W < wide or L < S + land:
                    continue
                for at in (0, 1, 0.5):
                    a = at * (W - wide)
                    q = {"back": (u0 + a, v1 - S, u0 + a + wide, v1), "front": (u0 + a, v0, u0 + a + wide, v0 + S), "right": (u1 - S, v0 + a, u1, v0 + a + wide), "left": (u0, v0 + a, u0 + S, v0 + a + wide)}[up]
                    s = 0
                    for x in need:
                        free = _free(r, q, x)
                        s += 1.0 if free and free[2] - free[1] >= 0.98 else 0
                    s += 0.1 * (wide > 2.05) + 0.05 * (at != 0.5) + 0.02 * (land > 1.1)
                    if best is None or s > best[0] + 1e-6:
                        best = (s, up, q)
    return best and best[1:]


def _free(core, stair, other):
    """The longest piece of the wall between a stair hall and a neighbour that the stair leaves free: (side, from, to)."""
    w = shared(core, other)
    if not w:
        return None
    side, a, b = w
    u0, v0, u1, v1 = stair
    touch = {"left": u0 - core[0], "right": core[2] - u1, "front": v0 - core[1], "back": core[3] - v1}[side] < 0.82
    if not touch:
        return w
    p, q = (u0, u1) if side in ("front", "back") else (v0, v1)
    parts = [(a, min(b, p)), (max(a, q), b)]
    x = max(parts, key=lambda c: c[1] - c[0])
    return (side, *x) if x[1] - x[0] > 0.5 else None


def build(I, b, s, floors, cellar):
    from .rows import Style, house
    parts = [Part(t) for t in " ".join(_rows_data.BLOCKS[b.ref].split("\n")).split(";")]
    for p in parts:
        p.fit(b)
    for p in parts:
        p.grow(b, parts)
        if b.ref in ALL_OPEN and p.kind == "O":
            p.behind_glass(b)
    for p in parts:                                         # a hall reaches to the stair behind it
        for q in parts:
            if p.kind == "lobby" and q.kind == "core" and G < q.v0 - p.v1 < 1.6 and min(p.u1, q.u1) - max(p.u0, q.u0) > 0.9 and not any(shared(p.rect, x.rect) and shared(p.rect, x.rect)[0] == "back" for x in parts if x is not q):
                p.v1 = q.v0 - G
                p.size()
    rng = b.rng("block")
    front = _house.front_doors(b)

    def own(*a):
        try:
            house(I, b, s, None, *a)
        except PlanError:                                   # found in the dry run: nothing is drawn, the door stays shut
            pass
    odd = sum(map(ord, b.ref)) % 2 == 1
    used = set()
    lines = [None, None]
    for p in [p for p in parts if p.kind == "house"]:       # a house of its own in the block
        d = next((d for d in front if p.u0 - 0.3 < d.u < p.u1 + 0.3), None)
        if d:
            used.add(d.i)
            own(d, floors, cellar, (p.u0 - 0.12, p.u1 + 0.12), p.name + " ", odd)
    fin = Style(s, rng, odd)
    lob = [p for p in parts if p.kind == "lobby"]
    cores = [p for p in parts if p.kind == "core"]
    rest = [p for p in parts if p.kind not in ("house", "spare")]
    B = Block(I, b, s, fin, rng, floors)
    for p in lob:                                           # what of a lobby lies behind its vestibule
        p.hall = p.rect
    B.parts = [p for p in parts if p.kind != "spare"]
    entries = [(p, d) for p in lob + cores for d in front if d.i not in used and p.u0 - 0.2 < d.u < p.u1 + 0.2 and p.v0 - 2.2 < d.v < p.v0 + 0.3]
    taken = {d.i for _, d in entries} | used
    if not front:
        u = _rows_data.FRONTS[b.ref][1]
        entries = [(next(p for p in lob if p.u0 <= u <= p.u1), None)]
    for p, d in entries:
        W = _house.Way(d, I.floors[0][0]) if d and p.kind == "lobby" else None
        if W and W.n:
            v1 = max(p.v0, *(q[1] for q in (B.front(p, d) or [(p.u0, p.v0), (p.u1, p.v0)])[:2])) + W.depth
            v1 += 0.8 * (p.v1 - v1 - G > 4.5)               # in a deep hall the steps need not stand at the door
            p.step = v1 if p.v1 - v1 - G >= 1.3 else None   # None: no room for both, the steps go up to the hall itself
            if p.step:
                p.hall = (p.u0, v1 + G, p.u1, p.v1)
    # a door without a hall of its own: a house in that part of the front, where there is room for one
    later = []
    for d in front:
        if d.i in taken:
            continue
        lo = max([p.u1 for p in parts if p.v0 < 3 and p.u1 < d.u] + [q for q in lines if q], default=None)
        hi = min([p.u0 for p in parts if p.v0 < 3 and p.u0 > d.u], default=None)
        w = (hi if hi is not None else b.W) - (lo if lo is not None else 0.0)
        if any(p.u0 - 0.2 < d.u < p.u1 + 0.2 and p.v0 < 3 for p in parts) or w < 5.0:
            continue
        lim = (lo + 0.1 if lo is not None else None, hi - 0.1 if hi is not None else None)
        later.append((d, floors, cellar, lim, f"house {d.i + 1} ", odd))
        B.parts.append(Plot((lo or 0.0, -1.0, hi if hi is not None else b.W, b.D)))
        lines = [lim[1], None]
    for c in cores:
        B.core(c, [p for p in rest if p is not c], [(p, d) for p, d in entries])
    for a in later:
        own(*a)
    B.dress()


class Block:
    def __init__(self, I, b, s, fin, rng, floors):
        self.I, self.b, self.s, self.fin, self.rng, self.floors = I, b, s, fin, rng, floors
        self.jobs, self.names, self.seen, self.done, self.part, self.lobbies = [], {}, set(), set(), None, {}

    def room(self, k, label, finish, rect, what, *a, poly=None, always=False, over=None, **kw):
        n = self.names[label, k] = self.names.get((label, k), 0) + 1
        o = self.fin.room(finish, k)
        if always or not self._lit(rect, k):
            o["lamps"] = "always"
        if self.part and not poly:                          # a room of a flat, at the outer side of the flat
            out = [i for i in (1, 3, 0, 2) if abs(rect[i] - self.part.rect[i]) < 0.02]
            poly = follow(self.b, rect, [x.rect for x in self.I.rooms if x.k == k] + [x.rect for x in self.parts if x is not self.part], out)
        r = self.I.room(f"{label} {k}" + ("" if n == 1 else f" ({n})"), k, **(dict(poly=poly) if poly else dict(rect=rect)), **{**o, **(over or {})})
        self.jobs.append((r, what, a, kw))
        return r

    def _lit(self, rect, k):
        """Metres of window near a rectangle's walls."""
        y = self.I.floors[k][0]
        return sum(w.w for w in self.b.windows if y < (w.y0 + w.y1) / 2 < y + 3 and rect[0] - 1.2 < w.u < rect[2] + 1.2 and rect[1] - 1.9 < w.v < rect[3] + 1.2
                   and not (rect[0] + 0.1 < w.u < rect[2] - 0.1 and rect[1] + 0.1 < w.v < rect[3] - 0.1))

    def front(self, p, d):
        """The lobby's outline where its door stands askew to the plan: the front wall goes along behind the door."""
        if d is None or abs((d.facing + 180) % 360 - 180) < 3:
            return None
        f = math.radians(d.facing)
        v = lambda u: d.v + ((u - d.u) * math.sin(f) + 0.36) / math.cos(f)
        return [(p.u0, v(p.u0)), (p.u1, v(p.u1)), (p.u1, p.v1), (p.u0, p.v1)]

    def join(self, a, b, wall, w=0.86, **o):
        """A door in the piece of wall (side, from, to), near its middle."""
        side, p, q = wall
        w = min(w, q - p - 0.12)
        return self.I.door(a, b, at=(p + q) / 2, w=w, h=min(2.05, a.h - 0.1), **{**self.fin.doors, **o})

    # ---- the common parts -------------------------------------------------------------------------------

    def lobby(self, p, d, to, wall):
        """The lobby behind the front door d, and its door to a hall or a corridor in the piece of wall (side of `to`, from, to).
        Where the threshold is not at the height of the floor, a vestibule with the steps lies between (_house.Way)."""
        I, S, letters = self.I, _sets, self.s["use"] != "O"
        ring, y0, h0 = self.front(p, d), *I.floors[0][:2]
        W = _house.Way(d, y0) if d else None
        if not W or not W.n:
            r = self.lobbies[id(p)] = self.room(0, "lobby", "hall", p.rect, S.hall, letters=letters, board=True, always=True, poly=ring)
            I.entry(r, d) if d else I.entry(r, wall="front", at=_rows_data.FRONTS[self.b.ref][1])
            self.join(to, r, wall, w=0.95, glazed=0.6)
            return
        y, h = W.room(h0)
        v1 = p.step or p.v1
        ve = self.room(0, "vestibule", "hall", (p.u0, p.v0, p.u1, v1), S.vestibule, letters=letters and not p.step, always=True, over=dict(y=y, h=h), poly=ring and [*ring[:2], (p.u1, v1), (p.u0, v1)])
        I.entry(ve, d, y=W.y)
        W.steps(I, ve, p.u0, p.u1, v1)
        if not p.step:
            self.join(to, ve, wall, w=0.95, glazed=0.6, into=to)
            return
        r = self.lobbies[id(p)] = self.room(0, "lobby", "hall", p.hall, S.hall, letters=letters, board=True, always=True)
        self.join(r, ve, ("front", p.u0, p.u1), w=0.95, glazed=0.6, into=r)
        self.join(to, r, wall, w=0.95, glazed=0.6)

    def core(self, c, rest, entries):
        I, S, use = self.I, _sets, self.s["use"]
        kind = "office" if use == "O" else "dorm"
        near = lambda x, ps: [p for p in ps if shared(x.rect, p.rect)]
        lob = [p for p, _ in entries if p.kind == "lobby" and shared(c.rect, p.hall)]
        cor = near(c, [p for p in rest if p.kind == "corridor"])
        rise = max([I.floors[j][0] - I.floors[i][0] for i, j in zip(self.floors, self.floors[1:])] or [3.2])
        at = _stair_in(c.rect, [p.hall for p in lob] * 3 + [p.rect for p in cor] * 3 + [p.rect for p in near(c, [p for p in rest if p.kind in "FO"])], round(rise / 0.175))
        if not at:
            return
        up, st = at
        prev = None
        for k in self.floors:
            ha = self.room(k, "stair hall", "hall", c.rect, S.landing, kind=kind, always=True)
            for p, d in entries:
                if k == 0 and p is c:
                    I.entry(ha, d)
            if k == 0:
                for p in lob:
                    wall = _free(c.rect, st, p.hall)
                    if id(p) in self.seen or not wall:
                        continue
                    self.seen.add(id(p))
                    self.lobby(p, next(d for q, d in entries if q is p), ha, wall)
            if prev:
                self.I.stair(prev, ha, st, up=up, kind="dogleg", turn="left", gap=0.1, **self.fin.stair)
            prev = ha
            # the corridors, one after the other
            ways, todo, left = [(c, ha, st)], list(cor), [p for p in rest if p.kind == "corridor"]
            while todo:
                q = todo.pop(0)
                if (id(q), k) in self.done:
                    continue
                src = next(((x, r, t) for x, r, t in ways if (_free(x.rect, t, q.rect) if t else shared(x.rect, q.rect))), None)
                if not src:
                    continue
                x, r, t = src
                wall = _free(x.rect, t, q.rect) if t else shared(x.rect, q.rect)
                if wall[2] - wall[1] < 0.9:
                    continue
                self.done.add((id(q), k))
                m = self.room(k, "corridor", "hall", q.rect, S.hall, seat=False, coats=False, always=True)
                self.join(r, m, wall, w=0.95, glazed=0.6 if kind == "office" else 0.0)
                if k == 0 and q.name.startswith("yard"):    # the way in from behind, where shops have the front
                    for d in self.b.doors:
                        if abs((d.facing - 180 + 180) % 360 - 180) < 20 and q.u0 < d.u < q.u1 and abs(d.v - q.v1) < 1.6:
                            self.I.entry(m, d)
                ways.append((q, m, None))
                todo += [y for y in left if y is not q and shared(q.rect, y.rect)]
                for p, d in entries:                        # a lobby that lies on the corridor
                    way = shared(q.rect, p.hall) if p.kind == "lobby" else None
                    if k == 0 and p.kind == "lobby" and id(p) not in self.seen and way and way[2] - way[1] > 1.0:
                        self.seen.add(id(p))
                        self.lobby(p, d, m, way)
            if k == 0:
                ways += [(p, r, None) for p in lob for r in [self.lobbies.get(id(p))] if r]
            self.around(k, ways, rest)

    def around(self, k, ways, rest):
        """What opens off the stair and the corridors of one floor."""
        S, use, n = _sets, self.s["use"], 0
        cand = [p for p in rest if p.kind in ("F", "O", "shop", "store") or p.kind == "lobby" and k > 0]
        order = list(cand)
        self.rng.shuffle(order)
        order.sort(key=lambda p: "=" not in p.name)         # food places first: the store behind one opens off it
        most = OPEN if use != "O" and len(cand) > OPEN + 1 else 5
        if k == 0 and self.b.ref in ALL_OPEN:
            most = len(cand)
        for p in order:
            if (id(p), k) in self.done:
                continue
            doors = []
            for x, r, t in ways:
                w = _free(x.rect, t, p.rect) if t else shared(p.rect, x.rect)
                if w and t:
                    w = ({"left": "right", "right": "left", "front": "back", "back": "front"}[w[0]], *w[1:])
                if w and w[2] - w[1] >= 1.0:
                    doors.append((w, r))
            if "=" in p.name and k == 0:                    # a door of its own to the street, or one from the stair hall
                own = any(p.u0 < d.u < p.u1 and p.v0 - 2.2 < d.v < p.v0 + 0.3 for d in self.b.doors)
                doors = [(None, None)] if own else [d for d in doors if d[1] is ways[0][1]]
            if not doors:
                continue
            self.done.add((id(p), k))
            w, r = doors[0] if doors[0][0] is None else max(doors, key=lambda d: d[0][2] - d[0][1])
            lit = self._lit(p.rect, k)
            if p.kind in ("shop", "store") and k == 0:
                eat = p.name.partition("=")[2]              # a food place: "shop=pizzeria 3.2-8.3 0.4-7.6"
                q = self.room(0, eat, "shop", p.rect, _food_west_sets.SHOPS[eat], None, 0, always=True, over=_food_west_sets.LOOKS[eat]) if eat else self.room(0, "store", "cellar", p.rect, S.store, always=True) if p.kind == "store" else self.room(0, "shop", "shop", p.rect, S.shop, self.rng.choice(("cafe", "grocer", "books", "clothes")), always=True)
                self.join(r, q, w) if w else None
                ways.append((p, q, None)) if eat else None
                for d in self.b.doors:
                    if p.kind == "shop" and p.u0 < d.u < p.u1 and p.v0 - 2.2 < d.v < p.v0 + 0.3 and not any(o.kind == "entry" and o.facade is d for o in self.I.ports):
                        self.I.entry(q, d)
            elif n >= most or not lit and p.area > 20 and most < len(cand):
                side = {"left": "right", "right": "left", "front": "back", "back": "front"}[w[0]]
                try:
                    self.I.shut_door(r, side, (w[1] + w[2]) / 2, w=min(0.86, w[2] - w[1] - 0.12), leaf=self.fin.doors["leaf"], frame=self.fin.doors["frame"], style=self.fin.doors["style"])
                except Exception as e:                      # another door stands there already
                    if type(e).__name__ != "PlanError":
                        raise
            elif k == 0 and "l" in self.s["flags"] and _residences.is_residence(self.b.ref) and not any(q.startswith("laundry") for q, _ in self.names):
                self.join(r, self.room(0, "laundry", "bath", p.rect, S.laundry, 4, always=True), w)      # in place of a flat, which would be shut
            elif p.kind == "O" or use == "O":
                self.offices(k, p, r, w)
                n += 1
            else:
                self.part, first = p, len(self.I.rooms)
                self.flat(k, p, r, w)
                self.part = None
                for q in self.I.rooms[first:]:
                    q.flat = True
                n += 1

    # ---- a flat, a run of offices ---------------------------------------------------------------------

    def offices(self, k, p, r, wall):
        S = _sets
        side, a, b = wall
        along = b - a
        W, H = (p.u1 - p.u0, p.v1 - p.v0) if side in ("front", "back") else (p.v1 - p.v0, p.u1 - p.u0)
        n = max(1, min(int((along + 0.2) / 3.1), 4)) if H < 7.5 and along > W - 1.0 and self.rng.random() < 0.7 else 1
        big = p.area / n
        for i in range(n):
            lo, hi = (p.u0, p.u1) if side in ("front", "back") else (p.v0, p.v1)
            c = (hi - lo - (n - 1) * G) / n
            s, t = lo + i * (c + G), lo + i * (c + G) + c
            cell = lambda s, t: (s, p.v0, t, p.v1) if side in ("front", "back") else (p.u0, s, p.u1, t)
            q = cell(s, t)
            near = [x.rect for x in self.I.rooms if x.k == k] + [x.rect for x in self.parts if x is not p] + [cell(lo + j * (c + G), lo + j * (c + G) + c) for j in range(n) if j != i]
            label, finish, what, args = ("classroom", "best", S.classroom, ()) if big > 44 and k < 2 else ("seminar room", "best", S.seminar, ()) if big > 24 and self.rng.random() < 0.4 else \
                ("reading room", "best", S.library, ()) if big > 26 and self.rng.random() < 0.3 else ("office", "room", S.office, (1 if big < 15 else 2 if big < 24 else 4,))
            m = self.room(k, label, finish, q, what, *args, poly=None if getattr(p, "moved", False) else follow(self.b, q, near))
            self.join(r, m, (side, max(a, s), min(b, t)))

    def flat(self, k, p, r, wall):
        """Entry and wet rooms at the inner side, rooms at the windows. x runs along the wall with the flat's door, z away from it."""
        S = _sets
        side, a, b = wall
        u0, v0, u1, v1 = p.rect
        across = side in ("front", "back")
        X0, X, Z = (u0, u1 - u0, v1 - v0) if across else (v0, v1 - v0, u1 - u0)
        a, b = a - X0, b - X0

        def rect(x0, x1, z0, z1):
            if side == "front":
                return u0 + x0, v0 + z0, u0 + x1, v0 + z1
            if side == "back":
                return u0 + x0, v1 - z1, u0 + x1, v1 - z0
            if side == "left":
                return u0 + z0, v0 + x0, u0 + z1, v0 + x1
            return u1 - z1, v0 + x0, u1 - z0, v0 + x1
        far = {"front": "back", "back": "front", "left": "right", "right": "left"}[side]
        ab = lambda q: (q[0] + X0, q[1] + X0)
        door = lambda q, x0, x1: self.join(r, q, (side, *ab((max(a, x0), min(b, x1)))))
        # a wall across at depth z, a wall along at place x
        cross = lambda m, n, x0, x1: self.join(m, n, (far, *ab((x0, x1))))

        def beside(m, n, z0, z1):
            q = rect(0, 1, z0, z1)
            lo, hi = (q[1], q[3]) if across else (q[0], q[2])
            self.join(m, n, ("x", lo, hi), w=0.76)
        student = self.s["use"] == "U"
        look = self.rng.random()
        if Z >= 5.4 and X >= 4.6:                           # a strip with bath, entry and kitchen, then the rooms
            e = min(max((a + b) / 2, 1.0), X - 1.0)
            c0, c1 = e - 0.7, e + 0.7
            if c0 < 1.7:
                c0, c1 = (0.0, 1.5) if e < 1.5 or X - c1 < 1.9 else (c0, c1)
            if X - c1 < 1.7:
                c0, c1 = min(c0, X - 1.5), X
            if c0 < 1.7:
                c0 = 0.0
            zs = 2.2
            hall = self.room(k, "entry", "hall", rect(c0, c1, 0, zs), S.hall, seat=False, runner=False)
            door(hall, c0, c1)
            sides = [q for q in ((0.0, c0 - G), (c1 + G, X)) if q[1] - q[0] >= 1.5]
            sides.sort(key=lambda q: q[1] - q[0])
            wet = [("bathroom", "bath", S.bath), ("kitchen", "kitchen", S.kitchen)]
            if len(sides) == 1 and sides[0][1] - sides[0][0] > 3.6:
                s0, s1 = sides[0]
                far_end = s1 if c0 < s0 else s0
                m = (s0 + s1) / 2 - 0.3 if far_end == s1 else (s0 + s1) / 2 + 0.3
                sides = [(s0, m - G / 2), (m + G / 2, s1)] if far_end == s1 else [(m + G / 2, s1), (s0, m - G / 2)]
                self.first_only = True
            kit = None
            for i, (q, (label, fin, what)) in enumerate(zip(sides, wet)):
                m = self.room(k, label, fin, rect(q[0], q[1], 0, zs), what)
                if abs(q[1] + G - c0) < 0.01 or abs(q[0] - G - c1) < 0.01:
                    beside(hall, m, 0.15, zs - 0.1)
                else:
                    kit = (m, q)                            # beyond the bath: from the living room
            z1 = zs + G
            n = max(1, round(X / 3.9))
            wd = (X - (n - 1) * G) / n
            cols = [(i * (wd + G), i * (wd + G) + wd) for i in range(n)]
            on = lambda q, c: min(q[1], c[1]) - max(q[0], c[0])
            i0 = max(range(n), key=lambda i: on((c0, c1), cols[i]))
            if n > 1 and on((c0, c1), cols[i0]) < 1.05:     # move the wall off the entry
                cols = [(0.0, c0 - G / 2), (c0 + G / 2, X)] if c0 > X - c1 else [(0.0, c1 - G / 2), (c1 + G / 2, X)]
                i0 = 0 if c0 <= X - c1 else 1
                if min(q[1] - q[0] for q in cols) < 2.4:
                    cols, i0 = [(0.0, X)], 0
            made = {}
            for i in sorted(range(len(cols)), key=lambda i: abs(i - i0)):
                x0, x1 = cols[i]
                if i == i0:
                    alone = len(cols) == 1
                    m = self.room(k, "studio" if alone else "living room", "best", rect(x0, x1, z1, Z), S.studio if alone else S.living, **({} if alone else dict(desk=student and look < 0.4)))
                    cross(hall, m, max(x0, c0), min(x1, c1))
                    if kit and on(kit[1], (x0, x1)) > 1.0:
                        cross(kit[0], m, max(x0, kit[1][0]), min(x1, kit[1][1]))
                        kit = None
                else:
                    m = self.room(k, "bedroom", "bed", rect(x0, x1, z1, Z), S.bedroom)
                    if on((c0, c1), (x0, x1)) > 1.05:
                        cross(hall, m, max(x0, c0), min(x1, c1))
                    else:
                        beside(made[i - 1 if i > i0 else i + 1], m, z1 + 0.2, min(Z - 0.2, z1 + 1.6))
                    if kit and on(kit[1], (x0, x1)) > 1.0:
                        cross(kit[0], m, max(x0, kit[1][0]), min(x1, kit[1][1]))
                        kit = None
                made[i] = m
        elif X >= 6.0 and Z >= 3.0:                         # shallow: living room with a kitchen wall, a bedroom beside it
            e = (a + b) / 2
            left = e < X / 2                                # the door is at the low end: the bedroom at the other
            w = min(max(0.55 * X, 3.4), X - 2.7)
            lv, bd = ((0.0, w), (w + G, X)) if left else ((X - w, X), (0.0, X - w - G))
            if min(b, lv[1]) - max(a, lv[0]) < 1.0:
                lv, bd = bd, lv
            cut = Z >= 4.1 and bd[1] - bd[0] >= 2.7 and max(p.area, 0) > 24
            m = self.room(k, "living room", "best", rect(*lv, 0, Z), S.kitchen_living)
            door(m, *lv)
            if cut:                                         # the bath out of the corner of the bedroom, at the inner side
                zb = min(2.3, Z - 1.75)
                n = self.room(k, "bedroom", "bed", rect(*bd, zb + G, Z), S.bedroom)
                q = self.room(k, "bathroom", "bath", rect(*bd, 0, zb), S.bath)
                beside(m, n, zb + G + 0.1, Z - 0.1)
                beside(m, q, 0.1, zb - 0.1)
            else:
                n = self.room(k, "bedroom", "bed", rect(*bd, 0, Z), S.bedroom)
                beside(m, n, 0.2, Z - 0.2)
        elif X < 4.6 and Z >= 6.4:                          # narrow and deep: living room with a kitchen wall, then the bedroom
            w = 0.52 * Z
            m = self.room(k, "living room", "best", rect(0, X, 0, w), S.kitchen_living)
            door(m, 0, X)
            n = self.room(k, "bedroom", "bed", rect(0, X, w + G, Z), S.bedroom)
            cross(m, n, 0.2, X - 0.2)
        elif p.area < 7.5:
            door(self.room(k, "bathroom" if min(X, Z) > 1.5 else "closet", "bath", rect(0, X, 0, Z), S.bath if min(X, Z) > 1.5 else S.closet), 0, X)
        else:
            door(self.room(k, "studio", "best", rect(0, X, 0, Z), S.studio, kitchen=p.area > 14), 0, X)

    def dress(self):
        for r, what, a, kw in self.jobs:
            D = Dress(self.I, r, self.b.rng(r.name), self.fin.look)
            what(D, *a, **kw)
