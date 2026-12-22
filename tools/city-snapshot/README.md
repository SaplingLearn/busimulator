# Public records, as fetched

Small copies of the public records behind `public/data/street-records.json`, so that the bake runs offline.
`node tools/fetch_street_records.mjs --refresh [source ...]` fetches them again (every source, or those named by id),
`npm run records` only bakes. Each file is gzipped JSON: `id, name, holder, page, licence, licenceUrl, updated` (the
date the publisher gives), `fetched`, `fields` and `rows` (`[lng, lat, ...fields]` for points, `[...fields, line]` for
lines and areas). Only what lies in the map and only the fields the bake reads are kept: no inspectors' names, no notes,
no wording of signs.

| Files | Holder | Licence | May it be shipped here |
|---|---|---|---|
| `boston-*` | City of Boston | PDDL 1.0 (public domain) | yes, no condition; named in the credits anyway |
| `cambridge-*` | City of Cambridge | PDDL 1.0 (public domain) | yes, same |
| `openstreetmap*` | OpenStreetMap contributors | ODbL 1.0 | yes, with the credit line, and data made from it stays under the ODbL |

`public/data/street-records.json` mixes them, so as a whole it is offered under the ODbL 1.0, like `ground.json`.
Sources that were found and not used, with the reason: `docs/streets/reports/records.md`.
