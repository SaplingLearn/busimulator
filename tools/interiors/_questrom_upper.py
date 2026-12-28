"""What the two office floors of questrom.py (5 and 6) have in common: the ring of rooms along the outer walls, corridors, galleries,
lift halls, washrooms, and one function for every kind of room. The floors themselves: _questrom_fifth.py, _questrom_sixth.py.
Sources and what is estimated: refs/survey/questrom-upper-floors.md.

The school's map of either floor is to scale and fits our outline. Rooms along the outer walls are as wide as one bay of the
facade (4.25 m; on the map 3.6 to 4.2), so that no wall ends on a pane; most of them are therefore the same room again and stored once."""
import math

from . import _builder
from ._cds_kit import face
from ._mesh import Mesh
from ._questrom_rooms import N, OUT, S, pane
from .questrom import H2, UPPER, Z

NET, SHELL = "#5c6064", "#c2a468"
CLOTH = ("#6b7f8c", "#8c5a4a", "#5d6f58", "#7a6a86")
GAP = 0.06                                                # half a partition
NV, EU, WU, SV = 36.89, 94.10, 5.00, 7.08                 # inner walls of the outer rooms: north, east, west, south
NB = [10.80 + 4.2476 * i for i in range(20)]              # piers between a narrow and a broad pane: north
EB = [7.14, 11.19, 15.46, 19.74, 24.01, 28.28, 32.56, 36.83]
WB = [9.05 - GAP, 12.65, 16.91, 21.18, 25.44, 29.71, 33.97, 37.6 + GAP]
SWB = [5.80 - GAP, 8.97, 12.78, 16.60, 20.41, 24.15 + GAP]
S3 = [24.87 - GAP, 28.67, 33.39, 38.08, 41.90 + GAP]


class Side:
    """A room seen with one's back to its window (or to the wall that has none): a to the left hand (metres from that corner), d into the room."""
    WALLS = {"n": ("back", "left", "right", "front"), "s": ("front", "right", "left", "back"), "e": ("right", "back", "front", "left"), "w": ("left", "front", "back", "right")}
    TURN = {"n": 0, "s": 180, "e": 270, "w": 90}

    def __init__(self, r, win):
        u0, v0, u1, v1 = r.rect
        self.r, self.win, self.turn = r, win, self.TURN[win]
        self.W, self.D = (u1 - u0, v1 - v0) if win in "ns" else (v1 - v0, u1 - u0)
        self.at = {"n": lambda a, d: (u0 + a, v1 - d), "s": lambda a, d: (u1 - a, v0 + d), "e": lambda a, d: (u1 - d, v1 - a), "w": lambda a, d: (u0 + d, v0 + a)}[win]
        self.wall = dict(zip(("win", "left", "right", "door"), self.WALLS[win]))

    def along(self, wall, x):
        """Where x metres along a wall lies (a on the window's and the door's wall, d on the two others), as wall_put() wants it."""
        p = self.at(x, 0) if wall in ("win", "door") else self.at(0, x)
        return p[(0 if wall in ("win", "door") else 1) if self.win in "ns" else (1 if wall in ("win", "door") else 0)]


class Floor:
    def __init__(self, H, k, n, carpet, line, accent):
        self.accent = accent                              # the paint of one wall in the rooms where people meet
        self.H, self.I, self.k, self.n, self.y, self.carpet, self.line = H, H.I, k, n, UPPER[n - 3], carpet, line
        self.rooms = []                                   # (cell, side, kind, seed): furnished in build()

    def __getitem__(self, name):
        return self.H.r[f"{name} {self.n}"]

    def cell(self, name, ring, **o):
        return self.H.cell(f"{name} {self.n}", self.k, ring, **o)

    def hall(self, name, ring, **o):
        return self.cell(name, ring, **{"use": "corridor", "floor": self.carpet, **o})

    # ---- the shell --------------------------------------------------------------------------------

    def common(self, south=(73.95, 79.43)):
        """Everything both floors have. south: the opening from the south gallery to the outer corridor."""
        H, I, y = self.H, self.I, self.y
        t = y + H2 - 0.01
        self.windows()
        no = self.hall("north corridor", (5.12, 34.85, 93.98, 36.77))
        we = self.hall("west corridor", (5.12, 12.33, 7.45, 34.77))
        sw = self.hall("south-west corridor", [(5.12, 10.35), (24.27, 10.35), (24.27, 8.93), (25.88, 8.93), (25.88, 12.25), (5.12, 12.25)])
        so = self.hall("south corridor", (24.27, 7.20, 93.98, 8.85))
        ea = self.hall("east corridor", (92.30, 8.93, 93.98, 34.77))
        ni = self.hall("north passage", [(7.53, 28.68), (52.02, 28.68), (52.02, 30.30), (7.53, 30.30)])
        si = self.hall("south passage", [(17.97, 12.33), (25.88, 12.33), (25.88, 13.50), (52.02, 13.50), (52.02, 15.55), (17.97, 15.55)])
        cr = self.hall("cross passage", (33.72, 15.63, 35.23, 28.60))
        x1 = self.hall("north way west", (31.80, 30.38, 35.08, 34.77))
        x2 = self.hall("north way", (49.98, 30.38, 51.85, 34.77))
        x3 = self.hall("south way", (south[0], 8.93, south[1], 12.78))
        x4 = self.hall("east way", (86.10, 8.93, 87.50, 13.42))
        ng = self.cell("north gallery", [(52.10, 22.08), (OUT[0][0], 22.08), *OUT[:5:-1], (OUT[5][0], 24.58), (79.70, 24.58), (79.70, 28.68), (92.22, 28.68), (92.22, 30.30), (79.32, 30.30), (79.32, 31.05), (52.10, 31.05)], use="concourse")
        sg = self.cell("south gallery", [(52.10, 12.86), (79.45, 12.86), (79.45, 13.50), (92.22, 13.50), (92.22, 15.55), (79.70, 15.55), (79.70, 24.50), (OUT[5][0], 24.50), *OUT[5::-1], (OUT[0][0], 22.0), (52.10, 22.0)], use="concourse")
        wl = self.cell("west lift hall", (17.97, 15.63, 20.90, 28.60), use="lift hall")
        el = self.cell("east lift hall", (79.82, 17.60, 82.40, 25.90), use="lift hall")
        stair = dict(use="stair", floor="vinyl_grey", ceil="ceiling_white", h=3.45)
        ws, es = self.cell("west stair", (14.10, 15.70, 17.85, 28.50), **stair), self.cell("east stair", (86.05, 15.63, 88.95, 26.0), **stair)
        sm = self.cell("small stair", (45.85, 15.63, 52.02, 18.83), use="stair hall")
        self.outer = [no, we, sw, so, ea, x1, x2, x3, x4]
        self.inner = [ni, si, cr, wl]
        for a, b in ((no, we), (we, sw), (sw, so), (so, ea), (ea, no), (no, x1), (no, x2), (ni, we), (ni, ng), (si, sg), (si, sw), (cr, ni), (cr, si), (wl, ni), (wl, si), (so, x3), (so, x4), (sm, sg)):
            H.join(a, b, y, t, mat="qu_panel")
        e, f, *_ = H.shared(sm, si)[0]                    # beside the small stair a wall, from its foot on it is open
        x = sm.edge(e)[0][0]
        H.hole(sm, si, e, f, *sorted((abs(50.6 - x), abs(51.95 - x))), y, t, "qu_panel")
        self.ways = {"north way west": (x1, ni), "north way": (x2, ni), "south way": (x3, sg), "east way": (x4, sg), "east north": (ea, ng), "east south": (ea, sg)}
        e, f, *_ = H.shared(sg, el)[0]                    # the broad opening before the east lifts
        v = sg.edge(e)[0][1]
        H.hole(sg, el, e, f, *sorted((abs(20.3 - v), abs(23.1 - v))), y, y + 2.45)
        wood = dict(w=1.0, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="vision")
        I.door(wl, ws, at=17.2, into=ws, **wood), I.door(sg, es, at=87.5, into=es, **wood)
        wash = dict(use="washroom", floor="tile_grey", wall="tile_white", ceil="ceiling_white", h=2.6)
        for name, rect, at in (("washroom men", (35.35, 22.40, 42.10, 28.50), 27.2), ("washroom women", (35.35, 15.65, 42.10, 22.28), 17.0)):
            r = self.cell(name, rect, **wash)
            I.door(cr, r, at=at, w=0.95, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="flush", into=r)

    def open_ways(self, doors=()):
        """The ways between corridors and galleries: open, or (those named) closed by a glass front with two doors in it."""
        for name, (a, b) in self.ways.items():
            if name in doors:
                axis = 0 if name in ("north way west", "north way", "south way", "east way") else 1
                e, f, lo, hi = self.H.shared(a, b)[0]
                p, _, _, d, _ = a.edge(e)
                c = sorted(p[axis] + d[axis] * t for t in (lo, hi))
                self.H.glass(a, b, c[0] + 0.03, c[1] - 0.03, self.y + H2 - 0.08, [((c[0] + c[1]) / 2, min(1.7, c[1] - c[0] - 0.3), 2, a)], edge=axis)
            else:
                self.H.join(a, b, self.y, self.y + H2 - 0.01, mat="qu_panel")

    def windows(self):
        """Every pane of this storey as the school's window; the glass over the entrance and the slim glass bay as one front to each room behind."""
        I, b, s = self.I, self.H.b, self.n - 1
        for w in list(b.windows):
            if w.storey != s:
                continue
            front = abs((w.facing + 180) % 360 - 180) < 3
            if front and w.v < 0 and w.v > -0.9 and (59.8 < w.u < 71.0 or 76.8 < w.u < 80.6):
                I.skip_window(w.i, "drawn as one front to each room behind it")
            else:
                I.window(w.i, draw=pane)

    def front(self, lo, hi):
        """Glass from the floor to the ceiling in the avenue's wall."""
        self.H.window("s", -0.3, lo, hi, self.y + 0.10, self.y + 2.62, 1.35)

    def room(self, name, rect, win, hall, kind, at=0.72, glass=False, use=None, h=2.7, floor=None, side=0.32):
        """One room and its door. win: the side of its window; at: the door, metres from the left corner as one looks out of the door."""
        H, y = self.H, self.y
        r = self.cell(f"room {name}", rect, use=use or {"huddle": "meeting room", "conference": "meeting room"}.get(kind, "office"), floor=floor or "qo_room", h=h, **({"walls": {Side.WALLS[win][0]: self.accent}} if kind in ("suite", "huddle", "conference", "small_table", "fourteen", "dean", "desks", "lounge", "fore") else {}))
        q = Side(r, win)
        if at < 0:
            at += q.W
        x = q.along("door", at)
        if hall is None:
            pass
        elif glass:
            c = sorted((q.along("door", 0.10), q.along("door", q.W - 0.10)))
            H.glass(r, hall, *c, y + 2.45, [(x, 0.95, 1, r)], edge=0 if win in "ns" else 1)
        else:
            H.door(hall, r, x, into=r, side=side)
        self.rooms.append((r, q, kind, at))
        return r

    def row(self, names, bounds, win, hall, lo, hi, kinds, **o):
        """Rooms side by side: bounds are the middles of the walls between them, lo..hi the depth."""
        for i, name in enumerate(names):
            a, b = bounds[i] + GAP, bounds[i + 1] - GAP
            self.room(name, (a, lo, b, hi) if win in "ns" else (lo, a, hi, b), win, hall, kinds[i % len(kinds)], **o)

    def shut(self, r, wall, ats, word=None, w=0.95):
        for at in ats:
            self.I.shut_door(r, wall, at=at, w=w, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="flush")
            if word:
                self.H.words(r, wall, at, 2.42, word, 0.10, 1.4)

    def ring(self, names):
        """The outer rooms that are the same on both floors: north, west, south-west, the first south rooms, east. names: their numbers."""
        no, we, sw, so, ea = self.outer[:5]
        P = ("professor", "reader", "professor", "guest", "reader", "professor", "professor", "guest")
        self.row(names["north"], [5.80 - GAP, *NB], "n", no, NV, N, P)
        west = names["west"]                               # the first and the last of them lie at the corners, their doors in the corridors there
        self.room(west[0], (0.36, WB[0] + GAP, WU, WB[1] - GAP), "w", sw, "guest", at=2.2)
        self.row(west[1:-1], WB[1:-1], "w", we, 0.36, WU, ("reader", "professor", "guest"), at=-0.72)
        self.room(west[-1], (0.36, WB[-2] + GAP, WU, WB[-1] - GAP), "w", no, "guest", at=1.5)
        self.row(names["south-west"], SWB, "s", sw, 6.30, 10.23, ("professor", "reader"), at=0.78)
        self.row(names["south"], S3, "s", so, 3.30, SV, ("professor", "guest"), at=0.78)
        self.row(names["east"][:-1], EB[:-1], "e", ea, EU, 97.90, ("reader", "professor", "professor", "guest"))
        self.room(names["east"][-1], (EU, EB[-2] + GAP, 97.90, EB[-1] - GAP), "e", no, "professor")
        self.room(names["corner"], (NB[-1] + GAP, NV, 97.90, N), "n", no, "conference", at=1.2, side=0.32)

    # ---- the furniture ------------------------------------------------------------------------------

    def furnish(self):
        for i, (r, q, kind, at) in enumerate(self.rooms):
            f = getattr(self, "_" + kind, None)
            if f:
                f(r, q, at)
            self.H.strip(r, 0, 0.12, "qu_wood", 0.018)

    def on(self, r, q, part, a, d, t=0.0, y=0.74, **o):
        return self.I.put(r, part, *q.at(a, d), q.turn + t, y=y, loose=True, **o)

    def stand(self, r, q, part, a, d, t=0.0, **o):
        return self.I.put(r, part, *q.at(a, d), q.turn + t, **o)

    def hang(self, r, q, part, wall, x, **o):
        """On or against a wall, if no window, door or glass is there; what has no place at the corridor goes to the blank wall opposite."""
        if not self.free(r, part, q.wall[wall], q.along(wall, x), o.get("y", 0)):
            if wall != "door" or not self.free(r, part, q.wall["win"], q.along("win", x), o.get("y", 0)):
                return None
            wall = "win"
        return self.I.wall_put(r, part, q.wall[wall], q.along(wall, x), **o)

    def space(self, r, part, wall, at):
        """Is a place on a corridor's wall clear of doors, and of the plates beside them?"""
        try:
            return self.free(r, part, wall, at, 0)
        except _builder.PlanError:                               # no such wall there
            return False

    def free(self, r, part, wall, at, y):
        e, t = self.I._on_wall(r, wall, at)
        x0, x1, y0, y1 = self.I.kit.get(part).box_[:4]
        c = max(-x0, x1) + 0.07
        a, b, _, d, n = r.edge(e)
        for w in self.H.b.windows:                         # (the panes are cut only when everything stands)
            gap, s = (a[0] - w.u) * n[0] + (a[1] - w.v) * n[1], (w.u - a[0]) * d[0] + (w.v - a[1]) * d[1]
            f = math.radians(w.facing)
            if w.i not in self.I.skipped and 0 < gap < 1.6 and math.sin(f) * n[0] - math.cos(f) * n[1] < -0.9 and abs(s - t) < c + w.w / 2 and w.y0 < r.y + y + y1 + 0.03 and w.y1 > r.y + y + y0:
                return False
        return all(o[1] < t - c or o[0] > t + c or o[3] < r.y + y + y0 or o[2] > r.y + y + y1 + 0.03 for o in r.openings[e]) and c - 0.06 < t < r.edge(e)[2] - c + 0.06

    def lamp(self, r, q, a, d, t=90):
        self.I.ceil_put(r, "qu_panel_lamp", *q.at(a, d), q.turn + t)

    def _professor(self, r, q, at):
        """Desk before the window, two chairs for whoever comes, a wall of books."""
        far = at < q.W / 2                                 # the door is at a = 0: the desk goes to the other side
        A = (lambda a: a) if far else (lambda a: q.W - a)
        wall = ("left", "right") if far else ("right", "left")
        W = q.W
        self.stand(r, q, "qo_desk", A(W - 1.45), 1.35), self.stand(r, q, "qu_chair_net", A(W - 1.45), 0.68, 4, tint=NET), self.on(r, q, "qo_screens", A(W - 1.30), 1.38, 180), self.on(r, q, "papers", A(W - 2.05), 1.42, 170)
        self.stand(r, q, "qu_chair_four", A(W - 1.85), 2.25, 186, tint=CLOTH[0], tint2="#8a8c8e"), self.stand(r, q, "qu_chair_four", A(W - 1.10), 2.25, 172, tint=CLOTH[0], tint2="#8a8c8e")
        self.hang(r, q, "qo_shelf_wide", wall[0], 0.95), self.hang(r, q, "picture_abstract", wall[1], 1.9, y=0.05)
        if q.D > 3.3:
            self.hang(r, q, "qo_files", "door", A(W - 0.6))
        self.lamp(r, q, W / 2, q.D * 0.5)

    def _reader(self, r, q, at):
        """Desk along the wall, books on the other, a round table for two."""
        far = at < q.W / 2
        A = (lambda a: a) if far else (lambda a: q.W - a)
        wall, s = (("left", "right"), 1) if far else (("right", "left"), -1)
        W = q.W
        self.stand(r, q, "qo_desk", A(W - 0.50), 1.15, 90 * s), self.stand(r, q, "qu_chair_net", A(W - 1.18), 1.15, 90 * s + 5, tint=NET), self.on(r, q, "qo_screens", A(W - 0.42), 1.15, 90 * s + 180), self.on(r, q, "books_pile", A(W - 0.5), 1.82, 20)
        self.stand(r, q, "qu_table_wood", A(1.05), 0.98), self.stand(r, q, "qu_chair_four", A(1.05), 0.36, 0, tint=CLOTH[1], tint2="#8a8c8e"), self.stand(r, q, "qu_chair_four", A(1.05), 1.62, 180, tint=CLOTH[1], tint2="#8a8c8e")
        self.hang(r, q, "qo_shelf_wide", "door", A(W - 0.80)), self.hang(r, q, "qo_board", wall[0], 1.15)
        self.lamp(r, q, W / 2, q.D * 0.5)

    def _guest(self, r, q, at):
        """An office nobody owns: two white desks, booked by the hour, hardly anything on them."""
        far = at < q.W / 2
        A = (lambda a: a) if far else (lambda a: q.W - a)
        s = 1 if far else -1
        W = q.W
        for a, t in ((0.42, -90 * s), (W - 0.42, 90 * s)):
            self.stand(r, q, "qo_desk_light", A(a), 1.10, t), self.on(r, q, "monitor", A(a + (-0.12 if a < 1 else 0.12)), 1.10, t + 180), self.stand(r, q, "qu_chair_net", A(a + (0.68 if a < 1 else -0.68)), 1.10, t - 6, tint="#5a7a8a")
        self.hang(r, q, "qo_shelf_low", "door", A(W - 0.75)), self.hang(r, q, "qo_board", "right" if far else "left", 2.55 if q.D > 3.4 else 2.3), self.hang(r, q, "poster", "left" if far else "right", 1.1, y=0.05), self.hang(r, q, "picture_abstract", "right" if far else "left", 1.0, y=0.05)
        self.lamp(r, q, W / 2, q.D * 0.5)

    def _staff(self, r, q, at):
        """Two who work for the department, back to back walls of files."""
        self._guest(r, q, at)

    def _deep(self, r, q, at):
        """A deep room behind the avenue's front: the desk at the window, a table for four, books along both walls."""
        W, D = q.W, q.D
        self.stand(r, q, "qo_desk", W / 2, 1.55), self.stand(r, q, "qu_chair_net", W / 2, 0.86, -5, tint=NET), self.on(r, q, "qo_screens", W / 2 + 0.2, 1.58, 180), self.on(r, q, "papers", W / 2 - 0.55, 1.6, 190)
        for s in (-0.42, 0.42):
            self.stand(r, q, "qu_chair_four", W / 2 + s, 2.42, 180 + 14 * s, tint=CLOTH[0], tint2="#8a8c8e")
        self.stand(r, q, "qu_table_library", W / 2 + 0.25, 4.35)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            self.stand(r, q, "qu_chair_four", W / 2 + 0.25 + 1.0 * math.sin(a), 4.35 + 1.0 * math.cos(a), math.degrees(a) + 180, tint=CLOTH[2], tint2="#8a8c8e")
        self.on(r, q, "papers", W / 2 + 0.45, 4.2, 40, y=0.73)
        for d in (1.1, 2.65):
            self.hang(r, q, "qo_shelf_wide", "left" if at > W / 2 else "right", d)
        self.hang(r, q, "picture_landscape", "right" if at > W / 2 else "left", 1.7, y=0.05), self.hang(r, q, "qo_board", "right" if at > W / 2 else "left", 3.9)
        self.lamp(r, q, W / 2, 1.7), self.lamp(r, q, W / 2, D - 2.0)

    def _suite(self, r, q, at):
        """The front room of a department: its desk, chairs to wait, letters, the closed door to its back room. Glass towards the gallery."""
        W, D = q.W, q.D
        a = W - 1.75 if at < W / 2 else 1.75
        self.stand(r, q, "qo_reception", a, 1.45), self.stand(r, q, "qu_chair_net", a - 0.3, 0.78, 6, tint=NET), self.on(r, q, "qu_pc", a - 0.3, 1.52, 180), self.on(r, q, "papers", a + 0.5, 1.5, 165)
        b = 0.62 if at < W / 2 else W - 0.62
        s = 1 if at < W / 2 else -1
        self.stand(r, q, "qu_armchair", b, 0.72, 60 * s, tint="#8c3a34"), self.stand(r, q, "qu_armchair", b, 1.75, 100 * s, tint="#8c3a34")
        self.hang(r, q, "qo_shelf_oak", "left" if s < 0 else "right", 0.75), self.hang(r, q, "picture_landscape", "win", b + 0.75 * s, y=0.05), self.hang(r, q, "clock_wall", "win", a, y=0.0)
        self.lamp(r, q, W * 0.28, D * 0.45), self.lamp(r, q, W * 0.72, D * 0.45)

    def _huddle(self, r, q, at):
        """A small room to talk: a round table, four chairs, a board."""
        W, D = q.W, q.D
        a = W / 2 + (0.3 if at < W / 2 else -0.3)
        self.stand(r, q, "qu_table_library", a, 1.55)
        for k in range(4):
            t = math.radians(45 + 90 * k)
            self.stand(r, q, "qu_chair_net", a + 0.98 * math.sin(t), 1.55 + 0.98 * math.cos(t), math.degrees(t) + 180 + (-6, 9, 4, -8)[k], tint=CLOTH[0])
        self.on(r, q, "laptop", a + 0.3, 1.2, 40, y=0.73)
        self.hang(r, q, "qo_wall_screen", "right" if at < W / 2 else "left", 1.55), self.hang(r, q, "qo_board", "left" if at < W / 2 else "right", 1.4)
        self.lamp(r, q, W / 2, D * 0.42)

    def table(self, r, q, part, L, W, a, d, along, n, ends=True):
        """A conference table and its chairs. L, W: half its length and width; along: it runs along the window's wall; n: chairs a side."""
        P = (lambda x, z: (a + x, d + z)) if along else (lambda x, z: (a + z, d - x))
        t = 0 if along else 90
        self.stand(r, q, part, *P(0, 0), t)
        for k in range(n):
            x = (k - (n - 1) / 2) * (2 * L - 0.5) / n
            z = W * (0.80 + 0.20 * math.cos(math.pi / 2 * x / L)) + 0.36
            j = ((k * 7) % 5 - 2) * 3
            self.stand(r, q, "qo_chair_conf", *P(x, z), t + 180 + j), self.stand(r, q, "qo_chair_conf", *P(x, -z), t - j)
        for s in (-1, 1) if ends else ():
            self.stand(r, q, "qo_chair_conf", *P(s * (L + 0.40), 0), t - 90 * s)
        for x in (-L * 0.42, L * 0.42):
            self.on(r, q, "qo_phone", *P(x, 0), 20, y=0.75)
        self.on(r, q, "papers", *P(-L * 0.6, W * 0.45), t + 180, y=0.746), self.on(r, q, "laptop", *P(L * 0.2, -W * 0.5), t, y=0.746)

    def _conference(self, r, q, at):
        """Ten seats round a red-brown table, a screen on the end wall, a glass board."""
        W, D = q.W, q.D
        self.table(r, q, "qo_table_10", 1.55, 0.62, W / 2 + (0.35 if at < W / 2 else -0.45), D * 0.44, True, 4)
        self.hang(r, q, "qo_wall_screen", "left" if q.win == "n" else "right", D * 0.46), self.hang(r, q, "qo_board", "door", W - 1.5 if at < W / 2 else 1.5)
        self.lamp(r, q, W * 0.3, D / 2, 90), self.lamp(r, q, W * 0.72, D / 2, 90)

    # ---- halls --------------------------------------------------------------------------------------

    def halls(self, sheets=(), pictures=()):
        """Finishes and lamps of corridors and galleries, words over the ways, numbers beside the doors."""
        H, I, y = self.H, self.I, self.y
        ng, sg, wl, el = self["north gallery"], self["south gallery"], self["west lift hall"], self["east lift hall"]
        inner = lambda r: [e for e in range(len(r.ring)) if any(q[4].kind == "open" and q[1] - q[0] > 0.9 * r.edge(e)[2] for q in r.openings[e])]
        for r in (ng, sg, wl, el):
            hide = inner(r)
            H.wood_rail(r, [e for e in range(len(r.ring)) if e not in hide])
        for r in self.outer + self.inner[:3] + [self["small stair"]]:
            walls = [e for e in range(len(r.ring)) if e not in inner(r)]
            H.strip(r, 0, 0.12, "qu_wood", 0.018, walls), H.strip(r, 0.86, 0.98, "qu_wood", 0.030, walls)
        for name, a, b, axis in (("north corridor", 7.4, 91.8, 0), ("south corridor", 27.0, 91.8, 0), ("west corridor", 13.2, 34.0, 1), ("east corridor", 9.6, 34.0, 1), ("north passage", 9.4, 50.8, 0), ("south passage", 27.4, 50.8, 0)):
            r = self[name]
            u0, v0, u1, v1 = [f(p[i] for p in r.ring) for f, i in ((min, 0), (min, 1), (max, 0), (max, 1))]
            v0 = 13.5 if name == "south passage" else v0
            m, h = Mesh(), y + 0.007                       # two pale lines in the carpet
            for s in (0.28, None):
                c = (v0 if axis == 0 else u0) + 0.28 if s else (v1 if axis == 0 else u1) - 0.34
                q = [(a, c), (b, c), (b, c + 0.06), (a, c + 0.06)]
                face(m, self.line, [Z(p if axis == 0 else p[::-1], h) for p in q], (0, 1, 0))
            I.stair_runs.append((m, (r,)))
            n = max(1, round((b - a) / 4.25))
            for k in range(n):
                c = a + (b - a) * (k + 0.5) / n
                p = (c, (v0 + v1) / 2) if axis == 0 else ((u0 + u1) / 2, c)
                I.ceil_put(r, "qu_panel_lamp", *p, 90 if axis == 0 else 0)
        for name in ("north way west", "north way", "south way", "east way", "small stair"):
            u0, v0, u1, v1 = self[name].rect
            I.ceil_put(self[name], "qu_panel_lamp", 51.1 if name == "small stair" else (u0 + u1) / 2, (v0 + v1) / 2)
        for u, v in ((8.6, 11.3), (13.0, 11.3), (17.4, 11.3), (21.8, 11.3)):
            I.ceil_put(self["south-west corridor"], "qu_panel_lamp", u, v, 90)
        for r, us, vs in ((ng, (53.4, 56.4, 59.4, 62.4, 65.8, 69.2, 72.4, 75.4, 78.3, 82.0, 85.4, 88.8, 91.2), (29.5,)), (ng, (53.4, 78.3), (23.6, 26.6)), (sg, (53.4, 56.4, 59.4, 62.4, 65.8, 69.2, 72.4, 75.4, 78.3, 82.0, 85.4, 88.8, 91.2), (14.3,)),
                          (sg, (53.4, 78.3), (17.2, 20.2)), (wl, (19.4,), (17.0, 20.2, 23.4, 26.6)), (el, (81.1,), (18.8, 21.7, 24.6)), (self["cross passage"], (34.47,), (17.0, 20.0, 23.0, 26.0)), (self["south passage"], (19.6, 23.4), (14.0,))):
            H.lamps(r, us, vs, 0.75)
        for r, u, v, t in ((sg, 86.6, 14.6, 90), (wl, 19.4, 18.6, 0), (self["north corridor"], 50.9, 35.8, 90)):
            I.ceil_put(r, "exit_ceiling", u, v, t)
        self.word(sg, "right", 21.7, 2.58, "EAST LIFTS"), self.word(wl, "right", 22.0, 2.42, "WEST LIFTS"), self.word(self["cross passage"], "right", 25.6, 2.42, "MEN", 0.10), self.word(self["cross passage"], "right", 18.4, 2.42, "WOMEN", 0.10)
        for name, wall, ats in (("north corridor", "front", (19.6, 40.0, 47.2, 54.6, 70.2, 80.6)), ("south corridor", "back", (28.6, 37.4, 47.4, 58.4, 71.6)), ("west corridor", "right", (29.6, 32.4)), ("east corridor", "left", (31.8, 17.4))):
            for at in ats:                                # what the departments pin up between the pictures, chairs under some of it
                if self.space(self[name], "qu_sheets", wall, at):
                    I.wall_put(self[name], "qu_sheets", wall, at)
        for r, u, v, t in ((ng, 53.0, 24.6, 90), (ng, 53.0, 26.0, 90), (sg, 78.9, 16.6, 270), (sg, 78.9, 17.9, 270)):
            I.put(r, "qu_armchair", u, v, t, tint="#8c3a34")
        for r, u, v in ((ng, 52.65, 23.0), (sg, 52.65, 13.4), (sg, 79.2, 16.0 - 0.3), (ng, 79.2, 28.0)):
            I.put(r, "plant_floor", u, v, tint="#d8d2c0")
        for r, wall, at in sheets:
            I.wall_put(r, "qu_sheets", wall, at)
        for r, wall, at, t in pictures:
            I.wall_put(r, t, wall, at, y=0.12)
        I.wall_put(self["cross passage"], "fountain", "right", 22.35), I.wall_put(self["north corridor"], "extinguisher_cabinet", "front", 41.0), I.wall_put(self["south corridor"], "extinguisher_cabinet", "back", 44.2)
        self.plates()

    def word(self, r, wall, at, y, t, h=0.12, w=2.4, mat="qu_ink"):
        self.H.words(r, wall, at, y, t, h, w, mat)

    def plates(self):
        """A small dark plate with the room's number beside every office door."""
        for o in list(self.I.ports):
            if o.kind != "door" or o.a is None or o.b is None:
                continue
            for r, e, t, q in ((o.a, o.ea, o.ta, o.b), (o.b, o.eb, o.tb, o.a)):
                if r in self.outer + self.inner + [self["north gallery"], self["south gallery"]] and q.name.startswith("room "):
                    p, _, L, d, _ = r.edge(e)
                    x = next((x for x in (t[0] - 0.27, t[1] + 0.27) if 0.13 < x < L - 0.13 and all(s[1] < x - 0.15 or s[0] > x + 0.15 for s in r.openings[e])), None)
                    if x is None:
                        continue
                    axis = 0 if abs(d[0]) > 0.5 else 1
                    with self.I.on_wall(r, e, p[axis] + d[axis] * x) as m:
                        m.box("qo_leather", -0.10, 1.46, 0, 0.10, 1.60, 0.012, "-z"), self.I._letters(m, q.name.split()[1], 0, 1.53, 0.012, 0.17, 0.065, 0.008, mat="qu_ink_white")

    def washrooms(self):
        H, I = self.H, self.I
        for name, vs, wash, v0, end in (("washroom men", (23.0, 23.97, 24.94, 25.91), "back", 28.5, 3), ("washroom women", (21.75, 20.78, 19.81, 18.84), "front", 15.65, 0)):
            r = self[name]
            for i, v in enumerate(vs):
                I.wall_put(r, "wc_stall_end" if i == end else "wc_stall", "right", v, tint="#7a5a48")
            for u in (37.6, 40.0):
                I.wall_put(r, "basins_row", wash, u, tint="#d8d2c4")
            I.wall_put(r, "dispenser_towel", "left", 24.8 if wash == "back" else 19.6)
            H.lamps(r, (37.2, 40.2), (v0 - 1.8, v0 - 4.4) if wash == "back" else (v0 + 1.8, v0 + 4.4), 0.9)
        for v in (23.2, 24.1):
            I.wall_put(self["washroom men"], "urinal", "left", v)


def tables(F, r, rng, spots, top="qu_table_wood", chair="qu_chair_four", tint="#7c3322", q=0.70):
    """Round tables with chairs in a lounge: spots = (u, v, chairs)."""
    for u, v, n in spots:
        F.I.put(r, top, u, v)
        s0 = rng.uniform(0, 90)
        for k in range(n):
            a = s0 + 360 * k / n
            d = (math.sin(math.radians(a)), -math.cos(math.radians(a)))
            F.I.put(r, chair, u + d[0] * q, v + d[1] * q, a + 180 + rng.uniform(-10, 10), tint=tint, **({"tint2": "#2a2a2c"} if chair == "qu_chair_four" else {}))
            F.H.stuff(r, rng, u + d[0] * 0.36, v + d[1] * 0.36, a + 180, 0.74, 0.3)
