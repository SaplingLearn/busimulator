"""Furnishing rooms by rule (docs/interiors-kit.md, "Furnish by rule").

    D = Dress(I, room, rng, look)
    bed = D.wall("bed_queen", "mid", tint=...)            against a wall, where it fits
    D.beside(bed, "nightstand", 1)                        next to it, on the same wall
    D.at(sofa, "table_coffee", 0, 0.95)                   in front of another piece
    D.on(table, "flowers")                                on its top
    D.finish()                                            the way through the room stays free

Nothing is placed that make_interiors.py would refuse: a piece goes where it neither meets another one
nor a wall, a door's swing or the way to a door, or it is left out (the call returns None, and so do all
calls that lean on it). finish() takes away the last pieces again until one can walk from every door to
every other. `look` is a dict of colours, see _sets.py.
"""
import math

from . import _checks
from ._builder import area, rot_of, seg_dist

WAY = 0.72                 # m kept free in front of a door
MOST_LIT = 25.0          # m2 that one ceiling lamp of a counted few lights
TOPS = {"fireplace_wood": 1.2, "fireplace_marble": 1.2, "fireplace_cold": 1.2, "table_console": 0.8, "nightstand": 0.58, "table_side": 0.58, "table_coffee": 0.42, "table_coffee_glass": 0.42,
        "dresser": 0.86, "chest_drawers": 1.15, "credenza": 0.72, "tv_bench": 0.48, "bookcase_low": 1.07, "desk_office": 0.74, "desk_writing": 0.76, "desk_dorm": 0.765, "desk_teacher": 0.76,
        "desk_standing": 1.05, "table_dining": 0.75, "table_dining_large": 0.75, "table_round": 0.75, "table_cafe": 0.74, "table_cafe_square": 0.74, "table_canteen": 0.74, "table_conference": 0.75,
        "table_conference_small": 0.75, "table_folding": 0.74, "table_high": 1.06, "kitchen_run": 0.94, "kitchen_run_small": 0.94, "unit_base": 0.94, "unit_drawers": 0.94, "unit_sink": 0.94, "kitchen_island": 0.94,
        "cabinet_file": 1.32, "cabinet_lateral": 1.0, "counter_plain": 1.0, "counter_shop": 0.95, "bar_counter": 1.08, "counter_pastry": 1.25, "table_laundry": 0.9, "trunk": 0.48, "ottoman": 0.43,
        "piano_upright": 1.22, "table_library_plain": 0.76, "table_library": 0.76, "table_prep": 0.9, "workbench": 0.88, "kitchenette": 0.94, "table_display": 0.8, "tv_bench_low": 0.48}
THIN = 0.09                # m: what hangs on a wall and is no deeper is flat; two such things never hang over one another
FLAT = ("rug_runner", "rug_large", "rug_border", "rug_plain", "rug_round", "doormat")


def rot(p, a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return p[0] * c + p[1] * s, p[0] * s - p[1] * c


class Dress:
    def __init__(self, I, r, rng, look):
        self.I, self.r, self.rng, self.look = I, r, rng, look
        if r.o["windows"]:
            I._windows(r)
        self.placed, self.near, self.keep = [], [], []
        self.party = None                                   # "left" or "right": where the chimneys are
        u0, v0, u1, v1 = r.rect
        here = lambda q: min(p[0] for p in q) < u1 and max(p[0] for p in q) > u0 and min(p[1] for p in q) < v1 and max(p[1] for p in q) > v0
        for ring, y0, y1, _ in I.solids:
            if y1 > r.y + 0.05 and y0 < r.y + r.h and here(ring):
                self._block(ring, y0, y1)
        for ring, y0, y1, _ in I.rails_ahead(r):
            self._block(ring, y0, y1)
        for p in I.placed:
            if p["room"] is r and p["how"] != "ceiling":
                self._block(self.foot(p["part"], p["u"], p["v"], p["rot"]), p["y"] + self.box(p["part"])[2], p["y"] + self.box(p["part"])[3])
        self.hung = []                                      # what is flat on the walls: (wall, from, to, y0, y1)
        for p in I.placed:
            if p["room"] is r and p["how"] == "wall":
                self._flat(p["part"], *p["wall"], p["y"])
        for a, b, y0, y1 in I.hand_rails:                   # a hand rail, bit by bit
            for e in range(len(r.ring)):
                q, _, L, d, n = r.edge(e)
                if all(-0.3 < (c[0] - q[0]) * n[0] + (c[1] - q[1]) * n[1] < 0.3 for c in (a, b)):
                    s, t = ((c[0] - q[0]) * d[0] + (c[1] - q[1]) * d[1] for c in (a, b))
                    for k in range(12):
                        f = [(s + (t - s) * i / 12, y0 + (y1 - y0) * i / 12) for i in (k, k + 1)]
                        self.hung.append((e, *sorted((f[0][0], f[1][0])), min(f[0][1], f[1][1]) - 0.05, max(f[0][1], f[1][1]) + 0.05))
        for ring, y0, y1, _ in I.zones:
            if y1 > r.y + 0.05 and y0 < r.y + r.h and here(ring):
                self.keep.append((ring, _bb(ring), y0, y1))
        self.doors, self.windows = [], []
        for e, ops in r.openings.items():
            a, b, L, d, n = r.edge(e)
            for t0, t1, y0, y1, o in ops:
                if o.kind == "window":
                    self.windows.append((e, t0, t1, y0 - r.y, y1 - r.y, o))
                elif y0 < r.y + 0.8 and o.kind != "sign":
                    self.doors.append((e, t0, t1, o))
                    q = lambda t, k: (a[0] + d[0] * t + n[0] * k, a[1] + d[1] * t + n[1] * k)
                    ring = [q(t0, 0), q(t1, 0), q(t1, WAY), q(t0, WAY)]
                    self.keep.append((ring, _bb(ring), r.y, r.y + 2.0))

    # ---- what is where ------------------------------------------------------------------------------

    def box(self, part):
        c = self.I.__dict__.setdefault("_boxes", {})
        if part not in c:
            p = self.I.kit.get(part)
            c[part] = tuple((min if i % 2 == 0 else max)([p.box_[i]] + [s[i] for s in p.solids]) for i in range(6))
        return c[part]

    def foot(self, part, u, v, a, grow=0.0):
        x0, x1, _, _, z0, z1 = self.box(part)
        x0, x1, z0, z1 = x0 - grow, x1 + grow, z0 - grow, z1 + grow
        return [(u + p[0], v + p[1]) for p in (rot(q, a) for q in ((x0, z1), (x1, z1), (x1, z0), (x0, z0)))]

    def _block(self, ring, y0, y1, who=None):
        self.near.append((ring, _bb(ring), y0, y1, who))

    def free(self, ring, y0, y1, keep=True, ways=True):
        """Nothing stands in this prism (heights above the pavement), and it is inside the room."""
        r, bb = self.r, _bb(ring)
        if y1 > r.y + r.h + 0.01:
            return False
        for i, p in enumerate(ring):
            q = ring[i - 1]
            if not r.holds(p) or not r.holds(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)):
                return False
        for ring2, b2, q0, q1, *_ in (*self.near, *(self.keep if keep else ())):
            if y0 < q1 - 0.02 and y1 > q0 + 0.02 and bb[0] < b2[2] and bb[2] > b2[0] and bb[1] < b2[3] and bb[3] > b2[1] and _checks.overlap(ring, ring2, 0.02):
                return False
        return True

    def _flat(self, part, e, t, y):
        x0, x1, h0, h1, z0, z1 = self.box(part)
        if z1 - z0 < THIN:
            self.hung.append((e, t - x1, t - x0, y + h0, y + h1))       # a part's x runs against the wall's own direction

    def _put(self, part, u, v, a, y, how, wall, tint, tint2, block=True):
        p = self.I._place(self.r, part, u, v, y, a, self._c(tint), self._c(tint2), False, how, wall)
        self.placed.append(p)
        if block and how != "ceiling":
            b = self.box(part)
            self._block(self.foot(part, u, v, a), y + b[2], y + b[3], p)
        return p

    def _c(self, c):
        """A colour: "#rrggbb", or the name of one in the look."""
        return self.look.get(c, c) if isinstance(c, str) and not c.startswith("#") else c

    def side(self, name):
        """The numbers of the walls on one side: left, right, front, back."""
        w = {"front": (0, 1), "back": (0, -1), "left": (1, 0), "right": (-1, 0)}[name]
        return [e for e in range(len(self.r.ring)) if (lambda n: n[0] * w[0] + n[1] * w[1] > 0.75)(self.r.edge(e)[4]) and self.r.edge(e)[2] > 0.8]

    # ---- against a wall -------------------------------------------------------------------------------

    def walls(self, part=None, far=None, blank=False, not_=()):
        """The room's walls, best first: the one with the most free length; far: opposite of that wall or placement first."""
        out = []
        for e in range(len(self.r.ring)):
            L, n = self.r.edge(e)[2], self.r.edge(e)[4]
            if L < 0.5 or e in not_:
                continue
            taken = sum(t1 - t0 + 0.2 for k, t0, t1, _ in self.doors if k == e) + sum(t1 - t0 for k, t0, t1, *_ in self.windows if k == e) * (2.0 if blank else 0.7)
            s = L - taken
            if far is not None:
                m = self.r.edge(far)[4] if isinstance(far, int) else rot((0, 1), far["rot"])
                s += 6.0 * (-(n[0] * m[0] + n[1] * m[1]) > 0.8)
            out.append((-s, e))
        return [e for _, e in sorted(out)]

    def wall(self, part, where="mid", walls=None, turn=0, y=0.0, front=0.45, gap=0.0, tint=None, tint2=None, edge=0.0, step=0.12, block=True, over=True, blank=False):
        """A piece with its back (or, turned by 90, its side) to a wall. where: "mid", "corner", "end" (either
        end of the wall first), "any", or a distance along the wall. front: metres that stay free before it.
        over=False: not even above something low."""
        r, I = self.r, self.I
        x0, x1, h0, h1, z0, z1 = self.box(part)
        hung = I.kit.get(part).mount == "wall"
        if not y and h0 < -0.05:                            # made to hang from a height, and none was named: not under the floor
            y = 1.5 if hung else min(r.h, 2.95)
        flat = hung and not turn and z1 - z0 < THIN
        walls = self.walls(part, blank=blank) if walls is None else [walls] if isinstance(walls, int) else walls
        dado = r.o["dado"][1] if r.o["dado"] else 0
        if hung and z1 - z0 < 0.08 and h0 > 0.4 and h0 + y - 0.03 < dado < h1 + y:
            y = dado + 0.06 - h0                            # a flat thing hangs clear of the cap of the panelling
        lo, hi = r.y + y + max(h0, 0.02), r.y + y + h1
        if hi > r.y + r.h:
            return None
        for e in walls:
            a, b, L, d, n = r.edge(e)
            ang = rot_of(n) + turn
            pts = [rot(q, ang) for q in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]
            along = [p[0] * d[0] + p[1] * d[1] for p in pts]
            deep = [p[0] * n[0] + p[1] * n[1] for p in pts]
            back = -min(deep) + (0.0 if hung and not turn else 0.02) + gap
            t0, t1 = -min(along) + 0.02 + edge, L - max(along) - 0.02 - edge
            if t1 < t0:
                continue
            k = max(1, math.ceil((t1 - t0) / step))
            ts = [t0 + (t1 - t0) * i / k for i in range(k + 1)]
            if where == "mid":
                ts.sort(key=lambda t: abs(t - (t0 + t1) / 2))
            elif where in ("corner", "end"):
                ts.sort(key=lambda t: min(t - t0, t1 - t))
                if where == "end" and self.rng.random() < 0.5:
                    ts.sort(key=lambda t: t1 - t)
            elif where == "any":
                self.rng.shuffle(ts)
            else:
                ts.sort(key=lambda t: abs(t - where))
                ts = ts[:4]
            for t in ts:
                s0, s1 = t + min(along), t + max(along)
                if any(k == e and s0 < q1 + 0.13 and s1 > q0 - 0.13 and lo < o.y1 + 0.12 for k, q0, q1, o in self.doors):
                    continue
                if any(k == e and s0 < q1 + 0.04 and s1 > q0 - 0.04 and lo < r.y + w1 + 0.1 and hi > r.y + w0 - 0.12 for k, q0, q1, w0, w1, _ in self.windows):
                    continue
                if flat and any(k == e and s0 < q1 + 0.06 and s1 > q0 - 0.06 and lo < w1 + 0.03 and hi > w0 - 0.03 for k, q0, q1, w0, w1 in self.hung):
                    continue
                u, v = a[0] + d[0] * t + n[0] * back, a[1] + d[1] * t + n[1] * back
                ring = self.foot(part, u, v, ang)
                if flat and h1 - h0 > 0.3 and not self.free([(p[0] + n[0] * k, p[1] + n[1] * k) for p, k in ((ring[2], 0), (ring[3], 0), (ring[3], 0.07), (ring[2], 0.07))], lo, hi, keep=False):
                    continue                                # half behind a bookcase
                if not self.free(ring, r.y + 0.02 if not over else lo, hi, keep=lo < r.y + 1.9):
                    continue
                if front and h0 < 0.5:
                    q = lambda s, k: (a[0] + d[0] * s + n[0] * k, a[1] + d[1] * s + n[1] * k)
                    f = back + max(deep)
                    if not self.free([q(s0 + 0.05, f), q(s1 - 0.05, f), q(s1 - 0.05, f + front), q(s0 + 0.05, f + front)], r.y + 0.1, r.y + min(1.2, h1), keep=False):
                        continue
                p = self._put(part, u, v, ang, r.y + y, "wall" if hung and not turn else "floor", (e, t) if hung and not turn else None, tint, tint2, block)
                p["behind"] = e, t
                if flat:
                    self._flat(part, e, t, r.y + y)
                return p
        return None

    def beside(self, p, part, side, gap=0.04, front=0.0, **k):
        """Next to a piece that stands against a wall: side 1 to its right (as one looks out from the wall), -1 to its left."""
        if not p:
            return None
        a, b = self.box(p["part"]), self.box(part)
        x = a[1] - b[0] + gap if side > 0 else a[0] - b[1] - gap
        return self.at(p, part, x, a[4] - b[4], **k)

    # ---- anywhere ------------------------------------------------------------------------------------

    def spot(self, part, u, v, a=0.0, y=0.0, tint=None, tint2=None, keep=True, force=False):
        b = self.box(part)
        flat = part in FLAT
        ring = self.foot(part, u, v, a, 0.0 if flat else -0.005)
        if not force and not (all(self.r.holds(p) for p in ring) if flat else self.free(ring, self.r.y + y + max(b[2], 0.02), self.r.y + y + b[3], keep)):
            return None
        if flat and any(p[0] < w[1][2] and p[2] > w[1][0] and p[1] < w[1][3] and p[3] > w[1][1] and w[3] > self.r.y + 0.1 and w[4] is None for p in [_bb(ring)] for w in self.near):
            return None                                     # not under a stair
        return self._put(part, u, v, a, self.r.y + y, "floor", None, tint, tint2, not flat)

    def at(self, p, part, dx, dz, turn=0, **k):
        """Placed as seen from another piece: dx to its right as it looks, dz in front of it, turned by turn."""
        if not p:
            return None
        du, dv = rot((dx, dz), p["rot"])
        return self.spot(part, p["u"] + du, p["v"] + dv, p["rot"] + turn, **k)

    def on(self, p, part, dx=0.0, dz=0.0, turn=0, top=None, tint=None, tint2=None):
        """On top of a piece."""
        if not p:
            return None
        du, dv = rot((dx, dz), p["rot"])
        top = TOPS.get(p["part"]) if top is None else top
        if top is None:
            return None
        return self._put(part, p["u"] + du, p["v"] + dv, p["rot"] + turn, p["y"] + top, "floor", None, tint, tint2, False)

    def middle(self, w, d, a=(0, 90), margin=0.0, near=None, step=0.15):
        """(u, v, rot) of the free place for a thing of w x d nearest the middle of the room (or a point)."""
        u0, v0, u1, v1 = self.r.rect
        c = near or ((u0 + u1) / 2, (v0 + v1) / 2)
        best = None
        for ang in a:
            W, H = (w, d) if ang % 180 == 0 else (d, w)
            W, H = W / 2 + margin, H / 2 + margin
            nu, nv = int((u1 - u0 - 2 * W) / step), int((v1 - v0 - 2 * H) / step)
            if nu < 0 or nv < 0:
                continue
            for i in range(nu + 1):
                for j in range(nv + 1):
                    u, v = u0 + W + (u1 - u0 - 2 * W) * i / max(1, nu), v0 + H + (v1 - v0 - 2 * H) * j / max(1, nv)
                    k = math.dist((u, v), c)
                    if (best is None or k < best[0] - 1e-6) and self.free([(u - W + 0.02, v - H + 0.02), (u + W - 0.02, v - H + 0.02), (u + W - 0.02, v + H - 0.02), (u - W + 0.02, v + H - 0.02)], self.r.y + 0.05, self.r.y + 1.0):
                        best = (k, u, v, ang)
        return best and best[1:]

    def hole(self, not_=(), step=0.3, h=1.0):
        """The middle and radius of the largest circle of bare floor: clear of walls, furniture, doors' ways. not_: [(u, v, r)] left out."""
        r = self.r
        u0, v0, u1, v1 = r.rect
        walls = [r.edge(e)[:2] for e in range(len(r.ring))]
        near = [b for _, b, y0, y1, *_ in self.near if y0 < r.y + h and y1 > r.y + 0.05]
        best = (0.0, 0.0, 0.0)
        for i in range(1, int((u1 - u0) / step)):
            for j in range(1, int((v1 - v0) / step)):
                q = u0 + step * i, v0 + step * j
                d = min(min(q[0] - u0, u1 - q[0], q[1] - v0, v1 - q[1]) + 0.3, 6.0)
                if d <= best[2] or any(math.dist(q, n[:2]) < n[2] for n in not_) or not r.holds(q):
                    continue
                for b in near:
                    d = min(d, math.hypot(max(b[0] - q[0], 0, q[0] - b[2]), max(b[1] - q[1], 0, q[1] - b[3])))
                    if d <= best[2]:
                        break
                else:
                    d = min(d, min(seg_dist(q, *w) + 0.3 for w in walls))      # (furniture may stand nearer to a wall than to other furniture)
                    if d > best[2]:
                        best = (*q, d)
        return best

    def fill(self, put, least=1.8, most=8):
        """put(k, near) sets up group k near a point and says whether it did: in the largest bare place first, until none is left with
        a radius of `least`, or `most` groups stand. What would stand in somebody's way is taken away again."""
        clear = lambda: (lambda w: None not in w and len(set(w)) <= 1)(self._ways())
        if not clear():
            return 0
        tried, n = [], 0
        for _ in range(most * 2):
            u, v, q = self.hole(tried)
            if q < least or n >= most:
                break
            had = len(self.placed)
            ok = put(n, (u, v))
            if ok and not clear():
                for p in self.placed[had:][::-1]:
                    self.drop(p)
                ok = False
            n += bool(ok)
            tried.append((u, v, 1.0 if ok else 1.4))
        return n

    # ---- light, walls, windows ---------------------------------------------------------------------------

    def lamp(self, part, n=None, spacing=3.2, tint="metal", drop=0.0):
        """Ceiling lamps: one in the middle, or a row where the room is long; never under a stair's hole. A number of lamps is
        meant for a room of the usual size: a much larger one gets rows of them. And where the room is not a rectangle, most of a
        grid over its outline may miss it, so whatever then lies far from every lamp gets one of its own."""
        r = self.r
        if n is not None and abs(area(r.ring)) > MOST_LIT * n:
            n, spacing = None, max(spacing, 4.4)
        if r.h - drop + self.box(part)[2] < 2.0 and part != "flush_dome":
            return self.lamp("flush_dome", n, spacing, tint)
        u0, v0, u1, v1 = r.rect
        W, H = u1 - u0, v1 - v0
        nu, nv = (max(1, round(W / spacing)), max(1, round(H / spacing))) if n is None else (n, 1) if W > H else (1, n)
        out = []
        for i in range(nu):
            for j in range(nv):
                u, v = u0 + W * (i + 0.5) / nu, v0 + H * (j + 0.5) / nv
                bad = lambda u, v: any(a - 0.35 < u < c + 0.35 and x - 0.35 < v < y + 0.35 for a, x, c, y in r.ceil_voids) or not r.holds((u, v)) or min(seg_dist((u, v), *r.edge(e)[:2]) for e in range(len(r.ring))) < 0.35
                if bad(u, v):
                    c = [(math.dist((u, v), q), q) for q in ((u0 + 0.4 + (W - 0.8) * s / 14, v0 + 0.4 + (H - 0.8) * t / 14) for s in range(15) for t in range(15)) if not bad(*q)]
                    if not c or n is None and nu * nv > 1 and (out or (i, j) != (nu - 1, nv - 1)):
                        continue
                    u, v = min(c)[1]
                out.append(self.I._place(r, part, u, v, r.y + r.h - drop, 0, self._c(tint) if self.I.kit.get(part).tints else None, None, False, "ceiling"))
        if n is None and len(out) < nu * nv:
            spots = [q for q in ((u0 + 0.5 + (W - 1.0) * s / 40, v0 + 0.5 + (H - 1.0) * t / 40) for s in range(41) for t in range(41)) if not bad(*q)]
            far = lambda q: min((math.dist(q, (p["u"], p["v"])) for p in out), default=99.0)
            while spots and len(out) < nu * nv:
                q = max(spots, key=far)
                if far(q) < spacing:
                    break
                near = [s for s in spots if math.dist(s, q) < spacing / 2]    # (not in the far corner itself)
                u, v = sum(s[0] for s in near) / len(near), sum(s[1] for s in near) / len(near)
                if bad(u, v):
                    u, v = q
                out.append(self.I._place(r, part, u, v, r.y + r.h - drop, 0, self._c(tint) if self.I.kit.get(part).tints else None, None, False, "ceiling"))
        return out

    def pictures(self, n, parts=("picture_landscape", "picture_portrait", "picture_abstract", "picture_set"), walls=None, y=0.0):
        out = []
        for _ in range(n):
            part = self.rng.choice(parts)
            ws = list(walls) if walls is not None else [e for e in self.walls(blank=True)]
            self.rng.shuffle(ws)
            out.append(self.wall(part, self.rng.choice(("mid", "any")), ws, y=y, front=0, tint="frame", step=0.3))
        return out

    def switches(self):
        """A switch beside the first door on its handle's side, sockets low on two walls."""
        for e, t0, t1, o in self.doors[:1]:
            for t in (t1 + 0.22, t0 - 0.22):
                if self.wall("switch", t, e, front=0, step=0.02):
                    break
        for e in self.walls()[:2]:
            self.wall("socket", "any", e, front=0, step=0.4, block=False)

    def radiators(self, part="radiator_column", tint="radiator"):
        for e, t0, t1, y0, y1, o in self.windows:
            if y0 > 0.74 and o.w > 0.35:
                self.wall(part, (t0 + t1) / 2 - 0.05, e, front=0, tint=tint, step=0.05) or self.wall("radiator_column_small", (t0 + t1) / 2 - 0.05, e, front=0, tint=tint, step=0.04)

    def curtains(self, style, cloth="curtain", rod="brass"):
        """Made to measure for every window of the room: long, short, sheer, roller, slats, cafe, or none."""
        r = self.r
        for e, t0, t1, y0, y1, o in self.windows:
            if style in (None, "none") or o.w < 0.3:
                continue
            m, W, c = o.trim, o.w, self._c(cloth)
            mat = c + "/fabric" if c.startswith("#") else c
            Y0, Y1 = o.y0, o.y1
            L = r.edge(e)[2]
            right, left = max(0.0, t0 - 0.01), max(0.0, L - t1 - 0.01)               # free wall beside it, as one looks at it
            if style in ("roller", "slats", "cafe") or max(right, left) < 0.12:
                z = -min(0.07, o.gap * 0.35)
                if style == "slats":
                    k = self.rng.choice((0.25, 0.45, 1.0))
                    n = max(3, int((Y1 - Y0) * k / 0.09))
                    m.box(mat, 0.05, Y1 - 0.06, z - 0.02, W - 0.05, Y1 - 0.01, z + 0.02)
                    for i in range(n):
                        y = Y1 - 0.09 - (Y1 - Y0 - 0.1) * k * i / n
                        m.quad(mat, (0.05, y - 0.02, z + 0.018), (W - 0.05, y - 0.02, z + 0.018), (W - 0.05, y + 0.016, z - 0.016), (0.05, y + 0.016, z - 0.016))
                elif style == "cafe":
                    y = Y0 + (Y1 - Y0) * 0.52
                    m.rod(rod, (0.02, y, z), (W - 0.02, y, z), 0.008, 5)
                    self._folds(m, "linen", 0.03, W - 0.03, Y0 + 0.02, y, z, 9)
                else:
                    y = Y1 - (Y1 - Y0) * self.rng.choice((0.18, 0.3, 0.3, 0.5))
                    m.box("linen" if style != "roller" else mat, 0.04, y, z - 0.004, W - 0.04, Y1 - 0.01, z + 0.004)
                    m.box(mat, 0.04, y - 0.02, z - 0.01, W - 0.04, y, z + 0.01)
                continue
            low = r.y + 0.02 if style == "long" else Y0 - 0.12
            top = min(Y1 + 0.16, r.y + r.h - 0.04)
            side = lambda k: min(0.27, k)
            a, b = -side(left), W + side(right)
            for x0, x1 in ((a, a + 0.32), (b - 0.32, b)):
                if x1 - x0 < 0.1:
                    continue
                q = [(t1 - x, k) for x in (x0, x1) for k in (0.0, 0.12)]
                ed = r.edge(e)
                ring = [(ed[0][0] + ed[3][0] * t + ed[4][0] * k, ed[0][1] + ed[3][1] * t + ed[4][1] * k) for t, k in (q[0], q[2], q[3], q[1])]
                lowest = low
                if style == "long" and not self.free(ring, r.y + 0.05, top, keep=False):
                    lowest = Y0 - 0.12                    # something stands there: only to the sill
                self._folds(m, mat, x0, x1, lowest, top, 0.07, 5)
                self._block(ring, lowest, top)
            m.rod(rod, (a - 0.05, top, 0.07), (b + 0.05, top, 0.07), 0.012, 6, True)

    def _folds(self, m, mat, x0, x1, y0, y1, z, n):
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            za, zb = (z + 0.028, z - 0.028) if i % 2 == 0 else (z - 0.028, z + 0.028)
            m.quad(mat, (a, y0, za), (b, y0, zb), (b, y1, zb), (a, y1, za), (0.82, 0.92, 1.0, 0.9) if i % 2 else (1.0, 0.84, 0.86, 1.0))

    # ---- the way through --------------------------------------------------------------------------------

    def drop(self, p):
        """Take a piece away again."""
        self.I.placed.remove(p)
        self.placed.remove(p)
        self.near = [q for q in self.near if q[4] is not p]

    def _ways(self):
        """Pieces of standing room at the doors and stairs of the room: all the same number, or somebody is stuck."""
        r, I = self.r, self.I
        solids = [(q, y0, y1) for q, y0, y1, _ in (*I.solids, *I.rails_ahead(r))]
        for p in I.placed:
            if p["room"] is r and p["how"] != "ceiling":
                solids += _checks.footprints(I.kit, p)
        g, u0, v0, comp, cells = _checks._standing(r, _checks.boxed(solids), I.walks)

        def spot(p, y, reach=0.7):
            best = None
            n = int(reach / g) + 1
            ci, cj = int((p[0] - u0) / g), int((p[1] - v0) / g)
            for i in range(ci - n, ci + n + 1):
                for j in range(cj - n, cj + n + 1):
                    for h in cells.get((i, j), ()):
                        k = math.dist((u0 + g * (i + 0.5), v0 + g * (j + 0.5)), p) + abs(h - y) * 0.5
                        if k < reach and abs(h - y) < _checks.CLIMB and (best is None or k < best[0]):
                            best = (k, comp[i, j, h])
            return best and best[1]
        out = []
        for e, t0, t1, o in self.doors:
            if o.kind != "shut" and o.y1 - o.y0 > 1.75:
                a, b, L, d, n = r.edge(e)
                t = (t0 + t1) / 2
                out.append(spot((a[0] + d[0] * t + n[0] * 0.35, a[1] + d[1] * t + n[1] * 0.35), o.y0))
        for low, high, p, q in I.stairs:
            if low is r:
                out.append(spot(p, low.y, 0.55))
            if high is r:
                out.append(spot(q, high.y, 0.55))
        return out

    def ceiling(self):
        """What hangs from the ceiling, tidied: a hood that hangs in another goes, and a lamp that hangs in an air duct moves beside it."""
        I, r = self.I, self.r
        up = [p for p in I.placed if p["room"] is r and p["how"] == "ceiling"]

        def lap(p, q, by=(0.0, 0.0)):                       # how far p, moved by (du, dv), reaches into q
            a, b = self.box(p["part"]), self.box(q["part"])
            if min(p["y"] + a[3], q["y"] + b[3]) - max(p["y"] + a[2], q["y"] + b[2]) < 0.02:
                return 0.0
            f, g = self.foot(p["part"], p["u"] + by[0], p["v"] + by[1], p["rot"]), self.foot(q["part"], q["u"], q["v"], q["rot"])
            out = 9.0
            for t in (math.radians(p["rot"]), math.radians(p["rot"] + 90), math.radians(q["rot"]), math.radians(q["rot"] + 90)):
                n = math.cos(t), math.sin(t)
                x, y = [c[0] * n[0] + c[1] * n[1] for c in f], [c[0] * n[0] + c[1] * n[1] for c in g]
                out = min(out, min(max(x), max(y)) - max(min(x), min(y)))
            return max(0.0, out)
        hoods = []
        for p in [p for p in up if "hood" in p["part"]]:
            if any(lap(p, q) > 0.3 for q in hoods):
                I.placed.remove(p)
                up.remove(p)
            else:
                hoods.append(p)
        ducts = [p for p in up if "duct" in p["part"]]
        for p in up:
            if "duct" in p["part"] or "hood" in p["part"] or not any(lap(p, d) > 0.02 for d in ducts):
                continue
            rest = [q for q in up if q is not p]
            for k in range(1, 15):                          # the nearest place beside it, to either side
                for a, s in ((a, s) for a in (0, 90) for s in (1, -1)):
                    t = math.radians(a)
                    d = 0.1 * k * s * math.cos(t), 0.1 * k * s * math.sin(t)
                    if all(r.holds(c) for c in self.foot(p["part"], p["u"] + d[0], p["v"] + d[1], p["rot"])) and not any(lap(p, q, d) > 0.0 for q in rest):
                        p["u"], p["v"] = p["u"] + d[0], p["v"] + d[1]
                        break
                else:
                    continue
                break

    def finish(self):
        """Call it last: while a door cannot be reached from another, the last solid piece goes."""
        self.ceiling()
        solid = [p for p in self.placed if self.I.kit.get(p["part"]).solids and p["how"] != "ceiling"]
        gone = []
        while solid:
            w = self._ways()
            if None not in w and len(set(w)) <= 1:
                break
            p = solid.pop()
            gone.append(p["part"])
            for q in [q for q in self.placed if q is not p and q["how"] == "floor" and q["y"] > p["y"] + 0.3 and math.dist((q["u"], q["v"]), (p["u"], p["v"])) < 1.0]:
                self.drop(q)
            self.drop(p)
        return gone


def _bb(ring):
    us, vs = [p[0] for p in ring], [p[1] for p in ring]
    return min(us), min(vs), max(us), max(vs)
