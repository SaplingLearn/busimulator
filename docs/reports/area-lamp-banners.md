# Banners on the lamp posts: finished

Finished on 27 December 2026. What hangs there in reality, with sources: `refs/survey/lamp-banners.md`.

## What was done
- 112 lamp posts from Kenmore Square to just past Packard's Corner carry a pair of printed cloths, 0.79 x 1.52 m each, one either side of
  the post. A pair is one picture and reads the same from both directions, never mirrored.
- Eight pairs. Five bright ones (BIG IDEAS, SUNNY DAYS OUTSIDE, SEEING THE WORLD, THE HOME TEAM, CENTER STAGE, each under a yellow
  ALL FOR): people among drawings on the left, slanted white words on the right, on turquoise, orange, violet and pink. One red pair
  in three versions: CAMPUS AVENUE in coloured rows on the left, SCHOOL OF THE ARTS, OF IDEAS or OF SCIENCE between white rules on the right.
- Along each sidewalk every third post is red and no two neighbours are alike (`chooseBanners` in `src/banner-art.js`).
- One post in five stays bare: those standing deepest in a tree (`bannerShare` in `src/citylights.js`).
- The unfinished changes in `src/trees/forest.js` and `src/trees/shade.js` were for the trees: a crown that is pruned round a lantern is now
  pruned round that post's banners too. The height comes from `cityLights.bannerY`. Kept.
- The long hair in the drawings was finished already. This last run added no code, only checks and this report.

## The sheet, for the campus map signs
`streetPrints()` in `src/street-prints.js` returns one shared texture of 1536 x 1024 pixels, painted at the start by our own code.
- Free: `FREE.bottom` = [0, 780, 1536, 244] and `FREE.strip` = [1456, 80, 80, 700], as [x, y, w, h] in pixels from the top left.
- To use one: write a painter `paint(g)` and add it to `PAINTERS`; take its corners from `uvOf([x, y, w, h])`; keep `PAD` (6) pixels of the
  print's own colour round it; take what you use out of `FREE`.
- Capitals without a font: `write(g, text, x, y, height, color, options)` and `textWidth()` in `src/print-letters.js`. Letters and spaces only, no digits.
- Plain parts in the same mesh put their uv on `PLAIN`, a white spot, and keep their vertex colours.

## Certain and estimated
- Read or seen in sources: size, two to a post, both sides printed, the two families, their colours and arrangement, the mix along the street.
- Estimated: lower hem at 4.3 m (from the arm's height in a photograph). Which design hangs on which post and the bare fifth are our choice.
- NOT RESOLVED: whether the bright set still hangs in 2026, how far west they reach today, any banners of the city or a business
  association at Kenmore (no source, none built). The full list is in the survey note.

## Looked at
Every design at 7 m, some from both sides; 25 and 70 m; 13:00 and 21:00; from 14 and 45 m up. The words read from the sidewalk, at night by the light
of the lamps. In the gaps between trees the colours can be told apart far down the street.
Flicker, with the camera creeping 2 cm a picture (mean change of a colour value out of 255, on one post): 0.26 at 15 m, 0.06 at 40 m, 0.14 at 80 m;
without the smaller copies of the texture 0.61, 0.14 and 0.16. Software drawing only, no real graphics card.

Weak spots: where a street tree stands a few metres before a post it still covers the banner from that side (seen at x 463, z 43).
The violet rows on the red cloth are hard to read, as on the real ones.

## Budgets, high preset (`tools/busy_views.cjs`, calls / triangles)
Before is `campus-round-six` with the same bakes.

| View | Before | After |
|---|---|---|
| Kenmore west, 18:00 | 68 / 433,300 | 68 / 433,410 |
| Kenmore east, 18:00 | 59 / 321,160 | 59 / 321,282 |
| Bridge east, 17:30 | 67 / 387,698 | 67 / 387,738 |
| Packard's Corner, 17:30 | 62 / 447,802 | 62 / 447,852 |
| Blandford east, 18:00 | 66 / 348,769 | 66 / 348,819 |
| Blandford west, 18:00 | 68 / 436,340 | 68 / 436,444 |
| Marsh Plaza east, 13:00 | 61 / 342,971 | 61 / 343,063 |
| Student union, 13:00 | 62 / 420,530 | 62 / 420,612 |
| Bay State Road, 15:00 | 49 / 290,185 | 49 / 290,193 |
| From 90 m up, 13:00 | 54 / 442,981 | 54 / 442,995 |

No new draw call, at most 122 triangles more. The views with over 62 calls had them before.

## Tests
Every part of `npm test` was run on fresh bakes, each on its own so that one failure does not hide the rest. `npm test` as a whole
exits with 1, because five parts fail. The same five fail with the same messages on `campus-round-six` without this branch:

| Test | Exit | What fails |
|---|---|---|
| `test_cover` | 1 | a trunk within 1.4 m of something solid at 181.5, 121.9 |
| `test_doors` | 1 | 21 doors without a free spot before them |
| `test_interiors` | 1 | 3 of 6688: two front doors of way/1189678818, the front door of way/1189253161 |
| `test_traffic` | 1 | BU Bridge: one vehicle stuck over 120 s |
| `test_flow` | 1 | four turns over sidewalks or islands: 2392, 2741, 3433, 3434 |
| all others, `test_banners` and `robot --check` among them | 0 | |

Robot near posts: `--near 885,130,60` exit 0, `--near 463,43,60` exit 0, nothing of the worst kind.

## For the merge
- The banners need no bake: the sheet is painted when the game starts.
- The generated files on this branch are older than the sources of `campus-round-six`. Before baking, `test_collision` and `test_occlusion` failed; after
  it both pass. Run `buildings`, `ground:patch`, `roadnet`, `records`, `collision`, `cover`, `beyond`, `streets`.
- `npm run interiors` stops with exit 1 and writes nothing: way/29591283 has no entry, and in way/1189678818 a wash room lies outside
  the building. Both come from `campus-round-six`. The insides tested here are therefore the older ones. Not touched.

## Not done
- No banners for winter: the city takes them down from 15 December to 15 March, ours hang all year.
- Not looked at on a real graphics card or in Firefox.
