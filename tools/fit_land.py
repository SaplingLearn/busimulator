"""Works out src/land-data.js: how high the ground lies where it is not level with the avenue (src/land.js).

    python tools/fit_land.py <dem.npz>
    python tools/fit_land.py --turn          only the turn of the lower steps, into the file as it is (no survey needed)

Every low region is an outline and a coarse grid of heights fitted to the bare-earth survey. The survey is the federal
lidar of 2021 (USGS 3DEP, about 1 m, public domain, elevation.nationalmap.gov); dem.npz holds it as int16 centimetres
above sea level, D[floor(z + 800), floor(x + 1470)]. y = h - DATUM: at Student Village 1 the south court lies at 0.
What is chosen and why: refs/survey/stuvi-levels.md. World metres, x east, z south.
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATUM = 10.6
STEP = 9.0

# The steps from Buick Street to the south court, measured in the lidar: s metres from the head along U, t to the south.
HEAD, U = (-689.0, -220.7), (0.9891, 0.1473)
STAIR = {"flights": [[0, 4.05, 0, -2.12], [5.95, 9.75, -2.12, -4.19]], "half": 1.7, "wall": 0.65, "end": 9.75}
# The lower steps turn the corner: the south side wall ends where the court's edge wall begins, and from there the treads go
# round that end, a rounded quarter, and down to the south along the edge wall as well (lidar: refs/survey/gym-back.md).
# s, t: the middle they turn about, on the court's edge; r: how far they reach; to: the edge wall's direction (radians, from s to t).
TURN = {"s": 8.04, "t": 2.35, "r": 1.71, "to": 1.464}


def P(s, t):
    return [round(HEAD[0] + U[0] * s - U[1] * t, 2), round(HEAD[1] + U[1] * s + U[0] * t, 2)]


# The outline, clockwise on the map from the avenue's corner: x, z and what stands on the stretch to the next point.
#   zero: the ground runs on level; b:<osm>: a building's wall; in: under a building; the others are walls of their own.
FITREC, ARENA, SV1, SV2 = "b:102385045", "b:102384832", "b:29927783", "b:155291470"
RING = [
    (-686.0, -153.1, FITREC), (-680.3, -187.5, FITREC), (-686.3, -188.4, FITREC), (-685.4, -193.4, FITREC), (-679.5, -192.4, FITREC),
    (-676.4, -211.5, FITREC), (-681.6, -212.35, "bed"), (*P(8.0, 2.0), "stair"), (*P(9.75, 2.0), "foot"), (*P(9.75, -2.0), "ledge"),
    (-679.45, -223.55, "in"), (-680.5, -227.0, "in"), (-684.0, -250.0, "in"), (-683.0, -263.0, "in"), (-700.0, -267.0, "in"), (-720.0, -270.0, "in"),
    (-725.5, -264.5, "in"), (-728.2, -262.5, "parapet"), (-733.6, -267.0, "parapet"), (-750.0, -269.6, "parapet"), (-766.0, -272.0, "parapet"),
    (-782.0, -274.8, "parapet"), (-793.6, -276.7, "in"), (-797.0, -277.0, "in"), (-795.0, -292.0, "in"), (-801.0, -293.5, "in"), (-802.0, -297.5, "in"),
    (-807.0, -301.0, "in"), (-813.0, -304.5, "in"), (-812.4, -307.8, "bank"), (-810.6, -321.0, "bank"), (-808.1, -323.6, "bank"), (-800.4, -336.7, "bank"),
    (-795.2, -336.0, "bank"), (-790.6, -366.0, "bank"), (-789.2, -368.0, "bank"), (-828.0, -392.6, "bank"), (-833.4, -389.6, "zero"), (-840.8, -390.7, "zero"),
    (-842.0, -391.3, "in"), (-845.5, -399.0, "in"), (-856.0, -401.0, "in"), (-857.0, -403.0, "zero"), (-859.0, -409.0, "zero"), (-860.0, -418.0, "zero"),
    (-851.5, -417.6, "street"), (-845.2, -415.6, "street"), (-832.0, -408.7, "street"), (-806.0, -393.7, "street"),
    (-782.8, -378.6, "street"), (-768.7, -369.5, "street"), (-751.5, -357.4, "street"), (-723.6, -336.9, "street"), (-709.6, -327.9, "street"), (-691.5, -314.9, "street"),
    (-669.4, -299.3, "street"), (-662.1, -293.6, "street"), (-656.2, -288.1, "street"), (-652.6, -281.5, "street"), (-650.4, -273.6, "street"),
    (-651.3, -264.2, "street"), (-653.0, -252.0, "street"), (-653.7, -245.4, "b:29888004"), (-661.2, -198.6, "b:29888004"), (-606.8, -189.9, "zero"),
    (-610.7, -172.7, "b:29822911"), (-624.1, -174.8, "b:29822911"), (-624.6, -171.4, "b:29822911"), (-645.7, -174.6, "b:29822911"), (-645.2, -178.1, "b:29822911"),
    (-659.6, -180.5, "b:29822911"), (-664.6, -151.4, "zero"),
]


def inside(ring, x, z):
    c, j = False, len(ring) - 1
    for i in range(len(ring)):
        (xi, zi), (xj, zj) = ring[i][:2], ring[j][:2]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            c = not c
        j = i
    return c


def seg_dist(x, z, a, b):
    ex, ez = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)))
    return math.hypot(a[0] + ex * t - x, a[1] + ez * t - z)


def buick(z):
    """Buick Street between the avenue, which the game keeps level, and the foot of the steps: ESTIMATE, ends rounded."""
    t = (-152 - z) / 70
    if t <= 0:
        return 0.0
    r = 0.12
    v = t * t / (2 * r) if t < r else t - r / 2 if t < 1 - r else 1 - r - (1 - t) ** 2 / (2 * r) if t < 1 else 1 - r
    return -4.38 * v / (1 - r)


def target(x, z, h):
    """The height wanted at (x, z), or None where the survey is not to be trusted (under and beside walls)."""
    if x > -690 and z > -226:                                  # Buick Street, and the lane behind the houses east of it
        y = buick(z + 0.157 * (x + 672))
        return y if x < -656 else buick(-190) * max(0.0, min(1.0, (x + 611) / -45))
    if x < -853:
        return 0.0
    if x < -826:                                               # up to Harry Agganis Way
        return (h - DATUM) * min(1, (x + 853) / -27) if z < -396 else None
    return h - DATUM


def main(path):
    D = np.load(path)
    D = D[D.files[0]] / 100.0
    foot = []
    from make_building_models import Frame  # noqa: the one projection
    frame = Frame(-71.1075, 42.35)
    for f in json.load(open(os.path.join(HERE, "../public/data/building-footprints.json"))):
        for r in f["rings"]:
            q = [frame.to_local(*p) for p in r]
            q = [(p[0], -p[1]) for p in q]
            if min(p[0] for p in q) < -580 and max(p[0] for p in q) > -900 and min(p[1] for p in q) < -130:
                foot.append(q)
    x0, z0 = -864.0, -423.0
    w, h = math.ceil((-600 - x0) / STEP) + 1, math.ceil((-144 - z0) / STEP) + 1
    solid_edges = [(RING[i], RING[(i + 1) % len(RING)]) for i in range(len(RING)) if RING[i][2] != "zero"]
    zero_edges = [(RING[i], RING[(i + 1) % len(RING)]) for i in range(len(RING)) if RING[i][2] == "zero"]
    rows, rhs, row_w = [], [], []

    def weights(x, z):
        """The three corners of the grid triangle: the cell is cut from its north-west to its south-east corner."""
        u, v = (x - x0) / STEP, (z - z0) / STEP
        i, j = int(u), int(v)
        u, v = u - i, v - j
        a, b, c, d = j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1
        return ((a, 1 - u), (b, u - v), (d, v)) if u >= v else ((a, 1 - v), (c, v - u), (d, u))

    for zi in np.arange(z0 + .5, -144, 1.5):
        for xi in np.arange(x0 + .5, -601, 1.5):
            if not inside(RING, xi, zi) or any(inside(f, xi, zi) for f in foot):
                continue
            if min(seg_dist(xi, zi, a, b) for a, b in solid_edges) < 1.6 or min(seg_dist(xi, zi, f[i], f[(i + 1) % len(f)]) for f in foot for i in range(len(f))) < 1.5:
                continue
            y = target(xi, zi, float(D[int(math.floor(zi + 800)), int(math.floor(xi + 1470))]))
            if y is None:
                continue
            rows.append(weights(xi, zi)); rhs.append(y); row_w.append(1.0)
    n_data = len(rows)
    # the open ends: exactly level
    for a, b in zero_edges:
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        for k in range(int(L) + 1):
            for back in (0, 3, 6):
                t = k / max(1, int(L))
                nx, nz = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
                x, z = a[0] + (b[0] - a[0]) * t + nx * back, a[1] + (b[1] - a[1]) * t + nz * back
                if x0 < x < x0 + (w - 1) * STEP and z0 < z < z0 + (h - 1) * STEP:
                    rows.append(weights(x, z)); rhs.append(0.0); row_w.append(12.0 if back == 0 else 1.0)
    # the foot of the steps
    for t in np.arange(-2, 2.01, .5):
        rows.append(weights(*P(9.75, t))); rhs.append(-4.19); row_w.append(12.0)
    # every node of a triangle that an open end touches: exactly level
    zero = set()
    for a, b in zero_edges:
        n = int(math.hypot(b[0] - a[0], b[1] - a[1]) / .1) + 1
        for k in range(n + 1):
            zero.update(i for i, v in weights(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) if v > 1e-3)
    A = np.zeros((len(rows), w * h))
    for r, ws in enumerate(rows):
        for i, v in ws:
            A[r, i] += v * row_w[r]
    B = np.array(rhs) * np.array(row_w)
    smooth = []
    for j in range(h):
        for i in range(w):
            for di, dj in ((1, 0), (0, 1), (1, 1)):
                if 0 < i < w - 1 or not di:
                    if 0 < j < h - 1 or not dj:
                        if 0 <= i - di and i + di < w and 0 <= j - dj and j + dj < h:
                            r = np.zeros(w * h)
                            r[j * w + i] = -2; r[(j - dj) * w + i - di] += 1; r[(j + dj) * w + i + di] += 1
                            smooth.append(r * 1.3)
    S = np.array(smooth)
    M = np.vstack([A, S, np.eye(w * h) * 1e-3])
    free = [i for i in range(w * h) if i not in zero]
    H = np.zeros(w * h)
    H[free] = np.linalg.lstsq(M[:, free], np.concatenate([B, np.zeros(len(S) + w * h)]), rcond=None)[0]
    H = np.round(H, 2)
    res = (A[:n_data] @ H - B[:n_data])
    print(f"{w} x {h} heights, {n_data} places of the survey, off by {np.abs(res).mean():.2f} m on average, {np.percentile(np.abs(res), 95):.2f} at most in 95 of 100")
    # ---- the ground as triangles, each with its plane y = a x + b z + c ------------------------------------------
    cells = []

    def cell(kind, poly, plane):
        for k in range(1, len(poly) - 1):
            t = (poly[0], poly[k], poly[k + 1])
            if abs(area(t)) > 1e-3:
                cells.append([kind, *(round(v, 3) for p in t for v in p), *(float(f"{v:.6g}") for v in plane)])

    ears = triangles([p[:2] for p in RING])
    for j in range(h - 1):
        for i in range(w - 1):
            x, z = x0 + i * STEP, z0 + j * STEP
            q = [(x, z), (x + STEP, z), (x + STEP, z + STEP), (x, z + STEP)]
            y = [H[j * w + i], H[j * w + i + 1], H[(j + 1) * w + i + 1], H[(j + 1) * w + i]]
            for a, b, c in ((0, 1, 2), (0, 2, 3)):
                plane = plane3(*((*q[k], y[k]) for k in (a, b, c)))
                t, n = [q[a], q[b], q[c]], len(RING)
                crossed = any(cut_len(RING[k], RING[(k + 1) % n], t) > 1e-6 for k in range(n))
                if not crossed:
                    if inside(RING, *(sum(p[k] for p in t) / 3 for k in (0, 1))):
                        cell(0, t, plane)
                    continue
                for e in ears:
                    r = cut([q[a], q[b], q[c]], e)
                    if len(r) > 2:
                        cell(0, r, plane)
    e = 2.0
    for s0, s1, y0, y1 in ((0, 4.05, 0, -2.12), (4.05, 5.95, -2.12, -2.12), (5.95, 9.75, -2.12, -4.19)):
        q = [P(s0, -e), P(s1, -e), P(s1, e), P(s0, e)]
        cell(1, q, plane3((*q[0], y0), (*q[1], y1), (*q[2], y1)))
    cell(2, LEDGE, (0, 0, LEDGE_Y))
    cells = turned(cells)
    # what lies round it on the level, as far as the box
    k = next(i for i, p in enumerate(RING) if p[2] == "stair")
    hole = [p[:2] for p in RING[:k + 1]] + [tuple(P(0, 2)), tuple(P(0, -2)), LEDGE[0], LEDGE[3], LEDGE[2]] + [p[:2] for p in RING[k + 4:]]
    x1, z1 = max(p[0] for p in hole) + 2, max(p[1] for p in hole) + 2
    x0, z0 = min(p[0] for p in hole) - 2, min(p[1] for p in hole) - 2
    box = [round(v, 2) for v in (x0, z0, x1, z1)]
    level = [[round(v, 3) for p in t for v in p] for t in triangles(bridged([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], hole))]
    print(f"{len(cells)} triangles, {len(level)} of level ground round them; lowest {H.min():.2f}")
    edges = [[*(round(v, 2) for v in p[:2]), p[2]] for p in RING]
    out = os.path.join(HERE, "../src/land-data.js")
    with open(out, "w") as f:
        row = lambda list_: ",\n".join(json.dumps(v, separators=(",", ":")) for v in list_)
        f.write("// Written by tools/fit_land.py: the ground that does not lie at the avenue's level. Read by src/land.js and tools/closeup/land.py.\n")
        f.write("// cells: [kind (0 ground, 1 steps, 2 ledge), x, z, x, z, x, z, a, b, c], y = a x + b z + c; level: triangles round them inside the box\n")
        f.write("export const LAND = {\n\"box\":" + json.dumps(box) + ",\n\"stair\":" + json.dumps({"head": HEAD, "u": U, **STAIR, "turn": TURN})
                + ",\n\"outline\":[" + row(edges) + "],\n\"level\":[" + row(level) + "],\n\"cells\":[" + row(cells) + "]\n};\n")


LEDGE = [tuple(P(1.2, -2.0)), tuple(P(9.75, -2.0)), (-679.45, -223.55), (-688.1, -224.97)]
LEDGE_Y = -1.76


def without(t, by):
    """What is left of a triangle outside a convex polygon, as convex pieces."""
    if area(by) < 0:
        by = by[::-1]
    out, rest = [], [tuple(p) for p in t]
    for i in range(len(by)):
        a, b = by[i - 1], by[i]
        ex, ez = b[0] - a[0], b[1] - a[1]
        k = 50 / math.hypot(ex, ez)
        a, b = (a[0] - ex * k, a[1] - ez * k), (b[0] + ex * k, b[1] + ez * k)
        nx, nz = ez * k * 2, -ex * k * 2                              # (the far side of this edge, a big piece of it)
        far = cut(rest, [b, a, (a[0] + nx, a[1] + nz), (b[0] + nx, b[1] + nz)])
        if len(far) > 2 and abs(area(far)) > 1e-3:
            out.append(far)
        rest = cut(rest, [a, b, (b[0] - nx, b[1] - nz), (a[0] - nx, a[1] - nz)])
        if len(rest) < 3:
            break
    return out


def turned(cells):
    """The cells with the quarter round which the lower steps turn cut out of the street and laid as steps."""
    ground = [c for c in cells if c[0] == 0]

    def y(p):
        for c in ground:
            t = [(c[1], c[2]), (c[3], c[4]), (c[5], c[6])]
            if inside(t, *p):
                return c[7] * p[0] + c[8] * p[1] + c[9]
        raise ValueError(p)
    s0, s1, y0, y1 = STAIR["flights"][1]
    at = lambda s: y0 + (y1 - y0) * (s - s0) / (s1 - s0)
    c, n = (TURN["s"], TURN["t"]), 6
    rim = [(c[0] + TURN["r"] * math.cos(TURN["to"] * k / n), c[1] + TURN["r"] * math.sin(TURN["to"] * k / n)) for k in range(n + 1)]
    ends = [at(s1)] + [y(P(*q)) for q in rim[1:-1]] + [y(P(rim[-1][0] + .02, rim[-1][1]))]
    # (3 cm over the straight steps, on the same plane: rounded corners left a slit between them)
    pieces = [([P(8.0, 1.97), P(s1, 1.97), P(s1, c[1]), P(*c)], plane3((*P(8.0, 2.0), at(8.0)), (*P(s1, 2.0), y1), (*P(s1, c[1]), y1)))]
    pieces += [([P(*c), P(*rim[k]), P(*rim[k + 1])], plane3((*P(*c), at(c[0])), (*P(*rim[k]), ends[k]), (*P(*rim[k + 1]), ends[k + 1]))) for k in range(n)]
    out = []
    fan = lambda kind, poly, plane: [[kind, *(round(v, 3) for p in (poly[0], poly[k], poly[k + 1]) for v in p), *(float(f"{v:.6g}") for v in plane)]
                                     for k in range(1, len(poly) - 1) if abs(area((poly[0], poly[k], poly[k + 1]))) > 1e-3]
    whole = [P(8.0, 2.0), P(s1, 2.0)] + [P(*q) for q in rim] + [P(*c)]
    for cell in cells:
        t = [(cell[1], cell[2]), (cell[3], cell[4]), (cell[5], cell[6])]
        near = min(p[0] for p in t) < max(p[0] for p in whole) and max(p[0] for p in t) > min(p[0] for p in whole) and min(p[1] for p in t) < max(p[1] for p in whole) and max(p[1] for p in t) > min(p[1] for p in whole)
        if cell[0] or not near:
            out.append(cell)
            continue
        for q in without(t, whole):                                  # (convex: C lies on the edge wall's line)
            out += fan(0, q, cell[7:])
    for poly, plane in pieces:
        out += fan(1, poly, plane)
    return out


def turn_only():
    path = os.path.join(HERE, "../src/land-data.js")
    text = open(path).read()
    head, rest = text.split('"cells":', 1)
    if '"turn"' in head:
        raise SystemExit("the steps turn already")
    cells = turned(json.loads(rest[:rest.rindex("}")]))
    head = head.replace('"end": 9.75}', '"end": 9.75, "turn": ' + json.dumps(TURN) + "}")
    open(path, "w").write(head + '"cells":[' + ",\n".join(json.dumps(v, separators=(",", ":")) for v in cells) + "]\n};\n")
    print(f"{len(cells)} triangles")


def cut_len(a, b, t):
    """Metres of the line a-b inside a triangle."""
    if area(t) < 0:
        t = t[::-1]
    lo, hi = 0.0, 1.0
    for i in range(3):
        (px, pz), (qx, qz) = t[i - 1], t[i]
        da, db = ((qx - px) * (p[1] - pz) - (qz - pz) * (p[0] - px) for p in (a, b))
        if da < 0 and db < 0:
            return 0
        if da < 0:
            lo = max(lo, da / (da - db))
        elif db < 0:
            hi = min(hi, da / (da - db))
    return max(0, hi - lo) * math.dist(a[:2], b[:2])


def area(p):
    return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2


def plane3(p, q, r):
    ux, uz, uy, vx, vz, vy = q[0] - p[0], q[1] - p[1], q[2] - p[2], r[0] - p[0], r[1] - p[1], r[2] - p[2]
    d = ux * vz - uz * vx
    a, b = (uy * vz - uz * vy) / d, (ux * vy - uy * vx) / d
    return a, b, p[2] - a * p[0] - b * p[1]


def cut(poly, by):
    """A convex polygon cut to another."""
    if area(by) < 0:
        by = by[::-1]
    for i in range(len(by)):
        (ax, az), (bx, bz) = by[i - 1], by[i]
        side = lambda p: (bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax)
        out = []
        for k in range(len(poly)):
            p, q = poly[k - 1], poly[k]
            sp, sq = side(p), side(q)
            if (sp >= 0) != (sq >= 0):
                t = sp / (sp - sq)
                out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
            if sq >= 0:
                out.append(q)
        poly = out
        if len(poly) < 3:
            return []
    return poly


def triangles(ring):
    """Ear clipping of a simple outline (also one with a bridge to its hole)."""
    p = list(ring) if area(ring) > 0 else list(ring)[::-1]
    out = []
    turn = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(p) > 3:
        best = None
        for i in range(len(p)):
            a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]
            if turn(a, b, c) <= 1e-9:
                continue
            if any(q not in (a, b, c) and turn(a, b, q) >= 0 and turn(b, c, q) >= 0 and turn(c, a, q) >= 0 for q in p):
                continue
            d = turn(a, b, c) / max(math.dist(a, c), math.dist(a, b), math.dist(b, c)) ** 2 # the fattest first
            if best is None or d > best[0]:
                best = (d, i)
        if best is None: # what is left has no area
            break
        i = best[1]
        out.append([p[i - 1], p[i], p[(i + 1) % len(p)]])
        del p[i]
    if len(p) == 3:
        out.append(p)
    return [t for t in out if abs(area(t)) > 1e-6]


def bridged(outer, hole):
    outer = outer if area(outer) > 0 else outer[::-1]
    hole = hole if area(hole) < 0 else hole[::-1]
    k = min(range(len(hole)), key=lambda i: hole[i][0])
    j = min(range(len(outer)), key=lambda i: math.dist(outer[i], hole[k]))
    return outer[:j + 1] + hole[k:] + hole[:k + 1] + outer[j:]


if __name__ == "__main__":
    turn_only() if sys.argv[1] == "--turn" else main(sys.argv[1])
