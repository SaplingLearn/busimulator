// Traffic-signal hardware, the shapes seen from afar: round tapered mast arms (galvanised, black at the
// bridge and at Blandford St), steel posts on tapered bases, 12 inch vehicle heads with tunnel visors,
// pedestrian heads (hand and walker on the left, countdown on the right), cyclist heads, push buttons,
// blank street-name plates under the arms. Where everything sits is src/signal-shapes.js; the close-up
// parts (tools/streets/parts) fit the same places. Lamps show the live state.
//
//   const hw = createSignalHardware(ctx)   ctx.signals, ctx.THREE
//   hw.group                               add to the scene
//   hw.update(ctx)                         per frame: cull by distance + frustum, write states
//   hw.layout                              signalLayout(ctx.signals)
//
// Three draw calls: the metalwork (instanced prisms with eight sides, a colour each; one attribute makes
// them round or square and tapers them), vehicle heads, pedestrian heads. No allocation per frame.
import { lean } from './lean.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { signalLayout, armY, MAST, POST, HEAD, PED, BUTTON } from './signal-shapes.js';
import { send } from './send.js';
import { SLIM, meltBeforeLens } from './lens-way.js';

export const HARDWARE = {
  poleHeight: MAST.height, postHeight: POST.height, bikePost: POST.height, // (read by tools/streets/site.mjs)
  black: 0x1a1c1e, galvanised: 0x9fa5a9, housing: 0x17181a, inside: 0x0e0f10, edge: 0xf2d91a,
  bladeGreen: 0x0e7a5c, bladeWhite: 0xeeeeea, button: 0xb9bdc0, footing: 0xa9a59b,
  drawDistance: 330, smallDistance: 90,   // m; push buttons, hangers and collars only this near
  castDistance: 130,                      // m: no shadow from the sun beyond this (as for cars, src/traffic.js)
  lamps: { r: 0xff2a1a, y: 0xffae1f, g: 0x2bffb0, hand: 0xff7a1a, walk: 0xf3f6ff },
};

/** aIdx: -1 housing, -2 inside of a visor, -3 back plate, -4 its yellow edge, 0.. lamp numbers */
function attr(g, idx) {
  g = g.index ? g.toNonIndexed() : g;
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('aIdx', new THREE.Float32BufferAttribute(new Float32Array(n).fill(idx), 1));
  return g;
}
const quads = (list, idx) => { // corners counter-clockwise from outside
  const p = []; for (const [a, b, c, d] of list) p.push(...a, ...b, ...c, ...a, ...c, ...d);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return attr(g, idx);
};
function headGeometry() {
  const H = HEAD, parts = [], z = -H.d / 2;
  parts.push(attr(new THREE.BoxGeometry(H.w, H.h, H.d), -1));
  for (let k = 0; k < 3; k++) {
    const y = (1 - k) * H.pitch;
    parts.push(attr(new THREE.CircleGeometry(H.lens, 12).rotateY(Math.PI).translate(0, y, z - 0.012), k));
    // tunnel visor: over the top and down the sides, open below; longest at the crown
    const out = [], inn = [], A = [-35, 5, 45, 90, 135, 175, 215].map((d) => (d * Math.PI) / 180);
    for (let i = 0; i + 1 < A.length; i++) {
      const at = (a, r, zz) => [Math.cos(a) * r, y + Math.sin(a) * r, zz], reach = (a) => z - H.visor * (0.55 + 0.45 * Math.max(0, Math.sin(a)));
      const a = A[i], b = A[i + 1];
      out.push([at(a, H.visorR, z), at(b, H.visorR, z), at(b, H.visorR, reach(b)), at(a, H.visorR, reach(a))]);
      inn.push([at(b, H.visorR - 0.004, z), at(a, H.visorR - 0.004, z), at(a, H.visorR - 0.004, reach(a)), at(b, H.visorR - 0.004, reach(b))]);
    }
    parts.push(quads(out, -1), quads(inn, -2));
  }
  // back plate with cut corners, just before the housing's middle; its edge band in front and behind
  const plate = (w, h, zz, idx) => { const c = 0.07, s = new THREE.Shape([[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(([x, y]) => new THREE.Vector2(x, y))); return [attr(new THREE.ShapeGeometry(s).translate(0, 0, zz + 0.004), idx), attr(new THREE.ShapeGeometry(s).rotateY(Math.PI).translate(0, 0, zz - 0.004), idx)]; };
  const w = H.w / 2 + H.plate, h = H.h / 2 + H.plate;
  parts.push(...plate(w, h, H.plateZ, -4), ...plate(w - H.edge, h - H.edge, H.plateZ, -3).map((g, i) => g.translate(0, 0, i ? -0.004 : 0.004)));
  return mergeGeometries(parts);
}
function pedGeometry() {
  const P = PED, parts = [], z = -P.d / 2, f = z - 0.002;
  parts.push(attr(new THREE.BoxGeometry(P.w, P.h, P.d), -1));
  // square visor round the face, open below
  const a = P.w / 2, t = P.h / 2, r = z - 0.12, i = 0.012;
  parts.push(quads([[[-a, t, r], [-a, t, z], [a, t, z], [a, t, r]], [[-a, -t * 0.7, r + 0.05], [-a, -t, z], [-a, t, z], [-a, t, r]], [[a, t, r], [a, t, z], [a, -t, z], [a, -t * 0.7, r + 0.05]]], -1));
  parts.push(quads([[[-a, t - i, z], [-a, t - i, r], [a, t - i, r], [a, t - i, z]], [[-a + i, t, z], [-a + i, -t, z], [-a + i, -t * 0.7, r + 0.05], [-a + i, t, r]], [[a - i, -t, z], [a - i, t, z], [a - i, t, r], [a - i, -t * 0.7, r + 0.05]]], -2));
  parts.push(attr(new THREE.PlaneGeometry(P.w - 0.05, P.h - 0.05).rotateY(Math.PI).translate(0, 0, f), -2));
  // symbols. Seen from the front, left is +x (the face looks to -z)
  const bar = (w, h, x, y, rot, idx) => parts.push(attr(new THREE.PlaneGeometry(w, h).rotateZ(-rot).rotateY(Math.PI).translate(x, y, f - 0.004), idx));
  const X = 0.108;
  bar(0.115, 0.12, X, -0.05, 0, 0); for (let k = 0; k < 4; k++) bar(0.022, k === 0 || k === 3 ? 0.085 : 0.11, X + 0.045 - k * 0.03, 0.05 + (k === 0 || k === 3 ? 0 : 0.012), 0, 0);
  bar(0.026, 0.1, X - 0.075, -0.015, 0.6, 0);
  parts.push(attr(new THREE.CircleGeometry(0.024, 8).rotateY(Math.PI).translate(X, 0.112, f - 0.004), 1));
  bar(0.045, 0.1, X, 0.03, 0.12, 1); bar(0.024, 0.13, X + 0.026, -0.075, 0.38, 1); bar(0.024, 0.13, X - 0.03, -0.075, -0.4, 1);
  bar(0.018, 0.09, X + 0.035, 0.025, 0.75, 1); bar(0.018, 0.09, X - 0.038, 0.03, -0.7, 1);
  // two seven-segment digits: lamps 2..8 the tens, 9..15 the ones (a b c d e f g)
  for (const [n, cx] of [[2, -0.058], [9, -0.158]]) {
    const w = 0.052, h = 0.095, t2 = 0.017;
    [[0, h, w, t2], [-w / 2, h / 2, t2, h - 0.02], [-w / 2, -h / 2, t2, h - 0.02], [0, -h, w, t2], [w / 2, -h / 2, t2, h - 0.02], [w / 2, h / 2, t2, h - 0.02], [0, 0, w, t2]].forEach(([x, y, ww, hh], k) => bar(ww, hh, cx + x, y, 0, n + k));
  }
  return mergeGeometries(parts);
}
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];

function lampMaterial(kind) {
  const uniforms = { uNight: { value: 0 }, uBlink: { value: 1 } }, L = HARDWARE.lamps;
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const v3 = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight; sh.uniforms.uBlink = uniforms.uBlink; meltBeforeLens(sh, { wide: SLIM });
    // iState: vehicle heads: lamp lit (0 red 1 yellow 2 green, -1 dark), plate 0|1|2 (2: yellow edge), arrow 0|1
    //         pedestrian heads: 0 hand 1 flashing 2 walker, bits of the lit segments (tens, ones)
    const lamp = kind === 'ped'
      ? `vec3 lc = aIdx > 0.5 && aIdx < 1.5 ? ${v3(L.walk)} : ${v3(L.hand)};
  float seg = aIdx < 8.5 ? iState.y : iState.z, bit = aIdx < 8.5 ? aIdx - 2.0 : aIdx - 9.0;
  float on = aIdx < 0.5 ? ((iState.x > -0.5 && iState.x < 0.5) || (iState.x > 0.5 && iState.x < 1.5 && uBlink > 0.5) ? 1.0 : 0.0)
    : aIdx < 1.5 ? (iState.x > 1.5 ? 1.0 : 0.0) : mod(floor(seg / exp2(bit) + 0.01), 2.0);
  if (on < 0.5) transformed *= 0.0;`
      : `vec3 lc = aIdx < 0.5 ? ${v3(L.r)} : aIdx < 1.5 ? ${v3(L.y)} : ${v3(L.g)};
  float on = abs(iState.x - aIdx) < 0.5 ? 1.0 : 0.0;
  vArrow = aIdx > 1.5 ? iState.z * on : 0.0; vUvL = uv * 2.0 - 1.0;`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aIdx;
attribute vec3 iState;
uniform float uNight, uBlink;
varying vec3 vLampE, vTint;
varying float vLens, vArrow;
varying vec2 vUvL;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vLampE = vec3(0.0); vLens = 0.0; vArrow = 0.0; vUvL = vec2(0.0); vTint = ${v3(HARDWARE.housing)};
if (aIdx < -1.5) {
  vTint = aIdx < -3.5 && iState.y > 1.5 ? ${v3(HARDWARE.edge)} : ${v3(HARDWARE.inside)};
  if (aIdx < -2.5) { ${kind === 'ped' ? '' : 'if (iState.y < 0.5) transformed *= 0.0;'} }
} else if (aIdx > -0.5) {
  ${lamp}
  vLampE = lc * on * (1.1 + 1.6 * uNight);
  vLens = 1.0;
}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLampE, vTint;
varying float vLens, vArrow;
varying vec2 vUvL;`).replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = vLens > 0.5 ? vec3(0.045) : vTint;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float k = 1.0;
  if (vArrow > 0.5) { // a straight-on arrow
    vec2 p = vUvL;
    k = max(step(abs(p.x), 0.13) * step(-0.62, p.y) * step(p.y, 0.2), step(0.0, p.y - 0.02) * step(p.y, 0.66) * step(abs(p.x), (0.66 - p.y) * 0.85));
  }
  totalEmissiveRadiance += vLampE * k;
}`);
  };
  m.customProgramCacheKey = () => `sig2-${kind}`;
  m.userData.uniforms = uniforms;
  return m;
}
/** Prism of eight sides along y, 1 high, 1 across. iShape: x width at the top against the bottom, y 1 square 0 round. */
function metalGeometry() {
  // two normals: smooth ones round the prism, and each side's own for the square things
  const p = [], nrm = [], flat = [], add = (a, b, c, n, s = null) => { [a, b, c].forEach((v, i) => { p.push(...v); flat.push(...n); nrm.push(...(s ? s[i] : n)); }); };
  const out = (k) => [Math.cos(A(k)), 0, Math.sin(A(k))];
  const A = (k) => ((k + 0.5) * Math.PI) / 4, pt = (k, y) => [Math.cos(A(k)) * 0.5, y, Math.sin(A(k)) * 0.5];
  for (let k = 0; k < 8; k++) {
    const a = pt(k, -0.5), b = pt(k + 1, -0.5), c = pt(k + 1, 0.5), d = pt(k, 0.5), m = ((k + 1) * Math.PI) / 4, n = [Math.cos(m), 0, Math.sin(m)];
    const u = out(k), w = out(k + 1); add(a, d, c, n, [u, u, w]); add(a, c, b, n, [u, w, w]);
    if (k > 0 && k < 7) { add(pt(0, 0.5), pt(k + 1, 0.5), pt(k, 0.5), [0, 1, 0]); add(pt(0, -0.5), pt(k, -0.5), pt(k + 1, -0.5), [0, -1, 0]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aFlat', new THREE.Float32BufferAttribute(flat, 3));
  return g;
}
function metalMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    meltBeforeLens(sh, { wide: SLIM });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 iShape;\nattribute vec3 aFlat;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = iShape.y > 0.5 ? aFlat : normal;').replace('#include <begin_vertex>', `vec3 transformed = position;
if (iShape.y > 0.5) transformed.xz = sign(position.xz) * 0.5;
if (iShape.y > 1.5) transformed = vec3(0.0); // a shadow only
transformed.xz *= mix(1.0, iShape.x, position.y + 0.5);`);
  };
  m.customProgramCacheKey = () => 'sig2-metal';
  return m;
}

export function createSignalHardware(ctx) {
  const H = HARDWARE, signals = ctx.signals;
  const layout = signals ? signalLayout(signals) : { masts: [], posts: [], heads: [], peds: [], buttons: [] };
  const { heads, peds } = layout;
  const group = new THREE.Group();
  group.name = 'signal-hardware';

  // ---- metalwork: a static list of prisms ---------------------------------------------------------
  const M = [], C = [], F = [], R = []; // matrices (16), colours (3), shape (2) + small, bounding radius
  const col = new THREE.Color(), mat = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), e = new THREE.Euler();
  const put = (pos, quat, w, h, d, hex, taper, square, small) => {
    mat.compose(new THREE.Vector3(...pos), quat, new THREE.Vector3(w, h, d)); M.push(...mat.elements);
    col.setHex(hex); C.push(col.r, col.g, col.b); F.push(taper, square ? 1 : 0, small ? 1 : 0); R.push(Math.hypot(w, h, d) / 2);
  };
  /** a round rod from a to b, ra and rb thick there (radii) */
  const rod = (a, b, ra, rb, hex, small = false) => {
    v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = v.length(); q.setFromUnitVectors(up, v.divideScalar(L));
    put([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q, ra * 2.05, L, ra * 2.05, hex, rb / ra, false, small);
  };
  /** a box standing on y, turned to heading h */
  const box = (x, y, z, w, hh, d, h, hex, taper = 1, small = false) => { q.setFromEuler(e.set(0, h, 0)); put([x, y + hh / 2, z], q, w, hh, d, hex, taper, true, small); };
  for (const m of layout.masts) {
    const c = m.black ? H.black : H.galvanised, { x, z } = m;
    rod([x, 0, z], [x, MAST.footingY, z], MAST.footing, MAST.footing, H.footing, true);
    rod([x, MAST.footingY, z], [x, MAST.footingY + 0.05, z], 0.24, 0.24, c, true);
    rod([x, 0, z], [x, MAST.height, z], MAST.r0, MAST.r1, c);
    for (const a of m.arms) {
      const at = (d, y = armY(a, d)) => [x + a.dx * d, y, z + a.dz * d];
      rod(at(0), at(a.len), MAST.armR0, MAST.armR1, c);
      rod(at(0.1), at(0.2), 0.16, 0.16, c, true);
      for (const h of a.heads) { const y = armY(a, h.d), f = [-Math.sin(h.h), -Math.cos(h.h)], b = HEAD.plateZ + 0.05; // a pipe behind the head, from the arm to its bottom
        rod([h.x - f[0] * b, h.y - HEAD.h * 0.42, h.z - f[1] * b], [h.x - f[0] * b, y, h.z - f[1] * b], HEAD.hanger, HEAD.hanger, H.black, true); }
      if (a.blade) { const b = a.blade; // (w along the arm)
        box(b.x, b.y - b.h / 2, b.z, 0.012, b.h, b.w, a.h, H.bladeWhite); box(b.x, b.y - b.h / 2 + 0.02, b.z, 0.018, b.h - 0.04, b.w - 0.04, a.h, H.bladeGreen);
        for (const s of [-0.35, 0.35]) { const d = b.d + b.w * s; rod(at(d, b.y + b.h / 2), at(d), 0.012, 0.012, c, true); } }
    }
  }
  for (const p of layout.posts) {
    rod([p.x, 0, p.z], [p.x, p.height, p.z], p.r, p.r, H.black);
    box(p.x, 0, p.z, POST.base, POST.baseY, POST.base, p.h, H.black, POST.baseTop / POST.base);
    rod([p.x, POST.baseY, p.z], [p.x, POST.baseY + POST.collar, p.z], 0.1, 0.08, H.black, true);
  }
  for (const p of peds) { const o = p.post; for (const y of [p.y + 0.14, p.y - 0.14]) rod([o.x, y, o.z], [p.x, y, p.z], 0.02, 0.02, H.black, true); }
  for (const b of layout.buttons) {
    const f = [-Math.sin(b.h), -Math.cos(b.h)], o = b.r + BUTTON.d / 2;
    box(b.x + f[0] * o, BUTTON.y - BUTTON.h / 2, b.z + f[1] * o, BUTTON.w, BUTTON.h, BUTTON.d, b.h, H.black, 1, true);
    rod([b.x + f[0] * (o + 0.02), BUTTON.y, b.z + f[1] * (o + 0.02)], [b.x + f[0] * (o + 0.045), BUTTON.y, b.z + f[1] * (o + 0.045)], 0.025, 0.02, H.button, true);
  }
  // the shadows of the heads: a prism each in this same list, as large as housing and plate together, that only the shadow pass
  // sees (shape 2: the material folds it up). So neither kind of head needs a draw call of its own there
  const shade = (o, w, hh, d) => { q.setFromEuler(e.set(0, o.h, 0)); put([o.x, o.y, o.z], q, w, hh, d, H.black, 1, true, false); F[F.length - 2] = 2; F[F.length - 1] = 2; };
  for (const h of heads) { const p = h.plate ? HEAD.plate * 2 : 0; shade(h, (HEAD.w + p) * h.scale, (HEAD.h + p) * h.scale, HEAD.d * h.scale); }
  for (const p of peds) shade(p, PED.w, PED.h, PED.d);
  const nM = R.length, mats = Float32Array.from(M), cols = Float32Array.from(C), shapes = Float32Array.from(F);

  const instanced = (geo, material, n, name) => {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, n)); m.name = name; m.frustumCulled = false; m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m;
  };
  const metal = instanced(metalGeometry(), metalMaterial(), nM, 'signal-metal');
  metal.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, nM) * 3), 3);
  const metalShape = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, nM) * 2), 2).setUsage(THREE.DynamicDrawUsage);
  metal.geometry.setAttribute('iShape', metalShape);
  // (the shadow pass draws the prisms without their taper: thin things, no one sees it)
  const headMat = lampMaterial('head'), headMesh = instanced(headGeometry(), headMat, heads.length, 'signal-heads');
  const headState = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, heads.length) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  headMesh.geometry.setAttribute('iState', headState);
  const pedMat = lampMaterial('ped'), pedMesh = instanced(pedGeometry(), pedMat, peds.length, 'signal-ped-heads');
  const pedState = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, peds.length) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  pedMesh.geometry.setAttribute('iState', pedState);

  // what is near enough to throw a shadow comes first in the list; the shadow pass draws only that
  let casters = 0;
  let all = 0;
  metal.onBeforeShadow = () => { all = metal.count; metal.count = casters; };
  metal.onAfterShadow = () => { metal.count = all; };
  for (const m of [headMesh, pedMesh]) { m.userData.noShadow = true; m.receiveShadow = true; }
  const tri = (g) => g.attributes.position.count / 3;
  const triPer = { metal: tri(metal.geometry), head: tri(headMesh.geometry), ped: tri(pedMesh.geometry) };

  function writeM(arr, o, cx, cy, cz, k, rot) {
    const c = Math.cos(rot) * k, s = Math.sin(rot) * k;
    arr[o] = c; arr[o + 1] = 0; arr[o + 2] = -s; arr[o + 3] = 0;
    arr[o + 4] = 0; arr[o + 5] = k; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = s; arr[o + 9] = 0; arr[o + 10] = c; arr[o + 11] = 0;
    arr[o + 12] = cx; arr[o + 13] = cy; arr[o + 14] = cz; arr[o + 15] = 1;
  }
  const sphere = new THREE.Sphere(), SIG = { g: 2, y: 1, r: 0 }, PEDS = { stop: 0, flash: 1, walk: 2 };
  let tris = 0;
  /** Is it this round's turn? The first (0) takes what is near enough to throw a shadow, the second the rest. */
  const turn = (round, x, z, cam) => ((x - cam.x) ** 2 + (z - cam.z) ** 2 < Math.min(H.castDistance, lean.cast * 2) ** 2) === (round === 0);
  function visible(x, y, z, r, cam, D2) {
    const dx = x - cam.x, dz = z - cam.z;
    if (dx * dx + dz * dz > D2) return false;
    const sv = ctx.culling?.sphereVisible;
    if (sv) return sv(x, y, z, r);
    sphere.center.set(x, y, z); sphere.radius = r;
    return ctx.frustum.intersectsSphere(sphere);
  }
  // the pieces near enough at all, of the whole town's: gathered anew when the eye has gone 15 m
  const round0 = new Int32Array(nM), ROUND = 15; let nRound = 0, roundX = NaN, roundZ = NaN;
  function gather(cam) {
    roundX = cam.x; roundZ = cam.z; nRound = 0;
    for (let k = 0; k < nM; k++) { const dx = mats[k * 16 + 12] - cam.x, dz = mats[k * 16 + 14] - cam.z, D = (shapes[k * 3 + 2] === 1 ? H.smallDistance : H.drawDistance) + ROUND; if (dx * dx + dz * dz <= D * D) round0[nRound++] = k; }
  }
  function update() {
    if (!(Math.abs(ctx.camera.position.x - roundX) + Math.abs(ctx.camera.position.z - roundZ) < ROUND)) gather(ctx.camera.position);
    const cam = ctx.camera.position, D2 = (H.drawDistance * Math.max(lean.small, 0.7)) ** 2, S2 = (H.smallDistance * lean.small) ** 2;
    const night = ctx.clock?.night ?? 0;
    headMat.userData.uniforms.uNight.value = night;
    pedMat.userData.uniforms.uNight.value = night;
    pedMat.userData.uniforms.uBlink.value = (ctx.clock.seconds % 1) < 0.55 ? 1 : 0;
    let n = 0;
    const mm = metal.instanceMatrix.array, mc = metal.instanceColor.array, ms = metalShape.array;
    for (let round = 0; round < 2; round++) {
      if (round === 1) casters = n;
      for (let q = 0; q < nRound; q++) {
        const k = round0[q], shadow = shapes[k * 3 + 2] === 2; if (shadow && round === 1) continue;
        const o = k * 16, D = shapes[k * 3 + 2] === 1 ? S2 : D2, dx = mats[o + 12] - cam.x, dz = mats[o + 14] - cam.z;
        if (dx * dx + dz * dz > D) continue; // most of them: before a call that has to pack its numbers
        if (!turn(round, mats[o + 12], mats[o + 14], cam) || !visible(mats[o + 12], mats[o + 13], mats[o + 14], R[k], cam, D)) continue;
        for (let i = 0; i < 16; i++) mm[n * 16 + i] = mats[o + i];
        mc[n * 3] = cols[k * 3]; mc[n * 3 + 1] = cols[k * 3 + 1]; mc[n * 3 + 2] = cols[k * 3 + 2];
        ms[n * 2] = shapes[k * 3]; ms[n * 2 + 1] = shapes[k * 3 + 1];
        n++;
      }
    }
    metal.count = n; send(metal.instanceMatrix, n); send(metal.instanceColor, n); send(metalShape, n);
    tris = n * triPer.metal;
    n = 0;
    const hm = headMesh.instanceMatrix.array, hs = headState.array;
    for (let k = 0; k < heads.length; k++) {
      const h = heads[k];
      if (!visible(h.x, h.y, h.z, 0.8, cam, D2)) continue;
      writeM(hm, n * 16, h.x, h.y, h.z, h.scale, h.h);
      const st = h.bike >= 0 ? signals.bike?.(h.bike) : signals.lane(h.lane);
      hs[n * 3] = st ? SIG[st] : -1; hs[n * 3 + 1] = h.plate ? (h.edge ? 2 : 1) : 0; hs[n * 3 + 2] = h.arrow ? 1 : 0;
      n++;
    }
    headMesh.count = n; send(headMesh.instanceMatrix, n); send(headState, n);
    tris += n * triPer.head;
    n = 0;
    const pm = pedMesh.instanceMatrix.array, ps = pedState.array;
    for (let k = 0; k < peds.length; k++) {
      const p = peds[k];
      if (!visible(p.x, p.y, p.z, 0.5, cam, D2)) continue;
      writeM(pm, n * 16, p.x, p.y, p.z, 1, p.h);
      const st = signals.crossing(p.crossing), left = st === 'flash' && signals.crossingLeft ? Math.min(99, signals.crossingLeft(p.crossing)) : -1;
      ps[n * 3] = st ? PEDS[st] : -1; ps[n * 3 + 1] = left >= 10 ? DIGITS[Math.floor(left / 10)] : 0; ps[n * 3 + 2] = left >= 0 ? DIGITS[left % 10] : 0;
      n++;
    }
    pedMesh.count = n; send(pedMesh.instanceMatrix, n); send(pedState, n);
    tris += n * triPer.ped;
  }

  return {
    group, update, layout,
    get triangles() { return tris; },
    drawCalls: () => (metal.count > 0) + (headMesh.count > 0) + (pedMesh.count > 0),
    meshes: [metal, headMesh, pedMesh],
    poles: layout.masts,
    posts: layout.posts, // every short post (x, z, r): lone heads, walk signals, cyclists' signals
  };
}
