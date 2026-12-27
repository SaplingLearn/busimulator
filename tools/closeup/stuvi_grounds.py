"""The open ground round Student Village I (way/29927783): what is built there and stands up. The wall of the lawn
towards the car park, the railing of the bed at the west tower's foot, the raised edge and bank of the north court,
the planted bed beside the way to Buick Street and the upright stone. Paving, lawns, trees and lamps are in
src/stuvi-grounds.js, shrubs and grasses in tools/streets/parts/stuvi_grounds.mjs; the outlines agree with those.
Sources, and what is not known: refs/survey/stuvi-grounds.md. World metres, x east, z south.
"""
import math

from . import kit as K
from .land import lowered

G = None  # the generator's namespace, set by closeup.load()

BUILDINGS = {"way/29927783"}
STONE, SOIL, RAIL, ART, BLOCK = "stuvi_wall_stone", "stuvi_bed_soil", "stuvi_rail_iron", "stuvi_art_stone", "stuvi_art_block"
PLAIN = {STONE: (201, 189, 168), SOIL: (111, 84, 67), RAIL: (43, 45, 47), ART: (185, 186, 180), BLOCK: (154, 155, 151)}
FOOT = -0.2

PARAPET = [(-794.6, -276.9), (-782, -274.8), (-766, -272), (-750, -269.6), (-733.6, -267), (-728.2, -262.2)]
RAILING = [(-731, -264.4), (-731, -258), (-730.5, -250), (-727.5, -246.4), (-722, -245), (-717.5, -245.2), (-713, -248.5)]
NORTH_WALL = [(-706, -300.5), (-698, -299), (-690, -294), (-682, -288.5), (-673, -284), (-673, -282.2)]
STEPS_BED = [(-689.2, -218.6), (-681.95, -217.45), (-681.95, -214.6), (-689.2, -215.8)]
COURT, SEAT_R = (-695, -282.5), 9.5
STONE_AT = (-703.9, -243.9)
ALLEY_WALL = [(-798.7, -221.5), (-794.9, -220.85)]     # stands free across the middle of the arena's alley


def loc(p):
    return (p[0], -p[1])


def finish(mesh, b, ctx, vols, top):
    low_wall(mesh, PARAPET, 1.02, .175)
    low_wall(mesh, ALLEY_WALL, .85, .2)
    # the bank behind the court's raised edge (seat or kerb: NOT RESOLVED), half a metre up as measured
    arc = [(COURT[0] + SEAT_R * math.cos(math.radians(a)), COURT[1] - SEAT_R * math.sin(math.radians(a))) for a in range(14, 121, 7)]
    with lowered(mesh):                             # the north court lies on Buick Street's level
        low_wall(mesh, NORTH_WALL, .92, .15)
        raised(mesh, NORTH_WALL[:-1] + [(-673, -282.3)] + arc + [(-706, -294.6)], .45, .4)
    raised(mesh, STEPS_BED, .5, .3)
    railing(mesh, RAILING)
    stone(mesh, STONE_AT)


def low_wall(mesh, line, h, half):
    """A stone wall along a line, with a coping that stands out 4 cm."""
    pts = [loc(p) for p in line]
    for half_, y0, y1 in ((half, FOOT, h), (half + .04, h, h + .08)):
        side = [mitre(pts, i, half_) for i in range(len(pts))]
        ring = [(p[0] + d[0], p[1] + d[1]) for p, d in zip(pts, side)] + [(p[0] - d[0], p[1] - d[1]) for p, d in reversed(list(zip(pts, side)))]
        mesh.prism(STONE, ring, y0, y1, STONE, bottom=y0 > 0)


def mitre(pts, i, half):
    n = [G.right_normal(pts[k], pts[k + 1]) for k in (i - 1, i) if 0 <= k < len(pts) - 1]
    x, y = sum(v[0] for v in n), sum(v[1] for v in n)
    k = half * len(n) / (x * x + y * y)
    return x * k, y * k


def raised(mesh, line, h, rim):
    """A bed with stone sides and rim, soil a little lower."""
    ring = G.oriented([loc(p) for p in line], True)
    inner = G.offset_ring(ring, -rim)
    n = len(ring)
    for i in range(n):
        mesh.wall(STONE, ring[i], ring[(i + 1) % n], FOOT, h)
        mesh.wall(STONE, inner[(i + 1) % n], inner[i], h - .08, h)
        mesh.face(STONE, [(p[0], h, -p[1]) for p in (ring[i], ring[(i + 1) % n], inner[(i + 1) % n], inner[i])])
    mesh.flat(SOIL, [inner], h - .08, True)


def railing(mesh, line):
    """Dark pickets on a low stone kerb, open at the terrace's end. src/street-solids.js finds it by its material."""
    pts = [loc(p) for p in line]
    d = mesh.detail
    for a, c in zip(pts, pts[1:]):
        w = K.Wall(a, c)
        w.box(mesh, STONE, -.08, w.L + .08, FOOT, .15, -.13, .13, "flrtk")
        for y in (.24, 1.06):
            w.box(d, RAIL, 0, w.L, y, y + .045, -.022, .022, "fktb")
        n = max(1, round(w.L / 2.2))
        for k in range(n + 1):
            u = min(max(.03, w.L * k / n), w.L - .03)
            w.box(d, RAIL, u - .032, u + .032, .15, 1.16, -.032, .032, "fklrt")
        m = max(2, round(w.L / .15))
        for k in range(1, m):
            u = w.L * k / m
            w.box(d, RAIL, u - .009, u + .009, .28, 1.06, -.009, .009, "fk")


def stone(mesh, c):
    """A plain stand-in for the upright stone in the grass clump: a tapered six-sided shaft, a little turned and
    leaning, on a low block. Its hollows are left out on purpose. Height by eye."""
    p = loc(c)
    mesh.box(BLOCK, p, (.95, .31), .45, .35, FOOT, .4)
    # height, half width, half depth, turn, shift
    rows = [(.4, .3, .22, 0, 0), (1.0, .33, .23, 10, .02), (1.65, .24, .2, 24, .05), (2.1, .2, .16, 36, .03), (2.3, .09, .08, 40, .06)]
    ring = []
    for y, a, e, t, s in rows:
        t = math.radians(t)
        r = []
        for k in range(6):
            q = math.radians(60 * k + (9 if k % 2 else -7))
            u, v = a * math.cos(q), e * math.sin(q)
            r.append((p[0] + s + u * math.cos(t) - v * math.sin(t), p[1] + u * math.sin(t) + v * math.cos(t), y))
        ring.append(r)
    to = lambda q: (q[0], q[2], -q[1])
    for lo, hi in zip(ring, ring[1:]):
        for k in range(6):
            j = (k + 1) % 6
            mesh.face(ART, [to(lo[k]), to(lo[j]), to(hi[j])])
            mesh.face(ART, [to(lo[k]), to(hi[j]), to(hi[k])])
    mesh.face(ART, [to(q) for q in ring[-1]])
