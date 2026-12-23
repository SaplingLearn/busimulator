# A piece of street furniture: two shapes, two files

Read `KIT.md` first (the kit, the pen `o`, look sheet, checks). Furniture adds three things.

**1. `src/furniture/<name>.js`** (header of `src/furniture/shared.js`): sizes, own `materials`, the item types with their
`solid`, the shape from afar `mid` (25 to 65 m, 40 to 200 triangles, right outline and colours), `far` (65 to 140 m, 12 to
40 triangles; leave it out only for what is thinner than a hand) and `place(P)`. It draws with the same kit shapes.

**2. `tools/streets/parts/<name>.mjs`**, the close-up, drawn INSTEAD of `mid` near the camera:

```js
import * as K from '../kit.mjs';
import { materials, types, SIZE } from '../../../src/furniture/<name>.js';   // one source for sizes and colours
export const id = '<name>', order = 60, budget = 1500, replaces = ['<type>'];
export { materials };
export function build(S, out) { for (const it of S.furniture) if (it.t === '<type>') out.stand(it.x, it.z, it.h, (o) => close(o, it, S)); }
```
`replaces` makes the game fold up `mid` where the close-up is in place, so nothing is drawn twice. No `claim`, no `solid`
(the type has it). A type in `replaces` must be drawn for EVERY variant. Same silhouette within 1 cm, same colours: the
last row of the look sheet shows afar and close-up side by side at 3 and at 40 m; if you can tell them apart at 40 m, fix it.

**3. Placing: `P`** (src/street-furniture-place.js): `P.R` the recorded places (src/street-records.js), `P.town(x, z)`,
`P.commAve(x, z, pad)`, `P.street(x, z)` nearest kerbed street `{ x, z, d, ux, uz }`, `P.road`, `P.walk`, `P.facing(x, z)` the turn
whose +z points away from the street, `P.headingOf(nx, nz)`, `P.settle(x, z, r)` a free spot within 2.2 m or null,
`P.stands(x, z, r)`, `P.room(x, z, h, w, d)`, `P.add(t, x, z, h, v, extra)`, `P.addBox(t, x, z, h, v, w, d, extra)`, `P.tally(name, spot)`,
`P.near(t, x, z, r)`, `P.local(x, z, h, a, b)`, `P.hash01(i, j, k)` (whole numbers), `P.collision`, `P.ground`, `P.net`. Records are facts: use
them all, never move one more than you must, never invent one where a record says otherwise. Nothing stands in a road, cycle track,
crossing, door, trunk, wall or walking line.

At night furniture is lit by the lamp posts near it (`src/lamp-light.js`), nothing to do for that.

Test of places: `node tools/test_street_records.mjs` (20 s). Do they look right from a step back? `node tools/look_street.mjs <name> --wide --at x,z`.
`--game` shows it in the real game (25 s; a file of its own, so several helpers can run it at once).

What makes a small model look real: right proportions first; edges that catch light (bevels of 5 to 15 mm on anything bigger than a hand);
real gaps instead of painted ones; joints where parts are bolted together; a foot that meets the ground with something (grout, a flange,
a dark ring of dirt, a patch, rust at bolts); wear as small flat patches of another tone where hands, feet, salt and bikes touch;
two to four versions chosen by `S.rand(id, it.x, it.z, 'why')` (a lost cap, a dent, a lean of a degree, a sticker shape without words);
a change of tone between parts. No lettering, badge, maker or operator anywhere.
