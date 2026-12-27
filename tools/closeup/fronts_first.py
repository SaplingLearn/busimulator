"""The first two bare fronts done with fronts_kit.py, and the example for the other fronts_*.py modules: the foot of
Kenmore Tower (way/29613388, built in kenmore.py) and the Booth Theatre (way/825285416, landmark_booth()).

What is there was seen in published photographs, for looking only; every size is an ESTIMATE by eye. Sources, what was
seen and what is still wrong: refs/survey/bare-fronts.md. No names, numbers or signs.
"""
import math

from . import kit as K, fronts_kit as F
from .kenmore import KT_DEEP, KT_LAND, KT_PORTAL, OUT

G = None

TOWER, BOOTH = "way/29613388", "way/825285416"
BUILDINGS = {TOWER, BOOTH}
RIBS = "ribbed_8a8f93"                               # the Booth's metal: upright ribs, drawn by the game (building-surface.js)
PLAIN = {RIBS: (138, 143, 147)}
FRAME, CONC = "painted_2e2b2a", "trim_concrete_b4b3ad"        # kenmore.py's


def finish(mesh, b, ctx, vols, top):
    (kenmore_tower if b.ref == TOWER else booth)(mesh, b, ctx, vols[0].rings[0], vols[0])


def outer(raw, i, d):
    ring = G.offset_ring_var(raw, [d] * len(raw))
    return K.Wall(ring[i], ring[(i + 1) % len(ring)])


# ---- Kenmore Tower -----------------------------------------------------------------------------------
# Seen (a listing's photograph of the entrance): a pair of glazed doors with steel pulls and bright kick plates in a deep dark
# frame; dark-framed windows between pale piers at both sides of it; round lamps hanging under the lid; a steel rail down the
# steps and rails on the side walls; tall black louvres in the brick; a camera and a red beacon at the right-hand jamb.

def kenmore_tower(mesh, b, ctx, raw, v):
    n = outer(raw, 0, OUT)
    (p0, p1), side = KT_PORTAL, .45
    a, z = p0 + side, p1 - side
    lobby = K.Wall(n.at(a, -KT_DEEP), n.at(z, -KT_DEEP))
    L, y0, door = lobby.L, KT_LAND, .72 * lobby.L
    # out: the plain doors, and the four thin posts that stood for the windows
    K.clear_box(mesh, ctx, lobby, K.Rect(door - 1.1, door + 1.1, y0 - .1, 2.85), .35, ("detail", "close"))
    for u0, u1 in ((0, L / 2 - .2), (door + 1.4, L)):
        K.clear_box(mesh, ctx, lobby, K.Rect(u0, u1, y0 - .1, 3.3), .2, ("detail",))
    F.entrance(mesh, ctx, lobby, door, "2", "doors", y0, .98, 2.3, transom=0, mat=FRAME, opener=False, hours=(15.0, 35.9))
    half, wall = L / 2, .03
    bays = [(.35, 1.75, 1), (2.0, half - .5, 2), (half + .3, door - 1.4, 1), (door + 1.45, L - .3, 1)]
    F.lobby_front(mesh, ctx, lobby, bays[1:2], y0 + .1, 3.2, mat=FRAME)
    F.lobby_front(mesh, ctx, lobby, bays[::2] + bays[3:], y0 + .1, 3.2, mat=FRAME, far=False)
    for u0, u1 in ((0, .35), (1.75, 2.0), (half - .5, half - .2), (half + .2, half + .3), (L - .3, L)):
        lobby.rect(mesh, CONC, u0, u1, y0, 3.2, wall)
    F.can_lamps(mesh, ctx, lobby, [(L * (i + .5) / 4, o) for o in (1.2, 3.4) for i in range(4)], 6.2, mat="kit_steel")     # over the flush ones
    F.step_rail(mesh, ctx, lobby, L * .56, [(y0, 3.0), (y0, 3.5), (0, 4.95)])
    for w, down in ((K.Wall(n.at(a), n.at(a, -KT_DEEP)), 1), (K.Wall(n.at(z, -KT_DEEP), n.at(z)), -1)):
        at = (lambda o: o) if down < 0 else (lambda o: KT_DEEP - o)
        K.handrail(mesh.close, w, sorted([(at(3.2), y0 + .88), (at(3.5), y0 + .88), (at(4.95), .88)]), "kit_steel", .019, .07)
    # the louvres in the brick of the avenue's front, real blades for the painted slots
    slots = []
    for u0, u1 in ((0, p0), (p1, n.L)):
        k = max(1, round((u1 - u0) / 5.2))
        slots += [u0 + (u1 - u0) * (i + .5) / k for i in range(k)]
    for s in slots:
        K.clear_box(mesh, ctx, n, K.Rect(s - .32, s + .32, .28, 3.15), .1, ("detail", "close"))
    F.bare_wall(mesh, ctx, n, [("louvre", s, {"y0": .3, "wide": .62, "high": 2.8, "mat": FRAME, "pitch": .13}) for s in slots])
    jamb = n.part(p1 - side, p1).out(.25)
    F.bare_wall(mesh, ctx, jamb, [("beacon", .3, {"y": 4.3}), ("camera", .2, {"y": 3.7, "kind": "dome"})])


# ---- the Booth Theatre -------------------------------------------------------------------------------
# Seen (press photographs of 2017 and 2019). North: two portals of pale brown metal in the glass, the same distance either
# side of its middle, deep, their outer jambs leaning out; in each a pair of doors between sidelights, a dark panel over
# them, light under the lid; steel clamps where the panes meet; a low dark stone kerb. West: metal in upright ribs, crossed by a
# level band; beyond the white screen a dark steel door under a grille, a wide pale roller door, a grille, all under one flat
# metal box; slim upright windows over them and further south; steel posts along the wall. East: not seen, F.typical().

def booth(mesh, b, ctx, raw, v):
    out = G.wall_out(v.top)
    top = v.top + G.roof_up(v.top)
    north, west, east = outer(raw, 5, out), outer(raw, 0, out), outer(raw, 4, out)
    for w in (west, east, outer(raw, 2, out), outer(raw, 3, out)):       # the two short walls on the court as well
        ribs(mesh, ctx, w)
    L, half = north.L, north.L / 2
    doors = [F.entrance(mesh, ctx, north.out(-.75), half + s * 6.5, "s2s", "portal", 0, .95, 2.2, transom=.35, side=.5, glass="morse_booth_glass", shell="morse_booth_alu_warm",
                        head=2.95, jamb=.34, lintel=.36, splay=(.3, 0) if s < 0 else (0, .3), front=1.1, back=-1.02, lit="lit_warm", hours=(16.2, 23.6)) for s in (-1, 1)]
    jamb, foot = G.BOOTH_FRAME[:2]
    glass = north.out(-foot).lean(-math.tan(math.radians(G.BOOTH_LEAN)))
    n = max(2, round((L - 2 * jamb) / G.BOOTH_MULLION))
    F.lobby_front(mesh, ctx, glass, [(jamb, L - jamb, n)], 0, G.BOOTH_GLASS_H, gaps=doors, mat=None, width=.08, proud=.14,
                  fittings=[G.BOOTH_GLASS_H / 3, 2 * G.BOOTH_GLASS_H / 3], kerb=("blk_granite", .3, .16))
    # the sides of the tall mullions show from near by only
    side = lambda mat, pts: mat == "morse_booth_mullion" and max(p[1] for p in pts) > 12 and K.on(north, pts)[1] - K.on(north, pts)[0] < .01
    K.take(mesh, ctx, side, "detail", "close")
    slim = dict(glass="morse_booth_glass", wide=.36)
    F.bare_wall(mesh, ctx, west, [
        ("door", 14.2, {"mat": "kit_bronze", "lamp": False}), ("louvre", 14.2, {"y0": 2.75, "wide": 1.2, "high": 1.5, "pitch": .12}),
        ("roller", 18.0, {"wide": 5.4, "height": 4.25, "mat": "morse_booth_uhpc", "slat": .2}),
        ("louvre", 21.4, {"y0": .3, "wide": .9, "high": 3.95, "pitch": .16}),
        ("hood", 17.75, {"wide": 8.6, "y": 4.35, "high": .5, "mat": "morse_booth_alu"}), ("lamp", 23.0, {"y": 3.2}),
        *[("slit", u, {"y0": 6.2, "high": 3.3, **slim}) for u in (14.4, 19.6, 21.2, 23.6, 31.0, 33.5)],
        *[("slit", u, {"y0": 1.1, "high": 2.7, **slim}) for u in (27.5, 29.2, 33.0, 36.0)],
        *[("bollard", u, {"o": 1.1}) for u in (12.6, 25.0, 31.0)],
        ("lamp", 45.0, {"y": 3.4}), ("lamp", 58.0, {"y": 3.4}), ("door", 51.0, {}), ("pipe", west.L - .5, {"top": top - .3}), ("fire", 25.3)],     # from 40 m on: ESTIMATE
        base=.42, bands=(4.9,), band_mat="morse_booth_alu")
    F.bare_wall(mesh, ctx, east.part(0, east.L - 12.2), F.typical(b, east.part(0, east.L - 12.2), top - .3), base=.42, bands=(4.9,), band_mat="morse_booth_alu")


def ribs(mesh, ctx, w):
    """The plain metal of a side wall in upright ribs; the modelled panel joints go (they pay for what the wall gets)."""
    here = lambda pts: max(abs(o) for o in K.on(w, pts)[4:]) < .06
    K.take(mesh, ctx, lambda mat, pts: mat == "morse_booth_alu" and here(pts), "main", lambda m, mat, pts, uvs: m.face(RIBS, pts))
    K.take(mesh, ctx, lambda mat, pts: mat == "morse_booth_alu_cool" and here(pts), "detail")
