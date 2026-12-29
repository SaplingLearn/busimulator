"""What the gym's floors are drawn with (gym.py): materials, cells round a circle, glass, rails, curved stairs, courts, water.

Plan: u to the right along the avenue, v into the block, y up from the plaza. An angle is measured in the plan, counter-clockwise from
the right (0: +u, 90: into the block), round the middle of the rotunda C.
"""
import math

from . import _facade, cds
from ._builder import Opening, area, rect_ring
from ._cds_kit import face
from ._materials import M
from ._mesh import Mesh, convex

C = (26.02, 17.56)                                          # the rotunda's middle, as the outside is built
G = 0.08                                                    # m between two cells of one open space

MATERIALS = {
    "gy_white": M((238, 238, 232), "plaster"), "gy_cream": M((232, 224, 200), "plaster"), "gy_grey": M((176, 178, 182), "plaster"), "gy_steelwork": M((236, 233, 218), gloss=0.1),
    "gy_ceiling": M((238, 236, 228), "plaster"), "gy_tiles": M((234, 233, 226), "grid", 0.6), "gy_deck_metal": M((226, 224, 212), "boards", 0.3, 0.05, 0.05), "gy_sky": M((226, 238, 246), glow=1.1, glow_on="day"),
    "gy_lobby": M((196, 186, 166), "tile", 0.45, 0.05, 0.3), "gy_hall": M((186, 180, 166), "tile", 0.3, 0.05, 0.25), "gy_tread": M((74, 68, 62), "terrazzo", 1.0, 0.2, 0.25),
    "gy_blue": M((58, 76, 104), "carpet"), "gy_red": M((140, 74, 62), "carpet"), "gy_tan": M((196, 182, 158), "tile", 0.3, 0.03, 0.2), "gy_black": M((44, 46, 50), "carpet"), "gy_marley": M((40, 42, 45), gloss=0.25),
    "gy_track": M((158, 78, 64), "carpet"), "gy_sport": M((132, 137, 142), gloss=0.12), "gy_maple": M((224, 176, 98), "boards_u", 0.057, 0.06, 0.4), "gy_studio": M((214, 170, 112), "boards_u", 0.057, 0.06, 0.35),
    "gy_line_white": M((244, 244, 238)), "gy_line_black": M((36, 37, 40)), "gy_line_yellow": M((236, 194, 62)), "gy_line_red": M((188, 40, 42)), "gy_line_navy": M((28, 42, 78)), "gy_key": M((164, 58, 52), gloss=0.35),
    "gy_water": M((22, 146, 180), gloss=0.9), "gy_water_deep": M((16, 116, 158), gloss=0.9), "gy_foam": M((178, 226, 232), gloss=0.6), "gy_pool_tile": M((206, 220, 226), "tile", 0.05, 0.05, 0.3), "gy_pool_edge": M((232, 238, 240), "tile", 0.1, 0.03, 0.4),
    "gy_teal": M((112, 170, 172), "tile", 0.2, 0.04, 0.35), "gy_mosaic": M((86, 150, 190), "tile", 0.05, 0.2, 0.4), "gy_wall_tile": M((234, 236, 232), "tile", 0.2, 0.02, 0.35), "gy_locker_floor": M((168, 172, 172), "tile", 0.05, 0.08, 0.2),
    "gy_rock": M((150, 133, 116), "concrete"), "gy_rock_dark": M((122, 108, 95), "concrete"), "gy_pad": M((56, 60, 66), gloss=0.15), "gy_pad_red": M((160, 40, 40), gloss=0.15), "gy_curtain": M((150, 154, 160), "fabric"),
    "gy_velvet": M((122, 26, 32), "fabric"), "gy_cloth": M((30, 30, 33), "fabric"), "gy_ochre": M((214, 190, 128), "plaster"), "gy_seat": M((132, 32, 42), gloss=0.2), "gy_concrete": M((184, 182, 174), "concrete", gloss=0.05),
    "gy_court_wall": M((242, 241, 236), gloss=0.3), "gy_ink": M((52, 56, 62)), "gy_frame": M((222, 223, 219), "metal", gloss=0.3), "gy_navy": M((40, 56, 96), gloss=0.1), "gy_counter": M((226, 222, 212), "terrazzo", 1.0, 0.1, 0.4),
    "gy_hold_red": M((204, 50, 48)), "gy_hold_green": M((66, 146, 82)), "gy_hold_blue": M((56, 104, 176)), "gy_hold_yellow": M((232, 190, 56)), "gy_hold_pink": M((226, 88, 150)), "gy_hold_orange": M((228, 120, 44)),
    "gy_lane": M((10, 62, 100), gloss=0.8), "gy_rubber": M((142, 72, 60), gloss=0.1), "gy_board": M((26, 30, 36), gloss=0.2), "gy_digits": M((255, 176, 60), glow=1.0, glow_on="always"),
    "gy_mirror_wall": M((186, 200, 208), gloss=0.9), "gy_mirror_light": M((214, 226, 232), gloss=0.9), "gy_mirror_blue": M((146, 162, 180), gloss=0.9), "gy_mirror_red": M((178, 164, 164), gloss=0.9),
    "gy_pennant_red": M((184, 34, 42)), "gy_smoothie": M((236, 226, 196), glow=0.5, glow_on="always"),
}
RAIL = ("gy_white", "gy_white", "maple")                    # white balusters, a maple hand rail
Z = lambda p, y: (p[0], y, -p[1])


def P(r, a, c=C):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


def arc(r, a, b, step=10.0, c=C, also=()):
    """Points on a circle from a to b degrees; every whole `step` between them is a corner, so that circles inside one another are parallel."""
    lo, hi = min(a, b), max(a, b)
    ts = {lo, hi} | {k * step for k in range(math.ceil(lo / step), math.floor(hi / step) + 1)} | {t for t in also if lo < t < hi}
    ts = sorted(ts)
    keep = [t for i, t in enumerate(ts) if t in (lo, hi) or min(t - lo, hi - t) > 2.2]
    return [P(r, t, c) for t in (keep if b > a else keep[::-1])]


class House(cds.House):
    def cell(self, name, k, ring, y=None, h=None, floor="gy_hall", wall="gy_cream", ceil="gy_ceiling", lamps="always", skirting=None, **o):
        return super().cell(name, k, ring, y, h, floor, wall, ceil, lamps, skirting, **o)

    def __getitem__(self, name):
        return self.r[name]

    def join(self, a, b, y0, y1, only=None, mat="gy_cream"):
        A, B, out = self.r[a], self.r[b], []
        parts = self.shared(A, B)
        if only:
            parts = [q for q in parts if only(*self._mid(A, q))]
        whole = {q[0]: (q[2] < 0.02, q[3] > A.edge(q[0])[2] - 0.12) for q in parts}
        for e, f, lo, hi in parts:                           # no post where the next piece of a round wall is open as well
            n = len(A.ring)
            before, after = whole.get((e - 1) % n), whole.get((e + 1) % n)
            out.append(self.hole(A, B, e, f, lo, hi, y0, y1, mat, (bool(before and before[1] and lo < 0.12), bool(after and after[0] and whole[e][1]))))
        if not out:
            raise ValueError(f"{a} and {b} do not meet")
        return out

    @staticmethod
    def _mid(r, q):
        p, _, _, d, _ = r.edge(q[0])
        return (p[0] + d[0] * (q[2] + q[3]) / 2, p[1] + d[1] * (q[2] + q[3]) / 2)

    def rail(self, a, b, y, only=None, skip=None, glass=False, off=0.0, h=1.07):
        """A guard rail in room a along everything it shares with room b, floor at y."""
        A, B, m = self.r[a], self.r[b], Mesh()
        for e, f, lo, hi in self.shared(A, B):
            p, _, L, d, n = A.edge(e)
            q = [(p[0] + d[0] * t - n[0] * (G / 2 - off), p[1] + d[1] * t - n[1] * (G / 2 - off)) for t in (lo, hi)]
            c = ((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2)
            if only and not only(*c):
                continue
            for s in [q] if not skip else self._parts(q, skip):
                self.bars(m, *s, y, y, h, glass)
                self.I._fence(*s, y - 0.3, y + h)
        self.I.stair_runs.append((m, (A, B)))

    @staticmethod
    def _parts(q, skip):
        """The line q without its parts between u = skip[0] and skip[1]."""
        (a, b), k = q, 0 if abs(q[1][0] - q[0][0]) > abs(q[1][1] - q[0][1]) else 1
        t = sorted((x - a[k]) / (b[k] - a[k]) for x in skip)
        at = lambda s: (a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s)
        return [(at(s), at(e)) for s, e in ((0, max(0, min(1, t[0]))), (min(1, max(0, t[1])), 1)) if e - s > 0.02]

    def bars(self, m, a, b, ya, yb, h=1.07, glass=False, step=0.16, posts=True):
        """A white rail with upright bars and a wooden hand rail; glass: panes instead of bars."""
        L = math.dist(a, b)
        if L < 0.05:
            return
        Q = lambda t, y: (a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * t + y, -(a[1] + (b[1] - a[1]) * t))
        m.rod("maple", Q(0, h), Q(1, h), 0.032, 6, True)
        if glass:
            m.sheet("glass", Q(0.01, 0.06), Q(0.99, 0.06), Q(0.99, h - 0.05), Q(0.01, h - 0.05))
        else:
            n = max(1, round(L / step))
            w = 0.010
            d = ((b[0] - a[0]) / L * w, (b[1] - a[1]) / L * w)
            for k in range(1, n):                           # flat bars: two faces, seen from both sides
                x, y, z = Q(k / n, 0.05)
                t = Q(k / n, h)[1]
                for s in (1, -1):
                    m.quad("gy_white", (x - d[0] * s, y, z + d[1] * s), (x + d[0] * s, y, z - d[1] * s), (x + d[0] * s, t, z - d[1] * s), (x - d[0] * s, t, z + d[1] * s))
            m.rod("gy_white", Q(0, 0.07), Q(1, 0.07), 0.018, 4)
        if posts:
            for t in (0, 1):
                m.rod("gy_white", Q(t, 0), Q(t, h), 0.026, 6)

    # ---- glass --------------------------------------------------------------------------------------

    def pane(self, o, step=1.5, solid=True, dots=False, notes=None, cross=1.2):
        """Glass in a white frame of level bars, as the outside has it."""
        m, W, z, f = o.trim, o.w, -o.gap / 2, "gy_frame"
        y0, y1 = o.y0, o.y1
        for x0, a, x1, c in ((0, y0, W, y0 + 0.06), (0, y1 - 0.06, W, y1), (0, y0, 0.05, y1), (W - 0.05, y0, W, y1)):
            m.box(f, x0, a, z - 0.03, x1, c, z + 0.03)
        for k in range(1, max(1, round(W / step))):
            x = W * k / max(1, round(W / step))
            m.box(f, x - 0.025, y0 + 0.06, z - 0.03, x + 0.025, y1 - 0.06, z + 0.03, "-y+y")
        n = max(1, round((y1 - y0) / cross))
        for k in range(1, n):
            y = y0 + (y1 - y0) * k / n
            m.box(f, 0.05, y - 0.02, z - 0.028, W - 0.05, y + 0.02, z + 0.028, "-x+x")
        m.sheet("glass", (0.04, y0 + 0.05, z), (W - 0.04, y0 + 0.05, z), (W - 0.04, y1 - 0.05, z), (0.04, y1 - 0.05, z))
        if solid:
            self.I._fence(*[((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(o.pa, o.pb)], y0, y1, 0.03)

    def wall_glass(self, a, b, lo, hi, y0, y1, doors=(), step=1.5, h=2.2, axis=0):
        """A glass wall between a and b, from lo to hi along u (axis 1: along v), with glazed doors [(at, w, leaves), ...] in it.
        y0: its foot, over the floors a parapet."""
        A, B = self.r[a], self.r[b]
        done, h = 0, 2.2
        doors = [(at, 0.85 * n, n) for at, w, n in doors]    # leaves of one size: each other size is a part more in the kit all houses share
        for e, f, s0, s1 in self.shared(A, B):
            p, _, _, d, _ = A.edge(e)
            if abs(d[axis]) < 0.9:
                continue
            t0, t1 = sorted((x - p[axis]) / d[axis] for x in (lo, hi))
            t0, t1 = max(t0, s0 + 0.02), min(t1, s1 - 0.02)
            if t1 - t0 < 0.3:
                continue
            done += 1
            t = t0
            for s, w, n in sorted(((at - p[axis]) / d[axis], w, n) for at, w, n in doors):
                if not t0 + w / 2 < s < t1 - w / 2:
                    continue
                if s - w / 2 - t > 0.2:
                    self.pane(self.hole(A, B, e, f, t, s - w / 2 - 0.05, y0, y1, "gy_frame"), step)
                o = self.cut("door", A, B, e, f, s - w / 2, s + w / 2, y0, y0 + h)
                self.I._case(o, "gy_frame", w=0.05)
                self.I._sill(o, B.o["floor"])
                self.I._leaves(o, "gy_frame", n, "left", False, 1.0, "auto", "glass")
                if y1 - y0 - h > 0.3:
                    self.pane(self.hole(A, B, e, f, s - w / 2, s + w / 2, y0 + h + 0.06, y1, "gy_frame"), 9)
                t = s + w / 2 + 0.05
            if t1 - t > 0.2:
                self.pane(self.hole(A, B, e, f, t, t1, y0, y1, "gy_frame"), step)
        if not done:
            raise ValueError(f"no wall for glass between {a} and {b} at {lo}-{hi}")

    def door(self, a, b, at=None, w=0.95, leaves=1, leaf="door_oak", style="vision", h=2.15, **o):
        w, h = (0.9 if style == "flush" else 0.85 * leaves), 2.2           # sizes the kit has already
        return self.I.door(self.r[a], self.r[b], at=at, w=w, h=h, leaf=leaf, leaves=leaves, frame="gy_frame", style=style, **o)

    def light_from(self, w, y0, y1, bars=1.2, span=None):
        """Facade window w once more, only from y0 to y1: tall panes are shared out among the floors behind them.
        span: only from there to there along the wall, in u or v."""
        self.win += 1
        u, v, wide = w.u, w.v, w.w
        if span:
            wide, c = span[1] - span[0], (span[0] + span[1]) / 2
            u, v = (c, v) if abs(math.cos(math.radians(w.facing))) > 0.7 else (u, c)
        self.b.windows.append(_facade.Window(self.win, u, v, wide, max(y0, w.y0), min(y1, w.y1), w.facing, "glass", w.storey))

        def draw(m, o):
            W, z1 = o.w, -o.gap + 0.14
            z0, z = z1 - 0.05, z1 - 0.025
            for q in ((0, o.y0, 0.045, o.y1), (W - 0.045, o.y0, W, o.y1), (0.045, o.y0, W - 0.045, o.y0 + 0.06), (0.045, o.y1 - 0.05, W - 0.045, o.y1)):
                m.box("gy_frame", q[0], q[1], z0, q[2], q[3], z1)
            for k in range(1, max(1, round(W / 1.7))):
                x = W * k / max(1, round(W / 1.7))
                m.box("gy_frame", x - 0.02, o.y0 + 0.06, z0, x + 0.02, o.y1 - 0.05, z1, "-y+y")
            n = max(1, round((o.y1 - o.y0) / bars))
            for k in range(1, n):
                y = o.y0 + (o.y1 - o.y0) * k / n
                m.box("gy_frame", 0.045, y - 0.02, z0, W - 0.045, y + 0.02, z1, "-x+x")
            m.quad("glass", (0.045, o.y0, z), (W - 0.045, o.y0, z), (W - 0.045, o.y1, z), (0.045, o.y1, z))
        self.I.window(self.win, draw=draw)

    # ---- curved stairs ------------------------------------------------------------------------------

    def curved(self, low, high, c, r0, r1, a0, a1, y0, y1, lands=(), n=None, wide=1.3, rooms=None, foot=None, head=None, walls="gy_white", under=0.26, rails=(True, True)):
        """A stair on a circle round c from angle a0 (its foot, at y0) to a1 (at y1), between the radii r0 and r1. lands: after which
        steps a landing comes, `wide` metres of it. It is walked step by step, so it needs no ramp."""
        low, high = self.r[low], self.r[high]
        n = n or round((y1 - y0) / 0.166)
        mid, s = (r0 + r1) / 2, 1 if a1 > a0 else -1
        land = math.degrees(wide / mid)
        step = (abs(a1 - a0) - land * len(lands)) / n
        rise, m = (y1 - y0) / n, Mesh()
        a, y, pieces = a0, y0, []
        for k in range(n):
            w = step + (land if k in lands else 0)
            pieces.append((a, a + s * w, y, y + rise))
            a, y = a + s * w, y + rise
        for k, (t0, t1, y, t) in enumerate(pieces):
            next_ = pieces[k + 1][3] if k + 1 < n else t
            flat = k in lands
            cut = [t0 + (t1 - t0) * i / (3 if flat else 1) for i in range(4 if flat else 2)]
            g = math.radians(t0)
            back = (s * math.sin(g), 0, s * math.cos(g))        # against the way up, in model space
            p0, p1 = P(r0, t0, c), P(r1, t0, c)
            face(m, "gy_tread", [Z(p0, y), Z(p1, y), Z(p1, t), Z(p0, t)], back)
            low_y = lambda i: max(y0, (y if i == 0 or flat else t) - under)
            for i, (u, v) in enumerate(zip(cut, cut[1:])):
                q = [P(r0, u, c), P(r1, u, c), P(r1, v, c), P(r0, v, c)]
                face(m, "gy_tread", [Z(x, t) for x in q], (0, 1, 0))
                f0, f1 = max(y0, y - under), max(y0, (y if flat and i < len(cut) - 2 else t) - under)
                face(m, walls, [Z(q[0], f0), Z(q[1], f0), Z(q[2], f1), Z(q[3], f1)], (0, -1, 0))
                h = math.radians((u + v) / 2)
                for (x, z), o in (((q[1], q[2]), 1), ((q[0], q[3]), -1)):
                    face(m, walls, [Z(x, f0), Z(z, f1), Z(z, t + 0.06), Z(x, t + 0.06)], (o * math.cos(h), 0, -o * math.sin(h)))
                ring = q if area(q) > 0 else q[::-1]
                self.I.walks.append((ring, t, t, None, "landing"))
                self.I.solids.append((ring, max(y0, y - under), t, "stair"))
                for r, on in ((r0 + 0.04, rails[0]), (r1 - 0.04, rails[1])):
                    if on:
                        x, z = P(r, u, c), P(r, v, c)
                        ya, yb = (t, t) if flat and i < len(cut) - 2 else (t, next_) if k + 1 < n else (t, t)
                        self.bars(m, x, z, ya, yb, 0.98, step=0.17, posts=False)
                        self.I._fence(x, z, y - 0.1, t + 1.0, 0.03)
        for t0, y in ((a0, y0 + rise), (a1, y1)):
            for r in (r0 + 0.04, r1 - 0.04):
                x = P(r, t0, c)
                m.rod("gy_white", Z(x, y - rise), Z(x, y + 1.0), 0.032, 6, True)
        out = lambda t0, d, r=mid: P(r, t0 + s * math.degrees(d / mid), c)
        A, B = foot or out(a0, -0.5), head or out(a1, 0.5)
        self.I.stairs.append((low, high, A, B))
        for q, room in ((A, low), (B, high)):
            self.I.zones.append((rect_ring((q[0] - 0.6, q[1] - 0.6, q[0] + 0.6, q[1] + 0.6)), room.y + 0.02, room.y + 1.9, f"the way to the curved stair in {room.name}"))
        self.I.stair_runs.append((m, rooms or (low, high)))

    # ---- what is painted on floors, water -----------------------------------------------------------

    def paint(self, m, mat, ring, y):
        for c in convex(ring if area(ring) > 0 else ring[::-1]):
            m._fan(mat, [Z(p, y) for p in c])

    def band(self, m, mat, a, b, w, y):
        L = math.dist(a, b)
        n = ((a[1] - b[1]) / L * w / 2, (b[0] - a[0]) / L * w / 2)
        self.paint(m, mat, [(a[0] - n[0], a[1] - n[1]), (b[0] - n[0], b[1] - n[1]), (b[0] + n[0], b[1] + n[1]), (a[0] + n[0], a[1] + n[1])], y)

    def curve(self, m, mat, c, r, a, b, w, y, n=None):
        n = n or max(3, round(abs(b - a) / 15))
        for i in range(n):
            t, u = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            self.paint(m, mat, [P(r - w / 2, t, c), P(r + w / 2, t, c), P(r + w / 2, u, c), P(r - w / 2, u, c)], y)

    def oblong(self, m, mat, u0, v0, u1, v1, w, y):
        for a, b in (((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))):
            self.band(m, mat, a, b, w, y)

    def court(self, r, u0, v0, u1, v1, line, key=None, y=0.012, w=0.05, mid=True):
        """A basketball court with its baskets at the two ends in v."""
        m, y, cu = r.mesh, r.y + y, (u0 + u1) / 2
        self.oblong(m, line, u0, v0, u1, v1, w, y)
        if mid:
            self.band(m, line, (u0, (v0 + v1) / 2), (u1, (v0 + v1) / 2), w, y)
            self.curve(m, line, (cu, (v0 + v1) / 2), 1.8, 0, 360, w, y, 20)
        three = min(6.32, (u1 - u0) / 2 - 0.5)
        for v, s in ((v0, 1), (v1, -1)):
            if key:
                self.paint(m, key, rect_ring((cu - 1.8, min(v, v + s * 5.8), cu + 1.8, max(v, v + s * 5.8))), y - 0.004)
            self.oblong(m, line, cu - 1.8, min(v, v + s * 5.8), cu + 1.8, max(v, v + s * 5.8), w, y)
            self.curve(m, line, (cu, v + s * 5.8), 1.8, 0 if s > 0 else 180, 180 if s > 0 else 360, w, y, 10)
            hoop = v + s * 1.6
            self.curve(m, line, (cu, hoop), three, 0 if s > 0 else 180, 180 if s > 0 else 360, w, y, 18)
            for q in (-three, three):
                self.band(m, line, (cu + q, v), (cu + q, hoop), w, y)

    def words(self, r, wall, at, y, text, h=0.16, w=3.0, mat="gy_ink", off=0.0):
        with self.I.on_wall(self.r[r] if isinstance(r, str) else r, wall, at) as m:
            self.I._letters(m, text, 0, y, off, w, h, 0.012, mat=mat)

    def box(self, r, mat, u0, v0, y0, u1, v1, y1, solid=True, skip=""):
        self.I.item(self.r[r] if isinstance(r, str) else r, (u0, v0, y0, u1, v1, y1), mat, solid, skip)

    def lamps(self, r, us, vs, power=None, part="downlight", rot=0, gap=0.35):
        r = self.r[r] if isinstance(r, str) else r
        for u in us:
            for v in vs:
                if r.holds((u, v)) and self.I._wall_gap(r, (u, v)) > gap and not any(a < u < c and b < v < d for a, b, c, d in r.ceil_voids):
                    self.I.ceil_put(r, part, u, v, rot)
                    if power:
                        self.I.light(r, u, v, r.h - 0.4, power)

    def column(self, r, u, v, q=0.45, y1=None, solid=True):
        """A big round white column with dark joints, as they stand in the rotunda."""
        r = self.r[r] if isinstance(r, str) else r
        m, h = Mesh(), y1 or r.h
        n = 14
        ring = [(u + q * math.cos(2 * math.pi * k / n), v + q * math.sin(2 * math.pi * k / n)) for k in range(n)]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            o = ((a[0] + b[0]) / 2 - u, 0, -((a[1] + b[1]) / 2 - v))
            face(m, "gy_white", [Z(a, r.y), Z(b, r.y), Z(b, r.y + h), Z(a, r.y + h)], o)
            y = 1.35
            while y < h - 0.3:
                k = 1 + 0.012 / q
                A, B = [((p[0] - u) * k + u, (p[1] - v) * k + v) for p in (a, b)]
                face(m, "gy_ink", [Z(A, r.y + y), Z(B, r.y + y), Z(B, r.y + y + 0.025), Z(A, r.y + y + 0.025)], o)
                y += 1.35
        self.I.stair_runs.append((m, (r,)))
        if solid:
            self.I.solid(r, ring, 0, min(h, 2.6))

    # ---- things in a row, steelwork -----------------------------------------------------------------

    def along(self, r, wall, part, w, lo=None, hi=None, end=0.1, y=0.0, off=0.0, most=99, **k):
        """A part as often as it fits along a wall, w metres each, clear of its doors and windows and of the ways to them."""
        r = self.r[r] if isinstance(r, str) else r
        I, n, box = self.I, 0, self.I.kit.parts[part].box_
        for e in range(len(r.ring)):
            a, _, L, d, q = r.edge(e)
            f = {"front": (0, 1), "back": (0, -1), "left": (1, 0), "right": (-1, 0)}[wall]
            if q[0] * f[0] + q[1] * f[1] < 0.95:
                continue
            axis = 0 if abs(d[0]) > 0.5 else 1
            t = end + w / 2
            while t + w / 2 <= L - end + 1e-6 and n < most:
                at = a[axis] + d[axis] * t
                foot, top = r.y + y + box[2], r.y + y + box[3]
                deep = box[5] + off
                p = [(a[0] + d[0] * (t + s) + q[0] * z, a[1] + d[1] * (t + s) + q[1] * z) for s, z in ((-w / 2, off + 0.01), (w / 2, off + 0.01), (w / 2, deep), (-w / 2, deep))]
                free = not any(t - w / 2 < o1 + 0.12 and t + w / 2 > o0 - 0.12 and foot < y1 and top > y0 for o0, o1, y0, y1, _ in r.openings[e])
                free = free and not any(top > y0 and foot < y1 and _hit(p, z) for z, y0, y1, _ in I.zones)
                if free and (lo is None or at - w / 2 >= lo - 1e-6) and (hi is None or at + w / 2 <= hi + 1e-6):
                    I._place(r, part, a[0] + d[0] * t + q[0] * off, a[1] + d[1] * t + q[1] * off, r.y + y, _rot(q), k.get("tint"), k.get("tint2"), False, "wall" if not off else "floor", (e, t) if not off else None)
                    n += 1
                    t += w
                else:
                    t += 0.1
        return n

    def truss(self, m, mat, a, b, y, deep=1.5, bays=8, w=0.10):
        """A lattice girder from a to b, its upper boom at y, in the mesh m (model space)."""
        Q = lambda t, y_: (a[0] + (b[0] - a[0]) * t, y_, -(a[1] + (b[1] - a[1]) * t))
        for q in (y, y - deep):
            m.rod(mat, Q(0, q), Q(1, q), w, 4)
        for i in range(bays):
            u, v = i / bays, (i + 1) / bays
            m.rod(mat, Q(u, y - deep), Q((u + v) / 2, y), w * 0.6, 4)
            m.rod(mat, Q((u + v) / 2, y), Q(v, y - deep), w * 0.6, 4)

    def draw(self, r, *more):
        """A mesh of its own in room r (model space, right-handed)."""
        m = Mesh()
        self.I.stair_runs.append((m, tuple(self.r[x] if isinstance(x, str) else x for x in (r, *more))))
        return m

    def post(self, m, mat, u, v, y0, y1, q=0.03, n=6):
        m.rod(mat, (u, y0, -v), (u, y1, -v), q, n, True)

    def block(self, m, mat, u0, v0, y0, u1, v1, y1, skip=""):
        m.box(mat, u0, y0, -v1, u1, y1, -v0, skip)


def _rot(n):
    return math.degrees(math.atan2(n[0], -n[1])) % 360


def _hit(a, b):
    from ._checks import overlap
    return overlap(a, b, 0.02)
