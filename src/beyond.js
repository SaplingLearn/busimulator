// The town round the map: what one sees where the streets go on, over the river and from the roofs. Nobody can go there.
//
//   const load = loadBeyond()                    starts the download (public/data/beyond.bin, tools/bake_beyond.mjs)
//   const beyond = await createBeyond(ctx, load)  meshes in ctx.scene; null when the file is missing: bare ground, as before
//   beyond.trees        for the forest (src/trees/forest.js draws every tree of the game in one call)
//   beyond.lamps        [x, z, main ? 1 : 0, ...] for the glows of src/citylights.js
//
// Two draw calls, three where lane lines are near:
//   beyond-ground   -10.45, before the ground's skirt: what each spot is comes from one small map (a pixel is 3 m: metres to the
//                   kerb of the nearest street, lawn or not, metres to other surfaces and which), so all of it is a few
//                   dozen triangles. It is painted by the ground's own shader and marks the stencil like the ground
//   beyond-lines    -10.8, lane lines of the main streets
//   beyond-town     houses, river banks, bridges: ChunkedBatch, two levels of detail, walls by src/beyond-walls.js
// The first 130 m of the streets are not here: they are ordinary ground (src/beyond-ways.js).
import { gone } from './updated.js';
import * as THREE from 'three';
import { breathe, inSteps } from './baked.js';
import { mapSteps, townSteps } from './beyond-town.js';
import { beyondMaterial } from './beyond-walls.js';
import { BAYS, SURE } from './beyond-kinds.js';
import { CELL_SIZE, ChunkedBatch } from './chunks.js';
import { FlatBuilder, PALETTE, groundMaterials } from './ground.js';
import { decodePack, inflated } from './pack.js';
import { KIND } from './street-surface.js';
import { ROAD_Y } from './surface.js';
import { treeAt } from './trees/place.js';

const SKIRT = 6000; // m of ground past the painted map
const LIT = 0.65;   // of the shares in beyond-walls.js: as many lit windows as the houses inside the map show (counted in pictures)

/** { meta, arrays, px: the ground's map, town: a frozen batch }, made in a worker; null when the file is missing. */
export function loadBeyond() {
  const url = new URL(`${import.meta.env?.BASE_URL ?? '/'}data/beyond.bin`, location.href).href, palette = { road: PALETTE.road, sidewalk: PALETTE.sidewalk };
  const here = async () => { const { meta, arrays } = decodePack(await inflated(url)); return { meta, arrays, px: await inSteps(mapSteps(arrays.map, meta.map.w, meta.map.h)), town: await inSteps(townSteps(arrays, meta, palette)) }; };
  const away = () => new Promise((ok, no) => {
    const w = new Worker(new URL('./beyond-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { w.terminate(); if (data.town) ok(data); else no(new Error(data.error)); };
    w.onerror = (e) => { w.terminate(); if (!e.message && gone('beyond-worker')) return; no(new Error(e.message)); };
    w.postMessage({ url, palette });
  });
  return (typeof Worker === 'undefined' ? here() : away().catch(here)).catch((err) => { console.warn('[beyond] nothing outside the map:', err.message); return null; });
}

// ---- the ground -----------------------------------------------------------------------------------------------
const lin = new THREE.Color(), col = (hex) => { lin.setHex(hex); return `vec3(${[lin.r, lin.g, lin.b].map((v) => v.toFixed(5)).join(', ')})`; };
const OTHERS = { [SURE.path]: ['path', 0x0], [SURE.plaza]: ['plaza'], [SURE.pitch]: ['pitch'], [SURE.parking]: ['parking'], [SURE.sand]: ['cycleway'], [SURE.rail]: ['railBed'], [SURE.lane]: ['roadService'], [SURE.motorway]: ['road'], [SURE.water]: ['water'] };
const list = [...Array(10).keys()].map((k) => OTHERS[k]?.[0] ?? 'base');
const PICK = /* glsl */ `
uniform sampler2D beMap; uniform vec4 beBox;
vec2 oMade = vec2(0.0), oOn = vec2(0.0), oField = vec2(9.0, 7.0); float oStreet = 99.0;
const vec3 oCol[10] = vec3[](${list.map((k) => col(PALETTE[k])).join(', ')});
const float oKind[10] = float[](${list.map((k) => `${KIND[k]}.0`).join(', ')});
vec3 oPick(vec2 P) {
  vec2 uv = (P - beBox.xy) * beBox.zw, dx = dFdx(P), dy = dFdy(P); float px = max(max(length(dx), length(dy)), 0.02);
  oOn = vec2(dot(P, vec2(${BAYS.u})), dot(P, vec2(${BAYS.v})));
  vec2 rim = min(uv, 1.0 - uv) / beBox.zw; float in_ = smoothstep(0.0, 60.0, min(rim.x, rim.y));
  vec3 c = ${col(PALETTE.base)}; oMade.x = ${KIND.base}.0;
  if (in_ > 0.0) {
    vec4 m = textureGrad(beMap, uv, dx * beBox.zw, dy * beBox.zw);
    float s = m.r * 25.5 - 12.8, o = m.b * 25.5 - 12.8; int what = min(int(texelFetch(beMap, ivec2(uv * vec2(textureSize(beMap, 0))), 0).a * 255.0 + 0.5), 9);
    float soft = 1.0 / px, paved = clamp(0.5 + (6.5 - s) * soft, 0.0, 1.0);
    c = mix(c, ${col(PALETTE.sidewalk)}, paved); if (paved > 0.5) oMade.x = ${KIND.sidewalk}.0;
    float g = clamp(0.5 + (m.g - 0.5) / max(abs(dFdx(m.g)) + abs(dFdy(m.g)), 0.002), 0.0, 1.0); c = mix(c, ${col(PALETTE.grass)}, g); if (g > 0.5) oMade.x = ${KIND.grass}.0;
    float a = what > 0 ? clamp(0.5 - o * soft, 0.0, 1.0) : 0.0; c = mix(c, oCol[what], a); if (a > 0.5) oMade.x = oKind[what];
    if (what == ${SURE.parking} && a > 0.5 && px < 1.0) { // the bays' lines
      float v = abs(mod(oOn.y + ${(BAYS.row / 2).toFixed(2)}, ${BAYS.row.toFixed(1)}) - ${(BAYS.row / 2).toFixed(2)}), u = ${(BAYS.wide / 2).toFixed(2)} - abs(mod(oOn.x, ${BAYS.wide.toFixed(1)}) - ${(BAYS.wide / 2).toFixed(2)});
      if (v > ${BAYS.island.toFixed(1)} && v < ${(BAYS.island + BAYS.deep).toFixed(1)} && o < -0.3) c = mix(c, vec3(0.62), 0.8 * min(1.0, 0.1 * soft) * clamp((0.05 - u) * soft + 0.5, 0.0, 1.0));
    }
    float w = clamp(0.5 + (2.4 - s) * soft, 0.0, 1.0) * (what >= ${SURE.lane} ? 1.0 - a : 1.0); c = mix(c, ${col(PALETTE.sidewalk)}, w); if (w > 0.5) oMade.x = ${KIND.sidewalk}.0;
    float r = clamp(0.5 - s * soft, 0.0, 1.0); c = mix(c, ${col(PALETTE.road)}, r); if (r > 0.5) oMade.x = ${KIND.road}.0;
    oField.x = min(s, 9.0); oStreet = min(s, a > 0.5 && what == ${SURE.motorway} ? 0.0 : s);
  }
  if (in_ < 1.0) { // farther still: a town as the haze leaves it, blocks of green and grey
    float h1 = lookHash(floor(P / 95.0)), h2 = lookHash(floor(P / vec2(210.0, 170.0)) + 5.0);
    vec3 far = mix(mix(${col(0x9a968c)}, ${col(0x87a075)}, 0.25 + 0.55 * h2), ${col(0x8c8983)}, 0.4 * h1); c = mix(far, c, in_);
  }
  return c;
}
`;
/** The ground's own material, told by the map what it is at every spot. */
function outsideGround(map, box) {
  const m = groundMaterials().pave, was = m.onBeforeCompile;
  m.name = 'beyond-ground'; m.defines = { ...m.defines, NO_LAMP_MAP: '' };
  m.onBeforeCompile = (sh, renderer) => {
    was(sh, renderer);
    Object.assign(sh.uniforms, { beMap: { value: map }, beBox: { value: box } });
    let t = sh.fragmentShader;
    const put = (at, text) => { if (!t.includes(at)) throw new Error(`beyond: ${at} is gone from src/street-surface.js`); t = t.replace(at, () => text); };
    put('flat varying vec2 vMade;', ''); put('varying vec2 vOn;', '');
    t = t.replaceAll('vMade', 'oMade').replaceAll('vOn', 'oOn');
    put('textureLod(lookField, lookAt(P), 0.0).rg', 'oField');
    t = t.replace(/textureLod\(lookField, lookAt\(P [-+] T\), 0\.0\)\.r/g, '99.0');
    put('vec3 gE; float gPx;', `vec3 gE; float gPx;\n${PICK}`);
    put('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = oPick(cameraPosition.xz + lookFromEye(vViewPosition).xz);');
    // street lamps: a band of light along every street
    put('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (lookState.x > 0.05) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.82, 0.60) * (smoothstep(0.1, 0.4, lookState.x) * 0.24 * (1.0 - smoothstep(1.0, 9.0, oStreet)));`);
    sh.fragmentShader = t;
  };
  m.customProgramCacheKey = () => 'beyond-ground';
  return m;
}
function groundMesh(px, meta) {
  const { x0, z0, cell, w, h } = meta.map, B = meta.bounds, map = new THREE.DataTexture(px, w, h, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  const b = new FlatBuilder(), c = [1, 1, 1], x1 = x0 + w * cell, z1 = z0 + h * cell, I = 0.5; // half a metre under ours: no crack
  const rect = (ax, az, bx, bz, step) => { const nx = Math.max(1, Math.ceil((bx - ax) / step)), nz = Math.max(1, Math.ceil((bz - az) / step)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.rect(ax + ((bx - ax) * i) / nx, az + ((bz - az) * j) / nz, ax + ((bx - ax) * (i + 1)) / nx, az + ((bz - az) * (j + 1)) / nz, 0, c); };
  const ring = (ax, az, bx, bz, cx, cz, dx, dz, step) => { rect(ax, az, dx, bz, step); rect(ax, cz, dx, dz, step); rect(ax, bz, bx, cz, step); rect(cx, bz, dx, cz, step); }; // from a..d without b..c
  ring(x0, z0, B.minX + I, B.minZ + I, B.maxX - I, B.maxZ - I, x1, z1, 700);
  const k = SKIRT; ring(B.minX - k, B.minZ - k, x0, z0, x1, z1, B.maxX + k, B.maxZ + k, 4000);
  const mesh = new THREE.Mesh(b.geometry(), outsideGround(map, new THREE.Vector4(x0, z0, 1 / (w * cell), 1 / (h * cell))));
  mesh.name = 'beyond-ground'; mesh.renderOrder = -10.45; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.shadowSeen = true;
  return mesh;
}
/** Lines: [kind, corners, x, z, ...] in decimetres; kind 0: the double yellow line in the middle, 1: white dashes, 2: a white line. */
function* lineSteps(L, meta) {
  const cells = new Map(), B = meta.bounds, STEP = 96; // m of a line in one part: eight dashes
  const add = (kind, p) => {
    const cell = [Math.floor(p[0] / CELL_SIZE), Math.floor(p[1] / CELL_SIZE)], key = cell.join(); if (!cells.has(key)) cells.set(key, { cell, b: new FlatBuilder() });
    const { b } = cells.get(key), out = Math.max(B.minX - p[0], p[0] - B.maxX, B.minZ - p[1], p[1] - B.maxZ), y = out < meta.band - 1 ? ROAD_Y : 0.012;
    const yellow = Object.assign(b.color(0xd9b23c), { kind: KIND.yellow }), white = Object.assign(b.color(0xecebe4), { kind: KIND.white });
    if (kind === 1) b.dashes(p, 0.07, y, white, 3, 9, 2); else if (kind === 2) b.ribbon(p, 0.07, 0.07, y, white);
    else for (const e of [-0.15, 0.15]) b.ribbon(p, 0.055 + e, 0.055 - e, y, yellow);
  };
  for (let i = 0; i < L.length;) {
    yield;
    const kind = L[i], n = L[i + 1]; let p = [L[i + 2] / 10, L[i + 3] / 10], len = 0;
    for (let k = 1; k < n; k++) {
      let ax = p.at(-2), az = p.at(-1); const bx = L[i + 2 + k * 2] / 10, bz = L[i + 3 + k * 2] / 10;
      for (let d = Math.hypot(bx - ax, bz - az); len + d > STEP; d = Math.hypot(bx - ax, bz - az)) { const t = (STEP - len) / d; ax += (bx - ax) * t; az += (bz - az) * t; p.push(ax, az); add(kind, p); p = [ax, az]; len = 0; }
      len += Math.hypot(bx - ax, bz - az); p.push(bx, bz);
    }
    if (p.length > 2 && len > 0.5) add(kind, p);
    i += 2 + n * 2;
  }
  const mesh = yield* ChunkedBatch.makeSteps([...cells.values()].map(({ cell, b }) => ({ geometry: () => b.geometry(), kind: 'beyond-lines', far: 380, cell, noShadow: true })), groundMaterials().road, 'beyond-lines');
  mesh.renderOrder = -10.8; mesh.receiveShadow = true; mesh.userData.shadowSeen = true;
  return mesh;
}

export async function createBeyond(ctx, load) {
  const pack = await load; if (!pack) return null;
  const t0 = performance.now(), { meta, arrays: A, px, town: made } = pack, group = new THREE.Group(); group.name = 'beyond';
  const ground = groundMesh(px, meta), lines = A.lines?.length ? await inSteps(lineSteps(A.lines, meta)) : null; group.add(ground); if (lines) group.add(lines);
  await breathe();
  const material = beyondMaterial(), town = await ChunkedBatch.thawing(made, material);
  town.castShadow = false; town.receiveShadow = false; town.userData.shadowSeen = true; group.add(town);
  const skirt = ctx.ground?.group.getObjectByName('ground-skirt'); if (skirt) skirt.visible = false;
  const kinds = meta.latin.map((latin) => ({ latin })), trees = [], B = meta.bounds;
  for (let i = 0; i < A.treeKind.length; i++) { if (!(i & 127)) await breathe(); const t = treeAt(A.trees[i * 2] / 10, A.trees[i * 2 + 1] / 10, 'side', { kind: A.treeKind[i] || -1, dbh: A.treeSize[i], room: 99 }, kinds); t.out = Math.max(B.minX - t.x, t.x - B.maxX, B.minZ - t.z, t.z - B.maxZ) > 150; trees.push(t); }
  const lamps = new Float32Array(A.lampKind.length * 3); for (let i = 0; i < A.lampKind.length; i++) lamps.set([A.lamps[i * 2] / 10, A.lamps[i * 2 + 1] / 10, A.lampKind[i]], i * 3);
  const ms = performance.now() - t0, late = material.userData.uLate.value, ease = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  return {
    group, town, trees, lamps,
    update() { // when the lamps go out: at home from ten on, at work from six
      const h = ctx.clock.hours, t = h < 12 ? h + 24 : h;
      late[0] = LIT * (1 - 0.88 * ease(21.8, 25.5, t) + 0.5 * ease(29.2, 31, t)); late[1] = LIT * (1 - 0.72 * ease(18, 23, t));
    },
    stats: () => `beyond: ${A.counts.length} houses, ${town.chunks.count} parts, made in ${ms.toFixed(0)} ms`,
    ms,
  };
}
