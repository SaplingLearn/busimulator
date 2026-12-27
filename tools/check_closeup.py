#!/usr/bin/env python3
"""Check the close-up geometry of the buildings (docs/plan-realism-pass.md) without writing anything.

    python3 tools/check_closeup.py                     every building; about 25 s
    python3 tools/check_closeup.py --area <module>     only the buildings of tools/closeup/<module>.py
    python3 tools/check_closeup.py --building way/1 [--building way/2 ...]
    ... --json [file]                                  the whole result as JSON (to stdout, or a file)
    ... --write-baseline                               make today's counts the ones to compare with

Runs the generator's building loop (no file under public/ is touched) and reports main, detail and
close triangles per building and per 25 m cell. It FAILS, with exit code 1, on

  * a coordinate that is not a number, a degenerate face, an unknown material in the close tier
  * a close piece more than 1.2 m from its building's main geometry, below the ground, or more than
    6 m above the building's top
  * a close piece that stands out more than 0.3 m from the main geometry below 2.2 m (a player walks
    through the close tier: what can be bumped into belongs on the main mesh)
  * a close piece inside another building's footprint (deeper than walls stand out of their own)
  * more than 60,000 close triangles in one 25 m cell
  * a building whose detail tier grew against tools/closeup/detail-baseline.json, or whose detail tier
    has more degenerate faces than it had there

With --area or --building only those buildings are built, so a cell counts only their triangles:
run it once without before calling an area finished. Without them the pass over the bare walls at the end
(tools/closeup/bare_walls.py) is looked at the same way, wall by wall.
"""
import argparse
import json
import math
import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASELINE = ROOT / "tools/closeup/detail-baseline.json"
CELL, CELL_LIMIT = 25.0, 60_000
FAR, OVER, STAND, HEAD = 1.2, 6.0, 0.3, 2.2     # m: from the walls; above the top; out from the wall below head height
BELOW = -0.3                                    # m: how deep a foot may be sunk into the ground
INSIDE = 0.45                                   # m: walls stand 0.3 m outside their footprints, so neighbours overlap that much
THIN = 1e-4                                     # m: and so is one less than this across, however long (the files keep 0.5 mm)
TINY = 2e-8                                     # m2: a triangle smaller than this is degenerate
TWICE = {"way/822618765": "way/308329579"}      # an outline the map holds a second time: the bus station's canopy at Kenmore
TWICE.update({"way/1563657701": "way/29887049", "way/29887049": "way/1563657701"})      # the Castle's outline is its plot, with the glass room in it (closeup/castle.py)
# What looks like a fault and is none, with the most of it there may be: (building, kind, material) -> number.
# The canopy at Kenmore: its glass is drawn by src/kenmore-station.js, so the clamps under it hang in the air here; the
# lowest clamps stand behind the wall under the glass, where nobody can go.
KNOWN = {("way/308329579", "far from its building", "ks_steel"): 3200, ("way/308329579", "stands out below 2.2 m", "ks_steel"): 24,
         # 722 Commonwealth Ave: the rails of the pub's steps stand three steps down, the pavement hides their feet (comm_shops.py pub())
         ("way/1189253160", "below ground", "kit_steel"): 10, ("way/1189253160", "below ground", "kit_black"): 8, ("way/1189253160", "below ground", "comm_door_plum"): 2,
         # 710: the floor of its area, flat on the ground before the wall
         ("way/1189253164", "stands out below 2.2 m", "comm_area_step_3"): 1}
SLACK = 0.01
SHOWN = 6                                       # faults printed per building


class Built(Exception):
    """Raised where the generator would start writing its files."""


class _Nowhere:
    """Stands in for every path the generator writes to: takes everything, keeps nothing."""

    def __truediv__(self, name):
        return self
    parent = property(lambda self: self)

    def glob(self, pattern):
        return []

    def _nothing(self, *a, **k):
        return 0
    mkdir = write_bytes = write_text = unlink = _nothing


def run(gen, wanted):
    """The generator's own loop with a look at every building as it is finished. Returns the
    records, and the seconds the closeup modules took."""
    records, took, last = [], [0.0], []
    finish, select = gen.closeup.finish, gen.select_buildings

    def watch(closeup, mesh, b, ctx, vols, top):
        t = time.time()
        finish(closeup, mesh, b, ctx, vols, top)
        took[0] += time.time() - t
        parts = {}
        for tier, x in (("main", mesh), ("detail", mesh.detail), ("close", mesh.close)):
            at = ctx.start[tier]
            parts[tier] = [(m, p, at.get(m, (0, 0, 0)), (p.n, len(p.polys), len(p.idx))) for m, p in x.prims.items() if p.n > at.get(m, (0,))[0]]
        own = {b.ref} | {f"{p['type']}/{p['id']}" for p in b.parts} | {f"way/{q['ref']}" for q in b.el.get("members", []) if q.get("type") == "way"}
        own = own.union(*(getattr(v, "open_beside", ()) for v in vols))       # a mapped open roof on posts against its wall, not modelled
        rec = {"ref": b.ref, "name": b.name or "", "top": top, "parts": parts, "own": own, "ctx": ctx}
        # (aloft_*: drawn from the air only, closeup/fronts_roofs.py; no part of what a street view pays for)
        rec.update({tier: sum(e[2] - s[2] for m, _, s, e in parts[tier] if not m.startswith("aloft_")) // 3 for tier in parts})
        records.append(rec)

    def stop(*a, **k):
        raise Built
    gen.closeup.finish = watch
    last.append(gen.CLOSEUP.bare_walls.run)

    def end(*a):                                    # the pass over all the buildings: main() here looks at it by itself
        last.append(a)
        raise Built
    gen.CLOSEUP.bare_walls.run = end
    if wanted is not None:
        gen.select_buildings = lambda *a: [b for b in select(*a) if b.ref in wanted]
    for name in ("MODELS_DIR", "MANIFEST", "FOOTPRINTS", "LIT_BIN"):
        setattr(gen, name, _Nowhere())
    for name in [n for n in vars(gen) if n.startswith("write_")]:
        setattr(gen, name, lambda *a, **k: 0)
    gen.write_glb = stop                            # the first file main() writes once every building stands
    if hasattr(gen.ATLAS, "png"):
        type(gen.ATLAS).png = lambda self: b""      # 3 s of compression nobody looks at
    argv, out, sys.argv = sys.argv, sys.stdout, [sys.argv[0]]
    sys.stdout = sys.stderr
    try:
        gen.main()
        sys.exit("check_closeup.py: main() did not reach the pass over the bare walls; bring run() here in line with it")
    except Built:
        pass
    finally:
        sys.argv, sys.stdout = argv, out
    return records, took[0], last


def check_walls(gen, records, tops, cells, last):
    """The faults of the pass over the bare walls: {building: [(kind, text)]}. Its pieces must keep the rules of the close tier."""
    if len(last) < 2:
        return {}, [0, 0, 0]
    (go, (mesh, ctx, done)), faults, grown = last, {}, [0, 0, 0]
    by, near = {r["ref"]: r for r in records}, {}
    tiers = {"main": mesh, "detail": mesh.detail, "close": mesh.close}
    now = lambda: {t: {m: (p.n, len(p.polys), len(p.idx)) for m, p in x.prims.items()} for t, x in tiers.items()}
    at = [now()]
    before = {t: sum(len(p.idx) for p in x.prims.values()) for t, x in tiers.items()}

    def note(ref):
        was, at[0] = at[0], now()
        new = {t: [(m, x.prims[m], was[t].get(m, (0, 0, 0)), e) for m, e in at[0][t].items() if e[0] > was[t].get(m, (0,))[0]] for t, x in tiers.items()}
        r = by.get(ref)
        if not r:                                   # a background house: it has no record, and nothing on it to bump into
            return
        if ref not in near:
            main = [t for part in r["parts"]["main"] for t in triangles(part)]
            near[ref] = Near(main, FAR), low_of(main)
        f = check_close(gen, {**r, "parts": new, "near": near[ref]}, tops, cells)
        if f:
            faults.setdefault(ref, []).extend((k, "on a bare wall: " + t) for k, t in f)
    go(mesh, ctx, done, note)
    return faults, [(sum(len(p.idx) for p in x.prims.values()) - before[t]) // 3 for t, x in tiers.items()]


def low_of(main, down=0.0):
    """The main geometry a player meets below head height, laid flat."""
    return Near([tuple((q[0], 0.0, q[2]) for q in t) for t in main if min(q[1] for q in t) < HEAD + down], STAND)


class Either:
    def __init__(self, *near):
        self.near = near

    def within(self, p, d):
        return any(n.within(p, d) for n in self.near)


def triangles(part):
    """The triangles of one record's part, as three (x, y, z) tuples."""
    _, p, s, e = part
    pos, idx = p.pos, p.idx
    for k in range(s[2], e[2], 3):
        a, b, c = 3 * idx[k], 3 * idx[k + 1], 3 * idx[k + 2]
        yield (pos[a], pos[a + 1], pos[a + 2]), (pos[b], pos[b + 1], pos[b + 2]), (pos[c], pos[c + 1], pos[c + 2])


def area(t):
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = t
    ux, uy, uz, vx, vy, vz = bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az
    x, y, z = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
    return math.sqrt(x * x + y * y + z * z) / 2


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def distance(p, t):
    """From a point to a triangle."""
    a, b, c = t
    ab, ac, ap = [b[i] - a[i] for i in (0, 1, 2)], [c[i] - a[i] for i in (0, 1, 2)], [p[i] - a[i] for i in (0, 1, 2)]
    d1, d2 = _dot(ab, ap), _dot(ac, ap)
    if d1 <= 0 and d2 <= 0:
        return math.dist(p, a)
    bp = [p[i] - b[i] for i in (0, 1, 2)]
    d3, d4 = _dot(ab, bp), _dot(ac, bp)
    if d3 >= 0 and d4 <= d3:
        return math.dist(p, b)
    vc = d1 * d4 - d3 * d2
    if vc <= 0 <= d1 and d3 <= 0 and d1 > d3:       # (a and b in one place: a wall laid flat; the edge a-c is next)
        v = d1 / (d1 - d3)
        return math.dist(p, [a[i] + v * ab[i] for i in (0, 1, 2)])
    cp = [p[i] - c[i] for i in (0, 1, 2)]
    d5, d6 = _dot(ab, cp), _dot(ac, cp)
    if d6 >= 0 and d5 <= d6:
        return math.dist(p, c)
    vb = d5 * d2 - d1 * d6
    if vb <= 0 <= d2 and d6 <= 0:
        v = d2 / (d2 - d6) if d2 - d6 else 0
        return math.dist(p, [a[i] + v * ac[i] for i in (0, 1, 2)])
    va = d3 * d6 - d5 * d4
    if va <= 0 and d4 - d3 >= 0 and d5 - d6 >= 0:
        s = (d4 - d3) + (d5 - d6)
        v = (d4 - d3) / s if s else 0
        return math.dist(p, [b[i] + v * (c[i] - b[i]) for i in (0, 1, 2)])
    s = va + vb + vc
    if not s:
        return math.dist(p, a)
    v, w = vb / s, vc / s
    return math.dist(p, [a[i] + v * ab[i] + w * ac[i] for i in (0, 1, 2)])


class Near:
    """Which triangles stand near a point: a coarse grid over them, and the last answer kept, since
    neighbouring vertices mostly lie on the same wall."""

    def __init__(self, tris, reach, size=3.0):
        self.size, self.reach, self.grid, self.last = size, reach, {}, None
        for t in tris:
            lo = [math.floor((min(q[i] for q in t) - reach) / size) for i in (0, 1, 2)]
            hi = [math.floor((max(q[i] for q in t) + reach) / size) for i in (0, 1, 2)]
            for i in range(lo[0], hi[0] + 1):
                for j in range(lo[1], hi[1] + 1):
                    for k in range(lo[2], hi[2] + 1):
                        self.grid.setdefault((i, j, k), []).append(t)

    def within(self, p, d):
        if self.last and distance(p, self.last) <= d:
            return True
        for t in self.grid.get(tuple(math.floor(x / self.size) for x in p), ()):
            if distance(p, t) <= d:
                self.last = t
                return True
        return False


def where(p):
    return f"x {p[0]:.2f}, y {p[1]:.2f}, z {p[2]:.2f}"


def check_close(gen, rec, tops, cells):
    """The faults of one building's close tier: [(kind, text)]."""
    faults, seen, stands = [], set(), set()
    ctx = rec["ctx"]
    main = [t for part in rec["parts"]["main"] for t in triangles(part)]
    down = gen.CLOSEUP.land.DOWN.get(rec["ref"], 0.0)              # a house that stands whole on low ground
    walls, low = Near(main, FAR), low_of(main, down)
    if "near" in rec:
        walls, low = Either(rec["near"][0], walls), Either(rec["near"][1], low)
    foot = {}
    for part in rec["parts"]["close"]:
        mat = part[0]
        if mat not in gen.MAT_INDEX:
            faults.append(("unknown material", mat))
            continue
        for t in triangles(part):
            if not all(math.isfinite(x) for q in t for x in q):
                faults.append(("not a number", mat))
                continue
            a = area(t)
            if a < TINY or 2 * a < THIN * max(math.dist(t[i], t[i - 1]) for i in range(3)):
                faults.append(("degenerate face", f"{mat} at {where(t[0])}, {a * 1e6:.4f} mm2"))
            x, z = (t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3
            c = (math.floor(x / CELL), math.floor(z / CELL))
            share = cells.setdefault(c, {})
            share[rec["ref"]] = share.get(rec["ref"], 0) + 1
            for q in t:
                key = (round(q[0], 2), round(q[1], 2), round(q[2], 2))
                if key in seen:
                    continue
                seen.add(key)
                if q[1] < BELOW + down:
                    faults.append(("below ground", f"{mat} at {where(q)}"))
                elif q[1] > rec["top"] + OVER:
                    faults.append(("above the top", f"{mat} at {where(q)}, the building's top is {rec['top']:.2f}"))
                if not walls.within(q, FAR + SLACK):
                    faults.append(("far from its building", f"{mat} at {where(q)}"))
                    continue
                if q[1] < HEAD + down - SLACK:
                    k = (key[0], key[2])
                    if k not in stands:
                        stands.add(k)
                        if not low.within((q[0], 0.0, q[2]), STAND + SLACK):
                            faults.append(("stands out below 2.2 m", f"{mat} at {where(q)}"))
                k = (round(q[0], 1), round(q[2], 1))
                if k not in foot:
                    foot[k] = intruder(gen, ctx, (q[0], -q[2]), rec["own"])
                    if TWICE.get(foot[k]) == rec["ref"]:
                        foot[k] = None
                if foot[k] and q[1] < tops.get(foot[k], 1e9):
                    faults.append(("inside another building", f"{mat} at {where(q)}, in {foot[k]}"))
    for (ref, kind, mat), most in KNOWN.items():
        if ref == rec["ref"]:
            known = [f for f in faults if f[0] == kind and f[1].startswith(mat + " ")]
            if len(known) <= most:
                faults = [f for f in faults if f not in known]
    return faults


def intruder(gen, ctx, p, own):
    """The other building whose footprint holds the plan point p, well inside its outline."""
    key = ctx.footprint_at(p, own)
    if key is None:
        return None
    for ref, rings in ctx.grid[math.floor(p[0] / ctx.cell), math.floor(p[1] / ctx.cell)]:
        if ref == key and gen.poly_contains(rings, p):
            d = min(gen.point_seg_dist(p, r[i - 1], r[i])[0] for r in rings for i in range(len(r)))
            return key if d > INSIDE else None
    return None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--area", action="append", default=[], help="a module of tools/closeup/")
    ap.add_argument("--building", action="append", default=[], help="an OSM id such as way/29936567")
    ap.add_argument("--json", nargs="?", const="-", help="write the result as JSON to a file (or stdout)")
    ap.add_argument("--write-baseline", action="store_true")
    a = ap.parse_args()
    began = time.time()
    sys.path.insert(0, str(ROOT / "tools"))
    import make_building_models as gen
    wanted = None
    if a.area or a.building:
        wanted = set(a.building)
        for name in a.area:
            mod = getattr(gen.CLOSEUP, name, None)
            if mod is None:
                ap.error(f"tools/closeup/ has no module {name}")
            wanted |= set(getattr(mod, "BUILDINGS", ()))
    records, took, last = run(gen, wanted)
    if wanted is not None and wanted - {r["ref"] for r in records}:
        ap.error("not a modelled building: " + ", ".join(sorted(wanted - {r["ref"] for r in records})))

    baseline = json.loads(BASELINE.read_text())["buildings"] if BASELINE.exists() else {}
    if not records and wanted != set() or wanted is None and len(records) < .9 * len(baseline):
        ap.error(f"only {len(records)} buildings were built: bring run() here in line with the generator's main()")

    tops = {r["ref"]: r["top"] for r in records}
    if records:
        for ref, h in records[0]["ctx"].heights.items():
            tops.setdefault(ref, h if h else 1e9)
    cells, faults = {}, {}
    for r in records:
        r["worn"] = sum(area(t) < TINY for part in r["parts"]["detail"] for t in triangles(part))
        f = check_close(gen, r, tops, cells) if r["close"] else []
        for part in r["parts"]["detail"] + r["parts"]["main"]:
            _, p, s, e = part
            if not all(map(math.isfinite, p.pos[3 * s[0]:3 * e[0]])):
                f.append(("not a number", f"{part[0]}, in the detail or main tier"))
        if not a.write_baseline:
            was = baseline.get(r["ref"])
            if was is None:
                f.append(("not in the baseline", "a new building: run with --write-baseline"))
            else:
                if r["detail"] > was["detail"]:
                    f.append(("detail tier grew", f"{was['detail']:,} -> {r['detail']:,} triangles"))
                if r["worn"] > was.get("degenerate", 0):
                    f.append(("degenerate face", f"{r['worn']} in the detail tier, there were {was.get('degenerate', 0)}"))
        if f:
            faults[r["ref"]] = f
    if wanted is None and not a.write_baseline:
        bare, grown = check_walls(gen, records, tops, cells, last)
        for ref, f in bare.items():
            faults.setdefault(ref, []).extend(f)
        print("the pass over the bare walls and the seams adds {:,} main, {:,} detail and {:,} close triangles".format(*grown), file=sys.stderr if a.json == "-" else sys.stdout)
    crowded = sorted(((sum(share.values()), c) for c, share in cells.items() if sum(share.values()) > CELL_LIMIT), reverse=True)
    fullest = sorted(((sum(share.values()), c) for c, share in cells.items()), reverse=True)
    total = {t: sum(r[t] for r in records) for t in ("main", "detail", "close")}

    if a.write_baseline:
        if wanted is not None:
            ap.error("--write-baseline needs every building")
        rows = {r["ref"]: {"main": r["main"], "detail": r["detail"], **({"degenerate": r["worn"]} if r["worn"] else {})} for r in records}
        BASELINE.write_text('{\n"about": "triangles per building, written by tools/check_closeup.py --write-baseline",\n'
                            + f'"total": {json.dumps({t: total[t] for t in ("main", "detail")})},\n"buildings": {{\n'
                            + ",\n".join(f"{json.dumps(k)}: {json.dumps(v)}" for k, v in rows.items()) + "\n}\n}\n")
        print(f"wrote {BASELINE.relative_to(ROOT)}: {len(rows)} buildings, {total['main']:,} main and {total['detail']:,} detail triangles")
        return 0

    if a.json:
        out = {"ok": not faults and not crowded, "total": total, "seconds": {"all": round(time.time() - began, 1), "closeup": round(took, 2)},
               "buildings": {r["ref"]: {"name": r["name"], "main": r["main"], "detail": r["detail"], "close": r["close"],
                                        "detail_before": baseline.get(r["ref"], {}).get("detail"),
                                        "faults": [list(f) for f in faults.get(r["ref"], [])]} for r in records},
               "cells": {f"{c[0]},{c[1]}": {"close": n, "buildings": cells[c]} for n, c in fullest}}
        text = json.dumps(out, indent=1)
        if a.json == "-":
            print(text)
            return 0 if out["ok"] else 1
        pathlib.Path(a.json).write_text(text + "\n")
    print(f"{'building':>18s} {'close':>9s} {'detail':>9s} {'before':>9s} {'main':>8s}")
    shown = [r for r in sorted(records, key=lambda r: -r["close"]) if r["close"] or wanted is not None or r["ref"] in faults]
    for r in shown:
        was = baseline.get(r["ref"], {}).get("detail", 0)
        print(f"{r['ref']:>18s} {r['close']:9,d} {r['detail']:9,d} {was:9,d} {r['main']:8,d}  {r['name'][:60]}")
    print(f"{f'{len(records)} buildings':>18s} {total['close']:9,d} {total['detail']:9,d} {sum(baseline.get(r['ref'], {}).get('detail', 0) for r in records):9,d} {total['main']:8,d}")
    if cells:
        print("fullest 25 m cells (close triangles): " + ", ".join(f"({c[0]}, {c[1]}) {n:,}" for n, c in fullest[:5])
              + ("" if wanted is None else "   only the buildings built here are counted"))
    for ref, f in faults.items():
        kinds = {}
        for kind, text in f:
            kinds.setdefault(kind, []).append(text)
        for kind, texts in kinds.items():
            for text in texts[:SHOWN]:
                print(f"FAIL {ref}: {kind}: {text}")
            if len(texts) > SHOWN:
                print(f"FAIL {ref}: {kind}: and {len(texts) - SHOWN:,} more")
    for n, c in crowded:
        x, z = (c[0] + .5) * CELL, (c[1] + .5) * CELL
        print(f"FAIL cell {c} (around x {x:.0f}, z {z:.0f}): {n:,} close triangles, the limit is {CELL_LIMIT:,}: "
              + ", ".join(f"{ref} {k:,}" for ref, k in sorted(cells[c].items(), key=lambda q: -q[1])[:4]))
    print(f"{'FAILED' if faults or crowded else 'ok'}: {sum(map(len, faults.values()))} faults in {len(faults)} buildings, {len(crowded)} cells over the limit; "
          f"{time.time() - began:.0f} s, of which the closeup modules {took:.1f} s")
    return 1 if faults or crowded else 0


if __name__ == "__main__":
    sys.exit(main())
