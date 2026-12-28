"""The first floor's rooms along the streets in questrom.py: behind every large window of the outside lies a room.

READ from the map of floor 1: which offices and halls lie where. ESTIMATE: how many windows each has (the map's small offices are
2.4 m wide, the windows outside stand 4.25 m apart: here an office is as wide as a bay), and what stands in them. Not resolved: what
the map leaves empty in the north-east corner and over the garage's way in. refs/survey/questrom-inside.md."""
from ._questrom_offices import corner, desks, office
from ._questrom_second import ceiling, round_table
from .questrom import H2, UP

N, H0, H1 = 40.4, 3.76, 3.2                                # the river side; the height that holds the whole window; halls without one
NORTH = (5.8, 9.41, 13.66, 17.91, 22.16, 26.41, 30.66, 34.91)      # walls between the offices on the river side
AVENUE = {"Q": (24.9, 28.68), "P": (28.8, 33.32), "N": (33.44, 37.9), "L": (38.02, 42.1)}
WEST = (5.8, 8.9, 12.71, 16.52, 20.36)
EAST = (13.0, 19.8, 23.3, 27.1, 32.0)                      # walls between the second floor's rooms on the east side
OFFICE = dict(use="office", floor="qu_carpet", h=H0)


def shell(H):
    I, R, cell = H.I, H.r, H.cell
    side, corr, north, south, front, lift = (R[n] for n in ("side lobby", "south corridor 1", "atrium hall north", "atrium hall south", "career office", "west lift hall 1"))
    # ---- river side: the students' office, two rows on one corridor, a lounge, its way in from the atrium
    so = cell("student office", 0, [(8.32, 29.32), (10.4, 29.32), (10.4, 33.7), (34.97, 33.7), (34.97, 30.02), (57.2, 30.02), (57.2, 33.8), (43.3, 33.8), (43.3, N), (35.03, N), (35.03, 35.9), (5.8, 35.9), (5.8, 33.9), (8.32, 33.9)], use="lounge", floor="qu_carpet", h=H0)
    for k in range(7):
        r = cell(f"advising {k + 1}", 0, (NORTH[k] + (0.06 if k else 0), 36.02, NORTH[k + 1] - 0.06, N), **OFFICE)
        H.glass(r, so, r.rect[0] + 0.1, r.rect[2] - 0.1, 2.6, [(r.rect[0] + 0.9, 0.9, 1, r)], edge=0)
    seminar = cell("workshop room", 0, (43.42, 33.92, 51.85, N), use="classroom", floor="qu_carpet", ceil="qu_white", h=H0)
    H.glass(seminar, so, 43.6, 47.2, 2.6, [(46.0, 0.95, 1, seminar)], edge=0)
    copy = cell("copy and print", 0, (51.97, 36.4, 60.95, N), use="office", floor="qu_floor", h=H0)
    H.door(north, copy, 38.6, into=copy)
    nw, w138 = cell("head of advising", 0, (0.36, 33.42, 5.68, 37.6), **OFFICE), cell("advising 8", 0, (5.26, 29.32, 8.2, 33.3), **OFFICE)
    H.door(so, nw, 34.8, into=nw), H.glass(w138, so, 29.5, 33.2, 2.6, [(32.4, 0.9, 1, w138)], edge=1)
    H.glass(so, north, 51.6, 57.1, 2.9, [(54.4, 1.7, 2, so)], edge=0), H.glass(so, side, 8.4, 10.3, 2.9, [(9.35, 1.0, 1, so)], edge=0)
    # ---- north of the atrium: seats by the windows, the students' own firms, a room for projects
    bay = cell("north lounge", 0, (70.62, 36.6, 81.6, N), use="lounge", floor="qu_marble", h=H0)
    H.join(north, bay, 0, 3.6)
    firm = cell("start-up room", 0, (81.72, 30.6, 90.1, N), use="office", floor="qu_carpet", h=H0)
    H.glass(firm, bay, 36.8, 40.2, 2.9, [(38.6, 1.0, 1, firm)], edge=1)
    project = cell("project room", 0, (90.22, 25.0, 97.9, N), use="classroom", floor="qu_carpet", h=H0)
    H.glass(project, firm, 31.0, 40.0, 2.9, [(33.0, 1.0, 1, project)], edge=1)
    # ---- over the garage: a passage with what is lent out, a hall before the garage's door
    store, gar = cell("equipment room", 0, (93.9, 15.4, 97.9, 24.88), use="office", floor="vinyl_grey", h=H0), cell("garage hall", 0, (94.3, 5.4, 97.9, 15.28), use="lobby", floor="qu_floor", h=H0)
    H.door(project, store, 95.3, into=store), H.door(store, gar, 95.3, into=gar)
    # ---- the avenue: the careers office with its long hall, and the programmes' offices west of it
    hall = cell("careers hall", 0, [(42.62, 0.2), (55.5, 0.2), (55.5, 4.3), (51.2, 4.3), (51.2, 10.36), (42.62, 10.36)], use="lounge", floor="qu_carpet", h=H0)
    back = cell("careers team", 0, (24.9, 7.42, 42.5, 10.36), use="office", floor="qu_carpet", h=H1)
    H.join(hall, front, 0, 3.15), H.join(hall, back, 0, 3.15)
    for n, (a, b) in AVENUE.items():
        r = cell(f"interview {n}", 0, (a, 3.32, b, 7.3), **OFFICE)
        H.glass(r, back, a + 0.1, b - 0.1, 2.6, [(b - 0.9, 0.9, 1, r)], edge=0)
    H.glass(hall, corr, 43.0, 51.0, 2.8, [(47.0, 1.7, 2, hall)], edge=0)
    pro = cell("programme office", 0, [(5.8, 10.22), (16.46, 10.22), (16.46, 10.48), (17.9, 10.48), (17.9, 14.28), (5.8, 14.28)], use="office", floor="qu_carpet", h=H1)
    H.glass(pro, corr, 10.6, 12.5, 2.8, [(11.55, 1.0, 1, pro)], edge=1), H.door(side, pro, 9.5, into=pro)
    for k in range(5):
        a, b = WEST[k] + (0.06 if k else 0), WEST[k + 1] - 0.06 if k < 4 else 24.15
        r = cell(f"programme {k + 1}", 0, (a, 6.2, b, 10.1 if k < 3 else 10.36), **OFFICE)
        if k == 3:
            H.door(corr, r, 19.2, into=r)
        elif k == 4:
            H.door(corr, r, 21.4, into=r)
        else:
            H.glass(r, pro, a + 0.1, b - 0.1, 2.6, [(b - 0.9, 0.9, 1, r)], edge=0)
    sw = cell("head of programmes", 0, (0.36, 9.03, 5.68, 13.3), **OFFICE)
    H.door(pro, sw, 11.4, into=sw)


    # ---- east of the entrance: the offices behind the admissions
    team = cell("admissions team", 0, (80.42, 0.36, 88.7, 10.35), use="office", floor="qu_carpet", h=H0)
    H.door(R["admissions office"], team, 8.2, into=team)
    # ---- the second floor's four rooms on the east side: on the map without number or name
    row = [cell(f"east office {k + 1}", 1, (89.08 if k < 3 else 91.9, EAST[k] + (0.06 if k else 0), 97.9, EAST[k + 1] - 0.06), use="office", floor="qu_carpet", h=H2) for k in range(4)]
    H.door(R["north gallery"], row[3], 30.4, into=row[3])
    for a, c in zip(row, row[1:]):
        H.door(c, a, 93.2, into=a)


def build(H):
    I, R = H.I, H.r
    wood = lambda r: H.strip(r, 0, 0.12, "qu_wood", 0.018)
    for k in range(7):
        r = R[f"advising {k + 1}"]
        office(H, r, "back", k), wood(r)
    office(H, R["advising 8"], "left", 1, a=-0.7), office(H, R["head of advising"], "left", 0, bare=("back",)), office(H, R["head of programmes"], "left", 2, bare=("front",))
    for i, n in enumerate(AVENUE):
        office(H, R[f"interview {n}"], "front", i, bare=("left",) if n == "Q" else ())
    for i in range(5):
        office(H, R[f"programme {i + 1}"], "front", i + 1)
    for n in ("advising 8", "head of advising", "head of programmes", *(f"interview {n}" for n in AVENUE), *(f"programme {i + 1}" for i in range(5))):
        wood(R[n])
    word = lambda r, wall, at, t, y=2.42, h=0.12, w=2.4: H.words(r, wall, at, y, t, h, w, "qu_ink")
    for k, (n, ps) in enumerate(((1, ((95.9, 15.0), (95.9, 17.6))), (2, ((95.9, 21.5),)), (3, ((95.9, 25.2),)), (4, ((95.9, 29.4),)))):
        r, rng = R[f"east office {n}"], H.b.rng(f"east office {n}")
        wood(r), desks(H, r, rng, ps, 270), I.wall_put(r, "bookcase_low", "front", 90.8 if n < 4 else 95.6, tint="#74301f"), I.wall_put(r, ("picture_abstract", "picture_landscape")[k % 2], "back", 95.4, y=0.12), H.lamps(r, (92.9, 96.0), (sum(r.rect[1::2]) / 2,), 0.8)
        if n < 4:
            I.put(r, "qu_armchair", 90.0, sum(r.rect[1::2]) / 2, 90, tint=("#8c3a34", "#6b7f8c")[k % 2])
    # ---- the students' office
    r, rng = R["student office"], H.b.rng("student office")
    wood(r)
    with I.frame(r, 47.4, 32.3, 90) as f:
        f.box("qu_wood", -1.4, 0, -0.35, 1.4, 1.05, 0.30), f.box("qu_plinth", -1.45, 1.05, -0.40, 1.45, 1.09, 0.36)
    I.solid(r, (47.1, 30.9, 47.75, 33.7), 0, 1.09), I.put(r, "qu_pc", 47.3, 32.3, 270, y=1.09, loose=True), I.put(r, "qu_stool", 46.5, 32.3, 90)
    corner(H, r, 50.2, 33.2, 0, "#8c3a34"), I.wall_put(r, "magazine_rack", "right", 32.0, tint="#74301f"), I.put(r, "plant_floor", 56.7, 33.2, tint="#d8d2c0")
    for u, v, t in ((37.0, 38.9, "#c98f34"), (41.3, 38.9, "#6b7f8c")):
        I.put(r, "qu_sofa", u, v + 0.75, 0, tint=t), I.put(r, "table_coffee", u, v - 0.35, 0, tint="#7a3222"), I.put(r, "qu_armchair", u - 1.0, v - 1.4, 180 - 20, tint=t), I.put(r, "qu_armchair", u + 1.0, v - 1.4, 180 + 20, tint=t)
    round_table(H, r, rng, 37.2, 32.3, 4, "qu_table_low", "qu_chair_shell", 0.86), round_table(H, r, rng, 41.4, 32.2, 4, "qu_table_low", "qu_chair_shell", 0.86)
    I.wall_put(r, "qu_sheets", "front", 38.6), I.wall_put(r, "qu_sheets", "front", 26.0), I.wall_put(r, "picture_abstract", "front", 15.4, y=0.12), I.wall_put(r, "picture_landscape", "front", 20.6, y=0.12), I.wall_put(r, "tv_wall", "front", 42.6)
    word(r, "front", 32.0, "ADVISING")
    H.lamps(r, [6.9 + 2.95 * k for k in range(10)], (34.85,), 0.8), H.lamps(r, (9.35,), (30.6, 32.6), 0.7), H.lamps(r, (36.6, 39.2, 41.8), (31.6, 34.4, 37.0, 39.4), 0.8), H.lamps(r, (44.6, 47.4, 50.2, 53.0, 55.8), (31.9,), 0.8)
    # ---- a flat teaching room with its tables in a horseshoe
    r, rng = R["workshop room"], H.b.rng("workshop")
    wood(r)
    for u in (45.5, 47.6, 49.7):
        I.put(r, "qu_folding", u, 38.9, 0)
        for t in (-0.45, 0.45):
            I.put(r, "qu_chair_four", u + t, 39.5, rng.uniform(-8, 8), tint="#26282b", tint2="#26282b")
    for u, t, s in ((44.55, 90, -1), (50.7, 270, 1)):
        for v in (37.3, 35.42):
            I.put(r, "qu_folding", u, v, 90)
            for q in (-0.35, 0.35):
                I.put(r, "qu_chair_four", u + 0.55 * s, v + q, t + rng.uniform(-8, 8), tint="#26282b", tint2="#26282b")
    I.wall_put(r, "qu_board", "right", 38.9), I.wall_put(r, "tv_wall", "front", 49.4), I.wall_put(r, "qu_clock", "left", 37.0, y=0.2)
    ceiling(H, r, 2, True)
    r = R["copy and print"]
    for u in (53.2, 54.6):
        I.put(r, "copier", u, 36.85, 180)
    I.item(r, (56.2, 36.42, 0, 60.0, 37.05, 0.92), "qu_wood"), I.item(r, (56.15, 36.42, 0.92, 60.05, 37.10, 0.96), "qu_plinth")
    for u in (56.8, 58.2, 59.4):
        I.put(r, "papers", u, 36.75, 10, y=0.96, loose=True)
    I.put(r, "qu_table_high", 55.6, 39.0), H.lamps(r, (53.2, 56.4, 59.4), (37.6, 39.4), 0.9), wood(r)
    # ---- north of the atrium
    r, rng = R["north lounge"], H.b.rng("north lounge")
    for u, t in ((73.4, "#b8323a"), (77.6, "#6b7f8c")):
        I.put(r, "qu_sofa", u, 39.85, 0, tint=t), I.put(r, "table_coffee", u, 38.75, 0, tint="#7a3222"), I.put(r, "qu_chair_ring", u - 0.9, 37.7, 170), I.put(r, "qu_chair_ring", u + 0.9, 37.7, 190)
    I.put(r, "plant_floor", 80.9, 37.2, tint="#d8d2c0"), I.wall_put(r, "qu_sheets", "front", 79.2)
    H.lamps(r, (72.0, 74.8, 77.6, 80.4), (37.6, 39.6), 0.85), H.stone_walls(r, [e for e in range(4) if r.edge(e)[4][1] > 0.5])
    r, rng = R["start-up room"], H.b.rng("start-up")
    wood(r), desks(H, r, rng, ((83.6, 36.9), (85.5, 36.9), (83.6, 34.6), (85.5, 34.6)), 180, True)
    I.wall_put(r, "qu_board", "front", 84.2)
    round_table(H, r, rng, 87.8, 37.6, 4, "qu_table_low", "qu_chair_shell", 0.86), I.put(r, "qu_sofa", 87.0, 31.6, 180, tint="#c98f34"), I.wall_put(r, "bookcase_low", "left", 32.6, tint="#74301f")
    H.lamps(r, (83.4, 85.9, 88.4), (32.0, 34.6, 37.2, 39.4), 0.8)
    r, rng = R["project room"], H.b.rng("project")
    wood(r)
    for v in (27.6, 30.6, 35.9, 38.6):
        for u in (92.9, 95.9):
            I.put(r, "qu_folding", u, v, 0)
            for a, b, t in ((-0.45, 0.58, 0), (0.45, 0.58, 0), (-0.45, -0.58, 180), (0.45, -0.58, 180)):
                I.put(r, "qu_chair_four", u + a, v + b, t + rng.uniform(-10, 10), tint=("#a8323a", "#26282b")[rng.random() < 0.5], tint2="#26282b")
            if rng.random() < 0.6:
                I.put(r, "papers", u + 0.3, v, 20, y=0.74, loose=True)
    I.wall_put(r, "qu_board", "left", 27.8), I.wall_put(r, "qu_clock", "front", 92.0, y=0.2)
    for v in (27.6, 31.4, 35.2, 38.8):
        H.lamps(r, (92.2, 95.8), (v,), 0.95)
    r = R["equipment room"]
    for v in (17.4, 18.9, 20.4, 21.9):
        I.wall_put(r, "bookcase_low", "left", v, tint="#5a5e62")
    I.put(r, "qu_folding", 97.2, 19.7, 90), I.put(r, "bin_recycling", 97.2, 23.4, 270), H.lamps(r, (95.9,), (17.0, 20.0, 23.0), 0.9)
    r = R["garage hall"]
    corner(H, r, 96.9, 11.2, 270, "#8c3a34", False), I.put(r, "bin_recycling", 95.0, 12.4, 90), word(r, "left", 9.0, "GARAGE", 2.5, 0.18, 1.6), H.lamps(r, (96.1,), (7.0, 9.8, 12.6), 0.9), I.put(r, "plant_floor", 97.3, 6.1, tint="#d8d2c0")
    # ---- the careers hall on the avenue: rows of chairs before a screen, tables at the window
    r, rng = R["careers hall"], H.b.rng("careers")
    wood(r)
    for u, v, n in ((44.6, 2.3, 4), (47.9, 2.2, 4), (51.2, 2.3, 4), (53.9, 2.4, 3)):
        round_table(H, r, rng, u, v, n, "qu_table_low", "qu_chair_shell", 0.86)
    for v, t in ((5.4, "#8c3a34"), (8.4, "#6b7f8c")):
        I.put(r, "qu_sofa", 44.2, v, 90, tint=t), I.put(r, "table_coffee", 45.5, v, 90, tint="#7a3222"), I.put(r, "qu_armchair", 46.8, v, 270, tint=t)
    I.put(r, "plant_floor", 50.6, 9.7, tint="#d8d2c0"), I.wall_put(r, "magazine_rack", H.side(r, 42.62), 6.4, tint="#74301f"), word(r, H.side(r, 42.62), 3.0, "CAREERS", 2.6, 0.18, 2.2)
    H.lamps(r, (44.2, 47.0, 49.8, 52.6), (1.6, 3.6), 0.85), H.lamps(r, (44.2, 47.0, 49.8), (6.0, 8.6), 0.85)
    r, rng = R["careers team"], H.b.rng("careers team")
    wood(r), desks(H, r, rng, ((27.6, 9.95), (30.6, 9.95), (35.0, 9.95), (38.0, 9.95)), 180), I.wall_put(r, "bookcase_low", "back", 33.0, tint="#74301f"), H.lamps(r, (26.4, 29.4, 32.4, 35.4, 38.4, 41.2), (8.8,), 0.8)
    r, rng = R["admissions team"], H.b.rng("admissions team")
    wood(r), desks(H, r, rng, ((83.2, 2.4), (86.0, 2.4), (83.2, 5.4), (86.0, 5.4)), 180), round_table(H, r, rng, 86.6, 8.4, 4, "qu_table_low", "qu_chair_shell", 0.86), I.wall_put(r, "bookcase_low", "back", 83.2, tint="#74301f"), I.wall_put(r, "picture_landscape", "front", 84.6, y=0.12), H.lamps(r, (82.2, 84.6, 87.0), (2.0, 5.0, 8.0), 0.8)
    r, rng = R["programme office"], H.b.rng("programmes")
    wood(r), corner(H, r, 14.6, 13.7, 0, "#8c3a34", False), I.wall_put(r, "qu_sheets", "back", 11.8), I.put(r, "plant_floor", 17.3, 13.7, tint="#d8d2c0"), I.wall_put(r, "bookcase_low", "back", 7.2, tint="#74301f"), H.lamps(r, (7.4, 10.4, 13.4, 16.4), (12.2,), 0.85)
