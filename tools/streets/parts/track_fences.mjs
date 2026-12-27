// The fences of the reservation from close by: caps, foot plates and brackets of the posts, by their five kinds
// (docs/streets/central.md section 3), the ties of the chain link, the bolts and splices of the guard rail. Posts, rails and pickets are
// drawn by src/transit.js; everything here sits on them. Sizes ESTIMATE.
import { box, bolt, lathe, dome, tube } from '../kit.mjs';
import { tramLine, FENCES, GUARD, Y } from '../line.mjs';

export const id = 'track_fences';
export const order = 93;
export const budget = 3500;
export const materials = {
  track_fences_rust: { color: 0x6a4433, kind: 'paint', vary: 0.12 }, track_fences_black: { color: 0x1d1e20, kind: 'paint', vary: 0.06 },
  track_fences_picket: { color: 0x3b4043, kind: 'paint', vary: 0.06 }, track_fences_grey: { color: 0x8c9194, kind: 'metal', vary: 0.06 },
  track_fences_guard: { color: 0x77655a, kind: 'iron', vary: 0.12 },
};
const MAT = { rust: 'track_fences_rust', black: 'track_fences_black', tall: 'track_fences_black', picket: 'track_fences_picket', greypicket: 'track_fences_grey', greybar: 'track_fences_grey', chain: 'galvanised' };

function post(o, p, buried) {
  const F = FENCES[p.style], m = MAT[p.style], top = F.height + 0.05, w = 0.05;
  if (p.style === 'chain') {
    lathe(o, m, [[0.036, top - 0.03], [0.036, top], ...dome(0.036, top, 0.022, 2)], { n: 8 });
    for (const y of [0.16, 0.5, 0.84, 1.06]) lathe(o, m, [[0.034, y - 0.012], [0.034, y + 0.012]], { n: 8, cap: false }); // the bands that hold the mesh
    return;
  }
  // a cap with four slopes, a foot plate with its bolts, an angle under each rail
  box(o, m, w + 0.012, 0.012, w + 0.012, { bevel: 0, at: [0, top, 0] });
  const a = (w + 0.012) / 2, y = top + 0.012, t = y + 0.02; for (const [x0, z0, x1, z1] of [[-a, a, a, a], [a, a, a, -a], [a, -a, -a, -a], [-a, -a, -a, a]]) o.tri(m, [x0, y, z0], [x1, y, z1], [0, t, 0]);
  if (p.side !== 0 && !buried) { box(o, m, 0.13, 0.012, 0.13, { bevel: 0, at: [0, 0.022, 0] }); for (const x of [-0.048, 0.048]) box(o, 'galvanised', 0.018, 0.01, 0.018, { bevel: 0, at: [x, 0.034, x > 0 ? 0.045 : -0.045] }); }
  for (const r of F.rails) box(o, m, 0.12, 0.046, 0.036, { bevel: 0, at: [0, r - 0.006, 0] });
}

export function claim() {}
export function build(S, out) {
  const T = tramLine(S);
  const buried = (p) => { const q = T.at(p.s, p.side, p.d); return S.lamps.some((l) => Math.hypot(l.x - q.x, l.z - q.z) < 0.5); }; // a foot plate under the bed of a street lamp
  for (const p of T.posts) T.put(out, p.s, p.side, p.d, p.y, (o) => post(o, p, buried(p)), { tone: 0 });
  // the top rail of the chain link is a pipe
  for (const m of T.L.middle) if (m.style === 'chain') for (let s = m.s0 + 1.25; s < m.s1; s += 2.5) if (s > T.D.cutLength + 1.3) T.put(out, s, 0, 0, Y.bed - 0.03 + FENCES.chain.rails[1] + 0.02, (o) => tube(o, 'galvanised', [[-1.26, 0, 0], [1.26, 0, 0]], 0.021, { n: 6, caps: '' }), { tone: 0 });
  // the guard rail: a splice with eight bolts every second bay, one bolt at the others, a block between beam and post
  for (const b of T.L.barriers) {
    if (!b.guard || b.s1 - b.s0 < 3.2) continue;
    const g0 = b.s0 + 0.6, g1 = b.s1 - 0.6, n = Math.max(1, Math.round((g1 - g0) / GUARD.post)), y0 = GUARD.top - GUARD.beam, M = 'track_fences_guard';
    for (let k = 0; k <= n; k++) T.put(out, g0 + ((g1 - g0) * k) / n, b.side, GUARD.offset, 0, (o) => {
      const y = y0 + 0.155, splice = k % 2 === 1 && k < n;
      bolt(o, 0.02, { mat: M, kind: 'dome', at: [0, y, 0.002], turn: [Math.PI / 2, 0, 0] });
      if (splice) for (const [x, v] of [[-0.1, y0 + 0.085], [0.1, y0 + 0.225], [-0.1, y0 + 0.225], [0.1, y0 + 0.085]]) bolt(o, 0.016, { mat: 'galvanised', kind: 'dome', at: [x, v, 0.046], turn: [Math.PI / 2, 0, 0] });
    }, { tone: 0 });
    // each end: a rounded shoe
    for (const [s, w] of [[g0, -1], [g1, 1]]) {
      const p = T.at(s, b.side, 0), r = T.at(s + 0.5 * w, b.side, 0), e = (r.x - p.x) * Math.cos(p.h) - (r.z - p.z) * Math.sin(p.h) > 0 ? 1 : -1;
      T.put(out, s, b.side, GUARD.offset, y0, (o) => {
        const P = [[0, 0.02], [0.16, 0.012], [0.26, -0.05], [0.24, -0.13]], h = GUARD.beam;
        for (let i = 0; i + 1 < P.length; i++) { const [xa, za] = P[i], [xb, zb] = P[i + 1], q = [[e * xa, 0, za], [e * xb, 0, zb], [e * xb, h, zb], [e * xa, h, za]]; o.quad(M, ...q); o.quad(M, q[1], q[0], q[3], q[2]); }
      }, { tone: 0 });
    }
  }
}
