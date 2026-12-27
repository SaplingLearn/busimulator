"""Which plan, use, finish and furniture each row house gets (tools/interiors/rows.py). ESTIMATE throughout,
except the uses of the university's own houses, which its public pages name. The homes are invented.

The choices themselves are in _houses/rows_1.py to rows_6.py, a file for each group of streets. In each file:

TABLE     one line a building: r = relation/, w = way/; plan (_house.py; xN: that many houses side by side, a+b: one
          after the other; R8: a block, from BLOCKS); use H1 family, H2 H3 flats, U university flats, D dormitory house,
          O offices and seminar rooms, C shared house, S shop below and flats above; finish T1..T8 (rows.py FINISH);
          furniture (rows.py LOOKS); what is known to be there: c common room, k shared kitchen, l laundry, m music
          room, p piano, e lift; the kind of shop; the house it is joined to.
FRONTS    fronts without a drawn door, or that face another way: {ref: (the bearing the front faces, u of the way in)}
FLOORS    the heights of the floors, where the windows do not follow the storeys of the outside: {ref: [y, ...]}
LINES     where a front is cut into houses, when not evenly: {ref: [u, ...]}
BLOCKS    blocks round a common stair: {ref: "name u0-u1 v0-v1; ..."}; F a flat, O offices (_block.py)
USES      {ref: {(zone, floor): (name, finish, set, options)}}: this room is that, the others go on by rule. zone is a
          name of _house.py (front, back, rear, bath, inner, wing, hallroom ...), set a function of _sets.py by name
AFTER     {ref: function(I, b, room)}: called when the house is furnished, to add to it by hand; room("kitchen 0") is a room
"""
import importlib
import pathlib

FRONTS, FLOORS, LINES, BLOCKS, USES, AFTER, _LINES = {}, {}, {}, {}, {}, {}, []
for _f in sorted((pathlib.Path(__file__).parent / "_houses").glob("[a-z]*.py")):
    _m = importlib.import_module(f"{__package__}._houses.{_f.stem}")
    _LINES += [(_f.stem, x) for x in getattr(_m, "TABLE", "").split("\n") if x and not x.startswith("#")]
    for _n, _d in (("FRONTS", FRONTS), ("FLOORS", FLOORS), ("LINES", LINES), ("BLOCKS", BLOCKS), ("USES", USES), ("AFTER", AFTER)):
        _d.update(getattr(_m, _n, {}))


def load():
    """{ref: dict(plans, use, finish, look, flags, shops, joined, uses, after)}"""
    full = lambda s: s.replace("r", "relation/", 1) if s[0] == "r" else s.replace("w", "way/", 1)
    out = {}
    for name, line in _LINES:
        ref, plan, use, finish, look, flags, shops, joined = line.split()
        ref = full(ref)
        if ref in out:
            raise SystemExit(f"{ref} has two lines, the second in _houses/{name}.py")
        p, _, n = plan.partition("x")
        out[ref] = dict(plans=[p] * int(n) if n else plan.split("+"), use=use, finish=finish, look=look, flags=flags.strip("-"), shops=[] if shops == "-" else shops.split(","),
                        joined=None if joined == "-" else full(joined), uses=USES.get(ref, {}), after=AFTER.get(ref))
    return out
