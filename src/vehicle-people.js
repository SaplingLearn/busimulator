// Who sits at the wheel. Close vehicles (to about 12 m) have a figure of some 250 triangles, a passenger beside it in some
// cars; in the middle distance the pane itself paints the same two (vehiclePeopleGlsl: a ray against a few ellipsoids, no
// triangle); far ones show nobody. Skin, hair, its length and clothes follow the vehicle's seed (src/vehicle-paint.js), so
// all this is one shape per body. Parked cars are empty (VAR.driver).
//
//   sitter(o)   faces. o: x, hip (height of the cushion), z (the back, front is -z), v (variant bits), wheel: [y, z, half
//               the distance: where the hands hold it] or null (hands in the lap), side: 0 driver, 1 passenger, cls
// A face carries numbers instead of a colour (`patch`): two places on the part, and which part (PART + 4 for the passenger).
import { grid, tube } from './vehicle-kit.js';

const PART = { skin: 0, hair: 1, cloth: 2, head: 3 };
/** From the hip up (m): the middle of the head, and where it is behind the back's line. */
export const HEAD_UP = 0.70, HEAD_BACK = 0.03;

export function sitter({ x, hip, z, v, cls, wheel = null, side = 0 }) {
  const out = [], n = side ? 7 : 9;
  const mat = (part, ao = 1) => ({ c: [0, 0, 0], cls, paint: 0, lamp: 0, var: v, ao, patch: true, kind: (part + 4 * side) / 8 });
  const put = (faces, uv) => { for (const f of faces) { for (const p of f.v) { const [a, b] = uv(p); p[8] = a; p[9] = b; } out.push(f); } };
  // rings: [y, half width, half depth, z of the middle]; k = 0 is the back
  const rings = (R, m, shape = null) => grid(R.map(([y, w, d, c]) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI, p = [x + w * Math.sin(a), y, c + d * Math.cos(a)]; return shape ? shape(p, a) : p; })), m, (a, b) => [(a[0] + b[0]) / 2 - x, 0.0, (a[2] + b[2]) / 2 - R[0][3]]);
  const lean = (y) => z + 0.16 * (y - hip); // the back leans on the seat
  put(rings([[hip, 0.17, 0.13, lean(hip) - 0.02], [hip + 0.28, 0.18, 0.125, lean(hip + 0.28)], [hip + 0.44, 0.215, 0.115, lean(hip + 0.44)], [hip + 0.515, 0.15, 0.09, lean(hip + 0.5)], [hip + 0.545, 0.062, 0.062, lean(hip + 0.5)]], mat(PART.cloth)), (p) => [Math.min(1, Math.max(0, (p[0] - x) / 0.5 + 0.5)), (p[1] - hip) / 0.6]);
  const hy = hip + HEAD_UP, hz = z + HEAD_BACK + 0.06;
  put(rings([[hip + 0.53, 0.054, 0.056, hz + 0.02], [hy - 0.1, 0.052, 0.058, hz + 0.012]], mat(PART.skin, 0.75)), () => [0.5, 0.5]);
  // the head: chin, jaw, cheeks, brow, crown; the nose stands out of the ring at its height
  const face = (p, a) => { const f = Math.max(0, -Math.cos(a)), y = p[1] - hy; return [p[0] * 1, p[1], p[2] - (f > 0.93 && Math.abs(y + 0.025) < 0.02 ? 0.024 : 0)]; };
  put(rings([[hy - 0.122, 0.022, 0.03, hz - 0.045], [hy - 0.088, 0.055, 0.075, hz - 0.018], [hy - 0.028, 0.073, 0.093, hz - 0.002], [hy + 0.045, 0.076, 0.097, hz + 0.002], [hy + 0.1, 0.05, 0.066, hz + 0.006], [hy + 0.118, 0.004, 0.004, hz + 0.006]], mat(PART.head), face), (p) => [(p[0] - x) / 0.2 + 0.5, (p[1] - hy) / 0.3 + 0.5]);
  // hair: high over the brow, low at the back; the lowest edge hangs down where it is long (aCol.g: how far, in the shader)
  const low = (a) => 0.055 - 0.115 * Math.min(1, Math.max(0, (Math.cos(a) + 0.45) / 0.75));
  const cap = [0, 0.4, 0.75, 1].map((t) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI, y = low(a) + (0.136 - low(a)) * t, r = Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / 0.137) ** 2)); return [x + 0.087 * r * Math.sin(a), hy + y, hz + 0.007 + 0.108 * r * Math.cos(a), 0, 0, 0, 0, 0, t === 0 && Math.cos(a) > -0.35 ? 1 : 0, 0]; }));
  const hang = new Map(cap[0].map((p) => [`${p[0].toFixed(4)},${p[2].toFixed(4)}`, p[8]]));
  put(grid(cap, mat(PART.hair), (a, b) => [(a[0] + b[0]) / 2 - x, 0.02, (a[2] + b[2]) / 2 - hz]), (p) => [(p[0] - x) / 0.2 + 0.5, hang.get(`${p[0].toFixed(4)},${p[2].toFixed(4)}`) && p[1] < hy + 0.05 ? 1 : 0]);
  for (const s of [-1, 1]) {
    const sh = [x + s * 0.195, hip + 0.45, lean(hip + 0.45)], el = wheel ? [x + s * 0.255, hip + 0.2, z - 0.13] : [x + s * 0.235, hip + 0.18, z - 0.06], ha = wheel ? [x + s * (wheel[2] + 0.015), wheel[0], wheel[1] + 0.07] : [x + s * 0.09, hip + 0.09, z - 0.26];
    put(tube([sh, el, ha], 0.047, mat(PART.cloth, 0.9), wheel ? 6 : 5, false), () => [0.02, 0.2]);
    const d = wheel ? [x + s * wheel[2] - ha[0], 0, wheel[1] - 0.02 - ha[2]] : [ha[0] - el[0], ha[1] - el[1], ha[2] - el[2]], L = Math.hypot(...d); // (on the rim, else straight on)
    put(tube([ha, ha.map((q, k) => q + d[k] / L * 0.085)], 0.036, mat(PART.skin), 5), () => [0.5, 0.5]);
  }
  return out;
}

/** For the fragment shader of the vehicles: who they are, and the painted ones of the middle bodies. */
export const PEOPLE_GLSL = /* glsl */`
/** part 0 skin, 1 hair, 2 cloth, of the driver (0) or the passenger (1) of a vehicle of this seed. */
vec3 sitterColor(int part, float who, vec3 seed) {
  vec3 s = fract(seed * vec3(3.7, 5.3, 7.9) + who * vec3(0.37, 0.61, 0.23));
  if (part == 0) { float t = s.x; return t < 0.5 ? mix(vec3(0.66, 0.42, 0.31), vec3(0.50, 0.29, 0.19), t * 2.0) : mix(vec3(0.42, 0.23, 0.14), vec3(0.11, 0.055, 0.034), t * 2.0 - 1.0); }
  if (part == 1) return s.x > 0.6 || s.y < 0.45 ? vec3(0.020, 0.016, 0.014) : s.y < 0.75 ? vec3(0.055, 0.030, 0.017) : s.y < 0.9 ? vec3(0.28, 0.19, 0.10) : vec3(0.32, 0.31, 0.30);
  int k = int(s.z * 9.0);
  return k == 0 ? vec3(0.62, 0.61, 0.58) : k == 1 ? vec3(0.04, 0.09, 0.24) : k == 2 ? vec3(0.20, 0.045, 0.05) : k == 3 ? vec3(0.06, 0.17, 0.11) : k == 4 ? vec3(0.27, 0.29, 0.31) : k == 5 ? vec3(0.36, 0.25, 0.11) : k == 6 ? vec3(0.19, 0.30, 0.42) : k == 7 ? vec3(0.05, 0.052, 0.058) : vec3(0.42, 0.34, 0.24);
}
/** The light on somebody behind glass: from the windows all round, more from ahead and above. n: in the vehicle's frame (front -z). */
vec3 sitterLight(vec3 n) { return vehUpright * (0.72 + 0.30 * n.y - 0.22 * n.z) + vehSunC * 0.10 * (0.5 + 0.5 * n.y) + uNight * vec3(0.21, 0.195, 0.17); }
#ifndef VEH_FAR
/** One rounded thing in the way of a ray: how much of the pixel it covers; n: where on it (unit sphere). */
float sitterHit(vec3 o, vec3 d, vec3 c, vec3 r, float px, out vec3 n) {
  o = (o - c) / r; d /= r; float a = dot(d, d), b = dot(o, d), t = -b / a, q = dot(o, o) - b * b / a;
  n = o + d * (t - sqrt(max(1.0 - q, 0.0) / a)); return t > 0.0 ? 1.0 - smoothstep(1.0 - px, 1.0 + px, sqrt(max(q, 0.0))) : 0.0;
}
/** o, d: the ray in the vehicle's frame; head: the middle of the driver's head. rgb and cover. */
vec4 sitterSeen(vec3 o, vec3 d, vec3 head, float who, vec3 seed, float px) {
  vec4 c = vec4(0.0); vec3 n; vec3 s = fract(seed * vec3(3.7, 5.3, 7.9) + who * vec3(0.37, 0.61, 0.23)); bool longHair = s.y * 7.0 - floor(s.y * 7.0) > 0.5;
  vec3 cloth = sitterColor(2, who, seed), skin = sitterColor(0, who, seed), hair = sitterColor(1, who, seed) + 0.022;
  // the trunk, and the shoulders across it (one tall egg looked like a cone from the kerb)
  float k = sitterHit(o, d, head + vec3(0.0, -0.62, -0.01), vec3(0.185, 0.40, 0.13), px * 6.0, n); c = mix(c, vec4(cloth * sitterLight(normalize(n)), 1.0), k);
  k = sitterHit(o, d, head + vec3(0.0, -0.315, 0.0), vec3(0.222, 0.098, 0.105), px * 9.0, n); c = mix(c, vec4(cloth * sitterLight(normalize(n)), 1.0), k);
  if (who < 0.5) for (float i = -1.0; i < 2.0; i += 2.0) { k = sitterHit(o, d, head + vec3(0.19 * i, -0.41, -0.24), vec3(0.048, 0.055, 0.22), px * 14.0, n); c = mix(c, vec4((n.z < -0.72 ? skin : cloth) * sitterLight(normalize(n)), 1.0), k); }
  k = sitterHit(o, d, head + vec3(0.0, -0.15, 0.01), vec3(0.055, 0.09, 0.06), px * 16.0, n); c = mix(c, vec4(skin * 0.7 * sitterLight(normalize(n)), 1.0), k);
  if (longHair) { k = sitterHit(o, d, head + vec3(0.0, -0.06, 0.05), vec3(0.098, 0.17, 0.07), px * 10.0, n); c = mix(c, vec4(hair * sitterLight(normalize(n)), 1.0), k * step(-0.4, n.z)); }
  k = sitterHit(o, d, head, vec3(0.081, 0.128, 0.103), px * 10.0, n);
  float cap = smoothstep(-0.12, 0.12, n.y * 1.1 + n.z * 0.75 + 0.26), eyes = smoothstep(0.13, 0.05, abs(n.y - 0.08)) * smoothstep(0.17, 0.08, abs(abs(n.x) - 0.42)) * step(n.z, 0.0);
  return mix(c, vec4(mix(skin * (1.0 - 0.6 * eyes), hair, cap) * sitterLight(normalize(n)), 1.0), k);
}
#endif`;
