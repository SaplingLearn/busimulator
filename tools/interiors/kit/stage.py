"""Theatres, concert rooms, studios."""
import math

from ._draw import MATERIALS, family, lit, part, rng, shade


def folds(P, c, x0, x1, y0, y1, z=0.0, pitch=.26, depth=.09, key=0, hem=None, spread=1.0):
    """Hanging cloth in folds from x0 to x1, seen from both sides; spread: how much wider the folds at the foot."""
    R = rng("folds", key)
    n = max(3, round((x1 - x0) / pitch * (2 if P.near else 1)))
    xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    q = [(depth / 2 if i % 2 else -depth / 2) * R.uniform(.7, 1.15) for i in range(n + 1)]
    rows = [[(x, y0, z + a * spread) for x, a in zip(xs, q)], [(x, y1, z + a * .6) for x, a in zip(xs, q)]]
    if hem:
        k = .22 / max(.23, y1 - y0)
        mid = [(a[0], a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k) for a, b in zip(*rows)]
        P.sheet(hem, [rows[0], mid], two=True)
        rows[0] = mid
    P.sheet(c, rows, two=True)


@part("curtain_stage", "stage", tint=("cloth", "trim"))
def curtain_stage(P, cloth="burgundy", trim="mustard", w=3.0, h=6.0):
    """3 m of stage curtain, 6 m high, with a gold hem: set side by side, or use fit() with the height of the stage."""
    folds(P, cloth, -w / 2, w / 2, .02, h, pitch=.25, depth=.16, hem=trim)


@part("curtain_leg", "stage", tint=("cloth",))
def curtain_leg(P, cloth="black/fabric", w=1.8, h=6.0):
    """Black masking drape for the wings, 1.8 m wide."""
    folds(P, cloth, -w / 2, w / 2, .02, h, pitch=.36, depth=.12, key=2)


@part("valance_stage", "stage", mount="ceiling", tint=("cloth", "trim"))
def valance_stage(P, cloth="burgundy", trim="mustard", w=3.0, h=1.1):
    """3 m of valance over a proscenium: swags with a gold fringe."""
    n, k = 3, (6 if P.near else 3)
    folds(P, cloth, -w / 2, w / 2, -h * .8, 0, -.05, .25, .08, 1)
    for i in range(n):
        a = -w / 2 + w * i / n
        rows = []
        for r in range(4 if P.near else 2):
            t = r / (3 if P.near else 1)
            rows.append([(a + w / n * j / k, -(h * (.10 + .9 * t)) * math.sin(math.pi * j / k) ** .7 - .02, .03 + .07 * math.sin(math.pi * j / k) * (1 - .3 * t)) for j in range(k + 1)])
        P.sheet(cloth, rows[::-1], two=True)
        P.sheet(trim, [[(x, y - .10, z + .004) for x, y, z in rows[-1]], rows[-1]], two=True)


@part("bar_lights", "stage", mount="ceiling")
def bar_lights(P, w=3.0, drop=.5):
    """Pipe with five stage lanterns on it, hung from the grid."""
    P.tube("black", [(-w / 2, -drop, 0), (w / 2, -drop, 0)], .024, 6)
    for x in (-w * .4, w * .4):
        P.tube("steel", [(x, 0, 0), (x, -drop, 0)], .005, 4, caps=False)
    for i in range(5):
        _lantern(P, -w * .4 + w * .2 * i, -drop, 0, (30, 45, 38, 45, 30)[i], (-20, -8, 0, 8, 20)[i], (None, "sign_blue", None, "sign_red", None)[i])


def _lantern(P, x, y, z, tilt, turn, gel=None):
    with P.at(x, y, z, ry=turn):
        P.box("black", -.02, .02, -.06, .03, -.03, .03)
        for s in (-1, 1):
            P.box("black", s * .10 - .004, s * .10 + .004, -.24, -.06, -.02, .02)
        P.box("black", -.10, .10, -.066, -.058, -.02, .02)
        with P.at(0, -.22, 0, rx=tilt):
            P.lathe(["black", "black", "black", "charcoal", "charcoal"], [(.045, -.22), (.085, -.18), (.085, .02), (.075, .05), (.08, .26), (.066, .26)], 0, 0, 0, "z", 10, caps="0")
            P.lathe(lit((255, 236, 200)) if not gel else lit({"sign_blue": (90, 130, 255), "sign_red": (255, 90, 70)}[gel]), [(.067, .2585), (0, .2585)], 0, 0, 0, "z", 10)


@part("spot_floor", "stage")
def spot_floor(P):
    """Stage lantern on a floor stand."""
    P.solid(-.3, .3, 0, 1.8, -.3, .3)
    for a in range(3):
        with P.at(ry=120 * a + 90):
            P.tube("black", [(0, .55, .02), (0, .02, .38)], .010, 4)
    P.tube("black", [(0, .25, 0), (0, 1.75, 0)], .016, 6)
    with P.at(0, 1.78, rz=180):                            # the yoke stands on the pole
        _lantern(P, 0, 0, 0, -12, 0)
    P.lamp(0, 1.9, .5, .5)


def _keys(P, x0, x1, y, z0, z1):
    """A keyboard, 52 white keys and the black ones, the player at z1."""
    P.box("porcelain", x0, x1, y - .02, y, z0, z1, skip="bk")
    if not P.near:
        return P.box("ebony", x0, x1, y, y + .004, z0, z0 + (z1 - z0) * .55, only="t")
    n = 52
    m = (x1 - x0) / n
    for i in range(1, n, 1):
        x = x0 + m * i
        if (i + 5) % 7 in (1, 2, 4, 5, 6):
            P.box("ebony", x - m * .28, x + m * .28, y, y + .010, z0, z0 + (z1 - z0) * .63, skip="kb")
        else:
            P.box("smoke", x - .0008, x + .0008, y, y + .0006, z0, z1, only="t")


@part("piano_grand", "stage", tint=("wood",))
def piano_grand(P, wood="ebony", L=2.1):
    """Grand piano with its lid up, 2.1 m; the keyboard side is +z, the tail at -z."""
    P.solid(-.75, .75, 0, 1.0, -.2, L / 2)
    P.solid(-.75, .25, 0, 1.0, -L / 2, -.2)
    f, k = L / 2 - .30, .30
    side = [(-.74, f), (.74, f), (.74, f - .55), (.70, f - .85), (.52, f - 1.10), (.30, f - 1.32), (.16, f - 1.55), (.02, f - 1.72), (-.22, f - 1.80), (-.50, f - 1.74), (-.70, f - 1.58), (-.74, f - 1.40)]
    if not P.near:
        side = [side[i] for i in (0, 1, 2, 4, 6, 8, 10)]
    P.shape(shade(wood, .9), [(x, -z) for x, z in side], lambda x, q: (x, .980, -q))
    for (x0, z0), (x1, z1) in zip(side, side[1:] + side[:1]):
        P.poly(wood, [(x0, .68, z0), (x1, .68, z1), (x1, 1.0, z1), (x0, 1.0, z0)])
        q = lambda x, z: (x * .965, z + (.02 if z < f - 1 else -.02))
        (u0, v0), (u1, v1) = q(x0, z0), q(x1, z1)
        P.poly(wood, [(x0, 1.0, z0), (x1, 1.0, z1), (u1, 1.0, v1), (u0, 1.0, v0)])
        P.poly(shade(wood, 1.2), [(u0, 1.0, v0), (u1, 1.0, v1), (u1, .9, v1), (u0, .9, v0)])
    P.shape("brass", [(x * .955, -(z + (.03 if z < f - 1 else -.03))) for x, z in side], lambda x, q: (x, .9855, -q))
    for i in range(16 if P.near else 0):                    # strings
        x = -.62 + .078 * i
        end = max((z0 + (z1 - z0) * (x * 1.05 - x0) / (x1 - x0) for (x0, z0), (x1, z1) in zip(side[5:], side[6:]) if x1 <= x * 1.05 <= x0), default=f - .9)
        P.box("steel", x - .002, x + .002, .9862, .988, end + .06, f - .18, only="t")
    # key bed, fall, desk
    P.box(wood, -.74, .74, .62, .70, f, f + k, skip="k")
    for x in (-.74, .62):
        P.bev(wood, x, x + .12, .70, .80, f, f + k, .02, "t")
    P.box(wood, -.62, .62, .70, .98, f - .019, f + .02, skip="b")
    _keys(P, -.615, .615, .745, f + .02, f + .17)
    P.box(wood, -.62, .62, .70, .725, f + .17, f + .19)
    with P.at(0, 1.0, f - .16, rx=-16):
        P.box(wood, -.34, .34, 0, .24, -.012, 0)
        P.box("paper", -.2, .18, .02, .25, 0, .004, skip="k")
    # the lid: hinged on the straight side, at 38 degrees
    a = math.radians(38)
    up = lambda x, z: (-.74 + (x + .74) * math.cos(a), 1.02 + (x + .74) * math.sin(a), z)
    lid = [(x, z) for x, z in side if z < f - .3] + [(.74, f - .30), (-.74, f - .30)]
    lid = sorted(set(lid), key=lambda p: math.atan2(p[1] - (f - 1), p[0] + .1))
    P.shape(wood, [(x, z) for x, z in lid], lambda x, z: up(x, z), two=True)
    P.leg(wood, (.60, .99, f - .62), up(.66, f - .66), .008)
    for x, z in ((-.62, f - .10), (.62, f - .10), (-.22, f - 1.55)):
        P.lathe(["brass", wood, wood, wood], [(.028, .06), (.045, .10), (.035, .20), (.06, .62), (.06, .68)], x, 0, z, n=8)
        P.cyl("brass", x - .015, .03, z, .03, .03, 8, axis="x", caps="01")
    P.box(wood, -.10, .10, .10, .15, f - .06, f + .10)
    for x in (-.08, .08):
        P.box(wood, x - .015, x + .015, .15, .66, f - .02, f + .01, skip="tb")
    for x in (-.05, 0, .05):
        P.box("brass", x - .012, x + .012, .06, .072, f, f + .18)


@part("piano_upright", "stage", mount="wall", tint=("wood",))
def piano_upright(P, wood="walnut", w=1.48, h=1.22, d=.62):
    """Upright piano against the wall."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(wood, -w / 2, w / 2, .10, h - .03, 0, .34)
    P.bev(wood, -w / 2 - .02, w / 2 + .02, h - .03, h, 0, .37, .008, "tb")
    P.box(shade(wood, .7), -w / 2, w / 2, 0, .10, .02, .33, skip="t")
    P.panel(wood, -w / 2 + .06, w / 2 - .06, .16, .58, .341, .07, .010, .02)
    P.panel(wood, -w / 2 + .06, w / 2 - .06, .80, h - .06, .341, .05, .008, .015)
    P.box(wood, -w / 2, w / 2, .58, .66, .34, d)
    for s in (-1, 1):
        x0, x1 = sorted((s * w / 2, s * (w / 2 - .10)))
        P.bev(wood, x0, x1, .66, .78, .34, d, .02, "t")
        P.leg(wood, (s * (w / 2 - .06), .04, d - .06), (s * (w / 2 - .06), .58, d - .06), .035, .045)
        P.box(wood, s * (w / 2 - .06) - .04, s * (w / 2 - .06) + .04, 0, .06, .30, d)
    _keys(P, -w / 2 + .11, w / 2 - .11, .71, .42, .57)
    P.box(wood, -w / 2 + .10, w / 2 - .10, .66, .73, .34, .42, skip="k")
    P.box("paper", -.2, .2, .84, 1.08, .352, .36, skip="k")
    for x in (-.06, .06):
        P.box("brass", x - .02, x + .02, .06, .07, .34, .46)


@part("stool_piano", "stage", tint=("fabric",))
def stool_piano(P, fabric="hide"):
    """Piano bench with a buttoned leather top."""
    P.solid(-.38, .38, 0, .50, -.17, .17)
    P.cushion(fabric, -.38, .38, .42, .50, -.17, .17, .025, .012)
    P.box("ebony", -.36, .36, .35, .44, -.155, .155, skip="t")
    P.feet("ebony", -.33, .33, -.13, .13, .36, .028, .020)
    P.seat(0, .50, 0, 0)


@part("drum_kit", "stage", tint=("shell",))
def drum_kit(P, shell="sign_red"):
    """Drum kit: bass, snare, toms, hi-hat, two cymbals and the stool. The audience is at +z."""
    P.solid(-.85, .85, 0, 1.1, -.75, .55)
    n = 16

    def drum(x, y, z, r, h, rx=0, axis="y"):
        with P.at(x, y, z, rx=rx):
            P.lathe(["chrome", shell, "chrome", "offwhite"], [(r * 1.03, 0), (r * 1.03, .022), (r * 1.03, h - .022), (r * 1.03, h), (0, h - .006)], 0, 0, 0, axis, n, caps="0")
    drum(0, .30, -.10, .28, .42, 0, "z")
    P.cyl("black", 0, .30, .315, .05, .002, 10, axis="z")
    for s in (-1, 1):
        P.leg("chrome", (s * .26, .25, .18), (s * .40, .005, .30), .009)
    drum(-.40, .55, -.40, .18, .15)
    drum(.48, .25, -.42, .20, .38)
    for x, r in ((-.18, .13), (.17, .15)):
        drum(x, .66, .00, r, .20, -18)
        P.tube("chrome", [(x, .72, .02), (0, .58, .06)], .010, 5)
    for x, z in ((-.40, -.40), (.48, -.42)):
        for a in range(3):
            with P.at(x, 0, z, ry=120 * a):
                P.tube("chrome", [(0, .25 if x < 0 else .30, .06 if x < 0 else .21), (0, 0, .22)], .008, 4)
    for x, y, z, r, t in ((-.62, .85, -.20, .17, 0), (-.58, 1.15, .22, .21, 12), (.66, 1.10, .10, .24, 14)):
        P.tube("chrome", [(x, .02, z), (x, y + .06, z)], .009, 5)
        for a in range(3):
            with P.at(x, 0, z, ry=120 * a + 20):
                P.tube("chrome", [(0, .30, .01), (0, .01, .24)], .007, 4)
        with P.at(x, y, z, rx=t):
            for q in ((0,) if t else (0, -.03)):
                P.lathe("brass", [(0, q - .004), (r, q)], n=14) if P.near else None
                P.lathe("brass", [(r, q), (.05, q + .012), (.03, q + .028), (0, q + .03)], n=14)
    P.cushion("black", -.16, .16, .46, .53, -.86, -.56, .03, .01)
    P.tube("chrome", [(0, .15, -.71), (0, .46, -.71)], .018, 6)
    for a in range(3):
        with P.at(0, 0, -.71, ry=120 * a):
            P.tube("chrome", [(0, .22, .02), (0, .01, .22)], .009, 4)


@part("podium_conductor", "stage", tint=("carpet",))
def podium_conductor(P, carpet="burgundy"):
    """Conductor's podium with a rail at the back and a step."""
    P.solid(-.6, .6, 0, .25, -.6, .6)
    P.box("black", -.6, .6, 0, .23, -.6, .6, skip="t")
    P.box(carpet, -.6, .6, .23, .25, -.6, .6)
    P.box("black", -.35, .35, 0, .12, .6, .85, skip="kt")
    P.box(carpet, -.35, .35, .12, .13, .6, .85, skip="k")
    P.tube("brass", [(-.55, .25, .55), (-.55, 1.15, .55), (.55, 1.15, .55), (.55, .25, .55)], .018, 6)


@part("desk_mixing", "stage", tint=("wood",))
def desk_mixing(P, wood="oak_dark", w=1.7):
    """Sound and lighting desk with faders, a rack at each end and two screens; the operator at -z."""
    P.solid(-w / 2, w / 2, 0, .95, -.40, .40)
    for s in (-1, 1):
        P.box(wood, *sorted((s * w / 2, s * (w / 2 - .04))), 0, .80, -.38, .38)
    P.box(wood, -w / 2, w / 2, .70, .74, -.40, .40)
    P.box(wood, -w / 2 + .04, w / 2 - .04, .15, .70, .30, .32)
    P.ext("charcoal", [(.30, .74), (-.36, .74), (-.36, .78), (-.10, .82), (.22, .98), (.30, .98)][::-1], -.62, .62, "x")
    if P.near:
        for i in range(24):
            x = -.58 + .05 * i
            P.poly("black", [(x + .004, .7862, -.32), (x - .004, .7862, -.32), (x - .004, .8172, -.12), (x + .004, .8172, -.12)])
            q = .25 + .5 * ((i * 7) % 5) / 5
            P.box(("pale", "sign_red", "sign_blue")[(i // 8) % 3], x - .010, x + .010, .785 + .032 * q, .800 + .032 * q, -.32 + .2 * q - .012, -.32 + .2 * q + .012, skip="b")
            for j in range(4):
                y, z = .835 + .035 * j, -.07 + .07 * j
                P.lathe(("pale", "sign_yellow", "sign_green", "pale")[j], [(.008, -.004), (.007, .012), (0, .012)], x, y, z, n=5)
    for s in (-1, 1):
        P.box("black", s * .34 - .015, s * .34 + .015, .98, 1.05, .24, .27)
        P.bev("black", s * .34 - .28, s * .34 + .28, 1.05, 1.38, .24, .27, .008)
        P.box("screen", s * .34 - .265, s * .34 + .265, 1.065, 1.365, .239, .24, only="k")


@part("speaker_floor", "stage")
def speaker_floor(P):
    """Loudspeaker on a tripod stand."""
    P.solid(-.3, .3, 0, 1.9, -.3, .3)
    for a in range(3):
        with P.at(ry=120 * a):
            P.tube("black", [(0, .55, .03), (0, .02, .48)], .013, 5)
    P.tube("black", [(0, .30, 0), (0, 1.35, 0)], .018, 6)
    _speaker(P, 1.35)


def _speaker(P, y, w=.36, h=.62, d=.34):
    P.bev("black", -w / 2, w / 2, y, y + h, -d / 2, d / 2, .02)
    P.lathe(["charcoal", "charcoal", "smoke"], [(.145, .002), (.135, .008), (.05, .003), (0, .012)], 0, y + .19, d / 2, "z", 14)
    P.lathe(["charcoal", "smoke"], [(.07, .002), (.03, .004), (0, .010)], 0, y + .46, d / 2, "z", 10)


@part("monitor_stage", "stage")
def monitor_stage(P):
    """Wedge loudspeaker on the stage floor, facing the performer at +z."""
    P.solid(-.3, .3, 0, .35, -.22, .22)
    P.ext("black", [(-.22, 0), (.22, 0), (.10, .34), (-.22, .34)], -.29, .29, "x")
    with P.at(0, .0, .22, rx=-19.4):
        P.lathe(["charcoal", "smoke"], [(.13, .002), (.05, .004), (0, .012)], -.10, .18, 0, "z", 14)
        P.lathe(["charcoal", "smoke"], [(.05, .002), (.02, .004), (0, .010)], .14, .18, 0, "z", 10)


@part("mic_stand", "stage")
def mic_stand(P):
    """Microphone on a stand."""
    P.solid(-.12, .12, 0, 1.5, -.12, .12)
    P.lathe("black", [(.14, 0), (.14, .012), (.02, .03)], n=14)
    P.tube("black", [(0, .02, 0), (0, 1.48, 0)], .009, 6)
    with P.at(0, 1.50, .0, rx=28):
        P.lathe(["black", "black", "steel", "steel"], [(.011, -.14), (.015, .02), (.024, .035), (.024, .06), (0, .082)], 0, 0, .0, "z", 8, caps="0")


@part("light_ghost", "stage")
def light_ghost(P):
    """The bare lamp left burning on an empty stage."""
    P.solid(-.2, .2, 0, 1.6, -.2, .2)
    P.lathe("black", [(.20, 0), (.20, .02), (.03, .05)], n=12)
    P.tube("black", [(0, .04, 0), (0, 1.55, 0)], .014, 6)
    P.lathe(["brass", "bulb", "bulb", "bulb"], [(.018, 1.55), (.018, 1.59), (.035, 1.63), (.030, 1.67), (0, 1.69)], n=8)
    for a in range(4):
        with P.at(ry=90 * a):
            P.tube("black", [(.02, 1.56, 0), (.055, 1.62, 0), (.045, 1.70, 0), (0, 1.73, 0)], .002 if P.near else .005, 3, caps=False)
    P.lamp(0, 1.64, 0, .8)


@part("flat_scenery", "stage", tint=("paint",))
def flat_scenery(P, paint="slate_blue", w=1.8, h=3.0):
    """Painted canvas flat with a window, braced behind (-z)."""
    P.solid(-w / 2, w / 2, 0, 2, -.7, .05)
    a, b, y0, y1 = -.35, .35, 1.0, 2.1
    for x0, x1, u, v in ((-w / 2, a, 0, h), (b, w / 2, 0, h), (a, b, 0, y0), (a, b, y1, h)):
        P.box(paint, x0, x1, u, v, 0, .02, only="f")
        P.box("linen", x0, x1, u, v, 0, .02, only="k")
    for x in (-w / 2, w / 2 - .06):
        P.box("pine", x, x + .06, 0, h, -.02, .0195)
    for y in (0, h - .06):
        P.box("pine", -w / 2 + .06, w / 2 - .06, y, y + .06, -.02, .0195, skip="lr")
    for x0, x1, u, v in ((a - .06, a, y0 - .06, y1 + .06), (b, b + .06, y0 - .06, y1 + .06), (a, b, y0 - .06, y0), (a, b, y1, y1 + .06), (-.02, .02, y0, y1), (a, b, 1.53, 1.57)):
        P.box("white", x0, x1, u, v, -.01, .035)
    P.leg("pine", (.5, 2.0, -.02), (.5, .05, -.70), .02)
    P.box("pine", .48, .52, .0, .05, -.72, -.0)
    P.bev("iron", .40, .60, .05, .12, -.70, -.50, .02)


@part("riser_choir", "stage")
def riser_choir(P, w=1.8):
    """Three-step choir riser with a rail at the back (-z)."""
    P.solid(-w / 2, w / 2, 0, .6, -.68, .68)
    for i in range(3):
        y, z = .20 * (i + 1), .68 - .45 * i
        P.box("charcoal", -w / 2, w / 2, y - .04, y, z - .45, z)
        for x in (-w / 2 + .05, w / 2 - .05):
            P.tube("steel", [(x, 0, z - .40), (x, y - .04, z - .40)], .014, 5, caps=False)
            P.tube("steel", [(x, 0, z - .05), (x, y - .04, z - .05)], .014, 5, caps=False)
    P.tube("steel", [(-w / 2 + .03, .60, -.66), (-w / 2 + .03, 1.62, -.66), (w / 2 - .03, 1.62, -.66), (w / 2 - .03, .60, -.66)], .018, 6)
    P.tube("steel", [(-w / 2 + .03, 1.1, -.66), (w / 2 - .03, 1.1, -.66)], .014, 5)


@part("camera_studio", "stage")
def camera_studio(P):
    """Television camera on a rolling pedestal; it looks to +z."""
    P.solid(-.4, .4, 0, 1.6, -.4, .4)
    for a in range(3):
        with P.at(ry=120 * a + 60):
            P.leg("charcoal", (0, .16, 0), (0, .10, .40), .04)
            P.cyl("black", -.03, .05, .38, .05, .06, 8, axis="x", caps="01")
    P.lathe(["charcoal", "steel", "charcoal"], [(.11, .10), (.10, .75), (.06, .76), (.06, 1.15)], n=12)
    P.tube("black", [(-.24, .85, -.05), (-.24, .87, .15), (0, .88, .24), (.24, .87, .15), (.24, .85, -.05), (0, .84, -.24)], .013, 5, closed=True)
    P.box("black", -.08, .08, 1.15, 1.24, -.12, .12)
    P.bev("charcoal", -.09, .09, 1.24, 1.50, -.24, .16, .015)
    P.lathe(["black", "black", "mirror"], [(.055, .16), (.07, .38), (.055, .38), (0, .36)], 0, 1.37, 0, "z", 12)
    P.bev("black", -.12, .12, 1.52, 1.68, -.20, -.17, .006)
    P.box("screen", -.11, .11, 1.53, 1.67, -.201, -.2, only="k")
    P.tube("black", [(.09, 1.20, -.10), (.13, 1.15, -.55)], .012, 5)


parts = family(__name__)
