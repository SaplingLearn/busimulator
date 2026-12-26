"""The shape grammar of the background houses, second part: masses and roofs (the rules are in grammar.py).

    Side(a, b)             a wall seen from outside: metres along it from the left, up, and out of it
    simpler(ring, fixed)   an outline without the jogs that cost a wall each and that nobody misses
    rects(ring)            a rectilinear outline as its main block and wings
    gable, hip, gambrel    roofs over those, wings cutting into the main one
    dormer(...)            a dormer on such a slope

Outlines are pairs of metres (east, north), counter-clockwise, so the street is to the right of an edge.
"""
import math

G = None


class Side:
    """A wall from a to b with the outside on the right: s runs from the left as seen from there."""
    __slots__ = ("a", "b", "L", "u", "n")

    def __init__(self, a, b):
        self.a, self.b, self.L = a, b, math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-6
        self.u = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L)
        self.n = (self.u[1], -self.u[0])

    def p(self, s, o=0.0):
        return self.a[0] + self.u[0] * s + self.n[0] * o, self.a[1] + self.u[1] * s + self.n[1] * o

    def at(self, s, y, o=0.0):
        x, z = self.p(s, o)
        return x, y, -z

    def cut(self, s0, s1, o=0.0, o1=None):
        """The wall between two places, each so far out (a slanting one when they differ)."""
        return Side(self.p(s0, o), self.p(s1, o if o1 is None else o1))

    def s(self, q):
        return (q[0] - self.a[0]) * self.u[0] + (q[1] - self.a[1]) * self.u[1]

    # ---- pieces on it
    def quad(self, m, mat, s0, s1, y0, y1, o=0.0, uv=None):
        q = [self.at(s0, y0, o), self.at(s1, y0, o), self.at(s1, y1, o), self.at(s0, y1, o)]
        m.face(mat, q, uv and [(uv[0], uv[2]), (uv[1], uv[2]), (uv[1], uv[3]), (uv[0], uv[3])])

    def box(self, m, mat, s0, s1, y0, y1, o0, o1, sides="f"):
        """f front, t top, b underside, l and r the ends."""
        P = self.at
        if "f" in sides:
            m.face(mat, [P(s0, y0, o1), P(s1, y0, o1), P(s1, y1, o1), P(s0, y1, o1)])
        if "t" in sides:
            m.face(mat, [P(s0, y1, o1), P(s1, y1, o1), P(s1, y1, o0), P(s0, y1, o0)])
        if "b" in sides:
            m.face(mat, [P(s0, y0, o0), P(s1, y0, o0), P(s1, y0, o1), P(s0, y0, o1)])
        if "l" in sides:
            m.face(mat, [P(s0, y0, o0), P(s0, y0, o1), P(s0, y1, o1), P(s0, y1, o0)])
        if "r" in sides:
            m.face(mat, [P(s1, y0, o1), P(s1, y0, o0), P(s1, y1, o0), P(s1, y1, o1)])


def offset_path(path, d):
    """An open line of plan points moved d to its right, its corners mitred."""
    out = []
    for i, p in enumerate(path):
        n = [G.right_normal(path[k], path[k + 1]) for k in (i - 1, i) if 0 <= k < len(path) - 1]
        mx, my = n[0][0] + n[-1][0], n[0][1] + n[-1][1]
        ml = math.hypot(mx, my) or 1.0
        k = d / max(0.4, (mx * n[0][0] + my * n[0][1]) / ml)
        out.append((p[0] + mx / ml * k, p[1] + my / ml * k))
    return out


# ---- outlines --------------------------------------------------------------------------------------

def _cross(a, b, c):
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])


def _meet(p, q, a, b):
    """Where the lines pq and ab cross, or None."""
    dx, dy, ex, ey = q[0] - p[0], q[1] - p[1], b[0] - a[0], b[1] - a[1]
    d = dx * ey - dy * ex
    if abs(d) < 0.2 * math.hypot(dx, dy) * math.hypot(ex, ey):
        return None
    t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / d
    return p[0] + dx * t, p[1] + dy * t


NOTCH = 2.6
IN, OUTWARD = 0.74, 0.2     # m: how far a wall may step back from the mapped outline, and forward (what collision and occlusion allow)


def simpler(ring, fixed, back=IN, forth=OUTWARD):
    """The outline with its small steps taken out, and for each of its walls the number of the one it was.
    fixed: which of them must stay as they are (a neighbour's wall, a bay on the street). A wall moves back by
    at most `back`, forward by at most `forth`."""
    r, f, area = list(ring), list(enumerate(fixed)), abs(G.signed_area(ring))
    i = 0
    while i < len(r) and len(r) > 6:                # a light well no wider than NOTCH is closed in front
        n = len(r)
        a, p, q, t, s, b = (r[(i + k) % n] for k in range(-1, 5))
        if G.dist(p, s) <= NOTCH and not any(f[(i + k) % n][1] for k in range(3)) and _cross(a, p, q) > 0 > _cross(p, q, t) and _cross(q, t, s) < 0 < _cross(t, s, b):
            m, o = G.right_normal(a, p), G.right_normal(s, b)
            if m[0] * o[0] + m[1] * o[1] > 0.96 and G.point_seg_dist(p, s, (2 * s[0] - b[0], 2 * s[1] - b[1]))[0] < IN:
                gone = {(i + 1) % n, (i + 2) % n}
                f[i] = f[i - 1][0], False
                r, f, i = [v for k, v in enumerate(r) if k not in gone], [v for k, v in enumerate(f) if k not in gone], -1
        i += 1
    while len(r) > 4:
        n, best = len(r), None
        for i in range(n):
            h, j, k = (i - 1) % n, (i + 1) % n, (i + 2) % n
            if not f[h][1] and not f[i][1]:                           # a corner that hardly stands out
                off = G.point_seg_dist(r[i], r[h], r[j])[0]
                if off <= (back if _cross(r[h], r[i], r[j]) > 0 else forth) * 0.8 and (best is None or off < best[0]):
                    long = f[h] if G.dist(r[h], r[i]) >= G.dist(r[i], r[j]) else f[i]
                    best = off, [q for t, q in enumerate(r) if t != i], [long if t == h else q for t, q in enumerate(f) if t != i]
            step = G.dist(r[i], r[j])                           # a step between two walls that run the same way
            if step > back or f[i][1] or best and step >= best[0]:
                continue
            a, b = G.right_normal(r[h], r[i]), G.right_normal(r[j], r[k])
            if a[0] * b[0] + a[1] * b[1] < 0.96:
                continue
            R, F = r[h:] + r[:h], f[h:] + f[:h]                 # the first wall is R[0] to R[1], the second R[2] to R[3]
            if _cross(R[0], R[1], R[2]) > 0 and not F[0][1] and not F[-1][1]:     # the second lies farther in: the first steps back to it
                q = _meet(R[2], R[3], R[-1], R[0])
                if q and G.dist(q, R[0]) < 2 * back:
                    best = step, [q] + R[3:], F[2:]
            elif _cross(R[0], R[1], R[2]) < 0 and not F[2][1] and not F[3][1]:
                q = _meet(R[0], R[1], R[3], R[4 % n])
                if q and G.dist(q, R[3]) < 2 * back:
                    best = step, [R[0], q] + R[4:], F[:1] + F[3:]
        if best is None or abs(abs(G.signed_area(best[1])) - area) > 0.09 * area:
            break
        r, f = best[1], best[2]
    return r, [i for i, _ in f]


def rects(ring, loose=False):
    """(centre, eu, ev, [(u0, u1, v0, v1), ...]): the outline as rectangles, the main block first; None when
    it is not made of right angles or needs more than four. loose: bays and slanting corners are cut off."""
    c, eu, ev, hu, hv = G.obb(ring)
    P = [((q[0] - c[0]) * eu[0] + (q[1] - c[1]) * eu[1], (q[0] - c[0]) * ev[0] + (q[1] - c[1]) * ev[1]) for q in ring]
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        du, dv = abs(b[0] - a[0]), abs(b[1] - a[1])
        if min(du, dv) > 0.7 and min(du, dv) > 0.16 * max(du, dv) and not (loose and max(du, dv) < 3.4):
            return None

    def lines(vals):
        out = []
        for x in sorted(vals):
            if out and x - out[-1][-1] < (1.3 if loose else 0.6):
                out[-1].append(x)
            else:
                out.append([x])
        return [sum(g) / len(g) for g in out]
    us, vs = lines([q[0] for q in P]), lines([q[1] for q in P])
    if len(us) > 9 or len(vs) > 9:
        return None
    free = {(i, j) for i in range(len(us) - 1) for j in range(len(vs) - 1)
            if G.point_in_ring(((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2), P)}
    out, total = [], abs(G.signed_area(ring))
    while free and len(out) < 4:
        best = None
        for i0, j0 in free:
            for i1 in range(i0, len(us) - 1):
                if (i1, j0) not in free:
                    break
                for j1 in range(j0, len(vs) - 1):
                    if any((i, j1) not in free for i in range(i0, i1 + 1)):
                        break
                    a = (us[i1 + 1] - us[i0]) * (vs[j1 + 1] - vs[j0])
                    if best is None or (a, -i0, -j0) > best[0]:
                        best = (a, -i0, -j0), (i0, i1, j0, j1)
        i0, i1, j0, j1 = best[1]
        free -= {(i, j) for i in range(i0, i1 + 1) for j in range(j0, j1 + 1)}
        q = us[i0], us[i1 + 1], vs[j0], vs[j1 + 1]
        if not out and min(q[1] - q[0], q[3] - q[2]) < 3.4:
            return None
        out.append(q)
    if free and not loose or abs(sum((q[1] - q[0]) * (q[3] - q[2]) for q in out) - total) > (0.2 if loose else 0.07) * total:
        return None
    return c, eu, ev, out


# ---- roofs -----------------------------------------------------------------------------------------

class Slopes:
    """One block's roof: a frame with r along the ridge and w to its left, over the point o at height y."""

    def __init__(self, o, er, y):
        self.o, self.er, self.ew, self.y = o, er, (-er[1], er[0]), y

    def at(self, r, w, h):
        return (self.o[0] + self.er[0] * r + self.ew[0] * w, self.y + h, -(self.o[1] + self.er[1] * r + self.ew[1] * w))


def gable(mesh, cover, T, r0, r1, half, pitch, e, ends, wall, into=None):
    """A gabled roof between r0 and r1. e: metres it stands over the wall on the side of w < 0 and of w > 0; ends:
    likewise over each end (None: that end runs into another roof, `into`: that one's pitch, or 0 for a wall).
    wall(T, r, to, half, rise): draws the gable at a free end."""
    rise = half * pitch
    for r, over, to in ((r0, ends[0], -1), (r1, ends[1], 1)):
        if over is not None:
            wall(T, r, to, half, rise)
    for s, out in ((-1, e[0]), (1, e[1])):
        W, low, q = s * (half + out), -out * pitch, []
        for r, over, to in ((r0, ends[0], -1), (r1, ends[1], 1)):
            q.append((r + to * (over if over is not None else low / into if into else 0.0), r + to * (over if over is not None else rise / into if into else 0.0)))
        (a, A), (b, B) = q[::-s]
        mesh.face(cover, [T.at(a, W, low), T.at(b, W, low), T.at(B, 0, rise), T.at(A, 0, rise)])
    return rise


def hip(mesh, cover, T, r0, r1, half, pitch, e, flat=None, top="roof_dark"):
    """A hipped roof; `flat`: cut off level at that height (a mansard)."""
    rise = min(half * pitch, flat or 99.0)
    low, W, back = -e * pitch, half + e, rise / pitch
    a, b, w = r0 - e, r1 + e, half - back
    A, B, C, D = T.at(a, -W, low), T.at(b, -W, low), T.at(b, W, low), T.at(a, W, low)
    p, q = r0 + back, r1 - back
    if q - p < 0.05:
        p = q = (p + q) / 2
    if w < 0.05:
        R, S = T.at(p, 0, rise), T.at(q, 0, rise)
        mesh.face(cover, [A, B, S, R] if p != q else [A, B, S])
        mesh.face(cover, [C, D, R, S] if p != q else [C, D, R])
        mesh.face(cover, [B, C, S])
        mesh.face(cover, [D, A, R])
        return rise
    P = [T.at(p, -w, rise), T.at(q, -w, rise), T.at(q, w, rise), T.at(p, w, rise)]
    for i, (c, d) in enumerate(((A, B), (B, C), (C, D), (D, A))):
        mesh.face(cover, [c, d, P[(i + 1) % 4], P[i]])
    mesh.face(top, P)
    return rise


def gambrel(mesh, cover, T, r0, r1, half, rise, e, ends, tint):
    """The Dutch roof: steep below, shallow above; both ends free."""
    k, kh = half * 0.62, rise * 0.68
    a, b, W, low = r0 - ends, r1 + ends, half + e, -e * kh / (half - k)
    for s in (-1, 1):
        for (w0, h0), (w1, h1) in (((W, low), (k, kh)), ((k, kh), (0, rise))):
            q = [T.at(a, s * w0, h0), T.at(b, s * w0, h0), T.at(b, s * w1, h1), T.at(a, s * w1, h1)]
            mesh.face(cover, q if s < 0 else [q[1], q[0], q[3], q[2]])
    foot = half + 0.06 * (half - k) / kh            # of the end walls, behind the top of the walls below (grammar.py: _gable_end)
    for r, s in ((r1, 1), (r0, -1)):
        mesh.face(tint, [T.at(r - s * 0.008, -s * foot, -0.06), T.at(r - s * 0.008, s * foot, -0.06), T.at(r, s * k, kh), T.at(r, 0, rise), T.at(r, -s * k, kh)])
    return rise


def dormer(mesh, m, T, r, s, half, pitch, width, back, tall, cover, cheek, front, trim, form="gable"):
    """A dormer in the middle r of the slope on side s (-1 or 1): its front `back` m in from the wall, `tall` m
    high; front(a, b, y0, y1) draws the wall with the window between two plan points."""
    y0, d = back * pitch, width / 2
    y1 = y0 + tall
    peak = y1 + (width * 0.42 if form == "gable" else 0.0)
    if (peak if form == "gable" else y1 + 0.35) > half * pitch - 0.1 or y1 / pitch > half:
        return False
    w = lambda deep: s * (half - deep)
    L, R = r + s * d, r - s * d                     # left and right as seen from outside
    A, B = T.at(L, w(back), y0), T.at(R, w(back), y0)
    C, D = T.at(R, w(back), y1), T.at(L, w(back), y1)
    front(A, B, C, D)
    in1 = y1 / pitch
    mesh.face(cheek, [T.at(L, w(in1), y1), A, D])
    mesh.face(cheek, [B, T.at(R, w(in1), y1), C])
    out, side = back - 0.02, 0.02 * (1 if s < 0 else -1)          # hardly over its walls: nothing closes it below
    if form == "gable":
        drop = 0.02 * 0.84
        p, q = T.at(r, w(out), peak), T.at(r, w(peak / pitch), peak)
        mesh.face(cover, [T.at(L - side, w(in1), y1 - drop), T.at(L - side, w(out), y1 - drop), p, q])
        mesh.face(cover, [T.at(R + side, w(out), y1 - drop), T.at(R + side, w(in1), y1 - drop), q, p])
        mesh.face(cheek if trim is None else trim, [D, C, T.at(r, w(back), peak)])
    else:                                           # a shed: one plane, shallower than the roof
        h = min(y1 + 0.45, half * pitch - 0.05)
        mesh.face(cover, [T.at(L - side, w(out), y1), T.at(R + side, w(out), y1), T.at(R + side, w(h / pitch), h), T.at(L - side, w(h / pitch), h)])
    return True
