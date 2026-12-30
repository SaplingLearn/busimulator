"""Marsh Chapel, way/1007090937: narthex, nave, chancel, sanctuary, gallery and the rooms below.

READ (the chapel's published section and room pages, its own photographs): one hall without aisles, four
tall windows a side, 28'-6" nave floor, 30'-6" chancel, 31'-4" stalls, a lower floor 13'-6" under the
nave, 346 places in pews; organ screens of dark oak on both chancel walls with the choir under them, an
arcaded altar before a carved oak screen, pipes in a V beside it, a round window over it; below, a chapel
of forty chairs with a shallow vault, a lounge with chairs in a circle, a dining room. ESTIMATE: where the
stairs and the lift stand, the gallery, the places of loose furniture.

The plan stands on the axis of the front doors, u 8.70, and every height follows their threshold (levels()): the nave is level
with the top of the steps outside. The windows, the great one of the front, the three small ones under it and the river
side's round one are the outside's own.
"""
import math

from . import _glass
from ._builder import arch_curve, band
from ._materials import M
from .kit import _draw as kit

REF = "way/1007090937"
BUILDINGS = {REF}
FRONT = {REF: 189.0}                            # the plaza side

AXIS = 8.70
HALF = 7.05                                     # half the nave's width
FRONT_WALL, BACK_WALL = 7.1, 26.3               # the nave, from the narthex to the chancel arch


def levels(nave):
    """The heights above the pavement from that of the nave's floor. EAVE, RIDGE: its ceiling at the wall and at the ridge;
    VAULT: the sanctuary's barrel vault, radius and springing."""
    global NAVE, CHANCEL, STALLS, SANCTUARY, ALTAR, GALLERY, LOWER, EAVE, RIDGE, VAULT
    NAVE, CHANCEL, STALLS, SANCTUARY, ALTAR = nave, nave + 0.61, nave + 0.86, nave + 0.92, nave + 1.08
    GALLERY, LOWER, EAVE, RIDGE, VAULT = nave + 3.57, nave - 4.11, nave + 10.62, nave + 15.52, (3.0, nave + 8.52)


levels(1.48)

MATERIALS = {
    "chapel_plaster": M("#F2E2C2", "plaster"), "chapel_shaft": M("#E4D3B0", "stone", 0.5, 0.06), "chapel_arch": M("#DCCBA6", "stone", 0.5, 0.08),
    "chapel_slab": M("#5E5850", "tile", 0.61, 0.10, 0.35), "chapel_border": M("#6B463C", "stone", 0.6, 0.4, 0.35), "chapel_base": M("#8E8373", "stone", 0.6, 0.15, 0.1),
    "chapel_truss": M("#4A2A1E", "wood", gloss=0.1), "chapel_panel": M("#F0EDE4", "plaster"), "chapel_pew": M("#A5683A", "wood", gloss=0.2),
    "chapel_carve": M("#96603A", "wood", gloss=0.15), "chapel_screen": M("#6B3F22", "wood", gloss=0.15), "chapel_cloth": M("#2A211C", "fabric"),
    "chapel_vault": M("#3E261A", "wood", gloss=0.1), "chapel_marble": M("#CFC2A8", "tile", 0.61, 0.06, 0.35), "chapel_strip": M("#7B3B34", "stone", 0.6, 0.3, 0.35),
    "chapel_pipe": M("#B8BEC6", "metal", gloss=0.6), "chapel_fig": M("#C08A4E", "wood"), "chapel_low": M("#F3EFE6", "plaster"),
    "chapel_cork": M("#A8583C", "terrazzo", 1.0, 0.12, 0.2), "chapel_tile": M("#C9BDA4", "tile", 0.305, 0.03, 0.2), "chapel_lounge": M("#E2D3A4", "plaster"),
    "chapel_boards": M("#B5713A", "boards", 0.083, 0.09, 0.2), "chapel_teal": M("#2F6F6C", gloss=0.15), "chapel_well": M((214, 226, 232), glow=0.7, glow_on="day"),
    "chapel_day": M((235, 238, 236), "glass", 0.6, glow=0.75, glow_on="day"), "chapel_navy": M("#27345C", "fabric"), "chapel_frontal": M("#7B3A5A", "fabric"), "chapel_gold": M("#D7B25C", "fabric"),
}
OAK, PEW, RED = "#9A6036", "#A5683A", "#A3222C"


# ---- the chapel's own parts ------------------------------------------------------------------------

@kit.part("chapel_pew", "chapel", tint=("cushion", "wood"), w=5.4)
@kit.part("chapel_pew_short", "chapel", tint=("cushion", "wood"), w=4.2)
def pew(P, wood="oak", cushion="burgundy", w=5.4):
    kit.info("pew_long").fn(P, wood, cushion, w)


@kit.part("chapel_stall", "chapel", tint=("cushion", "wood"))
def stall(P, wood="oak_dark", cushion="burgundy", w=2.1):
    kit.info("choir_stall").fn(P, wood, cushion, w)


def brace(x):
    """The underside of the arched brace, above the nave floor."""
    return 8.22 + 5.4 * (1 - (min(abs(x), 6.95) / 6.95) ** 1.5) ** 0.62


def slope(x):
    return EAVE - NAVE + (RIDGE - EAVE) * (1 - abs(x) / HALF)


def bays(b):
    """Where the outside has its side windows: (v of those in the nave, v of the trusses between them). The last
    trusses stand at the two end walls; one more comes in where the first or last window leaves a whole bay free."""
    vs = sorted(w.v for w in b.windows if _side(w) and FRONT_WALL + 1.25 < w.v < BACK_WALL - 1.25)
    at = []
    for v in vs:                                    # both sides have one at the same place
        if not at or v - at[-1][-1] > 1.0:
            at.append([])
        at[-1].append(v)
    at = [sum(q) / len(q) for q in at]
    pitch = (at[-1] - at[0]) / (len(at) - 1) if len(at) > 1 else 4.84
    a, z = FRONT_WALL + 0.25, BACK_WALL - 0.25
    mid = [(p + q) / 2 for p, q in zip(at, at[1:])]
    first, last = at[0] - pitch / 2, at[-1] + pitch / 2
    return at, [a] + [first] * (first > a + 2.2) + mid + [last] * (last < z - 2.2) + [z]


def _side(w):
    return "left" if 260 < w.facing < 280 else "right" if 80 < w.facing < 100 else None


@kit.part("chapel_truss", "chapel")
def truss(P, wood=(74, 42, 30)):
    """Arched brace on two corbels, rafters, king post and pierced spandrels."""
    P.soft = 0.4
    xs = [6.95 * math.sin(math.pi / 2 * k / (9 if P.near else 6)) for k in range((9 if P.near else 6) + 1)]
    for s in (-1, 1):
        for a, b in zip(xs, xs[1:]):
            o = [(s * a, brace(a)), (s * b, brace(b)), (s * b, brace(b) + (0.34 if b < 6.9 else 0.5)), (s * a, brace(a) + 0.34)]
            P.ext(wood, o, -0.15, 0.15, caps="01")
        P.ext(kit.shade(wood, 0.9), [(0, slope(0) - 0.34), (s * HALF, slope(HALF) - 0.34), (s * HALF, slope(HALF) + 0.02), (0, slope(0) + 0.02)], -0.11, 0.11)
        P.ext((227, 216, 192), [(s * 7.05, 7.55), (s * 7.05, 8.3), (s * 6.62, 8.3), (s * 6.66, 8.08), (s * 6.86, 7.75)], -0.2, 0.2)
        for x in (2.2, 3.3, 4.4, 5.2, 5.9, 6.4) if P.near else (3.3, 5.2):
            y0, y1 = brace(x) + 0.3, slope(x) - 0.3
            P.box(wood, s * x - 0.045, s * x + 0.045, y0, y1, -0.05, 0.05)
    P.box(wood, -0.13, 0.13, brace(0) - 0.05, slope(0), -0.13, 0.13)
    P.cyl(wood, 0, brace(0) - 0.42, 0, 0.09, 0.4, 8, r1=0.15)


@kit.part("chapel_lantern", "chapel", "ceiling", chain=5.5)
@kit.part("chapel_lantern_short", "chapel", "ceiling", chain=2.4)
def lantern(P, metal=(90, 70, 50), chain=5.5):
    """Bronze ring with eight frosted cylinders on a chain."""
    y = -chain
    P.tube(metal, [(0, 0, 0), (0, y + 1.0, 0)], 0.016, 4)
    P.lathe(metal, [(0.0, y + 1.05), (0.09, y + 1.0), (0.12, y + 0.92), (0.05, y + 0.86), (0.0, y + 0.85)], n=8)
    ring = [(0.45 * math.cos(math.pi * k / 8), y + 0.42, 0.45 * math.sin(math.pi * k / 8)) for k in range(16)]
    P.tube(metal, ring, (0.03, 0.08), closed=True)
    P.tube(metal, [(p[0] * 0.98, y + 0.05, p[2] * 0.98) for p in ring[::1 if P.near else 2]], (0.025, 0.04), closed=True)
    for k in range(8):
        a = 2 * math.pi * (k + 0.5) / 8
        x, z = 0.45 * math.cos(a), 0.45 * math.sin(a)
        P.cyl("bulb", x, y + 0.08, z, 0.05, 0.36, 8 if P.near else 5, caps="01")
        if P.near:
            P.cyl(metal, x, y + 0.43, z, 0.055, 0.05, 8)
            P.cyl(metal, x, y + 0.03, z, 0.055, 0.05, 8, caps="01")
        if k % 2 == 0:
            P.tube(metal, [(x, y + 0.46, z), (x * 0.18, y + 0.92, z * 0.18)], 0.011, 4)
    P.lathe(metal, [(0.0, y - 0.05), (0.05, y + 0.0), (0.03, y + 0.1), (0.02, y + 0.86)], n=6)
    for k in range(4):
        a = math.pi / 2 * k
        P.tube(metal, [(0.03 * math.cos(a), y + 0.08, 0.03 * math.sin(a)), (0.44 * math.cos(a), y + 0.05, 0.44 * math.sin(a))], 0.01, 4)
    P.lamp(0, y + 0.25, 0, 1.5)


@kit.part("chapel_lattice", "chapel", "wall")
def lattice(P, wood=(107, 63, 34), w=0.74, h=2.42):
    """One field of an organ screen: a diagonal lattice in a frame under a pointed head."""
    P.box(wood, -w / 2, -w / 2 + 0.05, 0, h, 0, 0.09, skip="k")
    P.box(wood, w / 2 - 0.05, w / 2, 0, h, 0, 0.09, skip="k")
    P.box(wood, -w / 2, w / 2, 0, 0.07, 0, 0.1, skip="k")
    P.box(wood, -w / 2, w / 2, h - 0.06, h, 0, 0.1, skip="k")
    n, a, b = 11 if P.near else 6, w - 0.1, h - 0.13
    t = 0.017 if P.near else 0.03
    c = kit.shade(wood, 1.15)
    for s in (-1, 1):
        for k in range(-3 if P.near else -2, n + 1):
            y0 = 0.07 + b * k / n
            p = [(-a / 2, y0), (a / 2, y0 + a * 0.95)]
            lo, hi = 0.07, h - 0.06
            f = lambda y: (y - p[0][1]) / (p[1][1] - p[0][1])
            u0, u1 = max(0.0, f(lo)), min(1.0, f(hi))
            if u1 - u0 < 0.05:
                continue
            q = [(p[0][0] + a * u, p[0][1] + (p[1][1] - p[0][1]) * u) for u in (u0, u1)]
            e = [(s * q[0][0], q[0][1] - t), (s * q[1][0], q[1][1] - t), (s * q[1][0], q[1][1] + t), (s * q[0][0], q[0][1] + t)]
            P.shape(c if s > 0 else wood, e if s > 0 else e[::-1], lambda u, y: (u, y, 0.05 + 0.006 * s))
    for s in (-1, 1):                                    # the pointed head
        o = [(s * a / 2, h - 0.06), (s * a / 2, h - 0.62), (s * a * 0.42, h - 0.42), (s * a * 0.27, h - 0.24), (0, h - 0.1), (0, h - 0.06)]
        P.shape(wood, o if s < 0 else o[::-1], lambda u, y: (u, y, 0.075))
    if P.near:
        P.box(kit.shade(wood, 1.2), -0.05, 0.05, h - 0.09, h + 0.02, 0.09, 0.14, skip="k")


@kit.part("chapel_saint", "chapel")
def saint(P, wood=(192, 138, 78)):
    """A plain standing figure in a long robe for a niche: no face, nothing in its hands."""
    P.lathe(wood, [(0.17, 0), (0.16, 0.1), (0.115, 0.62), (0.13, 0.84), (0.05, 0.95), (0.04, 0.98)], n=8)
    P.ball(wood, 0, 1.055, 0, 0.078, 8, 1.15)
    P.box(kit.shade(wood, 0.85), -0.03, 0.03, 0.06, 0.8, 0.12, 0.155, skip="k")
    P.box(wood, -0.24, 0.24, -0.08, 0.0, -0.18, 0.18)


@kit.part("chapel_chair", "chapel", tint=("pad",))
def chair(P, pad=(47, 124, 131), wood="oak"):
    """Oak folding chair with a padded seat."""
    P.solid(-0.22, 0.22, 0, 0.84, -0.24, 0.22)
    P.seat(0, 0.46, 0)
    for s in (-1, 1):
        P.tube(wood, [(s * 0.2, 0, 0.2), (s * 0.2, 0.45, 0.02), (s * 0.2, 0.85, -0.2)], (0.028, 0.035))
        P.tube(wood, [(s * 0.17, 0, -0.22), (s * 0.17, 0.45, 0.17)], (0.028, 0.035))
    P.bev(wood, -0.19, 0.19, 0.63, 0.83, -0.2, -0.175, 0.008, "t")
    P.box(wood, -0.19, 0.19, 0.41, 0.435, -0.18, 0.2)
    P.cushion(pad, -0.18, 0.18, 0.435, 0.47, -0.17, 0.19, 0.015, 0.008)
    if P.near:
        P.box(wood, -0.17, 0.17, 0.18, 0.205, 0.09, 0.115)


parts = kit.family(__name__)


# ---- helpers ------------------------------------------------------------------------------------------

def face(m, mat, pts, towards):
    """A flat face of the plan mesh m (u, y, v), turned so that it looks towards a point."""
    a, b, c = pts[0], pts[1], pts[2]
    p, q = [b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)]
    n = (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])      # u, y, v is left-handed
    d = sum(n[i] * (towards[i] - a[i]) for i in range(3))
    m.poly(mat, pts if d < 0 else pts[::-1])


def roof(m, v0, v1, u0, u1, top=None, along=2):
    """The white panels of the open roof over v0..v1 between u0 and u1, purlins, ridge beam."""
    top = RIDGE if top is None else top
    y = lambda u: NAVE + slope(u - AXIS)
    stops = [HALF * k / 6 for k in range(7)]
    for s in (-1, 1):
        us = [AXIS + s * x for x in stops]
        for a, b in zip(us, us[1:]):
            lo, hi = sorted((a, b))
            lo, hi = max(lo, u0), min(hi, u1)
            if hi - lo < 0.02:
                continue
            for k in range(along):
                p, q = v0 + (v1 - v0) * k / along, v0 + (v1 - v0) * (k + 1) / along
                face(m, "chapel_panel", [(lo, min(top, y(lo)), p), (hi, min(top, y(hi)), p), (hi, min(top, y(hi)), q), (lo, min(top, y(lo)), q)], (AXIS, 0, (p + q) / 2))
        for x in stops[1:6:2]:
            u = AXIS + s * x
            if u0 + 0.1 < u < u1 - 0.1 and y(u) < top:
                m.box("chapel_truss", u - 0.08, y(u) - 0.24, v0, u + 0.08, y(u) + 0.02, v1, "-z+z+y")
    if top >= RIDGE:
        m.box("chapel_truss", AXIS - 0.12, RIDGE - 0.32, v0, AXIS + 0.12, RIDGE, v1, "-z+z+y")


def pointed_doors(I, r1, r2, at, w, h, **k):
    """A pair of oak doors with leaded pale glass, standing open."""
    return I.door(r1, r2, at=at, w=w, h=h, leaves=2, leaf="chapel_carve", frame="chapel_screen", style="half", **k)


# ---- the building -------------------------------------------------------------------------------------

def build(I, b):
    ways = [d for d in b.doors if abs((d.facing + 180) % 360 - 180) < 30]       # the doors on the plaza
    levels(ways[0].y)
    v0 = max(d.v for d in ways) + 0.13                                          # they stand deep in the great arch
    I.floor(-1, y=LOWER, h=2.95, label="L")
    I.floor(0, y=NAVE, h=3.30, label="1")
    I.floor(1, y=GALLERY, h=10.6, label="2")
    stone = dict(floor_mat="chapel_slab", wall_mat="chapel_plaster", ceil_mat="chapel_panel", skirting="chapel_base", crown=None, window_trim=None)
    narthex = I.room("narthex", 0, rect=(3.6, v0, 13.8, 6.85), lamps="always", **stone)
    gstair = I.room("gallery stair", 0, rect=(1.35, 2.95, 3.4, 6.85), lamps="always", **{**stone, "floor_mat": "chapel_cork"})
    cloak = I.room("cloakroom", 0, rect=(14.0, 2.95, 16.65, 6.85), lamps="always", **{**stone, "floor_mat": "chapel_cork"})
    nave = I.room("nave", 0, rect=(AXIS - HALF, 7.1, AXIS + HALF, 26.3), h=RIDGE - NAVE, use="church", lamps="always", **stone)
    chancel = I.room("chancel", 0, rect=(3.5, 26.6, 13.9, 31.2), y=CHANCEL, h=RIDGE - CHANCEL, use="church", lamps="always", **{**stone, "floor_mat": "chapel_marble"})
    sanctuary = I.room("sanctuary", 0, rect=(AXIS - 3.0, 31.5, AXIS + 3.0, 35.2), y=SANCTUARY, h=10.8, use="church", lamps="always", **{**stone, "floor_mat": "chapel_marble", "ceil_mat": "chapel_vault"})
    hall_w = I.room("stair hall", 0, rect=(0.85, 26.6, 3.15, 31.4), lamps="always", **stone)
    lobby = I.room("lift lobby", 0, rect=(14.25, 26.6, 17.2, 28.9), lamps="always", **stone)
    gallery = I.room("gallery", 1, rect=(3.6, 1.6, 13.8, 6.85), use="church", lamps="always", **{**stone, "floor_mat": "oak_boards_dark"})
    landing = I.room("gallery landing", 1, rect=(1.35, 2.95, 3.4, 6.85), h=2.8, lamps="always", **{**stone, "floor_mat": "chapel_cork"})
    low = dict(wall_mat="chapel_low", skirting="oak_dark", lamps="always", windows=False)
    hall = I.room("lower hall", -1, poly=[(0.85, 11.75), (17.1, 11.75), (17.1, 26.4), (12.75, 26.4), (12.75, 16.2), (4.75, 16.2), (4.75, 26.4), (0.85, 26.4)], floor_mat="chapel_tile", dado=("oak", 1.1), use="hall", **low)
    small = I.room("lower chapel", -1, rect=(5.0, 16.45, 12.5, 31.0), floor_mat="chapel_cork", crown="chapel_low", **low)
    recess = I.room("lower chancel", -1, rect=(6.2, 31.25, 11.3, 35.3), floor_mat="chapel_cork", **low)
    lounge = I.room("lounge", -1, rect=(1.4, 3.0, 6.5, 11.1), floor_mat="chapel_boards", ceil_mat="ceiling_grid", crown="trim_white", **{**low, "wall_mat": "chapel_lounge"})
    dining = I.room("dining room", -1, rect=(6.75, 3.0, 16.6, 11.1), floor_mat="chapel_boards", ceil_mat="ceiling_grid", crown="trim_white", **{**low, "wall_mat": "chapel_lounge"})
    stair_low = I.room("lower stair", -1, rect=(0.85, 26.6, 3.15, 31.4), floor_mat="chapel_tile", **low)
    lobby_low = I.room("lower lobby", -1, rect=(14.25, 26.6, 17.2, 28.9), floor_mat="chapel_tile", **low)

    # ---- ways
    for d in ways:
        I.entry(narthex, d)
    for u in (5.3, AXIS, 12.1):
        pointed_doors(I, narthex, nave, u, 1.6, 2.35, state="open", into=nave)
    oak = dict(leaf="chapel_carve", frame="chapel_screen")
    I.door(narthex, gstair, at=3.33, w=0.74, into=narthex, hinge="right", **oak)
    I.door(narthex, cloak, at=5.4, into=cloak, **oak)
    I.stair(gstair, landing, (1.45, 3.73, 3.3, 6.81), up="back", kind="dogleg", turn="left", mat="chapel_cork", rail="oak", gap=0.05, side="chapel_plaster")
    I.door(landing, gallery, at=3.33, w=0.74, into=gallery, hinge="left", **oak)
    arch = I.opening(gallery, nave, w=10.16, h=10.2, frame=None)
    I.arch(arch, 5.3, "pointed", "chapel_plaster", case="chapel_arch", w=0.22, d=0.06, n=9)
    I.steps(nave, (5.0, 25.1, 12.4, 26.3), NAVE, CHANCEL, up="back", mat="chapel_marble")
    arch = I.opening(nave, chancel, at=AXIS, w=9.7, h=12.2, frame=None)
    I.arch(arch, 5.2, "pointed", "chapel_arch", case="chapel_arch", w=0.36, d=0.10, n=9)
    I.steps(chancel, (6.0, 30.6, 11.4, 31.2), CHANCEL, SANCTUARY, up="back", mat="chapel_marble")
    arch = I.opening(chancel, sanctuary, at=AXIS, w=5.4, h=10.3, frame=None)
    I.arch(arch, 2.7, "round", "chapel_arch", case="chapel_arch", w=0.30, d=0.08, n=9)
    I.door(nave, hall_w, at=2.42, into=hall_w, **oak)
    I.door(nave, lobby, at=15.0, into=lobby, hinge="right", **oak)
    I.stair(stair_low, hall_w, (0.95, 27.75, 3.05, 31.3), up="back", kind="dogleg", turn="left", mat="chapel_cork", rail="iron", gap=0.06, side="chapel_low")
    I.lift((14.45, 29.1, 16.05, 30.7), [(-1, lobby_low), (0, lobby)])
    I.door(hall, stair_low, at=2.0, into=hall, **oak)
    I.opening(hall, lobby_low, at=15.6, w=1.5, h=2.2, frame="oak")
    I.door(hall, small, at=AXIS, w=1.5, h=2.1, leaves=2, into=small, state="open", **oak)
    arch = I.opening(small, recess, at=8.75, w=4.4, h=2.72, frame=None)
    I.arch(arch, 0.55, "segment", "chapel_arch", case="chapel_arch", w=0.22, d=0.05)
    I.door(hall, lounge, at=4.0, into=lounge, **oak)
    I.door(hall, dining, at=11.9, w=1.5, leaves=2, into=dining, **oak)

    _narthex(I, narthex, gstair, cloak, landing, ways)
    _nave(I, b, nave)
    _gallery(I, b, gallery)
    _chancel(I, chancel)
    _sanctuary(I, b, sanctuary)
    _halls(I, hall_w, lobby, stair_low, lobby_low)
    _lower(I, hall, small, recess, lounge, dining)


def _narthex(I, r, gstair, cloak, landing, ways):
    m = I.mesh(r)
    top, v0 = r.y + r.h, r.rect[1]
    for k in range(8):                                   # a flat ceiling of oak beams
        v = v0 + 0.3 + (6.35 - v0 - 0.3) * k / 7
        m.box("chapel_screen", 3.6, top - 0.22, v - 0.09, 13.8, top, v + 0.09, "+y-x+x")
    for u in (6.15, 11.25):
        m.box("chapel_screen", u - 0.13, top - 0.3, v0, u + 0.13, top, 6.85, "+y-z+z")
    for u in (4.9, AXIS, 12.5):
        I.ceil_put(r, "pendant_dome", u, 4.0, tint="#5A4632")
    for d in ways:
        I.put(r, "doormat", d.u, v0 + 0.6, 0)
    for u in (6.9, 10.5):
        I.wall_put(r, "sconce_candle", "back", u, y=0.55, tint="#5A4632")       # over the camera of whoever turns round at these doors
    for v, w in ((4.95, "left"), (v0 + 1.0, "right")):
        I.put(r, "bench_wood", 3.95 if w == "left" else 13.45, v, 90 if w == "left" else 270, tint=OAK)
    I.wall_put(r, "table_console", "front", 5.1, tint=OAK)
    I.put(r, "flowers", 5.1, v0 + 0.25, y=0.8)
    I.put(r, "papers", 4.75, v0 + 0.2, y=0.8)
    I.wall_put(r, "stand_brochures", "front", 12.3, tint=OAK)
    I.put(r, "umbrella_stand", 13.5, 4.35, 0)
    I.wall_put(r, "noticeboard", "left", 6.0, tint=OAK)
    I.wall_put(r, "noticeboard", "right", 3.6, tint=OAK)
    I.wall_put(r, "exit_wall", "front", 8.68, y=0.45)
    I.wall_put(r, "extinguisher", "right", 6.4)
    I.wall_put(r, "switch_double", "left", 4.1)
    I.wall_put(r, "alarm_pull", "front", 6.35)
    I.wall_put(r, "radiator_column", "front", 11.4)
    for r2, u, v in ((gstair, 2.4, 3.4), (landing, 2.4, 3.4)):
        I.ceil_put(r2, "flush_dome", u, v)
        I.wall_put(r2, "switch", "front", 1.75)
    I.wall_put(gstair, "picture_portrait", "front", 2.3, tint=OAK)
    I.wall_put(landing, "exit_wall", "right", 3.33, y=0.1)
    # ---- cloakroom
    for v in (4.0, 5.6):
        I.wall_put(cloak, "coat_hooks", "right", v, tint=OAK)
    I.put(cloak, "bench_wood", 16.3, 4.8, 270, tint=OAK)
    I.wall_put(cloak, "table_console", "front", 15.2, tint=OAK)
    I.put(cloak, "books_pile", 15.0, 3.12, y=0.8)
    I.put(cloak, "umbrella_stand", 14.35, 3.3)
    I.wall_put(cloak, "mirror_wall", "back", 15.3, tint=OAK)
    I.wall_put(cloak, "radiator_column", "back", 15.3)
    I.wall_put(cloak, "switch", "left", 4.55)
    I.ceil_put(cloak, "pendant_globe", 15.3, 4.7)


def _nave(I, b, r):
    m = I.mesh(r)
    L, R, y0 = AXIS - HALF, AXIS + HALF, r.y
    at, trusses = bays(b)
    # ---- the floor: a red border, a strip up the middle
    for q in ((AXIS - 0.62, 7.12, AXIS - 0.5, 24.4), (AXIS + 0.5, 7.12, AXIS + 0.62, 24.4), (L + 0.02, 24.4, R - 0.02, 24.52), (L + 0.7, 7.1, L + 0.8, 24.4), (R - 0.8, 7.1, R - 0.7, 24.4)):
        face(m, "chapel_border", [(q[0], y0 + 0.003, q[1]), (q[2], y0 + 0.003, q[1]), (q[2], y0 + 0.003, q[3]), (q[0], y0 + 0.003, q[3])], (q[0], 9, q[1]))
    # ---- roof
    for a, c in zip((FRONT_WALL, *trusses[1:-1]), (*trusses[1:-1], BACK_WALL)):
        roof(m, a, c, L, R, along=3)
    for v in trusses:
        I.put(r, "chapel_truss", AXIS, v, 0)
    # ---- shafts under the trusses, a string course below the windows, the stone base
    for wall, u, s in (("left", L, 1), ("right", R, -1)):
        for v in trusses[1:-1]:
            a, c = sorted((u, u + s * 0.13))
            m.box("chapel_shaft", a, y0, v - 0.2, c, 8.4, v + 0.2, "-y+y")
            for t in (-1, 1):
                m.cyl("chapel_shaft", u + s * 0.14, v + t * 0.12, y0 + 0.3, 8.35, 0.05, n=6, caps=False)
            a, c = sorted((u, u + s * 0.22))
            m.box("chapel_base", a, y0, v - 0.27, c, y0 + 0.28, v + 0.27, "-y")
        with I.on_wall(r, wall, 16.7) as w:
            w.box("chapel_shaft", -9.6, 3.72, 0, 9.6, 3.8, 0.07, "-z-x+x")
            w.box("chapel_shaft", -9.6, 3.8, 0, 9.6, 3.86, 0.045, "-z-x+x-y")
            w.box("chapel_shaft", -9.6, 10.42, 0, 9.6, 10.6, 0.10, "-z-x+x")
        # ---- the niches: low pointed arches under the windows, seat height sills
        for i, v in enumerate(at):
            with I.on_wall(r, wall, v) as w:
                for a, c in ((-1.05, 0.0), (0.0, 1.05)):
                    pts = [(a + 0.06 + x, h) for x, h in arch_curve("pointed", 0.93, 1.75, 0.72, 5)]
                    w.poly("chapel_shaft", [(a + 0.06, 0.62, 0.004), (c - 0.06, 0.62, 0.004)] + [(x, h, 0.004) for x, h in pts[::-1]])
                    band(w, "chapel_arch", [(a + 0.06, 0.62)] + pts + [(c - 0.06, 0.62)], 0.05, 0.0, 0.07)
                w.box("chapel_arch", -1.12, 0.5, 0, 1.12, 0.62, 0.12, "-z")
            if i % 2 == 0:
                I.wall_put(r, "radiator_column", wall, v - 0.55 * s, y=0.0, tint="#8E8373", loose=False)
        for v in trusses[1:-1]:
            I.wall_put(r, "sconce_candle", wall, v, y=0.35, off=0.13, tint="#5A4632")
    # ---- windows, each with its own main colour
    blue, red, gold, green = ("stained_blue", "stained_navy"), ("stained_red", "stained_navy", "stained_blue"), ("stained_gold", "stained_blue", "stained_navy"), ("stained_green", "stained_blue", "stained_navy")
    order = {"left": (blue, red, blue, green), "right": (red, blue, gold, blue)}
    robes = ["stained_red", "stained_green", "stained_gold", "stained_blue"]
    for w in b.windows:
        side = _side(w)
        if side is None:                                 # those of the front and of the river side: _gallery(), _sanctuary()
            continue
        k = min(range(len(at)), key=lambda i: abs(at[i] - w.v))
        if abs(at[k] - w.v) > 1.0:                       # beside the gallery or the chancel: stone inside
            I.skip_window(w.i, "blank wall beside the nave")
            continue
        f = order[side][k % 4]
        turn = robes[k % 4:] + robes[:k % 4]
        I.window(w.i, light=0.30, arch=("pointed", 0.873 * w.w), draw=_glass.two_lights(f, "stained_red" if f[0] != "stained_red" else "stained_gold", turn, "chapel_arch"))
    # ---- pews: 17 rows, 340 places, two of them short for wheelchairs
    for i in range(17):
        v = 23.45 - 0.9 * i
        I.put(r, "chapel_pew", AXIS - 0.85 - 2.7, v, 180, tint="#7A2230", tint2=PEW)
        if i in (5, 11):
            I.put(r, "chapel_pew_short", AXIS + 0.85 + 1.2 + 2.1, v, 180, tint="#7A2230", tint2=PEW)
        else:
            I.put(r, "chapel_pew", AXIS + 0.85 + 2.7, v, 180, tint="#7A2230", tint2=PEW)
    for s in (-1, 1):                                    # the panelled desk before the first row
        with I.frame(r, AXIS + s * 3.55, 24.15, 0) as w:
            w.box("chapel_pew", -2.7, 0, -0.03, 2.7, 0.86, 0.03, "-y")
            w.box("chapel_pew", -2.74, 0.86, -0.13, 2.74, 0.9, 0.08)
            for k in range(9):
                x = -2.4 + 0.6 * k
                for z, t in ((-0.035, -1), (0.035, 1)):
                    pts = [(x - 0.22, 0.14), (x + 0.22, 0.14)] + [(x - 0.22 + a, h) for a, h in arch_curve("pointed", 0.44, 0.5, 0.26, 3)[::-1]]
                    pts = [(a, h, z) for a, h in pts]
                    w.poly("chapel_carve", pts if t > 0 else pts[::-1])
        I.solid(r, (AXIS + s * 3.55 - 2.72, 24.05, AXIS + s * 3.55 + 2.72, 24.25), 0, 0.9)
    # ---- before the chancel
    I.put(r, "pulpit_side", 4.02, 25.15, 30, tint=OAK)      # (clear of the way from the nave to the door in the corner)
    I.put(r, "lectern_eagle", 13.45, 25.35, 25, tint="#BA9650")
    I.put(r, "armchair_wing", 15.28, 25.0, 270, tint=RED, tint2=OAK)
    for u in (4.86, 12.54):                              # low oak rails beside the steps
        with I.frame(r, u, 25.7, 90) as w:
            w.box("chapel_carve", -0.6, 0.78, -0.035, 0.6, 0.86, 0.035)
            for x in (-0.55, 0, 0.55):
                w.box("chapel_carve", x - 0.035, 0, -0.03, x + 0.035, 0.78, 0.03, "-y+y")
        I.solid(r, (u - 0.05, 25.1, u + 0.05, 26.28), 0, 0.86)
    I.wall_put(r, "board_hymns", "right", 25.75, y=1.55, tint=OAK)
    I.wall_put(r, "board_hymns", "left", 25.75, y=1.55, tint=OAK)
    # ---- the back of the nave
    I.put(r, "font_baptism", 2.75, 7.95, 0, tint="#CFC6B4")
    I.wall_put(r, "candles_votive", "right", 7.75)
    for u in (6.9, 10.5):
        I.wall_put(r, "table_console", "front", u, tint=OAK)
        I.put(r, "books_pile", u - 0.25, 7.3, 0, y=0.8)
        I.put(r, "books_pile", u + 0.2, 7.28, 40, y=0.8)
    I.wall_put(r, "stand_brochures", "front", 13.6, tint=OAK)
    for u in (5.3, 12.1):
        I.wall_put(r, "exit_wall", "front", u, y=0.45)
    # ---- lanterns
    for v in trusses:
        for u in (L + 1.95, R - 1.95):
            I.ceil_put(r, "chapel_lantern", u, v, drop=RIDGE - NAVE - brace(HALF - 1.95))
    with I.frame(r, AXIS, 25.75, 0) as w:                # a dark bar with spots for the chancel steps
        w.rod("iron_black", (-3.2, 11.0, 0), (3.2, 11.0, 0), 0.03, 6)
        for k in range(6):
            x = -2.8 + 1.12 * k
            w.box("iron_black", x - 0.07, 10.72, -0.06, x + 0.07, 10.98, 0.12)
            w.quad("lamp_warm", (x - 0.055, 10.735, -0.05), (x + 0.055, 10.735, -0.05), (x + 0.055, 10.735, 0.1), (x - 0.055, 10.735, 0.1))
        for x in (-3.0, 3.0):
            w.rod("iron_black", (x, 11.0, 0), (x, 13.4, 0), 0.01, 4)
    I.light(r, AXIS - 2, 25.6, 8.5, 1.8)
    I.light(r, AXIS + 2, 25.6, 8.5, 1.8)


def _gallery(I, b, r):
    m = I.mesh(r)
    roof(m, 1.6, 6.85, 3.6, 13.8, top=r.y + r.h - 0.01, along=3)
    # ---- the great south window and the three small ones at its foot
    for w in b.windows:
        if abs((w.facing + 180) % 360 - 180) < 30:
            great = w.w > 1.5
            I.window(w.i, light=0.3, arch=("pointed", 0.851 * w.w if great else 0.545 * w.w), draw=_south if great else _low)
    # ---- the oak front, pointed panels to the nave
    I.item(r, (3.62, 6.66, 0, 13.78, 6.74, 0.98), "chapel_carve")
    I.item(r, (3.62, 6.58, 0.98, 13.78, 6.82, 1.04), "chapel_carve", solid=False)
    with I.frame(r, AXIS, 6.745, 180) as w:
        for k in range(17):
            x = -4.8 + 0.6 * k
            pts = arch_curve("pointed", 0.42, 0.62, 0.24, 4)
            w.poly("chapel_screen", [(x - 0.21, 0.12, 0.002), (x + 0.21, 0.12, 0.002)] + [(x - 0.21 + a, h, 0.002) for a, h in pts[::-1]])
            band(w, "chapel_pew", [(x - 0.21, 0.12)] + [(x - 0.21 + a, h) for a, h in pts] + [(x + 0.21, 0.12)], 0.035, 0.0, 0.025)
    for s in (-1, 1):
        I.put(r, "pew_long", AXIS + s * 2.75, 5.85, 180, tint="#7A2230", tint2=PEW)
        I.row(r, "chapel_chair", (AXIS + s * 1.2, 4.75), (AXIS + s * 4.4, 4.75), 6, 180, tint="#7A2230")
    I.wall_put(r, "table_console", "right", 3.0, tint=OAK)
    I.put(r, "music_stand", 5.3, 3.2, 150)
    I.put(r, "music_stand", 11.9, 3.2, 210)
    I.wall_put(r, "sconce_candle", "left", 5.2, tint="#5A4632")
    I.wall_put(r, "sconce_candle", "right", 5.2, tint="#5A4632")
    I.wall_put(r, "bookcase_low", "left", 5.9, tint=OAK)
    I.ceil_put(r, "chapel_lantern", AXIS - 2.6, 3.4, drop=RIDGE - NAVE - slope(2.6) - 1.35)
    I.ceil_put(r, "chapel_lantern", AXIS + 2.6, 3.4, drop=RIDGE - NAVE - slope(2.6) - 1.35)


def _south(m, o):
    """Three lights under a rosette and two small foils."""
    W, y0, y1, z = o.w, o.y0, o.y1, -o.gap + 0.05
    s, st = y1 - 0.851 * W, "chapel_arch"
    m.poly(st, [(0, y0, z - 0.01), (W, y0, z - 0.01)] + [(x, y, z - 0.01) for x, y in arch_curve("pointed", W, s, y1 - s, 9)[::-1]])
    w = (W - 0.09 * 4) / 3
    fields = (("stained_blue", "stained_navy"), ("stained_navy", "stained_blue"), ("stained_blue", "stained_navy"))
    for k in range(3):
        x0 = 0.09 + k * (w + 0.09)
        top = s + (0.08 if k == 1 else -0.22) - 0.95 * w
        ring = _glass.light_outline(x0, x0 + w, y0 + 0.1, top, w * 0.95)
        _glass.lancet(m, ring, z, fields[k], "stained_red" if k % 2 == 0 else "stained_gold",
                      [(y0 + 0.95, w * 0.34, "stained_red"), (y0 + 1.95, w * 0.34, "stained_green" if k != 1 else "stained_gold")], pitch=(0.2, 0.28), border=0.08)
        band(m, st, [(x0, y0 + 0.1)] + [(x0 + a, h) for a, h in arch_curve("pointed", w, top, w * 0.95, 6)] + [(x0 + w, y0 + 0.1)], 0.05, z, z + 0.09)
    _glass.quatrefoil(m, W / 2, s + 0.9, 0.62, z, ("stained_blue", "stained_red"), st, 0.08)
    for x in (W / 2 - 0.9, W / 2 + 0.9):
        _glass.quatrefoil(m, x, s + 0.2, 0.27, z, ("stained_red", "stained_blue"), st, 0.05)


def _low(m, o):
    """One small light."""
    z = -o.gap + 0.05
    _glass.lancet(m, _glass.light_outline(0.0, o.w, o.y0, o.y1 - 0.545 * o.w, 0.545 * o.w), z, ("stained_gold", "stained_red"), "stained_blue", border=0.06)


def _chancel(I, r):
    m = I.mesh(r)
    roof(m, 26.6, 31.2, 3.5, 13.9, along=3)
    for wall, s, u, rot in (("left", 1, 3.5, 90), ("right", -1, 13.9, 270)):
        # ---- the organ screen: dark cloth, three tiers of lattice, buttresses with knobs between them
        foot, tall = 3.95 - r.y, 7.55
        with I.on_wall(r, wall, 28.9) as w:
            w.box("chapel_screen", -2.2, foot - 0.32, 0, 2.2, foot, 0.42, "-z")
            w.box("chapel_carve", -2.24, foot - 0.12, 0, 2.24, foot - 0.04, 0.48, "-z")
            w.quad("chapel_cloth", (-2.1, foot, 0.2), (2.1, foot, 0.2), (2.1, foot + tall, 0.2), (-2.1, foot + tall, 0.2))
            for x in (-2.12, 2.12):
                w.box("chapel_screen", x - 0.06, foot, 0, x + 0.06, foot + tall, 0.32, "-z")
            for k in range(6):
                x = -2.05 + 0.82 * k
                w.box("chapel_screen", x - 0.045, foot, 0.2, x + 0.045, foot + tall - 0.1, 0.36, "-z")
                w.cyl("chapel_screen", x, 0.31, foot + tall - 0.1, foot + tall + 0.42, 0.05, 0.012, n=5)
                for y in (foot + 0.05, foot + 2.5, foot + 5.0):
                    w.box("chapel_carve", x - 0.075, y, 0.3, x + 0.075, y + 0.16, 0.41, "-z")
            for y in (foot + 2.44, foot + 4.94, foot + tall - 0.12):
                w.box("chapel_carve", -2.12, y, 0.2, 2.12, y + 0.11, 0.38, "-z")
            for k in range(5):                           # gables over the top tier
                x = -1.64 + 0.82 * k
                w.poly("chapel_carve", [(x - 0.36, foot + tall, 0.3), (x + 0.36, foot + tall, 0.3), (x, foot + tall + 0.62, 0.3)])
                w.poly("chapel_screen", [(x - 0.22, foot + tall + 0.05, 0.303), (x + 0.22, foot + tall + 0.05, 0.303), (x, foot + tall + 0.4, 0.303)])
        for k in range(5):
            for j in range(3):
                I.wall_put(r, "chapel_lattice", wall, 28.9 - 1.64 + 0.82 * k, y=foot + 0.02 + 2.5 * j, off=0.23)
        # ---- panelling and two rows of stalls under it
        rect = (3.5, 26.62, 4.5, 31.05) if s > 0 else (12.9, 26.62, 13.9, 31.05)
        I.platform(r, rect, STALLS, "chapel_carve", "chapel_screen")
        for k in range(3):
            I.wall_put(r, "panelling", wall, 27.7 + 1.2 * k, y=STALLS - CHANCEL, tint="#6B3F22")
        for v in (27.72, 29.93):
            I.put(r, "chapel_stall", u + s * 0.47, v + 0.02, rot, y=STALLS - CHANCEL, tint="#7A2230", tint2="#6B3F22")
            if s > 0 or v < 28:
                I.put(r, "chapel_stall", u + s * 1.5, v + 0.02, rot, tint="#7A2230", tint2="#6B3F22")
                for t in (-0.6, 0.6):
                    I.put(r, "lamp_desk", u + s * 1.98, v + t, rot + 180, y=0.86, tint="#BA9650")
    I.put(r, "organ_console", 11.95, 29.72, 90, tint="#6B3F22")
    y = r.y + 0.003
    for q in ((AXIS - 1.4, 26.62, AXIS - 1.22, 30.6), (AXIS + 1.22, 26.62, AXIS + 1.4, 30.6)):
        face(m, "chapel_strip", [(q[0], y, q[1]), (q[2], y, q[1]), (q[2], y, q[3]), (q[0], y, q[3])], (q[0], 9, q[1]))
    for u in (AXIS - 2.3, AXIS + 2.3):
        I.ceil_put(r, "chapel_lantern_short", u, 28.9, drop=1.55)


def _sanctuary(I, b, r):
    m = I.mesh(r)
    R, spring = VAULT
    v0, v1 = r.rect[1], r.rect[3]
    # ---- the coffered barrel vault
    n, k_along = 10, 5
    pt = lambda k, rad=R: (AXIS - rad * math.cos(math.pi * k / n), spring + rad * math.sin(math.pi * k / n))
    for k in range(n):
        a, c = pt(k), pt(k + 1)
        for j in range(k_along):
            p, q = v0 + (v1 - v0) * j / k_along, v0 + (v1 - v0) * (j + 1) / k_along
            face(m, "chapel_vault", [(*a, p), (*c, p), (*c, q), (*a, q)], (AXIS, spring, (p + q) / 2))
    for j in range(k_along + 1):
        v = min(max(v0 + (v1 - v0) * j / k_along, v0 + 0.07), v1 - 0.07)
        for k in range(n):
            a, c, a2, c2 = pt(k), pt(k + 1), pt(k, R - 0.13), pt(k + 1, R - 0.13)
            face(m, "chapel_screen", [(*a2, v - 0.07), (*c2, v - 0.07), (*c2, v + 0.07), (*a2, v + 0.07)], (AXIS, spring, v))
            face(m, "chapel_screen", [(*a, v - 0.07), (*c, v - 0.07), (*c2, v - 0.07), (*a2, v - 0.07)], (a[0], a[1], v - 9))
            face(m, "chapel_screen", [(*a, v + 0.07), (*c, v + 0.07), (*c2, v + 0.07), (*a2, v + 0.07)], (a[0], a[1], v + 9))
    for k in range(0, n + 1):
        d = 0.045 / R * n / math.pi
        a, c, a2, c2 = pt(k - d), pt(k + d), pt(k - d, R - 0.09), pt(k + d, R - 0.09)
        if k == 0 or k == n:
            continue
        face(m, "chapel_screen", [(*a2, v0), (*c2, v0), (*c2, v1), (*a2, v1)], (AXIS, spring, (v0 + v1) / 2))
        face(m, "chapel_screen", [(*a, v0), (*a2, v0), (*a2, v1), (*a, v1)], (a[0] - 5 * math.sin(math.pi * k / n), a[1] - 5 * math.cos(math.pi * k / n), v0))
        face(m, "chapel_screen", [(*c, v0), (*c2, v0), (*c2, v1), (*c, v1)], (c[0] + 5 * math.sin(math.pi * k / n), c[1] + 5 * math.cos(math.pi * k / n), v0))
    for s, wall in ((-1, "left"), (1, "right")):         # a carved cornice where it springs
        with I.on_wall(r, wall, (v0 + v1) / 2) as w:
            w.box("chapel_carve", -1.95, spring - r.y - 0.2, 0, 1.95, spring - r.y, 0.12, "-z-x+x")
            w.box("chapel_carve", -1.95, 2.45, 0, 1.95, 2.55, 0.08, "-z-x+x")
        for v in (32.15, 33.45):
            I.wall_put(r, "panelling", wall, v, tint=OAK)
    # ---- the round window
    for w in b.windows:
        if abs(w.facing - 180) < 30:
            if w.w > 2:
                I.window(w.i, light=0.35, draw=_glass.rose("chapel_arch"))
            else:
                I.skip_window(w.i, "blank wall behind the carved screen")
    # ---- the carved screen under it: five niches, five plain figures
    with I.on_wall(r, "back", AXIS) as w:
        w.box("chapel_carve", -1.62, 0, 0, 1.62, 1.95, 0.3, "-z-y")
        for k in range(6):                               # linenfold panels
            x = -1.36 + 0.545 * k
            w.box("chapel_pew", x - 0.21, 0.25, 0.3, x + 0.21, 1.7, 0.318, "-z")
            for j in range(4):
                w.box("chapel_carve", x - 0.17 + 0.1 * j, 0.32, 0.318, x - 0.13 + 0.1 * j, 1.62, 0.335, "-z")
        w.box("chapel_pew", -1.7, 1.95, 0, 1.7, 2.09, 0.36, "-z")
        w.quad("chapel_screen", (-1.6, 2.09, 0.05), (1.6, 2.09, 0.05), (1.6, 5.2, 0.05), (-1.6, 5.2, 0.05))
        for k in range(5):
            x, tall = -1.26 + 0.63 * k, (0.0, 0.25, 0.75, 0.25, 0.0)[k]
            head = 3.75 + tall
            for t in (-1, 1):
                w.box("chapel_carve", x + t * 0.315 - 0.045, 2.09, 0.05, x + t * 0.315 + 0.045, head + 0.3, 0.32, "-z")
                w.cyl("chapel_carve", x + t * 0.315, 0.25, head + 0.3, head + 0.95, 0.055, 0.01, n=4)
            pts = [(x - 0.27 + a, h) for a, h in arch_curve("pointed", 0.54, head - 0.1, 0.5, 5)]
            for (xa, ya), (xb, yb) in zip(pts, pts[1:]):  # the wall over the niche, a steep gable on it
                g = lambda u: head + 1.15 - abs(u - x) * 3.1
                w.quad("chapel_carve", (xa, ya, 0.28), (xb, yb, 0.28), (xb, g(xb), 0.28), (xa, g(xa), 0.28))
                w.quad("chapel_screen", (xa, ya, 0.05), (xb, yb, 0.05), (xb, yb, 0.28), (xa, ya, 0.28))
            band(w, "chapel_pew", pts, 0.045, 0.28, 0.33)
            band(w, "chapel_pew", [(x - 0.27, head + 0.31), (x, head + 1.16), (x + 0.27, head + 0.31)], 0.05, 0.26, 0.34)
            w.cyl("chapel_pew", x, 0.3, head + 1.16, head + 1.42, 0.05, 0.0 + 0.012, n=5)
            w.cyl("chapel_carve", x, 0.18, 2.09, 2.3, 0.2, 0.17, n=8)
    I.solid(r, (AXIS - 1.7, 34.82, AXIS + 1.7, 35.2), 0, 4)
    for k in range(5):
        I.put(r, "chapel_saint", AXIS - 1.26 + 0.63 * k, 35.01, 0, y=2.38 + (0.0, 0.06, 0.2, 0.06, 0.0)[k])
    # ---- the pipes beside it, their tops rising outward
    for s in (-1, 1):
        for k in range(12):
            t = k / 11
            u, rad = AXIS + s * (1.78 + 1.12 * t), 0.045 + 0.018 * (k % 3 == 0) + 0.012 * t
            top = 5.6 + 2.0 * t
            v = 35.04 - 0.09 * (k % 2)
            m.cyl("chapel_pipe", u, v, r.y + 2.75, r.y + top, rad, n=7, caps=True)
            m.cyl("chapel_pipe", u, v, r.y + 2.3, r.y + 2.75, 0.018, rad, n=7, caps=False)
            m.box("iron_black", u - rad * 0.55, r.y + 2.86, v - rad - 0.004, u + rad * 0.55, r.y + 2.93, v - rad + 0.02, "+z")
        a, c = sorted((AXIS + s * 1.7, AXIS + s * 2.98))
        m.box("chapel_carve", a, r.y, 34.8, c, r.y + 2.3, 35.2, "+z-y")
        m.box("chapel_pew", a, r.y + 2.3, 34.76, c, r.y + 2.4, 35.2, "+z")
        m.box("chapel_pew", a, r.y + 4.55, 34.85, c, r.y + 4.68, 35.16, "+z")
        I.solid(r, (a, 34.78, c, 35.2), 0, 2.4)
    # ---- the altar on its step
    I.platform(r, (AXIS - 2.1, 32.55, AXIS + 2.1, 34.78), ALTAR, "chapel_marble", "chapel_strip")
    with I.frame(r, AXIS, 33.75, 0, y=ALTAR - SANCTUARY) as w:
        w.box("chapel_carve", -1.3, 0, -0.42, 1.3, 0.92, 0.42, "-y")
        w.box("chapel_pew", -1.36, 0.92, -0.47, 1.36, 1.0, 0.47)
        w.box("chapel_pew", -1.36, 0, -0.47, 1.36, 0.1, 0.47, "-y")
        for k in range(7):
            x = -1.08 + 0.36 * k
            pts = arch_curve("round", 0.26, 0.55, 0.13, 3)
            w.poly("chapel_screen", [(x - 0.13, 0.16, 0.423), (x + 0.13, 0.16, 0.423)] + [(x - 0.13 + a, h, 0.423) for a, h in pts[::-1]])
            band(w, "chapel_pew", [(x - 0.13, 0.16)] + [(x - 0.13 + a, h) for a, h in pts] + [(x + 0.13, 0.16)], 0.03, 0.42, 0.45)
        w.box("linen", -1.1, 1.0, -0.44, 1.1, 1.006, 0.48)
        w.box("linen", -0.5, 0.62, 0.47, 0.5, 1.0, 0.484, "-z")
        for k, c in enumerate(("fabric_blue", "chapel_gold", "fabric_red", "chapel_gold", "fabric_blue")):
            w.box(c, -0.5, 0.68 + 0.035 * k, 0.484, 0.5, 0.715 + 0.035 * k, 0.488, "-z")
        w.box("paper", -0.2, 1.006, -0.1, -0.005, 1.05, 0.16)
        w.box("paper", 0.005, 1.006, -0.1, 0.2, 1.05, 0.16)
        for x in (-0.95, 0.95):
            w.lathe("brass", x, 0, [(0.08, 1.006), (0.07, 1.03), (0.02, 1.06), (0.025, 1.18), (0.05, 1.22), (0.0, 1.23)], 8)
            w.cyl("paper", x, 0, 1.22, 1.5, 0.022, n=6)
            w.lathe("lamp_warm", x, 0, [(0.0, 1.5), (0.012, 1.53), (0.0, 1.58)], 5)
    I.solid(r, (AXIS - 1.36, 33.28, AXIS + 1.36, 34.22), 0, 1.16)
    I.put(r, "candlestick_floor", AXIS - 2.4, 32.3, 0, tint="#BA9650")
    I.put(r, "candlestick_floor", AXIS + 2.4, 32.3, 0, tint="#BA9650")
    for s in (-1, 1):
        I.put(r, "flowers_large", AXIS + s * 2.45, 34.45, 0)
    I.wall_put(r, "table_console", "right", 33.4, tint=OAK)
    I.put(r, "candle_jar", 11.5, 33.2, y=0.8)
    I.ceil_put(r, "lamp_sanctuary", AXIS + 2.1, 32.5, drop=r.y + r.h - (spring + math.sqrt(R * R - 2.1 ** 2)) + 1.0, tint="#BA9650")
    I.light(r, AXIS, 32.0, 6.0, 2.6)
    I.light(r, AXIS, 34.3, 7.3, 1.4)


def _halls(I, hall, lobby, low, lobby_low):
    for r in (hall, low):
        I.ceil_put(r, "flush_dome", 2.0, 27.2)
        I.wall_put(r, "switch", "right", 27.0)
    I.wall_put(hall, "picture_portrait", "left", 27.2, tint=OAK)
    I.wall_put(hall, "exit_wall", "front", 2.42, y=0.0)
    I.wall_put(low, "extinguisher", "left", 27.2)
    for r in (lobby, lobby_low):
        I.ceil_put(r, "flush_dome", 15.2, 27.7)
        I.wall_put(r, "noticeboard", "right", 27.7, tint=OAK)
        I.wall_put(r, "switch", "left", 27.0 if r is lobby else 27.4)
    I.shut_door(lobby, "back", 16.65, w=0.8, leaf="chapel_carve", frame="chapel_screen")
    I.put(lobby, "plant_snake", 14.5, 28.6)
    I.put(lobby_low, "plant_floor", 16.75, 28.4)


def _lower(I, hall, small, recess, lounge, dining):
    # ---- the hall round the small chapel
    for u, v in ((2.8, 14.0), (6.4, 14.0), (10.9, 14.0), (15.0, 14.0), (2.8, 18.4), (2.8, 22.6), (14.9, 18.4), (14.9, 22.6)):
        I.ceil_put(hall, "pendant_globe", u, v, tint="#5A4632")
    I.put(hall, "sofa_3", 2.0, 12.3, 180, tint="#6E4A3A")
    I.put(hall, "sofa_2", 16.55, 14.2, 270, tint="#6E4A3A")
    I.put(hall, "rug_border", 2.4, 13.9, 0, tint="#7A2230")
    I.put(hall, "table_coffee", 2.2, 13.55, 0, tint=OAK)
    I.put(hall, "armchair_club", 3.9, 14.3, 300, tint="#6E4A3A")
    for u, v in ((8.0, 13.4), (14.4, 14.6)):
        I.put(hall, "table_round", u, v, 0, tint=OAK)
        for k in range(4):
            a = 45 + 90 * k
            I.put(hall, "chapel_chair", u + 0.86 * math.cos(math.radians(a)), v + 0.86 * math.sin(math.radians(a)), a + 90 + 0, tint="#7A2230")
    for wall, v, sign in (("left", 18.0, None), ("left", 20.6, "WOMEN"), ("left", 23.0, "MEN"), ("right", 18.0, "STAFF"), ("right", 21.0, None), ("right", 24.2, "STAFF")):
        I.shut_door(hall, wall, v, leaf="chapel_carve", frame="chapel_screen", sign=sign)
    I.wall_put(hall, "fountain", "left", 21.8)
    I.wall_put(hall, "coat_hooks", "right", 12.7, tint=OAK)
    I.wall_put(hall, "noticeboard_large", "left", 16.3, tint=OAK)
    I.wall_put(hall, "noticeboard", "right", 19.5, tint=OAK)
    I.wall_put(hall, "table_console", "right", 22.6, tint=OAK)
    I.put(hall, "flowers", 16.9, 22.6, y=0.8)
    I.put(hall, "plant_floor", 1.3, 26.1)
    I.put(hall, "plant_palm", 16.2, 25.4)
    I.wall_put(hall, "bookcase_low", "left", 24.8, tint=OAK)
    I.wall_put(hall, "exit_wall", "back", 2.0, y=0.05)
    I.wall_put(hall, "extinguisher", "back", 3.4)
    I.wall_put(hall, "switch_double", "back", 7.4)
    I.wall_put(hall, "clock_wall", "back", 11.0, tint=OAK)
    for u in (6.3, 14.6):
        I.wall_put(hall, "picture_landscape", "front", u, tint=OAK)
    I.wall_put(hall, "radiator_column", "front", 14.6)
    I.wall_put(hall, "radiator_column", "back", 6.0)

    # ---- the small chapel under a shallow vault
    m, y = I.mesh(small), small.y
    u0, v0, u1, v1 = small.rect
    top = small.y + small.h
    pts = [(u0 + x, h) for x, h in arch_curve("segment", u1 - u0, top - 0.5, 0.49, 5)]
    for (a, ya), (c, yc) in zip(pts, pts[1:]):
        for k in range(6):
            p, q = v0 + (v1 - v0) * k / 6, v0 + (v1 - v0) * (k + 1) / 6
            face(m, "chapel_low", [(a, ya, p), (c, yc, p), (c, yc, q), (a, ya, q)], (8.75, 0, (p + q) / 2))
    for wall, s in (("left", 1), ("right", -1)):         # a ledge with the light behind it
        with I.on_wall(small, wall, (v0 + v1) / 2) as w:
            w.box("oak", -7.26, 2.28, 0, 7.26, 2.4, 0.14, "-z-x+x")
            w.box("lamp_always", -7.2, 2.4, 0.02, 7.2, 2.42, 0.09, "-z-x+x-y")
    for u in (7.1, 10.4):
        for k in range(5):
            I.ceil_put(small, "downlight", u, 18.2 + 2.6 * k, drop=0.12)
    for i in range(5):
        v = 27.6 - 1.05 * i
        for s in (-1, 1):
            I.row(small, "chapel_chair", (8.75 + s * 0.98, v), (8.75 + s * 2.72, v), 4, 180, tint="#2F7C83")
    for u in (6.75, 10.75):
        I.put(small, "pew", u, 21.6, 180, tint="#2F7C83", tint2=PEW)
    I.put(small, "pew", 6.75, 20.3, 180, tint="#2F7C83", tint2=PEW)
    I.put(small, "rug_runner", 8.75, 26.0, 0, tint="#27345C", tint2="#7A2230")
    I.put(small, "rug_runner", 8.75, 22.6, 0, tint="#27345C", tint2="#7A2230")
    I.put(small, "rug_large", 8.75, 29.4, 0, tint="#7A2230", tint2="#27345C")
    I.put(small, "lectern", 6.4, 29.6, 160, tint=OAK)
    I.put(small, "organ_console", 11.6, 29.3, 90, tint="#A8743C")
    I.wall_put(small, "bookcase_wide", "left", 18.4, tint=OAK)
    I.wall_put(small, "bookcase_wide", "left", 19.7, tint=OAK)
    I.wall_put(small, "table_console", "right", 18.6, tint=OAK)
    I.put(small, "books_pile", 12.3, 18.4, y=0.8)
    for wall in ("left", "right"):
        for v in (22.4, 26.4):
            I.wall_put(small, "sconce_up", wall, v, tint="#5A4632")
    I.wall_put(small, "picture_set", "right", 24.4, tint=OAK)
    I.wall_put(small, "exit_wall", "front", AXIS, y=0.0)
    I.wall_put(small, "switch_double", "front", 9.9)
    I.wall_put(small, "radiator_column", "left", 24.4)
    # ---- its altar space
    I.pane(recess, "back", 8.75, 1.35, 1.9, 1.35, draw=_glass.lit_lancets(3, "chapel_arch"), light=0.4, gap=0.18)
    with I.on_wall(recess, "back", 8.75) as w:
        w.box("oak_dark", -1.1, 0, 0, 1.1, 1.2, 0.09, "-z-y")
        for k in range(4):
            w.box("oak", -1.0 + 0.51 * k, 0.12, 0.09, -0.55 + 0.51 * k, 1.08, 0.105, "-z")
        w.box("oak", -1.16, 1.2, 0, 1.16, 1.28, 0.14, "-z")
    I.solid(recess, (7.6, 35.2, 9.9, 35.3), 0, 1.3)
    with I.frame(recess, 8.75, 34.3, 0) as w:
        w.box("oak", -0.85, 0, -0.35, 0.85, 0.94, 0.35, "-y")
        w.box("oak_dark", -0.92, 0.94, -0.4, 0.92, 1.0, 0.4)
        w.box("chapel_frontal", -0.78, 0.06, 0.35, 0.78, 0.94, 0.37, "-z")
        for k in range(6):
            x = -0.65 + 0.26 * k
            w.quad("chapel_gold", (x - 0.07, 0.5, 0.372), (x, 0.38, 0.372), (x + 0.07, 0.5, 0.372), (x, 0.62, 0.372))
        w.box("chapel_gold", -0.78, 0.82, 0.37, 0.78, 0.86, 0.374, "-z")
        w.box("linen", -0.7, 1.0, -0.36, 0.7, 1.005, 0.41)
        for x in (-0.6, 0.6):
            w.cyl("brass", x, 0, 1.005, 1.1, 0.035, n=8)
            w.cyl("paper", x, 0, 1.1, 1.32, 0.02, n=6)
            w.lathe("lamp_always", x, 0, [(0.0, 1.32), (0.011, 1.35), (0.0, 1.39)], 5)
    I.solid(recess, (7.8, 33.9, 9.7, 34.7), 0, 1.0)
    for wall, v in (("left", 32.6), ("right", 32.6)):
        P = kit.fit(I.mesh(recess), "curtain_stage", 6.42 if wall == "left" else 11.08, 32.9, y=recess.y, rot=90 if wall == "left" else 270, cloth=(39, 52, 92), trim=(39, 52, 92), w=2.6, h=2.7)
        assert P
    I.put(recess, "chapel_chair", 7.2, 34.6, 20, tint="#2F7C83")
    I.put(recess, "candlestick_floor", 10.4, 34.4, 0, tint="#BA9650")
    for u in (7.6, 9.9):
        I.ceil_put(recess, "downlight", u, 33.4)

    # ---- the lounge: twenty chairs in a circle
    I.put(lounge, "rug_large", 3.95, 6.6, 90, tint="#7A2230", tint2="#27345C")
    for k in range(14):
        a = 2 * math.pi * (k + 0.5) / 14
        I.put(lounge, "chapel_chair", 3.95 + 1.95 * math.cos(a), 6.6 + 1.95 * math.sin(a), math.degrees(a) - 90, tint="#2F7C83")
    I.put(lounge, "table_round", 3.95, 6.6, 0, tint="#6E3726")
    I.put(lounge, "flowers", 3.95, 6.6, y=0.75)
    I.wall_put(lounge, "piano_upright", "left", 9.7, tint="#623E2C")
    I.put(lounge, "piano_bench", 2.5, 9.7, 90)
    I.put(lounge, "armchair_wing", 6.02, 10.0, 270, tint="#6E7074", tint2="#623E2C")
    for v in (3.7, 9.0):
        I.put(lounge, "armchair_club", 6.02, v, 270, tint="#6E7074" if v < 5 else "#6C2230")
    I.put(lounge, "armchair_club", 1.9, 3.7, 90, tint="#6C2230")
    I.put(lounge, "table_side", 6.1, 4.45, 0, tint="#6E3726")
    I.put(lounge, "lamp_table", 6.1, 4.45, y=0.58)
    I.wall_put(lounge, "picture_landscape", "right", 6.6, tint="#6E3726")
    I.wall_put(lounge, "picture_landscape", "left", 5.4, tint="#6E3726")
    I.wall_put(lounge, "picture_set", "left", 7.4, tint="#6E3726")
    for u in (2.9, 5.0):                                 # light wells behind teal frames
        _well(I, lounge, u)
        _curtains(I, lounge, "front", u, 1.5, (190, 160, 96))
    for u in (2.6, 4.0, 5.4):
        for v in (4.4, 7.0, 9.6):
            I.ceil_put(lounge, "downlight", u, v)
    I.wall_put(lounge, "switch", "back", 3.3)
    I.wall_put(lounge, "thermostat", "back", 5.2)

    # ---- the dining room
    for u in (8.6, 10.9, 13.2, 15.3):
        for v in (5.4, 8.0):
            I.put(dining, "table_folding", u - 0.35, v, 90, tint="#B8703F")
            for s in (-1, 1):
                I.row(dining, "chair_stack", (u - 0.35 + s * 0.72, v - 0.58), (u - 0.35 + s * 0.72, v + 0.58), 3, 90 * -s, tint="#5B3B2C")
            I.put(dining, "candle_jar", u - 0.35, v, y=0.74)
    I.wall_put(dining, "screen_projection", "left", 6.7)
    I.ceil_put(dining, "projector", 10.0, 6.7, 90)
    I.wall_put(dining, "piano_upright", "back", 15.4, tint="#623E2C")
    I.wall_put(dining, "table_console", "back", 9.9, tint=OAK)
    I.put(dining, "coffee_urn", 9.9, 10.9, y=0.8)
    I.wall_put(dining, "trash_station", "back", 7.7, tint=OAK)
    for u in (8.9, 11.7, 14.5):
        _well(I, dining, u)
        for v in (4.8, 7.0, 9.2):
            I.ceil_put(dining, "troffer_square", u, v)
    I.wall_put(dining, "clock_wall", "back", 13.4, tint=OAK)
    I.wall_put(dining, "switch_double", "back", 13.3)
    I.wall_put(dining, "exit_wall", "back", 11.9, y=0.0)


def _well(I, r, u):
    """A window on to a light well below the pavement: teal frame, a bright panel behind frosted glass."""
    def draw(m, o):
        z = -o.gap + 0.04
        m.quad("chapel_day", (0, o.y0, z), (o.w, o.y0, z), (o.w, o.y1, z), (0, o.y1, z))
        for x in (0.0, o.w / 2 - 0.03, o.w - 0.05):
            m.box("chapel_teal", x, o.y0, z, x + 0.05 + 0.01 * (0 < x < 1), o.y1, z + 0.06, "-y+y")
        for y in (o.y0, o.y0 + (o.y1 - o.y0) * 0.62, o.y1 - 0.05):
            m.box("chapel_teal", 0, y, z, o.w, y + 0.05, z + 0.06)
        band(m, "chapel_teal", [(0, o.y0), (0, o.y1), (o.w, o.y1), (o.w, o.y0)], 0.08, 0.0, 0.02)
        m.box("trim_white", -0.1, o.y0 - 0.04, 0, o.w + 0.1, o.y0, 0.09, "-z")
    I.pane(r, "front", u, 0.95, 1.3, 1.35, draw=draw, light=0.5, gap=0.3)


def _curtains(I, r, wall, at, w, cloth):
    with I.on_wall(r, wall, at) as m:
        for s in (-1, 1):
            for k in range(4):
                x = s * (w / 2 - 0.1 + 0.09 * k)
                m.box("#%02x%02x%02x/fabric" % cloth, x - 0.045, 0.12, 0.03, x + 0.045, 2.5, 0.075 + 0.03 * (k % 2), "-z")
        m.rod("brass", (-w / 2 - 0.35, 2.52, 0.07), (w / 2 + 0.35, 2.52, 0.07), 0.014, 6, True)
