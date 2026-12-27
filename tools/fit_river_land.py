"""Works out src/land-river.js: the low strip between the campus and the Charles (src/land.js, second region).

    python tools/fit_river_land.py <dem.npz> [picture.png]

The parkway, its ramps, the river path and the bank lie 2 to 3 m lower than the campus. Heights are the federal lidar
of 2021 (USGS 3DEP, about 1 m, bare earth, public domain, elevation.nationalmap.gov; dem.npz as in tools/fit_land.py):
y = h - 4.0, never above 0. The campus stays level at 0, so the strip has an edge where the ground is 0 ("zero") or
stands behind a wall ("wall"), and it ends on the bank of the river ("water"). Both ends of the strip come up to 0 at
2 %. What is measured and what is an estimate: refs/survey/river-slope.md. World metres, x east, z south.
Needs nothing but numpy; run it again when the parkway's or the river path's ways in ground.json change.
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATUM = 4.0
WEST_Z, EAST_X, FADE = -655.0, 1100.0, 0.02   # the two ends, and how steeply the strip comes up to them
WALL_FROM, WALL_TO = 328.0, 1052.0            # the stone wall along the parkway (READ 337..985: refs/survey/river-slope.md)
NARROW = 7.2                                  # the parkway's carriageways as src/streets/decks.js draws them (the map: 8.1)

G = json.load(open(os.path.join(HERE, "../public/data/ground.json")))


def pairs(p):
    return [(p[i], p[i + 1]) for i in range(0, len(p), 2)]


def ends(list_, ax, az, bx, bz):
    """The way of the map that runs from a to b."""
    for w in list_:
        p = pairs(w.get("pts1") or w["pts"])
        if math.dist(p[0], (ax, az)) < 0.6 and math.dist(p[-1], (bx, bz)) < 0.6:
            return p
    raise SystemExit(f"the map has no way from {ax},{az} to {bx},{bz} any more")


def offset(line, d):
    """A line beside another, d metres to its right (looking along it, x east, z south: right is south of a way going east)."""
    out = []
    for i, p in enumerate(line):
        a, b = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
        L = math.dist(a, b)
        out.append((p[0] - (b[1] - a[1]) / L * d(p) if callable(d) else p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * (d(p) if callable(d) else d)))
    return out


def dense(line, step):
    out = [line[0]]
    for a, b in zip(line, line[1:]):
        n = max(1, math.ceil(math.dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    return out


def between(line, x0, x1):
    return [p for p in line if x0 <= p[0] <= x1]


R, P_ = G["roads"], G["paths"]
WEST = ends(R, -893.6, -657, -341.1, -210.6)                       # the carriageway next to the campus, west of the bridge
CITY = ends(R, 140.2, -147.2, 983.7, -62.7)                        # ... and east of the lawn
RAIL = ends(G["rails"], -645.3, -311.3, -337.1, -203.6)
BOARDS = ends(P_, -307.7, -240.6, -247.3, -237.2)
CHARLES = next(pairs(w[0]) for w in G["areas"]["water"] if abs(w[0][0] + 253) < 1 and w[0][1] < -200 and min(w[0][::2]) < -870)
BASIN = next(pairs(w[0]) for w in G["areas"]["water"] if max(w[0][::2]) > 1560)


# the bank behind the boardwalk, from where the boards' outer edge leaves it to where it comes back: water between the two
BANK = [(-306.75, -244.62), (-306.3, -243.5), (-297.8, -243.4), (-287.6, -241.9), (-279.3, -242.2), (-271.8, -241.9), (-253, -240.1), (-245.7, -238.1), (-245.15, -237.9)]


def outline():
    """[(x, z, kind of the stretch to the next point)], from the north-west corner along the campus and back along the river."""
    o = []
    # west: beside the parkway, clear of the service road, the freight track and the turnpike
    side = lambda p: 11 if p[0] < -590 else 11 - 3 * (p[0] + 590) / 40 if p[0] < -550 else 8 + 5 * min(1, (p[0] + 550) / 90)
    w = [p for p in offset(dense(WEST, 14), side) if p[1] > WEST_Z + 2 and p[0] < -372]
    o += [(w[0][0], WEST_Z, "zero")] + [(*p, "zero") for p in w]
    # the freight track's embankment stands on its edge, up to the abutment of its bridge over the parkway
    r = between(offset(dense(RAIL, 6), -2.62), -368, -337.5)
    o += [(*p, "wall") for p in r]
    o += [(-335.9, -206.95, "wall"), (-333.6, -202.3, "zero")]
    # the yard west of the river bridge, the bridge's own abutment, the foot of the building beside it
    o += [(x, z, "zero") for x, z in [(-326, -195), (-305, -190.5), (-284, -187.6), (-268, -186.8), (-250, -184), (-228, -180.6), (-206, -177.6), (-187, -170.2), (-174.6, -164.2),
          (-168, -159.6), (-160, -157.6), (-149, -157.6), (-133, -157.8), (-118, -156.6), (-98, -157.2), (-75, -161.7), (-62, -163.6), (-40, -160.5), (-18, -157.3), (11, -152.8), (40, -148.2), (62, -145.2),
          (75, -143.6), (84, -142.4), (98, -137.6), (130, -133.6), (165, -129.6), (200, -125.6), (232, -122.0), (258, -119.4), (285, -116.6), (312, -114.6), (322, -113.4)]]
    line = offset(dense(CITY, 10), lambda p: NARROW / 2 + (2.3 if 550 < p[0] < 594 else 3.6))
    o += [(*p, "wall") for p in between(line, WALL_FROM, 976)]
    o += [(x, z, "wall") for x, z in [(990, -54.6), (1011, -51.2), (1032, -49.4)]] + [(WALL_TO, -48.2, "zero"), (1075, -48.2), (EAST_X, -51.0)][:1]
    o += [(1075, -48.2, "zero"), (EAST_X, -51.0, "zero")]
    # the east end, then back along the bank
    east = [p for p in BASIN if -253.5 < p[0] < EAST_X and p[1] > -300]
    k = BASIN.index(east[0])
    a, b = BASIN[k - 1], east[0]
    t = (EAST_X - b[0]) / (a[0] - b[0])
    for x, z in dense([(EAST_X, -51.0), (EAST_X, b[1] + (a[1] - b[1]) * t)], 13)[1:-1]:
        o.append((x, z, "zero"))
    o.append((EAST_X, b[1] + (a[1] - b[1]) * t, "water"))
    o += [(*p, "water") for p in dense(east, 20) if p[0] > -244] + [(*BANK[-1], "water")]
    # out round the boardwalk under the river bridge
    o += [(*p, "water") for p in offset(dense(BOARDS, 12), -2.15)[::-1] if p[1] < -240 and p[0] > -306] + [(*BANK[0], "water"), (-307.5, -246.5, "water")]
    k = next(i for i, p in enumerate(CHARLES) if abs(p[0] + 874.1) < 0.2)
    j = next(i for i, p in enumerate(CHARLES) if abs(p[0] + 307.5) < 0.2)
    back = CHARLES[k:j + 1][::-1]
    o += [(*p, "water") for p in dense(back, 20) if p[1] > WEST_Z + 2 and p[0] < -311]
    t = (WEST_Z - CHARLES[k][1]) / (CHARLES[k + 1][1] - CHARLES[k][1])
    o.append((CHARLES[k][0] + (CHARLES[k + 1][0] - CHARLES[k][0]) * t, WEST_Z, "zero"))
    return [(round(x, 2), round(z, 2), kind) for x, z, kind in o]


def inside(ring, X, Z):
    c = np.zeros(np.shape(X), bool)
    for i in range(len(ring)):
        (xi, zi), (xj, zj) = ring[i - 1][:2], ring[i][:2]
        if zi != zj:
            c ^= ((zi > Z) != (zj > Z)) & (X < (xj - xi) * (Z - zi) / (zj - zi) + xi)
    return c


def dist(X, Z, a, b):
    ex, ez = b[0] - a[0], b[1] - a[1]
    t = np.clip(((X - a[0]) * ex + (Z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1)
    return np.hypot(a[0] + ex * t - X, a[1] + ez * t - Z), t


S = 2.0            # m: the field of heights that the triangles are fitted to


def field(D, ring):
    """The heights wanted, on a 2 m grid: the ways' own smoothed profiles, the lidar between them, 0 at the campus."""
    x0, z0 = min(p[0] for p in ring) - 6, min(p[1] for p in ring) - 6
    w, h = math.ceil((max(p[0] for p in ring) + 6 - x0) / S), math.ceil((max(p[1] for p in ring) + 6 - z0) / S)
    X, Z = np.meshgrid(x0 + (np.arange(w) + .5) * S, z0 + (np.arange(h) + .5) * S)
    lidar = lambda x, z: D[np.clip(np.floor(np.asarray(z) + 800).astype(int), 0, D.shape[0] - 1), np.clip(np.floor(np.asarray(x) + 1470).astype(int), 0, D.shape[1] - 1)] - DATUM
    ground = sum(lidar(X + i, Z + j) for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9
    fade = lambda x, z: np.maximum(-FADE * np.maximum(0, EAST_X - np.asarray(x)), -99) if np.max(x) > 700 else -FADE * np.maximum(0, np.hypot(np.asarray(x) + 885, np.asarray(z) - WEST_Z)) if np.max(x) < -700 else -99 * np.ones(np.shape(x))
    low = np.maximum(-FADE * np.maximum(0, EAST_X - X), -FADE * np.hypot(X + 885, Z - WEST_Z))
    goal = np.clip(np.maximum(ground, low), None, 0)
    weight = np.full(X.shape, 0.03)
    for a, b in zip(RAIL[-3:] + [(-301.9, -226.2), (-287.1, -239), (-270, -254)], (RAIL[-3:] + [(-301.9, -226.2), (-287.1, -239), (-270, -254)])[1:]):
        weight[dist(X, Z, a, b)[0] < 17] = 0           # the freight track's own bank: here it stands on piers
    hold = np.zeros(X.shape)
    total = np.zeros(X.shape)
    lines = []
    ways = [("r", r) for r in R if (r.get("l") or 0) == 0 or r["pts"][:2] == [1230.1, -148.3]] + [("p", p) for p in P_ if (p.get("l") or 0) == 0 or p["pts"][0] == -307.7]
    for kind, way in ways:
        pts = dense(pairs(way["pts"]), 3)
        A = np.array(pts)
        ok = inside(ring, A[:, 0], A[:, 1])
        if ok.sum() < 3:
            continue
        half = (NARROW if way["w"] == 8.1 and way["k"] == "motorway" else way["w"]) / 2
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(A, axis=0).T))])
        if way["pts"][0] == -307.7:                     # the boardwalk: from bank to bank
            y = np.interp(s, [0, s[-1]], [lidar(-309.5, -240.1), lidar(-247.3, -236)])
        else:
            y = np.median([lidar(A[:, 0] + i, A[:, 1] + j) for i in (-1, 0, 1) for j in (-1, 0, 1)], axis=0)
        sig = 14 if kind == "r" else 9
        K = np.exp(-((s[:, None] - s[None]) / sig) ** 2 / 2)
        y = (K @ y) / K.sum(1)
        y = np.minimum(0, np.maximum(y, np.maximum(-FADE * np.maximum(0, EAST_X - A[:, 0]), -FADE * np.hypot(A[:, 0] + 885, A[:, 1] - WEST_Z))))
        # a way that comes down from the campus: at most 5.5 % (the footpaths 7)
        campus = np.full(len(A), 1e9); shore = np.full(len(A), 1e9)
        for i in range(len(ring)):
            d, _ = dist(A[:, 0], A[:, 1], ring[i], ring[(i + 1) % len(ring)])
            (campus if ring[i][2] == "zero" else shore)[:] = np.minimum(campus if ring[i][2] == "zero" else shore, d)
        for k in range(len(A)):
            if not ok[k] and campus[k] < shore[k]:
                y = np.maximum(y, -(0.055 if kind == "r" else 0.07) * np.abs(s - s[k]))
        y[~ok & (campus < shore)] = 0
        strong = 1.2 if kind == "r" else .7
        for i in range(len(A) - 1):
            if not (ok[i] or ok[i + 1]):
                continue
            c0, c1 = sorted((A[i, 0], A[i + 1, 0])); r0, r1 = sorted((A[i, 1], A[i + 1, 1]))
            sl = (slice(max(0, int((r0 - half - 3 - z0) / S)), int((r1 + half + 3 - z0) / S) + 1), slice(max(0, int((c0 - half - 3 - x0) / S)), int((c1 + half + 3 - x0) / S) + 1))
            d, t = dist(X[sl], Z[sl], A[i], A[i + 1])
            k = strong * (d < half + .8)
            total[sl] += k * (y[i] + (y[i + 1] - y[i]) * t); hold[sl] += k
        lines.append((kind, half, A, ok, way))
    on = hold > 0
    goal[on] = total[on] / hold[on]
    weight[on] = 1.5
    # relax: every place inside pulls to its goal and to its neighbours; over a zero edge the neighbour is 0, over a wall there is none
    inn = inside(ring, X, Z)
    zero = np.full(X.shape, 1e9); other = np.full(X.shape, 1e9)
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        d, _ = dist(X, Z, a, b)
        tgt = zero if a[2] == "zero" else other
        np.minimum(tgt, d, out=tgt)
    level = ~inn & (zero < other)
    F = np.where(inn, goal, 0.0)
    take = (inn | level).astype(float)
    for _ in range(1500):
        N = np.zeros(X.shape); n = np.zeros(X.shape)
        for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
            t = np.roll(take, sh, ax); N += t * np.roll(F, sh, ax); n += t
        F = np.where(inn, (weight * goal + N) / np.maximum(1e-9, weight + n), 0.0)
    # beside a zero edge the ground begins at 0 exactly: the last metres run straight up to it
    val = np.where(inn, F, np.nan)

    def at(x, z, keep=None):
        """The field at a place inside, from the inside alone."""
        u, v = (x - x0) / S - .5, (z - z0) / S - .5
        i, j = int(math.floor(u)), int(math.floor(v))
        s = n = 0.0
        for dj in (-1, 0, 1, 2):
            for di in (-1, 0, 1, 2):
                q = val[min(h - 1, max(0, j + dj)), min(w - 1, max(0, i + di))]
                if q == q:
                    k = max(0, 1.6 - abs(u - i - di)) * max(0, 1.6 - abs(v - j - dj))
                    s += k * q; n += k
        return s / n if n else 0.0
    return at, lines, (X, Z, val)


class Mesh:
    """A Delaunay triangulation, one point after another (Bowyer, Watson)."""

    def __init__(self, x0, z0, x1, z1):
        d = 40 * max(x1 - x0, z1 - z0)
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        self.p = [(cx - d, cz - d), (cx + d, cz - d), (cx, cz + d)]
        self.t = np.zeros((40000, 3), int); self.c = np.zeros((40000, 3)); self.alive = np.zeros(40000, bool); self.n = 0
        self.put((0, 1, 2))

    def put(self, t):
        (ax, az), (bx, bz), (cx, cz) = (self.p[i] for i in t)
        d = 2 * (ax * (bz - cz) + bx * (cz - az) + cx * (az - bz))
        if abs(d) < 1e-9:
            d = 1e-9
        ux = ((ax * ax + az * az) * (bz - cz) + (bx * bx + bz * bz) * (cz - az) + (cx * cx + cz * cz) * (az - bz)) / d
        uz = ((ax * ax + az * az) * (cx - bx) + (bx * bx + bz * bz) * (ax - cx) + (cx * cx + cz * cz) * (bx - ax)) / d
        self.t[self.n] = t; self.c[self.n] = (ux, uz, (ax - ux) ** 2 + (az - uz) ** 2); self.alive[self.n] = True; self.n += 1

    def add(self, x, z):
        for i in range(3, len(self.p)):
            if abs(self.p[i][0] - x) < 0.03 and abs(self.p[i][1] - z) < 0.03:
                return i
        n = self.n
        bad = np.nonzero(self.alive[:n] & ((self.c[:n, 0] - x) ** 2 + (self.c[:n, 1] - z) ** 2 < self.c[:n, 2] - 1e-7))[0]
        edges = {}
        for k in bad:
            a, b, c = self.t[k]
            for e in ((a, b), (b, c), (c, a)):
                if (e[1], e[0]) in edges:
                    del edges[(e[1], e[0])]
                else:
                    edges[e] = 1
        self.alive[bad] = False
        self.p.append((x, z)); i = len(self.p) - 1
        for a, b in edges:
            self.put((a, b, i))
        return i

    def tris(self):
        return self.t[:self.n][self.alive[:self.n]]

    def edges(self):
        return {tuple(sorted((int(a), int(b)))) for t in self.tris() for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}


def main(path, picture=None):
    D = np.load(path); D = D[D.files[0]] / 100.0
    ring = outline()
    at, lines, raster = field(D, ring)
    x0, z0 = min(p[0] for p in ring) - 3, min(p[1] for p in ring) - 3
    x1, z1 = max(p[0] for p in ring) + 3, max(p[1] for p in ring) + 3
    M = Mesh(x0, z0, x1, z1)
    for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1)):
        M.add(x, z)
    height, zeroed = {}, set()

    def put(x, z, y):
        i = M.add(round(x, 2), round(z, 2)); height.setdefault(i, y); return i
    # the outline, then the bank behind the boardwalk (water between the two): their edges have to come out as edges
    ids = []
    for k, (x, z, kind) in enumerate(ring):
        near0 = kind == "zero" or ring[k - 1][2] == "zero"
        ids.append(put(x, z, 0.0 if near0 else at(x, z)))
    want = [(ids[k], ids[(k + 1) % len(ids)], ring[k][2]) for k in range(len(ids))]
    bank = [put(x, z, at(x, z)) for x, z in BANK]
    want += [(a, b, "bank") for a, b in zip(bank, bank[1:])]

    def conform():
        while True:
            have, cut = M.edges(), False
            for a, b, kind in list(want):
                if tuple(sorted((a, b))) in have:
                    continue
                (ax, az), (bx, bz) = M.p[a], M.p[b]
                if math.dist((ax, az), (bx, bz)) < 0.4:
                    raise SystemExit(f"cannot draw the edge at {ax},{az}")
                x, z = (ax + bx) / 2, (az + bz) / 2
                i = put(x, z, 0.0 if kind == "zero" else (height[a] + height[b]) / 2)
                want.remove((a, b, kind)); want.extend([(a, i, kind), (i, b, kind)]); cut = True
            if not cut:
                return
    conform()
    # then the places where the triangles miss the field most, until they fit
    cand = []
    for kind, half, A, ok, way in lines:
        for e in (-half - .4, 0, half + .4):
            for x, z in offset([tuple(p) for p in A], e)[::2]:
                cand.append((x, z, 0.05 if kind == "r" else 0.07))
    X, Z, V = raster
    for j in range(1, X.shape[0], 3):
        for i in range(1, X.shape[1], 3):
            cand.append((X[j, i], Z[j, i], 0.2))
    C = np.array(cand)
    d = np.full(len(C), 1e9)
    poly = [M.p[i] for i in ids]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        d = np.minimum(d, dist(C[:, 0], C[:, 1], a, b)[0])
    C = C[inside(ring, C[:, 0], C[:, 1]) & (d > 1.6)]
    Y = np.array([at(x, z) for x, z, _ in C])

    def cellsof():
        T = np.array([t for t in M.tris() if min(t) > 2])
        Q = np.array(M.p)[T]
        m = Q.mean(1)
        keep = inside(ring, m[:, 0], m[:, 1])
        return T[keep], T[~keep]
    for step in range(60):
        T, _ = cellsof()
        Q = np.array(M.p)[T]; H = np.array([[height[i] for i in t] for t in T])
        best = {}
        for k in range(len(T)):
            a, b, c = Q[k]
            det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            box = (C[:, 0] >= Q[k, :, 0].min()) & (C[:, 0] <= Q[k, :, 0].max()) & (C[:, 1] >= Q[k, :, 1].min()) & (C[:, 1] <= Q[k, :, 1].max())
            I = np.nonzero(box)[0]
            if not len(I):
                continue
            u = ((C[I, 0] - a[0]) * (c[1] - a[1]) - (C[I, 1] - a[1]) * (c[0] - a[0])) / det
            v = ((b[0] - a[0]) * (C[I, 1] - a[1]) - (b[1] - a[1]) * (C[I, 0] - a[0])) / det
            q = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
            I = I[q]
            if not len(I):
                continue
            off = np.abs(H[k, 0] + (H[k, 1] - H[k, 0]) * u[q] + (H[k, 2] - H[k, 0]) * v[q] - Y[I]) / C[I, 2]
            w = int(np.argmax(off))
            if off[w] > 1:
                best[int(I[w])] = off[w]
        if not best:
            break
        done = []
        for i in sorted(best, key=best.get, reverse=True):
            x, z = C[i, :2]
            if any(math.dist((x, z), q) < 3.2 for q in done) or min(math.dist((x, z), p) for p in M.p[3:]) < 1.4:
                C[i, 2] = 9
                continue
            put(x, z, Y[i]); done.append((x, z))
        conform()
        if not done:
            break
    T, out = cellsof()
    cells = []
    wet = BANK + [(-240, -262), (-306.75, -262)]
    for t in T:
        q = [(*M.p[i], height[i]) for i in t]
        (ax, az, ay), (bx, bz, by), (cx, cz, cy) = q
        det = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
        a = ((by - ay) * (cz - az) - (cy - ay) * (bz - az)) / det
        b = ((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / det
        m = [sum(p[k] for p in q) / 3 for k in (0, 1)]
        kind = 1 if inside(wet, np.array(m[0]), np.array(m[1])) else 0
        cells.append([kind, *(round(v, 2) for p in q for v in p[:2]), *(float(f"{v:.6g}") for v in (a, b, ay - a * ax - b * az))])
    level = [[round(v, 2) for i in t for v in M.p[i]] for t in out]
    # the outline again, with the points that were put in between
    chain = {}
    for a, b, kind in want:
        if kind != "bank":
            chain[a] = (b, kind)
    edge, i = [], ids[0]
    while True:
        b, kind = chain[i]; edge.append([*(round(v, 2) for v in M.p[i]), kind]); i = b
        if i == ids[0]:
            break
    slope = sorted((math.hypot(c[7], c[8]), c) for c in cells if c[0] == 0)
    print(f"{len(cells)} triangles, {len(level)} level ones round them, {len(edge)} edges; lowest {min(height.values()):.2f}")
    print("steepest:", *(f"{s * 100:.0f} % at {sum(c[1:7:2]) / 3:.0f},{sum(c[2:8:2]) / 3:.0f}" for s, c in slope[-8:]), sep="\n   ")
    row = lambda list_: ",\n".join(json.dumps(v, separators=(",", ":")) for v in list_)
    with open(os.path.join(HERE, "../src/land-river.js"), "w") as f:
        f.write("// Written by tools/fit_river_land.py: the low strip between the campus and the river. Read by src/land.js; format: src/land-data.js.\n")
        f.write("export const RIVER_LAND = {\n\"box\":" + json.dumps([round(v, 2) for v in (x0, z0, x1, z1)]) + ",\n\"outline\":[" + row(edge) + "],\n\"level\":[" + row(level) + "],\n\"cells\":[" + row(cells) + "]\n};\n")
    if picture:
        draw(picture, cells, edge, lines)


def draw(name, cells, edge, lines):
    from PIL import Image, ImageDraw
    s, x0, z0, x1, z1 = 3.2, -900, -660, 1110, -40
    im = Image.new("RGB", (int((x1 - x0) * s), int((z1 - z0) * s)), (225, 225, 220)); d = ImageDraw.Draw(im)
    P = lambda x, z: ((x - x0) * s, (z - z0) * s)
    for c in cells:
        y = sum(c[7] * c[1 + 2 * k] + c[8] * c[2 + 2 * k] + c[9] for k in range(3)) / 3
        q = max(0, min(1, -y / 3.6)); d.polygon([P(c[1 + 2 * k], c[2 + 2 * k]) for k in range(3)], fill=(int(235 - 190 * q), int(225 - 90 * q), int(120 + 60 * q)) if not c[0] else (90, 90, 230), outline=(120, 120, 120))
    for kind, half, A, ok, way in lines:
        d.line([P(*p) for p in A], fill=(20, 20, 20) if kind == "r" else (170, 40, 20), width=2)
    for i, (x, z, k) in enumerate(edge):
        b = edge[(i + 1) % len(edge)]; d.line([P(x, z), P(b[0], b[1])], fill={"zero": (0, 150, 0), "wall": (230, 0, 0), "water": (0, 0, 230)}[k], width=3)
    im.save(name)


if __name__ == "__main__":
    main(*sys.argv[1:])
