"""Kenmore station above ground: the bus canopy on its steel lattice with the two stair pits under it,
the elevator house and the round booth on the island, the open stair, the black vent box, the planter
and the guard rail there, the stair on the Beacon Street sidewalk, and the elevator and the entrance at
the hotel. Sources, and what is not known: refs/survey/kenmore-station.md.

src/kenmore-station.js is the other half: the clear glass (drawn with the shelters' glass, one draw
call for all of it), the three openings in the ground, the lamps, and the walking lines that end here.
The curve of the glass (nf, crest, on_glass) and the pits are written there too: change both.

Everything is in local metres, E east and N north of the frame's origin; pt(E, N, y) is the glTF point.
Every stair is closed by a gate and its pit is solid: the player's floor stays at street level.
"""
import math

from . import kit as K

G = None

PLAIN = {
    "ks_steel": (169, 166, 156),         # the canopy's stainless tubes, #A9A69C
    "ks_stone": (50, 52, 55),            # black stone: bases, walls; #1E1F21 in the photos, lighter here or it shows no form
    "ks_stone_top": (82, 86, 89),        # its tops
    "ks_tread_stone": (150, 147, 140),   # the stairs' pale treads
    "ks_joint_paint": (21, 22, 23),      # joints between the black panels, #151617
    "ks_shell_metal": (50, 51, 55),      # the elevator house's black panels, as the stone
    "ks_frame_metal": (154, 152, 144),   # its frame, #9A9890
    "ks_post_paint": (217, 221, 216),    # the white posts in the glass shaft, #D9DDD8
    "ks_roof_metal": (185, 187, 184),    # #B9BBB8
    "ks_booth_steel": (163, 154, 140),   # the booth's bronze-toned steel, #A39A8C
    "ks_frost_panel": (195, 211, 208),   # its frosted panels, #C3D3D0
    "ks_window_glass_sheet": (58, 68, 72),    # its dark windows, #3A4448
    "ks_granite": (185, 183, 176),       # pale granite posts and planter, #B9B7B0
    "ks_blue_paint": (75, 85, 96),       # the Beacon Street stair's painted concrete, #4B5560
    "ks_blue_cap_paint": (88, 98, 109),
    "ks_inner_brick": (142, 70, 54),     # its brick lining, #8E4636
    "ks_landing_brick": (172, 102, 80),   # the brick landing on the lawn, near the brick of the game's sidewalks
    "ks_slab_paving": (118, 119, 117),   # the grey granite slabs between the benches
    "ks_board_green": (30, 122, 85),     # blank sign boards, #1E7A55
    "ks_board_dark": (21, 23, 26),       # a dark screen, #15171A
    "ks_board_pale": (214, 218, 214),    # a blank map panel
    "ks_bronze_metal": (59, 49, 44),     # the hotel elevator's frame, #3B312C
    "ks_tan_granite": (168, 143, 108),   # its plinth, #A88F6C
    "ks_dome_metal": (110, 117, 118),    # its roof, #6E7576
    "ks_door_metal": (181, 177, 168),    # stainless doors, #B5B1A8
    "ks_curved_glass_sheet": (62, 75, 77),    # its panes, #3E4B4D
    "ks_cast_stone": (207, 200, 184),    # the hotel's pale cast stone, #CFC8B8
    "ks_rail_metal": (167, 169, 168),    # the pipe guard rail, #A7A9A8
    "ks_white_wall_paint": (206, 206, 200),
}
STEEL, STONE, TOPS, DARK, IRON = "ks_steel", "ks_stone", "ks_stone_top", "kit_dark", "kit_iron"

CANOPY, HOUSE, BOOTH, LIFT, HOTEL = "way/308329579", "way/835548607", "way/835548605", "way/832992981", "way/29650741"
BUILDINGS = {HOTEL, CANOPY, HOUSE, BOOTH, LIFT}      # the last four are landmark functions of their own
X = (1.0, 0.0)
FREE = K.Wall((0, 0), (1, 0), tops=True)     # its (u, y, o) are the glTF axes themselves


def pt(e, n, y):
    return (e, y, -n)


def rod(m, mat, pts, r, sides=6, caps=False):
    """A round bar along (E, N, y) points."""
    K.tube(m, FREE, [pt(*p) for p in pts], K.round_section(r, sides), mat, caps=caps)


def bar(m, mat, pts, across, deep, caps=False):
    K.tube(m, FREE, [pt(*p) for p in pts], K.flat_section(across, deep), mat, caps=caps)


def box(m, mat, e0, e1, n0, n1, y0, y1, top=None, bottom=False):
    m.box(mat, ((e0 + e1) / 2, (n0 + n1) / 2), X, (e1 - e0) / 2, (n1 - n0) / 2, y0, y1, top_mat=top or mat, bottom=bottom)


def solid(ctx, ring, top, base=0.0, inset=0.3):
    """Block the player at this drawn outline (counter-clockwise): the collision adds 0.3 m to what is recorded."""
    r = G.offset_ring_var(ring, [-inset] * len(ring)) if inset else ring
    ctx.record(r, base, top)


def block(ctx, e0, e1, n0, n1, top):
    """The same for a rectangle; one thinner than 0.6 m is recorded as thin as it can be."""
    ie, in_ = min(0.3, (e1 - e0) / 2 - 0.02), min(0.3, (n1 - n0) / 2 - 0.02)
    ctx.record([(e0 + ie, n0 + in_), (e1 - ie, n0 + in_), (e1 - ie, n1 - in_), (e0 + ie, n1 - in_)], 0.0, top)


# ---- the canopy ---------------------------------------------------------------------------------
# Nine trusses 16 ft apart (STATED, SGH), sections of a cone that rises and widens to the east (STATED,
# the architect). The glass follows a curve fitted to the public lidar of 2021 to 0.15 m; ribs 0 to 8
# stand where the architect's photograph from the north-east puts them between the booth and the glass's
# west end (rib 8 is 4.8 m west of the booth). The bases stop 1.3 m short of the kerb: the game's busway is wider
# than the real one, so the platform is 1 to 2 m shallower than it should be.
RIB0, PITCH, RIBS = 949.3, 4.88, 9
GLASS_E = (948.0, 991.7)
KERB = ((945.4, -124.82), (950.3, -123.96), (955.2, -123.54), (960.1, -123.34), (964.9, -123.16), (974.7, -122.78),
        (984.5, -122.42), (989.3, -122.24), (994.2, -121.9))      # the busway's kerb (E, N) in the game


def rib_e(i):
    return RIB0 + PITCH * i


def nf(e):
    return -127.8 + 0.2 * (e - 950.3) / 4.88


def crest(e):
    """The north edge of the glass: (N, height)."""
    t = (e - 950.3) / 4.88
    return -121.75 + 0.867 * t, 4.55 + 0.33 * t


def on_glass(e, a, off=0.0):
    """(E, N, y) on the glass at angle a (0 at the foot), `off` along the outward normal."""
    n1, y1 = crest(e)
    w, h = n1 - nf(e) + 0.7, y1 - 0.8
    dn, dy = -h * math.cos(a), w * math.sin(a)
    k = off / math.hypot(dn, dy)
    return (e, n1 + 0.7 - w * math.cos(a) + dn * k, 0.8 + h * math.sin(a) + dy * k)


def tip(e):
    return math.acos(0.7 / (crest(e)[0] - nf(e) + 0.7))


def low(e):
    """Where the glass begins: 1.2 m up in the west, 1.9 m in the east."""
    return math.asin((1.2 + 0.7 * (e - 948) / 43.7 - 0.8) / (crest(e)[1] - 0.8))


def kerb(e):
    for (a, na), (b, nb) in zip(KERB, KERB[1:]):
        if e <= b:
            return na + (nb - na) * (e - a) / (b - a)
    return KERB[-1][1]


# The two pits (E0, E1, N0, N1), the mouth first: the escalator goes down from the west end (STATED, the
# agency's feed), the stair from the east end. In the lidar of 2015 the escalator's floor lies 3.05 m down
# between E 970 and 976; the stair's mouth is just east of rib 7 (photograph).
ESCALATOR, STAIR = (966.4, 975.6, -125.9, -124.5), (984.6, 977.6, -125.4, -124.0)
DEEP = 3.05
PLINTH = 0.45
PAIR = 0.2            # half the space between the two lower tubes
MAPS = (0, 2, 8)      # the ribs whose bench carries a panel
LINK = (991.0, 996.0, -126.4, -126.0)       # the low wall goes on behind the booth to the elevator house


def canopy(mesh, b, ctx, rng, vols):
    det, close = mesh.detail, mesh.close
    for i in range(RIBS):
        truss(mesh, i)
    bases(mesh, ctx)
    braces(mesh)
    slabs(mesh)
    pit(mesh, ctx, ESCALATOR, moving=True)
    pit(mesh, ctx, STAIR)
    # frameless panels between the platform and the glass: only their steel cap (the glass itself is in the game's code)
    e0, e1 = GLASS_E[0] + 0.3, GLASS_E[1] - 0.9
    rod(det, STEEL, [(e, nf(e) + 0.85, 1.12) for e in (e0, (e0 + e1) / 2, e1)], 0.022, 6, True)
    for k in range(30):
        e = e0 + (e1 - e0) * k / 29
        box(close, STEEL, e - 0.02, e + 0.02, nf(e) + 0.83, nf(e) + 0.87, PLINTH, 1.1)
    boards(mesh)
    lamps(mesh)
    planter(mesh, ctx)
    guard_rail(mesh, ctx)
    lawn_stair(mesh, ctx)
    vent_box(mesh, ctx)
    beacon_stair(mesh, ctx)
    return round(crest(GLASS_E[1])[1] + 0.1, 1)


def truss(mesh, i):
    """One heavy tube under the glass, a pair below it that bends where the struts arrive, and two raking
    struts from one plate to that bend. Under every row of clamps one round web goes down to a rung
    between the pair; at the bend it is a V, one leg to each tube (all LOOK, photos of 2021 and 2025)."""
    det, close = mesh.detail, mesh.close
    e = rib_e(i)
    n1, _ = crest(e)
    f, a1 = nf(e), tip(e)
    w = n1 - f + 0.7
    # the bend: about two fifths of the way out (LOOK), a little less in the east, where the feet stand too far
    # south (the game's kerb) and the struts would otherwise lean across the walkway at head height
    want, knee = f + (0.41 - 0.035 * i / (RIBS - 1)) * (n1 - f), 0.3
    while on_glass(e, knee, -1.12)[1] < want:
        knee += 0.004
    end = math.acos((1.2 + 0.7) / w)                          # the pair stops 1.2 m short of the tip
    outer = lambda a: on_glass(e, a, -0.35)

    def under(a):
        t = a / knee if a < knee else (end - a) / (end - knee)
        return -(0.5 + (0.62 if a < knee else 0.35) * t + (0.27 if a >= knee else 0.0))
    # (these four tubes are drawn twice, for the eye and for the shadow, wherever the station is in view: few sides)
    A = [a1 * k / 8 for k in range(9)]
    rod(mesh, STEEL, [outer(a) for a in A], 0.11, 6, True)
    B = [0.06 + (knee - 0.06) * k / 3 for k in range(4)] + [knee + (end - knee) * k / 4 for k in range(1, 5)]
    for s in (-PAIR, PAIR):
        rod(mesh, STEEL, [(p[0] + s, p[1], p[2]) for p in (on_glass(e, a, under(a)) for a in B)], 0.092, 5, True)
    a0 = low(e)
    row = [a0 + (a1 - a0) * k / 9 for k in range(10)]
    bend = min(range(2, 9), key=lambda k: abs(row[k] - knee))
    for k in range(1, 9):
        a = knee if k == bend else row[k]
        if a > end - 0.03:
            continue
        p, q = on_glass(e, a, under(a)), outer(row[k])
        if k == bend:
            for s in (-PAIR, PAIR):
                rod(det, STEEL, [(e + s, p[1], p[2]), (e + s * 0.2, q[1], q[2])], 0.065, 5)
        else:
            rod(det, STEEL, [p, q], 0.07, 5)
        rod(det, STEEL, [(e - PAIR, p[1], p[2]), (e + PAIR, p[1], p[2])], 0.065, 5)
    fe, fn, fy = foot(i)
    p = on_glass(e, knee, under(knee))
    for s in (-1, 1):
        rod(mesh, STEEL, [(fe + 0.1 * s, fn, fy), (e + PAIR * s, p[1], p[2])], 0.087, 5)
    box(det, STEEL, fe - 0.24, fe + 0.24, fn - 0.2, fn + 0.2, fy, fy + 0.03)
    for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        K.lathe(close, FREE, pt(fe + 0.2 * s, fn + 0.16 * t, fy + 0.03), [(0.018, 0), (0.018, 0.025)], "ks_frame_metal", sides=6, back=True)
    # what carries the glass: a stub and a four-armed clamp under every joint of the sheets
    for k in range(1, 10):
        a = a0 + (a1 - a0) * k / 9 - (0.02 if k == 9 else 0)
        rod(det, STEEL, [outer(a), on_glass(e, a, -0.03)], 0.035, 4)
        clamp(close, e, a)
        if i < RIBS - 1:
            em = e + PITCH / 2
            clamp(close, em, low(em) + (tip(em) - low(em)) * k / 9 - (0.02 if k == 9 else 0))


def braces(mesh):
    """Halfway between the ribs a slim twin tube stands on the low wall, bends in under the glass and
    ends free with a small floodlight on it (LOOK: 2021, 2025 and the architect's photo from the avenue)."""
    det = mesh.detail
    path = ((0.85, 0.3), (0.86, 1.3), (0.98, 2.1), (1.25, 2.7), (1.65, 3.12), (2.15, 3.38))
    for i in range(RIBS - 1):
        e = rib_e(i) + PITCH / 2
        f = nf(e)
        for s in (-1, 1):
            rod(det, STEEL, [(e + s * (0.03 + 0.07 * min(1, k / 3)), f + n, y) for k, (n, y) in enumerate(path)], 0.034, 4)
        for n, y in path[2:5]:
            rod(mesh.close, STEEL, [(e - 0.09, f + n, y), (e + 0.09, f + n, y)], 0.025, 5)
        n, y = path[-1]
        det.box("ks_frame_metal", (e, -0.0 + f + n + 0.06), X, 0.17, 0.09, y - 0.03, y + 0.2, top_mat="ks_frame_metal", bottom=True)


def slabs(mesh):
    """Grey granite slabs from the low wall out to the ends of the benches; along the kerb the brick goes on."""
    e0, e1 = GLASS_E[0] + 0.3, GLASS_E[1] - 0.9
    holes = [(min(p[0], p[1]) - 0.3, max(p[0], p[1]) + 0.3) for p in (ESCALATOR, STAIR)]
    for a, z in ((e0, ESCALATOR[0]), (holes[0][1], holes[1][0]), (STAIR[0], e1)):
        n = max(1, round((z - a) / 2.4))
        for k in range(n):
            p, q = a + (z - a) * k / n, a + (z - a) * (k + 1) / n
            mesh.detail.flat("ks_slab_paving", [[(p, nf(p) + 1.18), (q, nf(q) + 1.18), (q, kerb(q) - 1.3), (p, kerb(p) - 1.3)]], 0.012)


def clamp(m, e, a):
    c = on_glass(e, a, -0.2)
    rod(m, STEEL, [c, on_glass(e, a, -0.06)], 0.03, 4)
    for s in (-1, 1):
        for t in (-1, 1):
            q = on_glass(e, a + 0.035 * t, -0.03)
            rod(m, STEEL, [on_glass(e, a, -0.13), (q[0] + 0.16 * s, q[1], q[2])], 0.02, 3)
            K.lathe(m, FREE, pt(q[0] + 0.16 * s, q[1], q[2] - 0.02), [(0.037, 0), (0.037, 0.03)], STEEL, sides=4, back=True)


def in_pit(e):
    return next((p for p in (ESCALATOR, STAIR) if min(p[:2]) - 0.05 < e < max(p[:2]) + 0.05), None)


def foot(i):
    e = rib_e(i)
    p = in_pit(e)
    n = p[3] + 0.23 if p else kerb(e) - 1.72
    return e, n, PLINTH + 0.01


def bases(mesh, ctx):
    det = mesh.detail
    # south: a battered black block under every foot
    for i in range(RIBS):
        e = rib_e(i)
        f = nf(e)
        lo = [(e - 1.0, f - 0.4), (e + 1.0, f - 0.4), (e + 1.0, f + 0.55), (e - 1.0, f + 0.55)]
        hi = [(e - 0.8, f - 0.22), (e + 0.8, f - 0.22), (e + 0.8, f + 0.42), (e - 0.8, f + 0.42)]
        for k in range(4):
            j = (k + 1) % 4
            mesh.face(STONE, [pt(*lo[k], 0), pt(*lo[j], 0), pt(*hi[j], 0.95), pt(*hi[k], 0.95)])
        mesh.flat(TOPS, [hi], 0.95)
    # platform side: one low black wall with a bench reaching out at every rib, wider where a map stands
    e0, e1 = GLASS_E[0] + 0.3, GLASS_E[1] - 0.9
    front = []
    for i in range(RIBS):
        e = rib_e(i)
        if in_pit(e):
            continue
        end = kerb(e) - 1.3
        a, z = e - (1.0 if i else 0.8), e + (2.3 if i in MAPS else 1.0)
        z = min(z, e1)
        a = max(a, e0)
        front += [(a, end, z)]
    line = [(e0, nf(e0) + 1.35)]
    for a, end, z in sorted(front + [(min(p[:2]) - 0.3, p, max(p[:2]) + 0.3) for p in (ESCALATOR, STAIR)]):
        if isinstance(end, tuple):                           # past a pit the wall is the pit's own coping
            line += [(a, nf(a) + 1.35), (a, end[2]), (z, end[2]), (z, nf(z) + 1.35)]
        else:
            line += [(a, nf(a) + 1.35), (a, end), (z, end), (z, nf(z) + 1.35)]
    line.append((e1, nf(e1) + 1.35))
    line = [p for i, p in enumerate(line) if i == 0 or G.dist(p, line[i - 1]) > 1e-3]
    ring = [(e0, nf(e0) + 0.8), (e1, nf(e1) + 0.8)] + line[::-1]
    mesh.flat(TOPS, [ring], PLINTH)
    n = len(ring)
    for k in range(n):                                        # faces, undercut towards the platform
        p, q = ring[k], ring[(k + 1) % n]
        L = G.dist(p, q)
        if L < 1e-3:
            continue
        nx, ny = (q[1] - p[1]) / L, -(q[0] - p[0]) / L
        cut = 0.13 if ny > 0.7 and p[1] > -125.6 else 0.0
        lowp = lambda r: pt(r[0] - nx * cut, r[1] - ny * cut, 0.0)
        mesh.face(STONE, [lowp(p), lowp(q), pt(*q, PLINTH), pt(*p, PLINTH)])
    # solid from the glass's foot to the wall, so nobody gets in behind it; the benches one by one
    box(mesh, STONE, *LINK, 0.0, PLINTH, TOPS)
    rod(det, STEEL, [(LINK[0], -126.2, 1.12), (LINK[1], -126.2, 1.12)], 0.022, 6, True)
    block(ctx, *LINK, 1.15)
    # (from 0.7 m on: the city's lamp stands at E 948.0, N -128.3)
    w = GLASS_E[0] + 0.7
    solid(ctx, [(w, nf(w) - 0.4), (GLASS_E[1], nf(GLASS_E[1]) - 0.4), (e1, nf(e1) + 1.35), (w, nf(w) + 1.35)], 1.15)
    for a, end, z in front:
        block(ctx, a, z, nf(a) + 0.4, end, PLINTH + 0.02)


def pit(mesh, ctx, p, moving=False):
    """A stair well: treads down from its mouth, dark past the last one, black walls, a coping with a glass
    railing (in the game's code) and a closed gate across the mouth."""
    mouth, far, s0, s1 = p
    det, close = mesh.detail, mesh.close
    d = 1 if far > mouth else -1
    lo, hi = min(mouth, far), max(mouth, far)
    steps, run = 18, 0.29
    # treads
    for k in range(steps):
        y = -DEEP * (k + 1) / steps
        a, z = mouth + d * run * k, mouth + d * run * (k + 1)
        mesh.flat("ks_tread_stone" if not moving else "ks_frame_metal", [[(min(a, z), s0), (max(a, z), s0), (max(a, z), s1), (min(a, z), s1)]], y)
        q = [pt(a, s0, y), pt(a, s1, y), pt(a, s1, y + DEEP / steps), pt(a, s0, y + DEEP / steps)]
        mesh.face(STONE, q if d > 0 else q[::-1])
        det.face("ks_joint_paint" if not moving else "kit_yellow", strip(a, d, s0, s1, y + 0.004))
    end = mouth + d * run * steps
    mesh.flat(DARK, [[(min(end, far), s0), (max(end, far), s0), (max(end, far), s1), (min(end, far), s1)]], -DEEP)
    # walls, seen from inside
    for a, b in (((lo, s0), (hi, s0)), ((hi, s1), (lo, s1))):
        mesh.wall(STONE, b, a, -DEEP, 0.0)
    a, b = ((far, s0), (far, s1)) if d > 0 else ((far, s1), (far, s0))
    mesh.wall(DARK, b, a, -DEEP, 0.0)
    q0, q1 = sorted((end + d * 0.4, far - d * 0.3))
    for (a, b) in (((q0, s0 + 0.01), (q1, s0 + 0.01)),):      # the way on to the station: a dark opening in the south wall
        mesh.wall(DARK, b, a, -DEEP, -0.75)
    # copings: the far end and the platform side; the south side is the long black wall
    n1 = s1 + 0.42
    e_far = (far, far + 0.3) if d > 0 else (far - 0.3, far)
    box(mesh, STONE, lo if d > 0 else e_far[0], hi if d < 0 else e_far[1], s1, n1, 0.0, PLINTH, TOPS)
    box(mesh, STONE, *e_far, s0, s1, 0.0, PLINTH, TOPS)
    box(mesh, STONE, lo, hi, s0 - 0.05, s0, 0.0, PLINTH, TOPS)
    # rails: at both sides and, on the stair, in the middle; the escalator has its two belts
    down = lambda n, h: [(mouth + d * 0.15, n, h), (mouth + d * (0.15 + run), n, h), (end, n, h - DEEP), (end + d * 0.3, n, h - DEEP)]
    if moving:
        for n in (s0 + 0.28, s1 - 0.28):
            bar(mesh, "kit_rubber", down(n, 0.95), 0.08, 0.06, True)
            for u, v in ((down(n, 0.92), down(n, 0.12)),):
                for i in range(3):
                    for w in (1, -1):
                        f = [pt(*u[i]), pt(*u[i + 1]), pt(*v[i + 1]), pt(*v[i])]
                        det.face("ks_frame_metal", f if w > 0 else f[::-1])
    else:
        for n in (s0 + 0.1, (s0 + s1) / 2, s1 - 0.1):
            rod(mesh, STEEL, down(n, 0.92), 0.025, 5, True)
            for k in range(0, steps, 4):
                e = mouth + d * (0.15 + run * (k + 0.5))
                y = -DEEP * (k + 1) / steps
                rod(det, STEEL, [(e, n, y), (e, n, y + 0.98)], 0.018, 4)
    # the railing's steel cap and posts
    cap = [(mouth, s1 + 0.1, 1.12), (far + d * 0.12, s1 + 0.1, 1.12), (far + d * 0.12, s0 - 0.02, 1.12), (mouth, s0 - 0.02, 1.12)]
    rod(det, STEEL, cap, 0.022, 6, True)
    # a blank board over the lintel at the far end
    c = far + d * 0.14
    board(mesh, (c, (s0 + s1) / 2), (0.0, 1.0), 1.5, PLINTH, 1.75, header=0.3)
    gate(mesh, ctx, (mouth, s0 - 0.05), (mouth, s1 + 0.42))
    e0, e1 = min(lo, e_far[0]), max(hi, e_far[1])
    block(ctx, e0, e1, s0 - 0.6, n1, 1.15)


def strip(a, d, s0, s1, y):
    """The dark line along a tread's edge."""
    x0, x1 = sorted((a + d * 0.24, a + d * 0.285))
    return [pt(x0, s0, y), pt(x1, s0, y), pt(x1, s1, y), pt(x0, s1, y)]


def gate(mesh, ctx, p, q, y1=1.25, mat=IRON, leaves=2):
    """A closed folding gate from p to q (plan points): a frame and upright bars, seen from both sides."""
    det = mesh.detail
    L = G.dist(p, q)
    u = lambda t: (p[0] + (q[0] - p[0]) * t / L, p[1] + (q[1] - p[1]) * t / L)
    for y in (0.12, y1):
        bar(mesh, mat, [(*u(0), y), (*u(L), y)], 0.05, 0.05)
    for k in range(leaves + 1):
        t = 0.03 + (L - 0.06) * k / leaves
        bar(mesh, mat, [(*u(t), 0.02), (*u(t), y1 + 0.05)], 0.06, 0.06, True)
    n = int(L / 0.13)
    for k in range(1, n):
        t = L * k / n
        bar(det, mat, [(*u(t), 0.12), (*u(t), y1)], 0.02, 0.02)


def board(mesh, c, eu, w, y0, y1, header=0.0, two=True):
    """A blank panel in a steel frame on two posts, with a plain green header board."""
    det, close = mesh.detail, mesh.close
    ev = (-eu[1], eu[0])
    at = lambda u, v=0.0: (c[0] + eu[0] * u + ev[0] * v, c[1] + eu[1] * u + ev[1] * v)
    for s in (-1, 1):
        mesh.box(STEEL, at(s * w / 2), eu, 0.03, 0.03, y0, y1 + (header and header + 0.08), top_mat=STEEL)
    mesh.box("ks_board_pale", c, eu, w / 2 - 0.03, 0.03, y0 + 0.25, y1, top_mat=STEEL, bottom=True)
    for y in (y0 + 0.25, y1 - 0.04):
        det.box(STEEL, c, eu, w / 2 - 0.03, 0.04, y - 0.02, y + 0.04, top_mat=STEEL, bottom=True)
    for s in (-1, 1):                                         # what a map is made of, without a word on it
        W = K.Wall(at(-s * (w / 2 - 0.1), -s * 0.032), at(s * (w / 2 - 0.1), -s * 0.032))
        h = y1 - y0 - 0.33
        for (u, v, uw, vh, mat) in ((.0, .62, 1, .38, "ks_frost_panel"), (.08, .1, .3, .3, "kit_grass"), (.5, .2, .42, .16, "ks_granite")):
            W.rect(close, mat, u * W.L, min((u + uw) * W.L, W.L), y0 + .3 + v * h, y0 + .3 + min(v + vh, 1) * h - .02, 0.002)
    if header:
        mesh.box("ks_board_green", c, eu, w / 2 + 0.02, 0.045, y1 + 0.08, y1 + 0.08 + header, top_mat=STEEL, bottom=True)


def boards(mesh):
    """The panels that stand on the benches, and the berths' blank plates hung from the trusses."""
    for i in MAPS:
        e = rib_e(i)
        a = e + 1.0
        board(mesh, (a, kerb(e) - 2.25), (math.cos(0.2), math.sin(0.2)), 1.15, PLINTH, 2.05, header=0.3)
    det = mesh.detail
    for i in (1, 3, 5, 7):
        e = rib_e(i) - 1.5
        n = kerb(e) - 1.5
        rod(det, STEEL, [(e, n, 3.35), (e, n, glass_y(e, n) - 0.1)], 0.02, 5)
        # white under a yellow band, as since 2021 (the blue plates of the older photos are gone)
        mesh.box("ks_board_pale", (e, n), (0.0, 1.0), 0.3, 0.03, 2.6, 3.17, top_mat=STEEL, bottom=True)
        mesh.box("kit_yellow", (e, n), (0.0, 1.0), 0.3, 0.03, 3.17, 3.35, top_mat=STEEL)


def glass_y(e, n):
    n1, y1 = crest(e)
    w = n1 - nf(e) + 0.7
    return 0.8 + (y1 - 0.8) * math.sqrt(max(0.0, 1 - ((n1 + 0.7 - n) / w) ** 2))


def lamps(mesh):
    """A square steel bar from rib to rib just inside the north edge, and a round pendant on it at every rib."""
    line = []
    for i in range(RIBS):
        e = rib_e(i)
        n, y = crest(e)
        n -= 0.55
        line.append((e, n, y - 0.33))
        rod(mesh.detail, STEEL, [(e, n, y - 0.38), (e, n, y - 0.6)], 0.02, 4)
        K.lathe(mesh.detail, FREE, pt(e, n, y - 0.72), [(0.0, 0), (0.16, 0.0), (0.16, 0.05), (0.05, 0.13)], STEEL, sides=8, back=True)
        mesh.detail.flat("kit_lamp", [[(e + 0.13 * math.cos(k * math.pi / 4), n + 0.13 * math.sin(k * math.pi / 4)) for k in range(8)]], y - 0.725, False)
    bar(mesh, "ks_frame_metal", line, 0.12, 0.16, True)


# ---- the island's other things ------------------------------------------------------------------

def planter(mesh, ctx):
    """West of the canopy: a curved granite wall on the busway side, black stone on the avenue's. The curve
    is ESTIMATE; it is drawn about 1 m south of the real one, clear of the wider busway's kerb."""
    out = [(938.6, -128.35), (940.6, -127.55), (942.8, -126.75), (945.4, -126.1), (947.2, -125.9)]
    ring = [(938.6, -128.5), (947.2, -128.1)] + out[::-1]
    ring = [ring[0], ring[1]] + out[::-1][:-1]                # counter-clockwise, with one tip
    inner = G.offset_ring_var(ring, [-0.22, -0.2] + [-0.34] * (len(ring) - 2))
    n = len(ring)
    for k in range(n):
        mat, top = (STONE, TOPS) if k in (0, 1) else ("ks_granite", "ks_granite")
        a, b, c, d = ring[k], ring[(k + 1) % n], inner[(k + 1) % n], inner[k]
        mesh.wall(mat, a, b, 0.0, 0.45)
        mesh.flat(top, [[a, b, c, d]], 0.45)
        mesh.wall(mat, c, d, 0.3, 0.45)
    mesh.flat("kit_soil", [inner], 0.32)
    for k, (e, m) in enumerate(((941.2, -127.95), (942.7, -127.6), (944.1, -127.2), (945.5, -127.0), (946.3, -126.7), (944.9, -127.55), (946.2, -127.5))):
        s = 0.3 + 0.06 * ((k * 5) % 4)
        K.lathe(mesh.detail, FREE, pt(e, m, 0.3), [(s * .8, 0), (s, s * .45), (s * .7, s * .95), (0.0, s * 1.15)],
                "kit_shrub" if k % 2 else "kit_shrub_dark", sides=7, turn=k * 23, back=True)
        K.sprigs(mesh.close, FREE.at(*pt(e, m, 0)[::2]), s, 0.3, s * 1.15, [(.8, 0), (1, .4), (.7, .83), (0, 1)], f"station bed {k}", n=36)
    solid(ctx, ring, 0.47)
    box(mesh, STONE, 947.1, 948.5, -126.8, -126.5, 0.0, PLINTH, TOPS)      # on to the canopy's wall
    block(ctx, 947.1, 948.5, -126.8, -126.5, PLINTH)


def guard_rail(mesh, ctx):
    """One grey pipe on posts along the avenue's kerb, closing the strip behind the canopy at both ends.
    Beside the city's lamp at E 972.6 it is drawn close up only and stops nobody (the detail tier never does):
    a wall there would push the recorded lamp off its place. The lamp leaves no way through."""
    line = [(938.3, -128.3), (938.9, -128.75), (948.0, -128.95), (971.9, -128.199), (973.3, -128.155), (976.0, -128.07), (995.7, -127.4), (995.7, -126.0)]
    for m, part in ((mesh, line[:4]), (mesh.detail, line[3:5]), (mesh, line[4:])):
        rod(m, "ks_rail_metal", [(e, n, 0.65) for e, n in part], 0.11, 6, True)
    for a, b in zip(line, line[1:]):
        if a == line[3]:
            continue
        L = G.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        m = max(1, round(L / 2.0))
        for k in range(m):
            t = L * (k + 0.5) / m
            c = (a[0] + d[0] * t, a[1] + d[1] * t)
            mesh.box("ks_rail_metal", c, d, 0.06, 0.06, 0.0, 0.6)
        h = 0.02
        nn = (-d[1] * h, d[0] * h)
        ctx.record([(a[0] - nn[0], a[1] - nn[1]), (b[0] - nn[0], b[1] - nn[1]), (b[0] + nn[0], b[1] + nn[1]), (a[0] + nn[0], a[1] + nn[1])], 0.0, 0.8)


def flight(mesh, W, wd, run, steps, drop, tread, riser, side, rails=(), nose=None):
    """Steps down along W's (u, o) from u = 0: wd wide, o from -wd to 0; walls and a dark end."""
    for k in range(steps):
        y = -drop * (k + 1) / steps
        W.face(mesh, tread, [(k * run, y, 0), ((k + 1) * run, y, 0), ((k + 1) * run, y, -wd), (k * run, y, -wd)])
        W.face(mesh, riser, [(k * run, y, 0), (k * run, y, -wd), (k * run, y + drop / steps, -wd), (k * run, y + drop / steps, 0)])
        if nose and k == 0:
            W.face(mesh.detail, nose, [(run - 0.08, y + 0.004, 0), (run, y + 0.004, 0), (run, y + 0.004, -wd), (run - 0.08, y + 0.004, -wd)])
    end = run * steps
    W.face(mesh, side, [(0, -drop, -wd), (end, -drop, -wd), (end, 0, -wd), (0, 0, -wd)])
    W.face(mesh, side, [(end, -drop, 0), (0, -drop, 0), (0, 0, 0), (end, 0, 0)])
    W.face(mesh, DARK, [(end, -drop, -wd), (end, -drop, 0), (end, 0, 0), (end, 0, -wd)])
    k = drop / end
    for o, mat, h in rails:
        K.tube(mesh, W, [(-0.05, h, o), (run, h, o), (end - 0.1, h - drop + run * k, o)], K.round_section(0.025, 5), mat)


LAWN = ((968.55, -110.25), (-0.987, -0.162))        # the middle of the lawn stair's top step, and the way down
BEACON = ((982.35, -79.4), (-0.937, -0.348))        # the same for Beacon Street


def frame(c, d, half):
    """A Wall running down the stair along its left side seen going down ... its outside (+o) to the right of d."""
    n = (d[1], -d[0])
    a = (c[0] + n[0] * half, c[1] + n[1] * half)
    return K.Wall(a, (a[0] + d[0], a[1] + d[1]), tops=True)


def lawn_stair(mesh, ctx):
    """The open stair on the lawn: a black curb with four granite posts and pickets, open to the east."""
    c, d = LAWN
    half, L = 1.0, 4.6
    W = frame(c, d, half)
    det = mesh.detail
    flight(mesh, W, 2 * half, 0.3, 14, 2.4, "ks_tread_stone", "ks_granite", "ks_white_wall_paint", rails=((-0.09, STEEL, 0.9), (-2 * half + 0.09, STEEL, 0.9)))
    W.box(mesh, STONE, 4.19, L, 0.0, 0.03, -2 * half, 0.0, "t")
    t = 0.32
    for u0, u1, o0, o1 in ((-0.2, L + t, 0.0, t), (-0.2, L + t, -2 * half - t, -2 * half), (L, L + t, -2 * half, 0.0)):
        W.box(mesh, STONE, u0, u1, 0.0, 0.45, o0, o1, "flrk")
        W.box(mesh, TOPS, u0, u1, 0.449, 0.45, o0, o1, "t")
    posts = [(-0.02, t / 2), (-0.02, -2 * half - t / 2), (L + t / 2, t / 2), (L + t / 2, -2 * half - t / 2)]
    for u, o in posts:
        W.box(mesh, "ks_granite", u - 0.17, u + 0.17, 0.45, 1.33, o - 0.17, o + 0.17, "flrk")
        K.lathe(mesh, W, (u, 1.33, o), [(0.24, 0), (0.0, 0.07)], "ks_granite", sides=4, turn=45, back=True)
    for (p, q) in ((posts[0], posts[2]), (posts[1], posts[3]), (posts[2], posts[3])):
        ln = math.hypot(q[0] - p[0], q[1] - p[1])
        at = lambda s, y: (p[0] + (q[0] - p[0]) * s / ln, y, p[1] + (q[1] - p[1]) * s / ln)
        for y in (0.56, 1.2):
            K.tube(mesh, W, [at(0.17, y), at(ln - 0.17, y)], K.flat_section(0.04, 0.05), IRON, caps=False)
        n = int((ln - 0.34) / 0.14)
        for k in range(1, n):
            K.tube(det, W, [at(0.17 + (ln - 0.34) * k / n, 0.56), at(0.17 + (ln - 0.34) * k / n, 1.3)], K.flat_section(0.018, 0.018), IRON, caps=False)
    gate(mesh, ctx, W.at(-0.1, -0.02), W.at(-0.1, -2 * half + 0.02))
    # the brick landing before it
    W.face(mesh, "ks_landing_brick", [(-3.0, 0.012, 0.5), (-0.2, 0.012, 0.5), (-0.2, 0.012, -2 * half - 0.5), (-3.0, 0.012, -2 * half - 0.5)])
    ring = [W.at(-0.2, t), W.at(L + t, t), W.at(L + t, -2 * half - t), W.at(-0.2, -2 * half - t)]
    solid(ctx, G.oriented(ring, True), 1.33)


def vent_box(mesh, ctx):
    """The black stone box on the lawn by the busway's mouth: panels, a thin band, one louvre, grass on top."""
    e0, e1, s0, s1, top = 995.0, 999.3, -113.0, -109.5, 1.6
    box(mesh, STONE, e0, e1, s0, s1, 0.0, top)
    mesh.flat("ks_stone_top", [[(e0, s0), (e1, s0), (e1, s1), (e0, s1)], [(e0 + .3, s0 + .3), (e0 + .3, s1 - .3), (e1 - .3, s1 - .3), (e1 - .3, s0 + .3)]], top + 0.01)
    mesh.flat("kit_grass", [[(e0 + .3, s0 + .3), (e1 - .3, s0 + .3), (e1 - .3, s1 - .3), (e0 + .3, s1 - .3)]], top + 0.03)
    for a, b in (((e0, s0), (e1, s0)), ((e1, s0), (e1, s1)), ((e1, s1), (e0, s1)), ((e0, s1), (e0, s0))):
        w = K.Wall(a, b, tops=True)
        n = round(w.L / 1.1)
        w.box(mesh.detail, TOPS, 0, w.L, 0.78, 0.82, 0.0, 0.015, "ftb")
        for k in range(1, n):
            w.rect(mesh.detail, "ks_joint_paint", w.L * k / n - .012, w.L * k / n + .012, 0.0, top, 0.006)
    w = K.Wall((e0, s0), (e1, s0), tops=True)
    r = K.opening(3.0, 3.9, 0.9, 1.4)
    w.rect(mesh.detail, DARK, 3.0, 3.9, 0.9, 1.4, 0.008)
    for k in range(6):
        w.box(mesh.detail, "ks_shell_metal", 3.02, 3.88, 0.93 + k * 0.08, 0.96 + k * 0.08, 0.008, 0.04, "ftb")
    block(ctx, e0, e1, s0, s1, top)


def beacon_stair(mesh, ctx):
    """The older stair on the Beacon Street sidewalk: thick painted walls with a moulded cap, brick inside,
    a closed block over the far end with a blank board and a dark screen on it."""
    c, d = BEACON
    half, L, end, t = 1.05, 2.75, 6.1, 0.4
    W = frame(c, d, half)
    P, C = "ks_blue_paint", "ks_blue_cap_paint"
    det = mesh.detail
    flight(mesh, W, 2 * half, 0.29, 14, 2.45, "ks_tread_stone", "ks_blue_paint", "ks_inner_brick", rails=((-0.1, IRON, 0.85), (-2 * half + 0.1, IRON, 0.85)), nose="kit_yellow")
    wall = lambda u0, u1, o0, o1, y: (W.box(mesh, P, u0, u1, 0.0, y - 0.12, o0, o1, "flrk"),
                                      W.box(mesh, C, u0 - 0.05, u1 + 0.05, y - 0.12, y, o0 - 0.05, o1 + 0.05, "flrktb"))
    for o0, o1 in ((0.0, t), (-2 * half - t, -2 * half)):
        wall(0.0, L, o0, o1, 1.0)
        W.box(mesh, C, -0.12, 0.4, 0.0, 1.12, o0 - 0.07, o1 + 0.07, "flrkt")          # the heavier end piers
        W.box(det, P, -0.15, 0.43, 1.12, 1.2, o0 - 0.1, o1 + 0.1, "flrktb")
        inner = o0 if o0 == 0.0 else o1                                                 # the brick lining above the ground
        s = -1 if o0 == 0.0 else 1
        W.box(mesh, "ks_inner_brick", 0.4, L, 0.0, 0.86, min(inner, inner + s * 0.02), max(inner, inner + s * 0.02), "fk")
    wall(L, end, -2 * half - t, t, 1.22)
    W.face(mesh, DARK, [(L - 0.01, -2.2, -2 * half), (L - 0.01, -2.2, 0), (L - 0.01, 0.55, 0), (L - 0.01, 0.55, -2 * half)][::-1])
    m = -half                                                                          # a low curved pediment over the opening
    arc = [(m + (half + 0.35) * math.cos(math.radians(a)), 1.22 + 0.24 * math.sin(math.radians(a))) for a in (0, 30, 60, 90, 120, 150, 180)]
    for u, back in ((L - 0.06, False), (L + 0.25, True)):
        f = [W.P(u, y, o) for o, y in arc]
        mesh.face(C, f if back else f[::-1])
    for (oa, ya), (ob, yb) in zip(arc, arc[1:]):
        W.face(mesh, C, [(L - 0.06, ya, oa), (L + 0.25, ya, oa), (L + 0.25, yb, ob), (L - 0.06, yb, ob)])
    # the board and the screen: blank
    for o in (m - 0.98, m + 0.98):
        W.box(mesh, STEEL, L + 0.3, L + 0.37, 1.22, 2.72, o - 0.035, o + 0.035, "flrkt")
    W.box(mesh, "ks_board_green", L + 0.27, L + 0.4, 2.12, 2.7, m - 1.0, m + 1.0, "flrktb")
    W.box(det, "ks_board_pale", L + 0.262, L + 0.27, 2.16, 2.3, m - 0.9, m + 0.9, "l")
    W.box(mesh, "ks_board_dark", L + 0.28, L + 0.39, 1.45, 2.06, m - 0.6, m + 0.6, "flrktb")
    gate(mesh, ctx, W.at(0.12, 0.0), W.at(0.12, -2 * half))
    ring = [W.at(-0.1, t + 0.05), W.at(end, t + 0.05), W.at(end, -2 * half - t - 0.05), W.at(-0.1, -2 * half - t - 0.05)]
    solid(ctx, G.oriented(ring, True), 1.25)


# ---- the elevator house and the booth on the island ------------------------------------------------

def elevator_house(mesh, b, ctx, rng, vols):
    det, close = mesh.detail, mesh.close
    e0, e1, s0, s1, top = 996.0, 1000.2, -126.2, -124.0, 7.6
    S, F = "ks_shell_metal", "ks_frame_metal"
    t = 0.25
    # the black shell: east, south and west walls, their inner faces, a pale roof that lips out to the north
    for a, b_ in (((e0, s1), (e0, s0)), ((e0, s0), (e1, s0)), ((e1, s0), (e1, s1))):
        w = K.Wall(a, b_, tops=True)
        w.rect(mesh, S, 0, w.L, 0.0, top)
        for k in range(1, 7):
            w.rect(det, "ks_joint_paint", 0, w.L, 1.05 * k - 0.015, 1.05 * k + 0.015, 0.006)
        w.rect(close, "ks_joint_paint", w.L / 2 - 0.012, w.L / 2 + 0.012, 0, top, 0.006)
        w.box(det, S, 0, w.L, top - 0.02, top + 0.02, -t, 0.02, "ftk")
    for a, b_ in (((e0, s1), (e0 + t, s1)), ((e1 - t, s1), (e1, s1))):          # the walls' north ends
        K.Wall(b_, a, tops=True).rect(mesh, S, 0, t, 0.0, top)
    mesh.wall(S, (e0 + t, s0 + t), (e0 + t, s1), 5.7, top)
    mesh.wall(S, (e1 - t, s1), (e1 - t, s0 + t), 5.7, top)
    mesh.wall(S, (e1 - t, s0 + t), (e0 + t, s0 + t), 7.3, top)
    n = K.Wall((e1 - t, s1), (e0 + t, s1), tops=True)                            # facing north
    ring = [(e0 + t, s0 + t), (e1 - t, s0 + t), (e1 - t, s1 + 0.3), (e0 + t, s1 + 0.3)]
    mesh.flat("ks_roof_metal", [ring], 7.3)
    n.box(mesh, "ks_roof_metal", 0, n.L, 7.08, 7.3, 0.0, 0.3, "flrb")
    box(det, "ks_roof_metal", e0 + 1.2, e0 + 2.0, s0 + 0.6, s0 + 1.3, 7.3, 7.52)
    # a black louvred panel in a pale metal frame over the glass
    n.rect(mesh, F, 0, n.L, 5.7, 7.08, -0.02)
    n.rect(mesh, DARK, 0.35, n.L - 0.35, 5.95, 6.9, -0.005)
    for k in range(9):
        n.box(det, S, 0.35, n.L - 0.35, 5.98 + k * 0.1, 6.04 + k * 0.1, -0.005, 0.04, "ftb")
    # the shaft behind the glass: a dark back, white posts and rails
    n.rect(mesh, "ks_board_dark", 0, n.L, 0.0, 5.7, -1.6)
    for u in (0.0, n.L):
        a = n.P(u, 0, -1.6), n.P(u, 0, 0), n.P(u, 5.7, 0), n.P(u, 5.7, -1.6)
        mesh.face("ks_shell_metal", a if u == 0 else a[::-1])
    g0, g1, gn = 996.4, 999.8, -122.9                                           # the glass box (its panes: src/kenmore-station.js)
    for e in (g0 + 0.12, g0 + 1.0, g1 - 1.0, g1 - 0.12):
        box(mesh, "ks_post_paint", e - 0.05, e + 0.05, gn - 0.2, gn - 0.1, 0.0, 5.62)
    for e in (g0 + 0.12, g1 - 0.12):
        box(mesh, "ks_post_paint", e - 0.05, e + 0.05, s1 - 0.05, s1 + 0.05, 0.0, 5.62)
    for k in range(1, 6):
        y = 1.12 * k
        for q in ([(g0 + 0.12, s1, y), (g0 + 0.12, gn - 0.15, y), (g1 - 0.12, gn - 0.15, y), (g1 - 0.12, s1, y)],):
            if y < 2.9:                                                          # past the doorway below the canopy
                bar(mesh, "ks_post_paint", q[:2] + [(g0 + 1.0, gn - 0.15, y)], 0.07, 0.07)
                bar(mesh, "ks_post_paint", [(g1 - 1.0, gn - 0.15, y)] + q[2:], 0.07, 0.07)
            else:
                bar(mesh, "ks_post_paint", q, 0.07, 0.07)
    N = K.Wall((g1, gn), (g0, gn), tops=True)                                    # the shaft's north face
    for u in (0.0, 1.13, 2.27, N.L):                                             # point fixings
        for k in range(0, 6):
            if 0.5 < u < 3 and k < 3:
                continue
            K.lathe(close, N, (min(max(u, .06), N.L - .06), max(0.12, 1.12 * k), 0.005), [(0.035, 0), (0.035, 0.03)], STEEL, axis="o", sides=6)
    # the portal: a two-leaf door, a panel beside it, a boxy canopy and a blank plate over it
    portal(mesh, N, N.L / 2, 1.9, 2.45, panel=1)
    N.box(mesh, F, 0.85, 2.55, 2.45, 2.75, 0.0, 0.8, "flrtb")
    N.box(det, "ks_shell_metal", 0.95, 2.45, 2.44, 2.45, 0.05, 0.72, "b")
    N.box(det, "ks_board_pale", 0.95, 2.45, 2.82, 3.1, 0.02, 0.06, "flrtb")
    box(mesh, STONE, g0 - 0.05, g1 + 0.05, s1, gn + 0.04, 0.0, 0.1)
    block(ctx, e0, e1, s0, s1, top)
    block(ctx, g0, g1, s1 - 0.5, gn, 5.7)
    return top


def portal(mesh, w, u, wide, high, panel=1, mat="ks_door_metal"):
    """A stainless front with an elevator's two leaves; the control panel to the right (1) or the left (-1)."""
    det, close = mesh.detail, mesh.close
    h = wide / 2
    w.box(mesh, mat, u - h, u + h, 0.0, high, 0.0, 0.05, "flrt")
    c = u - 0.12 * panel * wide
    w.rect(det, "ks_joint_paint", c - 0.56, c + 0.56, 0.0, 2.16, 0.052)
    for s in (-1, 1):
        w.rect(det, "ks_frame_metal", min(c + s * 0.01, c + s * 0.53), max(c + s * 0.01, c + s * 0.53), 0.02, 2.12, 0.056)
    p = c + panel * 0.78
    w.box(det, "ks_frame_metal", p - 0.1, p + 0.1, 0.85, 1.4, 0.05, 0.065, "flrtb")
    for y in (1.02, 1.16):
        K.disc(close, w, p, y, 0.068, 0.025, "kit_lamp")
    w.rect(close, "ks_board_dark", p - 0.06, p + 0.06, 1.24, 1.34, 0.067)


def booth(mesh, b, ctx, rng, vols):
    """The round booth: steel hoops, frosted panels, a clear band of windows under a flat ring of a roof."""
    c, n = (993.1, -123.8), 16
    W = K.at_point(c, X, tops=True)
    S, Fr = "ks_booth_steel", "ks_frost_panel"
    turn = 180 / n
    drum = lambda m, mat, r, y0, y1, cap=False: K.lathe(m, W, (0, y0, 0), [(r, 0), (r, y1 - y0)], mat, sides=n, turn=turn, back=True, caps=cap)
    for mat, r, y0, y1 in ((S, 1.26, 0.0, 0.3), (Fr, 1.23, 0.3, 0.92), (S, 1.27, 0.92, 1.06), (Fr, 1.23, 1.06, 1.24), (S, 1.27, 1.24, 1.32),
                           ("ks_window_glass_sheet", 1.22, 1.32, 2.12), (S, 1.27, 2.12, 2.34), (Fr, 1.23, 2.42, 2.93), (S, 1.27, 2.93, 3.0)):
        drum(mesh, mat, r, y0, y1)
        if mat == S:                                                             # the lips of the hoops
            for y, up in ((y0, False), (y1, True)):
                if y > 0:
                    ring = [(c[0] + r * math.cos(math.radians(turn + 360 * k / n)), c[1] + r * math.sin(math.radians(turn + 360 * k / n))) for k in range(n)]
                    hole = [(c[0] + 1.2 * math.cos(math.radians(turn + 360 * k / n)), c[1] + 1.2 * math.sin(math.radians(turn + 360 * k / n))) for k in range(n)]
                    mesh.detail.flat(S, [ring, hole[::-1]], y, up)
    K.lathe(mesh, W, (0, 2.34, 0), [(1.2, 0), (1.52, 0.01), (1.52, 0.08), (1.2, 0.09)], S, sides=n, turn=turn, back=True, caps=False)
    ring = [(c[0] + 1.24 * math.cos(math.radians(turn + 360 * k / n)), c[1] + 1.24 * math.sin(math.radians(turn + 360 * k / n))) for k in range(n)]
    mesh.flat("ks_roof_metal", [ring], 2.86)
    K.lathe(mesh, W, (0, 2.86, 0), [(1.2, 0.14), (1.2, 0.0)], S, sides=n, turn=turn, back=True, caps=False)
    box(mesh, "kit_white", c[0] - 0.55, c[0] + 0.35, c[1] - 0.4, c[1] + 0.4, 2.86, 3.4)
    for k in range(3):
        box(mesh.close, "kit_steel", c[0] - 0.56, c[0] + 0.36, c[1] - 0.41, c[1] + 0.41, 2.98 + k * 0.12, 3.02 + k * 0.12)
    for k in range(8):                                                           # mullions
        a = math.radians(45 * k + 22.5)
        p = (c[0] + 1.24 * math.cos(a), c[1] + 1.24 * math.sin(a))
        mesh.detail.box(S, p, (-math.sin(a), math.cos(a)), 0.035, 0.035, 0.3, 2.92, top_mat=S)
    a = 0.0                                                                      # the door, on the east side
    for s in (-1, 1):
        q = math.radians(22.5 * s)
        mesh.detail.box(S, (c[0] + 1.25 * math.cos(q), c[1] + 1.25 * math.sin(q)), (-math.sin(q), math.cos(q)), 0.06, 0.05, 0.0, 2.12, top_mat=S)
    mesh.close.box("kit_iron", (c[0] + 1.3, c[1] + 0.33), (0.0, 1.0), 0.015, 0.03, 0.95, 1.25, top_mat="kit_iron", bottom=True)
    mesh.detail.box("ks_joint_paint", (c[0] - 0.05, c[1] + 1.24), X, 0.42, 0.06, 1.24, 1.3, top_mat="ks_joint_paint", bottom=True)   # the counter
    solid(ctx, ring[::2], 3.0, inset=0.27)
    return 3.4


# ---- in front of the hotel -------------------------------------------------------------------------

def hotel_elevator(mesh, b, ctx, rng, vols):
    det, close = mesh.detail, mesh.close
    raw = G.oriented(vols[0].rings[0], True)
    grow = lambda o: G.offset_ring_var(raw, [o] * len(raw))
    body = raw
    n = len(raw)
    B, GL = "ks_bronze_metal", "ks_curved_glass_sheet"
    mesh.prism("ks_tan_granite", grow(0.06), 0.0, 0.6, "ks_tan_granite")
    mesh.prism(GL, body, 0.6, 3.85)
    for y0, y1, o in ((0.6, 0.72, 0.03), (3.75, 3.9, 0.05), (3.9, 4.12, 0.12), (4.12, 4.3, 0.2), (4.3, 4.4, 0.26)):
        mesh.prism(B, grow(o), y0, y1, B, bottom=y0 > 3)
    ring, y = grow(0.24), 4.4                                                    # the low dome
    c = G.ring_centroid(raw)
    for k, up in ((0.9, 0.14), (0.62, 0.3), (0.0, 0.4)):
        nxt = [(c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k) for p in grow(0.24)] if k else None
        for i in range(n):
            j = (i + 1) % n
            q = [pt(*ring[i], y), pt(*ring[j], y)] + ([pt(*nxt[j], 4.4 + up), pt(*nxt[i], 4.4 + up)] if nxt else [pt(*c, 4.4 + up)])
            mesh.face("ks_dome_metal", q)
        ring, y = nxt, 4.4 + up
    walls = [K.Wall(raw[i], raw[(i + 1) % n], tops=True) for i in range(n)]
    door = max(walls, key=lambda w: w.L if w.n[1] > 0.25 and w.n[0] > -0.35 else 0)
    for w in walls:
        for y in (1.35, 2.1, 2.85):
            w.box(det, B, 0, w.L, y - 0.03, y + 0.03, 0.0, 0.035, "ftb")
        for u in ([0.0] if w is door or w.L < 1.4 else [w.L * k / round(w.L / 0.8) for k in range(round(w.L / 0.8))]):
            w.box(det, B, u - 0.035, u + 0.035, 0.72, 3.75, -0.01, 0.045, "flr")
    wide = min(2.0, door.L - 0.1)
    w = door.out(0.07)
    portal(mesh, w, w.L / 2, wide, 2.42, panel=-1)
    w.box(mesh, "ks_door_metal", w.L / 2 - wide / 2, w.L / 2 + wide / 2, 2.42, 2.95, 0.0, 0.12, "flrtb")
    w.box(det, "ks_board_pale", w.L / 2 - wide / 2 + 0.12, w.L / 2 + wide / 2 - 0.12, 2.52, 2.85, 0.12, 0.13, "flrtb")
    solid(ctx, G.oriented(grow(0.06), True), 4.4)
    return 4.8


def finish(mesh, b, ctx, vols, top):
    """The way into the station in the hotel's wall, and the closed gate between that wall and the elevator."""
    if b.ref != HOTEL:
        return
    raw = G.oriented(vols[0].rings[0], True)
    c = (984.5, -153.5)
    walls = [w for w in (K.Wall(p, q, tops=True) for p, q in zip(raw, raw[1:] + raw[:1])) if w.n[1] > 0.7]
    dist = lambda w: G.point_seg_dist(c, w.a, w.b)[0]
    w = min(walls, key=dist).out(0.3)
    if not ctx.massing:                          # its own outline first: a recorded gate must not replace it
        ctx.record(raw, 0.0, top)
    u = (c[0] - w.a[0]) * w.eu[0] + (c[1] - w.a[1]) * w.eu[1]
    entrance(mesh, ctx, w, u)


HEAD = 4.75                     # m: top of the pale stone front, over the arched window


def entrance(mesh, ctx, w, u):
    det, close = mesh.detail, mesh.close
    ST, B = "ks_cast_stone", "ks_bronze_metal"
    a, z = u - 3.1, u + 3.1
    d, g = 0.34, 0.24                                                            # the stone and the window stand before the shops' front and its band
    w.box(mesh, ST, a, u - 1.7, 0.0, HEAD, 0.0, d, "flrt")
    w.box(mesh, ST, u + 1.7, z, 0.0, HEAD, 0.0, d, "flrt")
    # the wide window with a segment arch: stone round it, the glass set back
    spring, rise, hw = 4.0, 0.42, 1.7
    arch = [(u + hw * math.cos(math.radians(q)), spring + rise * math.sin(math.radians(q))) for q in range(0, 181, 20)]
    for (ua, ya), (ub, yb) in zip(arch, arch[1:]):
        w.face(mesh, ST, [(ub, yb, d), (ua, ya, d), (ua, HEAD, d), (ub, HEAD, d)])
        w.face(mesh, ST, [(ua, ya, d), (ub, yb, d), (ub, yb, g), (ua, ya, g)])
    w.face(mesh, ST, [(u - hw, HEAD, d), (u + hw, HEAD, d), (u + hw, HEAD, 0), (u - hw, HEAD, 0)])
    w.shape(mesh, "ks_curved_glass_sheet", [(u - hw, 3.2)] + [(u + hw, 3.2)] + arch, g)
    for x in (u - 0.57, u + 0.57):
        w.box(det, B, x - 0.035, x + 0.035, 3.2, spring + rise * 0.93, g, g + 0.05, "flr")
    w.box(det, B, u - hw, u + hw, spring - 0.14, spring - 0.07, g, g + 0.05, "ftb")
    for y in (0.75, 1.35, 1.95, 2.55, 3.15, 3.75, 4.35):                         # grooves in the stone
        for p, q in ((a, u - 1.7), (u + 1.7, z)):
            w.rect(close, "ks_granite", p, q, y - 0.012, y + 0.012, d + 0.003)
    w.box(det, ST, a - 0.05, z + 0.05, HEAD, HEAD + 0.14, 0.0, d + 0.12, "flrtb")
    # the way in: dark, warm lamps under its ceiling, a folding gate across it
    w.rect(mesh, DARK, u - 1.7, u + 1.7, 0.0, 2.7, 0.03)
    for x in (u - 0.9, u, u + 0.9):
        w.rect(det, "kit_lamp", x - 0.16, x + 0.16, 2.5, 2.58, 0.04)
    for s in (-1, 1):                                                            # the jambs
        q = [(u + 1.7 * s, 0, d), (u + 1.7 * s, 0, 0.03), (u + 1.7 * s, 2.7, 0.03), (u + 1.7 * s, 2.7, d)]
        w.face(mesh, B, q[::-1] if s < 0 else q)
    for k in range(5):
        x = u - 1.68 + 3.36 * k / 4
        w.box(mesh, IRON, x - 0.03, x + 0.03, 0.0, 2.7, 0.06, 0.12, "flr")
    for y in (0.1, 1.1, 2.3):
        w.box(det, IRON, u - 1.68, u + 1.68, y, y + 0.05, 0.07, 0.11, "ftb")
    for k in range(1, 26):
        x = u - 1.68 + 3.36 * k / 26
        w.rect(det, IRON, x - 0.01, x + 0.01, 0.12, 2.3, 0.09)
    # over it a bronze fascia bowed on plan, with a low curved metal roof
    bow = [(u - 2.0 + 4.0 * k / 8, 0.32 + 0.62 * math.sin(math.pi * k / 8)) for k in range(9)]
    for y0, y1, o in ((2.62, 2.74, 0.05), (2.74, 3.02, 0.0), (3.02, 3.1, 0.06)):
        w.plan(mesh, B, [(bow[0][0], 0.0)] + [(p, q + o) for p, q in bow] + [(bow[-1][0], 0.0)], y0, y1, top=True, bottom=True)
    for (p, q), (p1, q1) in zip(bow, bow[1:]):
        w.face(mesh, "ks_dome_metal", [(p, 3.1, q), (p1, 3.1, q1), (p1, 3.42, d), (p, 3.42, d)])
    w.box(det, "ks_board_green", u - 0.95, u + 0.95, 2.77, 2.99, 0.9, 0.955, "flrtb")
    # the closed gate in the gap between the elevator and the wall
    gate(mesh, ctx, w.at(u + 2.95, d), w.at(u + 2.95, 1.45), y1=1.5)
    ctx.record(G.oriented([w.at(u + 2.9, 0.2), w.at(u + 3.0, 0.2), w.at(u + 3.0, 1.45), w.at(u + 2.9, 1.45)], True), 0.0, 1.5)
