// Timber utility poles with crossarms, wires, a few transformers and the drops to the houses, on the streets
// where such poles were seen: Ashford, Gardner, Malvern, Buswell, Mountfort, Medfield, Monmouth (docs/streets/
// poles_signs.md 1.5), and in the streets of wooden houses in the west (ESTIMATE). Nobody publishes the poles one by one, so the place along the street is a rule: one side,
// behind the kerb, every 33 to 40 m, off walk lines, ramps and trees. Trunk, arm and wires are drawn at every distance by
// src/street-lines.js; this part adds what one sees from near. No lettering, no tags.
import { bar, box, dome, lathe, tube } from '../kit.mjs';
import { DATA, inTheWay } from '../alleys.mjs';

export const id = 'utility_poles';
export const order = 28;
export const budget = 1500;
export const materials = {
  utility_poles_wood: { color: 0x786b5b, kind: 'wood', vary: 0.12 },
  utility_poles_foot: { color: 0x4a443b, kind: 'wood', vary: 0.1 },    // the tarred end
  utility_poles_can: { color: 0xa1a5a5, kind: 'paint', vary: 0.05 },
  utility_poles_insulator: { color: 0x6b5a4a, kind: 'glass', vary: 0.05 },
};
const WOOD = 0x786b5b, WIRE = 0x24262a, R0 = 0.15, R1 = 0.11, TOP = 10.6, ARM = [-1.08, -0.42, 0.42, 1.08], SIDE = { 'Mountfort Street': 1 }; // seen on its south side
const poles = [], wires = [];

/** The map cuts a street at every junction: its pieces end to end again. */
function joined() {
  const out = [];
  for (const name of new Set(DATA.poleStreets.map((s) => s.name))) {
    const left = DATA.poleStreets.filter((s) => s.name === name).map((s) => [...s.pts]);
    const rev = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
    while (left.length) {
      let p = left.shift();
      for (let again = true; again;) {
        again = false;
        for (let k = 0; k < left.length; k++) for (const q of [left[k], rev(left[k])]) {
          const end = Math.hypot(p.at(-2) - q[0], p.at(-1) - q[1]) < 1, start = Math.hypot(q.at(-2) - p[0], q.at(-1) - p[1]) < 1;
          if (end || start) { p = end ? [...p, ...q.slice(2)] : [...q, ...p.slice(2)]; left.splice(k, 1); again = true; break; }
        }
      }
      out.push({ name, pts: p });
    }
  }
  return out;
}

export function claim(S) {
  poles.length = 0; wires.length = 0;
  for (const st of joined()) {
    const p = st.pts, cum = [0]; for (let i = 2; i < p.length; i += 2) cum.push(cum.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    const L = cum.at(-1); if (L < 45) continue;
    const at = (s) => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const l = cum[i + 1] - cum[i] || 1, t = (s - cum[i]) / l, ux = (p[2 * i + 2] - p[2 * i]) / l, uz = (p[2 * i + 3] - p[2 * i + 1]) / l; return { x: p[2 * i] + (p[2 * i + 2] - p[2 * i]) * t, z: p[2 * i + 1] + (p[2 * i + 3] - p[2 * i + 1]) * t, ux, uz }; };
    /** just behind the kerb on side k (1: right of the way), or null */
    const place = (s, k) => {
      const c = at(s); let nx = -c.uz * k, nz = c.ux * k; if (SIDE[st.name] && nz < 0) { nx = -nx; nz = -nz; }
      for (let d = 2; d < 9; d += 0.1) {
        const x = c.x + nx * d, z = c.z + nz * d;
        if (S.y(x, z) < -0.001) continue;
        const px = x + nx * 0.42, pz = z + nz * 0.42;
        if (S.surface(px, pz) !== 'sidewalk' || inTheWay(S, px, pz, 0.18) || !S.free(px, pz, 0.35) || !S.collision.isFree(px, pz, 0.6) || S.aprons.some((a) => Math.hypot(a.x - px, a.z - pz) < a.half + 1)) return null;
        return { x: px, z: pz, nx, nz, ux: c.ux, uz: c.uz };
      }
      return null;
    };
    const line = (k) => { const got = []; for (let s = 6; s < L - 4;) { let q = null, e = s; for (const o of [0, 1, -1, 2, -2, 3, -3, 4, 5, 6, 7]) { q = s + o > 3 && s + o < L - 3 ? place(s + o, k) : null; if (q) { e = s + o; break; } } if (q) got.push({ ...q, s: e }); s = (q ? e : s) + 33 + S.rand(id, st.name, s, k) * 7; } return got; };
    const a = line(1), b = SIDE[st.name] ? [] : line(-1), row = a.length >= b.length ? a : b;
    let last = null;
    for (const q of row) {
      if (!S.claim(id, q.x, q.z, 0.35, {}, {})) continue;
      const r = (w) => S.rand(id, q.x, q.z, w), top = TOP + (r('top') - 0.5) * 1.2;
      const o = { ...q, y: S.foot(q.x, q.z), top, lx: (r('lx') - 0.5) * 0.32, lz: (r('lz') - 0.5) * 0.32, h: Math.atan2(q.nx, q.nz), can: r('can') < 0.22, pipe: r('pipe') < 0.35, first: true, end: true };
      if (last && q.s - last.s < 62 && span(S, last, o)) { last.end = false; o.first = false; }
      poles.push(o); last = o;
    }
  }
  drops(S);
}
/** A point of the trunk or its arm: u metres across the street, v below the top. */
const tip = (p, u, y) => { const t = y / p.top; return [p.x + p.lx * t + p.nx * u, p.y + y, p.z + p.lz * t + p.nz * u]; };
function span(S, a, b) {
  for (let t = 0.05; t < 1; t += 0.05) if (S.buildingAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  const L = Math.hypot(a.x - b.x, a.z - b.z), put = (u, ya, yb, r, k) => wires.push({ a: tip(a, u, ya), b: tip(b, u, yb), sag: L * k, r, color: WIRE });
  for (const u of ARM) put(u, a.top - 0.335, b.top - 0.335, 0.015, 0.012 + (u + 1.1) * 0.001);
  put(-0.14, a.top - 3.1, b.top - 3.1, 0.018, 0.015); put(-0.16, a.top - 4.2, b.top - 4.2, 0.03, 0.013); // the black bundles below
  return true;
}
/** From every second pole a wire to the nearest house on either side. */
function drops(S) {
  poles.forEach((p, i) => {
    for (const k of [1, -1]) if ((i + (k > 0 ? 0 : 1)) % 2 === 0) for (let d = 1; d < 21; d += 0.25) {
      const a = (S.rand(id, p.x, p.z, k) - 0.5) * 0.7, dx = p.nx * k * Math.cos(a) + p.ux * Math.sin(a), dz = p.nz * k * Math.cos(a) + p.uz * Math.sin(a), x = p.x + dx * d, z = p.z + dz * d;
      if (!S.buildingAt(x, z)) continue;
      if (d > 4) { wires.push({ a: tip(p, 0.12 * k, p.top - 3.3), b: [x - dx * 0.2, 5.3, z - dz * 0.2], sag: d * 0.02, r: 0.014, color: WIRE, drop: true }); p.drop = true; }
      break;
    }
  });
}

export function build(S, out) {
  for (const p of poles) for (const high of [false, true]) out.stand(p.x, p.z, p.h, (o) => {
    // the item's +x runs along the street, +z away from the road
    const C = Math.cos(p.h), N = Math.sin(p.h), lx = p.lx * C - p.lz * N, lz = p.lx * N + p.lz * C, w = 'utility_poles_wood', at = (y) => [lx * y / p.top, y, lz * y / p.top], r = (y) => R0 + (R1 - R0) * y / p.top + 0.012;
    if (high) return top(o, p, at, r);
    const ys = [0, 0.7, 3.5, 7, p.top + 0.01];
    for (let i = 0; i < 4; i++) tube(o, i ? w : 'utility_poles_foot', [at(ys[i]), at(ys[i + 1])], r((ys[i] + ys[i + 1]) / 2), { n: 10, caps: i === 3 ? 'end' : '' });
    lathe(o, 'soil', [[0.27, 0.002], [0.17, 0.035]], { n: 10, cap: false });
    for (const y of [2.4, 6.1]) tube(o, 'galvanised', [at(y - 0.02), at(y + 0.02)], r(y) + 0.004, { n: 10, caps: '' });
    box(o, 'galvanised', 0.05, 0.09, 0.004, { bevel: 0, at: [0, 1.62, r(1.62) + 0.001] }); // a blank number plate
    if (p.pipe) { const x = r(1) * 0.75, z = r(1) * 0.85; tube(o, 'galvanised', [[x, 0, z], [x + lx * 0.6, 6.3, z + lz * 0.6]], 0.035, { n: 7, caps: 'end' }); for (const s of [0.6, 2.2, 3.8, 5.4]) box(o, 'galvanised', 0.12, 0.03, 0.03, { bevel: 0, at: [x + lx * s / p.top, s, z + 0.02 + lz * s / p.top] }); }
  });
  for (const v of wires) if (v.drop) { const [x, y, z] = v.b; out.stand(x, z, 0, (o) => box(o, 'galvanised', 0.06, 0.12, 0.06, { bevel: 0 }), { y: y - 0.06 - S.foot(x, z) }); }
}
/** What hangs up there: arm, insulators, pins, now and then a transformer. */
function top(o, p, at, r) {
  const w = 'utility_poles_wood';
  // the arm, across the street, with braces and four insulators
  const y = p.top - 0.5, [ax, , az] = at(y), arm = ax + r(y) + 0.04;
  bar(o, w, [arm, y, az - 1.2], [arm, y, az + 1.2], 0.09, 0.115);
  for (const k of [1, -1]) bar(o, 'galvanised', [arm, y - 0.05, az + 0.62 * k], [arm - 0.02, y - 0.66, az], 0.03, 0.006, { ends: false });
  for (const u of ARM) lathe(o, 'utility_poles_insulator', [[0.013, 0], [0.013, 0.05], [0.045, 0.055], [0.036, 0.085], [0.045, 0.095], [0.03, 0.125]], { n: 6, at: [arm, y + 0.055, az + u] });
  // steel pins to climb by, from above a man's reach
  for (let q = 0, s = 3.2; s < p.top - 1.6; s += 0.45, q++) { const [px, , pz] = at(s), k = q % 2 ? 1 : -1; bar(o, 'galvanised', [px + k * r(s) * 0.9, s, pz], [px + k * (r(s) + 0.13), s, pz], 0.016, 0.016); }
  if (p.can) { const s = p.top - 2.3, [px, , pz] = at(s), z = pz + r(s) + 0.3; lathe(o, 'utility_poles_can', [[0.22, 0], [0.25, 0.04], [0.25, 0.82], [0.26, 0.84], ...dome(0.26, 0.86, 0.09, 2)], { n: 12, at: [px, s, z] }); for (const v of [0.2, 0.65]) box(o, 'galvanised', 0.12, 0.08, 0.12, { bevel: 0, at: [px, s + v, pz + r(s) + 0.02] }); for (const k of [-0.09, 0.09]) lathe(o, 'utility_poles_insulator', [[0.03, 0], [0.04, 0.06], [0.025, 0.2]], { n: 6, at: [px + k, s + 0.93, z] }); }
}
export const solid = () => poles.map((p) => ({ x: p.x, z: p.z, r: 0.16, top: 3 }));
export const lines = () => [...poles.map((p) => ({ kind: 'pole', x: p.x, z: p.z, y: p.y, lx: p.lx, lz: p.lz, top: p.top, r0: R0, r1: R1, color: WOOD, arm: [p.nx, p.nz] })), ...wires.map(({ a, b, sag, r, color }) => ({ kind: 'wire', a, b, sag: Number(sag.toFixed(3)), r, color }))];
