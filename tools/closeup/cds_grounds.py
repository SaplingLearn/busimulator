"""The ground round the computing building (way/277434241): what stands up there and is of stone or steel. The long dark
granite planters of the grove at Bay State Road, along the townhouse's wall and between court and lane, the stone slab before the
south front, the row of granite bollards at the two street corners, the roofed bicycle stand in the passage with its hoops. The
plan is that of src/cds-grounds.js, read from there; low beds, plants and benches: tools/streets/parts/cds_grounds.mjs. The
building itself is tools/closeup/cds.py's. Sources, and what is not known: refs/survey/cds-grounds.md. World metres, x east, z south.
"""
import json
import math
import pathlib
import re

from . import kit as K

G = None  # the generator's namespace, set by closeup.load()

BUILDINGS = {"way/277434241"}
STONE, TOP, SOIL, PALE = "cds_planter_granite", "cds_planter_rim", "cds_planter_soil", "cds_bollard_granite"
STEEL, PANE, HOOP = "cds_stand_steel", "cds_stand_glass", "cds_stand_hoop"
PLAIN = {STONE: (84, 87, 92), TOP: (104, 107, 112), SOIL: (88, 88, 58), PALE: (201, 196, 187), STEEL: (112, 117, 121), PANE: (176, 194, 197), HOOP: (168, 173, 177)}
FOOT = -.2

_text = (pathlib.Path(__file__).resolve().parents[2] / "src/cds-grounds.js").read_text(encoding="utf8")
PLAN = json.loads(re.search(r"export const PLAN = (\{.*?\n\});", _text, re.S)[1])


def loc(x, z):
    return (x, -z)


def finish(mesh, b, ctx, vols, top):
    for r in PLAN["planters"]:
        planter(mesh, r, PLAN["planter"])
    x0, z0, x1, z1, deep, h = PLAN["slab"]
    L = math.hypot(x1 - x0, z1 - z0)
    eu = ((x1 - x0) / L, -(z1 - z0) / L)
    mesh.box(STONE, loc((x0 + x1) / 2, (z0 + z1) / 2), eu, L / 2, deep / 2, FOOT, h, top_mat=TOP)
    b_ = PLAN["bollards"]
    for x, z in zip(b_[::2], b_[1::2]):
        mesh.box(PALE, loc(x, z), (.9874, -.158), .15, .15, FOOT, .86)
    stand(mesh, PLAN["shelter"])


def planter(mesh, ring, p):
    outer = G.oriented([loc(*q) for q in zip(ring[::2], ring[1::2])], True)
    inner = G.offset_ring(outer, -p["rim"])
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        mesh.wall(STONE, outer[i], outer[j], FOOT, p["top"])
        mesh.wall(STONE, inner[j], inner[i], p["soil"] - .02, p["top"])
        mesh.face(TOP, [(q[0], p["top"], -q[1]) for q in (outer[i], outer[j], inner[j], inner[i])])
    mesh.flat(SOIL, [inner], p["soil"], True)


def stand(mesh, s):
    """A row of steel frames that bend over into a barrel of glass, open at the sides and at both ends (what closes them in truth is NOT
    RESOLVED), and one row of hoops along the wall side, so that the way in stays free."""
    a, c = loc(*s["from"]), loc(*s["to"])
    w = K.Wall(a, c)
    half, side, crown = s["width"] / 2, s["side"], s["top"]
    arc = [(-half * math.cos(t * math.pi / 6), side + (crown - side) * math.sin(t * math.pi / 6)) for t in range(7)]
    pt = lambda u, o, y: (w.a[0] + w.eu[0] * u + w.n[0] * o, y, -(w.a[1] + w.eu[1] * u + w.n[1] * o))
    for (o0, y0), (o1, y1) in zip(arc, arc[1:]):            # the glass, seen from above and from below
        q = [pt(0, o0, y0), pt(w.L, o0, y0), pt(w.L, o1, y1), pt(0, o1, y1)]
        up = ((q[1][2] - q[0][2]) * (q[3][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[3][2] - q[0][2])) > 0
        mesh.face(PANE, q if up else q[::-1])
        mesh.face(PANE, q[::-1] if up else q)
    for k in range(s["bays"] + 1):
        u = .05 + (w.L - .1) * k / s["bays"]
        for o in (-half, half):
            w.box(mesh, STEEL, u - .06, u + .06, FOOT, side, o - .06, o + .06, "flrk")   # (posts under 11 cm stop nobody: GLB_MIN_LENGTH in src/collision.js)
        for (o0, y0), (o1, y1) in zip(arc, arc[1:]):        # the bow under and over the glass, as one flat strip each side
            for e, f in ((.05, 1), (-.05, -1)):
                q = [pt(u - .04, o0, y0 + e), pt(u + .04, o0, y0 + e), pt(u + .04, o1, y1 + e), pt(u - .04, o1, y1 + e)]
                up = ((q[1][2] - q[0][2]) * (q[3][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[3][2] - q[0][2])) > 0
                mesh.detail.face(STEEL, q if up == (f > 0) else q[::-1])
    for o in (-half, half):
        w.box(mesh, STEEL, 0, w.L, side - .06, side + .06, o - .04, o + .04, "fktb")
    east = 1 if w.n[0] > 0 else -1
    for k in range(14):
        K.bike_hoop(mesh, (w.a[0] + w.eu[0] * (1.4 + 1.55 * k) + w.n[0] * east * .75, w.a[1] + w.eu[1] * (1.4 + 1.55 * k) + w.n[1] * east * .75), w.n, mat=HOOP, effort=0)
