"""What make_interiors.py built before, building by building: tools/cache/interiors/ (not in the repository).

A building is built again when something it is made from has changed: its row of facades.json (and the rows of the
buildings next door that it asked for), the source of its module and of everything that module imports, the engine,
or the size, solids and lamps of the kit's parts. What is kept is what work() gave, so the bytes are the same.
"""
import ast
import hashlib
import json
import pathlib
import pickle
import sys

from . import _facade

HERE = pathlib.Path(__file__).resolve().parent


def _sha(*what):
    h = hashlib.sha256()
    for w in what:
        h.update(w if isinstance(w, bytes) else repr(w).encode())
        h.update(b"\0")
    return h.hexdigest()


def _imports(path):
    """The files of this package that a file of it imports, at the top or inside a function."""
    out = set()
    for n in ast.walk(ast.parse(path.read_bytes())):
        if isinstance(n, ast.ImportFrom) and n.level:
            base = path.parent
            for _ in range(n.level - 1):
                base = base.parent
            for part in (n.module or "").split(".") if n.module else ():
                base = base / part
            names = [base.with_suffix(".py"), base / "__init__.py", *(base / f"{a.name}.py" for a in n.names), *(base / a.name / "__init__.py" for a in n.names)]
            out.update(p for p in names if p.is_file())
        elif isinstance(n, ast.ImportFrom) and (n.module or "").startswith("interiors") or isinstance(n, ast.Import) and any(a.name.startswith("interiors") for a in n.names):
            raise ValueError(f"{path.name}: import from the package with a dot, or the cache does not see it")
    return out


def sources(*start):
    """The hash of these files and of all they import, one through another."""
    seen, todo = set(), list(start)
    while todo:
        p = todo.pop()
        if p not in seen:
            seen.add(p)
            todo += _imports(p)
    return _sha(*(x for p in sorted(seen) for x in (str(p.relative_to(HERE)), p.read_bytes())))


class Cache:
    def __init__(self, folder, kit, mats, rows, engine):
        """engine: the files every building depends on. Make it before anything is built: kit and mats grow then."""
        self.folder, self.rows, self._of, self._row = folder, rows, {}, {}
        parts = [(n, p.mount, p.box_, p.solids, p.lights, p.tints, p.triangles) for n, p in sorted(kit.parts.items())]
        own = _sha(*(p.read_bytes() for p in engine))
        engine = [HERE / f"{n}.py" for n in ("_builder", "_checks", "_doors", "_facade", "_format", "_materials", "_mesh")]
        self.base = _sha(sys.version, own, sources(*engine), parts, sorted(mats.items()))

    def row(self, ref):
        if ref not in self._row:
            self._row[ref] = _sha(json.dumps(self.rows.get(ref), sort_keys=True))
        return self._row[ref]

    def key(self, ref, module):
        """What a building is made from, but for its neighbours, which only building it tells."""
        if module not in self._of:
            self._of[module] = sources(pathlib.Path(module.__file__).resolve())
        return _sha(self.base, self._of[module], self.row(ref))

    def file(self, ref):
        return self.folder / (ref.replace("/", "-") + ".pickle")

    def get(self, ref, key):
        try:
            was, beside, result = pickle.loads(self.file(ref).read_bytes())
        except Exception:                                    # not there, or half written, or of another Python
            return None
        return result if was == key and all(self.row(r) == h for r, h in beside) else None

    def put(self, ref, key, beside, result):
        self.folder.mkdir(parents=True, exist_ok=True)
        new = self.file(ref).with_suffix(".new")
        new.write_bytes(pickle.dumps((key, [(r, self.row(r)) for r in sorted(beside)], result)))
        new.replace(self.file(ref))


def asked():
    """The other buildings that were asked for since the last call."""
    out = set(_facade.ASKED)
    _facade.ASKED.clear()
    return out
