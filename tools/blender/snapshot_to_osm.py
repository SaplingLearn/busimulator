"""tools/osm-snapshot (Overpass answers, JSON) -> one .osm file (OpenStreetMap XML) for the blosm add-on.

    python3 tools/blender/snapshot_to_osm.py [--out FILE] [--everything]

Written: buildings, building parts and streets inside the game's walkable map (and MARGIN beyond it);
--everything takes the whole snapshot. Ways keep their real node ids. The snapshot gives the members
of a relation as bare positions: these find the node of the same position or get a new negative id.

The positions are moved by up to 2 m (campus.to_blosm) so that what blosm builds lies exactly on the game's own
models, and <bounds> lies evenly round the game's origin, because blosm puts its zero in the middle
of it. So this file is for this project only: never upload it to OpenStreetMap.
"""
import argparse
import sys
from pathlib import Path
from xml.sax.saxutils import quoteattr

sys.path.insert(0, str(Path(__file__).resolve().parent))
import campus  # noqa: E402

MARGIN = 50.0       # m beyond the walkable map: EDGE of tools/closeup/backdrop.py, the game's last row of houses


def wanted(tags):
    return "building" in tags or tags.get("building:part", "no") != "no" or tags.get("type") == "building" \
        or "highway" in tags or "railway" in tags


def write(out, everything=False):
    """Writes the file; returns (nodes, ways, relations)."""
    west, south, east, north = campus.walkable(MARGIN)
    elements = campus.snapshot()
    where, at = {}, {}                  # node id -> position, position -> node id
    for (kind, _), el in elements.items():
        if kind == "way":
            for ref, p in zip(el["nodes"], el["geometry"]):
                where[ref] = p["lon"], p["lat"]
                at.setdefault((p["lon"], p["lat"]), ref)
        elif kind == "node":
            where[el["id"]] = el["lon"], el["lat"]
            at.setdefault((el["lon"], el["lat"]), el["id"])

    def node(p):
        key = p["lon"], p["lat"]
        if key not in at:
            at[key] = -1 - len(where)
            where[at[key]] = key
        return at[key]

    def near(points):
        if everything:
            return True
        return any(west <= e <= east and south <= n <= north for e, n in (campus.to_local(p["lon"], p["lat"]) for p in points if p))

    nodes, ways, relations = {}, {}, {}
    for (kind, ref), el in elements.items():
        tags = el.get("tags", {})
        if not wanted(tags):
            continue
        if kind == "way" and near(el["geometry"]):
            ways[ref] = el["nodes"], tags
        elif kind == "node" and near([el]):
            nodes[ref] = tags
        elif kind == "relation" and near([p for m in el["members"] for p in m.get("geometry", ())]):
            relations[ref] = el["members"], tags
    for members, _ in relations.values():               # member ways that carry no tags of their own
        for m in members:
            if m["type"] == "way" and m["ref"] not in ways and m.get("geometry"):
                own = elements.get(("way", m["ref"]))
                ways[m["ref"]] = ([node(p) for p in m["geometry"]], {}) if own is None else (own["nodes"], own.get("tags", {}))
    for refs, _ in ways.values():
        for ref in refs:
            nodes.setdefault(ref, {})

    def lines(tags, name=None):
        if name:
            tags = {**tags, campus.REF: name}
        return "".join(f"  <tag k={quoteattr(k)} v={quoteattr(v)}/>\n" for k, v in sorted(tags.items()))

    half = max(abs(v) for v in campus.walkable(MARGIN)) / 80000     # degrees: even on both sides of the origin
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n'
                '<osm version="0.6" generator="tools/blender/snapshot_to_osm.py" upload="never" copyright="OpenStreetMap and contributors"'
                ' attribution="https://www.openstreetmap.org/copyright" license="https://opendatacommons.org/licenses/odbl/1-0/">\n'
                f" <!-- {campus.CREDIT}, ODbL 1.0. Positions are moved by up to 2 m: never upload this file. -->\n"
                f' <bounds minlat="{campus.LAT0 - half:.7f}" minlon="{campus.LNG0 - half:.7f}"'
                f' maxlat="{campus.LAT0 + half:.7f}" maxlon="{campus.LNG0 + half:.7f}"/>\n')
        for ref, tags in sorted(nodes.items()):
            lng, lat = campus.to_blosm(*campus.to_local(*where[ref]))
            f.write(f' <node id="{ref}" version="1" lat="{lat:.10f}" lon="{lng:.10f}"' + (f">\n{lines(tags, f'node/{ref}')} </node>\n" if tags else "/>\n"))
        for ref, (refs, tags) in sorted(ways.items()):
            f.write(f' <way id="{ref}" version="1">\n' + "".join(f'  <nd ref="{r}"/>\n' for r in refs)
                    + (lines(tags, f"way/{ref}") if tags else "") + " </way>\n")
        for ref, (members, tags) in sorted(relations.items()):
            f.write(f' <relation id="{ref}" version="1">\n'
                    + "".join(f'  <member type="{m["type"]}" ref="{m["ref"]}" role={quoteattr(m["role"])}/>\n' for m in members)
                    + lines(tags, f"relation/{ref}") + " </relation>\n")
        f.write("</osm>\n")
    return len(nodes), len(ways), len(relations)


if __name__ == "__main__":
    ask = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ask.add_argument("--out", type=Path, default=campus.OUT / "campus.osm")
    ask.add_argument("--everything", action="store_true", help="the whole snapshot, not only the walkable map")
    a = ask.parse_args(campus.own_args())
    n, w, r = write(a.out, a.everything)
    print(f"{a.out}: {n} nodes, {w} ways, {r} relations, {a.out.stat().st_size / 1e6:.1f} MB")
