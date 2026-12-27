"""Close-up building geometry, one module per area (docs/plan-realism-pass.md).

The building generator (tools/make_building_models.py) is one long file. New close-up work lives here
instead, so that areas can be worked on side by side without touching the same lines:

    tools/closeup/kit.py        shared pieces: recessed windows, mouldings, railings, doors ...
    tools/closeup/<area>.py     one area's own geometry

Every module gets the generator's namespace as `G` (G.dist, G.PLAIN, G.right_normal ...), set by
load() before anything in it runs, so a module never imports the generator. The generator reaches
the modules as CLOSEUP.<area>. A module may define

    PLAIN = {"<area>_name": (r, g, b), ...}      flat materials (sRGB), added to the generator's
    BUILDINGS = {"way/123", ...}                 with
    def finish(mesh, b, ctx, vols, top): ...     called once after each of those buildings is built
    def last(mesh, b, ctx, vols, top): ...       the same, after every module's finish(): for cutting
                                                 walls that others still read with kit.painted()

Standard library only, deterministic (seed any random.Random from G.h32(b.ref + "|<area>")).
"""
import importlib
import pathlib
import types
import typing


class _Namespace:
    """Live view of the generator's globals (it may be running as __main__)."""

    def __init__(self, g):
        object.__setattr__(self, "_g", g)

    def __getattr__(self, name):
        try:
            return self._g[name]
        except KeyError:
            raise AttributeError(f"the generator has no {name!r}") from None


def load(generator_globals):
    """Import every module of this package; returns a namespace of them."""
    g, out = _Namespace(generator_globals), types.SimpleNamespace(_modules=[])
    for path in sorted(pathlib.Path(__file__).parent.glob("*.py")):
        if path.stem.startswith("_"):
            continue
        mod = importlib.import_module(f"{__name__}.{path.stem}")
        mod.G = g
        setattr(out, path.stem, mod)
        out._modules.append(mod)
    return out


class Done(typing.NamedTuple):
    """A finished building, for a pass over all of them (bare_walls.run()). start: where its geometry begins, as
    ctx.start; massing: [(ring, base, top)], its volumes as plan points (east, north); vol: its first Volume;
    kind: "backdrop", "own" for one drawn after pictures of it (a landmark, a module's building), or "generic"."""
    ref: str
    start: dict
    massing: list
    top: float
    kind: str
    vol: object


def kind_of(closeup, b, backdrop, landmark):
    return "backdrop" if backdrop else "own" if landmark or any(b.ref in getattr(mod, "BUILDINGS", ()) for mod in closeup._modules) else "generic"


def finish(closeup, mesh, b, ctx, vols, top):
    for mod in closeup._modules:
        if b.ref in getattr(mod, "BUILDINGS", ()) and hasattr(mod, "finish"):
            mod.finish(mesh, b, ctx, vols, top)
    early = b.ref in closeup.party_lines.BUILDINGS     # (its last() counts on nothing being taken down after it)
    if early:
        closeup.signs.place(mesh, b, ctx)
    for mod in closeup._modules:
        if b.ref in getattr(mod, "BUILDINGS", ()) and hasattr(mod, "last"):
            mod.last(mesh, b, ctx, vols, top)
    if not early:
        closeup.signs.place(mesh, b, ctx)               # shop signs and street numbers, in front of whatever is there
    closeup.generic_roofs.tops(mesh, b, ctx, vols)      # roof edges, drains and bulkheads no area has dressed
    if getattr(ctx, "level", None):
        ctx.level()                                     # the record for the insides: before a house is let down
    closeup.land.lower(mesh, b, ctx, vols, top)         # a house that stands whole on low ground
