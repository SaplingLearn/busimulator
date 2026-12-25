> Survey notes for the building detail pass, area `arena_fitrec`, written 22 December 2026 from public sources, the map and the
> code of that day. Line numbers of tools/make_building_models.py have moved since: search for the function names.
> The rulings in docs/plan-realism-pass.md win over these notes. READ: has a source. LOOK: seen in a photo. ESTIMATE: ours.
> **The arena and FitRec parts are out of date** (December 25): see `arena_fitrec_as_built.md`, which lists what here is wrong.

# Dossier: arena_fitrec (Agganis Arena 925, FitRec 915, Langsam Garage, 25 Buick St, one canopy)

For the builder. Code: `tools/make_building_models.py`, functions `landmark_arena` (7328), `_arena_flags` (7289),
`landmark_fitrec` (6954), `warren_fitrec_Ctx` / `_cut` / `_drum` (6933-7101), `landmark_garage` +
`lmb_garage_detail` (9188-9238). Your module: `tools/closeup/arena_fitrec.py`. Close allowance **55,000**.

**In one paragraph.** The massing is right, the skin is generic. The arena wears a hotel's facade (limestone
base with pointed arches, four storeys of small windows, 564 of them in triples) where the sources describe a
brick and precast bowl with no window band. Its barrel roof is a plain rectangle on a rounded plan, so all
four corners hang 7 to 9 m out over the sidewalks. FitRec has small punched windows where BU itself counts
"seven large south-facing windows", and a big front door in the wrong place. 25 Buick Street is drawn as a
glass office block and is a 1928 garage. Langsam's facade is brick and limestone and gets a concrete box with
painted holes and no way in for cars, although the map shows both drives.

Confidence words: **READ** (a source says it), **ESTIMATE**, **NOT RESOLVED**. "READ (search summary)" means
the page itself refused me (403 / 503) and I only saw the search engine's quotation of it: treat as weaker.

## Measured today (offline run of the generator, this commit)

| Building | mesh | detail | close |
|---|---|---|---|
| Arena | 3,977 | 14,560 | 0 |
| FitRec | 1,375 | 1,362 | 0 |
| Langsam | 42 | 1,128 | 0 |
| 25 Buick | 112 | 248 | 0 |
| Canopy | 272 | 0 | 0 |
| **Area** | **5,778** | **17,298 (ceiling)** | 0 |

Where the big numbers sit: arena `lmb_windows` 10,830 detail; ground-storey sills and keystones about 1,900
detail; pavilion `lmb_curtain` 1,470 detail; sign letters **2,060 on mesh** (one box per font pixel); roof
seams 1,102 on mesh; Langsam railing 1,080 detail (about 1,000 of it posts).

## Geometry you need (world metres: x east, z SOUTH; the generator's plan y = -z)

Storey lines now: arena -0.2 / 4.71 / 8.30 / 11.90 / 15.50, cornice to 15.8. FitRec -0.2 / 4.52 / 7.98 /
11.44 / 14.90, parapet 15.8; drum 0 / 5 / 10 / 15, crown 16.8. Langsam deck 3.5, parapet 4.4. Walls are drawn
0.3 m outside the outline (`wall_out`).

**Arena** outline 22 points. Long axis tilted 9 degrees.
| Wall | From - to (x, z) | Length | What is in front |
|---|---|---|---|
| South curve (8 facets, 9 to 14 m each) | (-891,-200) - (-807,-186) | 91 m | Comm Ave sidewalk; pavilion covers about 28 m of it |
| West | (-891,-200) - (-874,-309) | 110 m | Harry Agganis Way, footway 5 m off, road 11 m |
| East | (-807,-186) - (-791,-295) | 110 m | 8.6 to 10 m wide alley to FitRec, footway down the middle |
| North curve (8 facets) | (-798,-298) - (-865,-307) | 92 m | service drive at the NE; StuVi II 8.5 m off x -834..-853 |

Pavilion 28 x 12 m centred (-855.3,-182.2), 18.5 m high, canopy 4 m deeper at y 4.6 to 5.0.

**FitRec** front (Comm Ave) 79.1 m, (-686,-153) - (-764,-166), then a 1 m step and 10 m more to the drum.
East wall 54 m on Buick St (x -676..-686). West wall 80 m on the alley. North walls 71 + 34 + 10 m on the
Student Village court, all with mapped footways 6 to 9 m off, so all reachable.
Drum centre (-771.85,-183.54), outside radius 17.9, 11 facets of 2.28 m, doors in facets 4 and 5
(mid points (-786.5,-173.2), (-785.1,-171.5)).

**Langsam** 107.6 m south wall on Gardner St, 117.4 m north on Ashford St, 84 m east on Babcock St, 81 m west
on a side drive. **25 Buick** 55.1 x 47.4 m: west on Buick St, east on parking lot D, south on an alley,
north open. **Canopy** 36.3 x 5.3 m against StuVi II's west side, on Harry Agganis Way.

## 1. Every building

1. **`way/102384832`, Agganis Arena, 925 Commonwealth Ave.** landmark:arena, 2005, brick and precast.
   Now: rounded south and north ends in facets, limestone base with lancet arches, three brick storeys of
   windows, five raked flags, glass pavilion with canopy and name band, barrel roof, three dock boxes.
   Worst up close: the hotel facade; roof corners floating over the sidewalk and throwing a wrong shadow
   across the front; see-through pavilion cap; dock boxes pasted over arches; blank white pavilion at night.
   Items: 1, 2, 4, 5, 8, 10, 11, 13, 14.
2. **`way/102385045`, FitRec, 915 Commonwealth Ave.** landmark:fitrec, 2005, brick, stone and glass.
   Now: glazed ground storey, two storeys of small sash windows, glazed top storey, and the rotunda (built:
   OPEN-ITEMS (g)3 is done, ignore its "NOT APPLIED"). Worst up close: house-size sash windows on a gym; a
   generic door with a stone frame and little canopy in the middle of the front; the ground glazing is paint
   with nothing standing proud; the drum's brick is flat red with no courses; the drum is an empty dark room.
   Items: 3, 6, 7, 9, 12, 14.
3. **`way/1026274040`, Langsam Garage, 142 Gardner St** (the field on it is 278 Babcock St). landmark:garage,
   2013, one level. Now: tan brick paint, black painted openings, blank concrete parapet, pipe rail.
   Worst up close: holes with no depth, no vehicle entrance, wrong finishes, pitch dark at night. Item: 15.
4. **`way/29888004`, 25 Buick St.** generic glass, four storeys. Now: a blue curtain wall on all four sides
   with a stone-framed door. **Wrong building**: 1928, B+3, 59 ft, used for academic, admin and parking.
   Worst up close: everything; it is the only 1990s glass box in an auto-row block. Item: 16.
5. **`way/1284919694`, unnamed canopy** beside StuVi II (OSM building=roof). Now: 0.45 m slab at 4.1 m on
   square posts every 3.5 m. Worst up close: bare posts, no joint, drain or lamp, posts axis-aligned to the
   map instead of to the slab. Item: 17.

## 2. Work list, most noticeable first

| Building | Items (close triangles) | Total |
|---|---|---|
| Arena | 2: 8,900; 4: 2,900; 5: 3,300; 8: 1,500; 10: 1,000; 11: 3,900; 13: 800; 14: 1,300 | 23,600 |
| FitRec | 3: 2,400; 6: 1,500; 7: 3,400; 9: 5,400; 12: 1,700; 14: 1,400 | 15,800 |
| Langsam | 15 | 6,000 |
| 25 Buick | 16 | 5,000 |
| Canopy | 17 | 500 |
| Moved | existing detail pieces that move to close and stay (section 3) | 1,800 |
| Reserve | second look, night fixes; spend it on the arena's and FitRec's ground storeys | 2,300 |
| **Area** | | **55,000** |

Mesh: +1,480 of new silhouette and real openings, -1,460 from merging the sign, -1,102 from moving the seams.

**1. Clip the arena roof to its walls** (`landmark_arena`, the vault). mesh, about +450.
The vault is `obb` minus 3 m. Its corners stand at (-869,-317), (-790,-304), (-890,-189), (-811,-176): 8.7,
8.9, 7.2 and 7.1 m OUTSIDE the wall. Rebuild it on `offset_ring(ring_o, -2.5)`: same crown line (20.3 m, READ
67 ft, IMPNF table 3-2), same height as a function of the distance across, each strip clipped to the ring, and
a metal curb wall of varying height down to 15.8 along the ring's 22 edges. Eight roof trusses 2.4 m deep at
the ends, 7.3 m in the middle: a shallow crown (READ, b5/05). Move the seams to `mesh.detail` (1,102), clipped
the same way. The rooftop unit at (-791,-290) also hangs outside the wall: place units inside the ring.

**2. Take the hotel off the arena** (`landmark_arena`, `v.levels`, `v.bands`, `lmb_storeys` calls). 8,900 close.
Facts: red brick in decorative patterns plus precast panels, "no window band at the bowl", north and south
fronts fully curved (READ, b5/04 and 05); 2 levels below grade + 3 above, 67 ft (READ, IMPNF); glazed shops at
the foot of the Comm Ave front, extent NOT RESOLVED; flags hang "between window bays" (survey photo note), so
the south front does have windows. Built: four storeys, lancet arches, windows on all sides: no source.
The contract protects storey and opening counts "applied from the survey"; these were not. Do this:
  - Three storeys: lines 5.0 / 10.2 / 15.5 (ESTIMATE split). The eave stays.
  - South curve outside the pavilion (about 63 m, 15 bays of 4.2 m): ground storey = shop glazing between brick
    piers 0.9 m wide on granite bases (`storefront`, transom at 3.0, plain awning on every third bay; not
    where a flag hangs). 15 x 230 = 3,400. Upper two storeys: one 2.4 x 3.2 m fixed window a bay, 0.12 m deep,
    precast sill and soldier-course head (ESTIMATE form). 30 x 75 = 2,250.
  - West, east and north walls: blank brick above a 1.0 m precast base. Every 8.4 m a pier strip 0.6 wide and
    0.08 proud; between them one recessed brick panel per upper storey with a raised soldier border
    ("decorative patterns" READ, the pattern itself NOT RESOLVED, so keep it a plain border). 37 bays x 63 =
    2,350. Windows only at the north curve's west half, ground and second storey, 6 bays (offices in the
    "north end of Agganis Arena": READ, BU 2016 project sheet; count ESTIMATE). 500.
  - Movement joints 12 mm at every second strip: 400 with the base course sweep.
  For blank brick use a plain material whose name ends in `_brick` (the new surface shader then draws real
  bricks), tinted to match `facade_0`. Do not use `wall_brick`: the shader maps it to OLD brick.
  detail: coarse frames and sills for the new openings only, at most 2,500; the old 12,700 go.

**3. FitRec: seven large gym windows on the Comm Ave front** (`landmark_fitrec`). mesh +200, close 2,400.
"seven large south-facing windows" of the gym (READ, BU CPO Intersession Projects 2016, item 3); "south-facing
windows in the gymnasiums control solar glare through the use of horizontal frit on the glass" and "large
expanses of glazing ... visibility into interior spaces" (READ, buildings.com 2006). Which storey: NOT
RESOLVED; put them across the two brick storeys (ESTIMATE). On the 79.1 m wall: seven openings 6.4 wide,
y 5.3 to 10.9, at 10.6 m centres, which leaves 4.5 m of brick at each end. The wall there is blank brick quads round real holes,
glass `glass_dark` 0.15 behind the face with four reveals. Close: `fixed` frame with 3 mullions and 3
transoms, precast sill with drip, precast lintel 0.45 high, eight thin frit lines per light band (pale, 12 mm,
2 triangles each, 24 a window). 7 x 340. Night: one cool lit plate a window, off 23:00. Remove the 50 sash
windows and their share of the building's 666 detail triangles of trim on this wall only (item 9 has the rest).

**4. Arena pavilion: soffits, curtain wall, night** 2,900 close, mesh +20.
  - The cap box (18.5 to 19.7) has no underside: pass `bottom=True`. Add a 0.6 m overhang soffit, panel joints.
  - Caps on every painted mullion for all four tiers, standing 0.10 out AND in front of the lit plates (which
    stand at 0.12 to 0.15): today mullions stop at tier 2, so at night tiers 3 and 4 are a blank white slab.
    Lobby 27 uprights + 1 transom, upper tiers 19 uprights + 1 transom each on the front, 8 + 1 on each side:
    1,000. A 0.6 m spandrel cap at y 5.5, 10.0, 14.5 breaks the slab. Sources describe entrances "entirely
    glass" (READ), lit 3000 to 3500 K, even, "no floor banding" (b5/07): keep the spandrels thin.
  - Canopy (26 x 4 m, y 4.6): 0.4 m channel fascia, soffit panels 1.3 m, ten recessed downlights 0.18 round,
    drip edge, four rods to the wall at y 6.5: 700.
  - Doors: three glazed pairs, 0.91 x 2.4 leaves, 0.10 stiles, pull handles, closers, kick plates, granite mat
    recess, 0.45 m sidelights, blank header panel (`kit.door`, style "alum"): 1,200.

**5. Arena loading and garage entrance at the north-east** mesh +150, close 3,300.
The service drive in `ground.json` ends exactly at the north-east curve, (-809,-306). Loading is at the
NORTH-EAST with two bays 10 ft 8 in x 7 ft 8 in (3.25 x 2.34 m) with dock levellers and one 14 x 14 ft
(4.27 m square) with a ramp to the floor (READ, promoter's guide, b5/04); the garage is entered "behind
building via Buick St or Agganis Way", clearance 6 ft 6 in = 1.98 m (READ, BU parking list). So:
  - Delete the three black boxes and hoods on the west wall. Put the bays on the facets from (-805,-303) to
    (-824,-312): the two dock doors with sills at 1.2 m, the 4.27 m one at grade, and one garage mouth 6.0 m
    wide x 2.5 m high (ESTIMATE size and place) recessed 1.5 m, dark, floor sloping down.
  - Sectional doors (0.53 m panels, two window lights in one panel), steel angle jambs, dock seals 0.15 m,
    leveller lips, rubber bumpers, two dock lamps, roll-up housing, a staff door up four steps with a pipe
    rail, wall packs, blank sign panels, clearance bar with a plain striped tube, 6 bollards (mesh).
  - Night: garage mouth dark with a cool spill (b5/07).

**6. FitRec entrance in the drum** 1,500 close. "The entrance is a rotunda at the hub of two spokes", visitors
enter at the middle level (READ, BU Bridge 1 Apr 2005). Two pairs of glazed doors in facets 4 and 5 exist as
black slabs. Give them `kit.door` leaves, a 0.6 m stone-framed opening reveal, header, mat, push-plate post
(0.2 m square, 1.0 high, on mesh), a recessed ceiling with four downlights at y 4.3. No canopy: a "glass
canopy" appears only in a search summary with no place given, NOT RESOLVED.
**Then remove the generic door** in the middle of the 79 m front (`v.door = False`): it is an invention, 3.4 m
high with a stone frame. Fire exits there: one flush glazed pair inside the glazing, no canopy.

**7. The rotunda's room** (`warren_fitrec_drum`) 3,400 close. It is the best view on the block and is empty.
  - "a 35-foot climbing wall in the center of a two-story rotunda", the walkway curves round it (READ, BU
    Bridge). Built 9 m high against the back. Keep it, bring its foot 4 m forward so it stands free, and give
    it panel joints at 1.2 m, 150 holds (6 triangles, five colours), six ropes, a matted floor: 1,600.
  - The indoor track "hugs the curving glass wall", four lanes, with "views of Commonwealth Avenue, the
    rotunda and the four-court gym"; "exercise machines looking out over Commonwealth Avenue" (READ, BU
    Bridge; that this glass is the drum's is an ESTIMATE). Upper glazed storey: slab edge, 1.07 m rail 0.4 m
    inside the glass, three lane lines on the floor. Lower: nine plain treadmill shapes 1.5 m inside: 1,000.
  - Ceiling: 20 round lamps, two ring beams 0.3 deep: 500. Lining 300.
  Night plates stand 0.12 m INSIDE the glass and hide all of this after dark: move them to the ceiling and the
  back wall so the climbing wall is seen lit (about 4000 K, b5/07).

**8. Arena top and courses** 1,500 close. `cornice_profile(h=1.0, d=0.45)` along all 22 edges at y 14.8, coping
with joints every 3.0 m, four overflow scuppers a long side; two precast string courses at the storey lines
(sweep, 0.45 high, 0.08 proud, sloped top) in place of today's flat 0.18 m boxes, which stay on mesh.

**9. FitRec glazing and the other walls** 5,400 close.
  - Ground storey, all sides: aluminium caps on the painted mullions (3 per 3.2 m bay), transom, head channel,
    sill rail on the granite plinth: front 25 bays, Buick St 17, north 36, alley 25: 2,000.
  - Top glazed storey: uprights only, front and Buick St: 300.
  - Sash windows left on the east, north and alley walls (storeys 1 and 2, 1.15 m wide, B_BRICK 41-87 px):
    replace the house sash with fixed two-light frames, flat lintels, sloped sills. Storey 1 full, storey 2
    cheap: 1,900.
  - Cornice and coping 500; pilaster-width brick joints and one string course at 11.44: 400.
  - "Square feet of metal panel siding: 100,000" for the project (READ, BU Bridge; where NOT RESOLVED): use
    panel joints on the plant screen only: 300.

**10. Arena flags** (`_arena_flags`) 1,000 close. Count NOT RESOLVED after 18 attempts: keep five. Round poles
(6 sides, 0.06 tapering to 0.035), ball end, socket with four bolts, halyard cleat, banner with a sleeve, hem
rod and one slight fold, both faces. Plain crimson, blue, green (READ, survey photo note). 5 x 200.

**11. Arena service pieces** 3,900 close. East alley and north: 5 hollow-metal double doors (0.91 leaves, panic
hardware side blank, closer, wall pack, threshold) 5 x 260; low garage louvres 3.0 x 0.8 m every second bay on
the east wall (garage beneath, READ; louvres ESTIMATE) 8 x 60; two fire department connections, standpipe
sign blank, hose bibs, conduit runs, two electric cabinets, gas set behind bollards: 1,300.
Pavilion side returns, corner posts, base flashing and brick returns: 800.

**12. FitRec drum wall and glazing** 1,700 close. Brick in the `_brick` material above; precast base with a wash,
band at 2.9 with a drip, soldier course under the sill band, joints at facet edges, two lamps by the doors,
blank number plate: 800. Glazing: caps at each facet edge and mid facet, head and sill channels, transoms on
the real curve so the ends meet: 900.

**13. The statue** mesh 60, close 800. Life-size bronze standing figure, "at the corner of Commonwealth Avenue
and Harry Agganis Way" (READ, Wikipedia; SABR agrees; exact spot NOT RESOLVED). Plain figure, no face detail,
no lettering, blank plaque, on a granite plinth 0.9 x 0.9 x 1.0 m. Free ground at (-883.7,-189.9)
[-71.118254, 42.351708], 2.4 m off the wall, clear of the footway (edge 4.6 m off). Entrance corner stays as
built: see section 5.

**14. Roofs from above** 2,700 close + arena seams on detail. Arena: seam clips, two plant units inside the
ring with duct and curb, hatch, ladder up the curb: 1,300. FitRec: 1,400 for the big flat roof (now a grey
field): two louvred housings, ducts, ten mushroom fans, hatch, walkway pads (generic, ESTIMATE).

**15. Langsam Garage** 6,000 close, mesh +600. Facts: "brick and limestone facade finishes" (READ, PCI project
page), "a facade built of bricks made in Maine", 416 precast pieces, "open-air structure" with no fans, LED
lights (READ, BU Today 2013), one level, 322 cars, clearance 8 ft 2 in = 2.49 m (READ), "iconic entry gate"
to the field (READ (search summary), form NOT RESOLVED). Brick colour NOT RESOLVED: use the campus red
(ESTIMATE); limestone for sills, band and coping.
  - **Two vehicle openings on the west wall**: the drives in `ground.json` run into it at (-1239,-396)
    [-71.122577, 42.353561] and (-1236,-413) [-71.122541, 42.353714], and the kerb cut is already drawn. Each
    3.6 m wide x 2.6 m high: recess 2 m, limestone jambs, clearance bar at 2.49, gate arm and ticket post on an
    island, bollards, ramp slab, "P" pictogram, plain arrow panels: 2 x 450.
  - Real openings instead of paint: 4.4 x 1.4 m at 6.0 m centres, sill at 0.9, reveals 0.30, dark back and a
    lit strip on the ceiling, two guard cables. Sides S 18, N 19, E 13, W 11 openings. mesh about 9 a piece;
    close: limestone sill, soldier head, cables, mesh panel frame, 55 each = 3,350.
  - Base course, limestone band at deck level, coping with joints: 650. Parapet stays.
  - Entry gate to the field: a generic one (two brick piers 0.9 m square, 3.2 m high, limestone caps, plain
    steel leaves) at the Babcock / Ashford corner, the site's named corner (READ); its place ESTIMATE: 500.
  - Standpipe, two staff doors, wall packs, drains, vents: 600.
  - Night: lit_cool strips behind every opening; today it is black at 21:00.
  The field, stands and netting belong to another layer: keep the deck at 3.5 m and plain.

**16. 25 Buick Street** 5,000 close. "25 Buick Street, 1928, B+3, 59 ft, 124,698 gsf, uses ACD, ADM, PKG" (READ,
IMPNF 2023-2033 table 3-2); BU parking list: "Buick Street Garage & Lot (D), 25 Buick Street" (READ);
"auto-row generation" (b5/04). Facade material and layout NOT RESOLVED.
  - Outside your functions, one line each, list them in your report: add `"way/29888004": "auto"` to
    `ORD_TYPE_BY_ID` (16014), remove it from the glass list (3236), and `"way/29888004": 18.0` in
    `ORD_HEIGHTS` (16137, F, B+3, 59 ft). That gives showroom storey, steel sash, cream piers and parapet.
    The type would then draw FOUR storeys (`ord_storeys` divides by 4.2 m); the filing says three above grade,
    and 124,698 gsf over a 28,100 sq ft footprint fits basement + 3, not OSM's 4 levels. So also set its
    `o["n_up"] = 2` in `ord_conf_auto` (16593), next to Fuller's.
    The type picks red or buff brick by seed: fine, it is generic.
  - Close: steel sash with one vent each on the west and south fronts (`kit.steel_sash`), cheaper on the east
    and north: 3,000. One garage door 5.5 x 3.2 m on the EAST wall facing lot D near (-601,-211) (the drives of
    lot D pass there; ESTIMATE) with rails, bumper guards and a clearance bar: 600. Entrance on Buick St: pair
    of doors, transom, stone surround, step: 600. Downspouts, meters, vents, fire connection: 500. Coping: 300.
  - Night: `use` stays an office and garage mix; ground floor on the east dim and cool.

**17. The canopy by StuVi II** 500 close. Leave the slab. Column base plates and caps, soffit joints at every
column, six flat lamps, a drip edge, one rainwater pipe at each end. Align the posts with the slab
(`build_canopy` uses the axis (1, 0): outside your area, one-line change `eu` of the longest edge).

## 3. Pieces to move from detail to close (or drop)

| Function | What | Triangles | Do |
|---|---|---|---|
| `landmark_arena` `lmb_windows` | frames and sills of 564 windows | 10,830 | drop with item 2 |
| `landmark_arena` B_HOTEL_BASE loop | sills, keystones | about 1,900 | drop with item 2 |
| `landmark_arena` pavilion | `warren_doors` | 166 | close (replaced) |
| `landmark_arena` pavilion | `lmb_curtain`, tiers 0 to 2 | 1,470 | uprights stay, transoms and base rail to close |
| `_arena_flags` | plates, collars | 110 | close |
| `lmb_garage_detail` | about 168 rail posts | 1,000 | every second post stays, half to close |
| `warren_fitrec_drum` | doors, head mullions, transoms | about 230 | close |
| FitRec body | window trim | 666 | storey 2 and front drop, rest close |
| FitRec, 25 Buick | roof vents, grilles, unit, hatch (`blk_*`) | 210 each | close |

Detail after the pass: about 6,000 plus whatever the auto type gives 25 Buick, well under the 17,298 ceiling,
with the 1,102 roof seams counted in. Mesh: merge the sign's font pixels into runs (`sign_text`, used only
here: 2,060 to about 600).

## 4. Defects in what is built now

Camera lines: `node tools/shoot.cjs <port> <out> "<name>=view=street&..."` with hour 13 unless noted.

1. **Roof corners in the air**, all four, with a bar of dark metal across the sky and a wrong diagonal shadow on
   the front. South-east: `lng=-71.117697&lat=42.351349&yaw=0&eye=1.7&pitch=14`. North-east:
   `lng=-71.117174&lat=42.352806&yaw=-170&eye=1.7&pitch=24`. From above:
   `lng=-71.117113&lat=42.351169&yaw=0&eye=60&pitch=-35`.
2. **Rooftop unit outside the wall** at (-791,-290): computed, same north-east view.
3. **Pavilion cap open underneath**, sky between it and the glass:
   `lng=-71.117989&lat=42.351511&yaw=-20&eye=1.7&pitch=40`.
4. **Pavilion at night**: blank white upper tiers, mullions end in mid-pane, name letters stay dark although
   they have lit quads (cause not found): `lng=-71.117697&lat=42.351349&yaw=0&eye=1.7&pitch=14&hour=21`.
5. **Dock boxes on the arches**: flat black panes 6 cm off the wall, cutting two arches in half, hoods on
   nothing: `lng=-71.118415&lat=42.352356&yaw=-99&eye=1.7&pitch=6`.
6. **Drum brick without bricks** next to walls that have them, and dark empty room:
   `lng=-71.117144&lat=42.351475&yaw=-45&eye=1.7&pitch=16`.
7. **FitRec plinth ends do not meet** at the south-west corner by the alley; a sliver of wall shows between:
   `lng=-71.117247&lat=42.351601&yaw=8&eye=1.7&pitch=8` (right edge).
8. **FitRec generic door**: black slab, stone frame taller than the glazing's transom, tiny canopy:
   `lng=-71.116329&lat=42.351406&yaw=-9.1&eye=1.7&pitch=6`.
9. **Ground glazing with no relief** on FitRec and 25 Buick:
   `lng=-71.116748&lat=42.351439&yaw=-20&eye=1.7&pitch=2`.
10. **Langsam**: kerb cut leads to a solid wall: `lng=-71.122784&lat=42.353597&yaw=-99&eye=1.7&pitch=4`.
11. **Lit panes on 25 Buick** float across mullions and stand under the door canopy (goes with item 16):
    `lng=-71.115677&lat=42.351996&yaw=-99&eye=1.7&pitch=14&hour=21`.

Not checked in a picture: the arena's north curve up close, FitRec's north court walls, Langsam's north and east
sides, 25 Buick's north and east sides (built by the same code as the sides I saw).

## 5. What stays unresolved, and what to do instead

- **Which corner the arena entrance is on** (OPEN-ITEMS (g)8). The pavilion is not at either corner: it stands
  just west of the middle of the front. Main entrance and box office at the SOUTH-EAST (READ, promoter's
  guide); statue at the Harry Agganis Way corner, the south-west (READ). The two do not contradict each other.
  Do not move the pavilion without a photo. Do add a plain glazed exit pair in the last south facet by the
  alley, (-811,-184), as part of item 2's shop glazing.
- **Flag count** (g)10: keep five, one per facet. **Brick patterns**: plain soldier borders. **Shops**: blank
  sign panels, no names. **Murals** in the entry plaza: leave out. **Marquee**: none.
- **"No gap" between arena and FitRec** (b5/08b) against an 8.6 m alley with a footway in OSM: keep the alley.
- **FitRec's window storey, the frit pitch, metal siding, and where the pool plant is**: as in items 3 and 9.
- **Langsam**: brick colour, entry gate form, which drive is the way in, railing or netting on the field.
- **25 Buick**: material, bays, door and garage door places. Generic auto-row type; say so in the comment.
- **Canopy**: who owns it and what it shelters is unknown. Keep it plain.
- **OPEN-ITEMS status**: (g)3 rotunda is BUILT. (g)8 and (g)10 are still open.

## Sources used beyond the repo's survey

- BU IMPNF 2023-2033, table 3-2: https://www.bu.edu/community/files/2022/11/2023-2033-BU-CRC-IMPNF.pdf
- BU parking list: https://www.bu.edu/transportation/parking/lots-locations/
- BU CPO Intersession Projects 2016: https://www.bu.edu/cpo/files/2016/12/Intersession-Projects-2016.pdf
- BU Bridge, 1 Apr 2005: https://www.bu.edu/bridge/archive/2005/04-01/architect.html
- buildings.com: https://www.buildings.com/industry-news/article/10193084/boston-university-fitness-recreation-center-agganis-arena-boston-ma
- BU Today 2013, New Balance Field: https://www.bu.edu/today/2013/the-games-begin-on-new-balance-field
- PCI project page: https://www.pci.org/PCI/Project_Resources/Project_Profile/Project_Profile_Details.aspx?ID=221528
- Wikipedia, Agganis Arena (statue): https://en.wikipedia.org/wiki/Agganis_Arena
- Refused (403 / 503 / too large): Athletic Business, Penn State theses, Peckham, promoter's guide PDF.
