# Shop signs: what the table in tools/closeup/signs_table.py rests on (26 December 2026)

World metres, x east, z south. The code is `tools/closeup/signs.py` (letters, sign bodies, placing) and
`tools/closeup/signs_table.py` (one row per sign). Where the two differ from the list below, the code was fitted to the
modelled front: a blank board that hangs there gives its place, height and size, and a sign keeps clear of doors and lamps.
The owner's rule (26 December 2026): kind, proportions, place, main colours and light of the real sign, but a word of the
trade or an invented name; no real name, logo, mascot, slogan or traced letters; nothing of the university.

Sources: [OSM] OpenStreetMap, date = last edit of the shop's point. [CITY] City of Boston street sign inventory photos, month =
upload, for looking only. [BU24], [BU26], [KEN] the university's public shop guides of 2024, September 2026 and October 2026.
[W6] `refs/survey/realism/warren.md` section 6. No night photo was found: every night look is INFERRED.

## How to read it
- x, z = middle of the sign on the outline wall of the map footprint, world metres, z south; "faces" = outward normal (nx, nz). Models that stand back from their outline (1035, 1055, 1065, hotel middle) need the modelled wall: keep x, move along the normal.
- Along the wall: from OpenStreetMap points, good to 2-4 m, then moved so that the sign fits its wall. Snap to the nearest shop bay and keep clear of doors, windows and neighbours.
- W, H, y (middle above the pavement) and letter heights are ESTIMATES. Where a front already has a fascia, use ITS height and only our width share, colours and words: 708-714 boards y 4.0-4.42 and .94-1.36; 736/738 y 3.02-3.8; Warren fascia 3.05-4.0, plate 3.41-3.88, 5.2 m wide.
- Letter height assumes one line and letters 0.8 h apart.
- Colours by eye. sure A = sign seen in a photo of the date given. B = trade and place from a dated source, but the sign itself NOT seen: colours are general knowledge of the trade or chain, or a quiet guess. C = tenant, place or both weak: safest is the plain trade word in quiet colours.
- Characters needed: A-Z, 0-9 (for the numbers), &. Three faces suffice: sans, slab (PIZ16, BARB12, ALE), joined script-like (PLAS30).
- Window words that are safe anywhere: OPEN, PULL, PUSH, TAKE OUT, ATM, MENU, HOURS. A menu box 0.45 x 0.6 at y 1.5 beside restaurant doors is an ESTIMATE except the posters at GAME (seen).
- Street numbers over the doors: "no." column, white or bronze, 0.15-0.2 high. Seen numbers: 1030, 880, 534, 540 (A to C doors), 660.

## Conflicts with the standing rules, for the lead
- The big roof letters of One Kenmore Square are NOT in the table. The CITGO sign is built on its own since 27 December 2026 (owner's exception): `refs/survey/roof-sign.md`.
- University fronts get nothing or a neutral word (SHIRT, STAGE, BUIM). Student health, IT help, theatre, museum, dining halls, FitRec, arena: no sign proposed.

## Closed or changed
- 722 pub closed Jan 2026, board blank. 528 brasserie closed 31 Aug 2025, next restaurant announced for 2027; the red board was up in Oct 2025. 1018-1020 changed hands since the 2023 photo. 1022-1032: five tenants first mapped 11 Dec 2026. 636 Beacon: one room changed from Korean to Indian. 1 Brighton: most food stalls mapped vacant in June 2026. 540 middle unit mapped closed July 2026, its lettering still up Nov 2026. 1024 and 173 Amory: empty.

## NOT RESOLVED
1. Signs of every B row as they look today; most of the south side 1090-1104 and 1018-1032 was not seen.
2. One Kenmore Square: which front the wine shop and the pilates studio have, and whether the studio opened. A taqueria is given at 533 Commonwealth (KEN, Oct 2026); its front could not be placed, so it has no row.
3. Hotel wing: where shops 514, 520, 500A and 498 stand among the arches.
4. Pharmacy at 900: way/1189678825 (map 2026-07) or way/1189678822 (map 2025-08). Built entry: the first.
5. 1035 ground floor; 1079-1089 other tenants: blank dark bands. Warren's finished shopfronts (real ones do not exist yet).
6. 1027-1033 door order; 1029 pasta bar against a second Thai room in the map.
7. 996: whether its tall sign stands. 850: price board. 115 Cummington Mall: which door.
8. Night looks: only inferred, no night photo of any shop was found.
9. Shops past the map's end (x < -1469: 2-16 Brighton Avenue, 1101-1119 Commonwealth) and Lansdowne Street are not in the table.
10. This row list does not claim to be complete: a shop missing from both the map and the photos would be missing here.

### N side, west to east

| key | building | no. | x | z | faces | form | W x H, y | board / ink / accent | TEXT (letter h) | extras | night | sure | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| MKT | way/29931141 | 1 | -1468.7 | -262.1 | -0.16,0.99 | awning long, curved valance, whole front | 20 x 0.9, 3.6 | #1C8C84 / #BFE3DC / - | FOOD HALL (0.54) | roof board on posts, see notes: MARKET, green #1E7A3C on white | off awning, warm glass | A | CITY 2023-10, 2025-08; OSM 2026-06 many stalls vacant |
| SHIP | relation/65401 | 1089 | -1410.0 | -261.4 | 0.19,0.98 | band, letters flat | 12 x 0.95, 4 | #1B1A1C / #EADFC4 / - | SHIP & PRINT (0.57) | window posters pale blue #3F9BD8 | lit letters, white | A | CITY 2025-08; OSM 2025-11 |
| ARCH | relation/65401 | 1079 | -1386.3 | -264.0 | -0.15,0.99 | dark round-topped canopy to the door | 3 x 1.6, 3.6 | #17171A / #E8E4DA / - | 1079 (0.22) | residents' door, number only | lamp under it | B | CITY 2023-10 (before the recladding) |
| SUPER | way/29680682 | 1065 | -1302.4 | -251.3 | -0.16,0.99 | letters standing on the stone, no board | 6 x 1.3, 6.7 | stone / #1F6FC0 / #4DB04A | MARKET (0.78) | small green word SUPER above it, a green leaf-like stroke; fruit-coloured film panels in the glass head | letters glow blue-white | A | CITY 2025-08; OSM 2026-12-23 |
| PHARM | way/29680682 | - | -1295.8 | -250.2 | -0.16,0.99 | letters standing on the stone | 4 x 0.8, 6.9 | stone / #D8412F / #FFFFFF edge | PHARMACY (0.48) | right of SUPER, second bay from E | red glow | A | same; which bay by eye |
| SUPER2 | way/29680682 | - | -1308.5 | -252.3 | -0.16,0.99 | small box over the street door | 2.2 x 0.6, 3.2 | #1F5FAE / #FFFFFF / - | ENTRANCE (0.3) | - | lit | B | CITY 2025-08 (its place by eye) |
| COF65 | way/29680682 | - | -1334.4 | -261.0 | -0.16,0.99 | round board on the wall + letters | 3.5 x 0.6, 5 | #1E6B4A / #FFFFFF / - | COFFEE (0.36) | letters stood on the W part in 2023; OSM node since 2024 | lit | B | CITY 2023-10; OSM 2024-05 |
| CLIN | way/29927955 | 1055 | -1266.9 | -246.0 | -0.16,0.99 | 3 tall banners on the wall, 0.8 x 3.2 each, 1.3 apart | 0.8 x 3.2, 5.6 | #3A3F9E / #FFFFFF / - | CARE CENTER (0.25) | vertical, same on each | off | A | CITY 2023-10; OSM 2026-10 |
| CAF47 | way/29680690 | 1047 | -1248.2 | -243.1 | -0.16,0.99 | letters on a rail over the glass | 5 x 0.55, 3.9 | grey wall / #EAF1F6 / #2C63B0 | BLUE CAFFE (0.33) | 2 blue parasols on the terrace W of the house, x -1256 | halo white | A | CITY 2025-08; OSM 2026-07 |
| DOLL | way/109337434 | 1041 | -1217.0 | -238.5 | -0.16,0.99 | long fabric-like fascia | 14 x 1.3, 4.4 | #ECEFEA / #1F8A54 / #1F8A54 stripe under | BARGAIN STORE (0.78) | OPEN in the glass | lit from inside | B | CITY 2023-10 (white with green stripe; maybe older tenant); OSM 2026-07 |
| THAI | way/29588471 | 1033 | -1179.8 | -232.3 | -0.16,0.99 | awning + carved board above it | 6.5 x 0.7, 3.3 | #1F4A3A / #F1ECDD / board #6B3F2A | THAI KITCHEN (0.42) | carved board text THAI CUISINE, cream | 3 white goosenecks | A | CITY 2023-10; OSM 2026-07; BU26 |
| GAME | way/29588471 | 1031 | -1174.0 | -231.4 | -0.16,0.99 | band in two panels | 6 x 1.3, 4.3 | #9A4236 / #F3EDE2 / - | PC GAMES (0.78) | 3 white goosenecks; menu posters in the glass 1.0 x 1.4 | goosenecks | A | CITY 2023-10 (blank then); OSM 2024-10 |
| PASTA | way/29588471 | 1029 | -1165.3 | -230.0 | -0.16,0.99 | band | 5 x 0.6, 4 | #3B3A3E / #F6F2E8 / #C8402F | PASTA BAR (0.36) | - | lit | B | BU24; OSM still shows a second Thai room |
| HAIR29 | way/29588471 | 1027 | -1158.2 | -228.9 | -0.16,0.99 | band | 4 x 0.55, 4 | #F2F0EA / #4A2E57 / - | HAIR SALON (0.33) | - | off | C | OSM 2021-12 |
| SCH01 | way/29637604 | 1001 | -1105.7 | -220.5 | -0.15,0.99 | plain plate by the door | 1.4 x 0.5, 2.2 | #2B3A55 / #FFFFFF / - | SCHOOL (0.26) | number 1001 over the door | off | B | OSM 2025-11 |
| KBBQ | way/408045354 | 975 | -1003.5 | -202.8 | -0.18,0.98 | letters on a dark fascia | 8 x 0.7, 4 | #2E2F32 / #F4F2EC / #D2352B dot | KOREAN GRILL (0.42) | grid-paned black doors, black wall lamps | white letters lit | A | CITY 2025-09; OSM 2025-08 |
| JUDO | way/408045354 | 971 | -996.1 | -201.5 | -0.18,0.98 | round plate in the glass 0.9 across + letters over the door | 3 x 0.45, 3.3 | #2E2F32 / #FFFFFF / #C5202B | MARTIAL ARTS (0.27) | red ring triangle is a mark: use a plain red disc; red A-board on the pavement | off | A | CITY 2025-09 |
| ROCK | way/408045310 | 967 | -985.4 | -199.7 | -0.16,0.99 | marquee box, letters in rows, green-white striped edge | 5 x 1.5, 4.2 | #17181A / #F6F6F0 / #1F8A5B | LIVE MUSIC (0.55) | second row TONIGHT 8 PM; black front | box white, green tube | A | CITY 2024-07; OSM 2025-08 |
| THRIFT | way/408045310 | 965 | -971.4 | -197.4 | -0.16,0.99 | band | 9 x 0.8, 4 | #1F5CA8 / #FFFFFF / - | THRIFT STORE (0.48) | DONATIONS on the door | lit | B | OSM 2025-11 |
| HALAL | way/408045393 | 961 | -955.6 | -194.9 | -0.15,0.99 | band | 6 x 0.7, 3.9 | #1C1C1E / #F3C545 / #C4342B | HALAL GRILL (0.42) | OPEN | lit | B | OSM 2025-08 |
| SMOKE57 | way/29630322 | 957 | -944.5 | -193.1 | -0.16,0.99 | box | 4 x 0.7, 3.9 | #202124 / #E9E9EE / #5B3FA8 | SMOKE SHOP (0.42) | tube outline in the glass | purple tube | B | OSM 2025-08 |
| TACO57 | way/29630322 | 957 | -938.4 | -192.1 | -0.16,0.99 | band | 5 x 0.7, 3.9 | #1D1B1A / #F4EBD3 / #D94A2B | TAQUERIA (0.42) | OPEN LATE | lit | B | OSM 2025-11; BU26 (open to 3 am) |
| VINT | way/29630322 | 957 | -941.3 | -192.6 | -0.16,0.99 | stack of small panels on one pole by the stair door | 1 x 2.2, 3.6 | #EDE8DC / #2A2320 / #C0382B | VINTAGE (0.16) | on the top panel; VINYL on the next; other panels blank | off | A | CITY 2023-10; BU24 |
| CHIX | way/408045401 | 949 | -919.5 | -189.1 | -0.16,0.99 | painted square on the white brick wall | 2.6 x 2.2, 3.6 | #B8322A / #FFFFFF / - | CHICKEN TENDERS (0.36) | in 2 lines, slanted; black sloping roof above | 2 floodlights | A | CITY 2023-10; OSM 2025-08; BU26 |
| STAGE49 | way/408045401 | 949 | -926.1 | -190.2 | -0.16,0.99 | small board over the door | 2.4 x 0.6, 3.3 | #8E2F2A / #F2EBDD / - | PLAYHOUSE (0.29) | - | one lamp | B | OSM 2025-08 |
| RAMEN23 | relation/9686032 | 627 | 483.1 | 34.8 | -0.15,0.99 | band | 5.5 x 0.7, 3.7 | #2F8A4C / #FFFFFF / - | NOODLES (0.42) | - | lit | B | BU24 "green sign" |
| HAIR23 | relation/9686030 | 623 | 497.5 | 37.0 | -0.15,0.99 | hung board by the steps | 1 x 0.9, 2.9 | #1F1F22 / #F4F2EC / - | HAIR (0.27) | - | off | A | CITY 2025-10 (black square board, white letters); OSM 2025-06 |

### S side, west to east

| key | building | no. | x | z | faces | form | W x H, y | board / ink / accent | TEXT (letter h) | extras | night | sure | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TECH | way/29629463 | 1106 | -1412.4 | -186.3 | -0.72,-0.69 | sloped awning over 2 bays + round board on the wall above it 1.5 across | 7 x 1.2, 3.6 | #6E1F33 / #FFFFFF / round #F2F0EA | LANGUAGE SCHOOL (0.51) | window film panels dark red | off | A | CITY 2026-11; OSM 2025-11 |
| ESTA | way/29629463 | 1106 | -1407.0 | -192.0 | -0.72,-0.69 | letters on the white wall | 3.5 x 0.6, 4.3 | white wall / #D9482B / - | HOMES (0.36) | - | off | A | CITY 2026-11 (red-orange letters); tenant C |
| SALON04 | way/29788111 | 1104 | -1400.3 | -198.5 | -0.67,-0.74 | awning striped | 4 x 0.6, 3.2 | #B5342C / #FFFFFF / #1E7A4A | HAIR SALON (0.36) | stripes red, white, green (2023) | off | B | CITY 2023-10; OSM 2025-12 |
| REAL02 | way/29788111 | 1102 | -1396.8 | -201.4 | -0.60,-0.80 | band | 3.8 x 0.6, 3.9 | #1F3557 / #FFFFFF / - | APARTMENTS (0.36) | - | off | B | OSM 2022 |
| CLEAN | way/29788111 | 1100 | -1389.0 | -205.9 | -0.44,-0.90 | awning | 4 x 0.6, 3.2 | #1F7A4C / #FFFFFF / - | DRY CLEANING (0.36) | - | off | B | OSM 2023 |
| CRAB | way/29788111 | 1098 | -1384.5 | -207.9 | -0.36,-0.93 | band | 3.8 x 0.7, 3.9 | #1C2A44 / #F2C14A / #D2412F | SEAFOOD BOIL (0.35) | OPEN | lit | C | OSM 2022 |
| WRAP | way/29788111 | 1096 | -1380.2 | -209.4 | -0.30,-0.95 | band | 4 x 0.7, 3.9 | #3B7A3A / #FFF7DF / #E9A23B | VEGGIE WRAPS (0.37) | - | lit | C | OSM 2024-10 |
| SPA | way/29788111 | 1094 | -1372.1 | -210.9 | -0.12,-0.99 | box | 3 x 0.5, 3.8 | #F2ECDD / #8C2F3C / - | SPA (0.3) | - | lit | C | OSM 2022 |
| VCAF | way/29788111 | 1092 | -1366.9 | -211.4 | -0.04,-1.00 | band | 4.6 x 0.7, 3.9 | #F3EBDD / #2F4A3A / #C98A3D | VIETNAMESE CAFE (0.34) | - | lit | B | OSM 2026-12; whatnow.com |
| CONV90 | way/29788111 | 1090 | -1362.1 | -211.4 | 0.03,-1.00 | band | 3 x 0.7, 3.9 | #B63A2E / #FFFFFF / - | MARKET (0.42) | OPEN | lit | B | OSM 2024-10 |
| RE80 | way/408045296 | 1080 | -1321.4 | -204.4 | 0.14,-0.99 | low board over a half-basement door | 3 x 0.6, 2.7 | #1E2A4C / #E8E6EC / green door frame #3B8F3A | REAL ESTATE (0.3) | - | off | A | CITY 2023-10; two agents in OSM |
| RE66 | way/1051737242 | 1066 | -1300.4 | -200.1 | 0.14,-0.99 | small plate | 1.6 x 0.4, 2.4 | #1E2A4C / #FFFFFF / - | RENTALS (0.24) | - | off | C | OSM 2025-03 |
| BIKE | way/29680723 | 1048 | -1246.2 | -192.2 | 0.16,-0.99 | letters on the brick over the glass | 7 x 0.7, 4.1 | brick / #F2F2EE / #C6322B | BICYCLES (0.42) | bikes in the window | lit white | B | OSM 2026-10 |
| SEAF32 | way/1119478975 | 1032 | -1208.4 | -184.4 | 0.14,-0.99 | band | 6 x 0.8, 3.9 | #A3262A / #F5D879 / - | SEAFOOD HOUSE (0.48) | - | lit | B | OSM 2026-12 (new) |
| PLAS30 | way/1119478976 | 1030 | -1200.1 | -184.3 | 0.14,-0.99 | white fascia whole width, thin joined letters | 6.8 x 1.1, 4 | #F2F1EE / #1B1B1D / - | SUSHI BAR (0.66) | script-like face; number 1030 over the W door; dark glass, no lit window signs | dim | A | CITY 2025-12; OSM 2025-03 |
| BLANK28 | way/1119478977 | 1024 | -1193.4 | -183.3 | 0.15,-0.99 | blank | 4.6 x 0.6, 3.8 | #3A3A3D / - / - | blank  | vacant | off | B | OSM 2026-12 |
| KIMB | way/1119478977 | 1026 | -1187.9 | -182.5 | 0.15,-0.99 | band | 4.6 x 0.6, 3.8 | #F4F0E4 / #26352B / #E06A2C | KIMBAP (0.36) | - | lit | B | OSM 2026-12 (new) |
| BOBA26 | way/1119478977 | 1026 | -1182.8 | -181.7 | 0.15,-0.99 | band + round blade 0.8 | 4.6 x 0.6, 3.8 | #2C5A46 / #FFFFFF / - | BUBBLE TEA (0.36) | round green-white blade at the W party wall, a square white one under it | lit | B | OSM 2026-12; CITY 2025-12 (blades) |
| CHIX22 | way/1119478978 | 1022 | -1177.0 | -180.8 | 0.16,-0.99 | band + round red blade 0.8 | 3.8 x 0.8, 3.7 | #D9531E / #FFFFFF / #8E1F1B | SOUTHERN CHICKEN (0.26) | - | lit | B | OSM 2026-12; CITY 2023-10 (red round blade) |
| CHIX24 | way/1119478978 | 1024 | -1172.2 | -180.1 | 0.16,-0.99 | band | 4 x 0.7, 3.7 | #1D1B1B / #F2562E / - | FIERY CHICKEN (0.4) | - | red-orange letters | B | OSM 2026-12 (new) |
| PHO | way/1119478978 | 1022 | -1167.2 | -179.3 | 0.16,-0.99 | band | 5 x 0.7, 3.7 | #C2342B / #F6D24A / - | PHO (0.42) | second line NOODLES & SANDWICHES small | lit | B | OSM 2026-12; BU26 |
| SUB20 | way/1119478979 | 1020 | -1161.8 | -172.5 | 0.15,-0.99 | band | 4.4 x 0.7, 3.8 | #1B1B1C / #FFFFFF / #C8202A | FAST SUBS (0.42) | was a red awning coffee shop in 2023 | lit | B | OSM 2026-12 |
| DON18 | way/1119478979 | 1018 | -1157.3 | -171.8 | 0.15,-0.99 | band | 4.6 x 0.7, 3.8 | #F5F2EC / #F07A22 / #D83A84 | DONUTS (0.42) | second word COFFEE in pink | lit | B | OSM 2026-12 |
| PIZ16 | way/1119478979 | 1016 | -1150.3 | -170.8 | 0.15,-0.99 | dark band, wraps the corner | 5 x 0.7, 3.9 | #2B2320 / #E9DDB8 / - | PIZZERIA (0.42) | slab letters; SUBS PASTA on the return; OPEN | gold letters lit | A | CITY 2026-10; BU26 |
| CAR96 | way/29580235 | 996 | -1078.8 | -152.8 | 0.13,-0.99 | box on the gable | 3 x 0.7, 3 | #1E8A52 / #FFFFFF / #1B1B1B | CAR RENTAL (0.33) | - | lit | B | OSM 2026-07 |
| TYRE72 | way/29904687 | 972 | -1028.8 | -142.6 | 0.16,-0.99 | letters on a pale band over the doors | 16 x 1, 5.3 | #F1EFEA / #C8242B / - | TIRES & AUTO CARE (0.6) | SERVICE small over the doors | lit | B | OSM 2026-07 |
| TYRE50 | way/29827118 | 950 | -925.6 | -125.1 | 0.16,-0.99 | long black band over all doors | 26 x 1.3, 5.4 | #17181B / #F2C230 / #FFFFFF | TIRE CENTER (0.78) | white: AUTO SERVICE over the W doors | letters lit | A | CITY 2023-10; OSM 2026-07 |
| FITB | way/29823830 | 920 | -773.3 | -113.7 | 0.16,-0.99 | band | 5 x 0.6, 4 | #1F1F22 / #FFFFFF / #E0592A | GYM (0.36) | - | lit | B | OSM 2025-08 |
| BANK22 | way/29823830 | 922 | -794.2 | -117.0 | 0.16,-0.99 | letters on the wall | 4 x 0.5, 4 | stone / #1F5E8C / #6BAF45 | CREDIT UNION (0.3) | ATM plate by the door | lit | B | OSM 2025-08 |
| CANT | way/29823830 | 916 | -765.1 | -112.4 | 0.16,-0.99 | band + awning | 9 x 0.8, 4 | #7A2A1E / #F5B83A / #2C7F86 | SOL CANTINA (0.48) | red A-boards seen on the terrace | warm bulbs | B | OSM 2026-07; BU26 |
| SHIRT | way/29932285 | 910 | -743.6 | -107.4 | 0.14,-0.99 | plain dark band | 8 x 0.7, 4.2 | #2A2A2D / #F0EEE8 / - | BOOKS & SHIRTS (0.42) | the university's own shop: neutral words, no crimson, no crest | lit | B | OSM 2026-07 |
| DRUG | way/1189678825 | 900 | -716.6 | -105.2 | 0.16,-0.99 | letters on a pale band | 8 x 0.8, 4.2 | #F4F3F0 / #C81F2B / - | PHARMACY (0.48) | - | red letters | B | OSM 2026-07 (an older node at way/1189678822) |
| BLADE90 | way/1189678819 | 890 | -674.9 | -97.0 | 0.16,-0.99 | tall blade | 0.9 x 3.6, 6.2 | #1E1B1A / #E9A02C / - | STAGE (0.54) | vertical; the real one is the radio station's hall | amber letters | A | CITY 2023-10 |
| BOWL | way/1189678819 | 888 | -656.0 | -94.0 | 0.16,-0.99 | flat band under the arch | 8.5 x 0.65, 4.2 | #35575F / #F1EEE4 / - | GREEN BOWLS (0.39) | wide-spaced capitals; planters | warm lamps | A | CITY 2023-10; OSM 2026-10 |
| PIZ88 | way/1189678820 | 888 | -637.4 | -91.1 | 0.15,-0.99 | flat band under the arch + round glass sign 0.7 | 6.5 x 0.7, 4.2 | #263247 / #FFFFFF / #E8C98C | SLICE PIZZA (0.42) | SLICE cream slab, PIZZA white; round window sign cream ring text PIZZA | lit | A | CITY 2023-10; OSM 2026-10 |
| CLIMB | way/1189678818 | 880 | -603.6 | -84.6 | 0.16,-0.99 | small plate by the W door | 1.4 x 0.6, 2.6 | #232428 / #F08A24 / - | CLIMBING (0.19) | hall is at the back (z -6) | off | C | OSM 2025-06 |
| BANK80 | way/1189678818 | 880 | -599.5 | -83.9 | 0.16,-0.99 | dark band in the bay head | 5 x 0.7, 4.2 | #26282C / #FFFFFF / #2D6FC2 | BANK (0.42) | small plain blue square right of the word; 880 on the glass | lit white | A | CITY 2026-05; OSM 2026-10 |
| BURR | way/1189678818 | 878 | -590.3 | -82.4 | 0.16,-0.99 | plate with rounded ends on the glass head | 2.3 x 0.6, 4.2 | #6E2A20 / #FFFFFF / #A6432B rim | BURRITOS (0.32) | small line under it: RICE & BEANS | lit | A | CITY 2026-05, 2026-06; OSM 2026-10 |
| TACO72 | way/212272917 | 872 | -567.1 | -78.7 | 0.15,-0.99 | band | 6 x 0.8, 4 | #1C1A20 / #FFFFFF / #6A2C91 | TACO NIGHTS (0.48) | purple outline tube in the glass | purple glow | B | OSM 2026-10 |
| LOCK | way/212272917 | 874 | -557.7 | -77.3 | 0.15,-0.99 | small plate over the door | 2 x 0.45, 3.2 | #2B3A44 / #FFFFFF / #1F9BC4 | PARCEL PICKUP (0.17) | - | off | B | OSM 2026-10 |
| DEPT | way/212272917 | 860 | -542.3 | -74.9 | 0.15,-0.99 | letters over the entrance + square red blade 0.9 | 5 x 0.8, 6.6 | taupe wall / #C8102E / #FFFFFF | EVERYDAY GOODS (0.39) | blade red with a plain white shopping bag, no rings | red letters, blade lit | B | OSM 2026-10; arrowstreet.com 2016 |
| TEA71 | way/1189678830 | 171 | -519.7 | -17.4 | -0.99,-0.16 | awning | 5 x 0.6, 3.2 | #E8A9BE / #FFFFFF / - | BUBBLE TEA & ICES (0.32) | Amory Street side | lit | B | OSM 2025-12 |
| HAIR69 | way/1189678830 | 169 | -521.6 | -5.3 | -0.99,-0.16 | band | 4 x 0.5, 3.2 | #F1EFEA / #2A2A2E / - | HAIR (0.3) | barber pole NOT RESOLVED | off | B | OSM 2026-10 |
| VAC73 | way/1189678830 | 173 | -517.9 | -29.5 | -0.99,-0.16 | blank | 4.5 x 0.6, 3.2 | #4A4B4E / - / - | blank  | closed restaurant | off | B | OSM 2026-10 |
| FUEL | way/985664753 | 850 | -495.9 | -58.3 | 0.15,-0.99 | band at the west end of the fascia | 2.3 x 0.32, 3.05 | #1F55A5 / #FFFFFF / - | MINI MART (0.2) | canopy edge white with a blue band, FUEL in blue on a white field, all in one colour; pole with a FUEL board and a price board (`gas-station.md`; both in `tools/closeup/gas_station.py`) | lit | A | CITY 2023-10; OSM 2024-09; `gas-station.md` |
| TH38 | way/468538536 | 738 | 14.4 | 12.5 | 0.15,-0.99 | band + awning | 5.5 x 0.6, 3.42 | #2F4E7C / #F6F1E3 / #C9A24B | THAI NOODLES (0.36) | awning blue; OPEN | lit | B | OSM 2026-07; W6 |
| CO36 | way/468538536 | 736 | 23.5 | 13.8 | 0.15,-0.99 | band + awning | 9 x 0.6, 3.42 | #3A2F2A / #F3EADB / #C8A268 | COFFEE & BAGELS (0.36) | - | warm | B | OSM 2026-07; BU26 |
| BARB28 | way/1189253159 | 728A | 86.2 | 30.2 | 0.15,-0.99 | small board | 1.4 x 0.34, 1.67 | #A52B24 / #FFFFFF / - | BARBER (0.2) | striped pole there already | dim | B | W6 (2019); OSM 2026-07 |
| CHIN28 | way/1189253159 | 728 | 94.6 | 30.4 | 0.10,-0.99 | small board | 1.4 x 0.34, 1.67 | #A3262A / #F4D67A / - | CHINESE (0.2) | - | lit | B | OSM 2026-12-20 |
| PUB22 | way/1189253160 | 722 | 125.4 | 37.3 | 0.17,-0.99 | board over the door and garden board | 1.5 x 0.4, 1.88 | #1B1B1C / - / #A98C4E rim | blank  | closed Jan 2026, board blank black in 2026-11: keep both blank | off | A | CITY 2026-11; W6 |
| CREP | way/1189253162 | 714 | 149.7 | 41.1 | 0.17,-0.99 | white band round the bay (W = its middle face) | 2.6 x 0.42, 4.21 | #F1F1EE / #2B5C9A / #C4342B | CREPES (0.25) | red line under it | lit | A | CITY 2025-10 |
| FLOR | way/1189253162 | 714 | 149.7 | 41.1 | 0.17,-0.99 | low band | 2.6 x 0.42, 1.15 | #1D1D1F / #F2EEDF / - | FLOWERS (0.25) | - | dim | B | W6 |
| GRIL | way/1189253163 | 712 | 156.7 | 42.3 | 0.17,-0.99 | light box above the bay (the arm box takes the same) | 2.6 x 0.42, 4.21 | #F4F3EE / #1B1B1D / #2B7F8C head strip | PIZZA & GRILL (0.22) | small line SUBS SALADS PASTA; tube words OPEN red, PIZZA green in the panes | box white | A | CITY 2025-10 |
| BARB12 | way/1189253163 | 712 | 156.7 | 42.3 | 0.17,-0.99 | low band | 2.6 x 0.42, 1.15 | #17171A / #F3F2EE / - | HAIRCUTS (0.25) | slab capitals, wide-spaced | off | A | CITY 2025-10 |
| BROW | way/1189253164 | 710 | 163.8 | 43.5 | 0.14,-0.99 | awning | 2.6 x 0.45, 4.2 | #6B2F86 / #F3EAF6 / - | BROWS (0.27) | - | off | A | CITY 2025-10 |
| CONV10 | way/1189253164 | 710 | 163.8 | 43.5 | 0.14,-0.99 | low band | 2.6 x 0.42, 1.15 | #D9702A / #FFFFFF / - | SNACKS & MORE (0.22) | - | lit | B | W6 |
| COOK | way/1189253165 | 708 | 170.6 | 44.6 | 0.16,-0.99 | band | 2.6 x 0.42, 4.21 | #4A2C6B / #FFFFFF / - | LATE COOKIES (0.24) | colour NOT seen: purple is general knowledge; the game has ochre | lit | C | OSM 2024-01; W6 |
| NEWS | way/1189253165 | 708 | 170.6 | 44.6 | 0.16,-0.99 | low band | 2.6 x 0.42, 1.15 | #42464C / #EDEDEA / - | NEWSROOM (0.25) | - | off | C | W6 |
| W-DELI | relation/20512578 | 700 | 219.1 | 45.5 | 0.16,-0.99 | plate on the fascia | 5.2 x 0.47, 3.65 | #1E7A3E / #F6D03B / #FFFFFF | SUBS (0.28) | board green, was red/cream on purpose | lit | B | OSM 2025-06; W6 |
| W-STORE | relation/20512578 | 702 | 236.2 | 48.3 | 0.16,-0.99 | plate on the fascia | 5.2 x 0.47, 3.65 | #1F4E96 / #FFFFFF / #D8352C | CORNER STORE (0.28) | colours a guess | lit | C | W6 |
| W-ATM | relation/20512578 | - | 313.8 | 60.8 | 0.15,-0.99 | plate + hanging blade | 4 x 0.47, 3.65 | #F3F3F1 / #1F3C7A / #C8242E | ATM (0.28) | red-white-blue blade plain | lit | B | W6 |
| W-SUSHI | relation/20512578 | - | 344.1 | 65.6 | 0.16,-0.99 | plate on the fascia | 5.2 x 0.47, 3.65 | #1C1B1C / #FFFFFF / #C8302B | SUSHI BOWLS (0.28) | - | lit | B | OSM 2025-06; W6 |
| W-COF | relation/20512578 | 700 | 361.3 | 68.5 | 0.19,-0.98 | plate + round blade 0.8, plain disc | 5.2 x 0.47, 3.65 | #1D5A41 / #FFFFFF / - | COFFEE (0.28) | green disc with a plain paper cup: no figure, no ring of words, no stars | lit | B | OSM 2024-06; BU26 |
| BANK60 | way/29802508 | 560 | 750.6 | 132.6 | 0.18,-0.98 | letters on the dark blue fascia | 5 x 0.6, 4 | #1F2A44 / #FFFFFF / #1F8A4F | BANK (0.36) | green poster panels in the glass, no flower mark | lit | B | OSM 2026-10; CITY 2023-10 (green poster) |
| HOTP | way/29952155 | 580 | 656.4 | 120.8 | 0.17,-0.99 | band | 7 x 0.7, 4 | #7C1E22 / #F3D58A / - | HOT POT (0.42) | - | warm lit | B | BU24 |
| SANT | way/485214631 | 552 | 854.9 | 176.4 | -0.57,-0.82 | band | 5 x 0.7, 4 | #C81E1E / #FFFFFF / - | BANK (0.42) | - | lit | B | OSM 2026-07 |
| BANK40 | way/485214630 | 540 | 863.1 | 166.1 | -0.63,-0.78 | white band in a pale stone bay | 5 x 0.8, 4 | #F2F1EE / #1F2F66 / #C8242E short stripes | BANK & ATM (0.48) | - | lit | A | CITY 2023-10; OSM 2026-07 |
| VAC40 | way/485214630 | 540 | 873.3 | 160.9 | -0.40,-0.91 | black band | 5 x 0.7, 4 | #1E1F22 / #C9CCD0 / - | SWEATSHIRTS (0.42) | "hoodies" shop lettering still there 2026-11, map says closed: small grey words or blank | off | A | CITY 2026-11; OSM 2026-07 |
| BURG | way/485214630 | 540 | 886.1 | 156.9 | 0.04,-1.00 | red blade 0.7 x 0.8 + white band | 6 x 0.6, 3.9 | #C9211E / #F8C51C / #FFFFFF | BURGERS (0.36) | blade plain red with a burger of four flat layers; no arches | blade + band lit | A | CITY 2025-10; OSM 2026-07 |
| TICK | way/29806578 | 534 | 902.1 | 156.7 | -0.05,-1.00 | slanted black blade, rough ends, tilted 15 deg, both sides of the portal | 1.6 x 0.9, 3.7 | #141414 / #E2262B / #FFFFFF | TICKETS (0.25) | black posters 0.8 x 1.3 with red letters in the piers | red letters lit | A | CITY 2025-10; OSM 2026-07 |
| DOME34 | way/29806578 | 534 | 898.1 | 156.9 | -0.05,-1.00 | round dome canopy over the flats' door | 1.8 x 1, 3.4 | #2A2A2E / #F2F0EA / - | 534 (0.22) | letters 0.22 | lamp | A | CITY 2025-10 |
| CORN | way/29745294 | 532 | 910.0 | 156.3 | -0.03,-1.00 | band with 3 stripes | 6 x 0.7, 3.9 | #F5F3EC / #C8262B / #F07A22 + #1C7F4B | CORNER STORE (0.42) | stripes orange, green, red run the width; no numeral | lit all | B | OSM 2026-07; CITY 2025-10 (small boards) |
| DON30 | way/29745294 | 530 | 918.2 | 156.1 | -0.03,-1.00 | band | 6 x 0.7, 3.9 | #F5F2EC / #F07A22 / #D83A84 | DONUTS (0.42) | COFFEE in pink | lit | B | OSM 2026-07 |
| BRAS | way/29650741 | 528 | 936.0 | 155.4 | -0.04,-1.00 | long fascia over dark green joinery with gold lines | 22 x 0.75, 4 | #7E1F2A / #F3EEDF / #B08A3E gold line | BRASSERIE (0.45) | small gold words in the W panels: LUNCH DINNER BAR; closed Aug 2025, next tenant 2027 | off today; lamps dim | A | CITY 2025-10; boston.com 2025-09; bostonrestaurants 2026-05 |
| CAMR | way/29650741 | 514 | 961.0 | 154.4 | -0.04,-1.00 | band in the arch head | 4 x 0.5, 4 | #F2C61F / #1B1B1D / - | CAMERAS (0.3) | - | lit | C | OSM 2023-04 |
| SUSH | way/29650741 | 500A | 978.0 | 153.8 | -0.04,-1.00 | small dark plate + menu case | 2.4 x 0.45, 3.6 | #1C1D22 / #EDE6D3 / - | SUSHI BAR (0.27) | a black awning hangs near x 972 (2026-11) | lit | B | KEN; CITY 2026-11 |
| HOTL | way/29650741 | 500 | 1006.0 | 147.3 | -0.02,-1.00 | black round-topped canopy to the kerb | 3.6 x 0.35, 3.3 | #16161A / #E9DDB4 / - | HOTEL (0.21) | small letters on its rim; 500 under it; no hotel name on the stone band | warm lamps under it | A | Commons "Hotel Commonwealth 2025" |
| OYST | way/29650741 | 498 | 1018.0 | 147.1 | -0.02,-1.00 | letters on the stone | 3.4 x 0.45, 4.2 | stone / #1E2C3E / - | OYSTERS (0.27) | - | small spots | C | KEN 2026-10 |
| REC | way/29718583 | 486 | 1082.0 | 151.9 | -0.03,-1.00 | board | 4 x 0.7, 3.3 | #E9C63A / #1B1B1D / #B5302A | RECORDS (0.42) | dark red A-board before it (2023); posters in the glass | dim | B | KEN; OSM 2024-08 |
| INDI | way/825276180 | 484 | 1090.5 | 151.7 | -0.01,-1.00 | awning | 5 x 0.6, 3.2 | #7A2430 / #F2D48A / - | TANDOOR (0.36) | - | lit | B | KEN; OSM 2025-06 |
| PUB76 | way/825276176 | 476 | 1121.0 | 151.1 | -0.03,-1.00 | band | 6 x 0.7, 3.4 | #1B1C1E / #F1EEE4 / - | TAP ROOM (0.42) | - | goosenecks | B | KEN; OSM 2024-08 |
| SMOKE72 | way/825276179 | 472 | 1134.5 | 150.8 | -0.03,-1.00 | upper board | 4.5 x 0.7, 4.3 | #1D1D20 / #E9B949 / - | SMOKE SHOP (0.42) | above the cafe | lit | B | BU24 |
| CAFE72 | way/825276179 | 472 | 1137.0 | 150.7 | -0.03,-1.00 | lower board, half basement | 4 x 0.5, 2.4 | #23402F / #F3EBD6 / - | PIZZA CAFE (0.3) | OPEN LATE | lit | B | BU24 |
| YEM | way/825276169 | 468 | 1152.0 | 150.4 | -0.02,-1.00 | band | 5.5 x 0.7, 3.4 | #5A2A22 / #F0D79A / - | YEMENI KITCHEN (0.42) | - | lit | B | OSM 2025-11 |
| COMI | relation/11293728 | 464 | 1163.0 | 150.1 | -0.02,-1.00 | small board | 2.4 x 0.6, 2.9 | #F3D22F / #C6262B / #1F4FA0 | COMICS (0.36) | - | dim | B | KEN |
| BARB64 | relation/11293728 | 464 | 1168.0 | 150.0 | -0.02,-1.00 | plate | 1.6 x 0.4, 2.6 | #222226 / #EADFC2 / - | BARBER (0.24) | - | off | B | OSM 2023-08 |

### Beacon Street, Kenmore N side

| key | building | no. | x | z | faces | form | W x H, y | board / ink / accent | TEXT (letter h) | extras | night | sure | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| OK-W | way/1188211556 | 1 | 862.4 | 98.2 | -0.38,0.93 | small letters on the glass head | 2.6 x 0.35, 3.6 | glass / #F2F2F0 / - | WINE SHOP (0.21) | front NOT RESOLVED, so not drawn; no roof letters | lit | C | nerej.com 2025-11 |
| OK-E | way/1188211556 | 1 | 903.0 | 97.9 | -0.02,1.00 | small letters on the glass head | 2.6 x 0.35, 3.6 | glass / #F2F2F0 / - | PILATES (0.21) | front NOT RESOLVED, "expected summer 2026", so not drawn | lit | C | nerej.com 2026-04 |
| N660 | way/29559484 | 660 | 928.1 | 93.8 | 0.30,0.95 | number on the dark fascia | 1.2 x 0.35, 3.9 | #232428 / #E8E8E6 / - | 660 (0.21) | shop windows had blue/orange letting posters 2023: leave blank | halo | A | CITY 2023-10 |
| ALE | way/485216314 | 644 | 985.3 | 73.6 | 0.33,0.94 | band on black timber front | 9 x 0.6, 4 | #17171A / #C9A35A / - | ALE HOUSE (0.36) | slab gold letters 0.35 | goosenecks | A | CITY 2023-10; OSM 2026-08 |
| SUS36 | way/29716750 | 636 | 1008.4 | 63.8 | 0.33,0.94 | dark front, orange square blade 0.9 | 5 x 0.6, 3.8 | #1B1B1D / #FFFFFF / #E8622A | IZAKAYA (0.36) | the orange square plain | lit | B | CITY 2023-10; KEN |
| CUR36 | way/29716750 | 636 | 1012.2 | 62.5 | 0.33,0.94 | white wall panel | 2.2 x 1.6, 3.2 | #F2EFE8 / #1B1B1D / - | CURRY HOUSE (0.22) | Korean until 2024 or later, Indian in KEN 2026 | lit | B | KEN; OSM 2024-07 |
| CHK36 | way/29716750 | 636 | 1019.1 | 60.1 | 0.33,0.94 | round white board 1.1 + black awning | 4.5 x 0.6, 3.2 | #1C1C1E / #FFFFFF / #C8282B | KOREAN CHICKEN (0.35) | round board: a plain drumstick, no rooster | lit | A | CITY 2023-10; OSM 2026-08 |

### Brookline Avenue

| key | building | no. | x | z | faces | form | W x H, y | board / ink / accent | TEXT (letter h) | extras | night | sure | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SLICE | way/327674129 | 51 | 730.7 | 300.1 | 0.78,0.62 | round board on a bracket 1.5 across | 1.5 x 1.5, 5.2 | #C3202B / #FFFFFF / - | SLICES (0.27) | second line PIZZA small; dark blue fascia #26365C under it | lit | A | CITY 2026-11; OSM 2026-02 |
| BANK61 | way/29576125 | 61 | 713.1 | 323.4 | 0.78,0.62 | two sloped awnings | 5 x 0.8, 3.4 | #3A2F2C / #FFFFFF / #E08A2C | SAVINGS BANK (0.46) | - | lit | A | CITY 2023-10 (OSM point is at the back) |
| ICE | way/29576125 | 61 | 707.2 | 330.7 | 0.78,0.62 | cloud-edged board on the wall | 2.6 x 0.8, 3.9 | #3F9BD6 / #FFFFFF / #2F7F3A | ICE CREAM (0.32) | wavy edge, no cows | lit | A | CITY 2023-10; OSM 2025-03 |
| CAFB | way/29576125 | 61 | 704.6 | 334.0 | 0.78,0.62 | plate | 2.2 x 0.5, 3.6 | #2E2A28 / #F2EBDD / - | CAFE (0.3) | - | off | C | OSM 2020-07 |
| OYT | way/29576125 | 61 | 700.3 | 339.4 | 0.78,0.62 | dark front, small carved bracket board 0.8 | 7 x 0.7, 3.9 | #1E1D1F / #E8D9B0 / #B5342C | TACOS & OYSTERS (0.42) | - | tube, warm | B | CITY 2023-10; KEN |
| BALL62 | way/29553902 | 62 | 761.9 | 291.4 | -0.78,-0.62 | letters on a roof rail over a timber patio | 12 x 1.4, 6.5 | rail / #FFFFFF / #B5282B | BALLPARK BAR (0.84) | red board behind the letters; string lamps | lit letters | A | CITY 2026-04; OSM 2020 |
| TEAM80 | way/29744570 | 80 | 691.3 | 383.3 | -0.79,-0.61 | band | 6 x 0.7, 4 | #1F2A48 / #FFFFFF / #B5282B | CAPS & JERSEYS (0.42) | no team mark | lit | C | OSM 2020 |

### Buick Street

| key | building | no. | x | z | faces | form | W x H, y | board / ink / accent | TEXT (letter h) | extras | night | sure | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUIM | way/29927783 | 10 | -687.9 | -252.7 | -0.99,-0.16 | letters on the glass head | 2.2 x 0.34, 3.1 | glass / #F2F2F0 / - | MARKET CAFE (0.24) | belongs to the university: plain words only | lit | B | OSM 2026-10 |
| BUID | way/29927783 | 10 | -687.9 | -252.7 | -0.99,-0.16 | small window letters | 1.2 x 0.3, 2.45 | glass / #F07A22 / #D83A84 | DONUTS (0.21) | - | lit | B | OSM 2026-11; BU26 |

### Cummington Mall

| key | building | no. | x | z | faces | form | W x H, y | board / ink / accent | TEXT (letter h) | extras | night | sure | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| COPY | relation/20512578 | 115 | 205.0 | 55.2 | -0.99,-0.16 | plate by a door | 1.8 x 0.45, 2.7 | #3B2F6E / #FFFFFF / #F07A22 | COPY & PRINT (0.16) | side street; exact door NOT RESOLVED | off | C | OSM 2024-01 |
