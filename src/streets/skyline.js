// What stands beyond the water, for the water to mirror: a narrow picture of the town as it is seen from under the
// river, from the eye's own mirror image. The last frame (src/look-mirror.js) knows only what was in it; this knows the rest: the far
// bank, its houses with their lit windows, trees, bridges and lamps, all the way round.
//
// Nothing is drawn a second time. Two steps, both on the processor:
//   survey    once, in small pieces while the game runs: the triangles of the houses, the trees and the bridge decks are entered
//             in a map of CELL m squares (how high, what colour, which way the wall faces; which lit windows are there)
//   column    a direction from the eye: outward over that map, front to back. What is met fills the rows of the picture that it covers
//             and that nothing nearer has filled. A few microseconds; BLOCK of them a frame, only while the river is in sight and only
//             where the eye has moved since (or the sun, or the hour of the lit windows)
//
// The picture (farUniforms.uFar): COLS directions round the eye (v), ROWS steepnesses (u, left half: colour, a: is there anything),
// and beside them (right half) the light of windows and lamps, a: how far away. Square roots, so that dark stays smooth in 8 bits.
// Pure up to createSkyline(): tools/test_water.mjs runs it without a browser.
import * as THREE from 'three';
import { seasonNow } from '../season-choice.js';
import { WATER_LOW } from './water-light.js';

export const COLS = 2048, ROWS = 128, BLOCK = 32;
export const STEEP = 0.62, BEND = 1.5;         // the steepest row (rise over run); rows lie closer near the horizon
export const LIGHT = 4;                        // the light that white stands for
const LEAP = 6, SPENT = 3;                     // blocks a frame when everything has changed, but no new one after so many ms
const NEAR = 12, FAR = 950;                    // m: what is nearer than NEAR is in the last frame or nowhere
const CELL = 2, BOX = { x0: -1760, x1: 1860, z0: -1160, z1: 250 }; // (past the edge of the map: src/beyond.js)
const LAND = 1, HALF = 0.5;                    // heights: 0 water, 1 land at y = 0, then half metres
const TREE = 255;                              // in `face`: no wall but a crown
const WATER = WATER_LOW;

export const rowOf = (t) => ROWS * Math.pow(Math.max(0, t) / STEEP, 1 / BEND);
const steep = Float64Array.from({ length: ROWS + 1 }, (_, r) => (r < ROWS ? STEEP * Math.pow((r + 0.5) / ROWS, BEND) : 1e9)); // the middle of each row; past the last one nothing is low enough
const byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (255 * Math.sqrt(v) + 0.5) | 0);
const hash = (a, b) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** The empty map. */
export function surveyMap(box = BOX) {
  const w = Math.ceil((box.x1 - box.x0) / CELL), h = Math.ceil((box.z1 - box.z0) / CELL), n = w * h;
  return { box, w, h, top: new Uint8Array(n).fill(LAND), base: new Uint8Array(n), face: new Uint8Array(n), red: new Uint8Array(n), green: new Uint8Array(n), blue: new Uint8Array(n), light: new Int32Array(n).fill(-1), next: [], of: [], lights: null };
}
const at = (M, x, z) => { const c = Math.floor((x - M.box.x0) / CELL), r = Math.floor((z - M.box.z0) / CELL); return c >= 0 && r >= 0 && c < M.w && r < M.h ? r * M.w + c : -1; };
const code = (y) => Math.max(LAND, Math.min(255, Math.round(y / HALF) + LAND));

/** Triangles of houses: position (3 a vertex), an optional index, paint(vertex, out): its colour, linear. A generator: yields now and then. */
export function* enterHouses(M, position, index, paint, count = (index ?? position).count) {
  const big = M.big ??= new Float32Array(M.top.length), c = [0, 0, 0], p = new Float64Array(9), { x0, x1, z0, z1 } = M.box;
  for (let i = 0; i + 2 < count; i += 3) {
    if (i % 3000 === 0 && i) yield;
    const ia = index ? index.getX(i) : i, ib = index ? index.getX(i + 1) : i + 1, ic = index ? index.getX(i + 2) : i + 2;
    const ax = position.getX(ia), az = position.getZ(ia); if (ax < x0 || ax > x1 || az < z0 || az > z1) continue;
    const ay = position.getY(ia), bx = position.getX(ib), by = position.getY(ib), bz = position.getZ(ib), cx = position.getX(ic), cy = position.getY(ic), cz = position.getZ(ic);
    const high = Math.max(ay, by, cy); if (high < 2) continue;
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 0.05) continue;
    if (Math.abs(ny) > 0.35 * l) { // a roof: the squares whose middle it covers
      if (ny < 0) continue;
      const lx = Math.min(ax, bx, cx), hx = Math.max(ax, bx, cx), lz = Math.min(az, bz, cz), hz = Math.max(az, bz, cz), D = ux * vz - uz * vx; if (Math.abs(D) < 1e-6) continue;
      for (let r = Math.max(0, Math.ceil((lz - z0) / CELL - 0.5)); r < M.h && z0 + (r + 0.5) * CELL <= hz; r++) for (let k = Math.max(0, Math.ceil((lx - x0) / CELL - 0.5)); k < M.w && x0 + (k + 0.5) * CELL <= hx; k++) {
        const px = x0 + (k + 0.5) * CELL - ax, pz = z0 + (r + 0.5) * CELL - az, s = (px * vz - pz * vx) / D, t = (ux * pz - uz * px) / D;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const o = r * M.w + k, y = code(ay + uy * s + vy * t); if (y > M.top[o]) M.top[o] = y;
      }
      continue;
    }
    // a wall: the squares just inside it, along its longest level line
    const hl = Math.hypot(nx, nz), ox = -nx / hl, oz = -nz / hl; p[0] = ax; p[1] = az; p[2] = bx; p[3] = bz; p[4] = cx; p[5] = cz;
    let e0 = Infinity, e1 = -Infinity; for (let k = 0; k < 6; k += 2) { const s = p[k] * oz - p[k + 1] * ox; e0 = Math.min(e0, s); e1 = Math.max(e1, s); }
    const deep = ax * ox + az * oz, area = l / 2, y = code(high), dir = 1 + Math.floor(((Math.atan2(nz, nx) / (2 * Math.PI) + 1) % 1) * 250); let own = false;
    for (let s = e0 + Math.min(0.5, (e1 - e0) / 2); s < e1; s += 1) {
      const o = at(M, s * oz + (deep + 0.6) * ox, -s * ox + (deep + 0.6) * oz); if (o < 0) continue;
      if (y > M.top[o]) M.top[o] = y;
      if (area > big[o]) { if (!own) { paint(ia, c); own = true; } big[o] = area; M.face[o] = dir; M.red[o] = byte(c[0]); M.green[o] = byte(c[1]); M.blue[o] = byte(c[2]); }
    }
  }
}
/** Crowns: { x, z, h, w }. bare 0 in leaf .. 1 bare; tint: their colour, linear. */
export function* enterTrees(M, trees, tint = [0.10, 0.155, 0.035]) {
  let n = 0;
  for (const t of trees) {
    if (++n % 200 === 0) yield; // (all ten thousand at once were the longest picture after the player was in: 60 ms)
    const R = (t.w ?? 5) / 2, k = 0.8 + 0.4 * hash(Math.round(t.x), Math.round(t.z)), warm = (t.kind === 'willow' ? 1.35 : 1) * (0.9 + 0.2 * hash(Math.round(t.z), Math.round(t.x)));
    for (let z = t.z - R; z <= t.z + R; z += CELL / 2) for (let x = t.x - R; x <= t.x + R; x += CELL / 2) {
      const d = Math.hypot(x - t.x, z - t.z) / R; if (d > 1) continue;
      const o = at(M, x, z); if (o < 0) continue;
      const y = code((t.y ?? 0) + t.h * (1 - 0.42 * d * d)); if (y <= M.top[o]) continue;
      M.top[o] = y; M.face[o] = TREE; M.red[o] = byte(tint[0] * k * warm); M.green[o] = byte(tint[1] * k); M.blue[o] = byte(tint[2] * k);
    }
  }
}
/** Bridges: every raised way of decks.js, a slab with air under it. */
export function* enterDecks(M, decks, tint = [0.16, 0.155, 0.14]) {
  for (const l of decks?.legs ?? []) { yield; for (let s = 0; s <= l.length; s += CELL / 2) {
    const p = decks.station(l, s); if (p.y < 1.8) continue;
    for (let u = -p.l; u <= p.r; u += CELL / 2) {
      const o = at(M, p.x + p.nx * u, p.z + p.nz * u); if (o < 0 || M.top[o] > code(p.y + 1)) continue;
      M.top[o] = code(p.y + 1.1); M.base[o] = code(p.y - l.thick); M.face[o] = 1 + Math.floor((((Math.atan2(p.nz, p.nx) + (u < 0 ? Math.PI : 0)) / (2 * Math.PI) + 1) % 1) * 250);
      const k = l.kind === 'rail' ? 0.4 : 1; M.red[o] = byte(tint[0] * k); M.green[o] = byte(tint[1] * k); M.blue[o] = byte(tint[2] * k);
    }
  } }
}
/** Where there is water: near(x, z) metres to the bank in the water, 0 on land. */
export function* enterWater(M, near) {
  for (let r = 0, o = 0; r < M.h; r++) { if (r % 8 === 7) yield; /* a millisecond: who goes on has 3 a picture */ for (let c = 0; c < M.w; c++, o++) if (M.top[o] === LAND && near(M.box.x0 + (c + 0.5) * CELL, M.box.z0 + (r + 0.5) * CELL) > 0.5) M.top[o] = 0; }
}
/**
 * Lights: quads of n lit windows (position: 4 vertices each, one after the other; col: rgb of a vertex; on, off: hours 12..36, 2 values a vertex
 * in tenths after 12:00) and heads, the lamps { x, y, z }. They hang in the map by the squares they stand in.
 */
export function* enterLights(M, { position, col, sched, n, gain }, heads) {
  const { x0, x1, z0, z1 } = M.box, pos = position?.array, L = [], put = (x, z, k) => { const o = at(M, x, z); if (o < 0) return; M.next.push(M.light[o]); M.of.push(k); M.light[o] = M.next.length - 1; };
  let k = 0;
  for (let q = 0; q < n; q++) {
    if (q % 1000 === 999) yield;
    const i = q * 12, x = pos[i], z = pos[i + 2]; if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const ux = pos[i + 3] - x, uy = pos[i + 4] - pos[i + 1], uz = pos[i + 5] - z, vx = pos[i + 9] - x, vy = pos[i + 10] - pos[i + 1], vz = pos[i + 11] - z;
    const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, l = Math.hypot(nx, nz), w = Math.hypot(ux, uz); if (l < 0.05 || w * Math.abs(vy) < 0.15) continue;
    const y0 = pos[i + 1] + Math.min(0, vy), y1 = pos[i + 1] + Math.max(0, vy); if (y1 < 1.5) continue;
    const share = (col[q * 16 + 3] / 255) * 2 * gain / 255;
    L.push(x + ux / 2, z + uz / 2, y0, y1, nx / l, nz / l, w / 2, col[q * 16] * share, col[q * 16 + 1] * share, col[q * 16 + 2] * share, 12 + sched[q * 8] / 10, 12 + sched[q * 8 + 1] / 10);
    for (let s = 0, was = -1, m = Math.ceil(w / 0.8); s <= m; s++) { const px = x + (ux * s) / m - (nx / l) * 0.6, pz = z + (uz * s) / m - (nz / l) * 0.6, o = at(M, px, pz); if (o !== was) put(px, pz, k); was = o; }
    k++;
  }
  for (let i = 0; i < (heads?.n ?? 0); i++) { const x = heads.x[i], z = heads.z[i]; if (at(M, x, z) < 0) continue; L.push(x, z, heads.y[i] - 0.4, heads.y[i] + 0.4, 0, 0, 0.4, 11, 7.6, 4.3, 0, 48); put(x, z, k++); }
  M.lights = Float32Array.from(L); M.next = Int32Array.from(M.next); M.of = Int32Array.from(M.of); M.seen = new Int32Array(k).fill(-1); delete M.big;
}

const faceX = Float64Array.from({ length: 256 }, (_, f) => Math.cos(((f - 0.5) / 250) * 2 * Math.PI)), faceZ = Float64Array.from({ length: 256 }, (_, f) => Math.sin(((f - 0.5) / 250) * 2 * Math.PI)); // of `face` 1..250
const LS = 12, far = new Float32Array(ROWS + 1), free = new Uint8Array(ROWS + 2), rgb = new Float32Array(ROWS * 3);
const nextFree = (r) => { let e = r; while (free[e] !== e) e = free[e]; while (free[r] !== e) { const n = free[r]; free[r] = e; r = n; } return e; };
let pass = 0;
/**
 * One direction. out: the picture's bytes, col: which; ex, ey, ez: the eye; sun: { x, y, z } toward it, light: 0..1 how much of it there is;
 * hour: 12..36, or below 0 by day (no windows are asked for then).
 */
export function column(M, out, col, ex, ey, ez, sun, light, hour) {
  const a = ((col + 0.5) / COLS) * 2 * Math.PI, dx = Math.cos(a), dz = Math.sin(a), ye = 2 * WATER - ey, o0 = col * ROWS * 8, { x0, z0 } = M.box, inv = 1 / CELL; // the eye's mirror image
  for (let r = 0; r <= ROWS + 1; r++) free[r] = r;
  far.fill(0); rgb.fill(0); out.fill(0, o0, o0 + ROWS * 8); pass++;
  let lo = ROWS; // the lowest row whose ray has left the water before d: below it the ray is still under way there
  for (let d = NEAR; d < FAR; d += Math.max(1.4, d * 0.006)) {
    const foot = (WATER - ye) / d; while (lo > 0 && steep[lo - 1] >= foot) lo--;
    const x = ex + dx * d, z = ez + dz * d, c = Math.floor((x - x0) * inv), r = Math.floor((z - z0) * inv);
    if (c < 0 || r < 0 || c >= M.w || r >= M.h) { if ((c < 0 && dx <= 0) || (r < 0 && dz <= 0) || (c >= M.w && dx >= 0) || (r >= M.h && dz >= 0)) break; continue; }
    const o = r * M.w + c, h = M.top[o]; if (h === 0) continue;
    const hy = (h - LAND) * HALF, t = (hy - ye) / d; let q = nextFree(lo);
    if (M.base[o]) { const under = ((M.base[o] - LAND) * HALF - ye) / d; while (steep[q] < under) q = nextFree(q + 1); }
    if (steep[q] < t) {
      const f = M.face[o], deck = M.base[o] !== 0, tree = f === TREE, wall = f > 0 && !tree, nx = wall ? faceX[f] : 0, nz = wall ? faceZ[f] : 0, along = (x * nz - z * nx) / 3, pane = wall && !deck && along - Math.floor(along) > 0.3;
      let R = M.red[o] / 255, G = M.green[o] / 255, B = M.blue[o] / 255; R *= R; G *= G; B *= B; if (!f && R + G + B === 0) { R = G = 0.16; B = 0.15; }
      const shade = tree ? 0.75 + 0.4 * light : wall ? 0.72 + 0.75 * light * Math.max(0, nx * sun.x + nz * sun.z) : 0.8; // (no wall: a roof's edge)
      for (; steep[q] < t; q = nextFree(q + 1)) {
        free[q] = q + 1; far[q] = d;
        const y = ye + d * steep[q], k = o0 + q * 4; out[k + 3] = 255;
        if (h === LAND || (y < 0.3 && !tree && !deck)) { out[k] = 99; out[k + 1] = y < -0.15 ? 95 : 105; out[k + 2] = 81; continue; } // the bank's stones, and the grass on it
        if (tree) { const s = shade * (0.55 + 0.6 * Math.max(0, y) / Math.max(hy, 1)) * (0.7 + 0.6 * hash(o, Math.floor(y))); out[k] = byte(R * s); out[k + 1] = byte(G * s); out[k + 2] = byte(B * s); continue; }
        const floor = y / 3.5; // rows of panes: darker than the wall, a little of the sky in them
        if (pane && floor > 0.3 && floor - Math.floor(floor) > 0.3) { out[k] = byte((R * 0.42 + 0.018) * shade); out[k + 1] = byte((G * 0.42 + 0.024) * shade); out[k + 2] = byte((B * 0.42 + 0.034) * shade); }
        else { out[k] = byte(R * shade); out[k + 1] = byte(G * shade); out[k + 2] = byte(B * shade); }
      }
    }
    if (hour < 0) continue;
    for (let e = M.light[o]; e >= 0; e = M.next[e]) {
      const w = M.of[e]; if (M.seen[w] === pass) continue;
      const L = M.lights, i = w * LS; if (hour < L[i + 10] || hour >= L[i + 11]) continue;
      const lx = L[i] - ex, lz = L[i + 1] - ez, face = L[i + 4] * dx + L[i + 5] * dz, head = L[i + 4] === 0 && L[i + 5] === 0; if (!head && face > -0.05) continue;
      const dw = lx * dx + lz * dz, half = L[i + 6] * (head ? 1 : -face), wide = (dw * Math.PI) / COLS, off = Math.abs(lx * dz - lz * dx); if (off > half + wide || dw < NEAR) continue; // (wide: half a column)
      M.seen[w] = pass;
      const share = Math.min(1, (half + wide - off) / (2 * wide), half / wide), r0 = rowOf((L[i + 2] - ye) / dw), r1 = rowOf((L[i + 3] - ye) / dw);
      for (let q = Math.max(0, Math.floor(r0)); q < Math.min(ROWS, r1); q++) {
        if (far[q] > 0 && far[q] < dw - 5) continue; // something stands before it
        const k = share * (Math.min(r1, q + 1) - Math.max(r0, q)); rgb[q * 3] += L[i + 7] * k; rgb[q * 3 + 1] += L[i + 8] * k; rgb[q * 3 + 2] += L[i + 9] * k;
      }
    }
  }
  // the right half; a row of sky is as far away as what stands under it
  let last = 0; for (let q = 0; q < ROWS && !last; q++) last = far[q];
  if (!last) last = 400;
  for (let q = 0, k = o0 + ROWS * 4; q < ROWS; q++, k += 4) {
    if (far[q]) last = far[q];
    out[k] = byte(rgb[q * 3] / LIGHT); out[k + 1] = byte(rgb[q * 3 + 1] / LIGHT); out[k + 2] = byte(rgb[q * 3 + 2] / LIGHT); out[k + 3] = byte(NEAR / last);
  }
}

// ---- in the game -----------------------------------------------------------------------------------------------
const picture = new Uint8Array(COLS * ROWS * 8);
const texture = (data, h) => { const t = new THREE.DataTexture(data, ROWS * 2, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false; return t; };
export const farUniforms = { uFar: { value: null }, uFarOn: { value: 0 } };

export const FAR_GLSL = /* glsl */ `
uniform sampler2D uFar; uniform float uFarOn;
float farRow(float t) { return clamp(pow(max(t, 0.0) / ${STEEP.toFixed(2)}, ${(1 / BEND).toFixed(6)}) * ${ROWS.toFixed(1)}, 0.5, ${(ROWS - 0.5).toFixed(1)}) / ${(ROWS * 2).toFixed(1)}; }
/** What stands beyond the water along R from p (on the water). wall: its colour in white light times a, a: how much of the mirror it fills; glow: windows and lamps;
 *  gone: metres to it. rough: how far the waves that a pixel cannot show scatter the ray (slope). Seven reads. */
void farSide(vec3 p, vec3 R, float rough, out vec4 wall, out vec3 glow, out float gone) {
  vec2 e = p.xz - cameraPosition.xz; float dp = max(length(e), 0.1), up = cameraPosition.y - p.y, run = max(length(R.xz), 1e-3), t = R.y / run; vec2 way = R.xz / run;
  float a = textureLod(uFar, vec2(farRow(t) + 0.5, atan(e.y, e.x) * 0.15915494), 0.0).a, d = max(${NEAR.toFixed(1)} / max(a * a, 0.008), dp + 1.0);
  vec2 q = e + way * (d - dp); float v = atan(q.y, q.x) * 0.15915494, s = up / d, m = (d - dp) / d;
  wall = vec4(0.0); glow = vec3(0.0); gone = d - dp;
  for (int i = 0; i < 3; i++) {
    float u = farRow(s + max(t * m * (1.0 + (float(i) - 1.0) * 0.12) + rough * m * (float(i) - 0.8) * 0.75, 0.0));
    vec4 c = textureLod(uFar, vec2(u, v), 0.0); vec3 g = textureLod(uFar, vec2(u + 0.5, v), 0.0).rgb, w = c.rgb / max(c.a, 0.05);
    wall += vec4(w * w * c.a, c.a); glow += g * g;
  }
  wall /= 3.0; glow *= ${(LIGHT / 3).toFixed(4)};
}
`;

const _eye = new THREE.Vector3(), _to = new THREE.Vector3();
/** @returns {{ update(ctx, seen), stats() }} seen: the river is in the picture */
export function createSkyline() {
  const whole = texture(picture, COLS), blocks = COLS / BLOCK, part = Array.from({ length: blocks }, (_, b) => texture(picture.subarray(b * BLOCK * ROWS * 8, (b + 1) * BLOCK * ROWS * 8), BLOCK));
  const done = new Float64Array(blocks * 5).fill(NaN); // eye x, y, z, sun, hour of each block
  let M = null, work = null, spare = false, turn = 0, ready = false, ms = 0, drawn = 0, took = 0;
  function* survey(ctx) {
    const map = surveyMap(), water = ctx.waterBank;
    yield* enterWater(map, water);
    const atlas = atlasMeans(ctx.buildings?.materials?.atlas?.map ?? null);
    for (const b of ctx.buildings.group.children) {
      const g = b.geometry; if (!g?.attributes?.position || (ctx.buildings.detail ?? []).includes(b) || b === ctx.buildings.close || !/^building(s|$)|^buildings?/.test(b.chunks?.kind?.[0] ?? '') || /detail|close/.test(b.chunks.kind[0])) continue;
      const c = g.attributes.color, uv = b.material.map ? g.attributes.uv : null, means = uv ? atlas ?? atlasMeans(b.material.map) : null;
      yield* enterHouses(map, g.attributes.position, g.index, (i, o) => {
        const n = means ? Math.min(means.length / 3 - 1, Math.max(0, Math.floor(uv.getY(i) * (means.length / 3)))) * 3 : -1;
        o[0] = c.getX(i) * (n < 0 ? 1 : means[n]); o[1] = c.getY(i) * (n < 0 ? 1 : means[n + 1]); o[2] = c.getZ(i) * (n < 0 ? 1 : means[n + 2]);
      });
      yield;
    }
    const town = ctx.beyond?.town.geometry, tint = town?.attributes.color; // outside the map
    if (town) yield* enterHouses(map, town.attributes.position, town.index, (i, o) => { o[0] = tint.getX(i); o[1] = tint.getY(i); o[2] = tint.getZ(i); });
    yield* enterDecks(map, ctx.decks);
    const season = seasonNow(ctx.params);
    yield* enterTrees(map, [...(ctx.ground?.treePlan?.trees ?? []), ...(ctx.beyond?.trees ?? [])], season === 'autumn' ? [0.23, 0.12, 0.03] : season === 'winter' ? [0.075, 0.065, 0.055] : undefined); yield;
    const lit = ctx.cityLights?.group.getObjectByName('citylights-windows'), A = lit?.geometry.attributes;
    yield* enterLights(map, { position: A?.position, col: A?.wcol.array, sched: A?.sched.array, n: A ? A.position.count / 4 : 0, gain: lit?.material.uniforms.uIntensity.value ?? 1 }, ctx.cityLights?.headPoints);
    M = map; ready = true;
  }
  /** Average colour of each band of the facade atlas (its smallest level has a row a band), linear. */
  function atlasMeans(map) {
    const l = map?.mipmaps?.at(-1); if (!l?.data) return null;
    const out = new Float32Array(l.height * 3), lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    for (let y = 0, i = 0; y < l.height; y++) for (let x = 0; x < l.width; x++, i += 4) for (let k = 0; k < 3; k++) out[y * 3 + k] += lin(l.data[i + k]) / l.width;
    return out;
  }
  const sun = { x: 0, y: 1, z: 0 };
  let first = 0, n = 0; // the blocks in the picture
  const name = (i) => (((first + i) % blocks) + blocks) % blocks;
  /** How stale block b is: 0 as it should be, 1 a little, 2 it shows something else. */
  function stale(b, eye, hour) {
    const o = b * 5, d = (done[o] - eye.x) ** 2 + (done[o + 1] - eye.y) ** 2 + (done[o + 2] - eye.z) ** 2, h = Math.abs(done[o + 4] - hour), s = Math.abs(done[o + 3] - sun.x - sun.y * 3);
    return !(d < 100) || h > 0.6 || s > 0.12 ? 2 : d > 0.09 || h > 0 || s > 0.02 ? 1 : 0;
  }
  function block(b, eye, light, hour) {
    for (let c = b * BLOCK; c < (b + 1) * BLOCK; c++) column(M, picture, c, eye.x, eye.y, eye.z, sun, light, hour);
    const o = b * 5; done[o] = eye.x; done[o + 1] = eye.y; done[o + 2] = eye.z; done[o + 3] = sun.x + sun.y * 3; done[o + 4] = hour; drawn++;
  }
  /** The survey, for about `most` ms of it. true: it is done. */
  function goOn(ctx, most) {
    if (!ready) {
      if (!ctx.cityLights?.group || !ctx.ground?.treePlan || !ctx.waterBank || ctx.beyond === undefined) return false; // the world is still being put together
      work ??= survey(ctx);
      const t0 = performance.now();
      do if (work.next().done) break; while (performance.now() - t0 < most);
      took += performance.now() - t0;
      if (ready) farUniforms.uFar.value = whole;
    }
    if (ready && !spare && ctx.surveyed) { spare = true; work = null; ctx.surveyed(); } // (src/main.js lets go of what was read here)
    return ready;
  }
  return {
    /** Low quality shows none of it, but until it has been surveyed the houses' arrays must stay, 60 MB: a little a frame once he plays, so that a better quality can still be chosen. */
    prepare(ctx) { if (!spare && ctx.surveyed) goOn(ctx, 1); },
    /** All of the survey at once, with pauses: behind the loading screen of a phone, which then need not keep what is read here (src/stow.js). */
    async survey(ctx, pause) { for (let was = -1; !goOn(ctx, 12) && took > was; await pause()) was = took; return ready; },
    update(ctx, seen) {
      if (!seen) return;
      const still = ctx.params?.has('t') ?? false; // (a frozen picture has all of it at once)
      if (!goOn(ctx, still ? Infinity : 3)) return;
      const t0 = performance.now(), clock = ctx.clock, eye = _eye.copy(ctx.camera.position), s = clock.sunDir, up = Math.max(0, s.y), light = Math.min(1, up / 0.35), hour = clock.night > 0.02 ? Math.round((clock.hours < 12 ? clock.hours + 24 : clock.hours) * 20) / 20 : -1;
      sun.x = s.x; sun.y = s.y; sun.z = s.z; drawn = 0;
      const e = ctx.camera.matrixWorld.elements, flat = Math.hypot(e[8], e[10]), P = ctx.camera.projectionMatrix.elements;
      // the directions in the picture, and a little beside them; looking steeply up or down: all
      const wide = flat < 0.75 ? Math.PI : Math.min(Math.PI, Math.atan(1 / (P[0] * (flat - Math.min(0.5, 1 / P[5]) * Math.sqrt(1 - flat * flat)) || 1e-3)) + 0.12), mid = Math.atan2(-e[10], -e[8]);
      n = wide >= Math.PI ? blocks : Math.min(blocks, Math.ceil((wide / Math.PI) * blocks) + 1); first = wide >= Math.PI ? 0 : Math.floor(((mid - wide) / (2 * Math.PI)) * blocks);
      let far = 0; for (let i = 0; i < n; i++) if (stale(name(i), eye, hour) === 2) far++;
      if (far > 5) { // a leap, or the first time: LEAP of them a frame
        for (let i = 0; i < n && (still || (drawn < LEAP && performance.now() - t0 < SPENT)); i++) if (stale(name(i), eye, hour) === 2) block(name(i), eye, light, hour);
        whole.needsUpdate = true;
      } else for (let i = 0; i < n; i++) { // one a frame, the worst first
        const b = name((turn + i) % n); if (stale(b, eye, hour) < (far ? 2 : 1)) continue;
        block(b, eye, light, hour); ctx.renderer.copyTextureToTexture(part[b], whole, null, _to.set(0, b * BLOCK, 0));
        turn = (turn + i + 1) % n; break;
      }
      if (far <= drawn) farUniforms.uFarOn.value = 1; ms = performance.now() - t0;
    },
    stats: () => (ready ? `far side ${drawn} of ${blocks} blocks, ${ms.toFixed(1)} ms; the survey took ${took.toFixed(0)}` : 'far side: not surveyed yet'),
    get map() { return M; }, picture,
  };
}
