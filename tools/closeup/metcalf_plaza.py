"""The plaza before the science center (way/29638497): the raised beds. Four stepped lawns in pale concrete walls with seats
let into their long sides, two long beds with big trees by the avenue, two small ones at the east side, the long wooden
seat on the east bed's wall. The plan is that of src/metcalf-plaza.js, read from there; paving, trees and lamps are in that
file, joints and grass in tools/streets/parts/metcalf_plaza.mjs.
Sources, and what is not known: refs/survey/metcalf-plaza.md. Frame: u along the plaza to the east, v away from the avenue.
"""
import json
import math
import pathlib
import re

G = None  # the generator's namespace, set by closeup.load()

BUILDINGS = {"way/29638497"}
WALL, LAWN, SOIL, SLAT = "metcalf_plaza_concrete", "metcalf_plaza_grass", "metcalf_plaza_soil", "metcalf_plaza_timber"
PLAIN = {WALL: (205, 198, 184), LAWN: (128, 160, 94), SOIL: (100, 80, 64), SLAT: (74, 64, 56)}
FOOT, LIP = -0.2, 0.05      # how deep the walls go; how far the soil lies under their top at the edge

_text = (pathlib.Path(__file__).resolve().parents[2] / "src/metcalf-plaza.js").read_text(encoding="utf8")
PLAN = json.loads(re.search(r"export const PLAN = (\{.*?\n\});", _text, re.S)[1])
C, S = math.cos(math.radians(PLAN["turn"])), math.sin(math.radians(PLAN["turn"]))


def at(p):
    """(u, v) of the plan as the generator's (east, north)."""
    return (PLAN["o"][0] + p[0] * C - p[1] * S, -(PLAN["o"][1] + p[0] * S + p[1] * C))


def finish(mesh, b, ctx, vols, top):
    s = PLAN["stepped"]
    for place, mound in zip(s["at"], s["mound"]):
        stepped(mesh, s, place, mound)
    for bed in PLAN["beds"]:
        u0, u1, v0, v1 = bed["box"]
        walled(mesh, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], bed["wall"], bed["top"], bed["mound"], SOIL if bed["id"] == "small" else LAWN)
    c = PLAN["corner"]
    walled(mesh, list(zip(c["ring"][::2], c["ring"][1::2])), c["wall"], c["top"], c["mound"], SOIL)
    slats(mesh, PLAN["slats"], PLAN["beds"][1])


def walled(mesh, ring, wall, top, mound, soil):
    """A bed with a low wall all round; ring in (u, v)."""
    outer = G.oriented([at(p) for p in ring], True)
    inner = G.offset_ring(outer, -wall)
    walls(mesh, outer, FOOT, top)
    mesh.flat(WALL, [outer, G.oriented(inner, False)], top, True)
    fill(mesh, inner, top, mound, soil, 1.3)


def walls(mesh, ring, y0, y1, mat=WALL):
    for i, p in enumerate(ring):
        mesh.wall(mat, p, ring[(i + 1) % len(ring)], y0, y1)


def fill(mesh, inner, top, mound, soil, slope):
    """The wall's inside down to the soil, and the soil, which rises over `slope` m to its height in the middle."""
    y = top - LIP
    walls(mesh, inner[::-1], y - 0.02, top)
    if mound <= y + 0.02:
        mesh.flat(soil, [inner], y, True)
        return
    crown = G.offset_ring(inner, -slope)
    n = len(inner)
    for i in range(n):
        j = (i + 1) % n
        mesh.face(soil, [(inner[i][0], y, -inner[i][1]), (inner[j][0], y, -inner[j][1]), (crown[j][0], mound, -crown[j][1]), (crown[i][0], mound, -crown[i][1])])
    mesh.flat(soil, [crown], mound, True)


def stepped(mesh, s, place, mound):
    """Three boxes set off by a step. The outline and the seats as steppedOutline() and steppedSeats() of src/metcalf-plaza.js."""
    cu, cv, way = place
    (hu, hv), (su, sv) = s["half"], s["step"]
    B = [(cu + k * su - hu, cu + k * su + hu, cv + k * way * sv - hv, cv + k * way * sv + hv) for k in (-1, 0, 1)]
    north = lambda i, j: B[j][0] if B[j][2] < B[i][2] else B[i][1]
    south = lambda i, j: B[j][0] if B[j][3] > B[i][3] else B[i][1]
    out = [(B[0][0], B[0][2]), (north(0, 1), B[0][2]), (north(0, 1), B[1][2]), (north(1, 2), B[1][2]), (north(1, 2), B[2][2]), (B[2][1], B[2][2]),
           (B[2][1], B[2][3]), (south(1, 2), B[2][3]), (south(1, 2), B[1][3]), (south(0, 1), B[1][3]), (south(0, 1), B[0][3]), (B[0][0], B[0][3])]
    k, deep, seat, top = s["corner"], s["deep"], s["seat"], s["top"]
    upper, gone = [], set()     # the outline over the seats: cut back where one is; corners a seat runs through
    for i, p in enumerate(out):
        q = out[(i + 1) % 12]
        upper.append(p)
        if i % 2 or i > 10:                                       # the short ends have none
            continue
        side = -1 if i < 6 else 1                                 # towards the avenue, away from it
        way_u = 1 if q[0] > p[0] else -1
        outer = lambda e, n: (n[1] - e[1]) * side < 0             # the outline goes back here: a block stays at the corner
        a = p[0] + way_u * (k if outer(p, out[i - 1]) else 0)
        e = q[0] - way_u * (k if outer(q, out[(i + 2) % 12]) else 0)
        v0, v1 = p[1], p[1] - side * deep
        if abs(a - p[0]) > 1e-6:
            upper.append((a, v0))
        else:
            gone.add(p)
        upper += [(a, v1), (e, v1)]
        if abs(e - q[0]) > 1e-6:
            upper.append((e, v0))
        else:
            gone.add(q)
        mesh.flat(WALL, [G.oriented([at((a, v0)), at((e, v0)), at((e, v1)), at((a, v1))], True)], seat, True)
    upper = [p for p in upper if p not in gone]
    lower = G.oriented([at(p) for p in out], True)
    high = G.oriented([at(p) for p in upper], True)
    inner = G.offset_ring(lower, -s["wall"])
    walls(mesh, lower, FOOT, seat)
    walls(mesh, high, seat, top)
    mesh.flat(WALL, [high, G.oriented(inner, False)], top, True)
    fill(mesh, inner, top, mound, LAWN, 1.2)


def slats(mesh, span, bed):
    """The long seat of dark wood on the wall away from the avenue: seen from afar one board, its slats in the close tier."""
    v1 = bed["box"][3]
    ring = G.oriented([at(p) for p in ((span[0], v1 - 0.44), (span[1], v1 - 0.44), (span[1], v1 + 0.05), (span[0], v1 + 0.05))], True)
    mesh.prism(SLAT, ring, bed["top"] - 0.02, bed["top"] + 0.05, SLAT, bottom=True)
