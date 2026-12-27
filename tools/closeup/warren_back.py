"""Warren Towers (relation/20512578) from behind: the podium's back in the alley, its two ends, and the short
sides of the towers. landmark_warren() in the generator calls podium(), tools/closeup/warren_works.py tower_end();
the shops on the avenue are tools/closeup/warren.py. While the works last most of the podium is behind their net.

The short sides follow photographs of August to December 2026: Tower A finished, Tower C as built. The garage's pierced concrete screens, the order of its openings on
Hinsdale Mall and the concrete at the foot of the alley wall were seen in published photographs; every size is
by eye. refs/survey/mall-warren-back-as-built.md, refs/survey/realism/warren.md.
"""
from . import kit as K

G = None

PLAIN = {
    "warren_aggregate_concrete": (176, 166, 148), "warren_alley_concrete": (168, 163, 152), "warren_void": (98, 95, 90),
    "warren_copper_frame": (166, 130, 110), "warren_strip_metal": (62, 68, 75), "warren_line_stone": (206, 184, 152),
    "warren_door_steel": (132, 137, 140), "warren_dock_metal": (150, 153, 154),
    "warren_screen_copper": (180, 128, 100), "warren_screen_rib": (150, 104, 80),      # the roof screens: copper-tan, close to the brick, in W26
}
COURSE = 3.2                        # m: height of one tile of the painted brick
BRIDGES = [(238.1, 84.1), (283.9, 91.5), (308.1, 95.5), (329.9, 99.1)]      # world x, z: doors of the alley wall (small bridges in the city's data)


def brick(mesh, w, u0, u1, y0, y1):
    """Tan brick of the painted atlas, its courses in line over the whole wall."""
    vb, vt = G.band_v(G.B_WARREN_2)
    k = int((y0 + 1) // COURSE)
    while k * COURSE - 1 < y1 - .001:
        a, b = max(y0, k * COURSE - 1), min(y1, (k + 1) * COURSE - 1)
        s, t = (a + 1) / COURSE - k, (b + 1) / COURSE - k
        mesh.wall("facade_0", w.at(u0), w.at(u1), a, b, (u0 / G.WARREN_BAY, u1 / G.WARREN_BAY, vb + (vt - vb) * s, vb + (vt - vb) * t))
        k += 1


def niche(mesh, w, u0, u1, y0, y1, deep, lining, back="warren_void"):
    w.box(mesh, lining, u0 - 1, u0, y0, y1, -deep, 0, "r")
    w.box(mesh, lining, u1, u1 + 1, y0, y1, -deep, 0, "l")
    w.box(mesh, lining, u0, u1, y1, y1 + 1, -deep, 0, "b")
    w.box(mesh, lining, u0, u1, y0 - 1, y0, -deep, 0, "t")
    w.rect(mesh, back, u0, u1, y0, y1, -deep)


def screen(mesh, w, u, y0, y1, panel=.5):
    """A pierced concrete screen of the garage: three upright slots crossed by short bars, on a panel of aggregate."""
    w.box(mesh, "warren_aggregate_concrete", u - .9, u + .9, y0 - panel, y1 + .12, 0, .1, "flrtb")
    for k in (-1, 0, 1):
        x = u + k * .57
        w.rect(mesh, "warren_void", x - .21, x + .21, y0, y1, .108)
        n = max(2, round((y1 - y0) / .4))
        for j in range(1, n):
            y = y0 + (y1 - y0) * j / n
            w.box(mesh.detail, "warren_aggregate_concrete", x - .21, x + .21, y - .04, y + .04, .1, .16, "ftb")
    for x in (-.86, -.285, .285, .86):
        w.box(mesh.detail, "warren_aggregate_concrete", u + x - .06, u + x + .06, y0, y1, .1, .17, "flr")


def windows(mesh, ctx, w, us, y0, wide=2.2, high=1.9):
    """The fourth level's windows: dark, two lights, in a thin concrete surround; on until the dining rooms close."""
    for u in us:
        r = K.Rect(u - wide / 2, u + wide / 2, y0, y0 + high)
        K.frame(mesh, w, "warren_trim", r.grow(.1), r, .16, returns="io")
        w.rect(mesh, "warren_glass", r.u0, r.u1, r.y0, r.y1, .04)
        K.frame(mesh.detail, w, "lmb_frame_dark", r, r.grow(-.05), .1, .04, returns="")
        w.rect(mesh.detail, "lmb_frame_dark", u - .03, u + .03, r.y0, r.y1, .09)
        K.glow(ctx, w, K.Rect(r.u0 + .06, r.u1 - .06, r.y0 + .06, r.y1 - .06), .06, "lit_warm", 16.6, 21.3)


def spread(u0, u1, step):
    n = max(1, int((u1 - u0) // step))
    p = (u1 - u0 - (n - 1) * step) / 2
    return [u0 + p + step * k for k in range(n)]


def podium(mesh, ctx, a, b, y_par):
    """One wall of the podium that is not the avenue's: the long one in the alley, or an end."""
    w = K.Wall(a, b)
    if w.L > 100:
        alley(mesh, ctx, w, y_par)
    elif w.n[0] > 0:
        hinsdale(mesh, ctx, w, y_par)
    else:
        west(mesh, ctx, w, y_par)


def alley(mesh, ctx, w, y_par):
    """u from the west: a concrete colonnade with the garage's dark behind it, screens over it, brick, windows."""
    ys, L, conc, d = G.WARREN_POD_YS, w.L, "warren_alley_concrete", mesh.detail
    sill, head, top, deep = 1.05, 4.15, 4.6, .45
    doors = [(x - w.a[0]) * w.eu[0] + (-z - w.a[1]) * w.eu[1] for x, z in BRIDGES]
    n = round(L / 6)
    s = L / n
    for k in range(n):
        u0, u1 = k * s + .3, (k + 1) * s - .3
        w.box(mesh, conc, k * s if k else 0, u0, sill, head, -deep, 0, "fr")
        w.box(mesh, conc, u1, (k + 1) * s, sill, head, -deep, 0, "fl")
        here = [u for u in doors if u0 < u < u1]
        if here:                                             # a wall with a steel door in the place of the opening
            w.rect(mesh, conc, u0, u1, sill, head, -.06)
            w.box(mesh, conc, u0, u1, head, head + 1, -.06, 0, "b")      # (or the sky shows through the step under the beam)
            K.door(mesh.close, w, min(max(here[0], u0 + .7), u1 - .7), 0, .95, 2.15, 1, "flush", "warren_door_steel", "kit_grey", handle="lever", metal="kit_steel", far=d)
            K.wall_pack(d, w, here[0], 2.75, effort=0)
            K.glow(ctx, w, K.Rect(here[0] - .13, here[0] + .13, 2.7, 2.83), .17, "lit_neutral", 16.2, 30.6)
        else:
            w.box(mesh, conc, u0, u1, sill - 1, sill, -deep, 0, "t")
            w.box(mesh, conc, u0, u1, head, head + 1, -deep, 0, "b")
            w.rect(mesh, "warren_void", u0, u1, sill, head, -deep)
            if k % 2:                                        # a tube lamp of the garage
                K.glow(ctx, w, K.Rect((u0 + u1) / 2 - .6, (u0 + u1) / 2 + .6, head - .42, head - .34), -deep + .02, "lit_cool", 15.0, 31.5)
    w.rect(mesh, conc, 0, L, -.3, sill)
    w.rect(mesh, conc, 0, L, head, top)
    w.box(d, "warren_trim", 0, L, top - .12, top, 0, .06, "ftb")
    brick(mesh, w, 0, L, top, y_par)
    for k in range(n):
        screen(mesh, w, (k + .5) * s, 5.5, 7.9, .35)
    windows(mesh, ctx, w, spread(1.0, L - 1.0, 4.2), ys[-2] + .85)
    x = 40.0                                                 # one fat white pipe up the wall, thin ones elsewhere
    K.lathe(mesh, K.Wall(w.a, w.b, tops=True), (x, 0, .3), [(.29, -.1), (.29, y_par + 1.2), (0, y_par + 1.2)], "kit_white", sides=8, back=True)
    for u in (19.5, 92.0, 131.0):
        K.downspout(d, w, u, y_par - .4, top + .1, effort=0)


def base(mesh, w, gaps):
    for p, q in w.spans(gaps):
        w.box(mesh, "warren_trim", p, q, -.3, .4, 0, .04, "ftlr")


def hinsdale(mesh, ctx, w, y_par):
    """u from the rear corner: the loading dock beside 111, the garage's exit, its entry, a shop window."""
    ys, L, d = G.WARREN_POD_YS, w.L, mesh.detail
    dock, exit_, entry = (.35, 3.85, 3.6), (5.5, 8.7, 2.7), (L - 10.4, L - 7.0, 2.6)
    holes = [dock, exit_, entry]
    us = sorted({0.0, L, *(v for h in holes for v in h[:2])})
    for u0, u1 in zip(us, us[1:]):
        y = next((h[2] for h in holes if h[0] <= u0 + .01 and u1 <= h[1] + .01), -.3)
        brick(mesh, w, u0, u1, y, y_par)
    base(mesh, w, [h[:2] for h in holes])
    for u0, u1, h in holes:
        niche(mesh, w, u0, u1, -.02, h, 1.2, "warren_alley_concrete")
        r = K.Rect(u0, u1, -.02, h)
        K.frame(d, w, "warren_dock_metal", r.grow(.12, .12, 0), r, .05, returns="o")
        K.glow(ctx, w, K.Rect((u0 + u1) / 2 - .6, (u0 + u1) / 2 + .6, h - .34, h - .26), -1.17, "lit_cool", 15.0, 31.5)
    b = w.out(-1.2)
    K.overhead_door(d, b, K.Rect(dock[0] + .1, dock[1] - .1, 0, dock[2]), mat="warren_dock_metal", trim_mat="kit_steel", slat=.2, hood=0, effort=0)
    for u0, u1, h in (exit_, entry):                         # a height bar, yellow and black, just inside
        for k in range(8):
            p = u0 + (u1 - u0) * k / 8
            w.box(d, "kit_yellow" if k % 2 else "kit_black", p, p + (u1 - u0) / 8, h - .32, h - .2, -.25, -.15, "fb")
    for u in (exit_[0] - .4, exit_[1] + .35):
        K.flood(d, w, u, 3.0, effort=0)
        K.glow(ctx, w, K.Rect(u - .12, u + .12, 2.92, 3.02), .27, "lit_neutral", 16.0, 30.6)
    for v in (5.0, 8.7, 12.4, 16.1, 24.3, 28.0, 31.7):       # metres from the avenue's corner
        u = L - v
        low = 3.7 if u < 9 or 24 < u < 29 else 3.4
        screen(mesh, w, u, low, 5.4, .1 if low > 3.5 else .5)
        screen(mesh, w, u, 6.25, 8.1, .3)
    r = K.Rect(L - 2.9, L - 1.5, .5, 3.5)
    K.frame(mesh, w, "warren_frame", r.grow(.08), r, .1, returns="io")
    w.rect(mesh, "warren_glass", r.u0, r.u1, r.y0, r.y1, .03)
    K.glow(ctx, w, K.Rect(r.u0 + .05, r.u1 - .05, r.y0 + .05, 2.6), .05, "lit_soft", 16.0, 23.0)
    windows(mesh, ctx, w, spread(1.6, 12.4, 2.6) + spread(L - 19.0, L - 2.0, 2.6), ys[-2] + .85)


def west(mesh, ctx, w, y_par):
    """The end on the west arm of the Mall: plain brick and the same screens. What its opening is: NOT RESOLVED, a steel door stands there."""
    ys, L = G.WARREN_POD_YS, w.L
    brick(mesh, w, 0, L, -.3, y_par)
    base(mesh, w, [(L * .6 - .6, L * .6 + .6)])
    for v in (5.0, 8.7, 12.4, 16.1, 24.3, 28.0, 31.7):
        screen(mesh, w, v, 3.4, 5.4)
        screen(mesh, w, v, 6.25, 8.1, .3)
    K.door(mesh.close, w, L * .6, 0, 1.0, 2.2, 1, "flush", "warren_door_steel", "kit_grey", handle="lever", metal="kit_steel", far=mesh.detail)
    K.wall_pack(mesh.detail, w, L * .6, 2.75, effort=0)
    K.glow(ctx, w, K.Rect(L * .6 - .13, L * .6 + .13, 2.7, 2.83), .17, "lit_neutral", 16.2, 30.6)
    windows(mesh, ctx, w, spread(2.0, 19.0, 2.6) + spread(L - 12.4, L - 1.6, 2.6), ys[-2] + .85)


GROUPS = (4, 3, 2, 2, 1, 1, 1, 1)   # storeys between the copper cross bars of the finished south end, from the top down


def tower_end(mesh, ctx, a, b, ys, key, look):
    """A short side of a tower: tan brick, one tall strip of glass in a metal frame up the middle, and toward the alley
    one small window a storey on each side of it. `look` (tools/closeup/warren_works.py) says finished or old, and
    whether this is the side over the avenue."""
    w, d = K.Wall(a, b), mesh.detail
    L, n, y0, y1 = w.L, len(ys) - 1, ys[0], ys[-1]
    old, avenue, edge = look["old"], look["avenue"], look["edge"]
    brick(mesh, w, 0, L, y0, y1)
    c, half, first = (.5 if avenue else .515) * L, 1.8 if avenue else 1.95, 1 if old and avenue else 0
    foot = ys[first]
    if old or not avenue:
        for i in range(1, n):
            for p, q in ((0, c - half - .25), (c + half + .25, L)):
                w.box(mesh, "warren_line_stone", p, q, ys[i] - (.035 if old else .07), ys[i] + (.035 if old else .07), 0, .05, "f")
    for p in (c - half - .25, c + half):
        w.box(mesh, edge, p, p + .25, foot, y1, 0, .2, "flr")
    w.rect(mesh, look["back"], c - half, c + half, foot, y1, .06)
    k, bars = n, [n]
    for g in (look["groups"] if avenue or old else GROUPS):
        k -= g
        if k >= first:
            bars.append(k)
    for i in bars:
        w.box(mesh, edge, c - half, c + half, ys[i] - (.1 if old else .16), ys[i] + (0 if i == n else .1 if old else .16), 0, .18, "ftb")
    rng = K.rng(key, "southend" if not avenue else "avenue")
    lights = 2 if old else 3
    for i in range(first, n):
        y = ys[i]
        g = K.Rect(c - half, c + half, y + (1.0 if old else .95), y + (2.65 if old else 2.6))
        w.rect(mesh, look["glass"], g.u0, g.u1, g.y0, g.y1, .08)
        if old:
            for y2 in (g.y0, g.y1):
                w.box(d, look["sash"], g.u0, g.u1, y2 - .035, y2 + .035, .06, .13, "ftb")
        for j in range(lights + 1):
            u = c - half + 2 * half * j / lights
            w.box(d, look["sash"], max(c - half, u - .05), min(c + half, u + .05), y + .16, y + 2.7, .06, .14, "flr")
        for j in range(lights):
            if rng.random() < .5:
                u = c - half + 2 * half * j / lights
                on = 16.4 + rng.random() * 2.2
                K.glow(ctx, w, K.Rect(u + .07, u + 2 * half / lights - .07, g.y0 + .05, g.y1 - .05), .1, "lit_soft", on, on + 5 + rng.random() * 3.5)
        for t in (() if avenue else (.28, .745)):
            r = K.Rect(t * L - .48, t * L + .48, y + .95, y + 2.3)
            K.frame(mesh, w, "warren_old_silver_frame" if old else "warren_strip_metal", r.grow(.07), r, .1, returns="o")
            w.rect(mesh, "warren_glass", r.u0, r.u1, r.y0, r.y1, .06)
            if rng.random() < .5:
                on = 16.4 + rng.random() * 2.5
                K.glow(ctx, w, K.Rect(r.u0 + .05, r.u1 - .05, r.y0 + .05, r.y1 - .05), .08, "lit_warm", on, on + 5 + rng.random() * 3.5)
