#!/usr/bin/env python3
"""The insides of the buildings -> public/interiors/ (docs/plan-interiors.md).

    python3 tools/make_interiors.py                              everything
    python3 tools/make_interiors.py way/29936567 way/...         only these; the kit and the index are always rewritten
    python3 tools/make_interiors.py --check [way/...]            build and check, write nothing
    python3 tools/make_interiors.py --jobs 1                     in one process (usual: four at most); the same bytes
    python3 tools/make_interiors.py --anew                       build also what has not changed since the last time
    python3 tools/make_interiors.py --plan way/29936567 out.svg [--floor 0]
    python3 tools/make_interiors.py --facade way/29936567        what the facade gives: doors, windows, storeys

Standard library only; the same input always gives the same bytes. Reads tools/interiors/facades.json
(written by npm run buildings) and the modules of tools/interiors/: every *.py without a leading
underscore is one area. A building that breaks a rule of _checks.py is named at the end and makes the exit code 1; it
keeps the file it had, if the doors of that are still where the facade has them, or stays closed. All others are written.
What has not changed since the last time comes from tools/cache/interiors/ (_cache.py).
"""
import argparse
import gc
import gzip
import importlib
import json
import math
import multiprocessing
import os
import pathlib
import sys
import time
import traceback

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from interiors import _builder, _cache, _checks, _doors, _facade, _format, _materials, _mesh, _plan, _residences  # noqa: E402
from interiors.kit import _draw  # noqa: E402

OUT = HERE.parent / "public" / "interiors"
KEPT = HERE / "cache" / "interiors"
MOST_ALL, MOST_FLOOR = 25_000_000, 250_000
JOBS = min(4, os.cpu_count() or 1)      # more only share out the power of a laptop's processor


def file_of(ref):
    return ref.replace("/", "-") + ".bin"


def modules():
    """The area modules and the kit's families, by name."""
    areas = [importlib.import_module(f"interiors.{p.stem}") for p in sorted((HERE / "interiors").glob("*.py")) if not p.stem.startswith("_")]
    kit = [importlib.import_module(f"interiors.kit.{p.stem}") for p in sorted((HERE / "interiors" / "kit").glob("*.py")) if p.stem != "__init__" and p.stem != "_gallery"]
    return areas, kit


class Kit(_mesh.Kit):
    """All parts, door leaves made on demand."""

    def get(self, name):
        if name not in self.parts and name.startswith("~"):
            self.parts[name] = _doors.make(name)
        return self.parts[name]


def load(jobs=1):
    areas, families = modules()
    _draw.ready(jobs)
    kit, mats = Kit(), dict(_materials.MATERIALS)
    for m in (*families, *areas):
        if hasattr(m, "parts"):
            m.parts(kit)
    for m in (*families, *areas):
        for name, value in getattr(m, "MATERIALS", {}).items():
            if mats.get(name, value) != value:
                raise SystemExit(f"{m.__name__}: a material called {name} exists already")
            mats[name] = _materials.Mat(*value) if not isinstance(value, _materials.Mat) else value
    return areas, kit, mats


def module_for(areas, b):
    listed = [m for m in areas if b.ref in getattr(m, "BUILDINGS", ())]
    real = [m for m in listed if not getattr(m, "TEST", False)]
    real = [m for m in real if not getattr(m, "RULE", False)] or real      # drawn by hand comes before made by rule
    if len(real) > 1:
        raise SystemExit(f"{b.ref} is drawn by {' and '.join(m.__name__ for m in real)}")
    if real:
        return real[0]
    return next((m for m in areas if hasattr(m, "wants") and m.wants(b)), None) or (listed[0] if listed else None)


def draw(mod, row, kit, mats):
    b = _facade.Facade(row, getattr(mod, "FRONT", {}).get(row["ref"]))
    I = _builder.Interior(b, kit, mats)
    mod.build(I, b)
    for r in I.rooms:
        if r.o["windows"]:
            I._windows(r)
    _residences.shut(I)
    I.finish()
    _checks.check(I)
    return I


def work(ref):
    """One building, in this or in a process of its own: (ref, module, file, doors, parts, counts, triangles a floor, errors, warnings)."""
    areas, kit, mats, rows = work.of
    row = rows[ref]
    mod = module_for(areas, _facade.Facade(row))
    if not mod:
        return ref, None
    name = mod.__name__.split(".")[-1]
    try:
        I = draw(mod, row, kit, mats)
    except _builder.PlanError as e:
        return ref, name, None, None, None, None, [str(e)], []
    except Exception as e:                               # one building that fails must not stop the others
        at = traceback.extract_tb(e.__traceback__)[-1]
        return ref, name, None, None, None, None, [f"{type(e).__name__}: {e} ({pathlib.Path(at.filename).name}:{at.lineno})"], []
    data, doors, parts, st = _format.building_file(I, mats)
    if len(data) > _format.most(ref):
        I.error(f"the file has {len(data):,} bytes, at most {_format.most(ref):,}")
    for k in I.floors:
        t, r = most_in_view(I, k)
        if t > MOST_FLOOR:
            I.error(f"floor {k}, round {r}: {t:,} triangles of furniture, at most {MOST_FLOOR:,}")
    return ref, name, data, doors, [p for p in parts if not p.startswith("~front")], st, list(I.errors), list(I.warnings)


def work_apart(ref):
    """work() in a process of the pool, with the other buildings it looked at. What it leaves behind is thrown away at
    once; the kit, which never changes, is not looked through for that (main(): gc.freeze)."""
    _cache.asked()
    got = work(ref)
    gc.collect()
    return got, _cache.asked()


def size_of(row):
    """Something like how long a building takes."""
    return sum(abs(_facade._ring_area(v["ring"])) * max(1, len(v["ys"]) - 1) for v in row["volumes"])


def build(todo, areas, rows, jobs, cache):
    """{ref: what work() gives} of all, from the cache or built, the largest first."""
    done, keys = {}, {}
    for ref in todo:
        mod = module_for(areas, _facade.Facade(rows[ref])) if cache else None
        if mod:
            keys[ref] = cache.key(ref, mod)
            got = cache.get(ref, keys[ref])
            if got:
                done[ref] = got
    left = sorted((r for r in todo if r not in done), key=lambda r: -size_of(rows[r]))
    if not left:
        return done
    gc.collect()
    gc.freeze()
    gc.disable()
    if jobs > 1 and len(left) > 1:                       # forked: every process has the kit already
        pool = multiprocessing.get_context("fork").Pool(min(jobs, len(left)))
        built = pool.imap_unordered(work_apart, left, chunksize=1)
    else:
        built = map(work_apart, left)
    for got, beside in built:
        done[got[0]] = got
        if got[0] in keys:
            cache.put(got[0], keys[got[0]], beside, got)
    gc.enable()
    return done


def fits(entry, row):
    """Are the front doors of an index entry still doors of the facade? As tools/test_interiors.mjs asks it."""
    return not row["doors"] or all(any(math.dist((d[0], -d[1]), (x, z)) < 0.75 and abs(d[4] - w) < 0.1 and abs(d[5] - y) < 0.3 for d in row["doors"]) for x, y, z, _, w, *_ in entry[2])


def parts_of(file):
    raw = gzip.decompress(file.read_bytes())
    return [p for p in json.loads(raw[8:8 + int.from_bytes(raw[4:8], "little")])["parts"] if not p.startswith("~front")]      # (those are in the file itself)


def most_in_view(I, k):
    """(triangles of all furniture in rooms of floor k that have ways to one another, one of the rooms): the most of all such groups."""
    of = {r: r for r in I.rooms if r.k == k}
    def top(r):
        while of[r] is not r:
            r = of[r]
        return r
    for o in I.ports:
        if o.b in of and o.a in of:
            of[top(o.a)] = top(o.b)
    n = dict.fromkeys(map(top, of), 0)
    for p in I.placed:
        if p["room"].k == k:
            n[top(p["room"])] += I.kit.get(p["part"]).triangles
    r = max(n, key=n.get, default=None)
    return (n[r], r.name) if r else (0, "")


def meet(ways, into, rows):
    """The ways from one building into another: the other one has the same, at the same place. Prints what is not so and
    returns the buildings of this run whose ways do not meet."""
    bad = {}
    old = {}
    for ref in sorted(ways):
        for to, x, z, y, h, w in ways[ref]:
            if to not in ways and to not in old:
                f = into / file_of(to)
                old[to] = _format.links_of(gzip.decompress(f.read_bytes())) if f.exists() else None
            other = ways.get(to, old.get(to))
            if other is None:
                print(f"{ref}: the door to {to} stays shut, that building has no inside" + ("" if to in rows else " and no facade"))
                continue
            near = [max(math.dist((x, z), (a, c)), abs(y - y2), abs(h - h2), abs(w - w2)) for r2, a, c, y2, h2, w2 in other if r2 == ref]
            if min(near, default=9) > 0.04:
                say = f"its way into {to} at height {y:.2f} is not met by one of the same place and size there" + (f" ({min(near):.2f} m off)" if near else "")
                print(f"{ref}: {say}")
                if to in ways:                           # built before: only said, or neither of the two could be changed
                    bad[ref] = say
    return bad


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("refs", nargs="*")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--plan", action="store_true")
    ap.add_argument("--facade", action="store_true")
    ap.add_argument("--floor", type=int, default=0)
    ap.add_argument("--out", type=pathlib.Path, default=OUT, help="write there instead of public/interiors, for trying something")
    ap.add_argument("--jobs", type=int, default=JOBS, help=f"so many processes at once (usual: {JOBS})")
    ap.add_argument("--anew", action="store_true", help="build also what has not changed since the last time")
    ap.add_argument("--fine", action="store_true", help=argparse.SUPPRESS)      # how it always is now
    ap.add_argument("-v", action="store_true", help="one line a building")
    a = ap.parse_args()
    t0 = time.time()
    rows = _facade.load()
    if a.facade:
        b = _facade.Facade(rows[a.refs[0]])
        print(f"{b.ref} {b.name or ''} [{b.kind}] {b.W:.2f} x {b.D:.2f} m, storeys {b.storeys}\noutline {[(round(u, 2), round(v, 2)) for u, v in b.outline]}\narea {b.area()}")
        for x in (*b.doors, *b.windows):
            print(" ", x)
        return 0
    areas, kit, mats = load(a.jobs)
    if a.plan:
        ref, out = a.refs
        I = draw(module_for(areas, _facade.Facade(rows[ref])), rows[ref], kit, mats)
        pathlib.Path(out).write_text(_plan.svg(I, a.floor))
        print("\n".join(["error: " + e for e in I.errors] + ["warning: " + w for w in I.warnings] + [f"-> {out}"]))
        return 1 if I.errors else 0
    unknown = [r for r in a.refs if r not in rows]
    if unknown:
        raise SystemExit(f"no such building: {', '.join(unknown)}")
    into = a.out
    index = into / "index.json"
    before = {r[0]: r for r in json.loads(index.read_text())["buildings"]} if index.exists() else {}
    old = before if a.refs else {}
    files, entries, ways, faulty, warned = {}, {}, {}, {}, 0
    cache = None if a.anew else _cache.Cache(KEPT, kit, mats, rows, [pathlib.Path(__file__).resolve(), pathlib.Path(_residences.__file__), _residences.LIST])
    work.of = areas, kit, mats, rows
    todo = [ref for ref in rows if not a.refs or ref in a.refs]
    done = build(todo, areas, rows, a.jobs, cache)
    for ref in todo:                                     # in the order of the facades, whoever was ready first
        _, name, *got = done[ref]
        if not name:
            if a.refs:
                raise SystemExit(f"{ref}: no module draws it")
            continue
        data, doors, parts, st, errors, warnings = got
        for e in errors if a.refs or a.v else errors[:4]:
            print(f"{ref} ({name}): {e}")
        if errors:
            faulty[ref] = errors[0] + (f" (and {len(errors) - 1} more)" if len(errors) > 1 else "")
            continue
        for w in warnings if a.refs or a.v else ():
            print(f"{ref}: warning: {w}")
        warned += bool(warnings)
        if a.refs or a.v:
            print(f"{ref}: {st['rooms']} rooms, {st['placed']} placements, {st['quads']:,} own quads, " + (f"{st['same']} rooms again, " if st['same'] else "") + f"{len(data) / 1000:.1f} kB")
        files[ref], entries[ref], ways[ref] = data, doors, st["links"]
    for ref, say in meet(ways, into, rows).items():
        faulty[ref] = say
        del files[ref], entries[ref]
    tables = [f"{m.__name__.split('.')[-1]}: {e}" for m in areas for e in getattr(m, "alike", list)()]      # what a module has to say about its own tables
    keep, closed = {r: old[r] for r in old if r not in files and r not in faulty}, []
    for ref in faulty:
        if ref in before and (into / file_of(ref)).exists() and fits(before[ref], rows[ref]):
            keep[ref] = before[ref]
        else:
            closed.append(ref)
    used = {n for ref in files for n in done[ref][4]}
    for ref in list(keep):                               # the kit keeps what these use
        parts = parts_of(into / file_of(ref))
        if ref in faulty and not all(p in kit.parts or p.startswith("~") for p in parts):
            closed.append(ref)
            del keep[ref]
        else:
            used.update(parts)
    if not a.check:
        into.mkdir(parents=True, exist_ok=True)
        used = sorted(used)
        kitdata, quads = _format.kit_file({n: kit.get(n) for n in used}, used, mats)
        for ref, data in files.items():
            (into / file_of(ref)).write_bytes(data)
        (into / "kit.bin").write_bytes(kitdata)
        out = [[ref, len(files[ref]), entries[ref]] if ref in files else keep[ref] for ref in rows if ref in files or ref in keep]
        index.write_text(json.dumps({"v": 1, "kit": len(kitdata), "buildings": out}, separators=(",", ":")) + "\n")
        here = {file_of(r[0]) for r in out} | {"kit.bin"}
        for p in into.glob("*.bin"):
            if p.name not in here and (not a.refs or p.name in map(file_of, closed)):
                p.unlink()
    total = 0
    if a.check:
        print(f"{len(files)} building(s) are fine ({warned} with warnings), {time.time() - t0:.1f} s")
    else:
        total = len(kitdata) + sum(r[1] for r in out)
        print(f"{len(files)} building(s) built, {len(out)} in all; kit: {len(used)} parts, {quads:,} quads, {len(kitdata) / 1000:.0f} kB; {total / 1e6:.2f} MB of {MOST_ALL / 1e6:.0f}; {time.time() - t0:.1f} s")
    if total > MOST_ALL:
        print("TOO MUCH: all files together are over the limit")
    for e in tables:
        print(e)
    if faulty:
        print(f"\n{'!' * 20}  {len(faulty)} BUILDING(S) WITH ERRORS, NOT BUILT  {'!' * 20}")
        for ref, say in faulty.items():
            print(f"  {ref} ({'keeps its old file' if ref in keep else 'STAYS CLOSED'}): {say}")
    return 1 if faulty or tables or total > MOST_ALL else 0


if __name__ == "__main__":
    sys.exit(main())
