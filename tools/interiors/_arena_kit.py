"""Materials and furniture of arena.py: the rows of seats, steps, trusses, lights. No name, crest or advertisement on anything."""
from ._materials import M

RED, WHITE, DARK = "#a3202c", "#e8e6e0", "#2c2e33"

MATERIALS = {
    "arena_tread": M((126, 125, 121), "concrete"), "arena_riser": M((104, 103, 100), "concrete"), "arena_aisle": M((142, 140, 134), "concrete"), "arena_nose": M((214, 176, 52)),
    "arena_wall": M((150, 150, 148), "plaster"), "arena_wall_up": M((128, 130, 134), "plaster"), "arena_band": M((150, 32, 42), gloss=0.1), "arena_deck": M((70, 72, 76), "boards", 0.9, 0.05),
    "arena_truss": M((198, 200, 200), gloss=0.1), "arena_black": M((28, 29, 32), gloss=0.15), "arena_rail": M((172, 176, 178), "metal", gloss=0.5),
    "arena_seat": M((146, 28, 42), gloss=0.2), "arena_seat_pan": M((118, 22, 34), gloss=0.2), "arena_seat_arm": M((44, 45, 48), gloss=0.2),
    "arena_ice": M((226, 236, 242), "concrete", 3.0, gloss=0.55), "arena_line_red": M((196, 44, 52), gloss=0.4), "arena_line_blue": M((44, 74, 150), gloss=0.4), "arena_crease": M((150, 196, 226), gloss=0.4),
    "arena_board": M((240, 241, 240), gloss=0.35), "arena_kick": M((226, 190, 60), gloss=0.3), "arena_cap": M((156, 30, 40), gloss=0.3), "arena_glass": M((214, 226, 228), "glass", gloss=0.5),
    "arena_rubber": M((52, 53, 56), "carpet"), "arena_floor": M((206, 200, 184), "terrazzo", gloss=0.4), "arena_floor_red": M((176, 36, 44), "terrazzo", gloss=0.35), "arena_grey": M((88, 90, 94), "terrazzo", gloss=0.35),
    "arena_stone": M((186, 158, 134), "block", gloss=0.1), "arena_metal": M((150, 154, 160), "metal", gloss=0.45), "arena_frame": M((228, 226, 218), gloss=0.2), "arena_lime": M((206, 204, 150), "plaster"), "arena_red": M((190, 34, 46), gloss=0.15),
    "arena_greyblock": M((84, 86, 90), "block", gloss=0.15), "arena_drape": M((20, 20, 22), "carpet"), "arena_bronze": M((116, 92, 66), gloss=0.4), "arena_stair": M((186, 178, 160), "terrazzo", gloss=0.25), "arena_blind": M((226, 230, 230), glow=0.9, glow_on="day"),
    "arena_brown": M((74, 60, 52), "carpet"), "arena_joint2": M((70, 72, 76)), "arena_umber": M((64, 38, 30), "wood", gloss=0.25),
    "arena_block": M((214, 211, 202), "block"), "arena_panel": M((196, 142, 88), "wood", gloss=0.25), "arena_joint": M((138, 96, 56)), "arena_maple": M((192, 140, 88), "wood", gloss=0.3), "arena_tile": M((206, 206, 200), "tile", 0.3, 0.03, 0.3),
    "arena_carpet": M((86, 40, 46), "carpet"), "arena_white": M((238, 237, 232), gloss=0.1), "arena_ink": M((44, 44, 48)), "arena_glow": M((255, 246, 226), glow=1.0, glow_on="always"),
    "arena_screen": M((40, 66, 104), glow=0.8, glow_on="screen"), "arena_screen_red": M((190, 44, 52), glow=0.8, glow_on="screen"), "arena_screen_pale": M((226, 230, 234), glow=0.8, glow_on="screen"),
    "arena_lamp": M((250, 252, 255), glow=1.0, glow_on="always"), "arena_blue": M((38, 72, 132), "block", gloss=0.2), "arena_step": M((70, 72, 76), "metal", gloss=0.4),
}
CHUNK = 8                                                # at most so many seats in one part


def parts(K):
    for n in range(1, CHUNK + 1):
        _seats(K, n)
    _step(K)
    _truss(K, "arena_truss_long", 28.4)
    _truss(K, "arena_truss_short", 25.2)
    p = K.part("arena_light", "ceiling", "lamp")          # a field of white lamps over the ice
    p.box("arena_black", -0.6, -0.16, -0.3, 0.6, 0, 0.3)
    p.quad("arena_lamp", (-0.55, -0.165, -0.26), (0.55, -0.165, -0.26), (0.55, -0.165, 0.26), (-0.55, -0.165, 0.26))
    p.light(0, -0.5, 0, 26.0)
    p.far.quad("arena_lamp", (-0.55, -0.165, -0.26), (0.55, -0.165, -0.26), (0.55, -0.165, 0.26), (-0.55, -0.165, 0.26))
    p.far.box("arena_black", -0.6, -0.16, -0.3, 0.6, 0, 0.3, "+y-y")
    p = K.part("arena_banner", "ceiling", "")              # cloth hung from the roof: plain stripes
    for m in (p, p.far):
        m.sheet("fabric_tint", (-0.75, -2.9, 0), (0.75, -2.9, 0), (0.75, 0, 0), (-0.75, 0, 0))
    for z in (0.006, -0.006):
        for a, b in ((-2.6, -2.35), (-0.6, -0.35)):
            q = ((-0.75, a, z), (0.75, a, z), (0.75, b, z), (-0.75, b, z))
            p.quad("arena_white", *(q if z > 0 else q[::-1]))
    p.tint("fabric_tint")
    p = K.part("arena_wheel_place", "floor", "")           # a place for a wheelchair: a painted square and a folding chair beside it
    p.box("arena_line_blue", -0.75, 0.0, -0.6, 0.2, 0.004, 0.65, "-x+x-z+z")
    p.box("arena_white", -0.68, 0.004, -0.53, 0.13, 0.006, 0.58, "-x+x-z+z")
    p.box("arena_seat_arm", 0.32, 0.43, -0.2, 0.74, 0.46, 0.2)
    p.box("arena_seat_arm", 0.32, 0.55, -0.24, 0.74, 0.82, -0.215)
    for x in (0.33, 0.71):
        for z in (-0.2, 0.18):
            p.box("arena_rail", x, 0, z, x + 0.02, 0.43, z + 0.02)
    p.solid(0.3, -0.26, 0.76, 0.22, 0.85)


def _seats(K, n):
    """n folding seats side by side, tipped up; z = 0 is the back edge of the tread, +z towards the ice."""
    from ._arena_plan import SEAT as W
    p = K.part(f"arena_seats_{n}", "wall", "seat")
    f = p.far
    x0 = -n * W / 2
    for k in range(n):
        a = x0 + k * W
        c = a + W / 2
        r = W / 2 - 0.025
        # the back leans: its foot stands 5 cm further forward
        A, B, C, D = (c - r, 0.36, 0.15), (c + r, 0.36, 0.15), (c + r, 0.84, 0.09), (c - r, 0.84, 0.09)
        a_, b_, c_, d_ = [(x, y, z - 0.045) for x, y, z in (A, B, C, D)]
        p.quad("arena_seat", A, B, C, D)
        p.quad("arena_seat", b_, a_, d_, c_)
        p.quad("arena_seat", D, C, c_, d_)
        q = 0.02
        E, F, G, H = (c - r + q, 0.40, 0.24), (c + r - q, 0.40, 0.24), (c + r - q, 0.80, 0.205), (c - r + q, 0.80, 0.205)
        p.quad("arena_seat_pan", E, F, G, H)
        p.quad("arena_seat_pan", H, G, (G[0], G[1], 0.16), (H[0], H[1], 0.16))
        p.quad("arena_seat_pan", (E[0], E[1], 0.17), E, H, (H[0], H[1], 0.16))
        p.quad("arena_seat_pan", F, (F[0], F[1], 0.17), (G[0], G[1], 0.16), G)
        f.quad("arena_seat", (c - r, 0.38, 0.21), (c + r, 0.38, 0.21), (c + r, 0.84, 0.15), (c - r, 0.84, 0.15))
        f.quad("arena_seat", (c + r, 0.38, 0.12), (c - r, 0.38, 0.12), (c - r, 0.84, 0.05), (c + r, 0.84, 0.05))
    f.quad("arena_seat", (x0 + 0.02, 0.84, 0.15), (-x0 - 0.02, 0.84, 0.15), (-x0 - 0.02, 0.84, 0.05), (x0 + 0.02, 0.84, 0.05))
    for k in range(n + 1):
        x = x0 + k * W
        p.box("arena_seat_arm", x - 0.018, 0.0 if k % 2 == 0 else 0.5, 0.08, x + 0.018, 0.62, 0.30, "-y+x-z" if k < n else "-y-z")
    p.solid(x0, 0.0, -x0, 0.26, 1.0)  # (so that whoever comes along the row keeps clear of those who have stepped back)


def _step(K):
    """The half step in an aisle, its nose painted; z = 0 lies against the next riser."""
    from ._arena_plan import AISLE, RISE
    p = K.part("arena_step", "wall", "")
    w, h, d = AISLE / 2, RISE / 2, 0.40
    p.box("arena_aisle", -w, 0, 0, w, h, d, "-z")
    p.quad("arena_nose", (-w, h - 0.045, d + 0.002), (w, h - 0.045, d + 0.002), (w, h, d + 0.002), (-w, h, d + 0.002))
    p.quad("arena_nose", (-w, h + 0.002, d), (w, h + 0.002, d), (w, h + 0.002, d - 0.05), (-w, h + 0.002, d - 0.05))
    p.far.quad("arena_aisle", (-w, 0, d), (w, 0, d), (w, h, d), (-w, h, d))
    p.far.quad("arena_nose", (-w, h, d), (w, h, d), (w, h, d - 0.09), (-w, h, d - 0.09))
    p.far.quad("arena_aisle", (-w, h, d - 0.09), (w, h, d - 0.09), (w, h, 0), (-w, h, 0))


def arch(t):
    """How high the roof's deck lies t metres from the middle line (the same curve as the white roof outside)."""
    return 14.3 + 4.6 * (1 - (t / 33) ** 2)


def _truss(K, name, half):
    """Half a bow truss across the bowl, from the middle (x = -half / 2) to its end; the other half is the same one turned round. y = 0
    is the top of the room."""
    from ._arena_plan import TRUSS_FOOT, TOP
    p = K.part(name, "ceiling", "")
    mat = "arena_truss"
    foot = TRUSS_FOOT - TOP
    n = 6
    xs = [half * k / n for k in range(n + 1)]
    top = lambda x: arch(x) - 0.35 - TOP

    def beam(m, a, b, r, far):
        a, b = (a[0] - half / 2, a[1]), (b[0] - half / 2, b[1])
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = (dx * dx + dy * dy) ** 0.5
        nx, ny = -dy / L * r, dx / L * r
        c = [(a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny), (a[0] - nx, a[1] - ny)]
        P = lambda q, z: (q[0], q[1], z)
        m.quad(mat, P(c[3], r), P(c[2], r), P(c[1], r), P(c[0], r))
        m.quad(mat, P(c[0], -r), P(c[1], -r), P(c[2], -r), P(c[3], -r))
        if not far or ny > 0:
            m.quad(mat, P(c[3], -r), P(c[2], -r), P(c[2], r), P(c[3], r))
        if not far:
            m.quad(mat, P(c[1], -r), P(c[0], -r), P(c[0], r), P(c[1], r))
    for m, far in ((p, False), (p.far, True)):
        beam(m, (0, foot), (half, foot), 0.16, far)
        for a, b in zip(xs, xs[1:]):
            beam(m, (a, top(a)), (b, top(b)), 0.16, far)
            beam(m, (a, foot), (b, top(b)), 0.08, far)
        for x in xs[1:-1]:
            beam(m, (x, foot), (x, top(x)), 0.09, far)
    beam(p, (0, foot), (0, top(0)), 0.09, False)
