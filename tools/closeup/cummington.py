"""The College of Communication (640 Commonwealth Ave) and Cummington Mall 24, 30-38, 44 and 48-52.

These five are drawn whole here, silhouette and all: landmark "cummington" of the generator calls
build(). No painted atlas bands: walls of flat colour with real holes for the windows, set-back glass,
bars on the detail tier, joints on the close one. What each wall shows, from which published photograph,
and what is NOT RESOLVED: refs/survey/com-cummington-as-built.md. Heights are the filed ones.

Letters and names are left out on purpose; the plates and fascias that carry them are blank.
"""
import math

from . import kit as K

G = None

LSE, B30, B44, B48, COM = "way/697017104", "way/697017103", "way/697017102", "way/29825269", "way/29787983"
# top of the walls (m, filed), for the neighbours' party walls: main() puts them into ctx.heights
HEIGHTS = {LSE: 49.4, B30: 12.2, B44: 29.6, B48: 9.6, COM: 14.3}
BUILDINGS = set(HEIGHTS)        # for check_closeup.py --area; build() draws all of it, there is no finish()

PLAIN = {
    # 24
    "cum_lse_brick": (158, 116, 100), "cum_lse_precast": (206, 196, 174), "cum_lse_frame": (110, 116, 120),
    "cum_lse_glass": (80, 100, 112), "cum_lse_pale_paint": (190, 202, 206), "cum_lse_bay_frame": (125, 127, 140),
    "cum_lse_bay_glass": (88, 116, 126), "cum_lse_entry_metal": (107, 100, 96), "cum_lse_blade_metal": (92, 97, 101),
    "cum_lse_line_paint": (92, 66, 56),
    # the painted fronts of 30-38 and 48
    "cum_white_paint": (230, 233, 236), "cum_grey_brick": (169, 178, 190), "cum_grey_paint": (169, 178, 190),
    "cum_dado_brick": (111, 122, 138), "cum_back_paint": (234, 230, 220), "cum_pink_paint": (220, 195, 179),
    "cum_blue_paint": (138, 151, 158), "cum_bluesash_frame": (95, 127, 142), "cum_pale_paint": (201, 205, 208),
    "cum_cream_paint": (218, 211, 182), "cum_creamsash_frame": (232, 221, 180), "cum_backpink_paint": (205, 187, 174),
    # 44
    "cum_44_brick": (154, 113, 99), "cum_44_sill": (183, 175, 163), "cum_44_frame": (58, 51, 53),
    "cum_44_glass": (69, 74, 85), "cum_44_plant_duct": (86, 90, 94),
    # 640
    "cum_com_cream_panel_paint": (222, 211, 188), "cum_com_granite": (190, 179, 168), "cum_com_tower_granite": (190, 170, 152),
    "cum_com_ledge_paint": (230, 230, 224), "cum_com_plinth_paint": (84, 93, 101), "cum_com_edge_metal": (75, 80, 84),
    "cum_com_bar_frame": (201, 198, 188), "cum_com_dark_frame": (58, 61, 63), "cum_com_post_steel": (76, 90, 99),
    "cum_com_towerbar_frame": (91, 103, 112), "cum_com_tower_glass": (78, 93, 102), "cum_com_slab_concrete": (169, 166, 156),
    "cum_com_deco_paint": (222, 220, 210), "cum_com_bluegrey_paint": (108, 122, 131), "cum_com_flute_brick": (94, 109, 119),
    "cum_com_mall_paint": (228, 230, 228), "cum_com_panel_paint": (140, 151, 158), "cum_com_stack_brick": (174, 128, 111),
    "cum_com_render_paint": (236, 231, 216), "cum_com_mauve_paint": (180, 150, 139), "cum_com_mauvebar_frame": (154, 122, 108),
    "cum_com_fill_paint": (172, 146, 120), "cum_com_joint": (150, 142, 122), "cum_fire_escape_iron": (34, 34, 36),
    # door leaves: the word "door" is how the gardens and the robot player find them (tools/streets/frontage.mjs)
    "cum_door_steel": (158, 162, 164), "cum_door_grey": (118, 124, 128), "cum_door_blue": (95, 116, 128), "cum_door_dado": (92, 102, 116),
    "cum_door_dark": (58, 61, 63), "cum_door_mauve": (168, 136, 126), "cum_door_cream": (232, 221, 180), "cum_door_white": (226, 226, 220),
    "cum_door_alu": (176, 180, 183), "cum_door_bronze": (58, 51, 53),
    "cum_glass": (70, 84, 96), "cum_blind_paint": (184, 187, 184), "cum_roof": (92, 92, 92), "cum_dark": (32, 34, 38),
}


# ---- one wall ------------------------------------------------------------------------------------

class Win:
    """A hole in a wall and what stands in it. glass: material, or None (then `back`, a plain panel).
    blind: share of the pane behind a white blind, from the head. cols, rows: the panes."""

    def __init__(self, u0, u1, y0, y1, cols=1, rows=1, deep=.14, glass="cum_glass", bar="cum_com_bar_frame", blind=0.0, wide=.05,
                 lit=True, sill=None, louvre=False, thin=.022):
        self.u0, self.u1, self.y0, self.y1, self.cols, self.rows, self.deep, self.glass = u0, u1, y0, y1, cols, rows, deep, glass
        self.bar, self.blind, self.wide, self.lit, self.sill, self.louvre, self.thin = bar, blind, wide, lit, sill, louvre, thin


class Face:
    """One wall of a building, with everything that is drawn on it. w: the kit's Wall."""

    def __init__(self, mesh, ctx, key, w, lamp="lit_cool", share=.38):
        self.m, self.d, self.c, self.ctx, self.key, self.w, self.lamp, self.share = mesh, mesh.detail, mesh.close, ctx, key, w, lamp, share

    def field(self, mat, u0, u1, y0, y1, wins=(), o=0.0, reveal=None):
        """Wall of one material from u0 to u1 and y0 to y1 with holes for the windows, and the windows."""
        w, m, lap = self.w, self.m, .012
        ys = sorted({y0, y1, *(v for h in wins for v in (h.y0, h.y1) if y0 < v < y1)})
        runs = []
        for a, b in zip(ys, ys[1:]):
            mid = (a + b) / 2
            spans = w.spans([(h.u0, h.u1) for h in wins if h.y0 < mid < h.y1], u0, u1, least=.002)
            if runs and runs[-1][2] == spans:
                runs[-1][1] = b
            else:
                runs.append([a, b, spans])
        for a, b, spans in runs:
            full = len(spans) == 1 and spans[0] == (u0, u1)
            # every piece laps its neighbours and the edges of the holes a little: no seam can open between them
            t = .004
            ya, yb = (a - t if a > 0 else a, b + t) if full else (max(y0, a - lap), min(y1, b + lap))
            for p, q in spans:
                w.rect(m, mat, p - t if p > u0 else p, q + t if q < u1 else q, ya, yb, o)
        for h in wins:
            self.window(h, mat if reveal is None else reveal, o)

    def window(self, h, reveal, o=0.0):
        w, m, d = self.w, self.m, self.d
        i = o - h.deep
        w.box(m, reveal, h.u0 - 1, h.u0, h.y0, h.y1, i, o, "r")
        w.box(m, reveal, h.u1, h.u1 + 1, h.y0, h.y1, i, o, "l")
        w.box(m, reveal, h.u0, h.u1, h.y0 - 1, h.y0, i, o, "t")
        w.box(m, reveal, h.u0, h.u1, h.y1, h.y1 + 1, i, o, "b")
        if h.louvre:
            w.rect(m, "cum_dark", h.u0, h.u1, h.y0, h.y1, i)
            self.louvre(h, i)
            return
        cut = h.y1 - (h.y1 - h.y0) * h.blind
        w.rect(m, h.glass, h.u0 - .01, h.u1 + .01, h.y0 - .01, cut if h.blind else cut + .01, i)
        if h.blind:
            w.rect(m, "cum_blind_paint", h.u0 - .01, h.u1 + .01, cut, h.y1 + .01, i)
        self.bars(h, i)
        if h.sill:
            w.box(d, h.sill, h.u0 - .06, h.u1 + .06, h.y0 - .12, h.y0, i, o + .06, "flrt")
        if h.lit:
            self.light(h, i)

    def louvre(self, h, i):
        w, d = self.w.out(i), self.d
        r = K.Rect(h.u0, h.u1, h.y0, h.y1)
        K.frame(d, w, h.bar, r, r.grow(-h.wide), .1)
        n = max(3, round((r.h - 2 * h.wide) / h.thin))
        p = (r.h - 2 * h.wide) / n
        for k in range(n):
            y = r.y0 + h.wide + k * p
            w.face(d, "cum_lse_blade_metal", [(r.u0 + h.wide, y, .09), (r.u1 - h.wide, y, .09), (r.u1 - h.wide, y + p * .72, .02), (r.u0 + h.wide, y + p * .72, .02)])
        for k in range(1, h.cols):
            u = r.u0 + r.w * k / h.cols
            w.box(d, h.bar, u - .05, u + .05, r.y0, r.y1, 0, .11, "flr")
        if h.rows == 2:
            w.box(d, h.bar, r.u0, r.u1, r.y0 + r.h * .5 - .06, r.y0 + r.h * .5 + .06, 0, .11, "fb")

    def bars(self, h, i):
        w, d, r = self.w.out(i), self.d, K.Rect(h.u0, h.u1, h.y0, h.y1)
        K.frame(d, w, h.bar, r, r.grow(-h.wide), .05, returns="")
        for k in range(1, h.cols):
            u = r.u0 + r.w * k / h.cols
            w.rect(d, h.bar, u - h.thin, u + h.thin, r.y0, r.y1, .045)
        for k in range(1, h.rows):
            y = r.y0 + r.h * k / h.rows
            w.rect(d, h.bar, r.u0, r.u1, y - h.thin * .8, y + h.thin * .8, .042)

    def light(self, h, i, share=None, mat=None, on=None, off=None):
        """Light behind the pane at night: whole rooms (about 6 m of wall on one floor) go together."""
        rng = K.rng(self.key, f"{round(self.w.n[0], 1)},{round(self.w.n[1], 1)}|{int(h.y0 // 3)}|{int((h.u0 + h.u1) / 2 // 6)}")
        if rng.random() > (self.share if share is None else share):
            return
        on = 15.4 + rng.random() * 1.6 if on is None else on
        off = (24.5 + rng.random() * 5 if rng.random() < .15 else 20.2 + rng.random() * 2.6) if off is None else off
        n = min(h.cols, max(1, round((h.u1 - h.u0) / 1.4)))
        for k in range(n):
            a, b = h.u0 + (h.u1 - h.u0) * k / n, h.u0 + (h.u1 - h.u0) * (k + 1) / n
            K.glow(self.ctx, self.w, K.Rect(a + .05, b - .05, h.y0 + .06, h.y1 - .06), i + .03, mat or self.lamp, on, off)

    def box(self, tier, mat, u0, u1, y0, y1, o0, o1, faces="flrtb"):
        K.Wall(self.w.a, self.w.b, tops=True).box({"m": self.m, "d": self.d, "c": self.c}[tier], mat, u0, u1, y0, y1, o0, o1, faces)

    def grid(self, mat, u0, u1, y0, y1, du, dy, wins=(), o=.004, width=.014):
        """Panel joints between the windows, on the close tier."""
        w = self.w
        nu, ny = max(1, round((u1 - u0) / du)), max(1, round((y1 - y0) / dy))
        for k in range(1, nu):
            u = u0 + (u1 - u0) * k / nu
            for a, b in w.spans([(h.y0, h.y1) for h in wins if h.u0 - .02 < u < h.u1 + .02], y0, y1):
                w.rect(self.c, mat, u - width / 2, u + width / 2, a, b, o)
        for k in range(1, ny):
            y = y0 + (y1 - y0) * k / ny
            for a, b in w.spans([(h.u0, h.u1) for h in wins if h.y0 - .02 < y < h.y1 + .02], u0, u1):
                w.rect(self.c, mat, a, b, y - width / 2, y + width / 2, o)

    def gable(self, mat, pts, o0, o1):
        """An upright outline (u, y) over the parapet, thick from o0 to o1, seen from both sides."""
        w = K.Wall(self.w.a, self.w.b, tops=True)
        w.slab(self.m, mat, pts, o0, o1)
        back = K.Wall(w.at(w.L, o0), w.at(0, o0), tops=True)
        back.shape(self.m, mat, [(w.L - u, y) for u, y in pts])

    def lamp_at(self, u, y, mat="lit_neutral"):
        K.wall_pack(self.d, self.w, u, y, effort=1)
        K.glow(self.ctx, self.w, K.Rect(u - .13, u + .13, y - .06, y + .08), .17, mat, 16.2, 30.6)

    def leaf(self, u, width, height, mat, frame, leaves=1, style="flush", y=0.0, transom=0.0, side=0.0, glass="cum_glass", handle="lever", metal="kit_steel", o=0.0):
        return K.door(self.c, self.w.out(o) if o else self.w, u, y, width, height, leaves, style, mat, frame, glass, transom, side=side, handle=handle,
                      metal=metal, closed_by=True, far=self.d)


def outline(ring, ds):
    """The walls of a ring, each moved out by its own distance."""
    return G.offset_ring_var(ring, ds)


def shell(mesh, ctx, ring, y_roof, y_top, inner, cap, roof="cum_roof", thick=.32, skip=()):
    """What a flat roof needs behind its walls: the parapet's back, its top, the roof itself."""
    inside = G.offset_ring(ring, -thick)
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        if i not in skip:
            mesh.wall(inner, inside[j], inside[i], y_roof, y_top)
            mesh.face(cap, [(ring[i][0], y_top, -ring[i][1]), (ring[j][0], y_top, -ring[j][1]), (inside[j][0], y_top, -inside[j][1]), (inside[i][0], y_top, -inside[i][1])])
    mesh.flat(roof, [inside], y_roof, True)


def solid(ctx, ring, top):
    """One plain box for the manifest, written so that src/occlusion.js uses it (see named_west_occluder)."""
    ctx.record(ring, 0.0, top)
    ctx.record(ring, 0.0, 4.0)


def build(mesh, b, ctx, rng, vols):
    ring = vols[0].rings[0]
    return {LSE: life_science, B30: thirty, B44: forty_four, B48: forty_eight, COM: com}[b.ref](mesh, ctx, b.ref, ring)


# ---- 24: Life Science and Engineering ----------------------------------------------------------------

LSE_BASE, LSE_FLOOR, LSE_TOP = 8.8, 4.15, 42.0           # top of the precast base, a storey, foot of the plant storey


def life_science(mesh, ctx, key, ring):
    top = HEIGHTS[key]
    out = outline(ring, [.3, 0, .3, 0])
    walls = [K.Wall(out[i], out[(i + 1) % 4]) for i in range(4)]
    shell(mesh, ctx, out, top - 1.6, top, "cum_lse_precast", "cum_lse_precast")
    for i in (0, 2):
        f = Face(mesh, ctx, key, walls[i])
        end = (f.w.L - 50) / 2
        if i == 0:                                          # toward the Turnpike: narrow, five wide, narrow
            bays = [(0, end, "end")] + [(end + 10 * k, end + 10 * k + 10, "wide") for k in range(5)] + [(end + 50, f.w.L, "end")]
        else:                                               # the Mall: the glass bay takes the place of the last two
            bays = [(0, end, "end")] + [(end + 11.1 * k, end + 11.1 * k + 11.1, "wide") for k in range(3)] + [(53.0, f.w.L, "end")]
        base, up = [], []
        for a, c, kind in bays:
            u = (a + c) / 2
            w2, n = (3.25, 4) if kind == "wide" else (1.5, 2)
            if i == 2 and a >= 53:                           # beside the lobby one window up, a service door under it
                u -= .4
                base.append(Win(u - 1.5, u + 1.5, 5.6, 7.7, 2, 1, .3, "cum_lse_glass", "cum_lse_frame"))
            else:
                for y in (1.35, 5.75):
                    base.append(Win(u - w2, u + w2, y, y + 1.9, n, 1, .22, "cum_lse_glass", "cum_lse_frame", blind=.3 if (round(u) + int(y)) % 3 == 0 else 0))
            if kind == "wide":
                for k in range(4):
                    double_window(f, up, u, LSE_BASE + 2 * LSE_FLOOR * k)
            else:
                for k in range(8):
                    y = LSE_BASE + LSE_FLOOR * k + 1.25
                    up.append(Win(u - 1.3, u + 1.3, y, y + 1.7, 2, 1, .16, "cum_lse_glass", "cum_lse_frame", wide=.07))
            w3 = 2.75 if kind == "wide" else 1.15
            up.append(Win(u - w3, u + w3, LSE_TOP + 1.1, LSE_TOP + 6.6, 2 if kind == "wide" else 1, 2, .3, bar="cum_lse_frame", wide=.16, louvre=True, thin=.42))
        gap = [(38.0, 53.0)] if i == 2 else []
        for a, c in f.w.spans(gap):
            f.field("cum_lse_precast", a, c, -.3, LSE_BASE, [h for h in base if a <= h.u0 < c])
            f.field("cum_lse_brick", a, c, LSE_BASE, top - .5, [h for h in up if a <= h.u0 < c])
        if gap:
            f.field("cum_lse_brick", 38.0, 53.0, LSE_TOP, top - .5, [Win(40.2 + 5.6 * k, 45.2 + 5.6 * k, LSE_TOP + 1.1, LSE_TOP + 6.6, 2, 2, .3, bar="cum_lse_frame", wide=.16, louvre=True, thin=.42) for k in range(2)])
            glass_bay(f, 38.0, 53.0)
        f.box("m", "cum_lse_precast", 0, f.w.L, top - .5, top, -.1, .12, "flrb")
        # grooves of the base, bands at the floors, the lines of the recessed down pipes
        for k in range(1, 10):
            y = .9 * k
            for a, c in f.w.spans(gap + [(h.u0, h.u1) for h in base if h.y0 - .03 < y < h.y1 + .03]):
                f.w.rect(f.d, "cum_44_sill", a, c, y - .035, y + .035, .02)
                f.w.rect(f.c, "cum_lse_line_paint", a, c, y - .012, y + .012, .024)
        for k in range(0, 9):
            y = LSE_BASE + LSE_FLOOR * k
            for a, c in f.w.spans(gap + [(h.u0, h.u1) for h in up if h.y0 - .1 < y < h.y1 + .1]):
                f.box("d", "cum_lse_precast", a, c, y - .1, y + .1, 0, .05, "fb")
        for a, c, kind in bays[1:] if i == 0 else bays[1:4]:
            for y0, y1 in ((LSE_BASE + .1, top - .5),):
                f.box("d", "cum_lse_line_paint", a - .07, a + .07, y0, y1, 0, .06, "flr")
    for i in (1, 3):                                         # above the neighbours: a precast strip with a glazed one in it
        f = Face(mesh, ctx, key, walls[i])
        w, mid, low = f.w, f.w.L / 2, 11.0 if i == 3 else 18.0
        louvres = [Win(u - 1.3, u + 1.3, LSE_TOP + 1.1, LSE_TOP + 6.6, 1, 2, .3, bar="cum_lse_frame", wide=.16, louvre=True, thin=.42) for u in (mid - 6.4, mid + 6.4)]
        for a, c, mat, wins in ((0, mid - 3, "cum_lse_brick", louvres[:1]), (mid - 3, mid + 3, "cum_lse_precast", []), (mid + 3, w.L, "cum_lse_brick", louvres[1:])):
            f.field(mat, a, c, -.3, top - .5, wins)
        f.box("m", "cum_lse_precast", 0, w.L, top - .5, top, -.1, .12, "flrb")
        g = K.Wall(w.at(mid - 1.5, .35), w.at(mid + 1.5, .35))
        curtain(Face(mesh, ctx, key, g), 0, 3.0, low, top - .6, 3, "cum_lse_bay_glass", "cum_lse_bay_frame")
        f.box("m", "cum_lse_bay_frame", mid - 1.5, mid + 1.5, low, top - .6, 0, .35, "lrtb")
        for k in range(1, 9):
            y = LSE_BASE + LSE_FLOOR * k
            for a, c in ((0, mid - 3), (mid + 3, w.L)):
                f.box("d", "cum_lse_precast", a, c, y - .1, y + .1, 0, .05, "f")
    solid(ctx, ring, top)
    return top


def double_window(f, wins, u, y):
    """Two storeys of glass in one opening with a pale band between them: two Wins and the band."""
    for a, c, blind in ((y + 1.0, y + 3.35, 0.0), (y + 4.75, y + 7.3, .25)):
        wins.append(Win(u - 3.25, u + 3.25, a, c, 4, 1, .16, "cum_lse_glass", "cum_lse_frame", blind=blind, wide=.07, thin=.035))
    f.box("m", "cum_lse_pale_paint", u - 3.25, u + 3.25, y + 3.35, y + 4.75, 0, .03, "f")
    f.w.rect(f.d, "cum_lse_frame", u - 3.25, u + 3.25, y + 4.0, y + 4.1, .06)
    for k in range(5):
        x = u - 3.25 + 6.5 * k / 4
        f.w.rect(f.d, "cum_lse_frame", x - .035, x + .035, y + 3.3, y + 4.8, .065)


def curtain(f, u0, u1, y0, y1, lights, glass, bar, pairs=False):
    """A curtain wall: on every storey a tall clear light and pale ribbed bands above and below it."""
    n = max(1, round((y1 - y0) / LSE_FLOOR))
    h, w = (y1 - y0) / n, f.w
    for k in range(n):
        y = y0 + h * k
        w.rect(f.m, "cum_lse_pale_paint", u0, u1, y, y + .28 * h, 0)
        w.rect(f.m, glass, u0, u1, y + .28 * h, y + .82 * h, 0)
        w.rect(f.m, "cum_lse_pale_paint", u0, u1, y + .82 * h, y + h, 0)
        for t in (.14, .28, .82):
            w.rect(f.d, bar, u0, u1, y + t * h - .025, y + t * h + .025, .04)
        f.box("d", bar, u0, u1, y - .05, y + .05, 0, .07, "fb")
        for j in range(0, lights, 2):
            f.light(Win(u0 + (u1 - u0) * j / lights, u0 + (u1 - u0) * min(lights, j + 2) / lights, y + .28 * h, y + .82 * h, 2), 0, .7)
    for k in range(lights + 1):
        u, s = u0 + (u1 - u0) * k / lights, .05 if pairs and k % 2 == 0 else .03
        f.box("d", bar, max(u0, u - s), min(u1, u + s), y0, y1, 0, .1, "flr")


def glass_bay(f, u0, u1):
    """The Mall's glass bay from the third storey up, 0.8 m out, over the two-storey lobby and its door."""
    w, m, d, y0, y1, o = f.w, f.m, f.d, LSE_BASE, LSE_TOP, .8
    bay = "cum_lse_bay_frame"
    front = Face(m, f.ctx, f.key, w.out(o))
    curtain(front, u0, u1, y0 + 1.2, y1, 12, "cum_lse_bay_glass", bay, True)
    for a, c in ((w.at(u0), w.at(u0, o)), (w.at(u1, o), w.at(u1))):
        curtain(Face(m, f.ctx, f.key, K.Wall(a, c)), 0, o, y0 + 1.2, y1, 1, "cum_lse_bay_glass", bay)
    f.box("m", bay, u0, u1, y0, y0 + 1.2, 0, o + .06, "flrb")           # the fascia: its letters are left out
    f.box("m", bay, u0, u1, y1, y1 + .25, 0, o + .04, "flrt")
    for k in range(1, 5):
        u = u0 + (u1 - u0) * k / 5
        w.rect(d, "cum_lse_frame", u - .012, u + .012, y0 + .02, y0 + 1.18, o + .064)
    # the lobby: glass over two storeys set back between the precast piers, brown panels, a steel pair of doors
    lob = Face(m, f.ctx, f.key, w.out(-.25), share=1)
    w2, mid, metal = lob.w, (u0 + u1) / 2, "cum_lse_entry_metal"
    f.box("m", "cum_lse_precast", u0, u0 + .9, -.3, y0, -.25, 0, "fr")
    f.box("m", "cum_lse_precast", u1 - .9, u1, -.3, y0, -.25, 0, "fl")
    f.box("m", "cum_lse_entry_metal", u0, u1, y0 - .1, y0 + .01, -.25, 0, "fb")
    a, c = u0 + .9, u1 - .9
    w2.rect(m, "cum_glass", a, c, .1, 3.6, 0)
    w2.rect(m, "cum_lse_pale_paint", a, c, 3.6, 5.3, 0)
    w2.rect(m, "cum_glass", a, c, 5.3, y0, 0)
    w2.rect(m, metal, a, c, -.3, .1, 0)
    for x in (a + .85, c - .85):                             # brown panels beside the glass
        w2.rect(m, metal, x - .55, x + .55, .1, y0, .03)
        for k in range(1, 8):
            w2.rect(d, "cum_dark", x - .55, x + .55, 1.1 * k - .012, 1.1 * k + .012, .045)
    lights = 10
    for k in range(lights + 1):
        u = a + (c - a) * k / lights
        if abs(u - mid) > 1.05:
            lob.box("d", metal, u - .035, u + .035, 0, y0, 0, .09, "flr")
        else:
            lob.box("d", metal, u - .035, u + .035, 2.75, y0, 0, .09, "flr")
    for y in (1.0, 3.6, 4.45, 5.3):
        for p, q in w2.spans([(mid - 1.1, mid + 1.1)] if y < 2.7 else [], a, c):
            w2.rect(d, metal, p, q, y - .035, y + .035, .07)
    lob.leaf(mid, .98, 2.5, "cum_door_steel", "kit_steel", 2, "entrance", handle="pull")
    for j in range(lights):
        p, q = a + (c - a) * j / lights, a + (c - a) * (j + 1) / lights
        for y, z in ((1.05, 3.55), (5.35, y0 - .1)):
            if 1.4 < (p + q) / 2 - a < c - a - 1.4:
                K.glow(f.ctx, w2, K.Rect(p + .05, q - .05, y, z), .03, "lit_neutral", 15.5, 30.5 if y < 3 else 23)
    K.canopy(m, w, mid - 2.75, mid + 2.75, 3.3, 1.8, .3, metal, metal, small=d, ctx=f.ctx, lamps=3, effort=1)
    # west of the bay: the grey service door
    x = u1 + 4.3
    f.leaf(x, 1.05, 2.3, "cum_door_grey", "cum_lse_frame")
    f.lamp_at(x, 2.9)


# ---- painted frame fronts: 30-38, 48, the Mall side of 640 ------------------------------------------------

BACK = -.2                  # the infill lies this far behind the face of the wall, the frame stands .05 in front of it
SHOW = .06


def frame(f, mat, piers, beams, y1, wide=.8):
    """Piers (u, width, top) and beams (y0, y1) of a painted concrete frame, proud of the infill."""
    for u, t, top in piers:
        a, c = max(0, u - t / 2), min(f.w.L, u + t / 2)
        f.box("m", mat, a, c, -.3, top or y1, BACK, SHOW, "flr" + ("t" if top and top > y1 else ""))
    gaps = [(max(0, u - t / 2), min(f.w.L, u + t / 2)) for u, t, _ in piers]
    for b0, b1 in beams:
        for a, c in f.w.spans(gaps):
            f.box("m", mat, a, c, b0, b1, BACK, SHOW - .03, "ftb" if b1 < y1 - .01 else "fb")


def row(u0, u1, n, w, y0, y1, **kw):
    """n windows of the width `w` spread evenly from u0 to u1."""
    s = (u1 - u0) / n
    return [Win(u0 + s * (k + .5) - w / 2, u0 + s * (k + .5) + w / 2, y0, y1, **kw) for k in range(n)]


def band_window(f, u0, u1, y0, y1, lights, bar="cum_white_paint", blind=.55):
    """A strip of white aluminium lights in a painted bay, small opening ones at the foot of the outer two."""
    h = Win(u0, u1, y0, y1, lights, 1, .12, "cum_glass", bar, blind=blind, wide=.07, thin=.035, sill="cum_white_paint")
    i, s = BACK - .12, (u1 - u0) / lights
    for a in (u0, u1 - s):
        f.w.out(i).rect(f.d, bar, a + .05, a + s - .05, y0 + .52, y0 + .59, .05)
    return h


def thirty(mesh, ctx, key, ring):
    top, lines = HEIGHTS[key], (0, 4.2, 8.1)
    out = outline(ring, [.3, 0, .3, 0])
    walls = [K.Wall(out[i], out[(i + 1) % 4]) for i in range(4)]
    shell(mesh, ctx, out, top - .9, top, "cum_white_paint", "cum_white_paint")
    for i in (1, 3):
        mesh.wall("cum_white_paint", walls[i].a, walls[i].b, -.3, top)
    grey, white = "cum_grey_paint", "cum_white_paint"

    # the Mall: pavilion, three wide bays, pavilion; u from the east
    f = Face(mesh, ctx, key, walls[2])
    L, p, wide = f.w.L, 6.6, (walls[2].L - 13.2) / 3
    cuts = [0, p, p + wide, p + 2 * wide, p + 3 * wide, L]
    for k, (a, c) in enumerate(zip(cuts, cuts[1:])):
        pav = k in (0, 4)
        for s, (y0, y1) in enumerate(((lines[1], lines[2]), (lines[2], top))):
            wins = []
            if pav:
                wins = row(a + .5, c - .5, 2, 1.35, y0 + 1.15 - .25 * s, y0 + 3.05 - .5 * s, cols=2, rows=1, deep=.12, bar=white, blind=.5, wide=.06, sill=white)
                if k == 0 and s == 1:                        # one of them is a louvre
                    wins[1] = Win(wins[1].u0, wins[1].u1, y0 + .9, y0 + 1.65, 1, 1, .12, bar=grey, louvre=True, thin=.13)
            elif not (k == 1 and s == 1):                    # the third storey of the first bay is blank
                wins = [band_window(f, a + 1.0, c - 1.0, y0 + 1.0 - .15 * s, y0 + 2.95 - .4 * s, 5 if k != 1 else 4)]
            f.field("cum_grey_brick", a, c, y0, y1, wins, BACK)
        wins = []
        if k == 0:
            wins = [Win(1.0, 2.15, 0, 2.7, 1, 1, .3, "cum_dark", "cum_dado_brick", lit=False), Win(3.85, 4.55, 1.6, 3.3, deep=.12, glass=grey, bar=white, lit=False)]
        elif k == 4:
            wins = [Win(a + .75, a + 2.85, 1.45, 3.15, 1, 1, .14, bar=grey, louvre=True, thin=.16)]
        else:
            wins = row(a + (2.4 if k == 2 else .6), c - .6, 3, .9, 1.4, 2.75, rows=2, deep=.12, bar=white, blind=.4, wide=.06, sill=white)
            if k == 2:
                wins.append(Win(a + 1.05, a + 2.15, 0, 2.35, 1, 1, .1, "cum_dark", "cum_dado_brick", lit=False))
        f.field("cum_dado_brick", a, c, -.3, 1.2, [cut_at(h, 0, 1.2) for h in wins if h.y0 < 1.2], BACK)
        f.field(grey, a, c, 1.2, lines[1], [cut_at(h, 1.2, 9) if h.y0 < 1.2 else h for h in wins], BACK)
        for q, r in f.w.spans([(h.u0, h.u1) for h in wins if h.y0 < 1.2], a, c):
            f.box("d", white, q, r, 1.2, 1.3, BACK, BACK + .07, "ft")
    frame(f, white, [(u, .9, None) for u in cuts] + [(p / 2, .55, None), (L - p / 2, .55, None)], [(3.75, 4.55), (7.7, 8.5), (10.82, 11.1), (11.8, top)], top)
    f.box("d", white, cuts[2] + .45, cuts[2] + 4.6, 3.35, 3.75, BACK, SHOW - .03, "frb")     # the stepped beam over the door
    f.leaf(cuts[2] + 1.6, .95, 2.1, "cum_door_dado", white, o=BACK - .1)
    f.leaf(1.58, .95, 2.4, "cum_door_dado", white, o=BACK - .3)
    for u in (cuts[2] + 2.75, 2.6):
        f.w.out(BACK).rect(f.d, "cum_44_sill", u - .22, u + .22, 1.55, 2.25, .02)          # plates without letters
    f.lamp_at(cuts[2] + 1.6, 2.75)
    for u in (0, L - p):                                     # the low gablets of the two pavilions
        f.gable(white, [(u, top), (u + p, top), (u + p, top + .25), (u + p / 2, top + .9), (u, top + .25)], -.3, SHOW)
        f.w.shape(f.d, grey, [(u + 1.0, top + .12), (u + p - 1.0, top + .12), (u + p / 2, top + .62)], SHOW + .02)
    x = L - p + 1.8                                          # a sprinkler connection under the louvre
    K.lathe(f.c, f.w.out(BACK), (x, .75, 0), [(.07, 0), (.07, .12), (.11, .13), (.11, .2), (0, .21)], "kit_brass", axis="o")

    # the Turnpike side: the same frame, flaking, with pale pink infill
    f = Face(mesh, ctx, key, walls[0])
    L, pink, back = f.w.L, "cum_pink_paint", "cum_back_paint"
    s = L / 5
    for k in range(5):
        a, c = k * s, (k + 1) * s
        f.field(pink, a, c, -.3, lines[1], row(a + .6, c - .6, 3, .25, 1.6, 2.6, deep=.1, bar=back, glass="cum_dark", wide=.02, lit=False), BACK)
        for y0, y1 in ((lines[1], lines[2]), (lines[2], top)):
            f.field(pink, a, c, y0, y1, row(a + .5, c - .5, 2, 1.6, y0 + 1.4, y0 + 2.4, cols=2, deep=.12, bar=back, blind=.4 * ((k + int(y0)) % 2), wide=.06), BACK)
    frame(f, back, [(k * s, .8, None) for k in range(6)], [(3.85, 4.5), (7.75, 8.4), (11.5, top)], top)

    roof_boxes(f, top - .9, ((8.0, 8.0, 4.0, 3.0, 2.3), (17.0, 11.0, 3.0, 2.2, 1.7), (27.0, 9.0, 4.5, 3.0, 1.6)), "penthouse")
    c = f.w.at(5.5, -13.0)
    K.stack_row(mesh.detail, c, f.w.eu, top - .9, n=3, h=4.6, r=.24, pitch=.75, cap=None, effort=1)
    K.pipe_rail(mesh.detail, f.w, [(12.0, top - .9, -5.5), (24.0, top - .9, -5.5)], mat="kit_white", effort=0)
    solid(ctx, ring, top)
    return top + .9


def cut_at(h, y0, y1):
    """The part of a Win between two heights (a door that crosses the dado)."""
    return Win(h.u0, h.u1, max(h.y0, y0), min(h.y1, y1), 1, 1, h.deep, h.glass, h.bar, lit=False, wide=.001)


def roof_boxes(f, y, boxes, mat="penthouse"):
    """Plant on a roof: (along the wall, in from it, length, depth, height), on low curbs."""
    for u, o, l, dp, h in boxes:
        c = f.w.at(u, -o)
        f.m.box(mat, c, f.w.eu, l / 2, dp / 2, y, y + h, top_mat="roof_metal")
        w = K.Wall(c, (c[0] + f.w.eu[0], c[1] + f.w.eu[1]), tops=True)
        r = K.Rect(-l * .32, l * .1, y + .35, y + h - .35)
        K.louvre(f.d, w.out(dp / 2), r, "kit_steel", effort=0)


# ---- 44 ----------------------------------------------------------------------------------------------

def forty_four(mesh, ctx, key, ring):
    top, n, h = HEIGHTS[key], 7, 4.2
    out = outline(ring, [.3, .3, .3, 0, .3, 0])
    walls = [K.Wall(out[i], out[(i + 1) % 6]) for i in range(6)]
    shell(mesh, ctx, out, top - 1.0, top, "cum_44_brick", "cum_44_frame")
    brick, kw = "cum_44_brick", dict(glass="cum_44_glass", bar="cum_44_frame", sill="cum_44_sill", wide=.07, thin=.035)
    for i in (1, 3, 5):
        mesh.wall(brick, walls[i].a, walls[i].b, -.3, top)

    def back(f, spans, u1):
        """A wall toward the Turnpike: wide windows with a narrow strip of transoms, the top row lower and halved."""
        wins = []
        for a, c in spans:
            for k in range(n):
                y = h * k + 1.15
                if k == n - 1:
                    m = (a + c) / 2
                    halves = ((a, m - .3), (m + .3, c)) if c - a > 4 else ((a, c),)
                    wins += [Win(p, q, y, y + 1.45, 2, 1, .2, **kw) for p, q in halves]
                else:
                    wins.append(Win(a, c, y, y + 1.9, max(2, round((c - a) / 1.35)), 1, .2, **kw))
        f.field(brick, 0, u1, -.3, top - .25, wins)
        for q in wins:
            if q.y1 - q.y0 > 1.6:
                f.w.out(-.2).rect(f.d, "cum_44_frame", q.u0, q.u1, q.y1 - .5, q.y1 - .43, .05)

    f = Face(mesh, ctx, key, walls[2])
    back(f, [(1.6 + 8.35 * k, 7.0 + 8.35 * k) for k in range(4)], f.w.L)
    f = Face(mesh, ctx, key, walls[0])
    back(f, [(5.2, 7.8), (9.4, 14.4)], f.w.L)
    south = f

    # the Mall: five deep square openings a storey, a joint, then a narrow, a wide and a narrow one; u from the east
    f = Face(mesh, ctx, key, walls[4])
    L, wins = f.w.L, []
    for k in range(n):
        y = h * k + 1.0
        wins += [Win(1.5 + 6.6 * j, 5.7 + 6.6 * j, y, y + 2.4, 3, 1, .5, blind=.5 if (j * 3 + k) % 5 == 0 else 0, **kw) for j in range(5)]
        if k > 1:
            wins += [Win(a, c, y, y + 2.4, m, 1, .5, **kw) for a, c, m in ((40.0, 41.2, 1), (41.9, 46.1, 3), (46.8, 48.0, 1))]
    entry = [Win(a, c, 0, 7.6, 1, 1, .5, "cum_44_glass", "cum_44_frame", lit=False) for a, c in ((40.0, 41.2), (41.9, 46.1), (46.8, 48.0))]
    f.field(brick, 0, L, -.3, top - .25, wins + entry)
    for q in wins:                                           # the sills slope out of the opening
        f.w.face(f.d, "cum_44_sill", [(q.u0, q.y0 + .02, .03), (q.u1, q.y0 + .02, .03), (q.u1, q.y0 + .3, -.44), (q.u0, q.y0 + .3, -.44)])
    f.w.rect(f.d, "cum_dark", 34.95, 35.05, 0, top - .25, .02)
    deep = f.w.out(-.5)
    for y in (3.0, 4.6):                                     # what divides the two-storey entrance
        for a, c in ((40.0, 41.2), (41.9, 46.1), (46.8, 48.0)):
            deep.box(f.d, "cum_44_frame", a, c, y - .1, y + .1, 0, .08, "fb")
    K.door(f.c, deep, 44.0, 0, 1.0, 2.5, 2, "entrance", "cum_door_bronze", "cum_44_frame", "cum_44_glass", handle="pull", metal="kit_steel", side=.9, far=f.d)
    for a, c in ((41.95, 43.0), (43.05, 44.95), (45.0, 46.05)):
        K.glow(ctx, deep, K.Rect(a, c, .3 if c - a < 1.5 else 2.65, 2.9), .03, "lit_neutral", 15.5, 30.5)
        K.glow(ctx, deep, K.Rect(a, c, 4.75, 7.4), .03, "lit_neutral", 15.5, 23)
    f.lamp_at(53.6, 3.2)
    for i in (0, 1, 2, 4):
        Face(mesh, ctx, key, walls[i]).box("m", "cum_44_frame", 0, walls[i].L, top - .25, top, -.1, .06, "flrb")

    # the plant room: dark ribbed metal, set back; the pipe rail, a fat exhaust and a line of thin flues
    yb, yt = top - 1.0, 34.1
    w = f.w
    room = [w.at(51.5, -3.2), w.at(2.5, -3.2), w.at(2.5, -17.6), w.at(51.5, -17.6)]
    room = G.oriented(room, True)
    mesh.prism("cum_44_plant_duct", room, yb, yt, top_mat="cum_roof")
    mesh.prism("cum_44_frame", G.offset_ring(room, .08), yt - .25, yt, top_mat=None, bottom=True)
    for a, c in zip(room, room[1:] + room[:1]):
        s = K.Wall(a, c)
        for k in range(1, int(s.L / 1.2)):
            s.rect(mesh.detail, "cum_44_frame", 1.2 * k - .03, 1.2 * k + .03, yb, yt - .25, .02)
        if s.L > 40:
            for u in (11.0,):
                K.louvre(mesh.detail, s, K.Rect(u, u + 5.4, yb + 1.6, yb + 3.4), "cum_44_frame", effort=0)
    s = south.w
    K.stack_row(mesh.detail, w.at(20.0, -10.0), w.eu, yt, n=8, h=2.6, r=.13, pitch=2.1, cap=None, straps=False, curb=.2, effort=0)
    K.lathe(mesh.detail, K.at_point(w.at(27.2, -14.5), w.eu, tops=True), (0, yt, 0), [(.75, 0), (.75, 1.5), (.95, 1.6), (.95, 2.1), (.6, 2.4), (0, 2.4)], "kit_alum", sides=10, back=True)
    for u, r in ((31.6, .16), (29.4, .16), (20.0, .1), (7.6, .13), (6.3, .13), (4.4, .1)):         # single flues near the Turnpike edge
        K.lathe(mesh.detail, K.at_point(w.at(u, -16.6), w.eu, tops=True), (0, yt, 0), [(r, 0), (r, 2.6), (0, 2.6)], "kit_white", sides=6, back=True)
    K.pipe_rail(mesh.detail, w, [(2.0, top, -.7), (L - 2.0, top, -.7)], h=.9, every=3, effort=0)
    ctx.record(ring, 0.0, top)
    ctx.record(room, yb, yt)
    return yt


# ---- 48-52 --------------------------------------------------------------------------------------------

def forty_eight(mesh, ctx, key, ring):
    top, line = HEIGHTS[key], 4.8
    out = outline(ring, [.3, 0, .3, .3, 0])
    walls = [K.Wall(out[i], out[(i + 1) % 5]) for i in range(5)]
    shell(mesh, ctx, out, top - .7, top, "cum_pale_paint", "cum_pale_paint")
    for i in (1, 4):
        mesh.wall("cum_pale_paint", walls[i].a, walls[i].b, -.3, top)
    f = Face(mesh, ctx, key, walls[0])
    L, white, blue, sash = f.w.L, "cum_white_paint", "cum_blue_paint", "cum_bluesash_frame"

    # the east half: white frame, blue panels, tall blue windows in both storeys; u from the east
    p = 4.6
    for k in range(6):
        a, c = k * p, (k + 1) * p if k < 5 else 28.0
        n = 3 if k % 2 else 2
        w2 = 1.05 if n == 3 else 1.6
        low = row(a + .45, c - .45, n, w2, 1.15, 3.9, rows=2, deep=.12, bar=sash, blind=.35 * (k % 3 == 0), wide=.07, thin=.03)
        if k == 2:
            low = [Win(a + .8, a + 1.85, 0, 2.35, deep=.1, glass=sash, bar=sash, lit=False), low[1]]
        f.field(blue, a, c, -.3, line, low, BACK)
        f.field(blue, a, c, line, top, row(a + .45, c - .45, n, w2, 5.75, 8.35, rows=2, deep=.12, bar=sash, blind=.35 * (k % 2), wide=.07, thin=.03), BACK)
    f.leaf(2 * p + 1.32, .92, 2.15, "cum_door_blue", sash, o=BACK - .1)
    frame(f, white, [(k * p, .55, top + .35) for k in range(6)], [(4.45, 5.15), (9.0, top)], top)
    f.gable(white, [(23.0, top), (28.0, top), (28.0, top + .55), (27.2, top + .55), (27.2, 10.7), (23.8, 10.7), (23.8, top + .55), (23.0, top + .55)], -.3, SHOW)
    f.w.rect(f.d, blue, 24.4, 26.6, 9.85, 10.35, SHOW + .02)

    # the west half: pale piers, cream panels and sashes, irregular
    pale, cream, csash = "cum_pale_paint", "cum_cream_paint", "cum_creamsash_frame"
    up = dict(rows=1, deep=.12, bar=csash, wide=.08, thin=.035)
    cuts = [28.0, 31.4, 34.8, 37.2, 41.6, 46.4, 50.2, 53.8, L]
    for k, (a, c) in enumerate(zip(cuts, cuts[1:])):
        g, u = [], (a + c) / 2
        if k == 4:                                           # the entrance: two storeys of glass, set back
            wins = [Win(a + .5, c - .5, 0, 8.4, 1, 1, .32, "cum_glass", csash, lit=False)]
            f.field(cream, a, c, -.3, top, wins, BACK)
            deep = f.w.out(BACK - .32)
            for y in (2.75, 4.7):
                deep.box(f.d, csash, a + .5, c - .5, y - .09, y + .09, 0, .1, "fb")
            for x in (a + 1.45, c - 1.45):
                deep.box(f.d, csash, x - .05, x + .05, 0, 8.4, 0, .1, "flr")
            K.door(f.c, deep, u, 0, .92, 2.5, 2, "entrance", "cum_door_cream", csash, "cum_glass", handle="pull", metal="kit_steel", far=f.d)
            K.glow(ctx, deep, K.Rect(a + .6, c - .6, 2.9, 4.55), .03, "lit_soft", 15.5, 30.5)
            K.glow(ctx, deep, K.Rect(a + .6, c - .6, 4.85, 8.3), .03, "lit_soft", 15.5, 23)
            continue
        if k == 3:
            g = [Win(a + .45, c - .45, .95, 4.15, 2, 1, .12, "cum_glass", csash, wide=.12, thin=.03)]       # the display window
        elif k == 2:
            g = [Win(u - .55, u + .55, 0, 2.3, deep=.1, glass="kit_grey", bar="kit_grey", lit=False)]
        elif k in (0, 5, 7):
            g = [Win(u - .45, u + .45, 2.0, 3.6, rows=2, deep=.12, bar=csash, wide=.07)]
        f.field(cream, a, c, -.3, line, g, BACK)
        f.field(cream, a, c, line, top, [Win(u - (c - a) * .3, u + (c - a) * .3, 5.8, 8.3, 2 if c - a > 3 else 1, **up)] if k != 1 else [], BACK)
        if k == 3:
            f.box("m", pale, a + .3, c - .3, .75, .95, BACK, SHOW + .04, "flrtb")                              # its moulded sill
            f.box("d", pale, a + .55, c - .55, .25, .6, BACK, BACK + .05, "flrtb")
    f.leaf((cuts[2] + cuts[3]) / 2, .95, 2.15, "cum_door_grey", pale, o=BACK - .1)
    frame(f, pale, [(u, .5, top + .3) for u in cuts], [(4.45, 5.05), (9.05, top)], top)
    f.lamp_at(cuts[4], 3.4)
    K.wall_pack(f.d, f.w, (cuts[2] + cuts[3]) / 2, 2.75, effort=0)

    # the Turnpike side: two small square windows a bay and storey (seen at the east end only; the rest repeats it)
    for i in (2, 3):
        f = Face(mesh, ctx, key, walls[i])
        n = round(f.w.L / 5.25)
        s = f.w.L / n
        for k in range(n):
            a, c = k * s, (k + 1) * s
            for y0, y1, y in ((-.3, line, 1.6), (line, top, 6.3)):
                f.field("cum_backpink_paint", a, c, y0, y1, row(a + .4, c - .4, 2, 1.15, y, y + 1.2, cols=2, deep=.12, bar=white, wide=.06, blind=.4 * ((k + i) % 2)), BACK)
        frame(f, white, [(k * s, .55, None) for k in range(n + 1)], [(4.45, 5.1), (9.0, top)], top)
    roof_boxes(f, top - .7, ((6.0, 7.0, 2.6, 1.8, 1.3), (-9.0, 8.0, 3.2, 2.0, 1.5)), "mech")
    solid(ctx, ring, top)
    return 10.7


# ---- 640: College of Communication ---------------------------------------------------------------------

F2, F3 = 4.8, 9.3                   # floors
TOWER = 17.0                        # underside of the tower's roof slab (NOT RESOLVED to better than half a metre)


def com(mesh, ctx, key, ring):
    top = HEIGHTS[key]
    out = outline(ring, [.3] * 8)
    W = [K.Wall(out[i], out[(i + 1) % 8]) for i in range(8)]
    shell(mesh, ctx, out, 13.5, top, "cum_com_cream_panel_paint", "cum_com_edge_metal", skip=(1, 2, 3))
    west_wing(Face(mesh, ctx, key, W[4], "lit_neutral", .3), top)
    east_wing(Face(mesh, ctx, key, W[0], "lit_neutral", .3), top)
    stair_tower(mesh, ctx, key, W)
    hinsdale(Face(mesh, ctx, key, W[5], "lit_neutral", .3), top)
    mall(Face(mesh, ctx, key, W[6], "lit_neutral", .3), top)
    f = Face(mesh, ctx, key, W[7], "lit_neutral", .2)           # the 4 m gap: NOT RESOLVED, plain
    wins = [h for y in (F2 + 1.2, F3 + 1.0) for h in row(2.0, f.w.L - 1.0, 3, 3.4, y, y + 2.2, cols=4, rows=5, bar="cum_com_mauvebar_frame")]
    f.field("cum_com_render_paint", 0, f.w.L, -.3, top, wins)
    f.box("d", "cum_com_ledge_paint", 0, f.w.L, 4.5, 4.7, 0, .1, "flrtb")
    # roof: one plain mauve block near the Mall's east end; nothing else is known of it
    g = K.Wall(out[6], out[7])
    c = g.at(86.5, -6.0)
    mesh.box("cum_com_mauve_paint", c, g.eu, 4.0, 3.0, 13.5, 16.3, top_mat="cum_roof")
    ctx.record(ring, 0.0, top)
    ctx.record([ring[1], ring[2], ring[3], ring[4]], 0.0, TOWER)
    return TOWER + .3


def steel_window(u0, u1, y0, y1, k, dark=False):
    """A wide steel or aluminium grid of the lawn side with its white blind."""
    cols = max(3, min(6, round((u1 - u0) / 1.0)))
    return Win(u0, u1, y0, y1, cols, 6 if y1 - y0 > 2.4 else 5, .13, "cum_glass", "cum_com_dark_frame" if dark else "cum_com_bar_frame",
               blind=(.5, .35, .66, .5, .2)[k % 5], wide=.06, thin=.024)


def under_vents(f, wins):
    for h in wins:
        u, y = (h.u0 + h.u1) / 2, h.y0 - .55
        K.louvre(f.c, f.w, K.Rect(u - .5, u + .5, y, y + .16), "cum_com_joint", pitch=.05, rim=.02, depth=.02, effort=1)
        f.w.rect(f.d, "cum_com_joint", u - .5, u + .5, y, y + .16, .012)


def cooler_grille(m, w, u, y, o):
    """The slatted face and the seams of an air conditioner .64 wide and .44 high that stands out to o, on the close tier."""
    w.rect(m, "kit_grey", u - .29, u + .29, y + .03, y + .41, o + .004)
    for k in range(6):
        w.rect(m, "kit_dark", u - .26, u + .12, y + .06 + .056 * k, y + .085 + .056 * k, o + .008)
    w.rect(m, "kit_dark", u + .17, u + .25, y + .28, y + .36, o + .008)
    w.box(m, "kit_steel", u - .36, u + .36, y - .03, y, .0, o - .02, "fb")


def lawn_wall(f, u0, u1, top, ground, second, third, gaps=()):
    """The lawn side: granite panels under a thin white ledge, cream panels above, a dark metal roof edge."""
    f.field("cum_com_plinth_paint", u0, u1, -.3, .35, [cut_at(h, 0, .35) for h in ground if h.y0 < .35])
    f.field("cum_com_granite", u0, u1, .35, 4.62, [cut_at(h, .35, 9) if h.y0 < .35 else h for h in ground])
    f.field("cum_com_cream_panel_paint", u0, u1, 4.62, top - .32, second + third)
    f.box("m", "cum_com_ledge_paint", u0, u1, 4.56, 4.7, 0, .22, "flrtb")
    f.box("m", "cum_com_edge_metal", u0, u1, top - .32, top, -.1, .09, "flrb")
    f.grid("cum_com_joint", u0, u1, 4.7, top - .32, 1.5, 1.5, second + third)
    f.grid("cum_com_joint", u0, u1, .35, 4.56, 1.5, 1.05, ground)
    under_vents(f, second + [h for h in third if h.u1 - h.u0 > 2])


def west_wing(f, top):
    cols = [(1.4, 6.4), (7.6, 12.6), (13.8, 18.8)]
    ground = [steel_window(a, c, 1.0, 3.7, k) for k, (a, c) in enumerate(cols + [(27.6, 33.2), (34.4, 40.0), (41.2, 45.8), (47.0, 50.6)])]
    second = [steel_window(a, c, F2 + 1.15, F2 + 3.65, k + 2) for k, (a, c) in enumerate(cols + [(22.2, 27.0), (30.0, 34.8)])]
    third = [steel_window(a, c, F3 + 1.0, F3 + 3.1, k, True) for k, (a, c) in enumerate(cols)]
    third += [Win(u - .5, u + .5, F3 + 1.7, F3 + 2.9, 1, 2, .12, bar="cum_com_bar_frame") for u in (23.0, 30.2, 37.4, 44.6, 51.8)]
    u0, u1 = 21.4, 26.0
    door = Win(u0, u1, 0, 3.6, 1, 1, .1, "cum_glass", "kit_alum", lit=False)
    lawn_wall(f, 0, f.w.L, top, ground + [door], second, third)
    # the entrance the mapped path ends at: flush glass and aluminium, a pair of doors, no canopy
    mid, w = (u0 + u1) / 2, f.w.out(-.1)
    K.frame(f.d, w, "kit_alum", K.Rect(u0, u1, 0, 3.6), K.Rect(u0 + .08, u1 - .08, .02, 3.5), .12)
    for x in (u0 + 1.2, u1 - 1.2):
        w.box(f.d, "kit_alum", x - .04, x + .04, 0, 3.6, 0, .1, "flr")
    w.box(f.d, "kit_alum", u0, u1, 2.35, 2.45, 0, .1, "fb")
    for a, c in ((u0, u0 + 1.2), (u1 - 1.2, u1)):
        w.rect(f.d, "kit_alum", a, c, .9, .97, .07)
    K.door(f.c, w, mid, 0, .95, 2.28, 2, "alum", "cum_door_alu", "kit_alum", "cum_glass", handle="bar", metal="kit_steel", far=f.d)
    for a, c, y, z in ((u0 + .1, u0 + 1.15, .15, 2.3), (u1 - 1.15, u1 - .1, .15, 2.3), (u0 + .1, u1 - .1, 2.5, 3.45), (mid - .8, mid + .8, .4, 2.2)):
        K.glow(f.ctx, w, K.Rect(a, c, y, z), .03, "lit_neutral", 15.8, 30.5)
    f.lamp_at(mid, 3.95)
    for u in (9.0, 29.5, 43.0):                              # air conditioners in the ground windows
        f.w.box(f.d, "kit_white", u - .32, u + .32, 1.06, 1.5, -.1, .22, "flrtb")
        cooler_grille(f.c, f.w, u, 1.06, .22)
    # the sunken strip along the west end, behind its dark rail (the ground itself is not cut)
    a, c, o = 40.5, 55.6, 1.5
    f.box("d", "cum_dark", a, c, 0, .03, 0, o, "t")
    for u in (43.0, 47.0, 51.0):
        f.w.rect(f.d, "cum_glass", u - .8, u + .8, .05, .33, .02)
    f.box("m", "cum_com_granite", c - .25, c, -.2, .55, 0, o + .15, "flrt")
    f.box("d", "cum_com_granite", a, c - .25, -.1, .12, o, o + .15, "fkt")
    K.pipe_rail(f.d, f.w, [(a, .1, .1), (a, .1, o + .07), (c - .3, .1, o + .07)], h=.95, mat="cum_fire_escape_iron", every=1.9, square=True, effort=0)


def east_wing(f, top):
    """East of the tower: the first porch, large windows over it, small ones on the third storey. u from the east."""
    L = f.w.L
    p0 = L - 11.0                                            # the porch: from here to the tower
    second = [steel_window(a, c, F2 + 1.15, F2 + 3.65, k) for k, (a, c) in enumerate(((2.0, 7.0), (9.0, 14.0), (16.0, 21.0), (23.8, 26.6)))]
    third = [Win(u - .8, u + .8, F3 + 1.3, F3 + 2.7, 1, 3, .12, bar="cum_com_bar_frame", blind=.4) for u in (4.5, 11.5, 18.5, 25.2)]
    ground = [steel_window(a, c, 1.0, 3.7, k + 1) for k, (a, c) in enumerate(((2.0, 7.0), (9.0, 14.0)))]
    lawn_wall(f, 0, p0, top, ground, [h for h in second if h.u1 < p0], [h for h in third if h.u1 < p0])
    f.field("cum_com_cream_panel_paint", p0, L, 4.3, top - .32, [h for h in second + third if h.u0 > p0 - .5 or h.u1 > p0 and h.u0 < p0])
    f.box("m", "cum_com_edge_metal", p0, L, top - .32, top, -.1, .09, "flrb")
    f.grid("cum_com_joint", p0, L, 4.7, top - .32, 1.5, 1.5, [h for h in second + third if h.u1 > p0])
    # the porch: a flat slab with a white edge on granite posts, dark wall behind, white framed doors
    out, y = 4.0, 4.0
    dark = "cum_com_plinth_paint"
    f.field(dark, p0, L, -.3, 4.3, [])
    f.box("m", "cum_com_ledge_paint", p0 - .3, L - .02, y, y + .35, 0, out, "flrtb")
    f.box("d", "cum_dark", p0 - .1, L - .1, y - .02, y, 0, out - .2, "b")
    for u in (p0 + .2, p0 + 4.6, p0 + 6.4, L - .9):
        f.box("m", "cum_com_granite", u - .225, u + .225, -.2, y, out - .75, out - .3, "flrk")
    for k in range(3):                                       # three low steps up to the porch
        f.box("m", "blk_granite", p0 - .1, L - .05, -.2, .11 * (k + 1), 0, out + .7 - .35 * k, "flrt")
    deck = .33
    for u, solid_leaf in ((p0 + 1.7, True), (p0 + 5.5, False), (p0 + 8.6, False)):
        if solid_leaf:
            f.w.rect(f.d, "cum_door_white", u - 1.0, u + 1.0, deck, deck + 2.3, .04)
            continue
        K.door(f.c, f.w, u, deck, .92, 2.15, 2, "alum", "cum_door_white", "kit_white", "cum_glass", handle="bar", metal="kit_steel", far=f.d)
        K.glow(f.ctx, f.w, K.Rect(u - .85, u + .85, deck + .3, deck + 2.0), .05, "lit_soft", 15.8, 30.5)
    f.lamp_at(p0 + 7.05, 2.75)
    for u in (p0 + 3.0, L - 2.2):
        K.downlight(f.c, f.w, u, 2.2, y - .02, .1, ctx=f.ctx, effort=1)


def stair_tower(mesh, ctx, key, W):
    """The stone and glass stair: a blank stone face to the lawn, full height glass east and west, a thin
    roof with a wide overhang, 3 m over the wings. Its letters are left out."""
    f = Face(mesh, ctx, key, W[2])
    L, stone = f.w.L, "cum_com_tower_granite"
    f.field(stone, 0, L, -.3, TOWER, [])
    f.grid("cum_com_joint", 0, L, 0, TOWER, 1.5, .9, [])
    for y in (4.6, 9.2, 13.8):
        f.w.rect(f.d, "cum_com_joint", 0, L, y - .02, y + .02, .015)
    for u in (0, L):
        f.box("m", "cum_com_post_steel", max(0, u - .28), min(L, u + .28), -.2, TOWER, 0, .1, "flr")
    for i in (1, 3):
        g = Face(mesh, ctx, key, W[i], "lit_neutral", 1)
        w, L2 = g.w, g.w.L
        a, c = (0, L2 - .28) if i == 1 else (.28, L2)           # the steel post stands at the outer corner
        g.box("m", "cum_com_post_steel", *((L2 - .28, L2) if i == 1 else (0, .28)), -.2, TOWER, 0, .06, "flr")
        w.rect(mesh, "cum_com_plinth_paint", 0, L2, -.3, .5, 0)
        w.rect(mesh, "cum_com_tower_glass", 0, L2, .5, TOWER, 0)
        # flights and landings that show through
        zig, d = [(a + .4, .6), (c - .4, F2 / 2), (a + .4, F2), (c - .4, (F2 + F3) / 2), (a + .4, F3), (c - .4, 11.6), (a + .4, 13.8)], mesh.detail
        for (u0, y0), (u1, y1) in zip(zig, zig[1:]):
            q = [(u0, y0 - .14, .02), (u1, y1 - .14, .02), (u1, y1 + .14, .02), (u0, y0 + .14, .02)]
            w.face(d, "cum_com_slab_concrete", q if u1 > u0 else [q[1], q[0], q[3], q[2]])
        for y in (F2, F3, 13.8):
            w.rect(d, "cum_com_slab_concrete", a, c, y - .3, y - .12, .025)
        ys, y = [.5], .5
        for k in range(10):
            y += 1.95 if k % 2 == 0 else 1.05
            ys.append(y)
        ys = [.5 + (q - .5) * (TOWER - .5) / (ys[-1] + 1.95 - .5) for q in ys] + [TOWER]
        for q in ys:
            g.box("d", "cum_com_towerbar_frame", a, c, q - .035, q + .035, 0, .09, "ftb" if q < 3 else "fb")
        for k in range(4):
            u = a + (c - a) * k / 3
            g.box("d", "cum_com_towerbar_frame", max(a, u - .045), min(c, u + .045), .5, TOWER, 0, .1, "flr")
        for y0, y1 in zip(ys, ys[1:]):                         # lit at all hours
            for k in range(3):
                K.glow(ctx, w, K.Rect(a + (c - a) * k / 3 + .06, a + (c - a) * (k + 1) / 3 - .06, y0 + .05, y1 - .05), .03, "lit_neutral", 15.4, 31.5)
    # above the wings: the back wall, then the slab
    s = [W[1].a, W[1].b, W[2].b, W[3].b]
    mesh.wall(stone, W[3].b, W[1].a, 13.0, TOWER)
    slab = G.offset_ring(G.oriented(s, True), .9)
    mesh.prism("cum_com_slab_concrete", slab, TOWER, TOWER + .3, top_mat="cum_roof", bottom=True)


def flutes(f, u0, u1, y0, y1, n, a, b, o=.1):
    """Upright ribs of two colours, the Deco strips of the Hinsdale and Mall fronts."""
    f.box("m", a, u0, u1, y0, y1, 0, o, "flrt")
    s = (u1 - u0) / (2 * n + 1)
    for k in range(n):
        f.w.rect(f.d if n > 3 else f.m, b, u0 + s * (2 * k + 1), u0 + s * (2 * k + 2), y0 + .1, y1 - .2, o + .02)


def hinsdale(f, top):
    """The Deco front on the side street: two bays of steel windows, the stepped centrepiece with its two
    closed vehicle openings. u from the lawn."""
    L, white, blue, rib = f.w.L, "cum_com_deco_paint", "cum_com_bluegrey_paint", "cum_com_flute_brick"
    c0, c1 = 6.0, 13.0
    kw = dict(cols=4, rows=5, deep=.16, bar="cum_com_flute_brick", wide=.06, thin=.024)
    for a, c in ((0, c0), (c1, L)):
        u = (a + c) / 2
        wins = [Win(u - 1.3, u + 1.3, y, y + 2.5, blind=.3 * k, **kw) for k, y in enumerate((1.75, F2 + 1.0, F3 + .9))]
        f.field(white, a, c, -.3, 1.6, [])
        f.field(blue, u - 1.7, u + 1.7, 1.6, top - .8, wins)
        for p, q in ((a, u - 1.7), (u + 1.7, c)):
            f.field(white, p, q, 1.6, top, [])
        f.field(white, u - 1.7, u + 1.7, top - .8, top, [])
        for y in (F2 - .35, F3 - .4):                             # spandrels with a sunk frame
            K.frame(f.d, f.w, rib, K.Rect(u - 1.3, u + 1.3, y - .1, y + 1.0), K.Rect(u - 1.05, u + 1.05, y + .12, y + .78), .03, returns="")
        for p in (u - 2.35, u + 2.35):
            flutes(f, p - .55, p + .55, 1.6, top + .25, 2, white, rib)
    for a, c in f.w.spans([(c0 + .5, (c0 + c1) / 2 - .35), ((c0 + c1) / 2 + .35, c1 - .5)]):
        f.box("m", white, a, c, -.2, 1.6, 0, .07, "flrt")
    # the centrepiece
    mid = (c0 + c1) / 2
    ups = [Win(mid + s * 1.05 - .4, mid + s * 1.05 + .4, y, y + 2.1, 2, 4, .16, bar=rib, wide=.05) for s in (-1, 1) for y in (F2 + 1.2, F3 + .9)]
    f.field(white, c0, c1, 5.4, top + 1.5, ups)
    boxes = [Win(c0 + .5, mid - .35, 0, 4.5, deep=.25, glass=rib, bar=blue, lit=False, wide=.1), Win(mid + .35, c1 - .5, 0, 4.5, deep=.25, glass=rib, bar=blue, lit=False, wide=.1)]
    f.field(white, c0, c1, -.3, 5.4, boxes)
    for p in (c0, c1):                                            # pylons
        f.box("m", white, p - .45, p + .45, -.2, top + 1.0, 0, .3, "flrt")
        f.w.rect(f.d, rib, p - .12, p + .12, 5.6, top + .6, .32)
    f.gable(white, [(c0 - .45, top), (c1 + .45, top), (c1 + .45, top + .9), (c1 - .9, top + .9), (c1 - .9, top + 1.5), (c0 + .9, top + 1.5), (c0 + .9, top + .9), (c0 - .45, top + .9)], -.3, .05)
    for k in range(6):
        u = mid - 2.5 + k
        for a, b in f.w.spans([(h.y0 - .1, h.y1 + .1) for h in ups if h.u0 - .12 < u < h.u1 + .12], 5.9, top + 1.1):
            f.w.rect(f.d, rib, u - .07, u + .07, a, b, .08)
    f.box("m", white, c0 + .45, c1 - .45, 4.85, 5.15, 0, .45, "flrtb")          # the ledge on its brackets
    for k in range(4):
        u = c0 + 1.1 + (c1 - c0 - 2.2) * k / 3
        f.w.bracket(f.d, white, [(0, 4.4), (.34, 4.85)], u - .12, u + .12)
    for h in boxes:
        w = f.w.out(-.25)
        for k in range(1, 4):
            u = h.u0 + (h.u1 - h.u0) * k / 4
            w.rect(f.d, blue, u - .03, u + .03, 0, 4.5, .03)
        w.rect(f.d, blue, h.u0, h.u1, 2.95, 3.05, .03)
    u = c1 - 1.2                                                  # a dark single leaf at the south end of the right one
    f.leaf(u, .95, 2.15, "cum_door_dark", blue, o=-.25)
    f.lamp_at(u, 3.3, "lit_warm")


def mall(f, top):
    """The long front on the Mall: blue-grey and white in the west, the chimney, cream and mauve in the east.
    u from Hinsdale Mall."""
    L, white, panel, bar = f.w.L, "cum_com_mall_paint", "cum_com_panel_paint", "cum_com_ledge_paint"
    stack = 58.5
    kw = dict(cols=5, rows=5, deep=.12, bar="cum_com_bar_frame", wide=.06, thin=.024)
    end = stack - 1.05
    cuts = [0, 5.0, 12.1, 19.2, 26.3, 31.3] + [31.3 + (end - 31.3) * k / 4 for k in range(1, 5)]
    for k, (a, c) in enumerate(zip(cuts, cuts[1:])):
        u, pav, first = (a + c) / 2, k in (0, 4), 1 <= k <= 3
        half = 1.2 if pav else (c - a) / 2 - .95
        for s, (y0, y1) in enumerate(((-.3, F2), (F2, F3), (F3, top))):
            foot = (1.0, F2 + 1.05, F3 + .95)[s]
            wins = [Win(u - half, u + half, foot, foot + (2.95 if s < 2 else 2.15), blind=(0, .35, .5)[(k + s) % 3], **{**kw, "cols": 3 if pav else 5})]
            if k == 0 and s == 0:                                 # the door the inside plan puts here: plain, NOT RESOLVED
                wins = [Win(1.95, 3.0, 0, 2.3, deep=.1, glass=panel, bar=white, lit=False)]
            elif k == 4 and s == 2:                               # behind the fire escape: a blank panel
                wins = []
            elif first and s == 2:                                # nearly blank: three slits, then two small windows
                wins = row(a + 1.6, c - 1.6, 3, .55, F3 + .95, F3 + 3.1, rows=3, deep=.12, bar=bar) if k == 1 else [Win(u - .45, u + .45, F3 + 1.7, F3 + 2.8, 1, 2, .12, bar=bar)]
            f.field(panel, a, c, y0, y1, wins, BACK)
            if not pav and s and not (first and s == 2):         # a small vent in the spandrel
                f.w.out(BACK).rect(f.d, "cum_com_plinth_paint", u - .3, u + .3, y0 + .5, y0 + .66, .02)
        if first or k > 4:
            for x in ((u - half * .55),) if k % 2 else ():
                f.w.box(f.d, "kit_white", x - .33, x + .33, 1.05, 1.5, BACK - .1, SHOW + .15, "flrtb")
                cooler_grille(f.c, f.w, x, 1.05, SHOW + .15)
    f.leaf(2.47, .95, 2.15, "cum_door_blue", white, o=BACK - .1)
    piers = [(u, .75, None) for u in cuts[2:4] + cuts[6:-1]]
    for a, c in ((0, 5.0), (26.3, 31.3)):                         # pavilions: double piers over the parapet, stepped caps
        for x, s in ((a, 1), (c, -1)):
            x0 = x + s * (.35 if a else .3)
            piers += [(x0, .55, top + .8), (x0 + s * .7, .45, top + .45)]
    frame(f, white, piers, [(4.2, 4.95), (8.75, 9.4), (12.5, 12.8), (13.7, top)], top)
    f.box("m", white, 0, end, top - .3, top, -.1, SHOW + .06, "flrb")
    fire_escape(f, 27.0, 34.0)
    # the chimney: a plain brick stack from the ground; its height is NOT RESOLVED
    f.box("m", "cum_com_stack_brick", stack - 1.05, stack + 1.05, -.3, 17.0, -.4, 1.9, "flrk")
    f.box("m", "cum_44_sill", stack - 1.12, stack + 1.12, 17.0, 17.2, -.47, 1.97, "flrktb")

    # east of it: cream render, mauve panels, a string course, stepped parapet and low gabled pavilions
    cream, mauve, fill, mbar = "cum_com_render_paint", "cum_com_mauve_paint", "cum_com_fill_paint", "cum_com_mauvebar_frame"
    a0 = stack + 1.05
    e = [a0, a0 + 5.0] + [a0 + 5.0 + (L - a0 - 10.0) * k / 3 for k in (1, 2)] + [L - 5.0, L]
    mw = dict(cols=4, rows=6, deep=.14, bar=mbar, wide=.07, thin=.026)
    for k, (a, c) in enumerate(zip(e, e[1:])):
        pav, u = k in (0, 4), (a + c) / 2
        if pav:
            g = [Win(u + .9, u + 1.3, .9, 3.6, deep=.08, glass=mauve, bar=mauve, lit=False)] if k == 0 else [Win(u - .8, u + .8, .9, 3.6, deep=.08, glass=mauve, bar=mauve, lit=False)]
            if k == 0:
                g.append(Win(63.0 - .6, 63.0 + .6, 0, 2.45, deep=.1, glass=mauve, bar=mauve, lit=False))
            up2 = [Win(u - 1.2, u + 1.2, y, y + h, deep=.08, glass=mauve, bar=mauve, lit=False) for y, h in ((F2 + .75, 3.0), (F3 + .1, 2.7), (F3 + 3.2, .75))]
        else:
            m = a + (c - a) * .36
            g = [Win(a + 1.4, a + 3.0, .9, 3.6, **{**mw, "cols": 3})] if k == 1 else [Win(a + 1.0, c - 1.0, .9, 2.9, deep=.08, glass=mauve, bar=mauve, lit=False), Win(a + 1.0, u + .5, 3.3, 3.9, deep=.08, glass=mauve, bar=mauve, lit=False)]
            up2 = []
            for y in (F2 + 1.0, F3 + .75):
                up2.append(Win(a + .8, a + 3.6, y, y + 2.75, blind=.3, **mw))
                second = Win(a + 4.4, c - .8, y, y + 2.75, blind=0, **{**mw, "cols": 5})
                if y > F3 or k == 3:                              # several openings are filled in
                    second = Win(a + 4.4, c - .8, y, y + 2.75, deep=.08, glass=fill, bar=cream, lit=False)
                up2.append(second)
        f.field(cream, a, c, -.3, F2, g)
        f.field(cream, a, c, F2, top, up2)
        for h in up2:                                             # mauve spandrel under the windows
            if not pav:
                f.w.rect(f.m, mauve, h.u0, h.u1, h.y0 - .85, h.y0 - .15, .02)
    for a in (e[0], e[4]):
        for x in (a + .45, a + 4.55):
            flutes(f, x - .42, x + .42, F2 + .35, top + .3, 2, cream, mauve, .12)
        f.gable(cream, [(a, top), (a + 5.0, top), (a + 5.0, top + .3), (a + 2.5, top + .95), (a, top + .3)], -.3, .1)
    for u in e[1:5]:
        f.box("m", cream, u - .35, u + .35, F2 + .3, top + .15, 0, .12, "flrt")
    for a, c in zip(e[1:4], e[2:5]):
        f.box("m", cream, a + 1.6, c - 1.6, top, top + .35, -.3, .05, "flrkt")
    f.box("m", cream, e[0], L, top - .25, top, -.1, .14, "flrb")
    for y0, y1, o in ((4.45, 4.62, .1), (4.62, 4.85, .2)):
        f.box("m", cream, e[0], L, y0, y1, 0, o, "flrtb")
    f.leaf(63.0, 1.05, 2.25, "cum_door_mauve", mbar, o=-.08)
    f.lamp_at(63.0, 3.0)
    f.lamp_at(e[2], 4.0)
    f.lamp_at(e[3], 4.0)
    # what stands along its foot: a chiller, a condenser, pipes, a rail
    x = e[2] + 3.2
    f.box("m", "cum_44_plant_duct", x - 1.4, x + 1.4, -.1, 2.3, .5, 1.9, "flrkt")
    K.louvre(f.d, f.w.out(1.9), K.Rect(x - 1.25, x - .1, .3, 2.0), "kit_steel", effort=0)
    K.lathe(f.d, K.Wall(f.w.a, f.w.b, tops=True), (x - .6, 2.3, 1.2), [(.45, 0), (.45, .25), (0, .25)], "cum_dark", sides=10, back=True)
    f.box("m", "mech", a0 + 1.0, a0 + 2.1, -.1, .95, .4, 1.3, "flrkt")
    K.tube(f.d, f.w, [(e[2] + 5.6, 0, .1), (e[2] + 5.6, 3.2, .1), (e[3] + 1.5, 3.2, .1)], K.round_section(.06, 5), "kit_steel")
    K.pipe_rail(f.d, f.w, [(e[3] + .5, 0, 1.4), (L - 1.0, 0, 1.4)], h=.95, mat="cum_fire_escape_iron", every=2.0, square=True, effort=0)


def fire_escape(f, u0, u1):
    """Black iron: platforms at the second and third floors, a flight between them, a stair to the ground."""
    iron, d, w = "cum_fire_escape_iron", f.d, K.Wall(f.w.a, f.w.b, tops=True)
    a0, a1 = SHOW + .05, SHOW + 1.15
    sq = K.flat_section(.05, .05)

    def platform(p, q, y, o1, gap=None):
        w.box(d, iron, p, q, y - .06, y, a0, o1, "flrktb")
        ends = [(p, y, a0), (p, y, o1), (q, y, o1), (q, y, a0)]
        K.pipe_rail(d, f.w, ends, h=1.0, mat=iron, every=1.1, square=True, effort=0)
        for u in (p + .1, q - .1):
            K.tube(d, w, [(u, y - .05, o1 - .1), (u, y - 1.1, a0)], sq, iron)

    def flight(ua, ya, ub, yb, o0, o1):
        n = max(4, round(abs(yb - ya) / .22))
        for o in (o0, o1):
            K.tube(d, w, [(ua, ya, o), (ub, yb, o)], K.flat_section(.04, .2), iron)
            K.tube(d, w, [(ua, ya + .95, o), (ub, yb + .95, o)], sq, iron)
            for t in (0, .33, .67, 1):
                u, y = ua + (ub - ua) * t, ya + (yb - ya) * t
                K.tube(d, w, [(u, y, o), (u, y + .95, o)], sq, iron, caps=False)
        for k in range(1, n):
            t = k / n
            u, y = ua + (ub - ua) * t, ya + (yb - ya) * t
            w.box(d, iron, u - .12, u + .12, y - .02, y + .02, o0, o1, "flrktb")

    platform(u0, u0 + 3.4, F3 + .1, a1)
    platform(u0, u1, F2 + .1, a1)
    flight(u0 + 3.3, F2 + .1, u0 + .9, F3 + .1, a0 + .5, a1 - .05)
    flight(u1 - .4, .05, u1 - 4.4, F2 + .1, a1 + .1, a1 + .9)      # outside the lower platform
    w.box(d, iron, u1 - 5.2, u1 - 4.2, F2 + .04, F2 + .1, a1, a1 + .95, "flrktb")
    for u in (u0 + .2, u1 - 4.8):
        K.tube(d, w, [(u, -.1, a1 + (.85 if u > u0 + 1 else 0)), (u, F2, a1 + (.85 if u > u0 + 1 else 0))], K.flat_section(.09, .09), iron)
