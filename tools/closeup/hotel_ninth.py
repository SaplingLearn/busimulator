"""The glazed top storey of the old hotel at 91 Bay State Road (way/29863053), rebuilt in 2023: eight storeys of brick, and
on them a band of glass under low gables of grey metal, set back from the street behind two small terraces.

The plan is the architect's own drawing of the building taken apart, turned straight; the heights are measured in two photographs of
the river side (refs/survey/kilachand-ninth.md). Everything here is in the building's own plan as the insides use it: u along
the front, v into the building, metres (tools/interiors/_hotel_ninth.py has the rooms, which find their panes by themselves).
"""
import math

from . import kit as K

G = None
KIL = "way/29863053"
BUILDINGS = {KIL}
PLAIN = {"ninth_seam": (104, 110, 114), "ninth_roof": (150, 156, 160), "ninth_frame": (52, 56, 60), "ninth_brick": (132, 74, 60), "ninth_cap": (206, 197, 176)}

ROOF, SILL, EAVE, RISE, FASCIA = 29.41, 30.06, 31.80, 1.10, .36        # the brick's flat roof; the glass; how much higher it is under a ridge; the metal over it
FLAT, BOX = 33.02, 33.42                                               # the flat middle of the link's roof; the metal boxes toward the street
WEST = [(0, 6.9), (7.1, 6.9), (7.1, 4.8), (12.6, 4.8), (12.6, 17.3), (5.45, 17.3), (5.45, 19.7), (0, 19.7)]
EAST = [(29.85, 4.8), (35.7, 4.8), (35.7, 7.0), (43.1, 7.0), (43.1, 19.7), (37.15, 19.7), (37.15, 17.3), (29.85, 17.3)]
WINGS = ((0.0, 12.6), (29.85, 43.1))
RIVER, COURT, STREET = 32.8, 19.85, 7.0                                # v of the river ends, of the link's two long sides
CUT = 2.4                                                              # the corner that is cut off: so much along both walls
EVENING = (16.6, 31.0)                                                 # open day and night, lit until the morning


class Plan:
    """(u, v) -> (east, north). The front is the wall in the middle of the court, as for the insides."""

    def __init__(self, ring):
        a, b = ring[8], ring[9]
        w = K.Wall(a, b)
        self.eu = w.eu if (ring[11][0] - ring[6][0]) * w.eu[0] + (ring[11][1] - ring[6][1]) * w.eu[1] > 0 else (-w.eu[0], -w.eu[1])
        self.ev = (-self.eu[1], self.eu[0])
        at = lambda e: min(p[0] * e[0] + p[1] * e[1] for p in ring)
        self.o = (at(self.eu), at(self.ev))

    def __call__(self, u, v):
        a, b = u + self.o[0], v + self.o[1]
        return (a * self.eu[0] + b * self.ev[0], a * self.eu[1] + b * self.ev[1])


def finish(mesh, b, ctx, vols, top):
    at = Plan(vols[0].rings[0])

    def slab(mat, pts, m=mesh, down=False):
        """A plane of (u, v, y) seen from above, or from below."""
        q = [(*at(u, v), y) for u, v, y in pts]
        area = sum(q[i - 1][0] * p[1] - p[0] * q[i - 1][1] for i, p in enumerate(q))
        q = q if (area > 0) != down else q[::-1]
        m.face(mat, [(x, y, -n) for x, n, y in q])

    def side(p, q, out=.12):
        """The wall from p to q of the plan, `out` of the outline; the building on the left, going round it counterclockwise."""
        return K.Wall(at(*p), at(*q)).out(out)

    def glazed(p, q, n, tops=None, seams=None):
        """A wall of glass in n panes over the brick; tops: its height at a place along it."""
        w = side(p, q)
        tops = tops or (lambda s: EAVE)
        cuts = seams or [w.L * k / n for k in range(n + 1)]
        w.box(mesh, "ninth_cap", -.12, w.L + .12, SILL - .2, SILL - .03, -.05, .1, "ftb")
        for s0, s1 in zip(cuts, cuts[1:]):
            a, z = s0 + .05, s1 - .05
            w.face(mesh, "glass_dark", [(a, SILL, 0), (z, SILL, 0), (z, tops(z), 0), (a, tops(a), 0)])
            if ctx.lit is not None:
                ctx.lit.wall("lit_neutral", w.at(a, .02), w.at(z, .02), SILL + .04, min(tops(a), tops(z)) - .04, (EVENING[0], EVENING[0], EVENING[1], EVENING[1]))
        for s in cuts:
            y = tops(min(max(s, 0), w.L))
            w.rect(mesh, "ninth_frame", max(0, s - .05), min(w.L, s + .05), SILL, y, .0)
            w.box(mesh.close, "ninth_frame", max(0, s - .04), min(w.L, s + .04), SILL, y, 0, .06, "flr")
        w.rect(mesh, "ninth_frame", 0, w.L, SILL - .04, SILL, .01)
        peak = max(cuts, key=tops)
        line = sorted({0, peak if 0 < peak < w.L and tops(peak) > EAVE + .01 else 0, w.L})
        for s0, s1 in zip(line, line[1:]):                              # the metal edge over the glass, along the slope
            y0, y1 = tops(s0), tops(s1)
            w.face(mesh, "ninth_seam", [(s0, y0, .08), (s1, y1, .08), (s1, y1 + FASCIA, .08), (s0, y0 + FASCIA, .08)])
            w.face(mesh, "ninth_seam", [(s0, y0, 0), (s1, y1, 0), (s1, y1, .08), (s0, y0, .08)][::-1])
        return w

    def metal(p, q, y0=ROOF, y1=BOX, windows=()):
        """Standing seams on their side: level joints 0.4 m apart. windows: (from, to, foot, head) along it."""
        w = side(p, q)
        xs = sorted({0.0, w.L, *(s for r in windows for s in r[:2])})
        for a, z in zip(xs, xs[1:]):
            r = next((r for r in windows if r[0] <= a and z <= r[1]), None)
            for lo, hi in ((y0, r[2]), (r[3], y1)) if r else ((y0, y1),):
                w.rect(mesh, "ninth_seam", a, z, lo, hi)
            if r:
                w.rect(mesh, "glass_dark", a + .04, z - .04, r[2] + .04, r[3] - .04, -.04)
                for s0, s1, lo, hi in ((a, a + .05, r[2], r[3]), (z - .05, z, r[2], r[3]), (a, z, r[2], r[2] + .05), (a, z, r[3] - .05, r[3])):
                    w.rect(mesh.detail, "ninth_frame", s0, s1, lo, hi, .012)
        y = y0 + .4
        while y < y1 - .15:
            for a, z in w.spans([(r[0], r[1]) for r in windows if r[2] < y < r[3]]):
                w.box(mesh.detail if y > SILL else mesh.close, "ninth_roof", a, z, y, y + .025, 0, .025, "ft")
            y += .4
        w.box(mesh, "ninth_frame", -.05, w.L + .05, y1 - .08, y1 + .06, -.1, .06, "ftb")

    # the two wings: glass on three sides toward the river, a gable at the end
    for k, (u0, u1) in enumerate(WINGS):
        mid, half = (u0 + u1) / 2, (u1 - u0) / 2
        high = lambda u: EAVE + RISE * (1 - abs(u - mid) / half)
        a = u0 + (CUT if k == 0 else 0)                                 # the west wing's corner on the river is cut off
        n = 5 if k == 0 else 6
        w = side((u1, RIVER), (a, RIVER))
        cuts = [0] + [w.L * i / n for i in range(1, n)] + [w.L]
        ridge = u1 - mid
        cuts[min(range(1, n), key=lambda i: abs(cuts[i] - ridge))] = ridge
        glazed((u1, RIVER), (a, RIVER), n, lambda s: high(u1 - s), cuts)
        if k == 0:
            glazed((CUT, RIVER), (u0, RIVER - CUT), 2, lambda s, c=side((CUT, RIVER), (0, RIVER - CUT)).L: high(CUT * (1 - min(max(s / c, 0), 1))))
        outer, inner = ((u0, RIVER - (CUT if k == 0 else 0)), (u0, 19.7)), ((u1, COURT), (u1, RIVER))
        if k:
            outer, inner = ((u1, 19.7), (u1, RIVER)), ((u0, RIVER), (u0, COURT))
        glazed(*outer, 5 if k == 0 else 6), glazed(*inner, 6)
        # the roof: two slopes, their undersides where they stick out
        far, near, o = RIVER + .45, 17.0, .4
        for e, s in ((u0, -1), (u1, 1)):
            rise = RISE / half
            q = [(mid, near, EAVE + FASCIA + RISE), (mid, far, EAVE + FASCIA + RISE)]
            if k == 0 and s < 0:                                        # over the corner that is cut off
                q += [(u0 + CUT - .1, far, high(u0 + CUT - .1) + FASCIA), (u0 - o, RIVER - CUT + .1, EAVE + FASCIA - rise * o)]
            else:
                q += [(e + s * o, far, EAVE + FASCIA - rise * o)]
            q += [(e + s * o, near, EAVE + FASCIA - rise * o)]
            flat = [(u, v, y) for u, v, y in q]
            slab("ninth_roof", flat), slab("ninth_seam", [(u, v, y - .06) for u, v, y in flat], down=True)
            for i in range(1, len(q) - 1):                              # its edge
                (a0, b0, y0), (a1, b1, y1) = q[i], q[i + 1]
                left = (a1 - a0) * (26 - b0) - (b1 - b0) * (mid - a0) > 0          # the roof on the left of it, the outside on the right
                (a0, b0, y0), (a1, b1, y1) = (q[i], q[i + 1]) if left else (q[i + 1], q[i])
                w = K.Wall(at(a0, b0), at(a1, b1))
                w.face(mesh, "ninth_seam", [(0, y0 - .14, 0), (w.L, y1 - .14, 0), (w.L, y1, 0), (0, y0, 0)])
            for i in range(1, 8):                                       # the seams, from close by
                v = near + 2 + i * 1.9
                if v < far - (3 if k == 0 and s < 0 else .2):
                    x0, x1 = mid + s * .1, e + s * (o - .05)
                    y0, y1 = (EAVE + FASCIA + RISE - abs(x - mid) * rise + .03 for x in (x0, x1))
                    slab("ninth_seam", [(x0, v - .03, y0), (x1, v - .03, y1), (x1, v + .03, y1), (x0, v + .03, y0)], mesh.detail)
    # the link: glass toward the river and the street, a slope up on both sides, a flat middle with four roof lights
    W, E = WINGS[0][1], WINGS[1][0]
    posts = [15.7, 19.3, 23.0, 26.6]
    bays = [W, *posts, E]
    half = sorted([*bays, *[(p + q) / 2 for p, q in zip(bays, bays[1:])]])
    glazed((E, COURT), (W, COURT), 0, None, [E - u for u in half[::-1]])
    glazed((W, STREET), (E, STREET), 0, None, [u - W for u in half])
    x0, x1, o, e = 7.6, 34.9, .35, EAVE + FASCIA
    for v0, v1 in ((COURT, 16.6), (STREET, 10.9)):
        s = 1 if v0 > v1 else -1
        drop = (FLAT - e) / abs(v0 - v1) * o
        slab("ninth_roof", [(x0, v0 + s * o, e - drop), (x1, v0 + s * o, e - drop), (x1, v1, FLAT), (x0, v1, FLAT)])
        slab("ninth_seam", [(W, v0 + s * o, e - drop - .06), (E, v0 + s * o, e - drop - .06), (E, v0, e - .06), (W, v0, e - .06)], down=True)
        p, q = ((E, v0 + s * o), (W, v0 + s * o)) if s > 0 else ((W, v0 + s * o), (E, v0 + s * o))
        K.Wall(at(*p), at(*q)).rect(mesh, "ninth_seam", 0, E - W, e - drop - .14, e - drop)
    slab("ninth_roof", [(x0, 10.9, FLAT), (x1, 10.9, FLAT), (x1, 16.6, FLAT), (x0, 16.6, FLAT)])
    for u in (15.6, 18.6, 23.7, 26.9):
        block(mesh, at, "ninth_seam", (u - .95, 12.6, u + .95, 14.0), FLAT, FLAT + .3, "glass_rail")
    # toward the street: boxes of metal, the lift and the stair in the west one, machines in the east one
    for ring in (WEST, EAST):
        for p, q in zip(ring, ring[1:] + ring[:1]):
            outside = p[0] == q[0] and (p[0] < .1 or p[0] > 43)
            over = min(p[1], q[1]) > 17.2 and not outside               # what shows of them over the roof of the wings
            metal(p, q, EAVE - .3 if over else ROOF, windows=[(2.6, 3.15, 30.3, 31.9), (6.6, 7.15, 30.3, 31.9)] if outside else ())
        slab("ninth_roof", [(u, v, BOX) for u, v in ring])
        ctx.record([at(*p) for p in ring], ROOF, BOX)
    for u0, u1 in WINGS:
        ctx.record([at(u0, 19.7), at(u1, 19.7), at(u1, RIVER), at(u0, RIVER)], ROOF, EAVE + FASCIA + RISE)
    ctx.record([at(W, STREET), at(E, STREET), at(E, COURT), at(W, COURT)], ROOF, FLAT)
    # the two old chimneys, a fan on the west one
    for u in (8.6, 33.0):
        block(mesh, at, "ninth_brick", (u - 1.3, 14.6, u + 1.3, 16.0), BOX - .1, BOX + 1.5, "ninth_cap")
    block(mesh, at, "ninth_frame", (8.1, 14.8, 9.1, 15.8), BOX + 1.5, BOX + 2.0)
    # the terraces at the street: a screen of metal behind the brick's edge
    for line in ([(0.35, 6.8), (0.35, 0.35), (12.35, 0.35), (12.35, 4.7)], [(30.4, 4.7), (30.4, 0.65), (42.75, 0.35), (42.75, 6.9)]):
        for p, q in zip(line, line[1:]):
            w = K.Wall(at(*p), at(*q))
            w.box(mesh, "ninth_seam", 0, w.L, SILL - .1, SILL + .95, -.03, .03, "ft")
            w.rect(mesh, "ninth_seam", 0, w.L, SILL - .1, SILL + .95, .03)
            back = K.Wall(at(*q), at(*p))
            back.rect(mesh, "ninth_seam", 0, back.L, ROOF, SILL + .95, .03)


def block(mesh, at, mat, rect, y0, y1, lid=None):
    u0, v0, u1, v1 = rect
    ring = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    for p, q in zip(ring, ring[1:] + ring[:1]):
        K.Wall(at(*p), at(*q)).rect(mesh, mat, 0, math.dist(p, q), y0, y1)
    q = [at(*p) for p in ring]
    mesh.face(lid or mat, [(x, y1, -n) for x, n in q])
