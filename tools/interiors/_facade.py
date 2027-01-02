"""Doors, windows, storeys and outline of every building, as the interiors need them.

Two halves:

- Recorder: used by tools/make_building_models.py --facades while it builds. It writes down what was
  really drawn: every door function is wrapped (WRAP below), and windows are read off the finished
  geometry (painted bays through the rectangles their atlas band registered, panes of plain glass as
  they are). So nothing about a facade is typed in twice, and a change of a front reaches the inside
  with the next `npm run buildings`.
- load(): what tools/make_interiors.py reads back: one Facade a building (class Facade, the `b` of
  docs/plan-interiors.md).

File: tools/interiors/facades.json, a head and one line per building. The head's `ways` are the places nothing may be
planted before (tools/streets/frontage.mjs): every door, the background houses' too, and every big door that goes up,
[x, y, nx, ny, half width, foot] each; its `plain` the doors of the background houses and their glass down to the
ground, before which nothing is stood (tools/bake_cover.mjs). Lines: Metres in the generator's own local
frame (x east, y NORTH; the game's z is -y), rounded to a millimetre for doors and a centimetre for
windows.
"""
import functools
import json
import math
import pathlib
import random
import sys

FILE = pathlib.Path(__file__).with_name("facades.json")
FRONTS = FILE.with_name("front-doors.json")        # the leaves of its doors: tools/bake_front_doors.mjs
VERSION = 1
FACE = 0.3                  # the walls are drawn this far outside the outline (WALL_OUT), a little more on tall ones

# ---- recording (runs inside the generator) -------------------------------------------------------


def _at(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def _eu(a, b):
    L = math.dist(a, b) or 1.0
    return ((b[0] - a[0]) / L, (b[1] - a[1]) / L)


def _chapel(area, note, pane):
    """The same for the functions that draw the chapel's own doorways and leaded glass (tools/closeup/chapel_theology.py), which use
    neither the kit's doors nor plain glass. pane: notes a window, as the upright rectangle round it."""
    A = area

    def doorway(p, _):
        c, half = p["o"][:2]
        w = p["w"].out(-A.RECESS - A.DOOR_LEAF)
        note(w.at(c), w.n, half, A.LANDING, A.DOOR_HEAD, "chapel_oak_wood", False, "landmark", "panel", 2)

    def box(w, o, sill):
        pane(w.at(o[0] - o[1]), w.at(o[0] + o[1]), sill, o[2] + o[3], w.n)

    def flank_glass(p, _):
        for c in p["mids"]:
            _, i = A.side_window(c)
            box(p["w"].out(-A.G.CHAPEL_WINDOW_DEEP), i, A.G.CHAPEL_WINDOW[1] + 0.22)

    def front_main(p, _):
        d = p["d"]
        c, w = A.great(d)[0][0], d.front.out(-A.RECESS - 0.35)
        box(w, (c, *A.GREAT_WINDOW), A.GREAT_SILL)
        for k in (-1, 0, 1):
            box(w, (c + k * A.LOW_LIGHTS[0], *A.LOW_LIGHTS[1:]), A.LOW_SILL)

    def river_main(p, _):
        d = p["d"]
        c, w = d.U1 - d.uc, d.river.out(-0.8)
        box(w, (c, A.ROSE_OUTER, A.G.CHAPEL_ROSE[0], A.ROSE_OUTER), A.G.CHAPEL_ROSE[0] - A.ROSE_OUTER)
        for k in (-1, 0, 1):
            box(w, (c + k * 1.5, 0.42, 6.3, 0.62), 4.78)

    return {"_doorway": doorway, "flank_glass": flank_glass, "front_main": front_main, "river_main": river_main}


def _wrappers(G, note, way):
    """{function name: maker of its note()s}. Each gets the call's bound arguments (a dict) and its
    result, and says where the clear opening is: centre on the wall, outward normal, half width,
    foot, head, leaf material, glazed?, what kind of door."""
    def add_door(p, c):
        if p["kind"] == "row" and c:       # the other kinds go through blk_doorway
            note(c, p["e"]["n"], min(0.75, p["e"]["L"] * 0.3), p["y_floor"], p["y_floor"] + 2.6, "door", False, "row")

    def blk_doorway(p, c):
        note(c, p["nrm"], p["hw"], p["y_floor"], p["y_floor"] + p["hgt"], p["leaf"], p["glazed"], "block")

    def blk_service_door(p, _):
        note(_at(p["a"], p["b"], p["t"]), p["nrm"], 0.42, p["y0"], p["y0"] + 2.18, "blk_service", False, "service")

    def ord_door(p, _):
        note(p["c"], p["nrm"], p["hw"], p["yf"], p["yf"] + p["h"], p["leaf"], False, "row")

    def row_door(p, _):
        arch = p["kind"] == "arch"
        note(p["c"], p["nrm"], p["hw"] + (0.18 if arch else 0), p["yf"], p["yf"] + p["h"] * (0.72 if arch else 1), "glass_dark" if arch else p["leaf"], arch, "row")

    def lma_leaves(p, _):
        _L, _e, nrm, P = p["F"]
        q = P(p["c"], 0, p["d"])
        note((q[0], -q[2]), nrm, p["hw"], p["y0"], p["y1"], p["leaf"], False, "landmark")

    def gsu_doors(p, _):
        _L, _e, nrm, P = p["F"]
        q = P(p["u"], 0, 0.0)
        note((q[0], -q[2]), nrm, p["hw"] - 0.1, 0.0, p["ht"] - 0.12, "gsu_frame", True, "landmark")

    def warren_doors(p, _):
        wl = p["wl"]
        for k in range(0, p["leaves"], 2):
            lw = (p["u1"] - p["u0"]) / p["leaves"]
            n = min(2, p["leaves"] - k)
            note(wl.xy(p["u0"] + lw * (k + n / 2), p["o0"]), wl.n, lw * n / 2 - 0.05, 0.0, p["h"], "lmb_frame_dark", True, "landmark")

    def named_west_door(p, _):
        note(p["w"].xy(p["uc"]), p["w"].n, p["hw"], p["y0"], p["yh"], p["leaf"], True, "landmark")

    def named_east_tudor_door(p, _):
        e = p["e"]
        note(_at(e["a"], e["b"], 0.5), e["n"], p["hw"], p["y_floor"], p["y_floor"] + p["spring"], "blk_leaf", False, "landmark")

    # the close-up kit (tools/closeup/kit.py): w is a Wall, u the middle
    def kit(width, glazed, leaves):
        def f(p, _):
            hw, y0, y1 = width(p)
            s = str(p.get("style", ""))
            look = "vision" if s == "vision" else "flush" if s in ("flush", "louvred") else "half" if s in ("half", "half9", "oval") else "glass" if glazed(p) else "panel"
            note(p["w"].at(p["u"]), p["w"].n, hw, y0, y1, p.get("mat", "door"), glazed(p), "kit", look, leaves(p), p.get("hand", ""))
        return f

    def gate(p, _):                        # not a door people are led to: only the way to it
        way(p["w"].at(p["r"].u), p["w"].n, p["r"].w / 2, p["r"].y0)

    glassy = lambda p: str(p.get("style", "")) in ("alum", "entrance", "frameless", "glazed", "french") or "glass" in str(p.get("style", ""))
    here = {"add_door": add_door, "blk_doorway": blk_doorway, "blk_service_door": blk_service_door, "ord_door": ord_door, "row_door": row_door,
            "lma_leaves": lma_leaves, "gsu_doors": gsu_doors, "warren_doors": warren_doors, "named_west_door": named_west_door,
            "named_east_tudor_door": named_east_tudor_door}
    there = {"overhead_door": gate, "door": kit(lambda p: (p["width"] * p["leaves"] / 2, p["y"], p["y"] + p["height"]), glassy, lambda p: p["leaves"]),
             "arched_door": kit(lambda p: (p["width"] / 2, p["y"], p["y"] + p["height"] * 0.8), lambda p: False, lambda p: p["leaves"]),
             "door_bank": kit(lambda p: (sum({"2": 2 * p["width"], "1": p["width"], "s": 0.0}[c] for c in p["plan"]) / 2, p["y"], p["y"] + p["height"]), glassy, lambda p: sum({"2": 2, "1": 1}.get(c, 0) for c in p["plan"]))}
    return here, there


class Recorder:
    """begin() before a building is drawn, end() after it; write() at the end."""

    def __init__(self, G, kit=None):
        """G: the generator's globals(), whose door functions are wrapped in place. kit: closeup.kit."""
        import inspect
        self.G, self.rows, self.ways, self.doors, self.panes, self.leads, self.on = G, [], [], [], [], [], False      # panes: openings before a sheet of glass; leads: the chapel's windows
        self.bare = {"doors": [], "windows": []}      # those of the background houses, in the shape of a row
        here, there = _wrappers(G, self._note, self._way)

        def wrap(fn, tell):
            sig = inspect.signature(fn)

            def wrapped(*a, **k):
                out = fn(*a, **k)
                p = sig.bind(*a, **k)
                p.apply_defaults()
                tell(p.arguments, out)
                return out
            wrapped.__doc__, wrapped.__name__ = fn.__doc__, fn.__name__
            return wrapped
        for name, tell in here.items():
            if name in G:
                G[name] = wrap(G[name], tell)
        chapel = sys.modules.get("closeup.chapel_theology")
        for name, tell in (_chapel(chapel, self._note, lambda *w: self.leads.append(w)) if chapel else {}).items():
            setattr(chapel, name, wrap(getattr(chapel, name), tell))
        parts = sys.modules.get("closeup.grammar_parts")
        if parts:                                    # the background houses' own doors
            parts.doorway = wrap(parts.doorway, lambda p, _: self._way(p["w"].p(p["s"]), p["w"].n, min(p["wide"], p["room"] - 0.3) / 2, p["y"]))
        for name, tell in there.items():
            old = getattr(kit, name, None)
            if old is None:
                continue
            new = wrap(old, tell)
            for mod in [m for k, m in sys.modules.items() if k.split(".")[0] == "closeup" and m]:   # also where an area imported it by name
                for k, v in list(vars(mod).items()):
                    if v is old:
                        setattr(mod, k, new)
        self._fronts()

    def _fronts(self):
        """The fronts of closeup/kenmore_front.py: a wall with real openings before one sheet of glass. The openings are the
        windows, not the sheet; and its pairs of glazed doors."""
        def put(old, tell):
            def wrapped(*a, **k):
                out = old(*a, **k)
                if self.on:
                    tell(a, k, out)
                return out
            wrapped.__doc__, wrapped.__name__ = old.__doc__, old.__name__
            for mod in [m for k, m in sys.modules.items() if k.split(".")[0] == "closeup" and m]:
                for k, v in list(vars(mod).items()):
                    if v is old:
                        setattr(mod, k, wrapped)

        def holes(a, k, out):
            f, depth = a[1], k.get("depth", a[8] if len(a) > 8 else 0.15)
            if k.get("back", True):
                for s0, s1, y0, y1 in out:
                    self.panes += [(f.at(p, -depth), f.at(q, -depth), y0, y1) for p, q in f.pieces(s0, s1)]

        def pair(a, k, _):
            names = ("T", "f", "s", "o", "y", "width", "height", "mat")
            p = {"y": 0.0, "width": 1.9, "height": 2.35, "mat": "painted_3a3f44", **dict(zip(names, a)), **k}
            q0, q1 = (p["f"].at(p["s"] + d, p["o"]) for d in (-0.1, 0.1))
            t = _eu(q0, q1)
            self._note(p["f"].at(p["s"], p["o"]), (t[1], -t[0]), p["width"] / 2, p["y"], p["y"] + p["height"], p["mat"], True, "block", "glass", 2)
        def street_door(a, k, _):                    # west_front.py: a leaf in the wall or in a sheet of glass
            p = {"width": 1.0, "h": 2.3, "mat": "wf_frame_dark", "glazed": True, **dict(zip(("s", "w", "u", "width", "h", "mat", "glazed"), a)), **k}
            self._note(p["w"].at(p["u"]), p["w"].n, p["width"] / 2, 0.0, p["h"], p["mat"], p["glazed"], "kit", "glass" if p["glazed"] else "flush", 1)

        def shop_doors(a, k, _):                     # west_small.py: glazed leaves in a hole of the shop front
            p = {"y": small.FLOOR, "frame": "ws_grey_door", **dict(zip(("mesh", "ctx", "w", "u", "o", "leaves", "width", "height", "y", "frame"), a)), **k}
            self._note(p["w"].at(p["u"], p["o"]), p["w"].n, p["leaves"] * p["width"] / 2, p["y"], p["y"] + p["height"], p["frame"], True, "kit", "glass", p["leaves"])

        def lobby_doors(a, k, _):                    # cds.py: pairs of glazed leaves in the lobby's glass
            w, u, pairs, leaf = a[2], a[3], a[4], cds.LEAF
            for i in range(pairs):
                at = u + (i - (pairs - 1) / 2) * (2 * leaf + 0.12)
                self._note(w.at(at), w.n, leaf, 0.0, cds.HEAD, "cds_doorframe", True, "kit", "glass", 2)

        def hotel_doors(a, k, _):                    # kenmore_hotel.py: leaves in the arches of the ground floor
            p = {"height": 2.3, **dict(zip(("T", "f", "s", "o", "leaves", "mat", "height"), a)), **k}
            q0, q1 = (p["f"].at(p["s"] + d, p["o"]) for d in (-0.1, 0.1))
            t = _eu(q0, q1)
            self._note(p["f"].at(p["s"], p["o"]), (t[1], -t[0]), 0.475 * p["leaves"] - 0.02, 0.02, p["height"], p["mat"], True, "block", "glass", p["leaves"])

        def upper_door(a, k, _):                     # comm_shops.py: the shop door over the steps, 0.3 m back in its wall
            p = dict(zip(("mesh", "ctx", "b", "h", "facade", "blank", "top"), a), **k)
            if p["b"].ref in shops.EATING:           # the other shops have no room behind the glass yet
                w = p["h"]["walls"][4]
                self._note(w.at(p["h"]["door_u"], -0.3), w.n, 0.48, shops.MAIN, shops.MAIN + 2.06, shops.HOUSES[p["b"].ref]["up"]["frame"], True, "block", "glass", 1)

        def deck_door(a, k, _):                      # comm_shops.py: a pane of the last bay of a shop under the car park
            p = dict(zip(("mesh", "ctx", "w", "a", "c", "y1", "which", "k", "n", "brick"), a), **k)
            if p["k"] == p["n"] - 1:
                x, L = p["a"] + 0.35, (p["c"] - p["a"] - 0.7) / 4
                self._note(p["w"].at(x + L * (2.5 if p["which"] == "C" else 1.5)), p["w"].n, L / 2 - 0.1, 0.0, 2.36, shops.DECK[p["which"]]["frame"], True, "block", "glass", 1)
        front, ken = sys.modules.get("closeup.kenmore_front"), sys.modules.get("closeup.kenmore")
        cds = sys.modules.get("closeup.cds")
        if cds:
            put(cds.doors, lobby_doors)
        west, small = sys.modules.get("closeup.west_front"), sys.modules.get("closeup.west_small")
        if west:
            put(west.door, street_door)
        if small:
            put(small.glass_doors, shop_doors)
        hotel, shops = sys.modules.get("closeup.kenmore_hotel"), sys.modules.get("closeup.comm_shops")
        if hotel:
            put(hotel.doors, hotel_doors)
        if shops:
            put(shops.house, upper_door)
            put(shops.deck_shop, deck_door)
        if front:
            put(front.holes, holes)
        if ken:
            put(ken.pair, pair)

    def _way(self, c, n, hw, y0):
        if y0 < 1.9 and not any(math.dist(o[:2], c) < 0.6 for o in self.ways[-40:]):
            self.ways.append([round(v, 2) for v in (c[0], c[1], n[0], n[1], hw, y0)])

    def _note(self, c, n, hw, y0, y1, leaf, glazed, kind, look="", leaves=0, hand=""):
        if y0 < -0.8:                                # a door of the basement, down on lower ground (auto_row._service_door): it stays shut
            return
        self._way(c, n, hw, y0)
        if not self.on:                              # a background house: its row is not written
            return
        d = [c[0], c[1], n[0], n[1], hw, y0, y1, leaf, bool(glazed), kind, look, leaves, hand]
        for i, o in enumerate(self.doors):           # drawn twice: near and far copies, or a close-up door over a plain one, which is then what one sees
            if math.dist(o[:2], c) < 0.6 and abs(o[5] - y0) < 0.6 and o[2] * n[0] + o[3] * n[1] > 0.7:
                if kind == "kit" and o[9] != "kit":
                    self.doors[i] = d
                return
        self.doors.append(d)

    def begin(self):
        self.doors, self.panes, self.leads, self.on = [], [], [], True

    # -- after the building is drawn ------------------------------------------------------------

    def end(self, mesh, b, ctx, vols, kind, top):
        self.on = False
        G = self.G
        walls, glass, front, ups, holed = [], [], [], [], {}     # holed: the triangles of faces with openings in them, {place in front: [...]}
        nb, tw, bh = G["NBANDS"], G["TEX_W"], G["BAND_H"]
        for tier, x in (("main", mesh), ("detail", mesh.detail), ("close", mesh.close)):
            for m, q in x.prims.items():
                v0, k0, at = ctx.start[tier].get(m, (0, 0, 0))
                pane = "glass" in m and not any(x in m for x in ("rail", "under", "blind"))
                if tier != "main" and not pane:
                    continue
                v = v0
                for n in q.polys[k0:]:
                    P, N, i0 = q.pos[v * 3:(v + n) * 3], q.nrm[v * 3:v * 3 + 3], at
                    while at < len(q.idx) and q.idx[at] < v + n:
                        at += 1
                    if N[1] > 0.9 and tier == "main" and n >= 3:
                        ups.append((max(P[1::3]), [(P[i], -P[i + 2]) for i in range(0, 3 * n, 3)] if n <= 12 else None))
                    elif abs(N[1]) < 0.1 and n >= 3:
                        xs, ys = [(P[i], -P[i + 2]) for i in range(0, 3 * n, 3)], P[1::3]
                        nx, ny = N[0], -N[2]
                        L = math.hypot(nx, ny) or 1.0
                        nx, ny = nx / L, ny / L
                        t = (-ny, nx)                         # along the wall: outside is on the right of it
                        s = [p[0] * t[0] + p[1] * t[1] for p in xs]
                        i, j = s.index(min(s)), s.index(max(s))
                        if s[j] - s[i] > 0.05 and max(ys) - min(ys) > 0.05:
                            f = (xs[i], xs[j], min(ys), max(ys), nx, ny)
                            if tier == "main":
                                if n > 4:
                                    pts = [(math.dist(xs[k], xs[i]) if k != i else 0.0, ys[k]) for k in range(n)]
                                    holed[len(front)] = [[pts[x - v] for x in q.idx[k:k + 3]] for k in range(i0, at, 3)]
                                front.append(f)
                            if pane and n > 3 and s[j] - s[i] > 0.25 and f[3] - f[2] > 0.3:      # (a triangle: the end of a skylight on the roof)
                                glass.append(f)
                            if q.uv is not None and n == 4 and tier == "main":
                                uv = q.uv[v * 2:(v + 4) * 2]
                                u0, u1, v0_, v1_ = min(uv[0::2]), max(uv[0::2]), min(uv[1::2]), max(uv[1::2])
                                if u1 - u0 > 0.02 and v1_ > v0_:
                                    if uv[2 * i] > uv[2 * j]:
                                        u0, u1 = u1, u0
                                    walls.append((*f, u0, u1, v0_, v1_))
                    v += n
        win = []
        for a, bb, y0, y1, nx, ny, u0, u1, va, vb in walls:      # va: the top row, vb: the bottom row
            band = int((va + vb) / 2 * nb)
            for px0, py0, px1, py1 in G["WINDOWS"].get(band, ()):
                r0, r1 = va * nb - band, vb * nb - band          # rows of the band this quad shows, 0..1 downwards
                w0, w1 = py0 / bh, py1 / bh
                w0, w1 = max(w0, r0), min(w1, r1)
                if w1 - w0 < 0.08:
                    continue
                yt, yb = y1 - (y1 - y0) * (w0 - r0) / (r1 - r0), y1 - (y1 - y0) * (w1 - r0) / (r1 - r0)
                lo, hi = min(u0, u1), max(u0, u1)
                for i in range(int(math.floor(lo)), int(math.ceil(hi))):
                    c0, c1 = max(lo, i + px0 / tw), min(hi, i + px1 / tw)
                    part = band == G["B_SHOP"] and lo > i + px0 / tw - 0.002 and hi < i + px1 / tw + 0.002      # a shop's glass that goes on round a corner, in pieces
                    if c1 - c0 < 0.5 * (px1 - px0) / tw and not part:
                        continue
                    t0, t1 = sorted(((c0 - u0) / (u1 - u0), (c1 - u0) / (u1 - u0)))
                    p, q = _at(a, bb, t0), _at(a, bb, t1)
                    if math.dist(p, q) > 0.25:
                        win.append((p, q, yb, yt, nx, ny, 0))
        glass = [g for g in glass if not any(self._behind(g, h) for h in self.panes)]        # a sheet behind openings: the openings
        glass += [(p, q, y0, y1, *(lambda t: (t[1], -t[0]))(_eu(p, q))) for p, q, y0, y1 in self.panes]
        win += [(a, bb, y0, y1, nx, ny, 1) for a, bb, y0, y1, nx, ny in glass]
        win = self._seen(win, front, holed) + [(a, bb, y0, y1, *n, 1) for a, bb, y0, y1, n in self.leads]
        doors = [self._door(d, ups, front) for d in self.doors]
        vs = []
        for v in vols:
            r = [[round(x, 3), round(y, 3)] for x, y in v.rings[0]]
            vs.append({"ring": r, "holes": [[[round(x, 3), round(y, 3)] for x, y in h] for h in v.rings[1:]], "base": round(v.base, 2), "top": round(v.top, 2),
                       "levels": v.levels, "use": v.use, "style": v.style, "ys": self._ys(v)})
        cm = lambda x: round(x, 2)
        self.rows.append({"ref": b.ref, "name": b.name, "kind": kind or getattr(vols[0], "otype", None) or "generic", "landmark": bool(kind),
                          "context": bool(b.context), "street": b.tags.get("addr:street"), "height": round(top, 2), "volumes": vs,
                          "doors": doors,
                          # [x0, y0, x1, y1, foot, head, glass?]: left to right seen from inside, outside is on the right of 0 -> 1
                          "windows": [[cm(p[0]), cm(p[1]), cm(q[0]), cm(q[1]), cm(y0), cm(y1), g] for p, q, y0, y1, nx, ny, g in win]})

    def plain(self, mesh, ctx):
        """The doors of a background house and its glass down to the ground; it has no inside: only so that nothing is stood before
        them (tools/bake_cover.mjs). Read off what was drawn: a leaf is an upright board as high and wide as a door."""
        G = self.G
        nb, tw, bh = G["NBANDS"], G["TEX_W"], G["BAND_H"]
        for tier, x in (("main", mesh), ("detail", mesh.detail)):
            for m, q in x.prims.items():
                v, k0, _ = ctx.start[tier].get(m, (0, 0, 0))
                for n in q.polys[k0:]:
                    P, N, v = q.pos[v * 3:(v + n) * 3], q.nrm[v * 3:v * 3 + 3], v + n
                    if n != 4 or abs(N[1]) > 0.1:
                        continue
                    xs, ys = [(P[i], -P[i + 2]) for i in range(0, 12, 3)], P[1::3]
                    t = (N[2], N[0])                      # along the wall: outside is on the right of it
                    s = [p[0] * t[0] + p[1] * t[1] for p in xs]
                    i, j, y0, y1 = s.index(min(s)), s.index(max(s)), min(ys), max(ys)
                    a, b, L = xs[i], xs[j], s[j] - s[i]
                    if tier == "detail" and 0.8 < L < 1.9 and 1.7 < y1 - y0 < 2.5 and y0 < 1.6:
                        c = _at(a, b, 0.5)
                        if not any(math.dist(c, d[:2]) < 0.4 for d in self.bare["doors"][-8:]):
                            self.bare["doors"].append([round(c[0], 2), round(c[1], 2), 0, 0, round(L / 2, 2), round(y0, 2)])
                    elif tier == "main" and q.uv is not None and y0 < 0.8:
                        uv = q.uv[(v - 4) * 2:v * 2]
                        u0, u1, va, vb = uv[2 * i], uv[2 * j], min(uv[1::2]), max(uv[1::2])
                        if abs(u1 - u0) < 0.02 or vb <= va:
                            continue
                        band = int((va + vb) / 2 * nb)
                        for px0, _y, px1, py1 in G["WINDOWS"].get(band, ()):
                            low = y1 - (y1 - y0) * (py1 / bh - va * nb + band) / ((vb - va) * nb)
                            for u in range(math.floor(min(u0, u1)), math.ceil(max(u0, u1))) if low < 0.55 else ():
                                f, g = sorted((min(1.0, max(0.0, (u + px / tw - u0) / (u1 - u0))) for px in (px0, px1)))
                                if (g - f) * L > 0.25:
                                    self.bare["windows"].append([round(c, 2) for c in (*_at(a, b, f), *_at(a, b, g), low)])

    @staticmethod
    def _behind(g, h):
        """Is the pane g the sheet in which the opening h lies?"""
        a, b, y0, y1, nx, ny = g
        p, q, h0, h1 = h
        m, L, t = _at(p, q, 0.5), math.dist(a, b), _eu(a, b)
        s = (m[0] - a[0]) * t[0] + (m[1] - a[1]) * t[1]
        return -0.05 < s < L + 0.05 and y0 < (h0 + h1) / 2 < y1 and abs((m[0] - a[0]) * nx + (m[1] - a[1]) * ny) < 0.06

    def _ys(self, v):
        G = self.G
        if getattr(v, "floors_at", None):                  # a building drawn whole says where its floors and its roof are
            return [round(y, 2) for y in v.floors_at]
        try:
            if getattr(v, "ord", None) is not None and hasattr(v, "otype"):
                return [round(y, 2) for y in G["ord_storeys"](v, v.top + G["ROOF_UP"] + 0.9 - v.parapet)[0]]
            return [round(y, 2) for y in G["storey_lines"](v, v.base, v.top)]
        except Exception:                                  # a landmark's volume without what those need
            n = max(1, int(v.levels or 1))
            return [round(v.base + (v.top - v.base) * k / n, 2) for k in range(n + 1)]

    @staticmethod
    def _seen(win, front, holed={}):
        """Without the windows that something of the building stands in front of (a bow, an oriel, a door case)
        and without repeats."""
        cell, grid = 3.0, {}
        for k, (a, b, y0, y1, nx, ny) in enumerate(front):
            n = max(1, int(math.dist(a, b) / cell * 1.5))
            for g in {(int(p[0] // cell), int(p[1] // cell)) for p in (_at(a, b, i / n) for i in range(n + 1))}:
                grid.setdefault(g, []).append(k)
        out, seen = [], set()
        for w in win:
            p, q, y0, y1, nx, ny, g = w
            c, yc = _at(p, q, 0.5), (y0 + y1) / 2
            key = (round(c[0] * 8), round(c[1] * 8), round(yc * 8), round(nx * 4), round(ny * 4))
            if key in seen:
                continue
            seen.add(key)
            hidden = False
            near = set()
            for d in (0.3, 1.4):
                gx, gy = (c[0] + nx * d) // cell, (c[1] + ny * d) // cell
                for i in (-1, 0, 1):
                    for j in (-1, 0, 1):
                        near.update(grid.get((int(gx) + i, int(gy) + j), ()))
            for k in near:
                a, b, f0, f1, mx, my = front[k]
                along = nx * mx + ny * my
                if not f0 < yc < f1 or along < 0.25:
                    continue
                d = ((a[0] - c[0]) * mx + (a[1] - c[1]) * my) / along      # how far in front
                if not 0.2 < d < 1.8:
                    continue
                h = (c[0] + nx * d, c[1] + ny * d)
                L = math.dist(a, b)
                s = ((h[0] - a[0]) * (b[0] - a[0]) + (h[1] - a[1]) * (b[1] - a[1])) / L
                if 0 < s < L and (k not in holed or any(_inside(t, (s, yc)) for t in holed[k])):
                    hidden = True
                    break
            if not hidden:
                out.append(w)
        return out

    def _door(self, d, ups, front):
        """The door with its steps: [distance from the wall, height] of what one walks up outside."""
        x, y, nx, ny, hw, y0, y1, leaf, glazed, kind, look, leaves, hand = d
        steps = []
        if y0 > 0.25:
            near = [(h, r) for h, r in ups if r and 0.05 < h < y0 + 0.12 and any((p[0] - x) ** 2 + (p[1] - y) ** 2 < 36 for p in r)]
            k = 0
            while k < 60:
                o = 0.25 + k * 0.1
                p = (x + nx * o, y + ny * o)
                h = max((h for h, r in near if _inside(r, p)), default=0.0)
                steps.append(h)
                if h == 0.0 and k > 3:
                    break
                k += 1
        run = 0.25 + 0.1 * (len(steps) - 1) if steps else 0.0
        if steps and max(steps) < 0.05:
            run = 0.0
        return [round(x, 3), round(y, 3), round(nx, 5), round(ny, 5), round(hw * 2, 3), round(y0, 3), round(y1, 3), self._hex(leaf), glazed, kind, round(run, 2),
                round(self._recess(x, y, nx, ny, y0, front), 2), look, leaves, hand]

    def _hex(self, m):
        c = self.G["PLAIN"].get(m)
        if not c:
            return "#3a3432"
        return "#" + "".join(f"{max(0, min(255, round(v if max(c) > 1 else v * 255))):02x}" for v in c[:3])

    @staticmethod
    def _recess(x, y, nx, ny, y0, front):
        """How far the door stands back behind the front it is in: the nearest face beside it and in front of it."""
        best = 0.0
        for a, b, f0, f1, mx, my in front:
            if nx * mx + ny * my < 0.95 or not f0 < y0 + 1.4 < f1 or math.dist(a, b) < 0.5:
                continue
            d = (a[0] - x) * nx + (a[1] - y) * ny
            if 0.35 < d < 4.0 and min(math.dist(a, (x, y)), math.dist(b, (x, y))) < 4.5:
                best = d if not best else min(best, d)
        return best

    def write(self, path=FILE):
        with open(path, "w", newline="\n") as f:
            f.write(json.dumps({"version": VERSION, "buildings": len(self.rows), "ways": self.ways, "plain": self.bare}, separators=(",", ":")) + "\n")
            for r in self.rows:
                f.write(json.dumps(r, separators=(",", ":")) + "\n")
        return pathlib.Path(path).stat().st_size


def _inside(ring, p):
    if not ring:
        return False
    c, (x, y), (bx, by) = False, p, ring[-1]
    above = by > y
    for ax, ay in ring:
        if (ay > y) != above:
            above = not above
            if x < (bx - ax) * (y - ay) / (by - ay) + ax:
                c = not c
        bx, by = ax, ay
    return c


# ---- reading (runs in make_interiors.py): one building, in its own plan ------------------------------

def _seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy or 1.0)))
    return math.dist(p, (a[0] + dx * t, a[1] + dy * t))


def h32(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) & 0xFFFFFFFF
    return h


class Volume:
    """One box of the massing: ring (plan, counter-clockwise), base, top, its storey lines and use."""

    def __init__(self, ring, base, top, use, style, levels, storeys):
        self.ring, self.base, self.top, self.use, self.style, self.levels, self.storeys = ring, base, top, use, style, levels, storeys


class Door:
    """A door of the facade: u, v the middle of its foot on the leaf's plane; w, h the clear opening;
    y the threshold; facing the way out (rot); leaf its colour; glazed; run the depth of the steps
    outside; recess how far it stands back behind the front; main: the front door; look (panel, half,
    glass, vision, flush; "" unknown), leaves (0 unknown), hand (l or r: the hinged side from outside)."""

    def __init__(self, i, u, v, w, h, y, facing, leaf, glazed, kind, run, recess, look="", leaves=0, hand=""):
        self.i, self.u, self.v, self.w, self.h, self.y, self.facing = i, u, v, w, h, y, facing
        self.leaf, self.glazed, self.kind, self.run, self.recess, self.main = leaf, glazed, kind, run, recess, False
        self.look, self.leaves, self.hand = look, leaves, hand
        self.front = None                      # its leaves as they are drawn outdoors: dict(w, face, frame, leaves, groups, parts, mats) of front-doors.json

    def pairs(self):
        """A bank of doors with posts between them: each pair (or single door) as a door of its own. Else itself alone."""
        F = self.front
        if not F or not F.get("groups"):
            return [self]
        out, f = [], math.radians(self.facing)
        for g, (a, b) in enumerate(F["groups"]):
            m = (a + b) / 2000                 # to the right of who stands outside: against u of who looks out
            d = Door(self.i, self.u + math.cos(f) * m, self.v + math.sin(f) * m, (b - a) / 1000, self.h, self.y, self.facing, self.leaf, self.glazed, self.kind, self.run, self.recess, self.look, 2, self.hand)
            d.main = self.main
            d.front = {**F, "w": b - a, "leaves": [[p, s - (a + b) / 2] for p, s, k in F["leaves"] if k == g], "groups": None}
            out.append(d)
        return out

    def __repr__(self):
        return f"Door({self.i}: u={self.u:.2f} v={self.v:.2f} w={self.w:.2f} h={self.h:.2f} y={self.y:.2f} facing={self.facing:.0f} {self.kind}{' main' if self.main else ''})"


class Window:
    """A pane of the facade: u, v the middle of its foot on the drawn wall face, w wide, y0 to y1."""

    def __init__(self, i, u, v, w, y0, y1, facing, kind, storey):
        self.i, self.u, self.v, self.w, self.y0, self.y1, self.facing, self.kind, self.storey = i, u, v, w, y0, y1, facing, kind, storey

    def __repr__(self):
        return f"Window({self.i}: u={self.u:.2f} v={self.v:.2f} w={self.w:.2f} y={self.y0:.2f}..{self.y1:.2f} facing={self.facing:.0f} storey={self.storey} {self.kind})"


def _ring_area(r):
    return sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r))) / 2


class Facade:
    """The `b` of a module's build(I, b): see docs/plan-interiors.md, "The building"."""

    def __init__(self, row, front=None):
        self.row = row
        self.ref, self.name, self.kind, self.height = row["ref"], row["name"], row["kind"], row["height"]
        self.landmark, self.context, self.street = row["landmark"], row["context"], row["street"]
        self.use, self.style, self.levels = row["volumes"][0]["use"], row["volumes"][0]["style"], row["volumes"][0]["levels"]
        ds = row["doors"]
        ground = [v for v in row["volumes"] if v["base"] < 0.5] or row["volumes"]
        big = max(ground, key=lambda v: abs(_ring_area(v["ring"])))
        # the front: the main door's wall, or the longest edge when no door is drawn
        if front is not None and not isinstance(front, tuple):
            nx, ny = math.sin(math.radians(front)), math.cos(math.radians(front))      # a compass bearing the front looks to
            main = None
        else:
            main = front[1] if front else max(range(len(ds)), key=lambda i: (ds[i][9] != "service", round(ds[i][4] * (ds[i][6] - ds[i][5]), 1), -i), default=None)
            if main is not None:
                nx, ny = ds[main][2], ds[main][3]
            else:
                r = big["ring"]
                if _ring_area(r) < 0:
                    r = r[::-1]
                i = max(range(len(r)), key=lambda i: math.dist(r[i - 1], r[i]))
                ex, ey = _eu(r[i - 1], r[i])
                nx, ny = ey, -ex
        # the outline's own edge gives the direction exactly
        best = None
        for v in row["volumes"]:
            r = v["ring"] if _ring_area(v["ring"]) > 0 else v["ring"][::-1]
            for i in range(len(r)):
                L = math.dist(r[i - 1], r[i])
                ex, ey = _eu(r[i - 1], r[i])
                if L > 1 and ey * nx - ex * ny > 0.995 and (best is None or L > best[0]):
                    best = (L, ey, -ex)
        if best:
            nx, ny = best[1], best[2]
        self._v, self._u = (-nx, -ny), (-ny, nx)           # into the building; to the right of somebody looking in
        pts = [p for v in row["volumes"] for p in v["ring"]]
        dot = lambda p, d: p[0] * d[0] + p[1] * d[1]
        u0, v0 = min(dot(p, self._u) for p in pts), min(dot(p, self._v) for p in pts)
        self._o = (self._u[0] * u0 + self._v[0] * v0, self._u[1] * u0 + self._v[1] * v0)
        self.W, self.D = max(dot(p, self._u) for p in pts) - u0, max(dot(p, self._v) for p in pts) - v0
        self.x, self.z = self._o[0], -self._o[1]
        self.yaw = math.atan2(self._u[1], self._u[0])      # Object3D.rotation.y of the plan in the game
        ccw = lambda r: r if _ring_area(r) > 0 else r[::-1]
        self.volumes = [Volume(ccw([self._plan(p) for p in v["ring"]]), v["base"], v["top"], v["use"], v["style"], v["levels"], v["ys"]) for v in row["volumes"]]
        self.outline = self.volumes[row["volumes"].index(big)].ring
        self.storeys = [max(0.0, y) if k == 0 else y for k, y in enumerate(big["ys"])]
        self.doors = [Door(i, *self._plan(d), d[4], d[6] - d[5], d[5], self._rot(d[2], d[3]), *d[7:]) for i, d in enumerate(ds)]
        for d in self.doors:
            d.front = row.get("fronts", {}).get(str(d.i))
            if d.front:
                d.w, d.h = d.front["w"] / 1000, d.front.get("h", d.h * 1000) / 1000
        if main is not None:
            self.doors[main].main = True
            self.doors.sort(key=lambda d: (not d.main, d.i))
        for i, d in enumerate(self.doors):
            d.i = i
        self.windows = []
        for i, w in enumerate(row["windows"]):
            a, c = self._plan(w[:2]), self._plan(w[2:4])
            eu = _eu(w[:2], w[2:4])
            yc = (w[4] + w[5]) / 2
            k = next((k for k in range(len(self.storeys) - 1) if yc < self.storeys[k + 1]), len(self.storeys) - 1)
            self.windows.append(Window(i, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, math.dist(a, c), w[4], w[5], self._rot(eu[1], -eu[0]), "glass" if w[6] else "window", k))
        self.windows = [w for w in self.windows if not self._skylight(w)]      # (the others keep their numbers)

    def _skylight(self, w):
        """Is this the glazed gable end of a skylight (kit.skylight of the outsides)? They come in pairs, back to back on a flat
        roof: the same low pane twice, a skylight's length apart. Taken for windows they made an attic floor on top of the roof."""
        if w.kind != "glass" or w.y1 - w.y0 > 0.7:
            return False
        f = math.radians(w.facing)
        n = (math.sin(f), -math.cos(f))
        for o in self.windows:
            if o is w or o.kind != "glass" or abs(o.y0 - w.y0) > 0.02 or abs(o.y1 - w.y1) > 0.02 or abs(o.w - w.w) > 0.04 or abs((o.facing - w.facing) % 360 - 180) > 2:
                continue
            x, y = w.u - o.u, w.v - o.v
            if 0.5 < x * n[0] + y * n[1] < 3.6 and abs(x * n[1] - y * n[0]) < 0.06:
                return True
        # one alone, its other end hidden behind a chimney: a strip of glass that stands on a roof, away from every wall
        at = [v for v in self.volumes if _inside(v.ring, (w.u, w.v))]
        near = lambda v: min(_seg_dist((w.u, w.v), v.ring[i - 1], v.ring[i]) for i in range(len(v.ring))) < 0.5
        return w.y1 - w.y0 < 0.42 and bool(at) and all(v.top < w.y0 for v in at) and not any(near(v) for v in self.volumes)

    def _plan(self, p):
        q = (p[0] - self._o[0], p[1] - self._o[1])
        return (q[0] * self._u[0] + q[1] * self._u[1], q[0] * self._v[0] + q[1] * self._v[1])

    def _rot(self, nx, ny):
        """The rot (0 to the street, 90 to the right) of a direction in the generator's frame."""
        u, v = nx * self._u[0] + ny * self._u[1], nx * self._v[0] + ny * self._v[1]
        return round(math.degrees(math.atan2(u, -v)), 2) % 360

    def world(self, u, v):
        x, y = self._o[0] + self._u[0] * u + self._v[0] * v, self._o[1] + self._u[1] * u + self._v[1] * v
        return (x, -y)

    def local(self, x, z):
        return self._plan((x, -z))

    def rng(self, tag=""):
        return random.Random(h32(f"{self.ref}|{tag}"))

    def inset(self, d=0.35, ring=None):
        """The outline moved d inwards, edge by edge."""
        r = ring or self.outline
        n, out = len(r), []
        for i in range(n):
            a, b, c = r[i - 1], r[i], r[(i + 1) % n]
            e, f = _eu(a, b), _eu(b, c)
            n0, n1 = (-e[1], e[0]), (-f[1], f[0])          # inwards of a counter-clockwise ring
            k = 1 + n0[0] * n1[0] + n0[1] * n1[1]
            if k < 0.05:
                out.append((b[0] + n0[0] * d, b[1] + n0[1] * d))
            else:
                out.append((b[0] + (n0[0] + n1[0]) * d / k, b[1] + (n0[1] + n1[1]) * d / k))
        return out

    def area(self, floor=0, d=0.35):
        """The largest rectangle in the plan's own directions that keeps d away from the outline."""
        r = self.inset(d)
        us, vs = sorted({round(p[0], 3) for p in r}), sorted({round(p[1], 3) for p in r})
        us = sorted({*us, *(us[0] + (us[-1] - us[0]) * k / 12 for k in range(13))})
        vs = sorted({*vs, *(vs[0] + (vs[-1] - vs[0]) * k / 12 for k in range(13))})
        nu, nv = len(us) - 1, len(vs) - 1
        full = [[self._cell(r, us[i], vs[j], us[i + 1], vs[j + 1]) for i in range(nu)] for j in range(nv)]
        best, at, high = 0.0, None, [0] * nu
        for j in range(nv):
            for i in range(nu):
                high[i] = high[i] + 1 if full[j][i] else 0
            for i in range(nu):
                h = high[i]
                for k in range(i, nu):
                    h = min(h, high[k])
                    if not h:
                        break
                    a = (us[k + 1] - us[i]) * (vs[j + 1] - vs[j + 1 - h])
                    if a > best + 1e-9:
                        best, at = a, (us[i], vs[j + 1 - h], us[k + 1], vs[j + 1])
        return at

    @staticmethod
    def _cell(r, u0, v0, u1, v1):
        e = 1e-3
        if not all(_inside(r, p) for p in ((u0 + e, v0 + e), (u1 - e, v0 + e), (u1 - e, v1 - e), (u0 + e, v1 - e))):
            return False
        return not any(u0 + e < p[0] < u1 - e and v0 + e < p[1] < v1 - e for p in r)


@functools.lru_cache(maxsize=1)
def _all():
    return load()


@functools.lru_cache(maxsize=64)
def _of(ref, front):
    return Facade(_all()[ref], front)


ASKED = set()                                              # refs given to of(): what else a building is made from (_cache.py)


def of(ref, front=None):
    """The facade of another building, for a way into it: front as in the FRONT of the module that draws it."""
    ASKED.add(ref)
    return _of(ref, front)


def load(path=FILE):
    """{ref: the building's row} of facades.json."""
    with open(path) as f:
        head = json.loads(f.readline())
        if head.get("version") != VERSION:
            raise SystemExit("facades.json is of another version: run npm run buildings")
        rows = {r["ref"]: r for r in map(json.loads, f)}
    if FRONTS.exists():
        F = json.loads(FRONTS.read_text())
        for at, d in F["doors"].items():
            ref, i = at.split("#")
            if ref in rows:                    # (with the row, so that the cache sees a change of it)
                s, row = d.get("shift", 0) / 1000, rows[ref]["doors"][int(i)]
                row[0], row[1] = row[0] - s * row[3], row[1] + s * row[2]      # beside a light, not in the middle of both
                rows[ref].setdefault("fronts", {})[i] = {**d, "parts": {p[0]: F["parts"][p[0]] for p in d["leaves"]}, "mats": F["mats"]}
    return rows
