"""The rooms of questrom.py: their outlines and openings (shell), the stairs, the walls' finishes, and the first floor's things.
Sources and what is estimated: refs/survey/questrom-inside.md."""
import math

from ._cds_kit import face
from ._mesh import Mesh
from .questrom import ATRIUM, G, H1, H2, ROOM, STAIR, UP, Z, ring_off

N, S = 40.4, 0.3                                          # the outer rooms' walls on the river side and on the avenue
OUT = ring_off(ATRIUM, -G)                                # the edge of the halls round the atrium
# rooms of the second floor with their number: (u0, v0, u1, v1)
NORTH = {"220": (27.2, 32.2, 36.1, N), "222": (36.25, 32.2, 48.5, N), "224": (48.65, 32.2, 60.75, N), "228": (70.55, 32.2, 79.6, N), "240": (89.3, 32.2, 97.9, N)}
SOUTH = {"212": (24.95, 3.3, 33.0, 12.88), "210": (33.12, 3.3, 42.1, 12.88), "208": (42.62, S, 56.4, 12.88)}
TEAM = {"223": (45.8, 25.1, 48.9, 28.5), "225": (49.02, 25.1, 51.98, 28.5), "209": (45.8, 15.65, 48.9, 18.95), "207": (49.02, 15.65, 51.98, 18.95),
        "230 A": (79.8, 34.75, 82.8, 37.1), "230 B": (79.8, 37.2, 84.35, N), "230 C": (84.47, 37.2, 89.15, N), "230 D": (86.05, 34.2, 89.15, 37.1), "230 E": (86.05, 31.1, 89.15, 34.1),
        "214 A": (14.12, 28.72, 17.85, 31.0), "214 B": (14.6, 37.62, 19.1, N), "214 C": (14.5, 6.3, 18.9, 9.3)}


def pane(m, o):
    """A window of the school from inside: a light metal frame, one post for every 1.3 m, a stone sill."""
    W, z1, y0, y1 = o.w, -o.gap + 0.13, o.y0, o.y1
    z0, f = z1 - 0.05, "qu_frame"
    m.box(f, 0, y0, z0, 0.045, y1, z1, "-x-y+y-z"), m.box(f, W - 0.045, y0, z0, W, y1, z1, "+x-y+y-z")
    m.box(f, 0.045, y0, z0, W - 0.045, y0 + 0.055, z1, "-x+x-y-z"), m.box(f, 0.045, y1 - 0.045, z0, W - 0.045, y1, z1, "-x+x+y-z")
    n = max(1, round(W / 1.3))
    for k in range(1, n):
        m.box(f, W * k / n - 0.02, y0 + 0.055, z0, W * k / n + 0.02, y1 - 0.045, z1, "-y+y-z")
    m.box("qu_plinth", -0.03, y0 - 0.04, 0, W + 0.03, y0 + 0.004, 0.05, "-z")
    z = (z0 + z1) / 2
    m.quad("glass", (0.04, y0 + 0.05, z), (W - 0.04, y0 + 0.05, z), (W - 0.04, y1 - 0.04, z), (0.04, y1 - 0.04, z))


def windows(H):
    """The glass of the porch: the outside draws it as many small panes; from inside it is one front of a few large ones."""
    I, b = H.I, H.b
    for w in list(b.windows):
        front = abs((w.facing + 180) % 360 - 180) < 3 and 60 < w.u < 72
        if front and abs(w.v - 1.3) < 0.1:
            I.skip_window(w.i, "drawn as one front")
        elif front and w.storey == 1 and w.w < 8:
            I.skip_window(w.i, "a part of the big window over the entrance, or behind it")
        elif w.storey < 2 and w.w < 8:
            I.window(w.i, draw=pane)
    for lo, hi, y0, y1 in ((63.25, 63.95, 0.12, 2.32), (67.93, 68.62, 0.12, 2.32), (63.25, 68.62, 2.42, 3.58)):
        H.window("s", 1.3, lo, hi, y0, y1, 1.35)


def shell(H):
    I, cell = H.I, H.cell
    stone = dict(floor="qu_marble", h=H1)
    # ---- first floor
    ves = cell("vestibule", 0, (61.2, 1.55, 70.4, 4.3), use="vestibule", floor="mat_dark", h=3.64)
    ent = cell("entrance hall", 0, (61.0, 4.42, 70.6, 10.4), use="lobby", **stone)
    south = cell("atrium hall south", 0, [(51.3, 10.48), (88.95, 10.48), (88.95, 13.2), (79.7, 13.2), (79.7, 24.5), (OUT[5][0], 24.5), *OUT[5::-1], (OUT[0][0], 22.0), (51.3, 22.0)], use="atrium", **stone)
    north = cell("atrium hall north", 0, [(51.3, 22.08), (OUT[0][0], 22.08), *OUT[:5:-1], (OUT[5][0], 24.58), (79.7, 24.58), (79.7, 29.9), (70.5, 29.9), (70.5, N), (61.1, N), (61.1, 29.9), (51.3, 29.9)], use="atrium", **stone)
    hall = cell("atrium", 0, ATRIUM, use="atrium", floor="qu_marble", wall="qu_brick", ceil=None, h=7.3)
    corr = cell("south corridor 1", 0, (18.03, 10.48, 51.22, 12.6), use="corridor", floor="qu_marble", h=3.0)
    lift1 = cell("west lift hall 1", 0, (18.03, 12.68, 20.9, 29.2), use="lift hall", floor="qu_marble", h=3.0)
    side = cell("side lobby", 0, [(0.36, 16.9), (5.8, 16.9), (5.8, 14.4), (17.95, 14.4), (17.95, 16.1), (13.98, 16.1), (13.98, 27.45), (17.95, 27.45), (17.95, 29.2), (5.9, 29.2), (5.9, 26.5), (0.36, 26.5)], use="lobby", floor="qu_marble", h=3.4)
    wst1 = cell("west stair 1", 0, (14.1, 16.2, 17.9, 27.35), use="stair", floor="vinyl_grey", ceil="ceiling_white", h=3.6)
    elift1 = cell("east lift hall 1", 0, (79.82, 17.6, 82.4, 25.9), use="lift hall", floor="qu_marble", h=2.9)
    est1 = cell("east stair 1", 0, (86.05, 13.3, 88.95, 26.0), use="stair", floor="vinyl_grey", ceil="ceiling_white", h=3.6)
    career = cell("career office", 0, (51.3, 4.42, 60.85, 10.35), use="office", floor="qu_carpet", h=3.2)
    advise = cell("admissions office", 0, (70.75, 4.42, 80.3, 10.35), use="office", floor="qu_carpet", h=3.2)
    # ---- second floor
    ncorr = cell("north corridor 2", 1, [(17.97, 28.68), (52.02, 28.68), (52.02, 32.08), (27.12, 32.08), (27.12, 31.02), (17.97, 31.02)], use="concourse")
    scorr = cell("south corridor 2", 1, (17.97, 13.0, 52.02, 15.55), use="concourse")
    ngal = cell("north gallery", 1, [(52.1, 22.08), (OUT[0][0], 22.08), *OUT[:5:-1], (OUT[5][0], 24.58), (79.7, 24.58), (79.7, 28.68), (91.8, 28.68), (91.8, 32.08), (89.22, 32.08), (89.22, 31.02), (79.68, 31.02), (79.68, 32.08), (70.45, 32.08), (70.45, N), (60.85, N), (60.85, 32.08), (52.1, 32.08)], use="concourse")
    sgal = cell("south gallery", 1, [(52.1, 13.0), (88.95, 13.0), (88.95, 15.55), (79.7, 15.55), (79.7, 24.5), (OUT[5][0], 24.5), *OUT[5::-1], (OUT[0][0], 22.0), (52.1, 22.0)], use="concourse")
    passage = cell("passage", 1, (32.55, 15.63, 35.2, 28.6), use="corridor")
    lift2 = cell("west lift hall 2", 1, (17.97, 15.63, 20.9, 28.6), use="lift hall")
    wst2 = cell("west stair 2", 1, (14.1, 15.7, 17.85, 28.5), use="stair", floor="vinyl_grey", ceil="ceiling_white", h=3.45)
    elift2 = cell("east lift hall 2", 1, (79.82, 17.6, 82.4, 25.9), use="lift hall")
    est2 = cell("east stair 2", 1, (86.05, 15.63, 88.95, 26.0), use="stair", floor="vinyl_grey", ceil="ceiling_white", h=3.45)
    cls = dict(use="classroom", floor="qu_carpet", ceil="qu_white", h=ROOM)
    for n, rect in {**NORTH, **SOUTH, "211": (24.3, 15.65, 32.42, 28.55)}.items():
        cell(f"classroom {n}", 1, rect, **{**cls, **({"floor": "qu_violet"} if n == "240" else {})})
    for n, rect in TEAM.items():
        cell(f"team room {n}", 1, rect, use="meeting room", floor="qu_carpet", h=2.7)
    hub = cell("team rooms 230", 1, [(83.35, 31.1), (85.95, 31.1), (85.95, 37.1), (82.92, 37.1), (82.92, 34.75), (83.35, 34.75)], use="corridor", floor="qu_carpet", h=2.7)
    o205 = cell("room 205", 1, (45.8, 19.07, 51.98, 24.98), use="lounge", floor="qu_carpet", h=2.7)
    o206 = cell("office 206", 1, (56.52, 7.15, 60.85, 12.88), use="office", floor="qu_carpet", h=2.8)
    o206a = cell("office 206 A", 1, (56.52, S, 60.85, 7.03), use="office", floor="qu_carpet", h=2.8)
    lounge = cell("student lounge", 1, (60.97, S, 70.42, 12.88), use="lounge", floor="qu_carpet", h=ROOM)
    cafe = cell("coffee shop", 1, [(70.54, S), (88.7, S), (88.7, 3.3), (97.9, 3.3), (97.9, 12.88), (70.54, 12.88)], use="cafe", h=ROOM)
    lib = dict(use="library", floor="qu_carpet", ceil="qu_white", h=ROOM)
    ls = cell("library south", 1, [(0.36, 9.05), (5.8, 9.05), (5.8, 6.3), (14.38, 6.3), (14.38, 9.42), (19.02, 9.42), (19.02, 6.3), (23.8, 6.3), (23.8, 12.88), (13.98, 12.88), (13.98, 21.96), (0.36, 21.96)], **lib)
    ln = cell("library north", 1, [(0.36, 22.04), (13.98, 22.04), (13.98, 31.12), (27.05, 31.12), (27.05, N), (19.22, N), (19.22, 37.5), (14.48, 37.5), (14.48, N), (5.8, N), (5.8, 37.6), (0.36, 37.6)], **lib)
    wash = dict(use="washroom", floor="tile_grey", wall="tile_white", ceil="ceiling_white", h=2.6)
    wm, ww = cell("washroom men", 1, (35.35, 22.4, 42.1, 28.5), **wash), cell("washroom women", 1, (35.35, 15.65, 42.1, 22.28), **wash)

    # ---- one open space
    t0, t1 = H1 - 0.01, UP + H2 - 0.01
    H.join(ent, south, 0, t0), H.join(south, north, 0, t0), H.join(corr, south, 0, 2.99), H.join(corr, lift1, 0, 2.99), H.join(side, lift1, 0, 2.99)
    H.join(hall, south, 0, t0, mat="qu_cream"), H.join(hall, north, 0, t0, mat="qu_cream")
    H.join(hall, sgal, UP, t1, mat="qu_cream"), H.join(hall, ngal, UP, t1, mat="qu_cream")
    H.join(sgal, ngal, UP, t1), H.join(ncorr, ngal, UP, t1), H.join(scorr, sgal, UP, t1), H.join(passage, ncorr, UP, t1), H.join(passage, scorr, UP, t1)
    H.join(lift2, ncorr, UP, t1), H.join(lift2, scorr, UP, t1), H.join(ls, ln, UP, UP + ROOM - 0.01)
    for a, c, y in ((south, elift1, 0), (sgal, elift2, UP)):                  # the broad opening before the east lifts
        e, f, *_ = H.shared(a, c)[0]
        v = a.edge(e)[0][1]
        s = sorted((abs(20.3 - v), abs(23.1 - v)))
        H.hole(a, c, e, f, *s, y, y + 2.45)
    e, f, lo, hi = H.shared(ngal, hub)[0]
    H.hole(ngal, hub, e, f, lo + 0.25, hi - 0.25, UP, UP + 2.5)

    # ---- the ways in
    I.entry(ves, 0, frame="qu_frame", leaf="qu_frame", style="glass", glazed=1.0)
    I.entry(side, 1, frame="qu_frame", leaf="qu_frame", style="glass", glazed=1.0)
    H.glass(ves, ent, 61.3, 70.3, 3.62, [(64.45, 1.8, 2, ent), (67.15, 1.8, 2, ent)], h=2.3)
    # ---- glass fronts and doors of the first floor
    H.glass(career, ent, 5.6, 9.9, 3.1, [(8.9, 0.95, 1, career)], edge=1), H.glass(advise, ent, 5.6, 9.9, 3.1, [(8.9, 0.95, 1, advise)], edge=1)
    H.glass(career, south, 52.0, 58.6, 3.1, [(57.6, 0.95, 1, career)], edge=0), H.glass(advise, south, 73.4, 79.8, 3.1, [(74.6, 0.95, 1, advise)], edge=0)
    I.door(lift1, wst1, at=17.2, w=1.0, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="vision", into=wst1), I.door(south, est1, at=87.5, w=1.0, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="vision", into=est1)
    # ---- and of the second
    I.door(lift2, wst2, at=17.2, w=1.0, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="vision", into=wst2), I.door(sgal, est2, at=87.5, w=1.0, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="vision", into=est2)
    R = H.r
    room = lambda n: R[f"classroom {n}"]
    for n, a, ats in (("220", ncorr, (28.0, 35.3)), ("222", ncorr, (37.05, 47.7)), ("224", ngal, (53.0, 59.95)), ("228", ngal, (71.35, 78.8)), ("240", ngal, (90.1,)),
                      ("212", scorr, (25.75, 32.2)), ("210", scorr, (33.92, 41.3)), ("208", scorr, (43.42,)), ("208", sgal, (55.6,)), ("211", passage, (16.45, 27.75))):
        for at in ats:
            H.door(a, room(n), at, into=room(n))
    for n, a, at in (("223", ncorr, 46.6), ("225", ncorr, 49.8), ("209", scorr, 46.6), ("207", scorr, 49.8)):
        H.glass(R[f"team room {n}"], a, TEAM[n][0] + 0.1, TEAM[n][2] - 0.1, UP + 2.5, [(at, 0.9, 1, R[f"team room {n}"])], edge=0)
    for n, at, edge, lo, hi in (("230 A", 35.4, 1, 34.8, 37.0), ("230 B", 83.6, 0, 83.0, 84.3), ("230 C", 85.2, 0, 84.5, 85.9), ("230 D", 34.9, 1, 34.3, 37.0), ("230 E", 33.4, 1, 31.2, 34.0)):
        H.glass(R[f"team room {n}"], hub, lo, hi, UP + 2.5, [(at, 0.85, 1, R[f"team room {n}"])], edge=edge)
    H.door(ngal, o205, 23.7, into=o205), H.door(sgal, o206, 59.7, into=o206), I.door(o206, o206a, at=60.0, w=0.9, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="flush", into=o206a)
    H.glass(lounge, sgal, 61.3, 70.1, UP + 2.6, [(65.7, 1.7, 2, lounge)], edge=0)
    e, f, lo, hi = next(q for q in H.shared(cafe, sgal))                    # the coffee shop is open to the gallery
    x = cafe.edge(e)[0][0]
    for a, c in ((71.0, 76.2), (76.9, 82.1), (82.8, 88.0)):
        H.hole(cafe, sgal, e, f, *sorted((abs(a - x), abs(c - x))), UP, UP + 2.5)
    H.door(ncorr, ln, 22.6, into=ln)
    H.glass(R["team room 214 A"], ln, 28.8, 30.9, UP + 2.5, [(30.2, 0.9, 1, R["team room 214 A"])], edge=1)
    H.glass(R["team room 214 B"], ln, 14.7, 19.0, UP + 2.5, [(18.2, 0.9, 1, R["team room 214 B"])], edge=0)
    H.glass(R["team room 214 C"], ls, 14.6, 18.8, UP + 2.5, [(18.0, 0.9, 1, R["team room 214 C"])], edge=0)
    for r, at in ((wm, 27.2), (ww, 17.0)):
        I.door(passage, r, at=at, w=0.95, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="flush", into=r)

    # ---- lifts: two in the west, two in the east
    for i, v in enumerate((20.6, 23.4)):
        I.lift((21.12, v - 0.95, 22.95, v + 0.95), [(0, lift1, "right"), (1, lift2, "right")], f"W{i + 1}")
    for i, v in enumerate((20.5, 22.9)):
        I.lift((82.62, v - 0.95, 84.45, v + 0.95), [(0, elift1, "right"), (1, elift2, "right")], f"E{i + 1}")

    # ---- what stays closed
    wood = dict(h=2.15, leaf="qu_wood_door", frame="qu_frame", style="flush")
    for r, wall, at, w in ((south, "left", 14.6, 1.0), (south, "left", 15.75, 1.0), (south, "left", 19.4, 1.0), (south, "left", 20.55, 1.0), (corr, "back", 27.0, 1.0), (corr, "back", 28.15, 1.0), (corr, "back", 42.0, 1.0), (corr, "back", 43.15, 1.0),
                           (north, 12, 37.4, 0.95), (north, "right", 38.9, 0.95), (north, "right", 28.4, 0.95), (north, "back", 56.2, 0.95), (corr, "front", 24.0, 0.95), (corr, "front", 36.0, 0.95),
                           (side, "back", 9.0, 0.95), (side, "front", 9.5, 0.95), (side, "back", 3.0, 0.95),
                           (ngal, "right", 30.4, 0.95), (ngal, "front", 90.4, 0.95), (scorr, "back", 43.9, 0.95), (ncorr, "front", 43.9, 0.95), (cafe, "back", 93.6, 0.95), (sgal, "back", 83.2, 0.95)):
        try:
            if wall == 12:
                wall = next(e for e in range(len(r.ring)) if abs(r.edge(e)[0][0] - 61.1) < 0.01 and abs(r.edge(e)[1][0] - 61.1) < 0.01)
            I.shut_door(r, wall, at=at, w=w, **wood)
        except Exception as e:                                               # noqa: BLE001
            I.warnings.append(f"shut door {r.name} {wall} {at}: {e}")


def stairs(H):
    I, R = H.I, H.r
    low, high = R["atrium hall north"], R["north gallery"]
    rail = ("qu_cream", "qu_cream", "qu_wood")
    # ---- the main stair, one straight flight; the rails beside it are ours
    u0, v0, u1, v1 = STAIR
    I.stair(low, high, STAIR, up="back", kind="straight", mat="qu_plinth", side="qu_cream", rail=rail)
    m = Mesh()                                                              # the next flight stands over it and stays closed
    rise = 3.49
    top = UP + 2.2 + 3.4
    H.steps_up(m, u0 + 0.02, v0, u1 - 0.02, v1, UP, UP + rise, 20)
    for u in (u0 + 0.05, u1 - 0.05):
        H.pipe_rail(m, (u, v0 + 0.1), (u, v0 + (v1 - v0) * 0.72), UP + 0.17, UP + 0.17 + rise * 0.72, h=0.92)
    hole = (u0, v0 + 1.9, u1, v1)
    high.ceil_voids.append(hole)
    a, c = UP + H2, top
    for p, q in (((hole[0], hole[1]), (hole[2], hole[1])), ((hole[2], hole[1]), (hole[2], hole[3])), ((hole[2], hole[3]), (hole[0], hole[3])), ((hole[0], hole[3]), (hole[0], hole[1]))):
        n = (-(q[1] - p[1]), 0, -(q[0] - p[0]))
        face(m, "qu_panel", [Z(p, a), Z(q, a), Z(q, c), Z(p, c)], n)
    face(m, "qu_glow", [Z((hole[0], hole[1]), c), Z((hole[2], hole[1]), c), Z((hole[2], hole[3]), c), Z((hole[0], hole[3]), c)], (0, -1, 0))
    I.stair_runs.append((m, (high,)))
    H.barrier(high, (u0 + 0.05, v0 - 0.14), (u1 - 0.05, v0 - 0.14), UP, 0)
    I.light(high, 65.7, 36.0, 3.6, 1.2)
    # ---- the stairs in the west and in the east
    for l, h, rect in ((R["west stair 1"], R["west stair 2"], (14.5, 19.0, 17.5, 25.0)), (R["east stair 1"], R["east stair 2"], (86.15, 17.8, 88.85, 23.8))):
        I.stair(l, h, rect, up="back", kind="dogleg", turn="left", mat="concrete", side="qu_cream", rail=rail)
        a0, b0, a1, b1 = rect
        w = (a1 - a0 - 0.08) / 2
        m = Mesh()
        H.steps_up(m, a1 - w, b0, a1, b1 - 1.35, UP, UP + 1.745, 10)
        H.block(m, "qu_cream", a0, b1 - 1.35, UP + 1.545, a1, b1, UP + 1.745)
        H.steps_up(m, a0, b0, a0 + w, b1 - 1.35, UP + 1.745, UP + 3.44, 10, up=-1)
        I.stair_runs.append((m, (h,)))
        H.barrier(h, (a1 - w - 0.03, b0 - 0.12), (a1 - 0.03, b0 - 0.12), UP, 0)
        for r in (l, h):
            for v in (b0 - 1.0, b1 + 0.8):
                I.ceil_put(r, "qu_lamp", (a0 + a1) / 2, v), I.light(r, (a0 + a1) / 2, v, 2.6, 0.7)


def finishes(H):
    R = H.r
    for n in ("entrance hall", "atrium hall south", "atrium hall north", "south corridor 1", "west lift hall 1", "side lobby", "east lift hall 1"):
        r = R[n]
        inner = [e for e in range(len(r.ring)) if any(q[4].kind == "open" and q[1] - q[0] > 0.9 * r.edge(e)[2] for q in r.openings[e])]
        H.stone_walls(r, [e for e in range(len(r.ring)) if e not in inner])
    for n in ("north corridor 2", "south corridor 2", "north gallery", "south gallery", "passage", "west lift hall 2", "east lift hall 2"):
        r = R[n]
        inner = [e for e in range(len(r.ring)) if any(q[4].kind == "open" and q[1] - q[0] > 0.9 * r.edge(e)[2] for q in r.openings[e])]
        H.wood_rail(r, [e for e in range(len(r.ring)) if e not in inner])
    for n, r in R.items():
        if n.startswith("classroom"):
            H.strip(r, 0, 0.95, "qu_grey", 0.02), H.panels(r, 0.97, ROOM - 0.02, studs=False)
        elif n.startswith("library") or n.startswith("team") or n in ("room 205", "office 206", "office 206 A", "student lounge", "career office", "admissions office"):
            H.strip(r, 0, 0.12, "qu_wood", 0.018)
        elif n == "coffee shop":
            H.strip(r, 0, 0.12, "qu_wood", 0.018), H.strip(r, 0.86, 0.98, "qu_wood", 0.035)


def first(H):
    pass
