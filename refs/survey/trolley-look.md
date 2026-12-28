# How the Green Line's cars and stops look (researched 28 December 2026)

**Corrected later the same day after photographs** (looked at only, nothing of them ships): Commons, both types side by side and the older one from
the side, September 2026; orenstransitpage.com, "MBTA Green Line", both types from both sides, 2004 to 2011 (cars 3601, 3605, 3608, 3842, 3846, 3867, 3875).
The first version of these notes was made from texts alone and had the fronts wrong. SEEN: stands on a photograph.

## Cars (`src/trolley-body.js`)

| What | Finding | Basis |
|---|---|---|
| Pairs | since 2018 mostly one Type 8 with one Type 7; either may lead | READ (Wikipedia, Type 8), SEEN. Ours: the Type 8 always leads (timetable, riding) |
| Type 8, front | charcoal mask, its upper corners cut; one large nearly square screen, one wiper hung from above; dark sign box, two round lamps at each side (outer green, inner red); sloping teal nose, narrower at its head, the number on it; large headlamp, two small lamps beside and below; dark ribbed bumper | SEEN |
| Type 8, corners | cut at an angle, over a metre long, with the driver's window; the belt drops toward the front | SEEN |
| Type 8, sides | grey, silver-grey when clean, darker today; teal along the skirt only, hanging lower between the trucks; belt moulding; framed boards between them | SEEN |
| Type 8, roof | high grey hood right behind the sign, open to the front, coolers behind bars, falling off to the back | SEEN |
| Type 7, front | green below the sill, white round a screen of two panes, a hood with a dark sign face and small red and green lamps, silver on top; a red over a white round lamp at each side; black box in the middle, blue sign, number twice; ribbed bumper, wide coupler | SEEN |
| Type 7, sides | green to the skirt, white above, the roof's edge silver and round; bronze window posts; a large and a narrow window by the driver | SEEN |
| Doors | narrow leaves with upright slits of glass; Type 7 four leaves, green below the sill | SEEN. Number and place of the doors as before: the riding depends on them |
| Bellows | faded grey-white today, black in 2009 | SEEN |
| Which lamps burn (green at the head, red at the tail), side sign's place in the head of a window, mirrors | | ESTIMATE; green lamps lit on the front car SEEN |

## Advertisements on the cars

- They carry them: the agency sells "bus or train wraps" (READ, mbta.com/business/advertising); a restaurant's ads ran on 25 trolleys in 2008
  (READ, Boston Globe); a whole train was wrapped for a ride company in 2018 (READ, WCVB); holiday and Pride wraps in 2025 and 2026 (READ).
- How many are wrapped or carry panels today: not counted. SEEN: most cars on the photographs of 2011 to 2026 carry boards, those of 2009 mostly empty frames. Built: 10 % of the
  cars wrapped, 70 % with panels, the rest plain. ESTIMATE (`SHARE` in `src/trolley-look.js`).
- Place, SEEN: low, right under the belt, in thin metal frames, one in nearly every bay, the first beside the driver; most about 1.3 to 2 m long, several of one campaign on a car.
  Built: one long board a section and three short ones (51 x 28 in; `BOARDS` in `src/trolley-body.js`). The long one (3.4 m) is longer than any seen.
- Wraps cover windows with a film full of small holes (READ, a rate sheet of another city). That the cab stays free: ESTIMATE.
- Boards along the roof's edge: no source names any. NOT RESOLVED, none built.

## Stops

- Amory Street, Babcock Street: 225 ft platforms, 150 ft canopies, "countdown clocks, digital screens", benches, lighting (READ, boston.com 2021).
  Built: the hung screen now names the next train's minutes, one of two cases is a lit screen. Number and places: ESTIMATE.
- Shelter posters in this city: 68.5 x 47.5 in (READ, Intersection's Boston kit, for street shelters). Whether the platforms of BU East, BU Central
  and Blandford Street have poster cases: NOT RESOLVED. Built: one a platform, ESTIMATE; easy to take out (`ads`, `endCase` in `STATIONS_STOPS`).
- Packard's Corner: nothing added ("no amenities at all" outbound, 11-second-pass).
- Fares are paid on the cars at every door; for the street stops the readers are on the vehicles (READ, an official in 2017; NBC Boston 2024).
  So no machine and no reader stands on a platform. Readers at the doors belong to the inside of the car (`area-trolley-ride`).
- Line map: maps were promised for the 2021 stops (READ); built on the information panels, names of this game's stops only.
- Warning strips, benches, name boards: left as built.

Sources: en.wikipedia.org/wiki/MBTA_AnsaldoBreda_Type_8, .../MBTA_Kinki_Sharyo_Type_7; metro-trains-database.fandom.com (Type 7, Type 8);
bostonstreetcars.com/trolley-types-of-boston.html; railroad.net/what-are-boston-trolley-types-t107803.html; mbta.com/business/advertising;
bostonglobe.com 6 June 2008 "Hook, line, or stinker?"; wcvb.com/article/mbta-green-line-train-covered-in-lyft-advertisement/19611521;
capeanncurrent.com 25 December 2026 (holiday trains); intersection.com Boston, Philadelphia and Chicago media kits; go-rts.com Ad-Rate-Sheets-Exteriors.pdf;
boston.com 12 November 2021 (new B branch stations); masslive.com November 2017, nbcboston.com 2024 (fare readers). All as quoted by a search, none opened.
