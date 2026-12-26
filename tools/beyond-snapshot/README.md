# The town round the map, as fetched

Small copies of public data for some 900 m round the walkable map (towers farther out, to 2.3 km), so that
`node tools/bake_beyond.mjs` (`npm run beyond`) runs offline. `node tools/fetch_beyond.mjs` fetches them again; it keeps
what it has downloaded in `tools/cache/beyond/`. Each file is gzipped JSON: `id, name, holder, page, licence,
licenceUrl, fetched`, the publisher's `updated` where there is one, `unit`, `fields` and `rows`. Only shapes, heights and
kinds are kept: no addresses, no owners, no names of buildings, shops or streets.

| Files | Holder | Licence | May it be shipped here |
|---|---|---|---|
| `boston-buildings`, `tall-buildings` | City of Boston, Buildings with Roof Breaks | PDDL 1.0 (public domain) | yes, no condition; named in the credits anyway |
| `cambridge-buildings`, `tall-buildings` | City of Cambridge, Buildings (heights in feet there) | PDDL 1.0 (public domain) | yes, same |
| `trees` | City of Boston (BPRD Trees), City of Cambridge (Street Trees); 3226 of OpenStreetMap | PDDL 1.0; ODbL 1.0 | yes, with the credit line |
| `land-cover` | MassGIS, 2016 Land Cover/Land Use | public record of the Commonwealth; MassGIS asks to be named | yes, named in the credits |
| `openstreetmap-*` | OpenStreetMap contributors | ODbL 1.0 | yes, with the credit line, and data made from it stays under the ODbL |

`public/data/beyond.json` and `public/data/beyond.bin` mix them, so both as a whole are offered under the ODbL 1.0, like
`ground.json`. Brookline has no open list of buildings with heights: its outlines are from OpenStreetMap, and where that
has no height either the bake takes one that fits the size of the house (an estimate).
