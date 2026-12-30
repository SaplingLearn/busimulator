"""The fourth floor of questrom.py: classrooms, the three event rooms on the river, the graduates' centre in the west, the registrar,
team rooms and what serves the events. The main stair does not come up here. Sources and what is estimated: refs/survey/questrom-inside.md.

READ: which room lies where (map of floor 4), seats and kind of seating of the classrooms. ESTIMATE: small offices are as wide as the
windows outside allow, so there are fewer than on the map."""
from . import _questrom_spine as spine
from ._questrom_offices import corner, desks, office
from ._questrom_rooms import N, S
from ._questrom_second import BLACK, FOUR, NET, ceiling, inner, meeting, round_table, tiered
from ._questrom_third import flat
from .questrom import H2, LEVEL, ROOM

Y, K, A, B = LEVEL[3], 3, 31.14, 12.0                     # height; the north row's wall and the south row's wall towards the halls
NORTH = {"418": (14.12, A, 23.4, N), "420": (23.52, A, 31.95, N), "424": (43.42, A, 51.9, N)}
SOUTH = {"414": (24.95, 3.3, 32.5, B), "412": (32.62, 3.3, 42.1, B), "410": (42.62, S, 51.5, B), "408": (51.62, S, 60.9, B), "406": (61.02, S, 75.4, B), "404": (75.52, S, 88.7, B)}
EVENT = {"426": (52.02, A, 60.5, N), "428": (60.62, A, 70.2, N), "430": (70.32, A, 78.8, N)}
TEAM = {"402 A": (88.82, 8.75, 92.5, B), "402 C": (95.6, 9.8, 97.9, 15.5), "402 D": (92.52, 3.3, 97.9, 6.95), "402 F": (88.82, 3.3, 92.4, 6.95), "416 G": (8.12, 12.62, 13.98, 17.28)}
WEST = (9.05, 12.65, 16.9, 21.17, 25.43, 29.69, 33.95, 37.6)          # walls between the offices on Silber Way
SOUTHWEST = (5.8, 8.9, 12.71, 16.52, 20.36, 23.8)                    # and between those on the avenue


def shell(H):
    I, R, cell = H.I, H.r, H.cell
    spine.shell(H, 4, west=14.12, south=14.12, straight=True, ends=(92.1, 94.0), east=False)
    r = lambda name: R[f"{name} 4"]
    ncorr, scorr, ngal, sgal, passage = (r(n) for n in ("north corridor", "south corridor", "north gallery", "south gallery", "passage"))
    off = dict(use="office", floor="qu_carpet", h=2.7)
    spine.rooms(H, 4, {**NORTH, **SOUTH, "419": (24.3, 15.65, 32.42, 28.55)})
    spine.rooms(H, 4, EVENT, "event room", use="meeting room", floor="qu_stripes")
    spine.rooms(H, 4, TEAM, "team room", use="meeting room", ceil="qu_tiles", h=2.7)
    H.paint4 = spine.washrooms(H, 4)
    # ---- the graduates' centre: offices along the streets round one large room
    main = cell("graduate center", K, [(4.02, 10.02), (23.8, 10.02), (23.8, B), (14.0, B), (14.0, 12.5), (8.0, 12.5), (8.0, 17.4), (14.0, 17.4), (14.0, 36.28), (4.02, 36.28)], use="lounge", floor="qu_carpet", h=H2)
    for k in range(7):
        q = cell(f"office 416 W{k + 1}", K, (0.36, WEST[k] + (0.06 if k else 0), 3.9, WEST[k + 1] - (0.06 if k < 6 else 0)), **off)
        H.glass(q, main, max(q.rect[1], 10.02) + 0.1, min(q.rect[3], 36.28) - 0.1, Y + 2.5, [(min(q.rect[3], 36.28) - 0.8, 0.9, 1, q)], edge=1)
    for k in range(5):
        q = cell(f"office 416 S{k + 1}", K, (SOUTHWEST[k] + (0.06 if k else 0), 6.3, SOUTHWEST[k + 1] - (0.06 if k < 4 else 0), 9.9), **off)
        H.glass(q, main, q.rect[0] + 0.1, q.rect[2] - 0.1, Y + 2.5, [(q.rect[2] - 0.8, 0.9, 1, q)], edge=0)
    for k, (a, b) in enumerate(((5.8, 9.34), (9.46, 13.98))):
        q = cell(f"office 416 N{k + 1}", K, (a, 36.4, b, N), **off)
        H.glass(q, main, a + 0.1, b - 0.1, Y + 2.5, [(a + 0.8, 0.9, 1, q)], edge=0)
    H.glass(R["team room 416 G"], main, 12.8, 17.1, Y + 2.5, [(16.3, 0.9, 1, R["team room 416 G"])], edge=1)
    H.glass(ncorr, main, 28.8, 30.95, Y + 2.5, [(29.85, 1.7, 2, main)], edge=1)
    # ---- the registrar
    reg = cell("registrar 422", K, [(36.42, A), (43.3, A), (43.3, 33.88), (39.18, 33.88), (39.18, 36.38), (36.2, 36.38), (36.2, 37.2), (35.12, 37.2), (35.12, 34.62), (36.42, 34.62)], use="office", floor="qu_carpet", h=2.7)
    for n, rect, at, edge in (("A", (32.07, A, 36.3, 34.5), 32.6, 1), ("B", (32.07, 34.62, 35.0, 37.2), 35.4, 1), ("C", (32.07, 37.32, 36.2, N), 35.66, 0), ("D", (36.32, 36.5, 43.3, N), 38.2, 0), ("E", (39.3, 34.0, 43.3, 36.38), 34.7, 1)):
        q = cell(f"office 422 {n}", K, rect, **off)
        I.door(reg, q, at=at, w=0.85 if n == "C" else 0.9, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="vision", into=q)
    H.glass(reg, ncorr, 36.6, 43.2, Y + 2.5, [(38.2, 1.0, 1, reg)], edge=0)
    # ---- computers in the middle, team rooms and a corner to sit in the south-east
    comp = cell("computer room 427", K, (45.8, 18.7, 51.98, 27.0), use="classroom", floor="qu_carpet", h=2.7)
    hub = cell("team rooms 402", K, [(88.82, 7.07), (97.9, 7.07), (97.9, 9.68), (95.48, 9.68), (95.48, 15.5), (94.12, 15.5), (94.12, 11.98), (92.62, 11.98), (92.62, 8.63), (88.82, 8.63)], use="corridor", floor="qu_carpet", h=2.7)
    seat = cell("lounge 4", K, (92.7, 15.63, 97.9, 20.4), use="lounge", floor="qu_floor", h=H2)
    H.join(sgal, seat, Y, Y + H2 - 0.01)
    team = lambda n: R[f"team room {n}"]
    H.glass(hub, sgal, 12.2, 15.4, Y + 2.5, [(13.8, 1.0, 1, hub)], edge=1)
    for n, at, edge, lo, hi in (("402 A", 9.6, 1, 8.85, 11.9), ("402 C", 10.6, 1, 9.9, 15.4), ("402 D", 93.4, 0, 92.7, 97.8), ("402 F", 91.6, 0, 88.95, 92.3)):
        H.glass(team(n), hub, lo, hi, Y + 2.5, [(at, 0.85, 1, team(n))], edge=edge)
    # ---- behind the events: pantry and kitchen
    kit = dict(use="kitchen", floor="tile_grey", wall="tile_white", ceil="ceiling_white", h=2.7)
    pantry = cell("pantry", K, (78.92, A, 89.9, N), **kit)
    kitchen = cell("kitchen", K, [(90.02, A), (92.22, A), (92.22, 28.7), (97.9, 28.7), (97.9, N), (90.02, N)], **kit)
    store = cell("kitchen store", K, (94.1, 20.52, 97.9, 28.58), **kit)
    H.door(ngal, pantry, 81.2, into=pantry), I.door(pantry, kitchen, at=35.2, w=1.0, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="vision", into=kitchen), I.door(kitchen, store, at=95.2, w=0.95, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="flush", into=store)
    # ---- doors of the classrooms and event rooms
    room = lambda n: R[f"classroom {n}"]
    for n, a, ats in (("418", ncorr, (14.95, 22.5)), ("420", ncorr, (24.4, 31.1)), ("424", ncorr, (44.3, 51.0)), ("414", scorr, (25.75, 31.6)), ("412", scorr, (33.5, 41.2)), ("410", scorr, (43.5, 50.6)), ("408", sgal, (53.0, 60.0)), ("406", sgal, (62.0, 74.4)), ("404", sgal, (76.4, 87.8)), ("419", passage, (16.45, 27.75))):
        for at in ats:
            H.door(a, room(n), at, into=room(n))
    ev = [R[f"event room {n}"] for n in EVENT]
    for q, ats in zip(ev, ((53.2, 59.4), (62.0, 68.8), (71.6, 77.6))):
        for at in ats:
            H.door(ngal, q, at, w=1.7, leaves=2, into=q)
    e, f, lo, hi = H.shared(ev[1], ev[2])[0]                 # the folding wall between two of them is open today
    H.hole(ev[1], ev[2], e, f, lo + 0.9, hi - 0.9, Y, Y + 2.8)
    H.door(sgal, comp, 20.6, into=comp)
    spine.shut(H, 4, (("south corridor", "back", 43.9), ("south corridor", "back", 48.6), ("north corridor", "front", 43.9), ("north corridor", "front", 48.6), ("north gallery", "front", 90.4), ("south gallery", "back", 83.2), ("south gallery", "back", 90.6)))


def build(H):
    halls(H), teaching(H), events(H), H.paint4(), graduates(H), offices(H), kitchen(H)


def halls(H):
    spine.dress(H, 4,
                words=[*(("north corridor", "back", at, "ROOM " + t) for t, at in (("418", 18.7), ("420", 27.7), ("424", 47.6))), ("north corridor", "back", 38.2, "REGISTRAR"), *(("north gallery", "back", at, "EVENT ROOM " + t) for t, at in (("426", 56.3), ("428", 65.4), ("430", 74.6))),
                       *(("south corridor", "front", at, "ROOM " + t) for t, at in (("414", 28.7), ("412", 37.3), ("410", 47.0))), *(("south gallery", "front", at, "ROOM " + t) for t, at in (("408", 56.5), ("406", 68.2), ("404", 82.1))), ("passage", "left", 22.1, "ROOM 419"), ("north gallery", "front", 88.0, "WASHROOMS"), ("south gallery", "front", 91.4, "TEAM ROOMS >")],
                sheets=(("north corridor", "back", 18.7), ("north corridor", "back", 27.7), ("north corridor", "front", 28.6), ("south corridor", "front", 28.7), ("south corridor", "back", 39.0), ("south gallery", "front", 56.5), ("south gallery", "front", 84.0), ("passage", "right", 24.8)),
                pictures=(("north corridor", "back", 47.6, "picture_landscape"), ("north corridor", "front", 39.0, "picture_abstract"), ("south corridor", "front", 37.3, "poster"), ("south corridor", "front", 47.0, "picture_abstract"), ("south corridor", "back", 28.3, "picture_landscape"), ("south gallery", "front", 66.0, "picture_landscape"), ("south gallery", "front", 70.4, "picture_abstract"),
                          ("north gallery", "back", 65.4, "picture_landscape"), ("north gallery", "back", 74.6, "picture_abstract"), ("north gallery", "back", 56.3, "picture_abstract"), ("north gallery", "front", 86.0, "poster"), ("west lift hall", "left", 24.5, "picture_landscape")),
                bins=(("south gallery", 61.0, 12.5, 180), ("north corridor", 22.0, 29.1, 0), ("north gallery", 83.6, 30.6, 0)))


def teaching(H):
    I, R = H.I, H.r
    honey = dict(look=("qu_honey", "qu_front", "qu_honey_front"), tint=BLACK)
    for n in ("406", "404"):
        tiered(H, n, (12, 14, 16, 16, 14), side=-1, bw=6.6, rise=0.22, r0=4.0, pitch=1.45, **honey)
        u0, _, u1, _ = SOUTH[n]
        for s in (-1, 1):                                    # white boards and a screen on either side of the slates
            I.wall_put(R[f"classroom {n}"], "tv_wall", "left" if s < 0 else "right", 9.6)
    for n in ("410", "408"):
        tiered(H, n, (10, 10, 10, 10, 10), side=-1, bw=4.8, rise=0.22, pitch=1.42, **honey)
    inner(H, "419")
    rows = [(a, 2.75 + 1.22 * j) for j in range(5) for a in (-3.2, -1.38, 1.38, 3.2)]
    flat(H, "412", rows, seats=2, pitch=0.86, chair="qu_chair_net", tint=BLACK)
    flat(H, "414", [(a, 2.75 + 1.22 * j, k) for j in range(5) for a, k in ((-1.98, 2), (0.0, 3), (1.98, 2))], chair="qu_chair_net", tint=BLACK)
    for n, count, tint in (("418", 44, "#3f5f7a"), ("420", 44, "#8c3a34"), ("424", 36, "#5d6f58")):
        places = [(s * (0.95 + 0.86 * k), 2.9 + 1.02 * j, 1) for j in range(6) for k in range(4) for s in (-1, 1)]
        flat(H, n, places[:count], part=None, chair="qu_chair_tablet", tint=tint, side=1)


def events(H):
    """The event rooms: rows of chairs before a desk to speak from, round tables, tables in a horseshoe; ring lamps, red light in the ceiling."""
    I, R = H.I, H.r
    for k, n in enumerate(EVENT):
        r, rng = R[f"event room {n}"], H.b.rng(f"event {n}")
        u0, v0, u1, v1 = r.rect
        um = (u0 + u1) / 2
        H.strip(r, 0, 0.95, "qu_grey", 0.02)
        for u in (um - 2.3, um + 2.3):
            for v in (33.6, 37.4):
                I.ceil_put(r, "qu_disc", u, v), I.light(r, u, v, 2.4, 1.1)
        tray(H, r)
        if n == "426":
            for j in range(5):
                for i in range(8):
                    a = (i - 3.5) * 0.62 + (0.45 if i > 3 else -0.45)
                    I.put(r, "qu_chair_four", um + a, 34.2 + 0.98 * j, rng.uniform(-4, 4), tint=BLACK, tint2="#8f9396")
            I.put(r, "qu_lectern", um - 2.2, 32.6, 170), I.wall_put(r, "tv_wall", "front", um)
        elif n == "428":
            for u, v in ((62.9, 33.8), (62.9, 37.8), (66.0, 35.7), (66.0, 39.0)):
                round_table(H, r, rng, u, v, 6, "qu_table_library", "qu_chair_four", 1.06, tint=BLACK, tint2="#8f9396", few=0.4)
            I.wall_put(r, "tv_wall", "front", um)
        else:
            for u in (72.7, 74.55, 76.4):
                I.put(r, "qu_folding", u, 38.6, 0)
                for a in (-0.45, 0.45):
                    I.put(r, "qu_chair_net", u + a, 39.25, rng.uniform(-8, 8), tint=NET)
            for u, s in ((72.4, -1), (76.7, 1)):
                for v in (37.2, 35.35):
                    I.put(r, "qu_folding", u, v, 90)
                    for a in (-0.45, 0.45):
                        I.put(r, "qu_chair_net", u + 0.65 * s, v + a, 90 if s < 0 else 270, tint=NET)
            I.put(r, "qu_lectern", 72.9, 32.75, 160), I.wall_put(r, "tv_wall", "front", um)
    # the folding wall, its leaves pushed together at both ends of the opening
    r = R["event room 428"]
    m = I.mesh(r)
    for v in (A + 0.12, N - 0.80):
        for k in range(5):
            m.box("qu_grey", 70.02 - 0.10 * k, Y, -(v + 0.68), 70.09 - 0.10 * k, Y + 2.8, -v)
        I.solid(r, (69.60, v, 70.12, v + 0.68), 0, 2.8)


def tray(H, r):
    """A flat ceiling with a deeper field in it, red light round its edge."""
    from ._cds_kit import face
    from ._mesh import Mesh
    from .questrom import Z
    m, (u0, v0, u1, v1), top = Mesh(), r.rect, r.y + r.h - 0.004
    low, a, b, c, d = r.y + r.h - 0.22, u0 + 1.1, v0 + 1.1, u1 - 1.1, v1 - 1.1
    down = lambda p, q, s, t, mat, y: face(m, mat, [Z((p, q), y), Z((s, q), y), Z((s, t), y), Z((p, t), y)], (0, -1, 0))
    for q in ((u0, v0, u1, b), (u0, d, u1, v1), (u0, b, a, d), (c, b, u1, d)):
        down(*q, "qu_white", low)
    ring = [(a, b), (c, b), (c, d), (a, d)]
    for p, q in zip(ring, ring[1:] + ring[:1]):
        n = (-(q[1] - p[1]), 0, -(q[0] - p[0]))
        face(m, "qu_white", [Z(p, low), Z(q, low), Z(q, low + 0.12), Z(p, low + 0.12)], n), face(m, "qu_glow_red", [Z(p, low + 0.12), Z(q, low + 0.12), Z(q, top), Z(p, top)], n)
    H.I.stair_runs.append((m, (r,)))


def graduates(H):
    """The large room of the graduates' centre: a counter at the door, sofas, tables, work places."""
    I, r, rng = H.I, H.r["graduate center"], H.b.rng("graduates")
    with I.frame(r, 11.4, 27.2, 90) as f:
        f.box("qu_wood", -1.5, 0, -0.30, 1.5, 1.05, 0.30), f.box("qu_plinth", -1.55, 1.05, -0.34, 1.55, 1.09, 0.36)
    I.solid(r, (11.05, 25.6, 11.75, 28.8), 0, 1.09), I.put(r, "qu_pc", 11.3, 27.2, 270, y=1.09, loose=True), I.put(r, "qu_stool", 10.6, 27.2, 90)
    H.words(r, H.side(r, 14.0), 26.0, 2.35, "GRADUATE CENTER", 0.15, 2.8, "qu_wood")
    for v, t in ((20.0, "#3f5f7a"), (23.4, "#c98f34")):
        for s in (-1, 1):
            I.put(r, "qu_sofa", 11.4, v + 1.2 * s, 180 if s < 0 else 0, tint=t)
        I.put(r, "table_coffee", 11.4, v, 0, tint="#7a3222"), I.put(r, "qu_armchair", 12.95, v, 270, tint=t)
    for v in (19.4, 22.2, 25.0):
        round_table(H, r, rng, 7.0, v, 4, "qu_table_low", "qu_chair_shell", 0.86)
    for v in (31.6, 33.4, 35.0):
        desks(H, r, rng, ((7.2, v), (9.6, v)), 0, v > 33)
    I.wall_put(r, "bookcase_low", H.side(r, 14.0), 33.4, tint="#74301f"), I.wall_put(r, "qu_sheets", H.side(r, 14.0), 20.6), I.put(r, "copier", 13.4, 31.9, 270), I.put(r, "plant_floor", 13.5, 35.7, tint="#d8d2c0"), I.put(r, "plant_floor", 7.5, 17.9, tint="#d8d2c0")
    corner(H, r, 18.0, 11.5, 0, "#8c3a34", False), I.wall_put(r, "qu_sheets", H.side(r, B, 1), 21.6)
    H.lamps(r, (5.4, 8.6, 11.8), (19.0, 21.8, 24.6, 27.4, 30.2, 33.0, 35.4), 0.8), H.lamps(r, (5.6,), (11.2, 13.8, 16.4), 0.8), H.lamps(r, (8.6, 11.6, 14.6, 17.6, 20.6, 23.0), (11.1,), 0.75)
    meeting(H, "416 G", (11.0, 15.0, 0), [(x, z, 180 if z > 0 else 0) for x in (-0.6, 0.0, 0.6) for z in (0.58, -0.58)], "back", 11.0)


def offices(H):
    I, R = H.I, H.r
    for k in range(7):
        office(H, R[f"office 416 W{k + 1}"], "left", k, a=-0.3 if k < 6 else -0.45, bare=("front",) if k == 0 else ("back",) if k == 6 else ())
    for k in range(5):
        office(H, R[f"office 416 S{k + 1}"], "front", k + 1, bare=("left",) if k == 0 else ())
    for k in range(2):
        office(H, R[f"office 416 N{k + 1}"], "back", k + 2, bare=("left",) if k == 0 else ())
    office(H, R["office 422 C"], "back", 0, a=-0.2, bare=("right",)), office(H, R["office 422 D"], "back", 1, a=0.6)
    for n, u, v in (("A", 33.6, 33.2), ("B", 33.2, 35.9), ("E", 42.2, 35.2)):          # those in the middle have no window
        r = R[f"office 422 {n}"]
        desks(H, r, H.b.rng(f"office 422 {n}"), ((u, v),), 90 if n != "E" else 270), H.lamps(r, (u + (0.8 if n != "E" else -0.8),), (v,), 0.9)
    r = R["registrar 422"]
    with I.frame(r, 40.6, 32.9, 180) as f:
        f.box("qu_wood", -1.6, 0, -0.30, 1.6, 1.05, 0.30), f.box("qu_plinth", -1.65, 1.05, -0.34, 1.65, 1.09, 0.36)
    I.solid(r, (39.0, 32.6, 42.2, 33.2), 0, 1.09), I.put(r, "qu_pc", 40.2, 32.95, 0, y=1.09, loose=True), I.wall_put(r, "magazine_rack", "left", 32.0 + 1.7, tint="#74301f"), H.lamps(r, (37.6, 40.2, 42.4), (32.2,), 0.8), H.lamps(r, (37.6,), (35.2,), 0.8)
    r, rng = R["computer room 427"], H.b.rng("computers 427")
    for v in (22.4, 24.2, 26.0):
        desks(H, r, rng, ((47.0, v), (49.2, v)), 180)
    I.put(r, "copier", 46.4, 19.3, 180), I.put(r, "qu_table_high", 48.6, 19.9), I.wall_put(r, "qu_clock", "left", 21.0, y=0.2)
    H.lamps(r, (47.2, 50.4), (20.0, 22.4, 24.8), 0.9)
    # ---- team rooms, and the corner by the window
    six = [(x, z, 180 if z > 0 else 0) for x in (-0.6, 0.0, 0.6) for z in (0.58, -0.58)]
    meeting(H, "402 A", (90.5, 10.4, 0), FOUR, "left", 10.4), meeting(H, "402 D", (95.4, 5.0, 0), six, "left", 5.0), meeting(H, "402 F", (90.5, 5.0, 0), FOUR, "left", 5.0)
    r = R["team room 402 C"]
    round_table(H, r, H.b.rng("402 C"), 96.8, 13.3, 3, "qu_table_low", "qu_chair_net", 0.80, start=30, tint=NET), I.wall_put(r, "tv_wall", "back", 96.75), H.lamps(r, (96.75,), (11.4, 13.8), 0.8)
    r, rng = R["team rooms 402"], H.b.rng("402")
    H.lamps(r, (90.4, 93.2, 96.4), (7.85,), 0.7), H.lamps(r, (94.8,), (10.8, 13.8), 0.7), corner(H, r, 97.3, 8.3, 270, "#5d7f58", False)
    r, rng = R["lounge 4"], H.b.rng("lounge 4")
    corner(H, r, 96.9, 17.4, 270, "#3f5f7a"), round_table(H, r, rng, 94.4, 18.8, 3, "qu_table_low", "qu_chair_shell", 0.86), I.put(r, "plant_floor", 97.3, 19.8, tint="#d8d2c0"), H.lamps(r, (94.0, 96.6), (17.0, 19.2), 0.8)


def kitchen(H):
    """Where the food for the events is made ready."""
    I, R = H.I, H.r
    r = R["pantry"]
    for v in (34.6, 37.2):
        for u in (83.4, 85.4):
            I.put(r, "table_prep", u, v)
    for u in (83.0, 85.6):
        I.put(r, "coffee_urn", u, 37.2, 0, y=0.90, loose=True)
    I.item(r, (79.3, N - 0.65, 0, 88.6, N - 0.02, 0.84), "stainless")   # (under the windows only what is lower than they are)
    I.wall_put(r, "sink_commercial", "front", 83.7), I.wall_put(r, "dishwasher_pass", "front", 85.15), I.wall_put(r, "rack_dishes", "front", 86.2, off=0.27)
    I.wall_put(r, "fridge_reach", "front", 87.6), I.wall_put(r, "fridge_reach", "front", 89.05), I.wall_put(r, "shelf_stock", "right", 37.4, off=0.25)
    I.put(r, "cds_cart", 80.4, 35.0) if "cds_cart" in I.kit.parts else None
    H.lamps(r, (80.6, 83.4, 86.2, 88.6), (33.0, 35.9, 38.6), 0.95)
    r = R["kitchen"]
    for u in (93.2, 95.2):
        for v in (32.9, 35.4, 37.9):
            I.put(r, "table_prep", u, v)
    I.put(r, "cds_cart", 94.2, 30.6, 90) if "cds_cart" in I.kit.parts else None
    I.item(r, (91.2, N - 0.70, 0, 97.4, N - 0.02, 0.84), "stainless"), I.item(r, (97.15, 32.0, 0, 97.88, 38.8, 0.84), "stainless")
    for v in (36.9, 37.85, 38.8):
        I.wall_put(r, "range_restaurant", "left", v)
    I.ceil_put(r, "hood_kitchen", 90.68, 37.85, 90), I.wall_put(r, "fridge_reach", "left", 32.0), I.wall_put(r, "fridge_reach", "left", 33.45)
    I.wall_put(r, "sink_commercial", "front", 93.4), I.wall_put(r, "rack_dishes", "front", 96.9, off=0.27)
    H.lamps(r, (91.4, 94.0, 96.6), (32.2, 35.6, 38.8), 0.95), H.lamps(r, (93.6, 96.6), (29.9,), 0.95)
    r = R["kitchen store"]
    for v in (22.4, 24.0, 25.6):
        I.wall_put(r, "shelf_stock", "left", v, off=0.25)
    H.lamps(r, (96.0,), (22.0, 24.6, 27.2), 0.9)
