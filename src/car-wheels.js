// What every model stands on: rim, hub cap, tyre. One row a model (src/car-models.js), no two alike; nobody's real rims.
//
//   WHEELS[body]          the row; LOOKS: all of them in order, wheelOf(name): which one body `name` has (its number in LOOKS)
//   wheelFaces(row)       a close wheel out of faces (src/vehicle-kit.js): hub at the origin, axle along x, outside toward +x, radius 0.335, width 0.225
//   WHEEL_GLSL            the same rows as tables for the shader, which paints the wheels of cars farther off (class 8, src/vehicle-paint.js)
//
// A row:
//   form   'spokes'  n cast spokes, `half` as wide as that share of the rim; split: each in two; twist: swept that many rad; flare: wider outside
//          'steel'   a pressed disc with n holes, `half` their radius; slot: longer than wide
//          'cover'   a closed plastic or metal cover with n narrow slots (0: smooth)
//   rim    its colour: a name of TINT, or 'body': the car's own; hub: the cap's colour; cap: its radius as a share of the rim's; nuts: how many show
//   rr     how much of the wheel is rim: 0.6 a tall soft tyre, 0.76 a low one
//   wall   the tyre's side: WALL; tread: TREAD (`lugs` stand out at the shoulder)
//   glow   a thin ring of light, at that share of the rim
// How wide and high a wheel is stands with the body (`r`, `tw` in src/vehicle-bodies.js, src/vehicle-big.js, VARIANTS in src/car-models.js) and in TYRES here.
import { circle, flat, grid, lathe } from './vehicle-kit.js';
import { MATS, CLS } from './vehicle-bodies.js';

export const WALL = { plain: 0, white: 1, whiteLine: 2, redLine: 3, goldLine: 4, blocks: 5, creamBand: 6 };
export const TREAD = { road: 0, lugs: 1, ribs: 2 };
/** Colours, linear: [r, g, b, how it shines: 0 paint, 1 metal]. */
export const TINT = {
  silver: [0.27, 0.275, 0.285, 1], bright: [0.46, 0.465, 0.475, 1], chrome: [0.6, 0.61, 0.62, 1], dark: [0.055, 0.057, 0.062, 1], black: [0.012, 0.012, 0.013, 0],
  bronze: [0.2, 0.125, 0.06, 1], white: [0.62, 0.61, 0.58, 0], cream: [0.6, 0.5, 0.32, 0], grey: [0.13, 0.135, 0.14, 0], brown: [0.12, 0.055, 0.025, 0], body: [1, 1, 1, 0],
};
const spokes = (n, half, rim, o = {}) => ({ form: 'spokes', n, half, rim, hub: rim, cap: 0.24, nuts: 5, rr: 0.69, wall: 'plain', tread: 'road', ...o });
const steel = (n, half, rim, o = {}) => ({ form: 'steel', n, half, rim, hub: rim, cap: 0.32, nuts: 5, rr: 0.62, wall: 'plain', tread: 'road', ...o });
const cover = (n, half, rim, o = {}) => ({ form: 'cover', n, half, rim, hub: rim, cap: 0.2, nuts: 0, rr: 0.67, wall: 'plain', tread: 'road', ...o });

export const WHEELS = {
  // Hoopsen: what the brochure called sensible
  suvA: spokes(5, 0.15, 'silver'),
  suvA2: spokes(5, 0.065, 'black', { split: true, wall: 'redLine', rr: 0.72 }),
  suvB: spokes(7, 0.09, 'silver', { wall: 'whiteLine', rr: 0.65 }),
  minivan: cover(9, 0.045, 'silver'),
  sedanA: steel(8, 0.085, 'grey', { hub: 'chrome', cap: 0.36, nuts: 0 }),
  sedanA2: spokes(5, 0.12, 'dark', { flare: 1.7, rr: 0.75 }),
  sedanO: cover(16, 0.02, 'chrome', { wall: 'whiteLine', cap: 0.34, rr: 0.63, tread: 'ribs' }),
  // Snorvig: for snow, or in case of snow
  suvB2: spokes(6, 0.17, 'bronze', { wall: 'plain', tread: 'lugs', rr: 0.61 }),
  sedanB: spokes(10, 0.05, 'bright', { rr: 0.73 }),
  wagon: steel(10, 0.1, 'silver', { hub: 'black', cap: 0.22, nuts: 0, rr: 0.68 }),
  pickupA: spokes(6, 0.2, 'black', { hub: 'bright', wall: 'blocks', tread: 'lugs', rr: 0.58 }),
  pickupB: steel(5, 0.13, 'body', { slot: 1.7, hub: 'black', cap: 0.3, tread: 'lugs', rr: 0.57 }),
  vanH: steel(8, 0.09, 'silver', { nuts: 6 }),
  boxtruck: steel(6, 0.115, 'white', { nuts: 6, hub: 'grey', tread: 'ribs', rr: 0.6 }),
  bus: steel(10, 0.08, 'bright', { nuts: 10, cap: 0.36, tread: 'ribs', rr: 0.6 }),
  articR: steel(8, 0.1, 'black', { nuts: 10, hub: 'chrome', cap: 0.34, slot: 1.4, tread: 'ribs', rr: 0.6 }),
  // Pibbet: round, cheerful, and no two bolts the same
  suvC: spokes(6, 0.055, 'chrome', { split: true, rr: 0.74 }),
  suvD: spokes(4, 0.24, 'dark', { hub: 'bright', flare: 1.35, rr: 0.7 }),
  suvE: cover(5, 0.09, 'dark', { hub: 'silver', rr: 0.73 }),
  sedanE: spokes(9, 0.06, 'bright', { twist: 0.42, rr: 0.74 }),
  hatchA: spokes(3, 0.3, 'white', { hub: 'white', flare: 1.25, rr: 0.7 }),
  hatchB: steel(6, 0.07, 'cream', { hub: 'chrome', cap: 0.44, nuts: 0, rr: 0.6 }),
  hatchB2: steel(8, 0.105, 'body', { hub: 'black', cap: 0.26, nuts: 0, wall: 'goldLine', rr: 0.7 }),
  vanS: cover(6, 0.07, 'grey', { cap: 0.3, rr: 0.63 }),
  stepvan: steel(5, 0.13, 'cream', { hub: 'brown', nuts: 5, tread: 'ribs', rr: 0.59 }),
  minibus: steel(12, 0.06, 'silver', { hub: 'white', nuts: 8, cap: 0.34, tread: 'ribs', rr: 0.61 }),
  wagonO: cover(0, 0, 'chrome', { hub: 'chrome', cap: 0.5, ring: 'body', wall: 'white', tread: 'ribs', rr: 0.56 }),
  hatchF: cover(0, 0, 'silver', { hub: 'dark', cap: 0.16, glow: 0.8, rr: 0.76 }),
};
/** How high (r) and wide (tw) the tyres of the ordinary bodies are, m, where src/vehicle-bodies.js says otherwise; the arches follow r. */
export const TYRES = {
  suvA2: { tw: 0.235 }, suvB2: { r: 0.37, tw: 0.24 }, sedanA: { tw: 0.2 }, sedanA2: { r: 0.33, tw: 0.25 }, sedanB: { r: 0.34, tw: 0.235 }, sedanE: { r: 0.34, tw: 0.205 }, sedanO: { r: 0.325, tw: 0.19 }, suvC: { r: 0.39, tw: 0.25 }, suvE: { r: 0.365 },
  hatchA: { tw: 0.21 }, hatchB: { tw: 0.18 }, hatchB2: { r: 0.315, tw: 0.225 }, pickupA: { r: 0.42, tw: 0.29 }, pickupB: { r: 0.4, tw: 0.275 }, vanS: { tw: 0.2 }, wagonO: { r: 0.37, tw: 0.165 },
};
const NAMES = Object.keys(WHEELS), SAME = { articF: 'articR' }; // (both halves of the long shuttle)
export const LOOKS = NAMES.map((n) => WHEELS[n]);
export const wheelOf = (name) => NAMES.indexOf(SAME[name] ?? name);

// ---- close ---------------------------------------------------------------------------------------------------------------------
const lerp = (a, b, t) => a + (b - a) * t, R = 0.335, W = 0.225, N = 24;
/** A flat face that looks along n whichever way round its corners were given. */
const toward = (v, m, n) => { const [a, b, c] = v, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return flat((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0 ? v.slice().reverse() : v, m, n); };
const tint = (name) => { const [r, g, b, metal] = TINT[name]; return { ...(metal ? MATS.satin : MATS.gloss), c: [r, g, b], cls: metal ? CLS.metal : CLS.gloss, paint: name === 'body' ? 1 : 0 }; };
export function wheelFaces(row) {
  const { form, n, half, split, twist = 0, flare = 1, slot = 1, cap, nuts } = row, rr = R * row.rr, x = W / 2, f = [], face = tint(row.rim), hub = tint(row.hub), lugs = row.tread === 'lugs';
  // tyre: bead, bulging wall, shoulder, tread; what its side and tread look like the shader paints, from three numbers in its colour
  const tyre = { ...MATS.tyre, c: [row.rr, WALL[row.wall] / 16, TREAD[row.tread] / 16] };
  f.push(...lathe([[rr, x - 0.012], [rr + 0.012, x + 0.002, true], [lerp(rr, R, 0.5), x + 0.008, true], [R - 0.013, x - 0.006, true], [R, x - 0.032], [R, -x + 0.032], [R - 0.016, -x]], 0, 0, N, tyre));
  // its other side, which one sees under the car from before and behind: wall, the rim's edge, the barrel, and the disc on its hub
  f.push(...lathe([[R - 0.016, -x], [rr - 0.004, -x + 0.006]], 0, 0, N, tyre));
  f.push(...lathe([[rr - 0.004, -x + 0.006], [rr - 0.03, -x + 0.075]], 0, 0, N, MATS.steel), ...toward(circle(0, 0, rr - 0.03, N).map(([z, y]) => [-x + 0.075, y, z]), MATS.brakeDisc, [-1, 0, 0]));
  if (lugs) for (let k = 0; k < 14; k++) { // blocks that stand out at the shoulder
    const at = (a, r, xx) => [xx, r * Math.sin(a), r * Math.cos(a)], a = (k / 14) * 2 * Math.PI, b = a + 0.24, r0 = R - 0.034, r1 = R + 0.006, o = x + 0.011, i = x - 0.036;
    f.push(...toward([at(a, r0, o), at(b, r0, o), at(b, r1, o - 0.01), at(a, r1, o - 0.01)], tyre, [1, 0, 0]), ...toward([at(a, r1, o - 0.01), at(b, r1, o - 0.01), at(b, r1, i), at(a, r1, i)], tyre, [0, Math.sin(a + 0.12), Math.cos(a + 0.12)]),
      ...toward([at(a, r0, o), at(a, r1, o - 0.01), at(a, r1, i)], tyre, [0, -Math.cos(a), Math.sin(a)]), ...toward([at(b, r1, i), at(b, r1, o - 0.01), at(b, r0, o)], tyre, [0, Math.cos(b), -Math.sin(b)]));
  }
  // rim: lip and barrel
  const deep = form === 'spokes' ? 0.075 : 0.05, lip = row.ring ? tint(row.ring) : face, disc = (r, xx, m, k = 20) => flat(circle(0, 0, r, k).map(([z, y]) => [xx, y, z]).reverse(), m, [1, 0, 0]);
  f.push(...lathe([[rr - 0.016, x - 0.008], [rr + 0.002, x - 0.006], [rr + 0.002, x - 0.014]], 0, 0, N, lip));
  f.push(...grid([0, 1].map((k) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * 2 * Math.PI, q = rr - 0.016 - k * 0.012; return [x - 0.008 - k * (deep + 0.05), q * Math.sin(a), q * Math.cos(a)]; })), MATS.steel, (a) => [0, -a[1], -a[2]]));
  const ring = (count, r, size, m, xx, k = 5) => { for (let i = 0; i < count; i++) { const a = ((i + 0.5) / count) * 2 * Math.PI; f.push(...lathe([[0, xx], [size, xx], [size * 1.15, xx - 0.02]], r * Math.sin(a), r * Math.cos(a), k, m)); } };
  /** A hole in a disc: dark, lying on it. */
  const hole = (a, r, q, long, at) => f.push(...toward(circle(0, 0, 1, 8).map(([p, t]) => { const u = r + p * q, v = t * q * long; return [at(u) + 0.003, u * Math.sin(a) + v * Math.cos(a), u * Math.cos(a) - v * Math.sin(a)]; }), MATS.well, [1, 0, 0]));
  if (form === 'spokes') {
    f.push(...disc(rr - 0.014, x - deep - 0.045, MATS.brakeDisc)); // brake disc and caliper: src/vehicle-paint.js
    // cast: a rounded back, waisted, flaring into the rim, dished toward the hub
    for (let k = 0; k < n; k++) for (const s of split ? [-1, 1] : [0]) {
      const rows = [[0.17, 1.25, -0.036, 0], [0.5, 0.82, -0.03, 0.07], [0.8, 0.92 * flare, -0.02, 0.12], [0.955, 1.35 * flare, -0.013, 0.14]].map(([q, wide, dx, lean]) => {
        const a = (k / n) * 2 * Math.PI + twist * q * q, C = Math.cos(a), S = Math.sin(a), r = rr * q, h = rr * half * wide, mid = s * rr * (0.09 + lean);
        return [[-1.2, -0.024], [-0.86, 0], [0, 0.005], [0.86, 0], [1.2, -0.024]].map(([t, up]) => [x + dx + up, r * S + (mid + t * h) * C, r * C - (mid + t * h) * S, 9, 9, C, -S, mid]);
      });
      f.push(...grid(rows, face, (a, b) => { const y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2, t = y * a[5] + z * a[6] - (a[7] + b[7]) / 2; return [0.012 + (a[0] + b[0]) / 2 - x + 0.036, t * a[5], t * a[6]]; }));
    }
    f.push(...lathe([[0, x - 0.02], [rr * (cap - 0.07), x - 0.022], [rr * cap, x - 0.036], [rr * cap, x - 0.07]], 0, 0, 14, hub));
    ring(nuts, rr * (cap - 0.04), 0.009, MATS.steel, x - 0.025);
  } else if (form === 'steel') {
    // pressed: dished, with holes; a cap, a ring of nuts round it
    const at = (u) => { const q = u / rr; return x - (q < 0.55 ? 0.035 : q < 0.8 ? 0.035 + 0.14 * (q - 0.55) : 0.07 - 0.16 * (q - 0.8)); }, r = rr * 0.7;
    f.push(...lathe([[rr * 0.18, x - 0.03], [rr * 0.55, x - 0.035, true], [rr * 0.8, x - 0.07, true], [rr - 0.016, x - 0.045]], 0, 0, N, face));
    for (let k = 0; k < n; k++) hole((k / n) * 2 * Math.PI, r, rr * half, slot, at);
    f.push(...lathe([[0, x - 0.004], [rr * cap * 0.65, x - 0.007], [rr * cap * 0.88, x - 0.018], [rr * cap, x - 0.034]], 0, 0, 16, hub));
    ring(nuts, rr * (cap + 0.12), 0.0105, MATS.satin, x - 0.016);
  } else {
    // a cover: slightly domed, slots near its edge
    const at = (u) => x - 0.004 - 0.02 * (u / rr) ** 2, G = row.glow;
    f.push(...lathe([[0, at(0)], [rr * 0.35, at(rr * 0.35), true], [rr * 0.7, at(rr * 0.7), true], [rr * (row.ring ? 0.8 : 0.97), at(rr)]], 0, 0, N, face));
    if (row.ring) f.push(...lathe([[rr * 0.8, at(rr) - 0.001], [rr * 0.97, at(rr) - 0.012]], 0, 0, N, lip));
    for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI, r0 = rr * 0.48, r1 = rr * 0.9, h0 = rr * half * 0.6, h1 = rr * half * 1.3, C = Math.cos(a), S = Math.sin(a), p = (r, h) => [at(r) + 0.003, r * S + h * C, r * C - h * S]; f.push(...toward([p(r0, -h0), p(r1, -h1), p(r1, h1), p(r0, h0)], MATS.well, [1, 0, 0])); }
    f.push(...lathe([[0, x + 0.006], [rr * cap * 0.7, x + 0.004, true], [rr * cap, x - 0.004]], 0, 0, 16, hub));
    if (G) f.push(...lathe([[rr * (G - 0.035), at(rr * G) + 0.003], [rr * (G + 0.035), at(rr * G) + 0.0025]], 0, 0, N, MATS.glow));
  }
  return f;
}

// ---- farther off ---------------------------------------------------------------------------------------------------------------------
const num = (v) => { const s = String(Math.round(v * 1e4) / 1e4); return /[.e]/.test(s) ? s : s + '.0'; }, list = (f) => LOOKS.map((r) => `vec4(${f(r).map(num).join(', ')})`).join(', ');
const FORM = { spokes: 0, steel: 1, cover: 2 };
/** Tables: a: form, n, width, share of the rim; b: colour (r under 0: the car's own), radius of the cap; c: the cap's colour, wall; d: split, twist, flare or how long a hole is, ring (of light over 0; under 0 in the car's colour). */
export const WHEEL_GLSL = `
const vec4 WHEEL_A[${LOOKS.length}] = vec4[](${list((r) => [FORM[r.form], r.n, r.half, r.rr])});
const vec4 WHEEL_B[${LOOKS.length}] = vec4[](${list((r) => [...(r.rim === 'body' ? [-1, 0, 0] : TINT[r.rim].slice(0, 3)), r.cap])});
const vec4 WHEEL_C[${LOOKS.length}] = vec4[](${list((r) => [...TINT[r.hub].slice(0, 3), WALL[r.wall]])});
const vec4 WHEEL_D[${LOOKS.length}] = vec4[](${list((r) => [r.split ? 1 : 0, r.twist ?? 0, r.form === 'steel' ? (r.slot ?? 1) : (r.flare ?? 1), r.glow ?? (r.ring ? -0.8 : 0)])});
/** The side of a tyre: t from the rim (0) to the tread (1), a the angle round it, px how much of t one pixel is; c: the rubber. */
vec3 vehWall(int wall, float t, float a, float px, vec3 c) {
  if (wall == 0) return c;
  float lo = wall == 1 ? 0.1 : wall == 6 ? 0.2 : wall == 5 ? 0.4 : 0.42, hi = wall == 1 ? 0.66 : wall == 6 ? 0.45 : wall == 5 ? 0.68 : 0.52, e = max(px, 0.012);
  float k = smoothstep(lo - e, lo + e, t) * smoothstep(hi + e, hi - e, t); if (wall == 5) k *= mix(smoothstep(0.62, 0.56, abs(fract(a * 2.8648) - 0.5) * 2.0) * step(0.34, fract(a * 0.4775)), 0.35, smoothstep(0.05, 0.3, px));
  vec3 on = wall == 3 ? vec3(0.42, 0.018, 0.015) : wall == 4 ? vec3(0.55, 0.33, 0.03) : wall == 6 ? vec3(0.5, 0.42, 0.28) : vec3(0.58, 0.57, 0.54);
  return mix(c, on, k * (wall == 2 || wall > 2 && wall < 5 ? min(1.0, 0.12 / e) : 1.0));
}
`;
