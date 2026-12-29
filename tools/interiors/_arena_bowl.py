"""The bowl of the arena: ice, boards, benches, rows, aisles, the ways in, suites, roof. Places: _arena_plan.py."""
import math

from ._arena_kit import CHUNK, RED, WHITE, DARK, arch
from ._arena_plan import AISLE, AWAY, BENCH, CORNER, DEEP, FIRST, HALL, HOME, ICE, LOWS, PEN, RINK, RISE, ROUND, ROWS, SEAT, TERRACE, TOP, TRUSS_FOOT, UP, blocks, pieces, tread
from ._builder import rot_of
from ._cds_kit import face

PASS, BACK = 0.12, 3.0                                    # the ways through and the suites lie between these, outside the last row
MOUTH = 1.7                                               # width of a way through
HEADS = {2: ICE + 4.2, 14: ICE + 4.2, 6: ICE + 2.45}      # the ceilings of the ways in at the height of the ice
LANES = {2: 2.15, 14: 2.15, 6: 1.5}                       # half the width of those: two are 14 feet wide and high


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
        self.terrace()
        self.roof()

    # ---- the stands

    def rows(self):
        B, I, r = self.B, self.I, self.r
        mix = lambda s, e, t: (s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t)
        for i in range(16):
            n = B.out(i)
            inn = (-n[0], -n[1], 0)
            for k in range(-1, ROWS):
                o0, o1 = (k - ROWS) * DEEP, (k + 1 - ROWS) * DEEP
                y = tread(k) if k >= 0 else ICE
                for p, q in pieces(B, i, k) if k >= 0 else ():
                    a, z, c, d = B.quad(i, p, q, o0, o1, 0.0)
                    # the tread, in pieces of about 6 m: the light is worked out at the corners
                    m = max(1, round(math.dist(z, c) / 6))
                    for j in range(m):
                        f, g = j / m, (j + 1) / m
                        put(r, "arena_tread", [(*mix(a, d, f), y), (*mix(a, d, g), y), (*mix(z, c, g), y), (*mix(z, c, f), y)], (0, 0, 1))
                    I.walks.append(([a, d, c, z], y, y, None, "platform"))
                    # its front: a riser over the row before it, a wall down to the ice's level where that is left out
                    lo, hi = B.span(i, o0)
                    x0, x1 = lo if p is None else p, hi if q is None else q
                    below = pieces(B, i, k - 1) if k else [(None, None)]
                    held = sorted((max(x0, lo if s is None else s), min(x1, hi if t is None else t)) for s, t in below)
                    at = x0
                    for s, t in [h for h in held if h[1] - h[0] > 0.02] + [(x1, x1)]:
                        if s - at > 0.02:
                            self.behind(i, k, at, s, o0, y)
                        if t - s > 0.02:
                            m = max(1, round((t - s) / 6))
                            foot = tread(k - 1) if k else ICE
                            for j in range(m):
                                e, f = B.at(i, s + (t - s) * j / m, o0), B.at(i, s + (t - s) * (j + 1) / m, o0)
                                put(r, "arena_riser", [(*e, foot), (*f, foot), (*f, y), (*e, y)], inn)
                        at = t
                    for x, s in ((p, -1), (q, 1)):               # its ends beside what is cut out
                        if x is not None:
                            self.end(i, x, s, o0, o1, y, k)
                for x, count in blocks(B, i, k):
                    self.taken += count
                    turn = B.look(i)
                    while count > 0:
                        m = min(CHUNK, count) if count != CHUNK + 1 else CHUNK - 2
                        u, v = B.at(i, x + (m - 1) * SEAT / 2, o1 - 0.005)
                        I.put(r, f"arena_seats_{m}", u, v, turn, y=y - r.y, loose=True)
                        x, count = x + m * SEAT, count - m

    def end(self, i, x, s, o0, o1, y, k):
        """The wall at a row's end beside what is left out; s: on which side of it that lies along x."""
        B, I, r = self.B, self.I, self.r
        a, z = B.at(i, x, o0), B.at(i, x, o1)
        t = B.at(i, x + s, o0)
        out = (t[0] - a[0], t[1] - a[1], 0)
        put(r, "arena_wall", [(*a, ICE), (*z, ICE), (*z, y + 0.12), (*a, y + 0.12)], out)
        put(r, "arena_wall", [(*a, y), (*z, y), (*z, y + 0.12), (*a, y + 0.12)], (-out[0], -out[1], 0))
        b, c = B.at(i, x + s * 0.06, o0), B.at(i, x + s * 0.06, o1)
        put(r, "arena_rail", [(*a, y + 0.12), (*z, y + 0.12), (*c, y + 0.12), (*b, y + 0.12)], (0, 0, 1))
        if k >= 1:                                             # a bar over it
            slab(r, "arena_rail", a, z, y + 0.9, y + 0.95, 0.04)
            slab(r, "arena_rail", a, B.at(i, x, o0 + 0.04), y, y + 0.9, 0.04)
        solid(I, [a, z, c, b], ICE, y + (1.1 if k >= 1 else 0.1))

    def behind(self, i, k, x0, x1, o, y):
        """The wall under the front of row k where the row before it is left out, and the rail on it."""
        B, I, r = self.B, self.I, self.r
        n = B.out(i)
        inn = (-n[0], -n[1], 0)
        way = i in LOWS and k == LOWS[i]
        m, w = B.mid(i), LANES.get(i, 0)
        mat = "arena_wall" if way or i % 8 == 0 and k > TERRACE else "arena_blue" if k == TERRACE and i in (7, 8) else "arena_wall"
        for s, t, y0 in ((x0, m - w, ICE), (m - w, m + w, HEADS[i]), (m + w, x1, ICE)) if way else ((x0, x1, ICE),):
            q = max(1, round((t - s) / 6))
            for j in range(q):
                e, f = B.at(i, s + (t - s) * j / q, o), B.at(i, s + (t - s) * (j + 1) / q, o)
                put(r, mat, [(*e, y0), (*f, y0), (*f, y), (*e, y)], inn)
        if mat == "arena_blue":                               # pale letters' place: a band, no word
            e, f = B.at(i, x0 + 0.5, o - 0.006), B.at(i, x1 - 0.5, o - 0.006)
            put(r, "arena_white", [(*e, y - 0.62), (*f, y - 0.62), (*f, y - 0.52), (*e, y - 0.52)], inn)
        if way and i != 6:                                   # over the two wide ways a board, red
            e, f = B.at(i, m - 1.9, o - 0.05), B.at(i, m + 1.9, o - 0.05)
            slab(r, "arena_black", e, f, HEADS[i] + 0.08, y - 0.04, -0.04)
            e, f = B.at(i, m - 1.84, o - 0.056), B.at(i, m + 1.84, o - 0.056)
            put(r, "arena_screen_red", [(*e, HEADS[i] + 0.13), (*f, HEADS[i] + 0.13), (*f, y - 0.09), (*e, y - 0.09)], inn)
        solid(I, [B.at(i, x0, o), B.at(i, x1, o), B.at(i, x1, o + 0.12), B.at(i, x0, o + 0.12)], HEADS[i] if way else ICE, y)
        if way:                                              # (the mouth itself stays free below its ceiling)
            for s, t in ((x0, m - w), (m + w, x1)):
                solid(I, [B.at(i, s, o), B.at(i, t, o), B.at(i, t, o + 0.12), B.at(i, s, o + 0.12)], ICE, y)
        self.rail(i, x0 + 0.03, x1 - 0.03, o + 0.03, y)

    def aisles(self):
        B, I, r = self.B, self.I, self.r
        for i, x in B.aisles():
            first = B.first(i, x)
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

    def rail(self, i, x0, x1, o, y, h=0.95):
        B, r = self.B, self.r
        if x1 - x0 < 0.2:
            return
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
        for i, low in LOWS.items():
            m, o0, lane, head = B.mid(i), (low - ROWS) * DEEP, LANES[i], HEADS[i]
            for s in (-1, 1):
                a, z = B.at(i, m + s * lane, o0), B.at(i, m + s * lane, 0)
                t = (B.at(i, m, 0)[0] - z[0], B.at(i, m, 0)[1] - z[1], 0)
                put(r, "arena_block", [(*a, ICE), (*z, ICE), (*z, head), (*a, head)], t)
                b0, b1 = B.at(i, m + s * (lane + 0.12), o0), B.at(i, m + s * (lane + 0.12), 0)
                solid(I, [a, z, b1, b0], ICE, head)
                e = 0 if s < 0 else 1                           # the neighbour's rows end here with a rising wall
                j = (i + s) % 16
                h = B.at(i, m, (o0 - ROWS * DEEP) / 2)
                for k in range(low):
                    if not any((q if s < 0 else p) is None for p, q in pieces(B, j, k)):
                        continue
                    p, q = [B.at(i, B.span(i, (k + d - ROWS) * DEEP)[e], (k + d - ROWS) * DEEP) for d in (0, 1)]
                    w = (h[0] - q[0], h[1] - q[1])
                    th = [-c / math.hypot(*w) * 0.1 for c in w]
                    y = tread(k)
                    put(r, "arena_wall", [(*p, ICE), (*q, ICE), (*q, y + 0.12), (*p, y + 0.12)], (*w, 0))
                    solid(I, [p, q, (q[0] + th[0], q[1] + th[1]), (p[0] + th[0], p[1] + th[1])], ICE, y + (1.1 if k else 0.1))
                    if k:
                        slab(r, "arena_rail", p, q, y + 0.95, y + 1.0, 0.04)
                        slab(r, "arena_rail", p, (p[0] + (q[0] - p[0]) * 0.05, p[1] + (q[1] - p[1]) * 0.05), y, y + 0.95, 0.04)
            for j in range(4):                              # its ceiling, with a lamp in every piece
                a0, a1 = o0 * (1 - j / 4), o0 * (1 - (j + 1) / 4)
                q = [B.at(i, m - lane, a0), B.at(i, m + lane, a0), B.at(i, m + lane, a1), B.at(i, m - lane, a1)]
                put(r, "arena_white", [(*p, head) for p in q], (0, 0, -1))
                c = B.at(i, m, (a0 + a1) / 2)
                q = [B.at(i, m - 0.5, (a0 + a1) / 2 - 0.1), B.at(i, m + 0.5, (a0 + a1) / 2 - 0.1), B.at(i, m + 0.5, (a0 + a1) / 2 + 0.1), B.at(i, m - 0.5, (a0 + a1) / 2 + 0.1)]
                put(r, "arena_lamp", [(*p, head - 0.01) for p in q], (0, 0, -1))
                I.light(r, *c, head - 0.15 - r.y, 0.8)
            if i != 14:                                      # what lies behind these two is not for visitors
                I.shut_door(r, self.edge(i), at=B.along(i, m), w=1.8 if i == 6 else 3.6, h=2.1 if i == 6 else 3.4, leaf="door_steel", frame="steel_dark", style="flush")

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
        ring("arena_line_red", -W, 4.2, 3.05, 0.05, 12, -90, 90)    # the referee's half round before the scorer's table, in the west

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
            open_ = abs(m[0]) > RINK[1] - 0.1 and (abs(m[1]) < 5.4 and m[0] > 0 or -9.0 < m[1] < 0.9 and m[0] < 0)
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
        self.flat(0, "arena_rubber", *AWAY, o0, o1, ICE + 0.02)
        self.flat(8, "arena_rubber", *PEN, o0, o1, ICE + 0.02)
        for i, (x0, x1) in ((0, AWAY), (8, HOME)):
            n = 4
            for k in range(n):
                x = x0 + 0.4 + (x1 - x0 - 0.8) * (k + 0.5) / n
                I.put(r, "bench_players", *B.at(i, x, o0 + 0.95), B.look(i), tint=RED if i else "#28415f", loose=True)
            self.slab(i, "arena_band" if i else "arena_blue", x0 + 0.3, x1 - 0.3, o1 - 0.06, o1 - 0.01, ICE + 0.6, ICE + 0.95)
        # from the north: a penalty box, the scorer's table with a red cloth, the other penalty box, the home bench
        for a, z in ((PEN[0], -5.85), (-3.5, -1.8)):
            I.put(r, "bench_players", *B.at(8, (a + z) / 2, o0 + 0.95), B.look(8), tint=RED, loose=True)
        self.slab(8, "arena_band", -5.65, -3.7, o0 + 0.05, o0 + 0.6, ICE, ICE + 1.02, "arena_white")
        for x in (-5.2, -4.2):
            I.put(r, "chair_task", *B.at(8, x, o0 + 1.0), B.look(8), tint=DARK, loose=True)
            I.put(r, "laptop", *B.at(8, x, o0 + 0.32), B.look(8, False), y=1.02, loose=True)
        for x in (-5.8, -3.55, -1.5):                        # glass between them
            for s in (1, -1):
                p, q = B.at(8, x, o0), B.at(8, x, o1)
                put(r, "arena_glass", [(*p, ICE + 1.05), (*q, ICE + 1.05), (*q, ICE + 2.6), (*p, ICE + 2.6)], (B.ey[0] * s, B.ey[1] * s, 0))
            self.slab(8, "arena_board", x - 0.04, x + 0.04, o0, o1, ICE, ICE + 1.05)
        for i, xs in ((0, AWAY), (8, PEN)):                  # nobody climbs in from the seats beside them
            for x in xs:
                p, q = B.at(i, x, -ROWS * DEEP - 0.35), B.at(i, x, o1)
                y = tread(1) + 1.0
                solid(I, slab(r, "arena_rail", p, q, y, y + 0.05, 0.05), ICE, y + 0.3)
                for s in (1, -1):
                    put(r, "arena_glass", [(*p, ICE + 0.6), (*q, ICE + 0.6), (*q, y), (*p, y)], (B.ey[0] * s, B.ey[1] * s, 0))
        for i, x in ((0, -2.5), (8, -1.0)):                  # the teams' way to their rooms, shut: in a cutting behind each bench
            n = B.out(i)
            o = (6 - ROWS) * DEEP
            self.flat(i, "arena_rubber", x - (2.0 if i == 0 else 1.05), x + (2.0 if i == 0 else 1.05), o1, o, ICE + 0.02)
            p, q = B.at(i, x - 0.9, o - 0.012), B.at(i, x + 0.9, o - 0.012)
            put(r, "arena_band", [(*p, ICE + 0.02), (*q, ICE + 0.02), (*q, ICE + 2.2), (*p, ICE + 2.2)], (-n[0], -n[1], 0))
            for e in (-0.95, 0, 0.95):
                self.slab(i, "arena_rail", x + e - 0.04, x + e + 0.04, o - 0.05, o, ICE, ICE + 2.25)

    def terrace(self):
        """The flat strip beside the ice in the north-west: a red floor, high tables, places for wheelchairs along the boards."""
        B, I, r = self.B, self.I, self.r
        o1 = (TERRACE - ROWS) * DEEP
        a, z = B.span(8, o1)[0], PEN[0] - 0.06
        for x in range(4):
            self.flat(8, "arena_floor_red", a + (z - a) * x / 4, a + (z - a) * (x + 1) / 4, -14.45, o1, ICE + 0.012)
        lo, hi = B.span(7, -14.0)
        q = [B.at(7, B.span(7, o)[e], o) for e, o in ((0, -14.0), (1, -14.0), (1, o1), (0, o1))]
        put(r, "arena_floor_red", [(*p, ICE + 0.012) for p in q], (0, 0, 1))
        for i, xs in ((8, [a + 1.6 + 2.35 * k for k in range(8)]), (7, [lo + 3.4, lo + 6.6])):
            for x in xs:
                if i == 8 and x > z - 1.2:
                    continue
                I.put(r, "un_table_bar", *B.at(i, x, o1 - 0.55), B.look(i), tint="#d9b36a", loose=True)
                for e in (-0.62, 0.62):
                    I.put(r, "un_stool_back", *B.at(i, x + e, o1 - 0.55), B.look(i) + (90 if e < 0 else 270), tint=DARK, loose=True)
        for k in range(12):                                  # folding chairs at the boards, and room beside them
            x = a + 1.2 + 1.55 * k
            if x < z - 0.8:
                I.put(r, "chair_folding", *B.at(8, x, -13.75), B.look(8), tint=RED, loose=True)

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


RING = {                                                  # what lies between the ways in, along each facet: s a suite, l a large one, w places for wheelchairs, 4 a box for four, p the press, u the lounge
    0: ("ss", "ss", "wsw", "l", "ss"), 1: ("s", "s"), 2: ("w", "w"), 3: ("s", "s"), 4: ("w", "u", "w"), 5: ("s", "s"), 6: ("w", "w"), 7: ("s", "s"),
    8: ("ss", "w44", "p", "444w", "ss"), 9: ("s", "s"), 10: ("w", "w"), 11: ("s", "s"), 12: ("w", "wsw", "w"), 13: ("s", "s"), 14: ("w", "w"), 15: ("s", "s")}
KINDS = {"s": "suite", "l": "large", "w": "open", "4": "suite", "p": "press", "u": "lounge"}
SHARE = {"s": 1.0, "l": 1.0, "w": 0.62, "4": 0.7, "p": 1.0, "u": 1.0}


def boxes(I, B, bowl):
    """The suites, the press and the open places for wheelchairs in the same ring. Returns [(room, facet, its door, kind, from, to)]."""
    out = []
    w = MOUTH / 2 + 0.08 + 0.12
    n = 0
    for i in range(16):
        xs = [x for j, x in B.aisles() if j == i]
        marks = [None] + [v for x in xs for v in (x - w, x + w)] + [None]
        for (a, z), what in zip(zip(marks[::2], marks[1::2]), RING[i]):
            lo = B.span(i, PASS)[0] if a is None else a
            hi = B.span(i, PASS)[1] if z is None else z
            total = sum(SHARE[c] for c in what)
            at = lo
            for k, c in enumerate(what):
                kind = KINDS[c]
                p = a if k == 0 else at + 0.06
                at += (hi - lo) * SHARE[c] / total
                q = z if k == len(what) - 1 else at - 0.06
                n += 1
                name = {"suite": f"suite {n}", "large": f"suite {n}", "press": "press box", "open": f"wheelchair places {n}", "lounge": "lounge"}[kind]
                r = I.room(name, 1, poly=B.quad(i, p, q, PASS, BACK), y=UP, h=2.65, floor_mat="arena_grey" if kind == "open" else "arena_brown", wall_mat="arena_red" if kind == "open" else "paint_grey",
                           skirting=None if kind == "open" else "trim_dark", lamps="always", windows=False, use={"press": "press", "open": "corridor"}.get(kind, "suite"))
                x0, x1 = (lo if p is None else p), (hi if q is None else q)
                b0, b1 = max(x0, B.span(i, BACK)[0] + 0.1), min(x1, B.span(i, BACK)[1] - 0.1)
                door = b0 + 0.75 if k % 2 else b1 - 0.75     # the doors of two neighbours stand side by side
                out.append((r, i, door, kind, b0, b1))
                m = (x0 + x1) / 2
                I.opening(bowl.r, r, at=B.along(i, m), w=x1 - x0 - 0.22, h=2.35, y=UP, frame="arena_rail")
                front(I, B, r, i, x0 + 0.1, x1 - 0.1, kind)
                turn = B.look(i)
                k_ = max(1, int((x1 - x0 - 0.4) / (0.62 if kind != "open" else 0.72)))
                if kind == "open":                           # red folding chairs, room for wheelchairs between them
                    for j in range(k_):
                        if j % 4 != 3:
                            I.put(r, "chair_folding", *B.at(i, m + (j - (k_ - 1) / 2) * 0.72, 0.85), turn, tint=RED, loose=True)
                elif kind == "lounge":
                    for j in range(5):
                        x = m + (j - 2) * 2.0
                        I.put(r, "un_table_bar", *B.at(i, x, 0.95), turn, tint="#c79a62", loose=True)
                        for e in (-0.62, 0.62):
                            I.put(r, "un_stool_back", *B.at(i, x + e, 0.95), turn + (90 if e < 0 else 270), tint=DARK, loose=True)
                else:
                    for j in range(k_):
                        I.put(r, "chair_task" if kind == "press" else "un_stool_back", *B.at(i, m + (j - (k_ - 1) / 2) * 0.62, 0.85), turn, tint=DARK, loose=True)
                    if kind == "press":
                        for j in range(k_ // 2):
                            I.put(r, "laptop", *B.at(i, m + (j - (k_ // 2 - 1) / 2) * 1.24, 0.37), B.look(i, False), y=0.98, loose=True)
                    else:                                    # a counter along the back wall, away from the door
                        s = -1 if door > m else 1
                        e0, e1 = sorted((door + s * 0.75, (b0 if s < 0 else b1) - s * 0.05))
                        if e1 - e0 > 0.8:
                            a_, z_ = B.at(i, e0, BACK - 0.02), B.at(i, e1, BACK - 0.02)
                            slab(r, "arena_maple", a_, z_, UP, UP + 0.98, -0.5 if s and _left(a_, z_, B.at(i, e0, 9)) else 0.5)
                            slab(r, "arena_ink", a_, z_, UP + 0.98, UP + 1.02, -0.54 if _left(a_, z_, B.at(i, e0, 9)) else 0.54)
                            solid(I, [B.at(i, e0, BACK - 0.55), B.at(i, e1, BACK - 0.55), B.at(i, e1, BACK), B.at(i, e0, BACK)], UP, UP + 1.02)
                for t in ((m,) if x1 - x0 < 5 else (m - 2.4, m + 2.4)):
                    I.ceil_put(r, "troffer", *B.at(i, t, 1.6), turn)
    return out


def _left(p, q, o):
    return (q[0] - p[0]) * (o[1] - p[1]) - (q[1] - p[1]) * (o[0] - p[0]) > 0


def front(I, B, r, i, x0, x1, kind):
    """The parapet to the bowl: dark grey, with a wooden top and in the suites a narrow counter behind it."""
    a, z = B.at(i, x0, PASS + 0.02), B.at(i, x1, PASS + 0.02)
    s = -1 if _left(a, z, B.at(i, x0, -9)) else 1             # its thickness lies behind it
    high = 0.86 if kind == "open" else 0.94
    slab(r, "arena_greyblock", a, z, UP, UP + high, 0.1 * s)
    slab(r, "arena_maple", a, z, UP + high, UP + high + 0.04, (0.14 if kind == "open" else 0.36) * s)
    solid(I, [B.at(i, x0, PASS), B.at(i, x1, PASS), B.at(i, x1, PASS + 0.2), B.at(i, x0, PASS + 0.2)], UP, UP + 1.0)
