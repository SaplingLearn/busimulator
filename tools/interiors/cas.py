"""705 to 725 Commonwealth Avenue, the college of arts and sciences: basement, six floors, all of it drawn by hand.

What is READ and what is ESTIMATE: refs/survey/cas-inside.md and the head of _cas_plan.py, which holds the plan. This file makes the building
out of it: cells, doors, stairs, lifts, entrances, windows, lamps. What stands in the rooms, each in a file of its own:
    _cas_low.py    basement and first floor, with the two lobbies, the lounge and the corridors there
    _cas_halls.py  the lecture halls of all floors, with their tiers
    _cas_upper.py  second floor and up: classrooms, offices, laboratories, corridors, window bays
Each has MATERIALS (names beginning with cas_low_, cas_halls_, cas_upper_), parts(K), build(H), and two tables that reach into the shell:
LOOK = {room: {floor=, wall=, ceil=, skirting=, dado=, crown=, walls={}, ...}} changes what its walls are made of, OWN_LIGHT = {rooms} whose
lamps it hangs itself. _cas_halls.py also has tiers(H), called before build().

The three stairs are one cell each from the basement to the fifth floor: the small doorways of the front lie half way between two floors, and
so do the slim windows over them.
"""
import math

from . import _cas_halls as halls, _cas_low as low, _cas_upper as upper, cds
from ._builder import PlanError
from ._cas_plan import (C0, C1, EAST, F1, FB, G, HALL, HIGH, IN, LABEL, LEVEL, LIFTS, LOBBY, OVER, ROOF_STAIR, ROOMS, S0, SEATS, SHUT, STAIRS, TEACH, TOP,
                        VESTIBULE)
from ._cds_kit import face
from ._materials import M
from ._mesh import Mesh

REF = "way/1007090939"
BUILDINGS = {REF}

CREAM, FLOOR, BASE, TEAL, DOOR, OAK, GREEN = "cas_cream", "cas_floor", "cas_base", "cas_teal", "cas_door", "arts_oak", "cas_window"
MATERIALS = {
    "cas_cream": M((226, 220, 208), "plaster"), "arts_white": M((236, 234, 228), "plaster"), "cas_floor": M((166, 166, 162), "tile", 0.305, 0.03, 0.4),
    "cas_maroon": M((112, 56, 58), "tile", 0.305, 0.03, 0.4), "cas_base": M((84, 36, 40), gloss=0.2), "cas_teal": M((79, 138, 130), gloss=0.2),
    "cas_teal_dark": M((52, 98, 94), gloss=0.2), "cas_door": M((88, 58, 42), "wood", gloss=0.2), "arts_oak": M((204, 168, 120), "wood", gloss=0.15),
    "cas_window": M((44, 78, 70), gloss=0.25), "cas_sill": M((42, 42, 46), "stone", 0.6, 0.1, 0.4), "cas_light": M((236, 238, 226), glow=0.35),
    "cas_tread": M((150, 146, 140), "terrazzo", gloss=0.25), "cas_vinyl": M((206, 200, 186), "tile", 0.305, 0.05, 0.3), "cas_carpet": M((112, 118, 128), "carpet"),
    "cas_plate": M((104, 30, 38), gloss=0.2),
    **low.MATERIALS, **halls.MATERIALS, **upper.MATERIALS,
}
GRID, PLAIN = "ceiling_grid", "ceiling_white"
# how a room is finished, its lamps (part, metres apart) and its door (leaf, style)
LOOKS = {
    "old": (dict(floor="cas_vinyl", wall=CREAM, ceil=GRID), ("troffer", 2.9), (DOOR, "vision")),
    "wheels": (dict(floor="cas_carpet", wall=CREAM, ceil=GRID), ("troffer", 2.9), (DOOR, "vision")),
    "new": (dict(floor="cas_carpet", wall="arts_white", ceil=GRID), ("troffer_square", 2.4), (OAK, "half")),
    "hall": (dict(floor="cas_carpet", wall=CREAM, ceil=GRID), ("troffer", 2.6), (DOOR, "vision")),
    "office": (dict(floor="cas_carpet", wall="arts_white", ceil=GRID), ("troffer_square", 2.4), (DOOR, "vision")),
    "lounge": (dict(floor="cas_carpet", wall="arts_white", ceil=GRID), ("troffer", 2.9), (OAK, "glass")),
    "wash": (dict(floor="tile_grey", wall="tile_white", ceil=PLAIN), ("troffer_square", 2.2), (DOOR, "flush")),
    "corridor": (dict(floor=FLOOR, wall=CREAM, ceil=PLAIN), ("strip_light", 3.0), (DOOR, "vision")),
    "stair": (dict(floor=FLOOR, wall=CREAM, ceil=PLAIN), ("strip_light", 3.0), (DOOR, "vision")),
}
Z = lambda p, y: (p[0], y, -p[1])
LEVELS = [LEVEL[k] for k in range(-1, 5)]                # the floors the stairs and lifts serve


def parts(K):
    """Shared by the corridors of all floors; everything else is in the files of those who furnish."""
    p = K.part("cas_lockers", mount="wall", tags="storage locker")       # four doors, 1.24 m wide, flush: it stands before the wall by 6 cm
    for q, fine in ((p, True), (p.far, False)):
        q.box("cas_teal", -0.62, 0.16, 0, 0.62, 2.16, 0.06, "-z")
        q.box("cas_base", -0.62, 0.0, 0, 0.62, 0.16, 0.05, "-z-y")
        if fine:
            for k in range(5):
                x = -0.62 + 0.31 * k
                q.box("cas_teal_dark", max(-0.62, x - 0.006), 0.17, 0.06, min(0.62, x + 0.006), 1.99, 0.062, "-z")
            q.box("cas_teal_dark", -0.62, 1.99, 0.06, 0.62, 2.003, 0.062, "-z")
            for k in range(4):
                x = -0.465 + 0.31 * k
                for y in (1.86, 1.92):
                    q.box("cas_teal_dark", x - 0.07, y, 0.06, x + 0.07, y + 0.018, 0.0615, "-z")
                q.box("steel", x + 0.09, 1.02, 0.06, x + 0.115, 1.14, 0.075, "-z")
    p.solid(-0.62, 0.0, 0.62, 0.06, 2.16)
    for m in (low, halls, upper):
        m.parts(K)


class House(cds.House):
    """H: H.I the builder, H.b the building, H.r[name] the rooms. From cds.py: shared, cut, hole, join, deck. What the three files use is from
    `free` on; the cells, doors and stairs over it are made by this file alone."""

    LEVEL, TEACH, SEATS = LEVEL, TEACH, SEATS

    def __init__(self, I, b):
        super().__init__(I, b)
        self.look = {**low.LOOK, **halls.LOOK, **upper.LOOK}
        self.own_light = {*low.OWN_LIGHT, *halls.OWN_LIGHT, *upper.OWN_LIGHT}
        self.lit, self.hung = [], []                       # (room, part, step) for base_light(); lamps and signs of the shell

    def room(self, name, k, ring, look, use, y=None, h=None):
        o = {**LOOKS[look][0], **dict(skirting=BASE, window_trim=GREEN), **self.look.get(name, {})}
        r = self.cell(name, k, ring, y, h, use=use, lamps="always", **o)
        if name not in self.own_light:
            self.lit.append((r, *LOOKS[look][1]))
        return r

    # ---- ways ------------------------------------------------------------------------------------

    def door(self, a, b, at, look="office", w=0.95, h=2.1, leaves=1, y=None, number=None, glazed=False, state="auto", pane=True):
        """A door of the house: dark wood in a teal steel frame, a light pane over it, its number on a small plate beside it (on a's side)."""
        leaf, style = (OAK, "glass") if glazed else LOOKS[look][2]
        o = self.I.door(a, b, at=at, w=w, h=h, leaf=leaf, leaves=leaves, frame=TEAL, style=style, y=y, state=state, into=b)
        if pane and min(a.y + a.h, b.y + b.h) > o.y1 + 0.6:
            self.light_over(o, True)
        if number:
            self.plate(o.trim, -0.25 if o.ta[1] + 0.45 < a.edge(o.ea)[2] else o.w + 0.25, o.y0 + 1.5, number)
        return o

    def light_over(self, o, both=False):
        """The pale pane over a door, in its frame; both: on the other side of the wall too."""
        for z0, z1, s in ((0, 0.02, "-z"), (-o.gap - 0.02, -o.gap, "+z"))[:2 if both else 1]:
            o.trim.box(TEAL, -0.075, o.y1 + 0.075, z0, o.w + 0.075, o.y1 + 0.46, z1, s)
            z = z1 + 0.003 if s == "-z" else z0 - 0.003
            q = [(0.02, o.y1 + 0.11, z), (o.w - 0.02, o.y1 + 0.11, z), (o.w - 0.02, o.y1 + 0.42, z), (0.02, o.y1 + 0.42, z)]
            o.trim.quad("cas_light", *(q if s == "-z" else q[::-1]))

    def plate(self, m, x, y, text):
        w = max(0.16, 0.034 * len(text) + 0.05)
        m.box("cas_plate", x - w / 2, y, 0, x + w / 2, y + 0.1, 0.012, "-z")
        self.I._letters(m, text, x, y + 0.05, 0, w - 0.04, 0.05, 0.016, mat="paint_white")

    def glass(self, a, b, lo, hi, y1, doors=(), y0=None, step=1.3, frame=TEAL):
        """A glass wall between two rooms from lo to hi (u, or v) along it, with glazed doors in it: [(at, w, leaves), ...] from a into b."""
        y0 = max(a.y, b.y) if y0 is None else y0
        for e, f, s0, s1 in self.shared(a, b):
            p, _, _, d, _ = a.edge(e)
            axis = 0 if abs(d[0]) > 0.5 else 1
            t0, t1 = sorted(((x - p[axis]) / d[axis] for x in (lo, hi)))
            t0, t1 = max(t0, s0 + 0.02), min(t1, s1 - 0.02)
            if t1 - t0 < 0.3:
                continue
            for s, w, n in sorted(((at - p[axis]) / d[axis], w, n) for at, w, n in doors):
                if s - w / 2 - t0 > 0.2:
                    self.sheet(self.hole(a, b, e, f, t0, s - w / 2 - 0.05, y0, y1, frame), step, frame)
                o = self.cut("door", a, b, e, f, s - w / 2, s + w / 2, y0, y0 + 2.15)
                self.I._case(o, frame, w=0.05), self.I._sill(o, b.o["floor"])
                self.I._leaves(o, frame, n, "left", False, 1.0, "auto", "glass")
                if y1 - y0 > 2.5:
                    self.sheet(self.hole(a, b, e, f, s - w / 2, s + w / 2, y0 + 2.21, y1, frame), 9, frame)
                t0 = s + w / 2 + 0.05
            if t1 - t0 > 0.2:
                self.sheet(self.hole(a, b, e, f, t0, t1, y0, y1, frame), step, frame)
            return
        raise PlanError(f"no wall for glass between {a.name} and {b.name} at {lo}-{hi}")

    def sheet(self, o, step, frame):
        m, W, z, y0, y1 = o.trim, o.w, -o.gap / 2, o.y0, o.y1
        for x0, a, x1, c in ((0, y0, W, y0 + 0.07), (0, y1 - 0.05, W, y1), (0, y0, 0.045, y1), (W - 0.045, y0, W, y1)):
            m.box(frame, x0, a, z - 0.03, x1, c, z + 0.03)
        n = max(1, round(W / step))
        for k in range(1, n):
            m.box(frame, W * k / n - 0.02, y0 + 0.07, z - 0.03, W * k / n + 0.02, y1 - 0.05, z + 0.03, "-y+y")
        m.sheet("glass", (0.04, y0 + 0.05, z), (W - 0.04, y0 + 0.05, z), (W - 0.04, y1 - 0.04, z), (0.04, y1 - 0.04, z))
        self.I._fence(*[((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(o.pa, o.pb)], y0, y1, 0.03)

    # ---- stairs ----------------------------------------------------------------------------------

    def well(self, name, rect, wall, land, run, half, halves):
        """A stair in a cell of its own, all its flights. s runs from the corridor's wall into the stair, t across it."""
        I, (u0, v0, u1, v1) = self.I, rect
        r = self.room(name, -1, rect, "stair", "stair", h=TOP - LEVEL[-1])
        s_ = 1 if wall == "front" else -1
        P = lambda s, t: (u0 + t, v0 + s) if s_ > 0 else (u1 - t, v1 - s)        # t to the right hand of nobody in particular: 0..W
        W, D, m = u1 - u0, v1 - v0, Mesh()
        fw = (W - 0.15) / 2
        box = lambda s0, t0, s1, t1: [P(s0, t0), P(s0, t1), P(s1, t1), P(s1, t0)]
        for y in LEVELS[1:]:
            self.slab(m, box(0, 0, land, W), y)
        for y in halves:
            self.slab(m, box(land + run, 0, land + run + half, W), y)
            if land + run + half < D - 0.1:                # a well of light before the window
                self.guard_rail(m, P(land + run + half - 0.05, 0.03), P(land + run + half - 0.05, W - 0.03), y, y)
        for i, mid in enumerate(halves):
            self.steps_of(m, P, land, land + run, 0.0, fw, LEVELS[i], mid, fw)
            self.steps_of(m, P, land + run, land, W - fw, W, mid, LEVELS[i + 1], W - fw)
        y = LEVELS[-1]
        self.guard_rail(m, P(land - 0.05, 0.03), P(land - 0.05, fw + 0.1), y, y)      # nothing goes on up from the last floor
        I.stair_runs.append((m, (r,)))
        for y, s in [(y, land / 2) for y in LEVELS] + [(y, land + run + half / 2) for y in halves]:
            e, t = I._on_wall(r, "left", P(s, 0)[1])
            p, _, _, d, n = r.edge(e)
            I._place(r, "sconce_box", p[0] + d[0] * t, p[1] + d[1] * t, y + 0.4, 90.0, None, None, False, "wall", (e, t))
            I.light(r, *P(s, W / 2), y + 2.3 - r.y, 1.2)
        return r

    def slab(self, m, ring, y, thick=0.25):
        ring = ring if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) > 0 else ring[::-1]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            m.quad(CREAM, Z(a, y - thick), Z(b, y - thick), Z(b, y), Z(a, y))
        m.quad(FLOOR, *[Z(p, y) for p in ring]), m.quad(PLAIN, *[Z(p, y - thick) for p in ring[::-1]])
        self.I.walks.append((ring, y, y, None, "landing")), self.I.solids.append((ring, y - thick, y, "stair"))

    def steps_of(self, m, P, s0, s1, t0, t1, y0, y1, eye):
        """One flight from s0 to s1 between t0 and t1; eye: the side with the rail, the other one is a wall."""
        n = round((y1 - y0) / 0.175)
        g, k, slab = (s1 - s0) / n, (y1 - y0) / n, 0.26
        floor = LEVEL[-1]
        fwd = P(1, 0)[1] - P(0, 0)[1]
        fwd *= 1 if s1 > s0 else -1                        # +1: up the plan
        a, b = P(s0, eye), P(s1, eye)
        side = 1 if eye > t0 else -1
        out = P(0, side)[0] - P(0, 0)[0]
        for i in range(n):
            p, q, y = s0 + g * i, s0 + g * (i + 1), y0 + k * (i + 1)
            face(m, "cas_tread", [Z(P(p, t0), y - k), Z(P(p, t1), y - k), Z(P(p, t1), y), Z(P(p, t0), y)], (0, 0, fwd))
            face(m, "cas_tread", [Z(P(p, t0), y), Z(P(p, t1), y), Z(P(q, t1), y), Z(P(q, t0), y)], (0, 1, 0))
            self.I.solids.append(([P(p, t0), P(p, t1), P(q, t1), P(q, t0)], max(floor, y - k - slab), y, "stair"))
        face(m, CREAM, [Z(P(s0, t0), y0 - 0.02), Z(P(s0, t1), y0 - 0.02), Z(P(s1, t1), y1 - slab), Z(P(s1, t0), y1 - slab)], (0, -1, 0))
        for o, h in ((out, 0.0), (-out, 0.05)):            # the string towards the eye, and its inner side over the treads
            face(m, "cas_teal_dark", [Z((a[0] - out * h, a[1]), y0 - 0.02), Z((b[0] - out * h, b[1]), y1 - slab), Z((b[0] - out * h, b[1]), y1 + 0.1), Z((a[0] - out * h, a[1]), y0 + k + 0.1)], (o, 0, 0))
        face(m, "cas_teal_dark", [Z(a, y0 + k + 0.1), Z(b, y1 + 0.1), Z((b[0] - out * 0.05, b[1]), y1 + 0.1), Z((a[0] - out * 0.05, a[1]), y0 + k + 0.1)], (0, 1, 0))
        w0, w1 = (P(s, t0 if side > 0 else t1) for s in (s0, s1))
        self.I.walks.append(([P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)], y0, y1, (0, fwd), "flight"))
        c = lambda p: (p[0] - out * 0.05, p[1])
        self.guard_rail(m, c(a), c(b), y0 + k, y1, ramp=True)
        wall = lambda p: (p[0] + out * 0.07, p[1])
        m.rod(OAK, Z(wall(w0), y0 + k + 0.88), Z(wall(w1), y1 + 0.88), 0.028, 6, True)
        for f in (0.1, 0.5, 0.9):
            q = (w0[0], w0[1] + (w1[1] - w0[1]) * f)
            y = y0 + k + (y1 - y0 - k) * f
            m.rod("steel_dark", Z(wall(q), y + 0.87), Z((q[0] + out * 0.005, q[1]), y + 0.8), 0.009, 3)

    def guard_rail(self, m, a, b, ya, yb, h=1.0, ramp=False, solid=True):
        """A pale wooden hand rail on square wooden posts, steel rods between them."""
        L = math.dist(a, b)
        Q = lambda t, y: Z((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), ya + (yb - ya) * t + y)
        n = max(1, round(L / 1.5))
        for i in range(n + 1):
            x, y, z = Q(i / n, 0)
            m.box(OAK, x - 0.03, y - 0.02, z - 0.03, x + 0.03, y + h + (0.06 if i in (0, n) else -0.03), z + 0.03, "" if i in (0, n) else "-y+y")
        m.rod(OAK, Q(0, h), Q(1, h), 0.036, 6, True)
        for y in (0.24, 0.43, 0.62, 0.81):
            m.rod("steel", Q(0, y), Q(1, y), 0.009, 4)
        if solid:
            self.I._ramp_fence(a, b, ya, yb) if ramp else self.I._fence(a, b, ya - 0.2, ya + h)

    # ---- for those who furnish -------------------------------------------------------------------

    def free(self, r, wall, y0=0.0, y1=2.2, gap=0.14, least=0.5):
        """[(from, to)]: the stretches of a wall ("front", "back", "left", "right" or its number), in u or v, that no door, opening or window
        takes between y0 and y1 over the floor. Windows are cut after build(), here they count already."""
        e, _ = self.I._on_wall(r, wall, None)
        a, b, L, d, _ = r.edge(e)
        axis = 0 if abs(d[0]) > 0.5 else 1
        taken = [(t0 - gap, t1 + gap) for t0, t1, z0, z1, _ in r.openings[e] if z0 < r.y + y1 and z1 > r.y + y0]
        taken += [((u - a[axis]) * d[axis] - w / 2 - gap, (u - a[axis]) * d[axis] + w / 2 + gap) for u, w, z0, z1 in self.panes(r, e) if z0 < y1 and z1 > y0]
        out, t = [], 0.0
        for t0, t1 in sorted(taken) + [(L, L)]:
            if t0 - t > least:
                out.append(tuple(sorted((a[axis] + d[axis] * t, a[axis] + d[axis] * t0))))
            t = max(t, t1)
        return sorted(out)

    def panes(self, r, wall):
        """[(middle in u or v, width, sill, head)] of the windows this wall of the room gets; sill and head over its floor."""
        e = self.I._on_wall(r, wall, None)[0]
        a, b, L, d, n = r.edge(e)
        out = []
        for w in self.b.windows:
            f = math.radians(w.facing)
            gap, t = -((w.u - a[0]) * n[0] + (w.v - a[1]) * n[1]), (w.u - a[0]) * d[0] + (w.v - a[1]) * d[1]
            y0, y1 = max(w.y0, r.y + 0.02), min(w.y1, r.y + r.h - 0.04)
            if w.i not in self.I.skipped and math.sin(f) * n[0] - math.cos(f) * n[1] < -0.99 and 0.05 < gap < 1.35 and w.w / 2 < t < L - w.w / 2 and y1 - y0 > max(0.3, 0.35 * (w.y1 - w.y0)):
                out.append((w.u if abs(d[0]) > 0.5 else w.v, w.w, y0 - r.y, y1 - r.y))
        return sorted(out)

    def lockers(self, r, wall, lo=None, hi=None, tint=None):
        """Rows of the teal lockers along a wall wherever it is free between lo and hi, with the strip over them."""
        for a, b in self.free(r, wall, 0, 2.3):
            a, b = a if lo is None else max(a, lo), b if hi is None else min(b, hi)
            n = int((b - a) / 1.24)
            for i in range(n):
                self.I.wall_put(r, "cas_lockers", wall, (a + b) / 2 + 1.24 * (i - (n - 1) / 2))

    def tiers(self, r, axis, start, pitch, ys, cross, aisles=(), end=None, mat=None, edge=OAK):
        """Rows of a lecture hall as platforms. axis "u" or "v": the way the rows go back from the front; start: where the first row begins;
        pitch: depth of a row, negative when they go back towards smaller u or v; ys: height of each row over the pavement; cross: (from, to)
        across; aisles: [(from, to)] in which a step half as high lies before each row that rises more than 0.19 m; end: where the last one ends.
        Gives [(from, to, y)] of the rows, from the front to the back."""
        rows, below = [], r.y
        R = lambda a, b, c, e: (min(a, b), c, max(a, b), e) if axis == "u" else (c, min(a, b), e, max(a, b))
        for i, y in enumerate(ys):
            a, b = start + pitch * i, start + pitch * (i + 1)
            if i == len(ys) - 1 and end is not None:
                b = end
            if y > r.y + 0.005:
                self.I.platform(r, R(a, b, *cross), y, mat or r.o["floor"], edge)
            if y - below > 0.19:
                for c, e in aisles:
                    self.I.platform(r, R(a - pitch * 0.42, a, c, e), (y + below) / 2, mat or r.o["floor"], edge)
            rows.append((a, b, y))
            below = y
        return rows

    def text(self, r, wall, at, y, words, h=0.12, w=2.0, mat="trim_dark"):
        """Letters right on a wall, y over the floor: words that say what a thing is, never a name."""
        with self.I.on_wall(r, wall, at) as m:
            self.I._letters(m, words, 0, y, 0, w, h, 0.006, mat=mat)


def storeys(I):
    for k, y in LEVEL.items():
        I.floor(k, y, HIGH[k], LABEL[k])


def window(m, o):
    """Dark green metal, three lights wide, a low row under a high one; a black stone sill."""
    W, y0, y1, z1 = o.w, o.y0, o.y1, -o.gap + min(0.14, o.gap * 0.6)
    z0, t, g = z1 - 0.05, 0.05, "cas_window"
    for q in ((0, y0, t, y1), (W - t, y0, W, y1), (t, y0, W - t, y0 + 0.07), (t, y1 - t, W - t, y1)):
        m.box(g, q[0], q[1], z0, q[2], q[3], z1, "-z")
    n = max(1, round(W / 0.7))
    for k in range(1, n):
        m.box(g, W * k / n - 0.022, y0 + 0.07, z0, W * k / n + 0.022, y1 - t, z1, "-y+y-z")
    if y1 - y0 > 1.7:
        y = y0 + (y1 - y0) * 0.32
        m.box(g, t, y, z0, W - t, y + 0.05, z1 + 0.01, "-x+x-z")
    m.box("cas_sill", -0.04, y0 - 0.04, 0, W + 0.04, y0 + 0.004, 0.04, "-z")
    m.quad("cas_sill", (0, y0 + 0.004, 0), (W, y0 + 0.004, 0), (W, y0 + 0.004, z1), (0, y0 + 0.004, z1))
    z = (z0 + z1) / 2
    m.quad("glass", (t, y0 + 0.05, z), (W - t, y0 + 0.05, z), (W - t, y1 - 0.04, z), (t, y1 - 0.04, z))


def shell(H):
    I = H.I
    hall = {}                                              # (floor, part) of the corridor
    for k in range(-1, 5):
        L = LABEL[k]
        for name, u0, u1, use in (("lift hall", 3.05, 8.42, "concourse"), ("corridor west", 8.50, 62.90, "concourse"), ("corridor east", 63.05, EAST, "concourse")):
            hall[k, name] = H.room(f"{name} {L}", k, (u0, C0, u1, C1), "corridor", use, h=HALL[k])
        H.join(hall[k, "lift hall"], hall[k, "corridor west"], LEVEL[k], LEVEL[k] + HALL[k] - 0.01, mat=CREAM)
        I.door(hall[k, "corridor west"], hall[k, "corridor east"], at=11.2, w=1.9, h=2.2, leaf=DOOR, leaves=2, frame=TEAL, style="half", state="open")
        if 0 < k:
            r = H.room(f"window bay {L}", k, (FB(7) + G, S0, FB(8) - G, F1), "corridor", "concourse", h=HALL[k])
            H.join(r, hall[k, "corridor west"], LEVEL[k], LEVEL[k] + HALL[k] - 0.01, mat=CREAM)
    H.corridor = lambda k, u: hall[k, "lift hall" if u < 8.46 else "corridor west" if u < 62.97 else "corridor east"]

    for name, (k, ring, use, look, at, o) in ROOMS.items():
        o = dict(o)
        H.room(name, k, ring, look, use, o.pop("y", None), o.pop("h", HALL[5] if name == "hall 6" else None))
    for name, (k, ring, use, look, at, o) in ROOMS.items():
        r, o = H.r[name], {q: v for q, v in o.items() if q not in ("y", "h")}
        if at is not None:
            H.door(H.r[o.pop("via")] if "via" in o else H.corridor(k, at), r, at, look, y=LEVEL[k], **o)
        if name in OVER:
            k, at = OVER[name]
            H.door(H.corridor(k, at), r, at, look, y=LEVEL[k], **{**o, "w": 1.5})
    a, b = H.r["study lounge 105"], hall[0, "corridor west"]
    H.glass(b, a, 12.1, FB(7) - 0.2, LEVEL[0] + 2.9, [(24.4, 1.8, 2)])

    for k, sides in SHUT.items():
        for side, us in sides:
            for u in us:
                H.light_over(I.shut_door(H.corridor(k, u), "front" if side == "s" else "back", at=u, w=0.95, h=2.1, leaf=DOOR, frame=TEAL, style="flush"))
    for k in range(-1, 5):                                 # the way on into the house next door: two leaves that stay shut (that the corridors are joined is an ESTIMATE)
        for v in (10.72, 11.68):
            I.shut_door(hall[k, "corridor east"], "right", at=v, w=0.80, h=2.1, leaf=DOOR, frame=TEAL, style="vision")


def entrances(H):
    I, b = H.I, H.b
    door = {name: min(b.doors, key=lambda d: abs(d.u - u)) for name, u in (("west stair", 5.7), ("vestibule 725", 33.3), ("joint stair", 64.2), ("vestibule 705", 81.7))}
    for (name, (rect, s0, s1)), (lobby, ring) in zip(VESTIBULE.items(), LOBBY.items()):
        v = H.room(name, 0, rect, "corridor", "lobby", y=IN, h=LEVEL[0] + HIGH[0] - IN)
        I.steps(v, (rect[0], s0, rect[2], s1), IN, LEVEL[0], "back", mat="cas_tread")
        I.platform(v, (rect[0], s1, rect[2], rect[3]), LEVEL[0], FLOOR, "cas_tread")
        r = H.room(lobby, 0, ring, "corridor", "lobby")
        H.glass(v, r, rect[0] + 0.05, rect[2] - 0.05, LEVEL[0] + 2.7, [((rect[0] + rect[2]) / 2, 1.8, 2)], y0=LEVEL[0])
        H.join(r, H.corridor(0, ring[-2][0] + 1), LEVEL[0], LEVEL[0] + HALL[0] - 0.01, mat=CREAM)
        I.entry(v, door[name], frame="cas_door")
    for name, (rect, wall, land, run, half, halves, at) in STAIRS.items():
        r = H.well(name, rect, wall, land, run, half, halves)
        for k in range(-1, 5):
            if name == "main stair":                       # wide open to the corridor
                I.opening(H.corridor(k, at), r, at=at, w=2.6, h=2.5, frame=OAK, y=LEVEL[k])
            else:
                H.door(H.corridor(k, at), r, at, "stair", w=1.5 if name == "west stair" else 0.95, leaves=2 if name == "west stair" else 1, y=LEVEL[k])
        if name in door:
            I.entry(r, door[name], frame="cas_door", y=halves[0])
    low_, high_ = H.r["observatory stair 5"], H.r["hall 6"]
    I.stair(low_, high_, ROOF_STAIR, up="right", kind="straight", mat="cas_tread", rail=(OAK, "steel", OAK), side=CREAM)
    I.shut_door(high_, "right", at=11.80, w=0.95, h=2.1, leaf="door_steel", frame=TEAL, style="flush")          # the way out to the domes: no picture of them from inside, so it stays shut
    H.text(high_, "right", 11.95, 2.36, "OBSERVATORY", 0.11, 1.4)
    for name, rect in LIFTS.items():
        I.lift(rect, [(k, H.r[f"lift hall {LABEL[k]}"], "left") for k in range(-1, 5)], name=name)


def base_light(H):
    """Lamps in even rows in every room whose furnisher does not hang his own."""
    I = H.I
    for r, part, step in H.lit:
        if r.o["use"] == "stair" and r.h > 5:
            continue
        u0, v0, u1, v1 = r.rect
        nu, nv = max(1, round((u1 - u0) / step)), max(1, round((v1 - v0) / step))
        turn = 90 if part == "troffer" and u1 - u0 > v1 - v0 else 0
        tall = max(1.0, (r.h - 1.5) / 2.2)
        for i in range(nu):
            for j in range(nv):
                u, v = u0 + (u1 - u0) * (i + 0.5) / nu, v0 + (v1 - v0) * (j + 0.5) / nv
                if r.ceil_voids and any(a - 0.7 < u < c + 0.7 and b - 0.2 < v < d + 0.2 for a, b, c, d in r.ceil_voids) or not r.holds((u, v)) or I._wall_gap(r, (u, v)) < 0.35:
                    continue
                I.ceil_put(r, part, u, v, turn)
                if tall > 1.2:
                    I.light(r, u, v, r.h - 1.0, tall)
    I.ceil_put(H.r["observatory stair 5"], "strip_light", 39.85, 13.75)
    for k in range(-1, 5):                                 # the ways out
        for name, u, rot in (("lift hall", 7.9, 90), ("corridor west", 31.9, 90), ("corridor west", 62.2, 90), ("corridor east", 67.3, 90)):
            I.ceil_put(H.r[f"{name} {LABEL[k]}"], "exit_ceiling", u, 11.2, rot)


def windows(H):
    """What the panes look like from inside; those behind doors that stay shut are left as they are."""
    I = H.I
    for w in H.b.windows:
        f = math.radians(w.facing)
        n = (math.sin(f), -math.cos(f))
        if w.storey == 4 and w.y1 > 17.2:
            w.y1 = min(w.y1, 17.07)                        # its head would stand over the ceiling: as in the floors below
        I.window(w.i, draw=window)
        p = (w.u - n[0] * 1.45, w.v - n[1] * 1.45)
        if not any(r.holds(p) and min(w.y1, r.y + r.h) - max(w.y0, r.y) > 0.35 * (w.y1 - w.y0) for r in I.rooms):
            I.skip_window(w.i, "behind a door that stays shut")


def build(I, b):
    storeys(I)
    H = House(I, b)
    shell(H)
    entrances(H)
    windows(H)
    halls.tiers(H)
    base_light(H)
    low.build(H)
    halls.build(H)
    upper.build(H)
