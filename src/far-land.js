// The city beyond the map, down to the horizon: plain, and nearly free. Ground in soft flat colours with its streets, blocks
// of houses with straight walls, trees as clumps, the river going on, the towers of the middle of town in the haze, a few
// lit windows at night. Real outlines (OpenStreetMap), made simple by tools/bake_far_land.mjs -> public/data/far-land.bin.
//
// Nothing here is simulated, throws or takes a shadow, stops anybody or does anything per frame: two batches (two draw
// calls), cut into cells that src/culling.js leaves out when they are behind the camera or behind the houses. Each cell of
// houses has two shapes: every house up to FINE m from the camera, whole blocks from there on.
//
// The ground is painted like the map's own (the head of src/ground.js): flat, without depth, before the map's ground, whose
// skirt fills what is left. It lies outside the map's rectangle only. FAR_Y is its height; whoever lowers the land at the
// map's edge gives groundY(x, z) to createFarLand and everything out here follows.
import * as THREE from 'three';
import { ChunkedBatch, cellKey, keyCell } from './chunks.js';
import { breathe } from './baked.js';
import { lookUniforms, skyUniforms } from './look.js';
import { PALETTE } from './ground.js';

export const FAR_FILE = 'data/far-land.bin';
export const FAR_Y = 0;             // m: the height of the land beyond the map
export const FINE = 440;            // m: single houses up to here, blocks beyond
const CELL = 300, GROUND_CELL = 1000;
const KEEP = 0.8;                   // the haze never swallows more of the top of a tower than this: the skyline (its foot is lost in it)
export const GONE = 2600;           // m: the haze (src/daynight.js, 2,600 m by day) has swallowed everything else

const lin = (hex) => new THREE.Color(hex).toArray();
/** What the numbers in the file mean. Walls, then roofs: low colours like those of the map's own background houses. */
export const WALLS = [0x7d4f43, 0x8d6252, 0x6d4a44, 0xa98f78, 0xc9c0ae, 0xb7b9b4, 0x9aa3a6, 0xd2c8b2, 0xa9a49b, 0x8b9299, 0x7f8f9c, 0xb9a58e].map(lin);
const ROOFS = [0x5c5a5a, 0x6d6964, 0x86827b, 0x4f4b4c].map(lin);
const TREES = [0x5f8449, 0x6b8d4e, 0x557a45, 0x769656].map(lin);
const G = Object.fromEntries(['road', 'sidewalk', 'grass', 'wood', 'water', 'base'].map((k) => [k, lin(PALETTE[k])]));
const YARD = lin(0xb3bf98), RAIL = lin(0xa69d90), TOWN = [0xc4c2ae, 0xbcbfa6, 0xc9c1b0].map(lin);

// ---- the file: gzip of 'FAR1', u32 length of the header, the header (JSON: { name: [type, offset, length] }), the arrays ------
const TYPES = { i16: Int16Array, u8: Uint8Array };
export function encodeFar(arrays) {
  const head = {}, list = Object.entries(arrays); let o = 0;
  for (const [k, a] of list) { o = (o + 1) & ~1; head[k] = [a instanceof Int16Array ? 'i16' : 'u8', o, a.length]; o += a.byteLength; }
  const text = new TextEncoder().encode(JSON.stringify(head)), start = (8 + text.length + 1) & ~1, out = new Uint8Array(start + o);
  out.set([70, 65, 82, 49]); new DataView(out.buffer).setUint32(4, text.length, true); out.set(text, 8);
  for (const [k, a] of list) out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), start + head[k][1]);
  return out;
}
export function decodeFar(bytes) {
  if (bytes[0] !== 70 || bytes[1] !== 65 || bytes[2] !== 82 || bytes[3] !== 49) throw new Error('not a far-land file');
  const b = bytes.slice().buffer, n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), start = (8 + n + 1) & ~1;
  return Object.fromEntries(Object.entries(head).map(([k, [t, o, l]]) => [k, new TYPES[t](b, start + o, l)]));
}

// ---- shapes ----------------------------------------------------------------------------------------------
/** Triangles of one cell: position, normal, colour (a: how much of it the haze leaves), window (m along, m up, seed, is there any). */
class Pile {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; this.i = []; }
  v(x, y, z, nx, ny, nz, c, f, keep, u = 0, up = 0, seed = 0, win = 0) {
    this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.c.push(c[0] * f * 65535, c[1] * f * 65535, c[2] * f * 65535, keep * 65535); this.w.push(u * 10, up * 10, seed, win);
    return this.p.length / 3 - 1;
  }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geometry() {
    const g = new THREE.BufferGeometry(), at = (k, T, a, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(new T(a), s, norm));
    at('position', Float32Array, this.p, 3); at('normal', Int8Array, this.n, 4, true); at('color', Uint16Array, this.c, 4, true); at('pane', Int16Array, this.w, 4, false);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1));
    return g;
  }
}
/** A house: x, z its middle, w along (ux, uz), d across, h to the eaves or the flat roof; gable: a ridge along w. */
function house(P, x, z, w, d, ang, h, wall, roof, gable, y0) {
  const ux = Math.cos(ang), uz = Math.sin(ang), hw = w / 2, hd = d / 2, C = WALLS[wall % WALLS.length], R = ROOFS[roof % ROOFS.length], keep = h > 45 ? KEEP : 1, seed = Math.abs(Math.round(x * 7 + z * 13)) % 997;
  const X = (a, b) => x + ux * a - uz * b, Z = (a, b) => z + uz * a + ux * b, top = y0 + h;
  const K = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], N = [[uz, -ux], [ux, uz], [-uz, ux], [-ux, -uz]];
  for (let k = 0; k < 4; k++) {
    const [a0, b0] = K[k], [a1, b1] = K[(k + 1) % 4], [nx, nz] = N[k], L = k % 2 ? d : w;
    const v = (a, b, up, u, f) => P.v(X(a, b), y0 + up, Z(a, b), nx, 0, nz, C, f, up > 0 ? keep : 1, u, up, seed + k * 31, 1);
    P.quad(v(a0, b0, 0, 0, 0.86), v(a0, b0, h, 0, 1), v(a1, b1, h, L, 1), v(a1, b1, 0, L, 0.86));
  }
  const flat = (a, b, up, n) => P.v(X(a, b), top + up, Z(a, b), n[0], n[1], n[2], R, 1, keep);
  if (!gable) { const n = [0, 1, 0]; P.quad(flat(-hw, -hd, 0, n), flat(-hw, hd, 0, n), flat(hw, hd, 0, n), flat(hw, -hd, 0, n)); return; }
  const r = Math.min(3.6, d * 0.36), l = Math.hypot(r, hd), cy = hd / l, cs = r / l;
  for (const s of [-1, 1]) {
    const n = [-uz * s * cs, cy, ux * s * cs], a = flat(-hw, hd * s, 0, n), b = flat(hw, hd * s, 0, n), c = flat(hw, 0, r, n), e = flat(-hw, 0, r, n);
    if (s > 0) P.quad(a, b, c, e); else P.quad(b, a, e, c);
    const m = [ux * s, 0, uz * s], g = (q, up) => P.v(X(hw * s, q), top + up, Z(hw * s, q), m[0], 0, m[2], C, 1, keep), p0 = g(-hd, 0), p1 = g(hd, 0), p2 = g(0, r);
    if (s > 0) P.i.push(p0, p2, p1); else P.i.push(p0, p1, p2);
  }
}
/** A clump of trees: a low dome of five sides with rounded light. */
function clump(P, x, z, r, h, k, y0, few) {
  const C = TREES[k % TREES.length], S = few ? 4 : 5, rings = few ? [[0.9, 0.05], [0.88, 0.62]] : [[0.9, 0.05], [0.88, 0.62]], id = [];
  for (const [q, up] of rings) for (let i = 0; i < S; i++) { const a = (i + (k % 7) / 7) / S * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), ny = up * 1.5 - 0.35, l = Math.hypot(1, ny); id.push(P.v(x + c * r * q, y0 + h * up, z + s * r * q, c / l, ny / l, s / l, C, 0.62 + 0.4 * up, 1)); }
  const top = P.v(x, y0 + h, z, 0, 1, 0, C, 1.05, 1);
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < S; i++) { const a = id[j * S + i], b = id[j * S + (i + 1) % S], c = id[(j + 1) * S + (i + 1) % S], d = id[(j + 1) * S + i]; P.quad(a, d, c, b); }
  for (let i = 0; i < S; i++) P.i.push(id[(rings.length - 1) * S + i], top, id[(rings.length - 1) * S + (i + 1) % S]);
}

/** Every cell of houses and trees. */
function* buildHouses(F, groundY) {
  const parts = [], near = [new Map(), new Map()], wide = new Map(), towers = new Map();
  const into = (map, x, z, size) => { const k = cellKey(Math.floor(x / size), Math.floor(z / size)); let P = map.get(k); if (!P) map.set(k, (P = new Pile())); return P; };
  const boxes = (name, map, size, high = map) => { const B = F[name], S = F[`${name}Size`]; for (let i = 0, o = 0, q = 0; o < B.length; i++, o += 2, q += 6) { const x = B[o] / 2, z = B[o + 1] / 2; house(into(S[q + 3] > 45 ? high : map, x, z, size), x, z, S[q], S[q + 1], S[q + 2] / 256 * Math.PI, S[q + 3], S[q + 4], S[q + 5] & 3, S[q + 5] & 4, groundY(x, z)); } };
  boxes('fine', near[0], CELL); yield;
  boxes('block', near[1], CELL); yield;
  boxes('wide', wide, CELL * 3, towers); yield;
  const T = F.tree, Q = F.treeSize;
  for (let i = 0, o = 0; o < T.length; i++, o += 2) {
    const x = T[o], z = T[o + 1], r = Q[i] / 8, h = Math.min(15, 5 + r * 1.1), k = Math.abs(x * 3 + z), y = groundY(x, z), in_ = near[0].has(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || near[1].has(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!in_) { clump(into(wide, x, z, CELL * 3), x, z, r, h, k, y, true); continue; }
    clump(into(near[0], x, z, CELL), x, z, r, h, k, y, false);
    if (i % 2) clump(into(near[1], x, z, CELL), x, z, r * 1.3, h, k, y, true);
  }
  yield;
  const put = (map, how) => { for (const [k, P] of map) parts.push({ geometry: P.geometry(), cell: keyCell(k), occluder: false, noShadow: true, ...how }); };
  put(near[0], { kind: 'far-fine', far: FINE }); yield;
  put(near[1], { kind: 'far-block', near: FINE, far: GONE }); put(wide, { kind: 'far-wide', far: GONE }); put(towers, { kind: 'far-tower' });
  return parts;
}

/** The ground: layers, one over the other; within a layer the order does not matter. */
function* buildGround(F, groundY) {
  const layers = [], up = [0, 1, 0];
  const layer = (paint) => {
    const cells = new Map();
    const tri = (q, c) => { // q: x, z of three corners
      const k = cellKey(Math.floor((q[0] + q[2] + q[4]) / 3 / GROUND_CELL), Math.floor((q[1] + q[3] + q[5]) / 3 / GROUND_CELL)); let P = cells.get(k); if (!P) cells.set(k, (P = new Pile()));
      const wet = c === G.water ? 2 : 0, flip = (q[3] - q[1]) * (q[4] - q[0]) - (q[2] - q[0]) * (q[5] - q[1]) < 0, id = [0, 1, 2].map((i) => P.v(q[i * 2], groundY(q[i * 2], q[i * 2 + 1]), q[i * 2 + 1], ...up, c, 1, 1, 0, 0, 0, wet));
      if (flip) P.i.push(id[0], id[2], id[1]); else P.i.push(id[0], id[1], id[2]);
    };
    paint(tri);
    for (const [k, P] of cells) layers.push({ geometry: P.geometry(), cell: keyCell(k), kind: 'far-ground', far: GONE, occluder: false, noShadow: true });
  };
  const rect = (tri, x, z, w, d, ang, c) => { const ux = Math.cos(ang) / 2, uz = Math.sin(ang) / 2, X = (a, b) => x + ux * w * a - uz * d * b, Z = (a, b) => z + uz * w * a + ux * d * b; const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [X(a, b), Z(a, b)]); tri([...q[0], ...q[1], ...q[2]], c); tri([...q[0], ...q[2], ...q[3]], c); };
  const rings = (name, colour) => (tri) => {
    const P = F[name], N = F[`${name}N`];
    for (let k = 0, o = 0; k < N.length;) { // per polygon: how many rings, then their lengths
      const list = []; for (let r = N[k++]; r > 0; r--) { const m = N[k++], ring = []; for (let i = 0; i < m; i++, o += 2) ring.push(new THREE.Vector2(P[o], P[o + 1])); list.push(ring); }
      const all = list.flat(), faces = THREE.ShapeUtils.triangulateShape(list[0], list.slice(1));
      for (const [a, b, c] of faces) tri([all[a].x, all[a].y, all[b].x, all[b].y, all[c].x, all[c].y], colour);
    }
  };
  const ribbons = (name, wider, colour) => (tri) => {
    const P = F[name], N = F[`${name}N`], W = F[`${name}W`];
    for (let k = 0, o = 0; k < N.length; o += N[k] * 2, k++) {
      if (wider && !(W[k] < 128)) continue; // no sidewalks out there
      const h = (W[k] & 127) / 2 + wider, n = N[k]; let l = null;
      for (let i = 0; i < n; i++) {
        const x = P[o + i * 2], z = P[o + i * 2 + 1], a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
        let dx = P[o + b * 2] - P[o + a * 2], dz = P[o + b * 2 + 1] - P[o + a * 2 + 1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        let m = h; if (i > 0 && i < n - 1) { const ex = x - P[o + a * 2], ez = z - P[o + a * 2 + 1], c = (ex * dx + ez * dz) / (Math.hypot(ex, ez) || 1); m = h / Math.max(0.5, c); }
        const e = [x + dz * m, z - dx * m, x - dz * m, z + dx * m];
        if (l) { tri([l[0], l[1], e[0], e[1], e[2], e[3]], colour); tri([l[0], l[1], e[2], e[3], l[2], l[3]], colour); }
        l = e;
      }
    }
  };
  layer((tri) => { const T = F.town, c = 150; for (let i = 0; i < T.length; i += 3) { const x = T[i], z = T[i + 1]; tri([x, z, x + c, z, x + c, z + c], TOWN[T[i + 2]]); tri([x, z, x + c, z + c, x, z + c], TOWN[T[i + 2]]); } });
  layer(rings('green', G.grass)); yield;
  layer(rings('wood', G.wood)); layer(rings('water', G.water)); yield;
  layer((tri) => { const B = F.fine, S = F.fineSize; for (let o = 0, q = 0; o < B.length; o += 2, q += 6) if (S[q + 5] & 4) rect(tri, B[o] / 2, B[o + 1] / 2, S[q] + 12, S[q + 1] + 14, S[q + 2] / 256 * Math.PI, YARD); });
  yield;
  layer(ribbons('street', 3, G.sidewalk)); layer(ribbons('street', 0, G.road)); layer(ribbons('rail', 0, RAIL));
  return layers;
}

// ---- materials -------------------------------------------------------------------------------------------
const put = (src, at, text) => { if (!src.includes(at)) throw new Error(`far land: ${at} is gone from three.js`); return src.replace(at, () => text); };

export function farMaterials() {
  const ground = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false });
  ground.name = 'far-ground';
  // later layers go over earlier ones, and the skirt of the map's own ground stays out from under all of them
  ground.stencilWrite = true; ground.stencilRef = 1; ground.stencilFunc = THREE.AlwaysStencilFunc; ground.stencilZPass = THREE.ReplaceStencilOp;
  ground.onBeforeCompile = (sh) => { // the river: dark from above, the sky's colour along it, like the near one (src/streets/river.js)
    Object.assign(sh.uniforms, { farSky: skyUniforms.skyHorizon, farTop: skyUniforms.skyZenith });
    sh.vertexShader = put(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 pane;\nvarying float vWet;');
    sh.vertexShader = put(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n  vWet = pane.w;');
    sh.fragmentShader = put(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec3 farSky, farTop;\nvarying float vWet;');
    sh.fragmentShader = put(sh.fragmentShader, '#include <opaque_fragment>', `  if (vWet > 1.0) {
    float up = abs(dot(normalize(vViewPosition), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
    float day = clamp(dot(farSky, vec3(0.4)), 0.0, 1.0); // (its colours are those of src/streets/river.js, without the ripples: half the sky is cloud)
    vec3 deep = vec3(0.020, 0.032, 0.024) * (0.06 + 1.7 * day), over = mix(mix(farSky, farTop, pow(up, 0.55)), farSky, 0.35);
    outgoingLight = mix(deep, over, min(0.02 + 0.98 * pow(1.0 - up, 5.0), 0.72));
  }
  #include <opaque_fragment>`);
  };
  ground.customProgramCacheKey = () => 'far-ground';
  const houses = new THREE.MeshLambertMaterial({ vertexColors: true });
  houses.name = 'far-houses';
  houses.onBeforeCompile = (sh) => {
    sh.uniforms.farNight = lookUniforms.lookState; // x: night. The one that everything has: nothing to do per frame
    sh.vertexShader = put(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 pane;\nvarying vec4 vPane;');
    sh.vertexShader = put(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n  vPane = vec4(pane.xy * 0.1, pane.zw);');
    sh.fragmentShader = put(sh.fragmentShader, '#include <common>', `#include <common>
uniform vec4 farNight;
varying vec4 vPane;
float farHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`);
    sh.fragmentShader = put(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
  diffuseColor.a = 1.0;
  vec3 farLit = vec3(0.0);
  if (vPane.w > 0.5) { // rows of windows, a grid that blurs into its mean before it gets finer than a pixel
    vec2 q = vPane.xy / vec2(3.3, 3.2), w = max(fwidth(q), vec2(1e-4)), a = abs(fract(q) - vec2(0.5, 0.55));
    vec2 on = clamp((vec2(0.23, 0.27) - a) / w + 0.5, 0.0, 1.0);
    float size = max(w.x, w.y), blur = smoothstep(0.25, 0.75, size), pane = mix(on.x * on.y, 0.25, blur);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.42 + vec3(0.012, 0.017, 0.024), pane * 0.75);
    if (farNight.x > 0.01) { // of far ones a lamp stands for several rooms
      float k = exp2(max(0.0, ceil(log2(size * 1.6))));
      vec2 room = floor(q / k) + vPane.z;
      float r = farHash(room);
      farLit = mix(vec3(1.0, 0.62, 0.28), vec3(0.95, 0.85, 0.66), farHash(room + 7.0)) * step(0.84, r) * mix(on.x * on.y, 0.3, blur) * farNight.x * 0.8;
    }
  }`);
    sh.fragmentShader = put(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += farLit;');
    sh.fragmentShader = put(sh.fragmentShader, '#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix(', 'fogFactor = min(fogFactor, vColor.a);\n  gl_FragColor.rgb = mix('));
  };
  houses.customProgramCacheKey = () => 'far-houses';
  return { ground, houses };
}

/** Both batches, or null without the file. ctx: only culling. */
export async function createFarLand(ctx, { groundY = () => FAR_Y } = {}) {
  let F = null;
  try {
    const res = await fetch((import.meta.env?.BASE_URL ?? '/') + FAR_FILE);
    if (!res.ok) return null;
    let b = new Uint8Array(await res.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    F = decodeFar(b);
  } catch (err) { console.warn('[far land] not there:', err.message); return null; }
  const steps = async (it) => { for (;;) { const r = it.next(); if (r.done) return r.value; await breathe(); } };
  const M = farMaterials(), group = new THREE.Group();
  group.name = 'far-land';
  const ground = new ChunkedBatch(await steps(buildGround(F, groundY)), M.ground, 'far-ground');
  ground.renderOrder = -10.55; // after what shows through the openings, before the map's sidewalks and its skirt
  const houses = new ChunkedBatch(await steps(buildHouses(F, groundY)), M.houses, 'far-houses', { facing: true });
  for (const m of [ground, houses]) { m.castShadow = m.receiveShadow = false; m.userData.shadowSeen = true; group.add(m); }
  ctx.culling?.manage(group);
  const sum = (m) => m.chunks.tris.reduce((a, t) => a + t, 0);
  return { group, stats: () => { let t = 0; for (const m of [ground, houses]) for (let i = 0; i < m.chunks.count; i++) if (m.chunks.main[i]) t += m.chunks.tris[i]; return `far land: ${t.toLocaleString()} of ${(sum(ground) + sum(houses)).toLocaleString()} tris in ${ground.chunks.count + houses.chunks.count} cells`; } };
}
