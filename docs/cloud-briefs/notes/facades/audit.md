# Facade audit notes (running)
- Glass shader (src/building-glass.js) already has: reveal, raymarched room, blinds, curtains, sky+generic-house reflection, sun glint, dust, for PAINTED atlas bands only (USE_MAP).
- Plain-material glass (glass_dark, kit glass, *_glass) goes through the #else branch: own flat colour*0.75, slightly wavy sky reflection. No room, no blinds, no reveal. Prime suspect for "flat glass".
- Lettering: sign_text/FONT (A G N I S R E only), kit numerals() digits only, sign_panel/blade_sign always blank ("Never lettered"), arena name() joins strokes into boxes.
## Scope change (coordinator): signs -> work/signs, glass -> work/glass. This audit covers all else; early glass/sign hints stay here for those teams.

## FOR THE GLASS TEAM (measured from the glb, fronts.txt / fronts.json hold it per building)
Plain-material glass (no room, no blinds, no reveal) by area m2: kenmore 580ish way/29613388 2908 (glass_dark), LSE way/697017104 1753, HoJo way/316156067 1620 (photonics_glass),
bay_academy way/29922737 1157, booth way/825285416 937, Warren 893 (warren_glass), FitRec way/102385045 876 (af_*), 44 Cummington way/697017102 837, Sargent way/29579939 737,
COM way/29787983 718, 111 Cummington way/29680807 669, Law library way/29936567 662, arena way/102384832 662, law tower 597, CILSE 411, Social Work 390+410 (822626746, 29631663),
way/408045323 (1035) 384, 110 Cummington 335, Wheelock way/277435862 316, 25 Buick 306, Leventhal 225, 48 Cummington 219, church 195, Morse 187.
Total in streets looked at: plain 22,500 m2, painted 122,700 m2; below 5 m: 5,300 / 34,800.
The rest of the campus (rows, shops, dorms) uses painted bands and already gets rooms, blinds, reflections.
Cause: src/building-glass.js, the #else branch under `#ifdef USE_MAP`: "behind = paint * (sunOn + skyOn) * 0.75".
## FOR THE SIGNS TEAM
All sign_panel / blade_sign are blank (auto_row.py _signs l.359-386, generic_walls.py l.1558, apartments_shops.py l.220, generic_roofs.py l.1132). FONT has only A G N I S R E and space.
Street numbers exist in: rows_entrances.py _number (row houses), auto_row.py number() l.1156; landmarks have none.
## Sheet A (A.jpg), west end, day
- 1039-1047 way/109337434: long black shop glass, no doors to be told apart, dark flat fascia, nothing over the glass: BAD
- 1030/1032 way/1119478976/75: black flat glass, blank plaster above, no sill/lintel/cornice: BAD (its neighbour 1022 shows how good it can be)
- 1035 way/408045323: black glass, bare stone frame, white blank panel left of the glass: BAD
- 985, 971-975, 963-969, 961, 957 (N side): GOOD (piers, transoms, awnings, wall lamps). Only blank sign boards.
- 972 way/29904687, 966 way/29941560, 950 way/29827118 (S side): same template three times: ribbon windows, plain brick bands, flat pale/blue/red spandrel strip, roller doors. No cornice, no course, no lamps, no vents: DULL
- 949 way/408045401: plain but dressed. Arena long side to H. Agganis Way way/102384832: 110 m of wall, only courses: BLANK
## Blank walls measured (edges.txt / edges.json): long walls with almost no glass below 5 m and under 40 detail+close triangles a metre below 9 m, nothing within 5 m in front.
To check by eye (sheet D).
## Sheet B (B.jpg), Comm Ave 930 to 808, day
- FitRec way/102385045: teal one-coloured panes, no doors, lamps or vents along 79 m of front: BAD (glass) / middling (wall)
- Booth way/825285416 (-401,-39): blue sheet with mullions, nothing behind, no doors, no lamp, bare apron: BAD
- BU Academy way/29922737 (-178,-111): black glass in bare concrete, no entrance seen from University Rd: BAD
- 850 way/985664753 (-494,-58): two roller doors, pale blank strip, no cornice, no lamp, no door hood: DULL (same template as 950/966/972)
- 930, 916-922, 910, 881, CGS, CFA, 860-872, 868?(1189678818), 830-846, 808: GOOD structure. Dull thing they share: the shop glass shows the same dark band with squares behind every pane (glass team), no menu boards, no planters, no hanging lamps at the doors, door bays hard to find from 20 m.
- FOR GLASS TEAM: that repeated dark strip = SHOP sort 1 "boards over the counter" in glassRoom(); it repeats every 1.5 m along whole blocks.
## Sheet C (C.jpg), 775 to 635, Bay State west, day
- Law tower base way/485223499 (30,-142): bare concrete wall, only panel joints, at the footway to the river: BLANK (the wall itself is right; it lacks tie holes, vents, a lamp, a service door)
- Law library way/29936567 (53,-116): nearly black glass, no mullion caps, no door that reads as one, no lamps under the overhang: BAD
- Sumner Redstone way/485223500 / Mugar way/130209089 ground floor: 40-60 m of the same beige lobby sheet, doors hardly told apart, no lamps outside: DULL
- Warren way/r20512578 ground lobby and CDS way/277434241 ground floor: same beige lobby band end to end, no door leaves, vestibule or handles that read at 15 m: DULL (glass team: LOBBY room with bays 9 has no contents that read)
- Sargent way/29579939 (450,30): bare tan ground floor with bricked-up panels, black doors, no lamps, no canopy edge: DULL
- Social Work way/822626746: black glass in rich stone: only glass wrong
- GSU, Theology, Hayden, 730-744, 728 row: GOOD
## Sheet D (D.jpg), blank walls confirmed by eye
- FitRec way/102385045 north wall 71 m (-712,-217) and Buick St wall 35+19 m (-683,-170; -678,-202): brick over tan block, not one door, lamp, louvre or pipe: BLANK, on a main footway
- Booth way/825285416 west wall 67 m (-425,-9), east 49 m (-388,-12): grey panels with joints only, bare apron: BLANK
- 655 Beacon way/485214628 (758,197) 31 m brick, no coping detail, nothing on it; Buckminster rear way/286531247 (787,197; 777,181): tan panels, one door: BLANK
- Phys/Bio north way/29630569 (503,135) 48 m and Sargent west+north way/29579939 (430,12; 455,0): brick only: BLANK
- 860-872 rear wing way/212272917 (-536,-32): 82 m of ribbed metal, one door, three dark lamps: DULL
- Rich / Sleeper halls way/29680668, 813732836 podium toward Babcock (-1091,-389; -1081,-319): pink ribs to the ground without openings, doors or lamps: BLANK
- HoJo way/316156067 deck (723,47): open parking, no lamps, no cars, no wheel stops: DULL. Glass bands one blue.
- stuvi_dock way/1284919694 (-865,-381): roller doors, no lamps/bollards/numbers: DULL (wait: Student Village team)
- Langsam Garage way/1026274040: black slots, no lamps, no pipes, no cars: DULL
- CDS way/277434241 Granby side: good above, ground lobby empty.
- Case Center way/29904697: fine from Babcock St, its rear (four walls 14-27 m) blank.
## Sheet E (E.jpg), 610 Comm Ave to Kenmore, Bay State
- Kenmore Tower way/29613388 (709,129): 50 m of plain brick with narrow slits at the pavement, entrance unreadable: BAD, very busy place
- way/29802508 (754,133) beside it: one black-framed shop sheet 31 m, dark blue fascia, no piers, no doors, no awning: BAD
- 580 way/29952155 (658,121): long black shop sheet, no door bays, no awnings, upper floors good: DULL
- HoJo lobby way/316156067 (717,76): beige sheet, black door, no canopy: BAD
- CILSE way/337489367 ground floor (493,91): same beige lobby, no doors: DULL
- 565 way/316156068 (790,58): low brick box, equal windows, no door, lamp or gutter: BAD
- Wheelock way/277435862 (543,44): black flat windows in plain brick, no sashes: glass + sash bars missing: BAD
- Morse way/337210330: ivy is angular dark blocks; arched door a black slab: DULL
- Leventhal way/822625894 (292,-96): plain tan upper wall, red canopy good: DULL
- 645 Beacon/Raleigh corner way/485214630 (887,157): fair; needs door hood and fascia lamps
- Bay State rows, 29627896, Hillel 495570628: GOOD, leave.
## Sheet F (F.jpg), Bay State east, Cummington, Buick St
- Kilachand Hall way/29863053 (862,-29): ground-floor arches are painted, flat, with a stray strip of ceiling lamps over each: BAD at 5-15 m; upper windows ok
- The Towers way/242272535 (601,-4): plain tan wall, equal windows, no door seen, no base, no lamps: DULL
- 226 Bay State way/29680758: long side wall without a door, no string course: DULL
- Yawkey way/316156069: black panes, no lamps/door canopy: DULL
- LSE way/697017104 (476,174), 44 Cummington way/697017102, 48: flat blue/black panes; walls have few vents, lamps, doors: DULL. COM way/29787983 and 111 way/29680807: decent.
- 25 Buick way/29888004: beige lobby band as at CDS, black door: DULL (Student Village team near)
- Row houses on Bay State: GOOD.
## Sheet G (G.jpg), from the air (60-80 m; matters now that the owner flies)
- Big flat roofs are one plain sheet with 1-3 boxes: 808 rear block (r65269), 940 (way/1189678827), 888/872-row, 730-744 (468538536, 1235201680), CAS/GSU roofs, 1010, Warren podium, 111 Cummington, Buckminster way/286531247, 655 Beacon. No seams that read, no drains, curbs, ducts, hatches, walk pads, parapet flashing, gravel edge.
- Row house roofs way better, but no skylights, hatches or chimney pots seen from the river side.
- Warren towers' and COM/LSE roofs: ok.
## Night (N.jpg): shops glow well; COM, 111 Cummington, Kenmore Tower ground floor, row-house doors: no lamp at the door, front black.
## Triangle headroom, high preset, 13:00 (count.mjs): 963 Comm 406k / 62 calls; Kenmore W 434k / 61 (detail 35.5k); HoJo-Kenmore Tower 282k / 55; Cummington 295k / 50 (detail 37k); 808 319k / 57; FitRec north 200k / 44.
## WORK PACKAGES: rule for all: new pieces on mesh.detail (reads at 15-150 m) and mesh.close (under 50 m); mesh (main) only for canopies and awnings; kit materials only.
Each package = ONE new module tools/closeup/fronts_<x>.py with PLAIN, BUILDINGS and finish(); the building's own file is touched only where a finish() cannot do it.
P0 fronts_kit.py (first, half a day, one builder): entrance() = door_bank/vestibule + canopy + downlights/glow + threshold; bare_wall() = service door, louvre, pack lamps, pipe, meters, coping; lobby_front() = door bays, pull bars, column caps.
P1 west (x < -690); P2 centre (-560..170); P3 mall and mid-avenue (170..620); P4 Kenmore and Bay State east (x > 560); P5 roofs.
Only one person re-bakes: buildings -> collision -> streets; builders check with check_closeup.py --area.
