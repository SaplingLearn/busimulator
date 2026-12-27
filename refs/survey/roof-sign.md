# The CITGO sign over Kenmore Square

Written 27 December 2026 for `tools/closeup/roof_sign.py` (steel, black trays) and `src/roof-sign.js` (faces, light, sequence).
The owner decided on 27 December 2026 that this one sign is built as it really is, name and all; every other sign keeps the rule of `CLAUDE.md`.
STATED: in a text or a drawing. LOOK: read off a photograph, for looking and for rough placing only; nothing of any photograph or logo file is
in the game, the shapes are drawn by hand. FIT: worked out from five photographs, below. ESTIMATE: ours.

## Sources

- [BLC] Boston Landmarks Commission, study report on the sign, draft of 2018, 51 pages: size, steel, colours, light, sequence, a drawing with dimensions
  (figure 2.2.2), a drawing of the graphics (2.2.1), the paint standard (3.1.1).
  https://www.bostonpreservation.org/sites/default/files/2018-11/citgo_sign_subcommittee_final_draft-.pdf
- [CITY] https://www.boston.gov/news/familiar-glow-returns-kenmore-square (December 2026)
- [BU] https://www.bu.edu/articles/2026/citgo-sign-boston-skyline/ (20 November 2026)
- [CBS] https://www.cbsnews.com/boston/news/citgo-sign-move-boston-letters/ (May 2026)
- [WIKI] https://en.wikipedia.org/wiki/Boston_Citgo_sign
- [B25] https://www.boston25news.com/news/local/some-lights-already-out-bostons-newly-restored-citgo-sign/JCPSE4EJP5CNTFIL3JVAJCQDGU/ (December 2026)
- Wikimedia Commons, 2026: `Whoop headquarters and new Citgo sign frame September 2026.jpg`, `New Citgo sign frame September 2026.jpg` (the bare
  steel), `Boston Citgo sign west side September 2026.jpg`, `Boston Citgo sign east side September 2026.jpg` (half built),
  `Reconstructed Boston Citgo sign December 2026 1.jpg` and `2.jpg` (finished, lit, in the middle of the sequence); before the move:
  `Boston Citgo sign.jpg` (June 2025), `Citgo Sign - Kenmore Square (54923556437).jpg` (November 2025), `Citgo Sign Profile.JPG` (2008)

## What it is

| | | |
|---|---|---|
| Place | on 650 to 656 Beacon Street (address 660), "30 feet higher and 120 feet farther east" than until May 2026 | STATED [CITY, BU, CBS]; 130 ft in the approval [WIKI] |
| | middle at x 949.8, z 70.3 (15 m behind the street front, 11 m from the block's west edge) | FIT, within about 1 m |
| Height | lower edge 44.6 m, upper edge 62.9 m above the street | FIT, within about 1 m |
| Faces | two, back to back, 60 by 60 ft, round corners, 9 ft 4 in apart | STATED [BLC] |
| | the east face looks to 69 degrees, the west face to 249: along the street, square to the block | FIT 68, within 2 |
| White | enamelled steel, black border | STATED, LOOK |
| Triangle | equal sides, 41 ft high, an apex that stands out "a few feet": left slope orange-red, lower one medium red, right one dark red | STATED; 0.9 m out is an ESTIMATE |
| Letters | CITGO, blue, 11 ft high, raised, together as wide as the triangle | STATED; widths, gaps and their place LOOK |
| Rows of light | 39 level ones on the white, one round the edge; 18 triangles inside each other; upright ones on the letters: C 17, I 5, T 5 and 5 level ones in its bar, G 20, O 22 | STATED [BLC] |
| Hours | dusk to midnight | STATED [BLC, WIKI] |
| Steel | upright part 50 ft long inside the faces, a walkway at every level, open ends; below, it draws in and stands on spread legs; five beams over the top | LOOK, length FIT and as in the old drawing |
| Work platforms | two long ones hanging under the faces | LOOK (September and December 2026) |
| Name plate | "Kenmore Square", dark on light, under the left half of the east face, softly lit | LOOK (November and December 2026) |

The [BLC] text gives the faces as "293 degrees magnetic and 113 degrees magnetic". Every photograph contradicts that and the same report says
"northeast-to-southwest"; read anticlockwise the two numbers are 67 and 247, which fits.

## The sequence

STATED [BLC]: 28 seconds. All on. The blue letters stay on throughout. The white rows go out from the bottom to the top, then come on again from the
top to the bottom. The red triangles go out from the outermost to the innermost, then come on from the innermost to the outermost. Then all but
the letters goes dark and comes back twice. The edge line stays on but for those two moments. The photographs of December 2026 fit this
(letters, edge and triangle lit, the lower half of the white dark).

ESTIMATE: how the 28 s are shared out (`STEPS` in `src/roof-sign.js`): 2 s all on, 6 s and 6 s for the white, 3.6 s and 3.6 s for the red, two dark
moments of half a second, short rests between.

## The fit

Five photographs of 2026 with a rough place in their description and a known focal length. The corners of 660, of the white block and of its roof
slab, with the heights the game gives them, fixed each camera; the four corners of the sign's faces or of its steel then gave its middle, its turn
and its height, least squares over all five. Left over: at most 10 pixels in pictures 1,920 wide, mostly under 3. The heights hang on
those of the block below (100 ft STATED for its roof).
Check: 41 ft over the old roof (about 23 m, ESTIMATE) and 30 ft more give 44.7 m for the lower edge.

## NOT RESOLVED

1. The published height of the new sign above the street, and the drawings of the new steel (one report: a "90-foot" truss). The number and place of
   its members below the faces are thinned out and read off photographs.
2. The timing inside the 28 s, and whether the control of 2026 still runs exactly this sequence. A film of half a minute settles both.
3. Whether it is dark after midnight today: one photograph of the finished sign lit carries a camera time of 05:44 on 12 December 2026 (which may
   be set to another time zone). Built dark after midnight, as published.
4. Whether the west face has a plate under it as well, and what it says. None is built there.
5. Exact paint shades of 2026. By eye, from the Pantone numbers in [BLC] (286 blue; 158, 185, 187 for the triangle) and photographs.
6. A few lamps were already out in December 2026 [B25]: not shown.
