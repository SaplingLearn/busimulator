> Survey notes for the building detail pass, area `kenmore`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

> 25 December 2026: the Buckminster and One Kenmore Square have been rebuilt since; `refs/survey/kenmore-buildings.md` is the newer note on both.

# Dossier: area "kenmore" (7 buildings, close-tier allowance 65,000 triangles)

Code read at commit 3bb485e. Nothing in the repository was edited.
Pictures: (a scratch file, not in the repository),b,c,d}/sheet.png` (day, 24 pictures), `n/sheet.png` (21:00, 6 pictures).
Confidence words: READ (a published text says it), LOOK (seen in a published photo; for looking only, never measured, never copied),
ESTIMATE (mine), NOT RESOLVED. **Every size below is an ESTIMATE unless it says otherwise.** Lines marked "geometry" were found by
running the generator's functions, not seen in a picture.

## 0. Read this first

1. `refs/survey/b5/OPEN-ITEMS.md` (h)11, (h)12 and (c)3 are stale: the Buckminster, 497 and the canopy are all built. But the Buckminster is built
   differently from its own source in five big ways (item 1), and 497 has no conical roof.
2. The Buckminster report (Boston Landmarks Commission study report, 2023) is the best source of the whole area. Text and 14 photos:
   https://www.boston.gov/sites/default/files/file/2023/07/288%20Hotel%20Buckminster%20Study%20Report%20FINAL%20amended_0.pdf
   (section 2.2 on pp. 4-5, features on p. 52, photos pp. 6-11). Called "BLC" below. A text copy is at
   (a scratch file, not in the repository).
3. The pale three-storey stone building with big black windows that you see on the corner across from the Buckminster is **`way/485214630`**
   (540-548 Commonwealth), NOT our `way/485214631` (552). Do not put its looks on 552.
4. No lettering anywhere: not on the Buckminster's canopy, walls or roof, not on Whoop's roof, not on the shops. Fascias and sign boards stay blank.

## 1. The buildings

| id | name, address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `way/286531247` | Hotel Buckminster, 645 Beacon Street, between Beacon and Brookline on the square | `landmark_kenmore_buckminster`, 6 storeys, top 23.7 | 1,997 mesh, 8,546 detail, 0 close | (a) a brick building with shopfronts where the real one stands on two storeys of grooved limestone; (b) both doors are half buried behind granite strips; (c) a church-like pointed arcade along Brookline Avenue; (d) sky through a slit under the cornice at the round corner; (e) bows with no belt, no cornice, and frames sticking out of their sides; (f) the back is a grid of plaster squares | 1 to 9, D1 to D9 |
| `relation/9712520` | Charles Rollins House, 497 Commonwealth Avenue, round corner facing the square | `landmark_kenmore_497`, B+4, top 15.6 | 771 mesh, 3,182 detail, 0 close | flat top where the published record says conical roofs; a plain black slab for a door; rod-like sills; a box for a cornice; no services | 12 |
| `way/308329579` | Kenmore busway canopy (on the centre island) | `landmark_kenmore_canopy`, 9 ribs | 2,254 mesh, 564 detail, 0 close | reads as a dull green shell: opaque glass with no pane joints, square bars for tubes, no props, no spider fittings, black at night, a fence running through its feet | 10, D10 to D12 |
| `way/1188211556` | One Kenmore Square (Whoop), 545 Commonwealth Avenue | `landmark_whoop`, 6 brick storeys + 2 glass, top 33.5 | 530 mesh, 8,142 detail, 0 close | small white two-over-two house windows with stone heads on a 2020s office block; no door; no canopy; shopfront bars 0.22 m thick | 11, D13, D14 |
| `way/485214631` | 552 Commonwealth Avenue (wedge between the square and Brookline Avenue) | shop, top 9.2 | 220 mesh, 356 detail | the ONLY door is on the back alley wall; the Brookline Avenue side is 19 m of blank brick | 13a, D15 |
| `way/29802508` | no address in OSM; very probably 560-574 Commonwealth Avenue (point of the wedge between Comm Ave and Beacon) | shop, top 10.4 | 600 mesh, 1,176 detail | the round nose that faces the square is blank brick; 60 m of black lattice transoms from another century; no door on Comm Ave | 13b, D16 |
| `way/485214628` | 655 and 665 Beacon Street | shop, top 9.3 | 220 mesh, 328 detail | a 31 m blank brick side in full view from Beacon Street; a second shopfront on the back wall that faces nothing | 13c, D17 |

Area now: 6,592 mesh, 22,294 detail, 0 close. Detail after this work: about 7,000. Mesh may grow by about 1,000.

### Frame to work in
Local metres, x east, y north, origin as in `src/frame.js`; glTF is (x, up, -y). A Wall's outside is on the right of a -> b.
- **Buckminster storeys** `BUCK_YS`: basement -0.2 to 1.5, first 1.5 to 5.3, second 5.3 to 8.9, third 8.9 to 12.7, fourth 12.7 to 15.8, fifth 15.8 to 18.9,
  sixth 18.9 to 22.0, frieze to 22.55, corona to 23.0, top 23.7. Called S1 to S6 below. Keep these heights.
- **Buckminster, Beacon Street front**: from the corner end (823.6, -156.0) to (774.4, -174.3), 52.5 m, outward normal (-0.35, 0.94). Four return bays of 3.6 m
  (s 0 to 14.4), then bays 1 to 9 of 4.23 m; centre of bay k at s = 14.4 + 4.23 (k - 0.5). Bay 1 is nearest the square, bay 9 at the back lot. Bays 1 and 9 are the
  pavilions, bay 5 the entrance. Mapped footway: 1.2 to 3.6 m out from the wall; kerb about 7.7 m out.
- **Round corner**: 13 short edges, 21.75 m, 5 bays of 4.35 m; the entrance is the middle bay.
- **Brookline Avenue front**: from the south end (801.2, -210.8) to (833.9, -168.4), 53.6 m, normal (0.79, -0.61). Bays 1 to 9 of 4.36 m counted from the SOUTH end
  (bows in 1, 4, 6, 9; the old entrance in 5), then four return bays of 3.6 m to the corner. Mapped footway: 0.5 to 3.1 m out.
- **Buckminster back**: e0 (774.4,-174.3) to (779.2,-186.8), 13.4 m, flush with Beacon Street's end; e2 (782.8,-185.3) to (790.8,-208.6), 24.7 m, set back; e3 10.6 m, south end.
- **497**: Beacon side (1057.5,-70.5) to (1041.6,-76.3), 16.9 m, 7 bays; round corner radius about 2.1 round (1042.6,-78.2), 3 bays; Comm Ave side (1042.8,-80.4) to (1057.7,-80.0),
  14.9 m, 6 bays, door in the bay by the party wall. Footway on the Beacon side runs from the wall itself: nothing proud there. Storeys -0.2 / 1.4 / 5.0 / 8.2 / 11.4 / 14.6, top 15.6.
- **Canopy**: ribs i = 0 to 8 at 1.4 + 4.88 i m from (948.9,-127.8) toward (990.7,-127.3); feet 0.5 to 0.6 m north of that line; they lean north over the busway. Span 6.0 to 9.8, rise 5.4 to 8.4.
  Busway kerb about 3.4 m (west) to 4.3 m (east) north of the feet; a mapped footway starts about 3.2 m north of the feet.
- **Whoop**: Deerfield Street side (849.9,-73.2) to (856.6,-92.4), 20.3 m; curved corner 3.6 + 3.3 + 6.7 m; Comm Ave in three steps 13.6, 13.5, 16.3 m with 2 m returns; east side
  (911.3,-98.1) to (896.6,-61.3), 39.7 m (service lane); north side 47.7 m (no path near it). Brick 0 to 26.0, glass 26.0 to 33.5 set back 2.5.
- **552**: e1 (860.5,-172.5) to (847.6,-181.4), 15.7 m = the real front (footway 2 to 5 m out); e2 to (860.5,-195.8), 19.3 m, faces the Brookline Avenue / service road end;
  e3 to (871.6,-187.9), 13.6 m, alley; e0 party wall.
- **29802508**: Comm Ave (770.0,-136.1) to (738.9,-130.6), 31.5 m; Beacon Street (741.0,-154.2) to (768.3,-144.1), 29.1 m; nose, 16 facets, 7.2 m, facing east to the square; west end 24.5 m on a service lane.
- **655/665**: Beacon front e0, 20.1 m, normal (-0.35, 0.94); e1 party wall; back e2 (744.7,-218.1) to (763.5,-211.1); east side e3 (763.5,-211.1) to (752.7,-182.3), 30.7 m, facing the open lot beside the Buckminster.
- Tools (write nothing in the repo): camera helper `node (a scratch file, not in the repository) name:east:north:lookEast:lookNorth:eye:pitch[:hour]` prints a target for
  `tools/shoot.cjs`; `python3 .../tmp-an-kenmore/count.py` counts triangles per function; `python3 .../tmp-an-kenmore/edges.py` lists what stands on each shop wall. Pass real streets to `Ctx`, or the shops pick the wrong front.

### What was learned (new, not in refs/survey)
**Buckminster, READ in BLC** unless marked:
1. Beacon Street and the round corner share "a rusticated two-story base executed in limestone", on a granite foundation, with a stone belt course at the SIXTH storey. Both stop at the corner: they "do not continue down the Brookline Avenue elevation".
2. A row of arched window openings on the second storey takes in the oversized transom over the Beacon entrance; above the transom a cornice on consoles frames foliated relief; iron grille in the transom "with brass accents".
3. First storey: stone balustrades. Third: tall three-part sash, classical pediments on panelled pilasters. Fourth and fifth: plain flat lintels. Sixth: nearly square windows with architrave surrounds. Everywhere else one-over-one white aluminium sash in wood surrounds.
4. Entablature: beaded consoles framing panelled metopes, fleur-de-lis in low relief on the cornice above, cresting on top. On the round corner it is metal and lost its cresting in 1938; the rest keeps it.
5. Brookline Avenue: Roman brick; a two-storey grooved base, also of Roman brick, painted since 1969, with a stone belt at its top; five-storey stacks of bow windows in bays 1, 4, 6, 9; in bay 5 the old rear entrance with a brick surround,
   an oversized arched transom, a cartouche and an inset standing-seam metal canopy; pedimented stone surrounds only above that entrance; all other windows plain flat lintels and sills. At the south end the 1930s studio entrance: narrow chevron border two storeys tall, a band of horizontal grooves, recessed brick panels.
6. Kenmore entrance: pilasters, paired columns, suspended awning, transom, steel-and-glass doors. Beacon canopy: late 20th century, over the sidewalk ON POSTS.
7. Back wall: unfinished brick, cement panels like stucco on the FIRST TWO storeys only.
8. LOOK (BLC photos): the return bays on Brookline carry the painted base, not stone. Second-storey arched windows on Beacon are large in bays 1, 4, 6, 9 and small in 2, 3, 7, 8. S2 windows on the round corner are small arched ones; S1 windows there are tall narrow punched openings, and only the middle bay is glazed:
   a dark two-storey-high surround with a flat top, a segmental transom with a white grid, glass doors under it. There are no shopfronts on the stone base.
9. LOOK: bows are smooth curves with TWO one-over-one windows a storey (not three), curved flat stone lintels and thin sills; the belt, the painted base from S2 up, the whole console cornice and the cresting run round every bow.
10. LOOK: the cresting is a row of small leaf-like knobs about one a console, with a taller finial at each pavilion edge; it runs along Beacon bays 1 to 9 and Brookline bays 1 to 9, and stops where the 1902 part (the return bays and the corner) begins.
11. LOOK: Beacon canopy: black metal frame on four open lattice posts, a deep fascia of pale panels behind a small square black grid, spot lamps in the ceiling. Beside the entrance: granite steps climbing inside a deep coffered arch with a rail each side; paired basement windows a bay with BELLIED black bars; a red
    multi-outlet fire connection on the granite; black dome awnings on some first-storey windows; one later door cut at grade in bay 7.
12. LOOK: back wall painted buff above, darker tan panels below; e0 blank; e2 with about five columns of small windows, some with black louvred panels; a tall square exhaust duct climbs the south corner; brick chimney at the Beacon end; aerials on the roof.
**Canopy**: "nine stainless trusses formed into elliptical half arches", structural glass, glass purlins 16 ft long, about 26 x 130 ft (READ, sgh.com/project/mbta-kenmore-square-bus-station-canopy). LOOK (one published photo, case study p. 5, media.voog.com "Case Study_Kenmore Square.pdf"):
   ribs are ROUND tubes, one heavy outer tube with two lighter tubes under it that end one after the other short of the tip; each rib is propped by pairs of slim raking round struts that stand on low black bench-like bases on the platform; four-armed spider fittings on short arms over the outer tube carry the glass; the glass sheets step like shingles; glass fins run from rib to rib; edges are bare and pale green. The arches spring from the SOUTH side, as built.
**497**: "rounded corner ... Charles Rollins House (1895, Walker and Kimball)" (READ, BLC). The Texas Tech image catalogue lists the building under "Conical roofs" (READ, exhibits.lib.ttu.edu/s/openarch/item/46123). Their size and material: ESTIMATE.
**Whoop**: "a more prominent red brick articulation" (READ, bostonpreservation.org, 30 Oct 2018 update); LOOK (Wikimedia Commons, File:Whoop (54924676654).jpg): five brick storeys of large single windows, each with about five tall lights and no crossbar, thin dark frames, no sills or heads, in a plain flat brick grid whose bottom edge
   stands out over a recessed dark glass ground floor; per storey three windows on Deerfield Street, one curved one on the corner, one wide one beside it, two on each of the three steps.
**29802508**: "existing commercial building at 560-574 Commonwealth Avenue ... constructed in approximately 1954", 6,000 sq ft (READ, PDA development plan 15 Aug 2019, bostonplans.org); one storey, a bank branch (READ, bankerandtradesman.com). OSM's outline is 517 m2 = 5,560 sq ft on that very plot: match is ESTIMATE, strong. Demolition is approved; OSM still maps it, so keep it.

## 2. Work list, in the order a walking player notices (close triangles; total 65,000)

Counts use the kit's measured costs (window 94 / 52 / 26 at 1st / 2nd / upper storeys, arch about 130 / 92 / 32, pilaster 138, column 294, glazed pair 194, storefront bay 64).
Kit = `tools/closeup/kit.py`. New geometry goes in `tools/closeup/kenmore.py`.
New plain colours: `kenmore_paint` (226,218,200) painted brick; `kenmore_buff` (206,186,160) back wall; `kenmore_roman` (152,74,56) Roman brick; `kenmore_marquee` (222,212,176) canopy fascia; `kenmore_gate` (46,44,40) dark entrance surround. All hex ESTIMATE.

### Buckminster, 33,000

**0. Fix D1 to D4 first** (mesh, about +60).

**1. Put the building on its real walls (mesh; expected 1,997 -> about 2,450, INCLUDING the mesh parts of items 0 and 3 to 9).** In `landmark_kenmore_buckminster`:
- Beacon Street (all 13 bays) and the five corner bays: S1 and S2 become `wall_limestone`, 1.5 to 8.9 (READ), basement `blk_granite` to 1.5 on Beacon Street, sloping away to a 0.9 m granite plinth on the corner (LOOK). Drop `B_SHOP`, the fascia and the shop pilasters there.
- Brookline Avenue (all 13 bays, returns too): `kenmore_paint` from the ground to 8.9 instead of `B_LIME_GROUND` to 5.3 (READ/LOOK), no granite, a dark 0.5 m skirting.
- Belt courses: keep one at 8.9 (0.30 high, 0.14 proud) on all three fronts, a lighter string at 5.3 on the stone only; delete the "sill band" at 8.85 to 9.56 and the sill course at 12.5; add the belt under S6 at 18.9 (0.28 high, 0.12 proud) on Beacon and the corner ONLY (READ).
- Windows: no atlas band has one-over-one sash. Make each front one plain brick quad a storey and set explicit `glass_dark` rectangles with `_lit_quad` behind them (as the basement windows do). About 200 windows, 2 triangles each, paid for by no longer splitting the walls bay by bay.
  Sizes: S1 1.5 x 2.4; S2 arched 1.7 x 2.3 (bays 1, 4, 6, 9) or 0.95 x 1.9 (the rest and the corner); S3 1.75 x 2.6 three-part; S4, S5 1.15 x 1.75 (paired in the pavilions); S6 1.1 x 1.25. Narrow bays 2, 3, 7, 8 use the narrower size.

**2. Stone base, Beacon Street and the round corner, 18 bays, 74.3 m (close 8,200).** The thing you walk past.
- `rustication`: courses 0.45, grooves 0.035, over 1.5 to 8.9 between openings, course lines carried into the arches (2,450). `kenmore_lime` tone. READ (rusticated), course height ESTIMATE.
- Second-storey arches: `arch` round, ring 0.35 in voussoirs, plain keystone, on 18 openings (1,660). READ.
- First-storey stone balustrades under every window except the entrances: seven bulbous balusters between small piers, 1.5 to 2.15 high, no more than 0.25 proud, sill rail on top (14 x 120 = 1,680). READ / LOOK. Use half balusters against the wall.
- Iron balustrades (Beacon only): straight pickets 0.75 high in S2 bays 1 to 4 and 6 to 9, one bowed balcony on a bracket at S5 bay 5 (READ), and three at S1 (READ says bays 1, 4, 6; the photo shows stone balusters in one of these: LOOK. If it looks crowded keep stone at S1) (1,760).
- Granite: block joints, two barred windows a bay 0.85 x 0.6 with bellied bars; move the existing 256 bar triangles here (650).

**3. Kenmore corner entrance, middle corner bay (close 1,700; mesh about +60).** Now a black outline on a shop window behind a granite strip. A dark surround (`kenmore_gate`) 3.9 wide from the ground to 5.6, flat moulded top 0.3 proud above 2.6; two pilasters and two pairs of round columns r 0.13 (READ), all within 0.3 m of the wall below 2.2 m;
segmental transom 2.6 x 0.9 with a white grid of 5 x 3; one glazed steel pair, leaves 0.91 x 2.13, sidelights, pull handles, closers, threshold; the awning that is there now with a real edge, two tie rods with turnbuckles and wall plates; two small ceiling lamps. Door foot at sidewalk level.

**4. Beacon Street entrance, bay 5 (close 1,600; mesh about +90).** Now a board behind granite, with a slab over it.
- Arched opening through S1 and S2, 2.6 wide, crown at 8.2, deep moulded reveal shown as three stepped rings; four granite steps between it and the sidewalk (READ steps; only the first may stand out, 0.3), a rail each side; a pair of dark panelled leaves, closed (leaf design NOT RESOLVED); arched transom with a scrolled iron grille touched with brass (READ).
- Over the arch a cornice on two consoles with a blank cartouche and leaf relief (READ; model as an oval with six leaf wedges, nothing legible).
- The canopy ON POSTS: mesh frame 4.4 wide, 0.4 to 4.3 out, soffit 2.95, fascia 0.75 high `kenmore_marquee` behind a black square grid (close), four lattice posts 0.22 square at 0.55 and 4.1 m from the wall so the mapped footway (1.2 to 3.6) stays clear; record the posts for collision like the bus canopy's feet. Blank fascia. READ (posts), LOOK (frame).

**5. Brookline Avenue base, 53.6 m (close 4,650).** Horizontal grooves only, every 0.52 m, over the paint (LOOK) (1,650); S1 windows 1.2 x 1.7 with the sill low because the street was raised (READ) and S2 one-over-one (1,550); bay 5: brick round arch 2.5 wide in S1 to S2, splayed reveal, cartouche over it, inset standing-seam canopy 0.3 out,
a pair of glazed doors, dome awning on the next door (700); bays 2 and 3: chevron border 0.35 wide, up both sides and across the top at 8.3, about 60 teeth, a band of six grooves at 3.6, two recessed brick panels, two gooseneck lamps (500); two later steel doors in bays 6 and 8 (READ that there are two; place ESTIMATE) (250).

**6. The four bows, S2 to S6 (close 3,000; mesh about +250).** Replace the three flat facets in `kenmore_bow` (0.6 deep, 0.5 returns) by six facets of a smooth curve, 3.6 wide, 0.75 deep, starting at the string under S2 (5.3), painted to 8.9 and brick above; belt at 8.9 and the full entablature follow the curve.
Two windows a storey, 1.0 x 1.7, frames on the facet they stand on (fixes D4), curved flat lintels 0.28 high, sills. READ (stacks, storeys, bays), LOOK (curve, two windows).

**7. Upper windows (close 8,400).** S1 17 x 82, S2 17 x 44; S3 pediment on two panelled pilasters (READ) on Beacon and the corner, richer on bays 1 to 9 (2,860) with three-part sash (610); S4 and S5 plain flat lintel 0.28 x (width + 0.3) and thin sill (940); S6 architrave with small ears (640); Brookline bays 940; bay 5 there: pedimented or bracketed stone surrounds at S3 and S5 (270). White one-over-one sash. Quoins at both edges of both pavilions already exist: keep on detail, 8.9 to 18.9 only.

**8. Entablature (close 3,700).** 128 m. Consoles every 1.1 (on detail, half of their triangles move here), a recessed panel between each two (930), a flat three-petal relief on the cornice over each console (930), corona and bed moulding by `sweep` on the bay facets, not on the ring (560), cresting knobs 0.28 high at 0.55 centres on Beacon and Brookline bays 1 to 9 only, taller 0.6 finials at the pavilion edges (1,280).
Put a two-triangle version of the cresting on detail: it is the skyline. READ (motifs), LOOK (spacing by eye), sizes ESTIMATE.

**9. Back, sides, roof (close 1,750; mesh about +60).** Back wall `kenmore_buff`; stucco sheet 0.05 proud from the ground to 8.9 only, panel joints every 1.22 (READ two storeys, LOOK colour); delete the squares. e2: five columns of 0.8 x 1.3 windows, S2 to S6, every other column with a black louvre panel (LOOK, count by eye) (420); joints and two wall packs, gas and electric meters, a vent hood (330); duct 0.6 square up the south corner (mesh box + bands) (120); downspout (180).
Street-side services: red fire connection beside the Beacon steps (LOOK), alarm bell, intercom, blank plate (500). Roof: chimney 1.6 x 0.9 x 1.2 at the Beacon end, three mushroom fans, hatch, plain mast (200).

### Canopy, 6,000

**10. `landmark_kenmore_canopy`.** Sizes ESTIMATE, forms LOOK, "nine", "glass purlins 16 ft" READ.
- Mesh (about +240): two raking struts a rib, 0.09 square on mesh, from a base 1.9 m north of the foot up to the truss at 35 % and 55 % of the span; bases 1.2 x 0.45 x 0.45, `blk_granite` darkened, recorded for collision; stop the inner chord at 85 % of the arc.
- Close: eight-sided casings round the lower 3 m of chords and struts so they read as round (9 x 150 = 1,350); a second light tube beside the inner chord (430); round webs instead of flat strips (9 x 13 x 8 = 940); gusset or weld ring at each web foot (470); spider fittings: short stem, four arms, four discs, at three stations a rib (27 x 24 = 650);
  glass fins 0.2 deep at every row, 3 on detail as now, the rest here (320); pane joints as 0.015 dark lines and a 0.02 lap between rows (420); pale green edge strip round all free edges (160); foot: clevis plate, two gussets, four anchor bolts, grout pad (9 x 72 = 650); eight slim downlights under the outer chord (fittings NOT RESOLVED, generic) (240); reserve 370.
- Night: `glow` under the downlights, one per second rib, 17:00 to 25:00. Now the island is black.

### Whoop, 10,000

**11. `landmark_whoop`.** Heights stay.
- Upper walls (mesh about +100): plain `wall_brick`, one quad a wall and storey, and explicit `glass_dark` windows, five storeys from 4.85 to 26: 11 a storey on the streets (places as in "What was learned"), 1.6 m brick piers, 2.75 high, sill 0.75 above the floor; 9 a storey, smaller, on the east and north sides (ESTIMATE, unseen).
  Close: 0.12 brick return drawn as a thin dark-bronze casing, four mullions, no crossbar, no sill, no stone (3,520). Curved window on the corner in three facets.
- Ground floor (mesh about +60): glass line set 0.9 m back under the brick with a soffit at 4.3 (LOOK), a slim canopy along Comm Ave (READ "canopy", depth ESTIMATE 1.2) (300); `storefront` bays of 3 m, bars 0.05, low sill 0.15 (1,800); three pairs of doors with pulls, closers and mats: corner, middle step, Deerfield Street (places ESTIMATE) (580); soffit lamps (240).
- Terrace rail: glass panels 1.5 long, shoe, thin cap, clamps (440). Glass storeys: slim caps on every mullion, one floor line (900).
- Brick: a vertical joint at every step, a soldier course at the bottom edge (100). Service side: two steel doors, a roller door, louvres, wall packs, downspout, meters (620). Fire connection, bell, entry panel (500). Reserve 1,000.
- No roof letters: the app may draw them; not our work.

### 497 Commonwealth Avenue, 8,000

**12. `landmark_kenmore_497`.**
- Conical slate roof over the round corner (mesh about +60; close 340): 12-sided cone, eave radius 2.55, eave at the coping 15.6, rise 3.2, slates in rings of 0.25, metal hip lines, lead finial 0.5, a small gutter. That it had conical roofs: READ; one cone, its size, slate: ESTIMATE. The published listing says "roofs": NOT RESOLVED whether there is a second. Record its height so the roof still occludes.
- Door (620): panelled pair 0.75 x 2.3 with glass uppers, transom, moulded brownstone case with a hood, brass knob, letter slot, number plate left blank, lantern (124 more in services).
- Stoop (590): nosings, cheek walls, two iron rails with newels and pickets instead of three bars.
- Windows, 16 bays x 5 (4,130): one-over-one or two-over-two sash with a stone sill 0.1 and flat head 0.22; lintels follow the curve on the corner; barred basement windows with real bars.
- Cornice (500): bed moulding, modillions between the consoles, profile corona; continue it round the corner on the bay facets (check D1's slit here too: same helper).
- Brownstone base joints (300). Services (700): two downspouts, gas and electric meters behind the stoop, dryer vents on the Beacon side above 2.4 m, hose bib, intercom. Reserve 820.

### The square's shops, 8,000

**13a. 552 Commonwealth Avenue (close 3,200; mesh about 0).** Its real look: NOT RESOLVED (see 0.3). Keep the red brick two-level shop and make it a corner shop: front door pair in e1 (move `ent` off e3); storefront on e1 and on the first 6 m of e2; three broad three-part windows upstairs on e1, four on e2 (y 5.7 to 7.8); brick piers with stone caps between bays (900); a moulded cornice and a stepped parapet of 0.4 (200);
e3: one steel door, two louvres, meters, a wall pack, a downspout (430). Storefront, doors, windows 1,540; reserve 130.
**13b. 29802508 (close 3,000; mesh about +60).** A 1950s one-storey commercial block (READ date): plain, broad, few bars.
- Replace the quarter-light transom lattice (1,034 detail triangles) by single lights. Slim 0.05 aluminium bars, 0.45 bulkhead (1,280 for 20 bays).
- Carry the storefront and the flat fascia ROUND the nose, 16 facets, one sheet of glass a facet pair (mesh 60, close 200). This is the spot everybody sees from the square.
- Door pairs: one on Comm Ave (none now), one on Beacon Street (388). One blank sign board a front instead of two blue bands (44). Coping joints (60).
- West end on the lane: steel door, meters, two wall packs, downspouts, louvre, a dumpster-high kerb (500). Reserve 528.
**13c. 655 and 665 Beacon Street (close 1,800; mesh about -40).** Two shops, so two door pairs in e0 (388) and six bays of storefront with a pier between the two addresses (400); two blank sign boards (44). Back e2: brick with one service door, one louvre, two small steel windows instead of the shopfront (350). East side e3: keep blank brick (it was an abutting wall: ESTIMATE), but add two downspouts,
a gas meter, two wall packs, a stepped flashing line where a neighbour stood, coping joints (450). Reserve 168.

Sum: 8,200 + 1,700 + 1,600 + 4,650 + 3,000 + 8,400 + 3,700 + 1,750 = 33,000; canopy 6,000; Whoop 10,000; 497 8,000; shops 3,200 + 3,000 + 1,800 = 8,000. **Total 65,000.**
Mesh growth: Buckminster 450, canopy 240, Whoop 160, 497 60, shops 20 = about 930.
Densest 25 m cell (Buckminster corner with four return bays each way): about 13,000. Pieces moved from detail (section 3) are inside these numbers.
The night sheet and the last day sheets came to 30 pictures; the Beacon front of 655/665, the front, back and door of 552, and the nose, Beacon side and lane end of 29802508 were checked in the geometry only: look at them first.
If you run short, cut in this order: metope panels, fleur-de-lis, S6 architraves, Whoop's north side, canopy web casings. Never the base, the doors or the bows.

## 3. Detail pieces to move to mesh.close, or to drop

| Function | Now on detail | Do |
|---|---|---|
| `lmb_windows` in `landmark_kenmore_buckminster` | 4,476 (sashes 2,538 white, the rest stone sills and heads) | drop; item 7 on close, plain far copies of sill and head on detail (8 a window, about 1,600) |
| `kenmore_consoles`, Buckminster | 1,856 (116 consoles x 16) | front and side faces stay (930), undersides and scrolls to close |
| `lmb_curtain`, Buckminster | 240 | drop with the shopfronts |
| basement bars, Buckminster (`blk_iron`) | 256 | close |
| quoins, pavilions | about 1,470 | only from 8.9 to 18.9 (LOOK: they stand on the stone base and stop at the belt): about 730 stay, drop the rest |
| `lmb_windows` in `landmark_kenmore_497` | 2,338 | as above: about 650 stay |
| `kenmore_consoles`, 497 | 768 | half to close |
| 497 stoop rails (`ord_iron`) | 52 | drop, item 12 |
| canopy webs | 468 | replace by round ones on close; keep every second web on detail (234) |
| canopy glass fins | 96 | stay |
| `lmb_windows` in `landmark_whoop` | 5,616 (3,120 white sash, 2,496 stone) | delete: wrong windows. About 500 dark frame outlines go back on detail |
| `lmb_curtain`, Whoop | 2,472 | ground floor and terrace storeys: keep one bar a mullion (about 900), the rest is item 11 |
| `shops_auto_front` transom lattice, 29802508 | 1,034 `blk_frame` | delete; 120 main mullions stay |
| `shops_auto_front`, 552 and 655/665 | 284 and 212 `blk_frame` | main mullions stay, transom halves drop |

Detail afterwards about 7,000 (now 22,294).

## 4. Defects in what is built now

All cameras: add `view=street&` in front and `&eye=1.7` where it is not given; hour 13 unless it says 21. "Seen" = in a picture; "geometry" = found by running the code.
- **D1 (seen) Sky through a slit under the Buckminster's frieze all round the corner.** The corner's walls are chords between `KENMORE_ARC_T` points, but `kenmore_course` draws the frieze and cornice from the outline `ro`, further out. Draw all courses on the bay facet points, or run the wall up behind the frieze.
  `lng=-71.097303&lat=42.348633&yaw=153.4&pitch=45`
- **D2 (seen) Both doors are half buried.** The granite plinth (0.45 high, 0.1 proud) crosses the Kenmore door; plinth and basement cap (to 1.5) cross the Beacon entrance, whose board starts at 0 with no steps. `lng=-71.097284&lat=42.348593&yaw=135&pitch=8` and `lng=-71.097692&lat=42.348597&yaw=156.8&pitch=4`
- **D3 (seen) Belt, sill course and cornice run straight behind the bows;** the bows end in a flat cap under them. Same camera as D4.
- **D4 (seen) Frames on the bows' side facets stand out past the edge as white slats.** `lng=-71.097417&lat=42.348218&yaw=52.3&pitch=24`
- **D5 (seen) Sills look like rods floating across the glass.** `lmb_windows` draws upper sills with faces "fu" (front and top); from the sidewalk you need front and BOTTOM: "fd". Shared helper, so it hits every landmark that uses it. Buckminster, 497 and Whoop stop using it here. Camera as D1.
- **D6 (seen) Double sills and heads:** modelled ones sit over the painted ones. Gone when the painted windows go (item 1). Beacon camera of D2.
- **D7 (seen) Pointed Gothic arches along Brookline Avenue** (`B_LIME_GROUND`), one tile stretched over 5.5 m, never lit at night. Camera as D4.
- **D8 (seen) Back wall: a grid of plaster squares on every storey,** brown brick between. `lng=-71.098130&lat=42.348201&yaw=-90&pitch=16`
- **D9 (seen, 21:00) The Buckminster's ground floor at night is flat orange sheets** with the door drawn as a line on them. `lng=-71.097205&lat=42.348651&yaw=135&pitch=12&hour=21`
- **D10 (seen) The island fence runs through the canopy's feet.** The fence line crosses the row of feet: it is within 0.3 m of ribs 3 to 8, a granite pier stands ON rib 5's foot and overlaps rib 6's. Fence data is `src/props-data.js` ('kenmore-island-south'), not ours: report it, do not move the ribs.
  `lng=-71.095648&lat=42.348813&yaw=28.6&pitch=2`
- **D11 (seen) Canopy glass is opaque,** dull green above and nearly black below. The underside faces down, so it gets no light. Ask the surface owner for a real see-through or sky-coloured treatment of `glass_rail` / `kenmore_glass_under`; until then give the underside quads the upper normal. `lng=-71.095794&lat=42.348889&yaw=-88.8&pitch=14`
- **D12 (seen, 21:00) No light at all under the canopy,** a black shape between lit streets. `lng=-71.095769&lat=42.348912&yaw=-98.1&pitch=12&hour=21`
- **D13 (seen) Whoop has house windows:** white two-over-two sash with stone sills and heads. `lng=-71.097147&lat=42.349249&yaw=-70.8&pitch=6`
- **D14 (seen, 21:00) Whoop's "even, continuous" lit base is dark on all but one wall.** The generator lights every wall from 15:00 to 24:00, but `src/citylights.js` gives the building `off: [19.5, 21.5]`, and `src/citylights-windows.js` applies `off` after `low`, so the base band goes out wall by wall. Not ours: the `low` band needs its own off time. `lng=-71.096877&lat=42.348993&yaw=-8.1&pitch=14&hour=21`
- **D15 552: (geometry) its recessed door is on the back alley wall** (`shops_auto_recess` on e3), the front has none; **(seen) the Brookline Avenue side is blank.** Door `lng=-71.096925&lat=42.348174&yaw=15.5&pitch=10`; blank side `lng=-71.097207&lat=42.348238&yaw=-48.2&pitch=14.8`; front `lng=-71.097217&lat=42.348525&yaw=-145.3&pitch=10`
- **D16 29802508: (geometry) the nose facing the square is bare brick** between two shopfronts that stop dead; (seen) transom lattice and double blue band; (geometry) no door on Comm Ave. Nose `lng=-71.097972&lat=42.348750&yaw=94.8&pitch=10`; front `lng=-71.098296&lat=42.348898&yaw=169.8&pitch=17.7`
- **D17 655/665: (geometry) a full shopfront on the back wall,** where no path or street comes within 12 m; (seen) 31 m of blank brick on the east. Back `lng=-71.098276&lat=42.347967&yaw=18.4&pitch=8`; east `lng=-71.098149&lat=42.348266&yaw=110.5&pitch=15`; Beacon front (not looked at) `lng=-71.098398&lat=42.348417&yaw=160&pitch=8`
- **D18 (seen) 497's door is a flat black board** with a black bar rail in front of it. `lng=-71.094723&lat=42.349186&yaw=0&pitch=16`
- Other useful cameras: Buckminster corner `lng=-71.097157&lat=42.348669&yaw=133.3&pitch=16`; Beacon front `lng=-71.097862&lat=42.348633&yaw=-150.3&pitch=18`; 497 corner `lng=-71.094990&lat=42.349218&yaw=-55.3&pitch=20`; canopy from outside `lng=-71.095903&lat=42.348750&yaw=-42.9&pitch=12`; Whoop `lng=-71.097273&lat=42.349217&yaw=-70.8&pitch=24`.

## 5. Unresolved, and what to use instead

- **Is the hotel shown open or shut?** It has been empty since March 2020 with boards on the ground-floor openings (READ), and OSM marks it closed. The rest of the campus is shown finished, so this dossier assumes glazed windows, closed doors, no boards, few lit windows on the upper floors. The lead should confirm.
- Beacon Street details: which bays hold the two later restaurant doors (one seen in bay 7: LOOK; the other NOT RESOLVED: leave it out); the main door leaves (use dark panelled pairs); report's list of first-storey iron balustrades against the photo's stone ones; which end the report counts bays from (irrelevant except there).
- Whether cresting returns down the short sides at the back: end it at the corner. Entablature material: terra-cotta or cast stone, not confirmed even in the report: one limestone tone.
- Roman brick: the shader has no such brick. Standard size is about 0.305 x 0.051 with the joint (ESTIMATE). Until the surface owner adds it, ordinary red brick is acceptable.
- The painted base: the south bays wear a former tenant's bright colours (LOOK). Use the one cream.
- Canopy: number and angle of props, foot detail, drain, lamps: only one photo; use the forms in item 10. Benches, maps and signs under it are props, not ours.
- 497: how many cones, their pitch and slate; where the door really is; window lights. Use item 12.
- Whoop: depth of the ground-floor recess and canopy, the "sloping columns" of the survey (not seen in the photo: leave out), east and north sides, frame colour (dark bronze). Five roof decks (survey) are not visible from the street.
- 552: nothing published found. Generic corner shop as in 13a.
- 29802508: the match with 560-574 Commonwealth, and whether it still stands after its approved demolition. Its model height (10.4, OSM 9) is high for one storey: use a tall plain fascia, change no height.
- 655/665: two storeys or one tall one: OSM says 7.9 m, no levels. Keep one tall shop storey under a blank upper wall.
- Not modelled on purpose: the hotel's roof and wall letters, canopy lettering, shop names, the roof sign next door, the chain-link fence and barriers of the empty site.
