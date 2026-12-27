// Where Commonwealth Avenue's sidewalks are red brick over their whole width: round the Questrom School of Business and
// the plaza opposite, before Marsh Plaza and at the student union. With what lies in that brick at Questrom: the granite
// along the kerb, the long planted beds with granite rims (their stone, plants and what stops the player:
// tools/streets/parts/questrom_beds.mjs), and the garage's way in, whose ramp goes down inside the building
// (tools/closeup/questrom_garage.py). Pure; world metres, x east, z south.
// Sources, the table of all stretches and what is not known: refs/survey/questrom-walks.md.
import { KERB_WIDTH } from './surface-levels.js';

/** Along the avenue at Questrom, to the east, and from its kerb to the houses. */
const E = [0.98725, 0.1592], N = [0.1592, -0.98725];
/** x along the north kerb, v metres from it towards the houses. */
const at = (x, v) => [x + N[0] * v, 64.09 + (x - 580.38) * 0.16031 + N[1] * v];

const DRIVE = { x0: 673.45, x1: 679.75, round: 2, line: 0.3 };   // its sides at the kerb
/** Brick from the kerb to the walls. The outlines run on under the buildings and over the kerb: neither is seen. */
export const BRICK = {
  avenue: [575.4, 60.5, 577.2, 63.8, 580, 64.9, 679.7, 80.8, 681.6, 68, 681.9, 64.4, 676.6, 64, 675.5, 68.4, 673, 68.8, 629.4, 61.6, 629.4, 58, 612.4, 55, 612.4, 52.6, 593.8, 49.6, 588.6, 46.2, 577.6, 46.2],
  silber: [583.3, 15.4, 599, 17.9, 593.4, 21, 588.9, 46.4, 577.4, 46.4],
  plaza: [570.3, 96.4, 575.5, 96.6, 679.4, 113.2, 678.4, 121.6, 675.8, 127, 645, 122, 641, 119.2, 634.6, 143.9, 638.6, 144.5, 636.7, 152, 562.4, 140.1, 568, 103.4],
  marsh: [38.6, -24.6, 60, -20.9, 90, -16, 119.6, -11.2, 118.6, -20.2, 112.71, -21.07, 49.74, -31.06, 47.8, -32.3, 38.6, -30.6],
  union: [-93.6, -45, -66, -41.4, -40.2, -37.1, -39.4, -46.7, -41.9, -57.9, -38.8, -79.6, -49.3, -81.5, -51.9, -67.8, -70.2, -70.8, -68.1, -81.4, -82.7, -82.6, -82.5, -73.3, -83.8, -64, -88.8, -54.7, -94, -55.6],
};
const PLAZA = new Set(['plaza', 'marsh', 'union']);          // the redder, newer brick

const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
export const onBrick = (x, z) => Object.values(BRICK).some((r) => inRing(r, x, z));
/** At Questrom, where nothing that the land cover survey guessed at may stay. */
const ours = (x, z) => x > 564 && x < 682 && z > 14 && z < 146 && onBrick(x, z);

/** The planted beds along the kerb: [from, to (x at the kerb), from, to (metres from it), radius of the corners]. */
const LONG = [[590.2, 599.8, 2.3, 5.3, 1.2], [601, 642.9, 2.45, 4.4, 0.9], [655.3, 671.2, 2.35, 4.35, 0.95]];
export const RIM = 0.3, RIM_H = 0.24; // m: the granite round them
const rounded = ([x0, x1, v0, v1, r]) => {
  const o = [], q = 4;
  for (const [x, v, a] of [[x0 + r, v0 + r, 180], [x1 - r, v0 + r, 270], [x1 - r, v1 - r, 0], [x0 + r, v1 - r, 90]]) for (let i = 0; i <= q; i++) {
    const t = ((a + (90 * i) / q) * Math.PI) / 180; o.push(...at(x + r * Math.cos(t), v + r * Math.sin(t)));
  }
  return o;
};
export const BEDS = LONG.map(rounded);
export const inBed = (x, z) => BEDS.some((r) => inRing(r, x, z));
/** Middle, length and width of each, for what stops the player. */
export const BED_BOXES = LONG.map(([x0, x1, v0, v1]) => { const [x, z] = at((x0 + x1) / 2, (v0 + v1) / 2); return { x, z, w: (x1 - x0) * 1.0128, d: v1 - v0 }; });
export const ALONG = E, INWARDS = N, HEADING = Math.atan2(N[0], N[1]);
/** The lawn with shrubs at the corner of Silber Way, up to the building, with a flush granite edge on the street sides. */
const LAWN_EDGE = [588.4, 38.1, 586.4, 38.7, 584.2, 37.2, 583.6, 38, 582.9, 41.5, 582.1, 47, 581.9, 50.5, 582.3, 52.7, 583.6, 54.1, 585.6, 55.3, 589.6, 56.1, 593.4, 56.8, 600, 57.9, 610, 59.4, 621, 61, 627.3, 62];
export const LAWN = [...LAWN_EDGE, 627.9, 59.4, 610.4, 56.6, 610.9, 53.8, 592.1, 50.8, 592.5, 48, 587.1, 47.1];

/** The benches that the map has here are three long blocks of granite in the beds' house side: [x, z] of the middle. */
export const BENCHES = [at(617.9, 4.25), at(636, 4.25), at(662.9, 4.2)].map(([x, z]) => ({ x, z }));
const OLD = [[601.1, 64.5], [617.7, 66.6], [637.1, 69.6], [663.1, 76.8]];
export function realBenches(list) {
  const rest = list.filter((b) => !OLD.some(([x, z]) => Math.hypot(b.x - x, b.z - z) < 2.5));
  return rest.length === list.length ? list : [...rest, ...BENCHES.map((b) => ({ ...b, dir: HEADING, back: false }))];
}

/** The garage's ramp: the opening in the ground inside the building, corners at y = 0 (questrom_garage.py: LANE, MOUTH, DEEP). */
const WALL = { a: [674.55, 67.6], len: 9.15 };               // the wall's west end; filled in from the building, see there
const inWall = (u, o) => [WALL.a[0] + E[0] * u - N[0] * o, WALL.a[1] + E[1] * u - N[1] * o];
export const RAMP = [[inWall(0.45, -2.5), inWall(4.15, -2.5), inWall(4.15, -11.6), inWall(0.45, -11.6)]];
/** Is this one of the two mapped garage mouths there? They are one opening, with a gate of its own. */
export const isGarageWay = (x, z) => x > 672 && x < 684 && z > 64 && z < 73;

/** The map with its cover: the lawn as it is, and none where brick is; one tree back into its bed. */
export function questromGround(g) {
  const lawns = g.cover?.areas?.lawn;
  if (lawns) {
    const gone = lawns.map(([r]) => { let n = 0; for (let i = 0; i < r.length; i += 2) if (ours(r[i], r[i + 1])) n++; return n * 4 > r.length; });
    if (gone.some(Boolean)) {
      const now = []; let k = 0; for (const x of gone) now.push(x ? -1 : k++);
      const e = g.cover.edges, edges = [], KIND = 5;          // [kind, polygon, ring, corner, segments]; 5: lawn, the last of COVER_KINDS
      for (let i = 0; i + 4 < e.length; i += 5) if (e[i] !== KIND || now[e[i + 1]] >= 0) edges.push(e[i], e[i] === KIND ? now[e[i + 1]] : e[i + 1], e[i + 2], e[i + 3], e[i + 4]);
      g.cover = { ...g.cover, edges, areas: { ...g.cover.areas, lawn: [...lawns.filter((_, i) => !gone[i]), [LAWN]] } };
    }
  }
  for (let i = 0; i + 1 < (g.trees?.length ?? 0); i += 2) if (Math.hypot(g.trees[i] - 622.1, g.trees[i + 1] - 65.9) < 0.3) [g.trees[i], g.trees[i + 1]] = at(621.6, 3.4);
  return g;
}

/**
 * Painted over the sidewalks (src/ground.js, after the wall and kerb courses). b: FlatBuilder of the sidewalk's level.
 * kerbStrip(g, from, to, colour): a course along the kerb segment g (src/ground-paving.js).
 */
export function paintBrick(b, col, y, { surface, areas, kerbStrip }) {
  const along = (u) => { b.frame = u; }, line = (p, q, w, c) => { // w wide, its left side on p..q
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / L * w, nz = -(q[0] - p[0]) / L * w;
    along([(q[0] - p[0]) / L, (q[1] - p[1]) / L]); b.quad(b.vert(p[0], y, p[1], c), b.vert(q[0], y, q[1], c), b.vert(q[0] - nx, y, q[1] - nz, c), b.vert(p[0] - nx, y, p[1] - nz, c)); b.frame = null;
  };
  /** An open path w wide on one side of p, its joints mitred. */
  const path = (p, w, c) => {
    const n = p.length / 2, nor = (i) => { const x = p[2 * i + 2] - p[2 * i], z = p[2 * i + 3] - p[2 * i + 1], l = Math.hypot(x, z); return [-z / l, x / l]; };
    const at = []; for (let i = 0; i < n; i++) { const a = nor(Math.max(0, i - 1)), e = nor(Math.min(n - 2, i)), k = w / Math.max(0.3, 1 + a[0] * e[0] + a[1] * e[1]); at.push([p[2 * i] + (a[0] + e[0]) * k, p[2 * i + 1] + (a[1] + e[1]) * k]); }
    for (let i = 0; i + 1 < n; i++) {
      const P = [[p[2 * i], p[2 * i + 1]], [p[2 * i + 2], p[2 * i + 3]], at[i + 1], at[i]];
      const L = Math.hypot(p[2 * i + 2] - p[2 * i], p[2 * i + 3] - p[2 * i + 1]);
      along([(p[2 * i + 2] - p[2 * i]) / L, (p[2 * i + 3] - p[2 * i + 1]) / L]); b.quad(...P.map(([x, z]) => b.vert(x, y, z, c))); b.frame = null;
    }
  };
  for (const [k, r] of Object.entries(BRICK)) { along(k === 'silber' ? N : E); b.polygon([r], y, PLAZA.has(k) ? col.plazaBrick : col.walkBrick); b.frame = null; }

  // ---- along the kerbs: slabs of granite behind the stone at Questrom; the narrow strip of brick where the walk is concrete
  for (const k of surface.kerbs) {
    if (k.kind !== 'street' || k.layer !== 0) continue;
    for (const id of k.segs) {
      const g = surface.segs[id], mid = (g.ax + g.bx) / 2, z = (g.az + g.bz) / 2, K = KERB_WIDTH;
      // a straight kerb may be one piece for the whole block: only what of it lies between x0 and x1
      const lay = (x0, x1, w, c) => {
        const t = [x0, x1].map((x) => Math.min(1, Math.max(0, (x - g.ax) / (g.bx - g.ax || 1e-9)))).sort((p, q) => p - q); if ((t[1] - t[0]) * g.L < 0.05) return;
        const P = (k) => [g.ax + (g.bx - g.ax) * k, g.az + (g.bz - g.az) * k], [ax, az] = P(t[0]), [bx, bz] = P(t[1]);
        kerbStrip({ ...g, ax, az, bx, bz, c0: g.c0 + g.L * t[0], L: g.L * (t[1] - t[0]), prev: t[0] > 0 ? -1 : g.prev, next: t[1] < 1 ? -1 : g.next }, K, K + w, c);
      };
      if (g.nz < -0.7 && Math.abs(z - at(mid, 0)[1]) < 3 && Math.min(g.ax, g.bx) < 673.6 && Math.max(g.ax, g.bx) > 576) lay(576, DRIVE.x0 - DRIVE.round, 0.45, col.walkGranite); // Questrom
      else if (g.nz < 0 && mid > 576 && mid < 590 && z > 15 && z < 80 && inRing(BRICK[z > 60 ? 'avenue' : 'silber'], mid + g.nx, z + g.nz)) kerbStrip(g, K, K + 0.45, col.walkGranite); // the corner
      else if (g.nx > 0.7 && mid > 576 && mid < 586 && z > 15.4 && z < 62) kerbStrip(g, K, K + 0.45, col.walkGranite);
      if (k.main && g.nz > 0.7 && z > 105 && z < 135) lay(679.4, 776, 0.5, col.kerbBrick);
      if (k.main && g.nz < -0.7 && z > 50 && z < 64) lay(547, 565, 0.5, col.kerbBrick);
    }
  }
  // ---- Questrom: two pairs of pale bands before the main door, the lawn, the beds, the drive
  for (const x of [643.85, 645.15, 652.5, 653.8]) line(at(x, KERB_WIDTH + 0.45), at(x + 0.2, 9.6), 0.24, col.walkBand);
  b.polygon([LAWN], y, col.grass); path(LAWN_EDGE, 0.2, col.walkGranite);
  for (const r of BEDS) { b.polygon([r], y, col.walkGranite); b.polygon([shrink(r, RIM)], y, col.bedSoil); }
  const D = DRIVE, w = D.line;
  for (const [x, s] of [[D.x0, -1], [D.x1, 1]]) { // its sides curve out to the kerb
    const p = []; for (let i = 0; i <= 5; i++) { const t = (i / 5) * Math.PI / 2; p.push(...at(x + s * D.round * (1 - Math.sin(t)), KERB_WIDTH + D.round * (1 - Math.cos(t)))); }
    p.push(...at(x + 0.05, 12.6)); path(p, s < 0 ? w : -w * 0.6, col.walkGranite);
  }
  for (const v of [4.1, 9]) line(at(D.x0, v), at(D.x1, v), 0.16, col.walkGranite);
  // ---- the student union: a grid of pale stone bands; Marsh Plaza has none
  const U = [-85.4, -53.9], S = (t, v) => [U[0] + 0.98795 * t + 0.15689 * v, U[1] + 0.15689 * t - 0.98795 * v];
  const clip = (t0, v0, t1, v1, w) => { const [ax, az] = S(t0, v0), [bx, bz] = S(t1, v1), L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.25); let from = -1; for (let i = 0; i <= n; i++) { const k = (i + 0.5) / n, inn = i < n && inRing(BRICK.union, ax + (bx - ax) * k, az + (bz - az) * k); if (inn && from < 0) from = i; if (!inn && from >= 0) { const P = (j) => [ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]; line(P(from), P(i), w, col.walkBand); from = -1; } } };
  const ROWS = [0, 3.9, 7.6, 11.4, 15.2, 19, 22.8, 26.6, 30.4];
  for (const v of ROWS) clip(-8, v, 60, v, 0.24);
  for (let i = 0; i + 1 < ROWS.length; i++) for (let t = (i % 2 ? 4.7 : 0) - 9.4; t < 60; t += i < 2 ? 9.4 : 4.7) clip(t, ROWS[i], t, ROWS[i + 1], 0.24);
  // ---- the mapped lawns in the plaza opposite lie in the brick, not under it, each in a frame of stone
  for (const r of areas.grass ?? []) if (inRing(BRICK.plaza, r[0][0], r[0][1])) { b.polygon(r, y, col.walkGranite); b.polygon([shrink(r[0], 0.3)], y, col.grass); }
}
/** A ring moved inwards by d (rounded or blunt corners only). */
export function shrink(r, d) {
  const n = r.length / 2, P = (i) => [r[2 * ((i + n) % n)], r[2 * ((i + n) % n) + 1]], out = []; let a = 0;
  for (let i = 0; i < n; i++) { const p = P(i), q = P(i + 1); a += p[0] * q[1] - q[0] * p[1]; }
  const sg = Math.sign(a), nor = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(-(q[1] - p[1]) / L) * sg, ((q[0] - p[0]) / L) * sg]; };
  for (let i = 0; i < n; i++) { const m = nor(P(i - 1), P(i)), e = nor(P(i), P(i + 1)), k = d / Math.max(0.3, 1 + m[0] * e[0] + m[1] * e[1]), p = P(i); out.push(p[0] + (m[0] + e[0]) * k, p[1] + (m[1] + e[1]) * k); }
  return out;
}
