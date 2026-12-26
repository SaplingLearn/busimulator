"""What carries a hall and what hangs under its ceiling: columns on the building's grid, beams, joists, air ducts, sprinkler
lines, rooflights. Drawn into the room, where doors, stairs and voids leave room for it."""
import math

from .._builder import seg_dist
from .. import _checks
from . import geo

OPEN = ("hall", "studio", "shop", "sale", "office", "garage", "stage", "store", "class")


def grid_of(P):
    if P.grid is None:
        nu, nv = max(1, round(P.W / 7.2)), max(1, round(P.D / 7.2))
        P.grid = [P.W * i / nu for i in range(1, nu)], [P.D * i / nv for i in range(1, nv)]
    return P.grid


def _runs(r, axis, at):
    """The stretches of a line under the ceiling, without the holes of stairs and voids."""
    out = []
    for lo, hi in geo.chord(r.ring, axis, at):
        cuts = sorted((q[1 - axis] - 0.1, q[3 - axis] + 0.1) for q in r.ceil_voids if q[axis] - 0.2 < at < q[axis + 2] + 0.2)
        x = lo
        for a, b in cuts:
            if a > x + 0.4:
                out.append((x, min(a, hi)))
            x = max(x, b)
        if hi > x + 0.4:
            out.append((x, hi))
    return out


def draw(P, c):
    r, I, L, o = c.room, P.I, P.look, c.o
    cat = P.uses[c.use].get("cat", "office")
    full = r.h > c.F.h - 0.3
    m = I.mesh(r)
    top = r.y + r.h
    us, vs = grid_of(P)
    if r.area > 48 and cat not in ("way", "wash", "stair") and o.get("columns", True) and L["columns"]:
        for u in us:
            for v in vs:
                column(P, c, u, v)
    if not full or cat not in OPEN:
        return
    if o.get("roof"):
        roof(P, c, o["roof"])
        return
    kind = o.get("beams", L["beams"])
    if kind and r.area > 40:
        depth, wide = {"concrete": (0.42, 0.34), "steel": (0.36, 0.2), "wood": (0.38, 0.26)}[kind]
        depth = min(depth, max(0.2, r.h - 2.75))
        mat = L["beam_mat"]
        u0, v0, u1, v1 = r.rect
        axis = o.get("beam_axis", L.get("beam_axis", 0))
        c.under = depth
        for x in (us, vs)[axis]:
            for lo, hi in _runs(r, axis, x):
                if hi - lo < 1.5 or min(abs(x - (u0, v0)[axis]), abs(x - (u1, v1)[axis])) < 0.25:
                    continue
                q = (x - wide / 2, lo, x + wide / 2, hi) if axis == 0 else (lo, x - wide / 2, hi, x + wide / 2)
                if kind == "steel":
                    w = wide / 2
                    a, b = (q[0], q[1]), (q[2], q[3])
                    m.box(mat, a[0], top - 0.03, a[1], b[0], top, b[1], "+y")
                    m.box(mat, a[0], top - depth, a[1], b[0], top - depth + 0.03, b[1])
                    if axis == 0:
                        m.box(mat, x - 0.015, top - depth + 0.03, lo, x + 0.015, top - 0.03, hi, "+y-y")
                    else:
                        m.box(mat, lo, top - depth + 0.03, x - 0.015, hi, top - 0.03, x + 0.015, "+y-y")
                else:
                    m.box(mat, q[0], top - depth, q[1], q[2], top, q[3], "+y")
        if kind != "concrete":                       # joists across them
            pitch = 2.4 if kind == "steel" else 1.25
            lo, hi = ((v0, v1), (u0, u1))[axis]
            n = min(44, int((hi - lo) / pitch))
            for i in range(1, n):
                x = lo + (hi - lo) * i / n
                for a, b in _runs(r, 1 - axis, x):
                    q = (a, x - 0.045, b, x + 0.045) if axis == 0 else (x - 0.045, a, x + 0.045, b)
                    m.box(mat, q[0], top - 0.2, q[1], q[2], top, q[3], "+y")
    if L["duct"] and r.area > 55 and r.h > 3.0 and o.get("duct", True) and cat != "class":
        duct(P, c)


def column(P, c, u, v):
    I, r, L = P.I, c.room, P.look
    s = L["column"] / 2
    if not r.holds((u, v)) or min(seg_dist((u, v), *r.edge(e)[:2]) for e in range(len(r.ring))) < s + 0.32:
        return
    ring = [(u - s, v - s), (u + s, v - s), (u + s, v + s), (u - s, v + s)]
    if any(y1 > r.y + 0.1 and y0 < r.y + r.h - 0.1 and _checks.overlap(ring, q, 0.0) for q, y0, y1, _ in (*I.zones, *I.solids)):
        return
    if any(q[0] - 0.4 < u < q[2] + 0.4 and q[1] - 0.4 < v < q[3] + 0.4 for q in (*r.floor_voids, *r.ceil_voids)):
        return
    for e, ops in r.openings.items():                 # not in the way of a door
        a, b, len_, d, n = r.edge(e)
        t, z = (u - a[0]) * d[0] + (v - a[1]) * d[1], (u - a[0]) * n[0] + (v - a[1]) * n[1]
        for t0, t1, y0, y1, o in ops:
            if o.kind != "window" and y0 < r.y + 0.8 and t0 - s - 0.1 < t < t1 + s + 0.1 and z < 1.5 + s:
                return
    m, mat, y0, y1, kind = I.mesh(r), L["column_mat"], r.y, r.y + r.h, c.o.get("column", L["columns"])
    if kind == "mushroom":
        m.lathe(mat, u, v, [(s * 1.25, y0), (s * 1.25, y0 + 0.18), (s, y0 + 0.2), (s, y1 - 1.0), (s * 1.12, y1 - 0.98), (s * 1.12, y1 - 0.9), (s * 1.3, y1 - 0.8), (s * 3.6, y1 - 0.14)], 12, False)
        k = s * 4.1
        m.box(mat, u - k, y1 - 0.14, v - k, u + k, y1, v + k, "+y")
    elif kind == "square":
        m.box(mat, u - s, y0, v - s, u + s, y1, v + s, "+y-y")
        m.box(mat, u - s * 1.5, y1 - 0.5, v - s * 1.5, u + s * 1.5, y1 - 0.4, v + s * 1.5)
        m.box(mat, u - s * 1.9, y1 - 0.4, v - s * 1.9, u + s * 1.9, y1 - 0.3, v + s * 1.9, "+y")
    elif kind == "round":
        m.cyl(mat, u, v, y0, y1, s * 0.8, n=12, caps=False)
        m.cyl("steel_dark", u, v, y0, y0 + 0.02, s * 1.3, n=8)
        m.box(mat, u - s * 1.2, y1 - 0.46, v - s * 1.2, u + s * 1.2, y1 - 0.4, v + s * 1.2)
    elif kind == "steel":
        w = s * 0.75
        m.box(mat, u - w, y0, v - w, u + w, y1, v - w + 0.03, "+y-y")
        m.box(mat, u - w, y0, v + w - 0.03, u + w, y1, v + w, "+y-y")
        m.box(mat, u - 0.012, y0, v - w + 0.03, u + 0.012, y1, v + w - 0.03, "+y-y+z-z")
        m.box("steel_dark", u - w - 0.06, y0, v - w - 0.06, u + w + 0.06, y0 + 0.025, v + w + 0.06)
    elif kind == "wood":
        m.box(mat, u - s * 0.8, y0, v - s * 0.8, u + s * 0.8, y1 - 0.6, v + s * 0.8, "+y-y")
        m.box(mat, u - s * 0.8, y1 - 0.6, v - s * 2.6, u + s * 0.8, y1 - 0.38, v + s * 2.6)
        m.box("iron_black", u - s * 0.84, y1 - 0.75, v - s * 0.84, u + s * 0.84, y1 - 0.66, v + s * 0.84)
    if P.uses[c.use].get("cat") == "garage":
        q = s * (0.82 if kind in ("steel", "wood") else 1.04)
        m.box("auto_yellow", u - q, y0, v - q, u + q, y0 + 1.1, v + q, "-y")
        for k in range(2):
            m.box("plastic_black", u - q - 0.004, y0 + 0.3 + 0.4 * k, v - q - 0.004, u + q + 0.004, y0 + 0.45 + 0.4 * k, v + q + 0.004, "-y+y")
    I.solid(r, ring, 0.0, r.h)
    c.o.setdefault("posts", []).append((u, v))


def duct(P, c):
    I, r, L = P.I, c.room, P.look
    u0, v0, u1, v1 = r.rect
    axis = 1 if u1 - u0 >= v1 - v0 else 0             # the line runs along u when axis is 1
    m, mat, top = I.mesh(r), L["duct"], r.y + r.h
    lo, hi = ((u0, u1), (v0, v1))[axis]
    across = hi - lo
    rad = 0.24 if r.area > 140 and r.h > 3.4 else 0.17
    y = top - c.under - rad - 0.06
    if y - rad < r.y + 2.45:
        return
    for s in (0.27, 0.75) if across > 16 else (0.27,):
        x = lo + across * s
        x += next((0.55 for g in P.grid[axis] if abs(g - x) < 0.5), 0.0)
        for a, b in _runs(r, axis, x):
            if b - a < 5:
                continue
            a, b = a + 0.03, b - 0.6
            q = (lambda t, dy=0.0, k=0.0: (t, y + dy, x + k)) if axis else (lambda t, dy=0.0, k=0.0: (x + k, y + dy, t))
            m.rod(mat, q(a), q(b), rad, 10, True)
            n = max(1, int((b - a) / 3.4))
            for i in range(n):
                t = a + (b - a) * (i + 0.5) / n
                p = q(t)
                m.box("steel_dark", p[0] - 0.008, y + rad - 0.02, p[2] - 0.008, p[0] + 0.008, top, p[2] + 0.008, "-y+y")
                m.box(mat, *(t + 0.7 - 0.3, y - rad - 0.05, x - 0.1, t + 0.7 + 0.3, y - rad + 0.06, x + 0.1) if axis else (x - 0.1, y - rad - 0.05, t + 0.7 - 0.3, x + 0.1, y - rad + 0.06, t + 0.7 + 0.3), "+y")
                j = t - 0.9
                m.rod(mat, q(j - 0.03), q(j + 0.03), rad + 0.025, 10, True)
            c.ducts.append((axis, x, rad + 0.35, a, b))
    x = lo + across * 0.62
    for a, b in _runs(r, axis, x) if L["pipe"] else ():
        if b - a < 4:
            continue
        yy = top - c.under - 0.08
        q = lambda t, dy=0.0: (t, yy + dy, x) if axis else (x, yy + dy, t)
        m.rod(L["pipe"], q(a), q(b), 0.028, 5)
        n = max(1, int((b - a) / 3.2))
        for i in range(n):
            t = a + (b - a) * (i + 0.5) / n
            m.rod("brass", q(t), q(t, -0.12), 0.018, 4, True)


def roof(P, c, kind):
    """Light from above: "saw" teeth, or a row of "lantern"s. All of it stays under the ceiling's height, so the outside does not know."""
    I, r = P.I, c.room
    m, top = I.mesh(r), r.y + r.h
    u0, v0, u1, v1 = r.rect
    deep = 0.95 if r.h > 3.9 else 0.6
    c.under = deep if kind == "saw" else 0.35
    along = c.o.get("roof_axis", 1)                   # teeth follow one another along v (1) or u (0)
    lo, hi = ((u0, u1), (v0, v1))[along]
    n = max(2, round((hi - lo) / (3.4 if kind == "saw" else 5.2)))
    step = (hi - lo) / n
    for i in range(n):
        a, b = lo + step * i, lo + step * (i + 1)
        mids = [_runs(r, along, x) for x in (a + 0.06, (a + b) / 2, b - 0.06)]
        if not all(mids):
            continue
        s0, s1 = max(x[0][0] for x in mids), min(x[-1][1] for x in mids)
        if s1 - s0 < 2:
            continue
        P3 = (lambda s, t, y: (s, y, t)) if along else (lambda s, t, y: (t, y, s))
        flip = (lambda *q: q) if along else (lambda *q: q[::-1])
        if kind == "saw":
            y = top - deep
            m.sheet("ceiling_white", P3(s0, a, top - 0.005), P3(s1, a, top - 0.005), P3(s1, b - 0.14, y), P3(s0, b - 0.14, y))
            m.sheet("auto_rooflight", P3(s0, b - 0.02, y + 0.08), P3(s1, b - 0.02, y + 0.08), P3(s1, b - 0.02, top - 0.04), P3(s0, b - 0.02, top - 0.04))
            m.box("steel_dark", *_b(P3(s0, b - 0.16, y - 0.04), P3(s1, b, y + 0.08)))
            k = max(1, int((s1 - s0) / 1.4))
            for j in range(k + 1):
                x = s0 + (s1 - s0) * j / k
                m.box("steel_dark", *_b(P3(x - 0.02, b - 0.04, y + 0.08), P3(x + 0.02, b, top)))
        else:
            g = 0.9
            k = max(1, int((s1 - s0) / 6.5))
            for j in range(k):
                x = s0 + (s1 - s0) * (j + 0.5) / k
                t = (a + b) / 2
                w = min(2.2, (s1 - s0) / k / 2 - 0.3)
                m.box("ceiling_white", *_b(P3(x - w - 0.12, t - g - 0.12, top - 0.3), P3(x + w + 0.12, t - g, top)))
                m.box("ceiling_white", *_b(P3(x - w - 0.12, t + g, top - 0.3), P3(x + w + 0.12, t + g + 0.12, top)))
                m.box("ceiling_white", *_b(P3(x - w - 0.12, t - g, top - 0.3), P3(x - w, t + g, top)))
                m.box("ceiling_white", *_b(P3(x + w, t - g, top - 0.3), P3(x + w + 0.12, t + g, top)))
                m.sheet("auto_rooflight", P3(x - w, t - g, top - 0.06), P3(x + w, t - g, top - 0.06), P3(x + w, t + g, top - 0.06), P3(x - w, t + g, top - 0.06))
                for q in range(1, 5):
                    z = x - w + 2 * w * q / 5
                    m.box("steel_dark", *_b(P3(z - 0.02, t - g, top - 0.12), P3(z + 0.02, t + g, top - 0.07)))


def _b(p, q):
    return min(p[0], q[0]), min(p[1], q[1]), min(p[2], q[2]), max(p[0], q[0]), max(p[1], q[1]), max(p[2], q[2])
