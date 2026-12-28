"""The bowl of the arena: ice, boards, benches, rows, aisles, the ways in, suites, roof. Places: _arena_plan.py."""
import math

from ._arena_kit import CHUNK, RED, WHITE, DARK, arch
from ._arena_plan import AISLE, BENCH, BOX, CUTS, DEEP, FIRST, HALL, ICE, LOW, RINK, RISE, ROUND, ROWS, SEAT, TOP, TRUSS_FOOT, UP, VOMITORIES, blocks, pieces, tread
from ._builder import rot_of
from ._cds_kit import face

PASS, BACK = 0.12, 3.0                                    # the ways through and the suites lie between these, outside the last row
MOUTH = 1.7                                               # width of a way through
HEAD = ICE + 2.45                                         # the ceiling of the ways in at the height of the ice
LANE = 1.5                                                # half the width of those


def put(r, mat, pts, out):
    """A flat piece of the room's own: pts (u, v, height over the pavement), seen from the side out = (du, dv, dy) points to."""
    face_in(r.trim, mat, pts, out)


def face_in(m, mat, pts, out):
    face(m, mat, [(u, y, -v) for u, v, y in pts], (out[0], out[2], -out[1]))


def slab(r, mat, a, b, y0, y1, th, top=None):
    """An upright board from a to b on the plan, th thick towards its left, all sides but the foot."""
    L = math.dist(a, b)
    d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    n = (-d[1], d[0])
    c, e = (b[0] + n[0] * th, b[1] + n[1] * th), (a[0] + n[0] * th, a[1] + n[1] * th)
    for p, q, o in ((a, b, (-n[0], -n[1])), (c, e, n), (b, c, d), (e, a, (-d[0], -d[1]))):
        put(r, mat, [(*p, y0), (*q, y0), (*q, y1), (*p, y1)], (*o, 0))
    put(r, top or mat, [(*a, y1), (*b, y1), (*c, y1), (*e, y1)], (0, 0, 1))
    return [a, b, c, e]


def solid(I, ring, y0, y1, what="wall"):
    from ._builder import area
    I.solids.append((ring if area(ring) > 0 else ring[::-1], y0, y1, what))


class BowlRoom:
    def __init__(self, I, b, B):
        self.I, self.b, self.B = I, b, B
        self.r = I.room("arena bowl", -1, poly=B.ring(0.0), y=ICE, h=TOP - ICE, floor_mat="concrete", wall_mat="arena_wall_up", ceil_mat="arena_black", skirting=None, lamps="always", windows=False, use="arena")
        self.taken = 0
        self.rows()
        self.aisles()
        self.ways_below()
        self.ice()
        self.boards()
        self.benches()
        self.roof()

    # ---- the stands

    def rows(self):
        B, I, r = self.B, self.I, self.r
        for i in range(16):
            n = B.out(i)
            for k in range(-1, ROWS):
                o0, o1 = (k - ROWS) * DEEP, (k + 1 - ROWS) * DEEP
                y, low = (tread(k), tread(k - 1)) if k >= 0 else (ICE, ICE)
                for p, q in pieces(B, i, k):
                    a, z = B.quad(i, p, q, o0, o1, 0.0)[:2]
                    c, d = B.quad(i, p, q, o0, o1, 0.0)[2:]
                    if k >= 0:
                        # the tread, in pieces of about 6 m: the light is worked out at the corners
                        L = math.dist(z, c)
                        m = max(1, round(L / 6))
                        mix = lambda s, e, t: (s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t)
                        for j in range(m):
                            f, g = j / m, (j + 1) / m
                            put(r, "arena_tread", [(*mix(a, d, f), y), (*mix(a, d, g), y), (*mix(z, c, g), y), (*mix(z, c, f), y)], (0, 0, 1))
                            foot = low if k and (p, q) in pieces(B, i, k - 1) or k == 0 else None
                            if foot is not None:
                                put(r, "arena_riser", [(*mix(a, d, f), foot), (*mix(a, d, g), foot), (*mix(a, d, g), y), (*mix(a, d, f), y)], (-n[0], -n[1], 0))
                        if foot is None:                   # over what is cut out: the wall behind it goes down to the ice's level
                            self.behind(i, k, p, q, a, d, y)
                        I.walks.append(([a, d, c, z], y, y, None, "platform"))
                        for e, f, x in ((a, z, p), (d, c, q)):        # the ends beside what is cut out
                            if x is not None:
                                t = B.at(i, x + (0.3 if e is a else -0.3), o0)
                                put(r, "arena_riser", [(*e, ICE), (*f, ICE), (*f, y), (*e, y)], (e[0] - t[0], e[1] - t[1], 0))
                for x, count in blocks(B, i, k):
                    self.taken += count
                    turn = B.look(i)
                    while count > 0:
                        m = min(CHUNK, count) if count != CHUNK + 1 else CHUNK - 2
                        u, v = B.at(i, x + (m - 1) * SEAT / 2, o1 - 0.005)
                        I.put(r, f"arena_seats_{m}", u, v, turn, y=y - r.y, loose=True)
                        x, count = x + m * SEAT, count - m

    def behind(self, i, k, p, q, a, d, y):
        """The wall under the first row over a cut: behind a bench, or over and beside a way in at the ice's height."""
        B, I, r = self.B, self.I, self.r
        n, o = B.out(i), (k - ROWS) * DEEP
        inn = (-n[0], -n[1], 0)
        if i in VOMITORIES:
            m = B.mid(i)
            e, f = B.at(i, m - LANE, o), B.at(i, m + LANE, o)
            for s, t, y0 in ((a, e, ICE), (e, f, HEAD), (f, d, ICE)):
                put(r, "arena_wall", [(*s, y0), (*t, y0), (*t, y), (*s, y)], inn)
        else:
            cuts = [c for c in ((CUTS[i],) if i in CUTS else ()) + BOX.get(i, ())]
            lo = tread(k - 1)
            put(r, "arena_riser", [(*a, lo), (*d, lo), (*d, y), (*a, y)], inn)
            for x0, x1, rows in cuts:
                s, t = B.at(i, x0, o), B.at(i, x1, o)
                put(r, "arena_wall", [(*s, ICE), (*t, ICE), (*t, lo), (*s, lo)], (-n[0], -n[1], 0))

    def aisles(self):
        B, I, r = self.B, self.I, self.r
        for i, x in B.aisles():
            first = LOW if i in VOMITORIES else 0
            w = AISLE / 2
            turn = B.look(i)
            for k in range(first, ROWS):                   # a half step before every riser
                if k == first and first:
                    continue
                o = (k - ROWS) * DEEP
                I.put(r, "arena_step", *B.at(i, x, o), turn, y=(tread(k - 1) if k else ICE) - r.y, loose=True)
            o0, o1 = (first - ROWS + 0.5) * DEEP, -0.45 * DEEP
            q = [B.at(i, x + w, o0), B.at(i, x + w, o1), B.at(i, x - w, o1), B.at(i, x - w, o0)]
            I.walks.append((q, tread(first), tread(ROWS - 1), B.out(i), "flight"))
            # the band of paler concrete
            for k in range(first, ROWS):
                a, d, o = B.at(i, x - w, (k - ROWS) * DEEP), B.at(i, x + w, (k - ROWS) * DEEP), (k + 1 - ROWS) * DEEP
                e, f = B.at(i, x - w, o), B.at(i, x + w, o)
                y = tread(k) + 0.004
                put(r, "arena_aisle", [(*a, y), (*d, y), (*f, y), (*e, y)], (0, 0, 1))
        for i, cut in list(CUTS.items()) + [(8, BOX[8][0])]:                # a glass rail over the benches
            self.rail(i, cut[0], cut[1], (BENCH - ROWS) * DEEP + 0.03, tread(BENCH))
        for i in VOMITORIES:
            a, z = B.span(i, (LOW - ROWS) * DEEP)
            self.rail(i, a + 0.03, z - 0.03, (LOW - ROWS) * DEEP + 0.03, tread(LOW))

    def rail(self, i, x0, x1, o, y, h=0.95):
        B, r = self.B, self.r
        p, q = B.at(i, x0, o), B.at(i, x1, o)
        ring = slab(r, "arena_rail", p, q, y + h, y + h + 0.05, -0.05)
        a, z = B.at(i, x0, o + 0.02), B.at(i, x1, o + 0.02)
        for s in (1, -1):
            n = B.out(i)
            put(r, "arena_glass", [(*a, y + 0.05), (*z, y + 0.05), (*z, y + h), (*a, y + h)], (n[0] * s, n[1] * s, 0))
        n = max(1, round((x1 - x0) / 1.5))
        for k in range(n + 1):
            x = x0 + (x1 - x0) * k / n
            slab(r, "arena_rail", B.at(i, max(x0, x - 0.02), o), B.at(i, min(x1, x + 0.02), o), y, y + h, -0.04)
        solid(self.I, ring, y, y + h + 0.15)

    def ways_below(self):
        """Three ways in under the corner stands, level with the ice."""
        B, I, r = self.B, self.I, self.r
        for i in VOMITORIES:
            m, o0 = B.mid(i), (LOW - ROWS) * DEEP
            n = B.out(i)
            for s in (-1, 1):
                a, z = B.at(i, m + s * LANE, o0), B.at(i, m + s * LANE, 0)
                t = (B.at(i, m, 0)[0] - z[0], B.at(i, m, 0)[1] - z[1], 0)
                put(r, "arena_block", [(*a, ICE), (*z, ICE), (*z, HEAD), (*a, HEAD)], t)
                b0, b1 = B.at(i, m + s * (LANE + 0.12), o0), B.at(i, m + s * (LANE + 0.12), 0)
                solid(I, [a, z, b1, b0], ICE, HEAD)
                e = B.span(i, o0)[0 if s < 0 else 1]           # and the wall beside the mouth, and where the next stand begins
                f = B.at(i, e, o0)
                solid(I, [a, f, B.at(i, e, o0 + 0.12), B.at(i, m + s * LANE, o0 + 0.12)], ICE, tread(LOW))
                g = B.at(i, B.span(i, -ROWS * DEEP)[0 if s < 0 else 1], -ROWS * DEEP)
                h = B.at(i, B.mid(i), -ROWS * DEEP / 2)
                w = (h[0] - f[0], h[1] - f[1])
                k = math.hypot(*w)
                th = (-w[0] / k * 0.1, -w[1] / k * 0.1)
                for j in range(1, LOW):                         # the neighbour's rows end here with a rising wall
                    p, q = [B.at(i, B.span(i, (j + d - ROWS) * DEEP)[0 if s < 0 else 1], (j + d - ROWS) * DEEP) for d in (0, 1)]
                    y = tread(j)
                    put(r, "arena_wall", [(*p, ICE), (*q, ICE), (*q, y + 0.12), (*p, y + 0.12)], (*w, 0))
                    solid(I, [p, q, (q[0] + th[0], q[1] + th[1]), (p[0] + th[0], p[1] + th[1])], ICE, y + 1.1)
                    slab(r, "arena_rail", p, q, y + 0.95, y + 1.0, 0.04)
                    slab(r, "arena_rail", p, (p[0] + (q[0] - p[0]) * 0.05, p[1] + (q[1] - p[1]) * 0.05), y, y + 0.95, 0.04)
            for j in range(4):                              # its ceiling, with a lamp in every other piece
                a0, a1 = o0 * (1 - j / 4), o0 * (1 - (j + 1) / 4)
                q = [B.at(i, m - LANE, a0), B.at(i, m + LANE, a0), B.at(i, m + LANE, a1), B.at(i, m - LANE, a1)]
                put(r, "arena_white", [(*p, HEAD) for p in q], (0, 0, -1))
                c = B.at(i, m, (a0 + a1) / 2)
                q = [B.at(i, m - 0.5, (a0 + a1) / 2 - 0.1), B.at(i, m + 0.5, (a0 + a1) / 2 - 0.1), B.at(i, m + 0.5, (a0 + a1) / 2 + 0.1), B.at(i, m - 0.5, (a0 + a1) / 2 + 0.1)]
                put(r, "arena_lamp", [(*p, HEAD - 0.01) for p in q], (0, 0, -1))
                I.light(r, *c, HEAD - 0.15 - r.y, 0.8)
            if i != 14:                                      # what lies behind these two is not for visitors
                I.shut_door(r, self.edge(i), at=B.along(i, m), w=1.8, h=2.1, leaf="door_steel", frame="steel_dark", style="flush")

    def edge(self, i):
        """The number of the room's wall along facet i."""
        a = self.B.at(i, 0, 0)
        n = self.B.out(i)
        r = self.r
        return min(range(16), key=lambda e: abs((r.ring[e][0] - a[0]) * n[0] + (r.ring[e][1] - a[1]) * n[1]) + abs((r.ring[(e + 1) % 16][0] - a[0]) * n[0] + (r.ring[(e + 1) % 16][1] - a[1]) * n[1]))

    # ---- the ice

    def outline(self, out=0.0, step=22.5):
        """The rink's edge as a ring of (t, s), out metres outside it, counter-clockwise from the middle of the east side."""
        L, W, R = RINK[0], RINK[1], ROUND
        q = []
        for cx, cy, a0 in ((W - R, L - R, 0), (-(W - R), L - R, 90), (-(W - R), -(L - R), 180), (W - R, -(L - R), 270)):
            n = round(90 / step)
            for k in range(n + 1):
                a = math.radians(a0 + 90 * k / n)
                q.append((cx + (R + out) * math.cos(a), cy + (R + out) * math.sin(a)))
        return q

    def ice(self):
        B, r = self.B, self.r
        y = ICE + 0.03
        P = lambda t, s, h=y: (*B.p(t, s), h)
        q = self.outline(0.02, 15)
        flat = lambda mat, pts, h: put(r, mat, [P(t, s, h) for t, s in pts], (0, 0, 1))
        # the sheet in bands along s, so that its light is worked out at many corners
        ss = sorted({round(s, 3) for t, s in q})
        half = lambda s: max(t for (t, a), (t2, b_) in zip(q, q[1:] + q[:1]) for t in ([t + (t2 - t) * (s - a) / (b_ - a)] if a != b_ and min(a, b_) - 1e-6 <= s <= max(a, b_) + 1e-6 else []))
        cuts = [ss[0]]
        for s in ss[1:]:
            n = max(1, round((s - cuts[-1]) / 5))
            cuts += [cuts[-1] + (s - cuts[-1]) * k / n for k in range(1, n + 1)]
        for a, c in zip(cuts, cuts[1:]):
            ha, hc = half(a), half(c)
            for k in range(4):
                f, g = -1 + k / 2, -1 + (k + 1) / 2
                flat("arena_ice", [(ha * f, a), (ha * g, a), (hc * g, c), (hc * f, c)], y)
        h = y + 0.012
        W = RINK[1]

        def band(mat, s, w, t0=-W, t1=W, up=0.0):
            n = 4
            for k in range(n):
                a, c = t0 + (t1 - t0) * k / n, t0 + (t1 - t0) * (k + 1) / n
                flat(mat, [(a, s - w / 2), (c, s - w / 2), (c, s + w / 2), (a, s + w / 2)], h + up)

        def ring(mat, t, s, ro, w=0.05, n=28, a0=0, a1=360):
            for k in range(n):
                a, c = (math.radians(a0 + (a1 - a0) * j / n) for j in (k, k + 1))
                flat(mat, [(t + ro * math.cos(a), s + ro * math.sin(a)), (t + ro * math.cos(c), s + ro * math.sin(c)), (t + (ro - w) * math.cos(c), s + (ro - w) * math.sin(c)), (t + (ro - w) * math.cos(a), s + (ro - w) * math.sin(a))], h)

        def spot(mat, t, s, ra=0.30, n=10):
            c = [(t + ra * math.cos(2 * math.pi * k / n), s + ra * math.sin(2 * math.pi * k / n)) for k in range(n)]
            for k in range(1, n - 1, 2):
                flat(mat, [c[0], c[k], c[k + 1]] + ([c[k + 2]] if k + 2 < n else []), h + 0.003)
        band("arena_line_red", 0, 0.305)
        for k in range(-12, 13):                             # white pieces in the red line
            flat("arena_ice", [(k * 1.08 - 0.12, -0.06), (k * 1.08 + 0.12, -0.06), (k * 1.08 + 0.12, 0.06), (k * 1.08 - 0.12, 0.06)], h + 0.006)
        for s in (-7.62, 7.62):
            band("arena_line_blue", s, 0.305)
        goal = RINK[0] - 3.35
        for e in (-1, 1):
            g = e * goal
            w = half(g)
            band("arena_line_red", g, 0.06, -w, w)
            n = 8                                            # the crease: a pale blue half round before the goal
            c = [(1.83 * math.cos(math.pi * k / n), g - e * (0.03 + 1.83 * math.sin(math.pi * k / n))) for k in range(n + 1)]
            for k in range(1, n):
                flat("arena_crease", [c[0], c[k], c[k + 1]], h - 0.004)
            ring("arena_line_red", 0, g, 1.86, 0.05, 12, 180 if e > 0 else 0, 360 if e > 0 else 180)
            for t in (-6.71, 6.71):
                ring("arena_line_red", t, e * (goal - 6.1), 4.572)
                spot("arena_line_red", t, e * (goal - 6.1))
                spot("arena_line_red", t, e * 6.1)
                for x in (-1, 1):                            # the small marks beside the face-off spots
                    for d in (-1, 1):
                        flat("arena_line_red", [(t + x * 0.6 + min(0, x * 0.9), e * (goal - 6.1) + d * 0.6 - 0.025), (t + x * 0.6 + max(0, x * 0.9), e * (goal - 6.1) + d * 0.6 - 0.025),
                                                (t + x * 0.6 + max(0, x * 0.9), e * (goal - 6.1) + d * 0.6 + 0.025), (t + x * 0.6 + min(0, x * 0.9), e * (goal - 6.1) + d * 0.6 + 0.025)], h)
            u, v = B.p(0, g)
            n = (B.ey[0] * -e, B.ey[1] * -e)
            self.I.put(r, "goal_hockey", u, v, rot_of(n), y=0.03, loose=True)
        ring("arena_line_blue", 0, 0, 4.572)
        spot("arena_line_blue", 0, 0, 0.3)
        ring("arena_line_red", W, 0, 3.05, 0.05, 12, 90, 270)       # the referee's half round before the scorer's table (west: the game's -t)

    def boards(self):
        """The boards with seamless glass on them; at the players' benches none, behind the goals higher."""
        B, I, r = self.B, self.I, self.r
        q = self.outline(0.0, 15)
        pts = []
        for (a, c) in zip(q, q[1:] + q[:1]):
            L = math.dist(a, c)
            n = max(1, round(L / 2.4))
            pts += [(a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n) for k in range(n)]
        for a, c in zip(pts, pts[1:] + pts[:1]):
            L = math.dist(a, c)
            n = ((c[1] - a[1]) / L, -(c[0] - a[0]) / L)       # outwards
            o = lambda p, w: B.p(p[0] + n[0] * w, p[1] + n[1] * w)
            m = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
            out = (B.ex[0] * n[0] + B.ey[0] * n[1], B.ex[1] * n[0] + B.ey[1] * n[1])
            y, inn = ICE + 0.03, (-out[0], -out[1], 0)
            open_ = abs(m[0]) > RINK[1] - 0.1 and (abs(m[1]) < 5.4 and m[0] > 0 or -6.2 < m[1] < 1.2 and m[0] < 0)
            top = ICE + 1.10
            put(r, "arena_kick", [(*o(a, 0), y), (*o(c, 0), y), (*o(c, 0), y + 0.2), (*o(a, 0), y + 0.2)], inn)
            put(r, "arena_board", [(*o(a, 0), y + 0.2), (*o(c, 0), y + 0.2), (*o(c, 0), top - 0.05), (*o(a, 0), top - 0.05)], inn)
            put(r, "arena_cap", [(*o(a, 0), top - 0.05), (*o(c, 0), top - 0.05), (*o(c, 0), top), (*o(a, 0), top)], inn)
            put(r, "arena_cap", [(*o(a, 0), top), (*o(c, 0), top), (*o(c, 0.1), top), (*o(a, 0.1), top)], (0, 0, 1))
            put(r, "arena_board", [(*o(a, 0.1), ICE), (*o(c, 0.1), ICE), (*o(c, 0.1), top), (*o(a, 0.1), top)], (*out, 0))
            h = 0 if open_ else 2.44 if abs(m[1]) > RINK[0] - ROUND + 0.1 else 1.83
            if h:
                for s in (1, -1):
                    put(r, "arena_glass", [(*o(a, 0.05), top), (*o(c, 0.05), top), (*o(c, 0.05), top + h), (*o(a, 0.05), top + h)], (out[0] * s, out[1] * s, 0))
            solid(I, [o(a, -0.02), o(c, -0.02), o(c, 0.12), o(a, 0.12)], ICE, top + max(h, 0.3))

    def benches(self):
        """The players' benches, the scorer's table and the penalty boxes, cut into the lowest rows; closed to visitors."""
        B, I, r = self.B, self.I, self.r
        o0, o1 = -14.45, (BENCH - ROWS) * DEEP
        for i, x0, x1 in ((0, -5.6, 5.6), (8, -1.2, 6.2)):
            n = max(1, round((x1 - x0) / 2.4))
            for k in range(n):
                x = x0 + (x1 - x0) * (k + 0.5) / n
                I.put(r, "bench_players", *B.at(i, x, o0 + 1.0), B.look(i), tint=RED, loose=True)
            self.flat(i, "arena_rubber", x0 - 0.5, x1 + 0.4, o0, o1, ICE + 0.02)
            self.slab(i, "arena_rail", x0 - 0.5, x0 - 0.42, o0, o1, ICE, ICE + 1.6)
        # scorer: a table with a red cloth between the home bench and the boxes
        self.flat(8, "arena_rubber", -6.3, -1.8, o0, o1, ICE + 0.02)
        self.slab(8, "arena_band", -5.9, -2.1, o0 + 0.05, o0 + 0.65, ICE, ICE + 1.02, "arena_white")
        for x in (-5.2, -4.0, -2.8):
            I.put(r, "chair_task", *B.at(8, x, o0 + 1.1), B.look(8), tint=DARK, loose=True)
            I.put(r, "laptop", *B.at(8, x, o0 + 0.35), B.look(8, False), y=1.02, loose=True)
        a, z = BOX[8][0][:2]
        self.flat(8, "arena_rubber", a, z, o0, o1, ICE + 0.02)
        for x in (a + 1.6, z - 1.6):
            I.put(r, "bench_players", *B.at(8, x, o0 + 1.0), B.look(8), tint=RED, loose=True)
        self.slab(8, "arena_rail", (a + z) / 2 - 0.04, (a + z) / 2 + 0.04, o0, o1, ICE, ICE + 1.8)
        for i, xs in ((0, CUTS[0][:2]), (8, CUTS[8][:2] + (a, z))):          # nobody climbs in from the seats beside them
            for x in xs:
                p, q = B.at(i, x, -ROWS * DEEP), B.at(i, x, o1)
                solid(I, slab(r, "arena_rail", p, q, tread(2) + 0.55, tread(2) + 0.6, 0.05), ICE, tread(2) + 1.0)
                put(r, "arena_glass", [(*p, ICE + 0.6), (*q, ICE + 0.6), (*q, tread(2) + 0.55), (*p, tread(2) + 0.55)], (*B.ey, 0))
                put(r, "arena_glass", [(*p, ICE + 0.6), (*q, ICE + 0.6), (*q, tread(2) + 0.55), (*p, tread(2) + 0.55)], (-B.ey[0], -B.ey[1], 0))
        for i, x in ((0, 0.0), (8, 2.5)):                    # the teams' way to their rooms, shut: behind each bench
            n = B.out(i)
            p, q = B.at(i, x - 0.55, o1 - 0.012), B.at(i, x + 0.55, o1 - 0.012)
            put(r, "door_steel", [(*p, ICE + 0.02), (*q, ICE + 0.02), (*q, tread(BENCH - 1) - 0.06), (*p, tread(BENCH - 1) - 0.06)], (-n[0], -n[1], 0))

    def flat(self, i, mat, x0, x1, o0, o1, y):
        B = self.B
        put(self.r, mat, [(*B.at(i, x, o), y) for x, o in ((x0, o0), (x1, o0), (x1, o1), (x0, o1))], (0, 0, 1))

    def slab(self, i, mat, x0, x1, o0, o1, y0, y1, top=None):
        B = self.B
        a, b_, c, d = (B.at(i, x, o) for x, o in ((x0, o0), (x1, o0), (x1, o1), (x0, o1)))
        m = B.at(i, (x0 + x1) / 2, (o0 + o1) / 2)
        for p, q in ((a, b_), (b_, c), (c, d), (d, a)):
            put(self.r, mat, [(*p, y0), (*q, y0), (*q, y1), (*p, y1)], ((p[0] + q[0]) / 2 - m[0], (p[1] + q[1]) / 2 - m[1], 0))
        put(self.r, top or mat, [(*p, y1) for p in (a, b_, c, d)], (0, 0, 1))

    # ---- the roof

    def roof(self):
        B, I, r = self.B, self.I, self.r
        ts = [-29.5, -24, -18, -12, -6, 0, 6, 12, 18, 24, 29.5]
        for a, c in zip(ts, ts[1:]):
            m = (a + c) / 2
            for s in range(-48, 48, 12):
                q = [(*B.p(t, z), arch(t)) for t, z in ((a, s), (c, s), (c, s + 12), (a, s + 12))]
                put(r, "arena_deck", q, (-m * 0.01 * B.ex[0], -m * 0.01 * B.ex[1], -1))
        turn = rot_of((-B.ey[0], -B.ey[1]))
        for s in (-35, -25, -15, -5, 5, 15, 25, 35):
            part, half = ("arena_truss_long", 28.4) if abs(s) < 30 else ("arena_truss_short", 25.2)
            for e in (1, -1):                                # two halves
                I.ceil_put(r, part, *B.p(e * half / 2, s), turn + (0 if e > 0 else 180))
        for t in (-11, 11):                                  # two rows of lamps along the ice, and the stands' own
            for s in range(-28, 29, 8):
                I.ceil_put(r, "arena_light", *B.p(t, s), turn + 90, drop=TOP - TRUSS_FOOT + 0.1)
        for t, s in [(t, s) for t in (-22, 22) for s in (-24, -8, 8, 24)] + [(t, s) for s in (-39, 39) for t in (-8, 8)]:
            I.light(r, *B.p(t, s), TRUSS_FOOT - r.y - 1, 9.0)
        for k in range(9):                                   # cloths over the north end: plain
            for s, y in ((36.6, 3.2),):
                I.ceil_put(r, "arena_banner", *B.p(-8 + 2 * k, s), turn, drop=TOP - TRUSS_FOOT + 0.3, tint=RED if k % 2 else WHITE)


# ---- what opens into the bowl from the concourse ---------------------------------------------------

def passages(I, B, bowl):
    """[(room, facet, x)]: 24 ways from the concourse to the top of the aisles, eight steps down in each."""
    out = []
    for j, (i, x) in enumerate(B.aisles()):
        w = MOUTH / 2 + 0.08
        y0 = tread(ROWS - 1)
        r = I.room(f"way in {j + 1}", 1, poly=B.quad(i, x - w, x + w, PASS, BACK), y=y0, h=7.75 - y0, floor_mat="arena_tread", wall_mat="arena_wall", skirting=None, lamps="always", windows=False, use="corridor")
        I.opening(bowl.r, r, at=B.along(i, x), w=MOUTH, h=2.7, y=y0, frame="arena_rail")
        n = 8
        rise, o = (UP - y0) / n, 0.55
        going = 0.27
        out_ = B.out(i)
        inn = (-out_[0], -out_[1], 0)
        for k in range(n):
            a, y = o + going * k, y0 + rise * (k + 1)
            z = a + going if k < n - 1 else BACK
            p, q = B.at(i, x - w, a), B.at(i, x + w, a)
            s, t = B.at(i, x - w, z), B.at(i, x + w, z)
            e, f = B.at(i, x - w, a + 0.05), B.at(i, x + w, a + 0.05)
            put(r, "arena_riser", [(*p, y - rise), (*q, y - rise), (*q, y), (*p, y)], inn)
            put(r, "arena_nose", [(*p, y), (*q, y), (*f, y), (*e, y)], (0, 0, 1))
            put(r, "arena_aisle", [(*e, y), (*f, y), (*t, y), (*s, y)], (0, 0, 1))
        top = o + going * (n - 1)
        I.walks.append(([B.at(i, x + w, o - going), B.at(i, x + w, top), B.at(i, x - w, top), B.at(i, x - w, o - going)], y0, UP, out_, "flight"))
        I.walks.append((B.quad(i, x - w, x + w, top, BACK), UP, UP, None, "platform"))
        for s in (-1, 1):                                    # handrails
            h = lambda a: (*B.at(i, x + s * (w - 0.07), a), )
            p, q = h(0.3), h(top + 0.2)
            r.trim.rod("arena_rail", (p[0], y0 + 0.92, -p[1]), (q[0], UP + 0.92, -q[1]), 0.02, 5, True)
        I.light(r, *B.at(i, x, 1.6), 3.5, 0.9)
        c = B.quad(i, x - 0.5, x + 0.5, 1.5, 1.7)
        put(r, "arena_lamp", [(*p, r.y + r.h - 0.01) for p in c], (0, 0, -1))
        out.append((r, i, x))
    return out


def boxes(I, B, bowl):
    """The suites, the press and the open places for wheelchairs in the same ring. Returns [(room, facet, middle, kind)]."""
    out = []
    w = MOUTH / 2 + 0.08 + 0.12
    n = 0
    for i in range(16):
        xs = [x for j, x in B.aisles() if j == i]
        marks = [None] + [v for x in xs for v in (x - w, x + w)] + [None]
        for a, z in zip(marks[::2], marks[1::2]):
            lo = B.span(i, PASS)[0] if a is None else a
            hi = B.span(i, PASS)[1] if z is None else z
            if i % 8 == 0:
                kind, m = "suite", 2 if a is None or z is None else 3
                if i == 8 and a is not None and lo < 0 < hi:
                    kind, m = "press", 1
            elif i % 8 == 4:
                kind, m = ("open", 1) if a is not None and z is not None else ("suite", 1)
            elif i % 4 == 2:
                kind, m = "open", 1
            else:
                kind, m = ("suite", 1) if (i, a is None) == (1, True) else (None, 0)
            for k in range(m):
                p = a if k == 0 else lo + (hi - lo) * k / m + 0.06
                q = z if k == m - 1 else lo + (hi - lo) * (k + 1) / m - 0.06
                n += 1
                name = {"suite": f"suite {n}", "press": "press box", "open": f"wheelchair places {n}"}[kind]
                r = I.room(name, 1, poly=B.quad(i, p, q, PASS, BACK), y=UP, h=2.65, floor_mat="concrete" if kind == "open" else "arena_carpet", wall_mat="arena_wall" if kind == "open" else "paint_grey",
                           skirting=None if kind == "open" else "trim_dark", lamps="always", windows=False, use={"suite": "lounge", "press": "office", "open": "corridor"}[kind])
                x0, x1 = (lo if p is None else p), (hi if q is None else q)
                out.append((r, i, (x0 + x1) / 2 if kind == "open" else x1 - 0.75, kind))
                c = (x0 + x1) / 2
                I.opening(bowl.r, r, at=B.along(i, c), w=x1 - x0 - 0.22, h=2.35, y=UP, frame="arena_rail")
                front(I, B, r, i, x0 + 0.1, x1 - 0.1, kind)
                turn = B.look(i)
                if kind == "open":
                    k = max(1, int((x1 - x0 - 0.3) / 1.6))
                    for j in range(k):
                        I.put(r, "arena_wheel_place", *B.at(i, c + (j - (k - 1) / 2) * 1.6, 0.95), turn, loose=True)
                else:
                    k = max(2, int((x1 - x0 - 0.5) / 0.62))
                    for j in range(k):
                        I.put(r, "stool_bar" if kind == "suite" else "chair_task", *B.at(i, c + (j - (k - 1) / 2) * 0.62, 0.85), turn, tint=RED if kind == "suite" else DARK, loose=True)
                    if kind == "press":
                        for j in range(k // 2):
                            I.put(r, "laptop", *B.at(i, c + (j - (k // 2 - 1) / 2) * 1.24, 0.37), B.look(i, False), y=0.98, loose=True)
                    else:
                        I.put(r, "sofa_2", *B.at(i, c - 0.6, 2.45), turn, tint=DARK, loose=True)
                for t in ((c,) if x1 - x0 < 5 else (c - 2.4, c + 2.4)):
                    I.ceil_put(r, "troffer", *B.at(i, t, 1.6), turn)
    return out


def front(I, B, r, i, x0, x1, kind):
    """The parapet to the bowl: 0.75 m of wall with a counter on it, or a glass rail before the wheelchairs."""
    o = 0.10
    n = B.out(i)
    if kind == "open":
        a, z = B.at(i, x0, PASS + o), B.at(i, x1, PASS + o)
        for s in (1, -1):
            put(r, "arena_glass", [(*a, UP + 0.04), (*z, UP + 0.04), (*z, UP + 0.86), (*a, UP + 0.86)], (n[0] * s, n[1] * s, 0))
        slab(r, "arena_rail", a, z, UP + 0.86, UP + 0.91, -0.05)
    else:
        a, z = B.at(i, x0, PASS + 0.02), B.at(i, x1, PASS + 0.02)
        slab(r, "arena_band", a, z, UP, UP + 0.94, -0.1)
        slab(r, "arena_white", a, z, UP + 0.94, UP + 0.98, -0.42)
    solid(I, [B.at(i, x0, PASS), B.at(i, x1, PASS), B.at(i, x1, PASS + 0.2), B.at(i, x0, PASS + 0.2)], UP, UP + 1.0)
