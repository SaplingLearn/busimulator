"""The concourse round the top of the arena's bowl: its ceiling, the red wall of the suites with the ways in between black curtains, the food
counters, washrooms and the walls with pictures opposite; and the offices along the side street. Places: _arena_plan.py; what is READ and what
ESTIMATE: refs/survey/arena-inside.md."""
import math

from ._arena_bowl import BACK, put, slab, solid
from ._arena_kit import DARK, RED, WHITE
from ._arena_lobby import Lobby
from ._arena_plan import UP
from ._builder import rot_of

IN, WIDE, ROOM = 3.12, 8.57, 12.3                          # the concourse lies between IN and WIDE outside the last row, its stands reach to ROOM
HIGH = 3.5
TAN, GREY = "#8a5a36", "#5a5e66"
SECTIONS = (105, 104, 103, 102, 101, 120, 119, 118, 117, 116, 115, 114, 113, 112, 111, 110, 109, 108, 107, 106)      # counter-clockwise, from the first aisle of facet 0 on


class Halls:
    def __init__(self, I, b, B, bowl):
        self.I, self.b, self.B, self.bowl = I, b, B, bowl
        self.concourse()
        self.lobby = Lobby(I, b, B, bowl, self.facet)
        self.offices()

    def concourse(self):
        I, B = self.I, self.B
        names = {"east": (0, 0), "north-east": (1, 3), "north": (4, 4), "north-west": (5, 7), "west": (8, 8), "south-west": (9, 11), "south": (12, 12), "south-east": (13, 15)}
        self.ring = {}
        strip = lambda r, mat, i, o0, o1, y, up, x0=None, x1=None: put(r, mat, [(*B.at(i, B.span(i, o)[e] if x is None else x, o), y) for e, o, x in ((0, o0, x0), (1, o0, x1), (1, o1, x1), (0, o1, x0))], (0, 0, up))
        self.strip = strip
        for n, (a, z) in names.items():
            self.ring[n] = r = I.room(f"concourse {n}", 1, poly=B.band(a, z, IN, WIDE), y=UP, h=HIGH, floor_mat="arena_floor", wall_mat="arena_white", ceil_mat="ceiling_white", skirting="steel_dark", lamps="always",
                                      windows=False, use="concourse")
            for i in range(a, z + 1):
                x0, x1 = B.span(i, 5.9)
                # grey metal hangs lower along the inner side, in long panels; lamps in it and along its edge
                strip(r, "arena_metal", i, IN + 0.02, 6.5, UP + 3.08, -1)
                for o in (4.2, 5.35):
                    strip(r, "arena_joint2", i, o, o + 0.03, UP + 3.075, -1)
                p, q = B.at(i, B.span(i, 6.5)[0], 6.5), B.at(i, B.span(i, 6.5)[1], 6.5)
                put(r, "arena_metal", [(*p, UP + 3.08), (*q, UP + 3.08), (*q, UP + HIGH), (*p, UP + HIGH)], (*B.out(i), 0))
                m = max(1, round((x1 - x0) / 4.6))
                for k in range(m):
                    x = x0 + (x1 - x0) * (k + 0.5) / m
                    c = [B.at(i, x + e, o) for e, o in ((-1.1, 5.75), (1.1, 5.75), (1.1, 5.9), (-1.1, 5.9))]
                    put(r, "arena_lamp", [(*p_, UP + 3.07) for p_ in c], (0, 0, -1))
                    I.light(r, *B.at(i, x, 5.9), 2.9, 1.5)
                    I.ceil_put(r, "downlight", *B.at(i, x, 7.6))
                    if m > 3 and k % 2:
                        I.light(r, *B.at(i, x, 7.6), 3.2, 0.8)
                strip(r, "arena_grey", i, IN + 0.02, IN + 0.95, UP + 0.004, 1)          # dark terrazzo along the wall of the suites
        order = list(names)
        for n, q in zip(order, order[1:] + order[:1]):
            I.opening(self.ring[n], self.ring[q], w=None, h=HIGH - 0.02, frame=None)
        self.facet = {i: self.ring[n] for n, (a, z) in names.items() for i in range(a, z + 1)}

    # ---- the inner side: ways in, suites

    def ways(self, passages):
        """The mouths of the ways into the bowl between black curtains, a red strip before each, its sections on a round sign over it."""
        I, B = self.I, self.B
        marks = [(i, x) for i, x in B.aisles() if i % 4 != 2]
        self.holes = {i: [] for i in range(16)}              # facet: what is open in its inner wall, [(from, to, how high)]
        for r, i, x in passages:
            hall = self.facet[i]
            I.opening(hall, r, at=B.along(i, x, IN), w=1.7, h=2.5, y=UP, frame="arena_rail")
            self.holes[i].append((x - 0.85, x + 0.85, 2.5))
            self.strip(hall, "arena_floor_red", i, IN + 0.05, IN + 3.0, UP + 0.008, 1, x - 0.8, x + 0.8)
            for s in (-1, 1):
                self.drape(i, x + s * 0.72, 0.42, 0.0, 2.62)
            n = sum(1 for m in marks if m < (i, x))
            two = (SECTIONS[n], SECTIONS[(n + 1) % 20]) if (i, x) in marks else (SECTIONS[n % 20],)
            with I.frame(hall, *B.at(i, x, IN + 0.24), B.look(i, False)) as m:
                y, ra = 2.72, 0.33
                c = [(ra * math.cos(math.pi * k / 6), y + ra * math.sin(math.pi * k / 6)) for k in range(12)]
                for mat, f, z in (("arena_red", 1.0, 0.0), ("arena_white", 0.86, 0.006)):
                    for k in range(1, 11, 2):
                        w = [c[0], c[k], c[k + 1], c[min(k + 2, 11)]]
                        m.quad(mat, *[(x_ * f, y + (y_ - y) * f, z) for x_, y_ in w])
                        if z == 0:
                            m.quad("arena_red", *[(x_, y_, -0.03) for x_, y_ in w[::-1]])
                for k, no in enumerate(two):
                    I._letters(m, str(no), 0, y + (0.03 if len(two) == 2 and k == 0 else -0.2 if len(two) == 2 else -0.09), 0.008, 0.34, 0.15, 0.003, mat="arena_red")

    def drape(self, i, x, w, y0, y1, o=IN + 0.03):
        """A black curtain on the inner wall of facet i, in four folds."""
        B, r = self.B, self.facet[i]
        n, out = 4, B.out(i)
        for k in range(n):
            a, z = x - w / 2 + w * k / n, x - w / 2 + w * (k + 1) / n
            oa, oz = (o, o + 0.1) if k % 2 else (o + 0.1, o)
            p, q = B.at(i, a, oa), B.at(i, z, oz)
            put(r, "arena_drape", [(*p, UP + y0), (*q, UP + y0), (*q, UP + y1), (*p, UP + y1)], (*out, 0))

    def boxes(self, boxes):
        """The doors of the ring of suites, and the wide openings where wheelchairs stand and one looks straight on to the ice."""
        I, B = self.I, self.B
        shown = 0
        for r, i, x, kind, x0, x1 in boxes:
            hall = self.facet[i]
            if kind == "open":
                w = min(x1 - x0 - 0.3, 5.2)
                I.opening(hall, r, at=B.along(i, (x0 + x1) / 2, IN), w=w, h=2.62, frame="arena_rail")
                self.holes[i].append(((x0 + x1 - w) / 2, (x0 + x1 + w) / 2, 2.62))
                for e in (x0 + 0.25, x1 - 0.25):
                    self.drape(i, e, 0.5, 0.0, 2.62)
            elif kind == "lounge":                             # one with a dark front of wood and glass
                c = (x0 + x1) / 2
                w = (x1 - x0) / 2 - 0.9
                for s in (-1, 1):
                    I.opening(hall, r, at=B.along(i, c + s * (0.62 + w / 2), IN), w=w, h=1.4, y=UP + 1.12, frame="arena_umber")
                    a, z = sorted((c + s * 0.62, c + s * (0.62 + w)))
                    self.holes[i].append((a, z, 2.52))
                    for d in (1, -1):
                        n = B.out(i)
                        put(hall, "arena_glass", [(*B.at(i, a, IN - 0.05), UP + 1.12), (*B.at(i, z, IN - 0.05), UP + 1.12), (*B.at(i, z, IN - 0.05), UP + 2.1), (*B.at(i, a, IN - 0.05), UP + 2.1)], (n[0] * d, n[1] * d, 0))
                    slab(hall, "arena_umber", B.at(i, a, IN + 0.01), B.at(i, z, IN + 0.01), UP + 0.78, UP + 1.1, -0.05)
                    slab(hall, "arena_ink", B.at(i, a, IN + 0.0), B.at(i, z, IN + 0.0), UP + 1.1, UP + 1.14, -0.24)
                    solid(I, [B.at(i, a, IN), B.at(i, z, IN), B.at(i, z, IN + 0.24), B.at(i, a, IN + 0.24)], UP, UP + 1.14)
                    for k in range(3):
                        x_ = a + (z - a) * k / 2
                        slab(hall, "arena_umber", B.at(i, x_ - 0.09, IN + 0.01), B.at(i, x_ + 0.09, IN + 0.01), UP + 0.78, UP + 3.05, -0.12)
                I.door(hall, r, at=B.along(i, c, IN), w=0.95, h=2.3, leaf="arena_umber", glazed=0.9, frame="arena_umber", into=r)
                self.holes[i].append((c - 0.5, c + 0.5, 2.3))
            else:
                show = kind == "suite" and i == 0 and abs((x0 + x1) / 2) > 8 and not shown
                shown += show
                for at in ((x,) if kind != "large" else (x0 + 1.0, x1 - 1.0)):
                    I.door(hall, r, at=B.along(i, at, IN), w=0.92, leaf="arena_maple", frame="arena_rail", into=r, state="auto" if show or kind == "large" else "shut", style="flush")
                    self.holes[i].append((at - 0.56, at + 0.56, 2.12))
                    with I.frame(hall, *B.at(i, at + 0.85, IN), rot_of(B.out(i))) as m:
                        m.box("arena_ink", -0.09, 1.5, 0.026, 0.09, 1.68, 0.035, "-z"), m.box("arena_white", -0.08, 1.74, 0.026, 0.08, 1.84, 0.035, "-z")
        for i in range(16):
            self.red_wall(i)

    def red_wall(self, i):
        """Dark grey blocks below, red above to 2.55 m, a grey rail, and over it a black curtain that keeps the light out of the bowl."""
        B, r = self.B, self.facet[i]
        lo, hi = B.span(i, IN)
        n = B.out(i)
        o = IN + 0.02
        sheet = lambda mat, a, z, y0, y1: put(r, mat, [(*B.at(i, a, o), UP + y0), (*B.at(i, z, o), UP + y0), (*B.at(i, z, o), UP + y1), (*B.at(i, a, o), UP + y1)], (*n, 0)) if z - a > 0.02 and y1 - y0 > 0.02 else None
        at = lo + 0.01
        for a, z, h in sorted(self.holes[i]) + [(hi - 0.01, hi, 0)]:
            sheet("arena_greyblock", at, a, 0.02, 0.86)
            sheet("arena_red", at, a, 0.86, 2.55)
            if z < hi:
                sheet("arena_red", a, z, h + 0.09, 2.55)
            at = max(at, z)
        k = max(1, round((hi - lo) / 2.6))
        for j in range(k):
            sheet("arena_drape", lo + (hi - lo) * j / k, lo + (hi - lo) * (j + 1) / k, 2.62, 3.08)
        p, q = B.at(i, lo, o), B.at(i, hi, o)
        slab(r, "arena_rail", p, q, UP + 2.55, UP + 2.62, -0.05)

    # ---- the outer side

    def stand(self, name, i, x0, x1, kind):
        """A stand in the outer wall of the concourse: a long counter flush with the wall, screens with the bill of fare over it, the kitchen behind."""
        I, B, hall = self.I, self.B, self.facet[i]
        r = I.room(name, 1, poly=B.quad(i, x0, x1, WIDE + 0.12, ROOM), y=UP, h=3.0, floor_mat="tile_grey", wall_mat="arena_band" if kind in ("grill", "pizza", "sweet") else "tile_white", skirting=None, lamps="always", windows=False, use=kind)
        c, w = (x0 + x1) / 2, x1 - x0
        dark = kind in ("snack", "shop")
        I.opening(hall, r, at=B.along(i, c, WIDE), w=w - 0.3, h=2.6, y=UP, frame="arena_grey" if dark else "arena_red")
        out = B.look(i)
        at = lambda x, o: B.at(i, x, o)
        # the counter: one long body with a pale top; the hatch for the staff is at its end
        a, z = x0 + 0.16, x1 - 1.0
        body = [at(a, WIDE - 0.02), at(z, WIDE - 0.02), at(z, WIDE + 0.62), at(a, WIDE + 0.62)]
        mat = "steel_dark" if dark else "arena_white"
        slab(r, mat, at(a, WIDE + 0.03), at(z, WIDE + 0.03), UP + 0.1, UP + 0.98, 0.55 if self.left(at(a, 0), at(z, 0), at(a, 1)) else -0.55)
        slab(r, "arena_ink", at(a, WIDE + 0.08), at(z, WIDE + 0.08), UP, UP + 0.1, 0.5 if self.left(at(a, 0), at(z, 0), at(a, 1)) else -0.5)
        slab(r, "laminate_white", at(a, WIDE - 0.03), at(z, WIDE - 0.03), UP + 0.98, UP + 1.03, 0.68 if self.left(at(a, 0), at(z, 0), at(a, 1)) else -0.68)
        solid(I, body, UP, UP + 1.05)
        n = max(2, round((z - a) / 1.9))
        for k in range(n):
            x = a + (z - a) * (k + 0.5) / n
            I.put(r, "till", *at(x, WIDE + 0.3), B.look(i, False), y=1.03, loose=True)
            if k % 2 and kind != "shop":
                I.put(r, "condiments", *at(x + 0.6, WIDE + 0.2), out, y=1.03, loose=True)
        if kind == "shop":
            for k in range(int((w - 0.6) / 1.25)):
                I.put(r, "shelf_shop", *at(x0 + 0.9 + 1.25 * k, ROOM), out, loose=True)
            for k in range(max(1, int((w - 1.4) / 2.3))):
                I.put(r, "rack_clothes", *at(x0 + 1.4 + 2.3 * k, 11.1), out, loose=True)
        else:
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
                I.ceil_put(r, "menu_board", *at(c + (k - (m - 1) / 2) * 2.7, 10.2), out, drop=0.0)
        for k in range(max(1, round(w / 4))):
            I.ceil_put(r, "troffer", *at(x0 + w * (k + 0.5) / max(1, round(w / 4)), 11.2), out)
        word = {"grill": "GRILL", "pizza": "PIZZA", "sweet": "ICE CREAM", "snack": "SNACKS", "shop": "FAN SHOP"}[kind]
        with I.frame(hall, *at(c, WIDE), out) as m:
            m.box("steel_dark" if dark else "arena_grey", -w / 2, 2.66, 0.001, w / 2, 3.45, 0.05, "-z")
            half = min(w / 2 - 0.4, 0.2 * len(word) + 0.35)
            m.box({"sweet": "arena_blue", "snack": "arena_ink", "pizza": "exit_board" if False else "arena_ink"}.get(kind, "arena_red"), -half, 2.78, 0.05, half, 3.36, 0.11, "-z")
            I._letters(m, word, 0, 2.9, 0.11, half * 2 - 0.4, 0.34, 0.004, mat="arena_white")
        return r

    @staticmethod
    def left(p, q, o):
        return (q[0] - p[0]) * (o[1] - p[1]) - (q[1] - p[1]) * (o[0] - p[0]) > 0

    def sauces(self, i, x0, x1, dark=False):
        """A shelf along the wall with sauces, cups and napkins, white tiles over it."""
        I, B, r = self.I, self.B, self.facet[i]
        with I.frame(r, *B.at(i, (x0 + x1) / 2, WIDE), B.look(i)) as m:
            w = (x1 - x0) / 2
            m.box("tile_white", -w, 1.0, 0.001, w, 2.6, 0.02, "-z")
            m.box("steel_dark" if dark else "arena_grey", -w - 0.2, 2.6, 0.001, w + 0.2, 3.45, 0.05, "-z")
            m.box("laminate_grey", -w, 0.1, 0.001, w, 0.92, 0.42, "-z"), m.box("laminate_white", -w, 0.92, 0.001, w, 0.96, 0.46, "-z")
            for k in range(round(w / 0.45) * 2):
                x = -w + 0.45 * k
                m.quad("steel_dark", (x, 0.12, 0.422), (x + 0.012, 0.12, 0.422), (x + 0.012, 0.9, 0.422), (x, 0.9, 0.422))
            for k, c in enumerate(("arena_red", "arena_nose", "arena_blue", "arena_red")):
                x = -0.3 + 0.2 * k
                m.box(c, x - 0.05, 0.96, 0.12, x + 0.05, 1.2, 0.22, "-y")
            r_, c = 0.42, []
            c = [(r_ * math.cos(math.pi * k / 6), 1.85 + r_ * math.sin(math.pi * k / 6)) for k in range(12)]
            for k in range(1, 11, 2):
                m.quad("arena_red", *[(*q, 0.024) for q in (c[0], c[k], c[k + 1], c[min(k + 2, 11)])])
        solid(I, [B.at(i, x0, WIDE - 0.46), B.at(i, x1, WIDE - 0.46), B.at(i, x1, WIDE), B.at(i, x0, WIDE)], UP, UP + 1.0)
        I.put(r, "bin_recycling", *B.at(i, x0 - 0.5, WIDE - 0.32), B.look(i), loose=True)

    def ring_washroom(self, name, i, x0, x1, sign, women):
        """Its way in has no door: one goes round a screen wall."""
        I, B, hall = self.I, self.B, self.facet[i]
        r = I.room(name, 1, poly=B.quad(i, x0, x1, WIDE + 0.12, ROOM), y=UP, h=2.7, floor_mat="arena_tile", wall_mat="tile_white", skirting=None, lamps="always", windows=False, use="washroom")
        out, into = B.look(i), B.look(i, False)
        at = lambda x, o: B.at(i, x, o)
        I.opening(hall, r, at=B.along(i, x0 + 0.85, WIDE), w=1.3, h=2.3, frame="arena_white")
        with I.frame(hall, *at(x0 + 2.0, WIDE), out) as m:
            m.box("arena_ink", -0.36, 1.42, 0.001, 0.36, 1.68, 0.02, "-z")
            I._letters(m, sign, 0, 1.48, 0.02, 0.56, 0.13, 0.003, mat="arena_white")
        n = int((x1 - x0 - 0.2) / 0.92)
        for k in range(n):
            men = not women and k >= n - 3
            I.put(r, "urinal" if men else "wc_stall_end" if k == 0 else "wc_stall", *at(x0 + 0.56 + 0.92 * k, ROOM), out, loose=True, **({} if men else dict(tint=GREY)))
        w = [at(x0 + 1.62, WIDE + 0.12), at(x0 + 1.72, WIDE + 0.12), at(x0 + 1.72, WIDE + 1.35), at(x0 + 1.62, WIDE + 1.35)]
        for a, b in zip(w, w[1:] + w[:1]):
            put(r, "tile_white", [(*a, UP), (*b, UP), (*b, UP + 2.1), (*a, UP + 2.1)], ((a[0] + b[0]) / 2 - sum(p[0] for p in w) / 4, (a[1] + b[1]) / 2 - sum(p[1] for p in w) / 4, 0))
        put(r, "steel_dark", [(*p, UP + 2.1) for p in w], (0, 0, 1))
        solid(I, w, UP, UP + 2.1)
        x = x0 + 2.95
        while x + 1.0 < x1:
            I.put(r, "basins_row", *at(x, WIDE + 0.13), into, loose=True)
            x += 2.3
        for k in range(2):
            I.ceil_put(r, "troffer", *at(x0 + (x1 - x0) * (k + 0.5) / 2, 10.4), out)
        return r

    def cart(self, i, x, word=None):
        """Something that stands before the wall and sells: a cooler with drinks, a black desk before it."""
        I, B, r = self.I, self.B, self.facet[i]
        I.put(r, "fridge_drinks_double", *B.at(i, x, WIDE - 0.02), B.look(i), loose=True)
        with I.frame(r, *B.at(i, x + 0.2, WIDE - 1.55), B.look(i)) as m:
            m.box("arena_ink", -0.9, 0, -0.2, 0.9, 1.08, 0.2, "-y"), m.quad("arena_nose", (-0.85, 0.3, 0.202), (0.85, 0.3, 0.202), (0.85, 0.34, 0.202), (-0.85, 0.34, 0.202))
        solid(I, [B.at(i, x + 1.1, WIDE - 1.76), B.at(i, x + 1.1, WIDE - 1.34), B.at(i, x - 0.7, WIDE - 1.34), B.at(i, x - 0.7, WIDE - 1.76)], UP, UP + 1.1)

    def lightboxes(self, i, x0, n):
        """Framed boxes with light in them, plain in colour: posters of nothing."""
        for k in range(n):
            with self.I.frame(self.facet[i], *self.B.at(i, x0 + 1.75 * k, WIDE), self.B.look(i)) as m:
                m.box("stainless", -0.68, 1.15, 0.001, 0.68, 2.1, 0.05, "-z")
                m.quad(("arena_screen_red", "arena_screen_pale", "arena_screen")[k % 3], (-0.62, 1.21, 0.052), (0.62, 1.21, 0.052), (0.62, 2.04, 0.052), (-0.62, 2.04, 0.052))
                m.quad("arena_white", (-0.4, 1.5, 0.054), (0.4, 1.5, 0.054), (0.4, 1.58, 0.054), (-0.4, 1.58, 0.054))

    def wall_of_players(self, i, x0, x1, shirts):
        """A long row of framed pictures, or of framed shirts in two colours, without names or numbers."""
        I, B = self.I, self.B
        with I.frame(self.facet[i], *B.at(i, (x0 + x1) / 2, WIDE), B.look(i)) as m:
            w = (x1 - x0) / 2
            step = 0.86 if shirts else 0.52
            for k in range(int(2 * w / step)):
                x = -w + step * (k + 0.5)
                for y in (0.95, 1.95) if shirts else (1.15, 1.75):
                    a, h = (0.38, 0.9) if shirts else (0.2, 0.5)
                    m.box("arena_ink", x - a, y, 0.001, x + a, y + h, 0.03, "-z")
                    c = ("arena_red", "arena_blue", "arena_white", "arena_nose", "arena_grey")[(k * 3 + int(y * 2)) % 5]
                    if shirts:
                        m.quad(c, (x - 0.2, y + 0.1, 0.032), (x + 0.2, y + 0.1, 0.032), (x + 0.2, y + 0.8, 0.032), (x - 0.2, y + 0.8, 0.032))
                        m.quad(c, (x - 0.33, y + 0.42, 0.032), (x - 0.2, y + 0.36, 0.032), (x - 0.2, y + 0.8, 0.032), (x - 0.24, y + 0.78, 0.032))
                        m.quad(c, (x + 0.2, y + 0.36, 0.032), (x + 0.33, y + 0.42, 0.032), (x + 0.24, y + 0.78, 0.032), (x + 0.2, y + 0.8, 0.032))
                    else:
                        m.quad("arena_white" if k % 3 else "arena_red", (x - 0.17, y + 0.03, 0.032), (x + 0.17, y + 0.03, 0.032), (x + 0.17, y + 0.47, 0.032), (x - 0.17, y + 0.47, 0.032))
                        m.quad("steel_dark", (x - 0.08, y + 0.08, 0.034), (x + 0.08, y + 0.08, 0.034), (x + 0.05, y + 0.38, 0.034), (x - 0.05, y + 0.38, 0.034))

    def case(self, i, x):
        """A tall glass case of pale wood with cups and old things, a light in it."""
        I, B, r = self.I, self.B, self.facet[i]
        with I.frame(r, *B.at(i, x, WIDE), B.look(i)) as m:
            m.box("arena_maple", -1.3, 0, 0.001, 1.3, 0.8, 0.5, "-z"), m.box("arena_maple", -1.3, 2.3, 0.001, 1.3, 2.75, 0.5, "-z")
            for a in (-1.3, -0.04, 1.22):
                m.box("arena_maple", a, 0.8, 0.001, a + 0.08, 2.3, 0.5, "-z")
            m.quad("arena_screen_pale", (-1.22, 0.8, 0.01), (1.22, 0.8, 0.01), (1.22, 2.3, 0.01), (-1.22, 2.3, 0.01))
            for k, (x_, y, c) in enumerate(((-0.9, 0.8, "brass"), (-0.45, 0.8, "arena_red"), (0.35, 0.8, "arena_ink"), (0.85, 0.8, "brass"), (-0.7, 1.5, "arena_white"), (0.5, 1.5, "arena_red"), (0.95, 1.5, "brass"))):
                m.box(c, x_ - 0.13, y, 0.12, x_ + 0.13, y + (0.45 if c == "brass" else 0.34), 0.3, "-y")
            m.box("glass", -1.22, 1.47, 0.05, 1.22, 1.5, 0.42)
            m.quad("arena_glass", (-1.22, 0.8, 0.49), (1.22, 0.8, 0.49), (1.22, 2.3, 0.49), (-1.22, 2.3, 0.49))
        solid(I, [B.at(i, x - 1.3, WIDE - 0.5), B.at(i, x + 1.3, WIDE - 0.5), B.at(i, x + 1.3, WIDE), B.at(i, x - 1.3, WIDE)], UP, UP + 2.7)

    def stands(self):
        I, B = self.I, self.B
        wall = lambda i, x, w=0.95, **k: I.shut_door(self.facet[i], self.wall_out(self.facet[i], i), at=B.along(i, x, WIDE), w=w, **{**dict(leaf="door_steel", frame="steel_dark", style="flush"), **k})
        east, west = B.span(15, WIDE), B.span(9, WIDE)
        # south: the club room's way in between two glass cases, a long counter on either side of it
        self.stand("stand south-east", 13, B.span(13, ROOM)[0] + 1.6, B.span(13, WIDE)[1] - 5.2, "pizza")
        self.stand("stand south-west", 11, B.span(11, WIDE)[0] + 7.5, B.span(11, ROOM)[1] - 1.6, "grill")
        self.sauces(12, 7.6, 10.4), self.sauces(12, -10.4, -7.6)
        for x in (-4.6, 4.6):
            self.case(12, x)
        # east, from the south: the shop with its painted wall, a double door, light boxes, washrooms, the long dark counters
        self.stand("fan shop", 15, east[0] + 0.7, east[0] + 6.0, "shop")
        wall(15, east[1] - 4.2, 1.8, h=2.2), self.cart(15, east[1] - 2.0)
        self.cart(0, -28.0), self.lightboxes(0, -25.2, 3)
        self.ring_washroom("washroom ring 1", 0, -20.6, -14.4, "WOMEN", True), self.ring_washroom("washroom ring 2", 0, -14.2, -9.6, "MEN", False)
        self.sauces(0, -8.4, -5.8, True)
        self.stand("stand east 1", 0, -5.2, 1.4, "snack"), self.stand("stand east 2", 0, 1.6, 8.2, "grill")
        self.sauces(0, 9.4, 12.0, True)
        self.ring_washroom("washroom ring 3", 0, 13.4, 19.0, "ALL", True)
        self.lightboxes(0, 21.2, 3), wall(0, 27.6)
        # north-east: help, the wall of shirts; north: two counters side by side; north-west: the players of old, sweets, a lift
        r = I.room("guest services", 1, poly=B.quad(1, *self.inset(1, 1.6), WIDE + 0.12, ROOM - 0.6), y=UP, h=2.9, floor_mat="carpet_grey", wall_mat="paint_white", lamps="always", windows=False, use="office")
        c = B.mid(1)
        I.opening(self.facet[1], r, at=B.along(1, c, WIDE), w=3.6, h=2.45, y=UP, frame="arena_white")
        for k in (-1, 0, 1):
            I.put(r, "counter_plain", *B.at(1, c + 1.2 * k, 9.95), B.look(1), tint=TAN, tint2=WHITE, loose=True)
        I.put(r, "till", *B.at(1, c + 0.3, 9.95), B.look(1), y=1.0, loose=True)
        I.ceil_put(r, "troffer", *B.at(1, c, 10.6), B.look(1))
        I.put(r, "cabinet_lateral", *B.at(1, c, ROOM - 0.85), B.look(1), loose=True)
        self.word(1, c, "HELP DESK")
        m = B.mid(2)
        wall(2, m + 1.5, 1.8, h=2.2), self.cart(2, m - 2.6)
        lo, hi = self.inset(3, 0.6)
        self.wall_of_players(3, lo, hi - 5.4, True)
        self.ring_washroom("washroom ring 4", 3, hi - 4.8, hi, "MEN", False)
        self.ring_washroom("washroom ring 5", 4, -12.0, -7.4, "WOMEN", True)
        self.sauces(4, -6.4, -4.4)
        self.stand("stand north 1", 4, -3.9, 1.0, "sweet"), self.stand("stand north 2", 4, 1.2, 6.1, "grill")
        self.sauces(4, 7.2, 9.2), wall(4, 10.8)
        lo, hi = self.inset(5, 0.6)
        self.ring_washroom("washroom ring 6", 5, lo, lo + 4.6, "MEN", False)
        self.wall_of_players(5, lo + 5.2, hi, False)
        m = B.mid(6)
        self.ring_washroom("washroom ring 7", 6, m - 5.6, m - 0.8, "WOMEN", True)
        with I.frame(self.facet[6], *B.at(6, m + 2.6, WIDE - 0.9), B.look(6)) as f:       # a cart with ice cream, dots in five colours
            f.box("arena_white", -1.0, 0.15, -0.42, 1.0, 1.0, 0.42), f.box("arena_blue", -1.05, 1.0, -0.47, 1.05, 1.06, 0.47)
            for k in range(7):
                x = -0.84 + 0.28 * k
                f.box(("arena_red", "arena_nose", "arena_blue")[k % 3], x - 0.07, 0.45 + 0.2 * (k % 2), 0.42, x + 0.07, 0.59 + 0.2 * (k % 2), 0.43, "-z")
        solid(I, [B.at(6, m + 1.55, WIDE - 1.4), B.at(6, m + 3.65, WIDE - 1.4), B.at(6, m + 3.65, WIDE - 0.4), B.at(6, m + 1.55, WIDE - 0.4)], UP, UP + 1.1)
        m = B.mid(7)
        wall(7, m - 1.5, 1.1, h=2.15, leaf="stainless", frame="stainless"), wall(7, m - 4.0, 0.95), self.cart(7, m + 2.0)
        # west, from the north: coolers, the dark counters, washrooms, light boxes
        self.lightboxes(8, -27.6, 4), wall(8, -19.6)
        self.sauces(8, -17.6, -15.0, True)
        self.stand("stand west 1", 8, -14.2, -7.4, "snack"), self.stand("stand west 2", 8, -7.2, -0.6, "grill")
        self.sauces(8, 0.6, 3.2, True)
        self.ring_washroom("washroom ring 8", 8, 4.4, 10.4, "WOMEN", True), self.ring_washroom("washroom ring 9", 8, 10.6, 15.6, "MEN", False)
        self.lightboxes(8, 17.8, 3), self.cart(8, 24.6), self.cart(8, 27.4)
        wall(9, B.mid(9) + 2.6, 1.8, h=2.2), wall(9, B.mid(9) - 1.6, leaf="arena_maple")
        self.word(9, B.mid(9) - 1.6, "FIRST AID")
        for i, x in ((0, 20.2), (8, 16.6), (2, B.mid(2) - 5.2), (12, 11.4)):
            I.put(self.facet[i], "fountain", *B.at(i, x, WIDE), B.look(i), loose=True)
        for i, x in ((0, -22), (0, 11), (4, 6.6), (8, 4), (8, -15), (2, B.mid(2)), (6, B.mid(6)), (12, -8), (14, B.mid(14))):
            I.ceil_put(self.facet[i], "exit_ceiling", *B.at(i, x, 7.2), B.look(i) + 90)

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

    # ---- behind the low windows of the west side

    def offices(self):
        """The arena's own offices along the side street, locked and seen through the glass only, and a small lobby behind the side doors. ESTIMATE."""
        I = self.I
        ws = sorted([w for w in self.b.windows if w.y0 < 1.2 and w.u < 6.5 and 55 < w.v < 119 and w.w > 2], key=lambda w: w.v)
        line = self.lobby.behind_pane(ws[-1])
        x = lambda v: self.lobby.on(line, 1, v)[0]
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
