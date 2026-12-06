# b5 chunk 11 (second pass): transit and street

Source: Trov handoff #64, artifact `busim-survey-b5-second-pass-transit-and-street` (id 179, v1).
Documents only. 6 of 11 items resolved. READ / ESTIMATE / NOT RESOLVED are the researcher's.

## CORRECTION BLOCK: Blandford Street (reverses #53 / chunk 1)

| | Claim | Status |
|---|---|---|
| Chunk 1 (#50) | "SCHEDULED TO CLOSE": Dec 2024 MBTA decision | **RETRACTED** |
| #53 (chunk 6) | status in doubt (closure vs May 2026 upgrade list); "build it as existing for now" | **Settled by #64** |
| **#64** | **Blandford is being UPGRADED, not closed.** The closure was an option in a 2024-03-22 deck ("could be combined with BU East"), reported as a decision, then dropped. June 2024 MBTA deck: Blandford and Packard's Corner on the raise-and-widen list at ~30 % design. WBUR / WGBH 13 May 2026: one of nine B stations upgraded summer 2027 to autumn 2028 (with Packard's Corner, Griggs, Allston, Warren, South, Sutherland, Chiswick, Chestnut Hill Ave). The only named consolidations: South St + Chestnut Hill Ave, Allston St + Warren St. FY27-31 CIP: 14 street-level stops in Boston and Brookline, no closure. After the rebuild: 8 in above TOR, 7 ft 6 in wide, canopy, real-time signs, a road-side safety barrier, lighting, benches, call boxes; 14 in / 225 ft only after the legacy fleet retires | **Current** (READ) |

For a scene set now (Dec 2026) the existing Blandford stop stands. Packard's Corner is also an
untouched 2026 snapshot until its 2027-28 rebuild.

## Other corrections to earlier chunks

| Earlier | Now | Tag |
|---|---|---|
| #53: routes 47 and 85 at BU Central, "my reading: they cross" | **Both come up Mountfort St and Carlton St, make EXACTLY ONE Comm Ave stop, at UNIVERSITY ROAD, then turn north over the BU Bridge.** Route 57 is the only bus along the reservation. Model one stop at University Rd, north (westbound) kerb (side ESTIMATE); the inbound stop NOT RESOLVED | READ (Transit app stop sequences) |
| Chunk 1: Phase 2A "BU Bridge to Packard's Corner" | **Phase 2A = BU Bridge to ALCORN STREET** (designer BETA Group), slightly short of Packard's Corner | READ |
| Chunk 4: 70 trees | BETA Group: **120+ trees**; conflicts with BU Today's 70 | READ both, unresolved |
| Repo street-life file: lamps ~8-9 m to the lantern | City Comm Ave lights: **24 ft 10 in (7.57 m) steel posts with 5 ft 1 in (1.55 m) single arms**, King Luminaire K282 heads (Landscape Architect & Specifier News, Kenmore Square feature) | READ (source is about the Kenmore / Mall area) |
| `transit.json`: poles "plain cylindrical or slightly tapered" | GLX Design Criteria: **I-beam poles**, side poles default, never between mainline tracks | READ for GLX standards; the repo saw the B branch directly, so the repo's pole shape stands |

## Standing facts newly READ

- Platform deck **8 in above top of rail**; on tangent, **track centreline to platform edge 4 ft 9 in
  (1.45 m)**; tangent beyond a platform end 75 ft desired, 45 ft min, 25 ft absolute (MBTA GLX Design
  Criteria rev2, 2014).
- Un-rebuilt B platforms: "at or near top of rail, narrow and uneven, **at least 140 feet long**,
  with no separation from traffic"; interim rebuild 8 in / 7 ft 6 in; future 14 in / 225 ft (MBTA
  2024-03-22).
- Kenmore: intersection paving **Hanover Prest Brick pavers**; sidewalks **wire-cut brick**; **steel
  fencing with granite piers** around the centre island.
- Phase 1 = Kenmore Sq to BU Bridge (before 2016); Phase 2A = BU Bridge to Alcorn St (BETA): scope
  included "protected turn lanes and signal phasing to separate movements", signal upgrades, period
  lighting, brick-inlay sidewalks, 120+ trees, Boston's first separated protected bike lane; over
  350 bikes an hour.
- Corridor intent (City): two travel lanes each way, kerbside parking both sides for much of it,
  separated bike lanes, "turning lanes will appear at many intersections", TSP for the trolley and
  the 57, bike-only signals at protected intersections, **audible pedestrian signals at all
  intersections**.

## 1. Stops by contract generation

Treatment follows **contract generation**, not position (ESTIMATE, medium, principled):

| Generation | Stops | Prediction |
|---|---|---|
| 2002-03 Light Rail Accessibility Program (one contract) | **BU East**, BU Central | BU East like BU Central: **black vertical-bar back fence**, sign at mid height on the canopy facing the track, **painted band + pale concrete lip, no domes**, **red frame `#C0392B`, dark green screens `#3E6B4F`, light grey ribbed roof `#B8BCBE`**, green bench; "simple" canopies, so ESTIMATE a smaller footprint in the same colourway. Two canopies per platform and a stored mobile lift each (READ, carried) |
| 2021 B Branch Station Consolidation | **Amory, Babcock** (a matched pair) | **"Safety barriers that separate riders from traffic"**; crews "began installing fences" w/e 2021-09-17 (READ): a **fence-class barrier**, not pipe and not concrete; bar vs other pattern a coin toss. Sign ESTIMATE on the continuous canopy fascia; countdown screen under the canopy. **Edge: possibly a real truncated-dome strip** (new accessible platforms under ADA 810.5.2, ESTIMATE): the one place the edge may differ. Platforms ~225 ft raised, canopies ~150 ft, walkways both ends (READ). Countdown clocks, screens, call boxes, benches, lighting, maps, wayfinding in scope (READ) |
| Never rebuilt | Blandford, **Packard's Corner** | Blandford: the existing makeshift pipe railing + jersey barrier (repo). Packard's: inbound narrow black-framed shelter with two white domed roof bays; **outbound platform: no fence, no amenities at all** (READ); deck at or below TOR, so no raised face and no lip: ESTIMATE a painted band on the kerb; sign ESTIMATE a freestanding post (low); reservation off-centre between the westbound lanes and the frontage road (READ) |

## 2. Platform lengths

- Packard's Corner: **at least 140 ft** (READ class); model **140-180 ft (42.7-54.9 m)** ESTIMATE.
- BU East, BU Central: NOT RESOLVED (outside every current project deck). ESTIMATE 140-200 ft
  (42.7-61 m). BU Central's inbound mini-high interrupts its usable length; its size NOT RESOLVED.
- Method recommendation: take OSM platform-way extents and subtract 3 % (validated on Amory /
  Babcock).

## 3. Amory / Babcock canopy panel colours

STILL NOT RESOLVED. The frame and roof read white or near-white (one reader comment "white aluminum";
a BU Today caption "white" during construction): ESTIMATE, weak. Colour is in the wavy side panels
only ("architectural panels", installed w/e 2021-09-17). The 2021 design team is published only
under the contractor (MAS Building and Bridge).

## 4. Overhead (spacing still NOT RESOLVED)

READ (MBTA GLX Design Criteria rev2 §5.12; OCS Pole Foundations Directive 2020-06-05; transfer to the
B branch is ESTIMATE):
- **Simple catenary, auto-tensioned** on mainline.
- **I-beam** poles; **side poles** default; centre poles only where property forces it; cantilever
  assemblies or cross-span wires; headspans / portals in multi-track areas.
- **Pole setback from track centreline 8 ft 6 in (2.59 m) preferred, 6 ft 6 in (1.98 m) absolute**;
  running clearance 3 in min, 6 in preferred; track centres 12 ft preferred, 11 ft absolute.
- Bridge exception: 19 ft contact wire, 23 ft messenger.
- **Foundations: cast-in-place reinforced concrete piers standing at least 18 in (0.46 m) above
  grade**, galvanized anchor bolts, **on the field side, never between mainline tracks**; on a
  platform, integrated with the platform.
- Spacing ESTIMATE (not a corridor source): **100-150 ft (30-46 m) on tangent, 60-100 ft (18-30 m)
  through curves and at intersections** where span wires cross. Count poles in the repo's panos to
  settle it.

## 5. Kenmore busway canopy

READ (SGH): nine stainless trusses "formed into elliptical half arches"; geometry from a section of a
**cone, so the arches are not identical** (the profile changes along the length); ~26 x 130 ft;
structural glass with glass purlins over 16 ft bays (nine trusses, eight bays, 128 ft: a truss at
each end). Team: DiMella Shaffer, Barletta, Salem Glass, SGH; Pressley Associates (landscape), Bryant
(civil), Howard Stein Hudson (transport). **Base condition NOT RESOLVED; strong ESTIMATE: every truss
springs from ONE line of bases along one edge and cantilevers over the waiting area, far edge
unsupported** ("half arch" = one springing; a conical fan needs a shared springing line; 26 ft is
within cantilever reach; the brief was transparency).

## 6. Left-turn pockets

Per-intersection NOT RESOLVED (plan sheets are raster). READ: "turning lanes will appear at many
intersections" (City); "protected turn lanes and signal phasing" (BETA, Phase 2A); lane width policy
**10 ft 6 in (3.2 m)** (Phase 3/4 sections; WalkBoston). West of Packard's (Phase 3/4) the policy is
left lanes at major intersections only. **ESTIMATE (low per junction, medium as a set):**
- **Striped left pockets at**: Kenmore Busway / Beacon St; Blandford Mall / Silber Way; St Mary's St;
  BU Bridge / Carlton St; St Paul St / Buick St; Pleasant St / Harry Agganis Way; Babcock St; Brighton
  Ave (Packard's Corner).
- **Shared lanes, no pocket**: Granby St, Cummington Mall.
- Pocket width = lane width (ESTIMATE); lengths NOT RESOLVED.

## 7. Signals

READ rule: **audible pedestrian signals at all intersections**, TSP for the Green Line and the 57,
bike-only signals at protected intersections; Phase 1 and Phase 2A both included signal upgrades, so
**every vehicular intersection on the corridor is signalised**. ESTIMATE list:
- Signalised vehicular: Kenmore Sq / Beacon St; Brookline Ave; Blandford Mall / Silber Way; Granby;
  St Mary's; BU Bridge / Carlton; St Paul / Buick; Pleasant / Harry Agganis Way; Babcock; Brighton
  Ave (Packard's Corner).
- Signalised pedestrian crossings, no vehicular cross street: the Amory St platform-end crossing and
  the Babcock station end walkways.
- **Not a signalised vehicular intersection: Cummington Mall (ESTIMATE, pedestrian mall)**;
  Crowninshield Rd (ESTIMATE, inbound-side grade crossing only, no through movement).
- Intake note: this contradicts chunk 1's ESTIMATE that Cummington is signalised (from OSM's
  N:Y S:Y). Both are estimates; see CHANGE-PLAN.

## 8. BU Shuttle stops

READ (BU Transportation, Thanksgiving 2026 service, 2026-11-03), the BU route's 12 stops in order:
1 Agganis Way, 2 Comm Ave @ Amory St, 3 Park Dr @ Beacon St, 4 Brookline Ave @ Pilgrim Rd,
5 Brookline Ave @ Short St, 6 Danielsen Hall, 7 610 Beacon St, 8 Comm Ave @ Silber Way, 9 Comm Ave @
Granby St, 10 Marsh Plaza, 11 George Sherman Union, 12 Buick St.
**Seven on Comm Ave**: Agganis Way, Amory St, Silber Way, Granby St, Marsh Plaza, GSU, Buick St.
Commencement list (READ): eastbound @ Pleasant, @ St Mary's, @ Blandford; westbound @ Silber Way,
@ St Mary's (Marsh Plaza), @ Buick.

Side rule (ESTIMATE, corroborated by the MBTA naming Pleasant St eastbound and Buick St westbound):
eastbound = south kerb, westbound = north kerb. The artifact puts Amory St, Pleasant, Blandford on
the south kerb and Buick, Silber Way, Agganis Way on the north, and flags Marsh Plaza / GSU / Granby
as a conflict because it places Marsh Plaza and the GSU "on the south side".

**Intake correction: that conflict is the artifact's own error.** Marsh Plaza (735) and the GSU (775)
are on the NORTH side (odd numbers north, chunk 8b; checklist latitudes). BU listing Marsh Plaza as
westbound is therefore consistent. The route order also settles it: after 610 Beacon St the bus
returns westbound along Comm Ave: Silber Way, Granby, Marsh Plaza, GSU, Buick, all **north kerb**
(ESTIMATE from order + side rule). Agganis Way then Amory St (outbound start, eastbound): Amory on the
**south kerb**. Still worth one look on the street. Feed: none found (try Passio GO from a browser).

## 9. Route 57 the only bus on the corridor: RESOLVED (see the correction table).

## 10. Blandford: see the correction block.

## 11. Agganis banner poles

STILL NOT RESOLVED after 18 attempts (13 + 5): the arena publishes interior inventory only; BU's
sponsorship inventory lists only the Nickerson billboard and press-box signage. **Stop searching;
visual survey.** City of Boston banner standard (24x48 in small poles, 30x48 in large, fabricated
31x60 in with 4 in hems, two per pole, double-sided, fibreglass arm, not hung 15 Dec to 15 Mar) is
READ but is **not** an Agganis finding: a labelled placeholder only.

## Recommend visual survey (the researcher's list)

Agganis poles; Amory / Babcock panel colours; barrier type at BU East, Amory, Babcock; edge treatment
at Amory / Babcock (tactile or paint); sign mounting at Amory, Babcock, Packard's; pole spacing (count
in the repo's panos); Kenmore canopy base; shuttle kerb sides at Marsh Plaza, GSU, Granby; left pockets
per junction; signal heads per junction; platform lengths at BU East, BU Central, Packard's (OSM).

## Sources

- SGH Kenmore canopy: https://www.sgh.com/project/mbta-kenmore-square-bus-station-canopy/
- Landscape Architect & Specifier News: https://landscapearchitect.com/landscape-articles/kenmore-square-from-toad-to-prince-of-the-city
- Kenmore case study: https://media.voog.com/0000/0036/2451/files/Case%20Study_Kenmore%20Square.pdf
- MBTA GLX Design Criteria rev2: https://d2bfbkar4atvke.cloudfront.net/sites/default/files/2018-11/2014-11-12-glx-design-criteria-manual-rev2.pdf
- MBTA OCS Pole Foundations Directive: https://d2o8eokdkim9o8.cloudfront.net/sites/default/files/2020-06/2020-06-05-ocs-pole-foundations-directive-accessible.pdf
- MBTA B Branch Accessibility Upgrades 2024-03-22: https://d2bfbkar4atvke.cloudfront.net/sites/default/files/2024-04/03-22-2024-green-line-b-branch-accessibility-upgrades.pdf
- MBTA Accessibility Initiatives Jun 2024: https://d2pf1bds5l9ll.cloudfront.net/sites/default/files/2024-06/2024-06-Accessibility-Initiatives.pdf
- MBTA project page: https://www.mbta.com/projects/green-line-b-branch-station-accessibility-improvements
- MBTA Babcock / Amory update: https://d2bfbkar4atvke.cloudfront.net/projects/green-line-b-branch-station-consolidation/update/new-babcock-street-and-amory-street
- MBTA GLT weekly 2021-09-17: https://d2o8eokdkim9o8.cloudfront.net/sites/default/files/2021-09/2021-09-17-glt-weekly-update-pdf-accessible.pdf
- MBTA Amory stop: https://www.mbta.com/stops/place-amory
- MBTA Advisory Board CIP FY27-31: https://mbtaadvisoryboard.org/wp-content/uploads/2026/06/MBTA-Advisory-Board_-FY27-FY31-Capital-Investment-Plan-Oversight-ReportFINAL.pdf
- WBUR 13 May 2026: https://www.wbur.org/news/2026/05/13/mbta-green-line-accessibility-improvement-plan
- Jacobs / TRB 2019: https://onlinepubs.trb.org/onlinepubs/Conferences/2019/LRT/Nelson.pdf
- BETA Group: https://www.beta-inc.com/project/commonwealth-avenue-improvements-cap-2a/ ; Toole Design: https://tooledesign.com/?p=4891
- City of Boston: https://www.boston.gov/node/12331 ; roll plan: https://www.boston.gov/sites/default/files/document-file-12-2016/commonwealth_ave_roll_plan_24_x_72.pdf
- Phase 3/4: https://content.boston.gov/sites/default/files/file/document_files/2018/10/comm-ave-phase-3-4-public-meeting-2-presentation.pdf ; CTPS: https://www.ctps.org/data/calendar/pdfs/2017/MPO_0316_PublicComment_BostonPublicWorks_CommAve_Phases3%264_Presentation.pdf ; WalkBoston: https://dev.walkboston.org/?p=4536
- City banner program: https://www.boston.gov/departments/public-works/city-boston-banner-program ; Agganis branding: https://www.agganisarena.com/files/2016/02/Branding.pdf ; BU signage: https://www.bu.edu/sponsorships/business-opportunities/signage ; Athletic Business (FitRec / Agganis)
- BU Shuttle Thanksgiving 2026: https://www.bu.edu/transportation/2026/11/03/2026-thanksgiving-break-bu-shuttle-service/ ; Commencement list: https://www.bu.edu/transportation/?p=3070 ; https://www.bu.edu/thebus/schedules/
- Transit app 47: https://transitapp.com/en/region/boston/mbta/bus-47 ; 85: https://transitapp.com/en/region/boston/mbta/bus-85
- King County Metro trolley standards (pole offsets, not used for spacing)
- Mass Transit (B branch consolidation): https://www.masstransitmag.com/technology/facilities/shelters-stations-fixtures-parking-lighting/article/21246904/mbta-marks-completion-of-the-b-branch-station-consolidation-project ; BU Today 2021: https://www.bu.edu/today/close-ups/2021/new-mbta-station-takes-shape
