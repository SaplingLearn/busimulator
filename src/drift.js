// What the trees let go: leaves in autumn, petals under the trees in bloom, now and then a leaf in summer.
//
// COUNT pieces in one draw call. A piece leaves the crown of a tree near the eye, swings and turns down the wind, which
// comes in gusts, lies on the ground for a while and is gone; then it starts again from another tree. What comes down in
// a gutter or beside a wall is swept against it and lies there longest. The whole way is worked out in the vertex shader
// from where and when it left, so nothing is moved here: update() only looks at some pieces every few frames and sends
// those off again whose time is over or that the player has left behind.
import * as THREE from 'three';
import { KINDS } from './trees/kinds/index.js';
import { hash01 } from './trees/hash.js';
import { lookUniforms, skyUniforms } from './look.js';

const COUNT = { summer: 60, autumn: 520, winter: 0, spring: 960 }; // (a petal has half the triangles of a leaf)
const SHARE = { low: 0, medium: 0.5, high: 1, ultra: 1 };
const NEAR = 32, GONE = 48;             // m from the eye: trees that let go; a piece this far away starts again elsewhere
const LIE = { summer: [5, 14], autumn: [8, 24], spring: [12, 40] }; // s on the ground
const LEAF = { size: [0.07, 0.12], fall: [0.75, 1.25] }, PETAL = { size: [0.045, 0.07], fall: [0.45, 0.75] }; // m long, m/s
const WIND = [0.52, 0.17];              // m/s, east and south
const AHEAD = 10;                       // m before the eye
const LOOK_AT = 72, EVERY = 3, TREES_EVERY = 0.7; // so many pieces every so many frames; s between two looks for the trees near by
// Gusts: the wind blows with 1 + the sum of a sin(w t + p); its way is known at once, here and in the shader. [a, w, p]
const GUSTS = [[0.5, 0.41, 0], [0.4, 1.07, 1.3]], GUST_WAY = 0.045; // the third number: a gust comes over the street from the west, 1/m
const SWEEP = { kerb: 2.6, wall: 1.6, share: 0.8, longer: 2.2 }; // m: what lands so near a kerb (on the road) or a wall is swept there; how many are; how much longer they lie
const BARE = new Set(['conifer', 'pine', 'shrub']);

/** A leaf 1 long, folded a little along its middle: 8 triangles. */
function leafGeometry() {
  const half = [0, 0.3, 0.4, 0.27, 0], pos = [], index = [];
  half.forEach((w, i) => { const z = i / 4 - 0.5, bend = 0.10 * (1 - (2 * z) ** 2); pos.push(-w, bend + w * 0.28, z, 0, bend, z, w, bend + w * 0.28, z); });
  for (let i = 0; i < 4; i++) { const a = i * 3; index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** A petal 1 long, hollow along its length: 4 triangles. */
function petalGeometry() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.14, 0.12, -0.5, 0.14, 0.12, -0.5, -0.42, 0, 0.08, 0.42, 0, 0.08, -0.22, 0.13, 0.5, 0.22, 0.13, 0.5], 3));
  g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]); g.computeVertexNormals();
  return g;
}

/** How far the wind has blown in s seconds from time t on (s of its mean strength), where a gust arrives by `at`. */
function blown(t, s, at) { let k = s; for (let i = 0; i < GUSTS.length; i++) { const a = GUSTS[i][0], w = GUSTS[i][1], p = GUSTS[i][2] - at; k -= (a / w) * (Math.cos(w * (t + s) + p) - Math.cos(w * t + p)); } return k; }
const PARS = /* glsl */ `
attribute vec4 iFrom; // where it left, and when (s)
attribute vec4 iWay;  // height of the ground, s in the air, s on the ground, a number of its own
attribute vec4 iLook; // colour, length
attribute vec2 iSwept; // how far from where the wind alone would lay it, m east and south
/** How far the wind has blown in s seconds from time t on (s of its mean strength). */
float driftWay(float t, float s, float at) { return s${GUSTS.map(([a, w, p]) => ` - ${(a / w).toFixed(4)} * (cos(${w} * (t + s) + ${p.toFixed(2)} - at) - cos(${w} * t + ${p.toFixed(2)} - at))`).join('')}; }
uniform float uDriftT;
varying vec3 vPiece; varying float vThin;
vec3 driftTurn(vec3 v, vec3 a) {
  vec3 s = sin(a), c = cos(a);
  v.yz = mat2(c.x, s.x, -s.x, c.x) * v.yz; v.xy = mat2(c.z, s.z, -s.z, c.z) * v.xy; v.xz = mat2(c.y, -s.y, s.y, c.y) * v.xz; return v;
}`;

export function createDrift(ctx, { plan, season = 'summer', heightAt }) {
  const max = COUNT[season] ?? 0; if (!max) return null;
  const petals = season === 'spring';
  const trees = plan.trees.filter((t) => !BARE.has(t.kind) && t.h > 3 && KINDS[t.kind] && (!petals || (KINDS[t.kind].blossom && t.bloom !== -1))); // bloom -1: not in flower then, though it has the shape (src/trees/place.js)
  if (!trees.length) return null;
  const geometry = petals ? petalGeometry() : leafGeometry(), A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const from = A(4), way = A(4), look = A(4), swept = A(2);
  geometry.setAttribute('iFrom', from); geometry.setAttribute('iWay', way); geometry.setAttribute('iLook', look); geometry.setAttribute('iSwept', swept); geometry.instanceCount = 0;
  const uT = { value: 0 }, material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uDriftT: uT, skySun: skyUniforms.skySun, skySunC: skyUniforms.skySunC, skySunVis: skyUniforms.skySunVis });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        float age = uDriftT - iFrom.w, n0 = iWay.w * 6.2831853, down = clamp(age / iWay.y, 0.0, 1.0), free = smoothstep(0.0, 0.06, 1.0 - down); // free: 1 in the air, 0 lying
        vec3 turn = vec3((sin(age * 2.1 + n0) * 0.9 + age * (1.1 + iWay.w)) * free, n0 + age * 0.8 * (iWay.w - 0.5) * step(age, iWay.y) + iWay.y * 0.8 * (iWay.w - 0.5) * step(iWay.y, age), sin(age * 1.7 + n0 * 2.0) * 0.8 * free);
        vec3 objectNormal = driftTurn(normal, turn);
        vPiece = iLook.rgb;`)
      .replace('#include <begin_vertex>', /* glsl */ `
        float aloft = min(age, iWay.y), size = iLook.w * smoothstep(0.0, 0.4, age) * (1.0 - smoothstep(iWay.z - 0.8, iWay.z, age - iWay.y));
        vec3 at = vec3(iFrom.x, mix(iFrom.y, iWay.x + 0.012, down), iFrom.z);
        at.xz += vec2(${WIND[0]}, ${WIND[1]}) * (driftWay(iFrom.w, aloft, iFrom.x * ${GUST_WAY}) * (0.6 + 0.8 * iWay.w)) + iSwept * smoothstep(0.45, 1.0, down);
        at.xz += vec2(sin(aloft * 1.9 + n0), cos(aloft * 1.5 + n0 * 3.0)) * 0.34 * smoothstep(0.0, 1.5, aloft);
        at.y += 0.10 * sin(aloft * 3.8 + n0) * free * smoothstep(0.0, 1.0, aloft);
        vec3 transformed = at + driftTurn(position * size, turn);
        vThin = free;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiece; varying float vThin;\nuniform vec3 skySun, skySunC; uniform float skySunVis;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vPiece;')
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        { // so thin that the sun shines through it
          vec3 toEye = (vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz;
          totalEmissiveRadiance += vPiece * skySunC * skySunVis * vThin * (0.10 + 0.55 * pow(max(-dot(toEye, skySun), 0.0), 3.0)) * smoothstep(0.0, 0.12, skySun.y);
        }`);
  };
  material.customProgramCacheKey = () => 'drift';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'drift'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.userData.noShadow = true;

  // the colours each kind lets fall
  const colours = {}, c0 = new THREE.Color();
  for (const k of Object.keys(KINDS)) {
    const l = KINDS[k].leaf, list = petals ? [0xf6dfe3, 0xf0c4cc, 0xfaf0ee] : season === 'autumn' ? [].concat(l.autumn) : [l.summer, 0x9a9a42, 0xb39a3c];
    colours[k] = list.map((h) => c0.setHex(h).toArray());
  }
  // petals of a tree with a colour of its own (its `bloom`), some of them paler
  const white = new THREE.Color(1, 1, 1), tinted = new Map();
  if (petals) for (const { bloom } of trees) if (bloom > 0 && !tinted.has(bloom)) tinted.set(bloom, [0, 0.12, 0.3].map((k) => c0.setHex(bloom).lerp(white, k).toArray()));
  const coloursOf = (t) => tinted.get(t.bloom) ?? colours[t.kind];
  const shape = petals ? PETAL : LEAF;
  const near = new Int32Array(160); let nNear = 0, waitTrees = 0, aimX = 0, aimZ = 0, share = 1, next = 0, dice = 1, first = true, turn = 0, since = null;
  const R = () => hash01(dice = (dice + 1) % 1e6, 71), between = ([a, b]) => a + (b - a) * R();

  function findTrees(x, z) {
    nNear = 0;
    for (let i = 0, skip = 0; i < trees.length && nNear < near.length; i++) {
      const dx = trees[i].x - x, dz = trees[i].z - z; if (dx * dx + dz * dz < NEAR * NEAR) near[nNear++] = i; else skip++;
    }
  }
  /** Channel k of the map of the kerbs and walls (src/look-fields.js) at a place: 0 metres to the kerb, below 0 on the road; 1 to a wall. */
  const half = THREE.DataUtils.fromHalfFloat;
  function field(x, z, k) {
    const im = lookUniforms.lookField.value.image, b = lookUniforms.lookBox.value, w = im.width, h = im.height; if (w < 2) return 9;
    const u = Math.min(w - 1.001, Math.max(0, (x - b.x) * b.z * w - 0.5)), v = Math.min(h - 1.001, Math.max(0, (z - b.y) * b.w * h - 0.5)), c = Math.floor(u), r = Math.floor(v), i = (r * w + c) * 2 + k, d = im.data;
    const n = half(d[i]) + (half(d[i + 2]) - half(d[i])) * (u - c), s = half(d[i + w * 2]) + (half(d[i + w * 2 + 2]) - half(d[i + w * 2])) * (u - c);
    return n + (s - n) * (v - r);
  }
  const off = { x: 0, z: 0 };
  /** From (x, z): how far to go for `to` metres on channel k. */
  function toward(x, z, k, at, to) {
    const gx = field(x + 0.7, z, k) - field(x - 0.7, z, k), gz = field(x, z + 0.7, k) - field(x, z - 0.7, k), g = Math.hypot(gx, gz);
    if (g < 0.7) return false;   // no straight edge here
    off.x = gx / g * (to - at); off.z = gz / g * (to - at); return true;
  }
  /** Send piece i off. midway: somewhere on its way already, so that the air is never empty at first. */
  function start(i, now, midway) {
    if (!nNear) { from.setXYZW(i, 0, 0, 0, now); way.setXYZW(i, 0, 1, 0, 0); look.setXYZW(i, 0, 0, 0, 0); return; }
    // of three trees the one nearest to a place before the eye: there the leaves are seen
    let t = null, best = Infinity;
    for (let k = 0; k < 3; k++) { const o = trees[near[Math.floor(R() * nNear) % nNear]], d = (o.x - aimX) ** 2 + (o.z - aimZ) ** 2; if (d < best) { best = d; t = o; } }
    const a = R() * 6.2832, r = Math.sqrt(R()) * (t.w ?? 4) * 0.45, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, y0 = t.y ?? 0;
    const y = y0 + t.h * (0.42 + 0.45 * R()), own = R(), air = (y - y0) / between(shape.fall), n0 = own * 6.2831853; let lie = between(LIE[season]);
    const left = now + R() * 1.5, before = midway ? R() * (air + lie * 0.9) : 0, t0 = midway ? now - before : left;
    // where the wind lays it (as in the shader), and what sweeps it on from there
    const k = blown(t0, air, x * GUST_WAY) * (0.6 + 0.8 * own), lx = x + WIND[0] * k + Math.sin(air * 1.9 + n0) * 0.34, lz = z + WIND[1] * k + Math.cos(air * 1.5 + n0 * 3) * 0.34;
    off.x = off.z = 0;
    if (R() < SWEEP.share) {
      const kerb = field(lx, lz, 0), wall = field(lx, lz, 1), rest = R() * R();
      if ((kerb < -0.05 && kerb > -SWEEP.kerb && toward(lx, lz, 0, kerb, -0.05 - 0.4 * rest)) || (wall < SWEEP.wall && toward(lx, lz, 1, wall, 0.08 + 0.4 * rest))) lie *= SWEEP.longer;
    }
    const ground = heightAt?.(lx + off.x, lz + off.z) ?? y0, list = coloursOf(t), c = list[Math.floor(R() * list.length) % list.length], tone = 0.8 + 0.4 * R();
    from.setXYZW(i, x, y, z, t0); swept.setXY(i, off.x, off.z);
    way.setXYZW(i, ground, air, lie, own);
    look.setXYZW(i, c[0] * tone, c[1] * tone, c[2] * tone, between(shape.size));
  }
  return {
    mesh,
    setQuality(q) { share = SHARE[q] ?? 1; mesh.visible = share > 0; },
    update(dt, c = ctx) {
      if (!share) return;
      since ??= c.clock.seconds; // (the clock counts from 1970: a shader's numbers could not tell two minutes apart)
      const now = uT.value = c.clock.seconds - since, x = c.camera.position.x, z = c.camera.position.z, n = Math.round(max * share);
      if ((waitTrees -= dt) <= 0 || first) { waitTrees = TREES_EVERY; findTrees(x, z); }
      const m = c.camera.matrixWorld.elements; aimX = x - m[8] * AHEAD; aimZ = z - m[10] * AHEAD;
      if (!first && ++turn % EVERY) return;
      let moved = false;
      for (let j = 0, all = first ? max : LOOK_AT; j < all; j++) {
        const i = next; next = (next + 1) % max;
        const dx = from.array[i * 4] - x, dz = from.array[i * 4 + 2] - z, far = first || dx * dx + dz * dz > GONE * GONE, age = now - from.array[i * 4 + 3];
        if (far && !nNear && !look.array[i * 4 + 3] && !first) continue; // nothing near by to fall from
        if (far || age > way.array[i * 4 + 1] + way.array[i * 4 + 2] || age < -5) { start(i, now, far); moved = true; }
      }
      first = false;
      if (moved) { from.needsUpdate = way.needsUpdate = look.needsUpdate = swept.needsUpdate = true; }
      geometry.instanceCount = nNear || moved ? n : geometry.instanceCount;
    },
  };
}
