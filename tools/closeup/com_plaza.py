"""The plaza before the College of Communication (way/29787983): what is built there. Edward Monti's granite fountain, the low
walls, two flat boulders, the red pillar at the avenue's walk, and the basement's wall and rails at the two grass banks. Paving, beds, trees,
chairs: src/com-plaza.js, from which the banks' numbers are read; hedges: tools/streets/parts/com_plaza.mjs.
Sources, and what is not known: refs/survey/com-plaza.md. World metres, x east, z south.
"""
import json
import math
import pathlib
import random
import re

from . import kit as K

G = None

BUILDINGS = {"way/29787983"}
ROCK, ROCK2, EDGE, WALLS, FALL = "com_fountain_granite", "com_fountain_pink_granite", "com_basin_granite", "com_low_wall_concrete", "com_fall_light"
PLAIN = {
    ROCK: (188, 176, 164), ROCK2: (178, 148, 134), EDGE: (205, 196, 184), WALLS: (200, 196, 186), FALL: (206, 224, 228),
    "com_basement_mirror": (70, 84, 96), "com_pillar_paint": (181, 32, 42), "com_pillar_metal": (174, 179, 182), "com_pillar_granite": (138, 128, 122), "com_pillar_light": (233, 218, 218),
}
_js = (pathlib.Path(__file__).resolve().parents[2] / "src/com-plaza.js").read_text()
BANKS = json.loads("[" + re.search(r"export const BANKS = \[(.*?)\n\];", _js, re.S).group(1).rstrip().rstrip(",") + "]")
RAILS = json.loads(re.search(r"export const BANK_RAILS = (\[.*?\]);", _js).group(1))
FO, FU = (380.1, 111.2), (.9861, .1664)      # FRONT
OO = (431, 89.4)                             # FOUNTAIN.o
WALL = .3                                    # the building's face stands this far before its mapped line

# a, b from the platform's corner (east, towards the building), a0 a1 b0 b1, height, its stone. Plan: air photos; heights: lidar.
BLOCKS = [
    (2.0, 3.05, 3.4, 4.75, 3.6, ROCK), (1.45, 2.05, 3.05, 4.95, .9, ROCK), (2.0, 3.1, 2.95, 3.42, .95, ROCK), (2.0, 3.1, 4.73, 5.05, .85, ROCK2),
    (3.05, 5.25, 3.6, 4.6, 1.6, ROCK2), (5.25, 7.5, 3.65, 4.45, .97, ROCK2),
    (3.35, 4.8, 4.58, 6.8, .55, ROCK2), (6.3, 7.25, 4.42, 5.7, .84, ROCK2), (6.3, 7.25, 5.68, 7.0, .68, ROCK2), (6.32, 7.22, 6.98, 7.7, .36, ROCK2),
    (3.65, 4.65, -.85, 1.5, .78, ROCK), (3.7, 4.5, 1.58, 2.4, .9, ROCK),
    (1.5, 3.15, .95, 1.5, .33, ROCK2), (1.5, 1.95, 1.48, 2.1, .3, ROCK2), (5.35, 5.85, 1.0, 2.25, .5, ROCK),
    (7.75, 8.65, 3.65, 4.6, .95, ROCK), (7.6, 8.9, 5.5, 6.0, .32, ROCK), (7.75, 8.6, 6.75, 7.7, 1.0, ROCK), (1.35, 2.05, 6.35, 7.7, .76, ROCK),
]
RINGS = [(6.6, 7.5, 1.1, 2.0, .97, .22), (5.4, 6.45, 2.7, 3.62, .92, .2)]      # hollow squares: a0 a1 b0 b1 height, side


def front(s, d):
    return (FO[0] + FU[0] * s + FU[1] * d, -(FO[1] + FU[1] * s - FU[0] * d))


def fount(a, b):
    return (OO[0] + FU[0] * a - FU[1] * b, -(OO[1] + FU[1] * a + FU[0] * b))


def finish(mesh, b, ctx, vols, top):
    fountain(mesh)
    for line in ([(442.1, 84.6), (450.5, 90.6)], [(453.15, 99.4), (449.0, 109.1)]):
        (ax, az), (bx, bz) = line
        L = math.hypot(bx - ax, bz - az)
        mesh.box(WALLS, ((ax + bx) / 2, -(az + bz) / 2), ((bx - ax) / L, -(bz - az) / L), L / 2, .22, -.2, .52)
    rock(mesh, ROCK, [(394.7, 97.2), (395.6, 96.3), (397, 96.2), (397.7, 96.8), (395.6, 98)], .38, "b1")
    rock(mesh, ROCK, [(384, 88.9), (384.7, 88.8), (384.9, 90.3), (384.3, 90.9), (383.9, 90.2)], .58, "b2")
    pillar(mesh, (401.4, 76.9))
    basement(mesh, ctx)


def rock(mesh, mat, pts, h, seed):
    """A split block: the outline a little smaller towards a broken upper edge, no two corners equally high. pts: x, z."""
    ring = G.oriented([(p[0], -p[1]) for p in pts], True)
    r = random.Random(G.h32("com_plaza|" + seed))
    n, cx, cy = len(ring), sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)

    def level(k, y, dy):
        out = []
        for x, z in ring:
            L = math.hypot(x - cx, z - cy) or 1
            q = 1 - (k + r.uniform(0, .025)) / L
            out.append((cx + (x - cx) * q, y + r.uniform(-dy, dy), -(cy + (z - cy) * q)))
        return out
    rows = [level(0, -.15, 0)] + ([level(.02, h * .5, .1)] if h > 1.2 else []) + [level(.015, h - .08, .02), level(.07, h, .012)]
    for lo, hi in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            mesh.face(mat, [lo[i], lo[j], hi[j]])
            mesh.face(mat, [lo[i], hi[j], hi[i]])
    for i in range(1, n - 1):
        mesh.face(mat, [rows[-1][0], rows[-1][i], rows[-1][i + 1]])


def fountain(mesh):
    at = lambda a, b: (lambda p: (p[0], -p[1]))(fount(a, b))
    for k, (a0, a1, b0, b1, h, mat) in enumerate(BLOCKS):
        rock(mesh, mat, [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)], h, f"f{k}")
    for k, (a0, a1, b0, b1, h, t) in enumerate(RINGS):
        for j, q in enumerate(((a0, a1, b0, b0 + t), (a0, a1, b1 - t, b1), (a0, a0 + t, b0 + t, b1 - t), (a1 - t, a1, b0 + t, b1 - t))):
            rock(mesh, ROCK, [at(q[0], q[2]), at(q[1], q[2]), at(q[1], q[3]), at(q[0], q[3])], h, f"r{k}{j}")
    # the basin's rim: two broad stones to sit on in the west, thin ones at its ends
    for a0, a1, b0, b1, h in ((-2.75, -2.3, 1.0, 4.9, .38), (-2.75, -2.3, 4.96, 7.75, .38), (-2.3, -.02, 1.0, 1.18, .14), (-2.3, -.02, 7.57, 7.75, .14)):
        c = fount((a0 + a1) / 2, (b0 + b1) / 2)
        mesh.box(EDGE, c, (FU[0], -FU[1]), (a1 - a0) / 2, (b1 - b0) / 2, -.15, h)
    # water: from the tower's west side on to the block before it, over it and down (where it falls is an estimate)
    def sheet(a, b0, b1, y0, y1, out=.03):
        p, q = fount(a - out, b0), fount(a - out, b1)
        mesh.detail.face(FALL, [(p[0], y1, -p[1]), (p[0], y0, -p[1]), (q[0], y0, -q[1]), (q[0], y1, -q[1])])
    for b0, b1, y1 in ((3.52, 3.6, 3.3), (3.68, 3.86, 3.5), (3.93, 3.98, 3.42), (4.05, 4.3, 3.52), (4.38, 4.44, 3.3), (4.52, 4.6, 3.46)):
        sheet(2.0, b0, b1, .88, y1)
    for b0, b1 in ((3.3, 3.36), (3.45, 3.72), (3.82, 3.9), (4.0, 4.38), (4.46, 4.6), (4.7, 4.74)):
        sheet(1.45, b0, b1, 0, .86, .04)


def pillar(mesh, c):
    """The campus's red sign pillar: five rows of panels in a metal frame on a granite foot; no words, no map."""
    p, eu, d = (c[0], -c[1]), (FU[0], -FU[1]), mesh.detail
    mesh.box("com_pillar_granite", p, eu, .32, .32, -.2, .2)
    mesh.box("com_pillar_paint", p, eu, .295, .295, .2, 3.26)
    mesh.box("com_pillar_metal", p, eu, .32, .32, 3.26, 3.32, bottom=True)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        q = (p[0] + .285 * (sx * eu[0] - sy * eu[1]), p[1] + .285 * (sx * eu[1] + sy * eu[0]))
        d.box("com_pillar_metal", q, eu, .02, .02, .2, 3.26)
    for k in range(1, 5):
        d.box("com_pillar_metal", p, eu, .302, .302, .2 + k * .612 - .015, .2 + k * .612 + .015)
    for k, w in enumerate((.2, .14, .17)):
        y = 2.2 - k * .12
        d.box("com_pillar_light", (p[0] - .06 * eu[0], p[1] - .06 * eu[1]), eu, w, .299, y, y + .035)


def basement(mesh, ctx):
    far = 56.0
    w = K.Wall(front(far, WALL), front(0, WALL))             # u from the tower to the west
    for bank, (r0, r1) in zip(BANKS, RAILS):
        for (s0, _, _, y0), (s1, _, _, y1) in zip(bank, bank[1:]):
            w.face(mesh, "cum_com_granite", [(far - s1, y1 - .3, 0), (far - s0, y0 - .3, 0), (far - s0, -.15, 0), (far - s1, -.15, 0)])
        path = [(far - s, 0, d + .05 - WALL) for s, d, _, _ in bank[r0:r1 + 1]][::-1]
        if r0 == 0:                                          # round the end, back to the wall
            path.append((path[-1][0], 0, .06))
        K.pipe_rail(mesh.detail, w, path, h=.95, mat="cum_fire_escape_iron", every=1.9, square=True, effort=0)
    # the stair tower's side above the eastern bank
    s, d, _, y = BANKS[1][-1]
    p, q = front(s, d + .4), front(s, WALL)
    side = [(q[0], y - .3, -q[1]), (p[0], y - .3, -p[1]), (p[0], -.15, -p[1]), (q[0], -.15, -q[1])]
    mesh.face("cum_com_granite", side[::-1])
    # basement windows under those of the ground floor
    for s0, s1 in ((5.6, 8.7), (10.4, 14.4), (16.2, 21.2), (43.5, 48.1), (49.7, 54.3)):
        u0, u1, y0, y1 = far - s1, far - s0, -1.6, -.45
        w.rect(mesh, "com_basement_mirror", u0, u1, y0, y1, .015)
        n = max(2, round((u1 - u0) / 1.1))
        for k in range(n + 1):
            u = u0 + (u1 - u0) * k / n
            w.box(mesh.detail, "cum_com_bar_frame", u - .03, u + .03, y0, y1, .015, .06, "flr")
        for y in (y0, y1):
            w.box(mesh.detail, "cum_com_bar_frame", u0 - .03, u1 + .03, y - .03, y + .03, .015, .07, "ftb")
        K.glow(ctx, w, K.Rect(u0 + .05, u1 - .05, y0 + .05, y1 - .05), .03, "lit_neutral", 15.8, 23.0)
