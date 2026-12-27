"""Warren Towers (relation/20512578) while it is being renovated: how far each tower is, and everything the works put up.

    STATE   one word a tower: "new" (finished), "works" (in its wrap), "old" (as built in 1965)
    FRONT   the podium: "works" (scaffold and black net all round, the covered walkway along the avenue) or "new"

Tower A is the EAST slab (Hinsdale Mall), B the middle one, C the west one: the contractor's own plan of 4 December 2026.
To move the scene on, change a word here and run the bakes that CLAUDE.md names; with FRONT "new" the walkway goes too, and
with it WALKWAY in src/warren-works.js (where people walk) and the `works` places in signs_table.py stop being used.

What was seen, what was read and what is an ESTIMATE: refs/survey/warren-today.md. Photographs were for looking only, every
size without a source there is by eye. No names, no logos, no lettering.

The generator's landmark_warren() calls long_face(), end(), roof_old(), wrapped() and entrance(); finish() does the rest.
"""
import math

from . import kit as K

G = None
STATE = {"A": "new", "B": "works", "C": "old"}
FRONT = "works"
ORDER = "CBA"                       # from west to east

BUILDINGS = {"relation/20512578"}
PLAIN = {
    "warren_old_frame": (34, 36, 40), "warren_old_panel_paint": (48, 58, 76), "warren_old_silver_frame": (158, 160, 160),
    "warren_new_panel_paint": (92, 97, 100), "warren_coping_stone": (206, 200, 188),
    "warren_wrap_fabric": (236, 235, 228), "warren_wrap_panel_fabric": (236, 235, 228), "warren_wrap_shade_fabric": (222, 222, 216), "warren_wrap_seam_fabric": (247, 246, 240), "warren_wrap_fold_fabric": (227, 226, 220),
    "warren_net_fabric": (62, 59, 58), "warren_net_pale_fabric": (76, 72, 70), "warren_net_dark_fabric": (52, 50, 50), "warren_net_cord_fabric": (166, 84, 58),
    "warren_tube_steel": (150, 151, 150), "warren_beam_steel": (92, 98, 108), "warren_plank_wood": (150, 134, 110), "warren_deck_wood": (128, 112, 90),
    "warren_shed_board": (226, 226, 220), "warren_shed_board_grey": (208, 209, 205), "warren_shed_under_wood": (176, 158, 128),
    "warren_ply_wood": (182, 132, 92), "warren_hoist_paint": (206, 150, 46), "warren_cloth_fabric": (38, 74, 60),
    "warren_box_paint": (222, 224, 222), "warren_skip_paint": (40, 68, 58), "warren_skip_red_paint": (158, 48, 44), "warren_barrier_concrete": (188, 184, 174),
    "warren_clad_panel": (184, 172, 152), "warren_clad_groove_void": (140, 130, 114), "warren_clad_copper": (176, 108, 78), "warren_sheath_paint": (78, 80, 142),
    "warren_art_paint_a": (214, 92, 66), "warren_art_paint_b": (62, 128, 150), "warren_art_paint_c": (232, 190, 88), "warren_art_paint_d": (120, 74, 118), "warren_art_paint_e": (236, 228, 212),
    "warren_cage_lamp": (236, 226, 196),
}
SEEN = 9            # window strips on a long face of a tower (photographs of all three)
MARGIN = 1.75       # m of plain brick at both ends of a long face
PIER = 1.72         # m: width of the brick piers between the strips
WRAP = 1.83         # m from the wall to the wrap: "approximately 6' from building" (the works' notice of 9 April 2025)
NET = {"front": 1.35, "east": 1.1, "west": 0.62, "alley": 0.95}      # (west: the pavement there is 1.7 to 2.1 m wide)
POST = .048                         # m: half a post that stands on the ground. The collision bake drops a face that is under 8 cm wide
                                    # where its triangle crosses 0.4 to 1.6 m, so a slimmer post would not stop the player
SHED = dict(out=3.7, under=3.14, top=3.34, board=4.5, bay=2.4)      # the covered walkway: outer posts, deck, head of its panels, a bay
OPEN = (5.1, 97.1, 118.9, 155.0)    # metres from the west corner: crossings and the bus stop, where a post is left out
ROAD = -.15                         # m: the roadway lies a kerb lower than the pavement (src/surface.js)
STACK = {"B": (88.0, 93.2)}         # the hoist's landings behind a tower in its works, metres from the west corner


def state(i):
    """Of the i-th tower from the west."""
    return STATE[ORDER[i]]


# ---- the towers -----------------------------------------------------------------------------------------------------------

LOOK = {
    "new": dict(band="B_WARREN_1", frame="warren_copper_frame", edge="warren_copper_frame", back="warren_new_panel_paint", glass="warren_glass", sash="lmb_frame_dark", groups=(2, 2, 2, 2, 2, 2, 3)),
    "old": dict(band="B_WARREN", frame="warren_old_silver_frame", edge="warren_old_frame", back="warren_old_panel_paint", glass="warren_glass", sash="warren_old_silver_frame", groups=(1,) * 15),
}


def long_face(mesh, ctx, v, a, b, ys, how):
    """A long side: nine upright strips of windows between brick piers that stand out, plain brick at both ends.
    -> what lmb_windows() needs to frame the lowest storeys."""
    w, look = K.Wall(a, b), LOOK[how]
    band, L, recs = getattr(G, look["band"]), w.L, []
    p, q = w.at(MARGIN), w.at(L - MARGIN)
    for u0, u1 in ((0, MARGIN), (L - MARGIN, L)):
        G.CLOSEUP.warren_back.brick(mesh, w, u0, u1, ys[0], ys[-1])
    for k in range(len(ys) - 1):
        G.warren_wall(mesh, p, q, ys[k], ys[k + 1], band, 1, ctx=ctx, v=v, floor=k + 3, n=SEEN)
        recs.append((G.LmbWall(p, q, w.n), ys[k], ys[k + 1], band, SEEN, k))
    step = (L - 2 * MARGIN) / SEEN
    for m in range(SEEN + 1):
        u = MARGIN + step * m
        half = PIER / 2
        u0, u1 = (0.0 if m == 0 else u - half), (L if m == SEEN else u + half)
        w.box(mesh, "warren_pier", u0, u1, ys[0], ys[-1], 0, .3, "flr")
        for x, side in ((u0, -1), (u1, 1)):                    # the metal edge of each strip, on the pier's flank
            if 0 < x < L:
                w.box(mesh, look["edge"], min(x, x + side * .09), max(x, x + side * .09), ys[0], ys[-1], 0, .17, "flr")
    if how == "old":
        w.box(mesh, "warren_coping_stone", -.3, L + .3, ys[-1] - .02, ys[-1] + .1, 0, .36, "fb")
    return recs


def end(mesh, ctx, a, b, ys, key, how, avenue):
    """A short side. The one over the avenue has a single strip in brick; the other small windows on both sides of it."""
    G.CLOSEUP.warren_back.tower_end(mesh, ctx, a, b, ys, key, dict(LOOK[how], avenue=avenue, old=how == "old"))


def roof_old(mesh, ctx, T, R, n_ax, y_roof):
    """Tower C's roof: a low brick parapet, the lift house at the avenue end and a long low brick box behind it."""
    y_par = y_roof + .75
    inner = G.offset_ring(T, -.4)
    n = len(T)
    for i in range(n):
        j = (i + 1) % n
        w = K.Wall(T[i], T[j])
        G.CLOSEUP.warren_back.brick(mesh, w, 0, w.L, y_roof, y_par)
        mesh.wall("warren_pier", inner[j], inner[i], y_roof, y_par)
    mesh.flat("warren_coping_stone", [T, G.oriented(inner, False)], y_par, True)
    mesh.flat("warren_roof", [inner], y_roof + .02, True)
    top = y_par
    for u0, u1, half, h in ((9.5, 17.0, 5.2, 5.6), (-14.0, 9.5, 4.4, 2.9)):      # metres toward the avenue from the middle
        ring = house(mesh, R, n_ax, u0, u1, half, y_roof, y_roof + h)
        ctx.record(ring, y_roof, y_roof + h)
        top = max(top, y_roof + h)
    return top


def house(mesh, R, n_ax, u0, u1, half, y0, y1):
    """A brick house on a tower's roof: u along the tower toward the avenue, from its middle."""
    c, eu, _, _, _ = G.obb(R)
    if eu[0] * n_ax[0] + eu[1] * n_ax[1] < 0:
        eu = (-eu[0], -eu[1])
    ev = (-eu[1], eu[0])
    ring = G.oriented([(c[0] + eu[0] * u + ev[0] * s, c[1] + eu[1] * u + ev[1] * s) for u, s in ((u0, -half), (u1, -half), (u1, half), (u0, half))], True)
    for i in range(4):
        w = K.Wall(ring[i], ring[(i + 1) % 4])
        G.CLOSEUP.warren_back.brick(mesh, w, 0, w.L, y0, y1)
    mesh.flat("warren_roof", [ring], y1, True)
    return ring


def wrapped(mesh, ctx, T, R, ends, n_ax, y0, y_roof):
    """Tower B in its wrap: white sheets round the scaffold, laced along a seam every storey and a half, with the
    stair and tie bays standing out of them. South of it the open landings of the hoist (hoist()). -> top (m)"""
    n, y1 = len(T), y_roof + 1.7
    ring = G.offset_ring(T, WRAP)
    rows = 10
    seams = [y0 + (y1 - y0) * k / rows for k in range(rows + 1)]
    for i in range(n):
        w = K.Wall(ring[i], ring[(i + 1) % n])
        if w.L < 1:
            continue
        out = w.n[0] * n_ax[0] + w.n[1] * n_ax[1]
        # the bays that stand out: (from, to, how far)
        if abs(out) < .7:
            bays = [(w.L * .19, w.L * .19 + 2.6, .95), (w.L * .66, w.L * .66 + 2.6, .95)]
        elif out > 0:
            bays = [(w.L - 6.6, w.L - 3.9, .6)]
        else:
            bays = []
        line, at = [], 0.0
        for u0, u1, d in bays:
            line += [(at, u0, 0.0), (u0, u1, d)]
            at = u1
        line.append((at, w.L, 0.0))
        rng = K.rng("warren", f"wrap{i}")
        foot = _here["cap"] - .1 if abs(out) > .7 else y0       # on the podium's roof; over the street and the alley down to the net
        for u0, u1, d in line:
            pale = "warren_wrap_panel_fabric" if d else ("warren_wrap_fabric" if out > .7 else "warren_wrap_shade_fabric")
            w.rect(mesh, pale, u0, u1, foot, y1, d)
            if d:
                w.box(mesh, "warren_wrap_shade_fabric", u0, u1, foot, y1, 0, d, "lrtb")
            for y in seams[1:-1]:
                w.box(mesh, "warren_wrap_seam_fabric", u0 - (.02 if d else 0), u1 + (.02 if d else 0), y - .07, y + .07, d, d + .05, "ft" if not d else "flr")
            for k in range(rows):                               # creases of the sheets, and here and there a patch
                if d and k % 2 == 0:                            # (none across the lights below)
                    continue
                for _ in range(max(1, int((u1 - u0) / 6))):
                    lo, hi = seams[k] + .1, seams[k + 1] - .1
                    x, wide, lean = u0 + .2 + rng.random() * max(.1, u1 - u0 - 2.2), .5 + rng.random() * .8, rng.random() * .7
                    if x + wide + lean > u1 - .1:
                        continue
                    f = [(x, lo, d + .03), (x + wide, lo, d + .03), (x + wide * .5 + lean, hi, d + .03)] if rng.random() < .5 else [(x + lean, lo, d + .03), (x + wide, hi, d + .03), (x, hi, d + .03)]
                    w.face(mesh.detail, "warren_wrap_fold_fabric", f)
        # what shines through it at night: the lamps of the stair in the core, a few working lights; dim (citylights.js).
        # "panel" in the sheet's name and lit_soft: a glow on a board, no window with a room behind it (settle_lit() in the generator)
        for u0, u1, d in bays:
            for k in (1, 3, 5, 7, 9):
                K.glow(ctx, w, K.Rect(u0 + .5, u1 - .5, seams[k] - 1.5, seams[k] - .3), d + .06, "lit_soft", 15.4, 31.5)
    cap = G.offset_ring(T, WRAP + .02)
    mesh.flat("warren_deck_wood", [cap], y1 - .25, True)
    for i in range(n):                                          # the sheets' inner side over the deck
        mesh.wall("warren_wrap_shade_fabric", ring[(i + 1) % n], ring[i], y1 - .25, y1)
        w = K.Wall(ring[i], ring[(i + 1) % n], tops=True)
        for m in range(int(w.L / 4.8) + 1):                     # tubes that stand over it
            u = min(w.L - .1, .1 + m * 4.8)
            w.box(mesh, "warren_tube_steel", u - .035, u + .035, y1 - .25, y1 + 1.1, -.1, -.03, "flrk")
        w.box(mesh, "warren_tube_steel", 0, w.L, y1 + .8, y1 + .87, -.1, -.03, "ftk")
    # over the deck: the lift house, and the new plant room in its blue boards
    house(mesh, R, n_ax, 9.5, 17.0, 5.0, y1 - .3, y_roof + 6.0)
    c = house(mesh, R, n_ax, -12.0, 5.0, 5.0, y1 - .3, y_roof + 5.0)
    for i in range(4):
        w = K.Wall(c[i], c[(i + 1) % 4])
        w.rect(mesh, "warren_sheath_paint", 0, w.L, y1 - .3, y_roof + 4.2, .03)
        w.rect(mesh, "warren_tube_steel", 0, w.L, y_roof + 4.2, y_roof + 5.0, .03)
    ctx.record(R, 0.0, y1)
    return y_roof + 6.0


# ---- the podium: which wall is which --------------------------------------------------------------------------------------

_here = {}


def begin(y_cap):
    _here.clear()
    _here["cap"] = y_cap


def side(a, b, n, n_ax):
    """Called for every wall of the podium: front (u from the EAST), east (u from the rear), alley and west (u from the west, from the avenue)."""
    w = K.Wall(a, b)
    if w.L > 100:
        _here["front" if n[0] * n_ax[0] + n[1] * n_ax[1] > 0 else "alley"] = w
    elif w.L > 20:
        _here["east" if n[0] > 0 else "west"] = w


def entrance(mesh, ctx, p, q, nrm, eu):
    """The main entrance as it is now: six glass leaves in a shallow recess under the walkway; over it the old front, a
    broad row of windows on the dining floor and a panel of plain colours (a mural hangs there; what it shows is left out)."""
    ys, r = G.WARREN_POD_YS, .9
    w = K.Wall(p, q, nrm)
    b = w.out(-r)
    lw = 5.6 / 3
    c, h, brick = w.L / 2, 2.75, G.CLOSEUP.warren_back.brick
    u0, u1 = c - 5.6, c + 5.6
    u0, u1 = max(.4, u0), min(w.L - .4, u1)
    for x0, x1 in ((0, u0), (u1, w.L)):
        brick(mesh, w, x0, x1, -.2, ys[-2])
    brick(mesh, w, u0, u1, h + .35, ys[-2])
    G.warren_wall(mesh, b.at(u0), b.at(u1), -.2, h + .35, G.B_WARREN_4, 0, rows=G.WARREN_GLASS_ROWS, n=3)
    w.box(mesh, "warren_trim", u0 - 1, u0, -.2, h + .35, -r, 0, "r")
    w.box(mesh, "warren_trim", u1, u1 + 1, -.2, h + .35, -r, 0, "l")
    w.box(mesh, "warren_trim", u0, u1, h + .35, h + 1, -r, 0, "b")
    w.box(mesh, "warren_trim", u0, u1, -.4, -.15, -r, 0, "t")
    G.warren_doors(mesh.detail, G.LmbWall(b.at(u0), b.at(u1), nrm), .6, u1 - u0 - .6, 6, h)
    G._lit_quad(ctx, b.at(u0), b.at(u1), nrm, .12, 0.0, 1.0, .1, h, "lit_neutral", [(15.0, 35.9)])


# ---- scaffold and net -----------------------------------------------------------------------------------------------------

def hide(mesh, ctx, w, u0, u1, y0, d):
    """Take away what the works' net hides: everything in front of this stretch of wall that begins above y0."""
    def test(mat, pts):
        a, b, lo, hi, o0, o1 = K.on(w, pts)
        return lo > y0 and o0 > -1.3 and o1 < d - .04 and a > u0 - .4 and b < u1 + .4 and hi < _here["cap"] - .28 and mat not in ("warren_roof",)
    for tier in ("main", "detail", "close"):
        K.take(mesh, ctx, test, tier)
    K.clear_lit(ctx, w, K.Rect(u0, u1, y0, _here["cap"]), reach=1.3)


def scaffold(mesh, w, u0, u1, y0, y1, d, over=1.8, ends="", legs=False, key="", tubes=2.4):
    """Scaffold before a wall from u0 to u1, black net on its outer face from y0 up to y1, planks on top; its tubes stand
    `over` m above the net. ends: "l" "r" the sides that are seen; legs: posts down to the ground."""
    det, rng = mesh.detail, K.rng("warren", "net" + key)
    n = max(1, round((u1 - u0) / (2 * tubes)))
    s = (u1 - u0) / n
    for k in range(n):
        w.rect(mesh, ("warren_net_fabric", "warren_net_fabric", "warren_net_pale_fabric", "warren_net_dark_fabric")[rng.randrange(4)], u0 + s * k, u0 + s * (k + 1), y0, y1, d)
    if ends:
        w.box(mesh, "warren_net_dark_fabric", u0, u1, y0, y1, 0, d, ends)
    w.box(mesh, "warren_plank_wood", u0, u1, y0 - .05, y1 - .02, .02, d, "tb")
    w.box(mesh, "warren_net_fabric", u0, u1, y1 - .02, y1 + .9, d - .03, d, "fk")          # a skirt of net over the top deck
    lifts = max(1, round((y1 - y0) / 2))
    for k in range(lifts + 1):                                  # the edges of the decks, seen through the net
        y = y0 + (y1 - y0) * k / lifts
        w.box(mesh, "warren_net_pale_fabric", u0, u1, y - .09, y + .06, d, d + .05, "ftb")
        w.box(det, "warren_net_cord_fabric", u0, u1, y + .95, y + .985, d, d + .03, "fb") if k < lifts else None
        w.box(det, "warren_tube_steel", u0, u1, y + .52, y + .57, d + .05, d + .1, "ftb") if k < lifts else None
    m = max(1, round((u1 - u0) / tubes))
    for k in range(m + 1):
        u = u0 + (u1 - u0) * k / m
        w.box(det, "warren_tube_steel", u - .027, u + .027, y0, y1, d + .05, d + .105, "flr")
        top = y1 + over - (.35 if k % 3 == 1 else 0)
        w.box(mesh, "warren_tube_steel", u - .03, u + .03, y1, top, d - .02, d + .04, "flrk")
        if k % 4 == 1 and k < m:                                # a brace
            v = u0 + (u1 - u0) * (k + 1) / m
            for j in range(lifts):
                a, b = y0 + (y1 - y0) * j / lifts, y0 + (y1 - y0) * (j + 1) / lifts
                w.face(det, "warren_tube_steel", [(u, a, d + .11), (u + .06, a, d + .11), (v, b, d + .11), (v - .06, b, d + .11)])
    for y in (y1 + .95, y1 + 1.5) if over > 1.6 else (y1 + .95,):
        w.box(mesh, "warren_tube_steel", u0, u1, y - .025, y + .025, d - .02, d + .03, "ftk")
    if legs:
        feet(mesh, w, u0, u1, y0, d, m)


def feet(mesh, w, u0, u1, y0, d, m):
    """The legs of a scaffold down to the pavement, with rails between them: nobody walks in there."""
    for k in range(m + 1):
        u = u0 + (u1 - u0) * k / m
        w.box(mesh, "warren_tube_steel", u - POST, u + POST, 0, y0, d - .04, d + .044, "flrk")
        w.box(mesh.detail, "warren_plank_wood", u - .16, u + .16, 0, .045, d - .15, d + .17, "ft")
    for y in (.25, 1.05, 1.9):
        w.box(mesh, "warren_tube_steel", u0, u1, y - .025, y + .025, d - .02, d + .03, "ftbk")


def stair_tower(mesh, w, u0, u1, y0, y1, d0, d1):
    """The crew's stair on the outside of the scaffold: net on three sides, open tubes above."""
    w.box(mesh, "warren_net_dark_fabric", u0, u1, y0, y1, d0, d1, "flrb")
    w.box(mesh, "warren_plank_wood", u0, u1, y1 - .1, y1, d0, d1, "t")
    n = round((y1 - y0) / 2)
    for k in range(n + 1):
        y = y0 + (y1 - y0) * k / n
        w.box(mesh, "warren_net_pale_fabric", u0 - .03, u1 + .03, y - .09, y + .06, d1, d1 + .05, "ftb")
        if k < n:                                               # a flight behind the net, one way and back
            a, b = (u0 + .3, u1 - .3) if k % 2 else (u1 - .3, u0 + .3)
            lo, hi = y + .1, y + (y1 - y0) / n
            p = [(a, lo, d1 + .03), (b, hi, d1 + .03), (b, hi + .24, d1 + .03), (a, lo + .24, d1 + .03)]
            w.face(mesh.detail, "warren_tube_steel", p if a < b else p[::-1])
    for u in (u0, u1):
        for o in (d0 + .06, d1):
            w.box(mesh, "warren_tube_steel", u - .035, u + .035, y0 if o > d0 + 1 else y1, y1 + 1.9, o - .03, o + .035, "flrk")
    for y in (y1 + .55, y1 + 1.1):
        w.box(mesh, "warren_tube_steel", u0, u1, y - .03, y + .03, d1 - .03, d1 + .03, "ftk")
        for u in (u0, u1):
            w.box(mesh, "warren_tube_steel", u - .03, u + .03, y - .03, y + .03, d0, d1, "lrt")


def cladding(mesh, w, u0, u1, y0, end=None):
    """The finished head of the podium's west end: beige metal panels, a copper-coloured band over them. end: how far the
    band reaches round the corner."""
    cap = _here["cap"]
    band, a, b = cap - 1.45, u0 - (0 if end else .24), end or u1
    w.rect(mesh, "warren_clad_panel", u0, u1, 7.8, y0, 0)       # (hide() took the wall between the windows with it)
    w.box(mesh, "warren_clad_panel", u0 - (0 if end else .16), u1 + (.16 if end else 0), y0, band, 0, .16, "fb")
    w.box(mesh, "warren_clad_copper", a, b, band, cap + .3, 0, .24, "fbt")
    w.box(mesh, "warren_clad_copper", u0, u1, cap - .6, cap + .3, -.45, 0, "kt")
    w.box(mesh, "warren_clad_groove_void", u0, u1, (y0 + band) / 2 + .1, (y0 + band) / 2 + .16, .16, .165, "f")
    n = round((u1 - u0) / .9)
    for k in range(1, n):
        u = u0 + (u1 - u0) * k / n
        w.rect(mesh.detail, "warren_screen_rib", u - .02, u + .02, band + .04, cap + .26, .245)
        if k % 2:
            w.rect(mesh.detail, "warren_clad_groove_void", u - .012, u + .012, y0, band, .165)


def podium_works(mesh, ctx):
    f, e, a, s, cap = _here["front"], _here["east"], _here["alley"], _here["west"], _here["cap"]
    L, top = f.L, cap + .1
    U = lambda x0, x1: (L - x1, L - x0)                         # metres from the west corner -> along the front's own u
    d, low = NET["front"], SHED["top"]
    # the avenue: the west end under its new cladding, tower C, the open front over the entrance, towers B and A
    works, d1 = STATE["B"] == "works", d
    xb = (81.9, 106.4) if works else (84.6, 106.4)              # before a tower in its wrap the net hangs as far out as the wrap
    for x0, x1, y1, ends, key in ((-NET["west"], 38.4, 8.2, "", "a"), (38.4, 58.4, top, "lr", "b"), (*xb, top, "lr", "c"), (xb[1], L + NET["east"], top, "", "d")):
        u0, u1 = U(x0, x1)
        d = WRAP + .04 if key == "c" and works else d1
        hide(mesh, ctx, f, max(0, u0), min(L, u1), low, d)
        scaffold(mesh, f, u0, u1, low + .02, y1, d, over=2.2 if y1 < top else 1.8, ends=ends, key=key)
    d = d1
    stair_tower(mesh, f, *U(40.2, 43.6), low + .3, top + 1.9, d, 2.75)
    stair_tower(mesh, f, *U(107.5, 110.9), low + .3, top + .6, d, 2.75)
    u0, u1 = U(0, 38.4)
    windows = G.CLOSEUP.warren_back.windows
    windows(mesh, ctx, f, [u0 + (u1 - u0) * (k + .5) / 9 for k in range(9)], 8.75, 1.7, 1.25)
    cladding(mesh, f, u0, u1, 10.35, u1 + .24)
    # over the entrance: windows side by side in a pale frame, two narrow barred ones, the coloured panel
    u0, u1 = U(58.4, xb[0])
    y = G.WARREN_POD_YS[-2] + .75
    f.box(mesh, "warren_trim", u0 + 1.4, u1 - 1.4, y - .22, y - .04, 0, .3, "flrtb")
    f.box(mesh, "warren_trim", u0 + 1.4, u1 - 1.4, y + 2.14, y + 2.32, 0, .3, "flrtb")
    windows(mesh, ctx, f, [u0 + 1.4 + (u1 - u0 - 2.8) * (k + .5) / 8 for k in range(8)], y, 2.55, 2.1)
    m0, m1 = U(64.6, 72.6)
    f.box(mesh, "warren_trim", m0 - .12, m1 + .12, 4.75, 8.15, 0, .1, "flrtb")
    rng, k, x = K.rng("warren", "panel"), 0, m0
    while x < m1 - .05:                                         # upright fields of plain colour
        x2 = min(m1, x + .7 + rng.random() * 1.1)
        t = 4.85 + 3.2 * (.25 + .5 * rng.random())
        c = "abcde"
        f.rect(mesh, "warren_art_paint_" + c[k % 5], x, x2, 4.85, t, .11)
        f.rect(mesh, "warren_art_paint_" + c[(k * 2 + 3) % 5], x, x2, t, 8.05, .11)
        x, k = x2, k + 1
    for x in (60.4, 62.4):
        c0, c1 = U(x, x + 1.2)
        for y0, y1 in ((4.7, 6.2), (6.6, 8.0)):
            f.rect(mesh, "warren_void", c0, c1, y0, y1, .02)
            for j in range(4):
                v = c0 + (c1 - c0) * j / 3
                f.box(mesh.detail, "warren_trim", v - .05, v + .05, y0, y1, 0, .14, "flr")
    # Hinsdale Mall: net down to the ground, left open where cars and goods go in; at the avenue the shop's window shows
    d, w = NET["east"], e
    gaps = [(.1, 4.1), (5.25, 8.95), (w.L - 10.65, w.L - 6.75)]
    hide(mesh, ctx, w, 0, w.L, 3.4, d)
    scaffold(mesh, w, -NET["alley"], w.L + NET["front"], 3.4, top, d, key="e")
    for p, q in w.spans(gaps, 0, w.L - 3.6):
        w.box(mesh, "warren_net_fabric", p, q, 0, 3.4, 0, d, "flr")
        w.box(mesh, "warren_tube_steel", p, q, 1.05, 1.1, d, d + .05, "ftb")
        for u in (p + .03, q - .03):
            w.box(mesh, "warren_tube_steel", u - .03, u + .03, 0, 3.4, d, d + .06, "flr")
        for k in range(1, round((q - p) / 2.4)):
            u = p + (q - p) * k / round((q - p) / 2.4)
            w.box(mesh.detail, "warren_tube_steel", u - .027, u + .027, 0, 3.4, d, d + .055, "flr")
    for p, q in gaps:                                           # a board over each way in, and its lamp
        w.box(mesh, "warren_ply_wood", p, q, 3.05, 3.4, d - .04, d + .02, "fbk")
        lamp(mesh, ctx, w, (p + q) / 2, d * .5, 3.3)
    # Cummington Mall West: the scaffold on its legs, the lower net kept low at the corner where the new cladding is done
    d, w = NET["west"], s
    hide(mesh, ctx, w, 0, w.L, 3.0, d)
    door = (w.L * .6 - 1.0, w.L * .6 + 1.0)
    for p, q, y1, key in ((-NET["front"], 14.4, 8.2, "w"), (14.4, w.L + NET["alley"], top, "x")):
        scaffold(mesh, w, p, q, 3.0, y1, d, over=2.2 if y1 < top else 1.8, ends="l" if key == "x" else "", key=key)
    for p, q in w.spans([door], .2, w.L):
        feet(mesh, w, p, q, 3.0, d, max(1, round((q - p) / 2.4)))
    windows(mesh, ctx, w, [1.8 + 2.5 * k for k in range(5)], 8.75, 1.7, 1.25)
    cladding(mesh, w, 0, 14.7, 10.35)
    # the alley: brackets on the wall, for the way behind the house stays open
    d, w = NET["alley"], a
    hide(mesh, ctx, w, 0, w.L, 4.65, d)
    scaffold(mesh, w, 0, w.L, 4.65, top, d, key="s", tubes=3.0)
    for k in range(round(w.L / 6) + 1):
        u = min(w.L - .1, max(.1, 6 * k))
        w.box(mesh.detail, "warren_beam_steel", u - .04, u + .04, 4.5, 4.6, 0, d, "lrb")
        w.face(mesh.detail, "warren_beam_steel", [(u, 3.75, .02), (u, 3.9, .02), (u, 4.5, d), (u, 4.5, d - .15)])
        w.face(mesh.detail, "warren_beam_steel", [(u, 4.5, d - .15), (u, 4.5, d), (u, 3.9, .02), (u, 3.75, .02)])


# ---- the covered walkway along the avenue ---------------------------------------------------------------------------------

def lamp(mesh, ctx, w, u, o, y):
    """A caged lamp under a deck."""
    w.box(mesh.detail, "warren_cage_lamp", u - .09, u + .09, y - .17, y - .02, o - .09, o + .09, "flrbk")
    if ctx.lit is not None:
        for r in (.085,):
            ctx.lit.face("lit_neutral", [w.P(u - r, y - .18, o - r), w.P(u + r, y - .18, o - r), w.P(u + r, y - .18, o + r), w.P(u - r, y - .18, o + r)], [(15.6, 31.6)] * 4)
        K.glow(ctx, w, K.Rect(u - .085, u + .085, y - .165, y - .03), o + .1, "lit_neutral", 15.6, 31.6)
        ctx.lit.wall("lit_neutral", w.at(u + .085, o - .1), w.at(u - .085, o - .1), y - .165, y - .03, (15.6, 15.6, 31.6, 31.6))


def posts(L):
    """Where the outer posts of the walkway stand, metres from the west corner; src/warren-works.js has the same rule."""
    n = round(L / SHED["bay"])
    at = [min(L - .15, max(.15, L * k / n)) for k in range(n + 1)]
    return [x for x in at if min(abs(x - g) for g in OPEN) > 1.25]


def walkway(mesh, ctx):
    """Posts, a plank deck, white panels round its edge, lamps under it. Shop doors, the crossings and the bus stop are open."""
    w, det = _here["front"], mesh.detail
    L, o, y0, y1, board = w.L, SHED["out"], SHED["under"], SHED["top"], SHED["board"]
    a, b = -NET["east"], L + NET["west"]
    w.box(mesh, "warren_shed_under_wood", a, b, y0, y1, .22, o + .12, "b")
    w.box(mesh, "warren_deck_wood", a, b, y0, y1, NET["front"], o + .12, "tlr")
    n = round((b - a) / 4.8)
    for k in range(n):
        u0, u1 = a + (b - a) * k / n, a + (b - a) * (k + 1) / n
        w.box(mesh, "warren_shed_board" if k % 3 else "warren_shed_board_grey", u0, u1, y0 - .06, board, o + .08, o + .14, "fkb")
    w.box(mesh, "warren_shed_board", a, b, board - .02, board, o + .08, o + .14, "tlr")
    for x, f in ((a, "l"), (b, "r")):                           # round both corners
        w.box(mesh, "warren_shed_board", min(x, x + (.06 if f == "l" else -.06)), max(x, x + (.06 if f == "l" else -.06)), y0 - .06, board, NET["front"], o + .1, "lrt")
    row = posts(L)
    for x in row:
        u = L - x
        w.box(mesh, "warren_tube_steel", u - POST, u + POST, 0, y0, o - POST, o + POST, "flrk")
        w.box(det, "warren_plank_wood", u - .19, u + .19, 0, .05, o - .19, o + .19, "flrtk")
        w.box(det, "warren_tube_steel", u - .04, u + .04, y0, board, o + .14, o + .2, "flr")
    for x0, x1 in zip(row, row[1:]):                            # the lattice under the deck's edge
        u0, u1 = L - x1, L - x0
        for y in (2.62, y0 - .08):
            w.box(det, "warren_tube_steel", u0, u1, y - .025, y + .025, o - .025, o + .025, "ftbk")
        k = max(1, round((u1 - u0) / 1.2))
        for j in range(k):
            p, q = u0 + (u1 - u0) * j / k, u0 + (u1 - u0) * (j + 1) / k
            if j % 2:
                p, q = q, p
            f = [(p, 2.62, o), (p + .05, 2.62, o), (q + .05, y0 - .08, o), (q, y0 - .08, o)]
            w.face(det, "warren_tube_steel", f)
            w.face(det, "warren_tube_steel", f[::-1])
    # the inner row, close to the wall: not before doors, the entrance or the glass of the bus shelter
    from . import warren
    ent = L - 71.3
    r0, r1 = ent - G.WARREN_ENTRANCE_W / 2, L - (ent + G.WARREN_ENTRANCE_W / 2)
    doors = [ent + t for t in (-4.5, -2.2, 0, 2.2, 4.5)]
    for run, start, length in ((0, 0.0, r0), (1, ent + G.WARREN_ENTRANCE_W / 2, r1)):
        bay = length / round(length / G.WARREN_SHOP_BAY)
        for shop in warren.SHOPS:
            if shop["run"] == run:
                doors += [start + (i + .5) * bay for i in range(shop["bays"][0], sum(shop["bays"])) if i % 4 == 2]
        doors += [start + u for u in warren.DOORS[run]]
    for k in range(round(L / 4.8) + 1):
        u = min(L - .3, max(.3, 4.8 * k))
        for t in (0, .9, -.9):                                  # aside from a door, or left out
            if all(abs(u + t - q) > 1.35 for q in doors) and not .3 < u + t < 5.6:
                w.box(mesh, "warren_tube_steel", u + t - POST, u + t + POST, 0, y0, .41, .494, "flrk")
                w.box(det, "warren_plank_wood", u + t - .15, u + t + .15, 0, .045, .3, .6, "ft")
                break
        w.box(det, "warren_beam_steel", u - .04, u + .04, y0 - .14, y0, .25, o, "lrb")
        if k:
            lamp(mesh, ctx, w, u - 2.4, 2.05, y0)
    # a concrete barrier on the outer side, west of the second tree
    barrier(mesh, w, L - 22.6, L - 19.6, 5.35)


def barrier(m, w, u0, u1, o):
    w.bracket(m, "warren_barrier_concrete", [(o - .3, 0), (o - .3, .1), (o - .12, .34), (o - .08, .81), (o + .08, .81), (o + .12, .34), (o + .3, .1), (o + .3, 0)][::-1], u0, u1)


# ---- behind the house: the hoist and the yard on Cummington Mall ----------------------------------------------------------

def hoist(mesh, ctx, ys, place):
    """The landings from the tower's floors out over the alley and 111 Cummington Mall to the two-car hoist at the Mall: a
    platform on steel legs, a deck a storey, tubes, the yellow cars on their mast. How wide it is: ESTIMATE."""
    w, det = K.Wall(_here["alley"].a, _here["alley"].b, tops=True), mesh.detail
    (u0, u1), o0, o1 = place, NET["alley"] + .3, 24.2
    foot = 10.6
    w.box(mesh, "warren_beam_steel", u0 - .5, u1 + .5, foot - .55, foot, o0, 26.9, "flrbt")
    for o in (22.4, 26.6):                                      # its legs: one pair behind the footway, one in the gutter
        for u in (u0, u1):
            w.box(mesh, "warren_beam_steel", u - .14, u + .14, ROAD if o > 25 else 0, foot - .5, o - .14, o + .14, "flrk")
        for y in (3.4, 7.0):
            w.box(mesh, "warren_beam_steel", u0, u1, y - .08, y + .08, o - .05, o + .05, "ftbk")
    for u in (u0, u1):
        for (ya, oa), (yb, ob) in (((3.4, 22.4), (7.0, 26.6)), ((7.0, 22.4), (10.0, 26.6))):
            p = [(u, ya, oa), (u, ya + .16, oa), (u, yb + .16, ob), (u, yb, ob)]
            w.face(mesh, "warren_beam_steel", p)
            w.face(mesh, "warren_beam_steel", p[::-1])
    w.box(mesh, "warren_deck_wood", u0 - .3, u1 + .3, 3.0, 3.12, 22.1, 26.9, "flrbtk")       # a roof over those who walk by
    floors = [y for y in ys if y > foot + 1]
    n = round((o1 - o0) / 2.6)
    for o in [o0 + (o1 - o0) * k / n for k in range(n + 1)]:
        for u in (u0, u1):
            w.box(mesh, "warren_tube_steel", u - .045, u + .045, foot, floors[-1] + 1.1, o - .045, o + .045, "flrk")
    for y in floors:
        w.box(mesh, "warren_plank_wood", u0, u1, y - .06, y, o0, o1, "tb")
        for u in (u0, u1):
            w.box(mesh, "warren_beam_steel", u - .06, u + .06, y - .3, y, o0, o1, "lrb")
            for h in (.55, 1.1):
                w.box(det, "warren_tube_steel", u - .025, u + .025, y + h - .025, y + h + .025, o0, o1, "lrt")
        w.box(mesh, "warren_beam_steel", u0, u1, y - .3, y, o1, o1 + .1, "fk")
    for j, (ya, yb) in enumerate(zip([foot] + floors, floors)):  # braces in every other bay
        for k in range(n):
            if (k + j) % 2:
                continue
            oa, ob = o0 + (o1 - o0) * k / n, o0 + (o1 - o0) * (k + 1) / n
            for u in (u0 - .05, u1 + .05):
                p = [(u, ya, oa), (u, ya + .09, oa), (u, yb - .22, ob), (u, yb - .31, ob)]
                w.face(mesh, "warren_tube_steel", p)
                w.face(mesh, "warren_tube_steel", p[::-1])
    # the mast and its two cars
    c, top = (u0 + u1) / 2, floors[-1] + 4.5
    for u in (c - .3, c + .3):
        for o in (24.95, 25.55):
            w.box(mesh, "warren_beam_steel", u - .05, u + .05, foot, top, o - .05, o + .05, "flrk")
    for k in range(int((top - foot) / 1.5)):
        y = foot + 1.5 * k
        for o, s in ((25.6, 1), (24.9, -1)):
            p = [(c - .3, y, o), (c - .22, y, o), (c + .3, y + 1.5, o), (c + .22, y + 1.5, o)]
            w.face(det, "warren_beam_steel", p if s > 0 else p[::-1])
    for u, y in ((c - 1.25, floors[4]), (c + 1.25, foot)):
        w.box(mesh, "warren_hoist_paint", u - .85, u + .85, y, y + 2.5, 24.4, 26.1, "flrktb")
        w.box(det, "kit_dark", u - .6, u + .6, y + .5, y + 2.2, 26.1, 26.12, "f")
    for y in (floors[2], floors[7], floors[12]):                # working lamps on the landings
        for u in (u0 - .08, u1 + .08):
            ctx.lit.wall("lit_neutral", w.at(u, 12.2 if u > c else 12.0), w.at(u, 12.0 if u > c else 12.2), y + 2.1, y + 2.3, (15.6, 15.6, 31.4, 31.4))
    lamp(mesh, ctx, w, c, 24.4, 3.0)


def yard(mesh, ctx):
    """The strip between the kerb and the lane of Cummington Mall: an office box, skips, barriers with a fence of green cloth,
    the foot of tower C's hoist, and the covered way before 111. The traffic keeps its lane (in truth the street is shut)."""
    f = _here["front"]
    L = f.L
    P = lambda x, o: f.at(L - x, o)                             # metres from the west corner, out from the front
    kerb = lambda x: -57.0 - (x - 46.0) / 17.3
    w, det = K.Wall(P(40, kerb(40)), P(160, kerb(160)), tops=True), mesh.detail
    at = lambda x: (x - 40) * w.L / 120.0
    def crate(x0, x1, o0, o1, h, mat):
        w.box(mesh, mat, at(x0), at(x1), ROAD, h, o0, o1, "flrk")
        n = round((x1 - x0) / .6)
        for k in range(n + 1):
            u = at(x0 + (x1 - x0) * k / n)
            for o, s in ((o1, "f"), (o0 - .06, "k")):
                w.box(det, mat, u - .05, u + .05, .1, h - .1, o, o + .06, s + "lr")
    crate(62.0, 68.1, .3, 2.6, 2.6, "warren_box_paint")          # the office
    w.box(mesh, "warren_box_paint", at(62), at(68.1), 2.5, 2.6, .3, 2.6, "t")
    for x in (63.2, 66.0):
        w.rect(det, "kit_dark", at(x), at(x + 1.0), 1.0, 2.0, 2.67)
        w.rect(det, "kit_dark", at(x), at(x + 1.0), 1.0, 2.0, 2.67)
    # (the second ends well before the street tree at 83 m: between the two a rider would be wedged)
    for x0, x1, h, mat in ((70.4, 76.4, 1.7, "warren_skip_paint"), (77.3, 81.6, 1.35, "warren_skip_red_paint")):
        crate(x0, x1, .35, 2.55, h, mat)
        w.box(mesh, "warren_plank_wood", at(x0) + .06, at(x1) - .06, h - .45, h - .4, .41, 2.49, "t")
        for o, s in ((.41, "f"), (2.49, "k")):
            w.box(mesh, mat, at(x0), at(x1), h - .45, h, o - .02, o, s)
    # fence panels with cloth at both ends of the strip, a barrier before each
    for x in (60.6, 84.8):
        for o in (.2, 2.5):
            w.box(mesh, "warren_tube_steel", at(x) - .055, at(x) + .055, ROAD, 2.0, o - .055, o + .055, "flrkt")
        w.box(mesh, "warren_cloth_fabric", at(x) - .01, at(x) + .01, ROAD + .1, 1.95, .2, 2.5, "lr")
    # tower C's hoist: four lattice legs, joined on top; its landings come later
    for x in (46.6, 50.2):
        for o in (.45, 2.35):
            u = at(x)
            for a, b in ((-.2, -.2), (.2, -.2), (-.2, .2), (.2, .2)):
                w.box(mesh, "warren_tube_steel", u + a - POST, u + a + POST, ROAD, 9.4, o + b - POST, o + b + POST, "flrk")
            for k in range(6):
                y = 1.55 * k + .1
                for o2, s in ((o + .24, 1), (o - .24, -1)):
                    p = [(u - .2, y, o2), (u - .12, y, o2), (u + .2, y + 1.5, o2), (u + .12, y + 1.5, o2)]
                    w.face(det, "warren_tube_steel", p if s > 0 else p[::-1])
            w.box(mesh, "warren_barrier_concrete", u - .4, u + .4, ROAD, .15, o - .4, o + .4, "flrkt")
    for y in (4.6, 9.2):
        for o in (.45, 2.35):
            w.box(mesh, "warren_beam_steel", at(46.4), at(50.4), y, y + .25, o - .08, o + .08, "ftbk")
        for x in (46.6, 50.2):
            w.box(mesh, "warren_beam_steel", at(x) - .08, at(x) + .08, y, y + .25, .3, 2.5, "lrtb")
    w.box(mesh, "warren_plank_wood", at(46.6), at(50.2), 4.85, 4.9, .45, 2.35, "tb")
    # the way along 111 under a roof of planks: posts at the kerb and by the wall
    x0, x1, i, o, y = 104.0, 142.0, -2.9, -.25, 2.75
    w.box(mesh, "warren_ply_wood", at(x0), at(x1), y, y + .3, i - .15, o + .15, "flrk")
    w.box(mesh, "warren_deck_wood", at(x0), at(x1), y + .02, y + .2, i - .15, o + .15, "tb")
    n = round((x1 - x0) / 3.2)
    for k in range(n + 1):
        u = at(x0 + .1 + (x1 - x0 - .2) * k / n)
        for q in (i, o):
            w.box(mesh, "warren_tube_steel", u - POST, u + POST, 0, y, q - POST, q + POST, "flrk")
        if k < n and k % 2:
            lamp(mesh, ctx, w, u + 1.6, (i + o) / 2, y)


def finish(mesh, b, ctx, vols, top):
    if FRONT == "works":
        podium_works(mesh, ctx)
        walkway(mesh, ctx)
        yard(mesh, ctx)
    for t, place in STACK.items():
        if STATE[t] == "works":
            hoist(mesh, ctx, [G.WARREN_POD_YS[-1] + G.WARREN_FLOOR * k for k in range(G.WARREN_FLOORS + 1)], place)
