# b5 chunk 1: junctions and the bike facility

Source: Trov handoff #50, artifact `busim-survey-b5-junctions-and-the-bike-facility` (id 167, v1).
Corrected by handoff #55 (bike facility east of the BU Bridge) and refined by handoff #56 /
artifact 172 (track width). Researched 2026-12-06 from documents only: no satellite, no Street
View. Confidence words are the researcher's: READ = stated in a named source, ESTIMATE = inferred,
NOT RESOLVED = tried and failed.

Chainage `s` = metres along the B branch west of the tunnel portal (src/transit-data.js). The `s`
column was added at intake by projecting each longitude onto the built layout; treat it as +-10 m.

## CORRECTION BLOCK: the GSU block bike facility (read first)

| | Claim | Status |
|---|---|---|
| Handoff #50 original | "The GSU block does not have the raised brick cycle track. Rip it out from Carlton St east to Kenmore and replace with a 5 ft painted lane." | **RETRACTED IN PART by #55. Do not apply as written.** |
| Handoff #55 correction | KEEP the raised red brick track at the GSU block (775), north side: 1.5 to 2 m wide, sidewalk level, behind a granite kerb, charcoal bike symbols, no green paint. This is the repo's own Street View observation (`refs/survey/street-life-and-night.md`), which outranks documents. | **Current** |
| Handoff #55 correction | Painted lane in the roadway at St Mary's St (735) and at 755, where the repo records the track as absent. | Current |
| Extent of the brick section each way from 775 | NOT RESOLVED (repo file also says "Extent not mapped"). Researcher's top second-pass item. | NOT RESOLVED |
| South side opposite the GSU | Not covered by either source. | NOT RESOLVED |

Why both are true: the documentary sources describe the corridor-level project scope (Phase 1
painted 5 ft lanes, 2008; separated facility starts at Carlton St / University Rd). BU has built
short sidewalk-level paths on its own frontage. The Streetsblog crash report (30 Sep 2026) is at
St Mary's St, east of the GSU.

The six documentary sources behind the #50 claim (all READ): Phase 1 2008 "5-foot-wide bike lanes
... in each direction" (Brighton Centered quoting the Herald); Phase 2A extent "BU Bridge to
Packard's Corner" (boston.gov); Wikipedia ("protected bike lanes ... BU Bridge and Packards Corner
in 2020"); BU Today 2017; Daily Free Press op-ed July 2021 on the Warren Towers block; Streetsblog
Mass 30 Sep 2026. The City's BU East separated-lane project (University Rd / Carlton St east to
Beacon St / Mass Ave) is NOT BUILT, completion "to be determined", last update 06/16/26 (READ).

## Bike facility, stretch by stretch (after the corrections)

Both sides: the facility is on the OUTER edge of each carriageway, against the sidewalk (READ, OSM
`cycleway:right` on each one-way carriageway).

| # | Stretch (lng) | s (m) | Facility | Dimensions / look | Confidence | From |
|---|---|---|---|---|---|---|
| 1a | Kenmore (-71.0952) to about 755 Comm Ave | portal to ~760 | Painted lane in the roadway, both sides, in the door zone between parked cars and moving traffic | 5 ft (1.52 m), white markings and a painted bike symbol only, no green paint anywhere described | READ (lane, width); ESTIMATE (no green) | #50 |
| 1b | GSU block, 775, north side | ~780 to ~872 (extent NOT RESOLVED) | Raised red brick track at sidewalk level behind a granite kerb | 1.5 to 2 m, charcoal bike symbols on the brick, no green | READ (repo Street View 2026-12-05) | #55 |
| 1c | GSU block, south side | same | Not known | | NOT RESOLVED | |
| 2 | about -71.1088 to -71.1109 (Carlton St / University Rd to the BU Bridge) | ~872 to ~1048 | Kerb-separated lane (OSM `cycleway:right=track`), not the full sidewalk-level track. Two cyclist-only signals: one at the BU Bridge for eastbound riders, one at Carlton St. Bridge-area lane being moved against the kerb (Nov 2024) | | READ | #50 |
| 3 | -71.1109 (BU Bridge) to -71.1234 (Packard's Corner) | ~1048 to ~2085 | Raised, sidewalk-level, parking-protected one-way track both sides, between parked cars and sidewalk | **5 to 6.5 ft (1.52 to 1.98 m), not a uniform 6.5 ft** (#56, Bostonia 2016); granite kerbs both sides; **3 ft (0.91 m) raised buffer** to the parked cars; cross slope; surface ESTIMATE black asphalt between granite kerbs (nothing describes brick or colour here, a DIFFERENT thing from the red brick at 775) | READ (position, width range, buffer, kerbs); ESTIMATE (surface) | #50, #56 |
| 4 | -71.1234 to -71.1247 (to about Fuller St) | ~2085 to ~2200 | Painted lane again (Phase 3/4 "in design", no timeline) | | READ (OSM) | #50 |
| 5 | West of -71.1247 | > ~2200 | Nothing | | READ (OSM) | #50 |

Do not model: the BU East separated lanes (unbuilt). The east end of the separated facility is
Carlton St / University Rd, about 150 m east of the bridge deck, not the bridge (READ).

East of the model edge: from Kenmore to Arlington St the Comm Ave bike lane is on the LEFT side,
installed 2010, with five bike boxes; riders change sides at Kenmore (READ, NACTO).

Scene dressing: the painted lane went uncleared after a Feb 2026 snowfall (READ, Streetsblog
10 Feb 2026). At Warren Towers an observer counted at least two vehicles parked in the lane at any
moment (READ, Daily Free Press 2021).

Phase 2 / 2A design elements west of the bridge (READ, boston.gov): protected intersections with
islands and bike signals, raised crosswalks at many intersections, far-side bus stops with
boarding islands, two travel lanes each way with turn lanes at many intersections, kerbside
parking both sides for much of the stretch incl. ADA spaces. Quantities (READ, BU Today 2019
infographic): 70 streetlights, 70 trees, 30 benches, 18,500 lf kerb, 10,000 sq ft markings.

## Cross streets and crossings, east to west

"Cars cross reservation" read from the OSM extract: N:Y S:Y = a vehicle crossing of the median
exists; N only / S only = right turn in and out of one carriageway.

| Lng | s (m) | Cross street | Carriageways | Cars cross reservation | Signals | Pedestrian crossings |
|---|---|---|---|---|---|---|
| -71.09525 | (Kenmore) | Kenmore Busway | N:Y S:Y | Yes | Yes, new computer-programmed signals in the Kenmore rebuild (READ) | Marked, paver paths in contrasting colours (READ); busway jaywalking (READ) |
| -71.09604 | | Beacon St | N:Y S:Y | Yes | ESTIMATE yes | NOT RESOLVED per side |
| -71.09633 | | Public Alley 902 | N only | No, right turn only | ESTIMATE no | NOT RESOLVED |
| -71.09674 | | Brookline Ave | N:Y S:Y | Yes | ESTIMATE yes (realigned with Comm Ave, READ) | ESTIMATE yes on the Kenmore approaches |
| -71.09720 | | Deerfield St | N only | No, right turn only | NOT RESOLVED | NOT RESOLVED |
| -71.09799 | ~0 | primary_link (west intersection of Kenmore Sq) | N:Y S:Y | Yes | ESTIMATE yes | ESTIMATE yes |
| -71.10057 | 184 | **Silber Way (N) / Blandford Mall (S): ONE crossroads** | N only / N:Y S:Y | Yes | ESTIMATE yes | ESTIMATE yes, access to Blandford St platforms (west end 13 m from the crossing) |
| -71.10286 | 372 | Hinsdale Mall | S only | No, right turn only | NOT RESOLVED | Inbound route 57 stop here (READ); crossing NOT RESOLVED |
| -71.10364 | 440 | Granby St | N:Y S:Y | Yes | ESTIMATE yes | BU East "Granby Street entrance" (READ) |
| -71.10500 | 553 | Cummington Mall | N:Y S:Y | **Yes** | ESTIMATE yes | BU East "Cummington Street entrance" (READ); Warren Towers frontage |
| -71.10655 | 682 | St Mary's St | N:Y S:Y | Yes | ESTIMATE yes | Crosswalk at the SW corner next to the platform (READ, Streetsblog Sep 2026); other corners NOT RESOLVED |
| -71.10945 | 926 | Carlton St | N:Y S:Y | Yes; northbound bridge traffic routed down Carlton then across Comm Ave (READ) | **YES** (READ), second cyclist-only signal | ESTIMATE yes |
| -71.10960 | ~936 | University Rd | N only | No, right turn only | ESTIMATE part of the Carlton group (11 m) | Crossing exists (READ); sides NOT RESOLVED |
| -71.11092 | 1048 | BU Bridge (N only); trunk_link and Essex St (N:Y S:Y) | mixed | Yes via trunk_link and Essex St | **YES** (READ): cyclist-only signal for eastbound riders; dedicated right-turn phase off the bridge separate from the walk and bike green (since autumn 2024) | Yes, own phase (READ); obeying every walk signal took nearly 4 minutes (READ, LivableStreets) |
| -71.11377 | 1284 | Amory St | S only | No, right turn only | NOT RESOLVED | YES (READ), serves Amory St station east end |
| -71.11575 | 1449 | **Buick St (N) / St Paul St (S): ONE crossroads** | N only / N:Y S:Y | Yes | ESTIMATE yes | YES, St Paul St grade crossing, Amory St station west end (READ) |
| -71.11826 / -71.11851 | 1657 / 1677 | **Pleasant St / Harry Agganis Way: ONE crossroads, offset about 20 m** | N:Y S:Y both | Yes | ESTIMATE yes | YES, Babcock St station walkway east end (READ) |
| -71.12028 | 1826 | Crowninshield Rd | S only | No, right turn only | NOT RESOLVED | NOT RESOLVED |
| -71.12124 | 1906 | Babcock St | N:Y S:Y | Yes | ESTIMATE yes | YES, Babcock St station west end; "the Babcock T crossing" design target 2014 (READ) |
| -71.12238 | ~1997 | Winslow Rd | S only | No, right turn only | NOT RESOLVED | NOT RESOLVED |
| -71.12281 | ~2036 | pedestrian way | N only | No | ESTIMATE no | ESTIMATE yes (footway) |
| -71.12320 | ~2068 | Alcorn St | N only | No, right turn only | NOT RESOLVED | ESTIMATE none (advocate asked to ADD one in Oct 2014, READ) |
| -71.12342 | ~2084 | Naples Rd | S only | No, right turn only | NOT RESOLVED | ESTIMATE none |
| -71.12358 | 2101 | Brighton Ave (Packard's Corner) | N:Y S:Y | Yes | ESTIMATE yes | ESTIMATE partial; a March 2024 design would ADD a track crossing and crosswalk at the south end of the station, so neither exists today (READ) |
| -71.12503 | ~2200 | Fuller St | S only | No, right turn only | NOT RESOLVED | NOT RESOLVED |

Signal inventory per intersection: NOT RESOLVED for every row not marked READ. Six attempts logged
(Analyze Boston signals dataset, its ArcGIS endpoint, MassDOT GeoDOT, the Oct and Dec 2014
meeting records, Phase 2A and 3/4 pages, bostonbiker writeup).

Missing from the OSM platform extract (#50): BU East at Granby St, BU Central at St Mary's St,
Packards Corner at Brighton Ave. (Intake note: BU East and BU Central are already in
`src/transit-data.js` STOPS; Packards Corner is not.) Packard's Corner has a FRONTAGE ROAD on the
north side, separate from the north carriageway (READ).

## BU Bridge junction (around -71.1109 / 42.3528)

- Five legs counting carriageways separately: Comm Ave north (westbound), Comm Ave south
  (eastbound), the bridge north to Cambridge, Essex St south, and Carlton St / University Rd
  11 to 15 m east in the same signal group. OSM: trunk, 5 lanes (READ).
- Off the bridge southbound: right onto the westbound carriageway (own green since autumn 2024),
  or straight across the median onto Essex St toward Mountfort St. Bridge lanes being restriped
  to two right-turn plus one straight; long-term one right-only plus one straight-only (READ,
  Cambridge Day Nov 2024).
- Northbound from the Mountfort side cannot go straight (island at the end of Lenox St); it is
  routed down Carlton St then across Comm Ave: two stopping points (READ, bostonbiker 2015).
- Eastbound Comm Ave reaches the bridge as a left turn across the reservation (READ).

## Kenmore Square (around -71.0952 to -71.0980 / 42.3489)

Comm Ave, Beacon St and Brookline Ave converge. Comm Ave splits around a central island holding
the surface busway over Kenmore station. Rebuild (READ): concrete pavers replacing undefined
asphalt, roadways narrowed slightly, centre island widened, computer-programmed signals, sidewalks
expanded at the east and west intersections, glass-and-steel busway canopy with elevators, 80
trees. Crossings "still catered to cars" (READ). Signal count and stoplines NOT RESOLVED.

## Left-turn pockets

Not resolved to locations. READ: Phase 2A built "turn lanes at many intersections"; a westbound
left-turn-only lane at an unnamed intersection; a westbound 3-to-2 merge inside an intersection
(streetsmarts Dec 2014); 2014 proposals at the bridge for a second right-turn lane onto the bridge.
ESTIMATE: a left pocket is only possible where cars cross the reservation, so candidates are the
N:Y S:Y rows: Kenmore Busway, Beacon, Brookline Ave, the -71.09799 link, Blandford/Silber,
Granby, Cummington, St Mary's, Carlton, BU Bridge trunk_link and Essex, St Paul/Buick,
Pleasant/Agganis Way, Babcock, Brighton Ave. Which are striped: NOT RESOLVED.

## Bus stops (route 57 only)

Route 57 (Kenmore to Watertown Yard) is the ONLY MBTA route along the corridor (READ, Transit app
and wikiroutes agree).

| Side | Direction | Stops, east to west (READ) |
|---|---|---|
| North carriageway | outbound, westbound | Kenmore busway, Silber Way, Granby St, St Mary's St, University Rd, Buick St, Babcock St, 1079 Comm Ave (ESTIMATE at or just short of Packard's Corner), then onto Brighton Ave at Malvern St |
| South carriageway | inbound, eastbound (listed west to east) | Brighton Ave at Comm Ave, Babcock St, Pleasant St, Carlton St, St Mary's St, Hinsdale St, Blandford St, Kenmore |

- Seven north, six south, deliberately OFFSET: inbound uses Pleasant, Carlton, Hinsdale,
  Blandford where outbound uses Buick, University Rd, Granby, Silber Way (READ).
- Phase 2A stretch only (Buick, Babcock, Pleasant): FAR-SIDE stops with BOARDING ISLANDS, cycle
  track passes BEHIND the island; route 57 shares the Green Line's signal priority (READ). East of
  the bridge: kerbside stops (ESTIMATE).
- A Moovit variant lists "George Sherman Union", "Mountfort St @ Carlton St", "Park Dr @ Beacon
  St": ESTIMATE a merged or deviated pattern. NOT RESOLVED.
- Route 47 crosses on the BU Bridge, does not run along Comm Ave; a stop at the bridge junction
  NOT RESOLVED.
- **CT2: do not model.** Replaced by route 85 on 5 Apr 2026; route 85 does not reach the BU
  Bridge (READ, Wikipedia). See chunk 6 for the BU Central "47, 57, 85" note.
- BU Shuttle: 1BU (Charles River to Medical campus; westernmost stop Agganis Way, 16 stops), a
  Fenway route serving the Comm Ave corridor Mon to Sat, and night service (READ). Stop positions
  and sides NOT RESOLVED (map image only).

## Pedestrian access into each train stop

| Stop | Position | Platforms | Access | Signalised |
|---|---|---|---|---|
| Blandford St | -71.10044 to -71.09968, immediately EAST of Silber/Blandford | two LOW side platforms, NOT accessible (READ) | from the WEST end at the crossroads (ESTIMATE) | NOT RESOLVED |
| BU East | around -71.1036, between Granby St and the east end of Cummington | two raised side platforms, accessible, 2002-03 (READ) | BOTH ends: Granby St and Cummington St entrances (READ) | NOT RESOLVED |
| BU Central | around -71.1066 / 42.35054, just WEST of St Mary's St | two raised side platforms, accessible, plus a wooden mini-high on the INBOUND side (READ) | from the EAST end at St Mary's St; SW-corner crosswalk (READ) | ESTIMATE signalised |
| Amory St | -71.11510 to -71.11425, mid-block in a ~500 ft block | 225 ft (69 m) side platforms, 150 ft (46 m) canopy with WAVY COLOURED PANELS (READ) | BOTH ends: St Paul St grade crossing (W), Amory St crossing (E) (READ). Opened 15 Nov 2021 | NOT RESOLVED |
| Babcock St | -71.12034 to -71.11948, mid-block in a 720 ft (220 m) block | 225 ft side platforms, 150 ft canopy (READ) | BOTH ends: Babcock St (W) and Pleasant St (E) (READ). Opened 15 Nov 2021 | NOT RESOLVED |
| Packards Corner | around -71.1236 | two side platforms, NOT accessible, median "between the westbound travel lanes and the frontage road" (READ) | NOT RESOLVED today; rebuild rescoped Oct 2026, rebid 2027 (READ) | NOT RESOLVED |

Pattern: the two 2021 stops are mid-block with walkways at BOTH ends; the four older stops sit
by a cross street and are reached from that end (BU East from both).

Blandford St status: Dec 2024 MBTA decision to close it (cannot fit two-car Type 10 platforms;
design-build expected Aug 2026, construction mid-2027 to late 2028) (READ). See chunk 6 for the
conflicting May 2026 WGBH report. A pocket track sits just west between Blandford Mall and
Granby St (READ). March 2024: MBTA considering merging BU East with Blandford (READ, no decision).

## NOT RESOLVED (second pass, needs satellite or street view)

Per-intersection signal inventory; per-side crosswalks on most rows; which turns carry striped left
pockets; green paint at conflict points; the protected track's surface colour; BU Shuttle stop
positions; how riders reach Packards Corner today; extent of the GSU brick track (#55).

## Sources

- boston.gov BU East bike lanes: https://www.boston.gov/departments/transportation/project/commonwealth-avenue-bu-east-bike-lanes , https://www.boston.gov/comm-ave
- boston.gov Phase 2A: https://www.boston.gov/departments/transportation/commonwealth-ave-phase-2a
- boston.gov Phase 3 and 4: https://www.boston.gov/departments/public-works/commonwealth-avenue-phase-3-and-4
- City flyer 2023: https://search.boston.gov/sites/default/files/file/2023/03/2023-01%20Comm%20Ave%20Flyer%20%283%29.pdf
- BU Today 2017: https://www.bu.edu/articles/2017/protected-bike-lanes-commonwealth-ave
- BU Today 2019: https://bu.edu/articles/2019/comm-ave-makeover-nears-completion
- Streetsblog Mass 30 Sep 2026: https://mass.streetsblog.org/2026/09/30/bicyclist-severely-injures-pedestrian-in-unprotected-commonwealth-ave-bike-lane-near-kenmore-square
- Streetsblog Mass 9 May 2019: https://mass.streetsblog.org/2019/05/09/eyes-on-the-street-commonwealth-avenue-cycletrack-takes-shape
- Daily Free Press Jul 2021: https://dailyfreepress.com/10/07/21/214670/we-deserve-a-better-bike-lane-in-front-of-warren-towers-op-ed/
- Brighton Centered Feb 2008: https://brighton-community.blogspot.com/2008/02/new-bike-lanes-on-comm-ave-near-bu.html
- bostonbiker Jan 2015: http://semiller.bostonbiker.org/2015/01/07/commonwealth-avenue-grand-boulevard-dangerous-street/
- streetsmarts Dec 2014: http://streetsmarts.bostonbiker.org/2014/12/11/commonwealth-avenue-project-public-meeting-of-december-10-2014/
- Meeting notes 23 Oct 2014: http://willbrownsberger.com/wp-content/uploads/2014/11/Comm.-Ave.-Green-Line-Meeting-notes-10_23_14.pdf
- Cambridge Day 15 Nov 2024: https://www.cambridgeday.com/2024/11/15/group-describes-more-bu-bridge-changes-coming-for-rider-and-walker-safety-and-to-decrease-traffic/
- Boston Cyclists Union: https://bostoncyclistsunion.org/city-bu-resist-protected-bike-lanes-on-comm-ave
- LivableStreets: https://www.livablestreets.info/safercommave
- Kenmore Square case study: https://media.voog.com/0000/0036/2451/files/Case%20Study_Kenmore%20Square.pdf
- NACTO left-side lane: https://nacto.org/case-study/left-side-bike-lane-on-commonwealth-avenue-boston-il
- Boston.com 29 Sep 2026: https://www.boston.com/news/local-news/2026/09/29/pedestrian-hospitalized-with-life-threatening-injuries-after-collision-with-bicyclist-near-bu-campus/
- BU Bostonia Fall 2016 (track width, buffer; via #56): https://www.bu.edu/bostonia/fall16/cycle-tracks-coming-to-comm-ave
- Route 57: https://transitapp.com/en/region/boston/mbta/bus-57 , https://wikiroutes.info/en/boston?routes=47504
- BU Shuttle: https://www.bu.edu/thebus/ , https://www.bu.edu/transportation/bus/routes-schedules/
- Wikipedia: Commonwealth Avenue (Boston), Kenmore Square, Green Line B branch, the six station pages, Packard's Corner, CT2 (MBTA bus)
- OpenStreetMap corridor extract, bbox -71.1250,42.3470,-71.0930,42.3560, pulled 2026-12-06
