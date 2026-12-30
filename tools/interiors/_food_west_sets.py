"""Food places furnished by a few words: what food_west.py and the auto buildings west of the bridge have in common.

    E = Eat(D)                         a room seen from its door on the street: x to the right, z inwards
    order(E, "right", 2.4, [...])      a counter with what stands on it, behind it and over it
    fill(E, table=..., chair=...)      tables with seats wherever there is room, the way in and the queue left free

SHOPS below has one function for every kind of place; each takes the Dress of its room. All layouts are ESTIMATE:
the outline, the doors and the windows are the building's own, the furniture is what such a place has.
"""
import math

from . import _sets
from ._builder import rot_of
from ._dress import _bb, rot

TOP = {"fw_grill_table": .75, "fw_table_banquet": .75, "fw_table_four": .75, "fw_counter_tile": 1.0, "fw_counter_slat": 1.0, "fw_sushi_case": 1.06, "fw_donut_case": 1.2, "fw_ice_case": 1.21,
       "fw_table_round": .74, "table_cafe_square": .74, "table_canteen": .74, "table_high": 1.06, "fw_booth": .755, "table_prep": .9, "counter_plain": 1.0, "bar_counter": 1.08, "counter_pastry": 1.25,
       "table_dining": .75, "fw_table_long": .75, "table_round": .75, "table_display": .8}


class Eat:
    """A room as its guests see it: x from its left wall, z from the wall with the street door. street: a place, the door nearest
    to it counts; or the turn of the plan's front (0: the avenue), where the door is in another wall than the glass."""

    def __init__(self, D, street=None):
        self.D, self.I, self.r = D, D.I, D.r
        D.look = {**D.look, **{k: v for k, v in _sets.LOOK.items() if str(v).startswith("#") and not str(D.look.get(k)).startswith("#")}}   # the look of a building drawn by rule names finishes, not colours
        self.staff = []                                     # behind counters: no table for guests there
        r = self.r
        doors = [d for d in D.doors if d[3].kind == "entry"] or D.doors[:1]
        turned = isinstance(street, (int, float))
        self.door = doors[0] if street is None or turned else min(doors, key=lambda d: math.dist(self._mid(d), street))
        n = r.edge(self.door[0])[4]
        self.turn = (rot_of((0.0, 1.0)) + street if turned else rot_of(n)) - 180
        self.ex, self.ez = rot((1, 0), self.turn), rot((0, -1), self.turn)
        dot = lambda p, e: p[0] * e[0] + p[1] * e[1]
        self.x0, self.z0 = min(dot(p, self.ex) for p in r.ring), min(dot(p, self.ez) for p in r.ring)
        self.W, self.Z = max(dot(p, self.ex) for p in r.ring) - self.x0, max(dot(p, self.ez) for p in r.ring) - self.z0
        m = self._mid(self.door)
        self.dx, self.dz = self.local(m)
        nx, nz = n[0] * self.ex[0] + n[1] * self.ex[1], n[0] * self.ez[0] + n[1] * self.ez[1]
        self.side = nz < .7                                 # the door is in a side wall
        if self.side:
            self.free(min(self.dx, self.dx + 1.9 * nx), self.dz - .65, max(self.dx, self.dx + 1.9 * nx), self.dz + .65)
        else:
            self.free(self.dx - .65, self.dz, self.dx + .65, min(self.Z, self.dz + 1.9))        # the way in

    def _mid(self, d):
        a, _, _, q, _ = self.r.edge(d[0])
        t = (d[1] + d[2]) / 2
        return a[0] + q[0] * t, a[1] + q[1] * t

    def local(self, p):
        return p[0] * self.ex[0] + p[1] * self.ex[1] - self.x0, p[0] * self.ez[0] + p[1] * self.ez[1] - self.z0

    def plan(self, x, z):
        x, z = x + self.x0, z + self.z0
        return x * self.ex[0] + z * self.ez[0], x * self.ex[1] + z * self.ez[1]

    def free(self, xa, za, xb, zb):
        """Nothing is put here from now on (but what a call forces)."""
        ring = [self.plan(*p) for p in ((xa, za), (xb, za), (xb, zb), (xa, zb))]
        self.D.keep.append((ring, _bb(ring), self.r.y, self.r.y + 1.9))

    def edge(self, side):
        """The longest wall on a side: left, right, back, front."""
        w = {"left": (1, 0), "right": (-1, 0), "front": (0, 1), "back": (0, -1)}[side]
        best = None
        for e in range(len(self.r.ring)):
            _, _, L, _, n = self.r.edge(e)
            k = (n[0] * self.ex[0] + n[1] * self.ex[1]) * w[0] + (n[0] * self.ez[0] + n[1] * self.ez[1]) * w[1]
            if k > .75 and (best is None or L > best[0]):
                best = (L, e)
        return best[1] if best else None

    def run(self, side):
        """(edge, its length, a function from the metres counted from the street, or from the left, to the edge's own)."""
        e = self.edge(side)
        if e is None:
            return None
        a, b, L, d, n = self.r.edge(e)
        g = self.ez if side in ("left", "right") else self.ex
        up = d[0] * g[0] + d[1] * g[1] > 0
        base = self.local(a if up else b)[1 if side in ("left", "right") else 0]
        return e, L, (lambda t: t - base) if up else (lambda t: L - (t - base))

    def wall(self, side, part, t, y=0.0, front=0.0, **k):
        """Hung on or stood against a wall, t metres from the street (side walls) or from the left (front, back)."""
        q, b = self.run(side), self.D.box(part)
        if b[5] - b[4] > .09:                                # a hair off the wall: a corner exactly on the wall's line may count as outside
            k.setdefault("gap", .004)
        return self.D.wall(part, q[2](t), q[0], y=y, front=front, **k) if q else None

    def off(self, side, part, t, d, turn=0, keep=True, y=0.0, **k):
        """Free before a wall: its back d metres from it, looking away from it (or turned)."""
        q = self.run(side)
        if not q:
            return None
        a, _, _, u, n = self.r.edge(q[0])
        s, b = q[2](t), self.D.box(part)
        z = d + (-b[4] if turn % 360 == 0 else b[5] if turn % 360 == 180 else b[1])
        return self.D.spot(part, a[0] + u[0] * s + n[0] * z, a[1] + u[1] * s + n[1] * z, rot_of(n) + turn, y=y, keep=keep, **k)

    def put(self, part, x, z, a=0, keep=True, **k):
        """At a place of the room; a: 0 looks to the street, 180 into the house, 90 to the right."""
        return self.D.spot(part, *self.plan(x, z), a + self.turn, keep=keep, **k)

    def hang(self, part, x, z, a=0, drop=0.0, tint=None):
        p = self.plan(x, z)
        r = self.r
        low = -self.D.box(part)[2]
        if not all(r.holds((p[0] + i, p[1] + j)) for i in (-.2, .2) for j in (-.2, .2)):
            return None
        q = max(0.0, drop)
        if q > .05:                                          # on a rod from a high ceiling
            m = self.I.mesh(r)
            for i in ((0,) if self.D.box(part)[1] < .7 else (-.6, .6)):
                c, s = math.cos(math.radians(a + self.turn)), math.sin(math.radians(a + self.turn))
                m.box("steel_dark", p[0] + i * c - .008, r.y + r.h - q, p[1] + i * s - .008, p[0] + i * c + .008, r.y + r.h, p[1] + i * s + .008, "+y-y")
        if r.h - q - low < 1.0:
            return None
        return self.I._place(r, part, *p, r.y + r.h - q, a + self.turn, self.D._c(tint) if self.I.kit.get(part).tints else None, None, False, "ceiling")

    def over(self, p, part, low, a=0, tint=None):
        """Hung over a piece so that its foot is `low` metres over the floor."""
        if p:
            x, z = self.local((p["u"], p["v"]))
            return self.hang(part, x, z, p["rot"] - self.turn + a, self.r.h + self.D.box(part)[2] - low, tint)

    def lane(self, x, back=0.0, w=.9, z=.3, skip=()):
        """A way at x from the front to the doors in the back wall, and from the street door to it. back: how far from the
        back wall it turns (a counter stands there)."""
        h, z1 = w / 2, self.Z - back
        self.free(x - h, z, x + h, z1)
        if abs(x - self.dx) > .7:
            a, b = sorted((x, self.dx))
            self.free(a, self.dz - .5, b, self.dz + .5) if self.side else self.free(a, self.dz + 1.25, b, self.dz + 1.25 + w)
        for d in self.D.doors:
            if d is self.door or d in skip:
                continue
            u, v = self.local(self._mid(d))
            if v > self.Z - .8:                              # in the back wall
                self.free(u - .5, z1 - w, u + .5, self.Z)
                a, b = sorted((x, u))
                self.free(a, z1 - w, b, z1)
            else:                                           # in a side wall, or another one to the street
                a, b = sorted((x, u))
                self.free(a, v - .5, b, v + .5) if v > .8 else self.free(u - .5, 0, u + .5, 1.9)

    # ---- groups ---------------------------------------------------------------------------------------

    def on(self, p, part, dx=0.0, dz=0.0, turn=0, tint=None):
        return self.D.on(p, part, dx, dz, turn, top=TOP.get(p["part"]), tint=tint) if p else None

    def table(self, part, x, z, a, chair, n, lay=(), tint=None, tint2=None, seat=None, seat2=None, keep=True):
        """A table and its chairs. n: how many; four sit two and two on a long table, one a side at a small one."""
        D = self.D
        t = self.put(part, x, z, a, keep=keep, tint=tint, tint2=tint2)
        if not t:
            return None
        b, c = D.box(part), D.box(chair)
        w, d, g = b[1], b[5], c[5]
        if "banquet" in part:                                # round: chairs stand where the corners of its box are
            o = D.near[-1]
            D.near[-1] = ([(t["u"] + .94 * w * math.cos(math.pi * i / 6), t["v"] + .94 * w * math.sin(math.pi * i / 6)) for i in range(12)], *o[1:])
            for k in range(n):
                q = math.radians(360 * k / n + 30)
                D.at(t, chair, (w - .06 + g) * math.sin(q), (w - .06 + g) * math.cos(q), math.degrees(q) + 180 + D.rng.uniform(-6, 6), tint=seat, tint2=seat2)
        else:
            m = max(1, int(2 * w / .58))
            sp = [(-w + 2 * w * (i + .5) / m, s * (d + g - .015), 180 if s > 0 else 0) for i in range(m) for s in (1, -1)]
            sp += [(s * (w + g - .015), 0, -90 if s > 0 else 90) for s in (1, -1)]
            for X, Z, q in sp[:n]:
                j = D.rng.choice((0, 0, .04, .10)) * (1 if (Z if q in (0, 180) else X) > 0 else -1)
                D.at(t, chair, X + (0 if q in (0, 180) else j), Z + (j if q in (0, 180) else 0), q + D.rng.choice((0, 0, 0, -7, 9)), tint=seat, tint2=seat2)
        self.lay(t, lay)
        return t

    def lay(self, t, things):
        """Things on a table: before its seats, the condiments in the middle; some tables are bare."""
        D = self.D
        if not things:
            return
        b, R = D.box(t["part"]), D.rng
        long = b[1] > .5
        meal, mid = things[0], things[1] if len(things) > 1 else None
        if mid:
            self.on(t, mid, 0, 0, R.choice((0, 90)))
        if meal and R.random() < .72:
            k = R.choice((0, 1, 2)) if long else 0
            if k in (0, 2):
                self.on(t, meal, -.33 if long else .02, .17 if long or mid else .0, R.choice((0, 5, -6)))
            if k in (1, 2):
                self.on(t, meal, .31, -.17, 180 + R.choice((0, 5, -6)))


def easy(E, x, z, tint, seat="armchair_club", n=4, table="table_coffee", rug="#B8A58A", lay="mug"):
    """Deep chairs round a low table on a carpet."""
    D = E.D
    t = E.put(table, x, z, 0, tint="wood")
    if not t:
        return None
    E.put("rug_round", x, z, 0, tint=rug, y=.001)
    D.on(t, lay, .2, .05, 20, top=D.box(table)[3])
    g = D.box(seat)[5]
    for k in range(n):
        q = (0, 180, 90, 270)[k]
        r = (D.box(table)[5] if q in (0, 180) else D.box(table)[1]) + .32 + g
        D.at(t, seat, r * math.sin(math.radians(q)), r * math.cos(math.radians(q)), q + 180 + D.rng.uniform(-9, 9), tint=tint)
    return t


def fill(E, table="table_cafe_square", chair="fw_chair_bow", n=2, lay=(), gap=(.62, .55), a=None, most=16, area=None, lamp=None, low=1.75, **c):
    """Tables with chairs on the grid that takes most of them. gap: what stays free between two groups, across and along."""
    D = E.D
    b, q = D.box(table), D.box(chair)
    s = q[5] - q[4] + .02
    x0, z0, x1, z1 = area or (0.0, 0.0, E.W, E.Z)
    for wide in (1, 1.4, 1.9, 2.5):                         # a big room: farther apart, not one full end
        best = None
        for ang in ((0, 90) if a is None else (a,)):
            if "banquet" in table:
                w = d = 2 * (b[1] - .06 + s)
            else:
                m = max(1, int(2 * b[1] / .58))
                w, d = 2 * b[1] + (2 * s if n > 2 * m else 0), 2 * b[5] + 2 * s
            if ang == 90:
                w, d = d, w
            px, pz = w + gap[0] * wide, d + gap[1] * wide
            for i in range(6):
                for j in range(6):
                    got, x = [], x0 + .12 + w / 2 + px * i / 6
                    while x + w / 2 < x1 - .08:
                        z = z0 + .12 + d / 2 + pz * j / 6
                        while z + d / 2 < z1 - .08:
                            ring = [E.plan(*p) for p in ((x - w / 2, z - d / 2), (x + w / 2, z - d / 2), (x + w / 2, z + d / 2), (x - w / 2, z + d / 2))]
                            if any(x + w / 2 > p[0] and x - w / 2 < p[2] and z + d / 2 > p[1] and z - d / 2 < p[3] for p in E.staff):
                                z += pz
                                continue
                            if D.free(ring, E.r.y + .05, E.r.y + 1.1):
                                got.append((x, z))
                            z += pz
                        x += px
                    if best is None or len(got) > len(best[0]):
                        best = (got, ang)
        if len(best[0]) <= most * 1.1:
            break
    out, got = [], best[0]
    if len(got) > most:                                     # fewer than would fit: all over the room, not one end of it full
        got = [got[int((k + .5) * len(got) / most)] for k in range(most)]
    for x, z in got:
        t = E.table(table, x, z, best[1], chair, n, lay, **c)
        if t:
            out.append(t)
            if lamp:
                E.over(t, lamp[0], low, 0, lamp[1] if len(lamp) > 1 else None)
    return out


def order(E, side, t0, line, back=1.0, gear=(), board=None, boards=1, tops=(), queue=1.15, stools=None, tint=None, tint2=None, low=2.15):
    """A counter along a wall. line: parts end to end, the first t0 metres from the street (from the left at the back
    wall); tops: (number in the line, part, dx, dz, turn[, tint]); gear: what stands against the wall behind; board: a
    menu hung over it; stools: (part, how many a piece, tint, tint2); queue: metres kept free before it."""
    D, out, t = E.D, [], t0
    end = t0 + sum(D.box(p)[1] - D.box(p)[0] for p in line)
    inner = [d for d in D.doors if side in ("left", "right") and d is not E.door and d[0] == E.edge(side) and t0 - .3 < E.local(E._mid(d))[1] < end + .3]
    if inner:                                               # a kitchen door behind the counter: room for its leaf
        back = max(back, 1.32)
    tint_of = lambda k: tint if isinstance(tint, (str, type(None))) else tint[k % len(tint)]
    for k, part in enumerate(line):
        b = D.box(part)
        p = E.off(side, part, t - b[0] if side != "right" else t + b[1], back, keep=False, tint=tint_of(k), tint2=tint2)
        if p:
            out.append(p)
        t += b[1] - b[0] + .004
    if not out:
        return out
    for i, part, dx, dz, turn, *c in tops:
        if i < len(out):
            E.on(out[i], part, dx, dz, turn, *c)
    c = back + max(D.box(p["part"])[5] - D.box(p["part"])[4] for p in out)
    E.staff.append((0, t0 - 1.2, c, t + 1.4) if side == "left" else (E.W - c, t0 - 1.2, E.W, t + 1.4) if side == "right" else (t0 - .8, E.Z - c, t + .8, E.Z))
    c += (.70 if stools else 0)
    if side in ("left", "right"):                           # room to stand in line, and the way past it to the back
        if queue and not stools:
            E.free(*((c, t0) if side == "left" else (E.W - c - queue, t0)), *((c + queue, t) if side == "left" else (E.W - c, t)))
        w = .95
        E.lane(c + w / 2 if side == "left" else E.W - c - w / 2, w=w, z=t0 - .4, skip=inner)
    else:
        E.free(t0, E.Z - c - queue, t, E.Z - c)
        E.lane(E.dx, c + .02)
    if stools:
        part, n, *c = stools
        for p in out:
            b = D.box(p["part"])
            for i in range(n):
                x = b[0] + (b[1] - b[0]) * (i + .5) / n
                D.at(p, part, x, b[5] + .22 + D.rng.choice((0, 0, .06)), 180 + D.rng.choice((0, 0, -12, 14)), tint=c[0] if c else None, tint2=c[1] if len(c) > 1 else None, keep=False)
    if board:
        m = (t0 + t) / 2
        w = D.box(board)[1] - D.box(board)[0]
        for i in range(boards):
            s = m + (i - (boards - 1) / 2) * (w + .10)
            z = back + .15
            x, y, ang = (z, s, 90) if side == "left" else (E.W - z, s, -90) if side == "right" else (s, E.Z - z, 0)
            E.hang(board, x, y, ang, max(0.0, E.r.h + D.box(board)[2] - low))
    s = t0
    for g in gear:                                           # behind it, in the order given
        if isinstance(g, (int, float)):
            s += g
            continue
        g, c = g if isinstance(g, tuple) else (g, None)
        b = D.box(g)
        w = b[1] - b[0]
        p = E.wall(side, g, s + w / 2, tint=c)
        s += w + .05
    return out


def booths(E, side, t0, n, tint, tint2=None, lay=(), lamp=None, low=1.75, pitch=1.80):
    out = []
    for k in range(n):
        q = E.wall(side, "fw_booth", t0 + .9 + pitch * k, tint=tint, tint2=tint2, step=.04)
        if q and lay:
            R = E.D.rng
            E.on(q, lay[1], 0, .22) if len(lay) > 1 and lay[1] else None
            for z, a in ((.55, 90), (.95, -90)):
                if R.random() < .6:
                    E.on(q, lay[0], .16 if a > 0 else -.14, z, a)
        if q and lamp:
            x, z = E.local((q["u"], q["v"]))
            s = {"left": 1, "right": -1}.get(side, 0)
            E.hang(lamp[0], x + .68 * s, z - (.68 if side == "back" else 0), 0, E.r.h + E.D.box(lamp[0])[2] - low, lamp[1] if len(lamp) > 1 else None)
        out.append(q) if q else None
    return out


def bench(E, side, t0, n, tint, tint2="wood", table="table_cafe_square", chair="fw_chair_slat", lay=(), seat=None, seat2=None, top=None, lamp=None, low=1.75):
    """A padded bench along a wall, small tables before it, a chair on their other side."""
    D, out = E.D, []
    for k in range(n):
        q = E.wall(side, "fw_banquette", t0 + .6 + 1.202 * k, tint=tint, tint2=tint2, step=.02)
        if not q:
            continue
        t = D.at(q, table, 0, .57 + .36, 0, tint=top)
        if t:
            D.at(t, chair, 0, .35 + D.box(chair)[5] - .015 + D.rng.choice((0, .05)), 180 + D.rng.choice((0, 0, 8, -8)), tint=seat, tint2=seat2)
            E.lay(t, lay)
            if lamp and k % 2 == 0:
                E.over(t, lamp[0], low, 0, lamp[1] if len(lamp) > 1 else None)
        out.append(q)
    return out


def window_bar(E, top="wood", seat="leather", lay=(), side="front", stool="fw_stool", seat2="metal"):
    """High tables along the glass with stools: one looks at the avenue."""
    D, out = E.D, []
    a, b = (.12, E.dx - .72), (E.dx + .72, E.W - .12)
    x, x1 = (.12, E.W - .12) if E.side else max((a, b), key=lambda q: q[1] - q[0])
    while x + 1.8 <= x1 + .02:
        t = E.off(side, "table_high", x + .9, .10, tint=top)
        if t:
            for i in (-.55, .05, .6):
                D.at(t, stool, i, .52 + D.rng.choice((0, .06)), 180 + D.rng.choice((0, 10, -14)), tint=seat, tint2=seat2)
            if lay:
                E.on(t, lay[0], -.5, .05, 180)
                E.on(t, lay[-1], .35, .02, 180)
            out.append(t)
        x += 1.85
    return out


def rest(E, lamp=None, spacing=2.6, low=2.35, tint=None, plants=1, prints=0, coats=False, bins=True, prints_y=0.0, frame="frame", ducts=0, spots=0, bright=0.0, kinds=("picture_landscape", "picture_abstract", "picture_set")):
    """What every such room has: lamps, a switch, an extinguisher, the exit sign, plants, somewhere for the rubbish.
    bright: more light from each lamp, for dark walls and floors."""
    D, r = E.D, E.r
    if bins:
        D.wall("trash_station", "corner", front=.5, tint="wood") or D.wall("trash_station", "any", front=.5, tint="wood")
        D.wall("bin_recycling", "corner", front=.4) if r.area > 90 else None
    if coats:
        D.wall("coat_hooks", "any", front=.15, tint="wood")
    e = E.edge("back")
    D.wall("exit_wall", "end", [e] if e is not None else None, front=0, y=.12)
    for q in ("extinguisher", "clock_wall" if bins else "thermostat"):
        D.wall(q, "any", D.walls(blank=True), front=0, step=.3)
    if prints:
        D.pictures(prints, kinds, y=prints_y)
    _sets.plant(D, plants)
    if ducts:
        from ._plans import ducts as run
        run(D, ducts, "fw_duct")
    if lamp:
        spacing *= 1.0 if r.area < 75 else 1.18 if r.area < 130 else 1.35
        for p in D.lamp(lamp, spacing=spacing, tint=tint, drop=max(0.0, r.h + D.box(lamp)[2] - low)) or ():
            D.I.light(r, p["u"], p["v"], p["y"] + D.box(lamp)[2] - r.y, bright) if bright else None
    if spots:
        n = max(1, int(E.Z / 3.2))
        for k in range(n):
            E.hang("track_spots", E.W * spots, E.Z * (k + .5) / n, 90, 0, "#2A2A2C")
    D.switches()


# ---- one function for every kind of place ---------------------------------------------------------------------

def other(s):
    return "left" if s == "right" else "right"


def far(E):
    """The side wall farther from the door: a counter there leaves the way in free."""
    return "right" if E.dx < E.W / 2 else "left"


def coffee(D, side=None, street=None):
    """Coffee: a long slat counter with the machine, a roaster to look at, a bar at the window, a big shared table."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(2, min(4, int((E.Z - 5.0) / 1.2)))
    order(E, s, 2.6, ["counter_pastry"] + ["fw_counter_slat"] * n, 1.0, gear=(.1, ("shelf_shop_drinks", None), "unit_sink", "unit_base", "unit_drawers", "fridge_reach"), board="fw_menu_coffee", boards=2 if n > 2 else 1,
          tops=((1, "till", 0, 0, 180), (2, "espresso_machine", 0, -.05, 180), (2, "fw_cups", .1, .28, 0), (3, "coffee_grinder", -.35, -.05, 180), (3, "fw_cups", .15, .05, 0), (4, "coffee_urn", 0, 0, 180)), tint="wood", tint2="#EDE8DC")
    E.wall(s, "fw_coffee_shelf", 6.6, tint="wood")
    o = other(s)
    E.put("fw_roaster", 1.05 if o == "left" else E.W - 1.05, E.Z - 1.3, 90 if o == "left" else -90, tint="#2F5D50")
    window_bar(E, lay=("mug", "laptop"))
    bench(E, o, 2.7, max(0, int((E.Z - 5.6) / 1.2)), "cloth", lay=(None, "mug"), top="#E8E2D4", seat2="wood", lamp=("fw_drop", "#2F5D50"))
    for z in (E.Z * .52,):
        E.table("fw_table_long", E.W * .5 + (.2 if o == "left" else -.2), z, 90, "stool_low", 6, ("laptop", "plant_table"), tint="wood", seat="wood")
    if E.W > 9:                                              # a big room: deep chairs in the middle and at the back
        for x, z in ((.50, .27), (.56, .82)):
            easy(E, E.W * (x if o == "left" else 1 - x), E.Z * z, "#7A4A32" if z > .5 else "#5E6B4A")
    fill(E, "fw_table_round", "fw_chair_bow", 2, ("mug",), tint="#E8E2D4", seat2="wood", most=9)
    rest(E, "pendant_globe", 2.6, 2.4, "#BA9650", 3, 3, True, ducts=.3)
    D.finish()


def donuts(D, side=None, street=None):
    """Donuts and coffee: a pink case, leaning shelves of donuts to the ceiling, a few small tables, all bright."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(1, min(3, int((E.Z - 4.2) / 1.25)))
    order(E, s, 1.9, ["fw_donut_case"] * n + ["fw_counter_tile"], 1.0, gear=("fw_donut_wall",) * (1 if n < 2 else 2) + ("unit_sink",), board="fw_menu_donuts", boards=1, tint=("#E7A0AE", "#F0E6D2"), tint2="#F4F0E6",
          tops=((n, "till", -.3, 0, 180), (n, "coffee_maker", .25, -.1, 180), (0, "fw_donuts", .2, 0, 0)))
    window_bar(E, top="#F0E6D2", seat="#D86A82", lay=("fw_donuts", "cup_paper"))
    fill(E, "fw_table_round", "fw_chair_bow", 2, ("fw_donuts",), tint="#F7F3EA", seat="#D86A82", seat2="#EFE4D0") if E.W > 4.2 else None
    E.wall(other(s), "fw_neon_cup", E.Z * .45)
    rest(E, "pendant_globe", 2.2, 2.4, "#E7A0AE", 1, 2, kinds=("picture_abstract",))
    D.finish()


def bubble_tea(D, side=None, street=None, ices=False):
    """Bubble tea: urns and a sealing machine on a pale tiled counter, a shining cup on the wall, stools and round tables."""
    E = Eat(D, street)
    s = side or far(E)
    first = ["fw_ice_case"] if ices else []
    n = max(2, min(3, int((E.Z - 3.6) / 1.25)))
    k = len(first)
    order(E, s, 1.9, first + ["fw_counter_tile"] * n, 1.05, gear=("unit_sink", "unit_base", "fridge_reach", "fw_pickup"), board="fw_menu_tea", boards=1 if E.Z < 7 else 2, tint=("#F2C4C8", "#BFD9CF"), tint2="#FBF8F0",
          tops=((k, "till", -.3, 0, 180), (k, "fw_syrups", .25, -.18, 180), (k + 1, "fw_sealer", -.3, -.05, 180), (k + 1, "fw_tea_cups", .25, .05, 0), (k + 2, "fw_tea_urns", 0, -.1, 180)))
    o = other(s)
    E.wall(o, "fw_neon_cup", E.Z * .40)
    if E.W > 4.6:
        bench(E, o, 2.2, int((E.Z - 3.4) / 1.2), "#8FB8A8", "#F2EDE2", "fw_table_round", lay=("fw_tea_cups",), top="#FBF8F0", seat="#E8A0A8", seat2="#D9B98C")
    window_bar(E, top="#F2EDE2", seat="#E8A0A8", lay=("fw_tea_cups",))
    fill(E, "fw_table_round", "stool_low", 2, ("fw_tea_cups",), tint="#FBF8F0", seat="#D9B98C")
    rest(E, "pendant_globe_large" if E.r.h > 3.5 else "pendant_globe", 2.3, 2.3, "#F2EDE2", 2, 2, kinds=("picture_abstract",))
    D.finish()


def bubble_tea_ices(D, side=None, street=None):
    return bubble_tea(D, side, street, True)


def sushi(D, side=None, street=None):
    """A sushi bar: stools along a pale counter with the cook behind it, paper lamps, a few tables, everything plain wood."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(3, min(6, int((E.Z - 4.6) / 1.2)))
    c = order(E, s, 2.6, ["fw_sushi_case"] * n, 1.05, gear=("table_prep", "sink_commercial", "table_prep", "fridge_reach"), tint="#D9BC8C", stools=("fw_stool", 2, "#3B3F45", "#8C7A5A"))
    for k, p in enumerate(c):
        E.on(p, ("fw_sushi_set", "fw_teapot", "fw_sushi_set")[k % 3], (-.3, .25, .3)[k % 3], .30, 0)
        E.over(p, "flats_lantern", 1.95, 0, "#F2E2BE") if k % 2 == 0 else None
    E.wall(s, "flats_menu", 2.6 + .6 * n, y=.1, tint="#2E2A28")
    o = other(s)
    if E.W > 5.6:
        bench(E, o, 2.3, int((E.Z - 3.4) / 1.2), "#3E4A52", "#B8925E", lay=("fw_sushi_set", None), top="#D9BC8C", seat="#3E4A52", seat2="#B8925E")
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("fw_sushi_set", "fw_teapot"), tint="#D9BC8C", tint2="#2E2A28", seat="#3E4A52", seat2="#B8925E", most=6)
    E.wall(o, "fw_neon_fish", E.Z * .55, y=.35)
    rest(E, "flats_lantern_big", 3.0, 2.3, "#F2E2BE", 2, 2, True, bins=False, bright=.4)
    D.finish()


def seafood_house(D, side=None, street=None):
    """A seafood house of the old kind: tanks beside the door, round tables under red cloths, red lanterns, a till desk."""
    E = Eat(D, street)
    s = side or far(E)
    E.wall(s, "fw_tanks", 3.0, front=.7)
    E.wall(s, "fw_tanks", 5.1, front=.7)
    order(E, "back", .9 if s == "right" else E.W - 2.8, ["bar_counter"], .75, tops=((0, "till", .3, 0, 180), (0, "fw_teapot", -.4, 0, 0)), tint="#7A2E22", tint2="#D9CDB4", queue=.7)
    fill(E, "fw_table_banquet", "fw_chair_slat", 6, (), gap=(.45, .5), tint="#A8322C", seat="#5B2A1E", seat2="#C9A24A", lamp=("flats_lantern_big", "#D9402F"), low=2.0, most=8, area=(0, 2.0, E.W, E.Z - 1.6))
    bench(E, other(s), 2.2, int((E.Z - 4.2) / 1.2), "#7A2E22", "#5B2A1E", lay=("fw_teapot",), top="#E8DEC8", seat="#C9A24A", seat2="#5B2A1E")
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("flats_noodles", "fw_teapot"), tint="#7A2E22", seat="#5B2A1E", seat2="#C9A24A")
    E.wall(other(s), "fw_mural_wave", E.Z * .5)
    E.wall("back", "cabinet_glass", E.W * .55, tint="#7A2E22")
    rest(E, "flats_lantern", 2.6, 2.4, "#D9402F", 2, 4, True, bins=False, bright=.5)
    D.finish()


def seafood_boil(D, side=None, street=None):
    """Boiled shellfish by the pound: paper on long tables, tin buckets, a net and buoys on the wall, a raw bar."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(2, min(4, int((E.Z - 5.2) / 1.8)))
    order(E, s, 2.8, ["bar_counter"] * n, 1.05, gear=("back_bar", "fridge_drinks_double") if n < 3 else ("back_bar", "back_bar", "fridge_drinks_double"), tops=((0, "till", -.4, 0, 180), (0, "fw_bucket", .4, .08, 0), (1, "beer_taps", 0, -.05, 180), (2, "fw_boil", 0, .08, 0), (n - 1, "glasses_row", .5, 0, 0)),
          tint="#3E6A80", tint2="#D9C49A", stools=("fw_stool", 3, "#C2452F", "#8C9196"))
    o = other(s)
    E.wall(o, "fw_net", E.Z * .32)
    booths(E, o, 2.4, max(0, int((E.Z - 3.6) / 1.8)), "#C2452F", "#D9C49A", ("fw_boil", "fw_bucket"))
    E.wall("back", "fw_mural_wave", E.W * .5) or E.wall("back", "fw_net", E.W * .5)
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("fw_boil", "fw_bucket"), tint="#D9C49A", tint2="#3E6A80", seat="#3E6A80", seat2="#D9C49A")
    rest(E, "fw_dome", 2.6, 2.3, "#3E6A80", 1, 2, True, ducts=.5, bright=.5)
    D.finish()


def thai(D, side=None, street=None):
    """A Thai kitchen: teak, teal and gold, woven lamps, a bench with cushions, a counter for what is taken home."""
    E = Eat(D, street)
    s = side or far(E)
    order(E, "back", E.W - 3.4 if E.dx < E.W / 2 else .9, ["fw_counter_slat", "fw_counter_slat"], .95, gear=("fw_pickup",), tint="#8A5030", tint2="#D9B25A",
          tops=((0, "till", 0, 0, 180), (1, "fw_teapot", -.2, 0, 0, "#2F7F7A"), (1, "flats_bamboo", .35, 0, 0)))
    for q, w in ((other(s), "#2F7F7A"), (s, "#B8862F")):
        bench(E, q, 2.1, int((E.Z - 4.6) / 1.2), w, "#6B3E26", lay=("fw_curry", None), top="#8A5030", seat=w, seat2="#6B3E26")
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("fw_curry", "fw_sauces"), tint="#8A5030", tint2="#3A2A20", seat="#2F7F7A", seat2="#6B3E26", lamp=("fw_rattan", "#C9A05A"), low=1.95)
    E.wall(s, "fw_mural_leaf", E.Z * .45, y=.15) if E.r.h > 3.1 else None
    rest(E, "fw_rattan", 3.0, 2.3, "#C9A05A", 4, 4, True, bins=False)
    D.finish()


def pasta(D, side=None, street=None):
    """A pasta bar: an open kitchen behind a tiled counter with stools, ribbons drying over it, wine on the wall."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(3, min(5, int((E.Z - 4.6) / 1.2)))
    c = order(E, s, 2.4, ["fw_counter_tile"] * n, 1.15, gear=("range_restaurant", "table_prep", "range_restaurant", "sink_commercial"), tint="#9C3B2C", tint2="#E8DEC8", stools=("fw_stool_wood", 2, "#5B3322"),
              tops=((0, "till", .2, 0, 180), (1, "fw_pasta_rack", 0, -.1, 0), (3, "fw_pasta_rack", 0, -.1, 0), (2, "fw_wine", .3, 0, 0), (4, "fw_wine", .2, 0, 0)))
    for k, p in enumerate(c):
        E.over(p, "fw_drop", 1.85, 0, "#9C3B2C")
    o = other(s)
    E.wall(o, "fw_wine_wall", 2.6, tint="#5B3322")
    bench(E, o, 3.6, int((E.Z - 4.6) / 1.2), "#5E6B3A", "#5B3322", lay=("fw_pasta", None), top="#EFE8DA", seat="#5E6B3A", seat2="#5B3322", lamp=("fw_drop", "#9C3B2C"))
    fill(E, "table_cafe_square", "fw_chair_bow", 2, ("fw_pasta", None), tint="#EFE8DA", seat="#5E6B3A", seat2="#5B3322")
    rest(E, "pendant_cone", 2.6, 2.4, "#2A2A2C", 1, 4, True, bins=False)
    D.finish()


def viet(D, side=None, street=None):
    """A Vietnamese cafe: sandwiches and iced coffee over a yellow tiled counter, low stools, leaves on the wall."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(2, min(3, int((E.Z - 4.0) / 1.2)))
    order(E, s, 2.2, ["counter_pastry"] + ["fw_counter_tile"] * n, 1.0, gear=("table_prep", "unit_sink", "fridge_reach"), board="fw_menu_viet", tint=("#E0B040", "#E0B040"), tint2="#F2EADA",
          tops=((1, "till", 0, 0, 180), (2, "fw_banh", -.2, .05, 0), (2, "coffee_grinder", .4, -.1, 180), (3, "espresso_machine", 0, -.05, 180)))
    o = other(s)
    E.wall(o, "fw_mural_leaf", E.Z * .5, y=.1)
    window_bar(E, top="#C99A5A", seat="#2E7D6B", lay=("fw_banh", "flats_noodles"))
    fill(E, "table_cafe_square", "stool_low", 4, ("fw_banh", None), tint="#F2EADA", seat="#C2452F")
    rest(E, "fw_rattan", 2.8, 2.25, "#D9B06A", 4, 2)
    D.finish()


def korean_grill(D, side=None, street=None):
    """A Korean grill: every table has its own fire and a copper pipe over it; charcoal, dark wood, benches."""
    E = Eat(D, street)
    s = side or far(E)
    pipe = "fw_exhaust_long" if E.r.h > 3.9 else "fw_exhaust"
    order(E, "back", .9 if s == "right" else E.W - 2.8, ["bar_counter"], .95, gear=("back_bar",), tops=((0, "till", .4, 0, 180), (0, "glasses_row", -.4, 0, 0)), tint="#3A2E28", tint2="#8C8A86", queue=.8)
    ts = fill(E, "fw_grill_table", "fw_chair_slat", 4, (), gap=(.5, .5), tint="#4A4A4C", seat="#A8432F", seat2="#4B3224", most=18)
    for t in ts:
        E.over(t, pipe, 1.62, 0, "#B4693E")
    E.wall(s, "fw_neon_flame", E.Z * .35, y=.35)
    E.wall(other(s), "flats_menu", E.Z * .5, y=-.2, tint="#2E2A28")
    rest(E, "fw_dome", 2.6, 2.5, "#2A2A2C", 1, 3, True, bins=False, ducts=.5, bright=.5)
    D.finish()


def halal_grill(D, side=None, street=None):
    """Plates and wraps from the grill: two spits turning, a griddle, a line of pans, green tiles, plain tables."""
    E = Eat(D, street)
    s = side or far(E)
    n = 1 if E.Z < 9 else 2
    c = order(E, s, 2.2, ["fw_line_grill"] * n + ["fw_counter_tile"] * 2, 1.15, gear=("fw_griddle", "table_prep", "fryer", "fryer", "fridge_reach"), board="fw_menu_grill", boards=2 if E.Z > 8 else 1, tint="#2F7F5A", tint2="#EFEADF",
              tops=((n, "till", 0, 0, 180), (n, "fw_sauces", .35, .15, 0), (n + 1, "fw_sauces", -.3, .1, 0), (n + 1, "trays", .3, 0, 0)))
    q = [p for p in D.placed if p["part"] == "table_prep"][:1]
    for p in q:
        E.on(p, "fw_spit", -.38, .02, 0), E.on(p, "fw_spit", .32, .02, 0)
    o = other(s)
    booths(E, o, 2.0, max(0, int((E.Z - 3.4) / 1.8)), "#C9862F", "#EFEADF", ("fw_curry", "fw_sauces")) if E.W > 5.4 else None
    fill(E, "table_canteen", "fw_chair_shell", 4, ("fw_curry", "fw_sauces"), tint="#EFEADF", seat="#2F7F5A")
    E.wall(o, "fw_neon_flame", E.Z * .5, y=.4)
    E.wall("back", "fridge_drinks_double", E.W * (.3 if o == "left" else .7), tint="#2A2E30")
    rest(E, "fw_dome", 2.4, 2.3, "#2F7F5A", 1, 3)
    D.finish()


def taqueria(D, side=None, street=None):
    """A taqueria: the line of pans, strings of cut paper, painted sun and agaves, chairs of every colour."""
    E = Eat(D, street)
    s = side or far(E)
    n = 2 if E.Z > 8.5 else 1
    order(E, s, 2.2, ["fw_line_taco"] * n + ["fw_counter_tile"], 1.1, gear=("fw_griddle", "table_prep", "fridge_drinks_double"), board="fw_menu_taco", boards=n, tint=("#C8502E", "#C8502E", "#2A8C82"), tint2="#E8D9B8",
          tops=((n, "till", -.2, 0, 180), (n, "fw_sauces", .35, .1, 0)))
    o = other(s)
    E.wall(o, "fw_mural_sun", E.Z * .52)
    hue = ("#D9A02E", "#2A8C82", "#C8385A", "#C8502E")
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("fw_tacos", "fw_sauces"), tint="#C99A5A", tint2="#3A2A20", seat="#2A8C82", seat2="#E8C77A")
    for k, p in enumerate([p for p in D.placed if p["part"] == "fw_chair_slat"]):
        p["tint"] = hue[k % 4]
    window_bar(E, top="#C99A5A", seat="#D9A02E", lay=("fw_tacos", "fw_burrito"))
    for k in range(max(2, int(E.Z / 1.9))):
        if E.W > 4.2:
            E.hang("fw_papel", E.W * .42 if s == "right" else E.W * .58, 1.2 + 1.9 * k, 0, max(0, E.r.h - 3.5))
    rest(E, "fw_dome", 2.8, 2.25, "#2A8C82", 1, 2)
    D.finish()


def taco_bar(D, side=None, street=None):
    """Taco nights: a long bar with bottles behind it, paper flags, a painted wall, booths."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(2, min(5, int((E.Z - 3.8) / 1.8)))
    order(E, s, 2.2, ["bar_counter"] * n, 1.05, gear=("back_bar",) * max(1, min(3, int(n * 1.8 / 2.6))), tops=((0, "beer_taps", 0, -.05, 180), (1, "glasses_row", .3, 0, 0), (1, "till", -.4, 0, 180), (2, "fw_tacos", .1, .08, 0), (3, "fw_tacos", -.3, .08, 0)), tint="#7A3E26", tint2="#2A8C82",
          stools=("fw_stool", 3, "#C8385A", "#3A2A20"))
    o = other(s)
    booths(E, o, 2.0, max(0, int((E.Z - 3.2) / 1.8)), "#2A8C82", "#C99A5A", ("fw_tacos", "fw_sauces"), ("fw_drop", "#D9A02E"))
    E.wall("back", "fw_mural_sun", E.W * .5)
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("fw_tacos", "fw_sauces"), tint="#C99A5A", tint2="#3A2A20", seat="#C8502E", seat2="#E8C77A")
    for k in range(max(2, int(E.Z / 2.0))):
        for x in ((E.W / 2,) if E.W < 9 else (E.W * .27, E.W * .73)):
            E.hang("fw_papel", x, 1.3 + 2.0 * k, 0, max(0, E.r.h - 3.5))
    E.wall(o, "fw_neon_sun", E.Z * .5, y=.5)
    rest(E, "flats_ring_small", 3.0, 2.5, "#7A3E26", 2, 3, True, bins=False, bright=.5)
    D.finish()


def cantina(D, side=None, street=None):
    """A cantina with a square bar and stools, woven lamps, tables of heavy wood."""
    return taco_bar(D, side, street)


def chicken(D, side=None, street=None, hue="#D9A02E", dark="#3A2E28", neon="fw_neon_bird"):
    """Fried chicken: fryers in a row behind the till, baskets, booths, a shining bird."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(2, min(3, int((E.Z - 3.6) / 1.2)))
    order(E, s, 2.1, ["fw_counter_tile"] * n, 1.15, gear=("fryer", "fryer", "fryer", "table_prep", "fridge_reach"), board="fw_menu_chicken", boards=1 if E.Z < 7.5 else 2, tint=hue, tint2="#EFE6D4",
          tops=((0, "till", -.2, 0, 180), (0, "fw_sauces", .35, .1, 0), (1, "fw_basket", 0, .05, 0), (1, "fw_cups", .4, -.1, 0), (2, "trays", 0, 0, 0)))
    o = other(s)
    if E.W > 5.0:
        booths(E, o, 1.9, max(0, int((E.Z - 3.1) / 1.8)), hue, "#EFE6D4", ("fw_basket", "fw_sauces"), ("fw_drop", dark))
    elif E.W > 4.2:
        bench(E, o, 1.9, max(0, int((E.Z - 3.2) / 1.2)), hue, dark, lay=("fw_basket", None), top="#EFE6D4", seat=hue, seat2=dark)
    E.wall(o, neon, E.Z * .45, y=.45)
    window_bar(E, top="#C99A5A", seat=hue, lay=("fw_basket", "cup_paper"))
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("fw_basket", "fw_sauces"), tint="#C99A5A", tint2=dark, seat=hue, seat2=dark)
    rest(E, "fw_dome", 2.4, 2.3, dark, 1, 3)
    D.finish()


def fiery(D, side=None, street=None):
    return chicken(D, side, street, "#B8322A", "#2A2624", "fw_neon_flame")


def southern(D, side=None, street=None):
    return chicken(D, side, street, "#C97B2E", "#5B3A28", "fw_neon_bird")


def pho(D, side=None, street=None):
    """A noodle soup house: big pots steaming behind a counter with stools, plain tables with sauces and sticks."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(1, min(4, int((E.Z - 3.8) / 1.8)))
    order(E, s, 2.2, ["bar_counter"] * n, 1.1, gear=("range_restaurant", "range_restaurant", "table_prep", "sink_commercial"), tint="#7A9A6A", tint2="#E9DFC8", stools=("fw_stool", 3, "#C2452F", "#5B3A28"),
          tops=((0, "till", -.5, 0, 180), (0, "flats_noodles", .3, .12, 0), (1, "flats_noodles", -.4, .12, 0), (1, "flats_bowls", .4, -.12, 0), (2, "flats_noodles", .2, .12, 0)))
    for p in [p for p in D.placed if p["part"] == "range_restaurant"]:
        D.on(p, "fw_pots", 0, .38, top=.94)
        _sets.above(D, p, "hood_kitchen")
    o = other(s)
    bench(E, o, 2.0, max(0, int((E.Z - 3.3) / 1.2)), "#5E7F58", "#8A5A36", lay=("flats_noodles", "fw_sauces"), top="#C99A5A", seat="#5E7F58", seat2="#8A5A36") if E.W > 4.4 else None
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("flats_noodles", "fw_sauces"), tint="#C99A5A", tint2="#3A2A20", seat="#5E7F58", seat2="#8A5A36")
    E.wall("back", "flats_menu", E.W * .5, y=0, tint="#2E4A3A")
    rest(E, "flats_lantern", 2.4, 2.25, "#F0D6A0", 3, 3)
    D.finish()


def pizza(D, side=None, street=None, dome=False):
    """Slices: whole pizzas in a warm case, deck ovens, a black and white floor, red stools at the window."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(2, min(4, int((E.Z - 3.4) / 1.2)))
    order(E, s, 1.9, ["fw_counter_tile"] * n, 1.35 if dome else 1.2, gear=(("fw_oven_dome", "#8C3A2C"), "table_prep", "fridge_drinks") if dome else ("oven_pizza", "oven_pizza", "table_prep", "fridge_drinks"), board="fw_menu_pizza", boards=1 if E.Z < 7.5 else 2,
          tint="#B8322A", tint2="#EFE8DA", tops=((0, "fw_pizza_case", 0, .02, 0), (1, "fw_pizza_case", -.05, .02, 0) if n > 2 else (1, "till", 0, 0, 180), (2, "till", 0, 0, 180), (3, "fw_boxes", .1, -.05, 0), (1 if n < 3 else 2, "fw_boxes", .38, -.1, 0)))
    o = other(s)
    if E.W > 5.0:
        booths(E, o, 1.9, max(0, int((E.Z - 3.0) / 1.8)), "#B8322A", "#EFE8DA", ("fw_slice", "condiments"), ("fw_drop", "#B8322A"))
    window_bar(E, top="#C99A5A", seat="#B8322A", lay=("fw_slice", "condiments"))
    fill(E, "table_cafe_square", "fw_chair_bow", 2, ("fw_pizza" if dome else "fw_slice", None), tint="#EFE8DA", seat="#B8322A", seat2="#3A2A20")
    rest(E, "fw_dome", 2.3, 2.3, "#B8322A", 1, 3)
    D.finish()


def pizzeria(D, side=None, street=None):
    return pizza(D, side, street, True)


def subs(D, side=None, street=None):
    """Long sandwiches: a glass line of fillings, bread behind, chips and drinks along the wall, green and white."""
    E = Eat(D, street)
    s = side or far(E)
    order(E, s, 2.0, ["fw_line_green"] + ["fw_counter_tile"], 1.05, gear=("shelf_shop", "unit_sink", "unit_base", "fridge_reach"), board="fw_menu_subs", tint="#2F7A55", tint2="#EFEADF", tops=((1, "till", -.2, 0, 180), (1, "fw_sub", .3, .05, 90)))
    o = other(s)
    E.wall(o, "fridge_drinks_double", E.Z - 1.4, tint="#2A2E30")
    window_bar(E, top="#C99A5A", seat="#2F7A55", lay=("fw_sub", "cup_paper"))
    fill(E, "table_canteen", "fw_chair_shell", 4, ("fw_sub", None), tint="#EFEADF", seat="#2F7A55")
    fill(E, "table_cafe_square", "fw_chair_shell", 2, ("fw_sub", None), tint="#EFEADF", seat="#2F7A55")
    rest(E, "pendant_school", 2.4, 2.4, "#2F7A55", 1, 3)
    D.finish()


def bowls(D, side=None, street=None):
    """Bowls of greens: two lines of pans under glass, pale wood, plants hanging, a shared high table."""
    E = Eat(D, street)
    s = side or far(E)
    n = 2 if E.Z > 8 else 1
    order(E, s, 2.4, ["fw_line_green"] * n + ["fw_counter_slat"] * 2, 1.1, gear=("table_prep", "sink_commercial", "fridge_reach", "fw_pickup"), board="fw_menu_green", boards=n, tint="#D0B48C", tint2="#F4F1E8",
          tops=((n, "till", 0, 0, 180), (n + 1, "fw_greens", -.2, .05, 0), (n + 1, "plant_table", .35, 0, 0)))
    o = other(s)
    E.wall(o, "fw_mural_field", E.Z * .55)
    E.wall(o, "fw_neon_leaf", E.Z * .25, y=.2)
    window_bar(E, top="#D0B48C", seat="#6F8F6A", lay=("fw_greens", "laptop"))
    bench(E, o, 2.6, max(0, int((E.Z - 4.0) / 1.2)), "#6F8F6A", "#D0B48C", lay=("fw_greens", None), top="#F4F1E8", seat="#6F8F6A", seat2="#D0B48C")
    fill(E, "fw_table_four", "fw_chair_slat", 4, ("fw_greens", None), tint="#D0B48C", tint2="#F4F1E8", seat="#6F8F6A", seat2="#D0B48C")
    for k in range(int(E.Z / 2.4)):
        E.hang("plant_hanging", .7 if o == "left" else E.W - .7, 1.4 + 2.4 * k, 40 * k, max(0, E.r.h - 3.6), "#EFEADF")
    rest(E, "pendant_drum", 2.6, 2.4, "#EFE6D2", 3, 1)
    D.finish()


def burritos(D, side=None, street=None):
    """Burritos put together along a steel line, foil and trays, brick, metal stools, long shared tables."""
    E = Eat(D, street)
    s = side or far(E)
    n = 2 if E.Z > 7.5 else 1
    order(E, s, 2.3, ["fw_line_taco"] * n + ["fw_counter_slat"], 1.15, gear=("fw_griddle", "range_restaurant", "table_prep", "fridge_reach"), board="fw_menu_taco", boards=n, tint="#8A5A36", tint2="#C9CCCB",
          tops=((n, "till", -.2, 0, 180), (n, "fw_cups", .3, 0, 0)))
    o = other(s)
    booths(E, o, 2.2, max(0, int((E.Z - 3.4) / 1.8)), "#7A3A2A", "#C99A5A", ("fw_burrito", "fw_sauces"))
    fill(E, "table_high", "fw_stool_wood", 6, ("fw_burrito", "fw_sauces"), tint="#C99A5A", seat="#6B4A33", most=3, area=(0, 1.0, E.W, E.Z * .55))
    fill(E, "fw_table_four", "fw_chair_shell", 4, ("fw_burrito", "fw_sauces"), tint="#C99A5A", tint2="#3A3634", seat="#4A4E50")
    E.wall(o, "fw_neon_sun", E.Z * .5, y=.45)
    rest(E, "fw_dome", 2.6, 2.4, "#4A4E50", 2, 3, ducts=.35, bright=.6)
    D.finish()


def kimbap(D, side=None, street=None):
    """Rolls made to order: a small counter with the maker behind it, stools, yellow lamps."""
    E = Eat(D, street)
    s = side or far(E)
    n = max(2, min(4, int((E.Z - 3.4) / 1.2)))
    order(E, s, 2.0, ["fw_counter_slat"] * n, 1.05, gear=("table_prep", "unit_sink", "range_restaurant", "fridge_reach"), board="fw_menu_rolls", tint="#D9BC8C", tint2="#F2EDE2",
          tops=((0, "till", -.2, 0, 180), (0, "fw_rolls", .3, .08, 0), (1, "fw_rolls", 0, .08, 0), (2, "flats_bowls", 0, -.1, 0), (3, "trays", 0, 0, 0)))
    o = other(s)
    bench(E, o, 2.0, max(0, int((E.Z - 3.2) / 1.2)), "#D0A03A", "#D9BC8C", lay=("fw_rolls", None), top="#F2EDE2", seat="#D0A03A", seat2="#D9BC8C") if E.W > 4.4 else None
    window_bar(E, top="#D9BC8C", seat="#D0A03A", lay=("fw_rolls", "flats_noodles"))
    fill(E, "table_cafe_square", "fw_chair_bow", 2, ("fw_rolls", None), tint="#F2EDE2", seat="#D0A03A", seat2="#D9BC8C")
    rest(E, "fw_drop", 2.0, 2.2, "#D0A03A", 2, 2)
    D.finish()


def wraps(D, side=None, street=None):
    """Wraps and greens, all without meat: the line of pans, terracotta and leaves."""
    E = Eat(D, street)
    s = side or far(E)
    order(E, s, 2.0, ["fw_line_grill", "fw_counter_tile"], 1.05, gear=("fryer", "table_prep", "unit_sink", "fridge_reach"), board="fw_menu_green", tint="#C46A3C", tint2="#F2EADA", tops=((1, "till", -.2, 0, 180), (1, "fw_greens", .3, .05, 0)))
    o = other(s)
    E.wall(o, "fw_neon_leaf", E.Z * .4, y=.3)
    window_bar(E, top="#C99A5A", seat="#C46A3C", lay=("fw_greens", "fw_banh"))
    fill(E, "table_cafe_square", "fw_chair_bow", 2, ("fw_greens", None), tint="#F2EADA", seat="#6F8F6A", seat2="#C99A5A")
    rest(E, "fw_rattan", 2.6, 2.3, "#C9A05A", 3, 2)
    D.finish()


def blue_caffe(D, side=None, street=None):
    """An espresso bar in blue: a marble counter where one stands, cakes, small tables, a sofa at the window."""
    E = Eat(D, street)
    s = side or far(E)
    order(E, s, 2.8, ["counter_pastry", "counter_pastry", "bar_counter", "bar_counter"], 1.05, gear=("back_bar", "unit_sink", "unit_base", "fridge_reach"), board="fw_menu_coffee", tint="#2F4F7A", tint2="#EDEBE4",
          tops=((2, "espresso_machine", -.2, -.05, 180), (2, "till", .55, 0, 180), (3, "glasses_row", 0, 0, 0), (3, "coffee_grinder", .5, -.1, 180)))
    o = other(s)
    bench(E, o, 2.4, max(0, min(8, int((E.Z - 5) / 1.2))), "#2F4F7A", "#3A2A20", "fw_table_round", lay=("mug",), top="#EDEBE4", seat="#C9A24A", seat2="#3A2A20", lamp=("fw_drop", "#2F4F7A"))
    easy(E, E.W * (.36 if o == "left" else .64), E.Z * .8, "#2F4F7A", rug="#C9A24A")
    fill(E, "fw_table_round", "fw_chair_bow", 3, ("mug",), tint="#EDEBE4", seat2="#3A2A20", most=7)
    rest(E, "pendant_globe", 2.6, 2.4, "#BA9650", 3, 5, True)
    D.finish()


def market(D, side=None, street=None):
    """A small market with a cafe in it: donuts and coffee at the counter, shelves, coolers along the wall, tables at the glass."""
    E = Eat(D, street)
    s = side or far(E)
    o = other(s)
    x = 1.2
    while x < E.W - 1.2:                                     # coolers and shelves along the back
        E.wall("back", ("fridge_drinks_double", "shelf_shop", "shelf_shop_drinks")[int(x / 1.45) % 3], x)
        x += 1.45
    order(E, s, 1.9, ["fw_donut_case", "fw_donut_case", "fw_counter_slat", "fw_counter_slat"], 1.05, gear=("fw_donut_wall", "unit_sink", "unit_base", "fridge_reach"), board="fw_menu_donuts", boards=2, tint=("#E98A3A", "#E98A3A", "#D0B48C", "#D0B48C"), tint2="#F4F0E6",
          tops=((2, "till", -.3, 0, 180), (2, "coffee_urn", .25, -.1, 180), (3, "espresso_machine", -.1, -.05, 180), (3, "fw_cups", .4, .1, 0)))
    if E.W > 11:                                             # the second counter: greens in a bowl
        order(E, o, 5.4, ["fw_line_green", "fw_counter_tile"], 1.05, gear=("unit_base", "unit_sink"), board="fw_menu_green", tint="#6F9A62", tint2="#F4F0E6", tops=((1, "till", 0, 0, 180), (1, "fw_greens", .35, .05, 0)))
    for x in (.36, .50, .64) if E.W > 9 else (.45,):
        X = E.W * x if o == "right" else E.W * (1 - x)
        E.put("fw_aisle", X, E.Z - 3.36, 90)
    window_bar(E, top="#D0B48C", seat="#E98A3A", lay=("fw_donuts", "cup_paper"))
    fill(E, "fw_table_round", "fw_chair_bow", 2, ("fw_donuts",), tint="#F7F3EA", seat="#E98A3A", seat2="#D0B48C", most=7)
    rest(E, "pendant_drum", 2.8, 2.5, "#EFE6D2", 2, 3)
    D.finish()


def stall(E, side, t, kind):
    """One stall of a food hall, its middle t metres along the wall."""
    D = E.D
    p = E.wall(side, "fw_stall_" + kind, t, block=False)
    if not p:
        return None
    for s in D.I.kit.get(p["part"]).solids:
        q = [rot(c, p["rot"]) for c in ((s[0], s[5]), (s[1], s[5]), (s[1], s[4]), (s[0], s[4]))]
        D._block([(p["u"] + a, p["v"] + b) for a, b in q], p["y"] + s[2], p["y"] + s[3], p)
    if kind == "shut":
        return p
    line, gear, tint, tops, seat = {
        "noodles": (["bar_counter", "bar_counter"], ("range_restaurant", "table_prep", "sink_commercial"), "#7A3A2A", ((0, "till", -.5, 0, 180), (0, "flats_noodles", .3, .1, 0), (1, "flats_noodles", -.3, .1, 0), (1, "flats_bowls", .4, -.1, 0)), "#C2452F"),
        "skewers": (["fw_line_grill", "fw_counter_tile"], ("fw_griddle", "fryer", "fryer", "table_prep"), "#33496A", ((1, "till", 0, 0, 180), (1, "fw_basket", .3, .1, 0)), None),
        "wok": (["fw_line_grill", "fw_counter_tile"], ("range_restaurant", "range_restaurant", "table_prep"), "#C9782E", ((1, "till", 0, 0, 180), (1, "fw_curry", .3, .1, 0)), None),
        "vegan": (["fw_line_green", "fw_counter_tile"], ("table_prep", "sink_commercial", "fridge_reach"), "#5F8F5A", ((1, "till", 0, 0, 180), (1, "fw_greens", .3, .1, 0)), None)}[kind]
    d = max(D.box(q)[5] - D.box(q)[4] for q in line)
    x, back = t - 1.95, 3.0 - d
    for k, q in enumerate(line):
        b = D.box(q)
        c = E.off(side, q, x - b[0] if side != "right" else x + b[1], back, keep=False, tint=tint, tint2="#EFE8DA")
        x += b[1] - b[0] + .004
        for i, part, dx, dz, turn in tops:
            if i == k:
                E.on(c, part, dx, dz, turn)
        if seat and c:
            for dx in (-.55, .05, .6):
                D.at(c, "fw_stool", dx, b[5] + .24, 180, tint=seat, tint2="metal", keep=False)
    x = t - 2.0
    for q in gear:
        b = D.box(q)
        E.wall(side, q, x + (b[1] - b[0]) / 2)
        x += b[1] - b[0] + .04
    return p


def drinks_island(E, x, z, tint="#2A8C84", top="#E9DFC8"):
    """A bar that stands free in a hall, its middle at x, z: counters on three sides and most of the fourth, taps and cups on
    it, stools round it, lamps over it."""
    D = E.D
    c = [E.put("fw_counter_tile", x + a, z + b, t, keep=False, tint=tint, tint2=top)
         for a, b, t in ((-.605, -1.15, 0), (.605, -1.15, 0), (-.605, 1.15, 180), (.605, 1.15, 180), (-1.56, -.20, -90), (-1.56, 1.0, -90), (1.56, -.90, 90), (1.56, .30, 90))]
    for i, part, dx, dz, turn in ((0, "fw_tea_urns", 0, -.05, 0), (1, "till", .2, 0, 180), (1, "fw_tea_cups", -.3, .1, 0), (2, "fw_cups", .1, -.05, 0), (4, "fw_syrups", 0, -.1, 0)):
        E.on(c[i], part, dx, dz, turn)
    E.staff.append((x - 1.3, z - .9, x + 1.3, z + .9))
    b = D.box("fw_counter_tile")[5] + .24
    for p in c[2:]:
        for dx in (-.32, .32):
            D.at(p, "fw_stool", dx, b, 180, tint="#C2452F", tint2="metal", keep=False)
    for i in (-1, 0, 1):
        for j in (-1, 1):
            E.hang("fw_drop", x + 1.0 * i, z + 1.1 * j, 0, max(0, E.r.h - 3.5), "#D9A02E")
    E.free(x - 1.2, z - 2.6, x + 1.2, z - 1.5)               # where one orders


def food_hall(D, stalls=()):
    """A hall of stalls, some to let, long shared tables under strings of lamps, high tables, trees in pots."""
    E = Eat(D, (13.8, 0.0))
    for side, t, kind in stalls:
        stall(E, side, t, kind)
    for d in D.doors:
        u, v = E.local(E._mid(d))
        E.free(u - .8, max(0, v - .5), u + .8, v + 2.2) if v < 1 else E.free(u - 3.0, v - .8, u, v + .8) if u > E.W - 1 else E.free(u - .6, v - 4.6, u + .6, v)
    E.free(0, 1.8, E.W, 3.4)                                # the way along the front
    E.free(3.4, 3.4, 5.4, E.Z)                              # before the stalls: the line and the way past it
    E.free(3.4, E.Z - 5.6, E.W, E.Z - 3.4)
    hue = ("#2A8C84", "#C99A5A", "#B4553A")
    drinks_island(E, E.W / 2 + 2.6, 12.6)
    area = (5.4, 3.4, E.W - .2, E.Z - 5.6)
    mid = (area[0] + area[2]) / 2
    for k, z in enumerate((5.6, 14.4)):                      # planting beds as islands
        for x in (mid - 4.4, mid + 4.4):
            E.put("plant_palm", x + (1.6 if x > mid else -1.6) * k, z, 40 * k, tint="#2A8C84")
    fill(E, "fw_table_long", "fw_chair_shell", 6, ("fw_curry", "flats_noodles"), gap=(1.15, .85), a=0, tint="#C99A5A", seat="#2A8C84", area=(area[0], 4.0, area[2], E.Z * .55), most=13)
    fill(E, "table_high", "fw_stool_wood", 6, ("fw_basket", "fw_tea_cups"), gap=(1.1, .8), a=0, tint="#8A5A36", seat="#3A3634", area=(area[0], E.Z * .55, area[2], E.Z * .55 + 2.6), most=6)
    fill(E, "fw_table_round", "fw_chair_slat", 3, ("fw_tacos",), gap=(.9, .8), tint="#EFE8DA", seat="#B4553A", seat2="#3A3634", area=(area[0], E.Z * .55 + 2.6, area[2], area[3]), most=14)
    for k in range(4):                                      # and along the front, between its doors
        E.wall("front", "fw_planter", 5.33 + 5.63 * k, tint="#C99A5A")
    beds = []                                               # greenery with benches in what is still empty, no two near each other
    for z in (8.2, 11.0, 5.4, 13.8, 16.6, 19.4):
        for x in (mid, mid - 5.2, mid + 5.2, mid - 8.6, mid + 8.6, mid - 2.6, mid + 2.6):
            if len(beds) < 5 and all(math.hypot(x - a, z - b) > 5.0 for a, b in beds):
                q = [E.plan(x + i * 1.5, z + j * 1.35) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                if D.free(q, E.r.y + .05, E.r.y + 1.1):
                    E.put("fw_planter", x, z - .525, 0, tint="#C99A5A"), E.put("fw_planter", x, z + .525, 180, tint="#C99A5A")
                    beds.append((x, z))
    for k in range(5):
        for j in range(4):
            E.hang("fw_rattan" if (k + j) % 2 else "fw_dome", area[0] + (area[2] - area[0]) * (j + .5) / 4, 4.6 + (area[3] - 4.6) * (k + .5) / 5, 0, E.r.h - 4.1, "#C9A05A" if (k + j) % 2 else hue[0])
    for t in (4.6, E.Z - 7.2):
        E.wall("right", "trash_station", t, tint="#C99A5A")
        E.wall("right", "bin_recycling", t + 1.6)
    from ._plans import ducts
    ducts(D, .5, "fw_duct")
    for q in ("extinguisher", "clock_wall", "exit_wall"):
        D.wall(q, "any", front=0, y=.1 if q == "exit_wall" else 0, step=.5)
    for p in D.lamp("highbay", spacing=8.5, tint=None, drop=.3):
        D.I.light(E.r, p["u"], p["v"], p["y"] - .5 - E.r.y, 3.2)
    D.switches()
    D.finish()


def back_kitchen(D):
    """The kitchen behind: ranges under a hood, steel tables, the wash-up."""
    from .flats_shops import big_kitchen
    n = len(D.I.placed)
    big_kitchen(D)
    for p in D.I.placed[n:]:                                 # its heaviest pieces in the light make
        p["part"] = {"rack_dishes": "fw_rack", "flats_pots": "fw_pots", "duct_round": "fw_duct"}.get(p["part"], p["part"])
    D.ceiling()                                              # that duct hangs higher: no lamp in it either


SHOPS = {f.__name__: f for f in (coffee, donuts, bubble_tea, bubble_tea_ices, sushi, seafood_house, seafood_boil, thai, pasta, viet, korean_grill, halal_grill, taqueria, taco_bar, cantina, chicken, fiery, southern, pho, pizza, pizzeria, subs, bowls, burritos,
                                 kimbap, wraps, blue_caffe, market)}

# floor, walls, ceiling, dado and wall of its own for each kind: I.room options
LOOKS = {
    "coffee": dict(floor_mat="concrete_polished", wall_mat="brick_white", ceil_mat="#3A3C3E/plaster", skirting="trim_black"),
    "donuts": dict(floor_mat="checker_bw", wall_mat="#F6EDE0/plaster", dado=("tile_white", 1.2), skirting="trim_white"),
    "bubble_tea": dict(floor_mat="terrazzo", wall_mat="#F4EDE4/plaster", walls={"back": "#BFD9CF/plaster"}, skirting="trim_white"),
    "sushi": dict(floor_mat="fw_slate", wall_mat="#EDE3CE/plaster", ceil_mat="#5A4636/wood", dado=("fw_slats", 1.1), skirting="#4A3828/wood"),
    "seafood_house": dict(floor_mat="carpet_red", wall_mat="#EFE2C4/plaster", dado=("mahogany", 1.0), skirting="mahogany"),
    "seafood_boil": dict(floor_mat="fw_planks", wall_mat="#CFE0E2/plaster", dado=("#F2EFE6/wood", 1.2), ceil_mat="#33475A/plaster", skirting="#F2EFE6"),
    "thai": dict(floor_mat="fw_terracotta", wall_mat="#E2B95C/plaster", dado=("#6B3E26/wood", 1.0), skirting="#6B3E26/wood"),
    "pasta": dict(floor_mat="oak_boards_dark", wall_mat="#EFE4CE/plaster", dado=("fw_tile_cream", 1.4), skirting="#5B3322/wood"),
    "viet": dict(floor_mat="fw_tile_flower", wall_mat="#F2EAD6/plaster", dado=("#2E7D6B", 1.1), skirting="#2E7D6B"),
    "korean_grill": dict(floor_mat="concrete_polished", wall_mat="#C2AB8A/plaster", walls={"left": "fw_brick_dark"}, ceil_mat="#3C3B3C/plaster", dado=("#4B3224/wood", 1.1), skirting="trim_black"),
    "halal_grill": dict(floor_mat="tile_grey", wall_mat="#F4EEDC/plaster", dado=("fw_tile_green", 1.5), skirting="trim_dark"),
    "taqueria": dict(floor_mat="fw_terracotta", wall_mat="#F0C254/plaster", dado=("#2A8C82", 1.0), skirting="#2A8C82"),
    "taco_bar": dict(floor_mat="oak_boards_dark", wall_mat="#D9643C/plaster", dado=("#3A2A20/wood", 1.1), ceil_mat="#3A2E2A/plaster", skirting="#3A2A20/wood"),
    "chicken": dict(floor_mat="fw_tile_red", wall_mat="#F4E8CC/plaster", dado=("tile_subway", 1.4), skirting="trim_black"),
    "southern": dict(floor_mat="pine_boards", wall_mat="#EFE3C8/plaster", dado=("#C97B2E/wood", 1.1), skirting="#5B3A28/wood"),
    "fiery": dict(floor_mat="tile_dark", wall_mat="#C8402E/plaster", dado=("tile_dark", 1.2), ceil_mat="#2C2A2A/plaster", skirting="trim_black"),
    "pho": dict(floor_mat="tile_grey", wall_mat="#DDE6CC/plaster", dado=("#8A5A36/wood", 1.1), skirting="#8A5A36/wood"),
    "pizza": dict(floor_mat="checker_bw", wall_mat="tile_subway", ceil_mat="#EDE6D8/plaster", skirting="trim_black"),
    "pizzeria": dict(floor_mat="fw_terracotta", wall_mat="#EFE0C0/plaster", dado=("brick_red", 1.3), skirting="#5B3A28/wood"),
    "subs": dict(floor_mat="vinyl_grey", wall_mat="#F2F0E6/plaster", dado=("fw_tile_green", 1.1), skirting="trim_white"),
    "bowls": dict(floor_mat="maple_strip", wall_mat="#EEF0E4/plaster", dado=("tile_subway", 1.2), skirting="trim_white"),
    "burritos": dict(floor_mat="concrete_polished", wall_mat="brick_red", ceil_mat="#38393B/plaster", dado=("#8A5A36/wood", 1.1), skirting="trim_black"),
    "kimbap": dict(floor_mat="fw_pale_boards", wall_mat="#F6EFDC/plaster", dado=("fw_slats", 1.1), skirting="trim_white"),
    "wraps": dict(floor_mat="vinyl_grey", wall_mat="#F0E4CC/plaster", dado=("#C46A3C", 1.1), skirting="trim_white"),
    "blue_caffe": dict(floor_mat="checker_bw", wall_mat="#C9D6E4/plaster", dado=("#2F4F7A", 1.1), skirting="#2F4F7A", crown="trim_white"),
}
LOOKS["market"] = dict(floor_mat="terrazzo", wall_mat="#F2EEE2/plaster", walls={"right": "#E9B27A/plaster"}, skirting="trim_grey")
LOOKS["cantina"] = dict(LOOKS["taco_bar"], wall_mat="#E9D6AE/plaster", floor_mat="fw_terracotta", dado=("#2A6F8C", 1.1), skirting="#2A6F8C")
LOOKS["bubble_tea_ices"] = dict(LOOKS["bubble_tea"], floor_mat="checker_bw", walls={"back": "#F2C4C8/plaster"})
