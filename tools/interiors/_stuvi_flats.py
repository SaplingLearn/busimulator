"""The floors of Student Village I that are flats: corridor, lifts, stair, and the flats one can walk into.

READ in the published floor plans: two slabs each with a corridor down its middle, three lifts and a stair where slab and link meet, a
second stair at the far end, a link with a corridor of its own; a flat for four has its living room in the middle behind a glazed bay,
two bedrooms on either side, kitchen and bath toward the corridor, a second bath on the other side; one for two has the bedrooms on one
side only. ESTIMATE: every measure, all colours of cloth. No flat has a number here, and most doors stay shut.
"""
import copy

CLOTH = ("#5B6E8C", "#8C4A42", "#5E7A62", "#8A7448")
STEP = 3.06


def height(k):
    """The floor of storey k above the court: k 0 is the first floor of the house, k -1 the lower level."""
    return -4.5 if k < 0 else 0.0 if k == 0 else 4.5 + STEP * (k - 1)


def halves(b, lines):
    """Windows that stand before the wall between two bedrooms become two, one for each: lines (axis, place, from, to on the other axis)."""
    out, n = [], 200000
    for w in b.windows:
        on = any(abs((w.u, w.v)[ax] - at) < 0.35 and lo < (w.v, w.u)[ax] < hi for ax, at, lo, hi in lines) and 2.0 < w.w < 2.6 and (w.y0 > 4.5 or w.y0 > 0 and w.v > 42)     # (lobby and market keep theirs whole)
        if not on:
            out.append(w)
            continue
        along = w.facing % 180 < 45 or w.facing % 180 > 135
        for s in (-1, 1):
            x = copy.copy(w)
            x.i, x.w = n, w.w / 2 - 0.09
            n += 1
            if along:
                x.u = w.u + s * (w.w / 4 + 0.03)
            else:
                x.v = w.v + s * (w.w / 4 + 0.03)
            out.append(x)
    b.windows[:] = out


class Flat:
    """A flat in its own coordinates: s along its windows, 0 the middle of the living room; t from the windows (0) to the corridor (deep)."""

    def __init__(self, I, k, name, at, turn, deep, ab, cd=None, look=0):
        self.I, self.k, self.at, self.turn, self.deep = I, k, at, turn, deep
        self.look = look
        wall = dict(wall_mat="sv_cream", ceil_mat="ceiling_white", skirting="trim_white", window_trim="trim_white", lamps="always")
        lo, mid = ab
        end = [(1.9, 3.72), (cd[1], 3.72), (cd[1], 4.75), (3.6, 4.75), (3.6, deep)] if cd else [(2.0, deep)]
        X = 1.9 if cd else 2.0
        ring = [(-1.9, 0), (X, 0), *end, (-1.9, deep), (-1.9, 4.75), (lo, 4.75), (lo, 3.72), (-1.9, 3.72)]
        r = self.living = self.room(f"{name} living room", ring, floor_mat="sv_carpet_brown", **wall)
        beds = [(lo, mid - 0.06), (mid + 0.06, -2.02)] + ([(2.02, cd[0] - 0.06), (cd[0] + 0.06, cd[1])] if cd else [])
        oak = dict(leaf="sv_oak_door", frame="trim_white", style="flush")
        self.beds = []
        for i, (a, z) in enumerate(beds):
            q = self.room(f"{name} bedroom {'ABCD'[i]}", [(a, 0), (z, 0), (z, 3.6), (a, 3.6)], floor_mat="sv_carpet_grey", **wall)
            side = 1 if i % 2 == 0 else -1                    # the desk by the wall between the two, the bed on the other side
            self.door(q, r, (a + z) / 2 + side * 0.62, w=0.8, into=q, **oak)
            self.bedroom(q, a, z, side, i)
            self.beds.append(q)
        baths = [(lo, lo + 2.6)] + ([(cd[1] - 2.6, cd[1])] if cd else [])
        for i, (a, z) in enumerate(baths):
            q = self.room(f"{name} bath {i + 1}", [(a, 4.87), (z, 4.87), (z, deep), (a, deep)], floor_mat="sv_bath_tile", wall_mat="paint_white", ceil_mat="ceiling_white", skirting="sv_bath_tile", windows=False, lamps="always")
            self.door(q, r, a + 0.55 if i == 0 else z - 0.55, w=0.76, into=q, **oak)
            self.bath(q, a, z, deep, i)
        self.lounge(r, X, cd)

    # ---- from the flat's plan to the house's --------------------------------------------------------------------------
    def P(self, s, t):
        u, v = self.at
        return {0: (u + s, v + t), 180: (u - s, v - t), 90: (u - t, v + s)}[self.turn]

    def room(self, name, ring, **o):
        return self.I.room(f"{name} {self.k}", self.k, poly=[self.P(*p) for p in ring], **o)

    def door(self, a, b, s, t=None, **o):
        u, v = self.P(s, 0)
        return self.I.door(a, b, at=v if self.turn == 90 else u, **o)

    def put(self, r, part, s, t, rot=0, y=0.0, **o):
        return self.I.put(r, part, *self.P(s, t), rot + self.turn, y=y, **o)

    def hang(self, r, part, s, t, **o):
        return self.I.ceil_put(r, part, *self.P(s, t), self.turn, **o)

    # ---- what stands there -----------------------------------------------------------------------------------------------
    def bedroom(self, q, a, z, side, i):
        f = lambda s: (a + s) if side < 0 else (z - s)      # metres from the desk's wall
        g = lambda s: (z - s) if side < 0 else (a + s)      # metres from the bed's wall
        w = 90 * side
        self.put(q, "sv_bed", g(0.53), 1.12, 180, tint=CLOTH[(i + self.look) % 4])
        self.put(q, "sv_desk", f(0.33), 0.72, -w)
        self.put(q, "auto_chair", f(0.86), 0.72, w, tint="#3A3C3E", loose=True)
        self.put(q, "sv_dresser", f(0.03), 1.80, -w)
        self.put(q, "sv_closet", g(0.0), 2.86, w)
        self.put(q, "sconce_up", g(0.0), 1.2, w)
        self.hang(q, "auto_down", (a + z) / 2, 2.4)

    def bath(self, q, a, z, deep, i):
        s = (lambda x: a + x) if i == 0 else (lambda x: z - x)
        w = 90 if i == 0 else -90
        m = (a + z) / 2
        self.put(q, "sv_tub", m + (0.4 if i == 0 else -0.4), deep, 0)
        self.put(q, "sv_vanity", s(2.6), 5.5, -w)
        self.put(q, "auto_wc", s(0.0), 6.2, w)
        self.put(q, "towel_rail", s(2.6), 6.28, -w, y=0.1)
        self.hang(q, "auto_down", m, 5.7)
        I, y = self.I, q.y + 0.004                          # small dark tiles in the white floor
        for x in range(1, 5):
            for t in range(5):
                p = self.P(a + x * 0.52, 5.05 + t * 0.4)
                I.mesh(q).box("sv_bath_dot", p[0] - 0.05, y - 0.003, p[1] - 0.05, p[0] + 0.05, y, p[1] + 0.05, "-y-x+x-z+z")

    def lounge(self, r, X, cd):
        dark, red = "#4A4E54", "#6E2E2C"
        cloth = (red, dark, "#59626E")[self.look % 3]
        self.put(r, "sv_sofa_three", X - 0.46, 1.75, 270, tint=cloth)
        self.put(r, "sv_table_low", X - 1.55, 1.75, 90)
        self.put(r, "sv_table_side", X - 0.36, 3.10, 0)
        self.put(r, "lamp_table", X - 0.36, 3.10, 0, y=0.54, loose=True)
        for s, a in ((-1.25, 150), (0.05, 180)):
            self.put(r, "sv_armchair", s, 0.62, a, tint=dark if cloth == red else "#6E747A")
        self.put(r, "sv_table_round", -0.85, 3.65)
        for s, t, a in ((-0.85, 2.92, 180), (-0.85, 4.38, 0), (-1.55, 3.65, 90), (-0.13, 3.65, 270)):
            self.put(r, "sv_chair_slat", s, t, a, loose=True)
        d = self.deep
        self.put(r, "sv_kitchen" if cd else "sv_kitchen_short", 1.88 if cd else 0.76, d, 0)
        m, y = self.I.mesh(r), r.y + 0.004                   # the kitchen's floor is a pale sheet, not carpet
        p, q = self.P(-0.55, d - 1.75), self.P((3.58 if cd else 1.98), d - 0.02)
        m.box("vinyl_grey", min(p[0], q[0]), y - 0.003, min(p[1], q[1]), max(p[0], q[0]), y, max(p[1], q[1]), "-y-x+x-z+z")
        self.hang(r, "auto_track", 0.2, 2.4)
        self.hang(r, "auto_down", 1.2 if cd else 0.8, d - 1.3)
        self.hang(r, "auto_down", -1.2, d - 0.9)
        self.hang(r, "auto_down", -4.4, 4.24)
        if cd:
            self.hang(r, "auto_down", 4.4, 4.24)
        self.put(r, "auto_clock", -1.9, 5.6, 90)
        self.put(r, "picture_landscape", -1.9, 1.6, 90, tint="#8A5A34")
