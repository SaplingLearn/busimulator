// The CITGO sign over Kenmore Square: its two lit faces. The steel, the panels behind the faces and their black edges
// are tools/closeup/roof_sign.py; what is known and what is estimated: refs/survey/roof-sign.md.
//
// createRoofSign(ctx) -> { mesh, update(dt, ctx), stats() }
//
// One mesh, one material, one draw call, no shadow of its own (the panels behind it throw it). The white plate, the
// red pyramid and the letters are flat shapes drawn here; every fragment knows where it lies on them, and the shader
// lays the rows of light over that: 39 across the white, 18 triangles inside each other, upright ones on the letters.
// From afar, where a row is thinner than a pixel, it takes the mean of them, so nothing shimmers.
//
// signState(seconds) is the sequence, a pure function of clock.seconds (so ?t= holds it). Dusk to midnight, then dark.

import * as THREE from 'three';
import { snowy } from './snow.js';

const FT = 0.3048;
export const SIGN = {
  // The same numbers stand in tools/closeup/roof_sign.py.
  x: 949.8, z: 70.3, bearing: 69,       // its middle; the way the east face looks, degrees from north
  bottom: 44.6, size: 60 * FT, out: 1.42, // m above the street; 60 ft square; the faces stand 9 ft 4 in apart
  corner: 1.6,
  base: 5.43, apex: 17.83, half: 7.21, middle: 9.65, deep: 0.9, // the triangle, up from the lower edge; how far its middle stands out
  letters: 1.25, cap: 11 * FT, thick: 0.28,
  rows: 39, rings: 18,
};
const S = SIGN;

// ---- the sequence ------------------------------------------------------------------------------
// The order and the 28 s are published; how the 28 s are shared out is an ESTIMATE.
const PERIOD = 28, STEPS = { whiteOff: [2, 8], whiteOn: [8.7, 14.7], redOff: [16, 19.6], redOn: [20.2, 23.8], dark: [[25.6, 26.1], [26.8, 27.3]] };
const part = ([a, b], t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
/** out.x: so many white rows are dark, counted from below; out.y: so many triangles, from the outside; out.z: 0 while all but the letters is dark. */
export function signState(seconds, out = { x: 0, y: 0, z: 1 }) {
  const t = ((seconds % PERIOD) + PERIOD) % PERIOD, { dark } = STEPS;
  out.x = Math.round(S.rows * (part(STEPS.whiteOff, t) - part(STEPS.whiteOn, t)));
  out.y = Math.round(S.rings * (part(STEPS.redOff, t) - part(STEPS.redOn, t)));
  out.z = (t >= dark[0][0] && t < dark[0][1]) || (t >= dark[1][0] && t < dark[1][1]) ? 0 : 1;
  return out;
}
/** On from sunset (clock.night there: about 0.26) to midnight. */
export const signOn = (clock) => clock.hours >= 12 && clock.night > 0.26;

// ---- the shapes --------------------------------------------------------------------------------
const KIND = { plate: 0, left: 1, bottom: 2, right: 3, letter: 4, plain: 5, name: 6 };
const BLUE_SIDE = [0.012, 0.045, 0.2], RED_SIDE = [0.25, 0.012, 0.02];

// The letters on a grid of their own (y up from the foot, 340 high): straight lines [x, y], curves [x1, y1, x2, y2, x, y].
const oval = (cx, cy, rx, ry, k) => [[cx - rx, cy], [cx - rx, cy + ry * k, cx - rx * k, cy + ry, cx, cy + ry], [cx + rx * k, cy + ry, cx + rx, cy + ry * k, cx + rx, cy],
  [cx + rx, cy - ry * k, cx + rx * k, cy - ry, cx, cy - ry], [cx - rx * k, cy - ry, cx - rx, cy - ry * k, cx - rx, cy]];
const box = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** [from, to (m from the middle), width on the grid, rows of light, outline, hole, 'level' where the rows lie across]. */
const LETTERS = [
  [-7.15, -4.19, 292, 17, [[292, 326], [262, 340, 225, 346, 195, 346], [75, 346, 0, 285, 0, 170], [0, 55, 75, -7, 195, -7], [225, -7, 262, 0, 292, 16], [292, 110],
    [262, 88, 235, 78, 200, 78], [135, 78, 98, 110, 98, 170], [98, 230, 135, 263, 200, 263], [235, 263, 262, 252, 292, 235]]],
  [-3.78, -2.85, 94, 5, box(0, 94, 0, 340)],
  [-2.35, 0.10, 279, 5, box(0, 279, 259, 340), null, 'level'],
  [-1.56, -0.69, 100, 5, box(0, 100, 0, 259)],
  [0.17, 3.39, 327, 20, [[293, 322], [255, 340, 215, 346, 182, 346], [68, 346, 0, 282, 0, 168], [0, 55, 62, -7, 172, -7], [240, -7, 290, 10, 327, 42], [327, 202], [170, 202], [170, 129],
    [242, 129], [242, 82], [222, 72, 202, 69, 180, 69], [122, 69, 92, 105, 92, 168], [92, 232, 128, 263, 186, 263], [225, 263, 260, 254, 293, 242]]],
  [3.86, 7.15, 346, 22, oval(173, 170, 173, 177, 0.66), oval(173, 170, 87, 95, 0.7)],
];
function outline(path, sx, sy, x0, y0) {
  const s = new THREE.Path();
  path.forEach((p, i) => { const q = p.map((v, k) => (k % 2 ? y0 + v * sy : x0 + v * sx)); if (!i) s.moveTo(...q); else if (q.length === 2) s.lineTo(...q); else s.bezierCurveTo(...q); });
  const pts = s.getPoints(5).filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 1e-3);
  if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-3) pts.pop();
  return pts;
}

/** Everything of both faces, in metres from the sign's middle (y from its lower edge). */
export function signGeometry() {
  const pos = [], nrm = [], sign = [], tint = [];
  const b = THREE.MathUtils.degToRad(S.bearing);
  for (const side of [1, -1]) {
    const nx = Math.sin(b) * side, nz = -Math.cos(b) * side, rx = nz, rz = -nx; // out of the face; to the right for who looks at it
    const a = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    /** One flat piece: corners [right, up, out], counter-clockwise for who looks at it, what each knows (p, q), and its kind. */
    const tri = (P, Q, kind, colour) => {
      const W = P.map(([u, v, o]) => new THREE.Vector3(rx * u + nx * (S.out + o), v, rz * u + nz * (S.out + o)));
      n.crossVectors(a.subVectors(W[1], W[0]), c.subVectors(W[2], W[0])).normalize();
      W.forEach((w, i) => { pos.push(w.x, w.y, w.z); nrm.push(n.x, n.y, n.z); sign.push(kind, Q[i][0], Q[i][1]); tint.push(...(colour ?? [1, 1, 1])); });
    };
    const quad = (P, Q, kind, colour) => { tri([P[0], P[1], P[2]], [Q[0], Q[1], Q[2]], kind, colour); tri([P[0], P[2], P[3]], [Q[0], Q[2], Q[3]], kind, colour); };
    const none = [[0, 0], [0, 0], [0, 0], [0, 0]];

    // the plate, in strips between its round corners
    const h = S.size / 2, R = S.corner, ring = [];
    [[h - R, h - R, 0], [R - h, h - R, 90], [R - h, R - h, 180], [h - R, R - h, 270]].forEach(([x, y, from]) => {
      for (let k = 0; k <= 5; k++) { const w = THREE.MathUtils.degToRad(from + 18 * k); ring.push([x + R * Math.cos(w), h + y + R * Math.sin(w), 0]); }
    });
    for (let k = 1; k < ring.length - 1; k++) { const P = [ring[0], ring[k], ring[k + 1]]; tri(P, P, KIND.plate); }

    // the red pyramid: three slopes on a low rim. p, q: 1 at one end of the outer edge, 0 on the ridge from the other
    const L = [-S.half, S.base, 0.12], E = [S.half, S.base, 0.12], T = [0, S.apex, 0.12], M = [0, S.middle, S.deep], ends = [[1, 0], [0, 1], [0, 0]];
    tri([T, L, M], ends, KIND.left); tri([L, E, M], ends, KIND.bottom); tri([E, T, M], ends, KIND.right);
    for (const [p, q] of [[T, L], [L, E], [E, T]]) quad([[p[0], p[1], 0], [q[0], q[1], 0], q, p], none, KIND.plain, RED_SIDE);

    // the letters: a face and its sides
    for (const [x0, x1, wide, rows, path, hole, level] of LETTERS) {
      const sx = (x1 - x0) / wide, sy = S.cap / 340, o = S.thick;
      const face = outline(path, sx, sy, x0, S.letters), holes = hole ? [outline(hole, sx, sy, x0, S.letters)] : [];
      if (THREE.ShapeUtils.isClockWise(face)) face.reverse();
      for (const q of holes) if (!THREE.ShapeUtils.isClockWise(q)) q.reverse();
      const all = [...face, ...holes.flat()], low = Math.min(...face.map((p) => p.y)), high = Math.max(...face.map((p) => p.y));
      const know = (p) => [level ? ((p.y - low) / (high - low)) * rows : ((p.x - x0) / (x1 - x0)) * rows, 0];
      for (const t of THREE.ShapeUtils.triangulateShape(face, holes)) tri(t.map((i) => [all[i].x, all[i].y, o]), t.map((i) => know(all[i])), KIND.letter);
      for (const loop of [face, ...holes]) loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; quad([[p.x, p.y, 0], [q.x, q.y, 0], [q.x, q.y, o], [p.x, p.y, o]], none, KIND.plain, BLUE_SIDE); });
    }
    // the plate with the square's name hangs under the east face (seen there; on the west face it is not known)
    if (side > 0) quad([[-6.8, -1.8, 0.1], [-0.65, -1.8, 0.1], [-0.65, -0.5, 0.1], [-6.8, -0.5, 0.1]], [[0, 0], [1, 0], [1, 1], [0, 1]], KIND.name);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', pos], ['normal', nrm], ['aSign', sign], ['color', tint]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.computeBoundingSphere();
  return g;
}

/** "Kenmore Square", dark on light: the share of paint in one channel. */
function nameTexture() {
  if (typeof document === 'undefined') return null; // (where the world is baked)
  const c = document.createElement('canvas'); c.width = 512; c.height = 108;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 512, 108);
  x.fillStyle = '#fff'; x.font = '600 62px Arial, "Liberation Sans", Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('Kenmore Square', 256, 57, 480);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  return t;
}

// ---- the light ---------------------------------------------------------------------------------
const PARS = /* glsl */ `
uniform vec4 uSign; // rows dark from below, triangles dark from outside, all but the letters, lit at all
uniform sampler2D uName;
varying vec3 vSign;
/** The share of this pixel that lies on bars w wide, one in the middle of every whole step of p. */
float signBars(float p, float w) {
  float f = max(fwidth(p), 1e-4); vec2 e = p + vec2(-0.5, 0.5) * f, i = floor(e) * w + clamp(e - floor(e) - 0.5 + 0.5 * w, 0.0, w);
  return (i.y - i.x) / f;
}`;
const PAINT = /* glsl */ `
vec3 signLight = vec3(0.0);
{
  float kind = floor(vSign.x + 0.5), on = uSign.w, rest = uSign.z * uSign.w;
  if (kind < 0.5) {
    const float H = ${(S.size / 2).toFixed(3)}, R = ${S.corner.toFixed(2)};
    vec2 c = abs(vec2(vSign.y, vSign.z - H)) - (H - R);
    float edge = R - length(max(c, 0.0)) - min(max(c.x, c.y), 0.0), f = max(fwidth(edge), 1e-4);             // m in from the edge
    float inside = clamp((edge - 0.24) / f + 0.5, 0.0, 1.0), p = vSign.z * ${((S.rows + 1) / S.size).toFixed(5)} - 0.5, row = floor(p);
    diffuseColor.rgb = mix(vec3(0.012), vec3(0.80, 0.82, 0.82) * (1.0 - 0.20 * signBars(p, 0.14)), inside);
    float lit = step(uSign.x - 0.5, row) * step(row, ${(S.rows - 0.5).toFixed(1)}) * smoothstep(0.24, 0.5, edge);
    signLight = vec3(0.58, 0.76, 1.0) * (lit * (WHITE_BASE + WHITE_BAR * signBars(p, 0.34)));
    float line = clamp((edge + 0.5 * f - 0.09) / f, 0.0, 1.0) - clamp((edge + 0.5 * f - 0.21) / f, 0.0, 1.0);  // one line of light round the edge
    signLight = (signLight + vec3(0.8, 0.9, 1.0) * 2.2 * line) * rest;
  } else if (kind < 3.5) {
    float t = 1.0 - vSign.y - vSign.z, p = t * ${S.rings.toFixed(1)}, ring = floor(p), side = min(vSign.y, vSign.z) * 7.0;
    float ridge = clamp((side - 0.10) / max(fwidth(side), 1e-4) + 0.5, 0.0, 1.0);                             // dark seams between the slopes
    diffuseColor.rgb = kind < 1.5 ? vec3(0.66, 0.050, 0.018) : kind < 2.5 ? vec3(0.60, 0.010, 0.022) : vec3(0.36, 0.008, 0.024);
    vec3 glow = kind < 1.5 ? vec3(1.0, 0.050, 0.004) : kind < 2.5 ? vec3(0.95, 0.012, 0.010) : vec3(0.60, 0.006, 0.014);
    float bars = signBars(p, 0.30);
    diffuseColor.rgb *= (1.0 - 0.25 * signBars(p, 0.14)) * (0.45 + 0.55 * ridge);
    signLight = glow * ((RED_BASE + RED_BAR * bars) * step(uSign.y - 0.5, ring) * ridge * rest);
  } else if (kind < 4.5) {
    float bars = signBars(vSign.y, 0.34);
    diffuseColor.rgb = vec3(0.010, 0.052, 0.27) * (1.0 - 0.2 * signBars(vSign.y, 0.16));
    signLight = (vec3(0.003, 0.035, 0.72) * BLUE_BASE + vec3(0.02, 0.17, 1.0) * (BLUE_BAR * bars)) * on;
  } else if (kind > 5.5) {
    float ink = texture2D(uName, vSign.yz).r;
    vec2 m = min(vSign.yz, 1.0 - vSign.yz) * vec2(6.15, 1.3);
    ink = max(ink, 1.0 - smoothstep(0.03, 0.06, min(m.x, m.y)));
    diffuseColor.rgb = mix(vec3(0.72, 0.70, 0.64), vec3(0.015, 0.018, 0.03), ink);
    signLight = vec3(1.0, 0.80, 0.50) * (0.42 * (1.0 - ink) * on);
  }
}`;
const LEVEL = { WHITE_BASE: 0.42, WHITE_BAR: 1.7, RED_BASE: 0.32, RED_BAR: 1.1, BLUE_BASE: 0.5, BLUE_BAR: 0.75 };

function signMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.defines = { ...sh.defines, ...Object.fromEntries(Object.entries(LEVEL).map(([k, v]) => [k, v.toFixed(3)])) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSign;\nvarying vec3 vSign;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSign = aSign;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => `#include <common>\n${PARS}`).replace('#include <color_fragment>', () => `#include <color_fragment>\n${PAINT}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += signLight;');
  };
  m.customProgramCacheKey = () => 'roof-sign'; snowy(m, 'roofs');
  return m;
}

export function createRoofSign(ctx) {
  const uniforms = { uSign: { value: new THREE.Vector4(0, 0, 1, 0) }, uName: { value: nameTexture() } };
  const mesh = new THREE.Mesh(signGeometry(), signMaterial(uniforms));
  mesh.name = 'roof-sign';
  mesh.position.set(S.x, S.bottom, S.z);
  mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false;
  mesh.userData.noShadow = true; mesh.castShadow = false; mesh.receiveShadow = true;
  const state = uniforms.uSign.value, middle = S.bottom + S.size / 2, r = S.size * 0.72;
  return {
    mesh,
    update(dt, c) {
      signState(c.clock.seconds, state);
      state.w = signOn(c.clock) ? 1 : 0;
      mesh.visible = !c.culling?.occluded?.(S.x, middle, S.z, r); // (outside the picture three.js leaves it out)
    },
    stats: () => `roof sign: ${mesh.visible ? 'drawn' : 'hidden'}, ${mesh.geometry.attributes.position.count / 3} tris, ${state.w ? `lit, ${state.x} rows and ${state.y} triangles dark` : 'dark'}`,
  };
}
