"""Student Village I: the lobby, the market with its cafe, the lower level, the room on top (stuvi.py draws where they lie).

What they look like is after the university's own photographs, looked at only: the lobby with its floor of maple, the dark inlaid lines, the
wine-red runner, two rows of white columns, fields of coffers in the ceiling, tall windows with wooden shutters, the desk of maple, the
stair with glass rails down along the north windows; the market with yellow walls, black and teal shelves, a block of pale tiles with the
freezers, the coffee counter under a white beam before a wall of slate. Which wall is where: refs/survey/stuvi-inside.md says what is
known and what is ESTIMATE.
"""
import math

from . import _builder, _facade, _food_west_sets as F

GREY, DARK, SAGE = "#77736B", "#4B4A4E", "#7E8272"
WOOD = "#C9904F"
FRAME = "#3A2A20"
WALLS = dict(wall_mat="sv_cream", skirting="sv_maple", window_trim="sv_maple", lamps="always")
ROWS = (35.52, 43.0)                                         # the two rows of columns, from the entrance doors to the north windows
BAYS = (22.7, 27.45, 32.35, 37.2)
STAIR = (45.95, 31.45, 47.7, 39.05)                             # down to the lower level, along the north windows


# ---- drawing ---------------------------------------------------------------------------------------------------------------

def field(I, r, mat, u0, v0, u1, v1, y=0.004):
    """A piece of the floor in another colour: a carpet, a line of dark wood."""
    I.mesh(r).box(mat, u0, r.y + y - 0.003, v0, u1, r.y + y, v1, "-y-x+x-z+z")


def outline(I, r, mat, u0, v0, u1, v1, w=0.05, y=0.004):
    for q in ((u0, v0, u1, v0 + w), (u0, v1 - w, u1, v1), (u0, v0 + w, u0 + w, v1 - w), (u1 - w, v0 + w, u1, v1 - w)):
        field(I, r, mat, *q, y=y)


def shutters(share=1.0, step=0.17):
    """A tall window in a frame of maple with wooden slats before it."""
    def draw(m, o):
        W, y0, y1, g = o.w, o.y0, o.y1, o.gap
        z = -min(0.12, g * 0.4)
        for a, b in ((0, 0.09), (W / 2 - 0.05, W / 2 + 0.05), (W - 0.09, W)):
            m.box("sv_maple", a, y0, z - 0.05, b, y1, z, "-z")
        for a in (y0, y0 + (y1 - y0) * 0.36, y1 - 0.09):
            m.box("sv_maple", 0.09, a, z - 0.045, W - 0.09, a + 0.09, z - 0.004, "-z-x+x")
        for s in (-1, 1):                                    # the case on the wall
            m.box("sv_maple", *((-0.12, y0 - 0.05, 0, 0, y1 + 0.12, 0.03) if s < 0 else (W, y0 - 0.05, 0, W + 0.12, y1 + 0.12, 0.03)), "-z")
        m.box("sv_maple", 0, y1, 0, W, y1 + 0.12, 0.03, "-z-x+x"), m.box("sv_maple", -0.14, y0 - 0.08, 0, W + 0.14, y0, 0.06, "-z")
        n = int((y1 - y0 - 0.2) * share / step)
        for k in range(n):
            y = y1 - 0.16 - step * k
            for a, b in ((0.1, W / 2 - 0.06), (W / 2 + 0.06, W - 0.1)):
                m.sheet("#D9B98C", (a, y - 0.035, z - 0.055), (b, y - 0.035, z - 0.055), (b, y + 0.03, z - 0.085), (a, y + 0.03, z - 0.085))
        m.quad("glass", (0, y0, -g + 0.1), (W, y0, -g + 0.1), (W, y1, -g + 0.1), (0, y1, -g + 0.1))
    return draw


def screen(I, a, b, at, w, h=2.5, sill=0.12, posts=2):
    """A pane between two rooms, in a frame of maple."""
    y = max(a.y, b.y) + sill
    o = I.opening(a, b, at=at, w=w, h=h - sill, y=y, frame="sv_maple")
    m, z = o.trim, -o.gap / 2
    for k in range(posts + 1):
        x = (w - 0.06) * k / posts
        m.box("sv_maple", x, o.y0, z - 0.03, x + 0.06, o.y1, z + 0.03)
    m.quad("glass", (0.06, o.y0, z), (w - 0.06, o.y0, z), (w - 0.06, o.y1, z), (0.06, o.y1, z))
    pa, pb = o.pa, o.pb
    mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(pa, pb)]
    d = (mid[1][0] - mid[0][0], mid[1][1] - mid[0][1])
    n = (-d[1] / math.hypot(*d) * 0.04, d[0] / math.hypot(*d) * 0.04)
    I.solids.append(([(mid[0][0] - n[0], mid[0][1] - n[1]), (mid[1][0] - n[0], mid[1][1] - n[1]), (mid[1][0] + n[0], mid[1][1] + n[1]), (mid[0][0] + n[0], mid[0][1] + n[1])], o.y0, o.y1, "pane"))
    return o


def coffers(I, r, us, vs, drop=0.24, beam=0.5):
    """Beams of plaster below the ceiling: between them the fields with the coffered tiles. us, vs: (from, to) of every beam."""
    m, y1 = I.mesh(r), r.y + r.h
    u0, v0, u1, v1 = r.rect
    for a, z in us:
        m.box("sv_soffit", a, y1 - drop, v0 + 0.01, z, y1, v1 - 0.01, "+y-z+z")
    edges = sorted(us)
    rows = sorted(vs)
    for (_, p), (q, _) in zip(edges, edges[1:]):
        for a, z in vs:
            m.box("sv_soffit", p, y1 - drop, a, q, y1, z, "+y-x+x")
        for (_, a), (z, _) in zip(rows, rows[1:]):           # ribs under the ceiling: the pressed squares
            n, k = max(1, round((q - p) / 0.75)), max(1, round((z - a) / 0.75))
            for i in range(1, n):
                u = p + (q - p) * i / n
                m.box("sv_soffit", u - 0.04, y1 - 0.045, a, u + 0.04, y1, z, "+y-z+z")
            for i in range(1, k):
                v = a + (z - a) * i / k
                m.box("sv_soffit", p, y1 - 0.045, v - 0.04, q, y1, v + 0.04, "+y-x+x")


def group(I, r, u, v, a, cloth=GREY, sofa=DARK, big=True, plant=True):
    """A sofa with its back to -a, two armchairs on either side, the low table between them."""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    at = lambda x, z: (u + x * c + z * s, v + x * s - z * c)
    I.put(r, "sv_sofa_two" if big else "sv_armchair", *at(0, -1.25), a, tint=sofa)
    I.put(r, "sv_table_low", *at(0, 0), a)
    for x in (-1.35, 1.35):
        I.put(r, "sv_armchair", *at(x, 0.12), a - 90 * (1 if x > 0 else -1), tint=cloth)
    if plant:
        I.put(r, "sv_table_side", *at(-1.35 if plant is True else 1.35, -1.25), a)


def work_table(I, r, u, v, a=0, chair="sv_chair_oval", tint=SAGE, both=2):
    I.put(r, "sv_table_work", u, v, a)
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    for z, turn in ((0.76, 180), (-0.76, 0)):
        for x in ((-0.38, 0.38) if both == 2 else (0,)):
            I.put(r, chair, u + x * c + z * s, v + x * s - z * c, a + turn, tint=tint)


def downs(I, r, us, vs, drop=0.0, part="auto_down"):
    for u in us:
        for v in vs:
            I.ceil_put(r, part, u, v, drop=drop)


# ---- the first floor: lobby and market --------------------------------------------------------------------------------------

def court(H):
    I = H.I
    from .stuvi import GLASS, MAPLE, front
    _builder.RAILS["stuvi"] = ("steel", "glass", I.mat("sv_maple"), "glass")   # panes under a round rail of maple
    east, west = H.core_east(0), H.core_west(0)
    H.west_doors(west, 1)
    lobby = I.room("lobby", 0, rect=(30.77, 17.9, 48.25, 42.1), floor_mat="sv_maple_floor", ceil_mat="sv_coffer", walls={"back": "sv_panel", "front": "sv_panel"}, **WALLS)
    look = shutters()
    for w in H.b.windows:
        if 0.3 < w.y0 < 0.8 and 17.9 < w.v < 42 and (w.u < 30.4 or w.u > 48.5):
            I.window(w.i, draw=look)
    for w in H.b.windows:                                    # the panes in which the doors stand
        if abs(w.y0) < 0.05 and w.y1 < 3.5:
            I.skip_window(w.i, "the glass of the way in: the doors stand there")
    I.stair(H.lobby_low, lobby, STAIR, up="front", kind="straight", mat="sv_maple", rail="stuvi", under="open", runner="sv_wine")
    for v in (28.9, 30.9):
        I.entry(lobby, front(30.29, v, 1.9, 2.35, 0.0, 270.0), leaves=2, style="glass", frame="aluminium")
    I.opening(lobby, east, at=38.0, w=3.2, h=2.8, frame="sv_maple"), I.opening(lobby, west, at=39.4, w=2.6, h=2.8, frame="sv_maple")
    I.sign(lobby, "back", 39.4, 2.97, 2.2, 0.17, "WEST TOWER", board=None), I.sign(lobby, "front", 38.0, 2.97, 2.2, 0.17, "EAST TOWER", board=None)

    # ---- the ways on: market, letter boxes
    entry = I.room("market entry", 0, rect=(30.45, 15.75, 33.3, 17.25), h=3.0, floor_mat="sv_tile_market", ceil_mat="ceiling_white", wall_mat="sv_cream", skirting="sv_maple", lamps="always", windows=False)
    I.door(lobby, entry, at=32.2, w=1.8, h=2.4, leaves=2, into=entry, **GLASS)
    mail = I.room("mail room", 0, rect=(41.45, 9.2, 48.1, 17.78), h=3.0, floor_mat="sv_carpet_grey", ceil_mat="ceiling_grid", wall_mat="sv_cream", skirting="sv_maple", lamps="always", windows=False)
    I.opening(lobby, mail, at=44.9, w=2.2, h=2.5, frame="sv_maple")
    meet = I.room("common room", 0, rect=(41.45, 0.4, 48.1, 9.05), h=3.3, floor_mat="sv_carpet_grey", ceil_mat="ceiling_grid", dado=("#B7A48A/plaster", 2.0), **WALLS)
    I.door(east, meet, at=8.25, w=1.0, into=meet, style="half", glazed=0.6, **MAPLE)
    tv = I.room("lounge", 0, rect=(30.5, 0.4, 41.33, 7.33), h=3.3, floor_mat="sv_carpet_grey", ceil_mat="ceiling_grid", dado=("#B7A48A/plaster", 2.0), **WALLS)
    I.door(east, tv, at=36.2, w=1.8, h=2.3, leaves=2, into=tv, **GLASS)
    furnish_lobby(I, lobby)
    market(H, entry, lobby)
    letters(I, mail)
    meeting(I, meet, windows="front")
    lounge(I, tv)
    I.put(entry, "sv_plant_low", 30.9, 16.0, tint="#26282B"), downs(I, entry, (31.9,), (16.5,))


def furnish_lobby(I, r):
    m = I.mesh(r)
    # the floor: the runner from the market side to the lifts, two dark lines beside it, carpets under the seats
    outline(I, r, "sv_inlay", 36.55, 18.3, 41.75, 41.7), outline(I, r, "sv_inlay", 36.75, 18.5, 41.55, 41.5)
    for v in (24.9, 34.95):
        for d in (0.0, 0.2):
            field(I, r, "sv_inlay", 31.0, v + d, 46.2, v + d + 0.05, y=0.003)
    field(I, r, "sv_wine", 38.1, 17.95, 39.9, 42.05, y=0.012)
    for u in (38.1, 39.86):
        field(I, r, "sv_inlay", u, 17.95, u + 0.04, 42.05, y=0.014)
    field(I, r, "sv_wine", 30.8, 27.9, 33.4, 31.9, y=0.012)
    carpets = ((31.0, 18.2, 34.7, 24.3), (31.0, 35.9, 34.7, 41.8), (43.9, 18.2, 48.0, 24.3), (46.75, 39.1, 48.15, 41.9))
    for q in carpets:                                        # (grey today, wine-red in the older photographs)
        field(I, r, "sv_plaid", *q, y=0.010), outline(I, r, "sv_inlay", q[0] - 0.12, q[1] - 0.12, q[2] + 0.12, q[3] + 0.12, 0.05)
    # the ceiling: beams over the columns, coffered fields between them
    coffers(I, r, ((30.78, 31.5), (35.0, 36.2), (42.4, 43.6), (47.5, 48.24)), ((17.91, 18.5), (24.7, 25.5), (29.5, 30.3), (34.5, 35.3), (41.5, 42.09)))
    for u in ROWS:
        for v in BAYS:
            I.put(r, "sv_column", u, v)
    downs(I, r, (37.4, 39.3, 41.2), (20.1, 22.7, 27.5, 32.4, 36.9, 39.9))
    downs(I, r, (33.2,), (26.6, 28.3, 31.6, 33.4)), downs(I, r, (45.4,), (27.5, 28.9, 32.3, 36.9))
    downs(I, r, (35.6, 43.0), (20.2, 25.1, 29.9, 34.9, 39.6), drop=0.24)
    for u, v in ((33.2, 21.5), (33.2, 38.6), (45.6, 21.5), (45.0, 39.7)):
        I.ceil_put(r, "sv_bowl", u, v)
    for v in (18.55, 22.9, 27.2, 32.5, 36.9, 41.2):
        I.wall_put(r, "sv_sconce", "left", v)
    for v in (18.3, 22.7, 27.4, 32.4, 37.3, 41.7):
        I.wall_put(r, "sv_sconce", "right", v)
    # the seats: under the south windows on either side of the doors, under the north windows by the market
    group(I, r, 32.65, 20.5, 90), I.put(r, "sv_armchair", 34.2, 19.8, 270, tint=GREY), I.put(r, "sv_armchair", 34.2, 21.2, 270, tint=GREY)
    group(I, r, 32.65, 39.3, 90), I.put(r, "sv_armchair", 34.2, 38.6, 270, tint=GREY), I.put(r, "sv_armchair", 34.2, 40.0, 270, tint=GREY)
    group(I, r, 46.45, 20.5, 270), I.put(r, "sv_armchair", 44.8, 21.2, 90, tint=GREY), I.put(r, "sv_armchair", 44.8, 19.8, 90, tint=GREY)
    # the desk in the corner by the way to the west tower, a panelled wall behind it, the window on its right; a board and a screen beside it
    I.put(r, "sv_counter_lobby", 44.95, 40.2, 0, tint=WOOD)
    for u in (44.2, 45.5):
        I.put(r, "auto_chair", u, 41.25, 0, tint="#3A3C3E")
    I.put(r, "auto_bin", 46.9, 41.7, tint="#3A3C3E")
    I.put(r, "easel", 42.7, 41.1, 0)
    with I.frame(r, 41.75, 40.95, 0) as t:                   # a screen on a black stand
        t.box("plastic_black", -0.4, 0, -0.28, 0.4, 0.04, 0.28), t.box("plastic_black", -0.12, 0.04, -0.03, -0.06, 1.2, 0.03), t.box("plastic_black", 0.06, 0.04, -0.03, 0.12, 1.2, 0.03)
        t.box("plastic_black", -0.58, 1.0, 0.03, 0.58, 1.7, 0.08), t.box("screen", -0.55, 1.03, 0.08, 0.55, 1.67, 0.082, "-z")
    I.solid(r, (41.35, 40.67, 42.15, 41.25), 0, 1.7)
    group(I, r, 32.65, 34.1, 90, plant=False)
    # plants in black pots
    for u, v in ((36.5, 22.7), (36.5, 27.6), (42.0, 22.7), (42.0, 37.3), (43.0, 28.45), (43.0, 31.65), (36.55, 38.0)):
        I.put(r, "sv_plant_low", u, v, tint="#26282B")
    for u, v in ((31.35, 23.6), (31.35, 36.6), (47.5, 23.7), (47.6, 28.0), (31.35, 41.5)):
        I.put(r, "sv_dracaena", u, v, 40, tint="#26282B")
    for wall, us in (("back", (31.9, 33.6, 35.6)), ("front", (34.6,)), ("back", (44.9,))):
        for k, u in enumerate(us):
            I.wall_put(r, ("picture_abstract", "picture_landscape")[k % 2], wall, u, tint=FRAME)
    I.wall_put(r, "auto_exting", "left", 33.0), I.wall_put(r, "auto_clock", "back", 46.3, y=0.3)
    # the head of the stair, opposite the doors: carpet between two rails of glass, flowers before the window
    field(I, r, "sv_checker", 43.6, 28.65, 48.2, 31.43, y=0.012), field(I, r, "steel", 43.55, 28.65, 43.6, 31.43, y=0.016)
    I.put(r, "sv_flower_bed", 47.98, 30.03, 270)
    m = I.mesh(r)
    for q, b in (((43.6, 28.6), (48.18, 28.6)), ((43.6, 31.5), (45.9, 31.5))):
        I._rail(m, q, b, r.y, r.y, "stuvi"), I.solid(r, (q[0], q[1] - 0.04, b[0], q[1] + 0.04), 0, 1.05)


# ---- the market -------------------------------------------------------------------------------------------------------------

def market(H, entry, lobby):
    from .stuvi import front
    I, h = H.I, 3.45
    r = I.room("market", 0, poly=[(0.42, 4.62), (30.3, 4.62), (30.3, 17.27), (5.16, 17.27), (5.12, 13.95), (0.42, 14.62)], h=h, floor_mat="sv_tile_market", ceil_mat="sv_grid_grey",
               wall_mat="sv_cream", skirting="trim_grey", lamps="always", window_trim="trim_white", walls={"front": "sv_yellow", "left": "paint_white"})
    I.entry(r, front(27.5, 17.72, 1.9, 2.4, 0.0, 180.0), leaves=2, style="glass", frame="aluminium")
    I.opening(r, entry, at=16.5, w=1.4, h=2.6, frame="sv_maple")
    kitchen = I.room("market kitchen", 0, rect=(20.0, 0.4, 30.3, 4.5), h=3.0, floor_mat="tile_grey", wall_mat="tile_white", ceil_mat="ceiling_grid", skirting="tile_grey", lamps="always")
    store = I.room("market store", 0, rect=(5.15, 0.4, 19.88, 4.5), h=3.0, floor_mat="concrete", wall_mat="paint_white", ceil_mat="ceiling_grid", skirting="trim_grey", lamps="always")
    I.door(r, kitchen, at=22.6, w=0.95, into=kitchen, leaf="door_steel", style="vision", frame="trim_grey"), I.door(r, store, at=8.0, w=0.95, into=store, leaf="door_steel", style="flush", frame="trim_grey")
    m = I.mesh(r)

    # -- the coffee counter at the far end, under a white beam, before a wall of slate between two windows
    m.box("sv_white", 9.0, 2.62, 7.0, 9.35, h, 17.26, "+y+z"), m.box("sv_white", 9.0, 2.62, 4.63, 9.35, h, 7.0, "+y-z")
    with I.frame(r, 9.352, 12.6, 90) as t:
        I._letters(t, "COFFEE & DONUTS", 0, 3.03, 0, 4.4, 0.36, 0.0, mat="sv_orange")
    m.box("sv_slate", 0.425, 0, 7.45, 0.47, h, 10.95, "-x+y")
    with I.frame(r, 0.472, 9.2, 90) as t:
        I._letters(t, "HOT & ICED", 0, 2.72, 0, 2.3, 0.26, 0.0, mat="sv_white")
        for i in range(8):
            for j in range(4):
                if (i * 3 + j) % 5:
                    x, y = -1.5 + 0.38 * i, 1.12 + 0.33 * j
                    t.box(("#F1EBDD", "#D9642E", "#E9B7A0", "#F1EBDD")[(i + j) % 4], x, y, 0, x + 0.3, y + 0.24, 0.008, "-z")
    # the counter runs toward the aisle's end; one stands on its right, the staff between it and the machines
    for k in range(4):
        I.put(r, "sv_donut_case" if k in (1, 2) else "sv_counter_grey", 3.6 + 1.2 * k, 10.2, 180)
    I.put(r, "auto_till", 7.3, 10.2, 180, y=0.99), I.put(r, "fw_cups", 3.6, 10.2, 180, y=0.99, loose=True)
    for k in range(4):
        I.put(r, "sv_counter_grey", 3.6 + 1.2 * k, 7.6, 180)
    for part, u in (("espresso_machine", 3.7), ("coffee_urn", 4.9), ("fw_syrups", 5.8), ("coffee_grinder", 6.4), ("coffee_urn", 7.2)):
        I.put(r, part, u, 7.6, 180, y=0.99, loose=True)
    I.ceil_put(r, "fw_menu_coffee", 4.7, 10.1, 180, drop=0.05), I.ceil_put(r, "fw_menu_donuts", 6.8, 10.1, 180, drop=0.05)
    I.put(r, "stanchion", 6.6, 12.5, 0), I.put(r, "stanchion", 4.6, 12.5, 0)
    I.put(r, "sv_counter_grey", 1.05, 12.9, 90), I.put(r, "fw_sauces", 1.05, 12.9, 90, y=0.99, loose=True)
    I.put(r, "auto_bins", 3.0, 13.6, 0)
    downs(I, r, (2.0, 4.6, 7.2), (6.2, 9.0, 11.8), part="troffer_square")

    # -- the block of pale tiles with the freezers, a column behind it
    I.item(r, (12.0, 6.6, 0, 14.9, 8.55, 2.72), "sv_tile_gloss"), I.item(r, (11.94, 6.54, 2.06, 14.96, 8.61, 2.36), "sv_navy", solid=False), I.item(r, (11.93, 6.53, 2.03, 14.97, 8.62, 2.06), "#8FB4C4", solid=False)
    for v in (6.97, 8.21):
        I.put(r, "sv_freezer", 14.92, v - 0.02, 90)
    I.put(r, "sv_freezer", 12.75, 8.57, 180), I.put(r, "sv_freezer", 14.0, 8.57, 180)
    with I.frame(r, 14.962, 7.58, 90) as t:
        I._letters(t, "FROZEN FOOD", 0, 2.21, 0, 1.5, 0.15, 0.0, mat="sv_white")
    with I.frame(r, 13.4, 8.612, 180) as t:
        I._letters(t, "ICE CREAM", 0, 2.21, 0, 1.2, 0.15, 0.0, mat="sv_white")
    I.put(r, "sv_column_market", 10.6, 9.4), I.put(r, "sv_column_market", 23.3, 9.4)

    # -- yellow soffit over the wall side, cream one over the windows
    m.box("sv_yellow", 9.35, 2.86, 5.6, 30.29, h, 6.05, "+y+x-x"), m.box("sv_soffit", 9.35, 3.05, 16.35, 30.29, h, 17.26, "+y+x-x+z")

    # -- shelves: black in the room and on the yellow wall, teal by the windows
    for v, us in ((13.9, (12.6, 13.8, 15.0, 16.2, 17.4, 18.6, 19.8)), (11.3, (16.2, 17.4, 18.6, 19.8, 21.0))):
        for u in us:
            I.put(r, "sv_gondola", u, v, 0 if v > 12 else 180, tint="#26272A")
    for u in (12.6, 13.8, 17.4, 18.6, 19.8, 21.0):
        I.wall_put(r, "sv_shelf_goods", "front", u, tint="#2E2F33")
    for u in (10.6, 15.6, 20.05):
        I.wall_put(r, "sv_shelf_goods", "back", u, tint="#2A7F78")
    for u in (13.3, 17.95, 22.2):                            # low racks under the windows
        for d in (-0.6, 0.6):
            I.put(r, "sv_rack_low", u + d, 16.95, 0, tint="#2A7F78")
    # the arch over the first teal shelf: a yellow band round a field of white tiles
    with I.frame(r, 10.6, 17.26, 0) as t:
        n, R0, R1 = 12, 0.78, 0.95
        P = lambda q, k: (q * math.cos(math.pi * k / n), 2.05 + q * math.sin(math.pi * k / n))
        for k in range(n):
            a, b, c, d = P(R0, k), P(R1, k), P(R1, k + 1), P(R0, k + 1)
            t.quad("sv_yellow", (*a, 0.06), (*b, 0.06), (*c, 0.06), (*d, 0.06)), t.quad("sv_yellow", (*b, 0.06), (*b, 0.0), (*c, 0.0), (*c, 0.06))
            t.tri("sv_tile_gloss", (0, 2.05, 0.03), (*a, 0.03), (*d, 0.03))
        for s in (-1, 1):
            t.box("sv_yellow", min(s * R0, s * R1), 0, 0, max(s * R0, s * R1), 2.05, 0.06, "-z")

    # -- what one eats at once: salads and sandwiches on the yellow side by the doors
    for k in range(3):
        I.put(r, "sv_counter_maple", 24.3 + 1.2 * k, 7.0, 180)
    I.put(r, "counter_salad", 28.85, 7.0, 180, tint="#C9904F")
    I.put(r, "fw_greens", 24.1, 7.0, 180, y=0.99, loose=True), I.put(r, "fw_boxes", 26.7, 6.95, 180, y=0.99, loose=True), I.put(r, "fw_sub", 25.5, 7.0, 180, y=0.99, loose=True)
    for u in (26.0, 28.0):
        I.ceil_put(r, "fw_menu_subs" if u < 27 else "fw_menu_green", u, 6.6, 180, drop=0.1)
    for u in (25.2, 26.6, 28.0, 29.4):
        I.wall_put(r, "auto_sink" if u < 26 else "auto_fridges" if u < 28.5 else "shelf_wall", "front", u, y=1.3 if u > 29 else 0) if u != 28.0 else None

    # -- the pay desk, tables between the doors
    for v, part in ((10.15, "sv_counter_grey"), (11.35, "sv_counter_grey")):
        I.put(r, part, 23.35, v + 0.55, 90)
    I.put(r, "auto_till", 23.4, 11.2, 90, y=0.99)
    for u, v in ((25.4, 9.6), (27.3, 9.6), (29.1, 9.6), (25.6, 12.3), (29.1, 12.0), (25.3, 14.9), (29.3, 14.2)):
        I.put(r, "sv_table_cafe", u, v)
        for s in (-1, 1):
            I.put(r, "sv_chair_slat", u, v + 0.58 * s, 180 if s < 0 else 0)
    I.put(r, "auto_bins", 24.4, 16.75, 0), I.put(r, "sv_plant_low", 29.85, 12.95, tint="#26282B"), I.put(r, "auto_basket_wood", 24.6, 13.4)
    downs(I, r, (11.2, 14.0, 16.8, 19.6, 22.4, 25.2, 28.0), (12.5, 15.0))
    downs(I, r, (16.8, 19.6, 22.4, 25.2, 28.0), (7.9, 10.3)), downs(I, r, (10.4, 16.0), (7.6,))
    for u in (12.0, 14.6, 17.2, 19.8, 22.4, 26.5):
        I.ceil_put(r, "auto_track", u, 11.9 if u < 24 else 9.0, 0)
    I.wall_put(r, "auto_exting", "right", 13.6), I.wall_put(r, "auto_clock", "right", 8.4)
    H.later.append((kitchen, F.back_kitchen))
    for u in (6.2, 7.6, 10.0, 11.4, 12.8, 14.2, 15.6, 17.0, 18.4):
        I.put(store, "shelf_stock", u, 0.72, 180) if not any(abs(u - w) < 1.75 for w in (7.6, 13.6, 19.0)) else I.put(store, "auto_boxes", u, 0.75, 180)
    I.put(store, "auto_handtruck", 11.0, 4.0), downs(I, store, (7.5, 12.5, 17.5), (2.4,), part="troffer")


# ---- rooms both levels have ----------------------------------------------------------------------------------------------------

def letters(I, r):
    """Where the post comes: walls of letter boxes, a table to open it on, two printers."""
    for v in (10.5, 12.95, 15.4):
        I.wall_put(r, "dw_letterboxes", "right", v, tint="#A9A69C")
    for v in (10.5, 12.95):
        I.wall_put(r, "dw_letterboxes", "left", v, tint="#A9A69C")
    I.put(r, "sv_table_work", 44.8, 12.6, 90), I.put(r, "parcels", 44.8, 12.4, 90, y=0.745, loose=True)
    for u in (43.0, 44.3):
        I.put(r, "auto_copier", u, 9.56, 180, tint="#D8D6CE")
    I.wall_put(r, "auto_pins", "front", 46.6), I.put(r, "auto_bins", 42.0, 16.0, 90)
    downs(I, r, (43.2, 46.4), (10.8, 13.6, 16.2), part="troffer_square")
    I.wall_put(r, "auto_exting", "left", 14.8)


def meeting(I, r, windows="front"):
    """Tables in a ring, chairs with round backs outside it, a screen."""
    u0, v0, u1, v1 = r.rect
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2 - 0.1
    n = max(2, int((v1 - v0 - 3.2) / 1.52))
    for s in (-1, 1):
        for k in range(n):
            v = cv + 1.52 * (k - (n - 1) / 2)
            I.put(r, "sv_table_train", cu + s * 1.35, v, 90)
            for d in (-0.38, 0.38):
                I.put(r, "sv_chair_oval", cu + s * 1.98, v + d, 270 if s > 0 else 90, tint=SAGE)
    for s in (-1, 1):
        v = cv + s * (1.52 * n / 2 + 0.31)
        I.put(r, "sv_table_train", cu, v, 0)
        for d in (-0.38, 0.38):
            I.put(r, "sv_chair_oval", cu + d, v + s * 0.62, 0 if s > 0 else 180, tint=SAGE)
    I.wall_put(r, "whiteboard", "back", cu + (0.6 if u1 - u0 > 6 else 0)), I.wall_put(r, "auto_tv", "right", cv)
    downs(I, r, [u0 + (u1 - u0) * (k + 0.5) / 3 for k in range(3)], [v0 + (v1 - v0) * (k + 0.5) / 3 for k in range(3)], part="troffer_square")
    I.put(r, "auto_bin", u0 + 0.3, v0 + 0.3, tint="#3A3C3E")


def small_meeting(I, r):
    u0, v0, u1, v1 = r.rect
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    for k in (-1, 0, 1):
        I.put(r, "sv_table_train", cu - 0.3, cv + 1.52 * k, 90), I.put(r, "sv_table_train", cu + 0.3, cv + 1.52 * k, 90)
        for s in (-1, 1):
            for d in (-0.38, 0.38):
                I.put(r, "sv_chair_oval", cu + s * 0.93, cv + 1.52 * k + d, 270 if s > 0 else 90, tint=SAGE)
    I.wall_put(r, "whiteboard", "left", cv), I.wall_put(r, "auto_tv", "right", cv)
    downs(I, r, (cu,), [v0 + (v1 - v0) * (k + 0.5) / 3 for k in range(3)], part="troffer")


def lounge(I, r):
    """Sofas before a screen, tables by the windows."""
    u0, v0, u1, v1 = r.rect
    y = (v0 + v1) / 2
    I.wall_put(r, "auto_tv", "left", y)
    for v in (y - 1.1, y + 1.1):
        I.put(r, "sv_sofa_three", u0 + 3.4, v, 270, tint=DARK)
    I.put(r, "sv_table_low", u0 + 2.0, y, 90)
    for v in (y - 2.6, y + 2.6):
        I.put(r, "sv_armchair", u0 + 2.2, v, 180 if v < y else 0, tint=GREY)
    for u in (u0 + 6.0, u0 + 8.8):
        work_table(I, r, u, v0 + 1.6), work_table(I, r, u, v1 - 2.3)
    for u, v in ((u0 + 0.6, v0 + 0.6), (u1 - 0.6, v0 + 0.6)):
        I.put(r, "sv_dracaena", u, v, 40, tint="#26282B")
    downs(I, r, [u0 + (u1 - u0) * (k + 0.5) / 4 for k in range(4)], [v0 + (v1 - v0) * (k + 0.5) / 3 for k in range(3)])
    I.wall_put(r, "auto_pins", "right", v0 + 2.6), I.wall_put(r, "picture_landscape", "back", u1 - 2.6, tint=FRAME), I.wall_put(r, "auto_exting", "right", v1 - 1.2)


# ---- the lower level ----------------------------------------------------------------------------------------------------------

def lower(H):
    I, k = H.I, -1
    from .stuvi import GLASS, MAPLE
    east, west = H.core_east(k), H.core_west(k)
    lobby = H.lobby_low = I.room("lower lobby", k, rect=(34.95, 17.9, 48.25, 42.1), floor_mat="sv_checker", ceil_mat="sv_coffer", **WALLS)
    look = shutters(0.45)
    for w in H.b.windows:
        if -4.2 < w.y0 < -3.5 and 17.9 < w.v < 42:
            I.window(w.i, draw=look)
    I.opening(lobby, east, at=38.0, w=3.2, h=2.8, frame="sv_maple"), I.opening(lobby, west, at=40.04, w=3.4, h=2.8, frame="sv_maple")
    # the door to the north court, under the head of the stair
    I.entry(lobby, front_low(48.99, 30.02, 90.0), leaves=1, style="flush", leaf="door_steel", frame="aluminium")
    look2 = dict(floor_mat="sv_carpet_grey", ceil_mat="ceiling_grid", **WALLS)
    # study rooms behind glass along the south side
    vs = (17.9, 23.9, 29.95, 36.0, 42.1)
    doors = (1.0, 0.95, 1.0, 5.2)
    for i, (a, z) in enumerate(zip(vs, vs[1:])):
        a, z = a + (0.06 if i else 0), z - (0.06 if i < 3 else 0)
        q = I.room(f"study room {i + 1}", k, rect=(30.8, a, 34.83, z), h=3.0, windows=False, **look2)
        I.door(lobby, q, at=a + doors[i], w=0.95, h=2.3, into=q, **GLASS)
        screen(I, lobby, q, a + (3.75 if i < 3 else 2.35), 3.4, 2.38)
        study(I, q, i)
    # the laundry, through the west wall
    wash = I.room("laundry", k, poly=[(24.45, 45.45), (30.75, 45.45), (30.75, 42.4), (37.86, 42.4), (37.86, 50.36), (24.45, 50.36)], h=3.0, floor_mat="sv_laundry_tile", ceil_mat="ceiling_grid", wall_mat="paint_white", skirting="trim_grey", lamps="always", windows=False)
    I.door(lobby, wash, at=36.4, w=1.8, h=2.35, leaves=2, into=wash, **GLASS)
    office = I.room("residence hall office", k, rect=(47.05, 42.85, 54.3, 50.36), h=3.0, **look2)
    I.door(west, office, at=49.2, w=1.8, h=2.3, leaves=2, into=office, **GLASS)
    porch = I.room("north entry", k, rect=(54.44, 42.85, 57.2, 50.36), h=3.0, floor_mat="mat_dark", ceil_mat="ceiling_grid", **WALLS)
    I.door(west, porch, at=55.8, w=1.6, h=2.3, leaves=2, into=porch, **GLASS)
    I.entry(porch, front_low(55.62, 42.08, 0.0, y=-4.6), leaves=1, style="flush", leaf="door_steel", frame="aluminium")
    small = I.room("small meeting room 1", k, rect=(57.34, 42.85, 63.9, 50.36), h=3.0, **look2)
    I.door(west, small, at=58.4, w=0.95, into=small, style="half", glazed=0.6, **MAPLE)
    quiet = I.room("study room", k, rect=(30.75, 52.24, 41.9, 59.15), h=3.2, **look2)
    I.door(west, quiet, at=38.2, w=1.8, h=2.3, leaves=2, into=quiet, **GLASS)
    games = I.room("students' lounge", k, rect=(42.02, 52.24, 51.9, 59.15), h=3.2, floor_mat="sv_checker", ceil_mat="ceiling_grid", **WALLS)
    I.door(west, games, at=43.6, w=1.8, h=2.3, leaves=2, into=games, **GLASS)
    music = I.room("practice", k, rect=(52.02, 52.24, 57.0, 59.15), h=3.0, **look2)
    I.door(west, music, at=53.2, w=0.95, into=music, style="half", glazed=0.6, **MAPLE)
    bikes = I.room("bicycle room", k, rect=(57.12, 52.24, 67.4, 59.1), h=3.0, floor_mat="concrete", wall_mat="block_white", ceil_mat="ceiling_white", skirting="trim_grey", lamps="always")
    I.door(west, bikes, at=60.0, w=1.3, into=bikes, leaf="door_steel", style="vision", frame="trim_grey")
    # under the market's side
    snack = I.room("break room", k, rect=(41.45, 9.2, 48.1, 17.78), h=3.0, floor_mat="sv_laundry_tile", ceil_mat="ceiling_grid", wall_mat="sv_cream", skirting="sv_maple", lamps="always", windows=False)
    I.opening(lobby, snack, at=44.9, w=2.2, h=2.5, frame="sv_maple")
    meet = I.room("meeting room", k, rect=(41.45, 0.4, 48.1, 9.05), h=3.2, floor_mat="sv_carpet_brown", ceil_mat="ceiling_grid", dado=("sv_panel", 1.0), **WALLS)
    I.door(east, meet, at=8.25, w=1.0, into=meet, style="half", glazed=0.6, **MAPLE)
    two = [I.room(f"small meeting room {i + 2}", k, rect=q, h=3.0, **look2) for i, q in enumerate(((30.5, 0.4, 36.0, 7.33), (36.12, 0.4, 41.33, 7.33)))]
    for q, u in zip(two, (34.6, 37.6)):
        I.door(east, q, at=u, w=0.95, into=q, style="half", glazed=0.6, **MAPLE)
        small_meeting(I, q)
    H.shut(west, "right", 51.3, leaf="door_steel", frame="trim_grey"), H.shut(west, "front", 64.4, leaf="door_steel", frame="trim_grey"), H.shut(east, "left", 8.25, leaf="door_steel", frame="trim_grey")
    lower_lobby(I, lobby)
    laundry(I, wash)
    hall_office(I, office)
    small_meeting(I, small)
    meeting(I, meet)
    long_study(I, quiet)
    games_room(I, games)
    practice(I, music)
    bicycles(I, bikes)
    snacks(I, snack)
    downs(I, porch, (55.8,), (44.6, 47.0, 49.2)), I.put(porch, "auto_bench", 54.85, 48.2, 90), I.wall_put(porch, "auto_pins", "right", 47.0), I.put(porch, "auto_mat", 55.7, 44.4)


def front_low(u, v, facing, y=-4.55):
    return _facade.Door(-1, u, v, 0.95, 2.1, y, facing, "#8D9296", False, "made", 0.0, 0.0)


def lower_lobby(I, r):
    coffers(I, r, ((34.96, 36.2), (42.4, 43.6), (47.5, 48.24)), ((17.91, 18.5), (24.7, 25.5), (29.5, 30.3), (34.5, 35.3), (41.5, 42.09)))
    for u in ROWS:
        for v in BAYS:
            I.put(r, "sv_column", u + (0.02 if u < 40 else 0), v)
    field(I, r, "sv_carpet_grey", 44.6, 17.95, 48.2, 28.4, y=0.006)
    group(I, r, 46.35, 20.4, 270), group(I, r, 46.35, 25.2, 270)
    group(I, r, 40.4, 21.2, 0, plant=False), group(I, r, 38.4, 28.6, 90, plant=False)
    # tables with chairs at the west end
    for u, v in ((44.6, 32.4), (44.6, 35.2), (40.6, 33.6)):
        work_table(I, r, u, v, 0, "sv_chair_slat", None)
    work_table(I, r, 40.6, 36.6, 0, "sv_chair_slat", None)
    for u, v in ((36.5, 23.0), (42.0, 27.5), (36.5, 32.6), (42.0, 37.2)):
        I.put(r, "sv_plant_low", u, v, tint="#26282B")
    for u, v in ((47.6, 22.9), (47.6, 18.4), (45.7, 28.5)):
        I.put(r, "sv_dracaena", u, v, 40, tint="#26282B")
    downs(I, r, (37.6, 39.3, 41.0), (20.1, 22.7, 27.5, 32.4, 36.9, 39.9)), downs(I, r, (45.4,), (20.2, 22.7, 27.5, 32.3, 36.9, 39.9))
    downs(I, r, (35.6, 43.0), (20.2, 25.1, 29.9, 34.9, 39.6), drop=0.24)
    for v in (18.3, 22.7, 27.5, 41.7):
        I.wall_put(r, "sv_sconce", "right", v)
    I.wall_put(r, "picture_landscape", "back", 43.6, tint=FRAME), I.wall_put(r, "picture_abstract", "back", 45.2, tint=FRAME)
    I.wall_put(r, "exit_wall", "right", 30.0, y=0.05), I.wall_put(r, "auto_exting", "right", 28.6)


def study(I, r, i):
    """A table for six or two for four, a white board, carpet."""
    u0, v0, u1, v1 = r.rect
    cu, cv = (u0 + u1) / 2 - 0.35, (v0 + v1) / 2 + 0.3
    if i % 2 == 0:
        for k in (-1, 1):
            work_table(I, r, cu, cv + 1.32 * k, 90)
    else:
        I.put(r, "table_conference", cu, cv, 90, tint="#C9904F")
        for s in (-1, 1):
            for d in (-1.0, 0.0, 1.0):
                I.put(r, "sv_chair_oval", cu + 0.95 * s, cv + d, 270 if s > 0 else 90, tint=SAGE)
    I.wall_put(r, "whiteboard", "left", cv), I.wall_put(r, "auto_clock", "front", cu)
    downs(I, r, (cu + 0.2,), (v0 + 1.5, v1 - 1.5), part="troffer")
    I.wall_put(r, "auto_tv" if i % 2 else "auto_print", "back", cu, tint=None if i % 2 else "#5D7480", tint2=None if i % 2 else "#E3DBC9")


def laundry(I, r):
    """Front loaders in one long row along the west wall, dryers in towers opposite, tables to fold on."""
    for k in range(14):
        I.wall_put(r, "sv_washer", "back", 25.1 + 0.70 * k)
    for k in range(6):
        I.wall_put(r, "sv_dryers", "front", 25.1 + 0.78 * k, tint="#F1F0EB")
    for k in range(4):
        I.wall_put(r, "sv_dryers", "left", 43.0 + 0.78 * k - (0.0 if k < 3 else 0), tint="#F1F0EB") if k < 3 else None
    for u in (27.0, 30.6):
        I.put(r, "auto_table_bench", u, 47.75 - (0.05 if u < 28 else 0), 0, tint="#E8E4DA")
    I.put(r, "table_laundry", 34.6, 46.4, 90), I.put(r, "laundry_cart", 32.6, 47.0, 20), I.put(r, "laundry_basket", 30.4, 47.7, 0, y=0.9, loose=True)
    for v in (45.6, 46.3, 47.0):
        I.put(r, "auto_shell", 37.5, v, 270, tint="#8C3B34")
    I.wall_put(r, "vending_snacks", "right", 48.6)
    I.wall_put(r, "dw_poster_board", "front", 33.6), I.wall_put(r, "auto_clock", "right", 47.4)
    for i in range(44):                                      # grey tiles among the pale ones
        for j in range(26):
            if (i + j) % 2 == 0 and (i // 2 + j // 2) % 2 == 0:
                u, v = 24.45 + 0.305 * i, 42.4 + 0.306 * j
                if v > 45.6 or u > 30.75:
                    field(I, r, "sv_laundry_grey", u, v, u + 0.305, v + 0.306, y=0.004)
    downs(I, r, (26.6, 29.6, 32.6, 35.6), (46.6, 49.0), part="troffer"), downs(I, r, (32.6, 35.6), (43.8,), part="troffer")


def hall_office(I, r):
    """A counter to ask at, two desks behind it, shelves with binders."""
    u0, v0, u1, v1 = r.rect
    I.put(r, "auto_reception", 49.6, 47.2, 180, tint="#C9904F")
    for u, v in ((48.0, 44.0), (51.5, 44.6)):
        I.put(r, "auto_desk", u + 0.2, v, 180, tint="#C9904F"), I.put(r, "auto_chair", u + 0.2, v + 0.72, 0, tint="#3A3C3E")
    I.wall_put(r, "auto_binders", "left", 46.0, tint="#C9904F"), I.wall_put(r, "auto_files", "right", 44.2, tint="#A9A69C"), I.wall_put(r, "auto_cupboard", "right", 45.7, tint="#C9904F")
    for v in (47.6, 48.6):
        I.put(r, "sv_armchair", 53.8, v, 270, tint=GREY)
    I.wall_put(r, "auto_pins", "left", 48.6), I.put(r, "sv_dracaena", 53.7, 49.8, 40, tint="#26282B")
    downs(I, r, (48.6, 52.2), (44.2, 46.6, 49.0), part="troffer_square")
    I.sign(r, "left", 48.6, 2.3, 1.7, 0.2, "OFFICE", board=None)


def long_study(I, r):
    """Long tables, single desks along the inner wall, easy chairs in the corner."""
    for u in (33.4, 36.6, 39.8):
        I.put(r, "table_conference", u, 56.0, 90, tint="#C9904F")
        for s in (-1, 1):
            for d in (-1.0, 0.0, 1.0):
                I.put(r, "sv_chair_oval", u + 0.92 * s, 56.0 + d, 270 if s > 0 else 90, tint=SAGE)
    for u in (31.4, 32.45, 33.5, 34.55):
        I.put(r, "dw_carrel_desk", u, 52.64, 180, tint="#C9904F", tint2="#E8E4DA"), I.put(r, "auto_chair", u, 53.42, 0, tint="#3A3C3E", loose=True)
    I.wall_put(r, "auto_books", "left", 57.6, tint="#C9904F"), I.wall_put(r, "auto_board", "left", 55.4), I.wall_put(r, "auto_clock", "right", 55.6)
    I.wall_put(r, "auto_print", "right", 57.4, tint="#5D7480", tint2="#E3DBC9"), I.put(r, "sv_plant_low", 41.4, 52.8, tint="#26282B")
    downs(I, r, (32.6, 36.4, 40.0), (53.6, 57.2), part="troffer")


def games_room(I, r):
    I.put(r, "dw_pool", 45.0, 56.6, 0, tint="#2F6B4F", tint2="#7A4A2C"), I.put(r, "dw_foosball", 48.6, 56.9, 90, tint="#2F3F5C")
    I.wall_put(r, "auto_tv", "right", 54.6)
    I.put(r, "sv_sofa_three", 49.0, 54.6, 90, tint=DARK), I.put(r, "sv_table_low", 50.3, 54.6, 90), I.put(r, "sv_armchair", 50.4, 53.2, 180, tint=GREY)
    I.wall_put(r, "auto_vending", "front", 46.6, tint="#5D7480"), I.wall_put(r, "auto_vending", "front", 47.8, tint="#8C3B34")
    I.wall_put(r, "picture_landscape", "left", 55.0, tint=FRAME), I.wall_put(r, "auto_pins", "left", 57.4), I.put(r, "sv_dracaena", 51.3, 58.5, 40, tint="#26282B")
    downs(I, r, (43.6, 46.0, 48.4, 50.6), (53.6, 56.0, 58.2))


def practice(I, r):
    """A piano, music stands, chairs along the wall."""
    I.wall_put(r, "auto_piano", "left", 55.8, tint="#2A2220"), I.put(r, "piano_bench", 53.05, 55.8, 270, tint="#2A2220")
    for v in (54.6, 56.4):
        I.put(r, "music_stand", 55.3, v, 90), I.put(r, "auto_shell", 54.7, v, 90, tint="#3A3C3E")
    for v in (54.6, 57.3):
        I.wall_put(r, "auto_baffle", "right", v, tint="#8C8474")
    for u in (54.4, 55.1, 55.8):
        I.put(r, "auto_shell", u, 58.75, 0, tint="#8C3B34")
    I.wall_put(r, "auto_print", "left", 57.6, tint="#8C3B34", tint2="#E3DBC9")
    downs(I, r, (53.4, 55.6), (53.6, 55.8, 58.0))


def bicycles(I, r):
    tints = ("#3E6A8C", "#A8322C", "#3A3C3E", "#4C7A58", "#C99A3B")
    for j, v in enumerate((54.3, 57.4)):
        for i in range(8):
            u = 59.2 + 0.98 * i
            if (i + 3 * j) % 5 == 4:
                I.put(r, "auto_bike_stand", u, v)
            else:
                I.put(r, "auto_bicycle", u, v, 90, tint=tints[(i + 2 * j) % 5]) if (i, j) != (0, 0) and (i, j) != (1, 0) else None
    I.wall_put(r, "dw_poster_board", "left", 55.6)
    downs(I, r, (59.0, 62.2, 65.4), (54.2, 57.4), part="troffer")


def snacks(I, r):
    for v, part in ((10.0, "vending_drinks"), (11.1, "vending_snacks"), (12.2, "auto_vending")):
        I.wall_put(r, part, "right", v, tint="#5D7480" if part == "auto_vending" else None)
    I.wall_put(r, "kitchenette", "front", 43.4), I.put(r, "auto_bins", 45.4, 9.5, 180)
    for u, v in ((43.4, 12.6), (43.4, 15.4), (46.2, 14.8)):
        I.put(r, "sv_table_round", u, v)
        for a in range(4):
            x, z = (0, 1, 0, -1)[a], (1, 0, -1, 0)[a]
            I.put(r, "sv_chair_slat", u + 0.76 * x, v + 0.76 * z, (0, 270, 180, 90)[a], loose=True)
    downs(I, r, (43.2, 46.4), (10.8, 13.6, 16.2), part="troffer_square"), I.wall_put(r, "auto_clock", "left", 12.6), I.wall_put(r, "auto_pins", "left", 14.6)


# ---- the room on top ------------------------------------------------------------------------------------------------------------

def top(H, k):
    """The 18th floor: one room round the block of the lifts, glass on all sides, round tables on the checkered carpet."""
    I = H.I
    s = dict(floor_mat="sv_carpet_brown", ceil_mat="ceiling_white", wall_mat="sv_maple", skirting="sv_maple", lamps="always", windows=False)
    hall = H.west[k] = I.room("top lift hall", k, rect=(38.0, 43.0, 42.08, 50.3), h=2.8, **s)
    r = I.room("great hall", k, poly=[(25.25, 46.6), (30.65, 46.6), (30.65, 43.0), (37.86, 43.0), (37.86, 50.44), (47.9, 50.44), (47.9, 43.0), (73.6, 43.0), (73.6, 46.7), (76.3, 46.7), (76.3, 55.1), (73.6, 55.1), (73.6, 58.7), (30.65, 58.7), (30.65, 55.0), (25.25, 55.0)],
               floor_mat="sv_checker", ceil_mat="sv_coffer", wall_mat="sv_cream", skirting="trim_grey", lamps="always", window_trim="trim_white", walls={"front": "sv_cream"})
    H.stair_west(k, r)
    I.opening(hall, r, at=40.0, w=2.4, h=2.4, frame="sv_maple"), I.wall_put(hall, "lift_front", "right", 46.2)
    downs(I, hall, (40.0,), (45.0, 48.0)), I.wall_put(hall, "picture_landscape", "left", 46.0, tint=FRAME)
    m = I.mesh(r)
    m.box("sv_maple", 47.906, r.y, 43.02, 47.95, r.y + 3.1, 50.4, "-x-y")
    for u0, u1 in ((37.9, 38.78), (41.22, 44.9), (46.5, 47.9)):
        m.box("sv_maple", u0, r.y, 50.445, u1, r.y + 3.1, 50.49, "-z-y") if u1 - u0 > 0.5 else None
    for u in (33.0, 39.4, 45.8, 52.2, 58.6, 65.0, 71.4):
        I.put(r, "sv_column_top", u, 57.9)
        if u > 48 or u < 37:
            I.put(r, "sv_column_top", u, 43.8)
    n = 0
    for u in (50.6, 54.2, 57.8, 61.4, 65.0, 68.6):
        for v in (46.3, 50.6, 54.9):
            if (u, v) == (50.6, 46.3):
                continue
            I.put(r, "sv_table_feast", u, v)
            for a in range(0, 360, 60):
                x, z = math.cos(math.radians(a + 30)), math.sin(math.radians(a + 30))
                I.put(r, "sv_chair_oval", u + 1.22 * x, v + 1.22 * z, (a + 30 - 90) % 360, tint="#8A877A" if n % 3 else "#A39A7E")
                n += 1
    I.put(r, "lectern", 49.4, 48.6, 90)
    for v in (47.6, 49.0, 52.4, 53.8):                       # easy chairs before the glass
        I.put(r, "sv_armchair", 75.7, v, 270, tint=GREY)
    for v in (48.3, 53.1):
        I.put(r, "sv_table_side", 75.7, v, 90)
    for u, v in ((34.2, 47.0), (34.2, 53.6)):
        group(I, r, u, v, 0 if v < 50 else 180, plant=False)
    for v in (48.2, 50.8, 53.4):
        I.put(r, "sv_armchair", 25.85, v, 90, tint=GREY)
    for v in (49.5, 52.1):
        I.put(r, "sv_table_side", 25.85, v, 90)
    for u, v in ((29.4, 54.3), (31.4, 44.0), (72.9, 44.2), (72.9, 57.4), (48.0, 57.6)):
        I.put(r, "sv_dracaena", u, v, 40, tint="#26282B")
    for u in range(33, 73, 4):
        for v in (45.0, 48.2, 51.4, 54.6, 57.0):
            if v > 51 or u < 37 or u > 48:
                I.ceil_put(r, "auto_down", u + 0.6, v)
    downs(I, r, (28.0, 75.0), (48.6, 52.6))
