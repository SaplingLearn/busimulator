"""The second floor of thurman.py: the big corner room, classrooms, meeting rooms, the lounge with the round listening room, offices.
Sources and what is estimated: refs/survey/thurman-center.md."""
import math

from ._cds_kit import face
from ._mesh import Mesh
from ._thurman_ground import BLUE, GREY, INK, LEATHER, RED, TEAL, V0, V1, YELLOW, hang, wash
from .thurman import BAY, LINE, UPPER, Z, every

ROUND, REACH = (40.75, 11.95), 2.7                         # the listening room: twelve sides, this far from its middle
WHITE = "#eeeeea"


def shell(H):
    I, R = H.I, H.r
    new = dict(floor="th_concrete", ceil="th_white")
    H.cell("commons", 1, (0.35, V0, 10.5, V1), use="commons", **new)
    H.cell("classroom 209", 1, (10.65, V0, 19.6, 7.4), floor="th_carpet", ceil="th_ceil", use="classroom")
    H.cell("meeting room 211", 1, (19.75, V0, 28.3, 7.4), floor="th_carpet_blue", ceil="th_ceil", use="meeting room")
    H.cell("hall 2", 1, (10.65, 7.55, 28.3, V1), use="concourse", **new)
    H.cell("lounge", 1, (28.45, V0, 37.9, V1), use="lounge", **new)
    H.cell("nook", 1, (30.65, 18.45, 37.9, 22.7), use="students' lounge", **new)
    H.cell("passage", 1, (10.65, 18.45, 12.6, 31.2), use="corridor", **new)
    H.cell("classroom 206", 1, (0.35, 18.45, 10.5, 24.55), floor="th_carpet", ceil="th_ceil", use="classroom")
    H.cell("classroom 207", 1, (0.35, 24.7, 10.5, 31.2), floor="th_carpet", ceil="th_ceil", use="classroom")
    H.cell("stair hall 2", 1, (12.75, 24.35, 16.3, 31.9), floor="th_vinyl", use="stairs")
    H.cell("office 215", 1, (12.75, 18.45, 18.0, 22.9), floor="th_carpet", ceil="th_ceil", use="office")
    H.cell("office 216", 1, (18.15, 18.45, 23.25, 22.9), floor="th_carpet", ceil="th_ceil", use="open office")
    H.cell("wash room 2", 1, (25.45, 18.45, 30.5, 22.7), h=2.8, floor="th_tile", wall="th_tile", use="wash room")
    H.cell("office 213", 1, (38.05, V0, 46.0, 8.6), floor="th_carpet", ceil="th_ceil", use="open office")
    R2 = REACH / math.cos(math.pi / 12)
    H.cell("listening room", 1, [(ROUND[0] + R2 * math.cos(math.radians(15 + 30 * k)), ROUND[1] + R2 * math.sin(math.radians(15 + 30 * k))) for k in range(12)],
           h=3.0, floor="th_cork", wall="th_dim", ceil="th_dim", lamps="always", use="lounge", skirting=None)
    H.cell("meeting room 218", 1, (38.05, 15.0, 46.0, 22.7), floor="th_carpet_blue", ceil="th_ceil", use="meeting room")
    HI = 3.2
    H.glazed(R["commons"], R["hall 2"], 7.7, 18.2, HI, [(10.2, 1.9, 2, R["commons"]), (17.0, 1.9, 2, R["commons"])], axis=1)
    H.door(R["classroom 209"], R["hall 2"], 12.0, R["classroom 209"], style="vision")
    H.glazed(R["meeting room 211"], R["hall 2"], 24.4, 28.2, 2.9, [(27.4, 0.95, 1, R["meeting room 211"])])
    H.way(R["hall 2"], R["lounge"], 7.6, 18.25, HI, axis=1)
    H.way(R["hall 2"], R["passage"], 10.7, 12.55, 2.9)
    H.glazed(R["office 215"], R["hall 2"], 12.9, 17.9, 2.9, [(17.2, 0.95, 1, R["office 215"])])
    H.glazed(R["office 216"], R["hall 2"], 18.3, 23.1, 2.9, [(18.95, 0.95, 1, R["office 216"])])
    H.door(R["hall 2"], R["wash room 2"], 26.4, R["wash room 2"])
    H.way(R["lounge"], R["nook"], 30.8, 37.75, 2.9)
    H.door(R["lounge"], R["office 213"], 6.6, R["office 213"], style="vision")
    H.door(R["lounge"], R["listening room"], ROUND[1], R["listening room"], w=0.95)
    H.door(R["lounge"], R["meeting room 218"], 16.6, R["meeting room 218"], style="vision")
    H.door(R["passage"], R["classroom 206"], 23.4, R["classroom 206"], style="vision")
    H.door(R["passage"], R["classroom 207"], 26.0, R["classroom 207"], style="vision")
    H.door(R["passage"], R["stair hall 2"], 25.2, R["stair hall 2"], style="vision")
    I.shut_door(R["stair hall 2"], "right", 25.2, leaf="th_steel", frame="th_black", style="flush", sign="UP")   # the floors above are closed
    I.shut_door(R["nook"], "back", 36.6, leaf="th_oak", frame="th_black", style="flush")                          # and what lies west of here


def mushroom(H, r, u, v, R=0.30):
    """A round column of bare concrete that opens into the slab."""
    m, h = r.trim, r.y + r.h - 0.004
    m.lathe("th_mushroom", u, -v, [(R, r.y), (R, h - 0.75), (R + 0.42, h - 0.12), (R + 0.42, h)], n=14, caps=False)
    H.I.solid(r, [(u + R * math.cos(math.pi * k / 4), v + R * math.sin(math.pi * k / 4)) for k in range(8)], 0, 2.4)


def commons(H):
    I, r, rng = H.I, H.r["commons"], H.b.rng("commons")
    mushroom(H, r, LINE[1], 9.4)
    # white triangles under the slab
    s = 1.45
    y = r.y + r.h - 0.30
    for i in range(6):
        for j in range(11):
            u, v = 0.95 + s * i, 1.2 + s * j
            if math.dist((u + s / 2, v + s / 2), (LINE[1], 9.4)) < 1.5:
                continue
            a, b, c, d = (u, v), (u + s - 0.12, v), (u + s - 0.12, v + s - 0.12), (u, v + s - 0.12)
            for k, t in enumerate(((a, b, c), (a, c, d))):
                q = [Z(p, y + (0.16 if (n + k + i + j) % 3 == 0 else 0.0)) for n, p in enumerate(t)]
                face(r.trim, "th_baffle", q, (0, -1, 0))
    for i in range(4):
        for j in range(6):
            u, v = 1.65 + 2.6 * i, 2.0 + 2.95 * j
            if math.dist((u, v), (LINE[1], 9.4)) > 1.2:
                I.ceil_put(r, "th_can", u, v, drop=0.28)
                if (i + j) % 2 == 0:
                    I.light(r, u, v, r.h - 0.9, 1.3)
    # groups of round tables, a circle of chairs in the middle for whoever wants to talk
    H.around(r, "th_chair", 5.0, 9.4, 14, 2.5, TEAL)
    H.rug(r, 3.4, 7.8, 6.6, 11.0, "th_rug_teal", 0.7)
    for u, v in ((2.0, 2.4), (5.2, 2.4), (8.3, 2.6), (2.0, 5.2), (8.3, 5.4), (2.2, 13.8), (5.2, 14.2), (2.2, 16.6)):
        I.put(r, "th_table_round", u, v, 0, tint=WHITE)
        H.around(r, "th_chair", u, v, 4, 0.80, YELLOW if (u, v) in ((5.2, 2.4), (2.0, 5.2), (5.2, 14.2)) else TEAL, rng.uniform(0, 90))
    I.put(r, "lectern", 7.8, 14.6, 0), I.put(r, "whiteboard_mobile", 9.6, 13.3, 270)
    I.wall_put(r, "screen_projection_large", "back", 5.2), I.ceil_put(r, "projector", 5.2, 13.2, 180, drop=0.3)
    I.wall_put(r, "tv_wall", "right", 4.0), I.put(r, "credenza", 9.9, 6.6, 270, tint="#cda46c")
    for u, v in ((0.9, 0.95), (0.9, 9.4), (9.9, 0.95)):
        I.put(r, "plant_floor", u, v, 0)
    H.fittings(r, ("switch", "right", 7.2), ("exit_wall", "right", 7.0), ("extinguisher", "right", 2.0))


def hall(H):
    I, r = H.I, H.r["hall 2"]
    mushroom(H, r, LINE[2], 9.4), mushroom(H, r, 27.75, 9.4)
    # the long dark wall with its rows of pictures (landscapes and plain shapes, nobody's face)
    H.box(r, "th_aubergine", 13.1, 7.551, 0.1, 24.2, 7.60, 3.3, False)
    k = 0
    for i in range(12):
        for j in range(3):
            u, y = 13.6 + 0.92 * i, 0.95 + 0.62 * j
            art_on(H, r, u, 7.606, 180, 0.56 if (i + j) % 3 else 0.42, 0.42, f"row {k}", y)
            k += 1
    for u in every(13.4, 24.0, 1.8):
        I.ceil_put(r, "track_spots", u, 9.0, 0)
    H.words(r, "front", 12.0, 2.42, "209", 0.12, 0.6), H.words(r, "front", 27.4, 2.98, "211", 0.12, 0.6)
    for u, v, t in ((11.5, 14.2, 90), (11.5, 12.9, 90)):
        I.put(r, "th_armchair", u, v, t, tint=RED)
    I.put(r, "th_table_low", 11.6, 13.55, 0)
    for u, v, t, c in ((22.3, 12.6, 150, RED), (24.0, 12.4, 200, RED), (22.4, 14.9, 40, TEAL), (24.1, 15.0, 320, RED)):
        I.put(r, "th_armchair", u, v, t, tint=c)
    I.put(r, "table_coffee", 23.2, 13.7, 90, tint="#cda46c")
    H.rug(r, 21.4, 11.8, 25.0, 15.7, "th_rug_violet", 0.4)
    # tubes of black and gold that hang in the hole over the stair
    m = Mesh()
    top = r.y + r.h
    for i in range(16):
        a = 2.399 * i
        R = 0.28 + 0.045 * i
        u, v = 16.7 + R * math.cos(a), 14.0 + R * math.sin(a)
        y = top - 0.9 - 0.10 * ((i * 7) % 9)
        m.rod("th_black", Z((u, v), y + 0.62), Z((u, v), top), 0.005, 3), m.cyl("th_gilt" if i % 3 == 0 else "th_black", u, -v, y, y + 0.62, 0.035, n=6), m.cyl("th_warm", u, -v, y - 0.05, y, 0.028, n=6)
    m.cyl("th_black", 16.7, -14.0, top - 0.05, top - 0.004, 0.95, n=16)
    I.stair_runs.append((m, (r, H.r["great room"]))), I.light(r, 16.7, 14.0, r.h - 1.2, 1.6)
    for u, v in ((12.2, 9.4), (15.6, 9.6), (21.6, 9.6), (24.8, 10.4), (12.2, 17.2), (16.0, 17.1), (20.4, 17.1), (24.4, 17.1), (27.2, 13.4)):
        I.ceil_put(r, "th_can", u, v), I.light(r, u, v, r.h - 0.7, 1.05)
    I.put(r, "plant_floor", 26.9, 17.6, 0), I.put(r, "plant_floor", 11.2, 8.1, 0)
    H.fittings(r, ("extinguisher", "back", 25.55),)


def art_on(H, r, u, v, rot, w, h, seed, y):
    from ._thurman_ground import art
    art(H, r, u, v, rot, w, h, seed, y, "th_gilt" if hash_of(seed) % 3 == 0 else "th_baffle")


def hash_of(s):
    return sum(ord(c) * (i + 1) for i, c in enumerate(s))


def lounge(H):
    I, r, rng = H.I, H.r["lounge"], H.b.rng("lounge")
    # a rug as if painted with a wet brush
    m = Mesh()
    fields = [("th_rug_pale", 33.0, 11.6, 3.3, 3.0), ("th_rug_blue", 31.9, 12.6, 1.7, 1.5), ("th_rug_teal", 34.4, 12.4, 1.5, 1.7), ("th_rug_violet", 32.4, 10.3, 1.6, 1.2), ("th_rug_yellow", 34.3, 10.2, 1.2, 1.0), ("th_rug_teal", 31.2, 10.9, 0.8, 0.9), ("th_rug_blue", 33.6, 11.3, 0.8, 0.6)]
    for k, (mat, u, v, a, b) in enumerate(fields):
        n = 14
        q = [(1 + (0.0 if k == 0 else 0.16 * math.sin(3 * t + k * 1.7))) for t in [2 * math.pi * i / n for i in range(n)]]
        p = [(u + a * q[i] * math.cos(2 * math.pi * i / n), v + b * q[i] * math.sin(2 * math.pi * i / n)) for i in range(n)]
        y = r.y + 0.008 + 0.006 * k
        for i in range(n):
            face(m, mat, [Z((u, v), y), Z(p[i], y), Z(p[(i + 1) % n], y)], (0, 1, 0))
    I.stair_runs.append((m, (r,)))
    I.put(r, "sofa_modern", 33.0, 9.0, 180, tint=LEATHER), I.put(r, "sofa_modern", 33.0, 14.2, 0, tint=GREY), I.put(r, "sofa_modern", 30.0, 11.7, 90, tint=GREY)
    for v, t in ((10.8, RED), (12.4, RED)):
        I.put(r, "th_armchair", 35.4, v, 270 + rng.uniform(-14, 14), tint=t)
    I.put(r, "table_coffee", 32.7, 11.6, 0, tint="#cda46c"), I.put(r, "th_table_low", 34.0, 11.7, 90)
    # by the avenue: tables under the show window
    for u in (29.9, 32.4, 34.9):
        I.put(r, "th_table_square", u, 2.0, 0, tint="#cda46c")
        for s in (-1, 1):
            I.put(r, "th_chair", u + 0.72 * s, 2.0, 270 if s > 0 else 90, tint=TEAL if u != 32.4 else YELLOW)
    for u, c in ((30.4, BLUE), (32.0, RED), (33.6, BLUE)):
        I.put(r, "th_armchair", u, 5.4, 0, tint=c)
    I.put(r, "th_table_low", 31.2, 4.5, 90), I.put(r, "th_table_low", 32.8, 4.5, 90)
    for v in (2.4, 4.6):
        I.wall_put(r, "bookcase_low", "right", v, tint="#cda46c")
    hang(H, r, "right", 3.5, 1.8, 1.0, 1, 1.9)
    # birch before the listening room, one word, small recesses for cards
    H.box(r, "th_birch", 37.84, 8.0, 0.0, 37.898, 11.3, 3.4, False), H.box(r, "th_birch", 37.84, 12.6, 0.0, 37.898, 15.6, 3.4, False), H.box(r, "th_birch", 37.84, 11.3, 2.3, 37.898, 12.6, 3.4, False)
    H.words(r, "right", 9.65, 1.95, "LISTEN", 0.42, 2.6, "th_ink", 0.062)
    for i in range(6):
        for j in range(3):
            v, y = 13.0 + 0.4 * i, 1.2 + 0.32 * j
            H.box(r, "th_dim", 37.825, v, y, 37.842, v + 0.2, y + 0.13, False)
            if (i * 5 + j * 3) % 4:
                H.box(r, ("th_board", "th_rug_yellow", "th_rug_pale")[(i + j) % 3], 37.818, v + 0.04, y + 0.01, 37.828, v + 0.15, y + 0.16, False)
    for u in (30.2, 33.0, 35.8):
        for v in (2.4, 5.6, 8.6, 11.8, 15.0, 17.2):
            I.ceil_put(r, "th_can", u, v)
            if u == 33.0 or v in (2.4, 15.0):
                I.light(r, u, v, r.h - 0.7, 1.1)
    for u, v in ((29.0, 1.0), (37.3, 7.2), (29.1, 7.4)):
        I.put(r, "plant_floor", u, v, 0)
    H.words(r, "right", 16.6, 2.36, "218", 0.12, 0.6), H.words(r, "right", 6.6, 2.36, "213", 0.12, 0.6)
    H.fittings(r, ("switch", "right", 7.5), ("extinguisher", "right", 15.8))
    # the nook: a bench round the corner, a square table, a teal wall
    r = H.r["nook"]
    H.box(r, "th_teal", 30.652, 18.6, 0.1, 30.68, 22.69, r.h - 0.01, False)
    H.box(r, "th_oak", 30.69, 19.4, 0, 31.3, 22.68, 0.38), H.box(r, "th_felt", 30.69, 19.4, 0.38, 31.3, 22.68, 0.46)
    H.box(r, "th_oak", 31.31, 22.05, 0, 34.6, 22.68, 0.38), H.box(r, "th_felt", 31.31, 22.05, 0.38, 34.6, 22.68, 0.46)
    I.put(r, "th_table_square", 32.2, 21.1, 0, tint="#cda46c"), I.put(r, "th_table_square", 33.8, 21.1, 0, tint="#cda46c")
    for u, v, t in ((32.2, 20.35, 180), (33.8, 20.35, 180)):
        I.put(r, "th_chair", u, v, t, tint=YELLOW)
    hang(H, r, "back", 34.4, 1.5, 0.9, 1, 1.75), hang(H, r, "right", 20.6, 1.4, 1.1, 2, 1.7)
    for u in (32.4, 35.6):
        I.ceil_put(r, "th_drop", u, 21.0, tint="#d9a43c"), I.light(r, u, 20.8, 2.6, 1.1)
    I.put(r, "th_armchair", 36.9, 19.6, 270, tint=TEAL)


def listening(H):
    """Round, dim, a floor of cork; moss on the walls with green light on it, a couch along half of it, stools."""
    I, r = H.I, H.r["listening room"]
    c, R = ROUND, REACH
    P = lambda a, q: (c[0] + q * math.cos(math.radians(a)), c[1] + q * math.sin(math.radians(a)))
    m = r.trim
    cs = math.cos(math.pi / 12)
    for k in range(-5, 6):                                  # the sides but the one with the door (at 180)
        a, b = 30 * k - 15, 30 * k + 15
        n = P(30 * k, 1.0)
        o = (-(n[0] - c[0]), 0, n[1] - c[1])
        q0, q1 = (R - 0.05) / cs, (R - 0.05) / cs
        face(m, "th_moss", [Z(P(a, q0), r.y + 0.95), Z(P(b, q1), r.y + 0.95), Z(P(b, q1), r.y + 2.45), Z(P(a, q0), r.y + 2.45)], o)
        for j in range(3):                                  # paler cushions of it
            t, y, s = a + 5 + 9 * j, r.y + 1.2 + 0.38 * ((j * 2 + k) % 3), 0.20 + 0.03 * j
            q = (R - 0.075) / cs
            face(m, "th_moss_light", [Z(P(t, q), y), Z(P(t + 4, q), y - 0.12), Z(P(t + 8, q), y), Z(P(t + 7, q), y + s), Z(P(t + 2, q), y + s + 0.05)], o)
        for y0, y1, mat in ((0.0, 0.95, "th_oak"), (2.45, 2.49, "th_moss_glow")):
            face(m, mat, [Z(P(a, q0), r.y + y0), Z(P(b, q1), r.y + y0), Z(P(b, q1), r.y + y1), Z(P(a, q0), r.y + y1)], o)
    for k in range(-3, 3):                                  # the couch: six pieces of a ring
        a, b = 30 * k, 30 * k + 30
        for q0, q1, y0, y1, mat in ((1.75, 2.45, 0.0, 0.42, "th_felt"), (2.35, 2.55, 0.42, 0.86, "th_felt")):
            ring = [P(a, q0), P(a, q1), P(b, q1), P(b, q0)]
            m.prism(mat, [Z(p, 0)[::2] for p in ring], r.y + y0, r.y + y1)
            I.solid(r, ring, y0, y1)
    for a in (120, 150, 215, 245):
        I.put(r, "th_pouf", *P(a, 1.7), a, tint=("#b8743c", "#5f7f52")[a % 2])
    I.put(r, "th_table_low", c[0] - 0.1, c[1], 90)
    for a in (0, 90, 180, 270):
        I.ceil_put(r, "th_dot", *P(a + 45, 1.5))
    I.light(r, *c, 2.4, 2.2)
    for a in (0, 120, 240):
        I.light(r, *P(a, 1.6), 2.2, 0.9)


def classes(H):
    I, R = H.I, H.r
    for n, wall, tint in (("206", "th_green", "#e8e6e0"), ("207", "th_green", "#e8e6e0")):
        r = R[f"classroom {n}"]
        u0, v0, u1, v1 = r.rect
        m = (v0 + v1) / 2
        face(r.trim, wall, [Z((p, v1 - 0.006), r.y + q) for p, q in ((u0 + 0.01, 0.1), (u1 - 0.01, 0.1), (u1 - 0.01, r.h - 0.01), (u0 + 0.01, r.h - 0.01))], (0, 0, 1))
        # tables in a U, open towards the boards
        for u in (3.12, 4.67, 6.22):
            for v, t in ((v0 + 1.35, 0), (v1 - 1.35, 180)):
                I.put(r, "th_table_class", u, v, 0, tint=tint)
                for s in (-0.38, 0.38):
                    I.put(r, "th_chair_roll", u + s, v + (-0.62 if t == 0 else 0.62), 180 if t == 0 else 0, tint=WHITE)
        for v in (m - 0.78, m + 0.78):
            I.put(r, "th_table_class", 2.0, v, 90, tint=tint)
            for s in (-0.38, 0.38):
                I.put(r, "th_chair_roll", 1.38, v + s, 90, tint=WHITE)
        away = v0 + 1.9 if n == "206" else v1 - 2.2
        I.wall_put(r, "whiteboard_large", "right", away), I.put(r, "lectern_media", 9.3, m - 0.9 if n == "207" else m + 0.2, 270) if n == "206" else I.put(r, "lectern_media", 9.3, m + 0.1, 270)
        I.wall_put(r, "clock_wall", "front", 5.0), I.ceil_put(r, "projector", 6.6, m, 90)
        for u in (2.3, 5.4, 8.5):
            for v in (v0 + 1.6, v1 - 1.6):
                I.ceil_put(r, "troffer", u, v), I.light(r, u, v, r.h - 0.5, 0.85)
        I.wall_put(r, "bin_recycling", "front", 9.6, off=0.25)
        hang(H, r, "back", 5.0, 1.4, 0.9, 1, 1.75)
    r = R["classroom 209"]
    for u in (12.6, 14.6, 16.6):
        for v in (3.0, 4.6) if u > 12 else ():
            I.put(r, "th_table_class", u + 0.6, v, 90, tint="#e8e6e0")
            for s in (-0.38, 0.38):
                I.put(r, "th_chair_roll", u + 1.22 - 1.24, v + s, 90, tint=WHITE)
    for u in (13.2, 15.2, 17.2):
        I.put(r, "th_table_class", u, 1.4, 90, tint="#e8e6e0")
        for s in (-0.38, 0.38):
            I.put(r, "th_chair_roll", u - 0.62, 1.4 + s, 90, tint=WHITE)
    face(r.trim, "th_green", [Z((10.656, p), r.y + q) for p, q in ((V0 + 0.01, 0.1), (7.39, 0.1), (7.39, r.h - 0.01), (V0 + 0.01, r.h - 0.01))], (1, 0, 0))
    I.wall_put(r, "whiteboard_large", "right", 3.4), I.put(r, "lectern_media", 18.6, 6.0, 270), I.wall_put(r, "clock_wall", "back", 15.0), I.ceil_put(r, "projector", 15.8, 3.4, 90)
    hang(H, r, "left", 3.6, 1.5, 0.9, 1, 1.75), I.wall_put(r, "switch", "back", 12.9)
    for u in (12.6, 15.1, 17.7):
        for v in (2.2, 5.4):
            I.ceil_put(r, "troffer", u, v), I.light(r, u, v, r.h - 0.5, 0.85)


def meetings(H):
    I, R = H.I, H.r
    for n, wall, u, v, along in (("211", "th_teal", 24.0, 3.9, 0), ("218", "th_blue", 42.2, 18.9, 0)):
        r = R[f"meeting room {n}"]
        u0, v0, u1, v1 = r.rect
        side = (u0 + 0.006, 1) if n == "211" else (u1 - 0.006, -1)
        face(r.trim, wall, [Z((side[0], p), r.y + q) for p, q in ((v0 + 0.01, 0.1), (v1 - 0.01, 0.1), (v1 - 0.01, r.h - 0.01), (v0 + 0.01, r.h - 0.01))], (side[1], 0, 0))
        for s in (-1, 1):                                   # two halves of one long table, fourteen places
            I.put(r, "table_conference_small", u + 1.11 * s, v, 0, tint="#d8cdb8")
        for k in range(6):
            for s in (-1, 1):
                I.put(r, "th_chair_meet", u - 1.75 + 0.70 * k, v + 1.02 * s, 0 if s > 0 else 180, tint="#5a7088")
        for s in (-1, 1):
            I.put(r, "th_chair_meet", u + 2.6 * s, v, 270 if s > 0 else 90, tint="#5a7088")
        I.wall_put(r, "tv_wall", "left" if n == "211" else "right", v), I.wall_put(r, "whiteboard", "right" if n == "211" else "left", 4.6 if n == "211" else 20.2)
        I.put(r, "credenza", u0 + 0.9 if n == "211" else 45.0, v1 - 0.3, 0, tint="#cda46c")
        for a in (-2.2, 0.4, 2.8):
            for c in (-1.7, 1.7):
                if r.holds((u + a, v + c)):
                    I.ceil_put(r, "troffer", u + a, v + c), I.light(r, u + a, v + c, r.h - 0.5, 0.85)
        I.wall_put(r, "clock_wall", "back" if n == "211" else "front", u - 0.9)
    r = R["meeting room 218"]
    hang(H, r, "front", 42.8, 1.6, 1.0, 1, 1.75), I.put(r, "plant_floor", 38.6, 22.1, 0)


def offices(H):
    I, R = H.I, H.r
    for n, desks in (("215", ((13.7, 20.6, 90), (16.9, 21.0, 270))), ("216", ((19.3, 21.2, 90), (22.2, 20.4, 270))), ("213", ((39.6, 2.6, 90), (42.0, 2.6, 270), (44.6, 2.6, 270), (39.6, 5.6, 90), (44.6, 5.8, 270)))):
        r = R[f"office {n}"]
        u0, v0, u1, v1 = r.rect
        for u, v, t in desks:
            s = 1 if t == 90 else -1
            I.put(r, "desk_office", u, v, t, tint="#d8cdb8"), I.put(r, "chair_task", u + 0.75 * s, v, t + 180, tint=INK)
            I.put(r, "computer_set", u - 0.08 * s, v, t, y=0.74, loose=True)
        I.wall_put(r, "bookcase_wide", "back", (u0 + u1) / 2 - 0.4, tint="#cda46c") if n != "213" else I.wall_put(r, "bookcase_wide", "right", 4.2, tint="#cda46c")
        I.wall_put(r, "cabinet_lateral", "back", u1 - 0.8 if n != "213" else 40.0)
        for u in every(u0, u1, 2.7):
            for v in every(v0, v1, 3.2):
                I.ceil_put(r, "troffer", u, v), I.light(r, u, v, r.h - 0.5, 0.8)
        I.put(r, "plant_floor", u0 + 0.45 if n != "213" else 45.5, v1 - 0.45 if n != "213" else 8.1, 0)
        hang(H, r, "left" if n != "213" else "back", (v0 + v1) / 2 - 1.2 if n != "213" else 42.6, 0.9 if n != "213" else 1.6, 0.8, 1, 1.75)
    wash(H, "wash room 2")
    r = R["passage"]
    for v in every(18.6, 31.0, 2.5):
        I.ceil_put(r, "th_line", 11.6, v, 90), I.light(r, 11.6, v, r.h - 0.5, 0.9)
    for v, text in ((23.4, "206"), (26.0, "207")):
        H.words(r, "left", v, 2.36, text, 0.12, 0.6)
    hang(H, r, "back", 11.6, 1.1, 1.3, 1), hang(H, r, "right", 21.0, 1.6, 1.0, 2), hang(H, r, "right", 29.0, 1.6, 1.0, 3), hang(H, r, "left", 20.6, 1.4, 1.0, 4), hang(H, r, "left", 29.0, 1.4, 1.0, 5)
    H.words(r, "right", 25.2, 2.36, "STAIRS", 0.10, 0.8)
    I.wall_put(r, "extinguisher", "right", 24.1)
    r = R["stair hall 2"]
    I.ceil_put(r, "th_dot", 14.5, 25.2), I.light(r, 14.5, 25.2, r.h - 0.5, 1.2), I.light(r, 15.9, 29.5, r.h - 0.5, 0.9), I.ceil_put(r, "th_dot", 15.9, 29.5)
    H.words(r, "right", 26.5, 1.75, "FLOOR 2", 0.16, 1.0)


def build(H):
    commons(H), hall(H), lounge(H), listening(H), classes(H), meetings(H), offices(H)
