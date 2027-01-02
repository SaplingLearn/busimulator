"""The files of public/interiors (docs/plan-interiors.md, "File formats"). src/interiors-data.js reads them."""
import gzip
import json
import math

from closeup.land import DOWN

LEVEL = {**DOWN, "way/316156067": 0.92}                      # how far under or over the avenue the ground of a whole inside lies: the lobby on the hotel's deck (src/hojo-data.js)

from ._builder import NEXT, OUTDOORS, holes_out, without
from ._materials import GLOW, KINDS, M, hex_rgb
from ._mesh import convex

UNIT, KIT_UNIT = 0.002, 0.0005
NONE = 0xFFFF
MOST, MOST_LARGE = 400_000, 700_000          # bytes a file; the second for the largest buildings
LARGE = {"way/1007090939", "way/130209090", "way/130209089", "way/102384832", "way/29650741", "way/93458629", "way/256604722"}


def most(ref):
    """How many bytes the file of a building may have. tools/test_interiors.mjs has the same list."""
    return MOST_LARGE if ref in LARGE else MOST


class Table:
    """The materials a file uses, in the order they came."""

    def __init__(self, mats):
        self.mats, self.names, self.at = mats, [], {}

    def __call__(self, name):
        i = self.at.get(name)
        if i is None:
            if name not in self.mats:
                if not name.startswith("#"):
                    raise KeyError(f"no material {name!r}")
                c, _, kind = name.partition("/")
                self.mats[name] = M(hex_rgb(c), kind or "plain", gloss=0.12)
            i = self.at[name] = len(self.names)
            self.names.append(name)
        return i

    def values(self):
        out = []
        for n in self.names:
            m = self.mats[n]
            slot = 2 if n.endswith("_tint2") else 1 if n.endswith("_tint") else 0
            out.append(["#%02x%02x%02x" % m.rgb, KINDS.index(m.kind), m.scale, m.tone, m.gloss, m.glow, GLOW.index(m.glow_on), slot])
        return out

    def glass(self, name):
        return name in self.mats and self.mats[name].kind == "glass"


class Quads:
    """Columns of quads. A triangle is a quad whose last two corners are the same."""

    def __init__(self, table, unit):
        self.table, self.unit = table, unit
        self.pos, self.mat, self.surf, self.shade = [], [], [], []

    def __len__(self):
        return len(self.mat)

    def add(self, pts, mat, shade=None, surf=NONE):
        k = self.unit
        # (to three places first: a corner that lies on half a step, worked out in two ways, came to lie on two steps, 3 mm of gap from floor to ceiling)
        q = [tuple(math.floor(round(c / k, 3) + 0.5) for c in p) for p in pts]
        if any(x > 32767 or x < -32767 or y > 32767 or y < -32767 or z > 32767 or z < -32767 for x, y, z in q):
            raise ValueError(f"a corner is out of range: {pts}")
        s = [255] * len(q) if shade is None else [max(0, min(255, round(255 * x))) for x in shade]
        if len(q) == 4 and q[3] == q[0]:
            q, s = q[:3], s[:3]
        elif len(q) == 4 and any(q[i] == q[i + 1] for i in range(3)):
            i = next(i for i in range(3) if q[i] == q[i + 1])
            q, s = q[:i] + q[i + 1:], s[:i] + s[i + 1:]
        if len(set(q)) < 3:
            return
        if len(q) == 3:
            q, s = q + [q[2]], s + [s[2]]
        while len(q) > 4:                        # a convex piece with more corners (a room with a bow): a fan of quads
            self._put(q[:4], mat, s[:4], surf)
            q, s = [q[0]] + q[3:], [s[0]] + s[3:]
            if len(q) == 3:
                q, s = q + [q[2]], s + [s[2]]
        self._put(q, mat, s, surf)

    def _put(self, q, mat, s, surf):
        self.pos.append(q)
        self.mat.append(self.table(mat))
        self.surf.append(surf)
        self.shade.append(s)

    def columns(self, name):
        """[(name, bytes)]: corner 0 against the quad before, 1 and 2 against the corner before, 3 against the parallelogram."""
        ds = [[] for _ in range(12)]
        last = (0, 0, 0)
        for a, b, c, d in self.pos:
            for i in range(3):
                ds[i].append(a[i] - last[i])
                ds[3 + i].append(b[i] - a[i])
                ds[6 + i].append(c[i] - b[i])
                ds[9 + i].append(0 if c == d else d[i] - (a[i] + c[i] - b[i]))
            last = a
        out = [(name + "p", split([zigzag(x) for d in ds for x in d])), (name + "m", bytes(x & 255 for x in self.mat)), (name + "f", bytes(1 if q[2] == q[3] else 0 for q in self.pos))]
        out.append((name + "s", bytes(s[i] for i in range(4) for s in self.shade)))
        if max(self.mat, default=0) > 255:
            out.append((name + "h", bytes(x >> 8 for x in self.mat)))
        if any(x != NONE for x in self.surf):
            out.append((name + "u", split(self.surf)))
        return out


def zigzag(x):
    x = (x + 32768) % 65536 - 32768
    return (x << 1) ^ (x >> 15) & 0xFFFF if x >= 0 else ((-x) << 1) - 1


def split(v):
    """16-bit numbers: all the low bytes, then all the high ones."""
    return bytes(x & 255 for x in v) + bytes(x >> 8 & 255 for x in v)


def pack(magic, head, cols):
    head = dict(head, cols=[[n, len(b)] for n, b in cols])
    j = json.dumps(head, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    raw = magic + len(j).to_bytes(4, "little") + j + b"".join(b for _, b in cols)
    return gzip.compress(raw, 9, mtime=0)


def r3(x):
    x = round(float(x), 3)
    return int(x) if x == int(x) else x


# ---- the kit --------------------------------------------------------------------------------------

def put_part(q, faces):
    """[first quad, how many, how many see-through ones after them] of a part's faces."""
    first = len(q)
    for f, m, s in faces:
        if not q.table.glass(m):
            q.add(f, m, s)
    mid = len(q)
    for f, m, s in faces:
        if q.table.glass(m):
            q.add(f, m, s)
    return [first, mid - first, len(q) - mid]


def part_row(n, p, at):
    """A part's row in a file. at: near and far, as put_part() gives them."""
    return [n, ("floor", "wall", "ceiling").index(p.mount), *at[0], *at[1], [r3(x) for x in p.box_], [[r3(x) for x in s] for s in p.solids], [[r3(x) for x in l] for l in p.lights]]


def kit_file(parts, names, mats):
    """kit.bin with these parts. parts: {name: KitPart}."""
    table = Table(mats)
    q, rows = Quads(table, KIT_UNIT), []
    for n in names:
        p = parts[n]
        rows.append(part_row(n, p, [put_part(q, p.faces), put_part(q, p.far.faces)]))
    return pack(b"BKT1", {"unit": KIT_UNIT, "mats": table.values(), "names": table.names, "parts": rows}, q.columns("q")), len(q)


# ---- one building ---------------------------------------------------------------------------------

def shell(I):
    """The rooms' own faces: floors, ceilings, walls with their holes, skirtings. Fills r.shell."""
    for r in I.rooms:
        faces = []
        pieces = convex(r.ring)
        for v in r.floor_voids:
            pieces = without(pieces, v)
        for p in pieces:
            faces.append(([(u, r.y, -v) for u, v in p], r.o["floor"], 0))
        top = r.y + r.h
        if r.o["ceil"]:
            pieces = convex(r.ring)
            for v in r.ceil_voids:
                pieces = without(pieces, v)
            for p in pieces:
                faces.append(([(u, top, -v) for u, v in reversed(p)], r.o["ceil"], 1))
        dado = r.o["dado"]
        for e in range(len(r.ring)):
            a, b, L, d, n = r.edge(e)
            mat = next((m for k, m in r.o["walls"].items() if k == e or isinstance(k, str) and _faces(k, n)), r.o["wall"])
            holes = [o[:4] for o in r.openings[e]]
            P = lambda t, y, z=0.0: (a[0] + d[0] * t + n[0] * z, y, -(a[1] + d[1] * t + n[1] * z))
            bands = [(r.y, top, mat)] if not dado else [(r.y, r.y + dado[1], dado[0]), (r.y + dado[1], top, mat)]
            for y0, y1, m in bands:
                for t0, t1, q0, q1 in holes_out(0, L, y0, y1, holes):
                    faces.append(([P(t1, q0), P(t0, q0), P(t0, q1), P(t1, q1)], m, 2 + e))
            low = sorted((o[0], o[1], o[4].kind) for o in r.openings[e] if o[2] < r.y + 0.12)
            t = 0.0
            runs = []
            for t0, t1, kind in low:
                c = 0.075 if kind != "window" else 0.0
                runs.append((t, t0 - c))
                t = max(t, t1 + c)
            runs.append((t, L))
            for t0, t1 in runs:
                if t1 - t0 < 0.02:
                    continue
                if r.o["skirting"]:
                    s, h, w = r.o["skirting"], 0.11, 0.014
                    r.trim.quad(s, P(t1, r.y, w), P(t0, r.y, w), P(t0, r.y + h, w), P(t1, r.y + h, w))
                    r.trim.quad(s, P(t1, r.y + h, w), P(t0, r.y + h, w), P(t0, r.y + h, 0), P(t1, r.y + h, 0))
                    r.trim.quad(s, P(t0, r.y, w), P(t0, r.y, 0), P(t0, r.y + h, 0), P(t0, r.y + h, w))
                    r.trim.quad(s, P(t1, r.y, 0), P(t1, r.y, w), P(t1, r.y + h, w), P(t1, r.y + h, 0))
            if r.o["crown"]:
                s, h, w = r.o["crown"], 0.09, 0.07
                r.trim.quad(s, P(L, top - h, 0.012), P(0, top - h, 0.012), P(0, top, w), P(L, top, w))
                r.trim.quad(s, P(L, top - h, 0), P(0, top - h, 0), P(0, top - h, 0.012), P(L, top - h, 0.012))
            if dado:
                y, w = r.y + dado[1], 0.02
                for t0, t1, q0, q1 in holes_out(0, L, y - 0.03, y + 0.02, [(h[0] - (0.075 if h[2] < y - 0.2 else 0.0), h[1] + (0.075 if h[2] < y - 0.2 else 0.0), h[2], h[3]) for h in holes]):
                    if q1 - q0 > 0.049:
                        r.trim.quad(dado[0], P(t1, q0, w), P(t0, q0, w), P(t0, q1, w), P(t1, q1, w))
                        r.trim.quad(dado[0], P(t1, q1, w), P(t0, q1, w), P(t0, q1, 0), P(t1, q1, 0))
                        r.trim.quad(dado[0], P(t0, q0, w), P(t1, q0, w), P(t1, q0, 0), P(t0, q0, 0))
        r.shell = faces + r.shell


def _faces(wall, n):
    from ._builder import FACES
    w = FACES.get(wall)
    return w and n[0] * w[0] + n[1] * w[1] > 0.75


def o_w(p):
    """The width of an opening of the file."""
    return math.dist(p[3:5], p[5:7])


def links_of(raw):
    """The ways into other buildings of a file that is there already: as in the counts of building_file()."""
    j = json.loads(raw[8:8 + int.from_bytes(raw[4:8], "little")])
    return [(to, x, z, j["ports"][k][11], j["ports"][k][12] - j["ports"][k][11], o_w(j["ports"][k])) for k, to, x, z in j.get("links", ())]


def _moved(A, B, d):
    """The points of A stand d further on in B, to 3 mm."""
    return len(A) == len(B) and all(abs(q[i] - p[i] - d[i]) < 0.003 for p, q in zip(A, B) for i in range(3))


def _faces_moved(A, B, d):
    return len(A) == len(B) and all(f[1] == g[1] and f[2] == g[2] and _moved(f[0], g[0], d) for f, g in zip(A, B))


def repeats(I):
    """Rooms that are another one over again, somewhere else: [(the room it is like, how far from it)] of every room.
    The same means: walls, openings, finishes, lamps and furniture (its colours may differ). Such a room is
    stored, lit and kept on the graphics card once, however many floors or neighbours have it."""
    ports, pieces, lamps = ({r.i: [] for r in I.rooms} for _ in range(3))
    for o in I.ports:
        for r, side in ((o.a, 0), (o.b, 1)):
            if r is not None:
                pts = [(u, y, -v) for u, v in (*o.pa, *o.pb) for y in (o.y0, o.y1)]
                ports[r.i].append((pts, (o.kind, side, o.state, o.link, o.light, o.b is None, tuple(x[0] for x in o.leaves)), None))
    for p in I.placed:
        pieces[p["room"].i].append(([(p["u"], p["y"], -p["v"])], (p["part"], round(p["rot"], 1)), None))
    for r, u, y, v, w in I.lamps:
        lamps[r.i].append(([(u, y, -v)], w, None))
    seen, out = {}, []
    for r in I.rooms:
        at = (r.ring[0][0], r.y, -r.ring[0][1])
        o = r.o
        key = (len(r.ring), round(r.h, 2), o["floor"], o["wall"], o["ceil"], o["lamps"], len(r.shell), len(r.trim.faces), len(r.mesh.faces), tuple(p[1][0] for p in ports[r.i]), tuple(p[1][0] for p in pieces[r.i]))
        for q, was in seen.get(key, ()):
            d = tuple(a - b for a, b in zip(at, was))
            if (_moved([(u, q.y, -v) for u, v in q.ring], [(u, r.y, -v) for u, v in r.ring], d) and _faces_moved(ports[q.i], ports[r.i], d) and _faces_moved(pieces[q.i], pieces[r.i], d) and _faces_moved(lamps[q.i], lamps[r.i], d)
                    and _faces_moved([(p, m, k) for p, m, k in q.shell], [(p, m, k) for p, m, k in r.shell], d) and _faces_moved(q.trim.faces, r.trim.faces, d) and _faces_moved(q.mesh.faces, r.mesh.faces, d)):
                out.append((q.i, d))
                break
        else:
            if not any(isinstance(k, tuple) for _, _, k in r.shell) and not any(p[1][3] for p in ports[r.i]):
                seen.setdefault(key, []).append((r, at))
            out.append((r.i, (0.0, 0.0, 0.0)))
    return out


def in_rows(items):
    """Furniture [(part, x, y, z, turn, room, tint, tint2)] in whole units, one after the other -> [(the first, how many,
    place of the last)]: seats, stacks and beds in even rows are stored once, to one unit of the grid."""
    out, i = [], 0
    while i < len(items):
        a, n = items[i], 1
        same = lambda b: b[0] == a[0] and b[4:] == a[4:]
        if i + 2 < len(items) and same(items[i + 1]) and same(items[i + 2]):
            most = next((k for k in range(1, len(items) - i) if not same(items[i + k])), len(items) - i)
            step = [q - p for p, q in zip(a[1:4], items[i + 1][1:4])]
            while n < most and all(abs(items[i + n][1 + j] - a[1 + j] - step[j] * n) <= 1 + 0.5 * n for j in range(3)):
                n += 1
            even = lambda n: all(abs(math.floor(a[1 + j] + (items[i + n - 1][1 + j] - a[1 + j]) * k / (n - 1) + 0.5) - items[i + k][1 + j]) <= 1 for k in range(n) for j in range(3))
            while n > 2 and not even(n):
                n -= 1
            if n < 3:
                n = 1
        out.append((a, n, items[i + n - 1][1:4]))
        i += n
    return out


def building_file(I, mats):
    b = I.b
    shell(I)
    like = repeats(I)
    table = Table(mats)
    size = max(b.W, b.D, 20.0) + 6
    unit = max(UNIT, math.ceil(size / 32767 * 1e4) / 1e4)
    q = Quads(table, unit)
    base, n = [], 0
    for r in I.rooms:
        base.append(n)
        n += 2 + len(r.ring) if like[r.i][0] == r.i else 0
    extra = n
    runs, sheets, moves, stored = [], [], [], {}

    def move(d):
        d = [r3(x) for x in d]
        if d not in moves:
            moves.append(d)
        return moves.index(d) + 1

    def run(faces, rooms):
        """faces: (points, material, shade, surface). What was drawn before between rooms like these is only named again."""
        (ca, da), (cb, db) = like[rooms[0]], like[rooms[1]]
        key = (ca, cb, *(round(y - x, 2) for x, y in zip(da, db)), len(faces))
        for d0, before, mine, glass in stored.get(key, ()):
            d = [x - y for x, y in zip(da, d0)]
            if _faces_moved(before, faces, d):
                if mine:
                    runs.append([*mine, *rooms, move(d)])
                if glass:
                    sheets.append((glass, rooms, move(d)))
                return
        a, glass = len(q), []
        for p, m, s, k in faces:
            if table.glass(m):
                glass.append((p, m, s, k))
            else:
                q.add(p, m, s, k)
        if len(q) > a:
            runs.append([a, len(q) - a, *rooms])
        if glass:
            sheets.append((glass, rooms, 0))
        if faces:
            stored.setdefault(key, []).append((da, faces, [a, len(q) - a] if len(q) > a else None, glass))

    def surf(r, k):
        return extra + k[1] if isinstance(k, tuple) else base[r.i] + k
    for r in I.rooms:
        run([(p, m, None, surf(r, k)) for p, m, k in r.shell] + [(p, m, s, NONE) for p, m, s in r.trim.faces + r.mesh.faces], (r.i, r.i))
    ports, doors, links = [], [], []
    pidx = {}
    parts = []

    def part(name):
        if name not in pidx:
            pidx[name] = len(parts)
            parts.append(name)
        return pidx[name]
    for o in I.ports:
        a, c = o.a.i, o.b.i if o.b else NEXT if o.link else OUTDOORS
        run([(tuple(o.model(p) for p in f), m, s, NONE) for f, m, s in o.trim.faces], (a, a if c < 0 else c))
        if o.kind in ("sign",):
            continue
        k = len(ports)
        ports.append([("open", "door", "entry", "window", "lift", "shut").index(o.kind), a, c, *[r3(x) for p in (*o.pa, *o.pb) for x in p], r3(o.y0), r3(o.y1)] + ([r3(o.light)] if o.light != 1 else []))
        if o.link:
            m = b.world((o.pb[0][0] + o.pb[1][0]) / 2, (o.pb[0][1] + o.pb[1][1]) / 2)
            links.append([k, o.link, r3(m[0]), r3(m[1])])
        if o.leaves:
            f = math.atan2((o.turned or o.n)[0], -(o.turned or o.n)[1])          # the way the opening's frame faces
            L = []
            for name, x, z, left, to_a, sign in o.leaves:
                p = o.model((x, o.hole[0] if o.hole else o.y0, z))
                slide = name.startswith("~slide")
                full = name if slide else f"{name}|{'L' if sign > 0 else 'R'}"
                t = f if slide or not to_a else f + math.pi
                dx = sign * o.w / 2 if slide else 0
                e = o.model((x + dx, o.y0, z)) if slide else None
                L.append([part(full), r3(p[0]), r3(p[1]), r3(p[2]), round(t % (2 * math.pi), 5), sign] + ([r3(e[0] - p[0]), r3(e[2] - p[2])] if slide else []))
                if name.startswith("~front"):
                    L[-1] += [0, 0, r3(I.fronts[full][1])]
            doors.append([k, ("auto", "open", "shut").index(o.state), L] + ([r3(o.face), r3(o.hole[0]), r3(o.hole[1])] + ([r3(v) for v in (o.cover, o.pad, o.lift)] if o.pad or o.lift else [r3(o.cover)] if o.cover else []) if o.hole else []))
    for m, rooms in I.stair_runs:
        run([(p, c, s, NONE) for p, c, s in m.faces], (rooms[0].i, rooms[-1].i))
    ng = len(q)
    glass, at = [], {}
    for faces, rooms, d in sheets:
        if not d:
            a = len(q)
            for p, m, s, k in faces:
                q.add(p, m, s, k)
            at[id(faces)] = [a, len(q) - a]
        glass.append([*at[id(faces)], *rooms] + ([d] if d else []))
    tints, tidx = [], {}

    def tint(c):
        if not c:
            return 0
        if c not in tidx:
            tints.append(c)
            tidx[c] = len(tints)
        return tidx[c]
    pl = sorted(I.placed, key=lambda p: p["room"].i)
    cols = q.columns("q")
    # rot 0 faces the street: the part's +z is the model's +z there (Z = -v)
    pieces = in_rows([(part(p["part"]), round(p["u"] / unit), round(p["y"] / unit), round(-p["v"] / unit), round(p["rot"] / 360 * 65536) & 0xFFFF, p["room"].i, tint(p["tint"]), tint(p["tint2"])) for p in pl])
    cols += [("i" + k, split([a[j] & 0xFFFF for a, _, _ in pieces])) for j, k in enumerate("ixyztrcd")]
    if any(n > 1 for _, n, _ in pieces):
        cols += [("in", split([n for _, n, _ in pieces]))] + [("j" + k, split([z[j] & 0xFFFF for _, n, z in pieces if n > 1])) for j, k in enumerate("xyz")]
    # the leaves of its front doors, to half a millimetre, like the kit's parts
    fine, own = Quads(table, KIT_UNIT), []
    for n in sorted(I.fronts):
        p = I.fronts[n][0]
        own.append(part_row(n, p, [put_part(fine, p.faces), [0, 0, 0]]))
    if own:
        cols += fine.columns("f")
    again = [[i, j, move(d)] for i, (j, d) in enumerate(like) if j != i]
    ks = sorted(I.floors)
    ring = lambda r: [r3(x) for p in r for x in p]
    head = {"v": 1, "ref": b.ref, "unit": unit, "x": round(b.x, 3), "z": round(b.z, 3), "yaw": round(b.yaw, 6), **({"down": LEVEL[b.ref]} if b.ref in LEVEL else {}), "quads": len(q), "opaque": ng, "placed": len(pieces),
            "mats": table.values(), "names": table.names, "parts": parts, "tints": tints,
            **({"own": own, "fine": KIT_UNIT} if own else {}),
            "floors": [[k, r3(I.floors[k][0]), r3(I.floors[k][1]), I.floors[k][2]] for k in ks],
            "rooms": [[ks.index(r.k), r.name, r.o["use"], r3(r.y), r3(r.h), 1 if r.o["lamps"] == "always" else 0, ring(r.ring), [[r3(x) for x in v] for v in r.floor_voids], [[r3(x) for x in v] for v in r.ceil_voids],
                       *[r3(sum(mats[r.o[m] or "ceiling_white"].rgb) / 765) for m in ("floor", "wall", "ceil")]] for r in I.rooms],
            "ports": ports, "doors": doors, "links": links, "runs": runs, "glass": glass, "like": again, "moves": moves,
            "walks": [[("flight", "landing", "platform").index(k), r3(y0), r3(y1), ring(p), [round(x, 5) for x in d] if d else 0] for p, y0, y1, d, k in I.walks],
            "solids": [[r3(y0), r3(y1), ring(p)] for p, y0, y1, _ in I.solids],
            "lamps": [[r.i, r3(u), r3(y), r3(v), r3(w)] for r, u, y, v, w in I.lamps],
            "lifts": [[n, [[ks.index(k), c.i] for k, c in cars]] for n, cars in I.lifts],
            "voids": [[lo.i, hi.i, *[r3(x) for x in v]] for lo, hi, v in I.voids],
            "extra": [[r.i, *[r3(x) for v in vs for x in v]] for r, *vs in I.extra]}
    entries = []
    for i, p in enumerate(ports):
        if p[0] != 2:
            continue
        o = [o for o in I.ports if o.kind != "sign"][i]
        D = o.facade
        c = ((o.pb[0][0] + o.pb[1][0]) / 2, (o.pb[0][1] + o.pb[1][1]) / 2)
        x, z = b.world(*c)
        # the world yaw one looks at walking out of the door
        n = (-o.n[0], -o.n[1])
        q0 = b.world(c[0] + n[0], c[1] + n[1])
        yaw = math.atan2(-(q0[0] - x), -(q0[1] - z))
        entries.append([round(x, 3), round(o.y0 + LEVEL.get(b.ref, 0), 3), round(z, 3), round(yaw, 5), r3(o.w), r3(o.y1 - o.y0), r3(D.run), i])
    stats = {"quads": len(q), "tris": sum(1 if a[2] == a[3] else 2 for a in q.pos), "placed": len(pl), "rooms": len(I.rooms), "same": sum(j != i for i, (j, _) in enumerate(like)), "links": [(to, x, z, ports[k][11], ports[k][12] - ports[k][11], o_w(ports[k])) for k, to, x, z in links]}
    return pack(b"BIN1", head, cols), entries, parts, stats
