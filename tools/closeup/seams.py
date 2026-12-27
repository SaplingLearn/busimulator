"""Light that comes through where walls meet, stopped once every building stands.

backs()   A wall drawn storey by storey beside one drawn in a single sheet shares the corner's line with it but not
          its corner points. The two are rounded to pixels apart, and here and there a pixel of the line belongs to
          neither: a row of bright dots, the sky seen through the house. Cutting every sheet at its neighbour's
          points would cost 77,000 triangles; a strip a few centimetres wide close behind the line costs two, in the
          wall's own colour, and is all that can be seen through such a gap.
floors()  The shadow map holds the backs of things only (src/look.js). Of a house that is the walls on its shaded side;
          seen from the sun, nothing covers the ground inside it, for there is no floor. A soft shadow asks what lies
          round a point too, so the ground at the foot of a shaded wall took light from inside the house: a bright line
          along it, and along the top of a stone base. A sheet looking down, a little above the highest of
          those, covers it. It has no upper side, and the picture leaves it out (the kind `shade` in
          src/building-surface.js): it is in the shadow map only.
apart()   Two sheets in one plane flicker, and windows 6 mm before their wall do so from 130 m on: torn triangles of
          wall over the glass. What lies on top is brought forward, with the light in it.
"""
import bisect
import math

from . import grammar

G = None

PLAIN = {"shade_floor": (40, 38, 36)}

DEEP, WIDE = 0.02, 0.05         # m: how far behind the line a strip stands, and at most half its width
WALLISH = 0.45                  # m2: smaller faces are trim, with a wall behind them
SHEET = 1.3                     # m: the height of the sheet: above every stone base
APART = {"main": (.009, .014), "detail": (.0012, .005)}         # m: sheets nearer than this are brought this far apart


def run(mesh, done):
    floors(mesh, done)
    backs(mesh)


def apart(mesh, ctx, done):
    """Bring forward what lies in the plane of another face of the same building, or all but."""
    planes, faces = {}, []
    for t, m in (("main", mesh), ("detail", mesh.detail)):
        starts = [d.start[t] for d in done]
        for mat, p in m.prims.items():
            marks, pos, nrm, v = [q.get(mat, (0,))[0] for q in starts], p.pos, p.nrm, 0
            for n in p.polys:
                i, v = v, v + n
                N = nrm[3 * i:3 * i + 3]
                if n > 8 or abs(N[1]) > .02 or not _near(pos[3 * i], pos[3 * i + 2]):
                    continue
                ys = pos[3 * i + 1:3 * (i + n):3]
                us = [N[2] * pos[3 * k] - N[0] * pos[3 * k + 2] for k in range(i, i + n)]
                box = min(us), max(us), min(ys), max(ys)
                if (box[1] - box[0]) * (box[3] - box[2]) < .05:
                    continue
                d = N[0] * pos[3 * i] + N[2] * pos[3 * i + 2]
                b, a = bisect.bisect_right(marks, i) - 1, math.atan2(N[0], N[2]) * 200
                faces.append([d, box, t, mat, p, i, n, us, ys, 0.0, round(a)])
                for key in ((b, round(a)), (b, math.floor(a) + .5)):            # (two rows of drawers: none falls between two of both)
                    planes.setdefault(key, []).append(faces[-1])
    moved, count, pairs = {}, 0, []
    for L in planes.values():
        L.sort(key=lambda f: f[0])
        for k, f in enumerate(L):
            for g in L[k + 1:]:
                if g[0] - f[0] > APART["main"][0]:
                    break
                least, most = APART["main" if f[2] == g[2] == "main" else "detail"]
                if g[0] - f[0] > least or f[3] == g[3]:
                    continue
                a, b = f[1], g[1]
                if min(a[1], b[1]) - max(a[0], b[0]) < .04 or min(a[3], b[3]) - max(a[2], b[2]) < .04:
                    continue
                A = _overlap(f, g)
                if A < .03:
                    continue
                # in one plane, what is covered by the greater part is the trim; else the one before the other already
                top, low = (g, f) if g[0] - f[0] > .0012 or f[2] != g[2] and g[2] == "detail" else \
                    (f, g) if f[2] != g[2] or _size(f) < _size(g) else (g, f)
                pairs.append((top, low, most))
    for _ in range(4):                                          # what lies on something that was moved moves with it
        for top, low, most in pairs:
            top[9] = max(top[9], low[0] + low[9] + most - top[0])
    for f in faces:
        if f[9] > 0:
            pos, N = f[4].pos, f[4].nrm[3 * f[5]:3 * f[5] + 3]
            for q in range(f[5], f[5] + f[6]):
                pos[3 * q] += N[0] * f[9]
                pos[3 * q + 2] += N[2] * f[9]
            moved.setdefault((f[10], round(f[0] * 20)), []).append(f)
            count += 1
    for p in ctx.lit.prims.values():                            # the lit panes stand a few mm before the glass
        pos, nrm, v = p.pos, p.nrm, 0
        for n in p.polys:
            i, v = v, v + n
            N = nrm[3 * i:3 * i + 3]
            if abs(N[1]) > .02:
                continue
            d, y = N[0] * pos[3 * i] + N[2] * pos[3 * i + 2], sum(pos[3 * i + 1:3 * (i + n):3]) / n
            u = sum(N[2] * pos[3 * k] - N[0] * pos[3 * k + 2] for k in range(i, i + n)) / n
            r = round(math.atan2(N[0], N[2]) * 200)
            by = max((f[9] for a in (-1, 0, 1) for b in (-1, 0, 1) for f in moved.get((r + a, round(d * 20) + b), ())
                      if -.001 < d - f[0] < .02 and f[1][0] < u < f[1][1] and f[1][2] < y < f[1][3]), default=0.0)
            for k in range(i, i + n) if by else ():
                pos[3 * k] += N[0] * by
                pos[3 * k + 2] += N[2] * by
    return count


def _size(f):
    (a, b, c, e) = f[1]
    return (b - a) * (e - c)


def _overlap(f, g):
    """m2 that two convex faces of one plane share (each clipped as it lies: along, up)."""
    P, C = list(zip(f[7], f[8])), list(zip(g[7], g[8]))
    turn = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(C, C[1:] + C[:1]))
    for a, b in zip(C, C[1:] + C[:1]):
        side = [(1 if turn > 0 else -1) * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) for p in P]
        out = []
        for k in range(len(P)):
            j = (k + 1) % len(P)
            if side[k] >= 0:
                out.append(P[k])
            if (side[k] >= 0) != (side[j] >= 0):
                w = side[k] / (side[k] - side[j])
                out.append((P[k][0] + (P[j][0] - P[k][0]) * w, P[k][1] + (P[j][1] - P[k][1]) * w))
        P = out
        if len(P) < 3:
            return 0.0
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2


def _near(x, z, more=130.0):
    a, b, c, d = grammar.REACH
    return a - more < x < b + more and c - more < -z < d + more


def _faces(mesh, least):
    """(material, primitive, first vertex, vertices) of the flat convex faces of the main mesh near the walkable map."""
    for m, p in mesh.prims.items():
        pos, v = p.pos, 0
        for n in p.polys:
            i, v = v, v + n
            if 3 <= n <= 8 and _near(pos[3 * i], pos[3 * i + 2]) and _area(pos, i, n) >= least:
                yield m, p, i, n


def _area(pos, i, n):
    x = y = z = 0.0
    a = 3 * i
    for k in range(1, n - 1):
        b, c = a + 3 * k, a + 3 * k + 3
        ux, uy, uz, vx, vy, vz = pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2], pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]
        x, y, z = x + uy * vz - uz * vy, y + uz * vx - ux * vz, z + ux * vy - uy * vx
    return math.sqrt(x * x + y * y + z * z) / 2


def backs(mesh):
    """Strips behind the lines where walls meet that are cut at different places. On the detail tier: it neither casts
    shadows nor stops anybody."""
    lines = {}
    for m, p, i, n in _faces(mesh, WALLISH):
        if not G.CLOSEUP.bare_walls.is_wall(m) and m not in G.TEXTURED:
            continue
        pos, nrm = p.pos, p.nrm
        N = tuple(nrm[3 * i:3 * i + 3])
        if abs(N[1]) > .05:
            continue
        band = None if p.uv is None else min(G.NBANDS - 1, max(0, int(sum(p.uv[2 * k + 1] for k in range(i, i + n)) / n * G.NBANDS)))
        cx = sum(pos[3 * k] for k in range(i, i + n)) / n
        cz = sum(pos[3 * k + 2] for k in range(i, i + n)) / n
        for k in range(n):
            a, b = 3 * (i + k), 3 * (i + (k + 1) % n)
            A, B = pos[a:a + 3], pos[b:b + 3]
            h = math.hypot(B[0] - A[0], B[2] - A[2])
            if h < .004 and abs(B[1] - A[1]) > .3:              # upright: known by its plan point
                key, s, t = (round(A[0] * 100), round(A[2] * 100)), *sorted((A[1], B[1]))
            elif h > .5 and abs(B[1] - A[1]) < .004:            # level: by its height and its line in plan
                ex, ez = (B[0] - A[0]) / h, (B[2] - A[2]) / h
                if ex < -1e-6 or abs(ex) <= 1e-6 and ez < 0:
                    ex, ez = -ex, -ez
                key = (round(A[1] * 100), round(math.atan2(ez, ex) * 400), round((A[0] * ez - A[2] * ex) * 50))
                s, t = sorted((A[0] * ex + A[2] * ez, B[0] * ex + B[2] * ez))
            else:
                continue
            lines.setdefault(key, []).append((round(s, 3), round(t, 3), N, (cx, cz), m, tuple(A), tuple(B), band))
    n = 0
    for key, L in lines.items():
        if len(L) < 3:
            continue
        pairs = {}
        for e in L:                                             # an edge two faces share from end to end is closed
            pairs[e[:2]] = pairs.get(e[:2], 0) + 1
        L = sorted((e for e in L if pairs[e[:2]] == 1), key=lambda e: e[:2])
        i = 0
        while i < len(L):
            j, end = i + 1, L[i][1]
            while j < len(L) and L[j][0] < end - .002:
                end = max(end, L[j][1])
                j += 1
            run_, i = L[i:j], j
            ends = sorted({q for e in run_ for q in e[:2]})
            cut = [e for e in run_ if any(e[0] + .003 < q < e[1] - .003 for q in ends)]
            if cut:
                n += _strip(mesh.detail, key, run_, min(e[0] for e in cut), max(e[1] for e in cut))
    return n + _slits(mesh.detail, lines)


def _slits(m, lines):
    """Upright edges that miss each other by up to 2 cm: two walls that were each worked out by themselves."""
    free, n = {}, 0
    for key, L in lines.items():
        if len(key) == 2:
            for e in L:
                if e[1] - e[0] > .5 and not any(f is not e and min(e[1], f[1]) - max(e[0], f[0]) > .5 * (e[1] - e[0]) for f in L):
                    free.setdefault((key[0] // 3, key[1] // 3), []).append((len(free), key, e))
    for (i, j), L in free.items():
        for *o, e in L:
            for *q, f in (f for a in (-1, 0, 1) for b in (-1, 0, 1) for f in free.get((i + a, j + b), ())):
                s, t = max(e[0], f[0]), min(e[1], f[1])
                d = math.hypot(e[5][0] - f[5][0], e[5][2] - f[5][2])
                if o < q and .0004 < d < .022 and t - s > .5 and e[2][0] * f[2][0] + e[2][2] * f[2][2] > -.3:
                    n += _strip(m, (0, 0), [e, f], s, t)
    return n


def _strip(m, key, L, s, t):
    """The strip behind the line from s to t that the faces of L share."""
    size = {}
    for e in L:
        size[e[2]] = size.get(e[2], 0) + e[1] - e[0]
    big = sorted(size, key=size.get, reverse=True)
    N = big[0]
    other = next((q for q in big[1:] if N[0] * q[0] + N[2] * q[2] < .999), None)
    x, z = N[0], N[2]
    deep, wide = DEEP / 2, WIDE
    flat = [e for e in L if N[0] * e[2][0] + N[2] * e[2][2] > .999]
    if not other and len({_side(e, len(key) == 2) for e in flat}) < 2:
        return 0                                                # all on one side of it: the edge of an opening, and the strip would show in there
    if other:
        x, z = N[0] + other[0], N[2] + other[2]
        k = math.hypot(x, z)
        if k < .35:                                             # the two sides of a thin slab
            return 0
        x, z = x / k, z / k
        e = next(e for e in L if e[2] == other)
        out = (e[3][0] - e[5][0]) * N[0] + (e[3][1] - e[5][2]) * N[2] > .01     # the walls look at each other: the corner of a court
        deep = DEEP
        if not out:
            c = x * N[0] + z * N[2]                             # cosine of half the angle between the two normals
            wide = min(WIDE, .9 * deep * c / max(1e-3, math.sqrt(max(0.0, 1 - c * c))))
    e = max(flat, key=lambda e: (round(e[5][0] * N[0] + e[5][2] * N[2], 3), e[1] - e[0]))       # (of two sheets the one in front)
    uv = None
    if e[7] is not None:                                        # a painted wall: its plain strip
        a, b, lo, hi = G.plain_strip(e[7])
        uv = ((a, lo), (b, lo), (b, hi), (a, hi))
    _quad(m, e[4], len(key) == 2, L[0][5], L[0][6], s + .004, t - .004, x, z, deep, wide, uv)
    return 1


def _side(e, upright):
    """On which side of its edge a face lies: they run round it to the left, seen from outside."""
    (x, _, z), A, B = e[2], e[5], e[6]
    return (B[1] > A[1]) if upright else (B[0] - A[0]) * z - (B[2] - A[2]) * x > 0


def _quad(m, mat, upright, A, B, s, t, x, z, deep, wide, uv):
    if upright:
        ex, ez = z, -x                                          # to the right, seen from outside
        px, pz = A[0] - x * deep, A[2] - z * deep
        q = [(px - ex * wide, s, pz - ez * wide), (px + ex * wide, s, pz + ez * wide), (px + ex * wide, t, pz + ez * wide), (px - ex * wide, t, pz - ez * wide)]
    else:
        h = math.hypot(B[0] - A[0], B[2] - A[2])
        ex, ez = (B[0] - A[0]) / h, (B[2] - A[2]) / h
        if ex < -1e-6 or abs(ex) <= 1e-6 and ez < 0:
            ex, ez = -ex, -ez
        d = A[0] * ex + A[2] * ez
        P = [(A[0] + ex * (v - d) - x * deep, A[2] + ez * (v - d) - z * deep) for v in (s, t)]
        if (P[1][0] - P[0][0]) * z - (P[1][1] - P[0][1]) * x < 0:
            P.reverse()
        q = [(P[0][0], A[1] - wide, P[0][1]), (P[1][0], A[1] - wide, P[1][1]), (P[1][0], A[1] + wide, P[1][1]), (P[0][0], A[1] + wide, P[0][1])]
    m.face(mat, q, uv)


def floors(mesh, done):
    """The sheets that keep the sun off the ground inside the houses, one for every closed outline that stands on it."""
    solid = G.CLOSEUP.bare_walls.solids(done)
    walls = {}                                                  # plan cells of 8 m: the upright faces that pass the sheet's height
    for m, p in mesh.prims.items():
        pos, nrm, v = p.pos, p.nrm, 0
        for n in p.polys:
            i, v = v, v + n
            if abs(nrm[3 * i + 1]) > .2 or not _near(pos[3 * i], pos[3 * i + 2]):
                continue
            ys = pos[3 * i + 1:3 * (i + n):3]
            if min(ys) > SHEET - .02 or max(ys) < SHEET + .02:
                continue
            N = (nrm[3 * i], -nrm[3 * i + 2])
            us = [pos[3 * k] * -N[1] + -pos[3 * k + 2] * N[0] for k in range(i, i + n)]
            f = (N, pos[3 * i] * N[0] - pos[3 * i + 2] * N[1], min(us), max(us))
            for c in {(int((N[0] * f[1] - N[1] * u) // 8), int((N[1] * f[1] + N[0] * u) // 8)) for u in _steps(f[2], f[3], 4.0)}:
                walls.setdefault(c, []).append(f)
    n = 0
    for d in done:
        for ring, base, top in d.massing:
            if base > .5 or top < 2.6 or len(ring) < 3 or not any(_near(x, -y, 30.0) for x, y in ring):     # (farther off the line is thinner than a pixel)
                continue
            if G.signed_area(ring) < 0:
                ring = ring[::-1]
            got = _closed(ring, walls, solid)
            if got:
                mesh.flat("shade_floor", [got], SHEET, up=False)
                n += 1
    return n


def _steps(a, b, size):
    k = max(1, math.ceil((b - a) / size))
    return [a + (b - a) * i / k for i in range(k + 1)]


def _closed(ring, walls, solid):
    """The ring moved out to the walls that are drawn round it; None when they do not close it (an arcade, a roof on posts).
    Where the next house stands against it there may be none."""
    n, off, bare, whole = len(ring), [], 0.0, 0.0
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < 1e-6:
            off.append(0.0)
            continue
        e = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        N = (e[1], -e[0])
        o0 = a[0] * N[0] + a[1] * N[1]
        best = []
        for u in _steps(0.0, L, 1.5) if L > 3 else [L / 2]:
            u = min(max(u, .15), L - .15) if L > .3 else L / 2
            x, y = a[0] + e[0] * u, a[1] + e[1] * u
            near = None
            for f in walls.get((int(x // 8), int(y // 8)), ()):
                c = f[0][0] * N[0] + f[0][1] * N[1]
                w = x * -f[0][1] + y * f[0][0]
                if c < .5 or not f[2] - .05 <= w <= f[3] + .05:
                    continue
                o = (f[1] - (x * f[0][0] + y * f[0][1])) / c        # how far along N the wall stands before the outline
                if -1.2 < o < .5 and (near is None or o > near):
                    near = o
            best.append(0.0 if near is None and solid(x + N[0] * .8, y + N[1] * .8, SHEET) else near)
        shut = [o for o in best if o is not None]
        whole += L
        bare += L * (1 - len(shut) / len(best))
        off.append(min(shut) - .03 if shut else -.1)
    if bare > .2 * whole:
        return None
    out = []
    for i in range(n):
        p, a, b = ring[i - 1], ring[i], ring[(i + 1) % n]
        e, f = _unit(p, a), _unit(a, b)
        if not e or not f:
            continue
        n0, n1, d0, d1 = (e[1], -e[0]), (f[1], -f[0]), off[i - 1], off[i]
        x = n0[0] * n1[1] - n0[1] * n1[0]
        if abs(x) < .1:
            o = min(d0, d1)
            out.append((a[0] + n1[0] * o, a[1] + n1[1] * o))
        else:
            out.append((a[0] + (d0 * n1[1] - d1 * n0[1]) / x, a[1] + (d1 * n0[0] - d0 * n1[0]) / x))
    return out if len(out) > 2 and abs(G.signed_area(out)) > 4 else None


def _unit(a, b):
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    return ((b[0] - a[0]) / L, (b[1] - a[1]) / L) if L > 1e-6 else None
