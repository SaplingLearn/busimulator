"""Door leaves, made to measure: parts of the kit that the engine draws itself, from their name alone.

    ~leaf|<style>|<width mm>|<height mm>|<material>|<handle>|<L or R>    hinged at x = 0, reaching to +x (L) or -x (R),
                                                                         0 <= z <= 0.042, front +z
    ~slide|<width mm>|<height mm>|<material>                             half of a lift's doors
"""
from ._mesh import KitPart

THICK = 0.042


def _holes(x0, x1, y0, y1, holes):
    from ._builder import holes_out
    return holes_out(x0, x1, y0, y1, holes)


def _faces(p, mat, x0, x1, y0, y1, panels, sunk, fill, t=THICK):
    """Both faces of a leaf with panels let into them."""
    for back in (False, True):
        q = (lambda x, y, z: (x, y, z)) if not back else (lambda x, y, z: (x0 + x1 - x, y, t - z))
        hs = panels if not back else [(x0 + x1 - b, x0 + x1 - a, c, d) for a, b, c, d in panels]
        for a, b, c, d in _holes(x0, x1, y0, y1, hs):
            p.quad(mat, q(a, c, t), q(b, c, t), q(b, d, t), q(a, d, t))
        for a, b, c, d in hs:
            z = t - sunk
            if fill:
                p.quad(fill, q(a, c, z), q(b, c, z), q(b, d, z), q(a, d, z))
            p.quad(mat, q(a, c, t), q(a, c, z), q(a, d, z), q(a, d, t))
            p.quad(mat, q(b, c, z), q(b, c, t), q(b, d, t), q(b, d, z))
            p.quad(mat, q(a, d, z), q(b, d, z), q(b, d, t), q(a, d, t))
            p.quad(mat, q(a, c, t), q(b, c, t), q(b, c, z), q(a, c, z))


def make(name):
    f = name.split("|")
    p = KitPart(name, "wall", "door")
    p._ground = lambda y: False
    if f[0] == "~slide":
        w, h, mat = int(f[1]) / 1000, int(f[2]) / 1000, f[3]
        p.box(mat, 0.001, 0, -0.015, w - 0.001, h, 0.015)
        p.far.box(mat, 0, 0, -0.015, w, h, 0.015)
        return p
    _, style, w, h, mat, handle, side = f
    w, h = int(w) / 1000, int(h) / 1000
    x0, x1 = (0.0, w) if side == "L" else (-w, 0.0)
    y0, s, r = 0.006, min(0.115, w * 0.16), 0.2
    if style == "panel":
        m = (x0 + x1) / 2
        top = min(0.28, h * 0.12)
        lock = y0 + 0.86
        rows = [(y0 + r, lock - 0.07), (lock + 0.07, h - s - top - 0.09), (h - s - top, h - s)] if h > 1.7 else [(y0 + r, h - s)]
        cols = [(x0 + s, m - s * 0.42), (m + s * 0.42, x1 - s)] if w > 0.55 else [(x0 + s, x1 - s)]
        _faces(p, mat, x0, x1, y0, h, [(a, b, c, d) for a, b in cols for c, d in rows], 0.011, mat)
    elif style == "half":
        _faces(p, mat, x0, x1, y0, h, [(x0 + s, x1 - s, 0.98, h - s)], 0.018, None)
        p.quad("glass_frosted", (x0 + s, 0.98, 0.021), (x1 - s, 0.98, 0.021), (x1 - s, h - s, 0.021), (x0 + s, h - s, 0.021))
        p.quad("glass_frosted", (x1 - s, 0.98, 0.02), (x0 + s, 0.98, 0.02), (x0 + s, h - s, 0.02), (x1 - s, h - s, 0.02))
    elif style == "glass":
        g = 0.09
        _faces(p, mat, x0, x1, y0, h, [(x0 + g, x1 - g, y0 + 0.22, h - g)], 0.018, None)
        p.sheet("glass", (x0 + g, y0 + 0.22, 0.021), (x1 - g, y0 + 0.22, 0.021), (x1 - g, h - g, 0.021), (x0 + g, h - g, 0.021))
    elif style == "vision":
        e = x1 - 0.13 if side == "L" else x0 + 0.13
        _faces(p, mat, x0, x1, y0, h, [(e - 0.08, e + 0.08, 1.05, h - 0.25)], 0.018, None)
        p.sheet("glass", (e - 0.08, 1.05, 0.021), (e + 0.08, 1.05, 0.021), (e + 0.08, h - 0.25, 0.021), (e - 0.08, h - 0.25, 0.021))
    else:
        _faces(p, mat, x0, x1, y0, h, [], 0, None)
    p.box(mat, x0, y0, 0, x1, h, THICK, "+z-z")
    k = 1 if side == "L" else -1
    e = (x1 if side == "L" else x0) - k * 0.062
    for z, d in ((THICK, 1), (0.0, -1)):
        if handle == "knob":
            p.rod("brass", (e, 0.96, z), (e, 0.96, z + d * 0.032), 0.012, 6)
            with p.at(e, 0.96, z + d * 0.032, rx=90 * d):
                p.lathe("brass", 0, 0, [(0.012, 0), (0.027, 0.012), (0.026, 0.026), (0.0, 0.034)], 8)
        elif handle == "lever":
            p.rod("steel", (e, 1.0, z), (e, 1.0, z + d * 0.05), 0.01, 6)
            p.rod("steel", (e + k * 0.008, 1.0, z + d * 0.045), (e - k * 0.115, 1.0, z + d * 0.045), 0.009, 6, True)
            p.quad("steel", *[(e + a * d, b, z + d * 0.002) for a, b in ((-0.02, 0.9), (0.02, 0.9), (0.02, 1.08), (-0.02, 1.08))])
        else:
            x = e - k * 0.02
            for y in (0.86, 1.34):
                p.rod("steel", (x, y, z), (x, y, z + d * 0.06), 0.009, 5)
            p.rod("steel", (x, 0.78, z + d * 0.06), (x, 1.42, z + d * 0.06), 0.013, 6, True)
    for y in (0.25, h - 0.25):                                     # hinges
        p.box("brass" if handle == "knob" else "steel", -0.004, y - 0.05, -0.006, 0.012, y + 0.05, 0.004) if side == "L" else p.box("brass" if handle == "knob" else "steel", -0.012, y - 0.05, -0.006, 0.004, y + 0.05, 0.004)
    if style == "glass":                                           # from afar too one sees through it
        for a, b, c, d in ((x0, y0, x0 + 0.09, h), (x1 - 0.09, y0, x1, h), (x0 + 0.09, y0, x1 - 0.09, y0 + 0.22), (x0 + 0.09, h - 0.09, x1 - 0.09, h)):
            p.far.sheet(mat, (a, b, 0.021), (c, b, 0.021), (c, d, 0.021), (a, d, 0.021))
        p.far.sheet("glass", (x0 + 0.09, y0 + 0.22, 0.021), (x1 - 0.09, y0 + 0.22, 0.021), (x1 - 0.09, h - 0.09, 0.021), (x0 + 0.09, h - 0.09, 0.021))
    else:
        p.far.box(mat, x0, y0, 0, x1, h, THICK)
    return p
