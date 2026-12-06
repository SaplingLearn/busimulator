# b5 chunk 6: transit (the surface stops and the reservation)

Source: Trov handoff #53, artifact `busim-survey-b5-transit` (id 170, v1). **Corrected by handoff
#58**, which checks this chunk against `refs/survey/transit.json` (Street View, 2026-12-05) and
says the repo file wins wherever they differ. Documents only; OSM re-pull failed (proxy 403).

Chainage `s` (metres west of the portal) added at intake from the built layout, +-10 m.

## CORRECTION BLOCK (handoff #58). Read first.

| Item | #53 original (do NOT apply) | #58 / transit.json (apply) |
|---|---|---|
| Catenary pole position | "at the 2021 stations the pole line appears to run between the two tracks"; poles "with CROSSARMS" | Poles at the SIDE, along the reservation edge, NOT between the tracks; plain cylindrical or slightly tapered grey galvanised, **single bracket arm** over the track, `#8A8F92`; some older timber poles further east. Crossarms exist somewhere on the branch (maintenance report) but are not the predominant form. |
| Reservation surface | ballast "with asphalt around and between" | **Not paved, not grassed**: grey crushed stone ballast `#8E8C86`, timber ties `#6B5A46` with tie plates and spikes. Asphalt only at the rebuilt grade crossings. |
| Black bar fence | form NOT RESOLVED; fallback ESTIMATE 42 in top rail, bars at 4 in, posts 6-8 ft (from code, not corridor) | **Drop the 42 in / 4 in guess.** At BU Central: black vertical-bar fence along the BACK of the platform. Between stops: chain link (dark coated, ~1.2 m). At Blandford: a PIPE RAILING along the platform back and a **concrete jersey barrier at the platform end**. Platform treatment differs between stops. |
| Green stop sign | ESTIMATE freestanding landscape panel on a round post near each platform end, underside ~7 ft | **Mounted at mid-height ON THE SHELTER, facing the track**: "BU CENTRAL" with GREEN LINE and branch text beneath in smaller type. |
| Platform edge | (tactile not covered) | Wide painted warning band `#E8B23A` (~600 mm) then a pale concrete edge lip. **NOT a truncated-dome tactile panel.** Agrees with #53: no Green Line crossing has tactile warnings. |
| Platform width | 2 ft 5 in to 5 ft 8 in band (branch average, ESTIMATE) | **3.0 m** at Blandford and BU Central (transit.json estimate). Blandford surface dark grey asphalt. |
| BU Central shelter | "two larger canopies per platform, RED" | Open steel shelter: **bright red / vermilion posts and cantilever brackets** `#C0392B`; light grey ribbed standing-seam roof, slightly curved, cantilevered `#B8BCBE`; **dark green steel windscreen frames** `#3E6B4F` with large glass in a grid of roughly square lights; a green bench inside. The red-against-green pairing is the single most distinctive thing about the stop. |
| New detail | | A tall **stainless steel equipment cabinet** at the Blandford platform end, brushed, louvred vents at the bottom. |

What stands from #53 (transit.json does not cover it): the three-treatment separation east to
west; Packards Corner's off-centre reservation and single asymmetric shelter; platform heights at
or below top of rail at Blandford and Packards Corner; the Kenmore canopy geometry; the 25 / 10 mph
speed rules; the stop-by-stop access ends. Note: transit.json surveyed only Blandford and BU
Central, so BU East, Amory, Babcock and Packards Corner still need fence type, sign mounting, edge
treatment and shelter colours checked; the BU Central pattern must not be assumed to repeat
(Blandford already differs).

Also note: `refs/survey/street-life-and-night.md` (b4 chunk B) says "The reservation is
continuously fenced (chain link between stops, black bar fence at platforms)". That contradicts
#53's "kerb-separated guideway, no fence" for BU Bridge through Babcock, which #58 keeps. Unsettled:
see CHANGE-PLAN "needs a person".

## Corridor-wide facts

| Fact | Value | Tag |
|---|---|---|
| Gauge | 4 ft 8.5 in (1,435 mm) | READ |
| Electrification | 600 V DC overhead | READ |
| Line speed | **25 mph** max; **10 mph** through intersections, pedestrian walkways and the full length of every platform | READ (NTSB RIR-22-15) |
| MBTA surface platform standard | **8 in above top of rail**; future target 14 in; level-boarding gaps <=3 in horizontal, <=5/8 in vertical | READ (Jacobs/TRB 2019) |
| Standard three-car platform | 225 ft; 27 of 44 surface platforms are shorter | READ |
| B branch existing platforms | width avg 5 ft 8 in, min 2 ft 5 in; the nine B stations studied "are currently at or below TOR" | READ |
| Minimum cross-section | side platforms 40 ft 8 in; centre island 36 ft; staggered 33 ft 4 in; min platform depth 87 in | READ |
| Original median, Kenmore to Brighton Ave | **33 ft** (mid-1890s) | READ; 7 ft 8 in short of a compliant side-platform station (ESTIMATE arithmetic) |
| Benches | one per 200 ft of platform | READ |
| Stored mobile lift | a **38 in** obstruction | READ |
| Platform lengths from OSM | at 42.35, 1 deg lng = 82,290 m; method 2-3 % high against READ 225 ft | ESTIMATE |

## Stop by stop

| Stop (s, m) | Platforms | Height | Shelters | Separation / fence | Access | Sign |
|---|---|---|---|---|---|---|
| **Blandford St** (s ~110-167 built) -71.10044..-71.09968 inbound, -71.10045..-71.09965 outbound, lat ~42.3495 ESTIMATE | two LOW side platforms, inbound ~62.5 m, outbound ~65.8 m (ESTIMATE, sub-225 ft); 3.0 m wide, dark grey asphalt (repo) | **at or below top of rail** (READ, Jacobs), not 8 in | one per platform: "a small bench and a canopy structure similar to a bus stop shelter" (READ, SubwayNut); material NOT RESOLVED | Phase 1 stretch fenced (READ, TransitMatters); pipe railing at platform back + jersey barrier at platform end (repo); stainless cabinet at the end (repo) | NOT accessible (READ); from the platform ends onto the Blandford / Silber crosswalks | "no signage showing the station name" (READ, SubwayNut, undated); yellow edge stripe full length (READ) |
| **BU East** around -71.10430, between Granby (-71.10364) and Cummington (-71.10500) | two raised side platforms, rebuilt 18 Mar 2002 to 18 Nov 2003 ($32 M programme) (READ); length NOT RESOLVED (ESTIMATE sub-225 ft) | 8 in (ESTIMATE from the standard) | **two discrete "simple" canopies per platform**, benches under, **a stored mobile lift on each platform** (38 in) (READ) | Phase 1 fenced (READ); form per #58 | entrances at **both** ends, Granby St and Cummington St (READ); gentle ramped walkways (ESTIMATE, 8 in at <=1:20 = ~13 ft 4 in) | separate station sign on each platform (READ); mounting: assume on the shelter per #58 until checked |
| **BU Central** around -71.10720 / 42.3504, just WEST of St Mary's (-71.10655) | two raised side platforms from the St Mary's sidewalk westward (READ); length NOT RESOLVED | 8 in (ESTIMATE); plus a **wooden mini-high on the INBOUND side** (~2006, Daniels-Finegold settlement) about one car door long (ESTIMATE 10-15 ft) with a short ramp or lift, deck at Type 7 floor | **two larger canopies per platform** (READ, SubwayNut) in the red / green design (repo) | Phase 1 fenced; black bar fence at the platform back (repo) | east end at grade onto the St Mary's sidewalk (READ); west-end access NOT RESOLVED | on the shelter at mid-height facing the track (repo) |
| **Amory St** -71.11510..-71.11425, centre ~-71.11468 / 42.3513 ESTIMATE | two side platforms **225 ft each** (READ; OSM 229 ft) in the middle of a 500 ft block; "low-level" = the 8 in low-floor height, not at grade; Type 10 compatible | 8 in (ESTIMATE) | **one continuous 150 ft (46 m) steel canopy per platform**, **wavy coloured panels on both sides** (READ); panel colours NOT RESOLVED ("white aluminum" in one unattributed comment, weak); ~37 ft 6 in of open deck each end (ESTIMATE) | **kerb-separated guideway**, no fence described (READ, NTSB) | walkways at BOTH ends: St Paul St grade crossing (W), Amory St crossing (E) (READ); exits within 82 ft of each platform end (READ, Jacobs) | new signage in scope (READ); form NOT RESOLVED |
| **Babcock St** -71.12034..-71.11948, centre ~-71.11991 / 42.3519 ESTIMATE | **225 ft each** (READ; OSM 232 ft) in a **720 ft** block, the longest gap | 8 in (ESTIMATE) | one 150 ft canopy per platform, wavy coloured panels both sides (READ) | kerb-separated guideway (READ, NTSB) | walkways to BOTH Babcock St and Pleasant St (READ) | as Amory |
| **Packards Corner** -71.12358, lat ~42.3524 ESTIMATE; busiest of six (2,654 boardings 2011) | two NARROW side platforms, NOT accessible, untouched in 2001-03; Tier I priority 2019 (READ); length NOT RESOLVED | **at or below top of rail** (READ) | **ONE shelter, INBOUND only**: narrow, **black framework, two separate sections of white domed roof**; the outbound platform has **no fence and no amenities** (READ, SubwayNut) | **concrete jersey barrier on the inbound side; NOTHING on the outbound side** (READ) | **one entrance only, on the sidewalk at the SOUTH side of the intersection**, no ramps (READ) | NOT RESOLVED |

### Packards Corner geometry (the stop most likely to be built wrong)

- The reservation is **OFF-CENTRE**: "in a median between the westbound travel lanes and frontage
  road" (READ, Wikipedia; SubwayNut agrees). The inbound (south) platform abuts the main roadway;
  the outbound (north) platform abuts the one-way service road.
- **A-branch remnant**: a small piece of old track and switch curving into the B line at the
  intersection is still visible; switch and last few feet of rail not disconnected until 2014
  (READ). Brighton Ave reservation removed 1949; A branch closed 1969; trackage used to 1994.
- Rebuild (READ): March 2024 design rebuilds in place; FTA $67-67.6 M (May 2024, 14 B and C stops);
  July 2026 a $73 M design-build expected; **Oct 2026 bids high, project rescoped, rebid and award
  2027**. Streetsblog Nov 2024: platforms to be raised 8 in, widened to 7 ft 6 in, crash barriers,
  lighting, benches, wayfinding; rendering shows a fence. Build today's condition.

### Babcock: a crossing inside the platform extent

The **Crowninshield Rd grade crossing** (-71.12028, inbound side only) sits at the east end of the
Babcock platform pair and its longitude is inside the platform extent (READ, NTSB + OSM). The 2021
collision trolley came to rest about 240 ft past it. NTSB names St Paul St and Crowninshield Rd as
highway-railroad grade crossings where operators wait for a signal (READ). Worth a second look.

## The reservation between stops

| Stretch (east to west) | Separation | Tag |
|---|---|---|
| Kenmore to the BU Bridge (Blandford, BU East, BU Central), s ~105 to ~1048 | fences along the reservation, with trees, "the sense of a divided highway" (TransitMatters on Phase 1); per #58: chain link between stops, black bar fence (BU Central) or pipe railing + jersey barrier (Blandford) at platforms | READ |
| BU Bridge through Babcock (Amory, Babcock), s ~1048 to ~1906 | **kerb-separated guideway, no fence described** (NTSB RIR-22-15 locates the 2021 collision here) | READ (but see the repo conflict above) |
| Packards Corner | jersey barrier inbound, nothing outbound | READ |

- Track (READ, 2023 surge): old asphalt, ballast, ties and rail removed; 4,100 ft reconstructed,
  5,400 ft tamped, 4,200+ ft restraining rail replaced, 40+ thermite welds. Open ballasted track
  with restraining rail on curves, not embedded, not direct fixation.
- Grade crossings: St Paul St (-71.11576) and Crowninshield Rd (-71.12028) are highway-railroad
  grade crossings with a signal for the operator (READ). Pleasant / Harry Agganis Way, Babcock,
  Granby, Cummington, St Mary's, Carlton, Essex, Blandford Mall and Brighton Ave cross both
  carriageways and the reservation (READ, OSM). Crossings rebuilt full depth and paved (800 t
  across three; 800 ft full-depth through Packards Corner) (READ).
- **No rubber flangeway fillers and no tactile warnings at any Green Line crossing today** (READ,
  Jacobs). Model a bare flangeway slot, no tactile strip.
- Overhead: 600 V DC; 13,000+ ft of wire replaced 2023 (READ). Some poles stand on or beside
  platforms (READ). Pole spacing NOT RESOLVED (fallback ESTIMATE 90-120 ft on tangent track).
  Position and form: use #58 above.
- transit.json adds: two-wire messenger + contact with droppers; span wires cross the roadway
  diagonally at intersections and anchor on far-side poles, a web rather than a line.
- Animation: 25 mph line speed, 10 mph through every intersection, walkway and platform. Fixed
  speed signs on ~5 % of the branch (2022); a Train Protection System scheduled June 2025 (READ).

## Kenmore at street level

- Busway in the centre of the square, OSM "Kenmore Busway" at -71.09525 (READ) / lat ~42.3489.
- **Canopy (READ, SGH):** geometry from a section of a cone; about **26 ft wide x 130 ft long**;
  **NINE stainless steel trusses formed into elliptical half arches**; structural glass with **glass
  purlins spanning the 16 ft spacing** between trusses. DiMella Shaffer, completed 2008; Salem Glass,
  Barletta. Nine ribs at 16 ft = eight bays = 128 ft (ESTIMATE arithmetic, matches): build nine ribs
  over a 26 ft span. "Tall steel and glass canopy" opening the view across the square; 45,000 sq ft
  project area; BSLA award (READ).
- Support: "half arches" implies ribs springing from one edge and arching over the busway, other
  side open (ESTIMATE); which side NOT RESOLVED. How the arches meet the ground NOT RESOLVED.
- Replaced: a 1943 concrete platform with a wooden shelter; the 1968 red brick walls with a fluted
  concrete-and-plastic canopy (the "bunker") (READ). Frame erected 2006; glass fasteners redesigned;
  roof leaked by 2012 (READ).
- **Three street-level access points**: a Comm Ave entrance, a Beacon St entrance, and the busway in
  the middle. The south entrance was moved **inside the Hotel Commonwealth** in 2002-03, so one is a
  doorway in a building frontage, not a headhouse (READ). Which side the hotel entrance is on: NOT
  RESOLVED.
- Three elevators (south sidewalk to mezzanine; lobby to outbound; busway to inbound via lobby),
  three escalators; from the busway stairs plus one up-escalator; buses unload then move to a
  separate pick-up area; rush-hour conflict on the stairs (READ).
- Below: two island platforms, four tracks, B on the inner tracks, flying junction just west,
  Kenmore Loop (READ). Project $50.6 M total, accessible January 2010; trees and brick sidewalks
  added (READ). Bus routes on the busway: NOT RESOLVED.

## Two things the researcher is NOT resolving yet

1. **Blandford St status**: Dec 2024 closure decision (READ, Wikipedia) vs a WGBH report of
   13 May 2026 listing it among nine B stops getting accessibility upgrades in summer 2027 to
   autumn 2028 with no closure mentioned (READ). Both cannot be current. **Build it as existing.**
2. **Route 85 at BU Central**: chunk 1 says route 85 does not reach the BU Bridge, but the BU Central
   station record lists **47, 57 and 85** as connections (READ, Wikipedia). Reading: 47 and 85 cross
   the corridor rather than run along it; on the second-pass list. Route 57 remains the only bus on
   the reservation corridor.

## NOT RESOLVED (still open after #58)

Pole spacing; platform lengths at BU East, BU Central, Packards Corner; Amory and Babcock canopy
panel colours; how the Kenmore canopy arches meet the ground and which side springs; fence type,
sign mounting, edge treatment and shelter colours at BU East, Amory, Babcock, Packards Corner;
Kenmore busway bus routes; Kenmore hotel entrance side; Packards Corner sign.

## Sources

- Wikipedia: Green Line B branch, Blandford Street, BU East, BU Central, Amory Street, Babcock Street, Packards Corner, Kenmore stations
- Jacobs / TRB 2019: https://onlinepubs.trb.org/onlinepubs/Conferences/2019/LRT/Nelson.pdf
- NTSB RIR-22-15: https://www.ntsb.gov/investigations/AccidentReports/Reports/RIR2215.pdf
- Mass Transit Mag: https://www.masstransitmag.com/rail/infrastructure/press-release/21131031/massachusetts-bay-transportation-authority-mbta-mbtas-fmcb-awards-178-million-contract-for-b-branch-station-consolidation-work
- MAS Building and Bridge: https://www.masbuildingandbridge.com/mbta-green-line-b-branch-station-consolidation
- MBTA project: https://www.mbta.com/projects/b-branch-station-accessibility-improvements
- MBTA track briefing Jun 2023: https://willbrownsberger.com/wp-content/uploads/2023/07/B-Branch-Track-Upgrades-Briefing_June-2023_.pdf
- RT&S: https://www.rtands.com/passenger/watch-mbtas-green-line-b-branch-track-work/
- Streetsblog Nov 2024: https://mass.streetsblog.org/2024/11/15/heres-the-mbtas-plan-to-make-the-green-line-b-branch-accessible
- WGBH 13 May 2026: https://www.wgbh.org/news/local/2026-05-13/mbta-plans-to-close-accessibility-gaps-on-green-line
- SubwayNut: https://www.subwaynut.com/mbta/green_line/blandford_street/index.php , https://subwaynut.com/mbta/green_line/boston_univ_east/index.php , https://subwaynut.com/mbta/green_line/boston_univ_central/index.php , https://www.subwaynut.com/mbta/green_line/packards_corner/index.php
- SGH Kenmore canopy: https://www.sgh.com/project/mbta-kenmore-square-bus-station-canopy/ ; DiMella Shaffer: https://www.dimellashaffer.com/projects/kenmore-square-t-station/
- Walking Bostonian 2012: http://walkingbostonian.blogspot.com/2012/02/bad-design-kenmore-square-bus-station.html
- TransitMatters 2014: https://transitmatters.org/blog/2014/8/13/comm-ave-from-auto-mile-to-people-mile
- Phase 3/4 meeting: https://www.boston.gov/sites/default/files/document-file-10-2018/comm-ave-phase-3-4-public-meeting-2-presentation.pdf
- BU Today 2021: https://www.bu.edu/articles/2021/new-t-stops-now-open-along-west-campus , https://www.bu.edu/today/close-ups/2021/new-mbta-station-takes-shape
- Repo: `refs/survey/transit.json` (Street View 2026-06 and 2026-09 captures; the source #58 defers to)
