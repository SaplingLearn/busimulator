"""The fifth floor of questrom.py: offices all round, the dean's conference room over the avenue, the lounge of those who teach and
work here, a room full of desks for doctoral students, front rooms of the departments behind glass at the galleries.
Sources and what is estimated: refs/survey/questrom-upper-floors.md."""
from ._questrom_upper import S, SV, Floor, tables, CLOTH, NET

K, NUMBER = 4, 5
NORTH = "522F 522G 522H 524 526 528 530 532 534 536 538 540 546A 546B 546C 548A 548B 550 552 560".split()
NAMES = {"north": NORTH, "corner": "562", "west": "518G 518H 520A 520B 520C 522D 522E".split(), "south-west": "518F 518E 518D 518C 518B".split(),
         "south": "515G 515F 515E 514B".split(), "east": "502A 504 572 570 568 566 564".split()}


def shell(H):
    F = H.fifth = Floor(H, K, NUMBER, "qo_blue", "qo_blue_line", "qo_sea")
    F.common()
    F.open_ways()
    F.ring(NAMES)
    no, we, sw, so, ea = F.outer[:5]
    ng, sg, ni, si, cr = F["north gallery"], F["south gallery"], F["north passage"], F["south passage"], F["cross passage"]
    room, I = F.room, H.I
    # ---- the avenue's side east of the brick bays
    wait = F.cell("dean's hall", (46.28, S, 49.20, 7.12), use="lobby", floor="qo_blue", h=2.7)
    bay = F.cell("south bay", (67.97, 4.82, 80.74, 7.12), use="lounge", floor="qo_blue")
    H.join(so, wait, F.y, F.y + 2.69, mat="qu_panel"), H.join(so, bay, F.y, F.y + 2.74, mat="qu_panel")
    room("510E", (42.60, S, 46.16, 3.50), "s", None, "corner_desk"), room("510F", (42.60, 3.62, 46.16, SV), "s", so, "guest", at=-0.8)
    H.door(wait, F["room 510E"], 2.75, into=F["room 510E"], side=0)
    room("508D", (49.32, S, 59.49, SV), "s", so, "board", at=0.95, use="meeting room", floor="qo_navy", h=2.75, side=0.6)
    for lo, hi in ((60.0, 63.70), (64.05, 67.70), (68.15, 71.40), (77.0, 80.45)):
        F.front(lo, hi)
    room("506H", (59.61, S, 63.80, SV), "s", so, "deep", at=0.78), room("506G", (63.92, S, 67.85, SV), "s", so, "deep", at=0.78)
    room("506F", (67.97, S, 71.72, 4.70), "s", bay, "professor", at=0.78), room("504G", (71.84, S, 76.49, 4.70), "s", bay, "reader", at=0.78), room("504F", (76.61, S, 80.74, 4.70), "s", bay, "professor", at=0.78)
    room("504E", (80.86, S, 84.99, SV), "s", so, "deep", at=0.78), room("504D", (85.11, S, 88.65, SV), "s", so, "deep", at=0.78)
    room("502D", (88.77, 3.30, 92.36, SV), "s", so, "professor", at=0.78), room("502B", (92.48, 3.30, 97.90, SV), "s", so, "conference", at=-0.8, side=0)
    # ---- between the corridors: glass towards the galleries
    lo, hi = 30.42, 34.73
    room("522K", (11.22, lo, 15.40, hi), "n", ni, "huddle", glass=True), room("525", (19.10, lo, 23.20, hi), "n", ni, "guest", glass=True), room("527", (23.32, lo, 27.42, hi), "n", ni, "guest", glass=True)
    room("529", (27.54, lo, 31.68, hi), "n", ni, "mail", at=2.0, side=0), room("539", (35.20, lo, 39.40, hi), "n", ni, "professor", glass=True), room("541", (39.52, lo, 43.72, hi), "n", ni, "professor", glass=True)
    room("545", (45.70, lo, 49.86, hi), "n", ni, "huddle", glass=True)
    lo = 31.17
    room("546", (51.97, lo, 57.40, hi), "n", ng, "suite", glass=True), room("546E", (57.52, lo, 61.50, hi), "n", ng, "guest", glass=True), room("546D", (61.62, lo, 65.60, hi), "n", ng, "guest", glass=True)
    room("548", (65.72, lo, 71.00, hi), "n", ng, "suite", glass=True), room("551", (71.12, lo, 74.90, hi), "n", ng, "professor", glass=True), room("553", (75.02, lo, 79.20, hi), "n", ng, "huddle", glass=True)
    room("555", (82.60, 30.42, 86.60, hi), "n", ng, "professor"), room("557", (88.18, 30.42, 92.18, hi), "n", ng, "professor")
    lo, hi = 8.97, 13.38
    room("515", (26.00, lo, 31.20, hi), "s", si, "suite", glass=True), room("515A", (31.32, lo, 35.10, hi), "s", si, "guest", glass=True), room("515B", (35.22, lo, 39.00, hi), "s", si, "guest", glass=True)
    room("514A", (39.12, lo, 42.90, hi), "s", si, "professor", glass=True), room("510", (43.02, lo, 51.30, hi), "s", si, "dean", glass=True, floor="qo_navy")
    hi = 12.74
    room("508", (51.42, lo, 56.60, hi), "s", None, "suite", at=0.72), room("508B", (56.72, lo, 60.60, hi), "s", sg, "professor", glass=True), room("508C", (60.72, lo, 64.60, hi), "s", sg, "professor", glass=True)
    H.glass(F["room 508"], sg, 52.3, 56.5, F.y + 2.45, [(55.8, 0.95, 1, F["room 508"])], edge=0)
    room("506", (64.72, lo, 69.80, hi), "s", sg, "suite", glass=True), room("506D", (69.92, lo, 73.83, hi), "s", sg, "huddle", glass=True)
    hi = 13.38
    room("504A", (79.55, lo, 82.70, hi), "s", sg, "reader"), room("504B", (82.82, lo, 85.98, hi), "s", sg, "reader"), room("502E", (87.62, lo, 92.18, hi), "s", sg, "suite", glass=True)
    # ---- the middle of the house
    room("520E", (7.57, 23.35, 11.50, 28.50), "e", we, "small_table", at=1.2, use="meeting room"), room("520G", (7.57, 18.80, 13.95, 23.23), "e", we, "copy", at=1.2)
    room("518L", (12.72, 12.40, 17.85, 15.58), "n", sw, "guest", at=0.72), room("518K", (7.57, 12.40, 12.60, 15.58), "n", sw, "guest", at=0.72)
    room("521", (24.30, 15.65, 33.60, 28.50), "w", cr, "desks", at=6.42, use="open office", floor="qo_blue", h=2.75, side=0.6)
    room("509", (45.85, 18.95, 51.98, 28.50), "w", sg, "lounge", at=2.0, use="break room", floor="qu_floor", h=2.75, side=0)
    H.glass(F["room 509"], ng, 22.4, 28.2, F.y + 2.55, [(25.3, 1.7, 2, F["room 509"])], edge=1)
    room("571", (89.10, 15.65, 92.18, 19.50), "w", ea, "guest", at=0.72), room("589", (89.10, 19.62, 92.18, 23.50), "w", ea, "guest", at=0.72)
    F.shut(ea, "left", (24.8, 27.2), "WC"), F.shut(ng, "back", (81.0,)), F.shut(ni, "back", (9.6, 17.2)), F.shut(ni, "front", (43.9,)), F.shut(si, "back", (43.9,))


def build(H):
    F, I = H.fifth, H.I
    ng, sg, ni, si, cr, no, so = (F[n] for n in ("north gallery", "south gallery", "north passage", "south passage", "cross passage", "north corridor", "south corridor"))
    F._board, F._dean, F._lounge, F._desks, F._mail, F._copy, F._small_table, F._corner_desk = (lambda r, q, at, f=f: f(H, F, r, q, at) for f in (board, dean, lounge, desks, mail, copy, small_table, corner_desk))
    F.furnish()
    F.halls(sheets=((ni, "front", 26.0), (ni, "front", 38.4), (si, "back", 28.6), (si, "back", 38.6), (cr, "left", 19.2), (ng, H.side(ng, 79.7), 26.6)),
            pictures=((no, "front", 14.0, "picture_landscape"), (no, "front", 29.0, "picture_abstract"), (no, "front", 58.0, "picture_landscape"), (no, "front", 74.0, "picture_abstract"), (so, "back", 33.0, "picture_abstract"), (so, "back", 62.0, "picture_landscape"),
                      (F["west corridor"], "right", 21.0, "picture_abstract"), (F["west corridor"], "right", 24.9, "picture_landscape"), (F["east corridor"], "left", 22.4, "picture_abstract"), (F["west lift hall"], "left", 22.4, "picture_landscape"), (sg, "right", 18.4, "poster"), (F["small stair"], "back", 48.2, "picture_abstract")))
    F.washrooms()
    for r, wall, at, t in ((ng, "back", 54.7, "MARKETS & LAW"), (ng, "back", 68.4, "ORGANIZATIONS"), (si, "front", 28.6, "ACCOUNTING"), (si, "front", 47.2, "DEAN'S SUITE"), (sg, "front", 54.4, "FINANCE"), (sg, "front", 67.2, "MARKETING"), (sg, "front", 89.9, "OPERATIONS"), (sg, "left", 20.95, "LOUNGE")):
        F.word(r, wall, at, 2.60, t, 0.11, 3.0)
    # ---- the hall before the dean's conference room and the bay in the outer corridor
    r = F["dean's hall"]
    I.put(r, "qu_armchair", 46.85, 1.2, 90, tint="#4a5a6c"), I.put(r, "table_coffee", 48.55, 1.6, 90, tint="#7a3222")
    I.put(r, "qu_armchair", 48.55, 3.0, 0, tint="#4a5a6c"), I.put(r, "plant_floor", 48.75, 0.75, tint="#d8d2c0"), I.wall_put(r, "picture_landscape", "right", 4.6, y=0.05), I.ceil_put(r, "qu_panel_lamp", 47.75, 2.2), I.ceil_put(r, "qu_panel_lamp", 47.75, 5.4)
    H.strip(r, 0, 0.12, "qu_wood", 0.018)
    r = F["south bay"]
    I.put(r, "qu_sofa", 72.95, 5.32, 180, tint=CLOTH[0]), I.put(r, "table_coffee", 72.95, 6.2, 0, tint="#7a3222"), I.put(r, "qu_armchair", 68.7, 5.5, 200, tint=CLOTH[0])
    I.put(r, "qo_photocopier", 77.5, 5.25, 180)
    for u in (70.0, 74.3, 78.6):
        I.ceil_put(r, "qu_panel_lamp", u, 6.0, 90)
    H.strip(r, 0, 0.12, "qu_wood", 0.018)


def board(H, F, r, q, at):
    """The dean's conference room: sixteen seats round one long table, wood on the walls up to the rail, a screen at the end."""
    I, W, D = H.I, q.W, q.D
    H.strip(r, 0.12, 0.92, "qu_wood", 0.03), H.strip(r, 0.92, 0.98, "qu_dado", 0.045)
    F.table(r, q, "qo_table_16", 2.75, 0.80, W / 2 - 0.2, 3.3, True, 7)
    F.hang(r, q, "qo_wall_screen", "right", 3.3), F.hang(r, q, "qo_board", "left", 2.2), F.hang(r, q, "credenza", "door", W / 2 + 0.6, tint="#7a3222")
    F.on(r, q, "coffee_urn", W / 2 + 0.2, D - 0.26, 180, y=0.73), F.on(r, q, "glasses_row", W / 2 + 0.9, D - 0.26, 0, y=0.73)
    F.hang(r, q, "picture_landscape", "door", W - 1.5, y=0.1)
    for a in (W * 0.2, W * 0.5, W * 0.8):
        for d in (1.7, 4.9):
            F.lamp(r, q, a, d)


def dean(H, F, r, q, at):
    """Front room of the dean's suite, two desks for those who keep the calendar, chairs to wait."""
    W, D = q.W, q.D
    F._suite(r, q, at)
    F.stand(r, q, "qo_desk", 3.6, 1.45), F.stand(r, q, "qu_chair_net", 3.6, 0.76, -5, tint=NET), F.on(r, q, "qo_screens", 3.6, 1.48, 180)
    F.stand(r, q, "table_coffee", 2.1, 2.75, 0, tint="#7a3222"), F.stand(r, q, "plant_floor", W - 0.45, D - 1.0, tint="#d8d2c0"), F.hang(r, q, "magazine_rack", "win", 2.05, tint="#74301f")
    F.lamp(r, q, W * 0.5, D * 0.75)


def lounge(H, F, r, q, at):
    """The lounge: a kitchen along the wall, an island before it, sofas at the glass to the atrium, tables."""
    I = H.I
    rng = H.b.rng("lounge 5")
    I.wall_put(r, "qo_kitchen", "front", 48.2), I.wall_put(r, "fridge", "front", 50.2, tint="#b8bcc0")
    I.put(r, "microwave", 49.25, 19.22, 180, y=0.92, loose=True), I.put(r, "coffee_maker", 47.1, 19.2, 180, y=0.92, loose=True), I.put(r, "coffee_urn", 47.55, 19.2, 180, y=0.92, loose=True)
    I.put(r, "qo_island", 48.3, 21.15, 180), I.put(r, "fruit_bowl", 48.6, 21.1, 0, y=0.94, loose=True), I.put(r, "mug", 47.7, 21.2, 40, y=0.94, loose=True)
    for u in (47.6, 48.3, 49.0):
        I.put(r, "cds_stool", u, 21.95, 0, tint="#d8d2c0")
    tables(F, r, rng, ((47.2, 23.7, 4), (49.6, 24.0, 3)))
    I.put(r, "qu_sofa", 47.4, 28.0, 0, tint=CLOTH[2]), I.put(r, "qu_sofa", 49.4, 28.0, 0, tint=CLOTH[2]), I.put(r, "table_coffee", 48.4, 26.85, 0, tint="#7a3222"), I.put(r, "qu_armchair", 47.6, 25.75, 170, tint="#c98f34"), I.put(r, "qu_armchair", 49.2, 25.75, 190, tint="#c98f34")
    I.wall_put(r, "qo_pigeonholes", "left", 25.6), I.wall_put(r, "poster", "left", 22.6, y=0.1), I.put(r, "plant_floor", 51.5, 28.05, tint="#e6e4de"), I.put(r, "bin_recycling", 46.15, 20.6, 90)
    H.lamps(r, (47.2, 49.0, 50.8), (20.4, 22.9, 25.4, 27.7), 0.7)


def desks(H, F, r, q, at):
    """Twenty-four white desks in blocks of four with felt between them; lockers and a board along the wall."""
    I = H.I
    rng = H.b.rng("desks 5")
    for i, v in enumerate((17.25, 20.35, 23.75, 26.85)):
        for j, u in enumerate((26.6, 28.12, 29.64)):
            for s in (-1, 1):
                I.put(r, "qo_desk_light", u, v + 0.42 * s, 0 if s > 0 else 180)
                I.put(r, "qu_chair_net", u + 0.1, v + 1.05 * s, (0 if s > 0 else 180) + rng.uniform(-12, 12), tint=NET)
                k = (i * 5 + j * 3 + (s > 0)) % 5
                if k < 3:
                    I.put(r, "monitor", u, v + 0.24 * s, 180 if s > 0 else 0, y=0.74, loose=True)
                if k in (0, 3):
                    I.put(r, ("books_pile", "papers")[k // 3], u - 0.45, v + 0.42 * s, 20 * k, y=0.74, loose=True)
            I.put(r, "qo_screen_felt", u, v, 0, loose=True)
    I.wall_put(r, "qo_shelf_wide", "left", 18.0), I.wall_put(r, "qo_shelf_wide", "left", 19.7), I.wall_put(r, "qo_board", "left", 22.1), I.wall_put(r, "qo_shelf_wide", "left", 24.6), I.wall_put(r, "qo_files", "left", 26.2), I.wall_put(r, "qo_files", "left", 27.2)
    I.put(r, "qo_photocopier", 32.6, 28.05, 0), I.wall_put(r, "qu_sheets", "right", 25.6), I.wall_put(r, "clock_wall", "right", 23.6), I.put(r, "plant_floor", 33.1, 16.2, tint="#e6e4de")
    for v in (17.25, 20.35, 23.75, 26.85):
        for u in (26.6, 29.7, 32.3):
            I.ceil_put(r, "qu_panel_lamp", u, v, 90)


def mail(H, F, r, q, at):
    W, D = q.W, q.D
    F.hang(r, q, "qo_pigeonholes", "win", 1.25), F.hang(r, q, "qo_shelf_oak", "win", 3.1)
    F.stand(r, q, "qo_photocopier", W - 0.42, 1.75, -90), F.stand(r, q, "qo_desk_light", 0.45, 2.2, 90), F.on(r, q, "papers", 0.45, 2.0, 80), F.on(r, q, "box_carton_small", 0.42, 2.6, 80)
    F.hang(r, q, "poster", "right", 3.2), F.lamp(r, q, W / 2, 1.4), F.lamp(r, q, W / 2, 3.1)


def copy(H, F, r, q, at):
    """Paper, printers and a table to sort things on."""
    W, D = q.W, q.D
    for a in (0.7, 1.7):
        F.stand(r, q, "qo_photocopier", W - 0.42, 0.75 + a, -90)
    F.hang(r, q, "qo_pigeonholes", "win", 1.7), F.hang(r, q, "qo_files", "win", 3.4), F.hang(r, q, "qo_shelf_wide", "left", 1.5)
    F.stand(r, q, "qo_desk_light", 2.3, 2.6), F.on(r, q, "papers", 2.0, 2.6), F.on(r, q, "box_carton_small", 2.7, 2.6, 12)
    F.lamp(r, q, W / 2, D * 0.3), F.lamp(r, q, W / 2, D * 0.72)


def small_table(H, F, r, q, at):
    """Eight or ten seats along a narrow room."""
    F.table(r, q, "qo_table_10", 1.55, 0.62, q.W / 2 - 0.25, q.D / 2 - 0.35, True, 4)
    F.hang(r, q, "qo_wall_screen", "right", q.D / 2 - 0.35), F.hang(r, q, "qo_board", "win", q.W / 2)
    F.lamp(r, q, q.W * 0.3, q.D / 2), F.lamp(r, q, q.W * 0.7, q.D / 2)


def corner_desk(H, F, r, q, at):
    W = q.W
    F.stand(r, q, "qo_desk", W - 1.5, 1.35), F.stand(r, q, "qu_chair_net", W - 1.5, 0.68, 4, tint=NET), F.on(r, q, "qo_screens", W - 1.35, 1.38, 180)
    F.hang(r, q, "qo_shelf_wide", "right", 2.3), F.hang(r, q, "qo_shelf_low", "door", W - 1.6), F.hang(r, q, "picture_abstract", "door", W - 1.6, y=0.1), F.lamp(r, q, W / 2, 1.7)
