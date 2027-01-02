// The Charles and the Muddy River: water that lies below its banks, the banks, the bridges that cross
// at street level, the timber boardwalk under the river bridge, docks and boats.
//
// HOW THE WATER LIES LOWER. The ground is one painted sheet at y = 0 with a depth plate under it
// (src/ground.js). The mask here opens that plate over the water (depth 1, no colour), then closes it
// again along the ways that cross at street level; the water, a sheet WATER_Y down, and the banks are
// then drawn as ordinary geometry and show only through the opening. src/transit.js does the same for
// its cut. The mask comes before the low ground beside the water (src/land.js) and wipes the stencil:
// who looks from the river to the campus sees that ground through the opening too.
//
// WATER_Y: the basin lies 3.8 m under the avenue's level as it is drawn here and about 1.2 m under the river
// path (federal lidar of 2021, refs/survey/river-slope.md). Where the ground is drawn at the avenue's level all
// the same (the Cambridge side, the map's east end) the bank is that much higher. The Muddy River and the pond, all
// of whose ground is level, stay 1.05 m under it (WATER_HIGH).

import { baked } from '../baked.js';
import * as THREE from 'three';
import { toWorld } from '../frame.js';
import { FIN } from './mesh-kit.js';
import { C } from './bridges.js';
import { way } from './ways.js';
import { ROAD_Y } from '../surface-levels.js';
import { lookUniforms, skyUniforms } from '../look.js';
import { CLOUD_GLSL, cloudUniforms } from '../clouds.js';
import { MIRROR_GLSL, mirrorUniforms } from '../look-mirror.js';
import { BANK_CELL, BANK_FAR, BANK_LOW, CAUSTIC_GLSL, WATER_HIGH, WATER_LOW, WATER_PART, bankUniforms } from './water-light.js';
import { RIVER_EDGE, landY } from '../land.js';
import { FAR_GLSL, farUniforms } from './skyline.js';
import { FISH, LIFE_GLSL, SHOALS, lifeUniforms } from './water-life.js';
import { COURSE, DOCKS, LANDINGS, MOORED, TIED, buoysAt } from '../rowing.js';
import { board, buoy } from '../row-boat-shape.js';

export const WATER_Y = WATER_LOW;
export const MASK_ORDER = -10.46; // after the plate under the lowered streets (-10.47), before the low ground (-10.45)
export const SKY = {}; // filled by bindWaterSky()

const hyp = Math.hypot;
/** inRing for a long shore that is asked thousands of times: the same answer from only the edges that cross that z. */
function ringTest(r) {
  let z0 = Infinity, z1 = -Infinity;
  for (let i = 1; i < r.length; i += 2) { z0 = Math.min(z0, r[i]); z1 = Math.max(z1, r[i]); }
  const n = Math.max(1, Math.min(2000, r.length >> 2)), k = n / (z1 - z0 || 1), row = (z) => Math.min(n - 1, Math.floor((z - z0) * k));
  const rows = Array.from({ length: n }, () => []); // the two ends of each edge
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const zi = r[i + 1], zj = r[j + 1]; if (zi === zj) continue;
    for (let b = row(Math.min(zi, zj)); b <= row(Math.max(zi, zj)); b++) rows[b].push(i, j);
  }
  return (x, z) => {
    if (!(z >= z0 && z <= z1)) return false;
    let c = false; const e = rows[row(z)];
    for (let q = 0; q < e.length; q += 2) { const i = e[q], j = e[q + 1]; if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; }
    return c;
  };
}
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

/** Ways at street level over the water: [kind, index, half width, parapet]. */
const LEVEL = [
  // the avenue over the Muddy River: both carriageways with their walks share one parapet a side
  { id: 'cw-n', at: [[1270, 81.4], [1303, 80.6]], half: 4.4, right: 16.8, style: 'stone' },
  { id: 'cw-s', at: [[1272, 117.8], [1303, 117.4]], half: 1.4, right: 21.6, style: 'stone' },
  { id: 'beacon', at: [[1220, 9.2], [1262, -5.6]], half: 13.9, right: 1.6, style: 'stone' },
  { id: 'ipswich', at: [[1266, 275.5], [1296, 275.6]], half: 5.2, right: 9, style: 'steel' },
];
/** Footways the map leads over the water at street level: a plain footbridge with a railing. */
const FOOTWAYS = ['p171', 'p172', 'p173', 'p733'];

/** The ways that cross the water at street level: there the ground goes on over it (quad), everywhere else over the water it is open. */
export function levelWays(data) {
  // ---- level bridges -------------------------------------------------------------------------------
  const level = LEVEL.map((l) => {
    const [[ax, az], [bx, bz]] = l.at, L = hyp(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx;
    const P = (s, u) => [ax + tx * s + nx * u, az + tz * s + nz * u];
    return { ...l, L, tx, tz, nx, nz, P, left: -l.half, quad: [...P(0, -l.half), ...P(L, -l.half), ...P(L, l.right), ...P(0, l.right)] };
  });
  // the way over the river at the east end of the map stays at street level (see the report)
  const mass = way(data, 'r232')?.pts;
  if (mass?.length === 4 && Math.abs(mass[0] - 1436.4) < 0.5) {
    const L = hyp(mass[2] - mass[0], mass[3] - mass[1]), tx = (mass[2] - mass[0]) / L, tz = (mass[3] - mass[1]) / L, nx = -tz, nz = tx, o = -30;
    const P = (s, u) => [mass[0] + tx * (s + o) + nx * u, mass[1] + tz * (s + o) + nz * u];
    // it goes on past the edge of the map (100 m from the end of this way) as far as the ground is drawn like ours; the rest is in src/beyond.js
    const all = L + 30 + (data.beyond ? 100 + 126 : 102);
    level.push({ id: 'east', L: all, tx, tz, nx, nz, P, left: -12.2, right: 12.2, style: 'steel', quad: [...P(0, -12.2), ...P(all, -12.2), ...P(all, 12.2), ...P(0, 12.2)], piers: 26 });
  }
  for (const id of FOOTWAYS) {
    const w = way(data, id); if (!w || w.pts.length !== 4) continue;
    const [ax, az, bx, bz] = w.pts, L = hyp(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx, h = w.w / 2 + 0.05, P = (s, u) => [ax + tx * s + nx * u, az + tz * s + nz * u];
    // (it goes on by half its width: where two meet at a corner, the corner is floor)
    level.push({ id: `footway-${id}`, foot: true, L, tx, tz, nx, nz, P, left: -h, right: h, style: 'steel', quad: [...P(-h, -h), ...P(L + h, -h), ...P(L + h, h), ...P(-h, h)] });
  }
  return level;
}

/** A generator, for inSteps() (src/baked.js): what it returns is the river. */
export function* createRiver({ data, river, decks, K }) {
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const polys = [];
  for (const p of data.areas.water) polys.push({ ring: p[0], big: p[0].length > 100 && p[0].some((v, i) => i % 2 && v < -300) });
  // past the edge of the map. (river.json's own polygons are the same river with a coarser shore: nothing of them but slivers of up to 4 m
  // lies outside the mapped water, and there one would look in under the land)
  const outer = [...(river?.outer ?? []), ...(polys.length ? [] : (river?.polygons ?? []).map((p) => p.polygon.flatMap(([a, b]) => toWorld(a, b))))];
  const levelOf = (big) => (big ? WATER_LOW : WATER_HIGH);
  const waters = [...polys.map((p) => p.ring), ...outer].map(ringTest);
  const wet = (x, z) => waters.some((t) => t(x, z));
  const boundary = (ax, az, bx, bz) => [[ax, bx, minX], [ax, bx, maxX], [az, bz, minZ], [az, bz, maxZ]].some(([p, q, e]) => Math.abs(p - e) < 1.5 && Math.abs(q - e) < 1.5);

  const level = levelWays(data);
  const covered = (x, z) => level.some((l) => inRing(l.quad, x, z));

  // ---- the opening --------------------------------------------------------------------------------
  const mask = [], open = [];
  const fan = (ring, o) => {
    const v = []; for (let i = 0; i < ring.length; i += 2) v.push(new THREE.Vector2(ring[i], ring[i + 1]));
    for (const f of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of f) { mask.push(v[i].x, o ? 0 : ROAD_Y, v[i].y); open.push(o); }
  };
  for (const p of polys) fan([...p.ring], 1);
  for (const r of outer) fan([...r], 1);
  // Who stands low at the shore sees the plate at ROAD_Y begin a little below where the opening at y 0 does: a black bar. Down to it.
  RIVER_EDGE.forEach(([ax, az, k], i) => {
    if (k !== 'water') return; const [bx, bz] = RIVER_EDGE[(i + 1) % RIVER_EDGE.length], y = ROAD_Y - 0.05;
    mask.push(ax, 0, az, bx, 0, bz, bx, y, bz, ax, 0, az, bx, y, bz, ax, y, az); open.push(1, 1, 1, 1, 1, 1);
  });
  for (const l of level) fan([...l.quad], 0);
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.Float32BufferAttribute(mask, 3)); mg.setAttribute('aOpen', new THREE.Float32BufferAttribute(open, 1));
  yield; // a frame may pass here (src/baked.js inSteps)
  const maskMesh = new THREE.Mesh(mg, new THREE.ShaderMaterial({
    vertexShader: 'attribute float aOpen; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); if (aOpen > 0.5) gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide, fog: false,
    stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ZeroStencilOp,
  }));
  maskMesh.name = 'river-mask'; maskMesh.renderOrder = MASK_ORDER;
  maskMesh.matrixAutoUpdate = false;

  // ---- the water's sheet: distance from the bank in a vertex attribute ------------------------------
  const edges = [];
  for (const p of polys) for (let i = 0, n = p.ring.length; i < n; i += 2) {
    if (i % 32 === 0) yield;
    const ax = p.ring[i], az = p.ring[i + 1], bx = p.ring[(i + 2) % n], bz = p.ring[(i + 3) % n], L = hyp(bx - ax, bz - az);
    if (L < 0.01 || boundary(ax, az, bx, bz)) continue;
    let nx = -(bz - az) / L, nz = (bx - ax) / L; const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (!inRing(p.ring, mx + nx * 0.2, mz + nz * 0.2)) { nx = -nx; nz = -nz; }   // n points to the water
    if (wet(mx - nx * 0.6, mz - nz * 0.6)) continue;                              // two sheets of water meet here
    edges.push({ ax, az, bx, bz, nx, nz, L, p, i: i / 2 });
  }
  const bankDist = (x, z) => { let d = 60; for (const e of edges) { const t = Math.max(0, Math.min(1, ((x - e.ax) * (e.bx - e.ax) + (z - e.az) * (e.bz - e.az)) / (e.L * e.L))); d = Math.min(d, hyp(e.ax + (e.bx - e.ax) * t - x, e.az + (e.bz - e.az) * t - z)); } return d; };
  const CELL = 40; // small cells: the sheet's distance to the bank is interpolated over them
  const sheet = baked('river-sheet', () => { // both of these at build time: src/baked.js
  const wp = [], wd = [];
  const seen = new Set();
  const sheets = [...polys.map((p) => [p.ring, p.big]), ...outer.map((r) => [r, true])].sort((a, b) => b[1] - a[1]);
  const ends = (big) => { let a = 1e9, b = -1e9; for (const [r, k] of sheets) if (k === big) for (let i = 1; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); } return [a, b]; };
  const shore = [ends(false), ends(true)]; // where the whole of each level of water ends: at the edge of the map the river goes on in another ring
  for (const [r, big] of sheets) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++) for (let j = Math.floor(z0 / CELL); j * CELL < z1; j++) {
      const k = `${i},${j}${big ? '' : ',h'}`; if (seen.has(k)) continue;
      const x = i * CELL, z = j * CELL; let hit = false;
      for (let a = 0; a <= 4 && !hit; a++) for (let b = 0; b <= 4 && !hit; b++) hit = wet(x + (a / 4) * CELL, z + (b / 4) * CELL);
      for (let q = 0; q < r.length && !hit; q += 2) hit = r[q] >= x && r[q] <= x + CELL && r[q + 1] >= z && r[q + 1] <= z + CELL;
      if (!hit) continue; seen.add(k);
      const [s0, s1] = shore[big ? 1 : 0], za = Math.max(z, s0 - 1), zb = Math.min(z + CELL, s1 + 1), c = [[x, za], [x, zb], [x + CELL, zb], [x + CELL, za]]; // (cut off at the shore's end: two levels of water nearly meet at the Muddy River's mouth)
      for (const q of [0, 1, 2, 0, 2, 3]) { wp.push(c[q][0], levelOf(big), c[q][1]); wd.push(bankDist(...c[q])); }
    }
  }
  const spots = []; for (const k of seen) { const [i, j] = k.split(',').map(Number); spots.push((i + 0.5) * CELL, (j + 0.5) * CELL); } // the middles of the squares
  return { at: new Float32Array(wp), bank: new Float32Array(wd), spots };
  });
  yield;
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(sheet.at, 3)); wg.setAttribute('aBank', new THREE.BufferAttribute(sheet.bank, 1));
  const water = new THREE.Mesh(wg, waterMaterial());
  water.name = 'river-water'; water.renderOrder = -8.45; water.matrixAutoUpdate = false; water.userData.noShadow = true;

  // ---- banks ---------------------------------------------------------------------------------------
  // type by place (LOOK, ESTIMATE): cut stone along the Boston side's built edges and the Muddy River's
  // bridges, rip-rap under a grass lip along the paths, reeds and earth elsewhere
  const kindAt = (e, x, z) => {
    if (e.p.big && z > -260) return (x > -262 && x < -190) || (x > -20 && x < 330) || x > 900 ? 'wall' : 'riprap';
    if (e.p.big) return 'riprap';
    return level.some((l) => hyp(l.quad[0] - x, l.quad[1] - z) < 60) && z > 60 && z < 290 ? 'wall' : 'earth';
  };
  // The map of the banks: metres from the water's edge, that is from where each kind of bank goes under (PROF below); and from the top of the bank
  const EDGE = { wall: () => 0.53, riprap: (h) => { const p = PROF.riprap(h), [a, b] = [p[p.length - 3], p[p.length - 2]]; return a[0] + (b[0] - a[0]) * ((-h - a[1]) / (b[1] - a[1])); }, earth: () => 1.86 };
  let nearBank, shoreAt;
  /** The height of the ground at the top of the bank, there. */
  const rims = new Map();
  function rim(e, x, z) {
    if (!e.p.big) return 0;
    const k = `${x.toFixed(2)},${z.toFixed(2)}`; let y = rims.get(k);
    if (y === undefined) { y = 0; for (const d of [0.05, 0.2, 0.5, 1]) y = Math.min(y, landY(x - e.nx * d, z - e.nz * d)); rims.set(k, y); }
    return y;
  }
  // The bank's profile, for a top h m over the water: [metres out from the edge, metres under the top, finish, colour] of each strip. The ground
  // stops a little short of the water's edge: the first strip runs under it, or water shows through the lawn.
  const GRASS = 0x86a263;
  const PROF = {
    wall: (h) => [[-0.8, -0.03, FIN.stone, C.stoneCap], [0, 0.0, FIN.stone, C.stoneCap], [0.45, 0.0, FIN.stone, C.stone], [0.6, -h - 0.85]],
    // rip-rap to a good metre over the water, grass above it where the bank is higher
    riprap: (h) => { const g = Math.max(0, h - 1.15), d = 0.5 + 1.35 * g, y = -0.12 - g, e = d + 1.6 * (h + 0.2 + y); return [[-0.8, -0.03, FIN.grass, GRASS], [0, 0.0, FIN.grass, GRASS], g > 0.4 ? [0, 0.0, FIN.grass, 0x7f9c5c] : [0.5, -0.12, FIN.grass, 0x7f9c5c], [d, y, FIN.ballast, 0x8f8b80], [e, -h - 0.2, FIN.ballast, 0x5f5e56], [e + 0.9, -h - 0.85]]; },
    earth: (h) => [[-0.8, -0.03, FIN.grass, 0x7f9c5c], [0, 0.0, FIN.grass, 0x7f9c5c], [0.9, -0.35, FIN.grass, 0x6f7d4c], [2.0, -h - 0.1, FIN.grass, 0x4f4a38], [2.8, -h - 0.85]],
  };
  {
    const { px, w, h, x0, z0 } = baked('river-banks', () => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const e of edges) { x0 = Math.min(x0, e.ax, e.bx); x1 = Math.max(x1, e.ax, e.bx); z0 = Math.min(z0, e.az, e.bz); z1 = Math.max(z1, e.az, e.bz); }
    x0 -= BANK_FAR; z0 -= BANK_FAR; const w = Math.ceil((x1 + BANK_FAR - x0) / BANK_CELL), h = Math.ceil((z1 + BANK_FAR - z0) / BANK_CELL), D = new Float32Array(w * h).fill(BANK_FAR), S = new Float32Array(w * h).fill(BANK_FAR);
    for (const e of edges) {
      const reach = BANK_FAR + 2, mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2, off = EDGE[kindAt(e, mx, mz)](rim(e, mx, mz) - levelOf(e.p.big));
      const c0 = Math.max(0, Math.floor((Math.min(e.ax, e.bx) - reach - x0) / BANK_CELL)), c1 = Math.min(w - 1, Math.ceil((Math.max(e.ax, e.bx) + reach - x0) / BANK_CELL));
      const r0 = Math.max(0, Math.floor((Math.min(e.az, e.bz) - reach - z0) / BANK_CELL)), r1 = Math.min(h - 1, Math.ceil((Math.max(e.az, e.bz) + reach - z0) / BANK_CELL));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const x = x0 + (c + 0.5) * BANK_CELL, z = z0 + (r + 0.5) * BANK_CELL, t = Math.max(0, Math.min(1, ((x - e.ax) * (e.bx - e.ax) + (z - e.az) * (e.bz - e.az)) / (e.L * e.L)));
        const dx = x - e.ax - (e.bx - e.ax) * t, dz = z - e.az - (e.bz - e.az) * t, d = hyp(dx, dz), i = r * w + c;
        if (d < Math.abs(D[i]) - 1e-6 || (D[i] === BANK_FAR && d < reach)) { D[i] = dx * e.nx + dz * e.nz >= 0 ? d : -d; S[i] = D[i] - off; } // below 0 on land
      }
    }
    const px = new Uint8Array(w * h * 2), cut = (v) => Math.round(255 * Math.max(0, Math.min(1, v)));
    for (let i = 0; i < w * h; i++) {
      const x = x0 + (i % w + 0.5) * BANK_CELL, z = z0 + (Math.floor(i / w) + 0.5) * BANK_CELL, dry = D[i] === BANK_FAR && !wet(x, z);
      const past = x < minX + BANK_CELL || x > maxX - BANK_CELL || z < minZ + BANK_CELL || z > maxZ - BANK_CELL; // open water at the edge of the map: the river goes on (src/beyond.js)
      px[i * 2] = dry ? (past ? 255 : 0) : cut((S[i] - BANK_LOW) / (BANK_FAR - BANK_LOW)); px[i * 2 + 1] = dry ? 0 : cut(D[i] / BANK_FAR);
    }
    return { px, w, h, x0, z0 };
    });
    const t = new THREE.DataTexture(px, w, h, THREE.RGFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    bankUniforms.uBankMap.value = t; bankUniforms.uBankBox.value.set(x0, z0, 1 / (w * BANK_CELL), 1 / (h * BANK_CELL));
    /** Metres to the water's edge at (x, z), 0 on land. */
    nearBank = (x, z) => { const c = Math.floor((x - x0) / BANK_CELL), r = Math.floor((z - z0) / BANK_CELL); return c >= 0 && r >= 0 && c < w && r < h ? Math.max(0, (px[(r * w + c) * 2] / 255) * (BANK_FAR - BANK_LOW) + BANK_LOW) : z < -200 && wet(x, z) ? BANK_FAR : 0; };
    /** The same without steps, under 0 on the bank: what a boat goes by (src/rowing.js). */
    shoreAt = (x, z) => {
      const u = (x - x0) / BANK_CELL - 0.5, v = (z - z0) / BANK_CELL - 0.5, c = Math.floor(u), r = Math.floor(v), f = u - c, g = v - r, i = (r * w + c) * 2; if (!(c >= 0 && r >= 0 && c + 1 < w && r + 1 < h)) return z < -200 && wet(x, z) ? BANK_FAR : BANK_LOW;
      return (((px[i] * (1 - f) + px[i + 2] * f) * (1 - g) + (px[i + w * 2] * (1 - f) + px[i + w * 2 + 2] * f) * g) / 255) * (BANK_FAR - BANK_LOW) + BANK_LOW;
    };
  }
  const hash = (a) => { const s = Math.sin(a * 127.1) * 43758.5453; return s - Math.floor(s); };
  const walls = [];
  yield;
  const inner = (e, d, end) => { // the bank's foot at a corner: mitred with the next edge
    const o = edges.find((q) => q.p === e.p && (end ? hyp(q.ax - e.bx, q.az - e.bz) < 0.01 : hyp(q.bx - e.ax, q.bz - e.az) < 0.01));
    let mx = e.nx, mz = e.nz;
    if (o) { mx += o.nx; mz += o.nz; const l = hyp(mx, mz) || 1; mx /= l; mz /= l; const c = Math.max(0.45, mx * e.nx + mz * e.nz); mx /= c; mz /= c; }
    return [(end ? e.bx : e.ax) + mx * d, (end ? e.bz : e.az) + mz * d];
  };
  /** The parts [t0, t1] of a bank's edge that lie in the open: under a bridge at street level its rim would lie across the road. */
  const inOpen = (e) => {
    const n = Math.max(1, Math.round(e.L / 0.4)), out = []; let run = null;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = e.ax + (e.bx - e.ax) * t, z = e.az + (e.bz - e.az) * t;
      if ([-0.8, 0, 0.8].some((d) => covered(x + e.nx * d, z + e.nz * d))) run = null; else if (run) run[1] = (k + 1) / n; else out.push((run = [k / n, (k + 1) / n]));
    }
    return out;
  };
  for (const e of edges) {
    yield;
    const whole = [[0, 1]], free = inOpen(e);
    const lvl = levelOf(e.p.big), low = rim(e, (e.ax + e.bx) / 2, (e.az + e.bz) / 2) < 0, steps = Math.max(1, Math.round(e.L / (low ? 12 : 14))), k0 = kindAt(e, (e.ax + e.bx) / 2, (e.az + e.bz) / 2);
    const along = (t) => [e.ax + (e.bx - e.ax) * t, e.az + (e.bz - e.az) * t], tops = Array.from({ length: steps + 1 }, (_, s) => rim(e, ...along(s / steps))), profs = tops.map((y) => PROF[k0](y - lvl)), prof = profs[0];
    const flip = (e.bx - e.ax) * e.nz - (e.bz - e.az) * e.nx > 0; // is the water on the right of a -> b
    for (let j = 0; j + 1 < prof.length; j++) {
      const [, , fin, col] = prof[j], last = profs[steps];
      if (profs.every((p) => p[j + 1][0] - p[j][0] < 0.01)) continue;
      const A0 = inner(e, prof[j][0], 0), B0 = inner(e, last[j][0], 1), A1 = inner(e, prof[j + 1][0], 0), B1 = inner(e, last[j + 1][0], 1);
      K.tier = j ? 'main' : 'mid'; K.fin = fin; K.col = col; // (the first: a hand's breadth between lawn and bank)
      for (let s = 0; s < steps; s++) for (const [f0, f1] of prof[j][1] > -0.3 ? free : whole) {
        const m = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], t0 = Math.max(f0, s / steps), t1 = Math.min(f1, (s + 1) / steps); if (t1 - t0 < 1e-6) continue;
        const a = m(A0, B0, t0), b = m(A0, B0, t1), c = m(A1, B1, t1), d = m(A1, B1, t0);
        const Y = (t, i) => { const k = t * steps - s, y0 = tops[s] + profs[s][i][1], y1 = tops[s + 1] + profs[s + 1][i][1]; return y0 + (y1 - y0) * k; }, q = [[a[0], Y(t0, j), a[1]], [b[0], Y(t1, j), b[1]], [c[0], Y(t1, j + 1), c[1]], [d[0], Y(t0, j + 1), d[1]]];
        if (flip) K.quad(q[3], q[2], q[1], q[0]); else K.quad(q[0], q[1], q[2], q[3]);
      }
    }
    // stones, near the eye: on the slope and a few in the water
    if (k0 === 'riprap' || k0 === 'earth') for (let s = 0.5, n = 0; s < e.L; s += k0 === 'riprap' ? 0.62 : 2.6, n++) {
      const h = hash(e.ax * 3.1 + n * 7.7 + e.az), g = hash(e.az * 1.7 + n * 3.3), at = along(s / e.L), top = rim(e, (e.ax + e.bx) / 2, (e.az + e.bz) / 2), p = PROF[k0](top - lvl), m = p.length - 3, d = p[m][0] + 0.2 + h * 1.7, x = at[0] + e.nx * d, z = at[1] + e.nz * d, r = 0.16 + g * 0.26, y = top + p[m][1] - 0.08 + ((d - p[m][0]) / (p[m + 1][0] - p[m][0])) * (p[m + 1][1] - p[m][1]);
      K.tier = 'close'; K.fin = FIN.ballast; K.col = [0x98948a, 0x827e74, 0xa39c8c][n % 3];
      K.box([x, y, z], [r, r * 0.62, r * 0.8], [Math.cos(h * 9), Math.sin(h * 9)], 'b');
    }
    // the wall's coping: single stones, a mooring ring in every fourth
    if (k0 === 'wall') for (let s = 0.9, n = 0; s < e.L - 0.8; s += 1.8, n++) {
      const x = e.ax + ((e.bx - e.ax) * s) / e.L, z = e.az + ((e.bz - e.az) * s) / e.L;
      if (covered(x, z)) continue;
      K.tier = 'mid'; K.fin = FIN.stone; K.col = n % 2 ? C.stoneCap : 0xada693;
      const top = rim(e, x, z); K.box([x + e.nx * 0.16, top + 0.02, z + e.nz * 0.16], [0.885, 0.09, 0.34], [(e.bx - e.ax) / e.L, (e.bz - e.az) / e.L], 'b');
      if (n % 4 === 1 && e.p.big) { K.tier = 'close'; K.fin = FIN.steel; K.col = C.iron; ring(x + e.nx * 0.56, top - 0.42, z + e.nz * 0.56, 0.13, (e.bx - e.ax) / e.L, (e.bz - e.az) / e.L); }
    }
    // nobody walks into the water: the bank is a wall for feet, not for the camera
    const footway = level.some((l) => { if (!l.foot) return false; const s = Math.max(0, Math.min(l.L, ((e.ax + e.bx) / 2 - l.P(0, 0)[0]) * l.tx + ((e.az + e.bz) / 2 - l.P(0, 0)[1]) * l.tz)), c = l.P(s, 0); return hyp(c[0] - (e.ax + e.bx) / 2, c[1] - (e.az + e.bz) / 2) < e.L / 2 + 3; });
    const n = Math.max(1, Math.round(e.L / (footway || onBoards((e.ax + e.bx) / 2, (e.az + e.bz) / 2, e.L / 2 + 3) ? 0.5 : 4)));
    for (let k = 0; k < n; k++) {
      const x0 = e.ax + ((e.bx - e.ax) * k) / n, z0 = e.az + ((e.bz - e.az) * k) / n, x1 = e.ax + ((e.bx - e.ax) * (k + 1)) / n, z1 = e.az + ((e.bz - e.az) * (k + 1)) / n, mx = (x0 + x1) / 2 + e.nx * 0.3, mz = (z0 + z1) / 2 + e.nz * 0.3;
      if (!covered(mx, mz) && !onBoards(mx, mz, 0.2)) walls.push({ ax: x0, az: z0, bx: x1, bz: z1, base: -2, top: 0.9, name: 'bank' });
    }
  }
  function ring(x, y, z, r, tx, tz) { let p = null; for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI * 2, q = [x + tx * Math.cos(a) * r, y + Math.sin(a) * r, z + tz * Math.cos(a) * r]; if (p) K.beam(p, q, 0.025, 0.025); p = q; } }

  // ---- the boardwalk under the bridge (LOOK: timber posts, two rails and a cap) ------------------------
  function boards() { return way(data, 'p734'); }
  function onBoards(x, z, pad) {
    const p = boards(); if (!p) return false;
    for (let i = 0; i + 3 < p.pts.length; i += 2) { const ax = p.pts[i], az = p.pts[i + 1], ex = p.pts[i + 2] - ax, ez = p.pts[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); if (hyp(ax + ex * t - x, az + ez * t - z) < p.w / 2 + pad) return true; }
    return false;
  }
  const walk = boards(); yield;
  if (walk) {
    const pts = []; for (let i = 0; i < walk.pts.length; i += 2) pts.push([walk.pts[i], walk.pts[i + 1]]);
    const walkY = (x, z) => { // the level of the boards: the ground's at their middle line
      let bd = Infinity, px = x, pz = z;
      for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], ex = pts[i + 1][0] - ax, ez = pts[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), d = hyp(ax + ex * t - x, az + ez * t - z); if (d < bd) { bd = d; px = ax + ex * t; pz = az + ez * t; } }
      return landY(px, pz);
    };
    K.lift = walkY;
    const h = walk.w / 2, off = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let mx = 0, mz = 0; for (const [q, r] of [[a, p], [p, b]]) { const l = hyp(r[0] - q[0], r[1] - q[1]); if (l > 0) { mx += -(r[1] - q[1]) / l; mz += (r[0] - q[0]) / l; } } const l = hyp(mx, mz) || 1; return [mx / l, mz / l]; });
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], P = (k, u, y) => [pts[k][0] + off[k][0] * u, y, pts[k][1] + off[k][1] * u], L = hyp(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      K.tier = 'main'; K.fin = FIN.wood; K.col = 0x8f8576; K.quad(P(i, -h, 0.012), P(i, h, 0.012), P(i + 1, h, 0.012), P(i + 1, -h, 0.012));
      K.col = 0x6d5f4d; for (const e of [-1, 1]) { const A = P(i, e * h, -0.32), B = P(i + 1, e * h, -0.32), U = P(i + 1, e * h, 0.012), V = P(i, e * h, 0.012); if (e < 0) K.quad(B, A, V, U); else K.quad(A, B, U, V); }
      K.quad(P(i, h, -0.3), P(i, -h, -0.3), P(i + 1, -h, -0.3), P(i + 1, h, -0.3));
      // joints between the planks
      K.tier = 'close'; K.fin = FIN.plain; K.col = 0x3d352b;
      for (let s = 0.15; s < L; s += 0.15) { const f = s / L, g = f + 0.012 / L, M = (u, q) => { const A = P(i, u, 0.016), B = P(i + 1, u, 0.016); return [A[0] + (B[0] - A[0]) * q, 0.016, A[2] + (B[2] - A[2]) * q]; }; K.quad(M(-h, f), M(h, f), M(h, g), M(-h, g)); }
      const n = Math.max(1, Math.round(L / 2.4));
      for (const e of [-1, 1]) {
        const at = (q, y, u = e * (h - 0.1)) => { const A = P(i, u, y), B = P(i + 1, u, y); return [A[0] + (B[0] - A[0]) * q, y, A[2] + (B[2] - A[2]) * q]; };
        K.tier = 'mid'; K.fin = FIN.wood; K.col = C.timber;
        for (let k = 0; k < n; k++) { const c = at(k / n, 0); K.box([c[0], 0.74, c[2]], [0.09, 0.74, 0.09], t, 'b'); K.box([c[0], -1.1, c[2]], [0.13, 0.95, 0.13], t, 'tb'); }
        for (const y of [0.28, 0.66, 1.04]) K.beam(at(0, y), at(1, y), 0.045, 0.16);
        K.beam(at(0, 1.45), at(1, 1.45), 0.2, 0.05);
        const A = at(0, 0), B = at(1, 0), D = decks.over((A[0] + B[0]) / 2, (A[2] + B[2]) / 2);
        if (D > 2) walls.push({ ax: A[0], az: A[2], bx: B[0], bz: B[2], base: -1, top: 1.45, name: 'boardwalk' });
      }
    }
    K.lift = null;
  }

  // ---- parapets, faces and piers of the bridges at street level --------------------------------------------
  for (const [k, l] of level.filter((v) => v.foot).entries()) { // the slab of a footway
    const q = l.quad, y = 0.012 + k * 0.001; K.tier = 'main'; K.fin = FIN.concrete; K.col = C.concrete;
    K.quad([q[0], y, q[1]], [q[6], y, q[7]], [q[4], y, q[5]], [q[2], y, q[3]]);
  }
  for (const l of level) for (const side of [-1, 1]) {
    // (a footway: to the hand's breadth, so that the railings of two that meet end at the corner)
    const u = side < 0 ? l.left : l.right, step = l.foot ? 0.15 : 1.5, e = l.foot ? l.right : 0, n = Math.floor((l.L + 2 * e) / step), slack = l.foot ? 0 : 0.8, ax = [l.tx, l.tz];
    let run = null;
    const flush = (k) => {
      if (run === null) return;
      const s0 = Math.max(-e, run * step - e - slack), s1 = Math.min(l.L + e, k * step - e + slack), c = l.P((s0 + s1) / 2, u - side * 0.17), half = (s1 - s0) / 2; run = null;
      if (half < (l.foot ? 0.2 : 1)) return;
      K.tier = 'main';
      const deckFace = l.P((s0 + s1) / 2, u); K.fin = l.style === 'stone' ? FIN.stone : FIN.concrete; K.col = l.style === 'stone' ? C.stone : C.concrete;
      K.box([deckFace[0], -0.42, deckFace[1]], [half, 0.42, 0.06], ax, 't');
      if (l.style === 'stone') { K.box([c[0], 0.44, c[1]], [half, 0.46, 0.17], ax, 'b'); K.col = C.stoneCap; K.box([c[0], 0.97, c[1]], [half + 0.05, 0.075, 0.23], ax); K.tier = 'mid'; for (const s of [s0 + 0.2, (s0 + s1) / 2, s1 - 0.2]) { const q = l.P(s, u - side * 0.17); K.box([q[0], 0.6, q[1]], [0.28, 0.6, 0.27], ax, 'b'); } }
      else if (l.style === 'barrier') { K.box([c[0], 0.42, c[1]], [half, 0.42, 0.14], ax, 'b'); }
      else {
        K.tier = 'mid'; K.fin = FIN.steel; K.col = C.rail; const p0 = l.P(s0, u - side * 0.17), p1 = l.P(s1, u - side * 0.17), v = (p, y) => [p[0], y, p[1]];
        for (const y of [0.14, 1.0, 1.12]) K.beam(v(p0, y), v(p1, y), 0.06, 0.06);
        for (let s = s0; s <= s1; s += 2.6) { const q = l.P(s, u - side * 0.17); K.box([q[0], 0.57, q[1]], [0.05, 0.57, 0.05], ax, 'b'); }
        K.fin = FIN.bars; K.sheet(v(p0, 0.14), v(p1, 0.14), v(p1, 1.0), v(p0, 1.0));
      }
      const a = l.P(s0, u - side * 0.17), b = l.P(s1, u - side * 0.17); walls.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], base: -1, top: 1.1, name: l.id });
    };
    for (let k = 0; k <= n; k++) { const [x, z] = l.P(k * step - e, l.foot ? u + side * 0.08 : u), over = wet(x, z) && !level.some((m) => m !== l && inRing(m.quad, x, z)); if (over && run === null) run = k; else if (!over) flush(k); }
    flush(n);
    if (l.piers && side < 0) for (let s = 45; s < l.L; s += l.piers) { const [x, z] = l.P(s, 0); if (!wet(x, z)) continue; K.tier = 'main'; K.fin = FIN.stone; K.col = C.stone; K.box([x, (WATER_Y - 1.4) / 2, z], [1.5, -0.5 - (WATER_Y - 1.4) / 2, 10.5], ax, 'b'); }
  }

  floats();
  // ---- docks and boats (where: src/rowing.js, for the player rows between them) ----------------------------------------------------------
  function floats() {
    // a float along the bank in front of the boathouse, reached by a short ramp (position MAP: the
    // paved apron at the boathouse; sizes ESTIMATE), two small public landings along the river path (ESTIMATE)
    DOCKS.forEach((d, i) => dock(...d, LANDINGS[i].gate));
    for (const [x, z, a, k] of TIED) boat(K, x, z, a, k, 'mid');
    // moorings out on the basin
    for (const [x, z, a] of MOORED) { boat(K, x, z, a, 'sail', 'main'); K.tier = 'mid'; K.fin = FIN.plain; K.col = 0xd8dad8; K.lathe(x + Math.cos(a) * 5.2, WATER_Y - 0.1, z + Math.sin(a) * 5.2, [[0.26, 0], [0.3, 0.2], [0, 0.42]], 8); }
    for (const s of COURSE.marks) for (const [x, z] of buoysAt(s)) buoy(K, x, z, s === 0 || s === COURSE.long);
    for (const { board: [x, z, [c, s]] } of LANDINGS) { board(K, x, z, [c, s]); const g = landY(x, z); walls.push({ ax: x - c * 0.6, az: z - s * 0.6, bx: x + c * 0.6, bz: z + s * 0.6, base: g - 0.5, top: g + 2.1, name: 'board' }); }
  }
  function dock(x, z, len, wid, ang, from) {
    const ax = [Math.cos(ang), Math.sin(ang)], n = [-ax[1], ax[0]], y = WATER_Y + 0.42;
    K.tier = 'main'; K.fin = FIN.wood; K.col = 0x9a8d78; K.box([x, y - 0.16, z], [len / 2, 0.16, wid / 2], ax, 'b');
    K.tier = 'close'; K.fin = FIN.plain; K.col = 0x4b4236; for (let s = -len / 2 + 0.14; s < len / 2; s += 0.16) K.box([x + ax[0] * s, y + 0.001, z + ax[1] * s], [0.006, 0.003, wid / 2], ax, 'bfklr');
    K.tier = 'mid'; K.fin = FIN.wood; K.col = 0x6b5e4c;
    for (let s = -len / 2 + 0.6; s <= len / 2; s += 5.4) K.tube([x + ax[0] * s + n[0] * (wid / 2 + 0.16), y - 1.4, z + ax[1] * s + n[1] * (wid / 2 + 0.16)], [x + ax[0] * s + n[0] * (wid / 2 + 0.16), y + 1.2, z + ax[1] * s + n[1] * (wid / 2 + 0.16)], 0.14, 7);
    K.fin = FIN.steel; K.col = C.grey; for (let s = -len / 2 + 1.8; s < len / 2; s += 3.6) K.box([x + ax[0] * s - n[0] * (wid / 2 - 0.18), y + 0.06, z + ax[1] * s - n[1] * (wid / 2 - 0.18)], [0.17, 0.035, 0.03], ax, 'b');
    // the ramp from the bank, closed by a gate
    const to = [x + n[0] * (wid / 2 - 0.4) + ax[0] * ((from[0] - x) * ax[0] + (from[1] - z) * ax[1]), z + n[1] * (wid / 2 - 0.4) + ax[1] * ((from[0] - x) * ax[0] + (from[1] - z) * ax[1])], g = landY(from[0], from[1]), a = [from[0], g + 0.03, from[1]], b = [to[0], y + 0.03, to[1]];
    K.tier = 'main'; K.fin = FIN.steel; K.col = 0x868b8b; K.beam(a, b, 1.3, 0.1, true);
    const l = hyp(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / l * 0.6, sz = ((b[0] - a[0]) / l) * 0.6;
    K.tier = 'mid'; for (const e of [-1, 1]) { const p = [a[0] + sx * e, a[1], a[2] + sz * e], q = [b[0] + sx * e, b[1], b[2] + sz * e], up = (v, h) => [v[0], v[1] + h, v[2]]; K.beam(up(p, 1), up(q, 1), 0.05, 0.05); K.beam(up(p, 0.55), up(q, 0.55), 0.04, 0.04); K.beam(p, up(p, 1), 0.05, 0.05); K.beam(q, up(q, 1), 0.05, 0.05); }
    const g0 = [a[0] - sx, g + 0.05, a[2] - sz], g1 = [a[0] + sx, g + 0.05, a[2] + sz]; K.fin = FIN.bars; K.col = C.iron; K.sheet(g0, g1, [g1[0], g + 1.2, g1[2]], [g0[0], g + 1.2, g0[2]]); K.fin = FIN.steel; K.beam([g0[0], g + 1.2, g0[2]], [g1[0], g + 1.2, g1[2]], 0.05, 0.05);
  }

  // where there is water to be seen: middles of the sheet's cells, for switching mask and sheet off
  const { spots } = sheet;
  return { maskMesh, water, walls, levelAt: (z) => levelOf(z < WATER_PART), edges, level, wet, covered, spots, nearBank, shoreAt, kindAt, reach: CELL * 0.6 };
}

/** The rowing boat that passes now and then: one mesh, bow to +x, its waterline at y = 0. */
export function rowingBoat(K) {
  boat(K, 0, 0, 0, 'shell', 'main');
  const y = WATER_Y; K.fin = FIN.plain; K.tier = 'main';
  for (const u of [-1.7, -0.3, 1.1]) { // three rowers, facing the stern
    K.col = 0x3a4250; K.box([u + 0.35, y + 0.3, 0], [0.42, 0.07, 0.14], [1, 0], 'b'); K.col = [0xc9cdd0, 0xb5483c, 0xd8d3c4][Math.round(u + 1.7) % 3]; K.beam([u - 0.02, y + 0.3, 0], [u + 0.14, y + 0.86, 0], 0.36, 0.22, true);
    K.col = 0xc49a7c; K.box([u + 0.15, y + 1.0, 0], [0.09, 0.12, 0.08], [1, 0]); K.col = 0x3b2c22; K.box([u + 0.17, y + 1.1, 0], [0.1, 0.05, 0.09], [1, 0], 'b');
    const s = Math.round(u + 1.7) % 2 ? 1 : -1; K.col = 0xc49a7c; K.beam([u + 0.1, y + 0.76, 0.14 * s], [u - 0.38, y + 0.58, 0.2 * s], 0.08, 0.08);
    K.col = 0xe8e6dc; K.beam([u - 0.4, y + 0.56, -0.05 * s], [u - 0.75, y + 0.02, 2.7 * s], 0.035, 0.035); K.col = 0x3f5f78; K.box([u - 0.78, y - 0.01, 2.85 * s], [0.1, 0.015, 0.3], [1, 0]);
  }
}

/** A small boat floating at (x, z), bow along `a` (radians from +x toward +z). */
export function boat(K, x, z, a, kind, tier) {
  const L = { dinghy: 4.2, launch: 6.2, sail: 6.8, shell: 9.6 }[kind], W = { dinghy: 1.5, launch: 2.1, sail: 2.2, shell: 0.62 }[kind], H = { dinghy: 0.42, launch: 0.75, sail: 0.7, shell: 0.2 }[kind], c = Math.cos(a), s = Math.sin(a), y0 = WATER_Y;
  const P = (u, y, v) => [x + c * u - s * v, y0 + y, z + s * u + c * v];
  const S = [-0.5, -0.25, 0.05, 0.3, 0.44, 0.5], w = [0.78, 0.98, 1, 0.74, 0.32, 0.02];
  K.tier = tier; K.fin = FIN.plain; K.col = { dinghy: 0xe6e4dc, launch: 0xdfe3e4, sail: 0xf0efe9, shell: 0xe9e2c8 }[kind];
  for (let i = 0; i + 1 < S.length; i++) for (const e of [-1, 1]) {
    const q = [P(S[i] * L, H * (1 + 0.25 * Math.max(0, S[i])), e * w[i] * W / 2), P(S[i + 1] * L, H * (1 + 0.25 * Math.max(0, S[i + 1])), e * w[i + 1] * W / 2), P(S[i + 1] * L, -0.15, e * w[i + 1] * W * 0.36), P(S[i] * L, -0.15, e * w[i] * W * 0.36)];
    K.sheet(...q); // seen from inside too
  }
  K.sheet(P(-L / 2, -0.15, w[0] * W * 0.36), P(-L / 2, H, w[0] * W / 2), P(-L / 2, H, -w[0] * W / 2), P(-L / 2, -0.15, -w[0] * W * 0.36));
  K.col = { dinghy: 0xb9b2a0, launch: 0xc9ccca, sail: 0xd9d6cc, shell: 0x9a8b66 }[kind]; // the deck, or the floor of an open boat
  const dy = kind === 'dinghy' ? H * 0.45 : H * 0.94;
  if (kind === 'launch') return launch(K, P, [c, s], { L, W, H, S, w });
  for (let i = 0; i + 1 < S.length; i++) K.quad(P(S[i] * L, dy, w[i] * W * 0.46), P(S[i + 1] * L, dy, w[i + 1] * W * 0.46), P(S[i + 1] * L, dy, -w[i + 1] * W * 0.46), P(S[i] * L, dy, -w[i] * W * 0.46));
  if (kind === 'dinghy') { K.fin = FIN.wood; K.col = 0x927a56; for (const u of [-1.1, 0.3]) K.box(P(u, 0.33, 0), [0.14, 0.02, 0.66], [c, s]); K.fin = FIN.steel; K.col = 0xb8bcbc; K.beam(P(0.95, 0.2, 0), P(0.95, 4.9, 0), 0.05, 0.05); }
  if (kind === 'sail') { K.col = 0xe4e2da; K.box(P(0.7, H + 0.16, 0), [1.0, 0.17, 0.55], [c, s], 'b'); K.fin = FIN.steel; K.col = 0xc4c8c8; K.beam(P(0.6, H, 0), P(0.6, 9, 0), 0.09, 0.09); K.beam(P(0.6, 1.7, 0), P(-2.6, 1.6, 0), 0.08, 0.08); K.fin = FIN.plain; K.col = 0x4c5f73; K.beam(P(0.45, 1.82, 0), P(-2.5, 1.72, 0), 0.2, 0.22); K.col = 0xa9adad; K.beam(P(0.6, 8.9, 0), P(3.35, H + 0.1, 0), 0.025, 0.025); K.beam(P(0.6, 8.9, 0), P(-3.3, H + 0.1, 0), 0.025, 0.025); }
}

/** An open motor boat: a floor to stand on between the sides, a deck over the bow, the wheel behind a screen, a bench, the motor. */
function launch(K, P, ax, { L, W, H, S, w }) {
  const floor = H * 0.34, deck = H * 0.98, bow = 3, far = K.tier; // S[bow]: where the deck over the bow begins
  const half = (u) => { let i = 0; while (i + 2 < S.length && S[i + 1] * L < u) i++; return (w[i] + (w[i + 1] - w[i]) * (u / L - S[i]) / (S[i + 1] - S[i])) * W / 2; };
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i] * L, b = S[i + 1] * L, A = w[i] * W / 2, B = w[i + 1] * W / 2, top = (u) => H * (1 + 0.25 * Math.max(0, u)) + 0.005;
    K.fin = FIN.plain; K.col = 0xc9ccca;
    if (i >= bow) K.quad(P(a, deck, A * 0.97), P(b, deck, B * 0.97), P(b, deck, -B * 0.97), P(a, deck, -A * 0.97));
    else {
      K.col = 0xaab0b0; K.quad(P(a, floor, A * 0.84), P(b, floor, B * 0.84), P(b, floor, -B * 0.84), P(a, floor, -A * 0.84));
      K.col = 0xd5d8d6; for (const e of [-1, 1]) { // the sides from within, and the rail on top of them
        const q = [P(a, floor, e * A * 0.84), P(b, floor, e * B * 0.84), P(b, top(S[i + 1]), e * (B - 0.1)), P(a, top(S[i]), e * (A - 0.1))], t = [P(a, top(S[i]), e * (A - 0.1)), P(b, top(S[i + 1]), e * (B - 0.1)), P(b, top(S[i + 1]), e * B), P(a, top(S[i]), e * A)];
        if (e > 0) { K.quad(q[3], q[2], q[1], q[0]); K.quad(t[3], t[2], t[1], t[0]); } else { K.quad(...q); K.quad(...t); }
      }
    }
    K.tier = 'close'; K.col = 0x2b3a4a; for (const e of [-1, 1]) K.beam(P(a, H * (0.8 + 0.2 * Math.max(0, S[i])), e * (A * 0.965 + 0.012)), P(b, H * (0.8 + 0.2 * Math.max(0, S[i + 1])), e * (B * 0.965 + 0.012)), 0.03, 0.05); // the rubbing strake
    K.tier = far;
  }
  const u0 = S[bow] * L; K.col = 0xc9ccca; K.quad(P(u0, floor, -half(u0) * 0.84), P(u0, floor, half(u0) * 0.84), P(u0, deck, half(u0) * 0.97), P(u0, deck, -half(u0) * 0.97)); // the bulkhead under the deck
  // the wheel's stand with its screen, and the bench
  K.col = 0xdfe3e4; K.box(P(0.55, floor + 0.38, 0), [0.24, 0.38, 0.34], ax, 'b'); K.col = 0x3c4449; K.box(P(0.44, floor + 0.79, 0), [0.17, 0.035, 0.3], ax, 'b');
  K.col = 0x7f98a4; K.sheet(P(0.62, floor + 0.8, 0.33), P(0.62, floor + 0.8, -0.33), P(0.5, floor + 1.16, -0.3), P(0.5, floor + 1.16, 0.3));
  K.col = 0xdfe3e4; K.box(P(-0.75, floor + 0.17, 0), [0.24, 0.17, 0.5], ax, 'b'); K.col = 0x3f5668; K.box(P(-0.75, floor + 0.39, 0), [0.25, 0.05, 0.52], ax, 'b'); K.box(P(-0.98, floor + 0.62, 0), [0.04, 0.17, 0.5], ax);
  // the motor on the stern: hood, leg, bracket
  const m = -L / 2 - 0.2; K.col = 0x2b3034; K.box(P(m, H + 0.28, 0), [0.21, 0.17, 0.15], ax); K.col = 0x3d444a; K.box(P(m - 0.02, H + 0.47, 0), [0.16, 0.03, 0.115], ax, 'b'); K.col = 0x23282b; K.box(P(m - 0.03, H * 0.35, 0), [0.075, H * 0.75, 0.05], ax, 'tb'); K.box(P(m + 0.13, H * 0.86, 0), [0.1, 0.13, 0.12], ax);
  K.tier = 'close';
  K.col = 0xb9bec0; K.box(P(m, H + 0.27, 0), [0.213, 0.022, 0.153], ax, 'tb'); // the stripe round the hood
  K.col = 0x1f2326; const rim = Array.from({ length: 11 }, (_, i) => { const t = i * Math.PI / 5; return P(0.29 + 0.05 * Math.cos(t), floor + 0.74 + 0.15 * Math.cos(t), 0.16 * Math.sin(t)); }); for (let i = 0; i < 10; i++) K.beam(rim[i], rim[i + 1], 0.022, 0.022); K.beam(P(0.29, floor + 0.74, 0), P(0.42, floor + 0.7, 0), 0.03, 0.03);
  // rail round the bow, cleats
  K.fin = FIN.steel; K.col = 0xc9cdce; const at = [0.31, 0.38, 0.44, 0.485].map((u) => u * L), post = (u, e, y) => P(u, y, e * Math.max(0.02, half(u) - 0.09));
  for (const e of [-1, 1]) at.forEach((u, i) => { if (i < 3) K.beam(post(u, e, deck), post(u, e, deck + 0.3), 0.022, 0.022); if (i) K.beam(post(at[i - 1], e, deck + 0.3), post(u, e, deck + 0.3), 0.024, 0.024); });
  K.beam(post(at[3], -1, deck + 0.3), post(at[3], 1, deck + 0.3), 0.024, 0.024);
  for (const [u, e] of [[u0 + 0.3, 0], [-L / 2 + 0.25, -1], [-L / 2 + 0.25, 1]]) K.box(P(u, (e ? H : deck) + 0.035, e * (half(u) - 0.05)), [0.09, 0.014, 0.014], ax);
  // on the landing's side: fenders on their cords, two lines to it
  K.fin = FIN.plain; for (const u of [-1.7, 0.9]) { const v = half(u) + 0.07; K.col = 0xe9e7df; K.tube(P(u, H * 0.25, v), P(u, H * 0.8, v), 0.07, 8); K.col = 0x4a4f55; K.beam(P(u, H * 0.8, v), P(u, H + 0.02, v - 0.1), 0.012, 0.012); }
  K.col = 0xd9d2bd; for (const [u, e] of [[u0 + 0.3, 0.5], [-L / 2 + 0.25, -0.5]]) K.beam(P(u, H + 0.04, u > 0 ? 0 : half(u) - 0.05), P(u + e, 0.48, W / 2 + 0.75), 0.02, 0.02);
}

// ---- the water's look ------------------------------------------------------------------------------------------
/** Share the sky dome's uniforms (as src/building-glass.js does), before the first frame. */
export function bindWaterSky(U) { Object.assign(SKY, U); }

export const LIGHTS = 16; // lamps nearest to the eye whose light runs down the water at night

// LOOK_LEVEL: 0 low has the plain river: three sets of ripples under a clear sky, the dark line of the far bank, lamps. From medium up
// (`rich`): smooth and ruffled patches that the wind moves, clouds and the far side in the mirror (skyline.js), the bed near the bank with its fish
// (water-life.js), the wet line of the shore. High and ultra: the last frame in the mirror too (src/look-mirror.js).
export function waterMaterial() {
  const v3 = () => ({ value: new THREE.Vector3() }), col = (h) => ({ value: new THREE.Color(h) });
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]);
  Object.assign(uniforms, {
    uT: { value: 0 }, uNight: { value: 0 }, uLamps: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4()) },
    zenith: SKY.zenith ?? col(0x6fa8dc), horizon: SKY.horizon ?? col(0xdcebf5), glowColor: SKY.glowColor ?? col(0xff8a3c), sunColor: SKY.sunColor ?? col(0xfff3dc),
    sunDir: SKY.sunDir ?? v3(), twilight: SKY.twilight ?? { value: 0 }, sunVis: SKY.sunVis ?? { value: 1 }, moonDir: SKY.moonDir ?? v3(), moonVis: SKY.moonVis ?? { value: 0 },
    drift: SKY.drift ?? { value: new THREE.Vector2() },
  });
  Object.assign(uniforms, lookUniforms, skyUniforms, cloudUniforms, mirrorUniforms, bankUniforms, farUniforms, lifeUniforms);
  return new THREE.ShaderMaterial({
    uniforms, fog: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
attribute float aBank; varying float vBank; varying vec3 vW;
#include <fog_pars_vertex>
void main() { vBank = aBank; vW = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `
uniform float uT, uNight, twilight, sunVis, moonVis; uniform vec4 uLamps[${LIGHTS}];
uniform vec3 zenith, horizon, glowColor, sunColor, sunDir, moonDir; uniform vec2 drift;
varying float vBank; varying vec3 vW;
uniform sampler2D lookMarks, lookGrain; uniform vec4 lookState;
#include <fog_pars_fragment>
${MIRROR_GLSL}
${CAUSTIC_GLSL}
${FAR_GLSL}
${LIFE_GLSL}
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// value noise with its slope: x value, yz gradient
vec3 nd(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = h2(i), b = h2(i + vec2(1, 0)), c = h2(i + vec2(0, 1)), d = h2(i + vec2(1, 1));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
/** 0 a smooth patch, 1 a gust: patches of a few tens of metres that the wind (from the west) moves down the river, drawn out along it. */
float windAt(vec2 p) {
  vec2 w = mat2(0.96, -0.28, 0.28, 0.96) * p;
  float a = nd(w * vec2(0.0062, 0.0145) + vec2(-uT * 0.010, 3.1)).x, b = nd(w * vec2(0.021, 0.058) + vec2(-uT * 0.042, uT * 0.005)).x;
  return smoothstep(0.30, 0.72, a * 0.6 + b * 0.4);
}
${CLOUD_GLSL}
/** The clouds of src/sky.js in the mirror. */
vec3 cloudsOver(vec3 sky, vec3 r, float lod) {
  if (r.y < 0.02) return sky;
  vec2 q = r.xz / (r.y + 0.09) + drift; float low = smoothstep(0.02, 0.14, r.y), day = sunVis * (1.0 - 0.75 * twilight);
  float ice = textureLod(lookMarks, q * vec2(0.07, 0.045), lod).a * textureLod(lookMarks, q.yx * 0.021 + 0.6, lod).b * 2.0;
  sky = mix(sky, mix(horizon * 1.05, vec3(1.0), 0.45 * day), smoothstep(0.46, 0.9, ice) * 0.3 * low);
  return cloudsLit(sky, cloudAt(r, min(lod, 4.0)), r, horizon, zenith, sunColor, glowColor, sunDir, twilight, sunVis);
}
/** Rounded stones on the bed, p in cells: xy the way their top leans, z how high (0: the gap), w a number of each stone's own. */
vec4 pebbles(vec2 p) {
  vec2 c = floor(p), f = p - c; vec4 best = vec4(0.0);
  for (int i = 0; i < 9; i++) {
    vec2 o = vec2(float(i % 3), float(i / 3)) - 1.0; float h = h2(c + o + 0.7), k = fract(h * 57.3), a = h * 19.0, C = cos(a), S = sin(a);
    vec2 r = f - o - 0.5 - 0.5 * (vec2(h, k) - 0.5), e = vec2(C * r.x + S * r.y, (C * r.y - S * r.x) * (1.0 + 0.6 * fract(h * 91.7))) / (0.36 + 0.28 * fract(h * 23.1));
    float d = 1.0 - dot(e, e); if (d > best.z) best = vec4(vec2(C * e.x - S * e.y, S * e.x + C * e.y), d, k);
  }
  best.z = sqrt(best.z); return best;
}
void main() {
  vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
  const bool rich = LOOK_LEVEL > 0; float px = max(length(fwidth(vW.xz)), 1e-4), shore = rich ? shoreAt(vW.xz) : 0.0;
  // three sets of ripples, each let go where it gets finer than the pixels (else it sparkles)
  vec2 p = vW.xz, g = vec2(0.0); float rough = 0.0;
  mat2 r1 = mat2(0.80, 0.60, -0.60, 0.80), r2 = mat2(0.28, 0.96, -0.96, 0.28);
  float gust = rich ? windAt(p) : smoothstep(0.25, 0.75, nd(p * 0.021 + uT * 0.03).x), amp = mix(rich ? 0.16 : 0.35, 1.15, gust) * smoothstep(0.0, 7.0, (rich ? shore + 2.0 : vBank) + 1.5);
  float f1 = clamp(1.4 - px * 0.55, 0.0, 1.0), f2 = clamp(1.4 - px * 2.0, 0.0, 1.0), f3 = clamp(1.4 - px * 7.0, 0.0, 1.0);
  g += nd(r1 * p * vec2(0.42, 0.19) + vec2(uT * 0.22, uT * 0.07)).yz * vec2(0.42, 0.19) * r1 * 0.24 * f1 * (rich ? 0.45 + 0.55 / max(amp, 0.5) : 1.0);
  g += nd(r2 * p * vec2(1.7, 0.85) - vec2(uT * 0.5, uT * 0.16)).yz * vec2(1.7, 0.85) * r2 * 0.060 * f2;
  g += nd(p * 5.6 + vec2(-uT * 0.9, uT * 0.7)).yz * 0.052 * f3;
  g *= amp; rough = amp * (0.055 * (1.0 - f1) + 0.06 * (1.0 - f2) + 0.09 * (1.0 - f3));
  if (rich) {
    if (px < 0.15) g += ringsAt(p, uT) * smoothstep(0.15, 0.08, px);
    vec3 wake = wakeAt(p); g = g * (1.0 - wake.z) + wake.xy * smoothstep(0.6, 0.2, px); rough *= 1.0 - 0.8 * wake.z;
  }
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), R = reflect(-V, N); R.y = abs(R.y);
  if (rich) R = normalize(R + vec3(0.0, rough * 0.45, 0.0)); // seen flat, a wave shows more of the side that leans to the eye: it mirrors higher sky
  float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0); fres = mix(fres, min(fres, 0.72), clamp(rough * 5.0, 0.0, 1.0));
  // the sky it mirrors, and under it the dark line of the far bank
  vec3 sky = mix(horizon, zenith, pow(R.y, 0.55));
  float az = dot(normalize(sunDir.xz + 1e-5), normalize(R.xz + 1e-5)) * 0.5 + 0.5;
  sky = mix(sky, glowColor, clamp(twilight * pow(az, 4.0) * exp(-R.y * 8.0) * 0.9, 0.0, 0.9));
  float hidden = 0.0; // how much of the sky something stands before
  if (rich) {
    sky = cloudsOver(sky, R, 0.5 + rough * 14.0);
    if (uFarOn > 0.5) {
      vec4 wall; vec3 glow; float gone; farSide(vW, R, rough, wall, glow, gone);
      vec3 lit = horizon * 0.52 + sunColor * (0.42 * sunVis * smoothstep(-0.02, 0.35, sunDir.y));
      float air = exp(-max(gone - 200.0, 0.0) * 0.0006); hidden = wall.a;
      sky = sky * (1.0 - wall.a) + mix(horizon * wall.a, wall.rgb * lit, air) + glow * (uNight * air);
    }
  }
  if (uFarOn < 0.5 || !rich) {
    float e = 0.035 + 0.05 * nd(R.xz / max(0.05, abs(R.x) + abs(R.z)) * 21.0).x;
    vec3 bank = mix(vec3(0.050, 0.075, 0.045) * (0.35 + 0.9 * dot(horizon, vec3(0.33))), horizon, 0.12);
    sky = mix(bank, sky, smoothstep(e - 0.03 - rough, e + 0.05 + rough, R.y));
  }
  float day = clamp(dot(horizon, vec3(0.4)), 0.0, 1.0);
  vec3 deep = (rich ? mix(vec3(0.020, 0.032, 0.024), vec3(0.052, 0.054, 0.026), exp(-max(shore, 0.0) * 0.30)) : mix(vec3(0.022, 0.034, 0.032), vec3(0.050, 0.055, 0.032), exp(-max(vBank, 0.0) * 0.35))) * (0.06 + 1.7 * day);
  // the shallows: a ray bent at the surface goes on to the bed of stones; the net of light the ripples throw lies on them
  float clear = rich ? (1.0 - smoothstep(2.6, 7.0, shore)) * (1.0 - smoothstep(0.03, 0.12, px)) * step(-0.4, shore) : 0.0, froth = 0.0;
  if (clear > 0.01) {
    vec3 T = refract(-V, N, 0.75); vec2 bent = T.xz / max(-T.y, 0.25);
    float D = clamp(0.05 + 0.42 * shore, 0.05, 2.4); vec2 q = p + bent * D;
    D = clamp(0.05 + 0.42 * shoreAt(q), 0.05, 2.4); q = p + bent * D;
    vec2 qs = q + 0.05 * (texture2D(lookMarks, q * 0.21).ba - 0.5); vec4 G = texture2D(lookGrain, q * 0.6);
    float tone = texture2D(lookMarks, q * 0.36 + 0.3).b, big = texture2D(lookMarks, q * 0.031).b, sunny = sunVis * smoothstep(0.02, 0.3, sunDir.y);
    // stones a foot long here and there, gravel between them, silt in the gaps; rounded: lighter on the side of the sun
    vec4 P = pebbles(qs * 2.3), P2 = pebbles(qs * 6.1 + 7.0); P *= step(P.w, 0.62); P2 *= smoothstep(0.06, 0.03, px);
    float over = smoothstep(0.0, 0.35, P.z), under = smoothstep(0.0, 0.5, P2.z) * (1.0 - 0.75 * smoothstep(0.47, 0.6, big)); vec2 toSun = sunDir.xz / max(length(sunDir.xz), 0.01) * 0.45 * sunny;
    vec3 bed = vec3(0.088, 0.073, 0.043) * (0.8 + 0.6 * (tone - 0.5)), gravel = mix(vec3(0.090, 0.074, 0.048), vec3(0.180, 0.160, 0.122), P2.w), rock = mix(vec3(0.098, 0.092, 0.074), vec3(0.200, 0.182, 0.140), fract(P.w * 7.3));
    bed = mix(bed, gravel * (0.62 + 0.38 * P2.z) * (1.0 + dot(P2.xy, toSun)), under); bed = mix(bed * (1.0 - 0.35 * smoothstep(0.0, 0.2, P.z)), rock * (0.55 + 0.45 * P.z) * (1.0 + dot(P.xy, toSun)), over);
    bed *= 0.75 + 0.5 * G.g;
    bed = mix(bed, vec3(0.040, 0.056, 0.018) * (0.6 + 0.8 * G.a), smoothstep(0.50, 0.62, big) * 0.75); // weed
    float light = 0.62;
    if (sunny > 0.0) light += sunny * exp(-0.4 * D) * (0.85 * causticBed(lookMarks, q * 0.62, uT) + 0.45 * causticBed(lookMarks, q.yx * vec2(-0.31, 0.31) + 4.0, uT * 0.8)); // a fine net, and a wide one that crosses it
    light *= 0.10 + 0.95 * day;
    if (px < 0.035) for (int k = 0; k < ${SHOALS}; k++) { // fish: their shadows on the bed, then they themselves half way down; dark back, silver flank
      bed *= 1.0 - 0.5 * sunny * fishAt(k, q - sunDir.xz / max(sunDir.y, 0.3) * 0.2, px + 0.02).x;
      vec2 f = fishAt(k, p + bent * D * 0.55, px); bed = mix(bed, mix(vec3(0.014, 0.017, 0.010), vec3(0.33, 0.31, 0.22), smoothstep(0.55, 1.0, f.y) * 0.8), f.x * 0.96);
    }
    float way_ = D * sqrt(1.0 + dot(bent, bent));
    vec3 through = exp(-way_ * vec3(0.66, 0.60, 1.25));                       // what is left of the light in this tea-brown river
    deep = mix(deep, bed * light * through + deep * (1.0 - through), clear);
    // where it laps at the stones: a thin broken line of froth that comes and goes
    float lap = shore - 0.10 - 0.07 * sin(uT * 0.9 + 6.0 * nd(p * 0.7).x) - 0.10 * (tone - 0.5), bubbles = smoothstep(0.30, 0.75, texture2D(lookMarks, p * 1.9 + 0.03 * uT * vec2(0.6, 0.3)).a);
    froth = smoothstep(0.14, 0.02, abs(lap)) * bubbles * (0.25 + 0.5 * gust) * (1.0 - smoothstep(0.03, 0.10, px));
  }
  float open; vec4 seen = lookMirror(vW, R, 700.0, clamp(0.15 + rough * 3.0, 0.0, 1.0), 0.5, open);
  if (lookGuess > 0.0) seen.a *= smoothstep(45.0, 25.0, lookGuess);                    // what is farther the far side knows better
  sky = mix(sky, seen.rgb, seen.a); hidden = max(hidden, seen.a);
  vec3 col = mix(deep, sky, fres);
  col *= mix(mix(0.62, 1.0, smoothstep(-0.5, 5.0, vBank)), 1.0, max(clear, seen.a));   // shade under the bank
  // the sun's road, and the moon's
  float torn = clamp(rough * 6.0, rich ? 0.62 : 0.0, 1.0), w = mix(900.0, 60.0, torn);
  col += sunColor * pow(max(dot(R, sunDir), 0.0), w) * mix(5.0, 0.5, torn) * sunVis * (1.0 - hidden);
  col += vec3(0.7, 0.8, 1.0) * pow(max(dot(R, moonDir), 0.0), w * 0.6) * mix(0.5, 0.07, torn) * moonVis * (1.0 - hidden);
  // lamps: each a broken column of light standing on the water below its far lamp
  if (uNight > 0.02) for (int i = 0; i < ${LIGHTS}; i++) {
    if (uLamps[i].w <= 0.0) continue;
    vec3 L = uLamps[i].xyz - vW; float d = length(L); L /= d;
    vec3 H = normalize(L + V); vec2 s = H.xz / max(H.y, 0.05) + g;
    vec2 a = normalize(V.xz + 1e-5); float along = dot(s, a), across = dot(s, vec2(-a.y, a.x));
    float k = exp(-along * along / (rich ? 0.020 : 0.012) - across * across / 0.0013);
    col += vec3(1.0, 0.72, 0.40) * k * uLamps[i].w * uNight * 0.85 / (1.0 + d * d * 0.0004);
  }
  col = mix(col, vec3(0.50, 0.51, 0.44) * (0.03 + day), froth);
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`,
  });
}
