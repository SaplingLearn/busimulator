# Public records, as fetched

Small copies of the public records behind `public/data/street-records.json` and `public/data/cover.json`, so that the bake runs offline.
`node tools/fetch_street_records.mjs --refresh [source ...]` fetches them again (every source, or those named by id),
`npm run records` only bakes. Each file is gzipped JSON: `id, name, holder, page, licence, licenceUrl, updated` (the
date the publisher gives), `fetched`, `fields` and `rows` (`[lng, lat, ...fields]` for points, `[...fields, line]` for
lines and areas). Only what lies in the map and only the fields the bake reads are kept: no inspectors' names, no notes,
no wording of signs.

| Files | Holder | Licence | May it be shipped here |
|---|---|---|---|
| `boston-*` | City of Boston | PDDL 1.0 (public domain) | yes, no condition; named in the credits anyway |
| `cambridge-*` | City of Cambridge | PDDL 1.0 (public domain) | yes, same |
| `massgis-land-cover` | MassGIS (Bureau of Geographic Information), Commonwealth of Massachusetts EOTSS; land cover by NOAA's Office for Coastal Management | public record, credit asked for (see below) | yes, named in the credits |
| `openstreetmap*` | OpenStreetMap contributors | ODbL 1.0 | yes, with the credit line, and data made from it stays under the ODbL |

`massgis-land-cover.bin.gz` is not like the others: a grid of half metres over the map (run lengths, format in
`tools/cover/survey.mjs`) made from the layer "Land Cover Land Use (2016)", fetched again by
`node tools/bake_cover.mjs --refresh`. It says paved, lawn, tree, evergreen, earth or water, and roughly the use of the land; owners, parcels
and addresses are left out. Terms as far as they could be read on 2026-12-26: the service names "MassGIS, NOAA, EEA" and asks for
nothing more; the layer page on mass.gov refused to open for a program, and a search result quotes its FAQ (public records, free to use,
credit to MassGIS requested). Read the page once by hand before anything is sold: https://www.mass.gov/info-details/massgis-data-2016-land-coverland-use

`openstreetmap-sports.json.gz` is what the map says about the playing fields (sport, ground, light, running track, small stands, fences,
gates, the stadium's outline), fetched by `node tools/fetch_sports.mjs --refresh`; without the flag the tool only writes `src/sports-data.js`
from it. Names are left out. `src/sports-data.js` stays under the ODbL.

`public/data/street-records.json` mixes them, so as a whole it is offered under the ODbL 1.0, like `ground.json`.
Sources that were found and not used, with the reason: `docs/streets/reports/records.md`.
