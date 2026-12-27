"""The garage's way in at the south-east end of the Questrom School of Business (way/256604722).

Seen in air photos of 2021 to 2025 and street photos of 2025 and 2026: a brick drive straight from the avenue to an
open bay the whole width of the set-back wall, up to the stone band; a stone pier on each side; in the bay the car
lane to the west and a way for people to the east, a white pylon with a blue P between them, pipe rails, a card
reader, a hanging height bar (6 ft 8 in is published), a white lift arm with red pieces, a sign on the pier.
Behind the bay the lane goes down under the building: the ground is open there (RAMP in src/questrom-walks.js,
which has the same numbers). By eye: every size but the bar's. NOT RESOLVED: slope and depth of the ramp, what
closes the bay at night, where the people's way leads. refs/survey/questrom-walks.md.
"""
from . import kit as K, signs

G = None
BUILDINGS = {"way/256604722"}
PLAIN = {
    "questrom_ramp_concrete": (150, 147, 140), "questrom_ramp_floor": (116, 114, 110), "questrom_ramp_dark": (36, 38, 42),
    "questrom_plinth": (168, 142, 128), "questrom_joint": (112, 104, 96), "questrom_pylon": (226, 224, 216),
    "questrom_blue": (34, 78, 160), "questrom_slate": (62, 72, 84), "questrom_kerb": (184, 180, 172),
}
FOOT = (674.6, -67.6)               # the west end of the bay's wall, x east, y north
LANE, MOUTH, DEEP = (.45, 4.15), -2.4, -11.6        # along the wall; where the ramp starts and ends behind it
WALK, HEAD, LOW, FALL = (5.05, 6.55), 3.47, 2.45, 1.38


def bay(mesh, ctx):
    """The wall of the bay, from its painted ground storey."""
    for f in K.painted(mesh, ctx):
        if 9 < f.w.L < 9.6 and G.dist(f.w.a, FOOT) < 1 and min(s.y0 for s in f.storeys) < .5:
            return f.w
    raise SystemExit("questrom_garage: the wall of the garage is not where it was")


def tunnel(mesh, ctx, w):
    (a, b), o, e, m, c = LANE, MOUTH, DEEP, mesh, "questrom_ramp_concrete"
    y, h = -FALL, LOW - .95
    w.face(m, "questrom_ramp_floor", [(a, 0, o), (b, 0, o), (b, y, e), (a, y, e)])
    w.face(m, c, [(a, h, e), (b, h, e), (b, LOW, o), (a, LOW, o)])
    w.face(m, c, [(a, 0, o), (a, y, e), (a, h, e), (a, LOW, o)])
    w.face(m, c, [(b, y, e), (b, 0, o), (b, LOW, o), (b, h, e)])
    w.rect(m, "questrom_ramp_dark", a, b, y, h, e)
    for t in (.3, .72):                                      # tube lamps under its ceiling
        p, q = o + (e - o) * t, LOW + (h - LOW) * t
        w.box(mesh.detail, "questrom_pylon", 1.7, 2.9, q - .1, q, p - .04, p + .04, "f")
        K.glow(ctx, w, K.Rect(1.7, 2.9, q - .1, q), p + .05, "lit_cool", 12.0, 36.0)


def finish(mesh, b, ctx, vols, top):
    w, d, near = bay(mesh, ctx), mesh.detail, mesh.close
    ctx.questrom_bay = w
    whole = K.Rect(-.4, w.L + .4, -.4, HEAD + 1.2)
    K.clear_lit(ctx, w, whole)
    K.take(mesh, ctx, lambda mat, pts: (lambda q: q[0] > -.02 and q[1] < w.L + .02 and q[3] < HEAD + 1.15 and -.05 < q[4] and q[5] < .5)(K.on(w, pts)))


def last(mesh, b, ctx, vols, top):
    w, d, near = ctx.questrom_bay, mesh.detail, mesh.close
    hole = K.Rect(LANE[0], WALK[1], -.3, HEAD)
    if not K.cut(mesh, ctx, w, [hole]):
        raise SystemExit("questrom_garage: no wall to cut")
    # the bay: stone cheeks and ceiling, and at its back the lane's mouth, a pier, the door for people
    K.recess(mesh, w, hole, -MOUTH, "stone_cream", None, floor="")
    k = w.out(MOUTH)
    k.rect(mesh, "stone_cream", LANE[0], LANE[1], LOW, HEAD)
    k.rect(mesh, "stone_cream", LANE[1], WALK[0], -.05, HEAD)
    k.rect(mesh, "stone_cream", WALK[0], WALK[1], 2.3, HEAD)
    k.rect(mesh, "glass_dark", WALK[0], WALK[1], -.05, 2.3, -.02)
    K.door_bank(near, k, sum(WALK) / 2, "1s", side=.42, transom=0, height=2.18, mat="kit_alum", far=d)
    K.glow(ctx, k, K.Rect(WALK[0] + .1, WALK[1] - .1, .1, 2.2), .012, "lit_soft", 12.0, 36.0)
    tunnel(mesh, ctx, w)
    # the piers, with the plinth and the dark joints of the house's stone
    for u0, u1, side in ((0, LANE[0], "fr"), (WALK[1], w.L, "fl")):
        w.box(mesh, "questrom_plinth", u0, u1, -.3, 1.25, 0, .3, side + "t")
        w.box(mesh, "stone_cream", u0, u1, 1.25, HEAD, 0, .26, side)
        for y in (.5, 2.0, 2.74):
            w.box(d, "questrom_joint", u0, u1, y, y + .035, .2, .264 if y > 1.25 else .304, side)
    # the island between lane and way: kerb, pylon, rail, card reader, lift arm
    i0, i1 = LANE[1] - .02, WALK[0]
    w.box(mesh, "questrom_kerb", i0, i1, -.05, .13, MOUTH, .75, "flrt")
    p = w.out(-.75)
    p.box(mesh, "questrom_pylon", i0 + .06, i1 - .06, .13, 3.0, 0, .3, "flrt")
    p.rect(mesh, "questrom_ramp_dark", i0 + .24, i1 - .24, .62, 2.02, .305)
    p.box(mesh, "questrom_blue", i0 + .08, i1 - .08, 2.16, 2.98, .3, .33, "flrb")
    signs.letters(d, p, (i0 + i1) / 2, 2.3, "P", .54, "kit_white", .336)
    p.rect(d, "kit_yellow", i0 + .2, i1 - .2, .2, .56, .306)
    signs.letters(near, p, (i0 + i1) / 2, .43, "WARNING", .075, "kit_black", .311)
    signs.letters(near, p, (i0 + i1) / 2, .26, "CARS EXIT", .075, "kit_black", .311)
    K.glow(ctx, p, K.Rect(i0 + .2, i1 - .2, 2.09, 2.14), .35, "lit_neutral", 16.0, 31.0)
    for u in (i0 + .12, i1 - .08):
        K.pipe_rail(mesh, w, [(u, .13, -.85), (u, .13, MOUTH + .1)] if u > 4.6 else [(u, .13, -1.75), (u, .13, MOUTH + .1)], 1.0, 4, "kit_steel", effort=0)
    w.box(mesh, "kit_black", i0 + .3, i0 + .56, .13, 1.2, .3, .52, "flrtk")
    w.box(d, "kit_yellow", i0 + .28, i0 + .58, .98, 1.22, .28, .54, "flrt")
    w.rect(near, "kit_steel", i0 + .34, i0 + .52, 1.03, 1.16, .546)
    K.gate_arm(mesh, w.at(i0 + .3, -1.35), (-w.eu[0], -w.eu[1]), .13, LANE[1] - LANE[0] - .1, mat="questrom_pylon", effort=1)
    # over the lane: the hanging bar, and on the wall behind it the round sign, the camera, the lights
    y, o = 2.09, -.45
    K.clearance_bar(mesh, w, LANE[0] + .1, LANE[1] - .1, y, o, .06, "kit_black", None, mounts=False, effort=0)
    for u in (LANE[0] + .4, LANE[1] - .4):
        w.box(mesh, "kit_steel", u - .012, u + .012, y, HEAD, o - .012, o + .012, "flr")
    w.box(mesh, "kit_black", 1.35, 3.25, y - .06, y + .2, o - .03, o + .06, "fb")
    signs.letters(near, w, 2.3, y + .0, "CLEARANCE 6 - 8", .13, "kit_plate", o + .066)
    k.box(d, "kit_plate", 2.0, 2.6, 2.62, 3.22, 0, .02, "f")
    K.disc(d, k, 2.3, 2.92, .025, .24, "kit_red", 10)
    K.disc(d, k, 2.3, 2.92, .03, .175, "kit_plate", 10)
    k.box(d, "kit_red", 2.12, 2.48, 2.89, 2.95, .02, .035, "f")
    e = w.out(.264)
    K.disc(d, e, .22, 1.6, .012, .06, "kit_signal_green", 8)
    K.camera(near, e, .24, 3.2)
    r = K.Rect(7.35, 8.35, 2.28, 3.2)                        # the sign on the pier, no name on it
    e.box(mesh, "questrom_slate", r.u0, r.u1, r.y0, r.y1, 0, .04, "flrb")
    e.box(mesh, "kit_red", r.u0, r.u1, r.y1 - .26, r.y1, .04, .05, "fb")
    signs.letters(near, e, 7.85, r.y1 - .2, "GARAGE", .14, "kit_plate", .054)
    for j, t in enumerate(("PERMITS", "VISITORS", "PAY INSIDE")):
        signs.letters(near, e, 7.85, r.y1 - .42 - .16 * j, t, .085, "kit_plate", .044)
    for u in (2.3, 5.8):                                     # lamps in the bay's ceiling
        w.box(d, "kit_lamp", u - .2, u + .2, HEAD - .05, HEAD, -1.4, -1.0, "fb")
        K.glow(ctx, w, K.Rect(u - .2, u + .2, HEAD - .05, HEAD), -.99, "lit_neutral", 15.5, 31.5)
