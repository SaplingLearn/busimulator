// What moves in the river and on it: shoals of small fish by the bank that turn away from whoever comes near, rings where something
// touches the surface from below, the wake and the oars' marks of the rowing boat. The fish are worked out here, a few numbers each;
// the water's shader (river.js) draws them on the bed. Medium and up; `low` has none of it.
//
//   const life = createWaterLife(water);   water: what createRiver() returned
//   life.update(dt, ctx, rower)            once a frame while the river is in sight
import * as THREE from 'three';

export const SHOALS = 2, FISH = 7;             // shoals near the player, fish in one
const STEP = 11, SHARE = 0.75;                 // m between the places by the bank where a shoal may be, and how many of them have one
const LENGTH = 13, OUT = [0.9, 4.6];           // m along the bank and out from it that a shoal keeps to
const SHY = 5.5;                               // m: closer than this they dart off

const list = (n) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });
export const lifeUniforms = {
  uShoal: list(SHOALS),                        // middle x, z, radius of the circle that holds them all (0: none)
  uFish: list(SHOALS * FISH),                  // x, z, direction (cos, sin)
  uFishB: list(SHOALS * FISH),                 // beat of the tail, how far the body is bent, length, how fast
  uBoat: { value: new THREE.Vector4() },       // the rowing boat: x, z, the way it goes (cos, sin); all 0: none
};

export const LIFE_GLSL = /* glsl */ `
uniform vec4 uShoal[${SHOALS}], uFish[${SHOALS * FISH}], uFishB[${SHOALS * FISH}], uBoat;
/** How much of a fish of shoal k lies at w: x cover, y how near to the edge of its body. px: a pixel, metres. */
vec2 fishAt(int k, vec2 w, float px) {
  vec2 best = vec2(0.0);
  if (distance(w, uShoal[k].xy) > uShoal[k].z) return best;
  for (int j = 0; j < ${FISH}; j++) {
    vec4 f = uFish[k * ${FISH} + j], b = uFishB[k * ${FISH} + j]; vec2 o = (w - f.xy) / b.z;
    float u = dot(o, f.zw); if (abs(u + 0.15) > 1.3) continue;
    float v = dot(o, vec2(-f.w, f.z)), aft = 0.7 - u;
    v += b.y * aft * aft * 0.22 - 0.075 * sin(b.x + u * 2.6) * aft * aft * (0.35 + 0.65 * b.w);  // the whole body bends in a turn, and the beat runs down it
    float body = 0.26 * sqrt(max(0.0, 1.0 - u * u)) * (0.78 + 0.22 * u), tail = u < -0.7 && u > -1.38 ? 0.04 + (-0.7 - u) * 0.46 : 0.0;
    float a = smoothstep(px / b.z, -px / b.z, abs(v) - max(u > -1.0 ? body : 0.0, tail));
    if (a > best.x) best = vec2(a, abs(v) / max(body, 0.05));
  }
  return best;
}
float ringHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/** Slope of a ring of r metres: age in seconds. */
vec2 ringOf(vec2 o, float age, float high) { float r = max(length(o), 0.02), w = 0.07 + 0.035 * age, x = (r - 0.06 - 0.42 * age) / w; return o / r * (high * exp(-x * x - 0.75 * age) * sin(2.6 * x)); }
/** Now and then, somewhere, something comes up for a fly. */
vec2 ringsAt(vec2 p, float t) {
  vec2 c = floor(p / 8.0); float every = 9.0 + 14.0 * ringHash(c + 1.3), n = t / every + 7.0 * ringHash(c + 8.7), age = fract(n) * every; n = floor(n);
  if (age > 5.0 || ringHash(c + n * 1.7) > 0.5) return vec2(0.0);
  return ringOf(p - (c + 0.5 + 0.42 * (vec2(ringHash(c + n + 2.1), ringHash(c + n + 5.9)) - 0.5)) * 8.0, age, 0.55);
}
/** The rowing boat's mark on the water at p: slope, and z how much it has smoothed out the ripples. */
vec3 wakeAt(vec2 p) {
  vec2 o = p - uBoat.xy; float u = dot(o, uBoat.zw), v = dot(o, vec2(-uBoat.w, uBoat.z));
  if (dot(uBoat.zw, uBoat.zw) < 0.5 || u > 6.0 || u < -60.0 || abs(v) > 16.0) return vec3(0.0);
  vec2 side = vec2(-uBoat.w, uBoat.z) * sign(v); float back = 4.6 - u, w = 0.25 + 0.30 * back, x = (abs(v) - w) / (0.22 + 0.018 * back);  // two arms from the bow
  vec2 g = back > 0.0 ? (side * 0.9 + uBoat.zw * 0.35) * (0.30 * exp(-x * x * 0.6) * sin(2.4 * x) * exp(-back * 0.045)) : vec2(0.0);
  float at = dot(p, uBoat.zw) - u, stroke = 7.1, first = floor((at + 1.0) / stroke) * stroke - at;                                 // where the blades went in: these rings stay
  for (int i = 0; i < 4; i++) { float s = first - float(i) * stroke; g += ringOf(vec2(u - s, abs(v) - 2.8), max(-s, 0.0) / 3.4 * 0.8, 0.6) * mat2(uBoat.z, -uBoat.w * sign(v), uBoat.w, uBoat.z * sign(v)); }
  return vec3(g, 0.8 * smoothstep(1.1, 0.3, abs(v)) * step(u, -4.0) * exp((u + 4.0) * 0.07));
}
`;

const hash = (a) => { const s = Math.sin(a * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
export function createWaterLife(water) {
  // places by the bank
  const S = []; // x, z of the water's edge there, the way along, the way out
  let left = STEP / 2;
  for (const e of water.edges) for (; ; left += STEP) {
    if (left > e.L) { left -= e.L; break; }
    const x = e.ax + ((e.bx - e.ax) * left) / e.L, z = e.az + ((e.bz - e.az) * left) / e.L;
    if (hash(x + z * 1.3) < SHARE && !water.covered(x + e.nx * 3, z + e.nz * 3) && water.nearBank(x + e.nx * 5.5, z + e.nz * 5.5) > 2.4) S.push(x + e.nx * 1.9, z + e.nz * 1.9, (e.bx - e.ax) / e.L, (e.bz - e.az) / e.L, e.nx, e.nz);
  }
  const N = SHOALS * FISH, x = new Float64Array(N), z = new Float64Array(N), dir = new Float64Array(N), v = new Float64Array(N), beat = new Float64Array(N), bend = new Float64Array(N), scare = new Float64Array(N), size = new Float64Array(N), own = new Float64Array(N);
  const place = new Int32Array(SHOALS).fill(-1), { uShoal, uFish, uFishB, uBoat } = lifeUniforms;
  let last = NaN, look = 0;
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  function settle(k, s) {
    place[k] = s;
    if (s < 0) { uShoal.value[k].set(0, 0, 0, 0); return; }
    const big = 0.11 + 0.10 * hash(s * 0.37);
    for (let j = 0, i = k * FISH; j < FISH; j++, i++) {
      const a = hash(s * 1.7 + j * 3.1) * 6.28, r = 0.25 + 0.8 * hash(s + j * 7.7); own[i] = hash(s * 2.3 + j * 1.9);
      x[i] = S[s] + S[s + 4] * 2.2 + Math.cos(a) * r; z[i] = S[s + 1] + S[s + 5] * 2.2 + Math.sin(a) * r; dir[i] = Math.atan2(S[s + 3], S[s + 2]) + (a - 3) * 0.3; v[i] = 0.2; beat[i] = a; bend[i] = scare[i] = 0; size[i] = big * (0.85 + 0.35 * own[i]);
    }
    for (let n = 0; n < 80; n++) swim(k, 0.08, n * 0.08, 1e9, 1e9); // so that they are met as a shoal under way
  }
  /** dt seconds of shoal k at time t; px, pz: who may frighten them. */
  function swim(k, dt, t, px, pz) {
    const s = place[k], f = k * FISH, c = Math.cos(t * 0.11 + s), q = Math.sin(t * 0.083 + s * 2.1);
    // where the shoal is going: to and fro along the bank, in and out
    const goal = c * LENGTH * 0.4, out = 2.4 + q * 1.3, gx = S[s] + S[s + 2] * goal + S[s + 4] * out, gz = S[s + 1] + S[s + 3] * goal + S[s + 5] * out;
    let mx = 0, mz = 0, hx = 0, hz = 0; for (let i = f; i < f + FISH; i++) { mx += x[i] / FISH; mz += z[i] / FISH; hx += Math.cos(dir[i]) / FISH; hz += Math.sin(dir[i]) / FISH; }
    for (let i = f; i < f + FISH; i++) {
      let wx = (gx - x[i]) * 0.35 + (mx - x[i]) * 0.55 + hx * 0.8, wz = (gz - z[i]) * 0.35 + (mz - z[i]) * 0.55 + hz * 0.8;
      for (let j = f; j < f + FISH; j++) if (j !== i) { const ox = x[i] - x[j], oz = z[i] - z[j], d2 = ox * ox + oz * oz; if (d2 < 0.16) { const p = 0.16 / Math.max(d2, 0.004) - 1; wx += ox * p * 1.4; wz += oz * p * 1.4; } } // elbow room
      wx += Math.cos(t * 0.6 + own[i] * 40) * 0.35; wz += Math.sin(t * 0.47 + own[i] * 60) * 0.35;
      const ox = x[i] - px, oz = z[i] - pz, near = Math.hypot(ox, oz);
      if (near < SHY - own[i]) scare[i] = 1;
      if (scare[i] > 0.05 && near < 30) { wx = wx * 0.4 + (ox / near) * 6 * scare[i]; wz = wz * 0.4 + (oz / near) * 6 * scare[i]; }
      scare[i] *= Math.exp(-dt * 0.55);
      // the bank and the deep turn them back
      const o = (x[i] - S[s]) * S[s + 4] + (z[i] - S[s + 1]) * S[s + 5], back = o < OUT[0] ? (OUT[0] - o) * 9 : o > OUT[1] ? (OUT[1] - o) * 5 : 0; wx += S[s + 4] * back; wz += S[s + 5] * back;
      const turn = Math.max(-1, Math.min(1, wrap(Math.atan2(wz, wx) - dir[i]) * 1.4)), quick = 1.7 + 6 * scare[i];
      dir[i] = wrap(dir[i] + turn * quick * dt); bend[i] += (turn * (0.45 + 0.55 * scare[i]) - bend[i]) * Math.min(1, dt * 7);
      const want = 0.10 + 0.22 * Math.min(1, Math.hypot(wx, wz) * 0.6) * (0.75 + 0.5 * own[i]) + 1.9 * scare[i] * scare[i]; v[i] += (want - v[i]) * Math.min(1, dt * (want > v[i] ? 6 : 1.4));
      x[i] += Math.cos(dir[i]) * v[i] * dt; z[i] += Math.sin(dir[i]) * v[i] * dt; beat[i] = (beat[i] + dt * (3 + 20 * v[i])) % (Math.PI * 200);
    }
  }
  return {
    places: S.length / 6,
    update(dt, ctx, rower) {
      const t = ctx.clock.seconds, step = Number.isNaN(last) ? 0 : Math.max(0, Math.min(0.1, t - last)); last = t; // (a frozen clock holds them still)
      const p = ctx.player && !ctx.params?.get('view') ? ctx.player.position : null, cam = ctx.camera.position, px = p ? p.x : cam.x, pz = p ? p.z : cam.z;
      if ((look -= dt) <= 0) { // which places are near
        look = 0.7;
        for (let k = 0; k < SHOALS; k++) {
          const s = place[k]; if (s >= 0 && (S[s] - px) ** 2 + (S[s + 1] - pz) ** 2 < 24 * 24) continue; // still in view
          let b = -1, bd = 40 * 40; for (let i = 0; i < S.length; i += 6) { let taken = false; for (let n = 0; n < SHOALS; n++) taken ||= n !== k && place[n] === i; const d = (S[i] - px) ** 2 + (S[i + 1] - pz) ** 2; if (!taken && d < bd) { bd = d; b = i; } }
          if (b !== s) settle(k, b);
        }
      }
      for (let k = 0; k < SHOALS; k++) {
        if (place[k] < 0) continue;
        if (step > 0) swim(k, step, t, cam.y < 5 ? px : 1e9, pz);
        let mx = 0, mz = 0, r = 0; const f = k * FISH;
        for (let i = f; i < f + FISH; i++) { mx += x[i] / FISH; mz += z[i] / FISH; uFish.value[i].set(x[i], z[i], Math.cos(dir[i]), Math.sin(dir[i])); uFishB.value[i].set(beat[i], bend[i], size[i], Math.min(1, v[i])); }
        for (let i = f; i < f + FISH; i++) r = Math.max(r, Math.hypot(x[i] - mx, z[i] - mz)); uShoal.value[k].set(mx, mz, r + 0.6, 0);
      }
      if (rower?.userData.rowing) { const a = rower.rotation.y; uBoat.value.set(rower.position.x, rower.position.z, Math.cos(a), -Math.sin(a)); } else uBoat.value.set(0, 0, 0, 0);
    },
    fish: { x, z, dir, v, place, spots: S },
  };
}
