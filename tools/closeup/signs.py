"""Shop signs, lettering and street numbers of the modelled streets.

Two halves: a small kit (letters and digits as flat geometry, and the bodies they stand on) and place(), which
puts up the one table in signs_table.py: front, position, form, size, colours, words. closeup/__init__.py calls
place() after every other module has finished a building, so a sign stands in front of whatever is there.

What may be written (the owner's rule, CLAUDE.md): a sign keeps the real one's kind, proportions, place, main
colours and lighting, and says a word of the trade or an invented name. Never the real name, its logo, emblem,
mascot, slogan or letter style, and nothing of the university (check() below refuses its names).

Letters are ribbons and slanted strokes in the wall's own metres, about nine triangles each, in three faces drawn
for this game: "sans", "slab" (the sans with feet) and "script" (joined small letters). They go on the detail
tier, so they read from across the street; their edges, frames, brackets and lamps are on the close tier; boards
over head height are on the main mesh, a plain coloured shape for far off. No texture, no atlas band.

Materials are vertex colours by name: sg_<hex> plain, sg_lit_<hex> shines after dark in its own colour until the
shops close (surface kind `signlit`), sg_awning_<hex> cloth with lamps under it, sg_neon_<hex> a glass tube.
"""
import math
import re

from . import kit as K
from .signs_table import NUMBERS, SIGNS

G = None  # the generator's namespace, set by closeup.load()


# ---- letters ----------------------------------------------------------------------------------
# A glyph is (width, strokes) in a box 1 high. A stroke is a list of points of its middle line, 0..1 each way
# between the outer edges (closed when it ends where it began), or ("d", x0, y0, x1, y1), a slanted stroke whose
# ends are cut level.

def _d(*p):
    return ("d", *p)


_O = [(.3, 0), (.7, 0), (1, .2), (1, .8), (.7, 1), (.3, 1), (0, .8), (0, .2), (.3, 0)]
_P = [(0, 0), (0, 1), (.7, 1), (1, .86), (1, .6), (.7, .46), (0, .46)]
SANS = {
    "A": (.74, [_d(0, 0, .5, 1), _d(1, 0, .5, 1), [(.2, .28), (.8, .28)]]),
    "B": (.64, [[(0, .52), (0, 0), (.7, 0), (1, .14), (1, .38), (.74, .52), (0, .52)], [(0, .52), (0, 1), (.66, 1), (.94, .87), (.94, .65), (.74, .52)]]),
    "C": (.66, [[(1, .72), (1, .8), (.7, 1), (.3, 1), (0, .8), (0, .2), (.3, 0), (.7, 0), (1, .2), (1, .28)]]),
    "D": (.68, [[(0, 0), (.62, 0), (1, .24), (1, .76), (.62, 1), (0, 1), (0, 0)]]),
    "E": (.55, [[(1, 0), (0, 0), (0, 1), (1, 1)], [(0, .51), (.88, .51)]]),
    "F": (.54, [[(0, 0), (0, 1), (1, 1)], [(0, .49), (.86, .49)]]),
    "G": (.68, [[(1, .74), (1, .8), (.7, 1), (.3, 1), (0, .8), (0, .2), (.3, 0), (.7, 0), (1, .2), (1, .45), (.55, .45)]]),
    "H": (.68, [[(0, 0), (0, 1)], [(1, 0), (1, 1)], [(0, .51), (1, .51)]]),
    "I": (.0, [[(.5, 0), (.5, 1)]]),
    "J": (.54, [[(1, 1), (1, .2), (.7, 0), (.3, 0), (0, .2), (0, .3)]]),
    "K": (.68, [[(0, 0), (0, 1)], _d(.1, .36, 1, 1), _d(.36, .54, 1, 0)]),
    "L": (.52, [[(0, 1), (0, 0), (1, 0)]]),
    "M": (.84, [[(0, 0), (0, 1)], [(1, 0), (1, 1)], _d(0, 1, .5, .22), _d(1, 1, .5, .22)]),
    "N": (.7, [[(0, 0), (0, 1)], [(1, 0), (1, 1)], _d(0, 1, 1, 0)]),
    "O": (.72, [_O]),
    "P": (.62, [_P]),
    "Q": (.72, [_O, _d(.56, .3, 1, -.06)]),
    "R": (.65, [_P, _d(.46, .46, 1, 0)]),
    "S": (.62, [[(.96, .74), (.96, .82), (.7, 1), (.28, 1), (.02, .85), (.02, .66), (.28, .54), (.74, .46), (1, .34), (1, .16), (.72, 0), (.28, 0), (0, .18), (0, .26)]]),
    "T": (.62, [[(0, 1), (1, 1)], [(.5, 0), (.5, 1)]]),
    "U": (.68, [[(0, 1), (0, .2), (.3, 0), (.7, 0), (1, .2), (1, 1)]]),
    "V": (.72, [_d(0, 1, .5, 0), _d(1, 1, .5, 0)]),
    "W": (1.04, [_d(0, 1, .25, 0), _d(.5, 1, .25, 0), _d(.5, 1, .75, 0), _d(1, 1, .75, 0)]),
    "X": (.7, [_d(0, 0, 1, 1), _d(0, 1, 1, 0)]),
    "Y": (.7, [_d(0, 1, .5, .4), _d(1, 1, .5, .4), [(.5, 0), (.5, .46)]]),
    "Z": (.62, [[(0, 1), (1, 1)], [(0, 0), (1, 0)], _d(0, 0, 1, 1)]),
    "&": (.76, [[(1, 0), (.16, .7), (.16, .87), (.36, 1), (.54, 1), (.7, .87), (.7, .74), (0, .34), (0, .14), (.22, 0), (.56, 0), (1, .42)]]),
    "-": (.4, [[(0, .48), (1, .48)]]),
    ".": (.0, [[(.5, 0), (.5, .06)]]),
    "0": (.6, [_O]),
    "1": (.3, [[(1, 0), (1, 1), (0, .8)]]),
    "2": (.6, [[(1, 0), (0, 0), (0, .06), (.95, .6), (.95, .82), (.7, 1), (.28, 1), (0, .82), (0, .74)]]),
    "3": (.6, [[(0, .26), (0, .18), (.28, 0), (.72, 0), (1, .17), (1, .39), (.74, .53), (.96, .66), (.96, .85), (.7, 1), (.28, 1), (.02, .84), (.02, .76)], [(.36, .53), (.74, .53)]]),
    "4": (.64, [[(.76, 0), (.76, 1)], [(0, .26), (1, .26)], _d(.05, .26, .68, 1)]),
    "5": (.6, [[(0, .26), (0, .18), (.28, 0), (.72, 0), (1, .19), (1, .42), (.74, .6), (.06, .6), (.06, 1), (.94, 1)]]),
    "6": (.6, [[(0, .4), (.28, .58), (.74, .58), (1, .42), (1, .18), (.72, 0), (.28, 0), (0, .18), (0, .72), (.3, 1), (.7, 1), (.96, .86)]]),
    "7": (.58, [[(0, 1), (1, 1)], _d(.3, 0, 1, 1)]),
    "8": (.6, [[(.26, .53), (0, .38), (0, .16), (.28, 0), (.72, 0), (1, .16), (1, .38), (.74, .53), (.26, .53)], [(.26, .53), (.05, .66), (.05, .86), (.28, 1), (.72, 1), (.95, .86), (.95, .66), (.74, .53)]]),
    "9": (.6, [[(1, .6), (.72, .42), (.26, .42), (0, .58), (0, .82), (.28, 1), (.72, 1), (1, .82), (1, .28), (.7, 0), (.3, 0), (.04, .14)]]),
}
# small joined letters: points in heights of a capital, x from the left end of the letter, already the middle
# line; every letter leaves at (width, .1), where the next one begins
_x = .56
SCRIPT = {
    "a": (.52, [[(.4, .44), (.26, _x), (.1, .46), (.03, .24), (.1, .04), (.22, 0), (.34, .12), (.4, .3)], [(.42, _x), (.4, .16), (.46, .02), (.52, .1)]]),
    "b": (.48, [[(0, .1), (.14, .5), (.2, .9), (.14, 1), (.07, .9), (.07, .1), (.16, 0), (.3, .04), (.37, .24), (.32, .46), (.2, .5)], [(.33, .42), (.48, .4)]]),
    "c": (.42, [[(.34, .44), (.24, _x), (.1, .48), (.03, .26), (.1, .05), (.24, 0), (.42, .1)]]),
    "d": (.54, [[(.4, .44), (.26, _x), (.1, .46), (.03, .24), (.1, .04), (.22, 0), (.34, .12), (.4, .3)], [(.43, 1), (.41, .16), (.47, .02), (.54, .1)]]),
    "e": (.42, [[(0, .1), (.2, .24), (.32, .42), (.24, _x), (.12, .5), (.04, .28), (.1, .06), (.22, 0), (.42, .1)]]),
    "f": (.36, [[(0, .1), (.14, .4), (.24, .88), (.2, 1), (.12, .92), (.08, .3), (.06, -.22), (.12, -.3), (.18, -.2), (.16, .06), (.36, .1)]]),
    "g": (.5, [[(.4, .44), (.26, _x), (.1, .46), (.03, .24), (.1, .04), (.22, 0), (.34, .12), (.4, .3)], [(.42, _x), (.38, -.18), (.26, -.32), (.14, -.24), (.24, -.06), (.5, .1)]]),
    "h": (.54, [[(0, .1), (.14, .5), (.2, .9), (.14, 1), (.07, .9), (.05, 0)], [(.06, .3), (.2, .54), (.34, .5), (.38, .34), (.38, .1), (.44, 0), (.54, .1)]]),
    "i": (.26, [[(0, .1), (.12, _x)], [(.12, _x), (.11, .14), (.17, 0), (.26, .1)], [(.13, .74), (.14, .82)]]),
    "j": (.28, [[(0, .1), (.14, _x)], [(.14, _x), (.1, -.18), (0, -.3), (-.1, -.22), (.02, -.04), (.28, .1)], [(.15, .74), (.16, .82)]]),
    "k": (.5, [[(0, .1), (.14, .5), (.2, .9), (.14, 1), (.07, .9), (.05, 0)], [(.06, .24), (.26, .54), (.34, .44), (.24, .3), (.1, .27)], [(.18, .28), (.34, 0), (.5, .1)]]),
    "l": (.26, [[(0, .1), (.14, .5), (.2, .9), (.14, 1), (.07, .9), (.07, .12), (.14, 0), (.26, .1)]]),
    "m": (.78, [[(.04, _x), (.05, 0)], [(.05, .3), (.18, .54), (.3, .5), (.33, .34), (.33, 0)], [(.33, .3), (.46, .54), (.58, .5), (.62, .34), (.62, .1), (.68, 0), (.78, .1)]]),
    "n": (.52, [[(.04, _x), (.05, 0)], [(.05, .3), (.18, .54), (.32, .5), (.36, .34), (.36, .1), (.42, 0), (.52, .1)]]),
    "o": (.46, [[(.24, _x), (.1, .48), (.03, .26), (.1, .05), (.2, 0), (.32, .08), (.37, .3), (.32, .5), (.24, _x)], [(.33, .46), (.46, .42)]]),
    "p": (.48, [[(.05, _x), (.05, -.32)], [(.06, .3), (.2, .55), (.34, .48), (.37, .26), (.3, .04), (.18, 0), (.07, .08)], [(.3, .04), (.48, .1)]]),
    "r": (.4, [[(0, .1), (.1, .6), (.14, .5), (.27, .52), (.26, .14), (.32, 0), (.4, .1)]]),
    "s": (.36, [[(0, .1), (.17, .6), (.2, .44), (.28, .2), (.2, .01), (.07, .06)], [(.24, .05), (.36, .1)]]),
    "t": (.32, [[(.12, .86), (.1, .14), (.17, 0), (.32, .1)], [(0, .56), (.26, .58)]]),
    "u": (.52, [[(.04, _x), (.04, .14), (.12, 0), (.26, .06), (.37, .3)], [(.38, _x), (.38, .14), (.44, 0), (.52, .1)]]),
    "v": (.44, [[(.03, _x), (.16, 0), (.34, .42), (.32, .54)], [(.33, .44), (.44, .42)]]),
    "w": (.64, [[(.03, _x), (.12, 0), (.28, .44), (.36, 0), (.52, .42), (.5, .54)], [(.51, .44), (.64, .42)]]),
    "x": (.44, [[(.04, .5), (.12, .54), (.3, .02), (.44, .1)], [(.34, .54), (.04, .02)]]),
    "y": (.5, [[(.04, _x), (.04, .2), (.12, .04), (.26, .1), (.37, .3)], [(.38, _x), (.34, -.18), (.22, -.32), (.1, -.24), (.2, -.06), (.5, .1)]]),
    "z": (.44, [[(.04, .54), (.34, .54), (.04, .02), (.3, .02), (.44, .1)]]),
}
FACES = {"sans": (.17, .15), "light": (.1, .2), "wide": (.15, .34), "slab": (.16, .24), "script": (.075, 0.0)}      # stroke and gap between letters, of the height
SPACE = .36


def _look(face, ch):
    if face == "script":
        return SCRIPT.get(ch) or SANS.get(ch.upper(), SANS["-"])
    if ch not in SANS:
        raise ValueError(f"signs: no letter {ch!r}")
    return SANS[ch]


def width(text, face="sans"):
    """How long a word is, in heights of its capitals."""
    s, gap = FACES[face]
    return sum(SPACE if c == " " else _look(face, c)[0] + gap + (s if face != "script" and _look(face, c)[0] < .01 else 0) for c in text) - gap


def _ribbon(m, w, pts, t, mat, o, sides=None, deep=0.0):
    """A stroke of half width t along points (u, y); sides: the mesh and colour for its edges, back to o - deep."""
    closed = math.dist(pts[0], pts[-1]) < 1e-6
    p = pts[:-1] if closed else pts
    K.trim(m, w, p, [(-t, o), (t, o)], mat, closed=closed, ends=False)
    if sides:
        K.trim(sides[0], w, p, [(-t, o - deep), (-t, o)], sides[1], closed=closed, ends=False)
        K.trim(sides[0], w, p, [(t, o), (t, o - deep)], sides[1], closed=closed, ends=False)


def letters(m, w, uc, y, text, h, mat, o, face="sans", sides=None, deep=0.05, slant=0.0, turn=0.0):
    """A line of words centred on (uc, y) of the Wall w, capitals h high, o out of it. sides=(mesh, colour): the
    letters are `deep` thick and show their edges there. turn: degrees the whole line climbs. Returns its width."""
    s, gap = FACES[face]
    script = face == "script"
    slant = slant or (.22 if script else 0.0)
    W = width(text, face) * h
    cs, sn = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    t, x = s * h / 2, -W / 2

    def at(px, py):
        px += slant * (py - h / 2)
        return uc + px * cs - (py - h / 2) * sn, y + px * sn + (py - h / 2) * cs
    for ch in text:
        if ch == " ":
            x += SPACE * h
            continue
        wide, strokes = _look(face, ch)
        own = script and ch in SCRIPT
        gw = (wide if wide > .01 else s) * h
        for st in strokes:
            if st[0] == "d":
                _, ax, ay, bx, by = st
                if ay > by:
                    ax, ay, bx, by = bx, by, ax, ay
                run, up = (bx - ax) * (gw - 2 * t), (by - ay) * h
                hw = t * math.hypot(run, up) / up                      # half the stroke, measured level
                X = lambda px: x + hw + px * (gw - 2 * hw)
                q = [(X(ax) - hw, ay * h), (X(ax) + hw, ay * h), (X(bx) + hw, by * h), (X(bx) - hw, by * h)]
                q = [at(*p) for p in q]
                w.shape(m, mat, q, o)
                if sides:
                    for i in (1, 3):
                        (ua, ya), (ub, yb) = q[i], q[(i + 1) % 4]
                        w.face(sides[0], sides[1], [(ua, ya, o), (ua, ya, o - deep), (ub, yb, o - deep), (ub, yb, o)])
                ends = [(X(ax), 0.0)] * (ay == 0) + [(X(bx), 1.0)] * (by == 1)
            else:
                if own:
                    raw = [(x + px * h, py * h) for px, py in st]
                    ends = []
                else:
                    raw = [(x + t + px * (gw - 2 * t), t + py * (h - 2 * t)) for px, py in st]
                    ends = []
                    for (px, py), (qx, qy), (rx, ry) in ((raw[0], raw[1], st[0]), (raw[-1], raw[-2], st[-1])):
                        if abs(px - qx) < 1e-6 and ry in (0, 1) and st[0] != st[-1]:           # an upright's end stands on the line
                            ends.append((px, ry))
                    # the ends of a level or upright stroke run out to the edge of the letter
                    for i, j in ((0, 1), (-1, -2)):
                        if st[0] == st[-1]:
                            break
                        (px, py), (qx, qy) = raw[i], raw[j]
                        if abs(px - qx) < 1e-6 and st[i][1] in (0, 1):
                            raw[i] = (px, py + math.copysign(t, py - qy))
                        elif abs(py - qy) < 1e-6 and st[i][0] in (0, 1) and len(st) < 9:
                            raw[i] = (px + math.copysign(t, px - qx), py)
                _ribbon(m, w, [at(*p) for p in raw], t, mat, o, sides, deep)
            if face == "slab":
                for px, end in ends:
                    y0 = 0.0 if end == 0 else h - s * h * .62
                    half = t * 2.1
                    q = [at(px - half, y0), at(px + half, y0), at(px + half, y0 + s * h * .62), at(px - half, y0 + s * h * .62)]
                    w.shape(m, mat, q, o)
        x += gw + gap * h
    return W


def fitted(text, h, room, face="sans"):
    """The height of the capitals: h, or less where the word would be longer than `room`."""
    return min(h, room / max(width(text, face), .1))


# ---- colours ------------------------------------------------------------------------------------

def paint(hexa, kind=""):
    """The plain material of a colour "#rrggbb": kind "", "lit", "awning" or "neon"."""
    c = hexa.lstrip("#").lower()
    return G.plain_material(f"sg_{kind + '_' if kind else ''}{c}", tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)))


def shade(hexa, k):
    c = hexa.lstrip("#")
    return "#" + "".join(f"{min(255, max(0, round(int(c[i:i + 2], 16) * k))):02x}" for i in (0, 2, 4))


# ---- bodies ---------------------------------------------------------------------------------------

def _disc(w, u, y, r, n=16, bumps=0):
    if bumps:                                                   # a cloud's edge
        return [(u + r[0] * (1 + .07 * math.sin(k * math.pi * bumps * 2 / n)) * math.cos(2 * math.pi * k / n),
                 y + r[1] * (1 + .1 * math.sin(k * math.pi * bumps * 2 / n)) * math.sin(2 * math.pi * k / n)) for k in range(n)]
    return [(u + r[0] * math.cos(2 * math.pi * (k + .5) / n), y + r[1] * math.sin(2 * math.pi * (k + .5) / n)) for k in range(n)]


class Spot:
    """Where one sign goes: the Wall w through the front's face, u its middle, back and front the depth of what
    stands there; far and near the meshes for its body and for its small parts."""
    def __init__(self, mesh, ctx, w, u, front, row):
        self.mesh, self.ctx, self.w, self.u, self.front, self.row = mesh, ctx, w, u, front, row
        self.det, self.close = mesh.detail, mesh.close
        self.big = mesh if row["y"] - row["h"] / 2 > 2.75 and row["w"] * row["h"] > 1.2 else mesh.detail

    def ink(self, colour=None):
        r = self.row
        return paint(colour or r["ink"], "lit" if r["night"] in ("letters", "lamps") or (r["night"] == "box" and _lum(colour or r["ink"]) > .2) else "")

    def board(self, colour=None):
        return paint(colour or self.row["board"], "lit" if self.row["night"] == "box" else "")


def _lum(hexa):
    c = hexa.lstrip("#")
    r, g, b = (int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return .3 * r + .6 * g + .1 * b


def _ink(text):
    """How far joined letters reach under and over the line, in heights of a capital."""
    ys = [y for c in text if c in SCRIPT for st in SCRIPT[c][1] for _, y in st]
    return (min(ys) - .04, max(ys) + .04) if ys else (0.0, 1.0)


def pictogram(m, w, kind, u, y, k, paints, o):
    """A small picture of what is sold, 2k high, flat: cup, bag, bun, leg (a drumstick). paints: its colours."""
    c, c2 = paints[0], paints[-1]
    if kind == "cup":                                                           # cup, lid, a dot on the cup
        w.shape(m, c, [(u - k * .42, y - k * .9), (u + k * .42, y - k * .9), (u + k * .62, y + k * .5), (u - k * .62, y + k * .5)], o)
        w.shape(m, c, [(u - k * .74, y + k * .58), (u + k * .74, y + k * .58), (u + k * .56, y + k * .9), (u - k * .56, y + k * .9)], o)
        w.shape(m, c2, _disc(w, u, y - k * .16, (k * .24, k * .24), 8), o + .008)
    elif kind == "bag":
        w.shape(m, c, [(u - k * .72, y - k * .9), (u + k * .72, y - k * .9), (u + k * .6, y + k * .35), (u - k * .6, y + k * .35)], o)
        K.trim(m, w, [(u - k * .3, y + k * .3), (u - k * .3, y + k * .7), (u - k * .12, y + k * .9), (u + k * .12, y + k * .9), (u + k * .3, y + k * .7), (u + k * .3, y + k * .3)], [(-k * .07, o), (k * .07, o)], c, ends=False)
    elif kind == "bun":                                                         # bread, salad, meat, bread
        w.shape(m, c, [(u - k, y + k * .22), (u + k, y + k * .22), (u + k * .8, y + k * .66), (u + k * .3, y + k * .9), (u - k * .3, y + k * .9), (u - k * .8, y + k * .66)], o)
        w.rect(m, paints[1], u - k * 1.08, u + k * 1.08, y + k * .02, y + k * .18, o)
        w.rect(m, c2, u - k * .98, u + k * .98, y - k * .3, y - k * .02, o)
        w.shape(m, c, [(u - k * .85, y - k * .74), (u + k * .85, y - k * .74), (u + k, y - k * .36), (u - k, y - k * .36)], o)
    elif kind == "leg":
        K.trim(m, w, [(u - k * .1, y - k * .1), (u + k * .62, y - k * .62)], [(-k * .12, o), (k * .12, o)], c, ends=False)
        for a, b in ((.62, -.78), (.78, -.6)):
            w.shape(m, c, _disc(w, u + k * a, y + k * b, (k * .17, k * .17), 7), o)
        w.shape(m, c2, _disc(w, u - k * .24, y + k * .24, (k * .6, k * .56), 12), o + .008)


def words(s, w, u, y, room, high, o, thick=True, m=None):
    """The words of a sign inside room x high, one line or several ("/" between them), the small ones under."""
    r = s.row
    lines = [t for t in r["text"].split("/") if t]
    if not lines:
        return
    face = r.get("face", "sans")
    tall = r.get("letter", .58 if len(lines) == 1 else .78 / len(lines)) * high
    sub = r.get("sub")
    if sub:
        tall *= .74
    lo, hi = _ink("".join(lines)) if face == "script" else (0.0, 1.0)
    tall = min([fitted(t.replace("+", " "), tall, room, face) for t in lines] + [high * .84 / (hi - lo) if face == "script" else tall])
    step = tall * 1.32
    top = y + step * (len(lines) - 1) / 2 + (tall * .32 if sub else 0) - tall * ((lo + hi) / 2 - .5)
    for k, t in enumerate(lines):
        colour = r["ink2"] if k == 1 and r.get("ink2") else r["ink"]
        side = (s.close, paint(shade(colour, .55))) if thick and tall > .22 else None
        if r.get("ink2") and "+" in t:                                           # two words side by side in two colours
            a, b = t.split("+")
            wa, wb, gap = width(a, face) * tall, width(b, face) * tall, tall * .5
            k2 = min(1.0, room / (wa + wb + gap))
            wa, wb, gap, th = wa * k2, wb * k2, gap * k2, tall * k2
            letters(m or s.det, w, u - (wb + gap) / 2, top, a, th, s.ink(r["ink"]), o, face, side, slant=r.get("slant", 0.0), turn=r.get("turn", 0.0))
            letters(m or s.det, w, u + (wa + gap) / 2, top, b, th, s.ink(r["ink2"]), o, face, side, slant=r.get("slant", 0.0), turn=r.get("turn", 0.0))
        else:
            letters(m or s.det, w, u, top - step * k, t, tall, s.ink(colour), o, face, side, slant=r.get("slant", 0.0), turn=r.get("turn", 0.0))
    if sub:
        t, colour = sub if isinstance(sub, tuple) else (sub, r.get("accent") or r["ink"])
        h2 = fitted(t, tall * .46, room, "light" if face == "script" else "sans")
        letters(s.close if h2 < .1 else s.det, w, u, top - step * (len(lines) - 1) - tall * .5 - h2 * .95, t, h2, s.ink(colour), o)


def stripes(s, w, u0, u1, y0, y1, o):
    """The stripes of colour along the foot of a board."""
    r = s.row
    cs = r.get("stripes") or ()
    tall = .07 * (y1 - y0) + .015
    for k, c in enumerate(cs):
        w.rect(s.det, paint(c, "lit" if r["night"] == "box" else ""), u0, u1, y0 + .04 + tall * k, y0 + .04 + tall * (k + 1), o)
    return len(cs) * tall + (.03 if cs else 0)


def goosenecks(s, w, u, y, half):
    n = max(2, round(half / 1.0))
    for k in range(n):
        x = u - half + 2 * half * (k + .5) / n
        K.gooseneck(s.close, w, x, y, reach=.55, drop=.04, mat=paint(s.row.get("lamp", "#26262a")), effort=1)
        K.glow(s.ctx, w, K.Rect(x - .08, x + .08, y - .16, y - .12), o=.55, on=16.3, off=26.0)


def band(s, deep=.1):
    """A flat board along the front, framed, its letters standing a little off it."""
    r, w = s.row, s.w
    half, o = r["w"] / 2, s.front + deep
    y0, y1 = r["y"] - r["h"] / 2, r["y"] + r["h"] / 2
    w.box(s.big, s.board(), s.u - half, s.u + half, y0, y1, s.front - .3, o, "flrb" + ("t" if y1 < K.TOP else ""))
    rim = paint(r.get("rim") or shade(r["board"], .6 if _lum(r["board"]) > .25 else 1.7))
    a = K.Rect(s.u - half - .02, s.u + half + .02, y0 - .02, y1 + .02)
    K.frame(s.close, w, rim, a, a.grow(-.055), o + .022, o, returns="i")
    w.box(s.close, rim, a.u0, a.u1, a.y0, a.y1, o - .05, o + .022, "lrb")
    up = stripes(s, w, s.u - half + .04, s.u + half - .04, y0, y1, o + .02)
    if r.get("panels"):                                                         # a joint between the panels
        for k in range(1, r["panels"]):
            x = s.u - half + 2 * half * k / r["panels"]
            w.rect(s.det, rim, x - .02, x + .02, y0, y1, o + .015)
    words(s, w, s.u, r["y"] + up / 2, 2 * half * .88, r["h"] - up, o + .045)
    if r.get("mark"):                                                           # a plain square or dot of colour after the word
        c, kind = r["mark"]
        q, x = r["h"] * .2, s.u + half - r["h"] * .5
        if kind == "square":
            w.rect(s.det, s.ink(c), x - q, x + q, r["y"] - q, r["y"] + q, o + .04)
        else:
            w.shape(s.det, s.ink(c), _disc(w, x, r["y"], (q, q), 10), o + .04)
    if r["night"] == "lamps":
        goosenecks(s, w.out(max(0.0, s.front)), s.u, y1 + .18, half)


def box(s):
    """A deep box with lamps in it and a face that shines."""
    band(s, .24)


def rail(s):
    """Letters standing clear of the wall on two bars, or with bars=False straight on it."""
    r, w = s.row, s.w
    half, o = r["w"] / 2, s.front + .16
    y0, y1 = r["y"] - r["h"] / 2, r["y"] + r["h"] / 2
    if r.get("board"):                                                          # a coloured board behind the letters
        w.box(s.big, paint(r["board"]), s.u - half, s.u + half, y0 - .1, y1 + .1, s.front - .05, s.front + .05, "flrbtk" if r.get("posts") else "flrb")
    if r.get("bars", True):
        bar = paint("#54565a")
        for k in (.3, .7):
            y = y0 + r["h"] * k
            w.box(s.close, bar, s.u - half * .98, s.u + half * .98, y - .018, y + .018, s.front + .05, s.front + .085, "ftb")
        for k in range(4):
            x = s.u - half * .9 + half * 1.8 * k / 3
            w.box(s.close, bar, x - .02, x + .02, y0 + r["h"] * .26, y0 + r["h"] * .74, s.front - .02, s.front + .06, "flr")
    if r.get("posts"):                                                          # a frame of posts down to the roof or the pavement
        for k in range(max(3, round(half))):
            x = s.u - half * .96 + half * 1.92 * k / (max(3, round(half)) - 1)
            w.box(s.det, paint("#3a3b3e"), x - .035, x + .035, r["posts"], y1 + .1, s.front - .12, s.front - .05, "flrk")
    words(s, w, s.u, r["y"], 2 * half, r["h"] / r.get("letter", .58), o)
    if r.get("leaf"):
        c = paint(r["leaf"], "lit")
        x, y = s.u + half * .5, y1 + .22
        w.shape(s.det, c, [(x - .5, y - .16), (x, y - .1), (x + .55, y + .3), (x - .05, y + .2)], o)


def wall(s):
    """Letters fixed straight on the wall."""
    s.row["bars"] = False
    s.front -= .08
    rail(s)


def glass(s):
    """Letters stuck on the pane: near by only."""
    r = s.row
    words(s, s.w, s.u, r["y"], r["w"], r["h"] / r.get("letter", .58), s.front + .02, thick=False)


def sheet(s):
    """A board painted flat on the wall or hung behind glass: a poster, a plate, a painted square."""
    r, w = s.row, s.w
    half, o = r["w"] / 2, s.front + .035
    y0, y1 = r["y"] - r["h"] / 2, r["y"] + r["h"] / 2
    if r.get("ends") == "round":
        q = r["h"] / 2
        pts = [(s.u + half - q + q * math.cos(a), r["y"] + q * math.sin(a)) for a in [math.pi * (k / 6 - .5) for k in range(7)]]
        pts += [(s.u - half + q + q * math.cos(a), r["y"] + q * math.sin(a)) for a in [math.pi * (k / 6 + .5) for k in range(7)]]
        w.slab(s.det, paint(r.get("rim") or shade(r["board"], 1.5)), [(s.u + (a - s.u) * 1.03, r["y"] + (b - r["y"]) * 1.12) for a, b in pts], s.front - .02, o - .01)
        w.shape(s.det, s.board(), pts, o)
    else:
        w.box(s.det, s.board(), s.u - half, s.u + half, y0, y1, s.front - .05, o, "flr" + ("t" if y1 < K.TOP else "") + ("b" if y0 > K.LOW else ""))
        if r.get("rim"):
            a = K.Rect(s.u - half, s.u + half, y0, y1)
            K.frame(s.close, w, paint(r["rim"]), a, a.grow(-.03), o + .012, o)
    up = stripes(s, w, s.u - half + .03, s.u + half - .03, y0, y1, o + .012)
    if r.get("climb"):                                                          # a banner: the words run up it
        t = r["text"]
        letters(s.det, w, s.u, r["y"], t, fitted(t, r["w"] * .5, r["h"] * .86), s.ink(), o + .025, turn=90)
    else:
        words(s, w, s.u, r["y"] + up / 2, 2 * half * .88, r["h"] - up, o + .025, thick=False)
    if r["night"] == "lamps":
        goosenecks(s, w.out(max(0.0, s.front)), s.u, y1 + .2, half)


def cloth(s):
    """An awning with its words on the slope, or with on="valance" along its front edge. stripes: its cloth in
    turns of these colours."""
    r, w0 = s.row, s.w.out(s.front)
    half, proj, drop = r["w"] / 2, r.get("proj", .9), r.get("drop", r["h"])
    val = r.get("valance", .24)
    top = r["y"] + r["h"] / 2
    cs = r.get("cloth") or (r["board"],)
    n = max(1, round(2 * half / .5)) if len(cs) > 1 else 1
    for k in range(n):
        a, b = s.u - half + 2 * half * k / n, s.u - half + 2 * half * (k + 1) / n
        K.awning(s.big, w0, a, b, top, proj=proj, drop=drop, valance=val, mat=paint(cs[k % len(cs)], "awning"), effort=0, sides=n == 1)
    if n > 1:
        for sd, u in ((-1, s.u - half), (1, s.u + half)):
            q = [(u, top - drop, .02), (u, top - drop, proj), (u, top, .02)]
            for f in (q, q[::-1]):
                w0.face(s.big, paint(cs[0], "awning"), f)
    iron = "kit_steel"
    yf = top - drop
    for u in (s.u - half + .04, s.u + half - .04):
        K.tube(s.close, w0, [(u, yf - .03, .03), (u, yf - .02, proj - .03)], K.round_section(.014, 4), iron, caps=False)
    K.tube(s.close, w0, [(s.u - half + .02, yf, proj + .01), (s.u + half - .02, yf, proj + .01)], K.round_section(.016, 4), iron)
    r = dict(r, night="off")
    s.row = r
    ink = r["ink"]
    face = r.get("face", "sans")
    if r.get("on") == "valance":
        h = fitted(r["text"], val * .66, 2 * half * .9, face)
        if n > 1:                                                               # on stripes the words need a plain strip
            half_w = width(r["text"], face) * h / 2 + .12
            w0.rect(s.det, paint(r["board2"], "awning"), s.u - half_w, s.u + half_w, yf - val + .02, yf - .02, proj + .012)
        letters(s.det, w0, s.u, yf - val * .5, r["text"], h, paint(ink, "awning"), proj + .03, face)
    else:
        slope = math.hypot(proj, drop)
        q = w0.lean(-proj / drop, top)
        k = drop / slope
        h = fitted(r["text"], r.get("letter", .5) * drop, 2 * half * .84, face)
        letters(s.det, q, s.u, top - drop * .56, r["text"], h, paint(ink, "awning"), .035 / k, face)
        if r.get("sub"):
            letters(s.close, w0, s.u, yf - val * .5, r["sub"], val * .5, paint(ink, "awning"), proj + .02)


def _faces(s, out, wide):
    """The two faces of a board square to the wall: Walls along it, and where its middle is on each."""
    w, t = s.w, .06
    a, b = s.front + out, s.front + out + wide
    return (K.Wall(w.at(s.u - t, b), w.at(s.u - t, a), n=(-w.eu[0], -w.eu[1])), K.Wall(w.at(s.u + t, a), w.at(s.u + t, b), n=w.eu)), wide / 2


def blade(s):
    """A board square to the wall on an iron arm; round=True a disc; upright words if it is tall."""
    r, w = s.row, s.w
    out = r.get("out", .25)
    y0, y1 = r["y"] - r["h"] / 2, r["y"] + r["h"] / 2
    iron = paint("#2a2a2c")
    sides, mid = _faces(s, out, r["w"])
    tall = r["h"] > 1.8 * r["w"]
    for q in sides:
        if r.get("round"):
            q.slab(s.det, s.board(), _disc(q, mid, r["y"], (r["w"] / 2, r["h"] / 2), 14), -.06, 0)
            if r.get("ring"):
                q.shape(s.det, s.ink(r["ring"]), _disc(q, mid, r["y"], (r["w"] / 2 * .9, r["h"] / 2 * .9), 14), .006)
                q.shape(s.det, s.board(), _disc(q, mid, r["y"], (r["w"] / 2 * .78, r["h"] / 2 * .78), 14), .014)
        elif r.get("rough"):                                                    # a torn end: three teeth
            H, W = r["h"], r["w"]
            pts = [(mid - W / 2, y0), (mid + W * .42, y0 + .1 * H), (mid + W * .5, y0 + .34 * H), (mid + W * .43, y0 + .55 * H), (mid + W * .5, y0 + .8 * H), (mid + W * .44, y1),
                   (mid - W * .45, y1 - .06 * H), (mid - W * .5, y0 + .6 * H)]
            q.slab(s.det, s.board(), pts, -.06, 0)
        else:
            q.box(s.det, s.board(), 0, 2 * mid, y0, y1, -.06, 0, "flrtb")
            if r.get("rim"):
                a = K.Rect(0, 2 * mid, y0, y1)
                K.frame(s.close, q, paint(r["rim"], "lit" if r["night"] == "box" else ""), a, a.grow(-.04), .012, 0, returns="")
        if r.get("sign"):
            pictogram(s.det, q, r["sign"][0], mid, r["y"], r["w"] * (.27 if r.get("round") else .36), [s.ink(c) for c in r["sign"][1:]], .024)
        if tall and r["text"]:
            t = r["text"]
            h = min(r["w"] * .62, (r["h"] - .3) / (len(t) * 1.26))
            for k, ch in enumerate(t):
                if ch != " ":
                    letters(s.det, q, mid, y1 - .15 - (r["h"] - .3) * (k + .5) / len(t), ch, h, s.ink(), .02, r.get("face", "sans"))
        else:
            words(s, q, mid, r["y"], r["w"] * (.74 if r.get("round") else .86), r["h"] * (.62 if r.get("round") else 1), .02, thick=False)
    for y in (y1 - .12, y0 + .12) if tall else (y1 + .02,):
        arm = s.close if tall or out + r["w"] < 1.0 else s.det                  # (the close tier stays within 1.2 m of the walls)
        w.box(arm, iron, s.u - .02, s.u + .02, y - .02, y + .02, s.front - .02, s.front + out + (0 if tall else r["w"]), "flrtb")
    w.box(s.close, iron, s.u - .05, s.u + .05, y1 - .1, y1 + .12, s.front - .02, s.front + .015, "flrtb")


def disc(s):
    """A round board flat on the wall; cloud=True with a wavy edge."""
    r, w = s.row, s.w
    rr = (r["w"] / 2, r["h"] / 2)
    pts = _disc(w, s.u, r["y"], rr, 24 if r.get("cloud") else 18, 6 if r.get("cloud") else 0)
    w.slab(s.big, s.board(), pts, s.front - .1, s.front + .08)
    if r.get("ring"):
        w.shape(s.det, s.ink(r["ring"]), _disc(w, s.u, r["y"], (rr[0] * .92, rr[1] * .92), 18), s.front + .1)
        w.shape(s.det, s.board(), _disc(w, s.u, r["y"], (rr[0] * .84, rr[1] * .84), 18), s.front + .115)
    if r.get("sign"):
        pictogram(s.det, w, r["sign"][0], s.u, r["y"], r["w"] * .27, [s.ink(c) for c in r["sign"][1:]], s.front + .13)
    words(s, w, s.u, r["y"], r["w"] * .72, r["h"] * .8, s.front + .14)


def dome(s):
    """A round-topped canopy over a door, its words on the curved front's flat end."""
    r, w = s.row, s.w
    half, proj, y0, H = r["w"] / 2, r.get("proj", 1.3), r["y"] - r["h"] / 2, r["h"]
    c = paint(r["board"], "awning")
    n = 8
    arc = [(s.u + half * math.cos(math.pi * k / n), y0 + .22 + (H - .22) * math.sin(math.pi * k / n)) for k in range(n + 1)]
    arc = [(s.u + half, y0)] + arc + [(s.u - half, y0)]
    f = s.front
    w.shape(s.big, c, arc, f + proj)
    w.shape(s.big, c, [(2 * s.u - u, y) for u, y in arc], f + proj)
    for (ua, ya), (ub, yb) in zip(arc, arc[1:]):
        q = [(ua, ya, f + proj), (ua, ya, f - .05), (ub, yb, f - .05), (ub, yb, f + proj)]
        w.face(s.big, c, q)
        w.face(s.big, c, q[::-1])
    h = fitted(r["text"], r.get("letter", .24), half * 1.3)
    letters(s.det, w, s.u, y0 + .22 + h * .4, r["text"], h, paint(r["ink"], "awning"), f + proj + .02)
    for u in (s.u - half + .05, s.u + half - .05):
        K.tube(s.close, w, [(u, y0 + .02, f), (u, y0 + .02, f + proj - .02)], K.round_section(.016, 4), "kit_steel", caps=False)


def marquee(s):
    """A white box with two rows of black letters between dark rims, a striped edge round it."""
    r, w = s.row, s.w
    half, deep = r["w"] / 2, .5
    y0, y1, o = r["y"] - r["h"] / 2, r["y"] + r["h"] / 2, s.front + deep
    w.box(s.big, paint(r["board"]), s.u - half, s.u + half, y0, y1, s.front - .1, o, "flrb")
    a = K.Rect(s.u - half + .14, s.u + half - .14, y0 + .14, y1 - .14)
    w.rect(s.det, paint(r["ink"], "lit"), a.u0, a.u1, a.y0, a.y1, o + .012)
    n = round(2 * half / .28)
    for k in range(0, n, 2):                                                    # the edge
        for y in (y0 + .02, y1 - .12):
            w.rect(s.close, paint(r["accent"], "neon" if y < r["y"] else ""), s.u - half + 2 * half * k / n, s.u - half + 2 * half * (k + 1) / n, y, y + .1, o + .012)
    for k, t in enumerate(r["text"].split("/")):
        y = a.y1 - (a.y1 - a.y0) * (k + .5) / 2
        w.rect(s.close, paint("#8a8c8c"), a.u0, a.u1, y - .3, y - .285, o + .02)
        letters(s.det, w, s.u, y, t, fitted(t, .4, (a.u1 - a.u0) * .92, "sans"), paint("#1a1a1c"), o + .035)


def tube(s):
    """A word in a bent glass tube, a frame round it. (Painted as lit letters: the shader's own tubes burn white, and the word goes.)"""
    r = s.row
    face = "script" if r.get("face") == "script" else "light"
    k = .62 if r.get("frame") else 1.0                                          # inside its frame it needs air round it
    K_ = fitted(r["text"], r["h"] * k, r["w"] * (.8 if r.get("frame") else 1.0), face) if r["text"] else 0
    if r["text"]:
        a, b = width(r["text"], face) * K_ / 2 + .05, K_ / 2 + .05                 # on a dark plate, or a lit room behind drowns it
        s.w.rect(s.close, paint("#17171a"), s.u - a, s.u + a, r["y"] - b, r["y"] + b, s.front + .035)
        letters(s.close, s.w, s.u, r["y"], r["text"], K_, paint(r["ink"], "lit"), s.front + .05, face)
    if r.get("frame"):
        a = K.Rect(s.u - r["w"] / 2, s.u + r["w"] / 2, r["y"] - r["h"] / 2, r["y"] + r["h"] / 2)
        K.frame(s.close, s.w, paint(r["frame"], "lit"), a, a.grow(-.03), s.front + .05, returns="")


FORMS = {"band": band, "box": box, "rail": rail, "wall": wall, "glass": glass, "sheet": sheet, "awning": cloth, "blade": blade, "round": disc, "dome": dome, "marquee": marquee, "tube": tube}


# ---- putting them up -------------------------------------------------------------------------------

BY_BUILDING = {}
for _r in SIGNS:
    BY_BUILDING.setdefault(_r["at"], []).append(_r)
NUMBER = dict(NUMBERS)
REACH = 1.7           # m: what stands farther out than this in front of the wall is no wall to put a sign on
placed = []           # (key, plan point, normal, y, w, h) of every sign, for tools that photograph them


def _surfaces(mesh, ctx, spots):
    """The upright faces of this building near its signs: (tier, material, normal in plan, points)."""
    out = []
    for tier in ("main", "detail", "close"):
        src = mesh if tier == "main" else getattr(mesh, tier)
        for mat, p in src.prims.items():
            n0, b0, i0 = ctx.start[tier].get(mat, (0, 0, 0))
            v, t = n0, i0
            for cnt in p.polys[b0:]:
                x, y, z = p.pos[3 * v:3 * v + 3]
                nx, ny, nz = p.nrm[3 * v:3 * v + 3]
                t0 = t
                while t < len(p.idx) and v <= p.idx[t] < v + cnt:
                    t += 3
                if abs(ny) < .35 and y < 14 or cnt > 4:
                    lo = [min(p.pos[3 * v + a:3 * (v + cnt):3]) for a in (0, 1, 2)]
                    hi = [max(p.pos[3 * v + a:3 * (v + cnt):3]) for a in (0, 1, 2)]
                    if abs(ny) < .35 and any(lo[0] - 7 < sx < hi[0] + 7 and lo[2] - 7 < sz < hi[2] + 7 for sx, sz in spots):
                        tri = [[tuple(p.pos[3 * i:3 * i + 3]) for i in p.idx[k:k + 3]] for k in range(t0, t, 3)]
                        out.append((tier, mat, (nx, -nz), tri))
                v += cnt
    return out


def _depths(w, faces, r, deep=REACH, nu=13, ny=17):
    """How far out the front stands behind the Rect r: {(i, j): (depth, normal)} on a grid of points."""
    out, spread = {}, [(r.u0 + r.w * (i + .5) / nu, r.y0 + r.h * (j + .5) / ny) for i in range(nu) for j in range(ny)]
    for _, mat, n, tris in faces:
        if n[0] * w.n[0] + n[1] * w.n[1] < .8:
            continue
        for tri in tris:
            q = []
            for x, y, z in tri:
                dx, dy = x - w.a[0], -z - w.a[1]
                q.append((dx * w.eu[0] + dy * w.eu[1], y, dx * w.n[0] + dy * w.n[1]))
            u0, u1 = min(p[0] for p in q), max(p[0] for p in q)
            y0, y1 = min(p[1] for p in q), max(p[1] for p in q)
            if u1 < r.u0 or u0 > r.u1 or y1 < r.y0 or y0 > r.y1:
                continue
            (ax, ay, ao), (bx, by, bo), (cx, cy, co) = q
            det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
            if abs(det) < 1e-9:
                continue
            for k, (u, y) in enumerate(spread):
                s = ((u - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det
                t = ((bx - ax) * (y - ay) - (u - ax) * (by - ay)) / det
                if s > -1e-4 and t > -1e-4 and s + t < 1.0002:
                    o = ao + s * (bo - ao) + t * (co - ao)
                    if -8 < o < deep and (k not in out or out[k][0] < o):
                        out[k] = (o, n, mat)
    return out, len(spread)


BOARDS = re.compile(r"^(?!sg_).*_(sign|board|fascia)")      # the blank boards other modules draw as plain boxes
FITS = ("band", "box", "sheet")                             # the forms that take over a blank board's place


def _adopt(r, u, blanks):
    """A blank board the building already has is the better guess of where the sign hangs: take its height above
    the pavement, and its middle and length where they are near the table's. blanks: Rects in the sign's wall."""
    near = [q for q in blanks if abs(q.u - u) < min(2.4, .5 * (q.w + r["w"])) and abs(q.y0 + q.y1 - 2 * r["y"]) < 2.6 and .28 < q.h < 1.7 and .8 < q.w < 2.2 * r["w"]]
    if not near:
        return u
    q = max(near, key=lambda q: (round(q.w * q.h - .4 * abs(q.u - u), 3), q.u0))
    r["y"] = (q.y0 + q.y1) / 2
    r["h"] = max(q.h + .03, min(r["h"], q.h + .14))
    if q.w > .45 * r["w"]:
        r["w"] = q.w + .05 if q.w > .75 * r["w"] else r["w"]
        return q.u
    return u


def _tidy(mesh, ctx, w, r, front):
    """Take away the little lamps and brackets that would stick out through the face of a new board."""
    def sticks(mat, pts):
        u0, u1, y0, y1, a, b = K.on(w, pts)
        return b > front + .1 and b < front + 1.3 and a > front - .8 and r.u0 < (u0 + u1) / 2 < r.u1 and r.y0 + .04 < y1 and y0 < r.y1 - .04 and u1 - u0 < .8 and not mat.startswith("sg_")
    spots = []

    def see(mat, pts):
        if sticks(mat, pts):
            u0, u1, *_ = K.on(w, pts)
            spots.append((u0 + u1) / 2)
        return False
    for tier in ("main", "detail", "close"):
        K.take(mesh, ctx, see, tier)
    if not spots:
        return

    def gone(mat, pts):
        u0, u1, y0, y1, a, b = K.on(w, pts)
        near = r.y0 < y0 and y1 < r.y1 + .95 or BOARDS.match(mat) and y0 < r.y1 and y1 > r.y0 - .4
        return u1 - u0 < .8 and near and front - .8 < a and front + .003 < b < front + 1.3 and any(abs((u0 + u1) / 2 - x) < .3 for x in spots) and not mat.startswith("sg_") and mat not in G.TEXTURED
    for tier in ("main", "detail", "close"):
        K.take(mesh, ctx, gone, tier)
    for x in set(round(x, 1) for x in spots):
        K.clear_lit(ctx, w.out(front), K.Rect(x - .4, x + .4, r.y0, r.y1 + .5), reach=1.2)


def _clear(mesh, ctx, w, r, old):
    """Take down the blank boards, awnings and blades the generator hung where a sign goes now."""
    taken = 0
    for m, pw, pr, o0, o1 in old:
        mid = pw.at(pr.u, 0)
        u = (mid[0] - w.a[0]) * w.eu[0] + (mid[1] - w.a[1]) * w.eu[1]
        d = (mid[0] - w.a[0]) * w.n[0] + (mid[1] - w.a[1]) * w.n[1]
        if pw.n[0] * w.n[0] + pw.n[1] * w.n[1] < .9 or abs(d) > 8 or u + pr.w / 2 < r.u0 or u - pr.w / 2 > r.u1 or pr.y1 < r.y0 or pr.y0 > r.y1:
            continue
        q = pr.grow(.06, .06, .06)

        def gone(mat, pts):
            u0, u1, y0, y1, a, b = K.on(pw, pts)
            return a > -.02 and o0 + .01 < b < o1 + .06 and q.u0 < u0 and u1 < q.u1 and q.y0 < y0 and y1 < q.y1
        for tier in ("main", "detail", "close"):
            taken += K.take(mesh, ctx, gone, tier)
    return taken


def number(s, faces, text):
    """The house number under the left end of a sign (over it, where the sign hangs low), pale on glass and dark
    walls, dark on pale ones. In the close tier: 17 cm high, nobody reads it from across the street."""
    r, h = s.row, .17
    low = r["y"] - r["h"] / 2 - (r.get("valance", .24) if r["form"] == "awning" else 0)
    y = min(low - .26, 3.05) if low > 2.35 else r["y"] + r["h"] / 2 + .22
    half = width(text) * h / 2
    u = s.u - min(r["w"] / 2 - half - .1, 1.6) if r["w"] > 2 else s.u
    best = None
    for du, dy in ((0, 0), (0, -.24), (.5, 0), (.5, -.24), (-.4, -.24), (1.0, -.24)):       # a place where it lies on one plane
        hits, n = _depths(s.w, faces, K.Rect(u + du - half - .03, u + du + half + .03, y + dy - h / 2, y + dy + h / 2), ny=5)
        if len(hits) > .95 * n:
            ds = sorted(v[0] for v in hits.values())
            rough = ds[-1] - ds[0]
            if best is None or rough < best[0] - .01:
                best = (rough, u + du, y + dy, hits)
    if best is None:
        return
    _, u, y, hits = best
    o = max(v[0] for v in hits.values())
    mats = [v[2] for v in hits.values()]
    mat = max(sorted(set(mats)), key=mats.count)
    c = G.PLAIN.get(mat)
    pale = c is not None and "glass" not in mat and _lum("%02x%02x%02x" % tuple(int(x) for x in c[:3])) > .42
    letters(s.close, s.w, u, y, text, h, paint("#2e2a27" if pale else "#f2f0ea"), o + .03)


def place(mesh, b, ctx):
    old, K.HUNG[:] = list(K.HUNG), []
    rows = BY_BUILDING.get(b.ref)
    if not rows or mesh.detail is None:
        return
    todo = []
    if G.CLOSEUP.warren_works.FRONT == "works":
        rows = [dict(r, **r["works"]) if "works" in r else r for r in rows]
    else:
        rows = [r for r in rows if r.get("works") != {}]
    for r in rows:
        if r.get("wait"):                                                       # its shopfront is not built yet
            continue
        r, n = dict(r), r["n"]
        L = math.hypot(*n)
        n = (n[0] / L, -n[1] / L)                                               # the table has z south, plans have y north
        eu, half = (-n[1], n[0]), r["w"] / 2 + 4
        p = (r["x"] + eu[0] * r.get("du", 0.0), -r["z"] + eu[1] * r.get("du", 0.0))
        w = K.Wall((p[0] - eu[0] * half, p[1] - eu[1] * half), (p[0] + eu[0] * half, p[1] + eu[1] * half))
        u = half
        if r["form"] in FITS + ("wall",) and r.get("own", True):
            blanks = []
            for m, pw, pr, o0, o1 in old:
                if o0 == 0 and pr.w > .5 and pw.n[0] * w.n[0] + pw.n[1] * w.n[1] > .95:
                    x, d = K.on(w, [pw.P(pr.u, pr.y0)])[0::4]
                    if abs(d) < 8:
                        blanks.append(K.Rect(x - pr.w / 2, x + pr.w / 2, pr.y0, pr.y1))
            u = _adopt(r, u, blanks)
        todo.append([r, w, u])
        if r["form"] not in ("glass", "tube"):
            q = K.Rect(u - r["w"] / 2 + .15, u + r["w"] / 2 - .15, r["y"] - r["h"] / 2, r["y"] + r["h"] / 2 + (.1 if r["form"] != "awning" else 0))
            _clear(mesh, ctx, w, q, old)
    faces = _surfaces(mesh, ctx, [(r["x"], r["z"]) for r in rows])
    for r, w, u in todo:
        if r["form"] in FITS and r.get("own", True):                            # boards that are plain boxes: covered, not taken down
            blanks = []
            for _, mat, m, tris in faces:
                if BOARDS.match(mat) and m[0] * w.n[0] + m[1] * w.n[1] > .95:
                    u0, u1, y0, y1, o0, o1 = K.on(w, [v for t in tris for v in t])
                    if -8 < o0 and o1 < REACH and u1 - u0 > .5:
                        blanks.append(K.Rect(u0, u1, y0, y1))
            u = _adopt(r, u, blanks)
        deep = r.get("deep", REACH)
        probe = K.Rect(u - .25, u + .25, r["y"] - .25, r["y"] + .25) if r["form"] in ("blade",) else K.Rect(u - r["w"] / 2, u + r["w"] / 2, r["y"] - r["h"] / 2, r["y"] + r["h"] / 2)
        fine = max(17, round(probe.h / .07))                                     # (a tall banner must not miss the bars of a window)
        hits, n = _depths(w, faces, probe, deep, ny=fine)
        if hits:                                                                # turn to the face that is there
            around = {}
            for o, m, _ in hits.values():
                key = (round(m[0], 2), round(m[1], 2))
                around[key] = around.get(key, 0) + 1
            m = max(around, key=lambda k: (around[k], k))
            k = math.hypot(*m)
            m = (m[0] / k, m[1] / k)
            if m[0] * w.n[0] + m[1] * w.n[1] < .99999:
                c, eu = w.at(u), (-m[1], m[0])
                w = K.Wall((c[0] - eu[0] * u, c[1] - eu[1] * u), (c[0] + eu[0] * u, c[1] + eu[1] * u))
                hits, n = _depths(w, faces, probe, deep, ny=fine)
        if "front" in r:
            front = r["front"]
        elif not hits or len(hits) < .15 * n:
            print(f"  signs: {r['key']} ({b.ref}) has no wall behind it, left out")
            continue
        else:
            ds = sorted(o for o, *_ in hits.values())
            base = ds[len(ds) // 2]                                              # the face most of it stands on, and what stands out of that a little
            front = max(o for o in ds if o < base + .45)
        s = Spot(mesh, ctx, w, u, front + r.get("off", 0.0), r)
        if r["form"] in ("band", "box", "sheet", "marquee"):
            _tidy(mesh, ctx, w, K.Rect(u - r["w"] / 2, u + r["w"] / 2, r["y"] - r["h"] / 2, r["y"] + r["h"] / 2), s.front)
        FORMS[r["form"]](s)
        c = w.at(u, front)
        if r["key"] in NUMBER:
            number(s, faces, NUMBER[r["key"]])
        placed.append((r["key"], (c[0], -c[1]), (w.n[0], -w.n[1]), r["y"], r["w"], r["h"], round(front, 2), len(hits) / n))


NEVER = re.compile(r"\b(BU|BOSTON|UNIVERSITY|TERRIERS?|RHETT|AGGANIS|WARREN|MARSH|KENMORE|FENWAY|SOX)\b")          # the campus and its neighbours; shops are up to whoever writes the row


def check():
    for r in SIGNS:
        said = " ".join(str(v) for k, v in r.items() if k in ("text", "sub"))
        if NEVER.search(said.upper()):
            raise ValueError(f"signs: {r['key']} says {said!r}: a sign never carries a real name (CLAUDE.md)")
        if r["form"] not in FORMS:
            raise ValueError(f"signs: {r['key']}: no form {r['form']!r}")


check()
