// The soil of the raised beds that are built with a building's model (tools/closeup/stuvi_grounds.py, arena_fitrec.py): how
// high it lies over the ground there. Trees, lamps and what the street's close tier stands there are told by soilY().
// The outlines and heights are those of the two files; tools/test_tree_heights.mjs compares them with what is drawn.
// Pure: no three.js, no DOM.
import { CDS_SOIL } from './cds-grounds.js';
import { METCALF_BEDS } from './metcalf-plaza.js';
import { BEDS, STEPS_BED } from './stuvi-grounds.js';

/** [height of the soil (m), outline x, z, ...] */
const RAISED = [
  [0.3, ...BEDS.bank],   // round the north court: 0.2 to 0.36, its soil does not follow the ground's folds
  [0.42, ...STEPS_BED],  // beside the way to Buick Street
  [0.74, -810.2, -181.7, -806.7, -181.2, -808, -172.5, -811.6, -173], [0.74, -800, -180, -796.4, -179.6, -797.7, -170.7, -801.4, -171.2], // the arena's plaza
  [0.44, -880, -186.2, -880, -183.6, -874.6, -182.6], [0.44, -829.5, -175.4, -829.3, -173.6, -821.8, -172.6], [0.34, -890.5, -197.6, -892.5, -186.3, -888.7, -185.8, -887.2, -195],
  ...CDS_SOIL,           // at the computing building (tools/closeup/cds_grounds.py, tools/streets/parts/cds_grounds.mjs)
  ...METCALF_BEDS,       // before the science center (tools/closeup/metcalf_plaza.py)
].map(([y, ...ring]) => { const X = ring.filter((_, i) => !(i & 1)), Z = ring.filter((_, i) => i & 1); return { y, ring, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; });
const X1 = Math.max(...RAISED.map((b) => b.x1));

export function soilY(x, z) {
  if (x > X1) return 0;
  for (const { y, ring: r, x0, x1, z0, z1 } of RAISED) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
    if (c) return y;
  }
  return 0;
}
