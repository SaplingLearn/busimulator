"""The shops west of Warren Towers on the south side of Commonwealth Avenue, 708 to 744.

Four brick houses of 1875 (708 to 714) hold two shops each: one up a flight of eight steps, in the canted bay,
and one half below the pavement under it, behind a brick area wall. 722 has a pub down three steps (closed since
January 2026), 728 a barber and a restaurant below the pavement, and the car park at 736 to 744 two shops at its
east end. Which shop is where, and how sure that is: refs/survey/realism/warren.md, section 6.

The massing of 708 to 714 is terrace_house() in apartments_shops.py, which leaves the ground storey of the front
open; house() here builds it. The car park is auto_row.py's; its bays "C" and "T" come here (deck_shop()).

The ground is flat (src/surface.js knows no pits), so what lies below the pavement cannot be walked to: doors and
panes are built to their true depth, the pavement hides what is under it, and the area in front is walled, railed
and gated, with a dark floor. The rooms are the glass shader's (glassUnit() in src/building-glass.js): a pane's
atlas u says which (tools/closeup/warren.py, unit_u).

Positions in the row are from photos and public records; sizes, colours and fittings are ESTIMATES. Boards are
blank, and no colour or shape is a trade's own mark.
"""
from . import kit as K
from .warren import unit_u

G = None
BUILDINGS = {"way/1189253159"}                              # 728; the others are called by the modules that build them

PLAIN = {
    "comm_area_floor": (58, 56, 54), "comm_area_step_1": (128, 124, 118), "comm_area_step_2": (100, 97, 92), "comm_area_step_3": (76, 74, 70),
    "comm_board_ochre": (74, 46, 106), "comm_board_slate": (66, 70, 76), "comm_board_orange": (196, 104, 48),
    "comm_board_white": (226, 224, 216), "comm_board_black": (36, 36, 38), "comm_board_red": (142, 44, 38), "comm_board_teal": (150, 42, 40),
    "comm_board_blue": (48, 78, 112), "comm_board_brown": (112, 78, 54), "comm_stripe_gold_paint": (190, 154, 82),
    "comm_frame_brown": (78, 58, 46), "comm_frame_green": (62, 78, 72), "comm_frame_grey": (142, 146, 146), "comm_door_plum": (84, 44, 60),
    "comm_awning_plum": (112, 92, 118), "comm_awning_sand": (196, 166, 116), "comm_awning_blue": (54, 84, 124),
    "comm_neon_red_light": (232, 74, 58), "comm_neon_green_light": (84, 196, 112), "comm_flower_red_leaf": (190, 60, 62), "comm_flower_pink_leaf": (214, 132, 156),
    "comm_flower_gold_leaf": (226, 178, 70), "comm_flower_white_leaf": (232, 228, 214), "comm_crate_wood": (150, 116, 78), "comm_stair_steel": (92, 90, 88),
}

# ---- rooms: kinds of glassUnit() ----
LOBBY, STORE, COFFEE, COOKIES, CHAIRS, GRILL, CREPES, FLOWERS, TABLES = 0, 1, 4, 6, 7, 8, 9, 10, 11

MAIN, RISERS, TREAD, LAND = 1.44, 8, .28, .95               # the upper shops' floor (1.5 is the most the player's steps go), their stairs
DOOR = 1.0                                                  # m: from the west party line to the middle of the stairs
SUNK = 1.2                                                  # m: how far below the pavement the lower shops' floors lie
HEAD_LOW, BOARD_LOW = .92, (.94, 1.36)                      # head of the lower windows, the lower board
SILL, HEAD, BOARD = 1.9, 3.96, (4.0, 4.42)                  # the upper windows, the upper board

HOUSES = {  # up, low: the two shops; stair: its colour; till: when the lights go out (12..36)
    "way/1189253165": dict(  # 708: cookies; a student paper's office under it
        up=dict(kind=COOKIES, frame="comm_frame_brown", board="comm_board_ochre", stripe="kit_cream", apron="comm_frame_brown", light="lit_warm", till=26.0),
        low=dict(kind=LOBBY, frame="kit_black", board="comm_board_slate", stripe=None, light="lit_neutral", till=22.0), stair="comm_stair_steel"),
    "way/1189253164": dict(  # 710: a brow and beauty salon; a small convenience store
        up=dict(kind=CHAIRS, frame="kit_white", board="comm_board_white", stripe=None, apron="brick", light="lit_soft", till=20.0, awning="comm_awning_plum"),
        low=dict(kind=STORE, frame="kit_alum", board="comm_board_orange", stripe="kit_plate", light="lit_soft", till=24.4), stair="blk_granite"),
    "way/1189253163": dict(  # 712: grill and pizza; a barber
        up=dict(kind=GRILL, frame="comm_frame_grey", board="comm_frame_grey", stripe=None, apron="planks", light="lit_warm", till=26.0, neon=True, box=True),
        low=dict(kind=CHAIRS, frame="kit_black", board="comm_board_black", stripe="kit_plate", light="lit_soft", till=19.0), stair="trim_concrete"),
    "way/1189253162": dict(  # 714: crepes; a florist
        up=dict(kind=CREPES, frame="comm_frame_green", board="comm_board_white", stripe=None, apron="comm_frame_green", light="lit_warm", till=22.5, canopy="comm_board_teal"),
        low=dict(kind=FLOWERS, frame="comm_frame_green", board="comm_board_black", stripe="comm_stripe_gold_paint", light="lit_soft", till=19.5, flowers=True), stair="comm_stair_steel"),
}

EATING = {"way/1189253162", "way/1189253163", "way/1189253165"}      # their upper shops have a room to walk into (tools/interiors/food_east.py)


def pane(mesh, ctx, w, u0, u1, y0, y1, kind, bay, first, count, floor, tall=3.7, light=None, till=22.0, o=0.0):
    """Shop glass on the Wall w over a room of `kind`, `count` bays of `bay` metres wide with its floor at height
    `floor`; the pane starts `first` bays from the room's left wall. tall: the painted storey's height, which only
    has to be such that the pane falls on the painted glass. A bay is painted as two panes; its transom bar comes
    at floor - .2 + .625 * tall."""
    base, band = floor - .2, G.B_WARREN_4
    r0, r1 = (64 * (1 - (y - base) / tall) for y in (y1, y0))
    if not 13.4 < r0 < r1 < 57.4:
        raise SystemExit(f"closeup/comm_shops.py: a pane from {y0} to {y1} leaves the painted glass (rows {r0:.1f} to {r1:.1f})")
    n, start = G.BAND_H * G.NBANDS, (unit_u(kind, count) if kind else 0.0) + first
    q = w.out(o) if o else w
    mesh.wall("facade_0", q.at(u0), q.at(u1), y0, y1, (start, start + (u1 - u0) / bay, (band * 64 + r1) / n, (band * 64 + r0) / n))
    if light:
        K.glow(ctx, q, K.Rect(u0 + .02, u1 - .02, max(y0, .02), y1), o=G.LIT_OUT, mat=light, on=15.9, off=till)


def block(m, mat, p, q, t, y0, y1, faces="flrkt"):
    """A free-standing piece of wall from plan point p to q, t thick."""
    w = K.Wall(p, q, tops=True)
    w.box(m, mat, 0, w.L, y0, y1, -t / 2, t / 2, faces)
    return w


def band(m, line, mat, y0, y1, d, d0=0.0):
    """A flat board of depth d that follows a bay round its corners."""
    K.sweep(m, line, [(d0, 0), (d, 0), (d, y1 - y0), (d0, y1 - y0)], mat, y0, ends=True, tops=True)


# ---- 708 to 714 -------------------------------------------------------------------------------------

def house(mesh, ctx, b, h, facade, blank, top):
    """The ground storey of one house's front, from below the pavement to `top`: h as terrace_house() left it."""
    S = HOUSES[b.ref]
    up, low = S["up"], S["low"]
    stub, east, mid, west, flat = h["walls"]
    chord, st, m, det = h["chord"], "trim_stone", mesh.close, mesh.detail
    brick = lambda w, u0, u1, y0, y1: u1 - u0 > .01 and mesh.wall(facade, w.at(u0), w.at(u1), y0, y1, blank)
    c = h["door_u"]
    a0, a1 = c - .6, c + .6                                 # the opening of the upper door
    brick(stub, 0, stub.L, -.2, top)
    brick(flat, 0, a0, -.2, top)
    brick(flat, a1, flat.L, -.2, top)
    brick(flat, a0, a1, -.2, MAIN)
    brick(flat, a0, a1, MAIN + 2.56, top)

    # the bay: two shopfronts over each other, room by room in one line however the bay turns
    line = [east.a, mid.a, west.a, west.b]
    places = ((east, 2 * east.L, 0.0, 2), (mid, mid.L, 1.0, 3), (west, 2 * west.L, 1.5, 2))
    for w, bay, first, count in places:
        pane(mesh, ctx, w, 0, w.L, SILL, HEAD, up["kind"], bay, first, count, MAIN, 3.7, up["light"], up["till"])
        pane(mesh, ctx, w, 0, w.L, -.1, HEAD_LOW, low["kind"], bay, first, count, -SUNK, 3.9, low["light"], low["till"])
        apron = "wall_brick" if up["apron"] == "brick" else "comm_frame_grey" if up["apron"] == "planks" else up["apron"]
        if up["apron"] == "brick":
            brick(w, 0, w.L, BOARD_LOW[1], SILL)
        else:
            w.rect(mesh, apron, 0, w.L, BOARD_LOW[1], SILL)
        w.rect(mesh, low["frame"], 0, w.L, HEAD_LOW, BOARD_LOW[1])
        w.rect(mesh, up["frame"], 0, w.L, HEAD, BOARD[1] + .04)
        brick(w, 0, w.L, BOARD[1] + .04, top)
        if up["apron"] == "planks":                          # upright boards
            n = max(2, round(w.L / .16))
            K.joints(m, w, [w.L * i / n for i in range(1, n)], y0=BOARD_LOW[1] + .08, y1=SILL - .05, mat="kit_dark", width=.012, o=.003)
        elif up["apron"] != "brick":
            K.panel(m, w, K.Rect(.12, w.L - .12, BOARD_LOW[1] + .14, SILL - .09), apron, raise_=.02, edge=.04)
    fr, lo = up["frame"], low["frame"]
    band(det, line, fr, SILL - .02, SILL + .05, .07)
    band(m, line, st, SILL - .08, SILL - .02, .11)
    band(det, line, fr, HEAD - .07, HEAD + .02, .07)
    band(m, line, fr, MAIN + 2.08, MAIN + 2.15, .05)         # over the painted transom bar
    band(det, line, lo, HEAD_LOW - .05, HEAD_LOW + .02, .06)
    band(mesh, line, up["board"], *BOARD, .11)
    band(det, line, st, BOARD[1], BOARD[1] + .1, .2)
    band(mesh, line, low["board"], *BOARD_LOW, .1)
    band(det, line, st, BOARD_LOW[1], BOARD_LOW[1] + .06, .15)
    for s, (y0, y1), d in ((up, BOARD, .11), (low, BOARD_LOW, .1)):
        if s["stripe"]:
            band(det, line, s["stripe"], y0 + .04, y0 + .1, d + .012, d)
    for p, q, r in ((line[0], line[1], line[2]), (line[1], line[2], line[3])):
        K.corner_board(det, (p, q, r), SILL, HEAD, width=.09, d=.06, mat=fr)
        K.corner_board(det, (p, q, r), -.1, HEAD_LOW, width=.09, d=.05, mat=lo)
    for w, x0, x1 in ((east, 0, .08), (mid, mid.L / 2 - .035, mid.L / 2 + .035), (west, west.L - .08, west.L)):
        w.box(det, fr, x0, x1, SILL, HEAD, 0, .06, "flr")
        w.box(det, lo, x0, x1, -.1, HEAD_LOW, 0, .05, "flr")
    # the lower door, in the bay's left half: stiles, a pull; its foot is under the pavement
    for x in (.06, mid.L / 2 - .12):
        mid.box(m, lo, x, x + .08, -.1, HEAD_LOW - .05, 0, .065, "flr")
    mid.box(m, "kit_steel", mid.L / 2 - .17, mid.L / 2 - .145, -.05, .32, .08, .1, "flrt")
    # one blank lit plate on the upper board, a paler field on the lower
    q = K.Rect(mid.L / 2 - .62, mid.L / 2 + .62, BOARD[0] + .12, BOARD[1] - .06)
    if up["board"] not in ("comm_board_white", "comm_frame_grey"):
        mid.rect(det, "comm_board_white", q.u0, q.u1, q.y0, q.y1, .118)
    K.glow(ctx, mid, q, o=.125, mat="lit_neutral", on=16.6, off=up["till"])
    if low["kind"]:
        K.glow(ctx, mid, K.Rect(.2, mid.L - .2, BOARD_LOW[0] + .14, BOARD_LOW[1] - .06), o=.107, mat="lit_soft", on=16.6, off=low["till"])
    if up.get("neon"):                                       # blank outlines in coloured tube
        for w, x0, x1, mat in ((mid, .14, mid.L / 2 - .1, "comm_neon_red_light"), (mid, mid.L / 2 + .1, mid.L - .14, "comm_neon_green_light")):
            K.frame(m, w, mat, K.Rect(x0, x1, SILL + .2, SILL + .62), K.Rect(x0 + .025, x1 - .025, SILL + .225, SILL + .595), .03, .015, returns="")
    if up.get("awning"):
        K.awning(mesh, mid, .02, mid.L - .02, BOARD[1] + .02, proj=.8, drop=.45, valance=.2, mat=up["awning"], iron="kit_steel", effort=0)

    # the upper door: set back, a glazed leaf in the shop's own frame
    hole = K.Rect(a0, a1, MAIN, MAIN + 2.56)
    back, _ = K.recess(mesh, flat, hole, .3, reveal=fr, back=None, floor="shops_floor")
    pane(mesh, ctx, back, a0, a1, MAIN + .3, MAIN + 2.5, up["kind"], 2.4, 1.0, 2, MAIN, 3.7, up["light"], up["till"])
    back.box(mesh, fr, a0, a1, MAIN, MAIN + .32, -.01, .04, "ft")
    for x0, x1, y0, y1 in ((a0, a0 + .1, .3, 2.5), (a1 - .1, a1, .3, 2.5), (a0, a1, 2.48, 2.56), (a0, a1, 2.06, 2.16)):
        back.box(det, fr, x0, x1, MAIN + y0, MAIN + y1, -.01, .07, "flrb")
    for x in (a0 + .12, a1 - .22):
        back.box(det, fr, x, x + .1, MAIN + .3, MAIN + 2.06, 0, .05, "flr")
    back.box(m, "kit_steel", a0 + .14, a1 - .14, MAIN + .05, MAIN + .24, .04, .046, "f")
    K.pull(m, back, a0 + .26, MAIN + .85, MAIN + 1.3, o=.05, mat="kit_steel")
    flat.box(mesh, st, a0 - .12, a1 + .12, MAIN + 2.56, MAIN + 2.8, 0, .09, "flrbt")
    number = b.tags.get("addr:housenumber", "")
    if number.isdigit():
        q, y = (flat.out(1.25), MAIN + 2.72) if up.get("canopy") else (flat.out(.09), MAIN + 2.62)
        K.numerals(m, q, c, y, number, h=.13, mat="kit_plate" if up.get("canopy") else "kit_bronze", o=.006)
    if up.get("canopy"):                                     # a deep flat canopy, lit from below
        y = MAIN + 2.6
        flat.box(mesh, up["canopy"], c - .82, c + .82, y, y + .34, 0, 1.25, "flrbt")
        flat.box(det, "kit_plate", c - .82, c + .82, y + .02, y + .05, 1.25, 1.256, "f")
        for x in (c - .4, c + .4):
            K.downlight(m, flat, x, .7, y, ctx=ctx)
    if up.get("box"):                                        # a blank light box on an arm, square to the wall
        x, y0, y1, o0, o1 = .34, 3.0, 3.72, .35, 1.25
        flat.box(mesh, "comm_board_white", x - .07, x + .07, y0, y1, o0, o1, "flrbt")
        for y in (y0, y1 - .04):
            flat.box(det, "kit_black", x - .078, x + .078, y, y + .04, o0 - .01, o1 + .01, "flrbt")
        flat.box(det, "kit_black", x - .02, x + .02, y1, y1 + .05, 0, o1, "flrb")
        for sd in (-1, 1):
            p, r = flat.at(x + sd * .082, o0 + .05), flat.at(x + sd * .082, o1 - .05)
            if sd < 0:
                p, r = r, p
            if ctx.lit is not None:
                ctx.lit.wall("lit_neutral", r, p, y0 + .08, y1 - .08, (16.4, 16.4, up["till"], up["till"]))

    # its flight, straight out to the pavement
    s0, s1 = c - .72, c + .72
    run = K.steps(mesh, flat, s0, s1, MAIN, RISERS, S["stair"], tread=TREAD, landing=LAND, effort=0)
    K.nosings(m, flat, s0, s1, run, S["stair"])
    foot = LAND + TREAD * (RISERS - 1)
    for x in (s0 + .05, s1 - .05):
        path = [(x, MAIN, .06), (x, MAIN, LAND), (x, MAIN / RISERS, foot - .02)]
        K.railing(m, flat, path, h=.92, mat="kit_iron", newels="ends", newel=.045, newel_top=None, low=.1, pitch=.13)
        for p, q in zip(path, path[1:]):
            K.tube(det, flat, [(p[0], p[1] + .92, p[2]), (q[0], q[1] + .92, q[2])], K.flat_section(.045, .02), "kit_iron", caps=False)
        K.tube(det, flat, [(x, MAIN / RISERS - .1, foot - .02), (x, MAIN / RISERS + .92, foot - .02)], K.flat_section(.045, .045), "kit_iron", caps=False)

    area(mesh, ctx, h, S, s0)


def area(mesh, ctx, h, S, s0):
    """The walled strip before the lower shop, from the party line to the flight of the upper one."""
    m, det = mesh.close, mesh.detail
    stub, east, mid, west, flat = h["walls"]
    chord = h["chord"]
    U = lambda p: (p[0] - chord.a[0]) * chord.eu[0] + (p[1] - chord.a[1]) * chord.eu[1]
    O = lambda p: (p[0] - chord.a[0]) * chord.n[0] + (p[1] - chord.a[1]) * chord.n[1]
    out = max(O(mid.a), O(mid.b)) + 1.0
    u0, u1 = .12, U(flat.at(s0)) - .02
    g = U(mid.at(mid.L * .27))                               # the gate, before the lower door
    g0, g1 = g - .5, g + .5
    p = chord.at
    brick, cap = h["brick"], "trim_stone"
    for a, c in ((p(u0, .0), p(u0, out + .11)), (p(u0 + .11, out), p(g0, out)), (p(g1, out), p(u1, out))):
        block(mesh, brick, a, c, .22, -.1, .46)
        block(mesh, cap, a, c, .28, .46, .53)
    # rails on the wall, a gate of pickets
    paths = [[(u0, .53, .2), (u0, .53, out), (g0 - .04, .53, out)], [(g1 + .04, .53, out), (u1 - .05, .53, out)]]
    for path in paths:
        K.pipe_rail(m, chord, path, h=.44, rails=2, mat="kit_iron", every=1.1)
        for a, c in zip(path, path[1:]):
            K.tube(det, chord, [(a[0], .96, a[2]), (c[0], .96, c[2])], K.flat_section(.04, .035), "kit_iron", caps=False)
    K.railing(det, chord, [(g0 + .02, 0, out), (g1 - .02, 0, out)], h=.97, mat="kit_iron", pitch=.12, newels="ends", newel=.05, newel_top=None, effort=0)
    # the floor below, as far as a flat pavement can show it: dark, with three treads going down behind the gate
    f = K.Wall(chord.a, chord.b, tops=True)
    flat_ = lambda mm, mat, a, c, o0, o1, y: f.face(mm, mat, [(a, y, o1), (c, y, o1), (c, y, o0), (a, y, o0)])
    flat_(det, "comm_area_floor", u0 + .1, u1, .0, out - .1, .012)
    for i in range(3):
        o1 = out + .1 - .24 * i
        flat_(m, f"comm_area_step_{i + 1}", g0 + .04, g1 - .04, o1 - .22, o1, .018)
    if S["low"].get("flowers"):
        flowers(mesh, chord, u0 + .1, g0 - .1, out)
        flowers(mesh, chord, g1 + .15, u1 - .2, out)


def flowers(mesh, w, u0, u1, out):
    """Two steps of crates against the outside of the area wall, with buckets of flowers and pots.
    They keep .1 m off the wall's coping and more off the flight: tools/collision_steps.mjs joins flat tops nearer than
    .08 m into one flight of steps, and the player could no longer climb to the shop above."""
    m, det = mesh.close, mesh.detail
    if u1 - u0 < .5:
        return
    w = K.Wall(w.a, w.b, tops=True)
    w.box(mesh, "comm_crate_wood", u0, u1, 0, .42, out + .24, out + .48, "flrt")
    w.box(mesh, "comm_crate_wood", u0, u1, 0, .2, out + .48, out + .74, "flrt")
    R = K.rng("comm", f"flowers{u0:.2f}")
    colours = ("comm_flower_red_leaf", "comm_flower_gold_leaf", "comm_flower_pink_leaf", "comm_flower_white_leaf", "kit_vine")
    for o, y in ((out + .36, .42), (out + .61, .2)):
        n = max(1, int((u1 - u0) / .26))
        for i in range(n):
            u, k = u0 + (u1 - u0) * (i + .5) / n, R.random()
            K.lathe(m, w, (u, y, o), [(.07, 0), (.09, .17)], ("kit_steel", "kit_pot")[i % 2], sides=6)
            K.lathe(m, w, (u, y + .15, o), [(.08, 0), (.13, .08), (.1, .14), (0, .16)], "kit_shrub_dark" if k < .3 else "kit_shrub", sides=6)
            col = colours[int(k * 97) % 5]
            K.lathe(det, w, (u, y + .24, o), [(.1, 0), (.135, .05 + .05 * k), (.08, .13 + .05 * k), (0, .15 + .05 * k)], col, sides=6)


# ---- 722: the pub down three steps --------------------------------------------------------------------

def pub(mesh, ctx, w, u):
    """A plum door in the stone base, its foot three steps below the pavement, between two low cheek walls; a blank
    black board over it and another on posts in the front garden. It closed in January 2026: a chain across, no light."""
    m, det, st = mesh.close, mesh.detail, "trim_stone"
    y = -.54
    w.box(mesh, st, u - .78, u - .52, -.2, 1.86, 0, .07, "flrt")
    w.box(mesh, st, u + .52, u + .78, -.2, 1.86, 0, .07, "flrt")
    w.box(mesh, "comm_board_black", u - .78, u + .78, 1.66, 2.1, 0, .11, "flrbt")
    K.frame(m, w, "kit_bronze", K.Rect(u - .76, u + .76, 1.68, 2.08), K.Rect(u - .72, u + .72, 1.72, 2.04), .125, .11)
    K.door(m, w, u, y, width=.93, height=2.1, style="panel6", mat="comm_door_plum", frame_mat="kit_black", handle="lever", metal="kit_brass", far=det)
    for x in (u - .2, u + .2):                              # two small lites in its head
        w.box(m, "kit_black", x - .1, x + .1, 1.2, 1.42, .03, .05, "flrt")
        w.rect(m, "glass_dark", x - .08, x + .08, 1.22, 1.4, .052)
    K.lantern(m, w, u + 1.02, 1.75, "kit_black", h=.34, o=.16)
    out = 1.55
    t = K.Wall(w.a, w.b, tops=True)
    for s in (-1, 1):
        x = u + s * .78
        t.box(mesh, st, x - .11, x + .11, -.1, .3, 0, out, "flrt")
        K.pipe_rail(m, w, [(x, .3, .1), (x, .3, out - .08)], h=.62, rails=2, mat="kit_iron", every=1.3)
        K.tube(det, w, [(x, .92, .1), (x, .92, out - .08)], K.flat_section(.04, .035), "kit_iron", caps=False)
        K.tube(det, w, [(x, .3, out - .08), (x, .92, out - .08)], K.flat_section(.045, .045), "kit_iron", caps=False)
    top = lambda mm, mat, o0, o1, yy: t.face(mm, mat, [(u - .67, yy, o1), (u + .67, yy, o1), (u + .67, yy, o0), (u - .67, yy, o0)])
    top(det, "comm_area_floor", 0, out, .012)
    for i in range(3):
        top(m, f"comm_area_step_{i + 1}", out - .28 * (i + 1) + .02, out - .28 * i, .018)
    for yy in (.5, .84):                                    # chains
        K.tube(det, w, [(u - .74, yy + .04, out - .08), (u - .3, yy - .03, out - .08), (u + .3, yy - .03, out - .08), (u + .74, yy + .04, out - .08)], K.flat_section(.03, .03), "kit_iron", caps=False)
    # the board in the garden
    x, o = u - 1.9, 2.4
    for s in (-.55, .55):
        t.box(mesh, "kit_black", x + s - .04, x + s + .04, -.1, 1.75, o - .04, o + .04, "flrkt")
    t.box(mesh, "comm_board_black", x - .52, x + .52, .75, 1.68, o - .03, o + .03, "fkbt")
    for q in (t.out(o + .03), K.Wall(t.at(t.L, o - .03), t.at(0, o - .03))):
        xx = x if q.n[0] * t.n[0] + q.n[1] * t.n[1] > 0 else t.L - x
        K.frame(m, q, "kit_bronze", K.Rect(xx - .5, xx + .5, .78, 1.65), K.Rect(xx - .45, xx + .45, .83, 1.6), .012, 0)


# ---- 728: a barber and a restaurant below the pavement -------------------------------------------------

def finish(mesh, b, ctx, vols, top):
    """Each door takes the place of the basement window nearest to its point on the map; the stoop between them stays."""
    windows = [(f, r) for f in K.painted(mesh, ctx) if f.w.n[1] > .3 for s in f.storeys if s.y0 < .5 for r in s.windows if r.y1 < 1.6]
    for x, kind, board, light, till, pole in ((86.0, CHAIRS, "comm_board_red", "lit_soft", 19.0, True), (95.4, TABLES, "comm_board_teal", "lit_warm", 22.5, False)):
        if not windows:
            raise SystemExit("closeup/comm_shops.py: 728 has no basement windows")
        f, r = min(windows, key=lambda q: abs(q[0].w.at(q[1].u)[0] - x))
        p = f.w.at(r.u)
        rail = max(q.ra - ((p[0] - q.w.a[0]) * q.w.n[0] + (p[1] - q.w.a[1]) * q.w.n[1]) for q in G.CLOSEUP.rows_entrances._TODO if q.ref == b.ref and q.ra)
        low_shop(mesh, ctx, f.w, r.u, kind, board, light, till, pole, rail)


def low_shop(mesh, ctx, w, u, kind, board, light, till, pole, rail):
    """A glazed door whose foot is under the pavement, in a stone frame before the basement wall, a small blank board
    over it, dark treads before it; a barber's striped pole, or a lantern. rail: how far out the areaway's railing runs, where
    a flagged path ends at two gate posts with a small blank board."""
    m, det, d, y1 = mesh.close, mesh.detail, .17, 1.24
    K.clear_lit(ctx, w, K.Rect(u - .7, u + .7, -.2, y1 + .1))
    for x0, x1 in ((u - .78, u - .5), (u + .5, u + .78)):
        w.box(mesh, "row_trim_brown", x0, x1, -.2, y1, 0, d, "flrt")
    w.box(mesh, "row_trim_brown", u - .78, u + .78, y1, y1 + .16, 0, d + .02, "flrbt")
    pane(mesh, ctx, w, u - .5, u + .5, -.1, y1, kind, 2.0, 1.0, 3, -SUNK, 4.6, light, till, o=d - .06)
    for x0, x1, a, c in ((u - .5, u - .42, -.1, y1), (u + .42, u + .5, -.1, y1), (u - .42, u + .42, y1 - .1, y1), (u - .42, u + .42, .02, .1)):
        w.box(det, "kit_black", x0, x1, a, c, 0, d - .01, "flrbt")
    K.pull(m, w, u + .33, .12, .5, o=d - .05, mat="kit_steel")
    w.box(mesh, board, u - .7, u + .7, 1.5, 1.84, 0, .1, "flrbt")
    K.frame(m, w, "kit_bronze", K.Rect(u - .7, u + .7, 1.5, 1.84), K.Rect(u - .66, u + .66, 1.54, 1.8), .115, .1)
    K.glow(ctx, w, K.Rect(u - .6, u + .6, 1.57, 1.77), o=.12, mat="lit_soft", on=16.6, off=till)
    x = u + 1.0
    if pole:                                                # white with red and blue bands, no lettering
        w.box(mesh, "kit_plate", x - .06, x + .06, 1.0, 1.7, .1, .22, "flrbt")
        for i in range(4):
            y = 1.04 + .17 * i
            w.box(det, ("comm_board_red", "comm_board_blue")[i % 2], x - .064, x + .064, y, y + .08, .1, .225, "flrbt")
        for y in (.93, 1.7):
            w.box(det, "kit_alum", x - .08, x + .08, y, y + .07, 0, .24, "flrbt")
    else:
        K.lantern(m, w, x, 1.55, "kit_black", h=.34, o=.16)
    t = K.Wall(w.a, w.b, tops=True)
    for i, mat in enumerate(("comm_area_step_3", "comm_area_step_2", "comm_area_step_1")):
        t.box(det, mat, u - .5, u + .5, .0, .13, d + .28 * i, d + .28 * (i + 1) - .02, "tflr")
    t.box(det, "trim_concrete", u - .5, u + .5, .0, .13, d + .84, rail - .1, "tflr")
    for x in (u - .52, u + .52):
        t.box(det, "kit_iron", x - .035, x + .035, 0, 1.12, rail - .035, rail + .035, "flrkt")
    t.box(det, board, u - .3, u + .3, .5, .82, rail + .02, rail + .05, "flrtk")


# ---- 736 and 738: two shops under the car park -----------------------------------------------------------

DECK = {
    "C": dict(kind=COFFEE, frame="kit_bronze", board="comm_board_brown", stripe="kit_cream", base="comm_frame_brown", awning="comm_awning_sand", light="lit_warm", till=21.0),
    "T": dict(kind=TABLES, frame="kit_black", board="comm_board_blue", stripe="comm_stripe_gold_paint", base="kit_black", awning="comm_awning_blue", light="lit_warm", till=22.5),
}


def deck_shop(mesh, ctx, w, a, c, y1, which, k, n, brick):
    """One bay of the car park's front from u = a to c as a shopfront up to y1; k of n: which bay of its shop. Brick
    returns beside the columns, a glazed front with its door in the shop's last bay, a blank board, an awning."""
    s, m, det = DECK[which], mesh.close, mesh.detail
    fr, side, top = s["frame"], .35, 3.0
    a0, c0 = a + side, c - side
    L = c0 - a0
    for p, q in ((a, a0), (c0, c)):
        w.rect(mesh, brick, p, q, -.2, y1)
    y_board = (top + .02, min(y1 - .08, top + .8))
    w.rect(mesh, brick, a0, c0, y_board[1], y1)
    cols = 4
    door = None if k < n - 1 else 2 if which == "C" else 1   # which pane is the door
    bay = L / 2
    pane(mesh, ctx, w, a0, c0, .42, top, s["kind"], bay, 2.0 * k, 2 * n, 0.0, 5.1, s["light"], s["till"])
    for i in range(cols):
        p, q = a0 + L * i / cols, a0 + L * (i + 1) / cols
        if i == door:
            w.box(det, fr, p, q, -.02, .46, 0, .07, "ft")
            w.box(m, "kit_steel", p + .1, q - .1, .05, .28, .07, .076, "f")
            w.box(det, fr, p, q, 2.36, 2.46, 0, .11, "fb")
            for x in (p + .03, q - .11):
                w.box(det, fr, x, x + .08, .4, 2.4, 0, .08, "flr")
            K.pull(m, w, q - .2, .85, 1.4, o=.08, mat="kit_steel")
        else:
            w.box(mesh, s["base"], p, q, -.2, .44, 0, .09, "ft")
            w.box(m, fr, p, q, .44, .5, 0, .12, "ft")
            w.box(m, fr, p, q, 2.38, 2.44, 0, .07, "ftb")
    for i in range(cols + 1):
        x = a0 + L * i / cols
        w.box(det, fr, x - .045, x + .045, .4 if 0 < i < cols and door not in (i, i - 1) else -.02, top, 0, .1, "flr")
    w.box(mesh, s["board"], a0 - .05, c0 + .05, *y_board, 0, .16, "flrbt")
    w.box(det, s["stripe"], a0 - .05, c0 + .05, y_board[0] + .05, y_board[0] + .13, .16, .172, "f")
    q = K.Rect((a + c) / 2 - 1.2, (a + c) / 2 + 1.2, y_board[0] + .24, y_board[1] - .1)
    if k == 0:
        w.rect(det, "comm_board_white", q.u0, q.u1, q.y0, q.y1, .166)
        K.glow(ctx, w, q, o=.174, mat="lit_neutral", on=16.6, off=s["till"])
    if k == 0 or n == 1:
        K.awning(mesh, w, a0 + .05, c0 - .05, top + .06, proj=1.0, drop=.42, valance=.2, mat=s["awning"], iron="kit_steel", effort=0)
