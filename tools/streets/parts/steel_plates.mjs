// Steel road plates over trenches: one plate, a larger one, or two or three side by side with a dark joint, two
// round lifting holes in each, and cold asphalt smeared round all edges as a ramp. Blank. A few places on the whole map.
// No study measured one: plate 1.2 x 2.4 m and 1.5 x 3.0 m, joint 1 cm, ramp 15 to 30 cm wide, holes 50 mm: all
// ESTIMATE (common plate sizes). A real plate is about 25 mm thick; the paving holds 2 cm, so this one is thinner.
import { level, disc } from '../kit.mjs';

export const id = 'steel_plates';
export const order = 28;
export const budget = 150;
export const materials = {
  steel_plates_rust: { color: 0x6b5a4f, kind: 'tread', vary: 0.1 },   // a plate that lay in the yard
  steel_plates_stain: { color: 0x5c4b41, kind: 'iron', vary: 0.12 },  // rust on edges and in patches
};

const JOINT = 0.01, RAMP = 0.3;                   // widest ramp
// n plates, each `long` x `wide`; they lie side by side along their short sides
const KINDS = {
  one: { n: 1, long: 2.4, wide: 1.2 }, big: { n: 1, long: 3, wide: 1.5 },
  two: { n: 2, long: 2.4, wide: 1.2 }, three: { n: 3, long: 2.4, wide: 1.2 },
};
const AVENUE = 6, OTHER = 5;                      // places on Commonwealth Avenue and in the streets round it (ESTIMATE)
// dark under the joint, foot and head of the ramp, plate, stain, holes: 3 mm between any two that lie over each other
const DARK = 0.004, HEAD = 0.011, TOP = 0.014, STAIN = 0.017, HOLE = 0.02;

/** Half sizes [along the street, across it] of the steel. */
function halves(kind, across) {
  const K = KINDS[kind], row = (K.n * K.wide + (K.n - 1) * JOINT) / 2, l = K.long / 2;
  return across ? [row, l] : [l, row];
}

export function claim(S) {
  const spots = [], avenue = [], signals = S.net.intersections.filter((n) => n.kind === 'junction');
  S.inLanes(3, (p) => {
    const l = p.lane;
    if (l.main && l.cls === 'primary') avenue.push({ x: p.x, z: p.z });
    if (/^(trunk|busway)/.test(l.cls) || l.width < 2.9 || l.length < 30 || p.s < 9 || p.s > l.length - 12) return;
    spots.push({ ...p, main: l.main, key: S.rand(id, p.x, p.z, 'first') });
  });
  spots.sort((a, b) => a.key - b.key || a.x - b.x || a.z - b.z);

  const placed = [];
  const put = (p, i) => {
    const R = (w) => S.rand(id, p.x, p.z, w), kind = ['two', 'one', 'three', 'big', 'one'][i % 5];
    // two and three lie across a trench that runs with the street, so their long sides are square to it
    const across = kind === 'three' || (kind === 'two' ? R('way') < 0.6 : kind === 'one' && R('way') < 0.4);
    const [a, b] = halves(kind, across), A = a + RAMP, B = b + RAMP, off = (R('off') - 0.5) * 0.5;
    const x = p.x + p.nx * off, z = p.z + p.nz * off, at = (u, v) => [x + p.tx * u + p.nx * v, z + p.tz * u + p.nz * v];
    if (S.near(signals, x, z, 16).length || S.near(S.crossings, x, z, 9).length) return false;
    for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) {
      const q = at((u / 4) * (A + 0.35), (v / 4) * (B + 0.15));
      if (S.surface(...q) !== 'carriageway' || S.parked(...q, 0.1)) return false;
    }
    // discs over the whole of it: one in the middle, and a grid out to the corners
    const nu = Math.ceil(A / 0.5), nv = Math.ceil(B / 0.5), r = Math.hypot(A / nu, B / nv), discs = [[x, z, Math.hypot(A, B) * 0.68]];
    for (let u = 0; u < nu; u++) for (let v = 0; v < nv; v++) discs.push([...at(((2 * u + 1) / nu - 1) * A, ((2 * v + 1) / nv - 1) * B), r]);
    if (discs.some((d) => !S.free(...d))) return false;
    discs.forEach((d, k) => S.claim(id, ...d, k ? {} : { h: p.h, kind, across, plate: true }));
    placed.push({ x, z }); return true;
  };
  const fill = (many, apart, test) => {
    let n = 0;
    for (const p of spots) {
      if (n >= many) return;
      if (test(p) && !S.near(placed.slice(), p.x, p.z, apart).length && put(p, n)) n++;
    }
  };
  fill(AVENUE, 170, (p) => p.main && p.x > -900 && p.x < 900);
  fill(OTHER, 190, (p) => !p.main && S.near(avenue, p.x, p.z, 260).length && !S.near(avenue, p.x, p.z, 25).length);
}

export function build(S, out) {
  for (const c of S.claimed(id)) if (c.plate) out.at(c.x, c.z, c.h, (o) => {
    const K = KINDS[c.kind], R = (...w) => S.rand(id, c.x, c.z, ...w), [a, b] = halves(c.kind, c.across);
    ramp(o, a, b, R);
    level(o, 'gap_dark', 0, 0, 2 * a, 2 * b, DARK);
    o.put([0, 0, 0], [0, c.across ? Math.PI / 2 : 0, 0], () => {       // from here x along the plates' long sides
      const old = Math.floor(R('old') * 5);                            // one of a set is often a rusty one
      for (let i = 0; i < K.n; i++) plate(o, (R('slip', i) - 0.5) * 0.024, (i - (K.n - 1) / 2) * (K.wide + JOINT), K.long, K.wide, i === old ? 'steel_plates_rust' : R('worn') < 0.35 ? 'cast_iron_worn' : 'tread_plate', (...w) => R(i, ...w));
    });
  });
}

function plate(o, x, z, L, W, mat, R) {
  const l = L / 2, w = W / 2, e = 0.004, P = [[-l, w], [l, w], [l, -w], [-l, -w]], Q = [[-l + e, w - e], [l - e, w - e], [l - e, -w + e], [-l + e, -w + e]];
  o.put([x, 0, z], null, () => {
    o.poly(mat, Q.map(([u, v]) => [u, TOP, v]));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad('steel_plates_stain', [P[i][0], DARK, P[i][1]], [P[j][0], DARK, P[j][1]], [Q[j][0], TOP, Q[j][1]], [Q[i][0], TOP, Q[i][1]]); }
    // rust that crept in from one edge
    const m = R('end') < 0.5 ? -1 : 1, s = R('side') < 0.5 ? -1 : 1, u = (R('u') - 0.5) * L * 0.5, k = 0.1 + 0.09 * R('k'), v = w - e - 0.002;
    const S = [[-3.4, 0], [2.4, 0], [1.5, 0.3], [0.5, 0.55], [-0.8, 0.42], [-2.3, 0.23]].map(([p, q]) => [u + m * p * k, STAIN, s * (v - q * k)]);
    o.poly('steel_plates_stain', m * s > 0 ? S : S.reverse());
    for (const t of [-1, 1]) disc(o, 'gap_dark', 0.025, { n: 8, y: HOLE, at: [t * (l - 0.2), 0, 0] });
  });
}

/** Cold asphalt from the edge of the steel to nothing, its outer line ragged; the thin outer part is paler. */
function ramp(o, a, b, R) {
  const P = [], sides = [[-a, b, a, b], [a, b, a, -b], [a, -b, -a, -b], [-a, -b, -a, b]];
  sides.forEach(([x0, z0, x1, z1], k) => {
    const L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, n = L > 2 * (k % 2 ? a : b) ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const t = i ? (i + 0.5 * (R('t', k, i) - 0.5)) / n : 0, w = 0.17 + 0.11 * R('w', k, i), f = 0.4 + 0.25 * R('f', k, i);
      // away from the side; at a corner halfway between its two sides
      let nx = -tz, nz = tx; if (!i) { const c = 0.8; [nx, nz] = [(-tz - tx) * c, (tx - tz) * c]; }
      P.push({ q: [x0 + tx * L * t, HEAD, z0 + tz * L * t], m: [x0 + tx * L * t + nx * w * f, 0.006, z0 + tz * L * t + nz * w * f], e: [x0 + tx * L * t + nx * w, 0.001, z0 + tz * L * t + nz * w] });
    }
  });
  P.forEach((p, i) => { const q = P[(i + 1) % P.length]; o.quad('asphalt_dark', p.m, q.m, q.q, p.q); o.quad('asphalt_patch', p.e, q.e, q.m, p.m); });
}
