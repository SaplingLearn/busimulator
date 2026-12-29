"""The auto row: the motor-car showrooms, their service ranges and garages, and the later service
stores along Commonwealth Avenue's west end (docs/plan-realism-pass.md, area auto_row).

build_ordinary() hands every wall of an "auto" building to walls(): it draws the walls on the main
mesh, what reads from the far side of the avenue on the detail tier and the rest on the close tier.
What stands where is written down per building in SPECS, wall by wall: a wall is cut into regions, a
region into equal bays, and each bay is one letter (see BAYS below). LOOKS hold the dress: piers,
frames, transoms, bulkheads, parapet.

Sources. That this was the auto row, the uses, years and storeys: BU's master plan notification form
(2022) and the Brookline Historical Society's list. The type itself (concrete frame, large openings
with steel sash, piers as pilasters, transoms of small or prism lites, metal roll-up doors in the old
vehicle openings, vehicle doors on the side walls) is published for auto rows in general. Which bay
holds what, pier material, colours and parapet ornament are recorded for none of these buildings
except 808 (the National Register form): they are generic for the type, and set so that neighbours
differ. Sizes are ESTIMATES from ordinary building practice.
"""
import itertools
import math
import random
import re

from . import kit as K
from . import land

G = None  # the generator's namespace, set by closeup.load()


def _c(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


TERRA, TERRA_WHITE, TERRA_GREY = "terracotta_dcd2bb", "terracotta_e0dacb", "terracotta_c6c3b8"
STONE_L, STONE_LL, STONE_G = "ashlar_cfc7b4", "ashlar_large_cbc2ae", "ashlar_bdb8ab"
CONC, CONC_PALE, CONC_CREAM = "precast_a9a59b", "precast_c9c5ba", "precast_d3cab4"

PLAIN = {n: _c(n[-6:]) for n in (TERRA, TERRA_WHITE, TERRA_GREY, STONE_L, STONE_LL, STONE_G, CONC, CONC_PALE, CONC_CREAM)}
PLAIN.update({
    # trims without joints of their own (the wall shader goes by the words in the names)
    "ar_trim_cream": _c("DCD2BB"), "ar_trim_white": _c("E2DDD0"), "ar_trim_stone": _c("CFC7B4"), "ar_trim_grey": _c("BDB8AB"),
    "ar_trim_lime": _c("CBC2AE"), "ar_trim_concrete": _c("A9A59B"), "ar_trim_brown": _c("7A5A48"),
    "ar_granite": _c("8C8A86"), "ar_granite_dark": _c("55544F"),
    # sashes and frames
    "ar_sash_black": _c("2B2B2A"), "ar_sash_green": _c("35423A"), "ar_sash_bronze": _c("4A3F35"), "ar_sash_grey": _c("6E726F"),
    "ar_sash_blue": _c("3C4A58"),
    # bulkheads: painted wood, tile, marble
    "ar_bulkhead_green": _c("2F463C"), "ar_bulkhead_black": _c("2C2C2C"), "ar_bulkhead_red": _c("5E2E27"), "ar_bulkhead_cream": _c("CFC5AC"),
    "ar_bulkhead_blue": _c("33465A"), "ar_tile_buff": _c("B7A482"), "ar_tile_dark": _c("3E4440"), "ar_tile_floor": _c("B9B2A2"),
    "ar_tile_brick": _c("8E5A45"),
    # vehicle doors, service doors
    "ar_roll_grey": _c("8E9290"), "ar_roll_dark": _c("4B4E4E"), "ar_roll_green": _c("4E6257"), "ar_roll_tan": _c("A39A86"),
    "ar_roll_white": _c("CFCFC9"), "ar_roll_blue": _c("46586C"), "ar_roll_red": _c("7A3A30"),
    "ar_door_grey": _c("6F7472"), "ar_door_green": _c("3B5246"), "ar_door_brown": _c("5A4334"), "ar_door_red": _c("73302A"),
    "ar_door_black": _c("2A2A2A"), "ar_door_blue": _c("35506B"), "ar_door_oak": _c("7A5230"),
    # prism transoms (ribbed glass tile, pale), awnings, blank signs
    "ar_prism": _c("AEB9B1"), "ar_prism_line": _c("7F8983"),
    "ar_awning_green": _c("3E5A4A"), "ar_awning_red": _c("7C3A34"), "ar_awning_navy": _c("37455C"), "ar_awning_sand": _c("B8A684"),
    "ar_awning_black": _c("33332F"),
    "ar_sign_black": _c("2E2E2C"), "ar_sign_green": _c("2F4A3E"), "ar_sign_red": _c("6A2C28"), "ar_sign_navy": _c("2E3B52"),
    "ar_sign_cream": _c("D6CDB6"), "ar_sign_grey": _c("7C7F7D"), "ar_sign_brown": _c("4C382C"),
    "ar_metal_white": _c("CDD0CF"), "ar_metal_grey": _c("8B9093"), "ar_metal_red": _c("8A3E34"), "ar_metal_blue": _c("44566A"),
    "ar_joint": _c("857F73"),
    # 808 since 2020: the canopy round the corner, the blank banners
    "ar_canopy_red": _c("B3272D"), "ar_shade": _c("D8D3C6"), "ar_banner_maroon": _c("7E1C2A"), "ar_banner_line": _c("D9D2C4"),
    # concrete farther and farther from the daylight (744)
    "ar_shade_1": _c("6E6B64"), "ar_shade_2": _c("4B4945"), "ar_shade_3": _c("2F2E2C"), "ar_shade_4": _c("1B1B1A"),
})

# ---- atlas rectangles: glass with its painted bars, in band pixels (x0, row0, x1, row1) ---------
SHOW3 = ("B_ORD_SHOW", (12, 23, 116, 56), (34 / 104, 71 / 104))       # three display lites
SHOW1 = ("B_ORD_SHOW", (49, 23, 81, 56), ())                          # its middle lite
SHOW2 = ("B_SHOP", (4, 14, 125, 57), (.5,))                           # two lites
LOBBY1 = ("B_CONCRETE_GROUND", (67, 14, 109, 62), ())                 # a clear lite with a lobby behind it
LITES8 = tuple((27 + 13 * k - 12) / 104 for k in range(7))             # the bars of a transom of eight small lites
SASH_RECT = (13, 10, 115, 50)                                         # the steel window of the two upper bands, frame included

BUILDINGS = set()      # filled from SPECS below

# ---- the dress ------------------------------------------------------------------------------------

BASE_LOOK = dict(
    wall="brick",            # the family of the walls: brick, buff or limestone
    pier="brick", pw=.72, pd=.10, dress="stone", pilasters=True,
    fascia="brick", fh=.86, frieze="sign", trim="ar_trim_cream", cornice=(.24, .16),
    d=.16, sash="ar_sash_black", lites="3", trans="8", th=.80, kb=.46, bulk="panel", bulkmat="ar_bulkhead_black",
    door="ar_door_black", metal="kit_brass", entry=2.35, deep=1.1, splay=.18, floor="ar_tile_floor",
    up="run", m=2, head="flat", sill="ar_trim_cream", usash=None, foot="ar_granite",
    parapet="panels", awning="ar_awning_green", sign="ar_sign_black", rim="kit_bronze", scallops=0,
    roll="ar_roll_grey", rollkind="slats", service="ar_door_grey", shead="soldier",
    lobby=False,             # a hall behind the main doors, not a shop
)


def look(base=None, **kw):
    out = dict(BASE_LOOK)
    out.update(base or {})
    out.update(kw)
    return out


CREAM = look(pier=TERRA, fascia=TERRA, dress="panel", trim="ar_trim_cream", sill="ar_trim_cream", frieze="ornament", bulk="tile",
             bulkmat="ar_tile_dark", sash="ar_sash_green", orn="shield")
WHITE = look(pier=TERRA_WHITE, fascia=TERRA_WHITE, dress="panel", trim="ar_trim_white", sill="ar_trim_white", frieze="lozenge",
             sash="ar_sash_black", orn="lozenge", bulk="panel", bulkmat="ar_bulkhead_green")
CAST = look(pier=STONE_L, fascia=STONE_L, dress="reeded", trim="ar_trim_stone", sill="ar_trim_stone", frieze="panels", sash="ar_sash_bronze",
            orn="roundel", bulk="panel", bulkmat="ar_bulkhead_cream", trans="prism", shead="flat")
BRICK = look(dress="brick", fascia="brick", frieze="soldier", trim="ar_trim_stone", sill="ar_trim_stone", orn="lozenge", trans="2")
STEEL = look(dress="brick", fascia="ar_sash_black", frieze="steel", fh=.60, cornice=(.12, .08), trim="ar_trim_grey", sill="ar_trim_grey",
             trans="8", orn="block", shead="steel")
GREY = look(pier=TERRA_GREY, fascia=TERRA_GREY, dress="panel", trim="ar_trim_grey", sill="ar_trim_grey", frieze="ornament", orn="rosette",
            sash="ar_sash_black", bulk="tile", bulkmat="ar_tile_buff", shead="flat")
FRAME = look(pier=CONC_CREAM, fascia=CONC_CREAM, dress="plain", trim="ar_trim_concrete", sill="ar_trim_concrete", frieze="panels", orn="block",
             sash="ar_sash_green", foot="ar_trim_concrete", head="none", shead="none", bulk="vent", bulkmat="ar_bulkhead_green")
METAL = look(pier="brick", fascia="ar_metal_white", dress="plain", frieze="metal", trim="ar_metal_grey", sill="ar_trim_concrete", fh=.95,
             cornice=(.10, .05), sash="kit_alum", lites="2", trans="none", kb=.40, bulk="tile", bulkmat="ar_tile_buff", up="ribbon", head="none",
             usash="ar_sash_black", door="kit_alum", metal="kit_steel", parapet="plain", pilasters=False, foot="ar_trim_concrete", shead="none",
             d=.14, deep=.9, splay=0.0, rollkind="sectional", roll="ar_roll_white", floor="ar_trim_concrete", orn=None)


# ---- the building being drawn ---------------------------------------------------------------------

class _Build:
    """What the parts below share: meshes, storey lines, the look, the wall's own brick."""

    def __init__(self, mesh, v, ctx, ys, y_eave, rim, spec):
        self.mesh, self.dm, self.m, self.ctx, self.v = mesh, mesh.detail, mesh.close, ctx, v
        self.ys, self.y_eave, self.rim, self.spec, self.lk = ys, y_eave, rim, spec, spec["look"]
        self.key = v.key.split("#")[0]
        self.rng = random.Random(G.h32(self.key + "|auto_row"))
        self.mat = G.facade_mats(v)[5]
        self.band = {"buff": G.B_ORD_UPPER_BUFF}.get(self.lk["wall"], G.B_ORD_UPPER)
        vb, vt = G.band_v(self.band)
        self.brick = K.Storey(K.Wall((0, 0), (3, 0)), 0, 3, (0.0, 1.0, vb, vt), self.mat).brick()
        self.wall = self.brick
        self.street = True
        if self.lk["wall"] == "limestone":
            self.wall = STONE_LL
        kind, _, hexa = self.brick.rpartition("_")
        if len(hexa) == 6 and kind:                      # the newer brick of a blocked opening
            c = tuple(max(0, min(255, round(x * f))) for x, f in zip(_c(hexa), (.89, .85, .83)))
            self.newer = G.plain_material("%s_%02x%02x%02x" % ((kind,) + c), c)
        else:
            self.newer = self.brick
        v.wall_mat = self.wall                           # the parapet in the brick of the storeys under it
        self.lip = getattr(v, "lip", None) or .12
        self.crowns = []        # stretches of cornice, joined round corners at the end
        self.work = G.shops_auto_schedule(ctx, v)
        self.lit0 = self.work and ("lit_soft", self.work[1], max(self.work[2], 22.3))      # shops and entrances: on till closing
        self.jit = None         # hours on and off later than that, and dark or not, of the bay in hand

    @property
    def edge(self):
        """The mesh of what closes the step between piers, shop band and set-back windows."""
        return self.mesh if self.lk.get("closed") else self.dm

    def of(self, name):
        """A material of the look: "brick" is the wall's own."""
        k = self.lk[name]
        return self.wall if k == "brick" else k

    def upper_light(self, floor):
        """(material, on, off) of an upper floor: offices and workrooms, dark after closing."""
        v = self.v
        if self.ctx.lit is None or v.use == "none":
            return None
        use, v.use = v.use, "office"
        plan = G._floor_plan(self.ctx, v, floor)
        v.use = use
        return ("lit_neutral" if floor % 2 else "lit_cool", plan[1], plan[2]) if plan and plan[0] else None


def _imul(a, b):
    return (a * b) & 0xffffffff


def _burns(w, u0, u1, y0, y1, o):
    """Does the game light this pane at night? It puts out four in ten of those that start above 1.2 m,
    by a hash of where they are (seedOf() and hash01() in src/citylights-windows.js, repeated here)."""
    (ax, ay), (bx, by) = w.at(u0, o), w.at(u1, o)
    near = lambda v: math.floor(v + .5) & 0xffffffff
    s = _imul(near(ax + bx), 73856093) ^ _imul(near(-(ay + by)), 19349663) ^ _imul(near(y0 + y1), 83492791) ^ _imul(near((u1 - u0) * 4), 2246822519)
    h = _imul(s ^ 0x9e3779b9, 374761393) ^ _imul((91 + 0x632be5ab) & 0xffffffff, 668265263) ^ _imul(1, 2246822519)
    h = _imul(h ^ (h >> 13), 1274126177)
    h = _imul(h ^ (h >> 15), 2654435761)
    return (h ^ (h >> 16)) / 4294967296 < .55


def _burning(w, u0, u1, y0, y1, o):
    """The pane, or a hand's breadth less of it, as the game will light it for certain; None if it never does."""
    few, e = [.04 * k for k in range(8)], .004           # e: a sum on the brink of the next number may go either way
    for i, j, k, l in sorted(itertools.product(few, few, few[:7], few[:4]), key=sum):
        t = (u0 + i, u1 - j, y0 + l, y1 - k)
        if t[1] - t[0] > .3 and _burns(w, *t, o) and all(_burns(w, t[0] + a, t[1] + b, t[2] + c, t[3] + c, o + d) for a, b, c, d in ((e, e, e, e), (-e, -e, -e, -e), (e, -e, e, -e), (-e, e, -e, e))):
            return t


def _light(A, w, u0, u1, y0, y1, o, plan, dark=.08):
    """The night light of one pane of glass. All the glass of one shop bay goes on and off together."""
    if not plan or u1 - u0 < .2 or (A.jit[2] if A.jit else A.rng.random() < dark):
        return
    on, off = A.jit[:2] if A.jit else (A.rng.random() * .3, A.rng.random() * .25)
    quads = [(u0 + .03, u1 - .03, y0 + .03, y1 - .03)]
    if plan is A.lit0 and y0 > 1.1:                       # a transom burns with its shop, in one piece or in two
        t = _burning(w, *quads[0], o + .006)
        for f in () if t or u1 - u0 < .8 else (.5, .42, .58, .34, .66):
            u = u0 + (u1 - u0) * f
            two = [_burning(w, u0 + .03, u, *quads[0][2:], o + .006), _burning(w, u, u1 - .03, *quads[0][2:], o + .006)]
            if all(two):
                quads = two
                break
        quads = [t] if t else quads
    for a, b, c, d in quads:
        G._lit_quad(A.ctx, w.at(0), w.at(w.L), w.n, o + .02, a / w.L, b / w.L, c, d, plan[0], [(plan[1] + on, plan[2] + off)])


def _pane(A, w, u0, u1, y0, y1, glass, i, o=0.0, plan=None, m=None, doors=(), head=0.0):
    """Glass with its painted bars (a crop of an atlas band) on the wall w, and its light. doors: spans
    that a door with its own light stands in up to head: lights add up, so this one stays clear of them."""
    band, (x0, r0, x1, r1), _ = glass
    n = getattr(G, band) if isinstance(band, str) else band
    N = G.NBANDS
    (m or A.mesh).wall(A.mat, w.at(u0, o), w.at(u1, o), y0, y1,
                       (i + x0 / G.TEX_W, i + x1 / G.TEX_W, (n + r1 / G.BAND_H) / N, (n + r0 / G.BAND_H) / N))
    for a, b in w.spans(doors, u0, u1) if doors else ((u0, u1),):
        _light(A, w, a, b, y0, y1, o, plan)
    for a, b in doors:
        if y1 - head > .25:
            _light(A, w, max(a, u0), min(b, u1), head, y1, o, plan)


def _run(A, w, u0, u1, k, band, i0, n, light=True):
    """n painted cells of one storey: brick piers with a window each. Returns the kit's Storey."""
    y0, y1 = A.ys[k], A.ys[k + 1]
    vb, vt = G.band_v(band)
    a, b = w.at(u0), w.at(u1)
    uv = (float(i0), float(i0 + n), vb, vt)
    A.mesh.wall(A.mat, a, b, y0, y1, uv)
    if light:
        v, use = A.v, A.v.use
        if use != "none":
            v.use = "office"
            G.light_windows(A.ctx, v, band, a, b, y0, y1, n, w.n, floor=k)
            v.use = use
    s = K.Storey(K.Wall(a, b), y0, y1, uv, A.mat)
    s.k = k
    return s


def _hole(A, w, mat, U0, U1, Y0, Y1, r, depth, back, reveal=None):
    """A plain piece of wall U0..U1, Y0..Y1 with a real opening r in it, `depth` deep, closed with
    `back` (None: open). Returns the Wall the door or window stands on."""
    M = A.mesh
    w.rect(M, mat, U0, r.u0, Y0, Y1)
    w.rect(M, mat, r.u1, U1, Y0, Y1)
    w.rect(M, mat, r.u0, r.u1, r.y1, Y1)
    w.rect(M, mat, r.u0, r.u1, Y0, r.y0)
    rv = reveal or mat
    for u, s in ((r.u0, 1), (r.u1, -1)):
        p = [(u, r.y0, 0), (u, r.y0, -depth), (u, r.y1, -depth), (u, r.y1, 0)]
        w.face(M, rv, p if s > 0 else p[::-1])
    w.face(M, rv, [(r.u0, r.y1, 0), (r.u1, r.y1, 0), (r.u1, r.y1, -depth), (r.u0, r.y1, -depth)][::-1])
    if r.y0 > Y0 + .001:
        w.face(M, rv, [(r.u0, r.y0, 0), (r.u1, r.y0, 0), (r.u1, r.y0, -depth), (r.u0, r.y0, -depth)])
    else:
        M.flat("shops_floor", [[w.at(r.u0), w.at(r.u1), w.at(r.u1, -depth), w.at(r.u0, -depth)]], max(r.y0, .015), True)
    if back:
        w.rect(M, back, r.u0, r.u1, r.y0, r.y1, -depth)
    return w.out(-depth)


# ---- piers, fascias, parapets -----------------------------------------------------------------------

def _reeds(m, w, u0, u1, y0, y1, n, mat):
    """Flutes: n hollows in darker, dirtier stone between fillets that stand out only 6 mm. Real hollows
    a hand's breadth apart turn to blotches where the shade in corners is worked out at half the
    picture's size."""
    s, c = (u1 - u0) / n, tuple(round(v * .80) for v in PLAIN[mat])
    dirt = G.plain_material(mat + "_flute", c)
    for j in range(n):
        x = u0 + s * (j + .5)
        w.rect(m, dirt, x - s * .27, x + s * .27, y0, y1, .002)
    for j in range(n + 1):
        x = u0 + s * j
        w.plan(m, mat, [(x - s * .24, 0), (x - s * .18, .006), (x + s * .18, .006), (x + s * .24, 0)], y0, y1, False, False)


def _pier(A, w, u0, u1, yF, idx, left=True, right=True):
    """One ground-storey pier: the block itself, then its foot, face and cap."""
    lk, m = A.lk, A.m
    pd, d, mat = lk["pd"], lk["d"], A.of("pier")
    P = w.box
    P(A.mesh, mat, u0, u1, -.2, yF, 0, pd, "f")
    P(A.edge, mat, u0, u1, -.2, yF, -d if left else 0, pd, "l")
    P(A.edge, mat, u0, u1, -.2, yF, -d if right else 0, pd, "r")
    wp, dress, W = w.out(pd), lk["dress"], u1 - u0
    foot, trim = lk["foot"], lk["trim"]
    if dress in ("panel", "reeded", "stone", "brick"):
        P(m, foot, u0 - .015, u1 + .015, 0, .42, pd, pd + .03, "flrt")
        w.bracket(m, foot, [(pd + .03, .42), (pd, .46)], u0 - .015, u1 + .015, caps=False)
    if dress == "base":                                   # 808: the granite at the foot of the piers
        P(A.dm, foot, u0 - .03, u1 + .03, -.2, GRANITE, pd, pd + .045, "flrt")
        w.bracket(m, foot, [(pd + .045, GRANITE), (pd, GRANITE + .05)], u0 - .03, u1 + .03, caps=False)
        K.joints(m, wp, (), [GRANITE + .62 * j for j in range(1, int((yF - GRANITE) / .62) + 1)], u0, u1, mat="ar_joint", width=.012, o=.003)
    if dress not in ("plain", "none"):
        cap = w.returns(u0, u1, pd)
        K.sweep(m, cap, K.string_profile(.15, .05, 1), trim, y=yF - .16, ends=False)
    if dress == "panel":
        K.panel(m, wp, K.Rect(u0 + .10, u1 - .10, .62, yF - .62), mat, raise_=.022, edge=.05)
        if lk["orn"]:
            K.ornament(m, wp, (u0 + u1) / 2, yF - .38, min(.32, W * .5), lk["orn"], trim, effort=1)
    elif dress == "reeded":
        _reeds(m, wp, u0 + .06, u1 - .06, .66, yF - .30, 5, trim)
    elif dress == "stone":
        K.joints(m, wp, (), [.46 + .56 * j for j in range(1, int((yF - .7) / .56) + 1)], u0, u1, mat="ar_joint", width=.01, o=.003)
    elif dress == "brick":
        P(m, trim, u0 + .06, u1 - .06, 1.5, 1.72, pd, pd + .03, "flrtb")          # a cast-stone block let into the brick
        P(m, trim, u0 - .012, u1 + .012, yF - .42, yF - .16, pd, pd + .025, "flrb")
        if lk["orn"]:
            K.ornament(m, w.out(pd + .025), (u0 + u1) / 2, yF - .29, .2, lk["orn"], trim, effort=1)
    elif dress == "plain":
        P(m, foot, u0 - .01, u1 + .01, 0, .22, pd, pd + .02, "flrt")
        P(m, trim, u0, u1, yF - .025, yF, pd, pd + .012, "fb")


def _fascia(A, w, ua, ub, yF, piers, opens, toks, wrap=(0.0, 0.0)):
    """The band over the shop: the block on the main mesh, a cornice for the distance, then its
    lower moulding, joints and what is let into it."""
    lk, m = A.lk, A.m
    g, pd, d, mat = A.ys[1], lk["pd"], lk["d"], A.of("fascia")
    a, b = ua - wrap[0], ub + wrap[1]
    w.box(A.mesh, mat, a, b, yF, g, 0, pd, "f")
    w.box(A.dm, mat, a, b, yF, g, 0, pd, "lr")
    w.box(A.edge, mat, a, b, yF, g, -d, pd, "b")
    ch, cd = lk["cornice"]
    A.crowns.append((w.at(ua), w.at(ub), pd, g + .04 - ch, ch, cd, lk["trim"]))
    wp, top = w.out(pd), g - ch
    kind = lk["frieze"]
    if kind == "metal":
        n = max(1, round((ub - ua) / 1.25))
        K.joints(m, wp, [ua + (ub - ua) * j / n for j in range(1, n)], (), ua, ub, yF + .03, top, mat="ar_metal_grey", width=.018, o=.005)
        w.box(m, "ar_metal_grey", a, b, yF, yF + .05, pd, pd + .02, "ftb")
        return
    if kind == "steel":                                   # an exposed lintel: two flanges and the bolts through it
        w.box(m, mat, a, b, yF, yF + .035, pd - .02, pd + .06, "ftb")
        w.box(m, mat, a, b, top - .035, top, pd - .02, pd + .06, "ftb")
        n = max(2, round((ub - ua) / 1.35))
        for j in range(n):
            K.ornament(m, wp, ua + (ub - ua) * (j + .5) / n, (yF + top) / 2, .15, "rosette", "ar_sash_bronze" if mat == "ar_sash_black" else mat, d=.03, petals=6, effort=0)
        return
    K.sweep(m, [w.at(ua), w.at(ub)], K.string_profile(.10, .04, 1), lk["trim"], y=yF, out=pd)
    K.joints(m, wp, [u for p in piers for u in p], (), ua, ub, yF + .1, top, mat="ar_joint", width=.01, o=.003)
    mid, hh = (yF + .1 + top) / 2, top - yF - .1
    if hh < .16:
        return
    if kind == "soldier":
        _soldiers(m, wp, A.wall, a, b, yF + .11)
    for j, (p0, p1) in enumerate(piers):
        if kind in ("ornament", "lozenge") and lk["orn"]:
            K.ornament(m, wp, (p0 + p1) / 2, mid, min(.34, hh * .9), "rosette" if kind == "ornament" else "lozenge", lk["trim"], effort=1)
    if kind in ("panels", "lozenge", "ornament"):
        for (u0, u1), t in zip(opens, toks):
            if "n" in t[1] or "g" in t[1] or hh < .2:
                continue
            K.panel(m, wp, K.Rect(u0 + .12, u1 - .12, yF + .14, top - .05), mat, raise_=.018, edge=.045, effort=1)


def _signs(A, w, u0, u1, yF, opts, i):
    """A tenant's blank sign panel on the fascia, its lamps, an awning, a blade sign: no lettering."""
    lk, m, pd = A.lk, A.m, A.lk["pd"]
    wp = w.out(pd)
    ch = lk["cornice"][0]
    hh = A.ys[1] - ch - yF - .1
    mats = lk["sign"] if isinstance(lk["sign"], tuple) else (lk["sign"],)
    if "n" in opts or "g" in opts:
        W = min(u1 - u0 - .3, (3.2, 4.2, 3.7)[i % 3])
        c = (u0 + u1) / 2
        r = K.Rect(c - W / 2, c + W / 2, yF + .12, yF + .12 + min(.62, hh - .03))
        K.sign_panel(A.dm, wp, r, mats[i % len(mats)], lk["rim"], .07, effort=1)
        if "g" in opts:
            for k in range(2 if W < 4 else 3):
                n = 2 if W < 4 else 3
                K.gooseneck(m, wp, r.u0 + W * (k + .5) / n, A.ys[1] + .16, reach=.62, drop=.02, mat="kit_black", effort=1)
    if "a" in opts:
        aw = lk["awning"] if isinstance(lk["awning"], tuple) else (lk["awning"],)
        y = min(yF - .05, 3.35)
        K.awning(A.dm, w, u0 + .04, u1 - .04, y, proj=.95, drop=min(.72, y - 2.5), valance=.2, mat=aw[i % len(aw)], effort=0)
        wa = w.out(.95)                                   # its front bar and the stitching of the blank valance
        yb = y - min(.72, y - 2.5)
        K.tube(m, wa, [(u0 + .02, yb, .012), (u1 - .02, yb, .012)], K.round_section(.016, 4), "kit_steel")
        w.rect(m, "ar_trim_white", u0 + .05, u1 - .05, yb - .17, yb - .155, .953)
        for u in (u0 + .1, u1 - .1):                       # the arms
            K.tube(m, w, [(u, yb - .05, .03), (u, yb - .02, .93)], K.round_section(.014, 4), "kit_steel", caps=False)
    if "b" in opts:
        K.blade_sign(m, wp, u0 - lk["pw"] / 2, min(yF + .1, 3.7), width=.75, h=.62, mat=mats[(i + 1) % len(mats)], effort=1)


def _crowns(A):
    """The cornices over the shops, mitred round the corners where two of them meet."""
    todo = list(A.crowns)
    while todo:
        run = [todo.pop(0)]
        grown = True
        while grown:
            grown = False
            for q in todo:
                if q[2:] != run[0][2:]:
                    continue
                if G.dist(q[0], run[-1][1]) < .05:
                    run.append(q)
                elif G.dist(q[1], run[0][0]) < .05:
                    run.insert(0, q)
                else:
                    continue
                todo.remove(q)
                grown = True
                break
        line = [run[0][0]] + [q[1] for q in run]
        _, _, pd, y, h, d, mat = run[0]
        K.sweep(A.dm, line, K.cornice_profile(h, d, 1), mat, y=y, out=pd)
        if h > .2:                                        # its stones, and a small bed mould under it
            K.sweep(A.m, line, K.ogee(.07, .035), mat, y=y - .07, out=pd, ends=False)


def _parapet(A, w, ua, ub, marks, kind=None, y1=None, skip=()):
    """What is laid into the brick above the top storey. marks: the places of the bay lines; skip: the
    bays that keep it plain (lamps over a sign stand there)."""
    lk, m = A.lk, A.m
    kind = kind or lk["parapet"]
    y0, top = A.y_eave, (y1 or A.rim) - .34
    trim, h = lk["trim"], top - A.y_eave
    if A.party:                                          # the roof has no parapet along a neighbour's wall: here he ends
        cap = getattr(A.v, "trim_mat", None) or G.CORNICE_MAT[G.facade_mats(A.v)[4]]
        w.box(A.mesh, A.wall, ua, ub, y0, A.rim - .30, -.24, 0, "fk")
        w.box(A.mesh, cap, ua, ub, A.rim - .32, A.rim, -.26, A.lip, "flrktb")
    n = max(1, round((ub - ua) / 1.4))                   # joints in the coping
    K.joints(m, w.out(A.lip), [ua + (ub - ua) * j / n for j in range(1, n)], (), ua, ub, A.rim - .32, A.rim, mat="ar_joint", width=.012, o=.004)
    w.rect(A.dm, A.wall, ua, ub, y0 - .05, y0 + .05, -.015)     # behind the join of storey and parapet: no light through it
    if h < .45:
        return
    cells = [(a + .34, b - .34) for j, (a, b) in enumerate(zip(marks, marks[1:])) if b - a > 1.6 and j not in skip]
    mid = (y0 + top) / 2
    if kind == "panels":                                  # sunk panels with a raised brick border
        for a, b in cells:
            K.panel(m, w, K.Rect(a, b, y0 + .14, top - .12), A.wall, raise_=.04, edge=.11, effort=1)
    elif kind == "lozenge":
        for a, b in cells:
            K.ornament(m, w, (a + b) / 2, mid, .46, "lozenge", trim, d=.04, effort=1)
            for s0, s1 in ((a, (a + b) / 2 - .5), ((a + b) / 2 + .5, b)):
                w.box(m, A.wall, s0, s1, mid - .035, mid + .035, 0, .025, "ftb")
    elif kind == "shield":
        k = len(cells) // 2 if len(cells) % 2 else None
        for j, (a, b) in enumerate(cells):
            if j == k:
                K.ornament(m, w, (a + b) / 2, mid, min(.8, h * .9), "cartouche", trim, d=.08, effort=1)
            else:
                K.panel(m, w, K.Rect(a, b, y0 + .16, top - .14), trim, raise_=.03, edge=.05, field=A.wall, effort=1)
        if k is None and cells:
            K.ornament(m, w, (ua + ub) / 2, mid, min(.8, h * .9), "shield", trim, d=.08, effort=1)
    elif kind == "tablets":
        for a, b in cells:
            c = (a + b) / 2
            K.panel(m, w, K.Rect(max(a, c - .9), min(b, c + .9), y0 + .16, top - .12), trim, raise_=.035, edge=.06, fielded=True, effort=1)
    elif kind == "diamonds":
        w.box(m, A.wall, ua, ub, y0 + .1, y0 + .17, 0, .03, "ftb")
        w.box(m, A.wall, ua, ub, top - .15, top - .08, 0, .03, "ftb")
        c = max(1, round((ub - ua) / 1.5))
        for j in range(c):
            K.ornament(m, w, ua + (ub - ua) * (j + .5) / c, mid, .3, "lozenge", A.wall, d=.03, effort=0)
    elif kind == "blocks":
        for u in marks:
            q = min(max(u, ua + .3), ub - .3)
            w.box(m, trim, q - .22, q + .22, y0 + .12, top - .1, 0, .05, "flrb")
            K.ornament(m, w.out(.05), q, mid, .28, "roundel", trim, effort=1)
        w.box(m, A.wall, ua, ub, top - .1, top - .03, 0, .03, "ftb")
    elif kind == "plain":
        w.box(m, A.wall, ua, ub, y0 + .04, y0 + .11, 0, .022, "ftb")


# ---- the bays of a shop front ---------------------------------------------------------------------

DOOR_H = 2.13
GRANITE = 1.6                         # m: how far the granite of 808 goes up its piers (LOOKED AT: about to the shoulders of who walks past)


def _glazing(A, back, u0, u1, yF, i, lites=None, doors=(), plan=None, kb=None, top=None, head=None):
    """Display glass between two piers: one painted sheet and the bulkhead on the main mesh, so that one
    light burns behind display and transom; frame, glazing beads, transom bars and what the bulkhead
    is made of on the close tier. top: how high the sheet goes, when that is not the frame's yF. head: the
    top of the doors, when that is not the transom bar."""
    lk, m, M = A.lk, A.m, A.mesh
    kb = lk["kb"] if kb is None else kb
    trans, W = lk["trans"], u1 - u0
    lites = lites or lk["lites"]
    if W < 1.5:
        lites = "1"
    elif W < 2.9 and lites in "36":
        lites = "2"
    yT = yF - lk["th"] if trans != "none" else yF
    for a, b in back.spans(doors, u0, u1):
        back.rect(M, lk["bulkmat"], a, b, -.2, kb, .012)
    for a, b in doors:
        back.rect(M, "ar_sash_black", a, b, -.2, kb, -.004)
    plan = A.lit0 if plan is None else plan
    halves = 2 if lites in "46" else 1
    glass = {"1": SHOW1, "2": SHOW2, "3": SHOW3, "4": SHOW2, "6": SHOW3}[lites]
    bars = []
    for h in range(halves):
        a, b = u0 + W * h / halves, u0 + W * (h + 1) / halves
        yt = top or (yT if trans == "prism" else yF)
        if glass is SHOW2 and lk["sash"].startswith("kit_"):       # pale metal does not hide a dark painted bar
            for k, lite in enumerate(((5, 14, 60, 57), (69, 14, 124, 57))):
                _pane(A, back, a + (b - a) * k / 2, a + (b - a) * (k + 1) / 2, kb, yt, ("B_SHOP", lite, ()), i * 2 + h + k, 0.0, plan, M, doors, head or yT)
        else:
            _pane(A, back, a, b, kb, yt, glass, i * 2 + h, 0.0, plan, M, doors, head or yT)
        bars += [(h + f) / halves for f in glass[2]] + ([1 / halves] if h + 1 < halves else [])
    if trans in ("8", "2"):
        back.rect(A.dm, lk["sash"], u0, u1, yT - .03, yT + .03, .02)        # the transom bar, for the distance
    if trans == "prism":
        back.rect(M, "ar_prism", u0, u1, yT, yF)
        _light(A, back, u0 + .05, u1 - .05, yT, yF, 0.0, plan)
    sash = lk["sash"]
    r = K.Rect(u0, u1, 0.0, yF)
    posts = sorted(bars + [(u - u0) / W for d in doors for u in d if u0 + .2 < u < u1 - .2])      # an upright at the side of a door
    K.storefront(m, back, r, mat=sash, mullions=posts, transom=yT if trans != "none" else None, bulkhead=kb, base=lk["bulkmat"], bar=.05,
                 proud=.085, beads=not doors, doors=doors, effort=2)
    if trans == "8":
        K.muntins(m, back, K.Rect(u0, u1, yT + .03, yF - .05), [u0 + W * (h + f) / halves for h in range(halves) for f in LITES8], [],
                  sash, o=.03, width=.026, effort=1)
    elif trans == "2":
        K.muntins(m, back, K.Rect(u0, u1, yT + .03, yF - .05), [u0 + W * f for f in bars], [], sash, o=.05, width=.04, effort=1)
    elif trans == "prism":                                # ribbed tile: the leading of its squares
        n = max(4, round(W / .42))
        K.muntins(m, back, K.Rect(u0, u1, yT + .03, yF - .05), [u0 + W * j / n for j in range(1, n)], [(yT + yF) / 2], "ar_prism_line", o=.022, width=.016, effort=1)
        for j in range(1, 8):
            if j != 4:
                y = yT + (yF - yT) * j / 8
                back.rect(m, "ar_prism_line", u0 + .05, u1 - .05, y - .005, y + .005, .014)
    if kb > .3 and lk["bulk"] == "tile":
        for a, b in back.spans(doors, u0, u1):
            n = max(1, round((b - a) / .3))
            K.joints(m, back, [a + (b - a) * j / n for j in range(1, n)], [kb * j / 3 for j in (1, 2)], a, b, .02, kb - .06, mat="ar_joint", width=.008, o=.068)
    elif kb > .3 and lk["bulk"] == "vent":
        for a, b in back.spans(doors, u0, u1):
            if b - a > 1.2:
                c = (a + b) / 2
                K.louvre(m, back.out(.052), K.Rect(c - .4, c + .4, .12, kb - .12), mat=sash, pitch=.06, rim=.03, depth=.02, effort=1)
    return yT


class _Bare:
    """A tier that takes everything but the kit's plain door glass: _door_glass() hangs a pane there."""

    def __init__(self, m):
        self._m = m

    def __getattr__(self, name):
        f = getattr(self._m, name)
        return (lambda mat, *a, **k: None if mat == "glass_dark" else f(mat, *a, **k)) if callable(f) else f


def _door_glass(A, w, panes, y1, o, i=0):
    """The glass of a door with its sidelights and transom, on the main mesh, just behind the faces of
    stiles and frame: each pane [u0, u1, foot, top or else y1] is a piece of one painted sheet, so that
    one room is seen behind the whole door and one light burns there. o: the face of the leaves."""
    u0, u1, y0 = panes[0][0], panes[-1][1], min(p[2] for p in panes)
    band, (x0, r0, x1, r1), _ = LOBBY1 if A.lk.get("lobby") and u1 - u0 > 2.3 else SHOW1
    n, N, o = getattr(G, band), G.NBANDS, o - .010
    at = lambda y: (n + (r1 + (r0 - r1) * (y - y0) / (y1 - y0)) / G.BAND_H) / N
    for a, b, foot, *top in panes:
        ua, ub = (i + (x0 + (x1 - x0) * (u - u0) / (u1 - u0)) / G.TEX_W for u in (a, b))
        A.mesh.wall(A.mat, w.at(a, o), w.at(b, o), foot, *(top or [y1]), (ua, ub, at(foot), at(*(top or [y1]))))
    _light(A, w, u0, u1, y0, y1, o, A.lit0, 0.0)


def _leaf_glass(style):
    """(foot, head) of the glass in a leaf of that style."""
    ys = [q[:2] for q in (K.LEAVES[style] if isinstance(style, str) else style)[1] if q[3] == "glass"]
    return min(q[0] for q in ys), max(q[1] for q in ys)


def _bank(A, w, c, plan, y, style, i=0, leaf=.91, height=DOOR_H, side=.5, transom=0.0, o=.03, mat=None, metal=None, frame=None):
    """kit.door_bank() centred at c with its glass, a kick plate on every leaf and the street number over
    the leaf nearest the middle. Returns its Rect."""
    lk, m, j = A.lk, A.m, .055
    q = K.door_bank(_Bare(m), w, c, plan, y, leaf, height, side=side, transom=transom, style=style, mat=mat or lk["door"], frame_mat=frame or lk["sash"],
                    metal=metal or lk["metal"], handle="pull", o=o, effort=2, far=_Bare(A.dm))
    g0, g1 = _leaf_glass(style)
    k, x, panes, leaves = height / 2.13, q.u0, [], []
    for what in plan:
        x += j
        if what == "s":
            panes.append((x, x + side, y + .15))
            x += side
            continue
        for n in range(int(what)):
            a = x + n * (leaf + .006)
            panes.append((a, a + leaf, y + .012 + g0 * k))
            leaves.append((a, a + leaf))
        x += int(what) * leaf + (.006 if what == "2" else 0)
    _door_glass(A, w, panes, q.y1 - j if transom else y + g1 * k, o, i)
    if g0 < .5:                                            # not on a leaf with a solid foot
        for a, b in leaves:
            K.kick_plate(m, w, a, b, y + .02, min(.2, g0 - .07), o)
    a, b = min(leaves, key=lambda p: (abs((p[0] + p[1]) / 2 - c - .01)))
    if transom:
        A.number(w, (a + b) / 2, y + height + j + max(.12, transom / 2), o=o + .012)
    return q


def _shop_door(A, back, u, yT, i, plate=False, style=None, leaves=1, awning=False):
    """A door in the glass line: glazed leaf, transom light, pull, closer, threshold, its number."""
    lk = A.lk
    t = yT - .02 - DOOR_H - .055 * 2 - .02
    style = style or ("alum" if lk["sash"].startswith("kit_") else ("glazed", K.grid(1, 2, .10, .30, None, "glass"), "entrance")[i % 3])
    if isinstance(style, tuple):
        style = (.11, [(.24, .74, 1, "panel"), (.88, 2.0, 1, "glass")])
    q = K.door(_Bare(A.m), back, u, .02, .91, DOOR_H, leaves, style, lk["door"], lk["sash"], transom=t if t > .2 else 0.0, handle="pull", metal=lk["metal"],
               kick=True, closed_by=True, hand="lr"[i % 2], o=.05, effort=2, far=_Bare(A.dm))
    K.threshold(A.m, back, u - .55, u + .55, .015, d=.12, h=.02)
    y0, y1 = _leaf_glass(style)
    _door_glass(A, back, [(u - .455, u + .455, .032 + y0)], q.y1 - .055 if t > .2 else .032 + y1, .05, i)
    if plate:
        A.number(back, u, 1.84 if awning else q.y1 - (t / 2 if t > .2 else .2), o=.06)       # under an awning: on the glass of the leaf
    return q


def _entry(A, w, back, u0, u1, yF, i, where, opts=""):
    """The set-back way in between display windows: glass returns on their bulkheads, tiled floor,
    a ceiling lamp and a pair of glazed doors under a transom."""
    lk, M, m = A.lk, A.mesh, A.m
    d, deep, splay, sash = lk["d"], lk["deep"], lk["splay"], lk["sash"]
    W, ew = u1 - u0, min(lk["entry"], u1 - u0)
    if W - ew < 1.4:
        where, ew = "c", W if W - ew < .9 else ew
    e0 = {"l": u0 + (.0 if W - ew < 2.2 else .55), "r": u1 - ew - (.0 if W - ew < 2.2 else .55)}.get(where, (u0 + u1 - ew) / 2)
    e1 = e0 + ew
    trans = lk["trans"]
    yT = yF - lk["th"] if trans != "none" else min(yF, 2.95)
    kb = lk["kb"]
    keep = dict(lk)
    # the glass left and right of the way in, and the transom that runs on over it
    A.lk = {**lk, "trans": "none"}
    for a, b in ((u0, e0), (e1, u1)):
        if b - a > .3:
            _glazing(A, back, a, b, yT if trans != "none" else yF, i * 3 + (a > u0), top=yF if trans in ("8", "2") else None, lites="1" if b - a < 1.7 else "2" if b - a < 3.4 else "3")
    A.lk = lk = keep
    if trans != "none":
        halves = 2 if W > 6.5 else 1
        for h in range(halves):
            a, b = u0 + W * h / halves, u0 + W * (h + 1) / halves
            if trans == "prism":
                back.rect(M, "ar_prism", a, b, yT, yF)
                _light(A, back, a + .05, b - .05, yT, yF, 0.0, A.lit0)
                n = max(3, round((b - a) / .42))
                K.muntins(m, back, K.Rect(a, b, yT + .03, yF - .05), [a + (b - a) * j / n for j in range(1, n)], [(yT + yF) / 2], "ar_prism_line", o=.022, width=.016, effort=1)
            else:
                K.muntins(m, back, K.Rect(a, b, yT + .03, yF - .05), [a + (b - a) * f for f in (LITES8 if trans == "8" else (.5,))], [], sash, o=.03, width=.03, effort=1)
        if trans != "prism":                              # the glass over the way in itself
            a, b = e0 if e0 - u0 > .3 else u0, e1 if u1 - e1 > .3 else u1
            _pane(A, back, a, b, yT, yF, SHOW2, i * 2, 0.0, A.lit0, M)
            back.rect(A.dm, sash, u0, u1, yT - .03, yT + .03, .02)
        for y in (yT, yF - .05):
            back.box(m, sash, u0, u1, y - (.045 if y == yT else 0), y + .05, 0, .085, "fb")
        if halves == 2:
            back.box(m, sash, (u0 + u1) / 2 - .025, (u0 + u1) / 2 + .025, yT, yF, 0, .08, "flr")
    elif yF - yT > .05:                                    # the glass goes on up over a lower way in
        _pane(A, back, e0, e1, yT, yF, ("B_ORD_SHOW", (49, 24, 81, 24 + 32 * min(1.0, (yF - yT) / 2)), ()), i * 2, 0.0, A.lit0, M)
        for y in (yT, yF - .05):
            back.box(m, sash, e0, e1, y, y + .05, 0, .085, "ftb")
    # the recess
    q0, q1 = back.at(e0 + splay, -deep), back.at(e1 - splay, -deep)
    M.flat("shops_floor", [[back.at(e0, d), back.at(e1, d), q1, q0]], .02, True)
    M.flat(lk["trim"], [[back.at(e0), back.at(e1), q1, q0]], yT, False)
    pier = A.of("pier")
    for near, far, inner, u in ((back.at(e0), q0, e0 > u0 + .3, e0), (back.at(e1), q1, e1 < u1 - .3, e1)):
        rw = K.Wall(near, far, n=(back.eu if u == e0 else (-back.eu[0], -back.eu[1])))
        if inner and rw.L > .5:
            rw.rect(M, lk["bulkmat"], 0, rw.L, -.2, kb, .012)
            _pane(A, rw, 0, rw.L, kb, yT, SHOW1, i * 3 + 7, 0.0, A.lit0, M)
            K.storefront(m, rw, K.Rect(0, rw.L, 0, yT), mat=sash, mullions=0, bulkhead=kb, base=lk["bulkmat"], proud=.05, beads=True, effort=2)
            back.box(m, sash, u - .03, u + .03, 0, yT, 0, .088, "flr")          # the corner post
        else:
            rw.rect(M, pier, 0, rw.L, -.2, yT)
    bw = K.Wall(q0, q1, n=back.n)
    bw.rect(M, sash, 0, bw.L, -.2, yT)
    t = yT - .03 - DOOR_H - .055 * 3
    leaf = lk.get("leaf", .91)
    pair = bw.L > 2.02
    plan = lk.get("plan") or ("s2s" if bw.L > 3.0 else "2" if pair else "1s" if bw.L > 1.55 else "1")
    side = min(.5, (bw.L - .91 - .2) if plan == "1s" else .5)
    _bank(A, bw, bw.L / 2, plan, .025, "alum" if sash.startswith("kit_") else "entrance", i * 2, leaf, side=side, transom=t if t > .22 else 0.0)
    bw.box(m, "kit_steel", bw.L / 2 - .95, bw.L / 2 + .95, .02, .035, .0, .14, "ft")
    if "k" in opts:                                       # a flat metal canopy over the way in
        c, hw = (e0 + e1) / 2, min(ew / 2 + .3, 2.6)
        K.canopy(M, w, c - hw, c + hw, min(yT, 3.0), depth=1.15, thick=.16, mat=sash, edge=lk["rim"], seams=1.2, soffit=None, lines=0, lamps=3, rods=2, ctx=A.ctx, small=m)
    # a border of dark tile round the floor, a lamp in the ceiling, a card reader
    for a, b, c, e in ((.10, .16, .06, deep - .05), (ew - .16, ew - .10, .06, deep - .05)):
        s = splay
        M2 = [back.at(e0 + a + (s if a < 1 else 0) * 0, -c), back.at(e0 + b, -c), back.at(e0 + b + (s if a < 1 else -s), -e), back.at(e0 + a + (s if a < 1 else -s), -e)]
        m.flat("ar_tile_dark", [M2], .024, True)
    m.flat("ar_tile_dark", [[back.at(e0 + .10, d - .16), back.at(e1 - .10, d - .16), back.at(e1 - .10, d - .22), back.at(e0 + .10, d - .22)]], .024, True)
    K.downlight(m, back, (e0 + e1) / 2, -deep * .5, yT, r=.11, rim=sash, ctx=A.ctx, on=16.4, off=24.5)


def _portal(A, w, u0, u1, yF, i, plan="2"):
    """The street door of the offices upstairs: a doorway of its own in a masonry bay."""
    lk, m, M = A.lk, A.m, A.mesh
    c, hw = (u0 + u1) / 2, 1.0 if plan == "2" else 1.54
    mat, yH = A.of("pier"), min(yF - .35, 3.05)
    side = (u1 - u0) / 2 - hw
    r = K.Rect(c - hw, c + hw, -.2, yH)
    bk = _hole(A, w, mat, u0, u1, -.2, yF, r, .75, lk["sash"], reveal=lk["trim"])
    t = yH - .03 - DOOR_H - .055 * 3
    _bank(A, bk, c, plan, .02, "entrance", i * 2, side=.48, transom=max(0.0, t))
    K.trim(m, w, K.around(K.Rect(c - hw, c + hw, 0, yH)), K.orders_profile([(.09, .05), (.14, .11)]), lk["trim"])
    w.box(A.dm, lk["trim"], c - hw - .3, c + hw + .3, yH + .23, yH + .33, 0, .2, "flrb")
    K.sweep(m, w.part(c - hw - .27, c + hw + .27), K.ogee(.07, .05), lk["trim"], y=yH + .16, out=.1)
    for s in (-1, 1):
        u = c + s * (hw + .42)
        if side > .7:
            K.lantern(m, w, u, 2.25, mat=lk["sash"], h=.46, o=.2, effort=2)
            K.glow(A.ctx, w, K.Rect(u - .08, u + .08, 2.12, 2.36), o=.315)
    if side > .5:
        K.intercom(m, w, c + hw + .34, 1.42, effort=2)
    K.downlight(m, w, c, -.38, yH, r=.1, rim=lk["sash"], ctx=A.ctx, on=16.4, off=24.5)
    if side > 1.75:                                       # a narrow window on each side
        for a, b in ((u0 + .45, c - hw - .75), (c + hw + .75, u1 - .45)):
            _window(A, w, a, b, 1.0, min(yF - .35, 3.1), i * 2 + (a > c), sash="show", head="flat" if A.of("pier") != A.wall else None)


def _soldiers(m, w, brick, u0, u1, y, h=.225, o=.008):
    """A course of bricks on end, flush with the wall: every second one a shade darker, which draws
    their edges for half the triangles that joints cost."""
    unit, joint = K._units(brick)
    c = [(p + q) / 2 for p, q in zip(G.PLAIN[unit], G.PLAIN[brick])]     # as weathered as the wall round it
    unit, dark = (G.plain_material(unit + n, tuple(round(v * k) for v in c)) for n, k in (("_end", .97), ("_dark", .84)))
    n = max(1, round((u1 - u0) / (2 * K.COURSE)))
    s = (u1 - u0) / n
    w.rect(m, unit, u0, u1, y, y + h, o)
    w.rect(m, joint, u0, u1, y + h - .01, y + h, o + .003)
    for j in range(n if y < 8 else 0):
        w.rect(m, dark, u0 + s * j, u0 + s * (j + .47), y, y + h - .01, o + .002)


def _lintel(A, w, r, kind, effort=None, far=False, brick=None):
    """What carries the wall over an opening: "soldier", "steel" (a painted angle), "none", or a head() kind."""
    m, lk = A.m, A.lk
    if kind == "soldier":
        q = r.opening
        if A.street:
            _soldiers(m, w, brick or A.wall, q.u0 - .11, q.u1 + .11, q.y1 + .004)
        else:                                             # up an alley: a steel channel
            w.box(m, "ar_sash_black", q.u0 - .1, q.u1 + .1, q.y1, q.y1 + .12, 0, .012, "fb")
        if r.storey:                                      # the painted one is gone from afar too
            r.storey.hide(A.dm, r, "over", over=.225)
    elif kind == "steel":                                 # a deep channel
        q = r.opening
        w.box(A.dm, "ar_sash_black", q.u0 - .12, q.u1 + .12, q.y1, q.y1 + .235, 0, .022, "flrb")
        if r.storey:
            r.storey.hide(A.dm, r, "over", over=.22)
    elif kind == "flat" and effort == 0:                  # out of reach: a plain block
        q = r.opening
        w.box(m, lk["sill"], q.u0 - .1, q.u1 + .1, q.y1, q.y1 + .22, 0, .05, "flrb" if r.y1 < 9 else "fb")
        if far:
            w.rect(A.dm, lk["sill"], q.u0 - .1, q.u1 + .1, q.y1, q.y1 + .22, .03)
    elif kind != "none":
        K.head(m, w, r, kind, lk["sill"], h=.22, d=.05, effort=effort, far=A.dm if far and kind == "flat" else None)


def _window(A, w, a, b, y0, y1, i, sash="steel", k=0, o=.006, bars=False, effort=None, vent=None, head=None):
    """One window laid on a plain wall: painted glass, then frame, bars, sill and head."""
    lk, m = A.lk, A.m
    plan = A.lit0 if k == 0 else A.upper_light(k)
    if sash == "steel":
        glass = (A.band, SASH_RECT, ())
        _pane(A, w, a, b, y0, y1, glass, i, o, None)
        fx, fy = (b - a) * 3 / 102, (y1 - y0) * 3 / 40
        g = K.Rect(a + fx, b - fx, y0 + fy, y1 - fy)
        _light(A, w, g.u0, g.u1, g.y0, g.y1, o, plan, .2)
        K.steel_sash(m, w.out(o), g.grow(.03), mat=lk["usash"] or lk["sash"], cols=6, rows=3, vent=vent, effort=effort)
    else:
        glass = SHOW1 if b - a < 1.6 else SHOW2
        _pane(A, w, a, b, y0, y1, glass, i, o, plan)
        K.fixed(m, w.out(o), K.Rect(a, b, y0, y1), mat=lk["sash"], us=glass[2], ys=[.78], effort=effort)
    r = K.Rect(a, b, y0, y1)
    K.sill(m, w, r, lk["sill"], h=.1, d=.08, effort=effort, far=A.dm)
    _lintel(A, w, r, head or lk["shead"], effort)
    if bars:
        K.window_bars(m, w, K.Rect(a - .02, b + .02, y0 + .02, y1 - .02), effort=1)


def _vehicle(A, w, U0, U1, Y1, kind="G", i=0, mat=None, width=None, height=None, y0=-.2, guards=True, wall_y0=-.2):
    """A vehicle opening in a piece of plain wall: steel-angled jambs, the lintel over it, and a roller
    shutter, a sectional door with a row of lites, or an open grille, 0.28 m deep in the wall."""
    lk, m = A.lk, A.m
    mat = mat or A.wall
    W = min(width or 3.6, U1 - U0 - .5)
    H = min(height or 3.5, Y1 - .45)
    c = (U0 + U1) / 2
    r = K.Rect(c - W / 2, c + W / 2, y0, H)
    roll = lk["roll"] if not isinstance(lk["roll"], tuple) else lk["roll"][i % len(lk["roll"])]
    bk = _hole(A, w, mat, U0, U1, wall_y0, Y1, r, .28, "kit_dark" if kind == "g" else roll)
    q = K.Rect(r.u0, r.u1, max(0.0, y0), H)
    if kind == "H":
        K.overhead_door(m, bk, q, kind="sectional", mat=roll, panels=5, lites=max(3, round(W / .75)), lite_row=2 if i % 2 else 3, effort=2)
    else:
        K.overhead_door(m, bk, q, kind="grille" if kind == "g" else "slats", mat="kit_steel" if kind == "g" else roll, slat=.1, hood=.34, effort=2, key=False)
    w.box(m, "kit_steel", r.u1 + .16, r.u1 + .25, 1.25, 1.39, 0, .05)                 # the key switch, on the wall
    w.rect(m, "kit_dark", r.u1 + .198, r.u1 + .212, 1.3, 1.33, .052)
    if mat == A.wall:                                     # an exposed steel lintel
        w.box(A.dm, "ar_sash_black", r.u0 - .25, r.u1 + .25, H, H + .2, 0, .035, "f")
        w.box(m, "ar_sash_black", r.u0 - .25, r.u1 + .25, H + .17, H + .2, .035, .06, "flrtb")
        w.box(m, "ar_sash_black", r.u0 - .25, r.u1 + .25, H, H + .03, .035, .06, "flrtb")
    else:
        w.box(A.dm, lk["trim"], r.u0 - .2, r.u1 + .2, H, H + .26, 0, .06, "flrb")
    if guards and y0 < .1:
        for u, s in ((r.u0, -1), (r.u1, 1)):
            K.corner_guard(m, w, u, side=-s, h=1.15, o=.0, stripes="kit_yellow" if i % 3 == 1 else None)
    return r


def _service_door(A, w, U0, U1, Y1, i, office=False, mat=None):
    """A steel service door with its lamp, or the glazed street door of a small office."""
    lk, m = A.lk, A.m
    mat = mat or A.wall
    c = (U0 + U1) / 2
    if office:
        r = K.Rect(c - .53, c + .53, -.2, 2.62)
        bk = _hole(A, w, mat, U0, U1, -.2, Y1, r, .22, "ar_sash_black", reveal=mat)
        style = (.12, [(.24, .8, 1, "panel"), (.94, 2.0, 1, "glass")]) if i % 2 else "glazed"
        q = K.door(_Bare(m), bk, c, .02, .91, DOOR_H, 1, style, lk["door"], lk["sash"], transom=.34, handle="lever",
                   metal="kit_steel", kick=True, closed_by=True, o=.04, effort=2, far=_Bare(A.dm))
        y0, y1 = _leaf_glass(style)
        _door_glass(A, bk, [(c - .455, c + .455, .032 + y0, .032 + y1), (c - .455, c + .455, .02 + DOOR_H + .03)], q.y1 - .055, .04, i)
        A.number(w, c + .95, 1.72, o=0.0)
        K.canopy(A.dm, w, c - .85, c + .85, 2.95, depth=.7, thick=.09, mat=lk["sash"], edge=None, seams=0, soffit=None, lines=0, lamps=0, rods=0, effort=0)
        K.downlight(m, w, c, .4, 2.86, r=.09, rim=lk["sash"], ctx=A.ctx)
        K.intercom(m, w, c - .88, 1.42, effort=2)
    else:
        dy = land.foot(w, c, .8)
        if dy < -.5:              # the ground lies lower here: a door of the basement, on the wall that runs down to it. It stays shut
            w.rect(A.mesh, mat, U0, U1, -.2, Y1)
            K.door(m, w, c, dy + .02, .91, DOOR_H, 1, "flush", lk["service"], lk["service"], handle="lever", metal="kit_steel", kick=True, closed_by=i % 2 == 0,
                   hinged=True, o=.03, effort=2 if A.street else 1, far=A.dm)
            K.wall_pack(m, w, c, dy + 2.75, effort=2 if A.street else 1)
            K.glow(A.ctx, w, K.Rect(c - .1, c + .1, dy + 2.66, dy + 2.78), o=.14, mat="lit_soft")
            w.box(m, "ar_trim_concrete", c - .75, c + .75, dy - .2, dy + .015, 0, .3, "flrt")
            return
        r = K.Rect(c - .54, c + .54, -.2, 2.24)
        bk = _hole(A, w, mat, U0, U1, -.2, Y1, r, .12, lk["service"])
        K.door(m, bk, c, .02, .91, DOOR_H, 1, "vision" if i % 3 == 2 else "flush", lk["service"], lk["service"], handle="lever", metal="kit_steel", kick=True, closed_by=i % 2 == 0,
               hinged=True, o=.03, effort=2 if A.street else 1, far=A.dm)
        _lintel(A, w, K.Rect(c - .54, c + .54, 0, 2.24), lk["shead"], 1)
        K.wall_pack(m, w, c, 2.75, effort=2 if A.street else 1)
        K.glow(A.ctx, w, K.Rect(c - .1, c + .1, 2.66, 2.78), o=.14, mat="lit_soft")
    K.threshold(m, bk, c - .5, c + .5, .015, d=.12, h=.02)
    w.box(m, "ar_trim_concrete", c - .75, c + .75, -.05, .015, 0, .3, "flrt")


def show_ground(A, w, ua, ub, toks, wrap=(0.0, 0.0), sheds=(False, False)):
    """The street storey of a shop front from ua to ub: piers, fascia and one bay per letter.
    Returns the places of the bay lines."""
    lk = A.lk
    pw, d, g = lk["pw"], lk["d"], A.ys[1]
    yF = g - lk["fh"]
    n = len(toks)
    x0, x1 = ua + pw / 2, ub - pw / 2
    marks = [x0 + (x1 - x0) * j / n for j in range(n + 1)]
    piers = [(u - pw / 2, u + pw / 2) for u in marks]
    opens = [(a[1], b[0]) for a, b in zip(piers, piers[1:])]
    back = w.out(-d)
    for j, (p0, p1) in enumerate(piers):
        _pier(A, w, p0 - (wrap[0] if j == 0 else 0), p1 + (wrap[1] if j == n else 0), yF, j, left=j > 0, right=j < n)
    _fascia(A, w, ua, ub, yF, piers, opens, toks, wrap)
    for i, ((u0, u1), (t, o)) in enumerate(zip(opens, toks)):
        W = u1 - u0
        A.jit = (A.rng.random() * .3, A.rng.random() * .4, t == "S" and A.rng.random() < .08)
        if t == "S":
            _glazing(A, back, u0, u1, yF, i)
        elif t == "D":
            yT = yF - lk["th"] if lk["trans"] != "none" else min(yF, 2.9)
            c = {"l": u0 + .62, "r": u1 - .62}.get("l" if "l" in o else "r" if "r" in o else "", (u0 + u1) / 2)
            _glazing(A, back, u0, u1, yF, i, doors=[(c - .515, c + .515)], head=yT)
            _shop_door(A, back, c, yT, i, plate=True, awning="a" in o)
        elif t == "E":
            _entry(A, w, back, u0, u1, yF, i, "l" if "l" in o else "r" if "r" in o else "c", o)
        elif t == "M":
            _monument(A, w, back, u0, u1, yF, i)
        elif t in "ACNR":                                 # 808's corner: all of it in _corner()
            pass
        elif t == "O":
            _portal(A, w, u0, u1, yF, i, "s2s" if W > 6 and "w" in o else "2")
        elif t in "GH":
            _vehicle(A, w, u0, u1, yF, "g" if "x" in o else t, i, mat=A.of("pier"), width=W - .3 if "f" in o else lk.get("rollw"), height=yF - .3 if "f" in o else None)
        elif t == "P":
            _service_door(A, w, u0, u1, yF, i, mat=A.of("pier"))
        elif t == "W":                                    # a workroom window over a masonry apron
            apron, mat = 1.05, A.of("pier")
            w.box(A.mesh, mat, u0, u1, -.2, apron, -d, -.02, "ft")
            n = max(1, round(W / 3.0))
            for j in range(n):
                a, b = u0 + W * j / n + (.06 if j else 0), u0 + W * (j + 1) / n - (.06 if j < n - 1 else 0)
                _pane(A, back, a, b, apron, yF, (A.band, SASH_RECT, ()), i * 3 + j, 0.0, A.work)
                K.steel_sash(A.m, back, K.Rect(a + .05, b - .05, apron + .03, yF - .03), mat=lk["sash"], cols=6, rows=3, vent=(1, 4, 1, 2), effort=2)
                if j:
                    back.box(A.mesh, mat, a - .12, a, apron, yF, 0, .1, "flr")
            K.sill(A.m, w.out(-.02), K.Rect(u0, u1, apron, yF), lk["sill"], h=.1, d=.08, ears=0.0, effort=2)
        else:
            w.rect(A.mesh, A.of("pier"), u0, u1, -.2, yF)
        _signs(A, w, u0, u1, yF, o, i)
    A.jit = None
    A.fronts.append((w, ua, ub, piers, toks, yF))
    return marks


# ---- service walls, upper storeys -----------------------------------------------------------------

def _dress(A, w, s, k, heads, effort, every=0, sills=True, fine=False, plain=False):
    """Sashes, sills and heads on the painted windows of one storey."""
    lk, m, r0 = A.lk, A.m, A.rng.randrange(97)
    ribbon = s.band not in (G.B_ORD_UPPER, G.B_ORD_UPPER_BUFF)
    sash = lk["sash"] if ribbon else lk["usash"] or lk["sash"]
    for j, r in enumerate(s.windows):
        h = (j * 7 + r0 + k * 3) % 24
        far = plain or effort == 0 and r.y0 > 11.5        # nobody comes near
        if far:                                           # the painted sash is enough
            pass
        elif ribbon:
            K.fixed(m, w, r, mat=sash, bar=.06, effort=effort)
        else:
            vent = ((1, 4, 1, 2), (2, 3, 0, 1), (1, 4, 0, 1))[r0 % 3]
            K.steel_sash(m, w, r, mat=sash, vent=vent if effort else None, open_by=.13 if h in (3, 11) and effort and k else 0.0, effort=effort)
            if h == 5 and effort:                          # a fan or a grille where a few panes were
                K.louvre(m, w.out(.03), K.Rect(r.u0 + r.w * .68, r.u0 + r.w * .82, r.y1 - r.h * .31, r.y1 - .03), mat="kit_steel", pitch=.07, rim=.03, depth=.04, effort=1)
        if far:                                           # and the blocks that show from afar will do
            q = r.opening
            w.box(A.dm, lk["sill"], q.u0 - .1, q.u1 + .1, q.y0 - .11, q.y0, 0, .08, "fb")
            if heads != "none":
                w.box(A.dm, lk["sill"] if heads == "flat" else s.brick(), q.u0 - .1, q.u1 + .1, q.y1, q.y1 + .22, 0, .05, "fb")
            continue
        if sills:
            K.sill(m, w, r, lk["sill"], h=.11, d=.085, ears=.1, effort=effort, far=None if A.party else A.dm)
        _lintel(A, w, r, heads, (effort if fine else min(effort, 1)), True, s.brick())
        if every and (j + r0) % every == 0:
            K.window_bars(m, w, r.grow(.03), pitch=.16, effort=1)


def _stone_window(A, w, a, b, y0, y1, j, k, e):
    """One upright steel window of 808 in its stone wall between a and b: four lites wide (LOOKED AT)."""
    lk, m, (x0, r0, x1, r1) = A.lk, A.m, SASH_RECT
    a, b, yb, yt = a + .62, b - .62, y0 + (y1 - y0) * .18, y1 - (y1 - y0) * .13
    lite = (x1 - x0) / 6
    _pane(A, w, a, b, yb, yt, (A.band, (x0 + lite, r0, x1 - lite, r1), ()), j + 20 * k, .006, None, A.mesh)
    fx, fy = (b - a) * 2 / 68, (yt - yb) * 3 / 40
    g = K.Rect(a + fx, b - fx, yb + fy, yt - fy)
    _light(A, w, g.u0, g.u1, g.y0, g.y1, .006, A.upper_light(k), .15)
    K.steel_sash(m, w.out(.006), g.grow(.035), mat=lk["usash"] or lk["sash"], cols=4, rows=3, vent=(1, 3, 1, 2) if e else None, effort=e)
    K.trim(m, w, K.around(K.Rect(a, b, yb, yt)), [(0, .0), (0, .045), (.10, .045), (.10, 0)], lk["trim"])
    K.sill(m, w, K.Rect(a, b, yb, yt), lk["sill"], h=.13, d=.09, effort=min(e, 1), far=A.dm)


def uppers(A, w, ua, ub, n, inset=0.0, k0=1, effort=None, marks=(), front=True, plain=False):
    """The storeys above the street, n windows to each, and the pilasters between the bays."""
    lk, m, M, ys = A.lk, A.m, A.mesh, A.ys
    x0, x1 = ua + inset, ub - inset
    band, stone = A.band, lk.get("stone") if front else None
    if lk["up"] == "ribbon":
        band = G.B_MED_BRICK
    if inset:
        for a, b in ((ua, x0), (x1, ub)):
            w.rect(M, stone or A.wall, a, b, ys[k0], ys[-1])
    for k in range(k0, len(ys) - 1):
        y0, y1 = ys[k], ys[k + 1]
        e = effort if effort is not None else (1 if y0 < 6.5 else 0)
        if front and lk.get("second") == "show" and k == 1 and len(marks) > 1:    # show windows on the second floor too
            w.rect(M, stone or A.wall, x0, x1, y0, y1)
            toks = A.fronts[-1][4]
            for j, (a, b) in enumerate(zip(marks, marks[1:])):
                if toks[j][0] in "WC":                    # 808's side: past the corner's two bays three windows here too
                    for q in range(lk["m"]):
                        _stone_window(A, w, a + (b - a) * q / lk["m"], a + (b - a) * (q + 1) / lk["m"], y0, y1, j * lk["m"] + q, k, e)
                    continue
                a, b, yb, yt = a + lk["pw"] * .5, b - lk["pw"] * .5, y0 + .55, y1 - .45
                glass = SHOW3 if b - a > 3.6 else SHOW2
                _pane(A, w, a, b, yb, yt, glass, j, .006, A.upper_light(1), M)
                q = w.out(.006)
                K.storefront(m, q, K.Rect(a, b, yb, yt), mat=lk["sash"], mullions=list(glass[2]), transom=yt - .6, bulkhead=0, proud=.07, effort=1)
                K.muntins(m, q, K.Rect(a, b, yt - .57, yt - .05), [a + (b - a) * f for f in LITES8], [], lk["sash"], o=.03, width=.026, effort=1)
                K.sill(m, w, K.Rect(a, b, yb, yt), lk["sill"], h=.13, d=.09, effort=1, far=A.dm)
            continue
        if stone:
            w.rect(M, stone, x0, x1, y0, y1)
            cw = (x1 - x0) / n
            for j in range(n):
                _stone_window(A, w, x0 + cw * j, x0 + cw * (j + 1), y0, y1, j, k, e)
            continue
        s = _run(A, w, x0, x1, k, band, 40 * k, n)
        sw = s.w
        _dress(A, sw, s, k, lk["head"], e, plain=plain)
    if stone:                                             # the stone goes up to the coping
        w.rect(M, stone, ua, ub, A.y_eave, A.rim - (getattr(A.v, "cornice_h", None) or .32), .012)
    if front and lk["pilasters"] and len(marks) > 1:
        hw = min(lk["pw"] * .36, (x1 - x0) / n * 13 / 128 - .03) if not stone else lk["pw"] * .36
        mat, o = A.of("pier"), lk["pd"] * .8
        yb, yt = ys[k0] + .02, A.y_eave + (.0 if lk["parapet"] != "blocks" else .1)
        for u in marks:
            w.box(A.dm, mat, u - hw, u + hw, yb, yt, 0, o, "flr")
            w.box(A.dm, lk["trim"], u - hw - .04, u + hw + .04, yt - .02, yt + .16, 0, o + .05, "flrb")
            K.sweep(m, w.returns(u - hw, u + hw, o), K.ovolo(.07, .04, 2), lk["trim"], y=yt - .09, ends=False)
            w.box(m, lk["trim"], u - hw - .02, u + hw + .02, yb + .02, yb + .34, 0, o + .025, "flr")


def side_ground(A, w, ua, ub, toks, bars=3, effort=2):
    """The street storey of a service wall: steel windows, vehicle doors, docks, blocked openings."""
    lk, m, M = A.lk, A.m, A.mesh
    n, g = len(toks), A.ys[1]
    cw = (ub - ua) / n
    gaps, i = [], 0
    while i < n:
        t, o = toks[i]
        a, b = ua + cw * i, ua + cw * (i + 1)
        if t == "W":
            j = i
            while j < n and toks[j][0] == "W":
                j += 1
            s = _run(A, w, a, ua + cw * j, 0, A.band, 60 + i, j - i, light=False)
            for q in s.windows:
                _light(A, s.w, q.u0, q.u1, q.y0, q.y1, 0.0, A.work, .25)
            _dress(A, s.w, s, 0, lk["shead"], effort, every=bars)
            i = j
            continue
        i += 1
        ww = min(cw * .8, 3.3)                             # the size of the neighbours' windows
        c, yb, yt = (a + b) / 2, g - (g + .2) * 50 / 64, g - (g + .2) * 10 / 64
        if t in "GH":
            r = _vehicle(A, w, a, b, g, t, i, width=lk.get("rollw", min(3.4, cw - .6)), height=lk.get("rollh"))
            gaps.append((r.u0 - .02, r.u1 + .02))
        elif t == "L":
            r = _vehicle(A, w, a, b, g, "G", i, width=2.7, height=min(3.75, g - .5), y0=1.12)
            K.dock(m, w, r.u0 - .15, r.u1 + .15, y=1.1, out=.17, lamp=True, effort=2)
        elif t in "PQ":
            _service_door(A, w, a, b, g, i, office=t == "Q")
            gaps.append((c - .78, c + .78))
        else:
            w.rect(M, A.wall, a, b, -.2, g)
            if t == "X":                                   # a window bricked up long ago
                K.bricked_up(m, w, K.Rect(c - ww / 2, c + ww / 2, yb, yt), A.newer, back=.03, sill_mat=lk["sill"], effort=1)
                w.box(A.dm, lk["sill"], c - ww / 2 - .1, c + ww / 2 + .1, yb - .12, yb - .01, 0, .05, "f")
            elif t == "V":                                 # extract louvres in an old opening
                r = K.Rect(c - ww / 2, c + ww / 2, yb + .5, yt)
                w.rect(A.dm, "ar_sash_grey", r.u0 + .02, r.u1 - .02, r.y0 + .02, r.y1 - .02, .008)
                K.louvre(m, w.out(.01), K.Rect(r.u0, c - .04, r.y0, r.y1), mat="ar_sash_grey", pitch=.16, effort=1)
                K.louvre(m, w.out(.01), K.Rect(c + .04, r.u1, r.y0, r.y1), mat="ar_sash_grey", pitch=.16, effort=1)
                K.sill(m, w, r, lk["sill"], effort=1)
            elif t == "Z":                                 # small windows high up: a store or a lavatory
                for x0, x1 in ((c - ww * .42, c - .25), (c + .25, c + ww * .42)):
                    _window(A, w, x0, x1, yt - 1.15, yt, i, vent=(1, 4, 0, 1), effort=1)
    # the foot of the wall
    for a, b in w.spans(gaps, ua, ub):
        w.box(A.dm, lk["foot"], a, b, -.2, .40, 0, .05, "ft" + ("l" if a > ua + .01 else "") + ("r" if b < ub - .01 else ""))
        w.bracket(m, lk["foot"], [(.05, .40), (.0, .455)], a, b, caps=False)
    return [ua + cw * j for j in range(n + 1)], gaps


def _service_kit(A, w, marks, gaps, order, y_top, dress=True):
    """What hangs on the piers of a service wall: downspouts, meters, taps, pipes, a bell."""
    m = A.m
    free = [u for u in marks[1:-1] if all(not (a - .25 < u < b + .45) for a, b in gaps)]
    if not free:
        return
    step = max(1, round(24.0 / max(.1, marks[1] - marks[0])))
    r = A.rng.randrange(step)
    pipes = [u for j, u in enumerate(free) if j % step == r]
    if len(marks) * (marks[1] - marks[0]) > 9:
        for j, u in enumerate(pipes):
            K.downspout(m, w, u - .1, y_top, mat=("kit_steel", "ar_sash_black", "ar_trim_brown")[A.rng.randrange(3)] if j == 0 else "kit_steel", hopper=True, effort=1)
    left = [u for u in free if u not in pipes]
    A.rng.shuffle(left)
    for u, what in zip(left, order):
        if what == "electric":
            K.electric_meter(m, w, u - .1, 1.45, rise=1.5, effort=1)
            K.junction_box(m, w, u + .22, 1.2, effort=1)
        elif what == "gas":
            K.gas_meter(m, w, u, 0.0, effort=1)
        elif what == "hose":
            K.hose_bib(m, w, u, .6, effort=1)
        elif what == "conduit":
            K.conduit(m, w, [(u, .5), (u, A.ys[1] + .1), (u + 2.2, A.ys[1] + .1)], effort=1, box_at_end=True)
        elif what == "vent":
            K.vent_hood(m, w, u, A.ys[1] - .5, effort=1)
        elif what == "sprinkler":
            K.sprinkler_connection(m, w, u, .8, effort=1)
            K.alarm_bell(m, w, u, 2.75, effort=1)
        elif what == "camera":
            K.camera(m, w, u, 3.0, to=1, effort=1)
        elif what == "cabinet":
            hw = min(.3, (marks[1] - marks[0]) * .1 - .2)              # it stands between the sills of two windows
            hw > .13 and K.cabinet(m, w, u - hw, u + hw, .55, 1.75, d=.18, mat="kit_grey", effort=1)
        elif what == "ties":
            for y in (A.ys[1] - .1,):
                K.anchor_plate(m, w, u, y, r=.15, effort=1)


def _front_kit(A, w, piers, toks, yF, what):
    """Small things on the piers of a shop front: fire department connection, bell, camera, a card reader."""
    m, wp = A.m, w.out(A.lk["pd"])
    doors = [i for i, t in enumerate(toks) if t[0] in "EOD"]
    if not doors:
        return
    j = doors[0]
    a = piers[j + 1] if j + 1 < len(piers) - 1 else piers[j]
    b = piers[j] if a is not piers[j] else piers[-1]
    ca, cb = (a[0] + a[1]) / 2, (b[0] + b[1]) / 2
    far = [q for q in piers if q not in (piers[j], piers[j + 1])]
    if "sprinkler" in what:
        cs = sum(far[len(far) // 2]) / 2 if "lamps" in what and far else ca
        K.sprinkler_connection(m, wp, cs, .95, effort=2)
        K.alarm_bell(m, wp, cs, 2.62, effort=2)
    if "camera" in what:
        K.camera(m, wp, cb, 3.05, kind="dome" if A.rng.random() < .5 else "bullet", to=1, effort=1)
    if "intercom" in what:
        K.intercom(m, wp, cb, 1.45, effort=2)
    if "lamps" in what:
        for q in (piers[j], piers[j + 1]):
            u = (q[0] + q[1]) / 2
            K.lantern(m, wp, u, 2.35, mat=A.lk["sash"], h=.44, o=.0 + .17, square=A.rng.random() < .5, effort=2)
            K.glow(A.ctx, wp, K.Rect(u - .08, u + .08, 2.22, 2.46), o=.28)


# ---- one wall after another -----------------------------------------------------------------------

def _parse(text):
    """'show S S El | side=8.4 W3 P' -> [(kind, length or None, [(letter, options), ...]), ...]"""
    out = []
    for part in text.split("|"):
        words = part.split()
        kind, _, length = words[0].partition("=")
        toks = []
        for t in words[1:]:
            q = re.fullmatch(r"([A-Z])([a-z]*)(\d*)", t)
            toks += [(q[1], q[2])] * int(q[3] or 1)
        out.append((kind, float(length) if length else None, toks))
    return out


def _regions(text, L):
    parts = _parse(text)
    fixed = sum(q[1] or 0.0 for q in parts)
    free = [q for q in parts if q[1] is None]
    share = (L - fixed) / max(1, sum(len(q[2]) for q in free))
    out, u = [], 0.0
    for k, (kind, length, toks) in enumerate(parts):
        n = length if length else share * len(toks)
        out.append((kind, u, L if k == len(parts) - 1 else u + n, toks))
        u += n
    return out


def _party(A, e, w):
    """A wall against a neighbour: blank below his roof line, and above it, where it shows, the
    dressing of a party wall: iron tie plates, a window bricked up."""
    ys, M, m = A.ys, A.mesh, A.m
    fam = "wall_" + G.facade_mats(A.v)[3]
    w.rect(M, A.wall if fam != "wall_limestone" else fam, 0, w.L, ys[0], A.y_eave)
    y0 = max(e["nh"], .5)
    if A.y_eave - y0 < 1.4 or w.L < 5:
        return
    n = max(1, round(w.L / 6.5))
    for j in range(n):
        u = w.L * (j + .5) / n
        if (j + A.rng.randrange(2)) % 2:
            K.anchor_plate(m, w, u, A.y_eave - .35, r=.17, effort=0)
        elif A.y_eave - y0 > 2.6:
            K.bricked_up(m, w, K.Rect(u - .7, u + .7, y0 + .7, min(y0 + 2.5, A.y_eave - .4)), A.newer, back=.03, sill_mat=A.lk["sill"], effort=0)


def walls(mesh, v, ctx, info, ys, y_eave, rim):
    """Every wall of an auto-row building, from build_ordinary(). Returns the top it reached."""
    key = v.key.split("#")[0]
    spec = SPECS.get(key) or dict(look=BRICK, walls={})
    A = _Build(mesh, v, ctx, ys, y_eave, rim, spec)
    A.fronts, A.party = [], False
    nums = [q.strip() for q in re.split(r"[;,]", v.tags.get("addr:housenumber", "") or "") if re.fullmatch(r"\s*\d+[A-Z]?\s*", q)]
    todo = {"on": False, "left": []}

    def number(w, u, y, o=0.0, h=.11):
        if todo["on"] and todo["left"]:
            text = re.sub(r"\D", "", todo["left"].pop(0))
            K.number_plate(mesh.close, w.out(o), u, y, text, h=h, mat="ar_sign_black", ink="kit_plate", effort=1)
    A.number = number
    top, texts = rim, {i: spec["walls"][i] for i in spec["walls"] if i < len(info)}
    cut = {i: K.Wall(info[i]["a"], info[i]["b"]) for i in texts}
    for i, w in cut.items():
        la, lb = LAPS.get(key, {}).get(i, (0, 0))
        if la or lb:
            for a, b in ((0, la), (w.L - lb, w.L)):
                if b > a:                                  # a little back, or it flickers through his wall
                    w.rect(mesh, A.wall, a, b, ys[0], y_eave, -.02)
            cut[i] = w.part(la, w.L - lb)
    regs = {i: _regions(t, cut[i].L) for i, t in texts.items()}
    main = spec.get("main")
    for i, e in enumerate(info):
        w = K.Wall(e["a"], e["b"])
        reg = regs.get(i)
        if reg is None:
            A.party, A.dm = False, mesh.detail
            if e["party"]:
                _party(A, e, w)
            else:
                _plain_wall(A, e, w)
            continue
        w, A.party = cut[i], e["party"]
        A.dm = mesh.close if A.party else mesh.detail
        todo["on"] = i == main
        todo["left"] = list(nums) if e["n"][1] > 0 else list(nums)[::-1]
        if len(nums) > 1 and sum(t[0] in "DEOQ" for r in reg for t in r[3]) < 2:
            todo["left"] = nums[:1]
        for kind, ua, ub, toks in reg:
            _region(A, info, regs, i, w, kind, ua, ub, toks)
        if spec.get("steps") == i:
            top = max(top, _stepped(A, w))
    A.dm = mesh.detail
    _crowns(A)
    if spec.get("extra"):
        top = max(top, spec["extra"](A, info) or 0.0)
    return top


def _wrap(A, info, regs, i, end):
    """How far a shop front's end pier runs past the corner to meet the next front's."""
    j = i + 1 if end else i - 1
    if not 0 <= j < len(info) or j not in regs:
        return 0.0
    q = regs[j][0] if end else regs[j][-1]
    if q[0] != "show":
        return 0.0
    e, f = info[i], info[j]
    if G.dist(e["b"] if end else e["a"], f["a"] if end else f["b"]) > .1:
        return 0.0
    dot = e["n"][0] * f["n"][0] + e["n"][1] * f["n"][1]
    if dot < .4:
        return A.lk["pd"] if end else 0.0                  # a square corner: one of the two goes round it
    return A.lk["pd"] * math.tan(math.acos(min(1.0, dot)) / 2)


def _facet(A, info, regs, i, w):
    """One side of a cut-off or rounded corner: glass from post to post, a window over it upstairs."""
    lk = keep = A.lk
    wrap = (_wrap(A, info, regs, i, 0), _wrap(A, info, regs, i, 1))
    A.lk = {**lk, "pw": .12, "dress": "none", "orn": None, "pier": lk["sash"]}
    show_ground(A, w, 0.0, w.L, [("S", "")], wrap)
    A.lk = keep
    A.fronts.pop()
    for k in range(1, len(A.ys) - 1):
        y0, y1 = A.ys[k], A.ys[k + 1]
        w.rect(A.mesh, A.wall, 0, w.L, y0, y1)
        yb, yt = (y0 + (y1 - y0) * f for f in ((.26, .84) if lk["up"] != "ribbon" else (.265, .735)))
        _window(A, w, .10, w.L - .10, yb, yt, 5 + 3 * i + k, sash="show" if lk["up"] == "ribbon" else "steel", k=k, effort=1, head="none" if lk["up"] == "ribbon" else lk["head"])
    _parapet(A, w, 0.0, w.L, [0.0, w.L], "plain")


def _region(A, info, regs, i, w, kind, ua, ub, toks):
    lk = A.lk
    n = len(toks)
    whole = ua < .01 and ub > w.L - .01
    A.street = kind in ("show", "side", "deck")           # people walk along it
    if kind == "show" and w.L < 2.6:
        _facet(A, info, regs, i, w)
    elif kind == "show":
        wrap = (_wrap(A, info, regs, i, 0) if ua < .01 else 0.0, _wrap(A, info, regs, i, 1) if ub > w.L - .01 else 0.0)
        marks = show_ground(A, w, ua, ub, toks, wrap)
        if len(A.ys) > 2:
            m = lk["m"] if (marks[1] - marks[0]) / lk["m"] < 4.4 else lk["m"] + 1
            uppers(A, w, ua, ub, n * m, inset=lk["pw"] / 2, marks=marks, front=whole)
        _parapet(A, w, ua, ub, marks, None if whole else "plain", skip=[j for j, t in enumerate(toks) if "g" in t[1]] if len(A.ys) == 2 else ())
        _front_kit(A, w, A.fronts[-1][3], toks, A.fronts[-1][5], A.spec.get("kit", ("camera",)) if whole else ())
    elif kind in ("side", "rear", "court", "flush"):      # court: a wall seen from a distance or down a slot
        # flush: against a neighbour who is on the map but not in the model, so nothing may stand out
        marks, gaps = side_ground(A, w, ua, ub, toks, bars={"side": 7, "court": 0}.get(kind, 4), effort=2 if kind == "side" else 1)
        if len(A.ys) > 2:
            uppers(A, w, ua, ub, n, front=False, effort=0, plain=kind == "court")
        w.box(A.dm, lk["trim"], ua, ub, A.ys[1] - .02, A.ys[1] + .1, 0, .05, "fb")
        _parapet(A, w, ua, ub, marks, "plain")
        if kind == "flush":
            return
        order = {"side": ["electric", "hose", "camera", "conduit", "vent", "ties", "sprinkler", "gas"],
                 "rear": ["gas", "electric", "vent", "cabinet", "hose", "conduit", "camera", "ties"], "court": ["vent", "conduit"]}[kind]
        k = A.rng.randrange(3) % len(order)
        _service_kit(A, w, marks, gaps, order[k:] + order[:k], A.y_eave + .3)
    elif kind == "deck":
        deck_front(A, w, ua, ub, toks)
    elif kind == "slot":
        _plain_wall(A, None, w.part(ua, ub))
    elif kind == "blank":
        w.rect(A.mesh, A.wall, ua, ub, A.ys[0], A.y_eave)
        if ub - ua > .6 and K.open_ahead(w.part(ua, ub), A.ctx) > 2.0:
            _bare(A, w, ua, ub, i)


def _bare(A, w, ua, ub, i):
    """A short return of plain wall somebody can walk up to: foot, string course and coping carried
    round it, and one or two of the things such a wall collects."""
    lk, m, ys = A.lk, A.m, A.ys
    w.box(A.dm, lk["foot"], ua, ub, -.2, .40, 0, .05, "ft")
    w.bracket(m, lk["foot"], [(.05, .40), (.0, .455)], ua, ub, caps=False)
    if len(ys) > 2:
        w.box(A.dm, lk["trim"], ua, ub, ys[1] - .02, ys[1] + .1, 0, .05, "fb")
    _parapet(A, w, ua, ub, [ua, ub], "plain")
    L, c = ub - ua, (ua + ub) / 2
    if L < 2.4:
        return
    if L > 3.0:                                            # an old window on each storey, bricked up
        for k in range(len(ys) - 1):
            h = ys[k + 1] - ys[k]
            hw, y0 = min(1.1, L * .24), ys[k] + h * .27
            K.bricked_up(m, w, K.Rect(c - hw, c + hw, y0, ys[k] + h * .80), A.newer, back=.03, sill_mat=lk["sill"], effort=1 if k == 0 else 0)
    if i % 2:
        K.downspout(m, w, ua + .45, A.y_eave + .3, mat="kit_steel", hopper=True, effort=1)
    else:
        K.vent_hood(m, w, ub - .5, ys[1] - .5, effort=1)
    K.anchor_plate(m, w, ub - .45 if i % 2 else ua + .45, ys[1] - .3, r=.15, effort=1)


def _plain_wall(A, e, w):
    """A wall nobody has a front on: a court, a slot between two buildings."""
    n = max(1, round(w.L / 4.0)) if w.L > 2.2 else 0
    ahead = K.open_ahead(w, A.ctx) if w.L > 2.2 else 0.0
    if not n:
        w.rect(A.mesh, A.wall, 0, w.L, A.ys[0], A.ys[-1])
        return
    for k in range(len(A.ys) - 1):
        if k == 0:
            w.rect(A.mesh, A.wall, 0, w.L, A.ys[k], A.ys[k + 1])
            if ahead > 2.0:
                w.box(A.dm, A.lk["foot"], 0, w.L, -.2, .4, 0, .05, "ft")
                if w.L > 3.0:                              # old windows, bricked up
                    hw, h = min(1.3, w.L * .26), A.ys[1]
                    for j in range(0 if w.L < 9 else 1, n, 3):
                        c = w.L * (j + .5) / n if w.L > 9 else w.L / 2
                        K.bricked_up(A.m, w, K.Rect(c - hw, c + hw, h * .24, h * .82), A.newer, back=.03, sill_mat=A.lk["sill"], effort=1)
                        if w.L < 9:
                            break
            continue
        s = _run(A, w, 0, w.L, k, A.band, 50 * k, n)
        if ahead > 3.0:
            _dress(A, s.w, s, k, "none", 0)
    if ahead > 2.0:
        if len(A.ys) > 2:
            w.box(A.dm, A.lk["trim"], 0, w.L, A.ys[1] - .02, A.ys[1] + .1, 0, .05, "fb")
        _parapet(A, w, 0, w.L, [0, w.L], "plain")
        if w.L > 9:
            keep, A.rng = A.rng, random.Random(round(w.L * 100))
            _service_kit(A, w, [w.L * j / n for j in range(n + 1)], (), ["vent", "conduit", "ties"], A.y_eave + .3)
            A.rng = keep


def _stepped(A, w):
    """The stepped middle of a wide front's parapet, with a blank tablet: silhouette, so main mesh."""
    lk, M, m = A.lk, A.mesh, A.m
    c, hu = w.L / 2, min(7.0, w.L * .16)
    y = A.rim
    for h0, h1, k in ((y - .3, y + .62, 1.0), (y + .62, y + 1.12, .55)):
        G_ = K.Wall(w.at(c - hu * k, -.24), w.at(c + hu * k, -.24), tops=True)
        G_.box(M, A.wall, 0, G_.L, h0, h1 - .14, 0, .24, "flrk")
        G_.box(M, lk["trim"], -.05, G_.L + .05, h1 - .14, h1, -.05, .30, "flrktb")
    K.panel(m, w, K.Rect(c - hu * .5, c + hu * .5, y - .1, y + .42), lk["trim"], raise_=.03, edge=.05, fielded=True, effort=1)
    return y + 1.12


# ---- 744: the parking garage (use READ; its look is generic for the type) ----------------------------

def deck_front(A, w, ua, ub, toks):
    """A small parking garage: concrete frame, a drive-in opening, open decks behind brick spandrels."""
    lk, m, M, dm, ys = A.lk, A.m, A.mesh, A.dm, A.ys
    n, g = len(toks), ys[1]
    pw, deep, conc = .56, 1.3, lk["pier"]
    x0, x1 = ua + pw / 2, ub - pw / 2
    marks = [x0 + (x1 - x0) * j / n for j in range(n + 1)]
    yF, lit = g - .55, A.ctx
    for j, u in enumerate(marks):                         # columns the full height
        w.box(M, conc, u - pw / 2, u + pw / 2, -.2, A.y_eave, 0, .08, "f")
        w.box(M, conc, u - pw / 2, u + pw / 2, -.2, A.y_eave, -.2 if j else 0, .08, "l")
        w.box(M, conc, u - pw / 2, u + pw / 2, -.2, A.y_eave, -.2 if j < n else 0, .08, "r")
        w.box(m, "kit_yellow" if 0 < j < n and "Y" in (toks[j - 1][0], toks[j][0]) else lk["foot"], u - pw / 2 - .01, u + pw / 2 + .01, 0, .9, .08, .092, "flrt")
        for y in (g - .56, A.y_eave - .02):
            w.box(m, "ar_joint", u - pw / 2, u + pw / 2, y - .006, y + .006, .08, .085, "f")
    lines = [(yF, g + 1.05)]                             # deck edge and spandrel over the ground storey
    yh = A.y_eave - .55
    for a, b in lines:
        w.box(M, conc, ua, ub, a, g + .12, 0, .02, "fb")
        w.rect(M, A.wall, ua, ub, g + .12, b, .0)
        w.box(m, lk["trim"], ua, ub, b - .10, b, 0, .06, "ftb")
    w.box(M, conc, ua, ub, yh, A.y_eave, -.2, .02, "fb")
    bk = w.out(-deep)

    def depth(u0, u1, y0, y1):
        """The deck behind an opening: floor, ceiling and end walls, darker the farther from the daylight."""
        steps = ((0.0, conc), (1.3, "ar_shade_1"), (2.8, "ar_shade_2"), (4.6, "ar_shade_3"), (7.0, "ar_shade_4"))
        for (d0, mat), (d1, _) in zip(steps, steps[1:]):
            q = [w.at(u0, -d0), w.at(u1, -d0), w.at(u1, -d1), w.at(u0, -d1)]
            M.flat(mat, [q], y0, True)
            M.flat(mat, [q], y1, False)
            for u, s in ((u0, 1), (u1, -1)):
                K.Wall(w.at(u, -d0), w.at(u, -d1), n=(w.eu[0] * s, w.eu[1] * s)).rect(M, mat, 0, d1 - d0, y0 - .2, y1)
        w.rect(M, "ar_shade_4", u0, u1, y0 - .2, y1, -7.0)

    depth(ua, ub, g + .3, yh + .28)
    top = K.Wall(w.a, w.b, tops=True)
    top.box(M, A.wall, ua, ub, g + .3, g + 1.05, -.2, 0, "kt")
    for u0, u1 in zip(marks, marks[1:]):
        a, b = u0 + pw / 2, u1 - pw / 2
        for j in range(4):                                # the vehicle cables, their posts
            y = g + 1.16 + .19 * j
            K.tube(m, w, [(a, y, -.1), (b, y, -.1)], K.round_section(.012, 4), "kit_steel", caps=False)
        w.box(m, "kit_steel", (a + b) / 2 - .02, (a + b) / 2 + .02, g + 1.05, g + 1.8, -.12, -.08, "flr")
        bk.box(m, conc, (a + b) / 2 - .2, (a + b) / 2 + .2, g + .3, yh + .28, 0, .3, "flr")
        for k in (.28, .72):
            c = a + (b - a) * k
            m.flat("kit_lamp", [[w.at(c - .55, -.75), w.at(c + .55, -.75), w.at(c + .55, -.9), w.at(c - .55, -.9)]], yh + .27, False)
            if A.ctx.lit is not None:
                A.ctx.lit.face("lit_neutral", [w.P(c - .55, yh + .262, -.9), w.P(c + .55, yh + .262, -.9), w.P(c + .55, yh + .262, -.75), w.P(c - .55, yh + .262, -.75)],
                               [(16.0, 30.9)] * 4)
    for i, (t, o) in enumerate(toks):
        a, b = marks[i] + pw / 2, marks[i + 1] - pw / 2
        if t == "Y":                                      # the way in and out
            depth(a, b, .015, yF)
            for u, s in ((a, 1), (b, -1)):
                K.corner_guard(m, w, u, side=-s, h=1.2, o=.0, stripes="kit_yellow")
            K.clearance_bar(m, w, a + .5, b - .5, y=2.72, o=.10, effort=1)
            c = (a + b) / 2
            w.box(m, "kit_yellow", c - .1, c + .1, 0, .14, -1.1, -.05, "flrt")
            K.ticket_post(m, w.at(c, -.75), w.eu, .14, island=0, effort=1)
            w.box(M, "kit_grey", c - .07, c + .07, .14, 1.3, -.8, -.7, "fblr")      # its core, all there is of it from afar
            for k in (-1, 1):
                K.signal(m, w, c + k * (b - a) * .3, yF + .2, effort=1)
            w.box(m, "ar_sign_navy", c - .32, c + .32, yF + .02, yF + .5, .02, .06, "flrtb")      # a blank square plate
            for k, d in ((.3, 1.2), (.7, 1.2), (.3, 3.4), (.7, 3.4), (.5, 5.6)):        # tubes under the ceiling
                u = a + (b - a) * k
                m.flat("kit_lamp", [[w.at(u - .5, -d), w.at(u + .5, -d), w.at(u + .5, -d - .12), w.at(u - .5, -d - .12)]], yF - .01, False)
                if A.ctx.lit is not None:
                    A.ctx.lit.face("lit_neutral", [w.P(u - .5, yF - .018, -d - .12), w.P(u + .5, yF - .018, -d - .12), w.P(u + .5, yF - .018, -d), w.P(u - .5, yF - .018, -d)],
                                   [(16.0, 30.9)] * 4)
        elif t == "P":
            _service_door(A, w, a, b, yF, i, office=True)
        elif t in "CT":                                   # a shop under the deck
            mine = [j for j, (q, _) in enumerate(toks) if q == t]
            G.CLOSEUP.comm_shops.deck_shop(A.mesh, A.ctx, w, a, b, yF, t, mine.index(i), len(mine), A.wall)
        elif t == "V":                                    # louvred openings over a masonry apron
            w.rect(M, A.wall, a, b, -.2, yF)
            r = K.Rect(a + .25, b - .25, 1.2, yF - .25)
            w.rect(dm, "ar_sash_grey", r.u0 + .03, r.u1 - .03, r.y0 + .03, r.y1 - .03, .008)
            for j in range(3):
                K.louvre(m, w.out(.01), K.Rect(r.u0 + r.w * j / 3 + .02, r.u0 + r.w * (j + 1) / 3 - .02, r.y0, r.y1), mat="ar_sash_grey", pitch=.16, effort=1)
            K.sill(m, w, r, lk["sill"], effort=2)
            w.box(dm, lk["foot"], a, b, -.2, .4, 0, .05, "ft")
        elif t == "X":
            w.rect(M, A.wall, a, b, -.2, yF)
            K.bricked_up(m, w, K.Rect(a + .6, b - .6, 1.0, yF - .3), A.newer, sill_mat=lk["sill"], effort=2)
            w.box(dm, lk["foot"], a, b, -.2, .4, 0, .05, "ft")
        else:                                             # a small office or shop window
            w.rect(M, A.wall, a, b, -.2, yF)
            _window(A, w, a + .8, b - .8, 1.0, yF - .35, i, sash="show")
            w.box(dm, lk["foot"], a, b, -.2, .4, 0, .05, "ft")
    _parapet(A, w, ua, ub, marks, "plain")
    K.sprinkler_connection(m, w.out(.08), marks[2], .95, effort=2)
    K.alarm_bell(m, w.out(.08), marks[2], 2.6, effort=2)
    K.camera(m, w.out(.08), marks[1], 3.1, effort=1)


# ---- 808: the Fuller Building ------------------------------------------------------------------------
# READ in the National Register nomination: five storeys of Indiana limestone; large show windows on
# the ground and second floors across the front and two bays of the side; fluted pilasters from the
# second floor up, three windows between them; stylized rosettes over the pilasters; a granite base
# about 3 feet high; the entrance between two fluted pilasters under a large entablature, a grille
# and an anthemion band over the door, an oval medallion above; overhead doors at the west end. The
# medallion and every panel stay blank. Sizes are ESTIMATES.

def _monument(A, w, back, u0, u1, yF, i):
    """The entrance bay: narrow show windows either side of a stone doorway two pilasters wide."""
    lk, m, M, st = A.lk, A.m, A.mesh, A.lk["stone"]
    trim, c = lk["trim"], (u0 + u1) / 2
    ow, pil, hh = .98, .75, 4.35                          # half the doorway, the pilasters, their height
    a, b = c - ow - pil - .12, c + ow + pil + .12
    keep = A.lk
    A.lk = {**lk, "kb": .9}
    for x0, x1 in ((u0, a), (b, u1)):
        _glazing(A, back, x0, x1, yF, i * 3 + (x0 > u0), lites="2")
    A.lk = keep
    r = K.Rect(c - ow, c + ow, -.2, 4.0)
    bk = _hole(A, w, st, a, b, -.2, yF, r, .55, "ar_sash_bronze", reveal=st)
    for u, s in ((a, 1), (b, -1)):
        w.box(M, st, u - .001, u + .001, -.2, yF, -lk["d"], 0, "l" if s > 0 else "r")
    _bank(A, bk, c, "2", .15, (.10, [(.2, .8, 1, "panel"), (.92, 2.16, 1, "glass")]), i, .86, 2.3, mat="ar_sash_bronze", metal="kit_brass", frame="ar_sash_bronze")
    w.box(M, lk["foot"], c - ow - .1, c + ow + .1, -.2, .15, -.5, .16, "flrt")        # one granite step
    _pane(A, bk, c - .84, c + .84, 2.62, 3.56, SHOW1, i, .006, A.lit0)               # the hall behind the grille
    K.lattice_panel(_Bare(m), bk, K.Rect(c - .9, c + .9, 2.56, 3.62), pitch=.12, bar=.018, kind="square", mat="ar_sash_bronze", dark="glass_dark", border=.07, d=.05, effort=1)
    bk.box(m, "ar_sash_bronze", c - .9, c + .9, 3.68, 3.96, 0, .05, "ftb")
    for j in range(6):
        K.ornament(m, bk, c - .75 + .3 * j, 3.71, .22, "leaf", "kit_brass", d=.03, o=.05, effort=1)
    for s in (-1, 1):
        u = c + s * (ow + .06 + pil / 2)
        K.pilaster(m, w, u, .0, hh, width=pil, d=.13, mat=trim, base=.42, cap=.34, order="tuscan", effort=2)
        _reeds(m, w.out(.13), u - pil * .42, u + pil * .42, .48, hh - .40, 6, trim)
        w.box(A.dm, st, u - pil / 2 + .02, u + pil / 2 - .02, .0, hh, 0, .1, "flr")
        K.lantern(m, w.out(.13), u, 2.7, mat="ar_sash_bronze", h=.6, o=.02 + .16, square=True, effort=2)
        K.glow(A.ctx, w, K.Rect(u - .1, u + .1, 2.52, 2.86), o=.45)
    e0, e1 = a + .02, b - .02                             # the entablature, .3 proud, and the medallion on it
    w.box(M, st, e0, e1, hh, hh + .72, 0, .2, "flrb")
    K.sweep(A.dm, w.part(e0, e1), K.cornice_profile(.26, .16, 1), trim, y=hh + .72, out=.2)
    K.sweep(m, w.part(e0, e1), K.string_profile(.10, .04, 2), trim, y=hh + .16, out=.2)
    K.ornament(m, w.out(A.lk["pd"]), c, A.ys[1] + .02 + .30, .92, "oval", trim, d=.09, ratio=.76, back=st, effort=2)
    for u in (e0 + .35, e1 - .35):
        K.ornament(m, w.out(.2), u, hh + .47, .3, "rosette", trim, petals=12, effort=1)
    K.downlight(m, w, c, -.26, 4.0, r=.11, rim="ar_sash_bronze", ctx=A.ctx, on=16.4, off=24.5)


# The corner since 2020 (LOOKED AT in the architect's photographs, refs/survey/thurman-center.md): the glass of the first bay and of
# the second stands back behind the piers and one walks in under the building; a granite wall as high as a seat's back closes the
# second bay to the street; the third has the doors of the long corridor. A thin red canopy runs along all three and round the corner.
BACK = 3.3                                                # m: how far the glass stands back (ESTIMATE)
SOFFIT, LIP = 3.12, 3.36                                  # the canopy's underside and top
LOBBY = 4.3                                               # m of the second bay that the glazed porch takes


def _corner(A, east, front):
    lk, m, M, dm = A.lk, A.m, A.mesh, A.dm
    E, F = east[0], front[0]
    d, st, gr, sash, red, yF = lk["d"], lk["stone"], lk["foot"], lk["sash"], "ar_canopy_red", east[5]
    bays = {t[0]: (a[1], b[0]) for a, b, t in zip(east[3], east[3][1:], east[4])}
    (c0, c1), (r0, r1), (a0, a1) = (bays[t] for t in "CRA")
    n0, n1 = front[3][0][1], front[3][1][0]
    L, s = E.L, r0 + LOBBY                                # s: the porch's front, where the doors are
    p0, p1 = BACK - .12, BACK + .78                       # the pier on the avenue that the glass runs into
    keep, eb, fb = A.lk, E.out(-d), F.out(-d)
    bare = {**lk, "trans": "none", "kb": .34, "bulk": "panel"}

    def over(back, u0, u1, n):
        """The old transom over the canopy, its shades down (under it lies the arcade, no room), and the beam behind the canopy."""
        back.rect(M, "ar_shade", u0, u1, LIP, yF, 0.0)
        back.box(M, sash, u0, u1, SOFFIT + .012, LIP + .05, -.12, .05, "ftbk")
        for y in (LIP, yF - .06):
            back.box(m, sash, u0, u1, y, y + .06, 0, .09, "ftb")
        for k in range(n + 1):
            u = u0 + (u1 - u0) * k / n
            back.box(dm, sash, max(u0, u - .03), min(u1, u + .03), LIP, yF, 0, .08, "flr")

    # under the building: floor, red ceiling, the backs of the piers, the glass
    M.flat("shops_floor", [[E.at(s, d), E.at(L, d), E.at(L, -BACK), E.at(s, -BACK)]], .015, True)
    M.flat(red, [[E.at(s), E.at(L), E.at(L, -BACK), E.at(s, -BACK)]], SOFFIT, False)
    corner = L - n0
    E.box(M, st, corner, L, GRANITE, SOFFIT, -n0, 0, "lk")
    E.box(M, gr, corner - .02, L, -.2, GRANITE, -n0 - .02, 0, "lkt")
    g = lk["pd"] + .045                                   # the granite's own corner
    E.box(dm, gr, L - .03, L + g, -.2, GRANITE, .0, g, "frt")
    E.box(M, st, r1, a0, GRANITE, SOFFIT, -.8, 0, "lrk")
    E.box(M, gr, r1 - .02, a0 + .02, -.2, GRANITE, -.82, 0, "lrkt")
    F.box(M, st, p0, p1, GRANITE, yF, -.8, lk["pd"] * .5, "flr")
    F.box(M, gr, p0 - .02, p1 + .02, -.2, GRANITE, -.8, lk["pd"] * .5 + .03, "flrt")
    A.lk = bare
    glass = E.out(-BACK)
    n = 3
    for k in range(n):
        u0, u1 = s + (L - .1 - s) * k / n, s + (L - .1 - s) * (k + 1) / n
        _glazing(A, glass, u0, u1, SOFFIT, 40 + k, lites="3", kb=.34)
    # the porch: its doors look along the way in, its side stands over the granite wall
    P = K.Wall(E.at(s, -d - .2), E.at(s, -BACK), n=E.eu)
    w = P.L
    P.rect(M, sash, 0, w, -.2, SOFFIT, -.03)
    _bank(A, P, w / 2, "s2s", .02, "entrance", 41, .92, 2.25, side=.4, transom=.5, mat=sash, metal="kit_steel", frame=sash)
    K.downlight(m, E, s + 1.6, -BACK / 2, SOFFIT, r=.11, rim=red, ctx=A.ctx, on=16.4, off=24.5)
    for u in (s + 5.4, (a0 + a1) / 2 - 1.4, (a0 + a1) / 2 + 2.0):
        K.downlight(m, E, u, -BACK / 2, SOFFIT, r=.11, rim=red, ctx=A.ctx, on=16.4, off=24.5)
    _glazing(A, E.out(-d - .2), r0, s, SOFFIT, 44, lites="3", kb=.0)
    A.lk = keep
    # the granite wall before the second bay
    E.box(M, gr, r0, r1, -.2, .86, -d - .19, .02, "ftk")
    E.box(dm, lk["trim"], r0, r1, .86, .93, -d - .21, .05, "ftbk")
    # the corridor's doors
    c = (c0 + c1) / 2
    A.lk = {**bare, "kb": .12}
    _glazing(A, eb, c0, c1, SOFFIT, 45, lites="4", kb=.12, doors=[(c - 1.52, c + 1.52)], head=2.9)
    _bank(A, eb, c, "s2s", .02, "entrance", 46, .92, 2.25, side=.45, transom=.5, mat=sash, metal="kit_steel", frame=sash)
    A.lk = keep
    # the avenue's half of the first bay: open beside the corner, then a pier and a display window
    A.lk = {**lk, "kb": .5}
    _glazing(A, fb, p1, n1, yF, 47, lites="3")
    A.lk = keep
    for back, u0, u1, n in ((eb, c0, c1, 4), (eb, r0, r1, 4), (eb, a0, a1, 4), (fb, n0, p0, 2)):
        over(back, u0, u1, n)
    # the canopy, one thin red line
    o, z = .62, p1 - .1
    E.box(M, red, c0 - .5, L, SOFFIT + .02, LIP, 0, o, "fltb")
    F.box(M, red, -o, z, SOFFIT + .02, LIP, 0, o, "frtb")
    K.joints(m, E.out(o), [c0 - .5 + (L + .5 - c0) * k / 15 for k in range(1, 15)], (), c0 - .5, L, SOFFIT + .03, LIP - .01, mat="ar_banner_maroon", width=.015, o=.003)
    # plain banners between the pilasters: no lettering
    for w, u in ((E, (r0 + c1) / 2), (F, front[3][1][0] + .55), (F, front[3][4][0] + .55)):
        q, y0, y1 = w.out(.95), A.ys[1] + 1.5, A.ys[3] + 1.6
        for y in (y0, y1):
            w.box(dm, "kit_black", u - .02, u + .02, y - .02, y + .02, lk["pd"], 1.45, "lrtb")
        for a, b, mat in ((-.5, .5, "ar_banner_maroon"),):
            pw = K.Wall(w.at(u, .42), w.at(u, 1.42))
            for sgn in (1, -1):
                v = pw if sgn > 0 else K.Wall(pw.b, pw.a)
                v.rect(M, mat, 0, 1.0, y0, y1)
                for t in (.12, .82):
                    v.rect(m, "ar_banner_line", t, t + .05, y0 + .4, y1 - .4, .006)


def _fuller(A, info):
    """What the fronts of 808 have over the common machinery: flutes, rosettes, the leaf bands."""
    lk, m = A.lk, A.m
    by = {t[0]: f for f in A.fronts for t in f[4]}
    _corner(A, by["A"], by["N"])
    for w, ua, ub, piers, toks, yF in A.fronts:
        o, y0, y1 = lk["pd"] * .8, A.ys[1] + .42, A.y_eave - .14
        for p0, p1 in piers:
            c, hw = (p0 + p1) / 2, lk["pw"] * .36
            w.rect(A.dm, "named_ful_flute", c - hw, c + hw, y0, y1, o + .004)
            for j in range(7):                            # raised fillets between eight flutes, to be seen from across the avenue
                x = c - hw + 2 * hw * (j + 1) / 8
                w.box(A.dm, lk["stone"], x - .026, x + .026, y0, y1, o, o + .032, "flr")
            K.ornament(m, w.out(.012), c, (A.y_eave + A.rim - .6) / 2 + .04, .62, "rosette", lk["trim"], d=.07, petals=12, effort=1)
        for (p0, p1), (q0, q1), t in zip(piers, piers[1:], toks):
            K.panel(m, w.out(.012), K.Rect(p1 + .5, q0 - .5, A.y_eave + .16, A.rim - .74), lk["trim"], raise_=.03, edge=.06, fielded=True, effort=1)
            if t[0] == "S":
                back, yT = w.out(-lk["d"]), yF - lk["th"]
                back.box(m, "ar_sash_bronze", p1 + .02, q0 - .02, yT - .16, yT + .12, .02, .10, "ftb")
                k = round((q0 - p1) / .3)
                for j in range(k):
                    K.ornament(m, back, p1 + (q0 - p1) * (j + .5) / k, yT - .13, .2, "leaf", "kit_brass", d=.02, o=.10, effort=0)
    return 0.0


# ---- the 37 buildings --------------------------------------------------------------------------------
# walls: edge index of the outline (as build_ordinary() lists them) -> regions of bays, left to right
# as one faces the wall. Kinds: show (shop front), side, rear (service walls), court (a plainer one, down
# a slot or over the Turnpike), deck (car park), blank.
#
# BAYS. Shop fronts: S show window, D show window with a shop door, E set-back entry, O street door of
# the offices, G roller door, H sectional door with lites, W workroom window over an apron, P service
# door, M the Fuller entrance. After the letter: l r place of the door, a awning, n sign panel, g sign
# panel under gooseneck lamps, b blade sign, k flat canopy, f full-width door, x open grille.
# Service walls: W steel window, G H vehicle doors, L loading dock, P service door, Q office door,
# V louvres, X bricked up, Z small high windows, B blank. A number repeats a letter.
#
# Uses, years, storeys and street numbers are READ (module docstring); the arrangement is generic.

SPECS = {
    # 730: 1919, motor sales; the filing counts three storeys
    "way/1235201680": dict(look=look(CREAM, m=2, parapet="shield", awning="ar_awning_green", sign="ar_sign_green", roll="ar_roll_green", service="ar_door_green"),
                           style="brick", n_up=2, main=2, kit=("sprinkler", "camera"),
                           walls={2: "show E S Sg S S", 1: "side W2 P W2 G W X W Z | show=6.6 S"}),
    # 15 St Mary's Street: one low storey, a parking and service shed
    "way/1235201681": dict(look=look(FRAME, wall="buff", sash="ar_sash_grey", roll="ar_roll_grey", rollw=3.3, rollh=2.6, service="ar_door_blue", door="ar_door_blue", sill="ar_trim_concrete"),
                           style="buff", main=2, walls={0: "blank=14.0 | side W P X", 3: "slot=16.0 | blank", 2: "side G Q W W G", 1: "court W4 X W3 P W4 V W2 X W3"}),
    # 744: the car park; 736 a coffee house in its two east bays, 738 a restaurant in the third (comm_shops.py deck_shop())
    "way/468538536": dict(look=look(FRAME, pier=CONC, fascia=CONC, trim="ar_trim_concrete", sash="ar_sash_black", service="ar_door_grey", door="ar_door_grey", foot="ar_granite_dark"),
                          style="brick", n_up=1, main=5, walls={5: "deck C C T V Y V P V V"}),
    # 750, 766: the public workshop (READ), its front all glass
    "way/29513001": dict(look=look(STEEL, lobby=True, sash="ar_sash_black", lites="6", trans="2", kb=.18, bulk="tile", bulkmat="ar_tile_dark", roll="ar_roll_grey", th=.95, entry=2.6,
                                   deep=1.2, parapet="diamonds", door="ar_sash_black", metal="kit_steel", service="ar_door_grey", m=3),
                         style="brick", main=2, kit=("intercom", "camera"),
                         walls={2: "show Hf S Enl", 3: "side W2 V W P W2 V W2", 4: "rear P", 5: "court W V", 6: "court W2 G W3 P", 7: "court W X W2 V W"}),
    # 808: see _fuller()
    "relation/65269": dict(look=look(GREY, lobby=True, wall="buff", stone=STONE_LL, pier=STONE_LL, fascia=STONE_LL, trim="ar_trim_lime", sill="ar_trim_lime", pw=1.1, pd=.14, fh=.62, cornice=(.32, .16),
                                     dress="base", frieze="none", orn=None, sash="ar_sash_bronze", trans="8", th=.85, kb=.9, bulk="panel", bulkmat="ar_granite",
                                     foot="ar_granite", m=3, second="show", parapet="none", roll="ar_roll_tan", service="ar_door_grey", up="run", shead="soldier", head="flat",
                                     closed=True),           # seen from far across the avenue: no daylight beside its deep windows
                           style="buff", n_up=4, g=5.6, main=0, extra=_fuller,
                           walls={0: "show N S2 M S3 Gf", 4: "show W3 C R A", 3: "court W2 G W3 P W2 L W3 X W2 V", 2: "rear W P W", 1: "side W3 V W P W3 X W2"}),
    # 830-846A: five shops under one roof
    "way/1189678829": dict(look=look(WHITE, fh=1.0, frieze="lozenge", parapet="tablets", awning=("ar_awning_navy", "ar_awning_sand", "ar_awning_green"),
                                     sign=("ar_sign_navy", "ar_sign_red", "ar_sign_cream", "ar_sign_green"), door="ar_door_oak", th=.7, lites="2", trans="8", bulkmat="ar_bulkhead_black"),
                           style="buff", main=2, steps=2, kit=("camera",),
                           walls={3: "side=9.1 W X W | blank", 2: "show Sa Drn Sa Drg En Sa Dlg S Dla", 0: "rear P W2 P W X P W2 V P W2 P W", 1: "side W2 Z W P W"}),
    # 874-880: shops on the avenue; workshops to Dummer Street
    # 163-173 Amory Street: two storeys of small offices in the filed 24 feet
    "way/1189678830": dict(look=look(BRICK, lobby=True, wall="buff", sash="ar_sash_green", usash="ar_sash_green", door="ar_door_green", service="ar_door_green", parapet="plain", head="soldier"),
                           style="buff", n_up=1, g=3.15, main=0, walls={3: "side=9.0 W P W | blank", 0: "side W Q W2 Q W2 Q W2", 1: "rear Z", 2: "rear P W"}),
    "way/29889824": dict(look=look(STEEL, wall="buff", roll="ar_roll_green", service="ar_door_brown", door="ar_door_brown", shead="steel", head="steel", sill="ar_trim_concrete", foot="ar_trim_concrete"),
                         style="buff", main=5, walls={4: "blank=22.6 | side W P W", 5: "side G W Q W", 2: "rear L W P W V", 3: "side W3 X W2 V W3 P W2"}),
    # 888: 1924, offices over shops
    "way/1189678820": dict(look=look(CAST, wall="buff", m=2, parapet="tablets", sign=("ar_sign_brown", "ar_sign_green"), door="ar_door_oak", awning="ar_awning_sand", roll="ar_roll_dark"),
                           style="buff", main=2, kit=("sprinkler", "camera"),
                           walls={2: "show Dln Sg S Drn O", 0: "rear L W P W G W V", 1: "court W4 V W3 P W4 X W3 V W4"}),
    # 890: floor-to-ceiling glass at the street (READ)
    "way/1189678819": dict(look=look(CREAM, pier=STONE_G, fascia=STONE_G, trim="ar_trim_grey", sill="ar_trim_grey", dress="stone", sash="ar_sash_bronze", trans="none", kb=.12, bulk="none", bulkmat="ar_sash_bronze",
                                     lites="2", frieze="none", parapet="panels", door="ar_sash_bronze", metal="kit_steel", entry=2.5, deep=1.15, splay=.1, m=2, roll="ar_roll_grey", foot="ar_granite_dark"),
                           style="brick", main=5, kit=("intercom", "camera", "sprinkler"),
                           walls={5: "show S Dln S Eln", 0: "show=7.6 S | side W3 V W3 P W3 X W2 G W2 P", 3: "rear G W P W V W", 1: "blank", 2: "blank"}),
    # 900: 1916
    "way/1189678825": dict(look=look(WHITE, m=2, parapet="lozenge", sash="ar_sash_green", sign=("ar_sign_cream", "ar_sign_navy"), awning="ar_awning_navy", bulk="tile", bulkmat="ar_tile_dark", roll="ar_roll_grey", door="ar_door_black"),
                           style="brick", main=2, kit=("camera",),
                           walls={3: "slot=50.0 | blank", 2: "show Sn Dl Erg S Sa", 1: "side W2 P W3 G W3 X W2 V W2 P W2 | show=7.1 S", 0: "rear L W P W G W X W"}),
    # 910
    "way/29932285": dict(look=look(CAST, wall="buff", dress="stone", m=3, parapet="blocks", sash="ar_sash_black", trans="8", bulkmat="ar_bulkhead_green", door="ar_door_oak", sign="ar_sign_green", roll="ar_roll_tan", entry=2.5),
                         style="buff", main=0, kit=("sprinkler", "lamps"), walls={0: "show E Sn G", 1: "court W3 V W2 X W3 V W2", 2: "blank"}),
    # 916-922: four numbers, two storeys (READ) in the same height
    "way/29823830": dict(look=look(CREAM, dress="brick", pier="brick", fascia=TERRA, frieze="panels", trim="ar_trim_cream", sash="ar_sash_black", trans="prism", lites="3", bulk="tile", bulkmat="ar_tile_brick",
                                   parapet="diamonds", m=3, awning=("ar_awning_red", "ar_awning_sand"), sign=("ar_sign_black", "ar_sign_red", "ar_sign_cream"), door="ar_door_red", roll="ar_roll_red", orn="lozenge"),
                         style="brick", n_up=1, g=5.4, main=0, kit=("camera",),
                         walls={0: "show Drn Sa Dlg Er Sa Dln", 1: "court W3 P W2 V W3 X W2", 2: "rear G W2 P W3 G V W", 3: "court W3 X W3 V W3"}),
    # the two service ranges on Dummer Street
    "way/1189678823": dict(look=look(BRICK, sash="ar_sash_black", roll="ar_roll_grey", service="ar_door_grey", door="ar_door_grey", shead="soldier", head="soldier", parapet="plain", rollw=3.4),
                           style="brick", main=0, walls={0: "rear G W Q W2 G W V G", 2: "court W3 P W2 X W2"}),
    "way/1189678824": dict(look=look(FRAME, wall="buff", sash="ar_sash_green", roll="ar_roll_green", service="ar_door_green", door="ar_door_green", shead="flat", head="steel", sill="ar_trim_concrete", rollw=3.0),
                           style="buff", main=0, walls={0: "rear L W L Q W W X W Z", 2: "court W4 V W4"}),
    # 928: BU's School of Hospitality, 1949: plain steel sash, no classical trim
    "way/1189678822": dict(look=look(BRICK, lobby=True, dress="plain", pier="brick", fascia=STONE_G, trim="ar_trim_grey", sill="ar_trim_grey", frieze="none", sash="ar_sash_grey", trans="none", lites="3", kb=.55, bulk="panel",
                                     bulkmat=STONE_G, orn=None, parapet="plain", door="ar_door_oak", metal="kit_steel", pilasters=False, m=2, up="run", entry=2.6, pd=.05, cornice=(.12, .06), deep=1.0, splay=0.0,
                                     floor="ar_trim_concrete", sign="ar_sign_red", rim="ar_trim_grey"),
                           style="brick", main=2, kit=("lamps", "intercom", "camera"), walls={0: "blank=12.0 | court W2", 2: "show Enkl S S", 1: "side W3 V W2 P W3 X W2"}),
    # 930: 1916
    "way/300843497": dict(look=look(GREY, pier=TERRA_WHITE, fascia=TERRA_WHITE, trim="ar_trim_white", sill="ar_trim_white", m=2, dress="reeded", parapet="shield", sash="ar_sash_black", trans="8",
                                    bulk="panel", bulkmat="ar_bulkhead_red", orn="cartouche", sign=("ar_sign_navy", "ar_sign_brown"), awning="ar_awning_navy", door="ar_door_red", roll="ar_roll_dark", frieze="panels"),
                          style="brick", main=8, kit=("sprinkler", "camera"),
                          walls={8: "show El Sg Sn Drb G", 4: "rear W P W2 V", 5: "blank", 1: "side W2 G W P", 2: "rear G W2 P W2 L W X W3 G W P W2 V W"}),
    # 940: the corner of Pleasant Street, its corner cut off
    "way/1189678827": dict(look=look(CREAM, wall="buff", m=2, parapet="panels", orn="rosette", sash="ar_sash_bronze", bulkmat="ar_tile_buff", awning="ar_awning_red", sign="ar_sign_brown", door="ar_door_oak", roll="ar_roll_tan", frieze="lozenge"),
                           style="buff", main=0, kit=("camera", "sprinkler"), steps=0,
                           walls={0: "show Sa Ern S", 1: "show S", 2: "show=7.2 S | side W2 P W2 G W3 X W2 V W"}),
    # the shed behind 966 and 972: one storey
    "way/212273577": dict(look=look(METAL, up="run", sill="ar_trim_concrete", service="ar_door_grey"), style="brick", main=3, one=True, walls={3: "rear P Z", 0: "rear B", 1: "rear Z", 2: "rear B"}),
    # 1022-1024: two shops
    "way/1119478978": dict(look=look(WHITE, wall="buff", pier="brick", fascia="ar_sash_black", frieze="steel", fh=.62, cornice=(.12, .08), dress="brick", orn="roundel", trans="8", m=2, parapet="lozenge",
                                     awning="ar_awning_green", sign=("ar_sign_cream", "ar_sign_green"), door="ar_door_blue", bulkmat="ar_bulkhead_blue"),
                           style="buff", main=2, kit=("lamps",), walls={3: "flush=22.3 W2 X W2 V W2 | side X W2 V", 1: "blank=2.9 | court=6.2 W2 | blank=19.3 | side X W", 2: "show Dra E Dl", 0: "rear G W P W"}),
    # 871: BU's College of General Studies, 1924; three pairs of doors (the look is generic)
    "way/29939094": dict(look=look(CAST, lobby=True, dress="brick", pier="brick", fascia=STONE_G, trim="ar_trim_grey", sill="ar_trim_grey", trans="8", sash="ar_sash_green", bulk="panel", bulkmat="ar_bulkhead_green", orn="roundel",
                                   parapet="blocks", m=2, entry=5.5, splay=.06, leaf=.80, plan="222", door="ar_door_oak", metal="kit_brass", frieze="panels", deep=1.2, pw=.8, roll="ar_roll_green"),
                         style="brick", n_up=3, main=1, kit=("lamps", "intercom", "camera", "sprinkler"),
                         walls={1: "show S S S Ek S S", 0: "side W3 V W3 P W3 X W4", 2: "side W3 V", 4: "side W P W", 3: "blank", 5: "blank", 7: "blank=3.6 | court L W2 P W3 G W"}),
    # 881: 1926, offices, seven storeys (READ)
    "way/29822911": dict(look=look(CREAM, lobby=True, pier=TERRA_GREY, fascia=TERRA_GREY, trim="ar_trim_grey", sill="ar_trim_grey", dress="panel", orn="cartouche", sash="ar_sash_black", bulk="tile", bulkmat="ar_tile_dark", m=2, parapet="shield",
                                   door="ar_door_oak", belt=True, sign="ar_sign_grey", roll="ar_roll_dark", frieze="ornament"),
                         style="brick", n_up=6, main=6, kit=("camera", "sprinkler"),
                         walls={6: "show S Sn S O S Drn S S", 5: "side G W P W2 V W | show=6.3 S", 7: "show=6.3 S | side W2 V W2 P W", 0: "rear W L W", 1: "blank", 2: "rear W P W3", 3: "blank", 4: "rear G W2 P"}),
    "way/29630322": dict(look=look(STEEL, sash="ar_sash_green", lites="3", trans="8", bulk="panel", bulkmat="ar_bulkhead_green", parapet="diamonds", door="ar_door_green", sign="ar_sign_green", awning="ar_awning_sand", m=2, roll="ar_roll_green", orn="lozenge", head="soldier"),
                         style="brick", main=4, walls={4: "show Sg Er", 0: "rear G P W", 1: "court W2 X W2 V W2"}),
    "way/408045393": dict(look=look(CAST, m=2, sash="ar_sash_black", trans="2", dress="panel", orn="lozenge", parapet="panels", bulkmat="ar_bulkhead_red", door="ar_door_black", sign="ar_sign_black", awning="ar_awning_red", roll="ar_roll_grey"),
                          style="buff", main=4, walls={4: "show Sa Eg S", 2: "rear W P G", 1: "court W2 V W2 X W2", 0: "blank"}),
    # 963-969: a club and two shops (READ), four numbers
    "way/408045310": dict(look=look(GREY, sash="ar_sash_black", trans="8", lites="2", orn="roundel", parapet="diamonds", bulk="panel", bulkmat="ar_bulkhead_black", door="ar_door_black", awning=("ar_awning_navy", "ar_awning_red"),
                                    sign=("ar_sign_black", "ar_sign_navy", "ar_sign_cream"), roll="ar_roll_dark", head="cap"),
                          style="brick", main=2, kit=("camera",), walls={2: "show Dra Dlg En Drb S", 0: "rear L W P W G W P"}),
    # 971-975: three numbers
    "way/408045354": dict(look=look(CAST, wall="buff", stone=STONE_L, pier=STONE_L, fascia=STONE_L, dress="stone", m=2, sash="ar_sash_green", trans="8", bulk="panel", bulkmat="ar_bulkhead_green", parapet="none", orn="shield", door="ar_door_green",
                                    sign=("ar_sign_green", "ar_sign_cream"), awning="ar_awning_green", roll="ar_roll_tan"),
                          style="buff", main=2, kit=("sprinkler",), walls={2: "show Dlb Sn E Drn", 0: "rear G W P W L W", 1: "side W4 V W2 P W3 X W3"}),
    "way/29930124": dict(look=look(STEEL, m=2, sash="ar_sash_bronze", lites="3", trans="prism", orn="roundel", parapet="panels", bulk="tile", bulkmat="ar_tile_buff", door="ar_door_oak", sign="ar_sign_brown", roll="ar_roll_grey", head="soldier"),
                         style="brick", main=2, kit=("camera", "sprinkler"), walls={2: "show S Sn E S G", 0: "rear L W P W X W G W", 3: "side W3 V W3 P W3 X W2"}),
    # 989: a public health office (READ): no vehicle door in its front
    "way/29828853": dict(look=look(WHITE, lobby=True, pier=STONE_G, fascia=STONE_G, trim="ar_trim_grey", sill="ar_trim_grey", dress="stone", frieze="panels", orn=None, m=2, sash="ar_sash_blue", trans="2", bulk="panel", bulkmat="ar_bulkhead_blue",
                                   parapet="blocks", door="ar_door_blue", metal="kit_steel", sign="ar_sign_navy", roll="ar_roll_blue"),
                         style="brick", main=2, kit=("camera",), walls={2: "show S O S S", 0: "rear G W P W V W", 1: "side W3 X W3 V W3 P W2"}),
}
BUILDINGS |= set(SPECS)
# The map's outlines of neighbours overlap by up to 0.6 m once each is drawn at its full size. What each
# end of a wall gives up of that (half, and a joint), so that the two end piers stand side by side.
LAPS = {
    "way/1189678819": {3: (0, 0.31), 5: (0.31, 0)},
    "way/1189678820": {0: (0.31, 0), 2: (0, 0.31)},
    "way/1189678822": {2: (0, 0.14)},
    "way/1189678823": {0: (0.14, 0.31)},
    "way/1189678824": {0: (0.31, 0.31)},
    "way/1189678825": {0: (0.31, 0)},
    "way/1189678827": {0: (0.14, 0), 2: (0, 0.14)},
    "way/1189678830": {0: (0.14, 0)},
    "way/29513001": {2: (0.14, 0)},
    "way/29630322": {0: (0.14, 0), 4: (0.31, 0)},
    "way/29889824": {5: (0, 0.14)},
    "way/300843497": {1: (0.14, 0), 2: (0, 0.14), 8: (0.14, 0.14)},
    "way/408045310": {0: (0.31, 0.14), 2: (0.14, 0.31)},
    "way/408045354": {0: (0.14, 0), 2: (0, 0.14)},
    "way/408045393": {0: (0.31, 0), 2: (0, 0.31), 4: (0.31, 0.31)},
    "way/468538536": {5: (0, 0.14)},
}


def configure(b, v):
    """The setting-up of an auto-row volume that its spec decides (called from ord_conf_auto)."""
    spec = SPECS.get(b.ref)
    if not spec:
        return
    v.style = spec["style"]
    o = v.ord
    o["n_up"], o["g"] = spec.get("n_up"), spec.get("g")
    o["bay"], o["rear"], o["wide"] = 7.0, False, False
    v.trim_mat = spec["look"]["trim"]
    if spec.get("one"):
        v.parapet = .45


def finish(mesh, b, ctx, vols, top):
    """Nothing more to add: walls() draws all three tiers while the building is put up."""
