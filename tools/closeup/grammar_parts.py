"""The shape grammar of the background houses, third part: openings and ornament (the rules are in grammar.py).

What these draw goes on the detail tier (`m`), which is there within some 90 to 240 m: a piece is a few flat
faces, none that only somebody on the roof or behind the wall could see. Where a piece makes the silhouette or
can be bumped into, a plain form of it is on the main tier (`mesh`). `w` is a grammar_mass.Side; s runs along
it from the left, o out of it. Colours are the generator's plain materials.
"""
import math

from .grammar_mass import Side, offset_path

G = None

STEP, GO = 0.18, 0.28       # m: a step's rise and going


def openings(w, y0, y1, nb, band):
    """The painted windows of one storey: (from, to, sill, head) of each frame's outer edge."""
    out, h = [], y1 - y0
    for i in range(nb):
        for x0, a, x1, b in G.OPENINGS.get(band, ()):
            out.append(((i + x0 / G.TEX_W) * w.L / nb, (i + x1 / G.TEX_W) * w.L / nb, y1 - h * b / G.BAND_H, y1 - h * a / G.BAND_H))
    return out


def pane(m, mat, band, corners):
    """A painted window with its frame, and nothing of the wall round it, on four corners (from the lower left)."""
    x0, a, x1, b = (G.OPENINGS.get(band) or G.WINDOWS[band])[0]
    vb, vt = G.band_v(band)
    u, v = (x0 / G.TEX_W, x1 / G.TEX_W), (vt + (vb - vt) * b / G.BAND_H, vt + (vb - vt) * a / G.BAND_H)
    m.face(mat, corners, [(u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1])])


# ---- round a window --------------------------------------------------------------------------------

def ledge(m, w, mat, s0, s1, y0, y1, d, o=0.0):
    """One leaning face for the front and the underside of something small, seen from below."""
    P = w.at
    m.face(mat, [P(s0, y0, o), P(s1, y0, o), P(s1, y1, d), P(s0, y1, d)])


def cooler(m, w, q, mat="trim_concrete"):
    """An air conditioner in the lower half of a window."""
    c, y = (q[0] + q[1]) / 2, q[2] + 0.06
    w.box(m, mat, c - 0.28, c + 0.28, y, y + 0.38, 0.0, 0.32, "flr" if y < 1.8 else "fblr")


# ---- along a wall ----------------------------------------------------------------------------------

def course(m, w, y, h, d, mat, s0=0.0, s1=None):
    ledge(m, w, mat, s0, w.L if s1 is None else s1, y, y + h, d, 0.02)


def cornice(mesh, m, path, y0, y1, proud, style, mat, close=(True, True), under=None):
    """Along the top of a front. mesh: one leaning face a wall, which stands out against the sky and is seen from
    below; m: the board on its edge, its ends, and brackets or dentils under it."""
    lip = offset_path(path, proud)
    for i in range(len(path) - 1):
        a, b, c, d = path[i], path[i + 1], lip[i + 1], lip[i]
        mesh.face(mat, [(a[0], y0, -a[1]), (b[0], y0, -b[1]), (c[0], y1, -c[1]), (d[0], y1, -d[1])])
        w, e = Side(a, b), Side(d, c)
        if style == "plain":
            e.quad(m, mat, 0.0, e.L, y1 - 0.12, y1 + 0.09, 0.03)
        if style == "bracket":
            n = min(5, max(1, round((w.L - 0.3) / 3.6))) if w.L > 1.2 else 0
            for k in range(n + 1 if n else 0):
                s = 0.15 + (w.L - 0.3) * k / n
                P, x, low = w.at, 0.065, y0 - 0.2
                m.face(under or mat, [P(s - x, low, 0.04), P(s + x, low, 0.04), P(s + x, y1 - 0.12, proud), P(s - x, y1 - 0.12, proud)])
        elif style == "dentil":
            n = min(8, round(w.L / 1.8))
            for k in range(n):
                s = w.L * (k + 0.5) / n
                w.quad(m, mat, s - 0.24, s + 0.24, y0 - 0.17, y0 + 0.02, 0.07)
    for i, end in ((0, 1), (-1, -1)):
        if close[0 if end == 1 else 1]:
            a, b = path[i], lip[i]
            tri = [(a[0], y0, -a[1]), (b[0], y1, -b[1]), (a[0], y1, -a[1])]
            m.face(mat, tri if end == 1 else tri[::-1])


# ---- the way in ------------------------------------------------------------------------------------

def doorway(m, ctx, w, s, y, look, leaf, trim, wide=0.98, tall=2.1, patch=None, lamp=True, room=9.0, floor=0):
    """A door in its frame, y its threshold. look: `plain` a flat frame, `posts` pilasters under a beam, `arch` a
    low arch over a light, `hood` a stone head. The frame is one plain board behind the leaf.
    patch: (material, band, foot, head, the painted windows there): plain wall over those it would half cover."""
    d = min(wide, room - 0.3) / 2
    f, top = {"plain": 0.13, "posts": 0.24, "arch": 0.17, "hood": 0.18}[look], y + tall
    head = top + (0.13 if look == "plain" else 0.46)
    if patch and not floor:
        mat, band, y0, y1, holes = patch
        out = [q for q in holes if q[1] > s - d - f and q[0] < s + d + f]
        a, b = min((q[0] for q in out), default=s), max((q[1] for q in out), default=s)
        if a < s - d - f + 0.1 or b > s + d + f - 0.1:
            w.quad(m, mat, max(a - 0.14, 0.0), min(b + 0.14, w.L), y0, y1, 0.012, G.blank_u(band) + G.band_v(band))
    w.quad(m, trim, s - d - f, s + d + f, y - 0.05, head, 0.03)
    w.quad(m, leaf, s - d, s + d, y, top, 0.045)
    if leaf != "kit_black" and look == "plain" and not floor:           # its glass
        w.quad(m, "kit_black", s - d + 0.13, s + d - 0.13, y + 1.05, top - 0.17, 0.055)
    if floor:                                                           # on a porch upstairs
        return head
    if look != "plain":                                                 # a light over the door
        w.quad(m, "kit_black", s - d, s + d, top + 0.08, head - 0.06, 0.045)
        if lamp and ctx.lit is not None:
            ctx.lit.wall("lit_warm", w.p(s - d + 0.05, 0.05), w.p(s + d - 0.05, 0.05), top + 0.12, top + 0.3, (16.4, 16.4, 30.2, 30.2))
    if look == "posts":
        ledge(m, w, trim, s - d - f - 0.1, s + d + f + 0.1, head, head + 0.4, 0.26, 0.05)
    elif look == "hood":
        ledge(m, w, trim, s - d - f - 0.12, s + d + f + 0.12, head, head + 0.3, 0.42, 0.03)
    elif look == "arch":
        P, r = w.at, d + f
        m.face(trim, [P(s + a * r, head + b, 0.05) for a, b in ((1.0, 0.0), (0.7, 0.26), (0.0, 0.4), (-0.7, 0.26), (-1.0, 0.0))])
    if lamp and look == "plain":
        a = s + d + f + 0.18
        if ctx.lit is not None:
            ctx.lit.wall("lit_warm", w.p(a - 0.05, 0.07), w.p(a + 0.05, 0.07), y + 1.78, y + 1.97, (16.4, 16.4, 30.2, 30.2))
    return head


def small_roof(m, w, s, y, wide, deep, cover, trim, gabled=False):
    """A little roof over a door, over head height."""
    P, a, b = w.at, s - wide / 2, s + wide / 2
    if gabled:
        h = wide * 0.36
        m.face(trim, [P(a, y, deep), P(b, y, deep), P(s, y + h, deep)])
        m.face(cover, [P(a, y, 0.0), P(a, y, deep), P(s, y + h, deep), P(s, y + h, 0.0)])
        m.face(cover, [P(b, y, deep), P(b, y, 0.0), P(s, y + h, 0.0), P(s, y + h, deep)])
    else:
        w.quad(m, trim, a, b, y, y + 0.14, deep)
        m.face(trim, [P(a, y, 0.0), P(a, y, deep), P(a, y + 0.14, deep), P(a, y + 0.42, 0.0)])
        m.face(trim, [P(b, y, deep), P(b, y, 0.0), P(b, y + 0.42, 0.0), P(b, y + 0.14, deep)])
        m.face(cover, [P(a, y + 0.14, deep), P(b, y + 0.14, deep), P(b, y + 0.42, 0.0), P(a, y + 0.42, 0.0)])
    w.box(m, trim, a, b, y, y, 0.0, deep, "b")


def awning(m, w, s0, s1, y, deep, mat, drop=0.75):
    """Canvas over a shop window: a wedge, closed all round (nothing is seen through it from below)."""
    P, low = w.at, y - 0.3
    A, B, C, D, E, F = P(s0, y - drop, deep), P(s1, y - drop, deep), P(s1, y, 0.0), P(s0, y, 0.0), P(s1, low, 0.0), P(s0, low, 0.0)
    m.face(mat, [A, B, C, D])
    m.face(mat, [F, E, B, A])
    m.face(mat, [F, A, D])
    m.face(mat, [B, E, C])


def stoop(mesh, m, w, s, top, wide, rails, stone, iron="kit_black"):
    """Steps up to a raised door. The main tier has them as one leaning block, which also stops the player; the
    steps and what is beside them lie on it."""
    n = max(2, round(top / STEP)) - 1
    rise, deep, land = top / (n + 1), 0.75, 0.75
    out = land + n * GO
    a, b, P = s - wide / 2, s + wide / 2, w.at
    cheek = 0.0 if rails else 0.16                                      # low walls beside the steps
    low = [(0.0, -0.1), (out, -0.1), (out, rise + cheek - 0.02), (land, top + cheek), (0.0, top + cheek)]
    mesh.face(stone, [P(a, y, o) for o, y in low])
    mesh.face(stone, [P(b, y, o) for o, y in reversed(low)])
    mesh.face(stone, [P(a, -0.1, out), P(b, -0.1, out), P(b, rise - 0.02, out), P(a, rise - 0.02, out)])
    mesh.face(stone, [P(a, rise - 0.03, out), P(b, rise - 0.03, out), P(b, top - 0.03, land), P(a, top - 0.03, land)])
    mesh.face(stone, [P(a, top, land), P(b, top, land), P(b, top, 0.0), P(a, top, 0.0)])
    for k in range(n):
        y = rise * (k + 1)
        o = out - GO * k
        w.box(m, stone, a, b, y - rise, y, o - GO, o, "ft")
    w.quad(m, stone, a, b, top - rise, top, land)
    if not rails:
        for q, r in ((a, a + 0.2), (b - 0.2, b)):
            m.face(stone, [P(r, rise + cheek, out + 0.02), P(r, top + cheek, land), P(q, top + cheek, land), P(q, rise + cheek, out + 0.02)])
            m.face(stone, [P(q, 0.0, out + 0.02), P(r, 0.0, out + 0.02), P(r, rise + cheek, out + 0.02), P(q, rise + cheek, out + 0.02)])
            m.face(stone, [P(q, top + cheek, land), P(r, top + cheek, land), P(r, top + cheek, 0.0), P(q, top + cheek, 0.0)])
            inner = r if q == a else q
            for (o0, y0), (o1, y1) in (((0.0, top), (land, top)), ((land, top), (out, rise))):
                face = [P(inner, y0, o0), P(inner, y1, o1), P(inner, y1 + cheek, o1), P(inner, y0 + cheek, o0)]
                m.face(stone, face[::-1] if q == a else face)
        return out
    h = 0.85
    line = [(0.05, top), (land, top), (out - 0.1, rise)]
    for q in (a + 0.05, b - 0.05):
        for (o0, y0), (o1, y1) in zip(line, line[1:]):
            rail = [P(q, y0 + h - 0.05, o0), P(q, y1 + h - 0.05, o1), P(q, y1 + h, o1), P(q, y0 + h, o0)]
            m.face(iron, rail)
            m.face(iron, rail[::-1])
        for k in range(6):
            o = 0.1 + (out - 0.25) * k / 5
            y = top if o < land else top - (o - land) / (out - 0.1 - land) * (top - rise)
            bar = [P(q, y, o - 0.02), P(q, y, o + 0.02), P(q, y + h, o + 0.02), P(q, y + h, o - 0.02)]
            m.face(iron, bar)
            m.face(iron, bar[::-1])
    return out


# ---- porches ---------------------------------------------------------------------------------------

def run(w, line):
    """The sides of something that stands before a wall: line [(s, o), ...] from left to right."""
    return [Side(w.p(*p), w.p(*q)) for p, q in zip(line, line[1:])]


def rail(m, e, y, style, mat, gap=None, h=0.88, back=False):
    """A balustrade along the side e; gap: (from, to) left open for the steps; back: seen from the porch's other side too."""
    if back:                                                            # the same from behind: right to left
        rail(m, Side(e.p(e.L, -0.1), e.p(0.0, -0.1)), y, style, mat, gap and (e.L - gap[1], e.L - gap[0]), h)
    spans = [(0.06, e.L - 0.06)] if not gap else [(0.06, gap[0]), (gap[1], e.L - 0.06)]
    for a, b in spans:
        if b - a < 0.25:
            continue
        e.box(m, mat, a, b, y + h - 0.07, y + h, -0.1, 0.0, "ft" if gap else "f")
        if style == "solid":
            e.quad(m, mat, a, b, y + 0.05, y + h - 0.07, -0.02)
            continue
        if style == "bars":
            e.quad(m, mat, a, b, y + 0.34, y + 0.41, -0.05)
            continue
        e.quad(m, mat, a, b, y + 0.1, y + 0.17, -0.03)
        n = max(1, round((b - a) / 0.8))
        for k in range(n):
            s = a + (b - a) * (k + 0.5) / n
            e.quad(m, mat, s - 0.045, s + 0.045, y + 0.17, y + h - 0.07, -0.05)


def post(m, e, s, y0, y1, d, mat, fancy=False):
    """A post, its outer face on the line of e, its other two running together behind (three faces, closed all
    round); fancy: with sawn brackets at its head."""
    q = [e.p(s - d / 2), e.p(s + d / 2), e.p(s - d / 2, -d)]
    for a, b in zip(q, q[1:] + q[:1]):
        m.wall(mat, a, b, y0, y1)
    if fancy:
        P, x, h = e.at, 0.42, 0.42
        for t in (-1, 1):
            q = s + t * d / 2
            if 0.1 < q + t * x < e.L - 0.1:
                tri = [P(q, y1 - h, -d / 2), P(q + t * x, y1, -d / 2), P(q, y1, -d / 2)]
                m.face(mat, tri if t > 0 else [tri[0], tri[2], tri[1]])


def steps(m, w, s, wide, top, o, mat):
    """Loose steps before a low floor, too low to stop anybody."""
    n = max(1, round(top / STEP)) - 1
    rise = top / (n + 1)
    for k in range(n):
        y, far = rise * (k + 1), o + GO * (n - k)
        w.box(m, mat, s - wide / 2, s + wide / 2, -0.05, y, o, far, "ftlr" if k else "ft")


def chimney(m, c, eu, hu, hv, y0, y1, mat):
    m.box(mat, c, eu, hu, hv, y0, y1, None)
