"""How the buildings of this group are laid out: a floor is a set of cells that touch one another; rooms, walls, doors,
windows and the ways to the street follow from it.

    P = Plan(I, b, look)                     the building; P.W, P.D its size
    P.stair("A", 0, 12, 6.2, 15, up="right")  a stair hall through all floors; P.lift("A", ...) a lift shaft
    F = P.floor(0)
    F.z("shop", "clothes", 0, 0, 12, 14)     a cell: its name on this floor, its use (uses.py), its rectangle
    F.run(12, 0, P.W, 8, ["office", ("meeting", 2)])   a strip cut into rooms, with their shares of its length
    F.link("shop", "store", "double")        a way that the rules below would not make
    P.finish()

Cells are drawn to the lines that part them; they may reach over the building's outline, which cuts them. What finish() does:
- partitions that would end in a window or a door of the facade move to the pier beside it (docs: outsides still change)
- every drawn door at the sidewalk opens into the room behind it
- halls and corridors that touch are joined; a room gets a door to the hall or corridor it shares most wall with, else to the
  largest room beside it; two when it is large; rooms along a corridor get windows on to it when their use has them
- columns, beams, ducts and rooflights by the look of the building; then uses.py furnishes every room
Everything here is ESTIMATE: invented, typical rooms for buildings of this kind."""
import math

from .. import _checks
from .._builder import PlanError, area, rot_of, seg_dist
from .._facade import _inside
from .._dress import Dress
from . import geo
from .looks import LOOK
from .fill import fill

DAY = 0.45                     # less glass than this seen from the middle of a room (_daylight): lamps on by day
T = 0.06                       # half of a partition's thickness
DOOR = {"door": 0.92, "double": 1.7, "glass": 1.7, "steel": 1.0, "wide": 2.4, "roller": 2.6}


class Cell:
    def __init__(self, F, name, use, ring, o):
        self.F, self.name, self.use, self.ring, self.o = F, name, use, ring, o
        self.room, self.fixed, self.joined = None, o.pop("fixed", False), set()
        self.under, self.ducts = 0.0, []                    # how far beams reach down from the ceiling; where air ducts run (structure.py)

    def __repr__(self):
        return f"<{self.name} on {self.F.k}>"


class Floor:
    def __init__(self, P, k, y, h):
        self.P, self.k, self.y, self.h = P, k, y, h
        self.cells, self.links, self.no = {}, [], set()

    def z(self, name, use, u0, v0, u1, v1, **o):
        return self.ring(name, use, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], **o)

    def ring(self, name, use, pts, **o):
        if use not in self.P.uses:
            raise PlanError(f"no use {use!r}")
        if area(pts) < 0:
            pts = pts[::-1]
        n, base = 1, name
        while name in self.cells:
            n += 1
            name = f"{base} {n}"
        c = self.cells[name] = Cell(self, name, use, [tuple(map(float, p)) for p in pts], o)
        return c

    def run(self, u0, v0, u1, v1, what, along=None, **o):
        """A strip cut into rooms along its longer side: each a use, (use, share) or (use, share, options)."""
        along = along or ("u" if u1 - u0 >= v1 - v0 else "v")
        what = [(w, 1.0, {}) if isinstance(w, str) else (*w, {}) if len(w) == 2 else w for w in what]
        total, at, out = sum(w[1] for w in what), 0.0, []
        for use, share, own in what:
            a, b = at / total, (at + share) / total
            at += share
            q = (u0 + (u1 - u0) * a, v0, u0 + (u1 - u0) * b, v1) if along == "u" else (u0, v0 + (v1 - v0) * a, u1, v0 + (v1 - v0) * b)
            own = {**o, **own}
            out.append(self.z(own.pop("name", self.P.uses[use].get("name", use)), use, *q, **own))
        return out

    def link(self, a, b, kind="door", at=None, w=None, **o):
        self.links.append((a, b, kind, at, w, o))

    def apart(self, *names):
        """No way between these two, though they touch."""
        self.no.add(frozenset(names))


class Room(Dress):
    """A Dress that also knows the windows on to corridors, and larger patterns."""

    def __init__(self, I, r, rng, look, cell):
        super().__init__(I, r, rng, look)
        self.cell, self.outer = cell, list(self.windows)
        for e, ops in r.openings.items():
            for t0, t1, y0, y1, o in ops:
                if o.kind == "open" and y0 >= r.y + 0.8:
                    self.windows.append((e, t0, t1, y0 - r.y, y1 - r.y, o))

    def box_of(self, m=0.0):
        u0, v0, u1, v1 = self.r.rect
        return u0 + m, v0 + m, u1 - m, v1 - m

    def field(self, w, d, fn, box=None, most=999, a=0):
        """fn(u, v, i, j) at the middle of every cell of w x d that a box holds; counts what comes back true."""
        u0, v0, u1, v1 = box or self.box_of(0.6)
        if a % 180:
            w, d = d, w
        nu, nv = int((u1 - u0 + 0.02) / w), int((v1 - v0 + 0.02) / d)
        if nu < 1 or nv < 1:
            return 0
        if nu * nv > most * 1.25:                         # too many: wider apart over the whole room, not a part of it left bare
            k = math.sqrt(nu * nv / most)
            nu, nv = max(1, round(nu / k)), max(1, round(nv / k))
        n = 0
        for j in range(nv):
            for i in range(nu):
                if n < most and fn(u0 + (u1 - u0) * (i + 0.5) / nu, v0 + (v1 - v0) * (j + 0.5) / nv, i, j):
                    n += 1
        return n

    def frame(self, e):
        """The place t along wall e and z in front of it, as a function, its length and the rot that looks at it."""
        a, b, L, d, n = self.r.edge(e)
        return (lambda t, z: (a[0] + d[0] * t + n[0] * z, a[1] + d[1] * t + n[1] * z)), L, rot_of((-n[0], -n[1]))

    def deep(self, e):
        a, b, L, d, n = self.r.edge(e)
        return max((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] for p in self.r.ring)

    def middle(self, w, d, a=(0, 90), margin=0.0, near=None, step=None):
        return super().middle(w, d, a, margin, near, step or (0.15 if self.r.area < 50 else 0.3 if self.r.area < 200 else 0.5))

    def finish(self):
        """Call it last: while a door cannot be reached from another, the piece that stands nearest to it goes."""
        r, gone = self.r, []
        doors = []
        for e, t0, t1, o in self.doors:
            if o.kind != "shut" and o.y1 - o.y0 > 1.75:
                a, b, L, d, n = r.edge(e)
                doors.append((a[0] + d[0] * (t0 + t1) / 2 + n[0] * 0.35, a[1] + d[1] * (t0 + t1) / 2 + n[1] * 0.35))
        for low, high, p, q in self.I.stairs:
            doors += [p] * (low is r) + [q] * (high is r)
        while True:
            w = self._ways()
            if None not in w and len(set(w)) <= 1:
                break
            solid = [p for p in self.placed if self.I.kit.get(p["part"]).solids and p["how"] != "ceiling" and p["y"] < r.y + 1.7]
            if not solid or len(gone) > 24:
                break
            most = max(set(w), key=lambda x: (x is not None, w.count(x)))
            tie = most is not None and sum(w.count(x) == w.count(most) for x in set(w) if x is not None) > 1
            stuck = [q for q, x in zip(doors, w) if x is None or tie or x != most] or doors
            p = min(solid, key=lambda p: min(min(math.dist(q, c) for c in self.foot(p["part"], p["u"], p["v"], p["rot"])) for q in stuck))
            gone.append(p["part"])
            for q in [q for q in self.placed if q is not p and q["how"] == "floor" and q["y"] > p["y"] + 0.3 and math.dist((q["u"], q["v"]), (p["u"], p["v"])) < 1.0]:
                self.drop(q)
            self.drop(p)
        return gone

    def near_to(self, u, v, r):
        """The free place for a group of radius r nearest (u, v): beside a column rather than none; or None."""
        for s in (0.0, 0.5, 1.0, 1.5):
            for x, y in ((0, 0),) if s == 0 else ((1, 0), (0, 1), (-1, 0), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)):
                if self.clear(u + x * s, v + y * s, r):
                    return u + x * s, v + y * s
        return None

    def clear(self, u, v, r=0.5):
        return self.free([(u - r, v - r), (u + r, v - r), (u + r, v + r), (u - r, v + r)], self.r.y + 0.05, self.r.y + 1.8)


class Plan:
    def __init__(self, I, b, look=None, typical=True, levels=None, upper=None):
        """levels: [(height of the floor, clear height), ...] where the storeys of the facade table are not the drawn ones.
        upper: (u0, v0, u1, v1), what the floors over the ground floor cover when that is less than the outline."""
        from . import uses
        self.I, self.b, self.W, self.D = I, b, b.W, b.D
        self.uses, self.look = uses.USES, {**LOOK, **(look or {})}
        self.floors, self.stairs, self.lifts = [], [], []
        self.grid = None                                    # ([u...], [v...]): the lines of columns
        self.shut = set()                                   # numbers of facade doors that stay outside's own
        self.made = []                                      # by_hand()
        self.looks = []                                     # overlook()
        self.after = []                                     # called with (P) when all is furnished
        s = b.storeys
        n = len(s) - 1
        up = [s[k + 1] - s[k] for k in range(1, n)]
        for k in range(len(levels) if levels else n):
            if levels:
                y, h = I.floor(k, y=levels[k][0], h=levels[k][1])
            elif k == 0:
                y, h = I.floor(0)
            elif typical and max(up) - min(up) < 0.12:
                y, h = I.floor(k, y=round(s[1] + (s[n] - s[1]) / (n - 1) * (k - 1), 4), h=round(min(up) - 0.36, 3))
            else:
                y, h = I.floor(k)
            self.floors.append(Floor(self, k, y, h))
        if len(self.floors) > 3:
            I.even_windows()
        self.outer = b.inset(0.35)
        self.upper = self.outer
        if upper:
            u0, v0, u1, v1 = upper
            self.upper = geo.common(self.outer, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])[0]
        self.ground = self.outer                            # the ground floor steps back round doors that stand in a recess
        for d in b.doors:
            if d.y < 1.0:
                f = math.radians(d.facing)
                self.ground = geo.notch(self.ground, d.u, d.v, (math.sin(f), -math.cos(f)), d.w / 2 + 0.45, 0.12)
        self.yard = self._yard()                            # a court of light in the middle, from the first floor up
        self.held = {}                                      # floor: where the walls of halls that reach up into it were moved to

    def _yard(self):
        """The rectangle that windows well inside the outline look into, or None."""
        far = lambda w: min(seg_dist((w.u, w.v), self.outer[i - 1], self.outer[i]) for i in range(len(self.outer)))
        at = {}
        for w in self.b.windows:
            if w.y0 > 4.0 and w.y1 < self.b.storeys[-1] + 0.3 and far(w) > 3.0 and _inside(self.outer, (w.u, w.v)):      # (not what stands on the roof)
                at.setdefault(round(w.facing / 90) % 4, []).append(w)
        if len(at) < 4:
            return None
        return min(w.u for w in at[1]), min(w.v for w in at[2]), max(w.u for w in at[3]), max(w.v for w in at[0])

    def edges(self, k):
        """The inner faces of the outer walls on floor k: pairs of points."""
        r = self.upper if k else self.outer
        out = [(r[i - 1], r[i]) for i in range(len(r))]
        if self.yard and k:
            u0, v0, u1, v1 = self.yard
            q = [(u0 - 0.45, v0 - 0.45), (u0 - 0.45, v1 + 0.45), (u1 + 0.45, v1 + 0.45), (u1 + 0.45, v0 - 0.45)]
            out += [(q[i - 1], q[i]) for i in range(4)]
        return out

    def floor(self, k):
        return self.floors[k]

    def stair(self, name, u0, v0, u1, v1, up="back", floors=None, turn="left", **o):
        ks = range(len(self.floors)) if floors is None else floors
        cs = [self.floors[k].z(f"stair {name}", "stair", u0, v0, u1, v1, fixed=True, **o) for k in ks]
        self.stairs.append((cs, up, turn))

    def lift(self, name, u0, v0, u1, v1, floors=None, to=None):
        ks = range(len(self.floors)) if floors is None else floors
        cs = [self.floors[k].z(f"shaft {name}", "shaft", u0, v0, u1, v1, fixed=True) for k in ks]
        self.lifts.append((name, cs, to))

    def core(self, s, c, to, name="A", lift=True, wash=2, floors=None, flip=False, stair=True, wide=3.1, room=2.75):
        """Stair, lift and wash rooms side by side along a corridor whose edge is the line c, reaching away from it (to: back, front,
        left, right). They begin at s and follow one another along the line (flip: towards smaller numbers). Returns where they end."""
        n = max(2, round(max(b.y - a.y for a, b in zip(self.floors, self.floors[1:])) / 0.175)) if len(self.floors) > 1 else 20
        deep = 1.42 + min(1.4, (wide - 0.24) / 2) + (n - n // 2) * 0.262
        ks = range(len(self.floors)) if floors is None else floors
        sign = -1 if flip else 1

        def box(a, b, d):
            a, b = sorted((s + sign * a, s + sign * b))
            d0, d1 = (c, c + d) if to in ("back", "right") else (c - d, c)
            return (a, d0, b, d1) if to in ("back", "front") else (d0, a, d1, b)
        at = 0.0
        if stair:
            self.stair(name, *box(0, wide, deep), up=to, floors=floors)
            at = wide
        if lift:
            self.lift(name, *box(at, at + 2.3, 2.3), floors=floors)
            at += 2.3
        for i in range(wash):
            for k in ks:
                self.floors[k].z("wash room", "wash", *box(at + room * i, at + room * (i + 1), min(deep, 6.6)), **{"with": {"urinals": i == 1}})
        self.depth = deep
        return s + sign * (at + room * wash)

    def overlook(self, k, upper, tall, w=2.4, sill=0.95):
        """Glass from a room on floor k into a hall that reaches up from a floor below."""
        self.looks.append((k, upper, tall, w, sill))

    # ---- finish: from cells to a building ----------------------------------------------------------------

    def finish(self):
        for F in self.floors:
            self._snap(F)
            self._rooms(F)
        self._entries()
        for s in self.stairs:
            self._stair(*s)
        for s in self.lifts:
            self._lift(*s)
        for F in self.floors:
            self._links(F)
        for F in self.floors:
            self._glimpses(F)
        self._daylight()
        for k, upper, tall, w, sill in self.looks:
            hall = next(c for F in self.floors[:k + 1][::-1] for c in F.cells.values() if c.name == tall and c.room)
            self._glass(self.floors[k].cells[upper].room, hall.room, w, sill)
        from . import structure
        for F in self.floors:
            for c in F.cells.values():
                if c.room and self.uses[c.use].get("cat") != "stair":
                    structure.draw(self, c)
        for F in self.floors:
            for c in F.cells.values():
                if c.room:
                    self._furnish(c)
        for fn in self.after:
            fn(self)

    def _daylight(self):
        """Lamps on by day too in corridors and in deep rooms, where little of the sky is seen from the middle."""
        got = {}
        for F in self.floors:
            for c in F.cells.values():
                r = c.room
                for w in self.b.windows if r else ():
                    y0, y1 = max(w.y0, r.y), min(w.y1, r.y + r.h)
                    if y1 - y0 > 0.3 and min(seg_dist((w.u, w.v), *r.edge(e)[:2]) for e in range(len(r.ring))) < 0.7:
                        u0, v0, u1, v1 = r.rect
                        got[r] = got.get(r, 0.0) + w.w * (y1 - y0) / (1 + math.dist((w.u, w.v), ((u0 + u1) / 2, (v0 + v1) / 2)) ** 2)
        for F in self.floors:
            for c in F.cells.values():
                if c.room and c.room.o["lamps"] is None and (self.uses[c.use].get("cat") == "way" or got.get(c.room, 0.0) < DAY or c.room.area > 70):
                    c.room.o["lamps"] = "always"
        self.sky = got

    def _openings(self, F):
        """What the facade has in this storey: (u, v, width, facing, how much more to keep clear)."""
        out = [(w.u, w.v, w.w, w.facing, 0.1) for w in self.b.windows if F.y + 0.3 < (w.y0 + w.y1) / 2 < F.y + F.h + 0.3]
        if F.k == 0:
            out += [(d.u, d.v, d.w, d.facing, 0.6 if d.recess > 0.3 else 0.3) for d in self.b.doors if d.y < 1.0 and d.i not in self.shut]
        return out

    def _snap(self, F):
        key = lambda x: round(x, 3)
        fix = [{key(p[a]) for c in F.cells.values() if c.fixed for p in c.ring} for a in (0, 1)]
        moved = [{}, {}]
        ops, walls = self._openings(F), self.edges(F.k)
        tall = [c for c in F.cells.values() if c.o.get("tall")]
        every = ops + [o for c in tall for G in self.floors[F.k + 1:F.k + 1 + c.o["tall"]] for o in self._openings(G)]
        for axis in (0, 1):
            lines, held = {}, self.held.get((F.k, axis), {})
            high = {key(p[axis]) for c in tall for p in c.ring}
            for c in F.cells.values():
                for i in range(len(c.ring)):
                    p, q = c.ring[i - 1], c.ring[i]
                    if abs(p[axis] - q[axis]) < 1e-6:
                        lines.setdefault(key(p[axis]), []).append((min(p[1 - axis], q[1 - axis]), max(p[1 - axis], q[1 - axis]), c))
            at = {x: x for x in lines}
            for x in sorted(lines):
                if x in fix[axis]:
                    continue
                if x in held:
                    at[x] = held[x]
                    continue

                def cost(y):
                    k = abs(y - x) * 0.25
                    for lo, hi, c in lines[x]:
                        a, b = [(y, t) if axis == 0 else (t, y) for t in (lo - 0.6, hi + 0.6)]
                        for p0, p1 in walls:
                            t = geo.meet(a, b, p0, p1)
                            if t is None:
                                continue
                            h = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                            for u, v, w, f, more in (every if x in high else ops):
                                n = (math.sin(math.radians(f)), -math.cos(math.radians(f)))
                                du, dv = h[0] - u, h[1] - v
                                if abs(du * n[0] + dv * n[1]) < 1.6:
                                    s = w / 2 + more - abs(du * n[1] - dv * n[0])
                                    if s > 0:
                                        k += 3.0 + s
                        way = self.uses[c.use].get("way")
                        others = [at.get(key(p[axis]), p[axis]) for p in c.ring if key(p[axis]) != x]
                        if others:
                            o = min(others, key=lambda t: abs(t - x))
                            old, new = abs(o - x), abs(at.get(key(o), o) - y)
                            if new < (old - 0.15 if way else 0.72 * old) or (o - x) * (o - y) <= 0:
                                k += 40.0
                            elif way and new > old + 0.7:
                                k += 1.0
                    return k
                at[x] = min((round(x + 0.05 * i, 3) for i in sorted(range(-28, 29), key=abs)), key=cost)
            moved[axis] = at
            for c in tall:
                for j in range(1, c.o["tall"] + 1):
                    self.held.setdefault((F.k + j, axis), {}).update((key(p[axis]), at[key(p[axis])]) for p in c.ring)
        for c in F.cells.values():
            c.ring = [(moved[0].get(key(u), u), moved[1].get(key(v), v)) for u, v in c.ring]

    def _rooms(self, F):
        L = self.look
        for c in F.cells.values():
            U = self.uses[c.use]
            if U.get("none"):
                continue
            got = geo.common(geo.inset(c.ring, T), self.upper if F.k else self.ground)
            if not got:
                raise PlanError(f"{c.name} on {F.k} lies outside the building")
            if len(got) > 1 and area(got[1]) > 1.0:
                self.I.warnings.append(f"{c.name} on {F.k}: the outline cuts it in pieces; {area(got[1]):.1f} m2 are left out")
            cat = U.get("cat", "office")
            pick = lambda what: c.o.get(what) or U.get(what) or L[what].get(c.use) or L[what].get(cat) or L[what]["office"]
            h = c.o.get("h", U.get("h"))
            if c.o.get("tall"):
                G = self.floors[F.k + c.o["tall"]]
                h = G.y + G.h - F.y
            h = min(h, F.h) if h and not c.o.get("tall") and h > 0 else h or F.h
            h += c.o.get("more", 0)
            low = h < F.h - 0.4
            ceil = c.o.get("ceil") or U.get("ceil") or (L["low_ceiling"] if low else L["ceil"].get(cat, L["ceil"]["office"]))
            name, n = c.name if F.k == 0 or c.name.split()[-1].isdigit() is False and len(self.floors) == 1 else f"{c.name} on {F.k}", 1
            dado = c.o.get("dado", U.get("dado") or L["dado"].get(cat))
            walls = {k: v for k, v in (c.o.get("walls") or U.get("walls") or {}).items()}
            c.room = self.I.room(name, F.k, poly=got[0], floor_mat=pick("floor"), wall_mat=pick("wall"), ceil_mat=ceil, h=h, use=c.use, skirting=c.o.get("skirting") or U.get("skirting") or L["skirting"].get(cat, L["skirting"]["office"]),
                                 lamps=c.o.get("lamps", U.get("lamps")), dado=dado, walls={k: v for k, v in walls.items() if self._has(got[0], k)}, window_trim=L["window_trim"], windows=c.o.get("windows", True))
            c.accent = c.o.get("accent", L["accents"].get(cat))
            if c.accent is None and cat in ("studio", "sale", "shop") and c.use != "gallery" and L["accents"] and abs(area(got[0])) > 60:
                c.accent = list(L["accents"].values())[len(self.floors) % len(L["accents"])]
            if c.accent and not walls:                    # one wall in the building's colour: the longest without a window
                self._accent(c)

    @staticmethod
    def _has(ring, side):
        n0 = {"front": (0, 1), "back": (0, -1), "left": (1, 0), "right": (-1, 0)}[side]
        for i in range(len(ring)):
            a, b = ring[i - 1], ring[i]
            L = math.dist(a, b)
            if (-(b[1] - a[1]) / L) * n0[0] + (b[0] - a[0]) / L * n0[1] > 0.75:
                return True
        return False

    def _accent(self, c):
        r, ops = c.room, self._openings(c.F)
        best = None
        for e in range(len(r.ring)):
            a, b, L, d, n = r.edge(e)
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if L < 2.0 or min(seg_dist(m, *q) for q in self.edges(c.F.k)) < 0.2:
                continue
            k = (L if L < 9 else 9 - (L - 9) * 0.4) + ((e * 7 + c.F.k) % 3) * 0.1
            if best is None or k > best[0]:
                best = (k, e)
        if best:
            r.o["walls"] = {**r.o["walls"], best[1]: self.I.mat(c.accent)}

    # ---- ways -------------------------------------------------------------------------------------------------

    def _entries(self):
        I, F = self.I, self.floors[0]
        for d in self.b.doors:
            if d.y > 1.0 or d.i in self.shut:
                continue
            f = math.radians(d.facing)
            out, best = (math.sin(f), -math.cos(f)), None
            for c in F.cells.values():
                r = c.room
                for e in range(len(r.ring)) if r else ():
                    a, b, L, q, n = r.edge(e)
                    if n[0] * out[0] + n[1] * out[1] > -0.97:
                        continue
                    gap = -((d.u - a[0]) * n[0] + (d.v - a[1]) * n[1])
                    t = (d.u - a[0]) * q[0] + (d.v - a[1]) * q[1]
                    over = max(0.0, d.w / 2 + 0.05 - t, t + d.w / 2 + 0.05 - L)
                    if -0.1 < gap < 2.6 and over < 0.5 and (best is None or over + gap * 0.1 < best[0]):
                        best = (over + gap * 0.1, c)
            if not best:
                (I.error if d.main else I.warnings.append)(f"no room behind {d!r}")
                continue
            try:
                I.entry(best[1].room, d, frame=self.look["entry_frame"])
                best[1].o["entered"] = True
            except PlanError as e:
                (I.error if d.main else I.warnings.append)(str(e))

        for name, side, *at in self.made:
            c = F.cells[name]
            c.o["entered"] = True
            I.entry(c.room, wall=side, at=at[0] if at else self._pier(c, side), w=1.0, h=2.15, leaves=1, glazed=1.0, leaf="trim_dark", frame=self.look["entry_frame"])

    def by_hand(self, what):
        """Doors to the street for a building whose outside has none drawn: (room, side) or (room, side, place on the wall)."""
        self.made += what

    def _pier(self, c, side):
        """The middle of a stretch of outer wall without a window, 1.3 m or wider, nearest the middle of the room."""
        r, ops = c.room, self._openings(c.F)
        axis = 0 if side in ("front", "back") else 1
        lo, hi = r.rect[axis] + 0.8, r.rect[axis + 2] - 0.8
        face = {"front": 0, "back": 180, "left": 270, "right": 90}[side]
        wall = [((o[0], o[1])[axis], o[2]) for o in ops if abs((o[3] - face + 180) % 360 - 180) < 30]
        n = int((hi - lo) / 0.1)
        spots = [lo + 0.1 * i for i in range(n + 1)]
        good = [x for x in spots if all(abs(x - u) > w / 2 + 0.62 for u, w in wall)]
        return min(good or spots, key=lambda x: abs(x - (lo + hi) / 2))

    def _stair(self, cs, up, turn):
        I, L = self.I, self.look
        rooms = [c.room for c in cs]
        H = max(b.y - a.y for a, b in zip(rooms, rooms[1:]))
        n = max(2, round(H / 0.175))
        for a, b in zip(cs, cs[1:]):
            u0, v0, u1, v1 = [f(x) for f, x in zip((max, max, min, min), zip(a.room.rect, b.room.rect))]
            e = 0.02
            u0, v0, u1, v1 = u0 + e, v0 + e, u1 - e, v1 - e
            for _ in range(24):                             # an outer wall that is not square to the stair, or steps in beside it
                out = [(i, j) for i in (0, 1) for j in (0, 1) for r in (a.room, b.room) if not r.holds(((u0, u1)[i], (v0, v1)[j]))]
                if not out:
                    break
                k = [q[0 if up in ("back", "front") else 1] for q in out]
                if up in ("back", "front"):
                    u0, u1 = u0 + 0.05 * (0 in k), u1 - 0.05 * (1 in k)
                else:
                    v0, v1 = v0 + 0.05 * (0 in k), v1 - 0.05 * (1 in k)
            across, deep = (u1 - u0, v1 - v0) if up in ("back", "front") else (v1 - v0, u1 - u0)
            kind = a.o.get("kind", "dogleg")
            if kind == "dogleg":
                fw = (across - 0.08) / 2
                S = max(0.8, min(fw, 1.4)) + (n - n // 2) * 0.27
            else:
                S = n * 0.275
            S = min(S, deep - 1.2)
            q = {"back": (u0, v1 - S, u1, v1), "front": (u0, v0, u1, v0 + S), "right": (u1 - S, v0, u1, v1), "left": (u0, v0, u0 + S, v1)}[up]
            I.stair(a.room, b.room, q, up=up, kind=kind, turn=turn, rail=a.o.get("rail", L["rail"]), mat=a.o.get("mat", L["stair"]), side=L["stair_side"])

    def _lift(self, name, cs, to):
        q = geo.inset(cs[0].ring, 0.1)
        us, vs = [p[0] for p in q], [p[1] for p in q]
        stops = []
        for c in cs:
            got = [x for x in c.F.cells.values() if x.room and (x.name == to if to else self.uses[x.use].get("way")) and self._share(c.ring, x.ring) > 1.0]
            if not got:
                raise PlanError(f"lift {name}: no hall beside it on {c.F.k}")
            stops.append((c.F.k, max(got, key=lambda x: self._share(c.ring, x.ring)).room))
        self.I.lift((min(us), min(vs), max(us), max(vs)), stops, name)

    @staticmethod
    def _share(A, B):
        """How much wall two cells have in common."""
        k = 0.0
        for i in range(len(A)):
            p, q = A[i - 1], A[i]
            axis = 0 if abs(p[0] - q[0]) < 1e-6 else 1
            for j in range(len(B)):
                s, t = B[j - 1], B[j]
                if abs(s[axis] - t[axis]) < 1e-6 and abs(s[axis] - p[axis]) < 1e-3 and abs(p[axis] - q[axis]) < 1e-6:
                    lo, hi = max(min(p[1 - axis], q[1 - axis]), min(s[1 - axis], t[1 - axis])), min(max(p[1 - axis], q[1 - axis]), max(s[1 - axis], t[1 - axis]))
                    k = max(k, hi - lo)
        return k

    def _links(self, F):
        live = [c for c in F.cells.values() if c.room]
        way = lambda c: self.uses[c.use].get("way")
        stair = lambda c: c.use == "stair"
        for a, b, kind, at, w, o in F.links:
            A, B = F.cells[a], F.cells[b]
            self._way(A, B, kind, at, w, **o)
        free = lambda a, b: frozenset((a.name, b.name)) not in F.no and b not in a.joined
        for i, a in enumerate(live):                       # halls and corridors with one another
            for b in live[i + 1:]:
                if way(a) and way(b) and free(a, b) and self._share(a.ring, b.ring) > 1.1:
                    s = self._share(a.ring, b.ring)
                    same = a.use == b.use and abs(a.room.h - b.room.h) < 0.05 and s < 5.5
                    if "garage" in (self.uses[a.use].get("cat"), self.uses[b.use].get("cat")) and not same:
                        self._way(a, b, "double", into=max((a, b), key=lambda c: c.room.area))
                    else:
                        self._way(a, b, "all" if same else "wide", None, None if same else min(3.6, s - 0.45))
        for c in live:
            if stair(c):
                got = sorted((x for x in live if way(x) and free(c, x) and self._share(c.ring, x.ring) > 1.1), key=lambda x: -self._share(c.ring, x.ring))
                done = False
                for x in got:
                    done = done or self._way(c, x, "fire", None, None, into=x)
                if not done and not c.joined:               # a landing with a flight up and one down: all of it is the way to a stair
                    done = any(self._way(c, x, "fire", None, None, into=x, landing=True) for x in got)
                if not done and not c.joined:
                    got = sorted((x for x in live if x is not c and free(c, x)), key=lambda x: -self._share(c.ring, x.ring))
                    done = any(self._way(c, x, "fire", None, None, into=x) for x in got if self._share(c.ring, x.ring) > 1.2)
                    if not done:
                        self.I.error(f"{c.name} on {F.k}: no place for a door on this landing")
        waiting = [c for c in live if not way(c) and not stair(c)]
        for c in waiting:
            if not c.o.get("to") and (any(way(x) for x in c.joined) or any(c.name in q[:2] for q in F.links)):
                continue
            U = self.uses[c.use]
            kind = c.o.get("door", U.get("door", "door"))
            to = c.o.get("to")
            if to:
                for t in (to,) if isinstance(to, str) else to:
                    if F.cells[t] not in c.joined and not self._way(c, F.cells[t], kind):
                        self.I.error(f"{c.name} on {F.k}: no place for a door to {t}")
                continue
            got = sorted((x for x in live if way(x) and free(c, x) and self._share(c.ring, x.ring) > 1.1), key=lambda x: -self._share(c.ring, x.ring))
            done = 0
            for x in got:
                if self._way(c, x, kind):
                    done += 1
                    break
            if done and c.room.area > 95:                  # a second one, far from the first
                for x in (*got[1:], got[0]):
                    if self._way(c, x, kind, far=6.0):
                        break
            c.o["alone"] = not done and not c.joined and not c.o.get("entered")
        for _ in range(4):                                  # rooms that lie behind another room
            for c in waiting:
                if not c.o.get("alone"):
                    continue
                got = sorted((x for x in live if x is not c and not x.o.get("alone") and not stair(x) and not self.uses[x.use].get("last") and free(c, x) and self._share(c.ring, x.ring) > 1.1), key=lambda x: -x.room.area)
                if any(self._way(c, x, c.o.get("door", self.uses[c.use].get("door", "door"))) for x in got):
                    c.o["alone"] = False

    def _way(self, a, b, kind, at=None, w=None, into=None, far=None, landing=False, **o):
        """A way between two cells where there is room for it on both sides: False when there is none. landing: on the side it does
        not open to it may lead straight on to the free ground before a stair."""
        I, L = self.I, self.look
        A, B = a.room, b.room
        if kind == "all":
            I.opening(A, B, w=None, h=None, frame=None)
            a.joined.add(b)
            b.joined.add(a)
            return True
        w = w or {"fire": 1.0, **DOOR}.get(kind, 0.92)
        h = o.pop("h", {"wide": 2.6, "roller": 2.8, "double": 2.2, "glass": 2.3}.get(kind, 2.08))
        h = min(h, A.y + A.h - max(A.y, B.y) - 0.12, B.y + B.h - max(A.y, B.y) - 0.12)
        swing = w / 2 + 0.05 if kind in ("double", "glass") else w + 0.05
        into = into.room if into else (A if kind in ("door", "double", "steel", "glass") and self.uses[b.use].get("way") else B)
        best = None
        for e1 in range(len(A.ring)):
            p, q, len1, d, n = A.edge(e1)
            for e2 in range(len(B.ring)):
                s, t, len2, g, m = B.edge(e2)
                if d[0] * g[0] + d[1] * g[1] > -0.999 or not -0.01 <= -((s[0] - p[0]) * n[0] + (s[1] - p[1]) * n[1]) <= 0.5:
                    continue
                on = sorted((x[0] - p[0]) * d[0] + (x[1] - p[1]) * d[1] for x in (s, t))
                lo, hi = max(0.0, on[0]) + w / 2 + 0.14, min(len1, on[1]) - w / 2 - 0.14
                if hi < lo:
                    continue
                axis = 0 if abs(d[0]) >= abs(d[1]) else 1
                n_ = max(1, math.ceil((hi - lo) / 0.1))
                for k in range(n_ + 1):
                    x = lo + (hi - lo) * k / n_
                    c = (p[0] + d[0] * x, p[1] + d[1] * x)
                    if at is not None:
                        cost = abs(c[axis] - at)
                    elif kind in ("wide",):
                        cost = abs(x - (lo + hi) / 2)
                    else:                                   # near an end of the wall, but not in the very corner
                        side = (hash_(a.name) + e1) % 2
                        end = min(x - lo, hi - x) + (0.4 if (x - lo < hi - x) == bool(side) else 0.0)
                        cost = abs(end - 0.35)
                    if far and any(math.dist(c, y) < far for y in a.o.get("doors", ())):
                        continue
                    if best is not None and cost >= best[0]:
                        continue
                    if self._blocked(A, e1, x, w, swing if into is A else 0.5, landing and into is not A) or self._blocked(B, e2, (c[0] - s[0]) * g[0] + (c[1] - s[1]) * g[1], w, swing if into is B else 0.5, landing and into is not B):
                        continue
                    best = (cost, c[axis], c)
        if not best:
            return False
        _, x, c = best
        leaf, frame = L["leaf"], L["frame"]
        if kind == "wide":
            I.opening(A, B, at=x, w=w, h=h, frame=frame)
        elif kind == "door":
            I.door(A, B, at=x, w=w, h=h, leaf=leaf, into=into, frame=frame, style=o.get("style", self.uses[a.use].get("style", "flush")), hinge=("left", "right")[hash_(a.name) % 2])
        elif kind == "steel":
            I.door(A, B, at=x, w=w, h=h, leaf="door_steel", into=into, frame=L["frame_steel"], style="flush")
        elif kind == "double":
            I.door(A, B, at=x, w=w, h=h, leaf=leaf, leaves=2, into=into, frame=frame, style=o.get("style", "vision"))
        elif kind == "glass":
            I.door(A, B, at=x, w=w, h=h, leaf=L["leaf_glass"], leaves=2, into=into, frame=frame, style="glass", glazed=1.0)
        elif kind == "fire":
            I.door(A, B, at=x, w=w, h=h, leaf=L["leaf_fire"], into=into, frame=frame, style="vision")
        elif kind == "roller":
            I.opening(A, B, at=x, w=w, h=h, frame="steel_dark")
        a.joined.add(b)
        b.joined.add(a)
        a.o.setdefault("doors", []).append(c)
        b.o.setdefault("doors", []).append(c)
        return True

    def _blocked(self, r, e, t, w, deep, landing=False):
        """Would a way at t on wall e of room r meet another one, a stair or a door's swing? landing: the free ground before a stair is none."""
        p, q, L, d, n = r.edge(e)
        for t0, t1, y0, y1, o in r.openings[e]:
            if t - w / 2 < t1 + 0.2 and t + w / 2 > t0 - 0.2:
                return True
        P = lambda s, k: (p[0] + d[0] * s + n[0] * k, p[1] + d[1] * s + n[1] * k)
        ring = [P(t - w / 2, 0.02), P(t + w / 2, 0.02), P(t + w / 2, deep), P(t - w / 2, deep)]
        for z, y0, y1, what in (*self.I.zones, *self.I.solids):
            if landing and what.startswith("the way to the stair"):
                continue
            if y1 > r.y + 0.1 and y0 < r.y + 1.9 and _checks.overlap(ring, z, 0.02):
                return True
        return False

    def _glimpses(self, F):
        """Windows from rooms on to the corridor beside them."""
        L = self.look
        for c in F.cells.values():
            U = self.uses[c.use]
            g = c.o.get("glimpse", U.get("glimpse"))
            if not c.room or not g:
                continue
            for x in sorted(c.joined, key=lambda x: x.name):
                if not (self.uses[x.use].get("way") or c.o.get("glimpse")) or x.use == "stair":
                    continue
                self._glass(c.room, x.room, g, c.o.get("sill", U.get("sill", 0.95)))

    def _glass(self, A, B, g, sill):
        """Glazed openings wherever A and B have wall in common and no door in it."""
        L = self.look
        for e1 in range(len(A.ring)):
            p, q, len1, d, n = A.edge(e1)
            for e2 in range(len(B.ring)):
                s, t, len2, h, m = B.edge(e2)
                if d[0] * h[0] + d[1] * h[1] > -0.999 or not -0.01 <= -((s[0] - p[0]) * n[0] + (s[1] - p[1]) * n[1]) <= 0.5:
                    continue
                on = sorted((k[0] - p[0]) * d[0] + (k[1] - p[1]) * d[1] for k in (s, t))
                lo, hi = max(0.0, on[0]) + 0.35, min(len1, on[1]) - 0.35
                off = (s[0] - p[0]) * d[0] + (s[1] - p[1]) * d[1]
                y0, top = max(A.y, B.y) + sill, min(max(A.y, B.y) + 2.3, A.y + A.h - 0.25, B.y + B.h - 0.25)
                if top - y0 < 0.6:
                    continue
                taken = sorted([(o[0] - 0.3, o[1] + 0.3) for o in A.openings[e1] if o[3] > y0 - 0.2 and o[2] < top + 0.2] + [(off - o[1] - 0.3, off - o[0] + 0.3) for o in B.openings[e2] if o[3] > y0 - 0.2 and o[2] < top + 0.2])
                spans, a0 = [], lo
                for a, b in taken:
                    if a > a0:
                        spans.append((a0, min(a, hi)))
                    a0 = max(a0, b)
                spans.append((a0, hi))
                for a, b in spans:
                    k = int((b - a) / (g + 0.5)) if b - a > g else 1 if b - a > 1.1 else 0
                    for i in range(min(k, 7)):
                        wide, m_, axis = min(g, b - a), a + (b - a) * (i + 0.5) / k, 0 if abs(d[0]) >= abs(d[1]) else 1
                        try:
                            o = self.I.opening(A, B, at=(p[0] + d[0] * m_, p[1] + d[1] * m_)[axis], w=wide - 0.02, h=top - y0, y=y0, frame=L["glimpse_frame"])
                        except PlanError:
                            continue
                        f, W, z = L["glimpse_frame"], o.w, -o.gap / 2
                        bars = max(1, round(W / 1.0))
                        for j in range(bars + 1):
                            x0 = (W - 0.04) * j / bars
                            o.trim.box(f, x0, o.y0, z - 0.03, x0 + 0.04, o.y1, z + 0.03, "-y+y")
                        for y in (o.y0, o.y1 - 0.04):
                            o.trim.box(f, 0, y, z - 0.03, W, y + 0.04, z + 0.03, "-x+x")
                        o.trim.sheet("glass", (0, o.y0, z), (W, o.y0, z), (W, o.y1, z), (0, o.y1, z))

    # ---- furniture --------------------------------------------------------------------------------------------

    def _furnish(self, c):
        U = self.uses[c.use]
        look = {**self.look, **c.o.get("look", {})}
        u0, v0, u1, v1 = c.room.rect
        D = Room(self.I, c.room, self.b.rng(f"{c.use} {round(u1 - u0)} {round(v1 - v0)} {round(u0)} {round(v0)}"), look, c)
        U["fn"](self, D, c, **c.o.get("with", {}))
        fill(self, D, c)
        gone = D.finish()
        if gone:
            self.I.__dict__.setdefault("gone", []).append((c.room.name, gone))


def hash_(s):
    h = 2166136261
    for x in s.encode():
        h = ((h ^ x) * 16777619) & 0xFFFFFFFF
    return h >> 7
