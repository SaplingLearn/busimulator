"""Coloured windows for churches and halls: what I.window(..., draw=) and I.pane(..., draw=) put in the hole.

Everything is flat shapes of colour: lozenges, borders, medallions with a plain robed figure of a few
patches. No face, no attribute, no lettering. The glass (materials stained_* of _materials.py) shines by
day and lets the sun through; the stone between is solid.
"""
import math

from ._builder import arch_curve, band, clip

LEAD, STEP = "stained_lead", 0.004


def _inner(ring, d):
    """A convex outline, counter-clockwise, moved in by d."""
    out = ring
    for i in range(len(ring)):
        a, b = ring[i - 1], ring[i]
        L = math.dist(a, b)
        if L < 1e-6:
            continue
        n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L)                         # outwards
        out = clip(out, n[0], n[1], n[0] * a[0] + n[1] * a[1] - d)
        if not out:
            return []
    return out


def _cut(p, ring):
    for i in range(len(ring)):
        a, b = ring[i - 1], ring[i]
        n = (b[1] - a[1], a[0] - b[0])
        c = n[0] * a[0] + n[1] * a[1]
        if any(n[0] * x + n[1] * y > c + 1e-9 for x, y in p):
            p = clip(p, n[0], n[1], c)
            if not p:
                return []
    return p


def _flat(m, mat, pts, z):
    m.poly(mat, [(x, y, z) for x, y in pts])


def _circle(x, y, r, n=12, a=0.0):
    return [(x + r * math.cos(a + 2 * math.pi * k / n), y + r * math.sin(a + 2 * math.pi * k / n)) for k in range(n)]


def light_outline(x0, x1, y0, spring, rise, n=5):
    """One light with a pointed head, counter-clockwise."""
    return [(x0, y0), (x1, y0)] + [(x0 + x, y) for x, y in arch_curve("pointed", x1 - x0, spring, rise, n)[::-1]]


def figure(m, x, y, h, z, robe, halo="stained_gold"):
    """A standing robed figure h high, a few flat patches."""
    w = h * 0.24
    _flat(m, robe, [(x - w, y), (x + w, y), (x + w * 0.8, y + h * 0.42), (x + w * 0.95, y + h * 0.66), (x + w * 0.4, y + h * 0.78), (x - w * 0.4, y + h * 0.78), (x - w * 0.95, y + h * 0.66), (x - w * 0.8, y + h * 0.42)], z)
    _flat(m, "stained_gold" if robe != "stained_gold" else "stained_blue", [(x - w * 0.95, y + h * 0.5), (x + w * 0.6, y + h * 0.08), (x + w * 0.9, y + h * 0.08), (x + w * 0.2, y + h * 0.72), (x - w * 0.4, y + h * 0.78)], z + STEP / 2)
    _flat(m, halo, _circle(x, y + h * 0.88, h * 0.13, 10), z)
    _flat(m, "stained_red", _circle(x, y + h * 0.86, h * 0.07, 8), z + STEP / 2)
    _flat(m, "stained_pale", _circle(x, y + h * 0.845, h * 0.05, 6), z + STEP * 0.75)


def lancet(m, ring, z, field, accent, medallions=(), pitch=(0.21, 0.29), border=0.09):
    """Glass in one light (a convex outline, counter-clockwise): lead behind, a border of small squares, a
    field of lozenges in the two colours of `field`, medallions [(y, radius, robe)]."""
    _flat(m, LEAD, ring, z)
    inner = _inner(ring, border)
    if not inner:
        return
    xs, ys = [p[0] for p in inner], [p[1] for p in inner]
    a, b = pitch
    x0, y0 = (min(xs) + max(xs)) / 2, min(ys)
    for j in range(int((max(ys) - y0) / (b / 2)) + 2):
        for i in range(-int((max(xs) - x0) / a) - 1, int((max(xs) - x0) / a) + 2):
            cx, cy = x0 + a * (i + (j % 2) / 2), y0 + b / 2 * j
            p = _cut([(cx - a / 2 + 0.008, cy), (cx, cy - b / 2 + 0.011), (cx + a / 2 - 0.008, cy), (cx, cy + b / 2 - 0.011)], inner)
            if p:
                _flat(m, field[(i * 2 + j) % len(field)] if (i + 3 * j) % 11 else accent, p, z + STEP)
    k = 0
    for i in range(len(ring)):                            # the border, square by square along the edge
        p, q = ring[i - 1], ring[i]
        L = math.dist(p, q)
        n = max(1, round(L / 0.16))
        d = ((q[0] - p[0]) / L, (q[1] - p[1]) / L) if L > 1e-6 else (0, 0)
        for t in range(n):
            s0, s1 = L * t / n + 0.006, L * (t + 1) / n - 0.006
            if s1 - s0 < 0.02:
                continue
            e = [(p[0] + d[0] * s - d[1] * o, p[1] + d[1] * s + d[0] * o) for s, o in ((s0, 0.012), (s1, 0.012), (s1, border - 0.012), (s0, border - 0.012))]
            _flat(m, (accent, "stained_pale", field[0])[k % 3], e, z + STEP)
            k += 1
    for y, r, robe in medallions:
        x = (min(xs) + max(xs)) / 2
        _flat(m, LEAD, _circle(x, y, r + 0.02, 16), z + 2 * STEP)
        _flat(m, "stained_gold", _circle(x, y, r, 16), z + 3 * STEP)
        _flat(m, "stained_navy" if field[0] != "stained_navy" else "stained_red", _circle(x, y, r * 0.84, 16), z + 4 * STEP)
        figure(m, x, y - r * 0.66, r * 1.34, z + 5 * STEP, robe)


def quatrefoil(m, x, y, r, z, mats, stone=None, d=0.05):
    """Four lobes round a middle, `r` from the centre to the edge of a lobe; stone: a moulding round it."""
    q = r * 0.5
    for k in range(4):
        a = math.pi / 2 * k
        cx, cy = x + q * math.cos(a), y + q * math.sin(a)
        _flat(m, mats[k % 2], _circle(cx, cy, q, 12), z + STEP * (1 + k % 2))
        _flat(m, "stained_pale", _circle(cx, cy, q * 0.45, 8), z + STEP * 3)
    _flat(m, "stained_gold", _circle(x, y, q * 0.62, 10), z + STEP * 4)
    if stone:
        for k in range(4):
            a = math.pi / 2 * k
            cx, cy = x + q * math.cos(a), y + q * math.sin(a)
            arc = [(cx + q * math.cos(t), cy + q * math.sin(t)) for t in (a + math.pi * 0.62 - math.pi * 1.24 * i / 7 for i in range(8))]
            band(m, stone, arc, 0.05, z - 0.02, z + d)


def two_lights(field, accent, robes, stone, spring=0.62):
    """draw() for a tall pointed window: two lights under a quatrefoil in stone tracery, two medallions a
    light. field: two or more materials; robes: four, for the medallions."""
    def draw(m, o):
        W, y0, y1 = o.w, o.y0, o.y1
        H, half = y1 - y0, W / 2
        z = -o.gap + 0.08
        rise = min(H * 0.4, W * 1.03)
        jamb, mid = 0.07, 0.15
        w = (W - 2 * jamb - mid) / 2
        head = w * 0.95
        s = y1 - rise - head * 0.28                              # where the lights spring
        plate = [(0.0, s), (W, s)] + arch_curve("pointed", W, y1 - rise, rise, 8)[::-1]
        m.poly(stone, [(x, y, z - 0.015) for x, y in plate])
        for x0, x1 in ((0.0, jamb), (W - jamb, W), (half - mid / 2, half + mid / 2)):
            m.box(stone, x0, y0, z - 0.03, x1, s, z + 0.07, "-y")
        m.box(stone, 0, y0, z - 0.03, W, y0 + 0.08, z + 0.07, "-y")
        for i, x0 in enumerate((jamb, jamb + w + mid)):
            ring = light_outline(x0, x0 + w, y0 + 0.08, s, head)
            lancet(m, ring, z, field, accent, [(y0 + (s - y0) * 0.27, w * 0.36, robes[i]), (y0 + (s - y0) * 0.68, w * 0.36, robes[2 + i])])
            band(m, stone, [(x0 + a, b) for a, b in arch_curve("pointed", w, s, head, 5)], 0.05, z - 0.02, z + 0.07)
        quatrefoil(m, half, s + head + 0.42 * (y1 - s - head), min(half * 0.44, 0.36 * (y1 - s - head) + 0.12), z, (accent, field[0]), stone, 0.07)
        # the sill slopes in, so that the light falls down into the room
        m.quad(stone, (0, y0, 0), (W, y0, 0), (W, y0 + 0.28, -o.gap + 0.1), (0, y0 + 0.28, -o.gap + 0.1))
    return draw


def rose(stone, petals=12, main=("stained_blue", "stained_red"), small="stained_green"):
    """draw() for a round window in a square hole: petals round a small circle, a ring of roundels."""
    def draw(m, o):
        r, cx, cy, z = o.w / 2, o.w / 2, (o.y0 + o.y1) / 2, -o.gap + 0.08
        n = 32
        pts = [(cx + r * math.cos(t), cy + r * math.sin(t)) for t in (2 * math.pi * k / n for k in range(n + 1))]
        for (xa, ya), (xb, yb) in zip(pts, pts[1:]):                  # the wall round it, and the reveal
            e = o.y1 if ya + yb > 2 * cy else o.y0
            q = [(xa, ya, 0), (xa, e, 0), (xb, e, 0), (xb, yb, 0)]
            m.quad(o.a.o["wall"], *q)
            m.quad(stone, (xa, ya, 0), (xb, yb, 0), (xb, yb, -o.gap), (xa, ya, -o.gap))
        band(m, stone, pts[-1:0:-1], 0.09, 0.0, 0.05, closed=True)
        _flat(m, stone, _circle(cx, cy, r, 24), z - 0.015)
        r0, r1 = r * 0.2, r * 0.74
        for k in range(petals):
            a, h = 2 * math.pi * k / petals, math.pi / petals
            pt = lambda q, t: (cx + q * math.cos(t), cy + q * math.sin(t))
            g = 0.025
            ring = [pt(r0 + g, a - h * 0.62), pt(r1 * 0.8, a - h * 0.8), pt(r1 * 0.95, a - h * 0.5), pt(r1, a), pt(r1 * 0.95, a + h * 0.5), pt(r1 * 0.8, a + h * 0.8), pt(r0 + g, a + h * 0.62)]
            _flat(m, LEAD, ring, z)
            _flat(m, main[k % 2], _inner(ring, 0.018), z + STEP)
            _flat(m, "stained_navy", _inner(ring, 0.07), z + 2 * STEP)
            _flat(m, "stained_pale", _circle(*pt(r1 * 0.72, a), 0.06, 8), z + 3 * STEP)
            _flat(m, small if k % 2 else "stained_gold", _circle(*pt(r * 0.87, a + h), r * 0.085, 10), z + STEP)
        _flat(m, LEAD, _circle(cx, cy, r0, 16), z)
        _flat(m, "stained_gold", _circle(cx, cy, r0 - 0.03, 16), z + STEP)
        _flat(m, "stained_red", _circle(cx, cy, r0 * 0.5, 10), z + 2 * STEP)
    return draw


def lit_lancets(n, stone, field=("stained_blue", "stained_navy"), accent="stained_red"):
    """draw() for n narrow lights side by side in one hole."""
    def draw(m, o):
        z = -o.gap + 0.05
        m.quad(stone, (0, o.y0, z - 0.01), (o.w, o.y0, z - 0.01), (o.w, o.y1, z - 0.01), (0, o.y1, z - 0.01))
        w = o.w / n - 0.12
        for k in range(n):
            x = o.w * (k + 0.5) / n
            lancet(m, light_outline(x - w / 2, x + w / 2, o.y0 + 0.06, o.y1 - 0.08 - w * 0.9, w * 0.9), z, field, accent, [(o.y0 + (o.y1 - o.y0) * 0.45, w * 0.36, ("stained_red", "stained_green", "stained_gold")[k % 3])], pitch=(0.14, 0.19), border=0.05)
    return draw
