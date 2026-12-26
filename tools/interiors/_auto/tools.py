"""What the uses have in common: lamps, what hangs on walls, rows along a wall, seats round a table, groups in the middle."""
import math

from .._builder import rot_of, seg_dist
from .._dress import rot

USES = {}


def use(key, /, **o):
    """Registers a function f(P, D, c) that furnishes a room of this use. Options: cat (looks.py), way (one walks through it to other
    rooms), h (height of its ceiling, else the storey's), door, glimpse (width of its windows on to a corridor), none (a gap)."""
    def reg(f):
        USES[key] = {"name": key, **o, "fn": f}
        return f
    return reg


def any_of(D, key):
    v = D.look[key]
    return v if isinstance(v, str) else D.rng.choice(v)


def lights(P, D, c, part=None, du=None, dv=None, tint=None, drop=None, a=None, most=80):
    """Ceiling lamps on an even grid, moved a little where a column, a duct or a hole in the ceiling is."""
    r = D.r
    k = P.look["lamp"].get(c.use) or P.look["lamp"].get(P.uses[c.use].get("cat", "office"))
    part, du, dv, tint = part or k[0], du or k[1], dv or k[2], tint or k[3]
    drop = c.o.get("drop", c.under if part in ("auto_track", "auto_down") or c.under > 0.6 else 0.0) if drop is None else drop
    low = -D.box(part)[2]
    if r.h > 6.2:                                     # in a tall hall they hang on long rods
        drop = r.h - 4.9
    if r.h - drop - low < 2.12:
        part, drop, low = "auto_down", 0.0, 0.02
    u0, v0, u1, v1 = r.rect
    W, H = u1 - u0, v1 - v0
    along = W >= H if a is None else a == 0
    if not along:
        du, dv = dv, du
    nu, nv = max(1, round(W / du)), max(1, round(H / dv))
    b = D.box(part)
    x, z = max(-b[0], b[1]), max(-b[4], b[5])
    ang = 0 if along else 90
    hu, hv = (x, z) if along else (z, x)
    posts, n = c.o.get("posts", ()), 0

    def ok(u, v):
        if not all(r.holds((u + i * hu, v + j * hv)) for i in (-1, 1) for j in (-1, 1)):
            return False
        if any(p < u + hu + 0.1 and q > u - hu - 0.1 and s < v + hv + 0.1 and t > v - hv - 0.1 for p, s, q, t in r.ceil_voids):
            return False
        if any(abs(p - u) < hu + 0.35 and abs(q - v) < hv + 0.35 for p, q in posts):
            return False
        return not any(abs((v if ax else u) - x0) < w + (hv if ax else hu) and lo < (u if ax else v) < hi for ax, x0, w, lo, hi in c.ducts if part not in ("auto_down",))
    for i in range(nu):
        for j in range(nv):
            u, v = u0 + W * (i + 0.5) / nu, v0 + H * (j + 0.5) / nv
            for s in (0, 0.35, -0.35, 0.7, -0.7, 1.0, -1.0):
                p, q = (u, v + s) if along else (u + s, v)
                if n < most and ok(p, q):
                    D.I._place(r, part, p, q, r.y + r.h - drop, ang, D._c(tint) if D.I.kit.get(part).tints else None, None, False, "ceiling")
                    n += 1
                    if drop > 1.5:
                        D.I.mesh(r).box("steel_dark", p - 0.012, r.y + r.h - drop, q - 0.012, p + 0.012, r.y + r.h, q + 0.012, "+y-y")
                    break
    if not n:
        q = [(math.dist((u, v), ((u0 + u1) / 2, (v0 + v1) / 2)), u, v) for u, v in ((u0 + W * i / 16, v0 + H * j / 16) for i in range(1, 16) for j in range(1, 16))
             if r.holds((u, v)) and not any(p - 0.3 < u < q + 0.3 and s - 0.3 < v < t + 0.3 for p, s, q, t in r.ceil_voids) and min(seg_dist((u, v), *r.edge(e)[:2]) for e in range(len(r.ring))) > 0.25]
        for _, u, v in sorted(q)[:1]:
            D.I._place(r, "auto_down", u, v, r.y + r.h, 0, None, None, False, "ceiling")


def along(D, parts, e, gap=0.06, front=0.5, most=99, lo=0.0, hi=None, y=0.0, tint=None, tint2=None, step=0.06, **k):
    """Pieces side by side along wall e, as many as fit. parts: one name or several in turn; tint may be a function of the number."""
    parts = [parts] if isinstance(parts, str) else parts
    L = D.r.edge(e)[2]
    hi = L if hi is None else hi
    out, t, miss = [], lo, 0
    while len(out) < most and t < hi and miss < 200:
        part = parts[len(out) % len(parts)]
        b = D.box(part)
        w0, w1 = b[1], -b[0]                          # to its left end on the wall's own way, x runs against it
        if t + w0 + w1 > hi + 0.01:
            break
        f = (lambda x: x(len(out)) if callable(x) else x)
        p = D.wall(part, t + w0 + 0.03, e, front=front, y=y, tint=f(tint), tint2=f(tint2), step=step, **k)
        if p and abs(p["behind"][1] - t - w0) < 0.32:
            out.append(p)
            t = p["behind"][1] + w1 + gap
        else:
            if p:
                D.drop(p)
            t += 0.25
            miss += 1
    return out


def stand(D, part, e, t, z, turn=0, **k):
    """A piece z metres in front of wall e, its front to the room (turned by turn)."""
    f, L, a = D.frame(e)
    u, v = f(t, z)
    return D.spot(part, u, v, a + 180 + turn, **k)


def nearby(D, part, u, v, a=0, reach=0.7, **k):
    """A piece at (u, v), or a little beside it where a column or a wall is in the way."""
    for s in (0.0, reach / 2, reach):
        for x, y in ((0, 0),) if s == 0 else ((1, 0), (-1, 0), (0, 1), (0, -1)):
            p = D.spot(part, u + x * s, v + y * s, a, **k)
            if p:
                return p
    return None


def around(D, t, chair, n=None, tint=None, ends=False, gap=0.03, pitch=0.62, laid=None):
    """Chairs on the long sides (and ends) of a table, facing it, drawn out a little here and there; gap: from edge to edge.
    laid: what lies before some of the seats."""
    if not t:
        return []
    x0, x1, _, _, z0, z1 = D.box(t["part"])
    front, R = max(D.box(chair)[5], 0.1), D.rng
    laid = laid or {"auto_woodchair": "auto_laid_cafe", "auto_shell": "auto_laid_work", "auto_chair": "auto_laid_work"}.get(chair)

    def one(x, z, turn, far):
        """From (x, z) on the table outwards (turn: 0 to its front, 90 to its right) by far and a little more, until it is free."""
        a = math.radians(turn)
        for s in (R.choice((0.0, 0.0, 0.05, 0.14)), 0.06, 0.14, 0.24):
            p = D.at(t, chair, x + math.sin(a) * (far + s), z + math.cos(a) * (far + s), turn + 180 + R.choice((0, 0, 0, -9, 8, 14)), tint=tint)
            if p:
                if laid and laid != "none" and R.random() < 0.55:
                    f = 0.2 if "round" in t["part"] else -0.22
                    D.on(t, laid, x + math.sin(a) * f, z + math.cos(a) * f, turn + R.randint(-8, 8), top=0.742, tint=any_of(D, "paints"))
                return p
        return None
    if "round" in t["part"]:
        m, k0 = n or 3, R.choice((0, 90, 180, 270)) + R.uniform(-7, 7)
        return [p for p in (one(0, 0, k0 + 360 * k / m, x1 + gap + front) for k in range(m)) if p]
    m = max(1, int((x1 - x0 - 0.1) / pitch))
    out = [one(x0 + (x1 - x0) * (i + 0.5) / m, z1 * s, 0 if s > 0 else 180, gap + front) for s in (1, -1) for i in range(m)]
    if ends:
        out += [one(x1 * s, 0, 90 * s, gap + front) for s in (1, -1)]
    return [p for p in out if p]


def sides(D):
    """(walls without windows, longest first; walls with windows)."""
    r = D.r
    win = {e for e, t0, t1, y0, y1, o in D.windows if o.kind == "window"}
    es = sorted((e for e in range(len(r.ring)) if r.edge(e)[2] > 1.2), key=lambda e: -r.edge(e)[2])
    return [e for e in es if e not in win], [e for e in es if e in win]


def teaching_wall(D, want=3.2):
    """The wall a class looks at: no window in it, free width enough, and the room deep in front of it."""
    r, best = D.r, None
    blank, lit = sides(D)
    for e in blank or lit:
        L = r.edge(e)[2]
        cut = sorted([(t0 - 0.15, t1 + 0.15) for k, t0, t1, *_ in (*D.doors, *D.windows) if k == e])
        x, span = 0.0, (0.0, 0.0)
        for a, b in (*cut, (L, L)):
            if a - x > span[1] - span[0]:
                span = (x, a)
            x = max(x, b)
        w = span[1] - span[0]
        s = (2 if w > want + 0.3 else 0) + min(D.deep(e), 14) / max(4.0, L) * 0.6 + w * 0.05
        if best is None or s > best[0]:
            best = (s, e, (span[0] + span[1]) / 2, w)
    return best[1:]


def basics(P, D, c, clock=True, heat=True, blinds=True, prints=0, plants=0, bin_=True, exting=False):
    L = P.look
    if heat:
        for e, t0, t1, y0, y1, o in D.outer:
            if y0 > 0.7 and o.w > 0.9:
                n = max(1, int((t1 - t0 + 0.4) / 2.6))
                for i in range(n):
                    D.wall(L["heating"], t0 + (t1 - t0) * (i + 0.5) / n, e, front=0, tint=L["radiator"], step=0.05)
    if blinds and L["blinds"]:
        out, D.windows = D.windows, [w for w in D.windows if w[5].kind == "window"]
        D.curtains(L["blinds"], L["blind"])
        D.windows = out
    for e, t0, t1, o in D.doors[:1]:
        for t in (t1 + 0.22, t0 - 0.22):
            if D.wall("switch", t, e, front=0, step=0.02):
                break
    if clock:
        D.wall("auto_clock", "any", front=0, step=0.5)
    if exting:
        D.wall("auto_exting", "any", front=0, step=0.4)
    for _ in range(prints):
        D.wall("auto_print", "any", D.walls(blank=True), front=0, step=0.35, tint=any_of(D, "pots"), tint2=any_of(D, "paints"))
    for _ in range(plants):
        corner(D, "auto_plant", tint=any_of(D, "pots"))
    if bin_:
        corner(D, "auto_bin", tint=L["metal"])
    if D.r.area > 50 and P.uses[c.use].get("cat") not in ("garage", "store", "stage") and c.use != "gallery":     # long walls are not bare
        wall_things(P, D, c, ("auto_painting", "auto_pins", "auto_print", "auto_photo_row"), min(9, 1 + int(D.r.area / 45)))


def corner(D, part, tint=None, tint2=None, gap=0.08, walls=None):
    """In a corner of the room, or at the end of a wall."""
    return D.wall(part, "corner", walls, front=0.0, gap=gap, tint=tint, tint2=tint2, step=0.2)


def lounge(P, D, c, u, v, a=0, big=True, rug=True):
    """Sofa, armchairs and a low table as one group at (u, v)."""
    cloth, cloth2 = any_of(D, "seats"), any_of(D, "seats")
    t = D.spot("auto_table_low", u, v, a, tint=any_of(D, "woods"))
    if not t:
        return None
    if rug:
        D.I._place(D.r, "auto_rug", u, v, D.r.y, a, any_of(D, "pots"), any_of(D, "paints"), False, "floor")
    D.at(t, "auto_sofa" if big else "auto_sofa_2", 0, -0.95, 0, tint=cloth)
    for x in (-0.55, 0.55):
        D.at(t, "auto_armchair", x, 1.0, 180, tint=cloth2)
    if D.rng.random() < 0.6:
        D.at(t, "auto_plant", 1.45, -0.9, tint=any_of(D, "pots"))
    return t


def settle(P, D, c, u, v, a=0, big=True, r=1.45):
    """A lounge as near to (u, v) as columns and tables leave room for one."""
    q = D.near_to(u, v, r)
    return bool(q and lounge(P, D, c, *q, a, big))


def seats_along(D, part, e, gap=0.5, most=6, tint=None, front=0.9):
    """Chairs with their backs to wall e."""
    return along(D, part, e, gap=gap, front=front, most=most, tint=tint)


def tables(P, D, c, part="auto_table_meet", chair="auto_shell", pitch=(3.6, 2.8), box=None, a=0, most=99, tint=None, seat=None, n=None, ends=False):
    """Tables with chairs, on a grid."""
    wood, cloth = tint or any_of(D, "woods"), seat or any_of(D, "seats")

    def one(u, v, i, j):
        t = D.spot(part, u, v, a, tint=wood)
        around(D, t, chair, n, cloth, ends)
        return bool(t)
    return D.field(*pitch, one, box, most, a)


def wall_things(P, D, c, parts, n=99, front=0.0, walls=None, y=0.0, tint=None, tint2=None):
    """n flat things spread over the walls, each kind in turn."""
    out = 0
    for i in range(n):
        ws = list(walls if walls is not None else D.walls(blank=True))
        ws = ws[i % max(1, len(ws)):] + ws[:i % max(1, len(ws))]
        if D.wall(parts[i % len(parts)], "mid" if i < len(ws) else "any", ws, front=front, y=y, tint=tint or any_of(D, "woods"), tint2=tint2 or any_of(D, "pots"), step=0.3):
            out += 1
    return out
