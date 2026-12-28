"""The third floor of questrom.py: classrooms, the computer room, the graduates' lounge, the help desk, team rooms, and the library's
main level with its entrance and the curved stair down. Sources and what is estimated: refs/survey/questrom-inside.md."""
from . import _questrom_spine as spine
from ._questrom_offices import corner, desks, office
from ._questrom_rooms import N, S
from ._questrom_second import BLACK, FOUR, NET, Frame, board_wall, ceiling, inner, meeting, round_table, tiered
from .questrom import H2, LEVEL, ROOM

Y, K = LEVEL[2], 2
B = 12.0                                                  # the south row's wall towards the corridor
NORTH = {"322": (27.2, 32.2, 38.7, N), "324": (38.82, 32.2, 51.3, N), "326": (51.42, 32.2, 60.75, N)}
SOUTH = {"316": (24.95, 3.3, 32.4, B), "314": (32.52, 3.3, 42.1, B), "312": (42.62, S, 51.3, B), "310": (51.42, S, 60.9, B), "306": (70.47, S, 79.7, B), "304": (79.82, S, 88.7, B), "302": (88.82, 3.3, 97.9, B)}
TEAM = {"323": (45.8, 25.1, 48.9, 28.5), "325": (49.02, 25.1, 51.98, 28.5), "309": (45.8, 15.65, 48.9, 18.95), "307": (49.02, 15.65, 51.98, 18.95), "301": (89.08, 15.63, 92.9, 18.98), "300": (93.02, 15.63, 96.86, 18.98),
        "340 A": (90.6, 34.3, 93.9, 37.1), "340 B": (89.36, 37.2, 93.9, N), "340 C": (84.8, 37.2, 89.24, N), "340 D": (84.8, 33.7, 88.0, 37.1), "318 N": (14.12, 12.12, 17.85, 15.55),
        "318 A": (0.36, 34.0, 4.6, 37.6), "318 C": (5.8, 36.9, 10.55, N), "318 D": (10.67, 36.9, 13.65, N), "318 E": (13.77, 36.9, 17.75, N), "318 F": (17.87, 36.9, 21.85, N), "318 H": (23.5, 36.9, 27.05, N)}


def shell(H):
    I, R, cell = H.I, H.r, H.cell
    spine.shell(H, 3, west=14.12, alcove=True)
    r = lambda name: R[f"{name} 3"]
    ncorr, scorr, ngal, sgal, passage, ecorr = (r(n) for n in ("north corridor", "south corridor", "north gallery", "south gallery", "passage", "east corridor"))
    spine.rooms(H, 3, {**NORTH, **SOUTH, "315": (24.3, 15.65, 32.42, 28.55)})
    spine.rooms(H, 3, TEAM, "team room", use="meeting room", ceil="qu_tiles", h=2.7)
    lounge = cell("graduate lounge", K, (61.02, S, 70.35, B), use="lounge", floor="qu_carpet", h=ROOM)
    lab = cell("computer room 328", K, (70.55, 32.2, 79.6, N), use="classroom", floor="qu_carpet", ceil="qu_white", h=ROOM)
    office_ = dict(use="office", floor="qu_carpet", h=2.7)
    o305, o305a = cell("office 305", K, (45.8, 22.08, 51.98, 24.98), **office_), cell("office 305 A", K, (45.8, 19.07, 51.98, 21.96), **office_)
    o340, o341 = cell("office 340", K, (79.8, 31.1, 84.68, 35.7), **office_), cell("office 341", K, (79.8, 35.82, 84.68, N), **office_)
    hub = cell("team rooms 340", K, [(84.8, 31.1), (90.3, 31.1), (90.3, 34.2), (90.48, 34.2), (90.48, 37.1), (88.12, 37.1), (88.12, 33.58), (84.8, 33.58)], use="corridor", floor="qu_carpet", h=2.7)
    well = cell("room 340 E", K, (90.42, 31.1, 93.9, 34.08), use="lounge", floor="qu_carpet", h=2.7)
    help_ = cell("help desk", K, (94.02, 31.1, 97.9, N), use="office", floor="qu_carpet", h=2.7)
    lib = dict(use="library", floor="qu_carpet", ceil="qu_white", h=ROOM)
    ls = cell("library south 3", K, [(0.36, 9.05), (5.8, 9.05), (5.8, 6.3), (23.8, 6.3), (23.8, B), (14.0, B), (14.0, 21.96), (0.36, 21.96)], **lib)
    ln = cell("library north 3", K, [(0.36, 22.04), (14.0, 22.04), (14.0, 31.12), (27.05, 31.12), (27.05, 36.78), (23.38, 36.78), (23.38, N), (21.97, N), (21.97, 36.78), (4.72, 36.78), (4.72, 33.88), (0.36, 33.88)], **lib)
    H.join(ls, ln, Y, Y + ROOM - 0.01)
    H.paint = spine.washrooms(H, 3)
    # ---- doors
    room = lambda n: R[f"classroom {n}"]
    for n, a, ats in (("322", ncorr, (28.0, 37.9)), ("324", ncorr, (39.62, 50.5)), ("326", ngal, (53.2, 59.95)), ("316", scorr, (25.75, 31.6)), ("314", scorr, (33.32, 41.3)), ("312", scorr, (43.42, 50.5)), ("310", sgal, (52.9, 60.1)),
                      ("306", sgal, (71.27, 78.9)), ("304", sgal, (80.62, 87.9)), ("302", sgal, (89.62, 97.1)), ("315", passage, (16.45, 27.75))):
        for at in ats:
            H.door(a, room(n), at, into=room(n))
    H.door(ngal, lab, 71.35, into=lab), H.door(ngal, lab, 78.8, into=lab)
    H.glass(lounge, sgal, 61.3, 70.1, Y + 2.6, [(65.7, 1.7, 2, lounge)], edge=0)
    e, f, lo, hi = H.shared(ngal, hub)[0]
    H.hole(ngal, hub, e, f, lo + 0.25, hi - 0.25, Y, Y + 2.5)
    team = lambda n: R[f"team room {n}"]
    for n, a, at in (("323", ncorr, 46.6), ("325", ncorr, 49.8), ("309", scorr, 46.6), ("307", scorr, 49.8), ("301", sgal, 90.0), ("300", sgal, 95.9)):
        H.glass(team(n), a, TEAM[n][0] + 0.1, TEAM[n][2] - 0.1, Y + 2.5, [(at, 0.9, 1, team(n))], edge=0)
    for n, a, at, edge, lo, hi in (("340 A", hub, 34.75, 1, 34.32, 37.0), ("340 B", hub, 89.92, 0, 89.9, 90.4), ("340 C", hub, 88.68, 0, 88.2, 88.9), ("340 D", hub, 85.7, 0, 84.9, 87.9), ("318 N", ls, 15.0, 0, 14.2, 17.7), ("318 A", ln, 1.2, 0, 0.5, 4.5),
                                   *((f"318 {q}", ln, TEAM[f"318 {q}"][0] + 0.8, 0, TEAM[f"318 {q}"][0] + 0.1, TEAM[f"318 {q}"][2] - 0.1) for q in "CDEFH")):
        if hi - lo < 1:                                      # the corner has room for a door only
            I.door(a, team(n), at=at, w=0.8, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="vision", into=team(n))
        else:
            H.glass(team(n), a, lo, hi, Y + 2.5, [(at, 0.85, 1, team(n))], edge=edge)
    H.door(hub, well, 32.6, into=well), H.door(ngal, o340, 81.0, into=o340), I.door(o340, o341, at=83.8, w=0.9, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="flush", into=o341)
    e, f, lo, hi = H.shared(ngal, help_)[0]                  # the help desk is open to the gallery over its counter
    H.hole(ngal, help_, e, f, lo + 0.2, hi - 0.2, Y, Y + 2.4)
    H.door(ngal, o305, 23.6, into=o305), H.door(sgal, o305a, 20.6, into=o305a)
    H.glass(ncorr, ln, 28.8, 30.95, Y + 2.6, [(29.85, 1.7, 2, ln)], edge=1)
    spine.shut(H, 3, (("south corridor", "back", 43.9), ("north corridor", "front", 43.9), ("east corridor", "left", 22.0), ("north gallery", "front", 90.9), ("north gallery", "front", 95.0), ("south gallery", "back", 83.2)))


def build(H):
    halls(H), teaching(H), H.paint(), rooms(H), library(H)


def halls(H):
    spine.dress(H, 3,
                words=[*(("north corridor", "back", at, "ROOM " + t) for t, at in (("322", 33.0), ("324", 45.0))), ("north gallery", "back", 56.5, "ROOM 326"), ("north gallery", "back", 75.1, "COMPUTER ROOM 328"), ("north gallery", "back", 96.0, "HELP DESK"),
                       *(("south corridor", "front", at, "ROOM " + t) for t, at in (("316", 28.7), ("314", 37.3), ("312", 47.0))), *(("south gallery", "front", at, "ROOM " + t) for t, at in (("310", 56.5), ("306", 75.1), ("304", 84.3), ("302", 93.4))),
                       ("passage", "left", 22.1, "ROOM 315"), ("north corridor", "back", 16.0, "< LIBRARY"), ("north gallery", "back", 87.5, "TEAM ROOMS A - D"), ("north gallery", "front", 92.9, "WASHROOMS")],
                sheets=(("north corridor", "back", 33.0), ("north corridor", "back", 46.0), ("north corridor", "front", 28.6), ("south corridor", "front", 28.7), ("south corridor", "front", 37.3), ("south corridor", "back", 39.0), ("south gallery", "front", 75.1), ("south gallery", "front", 93.4), ("east corridor", "left", 25.2), ("passage", "right", 24.8)),
                pictures=(("north corridor", "back", 23.4, "picture_landscape"), ("south corridor", "back", 28.3, "picture_abstract"), ("south corridor", "front", 47.0, "picture_landscape"), ("south gallery", "front", 84.3, "picture_abstract"), ("south gallery", "front", 56.5, "poster"), ("west lift hall", "left", 19.6, "picture_abstract"), ("north gallery", "front", 86.0, "picture_landscape")),
                benches=(("north gallery", 54.6, 58.6), ("north gallery", 72.6, 77.6)), bins=(("south gallery", 61.0, 12.5, 180), ("north corridor", 22.0, 29.1, 0)))


def flat(H, n, tables, seats=3, pitch=0.60, part="qu_folding", chair="qu_chair_four", tint=BLACK, pc=False, board=4.7, parts=2, side=-1):
    """A level room with its board on the corridor's side. tables: [(a, d) or (a, d, seats), ...] in the Frame of the board; part None: chairs only."""
    I, r, rng = H.I, H.r[f"classroom {n}"], H.b.rng(f"classroom {n}")
    u0, v0, u1, v1 = r.rect
    P = Frame(((u0 + u1) / 2, v1 if side < 0 else v0), (0, side))
    for a, d, *own in tables:
        if part:
            I.put(r, part, *P(a, d), 0)
        here = own[0] if own else seats
        for k in range(here):
            t = a + pitch * (k - (here - 1) / 2)
            I.put(r, chair, *P(t, d + 0.60), P.rot(0, -1) + rng.uniform(-10, 10), tint=tint, **({"tint2": BLACK} if chair == "qu_chair_four" else {}))
            if pc:
                I.put(r, "qu_pc", *P(t, d - 0.05), P.rot(0, 1), y=0.74, loose=True)
            elif part and rng.random() < 0.10:
                I.put(r, "laptop", *P(t, d + 0.05), P.rot(0, 1), y=0.74, loose=True)
    board_wall(H, r, "back" if side < 0 else "front", (u0 + u1) / 2, board, (*P(-1.6, 1.3), P.rot(0.25, 1)), n)
    ceiling(H, r, parts, False), I.wall_put(r, "qu_clock", "left", v0 + 2.7, y=0.25), I.ceil_put(r, "qu_projector", *P(0, 4.2), P.rot(0, -1))
    return P


def teaching(H):
    I, R = H.I, H.r
    tiered(H, "322", (10, 16, 18, 16), bw=7.2), tiered(H, "324", (10, 16, 18, 16), bw=7.2, clock=0.62), inner(H, "315")
    for n in ("312", "310", "306", "304"):
        tiered(H, n, (10, 11, 11, 11, 12), side=-1, bw=4.8, rise=0.26, pitch=1.42)
    tiered(H, "302", (10, 10, 10, 9), side=-1)
    # 316: white tables in long rows, white panels on the side walls
    r = R["classroom 316"]
    flat(H, "316", [((i - 1) * 1.98, 2.9 + 1.5 * j) for j in range(4) for i in range(3)])
    for v in (4.6, 8.9):
        I.wall_put(r, "qu_board", "right", v)
    # 314: a teaching room with a screen at every seat
    r = R["classroom 314"]
    flat(H, "314", [(a, 3.0 + 1.5 * j) for j in range(4) for a in (-3.2, -1.38, 1.38, 3.2)], seats=2, pitch=0.86, chair="qu_chair_net", tint=NET, pc=True)
    # 326: seven team tables, each with a screen or a white board on the wall beside it
    r, rng = R["classroom 326"], H.b.rng("classroom 326")
    u0, v0, u1, v1 = r.rect
    for k, (a, v) in enumerate(((-3.05, 34.45), (-3.05, 36.75), (-3.05, 39.05), (0.0, 36.75), (0.0, 39.05), (3.05, 36.75), (3.05, 39.05))):
        u = (u0 + u1) / 2 + a
        for s in (-0.3, 0.3):
            I.put(r, "qu_team_table", u, v + s, 0)
        for s in (-0.6, 0.0, 0.6):
            for t in (-1, 1):
                I.put(r, "qu_chair_perforated", u + s, v + 0.86 * t, (0 if t > 0 else 180) + rng.uniform(-12, 12), tint=("#a8323a", "#26282b")[rng.random() < 0.5])
        H.stuff(r, rng, u, v, 0, 0.74, 0.5)
    for v in (36.6, 39.0):
        I.wall_put(r, "tv_wall", "left", v), I.wall_put(r, "qu_board", "right", v)
    I.wall_put(r, "qu_board", "left", 34.0), I.wall_put(r, "tv_wall", "front", 56.5), I.put(r, "qu_lectern", 58.2, 34.0, 160), ceiling(H, r, 2, True)
    r, rng = R["computer room 328"], H.b.rng("computers")
    for v in (34.4, 36.1, 37.8, 39.5):
        desks(H, r, rng, [(u, v) for u in (72.2, 74.0, 76.2, 78.0)], 0)
    I.put(r, "copier", 75.2, 32.75, 180)
    ceiling(H, r, 2, True), I.wall_put(r, "qu_clock", "front", 73.4, y=0.25), I.put(r, "bin_recycling", 77.0, 32.62, 180)


def rooms(H):
    I, R = H.I, H.r
    for n in ("323", "325"):
        meeting(H, n, (TEAM[n][0] + 1.5, 26.5, 90), FOUR, "right" if n == "323" else "left", 26.6)
    for n in ("309", "307"):
        meeting(H, n, (TEAM[n][0] + 1.5, 17.6, 90), FOUR, "right" if n == "309" else "left", 17.4)
    six = [(x, z, 180 if z > 0 else 0) for x in (-0.6, 0.0, 0.6) for z in (0.58, -0.58)]
    meeting(H, "301", (91.0, 17.6, 0), six, "left", 17.4), meeting(H, "300", (94.9, 17.6, 0), six, "right", 17.4)
    meeting(H, "340 A", (92.5, 35.8, 90), FOUR, "right", 35.7), meeting(H, "340 B", (91.8, 39.0, 0), six, "right", 38.8), meeting(H, "340 C", (86.8, 39.0, 0), six, "left", 38.8), meeting(H, "340 D", (86.5, 35.7, 0), FOUR, "left", 35.4)
    meeting(H, "318 N", (16.2, 13.9, 0), FOUR, "right", 13.9), meeting(H, "318 A", (2.6, 35.9, 0), FOUR, "right", 35.8)
    for q, u in (("C", 8.4), ("D", 12.35), ("E", 16.0), ("F", 20.1), ("H", 25.4)):
        meeting(H, f"318 {q}", (u, 38.9, 90 if q == "D" else 0), FOUR, "right", 38.6)
    r = R["team rooms 340"]
    H.lamps(r, (86.4, 89.2), (32.3,), 0.7), H.lamps(r, (89.3,), (35.4,), 0.7), I.wall_put(r, "poster", "left", 32.4, tint="#7a2c34")
    r = R["room 340 E"]                                      # a quiet room: one couch, a plant, low light
    I.put(r, "qu_sofa", 92.8, 33.6, 0, tint="#6b8f7a"), I.put(r, "plant_floor", 93.4, 31.7, tint="#d8d2c0"), I.wall_put(r, "picture_landscape", "right", 32.8, y=0.1), H.lamps(r, (92.0,), (32.6,), 0.7)
    office(H, R["office 340"], "left", 0), office(H, R["office 341"], "back", 1), office(H, R["office 305"], "left", 2), office(H, R["office 305 A"], "left", 3)
    # ---- the help desk: a counter, two work places and shelves with machines behind it
    r, rng = R["help desk"], H.b.rng("help")
    with I.frame(r, 95.6, 32.2, 180) as f:
        f.box("qu_wood", -1.3, 0, -0.30, 1.3, 1.05, 0.30), f.box("qu_plinth", -1.35, 1.05, -0.34, 1.35, 1.09, 0.36)
    I.solid(r, (94.3, 31.9, 96.9, 32.5), 0, 1.09), I.put(r, "qu_pc", 95.2, 32.25, 0, y=1.09, loose=True), I.put(r, "qu_stool", 95.2, 33.1, 0)
    desks(H, r, rng, ((95.4, 36.0), (95.4, 38.2)), 0), I.wall_put(r, "bookcase_low", "left", 38.2, tint="#74301f"), I.wall_put(r, "tv_wall", "left", 35.0), H.lamps(r, (95.0, 97.0), (32.8, 35.4, 38.2), 0.8)
    # ---- the graduates' lounge: blue and green, a long table at the window, booths
    r, rng = R["graduate lounge"], H.b.rng("graduate lounge")
    for k in range(3):
        u = 63.4 + 2.5 * k
        for s in (-1, 1):
            I.put(r, "qu_bench_booth", u + s * 0.86, 1.20, 90 if s < 0 else 270)
        I.put(r, "qu_booth_table", u, 1.20, 90), H.stuff(r, rng, u, 1.2, 90, 0.755, 0.5)
    for u, v, t in ((62.9, 5.4, "#3f5f7a"), (68.4, 5.4, "#5d7f58")):
        for s in (-1, 1):
            I.put(r, "qu_sofa", u, v + s * 1.25, 180 if s < 0 else 0, tint=t)
        I.put(r, "table_coffee", u, v, 0, tint="#7a3222")
    for u, v in ((62.6, 9.2), (68.8, 9.2)):
        round_table(H, r, rng, u, v, 4, "qu_table_low", "qu_chair_shell", 0.86)
    round_table(H, r, rng, 65.7, 5.0, 3, "qu_table_high", "qu_stool", 0.66, top=1.06), round_table(H, r, rng, 65.7, 7.4, 3, "qu_table_high", "qu_stool", 0.66, top=1.06)
    I.wall_put(r, "tv_wall", "right", 5.4), I.wall_put(r, "qu_sheets", "left", 8.6), I.put(r, "plant_floor", 61.5, 11.5, tint="#e6e4de"), I.put(r, "bin_recycling", 69.3, 11.66, 180), ceiling(H, r, 3, False)


def library(H):
    """The library's main level: the desk at the door, work places on Silber Way, shelves, blue chairs, team rooms in the north."""
    I, R = H.I, H.r
    s, n, rng = R["library south 3"], R["library north 3"], H.b.rng("library 3")
    with I.frame(n, 11.2, 28.6, 90) as f:                    # the service desk, across from the entrance
        f.box("qu_wood", -2.0, 0, -0.32, 2.0, 1.02, 0.32), f.box("qu_plinth", -2.05, 1.02, -0.36, 2.05, 1.06, 0.38)
        for k in range(5):
            f.quad("qu_front", (-1.92 + 0.78 * k, 0.12, 0.329), (-1.22 + 0.78 * k, 0.12, 0.329), (-1.22 + 0.78 * k, 0.94, 0.329), (-1.92 + 0.78 * k, 0.94, 0.329))
    I.solid(n, (10.85, 26.55, 11.55, 30.65), 0, 1.06)
    for v in (27.5, 29.7):
        I.put(n, "qu_pc", 11.05, v, 270, y=1.06, loose=True), I.put(n, "qu_stool", 10.35, v, 90)
    H.words(n, H.side(n, 14.0), 25.4, 2.4, "LIBRARY", 0.2, 2.4, "qu_wood")
    for v in (23.4, 25.25, 27.1, 28.95, 30.8):                 # work places with screens at the windows on Silber Way
        desks(H, n, rng, ((1.3, v),), 90)
        if v < 28:
            desks(H, n, rng, ((3.9, v),), 90, False)
    for u in (16.2, 17.8, 19.4, 21.0, 22.6):
        I.put(n, "qu_range", u, 33.6, 90)
    for u, v in ((7.6, 34.4), (11.6, 34.4), (25.3, 34.6)):
        round_table(H, n, rng, u, v, 4, "qu_table_library", "qu_chair_perforated", 1.02, tint="#c8642c", few=0.5)
    for v in (24.2, 25.8, 27.4, 29.0, 30.6):
        I.put(n, "qu_range", 7.6, v, 0)
    # ---- south: the stair down, shelves, blue chairs with a tablet, tables towards the avenue
    for v in (12.9, 14.5, 16.1):
        I.put(s, "qu_range", 3.4, v, 0)
    for v in (18.1, 19.95):
        desks(H, s, rng, ((1.3, v), (3.9, v)), 90, False)
    for k in range(4):
        u = 1.4 + 1.25 * k
        I.put(s, "qu_lounge_blue", u, 10.0, 180 + rng.uniform(-6, 6))
        if k % 2 == 0:
            I.put(s, "qu_cube", u + 0.6, 11.3)
    for u in (7.6, 11.0, 14.4, 17.8, 21.2):
        round_table(H, s, rng, u, 8.0, 4, "qu_table_library", "qu_chair_perforated", 1.02, start=41, tint="#c8642c", few=0.5)
    for u in (17.0, 18.6, 20.2, 21.8):
        I.put(s, "qu_lounge_blue", u, 11.2, 0)
    for u, v in ((7.4, 13.6), (12.6, 13.4)):
        I.put(s, "qu_lounge_blue", u, v, 20), I.put(s, "qu_cube", u + 0.9, v - 0.4)
    H.words(s, H.side(s, 14.0), 20.6, 2.4, "SILENT STUDY", 0.14, 2.4, "qu_ink")
    for r, us, vs in ((s, (2.4, 6.6, 9.3, 12.0), (10.6, 13.8, 16.8, 20.9)), (s, (8.6, 12.0, 15.4, 18.8, 22.2), (7.8, 10.4)), (n, (2.4, 6.0, 9.3, 12.4), (23.6, 26.6, 29.6, 32.6, 35.4)), (n, (15.6, 18.8, 22.0, 25.2), (32.6, 35.4))):
        for u in us:
            for v in vs:
                H.lamps(r, (u,), (v,), 0.85)
