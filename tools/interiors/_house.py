"""Plans of row houses, by rule: the rooms, doors and stairs of a house between two party walls.

    H = House(I, b, door, style, lim=(u0, u1), tag="")      the house behind one front door
    H.build("R2", floors, cellar=True)                      its rooms on every floor
    H.rooms                                                 [(zone, floor, room)], for whoever furnishes them

p counts from the inner face of the party wall on the door's side, so one formula gives both hands. Each
rectangle is taken from the clear width between the outlines' walls at its own depth: party walls that
run askew, notches and rear wings need no special case. ESTIMATE: the plans follow the usual row house
of about 1890 to 1910 (side hall, stair behind the front parlour, baths in the middle, wing at the rear).

    R1  side hall with a straight stair; two parlours
    R2  entrance hall, then a stair hall across the house with a dogleg; R4 with an open well,
        R5 with a deep reception hall, R6 with rooms along a passage at the rear
    R3  short house: stair hall across, the stair turns a corner
    R9  R1 with a shop in place of the parlours

style(zone, floor, area) -> (label, options of I.room); H.doors: options of the doors. Zones: vestibule,
hall, front, back, hallroom, bath, bath2, rear, rear2, inner, passage, wing, wingpass, wingend.
"""
import math

from . import _facade

T, G, WALL, BACK = 0.30, 0.12, 0.35, 0.35        # party wall, partition, front and back wall: outline to inner face


def cuts(ring, v):
    """Where the plan's outline crosses a depth."""
    x = []
    for i in range(len(ring)):
        a, b = ring[i - 1], ring[i]
        if (a[1] > v) != (b[1] > v):
            x.append(a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
    return sorted(x)


def _in(b, ref, v):
    x = cuts(b.outline, v)
    return any(x0 <= ref <= x1 for x0, x1 in zip(x[::2], x[1::2]))


def clear(b, va, vb, ref):
    """The widest strip that is inside the outline at every depth from va to vb and holds ref, less the walls."""
    lo, hi, v = -1e9, 1e9, va
    while v <= vb + 1e-6:
        x = cuts(b.outline, min(max(v, 0.05), b.D - 0.05))
        got = False
        for x0, x1 in zip(x[::2], x[1::2]):
            if x0 - 0.3 <= ref <= x1 + 0.3:
                lo, hi, got = max(lo, x0), min(hi, x1), True
        if not got:
            return None
        v += 0.1
    return lo + T, hi - T


def front_at(b, ref):
    v = 0.0
    while v < b.D and not _in(b, ref, v + 0.02):
        v += 0.05
    return v


def depth(b, ref, v=0.1):
    v = max(v, 0.1)
    while v < b.D and _in(b, ref, v):
        v += 0.05
    return v


def back_at(b, u, va):
    v = va + 0.2
    while v < b.D + 3 and _facade._inside(b.outline, (u, v)):
        v += 0.02
    return v


def backline(b, lo, hi, va):
    """The inner face of a back wall that runs askew."""
    us = [lo] + sorted(p[0] for p in b.outline if lo + 0.3 < p[0] < hi - 0.3 and p[1] > va + 1) + [hi]
    return [(u, back_at(b, u, va) - 0.40) for u in us]


def bow(b, y, u0, u1, f, reach=(0.3, 3.0)):
    """The inner corners of a room with a bow or bay on its front (inner face f), left to right; [] when it is flat."""
    W = sorted((w for w in b.windows if f - 3 < w.v < f - 0.80 and u0 - 0.2 < w.u < u1 + 0.2 and y + reach[0] < (w.y0 + w.y1) / 2 < y + reach[1] and abs((w.facing + 180) % 360 - 180) < 80), key=lambda w: w.u)
    if not W:
        return []
    lines = []
    for w in W:                                             # each light's line, set in
        a = math.radians(w.facing)
        n = (math.sin(a), -math.cos(a))
        lines.append(((w.u - n[0] * 0.33, w.v - n[1] * 0.33), (-n[1], n[0]), w))
    sides, last = [lines[0]], lines[-1]
    for q in lines[1:]:
        if abs((q[2].facing - sides[-1][2].facing + 180) % 360 - 180) > 4:
            sides.append(q)

    def hit(m, n):
        (p, d, _), (q, e, _) = m, n
        s = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / (d[0] * e[1] - d[1] * e[0])
        return p[0] + d[0] * s, p[1] + d[1] * s

    def end(q, s):
        a = abs((q[2].facing + 180) % 360 - 180)
        if a < 12:                                          # a square bay: a cheek beside the outer light
            u = min(max(q[2].u + s * (q[2].w / 2 + 0.25), u0 + 0.02), u1 - 0.02)
            return [(u, f), (u, q[0][1])]
        h = hit(q, ((0, f), (1, 0), None))
        u = min(max(h[0], u0 + 0.02), u1 - 0.02)
        if abs(u - h[0]) < 0.3:
            return [(u, f)]
        e = min(max(q[2].u + s * (q[2].w / 2 + 0.22), u0 + 0.10), u1 - 0.10)     # it turns in more steeply beside the outer light
        return [(min(max(e + s * 0.45, u0 + 0.02), u1 - 0.02), f), (e, q[0][1] + (e - q[0][0]) * q[1][1] / q[1][0])]
    return end(sides[0], -1) + [hit(p, q) for p, q in zip(sides, sides[1:])] + end(last, 1)[::-1]


def mid(r):
    return (r[0] + r[2]) / 2


class House:
    def __init__(self, I, b, door, style, lim=(None, None), tag="", doors=None):
        """door: a door of the facade, or a number: where along the front the way in is, when none is drawn."""
        self.I, self.b, self.door, self.style, self.lim, self.tag = I, b, door, style, lim, tag
        self.doors = doors or {}
        self.ref = door if isinstance(door, (int, float)) else door.u
        self.f = front_at(b, self.ref) + WALL
        self.D = depth(b, self.ref, self.f)
        a, z = self.span(self.f, min(self.f + 5, self.D - 1)) or (self.ref - 1, self.ref + 1)
        self.left = self.ref - a < z - self.ref
        self.w = z - a
        self.rooms, self.names = [], {}
        self.flat = False                                   # flats: the ground floor is cut up like the others

    # ---- measures -------------------------------------------------------------------------------

    def span(self, va, vb):
        c = clear(self.b, va, vb, self.ref)
        if not c:
            return None
        a, z = c
        if self.lim[0] is not None:
            a = max(a, self.lim[0] + 0.12)
        if self.lim[1] is not None:
            z = min(z, self.lim[1] - 0.12)
        return a, z

    def box(self, p0, p1, va, vb, zone=None):
        """p counts from the hall's party wall; p1 None: to the other one."""
        a, z = self.span(*(zone or (va, vb)))
        p1 = z - a if p1 is None else p1
        return (a + p0, va, a + p1, vb) if self.left else (z - p1, va, z - p0, vb)

    def room(self, zone, k, r=None, front=False, poly=None):
        area = (r[2] - r[0]) * (r[3] - r[1]) if r else 12.0
        label, o = self.style(zone, k, area)
        n = self.names[label, k] = self.names.get((label, k), 0) + 1
        name = f"{self.tag}{label} {k}" + ("" if n == 1 else "abcdefghijklmnopqrstuvwxyz"[n - 1])
        if front and not poly:
            y = self.I.floors[k][0]
            B = bow(self.b, y, r[0], r[2], r[1])
            if B:
                poly = []
                for c in [(r[0], r[1]), *B, (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]:
                    if not poly or math.dist(c, poly[-1]) > 0.05:
                        poly.append(c)
        m = self.I.room(name, k, **(dict(poly=poly) if poly else dict(rect=r)), **o)
        self.rooms.append((zone, k, m))
        return m

    def join(self, a, b, at=None, w=0.86, open_=False, h=2.05, **o):
        if open_:
            return self.I.opening(a, b, at=at, w=w, h=min(h if h > 2.1 else 2.5, a.h - 0.1), frame=self.doors.get("frame", "trim_white"))
        o = {**self.doors, **o}
        return self.I.door(a, b, at=at, w=w, h=min(h, a.h - 0.1), leaves=2 if w > 1.2 else 1, **o)

    def wide(self, a, b, most=1.8):
        """How wide a double door between a room and the one behind it can be; a single one where that is little."""
        w = min(a.rect[2], b.rect[2]) - max(a.rect[0], b.rect[0]) - 0.3
        return min(most, w) if w > 1.3 else min(0.86, w + 0.18)

    # ---- the house ------------------------------------------------------------------------------------

    def choose(self):
        """A plan that fits when none is given."""
        s = sum(map(ord, self.b.ref))
        if self.w < 5.6:
            return "R1"
        if self.D < 15.6:
            return "R3"
        if self.D >= 21:
            return "R6"
        return ("R5", "R2", "R4")[s % 3] if self.w >= 7.2 else ("R2", "R1", "R4" if self.w > 6.3 else "R2")[s % 3]

    def build(self, plan, floors, cellar=False, stair=None):
        """floors: the numbers of the floors from the front door's up; cellar: floor -1 under it."""
        ks = ([-1] if cellar else []) + list(floors)
        y = {k: self.I.floors[k][0] for k in ks}
        self.rise = max([y[j] - y[i] for i, j in zip(floors, floors[1:])] or [3.2])
        self.n = round(self.rise / 0.175)
        self.stair = stair or {}
        self.kitchen_side = None
        {"R1": self._side_hall, "R9": self._side_hall, "R3": self._short}.get(plan, self._middle_hall)(ks, y, plan)
        return self

    def _enter(self, ve):
        if isinstance(self.door, (int, float)):
            self.I.entry(ve, wall="front", at=self.door, w=min(1.0, ve.rect[2] - ve.rect[0] - 0.1))
        else:
            self.I.entry(ve, self.door)

    def _side_hall(self, ks, y, plan):
        """R1: a hall along one party wall with a straight stair in it."""
        FR, back, H = self.f, self.D - BACK, self
        D0 = self.D - FR + 0.35
        S1 = self.n * 0.245
        shop = plan == "R9"
        hw = min(max(0.31 * self.w, 1.90), 2.3)
        s0 = FR - 0.35 + min(4.3, max(3.0, 0.24 * D0))
        vh = s0 + S1 + 1.0
        if back - vh < 2.6:
            s0 = max(FR + 2.25, back - 2.6 - 1.0 - S1)
            vh = s0 + S1 + 1.0
        vf = FR + min(max(0.30 * D0, 4.2), 5.2)
        z, prev = (FR, vh), None
        for k in ks:
            if k == 0:
                ve = H.room("vestibule", 0, H.box(0, hw, FR, FR + 1.2, z))
                ha = H.room("hall", 0, H.box(0, hw, FR + 1.2 + G, vh, z))
                self._enter(ve)
                H.join(ve, ha, w=0.95, glazed=0.6)
                if shop:
                    fp = H.room("shop", 0, H.box(hw + G, None, FR, vh, z), front=True)
                    H.join(ve, fp, w=0.86, glazed=0.8)
                else:
                    fp = H.room("front", 0, H.box(hw + G, None, FR, vf, z), front=True)
                    bp = H.room("back", 0, H.box(hw + G, None, vf + G, vh, z))
                    H.join(ha, fp, at=(FR + 1.2 + G + vf) / 2 + 0.2 if vf < s0 + 1 else FR + 2.25, w=0.9)
                    H.join(fp, bp, w=min(2.0, self.w - hw - 1.0), open_=True)
            elif k < 0:
                foot = s0 + S1 - round((y[0] - y[k]) / 0.175) * 0.25
                v0 = max(foot - 1.0, FR + 2.4)
                ha = H.room("hall", k, H.box(0, hw, v0, vh, z))
                fr = H.room("front", k, H.box(0, None, FR, v0 - G, z), front=True)
                H.join(ha, fr, w=0.8, h=1.98)
                if self.w - hw > 1.6:
                    bp = H.room("back", k, H.box(hw + G, None, v0, vh, z))
                    H.join(ha, bp, at=vh - 0.55, w=0.76, h=1.98)
            else:
                ha = H.room("hall", k, H.box(0, hw, s0 - 1.0, vh, z))
                if s0 - 1.0 - G - FR >= 1.5:
                    hb = H.room("hallroom", k, H.box(0, hw, FR, s0 - 1.0 - G, z))
                    H.join(ha, hb, w=0.76)
                fr = H.room("front", k, H.box(hw + G, None, FR, vf, z), front=True)
                H.join(ha, fr, at=(s0 - 1.0 + vf) / 2 if vf - s0 < 1.6 else s0 - 0.4)
                ba = H.room("bath", k, H.box(hw + G, None, vf + G, vf + G + 2.1, z))
                H.join(ha, ba, w=0.76)
                if vh - (vf + 2.1 + 2 * G) >= 1.2:
                    cl = H.room("bath2", k, H.box(hw + G, None, vf + 2.1 + 2 * G, vh, z))
                    H.join(ha, cl, w=0.76)
            self._rear(k, ha, vh + 0.15, back, (0, 1.0))
            if prev:
                foot = s0 if k > 0 else s0 + S1 - round((y[0] - y[-1]) / 0.175) * 0.25
                self.I.stair(prev, ha, H.box(0, 0.95, foot, s0 + S1, z), up="back", kind="straight", **self.stair)
            prev = ha

    def _middle_hall(self, ks, y, plan):
        """R2, R4, R5, R6: an entrance hall beside the front parlour, then a stair hall across the house."""
        FR, back, H = self.f, self.D - BACK, self
        D0 = self.D - FR + 0.35
        S2 = math.ceil(self.n / 2) * 0.245 + 1.0
        well = 0.9 if plan == "R4" else 0.1
        sw = 2.0 + well if self.w > 6 else 1.9 + min(well, 0.1)
        strip = 1.15 if plan != "R5" else 2.3
        vf = FR + (min(max(0.30 * D0, 4.0), 5.4) if plan != "R5" else min(max(0.26 * D0, 4.0), 4.9))
        if back - (vf + 0.15 + strip + S2) - 0.15 < 2.6:
            vf = max(FR + 3.4, vf - (2.75 - (back - (vf + 0.15 + strip + S2))))
        vm = vf + 0.15
        vh = vm + strip + S2
        hw, pw = 1.75, sw + 1.15
        z, prev = (FR, vh), None
        for k in ks:
            if k == 0:
                ve = H.room("vestibule", 0, H.box(0, hw, FR, FR + 1.2, z))
                eh = H.room("entrance", 0, H.box(0, hw, FR + 1.2 + G, vf, z))
                self._enter(ve)
                H.join(ve, eh, w=0.95, glazed=0.6)
                own = self.flat and self.w - pw - G >= 1.35            # a flat on this floor too, with its own bath
                ha = H.room("hall", 0, H.box(0, pw if own else None, vm, vh, z))
                H.join(eh, ha, w=1.3, open_=True)
                fp = H.room("front", 0, H.box(hw + G, None, FR, vf, z), front=True)
                if own:
                    H.join(fp, ha, w=0.9)
                    m = (vm + vh) / 2
                    H.join(ha, H.room("bath", 0, H.box(pw + G, None, vm, m - G / 2, z)), w=0.76)
                    H.join(ha, H.room("bath2", 0, H.box(pw + G, None, m + G / 2, vh, z)), w=0.76)
                else:
                    H.join(fp, ha, w=H.wide(fp, ha), h=2.4)
            elif k < 0:
                ha = H.room("hall", k, H.box(0, pw, vm, vh, z))
                fr = H.room("front", k, H.box(0, None, FR, vf, z), front=True)
                H.join(ha, fr, at=mid(H.box(sw, pw, 0, 1, z)) if self.w > pw else None, w=0.8, h=1.98)
                if self.w - pw - G >= 1.35:
                    bp = H.room("back", k, H.box(pw + G, None, vm, vh, z))
                    H.join(ha, bp, w=0.76, h=1.98)
            else:
                ha = H.room("hall", k, H.box(0, pw, vm, vh, z))
                hb = H.room("hallroom", k, H.box(0, hw + 0.25, FR, vf, z))
                H.join(ha, hb, w=0.76)
                fr = H.room("front", k, H.box(hw + 0.25 + G, None, FR, vf, z), front=True)
                H.join(ha, fr, at=mid(H.box(hw + 0.25 + G, pw, 0, 1, z)), w=0.8)
                m = (vm + vh) / 2
                if self.w - pw - G >= 1.35:
                    b1 = H.room("bath", k, H.box(pw + G, None, vm, m - G / 2, z))
                    b2 = H.room("bath2", k, H.box(pw + G, None, m + G / 2, vh, z))
                    H.join(ha, b1, w=0.76)
                    H.join(ha, b2, w=0.76)
            self._rear(k, ha, vh + 0.15, back, (sw + 0.02, sw + 1.13), ell=plan == "R6")
            if prev:
                self.I.stair(prev, ha, H.box(0, sw, vm + strip, vh, z), up="back", kind="dogleg", turn="right" if self.left else "left", gap=well, **self.stair)
            prev = ha

    def _short(self, ks, y, plan):
        """R3: a stair hall across a short house, the stair in a corner of it."""
        FR, back, H = self.f, self.D - BACK, self
        fw, strip = 1.0, 1.05
        Tq = min(4.5, self.w - 0.95)
        Sq = max(2.2, self.n * 0.235 - (Tq - fw) + fw)
        vf = FR + min(max(0.54 * (back - FR - 0.3 - strip - Sq), 3.4), 5.2)
        vm = vf + 0.15
        vh = vm + strip + Sq
        if back - vh - 0.15 < 2.0:                          # too shallow for a room behind: the hall reaches the back wall
            vf += back - vh
            vm, vh = vf + 0.15, back
        hw = 1.75
        z, prev = (FR, vh), None
        for k in ks:
            if k == 0:
                ve = H.room("vestibule", 0, H.box(0, hw, FR, FR + 1.2, z))
                eh = H.room("entrance", 0, H.box(0, hw, FR + 1.2 + G, vf, z))
                self._enter(ve)
                H.join(ve, eh, w=0.95, glazed=0.6)
                fp = H.room("front", 0, H.box(hw + G, None, FR, vf, z), front=True)
            ha = H.room("hall", k, H.box(0, None, vm, vh, z))
            if k == 0:
                H.join(eh, ha, w=1.3, open_=True)
                H.join(fp, ha, w=H.wide(fp, ha), h=2.4)
            elif k < 0:
                fr = H.room("front", k, H.box(0, None, FR, vf, z), front=True)
                H.join(ha, fr, w=0.8, h=1.98)
            else:
                hb = H.room("hallroom", k, H.box(0, hw + 0.25, FR, vf, z))
                H.join(ha, hb, w=0.76)
                fr = H.room("front", k, H.box(hw + 0.25 + G, None, FR, vf, z), front=True)
                H.join(ha, fr, w=0.86)
            self._rear(k, ha, vh + 0.15, back, (Tq + 0.02, None))
            if prev:
                self.I.stair(prev, ha, H.box(0, Tq, vm + strip, vh, z), up="back", kind="quarter", turn="right" if self.left else "left", w=fw, **self.stair)
            prev = ha

    # ---- behind the stair ---------------------------------------------------------------------------

    def _rear(self, k, ha, va, vb, passage, ell=False):
        n = len(self.rooms)
        self._behind(k, ha, va, vb, passage, ell)
        new = [r for _, _, r in self.rooms[n:]]
        if new:
            self._wing(k, new, va)

    def _last(self, zone, k, r, slant, va):
        if not slant:
            return self.room(zone, k, r)
        return self.room(zone, k, r, poly=[(r[0], r[1]), (r[2], r[1])] + backline(self.b, r[0], r[2], va)[::-1])

    def _behind(self, k, ha, va, vb, passage, ell):
        """One room across, or a passage with rooms along it and then the last room."""
        b, H = self.b, self
        slant = False
        c, c1 = self.span(va, vb), self.span(va, va + 1.5)
        if c1 is None:
            return
        bl = backline(b, c1[0], c1[1], va)
        low, high = min(q[1] for q in bl), max(q[1] for q in bl)
        if c is None or (c1[1] - c1[0]) - (c[1] - c[0]) > 0.5 or high - low > 0.25:
            steep = max(abs(p[1] - q[1]) / max(0.01, abs(p[0] - q[0])) for p, q in zip(bl, bl[1:]))
            if (steep < 1.0 or steep < 2.6 and high - low < 2.2) and low - va > 1.6:
                slant, c, vb = True, c1, low
            elif steep < 1.0:                               # it runs far askew: only where there is some depth
                us = [c1[0] + (c1[1] - c1[0]) * i / 40 for i in range(41)]
                us = [u for u in us if back_at(b, u, va) - 0.4 - va > 1.3]
                if us and us[-1] - us[0] > 1.8:
                    c1 = us[0], us[-1]
                    slant, c, vb = True, c1, min(q[1] for q in backline(b, *c1, va))
        if c is None or vb - va < 1.1:
            return
        p0, p1 = passage                                    # the part of the hall one can walk in, from its party wall
        h0, _, h1, _ = ha.rect
        p1 = h1 - h0 if p1 is None else p1
        at = h0 + (p0 + p1) / 2 if self.left else h1 - (p0 + p1) / 2
        if not slant and not c[0] + 0.5 < at < c[1] - 0.5 and low - va > 1.6:
            c, vb = c1, min(vb, low)
        L = vb - va
        lo, hi = c
        if lo + 0.55 > hi:
            return
        free, at = at, min(max(at, lo + 0.6), hi - 0.6)
        if k < 0 and abs(at - free) > (p1 - p0) / 2 - 0.4 + 0.15:  # the stair stands before the only place for a door
            return
        if L > 7.2:                                         # rooms along a passage, then the last one
            deep = L - (4.6 if not ell else 4.4)
            left = at - lo < hi - at
            cw = 1.1
            hr = ha.rect
            both = min(at - lo, hi - at) - cw / 2 - G >= 1.7    # the way comes down the middle: rooms on either side
            pa = (at - cw / 2, at + cw / 2) if both else (lo, max(lo + cw, at + 0.55)) if left else (min(hi - cw, at - 0.55), hi)
            at = min(max(at, max(hr[0], pa[0]) + 0.5), min(hr[2], pa[1]) - 0.5)
            ps = H.room("passage", k, (pa[0], va, pa[1], va + deep))
            H.join(ha, ps, at=at, w=0.9 if min(hr[2], pa[1]) - max(hr[0], pa[0]) > 1.0 else 0.76, h=2.05 if k >= 0 else 1.98)
            n = max(1, round(deep / 3.2))
            s = (deep - (n - 1) * G) / n
            for o in ((lo, pa[0] - G), (pa[1] + G, hi)) if both else ((pa[1] + G, hi) if left else (lo, pa[0] - G),):
                if o[1] - o[0] < 1.3:
                    continue
                for i in range(n):
                    q = H.room("inner", k, (o[0], va + i * (s + G), o[1], va + i * (s + G) + s))
                    H.join(ps, q, w=0.76, h=2.05 if k >= 0 else 1.98)
            src, v2 = ps, va + deep + G
        else:
            src, v2 = ha, va
        if hi - lo > 6.2 and vb - v2 > 3.2 and k > 0:
            cut = lo + 0.6 * (hi - lo) if self.left else hi - 0.6 * (hi - lo)
            ws = sorted(w.u for w in b.windows if abs(w.facing - 180) < 40 and w.v > vb - 0.9 and lo < w.u < hi)
            if len(ws) >= 2:                                # the wall between two rooms goes between two windows
                cut = min(((p + q) / 2 for p, q in zip(ws, ws[1:])), key=lambda g: abs(g - cut))
            if abs(cut - at) < 0.65:                        # and not before the door
                cut = at + 0.65 if cut >= at else at - 0.65
            A, B = (lo, v2, cut - G / 2, vb), (cut + G / 2, v2, hi, vb)
            if min(A[2] - A[0], B[2] - B[0]) >= 1.9:
                near, far = (A, B) if A[0] - 0.05 <= at <= A[2] + 0.05 else (B, A)
                if not near[0] + 0.5 < at < near[2] - 0.5:
                    at = min(max(at, near[0] + 0.5), near[2] - 0.5)
                r1 = self._last("rear", k, near, slant, va)
                H.join(src, r1, at=at)
                r2 = self._last("rear2", k, far, slant, va)
                H.join(r1, r2, w=0.76)
                return
        H.join(src, self._last("rear", k, (lo, v2, hi, vb), slant, va), at=at, h=2.05 if k >= 0 else 1.98)

    def _wing(self, k, new, va):
        """A rear wing narrower than the house, behind the last room."""
        b, H = self.b, self
        ends = max(max(q[1] for q in m.ring) for m in new)
        best = None
        for m in new:
            ve, x0, x1 = max(q[1] for q in m.ring), min(q[0] for q in m.ring), max(q[0] for q in m.ring)
            if ve < ends - 0.8:
                continue
            for i in range(9):
                u = x0 + 0.35 + (x1 - x0 - 0.7) * i / 8
                if not _facade._inside(b.outline, (u, ve + 0.7)):
                    continue
                d = back_at(b, u, ve + 0.2)
                c = clear(b, ve + 0.55, d - 0.5, u) if d - ve >= 2.15 else None
                if not c:
                    continue
                lo = c[0] if self.lim[0] is None else max(c[0], self.lim[0] + 0.12)
                hi = c[1] if self.lim[1] is None else min(c[1], self.lim[1] - 0.12)
                if hi - lo < 1.7 or min(hi, x1) - max(lo, x0) < 1.05:
                    continue
                if best is None or (hi - lo) * (d - ve) > best[0]:
                    best = ((hi - lo) * (d - ve), m, lo, hi, ve + 0.15, d - 0.40, (max(lo, x0) + min(hi, x1)) / 2)
        if not best:
            return
        _, m, lo, hi, v0, v1, at = best
        y = self.I.floors[k][0]
        lit = {s: any(abs((w.facing - f + 180) % 360 - 180) < 30 and v0 < w.v < v1 and lo - 1.6 < w.u < hi + 1.6 for w in b.windows if y < (w.y0 + w.y1) / 2 < y + 3) for s, f in (("lo", 270), ("hi", 90))}
        us = [q[0] for q in m.ring if q[1] > va]
        cw = 1.0
        touch = lambda left: min(max(us), lo + cw if left else hi) - max(min(us), lo if left else hi - cw) >= 0.92
        h = 2.05 if k >= 0 else 1.98
        if v1 - v0 > 5.6 and hi - lo >= 3.1 and not (lit["lo"] and lit["hi"]) and touch(not lit["lo"]):
            left = not lit["lo"]
            deep = v1 - v0 - 3.4
            pa = (lo, lo + cw) if left else (hi - cw, hi)
            o = (lo + cw + G, hi) if left else (lo, hi - cw - G)
            ps = H.room("wingpass", k, (pa[0], v0, pa[1], v0 + deep))
            H.join(m, ps, w=0.76, h=h)
            n = max(1, round(deep / 3.6))
            s = (deep - (n - 1) * G) / n
            for i in range(n):
                H.join(ps, H.room("wing", k, (o[0], v0 + i * (s + G), o[1], v0 + i * (s + G) + s)), w=0.76, h=h)
            H.join(ps, H.room("wingend", k, (lo, v0 + deep + G, hi, v1)), w=0.76, h=h)
        else:
            H.join(m, H.room("wingend", k, (lo, v0, hi, v1)), at=at, w=0.76, h=h)


def floors_of(I, b, cellar=True):
    """Raised houses: 1.4, 5.0, ...; shop houses: from the street. The last line is the roof, unless the attic has windows.
    -> (floors from the front door's up, whether there is a cellar)"""
    ys, top = b.storeys, max(w.storey for w in b.windows)
    street = ys[1] > 3
    y = ([0.45] if street else []) + [q for i, q in enumerate(ys) if i >= 1 and q > 0.5 and (i < len(ys) - 1 or top >= i)]
    if top < len(ys) - 2 and not street and top >= 2:
        y = y[:top]
    for k, q in enumerate(y):
        nx = y[k + 1] if k + 1 < len(y) else ys[-1] if ys[-1] > q + 2 else q + 2.9
        I.floor(k, y=q, h=max(2.3, min(nx - q - 0.30, 3.3 if not (street and k == 0) else 4.6)))
    cellar = cellar and not street and abs(y[0] - 1.4) < 0.05
    if cellar:
        I.floor(-1, y=-1.2, h=2.3)
    return list(range(len(y))), cellar


def split(b, doors, lines=None):
    """Where the front is cut into houses: [(u0, u1)], None at the ends."""
    if lines:
        q = [None] + list(lines) + [None]
        return list(zip(q, q[1:]))
    return [(b.W * i / doors if i else None, b.W * (i + 1) / doors if i < doors - 1 else None) for i in range(doors)]
