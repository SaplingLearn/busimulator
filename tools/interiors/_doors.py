"""Door leaves, made to measure: parts of the kit that the engine draws itself, from their name alone.

    ~leaf|<style>|<width mm>|<height mm>|<material>|<handle>|<L or R>    hinged at x = 0, reaching to +x (L) or -x (R),
                                                                         0 <= z <= 0.042, front +z
    ~slide|<width mm>|<height mm>|<material>                             half of a lift's doors
    ~front|<style>|<its number in the house>|<L or R>                    a leaf of a front door: front(); in the house's own file
"""
import collections

from ._mesh import KitPart

THICK = 0.042


def _holes(x0, x1, y0, y1, holes):
    from ._builder import holes_out
    return holes_out(x0, x1, y0, y1, holes)


def _faces(p, mat, x0, x1, y0, y1, panels, sunk, fill, t=THICK):
    """Both faces of a leaf with panels let into them."""
    for back in (False, True):
        q = (lambda x, y, z: (x, y, z)) if not back else (lambda x, y, z: (x0 + x1 - x, y, t - z))
        hs = panels if not back else [(x0 + x1 - b, x0 + x1 - a, c, d) for a, b, c, d in panels]
        for a, b, c, d in _holes(x0, x1, y0, y1, hs):
            p.quad(mat, q(a, c, t), q(b, c, t), q(b, d, t), q(a, d, t))
        for a, b, c, d in hs:
            z = t - sunk
            if fill:
                p.quad(fill, q(a, c, z), q(b, c, z), q(b, d, z), q(a, d, z))
            p.quad(mat, q(a, c, t), q(a, c, z), q(a, d, z), q(a, d, t))
            p.quad(mat, q(b, c, z), q(b, c, t), q(b, d, t), q(b, d, z))
            p.quad(mat, q(a, d, z), q(b, d, z), q(b, d, t), q(a, d, t))
            p.quad(mat, q(a, c, t), q(b, c, t), q(b, c, z), q(a, c, z))


def make(name):
    f = name.split("|")
    p = KitPart(name, "wall", "door")
    p._ground = lambda y: False
    if f[0] == "~slide":
        w, h, mat = int(f[1]) / 1000, int(f[2]) / 1000, f[3]
        p.box(mat, 0.001, 0, -0.015, w - 0.001, h, 0.015)
        p.far.box(mat, 0, 0, -0.015, w, h, 0.015)
        return p
    _, style, w, h, mat, handle, side = f
    w, h = int(w) / 1000, int(h) / 1000
    x0, x1 = (0.0, w) if side == "L" else (-w, 0.0)
    y0, s, r = 0.006, min(0.115, w * 0.16), 0.2
    if style == "panel":
        m = (x0 + x1) / 2
        top = min(0.28, h * 0.12)
        lock = y0 + 0.86
        rows = [(y0 + r, lock - 0.07), (lock + 0.07, h - s - top - 0.09), (h - s - top, h - s)] if h > 1.7 else [(y0 + r, h - s)]
        cols = [(x0 + s, m - s * 0.42), (m + s * 0.42, x1 - s)] if w > 0.55 else [(x0 + s, x1 - s)]
        _faces(p, mat, x0, x1, y0, h, [(a, b, c, d) for a, b in cols for c, d in rows], 0.011, mat)
    elif style == "half":
        _faces(p, mat, x0, x1, y0, h, [(x0 + s, x1 - s, 0.98, h - s)], 0.018, None)
        p.quad("glass_frosted", (x0 + s, 0.98, 0.021), (x1 - s, 0.98, 0.021), (x1 - s, h - s, 0.021), (x0 + s, h - s, 0.021))
        p.quad("glass_frosted", (x1 - s, 0.98, 0.02), (x0 + s, 0.98, 0.02), (x0 + s, h - s, 0.02), (x1 - s, h - s, 0.02))
    elif style == "glass":
        g = 0.09
        _faces(p, mat, x0, x1, y0, h, [(x0 + g, x1 - g, y0 + 0.22, h - g)], 0.018, None)
        p.sheet("glass", (x0 + g, y0 + 0.22, 0.021), (x1 - g, y0 + 0.22, 0.021), (x1 - g, h - g, 0.021), (x0 + g, h - g, 0.021))
    elif style == "vision":
        e = x1 - 0.13 if side == "L" else x0 + 0.13
        _faces(p, mat, x0, x1, y0, h, [(e - 0.08, e + 0.08, 1.05, h - 0.25)], 0.018, None)
        p.sheet("glass", (e - 0.08, 1.05, 0.021), (e + 0.08, 1.05, 0.021), (e + 0.08, h - 0.25, 0.021), (e - 0.08, h - 0.25, 0.021))
    else:
        _faces(p, mat, x0, x1, y0, h, [], 0, None)
    p.box(mat, x0, y0, 0, x1, h, THICK, "+z-z")
    k = 1 if side == "L" else -1
    e = (x1 if side == "L" else x0) - k * 0.062
    for z, d in ((THICK, 1), (0.0, -1)):
        if handle == "knob":
            p.rod("brass", (e, 0.96, z), (e, 0.96, z + d * 0.032), 0.012, 6)
            with p.at(e, 0.96, z + d * 0.032, rx=90 * d):
                p.lathe("brass", 0, 0, [(0.012, 0), (0.027, 0.012), (0.026, 0.026), (0.0, 0.034)], 8)
        elif handle == "lever":
            p.rod("steel", (e, 1.0, z), (e, 1.0, z + d * 0.05), 0.01, 6)
            p.rod("steel", (e + k * 0.008, 1.0, z + d * 0.045), (e - k * 0.115, 1.0, z + d * 0.045), 0.009, 6, True)
            p.quad("steel", *[(e + a * d, b, z + d * 0.002) for a, b in ((-0.02, 0.9), (0.02, 0.9), (0.02, 1.08), (-0.02, 1.08))])
        else:
            x = e - k * 0.02
            for y in (0.86, 1.34):
                p.rod("steel", (x, y, z), (x, y, z + d * 0.06), 0.009, 5)
            p.rod("steel", (x, 0.78, z + d * 0.06), (x, 1.42, z + d * 0.06), 0.013, 6, True)
    for y in (0.25, h - 0.25):                                     # hinges
        p.box("brass" if handle == "knob" else "steel", -0.004, y - 0.05, -0.006, 0.012, y + 0.05, 0.004) if side == "L" else p.box("brass" if handle == "knob" else "steel", -0.012, y - 0.05, -0.006, 0.004, y + 0.05, 0.004)
    if style == "glass":                                           # from afar too one sees through it
        for a, b, c, d in ((x0, y0, x0 + 0.09, h), (x1 - 0.09, y0, x1, h), (x0 + 0.09, y0, x1 - 0.09, y0 + 0.22), (x0 + 0.09, h - 0.09, x1 - 0.09, h)):
            p.far.sheet(mat, (a, b, 0.021), (c, b, 0.021), (c, d, 0.021), (a, d, 0.021))
        p.far.sheet("glass", (x0 + 0.09, y0 + 0.22, 0.021), (x1 - 0.09, y0 + 0.22, 0.021), (x1 - 0.09, h - 0.09, 0.021), (x0 + 0.09, h - 0.09, 0.021))
    else:
        p.far.box(mat, x0, y0, 0, x1, h, THICK)
    return p


# ---- front doors: the outside's own leaves (tools/bake_front_doors.mjs) ----------------------------
DEEP = 45                                          # mm: what lies farther back in a leaf than this stood behind it: a pane of the whole front
PANE = "glass"
SEAL = "#1d1e1f"


def _normal(p):
    a = [0.0, 0.0, 0.0]
    for (ax, ay, az), (bx, by, bz) in zip(p, p[1:] + p[:1]):
        a[0] += (ay - by) * (az + bz)
        a[1] += (az - bz) * (ax + bx)
        a[2] += (ax - bx) * (ay + by)
    L = (a[0] ** 2 + a[1] ** 2 + a[2] ** 2) ** 0.5
    return [v / L for v in a] if L > 1e-9 else a, L / 2


def _pieces(faces):
    """What hangs together by its corners: lists of numbers of faces."""
    top, at = list(range(len(faces))), {}

    def find(i):
        while top[i] != i:
            i = top[i]
        return i
    for i, (_, p) in enumerate(faces):
        for c in p:
            j = at.setdefault(c, i)
            top[find(i)] = find(j)
    out = collections.defaultdict(list)
    for i in range(len(faces)):
        out[find(i)].append(i)
    return list(out.values())


def _beside(p, holes):
    """What of a flat piece lies beside upright rectangles (x0, x1, y0, y1)."""
    def cut(p, i, at, s):
        out = []
        for a, b in zip(p, p[1:] + p[:1]):
            da, db = (a[i] - at) * s, (b[i] - at) * s
            if da <= 0:
                out.append(a)
            if da * db < 0:
                t = da / (da - db)
                out.append(tuple(a[j] + (b[j] - a[j]) * t for j in range(3)))
        return out
    left = [p]
    for x0, x1, y0, y1 in holes:
        rest = []
        for p in left:
            for i, at, s in ((0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1)):
                rest.append(cut(p, i, at, s))
                p = cut(p, i, at, -s)
                if len(p) < 3:
                    break
        left = [p for p in rest if len(p) > 2 and _normal(p)[1] > 20]
    return left


def _without(p, holes):
    """What of a flat piece lies outside convex outlines [(x, y), ...], counter-clockwise, in pieces."""
    left = [p]
    for hole in holes:
        rest = []
        for p in left:
            if max(q[0] for q in p) <= min(q[0] for q in hole) or min(q[0] for q in p) >= max(q[0] for q in hole) or max(q[1] for q in p) <= min(q[1] for q in hole) or min(q[1] for q in p) >= max(q[1] for q in hole):
                rest.append(p)
                continue
            for (ax, ay), (bx, by) in zip(hole, hole[1:] + hole[:1]):
                side = lambda q: (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax)          # over 0: inside
                out, in_ = [], []
                for a, b in zip(p, p[1:] + p[:1]):
                    da, db = side(a), side(b)
                    if da <= 0:
                        out.append(a)
                    if da >= 0:
                        in_.append(a)
                    if da * db < 0:
                        c = tuple(a[j] + (b[j] - a[j]) * da / (da - db) for j in range(3))
                        out.append(c), in_.append(c)
                if len(out) > 2 and _normal(out)[1] > 1:
                    rest.append(out)
                p = in_
                if len(p) < 3:
                    break
        left = rest
    return left


def front(name, leaf, mats):
    """(KitPart, its thickness in m) of a leaf as the outside shows it: that is its outer side. The inner side is the same turned round,
    with the handle but without what only hangs outside: numbers, letter plates, knockers, closers."""
    style, side, width, height, rows = leaf[:5]
    arch = leaf[5] if len(leaf) > 5 else None          # its head under an arch, from edge to edge
    faces = []
    # edges that were one before they were rounded to the millimetre are one again: else the room shines through between two rails
    # (the large pieces say where; a wreath has corners everywhere)
    large = [c for _, *c in rows if max(c[2::3]) - min(c[2::3]) < 1 and (max(c[0::3]) - min(c[0::3])) * (max(c[1::3]) - min(c[1::3])) > 4000]
    snap = []
    for k in (0, 1):
        at, first = {}, None
        for v in sorted({v for c in large for v in c[k::3]}):
            first = v if first is None or v > first + 2 else first
            at[v] = first
        snap.append({v + d: to for d in (-1, 1, 0) for v, to in at.items()})      # (and what ends beside one of them ends there: the bevel round a panel)
    for m, *c in rows:
        p = [(snap[0].get(c[i], c[i]), snap[1].get(c[i + 1], c[i + 1]), c[i + 2]) for i in range(0, len(c), 3)]
        glass = mats[m][1]
        n, area = _normal(p)
        faces.append((PANE if glass else mats[m][0], p, n, area))
    # the pane behind all that holds it, and nothing deeper than that
    mean = lambda p: sum(q[2] for q in p) / len(p)
    back = [mean(p) for m, p, n, a in faces if m == PANE and n[2] > 0.95 and mean(p) <= -4]
    if back:
        # a dark sheet behind the panes, for when one is far away: only what of it shows beside them
        holes = [(min(q[0] for q in p) + 9, max(q[0] for q in p) - 9, min(q[1] for q in p) + 9, max(q[1] for q in p) - 9) for m, p, n, a in faces if m == PANE and n[2] > 0.95]
        faces = [g for f in faces for g in ([f] if f[0] == PANE or f[2][2] < 0.9 or mean(f[1]) > max(back) - 1 else [(f[0], p, *_normal(p)) for p in _beside(f[1], holes)])]
        held = min((mean(p) for m, p, n, a in faces if m != PANE and n[2] > 0.3 and a > 400 and mean(p) > min(back)), default=0)
        at = min(27, max(20, 3 - held)) if min(back) < -20 or held < max(back) else -min(back)
        faces = [(m, [(x, y, (-at if mean(p) <= -4 else q) if m == PANE else max(q, 2 - at)) for x, y, q in p], n, a) for m, p, n, a in faces]
    else:
        faces = [(m, [(x, y, max(q, -DEEP)) for x, y, q in p], n, a) for m, p, n, a in faces]
    # a pane laid on a whole sheet: one looks through it while the door is shut, so there is a hole behind it also when it moves
    flat_ = lambda p: [c[:2] for c in p]
    under = lambda p: sum(b - sum(_normal(r)[1] for r in _without(q, [flat_(p)])) for k, q, o, b in faces if k != PANE and o[2] > 0.95 and -4 < mean(q) < mean(p))
    laid = [(p, mean(p)) for m, p, n, a in faces if m == PANE and n[2] > 0.95 and mean(p) > -4 and under(p) > 0.5 * a]
    kept = {id(p) for p, _ in laid}
    laid = [(q, at) for p, at in laid for q in _without(p, [flat_(h) for h, o in laid if o > at + 1])]     # (only what shows of one behind another)
    if laid:
        faces = [f for f in faces if id(f[1]) not in kept] + [(PANE, p, *_normal(p)) for p, _ in laid]
        faces = [g for f in faces for g in ([f] if f[0] == PANE or f[2][2] < 0.05 else [(f[0], p, *_normal(p)) for p in _without(f[1], [flat_(h) for h, at in laid if at > mean(f[1])])])]
    flat = [f for f in faces if f[2][2] > 0.95]
    panes = collections.Counter()
    for m, p, _, a in flat:
        if m == PANE and p[0][2] <= -4:
            panes[round(sum(q[2] for q in p) / len(p))] += a
    pane = panes.most_common(1)[0][0] if panes else None
    sunk = min((min(q[2] for q in p) for m, p, n, a in flat if m != PANE and a > 400), default=0)
    thick = max(34, -2 * sunk + 4, 0 if pane is None else -2 * pane)
    body = collections.Counter()
    for m, p, _, a in flat:
        if m != PANE and abs(p[0][2]) < 3:
            body[m] += a
    flush = [q for m, p, _, _ in flat if abs(p[0][2]) < 3 for q in p] or [q for _, p, _, _ in flat for q in p]
    x0, x1, y0, y1 = (f(q[i] for q in flush) for i in (0, 1) for f in (min, max))
    w = width if side == "L" else -width
    x0, x1, y0, y1 = max(x0, min(0, w)), min(x1, max(0, w)), max(y0, 4), min(y1, height - 2)
    main = body.most_common(1)[0][0] if body else "#9db0ab"
    free, size = w * 0.94, abs(w)
    p_ = KitPart(name, "wall", "door")
    p_._ground = lambda y: False
    k = 1 / 1000
    put = lambda m, p: [p_.quad(m, *[tuple(v * k for v in q) for q in (p[0], *p[i:i + 3])]) if i + 2 < len(p) else p_.quad(m, *[tuple(v * k for v in q) for q in (p[0], p[i], p[i + 1], p[i + 1])]) for i in range(1, len(p) - 1, 2)]
    for m, p, _, _ in faces:
        put(m, p)                                      # (one sheet for a pane: what is see-through is drawn from both sides)
    # the inner side
    solid = [(m, p) for m, p, _, _ in faces if m != PANE]
    back = lambda q: (q[0], q[1], pane if pane is not None and abs(q[2] - pane) < 1.5 else -thick - q[2])
    for piece in _pieces(solid):
        q = [c for i in piece for c in solid[i][1]]
        a0, a1, b0, b1, c1 = min(c[0] for c in q), max(c[0] for c in q), min(c[1] for c in q), max(c[1] for c in q), max(c[2] for c in q)
        low = c1 <= 0.5
        wide = a1 - a0 > 0.5 * size or b1 - b0 > 600 or (a1 - a0) * (b1 - b0) > 60000
        grip = abs((a0 + a1) / 2 - free) < 0.24 * size and 650 < (b0 + b1) / 2 < 1500
        bar = any(min(q[0] for q in h) - 1 < (a0 + a1) / 2 < max(q[0] for q in h) + 1 and min(q[1] for q in h) - 1 < (b0 + b1) / 2 < max(q[1] for q in h) + 1 for h, _ in laid)
        if low or wide or grip or bar:
            for i in piece:
                put(solid[i][0], [back(c) for c in solid[i][1]][::-1])
    # and its edges
    z = -thick
    head = [(x0, y1), (x1, y1)] if not arch else [(min(max(x, x0), x1), y - 1) for x, y in arch]
    h0, h1 = head[0][1], head[-1][1]
    for p in ([(x0, y0, z), (x0, y0, 0), (x0, h0, 0), (x0, h0, z)], [(x1, y0, 0), (x1, y0, z), (x1, h1, z), (x1, h1, 0)],
              *([(*a, 0), (*b, 0), (*b, z), (*a, z)] for a, b in zip(head, head[1:])), [(x0, y0, z), (x1, y0, z), (x1, y0, 0), (x0, y0, 0)]):
        put(main, p)
    # the sides of the holes: every edge of such a pane that is not one of its neighbour's
    edges = {(a[:2], b[:2]): at for h, at in laid for a, b in zip(h, h[1:] + h[:1])}
    for (a, b), at in edges.items():
        if (b, a) not in edges:
            put(main, [(*a, at), (*b, at), (*b, z), (*a, z)][::-1])
    # seals round it: no light comes through the gap over it, under it and where two leaves meet
    z, e0, e1 = -thick / 2, min(0, w) - (6 if w < 0 else 0), max(0, w) + (6 if w > 0 else 0)
    x0, x1, y0, y1 = min(x0, e0 + 18), max(x1, e1 - 18), min(y0, 16), max(y1, height - 16)   # (where a stile is missing in the outside, not across the pane)
    for r in ((e0, 1, x0, min(height, h0 + 2)), (x1, 1, e1, min(height, h1 + 2)), (x0, height if arch else y1, x1, height), (x0, 1, x1, y0)):
        if r[2] - r[0] > 0.5 and r[3] - r[1] > 0.5:
            q = [(r[0], r[1], z), (r[2], r[1], z), (r[2], r[3], z), (r[0], r[3], z)]
            put(SEAL, q)
            put(SEAL, q[::-1])
    return p_, thick * k
