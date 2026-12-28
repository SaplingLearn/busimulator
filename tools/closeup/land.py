"""The ground that lies lower than the avenue (src/land.js, src/land-data.js, src/land-river.js), for the buildings that stand on it:
their walls run down to it, and what stands down there is let down.

    land_y(x, z)                    world metres, z south: 0 on the avenue's level
    foot(w, u, o=.35)               the ground before a kit.Wall, u along
    lowered(mesh)                   with lowered(mesh): ...  what is built inside follows the ground, corner by corner
    lowered(mesh, dy)               ... or goes down by dy as it is

DOWN are houses that stand down there whole: lower() lets every tier and the lit windows down by that much. Heights in
the manifest stay as they are (over the ground there).

last() adds a skirt under every wall that ends at the avenue's level where the ground is lower: in the wall's own
colour, or a plain grey where the wall is painted.
"""
import json
import pathlib
import re

G = None

FITREC, ARENA, SV1, SV2 = "way/102385045", "way/102384832", "way/29927783", "way/155291470"
BUILDINGS = {FITREC, ARENA, SV1, SV2, "way/29888004", "way/29822911", "way/256604722"}     # (the last: its back stands on the alley, src/hojo-data.js)
DOWN = {"way/29786804": -1.95}       # the boathouse by the bridge: its door side stands level, its river side on a base
PLAIN = {"land_base": (146, 141, 131)}
SKIP = {"stuvi_wall_stone"}         # the lawn's wall and the bed's: src/streets/land-draw.js builds them down in cut stone
UNDER, STEP = .25, 3.0

_src = pathlib.Path(__file__).resolve().parents[2] / "src"
_PARTS = []
for _name in ("land-data.js", "land-river.js"):
    _text = (_src / _name).read_text()
    _PARTS.append((json.loads(re.search(r'"box":\s*(\[.*?\])', _text).group(1)), json.loads(re.search(r'"cells":\s*(\[.*\])\s*\}', _text, re.S).group(1))))
_text = (_src / "hojo-data.js").read_text()
HOJO = json.loads(_text[_text.index("= {") + 2:_text.rindex(";")])             # the hotel's alley, garage and deck: tools/hojo_levels.mjs
_PARTS.append((HOJO["box"], HOJO["cells"]))
CELL = 5.0
_grids = []
for BOX, _cells in _PARTS:
    _grid = {}
    for _c in _cells:
        _xs, _zs = _c[1:7:2], _c[2:7:2]
        for _i in range(int((min(_xs) - BOX[0]) // CELL), int((max(_xs) - BOX[0]) // CELL) + 1):
            for _j in range(int((min(_zs) - BOX[1]) // CELL), int((max(_zs) - BOX[1]) // CELL) + 1):
                _grid.setdefault((_i, _j), []).append(_c)
    _grids.append((BOX, _grid))


def land_y(x, z):
    for box, grid in _grids:
        if box[0] < x < box[2] and box[1] < z < box[3]:
            y = _at(box, grid, x, z)
            if y is not None:  # (the boxes of Student Village I and of the river strip overlap)
                return y
    return 0.0


def _at(box, grid, x, z):
    for c in grid.get((int((x - box[0]) // CELL), int((z - box[1]) // CELL)), ()):
        _, ax, az, bx, bz, cx, cz, a, b, k = c
        s = [(bx - ax) * (z - az) - (bz - az) * (x - ax), (cx - bx) * (z - bz) - (cz - bz) * (x - bx), (ax - cx) * (z - cz) - (az - cz) * (x - cx)]
        if min(s) >= -1e-3 or max(s) <= 1e-3:
            return a * x + b * z + k
    return None


def foot(w, u, o=.35):
    x, y = w.at(u, o)
    return land_y(x, -y)


class lowered:
    def __init__(self, mesh, dy=None):
        self.tiers, self.dy = [t for t in (mesh, mesh.detail, mesh.close) if t is not None], dy

    def __enter__(self):
        self.start = [{m: q.n for m, q in t.prims.items()} for t in self.tiers]

    def __exit__(self, *_):
        for t, start in zip(self.tiers, self.start):
            for m, q in t.prims.items():
                for i in range(start.get(m, 0) * 3, q.n * 3, 3):
                    q.pos[i + 1] += land_y(q.pos[i], q.pos[i + 2]) if self.dy is None else self.dy


def lower(mesh, b, ctx, vols, top):
    dy = DOWN.get(b.ref)
    if dy is None:
        return
    for t, at in ((mesh, ctx.start["main"]), (mesh.detail, ctx.start["detail"]), (mesh.close, ctx.start["close"]), (ctx.lit, {m: (n,) for m, n in ctx.lit_start.items()})):
        for m, q in t.prims.items():
            for i in range(at.get(m, (0,))[0] * 3 + 1, q.n * 3, 3):
                q.pos[i] += dy
    last(mesh, b, ctx, vols, top, dy)


def last(mesh, b, ctx, vols, top, dy=0.0):
    for m, q in list(mesh.prims.items()):
        if m in SKIP:
            continue
        v0, p0, _ = ctx.start["main"].get(m, (0, 0, 0))
        mat = "land_base" if q.uv is not None else m
        edges, at = set(), v0
        for n in q.polys[p0:]:
            nx, ny, nz = q.nrm[at * 3:at * 3 + 3]
            if abs(ny) < .3 and n >= 3:
                P = [tuple(q.pos[(at + k) * 3:(at + k) * 3 + 3]) for k in range(n)]
                for a, c in zip(P, P[1:] + P[:1]):
                    if -.6 < a[1] - dy < .08 and abs(a[1] - c[1]) < .02 and abs(a[0] - c[0]) + abs(a[2] - c[2]) > .02:
                        edges.add((a, c, round(nx, 3), round(nz, 3)))
            at += n
        for a, c, nx, nz in sorted(edges):
            L = ((c[0] - a[0]) ** 2 + (c[2] - a[2]) ** 2) ** .5
            # towards the outside is right of a -> c, as in Mesh.wall
            if (c[2] - a[2]) * -nx + (c[0] - a[0]) * nz < 0:
                a, c = c, a
            n = max(1, round(L / STEP)) if L > STEP else 1
            for k in range(n):
                s, e = k / n, (k + 1) / n
                p, r = [[a[i] + (c[i] - a[i]) * t for i in range(3)] for t in (s, e)]
                g = [land_y(q_[0] + (o[0] - q_[0]) * .03 + nx * .35, q_[2] + (o[2] - q_[2]) * .03 + nz * .35) for q_, o in ((p, r), (r, p))]
                if min(g) > -.12:
                    continue
                if abs(g[0] - g[1]) > .8:           # a step in the ground, a wall there: down to the lower side
                    g = [min(g)] * 2
                y0, y1 = [min(q_[1] - .01, h - UNDER) for q_, h in zip((p, r), g)]
                mesh.face(mat, [(p[0], y0, p[2]), (r[0], y1, r[2]), (r[0], r[1], r[2]), (p[0], p[1], p[2])])
