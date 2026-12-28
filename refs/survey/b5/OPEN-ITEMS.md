# b5 open items

This is the work list of everything in `CHANGE-PLAN.md` (both passes) and the researcher's last
notes that is **not yet fully in the code**. I checked each item against branch `life-and-light`
at e0b9217 on 2026-12-06. Fully applied items are left out; each group ends with a one-line count
of them.

Each group lists the items a local agent can do today first, then CONFLICT, then NEEDS A PHOTO.
Statuses:
- **NOT APPLIED**
- **PARTLY**
- **SKIPPED** (by a standing decision)
- **CONFLICT** (two sources disagree, or the source disagrees with what is built)
- **PHOTO** (needs a photo to settle)

Confidence words are the researcher's: READ, ESTIMATE, NOT RESOLVED. Chainage `s` is metres west
of the tunnel portal.

Standing decisions:
- **D1** The scene shows Warren finished (CLAUDE.md). REPLACED on 27 December 2026 by the owner: Warren as it stands today, `../warren-today.md`.
- **D2** No Kenmore roof sign. (Changed by the owner on 27 December 2026: the CITGO sign is built, `refs/survey/roof-sign.md`.)
- **D3** No Type 10 cars.
- **D4** No BU mascot or wordmarks (CLAUDE.md).

## (a) Road network and signals

1. **NOT APPLIED. Boarding islands at the far-side Phase 2A stops.**
   - Where: Buick westbound (s ~1460), Babcock westbound (~1920) and eastbound (~1890), Pleasant eastbound (~1640). These are `BUS_STOPS` entries with `far: true` in `tools/bake_roadnet.mjs`.
   - What: the cycle track passes *behind* the island; riders yield to people crossing from the island to the sidewalk.
   - Confidence: the islands are READ. Their size is NOT RESOLVED, so label any size you choose.
   - Code: the island surface goes in `tools/patch_ground.mjs` and `src/markings.js`; the track detour behind the island goes in the bake's bikeway pieces (BIKE_PLAN rows at those chainages).
2. **NOT APPLIED. The BU Bridge's own bike lane is an unprotected centre "pocket" lane between the bridge's traffic lanes.**
   - Confidence: READ (second pass, item 27).
   - Code: `tools/bake_roadnet.mjs` bikeways on the bridge edge. Today the bridge only gets the OSM cycleway tags, if it has any.
3. **CONFLICT. Left turns across the reservation.**
   - Built: `LEFT_ACROSS_OK` in `tools/bake_roadnet.mjs` allows only eastbound Comm Ave onto the bridge.
   - Survey: "protected turn lanes and signal phasing" in Phase 2A (READ). The second pass estimates striped left pockets, 3.2 m wide, at Kenmore Busway/Beacon, Blandford/Silber, St Mary's, Carlton/BU Bridge, St Paul/Buick, Pleasant/Harry Agganis Way, Babcock and Brighton Ave, with none at Granby or Cummington (ESTIMATE).
   - To settle: OSM `turn:lanes`, or a photo of each junction. If confirmed, add `[lng, lat, r]` entries to `LEFT_ACROSS_OK` plus pocket lanes.
4. **CONFLICT. Cummington Mall (s 553).**
   - Built: closed to vehicles, which follows the second-pass ESTIMATE that it is a pedestrian mall.
   - Chunk 1 read OSM as N:Y S:Y, meaning vehicles cross (ESTIMATE that it is signalised).
   - To settle: a photo.
5. **PHOTO. Extent of the brick track at the student union.**
   - `BIKE_PLAN` in `tools/patch_ground.mjs` defaults three rows to a painted lane: north side s 760-810, and south side s 760-872 (NOT RESOLVED).
   - The north brick section at 810-872 is from the repo's own observation.
   - This is handoff #66 item 3.
6. **PHOTO. Raised crosswalks and protected-intersection islands west of the bridge.** READ that there are "many"; which junctions is NOT RESOLVED.
7. **PHOTO. Some Phase 2A blocks may still have three westbound lanes** (READ "for much of the route"); which blocks is NOT RESOLVED.
8. **PHOTO. Crowninshield Rd (s ~1826).**
   - A train grade crossing where operators wait for a signal (READ, NTSB). It sits inside the east end of the Babcock platform (built at s 1763-1825). The bake has no rail crossing there.
   - What vehicles or people cross there: NOT RESOLVED.

Checked and applied: 12 items.
- bike facility per stretch and side, the 1.7 m track offset and 0.91 m buffer, painted lane beside the traffic
- cyclist signals at Carlton and the bridge
- two rights plus one straight off the bridge
- Brighton Ave signalised; every vehicle crossing signalised; Amory a pedestrian signal
- route 57 stops offset by side; shuttle stops; the 47/85 stop at University Rd
- Comm Ave widened with parking strips

## (b) Ground painting (`src/markings.js`, `src/ground.js`, `tools/patch_ground.mjs`)

1. **NOT APPLIED. Kenmore Square surfaces.**
   - Intersection paving: Hanover Prest Brick pavers. Sidewalks: wire-cut brick. Crossings: paver paths in contrasting colours. Around the centre island: steel fencing on granite piers. All READ.
   - Code: `src/markings.js` (a Kenmore paving class like `unionBrick`, and a crossing style keyed on the busy-crossing test). The fence goes in props, `src/props-data.js`, or the generator.
2. **NOT APPLIED. BU Beach noise berm.**
   - A grass berm along the whole Storrow Drive edge, 1.5-2.4 m high (berm READ, height ESTIMATE): a gentle rise from the lawn, a steeper fall to the road.
   - The ground is flat, so the berm needs geometry: a strip mesh in `src/ground.js` or a generated prop, plus a height function for `player.setGround`.
3. **NOT APPLIED. Student Village interior.**
   - Part of it is a surface car park ("Site AA", between 33 Harry Agganis Way and 10 Buick St, READ). The rest is a roof-deck courtyard.
   - Code: `areas.parking` / `areas.plaza` in `public/data/ground.json` via `tools/patch_ground.mjs`.
   - Where the car park ends and the courtyard starts is NOT RESOLVED, so draw only the parking you can place and label it.
4. **NOT APPLIED (low). The Fox Fountain Patio as its own paved surface** at the rear of 775, facing BU Beach. People already treat it as a separate room (`src/people-places.js`); the paving does not.
5. **PARTLY. Rail grade crossings.**
   - Wanted: paved full depth, a bare flangeway slot, no tactile strip, no rubber filler (READ).
   - Missing: no flangeway slot is drawn (`src/transit.js` crossing gaps).
6. **CONFLICT (low). Tactile pads.**
   - Built: at both kerbs of every signalised crossing (`src/markings.js` `TACTILE`).
   - Survey: READ only west of the bridge (Phase 2A); east of the bridge (Phase 1) is not established.
   - To settle: a photo east of the bridge.
7. **NOT APPLIED. The Mall's Kenmore Block, east of Kenmore.** About an acre of lawn, trees and brick plazas (READ). Width and paths are NOT RESOLVED. Check what `ground.json` already draws there before adding anything.

Checked and applied: 7 items.
- painted lane lines and symbols with no green
- the red brick track with charcoal symbols
- the asphalt track, buffer strip and granite kerbs
- the Marsh Plaza granite field with banding
- the seal disc
- the union plaza in running-bond brick
- the St Mary's brick crossing

## (c) Transit (`src/transit-data.js`, `src/transit.js`, `src/transit-schedule.js`)

1. **NOT APPLIED. Train cars.**
   - The researcher's note: a newer car leading, an older car trailing, two cars per train.
   - Survey: the Type 8 lead is three-section with two articulations and three sliding doors per side, 22.6 m. The Type 7 trailer is two-section with one articulation and two outward-folding doors per side, 22 m. Both run pantographs. READ dimensions, ESTIMATE mix.
   - Built: `buildSection` in `src/transit.js` makes every car two sections (`SL 11.2`, `ART`) with "two double doors each side". Give the lead car three sections and the trailer folding doors.
   - Colour: keep the built silver/green (repo observation).
2. **NOT APPLIED. BU East shelter colours.**
   - BU East shares BU Central's 2002-03 contract: red frame `#C0392B`, dark green screens `#3E6B4F`, light grey roof `#B8BCBE` (ESTIMATE, medium).
   - Today `kind: 'canopy'` uses neutral `canopyFrame` / `canopyRoof` in `src/transit.js`. Keep the form and the lifts; recolour only.
3. **NOT APPLIED. Kenmore busway canopy.**
   - Nine stainless elliptical half-arch ribs at 4.88 m centres, about 7.9 m wide by 39.6 m long, structural glass with glass purlins (READ).
   - The section of a cone means each rib's profile differs along the length (READ).
   - All ribs spring from one edge and cantilever over the busway (strong ESTIMATE; which edge is NOT RESOLVED).
   - Position: Kenmore Busway, -71.09525 / 42.3489.
   - Code: a new `landmark_*` in `tools/make_building_models.py`, or a prop. Nothing exists today.
4. **NOT APPLIED (low). Overhead pole foundations:** cast-in-place piers at least 0.46 m above grade (READ for the GLX standard, ESTIMATE for this line). Pole bases in `src/transit.js`.
5. **NOT APPLIED (low). Packard's Corner: a small A-branch track and switch remnant** curving into the B line at the intersection (READ). Add it as extra track in `src/transit.js` near the `packards` stop.
6. **NOT APPLIED (low). Amory and Babcock canopies:** the frame and roof read white or near-white, with colour only in the wavy side panels (weak ESTIMATE). The panel colours are NOT RESOLVED: leave them neutral. This is `wavy` in `src/transit.js`.
7. **CONFLICT. Fence west of the bridge.**
   - Built: chain link from the cut to the crossover (`BARRIER_STRETCHES`).
   - NTSB: a kerb-separated guideway with no fence, BU Bridge to Babcock (READ).
   - The repo's own survey says "continuously fenced".
   - This is handoff #66 item 2: settle with a photo between Amory and Babcock.
8. **CONFLICT. Packard's Corner position.**
   - Built: `STOPS.packards` at -71.125031, about 110 m west of the Brighton Ave junction.
   - Chunks 1 and 6: around -71.1236 at Brighton Ave, the only entrance on the south sidewalk of that intersection, the median between the westbound lanes and a north frontage road.
   - This is handoff #66 item 1: settle with the OSM platform ways or a photo. Check the frontage road at the same time.
9. **PHOTO. Amory and Babcock platform edges:** possibly a true truncated-dome strip, since these are 2021 new builds (ESTIMATE). Built as a painted band. The fence pattern there is also open.
10. **PHOTO. Platform lengths at BU East and BU Central** (ESTIMATE 42.7-61 m; built 62 m). Take them from the OSM platform-way extents minus 3 %.
11. **SKIPPED (D3). Type 10 cars.**

Checked and applied: 11 items.
- per-stop designs: Blandford, BU East layout, BU Central red/green ×2 with the mini-high, Amory and Babcock at 68.6 m with 45.7 m canopies, Packard's dome shelter inbound
- platform heights 0.44 / 0.22 m
- jersey barrier on the inbound side at Packard's only
- side poles
- ballast
- speeds 11.2 / 4.5 m/s
- headway 480 s
- Blandford kept open as built (#64)

## (d) Traffic (`src/traffic-sim.js`, `src/traffic.js`, `src/vehicles.js`)

1. **PARTLY. Cyclist volume.**
   - Survey: about 10 % of vehicles on Comm Ave, rising to 22 % of eastbound vehicles 08:00-10:00 and 16 % of westbound 17:00-19:00; about 1,900-2,700 bikes a day two-way (READ).
   - Built: `PEOPLE.bikeCapacity 30` in `src/people-sim.js`, a fixed cap with no ratio to traffic, no peak and no direction bias.
2. **NOT APPLIED (low). Ride-hail permit plate** in a windscreen corner on some sedans and SUVs, and **a salt-and-grime film on the lower third of bodies in term time** (ESTIMATE, no source). Both go in `src/vehicles.js`.
3. **NOT APPLIED (low). Warren garage:** one entry, one exit, one loading dock (READ); the garage is not a traffic source today. Code: `src/traffic-sim.js` spawning.

Checked and applied: 8 items.
- type shares and paint weights
- 95 % parking from the strips
- double parking
- two bus roof variants
- the shuttle (40 ft and 60 ft articulated, with wraps)
- bus spacing from the headway
- no articulated MBTA bus

## (e) People and places (`src/people-places.js`, `src/people-sim.js`, props)

1. **NOT APPLIED. Public art props** (READ positions, from the BU arts register): *Untitled 775* on the GSU plaza; *Explosions* on the plaza in front of 590 (Metcalf); *Armillary Sphere* outside COM; murals as flat colour fields on BU Academy's west wall, the 855 lot (survival unknown) and the turf piece at the west end of the 820 Booth plaza. Code: `src/props-data.js`.
2. **NOT APPLIED (low). Agganis event nights:** crowds, queue lines, cars queuing for the garage. Today there is no event schedule.
3. **CONFLICT. "Free at Last" position.**
   - Built: `src/props-data.js` at -71.1065638 / 42.350349, near the plaza centre (from the OSM node moved by Flowcast).
   - The repo's photo survey and #55 put it at the plaza's EAST edge on a low plinth.
   - To settle: a photo.
4. **APPLIED December 2026 (the walkway; the hotspot is not reduced). Warren frontage:** a covered walkway until Aug 2028, and a dorm hotspot reduced for the closed tower.
5. **SKIPPED (D4). The Rhett bench:** a mascot sculpture.

Checked and applied: 9 items.
- seal avoidance
- GSU plaza and Fox Fountain Patio rooms with a clear spine, flank benches, east racks and a repair station
- the BU Beach lawn
- the 725 dock
- per-stop platform access ends
- bus queues
- the busy St Mary's crossing
- standing only on the chapel steps

## (f) Night (`src/citylights.js`, `src/citylights-windows.js`)

1. **NOT APPLIED. City street lamps at the Kenmore end:** 24 ft 10 in (7.57 m) steel posts with a 5 ft 1 in (1.55 m) single arm (READ, from a Kenmore Square / Mall source).
   - Built: `LAMPS.street.height 8.6`, `armReach 1.35`.
   - Apply at the Kenmore end; elsewhere this is an ESTIMATE.
2. **DROPPED, 25 December 2026. The CDS crown at night:** there is no open-air pavilion on top, the finished building ends in a closed box (`refs/survey/cds-as-built.md`).
3. **PARTLY (low). CAS / Theology limestone at night:** a cool grey wash on the lower 2-3 storeys and an amber bleed from the chapel floodlight at CAS's west end (ESTIMATE). Missing from the `looks` entries.
4. **APPLIED December 2026. Warren:** Tower B dark, construction floods, the lit covered walkway.
5. **DONE, 27 December 2026. The Kenmore roof sign and its two night states**: `refs/survey/roof-sign.md`.

Checked and applied: 10 items.
- no facade washes
- CDS banded by block (since replaced: `refs/survey/cds-as-built.md`)
- GSU even, white and late
- CAS/Theology by bay
- StuVi patches and crown
- Agganis dark with a bright pavilion
- the FitRec rotunda zone
- One Kenmore base band
- BU Beach path lamps thinned
- banners: campus stretch only, none on the Brookline south side

## (g) Landmarks (`tools/make_building_models.py`)

1. **DONE 27 December 2026 (`../student-union-front.md`). GSU height.**
   - Filed B+5 at 60 ft, i.e. 18.3 m (READ, IMPNF).
   - Built: `GSU_TOP 14.9` (parapet 16.2 m) with the storeys following a 4-level reading.
   - Raise the GSU constants and `GSU_Y_GROUND` storey lines to 5 above grade.
2. **NOT APPLIED. Warren Towers.**
   - Podium B+3 (READ). Built `WARREN_POD_YS` has 4 storeys to 15.5 m.
   - The roof element is a mechanical penthouse up to 25 ft, 7.6 m (READ, "up to"). Built `WARREN_ROOF_BAND 3.6` is about 1.25 storeys.
   - Tower roof 184 ft (56.1 m): built 55.4 m, fine.
3. **DONE. FitRec rotunda** (December 2026, `tools/closeup/arena_fitrec.py`; facts in `../realism/arena_fitrec_as_built.md`).
   - Glass and pale metal with no brick; the doors are in the lobby box west of it. The climbing wall is not drawn (opaque glass).
4. **NOT APPLIED. Mugar.**
   - Filed B+6+P, 114 ft, 34.7 m, measured from the Bay State Rd grade; it reads as about 6 storeys plus a penthouse above the Comm Ave plaza (READ).
   - Built: the OSM 23.4 m tag; there is no `HEIGHT_OVERRIDES` entry for `way/130209089`.
   - The ground is flat, so pick a height between the two and add the penthouse.
5. **NOT APPLIED (low). Free at Last** is drawn as a prop; only its position is open, see (e)3.
6. **SETTLED 27 December 2026: no such wing, but brick on all sides save the avenue. GSU west wing with brick infill** (built in `landmark_gsu`, the `vwest` block).
   - The researcher's last note says the dark brick infill is probably Mugar or the Law Tower, not the GSU.
   - That inference rests on putting Mugar and the Law Tower WEST of the GSU; they are EAST (checklist longitudes). So the evidence is weak either way.
   - To settle: one photo of the GSU's west end.
7. **SETTLED 27 December 2026: it exists and holds the main entrance. GSU two-storey east link to Mugar** (built). The second pass says the GSU "abuts Mugar directly", inferred only from no source describing a link. To settle: a photo.
8. **SETTLED. Agganis entrance corner: both.** Main entrance and box office at the south-east corner (READ), a second canopied entrance with the statue at the south-west (photos). Both built; there is no pavilion in the middle.
9. **SETTLED 25 December 2026: brick, straight columns (`refs/survey/kenmore-buildings.md`). One Kenmore Square.** Built from photos: six brick storeys plus two set-back glass storeys. Documents: precast, a stepped curved corner on raked columns, five roof terraces. Photos win until someone looks.
10. **SETTLED. Flagpoles:** eight on the arena, twelve on FitRec's avenue front (photos of March 2022). Built.
11. **PHOTO. StuVi 1 cladding** (built "buff"; ESTIMATE red-brown brick).

On the limestone range (the researcher's note 2): **no conflict.** Filed heights are CAS 80 ft and Hayden 79 ft overall. Built: CAS front parapet 21.6 m with a set-back top storey to 24.4 m, Hayden 24.1 m, Theology body 24.4 m. That gives the "visible height step at the seam" seen in the photos and still one 80 ft cornice band. The "seven storeys" is B+6+P. Stone Science is lower (19.4 m built against 62 ft = 18.9 m filed), as filed.

Warren's copper-coloured window surrounds (note 4): already built as the terracotta surrounds, `WARREN_TERRA #C1663A`.

Checked and applied: 12 items.
- StuVi 1 as three towers at 59.4 m
- StuVi 2 at 86.6 m with two towers, darker terracotta and a crown band
- Agganis crown at 20.4 m, curved front and flags
- Fenway's seven towers with two in the Lansdowne sidewalk
- CDS: five blocks, 4-storey podium, open crown, louvres and corner terraces (since rebuilt as finished, six blocks and a closed top: `refs/survey/cds-as-built.md`)
- CAS, Hayden and Theology heights
- Law Tower red/green panels
- West Campus dorm heights
- Warren copper surrounds

## (h) Ordinary buildings (`tools/make_building_models.py`: `ORD_*`, `build_ordinary`, style dicts near line 7060)

1. **NOT APPLIED. Photonics (`way/29581513`).** Nine storeys on a three-storey base, and **four symmetrical corner towers, each with a crown** (READ). The crown form is NOT RESOLVED, so use plain caps. Today it has the 49.5 m height and a banded box only.
2. **NOT APPLIED. HoJo (`way/814309584`, row 89).** The bottom two levels are open-sided parking decks under seven room floors (READ that it is B+8; the decks are ESTIMATE). Long horizontal motel banding.
3. **NOT APPLIED. Metcalf (`way/29638497`).**
   - Three joined industrial masses with different window grids and parapets (READ).
   - A two-storey rooftop HVAC box above the 18.3 m roof (READ).
   - Full-height green pipes in the atrium, visible through the glass, `#2E7D4F` (READ).
4. **NOT APPLIED. Morse Auditorium (`way/337210330`).** A green copper dome `#6F8F7A` over a three-level marble mass `#D8D5CC` with heavy vine `#4E6B3C`, on the Blandford St corner (READ). Today it is plain limestone style.
5. **NOT APPLIED. CFA (`way/29680728`).**
   - A Tudor-arch display arcade along the ground floor, copper lanterns, carved capitals (READ).
   - Today: limestone style at 24.7 m. Model the capitals as plain blocks, no figures.
6. **NOT APPLIED. Booth Theatre (`way/825285416`).**
   - A 12.8 m glass north wall leaning back 14°, behind a UHPC scrim frame `#CBB89A` (READ).
   - Diagonal colour-shifting aluminium at the north corners; Ipe wood on the south (READ).
   - Today: glass with fins.
7. **NOT APPLIED. Myles Standish (`way/29557600`).**
   - A wedge with a ship's-prow point at the Beacon St / Bay State Rd fork, and an E-plan with light courts (READ).
   - Granite base on floors 1-2; black window frames on floors 1-2 and white above (READ).
   - Restored two-storey storefronts with canopies at both entrances; no cornice; a stone band at the ninth floor.
8. **NOT APPLIED. BU Academy (`way/29922737`).** Limestone with carved shell and aquatic relief: blank relief panels, no sign (READ). Its mass stands on the University Rd line.
9. **NOT APPLIED. Sargent (`way/29579939`).** The OSM way is probably only the low front wing; the B+7, 75 ft main block stands behind it (ESTIMATE). Today the whole way is raised to 22.9 m.
10. **PARTLY. CILSE (`way/337489367`).**
    - Built: glass with fins at (1.3, 0.7, 0.35). The survey's fins are U-channel, about 0.10 m wide and projecting 0.36 m (READ).
    - Missing: the grey diagonal floor-line cuts `#8E8E8B`, the copper soffit `#A6603C`, the rounded corner.
11. **BUILT 25 December 2026 (`refs/survey/kenmore-buildings.md`); the steps in height are not. Hotel Buckminster (`way/286531247`).** Storeys step by elevation: 6 on a raised basement at Beacon St, 6 at Kenmore, 5 at the Brookline Ave corner. A rounded Kenmore corner; bow stacks in bays 1/4/6/9 on Brookline Ave (READ). Today only the bow rhythm via the `apt` type, if it is typed at all.
12. **NOT APPLIED (low). 497 Comm Ave:** a round corner with a conical cap answering the Buckminster (READ that the corner is rounded; the conical roofs are not confirmed by the BLC report).
13. **PHOTO / OSM. Row 90, "Kenmore Tower" (`way/29613388`, 38.4 m).**
    - Filings: 560-574 is a ~1954 commercial block or a one-storey bank. The geometry may belong to another building.
    - Not addressed in code. Do not model the pending 29-storey scheme.
14. **PHOTO / OSM. Type A rows 126-137 and 139-146:** street wall or Bay State Rd? 645-665 was a car park in 2012. Only `way/29936567` (row 165) is re-fronted in `ORD_FRONT_STREET`.
15. **PHOTO. 830-846 (`way/1189678829`) at the filed 6.7 m:** low for a showroom; flagged in `ORD_HEIGHTS`.

Checked and applied: 14 items.
- the four types
- filed heights in `ORD_HEIGHTS` (CFA, Sargent, Fuller, Booth, SHA, the auto row, 730/736/742/750, 881, 949/971/985, 704/718, 580, Metcalf, Photonics, BU Academy, Myles, The Towers, HoJo)
- the decode rule
- the Brookline auto row south side from St Mary's west
- second-rank fronting for row 165
- the saw-tooth terrace
- Fuller limestone pilasters
- shops cut into a share of the row houses
- Flemish gables
- flat fronts east of Kenmore
- the Kenmore-end apartment houses

## (i) West end (generator, ground)

1. **NOT APPLIED. Nickerson Field.**
   - The original 1915 Braves Field outer wall encloses the field, except a 2008 wrought-iron section along Harry Agganis Way (READ).
   - The Spanish Colonial ticket office survives on Harry Agganis Way with its ground-level arches walled in (READ).
   - Today the field's stands come from the sports layer; there is no wall and no ticket office. Code: the generator, a new context landmark.
2. **NOT APPLIED (low). Auto-row corners:** 1065 Comm Ave's Art Deco centre and the Packard Building (Albert Kahn; showroom with fluted columns and condos over shops) at the west edge (READ). The Packard Building is done (`refs/survey/west-front.md`); 1065 is still open.
3. **SETTLED. 996 Comm Ave "triangular":** the lot is not; the note most likely means the street gable. Side street: Crowninshield Road. Built, see `refs/survey/west-small-as-built.md`.
4. **PHOTO. Brookline south side street furniture** (lamp, sign and hydrant types): NOT RESOLVED. Do not copy the BU lamp blindly.

Checked and applied: 6 items.
- the two sides as different places
- the auto row heights and frontages
- the north low strip and 1019
- the dorm heights
- banners off the Brookline side
- Phase 2A ending at Alcorn

## Needs a person with a phone

1. **Handoff #66 (unanswered):** the Packard's Corner platforms relative to the Brighton Ave junction and the north frontage road; the barrier between Amory and Babcock (chain link or kerb only); where the red brick track at 775 starts and ends, both sides.
2. GSU: storeys from the plaza, the west end's dark brick infill, the east link to Mugar (yes or no).
3. Cummington Mall: can cars cross the reservation; is there a signal.
4. Per junction: left pockets and lefts across the reservation, signal heads, raised crosswalks, Crowninshield's crossing.
5. Free at Last: plaza centre or east edge.
6. Agganis: flagpole count, which corner the entrance is on, where the statue stands.
7. One Kenmore Square: brick with a glass top, or a precast stepped curve.
8. Amory and Babcock: platform edge, fence pattern, canopy panel colours.
9. Row 90 at 560-574 Comm Ave; rows 126-146 (street wall or Bay State Rd).
10. Tactile pads at crossings east of the bridge.
11. Brookline south-side lamps and signs; the 996 triangle; StuVi 1 cladding; where the Student Village car park ends.
