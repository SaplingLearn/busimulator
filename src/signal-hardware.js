// Traffic-signal hardware: black poles at the kerb with a mast arm over the road, a plain green
// blade (no text) on each arm, three-lamp vehicle heads over each approach lane, and pedestrian
// heads (orange hand / white walking figure) at the crossing ends. Drawn from signals.heads and
// signals.pedHeads (src/signals.js); lamps show the live state.
//
//   const hw = createSignalHardware(ctx)   ctx.signals, ctx.THREE
//   hw.group                               add to the scene
//   hw.update(ctx)                         per frame: cull by distance + frustum, write states
//   hw.snapPoles(lamps)                    move poles onto street lamps within SHARE_POLE m
//                                          (lamps: Float32Array [x, z, height, kind, ...])
//
// Three draw calls: boxes (poles, arms, hangers, blades, posts; instanced unit cubes with a colour
// each), vehicle heads, pedestrian heads. No allocation per frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HARDWARE = {
  poleHeight: 6.7, armHeight: 6.35, headY: 5.45, poleColor: 0x17181a, housing: 0x141516,
  bladeGreen: 0x1d6b3a, bladeWhite: 0xeeeeea,
  pedY: 2.75, postHeight: 3.05,
  signalPost: 4.3, postHeadY: 3.75,              // vehicle heads on a post at the kerb instead of an arm
  bikeY: 2.45, bikePost: 2.75, bikeScale: 0.5,   // cyclist signal heads: a small three-lamp head
  drawDistance: 330,
  sharePole: 1.0,           // snap a signal pole onto a street lamp this close
  lamps: { r: 0xff2a1a, y: 0xffae1f, g: 0x2bffb0, hand: 0xff8a26, walk: 0xf2f6ff },
};

function attr(g, idx) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  g.setAttribute('aIdx', new THREE.Float32BufferAttribute(new Float32Array(n).fill(idx), 1));
  return g;
}
function headGeometry() {
  const parts = [];
  parts.push(attr(new THREE.BoxGeometry(0.36, 1.02, 0.26), -1));
  parts.push(attr(new THREE.BoxGeometry(0.62, 1.26, 0.03).translate(0, 0, 0.15), -1)); // backplate
  [0.33, 0, -0.33].forEach((y, k) => {
    parts.push(attr(new THREE.CircleGeometry(0.115, 8).rotateY(Math.PI).translate(0, y, -0.135), k));
    parts.push(attr(new THREE.BoxGeometry(0.3, 0.025, 0.2).translate(0, y + 0.14, -0.22), -1)); // visor
  });
  return mergeGeometries(parts);
}
function pedGeometry() {
  const parts = [attr(new THREE.BoxGeometry(0.4, 0.66, 0.22), -1)];
  const r = (w, h, x, y, rot, idx) => parts.push(attr(new THREE.PlaneGeometry(w, h).rotateZ(rot).rotateY(Math.PI).translate(x, y, -0.115), idx));
  // hand (upper half)
  r(0.13, 0.11, 0, 0.12, 0, 0);
  for (let k = 0; k < 4; k++) r(0.026, 0.09, -0.045 + k * 0.03, 0.21, 0, 0);
  r(0.03, 0.08, 0.085, 0.13, -0.6, 0);
  // walking figure (lower half)
  r(0.05, 0.05, 0, -0.06, 0, 1);
  r(0.05, 0.12, 0, -0.15, 0.15, 1);
  r(0.025, 0.11, -0.03, -0.26, 0.45, 1);
  r(0.025, 0.11, 0.03, -0.26, -0.35, 1);
  r(0.022, 0.09, -0.04, -0.14, -0.6, 1);
  r(0.022, 0.09, 0.04, -0.14, 0.6, 1);
  return mergeGeometries(parts);
}
function lampMaterial(colors, blink) {
  const uniforms = { uNight: { value: 0 }, uBlink: { value: 1 } };
  const m = new THREE.MeshLambertMaterial({ color: HARDWARE.housing });
  const c = colors.map((h) => new THREE.Color(h));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight; sh.uniforms.uBlink = uniforms.uBlink;
    const cv = c.map((x) => `vec3(${x.r.toFixed(4)}, ${x.g.toFixed(4)}, ${x.b.toFixed(4)})`);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aIdx;
attribute float iState;
uniform float uNight;
uniform float uBlink;
varying vec3 vLampE;
varying float vLens;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vLampE = vec3(0.0); vLens = 0.0;
if (aIdx > -0.5) {
  vec3 lc = ${blink
    ? `aIdx < 0.5 ? ${cv[0]} : ${cv[1]};
  float on = aIdx < 0.5 ? ((iState > -0.5 && iState < 0.5) || (iState > 0.5 && iState < 1.5 && uBlink > 0.5) ? 1.0 : 0.0) : (iState > 1.5 ? 1.0 : 0.0);`
    : `aIdx < 0.5 ? ${cv[0]} : aIdx < 1.5 ? ${cv[1]} : ${cv[2]};
  float on = abs(iState - aIdx) < 0.5 ? 1.0 : 0.0;`}
  vLampE = lc * on * (1.1 + 1.6 * uNight);
  vLens = 1.0;
}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLampE;
varying float vLens;`).replace('#include <color_fragment>', `#include <color_fragment>
if (vLens > 0.5) diffuseColor.rgb = vec3(0.06);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vLampE;`);
  };
  m.customProgramCacheKey = () => (blink ? 'sig-ped' : 'sig-head');
  m.userData.uniforms = uniforms;
  return m;
}

export function createSignalHardware(ctx) {
  const H = HARDWARE, signals = ctx.signals;
  // The bake keeps the posts off the road; should one stand in it all the same, it goes behind the kerb.
  const spot = {}, offRoad = (p, margin) => { if (ctx.surface) { ctx.surface.offRoad(p.x, p.z, margin, spot); p.x = spot.x; p.z = spot.z; } return p; };
  const heads = signals?.heads ?? [], peds = (signals?.pedHeads ?? []).map((p) => offRoad({ ...p }, 0.25)), bikes = (signals?.bikeHeads ?? []).map((p) => offRoad({ ...p }, 0.25));
  const group = new THREE.Group();
  group.name = 'signal-hardware';

  // ---- poles (deduplicated) -------------------------------------------------------------------
  const poleKey = new Map(), poles = []; // { x, z, heads: [] }
  for (const h of heads) {
    const k = `${Math.round(h.poleX * 2)},${Math.round(h.poleZ * 2)}`;
    let p = poleKey.get(k);
    if (!p) { p = { x: h.poleX, z: h.poleZ, heads: [] }; offRoad(p, 0.25); poleKey.set(k, p); poles.push(p); }
    p.heads.push(h);
  }
  // ped heads hang on a signal pole where the bake put them on one, otherwise on their own post
  const pedPost = peds.map((ph) => {
    let best = null, bd = 0.3;
    for (const p of poles) { const d = Math.hypot(p.x - ph.x, p.z - ph.z); if (d < bd) { bd = d; best = p; } }
    return best;
  });

  // ---- boxes: static list, culled per frame ---------------------------------------------------
  // per box: cx, cy, cz, sx, sy, sz, rot, colour index ; group anchor for culling = owner x, z
  const boxData = [], boxCol = [];
  const colors = [new THREE.Color(H.poleColor), new THREE.Color(H.bladeWhite), new THREE.Color(H.bladeGreen)];
  function buildBoxes() {
    boxData.length = 0; boxCol.length = 0;
    const B = (cx, cy, cz, sx, sy, sz, rot, ci) => { boxData.push(cx, cy, cz, sx, sy, sz, rot); boxCol.push(ci); };
    for (const p of poles) {
      if (p.heads.every((h) => h.post)) {
        B(p.x, 0.25, p.z, 0.38, 0.5, 0.38, 0, 0);
        B(p.x, H.signalPost / 2, p.z, 0.13, H.signalPost, 0.13, 0, 0);
        continue;
      }
      B(p.x, 0.25, p.z, 0.42, 0.5, 0.42, 0, 0);
      B(p.x, H.poleHeight / 2, p.z, 0.2, H.poleHeight, 0.2, 0, 0);
      let far = null, fd = 0;
      const arms = []; // one for each direction: out to the last of its heads
      for (const h of p.heads) {
        if (h.post) continue;
        const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz);
        if (d > fd) { fd = d; far = h; }
        const a = arms.find((q) => (q.dx * dx + q.dz * dz) / (q.d * d) > 0.99);
        if (!a) arms.push({ dx, dz, d }); else if (d > a.d) { a.dx = dx; a.dz = dz; a.d = d; }
        B(h.x, (H.armHeight + H.headY + 0.5) / 2, h.z, 0.06, H.armHeight - H.headY - 0.5, 0.06, 0, 0); // hanger
      }
      for (const a of arms) B(p.x + a.dx / 2, H.armHeight, p.z + a.dz / 2, 0.13, 0.13, a.d, Math.atan2(a.dx, a.dz), 0);
      if (far && fd > 2.5) { // street-name blade on the arm, plain
        const dx = (far.x - p.x) / fd, dz = (far.z - p.z) / fd, rot = Math.atan2(dx, dz);
        const bx = p.x + dx * 1.6, bz = p.z + dz * 1.6;
        B(bx, H.armHeight + 0.3, bz, 0.035, 0.24, 1.0, rot, 1);
        B(bx, H.armHeight + 0.3, bz, 0.05, 0.18, 0.92, rot, 2);
        B(bx, H.armHeight + 0.15, bz, 0.03, 0.15, 0.03, 0, 0);
      }
    }
    const own = new Set(); // two heads can share a post
    peds.forEach((ph, k) => { const at = `${ph.x},${ph.z}`; if (!pedPost[k] && !own.has(at)) { own.add(at); B(ph.x, H.postHeight / 2, ph.z, 0.12, H.postHeight, 0.12, 0, 0); } });
    // the small cyclist heads stand on their own short posts at the bike stop lines
    for (const bh of bikes) B(bh.x, H.bikePost / 2, bh.z, 0.1, H.bikePost, 0.1, 0, 0);
  }
  buildBoxes();

  const unit = new THREE.BoxGeometry(1, 1, 1);
  const boxCap = boxData.length / 7 + 64;
  const boxMesh = new THREE.InstancedMesh(unit, new THREE.MeshLambertMaterial({ color: 0xffffff }), boxCap);
  boxMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(boxCap * 3), 3);
  boxMesh.name = 'signal-boxes';
  const headMat = lampMaterial([H.lamps.r, H.lamps.y, H.lamps.g], false);
  const nHead = Math.max(1, heads.length + bikes.length);
  const headMesh = new THREE.InstancedMesh(headGeometry(), headMat, nHead);
  const headState = new THREE.InstancedBufferAttribute(new Float32Array(nHead), 1);
  headMesh.geometry.setAttribute('iState', headState);
  headMesh.name = 'signal-heads';
  const pedMat = lampMaterial([H.lamps.hand, H.lamps.walk], true);
  const pedMesh = new THREE.InstancedMesh(pedGeometry(), pedMat, Math.max(1, peds.length));
  const pedState = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, peds.length)), 1);
  pedMesh.geometry.setAttribute('iState', pedState);
  pedMesh.name = 'signal-ped-heads';
  for (const m of [boxMesh, headMesh, pedMesh]) {
    m.frustumCulled = false; m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }
  headState.setUsage(THREE.DynamicDrawUsage); pedState.setUsage(THREE.DynamicDrawUsage);

  const tri = (g) => g.attributes.position.count / 3;
  const triPer = { box: 12, head: tri(headMesh.geometry), ped: tri(pedMesh.geometry) };

  function writeM(arr, o, cx, cy, cz, sx, sy, sz, rot) {
    const c = Math.cos(rot), s = Math.sin(rot);
    arr[o] = c * sx; arr[o + 1] = 0; arr[o + 2] = -s * sx; arr[o + 3] = 0;
    arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = s * sz; arr[o + 9] = 0; arr[o + 10] = c * sz; arr[o + 11] = 0;
    arr[o + 12] = cx; arr[o + 13] = cy; arr[o + 14] = cz; arr[o + 15] = 1;
  }
  const sphere = new THREE.Sphere(), v3 = new THREE.Vector3();
  const SIG = { g: 2, y: 1, r: 0 }, PED = { stop: 0, flash: 1, walk: 2 };
  let tris = 0;
  function visible(x, y, z, r, cam, D2) {
    const dx = x - cam.x, dz = z - cam.z;
    if (dx * dx + dz * dz > D2) return false;
    const sv = ctx.culling?.sphereVisible;
    if (sv) return sv(x, y, z, r);
    sphere.center.set(x, y, z); sphere.radius = r;
    return ctx.frustum.intersectsSphere(sphere);
  }
  function update() {
    const cam = ctx.camera.position, D2 = H.drawDistance * H.drawDistance;
    const night = ctx.clock?.night ?? 0;
    headMat.userData.uniforms.uNight.value = night;
    pedMat.userData.uniforms.uNight.value = night;
    pedMat.userData.uniforms.uBlink.value = (ctx.clock.seconds % 1) < 0.55 ? 1 : 0;
    // boxes
    let n = 0;
    const bm = boxMesh.instanceMatrix.array, bc = boxMesh.instanceColor.array;
    for (let k = 0, b = 0; k < boxData.length; k += 7, b++) {
      const sx = boxData[k + 3], sy = boxData[k + 4], sz = boxData[k + 5];
      if (!visible(boxData[k], boxData[k + 1], boxData[k + 2], 0.5 * Math.max(sx, sy, sz) + 0.3, cam, D2)) continue;
      writeM(bm, n * 16, boxData[k], boxData[k + 1], boxData[k + 2], sx, sy, sz, boxData[k + 6]);
      const col = colors[boxCol[b]]; bc[n * 3] = col.r; bc[n * 3 + 1] = col.g; bc[n * 3 + 2] = col.b;
      n++;
    }
    boxMesh.count = n; boxMesh.instanceMatrix.needsUpdate = true; boxMesh.instanceColor.needsUpdate = true;
    tris = n * triPer.box;
    // vehicle heads
    n = 0;
    const hm = headMesh.instanceMatrix.array;
    for (let k = 0; k < heads.length; k++) {
      const h = heads[k];
      if (!visible(h.x, H.headY, h.z, 0.8, cam, D2)) continue;
      const off = h.post ? 0.22 : 0; // on a post: in front of it
      writeM(hm, n * 16, h.x - Math.sin(h.heading) * off, h.post ? H.postHeadY : H.headY, h.z - Math.cos(h.heading) * off, 1, 1, 1, h.heading);
      const st = signals.lane(h.lane);
      headState.array[n] = st ? SIG[st] : -1;
      n++;
    }
    for (let k = 0; k < bikes.length; k++) {
      const b = bikes[k], fx = -Math.sin(b.heading), fz = -Math.cos(b.heading);
      if (!visible(b.x, H.bikeY, b.z, 0.5, cam, D2)) continue;
      writeM(hm, n * 16, b.x + fx * 0.1, H.bikeY, b.z + fz * 0.1, H.bikeScale, H.bikeScale, H.bikeScale, b.heading);
      const st = signals.bike ? signals.bike(b.bikeway) : null;
      headState.array[n] = st ? SIG[st] : -1;
      n++;
    }
    headMesh.count = n; headMesh.instanceMatrix.needsUpdate = true; headState.needsUpdate = true;
    tris += n * triPer.head;
    // pedestrian heads
    n = 0;
    const pm = pedMesh.instanceMatrix.array;
    for (let k = 0; k < peds.length; k++) {
      const p = peds[k];
      if (!visible(p.x, H.pedY, p.z, 0.5, cam, D2)) continue;
      const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading);
      const off = pedPost[k] ? 0.2 : 0.13; // hang in front of the pole / post
      const m = pedPost[k] ?? p;
      writeM(pm, n * 16, m.x + fx * off, H.pedY, m.z + fz * off, 1, 1, 1, p.heading);
      const st = signals.crossing(p.crossing);
      pedState.array[n] = st ? PED[st] : -1;
      n++;
    }
    pedMesh.count = n; pedMesh.instanceMatrix.needsUpdate = true; pedState.needsUpdate = true;
    tris += n * triPer.ped;
    void v3;
  }

  /** Share a pole with a street lamp standing within HARDWARE.sharePole m. */
  function snapPoles(lamps) {
    if (!lamps || !lamps.length) return 0;
    let moved = 0;
    for (const p of poles) {
      let bd = H.sharePole, bx = 0, bz = 0;
      for (let k = 0; k < lamps.length; k += 4) {
        const d = Math.hypot(lamps[k] - p.x, lamps[k + 1] - p.z);
        if (d < bd) { bd = d; bx = lamps[k]; bz = lamps[k + 1]; }
      }
      if (bd >= H.sharePole) continue;
      const mx = bx - p.x, mz = bz - p.z; p.x = bx; p.z = bz; moved++;
      // the arm goes along with it and stays square to its approach: only its length changes
      for (const h of p.heads) { const fx = -Math.sin(h.heading), fz = -Math.cos(h.heading), f = mx * fx + mz * fz; h.x += h.post ? mx : fx * f; h.z += h.post ? mz : fz * f; }
    }
    buildBoxes();
    return moved;
  }

  return {
    group, update, snapPoles,
    get triangles() { return tris; },
    drawCalls: () => (boxMesh.count > 0) + (headMesh.count > 0) + (pedMesh.count > 0),
    meshes: [boxMesh, headMesh, pedMesh],
    poles,
  };
}
