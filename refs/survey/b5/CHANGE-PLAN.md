# b5 change plan (for the builders)

Intake of survey batch b5, 2026-12-06. No game code was changed. This file turns the eight chunks
into a list of changes, grouped by the module that would change, most valuable first in each group.

Every item gives: what to change, the numbers or positions, the confidence (the researcher's
READ / ESTIMATE / NOT RESOLVED; "repo" = the repo's own Street View or photo survey), and where it
came from (handoff #, chunk file). **CONTRADICTS BUILT:** marks items that undo something already
in the build. **NOT RESOLVED** items say so: do not guess them.

Standing rule from handoffs #55 and #58: the b5 researchers had documents only. **Where a repo file
records something seen directly (`landmark-corrections.md`, `street-life-and-night.md`,
`transit.json`, `facades.json`), the repo file wins.**

Chainage `s` = metres along the B branch west of the tunnel portal (`src/transit-data.js`),
computed at intake by projecting the survey's longitudes onto the built layout (+-10 m). Useful
anchors: Silber/Blandford 184, Hinsdale 372, Granby 440, Cummington 553, St Mary's 682,
Theology 754, GSU plaza 829, east end of the separated facility (-71.1088) 872, Carlton 926,
BU Bridge 1048, Amory 1284, Buick/St Paul 1449, Pleasant 1657, Harry Agganis Way 1677,
Crowninshield 1826, Babcock 1906, Brighton Ave (Packard's Corner) 2101, Fuller ~2200.
Layout length 2264, fence end 2072.

## Index

| Handoff | Artifact (slug, id) | File | Corrected by |
|---|---|---|---|
| #50 | busim-survey-b5-junctions-and-the-bike-facility (167) | 01-junctions-and-bike-facility.md | #55 (bike facility), #56 (track width) |
| #51 | busim-survey-b5-vehicles (168) | 02-vehicles.md | |
| #52 | busim-survey-b5-gathering-places (169) | 03-gathering-places.md | #55 (Marsh Plaza, GSU steps) |
| #53 | busim-survey-b5-transit (170) | 06-transit.md | #58 (poles, surface, fence, sign, shelters) |
| #54 | busim-survey-b5-remaining-landmarks (171) | 05-landmarks.md | #57 (Beacon Building address) |
| #55 | (correction, no artifact) | folded into 01 and 03 | |
| #56 | busim-survey-b5-the-west-end (172) | 04-west-end.md | #60 (Brookline line) |
| #57 | busim-survey-b5-night-references (173) | 07-night.md | |
| #58 | (correction, no artifact) | folded into 06 | |
| #59 | busim-survey-b5-building-rows-66-to-137 (174) | 08a-building-rows-66-137.md | #61 (ladder) |
| #60 | busim-survey-b5-building-rows-139-to-205 (175) | 08b-building-rows-139-205.md | |
| #61 | busim-survey-b5-rows-11-to-28-east-of-kenmore (176) | 08c-rows-11-28-east-of-kenmore.md | |

## Retracted claims: do NOT apply these

| Retracted | Replaced by |
|---|---|
| #50: "rip out the raised brick track from Carlton St east to Kenmore" | #55: keep the red brick track at the GSU block (775, north); painted lane at 755 and St Mary's; extent NOT RESOLVED |
| #50 / #51: "6.5 ft" track width | #56: 5 to 6.5 ft, plus a 3 ft raised buffer |
| #52: GSU plaza 1-3 risers; Marsh Plaza "no steps", "no fixed seating", coursing unknown, bollards 4-5 ft centres | #55 / repo: GSU level entry, no steps; Marsh Plaza steps on the axis + a west flight; sittable planter walls; warm grey-pink pavers with darker banding; ~30 bollards 0.8-0.9 m every 2-2.5 m |
| #53: catenary poles between the tracks, with crossarms | #58: side poles, single bracket arm, `#8A8F92` |
| #53: asphalt around and between the ties | #58: open ballast `#8E8C86`, timber ties `#6B5A46`; asphalt only at grade crossings |
| #53: black bar fence 42 in / bars 4 in (code guess); freestanding green stop sign on a post | #58: black bar fence at the BU Central platform back, chain link between stops, pipe railing + jersey barrier at Blandford; sign on the shelter at mid height |
| #54: Beacon Building "650-660 Comm Ave" | #57: 650-660 Beacon St |
| #56: Brookline strip starts at about 900 / row 177 | #60: Brookline line at about St Mary's St (730) |
| #59: height ladder h / 3.0 as evidence | #61: decoder only; a filed height wins |
| #54: "the WHOOP building moves from the Fenway to Kenmore" | Intake: already at Kenmore in the repo (row 80, `way/1188211556`, `landmark_whoop`). Nothing to move. |
| Chunk 5: StuVi 1 at ~-71.1190, west of StuVi 2 | Buick St is the EAST edge; repo row 188 at -71.115992 is right |

---

## (a) Road network and signals (`tools/bake_roadnet.mjs`, `src/signals.js`)

1. **CONTRADICTS BUILT: the Comm Ave cycle track runs everywhere (`TRACK_OFF = []`).** Change
   `TRACK_OFF`, and give it a side (it has none today), so it becomes:
   - both sides, s < ~760 (Kenmore through 755 / Theology): **no track; painted lane** in the
     roadway (falls back to OSM `cycleway=lane`, which chunk 1 says is tagged). READ (#50, #55).
   - north side, ~760 to ~810: NOT RESOLVED (default: painted lane). ~810 to 872 (GSU block,
     775): **raised red brick track**, 1.5-2 m (repo, #55). Extent each way NOT RESOLVED.
   - south side, 760 to 872: NOT RESOLVED (default: painted lane; documents say painted east of
     Carlton).
   - 872 to 1048 (Carlton / University Rd to the BU Bridge): kerb-separated lane, keep `track`
     (READ, OSM `cycleway:right=track`, #50).
   - 1048 to ~2085: raised parking-protected track, keep (READ).
   - ~2085 to ~2200: **no track; painted lane** (READ, OSM). Beyond ~2200: nothing (READ).
   Source: 01, handoffs #50, #55, #56.
2. **Track and lane offsets.** West of the bridge the track sits behind a **0.91 m (3 ft) raised
   buffer** beyond the parked cars, track width **1.52-1.98 m (5-6.5 ft)**: track centre about
   0.91 + 0.76..0.99 = **~1.7-1.9 m beyond the parking lane's kerb**, not 0.9 (`TRACK_OUT`). East of
   the bridge the painted 1.52 m lane lies **between the parked cars and the travel lane**, not
   under the parked cars: check `kind = 'lane'` (`off = w / 2 - 0.8`) against where
   `src/traffic.js` parks cars (`kerbGap 1.25`). READ (#56, #51); parking width NOT RESOLVED.
3. **Cyclist-only signals**: an eastbound bike signal at the BU Bridge (s ~1048, head start vs
   right hooks) and a second at Carlton St (s ~926). READ (#50, BU Today 2017).
4. **BU Bridge right turn off the bridge**: its own green, separate from the walk and bike green
   (since autumn 2024). Bridge approach lanes: two right + one straight (now), long-term one
   right-only + one straight-only. Northbound from Mountfort cannot go straight; routed via Carlton
   then across Comm Ave (two stops). READ (#50).
5. **CONTRADICTS BUILT: Cummington Mall (s 553) reservation crossing is closed.** `TRAFFIC.
   closedRailLanes [1611, 1612, 1613, 1614]` in `src/traffic-sim.js` are exactly this crossing
   ("cross the fenced reservation with no signal"). Chunk 1 says Cummington is N:Y S:Y, cars cross
   the reservation (READ, OSM), signal ESTIMATE yes. Signalise it and open the lanes. **When you do,
   move `BUSY_CROSSING_LNGLAT` from [-71.1056, 42.3500] to about [-71.10657, 42.35001]**: today it
   snaps 79 m to St Mary's; with a new signal at Cummington ~50 m away it could snap there instead.
   Source: 01 (#50).
6. **Route 57 stops are in the wrong places.** Today `busRoutes` puts a stop at each train stop
   plus Kenmore, at the same spots both ways. Real stops are offset between the sides (READ, #50):
   - north / westbound (+s): Kenmore busway; Silber Way (~184); Granby (~440); St Mary's (~682);
     University Rd (~936); Buick St (far side, ~1460); Babcock St (far side, ~1920); 1079 Comm Ave
     (~2090, ESTIMATE), then off onto Brighton Ave at Malvern St.
   - south / eastbound (-s): Brighton Ave at Comm Ave; Babcock (far side, ~1890); Pleasant
     (far side, ~1640); Carlton (~926); St Mary's (~682); Hinsdale (~372); Blandford (~184); Kenmore.
   - Far-side with **boarding islands** only at Buick, Babcock, Pleasant (Phase 2A); kerbside east of
     the bridge (ESTIMATE). Far-side chainages ESTIMATE.
   - No CT2 anywhere (READ). Route 57 is the only MBTA bus along the corridor (READ).
7. **Packard's Corner (s ~2101) has no signal today.** ESTIMATE signalised (Brighton Ave, N:Y S:Y).
   The north side has a **separate frontage road** with the station median between it and the
   westbound lanes (READ). Check the bake models the frontage road. Source: 01, 06.
8. **Junction topology to keep as one crossroads** (READ, #50): Silber Way + Blandford Mall (184);
   Buick + St Paul (1449); Pleasant + Harry Agganis Way, offset ~20 m (1657 / 1677). Right-turn-only
   (no reservation crossing): Alley 902, Deerfield, Hinsdale, University Rd, Amory, Crowninshield,
   Winslow, Alcorn, Naples, Fuller. The built signal list (184, 440, 682, 928, 1047, 1280, 1449,
   1669, 1907) matches the READ / ESTIMATE set apart from items 5 and 7. Amory (1280) is signalised
   in the build; NOT RESOLVED in the survey, leave it.
9. **Rail grade crossings with a train signal**: St Paul St (1449) and **Crowninshield Rd (~1826)**,
   "operators wait for a signal" (READ, NTSB). The Crowninshield crossing lies inside the Babcock
   platform extent (built platform 1763-1825). No rail crossing exists at 1826 in the bake today.
   What it crosses (S-only street): NOT RESOLVED; check before adding.
10. **Pedestrian crossings to the stops** (READ, #50): Blandford from the west end; BU East from
    both ends (Granby, Cummington); BU Central from the east end (St Mary's; SW-corner crosswalk
    READ); Amory both ends (St Paul grade crossing, Amory St crossing); Babcock both ends (Babcock
    St, Pleasant St); Packard's Corner only from the south-side sidewalk, **no crosswalk at the
    station's south end today**. Alcorn / Naples: ESTIMATE no crosswalk.
11. **Turn pockets**: only possible where cars cross the reservation (list in 01). Which are striped:
    NOT RESOLVED. Phase 2A built "turn lanes at many intersections" (READ). Do not add pockets by
    guess.
12. **West of the bridge**: 2 lanes each way "for much of the route", turn lanes at many
    intersections; before 2016 it was 3 outbound + 2 inbound and only the outbound lost a lane, so
    some blocks may still have 3 westbound (READ, #56). Which blocks: NOT RESOLVED.
13. Raised crosswalks at many intersections west of the bridge, protected intersections with
    islands (READ, #50). Which ones: NOT RESOLVED.

## (b) Ground painting (`src/ground.js`)

1. **Bike surfaces by stretch** (same chainages as (a)1): painted lane = white edge lines and a
   white bike symbol on asphalt, **no green paint anywhere** (READ / ESTIMATE, #50); GSU block north
   = **red brick track at sidewalk level, charcoal bike symbols**, granite kerb (repo); 872-1048
   kerb-separated lane; 1048-2085 **black asphalt between pale grey granite kerbs** (surface
   ESTIMATE, kerbs READ), 0.91 m buffer strip beside it. Today ground.js has no Comm Ave bike
   surface at all (only mapped `cycleway` paths). Source: 01.
2. **Marsh Plaza seal**: a flush **dark disc, 1.8-2.4 m (6-8 ft) across** (ESTIMATE size), at the
   plaza centre on the chapel axis (READ position), black, no emblem, no lettering. Plaza field:
   warm grey-pink square pavers with darker banding (repo); brick sidewalk band 3-4.3 m along Comm
   Ave (READ band, ESTIMATE width). Source: 03 (#52, #55).
3. **GSU plaza**: running-bond brick with brick-edged beds (repo). Split the plaza from the rear
   **Fox Fountain Patio** and the interior courtyard: three separate surfaces (READ, #52).
4. **Crossings**: St Mary's in red / terracotta brick pattern edged with white (repo); Kenmore
   crossings as **paver paths in contrasting colours** (READ, #50); elsewhere white ladder bars.
   **Rail crossings**: paved, bare flangeway slot, **no tactile strip, no rubber filler** (READ,
   #53). Reservation between crossings stays ballast (#58).
5. **BU Beach**: a long E-W lawn (~300-410 m x 75-105 m, ESTIMATE) behind 735-775 Comm Ave, with
   the CAS parking lot biting into its south side east of the chapel, the Leventhal plaza lobe at the
   east end, and a **grassy berm along the whole Storrow edge (1.5-2.4 m, ESTIMATE)**. The berm is
   geometry, not paint: ground.js is flat, so it needs a new ground mesh or prop. Paths: E-W along
   the south side (Bay State Rd west end to GSU / Mugar) and N-S on the chapel axis to the
   footbridge stair (READ routes, ESTIMATE 2.4-3.7 m asphalt). Source: 03.
6. **Student Village interior**: part roof-deck courtyard, **part surface car park** (Site AA,
   between 33 Harry Agganis Way and 10 Buick St, READ). The boundary NOT RESOLVED. Source: 04.
7. **East of Kenmore**: the Mall's **Kenmore Block**, ~1 acre of lawn, trees and brick plazas
   (READ, #61); was a construction site Dec 2025 to fall 2026. Width, paths NOT RESOLVED.

## (c) Transit (`src/transit-data.js`, `src/transit.js`, `src/transit-schedule.js`)

1. **CONTRADICTS BUILT: one fence everywhere.** `layout.fences` runs chain link from the cut to
   `fenceEnd` (2072) minus gaps and platforms. Survey (#53, kept by #58):
   - s ~105 to 1048 (Kenmore to the BU Bridge): chain link between stops, keep (READ + repo).
   - s ~1048 to ~1906 (Amory, Babcock): **kerb-separated guideway, no fence** (READ, NTSB).
     **But** `street-life-and-night.md` (b4) says "continuously fenced". Unsettled: confirm on site
     before removing (see the phone list).
   - Packard's Corner: concrete **jersey barrier on the inbound side only, nothing outbound**
     (READ).
   Source: 06.
2. **CONTRADICTS BUILT: every stop has the BU Central shelter.** Per stop:
   - Blandford: **one small bus-stop-like shelter per platform** with a small bench (READ); a **pipe
     railing** along the platform back and a **concrete jersey barrier at the platform end** (repo);
     a **tall brushed stainless equipment cabinet** with louvres at the platform end (repo); no name
     sign (READ, undated).
   - BU East: **two discrete simple canopies per platform**, benches under, and **a stored mobile
     lift on each platform** (a 38 in / 0.97 m obstruction) (READ).
   - BU Central: the red / green shelter (repo: frame `#C0392B`, screens `#3E6B4F`, roof
     `#B8BCBE`), but **two per platform** (READ count), black vertical-bar fence at the platform back
     (repo), plus a **wooden mini-high on the INBOUND platform**, about one car door long (3-4.5 m,
     ESTIMATE), deck at Type 7 floor height, short ramp or lift (READ existence).
   - Amory and Babcock: **one continuous 45.7 m (150 ft) steel canopy per 68.6 m (225 ft)
     platform**, **wavy coloured panels on both sides**, about 11.4 m (37.5 ft) of open deck each end
     (READ / ESTIMATE). Panel colours NOT RESOLVED: do not invent a palette, use a neutral.
   - Packard's Corner: see 4.
   Sign: mounted at mid height **on the shelter, facing the track** (repo). Edge: `platformBand`
   `#E8B23A` (~600 mm) + pale concrete lip, no domes (repo; already built at least in colour).
3. **Platform length and height per stop** (today `DIMS.platformLength 62`, `platformHeight 0.25`
   for all). Amory and Babcock **68.6 m (225 ft)** (READ; OSM 229 / 232 ft; real extents about
   s 1323-1394 and 1755-1825); Blandford ~62.5 / 65.8 m (ESTIMATE); others NOT RESOLVED. Height:
   BU East, BU Central, Amory, Babcock = **top of rail + 0.20 m (8 in)** (READ standard, ESTIMATE per
   stop), i.e. about `railTop + 0.20` = 0.44 m in DIMS terms; **Blandford and Packard's Corner at or
   below top of rail** (READ): keep them low. Width 3.0 m (repo) where measured.
4. **Add Packard's Corner** (not in `STOPS`), Brighton Ave, about -71.1236 / 42.3524 (ESTIMATE),
   s ~2101, inside the map (layout length 2264). Off-centre reservation between the westbound lanes
   and the north frontage road; two narrow low side platforms; **one shelter, inbound only: narrow,
   black frame, two separate white domed roof sections**; outbound platform with no fence and no
   amenities; jersey barrier on the inbound side; **only entrance on the south sidewalk, no ramps**;
   a **small A-branch track and switch remnant curving into the B line at the intersection**
   (READ, #53). `fenceEnd` (2072) stops short of it today. Source: 06.
5. **Kenmore busway canopy** (not built): a conic glass canopy ~7.9 m (26 ft) wide x ~39.6 m
   (130 ft) long, **nine stainless elliptical half-arch ribs at 4.88 m (16 ft) centres**, structural
   glass with glass purlins between ribs (READ, SGH). Which edge the half arches spring from and how
   they meet the ground: NOT RESOLVED. Three street access points (Comm Ave side, Beacon St side,
   busway centre), one being a door inside the Hotel Commonwealth (READ). Source: 06.
6. **Train running**: `SERVICE.cruise 9` -> **11.2 m/s (25 mph) between stops, 4.5 m/s (10 mph)
   through every intersection, walkway crossing and the full length of every platform** (READ,
   NTSB). `headway 360` -> **480 s (8 min) at weekday peak, 480-720 s otherwise** (READ, Feb 2023).
   Source: 06, 02.
7. **Cars**: two-car trains (built, READ). Default **Type 8 leading**, **Type 7** the common trailer
   (two-section, one articulation, 22 m, **two outward-folding doors per side**: a different door
   animation), Type 9 occasional (ESTIMATE mix; READ dimensions). Pantograph on every car, never a
   pole. **No Type 10** in a normal-day scene (READ). Colour: chunk 2 says white over green split at
   sill height (READ Type 7 only); the repo saw a silver / pale grey body with a green lower band at
   BU Central (repo): keep the built colours, add Type 7 as white over green if a second car type is
   built. Source: 02.
8. Keep, do not change (already right, #58): side catenary poles with one bracket arm, ballast
   between crossings, chain link between stops east of the bridge. Pole spacing: built 30 m; survey
   fallback 27-37 m (ESTIMATE), NOT RESOLVED.
9. **Blandford status** is NOT RESOLVED (closing by 2027 vs upgrade 2027-28): build it as existing
   (#53).

## (d) Traffic (`src/traffic-sim.js`, `src/vehicles.js`, `src/traffic.js`)

1. **`TYPES` shares** (ride-hail folded into sedans and SUVs, renormalised at intake from the
   ESTIMATE mix in 02): sedan 0.33 (keep), hatchback 0.13 (keep), **suv 0.31 -> 0.43**, **pickup
   0.08 -> 0.04**, **van 0.08 -> 0.05**, **boxtruck 0.07 -> 0.02**. Tractor-trailers 0.1 % (none is
   fine). Ride-hail: same meshes, permit plate in the windscreen corner (ESTIMATE). Source: 02.
2. **`PAINT` weights**: white 24 (keep), **black 19 -> 23**, **grey `0x6d7073` 15 -> 23**,
   **silver 15 -> 8**, blue 11 (keep 8 + 3), **red 9 -> 7** (7 + 2 -> 5.5 + 1.5), green 2,
   **beige 2 -> 0.5**, **brown 1 -> 0.5**, add **orange 0.5**, yellow 0.5 -> 0.3. Greyscale ~78 %.
   No winter-city skew beyond white -1.5 / blue +1.5 (READ MA figures). Term-time salt-and-grime on
   the lower third (ESTIMATE, no source). Source: 02.
3. **Parked cars**: `DRAW.parked.fill 0.86 -> 0.95` on Comm Ave weekdays (90-100 % ESTIMATE).
   **New behaviour: one or two double-parked vehicles per block** standing in the right-hand travel
   lane (delivery van, ride-hail with hazards, box truck), buses forced to straddle; on the Phase 2A
   stretch some in the track or across the island approach (READ behaviour, route 57 report). West of
   the bridge the parked line **floats** inboard of the buffer and track; east of the bridge it is
   hard against the sidewalk kerb with the painted lane outside it (READ). Gaps at every bus stop /
   island, intersection approaches, hydrants, BU kerb cuts and docks, ADA spaces (ESTIMATE positions).
4. **MBTA bus look** (`vehicles.js`, `BUS_COLORS`): 40 ft (12.2 m) two-axle low floor, 2.59 m wide
   (READ, matches `bus` 12.2 / 2.55); **two roof variants mixed**: CNG full-length low fairing vs
   hybrid short pack behind the front door + roof cooling (READ variants); **no articulated MBTA bus,
   no pantograph mast, no battery raft** (READ). Doors kerb side only (ESTIMATE). Colours stay the
   ESTIMATE off-white body + yellow sill band (`0xe2a72e`) + dark skirt; blocking NOT RESOLVED.
5. **BU shuttle (new type)**: 40 ft and **60 ft articulated** (three axles, black ribbed bellows,
   turntable) on the Comm Ave loop (READ: the two artics are Comm Ave / 1BU). Base: white with a
   deep scarlet sill band, dark grey skirt (ESTIMATE); **two or three vehicles in a full-flank wrap:
   one flat saturated colour edge to edge**, glazing cut out, roof / skirt / bumpers base colour, an
   uncoloured rectangle low between the doors, no artwork, no type (READ that wraps exist). Route:
   Comm Ave loop and 1BU (westernmost stop Agganis Way, READ); stops NOT RESOLVED. Source: 02, 01.
6. Bus frequency: route 57 every 6 min peak, 8 min midday (READ). `busSpacing 520` is a distance;
   check it gives about that headway at the sim's bus speed.
7. Delivery vehicles stationary as often as moving (READ behaviour).

## (e) People and places (`src/people-places.js`, and its sim)

1. **Marsh Plaza seal avoidance**: walkers skirt a 1.8-2.4 m disc at the plaza centre on the chapel
   axis and never stand on it (READ behaviour, ESTIMATE size); worn lines go round it. Marsh Plaza
   is a crossing and ceremony space; people sit only on the steps and the low planter walls (already
   built as spots) (READ / repo). Source: 03.
2. **GSU: three outdoor rooms, not one** (READ). Today one `union` hotspot. Split into: GSU Plaza
   (front, Comm Ave), GSU Courtyard (interior), **Fox Fountain Patio (rear, facing BU Beach)**.
   Source: 03 (#52).
3. **CONTRADICTS BUILT (ESTIMATE layout): GSU plaza benches.** Built: up to 7 benches on a ring round
   the middle, facing in. Survey: keep a **clear paved spine from the doors straight to the Comm Ave
   crossing**; benches and raised planters (18 in rim) on the **east and west flanks** against the
   building returns; racks in runs **parallel to the building face on the Mugar (east) side** near
   the east door into the Link, with a **bike repair station** (slim dark post 1.2-1.5 m with an arm)
   there (READ station; ESTIMATE layout). Repo confirms dark slatted benches and long rack runs.
4. **BU Beach (new hotspot)**: free sitting and lying on the lawn across the open sunny middle, no
   benches (READ); busiest warm sunny afternoons in Apr, May, Sep, early Oct, ~12:00-17:00
   (ESTIMATE); events end 22:00 Sun-Thu, 23:00 Fri-Sat (READ). Activities: sunbathing, frisbee,
   football, spikeball, dogs, study (READ). The Rhett-bench sculpture at the east end by the Leventhal
   Admissions Center (READ; animal figure + seat, no marks). **The north edge is impassable except
   ONE stair-only footbridge over Storrow Drive on the chapel axis** (~-71.1066 / 42.3525 ESTIMATE),
   wooden barrier at its Esplanade foot (READ). Check `ground.json` has that footbridge path.
5. **Bike-share docks** at **725 Comm Ave** (BU Central area) and **700 Comm Ave** (READ address):
   700 already built (repo, outside Warren); add 725. 15-19 points in one kerbside row, sign panel,
   pay pillar, one dark colour, no marks (ESTIMATE).
6. **Cyclists**: about 10 % of vehicles on Comm Ave (READ), surging to **22 % of eastbound vehicles
   08:00-10:00** and **16 % of westbound 17:00-19:00** (READ). ~1,900-2,700 bikes/day two-way.
7. **Warren Towers frontage**: sidewalk protection and hoarding on the Comm Ave frontage until summer
   2029 (READ); one tower (B) empty Dec 2026 to Aug 2027 (READ): scale the `towers` dorm hotspot
   down by about a third and route walkers round the hoarding. Depends on the scene-date decision
   (see end).
8. **Platform access ends** per stop (see (a)10): `platforms[].access` today picks the best end;
   Blandford west end only, BU Central east end only, Packard's south sidewalk only.
9. Agganis: event-night crowds and queue lines; on non-event nights little activity (07).

## (f) Night (`src/citylights.js`, lit shares in `tools/make_building_models.py --lights`)

1. **Warren Towers as of December 2026** (READ dates): Tower A lit scatter; **Tower B near-black
   with only a stair-core vertical line**; Tower C lit scatter; **construction floods and lit
   hoarding along the Comm Ave frontage (4000-5000 K, ESTIMATE)**, the brightest light on the 700
   block, 23:00-07:00 shift (READ); podium dining band even and bright (3000-4000 K). Today all three
   towers share `lit_share 0.45`. CONTRADICTS BUILT for a "now" scene. Source: 07.
2. **Kenmore roof sign (not built)**: a two-sided flat panel ~18.3 m (60 ft) square on an open steel
   frame on the Beacon Building roof (**650-660 Beacon St**), predominantly white with one large
   saturated red triangle and a band of smaller forms below, **animated in sequence**, white
   apparent 5000-6500 K (ESTIMATE), **off at midnight** (READ). Placed **~36.6 m (120 ft) east and
   9.1 m (30 ft) higher** than its pre-2026 position (READ). **Shapes only: no lettering, no mark.**
   Two night states for Kenmore Square (before and after 24:00). Proportions NOT RESOLVED. Source: 07.
3. **No facade washes** on any BU building (READ negative): surfaces unlit, interiors lit; Marsh
   Chapel stays the only floodlit facade. Today only the chapel and the ballpark are floodlit: keep it
   that way. Source: 07.
4. **Agganis**: on non-event nights the darkest large object on the corridor. Bowl wall and roof
   unlit (today `lit_share 0.35`, drop toward 0); the glazed SE corner entrance box even and bright
   (3000-3500 K); the **FitRec rotunda drum at the junction brighter (~4000 K)**. Event nights: crowd
   and entrance light. Source: 07.
5. **CDS**: banded by block, not uniform up the stack: rotated blocks show a full glazed face or a
   dark sliver; floors 1-2 brightest; soffits, terraces, parapets, core and roof black (READ
   geometry; ESTIMATE 3500-4000 K, cafe 2700-3000 K). Soffit lighting NOT RESOLVED: default dark.
6. **GSU**: the brightest, whitest interior after CDS, even continuous strips through a dark concrete
   frame (~4000 K food hall), stays lit late, a small coloured note from stained glass (READ). 
7. **CAS limestone**: lower 2-3 storeys pick up a cool grey wash from the roadway LED; banded by bay
   (pointed-arch bays) not by floor; **amber bleed from Marsh Chapel at its west end**; stone above
   the third floor black (ESTIMATE). Already limestone in the build (no material change needed).
8. **StuVi 1 / 2**: apartment scatter, larger, softer, warmer patches (2700-3000 K), higher warm and
   late-night share than dorms; **StuVi 2 level 26: a bright crown band** (event-dependent); two
   separate scatter fields (ESTIMATE). Source: 07.
9. **One Kenmore Square base**: an even continuous luminous band ~3000 K following the stepped curve
   behind the ground-floor glass, brighter than the shopfronts either side (ESTIMATE; "visible from
   the heart of Kenmore Square" per the tenant, but not a sourced lighting fact).
10. **Corridor gradient** (ESTIMATE): bright Kenmore (until midnight) > mid-bright 650-700 >
    isolated CDS > dim central campus 685-775 > darker west of the bridge > a second cluster at
    Student Village. **BU Beach very dark**: little permanent lighting (the annual event brings its
    own); thin out any path lamps the generator puts on the lawn paths (ESTIMATE). Source: 07.
11. All kelvin figures are ESTIMATE: no published value exists for any of these buildings.

## (g) Landmark buildings (`tools/make_building_models.py`)

### The #54 correction "that changes where a landmark goes"
- **No change needed.** The repo already places One Kenmore Square at Kenmore (checklist row 80,
  `way/1188211556`, 42.349256 / -71.09678; `landmark_whoop`). 1325 Boylston (The Van Ness) is only
  part of the 8-11 storey wall that hides Fenway's brick; build nothing there for this.

### One Kenmore Square / Commonwealth Building (`way/1188211556`, `landmark_whoop`)
- Survey (READ, documents): 8 floors over retail, **precast panels**, a **stepped curvilinear corner**
  on sloping columns and transfer girders, **five roof terraces** on the setbacks, retail under a
  first-floor canopy; height ESTIMATE 35-40 m. Built (from 2025-26 Commons photos): six brick storeys
  + two set-back glass storeys, 26.0 / 33.5 m. **Conflict: photos outrank documents; do not rebuild
  until someone looks** (phone list). Night: luminous base band (f)9.
- The roof sign belongs to the **Beacon Building at 650-660 Beacon St** next door (#57).

### StuVi 1 (`way/29927783`, `landmark_stuvi`)
- **CONTRADICTS BUILT (if built as one prism): THREE towers of 18, 15 and 9 storeys** on a common
  low base with **two courtyards**; the roofline steps down twice; that is the recognisable feature
  (READ). Check whether the OSM volumes already carry three heights.
- Height **59.4 m (195 ft, B+18, READ IMP)**; `HEIGHT_OVERRIDES` has 57.0.
- Dense, regular grid of small punched bedroom windows (ESTIMATE). Cladding NOT RESOLVED (built
  "buff"; chunk 5 ESTIMATE red-brown brick + light precast): leave until seen.

### StuVi 2 (`way/155291470`, `landmark_stuvi`)
- **Two towers sharing one core: 26-storey NORTH, 19-storey SOUTH** (READ). South tower ~73 m
  (ESTIMATE).
- Height: `HEIGHT_OVERRIDES` 80.0. READ figures: **86.6 m (284 ft, BU IMP)** and **99 m (325 ft
  architectural, CTBUH; 98.37 m Structurae)**. Both are higher than built; which to use NOT RESOLVED
  (the CTBUH figure may include the top structure).
- **Darker terracotta on the shorter (south) tower's bedrooms**; terracotta + metal rainscreen, not
  brick; glazed curtain wall at the public levels; **railed roof terrace with precast pavers at
  level 26**; glazed crown band at night (READ). Terracotta colour NOT RESOLVED.

### Agganis Arena (`way/102384832`, `landmark_arena`) and FitRec (`way/102385045`)
- **Long north and south facades fully curved** (READ): the Comm Ave elevation is a long convex
  brick wall. Check the OSM ring; if it is straight, curve it.
- Roof: 8 trusses 2.4 m deep at the ends to 7.3 m at the centre, a shallow crown (READ). Built barrel
  roof matches. Crown height ESTIMATE 21-27 m above grade (built eave 17.5 m + barrel): roughly
  consistent.
- **The glazed three-storey rotunda belongs at the FitRec / arena junction**, upper two floors glass
  onto the gym and climbing wall (READ). Build it on the FitRec side.
- Main entrance and box office at the **SE corner** (READ); bronze standing figure at the Comm Ave /
  Harry Agganis Way corner (READ; exact spot NOT RESOLVED); brick in decorative patterns; glazed
  retail base on Comm Ave (extent NOT RESOLVED); loading NE off Harry Agganis Way (READ).
- FitRec and Agganis are **continuous, no gap** (READ, #60).

### Fenway Park (`relation/18354422`, `landmark_ballpark`)
- **CONTRADICTS BUILT: `FENWAY_LIGHTS` has 8 towers; the NRHP says SEVEN** (READ), with **two heavy
  stanchions standing in the Lansdowne St sidewalk** rising above the left-field seats (READ); the
  built list puts three on top of the Monster. The other five on the grandstand roof down the lines
  and behind home plate (ESTIMATE). Four or five fixture rows each (READ). Height ESTIMATE 27-34 m
  (built lamp-bank tops 36-46 m): ESTIMATE only, do not chase.
- At Comm Ave distance **the stanchion silhouette is the building** (ESTIMATE); brick largely
  hidden by the 8-11 storey Fenway blocks.
- Exterior: 3-4 storey red brick (tapestry, diamonds) with cast stone and stucco; metal-clad upper
  level with glass bays above a cantilevered trussed roof; **Lansdowne St: brick and louvres, open
  steel, seats cantilevered over the sidewalk, no green wall visible from outside**; Jersey St
  pavilion group with eleven segmental arches; **no Brookline Ave elevation** (that is the separate
  John B. Smith Building, 1914) (READ). Advertising as blank backlit panels.

### Warren Towers (`landmark_warren`)
- Built "as finished" from BU's rendering. As of Dec 2026 Tower B is closed and under work, the Comm
  Ave ground level is a construction frontage until summer 2029 (READ). **CONTRADICTS BUILT for a
  "now" scene**: decide the scene date first (see end). Copper-coloured window surrounds (READ)
  match the built terracotta surrounds `#C1663A`.

### CAS / Hayden / Theology / Stone Science (the one limestone range, 675-755)
- Already right: CAS limestone gothic, Hayden 24.1 m, Theology body 24.4 m (tower 49.4 m separate),
  CAS 21.6 m + set-back top storey (built). Chunk 7's "CAS is not concrete" is already satisfied.
- Treat 675-755 as **one range with one continuous cornice line** (READ, #60); Stone Science
  (`way/1007090941`) 19.4 m is the low end, ~5 m below Hayden, against the glass CDS (READ).

### CDS
- No geometry change. Night only: (f)5.

### Marsh Chapel (and plaza props, `CHAPEL_*`)
- Already built from the repo survey: flagpole east side, notice board by the steps, ~30 bollards
  0.85 m at 2.2 m. Chunk 3's bollard and flagpole estimates are retracted (#55).
- **"Free at Last" is not drawn** ("the sculpture is not drawn here"): add a ~6.1 m (20 ft)
  rust-brown Cor-ten mass of interlinked birds on a grey granite plinth with a flat usable edge, at
  the **plaza's east edge** (repo; READ Waymarking coordinate 42.35038 / -71.10660 is near the
  centre, the repo photo position wins).
- Seal disc: (b)2.

### GSU (`landmark_gsu`)
- Level entry, no steps (repo). Three outdoor rooms (e)2. Redstone Building (765) forms the
  plaza's east wall with a two-storey glass atrium at its base (READ, #52).

## (h) Ordinary buildings: types and setbacks

### Types (chunk 8a, rows 66-137; reused east of Kenmore per 8c)

Use `h / 3.0` only to decode OSM heights of residential rows; never for institutional buildings,
and a filed height always wins (#59, #61).

| Type | Height | Levels | Rows (west of Kenmore) | Key look |
|---|---|---|---|---|
| A | 17.7 m | B+5 | 68, 72, 82, 96-99, 101, 104-106, 108, 112, 114, 117, 119, 121-124, 126-129, 131-137 (north) | 7.3 m (24 ft) module; bowfront (3 windows in the bow + 1-window entrance bay) alternating with flat fronts (2 windows); flat roof, projecting cornice, **no mansards**; raised basement, areaway, masonry stoop, **no front ramps**; red brick `#9E4F3A` with brownstone `#6E5341` or limestone `#D9D2C4`, flat-black iron; **shopfronts cut into the basement + first floor on a substantial minority** (upper floors untouched) |
| B | 23.0 m | B+7 | 69, 73-76 (+85 Yawkey) | 15-29 m apartment houses, U / light-court plan, bow stacks at irregular bays, heavy entablature, continuous glazed commercial base with a sharp band course |
| C | 14.2-15.8 m | B+4 | 77, 79, 81, 86, 100, 107, 110, 111, (125 overridden) | Type A minus a storey; one footprint can span 3 addresses |
| D | 12.0-12.2 m | B+3 | 67, 83, 87, 88, 91, 103, 113, 115, 130 | Jacobethan / Georgian Revival, octagonal bays, Flemish gables; one white-stone front `#E3DCCC`; on gabled fronts add 2.5-4 m of gable above the tagged height (#61) |
| E | 8.6-10.4 m | 1 tall + parapet | 118, 120 (and 83, 87, 88 in places) | one tall retail storey, glazed bays, blank fascia colour field, plain parapet |
| East of Kenmore (8c) | | | rows 11-28 | A-east (23, 25, 27), C-east (13, 17, 24, 28), D-east (11, 12, 14-16, 18-22), **flat fronts by default** east of Kenmore; Type E Richardsonian variant for 11-16 (non-uniform on purpose); F apartment block; G Myles Standish (26) |

Caveat (#59): 17.7 m is probably 2-3 m too tall for many of the Type A houses (BU files 48 and
51 ft 4 in in that run): expect the street to drop a storey often. All hexes inferred from material
names; prefer `facades.json` where it has a sampled value.

### Setbacks: rows that are NOT on the Comm Ave street wall (chunk 8b, plus 8a)

| Rows (OSM id) | Where they really are | Tag |
|---|---|---|
| **139** `relation/9686024`, **140** `relation/9686025`, **141** `relation/9686026`, **142** `way/29680758`, **144** `relation/11268507`, **146** `way/822626748`, **149** `way/29631663`, **153** `way/822626746`, **165** `way/29936567` | **Bay State Road second rank**, 84-94 m north of the centreline (frontage is 39-57 m). SSW = 264-270 Bay State Rd (READ). Build as a Type B terrace (5 storeys over a basement at 17.7 m; three ~6.5 m houses then 18-21 m blocks), seen over the limestone range and down Granby / Silber | READ (SSW), ESTIMATE (rest) |
| 126-137 (Type A) | **suspect**: 645-665 Comm Ave was a parking lot in 2012; may be Bay State Rd too | NOT RESOLVED |
| **109** `way/29630569` | 3-5 Cummington Mall, set back, seen over Morse and CILSE | READ |
| **159** `way/29581513` Photonics | fronts **St Mary's St**, ~100 m south, rising above the Pike; 33.8 m, ten floors, red brick + concrete + glass | READ |
| **170** `way/130209089` Mugar | 90 m north behind the GSU plaza | READ |
| **173** `way/29922737` BU Academy | 1 University Rd, 84 m north, two storeys | READ / low confidence |
| **175** `way/825285416` Booth Theatre | 88 m south, behind the 808 frontage line, tilted glass wall facing Comm Ave | ESTIMATE derived |
| **181** `way/29580360` | CFA rear wing (71 m north) | ESTIMATE derived |
| **145** `way/29680807`, **152** `way/1189269258` | rear ranges in the Cummington Mall interior | ESTIMATE derived |
| **178, 179, 192, 194, 197** | rear service / garage ranges of the auto row (93-100 m south); 197 is the 930-940 front block per the address table, 199 its rear wing | ESTIMATE derived |
| 84 `way/286531247` Buckminster | 645 Beacon St, not Comm Ave; rounded corner to Kenmore | READ |
| 85 Yawkey, 94 The Towers, 26 Myles Standish | Bay State Rd / Beacon St addresses | READ |

**Saw-tooth on the south side (Cummington to St Mary's):** C2 narrow units, rows **151, 154, 155,
157** (10.4-10.5 m, ~7 m wide, 3 storeys, shopfronts) sit **~4 m forward** of the C1 blocks, rows
**150, 158 (704 Alden Hall), 160, 163 (718)** (19.2-19.4 m, 6 storeys, ~26 m wide) (ESTIMATE
derived, #60).

**675-755 north is one limestone range** (rows 143, 148, 156, 161, 162, 164, 168): one cornice line.

### Height overrides to add (`HEIGHT_OVERRIDES`)

| Row | OSM id | Now (manifest) | Build | Tag |
|---|---|---|---|---|
| 180 CFA (855) | `way/29680728` | 15.8 | **24.7** (81 ft, B+5) | READ |
| 125 Sargent (635) | `way/29579939` | 15.8 | **22.9** (75 ft, B+7) | READ |
| 174 Peter Fuller (808) | `relation/65269` | 19.4 | **23.5** (77 ft); storey count 5 vs 6 unresolved; footprint suspect | READ |
| 175 Booth (820) | `way/825285416` | 15.8 | **17.4** (architect's 57 ft); the north glass wall 12.8 m, leaning back 14 deg | READ |
| 195 SHA (928) | `way/1189678822` | 15.8 | **12.2** (3 storeys, 40 ft) | READ |
| 202 (971-975) | `way/29630322` | 8.6 | **13.1** (B+3, 43 ft) | READ |
| 187 (888-890) | `way/1189678819` | 8.6 | **13.7-15.2** | READ |
| 189 (900) | `way/1189678825` | 8.6 | **12.2** | READ |
| 193 (916-922) | `way/29823830` | 8.6 | **12.2** | READ |
| 197 (930-940 front) | `way/300843497` | 15.8 | **18.6** (front block; 199 stays 8.6 as the rear wing) | READ / reconciled |
| 116 CILSE | `way/337489367` | 26.6 | keep 26.6 at the Comm Ave kerb as ~6 tall levels (9 levels on the Cummington side) | ESTIMATE |
| 89 HoJo | `way/316156067` | 30.2 | keep; **bottom two levels open parking deck** | READ |
| 95 Metcalf | `way/29638497` | 20.7 | keep; it is a 2-storey rooftop HVAC box over 18.3 m; three joined masses | READ |
| 170 Mugar | `way/130209089` | 23.4 | **NOT RESOLVED** (23.4 vs 34.7) | |
| 183 CGS | `way/29939094` | 15.8 | keep (IMPNF 43 ft is an error) | READ |
| 185 (881) | `way/29822911` | 23.0 | keep | READ |
| West Campus: Claflin | `way/29889456` | 41.9 | **38.1** (125 ft) | READ (#56) |
| West Campus: Sleeper | `way/813732836` | 41.9 | **41.5** (136 ft) | READ |
| West Campus: Rich | `way/29680668` | 41.9 | **41.5** (136 ft) | READ |
| StuVi 1 / 2 | see (g) | | | |

Auto row (8b Type A) look: wide frontages (41 m mean, 28-52 m), 2-3 storeys at ~4.6 m, tall glazed
ground floor between piers (3-6 bays, ESTIMATE), one vehicle opening each, flat roof behind a
parapet with a lighter coping, brick `#94503E` or buff `#B49A78`, cream trim `#E0D8C4`, built to the
sidewalk. CFA / CGS / 881 (north, Type D) use the same grammar; **CFA's Tudor-arch arcade, carved
driver and mechanic capitals and copper lanterns** (READ); **Fuller's wheel capitals on fluted
pilasters and its street-level auto ramp** (READ); **Booth's UHPC scrim, diagonal colour-shifting
aluminium corners and Ipe south face** (READ); **Morse's green copper dome over vine-covered salvaged
marble** (READ); **CILSE's GFRC fin screen with grey diagonal floor cuts and copper soffit** (READ).

## (i) The west end: the two sides are different places

1. **The south side from about St Mary's St (730) westward is the Town of Brookline** (READ, #60
   correcting #56): IMPNF Brookline parcels 730, 736-738, 742, 750, 808, 820, 830-846, 888, 890,
   900, 910, 916-922, 928, 930-940. **No BU banners on the south side west of St Mary's**: today
   `LAMPS.street.bannerShare 0.8` applies everywhere; the repo already says banners are "on the BU
   stretch only". Brookline lamp, sign and hydrant types: NOT RESOLVED (do not copy the BU lamp blindly,
   but do not invent one either).
2. **South side = early-20th-century auto row built hard to the sidewalk** (two to three storeys,
   wide units; 900-940 is one 233,000 gsf, 3-storey holding opposite Agganis, READ). **North side =
   BU set back behind landscape** (FitRec, Agganis, Student Village) except the CFA / CGS / 881 auto
   blocks and the low 949-1001 strip (16.6-21.2 m units, 2.5x narrower than the south). (#56, #60)
3. **Agganis + FitRec frontage 226 m** Buick St to Harry Agganis Way: curved brick arena wall (west
   half), glazed rotunda at the junction, FitRec (east half) (READ / ESTIMATE). Banner poles NOT
   RESOLVED (13 attempts): do not place a count; the repo saw angled flagpoles on the facade between
   window bays with narrow crimson, blue and green banners.
4. **Nickerson Field is hidden from Comm Ave** behind the 949-1019 strip (READ); enclosed by the
   original **1915 Braves Field outer wall** except a **2008 wrought-iron section along Harry Agganis
   Way** (READ); the **Spanish Colonial ticket office survives on Harry Agganis Way as BU Police HQ**,
   ground-level archways walled in since 1978 (READ); Braves Field Way is the alley to Babcock St.
5. **Student Village interior**: roof-deck courtyard over a three-level garage plus a surface car
   park at Site AA (READ). Buick St is its east edge.
6. **No planted median and no carriage roads** on this stretch (READ); 70 street trees over the
   1,042 m, about 35 a side at ~30 m (READ count, ESTIMATE spacing); 70 streetlights (about one per
   60 m per side, READ arithmetic); 30 benches (READ).
7. West Campus towers Claflin (E) 38.1 m, Sleeper 41.5 m (dining hall on the ground floor), Rich (W)
   41.5 m, following the old grandstand arc (READ order; ESTIMATE arc).
8. Packard's Corner: the Packard Building (Albert Kahn) and the off-centre station; 996 Comm Ave is
   triangular (which cross street: NOT RESOLVED).

---

## Decisions the builders (or the coordinator) have to make

1. **Scene date.** Warren Towers (Tower B closed Dec 2026 to Aug 2027, frontage works to 2029), the
   Kenmore sign (new position since Nov 2026), Type 10 cars (2027+) and Packard's Corner (rebuild
   2027-28) all depend on it. The researcher writes for "now" (Dec 2026).
2. **Kenmore after midnight**: model the sign's midnight switch-off (two night states)?
3. **StuVi 2 height**: 86.6 m (IMP) or 99 m (CTBUH architectural).
4. **Mugar**: 23.4 m (OSM) or 34.7 m (IMPNF). Researcher leans 23.4.
5. **830-846 Comm Ave (row 177)**: OSM 8.6 m vs IMPNF 6.7 m (both two storeys).
6. **One Kenmore Square**: keep the photo-based brick model or switch to the documented precast
   stepped curve (needs a look first).
7. **Blandford St**: researcher says build as existing.

## Researcher's own second-pass list (not for builders to guess)

OSM footprints and building:levels for the whole corridor (the researcher will pull them); the
raised-track extent at the GSU block (street view); a Street View walk of both sidewalks from
Kenmore to StuVi 1; BU East, Amory, Babcock, Packard's fence / sign / edge / shelter colours; route
47 / 85 at BU Central; the Agganis banner poles counted visually.

## Needs a person with a phone

1. GSU block cycle track: where the red brick track starts and ends on the north side, and what the
   south side has opposite (s ~760-872).
2. West of the BU Bridge: is the reservation fenced (repo note) or only kerb-separated (NTSB)? Look
   between Amory St and Babcock St.
3. Amory and Babcock canopies: the panel colours and the canopy material.
4. BU East: the two canopies per platform, the mobile lifts, the fence, the sign mounting.
5. Packard's Corner: the shelter, the jersey barrier, the A-branch remnant, how people reach the
   platforms.
6. One Kenmore Square: brick with glass top (as built) or precast stepped curve (documents)?
7. The Kenmore roof sign in its new position, and where it sits on the Beacon Building roof.
8. Fenway from Lansdowne St: count the light towers (7 or 8) and see the two in the sidewalk.
9. Warren Towers frontage today: hoarding, scaffold, which tower is dark at night.
10. Agganis: banner poles / flagpoles (count, spacing), the statue's exact spot, the Comm Ave retail
    extent, whether the long facade is curved.
11. Student Village: where the courtyard ends and the surface car park starts; StuVi 1's cladding and
    whether its three towers read from Comm Ave; StuVi 2's two terracotta colours.
12. Bay State Road rows: confirm rows 126-137 and 139-146 are behind, not on, Comm Ave.
13. Signals and crosswalks at Cummington Mall, Brighton Ave, Amory St, Crowninshield Rd (the train
    grade crossing), and which junctions have striped left-turn pockets.
14. Route 57 and BU shuttle stop positions on each side, and the boarding islands' size.
15. BU Beach: berm height, path lines, lamps, the footbridge stair, Point Counterpoint's position.
16. The south side west of St Mary's: Brookline lamp posts and street signs; the auto-row parapets;
    996 Comm Ave's triangle.
17. CDS at night: are the cantilever soffits lit.
