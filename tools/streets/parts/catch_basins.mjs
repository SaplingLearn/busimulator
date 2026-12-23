// Street drains: a square iron grate in its frame, tight against the kerb, the dark below, what the last rain
// left on it, and here and there a small blank plaque in the walk behind.
// Study: docs/streets/markings_covers.md sections 2 and 3, surfaces.md (inlet stone), west.md (the long grate).
import { LAY, level, border, slab, disc } from '../kit.mjs';
import { inRing } from '../../../src/street-records.js';

export const id = 'catch_basins';
export const order = 20;
export const budget = 400;
export const materials = { catch_basins_rust: { color: 0x5f4538, kind: 'iron', vary: 0.14 } }; // old rust brown (LOOK), duller than the table's rust

const FRAME = 0.0395;                                            // frame 0.778 m round a grate of 0.699 m (READ)
const KINDS = {
  city: { w: 0.699, d: 0.699, nx: 9, nz: 3, sw: 0.032, sl: 0.19 }, // 3 rows of 9 slots of 32 x 190 mm (READ)
  long: { w: 0.9, d: 0.6, nx: 8, nz: 3, sw: 0.036, sl: 0.155 },    // 0.6 x 0.9 m, 3 x 8 slots, west end (LOOK; slots ESTIMATE)
};
const EVERY = 60;                                                // m of kerb a drain (READ: 70 drains on 1,042 m, four kerbs)
const BEFORE = 1.1;                                              // m from the edge of a crossing (ESTIMATE)
const MOUTH = { w: 0.61, h: 0.076, y: 0.035 };                   // the slot in an inlet stone (READ; its height ESTIMATE)
const CELL = 25, ROAD = ['carriageway'], SHUT = ['carriageway', 'crossing', 'driveway', 'building', 'parking', 'water'];

/** The place at s along a kerb, or null past its end. */
const spot = (S, kerb, s) => { let p = null; if (s > 0 && s < kerb.length) S.along(kerb, 1e9, (q) => { p = q; }, s); return p; };

export function claim(S) {
  const inCell = new Map(), placed = [];
  const trees = (S.trees ?? []).filter((t) => t.radius > 0);

  /** Take the ground for a drain with its back edge at p, or say no. */
  const take = (p, why) => {
    if (!p || p.gap) return false;
    const { x, z, nx, nz, h } = p, r = (k) => S.rand(id, x, z, k), tx = nz, tz = -nx;
    const kind = x < -250 && r('kind') < 0.45 ? 'long' : 'city', K = KINDS[kind];
    const half = K.w / 2 + FRAME, deep = K.d + 2 * FRAME;
    // all of it on the road, a straight kerb behind it, no ramp and no driveway within a step
    for (const a of [-half, 0, half]) for (const b of [0.05, deep + 0.05]) if (!ROAD.includes(S.surface(x + tx * a - nx * b, z + tz * a - nz * b))) return false;
    for (const a of [-half - 0.6, -half, 0, half, half + 0.6]) for (const b of [0.06, 0.5]) if (SHUT.includes(S.surface(x + tx * a + nx * b, z + tz * a + nz * b))) return false;
    for (const q of [...S.ramps, ...S.aprons]) if (Math.hypot(q.x - x, q.z - z) < (q.half ?? 1) + (q.flare ?? 0) + half) return false;
    if (placed.some((q) => Math.hypot(q.kx - x, q.kz - z) < 9 && q.nx * nx + q.nz * nz > 0.3)) return false;
    const back = deep / 2 + 0.006, cx = x - nx * back, cz = z - nz * back;
    const cell = `${Math.floor(cx / CELL)},${Math.floor(cz / CELL)}`, n = inCell.get(cell) ?? 0;
    if (n >= 3) return false;                                    // three to a cell is what the budget holds
    const shade = trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.radius + 4);
    const item = { h, kind, shade, nx, nz, kx: x, kz: z, mouth: r('mouth') < 0.3, key: placed.length };
    if (S.furniture.length && S.near(S.furniture, cx, cz, 1.6).some((f) => Math.hypot(f.x - cx, f.z - cz) < (f.t === 'hydrant' ? 1.05 : 0.75))) return false;
    if (!S.claim(id, cx, cz, Math.hypot(half, deep / 2) + 0.13, item, { over: true })) return false; // (a hydrant or lamp behind the kerb is no hindrance)
    inCell.set(cell, n + 1); placed.push({ ...item, s: p.s, why });
    if (r('plaque') < 0.35 && ['sidewalk', 'plaza'].includes(S.surface(x + nx * 1.9, z + nz * 1.9))) { // a real walk, not the strip by the tracks
      const off = 0.34 + 0.2 * r('off'), side = (r('side') - 0.5) * 0.5;
      S.claim(id, x + nx * off + tx * side, z + nz * off + tz * side, 0.2, { h, plaque: true }, { on: ['sidewalk', 'plaza'] });
    }
    return true;
  };

  // the city's own drains (street-records.json): each at the kerb it was recorded beside. Our kerbs lie up to a few
  // metres from the surveyed ones, so the record says where along the street, the kerb says how far out
  const R = S.ground.records, known = (x, z) => !!R?.cover.boston.some((q) => inRing(q, x, z));
  const list = (R?.catchBasins ?? []).map((c) => ({ c, k: S.nearestKerb(c.x, c.z, 4) })).filter((e) => e.k && e.k.kerb.length > 3).sort((a, b) => Math.abs(a.k.d) - Math.abs(b.k.d));
  for (const { k } of list) for (const more of [0, 0.5, -0.5, 1, -1, 1.8, -1.8, 2.8, -2.8, 4, -4]) if (take(spot(S, k.kerb, k.s + more), 'record')) break;

  const kerbs = S.kerbs.filter((k) => k.layer === 0 && k.length > 8 && !known(k.pts[0], k.pts[1])), left = [];
  // where no list exists (Cambridge, Brookline): one just before each crossing, as the traffic of that side comes to it (the kerb runs that way)
  for (const kerb of kerbs) {
    const marks = [];
    S.along(kerb, 0.5, (p) => {
      for (const c of S.near(S.crossings, p.x, p.z, 3)) {
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d > 3 || Math.sin(c.h) * p.nx + Math.cos(c.h) * p.nz < 0.7) continue;
        const m = marks.find((q) => q.c === c);
        if (!m) marks.push({ c, d, s: p.s }); else if (d < m.d) { m.d = d; m.s = p.s; }
      }
    }, 0.25);
    const have = [];
    for (const m of marks) {
      const s = m.s - m.c.width / 2 - BEFORE - 1.2 * S.rand(id, m.c.x, m.c.z, 'before');
      for (const more of [0, 1.2, 2.5, 4]) if (take(spot(S, kerb, s - more), 'crossing')) { have.push(s - more); break; }
    }
    left.push([kerb, have]);
  }
  // then the long stretches between, one to about 60 m, opposite one that is there already where there is one
  for (const [kerb, have] of left) {
    const ends = [-EVERY / 3, ...have.sort((a, b) => a - b), kerb.length + EVERY / 3];
    for (let k = 0; k + 1 < ends.length; k++) {
      const n = Math.round((ends[k + 1] - ends[k]) / EVERY) - 1;
      for (let i = 1; i <= n; i++) {
        let s = ends[k] + (i * (ends[k + 1] - ends[k])) / (n + 1) + (S.rand(id, kerb.pts[0], kerb.pts[1], i, k) - 0.5) * 10;
        const p = spot(S, kerb, s); if (!p) continue;
        let best = 15;
        for (const q of placed) {
          const dx = q.kx - p.x, dz = q.kz - p.z, along = dx * p.nz - dz * p.nx, over = -(dx * p.nx + dz * p.nz);
          if (q.nx * p.nx + q.nz * p.nz < -0.95 && over > 4 && over < 26 && Math.abs(along) < Math.abs(best)) best = along;
        }
        if (best < 15) s += best + (S.rand(id, p.x, p.z, 'pair') - 0.5) * 0.8;
        for (const more of [0, -2, 2, -4.5, 4.5, -8, 8]) if (take(spot(S, kerb, s + more), 'between')) break;
      }
    }
  }
}

/** A dead leaf, flat on what is there: a pointed diamond. */
function leaf(o, mat, x, z, y, L, a) {
  const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [x + (u * c - v * s) * L, y, z - (u * s + v * c) * L];
  o.poly(mat, [p(-0.5, 0), p(-0.2, -0.27), p(0.18, -0.24), p(0.5, 0.03), p(0.15, 0.3), p(-0.25, 0.22)]);
}

function grate(o, S, c) {
  const K = KINDS[c.kind], r = (k) => S.rand(id, c.x, c.z, k), W = K.w + 2 * FRAME, D = K.d + 2 * FRAME, e = 0.005;
  const iron = c.kind === 'long' || r('iron') < 0.14 ? 'catch_basins_rust' : r('iron') < 0.55 ? 'cast_iron_worn' : 'cast_iron';
  // the darker lip of asphalt it was set in, 30 to 80 mm (ESTIMATE), none at the kerb
  const lip = [0.035, 0.055, 0.08][Math.floor(r('lip') * 3)], g = W / 2 + e, f = -D / 2 - e;
  level(o, 'asphalt_dark', 0, f - lip / 2, 2 * (g + lip), lip, LAY.sheet);
  for (const s of [-1, 1]) level(o, 'asphalt_dark', s * (g + lip / 2), (f + D / 2) / 2, lip, D / 2 - f, LAY.sheet);
  // the frame stands 3 mm over the grate, so the grate looks let in
  border(o, iron === 'catch_basins_rust' ? iron : 'cast_iron', K.w, K.d, FRAME, LAY.lid);
  level(o, 'gap_dark', 0, 0, K.w + 0.02, K.d + 0.02, LAY.sheet);
  level(o, iron, 0, 0, K.w - 0.014, K.d - 0.014, LAY.ring);
  const px = (K.w - 0.02) / K.nx, pz = (K.d - 0.02) / K.nz;
  for (let i = 0; i < K.nx; i++) for (let j = 0; j < K.nz; j++) level(o, 'gap_dark', (i - (K.nx - 1) / 2) * px, (j - (K.nz - 1) / 2) * pz, K.sw, K.sl, LAY.lid);
  // grit washed against the kerb end, over the heads of some slots
  const dirt = r('dirt') < (c.shade ? 0.8 : 0.55);
  if (dirt) {
    // a ragged fan from the kerb: longest at one side, thinning out along the kerb
    const m = r('where') < 0.5 ? -1 : 1, b = K.d / 2, w = K.w * (0.35 + 0.4 * r('wide')), t = 0.06 + 0.09 * r('far'), x0 = m * K.w / 2;
    const P = [[0, 0], [0, 0.8], [0.14, 1], [0.4, 0.85], [0.75, 0.45], [1, 0]].map(([u, v]) => [x0 - m * u * w, LAY.relief, b - v * t]);
    o.poly('soil', m < 0 ? P.reverse() : P);
  }
  // leaves: a few on some, more under trees, most of them at the kerb. One to a square, so none lie in each other
  const n = c.shade ? 5 + Math.floor(6 * r('n')) : r('n') < 0.25 ? 0 : 1 + Math.floor(4 * r('n2')), taken = new Set();
  for (let i = 0; i < n; i++) {
    const cols = Math.floor((W + 0.3) / 0.11), a = Math.floor(r(`a${i}`) * cols), b = Math.floor(r(`b${i}`) ** 1.7 * 6);
    if (taken.has(a * 9 + b)) continue; taken.add(a * 9 + b);
    const lx = (a - (cols - 1) / 2) * 0.11, lz = D / 2 - 0.06 - b * 0.11, L = 0.055 + 0.04 * r(`l${i}`);
    const beside = Math.abs(lx) > g + L / 2 || lz < f - L / 2;   // on the road next to it: lower, or it floats
    leaf(o, r(`m${i}`) < 0.4 ? 'mulch' : 'leaf_brown', lx, lz, beside ? LAY.ring : LAY.relief + 0.003, L, r(`t${i}`) * 6.28);
  }
}

export function build(S, out) {
  for (const c of S.claimed(id)) {
    if (c.plaque) {
      out.at(c.x, c.z, c.h, (o) => {                             // 0.20 x 0.36 m, blank (READ)
        slab(o, 'cast_iron_worn', 0.36, 0.2);
        for (const s of [-1, 1]) disc(o, 'gap_dark', 0.009, { n: 5, y: LAY.relief, at: [s * 0.155, 0, 0] });
      });
      continue;
    }
    out.at(c.x, c.z, c.h, (o) => grate(o, S, c));
    // the mouth in the kerb face: only where there is a kerb face
    if (S.lowered && c.mouth) out.stand(c.x, c.z, c.h, (o) => {
      const z = KINDS[c.kind].d / 2 + FRAME, a = MOUTH.w / 2, y0 = MOUTH.y, y1 = y0 + MOUTH.h;
      o.quad('gap_dark', [a, y0, z], [-a, y0, z], [-a, y1, z], [a, y1, z]);
    });
  }
}
