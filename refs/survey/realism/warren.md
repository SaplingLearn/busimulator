> Survey notes for the building detail pass, area `warren`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.

# Dossier: area "warren" (1 building, close-tier allowance 45,000 triangles)

Code read at commit e85160c. Pictures: (a scratch file, not in the repository) (sheet.png, b/, c/, d/ by day, n/ at 21:00).
Confidence words: READ (a published text or drawing says it), LOOK (seen in a published photo; for looking only, never measured, never copied),
ESTIMATE (mine), NOT RESOLVED. Every size below is an ESTIMATE unless it says otherwise.

## 1. The building

| id | name, address | type | has now | what most breaks the illusion up close | items |
|---|---|---|---|---|---|
| `relation/20512578` | Warren Towers, 700 Commonwealth Avenue (south side, between the west arm of Cummington Mall and Hinsdale Mall) | `landmark_warren`: three 18-storey slabs on one podium, shown FINISHED, no scaffolding | 7,540 mesh, 24,598 detail, 0 close triangles. 52 storefront bays, 12 shop door pairs, 6-leaf recessed entrance, 166 m canopy on 20 posts, 141 punched podium windows, 5 groups of 4 terracotta fins, 2 crimson panels, 450 windows framed per tower, ribbed roof screens | (a) you can see straight through both sides of the entrance recess; (b) sky shows through a slit under the whole podium coping; (c) 35 m of blank brick beside the sidewalk on Hinsdale Mall and on Cummington Mall, where the garage entry, exit and dock are; (d) 166 m of storefront with no depth, leaves with the sill rail running across them, entrance leaves 1.83 m wide; (e) a painted flat canopy soffit 2.6 m over your head; (f) tower windows have pale frames, though the finished ones are ringed in copper-coloured metal | 1 to 14, defects D1 to D10 |

### Frame to work in
Podium coordinates: u = metres east along the front from the west (Cummington Mall) corner, 0 to 166; v = metres out toward Comm Ave from the front line
(0), so the back wall is v = -35.4. Local (east, north) = (206.91, -43.43) + u*(0.98743, -0.15807) + v*(0.15807, 0.98743).
The wall faces stand `wall_out` = 0.3 m outside that line. `warren_podium` ring edges: 0 back (166 m), 1 east end / Hinsdale (35.1 m, runs south to north),
2 front (166.6 m, runs EAST to WEST, so `wl.u = 166.3 - u`), 3 west end / Cummington (35.1 m, north to south).
Heights built: storeys 0 / 4.9 / 8.75 / 12.6, podium roof 13.1, parapet 13.9, coping top 14.2; tower storeys 2.85 each from 12.6 to 55.35, screen to 61.05.
- Storefront: west run u 0 to 88.5 (30 bays of 2.96), east run u 99.5 to 166.3 (22 bays of 3.04). Entrance recess u 88.5 to 99.5, 1.2 deep.
- Shop door pairs, centre u: 10.1, 21.9, 33.7, 45.6, 57.4, 69.3, 81.1 | 110.1, 122.3, 134.4, 146.6, 158.7.
- Fin groups, centre u: 23, 47, 71, 119, 143. Canopy posts every 8.4 m from u 3.0 to 163.0 at v 3.65 to 4.19 (axis 3.9 off the wall).
- Towers in u: Shields (C) 38.3 to 58.2, Marshall (B) 84.0 to 104.0, Fairfield (A) 129.9 to 149.8, each v -35.2 to -0.3.
- Behind the back wall is a 3.5 to 4 m alley with a MAPPED FOOTWAY in it (v = -37), then 111 Cummington Mall (`way/29680807`, 8.6 m). Players and
  simulated people do walk the alley. The Hinsdale footway (u 166.9 to 167.9, 2.4 wide) touches the east wall: nothing over 0.3 m out there.
- Camera helper, prints `name=view=...` lines for tools/shoot.cjs from u:v:look:eye:pitch[:hour] (look 0 = south at the front, +90 = east, 180 = north):
  `node (a scratch file, not in the repository) entrance:89.6:9:0:1.7:10`. Shoot.cjs only accepts `name=view=...` in one quoted argument.
- Per-function triangle counter: `python3 (a scratch file, not in the repository) (6 s, writes nothing).

### What was learned about the finished building (new, not in refs/survey)
1. Copper-coloured metal now surrounds the WINDOWS OF THE TOWERS, not only the podium's: "copper-colored metal now surrounds the windows" of the finished Tower A.
   READ, bu.edu/articles/2026/warren-towers-tower-a-reopens-to-students; the architect says the same (windows "reframed with copper-colored metal"),
   READ, mds-bos.com/boston-university-warren-towers-renovation. OPEN-ITEMS (g) calls this "already built": true of the podium only. The towers still
   have `lmb_frame_pale` frames and painted pale frames.
2. The windows come with sealed "metal trim panels" and "metal panels" on the east, west and front faces; the brick is a veneer hung on "new lintels, flashings, and relieving angles";
   podium parapets are new masonry. READ, BU CPO construction updates 23 Jan, 3 Apr and 19 Jun 2026 (bu.edu/cpo/2026/04/03/..., /cpo/?p=27571).
3. "Installation of new door opening on the sidewalk at the fire pump room on the street level", listed under the Commonwealth Avenue front. READ (3 Apr 2026). Where along the front: NOT RESOLVED.
4. Garage and dock are on HINSDALE MALL: entry near the Comm Ave corner, exit and loading dock together near the rear corner ("Garage Exit And Loading Dock Offline" label on the Hinsdale
   rear half; "Maintain Access To Garage Entry" on the front half). READ, BU/contractor town-hall deck 7 Nov 2024, pp. 12, 16, 31. On its plan (marked not to scale) the entry is about a
   quarter of the way back (~9 m from the front), the exit about four fifths (~28 m), the dock beside it (~31 to 34 m): ESTIMATE from that. One more outgoing arrow on the west (Cummington)
   side at about 0.6 of the depth: what it is NOT RESOLVED.
5. The garage walls are not blank. LOOK, same deck, photos pp. 8, 15, 19 (street-level, look only): buff brick; a low concrete base course; two tiers of tall pierced concrete screens
   on the garage levels, each screen three upright slots crossed by short bars, set in an exposed-aggregate panel that carries on below and between the tiers; on the Hinsdale side 7 screens a tier,
   a front group of 4 and a rear group of 3 with plain brick between; the entry under the second screen from the front, the exit under the middle one of the rear group; a tall narrow shop window
   near the Comm Ave corner; the fourth level's windows gathered in groups inside a projecting concrete frame with one continuous sill; flood lamps on arms over the exit; steel corner guards at the dock.
   The garage "stays as built" (READ, b5 09 #19), so the screens stay in the finished scene on the two ends: ESTIMATE. On the Comm Ave front the rendering (fins, punched windows) wins: keep it.
6. 12 poster cases on the first-floor facade were replaced by digital screens "of the same size ... in the same locations". READ, BU IMPNF 7th Amendment p. 2-22. Their size and places: NOT RESOLVED.
7. New storefronts and entrance, a new canopy, "new wall treatments at the street level", accessible entries to every shop, new planters with trees; escalators inside the entrance lobby.
   READ, bu.edu/cpo/warren-faq and articles/2025/what-to-know-about-warren-towers-renovation. Ground floor holds restaurants and a grocery (READ, IMPNF). Never model a shop name.
8. West end (podium "D", u 0 to 38): new boiler room on the multipurpose-room roof, and on the "west podium terrace" a mechanical platform with heat pumps and condensers behind an acoustic roof screen. READ (CPO updates).
9. Conflict to leave alone: IMPNF 2.10.1 calls it a "four-story podium with three, 14-story towers"; the filed table says B+3. The survey chose B+3 and it is applied. Storey counts and heights stay.
10. A web summary claims a "scallop motif" on the concrete facade. That is BU Academy's building, NOT Warren. Do not model it.

## 2. Work list, in the order a walking player notices (close triangles; total 45,000)

Colours already in `PLAIN`: `warren_terra`, `warren_terra_cap`, `warren_trim`, `warren_rib_pale`, `warren_canopy`, `warren_post`, `warren_frame`, `lmb_frame_dark`, `lmb_steel`.
New in `tools/closeup/warren.py`: `warren_copper` about (168, 98, 62), satin (READ "copper-coloured", hex ESTIMATE); `warren_aggregate` about (168, 160, 146) (LOOK, hex ESTIMATE); `warren_void` (34, 34, 34).

**0. Fix D1, D2, D3, D4 first** (mesh, about +40). They are visible from everywhere on the front.

**1. Entrance, `warren_entrance`, u 88.5 to 99.5 (close 1,500; mesh +20; detail about 150).** Now six leaves 1.83 x 3.0 m. "About 6 door leaves" (survey, batch 2): keep six, at real size:
three pairs of 0.96 x 2.36 leaves in 0.05 frames, glazed lights between and beside them, a transom light from 2.46 to 2.95, the dark band at 3.0 to 3.3, the two-storey glazed panel above.
The painted glass has a bar every 1.83 m that will not match: draw each light as its own `mesh.wall("facade_0", ...)` with u running only from 5/128 to 60/128 of the B_WARREN_4 tile (glass without the painted bar).
Close: leaf stiles 0.09, top rail 0.09, bottom rail 0.25, pull tubes 0.025 thick standing 0.06 off, closer body, bottom and top pivots, threshold 0.10 x 0.013, push-button plate on the west pier at 1.0,
pressure caps 0.065 x 0.06 on the upper panel, joints in the trim piers and head beam every 1.2 m, four recessed downlights in the recess soffit, a flush mat. Material `lmb_frame_dark`, `lmb_steel`. Count READ (survey); layout ESTIMATE.

**2. Storefront framing, front ground floor, 52 bays (close 3,540; detail 670 instead of 984).** Rendering: "continuous floor-to-ceiling glazing" (READ, street-life-and-night.md), but glass now starts at 0.36 m behind a rail.
- Mesh: draw the storey as two strips, glazing rows `WARREN_GLASS_ROWS` from y 0.10 to 3.78 and the painted fascia (rows 0 to 11) from 3.78 to 4.9. Then place the lit quads yourself on the new glass rectangle (as `warren_entrance` does); do not use `light_windows` on the cropped strip.
- Detail: one mullion 0.065 wide x 0.11 deep at each bay line and one at mid-bay, one transom, one head bar. Do not use `LMB_CURTAIN[B_WARREN_4]` as it is: its pixel columns 1 and 126 put two bars side by side at each bay line (0.17 m of black).
- Close per bay (about 62): a glazing bead round each of the 4 lights (0.02 wide, 0.03 deep, chamfered, 8), a pressure cap 0.05 x 0.03 on each mullion (12), a sloped sill track 0.10 high (6), head receptor (4), a sealant line at the paving (2),
  two reveal joints and one butt joint in the fascia (6). In every sixth bay a linear louvre 2.8 x 0.35 in the fascia, 6 blades (40 each, 8 of them; generic kitchen or shop intake, ESTIMATE).

**3. Shop doors, 12 pairs (close 2,280, 190 each; detail 480).** Same places. Inside the 3 m bay: sidelight 0.42, jamb 0.05, two leaves 0.96 x 2.36, jamb, sidelight 0.42; meeting stiles land on the painted mid-bay bar; header 0.10; transom light up to the painted transom at about 2.85.
The sill track and any rail must STOP at the frame (use `keep_clear` or your own segments). Hardware as item 1. Level threshold: "accessible entries into all retail stores" (READ). One wall push-button per pair.

**4. Hinsdale Mall end, `warren_podium` ring edge 1, "back and ends" branch (close 3,340; mesh about +150).** Positions v from the front, READ for order and side, metres ESTIMATE (plan not to scale):
- base course, `warren_trim`, y 0 to 0.40, 0.03 proud with a sloped top, stopping at the openings;
- narrow shop window at v -2.2: 1.4 wide, 0.45 to 3.6, dark frame, solid panel in its top 0.9;
- garage entry centred v -8.7: opening 3.4 x 2.5, a real niche 1.2 deep on `mesh` (split the brick quad round it: jambs, soffit, dark back, floor), steel channel round it, a barrier arm and a ticket pillar just inside, box light either side, one blank sign plate 0.9 x 0.9;
- garage exit centred v -28: the same, with two flood lamps on 0.25 m arms over it and a warning lamp;
- loading dock v -31.3 to -34.8 at the rear corner: opening 3.5 x 3.6, niche 1.5 deep, platform 1.1 high inside the niche, two rubber bumpers, steel corner guards 1.2 high, half-lowered roller curtain with 0.10 slats;
- pierced screens, two tiers x 7 bays: v centres -5.0, -8.7, -12.4, -16.1 and -24.3, -28.0, -31.7; each 1.8 wide; lower grille y 3.5 to 5.4, aggregate panel 5.4 to 6.2, upper grille 6.2 to 8.1, panel under the lower grille 2.9 to 3.5
  (squeeze under the 8.5 belt). Per grille three slots 0.42 wide with 6 cross bars 0.06 high, uprights 0.14 wide; bars 0.10 to 0.14 proud of a dark back quad, never holes. About 110 close triangles each, 14 of them = 1,540. Detail keeps the panel and three dark quads (8 each) so nothing vanishes at 50 m;
- services 700: 2 downspouts, hose bib, conduit, 2 small signs left blank, standpipe connection. Generic, ESTIMATE.

**5. Canopy, `warren_canopy` (close 8,940).** "Long, thin, flat ... on slender posts, open slatted underside" (READ, survey).
- Slats: 0.05 wide x 0.09 deep at 0.15 centres (the painted pitch), from the wall to the beam, 1,107 x 6 = 6,640. Leave the painted soffit behind them. The shape is READ, the pitch ESTIMATE.
- 20 steel outriggers (0.10 x 0.20) from wall to post line: detail, 120.
- Edge: channel fascia with a 0.02 shadow line, a drip lip, a butt joint at every post, end caps (100).
- 40 recessed downlights in two rows, 0.16 across (22 each, 880). Fixtures only; whether the canopy is lit is NOT RESOLVED (b5 07).
- Posts: base plate on 0.02 grout, 4 nuts, two stiffeners, a cap (40 each, 800). A 0.075 downspout on the back of every second post with 3 brackets and a shoe (40 each, 400).

**6. Podium punched windows, `warren_punched` (close 4,990).** Front 25 + 42, ends 11 + 11 (back 52: leave plain). Now each is a 0.25 x 0.24 terracotta box round a flat dark pane. The real part is thin metal trim (READ "metal trim", "aluminum surrounds").
Make it: outer flange 0.20 wide x 0.05 proud, inner lip 0.05 x 0.12 proud, sill pan sloping out 0.08 with a drip, a butt joint at each corner; in the opening a dark 0.05 frame, centre mullion and an operable vent sash in one light (READ "operable").
60 triangles each on the front, 44 on the ends. Colour stays `warren_terra` (rendering). Move the 24-triangle box from mesh to detail (saves 3,384 mesh and shadow triangles) and leave one flat terracotta quad behind the glass on mesh for the far view. Lit quads stay at the glass.
On the two ends group the dining windows as the photos show (LOOK): one projecting concrete frame (0.25 proud, 0.18 thick, head, sill and end fins) round a front group and another round a rear group, plain brick between; ESTIMATE that they survive.

**7. Tower windows and piers, `warren_tower` (close 10,800; detail 9,070 instead of 17,784).**
- Detail: a flat `warren_copper` surround, front faces only, 0.10 wide, on storeys 1 to 14: 924 long-face windows x 8 and 168 end-wall pairs x 10. On the long faces the clear width between piers is 2.46 and the painted window 2.24: 0.10 a side just fits. This is what reads from across the street. READ (point 1).
- Close, only where a walker within 40 to 50 m can see it. Counted with a sight-line test (`tmp-an-warren/vis.py`): storey 0 is hidden by the podium parapet from every walkable spot within 70 m (only the window heads peep over it on the north ends); the frames built today sit on storeys 0 to 3, the wrong ones.
  Long faces: storeys 1 to 9, front bays 0 to 3, on five faces (143 windows), and on Fairfield's east face (over Hinsdale Mall) bays 0 to 6 and 8 to 10 (60): surround return 0.12 deep, inner frame, centre mullion, the vent rail at the painted line, two vertical butt joints in the metal spandrel; 36 each, 7,300.
  North end walls: storeys 1 to 9, 54 bays x 40 = 2,160. South ends and rear bays: nothing.
- Joints in the pale piers at every floor, a dark 0.02 line round front and both sides, storeys 1 to 9, front five piers a face and all twelve on Fairfield east (1,340). The survey reads them as precast or concrete; joint spacing ESTIMATE (one a storey).

**8. Cummington Mall end, ring edge 3 (close 2,000).** Same base course and the same two tiers of 7 screens (1,540; that this end matches the other: ESTIMATE), one closed steel roller door 3.4 x 2.6 at about v -21 (an outgoing arrow stands there on the plan, use NOT RESOLVED; 110),
one steel service door, 2 downspouts, 2 wall lamps, louvre (350). No sign, no entry.

**9. Back wall on the alley, ring edge 0 (close 2,530).** Walkers pass at 1 to 2 m; the "back alley" and rear brick veneer are READ, everything on it is generic (ESTIMATE): 10 bays of the lower screen tier (1,100), 3 steel service doors with lamp and step-less threshold, 8 downspouts, 8 wall packs, a conduit run, 2 louvres. Keep the first 2.2 m under 0.3 m proud. Nothing above the belt: the 8.6 m building hides it.

**10. Brick, belt, coping (close 1,350).** Vertical sealant joints 0.02 wide in the podium veneer about every 8 m; one relieving-angle line with a drip flashing just above the belt (READ "relieving angles", "flashings"; position ESTIMATE); belt with a sloped top and drip, butt joints every 2.4 m;
coping joints every 3 m and a drip edge; weep slots at the base of the two ends only.

**11. Front fixtures (close 900).** The fire pump room door (READ): one bay turned from glass to metal panel with a 1.07 x 2.13 steel door, vision-less, closer, key box, strobe and a two-inlet fire department connection beside it; place it in the end bay at u 163 to 166 (position ESTIMATE).
12 blank screens (READ count) as slim cases 0.75 x 1.35 x 0.08, bottom at 0.95, centred on a bay mullion beside each shop door so they hide little glass (size and place ESTIMATE): dark frame, plain pale face, no text, 40 each.

**12. Fins and crimson panels (close 820).** 20 fins: two shallow grooves a side, a joint at the belt line and mid-height, bracket plates at the foot (36 each). Crimson panels: a cassette with a 0.02 shadow gap, two horizontal joints and one vertical (50 each). READ that they exist, joints ESTIMATE.

**13. West podium roof, u 2 to 36, v -5 to -33 (mesh about +150; close 400).** Boiler-room box about 14 x 9 x 3.5 in tan block (READ "block veneer"), four condenser units on a platform behind a ribbed screen 2.6 high set 4 m back from the parapets, same ribs as `warren_screen_ribs` but pale grey (colour and all sizes ESTIMATE). It breaks the empty roof line seen from CAS and from Cummington Mall.

**14. Reserve 1,610** for corrections after looking.

Sum: 1,500 + 3,540 + 2,280 + 3,340 + 8,940 + 4,990 + 10,800 + 2,000 + 2,530 + 1,350 + 900 + 820 + 400 + 1,610 = 45,000. Densest 25 m cell (entrance and Marshall's north half): about 8,000.
Detail total afterwards about 13,400 (now 24,598). Mesh: about 7,540 - 3,100 + 400.

## 3. Detail pieces to move to mesh.close

| Function | Now on detail | Do |
|---|---|---|
| `lmb_windows` for the 3 towers | 17,784 (frames 10,224, sills 7,560) | replace by item 7: flat copper surround on detail, the rest close, storey 0 dropped |
| `warren_punched` sashes and sill caps | 4,362 | front and ends (2,698) to close; back (1,664) delete |
| `warren_canopy` base plates and post caps | 440 | close (keep beam and lip, 18) |
| `warren_doors` (12 shop pairs) | about 650 | leaf outline and head bar stay on detail (480 total); push bars, kick plates to close |
| `warren_entrance` | 258 | door hardware, mat to close; mullions stay |
| `lmb_curtain` storefront | 984 | redo as item 2 (670 on detail, beads and caps close) |
| `warren_punched` terracotta boxes | 3,384 on MESH | to detail |

## 4. Defects in what is built now (all confirmed in pictures unless marked)

- **D1 Entrance recess has no side walls from outside.** `warren_entrance`: `warren_wall(mesh, pi, p, ...)` and `(q, qi, ...)` are wound facing away from the recess, so you see through the podium to Hinsdale Mall and the sky, day and night.
  Swap to `(p, pi)` and `(qi, q)`. Camera `view=street&lng=-71.103880&lat=42.349494&yaw=-124.1&eye=1.7&pitch=14&hour=13`; west side `lng=-71.103843&lat=42.349520&yaw=170.9&pitch=-14&hour=15`.
- **D2 Slit of sky under the podium coping, all four sides** (lit tower windows shine through it at night). `warren_podium`: the coping stands 0.12 outside the parapet and has no underside. Add `mesh.flat("warren_trim", [oriented([ba, bq, bb, a])], y_par, False)` as the belt has, and close the inner face from y_par to y_cap.
  Camera `lng=-71.102830&lat=42.349191&yaw=80.9&eye=1.7&pitch=12&hour=13` (and `&hour=21`).
- **D3 Row of light spots on the paving in front of the entrance at 13:00**, none at 15:00. Probable cause (ESTIMATE): the dark band box at y 3.0 to 3.3 has no bottom and the glass behind it stops at 3.0, so sun leaks through a slit in the shadow map. Run the glazing unbroken behind the band, or pass `bottom=True`. Camera `lng=-71.103931&lat=42.349512&yaw=-154.1&eye=1.7&pitch=8&hour=13`.
- **D4 Entrance floor (y -0.15) and mat (y -0.13) are buried**: the ground plane is at 0, sidewalks at 0.04. Drop the floor quad, put the mat at 0.05.
- **D5 Shop doors cannot open**: the 0.35 m kick rail (0.16 out) and the curtain sill bar run across all 12 pairs; frames fall 0.5 m off the mullions with nothing between. Camera `lng=-71.104591&lat=42.349592&yaw=-169.1&eye=1.7&pitch=4`.
- **D6 Entrance leaves are 1.83 m wide and 3.0 m high** (six across 11 m). Camera `lng=-71.103888&lat=42.349562&yaw=170.9&eye=1.7&pitch=10`.
- **D7 Storefront bay lines are 0.17 to 0.2 m black bars** (paired mullions, see item 2). Same camera as D5.
- **D8 Tower storey 0 windows** (22 on the long faces and 8 on the ends of each tower) are behind the podium parapet: about 3,450 detail triangles nobody sees whole; on the north ends only the tops of the frames poke over the coping. Camera `lng=-71.103515&lat=42.349554&yaw=170.9&eye=1.7&pitch=24`.
- **D9 Dining sashes are near-black on near-black glass**: the frames read only at night. Use the copper sash or `lmb_steel` for the vent frame.
- **D10 Canopy posts stand in the mapped footway** (ribbon v 2.0 to 4.4, posts at 3.65 to 4.19). Watch whether people walk through them; moving the post line to v 4.3 is not possible with a 4.2 m canopy, so only report it.
- NOT defects: a red strip "floating" across the back dining windows appears only when the camera stands inside 111 Cummington Mall (`way/29680807`); shoot the back from the alley (v -37) or from Cummington Mall (v -60). The windows under the canopy line and the fins are fine.

## 5. Unresolved, and what to use instead

- Finished Comm Ave ground floor: only BU's rendering exists. Door places, shop widths and the wall treatment between shops: NOT RESOLVED. Keep the 12 doors and even bays. Which shops, and their order: section 6.
- CPO notes say "Curtainwall window replacement on level 4" on Commonwealth Ave (READ), the rendering shows punched windows with orange surrounds. Keep the rendering (applied).
- Tower end walls: the survey says two columns of paired windows; the deck's street photo p. 5 suggests a central strip with single small windows either side on the south ends, and the south stairs are being infilled (READ). NOT RESOLVED: keep what is built. One phone photo from Cummington Mall settles it.
- Pier material (precast or brick) on the long faces: survey says pale precast or concrete. Keep, joints one a storey.
- Exact garage, exit and dock positions and sizes; whether the pierced screens and the fourth-floor concrete frames survive the renovation; the west side's arrow; the look of the alley wall: use items 4, 8, 9 as generic treatments and say ESTIMATE in comments, never "surveyed".
- Canopy lighting, colour temperature: NOT RESOLVED. Fixtures only, no light added.
- Size and places of the 12 digital screens: NOT RESOLVED (item 11 is generic).
- Do not model: shop names, university plates (they are on the real garage wall), the scaffold, the covered walkway, the escalators (the glass is opaque).
- OPEN-ITEMS (g) 2 is stale: podium B+3, the 7.6 m penthouse and the two-storey screen are already built.

## 6. The shops on the Commonwealth Avenue front (25 December 2026)

Built in `tools/closeup/warren.py` (`SHOPS`), the rooms behind the glass in `glassUnit()` of `src/building-glass.js`. Real names stand
here only so that the sources can be found again; nothing in the game carries a name, a logo, lettering or a chain's own colours.
u as in section 1, metres from the west corner. MAP: the point an OpenStreetMap contributor set for the shop, mostly inside the building,
so its u is good to several metres at best.

| East to west | What it is | Place | Confidence | Built at |
|---|---|---|---|---|
| 1 | Coffee shop (Starbucks) | MAP u 153.5; "right next door" to the lawn at 640 (READ [1]); its signs on the windows nearest Hinsdale Mall (LOOK [2] p. 2). Open 2026 (READ [3]) | order high, width ESTIMATE | u 145.0 to 166.3, 7 bays |
| 2 | Sushi and rice-bowl counter (Basho Express) | "between Starbucks Coffee and the entrance to Warren Towers", "next to Starbucks" (READ [4], 2015); MAP u 138.2, checked 2025. Listed by BU Dining, shut for the winter break (READ [5]) | order high, width ESTIMATE | u 129.8 to 145.0, 5 bays |
| 3 | Cash machines | A bank's hanging sign a few metres east of the entrance, a doorway and poster cases beside it (LOOK [6]); "Bank of America and Citizens Bank ATMs" (READ [7]) | place of the one sign high, the rest ESTIMATE | u 102.5 to 111.6, 3 bays |
| - | Main entrance | | | u 88.5 to 99.5, as before |
| 4 | Convenience store (City Convenience, 702) | MAP u 34.5; "street level of Warren Towers"; late hours 7 am to 1 or 2 am (READ [8]) | side of the entrance high, exact place ESTIMATE | u 20.7 to 41.3, 7 bays |
| 5 | Sandwich shop (Subway) | "will be located within City Convenience, which will also contain a Dunkin' Donuts counter" (READ [9], 2014); the store "features both" (READ [8]); own hours, to midnight; MAP u 14.5, west of the store's point, checked 2025; named as an open ground-floor store in [10] | inside or beside the store high; that it is the WEST end rests on the map alone | u 5.9 to 20.7, 5 bays |

- The sandwich shop is a counter INSIDE the convenience store. It is drawn as a front of its own beside it, with its own board and the
  door that was there, because the map gives it a point of its own: ESTIMATE. The 2016 article that has the sushi counter replace "the
  Subway" (READ [11]) means its old unit; it had moved into the store in 2014.
- Look. LOOK, sushi counter [11] and [5]: a long steel and glass chilled case with rows of small trays, pale level timber boards, a dark
  wall, lamps with flat dark shades, few tables. Built so. The other rooms (store: shelves, coolers along the back, a till; sandwich
  shop: a counter with tubs behind a guard, picture boards over it; coffee: a timber bar, machine, cake case, slates, globe lamps; cash
  machines in a panelled wall) are ordinary fittings: ESTIMATE, as are all colours. The sandwich shop is red and cream and the coffee
  shop brown on purpose, not the chains' colours; the split cloth over the sushi door is generic.
- The renovation promises "new storefronts ... for the ground floor retail stores" and that the stores stay open, with the street-level
  work late in the project, perhaps into summer 2029 (READ [10], [12]). So the finished fronts exist nowhere yet; until 2024 the front was
  brick with openings under curved metal awnings (LOOK [2], [6]). The continuous glass follows the rendering (READ, section 2 item 2).

NOT RESOLVED:
- Widths, dividing piers, fascias, colours and door places of every finished shop; whether each keeps its place after the renovation.
- What stands at u 41 to 88 (between the store and the entrance), u 112 to 130 (between the cash machines and the sushi counter) and
  u 0 to 6: left as the plain glazed lobby. Where the second bank's machine is. Whether the sandwich shop has a street door of its own.
- The copy shop at 115 Cummington Mall: the map puts it in the west corner of Warren (u 5, 12 m back). Its address is on the side street; not built.

Sources: [1] bu.edu/articles/2024/guide-to-commonwealth-ave-shops-dining. [2] BU town-hall deck, 7 Nov 2024 (bu.edu/cpo/files/2024/11/).
[3] bu.edu/articles/2026/where-to-eat-when-youre-hungry-at-bu. [4] Daily Free Press, 16 Sep 2015 (dailyfreepress.com/?p=99941).
[5] bu.edu/dining/location/basho-express. [6] Wikimedia Commons, "BUGWU and Res Life Strike.jpg". [7] Wikipedia, Warren Towers (undated).
[8] citycoboston.com/locations. [9] bu.edu/bostonia/2014/summertime-is-construction-time. [10] bu.edu/cpo/warren-faq.
[11] bu.edu/articles/2016/lunch-anyone-basho-express. [12] bu.edu/articles/2025/what-to-know-about-warren-towers-renovation.
MAP: OpenStreetMap nodes 1977409949, 4738734574, 1455616907, 4630612325, 4738716732, read on 25 December 2026.

### The next buildings west, 704 to 744 (25 December 2026)
Built in `tools/closeup/comm_shops.py`; rooms in `glassTrade()` (`src/building-glass.js`). How a fact is known: *stated* (written in a source), *seen* (in a
photo, date given), *inferred*. Sizes, fittings and all colours are ESTIMATES; boards are blank.

| Number | What is there | How known | Confidence |
|---|---|---|---|
| 704 `way/1189253166` | **no shops**: university offices, tan brick, raised ground floor over a stone half-basement, a large round-arched stone doorway | seen 2024-03, 2025-09 [14] | high |
| 708 up `..165` | cookie shop in the bay, up about eight steps; brown steel stairs with black rails | stated MAP; seen 2020, 2025-10 [14] [15] | high |
| 708 low | the independent student newspaper's office: glazed door, dark grey board, behind a brick area wall | seen 2020 [15]; today inferred | middling |
| 710 up `..164` | a brow salon with an awning | seen 2025-10 [14] | high |
| 710 low | a small convenience store with an orange board (another tenant with a long white board in 2020) | seen 2025-10, 2020 | high |
| 712 up `..163` | grill and pizza: grey upright boards round the bay, red and green lights in the windows, white light box on an arm, door at the west side, steep concrete steps | stated [1] MAP; seen 2023, 2025-10 [14] | high |
| 712 low | barber, black board with a white strip | stated MAP; seen 2025-10 [14] | high |
| 714 up `..162` | crepe cafe: dark green-grey glazed front, long white board, deep flat canopy over the door at the west end, black open steel stairs; red walls, white tiles, long dark tables | stated [1] MAP; seen 2016, 2023, 2025-10 | high |
| 714 low | florist: dark board, pots and crates on the pavement | stated MAP; seen 2023, 2025-10 | high |
| 718 `..161` | **no shops**: a university department, cream brick, stone half-basement, garden | seen 2023 [14] | high |
| 722 `..160` | the basement pub, "just three steps below street level" [13]; plum door with two small lites, pipe rails, dark board; just west of the canted bay. **Closed January 2026** [13]; its garden board is blank black in 2026-11 | stated, seen | high |
| 726 | dormitory only | seen | high |
| 728 `..159` | **no shop windows**: brown brick, sash, stone half-basement with sash windows | seen 2023 [14] | high |
| 728A | barber "in the basement level", known only by a modest red sign over the door, and a barber's pole [16]; the west part of the front | stated; place from MAP | high; place middling |
| 728 | Chinese restaurant; the east end | stated [1] MAP | that it is there high; door and level LOW |
| 730 `way/1235201680` | a university building since 2020 or later (the pharmacy closed in December 2020) | stated, seen | high |
| 736 `way/468538536` | coffee house at the east end of the car park, under its deck | stated [1] MAP; seen 2012, 2026-11 | high |
| 738 | Thai restaurant, next to it to the west, with an awning | stated [1] MAP; seen 2012, 2026-11 | high |
| 744 | the rest is an open car park with a concrete deck, no shops | seen | high |

So the generic shop windows that 704, 718 and 728 had were wrong, and they went (`ORD_TERRACE` in `tools/make_building_models.py`). 736 to 744 had one shop
window in the wrong place.

What the game does differently on purpose:
- **Nothing is really sunk.** The ground is one flat plane (`src/surface.js`, `src/ground.js`), so the lower shops cannot be walked down to. Doors and panes
  have their true depth and the pavement hides their feet; the area before them is walled and gated (chained at 722), with a dark floor. Real pits need the
  ground, the surface heights and the player to know them.
- Upper shops stand 1.44 m up, eight risers: 1.5 m is the most `tools/collision_steps.mjs` lets the player climb. The houses grew 0.95 m for it.
- 704 has the row houses' stone front and plain doorway, not its arched portal; 718, 722 and 726 are cream, 718 with its arched doorway, since 26 December 2026 (`cas-castle-722.md`).

- At night every pane of a shop told apart by `glassUnit()` or `glassTrade()` is lit together, with that shop's own (estimated) hours:
  `isGlassUnit()` in `src/citylights-windows.js`.
- Flower crates stand clear of the wall and the steps, or the bake takes them for part of the flight (`flowers()`).

NOT RESOLVED:
- 728's restaurant: which door, whether its floor is below the pavement, its board. Built as a half-basement door at the east end.
- The exact door of 728A along the front; whether steps lead down to it.
- Who has 722's basement since January 2026. 708's half-basement today.
- The exact bays of 736 and 738 (the map's points fit two bays and one), their boards, awning colours and rooms today.
- Order of door and window in every half-basement; all the dimensions; the fire balconies on the upper floors of 712 and 714 (seen, not built).

Further sources: [13] bu.edu/articles/2026/the-dugout-closes. [14] City of Boston, street sign inventory, field photos 2014 to 2026 (looked at only). [15] Wikimedia
Commons, "I NEED SPACE! (50800567928).jpg" (December 2020); "Dugout Cafe - panoramio.jpg", "BU Central station.JPG" (about 2012).
[16] bu.edu/articles/2019/university-barber-shop. MAP: OpenStreetMap, read through api.openstreetmap.org on 25 December 2026.
