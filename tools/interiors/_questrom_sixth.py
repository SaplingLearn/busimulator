"""The sixth floor of questrom.py, right under the atrium's glass: the dean's office behind glass at the west gallery, the school's
computer people round a workshop in the middle of the house, two long conference rooms on either side of the atrium and two in the
eastern corners, and more offices of those who teach than on any other floor. Glass doors part the office corridors from the galleries.
Sources and what is estimated: refs/survey/questrom-upper-floors.md."""
import math

from ._questrom_upper import S, SV, Floor, CLOTH, NET
from ._questrom_fifth import copy, corner_desk, mail

K, NUMBER = 5, 6
NORTH = "643 643A 645 645A 647 647A 648B 649A 651 651A 653 653A 655 657 657A 659 661 661A 663 665".split()
NAMES = {"north": NORTH, "corner": "667", "west": "634A 635 637 637A 639 641 641A".split(), "south-west": "634 633A 633 631A 631".split(),
         "south": "627A 627 625 623".split(), "east": "602 601 675 673 671 669A 669".split()}
FRONT = (("621", 42.54, 46.22), ("619A", 46.22, 50.76), ("619", 50.76, 55.29), ("617A", 55.29, 59.55), ("617", 59.55, 63.86), ("615A", 63.86, 67.91), ("615B", 67.91, 71.78), ("614", 71.78, 76.55), ("613", 76.55, 80.80), ("611", 80.80, 85.05), ("609", 85.05, 88.71))


def shell(H):
    F = H.sixth = Floor(H, K, NUMBER, "qo_wine", "qo_wine_line", "qo_clay")
    F.common(south=(77.35, 79.43))
    F.open_ways(("north way west", "south way", "east south"))
    F.ring(NAMES)
    no, we, sw, so, ea = F.outer[:5]
    ng, sg, ni, si, cr = F["north gallery"], F["south gallery"], F["north passage"], F["south passage"], F["cross passage"]
    room, I = F.room, H.I
    # ---- the avenue's side: here the real house stands back 2.9 m; ours does not, and the rooms are so much deeper
    for lo, hi in ((60.0, 63.70), (64.05, 67.70), (68.15, 71.40), (77.0, 80.45)):
        F.front(lo, hi)
    for name, a, b in FRONT:
        room(name, (a + 0.06, S, b - 0.06, SV), "s", so, "deep", at=0.78)
    room("605", (88.77, 3.30, 92.36, SV), "s", so, "professor", at=0.78), room("603", (92.48, 3.30, 97.90, SV), "s", so, "conference", at=-0.8, side=0)
    # ---- between the corridors, north
    lo, hi = 30.42, 34.73
    room("642", (15.00, lo, 19.00, hi), "n", ni, "guest"), room("642A", (19.12, lo, 23.12, hi), "n", ni, "guest"), room("644", (23.24, lo, 27.24, hi), "n", ni, "guest"), room("644A", (27.54, lo, 31.68, hi), "n", ni, "mail", at=2.0, side=0)
    room("648", (35.20, lo, 39.20, hi), "n", ni, "reader"), room("650", (39.32, lo, 43.32, hi), "n", ni, "reader"), room("652", (45.86, lo, 49.86, hi), "n", ni, "reader")
    lo = 31.17
    room("656C", (51.97, lo, 55.90, hi), "n", ng, "guest", glass=True), room("656A", (56.02, lo, 60.70, hi), "n", ng, "suite", glass=True)
    room("658", (60.82, lo, 70.30, hi), "n", ng, "fourteen", at=0.8, glass=True, use="meeting room", floor="qo_navy", h=2.72)
    room("660", (70.42, lo, 74.80, hi), "n", ng, "professor", glass=True), room("662", (74.92, lo, 79.20, hi), "n", ng, "huddle", glass=True)
    room("664", (82.60, 30.42, 86.60, hi), "n", ng, "reader"), room("664A", (88.18, 30.42, 92.18, hi), "n", ng, "reader")
    # ---- and south
    lo, hi = 8.97, 13.38
    room("628", (26.00, lo, 29.60, hi), "s", si, "guest"), room("626", (29.72, lo, 33.32, hi), "s", si, "guest")
    room("620A", (36.00, lo, 39.80, hi), "s", si, "reader"), room("620", (39.92, lo, 43.72, hi), "s", si, "reader"), room("618", (45.60, lo, 51.30, hi), "s", si, "suite", glass=True)
    hi = 12.74
    room("616A", (51.42, lo, 55.60, hi), "s", None, "professor", at=0.72), room("616", (55.72, lo, 60.80, hi), "s", sg, "suite", glass=True)
    H.glass(F["room 616A"], sg, 52.3, 55.5, F.y + 2.45, [(54.88, 0.95, 1, F["room 616A"])], edge=0)
    room("615", (60.92, lo, 70.40, hi), "s", sg, "fourteen", at=0.8, glass=True, use="meeting room", floor="qo_navy", h=2.72)
    room("612", (70.52, lo, 73.86, hi), "s", sg, "guest", glass=True), room("610", (73.98, lo, 77.23, hi), "s", sg, "guest", glass=True)
    hi = 13.38
    room("608", (79.55, lo, 82.70, hi), "s", sg, "reader"), room("606", (82.82, lo, 85.98, hi), "s", sg, "reader"), room("604", (87.62, lo, 92.18, hi), "s", sg, "huddle")
    # ---- the middle of the house
    room("638", (7.57, 23.35, 13.95, 28.50), "e", we, "copy", at=1.2), room("636B", (7.57, 18.80, 13.95, 23.23), "e", we, "pair", at=1.2)
    room("632", (12.72, 12.40, 17.85, 15.58), "n", sw, "guest", at=0.72), room("632B", (7.57, 12.40, 12.60, 15.58), "n", sw, "guest", at=0.72)
    room("670", (89.10, 15.65, 92.18, 19.50), "w", ea, "guest", at=0.72), room("668", (89.10, 19.62, 92.18, 23.50), "w", ea, "guest", at=0.72)
    # the computer people: a workshop with a counter, small rooms behind glass on two of its sides
    mid = F.cell("room 630", [(24.30, 21.62), (27.42, 21.62), (27.42, 19.62), (33.60, 19.62), (33.60, 24.52), (24.30, 24.52)], use="open office", floor="vinyl_grey", h=2.75)
    H.glass(mid, cr, 19.8, 24.4, F.y + 2.5, [(22.0, 1.7, 2, mid)], edge=1)
    for name, rect, win, at in (("630D", (24.30, 24.64, 27.32, 28.50), "n", 26.62), ("630E", (27.44, 24.64, 30.46, 28.50), "n", 28.14), ("630F", (30.58, 24.64, 33.60, 28.50), "n", 31.28), ("630C", (24.30, 15.65, 27.30, 21.50), "s", 26.6), ("630B", (27.42, 15.65, 30.45, 19.50), "s", 29.75), ("630A", (30.57, 15.65, 33.60, 19.50), "s", 32.9)):
        r = room(name, rect, win, None, "technician", at=2.32 if name == "630D" else 0.70)
        H.glass(r, mid, rect[0] + 0.1, rect[2] - 0.1, F.y + 2.45, [(at, 0.9, 1, r)], edge=0)
    # the dean: a front room at the gallery, the office behind it
    fore = room("600", (45.85, 18.95, 51.98, 22.90), "w", sg, "fore", at=1.0, use="reception", floor="qo_navy", h=2.75, glass=True)
    own = room("600A", (45.85, 23.02, 51.98, 28.50), "w", None, "own", at=1.0, floor="qo_navy", h=2.75)
    H.glass(own, ng, 23.4, 28.2, F.y + 2.5, [], edge=1)
    H.door(fore, own, 48.0, into=own, side=0.6)
    F.shut(ea, "left", (24.8, 27.2), "WC"), F.shut(ng, "back", (81.0,)), F.shut(ni, "back", (9.6, 12.6)), F.shut(ni, "front", (43.9,)), F.shut(si, "back", (43.9,)), F.shut(si, "front", (34.6,))


def build(H):
    F, I = H.sixth, H.I
    ng, sg, ni, si, cr, no, so = (F[n] for n in ("north gallery", "south gallery", "north passage", "south passage", "cross passage", "north corridor", "south corridor"))
    F._fourteen, F._technician, F._fore, F._own, F._pair, F._mail, F._copy = (lambda r, q, at, f=f: f(H, F, r, q, at) for f in (fourteen, technician, fore, own, pair, mail, copy))
    # ---- the small stair down to the fifth floor
    I.stair(H.r["small stair 5"], H.r["small stair 6"], (46.0, 15.95, 50.0, 18.25), up="left", kind="dogleg", turn="right", mat="qu_plinth", side="qu_cream", rail="questrom")
    F.furnish()
    F.halls(sheets=((ni, "front", 26.0), (si, "back", 38.6), (ni, "front", 38.4), (ng, H.side(ng, 79.7), 26.6), (F["west lift hall"], "left", 22.4)),
            pictures=((no, "front", 12.0, "picture_abstract"), (no, "front", 26.0, "picture_landscape"), (no, "front", 45.0, "picture_abstract"), (no, "front", 66.0, "picture_landscape"), (no, "front", 84.0, "picture_abstract"), (so, "back", 31.0, "picture_landscape"), (so, "back", 52.0, "picture_abstract"),
                      (so, "back", 66.0, "picture_landscape"), (so, "back", 84.0, "picture_abstract"), (F["west corridor"], "right", 26.4, "picture_abstract"), (F["east corridor"], "left", 22.4, "picture_landscape"), (si, "back", 28.6, "picture_landscape"), (sg, "right", 18.4, "picture_portrait"), (F["small stair"], "back", 48.2, "picture_landscape")))
    F.washrooms()
    for r, wall, at, t in ((ng, "back", 58.4, "INFORMATION SYSTEMS"), (ng, "back", 65.6, "CONFERENCE ROOM"), (sg, "front", 65.6, "CONFERENCE ROOM"), (si, "front", 48.4, "STRATEGY"), (sg, "front", 58.2, "FACULTY OFFICE"), (cr, "left", 22.0, "COMPUTER HELP"), (sg, "left", 20.95, "DEAN")):
        F.word(r, wall, at, 2.60, t, 0.11, 3.0)
    r = F["room 630"]                                     # the workshop
    I.put(r, "qo_reception", 31.7, 21.0, 90), I.put(r, "qu_chair_net", 31.0, 20.7, 90, tint=NET), I.put(r, "qu_pc", 31.65, 20.7, 270, y=0.74, loose=True)
    I.put(r, "qo_desk_light", 28.4, 22.2, 0), I.put(r, "qu_pc", 28.2, 22.2, 180, y=0.74, loose=True), I.put(r, "laptop", 28.85, 22.2, 190, y=0.74, loose=True), I.put(r, "qu_chair_net", 28.4, 22.9, 8, tint=NET)
    I.put(r, "qo_desk_light", 24.72, 23.1, 270), I.put(r, "qu_pc", 24.72, 23.3, 90, y=0.74, loose=True), I.put(r, "laptop", 24.72, 22.65, 100, y=0.74, loose=True), I.put(r, "qu_chair_net", 25.42, 23.1, 262, tint=NET)
    I.put(r, "qo_rack", 28.3, 19.98, 180)
    I.put(r, "box_carton", 29.3, 19.9, 12), I.put(r, "box_carton", 29.3, 19.9, 30, y=0.28, loose=True), I.put(r, "box_carton", 29.8, 19.95, 80)
    for u, v in ((25.9, 23.0), (29.2, 22.2), (32.2, 22.2)):
        I.ceil_put(r, "qu_panel_lamp", u, v, 90)
    H.strip(r, 0, 0.12, "qu_wood", 0.018)


def fourteen(H, F, r, q, at):
    """Fourteen seats behind glass at the gallery."""
    W, D = q.W, q.D
    F.table(r, q, "qo_table_14", 2.35, 0.68, W / 2, 1.62, True, 6)
    F.hang(r, q, "qo_wall_screen", "right", 1.62), F.hang(r, q, "qo_board", "left", 1.5), F.hang(r, q, "picture_landscape", "win", W / 2 - 1.4, y=0.1), F.hang(r, q, "picture_landscape", "win", W / 2 + 1.4, y=0.1)
    F.stand(r, q, "plant_floor", W - 0.45, 0.45, tint="#d8d2c0")
    for a in (W * 0.2, W * 0.5, W * 0.8):
        F.lamp(r, q, a, 1.75)


def technician(H, F, r, q, at):
    W = q.W
    s = 1 if at < W / 2 else -1                           # the desk stands along the wall away from the door
    a = W - 0.42 if s > 0 else 0.42
    F.stand(r, q, "qo_desk_light", a, 1.10, 90 * s), F.on(r, q, "qo_screens", a + 0.1 * s, 1.10, -90 * s), F.stand(r, q, "qu_chair_net", a - 0.70 * s, 1.10, 84 * s, tint=NET)
    F.hang(r, q, "qo_shelf_oak", "win", 0.8 if s > 0 else W - 0.8), F.lamp(r, q, W / 2, q.D * 0.45)
    if q.D > 5:
        F.stand(r, q, "qo_rack", W - 0.35, 3.1, -90), F.stand(r, q, "qo_rack", W - 0.35, 4.4, -90)


def fore(H, F, r, q, at):
    """The dean's front room."""
    I = H.I
    I.put(r, "qo_reception", 47.9, 20.4, 90), I.put(r, "qu_chair_net", 47.2, 20.1, 90, tint=NET), I.put(r, "qo_screens", 47.85, 20.1, 270, y=0.74, loose=True)
    I.put(r, "qu_sofa", 50.4, 22.4, 0, tint="#4a5a6c"), I.put(r, "table_coffee", 50.4, 21.4, 0, tint="#7a3222"), I.put(r, "flowers", 50.5, 21.4, 0, y=0.42, loose=True)
    I.wall_put(r, "qo_files", "left", 20.0), I.wall_put(r, "qo_files", "left", 21.0), I.wall_put(r, "picture_landscape", "front", 48.6, y=0.05), I.put(r, "plant_floor", 46.3, 22.4, tint="#d8d2c0")
    H.strip(r, 0.12, 0.92, "qu_wood", 0.03), F.lamp(r, q, 1.9, 2.0), F.lamp(r, q, 1.9, 4.4)


def own(H, F, r, q, at):
    """The dean's office: a desk of its own in the corner, a table for six, chairs at the glass over the atrium."""
    I = H.I
    I.put(r, "qo_desk", 47.4, 27.2, 0), I.put(r, "qo_chair_conf", 47.4, 27.95, 0), I.put(r, "qo_screens", 47.6, 27.25, 180, y=0.74, loose=True), I.put(r, "papers", 46.8, 27.2, 12, y=0.74, loose=True)
    for u in (46.95, 47.85):
        I.put(r, "qu_armchair", u, 26.0, 180, tint="#4a5a6c")
    I.put(r, "qu_table_library", 50.0, 26.4)
    for k in range(4):
        t = math.radians(45 + 90 * k)
        I.put(r, "qo_chair_conf", 50.0 + 1.05 * math.sin(t), 26.4 - 1.05 * math.cos(t), math.degrees(t) + 180)
    I.wall_put(r, "qo_shelf_wide", "left", 24.2), I.wall_put(r, "qo_shelf_wide", "left", 25.72), I.wall_put(r, "picture_landscape", "back", 49.9, y=0.05), I.wall_put(r, "qo_wall_screen", "front", 50.5), I.put(r, "globe", 46.4, 23.5, 0)
    H.strip(r, 0.12, 0.92, "qu_wood", 0.03)
    for u in (47.4, 50.2):
        for v in (24.6, 27.0):
            I.ceil_put(r, "qu_panel_lamp", u, v, 90)


def pair(H, F, r, q, at):
    """Two doctoral advisers share a deep inner room."""
    W, D = q.W, q.D
    for d in (1.3,):
        F.stand(r, q, "qo_desk", 1.2, d), F.stand(r, q, "qu_chair_net", 1.2, d - 0.68, 5, tint=NET), F.on(r, q, "qo_screens", 1.2, d + 0.03, 180)
        F.stand(r, q, "qo_desk", W - 1.2, d), F.stand(r, q, "qu_chair_net", W - 1.2, d - 0.68, -5, tint=NET), F.on(r, q, "qo_screens", W - 1.2, d + 0.03, 180)
    F.stand(r, q, "qu_table_wood", W / 2, 3.1), F.stand(r, q, "qu_chair_four", W / 2 - 0.7, 3.1, 90, tint=CLOTH[3], tint2="#8a8c8e"), F.stand(r, q, "qu_chair_four", W / 2 + 0.7, 3.1, 270, tint=CLOTH[3], tint2="#8a8c8e")
    F.hang(r, q, "qo_shelf_wide", "left", 3.0), F.hang(r, q, "qo_shelf_wide", "right", 3.0), F.hang(r, q, "qo_board", "win", W / 2), F.lamp(r, q, W * 0.25, D * 0.4), F.lamp(r, q, W * 0.75, D * 0.4)
