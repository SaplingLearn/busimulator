"""The university buildings of Bay State Road's west end and two on Commonwealth Avenue, each built whole
from published photographs: the Leventhal Center (233 Bay State Road) with the glass room beside the
Castle, BU Academy, the School of Social Work (264 and 270 Bay State Road), Sargent College and BU
Wheelock. Sources, what is measured and what is an estimate, what nobody could settle:
refs/survey/realism/bay_state.md. No lettering, names or flags on any of them.

Every wall is drawn from plain colours with real openings; the generator only hands over the map's
outline. Shared helpers first, then one section a building. Coordinates as in kit.py.
"""
import math
import random

from . import kit as K

G = None

LEV, PUB = "way/822625894", "way/1563657701"
ACADEMY, SARGENT, WHEELOCK = "way/29922737", "way/29579939", "way/277435862"
SSW_264, SSW_270 = "way/29631663", "way/822626746"
BUILDINGS = {LEV, PUB, ACADEMY, SARGENT, WHEELOCK, SSW_264, SSW_270}

PLAIN = {
    # Leventhal Center
    "bay_lime_panels": (207, 200, 188), "bay_lime_groove": (178, 171, 158), "bay_lime_trim": (216, 210, 198),
    "bay_rubble": (130, 132, 125), "bay_slate_pier": (74, 79, 86), "bay_dark_frame": (51, 55, 59),
    "bay_head_strip_glass": (150, 166, 158), "bay_canopy_fascia": (196, 46, 52), "bay_canopy_void": (96, 24, 28),
    "bay_red_paint": (122, 34, 37), "bay_drum_wood": (168, 121, 76), "bay_plant_alu": (154, 157, 160),
    "bay_channel_glass_sheet": (168, 190, 190), "bay_channel_rib_paint": (204, 218, 216), "bay_stair_paint": (182, 112, 104),
    "bay_edge_metal": (58, 62, 66), "bay_white_roof": (222, 222, 216), "bay_bronze_frame": (62, 54, 46),
    # BU Academy
    "bay_acad_concrete": (205, 191, 169), "bay_acad_shade_concrete": (183, 169, 148), "bay_acad_frame": (31, 32, 34), "bay_acad_board": (138, 135, 128),
    # School of Social Work
    "bay_ssw_brick": (204, 193, 165), "bay_ssw_courses": (185, 178, 162), "bay_ssw_stone": (188, 181, 165), "bay_ssw_cornice": (165, 158, 142),
    "bay_ssw_sash": (46, 42, 40), "bay_escape_iron_paint": (127, 165, 127),
    # Sargent College
    "bay_sar_brick": (160, 116, 97), "bay_sar_stone": (200, 180, 143), "bay_sar_bar_paint": (217, 210, 194), "bay_sar_frame": (43, 42, 41),
    "bay_sar_door": (214, 200, 168),
    # BU Wheelock
    "bay_whk_brick": (158, 109, 92), "bay_whk_stone": (213, 203, 182), "bay_whk_sash": (44, 38, 35), "bay_whk_copper": (156, 201, 184),
}
GLASS = "glass_dark"


# ---- helpers -------------------------------------------------------------------------------------

class Site:
    """What every builder below needs: the three tiers, the map's outline and the volume's light plan."""

    def __init__(self, mesh, b, ctx, vols, use="office"):
        self.mesh, self.far, self.m = mesh, mesh.detail, mesh.close
        self.b, self.ctx, self.v = b, ctx, vols[0]
        self.v.use = use
        self.ring = vols[0].rings[0]
        self.rng = random.Random(G.h32(b.ref + "|bay_state"))

    def outer(self, ring=None):
        """The drawn face of an outline: as far outside it as every other building's."""
        ring = ring or self.ring
        return G.offset_ring_var(ring, [G.WALL_OUT] * len(ring))

    def walls(self, ring):
        return [K.Wall(p, q) for p, q in zip(ring, ring[1:] + ring[:1])]


def fill(mesh, w, mat, y0, y1, holes=(), u0=0.0, u1=None, o=0.0):
    """A wall between two heights with rectangular holes, in as few pieces as rows of holes allow."""
    u1 = w.L if u1 is None else u1
    hs = [h for h in holes if h.u1 > u0 and h.u0 < u1 and h.y1 > y0 and h.y0 < y1]
    ys = sorted({y0, y1} | {min(max(y, y0), y1) for h in hs for y in (h.y0, h.y1)})
    rows = []
    for a, c in zip(ys, ys[1:]):
        if c - a < 1e-4:
            continue
        mid = (a + c) / 2
        spans = w.spans([(h.u0, h.u1) for h in hs if h.y0 < mid < h.y1], u0, u1, 1e-3)
        if rows and rows[-1][2] == spans:
            rows[-1][1] = c
        else:
            rows.append([a, c, spans])
    # rows of different cuts meet with corners in the middle of each other's edges, where the sky shines through
    # as single bright dots: each row reaches a little under the next one
    lap = .004
    for k, (a, c, spans) in enumerate(rows):
        a, c = a - (lap if k else 0), c + (lap if k + 1 < len(rows) else 0)
        for p, q in spans:
            w.rect(mesh, mat, p, q, a, c, o)


def back(mesh, w, r, depth, reveal, glass=GLASS, bottom=None):
    """The inside of a hole left by fill(): its four reveals and what closes it."""
    for f, box in (("r", (r.u0 - 1, r.u0, r.y0, r.y1)), ("l", (r.u1, r.u1 + 1, r.y0, r.y1)),
                   ("b", (r.u0, r.u1, r.y1, r.y1 + 1)), ("t", (r.u0, r.u1, r.y0 - 1, r.y0))):
        if f == "t" and r.y0 < .05 or f == "b" and r.y1 < K.LOW:
            continue
        w.box(mesh, (bottom or reveal) if f == "t" else reveal, *box, -depth, 0, f)
    if glass:
        w.rect(mesh, glass, r.u0, r.u1, r.y0, r.y1, -depth)


def light(t, w, r, o, k, mat="lit_neutral", odd=.08, v=None):
    """A window's light after dark, on its storey's plan (the generator's _floor_plan)."""
    plan = G._floor_plan(t.ctx, v or t.v, k)
    if t.ctx.lit is None or not plan or not plan[0] or t.rng.random() < odd:
        return
    G._lit_quad(t.ctx, w.a, w.b, w.n, o + .02, (r.u0 + .05) / w.L, (r.u1 - .05) / w.L, r.y0 + .05, r.y1 - .05, mat,
                [(plan[1] + t.rng.random() * .3, plan[2] + t.rng.random() * .25)])


def bars(m, w, r, mat, us=(), ys=(), o=0.0, d=.06, bw=.06, rim=True):
    """A flat metal frame in an opening: its rim, uprights at `us` and level bars at `ys` (metres)."""
    if rim:
        K.frame(m, w, mat, r, K.Rect(r.u0 + bw, r.u1 - bw, r.y0 + bw, r.y1 - bw), o + d, o, "")
    for u in us:
        w.box(m, mat, u - bw / 2, u + bw / 2, r.y0 + bw, r.y1 - bw, o, o + d, "flr")
    for y in ys:
        w.box(m, mat, r.u0 + bw, r.u1 - bw, y - bw / 2, y + bw / 2, o, o + d * .9, "fb" if y > K.TOP else "ft")


def even(L, pitch, width, y0, y1, margin=1.0):
    """A row of equal windows spread over a wall."""
    n = int((L - 2 * margin + pitch - width) / pitch)
    s = (L - 2 * margin - width) / (n - 1) if n > 1 else 0
    return [K.Rect(margin + s * i, margin + s * i + width, y0, y1) for i in range(n)] if n > 1 else [K.Rect(L / 2 - width / 2, L / 2 + width / 2, y0, y1)] if n == 1 and L > width + .8 else []


def flat_roof(t, face, y_roof, top, wall, cap, roof="roof_gravel", thick=.35, inner=True):
    """The top of a box whose walls were drawn up to `top`: parapet, coping and roof."""
    ins = G.offset_ring_var(face, [-thick] * len(face))
    if inner:
        for w in t.walls(ins):
            K.Wall(w.b, w.a).rect(t.mesh, wall, 0, w.L, y_roof, top)
    t.mesh.flat(cap, [face, ins[::-1]], top, True)
    t.mesh.flat(roof, [ins], y_roof, True)


def plant(t, c, eu, hu, hv, y0, y1, mat="mech", lid=None):
    t.mesh.box(mat, c, eu, hu, hv, y0, y1, top_mat=lid or mat)


def lerp(p, q, s):
    return (p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s)


def whole(t, ring, top):
    """One plain box in the manifest, written out as a volume so that it still hides what is behind it."""
    t.ctx.record(ring, 0.0, top)
    G.named_west_occluder(t.ctx)


def open_wall(t, p, q):
    """Does open ground (or only a low neighbour) lie before the wall p -> q of the outline?"""
    n = G.right_normal(p, q)
    own = {t.b.ref}
    return not any(t.ctx.footprint_at((p[0] + (q[0] - p[0]) * s + n[0] * 1.2, p[1] + (q[1] - p[1]) * s + n[1] * 1.2), own) for s in (.2, .5, .8))


# ---- Sargent College, 635 Commonwealth Avenue ------------------------------------------------------

SAR_FLOORS, SAR_TOP = (4.6, 8.0, 11.4, 14.8, 18.2), 22.9


def sargent(mesh, b, ctx, rng, vols):
    """One brick box of six storeys: windows sunk deep in the wall with a pale bar across each, a ground
    storey of stone piers with sunk brick panels, a flat stone portico, a blank wall to the west."""
    t = Site(mesh, b, ctx, vols)
    ring = t.outer()
    south = min(range(4), key=lambda i: G.right_normal(ring[i], ring[(i + 1) % 4])[1])
    front, east, north, west = (t.walls(ring)[(south + i) % 4] for i in range(4))
    B, S = "bay_sar_brick", "bay_sar_stone"
    deep = .42

    def windows(w, rows):
        holes = []
        for k, y in enumerate(SAR_FLOORS):
            for u0, u1 in rows(k):
                r = K.Rect(u0, u1, y + .35, y + 2.45)
                holes.append(r)
                back(mesh, w, r, deep, B)
                yb = r.y1 - .55
                w.box(t.far, "bay_sar_bar_paint", u0, u1, yb - .07, yb + .07, -.16, -.03, "fb")
                w.box(t.far, S, u0 - .04, u1 + .04, r.y0 - .2, r.y0, 0, .05, "f")
                g = w.out(-deep)
                mid = [u0 + (u1 - u0) * f for f in ((1 / 3, 2 / 3) if u1 - u0 > 3 else (.5,) if u1 - u0 > 2 else ())]
                bars(t.m, g, r, "bay_sar_frame", mid, [yb])
                light(t, w, r, -deep, k + 1)
        return holes

    groups = [5.6 + 8.7 * i for i in range(4)]

    def rows(k):
        out = [(2.0, 3.9)]
        for g in groups:
            out += [(g, g + 3.45), (g + 4.05, g + 7.5)] if k < 4 else [(g + 2.7 * j, g + 2.7 * j + 2.1) for j in range(3)]
        return out + [(41.0, 42.9)]

    holes = windows(front, rows)
    # the arcade: a service door, three brick panels, a dark opening, the entrance, one more opening (photo);
    # the last panel only carries the rhythm on
    H = 3.25
    arcade = [(2.7, 4.0, "door"), (5.8, 8.2, B), (10.2, 12.4, B), (14.7, 16.9, B), (19.2, 21.4, GLASS), (24.0, 30.4, "entrance"), (32.8, 35.0, GLASS), (37.3, 39.6, B)]
    for u0, u1, what in arcade:
        r = K.Rect(u0, u1, 0, H if what != "door" else 2.5)
        holes.append(r)
        if what == "door":
            back(mesh, front, r, .12, S, "bay_sar_door")
            K.pull(t.m, front.out(-.12), u1 - .15, .95, 1.2, .04, "kit_steel")
            continue
        back(mesh, front, r, 1.0, S, None if what == "entrance" else what)
        if what == GLASS:
            bars(t.far, front.out(-1.0), r, "bay_sar_frame", [(u0 + u1) / 2], [2.35])
            light(t, front, r, -1.0, 0, "lit_soft")
    fill(mesh, front, S, -.2, 3.75, holes)
    fill(mesh, front, B, 3.75, 4.4)
    fill(mesh, front, S, 4.4, 4.78)
    fill(mesh, front, B, 4.78, SAR_TOP - .3, holes)
    K.joints(t.m, front, (), [.62, 1.24, 1.86, 2.48], 0, 2.0, 0, H, "bay_sar_door", .02)
    for a, c in zip([(4.0, 5.8)] + [(p[1], q[0]) for p, q in zip(arcade[1:], arcade[2:])] + [(39.6, front.L)], range(99)):
        for y in (.62, 1.24, 1.86, 2.48):
            front.rect(t.m, "kit_mortar", a[0], a[1], y - .012, y + .012, .004)
    # the entrance: framed double doors with sidelights and a transom behind the portico
    e = front.out(-1.0)
    r = K.Rect(24.0, 30.4, 0, H)
    e.rect(mesh, GLASS, r.u0, r.u1, 0, H, 0)
    bars(t.far, e, r, "bay_sar_frame", [25.3, 26.3, 28.1, 29.1], [2.35])
    K.door_bank(t.m, e, 27.2, "2", 0, .88, 2.2, transom=0, style="entrance", mat="bay_sar_frame", handle="pull", effort=1)
    G._lit_quad(ctx, e.a, e.b, e.n, .02, 24.1 / e.L, 30.3 / e.L, .1, H - .1, "lit_warm", [(15.6, 25.0)])
    # portico: a flat block, taller than the arcade, on square posts
    p0, p1, d = 23.0, 31.4, 2.6
    front.box(mesh, S, p0, p1, 3.25, 4.95, 0, d, "flrtb")
    for u in (p0, p1 - .75):
        front.box(mesh, S, u, u + .75, -.2, 3.25, d - .75, d, "flrk")
    for y in (3.7, 4.5):
        K.joints(t.m, front.out(d), (), [y], p0, p1, 0, 5, "bay_acad_shade_concrete", .03)
    front.box(t.far, "bay_sar_bar_paint", p0 - .04, p1 + .04, 4.83, 4.97, 0, d + .04, "flrt")
    for u in (25.0, 27.2, 29.4):
        K.downlight(t.m, front, u, 1.0, 3.25, .1, ctx=ctx, effort=1)
    # the other walls
    fill(mesh, west, B, -.2, SAR_TOP - .3)
    K.joints(t.far, west, [west.L * f for f in (.33, .66)], (), 0, west.L, 0, SAR_TOP - 1.6, "bay_sar_frame", .05)
    plain = lambda w, off: (lambda k: [(r.u0, r.u1) for r in even(w.L, 4.4, 2.6, 0, 1, 2.2) if not (off and k < 3 and r.u0 < off)])
    p = t.ring[(south + 1) % 4], t.ring[(south + 2) % 4]
    hs = windows(north, plain(north, 0))
    fill(mesh, north, B, -.2, SAR_TOP - .3, hs)
    # to the east the next house stands against the southern part: no windows there below its roof
    hs = windows(east, plain(east, 0 if open_wall(t, *p) else 12.0))
    fill(mesh, east, B, -.2, SAR_TOP - .3, hs)
    for w in (front, east, north, west):
        w.rect(mesh, S, 0, w.L, SAR_TOP - .3, SAR_TOP)
        w.rect(t.far, S, 0, w.L, SAR_TOP - 1.65, SAR_TOP - 1.3, .015)
    K.sweep(t.far, ring, [(0, 0), (.06, 0), (.06, .3), (0, .3)], S, SAR_TOP - .3, closed=True, ends=False)
    flat_roof(t, ring, SAR_TOP - .9, SAR_TOP, B, S)
    # a low plant room, no more than the city's roof height leaves (its plan is an estimate)
    plant(t, lerp(lerp(ring[0], ring[2], .5), north.at(north.L / 2), .3), front.eu, 5.5, 3.2, SAR_TOP - .9, 24.4)
    whole(t, t.ring, SAR_TOP)
    return 24.4


# ---- BU Wheelock, 2 Silber Way -----------------------------------------------------------------------

WHK_SPLIT, WHK_TOP, WHK_CORNER = 32.0, 15.8, 11.4
WHK_ROWS = ((1.0, 3.2), (4.7, 6.5), (7.9, 9.4), (12.0, 13.6))


def wheelock(mesh, b, ctx, rng, vols):
    """Plain red-tan brick: four storeys along the avenue, three at the Silber Way corner, dark single
    sashes under white keystones, a stone arched doorway in a slightly proud bay under a small pediment."""
    t = Site(mesh, b, ctx, vols)
    B, S, F = "bay_whk_brick", "bay_whk_stone", "bay_whk_sash"
    ring = t.outer()
    south = min(range(4), key=lambda i: G.right_normal(ring[i], ring[(i + 1) % 4])[1])
    ring = ring[south:] + ring[:south]
    raw = t.ring[south:] + t.ring[:south]
    cut = lambda q: (lerp(q[0], q[1], WHK_SPLIT / G.dist(q[0], q[1])), lerp(q[3], q[2], WHK_SPLIT / G.dist(q[3], q[2])))
    (s, n), (rs, rn) = cut(ring), cut(raw)
    main, corner = [ring[0], s, n, ring[3]], [s, ring[1], ring[2], n]
    front, silber, rear, west = K.Wall(ring[0], ring[1]), K.Wall(ring[1], ring[2]), K.Wall(ring[2], ring[3]), K.Wall(ring[3], ring[0])
    step = K.Wall(s, n)

    def window(w, u, k, wd=1.05, deep=.13, pair=False, close=True, o=0.0):
        y0, y1 = WHK_ROWS[k]
        r = K.Rect(u - wd / 2, u + wd / 2, y0, y1)
        if deep:
            back(mesh, w, r, deep, B)
        else:
            w.rect(mesh, GLASS, r.u0, r.u1, y0, y1, .02)
        g = w.out(-deep if deep else .02)
        w.box(t.far, S, r.u0 - .08, r.u1 + .08, y0 - .14, y0, 0, .07, "flrb" if y0 > 1.6 else "flrt")
        w.box(t.far, S, u - .08, u + .08, y1, y1 + .32, 0, .05, "flrb")
        if close:
            q = K.opening(r.u0, r.u1, y0, y1)
            for h in ([K.opening(r.u0, u - .03, y0, y1), K.opening(u + .03, r.u1, y0, y1)] if pair else [q]):
                K.hung(t.m, g, h, F, ((3, 3), (1, 1)) if t.rng.random() < .3 and not pair else (1, 1))
        light(t, w, r, -deep if deep else .02, k)
        return r

    main_us = [1.35 + 2.5 * i for i in range(8)] + [25.05, 27.65, 30.25]
    corner_us = [33.5 + 2.35 * i for i in range(4)]
    d0, d1 = 20.1, 23.4
    hs = [window(front, u, k) for u in main_us for k in range(4)] + [window(front, u, k) for u in corner_us for k in range(3)]
    bay_u = (d0 + d1) / 2
    hs.append(window(front, bay_u, 3))
    fill(mesh, front, B, -.2, WHK_CORNER, hs + [K.Rect(d0, d1, -.3, 10.3)])
    fill(mesh, front, B, WHK_CORNER, WHK_TOP, hs, 0, WHK_SPLIT)
    # the door bay, a brick's length proud, with its arched stone doorway
    P, out = front.out(.22), .22
    door = K.Rect(bay_u - .8, bay_u + .8, 0, 3.05)
    hb = [door, window(P, bay_u, 1, 1.7, pair=True), window(P, bay_u, 2, 1.7, pair=True)]
    fill(mesh, P, B, -.2, 10.3, hb, d0, d1)
    front.box(mesh, B, d0, d1, -.2, 10.3, 0, out, "lr")
    back(mesh, P, door, .9, S, "door")
    arch = K.arch_points("round", door.u0, door.u1, 2.25, None, 10)          # right springing, crown, left
    for part, u in ((arch[:6], door.u1), (arch[5:], door.u0)):
        P.shape(mesh, S, part + [(u, 3.05)] if u == door.u0 else [(u, 3.05)] + part)
    K.trim(t.far, P, [(door.u1, 2.2), *arch, (door.u0, 2.2)], [(0, 0), (0, .07), (.3, .07), (.3, 0)], S, ends=False)
    for i in range(5):                                                       # the toothed jambs
        wd = .42 if i % 2 else .28
        for a, z in ((door.u0 - wd, door.u0), (door.u1, door.u1 + wd)):
            P.box(t.far, S, a, z, .45 * i, .45 * (i + 1), 0, .07, "flr" + ("t" if i % 2 else ""))
    P.box(t.far, S, bay_u - .14, bay_u + .14, 3.02, 3.5, 0, .12, "flrb")
    e = P.out(-.9)
    e.rect(mesh, GLASS, bay_u - .62, bay_u + .62, 2.25, 2.95, .02)
    K.door(t.m, e, bay_u, 0, .74, 2.1, 2, "panel6", "door", "bay_whk_sash", handle="pull", metal="kit_brass", closed_by=True, far=t.far)
    G._lit_quad(ctx, e.a, e.b, e.n, .04, (bay_u - .55) / e.L, (bay_u + .55) / e.L, 2.3, 2.9, "lit_warm", [(15.8, 24.0)])
    for u in (door.u0 - .72, door.u1 + .72):
        K.lantern(t.m, P, u, 2.35, "kit_black")
        K.glow(ctx, P, K.Rect(u - .08, u + .08, 2.25, 2.5), .28)
    P.box(mesh, S, d0 + .1, d1 - .1, 3.72, 4.05, 0, .26, "flrtb")              # the shelf over the arch
    P.box(t.far, S, d0 + .3, d1 - .3, 3.55, 3.72, 0, .14, "fb")
    # stone line under the parapet, a pediment on the door bay
    prof = [(0, 0), (.08, .05), (.1, .3), (.2, .36), (.2, .5), (0, .5)]
    line = [front.at(0), front.at(front.L), silber.at(silber.L), rear.at(rear.L)]
    for a, c in ((0, d0), (d1, front.L)):
        K.sweep(mesh, front.part(a, c), prof, S, 9.9, ends=False)
    K.sweep(mesh, silber, prof, S, 9.9)
    K.sweep(mesh, P.part(d0, d1), prof, S, 9.9)
    P.box(mesh, B, d0, d1, 10.3, 11.35, -.22, 0, "flrt")
    for a, z in (((d0 - .2, 10.4), (bay_u, 11.4)), ((bay_u, 11.4), (d1 + .2, 10.4))):
        up = .22
        q = [(a[0], a[1]), (z[0], z[1]), (z[0], z[1] + up), (a[0], a[1] + up)]
        P.slab(mesh, S, q, 0, .24)
    P.shape(mesh, S, [(d0, 10.4), (d1, 10.4), (bay_u, 11.4)], .05)
    # Silber Way: the corner block's depth; nobody photographed it, so the avenue's rows go on
    us = [r.u for r in even(silber.L, 2.6, 1.05, 0, 1, 1.0)]
    hs = [window(silber, u, k) for u in us for k in range(3)]
    fill(mesh, silber, B, -.2, WHK_CORNER, hs)
    # the alley and the west end, plainer
    for w, top0 in ((rear, None), (west, WHK_TOP)):
        free = open_wall(t, raw[2], raw[3]) if w is rear else open_wall(t, raw[3], raw[0])
        low = w.L - WHK_SPLIT if w is rear else 0
        for r in even(w.L, 2.9, 1.05, 0, 1, 1.2):
            for k in range(4):
                if (k == 3 and r.u1 > (0 if w is west else low) and (w is west or r.u0 > low) or k < 3) and (free or k == 3):
                    window(w, r.u, k, deep=0, close=k < 2)
        fill(mesh, w, B, -.2, WHK_CORNER)
        fill(mesh, w, B, WHK_CORNER, WHK_TOP, u0=low)
    fill(mesh, step, B, WHK_CORNER - .5, WHK_TOP)
    for u in (3.2, 9.0, 14.8, 20.6, 26.4, 31.2):
        if u < step.L - 1:
            window(step, u, 3, deep=0, close=False)
    fill(mesh, step, B, WHK_CORNER - .5, WHK_CORNER - .4)
    flat_roof(t, main, WHK_TOP - .7, WHK_TOP, B, S)
    flat_roof(t, corner, WHK_CORNER - .6, WHK_CORNER, B, S)
    for q, y in ((main, WHK_TOP), (corner, WHK_CORNER)):
        K.sweep(t.far, q, [(0, 0), (.05, 0), (.05, .12), (0, .12)], S, y - .12, closed=True, ends=False)
    # the copper plant room and a brick shaft behind the front (their plan is an estimate)
    c = lerp(front.at(24.0, -13.5), front.at(24.0, -13.5), 0)
    plant(t, c, front.eu, 4.5, 3.5, WHK_TOP - .7, 20.8, "bay_whk_copper", "bay_whk_copper")
    q = K.Wall(front.at(19.5, -10.0), front.at(28.5, -10.0))
    q.rect(t.far, "kit_dark", 1.2, 4.0, 17.2, 19.4, .02)
    for i in range(9):
        q.box(t.far, "bay_whk_copper", 1.2, 4.0, 17.25 + .24 * i, 17.38 + .24 * i, .02, .08, "fb")
    plant(t, front.at(16.5, -13.0), front.eu, 1.5, 1.6, WHK_TOP - .7, 19.6, B, S)
    ctx.record([raw[0], rs, rn, raw[3]], 0.0, WHK_TOP)
    ctx.record([rs, raw[1], raw[2], rn], 0.0, WHK_CORNER)
    return 20.8


# ---- BU Academy, 1 University Road -----------------------------------------------------------------------

ACAD_TOP = 12.0
ACAD_PIER, ACAD_END = 1.6, 2.2


def academy(mesh, b, ctx, rng, vols):
    """Two storeys of dark steel windows between fluted concrete piers, ribbed panels between them, a
    frieze of scallop shells and sea life under a plain top course."""
    t = Site(mesh, b, ctx, vols)
    C = "bay_acad_concrete"
    ring = t.outer()
    for i, w in enumerate(t.walls(ring)):
        n = w.n
        if w.L < 8:
            fill(mesh, w, C, -.2, ACAD_TOP)
            frieze(t, w, [], False)
            continue
        nb = max(1, round((w.L - 2 * ACAD_END + ACAD_PIER) / (6.35 + ACAD_PIER)))
        bay = (w.L - 2 * ACAD_END - (nb - 1) * ACAD_PIER) / nb
        # the University Road wall, the lawn's two and nothing else have been seen or can be seen near by
        fine = n[1] < -.5 and w.L < 30 or n[0] > .5 and w.L > 30 or n[0] < -.5 and w.L > 33
        door = n[1] < -.5 and w.L < 30
        starts = [ACAD_END + k * (bay + ACAD_PIER) for k in range(nb)]
        hs = [K.Rect(u, u + bay, 0 if door and k == 0 else .5, 9.0) for k, u in enumerate(starts)]
        fill(mesh, w, C, -.2, ACAD_TOP, hs)
        for k, h in enumerate(hs):
            acad_bay(t, w, h, fine, door and k == 0)
        piers = [(0, starts[0], True)] + [(u + bay, u + bay + ACAD_PIER, False) for u in starts[:-1]] + [(starts[-1] + bay, w.L, True)]
        for a, z, end in piers:
            if fine:
                flutes(t.far, w, a + (.0 if end and a == 0 else .06), z - (.0 if end and a > 0 else .06), 1.3, 9.2, 7 if end else 5)
            w.box(t.far, "bay_acad_shade_concrete", a, z, 1.2, 1.3, 0, .07, "ft")
        frieze(t, w, [(a + z) / 2 if not end else (.95 if a == 0 else w.L - .95) for a, z, end in piers], fine)
    flat_roof(t, ring, ACAD_TOP - .5, ACAD_TOP, C, "bay_acad_shade_concrete", "roof_light")
    c = G.ring_centroid(ring)
    for p, hu, hv in (((-192.0, 118.0), 3.2, 2.0), ((-214.0, 150.0), 4.0, 2.2)):
        plant(t, p, t.walls(ring)[7].eu, hu, hv, ACAD_TOP - .5, ACAD_TOP + 1.3)
    whole(t, t.ring, ACAD_TOP)
    return ACAD_TOP


def acad_bay(t, w, h, fine, door):
    """One bay: the lower window, the ribbed panel, the upper window with louvres in its top quarter."""
    F, C, d = "bay_acad_frame", "bay_acad_concrete", .32
    back(t.mesh, w, h, d, C, None)
    g = w.out(-d)
    lo, hi = K.Rect(h.u0, h.u1, h.y0, 4.1), K.Rect(h.u0, h.u1, 5.9, 9.0)
    g.rect(t.mesh, GLASS, h.u0, h.u1, lo.y0, 4.1)
    g.rect(t.mesh, GLASS, h.u0, h.u1, 5.9, 8.2)
    g.rect(t.mesh, F, h.u0, h.u1, 8.2, 9.0)
    w.box(t.mesh, C, h.u0, h.u1, 4.1, 5.9, -d, -.1, "ftb")
    six = [h.u0 + (h.u1 - h.u0) * k / 6 for k in range(1, 6)]
    if door:
        # the way in: a gridded glass screen with a pair of doors in it (which leaf opens is not known)
        bars(t.far, g, lo, F, six, [2.45, 3.3], bw=.08)
        g.box(t.far, F, h.u0, h.u1, 0, .12, 0, .06, "ft")
        K.door_bank(t.m, g, (six[1] + six[3]) / 2, "2", 0, .98, 2.35, transom=0, style="entrance", mat=F, handle="pull", effort=1)
        light(t, w, lo, -d, 0, "lit_soft", 0)
        w.box(t.far, F, h.u0 + .1, h.u1 - .1, 2.41, 2.5, -d, .0, "ftb")
    else:
        g.rect(t.far, "bay_acad_board", h.u0, h.u1, lo.y0, 1.1, .02)
        bars(t.far, g, lo, F, six, [1.1, 1.95], bw=.09)
        light(t, w, K.Rect(h.u0, h.u1, 1.1, 4.1), -d, 0)
    bars(t.far, g, hi, F, six, [6.7, 8.2], bw=.09)
    light(t, w, K.Rect(h.u0, h.u1, 5.9, 8.2), -d, 1)
    if not fine:
        return
    for k in range(6):                                                       # louvre blades over a dark back
        a, z = h.u0 + (h.u1 - h.u0) * k / 6 + .05, h.u0 + (h.u1 - h.u0) * (k + 1) / 6 - .05
        for j in range(4):
            y = 8.3 + .16 * j
            g.face(t.m, "bay_acad_board", [(a, y, .06), (z, y, .06), (z, y + .09, .01), (a, y + .09, .01)])
    s = w.out(-.1)                                                           # ribs in a plain border
    K.frame(t.far, s, C, K.Rect(h.u0, h.u1, 4.1, 5.9), K.Rect(h.u0 + .22, h.u1 - .22, 4.42, 5.62), .06, 0, "")
    n = int((h.u1 - h.u0 - .5) / .27)
    p = (h.u1 - h.u0 - .5) / n
    for k in range(n):
        u = h.u0 + .25 + p * (k + .5)
        s.plan(t.far, C, [(u - .1, 0), (u - .04, .07), (u + .04, .07), (u + .1, 0)], 4.42, 5.62, False, False)


def flutes(m, w, u0, u1, y0, y1, n):
    """Shallow hollows between flat fillets, standing on the pier's face."""
    p, pts = (u1 - u0) / n, [(u0, 0)]
    for k in range(n):
        a = u0 + p * k
        pts += [(a, .09), (a + p * .16, .09), (a + p * .34, .025), (a + p * .66, .025), (a + p * .84, .09), (a + p, .09)]
    w.plan(m, "bay_acad_concrete", pts + [(u1, 0)], y0, y1, False, False)


def frieze(t, w, shells, fine):
    """Square panels 9.3 to 10.7 m up: a shell over every pier, plants, fish and waves between them, by turns."""
    C, D = "bay_acad_concrete", "bay_acad_shade_concrete"
    Y0, Y1 = 9.3, 10.7
    for y in (Y0 - .05, Y1):
        w.rect(t.far, D, 0, w.L, y, y + .05, .01)
    K.joints(t.m, w, [1.8 * k for k in range(1, int(w.L / 1.8))], (), 0, w.L, 10.75, ACAD_TOP, D, .025)
    if not fine:
        return
    half = .72
    for u in shells:
        shell(t.far, w, u, Y0 + .16, 1.0)
    edges = [0] + [x for u in shells for x in (u - half, u + half)] + [w.L]
    kinds, i = ("weed", "fish", "wave", "coil"), 0
    for a, z in list(zip(edges, edges[1:]))[::2]:
        n = round((z - a) / 1.35)
        for k in range(n):
            u0, u1 = a + (z - a) * k / n, a + (z - a) * (k + 1) / n
            sea(t, w, u0 + .06, u1 - .06, Y0 + .08, Y1 - .08, kinds[i % 4])
            i += 1


def shell(m, w, u, y, r):
    """A scallop: a fan of folded ribs over a small hinge."""
    C, D, n = "bay_acad_concrete", "bay_acad_shade_concrete", 9
    P = lambda a, s, o: (u + math.cos(a) * s * .82, y + .05 + math.sin(a) * s, o)
    for k in range(n):
        a0, a1 = math.pi * (.04 + .92 * k / n), math.pi * (.04 + .92 * (k + 1) / n)
        am = (a0 + a1) / 2
        w.face(m, C, [(u, y, .03), P(a0, r, .02), P(am, r * 1.08, .1)])
        w.face(m, D, [(u, y, .03), P(am, r * 1.08, .1), P(a1, r, .02)])
    w.slab(m, C, [(u - .3, y - .06), (u + .3, y - .06), (u + .16, y + .14), (u - .16, y + .14)], 0, .08)


def sea(t, w, u0, u1, y0, y1, kind):
    """One panel of sea life in low relief, pale on its sunk ground: weed, fish, waves or a coiled shell,
    our own drawing and not the building's (how far the real ones differ from panel to panel is not known)."""
    C, m = "bay_acad_concrete", t.far
    W, H = u1 - u0, y1 - y0
    X = lambda x, y: (u0 + W * x, y0 + H * y)
    w.rect(m, "bay_acad_shade_concrete", u0, u1, y0, y1, .008)

    def leaf(x, y, dx, dy, b):
        """A pointed leaf from (x, y), all in shares of the panel, b wide, folded along its middle."""
        n = math.hypot(dx, dy)
        px, py = -dy / n * b, dx / n * b
        a, tip, mid = X(x, y), X(x + dx, y + dy), X(x + dx * .4, y + dy * .4)
        p, q = X(x + dx * .4 + px, y + dy * .4 + py), X(x + dx * .4 - px, y + dy * .4 - py)
        w.face(m, C, [(*a, .02), (*q, .02), (*tip, .02), (*mid, .07)])
        w.face(m, C, [(*a, .02), (*mid, .07), (*tip, .02), (*p, .02)])

    def fish(x, y, s, way):
        for part in (((-.5, 0), (-.25, -.24), (.15, -.26), (.5, 0), (.15, .26), (-.25, .24)), ((-.42, 0), (-.8, .28), (-.68, 0), (-.8, -.28))):
            w.slab(m, C, K._ccw([X(x + way * a * s, y + c * s) for a, c in part]), 0, .06)

    if kind == "weed":
        for x, dx, h in ((.14, .02, .62), (.34, -.06, .9), (.54, .06, .78), (.72, .0, .94), (.88, .02, .55)):
            leaf(x, .02, dx, h, .085)
    elif kind == "fish":
        fish(.55, .68, .56, 1)
        fish(.42, .28, .5, -1)
    elif kind == "wave":
        for y in (.1, .4, .7):
            for k in range(3):                                               # a crest that leans over, three to a row
                a, b = k / 3, (k + 1) / 3
                w.slab(m, C, [X(a + .01, y), X(b - .01, y), X(b - .01, y + .06), X(b - .1, y + .22), X(a + .12, y + .08)], 0, .055)
    else:
        cx, cy = X(.5, .48)
        q = lambda a, s: (cx + math.cos(a) * s * (1 - a / 15), cy + math.sin(a) * s * (1 - a / 15))
        for k in range(17):
            a0, a1 = math.pi * .25 * k, math.pi * .25 * (k + 1)
            w.face(m, C, [(*q(a0, .56), .02), (*q(a1, .56), .02), (*q(a1, .36), .08), (*q(a0, .36), .08)])


# ---- School of Social Work, 264 and 270 Bay State Road ---------------------------------------------------

SSW_TOP = 17.7
SSW_LEVELS = (5.8, 8.6, 11.5, 14.4)                                          # floors 2 to 5
SSW_ROWS = ((2.45, 4.75), (6.45, 8.2), (9.3, 11.0), (12.2, 13.85), (15.0, 16.4))


def ssw_plan(t):
    """The outline of either house: the map's, with its north front and its court wall drawn as the photograph
    shows them. Local axes: x from the court corner along the street front, y south along the court.
    -> [(points, kind)] going round with the outside on the right for 264; 270 is its mirror image."""
    a = (180.0, 103.8) if t.b.ref == SSW_264 else (173.8, 104.3)
    z = (177.6, 73.8) if t.b.ref == SSW_264 else (170.5, 74.3)
    a, z = (min(t.ring, key=lambda p: G.dist(p, q)) for q in (a, z))
    L = G.dist(a, z)
    ey = ((z[0] - a[0]) / L, (z[1] - a[1]) / L)
    ex = (-ey[1], ey[0]) if t.b.ref == SSW_264 else (ey[1], -ey[0])
    X = lambda x, y: (a[0] + ex[0] * x + ey[0] * y, a[1] + ex[1] * x + ey[1] * y)
    return X, L


def social_work(mesh, b, ctx, rng, vols):
    """Buff brick on a pale stone base: a round bay at the court's corner, shallow three-sided bays, stone
    window cases, a deep cornice, green iron fire escapes, and the door inside the court."""
    t = Site(mesh, b, ctx, vols)
    east = b.ref == SSW_264
    X, D = ssw_plan(t)
    cx, cy, R, wall, side = 2.5, 2.5, 2.5, 1.0, .7
    width = 14.05
    # the round bay as facets, a wide one for each window
    a0, a1 = math.asin((wall - cy) / R), -math.pi - math.asin(0) - math.acos((cx - side) / R) + math.pi / 2
    a1 = -math.pi - math.acos((cx - side) / R)
    parts = [.5, 1.3, .75, 1.35, .75, 1.35, .75, 1.3, .5]
    arc, s, tot = [], 0.0, sum(parts)
    for p in [0] + parts:
        s += p
        an = a0 + (a1 - a0) * s / tot
        arc.append((cx + math.cos(an) * R, cy + math.sin(an) * R))
    local = [((width, .9), "bay"), ((width - .75, 0), "bay"), ((width - 2.65, 0), "bay"), ((width - 3.5, wall), "front")]
    local += [(p, "round%d" % (k % 2)) for k, p in enumerate(arc[:-1])]
    local += [(arc[-1], "court"), ((side, 6.4), "bay"), ((0, 7.1), "bay"), ((0, 9.4), "bay"), ((side, 10.1), "court2"), ((side, D), "end")]
    pts = [X(*p) for p, _ in local]
    kinds = [k for _, k in local]
    # the rest of the map's outline: from the court's south end round the back to the street corner
    ring = t.ring
    start = min(range(len(ring)), key=lambda i: G.dist(ring[i], X(0, D)))
    corner = min(range(len(ring)), key=lambda i: G.dist(ring[i], X(width, 0)))
    if east:                                                                 # both run counter-clockwise on the map
        rest, i = [], (start + 1) % len(ring)
        while i != corner:
            rest.append(ring[i])
            i = (i + 1) % len(ring)
        plan = pts + rest
        kinds += ["side"] * len(rest)
    else:
        rest, i = [], (corner + 1) % len(ring)
        while i != start:
            rest.append(ring[i])
            i = (i + 1) % len(ring)
        # mirrored: go backwards, each wall keeps the kind of the point it now ends at
        plan = pts[::-1] + rest
        kinds = [kinds[len(pts) - 2 - i] for i in range(len(pts) - 1)] + ["side"] * len(rest) + ["end"]
    # the wall the two houses share stays undrawn
    n = len(plan)
    other = SSW_270 if east else SSW_264
    shared = []
    for i in range(n):
        p, q = plan[i], plan[(i + 1) % n]
        nr = G.right_normal(p, q)
        mid = lerp(p, q, .5)
        shared.append(kinds[i] == "side" and ctx.footprint_at((mid[0] + nr[0] * .8, mid[1] + nr[1] * .8), {b.ref}) == other)
    face = G.offset_ring_var(plan, [0.0 if sh else G.WALL_OUT for sh in shared])
    walls = [K.Wall(face[i], face[(i + 1) % n]) for i in range(n)]
    for w, kind, sh in zip(walls, kinds, shared):
        if not sh and w.L > .05:
            ssw_wall(t, w, kind, east)
    # string, sill course and cornice, round all that can be seen
    runs, cur = [], []
    first = next((i for i in range(n) if shared[i]), 0)
    for j in range(1, n + 1):
        i = (first + j) % n
        if shared[i]:
            if cur:
                runs.append(cur)
            cur = []
        else:
            cur = cur or [face[i]]
            cur.append(face[(i + 1) % n])
    if cur:
        runs.append(cur)
    S = "bay_ssw_stone"
    for line in runs:
        K.sweep(t.far, line, [(0, 0), (.06, 0), (.06, .4), (.16, .46), (.16, .6), (0, .66)], S, 5.2, ends=False)
        K.sweep(t.far, line, [(0, 0), (.07, 0), (.07, .1), (0, .12)], S, 14.85, ends=False)
        K.sweep(t.far, line, [(0, 0), (.08, 0), (.08, .2), (0, .3)], S, 1.45, ends=False)
        K.sweep(mesh, line, [(0, 0), (.1, .06), (.12, .32), (.72, .36), (.76, .62), (.84, .82), (0, .82)], "bay_ssw_cornice", 16.9, ends=True)
    for w, kind, sh in zip(walls, kinds, shared):
        if not sh and w.L > 1 and kind != "side":
            K.modillions(t.far, w, 17.26, "bay_ssw_cornice", .62, .24, .52, .2, out=.12, effort=0)
    top = SSW_TOP
    ins = G.offset_ring_var(face, [-.3 if not sh else 0.0 for sh in shared])
    mesh.flat("bay_ssw_cornice", [face, ins[::-1]] if all(math.dist(p, q) > .01 for p, q in zip(face, ins)) else [face], top, True)
    mesh.flat("roof_gravel", [ins], top + .02, True)
    c = G.ring_centroid(plan)
    plant(t, X(8.5, 24.0), (walls[0].eu if east else walls[0].eu), 1.6, 2.2, top, top + 2.2, "bay_ssw_brick", "roof_gravel")
    ctx.record(plan, 0.0, top)
    G.named_west_occluder(ctx)
    ends = lambda k: [w for w, q in zip(walls, kinds) if q == k]
    front, court = ends("front")[0], max(ends("court2"), key=lambda w: w.L)
    # `u` from the wall's north or court end, whichever way round this house stands
    escape(t, front, .35, front.L - .35, False, False)
    fl = (lambda u: u) if east else (lambda u: court.L - u)
    lo, hi = sorted((fl(1.0), fl(13.0)))
    escape(t, court, lo, hi, True, not east)
    porch(t, court, fl(21.8 - 10.1), 1 if east else -1)
    return top + 2.2


def ssw_wall(t, w, kind, east):
    """One wall: basement and first storey in stone, buff brick above, a row of windows a storey."""
    mesh, far, B, C, S, F = t.mesh, t.far, "bay_ssw_brick", "bay_ssw_courses", "bay_ssw_stone", "bay_ssw_sash"
    seen = kind != "side"
    fill(mesh, w, S, -.2, 1.7)
    fill(mesh, w, C, 1.7, 5.3)
    fill(mesh, w, B, 5.3, SSW_TOP)
    if kind == "round0" or w.L < .85:
        return
    if kind == "round1":
        us, wd = [w.L / 2], 1.12
    elif kind == "bay":
        us, wd = [w.L / 2] if w.L < 2.0 else [w.L / 2], .8 if w.L < 1.5 else 1.05
        wd = min(wd, w.L - .4)
    elif kind == "court":
        us, wd = ([w.L / 2], .9) if w.L > 1.4 else ([], 0)
    elif kind == "front":
        us, wd = [w.L * .27, w.L * .73], 1.0
    elif kind == "court2":
        k = int(w.L / 2.0)
        us, wd = [w.L * (i + .5) / k for i in range(k)], .95
    else:
        k = int(w.L / 2.9)
        us, wd = [w.L * (i + .5) / k for i in range(k)], 1.0
    door = (11.7 if east else w.L - 11.7) if kind == "court2" else None      # the porch's place
    for u in us:
        a, z = u - wd / 2, u + wd / 2
        blocked = door is not None and abs(u - door) < 1.5
        if not blocked:
            r = K.Rect(a, z, .45, 1.3)
            w.rect(mesh, GLASS, a, z, r.y0, r.y1, .02)
            K.frame(far, w, F, K.Rect(a - .06, z + .06, r.y0 - .06, r.y1 + .06), r, .06, 0, "i")
            w.box(far, S, a - .1, z + .1, r.y0 - .14, r.y0 - .06, 0, .1, "flrt")
            K.window_bars(t.m, w, r, "kit_iron", effort=0)
        for k, (y0, y1) in enumerate(SSW_ROWS):
            if k == 0 and blocked:
                continue
            r = K.Rect(a, z, y0, y1)
            w.rect(mesh, GLASS, a, z, y0, y1, .02)
            light(t, w, r, .02, k)
            if not seen:
                w.box(far, S, a - .08, z + .08, y0 - .14, y0, 0, .07, "fb")
                w.box(far, S, a - .08, z + .08, y1, y1 + .2, 0, .05, "fb")
                if k < 2:
                    K.frame(far, w, F, K.Rect(a - .07, z + .07, y0, y1), K.Rect(a, z, y0, y1), .06, 0, "i")
                if k < 3:
                    K.hung(t.m, w.out(.02), K.opening(a, z, y0, y1), F, (1, 1), effort=0)
                continue
            q = K.opening(a, z, y0, y1)
            K.hung(t.m, w.out(.02), q, F, (1, 1), effort=2 if k == 0 else 1)
            if k == 0:
                w.box(t.m, F, a, z, y1 - .55, y1 - .47, .02, .08, "fb")
                w.slab(far, S, [(a, y1), (z, y1), (z + .22, y1 + .42), (a - .22, y1 + .42)], 0, .05, False)
                w.box(far, S, a - .06, z + .06, y0 - .15, y0, 0, .08, "fb")
                for i in range(1, 5):                                        # the joints of its flat arch
                    f = i / 5
                    p, h = a + (z - a) * f, a - .22 + (z - a + .44) * f
                    w.face(t.m, "kit_mortar", [(p - .01, y1, .055), (p + .01, y1, .055), (h + .01, y1 + .42, .055), (h - .01, y1 + .42, .055)])
                continue
            c = .17 if k > 1 else .2                                         # a stone case round each window
            K.frame(far, w, S, K.Rect(a - c, z + c, y0 - c, y1 + c), r, .09, 0, "io" if k == 1 else "i")
            w.box(far, S, a - c - .06, z + c + .06, y0 - c - .1, y0 - c, 0, .13, "fb")
            if k == 1:                                                       # the first floor's hoods on brackets
                w.box(far, S, a - c - .14, z + c + .14, y1 + c + .12, y1 + c + .28, 0, .26, "flrb")
                for x in (a - c + .07, z + c - .07):
                    w.box(t.m, S, x - .07, x + .07, y1 + c - .14, y1 + c + .12, .0, .2, "flrb")


def escape(t, w, u0, u1, posts, flip):
    """A green iron fire escape: a gallery at every floor above the first, stairs between them by turns."""
    I, d = "bay_escape_iron_paint", 1.05
    mesh, far, m = t.mesh, t.far, t.m
    L = u1 - u0
    # the stairs stand within 4.2 m; the posts of the long one at both ends of them
    s0, s1 = (u0 + .3, u1 - .3) if not posts else ((u0 + 2.4, u0 + 6.4) if not flip else (u1 - 6.4, u1 - 2.4))
    ends = (s0, s1)
    for k, y in enumerate(SSW_LEVELS):
        yy = y + .25
        short = not posts and k % 2 == 0
        a, z = (u0, u1) if posts else (u0, u0 + L * .62) if short else (u1 - L * .62, u1)
        w.box(far, I, a, z, yy - .08, yy, d - .08, d, "fkb")
        w.box(far, I, a, z, yy - .08, yy, .0, .06, "fb")
        w.box(far, I, a, z, yy - .03, yy - .02, .06, d - .08, "tb")          # the grating, as a thin sheet
        for h in (.5, 1.0):
            w.box(far, I, a, z, yy + h - .025, yy + h + .025, d - .05, d, "fk")
        n = max(2, round((z - a) / 1.3))
        for i in range(n + 1):
            u = a + (z - a) * i / n
            u = min(max(u, a + .02), z - .02)
            w.box(far, I, u - .02, u + .02, yy, yy + 1.0, d - .05, d, "fklr")
            K.tube(far, w, [(u, yy - .75, .02), (u, yy - .06, d - .1)], K.flat_section(.05, .05), I, caps=False)
        for i in range(int((z - a) / .16)):                                 # pickets, from close by
            u = a + .08 + .16 * i
            w.box(m, I, u - .008, u + .008, yy, yy + .98, d - .03, d - .014, "fk")
        for u in (a, z):
            w.box(far, I, u - .02, u + .02, yy + .97, yy + 1.02, 0, d, "lrt")
    # stairs, from each gallery down to the one below and to the ground
    ys = [.0] + [y + .25 for y in SSW_LEVELS]
    for k in range(4):
        lo, hi = ys[k], ys[k + 1]
        up = (k % 2 == 0) != flip
        p, q = (s0 + .5, s1 - .7) if up else (s1 - .5, s0 + .7)
        if not posts:
            p, q = (s0 + .3, s1 - 1.0) if k % 2 else (s1 - .3, s0 + 1.0)
        for o in (d + .06, d + .66) if posts else (.3, .82):
            tier = mesh if k == 0 or o > .6 else far                         # (the treads, drawn close by only, hang on it)
            K.tube(tier, w, [(p, lo, o), (q, hi, o)], K.flat_section(.04, .2), I, caps=False)
            K.tube(far, w, [(p, lo + .9, o), (q, hi + .9, o)], K.flat_section(.035, .035), I, caps=False)
        n = max(6, round((hi - lo) / .23))
        o0, o1 = (d + .08, d + .64) if posts else (.32, .8)
        for i in range(1, n):
            f = i / n
            u, y = p + (q - p) * f, lo + (hi - lo) * f
            w.box(m, I, u - .11, u + .11, y - .02, y, o0, o1, "ftbk")
    if posts:
        for u in ends:
            w.box(mesh, I, u - .07, u + .07, -.2, ys[-1] + 1.05, d + .7, d + .84, "flrk")
            for y in ys[1:]:
                w.box(far, I, u - .05, u + .05, y - .16, y - .04, d - .05, d + .8, "lrb")
        for y in ys[1:]:                                                     # the landing that joins stair and gallery
            w.box(far, I, ends[0], ends[1], y - .1, y, d + .7, d + .8, "fkb")
            for a, z in ((ends[0], ends[0] + .75), (ends[1] - .75, ends[1])):
                w.box(far, I, a, z, y - .03, y - .02, d, d + .7, "tb")
            w.box(far, I, ends[0], ends[1], y + .96, y + 1.01, d + .74, d + .79, "fk")


def porch(t, w, u, way):
    """The main door in the court: a stone porch of two columns, up a few steps (its place is +-4 m)."""
    S, mesh = "bay_ssw_stone", t.mesh
    y, hw, d = .72, 1.45, 1.25
    w.box(mesh, S, u - hw, u + hw, -.2, y, 0, d, "flrt")
    K.steps(mesh, w.out(d), u - .95, u + .95, .54, 3, "blk_granite", .3, landing=.3, effort=1)
    for s in (-1, 1):
        K.column(mesh, w, (u + s * (hw - .28), d - .28), y, 4.15, .2, S, sides=10, effort=0)
        w.box(t.far, S, u + s * (hw - .28) - .2, u + s * (hw - .28) + .2, y, 4.15, 0, .16, "flr")
    w.box(mesh, S, u - hw - .05, u + hw + .05, 4.15, 4.75, 0, d + .05, "flrb")
    w.box(mesh, S, u - hw - .2, u + hw + .2, 4.75, 4.98, 0, d + .2, "flrtb")
    w.rect(mesh, GLASS, u - .95, u + .95, y, 3.75, .02)
    K.door(t.m, w.out(.02), u, y, .82, 2.15, 2, "entrance", "bay_ssw_sash", "bay_ssw_sash", transom=.6, handle="pull", closed_by=True, far=t.far)
    K.frame(t.far, w, S, K.Rect(u - 1.05, u + 1.05, y, 4.1), K.Rect(u - .9, u + .9, y, 3.62), .1, 0, "i")
    K.lantern(t.m, w, u - 1.0, 2.7, "kit_black", o=.18)
    K.glow(t.ctx, w, K.Rect(u - .8, u + .8, y + 2.25, 3.55), .05, "lit_warm", 15.8, 24.5)


# ---- Leventhal Center, 233 Bay State Road ---------------------------------------------------------------

LEV_LOW, LEV_BAND, LEV_TOP = 4.6, 11.5, 15.2


def leventhal(mesh, b, ctx, rng, vols):
    """The 1953 stone building with its prow, as it stands since 2014: grey rubble, a great blank panel of
    limestone, four wide windows over it, a slot window, a glass ground storey under a red canopy; on the
    river side a stair tower of channel glass and a long glass room; on the prow a terrace with a timber drum."""
    t = Site(mesh, b, ctx, vols, "venue")
    ring = t.ring
    n = len(ring)
    iS = max((i for i in range(n) if G.right_normal(ring[i], ring[(i + 1) % n])[1] < -.6), key=lambda i: G.dist(ring[i], ring[(i + 1) % n]))
    party = (iS + 1) % n
    face = G.offset_ring_var(ring, [-G.SHARED_INSET if i == party else G.WALL_OUT for i in range(n)])
    at = lambda i: face[i % n]
    st = K.Wall(at(iS), at(iS + 1))                                          # the street wall, u = 0 at the prow
    prow = [at(iS + 5 + i) for i in range(n - 4)]                            # from the river wall round to the street corner
    river = K.Wall(at(iS + 4), at(iS + 5))                                   # the river wall, u = 0 at the stair tower
    prow = [K.Wall(p, q) for p, q in zip(prow, prow[1:])]
    # the limestone stands a little proud of all that: its own ring, so that its slabs meet at the corners
    lime = G.offset_ring_var(ring, [-G.SHARED_INSET if i == party else G.WALL_OUT + .1 for i in range(n)])
    lime = [lime[(iS + 4 + i) % n] for i in range(n - 3)]                    # from the stair tower round to the street corner
    stub_n, stub_w = K.Wall(at(iS + 2), at(iS + 3)), K.Wall(at(iS + 3), at(iS + 4))
    R, LP, SL, DF = "bay_rubble", "bay_lime_panels", "bay_slate_pier", "bay_dark_frame"
    s = lambda f: f * st.L
    deep = .18

    # -- the street wall --
    strip = [(.04, .08), (.15, .34), (.385, .495)]
    low = [K.Rect(s(a), s(z), 1.75, 4.55) for a, z in strip]
    hall, door = K.Rect(s(.535), s(.71), 0, 4.55), K.Rect(s(.71), s(.85), 0, 4.0)
    upper = [K.Rect(s(a), s(z), 11.75, 13.5) for a, z in ((.24, .34), (.40, .50), (.54, .64), (.69, .79))]
    slot = K.Rect(s(.933), s(.953), 2.2, 13.4)
    fill(mesh, st, R, -.2, 1.7, [], 0, s(.52))
    fill(mesh, st, SL, 1.7, LEV_LOW, low, 0, s(.52))
    st.rect(mesh, SL, s(.519), s(.536), -.2, LEV_LOW)
    fill(mesh, st, SL, 4.0, LEV_LOW, [hall], s(.535), s(.85))
    st.rect(mesh, SL, s(.535), s(.71), 4.55, LEV_LOW)
    fill(mesh, st, R, -.2, LEV_LOW, [slot], s(.85), st.L)
    st.box(t.far, "bay_lime_trim", 0, s(.52), 1.62, 1.75, 0, .09, "ft")
    fill(mesh, st, R, LEV_LOW, LEV_TOP, [slot], s(.905), st.L)
    fill(mesh, st, R, LEV_BAND, LEV_TOP, upper, s(.07), s(.905))
    lip = K.Wall(lime[-1], st.at(s(.905), .1))
    lip.rect(mesh, LP, 0, lip.L, LEV_LOW, LEV_BAND)
    st.box(mesh, LP, 0, s(.905), LEV_LOW, LEV_BAND, 0, .1, "rtb")
    for r in low:
        back(mesh, st, r, deep, SL)
        k = max(1, round((r.u1 - r.u0) / 1.45))
        bars(t.far, st.out(-deep), r, DF, [r.u0 + (r.u1 - r.u0) * j / k for j in range(1, k)], [3.95], bw=.07)
        st.rect(t.far, "bay_head_strip_glass", r.u0 + .07, r.u1 - .07, 4.0, 4.48, -deep + .01)
        light(t, st, K.Rect(r.u0, r.u1, r.y0, 3.95), -deep, 0, "lit_warm", 0)
    # the tall panes before the red room: its walls show in the two panes next to the doors
    back(mesh, st, hall, .5, DF, None)
    i = st.out(-.5)
    for j in range(4):
        a, z = hall.u0 + hall.w * j / 4, hall.u0 + hall.w * (j + 1) / 4
        red = j > 1
        i.rect(mesh, "bay_red_paint" if red else GLASS, a, z, 0, hall.y1)
        if not red:
            light(t, st, K.Rect(a, z, .35, 4.0), -.5, 0, "lit_warm", 0)
    st.box(mesh, SL, hall.u0, hall.u1, 0, .3, -.5, 0, "ft")
    st.box(mesh, "bay_red_paint", hall.u0, hall.u1, 4.05, 4.5, -.5, -.12, "fb")
    bars(t.far, st.out(-.1), K.Rect(hall.u0, hall.u1, .3, hall.y1), DF, [hall.u0 + hall.w * j / 4 for j in (1, 2, 3)], [4.0], bw=.09, d=.1)
    # the doors, set back beside a stretch of rubble
    dd = 1.7
    back(mesh, st, door, dd, SL, None)
    e = st.out(-dd)
    split = door.u0 + 2.75
    e.rect(mesh, GLASS, door.u0, split, 0, door.y1)
    e.rect(mesh, R, split, door.u1, 0, door.y1)
    bars(t.far, e, K.Rect(door.u0, split, 0, door.y1), DF, [door.u0 + .75], [2.5], bw=.1, d=.08)
    q = K.door_bank(t.m, e, door.u0 + 1.75, "2", 0, .92, 2.4, transom=0, style="entrance", mat=DF, handle="pull", effort=2)
    G._lit_quad(ctx, e.a, e.b, e.n, .02, (door.u0 + .1) / e.L, (split - .1) / e.L, .1, door.y1 - .1, "lit_warm", [(15.6, 24.6)])
    K.louvre(t.m, st, K.Rect(s(.875), s(.875) + .34, 1.0, 1.24), "kit_steel", effort=0)
    # canopy: red glass edge, dark red underside, one slate pier. The real footway is about twice as wide as the
    # game's, whose kerb runs 1.9 m from this wall: canopy and pier are pulled back so that the pier stands on it
    c0, c1, cd, cy0, cy1 = s(.705), s(.97), 2.5, 3.75, 4.4
    st.box(mesh, "bay_canopy_fascia", c0, c1, cy0, cy1, 0, cd, "flr")
    st.box(mesh, "bay_canopy_void", c0, c1, cy0, cy1, 0, cd, "b")
    st.box(mesh, "bay_white_roof", c0, c1, cy0, cy1, 0, cd, "t")
    st.box(mesh, "bay_canopy_void", door.u0, door.u1, door.y1 - .01, door.y1, -dd, 0, "b")
    g = st.out(cd)
    for k in range(1, 6):                                                    # the joints of its glass
        g.box(t.far, "bay_canopy_void", c0 + (c1 - c0) * k / 6 - .012, c0 + (c1 - c0) * k / 6 + .012, cy0, cy1, 0, .008, "f")
    for w_ in (K.Wall(st.at(c0), st.at(c0, cd), (-st.eu[0], -st.eu[1])), K.Wall(st.at(c1), st.at(c1, cd), st.eu)):
        for k in (1, 2):
            w_.box(t.far, "bay_canopy_void", w_.L * k / 3 - .012, w_.L * k / 3 + .012, cy0, cy1, 0, .008, "f")
    for k in range(4):
        for o in (.7, 1.75):
            K.downlight(t.m, st, c0 + (c1 - c0) * (k + .5) / 4, o, cy0, .09, ctx=ctx, effort=1)
    pu, PIER = c1 - 2.3, 1.65
    st.box(mesh, SL, pu, pu + 1.8, -.2, cy0, PIER - .45, PIER, "flrk")
    for y in (.55, 1.9):
        K.joints(t.m, st.out(PIER), (), [y], pu, pu + 1.8, 0, cy0, DF, .015)
    # the upper windows: one wide pane between two narrow lights; the slot
    for r in upper:
        back(mesh, st, r, .22, SL)
        bars(t.far, st.out(-.22), r, DF, [r.u0 + .5, r.u1 - .5], (), bw=.08)
        st.box(t.m, DF, r.u0 + .08, r.u0 + .46, 12.55, 12.62, -.22, -.17, "ft"), st.box(t.m, DF, r.u1 - .46, r.u1 - .08, 12.55, 12.62, -.22, -.17, "ft")
        light(t, st, r, -.22, 2, "lit_soft", 0)
    back(mesh, st, slot, .22, SL)
    bars(t.far, st.out(-.22), slot, DF, (), [2.2 + 11.2 * j / 6 for j in range(1, 6)], bw=.07)
    light(t, st, slot, -.22, 1, "lit_warm", 0)

    # -- the prow and the river wall --
    wr = river
    big = [K.Rect(.9, 4.5, 6.2, 10.0), K.Rect(5.7, 9.3, 6.2, 10.0)]
    for w, p, q in zip(prow, lime[1:], lime[2:]):
        fill(mesh, w, R, -.2, 1.7)
        w.rect(mesh, GLASS, 0, w.L, 1.7, 4.0, -.0)
        w.rect(mesh, "bay_head_strip_glass", 0, w.L, 4.0, LEV_LOW)
        w.box(t.far, "bay_lime_trim", 0, w.L, 1.62, 1.75, 0, .09, "ft")
        K.Wall(p, q).rect(mesh, LP, 0, G.dist(p, q), LEV_LOW, LEV_BAND)
        light(t, w, K.Rect(0, w.L, 1.7, 4.0), 0, 0, "lit_warm", 0)
    for k, w in enumerate(prow):
        if k % 2 == 0:
            w.box(t.far, SL if k % 4 == 0 else DF, 0, .14 if k % 4 == 0 else .07, 1.7, LEV_LOW, 0, .05, "flr")
    room_w = 16.6                                                            # the glass room's reach along the river wall
    fill(mesh, wr, R, -.2, LEV_LOW, (), min(room_w, wr.L), wr.L)
    w = K.Wall(lime[0], lime[1])
    fill(mesh, w, LP, LEV_LOW, LEV_BAND, big)
    for r in big:
        w = wr.out(.1)
        back(mesh, w, r, .25, SL)
        bars(t.far, w.out(-.25), r, DF, [r.u0 + .6], [7.0], bw=.09)
        light(t, w, r, -.25, 1, "lit_warm", 0)
    edge = [wr.at(0)] + [w.a for w in prow] + [prow[-1].b, st.at(s(.905))]
    for y in (LEV_LOW - .02, LEV_BAND - .14):
        K.sweep(t.far, edge, [(.1, 0), (.2, 0), (.2, .16), (.1, .16)], "bay_lime_trim", y, ends=True)
    grooves(t, lip, 0, lip.L)
    # -- the top storey, back from the prow --
    cut = 6.6                                                                # where the rubble gives way to the terrace
    Y, SET = 14.7, 1.8
    L0, L1 = 14.45, Y + .03                                                  # the lid over the drum runs on into the roof
    drum_c, dr = (284.3, 105.5), 1.75
    a = st.at(s(.07))
    wood0, wood1 = wr.at(cut, -SET), wr.at(13.2, -SET)
    ang0 = math.atan2(wood1[1] - drum_c[1], wood1[0] - drum_c[0])
    drum = [(drum_c[0] + math.cos(x) * dr, drum_c[1] + math.sin(x) * dr) for x in (ang0 + (math.radians(255) - ang0) * k / 9 for k in range(10))]
    east_n = wr.at(0)
    wd = K.Wall(wood0, wood1)
    wr.rect(mesh, R, 0, cut, LEV_BAND, LEV_TOP)
    K.Wall(wr.at(cut), wood0).rect(mesh, R, 0, SET, LEV_BAND, LEV_TOP)
    r = K.Rect(.8, 4.4, 11.8, 13.7)
    wr.rect(mesh, GLASS, r.u0, r.u1, r.y0, r.y1, .02)
    bars(t.far, wr, r, DF, [r.u0 + .6], [12.4], o=.02, bw=.1, d=.08)
    light(t, wr, r, .02, 2, "lit_soft", 0)
    wd.rect(mesh, GLASS, 0, wd.L, LEV_BAND, 12.6)
    wd.rect(mesh, "bay_drum_wood", 0, wd.L, 12.6, L0)
    bars(t.far, wd, K.Rect(0, wd.L, LEV_BAND, 12.6), DF, [wd.L * k / 6 for k in range(1, 6)], (), bw=.07)
    light(t, wd, K.Rect(0, wd.L, LEV_BAND, 12.6), 0, 2, "lit_soft", 0)
    drum = [wood1] + drum
    for w in K.bow(drum):
        w.rect(mesh, "bay_drum_wood", 0, w.L, LEV_BAND, L0)
    K.Wall(drum[-1], a).rect(mesh, R, 0, G.dist(drum[-1], a), LEV_BAND, LEV_TOP)
    # its thin canopy with the round end
    rim = [(drum_c[0] + math.cos(x) * 3.0, drum_c[1] + math.sin(x) * 3.0) for x in (math.radians(85 + 165 * k / 10) for k in range(11))]
    rim = [q for q in rim if G.dist(q, a) > .5]
    lid = [wr.at(cut, -SET - .6), wr.at(cut, -.5)] + rim + [lerp(a, drum_c, .5)]
    lid = lid if G.signed_area(lid) > 0 else lid[::-1]
    mesh.flat("bay_drum_wood", [lid], L0, False)
    mesh.flat("bay_white_roof", [lid], L1, True)
    # the terrace on the band, and its rail of level bars
    deck = [wr.at(cut)] + [w.a for w in prow] + [prow[-1].b, a] + drum[::-1] + [wood0]
    deck = [q for k, q in enumerate(deck) if G.dist(q, deck[k - 1]) > .02]
    mesh.flat("bay_white_roof", [deck], LEV_BAND - .02, True)
    rail = [wr.at(cut, -.15)] + [w.at(0, -.15) for w in prow] + [prow[-1].at(prow[-1].L, -.15), st.at(s(.07), -.15)]
    for p_, q_ in zip(rail, rail[1:]):
        w = K.Wall(p_, q_)
        for h in (.35, .65, .98):
            w.box(t.far, DF, 0, w.L, LEV_BAND + h - .02, LEV_BAND + h + .02, -.02, .02, "fk")
        if G.dist(p_, q_) > .5 or True:
            w.box(t.far, DF, 0, .04, LEV_BAND, LEV_BAND + 1.0, -.02, .02, "fklr")
    # roof of the top storey
    big_roof = [a, st.at(st.L), at(iS + 2)][:2] + [K.Wall(at(iS + 1), at(iS + 2)).at(G.dist(at(iS + 1), at(iS + 2)) - stub_w.L), wr.at(0), wr.at(cut), wood0] + drum
    big_roof = [q for k, q in enumerate(big_roof) if G.dist(q, big_roof[k - 1]) > .02]
    mesh.flat("bay_white_roof", [big_roof], Y, True)
    for w in t.walls(lid):                                                   # the lid's edge, but not where it runs across the roof
        if not G.point_in_ring(w.out(.05).at(w.L / 2), big_roof):
            w.rect(mesh, "bay_edge_metal", 0, w.L, L0, L1)
    side = K.Wall(at(iS + 1), at(iS + 2))
    fill(mesh, side, R, 8.0, LEV_TOP, u1=side.L - stub_w.L)
    for w in (st.part(s(.07), st.L), wr.part(0, cut)):
        K.sweep(mesh, w, [(0, 0), (.06, 0), (.06, .14), (-.35, .14)], "bay_edge_metal", LEV_TOP - .1)
        w.out(-.35)
        K.Wall(w.at(w.L, -.35), w.at(0, -.35)).rect(mesh, R, 0, w.L, Y, LEV_TOP)
    # -- the stair tower and the glass room --
    top = lev_river(t, st, wr, stub_n, stub_w, side, room_w)
    # the grey plant room, and two units
    eu = wr.eu
    plant(t, side.at(side.L - stub_w.L - 5.2, -4.4), side.eu, 4.6, 3.6, Y, 18.3, "bay_plant_alu")
    plant(t, side.at(side.L - stub_w.L - 1.6, -4.9), side.eu, 2.0, 2.4, Y, 18.3, "bay_plant_alu")
    for q in ((291.5, 101.8), (295.5, 99.4)):
        plant(t, q, st.eu, 1.7, 1.0, Y, Y + 1.7, "bay_plant_alu")
    # what stands: the prow's band, the storey over it, the room on the river
    raw = K.Wall(ring[iS], ring[(iS + 1) % n])
    stub = [ring[(iS + 4) % n], ring[(iS + 2 + 2) % n]]
    sideR = K.Wall(ring[(iS + 1) % n], ring[(iS + 2) % n])
    top_ring = [raw.at(raw.L * .07), ring[(iS + 1) % n], sideR.at(sideR.L), ring[(iS + 3) % n], ring[(iS + 4) % n],
                lerp(ring[(iS + 4) % n], ring[(iS + 5) % n], cut / wr.L), wr.at(cut, -SET - .3), wr.at(13.2, -SET - .3), drum_c]
    ctx.record(ring, 0.0, LEV_BAND)
    ctx.record(top_ring, 0.0, LEV_TOP)
    ctx.record([ring[(iS + 4) % n], ring[(iS + 3) % n], *t.room], 0.0, 5.9)
    return top


def lev_river(t, st, wr, stub_n, stub_w, side, reach):
    """The addition of 2014: from the east a stair behind channel glass, a bay of clear glass, and the long
    room whose front runs on in line with them (photographs; its depth is the map's stub)."""
    mesh, far, DF, E = t.mesh, t.far, "bay_dark_frame", "bay_edge_metal"
    split, TOP = 5.35, 16.0
    clear = stub_n.L - split
    room = K.Wall(stub_n.at(split), (lambda q: q)(stub_n.at(stub_n.L + reach)))
    end = K.Wall(room.b, wr.at(reach))
    F0, G1, B1, H1 = 1.3, 4.9, 5.9, 7.05
    # channel glass between dark floor bands, the red flights showing through
    ch = stub_n.part(0, split)
    ys = (0.35, 2.0, 6.1, 11.3, TOP - .3)
    ch.rect(mesh, "bay_slate_pier", 0, split, -.2, ys[0])
    for a, z in zip(ys, ys[1:]):
        ch.rect(mesh, "bay_channel_glass_sheet", 0, split, a, z)
        G._lit_quad(t.ctx, ch.a, ch.b, ch.n, .02, .01, .99, a + .12, z - .12, "lit_neutral", [(15.4, 30.8)])
    n = 15
    for k in range(n + 1):
        u = split * k / n
        ch.box(far, "bay_channel_rib_paint", max(0, u - .03), min(split, u + .03), ys[0], ys[-1], 0, .05, "flr")
    for y in ys[1:4]:
        stub_n.box(mesh, E, 0, split, y - .13, y + .13, 0, .1, "ftb")
    for (y0, y1), up in zip(((2.3, 3.9), (4.2, 5.8), (6.6, 8.6), (9.0, 11.0), (11.8, 13.6)), (1, 0, 1, 0, 1)):
        p, q = (.7, split - .7) if up else (split - .7, .7)
        w4 = [(p, y0, .012), (q, y1, .012), (q, y1 + .16, .012), (p, y0 + .16, .012)]
        ch.face(far, "bay_stair_paint", w4 if up else w4[::-1])
    # the clear bay beside it, over the room
    for w, u0, u1 in ((stub_n, split, stub_n.L), (stub_w, 0, stub_w.L)):
        r = K.Rect(u0, u1, B1, 15.2)
        w.rect(mesh, GLASS, u0, u1, B1, 15.2)
        bars(far, w, r, DF, [u0 + (u1 - u0) * k / 3 for k in ((1, 2) if u1 - u0 > 3 else ())], [6.1 + 2.7, 10.4, 11.3, 13.4], bw=.1, d=.07)
        for k, (a, z) in enumerate(((6.1, 10.3), (11.4, 15.1))):
            light(t, w, K.Rect(u0 + .05, u1 - .05, a, z), 0, 1 + k, "lit_warm", 0)
    # roofs: the tower's slab, a little lower over the bay
    hat = lambda w, a, z, y, o: w.box(mesh, E, a, z, y - .3, y, 0, o, "flrb")
    p0, p1, p2, p3 = side.b, stub_n.at(stub_n.L), stub_w.at(stub_w.L), side.at(side.L - stub_w.L)
    stair, bay = [p3, p0, stub_n.at(split), stub_n.at(split, -stub_w.L)], [stub_n.at(split), p1, p2, stub_n.at(split, -stub_w.L)]
    hat(stub_n, -.1, split + .05, TOP, .3)
    hat(stub_n, split, stub_n.L + .3, 15.45, .3)
    hat(stub_w, -.3, stub_w.L, 15.45, .3)
    for q, y in ((stair, TOP - .05), (bay, 15.4)):
        mesh.flat("bay_white_roof", [q if G.signed_area(q) > 0 else q[::-1]], y, True)
    stub_n.box(mesh, E, split, split + .1, 15.2, TOP, -stub_w.L, .0, "r")
    # its east side stands over the Castle's lower wall
    east = K.Wall(side.at(side.L - stub_w.L), side.b)
    east.rect(mesh, "bay_channel_glass_sheet", 0, east.L, 0, TOP - .3)
    east.box(mesh, E, 0, east.L, TOP - .3, TOP, 0, .15, "flrb")
    # the room
    t.room = [K.Wall(wr.at(0), wr.at(1)).at(reach, -.3), room.at(room.L - .3, -.3)][::-1]
    for w in (room, end):
        w.rect(mesh, "bay_lime_trim", 0, w.L, -.2, .95)
        w.rect(mesh, E, 0, w.L, .95, F0)
        w.rect(mesh, GLASS, 0, w.L, F0, G1)
        w.box(mesh, E, 0, w.L, G1, B1, 0, .06, "flrtb")
        k = max(2, round(w.L / 1.55))
        us = [w.L * j / k for j in range(k + 1)]
        for u in us:
            w.box(far, DF, max(0, u - .035), min(w.L, u + .035), F0, G1, 0, .12, "flr")
        w.box(far, DF, 0, w.L, 2.05, 2.13, 0, .07, "ft")
        w.box(far, DF, 0, w.L, 4.35, 4.43, 0, .07, "fb")
        for j in range(k):
            r = K.Rect(us[j] + .04, us[j + 1] - .04, 2.15, 4.35)
            light(t, w, r, 0, 0, "lit_warm", 0)
        # its guard: glass on the roof's edge
        for q, f in ((w, 1), (K.Wall(w.b, w.a), -1)):
            q.rect(far, "glass_rail", 0, w.L, B1, H1, 0)
        w.box(far, DF, 0, w.L, H1 - .05, H1 + .02, -.03, .04, "fktb")
        for u in us:
            w.box(far, DF, max(0, u - .025), min(w.L, u + .025), B1, H1, -.03, .03, "fk")
    for j in range(6):                                                       # low windows of the basement
        u = room.L * (j + .7) / 6.4
        room.rect(far, GLASS, u - .7, u + .7, .2, .75, .015)
        light(t, room, K.Rect(u - .7, u + .7, .2, .75), 0, 1, "lit_soft", .3)
    lid = [stub_n.at(split), room.b, end.b, wr.at(0), stub_n.at(split, -stub_w.L)]
    mesh.flat("bay_white_roof", [lid if G.signed_area(lid) > 0 else lid[::-1]], B1, True)
    return 18.3


def grooves(t, w, u0, u1):
    """The combing of the limestone panels: level on one, upright on the next (seen from close by)."""
    nu, ny = round((u1 - u0) / 1.2), 7
    a, h = (u1 - u0) / nu, (LEV_BAND - LEV_LOW) / ny
    for i in range(nu):
        for j in range(ny):
            x, y = u0 + a * i, LEV_LOW + h * j
            for k in range(1, 4):
                if (i + j) % 2:
                    w.rect(t.m, "bay_lime_groove", x + .06, x + a - .06, y + h * k / 4 - .006, y + h * k / 4 + .006, .003)
                else:
                    w.rect(t.m, "bay_lime_groove", x + a * k / 4 - .006, x + a * k / 4 + .006, y + .06, y + h - .06, .003)


# ---- the glass room beside the Castle -------------------------------------------------------------------

def pub_room(mesh, b, ctx, rng, vols):
    """No building of its own: one garden-level glass room behind the Castle with a terrace on its roof.
    Its place along the wall is an estimate; it stands against the Castle's river wall as the game draws it."""
    t = Site(mesh, b, ctx, vols, "venue")
    a, z = (330.6, 110.7), (306.0, 113.0)                                    # that wall on the map, east to west
    line = K.Wall(a, z).out(G.WALL_OUT)
    u0, u1, d, H = 8.0, 20.5, 3.6, 3.4
    front = line.part(u0, u1).out(d)
    east, west = K.Wall(line.at(u0), line.at(u0, d)), K.Wall(line.at(u1, d), line.at(u1))
    F = "bay_bronze_frame"
    for w, n in ((east, 3), (front, 8), (west, 3)):
        w.rect(mesh, "blk_granite", 0, w.L, -.2, .3 if w is not east else .12)
        w.rect(mesh, GLASS, 0, w.L, .3 if w is not east else .12, 2.85)
        w.box(mesh, "bay_dark_frame", 0, w.L, 2.85, H, 0, .06, "flrb")
        us = [w.L * k / n for k in range(n + 1)]
        for u in us:
            w.box(t.far, F, max(0, u - .05), min(w.L, u + .05), .1, 2.85, 0, .09, "flr")
        for q in (w, K.Wall(w.b, w.a)):
            q.rect(t.far, "glass_rail", 0, w.L, H, H + 1.05)
        w.box(t.far, F, 0, w.L, H + 1.03, H + 1.09, -.03, .03, "fktb")
        for p, q in zip(us, us[1:]):
            light(t, w, K.Rect(p + .05, q - .05, .35, 2.8), 0, 0, "lit_warm", 0)
    K.door(t.m, east, east.L / 6, .0, .9, 2.2, 1, "entrance", F, F, handle="pull", far=t.far)
    ring = [east.a, east.b, west.a, west.b]
    mesh.flat("roof_light", [ring if G.signed_area(ring) > 0 else ring[::-1]], H, True)
    raw = K.Wall(a, z)
    q = [raw.at(u0 + .3), raw.at(u0 + .3, d), raw.at(u1 - .3, d), raw.at(u1 - .3)]
    ctx.record(q if G.signed_area(q) > 0 else q[::-1], 0.0, H)
    ctx.record(q if G.signed_area(q) > 0 else q[::-1], 0.0, 2.8)             # (see named_west_occluder: one box alone is not written out)
    return H


KINDS = {"bay_leventhal": leventhal, "bay_pub": pub_room, "bay_academy": academy, "bay_sargent": sargent, "bay_wheelock": wheelock, "bay_social_work": social_work}
