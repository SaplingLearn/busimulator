"""Warren Towers (relation/20512578): the shops on the Commonwealth Avenue ground floor.

landmark_warren() in the generator builds the glazed front, its canopy and the twelve pairs of doors
as one even strip. This module divides that strip into the shops that are really there (SHOPS): each
gets piers, a blank fascia board, a blank hanging sign, framing and a bulkhead in its own colours, and
a room of its own kind behind the glass. The rooms are the glass shader's (glassUnit() in
src/building-glass.js): the wall of a shop carries an atlas u that starts at unit_u(), which says kind
and width; everywhere else u starts at 0 and the shader draws the lobby it always drew.

Which shops, in what order: refs/survey/realism/warren.md, section 6; where along the front: the works' plan of
December 2026 (refs/survey/warren-today.md), good to 1 or 2 m. Every width, colour and fitting is an ESTIMATE, the
renovated shopfronts are not built yet. No names, logos or lettering, and none of the chains' own colours.

While the works last (FRONT in warren_works.py) the covered walkway stands before them: their boards hang on its panels
(signs_table.py), and between the shops the front is brick with steel doors, as built; there are switch rooms and stairs behind it.
"""
from . import kit as K

G = None
BUILDINGS = {"relation/20512578"}
PLAIN = {
    "warren_sign_coffee": (34, 84, 62), "warren_base_coffee": (70, 50, 38),
    "warren_sign_sushi": (47, 50, 56), "warren_base_sushi": (188, 152, 108),
    "warren_sign_cash": (112, 122, 134), "warren_base_cash": (96, 104, 114),
    "warren_sign_store": (40, 88, 148), "warren_base_store": (206, 210, 212),
    "warren_sign_deli": (34, 118, 62), "warren_base_deli": (222, 206, 176),
    "warren_sign_plate": (238, 234, 222), "warren_sign_amber": (222, 158, 62),
    "warren_noren_cloth_fabric": (46, 62, 104),
}
# kind: 1 store, 2 deli, 3 sushi, 4 coffee, 5 cash machines, as glassUnit() has them. run: 0 the front
# east of the entrance, 1 west of it. bays: first and count, from the run's east end (left, seen from
# the street); the doors are where they always were, in the middle of every fourth bay (2, 6, 10 ...).
# till: when its lights go out (hours on the 12..36 axis).
SHOPS = [
    dict(name="coffee", kind=4, run=0, bays=(0, 7), frame="kit_bronze", stripe="kit_cream", light="lit_warm", till=22.0),
    dict(name="sushi", kind=3, run=0, bays=(13, 5), frame="kit_black", stripe="warren_base_sushi", light="lit_soft", till=21.0),
    dict(name="cash", kind=5, run=0, bays=(10, 3), frame="kit_alum", stripe="warren_sign_amber", light="lit_soft", till=24.4),
    dict(name="store", kind=1, run=1, bays=(10, 7), frame="kit_alum", stripe="kit_plate", light="lit_soft", till=24.4),
    dict(name="deli", kind=2, run=1, bays=(17, 5), frame="kit_alum", stripe="kit_cream", light="lit_soft", till=24.0),
]
DOORS = {0: (31.0, 57.0, 66.5), 1: (10.5, 24.5)}      # as built: steel doors in the brick, metres from the east end of a run (ESTIMATE)
FASCIA = (3.05, 4.0, 0.16)     # foot, top, how far it stands out: over the painted transom, under the canopy
HEAD = 2.45                    # head of the doors
BASE = 0.38                    # top of the bulkhead (the painted one ends at 0.36)
PIER = (0.5, 0.2)              # width, depth


def unit_u(kind, count):
    """Where the atlas u of a shop `count` bays wide starts: read back by glassUnit()."""
    return 16.0 * (8 * kind + count - 1)


def under_works():
    return G.CLOSEUP.warren_works.FRONT == "works"


def finish(mesh, b, ctx, vols, top):
    runs = divide(mesh, ctx)
    if len(runs) != 2:
        raise SystemExit("closeup/warren.py: the glazed front is not the two runs landmark_warren() used to build")
    for run, (w, n) in enumerate(runs):
        bay = w.L / n
        shops = [s for s in SHOPS if s["run"] == run]
        taken = [(s["bays"][0] * bay, sum(s["bays"]) * bay) for s in shops]
        refit(mesh, ctx, w, n, [(0, w.L)] if under_works() else taken)
        if under_works():
            for p, q in w.spans(taken):
                K.clear_lit(ctx, w, K.Rect(p, q, -.2, 4.9))
            for u in DOORS[run]:
                K.door(mesh.close, w, u, 0, 1.0, 2.15, 1, "flush", "warren_door_steel", "kit_grey", handle="lever", metal="kit_steel", far=mesh.detail)
        for s in shops:
            shop(mesh, ctx, w, bay, s)
        ends = {}
        for s in shops:
            for i in (s["bays"][0], sum(s["bays"])):
                ends[i] = ends.get(i, 0) + 1
        for i, k in ends.items():                           # one pier where two shops meet
            pier(mesh, w, min(max(i * bay, PIER[0] / 2), w.L - PIER[0] / 2), i in (0, n))


def divide(mesh, ctx):
    """Cut the two glazed runs of the ground floor into shops and the stretches between them.
    -> [(Wall, bays)], the east run first."""
    runs = []

    def glazed(mat, pts):
        w = K.Wall((pts[0][0], -pts[0][2]), (pts[1][0], -pts[1][2]))
        return mat == "facade_0" and len(pts) == 4 and w.L > 40 and pts[0][1] < 0 and 4.5 < pts[2][1] < 5.2

    def draw(source, mat, pts, uvs):
        n = round(uvs[1][0] - uvs[0][0])
        w = K.Wall((pts[0][0], -pts[0][2]), (pts[1][0], -pts[1][2]))
        band = int((uvs[0][1] + uvs[2][1]) / 2 * G.NBANDS)
        if band != G.B_WARREN_4:                            # the back wall is as long
            source.face(mat, pts, uvs)
            return
        run, y0, y1 = len(runs), pts[0][1], pts[2][1]
        v0, v1 = uvs[0][1], uvs[2][1]
        runs.append((w, n))
        mine = sorted((s["bays"][0], s["bays"][1], unit_u(s["kind"], s["bays"][1])) for s in SHOPS if s["run"] == run)
        spans, at = [], 0
        for first, count, u in mine:
            if first > at:
                spans.append((at, first, at))
            spans.append((first, first + count, u))
            at = first + count
        if at < n:
            spans.append((at, n, at))
        for i, j, u in spans:
            if u < 64 and under_works():                    # (no shop: unit_u() starts above 200)
                G.CLOSEUP.warren_back.brick(mesh, w, w.L * i / n, w.L * j / n, y0, y1)
                continue
            q0, q1 = w.L * i / n, w.L * j / n
            source.face(mat, [w.P(q0, y0), w.P(q1, y0), w.P(q1, y1), w.P(q0, y1)], [(u, v0), (u + j - i, v0), (u + j - i, v1), (u, v1)])

    K.take(mesh, ctx, glazed, "main", to=draw)
    return runs


def refit(mesh, ctx, w, n, taken):
    """Take the even strip's framing out of the shops, and stop its long rails at the shops and doors."""
    long = []

    def test(mat, pts):
        u0, u1, y0, y1, o0, o1 = K.on(w, pts)
        if not (-.05 < o0 and o1 < .4 and y1 < 4.95 and u0 > -.1 and u1 < w.L + .1):
            return False
        if u1 - u0 > w.L - .5:
            long.append((y0, y1))
            return True
        return any(a - .12 < u0 and u1 < c + .12 for a, c in taken)

    K.take(mesh, ctx, test, "detail")
    bay = w.L / n
    doors = [((m + .5) * bay - 1.05, (m + .5) * bay + 1.05) for m in range(2, n - 1, 4)]
    for a, c in w.spans(taken + doors):                     # the dark kick rail, stopping at the doors
        w.box(mesh.detail, "lmb_frame_dark", a, c, -.2, .35, 0, .16, "ft")
    for a, c in w.spans(taken):
        w.box(mesh.detail, "lmb_frame_dark", a, c, 2.95, 3.03, 0, .14, "ftb")
        w.box(mesh.detail, "lmb_frame_dark", a, c, 3.90, 3.98, 0, .14, "fb")


def pier(mesh, w, u, corner):
    a, d = PIER
    w.box(mesh, "warren_pier", u - a / 2, u + a / 2, -.2, 4.3, 0, d, "flr")
    m = mesh.close
    w.box(m, "warren_trim", u - a / 2 - .02, u + a / 2 + .02, -.2, .3, 0, d + .025, "flrt")
    w.box(m, "warren_trim", u - a / 2 - .02, u + a / 2 + .02, 4.12, 4.3, 0, d + .025, "flrb")


def shop(mesh, ctx, w, bay, s):
    first, count = s["bays"]
    u0, u1, fr = first * bay, (first + count) * bay, s["frame"]
    sign, base = f"warren_sign_{s['name']}", f"warren_base_{s['name']}"
    det, m = mesh.detail, mesh.close
    a, c = u0 + PIER[0] / 2, u1 - PIER[0] / 2               # between the piers
    doors = [(i + .5) * bay for i in range(first, first + count) if i % 4 == 2]
    gaps = [(d - 1.03, d + 1.03) for d in doors]

    K.clear_lit(ctx, w, K.Rect(u0, u1, -.2, 4.9))           # the even strip's panes; its own come below

    # framing: bulkhead, uprights on the painted bay lines and bars, a sill
    for p, q in w.spans(gaps, a, c):
        w.box(det, base, p, q, -.2, BASE, 0, .08, "ft")
        w.box(m, fr, p, q, BASE, BASE + .05, 0, .12, "ftlr")
    for k in range(1, 2 * count):
        u = u0 + k * bay / 2
        if not any(p < u < q for p, q in gaps):
            h = .072 if k % 2 == 0 else .05                 # as wide as the painted bar behind it
            w.box(det, fr, u - h, u + h, BASE, FASCIA[0], 0, .11, "flr")
    for d in doors:
        door(mesh, w, d, fr, base)
    if s["name"] == "sushi":                                # a short split curtain over the door
        for k in range(4):
            x = doors[0] - .96 + k * .48
            w.box(det, "warren_noren_cloth_fabric", x + .015, x + .465, 1.86, 2.42, .15, .16, "f")
        K.tube(m, w, [(doors[0] - 1.05, 2.43, .16), (doors[0] + 1.05, 2.43, .16)], K.round_section(.014, 5), "warren_base_sushi")
    if s["name"] == "store":                                # blank paper offers on the glass
        rng = K.rng("warren", "offers")
        for i in range(count):
            if first + i in [int(d / bay) for d in doors]:
                continue
            for half in (0, 1):
                x = u0 + (i + .25 + half / 2) * bay
                mat = ("warren_sign_amber", "kit_plate", "warren_sign_deli")[rng.randrange(3)]
                y = 2.1 + .1 * rng.randrange(3)
                w.rect(m, mat, x - .24, x + .24, y, y + .62, .012)

    # its lamps: one pane a bay, all of them, till it closes
    for i in range(first, first + count):
        for px0, py0, px1, py1 in G.lit_rects(G.B_WARREN_4):
            q = K.Rect((i + px0 / G.TEX_W) * bay, (i + px1 / G.TEX_W) * bay, 4.9 - 5.1 * py1 / G.BAND_H, FASCIA[0])
            K.glow(ctx, w, q, o=G.LIT_OUT, mat=s["light"], on=15.9, off=s["till"])
    if under_works():                                       # its board hangs on the walkway
        return

    # the fascia: a board, a stripe along its foot, and one blank light box
    y0, y1, o = FASCIA
    w.box(mesh, sign, a, c, y0, y1, 0, o, "fbt")
    tall = .3 if s["name"] == "sushi" else .13              # pale timber under the dark board, or a stripe
    w.box(det, s["stripe"], a, c, y0 + .05, y0 + tall, o, o + .015, "ft")
    half = min(2.6, (c - a) * .27)
    mid = (a + c) / 2
    plate = K.Rect(mid - half, mid + half, y0 + .36, y1 - .12)
    w.rect(mesh, "warren_sign_plate", plate.u0, plate.u1, plate.y0, plate.y1, o + .006)
    K.frame(m, w, fr, plate.grow(.05), plate, o + .03, o, returns="io")
    w.box(m, fr, a, c, y1, y1 + .05, 0, o + .04, "fb")
    K.glow(ctx, w, plate, o=o + .02, mat="lit_neutral", on=16.6, off=s["till"] + .5)

    # a blank sign square to the wall, for whoever walks along the front
    x = a + .55 if first else a + .9
    blade(mesh, ctx, w, x, sign, s)



def blade(mesh, ctx, w, u, sign, s):
    y0, y1, o0, o1 = 2.95, 3.65, .3, 1.05
    w.box(mesh, sign, u - .05, u + .05, y0, y1, o0, o1, "flrb")
    w.box(mesh.detail, s["stripe"], u - .056, u + .056, y0 + .07, y0 + .15, o0, o1 + .006, "flr")
    w.box(mesh.close, "kit_steel", u - .015, u + .015, y1, y1 + .035, 0, o1, "flrb")
    for side in (-1, 1):                                    # both faces glow a little
        p, q = w.at(u + side * .06, o0 + .1), w.at(u + side * .06, o1 - .1)
        if side < 0:
            p, q = q, p
        ctx.lit.wall("lit_neutral", q, p, y0 + .24, y1 - .1, (16.6, 16.6, s["till"] + .5, s["till"] + .5))


def door(mesh, w, u, fr, base):
    """A pair of glazed leaves in a metal frame. The glass is the wall's own, so that the shop shows
    through it; the foot rail hides the painted stone base."""
    det, m = mesh.detail, mesh.close
    for x in (-1.03, .97):
        w.box(det, fr, u + x, u + x + .06, 0, FASCIA[0], 0, .13, "flr")
    w.box(det, fr, u - .97, u + .97, HEAD, HEAD + .1, 0, .13, "fb")
    w.box(det, fr, u - .05, u + .05, HEAD + .1, FASCIA[0], 0, .11, "flr")
    for s in (-1, 1):
        a, c = sorted((u + s * .012, u + s * .965))
        w.box(det, fr, a, c, .015, BASE + .02, 0, .09, "ft")
        w.box(det, fr, a, c, HEAD - .09, HEAD, 0, .09, "f")
        for x in (a, c - .085):
            w.box(det, fr, x, x + .085, BASE, HEAD - .09, 0, .09, "flr")
        w.box(m, "kit_steel", a + .05, c - .05, .05, .27, .09, .096, "f")
        x = u + s * .115
        K.tube(m, w, [(x, .85, .15), (x, 1.5, .15)], K.round_section(.014, 6), "kit_steel")
        for y in (.92, 1.43):
            w.box(m, "kit_steel", x - .01, x + .01, y - .01, y + .01, .09, .15, "tb")
    w.box(m, "kit_steel", u - .97, u + .97, -.02, .014, 0, .2, "ft")
