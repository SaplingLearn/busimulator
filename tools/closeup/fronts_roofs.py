"""Bare roofs: what lies and stands on the large flat roofs, for whoever looks down on them.

generic_roofs.tops() hands every finished building of the campus to dress() (backdrop houses do not come here). It looks
for the level sheets of roof on the main mesh, whoever drew them, and for what stands on them already, and puts in between:

    on the sheet     seams of the membrane, a bare strip along the edge of a gravel roof, the membrane turned up
                     the parapet, repairs, drains in their sumps, walk pads from the way up to the units
    standing on it   hatches, packaged units with their fans, gas pipe and ducts, exhaust fans, vent pipes, skylights;
                     fans and curbs for the plain boxes the generator left there
    solar panels     on the five roofs that have them, by the number of modules the university publishes

All of it is on the detail tier in materials named aloft_*: src/buildings.js keeps those in parts of their own, drawn only when
the eye is above the street (ALOFT in src/main.js). From the pavement a parapet hides them, so there they cost nothing, and
the main mesh stays as it was. Nothing that shows from the street may be made of aloft_*; what does is risers() in generic_roofs.py.

Only the solar arrays and the planted roof are known (refs/survey/bare-roofs.md). The rest is what such roofs have in Boston, by rule and
seed: ESTIMATE. Costs: 120 to 900 triangles a roof, the arrays 2 a module.
"""
import math

from . import kit as K

G = None

PLAIN = {
    "aloft_roof_seam_dark": (62, 62, 64), "aloft_roof_seam_pale": (124, 124, 120),
    "aloft_roof_skirt_dark": (68, 68, 70), "aloft_roof_skirt_pale": (188, 188, 183), "aloft_roof_edge": (82, 81, 79),
    "aloft_roof_patch_dark": (66, 66, 69), "aloft_roof_patch_pale": (186, 186, 181), "aloft_roof_patch_gravel": (96, 93, 89),
    "aloft_roof_patch_shade": (128, 128, 126), "aloft_mech": (156, 158, 160),
    "aloft_pad": (112, 111, 107), "aloft_pad_pale": (120, 121, 119), "aloft_sump": (86, 85, 83), "aloft_dark": (38, 39, 41), "aloft_curb": (92, 94, 96),
    "aloft_steel": (150, 154, 157), "aloft_alum": (186, 190, 193), "aloft_lead": (106, 109, 112), "aloft_glass": (92, 98, 100),
    "aloft_wood": (128, 104, 78), "aloft_gas_pipe": (196, 160, 60), "aloft_pv": (24, 32, 54), "aloft_pv_rim": (150, 154, 160),
    "aloft_plant_red": (108, 108, 70), "aloft_plant_pale": (112, 134, 84), "aloft_plant_deep": (86, 114, 68), "aloft_plant_gold": (120, 130, 76),
}
KIT = {"kit_steel": "aloft_steel", "kit_alum": "aloft_alum", "kit_lead": "aloft_lead", "kit_dark": "aloft_dark", "kit_grey": "aloft_curb", "glass_dark": "aloft_glass"}

# Left alone: roofs another package or area owns, and what is no flat roof to dress.
NOT = {"way/1189678818", "way/29591283", "way/29588471", "way/1119478977", "way/29680682", "way/1189253160"}
NOT_KIND = {"gas_station", "cas", "castle", "warren", "ballpark", "garage", "stuvi1", "stuvi2", "stuvi_dock", "west_slab", "arcade", "chapel", "arena", "kenmore_canopy",
            "kenmore_elevator_house", "kenmore_hotel_elevator", "whoop", "church"}

# way: (modules, year or None). The counts are the university's; how they lie is ours.
SOLAR = {"way/29930171": 1500, "way/29888004": 525, "way/825285416": 207, "way/29863053": 16, "way/277435862": 7}
YAWKEY = "way/316156069"
MODULE, PITCH, TILT = (2.1, 1.05), 1.5, math.tan(math.radians(10))     # m: a 480 W module lying on its long side; from row to row; the slope

STEP = .5                       # m: the squares a roof is looked at by
LEAST = 38.0                    # m2: a smaller sheet is the lid of something
SEAM = 3.05                     # m: sheets of membrane come ten feet wide


class Aloft:
    """The detail tier in the aloft_ colours: hand it to the kit's roof parts as their mesh."""

    def __init__(self, m):
        self.m = m

    def face(self, mat, pts, uvs=None):
        self.m.face(KIT.get(mat, mat), pts, uvs)


class Roof:
    """One level sheet of roof: its triangles, its edges, and which squares of it are open to the sky and still empty."""

    def __init__(self, mat, y, tris, loops):
        self.mat, self.y, self.tris, self.loops = mat, y, tris, loops
        self.c, self.eu, self.ev, self.hu, self.hv = G.obb(max(loops, key=lambda r: abs(G.signed_area(r))))
        self.area = sum(abs(G.signed_area(t)) for t in tris)
        self.nu, self.nv = max(1, math.ceil(2 * self.hu / STEP)), max(1, math.ceil(2 * self.hv / STEP))
        self.open = [bytearray(self.nu) for _ in range(self.nv)]
        self.plain = [self.to(p) for t in tris for p in t]
        for t in tris:
            self._fill(self.open, t, 1)
        self.things = []                # (u, v, half u, half v, height) of what stands there
        self.empty = None

    def to(self, p):
        x, y = p[0] - self.c[0], p[1] - self.c[1]
        return x * self.eu[0] + y * self.eu[1], x * self.ev[0] + y * self.ev[1]

    def at(self, u, v):
        return self.c[0] + self.eu[0] * u + self.ev[0] * v, self.c[1] + self.eu[1] * u + self.ev[1] * v

    def _fill(self, cells, tri, value, grow=0.0):
        q = [self.to(p) for p in tri]
        if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) < (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]):
            q.reverse()
        e = []
        for a, b in zip(q, q[1:] + q[:1]):
            L = math.dist(a, b)
            if L < 1e-6:
                return
            e.append((-(b[1] - a[1]) / L, (b[0] - a[0]) / L, a))
        i0, i1 = (int((f(p[0] for p in q) + s * grow + self.hu) // STEP) for f, s in ((min, -1), (max, 1)))
        j0, j1 = (int((f(p[1] for p in q) + s * grow + self.hv) // STEP) for f, s in ((min, -1), (max, 1)))
        for j in range(max(0, j0), min(self.nv, j1 + 1)):
            v = (j + .5) * STEP - self.hv
            for i in range(max(0, i0), min(self.nu, i1 + 1)):
                u = (i + .5) * STEP - self.hu
                if all(n[0] * (u - n[2][0]) + n[1] * (v - n[2][1]) >= -grow - 1e-6 for n in e):
                    cells[j][i] = value

    def cover(self, tri):
        """Something stands over the sheet here."""
        self._fill(self.open, tri, 0, .2)

    def ready(self):
        self.empty = [bytearray(r) for r in self.open]

    def sky(self, u, v):
        i, j = int((u + self.hu) // STEP), int((v + self.hv) // STEP)
        return 0 <= i < self.nu and 0 <= j < self.nv and self.open[j][i]

    def _span(self, u0, u1, v0, v1):
        return (math.floor((u0 + self.hu) / STEP), math.ceil((u1 + self.hu) / STEP), math.floor((v0 + self.hv) / STEP), math.ceil((v1 + self.hv) / STEP))

    def free(self, u, v, hu, hv, room=.5, cells=None):
        i0, i1, j0, j1 = self._span(u - hu - room, u + hu + room, v - hv - room, v + hv + room)
        if i0 < 0 or j0 < 0 or i1 > self.nu or j1 > self.nv:
            return False
        return all(all(r[i0:i1]) for r in (cells or self.empty)[j0:j1])

    def take(self, u, v, hu, hv, room=.3):
        i0, i1, j0, j1 = self._span(u - hu - room, u + hu + room, v - hv - room, v + hv + room)
        for r in self.empty[max(0, j0):max(0, j1)]:
            for i in range(max(0, i0), min(self.nu, i1)):
                r[i] = 0

    def share(self):
        return sum(map(sum, self.open)) * STEP * STEP / self.area

    def spans(self, k, v):
        """Where the line u (k = 0) or v (k = 1) along the sheet lies on it and under the sky: [(from, to)]."""
        cuts = []
        for t in self.tris:
            q = [self.to(p) for p in t]
            xs = [a[k] + (b[k] - a[k]) * (v - a[1 - k]) / (b[1 - k] - a[1 - k]) for a, b in zip(q, q[1:] + q[:1]) if (a[1 - k] > v) != (b[1 - k] > v)]
            if len(xs) == 2 and abs(xs[0] - xs[1]) > .01:
                cuts.append((min(xs), max(xs)))
        whole = []
        for a, b in sorted(cuts):
            if whole and a < whole[-1][1] + .02:
                whole[-1][1] = max(b, whole[-1][1])
            else:
                whole.append([a, b])
        out = []
        for a, b in whole:
            n, start = max(1, round((b - a) / STEP)), None
            for i in range(n + 1):
                x = a + (b - a) * (i + .5) / n
                on = i < n and (i in (0, n - 1) or self.sky(*((x, v) if k == 0 else (v, x))))
                if on and start is None:
                    start = a + (b - a) * i / n
                elif not on and start is not None:
                    if a + (b - a) * i / n - start > .8:
                        out.append((start, a + (b - a) * i / n))
                    start = None
        return out

    def quad(self, m, mat, u, v, hu, hv, dy):
        """A flat piece on the sheet, dy over it."""
        m.face(mat, [(p[0], self.y + dy, -p[1]) for p in (self.at(u - hu, v - hv), self.at(u + hu, v - hv), self.at(u + hu, v + hv), self.at(u - hu, v + hv))])


# ---- finding the roofs ------------------------------------------------------------------------------------

def _faces(mesh, start):
    """The faces drawn since `start`: (material, normal y, corners, triangles as corner numbers)."""
    for mat, p in mesh.prims.items():
        v, k, i = start.get(mat, (0, 0, 0))
        while k < len(p.polys):
            n, pos = p.polys[k], p.pos
            pts = [(pos[3 * j], pos[3 * j + 1], pos[3 * j + 2]) for j in range(v, v + n)]
            idx = []
            while i < len(p.idx) and p.idx[i] < v + n:
                idx.append((p.idx[i] - v, p.idx[i + 1] - v, p.idx[i + 2] - v))
                i += 3
            yield mat, p.nrm[3 * v + 1], pts, idx
            v += n
            k += 1


def _sheet(mat):
    return "roof" in mat and not any(w in mat for w in ("metal", "copper", "green", "aloft"))


def roofs(mesh, ctx):
    """The building's sheets of roof with what stands on each, the walls that rise at their edges, and the plain boxes:
    ([Roof], [(a, b, foot, top)], [(centre, eu, half u, half v, top)], the same for lids of the size of a room)."""
    level, over, walls, lids, rooms = {}, [], [], [], []
    for tier, m in (("main", mesh), ("detail", mesh.detail), ("close", mesh.close)):
        for mat, ny, pts, idx in _faces(m, ctx.start[tier]):
            y = max(p[1] for p in pts)
            if ny > .45:
                flat = [(p[0], -p[2]) for p in pts]
                tris = [tuple(flat[i] for i in t) for t in idx]
                if tier == "main" and ny > .99 and y > 3.0 and _sheet(mat):
                    level.setdefault((mat, round(y, 2)), []).append(tris)
                over.append((y, tris))
                if tier == "main" and ny > .99 and len(pts) == 4:
                    c, eu, _, hu, hv = G.obb(flat)
                    if hu > 3.4 and hv > 1.6 and abs(4 * hu * hv - sum(abs(G.signed_area(t)) for t in tris)) < .5:
                        rooms.append((c, eu, hu, hv, y))
                if tier == "main" and ny > .99 and len(pts) == 4 and mat in ("mech", "roof_metal", "shops_rtu", "trim_metal", "blk_unit", "photonics_hvac"):
                    c, eu, _, hu, hv = G.obb(flat)
                    if .5 < hu < 9 and .4 < hv < 7:
                        lids.append((c, eu, hu, hv, y))
            elif tier == "main" and abs(ny) < .1 and len(pts) == 4:
                q = [(p[0], -p[2]) for p in pts]
                a = q[0]
                b = max(q, key=lambda p: math.dist(a, p))
                if math.dist(a, b) > .4:
                    walls.append((a, b, min(p[1] for p in pts), y))
    out = []
    for (mat, y), sheets in level.items():
        tris = [t for s in sheets for t in s if abs(G.signed_area(t)) > .01]
        key = lambda p: (round(p[0], 2), round(p[1], 2))
        edges = {}
        for t in tris:
            t = t if G.signed_area(t) > 0 else t[::-1]
            for a, b in zip(t, t[1:] + t[:1]):
                if key(a) == key(b):
                    continue
                if edges.get((key(b), key(a))):
                    del edges[key(b), key(a)]
                else:
                    edges[key(a), key(b)] = (a, b)
        nxt, loops = {}, []
        for (a, b), (p, _) in edges.items():
            nxt.setdefault(a, []).append((b, p))
        while nxt:
            first = at = next(iter(nxt))
            ring = []
            while at in nxt:
                b, p = nxt[at].pop()
                if not nxt[at]:
                    del nxt[at]
                ring.append(p)
                at = b
                if at == first:
                    break
            if len(ring) > 2 and at == first and abs(G.signed_area(ring)) > .5:
                loops.append(ring)
        # sheets of one height that do not touch are roofs of their own
        outer = [r for r in loops if G.signed_area(r) > 0]
        for r in outer:
            mine = [t for t in tris if len(outer) == 1 or G.point_in_ring((sum(p[0] for p in t) / 3, sum(p[1] for p in t) / 3), r)]
            if sum(abs(G.signed_area(t)) for t in mine) >= LEAST:
                out.append(Roof(mat, y, mine, [r] + [h for h in loops if G.signed_area(h) < 0 and G.point_in_ring(h[0], r)]))
    for r in out:
        for y, tris in over:
            if y > r.y + .05:
                for t in tris:
                    r.cover(t)
        r.ready()
    return out, walls, lids, rooms


# ---- the sheet itself -------------------------------------------------------------------------------------

def tone(r):
    return "gravel" if "gravel" in r.mat else "pale" if sum(G.PLAIN.get(r.mat, (90, 90, 90))) > 420 else "dark"


def sheet(m, r, walls, rng):
    """Seams or gravel stop, the membrane turned up at the walls, repairs."""
    kind = tone(r)
    if kind != "gravel":
        d = SEAM * (.3 + .6 * rng.random()) - r.hv
        while d < r.hv - .3:
            for a, b in r.spans(0, d):
                r.quad(m, "aloft_roof_seam_" + kind, (a + b) / 2, d, (b - a) / 2 - .02, .055, .025)
            d += SEAM
        for x in [r.hu * s for s in ((0,) if r.hu > 12 else ())]:           # where the rolls end
            for a, b in r.spans(1, x):
                r.quad(m, "aloft_roof_seam_" + kind, x, (a + b) / 2, .055, (b - a) / 2 - .02, .028)
    for loop in r.loops:
        n = len(loop)
        if kind == "gravel":
            inner = G.offset_ring_var(loop, [-.75] * n, 1.6)
            for i in range(n):
                a, b, c, d = loop[i], loop[(i + 1) % n], inner[(i + 1) % n], inner[i]
                if math.dist(a, b) > 1.6 and G.signed_area([a, b, c, d]) > .3 and _sky(r, a, b):
                    m.face("aloft_roof_edge", [(p[0], r.y + .025, -p[1]) for p in (a, b, c, d)])
        for i in range(n):
            a, b = loop[i], loop[(i + 1) % n]
            L = math.dist(a, b)
            if L < .8 or not _sky(r, a, b):
                continue
            top = max((t for p, q, y0, t in walls if y0 < r.y + .06 and t > r.y + .15 and _along(a, b, p, q)), default=None)
            if top is None:
                continue
            w = K.Wall(b, a).out(.018)                                       # it faces into the roof
            h = min(top - r.y - .07, .62)
            if h > .08:
                w.rect(m, "aloft_roof_skirt_" + ("pale" if kind == "pale" else "dark"), .02, L - .02, r.y, r.y + h)
                w.box(m, "aloft_alum", .02, L - .02, r.y + h - .02, r.y + h + .03, 0, .015, "ft")
    for _ in range(min(9, int(r.area // 190))):
        hu, hv = rng.choice(((.5, .5), (.9, .6), (1.6, .45), (1.2, 1.1), (.45, 1.9)))
        u, v = (rng.uniform(-1, 1) * (h - 1.5) for h in (r.hu, r.hv))
        if r.free(u, v, hu, hv, .2, r.open):
            r.quad(m, "aloft_roof_patch_" + kind, u, v, hu, hv, .04)


def _sky(r, a, b):
    """Whether the sheet along its edge a, b is open to the sky."""
    L = math.dist(a, b)
    n = (-(b[1] - a[1]) / L, (b[0] - a[0]) / L)
    return sum(bool(r.sky(*r.to((a[0] + (b[0] - a[0]) * t + n[0] * .7, a[1] + (b[1] - a[1]) * t + n[1] * .7)))) for t in (.15, .5, .85)) > 1


def _along(a, b, p, q):
    """Whether the wall p, q stands on the line a, b over most of it."""
    L = math.dist(a, b)
    ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    s = []
    for x in (p, q):
        if abs((x[0] - a[0]) * uy - (x[1] - a[1]) * ux) > .06:
            return False
        s.append((x[0] - a[0]) * ux + (x[1] - a[1]) * uy)
    return min(max(s), L) - max(min(s), 0) > .6 * L


def drains(m, r, rng):
    """A drain in its sump about every 13 m along the middle of each half of the roof."""
    lines = (0.0,) if r.hv < 7 else (-r.hv / 2, r.hv / 2) if r.hv < 20 else (-r.hv * .66, 0.0, r.hv * .66)
    n = max(1, round(2 * r.hu / 15))
    for v in lines:
        for k in range(n):
            u = -r.hu + 2 * r.hu * (k + .5) / n
            for du, dv in ((0, 0), (2, 0), (-2, 0), (0, 1.5), (0, -1.5)):
                if r.free(u + du, v + dv, .6, .6, .1):
                    r.quad(m, "aloft_sump", u + du, v + dv, .55, .55, .05)
                    K.lathe(m, K.at_point(r.at(u + du, v + dv), tops=True), (0, r.y + .05, 0), [(.2, 0), (.16, .14), (.03, .2)], "aloft_lead", sides=6)
                    r.take(u + du, v + dv, .6, .6, .1)
                    break


# ---- what stands on it -----------------------------------------------------------------------------------

def fans(m, c, eu, hu, hv, y):
    """Condenser fans in the lid of a unit: a dark throat in a bright ring, one or two rows."""
    r = min(.52, hv * .62)
    w, n = K.at_point(c, eu, tops=True), max(1, min(6, int((hu - .15) / (r * 1.25))))
    for k in range(n):
        u = -hu + 2 * hu * (k + .5) / n
        for v in (0,) if hv < 1.5 else (-hv / 2, hv / 2):
            q = w.at(u, v)
            K.disc_up(m, q, y + .012, r, "aloft_alum", 10)
            K.disc_up(m, q, y + .03, r * .84, "aloft_dark", 10)
            K.disc_up(m, q, y + .045, r * .26, "aloft_steel", 6)


def louvres(m, w, hu, hv, y0, y1):
    """The coils at the sides of a unit: a dark field with a few blades."""
    for s in (-1, 1):
        a, b = w.at(-s * hu * .92, s * hv), w.at(s * hu * .92, s * hv)
        f = K.Wall(a, b)
        f.rect(m, "aloft_dark", 0, f.L * .55, y0 + .15, y1 - .15, .012)
        for k in range(3):
            y = y0 + .15 + (y1 - y0 - .3) * (k + .5) / 3
            f.rect(m, "aloft_steel", 0, f.L * .55, y - .05, y + .05, .024)
        f.rect(m, "aloft_steel", f.L * .62, f.L * .63, y0 + .05, y1 - .05, .012)


def plant_room(m, c, eu, hu, hv, y0, y1, rng):
    """A plain box of a plant room: joints of its panels, a bank of louvres at each long side, a door, the edge of its lid. 60 to 160 triangles."""
    ring = K.ring(c, eu, hu, hv)
    for k, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])):
        w = K.Wall(a, b)
        n = max(1, round(w.L / 2.6))
        for i in range(1, n):
            w.rect(m, "aloft_roof_seam_pale", w.L * i / n - .025, w.L * i / n + .025, y0 + .1, y1 - .15, .012)
        w.rect(m, "aloft_steel", 0, w.L, y1 - .16, y1 + .02, .02)
        if w.L > 7:
            i = rng.randrange(max(1, n - 2))
            q = K.Rect(w.L * i / n + .15, w.L * min(n, i + 2) / n - .15, y0 + .9, y1 - .45)
            w.rect(m, "aloft_dark", q.u0, q.u1, q.y0, q.y1, .02)
            for j in range(5):
                y = q.y0 + q.h * (j + .5) / 5
                w.rect(m, "aloft_steel", q.u0, q.u1, y - .07, y + .07, .035)
        elif k in (0, 1, 3) and w.L > 2.4 and y1 - y0 > 2.2:
            w.rect(m, "aloft_curb", w.L / 2 - .48, w.L / 2 + .48, y0 + .1, y0 + 2.15, .02)


def unit(m, r, u, v, hu, hv, h, down):
    """A packaged air unit on its curb, on a soft shade of its own (this tier throws no shadow): about 110 triangles. down: the side its duct goes down at."""
    c, y = r.at(u, v), r.y
    w = K.at_point(c, r.eu, tops=True)
    r.quad(m, "aloft_roof_patch_" + ("dark" if tone(r) == "dark" else "gravel" if tone(r) == "gravel" else "shade"), u + down * .4, v, hu + .75, hv + .35, .045)
    w.box(m, "aloft_curb", -hu + .08, hu - .08, y, y + .3, -hv + .08, hv - .08, "flrk")
    w.box(m, "aloft_mech", -hu, hu, y + .28, y + .28 + h, -hv, hv, "flrkt")
    fans(m, c, r.eu, hu, hv, y + .28 + h)
    louvres(m, w, hu, hv, y + .28, y + .28 + h)
    s = down * (hu + .4)
    w.box(m, "aloft_mech", s - .4, s + .4, y + .02, y + .28 + h * .62, -hv * .55, hv * .55, "flrkt")          # supply and return, down through the roof
    r.take(u + down * .4, v, hu + .4, hv, .5)
    r.things.append((u, v, hu, hv, h))


def pads(m, r, a, b):
    """Walk pads from a to b, along the building's axes, where nothing stands."""
    mat, step = "aloft_pad_pale" if tone(r) == "pale" else "aloft_pad", 1.05
    legs = [((a[0], a[1]), (b[0], a[1])), ((b[0], a[1]), (b[0], b[1]))]
    if sum(_blocked(r, *g) for g in legs) > sum(_blocked(r, *g) for g in (((a[0], a[1]), (a[0], b[1])), ((a[0], b[1]), (b[0], b[1])))):
        legs = [((a[0], a[1]), (a[0], b[1])), ((a[0], b[1]), (b[0], b[1]))]
    for p, q in legs:
        L = math.dist(p, q)
        n = int(L / step)
        for k in range(n + 1 if n else 0):
            t = min(1, k * step / L)
            u, v = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
            key = round(u / .7), round(v / .7)
            if key not in r.padded and r.free(u, v, .4, .4, 0, r.open) and r.free(u, v, .4, .4, 0):
                r.padded.add(key)
                r.quad(m, mat, u, v, .46, .46, .06)


def _blocked(r, p, q):
    n = max(1, int(math.dist(p, q)))
    return sum(not r.free(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, .4, .4, 0) for k in range(n + 1))


def gas_pipe(m, r, row, v):
    """The yellow gas pipe on its wooden blocks, along a row of units."""
    a, b = min(row) - .5, max(row) + .5
    while r.open and a < b and not r.sky(a, v):
        a += .5
    w = K.at_point(r.at(0, v), r.eu, tops=True)
    n = max(1, round((b - a) / 3))
    if all(r.sky(a + (b - a) * k / (2 * n), v) for k in range(2 * n + 1)):
        w.box(m, "aloft_gas_pipe", a, b, r.y + .13, r.y + .2, -.035, .035, "fkt")
        for k in range(n + 1):
            u = a + (b - a) * k / n
            w.box(m, "aloft_wood", u - .06, u + .06, r.y, r.y + .13, -.16, .16, "flrkt")


def scatter(r, rng, hu, hv, room=.6, edge=1.2, tries=40):
    """A free place somewhere on the roof, or None."""
    for _ in range(tries):
        u, v = rng.uniform(-1, 1) * (r.hu - edge - hu), rng.uniform(-1, 1) * (r.hv - edge - hv)
        if r.free(u, v, hu, hv, room):
            r.take(u, v, hu, hv, .3)
            return u, v


def equip(m, r, v, rng, ways, lids):
    """What a large roof carries, in rows along the building: ESTIMATE."""
    on = [(r.to(c), hu, hv) for c, eu, hu, hv, y in lids if r.y + .4 < y < r.y + 5 and r.sky(*r.to(c)) == 0 and all(abs(x) < h for x, h in zip(r.to(c), (r.hu, r.hv)))]
    otype = getattr(v, "otype", None)
    want = min(8, 1 + int(r.area // 420)) - len(on)
    hu, hv, h = rng.choice(((1.25, .85, 1.1), (1.7, 1.05, 1.35), (2.2, 1.15, 1.5))) if r.area > 450 else (1.1, .75, 1.0)
    rows = [0.0] if r.hv < 7 else [r.hv * .38, -r.hv * .38, 0.0]
    if rng.random() < .5:
        rows = [-x for x in rows]
    down, placed = rng.choice((-1, 1)), []
    pitch = max(2 * hu + 3.4, min(13.0, 2 * r.hu / (want + 1))) if want > 0 else 1
    for line in rows:
        row, u = [], -r.hu + 2.2 + hu + rng.random() * 3
        while want > 0 and u < r.hu - 2 - hu:
            if r.free(u + down * .4, line, hu + .4, hv, 1.1):
                unit(m, r, u, line, hu, hv, h, down)
                row.append(u)
                want -= 1
                u += pitch
            else:
                u += 1.0
        if len(row) > 1:
            gas_pipe(m, r, row, line + hv + .45)
        placed += [(x, line) for x in row]
        if want <= 0:
            break
    if otype in ("auto", "shop") and r.area > 260 and r.y < 26:                # the workrooms of a motor-trade house were lit from above
        line, n = (-.12 if rows[0] > 0 else .12) * r.hv if r.hv > 7 else 0.0, min(5, int(r.area // 330))
        for k in range(n):
            u = -r.hu + 2 * r.hu * (k + .5) / n
            for dv in (0, 2.5, -2.5):
                if r.free(u, line + dv, 1.7, 1.15, .6):
                    K.skylight(m, r.at(u, line + dv), r.eu, r.y, (3.2, 2.1), .35, .6, effort=1)
                    r.take(u, line + dv, 1.7, 1.15)
                    break
    for _ in range(min(6, 1 + int(r.area // 330))):
        p = scatter(r, rng, .45, .45)
        if p:
            K.mushroom_fan(m, r.at(*p), r.y, rng.choice((.36, .45, .55)), effort=1 if r.y < 20 else 0)
    for _ in range(min(9, 2 + int(r.area // 200))):
        p = scatter(r, rng, .15, .15, .3)
        if p:
            K.vent_stack(m, r.at(*p), r.y, rng.uniform(.4, .8), .09, effort=0)
    from_ = [w for w in ways if r.free(*w, .3, .3, 0, r.open)]
    if not from_:
        p = scatter(r, rng, .6, .6, .8)
        if p:
            K.roof_hatch(m, r.at(*p), r.eu, r.y, (.95, 1.2), effort=0)
            from_ = [(p[0], p[1] - 1.1)]
    for a in from_[:1]:
        for u, x in placed:
            pads(m, r, a, (u, x - hv - .8))
        for (u, x), a1, b1 in on:
            pads(m, r, a, (u, x - max(a1, b1) - .8))


def house_top(m, r, rng):
    """The flat top of a row house: a skylight over the stairs, a hatch, vent pipes, now and then a condenser. ESTIMATE."""
    r.padded = set()
    n = max(1, min(6, round(r.area / 95)))                    # a sheet may lie over several houses
    for k in range(n):
        at = lambda hu, hv, room: next(((u, v) for _ in range(14) for u, v in [(-r.hu + 2 * r.hu * (k + rng.random()) / n, rng.uniform(-.75, .75) * r.hv)] if r.free(u, v, hu, hv, room)), None)
        if rng.random() < .75:
            s = rng.choice(((1.1, 1.6), (1.3, 1.9), (1.6, 2.4)))
            p = at(s[0] / 2, s[1] / 2, .5)
            if p:
                K.skylight(m, r.at(*p), r.eu, r.y, s, .3, .4, effort=1)
                r.take(*p, s[0] / 2, s[1] / 2)
        if rng.random() < .55:
            p = at(.45, .5, .5)
            if p:
                K.roof_hatch(m, r.at(*p), r.eu, r.y, effort=0)
                r.take(*p, .45, .5)
        for _ in range(2):
            p = at(.12, .12, .3)
            if p:
                K.vent_stack(m, r.at(*p), r.y, rng.uniform(.45, .7), .075, effort=0)
                r.take(*p, .12, .12)
        if rng.random() < .35:
            p = at(.45, .45, .4)
            if p:
                w = K.at_point(r.at(*p), r.eu, tops=True)
                w.box(m, "aloft_wood", -.42, .42, r.y, r.y + .1, -.42, .42, "flrk")
                w.box(m, "aloft_steel", -.4, .4, r.y + .1, r.y + .85, -.4, .4, "flrkt")
                fans(m, r.at(*p), r.eu, .4, .4, r.y + .85)
                r.take(*p, .45, .45)


# ---- the solar arrays --------------------------------------------------------------------------------------

def solar(m, r, count):
    """`count` modules on low racks in rows along the building's axis nearest east to west, sloping to the south, clear of what
    is there and of the edge. Returns how many found room."""
    axes = [(r.eu, r.ev), (r.ev, r.eu), ((-r.eu[0], -r.eu[1]), r.ev), ((-r.ev[0], -r.ev[1]), r.eu)]
    along = max((a for a, _ in axes), key=lambda a: a[0])           # to the east; south is then on its right
    flat = abs(along[0] * r.eu[0] + along[1] * r.eu[1]) > .5
    A, B = (r.hu, r.hv) if flat else (r.hv, r.hu)
    sign = 1 if (along[0] * r.eu[0] + along[1] * r.eu[1] if flat else along[0] * r.ev[0] + along[1] * r.ev[1]) > 0 else -1
    w = K.at_point(r.c, along, tops=True)
    a, d = MODULE
    left, lines = count, [-B + 1.8 + PITCH * k for k in range(max(1, int((2 * B - 3.2) / PITCH)))]
    for o in sorted(lines, key=abs):                                # from the middle outwards
        run, u, n = [], -A + 1.5 + a / 2, 0
        while u < A - 1.5 and left > 0:
            p = r.to(w.at(u, o))
            if r.free(*p, *((a / 2, d / 2) if flat else (d / 2, a / 2)), .15):
                run.append(u)
                left -= 1
                n += 1
            else:
                n = 0
            u += a + .02 + (1.0 if n and n % 14 == 0 else 0)
        for u in run:
            q = lambda s, t, up: (u + s * a / 2, r.y + .16 + up + (d / 2 - t * d / 2) * TILT, o + t * d / 2)
            w.face(m, "aloft_pv_rim", [q(-1, 1, 0), q(1, 1, 0), q(1, -1, 0), q(-1, -1, 0)])
            w.face(m, "aloft_pv", [q(-.975, .95, .012), q(.975, .95, .012), q(.975, -.95, .012), q(-.975, -.95, .012)])
            r.take(*r.to(w.at(u, o)), *((a / 2, d / 2) if flat else (d / 2, a / 2)), 0)
        for i, u in enumerate(run):                                 # the racks' backs, one sheet for each run
            if i == 0 or u - run[i - 1] > a + .1:
                e = next((x for x, y in zip(run[i:], run[i + 1:]) if y - x > a + .1), run[-1])
                w.face(m, "aloft_steel", [(e + a / 2, r.y + .02, o - d / 2), (u - a / 2, r.y + .02, o - d / 2), (u - a / 2, r.y + .16 + d * TILT, o - d / 2), (e + a / 2, r.y + .16 + d * TILT, o - d / 2)])
    return count - left


def sedum(m, mesh, ctx, rng):
    """The planted roof of the Yawkey Center: ten kinds of sedum are there (READ), here four colours in drifts on the green bed. How they lie: ESTIMATE."""
    for mat, ny, pts, idx in list(_faces(mesh, ctx.start["main"])):
        if mat != "roof_green" or ny < .99:
            continue
        flat = [(p[0], -p[2]) for p in pts]
        c, eu, ev, hu, hv = G.obb(flat)
        at = lambda u, v: (c[0] + eu[0] * u + ev[0] * v, c[1] + eu[1] * u + ev[1] * v)
        inside = lambda p: any(abs(sum(abs(G.signed_area([p, t[i], t[i - 1]])) for i in range(3)) - abs(G.signed_area(t))) < .001 for t in ([flat[i] for i in q] for q in idx))
        nu, nv = max(1, int(2 * hu / 1.5)), max(1, int(2 * hv / .9))
        for j in range(nv):
            for i in range(nu):
                if rng.random() < .3:
                    continue
                u0, u1, v0, v1 = (-hu + 2 * hu * i / nu, -hu + 2 * hu * (i + 1) / nu, -hv + 2 * hv * j / nv, -hv + 2 * hv * (j + 1) / nv)
                lean = rng.uniform(-.5, .5)
                q = [at(u0 + lean, v0), at(u1 + lean, v0), at(u1 - lean, v1), at(u0 - lean, v1)]
                if all(map(inside, q)):
                    m.face("aloft_plant_" + rng.choice(("red", "pale", "deep", "gold", "deep")), [(p[0], pts[0][1] + .03, -p[1]) for p in q])


# ---- every building ----------------------------------------------------------------------------------------

def dress(mesh, b, ctx, vols):
    """Called by generic_roofs.tops() for every building of the campus, when all else on it stands."""
    if b.ref in NOT or G.LANDMARKS.get(b.ref) in NOT_KIND or not vols:
        return
    found, walls, lids, rooms = roofs(mesh, ctx)
    found = [r for r in found if r.share() > .3]
    if not found:
        return
    m, rng = Aloft(mesh.detail), K.rng(b, "aloft")
    row = any(getattr(v, "otype", None) == "row" for v in vols)
    ups = [h for v in vols for h in getattr(v, "bulkheads", ()) if h["kind"] == "stair"]
    if b.ref == YAWKEY:
        sedum(m, mesh, ctx, rng)
    if b.ref in SOLAR:
        left = SOLAR[b.ref]
        for r in sorted(found, key=lambda r: -r.area):
            if left > 0:
                left -= solar(m, r, left)
        if left:
            print(f"  fronts_roofs: {b.ref}: no room for {left} of its {SOLAR[b.ref]} solar modules")
    for r in found:
        r.padded = set()
        sheet(m, r, walls, rng)
        if row and r.area < 700:
            house_top(m, r, rng)
        elif r.area >= 130 and r.y < 75:
            ways = [r.to((h["c"][0] + h["eu"][0] * (h["hu"] + .7), h["c"][1] + h["eu"][1] * (h["hu"] + .7))) for h in ups if abs(h["y0"] - r.y) < .3]
            v = min(vols, key=lambda v: abs(v.top - r.y))
            drains(m, r, rng)
            if G.B_GARAGE not in (getattr(v, "bands", None) or ()):                    # the deck of a garage: cars, no plant
                equip(m, r, v, rng, ways, lids)
        elif r.area >= 60:
            drains(m, r, rng)
    for c, eu, hu, hv, y in rooms:
        on = next((r for r in found if r.y + 2 < y < r.y + 7 and r.area > 4 * hu * hv and all(abs(x) < h for x, h in zip(r.to(c), (r.hu, r.hv))) and not r.sky(*r.to(c))), None)
        ring = K.ring(c, eu, hu, hv)
        if on and all(any(y0 < on.y + .7 and t > y - .1 and _along(p, q, p1, q1) for p1, q1, y0, t in walls) for p, q in zip(ring, ring[1:] + ring[:1])):       # its walls are plain sheets from the roof up
            plant_room(m, c, eu, hu, hv, on.y, y, rng)
    for c, eu, hu, hv, y in lids:
        if any(r.y + .6 < y < r.y + 5 and all(abs(x) < h for x, h in zip(r.to(c), (r.hu, r.hv))) for r in found):
            fans(m, c, eu, hu, hv, y)
