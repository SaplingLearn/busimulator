// Front gardens: the beds between the public walk and the houses, above all on Bay State Road, where the broken line
// of low granite edge stones is what tells the street (docs/streets/baystate.md section 2). Ivy, mulch with shrubs,
// or lawn; the edging stops at every stoop. The floors of the railed areas in front of row houses are planted too.
// tools/streets/frontage.mjs finds the places. The ground of a bed and its shrubs' bodies are far shapes.
import { inRing } from '../../cover/grid.mjs';
import { box } from '../kit.mjs';
import { frontage, FRONT } from '../frontage.mjs';
import { ivyPatch, leaf, shrubBody, shrubLeaves, tuft } from '../plants.mjs';

export const id = 'front_gardens';
export const order = 24;
export const budget = 6200;
export const materials = {
  front_gardens_ivy: { color: 0x3d5a31, kind: 'leaf', vary: 0.12 },
  front_gardens_ivy2: { color: 0x55753c, kind: 'leaf', vary: 0.12 },
  front_gardens_ivy3: { color: 0x2f4a2b, kind: 'leaf', vary: 0.1 },
  front_gardens_ivyground: { color: 0x3a4d2e, kind: 'soil', vary: 0.16 },
  front_gardens_lawn: { color: 0x87a864, kind: 'leaf', vary: 0.02 }, // PALETTE.grass (src/ground.js): it lies on the ground's own lawns,
  front_gardens_blade: { color: 0x6f9147, kind: 'leaf', vary: 0.14 },
  front_gardens_blade2: { color: 0x93a860, kind: 'leaf', vary: 0.14 },
  front_gardens_shrub: { color: 0x48653a, kind: 'leaf', vary: 0.16 },
  front_gardens_sprig: { color: 0x6b8b4b, kind: 'leaf', vary: 0.18 },
  front_gardens_sprig2: { color: 0x4b6c38, kind: 'leaf', vary: 0.18 },
  front_gardens_stone: { color: 0xa5a29b, kind: 'stone', vary: 0.1 },
  front_gardens_stone_old: { color: 0x8b8377, kind: 'stone', vary: 0.12 },
};
const IVY = ['front_gardens_ivy', 'front_gardens_ivy2', 'front_gardens_ivy3'], BLADES = ['front_gardens_blade', 'front_gardens_blade2'], SPRIGS = ['front_gardens_sprig', 'front_gardens_sprig2', 'front_gardens_shrub'];
const EDGE = { w: 0.17, h: 0.15 };         // m: 0.15 to 0.2 wide, 0.15 high (LOOK, baystate.md)
const FILL = { ivy: 0.055, mulch: 0.07, lawn: 0.045 };

/** What grows in each bed, and where its shrubs stand. Made once; hedges.mjs reads it too. */
const plans = new WeakMap();
export function gardens(S) {
  let P = plans.get(S); if (P) return P;
  const F = frontage(S), R = (b, w) => S.rand('garden', b.x, b.z, w);
  const lawns = S.ground.areas.yard ?? [], soft = (x, z) => ['grass', 'wood'].includes(S.surface(x, z)) || ['lawn', 'wood'].includes(S.cover(x, z)) || lawns.some((p) => inRing(p[0], x, z));
  const green = (b) => b.cols.every((c) => soft(c.x + c.nx * (b.d0 + 0.58), c.z + c.nz * (b.d0 + 0.58)));
  P = F.beds.map((b) => {
    const r = b.seed, deep = b.depth, kind = b.row ? (r < 0.42 ? 'ivy' : r < 0.74 || deep < 1.4 ? 'mulch' : 'lawn') : deep < 1.2 ? 'mulch' : r < 0.6 ? 'lawn' : 'mulch';
    // a clipped hedge behind the edge stone of some, never of the thin ones
    const hedge = deep > 1.5 && b.len > 2 && kind !== 'ivy' && R(b, 'hedge') < (b.row ? 0.45 : 0.55);
    // a background house has its lawn from the ground bake, and here a hedge or nothing (nothing where it stands on paving)
    if (S.backdrop.has(b.osm)) return { ...b, kind: 'plain', hedge: deep > 1.2 && b.len > 2 && R(b, 'hedge') < 0.24 && green(b), shrubs: [], edged: false };
    const shrubs = [], n = b.cols.length, at = (i, d) => { const c = b.cols[i]; return [c.x + c.nx * d, c.z + c.nz * d]; };
    let bare = 0; // of a mulched bed: never long without a plant
    if (kind !== 'lawn') for (let i = 0; i < n; i += kind === 'ivy' ? 5 : 2) {
      const c = b.cols[i], room = c.d1 - b.d0 - EDGE.w, q = S.rand('garden', c.x, c.z, 'shrub'); if (q > (kind === 'ivy' ? 0.3 : b.row ? 0.66 : 0.4) && (kind === 'ivy' || bare++ < 2)) continue;
      const rad = 0.28 + 0.24 * S.rand('garden', c.x, c.z, 'r'), back = b.d0 + EDGE.w + (hedge ? 0.75 : 0) + rad * 1.05, end = c.d1 - rad * 1.05; if (end < back || room < 0.7) continue;
      // most against the house, some to the front
      const [x, z] = at(i, q < 0.18 ? back : end - 0.25 * S.rand('garden', c.x, c.z, 'd') * (end - back)); if (Math.min(i, n - 1 - i) * FRONT.step < rad * 1.1 || F.blocked(x, z, rad * 0.8) || !S.free(x, z, 0.3) || [0, 1, 2, 3, 4, 5, 6, 7].some((e) => S.buildingAt(x + rad * 1.15 * Math.cos(e * 0.785), z + rad * 1.15 * Math.sin(e * 0.785)))) continue;
      bare = 0;
      shrubs.push({ x, z, r: rad, h: rad * (1.25 + 0.7 * S.rand('garden', c.x, c.z, 'h')), v: Math.floor(q * 37) % 4, turn: Math.floor(q * 97) % 8 * Math.PI / 4 });
    }
    return { ...b, kind, hedge, shrubs, edged: b.row || kind === 'mulch' };
  }).filter((b) => b.kind !== 'plain' || b.hedge);
  // the railed areas: planted, or left as stone
  P.areas = F.areas.filter((a) => a.w > 0.8 && a.d > 0.6 && S.rand('garden', a.x, a.z, 'area') < 0.72).map((a) => ({ ...a, kind: S.rand('garden', a.x, a.z, 'kind') < 0.6 ? 'ivy' : 'mulch' }));
  plans.set(S, P);
  return P;
}
/** The outline of a bed in pieces of up to `long` columns: fn(i, j) for columns i to j with a straight back. */
function pieces(b, long, fn) {
  const c = b.cols, off = (k) => (k >= 0 && k + 1 < c.length ? c[k + 1].d1 - c[k].d1 : NaN); let i = 0;
  while (i < c.length - 1) {
    let j = i + 1; const jump = Math.abs(off(i)) > 0.55 && !(Math.abs(off(i - 1) - off(i)) < 0.15 || Math.abs(off(i + 1) - off(i)) < 0.15); // (a wall askew to the kerb is no jump)
    if (!jump) while (j < c.length - 1 && j - i < long) {
      const t = (k) => c[i].d1 + ((c[j + 1].d1 - c[i].d1) * (k - i)) / (j + 1 - i); let ok = c[j + 1].nx * c[i].nx + c[j + 1].nz * c[i].nz > 0.999;
      for (let k = i + 1; k <= j && ok; k++) ok = Math.abs(t(k) - c[k].d1) < 0.07;
      if (!ok) break; j++;
    }
    fn(i, j, jump ? Math.min(c[i].d1, c[j].d1) : null); i = j;
  }
}
/** A place on the bed itself to draw from: the kerb line's own height would be the road's. */
const from = (b, i) => { const c = b.cols[i], d = b.d0 + 0.3; return { ...c, x: c.x + c.nx * d, z: c.z + c.nz * d }; };
const P2 = (b, i, d, o) => { const c = b.cols[i]; return [c.x + c.nx * d - o.x, c.z + c.nz * d - o.z]; };
/** Sides where the edging turns in to the house: those with nothing built beside them. */
const returns = (S, b) => { const F = frontage(S), n = b.cols.length - 1; return [0, n].map((i) => { const c = b.cols[i], s = i ? 1 : -1, d = b.d0 + 0.45; return !F.blocked(c.x + c.nx * d - c.nz * -s * 0.25, c.z + c.nz * d + c.nx * -s * 0.25, 0.22); }); };

export function far(S, out) {
  for (const b of gardens(S)) if (b.kind !== 'plain') {
    const y = FILL[b.kind], mat = b.kind === 'ivy' ? 'front_gardens_ivyground' : b.kind === 'lawn' ? 'front_gardens_lawn' : 'mulch', e = b.edged ? EDGE.w * 0.8 : 0;
    // the ground of the bed: pieces that share their corners, all from one origin, so that no crack opens between them
    const m = from(b, b.cols.length >> 1);
    out.stand(m.x, m.z, 0, (q) => pieces(b, b.kind === 'lawn' ? 6 : 4, (i, j, d) => {
      const back = (k) => (d ?? b.cols[k].d1) + (b.cols[k].wall ? 0.06 : 0), A = P2(b, i, b.d0 + e, m), B = P2(b, j, b.d0 + e, m);
      up(q, mat, [A, B, P2(b, j, back(j), m), P2(b, i, back(i), m)], y);
      if (!b.edged) wall(q, mat, A, B, 0, y);
    }));
    if (b.edged) line(b, 6, (i, j) => { // the edge stones, one long low block; the close tier lays the single stones over it
      const o = from(b, i);
      out.stand(o.x, o.z, 0, (q) => { const w = EDGE.w - 0.025, h = EDGE.h - 0.02, A = P2(b, i, b.d0 + 0.012, o), B = P2(b, j, b.d0 + 0.012, o), C = P2(b, j, b.d0 + w, o), D = P2(b, i, b.d0 + w, o); up(q, 'front_gardens_stone', [A, B, C, D], h); wall(q, 'front_gardens_stone', A, B, 0, h); wall(q, 'front_gardens_stone', C, D, y, h); }, { tone: 0 });
    });
    if (b.edged) returns(S, b).forEach((yes, k) => {
      if (!yes) return; const i = k ? b.cols.length - 1 : 0, o = from(b, i), s = k ? -1 : 1, w = 0.13;
      out.stand(o.x, o.z, 0, (q) => {
        const in2 = (d, t) => { const [x, z] = P2(b, i, d, o); return [x + (o.nz * s) * t, z - (o.nx * s) * t]; };
        const A = in2(b.d0 + 0.02, 0), B = in2(o.d1, 0), C = in2(o.d1, w), D = in2(b.d0 + 0.02, w), h = EDGE.h - 0.03;
        up(q, 'front_gardens_stone', [A, B, C, D], h); if (k) { wall(q, 'front_gardens_stone', A, B, 0, h); } else wall(q, 'front_gardens_stone', B, A, 0, h);
        wall(q, 'front_gardens_stone', k ? C : D, k ? D : C, y, h);
      }, { tone: 0 });
    });
    for (const s of b.shrubs) out.stand(s.x, s.z, s.turn, (q) => shrubBody(q, 'front_gardens_shrub', s.r, s.h, s.v), { y: y - 0.02 });
  }
  for (const a of gardens(S).areas) out.stand(a.x, a.z, a.h, (q) => { const w = a.w / 2 - 0.02, d = a.d / 2 - 0.02; q.quad(a.kind === 'ivy' ? 'front_gardens_ivyground' : 'mulch', [-w, 0, d], [w, 0, d], [w, 0, -d], [-w, 0, -d]); }, { y: 0.1 });
  for (const s of areaSpots(S)) if (s.shrub) out.stand(s.x, s.z, s.turn, (q) => shrubBody(q, 'front_gardens_shrub', s.r, s.h, s.v), { y: 0.085 });
}
/** What stands in the railed areas, a spot to about a square metre: { x, z, q (0..1), ivy | shrub ... }. */
const spots_ = new WeakMap();
function areaSpots(S) {
  let L = spots_.get(S); if (L) return L; spots_.set(S, L = []);
  for (const a of gardens(S).areas) if (S.zone(a.x, a.z) !== 'far') {
    const nx = Math.max(1, Math.floor(a.w / 1)), nz = Math.max(1, Math.floor(a.d / 0.9)), C = Math.cos(a.h), N = Math.sin(a.h);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const q = S.rand(id, a.x + i, a.z + k, 'a'), u = ((i + 0.5) / nx - 0.5) * Math.max(0, a.w - 0.9), v = ((k + 0.5) / nz - 0.5) * Math.max(0, a.d - 1), x = a.x + u * C + v * N, z = a.z - u * N + v * C;
      if (S.buildingAt(x, z) || S.buildingAt(x + N * 0.3, z + C * 0.3) || S.buildingAt(x - N * 0.3, z - C * 0.3)) continue;
      if (a.kind === 'ivy') L.push({ x, z, q, ivy: true });
      else if (q < 0.4) L.push({ x, z, q, shrub: true, turn: Math.floor(q * 30) * 0.8, r: 0.22 + 0.2 * q, h: 0.25 + 0.22 * q, v: i & 3 });
    }
  }
  return L;
}
/** A level quad whatever the order of its corners [x, z]. */
function up(q, mat, p, y) {
  const s = (p[2][0] - p[0][0]) * (p[3][1] - p[1][1]) - (p[2][1] - p[0][1]) * (p[3][0] - p[1][0]); if (Math.abs(s) < 1e-4) return;
  const v = p.map(([x, z]) => [x, y, z]); q.quad(mat, ...(s < 0 ? v : v.reverse()));
}
/** An upright face from A to B, seen from the side the kerb is on (A to B along the kerb: the walk on the right). */
function wall(q, mat, A, B, y0, y1) { if (Math.hypot(A[0] - B[0], A[1] - B[1]) > 0.01) q.quad(mat, [A[0], y0, A[1]], [A[0], y1, A[1]], [B[0], y1, B[1]], [B[0], y0, B[1]]); }
function line(b, long, fn) { const c = b.cols; let i = 0; while (i < c.length - 1) { let j = i + 1; while (j < c.length - 1 && j - i < long && c[j + 1].nx * c[i].nx + c[j + 1].nz * c[i].nz > 0.9995) j++; fn(i, j); i = j; } }

const LONG = [0.75, 0.95, 1.15, 1.4];
export function build(S, B) {
  // nothing pokes through a wall
  const out = { stand: (x, z, h, fn, o) => { const r = o ? 0.46 : 0.05; for (let k = 0; k < 8; k++) if (S.buildingAt(x + r * Math.cos(k * 0.785), z + r * Math.sin(k * 0.785))) return; B.stand(x, z, h, fn, o); } };
  for (const b of gardens(S)) if (b.kind !== 'plain') {
    const R = (x, z, w) => S.rand(id, x, z, w), y = FILL[b.kind];
    if (b.edged) line(b, 1e9, (i, j) => { // single stones, each a little out of line
      const a = P2(b, i, b.d0, { x: 0, z: 0 }), e = P2(b, j, b.d0, { x: 0, z: 0 }), L = Math.hypot(e[0] - a[0], e[1] - a[1]), ux = (e[0] - a[0]) / L, uz = (e[1] - a[1]) / L, c = b.cols[i];
      for (let t = 0; t < L - 0.05;) {
        const k = Math.floor(R(a[0] + t, a[1], 'long') * 4), l = Math.min(LONG[k], L - t), x = a[0] + ux * (t + l / 2) + c.nx * EDGE.w / 2, z = a[1] + uz * (t + l / 2) + c.nz * EDGE.w / 2, q = R(x, z, 'q');
        if ([-0.55, 0, 0.55].some((e) => S.buildingAt(x + ux * l * e + c.nx * 0.12, z + uz * l * e + c.nz * 0.12))) { t += l; continue; }
        out.stand(x, z, S.facing(c.nx, c.nz) + (q - 0.5) * 0.022, (o) => box(o, q > 0.7 ? 'front_gardens_stone_old' : 'front_gardens_stone', Math.max(0.12, Math.round((l - 0.012) * 50) / 50), 0.145 + 0.01 * Math.round(q * 2), EDGE.w + 0.01, { bevel: 0.012 }));
        t += l;
      }
    });
    // what grows: thick at the front, where a player walks by, thin at the back
    const front = b.d0 + (b.edged ? EDGE.w : 0);
    if (b.kind !== 'mulch') for (let i = 0; i < b.cols.length - 1; i++) {
      const c = b.cols[i], back = Math.min(c.d1, b.cols[i + 1].d1), sx = c.nz * FRONT.step, sz = -c.nx * FRONT.step;
      const spots = b.kind === 'ivy' ? (b.row ? [0.12, 0.45, 0.95, 1.7, 2.8, 4.4] : [0.12, 0.6, 1.6]) : b.row ? [0.03, 0.06, 0.14, 0.4, 0.95, 1.7, 2.7] : [0.05, 0.12];
      for (let k = 0; k < spots.length; k++) {
        const d = front + spots[k] * (0.85 + 0.3 * R(c.x, c.z, k)), t = R(c.z, c.x, k); if (d > back - 0.36) break;
        const x = c.x + c.nx * d + sx * t, z = c.z + c.nz * d + sz * t, v = Math.floor(R(x, z, 'v') * 5); if (S.buildingAt(x + c.nx * 0.3, z + c.nz * 0.3)) break; const h = Math.floor(R(x, z, 'h') * 12) * Math.PI / 6;
        if (b.kind === 'ivy') out.stand(x, z, h, (o) => ivyPatch(o, IVY, v, k > 2 ? 1.4 : 1.1), { y: y - 0.02 });
        else out.stand(x, z, h, (o) => tuft(o, BLADES, v, k < 3 ? 0.09 : 0.07, 0.07), { y: y - 0.005 });
      }
      if (b.kind === 'ivy' && b.edged && R(c.x, c.z, 'over') < 0.3) { // a runner over the stone
        const d = b.d0 + 0.1; out.stand(c.x + c.nx * d + sx / 2, c.z + c.nz * d + sz / 2, Math.round(R(c.x, c.z, 'o') * 6), (o) => ivyPatch(o, IVY, 1, 0.55), { y: EDGE.h - 0.015 });
      }
    }
    if (b.kind === 'mulch') for (let i = 0; i < b.cols.length; i += b.row ? 1 : 2) for (let k = 0; k < 2; k++) { // bark lying about, a few seedlings
      const c = b.cols[i], d = front + 0.08 + (k ? 0.5 * k : 0.12) * R(c.x, c.z, k); if (d > c.d1 - 0.3) break;
      const x = c.x + c.nx * d, z = c.z + c.nz * d, q = R(x, z, 'bark');
      out.stand(x, z, Math.floor(q * 9) * 0.7, (o) => { for (let e = 0; e < 3; e++) leaf(o, e & 1 ? 'timber_dark' : 'front_gardens_stone_old', [0.13 * Math.cos(e * 1.9 + k), 0.008, 0.11 * Math.sin(e * 1.9 + k)], [0.2 * (e - 1.5), 1, 0.3], 0.06 + 0.01 * e, e * 1.3, 0.35); if (q > 0.8) ivyPatch(o, SPRIGS, 2, 0.5); }, { y });
    }
    for (const s of b.shrubs) B.stand(s.x, s.z, s.turn, (o) => shrubLeaves(o, SPRIGS, s.r, s.h, s.v, b.row ? 44 : 30), { y: y - 0.02 });
  }
  for (const s of areaSpots(S)) {
    if (s.ivy) out.stand(s.x, s.z, Math.floor(s.q * 12) * Math.PI / 6, (o) => ivyPatch(o, IVY, Math.floor(s.q * 5), 1.35), { y: 0.085 });
    else out.stand(s.x, s.z, s.turn, (o) => shrubLeaves(o, SPRIGS, s.r, s.h, s.v, 34, 0.09), { y: 0.085 });
  }
}
/** Shrubs whose leaves reach over 0.4 m stop the player; they stand well behind the walk and beside the ways to the doors. */
export const solid = (S) => gardens(S).flatMap((b) => b.shrubs.filter((s) => s.h > 0.3).map((s) => ({ x: s.x, z: s.z, h: 0, w: s.r * 1.3, d: s.r * 1.3, top: s.h + 0.05 })));
