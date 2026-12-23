"""The slits between two buildings of a terrace, for the ones whose own modules leave them open.

Every wall on a shared party line stands 4 cm inside its own footprint (SHARED_INSET), so that two
neighbours never lie in one plane: between them stays a slot of 8 cm as deep as the houses, and from the
street one sees the sky and the backs of other streets through it. The row houses close theirs themselves
(_joints() in rows_roofline.py). Here is the same for the blocks of flats, the mansard houses and the shops:
one strip of the wall's own brick across each end of the slot, a little way inside it, so that it lies in the
plane of neither front and reads as the straight joint between two houses. Two triangles an end, on the main
mesh, because the light comes through at any distance.

The second house of a pair to be built does it, when the walls of both stand: how far out they reach and how
high they go is read from the mesh."""
import math

G = None

# Buildings whose party lines are looked at: a slot is closed where both of its houses are in here.
BUILDINGS = {
    "way/1189253162", "way/1189253163", "way/1189253164", "way/1189253165",             # 708 to 714 Commonwealth Avenue
    "way/29559484", "way/485216309", "way/485216311", "way/485216313", "way/485216314",     # 650 to 660 Beacon Street
    "way/1235201680", "way/468538536",                                                    # the auto row by the car park
}
DEEP = 0.07        # m: how far inside the slot the strip stands
NEAR = 0.5         # m: the farthest apart two outlines are drawn that share a party line
_built = {}        # ref -> (its outline, where its vertices lie in the main mesh, its brick)


def last(mesh, b, ctx, vols, top):
    at = ctx.start["main"]
    own = {m: (at.get(m, (0,))[0], p.n) for m, p in mesh.prims.items() if p.n > at.get(m, (0,))[0]}
    mine = ([r for v in vols for r in v.rings], own, _brick(own))
    for ref, other in _built.items():
        for p, q, gap in _lines(mine[0], other[0]):
            for a, z in ((p, q), (q, p)):
                _close(mesh, a, z, gap, mine, other)
    _built[b.ref] = mine


def _brick(own):
    """The plain brick most of a building's side walls are made of, for the joint."""
    names = sorted((m for m in own if m in ("wall_brick", "wall_buff") or m.startswith("brick_")), key=lambda m: own[m][0] - own[m][1])
    return names[0] if names else "wall_brick"


def _edges(rings):
    for r in rings:
        for i, a in enumerate(r):
            c = r[(i + 1) % len(r)]
            L = G.dist(a, c)
            if L > .3:
                yield a, c, L, ((c[0] - a[0]) / L, (c[1] - a[1]) / L)


def _lines(rings, others):
    """The party lines of two outlines: (from, to, the distance between the two), midway between them."""
    for a, _, L, e in _edges(rings):
        for c, d, _, f in _edges(others):
            if e[0] * f[0] + e[1] * f[1] > -.998:
                continue
            off = [(p[0] - a[0]) * e[1] - (p[1] - a[1]) * e[0] for p in (c, d)]
            if max(map(abs, off)) > NEAR:
                continue
            u0, u1 = max(0.0, (d[0] - a[0]) * e[0] + (d[1] - a[1]) * e[1]), min(L, (c[0] - a[0]) * e[0] + (c[1] - a[1]) * e[1])
            if u1 - u0 > .6:
                o = sum(off) / 4
                yield tuple((a[0] + e[0] * u + e[1] * o, a[1] + e[1] * u - e[0] * o) for u in (u0, u1)) + (abs(2 * o),)


def _wall_end(mesh, own, p, d, half):
    """The end of a building's wall along the party line at p, looking out along d: (how far out, how high). A
    wall that goes on past the line has no end there: (None, how high). None where the building has no wall."""
    pts = []
    for m, (i0, i1) in own.items():
        pos = mesh.prims[m].pos
        for i in range(3 * i0, 3 * i1, 3):
            x, z = pos[i] - p[0], -pos[i + 2] - p[1]
            if abs(x * d[1] - z * d[0]) <= half and x * d[0] + z * d[1] > -1.0:
                pts.append((x * d[0] + z * d[1], pos[i + 1]))
    foot = [u for u, y in pts if y < .3]
    if not foot:
        return None
    out = max((u for u in foot if u < 1.0), default=None)
    return out, max(y for u, y in pts if out is None or out - .4 < u < 1.0)


def _close(mesh, p, q, gap, mine, other):
    L = G.dist(p, q)
    d = ((p[0] - q[0]) / L, (p[1] - q[1]) / L)
    half = G.SHARED_INSET + gap / 2 + .03
    ends = [_wall_end(mesh, own, p, d, half) for _, own, _ in (mine, other)]
    out = min((e[0] for e in ends if e and e[0] is not None), default=None)
    if None in ends or out is None:
        return
    out, high = out - DEEP, min(e[1] for e in ends) - .01
    side = (d[1] * half, -d[0] * half)
    c = (p[0] + d[0] * out, p[1] + d[1] * out)
    # seen from outside, looking back along d, the right-hand end is at -side
    mesh.wall(mine[2], (c[0] + side[0], c[1] + side[1]), (c[0] - side[0], c[1] - side[1]), -.2, high)
