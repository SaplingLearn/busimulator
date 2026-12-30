"""The gym's five floors as cells, what is open between them, doors, stairs and the lift. Which room lies on which floor is READ from the
building's own floor map; the outline and the windows are those of the outside. refs/survey/gym-inside.md has the rest.

Names: 0 the ground floor, 2 and 3 over it, L1 and L2 under it. Heights are estimates that fit the windows.
"""
import math

from ._gym_kit import C, G, P, arc

L2, L1, G0, T2, T3 = -9.2, -4.6, 0.0, 5.3, 9.3               # the floors
UNDER = 8.95                                                 # the underside of the track
V0, V1, N0 = 34.3, 37.7, 37.85                               # the long corridor, and the rooms north of it
W = 0.6                                                      # the inner face of the west wall
E = 109.4                                                    # the corridor's end at Buick Street
A0, A17 = 191.62, 290.22                                     # the rotunda's glass, from the entrance round to the avenue
A = [A0 + (A17 - A0) * k / 17 for k in range(18)]            # and its panes
R0, R1 = 12.8, 12.95                                         # the round wall in the middle
S0, S1 = 12.95, 16.3                                         # the grand stair
SA, SB = 60.25, 119.75                                       # from its east end to its west end
GYM3 = (61.05, 1.5, 115.2, 34.15)
POOL = (14.45, 41.35, 37.3, 70.35)                           # ten lanes, along v
NORTH = 87.0
HX = (26.02, 17.3)                                           # the round stair in the fitness center
ROUND_PANES = 5.27                                           # its guard upstairs: white bars with a wooden cap (every photograph), and inside of them, on the edge of the hole, panes of glass (the owner, who knows the building)


def windows(H):
    """The tall panes of the front and the rotunda belong to two floors; the rest to the room behind them."""
    I, b = H.I, H.b
    for w in list(b.windows):
        if w.y0 < 0.1 and w.v < 14 and w.w > 8:             # the glass front round the two doors
            I.skip_window(w.i, "drawn in pieces round the doors")
            for a, z in ((0.68, 1.78), (3.94, 4.94), (7.1, 8.22)):
                H.light_from(w, w.y0, 4.5, span=(a, z))
            for d in (d for d in b.doors if d.v < 20):
                H.light_from(w, 2.62, 4.5, span=(d.u - 0.95, d.u + 0.95))
        elif w.y0 < 0.1 and w.v > 60 and 45 < w.u < 55:      # over the doors to the court
            I.skip_window(w.i, "the glass of the doors")
            for d in (d for d in b.doors if d.v > 60):
                H.light_from(w, 2.62, 3.24, span=(d.u - 0.95, d.u + 0.95))
        elif w.y0 < 0.1 and abs(w.facing - 270) < 3 and w.w > 10:    # its side: the porch's part and the lobby's
            I.skip_window(w.i, "shared out between the porch and the lobby")
            H.light_from(w, w.y0, 4.5, span=(14.68, 17.17)), H.light_from(w, w.y0, w.y1, span=(17.48, 25.95))
        elif w.y0 > 5 and w.y1 > 12:                          # over the canopy: under the track, and the track
            I.skip_window(w.i, "shared out between two floors")
            if w.y0 < 9:
                H.light_from(w, w.y0, UNDER - 0.05)
            H.light_from(w, T3 + 0.03, w.y1 - 0.05)
        elif w.facing == 90 and w.y0 < -1.5 and w.v > 42:    # Buick Street: high up in the theatre
            I.skip_window(w.i, "shared out between two floors")
            H.light_from(w, w.y0, -0.65)
            H.light_from(w, 0.7, w.y1)
        elif 80 < w.v and w.facing == 180:
            I.skip_window(w.i, "before the machine floor over the recreation pool")
        elif w.y1 - w.y0 < 2.45 and w.y0 > 0.2 and w.w < 0.8 or w.w < 2.1 and w.facing in (180.0,) or w.v > 60.3 and w.w == 4.04:
            I.skip_window(w.i, "the pane of a door")


def shell(H):
    c, I = H.cell, H.I
    # ---- through the floors
    c("rotunda", -1, arc(R0, 24.85, 155.15), h=9.5, floor="gy_pad", wall="gy_white", ceil="gy_ceiling", use="climbing")
    c("grand stair", -1, arc(S1, SA, SB) + arc(S0, SB, SA), h=UNDER - L1, floor="gy_hall", wall="gy_white", use="stairs")
    c("3-court gym", -1, GYM3, h=9.3, floor="gy_sport", wall="gy_grey", ceil="gy_deck_metal", use="gym")
    c("competition pool", -1, (10.1, N0, 41.6, 73.4), h=14.0, floor="gy_pool_tile", wall="gy_cream", ceil="gy_deck_metal", use="swimming pool")
    # ---- L2
    c("corridor L2", -2, [(42.0, V0), (51.2, V0), (51.2, 31.1), (60.9, 31.1), (60.9, V0), (E, V0), (E, V1), (42.0, V1)], use="corridor", ceil="gy_tiles")
    c("lift hall L2", -2, (44.35, N0, 49.5, 58.95), use="corridor", ceil="gy_tiles")
    for n, u in ((1, 49.65), (2, 59.55)):
        c(f"squash court {n}", -2, (u, N0, u + 9.75, 44.25), h=8.6, floor="gy_maple", wall="gy_court_wall", ceil="gy_ceiling", use="squash")
    c("court corridor", -2, (49.65, 44.4, 74.4, 46.6), use="corridor", ceil="gy_tiles")
    c("break lounge", -2, (69.45, N0, 74.4, 44.25), use="lounge", ceil="gy_tiles")
    for n in range(4):
        u = 49.65 + 6.21 * n
        c(f"racquetball court {6 - n}", -2, (u, 46.75, u + 6.1, 58.95), h=8.6, floor="gy_maple", wall="gy_court_wall", ceil="gy_ceiling", use="racquetball")
    c("classroom L2", -2, (74.55, N0, 80.6, 49.9), use="classroom", floor="vinyl_grey", ceil="gy_tiles")
    c("green room", -2, (80.75, N0, 85.8, 49.9), use="dressing", floor="vinyl_grey", ceil="gy_tiles")
    c("theatre passage", -2, [(85.95, N0), (90.6, N0), (90.6, 54.2), (115.25, 54.2), (115.25, 59.75), (85.95, 59.75)], use="corridor", ceil="gy_tiles")
    c("apparatus studio", -2, (90.75, N0, 100.4, 41.4), use="exercise room", floor="gy_studio", ceil="gy_tiles")
    c("dance theatre", -2, (90.75, 41.55, 115.25, 54.05), h=8.62, floor="gy_marley", wall="gy_ochre", ceil="gy_cloth", use="exercise room")
    # ---- L1
    west = P(15.05, 160)
    c("concourse L1", -1, [(W, V0), (17.02, V0), *arc(15.05, 126.7, 160), *arc(R1, 160, 120.25), *arc(16.45, 120.25, 59.75), *arc(R1, 59.75, 20), P(15.05, 20), (41.05, 22.71),
                           (41.05, V0), (51.2, V0), (51.2, 31.1), (60.9, 31.1), (60.9, V1), (W, V1)], use="corridor")
    c("ring L1", -1, arc(15.05, 160.4, 353) + arc(15.05, 367, 379.6) + arc(R1, 379.6, 160.4), use="corridor")
    c("corridor L1", -1, (61.05, V0, E, V1), use="corridor", ceil="gy_tiles")
    c("lift hall L1", -1, (44.35, N0, 49.5, 60.2), use="corridor", ceil="gy_tiles")
    c("studio 3", -1, [(25.94, 22.75), *arc(R0, 156, 269.6)[0:]], use="exercise room", floor="gy_studio", wall="gy_white")
    c("studio 4", -1, [*arc(R0, 270.4, 384), (26.1, 22.75)], use="exercise room", floor="gy_studio", wall="gy_white")
    c("studio 8", -1, [(W, 14.55), (11.0, 14.55), *arc(15.2, 191, 162), (W, 22.27)], use="exercise room", floor="gy_studio", wall="gy_white")
    c("studio 1", -1, (W, 22.42, 5.2, 34.15), use="exercise room", floor="gy_blue", wall="gy_white", ceil="gy_tiles")
    c("studio 2", -1, (5.35, 22.42, 10.1, 34.15), use="exercise room", floor="gy_blue", wall="gy_white", ceil="gy_tiles")
    c("sports shop", -1, [(10.25, 22.42), *arc(15.2, 161.35, 127), (16.87, 34.15), (10.25, 34.15)], use="shop", floor="gy_tan", ceil="gy_tiles")
    c("studio 5", -1, (41.2, 9.0, 52.5, 26.3), use="exercise room", floor="gy_studio", wall="gy_white", ceil="gy_tiles")
    c("cycling studio", -1, (41.2, 26.45, 51.05, 34.15), use="cycling room", floor="gy_black", wall="gy_navy", ceil="gy_tiles")
    c("family room", -1, [(33.62, 1.6), (41.05, 1.6), (41.05, 8.84), *arc(15.2, 325, 300)], use="play room", floor="gy_red", ceil="gy_tiles")
    c("courts gallery", -1, (49.65, 44.4, 74.4, 46.6), use="gallery", ceil="gy_tiles")
    c("art gallery", -1, [(80.75, N0), (90.6, N0), (90.6, 54.2), (115.25, 54.2), (115.25, 59.75), (80.75, 59.75)], use="gallery", floor="maple_strip", wall="gy_white")
    c("first aid L1", -1, (90.75, N0, 96.5, 41.4), use="first aid", floor="vinyl_grey", ceil="gy_tiles")
    c("day lockers L1", -1, (7.7, N0, 9.95, NORTH), use="corridor", floor="gy_locker_floor", wall="gy_wall_tile", ceil="gy_tiles")
    for n, v0, v1 in (("women's lockers", N0, 47.3), ("women's staff lockers", 47.45, 53.4), ("women's team lockers", 53.55, 58.5), ("family changing", 58.65, 62.4), ("men's team lockers", 62.55, 67.4),
                      ("men's staff lockers", 67.55, 73.4), ("men's lockers", 73.55, NORTH)):
        c(n, -1, (W, v0, 7.55, v1), use="lockers", floor="gy_locker_floor", wall="gy_wall_tile", ceil="gy_tiles")
    c("recreation pool", -1, (10.1, 73.55, 41.6, NORTH), h=4.45, floor="gy_pool_edge", wall="gy_cream", ceil="gy_white", use="swimming pool")
    c("aquatics office", -1, (41.75, 61.2, 44.2, 72.5), use="office", floor="vinyl_grey", ceil="gy_tiles")
    c("pool classroom", -1, (41.75, 73.7, 44.2, 86.0), use="classroom", floor="vinyl_grey", ceil="gy_tiles")
    # ---- the ground floor
    c("entrance", 0, (W, 14.6, 8.3, 17.25), h=4.6, floor="gy_black", wall="gy_white", use="waiting porch")
    c("lobby", 0, (W, 17.4, 9.4, V1), h=4.9, floor="gy_lobby", use="reception")
    c("concourse", 0, [(9.48, 18.0), P(R1, 178), *arc(R1, 178, 120.25)[1:], *arc(16.45, 120.25, 59.75), *arc(R1, 59.75, 9.06), (60.9, 19.6), (60.9, V1), (9.48, V1)], h=4.9, floor="gy_lobby", use="concourse")
    c("fitness center", 0, [P(15.05, t) for t in A] + [(32.5, 1.5), (52.4, 1.5), (52.4, 16.25), (41.85, 16.25), (41.85, 19.45), *arc(R0, 8.5, 24.4), *arc(R0, 155.6, 179)], h=4.9, floor="gy_blue", wall="gy_white", use="gym")
    c("training office 1", 0, (42.0, 16.4, 47.1, 19.45), h=3.0, use="office", floor="gy_tan", ceil="gy_tiles")
    c("training office 2", 0, (47.25, 16.4, 52.4, 19.45), h=3.0, use="office", floor="gy_tan", ceil="gy_tiles")
    c("fitness room A", 0, (52.55, 10.55, 60.9, 19.45), h=4.4, floor="gy_red", wall="gy_white", use="gym")
    c("fitness room B", 0, (52.55, 1.5, 60.9, 10.4), h=4.4, floor="gy_black", wall="gy_white", use="gym")
    c("corridor 0", 0, (61.05, V0, E, V1), h=3.6, use="corridor", ceil="gy_tiles")
    c("lift hall 0", 0, [(44.35, N0), (49.5, N0), (49.5, 54.0), (52.6, 54.0), (52.6, 59.8), (44.35, 59.8)], h=3.6, use="corridor", ceil="gy_tiles")
    c("men's lockers 0", 0, (49.65, N0, 55.4, 45.8), h=3.0, use="lockers", floor="gy_locker_floor", wall="gy_wall_tile", ceil="gy_tiles")
    c("women's lockers 0", 0, (49.65, 45.95, 55.4, 53.85), h=3.0, use="lockers", floor="gy_locker_floor", wall="gy_wall_tile", ceil="gy_tiles")
    c("first response office", 0, (55.55, N0, 64.9, 46.05), h=3.0, use="office", floor="vinyl_grey", ceil="gy_tiles")
    c("classroom 0", 0, (55.55, 46.2, 64.9, 59.75), h=3.6, use="classroom", floor="vinyl_grey", ceil="gy_tiles")
    c("clinic reception", 0, (65.05, N0, 73.0, 46.05), h=3.4, use="waiting room", floor="vinyl_grey", ceil="gy_tiles")
    c("rehabilitation gym", 0, [(73.15, N0), (95.0, N0), (95.0, 59.75), (65.05, 59.75), (65.05, 46.2), (73.15, 46.2)], h=4.0, use="rehabilitation", floor="gy_blue", ceil="gy_tiles")
    c("therapy pool", 0, (95.15, 47.6, 115.2, 59.75), h=4.4, use="therapy pool", floor="gy_pool_tile", wall="gy_wall_tile")
    c("treatment room", 0, (95.15, N0, 109.4, 47.45), h=3.4, use="treatment", floor="vinyl_grey", ceil="gy_tiles")
    c("pool stand", 0, (W, N0, 9.95, 72.5), h=9.4, floor="gy_concrete", wall="gy_cream", ceil="gy_deck_metal", use="spectators")
    c("stand washroom", 0, (W, 72.65, 9.95, 79.0), h=3.0, use="washroom", floor="gy_locker_floor", wall="gy_wall_tile", ceil="gy_tiles")
    # ---- 2
    core = arc(13.55, 120.25, 419.75) + arc(R0, 419.75, 480.25)
    c("fitness floor", 1, core, h=8.6, floor="gy_blue", wall="gy_white", use="gym")
    c("window ring", 1, arc(17.3, 120.25, A0) + [P(17.3, t) for t in A[1:]] + arc(13.63, A17, 120.25), h=UNDER - T2, floor="gy_tan", wall="gy_white", use="gym")
    c("landing 2", 1, [(W, V0), (9.05, V0), *arc(17.43, 167.0, 119.75), P(16.45, 119.75), *arc(16.45, 119.75, 59.75)[1:], *arc(13.63, 59.75, A17 - 359.6), P(17.1, A17 + 0.4), (43.95, 1.5), (43.95, V0), (60.9, V0), (60.9, V1), (W, V1)],
      h=UNDER - T2, floor="gy_tan", use="corridor")
    c("training suite", 1, [(W, 14.55), *arc(17.45, 189.9, 168.6), (8.92, 27.0), (W, 27.0)], h=3.4, floor="gy_blue", wall="gy_white", use="gym")
    c("first aid 2", 1, (W, 27.15, 8.92, 34.15), h=3.0, floor="vinyl_grey", use="first aid", ceil="gy_tiles")
    c("4-court gym", 1, (44.1, 5.18, 111.52, 31.17), h=9.9, floor="gy_maple", wall="gy_white", ceil="gy_deck_metal", use="gym")
    c("4-court gym south", 1, (44.1, 1.5, 115.2, 5.1), h=UNDER - T2, floor="gy_maple", wall="gy_white", use="gym")
    c("4-court gym north", 1, (44.1, 31.25, 115.2, 34.15), h=UNDER - T2, floor="gy_maple", wall="gy_white", use="gym")
    c("4-court gym east", 1, (111.6, 5.18, 115.2, 31.17), h=UNDER - T2, floor="gy_maple", wall="gy_white", use="gym")
    c("corridor 2", 1, (61.05, V0, E, V1), h=3.3, use="corridor", ceil="gy_tiles")
    c("lift hall 2", 1, (44.35, N0, 49.5, 59.8), h=3.3, use="corridor", ceil="gy_tiles")
    for n, k in (("women's staff lockers 2", 0), ("men's staff lockers 2", 1), ("women's lockers 2", 2), ("men's lockers 2", 3)):
        c(n, 1, (49.65, N0 + 5.49 * k, 57.0, N0 + 5.49 * k + 5.34), h=3.0, use="lockers", floor="gy_locker_floor", wall="gy_wall_tile", ceil="gy_tiles")
    c("studio 7", 1, (57.15, N0, 67.2, 48.85), h=3.6, floor="gy_studio", wall="gy_white", use="exercise room", ceil="gy_tiles")
    c("teaching kitchen", 1, (67.35, N0, 75.0, 48.85), h=3.2, floor="vinyl_grey", use="kitchen", ceil="gy_tiles")
    c("classroom 2", 1, (75.15, N0, 82.5, 48.85), h=3.2, floor="vinyl_grey", use="classroom", ceil="gy_tiles")
    c("department offices", 1, [(57.15, 49.0), (82.65, 49.0), (82.65, N0), (109.4, N0), (109.4, 49.85), (99.85, 49.85), (99.85, 59.75), (57.15, 59.75)], h=3.2, floor="carpet_grey", use="open office", ceil="gy_tiles")
    c("conference room", 1, (100.0, 50.0, 109.4, 59.75), h=3.2, floor="carpet_blue", use="meeting room", ceil="gy_tiles")
    # ---- 3
    c("track ring", 2, arc(17.3, 90, A0) + [P(17.3, t) for t in A[1:]] + arc(13.63, A17, 90), h=4.55, floor="gy_track", wall="gy_white", use="track")
    c("track south", 2, [P(17.2, A17 + 0.4), (115.2, 1.5), (115.2, 5.1), (31.7, 5.1), P(13.63, A17 + 0.4)], h=4.55, floor="gy_track", wall="gy_white", use="track")
    c("track north", 2, (26.12, 31.25, 115.2, 34.75), h=4.55, floor="gy_track", wall="gy_white", use="track")
    c("track east", 2, (111.6, 5.18, 115.2, 31.17), h=4.55, floor="gy_track", wall="gy_white", use="track")
    c("track lobby", 2, [(41.9, 34.9), (49.5, 34.9), (49.5, 49.0), (44.35, 49.0), (44.35, V1), (41.9, V1)], h=3.0, floor="gy_tan", use="lobby", ceil="gy_tiles")


def ways(H):
    """What is open, glazed or has a door."""
    I, j, g, d, r = H.I, H.join, H.wall_glass, H.door, H.rail
    for q in H.b.doors:                                      # two pairs from the square, two from the court behind the house
        I.entry(H["entrance" if q.v < 20 else "lift hall 0"], q, frame="gy_frame")
    g("entrance", "lobby", W, 8.3, 0.0, 4.5, [(2.86, 1.9, 2), (6.02, 1.9, 2)])
    j("lobby", "concourse", 0.0, 4.88)
    # the rotunda and the grand stair
    for hall, y, top in (("concourse", 0.0, 4.85), ("concourse L1", L1, -0.47)):
        low = lambda u, v: 88 < math.degrees(math.atan2(v - C[1], u - C[0])) < 111 and hall != "concourse"      # nobody fits under the stair there
        j(hall, "grand stair", y, top, only=lambda u, v: not low(u, v))
        if hall != "concourse":
            j(hall, "grand stair", y + 1.05, top, only=low)
        j(hall, "rotunda", y, top)
    j("landing 2", "grand stair", T2, UNDER - 0.02)
    j("rotunda", "grand stair", L1, 4.88, only=lambda u, v: not 88 < math.degrees(math.atan2(v - C[1], u - C[0])) < 111)
    j("rotunda", "grand stair", L1 + 1.05, 4.88, only=lambda u, v: 88 < math.degrees(math.atan2(v - C[1], u - C[0])) < 111)
    beside = lambda u, v: 78 < math.degrees(math.atan2(v - C[1], u - C[0])) < 102                  # the stair to the track runs along there
    j("fitness floor", "grand stair", T2, UNDER - 0.02, only=lambda u, v: not beside(u, v))
    j("fitness floor", "grand stair", T2 + 1.07, UNDER - 0.02, only=beside)
    j("concourse L1", "ring L1", L1, -0.47)
    j("concourse L1", "corridor L1", L1, -0.47), j("concourse", "corridor 0", 0.0, 3.58), j("landing 2", "corridor 2", T2, T2 + 3.28)
    outside = lambda u, v: math.hypot(u - C[0], v - C[1]) > 15.5
    r("concourse", "rotunda", 0.0)
    r("concourse", "grand stair", 0.0, only=outside), r("landing 2", "grand stair", T2, only=outside)
    r("fitness floor", "grand stair", T2)
    # L2
    I.opening(H["corridor L2"], H["lift hall L2"], at=47.0, w=4.4, h=3.0, frame="gy_white")
    d("lift hall L2", "court corridor", at=45.5, w=1.6, leaves=2)
    I.opening(H["court corridor"], H["break lounge"], at=71.9, w=3.0, h=2.6, frame="gy_white")
    for n, u in ((1, 52.4), (2, 66.5)):
        g("court corridor", f"squash court {n}", u - 1.4, u + 1.4, L2, L2 + 2.4, [(u, 0.9, 1)], h=2.05)
    for n in range(4):
        u = 49.65 + 6.21 * n + 3.05
        g("court corridor", f"racquetball court {6 - n}", u - 1.6, u + 1.6, L2, L2 + 2.4, [(u, 0.9, 1)], h=2.05)
    for n in ("classroom L2", "green room", "apparatus studio"):
        d("corridor L2", n)
    I.opening(H["corridor L2"], H["theatre passage"], at=88.3, w=3.4, h=3.0, frame="gy_white")
    d("theatre passage", "dance theatre", at=42.6, w=1.7, leaves=2, leaf="door_dark"), d("theatre passage", "dance theatre", at=108.0, w=1.7, leaves=2, leaf="door_dark")
    # L1
    d("concourse L1", "studio 1"), d("concourse L1", "studio 2")
    g("concourse L1", "sports shop", 10.4, 16.7, L1, L1 + 2.9, [(13.4, 1.8, 2)])
    g("ring L1", "studio 8", 15.0, 22.0, L1, L1 + 2.8, [(18.9, 1.7, 2)], axis=1)
    d("ring L1", "studio 3", at=16.0), d("ring L1", "studio 4", at=16.0)
    g("ring L1", "studio 5", 15.8, 19.3, L1, L1 + 2.8, [(17.6, 1.7, 2)], axis=1)
    g("concourse L1", "cycling studio", 27.0, 33.8, L1, L1 + 2.8, [(29.6, 1.7, 2)], axis=1)
    d("ring L1", "family room")
    g("corridor L1", "3-court gym", 61.6, 109.0, L1, L1 + 2.9, [(66.0, 1.9, 2), (84.0, 1.9, 2), (102.0, 1.9, 2)], step=2.4)
    g("corridor 0", "3-court gym", 61.6, 109.0, 0.95, 3.4, step=2.4)
    I.opening(H["concourse L1"], H["lift hall L1"], at=47.0, w=4.4, h=3.0, frame="gy_white")
    I.opening(H["concourse L1"], H["day lockers L1"], at=8.8, w=1.9, h=2.7, frame="gy_white")
    g("concourse L1", "competition pool", 10.4, 41.3, L1, -0.6, step=2.2)
    d("lift hall L1", "courts gallery", at=45.5, w=1.6, leaves=2)
    g("corridor L1", "squash court 2", 61.3, 69.0, L1 + 1.0, L1 + 3.2)
    g("concourse L1", "squash court 1", 50.2, 59.0, L1 + 1.0, L1 + 3.2)
    for n in (1, 2):
        g("courts gallery", f"squash court {n}", 49.9 + 9.9 * (n - 1), 59.2 + 9.9 * (n - 1), L1 + 0.95, L1 + 3.2)
    for n in range(4):
        g("courts gallery", f"racquetball court {6 - n}", 49.8 + 6.21 * n, 55.6 + 6.21 * n, L1 + 0.95, L1 + 3.2)
    g("corridor L1", "art gallery", 81.0, 90.3, L1, L1 + 3.0, [(85.7, 1.8, 2)])
    d("art gallery", "first aid L1")
    g("art gallery", "dance theatre", 42.5, 53.5, L1 + 0.95, L1 + 3.1, axis=1), g("art gallery", "dance theatre", 92.0, 96.5, L1 + 0.95, L1 + 3.1)
    for n in ("women's lockers", "women's staff lockers", "women's team lockers", "family changing", "men's team lockers", "men's staff lockers", "men's lockers"):
        d("day lockers L1", n, leaf="door_steel", style="flush")
    d("day lockers L1", "competition pool", at=45.0, w=1.0, glazed=0.5), d("day lockers L1", "competition pool", at=68.0, w=1.0, glazed=0.5), d("day lockers L1", "recreation pool", at=80.0, w=1.0, glazed=0.5)
    g("competition pool", "recreation pool", 10.6, 41.0, L1, L1 + 2.9, [(13.0, 1.0, 1), (38.9, 1.0, 1)], step=2.4)
    d("competition pool", "aquatics office", at=66.0), d("recreation pool", "pool classroom", at=79.0)
    # the ground floor
    g("concourse", "competition pool", 10.4, 41.3, 0.0, 4.7, step=2.2)
    I.opening(H["lobby"], H["pool stand"], at=8.2, w=1.8, h=2.6, frame="gy_white")
    j("pool stand", "competition pool", 0.0, 9.38)
    r("pool stand", "competition pool", 0.0, glass=True)
    d("pool stand", "stand washroom", at=9.0)
    g("fitness center", "concourse", 17.9, 22.8, 0.0, 4.7, [(20.4, 1.7, 2)], axis=1)
    g("fitness center", "rotunda", 14.7, 18.9, 0.0, 4.7), g("fitness center", "rotunda", 33.1, 37.4, 0.0, 4.7)      # to both sides of the rock
    I.opening(H["concourse"], H["fitness center"], at=40.2, w=2.6, h=3.0, frame="gy_white")
    for n in (1, 2):
        d("fitness center", f"training office {n}")
    for n, v0, v1, at in (("A", 10.8, 16.0, 13.4), ("B", 1.9, 10.1, 7.0)):
        g("fitness center", f"fitness room {n}", v0, v1, 0.0, 3.2, [(at, 1.7, 2)], axis=1)
    j("concourse", "lift hall 0", 0.0, 3.58)
    d("lift hall 0", "men's lockers 0", at=41.0, leaf="door_steel", style="flush"), d("lift hall 0", "women's lockers 0", at=50.0, leaf="door_steel", style="flush")
    d("concourse", "first response office", at=58.0)
    d("lift hall 0", "classroom 0") if False else d("first response office", "classroom 0")
    g("corridor 0", "clinic reception", 65.3, 72.8, 0.0, 3.0, [(69.0, 1.8, 2)])
    d("clinic reception", "rehabilitation gym", at=42.0, w=1.7, leaves=2)
    d("rehabilitation gym", "therapy pool", at=53.0, w=1.0, glazed=0.5), d("rehabilitation gym", "treatment room", at=43.0)
    # 2
    j("fitness floor", "window ring", T2, UNDER - 0.02), j("fitness floor", "landing 2", T2, UNDER - 0.02), j("window ring", "landing 2", T2, UNDER - 0.02, only=lambda u, v: v < 5)
    d("window ring", "training suite", at=19.0, w=1.7, leaves=2, style="glass", glazed=1.0)
    d("landing 2", "first aid 2", at=6.0)
    g("landing 2", "competition pool", 10.4, 41.3, T2, UNDER - 0.2, step=2.2)
    for s, n in ((-1, "south"), (1, "north"), (0, "east")):
        j("4-court gym", f"4-court gym {n}", T2, UNDER - 0.02)
    j("4-court gym south", "4-court gym east", T2, UNDER - 0.02), j("4-court gym north", "4-court gym east", T2, UNDER - 0.02)
    g("landing 2", "4-court gym", 8.0, 28.0, T2, T2 + 3.0, [(17.5, 1.9, 2)], step=2.4, axis=1)
    for u in (70.0, 86.0, 102.0):
        d("corridor 2", "4-court gym north", at=u, w=1.8, leaves=2)
    I.opening(H["landing 2"], H["lift hall 2"], at=47.0, w=4.4, h=2.9, frame="gy_white")
    for k, n in enumerate(("women's staff lockers 2", "men's staff lockers 2", "women's lockers 2", "men's lockers 2")):
        d("lift hall 2", n, at=N0 + 5.49 * k + (4.3 if k == 0 else 2.6), leaf="door_steel", style="flush")
    g("corridor 2", "studio 7", 61.3, 67.0, T2, T2 + 2.8, [(64.2, 1.7, 2)])
    d("corridor 2", "teaching kitchen"), d("corridor 2", "classroom 2")
    g("corridor 2", "department offices", 83.0, 95.0, T2, T2 + 2.8, [(86.0, 1.8, 2)])
    d("department offices", "conference room", at=54.0, glazed=1.0, style="glass", leaf="gy_frame")
    # 3: the track
    for a, b in (("track ring", "track south"), ("track ring", "track north"), ("track south", "track east"), ("track north", "track east")):
        j(a, b, T3, T3 + 4.5)
    j("track ring", "fitness floor", T3, 13.85), r("track ring", "fitness floor", T3, only=lambda u, v: not (v > 28 and u < 20))
    for n in ("south", "north", "east"):
        j(f"track {n}", "4-court gym", T3, 13.8), r(f"track {n}", "4-court gym", T3)
    I.opening(H["track lobby"], H["track north"], at=45.7, w=3.0, h=2.7, frame="gy_white")


def stairs(H):
    I = H.I
    mid = (S0 + S1) / 2
    I.lift((42.0, 37.95, 44.15, 40.2), [(-2, H["corridor L2"], "back"), (-1, H["concourse L1"], "back"), (0, H["concourse"], "back"), (1, H["landing 2"], "back"), (2, H["track lobby"], "back")])
    rooms = tuple(H[n] for n in ("grand stair", "concourse L1", "concourse", "landing 2", "rotunda", "fitness floor"))
    H.curved("grand stair", "concourse", C, S0 + 0.35, S1 - 0.15, SB - 1.6, SA + 0.1, L1, G0, lands=(9, 18), n=27, rooms=rooms, foot=P(mid, SB - 0.5), head=P(mid, SA - 2.6))
    H.curved("concourse", "landing 2", C, S0 + 0.35, S1 - 0.15, SB - 0.1, SA + 0.1, G0, T2, lands=(10, 21), n=32, rooms=rooms, foot=P(mid, SB + 2.6), head=P(mid, SA - 2.6))
    # the round stair of the fitness center: half a turn round its south side, up through a round hole
    I.round_void(H["fitness center"], H["fitness floor"], HX, 5.35, rail=None)
    H.curved("fitness center", "fitness floor", HX, 3.0, 4.75, 172, 350, G0, T2, lands=(15,), n=32, wide=1.4, head=P(6.1, 361, HX))
    m = I.stair_runs[-1][0]
    q = [P(3.0, 350, HX), P(5.5, 350, HX), P(5.5, 372, HX), P(3.0, 372, HX)]        # a landing from its last step to the edge of the floor
    m.prism("gy_white", q, T2 - 0.3, T2 - 0.004, False)
    H.paint(m, "gy_tread", q, T2 + 0.003)
    I.walks.append((q, T2, T2, None, "landing")), I.solids.append((q, T2 - 0.3, T2, "stair"))
    for a, b in ((P(4.75, 350, HX), P(5.38, 350, HX)), (P(3.04, 350, HX), P(3.04, 361, HX)), (P(3.04, 361, HX), P(3.04, 372, HX)), (P(3.04, 372, HX), P(5.38, 372, HX)),
                 *((P(5.38, t, HX), P(5.38, min(t + 13, 710), HX)) for t in range(372, 710, 13))):
        H.bars(m, a, b, T2, T2, posts=False)
        I._fence(a, b, T2 - 0.3, T2 + 1.07)
    for t in range(372, 710, 13):                            # the panes: from the rim to just under the cap, each held at its ends
        a, b = P(ROUND_PANES, t + 0.35, HX), P(ROUND_PANES, min(t + 13, 710) - 0.35, HX)
        m.sheet("glass", (a[0], T2 - 0.12, -a[1]), (b[0], T2 - 0.12, -b[1]), (b[0], T2 + 1.0, -b[1]), (a[0], T2 + 1.0, -a[1]))
        m.rod("steel", (a[0], T2 + 1.0, -a[1]), (b[0], T2 + 1.0, -b[1]), 0.012, 4)
        for p in (a, b):
            m.rod("steel", (p[0], T2 - 0.12, -p[1]), (p[0], T2 + 1.0, -p[1]), 0.012, 4)
    # up to the running track, along the round wall
    H.curved("fitness floor", "track ring", C, 11.0, 12.6, 80, 122, T2, T3, lands=(12,), n=24, wide=1.2, foot=P(11.8, 77), head=P(14.4, 126))
    m = I.stair_runs[-1][0]
    q = [P(11.0, 122), P(13.7, 122), P(13.7, 130), P(11.0, 130)]
    m.prism("gy_white", q, T3 - 0.35, T3 - 0.004, False)
    H.paint(m, "gy_tread", q, T3 + 0.003)
    I.walks.append((q, T3, T3, None, "landing")), I.solids.append((q, T3 - 0.35, T3, "stair"))
    for a, b in ((P(12.56, 122), P(13.58, 122)), (P(11.04, 122), P(11.04, 130)), (P(11.04, 130), P(13.58, 130)), (P(13.58, 120.3), P(13.58, 122))):
        H.bars(m, a, b, T3, T3)
        I._fence(a, b, T3 - 0.3, T3 + 1.07)
    # the plain ones
    I.stair(H["corridor L2"], H["concourse L1"], (52.0, 31.25, 60.0, 33.4), up="left", mat="gy_tread", rail=("gy_white", "gy_white", "maple"), side="gy_white")
    I.stair(H["theatre passage"], H["art gallery"], (98.5, 57.7, 106.5, 59.5), up="right", mat="gy_tread", rail=("gy_white", "gy_white", "maple"), side="gy_white")
    I.stair(H["lift hall 2"], H["track lobby"], (44.55, 41.2, 46.15, 47.9), up="front", mat="gy_tread", rail=("gy_white", "gy_white", "maple"), side="gy_white", under="open")
