"""Round the arena's bowl: the lobby with its two glazed halls, the concourse with its stands and washrooms, the hall at the height
of the ice. Places: _arena_plan.py; what is READ and what ESTIMATE: refs/survey/arena-inside.md."""
import math

from . import _facade
from ._arena_bowl import BACK, face_in, put, slab, solid
from ._arena_kit import DARK, RED, WHITE
from ._arena_plan import HALL, ICE, UP
from ._builder import rot_of

IN, WIDE, ROOM = 3.12, 8.57, 12.3                          # the concourse lies between IN and WIDE outside the last row, its stands reach to ROOM
TAN, GREY = "#8a5a36", "#5a5e66"


def cross_at(p, d, q, e):
    k = d[0] * e[1] - d[1] * e[0]
    s = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / k
    return (p[0] + d[0] * s, p[1] + d[1] * s)


class Halls:
    def __init__(self, I, b, B, bowl):
        self.I, self.b, self.B, self.bowl = I, b, B, bowl
        self.front()
        self.concourse()
        self.lobby()
        self.landings()
        self.stairs()
        self.below()
        self.offices()

    # ---- the drawn front

    def front(self):
        """Lines 0.35 m behind the bow's nine bays and the glass of the two corner halls."""
        ws = [w for w in self.b.windows if w.y0 < 1 and w.v < 25]
        line = self.behind_pane
        bow = sorted([w for w in ws if 3 < w.w < 4.6], key=lambda w: w.u)
        L = [line(w) for w in bow]
        self.joint = [cross_at(*p, *q) for p, q in zip(L, L[1:])]        # between bay k and k + 1 (of the nine with a low window)
        self.first, self.last = L[0], L[-1]
        glass = sorted([w for w in ws if w.w > 7], key=lambda w: w.u)
        self.west, self.east = [line(w) for w in glass[:2]], [line(w) for w in glass[2:]]       # each: the side street's, the avenue's
        self.bays = bow
        self.part_panes(glass + [bow[4]])

    def part_panes(self, panes):
        """A door stands in the glass: the pane is cut beside and over it, for a wall can have only one hole at a place."""
        b = self.b
        for w in panes:
            f = math.radians(w.facing)
            d = (math.cos(f), math.sin(f))
            to = lambda p: (p[0] - w.u) * d[0] + (p[1] - w.v) * d[1]
            doors = sorted((to((q.u, q.v)) - q.w / 2 - 0.08, to((q.u, q.v)) + q.w / 2 + 0.08) for q in b.doors if abs(q.facing - w.facing) < 3 and math.dist((q.u, q.v), (w.u, w.v)) < w.w / 2)
            if not doors:
                continue
            x0, x1 = doors[0][0], doors[-1][1]
            for k, (a, z, y0) in enumerate(((-w.w / 2, x0, w.y0), (x0, x1, 2.62), (x1, w.w / 2, w.y0))):
                m = (a + z) / 2
                b.windows.append(_facade.Window(20000 + 10 * w.i + k, w.u + d[0] * m, w.v + d[1] * m, z - a - 0.06, y0, w.y1, w.facing, w.kind, w.storey))
            b.windows.remove(w)

    def on(self, l, axis, value):
        p, d = l
        t = (value - p[axis]) / d[axis]
        return (p[0] + d[0] * t, p[1] + d[1] * t)

    # ---- level with the pavement

    def lobby(self):
        I, J = self.I, self.joint
        look = dict(floor_mat="arena_floor", wall_mat="arena_white", ceil_mat="ceiling_white", skirting="steel_dark", lamps="always", h=4.86, use="lobby")
        w0, w1 = self.west                                   # sorted by u: the side street's glass first
        w_side, w_av = w0, w1
        a, z = J[0], J[-1]
        self.L0, self.L1 = a[0], z[0]
        corner = cross_at(*w_side, *w_av)
        west = [(self.L0 - 0.06, 27.4), (13.1, 27.4), self.on(w_side, 1, 19.6), corner, self.on(w_av, 0, 23.1), (23.75, 7.2), self.on(self.first, 0, 23.75), self.on(self.first, 0, self.L0 - 0.06)]
        self.hall_w = I.room("west hall", 0, poly=west, **look)
        e_av, e_side = self.east
        corner = cross_at(*e_side, *e_av)
        self.E0 = self.L1 + 0.06
        east = [(self.E0, 28.0), (self.E0, self.on(self.last, 0, self.E0)[1]), self.on(self.last, 0, 77.35), (77.35, 11.0), self.on(e_av, 0, 77.9), corner, self.on(e_side, 1, 24.4), (86.3, 28.0)]
        self.hall_e = I.room("east hall", 0, poly=east, **look)
        ring = []
        for k in range(1, 8):                                # two corners behind each pane: the outline cuts the corners between the bays
            p, d = self.lineof(k)
            ring += [(p[0] + d[0] * x, p[1] + d[1] * x) for x in ((-2.3, 2.3) if d[0] > 0 else (2.3, -2.3))]
        ring[0] = self.on(self.lineof(1), 0, self.L0 + 0.06)
        ring[-1] = self.on(self.lineof(7), 0, self.L1 - 0.06)
        n = len(ring)
        ring += [(self.L1 - 0.06, 14.0), (44.62, 14.0), (44.62, 17.0), (self.L0 + 0.06, 17.0)]
        self.hall = I.room("lobby", 0, poly=ring, walls={n: "arena_panel"}, **look)
        I.opening(self.hall_w, self.hall, w=None, h=4.2, frame=None)
        I.opening(self.hall_e, self.hall, w=None, h=4.2, frame=None)
        for d in self.b.doors:
            if d.v < 25 and d.glazed:
                room = self.hall_w if d.u < 26 else self.hall_e if d.u > 77 else self.hall
                I.entry(room, d)
        # the ticket windows, in the wall opposite the avenue, near the main entrance
        office = I.room("ticket office", 0, rect=(53.4, 14.12, 71.3, 17.4), h=3.0, floor_mat="carpet_grey", wall_mat="paint_white", lamps="always", windows=False, use="office")
        for k in range(8):
            u = 54.6 + 1.94 * k
            I.opening(self.hall, office, at=u, w=1.2, h=1.1, y=1.05, frame="steel_dark")
            for n in (1, -1):
                put(self.hall, "arena_glass", [(u - 0.6, 14.06, 1.3), (u + 0.6, 14.06, 1.3), (u + 0.6, 14.06, 2.15), (u - 0.6, 14.06, 2.15)], (0, n, 0))
            slab(self.hall, "arena_white", (u - 0.7, 13.72), (u + 0.7, 13.72), 1.0, 1.05, 0.34)
            I.put(office, "chair_task", u, 15.2, 0, tint=GREY)
            I.put(office, "computer_set", u, 14.5, 180, y=0.98, loose=True)
        slab(office, "laminate_white", (53.6, 14.2), (69.2, 14.2), 0.93, 0.98, 0.6)
        I.door(self.hall, office, at=70.5, leaf="door_wood", state="shut", style="flush")
        I.solid(self.hall, (53.4, 13.70, 69.4, 14.0), 0, 1.1)
        for u in (56, 61.4, 66.8):
            I.ceil_put(office, "troffer", u, 15.8)
        with I.on_wall(self.hall, self.wall_at(self.hall, (61, 14.0)), 61.4) as m:       # the board over them, and the word
            m.box("arena_black", -7.9, 2.45, 0, 7.9, 3.25, 0.08, "-z")
            for k in range(6):
                x = -7.7 + 2.6 * k
                m.quad("arena_screen_red" if k % 2 else "arena_screen", (x, 2.52, 0.085), (x + 2.4, 2.52, 0.085), (x + 2.4, 3.18, 0.085), (x, 3.18, 0.085))
            I._letters(m, "TICKETS", 0, 3.42, 0.0, 2.6, 0.34, 0.012, mat="arena_white")
        # the panelled wall with moving pictures beside the escalators
        with I.on_wall(self.hall, self.wall_at(self.hall, (49, 14.0)), 49.4) as m:
            for k in range(3):
                x = -2.3 + 1.6 * k
                m.box("arena_black", x - 0.05, 1.35, 0, x + 1.45, 3.65, 0.06, "-z")
                m.quad(("arena_screen", "arena_screen_pale", "arena_screen_red")[k], (x, 1.4, 0.065), (x + 1.4, 1.4, 0.065), (x + 1.4, 3.6, 0.065), (x, 3.6, 0.065))
        # washrooms: two at the west end, two at the east
        a = self.L0 + 0.06
        self.washroom("washroom west 1", 0, (a, 17.12, a + 5.2, 23.4), self.hall, a + 0.8, "front", "WOMEN", True)
        self.washroom("washroom west 2", 0, (a + 5.32, 17.12, a + 10.4, 23.4), self.hall, a + 6.1, "front", "MEN", False)
        e = self.E0 - 0.12
        self.washroom("washroom east 1", 0, (e - 6.6, 17.55, e, 22.2), self.hall_e, 18.4, "right", "WOMEN", True)
        self.washroom("washroom east 2", 0, (e - 6.6, 22.32, e, 27.0), self.hall_e, 23.2, "right", "MEN", False)
        # lamps, floor mats, plants, plaques
        for r, at in ((self.hall, [(u, v) for u in range(33, 71, 5) for v in (3.4, 7.4, 11.4)]), (self.hall_w, [(16.5, 13), (21, 11.5), (26.5, 6), (26.5, 11), (26.5, 20), (26.5, 25), (16, 23)]),
                      (self.hall_e, [(75, 9), (75, 14.5), (82, 16.4), (74.4, 20), (74.4, 25), (84.8, 21), (84.8, 26)])):
            for u, v in at:
                I.ceil_put(r, "downlight", u, v)
                I.light(r, u, v, 4.6, 1.6)
        for d in self.b.doors:
            if d.v < 25 and d.glazed:
                f = math.radians(d.facing)
                n = (-math.sin(f), math.cos(f))
                room = self.hall_w if d.u < 26 else self.hall_e if d.u > 77 else self.hall
                w = d.w / 2 + 0.1
                c = lambda s, t: (d.u + n[0] * s - n[1] * t, d.v + n[1] * s + n[0] * t, 0.012)
                put(room, "arena_rubber", [c(0.62, -w), c(0.62, w), c(2.4, w), c(2.4, -w)], (0, 0, 1))
        for u in (31.2, 36.6, 41.2, 47.6, 55.4, 62.4, 68.0):
            I.put(self.hall, "plant_snake" if int(u) % 2 else "plant_floor", u, self.sill(u) + 0.5, 180)
        for u in (34.4, 41.6, 57.2, 63.2):
            I.put(self.hall, "bench_wood", u + 1.6, self.sill(u + 1.6) + 1.1, 180, tint=TAN, loose=True)
        for r, u, v in ((self.hall, 47.6, 13.4), (self.hall_e, 73.0, 27.4), (self.hall_w, 28.9, 26.9)):
            I.put(r, "bin_recycling", u, v, 0 if r is not self.hall_w else 0)
        for k, v in enumerate((19.3, 21.6)):
            I.wall_put(self.hall_w, "picture_landscape", "right", v, tint=DARK)
        I.wall_put(self.hall_w, "picture_set", "right", 24.6, tint=RED)
        for u in (72.6,):
            I.ceil_put(self.hall_e, "exit_ceiling", 79.0, 17.0, 0)

    @staticmethod
    def behind_pane(w):
        """The line of the inner wall behind a pane: (a point, its direction)."""
        n = (math.sin(math.radians(w.facing)), -math.cos(math.radians(w.facing)))
        return ((w.u - n[0] * 0.35, w.v - n[1] * 0.35), (-n[1], n[0]))

    def lineof(self, k):
        return self.behind_pane(self.bays[k])

    def sill(self, u):
        """v of the lobby's front wall at u."""
        J = self.joint
        k = next((k for k in range(len(J) - 1) if J[k][0] <= u <= J[k + 1][0]), 0)
        return self.on(self.lineof(k + 1), 0, u)[1]

    def wall_at(self, r, p):
        from ._builder import seg_dist
        return min(range(len(r.ring)), key=lambda e: seg_dist(p, *r.edge(e)[:2]))

    def washroom(self, name, k, rect, hall, at, side, sign, women, floor=None):
        """A washroom with an anteroom: the door, a screen wall so that nobody looks in, basins, then the stalls. The door is in its wall
        `side`; for the turned ones of the concourse see ring_washroom()."""
        I = self.I
        r = I.room(name, k, rect=rect, h=2.7, floor_mat="arena_tile", wall_mat="tile_white", skirting=None, lamps="always", windows=False, use="washroom")
        u0, v0, u1, v1 = rect
        I.door(hall, r, at=at, w=0.95, leaf="door_wood", into=r)
        if side == "front":
            I.sign(hall, self.wall_at(hall, (at, v0)), at + 1.05, 1.55, 0.7, 0.2, sign)
            n = int((u1 - u0 - 0.2) / 0.92)
            for j in range(n):
                I.wall_put(r, "wc_stall_end" if j == 0 else "wc_stall", "back", u1 - 0.56 - 0.92 * j, tint=GREY)
            I.item(r, (u0 + 1.6, v0, 0, u0 + 1.7, v0 + 1.7, 2.1), "tile_white")
            I.wall_put(r, "basins_row", "right", v0 + 2.4)
            I.wall_put(r, "dispenser_towel", "right", v0 + 0.5)
            I.wall_put(r, "hand_dryer", "left", v0 + 3.0)
        else:
            I.sign(hall, self.wall_at(hall, (u1, at)), at + 1.05, 1.55, 0.7, 0.2, sign)
            n = int((v1 - v0 - 0.2) / 0.92)
            for j in range(n):
                I.wall_put(r, "wc_stall_end" if j == 0 else "wc_stall", "left", v1 - 0.56 - 0.92 * j, tint=GREY)
            I.item(r, (u1 - 1.7, v0 + 1.6, 0, u1, v0 + 1.7, 2.1), "tile_white")
            I.wall_put(r, "basins_row", "back", u0 + 3.4)
            I.wall_put(r, "dispenser_towel", "back", u0 + 5.2)
            I.wall_put(r, "hand_dryer", "back", u0 + 5.8)
        for t in (0.3, 0.7):
            I.ceil_put(r, "troffer", u0 + (u1 - u0) * (0.5 if side == "front" else t), v0 + (v1 - v0) * (t if side == "front" else 0.5))
        return r

    # ---- the concourse

    def concourse(self):
        I, B = self.I, self.B
        names = {"east": (0, 0), "north-east": (1, 3), "north": (4, 4), "north-west": (5, 7), "west": (8, 8), "south-west": (9, 11), "south": (12, 12), "south-east": (13, 15)}
        self.ring = {}
        for n, (a, z) in names.items():
            self.ring[n] = r = I.room(f"concourse {n}", 1, poly=B.band(a, z, IN, WIDE), y=UP, h=3.0, floor_mat="arena_floor", wall_mat="arena_block", ceil_mat="ceiling_white", skirting="steel_dark", lamps="always",
                                      windows=False, use="concourse")
            for i in range(a, z + 1):
                x0, x1 = B.span(i, 5.9)
                m = max(1, round((x1 - x0) / 4.6))
                for k in range(m):
                    x = x0 + (x1 - x0) * (k + 0.5) / m
                    I.ceil_put(r, "strip_light_long", *B.at(i, x, 5.9), B.look(i))
                    if k:                                    # a painted rib of the ceiling between two lamps
                        q = [B.at(i, x - (x1 - x0) / m / 2 + e, o) for e, o in ((-0.1, IN + 0.02), (0.1, IN + 0.02), (0.1, WIDE - 0.02), (-0.1, WIDE - 0.02))]
                        put(r, "arena_band", [(*p, UP + 2.995) for p in q], (0, 0, -1))
                # a red border in the floor, and a red band along the inner wall
                for o0, o1 in ((IN + 0.35, IN + 0.6), (WIDE - 0.6, WIDE - 0.35)):
                    q = [B.at(i, B.span(i, o)[e] + (0.3 if e == 0 else -0.3), o) for e, o in ((0, o0), (1, o0), (1, o1), (0, o1))]
                    put(r, "arena_floor_red", [(*p, UP + 0.006) for p in q], (0, 0, 1))
        order = list(names)
        for n, q in zip(order, order[1:] + order[:1]):
            I.opening(self.ring[n], self.ring[q], w=None, h=2.7, frame=None)
        self.facet = {i: self.ring[n] for n, (a, z) in names.items() for i in range(a, z + 1)}

    def ways(self, passages):
        """The mouths of the ways into the bowl, with their section numbers."""
        I, B = self.I, self.B
        for j, (r, i, x) in enumerate(passages):
            hall = self.facet[i]
            I.opening(hall, r, at=B.along(i, x, IN), w=1.7, h=2.3, y=UP, frame="arena_band")
            n = B.out(i)
            u, v = B.at(i, x, IN)
            with I.frame(hall, u, v, rot_of(n)) as m:
                m.box("arena_band", -0.5, 2.42, 0.001, 0.5, 2.9, 0.03, "-z")
                I._letters(m, str(j + 1), 0, 2.52, 0.03, 0.6, 0.27, 0.004, mat="arena_white")
        for k in range(24):                                  # between them: long pictures of plain colour, benches, drinking water
            r, i, x = passages[k]
            q, i2, x2 = passages[(k + 1) % 24]
            if i != i2 or x2 - x < 5:
                continue
            c, hall, turn = (x + x2) / 2, self.facet[i], B.look(i, False)
            u, v = B.at(i, c, IN)
            with I.frame(hall, u, v, rot_of(B.out(i))) as m:
                w = (x2 - x) / 2 - 1.4
                m.box("arena_ink", -w, 0.95, 0.001, w, 2.35, 0.03, "-z")
                for j, (a, z, c_) in enumerate(((0, 0.18, "arena_band"), (0.18, 0.24, "arena_white"), (0.24, 0.62, "steel_dark"), (0.62, 0.68, "arena_white"), (0.68, 1.0, "arena_band"))):
                    m.quad(c_, (-w + 2 * w * a + 0.03, 0.98, 0.032), (-w + 2 * w * z, 0.98, 0.032), (-w + 2 * w * z + (0.3 if j < 4 else -0.03), 2.32, 0.032), (-w + 2 * w * a + (0.3 if j else 0.03), 2.32, 0.032))

    def stand(self, name, i, x0, x1, kind):
        """A stand in the outer wall of the concourse: a wide mouth, a counter 0.85 m back, the kitchen behind it."""
        I, B, hall = self.I, self.B, self.facet[i]
        r = I.room(name, 1, poly=B.quad(i, x0, x1, WIDE + 0.12, ROOM), y=UP, h=2.9, floor_mat="tile_grey", wall_mat="tile_white", skirting=None, lamps="always", windows=False, use=kind)
        c, w = (x0 + x1) / 2, x1 - x0
        I.opening(hall, r, at=B.along(i, c, WIDE), w=w - 0.5, h=2.45, y=UP, frame="arena_band")
        out, into = B.look(i), B.look(i, False)            # out: towards the concourse
        at = lambda x, o: B.at(i, x, o)
        if kind == "shop":
            for k in range(int((w - 1.0) / 1.9)):
                I.put(r, "counter_shop" if k == 0 else "counter_plain", *at(x0 + 1.4 + 1.9 * k, 9.95), out, tint=TAN, loose=True)
            for k in range(int((w - 0.6) / 1.25)):
                I.put(r, "shelf_shop", *at(x0 + 0.9 + 1.25 * k, ROOM), out, loose=True)
            for k in range(3):
                I.put(r, "rack_clothes", *at(x0 + 1.6 + 2.4 * k, 11.3), out, loose=True)
        else:
            n = int((w - 0.5) / 1.2)
            for k in range(n):
                x = c + (k - (n - 1) / 2) * 1.2
                I.put(r, "counter_plain", *at(x, 9.95), out, tint=RED, tint2=WHITE, loose=True)
                if k % 3 == 1:
                    I.put(r, "till", *at(x, 9.95), out, y=1.0, loose=True)
                elif k % 3 == 2:
                    I.put(r, "condiments", *at(x, 9.85), out, y=1.0, loose=True)
            back = {"grill": ("fryer", "fryer", "range_restaurant", "fridge_drinks_double"), "pizza": ("oven_pizza", "fridge_drinks_double"), "sweet": ("freezer_chest", "fridge_drinks_double"),
                    "snack": ("fridge_drinks_double", "shelf_shop", "fridge_drinks_double")}[kind]
            x = x0 + 0.3
            while x < x1 - 1.0:
                for p in back:
                    b = I.kit.parts[p].box_
                    pw = b[1] - b[0]
                    if x + pw > x1 - 0.2:
                        x = x1
                        break
                    I.put(r, p, *at(x + pw / 2, ROOM + min(0.0, b[4]) - 0.02), out, loose=True)      # the parts for the floor have their middle at 0
                    x += pw + 0.12
            m = max(1, int(w / 3.2))
            for k in range(m):
                I.ceil_put(r, "menu_board", *at(c + (k - (m - 1) / 2) * 2.7, 10.6), out, drop=0.0)
        for k in range(max(1, round(w / 4))):
            I.ceil_put(r, "troffer", *at(x0 + w * (k + 0.5) / max(1, round(w / 4)), 11.2), out)
        word = {"grill": "GRILL", "pizza": "PIZZA", "sweet": "ICE CREAM", "snack": "POPCORN", "shop": "FAN SHOP"}[kind]
        u, v = B.at(i, c, WIDE)
        with I.frame(hall, u, v, B.look(i)) as m:
            m.box("arena_band", -w / 2 + 0.25, 2.5, 0.001, w / 2 - 0.25, 2.94, 0.06, "-z")
            I._letters(m, word, 0, 2.6, 0.06, min(w - 1.2, 0.27 * len(word)), 0.24, 0.004, mat="arena_white")
        return r

    def ring_washroom(self, name, i, x0, x1, sign, women):
        I, B, hall = self.I, self.B, self.facet[i]
        r = I.room(name, 1, poly=B.quad(i, x0, x1, WIDE + 0.12, ROOM), y=UP, h=2.7, floor_mat="arena_tile", wall_mat="tile_white", skirting=None, lamps="always", windows=False, use="washroom")
        out, into = B.look(i), B.look(i, False)
        at = lambda x, o: B.at(i, x, o)
        I.door(hall, r, at=B.along(i, x0 + 0.8, WIDE), w=0.95, leaf="door_wood", into=r)
        u, v = at(x0 + 1.75, WIDE)
        with I.frame(hall, u, v, out) as m:
            m.box("arena_band", -0.42, 1.5, 0.001, 0.42, 1.74, 0.02, "-z")
            I._letters(m, sign, 0, 1.55, 0.02, 0.62, 0.14, 0.003, mat="arena_white")
        n = int((x1 - x0 - 0.2) / 0.92)
        for k in range(n):
            men = not women and k >= n - 3
            I.put(r, "urinal" if men else "wc_stall_end" if k == 0 else "wc_stall", *at(x0 + 0.56 + 0.92 * k, ROOM), out, loose=True, **({} if men else dict(tint=GREY)))
        w = [at(x0 + 1.6, WIDE + 0.12), at(x0 + 1.7, WIDE + 0.12), at(x0 + 1.7, WIDE + 1.25), at(x0 + 1.6, WIDE + 1.25)]
        for a, b in zip(w, w[1:] + w[:1]):
            put(r, "tile_white", [(*a, UP), (*b, UP), (*b, UP + 2.1), (*a, UP + 2.1)], ((a[0] + b[0]) / 2 - sum(p[0] for p in w) / 4, (a[1] + b[1]) / 2 - sum(p[1] for p in w) / 4, 0))
        put(r, "steel_dark", [(*p, UP + 2.1) for p in w], (0, 0, 1))
        solid(I, w, UP, UP + 2.1)
        x = x0 + 2.95
        while x + 1.0 < x1:
            I.put(r, "basins_row", *at(x, WIDE + 0.13), into, loose=True)
            x += 2.3
        I.put(r, "hand_dryer", *at(x1 - 0.35, WIDE + 0.13), into, loose=True) if x - 1.3 < x1 - 0.7 else None
        for k in range(2):
            I.ceil_put(r, "troffer", *at(x0 + (x1 - x0) * (k + 0.5) / 2, 10.4), out)
        return r

    def stands(self):
        I, B = self.I, self.B
        self.stand("stand east", 0, -26.0, -16.4, "snack")
        self.ring_washroom("washroom ring 1", 0, -14.6, -7.6, "WOMEN", True)
        self.ring_washroom("washroom ring 2", 0, -7.4, -1.6, "MEN", False)
        self.stand("fan shop", 0, 0.2, 9.8, "shop")
        self.ring_washroom("washroom ring 3", 0, 11.6, 17.0, "ALL", True)
        self.stand("stand south-east", 15, *self.inset(15, 1.0), "pizza")
        self.stand("stand north 1", 4, -10.4, -1.2, "sweet")
        self.stand("stand north 2", 4, 1.2, 10.4, "snack")
        self.stand("stand west", 8, 14.6, 24.4, "grill")
        self.ring_washroom("washroom ring 4", 8, -2.6, 4.4, "WOMEN", True)
        self.ring_washroom("washroom ring 5", 8, 4.6, 10.4, "MEN", False)
        self.stand("stand west 2", 8, -14.6, -5.4, "snack")
        # guests' help and first aid: a counter in the north-east, a shut door in the south-west
        r = I.room("guest services", 1, poly=B.quad(1, *self.inset(1, 1.6), WIDE + 0.12, ROOM - 0.6), y=UP, h=2.9, floor_mat="carpet_grey", wall_mat="paint_white", lamps="always", windows=False, use="office")
        c = B.mid(1)
        I.opening(self.facet[1], r, at=B.along(1, c, WIDE), w=3.6, h=2.45, y=UP, frame="arena_band")
        for k in (-1, 0, 1):
            I.put(r, "counter_plain", *B.at(1, c + 1.2 * k, 9.95), B.look(1), tint=TAN, tint2=WHITE, loose=True)
        I.put(r, "till", *B.at(1, c + 0.3, 9.95), B.look(1), y=1.0, loose=True)
        I.ceil_put(r, "troffer", *B.at(1, c, 10.6), B.look(1))
        I.put(r, "cabinet_lateral", *B.at(1, c, ROOM - 0.85), B.look(1), loose=True)
        self.word(1, c, "HELP DESK")
        # shut doors along the outer wall: offices, stores, the kitchens' ways
        for i, x, sign in ((2, B.mid(2), None), (3, B.mid(3) - 1, None), (5, B.mid(5), None), (6, B.mid(6), None), (7, B.mid(7) + 1, None), (9, B.mid(9), "FIRST AID"), (0, 20.4, None), (0, 24.8, None), (8, -20.0, None), (8, 12.2, None), (12, 10.0, None)):
            r = self.facet[i]
            I.shut_door(r, self.wall_out(r, i), at=B.along(i, x, WIDE), w=0.95 if i % 4 else 0.9, leaf="door_wood", frame="steel_dark", style="flush")
            if sign:
                self.word(i, x, sign)
        # bins, fountains, plaques, exits
        for i, x in ((0, -15.5), (0, 10.7), (1, B.mid(1) - 3.3), (3, B.mid(3) + 3.2), (4, 0.0), (6, B.mid(6) + 3), (8, 13.5), (8, -4.0), (15, B.span(15, WIDE)[1] - 0.3)):
            if i == 15:
                continue
            I.put(self.facet[i], "bin_recycling", *B.at(i, x, WIDE - 0.32), B.look(i), loose=True)
        for i, x in ((0, 18.4), (8, -16.4), (2, B.mid(2) + 2.4), (6, B.mid(6) - 2.4)):
            I.put(self.facet[i], "fountain", *B.at(i, x, WIDE), B.look(i), loose=True)
        for i in (2, 3, 5, 6, 7):                            # the wall of the players of old: plain plaques
            for s in (-1, 1):
                for k in range(2):
                    x = B.mid(i) + s * (1.25 + 0.8 * k)
                    if (i, s) in ((2, 1), (6, -1), (3, 1), (6, 1)):
                        continue
                    with I.frame(self.facet[i], *B.at(i, x, WIDE), B.look(i)) as m:
                        m.box("oak_dark", -0.28, 1.25, 0.001, 0.28, 2.0, 0.025, "-z")
                        m.quad("brass", (-0.2, 1.33, 0.027), (0.2, 1.33, 0.027), (0.2, 1.55, 0.027), (-0.2, 1.55, 0.027))
                        m.quad("steel_dark", (-0.2, 1.6, 0.027), (0.2, 1.6, 0.027), (0.2, 1.93, 0.027), (-0.2, 1.93, 0.027))
        for i, x in ((0, -20), (0, 14), (4, 0), (8, 14), (8, -14), (2, B.mid(2)), (6, B.mid(6)), (12, -8), (14, B.mid(14))):
            I.ceil_put(self.facet[i], "exit_ceiling", *B.at(i, x, 6.6), B.look(i) + 90)

    def inset(self, i, d):
        a, z = self.B.span(i, WIDE)
        return a + d, z - d

    def wall_out(self, r, i):
        """The number of a concourse room's outer wall along facet i."""
        n = self.B.out(i)
        p = self.B.at(i, self.B.mid(i), WIDE)
        return min(range(len(r.ring)), key=lambda e: abs(sum((c[0] - p[0]) * n[0] + (c[1] - p[1]) * n[1] for c in r.edge(e)[:2])) + 40 * (1 + r.edge(e)[4][0] * n[0] + r.edge(e)[4][1] * n[1]))

    def word(self, i, x, text, y=2.5):
        u, v = self.B.at(i, x, WIDE)
        w = 0.17 * len(text)
        with self.I.frame(self.facet[i], u, v, self.B.look(i)) as m:
            m.box("arena_white", -w / 2 - 0.15, y, 0.001, w / 2 + 0.15, y + 0.3, 0.03, "-z")
            self.I._letters(m, text, 0, y + 0.07, 0.03, w, 0.16, 0.004, mat="arena_band")

    def boxes(self, boxes):
        """The doors of the ring of suites: open to the places for wheelchairs and to one suite, else shut."""
        I, B = self.I, self.B
        for k, (r, i, x, kind) in enumerate(boxes):
            if kind == "open":
                I.opening(self.facet[i], r, at=B.along(i, x, IN), w=2.0, h=2.3, frame="arena_band")
            else:
                I.door(self.facet[i], r, at=B.along(i, x, IN), w=0.9, leaf="door_wood", into=r, state="auto" if k == self.SHOWN else "shut", style="flush")

    SHOWN = 3                                                 # the suite one can look into: over the red line, on the east side

    # ---- behind the low windows of the west side

    def offices(self):
        """The arena's own offices along the side street, locked and seen through the glass only, and a small lobby behind the side doors. ESTIMATE."""
        I = self.I
        ws = sorted([w for w in self.b.windows if w.y0 < 1.2 and w.u < 6.5 and 55 < w.v < 119 and w.w > 2], key=lambda w: w.v)
        line = self.behind_pane(ws[-1])
        x = lambda v: self.on(line, 1, v)[0]
        strip = lambda name, lo, hi, a, b, h, **k: I.room(name, 0, poly=[(x(lo) + a, lo), (x(lo) + b, lo), (x(hi) + b, hi), (x(hi) + a, hi)], h=h, wall_mat="paint_white", **k)
        lobby = strip("side lobby", 45.6, 60.6, 0, 7.2, 3.9, floor_mat="arena_floor", lamps="always", use="lobby", skirting="steel_dark")
        for d in self.b.doors:
            if d.u < 6 and 45 < d.v < 54 and d.glazed:
                I.entry(lobby, d)
        for v in (48.6, 53.2, 57.8):
            I.ceil_put(lobby, "downlight", x(v) + 3.6, v)
            I.light(lobby, x(v) + 3.6, v, 3.6, 1.4)
        I.put(lobby, "bench_wood", x(56.6) + 0.6, 56.6, 90, tint=TAN, loose=True)
        I.put(lobby, "plant_palm", x(46.4) + 0.8, 46.4)
        I.wall_put(lobby, "picture_landscape", "right", 53.2, tint=RED)
        way = strip("office corridor", 60.8, 119.0, 5.4, 7.2, 2.9, floor_mat="carpet_grey", lamps="always", use="corridor")
        I.door(lobby, way, leaf="door_wood", state="shut", style="flush")         # locked: nobody of the public goes in
        for v in range(64, 118, 6):
            I.ceil_put(way, "downlight", x(v) + 6.3, v)
            I.light(way, x(v) + 6.3, v, 2.7, 1.0)
        for k, (lo, hi) in enumerate(((60.8, 69.7), (69.9, 78.4), (78.6, 87.1), (87.3, 97.8), (98.0, 109.0), (109.2, 119.0))):
            r = strip(f"arena office {k + 1}", lo, hi, 0, 5.2, 3.7, floor_mat="carpet_grey", lamps="evening", use="office")
            I.door(r, way, at=lo + 1.3, leaf="door_wood", state="shut", style="flush")
            for q in range(2):
                v = lo + (hi - lo) * (0.36 + 0.42 * q)
                u = x(v) + 2.0
                I.put(r, "desk_office", u, v, 90)
                I.put(r, "computer_set", u, v, 90, y=0.74, loose=True)
                I.put(r, "chair_task", u + 0.8, v, 90, tint=(GREY, RED)[k % 2])
                I.ceil_put(r, "troffer", x(v) + 2.6, v)
            I.wall_put(r, "picture_landscape", "right", (lo + hi) / 2 + 0.6, tint=(RED, DARK, WHITE)[k % 3])
            I.put(r, "plant_palm", x(hi) + 0.7, hi - 0.7)

    # ---- the landings over the two halls, and over the lobby

    def landings(self):
        I, B = self.I, self.B
        look = dict(y=UP, h=3.08, floor_mat="arena_floor", wall_mat="arena_white", skirting="steel_dark", lamps="always", use="concourse")
        g = WIDE + 0.12
        lo, hi = B.span(14, g)
        e_av, e_side = self.east
        self.up_e = I.room("landing east", 1, poly=[B.at(14, lo + 0.2, g), (73.9, 23.6), (73.9, 13.2), (77.35, 11.0), self.on(e_av, 0, 77.9), cross_at(*e_side, *e_av), self.on(e_side, 1, 24.4), (86.3, 30.0), B.at(14, hi - 0.2, g)], **look)
        I.opening(self.up_e, self.facet[14], at=B.along(14, (lo + hi) / 2, g), w=7.4, h=2.7, frame="arena_rail")
        lo, hi = B.span(10, g)
        w_side, w_av = self.west
        self.up_w = I.room("landing west", 1, poly=[B.at(10, lo + 0.2, g), (13.1, 28.0), self.on(w_side, 1, 19.6), cross_at(*w_side, *w_av), self.on(w_av, 0, 23.1), (26.6, 7.6), (26.6, 19.0), B.at(10, hi - 0.2, g)], **look)
        I.opening(self.up_w, self.facet[10], at=B.along(10, (lo + hi) / 2, g), w=7.4, h=2.7, frame="arena_rail")
        # over the lobby: the head of the escalators
        x = lambda u: (u - B.c[0] - B.ey[0] * -(B.far[12] + g)) / B.ex[0]
        self.up_m = I.room("escalator landing", 1, poly=[(37.0, 7.0), (44.62, 7.0), B.at(12, x(44.62), g), B.at(12, x(37.0), g)], windows=False, **look)
        I.opening(self.up_m, self.facet[12], w=7.0, h=2.7, frame="arena_rail")
        for r, at in ((self.up_e, [(76, 16), (81, 16), (84.6, 22), (84, 29), (79, 30)]), (self.up_w, [(15, 15), (21, 12), (25, 12), (22, 20), (16, 22), (17, 26)]), (self.up_m, [(37.6, 11), (37.6, 15), (43.6, 11), (43.6, 15), (40, 17)])):
            for u, v in at:
                I.ceil_put(r, "downlight", u, v)
                I.light(r, u, v, 2.9, 1.3)
        # the room for clubs behind the bow's high windows is let for parties: shut
        I.shut_door(self.up_m, "left", at=9.6, w=1.7, h=2.1, leaf="door_wood", frame="arena_panel", style="glass", glazed=0.6)
        for v in (12.4, 14.0):
            I.wall_put(self.up_m, "picture_landscape", "left", v, tint=DARK)
        I.put(self.up_e, "bench_wood", 85.3, 21.6, 90 + 180, tint=TAN, loose=True)
        I.put(self.up_w, "bench_wood", 22.6, 9.9, 180 + 26, tint=TAN, loose=True)
        I.put(self.up_w, "plant_palm", 25.8, 8.6)
        I.put(self.up_e, "plant_palm", 75.0, 13.6)

    def stairs(self):
        I = self.I
        I.stair(self.hall_e, self.up_e, (76.2, 18.0, 79.4, 26.4), up="back", mat="arena_aisle", rail="glass", side="steel_dark")
        I.stair(self.hall_w, self.up_w, (16.4, 15.4, 24.8, 18.6), up="left", mat="arena_aisle", rail="glass", side="steel_dark")
        for k, u in enumerate((38.2, 40.4)):                 # two escalators, standing still for whoever would rather walk
            q = (u, 7.4, u + 1.25, 15.8)
            I.stair(self.hall, self.up_m, q, up="back", mat="arena_step", rail="glass", side="stainless")
            for s in (0, 1):
                x = u - 0.04 if s == 0 else u + 1.29
                self.hall.trim.rod("rubber_black", (x, 1.02, -7.2), (x, UP + 1.05, -15.8), 0.045, 5, True)
        I.lift((44.76, 14.3, 46.7, 16.3), [(0, self.hall, "right"), (1, self.up_m, "right")], name="A")
        # a hole over the glass of the main entrance, two storeys high
        I.void(self.hall_e, self.up_e, (81.0, 17.6, 85.4, 26.4), rail="glass")

    # ---- the hall at the height of the ice

    def below(self):
        I, B = self.I, self.B
        lo14, hi14 = B.span(14, 0.12)
        a, b_ = B.at(14, lo14 + 0.1, 0.12), B.at(14, hi14, 0.12)
        c = B.at(15, B.span(15, 0.12)[0] + 5.0, 0.12)
        r = self.low = I.room("ice level hall", -1, poly=[(81.2, 18.2), (84.6, 18.2), (84.6, 28.4), (84.6, 43.6), (c[0] + 0.4, 43.6), c, b_, a, (a[0] + 0.6, 28.4), (81.2, 28.4)], y=ICE, h=3.6, floor_mat="concrete_polished", wall_mat="arena_block",
                              skirting="steel_dark", lamps="always", windows=False, use="corridor")
        I.stair(r, self.hall_e, (81.5, 18.5, 84.2, 25.9), up="front", mat="arena_aisle", rail="steel", side="steel_dark")
        I.opening(self.bowl.r, r, at=B.along(14, B.mid(14), 0), w=2.6, h=2.3, frame="steel_dark")
        self.washroom_low("washroom low 1", (84.72, 29.0, 88.4, 34.0), 29.9, "WOMEN")
        self.washroom_low("washroom low 2", (84.72, 34.12, 88.0, 39.2), 35.0, "MEN")
        for w, at in (("back", None), ("front", 72.0)):
            I.shut_door(r, w, at=at, w=1.8 if w == "back" else 0.95, h=2.1, leaf="door_steel", frame="steel_dark", style="flush")
        for u, v in ((72, 31.4), (77, 31.4), (82, 31.4), (78, 36.5), (82.4, 36.5), (81, 41.5), (82.8, 26.9)):
            I.ceil_put(r, "strip_light_long", u, v)
        I.put(r, "bench_wood", 80.4, 43.2, 0, tint=TAN, loose=True)
        with I.on_wall(r, self.wall_at(r, (76, 28.4)), 76) as m:
            m.box("arena_band", -4.0, 1.0, 0.001, 4.0, 1.5, 0.004, "-z")
            m.box("steel_dark", -4.0, 1.5, 0.001, 4.0, 1.6, 0.004, "-z")

    def washroom_low(self, name, rect, at, sign):
        I = self.I
        r = I.room(name, -1, rect=rect, y=ICE, h=2.7, floor_mat="arena_tile", wall_mat="tile_white", skirting=None, lamps="always", windows=False, use="washroom")
        u0, v0, u1, v1 = rect
        I.door(self.low, r, at=at, w=0.95, leaf="door_wood", into=r)
        I.sign(self.low, self.wall_at(self.low, (84.6, at)), at + 1.05, 1.55, 0.7, 0.2, sign)
        for k in range(3):
            I.wall_put(r, "wc_stall_end" if k == 0 else "wc_stall", "right", v0 + 1.4 + 0.92 * k, tint=GREY)
        I.wall_put(r, "basins_row", "back", u0 + 1.1)
        I.ceil_put(r, "troffer", (u0 + u1) / 2, (v0 + v1) / 2)
