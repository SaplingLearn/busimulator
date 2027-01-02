"""The rooms of cds.py: their outlines and openings (shell), the seat steps and the black stairs (stairs), and what stands on
the first and on the second floor. Sources and what is estimated: refs/survey/cds-inside.md."""
import math

from ._cds_kit import face
from ._mesh import Mesh
from .cds import BLUE, CEIL0, CEIL1, CHAIR, EDGE, FR, G, PINK, RED, SKY, SL, SLOT, SPARK, ST, TEAL, UP, WH, WHITE, Z, offset, seat_y, slope, step_y

# ---- outlines ---------------------------------------------------------------------------------------

NORTH, SOUTH, WEST, EAST = 36.21, 0.0, 0.03, 87.07       # the podium's outer faces
S0, S1 = 0.42, 5.42                                      # the seat steps from the street's glass to the slot
LOW = 3.9                                                # where the low steps begin
WC_L = [(61.7, 14.45), (64.66, 14.45), (64.66, 16.75), (65.9, 16.75), (65.9, 21.8), (61.7, 21.8)]
WC_R = [(67.44, 14.45), (70.9, 14.45), (70.9, 21.8), (66.05, 21.8), (66.05, 16.75), (67.44, 16.75)]
OFFICES = [(0.42, 4.0), (4.12, 7.4), (7.52, 10.94), (11.18, 14.35), (14.47, 17.8), (17.92, 21.3), (21.42, 24.8), (24.92, 28.48)]


def shell(H):
    I, cell = H.I, H.cell
    # ---- first floor
    edge = offset(SLOT, G)
    lobby = cell("lobby", 0, [
        (6.3, 5.5), (8.42, 5.5), (8.42, 8.08), (13.08, 8.08), (13.08, 5.5), *[(*p, ST) for p in edge], (60.48, 5.5, SL), (60.48, S0), (66.4, S0, SL), (66.4, 10.2, SL),
        (79.95, 10.2), (79.95, 9.82), (84.95, 9.82), (84.95, 17.2), (84.3, 17.85), (80.3, 17.85, SL), (80.3, 14.3, SL), (67.3, 14.3, SL), (67.3, 16.6, SL), (64.8, 16.6, SL), (64.8, 14.3, SL),
        (61.55, 14.3, SL), (61.55, 13.5, SL), (52.6, 13.5, SL), (52.6, 19.0), (50.2, 19.0), (50.2, 21.9), (49.03, 21.9), (49.03, 13.4), (36.02, 13.4), (36.02, 20.9, SL), (30.25, 20.9, SL), (30.25, 13.5, SL),
        (13.75, 13.5, SL), (13.75, 23.2, SL), (14.6, 23.2, "cds_bronze"), (14.6, 29.35, SL), (21.2, 29.35, SL), (21.2, 30.95, SL), (13.6, 30.95, SL), (13.6, 30.42), (6.7, 30.42), (5.62, 29.3), (5.62, 6.2)], h=CEIL0)
    slot = cell("open slot", 0, [(15.5, 5.5), (36.44, 5.5), (36.44, 10.4), (34.0, 10.4), (16.1, 7.1), (15.5, 6.5)], h=CEIL1, wall=ST)
    front = cell("front hall", 0, (36.5, 5.5, 48.95, 10.4), h=SKY, wall=ST)
    hall = cell("atrium", 0, [(36.1, 13.48), (48.95, 13.48, WH), (48.95, 21.9, FR), (36.1, 21.9, "cds_oak")], h=SKY, wall=ST)
    # the seat steps, from the bottom at the east end to the top in the west
    seats = [cell("seat steps 1", 0, (49.03, S0, 60.4, S1), h=CEIL0, wall="cds_oak"), cell("seat steps 2", 0, (41.33, S0, 48.95, S1), h=SKY, wall="cds_oak"),
             cell("seat steps 3", 0, (36.5, S0, 41.27, S1), y=step_y(15), h=SKY - step_y(15), wall="cds_oak"),
             cell("seat steps 4", 0, (30.53, S0, 36.44, S1), y=step_y(15), h=CEIL1 - step_y(15), wall="cds_oak"),
             cell("seat steps 5", 0, (17.28, S0, 30.47, S1), y=step_y(24), h=CEIL1 - step_y(24), wall="cds_oak")]
    ves = [cell("south vestibule", 0, (8.5, 5.5, 13.0, 8.0), h=3.4, ceil="cds_steel"), cell("east vestibule", 0, [(79.97, 5.38), (84.3, 5.38), (84.88, 5.96), (84.88, 9.72), (79.97, 9.72)], h=3.4, ceil="cds_steel"),
           cell("court vestibule", 0, (50.3, 19.1, 52.5, 21.88), h=3.4, ceil="cds_steel"), cell("north vestibule", 0, (13.55, 31.07, 16.4, 34.7), h=3.4, ceil="cds_steel", wall=SL)]
    lifts0 = cell("lift hall 1", 0, (13.87, 17.05, 30.13, 19.4), h=3.3, wall="cds_bronze", ceil="cds_bronze")
    room101 = cell("classroom 101", 0, [(66.55, S0), (79.83, S0, WH), (79.83, 10.05, "cds_board"), (66.55, 10.05, "cds_board")], h=4.6, floor="cds_carpet")
    seminar = cell("seminar room 102", 0, [(53.5, 13.62, SL), (61.4, 13.62, "cds_board"), (61.4, 21.88), (52.72, 21.88), (52.72, 14.4, SL)], h=4.4, floor="cds_carpet")
    wash = dict(floor="tile_grey", wall="tile_white", ceil="ceiling_white")
    wc = [cell("washroom 1 west", 0, WC_L, h=2.8, **wash), cell("washroom 1 east", 0, WC_R, h=2.8, **wash)]
    # ---- second floor
    con = dict(floor="cds_concrete")
    up = cell("concourse", 1, [
        (0.42, S0), (17.2, S0, ST), (17.2, S1, ST), (15.42, S1, ST), *[(*p, ST) for p in edge[1:-1]], (49.03, 10.35, SL), (86.67, 10.35), (86.67, 13.3, SL), (79.2, 13.3, SL), (79.2, 14.3, SL), (67.3, 14.3, SL), (67.3, 16.6, SL),
        (64.8, 16.6, SL), (64.8, 14.3, SL), (49.03, 14.3, ST), (49.03, 13.4, ST), (36.02, 13.4, ST), (36.02, 20.9, SL), (32.0, 20.9, SL), (32.0, 22.9), (30.25, 22.9, SL), (30.25, 13.5, SL), (13.4, 13.5, SL), (13.4, 15.55),
        *SPARK], h=CEIL1 - UP, **con)
    spark = cell("project floor", 1, [*offset(SPARK, -0.1)[::-1][:-1], (11.55, 14.5, SL), (6.73, 14.5), (6.73, 28.42, SL), (11.0, 28.42), (11.0, 31.0), (0.42, 31.0)], **con)
    meet = [cell(f"meeting room {n}", 1, [(6.85, v0, SL if n == 1 else "cds_board"), (11.53, v0), (11.53, v1, "cds_board"), (6.85, v1)], h=3.4, floor="cds_carpet", ceil="ceiling_white") for n, v0, v1 in ((1, 14.62, 21.2), (2, 21.32, 24.85), (3, 24.97, 28.3))]
    back = cell("north corridor", 1, [(11.65, 15.67), (13.35, 15.67, SL), (13.35, 29.6, SL), (29.9, 29.6, SL), (29.9, 23.02), (32.0, 23.02, SL), (32.0, 35.8), (28.6, 35.8, WH), (28.6, 31.0), (11.12, 31.0), (11.12, 28.42, SL), (11.65, 28.42)], h=3.6, wall=FR, ceil="ceiling_white", **con)
    office = [cell(f"office {i + 1}", 1, [(a, 31.12), (c, 31.12, WH), (c, 35.8), (a, 35.8, WH)], h=3.3, floor="cds_carpet", ceil="ceiling_white") for i, (a, c) in enumerate(OFFICES)]
    works = cell("workshop", 1, [(32.12, 24.2, WH), (39.68, 24.2), (39.68, 35.8), (32.12, 35.8, WH)], h=4.4, **con)
    lifts1 = cell("lift hall 2", 1, (20.1, 17.05, 30.13, 19.4), h=3.3, wall="cds_bronze", ceil="cds_bronze", **con)
    study = cell("study room 203", 1, [(49.07, 14.42, SL), (60.95, 14.42, "cds_board"), (60.95, 21.88), (49.07, 21.88)], **con)
    rooms = [cell(f"classroom {n}", 1, [(a, S0), (c, S0, "cds_board"), (c, 10.2, "cds_board"), (a, 10.2, side)], h=4.6, floor="cds_carpet") for n, a, c, side in ((204, 49.07, 61.72, FR), (205, 61.85, 74.1, "cds_board"), (206, 74.23, 86.67, "cds_board"))]
    comp = cell("computer room 207", 1, [(79.35, 13.42, WH), (86.67, 13.42), (86.67, 21.88), (79.35, 21.88, "cds_board")], h=3.6, floor="cds_carpet", ceil="ceiling_white")
    wc2 = [cell("washroom 2 west", 1, WC_L, h=2.8, **wash), cell("washroom 2 east", 1, WC_R, h=2.8, **wash)]

    # ---- one open space
    top0, top1 = CEIL0 - 0.01, CEIL1 - 0.01
    H.join(lobby, slot, 0, top0), H.join(lobby, front, 0, top0), H.join(lobby, hall, 0, top0), H.join(slot, front, 0, top1)
    H.join(slot, up, UP, top1), H.join(front, up, UP, top1), H.join(hall, up, UP, top1, lambda u, v: u < 37 or u > 48.96)
    for u0, u1 in ((36.1, 38.15), (38.15, 40.9), (40.9, 48.95)):          # the black stair comes up in the middle one
        H.hole(hall, up, 0, next(f for e, f, *_ in H.shared(hall, up) if e == 0), u0 - 36.1, u1 - 36.1, UP, top1, more=(u0 > 37, u1 < 48))
    H.join(seats[0], lobby, 0, top0, lambda u, v: u > 60)
    tops = [top0, SKY - 0.02, SKY - 0.02, top1, top1]
    for i, (a, c) in enumerate(zip(seats, seats[1:])):                    # from one piece of the steps to the next, at the higher of the two levels
        u = c.rect[2]
        n = next(n for n in range(12) if EDGE[n + 1] < u - 0.05)
        k = next(k for k in range(36) if 59.3 - 1.2 * (k + 1) < u - 0.05)
        for v0, v1, y in ((S0, LOW, seat_y(n)), (LOW, S1, step_y(k))):
            e, f, lo, hi = H.shared(a, c)[0]
            x = a.edge(e)[0][1]
            s0, s1 = sorted((abs(v0 - x), abs(v1 - x)))
            H.hole(a, c, e, f, s0, s1, y, min(tops[i], tops[i + 1]), "cds_oak", more=(abs(s0 - abs(LOW - x)) < 1e-6, abs(s1 - abs(LOW - x)) < 1e-6))
    H.join(seats[4], up, UP, top1, lambda u, v: v < 5.3)
    beside = {0: [lobby], 1: [front], 2: [front], 3: [slot], 4: [slot]}
    for i, r in enumerate(seats):                                         # over their black flank one looks into the slot
        u0, _, u1, _ = r.rect
        for o in beside[i]:
            for n in range(12):
                a, z = max(u0, EDGE[n + 1] if n < 11 else 17.0), min(u1, EDGE[n])
                hits = [(e, f, lo, hi) for e, f, lo, hi in H.shared(r, o) if abs(r.edge(e)[3][0]) > 0.9]
                if z - a > 0.3 and hits:
                    e, f, lo, hi = hits[0]
                    x = r.edge(e)[0][0]
                    s0, s1 = sorted((x - a, x - z))
                    H.hole(r, o, e, f, max(lo, s0), min(hi, s1), seat_y(n), tops[i], more=(s0 > lo + 0.01, s1 < hi - 0.01))

    # ---- doors: the street, the vestibules, the rooms
    for d in H.b.doors:
        if d.glazed:
            r = ves[0] if d.v < 8 and d.u < 20 else ves[1] if d.u > 78 else ves[2] if 45 < d.u < 56 else ves[3]
            I.entry(r, d, frame=FR, leaf=FR)
    if not any(d.glazed for d in H.b.doors):                              # facades.json from before the glazed pairs were recorded in it
        for r, wall, ats in ((ves[0], "front", (9.56, 11.64)), (ves[1], "front", (81.3, 83.38)), (ves[2], "back", (51.2,)), (ves[3], "left", (33.4,))):
            for at in ats:
                I.entry(r, wall=wall, at=at, w=1.96, h=2.75, leaves=2, style="glass", glazed=1.0, frame=FR, leaf=FR)
    wide = lambda *at: [(x, 1.9, 2, lobby) for x in at]
    H.glass(ves[0], lobby, 3.38, wide(9.62, 11.88)), H.glass(ves[1], lobby, 3.38, wide(81.3, 83.4)), H.glass(ves[2], lobby, 3.38, wide(51.4))
    I.door(ves[3], lobby, at=15.4, w=1.0, h=2.3, leaf=FR, glazed=1.0, frame=FR, style="glass", into=lobby)
    H.join(lifts0, lobby, 0, 3.28, mat="cds_bronze"), H.join(lifts1, up, UP, UP + 3.28, mat="cds_bronze")
    I.door(lobby, room101, at=67.6, w=0.95, h=2.4, leaf="door_oak", glazed=0.0, frame=FR, style="vision", into=room101)
    I.door(lobby, room101, at=78.3, w=0.95, h=2.4, leaf="door_oak", frame=FR, style="vision", into=room101)
    H.glass(seminar, lobby, 4.38, (), lambda u, v: u < 53)
    I.door(seminar, lobby, at=54.6, w=0.95, h=2.4, leaf="door_oak", frame=FR, style="vision", into=seminar)
    for r, w in ((lobby, wc), (up, wc2)):
        I.door(r, w[0], at=15.6, w=0.95, h=2.1, leaf="door_oak", frame=FR, style="flush", into=w[0])
        I.door(r, w[1], at=15.6, w=0.95, h=2.1, leaf="door_oak", frame=FR, style="flush", into=w[1])
    # second floor
    H.glass(up, spark, CEIL1 - 0.02, [(1.75, 0.95, 1, spark)], h=2.5)
    H.glass(up, back, UP + 3.58, [(12.5, 1.5, 2, back), (31.1, 1.6, 2, back)])
    H.glass(spark, back, UP + 3.58, [(29.9, 1.7, 2, back)])
    west = lambda u, v: u < 7
    H.glass(meet[0], spark, UP + 3.38, [(15.5, 0.95, 1, meet[0])], west), H.glass(meet[1], spark, UP + 3.38, [(22.2, 0.95, 1, meet[1])], west), H.glass(meet[2], spark, UP + 3.38, [(25.9, 0.95, 1, meet[2])], west)
    for r in meet:
        H.glass(r, back, UP + 3.38, only=lambda u, v: u > 11.5)
    for r in office:
        u0, _, u1, _ = r.rect
        H.glass(r, spark if u1 < 11 else back, UP + 3.28, [(u1 - 0.75, 0.95, 1, r)], lambda u, v: v < 31.3, h=2.3, step=1.2)
    I.door(back, works, at=33.9, w=0.95, h=2.3, leaf=FR, glazed=1.0, frame=FR, style="glass", into=works)
    e, f, *_ = H.shared(back, works)[0]
    v = back.edge(e)[0][1]
    H.pane(H.hole(back, works, e, f, *sorted((abs(v - 25.0), abs(v - 30.6))), UP + 1.0, UP + 3.4, FR), 1.4, dots=False)
    H.glass(study, hall, CEIL1 - 0.02)
    I.door(up, study, at=60.0, w=0.95, h=2.4, leaf="door_oak", frame=FR, style="vision", into=study)
    H.glass(rooms[0], front, UP + 4.58), H.glass(rooms[0], seats[1], UP + 4.58)
    for r, ats in zip(rooms, ((51.4, 60.4), (63.2, 72.8), (75.6, 85.0))):
        for at in ats:
            I.door(up, r, at=at, w=0.95, h=2.4, leaf="door_oak", frame=FR, style="vision", into=r)
    I.door(rooms[1], rooms[2], at=1.6, w=0.9, h=2.1, leaf="door_oak", frame=FR, style="flush", into=rooms[1])
    I.door(up, comp, at=80.4, w=0.95, h=2.4, leaf="door_oak", frame=FR, style="vision", into=comp)

    # ---- the doors that stay shut (the lifts: below)
    for r, wall, ats, mat in ((lifts0, "back", (17.6, 19.3), "cds_bronze"), (lifts0, "front", (15.0,), "cds_bronze"), (lobby, "back", (78.3,), "door_oak"), (up, "back", (78.0,), "door_oak"), (lobby, "right", (30.15,), "door_steel"),
                              (lobby, "back", (18.0,), "door_oak"), (back, "front", (14.6, 23.0), "door_oak"), (lobby, "back", (30.95, 31.95), "door_oak")):
        for at in ats:
            try:
                I.shut_door(r, wall, at=at, w=0.9, h=2.2, leaf=mat, frame=FR, style="flush")
            except Exception as e:                                        # noqa: BLE001
                I.warnings.append(f"shut door {r.name} {wall} {at}: {e}")
    glazing(H, seats)


def lifts(H, stops=()):
    """Three on either side of the hall, which go on to the rooms of `stops`, [(floor, room), ...]; two in the east, between the first two floors."""
    I, R = H.I, H.r
    for i, u in enumerate((22.3, 25.3, 28.3)):
        for name, wall, v0, v1 in (("N", "front", 19.75, 21.45), ("S", "back", 15.0, 16.7)):
            I.lift((u - 0.95, v0, u + 0.95, v1), [(k, r, wall) for k, r in ((0, R["lift hall 1"]), (1, R["lift hall 2"]), *stops)], f"{name}{i + 1}")
    for i, u in enumerate((72.8, 75.4)):
        I.lift((u - 0.95, 14.65, u + 0.95, 16.4), [(0, R["lobby"], "front"), (1, R["concourse"], "front")], f"E{i + 1}")


def glazing(H, seats):
    """The outer walls: glass from slab to slab, cut to the rooms behind."""
    w = H.window
    y0, y1 = 0.19, 4.94
    for lo, hi in ((6.45, 8.3), (13.25, 15.3)):                           # the lobby on the avenue
        w("s", 5.22, lo, hi, y0, y1)
    for k in range(8):                                                 # under the seat steps, as far as the glass of the outside goes (u 28.35)
        lo, hi = 15.65 + 1.7 * k, min(15.65 + 1.7 * k + 1.62, 28.3)
        top = min(y1, slope(hi) - 0.55, step_y(24) - 0.12 if hi > 17.2 else y1)   # it ends at their black underside
        if hi - lo > 0.6:
            w("s", 5.08 - 0.004 * k, lo, hi, y0, top, 2)
    for lo, hi in ((30.7, 33.5), (33.58, 36.35), (36.6, 38.85), (38.93, 41.15)):   # and on beside the open slot and the front hall
        w("s", 4.99, lo, hi, y0, min(slope(hi) - 0.55, step_y(15) - 0.14), 2)
    w("s", 0.0, 60.6, 66.3, y0, y1), w("s", 0.0, 66.7, 79.7, y0, 4.5)
    w("e", 80.25, 0.6, 4.8, y0, 4.5), w("e", 85.35, 5.55, 9.55, y0, 3.3)       # the classroom and the vestibule at the east end
    for lo, hi in ((6.4, 11.0), (11.1, 15.7), (15.8, 20.4), (20.5, 25.0), (25.1, 29.2)):
        w("w", 5.27, lo, hi, y0, y1)
    w("n", 30.79, 6.9, 13.4, y0, y1)
    w("e", 85.35, 9.95, 17.1, y0, y1), w("n", 22.22, 53.0, 61.1, y0, 4.3)
    w("n", 22.22, 49.1, 50.03, y0, y1)
    for f, at in ((315, (5.55, 5.45)), (225, (5.6, 30.4)), (135, (85.0, 17.95)), (45, (85.05, 5.15))):          # the round corners
        w(f, at, -0.36, 0.36, y0, 3.3 if f == 45 else y1)
    w("w", 41.2, 0.5, 4.75, y0, seat_y(4) - 0.05)                          # the end of the steps, where the glass comes forward to the street
    # the seat steps and the street: from the slatted underside of the outside, so that one sees the oak ends of the steps, up to the ceiling
    for i, r in enumerate(seats):
        a, _, z, _ = r.rect
        for n in range(12):
            lo, hi = max(a, EDGE[n + 1] if n < 11 else 17.0) + 0.05, min(z, EDGE[n]) - 0.05
            if hi - lo > 0.5:
                w("s", 0.0, lo, hi, max(r.y + 0.03, 0.19, 5.13 - 0.142 * (hi - 16.3)), CEIL0 - 0.06 if i == 0 else CEIL1 - 0.1)
        if i in (1, 2):                                                   # the two upper floors of the front hall
            for f in (10.5, 15.9):
                w("s", 0.0, a + 0.05, z - 0.05, f, f + 4.9)
    # the atrium on the court
    w("n", 22.22, 40.5, 48.8, y0, CEIL0), w("n", 22.22, 40.5, 48.8, UP, CEIL1 - 0.1)
    for f in (10.5, 15.9):
        w("n", 22.22, 40.5, 48.8, f, f + 4.9)
    # second floor
    y0, y1 = UP + 0.12, CEIL1 - 0.1
    w("s", 0.0, 0.5, 8.7, y0, y1), w("s", 0.0, 8.8, 17.1, y0, y1)
    w("w", 0.0, 0.5, 9.25, y0, y1)
    for lo, hi in ((9.6, 14.8), (14.9, 20.1), (20.2, 25.4), (25.5, 30.9)):
        w("w", 0.0, lo, hi, y0, y1)
    w("w", 0.0, 31.25, 35.7, y0, UP + 3.2)
    for a, z in ((49.2, 61.6), (61.95, 74.0), (74.35, 86.6)):
        w("s", 0.0, a, z, y0, UP + 4.5)
    for a, z in OFFICES:
        w("n", NORTH, a + 0.05, z - 0.05, y0, UP + 3.2, 1.8, 0.38)
    w("n", NORTH, 28.7, 31.9, y0, UP + 3.5, 1.8, 0.38), w("n", NORTH, 32.2, 39.6, y0, UP + 4.3, 1.8, 0.38)
    w("e", 40.28, 24.3, 35.7, y0, UP + 4.3, 1.8, 0.38)
    w("n", 22.22, 49.2, 60.8, y0, y1, 1.8, 0.38), w("n", 22.22, 79.5, 86.6, y0, UP + 3.5, 1.8, 0.38)
    w("e", EAST, 0.6, 10.1, y0, UP + 4.5, 1.8, 0.38), w("e", EAST, 10.45, 13.2, y0, y1, 1.8, 0.38), w("e", EAST, 13.55, 21.8, y0, UP + 3.5, 1.8, 0.38)


def stairs(H):
    I, R = H.I, H.r
    lobby, slot, front, hall, up = (R[n] for n in ("lobby", "open slot", "front hall", "atrium", "concourse"))
    seats = [R[f"seat steps {i}"] for i in range(1, 6)]
    # ---- the seat steps: oak terraces, and low stone steps along their north side
    for i, r in enumerate(seats):
        a, _, z, _ = r.rect
        for n in range(12):
            lo, hi = max(a, EDGE[n + 1] if n < 11 else a), min(z, EDGE[n])
            if hi - lo > 0.02 and seat_y(n) > r.y + 0.01:
                I.platform(r, (lo, S0, hi, LOW), seat_y(n), "cds_oak_floor", "cds_oak")
        for k in range(36):
            lo, hi = max(a, 59.3 - 1.2 * (k + 1)), min(z, 59.3 - 1.2 * k)
            if k == 35:
                lo = a
            if hi - lo > 0.02 and step_y(k) > r.y + 0.01:
                I.platform(r, (lo, LOW, hi, S1), step_y(k), "cds_tread", "cds_tread")
        m = Mesh()                                                        # the black flank goes on up as a guard, along the slope
        lo, hi = a, min(z, 59.3)
        if hi > lo:
            H.guard(m, (hi, S1 - 0.09), (lo, S1 - 0.09), slope(hi) - 0.15, slope(lo) - 0.15, (0, 1), below=0.15, h=1.1, rail=True)
        for k in range(12):                                               # thin steel handrails between the seats and the low steps
            for u in ((EDGE[k] - 0.15, EDGE[k] - 1.5),):
                if a < u[1] and u[0] < z:
                    y = seat_y(k)
                    for q in u:
                        m.rod("steel", Z((q, LOW + 0.06), y - 0.1), Z((q, LOW + 0.06), y + 0.86), 0.016, 5)
                    m.rod("steel", Z((u[0] + 0.12, LOW + 0.06), y + 0.86), Z((u[1] - 0.12, LOW + 0.06), y + 0.86), 0.019, 5, True)
        I.stair_runs.append((m, (r, slot if i > 2 else front if i else lobby)))
        if i == 4:                                                        # their underside over the sidewalk, as one sees it from the lobby
            m, y, w, e = Mesh(), r.y - 0.03, a - 0.05, z + 0.05
            face(m, ST, [Z((w, 0.05), y), Z((e, 0.05), y), Z((e, 5.05), y), Z((w, 5.05), y)], (0, -1, 0))
            face(m, ST, [Z((w, 5.05), y), Z((e, 5.05), y), Z((e, 5.05), slope(e) - 0.35), Z((w, 5.05), slope(w) - 0.35)], (0, 0, -1))
            face(m, ST, [Z((w, 0.05), y), Z((w, 5.05), y), Z((w, 5.05), UP - 0.1), Z((w, 0.05), UP - 0.1)], (-1, 0, 0))
            I.stair_runs.append((m, (slot, lobby)))

    # ---- the black stair of the atrium: two wings from the first floor meet on a round landing, one flight goes on up
    half, q = UP / 2, math.sqrt(0.5)
    m = Mesh()
    d3, L3, w3 = (-q, -q), 6.72, 1.9
    foot3 = (45.15, 19.10)
    turn = [(48.1, 19.4), (47.75, 20.3), (47.05, 21.1), (46.1, 21.5)]
    ring = [(44.48, 19.77), (45.82, 18.43), (48.1, 18.43), *turn, (44.10, 21.5)]
    H.deck(m, ring, half)
    dw, Lw = (0.9767, 0.2145), 6.7
    head = ((44.48 + 44.10) / 2, (19.77 + 21.5) / 2)
    H.flight(m, (head[0] - dw[0] * Lw, head[1] - dw[1] * Lw), dw, Lw, 1.77, 0.0, half, 16)
    H.flight(m, (47.1, 13.83), (0.0, 1.0), 4.6, 1.95, 0.0, half, 16)
    H.flight(m, foot3, d3, L3, w3, half, UP, 16)
    pts = [(48.1, 18.43), *turn, (44.10, 21.5)]
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        H.guard(m, a, b, half, half, ((b[1] - a[1]) / L, -(b[0] - a[0]) / L), below=0.30, rail=True)
    H.guard(m, (45.86, 18.43), (46.1, 18.43), half, half, (0, -1), below=0.30)
    c = (foot3[0] + d3[0] * L3, foot3[1] + d3[1] * L3)                    # where the last flight reaches the second floor
    r = (d3[1], -d3[0])
    p, s = (c[0] + r[0] * w3 / 2, c[1] + r[1] * w3 / 2), (c[0] - r[0] * w3 / 2, c[1] - r[1] * w3 / 2)
    e = p[1] - 13.5
    H.deck(m, [(p[0] - e, 13.5), (s[0], 13.5) if s[1] > 13.5 else (s[0], 13.5), p] if abs(s[1] - 13.5) < 0.08 else [(p[0] - e, 13.5), (s[0], 13.5), s, p], UP)
    H.guard(m, p, (p[0] - e, 13.5), UP, UP, (-q, q), below=0.30, rail=True)
    I.stair_runs.append((m, (hall, up, lobby)))
    m = Mesh()                                                            # the other two openings of the atrium
    for a, b in (((36.02, 13.31), (p[0] - e - 0.02, 13.31)), ((s[0] + 0.02, 13.31), (49.03, 13.31))):
        H.guard(m, a, b, UP, UP, (0, 1))
    I.stair_runs.append((m, (up, hall)))
    H.edge_guard(up, hall, UP, lambda u, v: v > 13.45 and u > 48)
    # towards the lounge: an open railing of thin black bars
    m = Mesh()
    I._rail(m, (35.95, 13.45), (35.95, 20.85), UP, UP, "iron", 1.08)
    I._fence((35.95, 13.45), (35.95, 20.85), UP - 0.3, UP + 1.08)
    I.stair_runs.append((m, (up, hall)))

    # ---- the slot: guards along the second floor, open where the next flight begins
    H.edge_guard(up, slot, UP)
    H.edge_guard(up, front, UP, lambda u, v: v > 8, skip=[(46.0, 48.4)])
    m = Mesh()                                                            # the flight to the third floor, which stays closed
    f0 = (46.77, 9.71)
    H.deck(m, [(46.1, 10.38), (47.44, 9.04), (48.4, 10.38)], UP)
    P = H.flight(m, f0, d3, 5.76, 1.9, UP, UP + 2.61, 16, walk=False)
    a, b = P(5.76, 0.95), P(5.76, -0.95)
    out = [b, (42.0, 3.75), (40.6, 2.95), (39.0, 3.0), (37.7, 3.8), (37.1, 5.4)]
    inn = [(39.0, 5.4), (39.35, 4.75), (40.1, 4.6), (40.8, 5.05), a]
    H.deck(m, out + inn, UP + 2.61, walk=False)
    for line in (out, inn):
        for g, h in zip(line, line[1:]):
            L = math.dist(g, h)
            H.guard(m, g, h, UP + 2.61, UP + 2.61, (-(h[1] - g[1]) / L * -1, (h[0] - g[0]) / L * -1), below=0.30, solid=False)
    H.flight(m, (38.05, 5.4), (0.0, 1.0), 4.7, 1.9, UP + 2.61, UP + 5.22, 16, walk=False)
    # a barrier across its foot, with a plate
    for t in (-0.98, 0.98):
        g = P(-0.12, t)
        m.rod("steel", Z(g, UP), Z(g, UP + 1.0), 0.024, 6, True)
    for y in (0.5, 0.95):
        m.rod("cds_red", Z(P(-0.12, -0.98), UP + y), Z(P(-0.12, 0.98), UP + y), 0.018, 5)
    I._fence(P(-0.12, -1.1), P(-0.12, 1.1), UP - 0.3, UP + 1.1)
    I.stair_runs.append((m, (front, seats[1], seats[2], up)))
    with I.frame(front, *P(-0.16, 0), 135.0 + 180.0, UP) as f:
        f.box("cds_white", -0.34, 0.60, -0.01, 0.34, 0.90, 0.01)
        I._letters(f, "FLOORS 3 - 16", 0, 0.80, 0.0, 0.58, 0.055, 0.011, mat="cds_black"), I._letters(f, "CLOSED TODAY", 0, 0.69, 0.0, 0.58, 0.055, 0.011, mat="cds_ink_red")
    m = Mesh()                                                            # beside it the edge of the floor stays guarded
    H.guard(m, (48.4, 10.57), (49.03, 10.57), UP, UP, (0, -1))
    I.stair_runs.append((m, (up, front)))

    # ---- the halls above the second floor: the edges of the closed floors, their glass and rails
    for r, wall, lo, hi in ((front, 2, 36.5, 48.95), (hall, 0, 36.1, 48.95), (front, 1, 5.5, 10.4), (front, 3, 5.5, 10.4), (hall, 1, 13.48, 21.9)):
        a, _, L, d, n = r.edge(wall)
        m = I.mesh(r)
        t = Mesh()
        for y in (CEIL1 + 0.45, 15.83):
            P2 = lambda s, o, h: (a[0] + d[0] * s + n[0] * o, h, -(a[1] + d[1] * s + n[1] * o))
            nn = (n[0], 0, -n[1])
            face(t, "cds_board", [P2(0.05, 0.012, y + 0.1), P2(L - 0.05, 0.012, y + 0.1), P2(L - 0.05, 0.012, y + 3.9), P2(0.05, 0.012, y + 3.9)], nn)
            k = round(L / 1.6)
            for i in range(k + 1):
                s = 0.05 + (L - 0.1) * i / k
                face(t, FR, [P2(s - 0.03, 0.02, y + 0.1), P2(s + 0.03, 0.02, y + 0.1), P2(s + 0.03, 0.02, y + 3.9), P2(s - 0.03, 0.02, y + 3.9)], nn)
        I.stair_runs.append((t, (r,)))



# ---- groups of furniture ------------------------------------------------------------------------------

def table_of_four(H, r, rng, u, v, turned, tint=CHAIR, few=0.5):
    """Two class tables side by side, two chairs on either side of them."""
    I = H.I
    for s in (-1, 1):
        a = (u, v + 0.376 * s) if not turned else (u + 0.376 * s, v)
        I.put(r, "cds_desk", *a, (0 if s < 0 else 180) if not turned else (270 if s < 0 else 90))
        for t in (-0.38, 0.38):
            rot = (180 if s < 0 else 0) if not turned else (90 if s < 0 else 270)
            q = 0.75 + 0.30 + rng.uniform(0, 0.10)
            c = (u + t, v + s * q) if not turned else (u + s * q, v + t)
            I.put(r, "cds_task", *c, rot + rng.uniform(-14, 14), tint=tint)
            e = (u + t, v + s * 0.75) if not turned else (u + s * 0.75, v + t)
            H.stuff(r, rng, *e, rot, 0.735, few)


def high_table(H, r, rng, u, v):
    """The lobby's long oak table with six stools on either side."""
    I = H.I
    I.put(r, "cds_hightable", u, v)
    for k in range(6):
        x = u - 1.9 + 0.76 * k
        for s in (-1, 1):
            I.put(r, "cds_stool", x + rng.uniform(-0.05, 0.05), v + s * (0.72 + rng.uniform(0, 0.12)), (180 if s < 0 else 0) + rng.uniform(-10, 10), tint=WHITE)
            H.stuff(r, rng, x, v + s * 0.46, 180 if s < 0 else 0, 1.05, 0.7)


def round_group(H, r, rng, u, v, n, part, tint, q=0.95, table="cds_drum", start=0.0, top=0.37, rug=0.014):
    """Low chairs round a small table."""
    H.I.put(r, table, u, v, y=rug)
    for k in range(n):
        a = math.radians(start + 360 * k / n)
        c = (u + q * math.cos(a), v + q * math.sin(a))
        H.I.put(r, part, *c, (math.degrees(a) - 90 + 180 + 180) % 360 + rng.uniform(-9, 9), y=rug, tint=tint)
    if rng.random() < 0.8:
        H.I.put(r, rng.choice(("cup_paper", "books_pile", "cup_paper", "laptop")), u + 0.12, v - 0.08, rng.uniform(0, 360), y=top + rug, loose=True)


def screen(H, r, wall, at, y=0.0, lines=(), kind="text"):
    """A flat screen that is on: a few invented words, or a chart. The panel is 1.45 x 0.82 m, its foot 1.15 m up."""
    H.I.wall_put(r, "tv_wall", wall, at, y=y)
    with H.I.on_wall(r, wall, at, y + 1.15) as f:
        z = 0.078
        t = 0.62 if kind == "text" else 0.80
        f.quad("cds_screen", (-0.70, 0.025, z), (0.70, 0.025, z), (0.70, t, z), (-0.70, t, z))
        if kind == "text":
            f.quad("cds_red", (-0.70, 0.62, z), (0.70, 0.62, z), (0.70, 0.80, z), (-0.70, 0.80, z))
            for k, t in enumerate(lines):
                h = 0.09 if k == 0 else 0.07
                H.I._letters(f, t, 0, 0.71 if k == 0 else 0.60 - 0.135 * k, z, 1.25, h, 0.005, mat=WH if k == 0 else "cds_ink")
        else:
            H.I._letters(f, lines[0], 0, 0.70, z, 1.2, 0.07, 0.006, mat="cds_ink")
            for k, h in enumerate((0.18, 0.30, 0.24, 0.42, 0.36, 0.50)):
                f.box(("cds_ink", "cds_ink_red", "cds_ink_green")[k % 3], -0.55 + 0.19 * k, 0.09, z, -0.42 + 0.19 * k, 0.09 + h, z + 0.006)


# ---- the first floor ----------------------------------------------------------------------------------

def first(H):
    I, R = H.I, H.r
    lobby, slot, front, hall = (R[n] for n in ("lobby", "open slot", "front hall", "atrium"))
    rng = H.b.rng("first floor")
    for r, u, v in ((lobby, 7.8, 14.6), (lobby, 7.8, 21.6), (lobby, 7.8, 28.2), (lobby, 14.75, 7.62), (slot, 21.8, 6.9), (slot, 28.8, 6.9), (slot, 35.75, 6.9), (lobby, 50.2, 10.9), (lobby, 57.5, 10.9), (lobby, 64.7, 10.9), (lobby, 35.6, 14.7), (lobby, 35.6, 20.5)):
        H.column(r, u, v)
    cafe(H, rng)

    # west side: tables along the glass, the long high table, a low shelf
    I.put(lobby, "table_cafe", 6.75, 29.2, tint="#e9e6de")
    for k in range(3):
        a = math.radians(-105 + 90 * k)
        I.put(lobby, "chair_sled", 6.75 + 0.72 * math.cos(a), 29.2 + 0.62 * math.sin(a), (math.degrees(a) + 270) % 360, tint=WHITE)
    for v in (26.9, 24.6, 22.3):
        I.put(lobby, "table_canteen", 6.7, v, 0)
        for s in (-1, 1):
            for t in (-0.32, 0.32):
                I.put(lobby, "chair_sled", 6.7 + t, v + s * 0.66, 180 if s < 0 else 0, tint=WHITE)
                H.stuff(lobby, rng, 6.7 + t, v + s * 0.35, 180 if s < 0 else 0, 0.74, 0.45)
    for v in (20.2, 18.0, 15.8):
        I.put(lobby, "table_cafe", 6.6, v, tint="#e9e6de")
        for s in (-1, 1):
            I.put(lobby, "chair_sled", 6.6, v + s * 0.70, 180 if s < 0 else 0, tint=WHITE)
        I.put(lobby, "cup_paper", 6.7, v + 0.1, y=0.74, loose=True)
    for v in (12.6, 9.6):
        H.I.put(lobby, "cds_drum", 6.75, v)
        for s in (-1, 1):
            I.put(lobby, "cds_swivel", 6.75, v + s * 0.95, 180 if s < 0 else 0, tint=RED)
    I.put(lobby, "cds_hightable", 9.2, 17.6, 90)
    for k in range(6):
        for s in (-1, 1):
            v = 15.7 + 0.76 * k
            I.put(lobby, "cds_stool", 9.2 + s * (0.74 + rng.uniform(0, 0.1)), v, (90 if s < 0 else 270) + rng.uniform(-10, 10), tint=WHITE)
            H.stuff(lobby, rng, 9.2 + s * 0.46, v, 90 if s < 0 else 270, 1.05, 0.6)

    # two lounges on red rugs behind the avenue's glass
    H.rug(slot, 16.6, 6.0, 21.35, 10.6, "cds_rug_red", rooms=(slot, lobby)), H.rug(slot, 22.3, 6.0, 28.35, 11.2, "cds_rug_red", rooms=(slot, lobby))
    for u in (17.6, 20.3):
        I.put(slot, "cds_side", u + 0.8, 6.4, y=0.014)
        I.put(slot, "cds_swivel", u, 6.5, 180 + rng.uniform(-15, 15), y=0.014, tint=RED)
    I.put(slot, "cds_pouffe", 19.35, 7.0, y=0.014, tint=PINK)
    round_group(H, slot, rng, 24.3, 7.2, 3, "cds_swivel", RED, start=150)
    round_group(H, slot, rng, 27.0, 7.6, 3, "cds_swivel", RED, start=210)
    for u, v in ((17.6, 9.55), (18.5, 9.55), (23.6, 10.2), (24.5, 10.2), (26.2, 10.5), (27.1, 10.5)):
        I.put(lobby, "cds_sofa", u, v, 0, y=0.014, tint=RED)
    for u, v in ((19.9, 9.4), (25.4, 9.95)):
        I.put(lobby, "cds_drum", u, v, y=0.014)
        I.put(lobby, "books_pile", u, v + 0.1, 20, y=0.384, loose=True)
    I.put(lobby, "cds_pouffe", 20.8, 9.7, y=0.014, tint=PINK), I.put(lobby, "cds_pouffe", 28.0, 10.1, y=0.014, tint=RED)

    # under the slot: three long tables, and the line of red blocks along the black strip
    for r, u in ((slot, 32.75), (front, 39.2), (front, 45.9)):
        high_table(H, r, rng, u, 8.75)
    m = Mesh()
    for r, a, z in ((slot, 30.4, 36.44), (front, 36.5, 48.95)):
        face(m, "cds_black_stone", [(a, 0.004, -5.5), (z, 0.004, -5.5), (z, 0.004, -6.15), (a, 0.004, -6.15)], (0, 1, 0))
    I.stair_runs.append((m, (slot, front)))
    for r, u, part, tint in ((slot, 31.4, "cds_cube", RED), (slot, 32.9, "cds_cube_long", RED), (slot, 34.3, "cds_pouffe", PINK), (front, 37.6, "cds_cube_long", RED), (front, 39.2, "cds_cube", RED), (front, 40.1, "cds_pouffe", PINK), (front, 41.3, "cds_cube_long", RED),
                             (front, 42.9, "cds_cube", RED), (front, 43.8, "cds_pouffe", RED), (front, 45.0, "cds_cube_long", RED), (front, 46.6, "cds_cube", RED), (front, 47.5, "cds_pouffe", PINK)):
        I.put(r, part, u, 6.72 + rng.uniform(-0.05, 0.05), rng.uniform(-6, 6), tint=tint)
    I.put(front, "backpack", 38.7, 6.35, 40, loose=True, tint="#28324a"), I.put(front, "backpack", 42.2, 6.4, 200, loose=True, tint="#303236")

    # the lounge by the atrium
    H.rug(lobby, 31.6, 14.0, 35.3, 20.2, "cds_rug_red")
    for v, rot in ((16.6, 90), (17.5, 90), (18.4, 90)):
        I.put(lobby, "cds_sofa", 32.5, v, rot, y=0.014, tint=RED)
    I.put(lobby, "cds_sofa_flat", 33.4, 17.5, 0, y=0.014, tint=RED)
    round_group(H, lobby, rng, 33.6, 15.2, 2, "cds_swivel", RED, start=0)
    round_group(H, lobby, rng, 33.7, 19.4, 2, "cds_swivel", RED, start=10)
    I.put(lobby, "cds_pouffe", 34.7, 17.9, y=0.014, tint=RED)
    I.put(lobby, "plant_palm", 31.4, 13.1 + 8.7 - 1.6, tint="#3a3c40", loose=True)

    # east part: a bench by the seminar room, the seats under the overhang
    for u, part, tint in ((51.6, "cds_pouffe", RED), (52.7, "cds_cube", RED), (54.4, "cds_cube_long", RED), (61.6, "cds_cube_long", RED), (63.4, "cds_pouffe", PINK), (64.6, "cds_cube", RED)):
        I.put(lobby, part, u, 6.4 if u < 60 else 3.0, rng.uniform(-10, 10), tint=tint)
    I.put(lobby, "cds_side", 62.6, 2.2), I.put(lobby, "cds_pouf_big", 63.2, 1.4, tint="#c9c7c4")
    H.rug(lobby, 81.6, 13.2, 84.8, 17.3, "cds_rug_red")
    for u, v, rot in ((84.3, 14.2, 270), (84.3, 15.1, 270), (84.3, 16.0, 270)):
        I.put(lobby, "cds_sofa", u, v, rot, y=0.014, tint=RED)
    I.put(lobby, "cds_drum", 83.1, 15.1, y=0.014), I.put(lobby, "cds_swivel", 82.2, 14.1, 60, y=0.014, tint=RED), I.put(lobby, "cds_swivel", 82.2, 16.2, 110, y=0.014, tint=RED)
    I.wall_put(lobby, "fountain", "front", 70.6), I.wall_put(lobby, "noticeboard_large", "front", 73.4, tint="#c79a62")
    I.wall_put(lobby, "trash_station", "front", 75.4, tint="#c79a62"), I.wall_put(lobby, "extinguisher_cabinet", "front", 72.0)
    H.words(lobby, "back", 57.4, 3.1, "SEMINAR ROOM 102", 0.15, 3.4), H.words(lobby, "front", 70.0, 3.1, "CLASSROOM 101", 0.15, 3.0)
    H.words(lobby, "back", 74.1, 3.0, "ELEVATORS", 0.15, 1.2), H.words(lobby, "back", 66.05, 2.55, "WC", 0.2, 0.6)
    screen(H, lobby, "back", 21.2, 0.3, ("TODAY", "DEMO NIGHT 6 PM", "STUDY GROUP 4 PM", "ROBOT CLUB 7 PM")), screen(H, lobby, "back", 22.9, 0.3, ("UPSTAIRS", "PROJECT FLOOR 2", "THE VIEW 17", "ALL WELCOME"))

    # lamps: pairs in the timber ceiling; a line of warm light along the top of the timber walls
    H.lamps(lobby, [7.4, 10.4, 13.0], [6.6, 9.6, 12.4, 15.6, 18.8, 22.0, 25.2, 28.4], 0.8)
    H.lamps(lobby, [17.5, 21.5, 25.5, 29.5, 33.5], [9.0, 11.8, 15.4, 18.6], 0.8)
    H.lamps(lobby, [37.5, 41.5, 45.5, 50.8, 54.8, 58.8, 62.8], [12.0, 7.8], 0.8), H.lamps(lobby, [51.0], [16.5], 0.6)
    H.lamps(lobby, [62.4, 64.8], [2.2, 5.0], 0.8), H.lamps(lobby, [68.5, 72.5, 76.5, 79.0, 82.6], [12.2, 15.6], 0.8), H.lamps(lobby, [66.0], [15.6], 0.5), H.lamps(lobby, [16.0, 19.0], [30.15], 0.6)
    H.lamps(slot, [17.5, 21.5, 25.5, 29.5, 33.5], [6.3, 8.4], 1.3)
    cove(H, lobby, CEIL0, [(30.25, 13.5, 13.75, 13.5), (13.75, 13.5, 13.75, 23.2), (30.25, 20.9, 30.25, 13.5), (66.4, 10.2, 79.95, 10.2)])
    for u, v, rot in ((11.0, 9.2, 180), (29.4, 12.6, 270), (66.0, 13.2, 90), (81.8, 10.6, 180), (51.4, 17.8, 0)):
        I.ceil_put(lobby, "exit_ceiling", u, v, rot, drop=0.0)
    vestibules(H), atrium_lights(H), teaching_first(H, rng), washrooms(H, 1)


def cove(H, r, top, lines, power=0.5):
    """The hidden light over a timber wall: lines along the wall, the room on their left."""
    m = Mesh()
    y = r.y + (top - r.y if r.y else top)
    for u0, v0, u1, v1 in lines:
        L = math.hypot(u1 - u0, v1 - v0)
        d = ((u1 - u0) / L, (v1 - v0) / L)
        n = (-d[1], d[0])
        P = lambda s, o, h: (u0 + d[0] * s + n[0] * o, h, -(v0 + d[1] * s + n[1] * o))
        face(m, "cds_cove", [P(0.05, 0.02, y - 0.002), P(L - 0.05, 0.02, y - 0.002), P(L - 0.05, 0.14, y - 0.002), P(0.05, 0.14, y - 0.002)], (0, -1, 0))
        for k in range(max(1, round(L / 3.0))):
            s = L * (k + 0.5) / max(1, round(L / 3.0))
            q = P(s, 0.45, 0)
            H.I.light(r, q[0], -q[2], y - r.y - 0.25, power)
    H.I.stair_runs.append((m, (r,)))


def cafe(H, rng):
    """The cafe on the west side: a long counter of dark stone with an oak front that turns in to the wall at both ends."""
    I, lobby = H.I, H.r["lobby"]
    outer = [(13.68, 20.3), (11.6, 22.6), (11.6, 28.55), (12.25, 29.2), (14.5, 29.2)]
    inner = [(13.68, 21.38), (12.32, 22.88), (12.32, 28.25), (12.55, 28.48), (14.5, 28.48)]
    m = Mesh()
    for i in range(4):
        a, b, c, d = outer[i], outer[i + 1], inner[i + 1], inner[i]
        L = math.dist(a, b)
        n = (-(b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L)                      # out towards the guests: left of the way
        for s in range(max(1, round(L / 0.11))):                            # the front: upright oak bars before a dark board
            t0, t1 = [(s + k) / max(1, round(L / 0.11)) for k in (0.0, 0.55)]
            p, q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (t0, t1)]
            face(m, "cds_oak", [Z(p, 0.10), Z(q, 0.10), Z(q, 1.0), Z(p, 1.0)], n)
        k = 0.035
        A, B = (a[0] - n[0] * k, a[1] + n[2] * k), (b[0] - n[0] * k, b[1] + n[2] * k)
        face(m, "cds_black", [Z(A, 0), Z(B, 0), Z(B, 1.0), Z(A, 1.0)], n)
        face(m, "cds_black", [Z(d, 0), Z(c, 0), Z(c, 1.0), Z(d, 1.0)], (-n[0], 0, -n[2]))
        A, B = (a[0] + n[0] * 0.04, a[1] - n[2] * 0.04), (b[0] + n[0] * 0.04, b[1] - n[2] * 0.04)
        face(m, "cds_black_stone", [Z(A, 1.05), Z(B, 1.05), Z(c, 1.05), Z(d, 1.05)], (0, 1, 0))
        face(m, "cds_black_stone", [Z(A, 1.0), Z(B, 1.0), Z(B, 1.05), Z(A, 1.05)], n)
        face(m, "cds_black_stone", [Z(d, 1.0), Z(c, 1.0), Z(c, 1.05), Z(d, 1.05)], (-n[0], 0, -n[2]))
        I.solid(lobby, [a, b, c, d], 0, 1.05)
    I.stair_runs.append((m, (lobby,)))
    T = 1.05
    on = lambda part, u, v, rot, **k: I.put(lobby, part, u, v, rot, y=T, loose=True, **k)
    on("cds_tablet", 12.35, 22.2, 48 + 90), on("cds_tablet", 11.98, 23.35, 90)
    on("espresso_machine", 11.98, 26.0, 90, tint="#2e3034"), on("coffee_grinder", 11.98, 26.62, 90), on("coffee_grinder", 11.98, 26.88, 90)
    on("cds_syrups", 11.8, 27.45, 270), on("glasses_row", 12.05, 27.9, 90), on("condiments", 13.3, 28.85, 180), on("condiments", 13.8, 28.85, 180)
    for k in range(5):
        on("cup_paper", 11.78 + 0.1 * (k % 2), 28.15 + 0.09 * k, 0, tint=("#c4552d", "#e8e2d4")[k % 2])
    # the pastry case stands on the counter: glass, two shelves, what is baked
    with I.frame(lobby, 11.96, 24.55, 270, T) as f:
        f.box("cds_black", -0.62, 0, -0.30, 0.62, 0.04, 0.30), f.box("cds_black", -0.62, 0.46, -0.30, 0.62, 0.49, 0.18)
        f.box("cds_board", -0.58, 0.24, -0.26, 0.58, 0.25, 0.20)
        f.sheet("glass", (-0.62, 0.04, 0.29), (0.62, 0.04, 0.29), (0.62, 0.46, 0.18), (-0.62, 0.46, 0.18))
        for x in (-0.62, 0.62):
            f.sheet("glass", (x, 0.04, -0.28), (x, 0.04, 0.29), (x, 0.46, 0.18), (x, 0.46, -0.28))
        for k in range(8):
            x = -0.50 + 0.143 * k
            f.lathe(("#b5712f", "#8c5228", "#d49a4a", "#5a3420")[k // 2], x, 0.08, [(0.05, 0.04), (0.055, 0.075), (0.02, 0.10)], 7)
            f.chamfer_box(("#c98a42", "#c98a42", "#e0b06a", "#a8602c")[(k + 1) // 2 % 4], x - 0.05, 0.25, 0.0, x + 0.05, 0.31, 0.12, 0.015)
        f.box("lamp_warm", -0.55, 0.445, 0.10, 0.55, 0.46, 0.13)
    I.light(lobby, 11.8, 24.55, 1.6, 0.25)
    # behind it: a second counter with the urn and the oven, a tall fridge, cups; over it the boards
    I.item(lobby, (14.0, 23.45, 0, 14.6, 26.4, 0.92), "cds_bronze"), I.item(lobby, (13.97, 23.42, 0.92, 14.6, 26.43, 0.96), "cds_black_stone")
    B = 0.96
    I.put(lobby, "coffee_urn", 14.3, 23.95, 270, y=B, loose=True), I.put(lobby, "coffee_urn", 14.3, 24.75, 270, y=B, loose=True)
    I.item(lobby, (14.08, 25.25, B, 14.56, 25.85, B + 0.42), "stainless", solid=False), I.item(lobby, (14.07, 25.30, B + 0.08, 14.08, 25.80, B + 0.34), "cds_black", solid=False)
    I.put(lobby, "glasses_row", 14.32, 26.12, 270, y=B, loose=True)
    I.wall_put(lobby, "fridge_reach", "right", 27.25)
    I.item(lobby, (14.32, 23.5, 1.62, 14.6, 26.4, 1.65), "cds_oak", solid=False)
    for k in range(9):
        I.put(lobby, ("mug", "cup_paper", "mug")[k % 3], 14.46, 23.7 + 0.3 * k, 0, y=1.65, loose=True, tint=(WHITE, "#c4552d", "#e8e2d4")[k % 3])
    menu = (("COFFEE", ("DRIP 3", "LATTE 5", "MOCHA 5", "COLD BREW 4")), ("TEA & MORE", ("CHAI 4", "GREEN TEA 3", "COCOA 4", "LEMONADE 4")), ("SMOOTHIES", ("BERRY 7", "MANGO 7", "GREEN 7", "PEANUT 8")), ("TOAST & BAKES", ("AVOCADO 8", "GRILLED CHEESE 7", "SCONE 4", "COOKIE 3")))
    for k, (head, rows) in enumerate(menu):
        with I.frame(lobby, 14.52, 23.95 + 1.24 * k, 270, 2.32) as f:
            f.box("cds_menu", -0.59, 0, 0, 0.59, 0.80, 0.05)
            I._letters(f, head, 0, 0.68, 0.05, 1.0, 0.09, 0.003, mat="cds_menu_warm")
            for j, t in enumerate(rows):
                name, price = t.rsplit(" ", 1)
                w = 0.0092 * (6 * len(name) - 1)
                I._letters(f, name, -0.50 + w / 2, 0.52 - 0.13 * j, 0.05, w + 0.01, 0.0645, 0.003, mat="cds_menu_text")
                I._letters(f, price, 0.46, 0.52 - 0.13 * j, 0.05, 0.2, 0.0645, 0.003, mat="cds_menu_text")
    I.light(lobby, 13.9, 25.0, 2.9, 0.6), I.light(lobby, 13.2, 27.6, 2.9, 0.6)
    # a word on the timber wall by the counter
    with I.on_wall(lobby, "right", 21.6) as f:
        I._letters(f, "CORNER CUP", 0, 3.35, 0.0, 2.7, 0.34, 0.02, mat="cds_black")
    # before it: the line, a rack of snacks, cold drinks, bins, a table to add milk and sugar
    posts = [(10.7, 21.9), (10.7, 23.3), (10.7, 24.7)]
    for p in posts:
        I.put(lobby, "cds_post", *p)
    m = Mesh()
    for (a, c), (d, e) in zip(posts, posts[1:]):
        m.sheet("cds_black", (a, 0.86, -c), (d, 0.86, -e), (d, 0.91, -e), (a, 0.91, -c))
        I._fence((a, c), (d, e), 0, 0.95, 0.03)
    I.stair_runs.append((m, (lobby,)))
    I.put(lobby, "cds_snacks", 10.2, 25.8, 270)
    I.wall_put(lobby, "fridge_drinks_double", "right", 16.2, tint="#2e3034"), I.wall_put(lobby, "trash_station", "right", 14.4, tint="#b98a55")
    I.put(lobby, "backpack", 11.2, 22.9, 200, loose=True, tint="#6a3038")
    with I.frame(lobby, 10.7, 20.8, 0) as f:                                 # a folding board on the floor
        for s in (-1, 1):
            with f.at(0, 0, 0.14 * s, rx=-9 * s):
                f.box("cds_oak", -0.32, 0, -0.012, 0.32, 1.02, 0.012)
                if s > 0:
                    f.box("cds_menu", -0.28, 0.12, 0.012, 0.28, 0.97, 0.016)
                    for t, y, h in (("TODAY", 0.84, 0.08), ("PUMPKIN", 0.68, 0.06), ("LATTE", 0.57, 0.06), ("ORDER", 0.38, 0.05), ("AHEAD HERE", 0.29, 0.05)):
                        I._letters(f, t, 0, y, 0.016, 0.46, h, 0.002, mat="cds_menu_text")
    I.solid(lobby, (10.38, 20.6, 11.02, 21.0), 0, 1.0)


def vestibules(H):
    I, R = H.I, H.r
    for name in ("south", "east", "court", "north"):
        r = R[f"{name} vestibule"]
        u0, v0, u1, v1 = r.rect
        m = Mesh()
        m.prism("mat_dark", [(u0 + 0.12, -v0 - 0.12), (u1 - 0.12, -v0 - 0.12), (u1 - 0.12, -v1 + 0.12), (u0 + 0.12, -v1 + 0.12)], 0.001, 0.012)
        I.stair_runs.append((m, (r,)))
        n = 2 if u1 - u0 > 3.5 else 1
        for k in range(n):
            I.ceil_put(r, "downlight", u0 + (u1 - u0) * (k + 0.5) / n, (v0 + v1) / 2)
            I.light(r, u0 + (u1 - u0) * (k + 0.5) / n, (v0 + v1) / 2, 3.0, 6.0)              # (dark walls and a dark mat: the first room one comes into)
    for r in (R["lift hall 1"], R["lift hall 2"]):                           # dark metal walls, one ring of light with narrow ends
        y = r.y + r.h - 0.22
        for u0, u1 in (((21.5, 24.9), (25.6, 29.0)) if r.k else ((15.2, 18.6), (21.5, 24.9), (25.6, 29.0))):
            q = [(u0, 17.75), (u1, 17.95), (u1, 18.5), (u0, 18.7)]
            m = Mesh()
            for a, b in zip(q, q[1:] + q[:1]):
                m.rod("lamp_always", Z(a, y), Z(b, y), 0.03, 5, True)
            for p in q:
                m.rod("cds_black", Z(p, y), Z(p, r.y + r.h), 0.006, 3)
            I.stair_runs.append((m, (r,)))
            I.light(r, (u0 + u1) / 2, 18.2, 2.7, 2.4)
        I.ceil_put(r, "exit_ceiling", 29.6, 18.2, 90)
        I.light(r, 29.5, 18.2, 2.9, 1.0)


def atrium_lights(H):
    I, R = H.I, H.r
    hall, front = R["atrium"], R["front hall"]
    for r, us, vs in ((hall, (38.5, 42.5, 46.5), (15.5, 19.5)), (front, (38.5, 42.5, 46.5), (7.9,))):
        for u in us:
            for v in vs:
                I.ceil_put(r, "downlight", u, v)
                for y in (4.6, 9.4, 15.0):
                    I.light(r, u, v, y, 1.2)
    for i in range(1, 6):
        r = R[f"seat steps {i}"]
        u0, _, u1, _ = r.rect
        n = max(1, round((u1 - u0) / 4.0))
        for k in range(n):
            u = u0 + (u1 - u0) * (k + 0.5) / n
            for v in (1.6, 4.4):
                I.ceil_put(r, "downlight", u, v)
                I.light(r, u, v, min(r.h - 0.3, 6.5), 1.1)
    m = Mesh()                                                              # white struts behind the glass of the upper storeys
    for a, b in (((41.0, 10.6), (44.6, 15.6)), ((48.2, 10.6), (44.6, 15.6)), ((41.0, 20.8), (44.6, 15.8)), ((48.2, 20.8), (44.6, 15.8))):
        for v in (21.7,):
            p, q = (a[0], a[1], -v), (b[0], b[1], -v)
            m.rod("cds_white", p, q, 0.15, 4)
    I.stair_runs.append((m, (hall,)))
    # the seats on the steps: benches of oak with red cushions, stools and small tables between them
    rng = H.b.rng("seat steps")
    for n in range(11):
        u = EDGE[n] - 1.3
        r = next(R[f"seat steps {i}"] for i in range(1, 6) if R[f"seat steps {i}"].rect[0] < u < R[f"seat steps {i}"].rect[2])
        y = seat_y(n) - r.y
        for du in (-0.45, 1.35 - 2.6):
            x = u + du
            if r.rect[0] + 0.35 < x < r.rect[2] - 0.35:
                I.put(r, "cds_bench", x, 1.95, 270 if du < -1 else 90, y=y)     # back to back: legs need the room before them
                if rng.random() < 0.45:
                    I.put(r, "laptop", x, 1.5 + 0.5 * rng.random(), 90, y=y + 0.45, loose=True)
        x = u + 0.35
        if r.rect[0] + 0.3 < x < r.rect[2] - 0.3:
            I.put(r, "cds_pouffe" if n % 2 else "cds_side", x, 2.75, y=y, tint=(RED, PINK)[n % 4 > 1] if n % 2 else None)
            I.put(r, "cds_side" if n % 2 else "cds_pouffe", x, 1.0, y=y, tint=None if n % 2 else RED)
            if rng.random() < 0.6:
                I.put(r, "backpack", x + 0.1, 1.75, rng.uniform(0, 360), y=y, loose=True, tint=rng.choice(("#28324a", "#3c4a40", "#b0663a")))


def classroom(H, r, places, desk, screen, tint=CHAIR, clock="right"):
    """White tables in fours, a lectern desk, writable walls, a big screen."""
    I, rng = H.I, H.b.rng(r.name)
    for u, v, turned in places:
        table_of_four(H, r, rng, u, v, turned, tint)
    front_of(H, r, desk, screen, clock)


def front_of(H, r, desk, screen, clock="right"):
    I = H.I
    u0, v0, u1, v1 = r.rect
    I.put(r, "cds_desk", desk[0], desk[1], 0), I.put(r, "monitor", desk[0] + 0.3, desk[1], 180, y=0.735, loose=True), I.put(r, "laptop", desk[0] - 0.3, desk[1] - 0.02, 180, y=0.735, loose=True)
    I.put(r, "cds_task", desk[0], desk[1] + 0.62, 0, tint=CHAIR)
    I.wall_put(r, "screen_projection_large", "back", screen, y=1.05)
    with I.on_wall(r, "back", screen, 1.05) as f:                            # what is on it: a heading, lines, a curve
        f.quad("cds_screen", (-1.9, 0.45, 0.125), (1.9, 0.45, 0.125), (1.9, 2.45, 0.125), (-1.9, 2.45, 0.125))
        I._letters(f, "WEEK 9: GRAPHS", -0.6, 2.2, 0.125, 2.3, 0.15, 0.004, mat="cds_ink")
        for k in range(5):
            f.box("cds_ink", -1.7, 1.75 - 0.22 * k, 0.126, -0.5 - 0.2 * (k % 3), 1.79 - 0.22 * k, 0.13)
        pts = [(0.2, 0.7), (0.5, 1.0), (0.8, 0.95), (1.1, 1.4), (1.4, 1.5), (1.7, 1.9)]
        for a, b in zip(pts, pts[1:]):
            f.rod("cds_ink_red", (*a, 0.13), (*b, 0.13), 0.014, 4)
        for p in pts:
            f.box("cds_ink", p[0] - 0.035, p[1] - 0.035, 0.125, p[0] + 0.035, p[1] + 0.035, 0.15)
    I.ceil_put(r, "projector", screen, v1 - 4.2, 180)
    n, k = max(2, round((u1 - u0) / 2.9)), max(2, round((v1 - v0) / 3.0))
    for i in range(n):
        for j in range(k):
            I.ceil_put(r, "strip_hung", u0 + (u1 - u0) * (i + 0.5) / n, v0 + (v1 - v0) * (j + 0.5) / k, 0, drop=0.35)
    I.wall_put(r, "clock_wall", clock, v0 + (5.6 if r.k == 0 else 1.2), y=0.4)


def teaching_first(H, rng):
    I, R = H.I, H.r
    r = R["classroom 101"]
    fours = [(u, v, (i + j) % 2 == 1) for i, u in enumerate((69.0, 71.9, 74.8, 77.7)) for j, v in enumerate((7.0, 4.4, 1.85))]
    classroom(H, r, fours[:9] + fours[10:], (77.9, 7.9), 73.0)
    for v in (3.0, 6.6):
        I.wall_put(r, "cds_plan", "left", v)
    r = R["seminar room 102"]
    rng = H.b.rng("seminar")
    u0, u1, v0, v1 = 54.6, 59.6, 16.0, 20.4
    for k in range(3):
        u = 55.6 + 1.5 * k
        for v, rot in ((v0, 0), (v1, 180)):
            I.put(r, "cds_desk", u, v, 180 - rot)
            for t in (-0.38, 0.38):
                s = -1 if v == v0 else 1
                I.put(r, "cds_task", u + t, v + s * 0.66, (180 if s < 0 else 0) + rng.uniform(-12, 12), tint=CHAIR)
                H.stuff(r, rng, u + t, v + s * 0.375, 180 if s < 0 else 0, 0.735)
    for k in range(2):
        for u, s in ((54.45, -1), (59.25 + 0.5, 1)):
            v = 17.45 + 1.5 * k
            I.put(r, "cds_desk", u, v, 90 * s)
            for t in (-0.38, 0.38):
                I.put(r, "cds_task", u + s * 0.66, v + t, (90 if s < 0 else 270) + rng.uniform(-12, 12), tint=CHAIR)
                H.stuff(r, rng, u + s * 0.375, v + t, 90 if s < 0 else 270, 0.735)
    I.put(r, "lectern_media", 60.4, 14.6, 270, tint="#e4e2dc")
    I.wall_put(r, "cds_plan", "right", 17.7), screen(H, r, "front", 57.4, 0.2, ("SAMPLE SIZE",), "chart")
    for u in (55.3, 58.8):
        for v in (15.6, 18.2, 20.8):
            I.ceil_put(r, "strip_hung", u, v, 90, drop=0.3)


def washrooms(H, k):
    I, R = H.I, H.r
    w, e = R[f"washroom {k} west"], R[f"washroom {k} east"]
    for r, wall, wash in ((w, "right", "left"), (e, "left", "right")):
        for i, v in enumerate((20.95, 20.0, 19.05, 18.1)):
            I.wall_put(r, "wc_stall_end" if i == 0 else "wc_stall", wall, v, tint="#6a6d72")
        I.wall_put(r, "basins_row", wash, 18.2, tint="#d8d6d0"), I.wall_put(r, "dispenser_towel", wash, 16.4)
        u0, _, u1, _ = r.rect
        for v in (15.6, 18.0, 20.4):
            u = (u0 + u1) / 2 + (-0.6 if r is w else 0.6)
            I.ceil_put(r, "downlight", u, v), I.light(r, u, v, 2.5, 0.8)


# ---- the second floor ---------------------------------------------------------------------------------

def second(H):
    I, R = H.I, H.r
    up = R["concourse"]
    rng = H.b.rng("second floor")
    for u, v in ((7.4, 7.6), (14.4, 7.75), (0.85 + 0.0, 7.6), (7.4, 0.95), (14.4, 0.95), (35.5, 14.7), (35.5, 20.3), (50.0, 10.75)):
        H.column(up, u, v)
    # the corner over the avenue: three blue rugs with low chairs
    H.rug(up, 1.3, 1.2, 5.4, 8.2, "cds_rug_blue"), H.rug(up, 6.1, 1.4, 9.7, 5.0, "cds_rug_blue"), H.rug(up, 10.5, 1.4, 14.0, 5.0, "cds_rug_blue")
    round_group(H, up, rng, 3.3, 2.9, 5, "cds_shell", TEAL, start=15), round_group(H, up, rng, 3.3, 6.5, 4, "cds_shell", TEAL, start=45)
    round_group(H, up, rng, 7.9, 3.2, 4, "cds_shell", TEAL, start=40), round_group(H, up, rng, 12.25, 3.2, 4, "cds_shell", TEAL, start=50)
    for u, v, part, tint in ((1.7, 4.7, "cds_pouffe", "#2a54b8"), (5.0, 4.7, "cds_pouf_big", "#c6cad4"), (6.6, 4.5, "cds_pouffe", "#2a54b8"), (13.6, 4.6, "cds_pouf_big", "#c6cad4"), (10.9, 1.8, "cds_pouffe", "#2a54b8")):
        I.put(up, part, u, v, y=0.014, tint=tint)
    I.put(up, "cds_side", 4.7, 1.7, y=0.014), I.put(up, "backpack", 4.9, 2.4, 80, loose=True, tint="#303236")
    # at the glass between the lounge and the steps
    for u in (15.6, 16.5):
        I.put(up, "cds_side", u, 1.0), I.put(up, "cds_pouffe", u, 1.62, tint="#2a54b8")
    # tables for two along the edge of the slot
    for k in range(6):
        u = 16.9 + 2.6 * k
        v = 7.1 + (u - 16.1) * 3.3 / 17.9 + 0.83
        rot = math.degrees(math.atan2(3.3, 17.9))
        I.put(up, "table_canteen", u, v, rot, tint="#d9b27c")
        for s in (-1, 1):
            c = (u + s * 0.92 * math.cos(math.radians(rot)), v + s * 0.92 * math.sin(math.radians(rot)))
            I.put(up, "chair_sled", *c, (270 if s > 0 else 90) + rot, tint=WHITE)
            e = (u + s * 0.60 * math.cos(math.radians(rot)), v + s * 0.60 * math.sin(math.radians(rot)))
            H.stuff(up, rng, *e, (270 if s > 0 else 90) + rot, 0.74, 0.7)
    # the lounge by the atrium: as below, red
    H.rug(up, 31.7, 14.0, 35.2, 20.0, "cds_rug_red")
    for v in (16.4, 17.3, 18.2):
        I.put(up, "cds_sofa", 32.6, v, 90, y=0.014, tint=RED)
    I.put(up, "cds_sofa_flat", 33.5, 17.3, 0, y=0.014, tint=RED)
    round_group(H, up, rng, 33.6, 15.1, 2, "cds_swivel", RED, start=5), round_group(H, up, rng, 33.6, 19.2, 2, "cds_swivel", RED, start=-5)
    # the corridor to the east: benches in the wall, lockers, water
    for u in (54.6, 56.6, 81.0, 83.0):
        I.put(up, "cds_cube_long", u, 10.76, 180, tint=BLUE)
    for u in (66.2, 67.5, 68.8):
        I.wall_put(up, "cubbies", "front", u, tint="#c79a62")
    I.wall_put(up, "fountain", "front", 70.6), I.wall_put(up, "trash_station", "front", 78.6, tint="#c79a62"), I.wall_put(up, "noticeboard_large", "front", 58.5, tint="#c79a62")
    I.put(up, "plant_floor", 86.1, 12.8, tint="#4a4c50")
    for wall, at, y, t in (("front", 52.9, 3.0, "204"), ("front", 64.6, 3.0, "205"), ("front", 77.0, 3.0, "206"), ("back", 58.6, 3.0, "STUDY ROOM 203"), ("back", 83.0, 3.0, "COMPUTER ROOM 207"), ("back", 74.1, 3.0, "ELEVATORS"), ("back", 66.05, 2.55, "WC")):
        H.words(up, wall, at, y, t, 0.17, 3.2)
    with I.on_wall(up, "back", 22.0) as f:                                 # on the timber of the core, where one comes up
        I._letters(f, "2", 0, 2.1, 0, 1.0, 1.5, 0.012, mat="cds_black")
        I._letters(f, "< PROJECT FLOOR", -3.2, 2.75, 0, 3.6, 0.17, 0.012, mat="cds_black"), I._letters(f, "CLASSROOMS 203 - 207 >", 3.7, 2.75, 0, 5.0, 0.17, 0.012, mat="cds_black")
    H.lamps(up, [2.4, 5.6, 8.8, 12.0, 15.2], [1.6, 4.4, 7.4], 0.9), H.lamps(up, [14.4, 17.6, 20.8, 24.0, 27.2, 30.4, 33.6], [12.2], 0.9), H.lamps(up, [31.6, 34.4], [15.2, 19.0], 0.8)
    H.lamps(up, [37.5, 41.0, 44.5, 48.0, 51.5, 55.0, 58.5, 62.0, 65.5, 69.0, 72.5, 76.0, 79.5, 83.0], [12.0], 0.8), H.lamps(up, [66.0], [15.7], 0.5)
    cove(H, up, CEIL1, [(30.25, 13.5, 13.4, 13.5), (30.25, 22.9, 30.25, 13.5), (64.8, 14.3, 49.03, 14.3), (49.03, 10.35, 86.67, 10.35)])
    for u, v, rot in ((16.0, 12.0, 90), (31.2, 21.6, 0), (77.0, 13.2, 90), (47.8, 12.6, 90)):
        I.ceil_put(up, "exit_ceiling", u, v, rot)
    project_floor(H), meeting(H), corridor(H), offices(H), workshop(H), teaching_second(H), washrooms(H, 2)


def project_floor(H):
    """Where students build things for others: a blue rug with low chairs, high-backed seats, a high table, writable walls."""
    I, r, rng = H.I, H.r["project floor"], H.b.rng("project floor")
    H.rug(r, 1.35, 11.5, 5.5, 24.3, "cds_rug_blue")
    for v in (14.6, 21.6, 28.3):
        H.column(r, 0.85, v)
    round_group(H, r, rng, 3.4, 12.9, 3, "cds_shell", TEAL, start=30), round_group(H, r, rng, 3.4, 15.6, 4, "cds_shell", TEAL, start=45)
    for u in (2.0, 2.9, 3.8, 4.7):                                           # sofas back to back, patterned cushions on them
        I.put(r, "cds_sofa", u, 18.25, 0, y=0.014, tint=TEAL)
        if u > 2.5:
            I.put(r, "cds_sofa", u, 19.15, 180, y=0.014, tint="#1f7f98")
    I.put(r, "cds_pillow", 2.1, 18.33, 8, y=0.43, loose=True, tint="#e06a3a", tint2="#f2e6c8"), I.put(r, "cds_pillow", 4.5, 18.33, -10, y=0.43, loose=True, tint="#2c3a5a", tint2="#e06a3a"), I.put(r, "cds_pillow", 3.6, 19.05, 172, y=0.43, loose=True, tint="#e06a3a", tint2="#2c3a5a")
    I.put(r, "cds_drum", 2.5, 17.1, y=0.014), I.put(r, "cds_drum", 3.7, 20.45, y=0.014), I.put(r, "laptop", 2.5, 17.1, 170, y=0.384, loose=True)
    I.put(r, "table_round" if "table_round" in I.kit.parts else "table_cafe", 3.4, 22.7, y=0.014, tint="#e8e6e0")
    for k in range(5):
        a = math.radians(72 * k + 10)
        I.put(r, "cds_task", 3.4 + 0.98 * math.cos(a), 22.7 + 0.98 * math.sin(a), (math.degrees(a) + 270) % 360, y=0.014, tint=CHAIR)
    I.put(r, "cds_kitbox", 3.2, 22.8, 20, y=0.77, loose=True), I.put(r, "laptop", 3.7, 22.45, 60, y=0.77, loose=True)
    for u in (2.35, 4.75):                                                  # the high-backed seats, in fours like a pinwheel
        for v in (26.1, 28.95):
            for k in range(4):
                a = 90 * k
                c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
                x, z = 0.0, -0.60
                I.put(r, "cds_pod", u + 0.60 * s + 0.02 * c, v - 0.60 * c + 0.02 * s, a, tint="#1e9ab8", loose=True)
                if rng.random() < 0.6:
                    q = (0.24, 0.20)
                    I.put(r, "laptop", u + 0.60 * s + q[0] * c + q[1] * s, v - 0.60 * c + q[0] * s - q[1] * c, a + 180, y=0.685, loose=True)
            I.solid(r, (u - 1.12, v - 1.12, u + 1.12, v + 1.12), 0, 0.4)
    # the high table by the glass, a banner at the door, what is being built
    I.put(r, "table_high", 8.9, 13.0, 0, tint="#d0a874")
    for k in range(3):
        for s in (-1, 1):
            I.put(r, "cds_stool", 8.35 + 0.56 * k, 13.0 + s * 0.58, 180 if s < 0 else 0, tint=WHITE)
    for part, u in (("cds_rover", 8.5), ("cds_drone", 9.0), ("cds_kitbox", 9.5)):
        I.put(r, part, u, 13.0, 30, y=1.06, loose=True)
    with I.frame(r, 2.75, 10.75, 0) as f:
        f.box("steel", -0.44, 0, -0.10, 0.44, 0.07, 0.10), f.box("cds_black", -0.42, 0.07, -0.01, 0.42, 2.02, 0.01), f.box("steel", -0.43, 2.02, -0.02, 0.43, 2.05, 0.02)
        for t, y, h, c in (("MAKE", 1.78, 0.13, "cds_note_b"), ("IT", 1.58, 0.13, WH), ("REAL", 1.38, 0.13, "cds_note_b")):
            I._letters(f, t, 0, y, 0.01, 0.68, h, 0.002, mat=c)
        for a in range(18):                                                 # a gear wheel for a picture
            t = math.radians(20 * a)
            q = 0.25 if a % 2 else 0.20
            p, s = [(q * math.cos(t + k), 0.85 + q * math.sin(t + k), 0.013) for k in (-0.17, 0.17)]
            g, e = [(0.13 * math.cos(t + k), 0.85 + 0.13 * math.sin(t + k), 0.013) for k in (0.17, -0.17)]
            face(f, "cds_note_y", [p, s, g, e], (0, 0, 1))
        for t, y in (("STUDENT PROJECTS", 0.42), ("DROP IN MON - FRI", 0.32)):
            I._letters(f, t, 0, y, 0.01, 0.70, 0.05, 0.002, mat=WH)
    I.solid(r, (2.3, 10.62, 3.2, 10.88), 0, 2.0)
    I.wall_put(r, "cds_wall_notes", 5, 8.55), screen(H, r, 5, 10.6, 0.1, ("DEMO NIGHT", "TEAMS: 12", "PIZZA AT 6", "DOORS 5:30"))
    I.put(r, "whiteboard_mobile", 1.6, 20.75, 90), I.put(r, "cds_crates", 9.35, 28.75, 0), I.put(r, "cds_crates", 8.7, 28.75, 0), I.put(r, "shelf_stock", 7.6, 28.75, 180)
    I.put(r, "box_carton", 7.3, 28.75, 180, y=1.905, loose=True), I.put(r, "cds_drone", 7.85, 28.75, 150, y=1.905, loose=True)
    for u in (2.4, 5.4, 8.6):
        for v in (12.0, 14.8, 17.8, 20.8, 23.8, 26.8, 29.8):
            if r.holds((u, v)) and I._wall_gap(r, (u, v)) > 0.3:
                for s in (-0.12, 0.12):
                    I.ceil_put(r, "downlight", u + s, v)
                I.light(r, u, v, r.h - 0.3, 0.9)
    I.ceil_put(r, "exit_ceiling", 1.75, 10.4, 180), I.wall_put(r, "extinguisher_cabinet", 7, 10.3)


def notes_on_glass(H, r, wall, at, seed, n=14):
    """Sticky notes on a glass wall."""
    rng = H.b.rng(f"notes {seed}")
    with H.I.on_wall(r, wall, at) as f:
        for k in range(n):
            x, y = -0.42 + 0.14 * (k % 7) + rng.uniform(-0.015, 0.015), 1.75 - 0.15 * (k // 7) + rng.uniform(-0.015, 0.015)
            f.sheet(("cds_note_y", "cds_note_p", "cds_note_b", "cds_note_g")[rng.randrange(4)], (x, y, 0.012), (x + 0.075, y, 0.012), (x + 0.075, y + 0.075, 0.012), (x, y + 0.075, 0.012))


def meeting(H):
    I, R = H.I, H.r
    for n, v0, v1 in ((1, 14.62, 21.2), (2, 21.32, 24.85), (3, 24.97, 28.3)):
        r, rng = R[f"meeting room {n}"], H.b.rng(f"meeting {n}")
        vm = (v0 + v1) / 2
        if n == 1:
            for k in range(3):
                for s in (-1, 1):
                    I.put(r, "cds_desk", 9.3 + s * 0.376, 16.4 + 1.5 * k, 90 * s)
                    for t in (-0.38, 0.38):
                        I.put(r, "cds_task", 9.3 + s * 1.08, 16.4 + 1.5 * k + t, (90 if s < 0 else 270) + rng.uniform(-10, 10), tint=CHAIR)
                        H.stuff(r, rng, 9.3 + s * 0.75, 16.4 + 1.5 * k + t, 90 if s < 0 else 270, 0.735)
            screen(H, r, "front", 9.3, 0.1, ("SPRINT 3",), "chart"), I.wall_put(r, "cds_plan", "back", 9.2)
        else:
            I.put(r, "table_conference_small", 9.2, vm, 0, tint="#e4e2dc")
            for k in range(3):
                for s in (-1, 1):
                    I.put(r, "cds_task", 8.45 + 0.75 * k, vm + s * 0.90, (180 if s < 0 else 0) + rng.uniform(-10, 10), tint=CHAIR)
                    H.stuff(r, rng, 8.45 + 0.75 * k, vm + s * 0.60, 180 if s < 0 else 0, 0.75)
            I.wall_put(r, "cds_wall_notes" if n == 2 else "cds_plan", "back", 9.2), screen(H, r, "front", 9.2, 0.1, ("USER TESTS",) if n == 2 else ("WEEK 9",), "chart")
        for v in ((v0 + 1.6, vm, v1 - 1.6) if n == 1 else (vm,)):
            for u in (8.1, 10.3):
                I.ceil_put(r, "strip_hung", u, v, 90, drop=0.0)
        notes_on_glass(H, R["project floor"], "right", vm + 0.9, n)


def corridor(H):
    I, R = H.I, H.r
    r = R["north corridor"]
    for u in (13.6, 17.0, 20.4, 23.8, 27.2, 31.0):
        I.ceil_put(r, "downlight", u, 30.3), I.light(r, u, 30.3, 3.3, 0.8)
    for v in (17.2, 20.6, 24.0, 27.4):
        I.ceil_put(r, "downlight", 12.5, v), I.light(r, 12.5, v, 3.3, 0.8)
    for v in (24.8, 27.6, 33.2):
        I.ceil_put(r, "downlight", 30.8, v), I.light(r, 30.8, v, 3.3, 0.8)
    I.put(r, "table_high", 29.05, 32.9, 90, tint="#d0a874")
    for v in (32.3, 32.9, 33.5):
        I.put(r, "cds_stool", 29.65, v, 270, tint=WHITE)
    I.wall_put(r, "noticeboard_large", "front", 18.6, tint="#c79a62"), I.wall_put(r, "cubbies", "front", 27.2, tint="#c79a62"), I.wall_put(r, "poster", "front", 20.4), I.wall_put(r, "poster", "front", 21.2, tint="#a8503a")
    I.put(r, "copier", 30.4, 29.2 - 0.9 - 3.0, 90), I.put(r, "bin_recycling", 30.2, 27.4, 90), I.put(r, "plant_floor", 31.5, 35.3, tint="#e6e4de")
    I.ceil_put(r, "exit_ceiling", 30.9, 30.6, 0)


def offices(H):
    I, R = H.I, H.r
    for i, (a, c) in enumerate(OFFICES):
        r, rng = R[f"office {i + 1}"], H.b.rng(f"office {i}")
        w = c - a
        two = i in (4, 5)
        I.put(r, "cds_desk", a + 0.85 if not two else a + 0.45, 34.4, 180 if not two else 90)
        I.put(r, "cds_task", a + 0.85 if not two else a + 1.10, 35.05 if not two else 34.4, 0 if not two else 270, tint=CHAIR)
        I.put(r, "monitor", a + 0.8 if not two else a + 0.35, 34.32 if not two else 34.4, 180 if not two else 90, y=0.735, loose=True)
        I.wall_put(r, "cabinet_lateral", "right", 34.9 - 0.4, tint="#d8d6d0")
        I.put(r, "table_cafe", a + 1.35, 32.5, tint="#e4e2dc")
        for s in (-1, 1):
            I.put(r, "chair_sled", a + 1.35 + 0.02, 32.5 + s * 0.68, 180 if s < 0 else 0, tint=("#2698b2", "#b9bcc0", "#c98a42")[i % 3])
        I.put(r, ("books_pile", "mug", "papers", "laptop")[i % 4], a + 1.3, 32.5, 15, y=0.74, loose=True)
        I.wall_put(r, ("picture_abstract", "poster", "cds_wall_notes", "noticeboard_large")[i % 4], "right" if i % 4 != 2 else "right", 32.55 if i % 4 != 2 else 32.7)
        if i % 3 == 0:
            I.put(r, "plant_snake", c - 0.35, 33.75 - 0.1, tint="#4a4c50")
        if i % 3 == 1:
            I.put(r, "backpack", a + 0.4, 35.3, 40, loose=True, tint="#28324a")
        I.ceil_put(r, "strip_hung", a + w / 2, 33.5, 0, drop=0.0)


def workshop(H):
    """Benches, machines and shelves for prototypes; at its north end a corner to sit."""
    I, r, rng = H.I, H.r["workshop"], H.b.rng("workshop")
    for v in (28.4,):
        H.column(r, 35.3, v + 0.4), H.column(r, 39.2, v + 0.4)
    H.rug(r, 35.5, 32.2, 39.3, 35.4, "cds_rug_blue")
    for u in (36.6, 37.5, 38.4):
        I.put(r, "cds_sofa", u, 34.95, 0, y=0.014, tint=TEAL)
    I.put(r, "cds_drum", 37.3, 33.7, y=0.014), I.put(r, "cds_shell", 36.2, 33.0, 120, y=0.014, tint=TEAL), I.put(r, "cds_shell", 38.5, 33.0, 235, y=0.014, tint=TEAL), I.put(r, "cds_drone", 37.3, 33.7, 25, y=0.384, loose=True)
    for u in (36.45, 37.95):                                                # the long table with eight places
        for s in (-1, 1):
            I.put(r, "cds_desk", u, 30.4 + s * 0.376, 0 if s < 0 else 180)
            for t in (-0.38, 0.38):
                I.put(r, "cds_task", u + t, 30.4 + s * 1.07, (180 if s < 0 else 0) + rng.uniform(-14, 14), tint=CHAIR)
    for p, u, v, rot in (("cds_rover", 36.2, 30.4, 40), ("cds_kitbox", 36.9, 30.2, 5), ("cds_kitbox", 37.5, 30.6, 190), ("laptop", 38.3, 30.15, 180), ("cds_drone", 37.9, 30.6, 0), ("laptop", 35.95, 30.75, 0), ("papers", 38.4, 30.6, 20), ("mug", 37.2, 30.75, 0)):
        I.put(r, p, u, v, rot, y=0.735, loose=True)
    # along the west wall: shelves and the tool board over a bench; along the south wall the machines
    I.put(r, "bench_joiner", 32.68, 26.6 + 0.2, 90, tint="#d0a874")
    I.item(r, (32.2, 24.22, 0, 38.4, 24.85, 0.90), "cds_oak"), I.item(r, (32.17, 24.21, 0.90, 38.43, 24.88, 0.94), "cds_white")
    for u in (32.9, 33.6, 34.3):
        I.put(r, "printer_3d", u, 24.55, 180, y=0.94, loose=True)
    I.put(r, "lamp_desk", 35.0, 24.5, 180, y=0.94, loose=True), I.put(r, "cds_kitbox", 35.4, 24.58, 180, y=0.94, loose=True), I.put(r, "monitor", 36.1, 24.45, 180, y=0.94, loose=True), I.put(r, "microscope", 36.8, 24.5, 180, y=0.94, loose=True), I.put(r, "box_carton", 37.6, 24.52, 170, y=0.94, loose=True), I.put(r, "cds_rover", 38.1, 24.55, 120, y=0.94, loose=True)
    for u in (35.4, 36.2, 37.2):
        I.put(r, "cds_stool", u, 25.3, 0, tint=WHITE)
    I.wall_put(r, "tool_board", "front", 34.3, y=1.55), I.wall_put(r, "tool_board", "front", 36.2, y=1.55)
    H.words(r, "front", 38.3, 2.0, "WEAR YOUR GLASSES", 0.12, 1.5, "cds_ink")
    for v in (31.5, 32.75):
        I.put(r, "shelf_stock", 32.42, v - 0.35, 90)
    I.put(r, "shelf_stock", 34.3, 35.5, 0), I.put(r, "cds_crates", 33.3, 35.5, 0), I.put(r, "cds_crates", 32.5, 35.5, 0)
    I.put(r, "whiteboard_mobile", 34.4, 32.6, 70), I.put(r, "camera_studio", 39.0, 26.6, 250)
    for u in (34.0, 37.6):
        for v in (25.9, 28.4, 30.9, 33.6):
            I.ceil_put(r, "strip_hung", u, v, 90, drop=0.5)


def teaching_second(H):
    I, R = H.I, H.r
    # 204: tables in fours; 205: four rows; 206: tables in fours; 203: study room; 207: computers
    fours = [(u, v, (i + j) % 2 == 1) for i, u in enumerate((51.4, 54.3, 57.2, 60.0)) for j, v in enumerate((7.1, 4.6, 1.95))]
    classroom(H, R["classroom 204"], [p for p in fours if p[:2] != (60.0, 7.1)], (59.7, 8.3), 55.6)
    r, rng = R["classroom 205"], H.b.rng("205")
    for v in (7.0, 5.35, 3.7, 2.05):
        for k in range(6):
            u = 63.75 + 1.55 * k
            if k > 2:
                u += 0.5
            I.put(r, "cds_desk", u, v, 180)
            for t in (-0.38, 0.38):
                I.put(r, "cds_task", u + t, v - 0.66, 180 + rng.uniform(-14, 14), tint=CHAIR)
                H.stuff(r, rng, u + t, v - 0.375, 180, 0.735, 0.3)
    front_of(H, r, (70.9, 8.8), 67.0)
    fours = [(u, v, (i + j) % 2 == 0) for i, u in enumerate((76.6, 79.5, 82.4, 85.2)) for j, v in enumerate((7.1, 4.6, 1.95))]
    classroom(H, R["classroom 206"], [p for p in fours if p[:2] != (76.6, 7.1) and p[:2] != (76.6, 1.95)], (77.3, 8.3), 81.0, "#3a4a5e", "left")
    for n, wall, vs in ((205, "left", (3.0, 6.8)), (205, "right", (4.3, 8.05)), (206, "left", (4.4, 8.1))):
        for v in vs:
            I.wall_put(R[f"classroom {n}"], "cds_plan", wall, v)
    r, rng = R["study room 203"], H.b.rng("203")
    for u in (51.4, 54.6, 57.8):
        for v in (16.1, 18.95):
            if (u, v) == (57.8, 16.1):
                I.put(r, "table_cafe", u, v, tint="#e4e2dc")
                for s in (-1, 1):
                    I.put(r, "cds_task", u, v + s * 0.75, 180 if s < 0 else 0, tint=CHAIR)
                continue
            table_of_four(H, r, rng, u, v, False, "#3a4a5e", 0.75)
    I.item(r, (49.9, 21.35, 0.70, 56.6, 21.86, 0.74), "cds_oak", solid=False), I.solid(r, (49.9, 21.35, 56.6, 21.86), 0, 0.74)
    for u in (50.0, 53.2, 56.45):
        I.item(r, (u - 0.03, 21.4, 0, u + 0.03, 21.86, 0.70), "cds_oak", solid=False)
    for k in range(8):
        u = 50.5 + 0.8 * k
        I.put(r, "cds_task", u, 20.95, 180 + rng.uniform(-14, 14), tint="#3a4a5e")
        H.stuff(r, rng, u, 21.35, 180, 0.74, 0.6)
    I.wall_put(r, "cds_plan", "right", 18.0), I.wall_put(r, "bookcase_low" if "bookcase_low" in I.kit.parts else "cubbies", "front", 53.0, tint="#c79a62"), I.put(r, "plant_floor", 60.4, 21.3, tint="#e6e4de")
    H.lamps(r, [51.0, 54.2, 57.4, 60.0], [15.6, 18.3, 21.0], 1.0)
    r, rng = R["computer room 207"], H.b.rng("207")
    for u, vs in ((81.6, range(4)), (83.6, range(4)), (85.6, range(4))):
        for k in vs:
            v = 15.6 + 1.52 * k
            I.put(r, "cds_desk", u, v, 90)
            for t in (-0.38, 0.38):
                I.put(r, "cds_task", u + 0.68, v + t, 270 + rng.uniform(-10, 10), tint=CHAIR)
                I.put(r, "computer_set", u - 0.02, v + t, 90, y=0.735, loose=True)
    I.wall_put(r, "cds_plan", "left", 18.4), I.put(r, "lectern_media", 80.0, 21.2, 135 - 45, tint="#e4e2dc")
    for u in (81.4, 84.8):
        for v in (15.4, 18.0, 20.6):
            I.ceil_put(r, "strip_hung", u, v, 0, drop=0.0)
