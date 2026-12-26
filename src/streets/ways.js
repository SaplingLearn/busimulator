// The ways of the base map that src/streets/ builds on, found by where they begin and end: their places in
// the lists of public/data/ground.json change with every new bake. r road, p path, t rail.
//   way(groundData, 'r311') -> the road, path or rail, or null when the map no longer has it
//   lineOf(road)            -> the map's own line of it: tools/true_widths.mjs moves a street's line between its
//                              kerbs and keeps the map's in pts1; the decks are laid out along the map's

const ENDS = {
  r342: [-277.1, -93.1, -271.9, -144.7],
  r311: [-271.9, -144.7, -247.6, -386.9],
  r827: [1245.8, 271.5, 1244.8, 53.5],
  r286: [1244.8, 53.5, 1251.6, -84.8],
  r274: [1251.6, -84.8, 1230.1, -148.3],
  r812: [1200.1, -83.4, 1244.8, 53.5],
  r813: [1209.8, -158.6, 1200.1, -83.4],
  r266: [1145.6, -87.6, 1244.8, 53.5],
  r758: [1100.8, -82.8, 1145.6, -87.6],
  r814: [1244.8, 53.5, 1277.2, -76.3],
  r272: [1277.2, -76.3, 1380.4, -134.6],
  r267: [1100.8, -82.8, 1143.1, -98.9],
  r610: [1143.1, -98.9, 1303.1, -133.4],
  r268: [1303.1, -133.4, 1440.4, -171.5],
  r226: [-345.8, -525.4, -195.2, -420],
  r3: [-192.1, -426.8, -341, -531.1],
  r232: [1436.4, -215.2, 1310.5, -562.7],
  p51: [-240.1, -386.5, -264.8, -143.9],
  p358: [-281.1, -148.1, -255.3, -387.3],
  p40: [82.1, -173.4, 78.6, -152.8],
  p2: [77.3, -178.3, 82.1, -173.4],
  p7: [78.6, -152.8, 77.1, -142.7],
  p437: [563, -119.3, 560.7, -93],
  p440: [560.7, -93, 586.5, -89.5],
  p29: [558, -122.4, 563, -119.3],
  p171: [1448.9, -231.2, 1438, -261.4],
  p172: [1438, -261.4, 1445.2, -264.1],
  p173: [1445.2, -264.1, 1454.1, -240.1],
  p733: [1246.5, -19.6, 1224.1, -11.6],
  p734: [-307.7, -240.6, -247.3, -237.2],
  t0: [-645.3, -311.3, -337.1, -203.6],
  t3: [-301.9, -226.2, -337.1, -203.6],
  t10: [-132.3, -384.1, -177.7, -339.6],
  t11: [-301.9, -226.2, -287.1, -239],
  t12: [-287.1, -239, -234.4, -287.5],
  t57: [-234.4, -287.5, -177.7, -339.6],
  t39: [161.2, 387.8, -59.3, 476.5],
  t40: [-45.2, 474.7, 162.2, 390.9],
  t41: [-59.3, 476.5, -45.2, 474.7],
  t42: [-59.3, 476.5, -411.9, 608],
  t43: [-403.2, 608, -45.2, 474.7],
};
const LISTS = { r: 'roads', p: 'paths', t: 'rails' };
const cache = new WeakMap();

export const lineOf = (r) => r.pts1 ?? r.pts;

export function way(g, id) {
  let c = cache.get(g); if (!c) cache.set(g, (c = {}));
  if (id in c) return c[id];
  const [ax, az, bx, bz] = ENDS[id], near = (x, z, u, v) => Math.hypot(x - u, z - v) < 0.6;
  return (c[id] = g[LISTS[id[0]]].find((r) => { const p = lineOf(r); return near(p[0], p[1], ax, az) && near(p[p.length - 2], p[p.length - 1], bx, bz); }) ?? null);
}
export const wayIds = Object.keys(ENDS);
