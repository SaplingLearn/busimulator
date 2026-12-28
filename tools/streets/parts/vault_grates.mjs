// Set in the walks, close to the buildings: bar gratings over vents, steel hatches with two leaves, a square ribbed
// cover, small drain grates. All blank. Few: a large one to 60 to 90 m of frontage on main streets, more at Kenmore.
// Study: docs/streets/markings_covers.md section 2, kenmore.md "the walk near the corner". No public record says where
// they are, so the places are by rule (ESTIMATE); the ribbed cover (0.9 m) and the drain (0.3 x 0.2) are LOOK.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT } from '../site.mjs';
import { decodeDetail } from '../../../src/buildings.js';
import { readGlbTriangles } from '../../../src/collision.js';
import { gasZone } from '../../../src/gas-station.js';
import { cdsZone } from '../../../src/cds-grounds.js'; // paved anew in 2022, none seen
import { kcbZone } from '../../../src/kcb-grounds.js'; // the garden, its brick: none seen there
import { LAY, box, border, disc, level, slab } from '../kit.mjs';

export const id = 'vault_grates';
export const order = 35;
export const budget = 400;
export const materials = {
  vault_grates_rust: { color: 0x5f4538, kind: 'iron', vary: 0.14 },    // rust brown, duller than the table's (LOOK)
  vault_grates_rusty: { color: 0x6b574b, kind: 'tread', vary: 0.1 },   // an old hatch, brown all over (LOOK, the rust-brown covers at Kenmore)
};

// w along the wall, d away from it: the opening. All sizes and bar spacings ESTIMATE, common ones of such steelwork.
// pitch: from bar to bar (truly 30 mm, the bar 5: a hair wider here, or it breaks up into dots from 3 m). cost: triangles at most.
const KINDS = {
  vent1: { vent: true, w: 1.2, d: 0.6, panels: 1, pitch: 0.03, bar: 0.008, cost: 155 },
  vent2: { vent: true, w: 1.8, d: 0.75, panels: 2, pitch: 0.03, bar: 0.008, cost: 200 },
  vent3: { vent: true, w: 2.4, d: 1.2, panels: 3, pitch: 0.032, bar: 0.009, cost: 260 },
  long3: { vent: true, w: 2.4, d: 0.6, panels: 3, pitch: 0.032, bar: 0.009, cost: 240 },
  hatch: { w: 1.2, d: 0.6, cost: 110 },
  square: { w: 0.9, d: 0.9, cost: 110 },
  large: { w: 1.5, d: 1.2, cost: 110 },
  ribbed: { w: 0.84, d: 0.84, cost: 62 },
  drain: { w: 0.26, d: 0.16, cost: 28 },
};
const LARGE = [['vent1', 0.2], ['vent2', 0.38], ['vent3', 0.5], ['long3', 0.6], ['hatch', 0.76], ['square', 0.88], ['large', 1]];
const FRAME = 0.035, BEDS = [0.05, 0.08, 0.12];                  // steel angle in sight; the mortar round it (ESTIMATE)
const WALK = ['sidewalk', 'path', 'plaza'], PAVED = [...WALK, 'base'];
const kenmore = (x, z) => x > 780 && x < 1050 && z > 40 && z < 200;
const bedOf = (S, c) => (c.kind === 'drain' ? 0.025 : BEDS[Math.floor(S.rand(id, c.x, c.z, 'bed') * 3)]);

/** Where the drawn buildings have a door or a step, as points [x, z] in 4 m squares. No list of doors exists, so they
 *  are read off the models: an upright leaf from the floor to 2 or 3 m, a push bar at hand height, a tread. */
function doorways() {
  const dir = path.join(ROOT, 'public/models'), grid = new Map(), glb = fs.readFileSync(path.join(dir, 'buildings-charles-river.glb'));
  const add = (x, z) => { const k = `${Math.floor(x / 4)},${Math.floor(z / 4)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z]); };
  const look = (name, pos, idx) => {
    const leaf = /door|leaf|glass|frame|panel/.test(name) && !/glassfacade|rail/.test(name), bar = /metal|steel|iron|frame|gold/.test(name);
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], lo = Math.min(pos[a + 1], pos[b + 1], pos[c + 1]), hi = Math.max(pos[a + 1], pos[b + 1], pos[c + 1]);
      if (lo > 1.3 || hi > 3.6 || hi < 0.03) continue;
      const xs = [pos[a], pos[b], pos[c]], zs = [pos[a + 2], pos[b + 2], pos[c + 2]], x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), w = Math.hypot(x1 - x0, z1 - z0);
      const isLeaf = leaf && lo < 0.5 && hi > 1.95 && w > 0.5 && w < 2.6, isBar = bar && lo > 0.8 && hi < 1.35 && hi - lo < 0.15 && w > 0.3 && w < 1.4, isTread = hi - lo < 0.005 && hi < 0.9 && w < 8;
      if (isLeaf || isBar) add((x0 + x1) / 2, (z0 + z1) / 2);
      else if (isTread) { add((x0 + x1) / 2, (z0 + z1) / 2); for (let k = 0; k < 3; k++) add(xs[k], zs[k]); }
    }
  };
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()), prims = json.meshes[json.nodes[0].mesh].primitives;
  readGlbTriangles(glb).forEach((p, i) => look(json.materials[prims[i].material].name, p.pos, p.idx));
  let detail = fs.readFileSync(path.join(dir, 'buildings-charles-river-detail.bin')); if (detail[0] === 0x1f) detail = zlib.gunzipSync(detail);
  for (const m of decodeDetail(new Uint8Array(detail), null).children) look(m.material.name || m.name, m.geometry.attributes.position.array, m.geometry.index.array);
  return grid;
}

export function claim(S) {
  const doors = doorways();
  /** Is a door or a step within `side` m of a piece's middle along the wall, and near it across? */
  const atDoor = (x, z, h, side, deep) => {
    const c = Math.cos(h), s = Math.sin(h), i0 = Math.floor(x / 4), j0 = Math.floor(z / 4);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const [a, b] of doors.get(`${i},${j}`) ?? []) {
      const dx = a - x, dz = b - z; if (Math.abs(dx * c - dz * s) < side && Math.abs(dx * s + dz * c) < deep) return true;
    }
    return false;
  };
  const cells = new Map(), done = [];

  /** Take a w x d rectangle turned by h: first every disc is tested, then all are claimed. */
  const take = (x, z, h, kind, on) => {
    if (kcbZone(x, z) || cdsZone(x, z) || gasZone(x, z)) return false;
    const K = KINDS[kind], cell = `${Math.floor(x / 25)},${Math.floor(z / 25)}`, used = cells.get(cell) ?? 0;
    if (used + K.cost > budget) return false;
    const m = FRAME + bedOf(S, { x, z, kind }), w = K.w / 2 + m, d = K.d / 2 + m, c = Math.cos(h), s = Math.sin(h);
    const at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    for (const u of [-w, -w / 2, 0, w / 2, w]) for (const v of [-d, 0, d]) if (!on.includes(S.surface(...at(u, v)))) return false;
    if (kind !== 'ribbed' && atDoor(x, z, h, K.w / 2 + (kind === 'drain' ? 0.5 : 0.9), K.d / 2 + 2.6)) return false;
    const n = Math.max(1, Math.round(w / d)), r = Math.hypot(w / n, d), discs = [];
    for (let i = 0; i < n; i++) discs.push(at(((2 * i + 1) / n - 1) * w, 0));
    // the corners' discs reach past the piece: only the piece itself has to be clear of the walls
    if (!discs.every(([a, b]) => S.free(a, b, r) && S.collision.isFree(a, b, d))) return false;
    discs.forEach(([a, b], i) => S.claim(id, a, b, r, i ? { more: true } : { h, kind, at: [x, z] }, { ground: true }));
    cells.set(cell, used + K.cost); return true;
  };

  // every place along every wall, in random order; each large piece keeps its distance from the others
  const spots = [];
  for (const wall of S.walls) {
    if (wall.length < 5) continue;
    S.along(wall, 1.5, (p) => {
      if (Math.abs(p.s - wall.length / 2) < (wall.length < 16 ? 2.4 : 1.6)) return;  // a door is likely in the middle
      let to = 0;                                                                   // where the walk begins in front of the wall
      for (let d = 0.3; d < 8 && !to; d += 0.2) { const on = S.surface(p.x + p.nx * d, p.z + p.nz * d); if (WALK.includes(on)) to = d; else if (on !== 'base') return; }
      if (to) spots.push({ ...p, to, wall, key: S.rand(id, p.x, p.z, 'first') });
    }, 0.75);
  }
  spots.sort((a, b) => a.key - b.key || a.x - b.x || a.z - b.z);
  for (const p of spots) {
    const wx = p.x + p.nx * (p.to + 0.5), wz = p.z + p.nz * (p.to + 0.5), zone = S.zone(wx, wz), ken = kenmore(wx, wz);
    const apart = zone === 'main' ? (ken ? 24 : 58) : ken && zone === 'side' ? 40 : zone === 'side' ? 170 : 0; // random filling then comes to about 1.4 times this
    if (!apart || done.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < apart)) continue;
    const pick = S.rand(id, p.x, p.z, 'kind'), kind = LARGE.find(([, up]) => pick < up)[0], K = KINDS[kind];
    if (done.some((q) => q.kind === kind && Math.hypot(q.x - p.x, q.z - p.z) < apart * 2)) continue;    // not two alike in one view
    if (p.s < K.w / 2 + 0.3 || p.s > p.wall.length - K.w / 2 - 0.3) continue;                    // not past the wall's end
    // near the wall where the walk is near it, or else at the walk's back edge
    const off = (p.to < 3.6 ? 0.3 + 0.45 * S.rand(id, p.x, p.z, 'off') : p.to + 0.2) + FRAME + 0.12 + K.d / 2;
    if (take(p.x + p.nx * off, p.z + p.nz * off, p.h, kind, PAVED)) done.push({ x: p.x, z: p.z, kind });
  }

  // the ribbed cover in the walk near a corner, in line with the kerb (LOOK, Kenmore): a few
  const ribbed = [], drains = [];
  for (const kerb of S.kerbs) {
    if (kerb.layer !== 0 || kerb.walk < 2 || (!kerb.avenue && !kerb.main)) continue;
    S.along(kerb, 2, (p) => {
      if (p.gap || S.zone(p.x, p.z) !== 'main') return;
      const near = S.crossings.reduce((m, c) => Math.min(m, Math.hypot(c.x - p.x, c.z - p.z)), 99), ken = kenmore(p.x, p.z);
      if (near < 3.6 || near > 9 || ribbed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (ken ? 60 : 210))) return;
      const back = 1.15 + 0.4 * S.rand(id, p.x, p.z, 'back');
      if (take(p.x + p.nx * back, p.z + p.nz * back, p.h, 'ribbed', WALK)) ribbed.push(p);
    }, 1);
  }
  // small drains at the foot of a wall, where a rain pipe would come down: near a corner of the building
  for (const p of spots) {
    if (Math.min(p.s, p.wall.length - p.s) > 2.5 || p.to > 3.6 || p.wall.length < 8) continue;
    const zone = S.zone(p.x + p.nx * p.to, p.z + p.nz * p.to), ken = kenmore(p.x, p.z), apart = zone === 'main' ? (ken ? 22 : 45) : S.surface(p.x + p.nx * 2, p.z + p.nz * 2) === 'plaza' ? 40 : 0;
    if (!apart || drains.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < apart)) continue;
    const off = 0.35 + 0.35 * S.rand(id, p.x, p.z, 'off');
    if (take(p.x + p.nx * off, p.z + p.nz * off, p.h, 'drain', PAVED)) drains.push(p);
  }
}

// Heights, 3 mm apart: mortar and the dark 4 (it runs on under the frame, or the walk shows through the joint), cross rods 7, bars and leaves 10, frame 13, what lies on top 16 mm.
const DARK = LAY.sheet, ROD = LAY.ring, TOP = LAY.lid, RIM = LAY.relief, OVER = 0.016;

export function build(S, out) {
  for (const c of S.claimed(id)) {
    if (c.more) continue;
    const [x, z] = c.at, r = (k) => S.rand(id, x, z, k), K = KINDS[c.kind];
    out.at(x, z, c.h, (o) => {
      const bed = bedOf(S, { x, z, kind: c.kind }), edge = c.kind === 'drain' ? 0.02 : FRAME;
      border(o, r('new') < 0.3 ? 'asphalt_dark' : 'grout', K.w + 2 * edge, K.d + 2 * edge, bed, DARK, 0);
      if (K.vent) vent(o, K, r);
      else if (c.kind === 'ribbed') ribs(o, K, r);
      else if (c.kind === 'drain') drain(o, K);
      else hatch(o, K, r);
    });
  }
}

/** Steel bar grating: bars the short way, thin rods across them, one to three panels in one frame. */
function vent(o, K, r) {
  const t = r('steel'), mat = t < 0.5 ? 'galvanised' : t < 0.8 ? 'cast_iron_worn' : 'vault_grates_rust';
  border(o, mat === 'vault_grates_rust' ? 'vault_grates_rust' : 'cast_iron_worn', K.w, K.d, FRAME, RIM);
  level(o, 'gap_dark', 0, 0, K.w + 2 * FRAME, K.d + 2 * FRAME, DARK);
  const P = K.w / K.panels, n = Math.round((P - 0.06) / K.pitch), rods = Math.round(K.d / 0.15);
  for (let i = 0; i < rods; i++) level(o, mat, 0, ((i + 0.5) / rods - 0.5) * K.d, K.w, 0.008, ROD);
  for (let k = 0; k < K.panels; k++) {
    const x0 = (k - (K.panels - 1) / 2) * P;
    for (let i = 0; i <= n; i++) level(o, mat, x0 + (i / n - 0.5) * (P - 0.045), 0, i % n ? K.bar : 0.024, K.d - 0.01, TOP); // the end bars are the panel's edge
  }
  // a few leaves caught on it
  const leaves = Math.floor(r('leaves') * 4);
  for (let i = 0; i < leaves; i++) o.put([((i + r(`x${i}`)) / leaves - 0.5) * K.w * 0.9, 0, (r(`z${i}`) - 0.5) * K.d * 0.8], [0, r(`t${i}`) * 6.28, 0], () => {
    const L = 0.035 + 0.02 * r(`l${i}`); o.poly('leaf_brown', [[-L, OVER, 0], [-L * 0.3, OVER, L * 0.42], [L, OVER, 0], [-L * 0.1, OVER, -L * 0.4]]);
  });
}

/** Two leaves of tread plate: a joint in the middle, hinges at the ends, a sunk lift handle by the joint. */
function hatch(o, K, r) {
  const rusty = r('steel') < 0.2, top = rusty ? 'vault_grates_rusty' : 'tread_plate', rim = rusty ? top : r('steel') < 0.6 ? 'galvanised' : 'cast_iron_worn', L = K.w / 2;
  border(o, rim, K.w, K.d, FRAME, RIM);
  level(o, 'gap_dark', 0, 0, K.w + 2 * FRAME, K.d + 2 * FRAME, DARK);
  for (const s of [-1, 1]) {
    level(o, top, s * L / 2, 0, L - 0.012, K.d - 0.014, TOP);
    for (const e of [-1, 1]) box(o, rim, 0.034, 0.018, 0.11, { bevel: 0, open: '-y', at: [s * (L - 0.004), 0, e * K.d * 0.3] }); // the hinge's barrel
  }
  const s = r('hand') < 0.5 ? -1 : 1, x = s * 0.1;                 // one leaf opens first: it has the handle
  level(o, 'gap_dark', x, 0, 0.06, 0.15, RIM);
  level(o, 'stainless', x, 0, 0.014, 0.15, OVER);
  for (const a of [-1, 1]) for (const b of [-1, 1]) disc(o, 'gap_dark', 0.009, { n: 5, y: OVER, at: [a * (L + FRAME / 2), 0, b * (K.d / 2 + FRAME / 2)] }); // screws
}

/** The square cover with ribs, two lifting slots between them. */
function ribs(o, K, r) {
  const mat = r('iron') < 0.3 ? 'vault_grates_rust' : 'cast_iron';
  border(o, mat, K.w, K.d, FRAME, RIM);
  level(o, 'gap_dark', 0, 0, K.w + 2 * FRAME, K.d + 2 * FRAME, DARK);
  level(o, mat, 0, 0, K.w - 0.014, K.d - 0.014, TOP);
  const n = 13, p = (K.d - 0.06) / n;
  for (let i = 0; i < n; i++) level(o, 'cast_iron_worn', 0, (i - (n - 1) / 2) * p, K.w - 0.09, p * 0.5, RIM);
  for (const s of [-1, 1]) level(o, 'gap_dark', s * K.w * 0.33, 0, 0.07, 0.022, OVER);
}

/** A small drain: a plate with slots. */
function drain(o, K) {
  slab(o, 'cast_iron', K.w + 0.04, K.d + 0.04, { y: ROD + 0.001 });
  for (let i = 0; i < 6; i++) level(o, 'gap_dark', (i - 2.5) * 0.042, 0, 0.02, K.d - 0.02, 0.012);
}
