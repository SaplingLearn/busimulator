"""A parked car as a cheap body, for decks and garages of buildings (tools/closeup/hojo.py).

What stands under lamps that burn all day has materials whose names begin with "deck_": src/building-surface.js gives those a
light of their own, for no daylight gets in there. A car outdoors is drawn in the plain paints of OUTDOOR instead. The lower
body is on the main mesh, so that it shows from afar (about 50 triangles in all).
"""
from . import kit as K

G = None  # the generator's namespace, set by closeup.load()

PLAIN = {
    "deck_concrete": (172, 169, 160), "deck_band": (112, 138, 132), "deck_band_up": (188, 160, 112), "deck_line": (222, 220, 210),
    "deck_lamp": (255, 250, 232), "deck_pipe": (148, 74, 62), "deck_conduit": (150, 152, 152), "deck_yellow": (232, 184, 44), "deck_black": (40, 40, 42),
    "deck_door": (124, 72, 54), "deck_drain": (48, 48, 50), "deck_stop": (196, 192, 180), "deck_sign": (58, 92, 138),
    "deck_car_0": (182, 184, 186), "deck_car_1": (66, 70, 76), "deck_car_2": (52, 78, 118), "deck_car_3": (142, 42, 38),
    "deck_car_4": (226, 226, 220), "deck_car_5": (92, 108, 88), "deck_car_dark": (30, 32, 36), "deck_car_rim": (150, 152, 154), "deck_car_red": (196, 40, 34),
}
OUTDOOR = {"deck_car_dark": "car_paint_dark", "deck_car_rim": "car_paint_rim", "deck_car_red": "car_paint_red", "deck_line": "car_paint_plate",
           **{f"deck_car_{k}": f"car_paint_{k}" for k in range(6)}}
PLAIN.update({v: PLAIN[k] for k, v in OUTDOOR.items()})


class _As:
    """A mesh that takes the names of `names` for others."""
    def __init__(self, mesh, names):
        self.mesh, self.names = mesh, names

    def face(self, mat, pts, uvs=None):
        self.mesh.face(self.names.get(mat, mat), pts, uvs)


def car(mesh, w, u, y, o0, long, mat, nose_in=True, low=True, names=None):
    """A parked car across the wall w, from o0 to o0 + long out of it. low: with its lower body; else what shows over a guard wall."""
    m, d, c = [_As(t, names) if names else t for t in (mesh, mesh.detail, mesh.close)]
    h, o1 = .86, o0 + long
    at = (lambda t: o0 + long * t) if nose_in else (lambda t: o1 - long * t)     # t: 0 the nose, 1 the tail
    a0, a1, r0, r1 = at(.27), at(.93), at(.45), at(.80)
    if a0 > a1:
        a0, a1, r0, r1 = a1, a0, r1, r0
    lo, hi, i = y + .80, y + 1.42, h - .17
    j = h - .04
    for q in ([(-j, lo, a1), (j, lo, a1), (i, hi, r1), (-i, hi, r1)], [(j, lo, a0), (-j, lo, a0), (-i, hi, r0), (i, hi, r0)],
              [(-j, lo, a0), (-j, lo, a1), (-i, hi, r1), (-i, hi, r0)], [(j, lo, a1), (j, lo, a0), (i, hi, r0), (i, hi, r1)]):
        w.face(d, "deck_car_dark", [(u + p[0], p[1], p[2]) for p in q])
    w.face(d, mat, [(u - i, hi, r1), (u + i, hi, r1), (u + i, hi, r0), (u - i, hi, r0)])
    if not low:
        return
    w.box(m, mat, u - h, u + h, y + .28, lo, o0, o1, "fklrt")
    w.box(c, "deck_car_dark", u - h + .08, u + h - .08, y, y + .28, o0 + .15, o1 - .15, "fklr")
    for t in (.19, .80):
        for s in (-1, 1):
            side = K.Wall(w.at(u + s * h, at(t) - .5 * s), w.at(u + s * h, at(t) + .5 * s))      # its normal looks away from the car
            K.disc(c, side, .5, y + .32, .012, .32, "deck_car_dark", 6)
            K.disc(c, side, .5, y + .32, .018, .17, "deck_car_rim", 5)
    tail, out = (o1 + .01, 1) if nose_in else (o0 - .01, -1)
    nose = o0 - .01 if nose_in else o1 + .01

    def plate(mat_, u0, u1, y0, y1, o, s):
        p = [(u0, y0, o), (u1, y0, o), (u1, y1, o), (u0, y1, o)]
        w.face(c, mat_, p if s > 0 else p[::-1])
    for s in (-1, 1):
        x = sorted((u + s * (h - .04), u + s * (h - .34)))
        plate("deck_car_red", x[0], x[1], y + .58, y + .72, tail, out)
        plate("deck_line", x[0], x[1], y + .54, y + .68, nose, -out)
    plate("deck_line", u - .16, u + .16, y + .42, y + .54, tail, out)
    for o, s in ((tail, out), (nose, -out)):
        plate("deck_car_dark", u - h + .06, u + h - .06, y + .29, y + .38, o, s)
