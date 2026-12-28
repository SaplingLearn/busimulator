"""The round-headed windows in the stone base of the two old hotels, both dormitories now (way/29557600, way/29863053).

The atlas paints them; near by its edge is a row of steps. Here every one gets a moulded stone architrave over that edge,
a mullion and a transom before the glass and a sill to stand on. Close tier only: from afar the painting does.
"""
from . import kit as K

G = None
PLAIN = {"hotel_base_bar_paint": (74, 70, 64)}
BUILDINGS = {"way/29557600", "way/29863053"}
SPRING, SILL, RADIUS, RISE = 26, 58, 22, 18         # as painted: rows from the top of the storey, columns from the middle of the bay


def finish(mesh, b, ctx, vols, top):
    m = mesh.close
    for f in K.painted(mesh, ctx):
        for s in f.storeys:
            if s.band != G.B_HOTEL_BASE or not s.nb:
                continue
            col, row = f.w.L / s.nb / G.TEX_W, (s.y1 - s.y0) / G.BAND_H
            kind, rgb = G.CLOSEUP.bare_walls.stuff(s.mat, s.band)
            stone = G.CLOSEUP.bare_walls.tone("trim_stone", rgb, 1.05)
            for r in s.windows:
                if r in s.hidden:
                    continue
                c, half = (r.u0 + r.u1) / 2, RADIUS * col
                y, low, rise = s.y1 - SPRING * row, s.y1 - SILL * row, RISE * row
                u0, u1, bar = c - half + .015, c + half - .015, "hotel_base_bar_paint"
                K.arch(m, f.w, u0, u1, y, "elliptic", stone, rise - .01, orders=[(.05, .035), (.11, .07)], legs=y - low, effort=1)
                f.w.box(m, bar, c - 2.3 * col, c + 2.3 * col, low, y + rise - .03, .004, .045, "flr")
                f.w.box(m, bar, u0, u1, y - .045, y + .045, .004, .035, "ftb")
                f.w.box(m, stone, u0 - .22, u1 + .22, low - .13, low + .01, 0, .13, "flrtb")
