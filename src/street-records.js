// Where street things really stand: reads public/data/street-records.json (public records of the
// City of Boston, the City of Cambridge and OpenStreetMap, baked by tools/fetch_street_records.mjs)
// and hands them out in world metres. Pure: no three.js, no DOM, runs under node.
//
//   const R = decodeStreetRecords(json)
//   R.trees     [{ x, z, kind, dbh, room, src, pit }]  kind = index into R.treeKinds (-1 not known);
//                                                  dbh = trunk, cm (0 not known); room = metres from
//                                                  the trunk to the nearest building (max 9.9);
//                                                  pit = trees-landscape.js TL_PIT (0 none, 1 at the
//                                                  kerb, 2 plain), by its place
//   R.treeKinds [{ name, latin }]
//   R.pits      [{ x, z }]                         planting places that stand empty
//   R.lamps     [{ x, z, type, look, dx, dz, cls, layer, height, src }]   look: src/lamp-looks.js (by street)
//                 type 0 arm over a street, 1 post-top, 2 highway, 3 on a timber pole;
//                 (dx, dz) unit vector of the arm; cls = class of the road it lights;
//                 height = lamp height in m where the map gives one, else 0
//   R.hydrants  [{ x, z, src }]      R.signals [{ x, z, src }] signalled junctions
//   R.signs     [{ x, z, dir, plates: [{ kind, w, h }] }]   dir = where the plates face (radians,
//                 Object3D.rotation.y of their +z) or null; kind = one of R.signKinds; w, h metres
//   R.pay, R.meters, R.bins ({ type }), R.benches ({ dir, back }), R.racks ({ n }), R.docks ({ n }),
//   R.postboxes, R.fountains, R.tables, R.busStops ({ shelter, bench }), R.catchBasins ({ rot }),
//   R.ramps ({ material })
//   R.kerbs     [Float32Array [x, z, ...]]         surveyed kerb lines (Boston, 2011)
//   R.sidewalks [{ rings, material, width, kerb, reveal }]  m, outline then holes; reveal = height of the kerb face, m
//   R.land      { x0, z0, step, nx, nz, h, at(x, z) }  height of the land in m, relative (Boston only; NaN else)
//   R.covered(what, x, z)  true where the records list every such thing, so that a rule must not
//                          add any: what = 'lamps' | 'hydrants' | 'signs' | 'pay'
//
// `src`: 0 City of Boston, 1 City of Cambridge, 2 OpenStreetMap.

import { onField } from './sports-fields.js';
import { cdsBench, cdsLamp, cdsStreetTrees } from './cds-grounds.js';
import { metcalfBench, metcalfBins, metcalfLamp } from './metcalf-plaza.js';
import { kcbZone } from './kcb-grounds.js'; // (the garden's four benches went with its renewal in 2026)
import { RIVER_BENCHES, RIVER_BINS, RIVER_FOUNTAINS, RIVER_TABLES, farFrom } from './streets/river-things.js';

import { realBenches } from './questrom-walks.js';

export const RECORDS_PATH = 'data/street-records.json';

/** Which places a list is complete for ('boston', 'cambridge'). */
const COMPLETE = { lamps: ['boston'], hydrants: ['boston', 'cambridge'], signs: ['boston'], pay: ['boston'] };

export function inRing(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const zi = r[i + 1], zj = r[j + 1];
    if ((zi > z) !== (zj > z) && x < ((r[j] - r[i]) * (z - zi)) / (zj - zi) + r[i]) c = !c;
  }
  return c;
}

const DEG = Math.PI / 180;

export function decodeStreetRecords(J) {
  const u = J.unit;
  const rows = (t, make) => {
    const out = [], n = t?.stride ?? 1, d = t?.data ?? [];
    for (let i = 0; i + n <= d.length; i += n) out.push(make(d, i, d[i] * u, d[i + 1] * u));
    return out;
  };
  /** lines are stored as a start point and steps */
  const line = (d) => { const o = new Float32Array(d.length); let x = 0, z = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; o[i] = x * u; o[i + 1] = z * u; } return o; };
  const xz = (d, i, x, z) => ({ x, z });
  const cover = { boston: (J.cover?.boston ?? []).map(line), cambridge: (J.cover?.cambridge ?? []).map(line) };
  const L = J.land;
  const h = L ? Float32Array.from(L.h, (v) => (v === null ? NaN : v / 10)) : null;
  return {
    sources: J.sources, attribution: J.attribution, cover,
    treeKinds: J.trees.kinds.map(([name, latin]) => ({ name, latin })),
    trees: cdsStreetTrees(rows(J.trees, (d, i, x, z) => ({ x, z, kind: d[i + 2], dbh: d[i + 3], room: d[i + 4] / 10, src: d[i + 5], pit: d[i + 6] }))),
    pits: rows(J.pits, xz),
    lamps: rows(J.lamps, (d, i, x, z) => ({ x, z, type: d[i + 2], dx: Math.sin(d[i + 3] * DEG), dz: Math.cos(d[i + 3] * DEG), cls: J.lamps.classes[d[i + 4]], layer: d[i + 5], height: d[i + 6] / 10, src: d[i + 7], look: J.lamps.looks[d[i + 8]] })).map(metcalfLamp).map(cdsLamp),
    hydrants: rows(J.hydrants, (d, i, x, z) => ({ x, z, src: d[i + 2] })),
    signals: rows(J.signals, (d, i, x, z) => ({ x, z, src: d[i + 2] })),
    signKinds: J.signs.kinds,
    signs: J.signs.posts.map((p) => {
      const plates = [];
      for (let k = 3; k < p.length; k += 3) plates.push({ kind: J.signs.kinds[p[k]], w: p[k + 1] / 100, h: p[k + 2] / 100 });
      return { x: p[0] * u, z: p[1] * u, dir: p[2] < 0 ? null : p[2] * 22.5 * DEG, plates };
    }),
    pay: rows(J.pay, xz), meters: rows(J.meters, xz),
    bins: metcalfBins(rows(J.bins, (d, i, x, z) => ({ x, z, type: d[i + 2], src: d[i + 3] })).filter(farFrom(RIVER_BINS)).filter((b) => !onField(b.x, b.z))),
    benches: realBenches(rows(J.benches, (d, i, x, z) => ({ x, z, dir: d[i + 2] < 0 ? null : d[i + 2] * DEG, back: d[i + 3] === 1 })).filter(farFrom(RIVER_BENCHES)).filter(metcalfBench).filter((b) => !kcbZone(b.x, b.z)).filter(cdsBench)),
    racks: rows(J.racks, (d, i, x, z) => ({ x, z, n: d[i + 2] })),
    docks: rows(J.docks, (d, i, x, z) => ({ x, z, n: d[i + 2] })),
    roofed: J.roofed ? rows(J.roofed, xz) : [], // no lamp by rule there: an awning or a stoop of the house (src/citylights-place.js)
    postboxes: rows(J.postboxes, xz), fountains: rows(J.fountains, xz).filter(farFrom(RIVER_FOUNTAINS)), tables: rows(J.tables, xz).filter(farFrom(RIVER_TABLES)),
    busStops: rows(J.busStops, (d, i, x, z) => ({ x, z, shelter: d[i + 2] === 1, bench: d[i + 3] === 1 })),
    catchBasins: rows(J.catchBasins, (d, i, x, z) => ({ x, z, rot: d[i + 2] * DEG })),
    ramps: rows(J.ramps, (d, i, x, z) => ({ x, z, material: J.materials[d[i + 2]] })),
    kerbs: J.kerbs.map(line),
    sidewalks: J.sidewalks.map(([m, w, k, r, ...d]) => ({ material: J.materials[m], width: w / 10, kerb: J.materials[k], reveal: r / 100, rings: d.map(line) })),
    land: L ? {
      x0: L.x0, z0: L.z0, step: L.step, nx: L.nx, nz: L.nz, h,
      at(x, z) {
        const gx = Math.max(0, Math.min(L.nx - 1.001, (x - L.x0) / L.step)), gz = Math.max(0, Math.min(L.nz - 1.001, (z - L.z0) / L.step));
        const i = Math.floor(gx), j = Math.floor(gz), a = gx - i, b = gz - j, o = j * L.nx + i;
        return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + L.nx] * (1 - a) + h[o + L.nx + 1] * a) * b;
      },
    } : null,
    covered(what, x, z) {
      for (const area of COMPLETE[what] ?? []) for (const r of cover[area]) if (inRing(r, x, z)) return true;
      return false;
    },
  };
}

/**
 * ground.json with the recorded trees in place of its own list. `trees` keeps its flat form
 * [x, z, ...], so everything that reads it (tree pits, furniture, landscape) follows; treeInfo[i]
 * is the record of tree i, and `records` the decoded records for the placing code.
 */
export function applyStreetRecords(ground, json) {
  if (!json) return ground;
  const records = decodeStreetRecords(json);
  const trees = [];
  for (const t of records.trees) trees.push(t.x, t.z);
  return { ...ground, trees, treeInfo: records.trees, records };
}
