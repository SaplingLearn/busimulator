# Sidewalk paving of the avenue, and the garage's way in at Questrom (December 2026)

In the code: `src/questrom-walks.js` (outlines, beds, benches, ramp), `tools/streets/parts/questrom_beds.mjs`
(granite rims and plants), `tools/closeup/questrom_garage.py` (the bay, its ramp and what stands in it).

Sources, all for looking only: the state's air photos (MassGIS orthophotos 2021, 2023, 2025, 15 cm a pixel; the
places below were read off the 2023 one, about 0.3 m either way), openly licensed photos of street signs taken in
2025 and 2026 that show the walk and the garage behind them, the City of Boston's sidewalk inventory (material codes
of 2011), OpenStreetMap, and the published clearance of the garage (6 ft 8 in). Nothing is from Google's 3D view.

## What the walks are made of

World metres, x east, z south. N, S: side of Commonwealth Avenue. "In the game": what is painted now.

| Side, x from..to | Material | Width, pattern, colour | Confidence | In the game |
|---|---|---|---|---|
| N 576..681, Questrom | red brick | kerb to wall; running bond, muted red with single dark bricks; granite slabs 0.45 m behind the kerb; two pairs of pale stone bands before the main door; three long planted beds in granite rims | high | new |
| Silber Way, east side, z 15..62 | red brick | kerb to wall, the same slabs at the kerb; lawn with shrubs at the corner | high | new |
| Silber Way, west side | concrete | small tree pits | high | as before |
| S 568..679, plaza opposite Questrom | red brick | kerb to wall and over the whole plaza; ends in a straight line at x 679 | high | new |
| S 679..776 | concrete | brick strip 0.5 at the kerb | high | strip new |
| N 681..790, the former hotel and KCB | concrete, brick panels | - | - | not this survey's |
| N 547..565 | concrete | thin brick strip at the kerb | medium | strip new |
| N 435..530 | brick strip and beds, about 4 m, then concrete | - | medium | as before |
| N 330..435 | pale concrete or pavers, strip and beds at the kerb | - | medium | as before |
| N 120..310 | brick strip and beds, concrete | - | high | as before |
| N 39..119, Marsh Plaza | red brick | kerb to the bollards; the granite field starts AT the bollards | high | moved: the brick lay inside them |
| N -40..39 | concrete, brick strip, beds | - | high | as before |
| N -94..-40, union and library | red brick | right to the kerb; pale stone bands about 0.25 wide in a grid of 4 to 5 m by 4 m | high | new: no gap at the kerb, bands for joints |
| N -190..-94 | concrete, strip | bus island in brick | medium | as before |
| N -375..-190, the bridge | concrete, brick strip 0.7 to 1 | - | medium | as before |
| N -1255..-375 | asphalt cycle track behind a brick buffer, brick strip of 2.5 to 3 with beds, concrete | - | medium | as before |
| N -900..-690, arena | brick with pale bands | - | high | as before (`src/arena-plaza.js`) |
| N west of -1260 | concrete | - | medium | as before |
| S -140..565 | concrete, brick strip 0.45 to 0.6 | - | high | as before |
| S west of the bridge | brick buffer, strip 0.7, concrete | - | medium | as before |
| Bay State Road | concrete | every stretch in the city's inventory | high | as before |

## The garage

It is where the map says: at the south-east end of the front, in the wall that stands back, x 675 to 681.
The drive is the walk's own brick between two lines of granite that curve out to the kerb, crossed by two more, about
6.3 m wide. The bay is open over its whole width up to the stone band. In it, from the west: the car lane with a hanging
height bar, a white lift arm with red pieces and a round red and white sign; an island with a white pylon, blue P on
top, and pipe rails; a way for people; the stone pier with a dark sign with a red head.
The model opens the ground inside the building and lets the lane go down 1.4 m in 9 m; the arm stays shut.

## NOT RESOLVED

- The ramp's slope and depth, the look of its inside, and what closes the bay at night: no photo shows them (ESTIMATE).
- Where the people's way in the bay leads: a glazed door closes it in the model (ESTIMATE).
- The exact places of the pipe rails, the card reader and the arm in the bay; the words on the pier's sign.
- The height of the beds' granite rims (0.24 m, ESTIMATE), and of the low walls round the lawns in the plaza opposite:
  in the game those are flush frames.
- The ground north of the west entrance on Silber Way (z 15 to 27): painted as brick like the rest of that walk.
- The mapped drive in the ground data is 4 m wide; the real one is wider. Only its paint was changed, not the lane.
