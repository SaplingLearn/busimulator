# Crew `furniture`: covers, feet and street furniture

Branch `realism/furniture`: `realism/streets-tier` (covers and feet) and `realism/streets-next` (up to 509b068) joined into it. How a
piece is made: `docs/streets/FURNITURE-PARTS.md`. What is written about the covers in `covers.md` is older than this page.

## Done

- **One set of feet.** `lamp_feet` is the one of streets-next (by kind of lamp), with the torn tape, steel bands and blank tags of the
  other. `signal_feet` is new: concrete pad and mortar under the posts, round footing, flange, anchor bolts and stiffeners under the
  masts, all from `src/signal-shapes.js`. The old one drew a second base over that of `signal_posts`.
- **Drains stand where the city recorded them** (`records.catchBasins`): the record says where along the street, the kerb how far out.
  A rule places them only in Cambridge and Brookline, where there is no list.
- **Survey marks**: sprayed strokes in three layers with round ends, thinning out, a few drops. Vault grates: bars at 30 mm.
- **New**: street cabinets (the louvred box round a lamp of the avenue, phone cabinet, phone pillar), alley bins (skips, carts, bags,
  cardboard), tables (picnic tables at the 22 recorded places, ten cafes), scooters at busy racks.
- Bike-share stations keep out of the kerbed beds of trees. All 22 stand; letter boxes confirmed by eye.
- **Night**: the pools of lamp light lay 12 cm up and veiled every foot. They lie at 3.5 cm now (`poolY`, `src/citylights.js`).

## Scores

By this crew, which did not build the first ten furniture parts or the covers, but did build those marked *. Order: shape, size and place, surface, wear,
ground, night, no repeats, speed. The rule: no 0, at most two 1s.

| Part | S | P | Su | W | G | N | R | Sp | What still gives it away |
|---|---|---|---|---|---|---|---|---|---|
| hydrants | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 610 to 690 triangles |
| compactors | 2 | 2 | 1 | 2 | 2 | 2 | 1 | 2 | its back is one dark slab |
| litter baskets | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 1 | form is a guess |
| iron benches | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 1 | clean iron |
| other benches | 2 | 2 | 2 | 1 | 2 | 2 | 1 | 2 | granite has no speckle |
| hoops, rings | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 | |
| bollards | 2 | 2 | 1 | 1 | 2 | 2 | 2 | 2 | plain stone |
| bike-share stations | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 1 | places are the nearest free ground |
| letter boxes | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 | |
| street cabinets * | 2 | 1 | 2 | 2 | 2 | 2 | 2 | 2 | places by rule |
| alley bins * | 2 | 1 | 2 | 2 | 2 | 2 | 2 | 1 | places by rule; up to 2,800 a cell |
| tables * | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 1 | clean; up to 3,640 a cell |
| scooters * | 2 | 1 | 2 | 1 | 2 | 2 | 2 | 2 | black on black |
| manholes, valve boxes, steel plates | 2 | 2 | 1 | 2 | 2 | 1 | 2 | 2 | veiled in the pools at night |
| drains | 2 | 2 | 1 | 2 | 2 | 1 | 2 | 2 | no depth; veiled at night |
| hand holes | 2 | 2 | 2 | 2 | 2 | 1 | 2 | 2 | veiled at night |
| vault grates | 2 | 1 | 2 | 2 | 2 | 1 | 2 | 2 | sizes and places ESTIMATE |
| survey marks | 2 | 2 | 2 | 2 | 2 | 1 | 2 | 2 | |
| lamp feet | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | |
| signal feet * | 2 | 1 | 2 | 2 | 2 | 2 | 2 | 2 | flange is an ESTIMATE; at night the mast itself is unlit |

Looked at in the game: 72 pictures at 1.1 to 8 m (a few blocked by a car or a passer-by), 19 of them at 21:00. Not every kind was looked at by night (letter boxes, racks,
bollards, scooters, survey marks and vault grates were not, their N follows from the same lighting), and the change from the close shape
to the one seen from afar was not checked by eye for the new parts.

## Cost

High preset, headless, `t=40`: calls, triangles. "Before" is streets-next without this branch (5c1e81f, measured by crew trees).

| View | before | with this branch |
|---|---|---|
| Kenmore busway, west, 18:00 | 58, 532,819 | 58, 543,195 |
| Kenmore busway, east, 18:00 | 46, 325,900 | 49, 343,191 |
| Bridge, east, 17:30 | 58, 460,243 | 59, 463,947 |
| Packard's Corner, 17:30 | 60, 455,655 | 63, 470,243 |
| Avenue at Blandford St, east, 18:00 | 55, 386,953 | 57, 395,644 |
| the same, west | 59, 422,584 | 61, 450,285 |
| Avenue at Marsh Plaza, east, 13:00 | 54, 381,596 | 54, 393,639 |
| from 90 m up | 49, 431,057 | 50, 429,163 |

It does make the views dearer, at street level by 4,000 to 28,000 triangles and up to 3 calls; Packard's Corner is one call over the 62. About half is parked bikes: 22 stations of docks are full of them now, where two were.
Bikes beyond 22 m throw no shadow and end at 70 m for that reason. The close tier file is 7.8 MB zipped, 3.39 million triangles; the fullest cell
holds 9,294 of 12,000.

## What whoever joins it must know

- `src/parked-bikes.js` here is a stand-in: **take crew vehicles' file**. It reads the same items (`rack`, `ring`, `dock`; +z is the
  side a dock's bike stands on, 0.75 m out); `it.side` says on which sides of a rack there is room.
- **`BIKE_SHARE` in `src/furniture/shared.js`** has the colours of docks, pay post, panel and share bikes (until 27 December 2026 an invented dark green; now the real scheme's colours without its marks: `refs/survey/bike-share.md`). Crew vehicles has a
  constant `SHARE_BLUE` in `src/bicycle.js`: it must read this one, or the bikes turn blue again.
- `src/player.js`: a bike rolls out the other way when the end the rider stands at is shut.
- `src/people-places.js` no longer has `docks`, `dockRows`, `parked`; `src/people.js` no longer draws racks, benches, docks or parked bikes.
- `src/street-furniture.js`: `connect(streets)` must be called after `createStreets()`, and `createStreets` needs `{ lamps }`.
- If crew surfaces takes the light pools away, `lampLit()` (`src/lamp-light.js`) must light flat pieces too: today it leaves out what
  lies lower than `poolY`.
- `tools/robot/walk.mjs`: a rider who gets on a bike may swing over a rack, a ring or a dock, as it was for a hoop.
- `tools/test_street_records.mjs` lets a lamp's supply box stand round its own lamp.
- Two lists are typed from the study, as no snapshot has them: the bike-share stations (`LIVE` in `bike_docks.js`) and the cafes
  (`CAFES` in `cafe_tables.js`). Everything is moved to free ground from there.

## Tests

On the final state (22 December): `npm run streets:check` 42 parts, all good; `npm run build`; all of `npm test`, exit 0 (the robot: 767 places,
264 explained, nothing of the worst kind).

## Not done

- Drains have no depth: the ground is drawn over what lies lower. At night the pools still wash flat covers out, as they add light.
- Which lamps have a supply box, and where phone cabinets and skips stand, is a rule (ESTIMATE). A cabinet can stand before a shop window.
- The four benches seen on photographs and the bench kinds by place are typed too (`bench_others.js`), as before.
- 29 grey bollards of the buildings file still stand at Marsh Plaza among ours.
