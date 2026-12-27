"""The shape grammar of the background houses, third part: openings and ornament (the rules are in grammar.py).

What these draw goes on the detail tier (`m`), which is there within some 90 to 240 m: a piece is a few flat
faces, none that only somebody on the roof or behind the wall could see. Where a piece makes the silhouette or
can be bumped into, a plain form of it is on the main tier (`mesh`). `w` is a grammar_mass.Side; s runs along
it from the left, o out of it. Colours are the generator's plain materials.
"""
import math

from . import kit as K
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

def doorway(mesh, ctx, w, s, y, look, leaf, trim, style="panel6", metal="kit_brass", wide=0.98, tall=2.1, lamp=True, room=9.0, floor=0, near=True):
    """A door in its frame, y its threshold; the wall behind it is plain (Site.storeys). look: `plain` a flat frame,
    `light` the same with a light over the door, `posts` pilasters under a beam, `arch` a low arch over a light,
    `hood` a stone head on brackets. style: the leaf's (kit.LEAVES). near: close by it has its panels, its handle and
    its glass; the detail tier has the flat of it. Returns how high it reaches."""
    d, m, close = min(wide, room - 0.3) / 2, mesh.detail, mesh.close if near and not floor else None
    f, top = {"plain": 0.13, "light": 0.15, "posts": 0.24, "arch": 0.17, "hood": 0.18}[look], y + tall
    over = 0.0 if look == "plain" else 0.27
    head = top + (0.13 if look == "plain" else 0.46)
    w.quad(m, trim, s - d - f, s + d + f, y - 0.05, head, 0.03)
    W, n = K.Wall(w.p(0.0), w.p(w.L)), 2 if d > 0.7 else 1
    kw = dict(width=(2 * d - 0.006 * (n - 1)) / n, height=tall, leaves=n, style=style, mat=leaf, frame_mat=trim, transom=over, o=0.06)
    if close:
        K.door(close, W, s, y, metal=metal, kick=n > 1, slot=n == 1, effort=1, far=m, **kw)
    else:
        kw["o"] -= 0.022
        K.door(m, W, s, y, handle=None, sill_mat=None, effort=0, **kw)
    if floor:                                                           # on a porch upstairs
        return head
    if look != "plain" and lamp and ctx.lit is not None:                # the hall light shows over the door
        ctx.lit.wall("lit_warm", w.p(s - d + 0.05, 0.05), w.p(s + d - 0.05, 0.05), top + 0.12, top + 0.3, (16.4, 16.4, 30.2, 30.2))
    x, D = d + f, m
    if look == "posts":
        W.bracket(D, trim, [(0.03, head), (0.14, head), (0.2, head + 0.26), (0.28, head + 0.3), (0.28, head + 0.4), (0.0, head + 0.46)], s - x - 0.08, s + x + 0.08)
        return head + 0.46
    if look == "hood":
        W.bracket(D, trim, [(0.0, head + 0.12), (0.4, head + 0.12), (0.42, head + 0.24), (0.0, head + 0.34)], s - x - 0.14, s + x + 0.14)
        for t in (s - x - 0.02, s + x - 0.1):
            W.bracket(D, trim, [(0.03, head - 0.28), (0.09, head - 0.24), (0.33, head + 0.12)], t, t + 0.12)
        return head + 0.34
    if look == "arch":
        P = w.at
        m.face(trim, [P(s + a * x, head + b, 0.05) for a, b in ((1.0, 0.0), (0.7, 0.26), (0.0, 0.4), (-0.7, 0.26), (-1.0, 0.0))])
        return head + 0.4
    if lamp and look == "plain":
        a = s + d + f + 0.18
        if ctx.lit is not None:
            ctx.lit.wall("lit_warm", w.p(a - 0.05, 0.07), w.p(a + 0.05, 0.07), y + 1.78, y + 1.97, (16.4, 16.4, 30.2, 30.2))
    return head


def small_roof(m, w, s, y, wide, deep, cover, trim, gabled=False):
    """A little roof over a door, over head height, on two brackets."""
    P, a, b = w.at, s - wide / 2, s + wide / 2
    for t in (a + 0.06, b - 0.13):
        K.Wall(w.p(0.0), w.p(w.L)).bracket(m, trim, [(0.0, y - 0.62), (0.07, y - 0.62), (deep * 0.8, y - 0.08), (deep * 0.8, y)], t, t + 0.07)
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
    """Canvas over a shop window or a door: it slopes down to a valance, closed all round (nothing is seen through it from below)."""
    P, low, v = w.at, y - drop, 0.2
    m.face(mat, [P(s0, low, deep), P(s1, low, deep), P(s1, y, 0.0), P(s0, y, 0.0)])
    m.face(mat, [P(s0, low - v, deep), P(s1, low - v, deep), P(s1, low, deep), P(s0, low, deep)])
    m.face(mat, [P(s0, low - v, 0.0), P(s1, low - v, 0.0), P(s1, low - v, deep), P(s0, low - v, deep)])
    m.face(mat, [P(s0, low - v, 0.0), P(s0, low - v, deep), P(s0, low, deep), P(s0, y, 0.0)])
    m.face(mat, [P(s1, low - v, deep), P(s1, low - v, 0.0), P(s1, y, 0.0), P(s1, low, deep)])
    w.quad(m, "kit_cream", s0, s1, low - 0.05, low - 0.01, deep + 0.004)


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


def rail(m, e, y, style, mat, gap=None, h=0.88, back=False, close=None, posts=()):
    """A balustrade along the side e; gap: (from, to) left open for the steps; back: seen from the porch's other side too;
    close: the close tier, for the balusters between the few uprights that show from afar; posts: where a post of the
    porch stands: the rail ends at a newel beside the steps where there is none."""
    if back:                                                            # the same from behind: right to left
        rail(m, Side(e.p(e.L, -0.1), e.p(0.0, -0.1)), y, style, mat, gap and (e.L - gap[1], e.L - gap[0]), h, close=close, posts=[e.L - t for t in posts])
    spans = [(0.06, e.L - 0.06)] if not gap else [(0.06, gap[0]), (gap[1], e.L - 0.06)]
    for a, b in spans:
        if b - a < (0.7 if gap else 0.25):          # (beside the steps of a small porch there is none)
            continue
        e.box(m, mat, a, b, y + h - 0.07, y + h, -0.1, 0.0, "ft" if gap else "f")
        if gap:
            s = b if a < gap[0] else a
            if min((abs(t - s) for t in posts), default=9.0) > 0.16:
                e.box(m, mat, s - 0.06, s + 0.06, y, y + h + 0.09, -0.115, 0.015, "ftlr")
        if style == "solid":
            e.quad(m, mat, a, b, y + 0.05, y + h - 0.07, -0.02)
            continue
        if close:
            n, t = max(2, round((b - a) / (0.13 if style == "bars" else 0.16))), 0.017 if style == "bars" else 0.032
            for k in range(1, n):
                s = a + (b - a) * k / n
                e.quad(close, mat, s - t, s + t, y + 0.1, y + h - 0.07, -0.055)
        if style == "bars":
            e.quad(m, mat, a, b, y + 0.1, y + 0.16, -0.05)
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
