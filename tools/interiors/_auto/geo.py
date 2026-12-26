"""Rings on a plan: where two of them meet, and a cell of a floor cut to the building's outline."""
import math

from .._builder import area, seg_dist
from .._facade import _inside

E = 1e-7


def inset(ring, d):
    """A ring moved d inwards, edge by edge (counter-clockwise)."""
    if area(ring) < 0:
        ring = ring[::-1]
    n, out = len(ring), []
    for i in range(n):
        a, b, c = ring[i - 1], ring[i], ring[(i + 1) % n]
        e, f = _unit(a, b), _unit(b, c)
        n0, n1 = (-e[1], e[0]), (-f[1], f[0])
        k = 1 + n0[0] * n1[0] + n0[1] * n1[1]
        out.append((b[0] + (n0[0] + n1[0]) * d / k, b[1] + (n0[1] + n1[1]) * d / k) if k > 0.05 else (b[0] + n0[0] * d, b[1] + n0[1] * d))
    return out


def notch(ring, u, v, out, half, more):
    """The ring with a step inwards round (u, v), a point that lies behind one of its walls (out: the way out of that wall)."""
    for i in range(len(ring)):
        a, b = ring[i - 1], ring[i]
        L, d = math.dist(a, b), _unit(a, b)
        n = (-d[1], d[0])
        t, g = (u - a[0]) * d[0] + (v - a[1]) * d[1], (u - a[0]) * n[0] + (v - a[1]) * n[1]
        if n[0] * out[0] + n[1] * out[1] > -0.97 or not 0.0 <= t <= L or not 0.02 < g + more < 3.0 or L < 1.6:
            continue
        lo, hi, g = max(0.2, t - half), min(L - 0.2, t + half), g + more
        P = lambda t, z: (a[0] + d[0] * t + n[0] * z, a[1] + d[1] * t + n[1] * z)
        return ring[:i] + [P(lo, 0), P(lo, g), P(hi, g), P(hi, 0)] + ring[i:]
    return ring


def _unit(a, b):
    L = math.dist(a, b) or 1.0
    return (b[0] - a[0]) / L, (b[1] - a[1]) / L


def meet(p, q, a, b):
    """How far along p-q it crosses a-b (0..1), or None."""
    dx, dy, ex, ey = q[0] - p[0], q[1] - p[1], b[0] - a[0], b[1] - a[1]
    k = dx * ey - dy * ex
    if abs(k) < 1e-12:
        return None
    t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / k
    s = ((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / k
    return t if -E <= t <= 1 + E and -E <= s <= 1 + E else None


def common(A, B):
    """The rings two simple rings have in common, largest first."""
    A, B = [r if area(r) > 0 else r[::-1] for r in (A, B)]
    segs = []
    for X, Y, first in ((A, B, True), (B, A, False)):
        for i in range(len(X)):
            p, q = X[i - 1], X[i]
            ts = sorted({0.0, 1.0, *(min(1.0, max(0.0, t)) for j in range(len(Y)) for t in (meet(p, q, Y[j - 1], Y[j]),) if t is not None)})
            for s, t in zip(ts, ts[1:]):
                if t - s < 1e-9:
                    continue
                a, b = [(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k) for k in (s, t)]
                m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                on = [j for j in range(len(Y)) if seg_dist(m, Y[j - 1], Y[j]) < 1e-6]
                if on:
                    u, v = _unit(p, q), _unit(Y[on[0] - 1], Y[on[0]])
                    if not first or u[0] * v[0] + u[1] * v[1] < 0:
                        continue
                elif not _inside(Y, m):
                    continue
                if math.dist(a, b) > 1e-6:
                    segs.append((a, b))
    key = lambda p: (round(p[0], 4), round(p[1], 4))
    start = {}
    for s in segs:
        start.setdefault(key(s[0]), []).append(s)
    rings = []
    while start:
        k = min(start)
        ring, at = [], k
        while at in start:
            a, b = start[at].pop()
            if not start[at]:
                del start[at]
            ring.append(a)
            at = key(b)
        if len(ring) > 2:
            rings.append(tidy(ring))
    return sorted((r for r in rings if len(r) > 2 and area(r) > 0.05), key=lambda r: -area(r))


def tidy(ring, near=0.03):
    """Without points that lie on one another or on a straight wall."""
    again = True
    ring = [p for i, p in enumerate(ring) if math.dist(p, ring[i - 1]) > near]
    while again and len(ring) > 3:
        again = False
        for i in range(len(ring)):
            if seg_dist(ring[i], ring[i - 1], ring[(i + 1) % len(ring)]) < 0.004:
                del ring[i]
                again = True
                break
    return ring


def clip(poly, a, b, c):
    """The part of a convex polygon where a*u + b*v <= c."""
    out = []
    for i in range(len(poly)):
        p, q = poly[i - 1], poly[i]
        dp, dq = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if (dp < 0) != (dq < 0):
            t = dp / (dp - dq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        if dq <= 0:
            out.append(q)
    return out


def chord(ring, axis, at):
    """The stretches of the line u = at (axis 0) or v = at (axis 1) that lie inside a ring."""
    ts = []
    for i in range(len(ring)):
        p, q = ring[i - 1], ring[i]
        if (p[axis] < at) != (q[axis] < at):
            ts.append(p[1 - axis] + (q[1 - axis] - p[1 - axis]) * (at - p[axis]) / (q[axis] - p[axis]))
    ts.sort()
    return list(zip(ts[::2], ts[1::2]))
