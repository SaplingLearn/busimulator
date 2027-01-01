// The light things on the street give way to a car (docs/driving.md, "Hits"): litter bins, the carts, sacks and cardboard of the alleys, black
// boxes at the kerb, electric scooters. They stay in the batch of src/street-furniture.js and in the close tier (src/streets.js); whoever is
// hit is folded up there by the vertex shaders (GONE_GLSL), its four walls are taken away, and it tumbles (src/tumble.js) in the one mesh of
// this file: one draw call while something lies about, none while nothing does. It stands in its place again when nobody looks.
//
// Everything else stays as it is: trees, lamps, hydrants, bollards, benches, racks, cabinets on a footing, signs (their plates are in a batch
// of their own), café tables (somebody may sit there).
import * as THREE from 'three';
import { KIND, STOREY } from './obstacles.js';
import { footing } from './land.js';
import { cue } from './sound-cue.js';
import { contact, meetRound } from './impact.js';
import { TUMBLE, createTumbler } from './tumble.js';

export const LIGHT = {
  most: 8,            // that lie about at once; who is hit beyond that stands as before, unless one of the eight can go home
  lift: 0.16,         // share of the blow that goes up
  home: 30, lost: 320, // m from him: it may go home unseen; it goes home
  kick: 0.05,         // m in a step at most that a car or a person moves it aside
};
/** kg, or nothing: it stands. */
const HEFT = { bin: () => 38, scooter: () => 20, streetbox: (v) => (v === 0 ? 45 : 0), alleybin: (v) => (v < 2 ? 0 : v < 5 ? 24 : v === 5 ? 14 : 6) };

/** For the two materials: who lies about is folded up into the ground where it used to stand. Two numbers of four each: x, z, sin, cos; half width, half depth, ground. */
export const gone = { uGone: { value: new Float32Array(LIGHT.most * 8) }, uGoneN: { value: 0 } };
export const GONE_GLSL = `uniform vec4 uGone[${LIGHT.most * 2}];
uniform int uGoneN;
vec3 goneBy(vec3 p) {
  for (int i = 0; i < uGoneN; i++) {
    vec4 a = uGone[i * 2], b = uGone[i * 2 + 1]; vec2 d = p.xz - a.xy;
    if (p.y > b.z && abs(d.x * a.w - d.y * a.z) < b.x && abs(d.x * a.z + d.y * a.w) < b.y) return vec3(a.x, b.z - 0.6, a.y);
  }
  return p;
}`;
/** The shadow map's material for the batch: without those that lie about. */
export function goneDepth() {
  const m = new THREE.MeshDepthMaterial(); m.customProgramCacheKey = () => 'light-things-gone';
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, gone); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GONE_GLSL}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed = goneBy(transformed);'); };
  return m;
}

/** items, solidOf(it) -> [half width, half depth, height, how far its middle is off], shapeOf(it) -> { pos, nrm, col, glow }: of src/street-furniture.js. */
export function createLightThings(ctx, { items, solidOf, shapeOf, material }) {
  const out = { nx: 0, nz: 0, d: 0 }, col = ctx.collision, feel = col.forPlayer ?? col, M = contact(), ground = (x, z, y) => ctx.player?.groundAt?.(x, z, y) ?? 0;
  const T = createTumbler(LIGHT.most, { out, ground, wall(x, z, r, lo, hi, o) { const y = footing(x, lo, z), p = feel.resolve(x, z, r, y, y + hi - lo); if (!p.hit) return false; const dx = p.x - x, dz = p.z - z, d = Math.sqrt(dx * dx + dz * dz); if (!(d > 1e-6)) return false; o.nx = dx / d; o.nz = dz / d; o.d = d; return true; } });
  const at = new Array(LIGHT.most).fill(null), list = []; let n = 0, left = 0; // at[i]: { it, walls, tops, shape, x, z, y, from }
  for (const it of items) if (HEFT[it.t]?.(it.v)) list.push(it);

  // ---- what is drawn: one mesh, built anew when another one joins, and only what moves is written again -------------------------------------
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material); mesh.name = 'light-things'; mesh.visible = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.shadowSeen = true;
  const fields = { position: 3, normal: 3, color: 3, aGlow: 1, aSwap: 1 }; function build() {
    let v = 0; for (const a of at) if (a) { a.from = v; v += a.shape.pos.length / 3; } const old = mesh.geometry, g = new THREE.BufferGeometry(); v = Math.max(v, 3); // (three corners of nothing, for the shaders that are made ahead)
    for (const [name, k] of Object.entries(fields)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(v * k), k).setUsage(THREE.DynamicDrawUsage));
    g.attributes.aSwap.array.fill(-1); for (const a of at) if (a) { g.attributes.color.array.set(a.shape.col, a.from * 3); g.attributes.aGlow.array.set(a.shape.glow, a.from); } mesh.geometry = g; old.dispose(); for (let i = 0; i < at.length; i++) if (at[i]) write(i); mesh.visible = n > 0;
  }
  function write(i) {
    const a = at[i], g = mesh.geometry.attributes, P = g.position.array, N = g.normal.array, { pos, nrm } = a.shape, A = T.axis(i), x = T.x[i], y = T.y[i], z = T.z[i], hy = T.hy[i], off = a.off; let o = a.from * 3;
    for (let k = 0; k < pos.length; k += 3, o += 3) {
      const u = pos[k], v = pos[k + 1] - hy, w = pos[k + 2] - off, p = nrm[k], q = nrm[k + 1], r = nrm[k + 2]; P[o] = x + A[0] * u + A[3] * v + A[6] * w; P[o + 1] = y + A[1] * u + A[4] * v + A[7] * w; P[o + 2] = z + A[2] * u + A[5] * v + A[8] * w;
      N[o] = A[0] * p + A[3] * q + A[6] * r; N[o + 1] = A[1] * p + A[4] * q + A[7] * r; N[o + 2] = A[2] * p + A[5] * q + A[8] * r;
    }
    g.position.needsUpdate = g.normal.needsUpdate = true;
  }
  build(); ctx.scene?.add(mesh);
  function fold() { let q = 0; const G = gone.uGone.value; for (const a of at) if (a) { const s = a.solid; G[q] = a.x; G[q + 1] = a.z; G[q + 2] = Math.sin(a.it.h); G[q + 3] = Math.cos(a.it.h); G[q + 4] = s[0] + 0.05; G[q + 5] = s[1] + 0.05; G[q + 6] = a.y + 0.012; G[q + 7] = 0; q += 8; } gone.uGoneN.value = n; }

  // ---- who joins, who goes home -------------------------------------------------------------------------------------------------------------
  /** Thing `it` is loose from now on. Its place in the list, -1: there is no room. */
  function take(it) {
    let i = at.indexOf(null); if (i < 0) { for (let k = 0; k < at.length && i < 0; k++) if (!T.awake[k] && unseen(k) && free(k)) { home(k); i = k; } if (i < 0) return -1; }
    const shape = shapeOf(it), solid = solidOf(it); if (!shape || !solid) return -1; const off = solid[3] ?? 0, x = it.x + off * Math.sin(it.h), z = it.z + off * Math.cos(it.h), y = it.y ?? 0, walls = [];
    for (const s of col.solids) if (s.kind === 'street-furniture' && s.name === it.t && s.maxX > x - 1.2 && s.minX < x + 1.2 && s.maxZ > z - 1.2 && s.minZ < z + 1.2) { const r = s.rings[0], mx = (r[0] + r[2]) / 2 - x, mz = (r[1] + r[3]) / 2 - z, u = Math.abs(mx * Math.cos(it.h) - mz * Math.sin(it.h)), w = Math.abs(mx * Math.sin(it.h) + mz * Math.cos(it.h)); if (u < solid[0] + 0.01 && w < solid[1] + 0.01 && (u < 0.01 || w < 0.01)) walls.push(s); }
    at[i] = { it, shape, solid, off, x, z, y, walls, tops: walls.map((s) => s.top), from: 0 }; for (const s of walls) s.top = s.base - 1000; T.put(i, x, y, z, it.h, solid[0], solid[2] / 2, solid[1], HEFT[it.t](it.v)); n++; build(); fold(); return i;
  }
  function home(i) { const a = at[i]; a.walls.forEach((s, k) => { s.top = a.tops[k]; }); at[i] = null; T.awake[i] = 0; n--; build(); fold(); }
  const far = (x, z) => Math.hypot(x - ctx.focus.x, z - ctx.focus.z), hidden = (x, y, z) => !(ctx.culling?.sphereVisible?.(x, y + 0.5, z, 1.5) ?? true);
  function unseen(i) { const a = at[i], d = Math.min(far(a.x, a.z), far(T.x[i], T.z[i])); return d > LIGHT.lost || (d > LIGHT.home && hidden(a.x, a.y, a.z) && hidden(T.x[i], T.y[i] - 0.5, T.z[i])); }

  /** May it stand in its place again? Not while a car has come to rest there, or somebody is just passing. */
  function free(i) {
    const { x, z, y, solid, it } = at[i], o = ctx.obstacles, r = Math.max(solid[0], solid[1]); if (api.taken?.(x, z, it.h, solid[1], solid[0])) return false;
    if (o) for (let k = 0; k < o.count; k++) { const R = o.r[k] + r; if (o.kind[k] === KIND.other || (o.x[k] - x) ** 2 + (o.z[k] - z) ** 2 > R * R || Math.abs(o.y[k] - y) > STOREY) continue; if (!o.box[k] || meetRound(o.x[k], o.z[k], o.heading[k], o.hl[k], o.hw[k], x, z, r, M) > 0) return false; }
    return true;
  }

  // ---- blows --------------------------------------------------------------------------------------------------------------------------------------
  /** Body i of B (src/impact.js) has run into a wall called `name` where c says: a light thing? Then both take what is theirs. The speed they met at; 0: it is none. */
  function give(B, i, c, name, y) {
    if (!HEFT[name]) return 0; let it = null, best = 1.1; for (const q of list) { if (q.t !== name || Math.abs(q.x - c.px) > 1.1 || Math.abs(q.z - c.pz) > 1.1 || Math.abs((q.y ?? 0) - y) > STOREY) continue; const s = solidOf(q), h = q.h, off = s[3] ?? 0, dx = c.px - q.x - off * Math.sin(h), dz = c.pz - q.z - off * Math.cos(h), d = Math.hypot(Math.max(0, Math.abs(dx * Math.cos(h) - dz * Math.sin(h)) - s[0]), Math.max(0, Math.abs(dx * Math.sin(h) + dz * Math.cos(h)) - s[1])); if (d < best && !at.some((a) => a?.it === q)) { best = d; it = q; } }
    if (!it || best > 0.3) return 0; const k = take(it); if (k < 0) return 0;
    const j = B.put(T.x[k], T.z[k], it.h, T.hx[k], T.hz[k], T.kg[k]); if (j < 0) return 0.001; const met = B.blow(i, j, c.px, c.pz, c.nx, c.nz), jx = B.vx[j] * T.kg[k], jz = B.vz[j] * T.kg[k]; B.free(j);
    T.shove(k, c.px, Math.min(y + 0.55, T.y[k] + T.hy[k] * 0.7), c.pz, jx, Math.hypot(jx, jz) * LIGHT.lift, jz); return Math.max(met, 0.001);
  }
  /** M: a box or a circle that goes at (vx, vz) is `pen` deep in thing i: that goes aside. */
  function push(i, pen, vx, vz) {
    const d = Math.min(pen, LIGHT.kick), nx = -M.nx, nz = -M.nz, un = (T.vx[i] - vx) * nx + (T.vz[i] - vz) * nz; T.x[i] += nx * d; T.z[i] += nz * d; T.awake[i] = 1; T.still[i] = 0;
    if (un < 0) { const J = -un * 1.15 * T.kg[i]; T.shove(i, M.px, T.y[i] - T.hy[i] * 0.2, M.pz, nx * J, J * 0.1, nz * J); }
  }
  /** What stands or drives near thing i, or the player himself on foot, goes into `near`. */
  function round(i) {
    const o = ctx.obstacles; nn = 0; if (!o) return; for (let k = 0; k < o.count && nn < near.length; k++) {
      const kind = o.kind[k]; if (kind < KIND.car && kind !== KIND.player) continue; const dx = o.x[k] - T.x[i], dz = o.z[k] - T.z[i], v = Math.abs(o.vx[k]) + Math.abs(o.vz[k]), R = o.r[k] + 1 + v * 0.1; if (dx * dx + dz * dz > R * R || Math.abs(o.y[k] - T.y[i]) > STOREY || (!T.awake[i] && v < 0.3 && kind !== KIND.player)) continue; near[nn++] = k;
    }
  }
  /** One of `near` against thing i, t s after the last picture. True: they met. */
  function touch(i, k, t) {
    const o = ctx.obstacles; if (T.y[i] - T.low(i) > o.y[k] + 1.3) return false; const x = o.x[k] + o.vx[k] * t, z = o.z[k] + o.vz[k] * t, r = Math.min(0.42, Math.max(T.hx[i], T.hz[i])), pen = o.box[k] ? meetRound(x, z, o.heading[k], o.hl[k], o.hw[k], T.x[i], T.z[i], r, M) : circles(x, z, o.r[k], T.x[i], T.z[i], r); // (a small thing: as a circle)
    if (pen < 0.01) return false; push(i, pen, o.vx[k], o.vz[k]); return true;
  }
  const near = new Int32Array(24), squeezed = new Uint8Array(LIGHT.most), spared = new Float64Array(LIGHT.most); let nn = 0;

  const api = {
    mesh, give, T, at, /** src/driving.js: does a car that is not where it was parked stand in this box? */ taken: null, get n() { return n; }, take, home, is: (name) => !!HEFT[name],
    update(dt) {
      if (!n) return; dt = Math.min(dt, 0.1); const steps = Math.max(1, Math.ceil(dt / TUMBLE.step - 1e-6)), t = dt / steps;
      for (let i = 0; i < at.length; i++) {
        if (!at[i]) continue; round(i); if (!nn && !T.awake[i]) continue; let loud = 0; const x0 = T.x[i], z0 = T.z[i];
        for (let s = 1; s <= steps; s++) {
          let hit = false; if (spared[i] > 0) spared[i] -= t; else for (let q = 0; q < nn; q++) if (touch(i, near[q], s * t)) hit = true;
          squeezed[i] = hit && T.walled[i] ? squeezed[i] + 1 : 0; if (squeezed[i] > 5) { T.vy[i] = 5.2; spared[i] = 0.7; squeezed[i] = 0; } // (between a car and a wall: up it goes, over the bonnet)
          if (!T.step(i, t)) { if (!hit) break; } else if (T.last > loud) loud = T.last;
        }
        if (T.awake[i] || T.x[i] !== x0 || T.z[i] !== z0) write(i); if (loud > 2.2) cue('bump', T.x[i], T.z[i], loud * 0.3, 'other');
      }
      if ((left += dt) > 1) { left = 0; for (let i = 0; i < at.length; i++) if (at[i] && !T.awake[i] && unseen(i) && free(i)) home(i); }
    },
  };
  function circles(ax, az, ar, x, z, r) { const dx = x - ax, dz = z - az, d = Math.sqrt(dx * dx + dz * dz); if (d >= ar + r || d < 1e-6) return 0; M.nx = -dx / d; M.nz = -dz / d; M.px = ax + (dx / d) * ar; M.pz = az + (dz / d) * ar; return ar + r - d; }
  return api;
}
