"""What make_interiors.py refuses (errors) and mentions (warnings). See docs/plan-interiors.md, "Checks"."""
import math

from . import _facade
from ._builder import PERSON, area, rot_of, seg_dist

GRID = 0.14
CLIMB = 0.5               # m: the highest step one takes (STEP of src/interiors-world.js, a little less)


def overlap(a, b, slack=0.02):
    """Two convex polygons overlap by more than slack in every direction (separating axes)."""
    for r in (a, b):
        for i in range(len(r)):
            p, q = r[i - 1], r[i]
            L = math.dist(p, q)
            if L < 1e-6:
                continue
            n = ((q[1] - p[1]) / L, -(q[0] - p[0]) / L)
            A, B = [[s[0] * n[0] + s[1] * n[1] for s in c] for c in (a, b)]
            if min(max(A), max(B)) - max(min(A), min(B)) < slack:
                return False
    return True


def footprints(kit, p):
    """[(ring on the plan, y0, y1)] of a placement's solids; its drawn box when it has none and is asked for."""
    c, s = math.cos(math.radians(p["rot"])), math.sin(math.radians(p["rot"]))
    out = []
    for x0, x1, y0, y1, z0, z1 in kit.parts[p["part"]].solids:
        # part x runs along the rot's right hand, z out of its front; see fit() in the kit
        out.append(([(p["u"] + x * c + z * s, p["v"] + x * s - z * c) for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0))], p["y"] + y0, p["y"] + y1))
    return out


def check(I):
    err, warn, b = I.errors, I.warnings, I.b
    rooms = I.rooms
    down = lambda v: v.base - (0.6 if v.base > 0.5 else 12)                     # below the ground there may be floors
    behind = lambda p, r: any(w.y0 < r.y + r.h and w.y1 > r.y and _behind(w, p) for w in b.windows)        # in a bow, which the outline leaves out
    inside = lambda p, y: any(_facade._inside(v.ring, p) and down(v) <= y <= v.top + 3.5 or min(seg_dist(p, v.ring[i - 1], v.ring[i]) for i in range(len(v.ring))) < 0.05 for v in b.volumes)
    for r in rooms:
        R = r.ring
        if r.area < 0.6:
            err.append(f"{r.name}: only {r.area:.2f} m2")
        if not 1.9 < r.h < 40:
            err.append(f"{r.name}: {r.h:.2f} m high")
        for i in range(len(R)):
            for j in range(i + 2, len(R)):
                if (j + 1) % len(R) != i and _crosses(R[i], R[(i + 1) % len(R)], R[j], R[(j + 1) % len(R)]):
                    err.append(f"{r.name}: its walls cross")
        out = [p for p in R if not inside(p, r.y + 0.5) and not behind(p, r)]
        if out:
            err.append(f"{r.name}: corner {out[0][0]:.2f}, {out[0][1]:.2f} is outside the building")
        for e, ops in r.openings.items():
            L = r.edge(e)[2]
            for i, (t0, t1, y0, y1, o) in enumerate(ops):
                if t0 < -1e-6 or t1 > L + 1e-6 or y0 < r.y - 0.26 or y1 > r.y + r.h + 1e-6:
                    err.append(f"{r.name}: a {o.kind} runs over the edge of its wall")
                for u0, u1, z0, z1, p in ops[i + 1:]:
                    if t0 < u1 - 0.01 and t1 > u0 + 0.01 and y0 < z1 - 0.01 and y1 > z0 + 0.01:
                        err.append(f"{r.name}: a {o.kind} and a {p.kind} overlap on wall {e}")
    for i, r in enumerate(rooms):
        for s in rooms[i + 1:]:
            if r.y + r.h < s.y + 0.05 or s.y + s.h < r.y + 0.05:
                continue
            if _touch(r.ring, s.ring):
                err.append(f"{r.name} and {s.name} overlap (or have no wall between them)")
    _furniture(I, err, warn)
    _stairs(I, err)
    _reach(I, err, warn)
    ys = [I.floors[k][:2] for k in I.floors]
    left = [w for w in b.windows if w.i not in I.skipped and not getattr(w, "cut", None) and any(y + 0.3 < (w.y0 + w.y1) / 2 < y + h for y, h in ys)]
    if left:
        warn.append(f"{len(left)} windows of the facade have no room behind them: " + ", ".join(f"{w.i} (storey {w.storey}, facing {w.facing:.0f}, u {w.u:.1f} v {w.v:.1f} y {w.y0:.1f})" for w in left[:4]) + (" ..." if len(left) > 4 else ""))
    lit = {r.i for r, *_ in I.lamps} | {p["room"].i for p in I.placed if I.kit.parts[p["part"]].lights}
    dark = [r.name for r in rooms if r.i not in lit]
    if dark:
        warn.append("no lamp in " + ", ".join(dark[:8]))
    bare = [r.name for r in rooms if r.o["use"] != "lift" and not any(p["room"] is r for p in I.placed)]
    if bare:
        warn.append("nothing stands in " + ", ".join(bare[:8]))
    if not any(o.kind == "entry" or o.link for o in I.ports):      # a front door, or a way in from the house next door
        err.append("no entry")
    return err, warn


def _behind(w, p):
    """p lies within 1.6 m behind the pane of facade window w, or beside it where two panes of a bow meet."""
    f = math.radians(w.facing)
    n = (math.sin(f), -math.cos(f))
    x, y = p[0] - w.u, p[1] - w.v
    return 0.02 < -(x * n[0] + y * n[1]) < 1.6 and abs(x * n[1] - y * n[0]) < w.w / 2 + 0.95


def _stairs(I, err):
    """Nothing across the foot or head of a stair, and room for a head all the way up."""
    solids = [(q, y0, y1, w) for q, y0, y1, w in I.solids] + [(*f, p["part"]) for p in I.placed for f in footprints(I.kit, p)]

    def hit(p, y0, y1, own=()):
        return next((w for q, a, b, w in solids if a < y1 and b > y0 and w not in own and _facade._inside(q, p)), None)
    for r, a, b, e, what in I.ends:
        L = math.dist(a, b)
        side = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        for s in (-0.2, 0, 0.2):
            for k in range(-16, 6):
                p = tuple((a[i] + b[i]) / 2 + side[i] * s + e[i] * k * 0.025 for i in (0, 1))
                w = hit(p, r.y + 0.4, r.y + 1.7, ("stair",))
                if w:
                    break
            else:
                continue
            err.append(f"{what} is blocked by a {w}")
            break
    for q, y0, y1, d, kind in I.walks:
        if kind != "flight" or not d:
            continue
        for k in range(1, 12):
            t = k / 12
            p = tuple((q[0][i] + q[3][i]) / 2 * (1 - t) + (q[1][i] + q[2][i]) / 2 * t for i in (0, 1))
            y = y0 + (y1 - y0) * t
            w = hit(p, y + 0.5, y + 1.85)
            if w:
                err.append(f"no headroom on the stair at {p[0]:.2f}, {p[1]:.2f}, {y:.2f} m up: a {w} (declare the lower stair first, or under=\"open\")")
                break


def _side(a, b, c):
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def _crosses(a, b, c, d):
    e = 1e-7
    return _side(a, b, c) * _side(a, b, d) < -e and _side(c, d, a) * _side(c, d, b) < -e


def _touch(A, B, gap=0.055):
    """Two rings overlap or come nearer than a wall's thickness."""
    if _facade._inside(A, B[0]) or _facade._inside(B, A[0]):
        return True
    for i in range(len(A)):
        a, b = A[i - 1], A[i]
        for j in range(len(B)):
            c, d = B[j - 1], B[j]
            if _crosses(a, b, c, d) or min(seg_dist(a, c, d), seg_dist(b, c, d), seg_dist(c, a, b), seg_dist(d, a, b)) < gap:
                return True
    return False


def _furniture(I, err, warn):
    solid = []
    for p in I.placed:
        r, part = p["room"], I.kit.parts[p["part"]]
        name = f"{p['part']} in {r.name} at {p['u']:.2f}, {p['v']:.2f}"
        if p["how"] == "wall" and not p["loose"]:
            e, t = p["wall"]
            x0, x1, y0, y1, z0, z1 = part.box_
            L = r.edge(e)[2]
            if t - x0 > L + 0.03 or t - x1 < -0.03:                    # a part's x runs against the wall's own direction
                err.append(f"{name}: sticks out past the end of the wall")
            for t0, t1, q0, q1, o in r.openings[e]:
                if t - x1 < t1 - 0.03 and t - x0 > t0 + 0.03 and p["y"] + y0 < q1 - 0.03 and p["y"] + y1 > q0 + 0.03:
                    err.append(f"{name}: stands over a {o.kind}")
        if p["how"] == "ceiling":
            continue
        for ring, y0, y1 in footprints(I.kit, p):
            if p["loose"]:
                continue
            for q in ring:
                if not r.holds(q) and min(seg_dist(q, *r.edge(e)[:2]) for e in range(len(r.ring))) > 0.035:
                    err.append(f"{name}: sticks into a wall")
                    break
            for z, z0, z1, what in I.zones:
                if y0 < z1 - 0.05 and y1 > z0 + 0.05 and overlap(ring, z, 0.03):
                    err.append(f"{name}: is in {what}")
            for ring2, q0, q1, n2, i2 in solid:
                if i2 != p["i"] and y0 < q1 - 0.03 and y1 > q0 + 0.03 and overlap(ring, ring2, 0.03):
                    err.append(f"{name}: stands in {n2}")
            solid.append((ring, y0, y1, name, p["i"]))
        for ring, q0, q1, what in I.solids:
            if what in ("item", "solid") and not p["loose"]:
                for f, y0, y1 in footprints(I.kit, p):
                    if y0 < q1 - 0.03 and y1 > q0 + 0.03 and overlap(f, ring, 0.03):
                        err.append(f"{name}: stands in a built-in {what}")


def _standing(r, solids, walks):
    """Where one can stand in a room: {(i, j, height): piece}, numbers of connected pieces. Heights are the
    floor, platforms, steps and stairs; one gets from cell to cell where they differ by at most a high step."""
    u0, v0, u1, v1 = r.rect
    g = GRID if r.area < 400 else 0.28
    edges = [r.edge(e)[:2] for e in range(len(r.ring))]
    near = lambda q: (min(p[0] for p in q), min(p[1] for p in q), max(p[0] for p in q), max(p[1] for p in q))
    ni, nj = int((u1 - u0) / g) + 1, int((v1 - v0) / g) + 1
    span = lambda a, b, o, n: range(max(0, int((a - o) / g) - 1), min(n, int((b - o) / g) + 2))
    at = {}
    for i in range(ni):
        for j in range(nj):
            p = (u0 + g * (i + 0.5), v0 + g * (j + 0.5))
            if _facade._inside(r.ring, p) and min(seg_dist(p, *e) for e in edges) >= PERSON - 0.01:
                at[i, j] = (p, [] if any(a < p[0] < c and b < p[1] < d for a, b, c, d in r.floor_voids) else [r.y])
    for ring, y0, y1, d, _ in walks:
        if max(y0, y1) < r.y - 0.3 or min(y0, y1) > r.y + r.h - 1.7:
            continue
        a, b, c, e = near(ring)
        ts = [q[0] * d[0] + q[1] * d[1] for q in ring] if d else None
        for i in span(a, c, u0, ni):
            for j in span(b, e, v0, nj):
                if (i, j) in at and _facade._inside(ring, at[i, j][0]):
                    p, hs = at[i, j]
                    hs.append(y0 if not d else y0 + (y1 - y0) * (p[0] * d[0] + p[1] * d[1] - min(ts)) / (max(ts) - min(ts)))
    shut = {}
    for q, y0, y1 in solids:
        if y0 > r.y + r.h or y1 < r.y:
            continue
        a, b, c, e = near(q)
        if a > u1 or c < u0 or b > v1 or e < v0:
            continue
        for i in span(a - PERSON, c + PERSON, u0, ni):
            for j in span(b - PERSON, e + PERSON, v0, nj):
                if (i, j) in at:
                    p = at[i, j][0]
                    if _facade._inside(q, p) or min(seg_dist(p, q[k - 1], q[k]) for k in range(len(q))) < PERSON - 0.02:
                        shut.setdefault((i, j), []).append((y0, y1))
    cells = {}
    for c, (p, hs) in at.items():
        ok = [h for h in hs if not any(y0 < h + 1.62 and y1 > h + CLIMB for y0, y1 in shut.get(c, ()))]
        if ok:
            cells[c] = sorted(set(ok))
    comp, k = {}, 0
    for c in sorted(cells):
        for h in cells[c]:
            if (*c, h) in comp:
                continue
            k += 1
            todo = [(*c, h)]
            comp[todo[0]] = k
            while todo:
                x, y, z = todo.pop()
                for n in ((x, y), (x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    for w in cells.get(n, ()):
                        if abs(w - z) <= CLIMB and (*n, w) not in comp:
                            comp[(*n, w)] = k
                            todo.append((*n, w))
    return g, u0, v0, comp, cells


def _reach(I, err, warn):
    """Walk through the building: the places one can stand in every room, joined by the openings and stairs."""
    rooms = I.rooms
    solids = [(r_, y0, y1) for r_, y0, y1, w in I.solids]
    for p in I.placed:
        solids += footprints(I.kit, p)
    free = [_standing(r, solids, I.walks) for r in rooms]

    def spot(r, p, y, reach=0.75):
        g, u0, v0, comp, cells = free[r.i]
        best = None
        n = int(reach / g) + 1
        ci, cj = int((p[0] - u0) / g), int((p[1] - v0) / g)
        for i in range(ci - n, ci + n + 1):
            for j in range(cj - n, cj + n + 1):
                for h in cells.get((i, j), ()):
                    d = math.dist((u0 + g * (i + 0.5), v0 + g * (j + 0.5)), p) + abs(h - y) * 0.5
                    if d < reach and abs(h - y) < CLIMB and (best is None or d < best[0]):
                        best = (d, comp[i, j, h])
        return best and (r.i, best[1])
    links, start = [], []
    for o in I.ports:
        if o.kind in ("window", "sign", "shut") or o.y1 - o.y0 < 1.75:
            continue
        mid = lambda q: ((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2)
        ends = []
        for r, q, s in ((o.a, o.pa, 0.35), (o.b, o.pb, -0.35)):
            if r is None:
                continue
            m = mid(q)
            at = spot(r, (m[0] + o.n[0] * s, m[1] + o.n[1] * s), o.y0)
            if not at and o.y0 - r.y > 0.6:              # high up in the wall of a tall hall: a view, not a way
                break
            if not at:
                err.append(f"{r.name}: the {o.kind} at {m[0]:.2f}, {m[1]:.2f} is blocked")
                break
            ends.append(at)
        else:
            if o.link:
                if not any(q.kind == "entry" for q in I.ports):      # a building one gets into only from the next one
                    start += ends
            elif o.b is None:
                start += ends
            elif o.state != "shut":
                links.append(tuple(ends))
    for low, high, p, q in I.stairs:
        s, t = spot(low, p, low.y, 0.6), spot(high, q, high.y, 0.6)
        if not s or not t:
            err.append(f"the stair {low.name} - {high.name} is blocked at its " + ("foot" if not s else "head"))
        else:
            links.append((s, t))
    for name, cars in I.lifts:
        for (_, c), (_, d) in zip(cars, cars[1:]):
            s, t = [spot(x, ((x.rect[0] + x.rect[2]) / 2, (x.rect[1] + x.rect[3]) / 2), x.y) for x in (c, d)]
            if s and t:
                links.append((s, t))
    seen = set(start)
    todo = list(seen)
    while todo:
        s = todo.pop()
        for a, c in links:
            for x, y in ((a, c), (c, a)):
                if x == s and y not in seen:
                    seen.add(y)
                    todo.append(y)
    got = {i for i, _ in seen}
    behind = {o.b.i for o in I.ports if o.kind == "door" and o.state == "shut"} | {o.a.i for o in I.ports if o.kind == "door" and o.state == "shut"}
    for r in rooms:
        r.reached = r.i in got
        if not r.reached:
            (warn if r.i in behind else err).append(f"{r.name} cannot be reached" + (" (behind a shut door)" if r.i in behind else ""))
