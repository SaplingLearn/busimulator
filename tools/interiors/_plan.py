"""A floor plan as an SVG: python3 tools/make_interiors.py --plan way/29936567 out.svg [--floor 0]"""
import math

from ._checks import footprints

COLOR = {"door": "#1b7f4d", "open": "#1b7f4d", "entry": "#d02020", "window": "#2a7fd0", "lift": "#8040c0", "shut": "#888888"}


def svg(I, k=0, scale=40):
    b = I.b
    X, Y = lambda u: round((u + 1) * scale, 1), lambda v: round((b.D + 1 - v) * scale, 1)
    pts = lambda ring: " ".join(f"{X(u)},{Y(v)}" for u, v in ring)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {X(b.W + 1)} {Y(-1)}" font-family="sans-serif" font-size="{scale * .28}">', '<rect width="100%" height="100%" fill="#fff"/>',
           f'<polygon points="{pts(b.outline)}" fill="#e8e4dc" stroke="#999"/>']
    y = I.floors[k][0]
    for r in I.rooms:
        if r.k == k:
            out.append(f'<polygon points="{pts(r.ring)}" fill="#fffdf5" stroke="#333" stroke-width="1.5"/>')
            for v in r.floor_voids:
                out.append(f'<polygon points="{pts([(v[0], v[1]), (v[2], v[1]), (v[2], v[3]), (v[0], v[3])])}" fill="#ddd" stroke="#666" stroke-dasharray="4"/>')
    for ring, y0, y1, what in I.solids:
        if y0 < y + 1.5 and y1 > y + 0.05:
            out.append(f'<polygon points="{pts(ring)}" fill="{"#e6d3b8" if what == "stair" else "#d8c8c8"}" stroke="#a08060" stroke-width=".7"/>')
    for ring, y0, y1, what in I.zones:
        if y0 < y + 1.5 and y1 > y + 0.05 and "swing" in what:
            out.append(f'<polygon points="{pts(ring)}" fill="none" stroke="#9c9" stroke-dasharray="3"/>')
    for o in I.ports:
        if o.a.k == k and o.kind in COLOR:
            out.append(f'<polygon points="{pts([o.pa[0], o.pa[1], o.pb[1], o.pb[0]])}" fill="{COLOR[o.kind]}" fill-opacity=".55"/>')
    for p in I.placed:
        if p["room"].k != k:
            continue
        part = I.kit.parts[p["part"]]
        c, s = math.cos(math.radians(p["rot"])), math.sin(math.radians(p["rot"]))
        x0, x1, _, _, z0, z1 = part.box_
        q = [(p["u"] + x * c + z * s, p["v"] + x * s - z * c) for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0))]
        up = p["how"] == "ceiling"
        out.append(f'<polygon points="{pts(q)}" fill="{"none" if up else "#b9cbe0"}" stroke="{"#e0a020" if up else "#456"}" stroke-width="1"/>')
        if not up:
            out.append(f'<line x1="{X(q[0][0])}" y1="{Y(q[0][1])}" x2="{X(q[1][0])}" y2="{Y(q[1][1])}" stroke="#c03030" stroke-width="1.6"/>')      # its front
        for f, _, _ in footprints(I.kit, p):
            out.append(f'<polygon points="{pts(f)}" fill="none" stroke="#456" stroke-width=".4" stroke-dasharray="2"/>')
    for r in I.rooms:
        if r.k == k:
            u, v = (r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2
            out.append(f'<text x="{X(u)}" y="{Y(v)}" text-anchor="middle" fill="#000">{r.name} {r.area:.0f} m2</text>')
    for w in b.windows:
        if y < (w.y0 + w.y1) / 2 < y + I.floors[k][1] and not getattr(w, "cut", None):
            out.append(f'<circle cx="{X(w.u)}" cy="{Y(w.v)}" r="4" fill="#f08020"/>')
    for u in range(0, int(b.W) + 1, 2):
        out.append(f'<text x="{X(u)}" y="{Y(-.6)}" fill="#888">{u}</text>')
    for v in range(0, int(b.D) + 1, 2):
        out.append(f'<text x="{X(-.9)}" y="{Y(v)}" fill="#888">{v}</text>')
    return "\n".join(out) + "\n</svg>\n"
